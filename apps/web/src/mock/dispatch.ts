import { checkFilament, flushGrams, type MappingInput, studioColourDistance, suggestMapping } from "@platerelay/shared";
import type { components } from "@platerelay/shared/api";
import { colourName, FILAMENT_TYPE_IDS } from "./filaments";
import { uploadedPlate } from "./files";
import { BAMBU_COMPAT } from "@/lib/bambuCompat";
import { ORDERS } from "./orders";
import { PRINTERS } from "./printers";

/*
 * Sending an order to a printer, as drawn on the canvas: five H2C printers (two idle, one printing, one
 * waiting for its bed to be cleared, one under maintenance) with an AB hotend rack, their trays, the
 * panel's suggestion, and dispatch options with the trays Bambu Studio would pick and the hotend plan a
 * printer would answer: the left toolhead's own hotend, on the right a rack hotend still holding the same
 * filament, else the first free one that fits.
 */

type Detail = components["schemas"]["PrinterDetail"];
type Tray = components["schemas"]["Tray"];
type HotendSlot = components["schemas"]["HotendSlot"];
type Options = components["schemas"]["DispatchOptions"];
type Plate = components["schemas"]["Plate"];

const id = (n: number) => `0193a000-0000-7000-8000-${String(n).padStart(12, "0")}`;
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

const LEFT = 1;
const RIGHT = 2;
const NOZZLES: Detail["nozzles"] = [
  { extruder: LEFT, side: "LEFT", diameterMm: 0.4, flow: "STANDARD", material: "HARDENED" },
  { extruder: RIGHT, side: "RIGHT", diameterMm: 0.4, flow: "STANDARD", material: "HARDENED" },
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
    presetId: null,
    settingId: null,
    ...look,
    colours,
  };
}

/* Trays as the canvas's "choose filament" dialog shows them: AMS A and B and the right spool holder feed the right nozzle, the HT units and the left holder the left one. */
function h2cTrays(): Tray[] {
  const petgHf = { material: "PETG", subType: "HF", typeId: FILAMENT_TYPE_IDS.petg, presetId: "GFG02" };
  return [
    tray(0, 0, "A1", RIGHT, { ...petgHf, colour: "#2B2B2B", remainingGrams: 720, rfid: true, serial: "5F3D8925633343C29FB9A97FA9125971", colourName: colourName(FILAMENT_TYPE_IDS.petg, "#000000") }),
    tray(0, 1, "A2", RIGHT, { material: "PETG", subType: "Multi", colours: ["#14B8A6", "#8B5CF6"], pattern: "MULTI", remainingGrams: 640 }),
    tray(0, 2, "A3", RIGHT, { material: "PETG", subType: "Silk", colours: ["#F59E0B", "#E5484D"], pattern: "GRADIENT", remainingGrams: 580, gramsUnconfirmed: true }),
    tray(0, 3, "A4", RIGHT, { material: "PETG", subType: "透明", colour: "#3B82F6", transparency: "TRANSLUCENT", remainingGrams: 400 }),
    tray(1, 0, "B1", RIGHT, { ...petgHf, colour: "#A3A3A3", remainingGrams: 350 }),
    tray(1, 1, "B2", RIGHT, { material: "PLA", subType: "Basic", colour: "#F4A4A8", remainingGrams: 200, presetId: "GFA00" }),
    tray(1, 2, "B3", RIGHT, {}),
    tray(1, 3, "B4", RIGHT, { material: "PETG", subType: "透明", colour: "#FFFFFF", transparency: "TRANSPARENT", remainingGrams: 900 }),
    tray(128, 0, "HT-A", LEFT, { ...petgHf, colour: "#FDE68A", remainingGrams: 20 }),
    tray(129, 0, "HT-B", LEFT, { material: "PLA", subType: "Basic", colours: ["#14B8A6", "#8B5CF6"], pattern: "GRADIENT", remainingGrams: 500, presetId: "GFA00" }),
    tray(-1, 0, "Ext-L", LEFT, {}),
    tray(-1, 1, "Ext-R", RIGHT, {}),
  ];
}

type Hotend = NonNullable<HotendSlot["hotend"]>;
const hotend = (label: string, place: HotendSlot["place"], extruder: number, fitted: Partial<Hotend> | null): HotendSlot => ({
  label,
  place,
  extruder,
  hotend: fitted && { diameterMm: 0.4, flow: "STANDARD", material: "HARDENED", wear: 0.1, reliable: true, residue: null, ...fitted },
});

/* The rack swaps hotends on the right toolhead; the left one keeps its own. Hotend 3 still holds A1's black, 5 a red PLA, L the yellow PETG. */
const HOTENDS: HotendSlot[] = [
  hotend("1", "RACK", RIGHT, null),
  hotend("2", "RACK", RIGHT, {}),
  hotend("3", "RACK", RIGHT, { residue: { presetId: "GFG02", colour: "#2B2B2B" } }),
  hotend("4", "RACK", RIGHT, { flow: "HIGH" }),
  hotend("5", "RACK", RIGHT, { residue: { presetId: "GFA00", colour: "#E5484D" } }),
  hotend("6", "RACK", RIGHT, { diameterMm: 0.6 }),
  hotend("L", "TOOLHEAD", LEFT, { residue: { presetId: "GFG02", colour: "#FDE68A" } }),
  hotend("R", "TOOLHEAD", RIGHT, {}),
];

function h2c(n: number, over: Partial<Detail>): Detail {
  const base = PRINTERS.find((p) => p.name === "X2D-02")!;
  return structuredClone({
    ...base,
    id: id(150 + n),
    name: `H2C-0${n}`,
    modelId: "O1C2",
    modelName: "Bambu Lab H2C",
    serial: `0948AB4C15001${String(n).padStart(2, "0")}`,
    host: `192.168.1.${120 + n}`,
    note: null,
    nozzles: NOZZLES,
    trays: h2cTrays(),
    amsUnits: [0, 1].map((unit) => ({ unit, kind: "AMS_2_PRO", extruders: [RIGHT], humidityPercent: 38, temperatureC: 27, drying: null })),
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
  subTypeMismatch: "WARN",
  sameColourDeltaE: 5,
  similarColourDeltaE: 15,
  mismatchReasons: ["该颜色已用完", "相近色可接受", "申请者同意"],
};

/* Mock slices change filament every layer, 1 → 2 → 1 …, with 200 mm³ to flush between the two. */
const FLUSH_VOLUMES = [0, 1].map(() => [
  [0, 200],
  [200, 0],
]);

/* A printer's answer to get_auto_nozzle_mapping for the slice's nozzle groups. */
function hotendPlan(plate: Plate, mapping: MappingInput["mapping"], trays: Tray[]): NonNullable<Options["hotendPlan"]> {
  const groups = [...new Set(plate.filaments.flatMap((f) => f.nozzleGroups))].sort((a, b) => a - b);
  const used = new Set<string>();
  const planned = groups.map((group) => {
    const members = plate.filaments.filter((f) => f.nozzleGroups.includes(group));
    const extruder = members[0]?.extruder ?? RIGHT;
    const nozzle = plate.nozzles.find((n) => n.extruder === extruder);
    const fits = HOTENDS.filter((h) => h.extruder === extruder && h.hotend && !used.has(h.label) && h.hotend.diameterMm === (nozzle?.diameterMm ?? 0.4) && (!nozzle?.flow || h.hotend.flow === nozzle.flow));
    const fed = members.map((f) => {
      const e = mapping.find((m) => m.sliceSlot === f.slot);
      return e && trays.find((t) => t.unit === e.tray.unit && t.slot === e.tray.slot);
    });
    const holding = fits.find((h) => fed.some((t) => t && h.hotend?.residue?.presetId === t.presetId && !!t.colour && !!h.hotend.residue.colour && studioColourDistance(t.colour, 1, h.hotend.residue.colour, 1) < 5));
    const chosen = holding ?? fits.find((h) => h.place === "RACK") ?? fits[0];
    if (chosen) used.add(chosen.label);
    return { group, extruder, diameterMm: nozzle?.diameterMm ?? 0.4, flow: nozzle?.flow ?? "STANDARD", sliceSlots: members.map((f) => f.slot), hotend: chosen?.label ?? null };
  });
  const slots = plate.filaments.map((f) => f.slot);
  const sequence = slots.length > 1 ? Array.from({ length: 6 }, (_, i) => slots[i % slots.length]) : slots;
  const hotendOf = (slot: number) => planned.find((g) => g.sliceSlots.includes(slot))?.hotend ?? null;
  const extruderOf = (label: string) => HOTENDS.find((h) => h.label === label)?.extruder ?? null;
  return {
    status: "READY",
    error: null,
    groups: planned,
    flush: { sequence, volumes: FLUSH_VOLUMES },
    baseGrams: flushGrams({ sequence, volumes: FLUSH_VOLUMES, hotendOf, extruderOf }),
  };
}

/*
 * The printer answers a plan a couple of seconds after it is asked, per printer, job and flow calibration
 * choice. H2C-04 first reads its six rack hotends, one a second, the first time it is asked.
 */
const asked = new Map<string, number>();
const PLAN_SECONDS = 2;
const RACK_HOTENDS = 6;
function rackAndPlan(printer: Detail, key: string, plan: NonNullable<Options["hotendPlan"]>): Pick<Options, "hotendRack" | "hotendPlan"> {
  const since = asked.get(key) ?? asked.set(key, Date.now()).get(key)!;
  const seconds = (Date.now() - since) / 1000;
  const reading = printer.name === "H2C-04" ? RACK_HOTENDS : 0;
  if (seconds < reading) {
    return { hotendRack: { status: "READING", reading: { current: Math.floor(seconds) + 1, total: reading }, calibrated: true }, hotendPlan: { ...plan, status: "PENDING", groups: [], baseGrams: null } };
  }
  const rack = { status: "IDLE" as const, reading: null, calibrated: true };
  if (seconds < reading + PLAN_SECONDS) return { hotendRack: rack, hotendPlan: { ...plan, status: "PENDING", groups: [], baseGrams: null } };
  return { hotendRack: rack, hotendPlan: plan };
}

/* What each model offers before a print: dual-nozzle machines have all three with "auto", others fewer. */
const ALL: Options["printOptions"]["bedLeveling"] = { choices: ["AUTO", "ON", "OFF"], default: "AUTO" };
const ON_OFF: Options["printOptions"]["bedLeveling"] = { choices: ["ON", "OFF"], default: "ON" };
function printOptions(modelId: string | null | undefined): Options["printOptions"] {
  if (modelId === "O1C2" || modelId === "O1D" || modelId === "N6") return { bedLeveling: ALL, flowCalibration: ALL, nozzleOffsetCalibration: ALL };
  if (modelId === "N1" || modelId === "N2S") return { bedLeveling: ALL, flowCalibration: ALL, nozzleOffsetCalibration: null };
  return { bedLeveling: ON_OFF, flowCalibration: ON_OFF, nozzleOffsetCalibration: null };
}

/** GET /printers/:id/dispatch-options?orderId= or ?fileId=&plate=: trays, hotends, the suggested mapping with its checks and the hotend plan. */
export function dispatchOptions(
  printerId: string,
  source: { orderId: string } | { fileId: string; plate: number },
  flowCalibration: string | null = null,
): Options | "not_found" | "not_available" {
  const printer = PRINTERS.find((p) => p.id === printerId);
  const order = "orderId" in source ? ORDERS.find((o) => o.id === source.orderId) : undefined;
  const plate = order?.plate ?? ("fileId" in source ? uploadedPlate(source.fileId, source.plate) : null);
  if (!printer || !plate) return "not_found";
  if (printer.state !== "AVAILABLE") return "not_available";
  const hotends = printer.modelId === "O1C2" ? HOTENDS : [];
  const base: Omit<MappingInput, "mapping"> = {
    filaments: plate.filaments,
    plateNozzles: plate.nozzles,
    trays: printer.trays,
    nozzles: printer.nozzles,
    hotends,
    /* An upload without an order has no colour preference of its own; it is held to "similar". */
    colourPref: order?.colourPref ?? "SIMILAR",
    rules: RULES,
    printer: printer.modelId ? { compat: BAMBU_COMPAT, modelId: printer.modelId, amsUnits: printer.amsUnits, filamentSwitch: false } : undefined,
  };

  const trays = suggestMapping({ filaments: plate.filaments, trays: printer.trays, extruders: printer.nozzles.map((n) => n.extruder), filamentSwitch: false });
  const state = hotends.length ? rackAndPlan(printer, `${printerId}:${JSON.stringify(source)}:${flowCalibration ?? ""}`, hotendPlan(plate, trays, printer.trays)) : { hotendRack: null, hotendPlan: null };
  const plan = state.hotendPlan;
  /* An extruder the rack does not serve has only its toolhead's hotend, plan or not. */
  const ownHotend = (extruder: number | null | undefined) =>
    hotends.some((h) => h.place === "RACK" && h.extruder === extruder) ? null : (hotends.find((h) => h.place === "TOOLHEAD" && h.extruder === extruder)?.label ?? null);
  const mapping = trays.map((e) => ({ ...e, hotend: plan?.groups.find((g) => g.sliceSlots.includes(e.sliceSlot))?.hotend ?? ownHotend(e.extruder) }));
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
    ...state,
    filamentSwitch: { installed: false, ready: false },
    notices: [],
    printOptions: printOptions(printer.modelId),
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
