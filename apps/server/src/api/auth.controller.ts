import { Body, Controller, Inject, Req, Res } from "@nestjs/common";
import type { Response } from "express";
import { AuthService, DEVICE_COOKIE, DEVICE_TTL_MS, SESSION_COOKIE, SESSION_TTL_MS, type UserRow } from "../auth/auth.service.js";
import { type Ctx, type PanelRequest, ReqCtx, userIdOf } from "../common/ctx.js";
import type { BodyOf, ReplyOf } from "../common/contract.js";
import { Op } from "../common/op.js";
import { notFound, ruleViolation, stateConflict, validationFailed, versionConflict } from "../common/problem.js";
import { APP_CONFIG, type AppConfig } from "../config/config.js";
import { DB, type Db } from "../db/db.js";
import { users } from "../db/schema.js";
import { RealtimeService } from "../realtime/realtime.service.js";
import { SettingsService } from "../settings/settings.service.js";
import { SiteService } from "../site/site.service.js";
import { and, eq, sql } from "drizzle-orm";

export function userView(u: UserRow) {
  return { id: u.id, username: u.username, displayName: u.displayName, email: u.email, phone: u.phone, role: u.role, avatarUrl: null, disabled: !!u.disabledAt, createdAt: u.createdAt.toISOString(), version: u.version };
}

@Controller()
export class AuthController {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly auth: AuthService,
    private readonly settings: SettingsService,
    private readonly site: SiteService,
    private readonly realtime: RealtimeService,
  ) {}

  private async me(userId: string) {
    const [u] = await this.db.select().from(users).where(eq(users.id, userId));
    if (!u) throw notFound("user");
    return { user: userView(u), locale: u.locale, permissions: [...(await this.auth.toActor(u)).permissions].sort() };
  }

  private setCookies(req: PanelRequest, res: Response, userId: string, token: string) {
    const common = { httpOnly: true, sameSite: "lax", secure: this.config.secureCookies, path: "/" } as const;
    res.cookie(SESSION_COOKIE, token, { ...common, maxAge: SESSION_TTL_MS });
    res.cookie(DEVICE_COOKIE, this.auth.deviceCookie(userId, req.cookies?.[DEVICE_COOKIE]), { ...common, maxAge: DEVICE_TTL_MS });
  }

  @Op("getAuthMethods")
  async methods(): Promise<ReplyOf<"getAuthMethods">> {
    /* Phone codes and external sign-in need services this version cannot reach yet, so only these two are offered. */
    const methods = (await this.settings.get("accounts")).registerMethods.filter((m): m is "OPEN" | "INVITE" => m === "OPEN" || m === "INVITE");
    return { register: methods, oidc: [], emailDomains: null, setupRequired: !(await this.auth.hasUsers()) };
  }

  /** First start only: creates the first administrator. Refused as soon as any account exists. */
  @Op("setup", 201)
  async setup(@ReqCtx() ctx: Ctx, @Req() req: PanelRequest, @Body() b: BodyOf<"setup">, @Res({ passthrough: true }) res: Response): Promise<ReplyOf<"setup">> {
    const { user, token } = await this.db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(7003)`);
      if (await this.auth.hasUsers(tx)) throw stateConflict("SET_UP");
      const user = await this.auth.createUser(ctx, { username: b.username, displayName: b.displayName, password: b.password, role: "ADMIN" }, tx);
      const actor = { ...ctx, actor: await this.auth.toActor(user) };
      await this.settings.save(actor, "site", (await this.settings.row("site", tx)).version, { orgName: b.orgName, timezone: b.timezone }, tx);
      return { user, token: await this.auth.openSession(ctx, user.id, tx) };
    });
    this.setCookies(req, res, user.id, token);
    return this.me(user.id);
  }

  @Op("login")
  async login(@ReqCtx() ctx: Ctx, @Req() req: PanelRequest, @Body() b: BodyOf<"login">, @Res({ passthrough: true }) res: Response): Promise<ReplyOf<"login">> {
    const { token, actor } = await this.auth.login(ctx, b.username, b.password, req.cookies?.[DEVICE_COOKIE]);
    this.setCookies(req, res, actor.id, token);
    return this.me(actor.id);
  }

  @Op("logout", 204)
  async logout(@ReqCtx() ctx: Ctx, @Req() req: PanelRequest, @Res({ passthrough: true }) res: Response): Promise<ReplyOf<"logout">> {
    if (req.sessionToken) await this.auth.logout(ctx, req.sessionToken);
    res.clearCookie(SESSION_COOKIE, { path: "/" });
  }

  /** Self-registration, in the ways an administrator has opened; new accounts are applicants. An invite code is used up only when the account is made. */
  @Op("register", 201)
  async register(@ReqCtx() ctx: Ctx, @Req() req: PanelRequest, @Body() b: BodyOf<"register">, @Res({ passthrough: true }) res: Response): Promise<ReplyOf<"register">> {
    const open = (await this.settings.get("accounts")).registerMethods as string[];
    if (!open.includes(b.method) || b.method === "PHONE") throw ruleViolation("this way of registering is not open", { method: b.method });
    if (!b.password || b.password.length < 8) throw validationFailed([{ path: "/password", code: "minLength", params: { limit: 8 } }]);
    const password = b.password;
    const user = await this.db.transaction(async (tx) => {
      if (b.method === "INVITE") await this.site.useInvite(tx, b.inviteCode);
      return this.auth.createUser(ctx, { username: b.username, displayName: b.displayName, password, role: "APPLICANT", email: b.email }, tx);
    });
    this.setCookies(req, res, user.id, await this.auth.openSession(ctx, user.id));
    return this.me(user.id);
  }

  @Op("getMe")
  getMe(@ReqCtx() ctx: Ctx): Promise<ReplyOf<"getMe">> {
    return this.me(userIdOf(ctx)!);
  }

  @Op("updateMe")
  async updateMe(@ReqCtx() ctx: Ctx, @Body() b: BodyOf<"updateMe">): Promise<ReplyOf<"updateMe">> {
    const id = userIdOf(ctx)!;
    const changed = await this.db
      .update(users)
      .set({ ...(b.displayName !== undefined ? { displayName: b.displayName } : {}), ...(b.locale !== undefined ? { locale: b.locale } : {}), version: b.version + 1 })
      .where(and(eq(users.id, id), eq(users.version, b.version)))
      .returning({ id: users.id });
    if (!changed.length) throw versionConflict((await this.me(id)).user.version);
    return this.me(id);
  }

  @Op("changePassword", 204)
  async changePassword(@ReqCtx() ctx: Ctx, @Req() req: PanelRequest, @Body() b: BodyOf<"changePassword">): Promise<ReplyOf<"changePassword">> {
    const id = userIdOf(ctx)!;
    await this.auth.changePassword(ctx, id, b, req.sessionToken);
    /* Live updates on the other devices stop too; this one reconnects by itself. */
    this.realtime.dropUser(id);
  }
}
