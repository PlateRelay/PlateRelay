import type { components } from "@platerelay/shared/api";
import { api, idempotencyKey } from "./api";
import { attempt, type Failure } from "./problem";

type Pow = components["schemas"]["PowChallenge"];
export interface CaptchaAnswer {
  challengeId: string;
  answer: string;
}

/* Two workers split the range; a browser without workers solves on the page. */
const WORKERS = 2;

function solveIn(salt: string, challenge: string, start: number, end: number): { done: Promise<number | null>; stop: () => void } {
  if (typeof Worker === "undefined") {
    return {
      done: import("./pow.worker").then(async ({ sha256Hex }) => {
        const enc = new TextEncoder();
        for (let n = start; n <= end; n++) if (sha256Hex(enc.encode(salt + n)) === challenge) return n;
        return null;
      }),
      stop: () => undefined,
    };
  }
  const worker = new Worker(new URL("./pow.worker.ts", import.meta.url), { type: "module" });
  const done = new Promise<number | null>((resolve) => {
    worker.onmessage = (e: MessageEvent<number | null>) => resolve(e.data);
    worker.onerror = () => resolve(null);
  });
  worker.postMessage({ salt, challenge, start, end });
  return { done, stop: () => worker.terminate() };
}

async function solvePow(p: Pow): Promise<number | null> {
  const size = Math.ceil((p.maxNumber + 1) / WORKERS);
  const runs = Array.from({ length: WORKERS }, (_, i) => solveIn(p.salt, p.challenge, i * size, Math.min(p.maxNumber, (i + 1) * size - 1)));
  /* The first worker that finds it wins; the others stop. */
  const found = await new Promise<number | null>((resolve) => {
    let left = runs.length;
    for (const r of runs)
      void r.done.then((n) => {
        if (n !== null) resolve(n);
        else if (--left === 0) resolve(null);
      });
  });
  runs.forEach((r) => r.stop());
  return found;
}

/**
 * Takes a challenge from the panel and answers it. The built-in proof of work is solved here, in
 * the background; the answer carries the challenge and its signature back unchanged.
 */
export async function passCaptcha(): Promise<{ ok: true; captcha: CaptchaAnswer } | { ok: false; failure: Failure }> {
  const r = await attempt(api.POST("/auth/captcha", { params: { header: { "Idempotency-Key": idempotencyKey() } }, body: {} }));
  if (!r.ok) return r;
  const { challengeId, provider, payload } = r.data;
  if (provider !== "BUILTIN_POW") {
    /* External providers need their own widget, which this panel does not load yet. */
    return { ok: false, failure: { status: 0, code: "CAPTCHA_UNSUPPORTED", requestId: null, detail: provider, params: {}, fields: {} } };
  }
  const pow = payload as Pow;
  const number = await solvePow(pow);
  if (number === null) return { ok: false, failure: { status: 0, code: "CAPTCHA_FAILED", requestId: null, detail: null, params: {}, fields: {} } };
  const answer = btoa(JSON.stringify({ algorithm: pow.algorithm, challenge: pow.challenge, number, salt: pow.salt, signature: pow.signature }));
  return { ok: true, captcha: { challengeId, answer } };
}
