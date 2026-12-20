import { Inject, Injectable } from "@nestjs/common";
import { and, asc, eq, inArray, isNull, ne } from "drizzle-orm";
import { type Ctx, userIdOf } from "../common/ctx.js";
import type { BodyOf, ReplyOf, Schemas } from "../common/contract.js";
import { notFound, Problem, ruleViolation, stateConflict } from "../common/problem.js";
import { type Uow, Work } from "../core/uow.js";
import { CommandsService } from "../daemons/commands.service.js";
import { DB, type Db, type Tx } from "../db/db.js";
import { files, orders, orderVersions, printerReasons, printers, printJobs } from "../db/schema.js";
import { FilesService, type StoredPlate } from "../files/files.service.js";
import { JobEngine, type MappingEntry } from "../jobs/job-engine.js";
import { lockPrinter, type PrinterRow } from "../jobs/printer-state.js";
import { lockQueue } from "../orders/queue.js";
import type { OrderRow } from "../orders/records.js";
import type { VersionRow } from "../orders/views.js";
import { SettingsService } from "../settings/settings.service.js";
import { type Check, checkMapping, type Choice, type MappingContext, type NozzleSpec, proposeMapping, type SliceFilament } from "./mapping.js";
import { PrinterViews, type TrayView } from "./views.js";

/* Differences a dispatcher may accept, but only by saying why. */
const NEEDS_REASON = new Set(["SUB_TYPE", "COLOUR"]);
const PRINT_OPTIONS = ["bedLeveling", "flowCalibration", "nozzleOffsetCalibration"] as const;
type PrintOption = "AUTO" | "ON" | "OFF";

/** What is to be printed: one plate of a file, for an order or on its own. */
interface Source {
  order: OrderRow | null;
  version: VersionRow | null;
  fileId: string;
  plateIndex: number;
  modelId: string;
  nozzles: NozzleSpec[];
  filaments: SliceFilament[];
  slicedBedType: string | null;
  parts: { id: number; name: string }[];
  colourPref: "EXACT" | "SIMILAR" | "ANY";
}

interface Fit {
  blockers: { code: string; rule: string }[];
  context: MappingContext;
  trays: TrayView[];
  proposal: Choice[];
}

type PrintBody = BodyOf<"printFile"> & { orderId?: string };

/**
 * Starting a print on a printer: a queued order, or a file without an order. The system suggests
 * (longest-available printer first, first order in the queue it can print), a person decides and
 * may pick any queued order; whatever they pick is checked against what the printer reports at that
 * moment, never against what was true when the order was reviewed.
 */
@Injectable()
export class DispatchService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly work: Work,
    private readonly views: PrinterViews,
    private readonly engine: JobEngine,
    private readonly commands: CommandsService,
    private readonly settings: SettingsService,
    private readonly files: FilesService,
  ) {}

  private async queued(tx: Tx = this.db) {
    return tx
      .select({ order: orders, version: orderVersions })
      .from(orders)
      .innerJoin(orderVersions, eq(orderVersions.id, orders.activeVersionId))
      .where(eq(orders.status, "QUEUED"))
      .orderBy(asc(orders.sortKey), asc(orders.id));
  }

  private fromOrder(o: OrderRow, v: VersionRow): Source {
    return {
      order: o,
      version: v,
      fileId: v.fileId,
      plateIndex: v.plateIndex,
      modelId: v.modelId,
      nozzles: v.nozzles as NozzleSpec[],
      filaments: v.filaments as SliceFilament[],
      slicedBedType: v.slicedBedType,
      parts: v.parts as { id: number; name: string }[],
      colourPref: o.colourPref,
    };
  }

  /** A file the caller uploaded, one plate of it, printed without an order. */
  private async fromFile(ctx: Ctx, fileId: string, plate: number): Promise<Source> {
    const row = await this.files.load(fileId);
    if (!row || row.file.uploadedBy !== userIdOf(ctx)) throw notFound("file");
    if (row.file.purgedAt) throw new Problem(422, "FILE_EXPIRED", "the file is no longer kept");
    if (row.check.status !== "DONE") throw new Problem(409, "FILE_NOT_READY", "the file is still being checked");
    if (row.check.verdict === "REJECT") throw new Problem(422, "FILE_REJECTED", "the file did not pass the checks");
    const p = (row.check.plates as StoredPlate[]).find((x) => x.index === plate);
    if (!p) throw ruleViolation("the file has no such plate", { rule: "plate_unknown", plate });
    return { order: null, version: null, fileId, plateIndex: p.index, modelId: p.modelId, nozzles: p.nozzles, filaments: p.filaments, slicedBedType: p.slicedBedType, parts: p.parts, colourPref: "ANY" };
  }

  /** Whether this printer can physically print this plate right now, and the mapping the system would pick. */
  private async fit(p: PrinterRow, src: Source, tx: Tx = this.db): Promise<Fit> {
    const live = await this.views.live(p.id, tx);
    const trays = await this.views.trays(p.id, live?.snapshot, tx);
    const context: MappingContext = {
      filaments: src.filaments,
      sliceNozzles: src.nozzles,
      printerNozzles: this.views.nozzlesOf(p),
      trays: this.views.trayStates(trays),
      colourPref: src.colourPref,
      rules: await this.settings.get("filament"),
    };
    const blockers: Fit["blockers"] = [];
    if (p.modelId !== src.modelId) blockers.push({ code: "MODEL_NOT_SUPPORTED", rule: "MODEL" });
    if (context.sliceNozzles.some((n) => context.printerNozzles.some((x) => x.extruder === n.extruder && Math.abs(x.diameterMm - n.diameterMm) > 1e-6))) blockers.push({ code: "NOZZLE_MISMATCH", rule: "NOZZLE" });
    const storage = live?.snapshot.storage;
    if (storage?.some((m) => m.jobTarget === true || m.jobTarget === false) && !storage.some((m) => m.jobTarget && m.present)) blockers.push({ code: "STORAGE_MISSING", rule: "STORAGE" });
    const { choices, unmatched } = proposeMapping(context);
    if (unmatched.length) blockers.push({ code: "NO_TRAY_FOR_FILAMENT", rule: "EMPTY" });
    return { blockers, context, trays, proposal: choices };
  }

  /** Printers the system may suggest: available, open to applicants, enabled and not under maintenance. */
  private async available(tx: Tx = this.db) {
    return tx
      .select()
      .from(printers)
      .where(and(eq(printers.state, "AVAILABLE"), eq(printers.openToApplicants, true), isNull(printers.disabledAt), isNull(printers.maintenanceSince)))
      .orderBy(asc(printers.stateSince), asc(printers.id));
  }

  /** One order per available printer: the printer that has been free longest chooses first. */
  async suggestions(tx: Tx = this.db): Promise<Schemas["Suggestion"][]> {
    const queue = await this.queued(tx);
    const taken = new Set<string>();
    const out: Schemas["Suggestion"][] = [];
    for (const p of await this.available(tx)) {
      if (await this.busy(p, tx)) continue;
      for (const { order, version } of queue) {
        if (taken.has(order.id) || (await this.fit(p, this.fromOrder(order, version), tx)).blockers.length) continue;
        taken.add(order.id);
        out.push({ printerId: p.id, orderId: order.id });
        break;
      }
    }
    return out;
  }

  /** The printer says it cannot take a print right now (a firmware upgrade, for one). */
  private async busy(p: PrinterRow, tx: Tx = this.db): Promise<boolean> {
    return (await this.views.live(p.id, tx))?.snapshot.stateReason === "FIRMWARE_UPGRADING";
  }

  /** Orders ahead in the queue that this printer could have printed instead. */
  private async bypassed(p: PrinterRow, orderId: string, tx: Tx): Promise<string[]> {
    const out: string[] = [];
    for (const { order, version } of await this.queued(tx)) {
      if (order.id === orderId) break;
      if (!(await this.fit(p, this.fromOrder(order, version), tx)).blockers.length) out.push(order.id);
    }
    return out;
  }

  /** Choices the printer reports for each print option, with the site's default preselected. */
  private async printOptions(p: PrinterRow): Promise<Schemas["DispatchOptions"]["printOptions"]> {
    const reported = (p.capabilities as { printOptions?: Partial<Record<(typeof PRINT_OPTIONS)[number], PrintOption[]>> }).printOptions ?? {};
    const defaults = await this.settings.get("devices");
    const out = {} as Schemas["DispatchOptions"]["printOptions"];
    for (const k of PRINT_OPTIONS) {
      const choices = reported[k];
      const want = defaults[k] as PrintOption;
      /* A printer without "auto" for an option takes the default "auto" as "on". */
      out[k] = choices?.length ? { choices, default: choices.includes(want) ? want : want === "AUTO" && choices.includes("ON") ? "ON" : choices[0] } : null;
    }
    return out;
  }

  async options(ctx: Ctx, printerId: string, q: { orderId?: string; fileId?: string; plate?: number }): Promise<ReplyOf<"getDispatchOptions">> {
    const [p] = await this.db.select().from(printers).where(eq(printers.id, printerId));
    if (!p) throw notFound("printer");
    let src: Source;
    if (q.fileId) src = await this.fromFile(ctx, q.fileId, q.plate ?? 1);
    else {
      const id = q.orderId ?? (await this.suggestions()).find((s) => s.printerId === p.id)?.orderId ?? (await this.queued())[0]?.order.id;
      const [row] = id ? await this.db.select({ order: orders, version: orderVersions }).from(orders).innerJoin(orderVersions, eq(orderVersions.id, orders.activeVersionId)).where(eq(orders.id, id)) : [];
      if (!row) throw notFound("order");
      src = this.fromOrder(row.order, row.version);
    }
    const fit = await this.fit(p, src);
    const blockers = [...fit.blockers];
    if (p.state !== "AVAILABLE" || p.disabledAt || (await this.busy(p))) blockers.unshift({ code: "PRINTER_NOT_AVAILABLE", rule: "STATE" });
    if (src.order && src.order.status !== "QUEUED") blockers.unshift({ code: "STATE_CONFLICT", rule: "STATE" });
    const checked = checkMapping(fit.context, fit.proposal);
    const required = src.order?.bedType ?? src.slicedBedType;
    const live = await this.views.live(p.id);
    const fs = live?.snapshot.filamentSwitch;
    const rules = await this.settings.get("filament");
    return {
      printerId: p.id,
      orderId: src.order?.id ?? null,
      fileId: src.order ? null : src.fileId,
      plate: src.plateIndex,
      maintenance: !!p.maintenanceSince,
      feasible: !blockers.length,
      blockers,
      /* A printer that does not report its plate leaves it to the person dispatching to look. */
      bedType: { reported: p.bedType, required, needsConfirmation: !p.bedType || (!!required && p.bedType !== required) },
      trays: fit.trays,
      /* Printers with a hotend rack are not supported yet. */
      hotends: [],
      filamentSwitch: { installed: fs?.installed ?? false, ready: fs?.ready ?? false },
      hotendRack: null,
      hotendPlan: null,
      notices: [],
      printOptions: await this.printOptions(p),
      mappingRules: { subTypeMismatch: rules.subTypeMismatch as "BLOCK" | "WARN" | "IGNORE", sameColourDeltaE: rules.sameColourDeltaE, similarColourDeltaE: rules.similarColourDeltaE, mismatchReasons: rules.mismatchReasons },
      proposal: checked.map((c) => ({
        entry: { sliceSlot: c.entry.sliceSlot, extruder: fit.context.filaments.find((f) => f.slot === c.entry.sliceSlot)?.extruder ?? null, tray: c.entry.tray, hotend: null, mismatchReason: null, reasonVisibleToApplicant: true },
        checks: c.checks,
      })),
      safety: { verdict: "PASS", findings: [] },
      bypasses: src.order?.status === "QUEUED" ? await this.bypassed(p, src.order.id, this.db) : [],
    };
  }

  /** Prints a queued order. */
  async dispatch(ctx: Ctx, printerId: string, b: BodyOf<"dispatchOrder">): Promise<ReplyOf<"dispatchOrder">> {
    return this.start(ctx, printerId, b, async (u) => {
      const [o] = await u.tx.select().from(orders).where(eq(orders.id, b.orderId)).for("update");
      if (!o) throw notFound("order");
      if (o.status !== "QUEUED") throw stateConflict(o.status, "QUEUED");
      const [active] = await u.tx
        .select({ id: printJobs.id })
        .from(printJobs)
        .where(and(eq(printJobs.orderId, o.id), ne(printJobs.phase, "ENDED")));
      if (active) throw stateConflict("PRINTING", "QUEUED");
      const [v] = await u.tx.select().from(orderVersions).where(eq(orderVersions.id, o.activeVersionId));
      return this.fromOrder(o, v);
    });
  }

  /** Prints one plate of a file the caller uploaded, without an order. */
  async printFile(ctx: Ctx, printerId: string, b: BodyOf<"printFile">): Promise<ReplyOf<"printFile">> {
    return this.start(ctx, printerId, b, () => this.fromFile(ctx, b.fileId, b.plate));
  }

  private async start(ctx: Ctx, printerId: string, b: Omit<PrintBody, "fileId" | "plate"> & { expectedState: "AVAILABLE" }, source: (u: Uow) => Promise<Source>): Promise<Schemas["CommandAccepted"]> {
    const mappingRules = await this.settings.row("filament");
    const devices = await this.settings.get("devices");
    return this.work.run(async (u) => {
      await lockQueue(u);
      const p = await lockPrinter(u, printerId);
      if (!p) throw notFound("printer");
      if (p.state !== b.expectedState || p.disabledAt || (await this.busy(p, u.tx))) {
        const reasons = (await u.tx.select({ reason: printerReasons.reason }).from(printerReasons).where(eq(printerReasons.printerId, p.id))).map((r) => r.reason);
        throw new Problem(409, "PRINTER_NOT_AVAILABLE", `the printer is ${p.disabledAt ? "disabled" : p.state}`, { current: p.state, reasons, disabled: !!p.disabledAt });
      }
      if (p.maintenanceSince && !b.maintenanceConfirmed) throw new Problem(409, "PRINTER_IN_MAINTENANCE", "the printer is under maintenance; confirm to print on it anyway");
      const src = await source(u);
      /* A start command does not wait for a daemon to come back. */
      this.commands.requireOnline(p.daemonId);
      const [file] = await u.tx.select().from(files).where(eq(files.id, src.fileId));
      if (!file.blobId || file.purgedAt) throw new Problem(422, "FILE_EXPIRED", "the file is no longer kept");

      const fit = await this.fit(p, src, u.tx);
      const hard = fit.blockers.filter((x) => x.rule !== "EMPTY");
      if (hard.some((x) => x.rule === "MODEL")) throw new Problem(422, "MODEL_NOT_SUPPORTED", "the plate was sliced for another printer model");
      if (hard.some((x) => x.rule === "STORAGE")) throw new Problem(409, "PRINTER_NOT_AVAILABLE", "the storage the printer prints from is not in place", { rule: "STORAGE_MISSING" });
      if (hard.length) throw ruleViolation("this printer cannot print this plate", { rule: hard[0].code, blockers: hard });

      /* The mapping the person confirmed, checked again with the same rules as the suggestion. */
      const filaments = fit.context.filaments;
      const choices: Choice[] = b.mapping.map((m) => ({ sliceSlot: m.sliceSlot, tray: m.tray }));
      if (choices.length !== filaments.length || filaments.some((f) => choices.filter((c) => c.sliceSlot === f.slot).length !== 1)) throw ruleViolation("the mapping must give every filament of the plate exactly one tray", { rule: "mapping_incomplete" });
      const checked = checkMapping(fit.context, choices);
      const failing = (result: Check["result"], only?: Set<string>) => checked.flatMap((c) => c.checks.filter((k) => k.result === result && (!only || only.has(k.rule))).map((k) => ({ sliceSlot: c.entry.sliceSlot, rule: k.rule })));
      const blocked = failing("BLOCK");
      if (blocked.length) throw new Problem(422, "MAPPING_BLOCKED", "the mapping breaks a rule that cannot be overridden", { entries: blocked });
      const unexplained = failing("WARN", NEEDS_REASON).filter((x) => !b.mapping.find((m) => m.sliceSlot === x.sliceSlot)?.mismatchReason?.trim());
      if (unexplained.length) throw new Problem(422, "MAPPING_REASON_REQUIRED", "a tray that differs from what the applicant asked for needs a reason", { entries: unexplained });

      const required = src.order?.bedType ?? src.slicedBedType;
      const bedType = b.bedType ?? p.bedType ?? required ?? "";
      if (required && bedType !== required && !b.bedTypeMismatchConfirmed) throw new Problem(422, "BED_TYPE_MISMATCH", "the plate on the printer is not the one the print asks for", { required, chosen: bedType });

      let suggested: boolean | null = null;
      let bypassedIds: string[] = [];
      if (src.order) {
        suggested = (await this.suggestions(u.tx)).some((s) => s.printerId === p.id && s.orderId === src.order!.id);
        bypassedIds = suggested ? [] : await this.bypassed(p, src.order.id, u.tx);
        if (bypassedIds.length) {
          await u.tx
            .update(orders)
            .set({ bypassedSince: new Date() })
            .where(and(inArray(orders.id, bypassedIds), isNull(orders.bypassedSince)));
          u.todo = true;
        }
      }

      const entries: MappingEntry[] = checked.map((c) => {
        const given = b.mapping.find((m) => m.sliceSlot === c.entry.sliceSlot)!;
        const filament = filaments.find((f) => f.slot === c.entry.sliceSlot)!;
        const warned = c.checks.some((k) => k.result === "WARN" && NEEDS_REASON.has(k.rule));
        return {
          sliceSlot: c.entry.sliceSlot,
          /* The extruder is the one the slice assigned; it is never changed here. */
          extruder: filament.extruder,
          tray: c.entry.tray,
          hotend: given.hotend ?? null,
          suggested: fit.proposal.find((x) => x.sliceSlot === c.entry.sliceSlot)?.tray ?? null,
          checks: c.checks,
          mismatchReason: warned ? given.mismatchReason!.trim() : null,
          reasonVisibleToApplicant: given.reasonVisibleToApplicant ?? true,
        };
      });

      const offered = await this.printOptions(p);
      const printOptions: Record<string, PrintOption> = {};
      for (const k of PRINT_OPTIONS) {
        const o = offered[k];
        if (!o) continue;
        const want = b.printOptions?.[k];
        if (want && !o.choices.includes(want)) throw ruleViolation("the printer does not offer this print option value", { rule: "print_option", option: k });
        printOptions[k] = want ?? o.default;
      }
      const timelapse = devices.timelapse;

      const job = await this.engine.create(u, ctx, {
        order: src.order && src.version ? { id: src.order.id, versionId: src.version.id, versionN: src.version.n } : null,
        printerId: p.id,
        fileId: src.fileId,
        plateIndex: src.plateIndex,
        parts: src.parts.length ? src.parts : null,
        mapping: entries,
        mappingSettingsVersion: mappingRules.version,
        bedType: bedType || null,
        printOptions,
        timelapse,
        suggested,
        bypassedOrderIds: bypassedIds,
        dispatchedBy: userIdOf(ctx),
      });
      if (!src.order) await u.tx.update(files).set({ submittedAt: file.submittedAt ?? new Date() }).where(eq(files.id, file.id));
      const live = await this.views.live(p.id, u.tx);
      const command = await this.commands.enqueue(u, ctx, {
        daemonId: p.daemonId,
        printerId: p.id,
        jobId: job.id,
        kind: "job.start",
        params: {
          jobRef: job.id,
          /* The daemon refuses to start if the printer has run anything since this number. */
          expectedRunSeq: live?.runSeq ?? 0,
          file: { fileId: file.id, sha256: file.sha256, sizeBytes: file.sizeBytes },
          plateIndex: src.plateIndex,
          bedType,
          mapping: entries.map((m) => ({
            sliceSlot: m.sliceSlot,
            extruder: m.extruder ?? fit.trays.find((t) => t.unit === m.tray.unit && t.slot === m.tray.slot)?.extruders[0] ?? 1,
            unit: m.tray.unit,
            slot: m.tray.slot,
            ...(m.hotend ? { hotend: m.hotend } : {}),
          })),
          timelapse,
          ...(Object.keys(printOptions).length ? { printOptions } : {}),
        },
      });
      await u.tx.update(printJobs).set({ startCommandId: command.id }).where(eq(printJobs.id, job.id));
      return { commandId: command.id, printerId: p.id, jobId: job.id };
    });
  }
}
