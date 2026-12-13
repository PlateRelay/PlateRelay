import { describe, expect, it } from "vitest";
import type { components } from "../src/generated/api.js";
import { checkFilament, type MappingInput, worstResult } from "../src/mapping/check.js";
import { deltaE2000, studioColourDistance } from "../src/mapping/colour.js";
import { flushGrams } from "../src/mapping/flush.js";
import { suggestMapping } from "../src/mapping/suggest.js";

type Tray = components["schemas"]["Tray"];
type SliceFilament = components["schemas"]["SliceFilament"];

describe("colour difference", () => {
  it("matches the published CIEDE2000 test pairs", () => {
    expect(deltaE2000([50, 2.6772, -79.7751], [50, 0, -82.7485])).toBeCloseTo(2.0425, 4);
    expect(deltaE2000([50, -1.3802, -84.2814], [50, 0, -82.7485])).toBeCloseTo(1.0, 4);
    expect(deltaE2000([50, 2.5, 0], [73, 25, -18])).toBeCloseTo(27.1492, 4);
    expect(deltaE2000([2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514])).toBeCloseTo(0.9082, 4);
  });

  it("measures Bambu Studio's mapping distance with opacity", () => {
    expect(studioColourDistance("#000000", 1, "#000000", 1)).toBe(0);
    expect(studioColourDistance("#000000", 1, "#FFFFFF", 1)).toBeCloseTo(100, 1);
    expect(studioColourDistance("#FFFFFF", 1, "#FFFFFF", 0)).toBeCloseTo(100, 5);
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
  presetId: "GFG02",
  settingId: null,
  ...over,
});

const filament = (over: Partial<SliceFilament> = {}): SliceFilament => ({
  slot: 1,
  extruder: 2,
  material: "PETG",
  subType: "HF",
  colour: "#2B2B2B",
  usedGrams: 30,
  presetId: "GFG02",
  nozzleGroups: [],
  requiredHrc: null,
  ...over,
});

const input = (over: Partial<MappingInput> = {}): MappingInput => ({
  filaments: [filament()],
  plateNozzles: [{ extruder: 2, side: "RIGHT", diameterMm: 0.4, flow: "STANDARD", material: null }],
  trays: [tray()],
  nozzles: [{ extruder: 2, side: "RIGHT", diameterMm: 0.4, flow: "STANDARD", material: "HARDENED" }],
  hotends: [],
  mapping: [{ sliceSlot: 1, tray: { unit: 0, slot: 0 } }],
  colourPref: "SIMILAR",
  rules: { subTypeMismatch: "WARN", sameColourDeltaE: 5, similarColourDeltaE: 15, mismatchReasons: [] },
  ...over,
});

const results = (i: MappingInput) => Object.fromEntries(checkFilament(i, i.filaments[0]).map((c) => [c.rule, c.result]));

describe("mapping checks", () => {
  it("passes a matching tray", () => {
    expect(worstResult(checkFilament(input(), input().filaments[0]))).toBe("OK");
  });

  it("blocks a filament with no tray, an empty or run-out tray, and a different material", () => {
    expect(results(input({ mapping: [] }))).toEqual({ EMPTY: "BLOCK" });
    expect(results(input({ trays: [tray({ material: null })] })).EMPTY).toBe("BLOCK");
    expect(results(input({ trays: [tray({ runout: true })] })).EMPTY).toBe("BLOCK");
    expect(results(input({ trays: [tray({ material: "PLA" })] })).TYPE).toBe("BLOCK");
  });

  it("blocks a tray out of the filament's extruder's reach, or whose unit's binding is unknown", () => {
    expect(results(input({ trays: [tray({ extruders: [1] })] })).REACH).toBe("BLOCK");
    expect(results(input({ trays: [tray({ extruders: [] })] })).REACH).toBe("BLOCK");
  });

  it("lets two filaments share a tray", () => {
    const i = input({
      filaments: [filament(), filament({ slot: 2, usedGrams: 5 })],
      mapping: [
        { sliceSlot: 1, tray: { unit: 0, slot: 0 } },
        { sliceSlot: 2, tray: { unit: 0, slot: 0 } },
      ],
    });
    expect(worstResult(checkFilament(i, i.filaments[1]))).toBe("OK");
  });

  it("warns on sub-type per the settings and on colour past the order's wish", () => {
    expect(results(input({ trays: [tray({ subType: "Basic" })] })).SUB_TYPE).toBe("WARN");
    const ignore = input({ trays: [tray({ subType: "Basic" })] });
    ignore.rules.subTypeMismatch = "IGNORE";
    expect(results(ignore).SUB_TYPE).toBe("OK");
    const orange = { trays: [tray({ colour: "#F59E0B" })] };
    expect(results(input(orange)).COLOUR).toBe("WARN");
    expect(results(input({ ...orange, colourPref: "ANY" })).COLOUR).toBe("OK");
  });

  it("only notes too little filament left", () => {
    const checks = checkFilament(input({ trays: [tray({ remainingGrams: 20 })] }), filament());
    expect(checks.find((c) => c.rule === "REMAINING")).toEqual({ rule: "REMAINING", result: "NOTICE", params: { leftGrams: 20, needGrams: 30 } });
    expect(worstResult(checks)).toBe("NOTICE");
  });

  it("checks the nozzle, or the chosen hotend on machines with a rack", () => {
    expect(results(input({ nozzles: [{ extruder: 2, side: "RIGHT", diameterMm: 0.6, flow: "STANDARD", material: null }] })).NOZZLE).toBe("BLOCK");
    const rack = (diameterMm: number, hotend: string | null) =>
      input({
        hotends: [{ label: "3", place: "RACK", extruder: 2, hotend: { diameterMm, flow: "STANDARD", material: "HARDENED", wear: null, reliable: true, residue: null } }],
        mapping: [{ sliceSlot: 1, tray: { unit: 0, slot: 0 }, hotend }],
      });
    expect(results(rack(0.4, "3")).NOZZLE).toBe("OK");
    expect(results(rack(0.6, "3")).NOZZLE).toBe("BLOCK");
    expect(results(rack(0.4, null)).NOZZLE).toBe("BLOCK");
  });
});

describe("tray suggestion, as Bambu Studio maps", () => {
  const suggest = (filaments: SliceFilament[], trays: Tray[], extruders = [1, 2], filamentSwitch = false) =>
    suggestMapping({ filaments, trays, extruders, filamentSwitch }).map((e) => [e.sliceSlot, `${e.tray.unit}.${e.tray.slot}`]);

  it("keeps each filament to the trays bound to its extruder", () => {
    const trays = [tray({ slot: 0, extruders: [1], colour: "#2B2B2B", colours: ["#2B2B2B"] }), tray({ slot: 1, extruders: [2], colour: "#FF0000", colours: ["#FF0000"] })];
    expect(suggest([filament({ extruder: 2 })], trays)).toEqual([[1, "0.1"]]);
  });

  it("puts preset identity before colour, and multi-colour spools last", () => {
    const trays = [
      tray({ slot: 0, colour: "#2B2B2B", colours: ["#2B2B2B"], presetId: "GFG99" }),
      tray({ slot: 1, colour: "#FFFFFF", colours: ["#FFFFFF"], presetId: "GFG02" }),
    ];
    expect(suggest([filament()], trays)).toEqual([[1, "0.1"]]);
    const multi = [tray({ slot: 0, colours: ["#2B2B2B", "#FFFFFF"], pattern: "MULTI" }), tray({ slot: 1, colour: "#777777", colours: ["#777777"] })];
    expect(suggest([filament()], multi)).toEqual([[1, "0.1"]]);
  });

  it("leaves a filament without a tray when no material matches", () => {
    expect(suggest([filament({ material: "PLA" })], [tray()])).toEqual([]);
  });

  it("shares a tray only when nothing free is left", () => {
    expect(suggest([filament(), filament({ slot: 2 })], [tray()])).toEqual([
      [1, "0.0"],
      [2, "0.0"],
    ]);
  });

  it("breaks a tie with the tray that has less left", () => {
    const trays = [tray({ slot: 0, remainingGrams: 900 }), tray({ slot: 1, remainingGrams: 300 })];
    expect(suggest([filament()], trays)).toEqual([[1, "0.1"]]);
  });

  it("uses an external spool only on a side without an AMS", () => {
    const ext = tray({ unit: -1, slot: 0, extruders: [2] });
    expect(suggest([filament()], [ext, tray({ slot: 0, colour: "#FFFFFF", colours: ["#FFFFFF"] })])).toEqual([[1, "0.0"]]);
    expect(suggest([filament()], [ext])).toEqual([[1, "-1.0"]]);
  });
});

describe("flush waste", () => {
  it("adds the flush volume each time a hotend changes filament", () => {
    const volumes = [
      [
        [0, 100],
        [200, 0],
      ],
    ];
    const grams = flushGrams({ sequence: [1, 2, 1], volumes, hotendOf: () => "R", extruderOf: () => 1 });
    expect(grams).toBeCloseTo((200 + 100) * 1.26 * 0.001, 6);
    expect(flushGrams({ sequence: [1, 2, 1], volumes, hotendOf: (s) => (s === 1 ? "R" : "3"), extruderOf: () => 1 })).toBe(0);
  });
});
