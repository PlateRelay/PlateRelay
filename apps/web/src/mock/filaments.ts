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

/*
 * Bambu's colours carry Bambu's own names, as Bambu Studio lists them for each line; generic filament
 * just says the colour.
 */
const BAMBU: [string, [string, string][]][] = [
  [
    FILAMENT_TYPE_IDS.pla,
    [
      ["#FFFFFF", "玉石白"],
      ["#000000", "黑色"],
      ["#FF6A13", "橙色"],
      ["#0086D6", "青色"],
      ["#0A2989", "蓝色"],
      ["#00AE42", "拓竹绿"],
      ["#C12E1F", "红色"],
      ["#F4EE2A", "黄色"],
      ["#8E9089", "灰色"],
      ["#A6A9AA", "银色"],
      ["#5E43B7", "紫色"],
      ["#EC008C", "品红"],
    ],
  ],
  [
    FILAMENT_TYPE_IDS.petg,
    [
      ["#F75403", "橙色"],
      ["#002E96", "蓝色"],
      ["#1F79E5", "湖蓝"],
      ["#ADB1B2", "灰色"],
      ["#515151", "深灰"],
      ["#00AE42", "绿色"],
      ["#6EE53C", "柠檬绿"],
      ["#39541A", "丛林绿"],
      ["#000000", "黑色"],
      ["#875718", "花生棕"],
      ["#BC0900", "红色"],
      ["#FFFFFF", "白色"],
      ["#FFD00B", "黄色"],
      ["#F9DFB9", "奶油白"],
    ],
  ],
];
const GENERIC: [string, [string, string][]][] = [
  [
    id(20),
    [
      ["#FFFFFF", "白色"],
      ["#000000", "黑色"],
      ["#808080", "灰色"],
      ["#FF0000", "红色"],
      ["#0000FF", "蓝色"],
    ],
  ],
  [
    id(21),
    [
      ["#FFFFFF", "白色"],
      ["#000000", "黑色"],
    ],
  ],
];

let n = 0;
export const CATALOG: CatalogRow[] = [...BAMBU, ...GENERIC].flatMap(([typeId, colours]) => colours.map(([hex, name]) => row(++n, typeId, hex, name)));
