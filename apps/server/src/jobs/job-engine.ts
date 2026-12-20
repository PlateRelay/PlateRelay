import { Injectable } from "@nestjs/common";
import { and, eq, inArray, sql } from "drizzle-orm";
import { type Ctx, userIdOf } from "../common/ctx.js";
import type { Uow } from "../core/uow.js";
import { daemonCommands, fileChecks, orders, orderVersions, printerReasons, printers, printJobs, trayGrams } from "../db/schema.js";
import { record, type RecordKind } from "../orders/records.js";
import { SettingsService } from "../settings/settings.service.js";
import { addReason, removeReason, settlePrinter } from "./printer-state.js";

export type JobRow = typeof printJobs.$inferSelect;
export type JobOutcome = NonNullable<JobRow["outcome"]>;
export type PauseReason = NonNullable<JobRow["pauseReason"]>;

export interface MappingEntry {
  sliceSlot: number;
  extruder: number | null;
  tray: { unit: number; slot: number };
  suggested?: { unit: number; slot: number } | null;
  checks?: { rule: string; result: string; deltaE?: number | null }[];
  mismatchReason?: string | null;
  reasonVisibleToApplicant?: boolean;
  /** Hotend label on printers with a hotend rack. */
  hotend?: string | null;
}

export interface EndDetails {
  /** Why it failed or was stopped: the reason picked when stopping, or what the printer said. */
  failReason?: string | null;
  /** Shown on the timeline record. */
  note?: string | null;
  noteVisible?: boolean;
  /** Timeline record to write instead of the default for the outcome. */
  recordKind?: RecordKind;
  /** SEND_FAILED only: what the daemon reported. No "send failed" reason is raised when the printer was simply busy or had been used. */
  sendFailure?: { code: string | null; attempts?: unknown };
  data?: Record<string, unknown>;
}

/* Where each outcome takes the order, and the timeline record it leaves. */
const OUTCOME = {
  FINISHED: { order: "PRINTED", record: "print.finished" },
  FAILED: { order: "FAILED", record: "print.failed" },
  STOPPED_BEFORE_START: { order: "QUEUED", record: "dispatch.stopped_before_start" },
  START_FAILED: { order: "QUEUED", record: "dispatch.start_failed" },
  SEND_FAILED: { order: "QUEUED", record: "dispatch.send_failed" },
} as const satisfies Record<JobOutcome, { order: string; record: RecordKind }>;

/* The printer was busy or had run something since the dispatch: nothing is wrong with the transfer itself. */
const NOT_A_TRANSFER_PROBLEM = new Set(["NOT_ALLOWED_IN_STATE"]);

/**
 * The only place that moves an order into or out of DISPATCHED, PRINTING, FAILED and PRINTED on
 * account of a print, and a printer into or out of work. A print job is one single-plate run on one
 * printer, whoever started it: the panel (with an order or without one) or someone at the printer.
 * Whatever happens to a run is first applied to its job; the job's change then moves its order (if
 * it has one) and the printer, all in the caller's transaction:
 *
 *   job created                  order → DISPATCHED          printer → working
 *   → preparing, ⇄ paused        order unchanged             error and runout pauses raise a reason
 *   → printing                   order → PRINTING
 *   ended FINISHED               order → PRINTED             printer → clearing required
 *   ended FAILED                 order → FAILED              printer → clearing required
 *   ended before the start       order → QUEUED, same place  printer → clearing required
 *   ended SEND_FAILED            order → QUEUED, same place  printer gets the "send failed" reason
 *   closed without an ending     order unchanged             printer → clearing required
 *
 * Callers hold the printer's row lock (lockPrinter) before calling anything here.
 */
@Injectable()
export class JobEngine {
  constructor(private readonly settings: SettingsService) {}

  /** A print the panel starts, with or without an order. The caller has checked the printer and the order. */
  async create(
    u: Uow,
    ctx: Ctx,
    input: {
      order: { id: string; versionId: string; versionN: number } | null;
      printerId: string;
      fileId: string;
      plateIndex: number;
      parts: { id: number; name: string }[] | null;
      mapping: MappingEntry[];
      mappingSettingsVersion: number;
      bedType: string | null;
      printOptions: Record<string, string> | null;
      timelapse: boolean;
      suggested: boolean | null;
      bypassedOrderIds: string[];
      dispatchedBy: string | null;
    },
  ): Promise<JobRow> {
    const attempt = input.order ? await this.nextAttempt(u, input.order.id) : null;
    const now = new Date();
    const [job] = await u.tx
      .insert(printJobs)
      .values({
        source: "PANEL",
        attempt,
        orderId: input.order?.id ?? null,
        versionId: input.order?.versionId ?? null,
        printerId: input.printerId,
        fileId: input.fileId,
        plateIndex: input.plateIndex,
        parts: input.parts,
        dispatchedBy: input.dispatchedBy,
        dispatchedAt: now,
        observedAt: now,
        suggested: input.suggested,
        bypassedOrderIds: input.bypassedOrderIds,
        bedType: input.bedType,
        mapping: { entries: input.mapping },
        mappingSettingsVersion: input.mappingSettingsVersion,
        printOptions: input.printOptions,
        timelapse: input.timelapse,
      })
      .returning();
    await u.tx.update(printers).set({ currentJobId: job.id }).where(eq(printers.id, input.printerId));
    if (input.order) {
      await u.tx.update(orders).set({ status: "DISPATCHED", printerId: input.printerId, currentJobId: job.id, bypassedSince: null }).where(eq(orders.id, input.order.id));
      const mismatches = input.mapping.filter((m) => m.mismatchReason).map((m) => ({ sliceSlot: m.sliceSlot, reason: m.mismatchReason, visible: m.reasonVisibleToApplicant ?? true }));
      await record(u, ctx, { orderId: input.order.id, kind: "dispatch.created", from: "QUEUED", to: "DISPATCHED", versionN: input.order.versionN, jobId: job.id, data: { attempt, printerId: input.printerId, mismatches } });
      u.queue = true;
    }
    await settlePrinter(u, input.printerId);
    return job;
  }

  /**
   * A run the panel did not start showed up on the printer (started on its screen, or from the
   * slicer). It gets an ordinary job of its own, under the reference the daemon gave it; nothing
   * about it is guessed (no order, no file, no operator).
   */
  async observeExternal(u: Uow, printerId: string, jobRef: string, runIdentity: string | null, deviceName: string | null, at = new Date()): Promise<JobRow> {
    const [job] = await u.tx
      .insert(printJobs)
      .values({ id: jobRef, source: "EXTERNAL", runIdentity, printerId, deviceName, observedAt: at, phase: "PREPARING", phaseSince: at, preparedAt: at })
      .returning();
    await u.tx.update(printers).set({ currentJobId: job.id }).where(eq(printers.id, printerId));
    await settlePrinter(u, printerId);
    return job;
  }

  /** Notes the device run a job is, the first time the daemon names it. */
  async identify(u: Uow, job: JobRow, runIdentity: string): Promise<JobRow> {
    if (job.runIdentity === runIdentity) return job;
    if (job.runIdentity) return job;
    return this.update(u, job, { runIdentity });
  }

  /**
   * The start command went out, or the printer reports preparing this job. Only the printer's own
   * report sets prepared_at: that is how the panel knows the start command really arrived.
   */
  async preparing(u: Uow, job: JobRow, reportedByPrinter: boolean, at = new Date()): Promise<JobRow> {
    if (job.phase === "ENDED") return job;
    const set: Partial<JobRow> = {};
    if (job.phase === "TRANSFERRING") Object.assign(set, { phase: "PREPARING", phaseSince: at });
    if (reportedByPrinter && !job.preparedAt) set.preparedAt = at;
    if (!Object.keys(set).length) return job;
    u.printers.add(job.printerId);
    if (job.orderId) u.orders.add(job.orderId);
    u.todo = true;
    return this.update(u, job, set);
  }

  /** The printer reports the print has begun. */
  async printing(u: Uow, ctx: Ctx, job: JobRow, at = new Date()): Promise<JobRow> {
    if (job.phase === "ENDED" || job.phase === "PRINTING") return job;
    if (job.phase === "PAUSED") {
      /* A pause while preparing that ends with the print starting: the pause is over. */
      job = await this.resume(u, ctx, job, at);
      if (job.phase === "PRINTING") return job;
    }
    const next = await this.update(u, job, { phase: "PRINTING", phaseSince: at, preparedAt: job.preparedAt ?? at, startedAt: job.startedAt ?? at });
    await this.moveOrder(u, ctx, job, "PRINTING", "print.started");
    u.printers.add(job.printerId);
    return next;
  }

  /** The printer reports a pause. Pauses caused by an error or by running out of filament need a person, so the printer gets the ERROR reason; a pause someone asked for does not. */
  async pause(u: Uow, ctx: Ctx, job: JobRow, reason: PauseReason, at = new Date()): Promise<JobRow> {
    if (job.phase === "ENDED") return job;
    const from = job.phase === "PAUSED" ? job.pausedFrom! : job.phase === "PRINTING" ? "PRINTING" : "PREPARING";
    const next = await this.update(u, job, { phase: "PAUSED", phaseSince: job.phase === "PAUSED" ? job.phaseSince : at, pausedFrom: from, pauseReason: reason, preparedAt: job.preparedAt ?? at });
    if (reason !== "USER") await addReason(u, job.printerId, "ERROR", { jobId: job.id });
    else await removeReason(u, job.printerId, "ERROR", job.id);
    if (job.phase !== "PAUSED" || job.pauseReason !== reason) await record(u, ctx, { orderId: job.orderId, kind: "print.paused", jobId: job.id, data: { reason } });
    await settlePrinter(u, job.printerId);
    return next;
  }

  /** The printer reports it carries on. A pause while preparing goes back to preparing: only the printer's own report of the start counts as started. */
  async resume(u: Uow, ctx: Ctx, job: JobRow, at = new Date()): Promise<JobRow> {
    if (job.phase !== "PAUSED") return job;
    const next = await this.update(u, job, {
      phase: job.pausedFrom!,
      phaseSince: at,
      pausedFrom: null,
      pauseReason: null,
      pausedMs: job.pausedMs + Math.max(0, at.getTime() - job.phaseSince.getTime()),
    });
    await removeReason(u, job.printerId, "ERROR", job.id);
    await record(u, ctx, { orderId: job.orderId, kind: "print.resumed", jobId: job.id });
    await settlePrinter(u, job.printerId);
    return next;
  }

  /**
   * The job is over. An ended job never changes again; if its run shows up later it is a run of its
   * own. A job closed earlier without a known ending may still learn how it ended: the outcome is
   * filled in for the record, but its order, if a person already dealt with it, does not move again.
   */
  async end(u: Uow, ctx: Ctx, job: JobRow, outcome: JobOutcome, d: EndDetails = {}, at = new Date()): Promise<JobRow> {
    if (job.phase === "ENDED") {
      if (job.outcome || !job.closedAt) return job;
      return this.update(u, job, { outcome, endedAt: at, failReason: d.failReason ?? null });
    }
    const pausedMs = job.phase === "PAUSED" ? job.pausedMs + Math.max(0, at.getTime() - job.phaseSince.getTime()) : job.pausedMs;
    const { retentionDays } = await this.settings.get("data");
    const expires = retentionDays ? new Date(at.getTime() + retentionDays * 86_400_000) : null;
    const next = await this.update(u, job, {
      phase: "ENDED",
      phaseSince: at,
      pausedFrom: null,
      pauseReason: null,
      pausedMs,
      outcome,
      endedAt: at,
      failReason: d.failReason ?? null,
      /* A print without an order keeps its file for the retention time after it ends. */
      filesExpireAt: job.orderId || job.source === "EXTERNAL" ? null : expires,
    });

    const to = OUTCOME[outcome];
    const extra: Partial<typeof orders.$inferInsert> = {};
    if (to.order === "QUEUED") Object.assign(extra, { printerId: null, currentJobId: null });
    if (to.order === "FAILED") Object.assign(extra, { closedAt: at, filesExpireAt: expires });
    await this.moveOrder(u, ctx, job, to.order, d.recordKind ?? to.record, extra, { note: d.note ?? null, noteVisible: d.noteVisible ?? false, data: { outcome, ...(d.failReason ? { reason: d.failReason } : {}), ...d.data } });
    if (to.order === "QUEUED" && job.orderId) u.queue = true;

    await this.deductTrays(u, next);
    await this.voidStart(u, job.id, at);

    /* Reasons this job raised go with it; the printer keeps any others (unreachable, another error…). */
    await u.tx.delete(printerReasons).where(and(eq(printerReasons.printerId, job.printerId), eq(printerReasons.jobId, job.id), inArray(printerReasons.reason, ["ERROR", "JUDGE"])));
    if (outcome === "SEND_FAILED" && !NOT_A_TRANSFER_PROBLEM.has(d.sendFailure?.code ?? "")) {
      await addReason(u, job.printerId, "SEND_FAILED", { jobId: job.id, data: { code: d.sendFailure?.code ?? null, attempts: d.sendFailure?.attempts ?? [] } });
    }
    await settlePrinter(u, job.printerId);
    return next;
  }

  /**
   * Stops tracking a run whose ending is unknown, once it is certain it will not go on. The outcome
   * stays empty and no end time is made up; the order, if any, is left for a person to deal with.
   * The printer is not released: it still needs its bed checked.
   */
  async close(u: Uow, job: JobRow, reason: "TECHNICAL_END" | "NO_LONGER_CURRENT", evidence: Record<string, unknown>, at = new Date()): Promise<JobRow> {
    if (job.phase === "ENDED") return job;
    const next = await this.update(u, job, { phase: "ENDED", phaseSince: at, pausedFrom: null, pauseReason: null, closedAt: at, closureReason: reason, closureEvidence: evidence });
    await this.voidStart(u, job.id, at);
    await u.tx.delete(printerReasons).where(and(eq(printerReasons.printerId, job.printerId), eq(printerReasons.jobId, job.id), inArray(printerReasons.reason, ["ERROR", "JUDGE"])));
    if (job.orderId) {
      u.orders.add(job.orderId);
      u.todo = true;
    }
    await settlePrinter(u, job.printerId);
    return next;
  }

  /**
   * Links a job that has no order to a queued order, after the fact. The order catches up with what
   * the job already did; nothing is sent to the printer and nothing is done twice (no tray
   * deduction, no photo). The printer is not touched.
   */
  async link(u: Uow, ctx: Ctx, job: JobRow, order: { id: string; versionId: string; versionN: number }, basis: "VERIFIED" | "OPERATOR_CONFIRMED", note: string | null): Promise<JobRow> {
    const at = new Date();
    const attempt = await this.nextAttempt(u, order.id);
    const next = await this.update(u, job, { orderId: order.id, versionId: order.versionId, attempt, linkedAt: at, linkedBy: userIdOf(ctx), linkBasis: basis, filesExpireAt: null });
    const live = job.phase !== "ENDED";
    const status = live || !job.outcome ? (job.startedAt || job.phase === "PRINTING" || job.pausedFrom === "PRINTING" ? "PRINTING" : "DISPATCHED") : OUTCOME[job.outcome].order;
    const { retentionDays } = await this.settings.get("data");
    const set: Partial<typeof orders.$inferInsert> = { status, printerId: status === "QUEUED" ? null : job.printerId, currentJobId: status === "QUEUED" ? null : job.id, bypassedSince: null };
    if (status === "FAILED") Object.assign(set, { closedAt: at, filesExpireAt: retentionDays ? new Date(at.getTime() + retentionDays * 86_400_000) : null });
    await u.tx.update(orders).set(set).where(eq(orders.id, order.id));
    await record(u, ctx, { orderId: order.id, kind: "dispatch.linked", from: "QUEUED", to: status, versionN: order.versionN, jobId: job.id, note, noteVisible: false, data: { attempt, basis, printerId: job.printerId } });
    u.queue = true;
    u.printers.add(job.printerId);
    return next;
  }

  /** A start command still on its way is void: it must not be handed to the daemon again after a reconnect. */
  private async voidStart(u: Uow, jobId: string, at: Date) {
    await u.tx
      .update(daemonCommands)
      .set({ status: "EXPIRED", finishedAt: at })
      .where(and(eq(daemonCommands.jobId, jobId), eq(daemonCommands.kind, "job.start"), inArray(daemonCommands.status, ["QUEUED", "SENT"])));
  }

  private async nextAttempt(u: Uow, orderId: string): Promise<number> {
    const [{ attempts }] = await u.tx.select({ attempts: sql<number>`count(*)::int` }).from(printJobs).where(eq(printJobs.orderId, orderId));
    return attempts + 1;
  }

  private async update(u: Uow, job: JobRow, set: Partial<JobRow>): Promise<JobRow> {
    const [next] = await u.tx.update(printJobs).set(set).where(eq(printJobs.id, job.id)).returning();
    return next;
  }

  /** Moves the job's order, if the job is still the order's current one. */
  private async moveOrder(
    u: Uow,
    ctx: Ctx,
    job: JobRow,
    to: "PRINTING" | "PRINTED" | "FAILED" | "QUEUED",
    kind: RecordKind,
    extra: Partial<typeof orders.$inferInsert> = {},
    rec: { note?: string | null; noteVisible?: boolean; data?: Record<string, unknown> } = {},
  ) {
    if (!job.orderId) return;
    const [order] = await u.tx.select().from(orders).where(eq(orders.id, job.orderId)).for("update");
    if (!order || order.currentJobId !== job.id || (order.status !== "DISPATCHED" && order.status !== "PRINTING")) return;
    await u.tx
      .update(orders)
      .set({ status: to, ...extra })
      .where(eq(orders.id, order.id));
    await record(u, ctx, { orderId: order.id, kind, from: order.status, to, jobId: job.id, ...rec });
    u.todo = true;
  }

  /** Grams the slicer planned per filament slot for this job's plate; empty when the file is unknown. */
  async plannedGrams(u: Uow, job: Pick<JobRow, "versionId" | "fileId" | "plateIndex">): Promise<Map<number, number>> {
    let filaments: { slot: number; usedGrams: number }[] | undefined;
    if (job.versionId) {
      const [version] = await u.tx.select({ filaments: orderVersions.filaments }).from(orderVersions).where(eq(orderVersions.id, job.versionId));
      filaments = version?.filaments as typeof filaments;
    } else if (job.fileId && job.plateIndex != null) {
      const [check] = await u.tx.select({ plates: fileChecks.plates }).from(fileChecks).where(eq(fileChecks.fileId, job.fileId));
      filaments = (check?.plates as { index: number; filaments: { slot: number; usedGrams: number }[] }[] | undefined)?.find((p) => p.index === job.plateIndex)?.filaments;
    }
    return new Map(filaments?.map((f) => [f.slot, f.usedGrams]));
  }

  /**
   * Takes what the job used out of each tray's gram count, by the grams the slicer planned per
   * filament: all of it for a finished print, the reported share of it for one that failed or was
   * stopped after starting, nothing for one that never started. Runs with an unknown file or
   * mapping take nothing.
   */
  private async deductTrays(u: Uow, job: JobRow) {
    const percent = (job.lastProgress as { percent?: number } | null)?.percent ?? 0;
    const share = job.outcome === "FINISHED" ? 1 : job.outcome === "FAILED" && job.startedAt ? Math.min(100, Math.max(0, percent)) / 100 : 0;
    const entries = (job.mapping as { entries: MappingEntry[] } | null)?.entries;
    if (!share || !entries?.length) return;
    const planned = await this.plannedGrams(u, job);
    for (const m of entries) {
      const grams = Math.round((planned.get(m.sliceSlot) ?? 0) * share);
      if (!grams) continue;
      await u.tx
        .update(trayGrams)
        .set({ grams: sql`greatest(0, ${trayGrams.grams} - ${grams})`, updatedAt: new Date() })
        .where(and(eq(trayGrams.printerId, job.printerId), eq(trayGrams.unit, m.tray.unit), eq(trayGrams.slot, m.tray.slot)));
    }
  }
}
