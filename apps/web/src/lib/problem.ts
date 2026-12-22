import type { components } from "@platerelay/shared/api";

export type Problem = components["schemas"]["Problem"];

/** A failed request as the interface needs it: HTTP status (0 when the network failed), problem code, request ID, and field errors keyed by JSON Pointer. */
export interface Failure {
  status: number;
  code: string;
  requestId: string | null;
  detail: string | null;
  params: Record<string, unknown>;
  fields: Record<string, string>;
}

/** Reads a failure out of an openapi-fetch result or anything thrown on the way. Codes the interface does not know are treated as INTERNAL. */
export function failureOf(error: unknown, status = 0): Failure {
  const p = (error ?? {}) as Partial<Problem>;
  const fields: Record<string, string> = {};
  for (const e of p.errors ?? []) fields[e.path] ??= e.code;
  return {
    status: typeof p.status === "number" ? p.status : status,
    code: typeof p.code === "string" ? p.code : status === 0 ? "NETWORK" : "INTERNAL",
    requestId: typeof p.requestId === "string" ? p.requestId : null,
    detail: typeof p.detail === "string" ? p.detail : null,
    params: (p.params as Record<string, unknown> | undefined) ?? {},
    fields,
  };
}

/**
 * Runs a write and resolves to its data or its failure, never throwing:
 * `const r = await attempt(api.POST(...)); if (!r.ok) …`.
 */
export async function attempt<T>(request: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<{ ok: true; data: T } | { ok: false; failure: Failure }> {
  try {
    const { data, error, response } = await request;
    if (error !== undefined || !response.ok) return { ok: false, failure: failureOf(error, response.status) };
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, failure: failureOf(null, 0) };
  }
}
