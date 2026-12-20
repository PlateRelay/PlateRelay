import { Inject, Injectable } from "@nestjs/common";
import { and, asc, desc, eq, inArray, isNotNull, isNull, ne, sql } from "drizzle-orm";
import { can, type Ctx } from "../common/ctx.js";
import type { ReplyOf, Schemas } from "../common/contract.js";
import { DB, type Db } from "../db/db.js";
import { modelBedTypes, orders, orderVersions, printerReasons, printers, printJobs, trayGrams } from "../db/schema.js";
import type { MappingEntry } from "../jobs/job-engine.js";
import { JobsService } from "../jobs/jobs.service.js";
import { nozzleViews, PrinterViews } from "../printers/views.js";
import { ResourcesService } from "../resources/resources.service.js";
import { SettingsService } from "../settings/settings.service.js";
import { WaitEstimator } from "./wait.js";

type Todo = Schemas["TodoItem"];

/** The pages that show many things at once: the overview, what can be printed right now, and what is waiting for staff. All of it is worked out on request from current rows. */
@Injectable()
export class OverviewService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly printerViews: PrinterViews,
    private readonly settings: SettingsService,
    private readonly resourcesService: ResourcesService,
    private readonly jobs: JobsService,
    private readonly wait: WaitEstimator,
  ) {}

  private async showWait(ctx: Ctx) {
    return can(ctx, "queue:wait:view") && (can(ctx, "order:view:any") || (await this.settings.get("orders")).showWait);
  }

  async overview(ctx: Ctx): Promise<ReplyOf<"getOverview">> {
    const rows = await this.db.select().from(printers).where(isNull(printers.disabledAt)).orderBy(desc(printers.starred), asc(printers.name));
    const [{ waiting }] = await this.db.select({ waiting: sql<number>`count(*)::int` }).from(orders).where(eq(orders.status, "QUEUED"));
    const queue: ReplyOf<"getOverview">["queue"] = { waiting, wait: (await this.showWait(ctx)) ? await this.wait.forNewOrder() : null };
    if (can(ctx, "order:review")) {
      const [r] = await this.db
        .select({ n: sql<number>`count(*)::int`, revisions: sql<number>`count(${orders.pendingVersionId})::int`, since: sql<string | null>`min(${orders.submittedAt})` })
        .from(orders)
        .where(eq(orders.status, "PENDING_REVIEW"));
      queue.pendingReview = r.n;
      queue.pendingRevisions = r.revisions;
      queue.pendingReviewSince = r.since ? new Date(r.since).toISOString() : null;
    }
    if (can(ctx, "settings:manage")) queue.restoredTo = null;
    return { printers: await this.printerViews.cards(ctx, rows), queue };
  }

  /** What an applicant can slice for: the open printers by model, with their nozzles and the plates this site uses. */
  async resources(ctx: Ctx): Promise<ReplyOf<"getResources">> {
    const rows = await this.db
      .select()
      .from(printers)
      .where(and(eq(printers.openToApplicants, true), isNull(printers.disabledAt), isNotNull(printers.modelId)));
    const beds = await this.db.select().from(modelBedTypes);
    const models = new Map((await this.resourcesService.models()).map((m) => [m.id, m]));
    const byModel = new Map<string, ReplyOf<"getResources">["printers"][number]>();
    for (const p of rows) {
      const m = byModel.get(p.modelId!) ?? {
        modelId: p.modelId!,
        modelName: models.get(p.modelId!)?.name ?? p.modelName ?? p.modelId!,
        nozzles: [],
        count: 0,
        available: 0,
        bedTypes: beds.filter((b) => b.modelId === p.modelId).map((b) => b.bedType),
      };
      m.count++;
      if (p.state === "AVAILABLE" && !p.maintenanceSince) m.available++;
      if (!m.nozzles.length) m.nozzles = nozzleViews(this.printerViews.nozzlesOf(p));
      byModel.set(p.modelId!, m);
    }
    const { applicantPicksBed } = await this.settings.get("orders");
    const list = [...byModel.values()];
    return {
      printers: list,
      catalog: await this.resourcesService.catalog({ visibleOnly: true }),
      wait: (await this.showWait(ctx)) ? await this.wait.forNewOrder() : null,
      bedTypes: applicantPicksBed ? [...new Set(list.flatMap((m) => m.bedTypes))] : null,
    };
  }

  /** Everything waiting for a person, oldest first. Each item goes away by itself when what caused it is dealt with. */
  async todo(ctx: Ctx): Promise<ReplyOf<"getTodo">> {
    const out: Todo[] = [];
    const now = Date.now();
    const devices = await this.settings.get("devices");
    const iso = (d: Date) => d.toISOString();
    const names = new Map((await this.db.select({ id: printers.id, name: printers.name }).from(printers)).map((p) => [p.id, p.name]));
    const item = (kind: Todo["kind"], since: Date, o: { id: string; number: number } | null, printerId: string | null, data: Record<string, unknown> = {}): Todo => ({
      kind,
      since: iso(since),
      orderId: o?.id ?? null,
      orderNumber: o?.number ?? null,
      printerId,
      printerName: printerId ? (names.get(printerId) ?? null) : null,
      data,
    });

    if (can(ctx, "printer:operate")) {
      const stored = await this.db
        .select({ order: orders, endedAt: printJobs.endedAt })
        .from(orders)
        .leftJoin(printJobs, eq(printJobs.id, orders.currentJobId))
        .where(eq(orders.status, "PRINTED"));
      for (const { order: o, endedAt } of stored) out.push(item("STORE", endedAt ?? o.submittedAt, o, o.printerId));

      const live = await this.db.select().from(printers).where(isNull(printers.disabledAt));
      const reasons = await this.db.select().from(printerReasons);
      for (const p of live) {
        if (p.state === "ATTENTION") {
          const mine = reasons.filter((r) => r.printerId === p.id);
          out.push(item("ATTENTION", p.stateSince, null, p.id, { reasons: mine.map((r) => r.reason) }));
        }
        /* A bed with a finished print on it is already listed as "store"; this is for beds with nothing to store. */
        if (p.state === "CLEARING_REQUIRED" && !stored.some((s) => s.order.printerId === p.id && s.order.currentJobId === p.currentJobId)) out.push(item("CLEAR_BED", p.stateSince, null, p.id));
      }

      const jobs = await this.db
        .select({ job: printJobs, number: orders.number, filaments: orderVersions.filaments })
        .from(printJobs)
        .leftJoin(orders, eq(orders.id, printJobs.orderId))
        .leftJoin(orderVersions, eq(orderVersions.id, printJobs.versionId))
        .where(ne(printJobs.phase, "ENDED"));
      for (const { job, number } of jobs) {
        const age = now - job.phaseSince.getTime();
        const o = job.orderId && number !== null ? { id: job.orderId, number } : null;
        /* The start command went out but the printer never showed the job: someone should look, and stop it if need be. */
        if (job.phase === "PREPARING" && !job.preparedAt && age > devices.startUnconfirmedSeconds * 1000) out.push(item("START_UNCONFIRMED", job.phaseSince, o, job.printerId, { jobId: job.id }));
        if (job.phase === "PAUSED" && age > devices.pausedReminderMinutes * 60_000) out.push(item("PAUSED_TOO_LONG", job.phaseSince, o, job.printerId, { jobId: job.id, reason: job.pauseReason }));
        /* A run whose ending the reports never told: someone decides what became of it. */
        if (await this.jobs.isUnknown(job)) out.push(item("UNKNOWN_OUTCOME", job.closedAt ?? job.phaseSince, o, job.printerId, { jobId: job.id }));
      }

      const { unclaimedReminderHours } = await this.settings.get("orders");
      const unclaimed = await this.db
        .select({ order: orders, endedAt: printJobs.endedAt })
        .from(orders)
        .leftJoin(printJobs, eq(printJobs.id, orders.currentJobId))
        .where(eq(orders.status, "READY"));
      for (const { order: o, endedAt } of unclaimed) if (endedAt && now - endedAt.getTime() > unclaimedReminderHours * 3_600_000) out.push(item("UNCLAIMED", endedAt, o, null, { slot: o.storageSlot }));

      /* Trays that will be nearly empty once the current job is done: what is counted now, minus what the job still needs. */
      const { refillBelowGrams } = await this.settings.get("filament");
      if (refillBelowGrams > 0) {
        const trays = live.length ? await this.db.select().from(trayGrams).where(inArray(trayGrams.printerId, live.map((p) => p.id))) : [];
        for (const t of trays) {
          if (!(t.loadedTag as { present?: boolean }).present) continue;
          const running = jobs.find((j) => j.job.printerId === t.printerId);
          const entry = (running?.job.mapping as { entries: MappingEntry[] } | undefined)?.entries.find((m) => m.tray.unit === t.unit && m.tray.slot === t.slot);
          const planned = entry && running?.filaments ? ((running.filaments as { slot: number; usedGrams: number }[]).find((f) => f.slot === entry.sliceSlot)?.usedGrams ?? 0) : 0;
          const percent = (running?.job.lastProgress as { percent?: number } | null | undefined)?.percent ?? 0;
          const left = Math.round(t.grams - planned * (1 - percent / 100));
          if (left < refillBelowGrams) out.push(item("LOW_FILAMENT", t.updatedAt, null, t.printerId, { unit: t.unit, slot: t.slot, gramsAfterJob: Math.max(0, left) }));
        }
      }
    }
    return { items: out.sort((a, b) => a.since.localeCompare(b.since)) };
  }
}
