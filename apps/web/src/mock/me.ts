import type { components } from "@platerelay/shared/api";
import { MY_ORDERS } from "./overview";

/* The signed-in person's own settings in mock mode: name, language, photo, login methods, notifications. */

type Pref = components["schemas"]["NotificationPref"];
type Notification = components["schemas"]["Notification"];
type LoginMethods = components["schemas"]["LoginMethods"];

export const profile: { displayName: string | null; locale: "zh-CN" | "en" | null; avatarUrl: string | null; version: number } = { displayName: null, locale: null, avatarUrl: null, version: 1 };

const EVENTS = ["ORDER_APPROVED", "ORDER_REJECTED", "PRINT_STARTED", "PRINT_FAILED", "REPRINT", "RESUBMIT_REQUIRED", "READY_FOR_PICKUP", "ORDER_CANCELLED", "PICKUP_OVERDUE"];
const LOCKED = ["ORDER_REJECTED", "READY_FOR_PICKUP"];

let prefs: Pref[] = EVENTS.flatMap((event) =>
  (["IN_APP", "EMAIL", "FEISHU"] as const).map((channel) => ({ event, channel, enabled: channel !== "FEISHU", locked: channel === "IN_APP" && LOCKED.includes(event) })),
);
export const getPrefs = () => prefs;
export function setPrefs(next: Pref[]) {
  prefs = prefs.map((p) => {
    const n = next.find((x) => x.event === p.event && x.channel === p.channel);
    return n && !p.locked ? { ...p, enabled: n.enabled } : p;
  });
  return prefs;
}

export const loginMethods: LoginMethods = {
  hasPassword: true,
  providers: [
    { providerId: "school", displayName: "学校统一认证", iconUrl: null, required: false, identity: { accountLabel: "chenyifan@school.edu.cn", linkedAt: "2026-11-10T08:00:00Z" } },
    { providerId: "feishu", displayName: "飞书", iconUrl: null, required: new URLSearchParams(location.search).has("bind"), identity: null },
  ],
};

export function unlink(providerId: string): "ok" | "missing" | "LAST_LOGIN_METHOD" | "BINDING_REQUIRED" {
  const p = loginMethods.providers.find((x) => x.providerId === providerId);
  if (!p?.identity) return "missing";
  if (p.required) return "BINDING_REQUIRED";
  if (!loginMethods.hasPassword && loginMethods.providers.filter((x) => x.identity).length === 1) return "LAST_LOGIN_METHOD";
  p.identity = null;
  return "ok";
}

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const orderOf = (n: number) => MY_ORDERS.find((o) => o.number === n);
const note = (id: number, event: string, minutes: number, number: number | null, data: Record<string, unknown>, read = false): Notification => ({
  id: `00000000-0000-4000-8000-${String(900 + id).padStart(12, "0")}`,
  event,
  orderId: number ? (orderOf(number)?.id ?? null) : null,
  printerId: null,
  data: { orderNumber: number, ...data },
  createdAt: ago(minutes),
  readAt: read ? ago(minutes - 1) : null,
});

let notifications: Notification[] = [
  note(1, "READY_FOR_PICKUP", 20, 39, { fileName: "外壳卡扣.gcode.3mf", plateIndex: 1, storageSlot: "A-2-3" }),
  note(2, "ORDER_APPROVED", 60, 44, { fileName: "云台底座.gcode.3mf", plateIndex: 1, version: 2 }, true),
  note(3, "PRINT_STARTED", 95, 41, { fileName: "机械臂轴承座.gcode.3mf", plateIndex: 1, printerName: "X2D-01" }, true),
  note(4, "PRINT_FAILED", 118, null, { fileName: "齿轮箱外壳.gcode.3mf", plateIndex: 1 }),
  ...Array.from({ length: 26 }, (_, i) =>
    i % 2
      ? note(10 + i, "ORDER_REJECTED", 60 * 24 * 2 + i * 90, null, { fileName: `风扇罩_${i}.gcode.3mf`, plateIndex: 1, reason: "悬空面积过大，缺少支撑" }, true)
      : note(10 + i, "READY_FOR_PICKUP", 60 * 24 * 2 + i * 90, null, { fileName: `支架连接件_${i}.gcode.3mf`, plateIndex: 1, storageSlot: "B-1-2" }, true),
  ),
];

export function listNotifications(url: URL) {
  const from = Number(url.searchParams.get("cursor") ?? 0);
  const limit = Number(url.searchParams.get("limit") ?? 20);
  const all = url.searchParams.get("unread") === "true" ? notifications.filter((n) => !n.readAt) : notifications;
  return { items: all.slice(from, from + limit), nextCursor: from + limit < all.length ? String(from + limit) : null };
}

export function markRead(body: { ids?: string[]; all?: boolean }) {
  const now = new Date().toISOString();
  notifications = notifications.map((n) => (!n.readAt && (body.all || body.ids?.includes(n.id)) ? { ...n, readAt: now } : n));
}
