import { ROLE_PERMISSIONS, type Role } from "@platerelay/shared";
import type { components } from "@platerelay/shared/api";
import type { ApiClient } from "@platerelay/shared/api";
import { setUploader } from "@/lib/upload";
import { getPrefs, listNotifications, loginMethods, markRead, profile, setPrefs, unlink } from "./me";
import { MY_ORDERS, TODO } from "./overview";
import { clearBed, link, release, resolveUnknown, setControl, setGrams, SLOTS, stop, storeFor } from "./actions";
import { addNote, declineReprint, orderDetail, orderRecords, reprint } from "./orderDetail";
import { addPrinter, DAEMONS, discovered, enrollment } from "./daemons";
import { AUDIT, SYSTEM_LOGS } from "./logs";
import { dispatch, dispatchOptions, printUpload, suggestions } from "./dispatch";
import { fileCheck, mockUpload } from "./files";
import { addRow, addType, announcement, createInvite, deleteRow, editAnnouncement, editRow, INVITES, listUsers, publish, revokeInvite, saveForm, form, updateUser } from "./admin";
import { CATALOG, colourName, FILAMENT_TYPES } from "./filaments";
import { models, updateModel } from "./models";
import { cancelMine, myDetail, myRecords, partsReply } from "./myOrders";
import { decide, listOrders, lookupPickup, ORDERS, redeemPickup } from "./orders";
import { BACKUPS, SERVICES, settings, startBackup, STORAGE } from "./settings";
import { resources, submit } from "./submit";
import { cardsOf, eventsOf, jobById, jobsOf, PRINTERS } from "./printers";

/*
 * Development data in the contract's shapes, served in place of the panel when started with VITE_MOCK=1.
 * Requests without a handler here fall through to the real server. Pick who is signed in with
 * ?as=guest|applicant|staff|admin (remembered in this browser).
 */

type Me = components["schemas"]["Me"];
type Handler = (req: Request, url: URL, params: Record<string, string>) => Response | Promise<Response>;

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
    user: { id: p.id, username: p.username, displayName: profile.displayName ?? p.displayName, email: `${p.username}@example.com`, phone: null, role, avatarUrl: profile.avatarUrl, disabled: false, createdAt: "2026-11-08T08:00:00Z", version: profile.version },
    locale: profile.locale ?? (navigator.language.toLowerCase().startsWith("en") ? "en" : "zh-CN"),
    /* The contract adds announcement:manage for administrators; the shared role table does not have it yet. */
    permissions: [...ROLE_PERMISSIONS[role], ...(role === "ADMIN" ? ["announcement:manage"] : [])],
  };
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const problem = (status: number, code: string, errors?: { path: string; code: string }[]) =>
  new Response(JSON.stringify({ type: "about:blank", title: code, status, code, requestId: crypto.randomUUID(), ...(errors ? { errors } : {}) }), {
    status,
    headers: { "content-type": "application/problem+json" },
  });

let failedLogins = 0;

const HANDLERS: Record<string, Handler> = {
  /* Sign-in: password "wrong" fails, a second failure asks for a captcha; the username picks who signs in. ?setup=1 shows first-run setup. */
  "GET /auth/methods": () =>
    json({ register: ["OPEN"], oidc: [{ id: "feishu", displayName: "飞书", iconUrl: null }], emailDomains: null, setupRequired: new URLSearchParams(location.search).has("setup") }),
  "POST /auth/captcha": async () => {
    const salt = crypto.randomUUID().slice(0, 12);
    const number = Math.floor(Math.random() * 20_000);
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(salt + number));
    const challenge = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
    return json({ challengeId: crypto.randomUUID(), provider: "BUILTIN_POW", payload: { algorithm: "SHA-256", challenge, salt, maxNumber: 20_000, signature: "mock" } }, 201);
  },
  "POST /auth/login": async (req) => {
    const body = (await req.json()) as { username: string; password: string; captcha?: unknown };
    if (body.password === "wrong") {
      failedLogins += 1;
      return problem(failedLogins > 1 && !body.captcha ? 400 : 401, failedLogins > 1 && !body.captcha ? "CAPTCHA_REQUIRED" : "BAD_CREDENTIALS");
    }
    failedLogins = 0;
    const role = (["STAFF", "ADMIN"] as const).find((r) => body.username.toUpperCase().includes(r)) ?? "APPLICANT";
    localStorage.setItem(AS_KEY, role.toLowerCase());
    return json(me(role));
  },
  "POST /auth/register": async (req) => {
    const body = (await req.json()) as { username: string };
    if (body.username === "taken") return problem(409, "USERNAME_TAKEN", [{ path: "/username", code: "USERNAME_TAKEN" }]);
    localStorage.setItem(AS_KEY, "applicant");
    return json(me("APPLICANT"), 201);
  },
  "POST /auth/otp": () => new Response(null, { status: 204 }),
  "POST /auth/password-reset": async (req) => {
    const body = (await req.json()) as { otp: string };
    if (body.otp === "000000") return problem(400, "OTP_INVALID");
    localStorage.setItem(AS_KEY, "applicant");
    return json(me("APPLICANT"));
  },
  "POST /setup": () => {
    localStorage.setItem(AS_KEY, "admin");
    return json(me("ADMIN"), 201);
  },
  "GET /me": () => {
    const role = who();
    return role ? json(me(role)) : problem(401, "UNAUTHENTICATED");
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
      printers: cardsOf(staff),
      queue: {
        waiting: 14,
        wait: { minSeconds: 3600, maxSeconds: 7200 },
        ...(staff ? { pendingReview: 3, pendingReviewSince: new Date(Date.now() - 18 * 60_000).toISOString(), pendingRevisions: 1 } : {}),
      },
    };
    return json(overview);
  },
  "GET /announcement": () => {
    const a = announcement.current;
    if (!a) return json(null);
    const { bodyMd, ...shown } = a;
    return json({ ...shown, ...(who() === "ADMIN" ? { bodyMd } : {}), dismissed });
  },
  "PUT /announcement/:announcementId/dismiss": () => {
    dismissed = true;
    return new Response(null, { status: 204 });
  },
  "POST /announcement": async (req) => {
    dismissed = false;
    return adminOnly() ?? json(publish(await req.json()), 201);
  },
  "PATCH /announcement/:announcementId": async (req, _url, { announcementId }) => {
    const denied = adminOnly();
    if (denied) return denied;
    const a = editAnnouncement(announcementId, await req.json());
    return a ? json(a) : problem(409, "STATE_CONFLICT");
  },
  "DELETE /announcement/:announcementId": (_req, _url, { announcementId }) => {
    const denied = adminOnly();
    if (denied) return denied;
    if (announcement.current?.id !== announcementId) return problem(409, "STATE_CONFLICT");
    announcement.current = null;
    return new Response(null, { status: 204 });
  },
  "GET /orders/mine": (_req, url) => {
    if (!who()) return problem(401, "UNAUTHENTICATED");
    const statuses = url.searchParams.get("status")?.split(",");
    /* The overview's orders, then older ended ones borrowed from the console list, a page at a time. */
    const ended = ORDERS.filter((o) => ["COMPLETED", "CANCELLED", "REJECTED", "DISPOSED"].includes(o.status)).map((o) => ({ ...o, isMine: true }));
    const all = [...MY_ORDERS, ...ended].filter((o) => !statuses || statuses.includes(o.status));
    const from = Number(url.searchParams.get("cursor") ?? 0);
    const limit = Number(url.searchParams.get("limit") ?? 20);
    return json({ items: all.slice(from, from + limit), nextCursor: from + limit < all.length ? String(from + limit) : null });
  },
  "GET /todo": () => {
    const role = who();
    return role === "STAFF" || role === "ADMIN" ? json({ items: TODO }) : problem(403, "FORBIDDEN");
  },
  "GET /notifications": (_req, url) => (who() ? json(listNotifications(url)) : problem(401, "UNAUTHENTICATED")),
  "POST /notifications/read": async (req) => {
    markRead((await req.json()) as { ids?: string[]; all?: boolean });
    return new Response(null, { status: 204 });
  },
  /* Name and language; a stale version is refused like the panel does. */
  "PATCH /me": async (req) => {
    const role = who();
    if (!role) return problem(401, "UNAUTHENTICATED");
    const body = (await req.json()) as { version: number; displayName?: string; locale?: "zh-CN" | "en" };
    if (body.displayName !== undefined && !body.displayName.trim()) return problem(422, "VALIDATION_FAILED", [{ path: "/displayName", code: "REQUIRED" }]);
    if (body.displayName !== undefined) profile.displayName = body.displayName.trim();
    if (body.locale) profile.locale = body.locale;
    profile.version++;
    return json(me(role));
  },
  /* The current password "wrong" is refused. */
  "PUT /me/password": async (req) => {
    const body = (await req.json()) as { current?: string; next: string };
    if (body.current === "wrong") return problem(401, "BAD_CREDENTIALS");
    loginMethods.hasPassword = true;
    return new Response(null, { status: 204 });
  },
  "PUT /me/avatar": async (req) => {
    const role = who();
    if (!role) return problem(401, "UNAUTHENTICATED");
    const file = (await req.formData()).get("file");
    if (!(file instanceof Blob)) return problem(422, "VALIDATION_FAILED");
    profile.avatarUrl = URL.createObjectURL(file);
    profile.version++;
    return json(me(role));
  },
  "GET /me/identities": () => (who() ? json(loginMethods) : problem(401, "UNAUTHENTICATED")),
  "DELETE /me/identities/:providerId": (_req, _url, { providerId }) => {
    const r = unlink(providerId);
    return r === "ok" ? json(loginMethods) : r === "missing" ? problem(404, "NOT_FOUND") : problem(409, r);
  },
  "GET /me/notification-prefs": () => (who() ? json({ items: getPrefs() }) : problem(401, "UNAUTHENTICATED")),
  "PUT /me/notification-prefs": async (req) => json({ items: setPrefs(((await req.json()) as { prefs: components["schemas"]["NotificationPref"][] }).prefs) }),
  "GET /printers": () => (staffOnly() ?? json({ items: PRINTERS })),
  "GET /printers/:printerId": (_req, _url, { printerId }) => staffOnly() ?? withPrinter(printerId, (p) => json(p)),
  "GET /printers/:printerId/jobs": (_req, _url, { printerId }) => staffOnly() ?? withPrinter(printerId, (p) => json({ items: jobsOf(p), nextCursor: null })),
  "GET /printers/:printerId/events": (_req, _url, { printerId }) => staffOnly() ?? withPrinter(printerId, (p) => json({ items: eventsOf(p), nextCursor: null })),
  "GET /jobs/:jobId": (_req, _url, { jobId }) => {
    const job = jobById(jobId);
    return staffOnly() ?? (job ? json(job) : problem(404, "NOT_FOUND"));
  },
  "POST /printers/:printerId/control": async (req, _url, { printerId }) =>
    staffOnly() ??
    withPrinter(printerId, async (p) => {
      const { action, args } = (await req.json()) as { action: string; args: Record<string, unknown> };
      if (action === "light") p.controlState.light = !!args.on;
      if (action === "set_speed" && typeof args.level === "string") p.controlState.speed = args.level as typeof p.controlState.speed;
      if (action === "pause" && p.job) p.job.phase = "PAUSED";
      if (action === "resume" && p.job) p.job.phase = "PRINTING";
      setControl(p, action, args);
      p.version += 1;
      return json({ commandId: crypto.randomUUID(), printerId: p.id }, 202);
    }),
  "POST /printers/:printerId/stop": (_req, _url, { printerId }) =>
    staffOnly() ?? withPrinter(printerId, (p) => (stop(p) ? json({ commandId: crypto.randomUUID(), printerId: p.id }, 202) : problem(409, "STATE_CONFLICT"))),
  "POST /printers/:printerId/clear-bed": (_req, _url, { printerId }) => staffOnly() ?? withPrinter(printerId, (p) => (clearBed(p) ? json(p) : problem(409, "STATE_CONFLICT"))),
  "POST /printers/:printerId/release": (_req, _url, { printerId }) => staffOnly() ?? withPrinter(printerId, (p) => (release(p) ? json(p) : problem(409, "STATE_CONFLICT"))),
  "POST /orders/:orderId/store": (_req, _url, { orderId }) => staffOnly() ?? (storeFor(orderId) ? json({ id: orderId, status: "READY" }) : problem(409, "STATE_CONFLICT")),
  "POST /orders/:orderId/resolve-unknown": (_req, _url, { orderId }) => staffOnly() ?? (resolveUnknown(orderId) ? json({ id: orderId }) : problem(409, "STATE_CONFLICT")),
  "GET /orders/:orderId": (_req, _url, { orderId }) => staffOnly() ?? (orderDetail({ id: orderId }) ? json(orderDetail({ id: orderId })) : problem(404, "NOT_FOUND")),
  "GET /orders/by-number/:number": (_req, _url, { number }) => {
    if (who() === "APPLICANT") return myDetail({ number: Number(number) }) ? json(myDetail({ number: Number(number) })) : problem(404, "NOT_FOUND");
    return staffOnly() ?? (orderDetail({ number: Number(number) }) ? json(orderDetail({ number: Number(number) })) : problem(404, "NOT_FOUND"));
  },
  "GET /orders/:orderId/records": (_req, _url, { orderId }) => (who() === "APPLICANT" ? json({ items: myRecords(orderId) }) : (staffOnly() ?? (orderRecords(orderId) ? json({ items: orderRecords(orderId) }) : problem(404, "NOT_FOUND")))),
  "GET /orders/:orderId/timelapses": () => json({ items: [] }),
  "GET /orders/:orderId/parts": () => json(partsReply()),
  /* A ten-minute code; `?pickupTtl=5` in the address makes it expire in five seconds. */
  "POST /orders/:orderId/pickup-code": () => {
    const ttl = Number(new URLSearchParams(location.search).get("pickupTtl") ?? 600);
    const letters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    const part = () => Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join("");
    return json({ code: `PR1-${part()}-${part()}`, expiresAt: new Date(Date.now() + ttl * 1000).toISOString() }, 201);
  },
  "POST /orders/:orderId/cancel": (_req, _url, { orderId }) => (cancelMine(orderId) ? json(cancelMine(orderId)) : problem(422, "ORDER_DISPATCHED")),
  "POST /jobs/:jobId/skip-parts": () => json({ commandId: crypto.randomUUID() }, 202),
  "POST /orders/:orderId/notes": async (req, _url, { orderId }) => {
    const body = (await req.json()) as { note: string; noteVisible?: boolean };
    const r = addNote(orderId, body.note, body.noteVisible ?? false);
    return staffOnly() ?? (r ? json(r, 201) : problem(404, "NOT_FOUND"));
  },
  "POST /orders/:orderId/reprint": async (req, _url, { orderId }) => {
    const body = (await req.json()) as { note?: string | null };
    return staffOnly() ?? (reprint(orderId, body.note ?? null) ? json({ id: orderId, status: "QUEUED" }) : problem(409, "STATE_CONFLICT"));
  },
  "POST /orders/:orderId/decline-reprint": async (req, _url, { orderId }) => {
    const body = (await req.json()) as { reason: string };
    return staffOnly() ?? (declineReprint(orderId, body.reason) ? json({ id: orderId, status: "FAILED" }) : problem(409, "STATE_CONFLICT"));
  },
  "GET /orders": (_req, url) => staffOnly() ?? json(listOrders(url)),
  "POST /orders/:orderId/approve": (_req, _url, { orderId }) => staffOnly() ?? (decide(orderId, true) ? json(orderDetail({ id: orderId })) : problem(409, "STATE_CONFLICT")),
  "POST /orders/:orderId/reject": (_req, _url, { orderId }) => staffOnly() ?? (decide(orderId, false) ? json(orderDetail({ id: orderId })) : problem(409, "STATE_CONFLICT")),
  "POST /orders/:orderId/dispose": () => staffOnly() ?? problem(409, "STATE_CONFLICT"),
  "GET /queue/suggestions": () => staffOnly() ?? json({ items: suggestions() }),
  "GET /settings/public": () => json({ uploadLimits: { modelFileBytes: 200 * 1024 * 1024, imageBytes: 10 * 1024 * 1024 } }),
  "GET /settings": () => adminOnly() ?? json(settings.list()),
  "PUT /settings/:section": async (req, _url, { section }) => {
    const denied = adminOnly();
    if (denied) return denied;
    const body = await req.json();
    if (section === "orders" && body.values.queueOrder && body.values.queueOrder !== settings.list().items.find((x) => x.section === "orders")?.values.queueOrder) return problem(409, "QUEUE_NOT_EMPTY");
    const r = settings.save(section!, body);
    return r.status === 200 ? json(r.data) : problem(r.status, r.status === 404 ? "NOT_FOUND" : "VERSION_CONFLICT");
  },
  "GET /settings/services": () => adminOnly() ?? json({ items: SERVICES }),
  "POST /settings/services/:service/test": (_req, _url, { service }) =>
    adminOnly() ?? json(service === "smtp" ? { ok: false, detail: "535 5.7.8 Authentication failed (smtp.example.org:465)" } : { ok: true, detail: null }),
  "POST /settings/notifications/events/:event/test": () =>
    adminOnly() ?? json({ items: [{ channel: "mail", ok: true, detail: null }, { channel: "feishu", ok: false, detail: "当前用户没有绑定飞书" }] }),
  "POST /settings/images": () => adminOnly() ?? json({ imageId: "00000000-0000-4000-8000-00000000a1c0", url: "/favicon.svg" }, 201),
  "GET /settings/data/storage": () => adminOnly() ?? json(STORAGE),
  "GET /backups": (_req, url) => adminOnly() ?? json(page(BACKUPS, url)),
  "POST /backups": () => {
    const denied = adminOnly();
    if (denied) return denied;
    if (BACKUPS[0]?.status === "RUNNING") return problem(409, "BACKUP_IN_PROGRESS");
    return json(startBackup(), 202);
  },
  "GET /resources": () => json(resources()),
  "GET /form": () => (who() ? json(form) : problem(401, "UNAUTHENTICATED")),
  "PUT /form": async (req) => {
    const denied = adminOnly();
    if (denied) return denied;
    const saved = saveForm(await req.json());
    return saved ? json(saved) : problem(409, "VERSION_CONFLICT");
  },
  "POST /orders": async (req) => {
    const orders = submit(await req.json());
    return orders ? json({ orders }, 201) : problem(422, "FILE_EXPIRED");
  },
  "GET /files/:fileId/check": (_req, _url, { fileId }) => {
    const check = fileCheck(fileId);
    return check ? json(check) : problem(404, "NOT_FOUND");
  },
  "POST /printers/:printerId/print-file": async (req, _url, { printerId }) => {
    const denied = staffOnly();
    if (denied) return denied;
    const { fileId, plate } = (await req.json()) as { fileId: string; plate: number };
    const sent = printUpload(printerId, fileId, plate);
    return sent === "conflict" ? problem(409, "STATE_CONFLICT") : json(sent, 202);
  },
  "GET /printers/:printerId/dispatch-options": (_req, url, { printerId }) => {
    const fileId = url.searchParams.get("fileId");
    const source = fileId ? { fileId, plate: Number(url.searchParams.get("plate") ?? 1) } : { orderId: url.searchParams.get("orderId") ?? "" };
    const options = dispatchOptions(printerId, source, url.searchParams.get("flowCalibration"));
    if (options === "not_found") return problem(404, "NOT_FOUND");
    if (options === "not_available") return problem(409, "PRINTER_NOT_AVAILABLE");
    return staffOnly() ?? json(options);
  },
  "POST /printers/:printerId/dispatch": async (req, _url, { printerId }) => {
    const denied = staffOnly();
    if (denied) return denied;
    const { orderId } = (await req.json()) as { orderId: string };
    const sent = dispatch(printerId, orderId);
    return sent === "conflict" ? problem(409, "STATE_CONFLICT") : json(sent, 202);
  },
  "POST /jobs/:jobId/link": async (req, _url, { jobId }) => {
    const { orderId } = (await req.json()) as { orderId: string };
    return staffOnly() ?? (link(jobId, orderId) ? json(jobById(jobId) ?? { id: jobId }) : problem(409, "STATE_CONFLICT"));
  },
  "GET /pickup/:code": (_req, _url, { code }) => staffOnly() ?? (lookupPickup(code) ? json(lookupPickup(code)) : problem(404, "NOT_FOUND")),
  "POST /pickup/:code/redeem": (_req, _url, { code }) => staffOnly() ?? ((r) => (r ? json(r) : problem(404, "NOT_FOUND")))(redeemPickup(code)),
  "GET /pickup/slots": () => staffOnly() ?? json(SLOTS),
  "GET /daemons": () => adminOnly() ?? json({ items: DAEMONS }),
  "POST /daemons/enrollments": () => adminOnly() ?? json(enrollment(), 201),
  "PATCH /daemons/:daemonId": async (req, _url, { daemonId }) => {
    const denied = adminOnly();
    if (denied) return denied;
    const d = DAEMONS.find((x) => x.id === daemonId);
    if (!d) return problem(404, "NOT_FOUND");
    const body = await req.json();
    if (body.version !== d.version) return problem(409, "VERSION_CONFLICT");
    d.name = body.name;
    d.version += 1;
    return json(d);
  },
  "POST /daemons/:daemonId/rekey": (_req, _url, { daemonId }) => {
    const d = DAEMONS.find((x) => x.id === daemonId);
    if (!d) return problem(404, "NOT_FOUND");
    d.keyFingerprint = null;
    d.keyReplacedAt = new Date().toISOString();
    d.version += 1;
    return adminOnly() ?? json(enrollment(), 201);
  },
  "DELETE /daemons/:daemonId": (_req, _url, { daemonId }) => {
    const i = DAEMONS.findIndex((x) => x.id === daemonId);
    if (i < 0) return problem(404, "NOT_FOUND");
    DAEMONS.splice(i, 1);
    return adminOnly() ?? new Response(null, { status: 204 });
  },
  "GET /audit": (_req, url) => adminOnly() ?? json(page(AUDIT.filter((e) => (!url.searchParams.get("from") || e.at >= url.searchParams.get("from")!) && (!url.searchParams.get("actorId") || e.actor?.id === url.searchParams.get("actorId")) && (!url.searchParams.get("action") || e.action === url.searchParams.get("action")) && (!url.searchParams.get("targetType") || e.targetType === url.searchParams.get("targetType"))), url)),
  "GET /system-logs": (_req, url) =>
    adminOnly() ??
    json(page(SYSTEM_LOGS.filter((e) => (!url.searchParams.get("level") || e.level === url.searchParams.get("level")) && (!url.searchParams.get("source") || e.source === url.searchParams.get("source")) && (!url.searchParams.get("requestId") || e.lastContext.requestId === url.searchParams.get("requestId"))), url)),
  "GET /daemons/:daemonId/discovered": (_req, _url, { daemonId }) => {
    const found = discovered(daemonId);
    return adminOnly() ?? (found ? json({ items: found }) : problem(404, "NOT_FOUND"));
  },
  "POST /printers": async (req) => {
    const denied = adminOnly();
    if (denied) return denied;
    const added = addPrinter(await req.json());
    return added === "taken" ? problem(409, "STATE_CONFLICT") : json(added, 201);
  },
  "GET /printer-models": () => staffOnly() ?? json({ items: models() }),
  "PATCH /printer-models/:modelId": async (req, _url, { modelId }) => {
    const denied = staffOnly();
    if (denied) return denied;
    const result = updateModel(modelId, await req.json());
    if (result === "conflict") return problem(409, "VERSION_CONFLICT");
    if (result === "invalid") return problem(422, "VALIDATION_FAILED");
    return result ? json(result) : problem(404, "NOT_FOUND");
  },
  "GET /filament-types": () => staffOnly() ?? json({ items: FILAMENT_TYPES }),
  "GET /catalog": () => staffOnly() ?? json({ items: CATALOG }),
  "POST /catalog": async (req) => {
    const denied = staffOnly();
    if (denied) return denied;
    const row = addRow(await req.json());
    return row ? json(row, 201) : problem(409, "STATE_CONFLICT");
  },
  "PATCH /catalog/:rowId": async (req, _url, { rowId }) => {
    const denied = staffOnly();
    if (denied) return denied;
    const row = editRow(rowId, await req.json());
    return row === "missing" ? problem(404, "NOT_FOUND") : row === "conflict" ? problem(409, "VERSION_CONFLICT") : json(row);
  },
  "DELETE /catalog/:rowId": (_req, _url, { rowId }) => staffOnly() ?? (deleteRow(rowId) ? new Response(null, { status: 204 }) : problem(404, "NOT_FOUND")),
  "POST /filament-types": async (req) => staffOnly() ?? json(addType(await req.json()), 201),
  "GET /users": (_req, url) => adminOnly() ?? json(listUsers(url)),
  "PATCH /users/:userId": async (req, _url, { userId }) => {
    const denied = adminOnly();
    if (denied) return denied;
    const u = updateUser(userId, await req.json());
    return u === "missing" ? problem(404, "NOT_FOUND") : u === "conflict" ? problem(409, "VERSION_CONFLICT") : json(u);
  },
  "GET /invites": () => adminOnly() ?? json({ items: INVITES }),
  "POST /invites": async (req) => {
    const denied = adminOnly();
    if (denied) return denied;
    const made = createInvite(await req.json());
    return made ? json(made, 201) : problem(409, "STATE_CONFLICT");
  },
  "DELETE /invites/:inviteId": (_req, _url, { inviteId }) => adminOnly() ?? (revokeInvite(inviteId) ? new Response(null, { status: 204 }) : problem(409, "STATE_CONFLICT")),
  "PUT /printers/:printerId/trays/:unit/:slot/filament": async (req, _url, { printerId, unit, slot }) =>
    staffOnly() ??
    withPrinter(printerId, async (p) => {
      const { typeId, colour } = (await req.json()) as { typeId: string; colour: string };
      const tray = p.trays.find((x) => x.unit === Number(unit) && x.slot === Number(slot));
      const type = FILAMENT_TYPES.find((x) => x.id === typeId);
      if (!tray || !type) return problem(404, "NOT_FOUND");
      if (tray.rfid || !tray.material) return problem(409, "STATE_CONFLICT");
      Object.assign(tray, { typeId, material: type.material, subType: type.subType, colour, colourName: colourName(typeId, colour) });
      return json({ commandId: crypto.randomUUID(), printerId: p.id }, 202);
    }),
  "PUT /printers/:printerId/trays/:unit/:slot/grams": async (req, _url, { printerId, unit, slot }) =>
    staffOnly() ??
    withPrinter(printerId, async (p) => {
      const { grams } = (await req.json()) as { grams: number };
      const tray = setGrams(p, Number(unit), Number(slot), grams);
      return tray ? json(tray) : problem(404, "NOT_FOUND");
    }),
  "PATCH /printers/:printerId": async (req, _url, { printerId }) =>
    staffOnly() ??
    withPrinter(printerId, async (p) => {
      const body = (await req.json()) as { version: number; note?: string | null; name?: string };
      if (body.version !== p.version) return problem(409, "VERSION_CONFLICT");
      if (body.note !== undefined) p.note = body.note || null;
      if (body.name !== undefined) p.name = body.name;
      p.version += 1;
      return json(p);
    }),
  "DELETE /printers/:printerId": (_req, _url, { printerId }) =>
    staffOnly() ??
    withPrinter(printerId, (p) => {
      if (p.job) return problem(422, "RULE_VIOLATION");
      PRINTERS.splice(PRINTERS.indexOf(p), 1);
      return new Response(null, { status: 204 });
    }),
  "PUT /printers/:printerId/maintenance": async (req, _url, { printerId }) =>
    staffOnly() ??
    withPrinter(printerId, async (p) => {
      const { reason } = (await req.json()) as { reason: string };
      p.maintenance = { since: p.maintenance?.since ?? new Date().toISOString(), by: { id: PEOPLE.ADMIN.id, name: PEOPLE.ADMIN.displayName, avatarUrl: null }, reason };
      p.version += 1;
      return json(p);
    }),
  "DELETE /printers/:printerId/maintenance": (_req, _url, { printerId }) =>
    staffOnly() ??
    withPrinter(printerId, (p) => {
      if (!p.maintenance) return problem(409, "STATE_CONFLICT");
      p.maintenance = null;
      p.version += 1;
      return json(p);
    }),
};

/* Cursor paging over a list: the cursor is the index of the next item. */
function page<T>(all: T[], url: URL) {
  const from = Number(url.searchParams.get("cursor") ?? 0);
  const limit = Number(url.searchParams.get("limit") ?? 20);
  return { items: all.slice(from, from + limit), nextCursor: from + limit < all.length ? String(from + limit) : null };
}

function staffOnly(): Response | null {
  const role = who();
  if (!role) return problem(401, "UNAUTHENTICATED");
  return role === "APPLICANT" ? problem(403, "FORBIDDEN") : null;
}

function adminOnly(): Response | null {
  const role = who();
  if (!role) return problem(401, "UNAUTHENTICATED");
  return role === "ADMIN" ? null : problem(403, "FORBIDDEN");
}

function withPrinter(id: string, f: (p: (typeof PRINTERS)[number]) => Response | Promise<Response>) {
  const p = PRINTERS.find((x) => x.id === id);
  return p ? f(p) : problem(404, "NOT_FOUND");
}

/* "GET /printers/:printerId" matches GET /printers/123 with { printerId: "123" }. */
function route(method: string, path: string): [Handler, Record<string, string>] | null {
  const exact = HANDLERS[`${method} ${path}`];
  if (exact) return [exact, {}];
  const parts = path.split("/");
  for (const [key, handler] of Object.entries(HANDLERS)) {
    const [m, pattern] = key.split(" ");
    if (m !== method || !pattern.includes(":")) continue;
    const want = pattern.split("/");
    if (want.length !== parts.length) continue;
    const params: Record<string, string> = {};
    if (want.every((w, i) => (w.startsWith(":") ? ((params[w.slice(1)] = decodeURIComponent(parts[i])), true) : w === parts[i]))) return [handler, params];
  }
  return null;
}

let dismissed = false;

export function installMock(api: ApiClient, prefix: string) {
  setUploader(mockUpload);
  /* ?mockDelay=1500 on the page holds every answer but the session's that long, to see loading states; ?mockFail=1 fails every read but the session's. */
  const page = new URLSearchParams(window.location.search);
  const delay = Number(page.get("mockDelay")) || 0;
  const fail = page.get("mockFail") === "1";
  api.use({
    async onRequest({ request }) {
      const url = new URL(request.url);
      const found = route(request.method, url.pathname.slice(prefix.length));
      if (found && delay > 0 && !url.pathname.endsWith("/me")) await new Promise((r) => setTimeout(r, delay));
      if (found && fail && request.method === "GET" && !url.pathname.endsWith("/me")) return problem(503, "UPSTREAM_UNAVAILABLE");
      return found?.[0](request, url, found[1]);
    },
  });
}
