import type { components } from "../generated/api.js";

/*
 * Whether a tray's filament may print on a nozzle, judged as Bambu Studio's print dialog does, from data
 * generated out of a Bambu Studio install (scripts/bambu-compat.mjs):
 *   - the filament blacklist: each rule matches on printer model, nozzle flow and size, AMS type, vendor,
 *     material, preset name and id, slot (AMS or external), extruder and the filament track switch.
 *     "prohibition" blocks; "critical_warning" and "warning" are notices. Of rules sharing a group only
 *     the highest priority one counts. Rules hidden from the pre-print check are left out.
 *   - on multi-extruder printers, what the filament's preset says about each extruder: not printable or
 *     an error level blocks, the warning levels are notices. Between this and the blacklist the stricter
 *     verdict wins, the blacklist on a tie.
 *   - nozzle hardness: a nozzle softer than the tray's filament preset asks for is a notice.
 * Messages are referred to by code with the values that fill them; the texts live in the same data.
 */

type Tray = components["schemas"]["Tray"];
type Nozzle = components["schemas"]["Nozzle"];
type MappingCheck = components["schemas"]["MappingCheck"];

export interface BambuCompat {
  studioProfiles: string;
  nozzleHrc: Partial<Record<NonNullable<Nozzle["material"]>, number>>;
  filaments: Record<string, { name: string; vendor: string; type: string; requiredHrc: number }>;
  printers: Record<string, { extruderIds: number[]; bowden: boolean[]; filaments: Record<string, { printable: boolean[]; levels: number[] }> }>;
  rules: BlacklistRule[];
  codes: { unsupported: string; critical: string; warning: string; criticalBowden: string; warningBowden: string; hardness: string };
  messages: Record<string, { en: string; "zh-CN": string }>;
}

interface BlacklistRule {
  code: string;
  action: "prohibition" | "critical_warning" | "warning";
  vendor?: string;
  type?: string;
  types?: string[];
  type_suffix?: string;
  name?: string;
  name_suffix?: string;
  filament_id_vec?: string[];
  slot?: "ams" | "ext";
  used_for_print_support?: boolean;
  used_for_print_object?: boolean;
  model_id?: string[];
  extruder_id?: number[];
  nozzle_flows?: string[];
  nozzle_diameters?: number[];
  ams_type_id?: number[];
  calib_mode?: string;
  has_filament_switch?: boolean;
  white_names?: string[];
  white_fila_ids?: string[];
  group?: string;
  priority?: number;
  hide_in?: string[];
  wiki?: string;
  wiki_by_model?: Record<string, string>;
}

export interface CompatInput {
  compat: BambuCompat;
  /** Bambu model id, e.g. "O1C2". */
  modelId: string;
  /** 1-based extruder as the slicer counts them. */
  extruder: number;
  /** The nozzle the filament prints with: the chosen hotend on rack machines, else the fitted nozzle. */
  nozzle: Pick<Nozzle, "diameterMm" | "flow" | "material"> | null;
  /** The rack hotend's label on machines with a hotend rack, else null (messages then name the extruder's nozzle). */
  hotend: string | null;
  tray: Tray;
  /** Model of the tray's AMS unit as the printer reports it (AMS, AMS_2_PRO, AMS_HT, AMS_LITE); null for external spools. */
  amsKind: string | null;
  filamentSwitch: boolean;
  /** Flow dynamics calibration mode sent with the print, e.g. "auto_pa"; empty when none. */
  calibMode?: string;
}

/* Studio's names for nozzle flows and AMS types. */
const FLOW: Record<NonNullable<Nozzle["flow"]>, string> = { STANDARD: "Standard", HIGH: "High Flow", TPU_HIGH: "TPU High Flow", E3D_HIGH: "E3D High Flow" };
const AMS_TYPE: Record<string, number> = { AMS: 1, AMS_LITE: 2, AMS_2_PRO: 3, AMS_HT: 4 };
const SEVERITY = { warning: 1, critical_warning: 2, prohibition: 3 } as const;

type Action = BlacklistRule["action"];
type Item = { action: Action; code: string; group: string; priority: number; hidden: boolean; wiki: string | null };

const lower = (s: string | undefined | null) => (s ?? "").toLowerCase();

function blacklist(input: CompatInput, info: { id: string; name: string; type: string; vendor: string; deviceExtruder: number | undefined }): Item[] {
  const { compat, tray, nozzle } = input;
  const tagType = lower(info.type);
  const tagName = lower(info.name);
  const tagVendor = lower(info.vendor);
  const flow = nozzle?.flow ? FLOW[nozzle.flow] : "";
  const amsType = input.amsKind ? AMS_TYPE[input.amsKind] : undefined;
  const external = tray.unit < 0;
  const items: Item[] = [];

  for (const r of compat.rules) {
    if (r.model_id?.length && !r.model_id.includes(input.modelId)) continue;
    if (r.nozzle_flows?.length && !r.nozzle_flows.includes(flow)) continue;
    /* A rule scoped to nozzle sizes cannot be judged without the nozzle's size. */
    if (r.nozzle_diameters?.length && (!nozzle || !r.nozzle_diameters.some((d) => Math.abs(d - nozzle.diameterMm) < 1e-6))) continue;
    if (r.ams_type_id?.length && amsType !== undefined && !r.ams_type_id.includes(amsType)) continue;
    const vendor = lower(r.vendor);
    if (vendor && !((vendor === "bambu lab" && tagVendor === "bambu lab") || (vendor === "third party" && tagVendor !== "bambu lab"))) continue;
    if (r.calib_mode && lower(r.calib_mode) !== lower(input.calibMode)) continue;
    if (r.type && lower(r.type) !== tagType) continue;
    if (r.types?.length && !r.types.some((t) => lower(t) === tagType)) continue;
    if (r.type_suffix && !tagType.endsWith(lower(r.type_suffix))) continue;
    if (r.name && lower(r.name) !== tagName) continue;
    if (r.name_suffix && !tagName.endsWith(lower(r.name_suffix))) continue;
    if (r.filament_id_vec?.length && !r.filament_id_vec.includes(info.id)) continue;
    /* The slice's support and object use is not known here, so rules that ask for it never match. */
    if (r.used_for_print_support !== undefined || r.used_for_print_object !== undefined) continue;
    if (r.has_filament_switch !== undefined && r.has_filament_switch !== input.filamentSwitch) continue;
    if (r.slot && (r.slot === "ext") !== external) continue;
    if (r.extruder_id?.length && info.deviceExtruder !== undefined && !r.extruder_id.includes(info.deviceExtruder)) continue;
    if (r.white_names?.length && tagName && r.white_names.some((w) => tagName.includes(lower(w)))) continue;
    if (r.white_fila_ids?.length && info.id && r.white_fila_ids.includes(info.id)) continue;

    const group = r.group ?? "";
    const priority = r.priority ?? 0;
    if (group) {
      if (items.some((i) => i.group === group && i.priority >= priority)) continue;
      for (let i = items.length - 1; i >= 0; i--) if (items[i].group === group) items.splice(i, 1);
    }
    items.push({ action: r.action, code: r.code, group, priority, hidden: !!r.hide_in?.includes("pre_check"), wiki: r.wiki_by_model?.[input.modelId] ?? r.wiki ?? null });
  }
  return items;
}

function presetVerdict(input: CompatInput, id: string): Item[] {
  const printer = input.compat.printers[input.modelId];
  const idx = input.extruder - 1;
  if (!printer || printer.extruderIds.length < 2 || idx < 0 || idx >= printer.extruderIds.length) return [];
  const row = printer.filaments[id];
  if (!row) return [];
  const { codes } = input.compat;
  const item = (action: Action, code: string): Item[] => [{ action, code, group: "", priority: 0, hidden: false, wiki: null }];
  if (!row.printable[idx]) return item("prohibition", codes.unsupported);
  const bowden = !!printer.bowden[idx];
  switch (row.levels[idx]) {
    case 1:
      return item("prohibition", codes.unsupported);
    case 2:
      return item("warning", bowden ? codes.criticalBowden : codes.critical);
    case 3:
      return item("warning", bowden ? codes.warningBowden : codes.warning);
    default:
      return [];
  }
}

const maxSeverity = (items: Item[]) => Math.max(0, ...items.map((i) => SEVERITY[i.action]));

/** The blacklist and preset checks (rule BLACKLIST, one per message) and the hardness check for one tray on one nozzle. */
export function compatChecks(input: CompatInput): MappingCheck[] {
  const { compat, tray, nozzle } = input;
  const id = tray.presetId ?? "";
  const known = id ? compat.filaments[id] : undefined;
  const info = {
    id,
    name: known?.name ?? "",
    type: tray.material ?? "",
    vendor: known?.vendor ?? "",
    deviceExtruder: compat.printers[input.modelId]?.extruderIds[input.extruder - 1],
  };
  const fromList = blacklist(input, info);
  const fromPreset = presetVerdict(input, id);
  const chosen = fromList.length === 0 ? fromPreset : fromPreset.length === 0 || maxSeverity(fromList) >= maxSeverity(fromPreset) ? fromList : fromPreset;

  const values = {
    filament: info.name || info.type,
    name: info.name,
    type: info.type,
    ams: tray.unit < 0 ? "" : `AMS-${tray.label.replace(/\d+$/, "")}`,
    diameter: nozzle ? `${nozzle.diameterMm}mm` : "",
    extruder: input.extruder,
  };
  const checks: MappingCheck[] = [];

  const nozzleHrc = nozzle?.material ? compat.nozzleHrc[nozzle.material] : undefined;
  const requiredHrc = known?.requiredHrc ?? 0;
  checks.push(
    nozzleHrc === undefined || Math.abs(nozzleHrc) >= Math.abs(requiredHrc)
      ? { rule: "HARDNESS", result: "OK" }
      : { rule: "HARDNESS", result: "NOTICE", params: { code: compat.codes.hardness, values: { filament: values.filament, nozzle: input.hotend ?? input.extruder, material: nozzle!.material }, nozzleHrc, requiredHrc } },
  );

  const shown = chosen.filter((i) => !i.hidden);
  if (shown.length === 0) checks.push({ rule: "BLACKLIST", result: "OK" });
  for (const i of shown) {
    checks.push({ rule: "BLACKLIST", result: i.action === "prohibition" ? "BLOCK" : "NOTICE", params: { code: i.code, values, ...(i.wiki ? { wiki: i.wiki } : {}) } });
  }
  return checks;
}

/**
 * A check's message in a language, filled with its values. `format` names what depends on the language:
 * `extruder` (a number), `nozzle` (a hotend label, or the extruder number) and `material` (a nozzle material).
 */
export function compatMessage(
  compat: BambuCompat,
  params: Record<string, unknown> | undefined,
  lang: "en" | "zh-CN",
  format: (key: "extruder" | "nozzle" | "material", value: string | number) => string,
): string | null {
  const code = typeof params?.code === "string" ? params.code : null;
  const text = code ? compat.messages[code]?.[lang] : undefined;
  if (!text) return null;
  const values = (params?.values ?? {}) as Record<string, string | number | null>;
  return text.replace(/\{\{(\w+)\}\}/g, (_, k: string) => {
    const v = values[k];
    if (v === null || v === undefined) return "";
    return k === "extruder" || k === "nozzle" || k === "material" ? format(k, v) : String(v);
  });
}
