import { Inject, Injectable } from "@nestjs/common";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { AuditService } from "../audit/audit.service.js";
import type { Ctx } from "../common/ctx.js";
import type { BodyOf, ReplyOf, Schemas } from "../common/contract.js";
import { notFound, Problem, sqlState, validationFailed, versionConflict } from "../common/problem.js";
import { uuidv7 } from "../common/uuid.js";
import { DB, type Db, type Tx } from "../db/db.js";
import { daemons, filamentCatalog, filamentTypes, modelBedTypes, printerLive, printerModels, printers } from "../db/schema.js";
import type { PrinterSnapshot } from "@platerelay/shared/contract/daemon";

type TypeRow = typeof filamentTypes.$inferSelect;
type CatalogRowDb = typeof filamentCatalog.$inferSelect;

/* Operations whose contract has no version-conflict answer report an outdated version as a state conflict. */
const stale = () => new Problem(409, "STATE_CONFLICT", "edited by someone else meanwhile", { current: "STALE_VERSION" });

const hex = (c: string | null | undefined) => (c ?? "").replace(/^#/, "").slice(0, 6).toUpperCase();

/**
 * What the site has to print with: filament types with their colour cards, the catalogue applicants
 * submit against, and the printer models with the bed plates this site uses. Models appear by
 * themselves when a printer reports one; only their note and bed plates are edited here.
 */
@Injectable()
export class ResourcesService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly audit: AuditService,
  ) {}

  /* ───────── filament types ───────── */

  typeView(t: TypeRow): Schemas["FilamentType"] {
    return {
      id: t.id,
      brand: t.brand,
      material: t.material,
      subType: t.subType,
      nozzleTempMin: t.nozzleTempMin,
      nozzleTempMax: t.nozzleTempMax,
      support: t.support,
      pairsWith: t.pairsWith,
      colours: t.colours as Schemas["FilamentColour"][],
      origin: t.origin as Schemas["FilamentType"]["origin"],
      version: t.version,
    };
  }

  async listTypes(): Promise<ReplyOf<"listFilamentTypes">> {
    const rows = await this.db.select().from(filamentTypes).where(isNull(filamentTypes.deletedAt)).orderBy(asc(filamentTypes.material), asc(filamentTypes.brand));
    return { items: rows.map((t) => this.typeView(t)) };
  }

  private async type(id: string, tx: Tx = this.db) {
    const [t] = await tx
      .select()
      .from(filamentTypes)
      .where(and(eq(filamentTypes.id, id), isNull(filamentTypes.deletedAt)))
      .for("update");
    if (!t) throw notFound("filament type");
    return t;
  }

  private checkTemps(min: number | null | undefined, max: number | null | undefined) {
    if (min != null && max != null && min > max) throw validationFailed([{ path: "/nozzleTempMax", code: "minimum", params: { min } }]);
  }

  private duplicate(e: unknown): never {
    if (sqlState(e) === "23505") throw new Problem(409, "STATE_CONFLICT", "an identical entry already exists", { current: "DUPLICATE" });
    throw e;
  }

  async createType(ctx: Ctx, b: BodyOf<"createFilamentType">): Promise<ReplyOf<"createFilamentType">> {
    this.checkTemps(b.nozzleTempMin, b.nozzleTempMax);
    return this.db.transaction(async (tx) => {
      const [t] = await tx
        .insert(filamentTypes)
        .values({
          id: uuidv7(),
          brand: b.brand,
          material: b.material,
          subType: b.subType,
          nozzleTempMin: b.nozzleTempMin ?? null,
          nozzleTempMax: b.nozzleTempMax ?? null,
          support: b.support ?? false,
          pairsWith: b.pairsWith ?? [],
          colours: b.colours ?? [],
          origin: "MANUAL",
        })
        .returning()
        .catch((e) => this.duplicate(e));
      await this.audit.record(ctx, { action: "filament_type.create", targetType: "filament_type", targetId: t.id, after: this.typeView(t) }, tx);
      return this.typeView(t);
    });
  }

  async updateType(ctx: Ctx, id: string, b: BodyOf<"updateFilamentType">): Promise<ReplyOf<"updateFilamentType">> {
    return this.db.transaction(async (tx) => {
      const t = await this.type(id, tx);
      if (t.version !== b.version) throw versionConflict(t.version, this.typeView(t));
      const { version: _v, ...patch } = b;
      if (t.origin === "BUILTIN" && patch.colours) throw new Problem(409, "STATE_CONFLICT", "built-in colour cards are not edited", { current: "BUILTIN" });
      this.checkTemps(patch.nozzleTempMin !== undefined ? patch.nozzleTempMin : t.nozzleTempMin, patch.nozzleTempMax !== undefined ? patch.nozzleTempMax : t.nozzleTempMax);
      const [n] = await tx
        .update(filamentTypes)
        .set({ ...patch, version: t.version + 1 })
        .where(eq(filamentTypes.id, id))
        .returning()
        .catch((e) => this.duplicate(e));
      await this.audit.record(ctx, { action: "filament_type.update", targetType: "filament_type", targetId: id, before: this.typeView(t), after: this.typeView(n) }, tx);
      return this.typeView(n);
    });
  }

  async deleteType(ctx: Ctx, id: string, b: BodyOf<"deleteFilamentType">): Promise<void> {
    await this.db.transaction(async (tx) => {
      const t = await this.type(id, tx);
      if (t.version !== b.version) throw stale();
      const [used] = await tx.select({ id: filamentCatalog.id }).from(filamentCatalog).where(eq(filamentCatalog.typeId, id)).limit(1);
      if (used) throw new Problem(409, "STATE_CONFLICT", "the catalogue still lists this type", { current: "IN_USE" });
      await tx.update(filamentTypes).set({ deletedAt: new Date(), version: t.version + 1 }).where(eq(filamentTypes.id, id));
      await this.audit.record(ctx, { action: "filament_type.delete", targetType: "filament_type", targetId: id, before: this.typeView(t) }, tx);
    });
  }

  /* ───────── catalogue ───────── */

  /** Type and colour pairs some printer has in a tray right now, by material when the tray names no type. */
  private async loadedKeys(tx: Tx = this.db) {
    const lives = await tx
      .select({ snapshot: printerLive.snapshot })
      .from(printerLive)
      .innerJoin(printers, eq(printers.id, printerLive.printerId))
      .where(isNull(printers.disabledAt));
    const keys = new Set<string>();
    for (const l of lives) {
      const s = l.snapshot as PrinterSnapshot | null;
      for (const t of s?.trays ?? []) if (t.material && t.colour) keys.add(`${t.material.toUpperCase()}|${hex(t.colour)}`);
    }
    return keys;
  }

  async catalogViews(rows: CatalogRowDb[], tx: Tx = this.db): Promise<Schemas["CatalogRow"][]> {
    if (!rows.length) return [];
    const types = new Map((await tx.select().from(filamentTypes).where(inArray(filamentTypes.id, [...new Set(rows.map((r) => r.typeId))]))).map((t) => [t.id, t]));
    const loaded = await this.loadedKeys(tx);
    return rows.map((r) => {
      const t = types.get(r.typeId)!;
      return {
        id: r.id,
        origin: r.origin as Schemas["CatalogRow"]["origin"],
        modelIds: r.modelIds,
        type: this.typeView(t),
        colour: r.colour,
        colourName: r.colourName,
        loaded: loaded.has(`${t.material.toUpperCase()}|${hex(r.colour)}`),
        hidden: r.hidden,
        sort: r.sort,
        note: r.note,
        version: r.version,
      };
    });
  }

  async catalog(opts: { visibleOnly?: boolean } = {}): Promise<Schemas["CatalogRow"][]> {
    const rows = await this.db
      .select()
      .from(filamentCatalog)
      .where(opts.visibleOnly ? eq(filamentCatalog.hidden, false) : undefined)
      .orderBy(asc(filamentCatalog.sort), asc(filamentCatalog.id));
    return this.catalogViews(rows);
  }

  private async row(id: string, tx: Tx) {
    const [r] = await tx.select().from(filamentCatalog).where(eq(filamentCatalog.id, id)).for("update");
    if (!r) throw notFound("catalogue row");
    return r;
  }

  async createRow(ctx: Ctx, b: BodyOf<"createCatalogRow">): Promise<ReplyOf<"createCatalogRow">> {
    return this.db.transaction(async (tx) => {
      await this.type(b.typeId, tx);
      const [r] = await tx
        .insert(filamentCatalog)
        .values({ id: uuidv7(), origin: "MANUAL", modelIds: b.modelIds, typeId: b.typeId, colour: b.colour, colourName: b.colourName ?? null, note: b.note ?? null, sort: b.sort ?? 0 })
        .returning()
        .catch((e) => this.duplicate(e));
      const [view] = await this.catalogViews([r], tx);
      await this.audit.record(ctx, { action: "catalog.create", targetType: "catalog_row", targetId: r.id, after: view }, tx);
      return view;
    });
  }

  async updateRow(ctx: Ctx, id: string, b: BodyOf<"updateCatalogRow">): Promise<ReplyOf<"updateCatalogRow">> {
    return this.db.transaction(async (tx) => {
      const r = await this.row(id, tx);
      if (r.version !== b.version) throw stale();
      if (b.typeId) await this.type(b.typeId, tx);
      const { version: _v, ...patch } = b;
      const [n] = await tx
        .update(filamentCatalog)
        .set({ ...patch, version: r.version + 1 })
        .where(eq(filamentCatalog.id, id))
        .returning()
        .catch((e) => this.duplicate(e));
      const [view] = await this.catalogViews([n], tx);
      await this.audit.record(ctx, { action: "catalog.update", targetType: "catalog_row", targetId: id, before: r, after: view }, tx);
      return view;
    });
  }

  async deleteRow(ctx: Ctx, id: string, b: BodyOf<"deleteCatalogRow">): Promise<void> {
    await this.db.transaction(async (tx) => {
      const r = await this.row(id, tx);
      if (r.version !== b.version) throw stale();
      await tx.delete(filamentCatalog).where(eq(filamentCatalog.id, id));
      await this.audit.record(ctx, { action: "catalog.delete", targetType: "catalog_row", targetId: id, before: r }, tx);
    });
  }

  /* ───────── printer models ───────── */

  async models(tx: Tx = this.db): Promise<Schemas["PrinterModel"][]> {
    const rows = await tx.select().from(printerModels).orderBy(asc(printerModels.modelId));
    if (!rows.length) return [];
    const ps = await tx.select({ modelId: printers.modelId, modelName: printers.modelName, capabilities: printers.capabilities }).from(printers);
    const beds = await tx.select().from(modelBedTypes);
    const adapters = (await tx.select({ adapters: daemons.adapters }).from(daemons)).flatMap((d) => d.adapters as { brand: string; models?: { modelId: string; modelName: string; bedTypes?: string[] }[] }[]);
    return rows.map((m) => {
      const mine = ps.filter((p) => p.modelId === m.modelId);
      const declared = adapters.flatMap((a) => (a.models ?? []).filter((x) => x.modelId === m.modelId).map((x) => ({ brand: a.brand, ...x })));
      const diameters = new Set(mine.flatMap((p) => ((p.capabilities as { nozzles?: { diameterMm: number }[] }).nozzles ?? []).map((n) => n.diameterMm)));
      return {
        id: m.modelId,
        name: declared[0]?.modelName ?? mine.find((p) => p.modelName)?.modelName ?? m.modelId,
        brand: declared[0]?.brand ?? "",
        printers: mine.length,
        nozzleDiameters: [...diameters].sort((a, b) => a - b),
        bedTypeOptions: [...new Set(declared.flatMap((d) => d.bedTypes ?? []))],
        bedTypes: beds.filter((b) => b.modelId === m.modelId).map((b) => b.bedType),
        note: m.note,
        version: m.version,
      };
    });
  }

  async listModels(): Promise<ReplyOf<"listPrinterModels">> {
    return { items: (await this.models()).filter((m) => m.printers > 0) };
  }

  async updateModel(ctx: Ctx, modelId: string, b: BodyOf<"updatePrinterModel">): Promise<ReplyOf<"updatePrinterModel">> {
    return this.db.transaction(async (tx) => {
      /* Held until the end, so two edits of the same model cannot both pass the version check. */
      await tx.select({ id: printerModels.modelId }).from(printerModels).where(eq(printerModels.modelId, modelId)).for("update");
      const before = (await this.models(tx)).find((m) => m.id === modelId);
      if (!before) throw notFound("printer model");
      if (before.version !== b.version) throw versionConflict(before.version, before);
      if (b.bedTypes) {
        const bad = b.bedTypes.findIndex((t) => !before.bedTypeOptions.includes(t));
        if (bad >= 0) throw validationFailed([{ path: `/bedTypes/${bad}`, code: "enum", params: { allowed: before.bedTypeOptions } }]);
        await tx.delete(modelBedTypes).where(eq(modelBedTypes.modelId, modelId));
        if (b.bedTypes.length) await tx.insert(modelBedTypes).values([...new Set(b.bedTypes)].map((bedType) => ({ modelId, bedType })));
      }
      await tx
        .update(printerModels)
        .set({ ...(b.note !== undefined ? { note: b.note } : {}), version: before.version + 1 })
        .where(eq(printerModels.modelId, modelId));
      const after = (await this.models(tx)).find((m) => m.id === modelId)!;
      await this.audit.record(ctx, { action: "printer_model.update", targetType: "printer_model", targetId: modelId, before, after }, tx);
      return after;
    });
  }
}
