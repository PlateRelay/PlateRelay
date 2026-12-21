import type { components } from "@platerelay/shared/api";
import { setLocale } from "@/i18n";
import { api } from "./api";
import { reconnectLive } from "./live";
import { createStore } from "./store";

export type Me = components["schemas"]["Me"];
export type Permission = string;

/* undefined while loading, null for a guest (not signed in). */
const store = createStore<Me | null | undefined>(undefined);

let loading: Promise<void> | null = null;

/** Reads who is signed in; a guest gets null. Called once on start and again after signing in or out. */
export function loadSession(): Promise<void> {
  loading ??= api
    .GET("/me")
    .then(({ data }) => {
      if (data && (data.locale === "zh-CN" || data.locale === "en")) setLocale(data.locale);
      store.set(data ?? null);
    })
    .catch(() => store.set(null))
    .finally(() => {
      loading = null;
    });
  return loading;
}

/** After signing in, registering or resetting a password: the answer already says who is signed in. */
export function setSession(me: Me | null) {
  if (me && (me.locale === "zh-CN" || me.locale === "en")) setLocale(me.locale);
  const before = store.get();
  store.set(me);
  /* The live stream carries the identity it was opened with: open it again for someone else. */
  if (before !== undefined && (before?.user.id ?? null) !== (me?.user.id ?? null)) reconnectLive();
}

export async function signOut(): Promise<void> {
  await api.POST("/auth/logout").catch(() => undefined);
  setSession(null);
}

export function useSession(): Me | null | undefined {
  return store.use();
}

export function can(me: Me | null | undefined, permission: Permission): boolean {
  return !!me?.permissions.includes(permission);
}

/** Operators and administrators work in the console; applicants never see it. */
export const CONSOLE_PERMISSION = "order:view:any";
