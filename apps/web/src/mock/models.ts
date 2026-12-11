import type { components } from "@platerelay/shared/api";
import { PRINTERS } from "./printers";

/* Printer models as the panel lists them: what the adapter declares, counted from the mock printers, plus the event's choices. */

type Model = components["schemas"]["PrinterModel"];

const BAMBU_PLATES = ["Textured PEI Plate", "High Temp Plate", "Engineering Plate", "Cool Plate"];
const OPTIONS: Record<string, string[]> = { A1: ["Textured PEI Plate", "Cool Plate"] };
const CHOSEN: Record<string, { bedTypes: string[]; note: string | null; version: number }> = {
  X2D: { bedTypes: ["Textured PEI Plate", "High Temp Plate", "Engineering Plate"], note: null, version: 1 },
  H2D: { bedTypes: ["Textured PEI Plate", "High Temp Plate"], note: "大件优先", version: 1 },
  P1S: { bedTypes: BAMBU_PLATES, note: null, version: 1 },
};

export function models(): Model[] {
  const ids = [...new Set(PRINTERS.map((p) => p.modelId).filter((id): id is string => !!id))].sort();
  return ids.map((id) => {
    const printers = PRINTERS.filter((p) => p.modelId === id);
    const chosen = (CHOSEN[id] ??= { bedTypes: ["Textured PEI Plate"], note: null, version: 1 });
    return {
      id,
      name: id,
      brand: "bambu",
      printers: printers.length,
      nozzleDiameters: [...new Set(printers.flatMap((p) => p.nozzles.map((n) => n.diameterMm)))].sort(),
      bedTypeOptions: OPTIONS[id] ?? BAMBU_PLATES,
      ...chosen,
    };
  });
}

/** Replaces the plate set and note; null for an unknown model. */
export function updateModel(id: string, body: { version: number; bedTypes?: string[]; note?: string | null }): Model | "conflict" | "invalid" | null {
  const model = models().find((m) => m.id === id);
  if (!model) return null;
  const chosen = CHOSEN[id];
  if (body.version !== chosen.version) return "conflict";
  if (body.bedTypes?.some((b) => !model.bedTypeOptions.includes(b))) return "invalid";
  if (body.bedTypes) chosen.bedTypes = model.bedTypeOptions.filter((b) => body.bedTypes!.includes(b));
  if (body.note !== undefined) chosen.note = body.note || null;
  chosen.version += 1;
  return models().find((m) => m.id === id)!;
}
