import { Inject, Injectable } from "@nestjs/common";
import { and, asc, eq, inArray, isNotNull, isNull, ne } from "drizzle-orm";
import { DB, type Db, type Tx } from "../db/db.js";
import { orders, orderVersions, printers, printJobs } from "../db/schema.js";

export interface WaitRange {
  minSeconds: number;
  maxSeconds: number;
}

interface Machine {
  modelId: string;
  freeAt: number;
}

/* Only a rough range is ever promised: the upper end leaves room for everything not modelled. */
const SPREAD = 1.5;

/**
 * Rough waiting times from a simulation of the current queue. Approved orders are the only certain
 * work; each goes to the compatible printer that frees up first, after what that printer is printing
 * now. Printers that are offline or faulted do not count. Reviews, clearing beds, changing filament and reordering are not predicted, and printers of
 * another model never share the load. With no usable printer for the model the answer is "cannot say".
 */
@Injectable()
export class WaitEstimator {
  constructor(@Inject(DB) private readonly db: Db) {}

  private async machines(tx: Tx): Promise<Machine[]> {
    const rows = await tx
      .select({ id: printers.id, modelId: printers.modelId })
      .from(printers)
      /* Offline or faulted printers are left out: nobody can say when they will take work again. */
      .where(and(eq(printers.openToApplicants, true), isNull(printers.disabledAt), isNull(printers.maintenanceSince), isNotNull(printers.modelId), ne(printers.state, "ATTENTION")));
    if (!rows.length) return [];
    const running = await tx
      .select({ printerId: printJobs.printerId, lastProgress: printJobs.lastProgress })
      .from(printJobs)
      .where(and(inArray(printJobs.printerId, rows.map((r) => r.id)), ne(printJobs.phase, "ENDED")));
    return rows.map((r) => {
      const lp = running.find((j) => j.printerId === r.id)?.lastProgress as { remainingSeconds?: number | null } | null | undefined;
      return { modelId: r.modelId!, freeAt: lp?.remainingSeconds ?? 0 };
    });
  }

  /** Start times, from now, of every approved order in queue order, and the machines as the queue leaves them. */
  private async simulate(tx: Tx) {
    const ms = await this.machines(tx);
    const queued = await tx
      .select({ id: orders.id, seconds: orderVersions.printSeconds, modelId: orderVersions.modelId })
      .from(orders)
      .innerJoin(orderVersions, eq(orderVersions.id, orders.activeVersionId))
      .where(eq(orders.status, "QUEUED"))
      .orderBy(asc(orders.sortKey), asc(orders.id));
    const starts = new Map<string, number | null>();
    for (const o of queued) {
      const fit = ms.filter((m) => m.modelId === o.modelId).sort((a, b) => a.freeAt - b.freeAt)[0];
      if (!fit) {
        starts.set(o.id, null);
        continue;
      }
      starts.set(o.id, fit.freeAt);
      fit.freeAt += o.seconds;
    }
    return { ms, starts };
  }

  private range(start: number): WaitRange {
    return { minSeconds: Math.round(start), maxSeconds: Math.round(start * SPREAD) };
  }

  /** For an order just submitted, of no particular model: from the first printer to free up to the slowest model's first. */
  async forNewOrder(tx: Tx = this.db): Promise<WaitRange | null> {
    const { ms } = await this.simulate(tx);
    if (!ms.length) return null;
    const firstByModel = new Map<string, number>();
    for (const m of ms) firstByModel.set(m.modelId, Math.min(firstByModel.get(m.modelId) ?? Infinity, m.freeAt));
    const firsts = [...firstByModel.values()];
    return { minSeconds: Math.round(Math.min(...firsts)), maxSeconds: Math.round(Math.max(...firsts) * SPREAD) };
  }

  /** Per queued order; orders not queued, or with no printer of their model, get null. */
  async forOrders(orderIds: string[], tx: Tx = this.db): Promise<Map<string, WaitRange | null>> {
    const out = new Map<string, WaitRange | null>();
    if (!orderIds.length) return out;
    const { starts } = await this.simulate(tx);
    for (const id of orderIds) {
      const s = starts.get(id);
      out.set(id, s == null ? null : this.range(s));
    }
    return out;
  }
}
