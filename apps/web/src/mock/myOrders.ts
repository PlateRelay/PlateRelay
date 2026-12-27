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

/* As slicers write them: a part from an STL carries the file's name, one from a STEP its own. */
const PART_NAMES = ["轴承座.stl", "端盖.stl", "卡环 A.stl", "卡环 B.stl", "垫片 A", "垫片 B"];

/** A pick image like the slicer's: every part in the flat colour that spells its id. */
function pickImage(): string {
  const side = 512;
  const ring = (cx: number, cy: number, r: number, hole = 0) => (x: number, y: number) => Math.hypot(x - cx, y - cy) <= r && Math.hypot(x - cx, y - cy) >= hole;
  const box = (left: number, top: number, w: number, h: number) => (x: number, y: number) => x >= left && x < left + w && y >= top && y < top + h;
  const parts = [ring(163, 168, 88, 37), ring(372, 144, 60), box(289, 261, 149, 51), box(289, 340, 149, 51), ring(112, 372, 37), ring(209, 396, 37)];
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = side;
  const context = canvas.getContext("2d")!;
  const image = context.createImageData(side, side);
  for (let i = 0; i < side * side; i++) {
    const id = parts.findIndex((inside) => inside(i % side, Math.floor(i / side))) + 1;
    if (id) image.data.set([id, 0, 0, 255], i * 4);
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

export const partsReply = () => ({ parts: PART_NAMES.map((name, i) => ({ id: i + 1, name })), topUrl: null, pickUrl: pickImage(), skipped: [5, 6] });

export function cancelMine(orderId: string): Detail | null {
  const o = find({ id: orderId });
  if (!o || !["PENDING_REVIEW", "QUEUED"].includes(o.status)) return null;
  changed.set(orderId, { ...changed.get(orderId), status: "CANCELLED", queue: null });
  o.status = "CANCELLED";
  return myDetail({ id: orderId });
}
