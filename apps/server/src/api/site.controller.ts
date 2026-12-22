import { Body, Controller, Inject, Param, Query, Res } from "@nestjs/common";
import { sql } from "drizzle-orm";
import type { Response } from "express";
import { type Ctx, ReqCtx } from "../common/ctx.js";
import type { BodyOf, ReplyOf } from "../common/contract.js";
import { Op } from "../common/op.js";
import { notFound } from "../common/problem.js";
import { DB, type Db } from "../db/db.js";
import { SiteService } from "../site/site.service.js";
import { BlobStore } from "../storage/blobs.service.js";

/** Announcement, notifications, invites, the system log, service state and the health check. */
@Controller()
export class SiteController {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly site: SiteService,
    private readonly blobs: BlobStore,
  ) {}

  /** For orchestrators and proxies: 200 while the database answers, 503 otherwise, and nothing else said. */
  @Op("healthCheck")
  async health(@Res() res: Response) {
    try {
      await this.db.execute(sql`select 1`);
      res.status(200).end();
    } catch {
      res.status(503).end();
    }
  }

  /* ───────── announcement ───────── */

  @Op("getAnnouncement")
  announcement(@ReqCtx() ctx: Ctx): Promise<ReplyOf<"getAnnouncement">> {
    return this.site.announcement(ctx);
  }

  @Op("publishAnnouncement", 201)
  publish(@ReqCtx() ctx: Ctx, @Body() b: BodyOf<"publishAnnouncement">): Promise<ReplyOf<"publishAnnouncement">> {
    return this.site.publish(ctx, b);
  }

  @Op("updateAnnouncement")
  updateAnnouncement(@ReqCtx() ctx: Ctx, @Param("announcementId") id: string, @Body() b: BodyOf<"updateAnnouncement">): Promise<ReplyOf<"updateAnnouncement">> {
    return this.site.updateAnnouncement(ctx, id, b);
  }

  @Op("withdrawAnnouncement", 204)
  withdrawAnnouncement(@ReqCtx() ctx: Ctx, @Param("announcementId") id: string): Promise<ReplyOf<"withdrawAnnouncement">> {
    return this.site.withdrawAnnouncement(ctx, id);
  }

  @Op("dismissAnnouncement", 204)
  dismissAnnouncement(@ReqCtx() ctx: Ctx, @Param("announcementId") id: string): Promise<ReplyOf<"dismissAnnouncement">> {
    return this.site.dismissAnnouncement(ctx, id);
  }

  /* ───────── notifications ───────── */

  @Op("listNotifications")
  notifications(@ReqCtx() ctx: Ctx, @Query() q: Record<string, string | undefined>): Promise<ReplyOf<"listNotifications">> {
    return this.site.notifications(ctx, q);
  }

  @Op("markNotificationsRead", 204)
  markRead(@ReqCtx() ctx: Ctx, @Body() b: BodyOf<"markNotificationsRead">): Promise<ReplyOf<"markNotificationsRead">> {
    return this.site.markRead(ctx, b);
  }

  @Op("getNotificationPrefs")
  prefs(@ReqCtx() ctx: Ctx): Promise<ReplyOf<"getNotificationPrefs">> {
    return this.site.prefs(ctx);
  }

  @Op("setNotificationPrefs")
  setPrefs(@ReqCtx() ctx: Ctx, @Body() b: BodyOf<"setNotificationPrefs">): Promise<ReplyOf<"setNotificationPrefs">> {
    return this.site.setPrefs(ctx, b);
  }

  /** External sign-in is not offered in this version, so the list holds only whether a password is set. */
  @Op("listMyIdentities")
  async identities(@ReqCtx() ctx: Ctx): Promise<ReplyOf<"listMyIdentities">> {
    return { hasPassword: ctx.actor.type === "USER", providers: [] };
  }

  /* ───────── invites ───────── */

  @Op("listInvites")
  invites(): Promise<ReplyOf<"listInvites">> {
    return this.site.invites();
  }

  @Op("createInvite", 201)
  createInvite(@ReqCtx() ctx: Ctx, @Body() b: BodyOf<"createInvite">): Promise<ReplyOf<"createInvite">> {
    return this.site.createInvite(ctx, b);
  }

  @Op("revokeInvite", 204)
  revokeInvite(@ReqCtx() ctx: Ctx, @Param("inviteId") id: string): Promise<ReplyOf<"revokeInvite">> {
    return this.site.revokeInvite(ctx, id);
  }

  /* ───────── system log and services ───────── */

  @Op("listSystemLogs")
  systemLogs(@Query() q: Record<string, string | undefined>): Promise<ReplyOf<"listSystemLogs">> {
    return this.site.systemLogs(q);
  }

  @Op("listServiceStatus")
  services(): Promise<ReplyOf<"listServiceStatus">> {
    return this.site.services();
  }

  /** Only file storage (storage:{backend id}) can be tested in this version; mail, Feishu and captcha providers are not wired up yet. */
  @Op("testService")
  async testService(@Param("service") service: string): Promise<ReplyOf<"testService">> {
    const m = /^storage:(.+)$/.exec(service);
    const r = m ? await this.blobs.test(m[1]) : null;
    if (!r) throw notFound(`service ${service}`);
    await this.site.noteService(service, r.ok, r.ok ? undefined : { code: "INTERNAL", message: r.detail ?? "" });
    return r;
  }
}
