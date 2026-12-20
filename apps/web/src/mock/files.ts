import type { components } from "@platerelay/shared/api";
import type { Uploader } from "@/lib/upload";
import { ORDERS } from "./orders";

/*
 * Uploaded files for printing without an order: sending takes a moment with progress, checking answers
 * "running" once and then the result. A file named with "损坏" fails to parse, one with "拒收" is
 * rejected; anything else is a two-plate H2C file.
 */

type FileCheck = components["schemas"]["FileCheck"];

const FILES = new Map<string, { check: FileCheck; polls: number }>();

function result(name: string, size: number): FileCheck {
  const template = ORDERS.find((o) => o.number === 38)!.plate;
  const plates = [
    { ...template, index: 1, name: "", printSeconds: 110 * 60, weightGrams: 42 },
    { ...template, index: 2, name: "", printSeconds: 35 * 60, weightGrams: 9, filaments: [{ ...template.filaments[1], slot: 1, usedGrams: 9 }] },
  ];
  const base: FileCheck = { fileId: crypto.randomUUID(), fileName: name, sizeBytes: size, status: "QUEUED", verdict: null, plates: [], findings: [] };
  if (name.includes("损坏")) return { ...base, status: "ERROR" };
  if (name.includes("拒收")) return { ...base, status: "DONE", verdict: "REJECT", findings: [{ check: "BOUNDS", code: "temperature_out_of_range", severity: "REJECT", plate: 1, detail: {} }] };
  return { ...base, status: "DONE", verdict: "PASS", plates };
}

export const mockUpload: Uploader = (file, _key, onProgress, signal) =>
  new Promise((resolve, reject) => {
    let sent = 0;
    const step = Math.max(1, Math.ceil(file.size / 12));
    const timer = setInterval(() => {
      sent = Math.min(file.size, sent + step);
      onProgress(sent, file.size);
      if (sent < file.size) return;
      clearInterval(timer);
      const done = result(file.name, file.size);
      FILES.set(done.fileId, { check: done, polls: 0 });
      resolve({ status: 202, body: { ...done, status: "QUEUED", verdict: null, plates: [], findings: [] } });
    }, 120);
    signal.addEventListener("abort", () => {
      clearInterval(timer);
      reject(new DOMException("aborted", "AbortError"));
    });
  });

/** GET /files/:id/check: still running the first time it is asked. */
export function fileCheck(fileId: string): FileCheck | null {
  const f = FILES.get(fileId);
  if (!f) return null;
  f.polls += 1;
  return f.polls < 2 ? { ...f.check, status: "RUNNING", verdict: null, plates: [], findings: [] } : f.check;
}

/** The plate of a checked upload, for dispatch options and printing it. */
export function uploadedPlate(fileId: string, index: number) {
  return FILES.get(fileId)?.check.plates.find((p) => p.index === index) ?? null;
}

/** The name a checked upload was sent with. */
export const uploadedName = (fileId: string) => FILES.get(fileId)?.check.fileName ?? null;
