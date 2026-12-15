import { CARD_STATUS_LOOK, type CardAlert, type CardStatus } from "@platerelay/shared";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

type TFn = ReturnType<typeof useTranslation>["t"];

/* Colour family classes per status tone: pill text and fill, dot, progress bar. */
export const TONE = {
  busy: { pill: "bg-status-busy-surface text-status-busy", dot: "border-status-busy-dot bg-status-busy-dot", bar: "bg-status-busy-dot" },
  wait: { pill: "bg-status-wait-surface text-status-wait", dot: "border-status-wait-dot bg-status-wait-dot", bar: "bg-status-wait-dot" },
  ok: { pill: "bg-status-ok-surface text-status-ok", dot: "border-status-ok-dot bg-status-ok-dot", bar: "bg-status-ok-dot" },
  idle: { pill: "bg-status-idle-surface text-status-idle", dot: "border-status-idle-dot bg-status-idle-dot", bar: "bg-status-idle-dot" },
  alert: { pill: "bg-status-alert-surface text-status-alert", dot: "border-status-alert-dot bg-status-alert-dot", bar: "bg-status-alert-dot" },
} as const;

/** The status pill: the card's has a ringed 8px dot, lists a plain 7px one. */
export function StatusPill({ status, variant = "card" }: { status: CardStatus; variant?: "card" | "list" }) {
  const { t } = useTranslation();
  const look = CARD_STATUS_LOOK[status];
  const tone = TONE[look.tone];
  return (
    <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-full text-xs font-semibold whitespace-nowrap", variant === "card" ? "px-[9px]" : "px-2.5", tone.pill)}>
      <i
        className={cn(
          "rounded-full",
          variant === "card" ? "size-2 border-[1.5px]" : "size-[7px] border",
          tone.dot,
          look.dot === "hollow" && "bg-transparent",
          look.dot === "breathe" && "animate-breathe",
        )}
      />
      {t(`printer.status.${status}`)}
    </span>
  );
}

/** A printer's problem in a few words, for list rows and to-dos ("料位 A2 断料"). */
export function shortAlert(alert: CardAlert, t: TFn): string {
  if (alert.kind === "runout") return t("console.attention.runout", { trays: alert.trays.join("、") });
  if (alert.kind === "error") return alert.message ?? alert.vendorCode;
  return t(`console.attention.${alert.reason}`);
}

/** "空闲 26 分钟", switching to hours from two hours on. */
export function idleText(since: string, now: number, t: TFn): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(since)) / 60_000));
  return minutes >= 120 ? t("printer.idleHours", { hours: Math.floor(minutes / 60) }) : t("printer.idleMinutes", { minutes });
}

/** "0.4 × 2" for two equal nozzles, "0.4 / 0.6" for different ones. */
export function nozzleText(nozzles: { diameterMm: number }[]): string {
  if (nozzles.length === 0) return "—";
  const sizes = nozzles.map((n) => n.diameterMm);
  return sizes.every((s) => s === sizes[0]) ? (sizes.length > 1 ? `${sizes[0]} × ${sizes.length}` : `${sizes[0]}`) : sizes.join(" / ");
}
