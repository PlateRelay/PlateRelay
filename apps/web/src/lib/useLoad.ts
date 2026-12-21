import { useCallback, useEffect, useRef, useState } from "react";

/** Why a load failed, as a failure state shows it: HTTP status (0 without a response), problem code, request ID. */
export interface LoadError {
  status: number;
  code: string | null;
  requestId: string | null;
}

function loadError(e: unknown): LoadError {
  const x = e as { status?: number; problem?: { code?: unknown; requestId?: unknown } } | null;
  const problem = x?.problem;
  return {
    status: typeof x?.status === "number" ? x.status : 0,
    code: typeof problem?.code === "string" ? problem.code : null,
    requestId: typeof problem?.requestId === "string" ? problem.requestId : null,
  };
}

/**
 * Loads something for a page and keeps it current: again whenever `deps` change, every `refreshMs`
 * while the tab is visible, and on `reload()`. A failed refresh keeps the last good data; when `deps`
 * change, the old data is dropped, since it answers another question.
 * `undefined` means not loaded yet; a loader that returns null has nothing to show.
 */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[], refreshMs?: number): { data: T | undefined; failed: boolean; error: LoadError | null; reload: () => void } {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<LoadError | null>(null);
  const loadRef = useRef(load);
  loadRef.current = load;
  const generation = useRef(0);

  const run = useCallback(() => {
    const mine = ++generation.current;
    loadRef
      .current()
      .then((value) => {
        if (mine !== generation.current) return;
        setData(value);
        setError(null);
      })
      .catch((e: unknown) => {
        if (mine === generation.current) setError(loadError(e));
      });
  }, []);

  /* The caller lists what the loader depends on. */
  const started = useRef(false);
  useEffect(() => {
    if (started.current) {
      setData(undefined);
      setError(null);
    }
    started.current = true;
    run();
  }, deps);

  useEffect(() => {
    if (!refreshMs) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") run();
    }, refreshMs);
    return () => clearInterval(id);
  }, [refreshMs, run]);

  return { data, failed: error !== null, error, reload: run };
}

/** Unwraps an openapi-fetch result: the data, or a thrown error the caller's `failed` picks up. */
export async function ok<T>(request: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  const { data, error, response } = await request;
  if (error !== undefined || data === undefined) throw Object.assign(new Error(`HTTP ${response.status}`), { problem: error, status: response.status });
  return data;
}

/** Like `ok`, for list endpoints that answer `{ items: [...] }`: the items alone. */
export async function items<T>(request: Promise<{ data?: { items: T[] }; error?: unknown; response: Response }>): Promise<T[]> {
  return (await ok(request)).items;
}
