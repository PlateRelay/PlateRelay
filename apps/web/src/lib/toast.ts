import { createStore } from "./store";
import type { Failure } from "./problem";

/*
 * Feedback for one operation the person just started. Sending shows a spinner; success fades out
 * after a few seconds; a failure or a printer that never answers stays until closed. Details (HTTP
 * status, code, request ID) are for the console only; applicants see the reason alone.
 */

export type ToastTone = "pending" | "success" | "failed" | "timeout";
/** Rows of a failed request's details, labelled by the toaster. */
export type DetailKey = "status" | "code" | "requestId" | "time";

export interface Toast {
  id: number;
  tone: ToastTone;
  title: string;
  /** The reason, in words. */
  body?: string;
  /** A code the printer gave, shown in monospace under the reason. */
  code?: string;
  /** Label/value rows behind 详情. */
  details?: [DetailKey, string][];
}

const SUCCESS_MS = 4000;
const store = createStore<Toast[]>([]);
let seq = 0;

export const useToasts = store.use;

export function dismiss(id: number) {
  store.set((list) => list.filter((t) => t.id !== id));
}

function upsert(toast: Toast) {
  store.set((list) => (list.some((t) => t.id === toast.id) ? list.map((t) => (t.id === toast.id ? toast : t)) : [...list, toast]));
  if (toast.tone === "success") setTimeout(() => dismiss(toast.id), SUCCESS_MS);
}

export interface ToastHandle {
  success: (title: string) => void;
  failed: (title: string, body?: string, extra?: Pick<Toast, "code" | "details">) => void;
  timeout: (title: string, body?: string, extra?: Pick<Toast, "details">) => void;
  close: () => void;
}

function handle(id: number): ToastHandle {
  return {
    success: (title) => upsert({ id, tone: "success", title }),
    failed: (title, body, extra) => upsert({ id, tone: "failed", title, body, ...extra }),
    timeout: (title, body, extra) => upsert({ id, tone: "timeout", title, body, ...extra }),
    close: () => dismiss(id),
  };
}

export const toast = {
  /** A command on its way to a printer: 正在发起…, then success or failure on the same toast. */
  pending(title: string): ToastHandle {
    const id = ++seq;
    upsert({ id, tone: "pending", title });
    return handle(id);
  },
  success(title: string) {
    handle(++seq).success(title);
  },
  failed(title: string, body?: string, extra?: Pick<Toast, "code" | "details">) {
    handle(++seq).failed(title, body, extra);
  },
};

/** The rows behind 详情 for a panel request that failed. */
export function failureDetails(f: Failure, at = new Date()): [string, string][] {
  const rows: [string, string][] = [];
  if (f.status) rows.push(["HTTP", String(f.status)]);
  rows.push(["code", f.code.toLowerCase()]);
  if (f.requestId) rows.push(["requestId", f.requestId]);
  rows.push(["time", at.toLocaleTimeString(undefined, { hour12: false })]);
  return rows;
}
