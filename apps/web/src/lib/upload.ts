import { API_PREFIX } from "@platerelay/shared/api";

/*
 * Uploading a .gcode.3mf with progress, which fetch cannot report. The mock replaces the sender in
 * development so the same dialog runs without a panel.
 */

export type UploadResult = { status: number; body: unknown };
/** Extra form fields sent with the file, such as a captcha answer. */
export type UploadFields = Record<string, string>;
export type Uploader = (file: File, idempotencyKey: string, onProgress: (sent: number, total: number) => void, signal: AbortSignal, fields?: UploadFields) => Promise<UploadResult>;

const xhrUpload: Uploader = (file, key, onProgress, signal, fields) =>
  new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_PREFIX}/files`);
    xhr.withCredentials = true;
    xhr.setRequestHeader("Idempotency-Key", key);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded, e.total);
    xhr.onload = () => {
      let body: unknown = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        /* Not JSON: the status says enough. */
      }
      resolve({ status: xhr.status, body });
    };
    xhr.onerror = () => reject(new Error("network"));
    xhr.onabort = () => reject(new DOMException("aborted", "AbortError"));
    signal.addEventListener("abort", () => xhr.abort());
    const form = new FormData();
    for (const [k, v] of Object.entries(fields ?? {})) form.append(k, v);
    form.append("file", file);
    xhr.send(form);
  });

let sender: Uploader = xhrUpload;

/** Replaces how files are sent; for development data only. */
export function setUploader(u: Uploader) {
  sender = u;
}

export const uploadFile: Uploader = (...args) => sender(...args);
