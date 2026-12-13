import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { components } from "../src/generated/api.js";
import { type BambuCompat, type CompatInput, compatChecks, compatMessage } from "../src/mapping/compat.js";

/* The data generated from Bambu Studio's resources, as shipped. */
const compat = JSON.parse(readFileSync(join(import.meta.dirname, "..", "data", "bambu-compat.json"), "utf8")) as BambuCompat;

type Tray = components["schemas"]["Tray"];
const tray = (over: Partial<Tray> = {}): Tray => ({
  unit: 0,
  slot: 0,
  label: "A1",
  material: "PLA",
  subType: null,
  colour: "#FFFFFF",
  colours: ["#FFFFFF"],
  pattern: "SOLID",
  transparency: "NONE",
  remainingGrams: 500,
  gramsUnconfirmed: false,
  rfid: true,
  serial: null,
  extruders: [2],
  active: false,
  runout: false,
  typeId: null,
  colourName: null,
  presetId: "GFA00",
  settingId: null,
  ...over,
});

const run = (over: Partial<CompatInput> = {}) =>
  compatChecks({
    compat,
    modelId: "O1C2",
    extruder: 2,
    nozzle: { diameterMm: 0.4, flow: "STANDARD", material: "HARDENED" },
    hotend: "3",
    tray: tray(),
    amsKind: "AMS_2_PRO",
    filamentSwitch: false,
    ...over,
  });
const blacklist = (over: Partial<CompatInput> = {}) => run(over).filter((c) => c.rule === "BLACKLIST");
const message = (code: unknown) => (typeof code === "string" ? compat.messages[code]?.en : undefined);

describe("filament blacklist, as Bambu Studio checks it", () => {
  it("passes an ordinary filament", () => {
    expect(blacklist()).toEqual([{ rule: "BLACKLIST", result: "OK" }]);
  });

  it("blocks TPU in an AMS but only notes it on an external spool", () => {
    const tpu = { material: "TPU", presetId: "GFU01" };
    const inAms = blacklist({ tray: tray(tpu) });
    expect(inAms.some((c) => c.result === "BLOCK" && message(c.params?.code) === "TPU is not supported by AMS.")).toBe(true);
    const outside = blacklist({ tray: tray({ ...tpu, unit: -1, label: "Ext-R" }), amsKind: null });
    expect(outside.every((c) => c.result !== "BLOCK")).toBe(true);
    expect(outside.some((c) => message(c.params?.code)?.startsWith("Please cold pull"))).toBe(true);
  });

  it("keeps only the strongest rule of a group, and tells Bambu from third-party filament", () => {
    const bambu = blacklist({ tray: tray({ material: "PET-CF", presetId: "GFT01" }), amsKind: "AMS" });
    expect(bambu.map((c) => [c.result, message(c.params?.code)?.startsWith("{{type}} does not support")])).toEqual([["BLOCK", true]]);
    expect(bambu[0].params?.values).toMatchObject({ type: "PET-CF", ams: "AMS-A" });
    const other = blacklist({ tray: tray({ material: "PET-CF", presetId: null }), amsKind: "AMS" });
    expect(other.map((c) => [c.result, message(c.params?.code)?.startsWith("Use {{type}} in {{ams}}")])).toEqual([["NOTICE", true]]);
  });

  it("blocks a filament the printer's preset does not allow on that extruder", () => {
    const tpu = { material: "TPU", presetId: "GFU99", unit: -1, label: "Ext-L" };
    const left = blacklist({ tray: tray(tpu), amsKind: null, extruder: 1 });
    expect(left).toContainEqual(expect.objectContaining({ result: "BLOCK", params: expect.objectContaining({ code: compat.codes.unsupported }) }));
    const right = blacklist({ tray: tray(tpu), amsKind: null, extruder: 2 });
    expect(right.some((c) => c.params?.code === compat.codes.unsupported)).toBe(false);
  });
});

describe("nozzle hardness", () => {
  const pa6cf = tray({ material: "PA6-CF", presetId: "GFN05" });
  const hardness = (material: "STAINLESS" | "HARDENED" | null) => run({ tray: pa6cf, nozzle: { diameterMm: 0.4, flow: "STANDARD", material } }).find((c) => c.rule === "HARDNESS");

  it("notes a nozzle softer than the tray's filament preset asks for", () => {
    expect(hardness("STAINLESS")).toMatchObject({ result: "NOTICE", params: { nozzleHrc: 20, requiredHrc: 40 } });
    expect(hardness("HARDENED")?.result).toBe("OK");
    expect(hardness(null)?.result).toBe("OK");
  });

  it("fills the message in either language", () => {
    const params = hardness("STAINLESS")?.params;
    const format = (k: string, v: string | number) => (k === "nozzle" ? `hotend ${v}` : k === "material" ? "stainless steel" : String(v));
    expect(compatMessage(compat, params, "en", format)).toBe(
      "The hardness of current material (Bambu PA6-CF) exceeds the hardness of hotend 3 (stainless steel). It may cause nozzle wear, leading to material leakage and unstable flow. Please exercise caution when using it.",
    );
    expect(compatMessage(compat, params, "zh-CN", format)).toContain("Bambu PA6-CF");
  });
});
