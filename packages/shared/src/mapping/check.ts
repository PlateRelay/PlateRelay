import type { components } from "../generated/api.js";
import { colourDifference } from "./colour.js";

/*
 * Checking a filament mapping after someone changed it, the same way the panel checks it when the print
 * is sent. Physical limits block and cannot be waived: the tray must reach the filament's extruder, hold
 * filament, sit on the right nozzle (or hotend, on machines with a hotend rack) and serve one filament
 * only. Material and sub-type follow the settings (block, warn, or for sub-types ignore). Colour warns
 * past the order's colour preference; too little filament left warns.
 */

type SliceFilament = components["schemas"]["SliceFilament"];
type Tray = components["schemas"]["Tray"];
type Nozzle = components["schemas"]["Nozzle"];
type HotendSlot = components["schemas"]["HotendSlot"];
type MappingEntry = components["schemas"]["MappingEntry"];
type MappingCheck = components["schemas"]["MappingCheck"];
type ColourPref = components["schemas"]["ColourPref"];
export type MappingRules = components["schemas"]["DispatchOptions"]["mappingRules"];
export type CheckResult = MappingCheck["result"];

export interface MappingInput {
  filaments: SliceFilament[];
  /** The nozzles the slice was made for. */
  plateNozzles: Nozzle[];
  trays: Tray[];
  /** The printer's nozzles; on machines with a hotend rack the chosen hotend counts instead. */
  nozzles: Nozzle[];
  hotends: HotendSlot[];
  mapping: Pick<MappingEntry, "sliceSlot" | "tray" | "extruder" | "hotend">[];
  colourPref: ColourPref;
  rules: MappingRules;
}

const same = (a: string | null | undefined, b: string | null | undefined) => (a ?? "").trim().toUpperCase() === (b ?? "").trim().toUpperCase();

function nozzleFits(want: Nozzle | undefined, diameterMm: number, flow: Nozzle["flow"]): boolean {
  if (!want) return true;
  return Math.abs(want.diameterMm - diameterMm) < 0.001 && (!want.flow || !flow || want.flow === flow);
}

/** Every check for one sliced filament, in rule order. A filament without a tray is blocked as empty. */
export function checkFilament(input: MappingInput, filament: SliceFilament): MappingCheck[] {
  const entry = input.mapping.find((e) => e.sliceSlot === filament.slot);
  const tray = entry && input.trays.find((t) => t.unit === entry.tray.unit && t.slot === entry.tray.slot);
  if (!entry || !tray) return [{ rule: "EMPTY", result: "BLOCK" }];
  const extruder = filament.extruder ?? entry.extruder ?? 1;
  const ok = (rule: MappingCheck["rule"], pass: boolean, fail: CheckResult = "BLOCK"): MappingCheck => ({ rule, result: pass ? "OK" : fail });

  const wanted = input.plateNozzles.find((n) => n.extruder === extruder);
  let nozzle = true;
  if (input.hotends.length > 0) {
    const slot = input.hotends.find((h) => h.label === entry.hotend);
    nozzle = !!slot?.hotend && slot.extruder === extruder && nozzleFits(wanted, slot.hotend.diameterMm, slot.hotend.flow);
  } else {
    const fitted = input.nozzles.find((n) => n.extruder === extruder);
    nozzle = !fitted || nozzleFits(wanted, fitted.diameterMm, fitted.flow);
  }

  const shared = input.mapping.some((e) => e.sliceSlot !== filament.slot && e.tray.unit === tray.unit && e.tray.slot === tray.slot);
  const subType =
    input.rules.subTypeMismatch === "IGNORE" || !filament.subType || !tray.subType || same(filament.subType, tray.subType) ? "OK" : input.rules.subTypeMismatch;
  const deltaE = tray.colour ? Math.round(colourDifference(filament.colour, tray.colour) * 10) / 10 : null;
  const limit = input.colourPref === "EXACT" ? input.rules.sameColourDeltaE : input.colourPref === "SIMILAR" ? input.rules.similarColourDeltaE : Infinity;

  return [
    ok("REACH", tray.extruders.length === 0 || tray.extruders.includes(extruder)),
    ok("EMPTY", !!tray.material && !tray.runout),
    ok("NOZZLE", nozzle),
    ok("DUPLICATE", !shared),
    ok("MATERIAL", same(filament.material, tray.material), input.rules.materialMismatch),
    { rule: "SUB_TYPE", result: subType },
    { rule: "COLOUR", result: deltaE === null || deltaE <= limit ? "OK" : "WARN", deltaE },
    ok("REMAINING", tray.remainingGrams >= filament.usedGrams, "WARN"),
  ];
}

/** The worst result among checks: BLOCK, then WARN, then OK. */
export function worstResult(checks: MappingCheck[]): CheckResult {
  return checks.some((c) => c.result === "BLOCK") ? "BLOCK" : checks.some((c) => c.result === "WARN") ? "WARN" : "OK";
}

/** Checks for every sliced filament, keyed by its slot. */
export function checkMapping(input: MappingInput): Map<number, MappingCheck[]> {
  return new Map(input.filaments.map((f) => [f.slot, checkFilament(input, f)]));
}
