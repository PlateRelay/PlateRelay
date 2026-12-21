import type { components } from "@platerelay/shared/api";
import { useEffect, useRef, useState } from "react";
import { api, idempotencyKey } from "@/lib/api";
import { passCaptcha } from "@/lib/captcha";
import { uploadFile, type UploadFields } from "@/lib/upload";

/*
 * The file on the submit page, from choosing it to a checked result: send it with progress (answering
 * a captcha in the background when the panel asks for one), then wait while the panel parses and
 * checks it. Wrong types and files over the limit are turned away before sending.
 */

export type FileCheck = components["schemas"]["FileCheck"];
export type FileError = "DAMAGED" | "DANGEROUS" | "REJECTED" | "WRONG_TYPE" | "TOO_LARGE" | "EXPIRED" | "RATE_LIMITED" | "STORAGE_FULL" | "FAILED";

export type SubmitFile =
  | { kind: "none" }
  | { kind: "uploading"; name: string; sent: number; total: number; started: number }
  | { kind: "checking"; name: string; size: number; fileId: string; parsing: boolean }
  | { kind: "ready"; check: FileCheck }
  | { kind: "failed"; name: string; error: FileError };

const EXTENSION = ".gcode.3mf";
const POLL_MS = 1000;

const UPLOAD_ERRORS: Record<string, FileError> = { UNSUPPORTED_FILE: "WRONG_TYPE", PAYLOAD_TOO_LARGE: "TOO_LARGE", RATE_LIMITED: "RATE_LIMITED", STORAGE_FULL: "STORAGE_FULL" };

/** Why a whole file is turned away: a damaged file, or a finding that is not tied to one plate. */
function verdictError(check: FileCheck): FileError | null {
  if (check.status === "ERROR") return "DAMAGED";
  if (check.verdict !== "REJECT") return check.plates.length ? null : "DAMAGED";
  const whole = check.findings.find((f) => f.severity === "REJECT" && f.plate === null);
  const perPlate = check.findings.some((f) => f.severity === "REJECT" && f.plate !== null);
  if (whole) return whole.check === "DANGEROUS" ? "DANGEROUS" : whole.check === "STRUCTURE" ? "DAMAGED" : "REJECTED";
  return perPlate && check.plates.length ? null : "REJECTED";
}

/* Network errors or 5xx in a row before the check gives up. */
const MAX_MISSES = 30;

export function useSubmitFile(limitBytes: number) {
  const [state, setState] = useState<SubmitFile>({ kind: "none" });
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  /* Ask for the check until parsing is done. */
  const checkingId = state.kind === "checking" ? state.fileId : null;
  useEffect(() => {
    if (!checkingId) return;
    let live = true;
    let misses = 0;
    const fail = (error: "EXPIRED" | "FAILED") => setState((s) => (s.kind === "checking" ? { kind: "failed", name: s.name, error } : s));
    const tick = async () => {
      const { data, error, response } = await api
        .GET("/files/{fileId}/check", { params: { path: { fileId: checkingId } } })
        .catch(() => ({ data: undefined, error: undefined, response: undefined }));
      if (!live) return;
      if ((error as { code?: string } | undefined)?.code === "FILE_EXPIRED") return fail("EXPIRED");
      /* A refusal will not change by asking again; a lost connection or a busy panel may. */
      if (!data && response && response.status < 500 && response.status !== 429) return fail("FAILED");
      if (!data && ++misses > MAX_MISSES) return fail("FAILED");
      if (data) misses = 0;
      if (!data || data.status === "QUEUED" || data.status === "RUNNING") {
        if (data) setState((s) => (s.kind === "checking" ? { ...s, parsing: data.status === "QUEUED" } : s));
        return void setTimeout(() => live && void tick(), POLL_MS);
      }
      const refused = verdictError(data);
      setState(refused ? { kind: "failed", name: data.fileName, error: refused } : { kind: "ready", check: data });
    };
    void tick();
    return () => {
      live = false;
    };
  }, [checkingId]);

  const choose = async (file: File) => {
    abort.current?.abort();
    if (!file.name.toLowerCase().endsWith(EXTENSION)) return setState({ kind: "failed", name: file.name, error: "WRONG_TYPE" });
    if (file.size > limitBytes) return setState({ kind: "failed", name: file.name, error: "TOO_LARGE" });
    const controller = new AbortController();
    abort.current = controller;
    setState({ kind: "uploading", name: file.name, sent: 0, total: file.size, started: Date.now() });
    /* The send with a captcha is a different request from the refused one, so it gets its own key. */
    const send = (fields?: UploadFields) =>
      uploadFile(file, idempotencyKey(), (sent, total) => setState((s) => (s.kind === "uploading" ? { ...s, sent, total } : s)), controller.signal, fields);
    try {
      let { status, body } = await send();
      if ((body as { code?: string } | null)?.code === "CAPTCHA_REQUIRED") {
        const c = await passCaptcha();
        if (controller.signal.aborted) return;
        if (!c.ok) return setState({ kind: "failed", name: file.name, error: "FAILED" });
        ({ status, body } = await send({ captchaChallengeId: c.captcha.challengeId, captchaAnswer: c.captcha.answer }));
      }
      const check = body as FileCheck | null;
      if (status >= 300 || !check?.fileId) {
        const code = (body as { code?: string } | null)?.code ?? (status === 413 ? "PAYLOAD_TOO_LARGE" : "");
        return setState({ kind: "failed", name: file.name, error: UPLOAD_ERRORS[code] ?? "FAILED" });
      }
      setState({ kind: "checking", name: file.name, size: file.size, fileId: check.fileId, parsing: true });
    } catch (e) {
      if ((e as Error).name !== "AbortError") setState({ kind: "failed", name: file.name, error: "FAILED" });
    }
  };

  const reset = () => {
    abort.current?.abort();
    setState({ kind: "none" });
  };

  return { state, choose, reset, expired: () => setState((s) => (s.kind === "ready" ? { kind: "failed", name: s.check.fileName, error: "EXPIRED" } : s)) };
}
