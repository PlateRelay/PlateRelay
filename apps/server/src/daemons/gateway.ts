import { randomBytes, randomUUID } from "node:crypto";
import type { IncomingMessage, Server } from "node:http";
import type { Duplex } from "node:stream";
import { Inject, Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import { type AssignedPrinter, type DaemonMessage, type DaemonMessageBodies, daemonProtocolVersion, needsAck, parseDaemonMessage } from "@platerelay/shared/contract/daemon";
import { and, eq, inArray, isNull, lt, ne } from "drizzle-orm";
import { PinoLogger } from "nestjs-pino";
import { type WebSocket, WebSocketServer } from "ws";
import { newToken } from "../auth/tokens.js";
import { APP_CONFIG, type AppConfig } from "../config/config.js";
import { type Uow, Work } from "../core/uow.js";
import { DB, type Db } from "../db/db.js";
import { daemonCommands, daemonInbox, panelState, printerLive, printers, printJobs } from "../db/schema.js";
import { Problem, printerUnreachable } from "../common/problem.js";
import { FactsService } from "../printers/facts.service.js";
import { SettingsService } from "../settings/settings.service.js";
import { type DaemonRow, DaemonsService } from "./daemons.service.js";
import { type DaemonLink, DaemonHub } from "./hub.js";

export const DAEMON_WS_PATH = "/daemon/v1/ws";
/** From the socket opening to a verified signature. The daemon gives up after the same time. */
const HANDSHAKE_MS = 60_000;
const HTTP_TOKEN_MS = 30 * 24 * 3600 * 1000;
const SWEEP_MS = 5000;

/**
 * The client's address, by the same rule as for ordinary requests: from the socket back through
 * X-Forwarded-For, the first address that is not a trusted proxy.
 */
export function peerIp(req: Pick<IncomingMessage, "headers" | "socket">, trusted: (address: string, hop: number) => boolean): string | null {
  const forwarded = String(req.headers["x-forwarded-for"] ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  const hops = [req.socket.remoteAddress ?? "", ...forwarded.reverse()];
  return (hops.find((a, i) => !trusted(a, i)) ?? hops[hops.length - 1]) || null;
}

interface Conn extends DaemonLink {
  ws: WebSocket;
  lastHeard: number;
  httpToken: string;
  /** When the panel's last ping went out, to time the pong. */
  pingSentAt: number | null;
  /** Messages waiting for the daemon's acknowledgement, by message id. */
  awaiting: Map<string, { resolve: (rejected: { reason: string; detail: string } | null) => void }>;
}

const ACCESS_CODE_WAIT_MS = 15_000;
const GENERATION_KEY = "recovery_generation";

/**
 * The control channel: one WebSocket per daemon, JSON text frames. A daemon says who it is, signs
 * the panel's challenge, and from then on reports its printers and takes commands. Reports that
 * matter are numbered by the daemon, acknowledged here, and applied once even if they arrive twice.
 */
@Injectable()
export class DaemonGateway implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly log = new Logger("DaemonGateway");
  private readonly wss = new WebSocketServer({ noServer: true, maxPayload: 4 * 1024 * 1024 });
  private readonly conns = new Set<Conn>();
  private readonly httpTokens = new Map<string, string>();
  /** Why each daemon was last refused, until it connects. */
  private readonly refusals = new Map<string, string>();
  private sweep: NodeJS.Timeout | null = null;
  private generation: string | null = null;
  private server: Server | null = null;
  private readonly onUpgrade = (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    if (new URL(req.url ?? "/", "http://x").pathname !== DAEMON_WS_PATH) return;
    this.wss.handleUpgrade(req, socket, head, (ws) => this.accept(ws, req));
  };

  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly host: HttpAdapterHost,
    private readonly hub: DaemonHub,
    private readonly daemons: DaemonsService,
    private readonly facts: FactsService,
    private readonly settings: SettingsService,
    private readonly logger: PinoLogger,
    work: Work,
  ) {
    work.afterCommit((u) => this.afterCommit(u));
    settings.onChange((section) => {
      if (section === "devices") void this.broadcastConfig();
    });
  }

  async onApplicationBootstrap() {
    this.generation = await this.recoveryGeneration();
    /* No daemon is connected when the panel starts, so nothing stored about reachability holds. */
    await this.facts.allUnreachable();
    this.server = this.host.httpAdapter.getHttpServer() as Server;
    this.server.on("upgrade", this.onUpgrade);
    this.sweep = setInterval(() => void this.logged(() => this.tick()).catch((e: unknown) => this.log.error({ err: e }, "checking the daemon connections failed")), SWEEP_MS);
    this.sweep.unref();
  }

  onModuleDestroy() {
    if (this.sweep) clearInterval(this.sweep);
    this.server?.off("upgrade", this.onUpgrade);
    for (const c of this.conns) c.ws.terminate();
    this.wss.close();
  }

  /**
   * The recovery generation: an id the panel keeps for good, and replaces only when its database is
   * restored from a backup. Daemons refuse commands of another generation and drop transfers that
   * belong to the old one, so a restored panel cannot make a printer start something twice.
   */
  private async recoveryGeneration(): Promise<string> {
    await this.db.insert(panelState).values({ key: GENERATION_KEY, value: randomUUID() }).onConflictDoNothing();
    const [row] = await this.db.select().from(panelState).where(eq(panelState.key, GENERATION_KEY));
    return row.value;
  }

  /**
   * Hands a printer's access code to its daemon over the authenticated connection and waits until the
   * daemon has stored it. The code is never written anywhere on the panel's side.
   */
  async relayAccessCode(daemonId: string, printerId: string, accessCode: string): Promise<void> {
    const link = this.hub.get(daemonId) as Conn | undefined;
    if (!link) throw printerUnreachable();
    const id = randomUUID();
    const rejected = await new Promise<{ reason: string; detail: string } | null | "timeout">((resolve) => {
      const timer = setTimeout(() => {
        link.awaiting.delete(id);
        resolve("timeout");
      }, ACCESS_CODE_WAIT_MS);
      link.awaiting.set(id, {
        resolve: (r) => {
          clearTimeout(timer);
          resolve(r);
        },
      });
      if (!link.send("printer.access_code", { printerId, accessCode } satisfies DaemonMessageBodies["printer.access_code"], id)) {
        link.awaiting.delete(id);
        clearTimeout(timer);
        resolve("timeout");
      }
    });
    if (rejected === "timeout") throw new Problem(409, "PRINTER_UNREACHABLE", "the daemon did not confirm it stored the access code");
    if (rejected) throw new Problem(409, "PRINTER_UNREACHABLE", `the daemon could not store the access code: ${rejected.reason} ${rejected.detail}`);
  }

  /** The daemon a bearer token of the file and photo endpoints belongs to; the token dies with its connection. */
  daemonForToken(token: string): string | undefined {
    return this.httpTokens.get(token);
  }

  /** Runs work that no HTTP request started under an id of its own, so its log lines can be found together. */
  private logged<T>(fn: () => Promise<T>): Promise<T> {
    return this.logger.runInContext(fn, { bindings: { requestId: randomUUID() } });
  }

  /* ───────── handshake ───────── */

  private accept(ws: WebSocket, req: IncomingMessage) {
    const nonce = randomBytes(32).toString("base64url");
    let stage: "hello" | "auth" | "open" = "hello";
    let daemon: DaemonRow | undefined;
    let hello: Extract<DaemonMessage, { type: "hello" }>["body"] | undefined;
    let conn: Conn | undefined;
    /* Messages of one connection are handled one after another, in the order they came. */
    let chain: Promise<void> = Promise.resolve();
    const raw = (type: string, body: unknown, id: string = randomUUID()) => {
      if (ws.readyState !== ws.OPEN) return false;
      ws.send(JSON.stringify({ id, type, ts: new Date().toISOString(), body }));
      return true;
    };
    /* A refused daemon keeps trying: only a new reason is worth another line. */
    const refuse = (code: number, reason: string) => {
      if (daemon && this.refusals.get(daemon.id) !== reason) {
        this.refusals.set(daemon.id, reason);
        this.log.warn({ daemonId: daemon.id, reason }, "daemon refused");
      }
      ws.close(code, reason);
    };
    const timer = setTimeout(() => stage !== "open" && ws.close(1008, "handshake timed out"), HANDSHAKE_MS);

    ws.on("message", (data, isBinary) => {
      if (isBinary) return;
      chain = chain
        .then(() => this.logged(async () => {
          let frame: unknown;
          try {
            frame = JSON.parse(String(data));
          } catch {
            return;
          }
          const parsed = parseDaemonMessage(frame);
          if (!parsed.ok) {
            /* A message the panel cannot use is acknowledged and dropped, so it does not block what comes after it. */
            if (parsed.reason !== "invalid_envelope") {
              if (parsed.reason === "invalid_body") this.log.warn({ daemonId: daemon?.id, type: parsed.type, issues: parsed.issues.slice(0, 5) }, "daemon sent a message that does not match the contract");
              if (stage === "open") raw("ack", { id: parsed.id });
            }
            return;
          }
          const m = parsed.message;
          if (stage === "hello") {
            if (m.type !== "hello") return ws.close(4401, "expected hello");
            hello = m.body;
            daemon = await this.daemons.get(m.body.daemonId).catch(() => undefined);
            if (daemon?.deletedAt) return refuse(4403, "deleted");
            if (daemon && !daemon.publicKey) return refuse(4403, "key replaced");
            stage = "auth";
            raw("challenge", { nonce, serverTime: new Date().toISOString() });
          } else if (stage === "auth") {
            if (m.type !== "auth" || !daemon || !this.daemons.verifySignature(daemon, nonce, m.body.signature, this.origins(req))) return refuse(4401, "bad signature");
            /* Checked only once the daemon has proved who it is, since the version it reports is recorded. Its printers just stay offline. */
            if (hello!.protocolVersion.split(".")[0] !== daemonProtocolVersion.split(".")[0]) {
              await this.daemons.refused(daemon.id, hello!);
              raw("upgrade_required", { minProtocolVersion: daemonProtocolVersion, upgradeCommand: "" });
              return refuse(4426, "protocol version not supported");
            }
            stage = "open";
            clearTimeout(timer);
            conn = await this.open(ws, daemon, hello!, raw, peerIp(req, this.host.httpAdapter.getInstance().get("trust proxy fn")));
          } else await this.handle(conn!, m);
        }))
        .catch((e: unknown) => this.log.error({ err: e, daemonId: daemon?.id }, "handling a daemon message failed"));
    });
    ws.on("close", () => {
      clearTimeout(timer);
      if (conn) void chain.then(() => this.closed(conn!));
    });
    ws.on("error", () => ws.terminate());
  }

  /* The origin the daemon signed. In development the daemon may reach the panel under another name than the configured one (127.0.0.1 instead of localhost). */
  private origins(req: IncomingMessage): string[] {
    const out = [this.config.publicOrigin];
    if (process.env.NODE_ENV !== "production" && req.headers.host) out.push(`http://${req.headers.host}`, `https://${req.headers.host}`, `ws://${req.headers.host}`, `wss://${req.headers.host}`);
    return out;
  }

  private async open(ws: WebSocket, d: DaemonRow, hello: DaemonMessageBodies["hello"], raw: (type: string, body: unknown, id?: string) => boolean, ip: string | null): Promise<Conn> {
    const conn: Conn = {
      daemonId: d.id,
      sessionId: randomUUID(),
      ip,
      ws,
      lastHeard: Date.now(),
      httpToken: newToken(),
      pingSentAt: null,
      latencyMs: null,
      hostStats: null,
      discovered: [],
      awaiting: new Map(),
      send: raw,
      close: (code, reason) => ws.close(code, reason),
    };
    /* The newer connection of a daemon wins. */
    const old = this.hub.attach(conn);
    old?.close(4409, "replaced by a newer connection");
    this.conns.add(conn);
    this.httpTokens.set(conn.httpToken, d.id);
    await this.daemons.seen(d.id, hello);
    conn.send("welcome", {
      sessionId: conn.sessionId,
      protocolVersion: daemonProtocolVersion,
      recoveryGeneration: this.generation!,
      serverTime: new Date().toISOString(),
      heartbeatSeconds: this.config.daemonHeartbeatSeconds,
      httpToken: conn.httpToken,
      httpTokenExpiresAt: new Date(Date.now() + HTTP_TOKEN_MS).toISOString(),
      printers: await this.assigned(d.id),
      config: await this.daemonConfig(),
    } satisfies DaemonMessageBodies["welcome"]);
    this.refusals.delete(d.id);
    this.log.log({ daemonId: d.id, name: d.name, ip, daemonVersion: hello.daemonVersion }, "daemon connected");
    await this.deliver(d.id, true);
    return conn;
  }

  /** Settings a daemon works with; sent again whenever the devices section of the settings changes. */
  async daemonConfig(): Promise<DaemonMessageBodies["config.update"]> {
    const d = await this.settings.get("devices");
    return {
      snapshot: { watchedSeconds: d.watchedSnapshotSeconds, unwatchedSeconds: d.unwatchedSnapshotMinutes * 60, staggerSeconds: 1, uploadKbps: Math.round(d.snapshotUploadMbps * 1000) },
      transferIdleTimeoutSeconds: d.transferIdleTimeoutSeconds,
    };
  }

  /** Tells every connected daemon the current settings. */
  async broadcastConfig() {
    const config = await this.daemonConfig();
    for (const link of this.hub.all()) link.send("config.update", config);
  }

  private async closed(conn: Conn) {
    for (const w of conn.awaiting.values()) w.resolve({ reason: "DISCONNECTED", detail: "the daemon disconnected before confirming" });
    conn.awaiting.clear();
    this.conns.delete(conn);
    this.httpTokens.delete(conn.httpToken);
    /* Replaced by a newer connection: the daemon is still there. */
    if (!this.hub.detach(conn)) return;
    this.log.warn({ daemonId: conn.daemonId }, "daemon disconnected");
    await this.facts.daemonLost(conn.daemonId);
  }

  /** The printers a daemon looks after, with what it needs to tell the panel's jobs from anything else on the machine. */
  private async assigned(daemonId: string) {
    const rows = await this.db
      .select({ p: printers, runSeq: printerLive.runSeq })
      .from(printers)
      .leftJoin(printerLive, eq(printerLive.printerId, printers.id))
      .where(and(eq(printers.daemonId, daemonId), isNull(printers.disabledAt)));
    const active = rows.length
      ? await this.db
          .select({ id: printJobs.id, printerId: printJobs.printerId })
          .from(printJobs)
          .where(
            and(
              inArray(
                printJobs.printerId,
                rows.map((r) => r.p.id),
              ),
              ne(printJobs.phase, "ENDED"),
            ),
          )
      : [];
    return rows.map(
      ({ p, runSeq }): AssignedPrinter => ({
        printerId: p.id,
        brand: p.brand,
        serial: p.serial,
        host: p.host,
        currentJobRef: active.find((j) => j.printerId === p.id)?.id ?? null,
        cleanupJobRefs: [],
        ...(runSeq ? { knownRunSeq: runSeq } : {}),
      }),
    );
  }

  /* ───────── messages ───────── */

  private async handle(conn: Conn, m: DaemonMessage) {
    conn.lastHeard = Date.now();
    switch (m.type) {
      case "ping":
        conn.send("pong", {});
        return;
      case "pong":
        if (conn.pingSentAt !== null) conn.latencyMs = Date.now() - conn.pingSentAt;
        conn.pingSentAt = null;
        return;
      case "ack": {
        const w = conn.awaiting.get(m.body.id);
        if (w) {
          conn.awaiting.delete(m.body.id);
          w.resolve(m.body.rejected ?? null);
        }
        return;
      }
      case "host.stats":
        conn.hostStats = { ...m.body, reportedAt: new Date().toISOString() };
        return;
      case "printer.snapshot":
        await this.facts.snapshot(conn.daemonId, m.body);
        return;
      case "printer.event":
      case "command.result":
      case "discovery.report": {
        /* Sent again after a reconnect until acknowledged: applied the first time only. */
        const [seen] = await this.db.select({ id: daemonInbox.messageId }).from(daemonInbox).where(eq(daemonInbox.messageId, m.id));
        if (!seen) {
          if (m.type === "printer.event") await this.facts.event(conn.daemonId, m.body);
          else if (m.type === "command.result") await this.facts.commandResult(conn.daemonId, m.body);
          else await this.discovery(conn, m.body);
          await this.db.insert(daemonInbox).values({ messageId: m.id, daemonId: conn.daemonId }).onConflictDoNothing();
        }
        if (needsAck(m.type)) conn.send("ack", { id: m.id });
        return;
      }
      default:
        return;
    }
  }

  /**
   * What the daemon found on its network. Kept in memory for the "add printer" list. A printer of
   * this daemon found under a new address is followed there: printers are known by serial number,
   * and DHCP moves them around.
   */
  private async discovery(conn: Conn, body: DaemonMessageBodies["discovery.report"]) {
    conn.discovered = body.printers;
    const mine = await this.db
      .select({ id: printers.id, brand: printers.brand, serial: printers.serial, host: printers.host })
      .from(printers)
      .where(and(eq(printers.daemonId, conn.daemonId), isNull(printers.disabledAt)));
    let moved = false;
    for (const f of body.printers) {
      const p = mine.find((x) => x.brand === f.brand && x.serial === f.serial);
      if (!p || p.host === f.host) continue;
      await this.db.update(printers).set({ host: f.host }).where(eq(printers.id, p.id));
      this.log.log({ printerId: p.id, from: p.host, to: f.host }, "printer has a new address");
      moved = true;
    }
    if (moved) conn.send("printers.assign", { printers: await this.assigned(conn.daemonId) });
  }

  /* ───────── sending ───────── */

  private async afterCommit(u: Uow) {
    for (const daemonId of u.assignments) this.hub.get(daemonId)?.send("printers.assign", { printers: await this.assigned(daemonId) });
    if (!u.commands.size) return;
    const rows = await this.db
      .select({ daemonId: daemonCommands.daemonId })
      .from(daemonCommands)
      .where(and(inArray(daemonCommands.id, [...u.commands]), eq(daemonCommands.status, "QUEUED")));
    for (const daemonId of new Set(rows.map((r) => r.daemonId))) await this.deliver(daemonId);
  }

  /**
   * Sends a daemon its waiting commands, oldest first. After a reconnect that includes the ones
   * sent before and never answered: the same command id again is a redelivery, which the daemon
   * carries out at most once.
   */
  private async deliver(daemonId: string, redeliver = false) {
    const link = this.hub.get(daemonId);
    if (!link) return;
    const rows = await this.db
      .select()
      .from(daemonCommands)
      .where(and(eq(daemonCommands.daemonId, daemonId), inArray(daemonCommands.status, redeliver ? ["QUEUED", "SENT"] : ["QUEUED"])))
      .orderBy(daemonCommands.id);
    for (const c of rows) {
      const command = { commandId: c.id, printerId: c.printerId, kind: c.kind, recoveryGeneration: this.generation!, expiresAt: c.expiresAt.toISOString(), params: c.payload } as DaemonMessageBodies["command"];
      if (!link.send("command", command, c.id)) return;
      if (c.status === "QUEUED") await this.db.update(daemonCommands).set({ status: "SENT" }).where(and(eq(daemonCommands.id, c.id), eq(daemonCommands.status, "QUEUED")));
    }
  }

  /* ───────── housekeeping ───────── */

  private async tick() {
    const silentFor = this.config.daemonHeartbeatSeconds * 3 * 1000;
    for (const c of this.conns) {
      /* Three heartbeats missed: the daemon is gone, whatever the socket says. */
      if (Date.now() - c.lastHeard > silentFor) c.ws.terminate();
      else if (c.pingSentAt === null || Date.now() - c.pingSentAt > silentFor) {
        /* Times the round trip shown on the daemon list. */
        c.pingSentAt = Date.now();
        c.send("ping", {});
      }
    }
    /* A command that could never be handed over (its daemon went away first) is over once its time is up; the daemon answers for the ones it did receive. */
    const stale = await this.db
      .select({ id: daemonCommands.id, daemonId: daemonCommands.daemonId })
      .from(daemonCommands)
      .where(and(eq(daemonCommands.status, "QUEUED"), lt(daemonCommands.expiresAt, new Date())));
    for (const c of stale) await this.facts.commandResult(c.daemonId, { commandId: c.id, status: "EXPIRED", code: "EXPIRED", message: "never delivered" });
  }
}
