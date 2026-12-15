import { describe, expect, it } from "vitest";
import type { components } from "../src/contract/api-client";
import { cardAlert, cardStatus, consoleStatus } from "../src/index";

type Card = components["schemas"]["PrinterCardFields"];
type Job = NonNullable<Card["job"]>;

const job = (phase: Job["phase"], source: Job["source"] = "PANEL"): Job => ({
  jobId: "0193a000-0000-7000-8000-0000000000aa",
  source,
  orderId: null,
  orderNumber: null,
  owner: null,
  phase,
  percent: null,
  remainingSeconds: null,
  outcome: null,
});

const card = (over: Partial<Card>): Pick<Card, "state" | "reasons" | "maintenance" | "job"> => ({
  state: "AVAILABLE",
  reasons: [],
  maintenance: null,
  job: null,
  ...over,
});

const maintenance = { since: "2026-12-10T06:00:00Z" };

describe("printer card status", () => {
  it.each([
    ["idle", card({}), "AVAILABLE"],
    ["sending the file", card({ state: "WORKING", job: job("TRANSFERRING") }), "PREPARING"],
    ["warming up", card({ state: "WORKING", job: job("PREPARING") }), "PREPARING"],
    ["printing", card({ state: "WORKING", job: job("PRINTING") }), "PRINTING"],
    ["paused", card({ state: "WORKING", job: job("PAUSED") }), "PAUSED"],
    ["printing something started on the printer", card({ state: "WORKING", job: job("PRINTING", "EXTERNAL") }), "EXTERNAL"],
    ["paused print started on the printer", card({ state: "WORKING", job: job("PAUSED", "EXTERNAL") }), "PAUSED"],
    ["paused for a runout, which is also an attention reason", card({ state: "ATTENTION", reasons: ["ERROR"], job: job("PAUSED") }), "PAUSED"],
    ["done, bed not cleared", card({ state: "CLEARING_REQUIRED", job: job("ENDED") }), "CLEARING"],
    ["offline beats everything", card({ state: "ATTENTION", reasons: ["OFFLINE"], job: job("PRINTING"), maintenance }), "OFFLINE"],
    ["file never arrived", card({ state: "ATTENTION", reasons: ["SEND_FAILED"] }), "ATTENTION"],
    ["result unknown with nothing running", card({ state: "ATTENTION", reasons: ["JUDGE"], job: job("ENDED") }), "ATTENTION"],
    ["in maintenance and idle", card({ maintenance }), "MAINTENANCE"],
    ["in maintenance while printing", card({ state: "WORKING", maintenance, job: job("PRINTING") }), "PRINTING"],
    ["in maintenance with the bed to clear", card({ state: "CLEARING_REQUIRED", maintenance, job: job("ENDED") }), "CLEARING"],
    ["attention outranks maintenance", card({ state: "ATTENTION", reasons: ["ERROR"], maintenance }), "ATTENTION"],
  ] as const)("%s", (_, input, expected) => {
    expect(cardStatus(input)).toBe(expected);
  });
});

describe("console list status", () => {
  it.each([
    ["paused for a runout shows as needing attention", card({ state: "ATTENTION", reasons: ["ERROR"], job: job("PAUSED") }), "ATTENTION"],
    ["offline stays offline", card({ state: "ATTENTION", reasons: ["OFFLINE", "ERROR"] }), "OFFLINE"],
    ["printing without problems", card({ state: "WORKING", job: job("PRINTING") }), "PRINTING"],
    ["in maintenance and idle", card({ maintenance }), "MAINTENANCE"],
  ] as const)("%s", (_, input, expected) => {
    expect(consoleStatus(input)).toBe(expected);
  });
});

describe("printer card alert", () => {
  const tray = (label: string, runout = false) => ({ unit: 0, slot: 0, label, colours: [], pattern: null, transparency: null, typeId: null, colourName: null, presetId: null, settingId: null, remainingGrams: 0, gramsUnconfirmed: false, rfid: false, serial: null, extruders: [1], active: false, runout });
  const error = { errorId: "e1", vendorCode: "0700 2000", channel: "hms", severity: "error" as const, message: "喷嘴堵塞", actions: [], raisedAt: "2026-12-10T06:00:00Z" };

  it("names the empty trays when paused for a runout", () => {
    expect(cardAlert({ reasons: ["ERROR"], pauseReason: "RUNOUT", trays: [tray("A1"), tray("A2", true)], activeErrors: [] })).toEqual({ kind: "runout", trays: ["A2"] });
  });
  it("shows the printer's error message", () => {
    expect(cardAlert({ reasons: ["ERROR"], pauseReason: "ERROR", trays: [], activeErrors: [error] })).toEqual({ kind: "error", message: "喷嘴堵塞", vendorCode: "0700 2000" });
  });
  it("ignores warnings and falls back to the attention reason", () => {
    expect(cardAlert({ reasons: ["SEND_FAILED"], pauseReason: null, trays: [], activeErrors: [{ ...error, severity: "warning" }] })).toEqual({ kind: "attention", reason: "SEND_FAILED" });
  });
  it("says nothing while offline; the label already does", () => {
    expect(cardAlert({ reasons: ["OFFLINE", "JUDGE"], pauseReason: null, trays: [], activeErrors: [error] })).toBeNull();
  });
  it("says nothing when all is well", () => {
    expect(cardAlert({ reasons: [], pauseReason: null, trays: [tray("A1")], activeErrors: [] })).toBeNull();
  });
});
