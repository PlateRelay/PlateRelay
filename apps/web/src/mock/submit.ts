import type { components } from "@platerelay/shared/api";
import { CATALOG } from "./filaments";
import { uploadedName, uploadedPlate } from "./files";
import { models } from "./models";
import { ORDERS } from "./orders";
import { PRINTERS } from "./printers";

/* The applicant's submit page: what this site has, the request form, login methods, and sending plates as orders. */

type Order = components["schemas"]["OrderSummary"];

export function resources(): components["schemas"]["Resources"] {
  const ms = models();
  return {
    printers: ms.map((m) => {
      const ps = PRINTERS.filter((p) => p.modelId === m.id && p.openToApplicants);
      return { modelId: m.id, modelName: ps[0]?.modelName ?? m.name, nozzles: ps[0]?.nozzles ?? [], count: ps.length, available: ps.filter((p) => p.state === "AVAILABLE").length, bedTypes: m.bedTypes };
    }).filter((p) => p.count > 0),
    catalog: CATALOG,
    wait: { minSeconds: 1800, maxSeconds: 3600 },
    bedTypes: [...new Set(ms.flatMap((m) => m.bedTypes))],
  };
}

export const FORM: components["schemas"]["Form"] = {
  versionId: "0193a000-0000-7000-8000-00000000f001",
  createdAt: "2026-11-08T08:00:00Z",
  fields: [{ id: "reason", label: "打印原因", type: "TEXTAREA", required: true, maxLength: 200 }],
};

export const IDENTITIES: components["schemas"]["LoginMethods"] = {
  hasPassword: true,
  providers: [{ providerId: "feishu", displayName: "飞书", iconUrl: null, required: new URLSearchParams(location.search).has("bind"), identity: null }],
};

let next = 200;

export function submit(body: { fileId: string; plates: number[]; colourPref: Order["colourPref"]; bedType: string | null }): Order[] | null {
  const template = ORDERS[0];
  const orders: Order[] = [];
  for (const index of body.plates) {
    const plate = uploadedPlate(body.fileId, index);
    if (!plate) return null;
    const order: Order = { ...template, fileName: uploadedName(body.fileId) ?? template.fileName, id: crypto.randomUUID(), number: next++, status: "PENDING_REVIEW", isMine: true, plate, colourPref: body.colourPref, bedType: body.bedType, submittedAt: new Date().toISOString(), queue: null, printer: null, progress: null, storageSlot: null };
    orders.push(order);
  }
  return orders;
}
