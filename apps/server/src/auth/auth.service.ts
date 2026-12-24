import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { Inject, Injectable, Logger } from "@nestjs/common";
import { GUEST_PERMISSIONS, type Permission, type Role, ROLE_PERMISSIONS } from "@platerelay/shared";
import { and, eq, gt, isNull, ne, sql } from "drizzle-orm";
import { AuditService } from "../audit/audit.service.js";
import type { Ctx, GuestActor, UserActor } from "../common/ctx.js";
import { Problem } from "../common/problem.js";
import { APP_CONFIG, type AppConfig } from "../config/config.js";
import { DB, type Db, type Tx } from "../db/db.js";
import { sessions, users } from "../db/schema.js";
import { SettingsService } from "../settings/settings.service.js";
import { AttemptLimiter, MinuteLimiter, startsWaiting } from "./attempt-limiter.js";
import { hashPassword, verifyPassword } from "./password.js";
import { newToken, sha256 } from "./tokens.js";

export const SESSION_COOKIE = "pr_session";
export const SESSION_TTL_MS = 30 * 24 * 3600 * 1000;
/** Tells a browser that has signed in before from a stranger's. It signs nobody in. */
export const DEVICE_COOKIE = "pr_device";
export const DEVICE_TTL_MS = 365 * 24 * 3600 * 1000;

/* Checked against when the user does not exist, so timing does not reveal accounts. */
const DUMMY_HASH = hashPassword("platerelay-dummy");

/* A backstop only: many people can share one address. */
const LOGINS_PER_ADDRESS_AND_MINUTE = 300;

const tooManyTries = (waitMs: number) => new Problem(429, "RATE_LIMITED", "too many tries", { retryAfterSeconds: Math.ceil(waitMs / 1000) });

export type UserRow = typeof users.$inferSelect;

@Injectable()
export class AuthService {
  private readonly log = new Logger("Auth");
  /*
   * Password guessing is counted per account name, wherever the tries come from. A browser the
   * account has signed in on before is counted on its own, so a stranger guessing at the name does
   * not keep its owner out.
   */
  private readonly attempts = new AttemptLimiter();
  private readonly perAddress = new MinuteLimiter(LOGINS_PER_ADDRESS_AND_MINUTE);

  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly audit: AuditService,
    private readonly settings: SettingsService,
  ) {}

  async createUser(ctx: Ctx, input: { username: string; displayName: string; password: string; role: Role; email?: string | null }, tx: Tx = this.db): Promise<UserRow> {
    const passwordHash = await hashPassword(input.password);
    const [taken] = await tx.select({ id: users.id }).from(users).where(sql`lower(${users.username}) = lower(${input.username})`);
    if (taken) throw new Problem(422, "USERNAME_TAKEN", "that username is in use");
    const [u] = await tx.insert(users).values({ username: input.username, displayName: input.displayName, passwordHash, role: input.role, email: input.email ?? null }).returning();
    await this.audit.record(ctx, { action: "user.create", targetType: "user", targetId: u.id, after: { role: input.role } }, tx);
    return u;
  }

  async hasUsers(tx: Tx = this.db): Promise<boolean> {
    const [u] = await tx.select({ id: users.id }).from(users).limit(1);
    return !!u;
  }

  /** Returns the raw session token for the cookie. `deviceCookie` is what the browser sent, if anything. */
  async login(ctx: Ctx, username: string, password: string, deviceCookie?: unknown): Promise<{ token: string; actor: UserActor }> {
    const device = this.readDevice(deviceCookie);
    const addressWait = device ? 0 : this.perAddress.take(ctx.ip ?? "");
    if (addressWait) throw tooManyTries(addressWait);
    const [u] = await this.db.select().from(users).where(sql`lower(${users.username}) = lower(${username})`);
    const key = device && device.userId === u?.id ? `device:${device.id}:${u.id}` : `name:${username.toLowerCase()}`;
    const attempt = this.attempts.take(key);
    if (attempt.waitMs) throw tooManyTries(attempt.waitMs);
    const matches = await verifyPassword(password, u?.passwordHash ?? (await DUMMY_HASH));
    if (!matches || !u?.passwordHash || u.disabledAt) {
      const who = { targetUserId: u?.id, ip: ctx.ip };
      this.log.log(who, "sign-in failed");
      if (startsWaiting(attempt.n)) {
        this.log.warn(who, "sign-in slowed down after repeated failures");
        await this.audit.record(ctx, { action: "auth.lockout", targetType: "user", targetId: u?.id ?? null, result: "DENIED" });
      }
      throw new Problem(401, "BAD_CREDENTIALS", "wrong username or password");
    }
    this.attempts.clear(key);
    return { token: await this.openSession(ctx, u.id), actor: await this.toActor(u) };
  }

  /** Sets a new password and signs the user out everywhere but here. Guesses at the current one are slowed down like sign-ins. */
  async changePassword(ctx: Ctx, userId: string, b: { current?: string; next: string }, sessionToken: string | undefined) {
    const [u] = await this.db.select().from(users).where(eq(users.id, userId));
    /* Someone who has only ever signed in elsewhere sets a first password without a current one. */
    if (u?.passwordHash) {
      const key = `change:${userId}`;
      const { waitMs } = this.attempts.take(key);
      if (waitMs) throw tooManyTries(waitMs);
      if (!b.current || !(await verifyPassword(b.current, u.passwordHash))) throw new Problem(422, "BAD_CREDENTIALS", "the current password is wrong");
      this.attempts.clear(key);
    }
    const passwordHash = await hashPassword(b.next);
    await this.db.transaction(async (tx) => {
      await tx.update(users).set({ passwordHash }).where(eq(users.id, userId));
      await tx.delete(sessions).where(and(eq(sessions.userId, userId), sessionToken ? ne(sessions.tokenHash, sha256(sessionToken)) : undefined));
      await this.audit.record(ctx, { action: "auth.password_change", targetType: "user", targetId: userId }, tx);
    });
  }

  /** The value of the device cookie for a browser this user has just signed in on; a browser that already has a good one keeps it. */
  deviceCookie(userId: string, current: unknown): string {
    if (typeof current === "string" && this.readDevice(current)?.userId === userId) return current;
    const id = randomUUID();
    return `${userId}.${id}.${this.signDevice(userId, id)}`;
  }

  private signDevice(userId: string, id: string) {
    return createHmac("sha256", this.config.secret).update(`device\n${userId}\n${id}`).digest("base64url");
  }

  private readDevice(cookie: unknown): { userId: string; id: string } | null {
    const [userId, id, signature] = typeof cookie === "string" ? cookie.split(".") : [];
    if (!userId || !id || !signature) return null;
    const want = Buffer.from(this.signDevice(userId, id));
    const got = Buffer.from(signature);
    return got.length === want.length && timingSafeEqual(got, want) ? { userId, id } : null;
  }

  async openSession(ctx: Ctx, userId: string, tx: Tx = this.db): Promise<string> {
    const token = newToken();
    await tx.insert(sessions).values({ tokenHash: sha256(token), userId, expiresAt: new Date(Date.now() + SESSION_TTL_MS), ip: ctx.ip, userAgent: ctx.userAgent });
    await this.audit.record({ ...ctx, actor: { type: "USER", id: userId } as UserActor }, { action: "auth.login", targetType: "user", targetId: userId }, tx);
    return token;
  }

  async logout(ctx: Ctx, token: string) {
    await this.db.delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
    await this.audit.record(ctx, { action: "auth.logout", targetType: "user", targetId: ctx.actor.id });
  }

  /** Ends every session of a user: on disabling, so the account is out at once. */
  async endSessions(userId: string, tx: Tx = this.db) {
    await tx.delete(sessions).where(eq(sessions.userId, userId));
  }

  async actorForSession(token: string): Promise<UserActor | null> {
    const [u] = await this.db
      .select({ user: users })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, new Date()), isNull(users.disabledAt)));
    return u ? this.toActor(u.user) : null;
  }

  /** The role's permission nodes, minus the ones a setting switches off. */
  async toActor(u: Pick<UserRow, "id" | "username" | "displayName" | "role">): Promise<UserActor> {
    const permissions = new Set<Permission>(ROLE_PERMISSIONS[u.role]);
    if (u.role === "APPLICANT" && !(await this.settings.get("orders")).showWait) permissions.delete("queue:wait:view");
    return { type: "USER", id: u.id, username: u.username, displayName: u.displayName, role: u.role, permissions };
  }

  /** Someone not signed in: sees the overview while it is public, plus what the two guest switches allow. */
  async guest(): Promise<GuestActor> {
    const ui = await this.settings.get("site");
    const permissions = new Set<Permission>();
    if (ui.overviewPublic) {
      for (const p of GUEST_PERMISSIONS) permissions.add(p);
      if (ui.guestFileName) permissions.add("overview:filename:view");
      if (ui.guestStream) permissions.add("printer:camera:stream");
    }
    return { type: "GUEST", id: null, permissions };
  }
}
