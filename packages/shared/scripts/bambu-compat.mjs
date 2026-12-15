// Builds what the mapping check needs to judge filaments the way Bambu Studio's print dialog does, from a
// Bambu Studio resources directory (an install's "resources", or "resources" in the Bambu Studio source).
// Usage: node scripts/bambu-compat.mjs <Bambu Studio resources dir>
// Writes data/bambu-compat.json:
//   nozzleHrc    hardness (HRC) of each nozzle material
//   filaments    by Bambu filament id: preset name, vendor, type and the hardness it asks of a nozzle
//   printers     by model id: each slicer extruder's id on the device, which extruders are Bowden, and filaments a multi-extruder
//                model cannot or should not print on an extruder (Studio's filament_printable and
//                filament_extruder_compatibility for that model's printer presets)
//   rules        the filament blacklist, in Studio's order, each with a code and its messages
//   messages     by code: English and Simplified Chinese text with named placeholders
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.argv[2];
if (!root) throw new Error("give the Bambu Studio resources directory");
const out = path.join(import.meta.dirname, "..", "data", "bambu-compat.json");
const readJson = (...p) => JSON.parse(fs.readFileSync(path.join(root, ...p), "utf8"));

/* ---- Translations: Studio's gettext catalogue for Simplified Chinese. ---- */
function readMo(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32LE(0) !== 0x950412de) throw new Error(`${file} is not a little-endian .mo file`);
  const count = b.readUInt32LE(8);
  const ids = b.readUInt32LE(12);
  const strs = b.readUInt32LE(16);
  const at = (table, i) => b.toString("utf8", b.readUInt32LE(table + i * 8 + 4), b.readUInt32LE(table + i * 8 + 4) + b.readUInt32LE(table + i * 8));
  const map = new Map();
  for (let i = 0; i < count; i++) map.set(at(ids, i), at(strs, i));
  return map;
}
const zh = readMo(path.join(root, "i18n", "zh_CN", "BambuStudio.mo"));

/* ---- Presets: instantiated system presets, fully resolved through "inherits", sorted by name as Studio keeps them. ---- */
function presets(kind) {
  const dir = path.join(root, "profiles", "BBL", kind);
  const byName = new Map();
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    const p = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    byName.set(p.name ?? f.slice(0, -5), p);
  }
  const resolve = (p, seen = 0) => (p.inherits && byName.has(p.inherits) && seen < 20 ? { ...resolve(byName.get(p.inherits), seen + 1), ...p } : { ...p });
  return [...byName.values()]
    .filter((p) => p.instantiation === "true")
    .map((p) => resolve(p))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}
const first = (v, fallback) => (Array.isArray(v) ? (v.length ? v[0] : fallback) : (v ?? fallback));
const alias = (name) => name.replace(/\s*@.*$/, "");

const filamentPresets = presets("filament");
const machinePresets = presets("machine");

/* What Studio's get_filament_by_filament_id and get_required_hrc_by_filament_id return: the first preset with the id. */
const filaments = {};
for (const p of filamentPresets) {
  const id = first(p.filament_id);
  if (!id || filaments[id]) continue;
  filaments[id] = {
    name: alias(p.name),
    vendor: first(p.filament_vendor, ""),
    type: first(p.filament_type, ""),
    requiredHrc: Number(first(p.required_nozzle_HRC, 0)) || 0,
  };
}

/* Model id of each printer model, e.g. "Bambu Lab H2C" → "O1C2". */
const modelDir = path.join(root, "profiles", "BBL");
const modelIds = new Map();
for (const f of fs.readdirSync(modelDir).filter((f) => f.endsWith(".json"))) {
  const p = JSON.parse(fs.readFileSync(path.join(modelDir, f), "utf8"));
  if (p.type === "machine_model" && p.model_id) modelIds.set(p.name, p.model_id);
}
const machineModelDir = path.join(modelDir, "machine");
for (const f of fs.readdirSync(machineModelDir).filter((f) => f.endsWith(".json"))) {
  const p = JSON.parse(fs.readFileSync(path.join(machineModelDir, f), "utf8"));
  if (p.type === "machine_model" && p.model_id) modelIds.set(p.name, p.model_id);
}

const printers = {};
for (const m of machinePresets) {
  const modelId = modelIds.get(m.printer_model);
  if (!modelId) continue;
  const extruders = (m.nozzle_diameter ?? []).length || 1;
  const deviceIds = (m.physical_extruder_map ?? ["0"]).map(Number);
  const bowden = Array.from({ length: extruders }, (_, i) => (m.extruder_type ?? [])[i] === "Bowden");
  const printer = (printers[modelId] ??= { extruderIds: deviceIds, bowden, filaments: {}, presets: [] });
  printer.presets.push(m.name);
  if (JSON.stringify(printer.extruderIds) !== JSON.stringify(deviceIds)) throw new Error(`${modelId}: presets disagree on physical_extruder_map`);
  if (extruders < 2) continue;
  /* Studio only checks this on multi-extruder machines, with the first preset of the id made for this printer preset. */
  const seen = new Set();
  for (const p of filamentPresets) {
    const id = first(p.filament_id);
    if (!id || seen.has(id) || !(p.compatible_printers ?? []).includes(m.name)) continue;
    seen.add(id);
    const printable = Number(first(p.filament_printable, 3));
    const compat = Number(first(p.filament_extruder_compatibility, 0));
    const levels = Array.from({ length: extruders }, (_, i) => (compat >> (3 * i)) & 7);
    const row = { printable: Array.from({ length: extruders }, (_, i) => ((printable >> i) & 1) === 1), levels };
    if (row.printable.every(Boolean) && levels.every((l) => l === 0)) continue;
    const prev = printer.filaments[id];
    if (prev && JSON.stringify(prev) !== JSON.stringify(row)) throw new Error(`${modelId} ${id}: compatibility differs between nozzle sizes`);
    printer.filaments[id] = row;
  }
}
for (const p of Object.values(printers)) delete p.presets;

/* ---- Messages: Studio fills "%s" from the filament, the AMS unit or the nozzle size, depending on the message. ---- */
const SPECIAL = {
  "%s does not support %s printing, as filament may break in the bent PTFE tube above the toolhead.": ["type", "ams"],
  "%s has a risk of nozzle clogging when using 0.4mm high-flow nozzles. Use with caution.": ["name"],
  "%s filaments are hard and brittle and could break in AMS, and there is also a risk of nozzle clogging when using 0.4mm high-flow nozzles. Use with caution.": ["type"],
  "%s has a risk of nozzle clogging when using 0.4, 0.6, 0.8mm high-flow nozzles. Use with caution.": ["name"],
  "Use %s in %s with caution, as it may break in the bent PTFE tube above the toolhead.": ["type", "ams"],
  "PLA Glow may wear the %s first stage feeder. Use an external spool instead.": ["ams"],
  "%s filament may wear the %s feed inlet, has high feeding resistance. We recommend an external spool.": ["filament", "ams"],
  "%s filament is brittle and has high feeding resistance. Use caution when loading it through %s.": ["type", "ams"],
  "PPA-CF filament does not support %s feeding. Use an external spool instead.": ["ams"],
  "%s filament is brittle. Use %s feeding with caution.": ["filament", "ams"],
  "%s filament has a higher risk of clogging when printed with a 0.2mm hotend. Use another compatible hotend before printing.": ["name"],
  "%s may fail to load or unload due to the Filament Track Switch.": ["name"],
  /* Preset compatibility and nozzle hardness, which Studio words in its own code. */
  "%s is not supported by %s extruder.": ["filament", "extruder"],
  "There may be critical print quality issues when printing '%s' with %s extruder. Use with caution!": ["filament", "extruder"],
  "There may be print quality issues when printing '%s' with %s extruder. Use with caution.": ["filament", "extruder"],
  "There may be critical print quality issues when printing '%s' with %s Bowden extruder. Use with caution!": ["filament", "extruder"],
  "There may be print quality issues when printing '%s' with %s Bowden extruder. Use with caution.": ["filament", "extruder"],
  "The hardness of current material (%s) exceeds the hardness of %s (%s). It may cause nozzle wear, leading to material leakage and unstable flow. Please exercise caution when using it.": ["filament", "nozzle", "material"],
};
/* Anything else: the filament, then the nozzle size when there is a second placeholder. */
const argsOf = (text) => SPECIAL[text] ?? ["filament", "diameter"].slice(0, (text.match(/%s/g) ?? []).length);
const named = (text, args) => {
  let i = 0;
  return text.replace(/%s/g, () => `{{${args[i++]}}}`);
};

const messages = {};
const codeOf = (text) => {
  const code = crypto.createHash("sha1").update(text).digest("hex").slice(0, 10);
  if (!messages[code]) {
    const args = argsOf(text);
    const translated = zh.get(text);
    if (!translated) console.warn(`no Chinese text for: ${text}`);
    messages[code] = { en: named(text, args), "zh-CN": named(translated ?? text, args) };
  }
  return code;
};

const { blacklist } = readJson("printers", "filaments_blacklist.json");
const rules = blacklist.map(({ description, ...match }) => ({ ...match, code: codeOf(description) }));
const preset = {
  unsupported: codeOf("%s is not supported by %s extruder."),
  critical: codeOf("There may be critical print quality issues when printing '%s' with %s extruder. Use with caution!"),
  warning: codeOf("There may be print quality issues when printing '%s' with %s extruder. Use with caution."),
  criticalBowden: codeOf("There may be critical print quality issues when printing '%s' with %s Bowden extruder. Use with caution!"),
  warningBowden: codeOf("There may be print quality issues when printing '%s' with %s Bowden extruder. Use with caution."),
  hardness: codeOf("The hardness of current material (%s) exceeds the hardness of %s (%s). It may cause nozzle wear, leading to material leakage and unstable flow. Please exercise caution when using it."),
};

/* Nozzle hardness by our nozzle material names. */
const { nozzle_hrc: hrc } = readJson("info", "nozzle_info.json");
const nozzleHrc = { STAINLESS: hrc.stainless_steel, HARDENED: hrc.hardened_steel, TUNGSTEN_CARBIDE: hrc.tungsten_carbide };

const version = readJson("profiles", "BBL.json").version;
const data = { studioProfiles: version, nozzleHrc, filaments, printers, rules, codes: preset, messages };
fs.writeFileSync(out, `${JSON.stringify(data, null, 1)}\n`);
console.log(`wrote ${path.relative(process.cwd(), out)}: ${Object.keys(filaments).length} filaments, ${Object.keys(printers).length} models, ${rules.length} rules, ${Object.keys(messages).length} messages`);
