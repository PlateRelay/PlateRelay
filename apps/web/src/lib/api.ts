import { API_PREFIX, createApiClient } from "@platerelay/shared/api";
import { createStore } from "./store";

/** The panel's HTTP API, typed from the contract: paths, parameters, bodies and responses are all checked. */
export const api = createApiClient();

/* A 503 from any request means the panel is down for a moment: the page shows a banner until a request goes through again. */
export const serviceDown = createStore(false);
api.use({
  onResponse({ response }) {
    if (response.status === 503) serviceDown.set(true);
    else if (response.ok && serviceDown.get()) serviceDown.set(false);
  },
});

/* Development data in place of the panel (VITE_MOCK=1); left out of production builds. */
if (import.meta.env.DEV && import.meta.env.VITE_MOCK === "1") {
  const { installMock } = await import("@/mock");
  installMock(api, API_PREFIX);
}

/** Every write needs one; one per user intent, reused when the same request is retried. */
export function idempotencyKey(): string {
  return crypto.randomUUID();
}
