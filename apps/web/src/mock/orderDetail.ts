import { RECORD_KINDS, type RecordKind } from "@platerelay/shared";
import type { components } from "@platerelay/shared/api";
import { ORDERS } from "./orders";
import { PRINTERS } from "./printers";

/*
 * An order's detail and timeline as the panel would answer them, made from the order list's rows: the
 * six steps and their records follow the order's status, a printed order has its print job (progress,
 * failure, end photo), a stored one its slot, and the buttons follow what the status allows.
 */

type Order = components["schemas"]["OrderSummary"];
type Detail = components["schemas"]["OrderDetail"];
type OrderRecord = components["schemas"]["OrderRecord"];
type Job = components["schemas"]["Job"];
type Node = components["schemas"]["TimelineNode"];
type Person = components["schemas"]["Person"];

const id = (n: number) => `0193a000-0000-7000-8000-${String(n).padStart(12, "0")}`;
const STAFF: Record<string, Person> = { reviewer: { id: id(3), name: "王工", avatarUrl: null }, operator: { id: id(4), name: "赵雨", avatarUrl: null } };
const minutesAfter = (iso: string, minutes: number) => new Date(Date.parse(iso) + minutes * 60_000).toISOString();

const PHOTO = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 9'%3E%3Crect width='16' height='9' fill='%23262626'/%3E%3C/svg%3E";

/* Orders printed once before and failed, then sent to the printer again. */
const RETRIED = new Set([41]);

/* Notes and decisions made in this session, by order id. */
const extra = new Map<string, OrderRecord[]>();
const declined = new Map<string, { at: string; reason: string }>();

const NODES = ["SUBMIT", "REVIEW", "QUEUE", "PRINT", "STORE", "PICKUP"] as const;

/** Which step the order is at, and how that step stands. */
function position(o: Order): { at: number; state: Node["state"] } {
  switch (o.status) {
    case "PENDING_REVIEW":
      return { at: 1, state: "ACTIVE" };
    case "REJECTED":
      return { at: 1, state: "PROBLEM" };
    case "QUEUED":
      return { at: 2, state: "ACTIVE" };
    case "DISPATCHED":
    case "PRINTING":
      return { at: 3, state: unknownJob(o) ? "PROBLEM" : "ACTIVE" };
    case "FAILED":
      return { at: 3, state: "PROBLEM" };
    case "PRINTED":
      return { at: 4, state: "ACTIVE" };
    case "READY":
      return { at: 5, state: "ACTIVE" };
    case "COMPLETED":
    case "DISPOSED":
      return { at: 5, state: "DONE" };
    case "CANCELLED":
      return { at: 1, state: "DONE" };
  }
}

/* Orders past printing no longer list a printer; their job keeps the one it ran on. */
const printedOn = (o: Order) =>
  o.printer ?? (["PRINTED", "READY", "COMPLETED", "DISPOSED"].includes(o.status) ? { id: id(900 + o.number), name: `${(o.plate.modelName ?? o.plate.modelId).replace(/^Bambu Lab /, "")}-01` } : null);

/* The mock printer that lost track of this order's print, if any. */
const unknownJob = (o: Order) => PRINTERS.find((p) => p.job?.orderId === o.id && p.reasons?.includes("JUDGE"));

function nodes(o: Order): Node[] {
  const { at, state } = position(o);
  return NODES.map((node, i) => ({
    node,
    state: i < at || (i === at && state === "DONE") ? "DONE" : i === at ? state : "NOT_REACHED",
    label: node === "REVIEW" && at >= 1 ? (o.status === "PENDING_REVIEW" ? "第 1 版 · 待审核" : o.status === "REJECTED" ? "第 1 版 · 已驳回" : "第 1 版 · 已通过") : null,
    note: null,
  }));
}

/* Where the printer maker explains its error codes. */
const HELP = "https://wiki.bambulab.com/zh/hms/home";

const record = (o: Order, n: number, kind: RecordKind, minutes: number, actor: Person | "SYSTEM" | "OWNER", data: Record<string, unknown> = {}, note: string | null = null, noteVisible = false): OrderRecord => ({
  id: `${o.id.slice(0, -4)}${String(n).padStart(4, "0")}`,
  at: minutesAfter(o.submittedAt, minutes),
  node: RECORD_KINDS[kind] ?? "PRINT",
  kind,
  actor: actor === "SYSTEM" ? null : actor === "OWNER" ? o.owner : actor,
  fromStatus: null,
  toStatus: null,
  versionN: kind.startsWith("order.") || kind.startsWith("version.") ? 1 : null,
  note,
  noteVisible,
  data,
});

/** GET /orders/:id/records: what happened, oldest first, as far as the status has come. */
export function orderRecords(orderId: string): OrderRecord[] | null {
  const o = ORDERS.find((x) => x.id === orderId);
  if (!o) return null;
  const { at } = position(o);
  const printer = printedOn(o)?.name ?? "—";
  const list: OrderRecord[] = [record(o, 1, "order.submitted", 0, "OWNER")];
  if (o.status === "REJECTED") list.push(record(o, 2, "order.rejected", 4, STAFF.reviewer, {}, "悬空部分没有开启支撑，请开启树状支撑后重新提交。", true));
  if (o.status === "CANCELLED") list.push(record(o, 2, "order.cancelled", 6, "OWNER"));
  if (at >= 2) list.push(record(o, 2, "order.approved", 4, STAFF.reviewer), record(o, 3, "queue.entered", 4, "SYSTEM", { position: (o.queue?.position ?? 1) + 1 }));
  if (at >= 3) list.push(record(o, 4, "dispatch.sent", 82, STAFF.operator, { printer }), record(o, 5, "print.started", 90, "SYSTEM", { printer }));
  if (unknownJob(o)) list.push(record(o, 6, "printer.disconnected", 124, "SYSTEM", { printer }), record(o, 7, "print.outcome_unknown", 152, "SYSTEM", { printer }));
  if (o.status === "FAILED") {
    list.push(
      record(o, 6, "print.error", 113, "SYSTEM", { printer, message: "喷嘴堵头。", code: "0300_4006", helpUrl: HELP }),
      record(o, 7, "print.failed", 114, "SYSTEM", { printer }, "喷嘴堵了，已经通针，机器正常，可以重打。", true),
    );
  }
  if (at >= 4) list.push(record(o, 6, "print.finished", 223, "SYSTEM", { printer }));
  if (at >= 5) list.push(record(o, 7, "order.stored", 237, STAFF.operator, { slot: o.storageSlot ?? "A-2-3" }));
  if (o.status === "COMPLETED") list.push(record(o, 8, "pickup.collected", 300, "OWNER"));
  if (RETRIED.has(o.number)) {
    list.push(
      record(o, 40, "dispatch.sent", 20, STAFF.operator, { printer: "H2C-02" }),
      record(o, 41, "print.started", 24, "SYSTEM", { printer: "H2C-02" }),
      record(o, 42, "print.error", 50, "SYSTEM", { printer: "H2C-02", message: "热床调平失败，任务已停止。", code: "0300_4002", helpUrl: HELP }),
      record(o, 43, "print.failed", 51, "SYSTEM", { printer: "H2C-02" }),
      record(o, 44, "order.reprinted", 60, STAFF.operator, {}, "热床有残留，清理后重打。", false),
    );
  }
  const d = declined.get(o.id);
  if (d) list.push({ ...record(o, 9, "reprint.declined", 0, STAFF.reviewer, {}, d.reason, true), at: d.at });
  return [...list, ...(extra.get(o.id) ?? [])].sort((a, b) => a.at.localeCompare(b.at));
}

/* The job of a printed order: progress while printing, the failure or the end photo after. */
function job(o: Order): Job | null {
  const on = printedOn(o);
  if (!on) return null;
  const failed = o.status === "FAILED";
  const done = ["PRINTED", "READY", "COMPLETED"].includes(o.status);
  const percent = o.progress?.percent ?? (failed ? 45 : done ? 100 : 0);
  const totalLayers = 215;
  return {
    id: id(500 + o.number),
    source: "PANEL",
    printer: { id: on.id, name: on.name },
    order: { id: o.id, number: o.number, owner: o.owner },
    attempt: 1,
    fileName: o.fileName ?? null,
    plateIndex: 1,
    phase: failed || done || unknownJob(o) ? "ENDED" : o.status === "DISPATCHED" ? "PREPARING" : "PRINTING",
    pausedFrom: null,
    pauseReason: null,
    outcome: failed ? "FAILED" : done ? "FINISHED" : null,
    failReason: failed ? "喷嘴堵头。" : null,
    observedAt: minutesAfter(o.submittedAt, 82),
    dispatchedAt: minutesAfter(o.submittedAt, 82),
    startedAt: minutesAfter(o.submittedAt, 90),
    endedAt: failed ? minutesAfter(o.submittedAt, 114) : done ? minutesAfter(o.submittedAt, 223) : null,
    lastProgress: { percent, layer: Math.round((percent / 100) * totalLayers), totalLayers, reportedAt: minutesAfter(o.submittedAt, unknownJob(o) ? 124 : 150) },
    parts: null,
    skippedParts: null,
    endPhoto: failed || done ? { capturedAt: minutesAfter(o.submittedAt, failed ? 114 : 223), url: PHOTO } : null,
  } as Job;
}

/* The earlier failed try of a retried order. */
function earlierJob(o: Order): Job {
  const base = job(o)!;
  return {
    ...base,
    id: id(600 + o.number),
    printer: { id: id(950), name: "H2C-02" },
    attempt: 1,
    phase: "ENDED",
    outcome: "FAILED",
    failReason: "热床调平失败，任务已停止。",
    observedAt: minutesAfter(o.submittedAt, 20),
    dispatchedAt: minutesAfter(o.submittedAt, 20),
    startedAt: minutesAfter(o.submittedAt, 24),
    endedAt: minutesAfter(o.submittedAt, 51),
    lastProgress: { percent: 3, layer: 2, totalLayers: 215, reportedAt: minutesAfter(o.submittedAt, 50) },
    endPhoto: { capturedAt: minutesAfter(o.submittedAt, 51), url: PHOTO },
  };
}

function actions(o: Order): string[] {
  const list = ["addOrderNote", "downloadVersionFile"];
  if (o.status === "QUEUED") list.push("dispatchOrder");
  if (o.status === "FAILED" && !declined.has(o.id)) list.push("reprintOrder", "declineReprint");
  if (unknownJob(o)) list.push("resolveUnknownOrder");
  return list;
}

/** GET /orders/:id and /orders/by-number/:n. */
export function orderDetail(key: { id: string } | { number: number }): Detail | null {
  const o = ORDERS.find((x) => ("id" in key ? x.id === key.id : x.number === key.number));
  return o ? detailOf(o) : null;
}

/** The detail of any order in the contract's shape, also ones only the applicant pages list. */
export function detailOf(o: Order): Detail {
  const version = { id: id(700 + o.number), n: 1, kind: "SUBMIT" as const, state: (o.status === "PENDING_REVIEW" ? "PENDING" : o.status === "REJECTED" ? "REJECTED" : "APPROVED") as "APPROVED", restoredFromN: null, plate: o.plate, fileName: o.fileName ?? "", deltaSeconds: null, placesBack: null, counted: false, modelSwitch: false, createdAt: o.submittedAt, decidedAt: o.status === "PENDING_REVIEW" ? null : minutesAfter(o.submittedAt, 4), decidedBy: o.status === "PENDING_REVIEW" ? null : STAFF.reviewer, reason: o.status === "REJECTED" ? "悬空部分没有开启支撑，请开启树状支撑后重新提交。" : null, fileAvailable: true };
  const j = job(o);
  const lost = unknownJob(o);
  const d = declined.get(o.id);
  return {
    ...o,
    queue: o.queue ? { ...o.queue, wait: o.queue.wait ?? { minSeconds: 30 * 60 * o.queue.position, maxSeconds: 60 * 60 * o.queue.position } } : null,
    bedType: o.bedType ?? "Textured PEI Plate",
    activeVersion: version,
    pendingVersion: null,
    versions: [version],
    answers: [{ fieldId: "reason", label: "打印原因", type: "TEXTAREA", value: "机械臂关节轴承座，替换断裂件" }],
    revisions: { used: 0, max: 3, modelSwitches: 0, maxModelSwitches: 1 },
    nodes: nodes(o).map((n) => (n.node === "PRINT" && d ? { ...n, state: "PROBLEM" } : n)),
    findings: [],
    storage: o.storageSlot ? { slot: o.storageSlot, photoUrl: PHOTO } : null,
    parts: null,
    unknownOutcome: lost?.job ? { jobId: lost.job.jobId, resolvable: true, blockedReason: null, needsSiteConfirmation: true } : null,
    actions: actions(o),
    printJobs: j ? (RETRIED.has(o.number) ? [{ ...j, attempt: 2 }, earlierJob(o)] : [j]) : [],
    reprintBlockedReason: d ? "declined" : null,
    reprintDeclined: d ? { at: d.at, by: STAFF.reviewer, reason: d.reason } : null,
  } as Detail;
}

/** POST /orders/:id/notes: a note under the step the order is at. */
export function addNote(orderId: string, note: string, noteVisible: boolean): OrderRecord | null {
  const o = ORDERS.find((x) => x.id === orderId);
  if (!o) return null;
  const n = (extra.get(orderId)?.length ?? 0) + 20;
  const r = { ...record(o, n, "note.added", 0, STAFF.reviewer, {}, note, noteVisible), node: NODES[position(o).at], at: new Date().toISOString() };
  extra.set(orderId, [...(extra.get(orderId) ?? []), r]);
  return r;
}

/** POST /orders/:id/reprint: back to its place in line. */
export function reprint(orderId: string, note: string | null): boolean {
  const o = ORDERS.find((x) => x.id === orderId);
  if (!o || o.status !== "FAILED") return false;
  extra.set(orderId, [...(extra.get(orderId) ?? []), { ...record(o, 30, "order.reprinted", 0, STAFF.operator, {}, note, false), at: new Date().toISOString() }]);
  Object.assign(o, { status: "QUEUED", printer: null, progress: null, queue: { position: 1, ahead: 0, wait: null, bypassCount: 0 } });
  return true;
}

/** POST /orders/:id/decline-reprint: the order stays failed and is not printed again. */
export function declineReprint(orderId: string, reason: string): boolean {
  const o = ORDERS.find((x) => x.id === orderId);
  if (!o || o.status !== "FAILED" || declined.has(orderId)) return false;
  declined.set(orderId, { at: new Date().toISOString(), reason });
  return true;
}
