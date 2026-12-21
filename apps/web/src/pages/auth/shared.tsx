import type { components } from "@platerelay/shared/api";
import { API_PREFIX } from "@platerelay/shared/api";
import { useSearchParams } from "react-router";
import { api } from "@/lib/api";
import { passCaptcha } from "@/lib/captcha";
import { attempt, type Failure } from "@/lib/problem";
import { createStore } from "@/lib/store";

export type AuthMethods = components["schemas"]["AuthMethods"];

/* Asked once per visit: the sign-in, register and setup pages all need it. */
const methods = createStore<AuthMethods | null | undefined>(undefined);
let loading: Promise<void> | null = null;

export function useAuthMethods(): AuthMethods | null | undefined {
  loading ??= attempt(api.GET("/auth/methods")).then((r) => methods.set(r.ok ? r.data : null));
  return methods.use();
}

/** After first install the panel no longer asks for setup; the cached answer must say so too. */
export function setupFinished() {
  const m = methods.get();
  if (m) methods.set({ ...m, setupRequired: false });
}

/** Where to go after signing in: the page that sent the person here, never another site. */
export function useNext(): string {
  const [params] = useSearchParams();
  const next = params.get("next") ?? "/";
  if (!next.startsWith("/")) return "/";
  /* Let the browser parse it: tabs, newlines and backslashes can turn "/…" into another host. */
  try {
    const url = new URL(next, window.location.origin);
    return url.origin === window.location.origin ? url.pathname + url.search + url.hash : "/";
  } catch {
    return "/";
  }
}

/** Address of an external provider's sign-in, which comes back to the panel when done. */
export function oidcStart(providerId: string, mode: "LOGIN" | "LINK" = "LOGIN"): string {
  return `${API_PREFIX}/auth/oidc/${encodeURIComponent(providerId)}/start?mode=${mode}`;
}

/**
 * Sends a write that may be asked to pass the human check first. When the panel answers
 * CAPTCHA_REQUIRED, solves a challenge in the background and sends the same write again with it.
 */
export async function withCaptcha<T>(send: (captcha?: { challengeId: string; answer: string }) => Promise<{ ok: true; data: T } | { ok: false; failure: Failure }>) {
  const first = await send();
  if (first.ok || first.failure.code !== "CAPTCHA_REQUIRED") return first;
  const c = await passCaptcha();
  if (!c.ok) return c;
  return send(c.captcha);
}

/** The first letter, stars, the last letter before @, then the domain: c***n@example.com. */
export function maskEmail(email: string): string {
  const [name = "", domain = ""] = email.split("@");
  if (name.length <= 2) return `${name[0] ?? ""}***@${domain}`;
  return `${name[0]}***${name[name.length - 1]}@${domain}`;
}

/** The mark of an external provider: its icon, or its first letter on a blue tile. */
export function ProviderMark({ provider, size = 20 }: { provider: AuthMethods["oidc"][number]; size?: number }) {
  if (provider.iconUrl) return <img src={provider.iconUrl} alt="" width={size} height={size} className="flex-none rounded-[5px]" />;
  return (
    <span aria-hidden="true" style={{ width: size, height: size }} className="grid flex-none place-items-center rounded-[5px] bg-blue-600 text-xs font-bold text-white">
      {provider.displayName.slice(0, 1)}
    </span>
  );
}
