import { describe, expect, it } from "vitest";
import type { components } from "../src/generated/api.js";
import { deltaE2000 } from "../src/mapping/colour.js";
import { checkFilament, type MappingInput, worstResult } from "../src/mapping/check.js";

type Tray = components["schemas"]["Tray"];

describe("colour difference", () => {
  it("matches the published CIEDE2000 test pairs", () => {
    expect(deltaE2000([50, 2.6772, -79.7751], [50, 0, -82.7485])).toBeCloseTo(2.0425, 4);
    expect(deltaE2000([50, -1.3802, -84.2814], [50, 0, -82.7485])).toBeCloseTo(1.0, 4);
    expect(deltaE2000([50, 2.5, 0], [73, 25, -18])).toBeCloseTo(27.1492, 4);
    expect(deltaE2000([2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514])).toBeCloseTo(0.9082, 4);
  });
});

const tray = (over: Partial<Tray> = {}): Tray => ({
  unit: 0,
  slot: 0,
  label: "A1",
  material: "PETG",
  subType: "HF",
  colour: "#2B2B2B",
  colours: ["#2B2B2B"],
  pattern: "SOLID",
  transparency: "NONE",
  remainingGrams: 720,
  gramsUnconfirmed: false,
  rfid: false,
  serial: null,
  extruders: [2],
  active: false,
  runout: false,
  typeId: null,
  colourName: null,
  ...over,
});

const input = (over: Partial<MappingInput> = {}): MappingInput => ({
  filaments: [{ slot: 1, extruder: 2, material: "PETG", subType: "HF", colour: "#2B2B2B", usedGrams: 30 }],
  plateNozzles: [{ extruder: 2, side: "RIGHT", diameterMm: 0.4, flow: "STANDARD" }],
  trays: [tray()],
  nozzles: [{ extruder: 2, side: "RIGHT", diameterMm: 0.4, flow: "STANDARD" }],
  hotends: [],
  mapping: [{ sliceSlot: 1, tray: { unit: 0, slot: 0 } }],
  colourPref: "SIMILAR",
  rules: { materialMismatch: "BLOCK", subTypeMismatch: "WARN", sameColourDeltaE: 5, similarColourDeltaE: 15, mismatchReasons: [] },
  ...over,
});

const results = (i: MappingInput) => Object.fromEntries(checkFilament(i, i.filaments[0]).map((c) => [c.rule, c.result]));

describe("mapping checks", () => {
  it("passes a matching tray", () => {
    expect(worstResult(checkFilament(input(), input().filaments[0]))).toBe("OK");
  });

  it("blocks a filament with no tray, and an empty or run-out tray", () => {
    expect(results(input({ mapping: [] }))).toEqual({ EMPTY: "BLOCK" });
    expect(results(input({ trays: [tray({ material: null })] })).EMPTY).toBe("BLOCK");
    expect(results(input({ trays: [tray({ runout: true })] })).EMPTY).toBe("BLOCK");
  });

  it("blocks a tray the filament's extruder cannot reach", () => {
    expect(results(input({ trays: [tray({ extruders: [1] })] })).REACH).toBe("BLOCK");
  });

  it("blocks one tray feeding two filaments", () => {
    const i = input({
      filaments: [...input().filaments, { slot: 2, extruder: 2, material: "PETG", subType: "HF", colour: "#2B2B2B", usedGrams: 5 }],
      mapping: [
        { sliceSlot: 1, tray: { unit: 0, slot: 0 } },
        { sliceSlot: 2, tray: { unit: 0, slot: 0 } },
      ],
    });
    expect(results(i).DUPLICATE).toBe("BLOCK");
  });

  it("follows the settings for material and sub-type", () => {
    expect(results(input({ trays: [tray({ material: "PLA" })] })).MATERIAL).toBe("BLOCK");
    const warnMaterial = input({ trays: [tray({ material: "PLA" })] });
    warnMaterial.rules.materialMismatch = "WARN";
    expect(results(warnMaterial).MATERIAL).toBe("WARN");
    expect(results(input({ trays: [tray({ subType: "Basic" })] })).SUB_TYPE).toBe("WARN");
    const ignore = input({ trays: [tray({ subType: "Basic" })] });
    ignore.rules.subTypeMismatch = "IGNORE";
    expect(results(ignore).SUB_TYPE).toBe("OK");
  });

  it("warns on colour past the order's preference only", () => {
    const orange = { trays: [tray({ colour: "#F59E0B" })] };
    expect(results(input(orange)).COLOUR).toBe("WARN");
    expect(results(input({ ...orange, colourPref: "ANY" })).COLOUR).toBe("OK");
    expect(results(input({ trays: [tray({ colour: "#2E2E2E" })], colourPref: "EXACT" })).COLOUR).toBe("OK");
  });

  it("warns when the tray has less than the print uses", () => {
    expect(results(input({ trays: [tray({ remainingGrams: 20 })] })).REMAINING).toBe("WARN");
  });

  it("checks the nozzle, or the chosen hotend on machines with a rack", () => {
    expect(results(input({ nozzles: [{ extruder: 2, side: "RIGHT", diameterMm: 0.6, flow: "STANDARD" }] })).NOZZLE).toBe("BLOCK");
    const rack = (diameterMm: number, hotend: string | null) =>
      input({
        hotends: [{ label: "3", place: "RACK", extruder: 2, hotend: { diameterMm, flow: "STANDARD" } }],
        mapping: [{ sliceSlot: 1, tray: { unit: 0, slot: 0 }, hotend }],
      });
    expect(results(rack(0.4, "3")).NOZZLE).toBe("OK");
    expect(results(rack(0.6, "3")).NOZZLE).toBe("BLOCK");
    expect(results(rack(0.4, null)).NOZZLE).toBe("BLOCK");
  });
});
