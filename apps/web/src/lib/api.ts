import { API_PREFIX, createApiClient } from "@platerelay/shared/api";

/** The panel's HTTP API, typed from the contract: paths, parameters, bodies and responses are all checked. */
export const api = createApiClient();

/* Development data in place of the panel (VITE_MOCK=1); left out of production builds. */
if (import.meta.env.DEV && import.meta.env.VITE_MOCK === "1") {
  const { installMock } = await import("@/mock");
  installMock(api, API_PREFIX);
}

/** Every write needs one; one per user intent, reused when the same request is retried. */
export function idempotencyKey(): string {
  return crypto.randomUUID();
}
