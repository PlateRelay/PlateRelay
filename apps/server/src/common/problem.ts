import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, Logger } from "@nestjs/common";
import type { Request, Response } from "express";

/**
 * A refusal the client can act on, sent as RFC 9457 application/problem+json. `code` is what the
 * front end looks its message up by; `detail` is English for developers and is never shown.
 */
export class Problem extends HttpException {
  constructor(
    status: number,
    readonly code: string,
    readonly detail?: string,
    readonly params?: Record<string, unknown>,
    readonly errors?: { path: string; code: string; params?: Record<string, unknown> }[],
  ) {
    super(code, status);
  }
}

export const badRequest = (detail: string) => new Problem(400, "BAD_REQUEST", detail);
export const unauthenticated = () => new Problem(401, "UNAUTHENTICATED");
export const forbidden = (detail?: string) => new Problem(403, "FORBIDDEN", detail);
/** Also the answer for things the caller may not see, so their existence does not leak. */
export const notFound = (what = "resource") => new Problem(404, "NOT_FOUND", `${what} not found`);
export const stateConflict = (current: string, expected?: string) => new Problem(409, "STATE_CONFLICT", expected ? `is ${current}, expected ${expected}` : `not possible while ${current}`, { current });
export const jobMismatch = (currentJobId: string | null) => new Problem(409, "JOB_MISMATCH", "the current job is not the one the request names", { currentJobId });
export const versionConflict = (currentVersion: number | string, current?: unknown) => new Problem(409, "VERSION_CONFLICT", "edited by someone else meanwhile", { currentVersion, current });
export const printerUnreachable = () => new Problem(409, "PRINTER_UNREACHABLE", "the printer's daemon is not connected");
export const ruleViolation = (detail: string, params?: Record<string, unknown>) => new Problem(422, "RULE_VIOLATION", detail, params);
export const validationFailed = (errors: { path: string; code: string; params?: Record<string, unknown> }[]) => new Problem(422, "VALIDATION_FAILED", "request does not match the contract", undefined, errors);

/* The code says what went wrong; there is no page per problem type. */
const TYPE = "about:blank";

export function problemBody(status: number, code: string, requestId: string, p?: Pick<Problem, "detail" | "params" | "errors">) {
  return {
    type: TYPE,
    title: code,
    status,
    code,
    ...(p?.detail ? { detail: p.detail } : {}),
    ...(p?.params ? { params: p.params } : {}),
    ...(p?.errors ? { errors: p.errors } : {}),
    requestId,
  };
}

const HTTP_CODES: Record<number, string> = { 400: "BAD_REQUEST", 401: "UNAUTHENTICATED", 403: "FORBIDDEN", 404: "NOT_FOUND", 413: "PAYLOAD_TOO_LARGE", 415: "UNSUPPORTED_FILE", 429: "RATE_LIMITED" };

/* Refusals that point at something the people running the panel should look into, not only the caller. */
const WORTH_A_WARNING = new Set(["PRINTER_UNREACHABLE", "STREAM_UNAVAILABLE", "PARSE_BUSY", "ORIGIN_REJECTED"]);

/** Turns every error into a problem document; unexpected ones are logged and hidden behind the request id. */
@Catch()
export class ProblemFilter implements ExceptionFilter {
  private readonly log = new Logger("Error");

  catch(e: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const res = http.getResponse<Response>();
    const requestId = String(http.getRequest<Request & { requestId?: string }>().requestId ?? "");
    const send = (status: number, body: ReturnType<typeof problemBody>) => {
      res.locals.problemCode = body.code;
      res.status(status).type("application/problem+json").send(JSON.stringify(body));
    };
    if (e instanceof Problem && WORTH_A_WARNING.has(e.code)) this.log.warn({ code: e.code, detail: e.detail }, "request refused");
    if (e instanceof Problem && typeof e.params?.retryAfterSeconds === "number") res.setHeader("Retry-After", String(e.params.retryAfterSeconds));
    if (e instanceof Problem) return send(e.getStatus(), problemBody(e.getStatus(), e.code, requestId, e));
    if (e instanceof HttpException) {
      const status = e.getStatus();
      return send(status, problemBody(status, HTTP_CODES[status] ?? (status >= 500 ? "INTERNAL" : "BAD_REQUEST"), requestId, status < 500 ? { detail: e.message } : undefined));
    }
    if (badInputFromDb(e)) {
      this.log.warn({ err: e }, "the database refused a request value");
      return send(400, problemBody(400, "BAD_REQUEST", requestId, { detail: "a value in the request is not in the form it should be" }));
    }
    this.log.error({ err: e }, "request failed");
    send(500, problemBody(500, "INTERNAL", requestId));
  }
}

/* The database refused a value the request carried (an id or a time that is not well formed, a name that is
 * not one of the allowed ones). That is the caller's mistake, not a fault of the panel. */
const BAD_INPUT_SQLSTATES = new Set(["22P02", "22007", "22008", "22003"]);
const badInputFromDb = (e: unknown): boolean => BAD_INPUT_SQLSTATES.has(sqlState(e) ?? "");

/** The database's error code (SQLSTATE) behind an error, also when the query library wrapped it. */
export function sqlState(e: unknown): string | undefined {
  for (let cur: unknown = e, depth = 0; cur && depth < 4; cur = (cur as { cause?: unknown }).cause, depth++) {
    const code = (cur as { code?: unknown }).code;
    if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)) return code;
  }
  return undefined;
}
