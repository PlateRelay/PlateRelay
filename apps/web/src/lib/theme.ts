import { useSyncExternalStore } from "react";

/*
 * Light, dark, or whatever the system says. The choice is kept in this browser only: on a shared
 * device one person's preference should not follow their account to the next person.
 * index.html applies the same rule before the first paint, so a dark page never flashes white.
 */
export type ThemePreference = "system" | "light" | "dark";

const KEY = "platerelay.theme";
const ORDER: ThemePreference[] = ["system", "light", "dark"];
const dark = matchMedia("(prefers-color-scheme: dark)");
const subs = new Set<() => void>();

function read(): ThemePreference {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

let current = read();

function apply() {
  const isDark = current === "dark" || (current === "system" && dark.matches);
  document.documentElement.classList.toggle("dark", isDark);
}

dark.addEventListener("change", () => {
  if (current === "system") apply();
});

export function setTheme(next: ThemePreference) {
  current = next;
  try {
    if (next === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, next);
  } catch {
    /* Storage can be off (private window); the choice then lasts until the page closes. */
  }
  apply();
  subs.forEach((f) => f());
}

/** Cycles system → light → dark → system. */
export function nextTheme(t: ThemePreference): ThemePreference {
  return ORDER[(ORDER.indexOf(t) + 1) % ORDER.length];
}

export function useTheme(): ThemePreference {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => current,
  );
}
