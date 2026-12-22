import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

/* Pieces shared by the console's list pages: the filter pills and the page numbers under a table. */

export function TabLink({ active, label, count, onClick, compact }: { active: boolean; label: string; count?: number; onClick: () => void; compact: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex flex-none items-center gap-1.5 rounded-full text-sm font-semibold",
        compact ? "h-8 px-3" : "h-[34px] px-3.5",
        active ? "bg-neutral-200 text-foreground dark:bg-neutral-700" : "text-foreground-2 hover:bg-muted/60",
      )}
    >
      {label}
      {count != null && count > 0 && <span className={cn("font-medium", active ? "text-foreground-2" : "text-muted-foreground")}>{count}</span>}
    </button>
  );
}

/* Page numbers around the current one, with the first and last always shown and gaps as "…". */
function pageList(page: number, pages: number): (number | null)[] {
  const keep = new Set([1, pages, page - 1, page, page + 1, ...(page <= 2 ? [2, 3] : []), ...(page >= pages - 1 ? [pages - 2, pages - 1] : [])]);
  const out: (number | null)[] = [];
  for (let p = 1; p <= pages; p++) {
    if (!keep.has(p)) continue;
    if (out.length && (out[out.length - 1] ?? 0) < p - 1) out.push(null);
    out.push(p);
  }
  return out;
}

const PAGE_BUTTON = "grid h-8 min-w-8 place-items-center rounded-full px-1.5 text-sm font-medium";

export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  const { t } = useTranslation();
  return (
    <nav aria-label={t("orders.pages")} className="flex items-center gap-0.5">
      <button type="button" aria-label={t("orders.prev")} disabled={page <= 1} onClick={() => onPage(page - 1)} className={cn(PAGE_BUTTON, "text-foreground-2 disabled:text-border-strong")}>
        <ChevronLeft className="size-[18px]" />
      </button>
      {pageList(page, pages).map((p, i) =>
        p === null ? (
          <span key={`gap${i}`} className="grid h-8 min-w-6 place-items-center text-sm text-muted-foreground">
            {"…"}
          </span>
        ) : (
          <button
            key={p}
            type="button"
            aria-current={p === page ? "page" : undefined}
            onClick={() => onPage(p)}
            className={cn(PAGE_BUTTON, p === page ? "bg-neutral-200 font-semibold text-foreground dark:bg-neutral-700" : "text-foreground-2 hover:bg-muted/60")}
          >
            {p}
          </button>
        ),
      )}
      <button type="button" aria-label={t("orders.next")} disabled={page >= pages} onClick={() => onPage(page + 1)} className={cn(PAGE_BUTTON, "text-foreground-2 disabled:text-border-strong")}>
        <ChevronRight className="size-[18px]" />
      </button>
    </nav>
  );
}
