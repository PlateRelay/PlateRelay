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

/** When the connection dropped, or null while it is up (or never opened). */
export const liveDownSince = createStore<number | null>(null);

function connect() {
  /* Mock data has no stream to listen to. */
  if (source || (import.meta.env.DEV && import.meta.env.VITE_MOCK === "1") || typeof EventSource === "undefined") return;
  source = new EventSource(`${API_PREFIX}/stream`, { withCredentials: true });
  source.onopen = () => liveDownSince.set(null);
  source.onerror = () => liveDownSince.set((s) => s ?? Date.now());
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
  source?.close();
  source = null;
  attached.clear();
  liveDownSince.set(null);
  if (listeners.size) connect();
}
