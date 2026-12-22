import { sql } from "drizzle-orm";
import { bigint, bigserial, boolean, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, unique, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { uuidv7 } from "../common/uuid.js";

/*
 * Conventions: every primary key is a UUIDv7 generated in the app (sorts by creation time); every
 * time is timestamptz in UTC and ends in _at; durations are whole seconds (_seconds) or
 * milliseconds (_ms). File contents live in file storage: each stored object has one row in
 * `blobs`, which says which storage backend holds it, and business tables point at that row
 * (_blob_id), never at a storage key. Rows that other rows point at are disabled or deleted by a
 * timestamp, never removed.
 */

const id = () => uuid("id").primaryKey().$defaultFn(uuidv7);
const at = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const now = (name: string) => at(name).notNull().defaultNow();

export const role = pgEnum("role", ["APPLICANT", "STAFF", "ADMIN"]);
export const orderStatus = pgEnum("order_status", ["PENDING_REVIEW", "REJECTED", "QUEUED", "DISPATCHED", "PRINTING", "FAILED", "PRINTED", "READY", "COMPLETED", "CANCELLED", "DISPOSED"]);
export const printerState = pgEnum("printer_state", ["AVAILABLE", "WORKING", "ATTENTION", "CLEARING_REQUIRED"]);
export const attentionReason = pgEnum("attention_reason", ["OFFLINE", "ERROR", "JUDGE", "SEND_FAILED", "DAEMON_UPGRADE"]);
export const pauseReason = pgEnum("pause_reason", ["USER", "ERROR", "RUNOUT"]);
export const printerEventKind = pgEnum("printer_event_kind", [
  "JOB_STARTED",
  "JOB_ENDED",
  "PAUSED",
  "RESUMED",
  "ERROR",
  "HMS",
  "ERROR_CLEARED",
  "CONNECTION_DOWN",
  "CONNECTION_UP",
  "REFILL",
  "SETTING_CHANGED",
  "BED_CLEARED",
  "MAINTENANCE_SET",
  "MAINTENANCE_CLEARED",
  "ATTENTION_RELEASED",
]);
export const versionKind = pgEnum("version_kind", ["SUBMIT", "REPLACE", "REVISION", "RESTORE"]);
export const versionState = pgEnum("version_state", ["PENDING", "APPROVED", "REJECTED", "WITHDRAWN", "REPLACED"]);
export const colourPref = pgEnum("colour_pref", ["EXACT", "SIMILAR", "ANY"]);
export const processNode = pgEnum("process_node", ["SUBMIT", "REVIEW", "QUEUE", "PRINT", "STORE", "PICKUP"]);
export const jobPhase = pgEnum("job_phase", ["TRANSFERRING", "PREPARING", "PRINTING", "PAUSED", "ENDED"]);
export const jobOutcome = pgEnum("job_outcome", ["SEND_FAILED", "START_FAILED", "STOPPED_BEFORE_START", "FAILED", "FINISHED"]);
export const jobSource = pgEnum("job_source", ["PANEL", "EXTERNAL"]);
export const commandStatus = pgEnum("command_status", ["QUEUED", "SENT", "ACCEPTED", "REJECTED", "EXPIRED", "FAILED", "DONE"]);
export const commandClass = pgEnum("command_class", ["CONTROL", "SETPOINT", "READ"]);
export const actorType = pgEnum("actor_type", ["USER", "SYSTEM", "DAEMON", "PRINTER"]);
export const storageKind = pgEnum("storage_kind", ["LOCAL", "S3"]);
export const storageState = pgEnum("storage_state", ["ACTIVE", "READ_ONLY", "RETIRED"]);

/* ───────── file storage ───────── */

/** Where stored objects live. Exactly one backend takes new objects; the others are only read. */
export const storageBackends = pgTable(
  "storage_backends",
  {
    id: id(),
    name: text("name").notNull(),
    kind: storageKind("kind").notNull(),
    /** Where the objects are (a directory, or endpoint, bucket and prefix). Never changes: another place is another backend. */
    location: jsonb("location").notNull(),
    /** Configured through environment variables; found again by its location at start. */
    fromEnv: boolean("from_env").notNull().default(false),
    state: storageState("state").notNull(),
    version: integer("version").notNull().default(1),
    createdAt: now("created_at"),
    retiredAt: at("retired_at"),
  },
  (t) => [uniqueIndex("storage_backends_one_active").on(t.state).where(sql`${t.state} = 'ACTIVE'`)],
);

/** One stored object. Reading and deleting go to the backend named here. */
export const blobs = pgTable(
  "blobs",
  {
    id: id(),
    backendId: uuid("backend_id")
      .notNull()
      .references(() => storageBackends.id),
    /** `{category}/{blob id}`: no file names or business ids in storage keys. */
    key: text("key").notNull(),
    category: text("category").notNull(),
    sha256: text("sha256").notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
    contentType: text("content_type").notNull(),
    createdAt: now("created_at"),
    /** Set when the object itself is deleted; the row stays. */
    purgedAt: at("purged_at"),
  },
  (t) => [unique("blobs_key").on(t.backendId, t.key)],
);

/* ───────── accounts ───────── */

export const users = pgTable(
  "users",
  {
    id: id(),
    username: text("username").notNull(),
    displayName: text("display_name").notNull(),
    email: text("email"),
    emailVerifiedAt: at("email_verified_at"),
    phone: text("phone"),
    /** Empty for accounts that only sign in through an external provider. */
    passwordHash: text("password_hash"),
    role: role("role").notNull().default("APPLICANT"),
    /** Each new avatar is a new object; the old one is not overwritten. */
    avatarBlobId: uuid("avatar_blob_id").references(() => blobs.id),
    locale: text("locale").notNull().default("zh-CN"),
    /** Disabling ends every session of the user. */
    disabledAt: at("disabled_at"),
    /** When the user agreed to the terms and the privacy policy on registering; empty when there were none to agree to. */
    termsAcceptedAt: at("terms_accepted_at"),
    version: integer("version").notNull().default(1),
    createdAt: now("created_at"),
  },
  (t) => [uniqueIndex("users_username_lower").on(sql`lower(${t.username})`), uniqueIndex("users_email_lower").on(sql`lower(${t.email})`)],
);

/** Accounts at external sign-in providers bound to a local account, by issuer and subject (never by e-mail). */
export const externalIdentities = pgTable(
  "external_identities",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    providerId: text("provider_id").notNull(),
    issuer: text("issuer").notNull(),
    subject: text("subject").notNull(),
    accountLabel: text("account_label"),
    createdAt: now("created_at"),
  },
  (t) => [unique("external_identities_subject").on(t.issuer, t.subject)],
);

export const sessions = pgTable("sessions", {
  /** SHA-256 of the cookie value; the raw token is never stored. */
  tokenHash: text("token_hash").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  createdAt: now("created_at"),
  expiresAt: at("expires_at").notNull(),
  lastSeenAt: now("last_seen_at"),
  ip: text("ip"),
  userAgent: text("user_agent"),
});

/** Invite codes are not credentials: they are stored as typed (upper case) so they can be copied again. */
export const inviteCodes = pgTable("invite_codes", {
  id: id(),
  code: text("code").notNull(),
  label: text("label").notNull(),
  /** 0 = any number of uses. */
  maxUses: integer("max_uses").notNull(),
  usedCount: integer("used_count").notNull().default(0),
  expiresAt: at("expires_at"),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: now("created_at"),
  revokedAt: at("revoked_at"),
},
  /* A code people type in must lead to one invite; a revoked one frees its code. */
  (t) => [uniqueIndex("invite_codes_live_code").on(sql`upper(${t.code})`).where(sql`${t.revokedAt} is null`)],
);

/* ───────── daemons and printers ───────── */

export const daemons = pgTable("daemons", {
  id: id(),
  name: text("name").notNull(),
  /**
   * RSA public key, SPKI DER as base64. The private key never leaves the daemon's machine.
   * Empty between replacing the key and the daemon enrolling its new one.
   */
  publicKey: text("public_key"),
  /** SHA-256 of the SPKI DER, lowercase hex. Shown on both sides so an admin can compare them. */
  keyFingerprint: text("key_fingerprint").unique(),
  protocolVersion: text("protocol_version").notNull(),
  daemonVersion: text("daemon_version").notNull(),
  platform: text("platform").notNull(),
  /** Adapters reported at the last connection: brand, version and the models each one knows. */
  adapters: jsonb("adapters").notNull().default([]),
  lastSeenAt: at("last_seen_at"),
  /** A deleted daemon is refused; the record stays and its printers can be bound to another daemon. */
  deletedAt: at("deleted_at"),
  /** When the key was last replaced. */
  keyReplacedAt: at("key_replaced_at"),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: now("created_at"),
  version: integer("version").notNull().default(1),
});

export const daemonEnrollments = pgTable("daemon_enrollments", {
  id: id(),
  tokenHash: text("token_hash").notNull().unique(),
  /** 15 minutes after it was issued. */
  expiresAt: at("expires_at").notNull(),
  usedAt: at("used_at"),
  /** Set when used; set from the start when the token replaces the key of an existing daemon. */
  daemonId: uuid("daemon_id").references(() => daemons.id),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: now("created_at"),
});

/** Ids of daemon messages already handled, so a message resent after a reconnect is acknowledged without being applied twice. */
export const daemonInbox = pgTable("daemon_inbox", {
  messageId: text("message_id").primaryKey(),
  daemonId: uuid("daemon_id").notNull(),
  receivedAt: now("received_at"),
});

/** Panel-wide values that have to survive a restart, such as the command recovery generation. */
export const panelState = pgTable("panel_state", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const printers = pgTable(
  "printers",
  {
    id: id(),
    brand: text("brand").notNull(),
    serial: text("serial").notNull(),
    name: text("name").notNull().unique(),
    /** The one daemon that talks to this printer. */
    daemonId: uuid("daemon_id")
      .notNull()
      .references(() => daemons.id),
    host: text("host").notNull(),
    /** Reported by the printer, never typed in. */
    modelId: text("model_id"),
    modelName: text("model_name"),
    capabilities: jsonb("capabilities").notNull().default({}),
    openToApplicants: boolean("open_to_applicants").notNull().default(false),
    /**
     * One of four states. ATTENTION exactly when the printer has a row in printer_reasons. WORKING
     * and CLEARING_REQUIRED on account of a print job are written only by the job engine.
     */
    state: printerState("state").notNull().default("ATTENTION"),
    stateSince: now("state_since"),
    /** The current job, whoever started it; while CLEARING_REQUIRED, the one that just ended. */
    currentJobId: uuid("current_job_id"),
    /** Bed plate reported by the printer; null when it cannot tell. */
    bedType: text("bed_type"),
    /** When the access code was last handed to the daemon and stored there. The panel never keeps the code itself. */
    accessCodeSetAt: at("access_code_set_at"),
    starred: boolean("starred").notNull().default(false),
    /** Disabled printers are hidden from the overview and from dispatch; their records stay. */
    disabledAt: at("disabled_at"),
    /** Maintenance marker: kept apart from the state and the attention reasons, never cleared by itself. */
    maintenanceSince: at("maintenance_since"),
    maintenanceBy: uuid("maintenance_by").references(() => users.id),
    maintenanceReason: text("maintenance_reason"),
    note: text("note"),
    /** Covers the configuration columns only; state changes use row locks and the expected state. */
    version: integer("version").notNull().default(1),
    createdAt: now("created_at"),
  },
  (t) => [unique("printers_brand_serial").on(t.brand, t.serial)],
);

/** Why a printer needs attention. One row per reason; several can hold at once. */
export const printerReasons = pgTable(
  "printer_reasons",
  {
    id: id(),
    printerId: uuid("printer_id")
      .notNull()
      .references(() => printers.id, { onDelete: "cascade" }),
    reason: attentionReason("reason").notNull(),
    since: now("since"),
    /** Set for reasons raised by a print job; they go away when that job ends. */
    jobId: uuid("job_id"),
    note: text("note"),
    data: jsonb("data").notNull().default({}),
    by: uuid("by").references(() => users.id),
  },
  (t) => [uniqueIndex("printer_reasons_one_each").on(t.printerId, t.reason, sql`coalesce(${t.jobId}, '00000000-0000-0000-0000-000000000000'::uuid)`)],
);

/** Append-only log of what happened to a printer: what it reported and what people did to it. */
export const printerEvents = pgTable(
  "printer_events",
  {
    id: id(),
    printerId: uuid("printer_id")
      .notNull()
      .references(() => printers.id, { onDelete: "cascade" }),
    jobId: uuid("job_id"),
    kind: printerEventKind("kind").notNull(),
    /** When the panel received it; printer clocks are not trusted. */
    at: now("at"),
    actorId: uuid("actor_id").references(() => users.id),
    data: jsonb("data").notNull().default({}),
  },
  (t) => [index("printer_events_by_printer").on(t.printerId, t.id)],
);

/** The latest full status report of a printer. Overwritten each time, no history. */
export const printerLive = pgTable("printer_live", {
  printerId: uuid("printer_id")
    .primaryKey()
    .references(() => printers.id, { onDelete: "cascade" }),
  snapshot: jsonb("snapshot").notNull(),
  bootId: text("boot_id").notNull(),
  seq: bigint("seq", { mode: "number" }).notNull(),
  /** Reports older than this (same daemon start) are replays of what a reconciliation already covered. */
  reconciledSeq: bigint("reconciled_seq", { mode: "number" }),
  /** Highest run counter seen; handed back to a daemon that lost its local state. */
  runSeq: bigint("run_seq", { mode: "number" }).notNull().default(0),
  reportedAt: now("reported_at"),
});

/** Grams left in each tray, counted by the panel: reset on a spool change, reduced when a job ends. */
export const trayGrams = pgTable(
  "tray_grams",
  {
    printerId: uuid("printer_id")
      .notNull()
      .references(() => printers.id, { onDelete: "cascade" }),
    /** AMS number; -1 for the external spool. */
    unit: integer("unit").notNull(),
    slot: integer("slot").notNull(),
    grams: integer("grams").notNull(),
    /** True after a spool change reset the count to the default, until someone confirms it. */
    unconfirmed: boolean("unconfirmed").notNull().default(true),
    /** What was in the tray last time, to notice a spool change. */
    loadedTag: jsonb("loaded_tag").notNull().default({}),
    updatedAt: now("updated_at"),
    updatedBy: uuid("updated_by").references(() => users.id),
  },
  (t) => [primaryKey({ columns: [t.printerId, t.unit, t.slot] })],
);

export const printerErrors = pgTable(
  "printer_errors",
  {
    id: id(),
    printerId: uuid("printer_id")
      .notNull()
      .references(() => printers.id, { onDelete: "cascade" }),
    jobId: uuid("job_id"),
    /** Id the adapter gave this occurrence. */
    errorId: text("error_id").notNull(),
    channel: text("channel").notNull(),
    vendorCode: text("vendor_code").notNull(),
    severity: text("severity").notNull(),
    module: text("module"),
    message: text("message"),
    helpUrl: text("help_url"),
    blocksJob: boolean("blocks_job").notNull().default(false),
    actions: jsonb("actions").notNull().default([]),
    raisedAt: at("raised_at").notNull(),
    clearedAt: at("cleared_at"),
    clearedBy: text("cleared_by"),
    resolvedAction: text("resolved_action"),
    resolvedBy: uuid("resolved_by").references(() => users.id),
    commandId: uuid("command_id"),
  },
  (t) => [unique("printer_errors_one").on(t.printerId, t.errorId)],
);

/** Panel-side record of a printer model: the plates that can be used on it here and a note. Name and possible plates come from the daemon. */
export const printerModels = pgTable("printer_models", {
  modelId: text("model_id").primaryKey(),
  note: text("note"),
  version: integer("version").notNull().default(1),
});

export const modelBedTypes = pgTable(
  "model_bed_types",
  {
    modelId: text("model_id").notNull(),
    bedType: text("bed_type").notNull(),
  },
  (t) => [primaryKey({ columns: [t.modelId, t.bedType] })],
);

/* ───────── filament ───────── */

/** A filament product line: brand, material, sub-type, nozzle temperatures and a colour card that only names colours. */
export const filamentTypes = pgTable(
  "filament_types",
  {
    id: id(),
    brand: text("brand"),
    material: text("material").notNull(),
    subType: text("sub_type"),
    nozzleTempMin: integer("nozzle_temp_min"),
    nozzleTempMax: integer("nozzle_temp_max"),
    support: boolean("support").notNull().default(false),
    pairsWith: text("pairs_with").array().notNull().default([]),
    colours: jsonb("colours").notNull().default([]),
    origin: text("origin").notNull(),
    /** A built-in type an admin deleted is not brought back on the next release. */
    deletedAt: at("deleted_at"),
    version: integer("version").notNull().default(1),
  },
  (t) => [uniqueIndex("filament_types_one").on(sql`coalesce(${t.brand}, '')`, t.material, sql`coalesce(${t.subType}, '')`, t.support, t.pairsWith).where(sql`${t.deletedAt} is null`)],
);

/** The filament catalogue applicants submit against: one row per type and colour. */
export const filamentCatalog = pgTable(
  "filament_catalog",
  {
    id: id(),
    origin: text("origin").notNull(),
    /** Models the row applies to; empty = every model. */
    modelIds: text("model_ids").array().notNull().default([]),
    typeId: uuid("type_id")
      .notNull()
      .references(() => filamentTypes.id),
    colour: text("colour").notNull(),
    colourName: text("colour_name"),
    hidden: boolean("hidden").notNull().default(false),
    sort: integer("sort").notNull().default(0),
    note: text("note"),
    version: integer("version").notNull().default(1),
  },
  (t) => [unique("filament_catalog_one").on(t.typeId, t.colour)],
);

/* ───────── files and orders ───────── */

export const files = pgTable(
  "files",
  {
    id: id(),
    sha256: text("sha256").notNull(),
    blobId: uuid("blob_id").references(() => blobs.id),
    fileName: text("file_name").notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
    uploadedBy: uuid("uploaded_by")
      .notNull()
      .references(() => users.id),
    uploadedAt: now("uploaded_at"),
    /** Null until an order or a print uses it; files never used are deleted after a while. */
    submittedAt: at("submitted_at"),
    purgedAt: at("purged_at"),
  },
  (t) => [index("files_by_uploader").on(t.uploadedBy, t.sha256)],
);

export const fileChecks = pgTable("file_checks", {
  fileId: uuid("file_id")
    .primaryKey()
    .references(() => files.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("QUEUED"),
  parserVersion: text("parser_version").notNull().default("1"),
  /** Per plate: number, name, model, nozzles, filaments, time, weight, parts, preview blob ids. */
  plates: jsonb("plates").notNull().default([]),
  findings: jsonb("findings").notNull().default([]),
  verdict: text("verdict"),
  limits: jsonb("limits").notNull().default({}),
  finishedAt: at("finished_at"),
});

export const formVersions = pgTable("form_versions", {
  id: id(),
  fields: jsonb("fields").notNull(),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: now("created_at"),
});

export const orders = pgTable(
  "orders",
  {
    id: id(),
    /** The number people see (#1234). Never reused. */
    number: bigserial("number", { mode: "number" }).notNull().unique(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id),
    /** Stored, not derived. DISPATCHED, PRINTING, FAILED and PRINTED are written only by the job engine and the unknown-outcome handling. */
    status: orderStatus("status").notNull().default("PENDING_REVIEW"),
    /** Place in the queue, kept for good once given; a reprint or a print that did not start returns to the same place. */
    sortKey: bigint("sort_key", { mode: "bigint" }),
    /** The version that will be printed. */
    activeVersionId: uuid("active_version_id").notNull(),
    /** A revision waiting for review after the order was approved once. */
    pendingVersionId: uuid("pending_version_id"),
    colourPref: colourPref("colour_pref").notNull().default("SIMILAR"),
    /** Plate the applicant chose; null = as sliced. */
    bedType: text("bed_type"),
    formVersionId: uuid("form_version_id").references(() => formVersions.id),
    answers: jsonb("answers").notNull().default([]),
    revisionCount: integer("revision_count").notNull().default(0),
    modelSwitchCount: integer("model_switch_count").notNull().default(0),
    /** The printer the order is on, from dispatch until it is stored. */
    printerId: uuid("printer_id").references(() => printers.id),
    currentJobId: uuid("current_job_id"),
    /** When a later order was first dispatched ahead of this one, and how often since. Cleared on dispatch. */
    bypassedSince: at("bypassed_since"),
    bypassCount: integer("bypass_count").notNull().default(0),
    storageSlot: text("storage_slot"),
    storePhotoBlobId: uuid("store_photo_blob_id").references(() => blobs.id),
    submittedAt: now("submitted_at"),
    /** When the order reached a final status or failed; file retention counts from here. Cleared by a reprint. */
    closedAt: at("closed_at"),
    reprintDeclinedAt: at("reprint_declined_at"),
    reprintDeclinedBy: uuid("reprint_declined_by").references(() => users.id),
    reprintDeclinedReason: text("reprint_declined_reason"),
    reprintDeclinedReasonVisible: boolean("reprint_declined_reason_visible").notNull().default(true),
    /** Computed when the order closes, with the retention setting of that moment; null = kept for good. */
    filesExpireAt: at("files_expire_at"),
  },
  (t) => [
    index("orders_queue").on(t.status, t.sortKey),
    index("orders_by_owner").on(t.ownerId, t.id),
    /* Two orders waiting for pickup never share a shelf slot. */
    uniqueIndex("orders_one_per_slot").on(t.storageSlot).where(sql`${t.status} = 'READY'`),
  ],
);

export const orderVersions = pgTable(
  "order_versions",
  {
    id: id(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    n: integer("n").notNull(),
    kind: versionKind("kind").notNull(),
    restoredFromId: uuid("restored_from_id"),
    state: versionState("state").notNull().default("PENDING"),
    fileId: uuid("file_id")
      .notNull()
      .references(() => files.id),
    plateIndex: integer("plate_index").notNull(),
    plateCount: integer("plate_count").notNull(),
    plateName: text("plate_name").notNull().default(""),
    modelId: text("model_id").notNull(),
    modelName: text("model_name"),
    nozzles: jsonb("nozzles").notNull(),
    filaments: jsonb("filaments").notNull(),
    printSeconds: integer("print_seconds").notNull(),
    weightGrams: integer("weight_grams").notNull(),
    /** Bed plate named in the slice. */
    slicedBedType: text("sliced_bed_type"),
    thumbnailBlobId: uuid("thumbnail_blob_id"),
    parts: jsonb("parts").notNull().default([]),
    partsTopBlobId: uuid("parts_top_blob_id"),
    partsPickBlobId: uuid("parts_pick_blob_id"),
    /** Print-time difference to the last approved version and the places to move back, worked out when the version was uploaded. -1 = end of the queue. */
    deltaSeconds: integer("delta_seconds"),
    placesBack: integer("places_back"),
    /** Counts towards the revision limit. */
    counted: boolean("counted").notNull().default(false),
    modelSwitch: boolean("model_switch").notNull().default(false),
    createdAt: now("created_at"),
    decidedBy: uuid("decided_by").references(() => users.id),
    decidedAt: at("decided_at"),
    reason: text("reason"),
  },
  (t) => [unique("order_versions_n").on(t.orderId, t.n), unique("order_versions_owner").on(t.id, t.orderId)],
);

/**
 * One single-plate run on one printer, whoever started it: the panel (with or without an order)
 * or someone at the printer. What the printer reports lands on the job first; the job's change
 * then moves its order (if any) and the printer in the same transaction.
 */
export const printJobs = pgTable(
  "print_jobs",
  {
    /** Also the job reference the daemon knows it by. */
    id: id(),
    source: jobSource("source").notNull(),
    /** The device run, as the daemon identifies it; empty until the run is seen. */
    runIdentity: text("run_identity"),
    /** Nth print of the linked order, from 1; empty while not linked. */
    attempt: integer("attempt"),
    phase: jobPhase("phase").notNull().default("TRANSFERRING"),
    phaseSince: now("phase_since"),
    /** PREPARING or PRINTING, only while PAUSED: where a resume goes back to. */
    pausedFrom: jobPhase("paused_from"),
    orderId: uuid("order_id").references(() => orders.id),
    versionId: uuid("version_id").references(() => orderVersions.id),
    printerId: uuid("printer_id")
      .notNull()
      .references(() => printers.id),
    /** The file and plate this run prints; unknown for runs started at the printer. */
    fileId: uuid("file_id").references(() => files.id),
    plateIndex: integer("plate_index"),
    /** Name the printer reports; only shown, never used to tell runs apart. */
    deviceName: text("device_name"),
    /** The run's own parts list; null when unknown. */
    parts: jsonb("parts"),
    dispatchedBy: uuid("dispatched_by").references(() => users.id),
    dispatchedAt: at("dispatched_at"),
    /** When the panel accepted the print, or first saw a run started elsewhere. */
    observedAt: now("observed_at"),
    /** Whether this was the order the system suggested for the printer. */
    suggested: boolean("suggested"),
    bypassedOrderIds: uuid("bypassed_order_ids").array(),
    bedType: text("bed_type"),
    mapping: jsonb("mapping"),
    mappingSettingsVersion: integer("mapping_settings_version"),
    safetyLimits: jsonb("safety_limits"),
    printOptions: jsonb("print_options"),
    timelapse: boolean("timelapse"),
    startCommandId: uuid("start_command_id"),
    /** When the printer itself first reported preparing this job. Only used to tell whether the start command arrived. */
    preparedAt: at("prepared_at"),
    startedAt: at("started_at"),
    endedAt: at("ended_at"),
    outcome: jobOutcome("outcome"),
    pauseReason: pauseReason("pause_reason"),
    pausedMs: bigint("paused_ms", { mode: "number" }).notNull().default(0),
    /** As the printer confirms them; null while unknown. */
    skippedParts: integer("skipped_parts").array(),
    /** Last progress the printer reported for this run: { percent, layer, totalLayers, reportedAt }. */
    lastProgress: jsonb("last_progress"),
    /** The record was closed without a known ending: TECHNICAL_END or NO_LONGER_CURRENT, with what showed it. */
    closedAt: at("closed_at"),
    closureReason: text("closure_reason"),
    closureEvidence: jsonb("closure_evidence"),
    /** Linked to an order after it started: when, by whom, and whether the file was checked or a person vouched for it. */
    linkedAt: at("linked_at"),
    linkedBy: uuid("linked_by").references(() => users.id),
    linkBasis: text("link_basis"),
    /** For runs without an order: when the file may be deleted; null = kept for good or not decided yet. */
    filesExpireAt: at("files_expire_at"),
    endPhotoBlobId: uuid("end_photo_blob_id").references(() => blobs.id),
    endPhotoAt: at("end_photo_at"),
    failReason: text("fail_reason"),
  },
  (t) => [
    index("print_jobs_by_printer").on(t.printerId, t.observedAt, t.id),
    index("print_jobs_by_order").on(t.orderId, t.attempt),
    /* A printer runs at most one job at a time, and an order is on at most one printer. */
    uniqueIndex("print_jobs_one_per_printer").on(t.printerId).where(sql`${t.phase} <> 'ENDED'`),
    uniqueIndex("print_jobs_one_per_order").on(t.orderId).where(sql`${t.phase} <> 'ENDED' and ${t.orderId} is not null`),
    /* The same device run never gets a second job. */
    uniqueIndex("print_jobs_one_per_run").on(t.printerId, t.runIdentity).where(sql`${t.runIdentity} is not null`),
  ],
);

/** Timelapse videos of a job, uploaded by the daemon after the print. */
export const timelapses = pgTable("timelapses", {
  id: id(),
  jobId: uuid("job_id")
    .notNull()
    .references(() => printJobs.id),
  blobId: uuid("blob_id")
    .notNull()
    .references(() => blobs.id),
  part: integer("part").notNull(),
  createdAt: now("created_at"),
});

/** Commands for a daemon. This table is also the panel's outbox: what is not answered yet is sent again after a reconnect. */
export const daemonCommands = pgTable(
  "daemon_commands",
  {
    id: id(),
    daemonId: uuid("daemon_id")
      .notNull()
      .references(() => daemons.id),
    printerId: uuid("printer_id").references(() => printers.id, { onDelete: "cascade" }),
    jobId: uuid("job_id"),
    kind: text("kind").notNull(),
    class: commandClass("class").notNull(),
    /** Never holds credentials or short-lived tokens. */
    payload: jsonb("payload").notNull(),
    requestedBy: uuid("requested_by").references(() => users.id),
    createdAt: now("created_at"),
    /** The daemon must take it before this, or it refuses. */
    expiresAt: at("expires_at").notNull(),
    /** How far delivery got. Never says the printer did it: that is told by the printer's own reports. */
    status: commandStatus("status").notNull().default("QUEUED"),
    result: jsonb("result"),
    finishedAt: at("finished_at"),
  },
  (t) => [index("daemon_commands_outbox").on(t.daemonId, t.status), index("daemon_commands_by_job").on(t.jobId)],
);

export const pickupCodes = pgTable(
  "pickup_codes",
  {
    id: id(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    codeHash: text("code_hash").notNull().unique(),
    issuedAt: now("issued_at"),
    expiresAt: at("expires_at").notNull(),
    revokedAt: at("revoked_at"),
    redeemedAt: at("redeemed_at"),
    redeemedBy: uuid("redeemed_by").references(() => users.id),
  },
  (t) => [index("pickup_codes_by_order").on(t.orderId)],
);

/** The order timeline. Append-only (a trigger refuses UPDATE and DELETE). */
export const orderRecords = pgTable(
  "order_records",
  {
    id: id(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id),
    at: now("at"),
    node: processNode("node").notNull(),
    /** Dotted record type such as order.approved; each has a text in the UI. */
    kind: text("kind").notNull(),
    actorType: actorType("actor_type").notNull(),
    actorId: uuid("actor_id"),
    fromStatus: orderStatus("from_status"),
    toStatus: orderStatus("to_status"),
    versionN: integer("version_n"),
    jobId: uuid("job_id"),
    note: text("note"),
    /** Whether the applicant sees the note. */
    noteVisible: boolean("note_visible").notNull().default(false),
    data: jsonb("data").notNull().default({}),
  },
  (t) => [index("order_records_by_order").on(t.orderId, t.id)],
);

/* ───────── notifications and announcements ───────── */

export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    event: text("event").notNull(),
    orderId: uuid("order_id"),
    printerId: uuid("printer_id"),
    data: jsonb("data").notNull().default({}),
    createdAt: now("created_at"),
    readAt: at("read_at"),
  },
  (t) => [index("notifications_by_user").on(t.userId, t.id)],
);

export const notificationPrefs = pgTable(
  "notification_prefs",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    event: text("event").notNull(),
    channel: text("channel").notNull(),
    enabled: boolean("enabled").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.event, t.channel] })],
);

export const announcements = pgTable("announcements", {
  id: id(),
  bodyMd: text("body_md").notNull(),
  expiresAt: at("expires_at"),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
  withdrawnAt: at("withdrawn_at"),
  version: integer("version").notNull().default(1),
});

export const announcementDismissals = pgTable(
  "announcement_dismissals",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    announcementId: uuid("announcement_id")
      .notNull()
      .references(() => announcements.id),
    dismissedAt: now("dismissed_at"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.announcementId] })],
);

/* ───────── settings, logs, idempotency ───────── */

export const settings = pgTable("settings", {
  section: text("section").primaryKey(),
  values: jsonb("values").notNull().default({}),
  version: integer("version").notNull().default(0),
  updatedBy: uuid("updated_by").references(() => users.id),
  updatedAt: at("updated_at"),
});

/** Append-only and kept forever (a trigger refuses UPDATE and DELETE). */
export const auditLog = pgTable(
  "audit_log",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    at: now("at"),
    actorType: actorType("actor_type").notNull(),
    actorId: uuid("actor_id"),
    action: text("action").notNull(),
    targetType: text("target_type"),
    targetId: text("target_id"),
    before: jsonb("before"),
    after: jsonb("after"),
    reason: text("reason"),
    result: text("result").notNull().default("OK"),
    requestId: text("request_id"),
    ip: text("ip"),
    userAgent: text("user_agent"),
  },
  (t) => [index("audit_log_by_target").on(t.targetType, t.targetId)],
);

/** Warnings and errors of the panel, one row per kind of problem with a running count. */
export const systemLogEntries = pgTable("system_log_entries", {
  id: id(),
  fingerprint: text("fingerprint").notNull().unique(),
  level: text("level").notNull(),
  source: text("source").notNull(),
  code: text("code"),
  message: text("message").notNull(),
  firstSeenAt: now("first_seen_at"),
  lastSeenAt: now("last_seen_at"),
  count: integer("count").notNull().default(1),
  lastContext: jsonb("last_context").notNull().default({}),
});

/** Last success and failure of each external service. */
export const serviceStatus = pgTable("service_status", {
  service: text("service").primaryKey(),
  lastSuccessAt: at("last_success_at"),
  lastFailureAt: at("last_failure_at"),
  lastFailureCode: text("last_failure_code"),
  lastFailureMessage: text("last_failure_message"),
});

export const idempotencyKeys = pgTable(
  "idempotency_keys",
  {
    principal: text("principal").notNull(),
    method: text("method").notNull(),
    route: text("route").notNull(),
    key: text("key").notNull(),
    requestHash: text("request_hash").notNull(),
    /** Null while the first request is still being handled. */
    statusCode: integer("status_code"),
    response: jsonb("response"),
    createdAt: now("created_at"),
    expiresAt: at("expires_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.principal, t.method, t.route, t.key] })],
);
