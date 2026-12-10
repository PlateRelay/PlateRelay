import type { components } from "@platerelay/shared/api";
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
};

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
    modelId: card.modelName?.split(" ").pop() ?? null,
    firmware: extra.firmware,
    note: extra.note,
    createdAt: new Date(Date.UTC(2026, 10, 8 + (i % 3), 8)).toISOString(),
    bedType: "Textured PEI Plate",
    storage: [{ medium: "sd", present: true, writable: true, freeBytes: 12_000_000_000 }],
    attention: (card.reasons ?? []).map((reason) => ({ reason, since: card.stateSince, jobId: card.job?.jobId ?? null, note: null })),
    controls: [],
    accessCodeSetAt: "2026-11-08T08:00:00Z",
    version: 1,
  };
});

/** What the overview shows of each printer: the card fields only. */
export function cardsOf(staff: boolean): components["schemas"]["PrinterCard"][] {
  return PRINTERS.map((p) => {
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
    };
    return card;
  });
}

/** A running job blocks maintenance and deleting in the list, as the design shows. */
export const isBusy = (p: Detail) => !!p.job && ["TRANSFERRING", "PREPARING", "PRINTING", "PAUSED"].includes(p.job.phase);
