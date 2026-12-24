import { randomUUID } from "node:crypto";
import { Inject, Injectable, Logger, type OnModuleDestroy } from "@nestjs/common";
import { eq, inArray } from "drizzle-orm";
import type { Response } from "express";
import { can, type Ctx, userIdOf } from "../common/ctx.js";
import { type Uow, Work } from "../core/uow.js";
import { DB, type Db } from "../db/db.js";
import { daemonCommands, orders, printers, printJobs } from "../db/schema.js";
import { OrderViews } from "../orders/views.js";
import { PrinterViews } from "../printers/views.js";

interface Client {
  streamId: string;
  ctx: Ctx;
  res: Response;
}

const PRESENCE_MS = 45_000;
const PUSH_GAP_MS = 1000;
const KEEPALIVE_MS = 25_000;

/** Everything about a listener that decides what a view shows it, apart from which orders are its own. */
const audienceOf = (ctx: Ctx) => [...ctx.actor.permissions].sort().join(" ");

/**
 * Pushes changes to browsers over Server-Sent Events. After every committed change the resources
 * it touched are sent again in full, cut to what each listener may see, so the front end only ever
 * replaces what it has. Queue and to-do changes are just a hint to fetch the list again.
 *
 * Whoever made the change does not wait for this. Changed orders and printers are collected and sent
 * in rounds, one at a time and at least a second apart, so many reports in a row cost one round; the
 * first change after a quiet spell goes out at once. Within a round a view is made once for all
 * listeners who would see the same.
 */
@Injectable()
export class RealtimeService implements OnModuleDestroy {
  private readonly clients = new Map<string, Client>();
  private lastId = 0;
  private readonly log = new Logger("Realtime");
  /** Changed since the last round. */
  private pendingOrders = new Set<string>();
  private pendingPrinters = new Set<string>();
  private roundTimer: NodeJS.Timeout | null = null;
  private inRound = false;
  private lastRoundAt = 0;
  private stopped = false;
  private readonly keepalive: NodeJS.Timeout;
  /** Who has a printer's detail page open: printer → stream → when it last said so. Memory only. */
  private readonly presence = new Map<string, Map<string, number>>();

  constructor(
    @Inject(DB) private readonly db: Db,
    work: Work,
    private readonly orderViews: OrderViews,
    private readonly printerViews: PrinterViews,
  ) {
    work.afterCommit((u) => void this.changed(u));
    this.keepalive = setInterval(() => {
      for (const c of this.clients.values()) c.res.write(": keepalive\n\n");
      this.expirePresence();
    }, KEEPALIVE_MS);
    this.keepalive.unref();
  }

  onModuleDestroy() {
    clearInterval(this.keepalive);
    this.stopped = true;
    if (this.roundTimer) clearTimeout(this.roundTimer);
    for (const c of this.clients.values()) c.res.end();
    this.clients.clear();
  }

  /** Opens a stream. A browser that reconnects is told to fetch everything again: what it missed is not replayed. */
  open(ctx: Ctx, res: Response, lastEventId: string | undefined) {
    const client: Client = { streamId: randomUUID(), ctx, res };
    res.status(200).set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" });
    res.flushHeaders();
    this.clients.set(client.streamId, client);
    res.on("close", () => {
      this.clients.delete(client.streamId);
      for (const [printerId, viewers] of this.presence) if (viewers.delete(client.streamId)) void this.pushPresence(printerId);
    });
    this.send(client, "stream.opened", { streamId: client.streamId });
    if (lastEventId !== undefined && lastEventId !== String(this.lastId)) this.send(client, "resync", {});
  }

  /** Ends every stream of a user, so the browser reconnects with the account's new role or finds it disabled. */
  dropUser(userId: string) {
    for (const c of this.clients.values()) if (userIdOf(c.ctx) === userId) c.res.end();
  }

  private send(c: Client, event: string, data: unknown) {
    this.sendJson(c, event, JSON.stringify(data));
  }

  private sendJson(c: Client, event: string, json: string) {
    /* The stream may have ended while the view was being made. */
    if (!c.res.writableEnded) c.res.write(`id: ${++this.lastId}\nevent: ${event}\ndata: ${json}\n\n`);
  }

  private async changed(u: Uow) {
    if (!this.clients.size) return;
    for (const id of u.orders) this.pendingOrders.add(id);
    for (const id of u.printers) this.pendingPrinters.add(id);
    this.scheduleRound();
    for (const c of this.clients.values()) {
      if (u.queue && c.ctx.actor.type === "USER") this.send(c, "queue.changed", {});
      if (u.todo && (can(c.ctx, "order:review") || can(c.ctx, "printer:operate"))) this.send(c, "todo.changed", {});
    }
    if (!u.commands.size) return;
    try {
      const rows = await this.db.select().from(daemonCommands).where(inArray(daemonCommands.id, [...u.commands]));
      for (const c of this.clients.values()) {
        if (!can(c.ctx, "printer:operate")) continue;
        for (const r of rows) this.send(c, "command.updated", { commandId: r.id, printerId: r.printerId, kind: r.kind, status: r.status, code: (r.result as { code?: string } | null)?.code ?? null });
      }
    } catch (e) {
      this.failed(e);
    }
  }

  private failed(e: unknown) {
    if (!this.stopped) this.log.error(e instanceof Error ? (e.stack ?? e.message) : String(e));
  }

  private scheduleRound() {
    if (this.stopped || this.roundTimer || this.inRound || !(this.pendingOrders.size || this.pendingPrinters.size)) return;
    this.roundTimer = setTimeout(() => void this.round(), Math.max(0, this.lastRoundAt + PUSH_GAP_MS - Date.now()));
    this.roundTimer.unref();
  }

  private async round() {
    this.roundTimer = null;
    this.inRound = true;
    const orderIds = [...this.pendingOrders];
    const printerIds = [...this.pendingPrinters];
    this.pendingOrders = new Set();
    this.pendingPrinters = new Set();
    try {
      if (orderIds.length) await this.pushOrders(orderIds);
      if (printerIds.length) await this.pushPrinters(printerIds);
    } catch (e) {
      this.failed(e);
    }
    this.inRound = false;
    this.lastRoundAt = Date.now();
    this.scheduleRound();
  }

  /** Listeners grouped by what they would be shown: the same permissions, and those with something of their own among the changes each by themselves. */
  private groups(owners: ReadonlySet<string | null>): Client[][] {
    const out = new Map<string, Client[]>();
    for (const c of this.clients.values()) {
      const me = userIdOf(c.ctx);
      const key = `${audienceOf(c.ctx)}\n${me && owners.has(me) ? me : ""}`;
      out.set(key, [...(out.get(key) ?? []), c]);
    }
    return [...out.values()];
  }

  private async pushOrders(ids: string[]) {
    const rows = await this.db.select().from(orders).where(inArray(orders.id, ids));
    for (const group of this.groups(new Set(rows.map((o) => o.ownerId)))) {
      const { ctx } = group[0];
      for (const o of rows) {
        if (o.ownerId !== userIdOf(ctx) && !can(ctx, "order:view:any")) continue;
        const json = JSON.stringify(await this.orderViews.detail(ctx, o));
        for (const c of group) this.sendJson(c, "order.updated", json);
      }
    }
  }

  private async pushPrinters(ids: string[]) {
    const found = await this.db
      .select({ p: printers, ownerId: orders.ownerId })
      .from(printers)
      .leftJoin(printJobs, eq(printJobs.id, printers.currentJobId))
      .leftJoin(orders, eq(orders.id, printJobs.orderId))
      .where(inArray(printers.id, ids));
    for (const group of this.groups(new Set(found.map((x) => x.ownerId)))) {
      const { ctx } = group[0];
      const operator = can(ctx, "printer:operate");
      if (!operator && !can(ctx, "overview:view")) continue;
      const rows = found.map((x) => x.p).filter((p) => operator || !p.disabledAt);
      const views = operator ? await this.printerViews.details(ctx, rows) : await this.printerViews.cards(ctx, rows);
      for (const v of views) {
        const json = JSON.stringify(v);
        for (const c of group) this.sendJson(c, "printer.updated", json);
      }
    }
  }

  /* ───────── who is looking at a printer ───────── */

  async setPresence(ctx: Ctx, printerId: string, streamId: string, present: boolean) {
    const c = this.clients.get(streamId);
    if (!c || userIdOf(c.ctx) !== userIdOf(ctx)) return;
    const viewers = this.presence.get(printerId) ?? new Map<string, number>();
    const had = viewers.has(streamId);
    if (present) viewers.set(streamId, Date.now());
    else viewers.delete(streamId);
    this.presence.set(printerId, viewers);
    if (had !== present) await this.pushPresence(printerId);
  }

  private expirePresence() {
    const cutoff = Date.now() - PRESENCE_MS;
    for (const [printerId, viewers] of this.presence) {
      let changed = false;
      for (const [streamId, at] of viewers) if (at < cutoff) changed = viewers.delete(streamId) || changed;
      if (changed) void this.pushPresence(printerId);
    }
  }

  private async pushPresence(printerId: string) {
    const viewers = [...(this.presence.get(printerId)?.keys() ?? [])].map((id) => this.clients.get(id)).filter((c): c is Client => !!c);
    const data = { printerId, viewers: viewers.map((c) => ({ streamId: c.streamId, id: userIdOf(c.ctx), name: c.ctx.actor.type === "USER" ? c.ctx.actor.displayName : "", avatarUrl: null })) };
    for (const c of viewers) this.send(c, "printer.presence", data);
  }

  /** Tells the people looking at a printer who just pressed what. */
  async commandSent(ctx: Ctx, printerId: string, commandId: string, kind: string) {
    const [p] = await this.db.select({ id: printers.id }).from(printers).where(eq(printers.id, printerId));
    if (!p || ctx.actor.type !== "USER") return;
    const data = { printerId, commandId, kind, actor: { id: ctx.actor.id, name: ctx.actor.displayName, avatarUrl: null }, at: new Date().toISOString() };
    for (const id of this.presence.get(printerId)?.keys() ?? []) {
      const c = this.clients.get(id);
      if (c) this.send(c, "command.sent", data);
    }
  }
}
