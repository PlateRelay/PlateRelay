import type { components } from "@platerelay/shared/api";

/* The audit and system logs in mock mode: the entries the canvas draws, then older ones so both run to several pages. */

type AuditEntry = components["schemas"]["AuditEntry"];
type SystemLogEntry = components["schemas"]["SystemLogEntry"];

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const WANG = { id: "0193a000-0000-7000-8000-000000000003", name: "王工", avatarUrl: null };
const ZHAO = { id: "0193a000-0000-7000-8000-000000000002", name: "赵雨", avatarUrl: null };
const LI = { id: "0193b000-0000-7000-8000-000000000001", name: "李明", avatarUrl: null };
const WU = { id: "0193a000-0000-7000-8000-000000000907", name: "吴桐", avatarUrl: null };

let n = 0;
const entry = (minutes: number, actor: AuditEntry["actor"], action: string, targetType: string | null, targetId: string | null, more: Partial<AuditEntry> = {}): AuditEntry => ({
  id: ++n,
  at: ago(minutes),
  actorType: actor ? "USER" : "SYSTEM",
  actor,
  action,
  targetType,
  targetId,
  before: null,
  after: null,
  reason: null,
  result: "OK",
  requestId: `req_${(1e12 + n * 7919).toString(36).toUpperCase()}`,
  ip: actor ? "192.168.1.23" : null,
  ...more,
});

const DRAWN: AuditEntry[] = [
  entry(4, WANG, "settings.update", "settings", "pickup", { before: { codeTtlDays: 7, storageSlots: "A-1 … A-12" }, after: { codeTtlDays: 14, storageSlots: "A-1 … A-16" } }),
  entry(15, ZHAO, "printer.tray.update", "printer", "X2D-01", { before: { tray: "A2", material: "PLA", colour: "#FFFFFF" }, after: { tray: "A2", material: "PETG", colour: "#1F79E5" } }),
  entry(23, ZHAO, "printer.attention.release", "printer", "H2D-01", { reason: "喷嘴堵塞已清理" }),
  entry(30, null, "printer.host.update", "printer", "X2D-02", { before: { host: "192.168.1.104" }, after: { host: "192.168.1.106" } }),
  entry(37, WANG, "queue.reorder", "order", "PR1-7K2M"),
  entry(55, LI, "timelapse.view", "order", "PR1-3H8N"),
  entry(72, ZHAO, "printer.pause", "printer", "X2D-01", { result: "FAILED" }),
  entry(85, WU, "settings.update", "settings", "orders", { result: "DENIED", ip: "192.168.1.88" }),
  entry(104, null, "daemon.connection.replaced", "daemon", "打印区", { actorType: "DAEMON", before: { ip: "192.168.1.23" }, after: { ip: "192.168.1.57" } }),
  entry(123, WANG, "daemon.enrollment.create", "daemon", null),
];
const ACTIONS = ["order.approve", "order.reject", "printer.tray.update", "settings.update", "user.update", "invite.create", "catalog.update"];
const OLDER = Array.from({ length: 64 }, (_, i) => entry(140 + i * 47, [WANG, ZHAO][i % 2], ACTIONS[i % ACTIONS.length], ["order", "printer", "settings", "user", "invite", "catalog"][i % 6], `#${String(60 - i).padStart(4, "0")}`));
export const AUDIT: AuditEntry[] = [...DRAWN, ...OLDER];

const log = (minutes: number, level: SystemLogEntry["level"], source: string, code: string | null, message: string, count: number, lastContext: Record<string, unknown> = {}): SystemLogEntry => ({
  id: crypto.randomUUID(),
  level,
  source,
  code,
  message,
  firstSeenAt: ago(minutes + count * 30),
  lastSeenAt: ago(minutes),
  count,
  lastContext,
});

export const SYSTEM_LOGS: SystemLogEntry[] = [
  log(20, "WARN", "email", "SMTP_AUTH_FAILED", "邮件发送失败：535 5.7.8 Authentication failed", 12, { channel: "EMAIL" }),
  log(35, "ERROR", "panel", "TypeError", "未处理的异常 TypeError", 1, {
    requestId: "01JDQ7X3M2K9R4T8V6W0YB5C1E",
    method: "POST",
    path: "/api/v1/orders",
    status: 500,
    version: "0.3.2",
    durationMs: 184,
    err: { type: "TypeError", message: "Cannot read properties of undefined (reading 'plates')", stack: "TypeError: Cannot read properties of undefined (reading 'plates')\n    at OrdersService.create (orders.service.ts:212:31)\n    at OrdersController.submit (orders.controller.ts:58:12)" },
  }),
  log(130, "ERROR", "backup", "EACCES", "备份失败，2 个文件读取失败", 1, { err: { type: "Error", message: "EACCES: permission denied, open '/data/objects/plates/0193…'" } }),
  log(145, "WARN", "timelapse", null, "延时摄影保存失败", 3, { printerId: "X2D-01", jobId: "#0031" }),
  log(230, "WARN", "captcha", "UPSTREAM_UNAVAILABLE", "自定义人机验证服务无响应，已改用内置验证", 27, { err: { type: "Error", message: "connect ETIMEDOUT 10.0.0.8:443" } }),
  log(300, "WARN", "daemon", "DAEMON_OUTDATED", "守护进程版本过低：0.2.9，需要 0.3.0 或更高", 1, { daemonId: "打印区" }),
  log(400, "WARN", "panel", "ENOENT", "清理过期文件时跳过 4 个对象", 1, { err: { type: "Error", message: "ENOENT: no such file or directory" } }),
  log(800, "WARN", "panel", "LOGIN_THROTTLED", "账户 lilei 连续登录失败，已要求人机验证", 2, { ip: "192.168.1.88" }),
  log(1100, "WARN", "storage", "LOW_SPACE", "存储目录剩余空间不足 5%", 6, { path: "/data", freeBytes: 3.1 * 1024 ** 3 }),
  ...Array.from({ length: 30 }, (_, i) => log(1200 + i * 90, i % 4 ? "WARN" : "ERROR", ["email", "panel", "storage", "daemon"][i % 4], null, `较早的问题 ${i + 1}`, 1 + (i % 5))),
];
