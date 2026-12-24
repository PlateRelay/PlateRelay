import { applyDecorators, type CanActivate, type ExecutionContext, HttpCode, Inject, Injectable, RequestMapping, RequestMethod, SetMetadata } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { PinoLogger } from "nestjs-pino";
import { isPermission } from "@platerelay/shared";
import { type OperationId, operations, validateRequestBody, validateRequestParams } from "@platerelay/shared/contract/http";
import { AuditService } from "../audit/audit.service.js";
import { AuthService, SESSION_COOKIE } from "../auth/auth.service.js";
import { APP_CONFIG, type AppConfig } from "../config/config.js";
import type { PanelRequest } from "./ctx.js";
import { forbidden, notFound, Problem, unauthenticated, validationFailed } from "./problem.js";

export const OP = "platerelay:operation";
export const API_PREFIX = "/api/v1";
/* Sign-in, sign-out and the presence heartbeat are safe to repeat as they are. */
export const NO_IDEMPOTENCY_KEY: ReadonlySet<string> = new Set(["login", "logout", "putPrinterPresence", "deletePrinterPresence"]);

/**
 * Binds a handler to one operation of the API contract. Method, path and required permissions all
 * come from the contract, so a route cannot drift from it; the guard below also checks the JSON
 * body against the contract before the handler runs.
 */
/* Served at the site root rather than under the API prefix, as the contract says for these. */
const AT_ROOT: ReadonlySet<string> = new Set(["healthCheck"]);

export function Op(id: OperationId, status = 200) {
  const op = operations[id];
  return applyDecorators(RequestMapping({ path: (AT_ROOT.has(id) ? "" : API_PREFIX) + op.path.replace(/\{(\w+)\}/g, ":$1"), method: RequestMethod[op.method as keyof typeof RequestMethod] }), HttpCode(status), SetMetadata(OP, id));
}

export const opOf = (req: PanelRequest): OperationId | undefined => (req as PanelRequest & { operationId?: OperationId }).operationId;

/**
 * Global guard for the browser API: works out who is calling (session cookie, otherwise a guest),
 * refuses cross-site writes, checks the operation's permission and validates the body. Routes
 * without an operation (the daemon's own endpoints, signed file links) do their own checks.
 */
@Injectable()
export class ApiGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
    private readonly audit: AuditService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly logger: PinoLogger,
  ) {}

  async canActivate(ec: ExecutionContext): Promise<boolean> {
    const req = ec.switchToHttp().getRequest<PanelRequest>();
    const id = this.reflector.get<OperationId | undefined>(OP, ec.getHandler());
    const base = { ip: req.ip ?? null, userAgent: req.get("user-agent")?.slice(0, 200) ?? null, requestId: req.requestId ?? null };
    const token: unknown = req.cookies?.[SESSION_COOKIE];
    const user = typeof token === "string" && token ? await this.auth.actorForSession(token) : null;
    if (user) {
      req.sessionToken = token as string;
      this.logger.assign({ userId: user.id });
    }
    req.ctx = { ...base, actor: user ?? (await this.auth.guest()) };
    if (!id) return true;
    (req as PanelRequest & { operationId?: OperationId }).operationId = id;
    const op = operations[id];

    if (op.method !== "GET" && !this.sameSite(req)) throw new Problem(403, "ORIGIN_REJECTED", "write requests must come from the panel's own pages");

    const need = op.permissions as readonly string[];
    const allowed = need.includes("public") || (user ? need.includes("authenticated") || need.some((p) => isPermission(p) && user.permissions.has(p)) : need.includes("guest") && req.ctx.actor.permissions.has("overview:view"));
    if (!allowed) {
      if (!user) throw unauthenticated();
      if (op.method !== "GET") await this.audit.record(req.ctx, { action: id, result: "DENIED", reason: `needs ${need.join(" or ")}` });
      throw forbidden();
    }

    /* Asked for before the body is looked at, so a client that forgot the key hears about that first. */
    if (op.method !== "GET" && !NO_IDEMPOTENCY_KEY.has(id) && !req.get("idempotency-key")) throw new Problem(428, "IDEMPOTENCY_KEY_REQUIRED", "write requests need an Idempotency-Key header");

    /* An id that is not even well formed names nothing; a bad query value is the caller's mistake. */
    const params = validateRequestParams(id, { ...(req.params ?? {}) }, { ...(req.query ?? {}) });
    if (!params.ok) {
      if (params.in === "path") throw notFound();
      const issues = params.issues.map((i) => (i.path === "" && typeof i.params.missingProperty === "string" ? { ...i, path: `/${i.params.missingProperty}` } : i));
      /* Reads list no field errors; for them a bad query value is a plain bad request, still saying which. */
      if (!(op.errorCodes as readonly string[]).includes("VALIDATION_FAILED")) throw new Problem(400, "BAD_REQUEST", "a query value does not match the contract", undefined, issues);
      throw validationFailed(issues);
    }

    if (op.hasJsonBody) {
      const r = validateRequestBody(id, req.body ?? {});
      if (!r.ok) throw validationFailed(r.issues);
    }
    return true;
  }

  /* No CSRF token: writes are accepted only from the panel's own origin, and the cookie is SameSite=Lax. */
  private sameSite(req: PanelRequest): boolean {
    const origin = req.get("origin");
    if (origin) return origin === this.config.publicOrigin || origin === `${req.protocol}://${req.get("host")}`;
    const site = req.get("sec-fetch-site");
    return !site || site === "same-origin" || site === "none";
  }
}
