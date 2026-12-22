import type { components } from "@platerelay/shared/api";
import { CATALOG, FILAMENT_TYPES } from "./filaments";
import { OWNERS } from "./orders";
import { ANNOUNCEMENT } from "./overview";
import { FORM } from "./submit";

/*
 * The management pages in mock mode: users (the people who own the mock orders, then staff and more
 * applicants), invite codes, the form, the announcement, and catalog edits.
 */

type User = components["schemas"]["User"];
type Invite = components["schemas"]["Invite"];
type Role = components["schemas"]["Role"];
type CatalogRow = components["schemas"]["CatalogRow"];

const uid = (n: number) => `0193b000-0000-7000-8000-${String(n).padStart(12, "0")}`;
const daysAgo = (d: number, h = 10) => {
  const at = new Date();
  at.setDate(at.getDate() - d);
  at.setHours(h, (d * 7) % 60, 0, 0);
  return at.toISOString();
};
const LATIN = ["chenyifan", "zhaole", "lixiang", "sunyiming", "zhoulan", "wutong"];
const user = (id: string, displayName: string, username: string, role: Role, created: string, disabled = false): User => ({
  id,
  username,
  displayName,
  email: `${username}@example.com`,
  phone: null,
  role,
  avatarUrl: null,
  disabled,
  createdAt: created,
  version: 1,
});

const EXTRA = ["李明", "陈思", "周舟", "郑一", "孙乐", "刘洋", "黄蕾", "何川", "许诺", "马骁", "林溪", "高原", "罗森", "梁晨", "宋雨", "唐果", "韩冰", "冯远", "曹宁", "彭博", "董越", "萧然", "程诺", "袁野"];
export const USERS: User[] = [
  user("0193a000-0000-7000-8000-000000000003", "王工", "wanggong", "ADMIN", daysAgo(9, 9)),
  user("0193a000-0000-7000-8000-000000000002", "赵雨", "zhaoyu", "STAFF", daysAgo(9, 9)),
  ...OWNERS.map((o, i) => user(o.id!, o.name, LATIN[i] ?? `user${i}`, "APPLICANT", daysAgo(7 - (i % 3), 14))),
  ...EXTRA.map((name, i) => user(uid(i + 1), name, `user${String(i + 1).padStart(2, "0")}`, i % 9 === 3 ? "STAFF" : "APPLICANT", daysAgo(8 - (i % 6), 11 + (i % 8)), i === 4)),
];

export function listUsers(url: URL) {
  const q = url.searchParams.get("q")?.trim().toLowerCase();
  const role = url.searchParams.get("role");
  const disabled = url.searchParams.get("disabled");
  const matching = USERS.filter((u) => !q || u.username.toLowerCase().includes(q) || u.displayName.toLowerCase().includes(q))
    .filter((u) => !role || u.role === role)
    .filter((u) => disabled == null || String(u.disabled) === disabled);
  const from = Number(url.searchParams.get("cursor") ?? 0);
  const limit = Number(url.searchParams.get("limit") ?? 20);
  return { items: matching.slice(from, from + limit), nextCursor: from + limit < matching.length ? String(from + limit) : null };
}

export function updateUser(userId: string, body: { version: number; role?: Role; disabled?: boolean }): User | "missing" | "conflict" {
  const u = USERS.find((x) => x.id === userId);
  if (!u) return "missing";
  if (u.version !== body.version) return "conflict";
  if (body.role) u.role = body.role;
  if (body.disabled != null) u.disabled = body.disabled;
  u.version += 1;
  return u;
}

const invite = (code: string, label: string, used: number, max: number, created: string, expires: string | null, revoked: string | null = null): Invite => ({
  id: crypto.randomUUID(),
  code,
  label,
  usedCount: used,
  maxUses: max,
  expiresAt: expires,
  revokedAt: revoked,
  createdAt: created,
});
const inDays = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();
export const INVITES: Invite[] = [
  invite("SPRING", "春季开放日", 12, 50, daysAgo(2, 9), inDays(10)),
  invite("4K7-QM2", "工作坊", 2, 5, daysAgo(2, 9), null),
  invite("H9C-T3W", "试运行", 20, 20, daysAgo(3, 16), inDays(-1)),
  invite("XR2-8NF", "临时", 3, 0, daysAgo(1, 8), inDays(-0.5)),
  invite("B6P-D4Y", "旧链接", 0, 10, daysAgo(3, 10), null, daysAgo(2)),
  invite("M3J-7KD", "周末班", 10, 10, daysAgo(4, 14), null),
  ...Array.from({ length: 22 }, (_, i) => invite(`T${String(i).padStart(2, "0")}-${"QWERTY"[i % 6]}${i}Z`, ["志愿者", "导师", "媒体", "测试"][i % 4], i % 7, 10 + i, daysAgo(5 + i, 10), i % 3 ? inDays(-i) : null, i % 5 === 0 ? daysAgo(4 + i) : null)),
];

export function createInvite(body: { code?: string; label: string; maxUses: number; expiresAt: string | null }): Invite | null {
  const code = (body.code ?? Math.random().toString(36).slice(2, 8)).toUpperCase();
  if (INVITES.some((i) => i.code === code && !i.revokedAt)) return null;
  const made = invite(code, body.label, 0, body.maxUses, new Date().toISOString(), body.expiresAt);
  INVITES.unshift(made);
  return made;
}

export function revokeInvite(inviteId: string): boolean {
  const i = INVITES.find((x) => x.id === inviteId);
  if (!i || i.revokedAt) return false;
  i.revokedAt = new Date().toISOString();
  return true;
}

/* The form: what the canvas draws, kept between saves. */
export const form = {
  ...FORM,
  fields: [
    { id: "reason", label: "打印原因", type: "TEXTAREA" as const, required: true, maxLength: 200, placeholder: "简要说明打印内容和用途" },
    { id: "team", label: "所属队伍", type: "TEXT" as const, required: true },
    { id: "use", label: "用途", type: "SINGLE" as const, required: false, options: ["比赛作品", "原型验证", "个人项目"] },
  ],
};
export function saveForm(body: { basedOnVersionId: string; fields: (typeof form)["fields"] }) {
  if (body.basedOnVersionId !== form.versionId) return null;
  Object.assign(form, { versionId: crypto.randomUUID(), fields: body.fields, createdAt: new Date().toISOString() });
  return form;
}

/* The announcement as administrators see it: with the text as written. */
export const announcement: { current: (components["schemas"]["Announcement"] & { bodyMd: string }) | null } = {
  current: { ...ANNOUNCEMENT, bodyMd: ANNOUNCEMENT.body },
};
export function publish(body: { bodyMd: string; expiresAt: string | null }) {
  const now = new Date().toISOString();
  announcement.current = { id: crypto.randomUUID(), body: body.bodyMd, bodyMd: body.bodyMd, expiresAt: body.expiresAt, dismissed: false, createdAt: now, updatedAt: now, version: 1 };
  return announcement.current;
}
export function editAnnouncement(id: string, body: { version: number; bodyMd?: string; expiresAt?: string | null }) {
  const a = announcement.current;
  if (!a || a.id !== id) return null;
  if (body.bodyMd != null) Object.assign(a, { bodyMd: body.bodyMd, body: body.bodyMd });
  if (body.expiresAt !== undefined) a.expiresAt = body.expiresAt;
  a.version += 1;
  a.updatedAt = new Date().toISOString();
  return a;
}

/* Catalog edits. The rows from printers and the "needs loading" ones are set up once so every state shows. */
CATALOG.forEach((r, i) => {
  if (i < 3) r.origin = "PRINTER";
  if (i === 3) r.hidden = true;
  if (i >= 5) r.loaded = false;
  if (i === 6) r.note = "库存有一整卷";
});

export function addRow(body: { modelIds: string[]; typeId: string; colour: string; colourName?: string | null; note?: string | null; sort?: number }): CatalogRow | null {
  const type = FILAMENT_TYPES.find((x) => x.id === body.typeId);
  if (!type) return null;
  if (CATALOG.some((r) => r.type.id === type.id && r.colour === body.colour)) return null;
  const row: CatalogRow = { id: crypto.randomUUID(), origin: "MANUAL", modelIds: body.modelIds, type, colour: body.colour, colourName: body.colourName ?? null, loaded: false, hidden: false, sort: body.sort ?? CATALOG.length + 1, note: body.note ?? null, version: 1 };
  CATALOG.push(row);
  return row;
}
export function editRow(rowId: string, body: Partial<Omit<CatalogRow, "type">> & { version: number; typeId?: string }): CatalogRow | "missing" | "conflict" {
  const row = CATALOG.find((r) => r.id === rowId);
  if (!row) return "missing";
  if (row.version !== body.version) return "conflict";
  const { typeId, version: _v, ...rest } = body;
  Object.assign(row, rest);
  if (typeId) row.type = FILAMENT_TYPES.find((x) => x.id === typeId) ?? row.type;
  row.version += 1;
  return row;
}
export function deleteRow(rowId: string): boolean {
  const i = CATALOG.findIndex((r) => r.id === rowId);
  if (i < 0) return false;
  CATALOG.splice(i, 1);
  return true;
}
export function addType(body: { brand: string | null; material: string; subType: string | null }) {
  const type = { id: crypto.randomUUID(), brand: body.brand, material: body.material, subType: body.subType, nozzleTempMin: null, nozzleTempMax: null, support: false, pairsWith: [], colours: [], origin: "MANUAL" as const, version: 1 };
  FILAMENT_TYPES.push(type);
  return type;
}
