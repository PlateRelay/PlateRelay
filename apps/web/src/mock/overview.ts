import type { components } from "@platerelay/shared/api";
import { colourName, FILAMENT_TYPE_IDS } from "./filaments";

/* The overview as drawn on the design canvas: one printer in each state the card can show. */

type Card = components["schemas"]["PrinterCard"];
type Tray = components["schemas"]["Tray"];
type Nozzle = components["schemas"]["Nozzle"];
type Job = NonNullable<Card["job"]>;
type Order = components["schemas"]["OrderSummary"];

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const id = (n: number) => `0193a000-0000-7000-8000-${String(n).padStart(12, "0")}`;
const person = (n: number, name: string) => ({ id: id(900 + n), name, avatarUrl: null });

const single: Nozzle[] = [{ extruder: 1, side: null, diameterMm: 0.4, flow: "STANDARD", material: "HARDENED" }];
const dual: Nozzle[] = [
  { extruder: 1, side: "LEFT", diameterMm: 0.4, flow: "STANDARD", material: "HARDENED" },
  { extruder: 2, side: "RIGHT", diameterMm: 0.4, flow: "STANDARD", material: "HARDENED" },
];

function trays(units: [string, (string | null)[]][], extra: Partial<Record<string, Partial<Tray>>> = {}): Tray[] {
  const out: Tray[] = [];
  units.forEach(([name, colours], u) => {
    const unit = name === "Ext" ? -1 : u;
    colours.forEach((colour, s) => {
      const label = name === "Ext" ? `Ext${s + 1}` : `${name}${s + 1}`;
      out.push({
        unit,
        slot: name === "Ext" ? u : s,
        label,
        material: colour ? (s % 3 === 2 ? "PETG" : "PLA") : null,
        subType: colour ? (s % 3 === 2 ? "HF" : "Basic") : null,
        colour,
        colours: colour ? [colour] : [],
        pattern: colour ? "SOLID" : null,
        transparency: colour ? "NONE" : null,
        remainingGrams: colour ? 600 : 0,
        gramsUnconfirmed: false,
        rfid: false,
        serial: null,
        extruders: [1],
        active: false,
        runout: false,
        typeId: colour ? (s % 3 === 2 ? FILAMENT_TYPE_IDS.petg : FILAMENT_TYPE_IDS.pla) : null,
        colourName: colour ? colourName(s % 3 === 2 ? FILAMENT_TYPE_IDS.petg : FILAMENT_TYPE_IDS.pla, colour) : null,
        presetId: colour ? (s % 3 === 2 ? "GFG02" : "GFA00") : null,
        settingId: null,
        ...extra[label],
      });
    });
  });
  return out;
}

const temps = (nozzles: number[][], bed: number[], chamber: number[]) => ({
  ...Object.fromEntries(nozzles.map(([c, tg], i) => [`nozzle${i + 1}`, { current: c, target: tg ?? null }])),
  bed: { current: bed[0], target: bed[1] ?? null },
  chamber: { current: chamber[0], target: chamber[1] ?? null },
});

const job = (over: Partial<Job>): Job => ({
  jobId: id(500 + Math.floor(Math.random() * 1000)),
  source: "PANEL",
  orderId: null,
  orderNumber: null,
  owner: null,
  phase: "PRINTING",
  percent: null,
  remainingSeconds: null,
  outcome: null,
  ...over,
});

const base = (n: number, name: string, model: string, over: Partial<Card>): Card => ({
  id: id(100 + n),
  name,
  modelName: model,
  state: "AVAILABLE",
  stateSince: ago(26),
  pauseReason: null,
  reasons: [],
  maintenance: null,
  starred: false,
  openToApplicants: true,
  job: null,
  temps: {},
  camera: { stream: "VIDEO", snapshotAt: ago(0.1) },
  openable: false,
  nozzles: single,
  trays: [],
  activeErrors: [],
  lastReportAt: ago(0.05),
  busy: null,
  ...over,
});

export const OVERVIEW_PRINTERS: Card[] = [
  base(1, "X2D-01", "Bambu Lab X2D", {
    state: "WORKING",
    nozzles: dual,
    temps: temps([[220, 220], [238, 240]], [60, 60], [38, 40]),
    job: job({ owner: person(1, "陈一帆"), fileName: "机械臂轴承座.gcode.3mf", orderNumber: 41, orderId: id(41), percent: 62, remainingSeconds: 64 * 60, layer: 133, totalLayers: 215 }),
    trays: trays([["A", ["#F2F2F2", "#1F6FEB", "#E5484D", "#2B2B2B"]], ["B", ["#F5A524", "#3DD68C", null, "#8B5CF6"]], ["HT", ["#FFFFFF"]], ["Ext", ["#F5A524"]], ["Ext", [null]]], { A1: { active: true } }),
  }),
  base(2, "H2D-01", "Bambu Lab H2D", {
    state: "ATTENTION",
    reasons: ["ERROR"],
    pauseReason: "RUNOUT",
    nozzles: dual,
    temps: temps([[200, 220], [25]], [55, 55], [36]),
    job: job({ phase: "PAUSED", pausedFrom: "PRINTING", owner: person(2, "赵乐"), fileName: "齿轮箱外壳.gcode.3mf", orderNumber: 31, orderId: id(31), percent: 37, remainingSeconds: 100 * 60, layer: 64, totalLayers: 180 }),
    trays: trays([["A", ["#2B2B2B", "#3DD68C", "#FFFFFF", "#FFD60A"]], ["Ext", [null]], ["Ext", ["#E5484D"]]], { A2: { runout: true, active: true } }),
  }),
  base(3, "P1S-02", "Bambu Lab P1S", {
    state: "WORKING",
    temps: temps([[170, 220]], [58, 60], [26]),
    job: job({ phase: "PREPARING", owner: person(3, "李想"), fileName: "花盆托盘.gcode.3mf", orderNumber: 42, orderId: id(42), remainingSeconds: 130 * 60, substage: "auto_bed_leveling" }),
    trays: trays([["A", ["#E5484D", "#F2F2F2", null, null]], ["Ext", [null]]]),
  }),
  base(4, "P1S-05", "Bambu Lab P1S", {
    temps: temps([[27]], [26], [25]),
    trays: trays([["A", ["#F2F2F2", "#2B2B2B", "#E5484D", null]], ["Ext", [null]]]),
  }),
  base(5, "X2D-02", "Bambu Lab X2D", {
    state: "CLEARING_REQUIRED",
    stateSince: ago(35),
    nozzles: dual,
    temps: temps([[45], [38]], [41], [30]),
    job: job({ phase: "ENDED", outcome: "FINISHED", owner: person(4, "孙一鸣"), fileName: "传感器支架 ×6.gcode.3mf", orderNumber: 38, orderId: id(38), percent: 100 }),
    trays: trays([["A", ["#111111", "#F2F2F2", null, null]], ["Ext", [null]]]),
  }),
  base(6, "P1S-03", "Bambu Lab P1S", {
    stateSince: ago(180),
    temps: temps([[27]], [26], [25]),
    trays: trays([["A", ["#F2F2F2", "#2B2B2B", "#3DD68C", null]], ["Ext", [null]]]),
  }),
  base(7, "A1-03", "Bambu Lab A1", {
    state: "WORKING",
    camera: { stream: "NONE", snapshotAt: null },
    temps: temps([[220, 220]], [60, 60], [24]),
    job: job({ source: "EXTERNAL", percent: 18, remainingSeconds: 52 * 60, layer: 20, totalLayers: 110 }),
    trays: trays([["A", ["#8E4EC6", "#F2F2F2", null, null]]]),
  }),
  base(8, "P1S-04", "Bambu Lab P1S", {
    maintenance: { since: ago(40), reason: "更换喷嘴 · 预计 14:30 恢复" },
    camera: { stream: "NONE", snapshotAt: null },
    temps: temps([[25]], [24], [24]),
    trays: trays([["A", ["#2B2B2B", null, null, null]]]),
  }),
  base(9, "X2D-03", "Bambu Lab X2D", {
    state: "ATTENTION",
    reasons: ["OFFLINE"],
    nozzles: dual,
    camera: { stream: "VIDEO", snapshotAt: null },
    lastReportAt: ago(70),
    trays: trays([["A", ["#F2F2F2", "#1F6FEB", null, null]]]),
  }),
  base(10, "X1C-01", "Bambu Lab X1C", {
    state: "ATTENTION",
    reasons: ["JUDGE"],
    stateSince: ago(8),
    temps: temps([[27]], [31], [36]),
    job: job({ phase: "ENDED", owner: person(5, "周岚"), fileName: "无人机支架.gcode.3mf", orderNumber: 45, orderId: id(45), percent: 37, layer: 64, totalLayers: 180 }),
    trays: trays([["A", ["#F2F2F2", "#2B2B2B", null, null]]]),
  }),
  base(11, "P1S-06", "Bambu Lab P1S", {
    state: "ATTENTION",
    reasons: ["SEND_FAILED"],
    stateSince: ago(8),
    temps: temps([[27]], [31], [26]),
    trays: trays([["A", ["#E5484D", null, null, null]]]),
  }),
  base(12, "A1-04", "Bambu Lab A1", {
    state: "WORKING",
    camera: { stream: "NONE", snapshotAt: null },
    temps: temps([[220, 220]], [60, 60], [24]),
    job: job({ source: "PANEL", owner: person(6, "王工"), fileName: "喷嘴校准块.gcode.3mf", percent: 61, remainingSeconds: 64 * 60, layer: 133, totalLayers: 215 }),
    trays: trays([["A", ["#3DD68C", "#F2F2F2", null, null]]]),
  }),
];

const order = (n: number, over: Partial<Order>): Order => ({
  id: id(n),
  number: n,
  status: "QUEUED",
  frozen: false,
  owner: person(1, "陈一帆"),
  isMine: true,
  fileName: "零件.gcode.3mf",
  plate: { index: 1, name: "", modelId: "N6", modelName: "Bambu Lab X2D", nozzles: dual, filaments: [], printSeconds: 3600, weightGrams: 20, thumbnailUrl: null, parts: [], submittable: true, hints: [] },
  colourPref: "SIMILAR" as Order["colourPref"],
  bedType: null,
  submittedAt: ago(90),
  queue: null,
  printer: null,
  progress: null,
  storageSlot: null,
  ...over,
});

export const MY_ORDERS: Order[] = [
  order(39, { status: "READY", fileName: "外壳卡扣.gcode.3mf", storageSlot: "A-2-3" }),
  order(41, { status: "PRINTING", fileName: "机械臂轴承座.gcode.3mf", printer: { id: id(101), name: "X2D-01", state: "WORKING", reasons: [] }, progress: { percent: 62, remainingSeconds: 64 * 60 } }),
  order(44, { status: "QUEUED", fileName: "云台底座.gcode.3mf", queue: { position: 3, ahead: 2, wait: { minSeconds: 3600, maxSeconds: 7200 }, bypassCount: null } }),
];

export const ANNOUNCEMENT: components["schemas"]["Announcement"] = {
  id: id(700),
  body: "取件处已移至 B 区服务台。22:00 起停止接收新订单，已排队的订单照常打印。未取走的零件明早 9:00 起在 B 区服务台领取，请携带取件码。",
  expiresAt: null,
  dismissed: false,
  createdAt: ago(120),
  updatedAt: ago(120),
  version: 1,
};

/* The console's to-do list, oldest problem first within each kind, as on the canvas. */
export const TODO: components["schemas"]["TodoItem"][] = [
  { kind: "ATTENTION", since: ago(8), orderId: id(31), orderNumber: 31, printerId: id(102), printerName: "H2D-01", data: {} },
  { kind: "CLEAR_BED", since: ago(35), orderId: id(38), orderNumber: 38, printerId: id(105), printerName: "X2D-02", data: {} },
  { kind: "UNCLAIMED", since: ago(26 * 60), orderId: id(27), orderNumber: 27, printerId: null, printerName: null, data: { ownerName: "陈一帆", storageSlot: "A-1-1" } },
  { kind: "STORE", since: ago(12), orderId: id(40), orderNumber: 40, printerId: id(110), printerName: "P1S-05", data: {} },
  { kind: "LOW_FILAMENT", since: ago(5), orderId: null, orderNumber: null, printerId: id(104), printerName: "P1S-05", data: { tray: "A1", grams: 80 } },
];