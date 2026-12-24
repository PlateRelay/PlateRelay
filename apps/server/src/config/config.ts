import { randomBytes } from "node:crypto";
import { isIP } from "node:net";
import { availableParallelism } from "node:os";
import { resolve } from "node:path";
import { Logger } from "@nestjs/common";
import { LOG_LEVELS, type LogLevel } from "../common/logging.js";
import type { S3Config } from "../storage/s3.storage.js";

/**
 * Settings come from the environment only. Secrets (database password,
 * signing secret) go in env vars, never in a file in the repo.
 */
export interface AppConfig {
  /** postgres:// URL. Unset: an embedded PGlite database under dataDir (development only). */
  databaseUrl: string | null;
  /** Local disk storage root and embedded database live here. */
  dataDir: string;
  /** HMAC key for signed file links and pickup codes. */
  secret: Buffer;
  /** Mark cookies Secure: whenever the panel is reached over HTTPS, which production requires. */
  secureCookies: boolean;
  /** Object storage: local disk under dataDir, or an S3-compatible service such as Aliyun OSS. */
  storage: { kind: "local" } | ({ kind: "s3" } & S3Config);
  /** scheme://host[:port] the panel is reached at. Browsers' write requests and daemon sign-ins are bound to it. */
  publicOrigin: string;
  /** Reverse proxies whose X-Forwarded-* headers are believed: how many stand in front of the panel, or their addresses. */
  trustedProxies: number | string[];
  /** Seconds between heartbeats on a daemon connection; three missed ones mean the daemon is gone. */
  daemonHeartbeatSeconds: number;
  /** Development only: a one-time daemon enrollment token created at start, so a daemon can enroll without the admin page. */
  devEnrollToken: string | null;
  /** Upload size limits in bytes; sent to clients in the public settings. A reverse proxy's body limit must not be lower. */
  uploadLimits: { modelFileBytes: number; imageBytes: number };
  /** The least severe entries that are logged. */
  logLevel: LogLevel;
  /** Port to listen on. */
  port: number;
  /** Worker threads that parse uploaded files, how many files may wait for one, and the time limit for one file. */
  parse: { workers: number; maxQueue: number; timeoutMs: number };
}

export const APP_CONFIG = Symbol("APP_CONFIG");

/*
 * Default: .platerelay-data at the repository root, outside apps/server.
 * Inside apps/server, node --watch on Windows restarts the dev server on
 * every PGlite write, whatever --watch-path says.
 */
const DEFAULT_DATA_DIR = resolve(__dirname, "../../../../../.platerelay-data");

/** Settings that are missing or wrong. The message lists all of them, so they can be fixed in one go. */
export class ConfigError extends Error {}

/** PLATERELAY_LOG_LEVEL. Read on its own as well, because logging starts before the other settings are checked. */
export function logLevel(env: NodeJS.ProcessEnv = process.env): LogLevel {
  const raw = env.PLATERELAY_LOG_LEVEL || "info";
  const level = LOG_LEVELS.find((l) => l === raw);
  if (!level) throw new ConfigError(`PLATERELAY_LOG_LEVEL must be ${LOG_LEVELS.join(", ")}, not ${JSON.stringify(raw)}`);
  return level;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const production = env.NODE_ENV === "production";
  const port = wholeNumber(env, "PORT", 3000, 65_535);
  const publicOrigin = (env.PLATERELAY_PUBLIC_ORIGIN || `http://localhost:${port}`).replace(/\/+$/, "");
  if (production) {
    const problems = productionProblems(env, publicOrigin);
    if (problems.length) throw new ConfigError(`the panel cannot start in production:\n${problems.map((p) => `  - ${p}`).join("\n")}`);
  }
  let secret: Buffer;
  if (env.PLATERELAY_SECRET) secret = Buffer.from(env.PLATERELAY_SECRET, "utf8");
  else {
    new Logger("Config").warn("PLATERELAY_SECRET is not set: using a random one, signed links and pickup codes stop working after a restart");
    secret = randomBytes(32);
  }
  return {
    databaseUrl: env.DATABASE_URL || null,
    dataDir: env.PLATERELAY_DATA_DIR ? resolve(env.PLATERELAY_DATA_DIR) : DEFAULT_DATA_DIR,
    secret,
    secureCookies: publicOrigin.startsWith("https://"),
    storage: storageConfig(env),
    publicOrigin,
    trustedProxies: trustedProxies(env.PLATERELAY_TRUST_PROXY),
    daemonHeartbeatSeconds: 15,
    devEnrollToken: !production ? env.PLATERELAY_DEV_ENROLL_TOKEN || null : null,
    uploadLimits: {
      modelFileBytes: megabytes(env, "PLATERELAY_UPLOAD_MAX_MB", 200),
      imageBytes: megabytes(env, "PLATERELAY_IMAGE_MAX_MB", 15),
    },
    logLevel: logLevel(env),
    port,
    parse: {
      workers: wholeNumber(env, "PLATERELAY_PARSE_WORKERS", Math.max(1, Math.min(4, availableParallelism() - 1))),
      maxQueue: wholeNumber(env, "PLATERELAY_PARSE_QUEUE", 16),
      timeoutMs: wholeNumber(env, "PLATERELAY_PARSE_TIMEOUT_MS", 15_000),
    },
  };
}

const MIN_SECRET_LENGTH = 32;

/** What production cannot do without. Each of these has a stand-in for development that would be unsafe or lose data in real use. */
function productionProblems(env: NodeJS.ProcessEnv, publicOrigin: string): string[] {
  const out: string[] = [];
  if (!/^postgres(ql)?:\/\//.test(env.DATABASE_URL ?? "")) out.push("DATABASE_URL must be set to a postgresql:// address");
  if ((env.PLATERELAY_SECRET ?? "").length < MIN_SECRET_LENGTH) out.push(`PLATERELAY_SECRET must be set to a random string of at least ${MIN_SECRET_LENGTH} characters, for example the output of: openssl rand -hex 32`);
  if (!env.PLATERELAY_PUBLIC_ORIGIN) out.push("PLATERELAY_PUBLIC_ORIGIN must be set to the address people open, for example https://print.example.com");
  else if (!URL.canParse(publicOrigin) || new URL(publicOrigin).origin !== publicOrigin || !publicOrigin.startsWith("https://")) out.push("PLATERELAY_PUBLIC_ORIGIN must be https://host[:port] in lower case, without a path or a default port");
  return out;
}

const PROXY_GROUPS = new Set(["loopback", "linklocal", "uniquelocal"]);

/** PLATERELAY_TRUST_PROXY: a number of proxies, or addresses, subnets and group names separated by commas. Unset: a proxy on this machine. */
function trustedProxies(raw: string | undefined): AppConfig["trustedProxies"] {
  const value = raw?.trim();
  if (!value) return ["loopback"];
  if (/^\d+$/.test(value)) return Number(value);
  const list = value.split(",").map((x) => x.trim());
  for (const x of list) {
    const [address, bits, ...rest] = x.split("/");
    const longest = isIP(address) === 6 ? 128 : 32;
    if (PROXY_GROUPS.has(x) || (isIP(address) && !rest.length && (bits === undefined || (/^\d+$/.test(bits) && Number(bits) <= longest)))) continue;
    throw new ConfigError(`PLATERELAY_TRUST_PROXY must be a number of proxies, or addresses and subnets separated by commas (loopback, linklocal and uniquelocal are also understood); not ${JSON.stringify(x)}`);
  }
  return list;
}

function megabytes(env: NodeJS.ProcessEnv, key: string, fallback: number): number {
  const raw = env[key];
  if (!raw) return fallback * 1024 * 1024;
  const mb = Number(raw);
  if (!Number.isFinite(mb) || mb <= 0) throw new ConfigError(`${key} must be a positive number of megabytes, not ${JSON.stringify(raw)}`);
  return Math.floor(mb * 1024 * 1024);
}

function wholeNumber(env: NodeJS.ProcessEnv, key: string, fallback: number, max = Number.MAX_SAFE_INTEGER): number {
  const raw = env[key];
  if (!raw) return fallback;
  const n = Number(raw);
  if (!/^\d+$/.test(raw) || n < 1 || n > max) throw new ConfigError(`${key} must be a whole number of at least 1${max < Number.MAX_SAFE_INTEGER ? ` and at most ${max}` : ""}, not ${JSON.stringify(raw)}`);
  return n;
}

/**
 * PLATERELAY_STORAGE=oss (or s3) switches to the S3-compatible backend,
 * configured by PLATERELAY_S3_* variables. Anything else, or unset, is local disk.
 * Credentials only ever come from the environment.
 */
function storageConfig(env: NodeJS.ProcessEnv): AppConfig["storage"] {
  const kind = env.PLATERELAY_STORAGE ?? "local";
  if (kind === "local") return { kind: "local" };
  if (kind !== "oss" && kind !== "s3") throw new ConfigError(`PLATERELAY_STORAGE must be local, oss or s3, not ${kind}`);
  const need = (k: string) => {
    const v = env[k];
    if (!v) throw new ConfigError(`PLATERELAY_STORAGE=${kind} needs ${k}`);
    return v;
  };
  const endpoint = need("PLATERELAY_S3_ENDPOINT");
  if (!URL.canParse(endpoint)) throw new ConfigError(`PLATERELAY_S3_ENDPOINT must be an address such as https://oss-cn-beijing.aliyuncs.com, not ${JSON.stringify(endpoint)}`);
  return {
    kind: "s3",
    endpoint,
    publicEndpoint: env.PLATERELAY_S3_PUBLIC_ENDPOINT || null,
    /* Aliyun signs with the endpoint's first label, e.g. oss-cn-beijing */
    region: env.PLATERELAY_S3_REGION || new URL(endpoint).hostname.split(".")[0],
    bucket: need("PLATERELAY_S3_BUCKET"),
    accessKeyId: need("PLATERELAY_S3_ACCESS_KEY_ID"),
    secretAccessKey: need("PLATERELAY_S3_SECRET_ACCESS_KEY"),
    forcePathStyle: env.PLATERELAY_S3_PATH_STYLE === "1",
  };
}
