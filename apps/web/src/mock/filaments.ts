import type { components } from "@platerelay/shared/api";
import BAMBU from "@platerelay/shared/data/filament-types/bambu.json";

/*
 * Filament types: Bambu's built in with their colour cards, plus generic ones whose colours are just
 * named plainly. The catalog lists a few colours of some of them.
 */

type FilamentType = components["schemas"]["FilamentType"];
type FilamentColour = components["schemas"]["FilamentColour"];
type CatalogRow = components["schemas"]["CatalogRow"];

const id = (n: number) => `0193c000-0000-7000-8000-${String(n).padStart(12, "0")}`;

const builtin: FilamentType[] = (BAMBU as Omit<FilamentType, "id" | "origin" | "version">[]).map((t, i) => ({ ...t, id: id(i + 1), origin: "BUILTIN", version: 1 }));

const plain = (colour: string, zh: string, en: string): FilamentColour => ({ colour, colours: [colour], pattern: "SOLID", transparency: "NONE", names: { "zh-CN": zh, en }, code: null });
const BASIC = [plain("#FFFFFF", "白色", "White"), plain("#000000", "黑色", "Black"), plain("#808080", "灰色", "Gray"), plain("#FF0000", "红色", "Red"), plain("#0000FF", "蓝色", "Blue")];
const generic = (n: number, material: string, min: number, max: number): FilamentType => ({
  id: id(n),
  brand: null,
  material,
  subType: null,
  nozzleTempMin: min,
  nozzleTempMax: max,
  support: false,
  pairsWith: [],
  colours: BASIC,
  origin: "MANUAL",
  version: 1,
});

export const FILAMENT_TYPES: FilamentType[] = [...builtin, generic(200, "PLA", 190, 230), generic(201, "PETG", 220, 260), generic(202, "ABS", 240, 270), generic(203, "TPU", 200, 230)];

const find = (material: string, subType: string | null) => FILAMENT_TYPES.find((t) => t.brand === "Bambu" && t.material === material && t.subType === subType)!;
export const FILAMENT_TYPE_IDS = { pla: find("PLA", "Basic").id, petg: find("PETG", "HF").id };

/** A colour's name on its type's card: by the maker's code first, then by value. */
export function colourName(typeId: string | null, colour: string | null, code?: string | null): string | null {
  const card = FILAMENT_TYPES.find((t) => t.id === typeId)?.colours ?? [];
  const hit = (code && card.find((c) => c.code === code)) || card.find((c) => c.colour === colour?.slice(0, 7).toUpperCase());
  return hit ? (hit.names["zh-CN"] ?? Object.values(hit.names)[0] ?? null) : null;
}

let n = 0;
const row = (typeId: string, colour: string): CatalogRow => ({
  id: id(1000 + ++n),
  origin: "MANUAL",
  modelIds: [],
  type: FILAMENT_TYPES.find((x) => x.id === typeId)!,
  colour,
  colourName: null,
  loaded: true,
  hidden: false,
  sort: n,
  note: null,
  version: 1,
});

export const CATALOG: CatalogRow[] = [
  ...["#FFFFFF", "#000000", "#0086D6", "#00AE42", "#C12E1F"].map((c) => row(FILAMENT_TYPE_IDS.pla, c)),
  ...["#1F79E5", "#002E96", "#FFFFFF", "#515151"].map((c) => row(FILAMENT_TYPE_IDS.petg, c)),
  row(id(200), "#FFFFFF"),
];
