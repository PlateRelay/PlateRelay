import { Inject, Injectable } from "@nestjs/common";
import type { PrinterSnapshot } from "@platerelay/shared/contract/daemon";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { can, type Ctx, userIdOf } from "../common/ctx.js";
import type { Schemas } from "../common/contract.js";
import { DaemonHub } from "../daemons/hub.js";
import { SnapshotStore } from "../daemons/snapshot-store.js";
import { DB, type Db, type Tx } from "../db/db.js";
import { daemons, files, orders, printerErrors, printerLive, printerReasons, printJobs, trayGrams, users } from "../db/schema.js";
import type { PrinterRow } from "../jobs/printer-state.js";
import type { NozzleSpec, TrayState } from "./mapping.js";

/* Standard states in which the printer is running a job. */
export const RUNNING_STATES = new Set(["PREPARING", "PRINTING", "PAUSED", "ERROR_PAUSED"]);

export type TrayView = Schemas["Tray"];
type Nozzle = Schemas["Nozzle"];

const trayLabel = (unit: number, slot: number) => (unit < 0 ? "Ext" : `${String.fromCharCode(65 + unit)}${slot + 1}`);
const NOBODY: Schemas["Person"] = { id: null, name: "", avatarUrl: null };
const MEDIA = new Set(["INTERNAL", "SD", "USB"]);

/** A printer's nozzles as the API shows them; extruder 1 is the left one on two-nozzle printers. */
export function nozzleViews(nozzles: PrinterSnapshot["nozzles"] | NozzleSpec[] | undefined): Nozzle[] {
  const list = (nozzles ?? []) as { extruder: number; diameterMm: number; flow?: string | null; material?: string | null }[];
  const dual = list.length > 1;
  return list.map((n) => ({
    extruder: n.extruder,
    side: dual ? (n.extruder === 1 ? "LEFT" : "RIGHT") : null,
    diameterMm: n.diameterMm,
    flow: (n.flow as Nozzle["flow"]) ?? null,
    material: (n.material as Nozzle["material"]) ?? null,
  }));
}

/** What the API returns for printers, cut to what the caller may see. Everything shown about what a printer is doing comes from its own latest report. */
@Injectable()
export class PrinterViews {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly hub: DaemonHub,
    private readonly shots: SnapshotStore,
  ) {}

  async live(printerId: string, tx: Tx = this.db) {
    const [l] = await tx.select().from(printerLive).where(eq(printerLive.printerId, printerId));
    return l ? { ...l, snapshot: l.snapshot as PrinterSnapshot } : undefined;
  }

  /** Trays as the printer reports them, with the gram count the panel keeps for each. */
  async trays(printerId: string, snapshot: PrinterSnapshot | undefined, tx: Tx = this.db): Promise<TrayView[]> {
    const grams = new Map((await tx.select().from(trayGrams).where(eq(trayGrams.printerId, printerId))).map((g) => [`${g.unit}/${g.slot}`, g]));
    return (snapshot?.trays ?? []).map((t) => {
      const g = grams.get(`${t.unit}/${t.slot}`);
      return {
        unit: t.unit,
        slot: t.slot,
        label: t.label ?? trayLabel(t.unit, t.slot),
        material: t.material ?? null,
        subType: t.subType ?? null,
        colour: t.colour ?? null,
        colours: t.colours ?? (t.colour ? [t.colour] : []),
        pattern: t.pattern ?? null,
        transparency: t.transparency ?? null,
        remainingGrams: g?.grams ?? 0,
        gramsUnconfirmed: g?.unconfirmed ?? false,
        rfid: !!t.rfidUid,
        serial: t.rfidUid ?? null,
        extruders: t.extruders ?? [],
        /* Neither which tray is feeding nor a run-out per tray is in the status report yet. */
        active: false,
        typeId: null,
        colourName: null,
        presetId: t.presetId ?? null,
        settingId: t.settingId ?? null,
        runout: false,
      };
    });
  }

  trayStates(trays: TrayView[]): TrayState[] {
    return trays.map((t) => ({ unit: t.unit, slot: t.slot, material: t.material ?? null, subType: t.subType ?? null, presetId: t.presetId, colour: t.colour ?? null, extruders: t.extruders, remainingGrams: t.remainingGrams }));
  }

  nozzlesOf(p: Pick<PrinterRow, "capabilities">): NozzleSpec[] {
    return ((p.capabilities as { nozzles?: NozzleSpec[] }).nozzles ?? []) as NozzleSpec[];
  }

  async cards(ctx: Ctx, rows: PrinterRow[], tx: Tx = this.db): Promise<Schemas["PrinterCard"][]> {
    if (!rows.length) return [];
    const ids = rows.map((p) => p.id);
    const lives = new Map((await tx.select().from(printerLive).where(inArray(printerLive.printerId, ids))).map((l) => [l.printerId, l]));
    const reasons = await tx.select().from(printerReasons).where(inArray(printerReasons.printerId, ids)).orderBy(asc(printerReasons.since));
    const jobIds = rows.map((p) => p.currentJobId).filter((x): x is string => !!x);
    const jobs = jobIds.length
      ? await tx
          .select({ job: printJobs, number: orders.number, ownerId: orders.ownerId, ownerName: users.displayName, fileName: files.fileName })
          .from(printJobs)
          .leftJoin(orders, eq(orders.id, printJobs.orderId))
          .leftJoin(users, eq(users.id, orders.ownerId))
          .leftJoin(files, eq(files.id, printJobs.fileId))
          /* The printer's current job, also once ended: while the bed waits to be cleared it is the print on it. */
          .where(inArray(printJobs.id, jobIds))
      : [];
    const errors = await tx
      .select()
      .from(printerErrors)
      .where(and(inArray(printerErrors.printerId, ids), isNull(printerErrors.clearedAt)))
      .orderBy(asc(printerErrors.raisedAt));
    const byIds = [...new Set(rows.map((p) => p.maintenanceBy).filter((x): x is string => !!x))];
    const people = byIds.length ? await tx.select({ id: users.id, name: users.displayName }).from(users).where(inArray(users.id, byIds)) : [];
    const seeNames = can(ctx, "order:submitter-name:view-others");
    const seeFiles = can(ctx, "overview:filename:view") || can(ctx, "order:view:any");
    const me = userIdOf(ctx);

    return Promise.all(
      rows.map(async (p) => {
        const live = lives.get(p.id);
        const s = live?.snapshot as PrinterSnapshot | undefined;
        const mine = reasons.filter((r) => r.printerId === p.id);
        const offline = mine.some((r) => r.reason === "OFFLINE");
        const j = jobs.find((x) => x.job.id === p.currentJobId);
        /* While the printer cannot be reached its last report is stale: progress and temperatures are not shown. */
        const reported = !offline && s?.job && j && s.job.jobRef === j.job.id ? s.job : null;
        const progress = (j?.job.lastProgress as { percent: number; layer: number | null; totalLayers: number | null } | null) ?? null;
        const isMine = !!j?.ownerId && j.ownerId === me;
        const fileName = j?.fileName ?? (j?.job.source === "EXTERNAL" ? j.job.deviceName : null);
        const job: Schemas["PrinterCard"]["job"] = j
          ? {
              jobId: j.job.id,
              source: j.job.source,
              runIdentity: j.job.runIdentity,
              orderId: j.job.orderId,
              orderNumber: j.number,
              owner: j.ownerId ? (seeNames || isMine ? { id: j.ownerId, name: j.ownerName ?? "", avatarUrl: null } : NOBODY) : null,
              ...((seeFiles || isMine) && fileName ? { fileName } : {}),
              percent: reported?.percent != null ? Math.round(reported.percent) : (progress?.percent ?? null),
              remainingSeconds: reported?.remainingSeconds ?? null,
              layer: reported?.layer ?? progress?.layer ?? null,
              totalLayers: reported?.totalLayers ?? progress?.totalLayers ?? null,
              phase: j.job.phase,
              pausedFrom: j.job.pausedFrom as "PREPARING" | "PRINTING" | null,
              substage: (!offline && s?.substage) || null,
              outcome: j.job.outcome,
            }
          : null;
        const shot = this.shots.get(p.id);
        const camera = (p.capabilities as { camera?: { stream?: boolean; snapshot?: boolean } }).camera;
        const by = people.find((x) => x.id === p.maintenanceBy);
        return {
          id: p.id,
          name: p.name,
          modelName: p.modelName,
          state: p.state,
          stateSince: p.stateSince.toISOString(),
          pauseReason: j?.job.phase === "PAUSED" ? j.job.pauseReason : null,
          reasons: mine.map((r) => r.reason),
          maintenance: p.maintenanceSince ? { since: p.maintenanceSince.toISOString(), by: by ? { id: by.id, name: by.name, avatarUrl: null } : null, ...(p.maintenanceReason ? { reason: p.maintenanceReason } : {}) } : null,
          starred: p.starred,
          openToApplicants: p.openToApplicants,
          job,
          temps: (!offline && s?.temps) || {},
          /* Live video is not offered yet; the camera shows its latest still. */
          camera: { stream: "NONE" as const, snapshotAt: camera?.snapshot === false ? null : (shot?.capturedAt ?? null) },
          /* Can be opened to applicants once the printer has told its model: submissions are matched by it. */
          openable: !!p.modelId,
          nozzles: nozzleViews(s?.nozzles ?? this.nozzlesOf(p)),
          trays: await this.trays(p.id, s, tx),
          activeErrors: errors.filter((e) => e.printerId === p.id).map(errorView),
          lastReportAt: live?.reportedAt.toISOString() ?? null,
          busy: !offline && s?.stateReason === "FIRMWARE_UPGRADING" ? { reason: "FIRMWARE_UPGRADING" as const } : null,
        };
      }),
    );
  }

  async card(ctx: Ctx, p: PrinterRow, tx: Tx = this.db) {
    return (await this.cards(ctx, [p], tx))[0];
  }

  async details(ctx: Ctx, rows: PrinterRow[], tx: Tx = this.db): Promise<Schemas["PrinterDetail"][]> {
    const cards = await this.cards(ctx, rows, tx);
    const daemonRows = rows.length ? await tx.select().from(daemons).where(inArray(daemons.id, [...new Set(rows.map((p) => p.daemonId))])) : [];
    return Promise.all(
      rows.map(async (p, i) => {
        const live = await this.live(p.id, tx);
        const s = live?.snapshot;
        const d = daemonRows.find((x) => x.id === p.daemonId)!;
        const reasons = await tx.select().from(printerReasons).where(eq(printerReasons.printerId, p.id)).orderBy(asc(printerReasons.since));
        return {
          ...cards[i],
          brand: p.brand,
          serial: p.serial,
          host: p.host,
          daemon: { id: d.id, name: d.name, online: this.hub.isOnline(d.id), deleted: !!d.deletedAt },
          disabledAt: p.disabledAt?.toISOString() ?? null,
          modelId: p.modelId,
          /* Not in the status report yet. */
          firmware: null,
          note: p.note,
          createdAt: p.createdAt.toISOString(),
          bedType: p.bedType,
          storage: (s?.storage ?? [])
            .filter((m) => MEDIA.has(m.medium.toUpperCase()))
            .map((m) => ({ medium: m.medium.toUpperCase() as "INTERNAL" | "SD" | "USB", present: m.present, writable: m.writable ?? false, freeBytes: m.freeBytes ?? null, jobTarget: m.jobTarget ?? false })),
          attention: reasons.map((r) => ({ reason: r.reason, since: r.since.toISOString(), jobId: r.jobId, note: r.note })),
          /* The daemon does not tell the panel which controls its adapter offers yet. */
          controls: [],
          controlState: { light: s?.controls?.light ?? null, speed: s?.controls?.speed ?? null, fans: { part: s?.controls?.fans?.part ?? null, aux: s?.controls?.fans?.aux ?? null, chamber: s?.controls?.fans?.chamber ?? null } },
          amsUnits: (s?.amsUnits ?? []).map((a) => ({
            unit: a.unit,
            kind: a.kind,
            extruders: a.extruders ?? [],
            humidityPercent: a.humidityPercent ?? null,
            temperatureC: a.temperatureC ?? null,
            drying: a.drying ? { targetC: a.drying.targetC, remainingSeconds: a.drying.remainingSeconds ?? null } : null,
          })),
          accessCodeSetAt: p.accessCodeSetAt?.toISOString() ?? null,
          version: p.version,
        };
      }),
    );
  }

  async detail(ctx: Ctx, p: PrinterRow, tx: Tx = this.db) {
    return (await this.details(ctx, [p], tx))[0];
  }
}

export function errorView(e: typeof printerErrors.$inferSelect): Schemas["ActiveError"] {
  return {
    errorId: e.errorId,
    vendorCode: e.vendorCode,
    channel: e.channel,
    severity: e.severity as Schemas["ActiveError"]["severity"],
    module: e.module,
    message: e.message,
    helpUrl: e.helpUrl,
    actions: (e.actions as { action: string; label: string; requiresOnSite: boolean; destructive: boolean }[]).map((a) => ({ action: a.action, label: a.label, requiresOnSite: a.requiresOnSite, destructive: a.destructive })),
    raisedAt: e.raisedAt.toISOString(),
  };
}
