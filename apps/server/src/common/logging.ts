import { AsyncResource } from "node:async_hooks";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Logger } from "@nestjs/common";
import type { NextFunction, Response } from "express";
import { Logger as PinoNestLogger, type Params, PinoLogger } from "nestjs-pino";
import pino from "pino";
import type { PanelRequest } from "./ctx.js";

/*
 * The panel's log: one JSON object per line on standard output, with the same field names the daemon uses.
 * Code logs through Nest's Logger, an object of fields first and the sentence second:
 *   this.log.warn({ daemonId }, "daemon disconnected")
 * Everything logged while a request or a daemon message is handled carries its requestId by itself.
 */

export const LOG_LEVELS = ["debug", "info", "warn", "error"] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

const VERSION = (JSON.parse(readFileSync(join(__dirname, "../../../package.json"), "utf8")) as { version: string }).version;

/** RFC 3339 with the offset of this machine's time zone, e.g. 2026-12-24T21:37:12.345+09:00. */
export function localTime(at: Date): string {
  const offset = -at.getTimezoneOffset();
  const two = (n: number) => String(Math.trunc(n)).padStart(2, "0");
  const wall = new Date(at.getTime() + offset * 60_000).toISOString().slice(0, -1);
  return `${wall}${offset < 0 ? "-" : "+"}${two(Math.abs(offset) / 60)}:${two(Math.abs(offset) % 60)}`;
}

const REDACTED = "[redacted]";
const SECRET_FIELDS = new Set(["authorization", "cookie", "set-cookie", "password", "accesscode", "token", "secret", "signature", "otp"]);
const MAX_DEPTH = 6;

/** Copies a log entry with the values of secret fields replaced, however deep they are. */
function redact(value: unknown, depth = 0): unknown {
  if (typeof value !== "object" || value === null || value instanceof Error || value instanceof Date) return value;
  if (depth === MAX_DEPTH) return "[too deep]";
  if (Array.isArray(value)) return value.map((x) => redact(x, depth + 1));
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, SECRET_FIELDS.has(k.toLowerCase()) ? REDACTED : redact(v, depth + 1)]));
}

/* Error texts are written by libraries: the query library puts the values of a failed query in them, and an address may be a signed link. */
const scrub = (text: string) => text.replace(/\nparams: [\s\S]*?(?=\n {4}at |\ncaused by: |$)/g, `\nparams: ${REDACTED}`).replace(/((?:https?:\/)?\/[^\s?"']+)\?[^\s"']+/g, `$1?${REDACTED}`);

function errorFields(e: unknown) {
  if (!(e instanceof Error)) return { type: typeof e, message: scrub(String(e)) };
  const chain: Error[] = [];
  for (let cur: unknown = e; cur instanceof Error && chain.length < 4; cur = cur.cause) chain.push(cur);
  const code = chain.map((x) => (x as { code?: unknown }).code).find((c) => typeof c === "string" || typeof c === "number");
  return {
    type: e.constructor.name,
    message: scrub(chain.map((x) => x.message).join("\ncaused by: ")),
    stack: scrub(chain.map((x) => x.stack ?? x.message).join("\ncaused by: ")),
    ...(code === undefined ? {} : { code }),
  };
}

export function pinoOptions(level: LogLevel): pino.LoggerOptions {
  return {
    level,
    base: { service: "panel", version: VERSION },
    timestamp: () => `,"time":"${localTime(new Date())}"`,
    formatters: {
      level: (label) => ({ level: label === "fatal" ? "ERROR" : label === "trace" ? "DEBUG" : label.toUpperCase() }),
      log: (fields) => redact(fields) as Record<string, unknown>,
    },
    serializers: { err: errorFields },
  };
}

/** For LoggerModule: gives every request its own logger that carries the request's id. The summary line is written by `logRequests`. */
export const loggingParams = (level: LogLevel): Params => ({
  pinoHttp: {
    ...pinoOptions(level),
    autoLogging: false,
    quietReqLogger: true,
    customAttributeKeys: { reqId: "requestId" },
    genReqId: (req) => (req as PanelRequest).requestId ?? "",
  },
});

/* What the framework says about its own wiring at every start is of use only when debugging it. */
const WIRING = new Set(["InstanceLoader", "RoutesResolver", "RouterExplorer"]);

class PanelLogger extends PinoNestLogger {
  override log(message: unknown, ...rest: unknown[]) {
    if (WIRING.has(String(rest.at(-1)))) super.debug(message, ...(rest as [unknown]));
    else super.log(message, ...(rest as [unknown]));
  }
}

/** Sends everything logged from here on, the framework's own lines included, to the JSON log. */
export function startLogging(level: LogLevel): PanelLogger {
  const params = loggingParams(level);
  const logger = new PanelLogger(new PinoLogger(params), params);
  Logger.overrideLogger(logger);
  return logger;
}

const http = new Logger("Http");

/* Sent every few seconds for as long as something is running; a line each would bury the rest. */
const ROUTINE = /\/(snapshots\/:printerId|presence)$/;

/** One line per request once it is over. It names the route's template and never the address itself, which may hold a signature. */
export function logRequests(req: PanelRequest, res: Response, next: NextFunction) {
  const started = performance.now();
  /* Bound here, outside the request's own logging context, so the fields are not written twice. */
  const done = AsyncResource.bind(() => {
    const path = (req.route as { path?: unknown } | undefined)?.path;
    /* An address nobody serves matches the framework's catch-all; it has no template worth naming. */
    const route = typeof path === "string" && !path.includes("{*") ? `${req.baseUrl}${path}` : undefined;
    const fields = {
      requestId: req.requestId,
      userId: req.ctx?.actor.type === "USER" ? req.ctx.actor.id : undefined,
      method: req.method,
      route,
      status: res.statusCode,
      code: res.locals.problemCode as string | undefined,
      durationMs: Math.round(performance.now() - started),
      aborted: res.writableFinished ? undefined : true,
    };
    if (route && ROUTINE.test(route) && res.statusCode < 400) http.debug(fields, "request completed");
    else http.log(fields, "request completed");
  });
  res.once("close", done);
  next();
}
