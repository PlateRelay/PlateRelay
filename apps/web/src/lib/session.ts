import type { components } from "@platerelay/shared/api";
import { api } from "./api";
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
    .then(({ data }) => store.set(data ?? null))
    .catch(() => store.set(null))
    .finally(() => {
      loading = null;
    });
  return loading;
}

export async function signOut(): Promise<void> {
  await api.POST("/auth/logout").catch(() => undefined);
  store.set(null);
}

export function useSession(): Me | null | undefined {
  return store.use();
}

export function can(me: Me | null | undefined, permission: Permission): boolean {
  return !!me?.permissions.includes(permission);
}

/** Operators and administrators work in the console; applicants never see it. */
export const CONSOLE_PERMISSION = "order:view:any";
