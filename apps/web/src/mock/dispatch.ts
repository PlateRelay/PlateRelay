import { checkFilament, colourDifference, type MappingInput, worstResult } from "@platerelay/shared";
import type { components } from "@platerelay/shared/api";
import { colourName, FILAMENT_TYPE_IDS } from "./filaments";
import { uploadedPlate } from "./files";
import { ORDERS } from "./orders";
import { PRINTERS } from "./printers";

/*
 * Sending an order to a printer, as drawn on the canvas: four H2C printers (two idle, one printing, one
 * waiting for its bed to be cleared) with a hotend rack, their trays, the panel's suggestion and the
 * dispatch options with a proposed mapping checked the same way the panel checks it.
 */

type Detail = components["schemas"]["PrinterDetail"];
type Tray = components["schemas"]["Tray"];
type HotendSlot = components["schemas"]["HotendSlot"];
type Options = components["schemas"]["DispatchOptions"];

const id = (n: number) => `0193a000-0000-7000-8000-${String(n).padStart(12, "0")}`;
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

const LEFT = 1;
const RIGHT = 2;
const NOZZLES: Detail["nozzles"] = [
  { extruder: LEFT, side: "LEFT", diameterMm: 0.4, flow: "STANDARD" },
  { extruder: RIGHT, side: "RIGHT", diameterMm: 0.4, flow: "STANDARD" },
];

function tray(unit: number, slot: number, label: string, extruder: number, look: Partial<Tray> & { material?: string | null }): Tray {
  const colours = look.colours ?? (look.colour ? [look.colour] : []);
  return {
    unit,
    slot,
    label,
    material: null,
    subType: null,
    colour: colours[0] ?? null,
    pattern: colours.length ? "SOLID" : null,
    transparency: colours.length ? "NONE" : null,
    remainingGrams: 0,
    gramsUnconfirmed: false,
    rfid: false,
    serial: null,
    extruders: [extruder],
    active: false,
    runout: false,
    typeId: null,
    colourName: null,
    ...look,
    colours,
  };
}

/* Trays as the canvas's "choose filament" dialog shows them: AMS A and B and the right spool holder feed the right nozzle, the HT units and the left holder the left one. */
function h2cTrays(): Tray[] {
  const petgHf = { material: "PETG", subType: "HF", typeId: FILAMENT_TYPE_IDS.petg };
  return [
    tray(0, 0, "A1", RIGHT, { ...petgHf, colour: "#2B2B2B", remainingGrams: 720, rfid: true, serial: "5F3D8925633343C29FB9A97FA9125971", colourName: colourName(FILAMENT_TYPE_IDS.petg, "#000000") }),
    tray(0, 1, "A2", RIGHT, { material: "PETG", subType: "Multi", colours: ["#14B8A6", "#8B5CF6"], pattern: "MULTI", remainingGrams: 640 }),
    tray(0, 2, "A3", RIGHT, { material: "PETG", subType: "Silk", colours: ["#F59E0B", "#E5484D"], pattern: "GRADIENT", remainingGrams: 580, gramsUnconfirmed: true }),
    tray(0, 3, "A4", RIGHT, { material: "PETG", subType: "透明", colour: "#3B82F6", transparency: "TRANSLUCENT", remainingGrams: 400 }),
    tray(1, 0, "B1", RIGHT, { ...petgHf, colour: "#A3A3A3", remainingGrams: 350 }),
    tray(1, 1, "B2", RIGHT, { material: "PLA", subType: "Basic", colour: "#F4A4A8", remainingGrams: 200 }),
    tray(1, 2, "B3", RIGHT, {}),
    tray(1, 3, "B4", RIGHT, { material: "PETG", subType: "透明", colour: "#FFFFFF", transparency: "TRANSPARENT", remainingGrams: 900 }),
    tray(128, 0, "HT-A", LEFT, { ...petgHf, colour: "#FDE68A", remainingGrams: 20 }),
    tray(129, 0, "HT-B", LEFT, { material: "PLA", subType: "Basic", colours: ["#14B8A6", "#8B5CF6"], pattern: "GRADIENT", remainingGrams: 500 }),
    tray(-1, 0, "Ext-L", LEFT, {}),
    tray(-1, 1, "Ext-R", RIGHT, {}),
  ];
}

const hotend = (label: string, place: HotendSlot["place"], extruder: number, diameterMm: number | null, flow: "STANDARD" | "HIGH" = "STANDARD"): HotendSlot => ({
  label,
  place,
  extruder,
  hotend: diameterMm === null ? null : { diameterMm, flow },
});

/* The rack swaps hotends on the right toolhead; the left one keeps its own. */
const HOTENDS: HotendSlot[] = [
  hotend("1", "RACK", RIGHT, null),
  hotend("2", "RACK", RIGHT, 0.4),
  hotend("3", "RACK", RIGHT, 0.4),
  hotend("4", "RACK", RIGHT, 0.4, "HIGH"),
  hotend("5", "RACK", RIGHT, 0.4),
  hotend("6", "RACK", RIGHT, 0.6),
  hotend("L", "TOOLHEAD", LEFT, 0.4),
  hotend("R", "TOOLHEAD", RIGHT, 0.4),
];

function h2c(n: number, over: Partial<Detail>): Detail {
  const base = PRINTERS.find((p) => p.name === "X2D-02")!;
  return structuredClone({
    ...base,
    id: id(150 + n),
    name: `H2C-0${n}`,
    modelId: "H2C",
    modelName: "Bambu Lab H2C",
    serial: `0948AB4C15001${String(n).padStart(2, "0")}`,
    host: `192.168.1.${120 + n}`,
    note: null,
    nozzles: NOZZLES,
    trays: h2cTrays(),
    amsUnits: [0, 1].map((unit) => ({ unit, kind: "AMS_2_PRO", humidityPercent: 38, temperatureC: 27, drying: null })),
    state: "AVAILABLE",
    stateSince: ago(30),
    reasons: [],
    job: null,
    ...over,
  } satisfies Detail);
}

const printing = ORDERS.find((o) => o.number === 41)!;
export const H2C_PRINTERS: Detail[] = [
  h2c(1, {
    state: "WORKING",
    job: { jobId: id(560), source: "PANEL", orderId: printing.id, orderNumber: 41, owner: printing.owner, fileName: printing.fileName, phase: "PRINTING", percent: 62, remainingSeconds: 64 * 60, outcome: null },
  }),
  h2c(2, { state: "CLEARING_REQUIRED", stateSince: ago(35) }),
  h2c(3, { stateSince: ago(42) }),
  h2c(4, { stateSince: ago(18) }),
  h2c(5, { stateSince: ago(125), maintenance: { since: ago(60), by: { id: id(3), name: "王工", avatarUrl: null }, reason: "更换热床" } }),
];
PRINTERS.push(...H2C_PRINTERS);

/** The panel's pick for each idle printer: the longest-idle one gets the first order in line. */
export function suggestions(): components["schemas"]["Suggestion"][] {
  const first = ORDERS.filter((o) => o.status === "QUEUED").sort((a, b) => (a.queue?.position ?? 0) - (b.queue?.position ?? 0))[0];
  const idle = PRINTERS.filter((p) => p.state === "AVAILABLE" && !p.maintenance && p.modelId === first?.plate.modelId).sort((a, b) => a.stateSince.localeCompare(b.stateSince))[0];
  return first && idle ? [{ printerId: idle.id, orderId: first.id }] : [];
}

const RULES: Options["mappingRules"] = {
  materialMismatch: "BLOCK",
  subTypeMismatch: "WARN",
  sameColourDeltaE: 5,
  similarColourDeltaE: 15,
  mismatchReasons: ["该颜色已用完", "相近色可接受", "申请者同意"],
};

/** GET /printers/:id/dispatch-options?orderId= or ?fileId=&plate=: the trays and hotends, and a proposed mapping with its checks. */
export function dispatchOptions(printerId: string, source: { orderId: string } | { fileId: string; plate: number }): Options | "not_found" | "not_available" {
  const printer = PRINTERS.find((p) => p.id === printerId);
  const order = "orderId" in source ? ORDERS.find((o) => o.id === source.orderId) : undefined;
  const plate = order?.plate ?? ("fileId" in source ? uploadedPlate(source.fileId, source.plate) : null);
  if (!printer || !plate) return "not_found";
  if (printer.state !== "AVAILABLE") return "not_available";
  const hotends = printer.modelId === "H2C" ? HOTENDS : [];
  const base: Omit<MappingInput, "mapping"> = {
    filaments: plate.filaments,
    plateNozzles: plate.nozzles,
    trays: printer.trays,
    nozzles: printer.nozzles,
    hotends,
    /* An upload without an order has no colour preference of its own; it is held to "similar". */
    colourPref: order?.colourPref ?? "SIMILAR",
    rules: RULES,
  };

  /* Each filament takes the closest-coloured tray its extruder reaches that does not block, in slot order. */
  const mapping: MappingInput["mapping"] = [];
  for (const f of plate.filaments) {
    const extruder = f.extruder ?? 1;
    const hotendLabel = hotends.length ? (hotends.find((h) => h.place === "TOOLHEAD" && h.extruder === extruder && extruder === LEFT) ?? hotends.find((h) => h.place === "RACK" && h.extruder === extruder && h.hotend?.diameterMm === 0.4 && h.hotend.flow === "STANDARD" && h.label !== "2"))?.label ?? null : null;
    const candidates = printer.trays
      .map((t) => ({ t, entry: { sliceSlot: f.slot, extruder, tray: { unit: t.unit, slot: t.slot }, hotend: hotendLabel } }))
      .filter(({ entry }) => worstResult(checkFilament({ ...base, mapping: [...mapping, entry] }, f)) !== "BLOCK")
      .sort((a, b) => colourDifference(f.colour, a.t.colour ?? "#000000") - colourDifference(f.colour, b.t.colour ?? "#000000"));
    if (candidates[0]) mapping.push(candidates[0].entry);
  }
  const proposal = mapping.map((entry) => ({
    entry: { ...entry, mismatchReason: null, reasonVisibleToApplicant: true },
    checks: checkFilament({ ...base, mapping }, plate.filaments.find((f) => f.slot === entry.sliceSlot)!),
  }));
  const ahead = order ? ORDERS.filter((o) => o.status === "QUEUED" && (o.queue?.position ?? 0) < (order.queue?.position ?? 0)).map((o) => o.id) : [];
  return {
    printerId,
    orderId: order?.id ?? null,
    fileId: "fileId" in source ? source.fileId : null,
    plate: plate.index,
    maintenance: !!printer.maintenance,
    feasible: proposal.length === plate.filaments.length,
    blockers: [],
    bedType: { reported: null, required: order?.bedType ?? "Textured PEI Plate", needsConfirmation: true },
    trays: printer.trays,
    hotends,
    mappingRules: RULES,
    proposal,
    safety: { verdict: "PASS", findings: [] },
    bypasses: ahead,
  };
}

/** POST /printers/:id/dispatch: the order leaves the queue and the printer starts preparing. */
export function dispatch(printerId: string, orderId: string): { commandId: string; printerId: string } | "conflict" {
  const printer = PRINTERS.find((p) => p.id === printerId);
  const order = ORDERS.find((o) => o.id === orderId);
  if (!printer || !order || printer.state !== "AVAILABLE" || order.status !== "QUEUED") return "conflict";
  const position = order.queue?.position ?? 0;
  for (const o of ORDERS) if (o.status === "QUEUED" && o.queue && o.queue.position > position) o.queue = { ...o.queue, position: o.queue.position - 1, ahead: o.queue.ahead - 1 };
  Object.assign(order, { status: "DISPATCHED", queue: null, printer: { id: printer.id, name: printer.name, state: "WORKING", reasons: [] } });
  printer.state = "WORKING";
  printer.stateSince = new Date().toISOString();
  printer.job = { jobId: crypto.randomUUID(), source: "PANEL", orderId: order.id, orderNumber: order.number, owner: order.owner, fileName: order.fileName, phase: "TRANSFERRING", percent: null, remainingSeconds: null, outcome: null };
  printer.version += 1;
  return { commandId: crypto.randomUUID(), printerId };
}

/** POST /printers/:id/print-file: an upload's plate goes to the printer without an order. */
export function printUpload(printerId: string, fileId: string, plate: number): { commandId: string; printerId: string } | "conflict" {
  const printer = PRINTERS.find((p) => p.id === printerId);
  const found = uploadedPlate(fileId, plate);
  if (!printer || !found || printer.state !== "AVAILABLE") return "conflict";
  printer.state = "WORKING";
  printer.stateSince = new Date().toISOString();
  printer.job = { jobId: crypto.randomUUID(), source: "PANEL", orderId: null, orderNumber: null, owner: null, fileName: found.name || undefined, phase: "TRANSFERRING", percent: null, remainingSeconds: null, outcome: null };
  printer.version += 1;
  return { commandId: crypto.randomUUID(), printerId };
}