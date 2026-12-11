// Builds the built-in Bambu filament types and their colour cards from an installed Bambu Studio.
// Usage: node scripts/bambu-filaments.mjs <Bambu Studio filament profile dir>
//   Windows: %APPDATA%\BambuStudio\system\BBL\filament
// Writes data/filament-types/bambu.json.
import fs from "node:fs";
import path from "node:path";

const dir = process.argv[2];
if (!dir) throw new Error("give the Bambu Studio filament profile directory");
const out = path.join(import.meta.dirname, "..", "data", "filament-types", "bambu.json");

const read = (file) => JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
const profiles = new Map(fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => [f.slice(0, -5), f]));

/* A profile's value for a key, following "inherits" up to the generic profile that sets it. */
function setting(name, key) {
  for (let file = profiles.get(name), seen = 0; file && seen < 10; seen++) {
    const p = read(file);
    if (p[key] !== undefined && !(Array.isArray(p[key]) && p[key].length === 0)) return Array.isArray(p[key]) ? p[key][0] : p[key];
    file = p.inherits ? profiles.get(p.inherits) : undefined;
  }
  return undefined;
}

/* The "@base" profile of each Bambu filament id, e.g. GFG02 → "Bambu PETG HF @base". */
const bases = new Map();
for (const [name, file] of profiles) {
  if (!name.endsWith("@base")) continue;
  const p = read(file);
  if (p.filament_id && String(p.filament_vendor ?? "").includes("Bambu")) bases.set(p.filament_id, name);
}

const LANGS = { zh: "zh-CN", en: "en" };
const PATTERNS = { 单色: "SOLID", 渐变色: "GRADIENT", 多拼色: "MULTI" };
const codes = read("filaments_color_codes.json").data;
const types = new Map();
for (const c of codes) {
  let type = types.get(c.fila_id);
  if (!type) {
    const base = bases.get(c.fila_id);
    /*
     * "PETG HF" is PETG, sub-type HF. Support filaments ("Support for PLA/PETG") are not a sub-type: they
     * take the material their profile prints as, are marked support, and list the materials they pair with.
     */
    const support = base ? setting(base, "filament_is_support") === "1" : c.fila_type.startsWith("Support");
    const [first, ...others] = c.fila_type.split(" ");
    const material = support ? (base && setting(base, "filament_type")) || first : first;
    const pairsWith = support ? (/for (.+)$/i.exec(c.fila_type)?.[1].split("/") ?? []) : [];
    const temp = (key) => (base ? Number(setting(base, key)) || null : null);
    type = {
      brand: "Bambu",
      material,
      subType: support ? null : others.join(" ") || null,
      nozzleTempMin: temp("nozzle_temperature_range_low"),
      nozzleTempMax: temp("nozzle_temperature_range_high"),
      support,
      pairsWith,
      colours: [],
    };
    types.set(c.fila_id, type);
  }
  const colours = c.fila_color.map((x) => x.slice(0, 7).toUpperCase());
  if (type.colours.some((x) => x.colours.join() === colours.join())) continue;
  const names = Object.fromEntries(Object.entries(LANGS).flatMap(([from, to]) => (c.fila_color_name[from] ? [[to, c.fila_color_name[from]]] : [])));
  /* The colour's alpha says how see-through it is: 80 translucent, 00 fully transparent. */
  const alpha = c.fila_color[0].slice(7, 9).toUpperCase();
  type.colours.push({
    colour: colours[0],
    colours,
    pattern: PATTERNS[c.fila_color_type] ?? (colours.length > 1 ? "MULTI" : "SOLID"),
    transparency: alpha === "00" ? "TRANSPARENT" : alpha === "80" ? "TRANSLUCENT" : "NONE",
    names,
    /* The code an RFID spool reports in tray_id_name: the filament id without "GF", then the colour code. */
    code: `${c.fila_id.slice(2)}-${c.color_code}`,
  });
}

fs.mkdirSync(path.dirname(out), { recursive: true });
const list = [...types.values()].sort((a, b) => `${a.material} ${a.subType ?? ""}`.localeCompare(`${b.material} ${b.subType ?? ""}`));
fs.writeFileSync(out, `${JSON.stringify(list, null, 2)}\n`);
console.log(`${list.length} types, ${list.reduce((n, t) => n + t.colours.length, 0)} colours → ${path.relative(process.cwd(), out)}`);
