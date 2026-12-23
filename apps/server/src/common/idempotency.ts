import { createHmac } from "node:crypto";
import { type CallHandler, type ExecutionContext, Inject, Injectable, type NestInterceptor } from "@nestjs/common";
import { type OperationId, operations } from "@platerelay/shared/contract/http";
import { and, eq, isNotNull, lt } from "drizzle-orm";
import type { Response } from "express";
import { from, lastValueFrom, type Observable } from "rxjs";
import { APP_CONFIG, type AppConfig } from "../config/config.js";
import { DB, type Db } from "../db/db.js";
import { idempotencyKeys } from "../db/schema.js";
import type { PanelRequest } from "./ctx.js";
import { NO_IDEMPOTENCY_KEY, opOf } from "./op.js";
import { Problem, problemBody } from "./problem.js";

const KEEP_MS = 24 * 3600 * 1000;

/*
 * Operations whose answer holds a credential shown only once. The database keeps no readable copy
 * of those, so the answer is held in memory, for a few minutes: enough for a retry over a bad
 * connection. After that, or after a restart, the same key runs the operation again, which makes
 * a new credential.
 */
const ANSWERS_WITH_SECRETS: ReadonlySet<string> = new Set<OperationId>(["createEnrollment", "rekeyDaemon", "issuePickupCode", "openCameraSession"]);
const KEEP_SECRET_MS = 5 * 60 * 1000;

/** Stable JSON: object keys sorted, so the same body always hashes the same. */
function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (v && typeof v === "object")
    return `{${Object.keys(v)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`)
      .join(",")}}`;
  return JSON.stringify(v) ?? "null";
}

/**
 * Every write carries an Idempotency-Key: one key per thing the user meant to do, reused for
 * network retries and double clicks. The first answer is kept for 24 hours and replayed for the
 * same key; the same key with a different body is refused. Server errors and rate limits are not
 * kept, so a retry runs again.
 *
 * The record is written around the handler, not inside its transaction: a crash between the two
 * leaves the key "in progress" until it expires.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  private readonly secretAnswers = new Map<string, unknown>();

  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  intercept(ec: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = ec.switchToHttp().getRequest<PanelRequest>();
    const id = opOf(req);
    if (!id || operations[id].method === "GET" || NO_IDEMPOTENCY_KEY.has(id)) return next.handle();
    return from(this.run(req, ec.switchToHttp().getResponse<Response>(), id, next));
  }

  private keepSecret(key: string, body: unknown) {
    this.secretAnswers.set(key, body);
    setTimeout(() => this.secretAnswers.delete(key), KEEP_SECRET_MS).unref();
  }

  private async run(req: PanelRequest, res: Response, id: string, next: CallHandler): Promise<unknown> {
    const key = req.get("idempotency-key");
    if (!key) throw new Problem(428, "IDEMPOTENCY_KEY_REQUIRED", "write requests need an Idempotency-Key header");
    if (key.length < 8 || key.length > 128) throw new Problem(400, "BAD_REQUEST", "Idempotency-Key must be 8 to 128 characters");
    const actor = req.ctx!.actor;
    const where = { principal: actor.type === "USER" ? `user:${actor.id}` : `guest:${req.ip ?? ""}`, method: req.method, route: id, key };
    const file = (req as PanelRequest & { file?: { size: number } }).file;
    /* Keyed with the server secret: bodies can hold passwords and access codes, and a plain hash of a short one can be guessed back. */
    const requestHash = createHmac("sha256", this.config.secret)
      .update(canonical({ params: req.params, body: req.body ?? null, file: file?.size ?? null }))
      .digest("hex");
    const match = and(eq(idempotencyKeys.principal, where.principal), eq(idempotencyKeys.method, where.method), eq(idempotencyKeys.route, where.route), eq(idempotencyKeys.key, key));

    await this.db.delete(idempotencyKeys).where(and(match, lt(idempotencyKeys.expiresAt, new Date())));
    const inserted = await this.db
      .insert(idempotencyKeys)
      .values({ ...where, requestHash, expiresAt: new Date(Date.now() + KEEP_MS) })
      .onConflictDoNothing()
      .returning({ key: idempotencyKeys.key });
    if (!inserted.length) {
      const [seen] = await this.db.select().from(idempotencyKeys).where(match);
      if (seen && seen.requestHash !== requestHash) throw new Problem(409, "IDEMPOTENCY_KEY_REUSED", "this key was used with a different request");
      if (!seen || seen.statusCode === null) throw new Problem(409, "IDEMPOTENCY_IN_PROGRESS", "the first request with this key is still running");
      const secretKey = JSON.stringify(where);
      if (ANSWERS_WITH_SECRETS.has(id) && seen.statusCode < 400 && !this.secretAnswers.has(secretKey)) {
        await this.db.delete(idempotencyKeys).where(and(match, isNotNull(idempotencyKeys.statusCode)));
        return this.run(req, res, id, next);
      }
      res.setHeader("Idempotent-Replayed", "true");
      res.status(seen.statusCode);
      if (seen.statusCode >= 400) res.type("application/problem+json");
      return this.secretAnswers.get(secretKey) ?? seen.response ?? undefined;
    }
    try {
      const body = await lastValueFrom(next.handle(), { defaultValue: undefined });
      const secret = ANSWERS_WITH_SECRETS.has(id);
      if (secret) this.keepSecret(JSON.stringify(where), body);
      await this.db
        .update(idempotencyKeys)
        .set({ statusCode: res.statusCode, response: secret ? null : (body ?? null) })
        .where(match);
      return body;
    } catch (e) {
      const status = e instanceof Problem ? e.getStatus() : 500;
      if (e instanceof Problem && status < 500 && status !== 429) {
        await this.db
          .update(idempotencyKeys)
          .set({ statusCode: status, response: problemBody(status, e.code, req.requestId ?? "", e) })
          .where(match);
      } else await this.db.delete(idempotencyKeys).where(match);
      throw e;
    }
  }
}
