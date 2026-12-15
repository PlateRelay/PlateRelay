/*
 * Flush waste of a hotend plan, estimated as Bambu Studio does before printing: walk the slice's filament
 * change sequence, keep track of which filament each hotend last held, and add the flush volume from that
 * filament to the next whenever a hotend changes filament. Volumes are mm³ (already multiplied by the
 * slice's flush multiplier), indexed [extruder - 1][from slot - 1][to slot - 1]; grams = mm³ × 1.26 × 0.001.
 */

const GRAMS_PER_MM3 = 1.26 * 0.001;

export function flushGrams(input: {
  sequence: number[];
  volumes: number[][][];
  /** The hotend a filament slot prints with, or null when it has none. */
  hotendOf: (sliceSlot: number) => string | null;
  /** The extruder a hotend sits on. */
  extruderOf: (hotend: string) => number | null;
}): number {
  const held = new Map<string, number>();
  let total = 0;
  for (const slot of input.sequence) {
    const hotend = input.hotendOf(slot);
    if (!hotend) continue;
    const extruder = input.extruderOf(hotend);
    if (extruder === null) continue;
    const last = held.get(hotend);
    if (last !== undefined && last !== slot) total += input.volumes[extruder - 1]?.[last - 1]?.[slot - 1] ?? 0;
    held.set(hotend, slot);
  }
  return total * GRAMS_PER_MM3;
}
