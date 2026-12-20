import { cardAlert, runningJob } from "@platerelay/shared";
import { API_PREFIX, type components } from "@platerelay/shared/api";
import { Box, Check, ChevronRight, Copy, Eye, Maximize2, Pencil, TriangleAlert, X } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Avatar } from "@/components/Avatar";
import { DryIcon, HumidityIcon } from "@/components/icons/AmsIcons";
import { BedIcon, ChamberIcon, NozzleIcon } from "@/components/icons/TempIcons";
import { nozzleText, TONE } from "@/components/printer/status";
import { api } from "@/lib/api";
import { formatClock, formatDuration, formatWhen, useNow } from "@/lib/time";
import { ok, useLoad } from "@/lib/useLoad";
import { cn } from "@/lib/utils";

export type Printer = components["schemas"]["PrinterDetail"];
type Job = components["schemas"]["Job"];
type Tray = components["schemas"]["Tray"];

/* One white section of the detail page: a title row (with something on the right) and its body. */
export function Section({ title, aside, className, children }: { title: ReactNode; aside?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-3.5 rounded-2xl bg-card px-5 pt-[18px] pb-5 shadow-[inset_0_0_0_1px_var(--border)]", className)}>
      <div className="flex min-h-[22px] items-center justify-between gap-3">
        <h2 className="m-0 text-sm/[22px] font-semibold">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

const orderNo = (n: number) => `#${String(n).padStart(4, "0")}`;

/** "13:52", "昨天 17:05", "周二 16:40", "11/16 18:30". */
export function useWhen() {
  const { t, i18n } = useTranslation();
  const now = useNow(60_000);
  return (at: string) =>
    formatWhen(at, now, i18n.language, {
      yesterday: (time) => t("printerDetail.day.yesterday", { time }),
      weekday: (day, time) => t("printerDetail.day.weekday", { day, time }),
      date: (month, date, time) => t("printerDetail.day.date", { month, date, time }),
    });
}

/** The big camera picture with the time it was taken; the corner button will open the live view. */
export function CameraPanel({ printer }: { printer: Printer }) {
  const { t } = useTranslation();
  const [loaded, setLoaded] = useState<string | null>(null);
  const shotAt = printer.camera.snapshotAt;
  const src = shotAt && printer.camera.stream !== "NONE" ? `${API_PREFIX}/printers/${printer.id}/camera/snapshot?at=${encodeURIComponent(shotAt)}` : null;
  return (
    <div role="img" aria-label={t("printer.camera", { name: printer.name })} className="relative aspect-video overflow-hidden rounded-2xl bg-black">
      {src && <img src={src} alt="" className={cn("absolute inset-0 size-full object-cover", loaded !== src && "invisible")} onLoad={() => setLoaded(src)} />}
      {shotAt && (
        <span className="absolute bottom-3 left-3 h-[22px] rounded-full bg-black/55 px-2 font-mono text-xs/[22px] font-medium text-neutral-50">{formatClock(shotAt, true)}</span>
      )}
      <span className="absolute right-2 bottom-2 grid size-10 place-items-center text-neutral-50" aria-hidden>
        <Maximize2 className="size-5" />
      </span>
    </div>
  );
}

/** What is printing (or was printed, waiting for the bed to be cleared): file, who, progress and time. */
export function ProgressCard({ printer, onLink }: { printer: Printer; onLink?: () => void }) {
  const { t } = useTranslation();
  const now = useNow();
  const offline = (printer.reasons ?? []).includes("OFFLINE");
  const job = runningJob(printer) ?? (printer.state === "CLEARING_REQUIRED" || offline || printer.reasons?.includes("JUDGE") ? printer.job : null);
  if (!job) {
    const idle = printer.state === "AVAILABLE" && !offline;
    const minutes = Math.max(0, Math.floor((now - Date.parse(printer.stateSince)) / 60_000));
    return (
      <Section title={t("printerDetail.progress")}>
        <p className="m-0 text-sm text-muted-foreground">{idle ? (minutes >= 120 ? t("printer.idleHours", { hours: Math.floor(minutes / 60) }) : t("printer.idleMinutes", { minutes })) : t("printerDetail.none")}</p>
      </Section>
    );
  }
  return <JobProgress printer={printer} job={job} offline={offline} onLink={onLink} />;
}

function JobProgress({ printer, job, offline, onLink }: { printer: Printer; job: NonNullable<Printer["job"]>; offline: boolean; onLink?: () => void }) {
  const { t } = useTranslation();
  const full = useLoad(() => ok(api.GET("/jobs/{jobId}", { params: { path: { jobId: job.jobId } } })), [job.jobId]);
  const ended = job.phase === "ENDED" || !!job.outcome;
  const failed = job.outcome === "FAILED";
  const tone = failed ? TONE.alert : job.phase === "PAUSED" || printer.state === "CLEARING_REQUIRED" ? TONE.wait : TONE.busy;
  const percent = job.outcome === "FINISHED" ? 100 : (job.percent ?? 0);
  const state = job.phase === "PAUSED" ? t("printerDetail.paused") : job.outcome === "FINISHED" ? t("printerDetail.finished") : failed ? t("printerDetail.failed") : null;
  const layers = job.layer != null && job.totalLayers != null ? t("printer.layers", { layer: job.layer, total: job.totalLayers }) : null;
  const who = job.orderNumber != null ? [job.owner?.name, orderNo(job.orderNumber)] : [job.source === "EXTERNAL" ? t("printerDetail.fromPrinter") : t("printerDetail.uploaded")];
  const unlinked = job.orderId == null;
  return (
    <Section
      title={t("printerDetail.progress")}
      aside={
        unlinked &&
        onLink && (
          <button type="button" onClick={onLink} className="text-[13px] font-semibold text-foreground-2 hover:text-foreground">
            {t("printerDetail.linkOrder")}
          </button>
        )
      }
    >
      <div className="flex min-w-0 items-center gap-3.5">
        <div role="img" aria-label={t("printerDetail.preview")} className="grid size-14 flex-none place-items-center rounded-[10px] bg-muted text-placeholder">
          <Box className="size-6" aria-hidden />
        </div>
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="text-base/[22px] font-semibold [overflow-wrap:anywhere]">{job.fileName}</span>
          <span className="flex items-center gap-2 text-[13px]/[18px] text-muted-foreground">
            {job.owner && <Avatar name={job.owner.name} src={job.owner.avatarUrl} className="size-5 text-xs" />}
            {[...who, full.data?.startedAt ? t("printerDetail.startedAt", { time: formatClock(full.data.startedAt) }) : null].filter(Boolean).join(" · ")}
          </span>
        </div>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-track">
        <i className={cn("block h-full rounded-full", tone.bar)} style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />
      </div>
      <div className="flex items-baseline justify-between gap-3 text-[13px]/[18px] text-muted-foreground">
        <span>
          <b className="font-semibold text-foreground-2">{`${percent}%`}</b>
          {[state, layers].filter(Boolean).map((s) => ` · ${s}`)}
        </span>
        {offline && printer.lastReportAt ? (
          <span>{t("printerDetail.lastReport", { time: formatClock(printer.lastReportAt) })}</span>
        ) : ended ? (
          <span>
            {t("printerDetail.endedAt")} <b className="font-semibold text-foreground-2">{formatClock(printer.stateSince)}</b>
          </span>
        ) : job.remainingSeconds != null ? (
          <span>
            {t("printerDetail.remaining")} <b className="font-semibold text-foreground-2">{formatDuration(job.remainingSeconds)}</b>
          </span>
        ) : null}
      </div>
    </Section>
  );
}

/* The pill on a history row: the outcome when known, the phase while running. */
function jobPill(job: Job): { label: string; tone: keyof typeof TONE } {
  if (job.outcome) return { label: job.outcome, tone: job.outcome === "FINISHED" ? "ok" : job.outcome === "STOPPED_BEFORE_START" ? "idle" : "alert" };
  if (job.phase === "ENDED") return { label: "unknown", tone: "idle" };
  return { label: job.phase, tone: job.phase === "PAUSED" ? "wait" : "busy" };
}

function Pill({ label, tone }: { label: string; tone: keyof typeof TONE }) {
  return (
    <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs/6 font-semibold whitespace-nowrap", TONE[tone].pill)}>
      <i className={cn("size-[7px] rounded-full", TONE[tone].dot)} />
      {label}
    </span>
  );
}

type PrinterEvent = { id: string; kind: string; at: string; jobId: string | null; actor: { name: string } | null; data: Record<string, unknown> };

/** The printer's history: its print jobs, or the event log, newest first. */
export function HistoryCard({ printerId, onLink }: { printerId: string; onLink?: (job: Job) => void }) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<"jobs" | "events">("jobs");
  const when = useWhen();
  const jobs = useLoad(() => ok(api.GET("/printers/{printerId}/jobs", { params: { path: { printerId }, query: { limit: 5 } } })), [printerId], 15_000);
  const events = useLoad(() => ok(api.GET("/printers/{printerId}/events", { params: { path: { printerId } } })), [printerId], 15_000);
  const tabClass = (on: boolean) => cn("inline-flex h-[30px] items-center rounded-full px-3.5 text-sm font-semibold", on ? "bg-neutral-200 text-foreground dark:bg-neutral-700" : "text-foreground-2");
  return (
    <Section
      title={
        <span className="inline-flex gap-0.5 rounded-full bg-muted p-[3px]" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "jobs"} className={tabClass(tab === "jobs")} onClick={() => setTab("jobs")}>
            {t("printerDetail.history")}
          </button>
          <button type="button" role="tab" aria-selected={tab === "events"} className={tabClass(tab === "events")} onClick={() => setTab("events")}>
            {t("printerDetail.events")}
          </button>
        </span>
      }
    >
      {tab === "jobs" ? (
        <ul className="m-0 flex list-none flex-col p-0">
          {jobs.data?.items.length === 0 && <li className="py-3 text-sm text-muted-foreground">{t("printerDetail.noHistory")}</li>}
          {jobs.data?.items.map((job) => {
            const pill = jobPill(job);
            const who = job.order ? [job.order.owner.name, orderNo(job.order.number)] : [job.source === "EXTERNAL" ? t("printerDetail.fromPrinter") : t("printerDetail.uploaded")];
            const body = (
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm/5 font-semibold">{job.fileName ?? "—"}</span>
                <span className="text-xs/4 text-muted-foreground">{[...who, when(job.startedAt ?? job.observedAt)].join(" · ")}</span>
              </span>
            );
            return (
              <li key={job.id} className="grid min-h-14 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 shadow-[0_-1px_0_var(--border)]">
                {job.order ? (
                  <Link to={`/console/orders/${job.order.id}`} className="min-w-0">
                    {body}
                  </Link>
                ) : (
                  body
                )}
                {!job.order && onLink ? (
                  <button type="button" onClick={() => onLink(job)} className="text-[13px] font-semibold text-foreground-2 hover:text-foreground">
                    {t("printerDetail.linkOrder")}
                  </button>
                ) : (
                  <span />
                )}
                <Pill label={t(`printerDetail.job.${pill.label}` as "printerDetail.job.unknown")} tone={pill.tone} />
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {events.data?.items.length === 0 && <li className="py-3 text-sm text-muted-foreground">{t("printerDetail.noEvents")}</li>}
          {(events.data?.items as PrinterEvent[] | undefined)?.map((e) => {
            const { text, sub, tone } = eventText(e, t);
            return (
              <li key={e.id} className="grid grid-cols-[76px_8px_minmax(0,1fr)] items-start gap-3 py-3 shadow-[0_-1px_0_var(--border)]">
                <span className="text-[13px]/5 whitespace-nowrap text-muted-foreground">{when(e.at)}</span>
                <i className={cn("mt-1.5 size-2 rounded-full", TONE[tone].dot)} />
                <span className="flex min-w-0 flex-col">
                  <span className="text-sm/5">{text}</span>
                  {sub && <span className="text-xs/4 text-muted-foreground">{sub}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}

function eventText(e: PrinterEvent, t: ReturnType<typeof useTranslation>["t"]): { text: string; sub: string | null; tone: keyof typeof TONE } {
  const d = e.data as Record<string, string | number | null | undefined>;
  const file = String(d.fileName ?? "");
  const actor = e.actor?.name ?? null;
  const order = d.orderNumber != null ? orderNo(Number(d.orderNumber)) : null;
  switch (e.kind) {
    case "JOB_STARTED":
      return { text: t("printerDetail.event.JOB_STARTED", { file }), sub: [actor, order].filter(Boolean).join(" · ") || null, tone: "busy" };
    case "JOB_ENDED": {
      const key = d.outcome === "FINISHED" ? "JOB_FINISHED" : d.outcome === "FAILED" ? "JOB_FAILED" : "JOB_ENDED";
      return { text: t(`printerDetail.event.${key}`, { file }), sub: order, tone: d.outcome === "FINISHED" ? "ok" : d.outcome === "FAILED" ? "alert" : "idle" };
    }
    case "PAUSED": {
      const key = d.reason === "RUNOUT" ? "PAUSED_RUNOUT" : d.reason === "ERROR" ? "PAUSED_ERROR" : "PAUSED_USER";
      return { text: t(`printerDetail.event.${key}`, { tray: d.tray ?? "" }), sub: actor ?? (d.vendorCode ? `${t("printerDetail.device")} · ${d.vendorCode}` : t("printerDetail.device")), tone: key === "PAUSED_USER" ? "wait" : "alert" };
    }
    case "ERROR":
    case "HMS":
      return { text: t(`printerDetail.event.${e.kind}`, { message: d.message ?? d.vendorCode ?? "" }), sub: d.vendorCode ? `${t("printerDetail.device")} · ${d.vendorCode}` : t("printerDetail.device"), tone: "alert" };
    case "CONNECTION_UP":
      return { text: t("printerDetail.event.CONNECTION_UP"), sub: d.downSeconds != null ? t("printerDetail.offlineFor", { minutes: Math.max(1, Math.round(Number(d.downSeconds) / 60)) }) : null, tone: "idle" };
    case "SETTING_CHANGED": {
      const setting = String(d.setting ?? "");
      const known = ["nozzle1", "nozzle2", "bed", "chamber", "speed", "light", "fan.part", "fan.aux", "fan.chamber"].includes(setting);
      return {
        text: t("printerDetail.event.SETTING_CHANGED", { setting: t(`printerDetail.setting.${known ? setting : "other"}` as "printerDetail.setting.other"), from: d.from ?? "—", to: d.to ?? "—" }),
        sub: actor,
        tone: "idle",
      };
    }
    case "BED_CLEARED":
      return { text: t("printerDetail.event.BED_CLEARED"), sub: actor, tone: "ok" };
    case "MAINTENANCE_SET":
    case "ATTENTION_RELEASED":
      return { text: t(`printerDetail.event.${e.kind}`, { reason: d.reason ?? "" }), sub: actor, tone: "idle" };
    case "REFILL":
      return { text: t("printerDetail.event.REFILL", { tray: d.tray ?? "" }), sub: actor ?? t("printerDetail.device"), tone: "idle" };
    default:
      return { text: t(`printerDetail.event.${e.kind}` as "printerDetail.event.RESUMED"), sub: actor, tone: "idle" };
  }
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-3 shadow-[0_-1px_0_var(--border)]">
      <span className="text-[13px] text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

function CopyValue({ value, what }: { value: string; what: string }) {
  const { t } = useTranslation();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={t("printerDetail.copy", { what })}
      onClick={() => {
        void navigator.clipboard?.writeText(value).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        });
      }}
      className="inline-flex items-center gap-1.5 font-mono text-[13px] text-foreground-2"
    >
      {value}
      {done ? <Check className="size-3.5 text-status-ok" /> : <Copy className="size-3.5 text-muted-foreground" />}
    </button>
  );
}

export function InfoCard({ printer }: { printer: Printer }) {
  const { t } = useTranslation();
  const added = new Date(printer.createdAt);
  return (
    <Section title={t("printerDetail.info")}>
      <div className="flex flex-col">
        <InfoRow label={t("printerDetail.serial")}>
          <CopyValue value={printer.serial} what={t("printerDetail.serial")} />
        </InfoRow>
        <InfoRow label={t("printerDetail.ip")}>
          <CopyValue value={printer.host} what={t("printerDetail.ip")} />
        </InfoRow>
        <InfoRow label={t("printerDetail.firmware")}>
          <span className="font-mono text-[13px] text-foreground-2">{printer.firmware ?? "—"}</span>
        </InfoRow>
        <InfoRow label={t("printerDetail.nozzle")}>
          <span className="text-sm text-foreground-2">{nozzleText(printer.nozzles)}</span>
        </InfoRow>
        <InfoRow label={t("printerDetail.added")}>
          <span className="text-sm text-foreground-2">{t("printerDetail.monthDay", { month: added.getMonth() + 1, date: added.getDate() })}</span>
        </InfoRow>
      </div>
    </Section>
  );
}

export function NoteCard({ printer, onEdit }: { printer: Printer; onEdit?: () => void }) {
  const { t } = useTranslation();
  return (
    <Section
      title={t("printerDetail.note")}
      aside={
        onEdit && (
          <button type="button" onClick={onEdit} className="text-[13px] font-semibold text-foreground-2 hover:text-foreground">
            {t("printerDetail.edit")}
          </button>
        )
      }
    >
      <p className={cn("m-0 text-sm/[22px] whitespace-pre-line", printer.note ? "text-foreground-2" : "text-muted-foreground")}>{printer.note || t("printerDetail.noNote")}</p>
    </Section>
  );
}

/** What someone has to deal with: the printer's problem and the buttons that resolve it. */
export function AttentionCard({ printer, actions }: { printer: Printer; actions: ReactNode }) {
  const { t } = useTranslation();
  const when = useWhen();
  const reasons = printer.reasons ?? [];
  const offline = reasons.includes("OFFLINE");
  const alert = cardAlert(printer);
  let title: string | null = null;
  let detail: string | null = null;
  if (offline && runningJob(printer)) {
    title = t("printerDetail.offlineWithJob");
    detail = printer.lastReportAt ? t("printerDetail.lastOnline", { time: formatClock(printer.lastReportAt) }) : null;
  } else if (alert?.kind === "runout") {
    title = t("printer.alert.runout", { trays: alert.trays.join("、") });
    const error = printer.activeErrors[0];
    detail = error ? `${error.vendorCode} · ${when(error.raisedAt)}` : null;
  } else if (alert?.kind === "error") {
    title = alert.message ?? alert.vendorCode;
    const error = printer.activeErrors.find((e) => e.vendorCode === alert.vendorCode);
    detail = error ? `${error.vendorCode} · ${when(error.raisedAt)}` : null;
  } else if (alert?.kind === "attention") {
    title = t(`console.attention.${alert.reason}`);
    const since = printer.attention.find((a) => a.reason === alert.reason)?.since;
    detail = since ? when(since) : null;
  }
  if (!title) return null;
  return (
    <Section title={t("printerDetail.attention")}>
      <div className="flex flex-col gap-3 rounded-[12px] bg-status-alert-surface p-3.5">
        <span className="flex items-start gap-2.5 text-status-alert">
          <TriangleAlert className="mt-0.5 size-4 flex-none" aria-hidden />
          <span className="flex flex-col gap-0.5">
            <span className="text-sm/5 font-semibold">{title}</span>
            {detail && <span className="font-mono text-xs/4 opacity-80">{detail}</span>}
          </span>
        </span>
        {actions && <span className="flex flex-wrap gap-2">{actions}</span>}
      </div>
    </Section>
  );
}

function StateRow({ children, onClick, first }: { children: ReactNode; onClick?: () => void; first?: boolean }) {
  const cls = cn("flex min-h-12 w-full items-center gap-2.5 text-left", !first && "shadow-[0_-1px_0_var(--border)]");
  return onClick ? (
    <button type="button" onClick={onClick} className={cn(cls, "hover:bg-muted/30")}>
      {children}
      <ChevronRight className="size-3.5 flex-none text-muted-foreground" />
    </button>
  ) : (
    <div className={cls}>
      {children}
      <span className="w-3.5" />
    </div>
  );
}

type ControlCategory = components["schemas"]["ControlSpec"]["category"];

const DEGREES = "°C";
const SPEEDS = ["SILENT", "STANDARD", "SPORT", "LUDICROUS"] as const;
type Speed = (typeof SPEEDS)[number];
const FANS = ["part", "aux", "chamber"] as const;

/* Heating towards a target, cooling down to it, or no target at all. */
function tempColour(target: number | null, cooling: boolean): string {
  if (target == null) return "text-muted-foreground";
  return cooling ? "text-cool" : "text-heat";
}

/**
 * Temperatures, speed, light and fans as the printer last reported them. Where a control allows it, a
 * temperature row turns into a target field and the speed row into the four levels, right in place;
 * fans open their dialog through `onEdit`.
 */
export function StateCard({
  printer,
  onEdit,
  onLight,
  onTemp,
  onSpeed,
}: {
  printer: Printer;
  onEdit?: (category: ControlCategory) => void;
  onLight?: (on: boolean) => void;
  onTemp?: (heater: string, target: number) => void;
  onSpeed?: (level: Speed) => void;
}) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const offline = (printer.reasons ?? []).includes("OFFLINE");
  const can = (c: ControlCategory) => !offline && printer.controls.some((s) => s.category === c && s.enabled);
  const temps = printer.temps ?? {};
  const nozzleKeys = Object.keys(temps).filter((k) => /^nozzle\d+$/.test(k)).sort();
  const rows: { key: string; label: string; icon: "nozzle" | "bed" | "chamber" }[] = [
    ...nozzleKeys.map((key) => {
      const side = printer.nozzles.find((n) => n.extruder === Number(key.slice(6)))?.side;
      return { key, label: t(side === "LEFT" ? "printerDetail.temp.nozzleLeft" : side === "RIGHT" ? "printerDetail.temp.nozzleRight" : "printerDetail.temp.nozzle"), icon: "nozzle" as const };
    }),
    { key: "bed", label: t("printerDetail.temp.bed"), icon: "bed" },
    { key: "chamber", label: t("printerDetail.temp.chamber"), icon: "chamber" },
  ];
  const Icon = { nozzle: NozzleIcon, bed: BedIcon, chamber: ChamberIcon };
  const cs = printer.controlState;
  const dash = <span className="ml-auto text-sm text-muted-foreground">—</span>;
  const tempEditable = can("TEMPERATURE");
  return (
    <Section title={t("printerDetail.state")}>
      <div className="-mt-1.5 flex flex-col">
        {rows.map((r, i) => {
          const v = temps[r.key];
          const target = v?.target != null && v.target > 0 ? v.target : null;
          const cooling = target != null && v!.current > target + 2;
          const colour = tempColour(target, cooling);
          const I = Icon[r.icon];
          const editable = r.key !== "chamber" && tempEditable && !!onTemp && !!v;
          if (editing === r.key && v) {
            const save = () => {
              const n = Number(draft);
              if (draft && Number.isFinite(n)) onTemp?.(r.key, Math.round(n));
              setEditing(null);
            };
            return (
              <div key={r.key} className={cn("flex min-h-[52px] items-center gap-2.5", i > 0 && "shadow-[0_-1px_0_var(--border)]")}>
                <span className={cn("flex", colour)}>
                  <I />
                </span>
                <span className="text-sm">{r.label}</span>
                <span className="ml-auto text-[13px] text-muted-foreground">{t("printerDialog.tempCurrent", { value: Math.round(v.current) })}</span>
                <span className="inline-flex h-9 items-center gap-1 rounded-[10px] bg-card px-3 shadow-[inset_0_0_0_2px_var(--foreground)]">
                  <input
                    autoFocus
                    aria-label={t("printerDialog.tempTarget", { name: r.label })}
                    inputMode="numeric"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value.replace(/\D/g, "").slice(0, 3))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") save();
                      if (e.key === "Escape") setEditing(null);
                    }}
                    className="w-10 bg-transparent text-base font-medium outline-none"
                  />
                  <span className="text-[13px] text-muted-foreground">{DEGREES}</span>
                </span>
                <button type="button" aria-label={t("printerDialog.tempSave")} onClick={save} className="grid size-8 place-items-center rounded-full bg-primary text-primary-foreground">
                  <Check className="size-4" />
                </button>
                <button type="button" aria-label={t("printerDialog.tempCancel")} onClick={() => setEditing(null)} className="grid size-8 place-items-center rounded-full text-foreground-2 shadow-[inset_0_0_0_1px_var(--input)]">
                  <X className="size-4" />
                </button>
              </div>
            );
          }
          return (
            <StateRow
              key={r.key}
              first={i === 0}
              onClick={
                editable
                  ? () => {
                      setDraft(String(Math.round(target ?? v.current)));
                      setEditing(r.key);
                    }
                  : undefined
              }
            >
              <span className={cn("flex", offline ? "text-muted-foreground" : colour)}>
                <I />
              </span>
              <span className="text-sm">{r.label}</span>
              {offline || !v ? (
                dash
              ) : (
                <span className="ml-auto text-base font-medium">
                  {Math.round(v.current)}
                  <span className={cn("text-[13px] font-normal", colour)}>{DEGREES}</span>
                  {target != null && <span className="text-[13px] font-normal text-muted-foreground">{` / ${Math.round(target)}°C`}</span>}
                </span>
              )}
            </StateRow>
          );
        })}
        {editing === "SPEED" ? (
          <div className="flex min-h-[52px] items-center gap-3 shadow-[0_-1px_0_var(--border)]">
            <span className="w-[72px] flex-none text-sm">{t("printerDetail.speed")}</span>
            <span role="radiogroup" aria-label={t("printerDetail.speed")} className="ml-auto inline-flex gap-0.5 rounded-full bg-muted p-[3px]">
              {SPEEDS.map((level) => (
                <button
                  key={level}
                  type="button"
                  role="radio"
                  aria-checked={cs.speed === level}
                  onClick={() => {
                    if (level !== cs.speed) onSpeed?.(level);
                    setEditing(null);
                  }}
                  className={cn("inline-flex h-[30px] items-center rounded-full px-3.5 text-sm font-semibold", cs.speed === level ? "bg-neutral-200 text-foreground dark:bg-neutral-700" : "text-foreground-2")}
                >
                  {t(`printerDetail.speedLevel.${level}`)}
                </button>
              ))}
            </span>
          </div>
        ) : (
          <StateRow onClick={can("SPEED") && onSpeed && cs.speed ? () => setEditing("SPEED") : undefined}>
            <span className="w-[72px] flex-none text-sm">{t("printerDetail.speed")}</span>
            {offline || !cs.speed ? dash : <span className="ml-auto text-sm text-foreground-2">{t(`printerDetail.speedLevel.${cs.speed}`)}</span>}
          </StateRow>
        )}
        <StateRow>
          <span className="w-[72px] flex-none text-sm">{t("printerDetail.light")}</span>
          {offline || cs.light == null ? (
            dash
          ) : (
            <button
              type="button"
              role="switch"
              aria-checked={cs.light}
              aria-label={t("printerDetail.light")}
              disabled={!can("LIGHT")}
              onClick={() => onLight?.(!cs.light)}
              className={cn("ml-auto inline-flex h-6 w-10 items-center rounded-full p-0.5 disabled:opacity-50", cs.light ? "justify-end bg-primary" : "justify-start bg-track")}
            >
              <i className={cn("size-5 rounded-full", cs.light ? "bg-primary-foreground" : "bg-card shadow-sm")} />
            </button>
          )}
        </StateRow>
        <StateRow onClick={can("FAN") ? () => onEdit?.("FAN") : undefined}>
          <span className="w-[72px] flex-none text-sm">{t("printerDetail.fans")}</span>
          {offline ? (
            dash
          ) : (
            <span className="ml-auto flex gap-3.5 text-sm text-foreground-2">
              {FANS
                .filter((f) => cs.fans[f] != null)
                .map((f) => (
                  <span key={f}>
                    <span className="text-muted-foreground">{`${t(`printerDetail.fan.${f}`)} `}</span>
                    {`${cs.fans[f]}%`}
                  </span>
                ))}
            </span>
          )}
        </StateRow>
      </div>
    </Section>
  );
}

/* Relative luminance, to pick text that reads on top of a spool's colour. */
function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
}

/* Fill height of a tray tile, in px of its 100px: a full 1 kg spool reaches 70px. */
const FULL_FILL = 70;

function TrayTile({ tray, onClick }: { tray: Tray; onClick?: () => void }) {
  const { t } = useTranslation();
  const colour = tray.material && tray.colour ? tray.colour.slice(0, 7) : null;
  const fill = colour && !tray.runout ? Math.min(FULL_FILL, Math.round((tray.remainingGrams / 1000) * FULL_FILL)) : 0;
  /* Material and grams sit in the bottom 40px; light text when the fill covers them and is dark. */
  const onFill = fill >= 40 && colour ? (luminance(colour) < 0.35 ? "text-white" : "text-neutral-900") : null;
  const label = t("printerDetail.trayLabel", { label: tray.label, material: tray.material ?? t("printerDetail.empty"), grams: tray.remainingGrams });
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={!onClick}
      className="relative flex h-[100px] flex-col items-start justify-between overflow-hidden rounded-[12px] bg-muted px-[7px] py-2 text-left tracking-[.5px] disabled:cursor-default"
    >
      {fill > 0 && <i className="absolute inset-x-0 bottom-0" style={{ height: fill, background: colour! }} />}
      <i className={cn("pointer-events-none absolute inset-0 z-[2] rounded-[12px]", tray.active ? "shadow-[inset_0_0_0_2px_var(--foreground)]" : "shadow-[inset_0_0_0_1.5px_var(--input)]")} />
      <span className={cn("relative z-[1] flex items-center justify-between self-stretch text-xs/4 font-medium", tray.runout ? "text-status-alert" : "text-foreground-2")}>
        {tray.label}
        <span className="flex text-muted-foreground">{tray.rfid ? <Eye className="size-3" /> : onClick ? <Pencil className="size-3" /> : null}</span>
      </span>
      <span className={cn("relative z-[1] flex flex-col items-center self-stretch text-center text-xs/4 font-medium", tray.runout && "font-semibold text-status-alert", onFill)}>
        <b className="text-xs/5 font-[inherit]">{tray.material ?? "—"}</b>
        <em className="tracking-normal whitespace-nowrap not-italic">{tray.runout ? t("printerDetail.runout") : colour ? `${tray.remainingGrams} g` : ""}</em>
      </span>
    </button>
  );
}

/** The filament units: pick one, see its slots; the chip shows that unit's humidity and opens drying. */
export function TrayPanel({ printer, onTray, onDry }: { printer: Printer; onTray?: (tray: Tray) => void; onDry?: (unit: number) => void }) {
  const { t } = useTranslation();
  const units = [...new Set(printer.trays.map((tray) => tray.unit))].sort((a, b) => (a < 0 ? 1 : b < 0 ? -1 : a - b));
  const [unit, setUnit] = useState<number>(units[0] ?? 0);
  const current = units.includes(unit) ? unit : (units[0] ?? 0);
  const trays = printer.trays.filter((tray) => tray.unit === current).sort((a, b) => a.slot - b.slot);
  const info = printer.amsUnits.find((u) => u.unit === current);
  const unitName = (u: number) => (u < 0 ? t("printerDetail.external") : (printer.trays.find((x) => x.unit === u)?.label.replace(/\d+$/, "") ?? String(u)));
  return (
    <Section
      title={t("printerDetail.trays")}
      aside={
        info && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2 py-1.5 text-xs/4 font-medium tracking-[.5px] text-foreground-2">
            {info.humidityPercent != null && (
              <span className="inline-flex items-center gap-1.5" title={t("printerDetail.humidity", { value: info.humidityPercent })}>
                <span className="inline-flex text-cool">
                  <HumidityIcon />
                </span>
                {`${info.humidityPercent}%`}
              </span>
            )}
            {onDry && (
              <>
                <i className="h-3 w-px bg-border-strong" />
                <button type="button" aria-label={info.drying ? t("printerDetail.drying") : t("printerDetail.dry")} onClick={() => onDry(current)} className={cn("inline-flex", info.drying && "text-heat")}>
                  <DryIcon />
                </button>
              </>
            )}
          </span>
        )
      }
    >
      <div className="mx-auto flex w-[245px] max-w-full flex-col gap-2.5">
        {units.length > 1 && (
          <div role="tablist" className="flex items-center gap-1 rounded-[12px] bg-muted p-1">
            {units.map((u) => (
              <button
                key={u}
                type="button"
                role="tab"
                aria-selected={u === current}
                onClick={() => setUnit(u)}
                className={cn("h-8 flex-1 rounded-[9px] text-xs font-semibold", u === current ? "bg-card text-foreground shadow-sm" : "text-muted-foreground")}
              >
                {unitName(u)}
              </button>
            ))}
          </div>
        )}
        <div className="grid grid-cols-[repeat(4,45.5px)] justify-between gap-y-4">
          {trays.map((tray) => (
            <TrayTile key={`${tray.unit}-${tray.slot}`} tray={tray} onClick={onTray ? () => onTray(tray) : undefined} />
          ))}
        </div>
      </div>
    </Section>
  );
}
