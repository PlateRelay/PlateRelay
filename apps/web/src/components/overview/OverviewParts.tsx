import { cardStatus } from "@platerelay/shared";
import type { components } from "@platerelay/shared/api";
import { Clock, List } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { PrinterGlyph } from "@/components/icons/PrinterGlyph";
import { PrinterCard } from "@/components/printer/PrinterCard";
import { formatDuration } from "@/lib/time";
import { cn } from "@/lib/utils";

/* Pieces the applicant overview and the console overview share. */

type Overview = components["schemas"]["Overview"];
type TFn = ReturnType<typeof useTranslation>["t"];

/** The white summary card the overviews line up at the top. */
export const SUMMARY_CARD = "flex min-w-0 flex-col gap-3 rounded-2xl bg-card pt-3.5 pr-3.5 pb-4 pl-4 shadow-[inset_0_0_0_1px_var(--border)]";

/* How many printer cards show before "show all". */
const FIRST_CARDS = { desktop: 6, phone: 4 };

export function waitText(wait: { minSeconds: number; maxSeconds: number }, t: TFn): string {
  const { minSeconds, maxSeconds } = wait;
  if (maxSeconds < 3600) return t("overview.waitMinutes", { min: Math.max(1, Math.round(minSeconds / 60)), max: Math.max(1, Math.round(maxSeconds / 60)) });
  const min = Math.max(1, Math.floor(minSeconds / 3600));
  const max = Math.max(min, Math.ceil(maxSeconds / 3600));
  return min === max ? t("overview.waitAbout", { value: formatDuration(maxSeconds) }) : t("overview.waitHours", { min, max });
}

/** Free printers, orders waiting, and the expected wait for a new one. */
export function QueueCard({ overview, row = false }: { overview: Overview | undefined; row?: boolean }) {
  const { t } = useTranslation();
  const available = overview?.printers.filter((p) => cardStatus(p) === "AVAILABLE").length;
  const line = "flex items-center gap-2 text-sm font-medium whitespace-nowrap text-foreground-2";
  const icon = "size-4 flex-none text-muted-foreground";
  return (
    <section className={SUMMARY_CARD} aria-busy={!overview}>
      <span className="text-sm/[22px] font-semibold">{t("overview.queue")}</span>
      {overview && (
        <span className={cn("flex", row ? "flex-row flex-wrap gap-x-8 gap-y-1.5" : "flex-col gap-1.5")}>
          <span className={line}>
            <PrinterGlyph className={icon} aria-hidden />
            {t("overview.available", { count: available })}
          </span>
          <span className={line}>
            <List className={icon} aria-hidden />
            {t("overview.waiting", { count: overview.queue.waiting })}
          </span>
          {overview.queue.wait && (
            <span className={line}>
              <Clock className={icon} aria-hidden />
              {waitText(overview.queue.wait, t)}
            </span>
          )}
        </span>
      )}
    </section>
  );
}

/**
 * The printer cards. Only the first few show; "show all" either expands in place or, when `allTo`
 * is given, goes to the full list. `empty` replaces the grid when there are no printers at all.
 */
export function PrinterSection({ printers, failed, desktop, allTo, empty }: { printers: Overview["printers"] | undefined; failed: boolean; desktop: boolean; allTo?: string; empty?: ReactNode }) {
  const { t } = useTranslation();
  const [all, setAll] = useState(false);
  const first = desktop ? FIRST_CARDS.desktop : FIRST_CARDS.phone;
  const shown = printers && !all ? printers.slice(0, first) : printers;
  const more = printers && printers.length > first;
  const moreLabel = desktop ? t("overview.showAll", { count: printers?.length }) : t("overview.showAllShort", { count: printers?.length });
  const moreClass = "inline-flex h-11 items-center self-center rounded-full px-[18px] text-sm font-semibold shadow-[inset_0_0_0_1px_var(--border)]";
  return (
    <section className="flex flex-col gap-2.5" aria-busy={!printers}>
      <div className="flex items-baseline justify-between px-1">
        <h2 className="m-0 text-sm/[22px] font-semibold text-muted-foreground">{t("overview.printers")}</h2>
        {printers && printers.length > 0 && <span className="text-[13px] text-muted-foreground">{printers.length}</span>}
      </div>
      {failed && !printers && <p className="text-sm text-muted-foreground">{t("overview.loadFailed")}</p>}
      {printers?.length === 0 && (empty ?? <p className="text-sm text-muted-foreground">{t("overview.noPrinters")}</p>)}
      <div className={cn("grid items-start", desktop ? "grid-cols-3 gap-4" : "grid-cols-1 gap-2.5")}>
        {shown?.map((p) => (
          <PrinterCard key={p.id} printer={p} />
        ))}
      </div>
      {more &&
        (allTo ? (
          <Link to={allTo} className={moreClass}>
            {moreLabel}
          </Link>
        ) : (
          <button type="button" onClick={() => setAll((a) => !a)} className={moreClass}>
            {all ? t("overview.showLess") : moreLabel}
          </button>
        ))}
    </section>
  );
}
