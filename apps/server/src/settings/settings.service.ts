import { isDeepStrictEqual } from "node:util";
import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { eq, inArray } from "drizzle-orm";
import { AuditService } from "../audit/audit.service.js";
import { type Ctx, userIdOf } from "../common/ctx.js";
import type { Schemas } from "../common/contract.js";
import { notFound, Problem, validationFailed, versionConflict } from "../common/problem.js";
import { DB, type Db, type Tx } from "../db/db.js";
import { orders, settings, users } from "../db/schema.js";
import { lockQueue } from "../orders/queue.js";
import { checkValues, defaultsOf, isSection, type Section, SECTIONS, type SectionValues } from "./definitions.js";

export interface SectionRow {
  section: Section;
  values: Record<string, unknown>;
  defaults: Record<string, unknown>;
  version: number;
  updatedAt: Date | null;
  updatedBy: string | null;
}

/**
 * System settings, one row per section of the settings page. Everything is read once at start and
 * kept in memory, so reading a setting never needs the database (and so never waits on a
 * transaction that is open elsewhere); a save replaces the section in memory.
 */
@Injectable()
export class SettingsService implements OnModuleInit {
  private cache = new Map<Section, SectionRow>();
  private listeners: ((section: Section) => void)[] = [];

  /** Called after a section is saved, outside its transaction. */
  onChange(fn: (section: Section) => void) {
    this.listeners.push(fn);
  }

  async onModuleInit() {
    for (const s of SECTIONS) await this.row(s);
  }

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly audit: AuditService,
  ) {}

  /** The section's values with defaults filled in for keys never saved. */
  async get<S extends Section>(section: S, tx?: Tx): Promise<SectionValues<S>> {
    return (await this.row(section, tx)).values as SectionValues<S>;
  }

  async row(section: Section, tx?: Tx): Promise<SectionRow> {
    const hit = !tx && this.cache.get(section);
    if (hit) return hit;
    const fresh = !tx;
    const [r] = await (tx ?? this.db).select().from(settings).where(eq(settings.section, section));
    const defaults = defaultsOf(section) as Record<string, unknown>;
    /* A parameter that no longer exists may still be in the row; it is left out here and gone after the next save. */
    const stored = Object.fromEntries(Object.entries((r?.values as Record<string, unknown>) ?? {}).filter(([k]) => k in defaults));
    const row: SectionRow = { section, values: { ...defaults, ...stored }, defaults, version: r?.version ?? 0, updatedAt: r?.updatedAt ?? null, updatedBy: r?.updatedBy ?? null };
    if (fresh) this.cache.set(section, row);
    return row;
  }

  all(): Promise<SectionRow[]> {
    return Promise.all(SECTIONS.map((s) => this.row(s)));
  }

  /** Saves the keys given; the rest of the section stays. The caller sends the version it read. */
  async save(ctx: Ctx, section: string, version: number, values: Record<string, unknown>, outer?: Tx): Promise<SectionRow> {
    if (!isSection(section)) throw notFound("settings section");
    const issues = checkValues(section, values);
    if (issues.length) throw validationFailed(issues);
    const run = async (tx: Tx) => {
      const current = await this.row(section, tx);
      if (current.version !== version) throw versionConflict(current.version);
      /* Switching how the queue is ordered would mix two kinds of places; only allowed with nothing waiting. */
      if (section === "orders" && "queueOrder" in values && values.queueOrder !== current.values.queueOrder) {
        /* Taken so that no order can be submitted or approved between the check and the switch. */
        await lockQueue({ tx });
        const [waiting] = await tx.select({ id: orders.id }).from(orders).where(inArray(orders.status, ["PENDING_REVIEW", "QUEUED"])).limit(1);
        if (waiting) throw new Problem(409, "QUEUE_NOT_EMPTY", "orders are still waiting for review or in the queue");
      }
      const stored = Object.fromEntries(Object.entries({ ...current.values, ...values }).filter(([k, v]) => !isDeepStrictEqual(v, current.defaults[k])));
      const before: Record<string, unknown> = {};
      const after: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(values)) {
        if (isDeepStrictEqual(v, current.values[k])) continue;
        before[k] = current.values[k];
        after[k] = v;
      }
      const row = { section, values: stored, version: version + 1, updatedBy: userIdOf(ctx), updatedAt: new Date() };
      /* Written only if nobody saved the section since it was read, also when two saves race. */
      const written = await tx.insert(settings).values(row).onConflictDoUpdate({ target: settings.section, set: row, where: eq(settings.version, version) }).returning({ version: settings.version });
      if (!written.length) throw versionConflict((await this.row(section, tx)).version);
      await this.audit.record(ctx, { action: "settings.update", targetType: "settings", targetId: section, before, after }, tx);
    };
    await (outer ? run(outer) : this.db.transaction(run));
    const next = await this.row(section, outer ?? (this.db as Tx));
    this.cache.set(section, next);
    if (!outer) for (const fn of this.listeners) fn(section);
    return next;
  }

  /** A section as the settings page shows it. No section has secrets or extra information yet. */
  async view(r: SectionRow): Promise<Schemas["SettingsSection"]> {
    const [by] = r.updatedBy ? await this.db.select({ id: users.id, displayName: users.displayName }).from(users).where(eq(users.id, r.updatedBy)) : [];
    return {
      section: r.section,
      values: r.values,
      defaults: r.defaults,
      secrets: {},
      info: {},
      version: r.version,
      updatedAt: r.updatedAt?.toISOString() ?? null,
      updatedBy: by ? { id: by.id, name: by.displayName, avatarUrl: null } : null,
    };
  }
}
