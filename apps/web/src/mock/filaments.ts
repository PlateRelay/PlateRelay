import type { components } from "@platerelay/shared/api";

/* Filament types (brand, material, sub-type, nozzle range) and the catalog's colours for some of them. */

type FilamentType = components["schemas"]["FilamentType"];
type CatalogRow = components["schemas"]["CatalogRow"];

const id = (n: number) => `0193c000-0000-7000-8000-${String(n).padStart(12, "0")}`;

export const FILAMENT_TYPE_IDS = { pla: id(1), petg: id(5) };

const type = (n: number, brand: string | null, material: string, subType: string | null, min: number, max: number): FilamentType => ({
  id: id(n),
  brand,
  material,
  subType,
  nozzleTempMin: min,
  nozzleTempMax: max,
  origin: "MANUAL",
  version: 1,
});

export const FILAMENT_TYPES: FilamentType[] = [
  type(1, "Bambu", "PLA", "Basic", 190, 230),
  type(2, "Bambu", "PLA", "Matte", 190, 230),
  type(3, "Bambu", "PLA", "Silk", 200, 230),
  type(4, "Bambu", "PLA", "Metal", 200, 230),
  type(5, "Bambu", "PETG", "HF", 220, 270),
  type(6, "Bambu", "PETG", "Translucent", 220, 270),
  type(7, "Bambu", "ABS", null, 240, 270),
  type(8, "Bambu", "TPU", "95A HF", 200, 240),
  type(20, null, "PLA", null, 190, 230),
  type(21, null, "PETG", null, 220, 260),
  type(22, null, "ABS", null, 240, 270),
  type(23, null, "TPU", null, 200, 230),
];

const row = (n: number, typeId: string, colour: string, colourName: string): CatalogRow => ({
  id: id(100 + n),
  origin: "MANUAL",
  modelIds: [],
  type: FILAMENT_TYPES.find((x) => x.id === typeId)!,
  colour,
  colourName,
  loaded: true,
  hidden: false,
  sort: n,
  note: null,
  version: 1,
});

const PLA = FILAMENT_TYPE_IDS.pla;
const PETG = FILAMENT_TYPE_IDS.petg;
export const CATALOG: CatalogRow[] = [
  row(1, PLA, "#FFFFFF", "白色"),
  row(2, PLA, "#000000", "黑色"),
  row(3, PLA, "#F75403", "橙色"),
  row(4, PLA, "#1F79E5", "湖蓝"),
  row(5, PLA, "#00AE42", "绿色"),
  row(6, PLA, "#BC0900", "红色"),
  row(7, PLA, "#FEC600", "黄色"),
  row(8, PLA, "#ADB1B2", "灰色"),
  row(9, PETG, "#1F79E5", "湖蓝"),
  row(10, PETG, "#002E96", "深蓝"),
  row(11, PETG, "#FFFFFF", "白色"),
  row(12, PETG, "#515151", "深灰"),
];
