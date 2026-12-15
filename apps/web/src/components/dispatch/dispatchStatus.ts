import { flushGrams, nozzleFits } from "@platerelay/shared";
import type { components } from "@platerelay/shared/api";

/*
 * What the print dialog says above the mapping cards, as Bambu Studio's print dialog does on machines with
 * an AB hotend rack, in its order: the rack reading or moving, no hotend that fits the slice, the printer
 * still working out its hotend plan or failing to, all of which stop sending; then notices that do not:
 * trays that may run short, blacklist and hardness warnings, and extra flush waste of the chosen hotends.
 */

type Options = components["schemas"]["DispatchOptions"];
type Plate = components["schemas"]["Plate"];
type Entry = components["schemas"]["MappingEntry"];
type Check = components["schemas"]["MappingCheck"];

export type Waiting = { kind: "plan" } | { kind: "reading"; current: number; total: number } | { kind: "moving" };
export type Stop = { kind: "planFailed"; error: string | null } | { kind: "noHotend"; advice: "setup" | "refresh" | "reslice" };
export type Notice = { kind: "remaining"; trays: string[] } | { kind: "compat"; check: Check } | { kind: "flush"; grams: number };

export interface DispatchStatus {
  waiting: Waiting | null;
  stop: Stop | null;
  notices: Notice[];
  /** Extra flush waste of the current hotends over the printer's plan, in grams; null when not known. */
  extraFlush: number | null;
}

/** Waste below this is not worth a notice (Studio shows two decimals). */
export const MIN_FLUSH_GRAMS = 0.005;

export function extraFlushGrams(options: Options, mapping: Entry[]): number | null {
  const plan = options.hotendPlan;
  if (!plan || plan.status !== "READY" || !plan.flush || plan.baseGrams === null) return null;
  const current = flushGrams({
    sequence: plan.flush.sequence,
    volumes: plan.flush.volumes,
    hotendOf: (slot) => mapping.find((e) => e.sliceSlot === slot)?.hotend ?? null,
    extruderOf: (label) => options.hotends.find((h) => h.label === label)?.extruder ?? null,
  });
  return current - plan.baseGrams;
}

/*
 * The rack only swaps hotends on its own extruder; there, some hotend on the rack or the toolhead must
 * have the slice's size and flow. The advice follows what is known about the rack.
 */
function noHotend(options: Options, plate: Plate): Stop | null {
  const rackExtruders = new Set(options.hotends.filter((h) => h.place === "RACK").map((h) => h.extruder));
  for (const extruder of rackExtruders) {
    if (!plate.filaments.some((f) => f.extruder === extruder)) continue;
    const wanted = plate.nozzles.find((n) => n.extruder === extruder);
    const fits = options.hotends.some((h) => h.extruder === extruder && h.hotend && nozzleFits(wanted, h.hotend.diameterMm, h.hotend.flow));
    if (fits) continue;
    const unknown = options.hotends.some((h) => h.extruder === extruder && h.hotend && !h.hotend.reliable);
    return { kind: "noHotend", advice: !options.hotendRack?.calibrated ? "setup" : unknown ? "refresh" : "reslice" };
  }
  return null;
}

export function dispatchStatus(options: Options, plate: Plate, mapping: Entry[], checks: Map<number, Check[]>): DispatchStatus {
  const rack = options.hotendRack;
  const plan = options.hotendPlan;
  let waiting: Waiting | null = null;
  let stop: Stop | null = null;
  if (rack?.status === "READING") waiting = { kind: "reading", current: rack.reading?.current ?? 1, total: rack.reading?.total ?? 1 };
  else if (rack && rack.status !== "IDLE") waiting = { kind: "moving" };
  else {
    stop = noHotend(options, plate);
    if (!stop && plan?.status === "PENDING") waiting = { kind: "plan" };
    else if (!stop && plan?.status === "FAILED") stop = { kind: "planFailed", error: plan.error };
  }

  const notices: Notice[] = [];
  const short: string[] = [];
  for (const f of plate.filaments) {
    if (!(checks.get(f.slot) ?? []).some((c) => c.rule === "REMAINING" && c.result === "NOTICE")) continue;
    const e = mapping.find((m) => m.sliceSlot === f.slot);
    const label = e && options.trays.find((t) => t.unit === e.tray.unit && t.slot === e.tray.slot)?.label;
    if (label && !short.includes(label)) short.push(label);
  }
  if (short.length) notices.push({ kind: "remaining", trays: short });
  const seen = new Set<string>();
  for (const f of plate.filaments) {
    for (const c of checks.get(f.slot) ?? []) {
      if ((c.rule !== "BLACKLIST" && c.rule !== "HARDNESS") || c.result !== "NOTICE") continue;
      const key = JSON.stringify(c.params ?? {});
      if (seen.has(key)) continue;
      seen.add(key);
      notices.push({ kind: "compat", check: c });
    }
  }
  const extra = waiting || stop ? null : extraFlushGrams(options, mapping);
  if (extra !== null && extra >= MIN_FLUSH_GRAMS) notices.push({ kind: "flush", grams: extra });
  return { waiting, stop, notices, extraFlush: extra };
}
