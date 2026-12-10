import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Loads something for a page and keeps it current: again whenever `deps` change, every `refreshMs`
 * while the tab is visible, and on `reload()`. A failed refresh keeps the last good data.
 * `undefined` means not loaded yet; a loader that returns null has nothing to show.
 */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[], refreshMs?: number): { data: T | undefined; failed: boolean; reload: () => void } {
  const [data, setData] = useState<T | undefined>(undefined);
  const [failed, setFailed] = useState(false);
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
        setFailed(false);
      })
      .catch(() => {
        if (mine === generation.current) setFailed(true);
      });
  }, []);

  /* The caller lists what the loader depends on. */
  useEffect(run, deps);

  useEffect(() => {
    if (!refreshMs) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") run();
    }, refreshMs);
    return () => clearInterval(id);
  }, [refreshMs, run]);

  return { data, failed, reload: run };
}

/** Unwraps an openapi-fetch result: the data, or a thrown error the caller's `failed` picks up. */
export async function ok<T>(request: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  const { data, error, response } = await request;
  if (error !== undefined || data === undefined) throw Object.assign(new Error(`HTTP ${response.status}`), { problem: error, status: response.status });
  return data;
}
