import { API_PREFIX } from "@platerelay/shared/api";
import { createStore } from "./store";

/*
 * The panel's live updates (server-sent events). One connection per tab, opened by the first page
 * that listens. The browser reconnects by itself and resends the last event ID; `resync` means the
 * panel restarted or the gap was too long, and every listener reloads.
 */

type Listener = (data: unknown) => void;
const listeners = new Map<string, Set<Listener>>();
let source: EventSource | null = null;
let retries = 0;
let retryTimer: ReturnType<typeof setTimeout> | undefined;

/** When the connection dropped, or null while it is up (or never opened). */
export const liveDownSince = createStore<number | null>(null);

function connect() {
  /* Mock data has no stream to listen to. */
  if (source || (import.meta.env.DEV && import.meta.env.VITE_MOCK === "1") || typeof EventSource === "undefined") return;
  source = new EventSource(`${API_PREFIX}/stream`, { withCredentials: true });
  const fresh = retries > 0;
  source.onopen = () => {
    liveDownSince.set(null);
    retries = 0;
    /* A new connection does not resume from the last event, so everyone reloads. */
    if (fresh) listeners.get("resync")?.forEach((f) => f(null));
  };
  source.onerror = () => {
    liveDownSince.set((s) => s ?? Date.now());
    /* After an error answer (such as 502 from a proxy) the browser gives up; try again ourselves. */
    if (source?.readyState === EventSource.CLOSED) {
      source = null;
      attached.clear();
      retries += 1;
      retryTimer = setTimeout(() => {
        retryTimer = undefined;
        if (listeners.size) connect();
      }, Math.min(30_000, 1000 * 2 ** Math.min(retries, 5)));
    }
  };
  for (const name of listeners.keys()) attach(name);
}

const attached = new Set<string>();
function attach(name: string) {
  if (!source || attached.has(name)) return;
  attached.add(name);
  source.addEventListener(name, (e) => {
    let data: unknown = null;
    try {
      data = JSON.parse((e as MessageEvent<string>).data);
    } catch {
      /* Events without a body still notify. */
    }
    listeners.get(name)?.forEach((f) => f(data));
  });
}

/** Listens to one kind of event (printer.updated, order.updated, …); returns the unsubscribe. `resync` listeners should reload everything. */
export function onLive(name: string, fn: Listener): () => void {
  if (!listeners.has(name)) listeners.set(name, new Set());
  listeners.get(name)!.add(fn);
  connect();
  attach(name);
  return () => listeners.get(name)?.delete(fn);
}

/** Reconnects after the person asked to (the banner's refresh), or after signing in or out. */
export function reconnectLive() {
  clearTimeout(retryTimer);
  retryTimer = undefined;
  source?.close();
  source = null;
  attached.clear();
  liveDownSince.set(null);
  if (listeners.size) connect();
}
