import type { components } from "@platerelay/shared/api";

type Section = components["schemas"]["SettingsSection"];
type Backup = components["schemas"]["Backup"];
type Secret = Section["secrets"][string];

const ADMIN = { id: "00000000-0000-4000-8000-000000000001", name: "王工", avatarUrl: null };
const hour = 3600_000;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
const secret = (hint: string | null, updatedAt: string | null = "2026-11-18T08:00:00Z"): Secret => ({ set: true, fromEnv: false, updatedAt, hint });
const fromEnv: Secret = { set: true, fromEnv: true, updatedAt: null, hint: null };

const EVENTS = ["ORDER_APPROVED", "ORDER_REJECTED", "PRINT_STARTED", "PRINT_FAILED", "REPRINT", "RESUBMIT_REQUIRED", "READY_FOR_PICKUP", "ORDER_CANCELLED", "PICKUP_OVERDUE", "TODO_CREATED", "REVIEW_PENDING"];
const defaultTemplate = (event: string) => ({
  enabled: true,
  templates: {
    SMTP: {
      "zh-CN": { subject: `[{{site_name}}] 订单 {{order_no}} ${event}`, body: "{{user_name}}，你好：\n\n你的订单 {{order_no}}「{{order_title}}」状态已更新。\n\n[查看订单]({{order_url}})" },
      en: { subject: `[{{site_name}}] Order {{order_no}} ${event}`, body: "Hi {{user_name}},\n\nYour order {{order_no}} “{{order_title}}” has an update.\n\n[View order]({{order_url}})" },
    },
    FEISHU: {
      "zh-CN": { subject: "", body: "你的订单 {{order_no}}「{{order_title}}」状态已更新。[查看订单]({{order_url}})" },
      en: { subject: "", body: "Your order {{order_no}} “{{order_title}}” has an update. [View order]({{order_url}})" },
    },
  },
});
const eventDefaults = Object.fromEntries(EVENTS.map((e) => [e, defaultTemplate(e)]));
const eventValues = structuredClone(eventDefaults) as Record<string, ReturnType<typeof defaultTemplate>>;
eventValues.READY_FOR_PICKUP!.templates.SMTP["zh-CN"] = {
  subject: "[{{site_name}}] 订单 {{order_no}} 可以取件了",
  body: "{{user_name}}，你好：\n\n你的订单 {{order_no}}「{{order_title}}」已打印完成，可以取件了。\n\n请到 **{{pickup_location}}** 出示取件码，开放时间 9:00–21:00。\n\n[查看取件码]({{order_url}})",
};
eventValues.PICKUP_OVERDUE!.templates.SMTP["zh-CN"].subject = "[{{site_name}}] 订单 {{order_no}} 还没有取走";

const sections: Section[] = [
  {
    section: "site",
    values: { orgName: "PlateRelay", siteIconId: null, timezone: "Asia/Shanghai", defaultLocale: "zh-CN", overviewPublic: true, guestFileName: true, guestStream: false },
    defaults: { orgName: "PlateRelay", siteIconId: null, timezone: "Asia/Shanghai", defaultLocale: "zh-CN", overviewPublic: true, guestFileName: true, guestStream: false },
    secrets: {},
    info: { siteIconUrl: null },
    version: 4,
    updatedAt: ago(30 * 24 * hour),
    updatedBy: ADMIN,
  },
  {
    section: "accounts",
    values: {
      registerMethods: ["INVITE"],
      termsMd: "## 用户协议\n\n1. 请勿打印违法物品。\n2. 取件码仅限本人使用。",
      privacyMd: "",
      emailOtpCaptcha: "AUTO",
      providers: [
        { id: "feishu", kind: "FEISHU", name: "飞书", clientId: "cli_a7f2c9d01e", issuer: null, iconId: null, allowRegister: true, required: true },
        { id: "gitlab", kind: "GITLAB", name: "GitLab", clientId: "platerelay", issuer: "https://gitlab.example.org", iconId: null, allowRegister: false, required: false },
      ],
      sms: { provider: "ALIYUN", accessKeyId: "LTAI5tQ9xKp2Wm", signName: "PlateRelay", templateId: "SMS_472910385", codeVar: "code" },
      captcha: { provider: "BUILTIN", scriptUrl: "", verifyUrl: "", tokenField: "", siteKey: "" },
    },
    defaults: { registerMethods: ["INVITE"], termsMd: "", privacyMd: "", emailOtpCaptcha: "AUTO", providers: [], sms: null, captcha: { provider: "BUILTIN", scriptUrl: "", verifyUrl: "", tokenField: "", siteKey: "" } },
    secrets: { "providers.feishu.clientSecret": secret("7c2e"), "providers.gitlab.clientSecret": secret("b41d", "2026-11-20T08:00:00Z"), "sms.accessKeySecret": secret("K3fz"), "captcha.secretKey": { set: false, fromEnv: false, updatedAt: null, hint: null } },
    info: { callbackBase: "https://print.example.org/auth/callback/" },
    version: 7,
    updatedAt: ago(26 * 24 * hour),
    updatedBy: ADMIN,
  },
  {
    section: "orders",
    values: {
      outOfBounds: "REJECT",
      metadataMismatch: "WARN",
      showResources: true,
      showWait: true,
      captchaFromNthFile: 3,
      submitNoticeMd: "## 提交前请确认\n\n1. 模型已按 {{站点名称}} 的打印机型号切片。\n2. 单个订单预计打印时长不超过 **8 小时**。\n3. 请在取件码有效期内到 {{取件地点}} 取件。",
      maxUnfinishedPerUser: 0,
      applicantPicksBed: false,
      queueOrder: "SUBMITTED",
      revisionEnabled: true,
      revisionMaxCount: 3,
      revisionThresholdMinutes: 15,
      revisionBeyondThreshold: "STEP_BACK",
      revisionPlacesPerStep: 1,
      revisionMinutesPerStep: 15,
      modelSwitchMax: 1,
      modelSwitchPlace: "KEEP",
      modelSwitchExtraPlaces: 0,
      dualToSingleCounts: false,
      pickupCodeMinutes: 10,
      unclaimedReminderHours: 24,
      storageZones: [{ zone: "A", rows: 4, cells: 5 }],
      pickupLocation: "3 楼服务台",
    },
    defaults: {
      outOfBounds: "REJECT",
      metadataMismatch: "WARN",
      showResources: true,
      showWait: true,
      captchaFromNthFile: 3,
      submitNoticeMd: "",
      maxUnfinishedPerUser: 0,
      applicantPicksBed: false,
      queueOrder: "SUBMITTED",
      revisionEnabled: true,
      revisionMaxCount: 3,
      revisionThresholdMinutes: 15,
      revisionBeyondThreshold: "STEP_BACK",
      revisionPlacesPerStep: 1,
      revisionMinutesPerStep: 15,
      modelSwitchMax: 1,
      modelSwitchPlace: "KEEP",
      modelSwitchExtraPlaces: 0,
      dualToSingleCounts: false,
      pickupCodeMinutes: 10,
      unclaimedReminderHours: 24,
      storageZones: [{ zone: "A", rows: 4, cells: 5 }],
      pickupLocation: "",
    },
    secrets: {},
    info: {},
    version: 12,
    updatedAt: ago(3 * 24 * hour),
    updatedBy: ADMIN,
  },
  {
    section: "filament",
    values: { subTypeMismatch: "WARN", sameColourDeltaE: 5, similarColourDeltaE: 15, mismatchReasons: ["该颜色已用完", "相近色可接受", "用户同意"], spoolGrams: 1000, refillBelowGrams: 100 },
    defaults: { subTypeMismatch: "WARN", sameColourDeltaE: 5, similarColourDeltaE: 15, mismatchReasons: ["该颜色已用完", "相近色可接受", "申请者同意"], spoolGrams: 1000, refillBelowGrams: 100 },
    secrets: {},
    info: {},
    version: 2,
    updatedAt: null,
    updatedBy: null,
  },
  {
    section: "devices",
    values: {
      watchedSnapshotSeconds: 10,
      viewersPerPrinter: 20,
      streamingPrinters: 4,
      unwatchedSnapshotMinutes: 5,
      snapshotUploadMbps: 1,
      pausedReminderMinutes: 15,
      refreshIntervalSeconds: 10,
      clearBedReminderMinutes: 10,
      timelapse: true,
      bedLeveling: "AUTO",
      flowCalibration: "AUTO",
      nozzleOffsetCalibration: "AUTO",
      transferIdleTimeoutSeconds: 60,
      startUnconfirmedSeconds: 60,
    },
    defaults: {
      watchedSnapshotSeconds: 10,
      viewersPerPrinter: 20,
      streamingPrinters: 4,
      unwatchedSnapshotMinutes: 5,
      snapshotUploadMbps: 1,
      pausedReminderMinutes: 15,
      refreshIntervalSeconds: 10,
      clearBedReminderMinutes: 10,
      timelapse: true,
      bedLeveling: "AUTO",
      flowCalibration: "AUTO",
      nozzleOffsetCalibration: "AUTO",
      transferIdleTimeoutSeconds: 60,
      startUnconfirmedSeconds: 60,
    },
    secrets: {},
    info: {},
    version: 1,
    updatedAt: null,
    updatedBy: null,
  },
  {
    section: "notifications",
    values: {
      channels: [
        { id: "mail", kind: "SMTP", name: "邮件", enabled: true, host: "smtp.example.org", port: 465, security: "SSL", username: "noreply@example.org", from: "PlateRelay <noreply@example.org>", signatureMd: "—\n{{site_name}} · 3 号馆打印站\n联系电话 {{contact_phone}}" },
        { id: "feishu", kind: "FEISHU", name: "飞书", enabled: true, providerId: "feishu" },
      ],
      events: eventValues,
    },
    defaults: { channels: [], events: eventDefaults },
    secrets: { "channels.mail.password": fromEnv },
    info: {},
    version: 5,
    updatedAt: ago(10 * 24 * hour),
    updatedBy: ADMIN,
  },
  {
    section: "data",
    values: { unsubmittedFileMinutes: 120, retentionDays: 45, timelapseRetentionDays: 30, backupSchedule: "DAILY", backupEveryHours: 6, backupAt: "03:00", backupKeep: 7 },
    defaults: { unsubmittedFileMinutes: 120, retentionDays: 45, timelapseRetentionDays: 30, backupSchedule: "DAILY", backupEveryHours: 6, backupAt: "03:00", backupKeep: 7 },
    secrets: {},
    info: { backupDirectory: "/data/backups", backupSameDisk: true },
    version: 3,
    updatedAt: null,
    updatedBy: null,
  },
];

export const settings = {
  list: () => ({ items: structuredClone(sections) }),
  save(name: string, body: { version: number; values: Record<string, unknown>; secrets?: Record<string, string> }) {
    const s = sections.find((x) => x.section === name);
    if (!s) return { status: 404 as const };
    if (body.version !== s.version) return { status: 409 as const, code: "VERSION_CONFLICT" };
    s.values = { ...s.values, ...body.values };
    for (const [k, v] of Object.entries(body.secrets ?? {})) s.secrets[k] = secret(v.length >= 12 ? v.slice(-4) : null, new Date().toISOString());
    for (const k of Object.keys(s.secrets)) if (!secretStillUsed(s, k)) delete s.secrets[k];
    s.version += 1;
    s.updatedAt = new Date().toISOString();
    s.updatedBy = ADMIN;
    return { status: 200 as const, data: structuredClone(s) };
  },
};

/** A secret of a provider or channel that has been deleted goes with it. */
function secretStillUsed(s: Section, key: string): boolean {
  const [list, id] = key.split(".");
  if (list !== "providers" && list !== "channels") return true;
  return ((s.values[list] as { id: string }[] | undefined) ?? []).some((x) => x.id === id);
}

export const SERVICES: components["schemas"]["ServiceStatus"][] = [
  { service: "smtp", lastSuccessAt: ago(30 * hour), lastFailureAt: ago(2 * hour), lastFailureCode: "SMTP_AUTH_FAILED", lastFailureMessage: "535 5.7.8 Authentication failed (smtp.example.org:465)" },
  { service: "feishu", lastSuccessAt: ago(hour), lastFailureAt: null, lastFailureCode: null, lastFailureMessage: null },
  { service: "sms", lastSuccessAt: ago(5 * hour), lastFailureAt: null, lastFailureCode: null, lastFailureMessage: null },
];

export const STORAGE: components["schemas"]["StorageUsage"] = { kind: "LOCAL", directory: "/data/objects", usedBytes: 2.4 * 1024 ** 3, fileCount: 3412, diskUsedBytes: 214 * 1024 ** 3, diskTotalBytes: 400 * 1024 ** 3 };

const day = 24 * hour;
const at = (daysAgo: number, h: number, m = 0) => {
  const d = new Date(Date.now() - daysAgo * day);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
};
const done = (id: number, started: string, added: number, kind: Backup["kind"] = "SCHEDULED"): Backup => ({
  id: `00000000-0000-4000-8000-0000000b${String(id).padStart(4, "0")}`,
  kind,
  status: "SUCCEEDED",
  startedAt: started,
  finishedAt: started,
  snapshotAt: started,
  addedBytes: added,
  failedObjects: null,
  errorCode: null,
  error: null,
  createdBy: kind === "MANUAL" ? ADMIN : null,
});
export const BACKUPS: Backup[] = [
  done(1, at(1, 3), 46 * 1024 ** 2),
  done(2, at(2, 3), 212 * 1024 ** 2),
  { ...done(3, at(3, 3), 0), status: "FAILED", addedBytes: null, errorCode: "STORAGE_FULL", error: "ENOSPC: no space left on device, write '/data/backups/snap-1207'" },
  done(4, at(4, 3), 18 * 1024 ** 2),
  done(5, at(5, 15, 42), 95 * 1024 ** 2, "MANUAL"),
  done(6, at(5, 3), 31 * 1024 ** 2),
  done(7, at(6, 3), 1.6 * 1024 ** 3),
  ...Array.from({ length: 14 }, (_, i) => done(8 + i, at(7 + i, 3), (20 + i * 7) * 1024 ** 2)),
];
export function startBackup(): Backup {
  const b: Backup = { ...done(900 + BACKUPS.length, new Date().toISOString(), 0, "MANUAL"), status: "RUNNING", finishedAt: null, snapshotAt: null, addedBytes: null };
  BACKUPS.unshift(b);
  setTimeout(() => Object.assign(b, { status: "SUCCEEDED", finishedAt: new Date().toISOString(), snapshotAt: b.startedAt, addedBytes: 12 * 1024 ** 2 }), 4000);
  return b;
}
