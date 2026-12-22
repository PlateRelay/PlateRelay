import type { components } from "@platerelay/shared/api";
import { detailOf, orderRecords } from "./orderDetail";
import { ORDERS } from "./orders";
import { MY_ORDERS } from "./overview";

/*
 * The applicant's view of their own orders: the same detail with what an applicant may do, parts to
 * skip on the one printing, and cancelling or replacing the file working in memory.
 */

type Detail = components["schemas"]["OrderDetail"];
type Order = components["schemas"]["OrderSummary"];

const changed = new Map<string, Partial<Detail>>();

function find(key: { id: string } | { number: number }): Order | null {
  const match = (x: Order) => ("id" in key ? x.id === key.id : x.number === key.number);
  return MY_ORDERS.find(match) ?? ORDERS.find(match) ?? null;
}

function applicantActions(d: Detail): string[] {
  const list = ["downloadVersionFile"];
  if (d.status === "PENDING_REVIEW" || d.status === "QUEUED") list.push("cancelOrder", d.pendingVersion ? "withdrawRevision" : "reviseOrder", "restoreVersion");
  if (d.status === "READY") list.push("issuePickupCode");
  if (d.status === "PRINTING") list.push("skipJobParts");
  return list;
}

export function myDetail(key: { id: string } | { number: number }): Detail | null {
  const o = find(key);
  if (!o) return null;
  const base = { ...detailOf(o), ...changed.get(o.id) } as Detail;
  const job = base.printJobs?.[0];
  return {
    ...base,
    isMine: true,
    parts: base.status === "PRINTING" && job ? { jobId: job.id, total: 6, skipped: [5, 6], canSkip: true } : null,
    actions: applicantActions(base),
  };
}

export const myRecords = (orderId: string) => orderRecords(orderId) ?? [];

export const PARTS = {
  parts: ["轴承座", "端盖", "卡环 A", "卡环 B", "垫片 A", "垫片 B"].map((name, i) => ({ id: i + 1, name })),
  topUrl: null,
  pickUrl: null,
  skipped: [5, 6],
};

export function cancelMine(orderId: string): Detail | null {
  const o = find({ id: orderId });
  if (!o || !["PENDING_REVIEW", "QUEUED"].includes(o.status)) return null;
  changed.set(orderId, { ...changed.get(orderId), status: "CANCELLED", queue: null });
  o.status = "CANCELLED";
  return myDetail({ id: orderId });
}
