import type { components } from "@platerelay/shared/api";
import { CircleAlert, Info, LoaderCircle, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { compatText } from "@/lib/bambuCompat";
import { cn } from "@/lib/utils";
import type { DispatchStatus, Notice, Stop, Waiting } from "./dispatchStatus";

type Nozzle = components["schemas"]["Nozzle"];
type TFn = ReturnType<typeof useTranslation>["t"];

const STRIP = "flex min-h-11 items-center gap-2.5 rounded-[12px] py-1.5 pr-2 pl-3.5 text-sm/[18px]";

function Strip({ tone, icon, children, action }: { tone: "wait" | "stop"; icon: ReactNode; children: ReactNode; action?: ReactNode }) {
  return (
    <div role={tone === "stop" ? "alert" : "status"} className={cn(STRIP, tone === "stop" ? "bg-status-alert-surface text-status-alert" : "bg-muted text-foreground-2")}>
      <span className="inline-flex flex-none">{icon}</span>
      <span className="min-w-0 flex-1 py-[7px]">{children}</span>
      {action}
    </div>
  );
}

function waitingText(w: Waiting, t: TFn): string {
  if (w.kind === "reading") return t("dispatch.strip.reading", { current: w.current, total: w.total });
  return t(w.kind === "moving" ? "dispatch.strip.moving" : "dispatch.strip.planPending");
}

function stopText(s: Stop, t: TFn): string {
  if (s.kind === "noHotend") return `${t("dispatch.strip.noHotend")}${t(`dispatch.strip.advice.${s.advice}`)}`;
  const error = s.error ?? "";
  return /^-?\d+$/.test(error) ? t("dispatch.strip.planFailedCode", { code: error }) : t("dispatch.strip.planFailedMessage", { message: error });
}

/** One notice's text; null for a notice the dialog cannot word. */
export function noticeText(n: Notice, nozzles: Pick<Nozzle, "extruder" | "side">[], t: TFn, lang: string): string | null {
  if (n.kind === "remaining") return t("dispatch.strip.remaining", { trays: n.trays.join(", ") });
  if (n.kind === "flush") return flushText(n.grams, t);
  return compatText(n.check, nozzles, t, lang);
}

export const flushText = (grams: number, t: TFn) => t("dispatch.strip.flush", { grams: grams.toFixed(2) });

/** Grey list of notices; they never stop sending. */
export function NoticeList({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <ul role="status" className="m-0 flex list-none flex-col rounded-[12px] bg-muted px-3.5 py-[7px] text-sm/[18px] text-foreground-2">
      {items.map((text) => (
        <li key={text} className="flex items-start gap-2.5 py-1.5">
          <Info className="mt-px size-4 flex-none text-muted-foreground" aria-hidden="true" />
          <span>{text}</span>
        </li>
      ))}
    </ul>
  );
}

/** What stands between the mapping and sending it, then the notices, as drawn above the mapping cards. */
export function StatusStrips({ status, nozzles, onRefresh }: { status: DispatchStatus; nozzles: Pick<Nozzle, "extruder" | "side">[]; onRefresh: () => void }) {
  const { t, i18n } = useTranslation();
  const { waiting, stop, notices } = status;
  const texts = [...new Set(notices.map((n) => noticeText(n, nozzles, t, i18n.language)).filter((s): s is string => !!s))];
  return (
    <>
      {waiting && (
        <Strip tone="wait" icon={<LoaderCircle className="size-4 animate-spin text-muted-foreground" aria-hidden="true" />}>
          {waitingText(waiting, t)}
        </Strip>
      )}
      {stop && (
        <Strip
          tone="stop"
          icon={<CircleAlert className="size-4" aria-hidden="true" />}
          action={
            stop.kind === "planFailed" && (
              <button type="button" onClick={onRefresh} className="inline-flex h-8 flex-none items-center gap-1.5 rounded-full bg-card px-3.5 text-sm font-semibold text-foreground shadow-[inset_0_0_0_1px_var(--border-strong)]">
                <RefreshCw className="size-3.5" aria-hidden="true" />
                {t("dispatch.strip.refresh")}
              </button>
            )
          }
        >
          {stopText(stop, t)}
        </Strip>
      )}
      <NoticeList items={texts} />
    </>
  );
}
