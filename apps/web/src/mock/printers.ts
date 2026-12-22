import type { components } from "@platerelay/shared/api";
import { modelIdOf } from "./modelIds";
import { OVERVIEW_PRINTERS } from "./overview";

/*
 * The printers with everything the detail page shows, built on the overview cards so both stay in step.
 * Changes made through the mock (maintenance, notes, deleting) change these objects in place.
 */

type Detail = components["schemas"]["PrinterDetail"];

const EXTRA: Record<string, { host: string; firmware: string; note: string | null; serial: string }> = {
  "X2D-01": { host: "192.168.1.103", firmware: "01.02.00.00", note: "B 区靠窗", serial: "0938AB4C1500101" },
  "H2D-01": { host: "192.168.1.104", firmware: "01.01.02.00", note: "放在 B 区靠窗位置。左喷嘴 11 月 12 日换过，换料前先清理料管。", serial: "0938AB4C1500123" },
  "P1S-02": { host: "192.168.1.105", firmware: "01.08.02.00", note: null, serial: "01P00A3B1200452" },
  "P1S-05": { host: "192.168.1.108", firmware: "01.08.02.00", note: "备用机", serial: "01P00A3B1200455" },
  "X2D-02": { host: "192.168.1.106", firmware: "01.02.00.00", note: null, serial: "0938AB4C1500102" },
  "P1S-03": { host: "192.168.1.107", firmware: "01.08.02.00", note: null, serial: "01P00A3B1200453" },
  "A1-03": { host: "192.168.1.111", firmware: "01.04.00.00", note: "A 区门口", serial: "03919A3B1200003" },
  "P1S-04": { host: "192.168.1.112", firmware: "01.08.02.00", note: null, serial: "01P00A3B1200454" },
  "X2D-03": { host: "192.168.1.109", firmware: "01.02.00.00", note: "电源线松动，待检修", serial: "0938AB4C1500103" },
  "X1C-01": { host: "192.168.1.113", firmware: "01.09.00.00", note: null, serial: "00M00A3B1200001" },
  "P1S-06": { host: "192.168.1.110", firmware: "01.08.02.00", note: null, serial: "01P00A3B1200456" },
  "A1-04": { host: "192.168.1.114", firmware: "01.04.00.00", note: null, serial: "03919A3B1200004" },
};

type Control = components["schemas"]["ControlSpec"];

/* What can be changed right now: settings whenever the printer is connected, pause or resume on a running job. */
function controlsFor(card: components["schemas"]["PrinterCard"]): Control[] {
  if (card.reasons?.includes("OFFLINE")) return [];
  const phase = card.job?.phase;
  const running = phase === "PRINTING" || phase === "PREPARING";
  const spec = (action: string, category: Control["category"], enabled = true, destructive = false): Control => ({ action, category, args: {}, destructive, enabled });
  return [
    spec("light", "LIGHT"),
    spec("set_temperature", "TEMPERATURE"),
    spec("set_fan", "FAN"),
    spec("set_speed", "SPEED", running || phase === "PAUSED"),
    spec("pause", "PAUSE", running),
    spec("resume", "RESUME", phase === "PAUSED"),
    spec("dry", "DRY"),
    spec("set_tray", "TRAY"),
  ];
}

const DAEMON = { id: "0193a000-0000-7000-8000-000000000a01", name: "B 区工控机", online: true, deleted: false };

export const PRINTERS: Detail[] = OVERVIEW_PRINTERS.map((card, i) => {
  const extra = EXTRA[card.name];
  return {
    ...card,
    openable: true,
    brand: "bambu",
    serial: extra.serial,
    host: extra.host,
    daemon: DAEMON,
    disabledAt: null,
    modelId: modelIdOf(card.modelName),
    firmware: extra.firmware,
    note: extra.note,
    createdAt: new Date(Date.UTC(2026, 10, 8 + (i % 3), 8)).toISOString(),
    bedType: "Textured PEI Plate",
    storage: [{ medium: "SD", present: true, writable: true, freeBytes: 12_000_000_000, jobTarget: true }],
    attention: (card.reasons ?? []).map((reason) => ({ reason, since: card.stateSince, jobId: card.job?.jobId ?? null, note: null })),
    controls: controlsFor(card),
    controlState: card.reasons?.includes("OFFLINE") ? { light: null, speed: null, fans: { part: null, aux: null, chamber: null } } : { light: true, speed: "STANDARD", fans: { part: 80, aux: 40, chamber: 30 } },
    amsUnits: [...new Set(card.trays.map((t) => t.unit))].filter((u) => u >= 0).map((u) => ({ unit: u, extruders: card.trays.find((t) => t.unit === u)?.extruders ?? [], kind: card.trays.some((t) => t.unit === u && t.label.startsWith("HT")) ? "AMS_HT" : "AMS_2_PRO", humidityPercent: 42 - u * 7, temperatureC: 27, drying: null })),
    accessCodeSetAt: "2026-11-08T08:00:00Z",
    version: 1,
  };
});

/** What the overview shows of each printer: the card fields only. */
/* The overview shows the printers drawn for it, not the ones added for other pages. */
export function cardsOf(staff: boolean): components["schemas"]["PrinterCard"][] {
  return PRINTERS.filter((p) => OVERVIEW_PRINTERS.some((c) => c.id === p.id)).map((p) => {
    const card: components["schemas"]["PrinterCard"] = {
      id: p.id,
      name: p.name,
      modelName: p.modelName,
      state: p.state,
      stateSince: p.stateSince,
      pauseReason: p.pauseReason,
      reasons: p.reasons,
      maintenance: p.maintenance,
      starred: p.starred,
      openToApplicants: p.openToApplicants,
      job: p.job,
      temps: p.temps,
      camera: p.camera,
      openable: staff,
      nozzles: p.nozzles,
      trays: p.trays,
      activeErrors: p.activeErrors,
      lastReportAt: p.lastReportAt,
      busy: p.busy ?? null,
    };
    return card;
  });
}

/** A running job blocks maintenance and deleting in the list, as the design shows. */
export const isBusy = (p: Detail) => !!p.job && ["TRANSFERRING", "PREPARING", "PRINTING", "PAUSED"].includes(p.job.phase);

type Job = components["schemas"]["Job"];
type Event = { id: string; kind: string; at: string; jobId: string | null; actor: components["schemas"]["Person"] | null; data: Record<string, unknown> };

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const person = (id: string, name: string) => ({ id, name, avatarUrl: null });
const ADMIN = person("0193a000-0000-7000-8000-000000000003", "王工");

/* Three finished jobs from yesterday and the week before, plus the current one; the same past for every printer. */
export function jobsOf(p: Detail): Job[] {
  const past: Job[] = [
    pastJob(p, 1, "云台底座.gcode.3mf", 27, "陈一帆", 21 * 60, "FINISHED"),
    pastJob(p, 2, "名牌.gcode.3mf", 22, "李想", 24 * 60, "FINISHED"),
    pastJob(p, 3, "电池仓盖.gcode.3mf", 19, "孙一鸣", 4 * 24 * 60, "FAILED"),
  ];
  return p.job ? [currentJob(p), ...past] : past;
}

export function jobById(id: string): Job | undefined {
  for (const p of PRINTERS) {
    const found = jobsOf(p).find((j) => j.id === id);
    if (found) return found;
  }
  return undefined;
}

function currentJob(p: Detail): Job {
  const j = p.job!;
  return {
    id: j.jobId,
    source: j.source,
    printer: { id: p.id, name: p.name },
    runIdentity: null,
    order: j.orderId && j.owner ? { id: j.orderId, number: j.orderNumber ?? 0, owner: j.owner, versionN: 1 } : null,
    attempt: j.orderId ? 1 : null,
    fileName: j.fileName ?? null,
    plateIndex: 1,
    phase: j.phase,
    pausedFrom: j.pausedFrom ?? null,
    pauseReason: p.pauseReason ?? null,
    outcome: j.outcome,
    failReason: null,
    observedAt: ago(52),
    dispatchedAt: j.source === "PANEL" ? ago(53) : null,
    startedAt: j.phase === "TRANSFERRING" ? null : ago(52),
    endedAt: j.outcome ? p.stateSince : null,
    lastProgress: null,
    parts: null,
    skippedParts: null,
    endPhoto: null,
  };
}

function pastJob(p: Detail, n: number, file: string, order: number, owner: string, minutesAgo: number, outcome: "FINISHED" | "FAILED"): Job {
  return {
    id: `${p.id.slice(0, -4)}${String(n).padStart(4, "0")}`.replace(/^(.{8})/, "0193b000"),
    source: "PANEL",
    printer: { id: p.id, name: p.name },
    runIdentity: null,
    order: { id: `0193a000-0000-7000-8000-${String(order).padStart(12, "0")}`, number: order, owner: person(`0193a000-0000-7000-8000-${String(900 + n).padStart(12, "0")}`, owner), versionN: 1 },
    attempt: 1,
    fileName: file,
    plateIndex: 1,
    phase: "ENDED",
    pausedFrom: null,
    pauseReason: null,
    outcome,
    failReason: outcome === "FAILED" ? "喷嘴堵塞" : null,
    observedAt: ago(minutesAgo + 90),
    dispatchedAt: ago(minutesAgo + 91),
    startedAt: ago(minutesAgo + 90),
    endedAt: ago(minutesAgo),
    lastProgress: null,
    parts: null,
    skippedParts: null,
    endPhoto: null,
  };
}

export function eventsOf(p: Detail): Event[] {
  const id = (n: number) => `${p.id.slice(0, -4)}e${String(n).padStart(3, "0")}`;
  const out: Event[] = [];
  if (p.pauseReason === "RUNOUT") out.push({ id: id(1), kind: "PAUSED", at: ago(8), jobId: p.job?.jobId ?? null, actor: null, data: { reason: "RUNOUT", tray: p.trays.find((t) => t.runout)?.label, vendorCode: "0700 2000" } });
  if (p.job) out.push({ id: id(2), kind: "JOB_STARTED", at: ago(52), jobId: p.job.jobId, actor: p.job.owner, data: { fileName: p.job.fileName, orderNumber: p.job.orderNumber } });
  out.push(
    { id: id(3), kind: "SETTING_CHANGED", at: ago(54), jobId: null, actor: ADMIN, data: { setting: "nozzle1", from: "215°C", to: "220°C" } },
    { id: id(4), kind: "BED_CLEARED", at: ago(20 * 60), jobId: null, actor: ADMIN, data: {} },
    { id: id(5), kind: "CONNECTION_UP", at: ago(26 * 60), jobId: null, actor: null, data: { downSeconds: 660 } },
    { id: id(6), kind: "JOB_ENDED", at: ago(21 * 60), jobId: null, actor: null, data: { fileName: "云台底座.gcode.3mf", orderNumber: 27, outcome: "FINISHED" } },
  );
  return out.sort((a, b) => b.at.localeCompare(a.at));
}