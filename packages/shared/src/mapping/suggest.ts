import type { components } from "../generated/api.js";
import type { MappingInput } from "./check.js";
import { studioColourDistance } from "./colour.js";

/*
 * The trays a print opens with, worked out as Bambu Studio's automatic mapping does (its legacy greedy
 * matcher), so operators see what Studio would pick:
 *   - each extruder is matched on its own, with only the trays bound to it; external spools join only
 *     when that side has no AMS. With a filament track switch both sides are matched together and
 *     external spools are left out. A single-extruder printer uses its AMS, or its external spool when it
 *     has none.
 *   - a tray qualifies only with the same material. Distance = colour distance (DeltaE76 with alpha,
 *     clamped to 1000) + 10000 when only the preset id matches or 20000 when only the material does +
 *     2000 for a multi-colour spool.
 *   - each round takes the closest pair of a free filament and a free tray; a tray already given out is
 *     reused only on an exact match, or when nothing free qualifies. Ties go to the matching preset id,
 *     then to the tray with less filament left.
 * Filaments nothing qualifies for get no tray.
 */

type SliceFilament = components["schemas"]["SliceFilament"];
type Tray = components["schemas"]["Tray"];
type Entry = MappingInput["mapping"][number];

const COLOUR_MAX = 1000;
const CLASS_OFFSET = 10000;
const TYPE_OFFSET = 20000;
const MISMATCH = 999999;
const MULTI_COLOUR_PENALTY = 2000;

/* Opacity of a tray as Studio reads it from the colour's alpha byte. */
const ALPHA = { NONE: 1, TRANSLUCENT: 0x80 / 255, TRANSPARENT: 0 } as const;

type Cell = { distance: number; typeMatch: boolean };

function distance(f: SliceFilament, t: Tray): Cell {
  const colour = Math.min(COLOUR_MAX, Math.max(0, studioColourDistance(f.colour, 1, t.colour!.slice(0, 7), ALPHA[t.transparency ?? "NONE"])));
  if ((f.material ?? "").toUpperCase() !== (t.material ?? "").toUpperCase()) return { distance: MISMATCH, typeMatch: false };
  let d = colour + (f.presetId && t.presetId && f.presetId === t.presetId ? CLASS_OFFSET : TYPE_OFFSET);
  if (t.colours.length > 1) d += MULTI_COLOUR_PENALTY;
  return { distance: d, typeMatch: true };
}

/** Studio's greedy rounds over one group of filaments and the trays they may use. */
function greedy(filaments: SliceFilament[], trays: Tray[]): Map<number, Tray> {
  const cells = filaments.map((f) => trays.map((t) => distance(f, t)));
  const idMatch = (i: number, j: number) => !!filaments[i].presetId && filaments[i].presetId === trays[j].presetId;
  /* Less left wins a tie, between trays of the filament's own preset with a known amount. */
  const byRemain = (i: number, cand: number, picked: number) =>
    idMatch(i, cand) && idMatch(i, picked) && trays[cand].remainingGrams > 0 && (trays[picked].remainingGrams === 0 || trays[cand].remainingGrams < trays[picked].remainingGrams);
  const pickedFilaments = new Set<number>();
  const pickedTrays = new Set<number>();
  const result = new Map<number, Tray>();

  for (let round = 0; round < filaments.length; round++) {
    let min = Number.MAX_SAFE_INTEGER;
    let pi = -1;
    let pj = -1;
    const consider = (i: number, j: number) => {
      const c = cells[i][j];
      if (!c.typeMatch) return;
      if (min > c.distance) {
        min = c.distance;
        pi = i;
        pj = j;
      } else if (min === c.distance && pi >= 0) {
        if ((!idMatch(pi, pj) && idMatch(i, j)) || byRemain(i, j, pj)) {
          pi = i;
          pj = j;
        }
      }
    };
    for (let i = 0; i < filaments.length; i++) {
      if (pickedFilaments.has(i)) continue;
      for (let j = 0; j < trays.length; j++) {
        if (pickedTrays.has(j)) {
          /* A tray already given out is taken again only for an exact match. */
          if (cells[i][j].typeMatch && cells[i][j].distance < 0.0001) {
            min = cells[i][j].distance;
            pi = i;
            pj = j;
          }
          continue;
        }
        consider(i, j);
      }
      /* Nothing free qualified so far this round: fall back to trays already given out. */
      if (pi < 0 || pj < 0) for (let j = 0; j < trays.length; j++) consider(i, j);
    }
    if (pi < 0 || pj < 0) continue;
    result.set(filaments[pi].slot, trays[pj]);
    pickedFilaments.add(pi);
    pickedTrays.add(pj);
  }
  return result;
}

/* Studio's slot order: AMS units by id, then the external spools. */
const order = (t: Tray) => (t.unit < 0 ? 100000 : t.unit * 100) + t.slot;

export function suggestMapping(input: { filaments: SliceFilament[]; trays: Tray[]; extruders: number[]; filamentSwitch: boolean }): Entry[] {
  const ready = input.trays.filter((t) => !!t.material && !!t.colour).sort((a, b) => order(a) - order(b));
  const ams = ready.filter((t) => t.unit >= 0);
  const external = ready.filter((t) => t.unit < 0);
  const extruderOf = (f: SliceFilament) => f.extruder ?? input.extruders[0] ?? 1;
  const groups: { filaments: SliceFilament[]; trays: Tray[] }[] = [];

  if (input.extruders.length <= 1) {
    groups.push({ filaments: input.filaments, trays: ams.length ? ams : external });
  } else if (input.filamentSwitch) {
    groups.push({ filaments: input.filaments, trays: ams.filter((t) => t.extruders.length > 0) });
  } else {
    for (const e of input.extruders) {
      const own = ams.filter((t) => t.extruders.includes(e));
      groups.push({
        filaments: input.filaments.filter((f) => extruderOf(f) === e),
        trays: [...own, ...(own.length ? [] : external.filter((t) => t.extruders.includes(e)))],
      });
    }
  }

  const entries: Entry[] = [];
  for (const g of groups) {
    for (const [slot, tray] of greedy(g.filaments, g.trays)) {
      const f = g.filaments.find((x) => x.slot === slot)!;
      entries.push({ sliceSlot: slot, extruder: extruderOf(f), tray: { unit: tray.unit, slot: tray.slot }, hotend: null });
    }
  }
  return entries.sort((a, b) => a.sliceSlot - b.sliceSlot);
}
