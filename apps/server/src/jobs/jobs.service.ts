import { Inject, Injectable } from "@nestjs/common";
import { and, eq, inArray, ne } from "drizzle-orm";
import { AuditService } from "../audit/audit.service.js";
import { can, type Ctx, userIdOf } from "../common/ctx.js";
import type { BodyOf, ReplyOf, Schemas } from "../common/contract.js";
import { jobMismatch, notFound, Problem, stateConflict } from "../common/problem.js";
import { type Uow, Work } from "../core/uow.js";
import { CommandsService } from "../daemons/commands.service.js";
import { DaemonHub } from "../daemons/hub.js";
import { DB, type Db, type Tx } from "../db/db.js";
import { daemonCommands, orders, orderVersions, printerLive, printerReasons, printers, printJobs } from "../db/schema.js";
import { record } from "../orders/records.js";
import { JobEngine, type JobRow } from "./job-engine.js";
import { JobViews } from "./job-views.js";
import { lockQueue } from "../orders/queue.js";
import { lockPrinter, settlePrinter } from "./printer-state.js";
import type { PrinterSnapshot } from "@platerelay/shared/contract/daemon";

/* A status report older than this does not count as knowing what the printer is doing now. */
const FRESH_MS = 10 * 60 * 1000;
const RUNNING = new Set(["PREPARING", "PRINTING", "PAUSED", "ERROR_PAUSED"]);

export type UnknownBlock = "STILL_RUNNING" | "STATUS_UNCLEAR" | "PENDING_START_NOT_VOIDED";

export interface UnknownState {
  resolvable: boolean;
  blockedReason: UnknownBlock | null;
  needsSiteConfirmation: boolean;
}

/**
 * Jobs as things people act on: reading one, linking a job that has no order to a queued order,
 * skipping parts, and dealing with a run whose ending the reports never told.
 *
 * A run with an unknown ending may be let go only once it is certain it will not go on: the printer
 * reports, freshly, another run (or nothing, and someone on site confirms the old one is not going
 * on), and no start command for it can still reach the printer. Letting it go never says whether it
 * printed; that stays unknown.
 */
@Injectable()
export class JobsService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly work: Work,
    private readonly engine: JobEngine,
    private readonly views: JobViews,
    private readonly commands: CommandsService,
    private readonly hub: DaemonHub,
    private readonly audit: AuditService,
  ) {}

  async get(ctx: Ctx, jobId: string): Promise<ReplyOf<"getJob">> {
    const j = await this.views.byId(jobId);
    if (!j) throw notFound("job");
    if (!can(ctx, "order:view:any") && !can(ctx, "printer:operate")) {
      const [o] = j.orderId ? await this.db.select({ ownerId: orders.ownerId }).from(orders).where(eq(orders.id, j.orderId)) : [];
      if (!o || o.ownerId !== userIdOf(ctx)) throw notFound("job");
    }
    return this.views.view(ctx, j);
  }

  /** Whether the job's run is known to be over, without saying how it ended. */
  async assess(job: JobRow, tx: Tx = this.db): Promise<UnknownState> {
    if (job.closedAt) return { resolvable: true, blockedReason: null, needsSiteConfirmation: false };
    const [p] = await tx.select().from(printers).where(eq(printers.id, job.printerId));
    const [live] = await tx.select().from(printerLive).where(eq(printerLive.printerId, job.printerId));
    const [offline] = await tx
      .select({ id: printerReasons.id })
      .from(printerReasons)
      .where(and(eq(printerReasons.printerId, job.printerId), eq(printerReasons.reason, "OFFLINE")));
    const s = live?.snapshot as PrinterSnapshot | undefined;
    const fresh = !!s && !!p && !offline && this.hub.isOnline(p.daemonId) && Date.now() - live.reportedAt.getTime() < FRESH_MS && s.connected;
    if (!fresh) return { resolvable: false, blockedReason: "STATUS_UNCLEAR", needsSiteConfirmation: false };
    const running = RUNNING.has(s.state);
    const same = !!s.job && (s.job.jobRef === job.id || (!!job.runIdentity && s.job.runIdentity === job.runIdentity));
    if (running && (same || !s.job)) return { resolvable: false, blockedReason: running && !s.job ? "STATUS_UNCLEAR" : "STILL_RUNNING", needsSiteConfirmation: false };
    if (s.pendingStarts?.some((x) => x.jobRef === job.id) || (await this.startPending(job, tx))) return { resolvable: false, blockedReason: "PENDING_START_NOT_VOIDED", needsSiteConfirmation: false };
    return { resolvable: true, blockedReason: null, needsSiteConfirmation: !running };
  }

  /** A start command for the job that the daemon has not settled: it might still reach the printer. */
  private async startPending(job: JobRow, tx: Tx): Promise<boolean> {
    if (!job.startCommandId) return false;
    /* Once the printer reported the run as started, the start command has done its work. */
    if (job.phase === "PRINTING" || job.phase === "PAUSED") return false;
    const [c] = await tx.select({ status: daemonCommands.status, result: daemonCommands.result }).from(daemonCommands).where(eq(daemonCommands.id, job.startCommandId));
    if (!c) return false;
    if (c.status === "QUEUED") return true;
    /* Handed to the daemon with no answer yet, or accepted and still transferring. */
    const answered = (c.result as { status?: string } | null)?.status;
    return (c.status === "SENT" && !answered) || answered === "ACCEPTED";
  }

  /** Whether a job's ending is unknown: a person was asked to judge it, or it was closed without one. */
  async isUnknown(job: JobRow, tx: Tx = this.db): Promise<boolean> {
    if (job.outcome) return false;
    if (job.closedAt) return true;
    if (job.phase === "ENDED") return false;
    const [r] = await tx
      .select({ id: printerReasons.id })
      .from(printerReasons)
      .where(and(eq(printerReasons.printerId, job.printerId), eq(printerReasons.reason, "JUDGE"), eq(printerReasons.jobId, job.id)));
    return !!r;
  }

  private check(state: UnknownState, siteConfirmed: boolean | undefined) {
    if (state.blockedReason) throw new Problem(409, state.blockedReason, `the run cannot be let go: ${state.blockedReason}`);
    if (state.needsSiteConfirmation && !siteConfirmed) throw new Problem(409, "SITE_CONFIRMATION_REQUIRED", "the printer reports nothing running; confirm on site that the old run is not going on");
  }

  /** Settles an order whose print has an unknown ending: printed after all, or back to its place in the queue. The job's outcome stays unknown. */
  async resolveUnknownOrder(ctx: Ctx, orderId: string, b: BodyOf<"resolveUnknownOrder">): Promise<void> {
    await this.work.run(async (u) => {
      /* Locks in the same order as everywhere else (queue, printer, order), so two requests cannot deadlock. */
      const [seen] = await u.tx.select({ printerId: orders.printerId }).from(orders).where(eq(orders.id, orderId));
      if (!seen) throw notFound("order");
      if (b.action === "REQUEUE") await lockQueue(u);
      if (seen.printerId) await lockPrinter(u, seen.printerId);
      const [o] = await u.tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
      if (o.status !== b.expectedStatus) throw stateConflict(o.status, b.expectedStatus);
      if (o.currentJobId !== b.expectedJobId || o.printerId !== seen.printerId) throw jobMismatch(o.currentJobId);
      let [job] = await u.tx.select().from(printJobs).where(eq(printJobs.id, b.expectedJobId));
      if (!job || job.outcome) throw jobMismatch(o.currentJobId);
      if (!(await this.isUnknown(job, u.tx))) throw stateConflict(o.status);
      this.check(await this.assess(job, u.tx), b.siteConfirmed);
      if (!job.closedAt) job = await this.engine.close(u, job, "NO_LONGER_CURRENT", { by: userIdOf(ctx), siteConfirmed: !!b.siteConfirmed, via: "order" });
      const to = b.action === "CONFIRM_PRINTED" ? "PRINTED" : "QUEUED";
      await u.tx
        .update(orders)
        .set(to === "QUEUED" ? { status: "QUEUED", printerId: null, currentJobId: null, filesExpireAt: null, closedAt: null } : { status: "PRINTED" })
        .where(eq(orders.id, o.id));
      await record(u, ctx, { orderId: o.id, kind: to === "PRINTED" ? "print.unknown_printed" : "print.unknown_requeued", from: o.status, to, jobId: job.id, note: b.note ?? null, noteVisible: false, data: { action: b.action } });
      await this.audit.record(ctx, { action: "order.resolve_unknown", targetType: "order", targetId: o.id, before: { status: o.status }, after: { status: to, jobId: job.id, action: b.action, siteConfirmed: !!b.siteConfirmed } }, u.tx);
      if (to === "QUEUED") u.queue = true;
      u.todo = true;
    });
  }

  /** Stops tracking a run with an unknown ending; its order, if any, is dealt with separately. */
  async closeUnknownJob(ctx: Ctx, jobId: string, b: BodyOf<"closeUnknownJob">): Promise<ReplyOf<"closeUnknownJob">> {
    await this.work.run(async (u) => {
      const [seen] = await u.tx.select().from(printJobs).where(eq(printJobs.id, jobId));
      if (!seen) throw notFound("job");
      await lockPrinter(u, seen.printerId);
      const [job] = await u.tx.select().from(printJobs).where(eq(printJobs.id, jobId));
      if (job.phase === "ENDED" || !(await this.isUnknown(job, u.tx))) throw stateConflict(job.phase);
      this.check(await this.assess(job, u.tx), b.siteConfirmed);
      await this.engine.close(u, job, "NO_LONGER_CURRENT", { by: userIdOf(ctx), siteConfirmed: !!b.siteConfirmed, note: b.note ?? null });
      await this.audit.record(ctx, { action: "job.close", targetType: "job", targetId: job.id, reason: b.note ?? null, after: { siteConfirmed: !!b.siteConfirmed } }, u.tx);
    });
    return this.get(ctx, jobId);
  }

  /**
   * Links a job without an order to a queued order. When the job printed a file the panel holds, the
   * file must be the one the order was approved with; a run started at the printer cannot be
   * checked, so a person has to vouch for it.
   */
  async link(ctx: Ctx, jobId: string, b: BodyOf<"linkJobOrder">): Promise<ReplyOf<"linkJobOrder">> {
    await this.work.run(async (u) => {
      const [seen] = await u.tx.select().from(printJobs).where(eq(printJobs.id, jobId));
      if (!seen) throw notFound("job");
      await lockQueue(u);
      await lockPrinter(u, seen.printerId);
      const [job] = await u.tx.select().from(printJobs).where(eq(printJobs.id, jobId));
      if (job.orderId) throw new Problem(409, "JOB_ALREADY_LINKED", "the job already belongs to an order");
      const [o] = await u.tx.select().from(orders).where(eq(orders.id, b.orderId)).for("update");
      if (!o) throw notFound("order");
      if (o.status !== b.expectedOrderStatus) throw stateConflict(o.status, b.expectedOrderStatus);
      const [active] = await u.tx
        .select({ id: printJobs.id })
        .from(printJobs)
        .where(and(eq(printJobs.orderId, o.id), ne(printJobs.phase, "ENDED")));
      if (active) throw stateConflict("PRINTING", "QUEUED");
      const [v] = await u.tx.select().from(orderVersions).where(eq(orderVersions.id, o.activeVersionId));
      let basis: "VERIFIED" | "OPERATOR_CONFIRMED";
      if (job.fileId) {
        if (job.fileId !== v.fileId || job.plateIndex !== v.plateIndex) throw new Problem(422, "FILE_MISMATCH", "the job printed another file or plate than the order's approved version");
        basis = "VERIFIED";
      } else {
        if (!b.confirmMatch) throw new Problem(422, "MATCH_UNCONFIRMED", "the job's file is unknown; confirm it matches the order");
        basis = "OPERATOR_CONFIRMED";
      }
      await this.engine.link(u, ctx, job, { id: o.id, versionId: v.id, versionN: v.n }, basis, b.note ?? null);
      await this.audit.record(ctx, { action: "job.link", targetType: "job", targetId: job.id, after: { orderId: o.id, basis } }, u.tx);
      await settlePrinter(u, job.printerId);
    });
    return this.get(ctx, jobId);
  }

  /**
   * Skips parts of the running print. The firmware's confirmed skips, the ones already asked for and
   * this request together may not take every part unless the caller could stop the print anyway.
   */
  async skipParts(ctx: Ctx, jobId: string, b: BodyOf<"skipJobParts">): Promise<ReplyOf<"skipJobParts">> {
    return this.work.run(async (u) => {
      const [seen] = await u.tx.select().from(printJobs).where(eq(printJobs.id, jobId));
      if (!seen) throw notFound("job");
      const p = await lockPrinter(u, seen.printerId);
      const [job] = await u.tx.select().from(printJobs).where(eq(printJobs.id, jobId));
      const [o] = job.orderId ? await u.tx.select({ ownerId: orders.ownerId }).from(orders).where(eq(orders.id, job.orderId)) : [];
      const mine = !!o && o.ownerId === userIdOf(ctx);
      if (!can(ctx, "order:skip-parts:any") && !(mine && can(ctx, "order:skip-parts:own"))) throw notFound("job");
      if (p!.currentJobId !== job.id || job.phase === "ENDED") throw jobMismatch(p!.currentJobId);
      if (job.runIdentity !== b.expectedRunIdentity) throw jobMismatch(job.id);
      if (!(job.phase === "PRINTING" || (job.phase === "PAUSED" && job.pausedFrom === "PRINTING"))) throw stateConflict(job.phase, "PRINTING");
      const parts = job.parts as { id: number }[] | null;
      if (job.source === "EXTERNAL" || !parts?.length) throw new Problem(422, "PARTS_UNKNOWN", "the job's parts are not known");
      const ids = [...new Set(b.partIds)];
      if (ids.some((id) => !parts.some((x) => x.id === id))) throw new Problem(422, "VALIDATION_FAILED", "a part is not on this plate");
      const asked = await u.tx
        .select({ payload: daemonCommands.payload })
        .from(daemonCommands)
        .where(and(eq(daemonCommands.jobId, job.id), eq(daemonCommands.kind, "job.skip_parts"), inArray(daemonCommands.status, ["QUEUED", "SENT", "ACCEPTED", "DONE"])));
      const all = new Set([...(job.skippedParts ?? []), ...asked.flatMap((c) => (c.payload as { partIds: number[] }).partIds), ...ids]);
      if (all.size >= parts.length && !can(ctx, "printer:stop")) throw new Problem(422, "SKIP_ALL_PARTS", "this would skip every part of the print");
      this.commands.requireOnline(p!.daemonId);
      const c = await this.commands.enqueue(u, ctx, { daemonId: p!.daemonId, printerId: p!.id, jobId: job.id, kind: "job.skip_parts", params: { jobRef: job.id, expectedRunIdentity: b.expectedRunIdentity, partIds: ids } });
      await this.audit.record(ctx, { action: "job.skip_parts", targetType: "job", targetId: job.id, after: { partIds: ids, commandId: c.id } }, u.tx);
      return { commandId: c.id, printerId: p!.id, jobId: job.id };
    });
  }

  /** The unknown-ending block of an order's detail, when its current print's ending is unknown. */
  async unknownOutcomeOf(o: { status: string; currentJobId: string | null }, tx: Tx = this.db): Promise<Schemas["OrderDetail"]["unknownOutcome"]> {
    if ((o.status !== "DISPATCHED" && o.status !== "PRINTING") || !o.currentJobId) return null;
    const job = await this.views.byId(o.currentJobId, tx);
    if (!job || !(await this.isUnknown(job, tx))) return null;
    return { jobId: job.id, ...(await this.assess(job, tx)) };
  }

  /** For callers holding a unit of work. */
  async withUow<T>(fn: (u: Uow) => Promise<T>): Promise<T> {
    return this.work.run(fn);
  }
}
