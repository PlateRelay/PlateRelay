import "reflect-metadata";
import { constants, generateKeyPairSync, type KeyObject, randomUUID, sign } from "node:crypto";
import { readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { get, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import type { Role } from "@platerelay/shared";
import { type OperationId, openapiDocument, operations, validateResponseBody } from "@platerelay/shared/contract/http";
import { strToU8, zipSync } from "fflate";
import request from "supertest";
import { WebSocket } from "ws";
import { type DaemonMessageType, needsAck } from "@platerelay/shared/contract/daemon";
import { AppModule } from "../src/app.module.js";
import { AuthService } from "../src/auth/auth.service.js";
import { SYSTEM } from "../src/common/ctx.js";
import { DB, type Db, openDb } from "../src/db/db.js";
import { configureApp } from "../src/main.js";

const FIX = join(__dirname, "../../../../packages/shared/test/fixtures/x2d-two-plates");
export const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d]);
export const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46]);
export const DEV_ENROLL_TOKEN = `pre_${"A".repeat(43)}`;

/**
 * The two-plate X2D fixture as a .gcode.3mf: real slicer metadata, stand-in G-code and PNG. `edit`
 * rewrites slice_info.config to make other versions (another print time, another model).
 */
export function x2dTwoPlates(edit?: (sliceInfo: string) => string): Buffer {
  const files: Record<string, Uint8Array> = {};
  for (const f of ["slice_info.config", "model_settings.config", "project_settings.config"]) files[`Metadata/${f}`] = readFileSync(join(FIX, f));
  if (edit) files["Metadata/slice_info.config"] = strToU8(edit(readFileSync(join(FIX, "slice_info.config"), "utf8")));
  for (const n of [1, 2]) {
    files[`Metadata/plate_${n}.gcode`] = strToU8("G28\n");
    files[`Metadata/plate_${n}.png`] = PNG;
    files[`Metadata/top_${n}.png`] = PNG;
    files[`Metadata/pick_${n}.png`] = PNG;
  }
  return Buffer.from(zipSync(files));
}

/** Plate 1 of the fixture prints for this long (slicer prediction). */
export const PLATE1_SECONDS = 16479;
export const x2dPlate1Plus = (minutes: number) => x2dTwoPlates((x) => x.replace(`key="prediction" value="${PLATE1_SECONDS}"`, `key="prediction" value="${PLATE1_SECONDS + minutes * 60}"`));

type Agent = ReturnType<typeof request.agent>;
type Req = ReturnType<Agent["get"]>;

const ROUTES = Object.entries(operations).map(([id, op]) => ({ id: id as OperationId, method: op.method, re: new RegExp(`^${op.path.replace(/\{\w+\}/g, "[^/]+")}$`), literal: !op.path.includes("{") }));

/** The operation a request is for, preferring a fixed path over one with parameters (/orders/mine over /orders/{orderId}). */
function operationFor(method: string, path: string): OperationId | undefined {
  const bare = path.split("?")[0];
  const hits = ROUTES.filter((r) => r.method === method && r.re.test(bare));
  return (hits.find((r) => r.literal) ?? hits[0])?.id;
}

/* Codes any operation may answer with, which the contract does not list one by one. */
const ALWAYS_POSSIBLE = new Set(["BAD_REQUEST", "MAINTENANCE", "INTERNAL"]);

/* The status each code goes with, from the code list's description in the contract ("CODE（409）" or "CODE（401；…422）"). */
const STATUS_OF_CODE: Map<string, number[]> = (() => {
  const doc = openapiDocument as { components: { schemas: { ProblemCode: { description: string } } } };
  const out = new Map<string, number[]>();
  for (const m of doc.components.schemas.ProblemCode.description.matchAll(/^- ([A-Z_]+)（([^）]*)）/gm)) out.set(m[1], [...m[2].matchAll(/\d{3}/g)].map((x) => Number(x[0])));
  return out;
})();

/** Every answer must be what the contract says the operation answers with, refusals included. */
export function checkAgainstContract(method: string, path: string, req: Req): Req {
  const id = operationFor(method, path);
  if (!id) throw new Error(`no operation in the contract for ${method} ${path}`);
  return req.expect((res) => {
    /* Shown when a test expected another status: what the panel said is the quickest clue. */
    if (res.status >= 400 && process.env.PLATERELAY_TEST_SHOW_PROBLEMS) console.error(`${method} ${path} -> ${res.status} ${JSON.stringify(res.body)}`);
    const type = String(res.headers["content-type"] ?? "");
    if (!/json/.test(type)) return;
    /* A refusal must be one the contract lists for this operation, at the status the contract gives that code. */
    if (res.status >= 400 && typeof res.body?.code === "string") {
      const code: string = res.body.code;
      const listed = (operations[id].errorCodes as readonly string[]).includes(code) || ALWAYS_POSSIBLE.has(code);
      if (!listed) throw new Error(`${id} refused with ${code}, which the contract does not list for it`);
      const want = STATUS_OF_CODE.get(code);
      if (want && !want.includes(res.status)) throw new Error(`${id} sent ${code} with status ${res.status}; the contract gives ${want.join(" or ")}`);
    }
    const r = validateResponseBody(id, res.status, type, res.body);
    if (!r.ok) throw new Error(`${id} answered ${res.status} with a body the contract does not allow: ${JSON.stringify(r.issues.slice(0, 5))}\n${JSON.stringify(res.body).slice(0, 600)}`);
  });
}

/** A signed-in browser. Writes get the Idempotency-Key every write needs; every answer is checked against the contract. */
export class Client {
  constructor(
    readonly agent: Agent,
    readonly id: string,
  ) {}
  get(path: string) {
    return checkAgainstContract("GET", path, this.agent.get(`/api/v1${path}`));
  }
  post(path: string, body?: object) {
    const r = this.agent.post(`/api/v1${path}`).set("Idempotency-Key", randomUUID());
    return checkAgainstContract("POST", path, body === undefined ? r : r.send(body));
  }
  put(path: string, body: object) {
    return checkAgainstContract("PUT", path, this.agent.put(`/api/v1${path}`).set("Idempotency-Key", randomUUID()).send(body));
  }
  patch(path: string, body: object) {
    return checkAgainstContract("PATCH", path, this.agent.patch(`/api/v1${path}`).set("Idempotency-Key", randomUUID()).send(body));
  }
  delete(path: string, body?: object) {
    const r = this.agent.delete(`/api/v1${path}`).set("Idempotency-Key", randomUUID());
    return checkAgainstContract("DELETE", path, body === undefined ? r : r.send(body));
  }
  /** A multipart upload: fields as text, then one file. */
  upload(path: string, fields: Record<string, string>, file: { field: string; data: Buffer | Uint8Array; name: string; contentType?: string }) {
    let r = this.agent.post(`/api/v1${path}`).set("Idempotency-Key", randomUUID());
    for (const [k, v] of Object.entries(fields)) r = r.field(k, v);
    r = r.attach(file.field, Buffer.from(file.data), { filename: file.name, contentType: file.contentType ?? "application/octet-stream" });
    return checkAgainstContract("POST", path, r);
  }
}

export interface TestApp {
  app: NestExpressApplication;
  db: Db;
  port: number;
  origin: string;
  /** A new account with the role, signed in. */
  as(role: Role, name?: string): Promise<Client>;
  close(): Promise<void>;
}

let n = 0;

export async function startApp(): Promise<TestApp> {
  const dataDir = await mkdtemp(join(tmpdir(), "platerelay-test-"));
  /* PLATERELAY_TEST_DATABASE_URL runs the suite against a real, empty PostgreSQL database instead of in-memory PGlite. */
  const handle = await openDb(process.env.PLATERELAY_TEST_DATABASE_URL || "memory");
  const config = { databaseUrl: null, dataDir, secret: Buffer.from("test-secret"), secureCookies: false, storage: { kind: "local" as const }, publicOrigin: "http://panel.test", trustedProxies: ["loopback"], daemonHeartbeatSeconds: 15, devEnrollToken: DEV_ENROLL_TOKEN, uploadLimits: { modelFileBytes: 200 * 1024 * 1024, imageBytes: 15 * 1024 * 1024 }, logLevel: "info" as const, port: 0, parse: { workers: 2, maxQueue: 16, timeoutMs: 15_000 } };
  const mod = await Test.createTestingModule({ imports: [AppModule.forRoot(config, handle)] }).compile();
  if (!process.env.PLATERELAY_TEST_LOG) mod.useLogger(false);
  const app = configureApp(mod.createNestApplication<NestExpressApplication>());
  await app.listen(0, "127.0.0.1");
  const port = (app.getHttpServer().address() as AddressInfo).port;
  const auth = app.get(AuthService);
  return {
    app,
    db: app.get(DB),
    port,
    origin: config.publicOrigin,
    async as(role, name) {
      const username = `${role.toLowerCase()}${++n}`;
      const user = await auth.createUser(SYSTEM, { username, displayName: name ?? username, password: "password1", role });
      const agent = request.agent(app.getHttpServer());
      await agent.post("/api/v1/auth/login").send({ username, password: "password1" }).expect(200);
      return new Client(agent, user.id);
    },
    async close() {
      await app.close();
      await rm(dataDir, { recursive: true, force: true });
    },
  };
}

/** Opens the live update stream of an account made by `as` and keeps what arrives. */
export async function listen(t: TestApp, c: Client) {
  const { username } = (await c.get("/me").expect(200)).body.user;
  const res = await request(t.app.getHttpServer()).post("/api/v1/auth/login").send({ username, password: "password1" }).expect(200);
  const cookie = (res.headers["set-cookie"] as unknown as string[]).map((x) => x.split(";")[0]).join("; ");
  const events: { event: string; data: Record<string, unknown> }[] = [];
  const stream = await new Promise<IncomingMessage>((ok, fail) => get({ host: "127.0.0.1", port: t.port, path: "/api/v1/stream", headers: { cookie }, agent: false }, ok).on("error", fail));
  let buffer = "";
  stream.setEncoding("utf8").on("data", (d: string) => {
    const parts = (buffer + d).split("\n\n");
    buffer = parts.pop()!;
    for (const p of parts) {
      const m = /event: (.+)\ndata: (.+)/.exec(p);
      if (m) events.push({ event: m[1], data: JSON.parse(m[2]) });
    }
  });
  await until("the stream to open", () => events.some((e) => e.event === "stream.opened"));
  return { events, of: (event: string) => events.filter((e) => e.event === event).map((e) => e.data), close: () => void stream.destroy() };
}

export const until = async (what: string, ok: () => unknown | Promise<unknown>, ms = 5000) => {
  const end = Date.now() + ms;
  for (;;) {
    const v = await ok();
    if (v) return v;
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 20));
  }
};

interface Frame {
  id: string;
  type: string;
  body: Record<string, unknown>;
}

/**
 * A daemon as the panel sees it: enrolls with its own key, signs the challenge, then says whatever
 * the test tells it to. It keeps what the panel sent so tests can look at the commands.
 */
export class FakeDaemon {
  readonly bootId = randomUUID();
  readonly received: Frame[] = [];
  daemonId = "";
  httpToken = "";
  closeCode: number | null = null;
  refuseAccessCodes = false;
  private seq = 0;
  private ws!: WebSocket;
  private readonly privateKey: KeyObject;
  readonly publicKey: string;

  constructor(private readonly t: TestApp) {
    const pair = generateKeyPairSync("rsa", { modulusLength: 2048 });
    this.privateKey = pair.privateKey;
    this.publicKey = pair.publicKey.export({ type: "spki", format: "der" }).toString("base64");
  }

  async enroll(name = "bench", token = DEV_ENROLL_TOKEN) {
    const res = await request(this.t.app.getHttpServer()).post("/daemon/v1/enroll").send({ token, publicKey: this.publicKey, name, platform: "test", daemonVersion: "0.0.0", protocolVersion: "1.0" }).expect(200);
    this.daemonId = res.body.daemonId;
    return this;
  }

  async connect(opts: { origin?: string; protocolVersion?: string } = {}) {
    this.closeCode = null;
    this.received.length = 0;
    this.ws = new WebSocket(`ws://127.0.0.1:${this.t.port}/daemon/v1/ws`);
    this.ws.on("close", (code) => (this.closeCode = code));
    this.ws.on("message", (data) => {
      const f = JSON.parse(String(data)) as Frame;
      this.received.push(f);
      if (needsAck(f.type as DaemonMessageType)) {
        /* An access code the test wants refused is answered the way a daemon that cannot store it would. */
        if (f.type === "printer.access_code" && this.refuseAccessCodes) this.raw("ack", { id: f.id, rejected: { reason: "STORE_FAILED", detail: "disk full" } });
        else this.raw("ack", { id: f.id });
      }
    });
    await new Promise((ok, fail) => this.ws.once("open", ok).once("error", fail));
    this.raw("hello", { daemonId: this.daemonId, protocolVersion: opts.protocolVersion ?? "1.0", daemonVersion: "0.0.0", platform: "test", bootId: this.bootId, adapters: [{ brand: "sim", version: "0", models: [{ modelId: "N6", modelName: "X2D", bedTypes: ["Textured PEI Plate", "Cool Plate"] }] }] });
    const challenge = (await until("challenge", () => this.received.find((f) => f.type === "challenge") ?? this.closeCode)) as Frame | number;
    if (typeof challenge === "number") return this;
    const signature = sign("sha256", Buffer.from(`platerelay-daemon-auth/v1\n${this.daemonId}\n${challenge.body.nonce}\n${opts.origin ?? this.t.origin}`), { key: this.privateKey, padding: constants.RSA_PKCS1_PSS_PADDING, saltLength: 32 }).toString("base64");
    this.raw("auth", { signature });
    const welcome = (await until("welcome", () => this.received.find((f) => f.type === "welcome") ?? this.closeCode)) as Frame | number;
    if (typeof welcome !== "number") this.httpToken = String(welcome.body.httpToken);
    return this;
  }

  private raw(type: string, body: object, id: string = randomUUID()) {
    this.ws.send(JSON.stringify({ id, type, ts: new Date().toISOString(), body }));
    return id;
  }

  /** Sends a message that wants an acknowledgement and waits for it, so the panel has applied it when this returns. */
  private async acked(type: string, body: object) {
    const id = this.raw(type, body);
    await until(`ack of ${type}`, () => this.received.some((f) => f.type === "ack" && f.body.id === id));
  }

  /** A full status report. Reports are not acknowledged, so this waits for a pong sent after it instead. */
  async snapshot(printerId: string, s: Record<string, unknown>) {
    this.raw("printer.snapshot", { printerId, bootId: this.bootId, seq: ++this.seq, connected: true, runSeq: 0, ...s });
    const before = this.received.filter((f) => f.type === "pong").length;
    this.raw("ping", {});
    await until("pong", () => this.received.filter((f) => f.type === "pong").length > before);
  }

  event(printerId: string, kind: string, extra: { jobRef?: string; data?: object } = {}) {
    return this.acked("printer.event", { printerId, bootId: this.bootId, seq: ++this.seq, kind, ...(extra.jobRef ? { jobRef: extra.jobRef } : {}), data: extra.data ?? {} });
  }

  discovery(printers: { serial: string; modelId: string; supported: boolean }[]) {
    return this.acked("discovery.report", { printers: printers.map((p) => ({ brand: "sim", host: "127.0.0.1:7199", lastSeenAt: new Date().toISOString(), ...p })) });
  }

  result(commandId: string, status: string, extra: { code?: string; message?: string; data?: object } = {}) {
    return this.acked("command.result", { commandId, status, ...extra });
  }

  commands(kind?: string) {
    return this.received.filter((f) => f.type === "command" && (!kind || f.body.kind === kind)).map((f) => f.body as { commandId: string; printerId: string; kind: string; params: Record<string, unknown> });
  }

  /** The nth command of a kind the panel sent (from 0), waiting for it if it is not there yet. */
  async command(kind: string, nth = 0) {
    return (await until(`${kind} command #${nth}`, () => this.commands(kind)[nth])) as ReturnType<FakeDaemon["commands"]>[number];
  }

  async close() {
    if (this.ws.readyState === this.ws.CLOSED) return;
    this.ws.close();
    await until("socket closed", () => this.closeCode !== null);
  }
}

/** An idle simulated dual-nozzle printer with two loaded trays that match the fixture's plate 1 closely enough to print it. */
export const IDLE = {
  state: "IDLE",
  modelId: "N6",
  modelName: "X2D",
  nozzles: [
    { extruder: 1, diameterMm: 0.4, flow: "STANDARD" },
    { extruder: 2, diameterMm: 0.4, flow: "STANDARD" },
  ],
};
