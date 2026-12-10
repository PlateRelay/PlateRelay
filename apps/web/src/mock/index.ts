import { ROLE_PERMISSIONS, type Role } from "@platerelay/shared";
import type { components } from "@platerelay/shared/api";
import type { ApiClient } from "@platerelay/shared/api";
import { ANNOUNCEMENT, MY_ORDERS, OVERVIEW_PRINTERS, TODO } from "./overview";

/*
 * Development data in the contract's shapes, served in place of the panel when started with VITE_MOCK=1.
 * Requests without a handler here fall through to the real server. Pick who is signed in with
 * ?as=guest|applicant|staff|admin (remembered in this browser).
 */

type Me = components["schemas"]["Me"];
type Handler = (req: Request, url: URL) => Response | Promise<Response>;

const AS_KEY = "platerelay.mock.as";
const PEOPLE: Record<Role, { id: string; displayName: string; username: string }> = {
  APPLICANT: { id: "0193a000-0000-7000-8000-000000000001", displayName: "陈一帆", username: "chenyifan" },
  STAFF: { id: "0193a000-0000-7000-8000-000000000002", displayName: "赵雨", username: "zhaoyu" },
  ADMIN: { id: "0193a000-0000-7000-8000-000000000003", displayName: "王工", username: "wanggong" },
};

function who(): Role | null {
  const fromUrl = new URLSearchParams(location.search).get("as");
  if (fromUrl) localStorage.setItem(AS_KEY, fromUrl);
  const as = (fromUrl ?? localStorage.getItem(AS_KEY) ?? "admin").toUpperCase();
  return as === "GUEST" ? null : (["APPLICANT", "STAFF", "ADMIN"] as const).find((r) => r === as) ?? "ADMIN";
}

function me(role: Role): Me {
  const p = PEOPLE[role];
  return {
    user: { id: p.id, username: p.username, displayName: p.displayName, email: `${p.username}@example.com`, phone: null, role, avatarUrl: null, disabled: false, createdAt: "2026-11-08T08:00:00Z", version: 1 },
    locale: "zh-CN",
    /* The contract adds announcement:manage for administrators; the shared role table does not have it yet. */
    permissions: [...ROLE_PERMISSIONS[role], ...(role === "ADMIN" ? ["announcement:manage"] : [])],
  };
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const problem = (status: number, code: string) => new Response(JSON.stringify({ type: "about:blank", title: code, status, code }), { status, headers: { "content-type": "application/problem+json" } });

const HANDLERS: Record<string, Handler> = {
  "GET /me": () => {
    const role = who();
    return role ? json(me(role)) : problem(401, "unauthenticated");
  },
  "POST /auth/logout": () => {
    localStorage.setItem(AS_KEY, "guest");
    return new Response(null, { status: 204 });
  },
  "GET /overview": () => {
    const role = who();
    /* What the panel leaves out for people without the right: nobody here may open printer details unless staff. */
    const staff = role === "STAFF" || role === "ADMIN";
    const overview: components["schemas"]["Overview"] = {
      printers: OVERVIEW_PRINTERS.map((p) => ({ ...p, openable: staff })),
      queue: {
        waiting: 14,
        wait: { minSeconds: 3600, maxSeconds: 7200 },
        ...(staff ? { pendingReview: 3, pendingReviewSince: new Date(Date.now() - 18 * 60_000).toISOString(), pendingRevisions: 1 } : {}),
      },
    };
    return json(overview);
  },
  "GET /announcement": () => json(dismissed ? { ...ANNOUNCEMENT, dismissed: true } : ANNOUNCEMENT),
  [`PUT /announcement/${ANNOUNCEMENT.id}/dismiss`]: () => {
    dismissed = true;
    return new Response(null, { status: 204 });
  },
  "GET /orders/mine": (_req, url) => {
    if (!who()) return problem(401, "unauthenticated");
    const statuses = url.searchParams.get("status")?.split(",");
    const items = statuses ? MY_ORDERS.filter((o) => statuses.includes(o.status)) : MY_ORDERS;
    return json({ items, nextCursor: null });
  },
  "GET /todo": () => {
    const role = who();
    return role === "STAFF" || role === "ADMIN" ? json(TODO) : problem(403, "forbidden");
  },
  "GET /notifications": () => (who() ? json({ items: [], nextCursor: null }) : problem(401, "unauthenticated")),
};

let dismissed = false;

export function installMock(api: ApiClient, prefix: string) {
  api.use({
    onRequest({ request }) {
      const url = new URL(request.url);
      const handler = HANDLERS[`${request.method} ${url.pathname.slice(prefix.length)}`];
      return handler?.(request, url);
    },
  });
}
