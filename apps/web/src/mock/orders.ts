import type { components } from "@platerelay/shared/api";
import { modelIdOf } from "./modelIds";

/*
 * Orders for the console's order list: the rows drawn on the canvas first, then older finished ones so
 * the list runs to several pages. Searching, status filters, counts and page numbers work as the panel's.
 */

type Order = components["schemas"]["OrderSummary"];
type Status = Order["status"];

const id = (n: number) => `0193a000-0000-7000-8000-${String(n).padStart(12, "0")}`;
const person = (n: number, name: string) => ({ id: id(900 + n), name, avatarUrl: null });
export const OWNERS = [person(1, "陈一帆"), person(2, "赵乐"), person(3, "李想"), person(4, "孙一鸣"), person(5, "周岚"), person(7, "吴桐")];
const [FAN, LE, XIANG, MING, LAN, TONG] = OWNERS;

/* Today at hh:mm, or so many days back. */
function at(hhmm: string, daysAgo = 0): string {
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

/* Two-nozzle models slice for left (1) and right (2); a single filament goes on the right one. */
const DUAL = ["H2C", "H2D", "X2D"];
const NOZZLE = { diameterMm: 0.4, flow: "STANDARD" as const, material: null };

function plate(model: string, minutes: number, grams: number, colour: string): components["schemas"]["Plate"] {
  const dual = DUAL.includes(model);
  const material = model === "H2C" ? "PETG" : "PLA";
  return {
    index: 1,
    name: "",
    modelId: modelIdOf(`Bambu Lab ${model}`)!,
    modelName: `Bambu Lab ${model}`,
    nozzles: dual
      ? [
          { extruder: 1, side: "LEFT", ...NOZZLE },
          { extruder: 2, side: "RIGHT", ...NOZZLE },
        ]
      : [{ extruder: 1, side: null, ...NOZZLE }],
    filaments: [{ slot: 1, extruder: dual ? 2 : 1, material, subType: model === "H2C" ? "HF" : null, colour, usedGrams: grams, presetId: model === "H2C" ? "GFG02" : "GFA00", nozzleGroups: [dual ? 1 : 0], requiredHrc: null }],
    printSeconds: minutes * 60,
    weightGrams: grams,
    thumbnailUrl: null,
    parts: [],
    submittable: true,
    hints: [],
  };
}

const printer = (n: number, name: string, state: components["schemas"]["PrinterState"] = "WORKING") => ({ id: id(100 + n), name, state, reasons: [] });

function order(n: number, status: Status, file: string, owner: Order["owner"], submitted: string, model: string, minutes: number, grams: number, colour: string, over: Partial<Order> = {}): Order {
  return {
    id: id(n),
    number: n,
    status,
    frozen: false,
    owner,
    isMine: false,
    fileName: file,
    plate: plate(model, minutes, grams, colour),
    colourPref: "SIMILAR",
    bedType: null,
    submittedAt: submitted,
    queue: null,
    printer: null,
    progress: null,
    storageSlot: null,
    ...over,
  };
}

const queue = (position: number, bypassCount = 0) => ({ position, ahead: position - 1, wait: null, bypassCount });

const DRAWN: Order[] = [
  order(44, "PENDING_REVIEW", "云台底座.gcode.3mf", FAN, at("14:02"), "H2C", 108, 36, "#3B82F6"),
  order(43, "QUEUED", "名牌.gcode.3mf", XIANG, at("13:55"), "H2C", 36, 12, "#E5484D", { queue: queue(3) }),
  order(31, "QUEUED", "齿轮箱外壳_v2.gcode.3mf", LE, at("13:40"), "H2C", 108, 36, "#F59E0B", { queue: queue(2) }),
  order(38, "QUEUED", "传感器支架.gcode.3mf", MING, at("13:21"), "H2C", 110, 42, "#F59E0B", {
    queue: queue(1, 2),
    plate: {
      ...plate("H2C", 110, 42, "#F59E0B"),
      filaments: [
        { slot: 1, extruder: 1, material: "PETG", subType: "HF", colour: "#F59E0B", usedGrams: 12, presetId: "GFG02", nozzleGroups: [0], requiredHrc: null },
        { slot: 2, extruder: 2, material: "PETG", subType: "HF", colour: "#2B2B2B", usedGrams: 30, presetId: "GFG02", nozzleGroups: [1], requiredHrc: null },
      ],
    },
  }),
  order(41, "PRINTING", "机械臂轴承座.gcode.3mf", FAN, at("13:08"), "H2C", 135, 38, "#A3A3A3", { printer: printer(51, "H2C-01"), progress: { percent: 62, remainingSeconds: 64 * 60 } }),
  order(40, "PRINTED", "电池仓盖.gcode.3mf", XIANG, at("12:50"), "P1S", 36, 12, "#22C55E", { printer: printer(4, "P1S-05", "CLEARING_REQUIRED") }),
  order(39, "READY", "外壳卡扣.gcode.3mf", LE, at("12:12"), "P1S", 48, 21, "#3B82F6", { storageSlot: "A-2-3" }),
  order(36, "COMPLETED", "风扇罩.gcode.3mf", MING, at("18:30", 1), "X2D", 160, 64, "#A3A3A3"),
];

/* The rest of the canvas's tab counts: more waiting, printing, failed and pickup orders. */
const MORE: Order[] = [
  order(46, "PENDING_REVIEW", "相机快装板.gcode.3mf", LAN, at("14:10"), "X2D", 52, 18, "#2B2B2B"),
  /* Printing on X1C-01, which lost track of it: its result is unknown. */
  order(45, "PRINTING", "无人机支架.gcode.3mf", LAN, at("14:06"), "X1C", 95, 30, "#8B5CF6", { printer: printer(10, "X1C-01", "ATTENTION"), progress: { percent: 37, remainingSeconds: null } }),
  order(42, "DISPATCHED", "花盆托盘.gcode.3mf", XIANG, at("12:58"), "P1S", 130, 55, "#E5484D", { printer: printer(3, "P1S-02") }),
  order(37, "PRINTING", "键帽套装.gcode.3mf", LAN, at("12:40"), "X2D", 70, 22, "#F2F2F2", { printer: printer(5, "X2D-02"), progress: { percent: 18, remainingSeconds: 57 * 60 } }),
  order(35, "QUEUED", "线缆夹.gcode.3mf", TONG, at("12:30"), "P1S", 20, 6, "#2B2B2B", { queue: queue(4) }),
  order(34, "QUEUED", "Benchy.gcode.3mf", LAN, at("12:22"), "H2D", 52, 14, "#E5484D", { queue: queue(5) }),
  order(33, "QUEUED", "铰链.gcode.3mf", FAN, at("12:05"), "X2D", 40, 10, "#3DD68C", { queue: queue(6, 1) }),
  order(32, "FAILED", "支撑测试.gcode.3mf", MING, at("11:40"), "H2D", 90, 25, "#F5A524", { printer: printer(2, "H2D-01", "ATTENTION") }),
  order(30, "PRINTED", "收纳盒.gcode.3mf", TONG, at("11:20"), "P1S", 150, 80, "#F2F2F2", { printer: printer(6, "P1S-03", "CLEARING_REQUIRED") }),
  order(29, "READY", "挂钩.gcode.3mf", FAN, at("10:50"), "A1", 25, 8, "#8E4EC6", { storageSlot: "A-1-2" }),
  order(28, "READY", "耳机支架.gcode.3mf", LAN, at("10:15"), "X2D", 120, 46, "#2B2B2B", { storageSlot: "B-1-4" }),
  order(27, "READY", "铭牌底座.gcode.3mf", XIANG, at("16:20", 1), "P1S", 30, 9, "#F2F2F2", { storageSlot: "A-1-1" }),
  order(26, "REJECTED", "超大外壳.gcode.3mf", TONG, at("15:10", 1), "X2D", 600, 420, "#A3A3A3"),
  order(25, "CANCELLED", "测试块.gcode.3mf", FAN, at("14:00", 1), "A1", 10, 3, "#E5484D"),
];

const FILES = ["支架", "外壳", "旋钮", "垫片", "卡扣", "齿轮", "底座", "盖板", "转接件", "把手"];
const COLOURS = ["#3B82F6", "#E5484D", "#F59E0B", "#22C55E", "#A3A3A3", "#2B2B2B"];
const OLDER: Order[] = Array.from({ length: 24 }, (_, i) => {
  const n = 24 - i;
  const status: Status = n % 9 === 0 ? "CANCELLED" : n % 11 === 0 ? "DISPOSED" : "COMPLETED";
  const minutes = 30 + ((n * 37) % 150);
  return order(n, status, `${FILES[n % FILES.length]}_${n}.gcode.3mf`, OWNERS[n % OWNERS.length], at(`${10 + (n % 9)}:${String((n * 13) % 60).padStart(2, "0")}`, 2 + Math.floor(i / 3)), n % 2 ? "P1S" : "X2D", minutes, Math.round(minutes / 3), COLOURS[n % COLOURS.length]);
});

export const ORDERS: Order[] = [...DRAWN, ...MORE, ...OLDER];

const OPEN = ["PENDING_REVIEW", "QUEUED", "DISPATCHED", "PRINTING", "FAILED", "PRINTED", "READY"] as const;

/** GET /orders: newest first, filtered by status and search, one page of it, with the open-status counts. */
export function listOrders(url: URL) {
  const statuses = url.searchParams.get("status")?.split(",");
  const q = url.searchParams.get("q")?.trim().toLowerCase().replace(/^#0*/, "");
  const limit = Math.min(200, Number(url.searchParams.get("limit") ?? 50));
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1));
  const owner = url.searchParams.get("ownerId");
  const matching = ORDERS.filter((o) => !statuses || statuses.includes(o.status))
    .filter((o) => !owner || o.owner.id === owner)
    .filter((o) => !q || String(o.number) === q || o.fileName?.toLowerCase().includes(q) || o.owner.name.toLowerCase().includes(q))
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const counts = Object.fromEntries(OPEN.map((s) => [s, ORDERS.filter((o) => o.status === s).length])) as Record<(typeof OPEN)[number], number>;
  return { items: matching.slice((page - 1) * limit, page * limit), total: matching.length, counts };
}

/* Review decisions: only a submission still waiting can be approved or rejected. */
export function decide(orderId: string, approve: boolean) {
  const o = ORDERS.find((x) => x.id === orderId);
  if (!o || o.status !== "PENDING_REVIEW") return null;
  o.status = approve ? "QUEUED" : "REJECTED";
  return o;
}

/* Pickup codes in mock mode: PR1-0000-0000 is refused, any other code finds the first order waiting to be collected. */
export function lookupPickup(code: string) {
  if (code === "PR1-0000-0000") return null;
  const o = ORDERS.find((x) => x.status === "READY");
  return o ? { order: o, storageSlot: o.storageSlot ?? "A-1-1", photoUrl: null, codeExpiresAt: new Date(Date.now() + 600_000).toISOString() } : null;
}
export function redeemPickup(code: string) {
  const found = lookupPickup(code);
  if (!found) return null;
  found.order.status = "COMPLETED";
  return found.order;
}
