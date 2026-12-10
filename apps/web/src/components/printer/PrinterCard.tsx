import { CARD_STATUS_LOOK, type CardAlert, type CardStatus, cardAlert, cardStatus, runningJob } from "@platerelay/shared";
import { API_PREFIX, type components } from "@platerelay/shared/api";
import { CameraOff, Play, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Avatar } from "@/components/Avatar";
import { EnclosedPrinter, OpenPrinter } from "@/components/icons/PrinterPlaceholder";
import { BedIcon, ChamberIcon, NozzleIcon } from "@/components/icons/TempIcons";
import { formatClock, formatDuration, minutesSince, useNow } from "@/lib/time";
import { cn } from "@/lib/utils";
import { TrayCaps } from "./TrayCaps";

export type PrinterCardData = components["schemas"]["PrinterCardFields"];

/*
 * One printer on the overview, the same card front and back office. What a viewer may not see is already
 * left out by the panel. Narrow cards (phones) drop to two columns, then hide temperatures and trays.
 */

const TONE = {
  busy: { pill: "bg-status-busy-surface text-status-busy", dot: "border-status-busy-dot bg-status-busy-dot", bar: "bg-status-busy-dot" },
  wait: { pill: "bg-status-wait-surface text-status-wait", dot: "border-status-wait-dot bg-status-wait-dot", bar: "bg-status-wait-dot" },
  ok: { pill: "bg-status-ok-surface text-status-ok", dot: "border-status-ok-dot bg-status-ok-dot", bar: "bg-status-ok-dot" },
  idle: { pill: "bg-status-idle-surface text-status-idle", dot: "border-status-idle-dot bg-status-idle-dot", bar: "bg-status-idle-dot" },
  alert: { pill: "bg-status-alert-surface text-status-alert", dot: "border-status-alert-dot bg-status-alert-dot", bar: "bg-status-alert-dot" },
} as const;

/* Statuses where nothing is happening: dimmer hero, half-strength temperatures. */
const QUIET: CardStatus[] = ["AVAILABLE", "EXTERNAL", "MAINTENANCE", "OFFLINE"];

export function PrinterCard({ printer, onWatchLive }: { printer: PrinterCardData; onWatchLive?: (printer: PrinterCardData) => void }) {
  const { t } = useTranslation();
  const status = cardStatus(printer);
  const look = CARD_STATUS_LOOK[status];
  const tone = TONE[look.tone];
  const alert = cardAlert(printer);
  const job = printer.job;
  const quiet = QUIET.includes(status);

  return (
    <article className={cn("@container relative flex flex-col overflow-hidden rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)]", status === "OFFLINE" && "opacity-55")}>
      <div className="flex flex-col gap-3.5 p-4">
        <div className="flex items-center gap-2">
          {printer.openable ? (
            <Link to={`/console/printers/${printer.id}`} className="font-mono text-sm font-semibold after:absolute after:inset-0 after:content-['']">
              {printer.name}
            </Link>
          ) : (
            <span className="font-mono text-sm font-semibold">{printer.name}</span>
          )}
          <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{printer.modelName}</span>
          <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-full px-[9px] text-xs font-semibold whitespace-nowrap", tone.pill)}>
            <i className={cn("size-2 rounded-full border-[1.5px]", tone.dot, look.dot === "hollow" && "bg-transparent", look.dot === "breathe" && "animate-breathe")} />
            {t(`printer.status.${status}`)}
          </span>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_100px_92px] items-stretch gap-3 @max-[339px]:grid-cols-[minmax(0,1fr)_92px_88px] @max-[327px]:grid-cols-1">
          <CameraTile printer={printer} offline={status === "OFFLINE"} onWatchLive={onWatchLive} />
          <Temperatures printer={printer} dim={quiet && status !== "OFFLINE"} />
          <div className="self-center @max-[327px]:hidden">
            <TrayCaps trays={printer.trays} />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          {job?.owner && (
            <div className="flex items-center gap-1.5 text-[13px] leading-5">
              <Avatar name={job.owner.name} src={job.owner.avatarUrl} className="size-5 text-xs" />
              <span className="font-medium whitespace-nowrap">{job.owner.name}</span>
              <span className="min-w-0 flex-1 truncate text-muted-foreground">{job.fileName}</span>
            </div>
          )}
          <Progress printer={printer} status={status} quiet={quiet} barClass={tone.bar} />
        </div>

        {alert && <AlertLine alert={alert} />}
      </div>
    </article>
  );
}

function CameraTile({ printer, offline, onWatchLive }: { printer: PrinterCardData; offline: boolean; onWatchLive?: (printer: PrinterCardData) => void }) {
  const { t } = useTranslation();
  /* The snapshot URL that has loaded; until then (or if it fails) the dark tile shows through. */
  const [loaded, setLoaded] = useState<string | null>(null);
  const shotAt = printer.camera.snapshotAt;
  const hasCamera = printer.camera.stream !== "none" && !offline;

  if (!hasCamera) {
    const open = /\bA1\b/.test(printer.modelName ?? "");
    return (
      <div
        role="img"
        aria-label={t("printer.noCamera", { name: printer.name })}
        className="relative grid aspect-[4/3] w-full place-items-center self-center overflow-hidden rounded-[12px] bg-muted px-1 pt-1.5 text-placeholder @max-[327px]:aspect-video"
      >
        {open ? <OpenPrinter /> : <EnclosedPrinter />}
        <CameraOff className="absolute right-2 bottom-[7px] size-3.5" />
      </div>
    );
  }

  const src = shotAt ? `${API_PREFIX}/printers/${printer.id}/camera/snapshot?at=${encodeURIComponent(shotAt)}` : null;
  return (
    <div
      role="img"
      aria-label={t("printer.camera", { name: printer.name })}
      className="group relative aspect-[4/3] w-full self-center overflow-hidden rounded-[12px] bg-gradient-to-b from-neutral-700 to-neutral-950 @max-[327px]:aspect-video"
    >
      {src && <img src={src} alt="" className={cn("absolute inset-0 size-full object-cover", loaded !== src && "invisible")} onLoad={() => setLoaded(src)} />}
      {shotAt && (
        <span
          aria-label={t("printer.capturedAt", { time: formatClock(shotAt, true) })}
          className="absolute bottom-1.5 left-1.5 h-[18px] rounded-full bg-black/55 px-1.5 font-mono text-xs leading-[18px] font-medium text-neutral-50 tabular-nums"
        >
          {formatClock(shotAt, true)}
        </span>
      )}
      {onWatchLive && (
        <button
          type="button"
          aria-label={t("printer.watchLive")}
          onClick={() => onWatchLive(printer)}
          className="absolute inset-0 z-10 grid place-items-center bg-black/30 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
        >
          <span className="grid size-10 place-items-center rounded-full bg-white/90 text-neutral-900">
            <Play className="size-[18px] fill-current" strokeWidth={0} />
          </span>
        </button>
      )}
    </div>
  );
}

type Temp = { key: string; label: string; icon: "nozzle" | "bed" | "chamber"; current: number; target: number | null };

function useTemps(printer: PrinterCardData): Temp[] {
  const { t } = useTranslation();
  const temps = printer.temps ?? {};
  const out: Temp[] = [];
  const nozzleKeys = Object.keys(temps)
    .filter((k) => /^nozzle\d+$/.test(k))
    .sort();
  for (const key of nozzleKeys) {
    const extruder = Number(key.slice("nozzle".length));
    const side = printer.nozzles.find((n) => n.extruder === extruder)?.side;
    const label = side === "LEFT" ? t("printer.temp.nozzleLeft") : side === "RIGHT" ? t("printer.temp.nozzleRight") : t("printer.temp.nozzle");
    out.push({ key, label, icon: "nozzle", current: temps[key].current, target: temps[key].target ?? null });
  }
  if (temps.bed) out.push({ key: "bed", label: t("printer.temp.bed"), icon: "bed", current: temps.bed.current, target: temps.bed.target ?? null });
  if (temps.chamber) out.push({ key: "chamber", label: t("printer.temp.chamber"), icon: "chamber", current: temps.chamber.current, target: temps.chamber.target ?? null });
  return out.slice(0, 4);
}

function Temperatures({ printer, dim }: { printer: PrinterCardData; dim: boolean }) {
  const { t } = useTranslation();
  const temps = useTemps(printer);
  const Icon = { nozzle: NozzleIcon, bed: BedIcon, chamber: ChamberIcon };
  return (
    <dl className={cn("m-0 grid h-full max-h-28 min-w-0 grid-cols-[auto_1fr] grid-rows-4 items-center gap-x-1.5 self-center py-0.5 text-xs leading-[18px] @max-[327px]:hidden", dim && "opacity-50")}>
      {temps.map((m) => {
        const targetSet = m.target != null && m.target > 0;
        const cooling = targetSet && m.current > m.target! + 2;
        const I = Icon[m.icon];
        return (
          <div key={m.key} className="contents">
            <dt
              title={targetSet ? `${m.label} · ${cooling ? t("printer.temp.cooling") : t("printer.temp.heating")}` : m.label}
              className={cn("flex self-center", !targetSet ? "text-muted-foreground" : cooling ? "text-cool" : "text-heat")}
            >
              <I />
            </dt>
            <dd className="m-0 min-w-0 truncate">
              {Math.round(m.current)}
              <span className="text-muted-foreground">{` / ${targetSet ? Math.round(m.target!) : "—"}°C`}</span>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

function Progress({ printer, status, quiet, barClass }: { printer: PrinterCardData; status: CardStatus; quiet: boolean; barClass: string }) {
  const { t } = useTranslation();
  const now = useNow();
  const job = runningJob(printer) ?? printer.job;
  const remaining = job?.remainingSeconds ?? null;
  const layers = job?.layer != null && job.totalLayers != null ? t("printer.layers", { layer: job.layer, total: job.totalLayers }) : null;

  let hero = "";
  let small = "";
  let context: string | null = null;
  let percent: number | null = null;
  switch (status) {
    case "PRINTING":
    case "PAUSED":
    case "EXTERNAL":
      hero = remaining != null ? formatDuration(remaining) : t(`printer.status.${status}`);
      small = remaining == null ? "" : status === "PAUSED" ? t("printer.remainingPaused") : t("printer.remaining");
      context = [layers, status === "PRINTING" && remaining != null ? t("printer.finishesAt", { time: formatClock(now + remaining * 1000) }) : null].filter(Boolean).join(" · ") || null;
      percent = job?.percent ?? null;
      break;
    case "PREPARING":
      hero = job?.phase === "TRANSFERRING" ? t("printer.transferring") : t("printer.status.PREPARING");
      context = remaining != null ? t("printer.estimated", { duration: formatDuration(remaining) }) : null;
      percent = 0;
      break;
    case "CLEARING": {
      const outcome = printer.job?.outcome;
      hero = outcome === "FINISHED" || outcome === "FAILED" ? t(`printer.outcome.${outcome}`) : t("printer.outcome.other");
      small = t("printer.waitingClear");
      const minutes = minutesSince(printer.stateSince, now);
      context = minutes < 1 ? t("printer.endedJustNow") : t("printer.endedAgo", { minutes });
      percent = outcome === "FINISHED" ? 100 : (printer.job?.percent ?? null);
      break;
    }
    case "AVAILABLE": {
      const minutes = minutesSince(printer.stateSince, now);
      hero = minutes >= 120 ? t("printer.idleHours", { hours: Math.floor(minutes / 60) }) : t("printer.idleMinutes", { minutes });
      const sizes = [...new Set(printer.nozzles.map((n) => n.diameterMm))].map((size) => t("printer.nozzleSize", { size }));
      const materials = [...new Set(printer.trays.map((tray) => tray.material).filter((m): m is string => !!m))].join(" / ");
      context = [...sizes, materials].filter(Boolean).join(" · ") || null;
      break;
    }
    case "MAINTENANCE":
      hero = t("printer.status.MAINTENANCE");
      context = printer.maintenance?.reason ?? null;
      break;
    case "OFFLINE":
      hero = t("printer.status.OFFLINE");
      context = printer.lastReportAt ? t("printer.lastReport", { time: formatClock(printer.lastReportAt) }) : null;
      break;
    case "ATTENTION":
      hero = t("printer.status.ATTENTION");
      break;
  }

  return (
    <>
      <div className="flex items-baseline gap-1.5">
        <span
          className={cn(
            "text-xl leading-[26px] tracking-[-0.4px] whitespace-nowrap",
            quiet ? "font-semibold text-muted-foreground" : "font-bold",
            (status === "PAUSED" || status === "CLEARING") && "text-status-wait",
            status === "ATTENTION" && "text-status-alert",
          )}
        >
          {hero}
        </span>
        <span className="flex-1 text-xs whitespace-nowrap text-muted-foreground">{small}</span>
        {percent != null && status !== "PREPARING" && <span className="text-[13px] font-semibold">{`${percent}%`}</span>}
      </div>
      {percent != null && (
        <div className="h-1.5 overflow-hidden rounded-full bg-track">
          <div className={cn("h-full rounded-full", barClass)} style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />
        </div>
      )}
      {context && <span className="text-xs leading-4 text-muted-foreground">{context}</span>}
    </>
  );
}

function AlertLine({ alert }: { alert: CardAlert }) {
  const { t } = useTranslation();
  const text =
    alert.kind === "runout"
      ? t("printer.alert.runout", { trays: alert.trays.join("、") })
      : alert.kind === "error"
        ? alert.message
          ? t("printer.alert.error", { message: alert.message })
          : t("printer.alert.errorCode", { code: alert.vendorCode })
        : t(`printer.alert.${alert.reason}`);
  return (
    <div className="flex items-center gap-2 rounded-[10px] bg-status-alert-surface px-3 py-2.5 text-[13px] font-semibold text-status-alert">
      <TriangleAlert className="size-4 flex-none" />
      <span>{text}</span>
    </div>
  );
}
