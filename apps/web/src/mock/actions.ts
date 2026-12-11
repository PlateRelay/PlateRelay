import type { components } from "@platerelay/shared/api";
import { ORDERS } from "./orders";
import { PRINTERS } from "./printers";

/*
 * What the printer detail's actions do to the mock data: just enough state change that the page moves
 * on the way it would with the panel (stopped, stored, cleared, linked, problem cleared).
 */

type Detail = components["schemas"]["PrinterDetail"];

const id = (n: number) => `0193a000-0000-7000-8000-${String(n).padStart(12, "0")}`;

const now = () => new Date().toISOString();

function settle(p: Detail, state: Detail["state"]) {
  p.state = state;
  p.stateSince = now();
  p.version += 1;
}

export function stop(p: Detail) {
  if (!p.job) return false;
  p.job = { ...p.job, phase: "ENDED", outcome: p.job.phase === "TRANSFERRING" ? "STOPPED_BEFORE_START" : "FAILED" };
  p.pauseReason = null;
  p.reasons = (p.reasons ?? []).filter((r) => r !== "ERROR");
  p.trays.forEach((t) => (t.runout = false));
  settle(p, "CLEARING_REQUIRED");
  return true;
}

export function clearBed(p: Detail) {
  if (p.state !== "CLEARING_REQUIRED") return false;
  p.job = null;
  settle(p, "AVAILABLE");
  return true;
}

export function storeFor(orderId: string) {
  const p = PRINTERS.find((x) => x.job?.orderId === orderId);
  if (!p || p.state !== "CLEARING_REQUIRED") return false;
  p.job = null;
  settle(p, "AVAILABLE");
  return true;
}

export function release(p: Detail) {
  if (!p.reasons?.includes("SEND_FAILED")) return false;
  p.reasons = p.reasons.filter((r) => r !== "SEND_FAILED");
  p.attention = p.attention.filter((a) => a.reason !== "SEND_FAILED");
  settle(p, "CLEARING_REQUIRED");
  return true;
}

export function resolveUnknown(orderId: string) {
  const p = PRINTERS.find((x) => x.job?.orderId === orderId && x.reasons?.includes("JUDGE"));
  if (!p) return false;
  p.reasons = p.reasons!.filter((r) => r !== "JUDGE");
  p.attention = p.attention.filter((a) => a.reason !== "JUDGE");
  p.job = null;
  settle(p, "CLEARING_REQUIRED");
  return true;
}

export function link(jobId: string, orderId: string) {
  const order = ORDERS.find((o) => o.id === orderId && o.status === "QUEUED");
  const p = PRINTERS.find((x) => x.job?.jobId === jobId);
  if (!order) return false;
  if (p?.job) p.job = { ...p.job, orderId: order.id, orderNumber: order.number, owner: order.owner };
  Object.assign(order, { status: "PRINTING", queue: null, printer: p ? { id: p.id, name: p.name, state: p.state, reasons: [] } : null });
  return true;
}

export function setControl(p: Detail, action: string, args: Record<string, unknown>) {
  if (action === "set_temperature" && typeof args.heater === "string" && typeof args.target === "number") {
    const temp = p.temps?.[args.heater];
    if (temp) temp.target = args.target;
  }
  if (action === "set_fan" && args.fans && typeof args.fans === "object") Object.assign(p.controlState.fans, args.fans);
  if (action === "dry") {
    const unit = p.amsUnits.find((u) => u.unit === args.unit);
    if (unit) unit.drying = args.stop ? null : { targetC: Number(args.temperatureC ?? 55), remainingSeconds: Number(args.hours ?? 8) * 3600 };
  }
}

export function setGrams(p: Detail, unit: number, slot: number, grams: number) {
  const tray = p.trays.find((t) => t.unit === unit && t.slot === slot);
  if (!tray) return null;
  tray.remainingGrams = grams;
  tray.gramsUnconfirmed = false;
  return tray;
}

/** The order the "unknown result" dialog loads: only what it reads, shaped like the panel's answer. */
export function orderDetail(orderId: string) {
  const p = PRINTERS.find((x) => x.job?.orderId === orderId);
  if (!p?.job) return null;
  const judge = p.reasons?.includes("JUDGE");
  return {
    id: orderId,
    number: p.job.orderNumber,
    status: judge ? "PRINTING" : "PRINTING",
    unknownOutcome: judge ? { jobId: p.job.jobId, resolvable: true, blockedReason: null, needsSiteConfirmation: true } : null,
  };
}

export const SLOTS: components["schemas"]["StorageSlots"] = {
  zones: [
    { zone: "A", rows: 3, cells: 4 },
    { zone: "B", rows: 2, cells: 6 },
  ],
  occupied: [
    { slot: "A-1-1", orderId: id(27), orderNumber: 27 },
    { slot: "A-2-3", orderId: id(39), orderNumber: 39 },
  ],
  orphaned: [],
};
