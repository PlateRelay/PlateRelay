import type { components } from "../generated/api.js";
import { colourDifference } from "./colour.js";
import { type BambuCompat, compatChecks } from "./compat.js";

/*
 * Checking a filament mapping after someone changed it, the same way the panel checks it when the print
 * is sent. Blocks cannot be waived: the tray must hold the sliced material, have filament in it, be
 * reachable from the filament's extruder (a unit whose binding is unknown is out of reach), and the nozzle
 * (or, on machines with a hotend rack, the chosen hotend) must have the sliced diameter and flow. Several
 * filaments may share a tray. Sub-type follows the settings and colour the order's colour wish; those
 * warnings need a reason. Too little filament left is only a notice, as in Bambu Studio. Given the printer
 * and data from Bambu Studio, the filament blacklist, the preset's extruder compatibility and nozzle
 * hardness are checked as Studio does (see compat.ts).
 */

type SliceFilament = components["schemas"]["SliceFilament"];
type Tray = components["schemas"]["Tray"];
type Nozzle = components["schemas"]["Nozzle"];
type HotendSlot = components["schemas"]["HotendSlot"];
type MappingEntry = components["schemas"]["MappingEntry"];
type MappingCheck = components["schemas"]["MappingCheck"];
type ColourPref = components["schemas"]["ColourPref"];
type AmsUnit = components["schemas"]["AmsUnit"];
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
  /** The printer and Bambu Studio's data; without it the blacklist and hardness are not checked. */
  printer?: { compat: BambuCompat; modelId: string; amsUnits: Pick<AmsUnit, "unit" | "kind">[]; filamentSwitch: boolean; calibMode?: string };
}

const same = (a: string | null | undefined, b: string | null | undefined) => (a ?? "").trim().toUpperCase() === (b ?? "").trim().toUpperCase();

/** Whether a nozzle or hotend of this size and flow serves what the slice asks for (nothing asked fits anything). */
export function nozzleFits(want: Pick<Nozzle, "diameterMm" | "flow"> | undefined, diameterMm: number, flow: Nozzle["flow"]): boolean {
  if (!want) return true;
  return Math.abs(want.diameterMm - diameterMm) < 0.001 && (!want.flow || !flow || want.flow === flow);
}

/** Every check for one sliced filament, in rule order. A filament without a tray is blocked as empty. */
export function checkFilament(input: MappingInput, filament: SliceFilament): MappingCheck[] {
  const entry = input.mapping.find((e) => e.sliceSlot === filament.slot);
  const tray = entry && input.trays.find((t) => t.unit === entry.tray.unit && t.slot === entry.tray.slot);
  if (!entry || !tray) return [{ rule: "EMPTY", result: "BLOCK" }];
  const extruder = filament.extruder ?? entry.extruder ?? 1;
  const check = (rule: MappingCheck["rule"], pass: boolean, fail: CheckResult = "BLOCK", params?: Record<string, unknown>): MappingCheck =>
    pass ? { rule, result: "OK" } : { rule, result: fail, ...(params ? { params } : {}) };

  const wanted = input.plateNozzles.find((n) => n.extruder === extruder);
  let nozzle = true;
  let used: Pick<Nozzle, "diameterMm" | "flow" | "material"> | null = null;
  if (input.hotends.length > 0) {
    const slot = input.hotends.find((h) => h.label === entry.hotend);
    nozzle = !!slot?.hotend && slot.extruder === extruder && nozzleFits(wanted, slot.hotend.diameterMm, slot.hotend.flow);
    used = slot?.hotend ?? null;
  } else {
    const fitted = input.nozzles.find((n) => n.extruder === extruder);
    nozzle = !fitted || nozzleFits(wanted, fitted.diameterMm, fitted.flow);
    used = fitted ?? null;
  }
  const p = input.printer;
  const compat =
    p && tray.material
      ? compatChecks({
          compat: p.compat,
          modelId: p.modelId,
          extruder,
          nozzle: used,
          hotend: input.hotends.length > 0 ? (entry.hotend ?? null) : null,
          tray,
          amsKind: tray.unit < 0 ? null : (p.amsUnits.find((u) => u.unit === tray.unit)?.kind ?? null),
          filamentSwitch: p.filamentSwitch,
          calibMode: p.calibMode,
        })
      : [];

  const subType =
    input.rules.subTypeMismatch === "IGNORE" || !filament.subType || !tray.subType || same(filament.subType, tray.subType) ? "OK" : input.rules.subTypeMismatch;
  const deltaE = tray.colour ? Math.round(colourDifference(filament.colour, tray.colour) * 10) / 10 : null;
  const limit = input.colourPref === "EXACT" ? input.rules.sameColourDeltaE : input.colourPref === "SIMILAR" ? input.rules.similarColourDeltaE : Infinity;

  return [
    check("REACH", tray.extruders.includes(extruder)),
    check("EMPTY", !!tray.material && !tray.runout),
    check("TYPE", same(filament.material, tray.material)),
    check("NOZZLE", nozzle),
    ...compat,
    { rule: "SUB_TYPE", result: subType },
    { rule: "COLOUR", result: deltaE === null || deltaE <= limit ? "OK" : "WARN", deltaE },
    check("REMAINING", tray.remainingGrams >= filament.usedGrams, "NOTICE", { leftGrams: tray.remainingGrams, needGrams: Math.ceil(filament.usedGrams) }),
  ];
}

const SEVERITY: Record<CheckResult, number> = { OK: 0, NOTICE: 1, WARN: 2, BLOCK: 3 };

/** The worst result among checks: BLOCK, then WARN (needs a reason), then NOTICE, then OK. */
export function worstResult(checks: MappingCheck[]): CheckResult {
  return checks.reduce<CheckResult>((worst, c) => (SEVERITY[c.result] > SEVERITY[worst] ? c.result : worst), "OK");
}

/** Checks for every sliced filament, keyed by its slot. */
export function checkMapping(input: MappingInput): Map<number, MappingCheck[]> {
  return new Map(input.filaments.map((f) => [f.slot, checkFilament(input, f)]));
}
