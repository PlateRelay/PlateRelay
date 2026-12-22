import { randomInt } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { and, desc, eq, gt, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { AuditService } from "../audit/audit.service.js";
import { can, type Ctx, userIdOf } from "../common/ctx.js";
import type { BodyOf, ReplyOf, Schemas } from "../common/contract.js";
import { badRequest, notFound, sqlState, stateConflict, validationFailed } from "../common/problem.js";
import { uuidv7 } from "../common/uuid.js";
import { DB, type Db, type Tx } from "../db/db.js";
import { announcementDismissals, announcements, inviteCodes, notificationPrefs, notifications, serviceStatus, systemLogEntries } from "../db/schema.js";
import { SettingsService } from "../settings/settings.service.js";

/* Invite codes people type: no look-alike letters. */
const INVITE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/* Notices people cannot switch off inside the panel: a rejected order and a print ready for pickup. */
const LOCKED = new Set(["order.rejected:IN_APP", "order.ready:IN_APP"]);
const EVENTS = ["order.approved", "order.rejected", "order.failed", "order.ready", "order.reprint_declined", "order.unclaimed"] as const;
const CHANNELS = ["IN_APP", "EMAIL", "FEISHU"] as const;

/**
 * Site-wide things that are not orders or printers: the announcement, the caller's notifications and
 * their preferences, invite codes, the system log and the state of external services.
 */
@Injectable()
export class SiteService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly settings: SettingsService,
    private readonly audit: AuditService,
  ) {}

  /* ───────── text with variables ───────── */

  /**
   * Replaces the allowed {{variables}} with what the settings say now. Unknown names stay as they
   * are, and \{{name}} shows the braces themselves. A retention of 0 reads "kept for good" and a
   * limit of 0 "no limit", never as zero days or zero orders.
   */
  async fillText(text: string): Promise<string> {
    const [site, o, data] = await Promise.all([this.settings.get("site"), this.settings.get("orders"), this.settings.get("data")]);
    const vars: Record<string, string> = {
      orgName: site.orgName,
      revisionMaxCount: String(o.revisionMaxCount),
      maxUnfinishedPerUser: o.maxUnfinishedPerUser === 0 ? "不限" : String(o.maxUnfinishedPerUser),
      pickupCodeMinutes: String(o.pickupCodeMinutes),
      retentionDays: data.retentionDays === 0 ? "永久" : String(data.retentionDays),
      pickupLocation: o.pickupLocation,
    };
    return text.replace(/(\\?)\{\{\s*(\w+)\s*\}\}/g, (all, escaped: string, name: string) => (escaped ? all.slice(1) : name in vars ? vars[name] : all));
  }

  /* ───────── announcement ───────── */

  private live() {
    return and(isNull(announcements.withdrawnAt), or(isNull(announcements.expiresAt), gt(announcements.expiresAt, new Date())));
  }

  private async announcementView(ctx: Ctx, a: typeof announcements.$inferSelect, tx: Tx = this.db): Promise<Schemas["Announcement"]> {
    const me = userIdOf(ctx);
    const [d] = me
      ? await tx
          .select({ at: announcementDismissals.dismissedAt })
          .from(announcementDismissals)
          .where(and(eq(announcementDismissals.userId, me), eq(announcementDismissals.announcementId, a.id)))
      : [];
    return {
      id: a.id,
      body: await this.fillText(a.bodyMd),
      ...(can(ctx, "announcement:manage") ? { bodyMd: a.bodyMd } : {}),
      expiresAt: a.expiresAt?.toISOString() ?? null,
      dismissed: !!d,
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
      version: a.version,
    };
  }

  async announcement(ctx: Ctx): Promise<ReplyOf<"getAnnouncement">> {
    const [a] = await this.db.select().from(announcements).where(this.live()).orderBy(desc(announcements.createdAt)).limit(1);
    return a ? this.announcementView(ctx, a) : null;
  }

  private future(expiresAt: string | null | undefined) {
    if (expiresAt && new Date(expiresAt) <= new Date()) throw validationFailed([{ path: "/expiresAt", code: "future" }]);
  }

  /** A new announcement replaces the old one, so everyone sees it again, including those who closed the old one. */
  async publish(ctx: Ctx, b: BodyOf<"publishAnnouncement">): Promise<ReplyOf<"publishAnnouncement">> {
    this.future(b.expiresAt);
    return this.db.transaction(async (tx) => {
      await tx.update(announcements).set({ withdrawnAt: new Date() }).where(isNull(announcements.withdrawnAt));
      const [a] = await tx
        .insert(announcements)
        .values({ id: uuidv7(), bodyMd: b.bodyMd, expiresAt: b.expiresAt ? new Date(b.expiresAt) : null, createdBy: userIdOf(ctx) })
        .returning();
      await this.audit.record(ctx, { action: "announcement.publish", targetType: "announcement", targetId: a.id, after: { bodyMd: a.bodyMd, expiresAt: b.expiresAt } }, tx);
      return this.announcementView(ctx, a, tx);
    });
  }

  private async liveOne(tx: Tx, id: string) {
    const [a] = await tx.select().from(announcements).where(eq(announcements.id, id)).for("update");
    if (!a) throw notFound("announcement");
    if (a.withdrawnAt || (a.expiresAt && a.expiresAt <= new Date())) throw stateConflict(a.withdrawnAt ? "WITHDRAWN" : "EXPIRED");
    return a;
  }

  /** Editing is not a new announcement: who closed it does not see it again. */
  async updateAnnouncement(ctx: Ctx, id: string, b: BodyOf<"updateAnnouncement">): Promise<ReplyOf<"updateAnnouncement">> {
    this.future(b.expiresAt);
    return this.db.transaction(async (tx) => {
      const a = await this.liveOne(tx, id);
      if (a.version !== b.version) throw stateConflict("STALE_VERSION");
      const [n] = await tx
        .update(announcements)
        .set({
          ...(b.bodyMd !== undefined ? { bodyMd: b.bodyMd } : {}),
          ...(b.expiresAt !== undefined ? { expiresAt: b.expiresAt ? new Date(b.expiresAt) : null } : {}),
          updatedAt: new Date(),
          version: a.version + 1,
        })
        .where(eq(announcements.id, id))
        .returning();
      await this.audit.record(ctx, { action: "announcement.update", targetType: "announcement", targetId: id, before: { bodyMd: a.bodyMd, expiresAt: a.expiresAt }, after: { bodyMd: n.bodyMd, expiresAt: n.expiresAt } }, tx);
      return this.announcementView(ctx, n, tx);
    });
  }

  async withdrawAnnouncement(ctx: Ctx, id: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const a = await this.liveOne(tx, id);
      await tx.update(announcements).set({ withdrawnAt: new Date() }).where(eq(announcements.id, id));
      await this.audit.record(ctx, { action: "announcement.withdraw", targetType: "announcement", targetId: id, before: { bodyMd: a.bodyMd } }, tx);
    });
  }

  async dismissAnnouncement(ctx: Ctx, id: string): Promise<void> {
    const [a] = await this.db.select({ id: announcements.id }).from(announcements).where(eq(announcements.id, id));
    if (!a) throw notFound("announcement");
    await this.db.insert(announcementDismissals).values({ userId: userIdOf(ctx)!, announcementId: id }).onConflictDoNothing();
  }

  /* ───────── notifications ───────── */

  async notifications(ctx: Ctx, q: Record<string, string | undefined>): Promise<ReplyOf<"listNotifications">> {
    const limit = Math.min(200, Math.max(1, Number(q.limit) || 50));
    const rows = await this.db
      .select()
      .from(notifications)
      .where(and(eq(notifications.userId, userIdOf(ctx)!), q.cursor ? lt(notifications.id, q.cursor) : undefined, q.unread === "true" ? isNull(notifications.readAt) : undefined))
      .orderBy(desc(notifications.id))
      .limit(limit + 1);
    const page = rows.slice(0, limit);
    return {
      items: page.map((n) => ({ id: n.id, event: n.event, orderId: n.orderId, printerId: n.printerId, data: n.data as Record<string, unknown>, createdAt: n.createdAt.toISOString(), readAt: n.readAt?.toISOString() ?? null })),
      nextCursor: rows.length > limit ? page[page.length - 1].id : null,
    };
  }

  async markRead(ctx: Ctx, b: BodyOf<"markNotificationsRead">): Promise<void> {
    if (!b.all && !b.ids?.length) throw validationFailed([{ path: "/ids", code: "required" }]);
    await this.db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.userId, userIdOf(ctx)!), isNull(notifications.readAt), b.all ? undefined : inArray(notifications.id, b.ids!)));
  }

  async prefs(ctx: Ctx): Promise<ReplyOf<"getNotificationPrefs">> {
    const saved = await this.db.select().from(notificationPrefs).where(eq(notificationPrefs.userId, userIdOf(ctx)!));
    const items: Schemas["NotificationPref"][] = [];
    for (const event of EVENTS)
      for (const channel of CHANNELS) {
        const locked = LOCKED.has(`${event}:${channel}`);
        const s = saved.find((p) => p.event === event && p.channel === channel);
        items.push({ event, channel, enabled: locked || (s?.enabled ?? channel === "IN_APP"), ...(locked ? { locked: true } : {}) });
      }
    return { items };
  }

  async setPrefs(ctx: Ctx, b: BodyOf<"setNotificationPrefs">): Promise<ReplyOf<"setNotificationPrefs">> {
    const bad = b.prefs.findIndex((p) => !(EVENTS as readonly string[]).includes(p.event));
    if (bad >= 0) throw validationFailed([{ path: `/prefs/${bad}/event`, code: "enum", params: { allowed: EVENTS } }]);
    const me = userIdOf(ctx)!;
    await this.db.transaction(async (tx) => {
      for (const p of b.prefs) {
        if (LOCKED.has(`${p.event}:${p.channel}`)) continue;
        await tx
          .insert(notificationPrefs)
          .values({ userId: me, event: p.event, channel: p.channel, enabled: p.enabled })
          .onConflictDoUpdate({ target: [notificationPrefs.userId, notificationPrefs.event, notificationPrefs.channel], set: { enabled: p.enabled } });
      }
    });
    return this.prefs(ctx);
  }

  /* ───────── invites ───────── */

  private inviteView(i: typeof inviteCodes.$inferSelect): Schemas["Invite"] {
    return { id: i.id, label: i.label, maxUses: i.maxUses, usedCount: i.usedCount, expiresAt: i.expiresAt?.toISOString() ?? null, revokedAt: i.revokedAt?.toISOString() ?? null, createdAt: i.createdAt.toISOString(), code: i.code };
  }

  async invites(): Promise<ReplyOf<"listInvites">> {
    const rows = await this.db.select().from(inviteCodes).orderBy(desc(inviteCodes.createdAt));
    return { items: rows.map((i) => this.inviteView(i)) };
  }

  async createInvite(ctx: Ctx, b: BodyOf<"createInvite">): Promise<ReplyOf<"createInvite">> {
    this.future(b.expiresAt);
    const code = b.code?.trim().toUpperCase() || Array.from({ length: 8 }, () => INVITE_ALPHABET[randomInt(INVITE_ALPHABET.length)]).join("");
    return this.db.transaction(async (tx) => {
      const [taken] = await tx
        .select({ id: inviteCodes.id })
        .from(inviteCodes)
        .where(and(sql`upper(${inviteCodes.code}) = ${code}`, isNull(inviteCodes.revokedAt)));
      if (taken) throw validationFailed([{ path: "/code", code: "taken" }]);
      const [i] = await tx
        .insert(inviteCodes)
        .values({ id: uuidv7(), code, label: b.label, maxUses: b.maxUses, expiresAt: b.expiresAt ? new Date(b.expiresAt) : null, createdBy: userIdOf(ctx) })
        .returning()
        /* Someone created the same code at the same moment. */
        .catch((e: unknown) => {
          if (sqlState(e) === "23505") throw validationFailed([{ path: "/code", code: "taken" }]);
          throw e;
        });
      await this.audit.record(ctx, { action: "invite.create", targetType: "invite", targetId: i.id, after: { label: i.label, maxUses: i.maxUses, expiresAt: b.expiresAt } }, tx);
      return this.inviteView(i);
    });
  }

  async revokeInvite(ctx: Ctx, id: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const [i] = await tx.select().from(inviteCodes).where(eq(inviteCodes.id, id)).for("update");
      if (!i) throw notFound("invite");
      if (i.revokedAt) throw stateConflict("REVOKED");
      await tx.update(inviteCodes).set({ revokedAt: new Date() }).where(eq(inviteCodes.id, id));
      await this.audit.record(ctx, { action: "invite.revoke", targetType: "invite", targetId: id }, tx);
    });
  }

  /** Uses up one use of a valid invite code, or refuses without saying why. */
  async useInvite(tx: Tx, code: string | undefined): Promise<void> {
    const c = code?.trim().toUpperCase();
    const [i] = c
      ? await tx
          .select()
          .from(inviteCodes)
          .where(and(sql`upper(${inviteCodes.code}) = ${c}`, isNull(inviteCodes.revokedAt)))
          .for("update")
      : [];
    if (!i || (i.expiresAt && i.expiresAt <= new Date()) || (i.maxUses > 0 && i.usedCount >= i.maxUses)) throw validationFailed([{ path: "/inviteCode", code: "invalid" }]);
    await tx
      .update(inviteCodes)
      .set({ usedCount: i.usedCount + 1 })
      .where(eq(inviteCodes.id, i.id));
  }

  /* ───────── system log and services ───────── */

  async systemLogs(q: Record<string, string | undefined>): Promise<ReplyOf<"listSystemLogs">> {
    const limit = Math.min(200, Math.max(1, Number(q.limit) || 50));
    const [cursorAt, cursorId] = (q.cursor ?? "").split("|");
    if (q.cursor && (!cursorId || Number.isNaN(Date.parse(cursorAt)))) throw badRequest("the cursor is not one this list gave out");
    const rows = await this.db
      .select()
      .from(systemLogEntries)
      .where(
        and(
          q.level ? eq(systemLogEntries.level, q.level) : undefined,
          q.source ? eq(systemLogEntries.source, q.source) : undefined,
          q.requestId ? sql`${systemLogEntries.lastContext}->>'requestId' = ${q.requestId}` : undefined,
          cursorAt && cursorId ? or(lt(systemLogEntries.lastSeenAt, new Date(cursorAt)), and(eq(systemLogEntries.lastSeenAt, new Date(cursorAt)), lt(systemLogEntries.id, cursorId))) : undefined,
        ),
      )
      .orderBy(desc(systemLogEntries.lastSeenAt), desc(systemLogEntries.id))
      .limit(limit + 1);
    const page = rows.slice(0, limit);
    const last = page[page.length - 1];
    return {
      items: page.map((e) => ({
        id: e.id,
        level: e.level as "WARN" | "ERROR",
        source: e.source,
        code: e.code,
        message: e.message,
        firstSeenAt: e.firstSeenAt.toISOString(),
        lastSeenAt: e.lastSeenAt.toISOString(),
        count: e.count,
        lastContext: e.lastContext as Record<string, unknown>,
      })),
      nextCursor: rows.length > limit ? `${last.lastSeenAt.toISOString()}|${last.id}` : null,
    };
  }

  async services(): Promise<ReplyOf<"listServiceStatus">> {
    const rows = await this.db.select().from(serviceStatus);
    return {
      items: rows.map((r) => ({ service: r.service, lastSuccessAt: r.lastSuccessAt?.toISOString() ?? null, lastFailureAt: r.lastFailureAt?.toISOString() ?? null, lastFailureCode: r.lastFailureCode, lastFailureMessage: r.lastFailureMessage })),
    };
  }

  /** Records the outcome of using an external service, for the settings page. */
  async noteService(service: string, ok: boolean, failure?: { code: string; message: string }) {
    const now = new Date();
    const set = ok ? { lastSuccessAt: now } : { lastFailureAt: now, lastFailureCode: failure?.code ?? "INTERNAL", lastFailureMessage: failure?.message ?? null };
    await this.db
      .insert(serviceStatus)
      .values({ service, ...set })
      .onConflictDoUpdate({ target: serviceStatus.service, set });
  }
}


