/*
 * Every setting the panel has: type, default and allowed range, grouped by the section of the
 * settings page it appears in. Stored values are checked against this table on save; a key missing
 * from the database reads as its default. Settings never apply to what already happened.
 */

export interface StorageZone {
  zone: string;
  rows: number;
  cells: number;
}

export type ParamDef =
  | { type: "boolean"; default: boolean }
  | { type: "integer"; default: number; min: number; max: number }
  | { type: "number"; default: number; min: number; max: number }
  | { type: "enum"; default: string; values: readonly string[] }
  | { type: "string"; default: string; maxLength: number }
  | { type: "string|null"; default: string | null; maxLength: number }
  | { type: "string[]"; default: readonly string[]; values?: readonly string[] }
  | { type: "zones"; default: readonly StorageZone[] };

const bool = (d: boolean) => ({ type: "boolean" as const, default: d });
const int = (d: number, min: number, max: number) => ({ type: "integer" as const, default: d, min, max });
const num = (d: number, min: number, max: number) => ({ type: "number" as const, default: d, min, max });
const oneOf = <V extends string>(d: V, ...values: V[]) => ({ type: "enum" as const, default: d as string, values });
const str = (d: string, maxLength = 200) => ({ type: "string" as const, default: d, maxLength });
const optStr = (maxLength = 200) => ({ type: "string|null" as const, default: null as string | null, maxLength });
const list = (d: string[], values?: string[]) => ({ type: "string[]" as const, default: d, ...(values ? { values } : {}) });
const PRINT_OPTION = ["AUTO", "ON", "OFF"];

/*
 * Seven sections, one per part of the settings page. Each parameter lives in exactly one of them.
 * Keys are flat within a section.
 */
export const SETTINGS = {
  site: {
    orgName: str("PlateRelay", 100),
    /** Image uploaded through the settings image endpoint; null = the default icon. */
    siteIconId: optStr(64),
    timezone: str("Asia/Shanghai", 64),
    defaultLocale: oneOf("zh-CN", "zh-CN", "en"),
    /** People who are not signed in can see the overview page. */
    overviewPublic: bool(true),
    /** They also see the file name of what a printer is printing. */
    guestFileName: bool(true),
    guestStream: bool(false),
  },
  accounts: {
    /** Ways to create an account from the sign-in page. */
    registerMethods: list(["INVITE"], ["OPEN", "INVITE", "PHONE", "OIDC"]),
    termsMd: str("", 20000),
    privacyMd: str("", 20000),
    emailOtpCaptcha: oneOf("AUTO", "ALWAYS", "AUTO", "NEVER"),
  },
  orders: {
    outOfBounds: oneOf("REJECT", "REJECT", "WARN", "IGNORE"),
    metadataMismatch: oneOf("WARN", "REJECT", "WARN", "IGNORE"),
    showResources: bool(true),
    showWait: bool(true),
    captchaFromNthFile: int(3, 1, 20),
    /** Shown before submitting; empty = nothing to agree to. */
    submitNoticeMd: str("", 20000),
    /** Orders one person may have that are not printed yet; 0 = no limit. */
    maxUnfinishedPerUser: int(0, 0, 100),
    applicantPicksBed: bool(false),
    /** Where a new order's place in the queue comes from: its first submission or its first approval. */
    queueOrder: oneOf("SUBMITTED", "SUBMITTED", "APPROVED"),
    revisionEnabled: bool(true),
    revisionMaxCount: int(3, 1, 1000),
    /** A longer print moves back only when it is longer by more than this. */
    revisionThresholdMinutes: int(15, 0, 240),
    revisionBeyondThreshold: oneOf("STEP_BACK", "KEEP", "STEP_BACK"),
    revisionPlacesPerStep: int(1, 1, 20),
    revisionMinutesPerStep: int(15, 1, 240),
    modelSwitchMax: int(1, 0, 3),
    modelSwitchPlace: oneOf("KEEP", "KEEP", "END"),
    modelSwitchExtraPlaces: int(0, 0, 20),
    dualToSingleCounts: bool(false),
    pickupCodeMinutes: int(10, 1, 60),
    unclaimedReminderHours: int(24, 1, 168),
    storageZones: { type: "zones" as const, default: [{ zone: "A", rows: 4, cells: 5 }] as readonly StorageZone[] },
    pickupLocation: str("", 100),
  },
  filament: {
    subTypeMismatch: oneOf("WARN", "BLOCK", "WARN", "IGNORE"),
    /** Colour difference (ΔE2000) up to which two colours count as the same. */
    sameColourDeltaE: num(5, 0, 20),
    similarColourDeltaE: num(15, 0, 60),
    mismatchReasons: list(["该颜色已用完", "相近色可接受", "申请者同意"]),
    /** Grams a tray is reset to when a new spool is noticed. */
    spoolGrams: int(1000, 100, 5000),
    /** Remind to refill when a tray will be below this after the current job; 0 = never. */
    refillBelowGrams: int(100, 0, 1000),
  },
  devices: {
    watchedSnapshotSeconds: int(10, 2, 600),
    viewersPerPrinter: int(20, 1, 200),
    streamingPrinters: int(4, 0, 100),
    /** 0 = no snapshots while nobody is looking. */
    unwatchedSnapshotMinutes: int(5, 0, 60),
    snapshotUploadMbps: num(1, 0.1, 100),
    pausedReminderMinutes: int(15, 1, 240),
    refreshIntervalSeconds: int(10, 5, 300),
    clearBedReminderMinutes: int(10, 1, 240),
    timelapse: bool(true),
    bedLeveling: oneOf("AUTO", ...PRINT_OPTION),
    flowCalibration: oneOf("AUTO", ...PRINT_OPTION),
    nozzleOffsetCalibration: oneOf("AUTO", ...PRINT_OPTION),
    /** A file transfer to a daemon or printer fails once no data has moved for this long; how long it takes in all is not limited. */
    transferIdleTimeoutSeconds: int(60, 10, 600),
    /** After the start command went out, how long until a job that has not begun preparing shows up as a to-do. */
    startUnconfirmedSeconds: int(60, 15, 600),
  },
  notifications: {},
  data: {
    /** Uploaded files that were never submitted are deleted after this long. */
    unsubmittedFileMinutes: int(120, 30, 1440),
    /** Days a model file is kept after its order closes or its print ends; 0 = for good. */
    retentionDays: int(45, 0, 36500),
    timelapseRetentionDays: int(30, 1, 365),
    backupSchedule: oneOf("DAILY", "OFF", "HOURLY", "DAILY"),
    backupEveryHours: int(6, 1, 24),
    backupAt: str("03:00", 5),
    backupKeep: int(7, 1, 365),
  },
} satisfies Record<string, Record<string, ParamDef>>;

export type Section = keyof typeof SETTINGS;
export const SECTIONS = Object.keys(SETTINGS) as Section[];
export const isSection = (s: string): s is Section => s in SETTINGS;

type ValueOf<D> = D extends { type: "boolean" }
  ? boolean
  : D extends { type: "integer" | "number" }
    ? number
    : D extends { type: "string[]" }
      ? string[]
      : D extends { type: "zones" }
        ? StorageZone[]
        : D extends { type: "string|null" }
          ? string | null
          : string;
export type SectionValues<S extends Section> = { [K in keyof (typeof SETTINGS)[S]]: ValueOf<(typeof SETTINGS)[S][K]> };

export function defaultsOf<S extends Section>(section: S): SectionValues<S> {
  const out: Record<string, unknown> = {};
  for (const [k, d] of Object.entries(SETTINGS[section] as Record<string, ParamDef>)) out[k] = Array.isArray(d.default) ? structuredClone(d.default) : d.default;
  return out as SectionValues<S>;
}

export interface SettingIssue {
  path: string;
  code: string;
  params: Record<string, unknown>;
}

/** Checks values a user wants to save for a section: known keys, right types, inside the range. */
export function checkValues(section: Section, values: Record<string, unknown>): SettingIssue[] {
  const defs = SETTINGS[section] as Record<string, ParamDef>;
  const issues: SettingIssue[] = [];
  for (const [k, v] of Object.entries(values)) {
    const d = defs[k];
    const bad = (code: string, params: Record<string, unknown> = {}) => issues.push({ path: `/values/${k}`, code, params });
    if (!d) bad("unknown_setting");
    else if (d.type === "boolean") typeof v === "boolean" || bad("type", { type: "boolean" });
    else if (d.type === "integer" || d.type === "number") {
      if (typeof v !== "number" || !Number.isFinite(v) || (d.type === "integer" && !Number.isInteger(v))) bad("type", { type: d.type });
      else if (v < d.min || v > d.max) bad("range", { min: d.min, max: d.max });
    } else if (d.type === "enum") d.values.includes(v as string) || bad("enum", { values: d.values });
    else if (d.type === "string") (typeof v === "string" && v.length <= d.maxLength) || bad("type", { type: "string", maxLength: d.maxLength });
    else if (d.type === "string|null") (v === null || (typeof v === "string" && v.length <= d.maxLength)) || bad("type", { type: "string", maxLength: d.maxLength });
    else if (d.type === "zones") {
      const ok =
        Array.isArray(v) &&
        v.length >= 1 &&
        v.length <= 26 &&
        v.every((z) => z && typeof z === "object" && /^[A-Z]$/.test((z as StorageZone).zone) && isCount((z as StorageZone).rows) && isCount((z as StorageZone).cells)) &&
        new Set(v.map((z) => (z as StorageZone).zone)).size === v.length;
      if (!ok) bad("zones", { maxZones: 26, maxRows: 50, maxCells: 50 });
    } else (Array.isArray(v) && v.every((x) => typeof x === "string" && x.length <= 200 && (!d.values || d.values.includes(x))) && v.length <= 50) || bad("type", { type: "string[]", ...(d.values ? { values: d.values } : {}) });
  }
  if (section === "filament") {
    const merged = { ...defaultsOf("filament"), ...values } as SectionValues<"filament">;
    if (merged.similarColourDeltaE <= merged.sameColourDeltaE) issues.push({ path: "/values/similarColourDeltaE", code: "must_exceed", params: { other: "sameColourDeltaE" } });
  }
  if (section === "data") {
    const merged = { ...defaultsOf("data"), ...values } as SectionValues<"data">;
    if (merged.retentionDays !== 0 && merged.timelapseRetentionDays > merged.retentionDays) issues.push({ path: "/values/timelapseRetentionDays", code: "must_not_exceed", params: { other: "retentionDays" } });
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(merged.backupAt)) issues.push({ path: "/values/backupAt", code: "time_of_day", params: {} });
  }
  return issues;
}

const isCount = (n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 50;
