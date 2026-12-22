import { Inject, Injectable } from "@nestjs/common";
import { and, asc, desc, eq, inArray, isNull, lt, ne } from "drizzle-orm";
import { AuditService } from "../audit/audit.service.js";
import { can, type Ctx, userIdOf } from "../common/ctx.js";
import type { BodyOf, ReplyOf, Schemas } from "../common/contract.js";
import { jobMismatch, notFound, Problem, ruleViolation, stateConflict, versionConflict } from "../common/problem.js";
import { uuidv7 } from "../common/uuid.js";
import { type Uow, Work } from "../core/uow.js";
import { CommandsService } from "../daemons/commands.service.js";
import { DaemonGateway } from "../daemons/gateway.js";
import { DaemonHub } from "../daemons/hub.js";
import { DB, type Db } from "../db/db.js";
import { daemonCommands, daemons, filamentTypes, orders, printerErrors, printerEvents, printerReasons, printers, printJobs, trayGrams, users } from "../db/schema.js";
import type { JobRow } from "../jobs/job-engine.js";
import { JobViews } from "../jobs/job-views.js";
import { addReason, lockPrinter, type PrinterRow, type PrinterState, settlePrinter } from "../jobs/printer-state.js";
import { record } from "../orders/records.js";
import { errorView, PrinterViews, RUNNING_STATES } from "./views.js";

/* Reasons a person may take away by hand: the others go only when the fact behind them does. */
const RELEASABLE = new Set(["SEND_FAILED", "ERROR"]);
const STORAGE_WAIT_MS = 10_000;

/**
 * What people do to printers: registering them, maintenance, stopping, releasing a printer that
 * needs attention, confirming the bed is clear. Commands are handed to the printer's daemon and
 * answered with 202: what then happens is told by the printer's own reports, never assumed.
 */
@Injectable()
export class PrintersService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly work: Work,
    private readonly views: PrinterViews,
    private readonly jobViews: JobViews,
    private readonly commands: CommandsService,
    private readonly gateway: DaemonGateway,
    private readonly hub: DaemonHub,
    private readonly audit: AuditService,
  ) {}

  /* ───────── reading ───────── */

  async row(printerId: string): Promise<PrinterRow> {
    const [p] = await this.db.select().from(printers).where(eq(printers.id, printerId));
    if (!p) throw notFound("printer");
    return p;
  }

  async list(ctx: Ctx): Promise<Schemas["PrinterDetail"][]> {
    const rows = await this.db.select().from(printers).orderBy(desc(printers.starred), asc(printers.name));
    return this.views.details(
      ctx,
      rows.filter((p) => !p.disabledAt || can(ctx, "printer:manage")),
    );
  }

  async detail(ctx: Ctx, printerId: string): Promise<Schemas["PrinterDetail"]> {
    return this.views.detail(ctx, await this.row(printerId));
  }

  async events(printerId: string, cursor?: string): Promise<ReplyOf<"listPrinterEvents">> {
    await this.row(printerId);
    const rows = await this.db
      .select({ e: printerEvents, by: users })
      .from(printerEvents)
      .leftJoin(users, eq(users.id, printerEvents.actorId))
      .where(and(eq(printerEvents.printerId, printerId), cursor ? lt(printerEvents.id, cursor) : undefined))
      .orderBy(desc(printerEvents.id))
      .limit(51);
    const page = rows.slice(0, 50);
    return {
      items: page.map(({ e, by }) => ({ id: e.id, kind: e.kind, at: e.at.toISOString(), jobId: e.jobId, actor: by ? { id: by.id, name: by.displayName, avatarUrl: null } : null, data: e.data as Record<string, never> })),
      nextCursor: rows.length > 50 ? page[49].e.id : null,
    };
  }

  async errors(printerId: string, q: { limit?: number; cursor?: string }): Promise<ReplyOf<"listPrinterErrors">> {
    await this.row(printerId);
    const limit = Math.min(100, Math.max(1, q.limit ?? 50));
    const rows = await this.db
      .select({ e: printerErrors, by: users })
      .from(printerErrors)
      .leftJoin(users, eq(users.id, printerErrors.resolvedBy))
      .where(and(eq(printerErrors.printerId, printerId), q.cursor ? lt(printerErrors.id, q.cursor) : undefined))
      .orderBy(desc(printerErrors.id))
      .limit(limit + 1);
    const page = rows.slice(0, limit);
    return {
      items: page.map(({ e, by }) => ({ error: errorView(e), clearedAt: e.clearedAt?.toISOString() ?? null, clearedBy: (e.clearedBy ?? "UNKNOWN") as "PANEL" | "DEVICE" | "UNKNOWN", resolvedAction: e.resolvedAction, resolvedBy: by ? { id: by.id, name: by.displayName, avatarUrl: null } : null })),
      nextCursor: rows.length > limit ? page[page.length - 1].e.id : null,
    };
  }

  /** Every job this printer ran, whoever started it, newest first. */
  async jobs(ctx: Ctx, printerId: string, q: { limit?: number; cursor?: string }): Promise<ReplyOf<"listPrinterJobs">> {
    await this.row(printerId);
    const limit = Math.min(100, Math.max(1, q.limit ?? 50));
    const rows = await this.db
      .select()
      .from(printJobs)
      .where(and(eq(printJobs.printerId, printerId), q.cursor ? lt(printJobs.observedAt, (await this.jobViews.byId(q.cursor))?.observedAt ?? new Date(0)) : undefined))
      .orderBy(desc(printJobs.observedAt), desc(printJobs.id))
      .limit(limit + 1);
    const page = rows.slice(0, limit);
    return { items: await this.jobViews.views(ctx, page), nextCursor: rows.length > limit ? page[page.length - 1].id : null };
  }

  /* ───────── registering ───────── */

  private async daemonFor(u: Uow, daemonId: string) {
    const [d] = await u.tx.select().from(daemons).where(eq(daemons.id, daemonId));
    if (!d || d.deletedAt) throw ruleViolation("no such daemon, or it was deleted", { rule: "daemon_unavailable" });
    return d;
  }

  /**
   * Adds a printer to a daemon. The access code goes to the daemon first, over its authenticated
   * connection, and the printer is recorded only once the daemon has stored it. A printer whose
   * daemon was deleted is bound to the new one under its old id, keeping its history.
   */
  async create(ctx: Ctx, b: BodyOf<"createPrinter">): Promise<ReplyOf<"createPrinter">> {
    const [d] = await this.db.select().from(daemons).where(eq(daemons.id, b.daemonId));
    if (!d || d.deletedAt) throw ruleViolation("no such daemon, or it was deleted", { rule: "daemon_unavailable" });
    const [known] = await this.db
      .select({ p: printers, deletedAt: daemons.deletedAt })
      .from(printers)
      .innerJoin(daemons, eq(daemons.id, printers.daemonId))
      .where(and(eq(printers.brand, b.brand), eq(printers.serial, b.serial)));
    if (known && !known.deletedAt) throw ruleViolation("this printer is already registered", { rule: "serial_taken" });
    const [clash] = await this.db
      .select({ id: printers.id })
      .from(printers)
      .where(and(eq(printers.name, b.name), known ? ne(printers.id, known.p.id) : undefined));
    if (clash) throw ruleViolation("that name is in use", { rule: "name_taken" });
    /* A printer entered by hand and not heard on the network shows its model only once connected; the daemon then reports it offline. */
    const heard = this.hub.get(b.daemonId)?.discovered.find((f) => f.brand === b.brand && f.serial === b.serial);
    if (heard && !heard.supported) throw new Problem(422, "MODEL_NOT_SUPPORTED", "the daemon has no data for this printer model");
    const id = known?.p.id ?? uuidv7();
    await this.gateway.relayAccessCode(b.daemonId, id, b.accessCode);
    await this.work.run(async (u) => {
      await this.daemonFor(u, b.daemonId);
      const at = new Date();
      if (known) {
        const p = await lockPrinter(u, id);
        await u.tx
          .update(printers)
          .set({ daemonId: b.daemonId, host: b.host, name: b.name, note: b.note ?? p!.note, accessCodeSetAt: at, version: p!.version + 1 })
          .where(eq(printers.id, id));
        await this.audit.record(ctx, { action: "printer.rebind", targetType: "printer", targetId: id, before: { daemonId: p!.daemonId, host: p!.host }, after: { daemonId: b.daemonId, host: b.host } }, u.tx);
      } else {
        await u.tx.insert(printers).values({ id, brand: b.brand, serial: b.serial, name: b.name, daemonId: b.daemonId, host: b.host, note: b.note ?? null, accessCodeSetAt: at });
        await this.audit.record(ctx, { action: "printer.create", targetType: "printer", targetId: id, after: { name: b.name, brand: b.brand, serial: b.serial, host: b.host, daemonId: b.daemonId } }, u.tx);
      }
      /* Nothing is known about a printer until its daemon reports it; and the first report leads to "clear the bed", never straight to available. */
      await addReason(u, id, "OFFLINE", { data: { why: "NOT_REPORTED_YET" } });
      await settlePrinter(u, id);
      u.assignments.add(b.daemonId);
    });
    return this.detail(ctx, id);
  }

  async update(ctx: Ctx, printerId: string, b: BodyOf<"updatePrinter">): Promise<ReplyOf<"updatePrinter">> {
    await this.work.run(async (u) => {
      const p = await lockPrinter(u, printerId);
      if (!p) throw notFound("printer");
      if (p.version !== b.version) throw versionConflict(p.version);
      const set: Partial<typeof printers.$inferInsert> = { version: p.version + 1 };
      if (b.name !== undefined && b.name !== p.name) {
        const [clash] = await u.tx.select({ id: printers.id }).from(printers).where(eq(printers.name, b.name));
        if (clash) throw ruleViolation("that name is in use", { rule: "name_taken" });
        set.name = b.name;
      }
      if (b.host !== undefined) set.host = b.host;
      if (b.note !== undefined) set.note = b.note?.trim() || null;
      const active = await this.activeJob(u, p);
      if (b.disabled === true && !p.disabledAt) {
        /* Only a printer that has nothing on it can be put away. */
        if (active || (p.state !== "AVAILABLE" && p.state !== "ATTENTION")) throw stateConflict(p.state);
        set.disabledAt = new Date();
        set.openToApplicants = false;
        await addReason(u, p.id, "OFFLINE", { data: { why: "DISABLED" } });
      } else if (b.disabled === false && p.disabledAt) set.disabledAt = null;
      await u.tx.update(printers).set(set).where(eq(printers.id, p.id));
      await settlePrinter(u, p.id);
      const { version: _v, ...logged } = set;
      await this.audit.record(ctx, { action: "printer.update", targetType: "printer", targetId: p.id, before: { name: p.name, host: p.host, note: p.note, disabled: !!p.disabledAt }, after: logged }, u.tx);
      u.assignments.add(p.daemonId);
    });
    return this.detail(ctx, printerId);
  }

  /** Hands a new access code to the printer's daemon; the panel keeps only when it was set. */
  async setAccessCode(ctx: Ctx, printerId: string, accessCode: string): Promise<ReplyOf<"setPrinterAccessCode">> {
    const p = await this.row(printerId);
    await this.gateway.relayAccessCode(p.daemonId, p.id, accessCode);
    await this.work.run(async (u) => {
      await u.tx.update(printers).set({ accessCodeSetAt: new Date() }).where(eq(printers.id, p.id));
      await this.audit.record(ctx, { action: "printer.access_code", targetType: "printer", targetId: p.id }, u.tx);
      u.printers.add(p.id);
    });
    return this.detail(ctx, printerId);
  }

  /** Only a printer that never had a job can be deleted; any other is disabled, so its history stays. */
  async remove(ctx: Ctx, printerId: string, version: number) {
    await this.work.run(async (u) => {
      const p = await lockPrinter(u, printerId);
      if (!p) throw notFound("printer");
      if (p.version !== version) throw versionConflict(p.version);
      const [used] = await u.tx.select({ id: printJobs.id }).from(printJobs).where(eq(printJobs.printerId, p.id)).limit(1);
      if (used) throw ruleViolation("this printer has print records; disable it instead", { rule: "has_history" });
      await u.tx.delete(printers).where(eq(printers.id, p.id));
      await this.audit.record(ctx, { action: "printer.delete", targetType: "printer", targetId: p.id, before: { name: p.name, brand: p.brand, serial: p.serial } }, u.tx);
      u.assignments.add(p.daemonId);
      u.printers.add(p.id);
    });
  }

  async setOpen(ctx: Ctx, printerId: string, b: { version: number; open: boolean }) {
    await this.work.run(async (u) => {
      const p = await lockPrinter(u, printerId);
      if (!p) throw notFound("printer");
      if (p.version !== b.version) throw versionConflict(p.version);
      if (b.open && (!p.modelId || p.disabledAt)) throw ruleViolation("the printer has not reported its model yet, or is disabled", { rule: "not_openable" });
      await u.tx
        .update(printers)
        .set({ openToApplicants: b.open, version: p.version + 1 })
        .where(eq(printers.id, p.id));
      await this.audit.record(ctx, { action: "printer.open", targetType: "printer", targetId: p.id, before: { open: p.openToApplicants }, after: { open: b.open } }, u.tx);
      u.printers.add(p.id);
      u.queue = true;
    });
    return this.detail(ctx, printerId);
  }

  async setStar(ctx: Ctx, printerId: string, starred: boolean) {
    await this.work.run(async (u) => {
      const p = await lockPrinter(u, printerId);
      if (!p) throw notFound("printer");
      await u.tx.update(printers).set({ starred }).where(eq(printers.id, p.id));
      u.printers.add(p.id);
    });
    return this.views.card(ctx, await this.row(printerId));
  }

  /** A person corrects how many grams are left in a tray; that also confirms a count the panel had only assumed. */
  async setTrayGrams(ctx: Ctx, printerId: string, unit: number, slot: number, grams: number) {
    await this.work.run(async (u) => {
      const changed = await u.tx
        .update(trayGrams)
        .set({ grams, unconfirmed: false, updatedAt: new Date(), updatedBy: userIdOf(ctx) })
        .where(and(eq(trayGrams.printerId, printerId), eq(trayGrams.unit, unit), eq(trayGrams.slot, slot)))
        .returning({ unit: trayGrams.unit });
      if (!changed.length) throw notFound("tray");
      u.printers.add(printerId);
      u.todo = true;
    });
    const tray = (await this.views.trays(printerId, (await this.views.live(printerId))?.snapshot)).find((t) => t.unit === unit && t.slot === slot);
    if (!tray) throw notFound("tray");
    return tray;
  }

  /* ───────── maintenance, release, bed ───────── */

  private async locked(u: Uow, printerId: string, expectedState?: PrinterState): Promise<PrinterRow> {
    const p = await lockPrinter(u, printerId);
    if (!p) throw notFound("printer");
    if (expectedState && p.state !== expectedState) throw await this.conflict(u, p, expectedState);
    return p;
  }

  private async conflict(u: Uow, p: PrinterRow, expected?: string) {
    const reasons = (await u.tx.select({ reason: printerReasons.reason }).from(printerReasons).where(eq(printerReasons.printerId, p.id))).map((r) => r.reason);
    return new Problem(409, "STATE_CONFLICT", expected ? `is ${p.state}, expected ${expected}` : `not possible while ${p.state}`, { current: p.state, reasons });
  }

  private async activeJob(u: Uow, p: PrinterRow): Promise<JobRow | undefined> {
    if (!p.currentJobId) return undefined;
    const [job] = await u.tx
      .select()
      .from(printJobs)
      .where(and(eq(printJobs.id, p.currentJobId), ne(printJobs.phase, "ENDED")));
    return job;
  }

  private async has(u: Uow, printerId: string, reason: "OFFLINE" | "JUDGE") {
    const [r] = await u.tx
      .select({ id: printerReasons.id })
      .from(printerReasons)
      .where(and(eq(printerReasons.printerId, printerId), eq(printerReasons.reason, reason)));
    return !!r;
  }

  /**
   * Marks the printer as under maintenance. It keeps reporting and can still be controlled; it only
   * drops out of the system's suggestions. Nothing running is stopped.
   */
  async setMaintenance(ctx: Ctx, printerId: string, reason: string): Promise<ReplyOf<"setMaintenance">> {
    await this.work.run(async (u) => {
      const p = await this.locked(u, printerId);
      if (p.disabledAt) throw stateConflict("DISABLED");
      await u.tx.update(printers).set({ maintenanceSince: p.maintenanceSince ?? new Date(), maintenanceBy: userIdOf(ctx), maintenanceReason: reason }).where(eq(printers.id, p.id));
      await u.tx.insert(printerEvents).values({ printerId: p.id, kind: "MAINTENANCE_SET", actorId: userIdOf(ctx), data: { reason } });
      await this.audit.record(ctx, { action: "printer.maintenance.set", targetType: "printer", targetId: p.id, reason }, u.tx);
      u.printers.add(p.id);
      u.queue = true;
    });
    return this.detail(ctx, printerId);
  }

  /** Ending maintenance never makes a printer available by itself: one that is idle waits for the bed to be checked. */
  async clearMaintenance(ctx: Ctx, printerId: string): Promise<ReplyOf<"clearMaintenance">> {
    await this.work.run(async (u) => {
      const p = await this.locked(u, printerId);
      if (!p.maintenanceSince) throw stateConflict("NOT_IN_MAINTENANCE");
      const set: Partial<typeof printers.$inferInsert> = { maintenanceSince: null, maintenanceBy: null, maintenanceReason: null };
      if (p.state === "AVAILABLE") Object.assign(set, { state: "CLEARING_REQUIRED", stateSince: new Date() });
      await u.tx.update(printers).set(set).where(eq(printers.id, p.id));
      await u.tx.insert(printerEvents).values({ printerId: p.id, kind: "MAINTENANCE_CLEARED", actorId: userIdOf(ctx), data: {} });
      await settlePrinter(u, p.id);
      await this.audit.record(ctx, { action: "printer.maintenance.clear", targetType: "printer", targetId: p.id }, u.tx);
      u.queue = true;
    });
    return this.detail(ctx, printerId);
  }

  /**
   * Takes away the attention reasons a person may clear: a failed file transfer, and an error the
   * printer no longer reports. Being offline, an outdated daemon, a live error and an unknown job
   * outcome go only when the fact behind them does. The printer then waits for its bed to be checked.
   */
  async release(ctx: Ctx, printerId: string, b: BodyOf<"releasePrinter">): Promise<ReplyOf<"releasePrinter">> {
    await this.work.run(async (u) => {
      const p = await this.locked(u, printerId, b.expectedState);
      const offline = await this.has(u, p.id, "OFFLINE");
      const s = offline ? undefined : (await this.views.live(p.id, u.tx))?.snapshot;
      if (s && RUNNING_STATES.has(s.state)) throw ruleViolation("the printer reports it is still running", { rule: "still_running" });
      const [live] = await u.tx
        .select({ id: printerErrors.id })
        .from(printerErrors)
        .where(and(eq(printerErrors.printerId, p.id), isNull(printerErrors.clearedAt), eq(printerErrors.blocksJob, true)))
        .limit(1);
      const reasons = await u.tx.select().from(printerReasons).where(eq(printerReasons.printerId, p.id));
      const gone = reasons.filter((r) => RELEASABLE.has(r.reason) && !(r.reason === "ERROR" && (live || r.jobId)));
      if (!gone.length) throw new Problem(409, "STATE_CONFLICT", "none of the printer's reasons can be cleared by hand", { current: p.state, reasons: reasons.map((r) => r.reason) });
      await u.tx.delete(printerReasons).where(inArray(printerReasons.id, gone.map((r) => r.id)));
      await u.tx.insert(printerEvents).values({ printerId: p.id, kind: "ATTENTION_RELEASED", actorId: userIdOf(ctx), data: { reasons: gone.map((r) => r.reason), reason: b.reason } });
      await settlePrinter(u, p.id);
      await this.audit.record(ctx, { action: "printer.release", targetType: "printer", targetId: p.id, reason: b.reason, before: { reasons: reasons.map((r) => r.reason) }, after: { removed: gone.map((r) => r.reason) } }, u.tx);
    });
    return this.detail(ctx, printerId);
  }

  /** The one way a printer becomes available: someone confirms nothing is on the bed. A finished print still on it is handled by storing the order instead. */
  async confirmBedCleared(ctx: Ctx, printerId: string, expectedJobId: string | null): Promise<ReplyOf<"confirmBedCleared">> {
    await this.work.run(async (u) => {
      const p = await this.locked(u, printerId, "CLEARING_REQUIRED");
      /* The request names the print the person saw on the bed, so a late click cannot release the next one. */
      if ((p.currentJobId ?? null) !== (expectedJobId ?? null)) throw jobMismatch(p.currentJobId);
      if (p.currentJobId) {
        const [waiting] = await u.tx
          .select({ id: orders.id })
          .from(orders)
          .where(and(eq(orders.currentJobId, p.currentJobId), eq(orders.status, "PRINTED")));
        if (waiting) throw new Problem(422, "ORDER_NOT_STORED", "the finished print is still to be stored; store the order instead", { orderId: waiting.id });
      }
      await u.tx.update(printers).set({ state: "AVAILABLE", stateSince: new Date(), currentJobId: null }).where(eq(printers.id, p.id));
      await u.tx.insert(printerEvents).values({ printerId: p.id, kind: "BED_CLEARED", actorId: userIdOf(ctx), jobId: expectedJobId, data: {} });
      await settlePrinter(u, p.id);
      await this.audit.record(ctx, { action: "printer.bed_cleared", targetType: "printer", targetId: p.id }, u.tx);
      u.queue = true;
    });
    return this.detail(ctx, printerId);
  }

  /* ───────── commands ───────── */

  /**
   * Stop. The request names the job and the device run the person was looking at, so a late click
   * cannot stop the next print; the daemon checks the run again before it sends anything. Nothing
   * changes here except that the request is on record: the job ends when the printer reports it.
   */
  async stop(ctx: Ctx, printerId: string, b: BodyOf<"stopPrint">): Promise<ReplyOf<"stopPrint">> {
    return this.work.run(async (u) => {
      const p = await this.locked(u, printerId, b.expectedState);
      const job = await this.activeJob(u, p);
      if (!job || job.id !== b.expectedJobId) throw jobMismatch(job?.id ?? null);
      if ((job.runIdentity ?? null) !== (b.expectedRunIdentity ?? null)) throw jobMismatch(job.id);
      this.commands.requireOnline(p.daemonId);
      await record(u, ctx, { orderId: job.orderId, kind: "print.stop_requested", jobId: job.id, note: b.reason, noteVisible: b.reasonVisible ?? true });
      const c = await this.commands.enqueue(u, ctx, {
        daemonId: p.daemonId,
        printerId: p.id,
        jobId: job.id,
        kind: "job.stop",
        params: { jobRef: job.id, ...(job.runIdentity ? { expectedRunIdentity: job.runIdentity } : {}) },
      });
      await this.audit.record(ctx, { action: "printer.stop", targetType: "printer", targetId: p.id, reason: b.reason, after: { jobId: job.id, runIdentity: job.runIdentity, commandId: c.id } }, u.tx);
      return { commandId: c.id, printerId: p.id, jobId: job.id };
    });
  }

  /** Writes the filament of a tray that has no RFID spool; the printer's next report shows whether it took it. */
  async setTrayFilament(ctx: Ctx, printerId: string, unit: number, slot: number, b: BodyOf<"setTrayFilament">): Promise<ReplyOf<"setTrayFilament">> {
    const [type] = await this.db
      .select()
      .from(filamentTypes)
      .where(and(eq(filamentTypes.id, b.typeId), isNull(filamentTypes.deletedAt)));
    if (!type) throw notFound("filament type");
    const p = await this.row(printerId);
    const tray = (await this.views.trays(p.id, (await this.views.live(p.id))?.snapshot)).find((t) => t.unit === unit && t.slot === slot);
    if (!tray) throw notFound("tray");
    if (tray.rfid) throw ruleViolation("a tray with an RFID spool is set by the spool", { rule: "rfid_tray" });
    const job = await this.db.transaction((tx) => this.activeJob({ tx } as unknown as Uow, p));
    if (job && (job.mapping as { entries: { tray: { unit: number; slot: number } }[] } | null)?.entries.some((m) => m.tray.unit === unit && m.tray.slot === slot)) throw stateConflict("IN_USE");
    return this.command(ctx, printerId, "tray.set", { unit, slot, filament: { brand: type.brand, material: type.material, subType: type.subType, colour: b.colour.toUpperCase(), nozzleTempMin: type.nozzleTempMin, nozzleTempMax: type.nozzleTempMax } }, "TRAY");
  }

  /** Asks the daemon what the printer has on its storage, and waits a little for the answer. */
  async storage(printerId: string): Promise<ReplyOf<"getPrinterStorage">> {
    const p = await this.row(printerId);
    const accepted = await this.command({ actor: { type: "SYSTEM", id: null, permissions: new Set() }, ip: null, userAgent: null, requestId: null }, printerId, "storage.list", {});
    const until = Date.now() + STORAGE_WAIT_MS;
    while (Date.now() < until) {
      const [c] = await this.db.select().from(daemonCommands).where(eq(daemonCommands.id, accepted.commandId));
      const r = c?.result as { status?: string; data?: { media?: unknown[]; files?: unknown[] } } | null;
      if (r && (r.status === "DONE" || r.status === "FAILED" || r.status === "REJECTED" || r.status === "EXPIRED")) {
        if (r.status !== "DONE") break;
        return { media: (r.data?.media ?? []) as ReplyOf<"getPrinterStorage">["media"], files: (r.data?.files ?? []) as ReplyOf<"getPrinterStorage">["files"] };
      }
      await new Promise((ok) => setTimeout(ok, 250));
    }
    throw new Problem(409, "PRINTER_UNREACHABLE", `the daemon of printer ${p.id} did not list its storage in time`);
  }

  /** Read-only and device-control commands, passed on as they are; the adapter and the firmware decide what is possible. */
  async command(ctx: Ctx, printerId: string, kind: "refresh" | "control" | "error.resolve" | "storage.list" | "tray.set", params: Record<string, unknown>, category?: string): Promise<Schemas["CommandAccepted"]> {
    return this.work.run(async (u) => {
      const p = await this.locked(u, printerId);
      if (p.disabledAt) throw stateConflict("DISABLED");
      this.commands.requireOnline(p.daemonId);
      if (kind === "error.resolve") {
        const [e] = await u.tx
          .select()
          .from(printerErrors)
          .where(and(eq(printerErrors.printerId, p.id), eq(printerErrors.errorId, String(params.errorId)), isNull(printerErrors.clearedAt)));
        if (!e) throw notFound("error");
        /* Only the choices the printer itself offered for this error. */
        if (!(e.actions as { action: string }[]).some((a) => a.action === params.action)) throw ruleViolation("the printer does not offer that action for this error", { rule: "action_not_offered" });
      }
      const c = await this.commands.enqueue(u, ctx, { daemonId: p.daemonId, printerId: p.id, kind, params, category });
      if (kind === "error.resolve") await u.tx.update(printerErrors).set({ resolvedAction: String(params.action), resolvedBy: userIdOf(ctx), commandId: c.id }).where(and(eq(printerErrors.printerId, p.id), eq(printerErrors.errorId, String(params.errorId))));
      if (kind !== "refresh" && kind !== "storage.list") await this.audit.record(ctx, { action: `printer.${kind}`, targetType: "printer", targetId: p.id, after: { ...params, commandId: c.id } }, u.tx);
      return { commandId: c.id, printerId: p.id };
    });
  }
}
