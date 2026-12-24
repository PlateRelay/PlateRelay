import { isDeepStrictEqual } from "node:util";
import { Injectable, Logger } from "@nestjs/common";
import type { CommandResult, PrinterEvent, PrinterSnapshot } from "@platerelay/shared/contract/daemon";
import { and, desc, eq, inArray, isNull, ne, or } from "drizzle-orm";
import { daemonCtx, printerCtx } from "../common/ctx.js";
import { type Uow, Work } from "../core/uow.js";
import { daemonCommands, orderRecords, printerErrors, printerEvents, printerLive, printerModels, printerReasons, printers, printJobs, trayGrams } from "../db/schema.js";
import { JobEngine, type JobRow } from "../jobs/job-engine.js";
import { addReason, lockPrinter, type PrinterRow, removeReason, settlePrinter } from "../jobs/printer-state.js";
import { record } from "../orders/records.js";
import { SettingsService } from "../settings/settings.service.js";

/* Standard states in which the printer is running a job. */
const RUNNING = new Set(["PREPARING", "PRINTING", "PAUSED", "ERROR_PAUSED"]);
/* Reports that a job is over are handled whenever they arrive, however late. */
const END_KINDS = new Set(["job.finished", "job.failed", "job.cancelled"]);
const FINAL_COMMAND_STATUS = new Set(["REJECTED", "EXPIRED", "FAILED", "DONE"]);

type EventKind = (typeof printerEvents.$inferInsert)["kind"];

/**
 * Applies what daemons report about their printers. Orders and printers change only on reported
 * facts: an event moves the current print job, and the job moves the order and the printer. The
 * panel never guesses; where the reports cannot tell what became of a job, the printer is flagged
 * for a person to judge.
 */
@Injectable()
export class FactsService {
  private readonly log = new Logger("Facts");

  constructor(
    private readonly work: Work,
    private readonly engine: JobEngine,
    private readonly settings: SettingsService,
  ) {}

  /* ───────── connection ───────── */

  /** The daemon is gone: every printer of it becomes unreachable, whatever it was doing. Jobs and orders are left as they are. */
  async daemonLost(daemonId: string) {
    await this.work.run(async (u) => {
      const mine = await u.tx
        .select({ id: printers.id })
        .from(printers)
        .where(and(eq(printers.daemonId, daemonId), isNull(printers.disabledAt)));
      for (const { id } of mine) await this.markUnreachable(u, id, "DAEMON_DISCONNECTED");
    });
  }

  /** At panel start no daemon is connected yet, so nothing stored about reachability can be trusted. */
  async allUnreachable() {
    await this.work.run(async (u) => {
      for (const { id } of await u.tx.select({ id: printers.id }).from(printers).where(isNull(printers.disabledAt))) await this.markUnreachable(u, id, "PANEL_RESTARTED");
    });
  }

  private async markUnreachable(u: Uow, printerId: string, why: string) {
    const p = await lockPrinter(u, printerId);
    if (!p) return;
    const [had] = await u.tx
      .select({ id: printerReasons.id })
      .from(printerReasons)
      .where(and(eq(printerReasons.printerId, printerId), eq(printerReasons.reason, "OFFLINE")));
    if (had) return;
    await addReason(u, printerId, "OFFLINE", { data: { why } });
    await this.logEvent(u, printerId, "CONNECTION_DOWN", { reason: why }, p.currentJobId);
    await settlePrinter(u, printerId);
  }

  /* ───────── status reports ───────── */

  async snapshot(daemonId: string, s: PrinterSnapshot) {
    await this.work.run(async (u) => {
      const p = await lockPrinter(u, s.printerId);
      if (!p || p.daemonId !== daemonId || p.disabledAt) return;
      const [live] = await u.tx.select().from(printerLive).where(eq(printerLive.printerId, p.id));
      /* Within one start of the daemon reports are numbered; an older one than the last seen is stale. */
      if (live && live.bootId === s.bootId && s.seq < live.seq) return;

      const now = new Date();
      const row = { snapshot: s, bootId: s.bootId, seq: s.seq, runSeq: Math.max(live?.runSeq ?? 0, s.runSeq), reportedAt: now };
      await u.tx
        .insert(printerLive)
        .values({ printerId: p.id, ...row })
        .onConflictDoUpdate({ target: printerLive.printerId, set: row });

      await u.tx
        .update(printers)
        .set({
          bedType: s.bedType ?? null,
          modelId: s.modelId ?? p.modelId,
          modelName: s.modelName ?? p.modelName,
          capabilities: {
            ...(p.capabilities as object),
            ...(s.nozzles ? { nozzles: s.nozzles } : {}),
            ...(s.camera ? { camera: s.camera } : {}),
            ...(s.printOptions ? { printOptions: s.printOptions } : {}),
          },
        })
        .where(eq(printers.id, p.id));
      await this.syncTrays(u, p.id, s);
      if (s.modelId) await this.noteModel(u, s.modelId);

      let job = await this.activeJob(u, p);
      const reported = s.job ?? null;
      if (job && reported?.jobRef === job.id) job = await this.progress(u, job, reported, now);

      const reachable = s.connected && s.state !== "OFFLINE";
      const [offline] = await u.tx
        .select({ id: printerReasons.id })
        .from(printerReasons)
        .where(and(eq(printerReasons.printerId, p.id), eq(printerReasons.reason, "OFFLINE")));
      if (!reachable) {
        if (!offline) {
          await addReason(u, p.id, "OFFLINE", { data: { why: "PRINTER_UNREACHABLE" } });
          await this.logEvent(u, p.id, "CONNECTION_DOWN", { reason: "UNREACHABLE" }, p.currentJobId);
        }
      } else if (offline) {
        await this.reconcile(u, p, job, s);
        await u.tx.update(printerLive).set({ reconciledSeq: s.seq }).where(eq(printerLive.printerId, p.id));
      } else if (reported && RUNNING.has(s.state)) {
        if (job && reported.jobRef === job.id) {
          /* The printer itself shows the job: the start command did arrive, and nobody needs to judge a job that is visibly running. */
          if (s.state === "PREPARING" || !job.preparedAt) await this.engine.preparing(u, job, true, now);
          await removeReason(u, p.id, "JUDGE", job.id);
        } else await this.otherRun(u, p, job, reported, now);
      }
      await settlePrinter(u, p.id);
    });
  }

  /** Brings a job's last known progress and run identity up to date from a status report. */
  private async progress(u: Uow, job: JobRow, r: NonNullable<PrinterSnapshot["job"]>, at: Date): Promise<JobRow> {
    const set: Partial<JobRow> = {};
    if (r.runIdentity && !job.runIdentity) set.runIdentity = r.runIdentity;
    if (typeof r.percent === "number") set.lastProgress = { percent: Math.round(r.percent), layer: r.layer ?? null, totalLayers: r.totalLayers ?? null, remainingSeconds: r.remainingSeconds ?? null, reportedAt: at.toISOString() };
    if (r.skippedParts) set.skippedParts = r.skippedParts;
    if (job.source === "EXTERNAL" && r.name && r.name !== job.deviceName) set.deviceName = r.name;
    if (!Object.keys(set).length) return job;
    const [next] = await u.tx.update(printJobs).set(set).where(eq(printJobs.id, job.id)).returning();
    u.printers.add(job.printerId);
    if (job.orderId) u.orders.add(job.orderId);
    return next;
  }

  /**
   * The printer is running something other than the job the panel holds as current. With no current
   * job, or a job whose start was never handed to the printer, it is a run started elsewhere and gets
   * a job of its own. When the panel's start may already have reached the printer, whether it ran
   * cannot be told: a person judges, and the run is taken on once that job is settled.
   */
  private async otherRun(u: Uow, p: PrinterRow, job: JobRow | undefined, r: NonNullable<PrinterSnapshot["job"]>, at: Date): Promise<JobRow | undefined> {
    const [known] = await u.tx
      .select()
      .from(printJobs)
      .where(and(eq(printJobs.printerId, p.id), or(eq(printJobs.id, r.jobRef), r.runIdentity ? eq(printJobs.runIdentity, r.runIdentity) : undefined)));
    if (known) return known.phase === "ENDED" ? undefined : known;
    if (r.source !== "EXTERNAL") return void this.log.warn({ printerId: p.id, jobId: r.jobRef }, "printer reports a panel job the panel does not know");
    if (job) {
      /* The daemon refuses a start on a busy printer and reports it: until then the panel's job keeps its place. */
      if (job.phase === "TRANSFERRING") return undefined;
      await addReason(u, p.id, "JUDGE", { jobId: job.id, data: { lastKnown: job.phase, reported: "OTHER_RUN" } });
      return undefined;
    }
    const ext = await this.engine.observeExternal(u, p.id, r.jobRef, r.runIdentity ?? null, r.name ?? null, at);
    await this.logEvent(u, p.id, "JOB_STARTED", { source: "EXTERNAL", name: r.name ?? null }, ext.id);
    return this.progress(u, ext, r, at);
  }

  /**
   * First report after the printer was unreachable. Three results only: the same job is still going
   * on and is brought up to date; the report says how the job ended and it is ended that way;
   * anything else is left for a person to judge. A run the panel did not start gets a job of its own.
   */
  private async reconcile(u: Uow, p: PrinterRow, job: JobRow | undefined, s: PrinterSnapshot) {
    const ctx = printerCtx(p.id);
    await removeReason(u, p.id, "OFFLINE");
    await this.logEvent(u, p.id, "CONNECTION_UP", {}, job?.id ?? null);
    const running = RUNNING.has(s.state);
    const r = s.job ?? null;
    if (!job) {
      if (running && r) await this.otherRun(u, p, undefined, r, new Date());
      return;
    }
    const ours = r?.jobRef === job.id;
    if (ours && running) {
      await removeReason(u, p.id, "JUDGE", job.id);
      let j = await this.engine.preparing(u, job, true);
      if (r.runIdentity) j = await this.engine.identify(u, j, r.runIdentity);
      if (s.state === "PRINTING") j = await this.engine.printing(u, ctx, j);
      else if (s.state === "PREPARING") j = await this.engine.resume(u, ctx, j);
      else if (s.state === "PAUSED") j = await this.engine.pause(u, ctx, j, "USER");
      else if (s.state === "ERROR_PAUSED") await this.engine.pause(u, ctx, j, "ERROR");
      return;
    }
    if (s.pendingStarts?.some((x) => x.jobRef === job.id)) return;
    if (ours && s.state === "FINISHED") return void (await this.engine.end(u, ctx, job, "FINISHED"));
    /* Stopped at "failed" but never seen starting: before or after the start cannot be told apart, so that is not a clear ending. */
    if (ours && (s.state === "FAILED" || s.state === "CANCELLED") && job.startedAt) return void (await this.engine.end(u, ctx, job, "FAILED", { failReason: s.state === "CANCELLED" ? "CANCELLED" : "FAILED" }));
    if (job.phase === "TRANSFERRING" && job.startCommandId) {
      /* The start command has no answer yet: the daemon will accept it or report it expired. */
      const [start] = await u.tx.select({ status: daemonCommands.status }).from(daemonCommands).where(eq(daemonCommands.id, job.startCommandId));
      if (start && (start.status === "QUEUED" || start.status === "SENT")) return;
    }
    await addReason(u, p.id, "JUDGE", { jobId: job.id, data: { lastKnown: job.phase, reported: running && r && !ours ? "OTHER_RUN" : s.state } });
  }

  /** Keeps the panel's list of printer models: a model seen for the first time gets a row. */
  private async noteModel(u: Uow, modelId: string) {
    await u.tx.insert(printerModels).values({ modelId }).onConflictDoNothing();
  }

  /** Notices spool changes: a tray that was empty and now holds filament, another RFID spool, or a different material or colour resets its gram count to a full spool, to be confirmed. An emptied tray counts as zero. */
  private async syncTrays(u: Uow, printerId: string, s: PrinterSnapshot) {
    if (!s.trays) return;
    const known = new Map((await u.tx.select().from(trayGrams).where(eq(trayGrams.printerId, printerId))).map((t) => [`${t.unit}/${t.slot}`, t]));
    let spoolGrams: number | undefined;
    for (const t of s.trays) {
      const tag = { present: !!t.material, rfidUid: t.rfidUid ?? null, material: t.material ?? null, colour: t.colour?.toUpperCase() ?? null };
      const old = known.get(`${t.unit}/${t.slot}`);
      /* Compared by value: the database returns the keys of a stored object in its own order. */
      if (old && isDeepStrictEqual(old.loadedTag, tag)) continue;
      spoolGrams ??= (await this.settings.get("filament")).spoolGrams;
      const set = { grams: tag.present ? spoolGrams : 0, unconfirmed: tag.present, loadedTag: tag, updatedAt: new Date(), updatedBy: null };
      await u.tx
        .insert(trayGrams)
        .values({ printerId, unit: t.unit, slot: t.slot, ...set })
        .onConflictDoUpdate({ target: [trayGrams.printerId, trayGrams.unit, trayGrams.slot], set });
    }
  }

  /* ───────── events ───────── */

  async event(daemonId: string, e: PrinterEvent) {
    await this.work.run(async (u) => {
      const p = await lockPrinter(u, e.printerId);
      if (!p || p.daemonId !== daemonId || p.disabledAt) return;
      const [live] = await u.tx.select().from(printerLive).where(eq(printerLive.printerId, p.id));
      /*
       * After a reconciliation the status report is the newer fact. Older events still waiting in
       * the daemon's outbox are dropped: replaying an old "preparing" would look like an external
       * job starting. Endings are the exception.
       */
      if (live?.reconciledSeq != null && live.bootId === e.bootId && e.seq < live.reconciledSeq && !END_KINDS.has(e.kind)) return;

      switch (e.kind) {
        case "connection.down":
          await addReason(u, p.id, "OFFLINE", { data: { why: e.data.reason } });
          await this.logEvent(u, p.id, "CONNECTION_DOWN", { reason: e.data.reason }, p.currentJobId);
          break;
        case "connection.up":
          /* Recorded when the status report that follows is reconciled. */
          break;
        case "error.raised": {
          const err = e.data.error;
          const job = await this.activeJob(u, p);
          await u.tx
            .insert(printerErrors)
            .values({
              printerId: p.id,
              jobId: job?.id ?? null,
              errorId: err.errorId,
              channel: err.channel,
              vendorCode: err.vendorCode,
              severity: err.severity,
              module: err.module ?? null,
              message: err.message ?? null,
              helpUrl: err.helpUrl ?? null,
              blocksJob: err.blocksJob,
              actions: err.actions,
              raisedAt: new Date(err.raisedAt),
            })
            .onConflictDoNothing();
          await this.logEvent(u, p.id, err.channel.toLowerCase() === "hms" ? "HMS" : "ERROR", { errorId: err.errorId, vendorCode: err.vendorCode, severity: err.severity, message: err.message ?? null }, job?.id ?? null);
          /* Only errors that hold the print up need a person; informational notices are just shown. */
          if (err.blocksJob) await addReason(u, p.id, "ERROR", { jobId: job?.id ?? null, data: { errorId: err.errorId } });
          break;
        }
        case "error.cleared": {
          await u.tx
            .update(printerErrors)
            .set({ clearedAt: new Date(), clearedBy: e.data.clearedBy })
            .where(and(eq(printerErrors.printerId, p.id), eq(printerErrors.errorId, e.data.errorId), isNull(printerErrors.clearedAt)));
          /* A reason raised while idle or during an external job has no job to end it: it goes when nothing blocking is left. A job's own reason goes when the printer reports it resumed or the job ends. */
          const [blocking] = await u.tx
            .select({ id: printerErrors.id })
            .from(printerErrors)
            .where(and(eq(printerErrors.printerId, p.id), isNull(printerErrors.clearedAt), eq(printerErrors.blocksJob, true)))
            .limit(1);
          if (!blocking) await removeReason(u, p.id, "ERROR", null);
          await this.logEvent(u, p.id, "ERROR_CLEARED", { errorId: e.data.errorId, clearedBy: e.data.clearedBy }, p.currentJobId);
          break;
        }
        case "filament.refilled":
          /* The firmware carried on with another tray of the same filament: logged, nothing else. */
          await this.logEvent(u, p.id, "REFILL", e.data, p.currentJobId);
          break;
        case "timelapse.ready":
          break;
        default:
          await this.jobEvent(u, p, e);
      }
      await settlePrinter(u, p.id);
    });
  }

  private async jobEvent(u: Uow, p: PrinterRow, e: Extract<PrinterEvent, { jobRef: string; kind: `job.${string}` }>) {
    const ctx = printerCtx(p.id);
    let [job] = await u.tx
      .select()
      .from(printJobs)
      .where(and(eq(printJobs.id, e.jobRef), eq(printJobs.printerId, p.id)));
    if (!job && e.kind === "job.started" && e.data.source === "EXTERNAL") {
      /* A run started at the printer: it becomes a job of its own, unless the panel's own job may be the one running. */
      job = (await this.otherRun(u, p, await this.activeJob(u, p), { jobRef: e.jobRef, runIdentity: e.data.runIdentity, source: "EXTERNAL" }, new Date()))!;
      if (!job) return;
    }
    if (!job) return void this.log.warn({ printerId: p.id, jobId: e.jobRef, event: e.kind }, "printer reported on a job it was never given");
    const runIdentity = "data" in e && e.data && "runIdentity" in e.data ? e.data.runIdentity : undefined;
    if (runIdentity && !job.runIdentity) job = await this.engine.identify(u, job, runIdentity);
    /* An ended job stays ended, except that a job closed without a known ending can still learn it. */
    if (job.phase === "ENDED" && !(job.closedAt && !job.outcome && END_KINDS.has(e.kind))) return;

    switch (e.kind) {
      case "job.staged":
        await this.engine.preparing(u, job, false);
        break;
      case "job.started":
        await this.engine.printing(u, ctx, job);
        await removeReason(u, p.id, "JUDGE", job.id);
        if (job.source === "PANEL") await this.logEvent(u, p.id, "JOB_STARTED", { source: job.source }, job.id);
        break;
      case "job.paused":
        await this.engine.pause(u, ctx, job, e.data.reason);
        await this.logEvent(u, p.id, "PAUSED", { reason: e.data.reason }, job.id);
        break;
      case "job.resumed":
        await this.engine.resume(u, ctx, job);
        await this.logEvent(u, p.id, "RESUMED", {}, job.id);
        break;
      case "job.parts_skipped": {
        const before = job.skippedParts ?? [];
        await u.tx.update(printJobs).set({ skippedParts: e.data.partIds }).where(eq(printJobs.id, job.id));
        const fresh = e.data.partIds.filter((id) => !before.includes(id));
        if (fresh.length) await record(u, await this.skipRequester(u, job.id, ctx), { orderId: job.orderId, kind: "parts.skipped", jobId: job.id, noteVisible: true, data: { partIds: fresh } });
        u.printers.add(p.id);
        break;
      }
      case "job.finished":
        await this.engine.end(u, ctx, job, "FINISHED");
        await this.logEvent(u, p.id, "JOB_ENDED", { outcome: "FINISHED" }, job.id);
        break;
      case "job.failed": {
        const stop = e.data.beforeStart ? await this.lastStop(u, job.id) : undefined;
        /* Stopped by a person before it started beats whatever error the printer names for not starting. */
        const outcome = stop ? "STOPPED_BEFORE_START" : e.data.beforeStart ? "START_FAILED" : "FAILED";
        if (stop) await this.engine.end(u, ctx, job, outcome, stop);
        else await this.engine.end(u, ctx, job, outcome, { failReason: e.data.reason });
        await this.logEvent(u, p.id, "JOB_ENDED", { outcome, reason: e.data.reason }, job.id);
        break;
      }
      case "job.cancelled": {
        /* With the id of a stop command: the panel's stop took effect. Without: someone stopped it at the printer. Where the order goes depends only on whether the print had started. */
        const stop = await this.lastStop(u, job.id);
        const outcome = e.data.beforeStart ? "STOPPED_BEFORE_START" : "FAILED";
        if (e.data.beforeStart) await this.engine.end(u, ctx, job, outcome, stop ?? {});
        else await this.engine.end(u, ctx, job, outcome, { ...(stop ?? { failReason: "STOPPED_ON_DEVICE" }), recordKind: e.data.commandId || stop ? "print.stopped" : "print.stopped_on_device" });
        await this.logEvent(u, p.id, "JOB_ENDED", { outcome, stoppedBy: e.data.commandId || stop ? "PANEL" : "DEVICE" }, job.id);
        break;
      }
    }
  }

  /** The reason given with the latest stop request for a job, to carry onto the record of how it ended. */
  private async lastStop(u: Uow, jobId: string) {
    const [r] = await u.tx
      .select({ note: orderRecords.note, noteVisible: orderRecords.noteVisible })
      .from(orderRecords)
      .where(and(eq(orderRecords.jobId, jobId), eq(orderRecords.kind, "print.stop_requested")))
      .orderBy(desc(orderRecords.id))
      .limit(1);
    return r ? { failReason: r.note, note: r.note, noteVisible: r.noteVisible } : undefined;
  }

  /** Who asked for the latest skip on a job; falls back to the printer when it was done at the machine. */
  private async skipRequester(u: Uow, jobId: string, fallback: ReturnType<typeof printerCtx>) {
    const [c] = await u.tx
      .select({ by: daemonCommands.requestedBy })
      .from(daemonCommands)
      .where(and(eq(daemonCommands.jobId, jobId), eq(daemonCommands.kind, "job.skip_parts")))
      .orderBy(desc(daemonCommands.id))
      .limit(1);
    return c?.by ? { ...fallback, actor: { type: "USER" as const, id: c.by, username: "", displayName: "", role: "APPLICANT" as const, permissions: new Set<never>() } } : fallback;
  }

  /* ───────── command results ───────── */

  async commandResult(daemonId: string, r: CommandResult) {
    await this.work.run(async (u) => {
      const [seen] = await u.tx
        .select()
        .from(daemonCommands)
        .where(and(eq(daemonCommands.id, r.commandId), eq(daemonCommands.daemonId, daemonId)));
      if (!seen) return;
      const p = seen.printerId ? await lockPrinter(u, seen.printerId) : undefined;
      /* A command may answer "accepted" and later "done" or "failed"; the last answer stands. */
      await u.tx
        .update(daemonCommands)
        .set({ status: r.status, result: r, finishedAt: FINAL_COMMAND_STATUS.has(r.status) ? new Date() : null })
        .where(eq(daemonCommands.id, seen.id));
      u.commands.add(seen.id);
      if (!p || !seen.jobId) return;
      const [job] = await u.tx
        .select()
        .from(printJobs)
        .where(and(eq(printJobs.id, seen.jobId), ne(printJobs.phase, "ENDED")));
      if (!job) return;

      if (seen.kind === "job.start" && (r.status === "REJECTED" || r.status === "EXPIRED" || r.status === "FAILED") && job.phase === "TRANSFERRING") {
        /* The daemon guarantees a refused, expired or failed start is never carried out: the file did not get to print, the order goes back to its place. */
        await this.engine.end(u, daemonCtx(daemonId), job, "SEND_FAILED", { failReason: r.code ?? r.status, sendFailure: { code: r.code ?? r.status, attempts: (r.data as { attempts?: unknown } | undefined)?.attempts }, data: { message: r.message ?? null } });
      } else if (seen.kind === "job.stop" && r.code === "NOT_RUNNING") {
        /* The printer is not running the job and the daemon cannot confirm it never started: nothing was sent to the printer, and a person has to say what became of it. */
        await addReason(u, p.id, "JUDGE", { jobId: job.id, data: { lastKnown: job.phase, reported: "STOP_NOT_CONFIRMED" } });
        await settlePrinter(u, p.id);
      }
    });
  }

  /* ───────── helpers ───────── */

  private async activeJob(u: Uow, p: PrinterRow): Promise<JobRow | undefined> {
    if (!p.currentJobId) return undefined;
    const [job] = await u.tx
      .select()
      .from(printJobs)
      .where(and(eq(printJobs.id, p.currentJobId), ne(printJobs.phase, "ENDED")));
    return job;
  }

  private async logEvent(u: Uow, printerId: string, kind: EventKind, data: object, jobId: string | null = null) {
    await u.tx.insert(printerEvents).values({ printerId, kind, data, jobId });
  }

  /** Commands a daemon has not answered, oldest first: what to send again after it reconnects. */
  async unanswered(u: Uow, daemonId: string) {
    return u.tx
      .select()
      .from(daemonCommands)
      .where(and(eq(daemonCommands.daemonId, daemonId), inArray(daemonCommands.status, ["QUEUED", "SENT"])))
      .orderBy(daemonCommands.id);
  }
}
