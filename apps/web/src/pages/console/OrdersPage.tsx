import type { components } from "@platerelay/shared/api";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useMatch, useNavigate, useSearchParams } from "react-router";
import { Avatar } from "@/components/Avatar";
import { ConsolePage } from "@/components/ConsolePage";
import { PrintDialog } from "@/components/dispatch/PrintDialog";
import { PrinterGlyph } from "@/components/icons/PrinterGlyph";
import { PageHeader } from "@/components/PageHeader";
import { TONE } from "@/components/printer/status";
import { SliceThumb } from "@/components/SliceThumb";
import { api } from "@/lib/api";
import { orderPath } from "@/lib/paths";
import { can, useSession } from "@/lib/session";
import { formatClock, formatDuration, useNow } from "@/lib/time";
import { ok, useLoad } from "@/lib/useLoad";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { DESKTOP } from "@/shells/ApplicantShell";
import { LoadFailed, Skeleton } from "@/components/ui/states";

type Order = components["schemas"]["OrderSummary"];
type Status = Order["status"];
type Counts = Record<"PENDING_REVIEW" | "QUEUED" | "DISPATCHED" | "PRINTING" | "FAILED" | "PRINTED" | "READY", number>;

/*
 * Every order, newest first: status tabs with how many are open in each, a search over file names,
 * order numbers and applicants, numbered pages on desktop and "load more" on phones. A row opens the order.
 */

const REFRESH_MS = 15_000;
const PAGE_SIZE = 20;
const SEARCH_DELAY_MS = 300;

/* The tabs and the statuses each one lists; "printing" includes orders sent to a printer that has not started yet. */
const TABS = {
  all: null,
  PENDING_REVIEW: ["PENDING_REVIEW"],
  QUEUED: ["QUEUED"],
  PRINTING: ["DISPATCHED", "PRINTING"],
  FAILED: ["FAILED"],
  PRINTED: ["PRINTED"],
  READY: ["READY"],
  ENDED: ["COMPLETED", "CANCELLED", "REJECTED", "DISPOSED"],
} as const satisfies Record<string, readonly Status[] | null>;
type Tab = keyof typeof TABS;
const TAB_KEYS = Object.keys(TABS) as Tab[];

export const STATUS_TONE: Record<Status, keyof typeof TONE> = {
  PENDING_REVIEW: "wait",
  REJECTED: "idle",
  QUEUED: "idle",
  DISPATCHED: "busy",
  PRINTING: "busy",
  FAILED: "alert",
  PRINTED: "wait",
  READY: "ok",
  COMPLETED: "idle",
  CANCELLED: "idle",
  DISPOSED: "idle",
};

const COLUMNS = "grid-cols-[minmax(0,1fr)_140px_220px_140px_92px_72px]";
const MUTED = "text-[13px] whitespace-nowrap text-muted-foreground";

const tabCount = (tab: Tab, counts: Counts | undefined) => {
  const statuses = TABS[tab];
  if (!counts || !statuses || tab === "ENDED") return undefined;
  return statuses.reduce((sum, s) => sum + (counts[s as keyof Counts] ?? 0), 0);
};

export function OrdersPage() {
  const { t } = useTranslation();
  const desktop = useMedia(DESKTOP);
  const me = useSession();
  const [params, setParams] = useSearchParams();
  const tab = (TAB_KEYS.find((k) => k === params.get("status")) ?? "all") as Tab;
  const q = params.get("q") ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  /* Phones grow the list instead of paging: n pages' worth from the top. */
  const [shown, setShown] = useState(1);
  const statuses = TABS[tab];
  const printing = !!useMatch("/console/orders/print");
  const navigate = useNavigate();
  const back = () => void navigate({ pathname: "/console/orders", search: params.toString() });

  const list = useLoad(
    () =>
      ok(
        api.GET("/orders", {
          params: { query: { status: statuses?.join(","), q: q || undefined, page: desktop ? page : 1, limit: desktop ? PAGE_SIZE : PAGE_SIZE * shown } },
        }),
      ),
    [tab, q, page, desktop, shown],
    REFRESH_MS,
  );

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true });
    setShown(1);
  };

  const data = list.data;
  return (
    <ConsolePage wide>
      <PageHeader
        title={t("nav.consoleOrders")}
        compact={!desktop}
        actions={
          can(me, "order:dispatch") && (
            <Link to={{ pathname: "/console/orders/print", search: params.toString() }} className="inline-flex h-9 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground max-[839px]:px-4">
              {!desktop && <PrinterGlyph className="size-4" aria-hidden />}
              {t("orders.print")}
            </Link>
          )
        }
      />
      <div className="flex items-center gap-3">
        <nav aria-label={t("orders.statusFilter")} className={cn("flex flex-none gap-1 overflow-x-auto", !desktop && "-mx-4 gap-0.5 px-4")}>
          {TAB_KEYS.map((k) => (
            <TabLink key={k} active={tab === k} label={t(`orders.tab.${k}`)} count={tabCount(k, data?.counts)} onClick={() => update({ status: k === "all" ? null : k, page: null })} compact={!desktop} />
          ))}
        </nav>
        {desktop && <SearchBox value={q} onChange={(v) => update({ q: v || null, page: null })} />}
      </div>
      {!data &&
        (desktop ? (
          <div className={TABLE}>
            <TableHead />
            {list.failed ? <LoadFailed title={t("orders.loadFailed")} error={list.error} onRetry={list.reload} className="min-h-64 shadow-[0_-1px_0_var(--border)]" /> : <SkeletonRows phone={false} />}
          </div>
        ) : list.failed ? (
          <LoadFailed title={t("orders.loadFailed")} error={list.error} onRetry={list.reload} />
        ) : (
          <SkeletonRows phone />
        ))}
      {data &&
        (desktop ? (
          <Table orders={data.items} total={data.total} page={page} empty={q || tab !== "all" ? t("orders.noMatch") : t("orders.none")} onPage={(p) => update({ page: p > 1 ? String(p) : null })} />
        ) : (
          <PhoneList orders={data.items} more={data.total > data.items.length} onMore={() => setShown((n) => n + 1)} empty={tab !== "all" ? t("orders.noMatch") : t("orders.none")} />
        ))}
      <PrintDialog
        open={printing && can(me, "order:dispatch")}
        phone={!desktop}
        onClose={back}
        onSent={() => {
          back();
          list.reload();
        }}
      />
    </ConsolePage>
  );
}

function TabLink({ active, label, count, onClick, compact }: { active: boolean; label: string; count?: number; onClick: () => void; compact: boolean }) {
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

/* Typing updates the address after a short pause, so each key press does not reload the list. */
function SearchBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useTranslation();
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (text === value) return;
    const id = setTimeout(() => onChange(text.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(id);
  }, [text]);
  return (
    <label className="ml-auto flex h-10 w-[260px] flex-none items-center gap-2 rounded-full bg-card px-3.5 text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)] focus-within:shadow-[inset_0_0_0_2px_var(--foreground)]">
      <Search className="size-4 flex-none" aria-hidden />
      <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={t("orders.search")} aria-label={t("orders.search")} className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground" />
    </label>
  );
}

export function OrderStatusPill({ status }: { status: Status }) {
  const { t } = useTranslation();
  const tone = TONE[STATUS_TONE[status]];
  return (
    <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap", tone.pill)}>
      <i className={cn("size-[7px] rounded-full border", tone.dot)} />
      {t(`orders.status.${status}`)}
    </span>
  );
}

/* What follows the pill: place in line, the printer and progress, or the pickup shelf. */
function statusNote(o: Order, t: ReturnType<typeof useTranslation>["t"]): string | null {
  if (o.status === "QUEUED" && o.queue) {
    const place = t("orders.position", { position: o.queue.position });
    return o.queue.bypassCount ? `${place} · ${t("orders.bypassed", { count: o.queue.bypassCount })}` : place;
  }
  if (o.status === "PRINTING" && o.printer) return o.progress ? `${o.printer.name} · ${o.progress.percent}%` : o.printer.name;
  if ((o.status === "DISPATCHED" || o.status === "PRINTED" || o.status === "FAILED") && o.printer) return o.printer.name;
  if (o.status === "READY") return o.storageSlot ?? null;
  return null;
}

const orderNo = (n: number) => `#${String(n).padStart(4, "0")}`;
const grams = (g: number) => `${Math.round(g)} g`;

/* "14:02" today, "昨天" yesterday, otherwise "11/16". */
function useSubmitted() {
  const { t } = useTranslation();
  const now = useNow(60_000);
  return (at: string) => {
    const start = new Date(now).setHours(0, 0, 0, 0);
    const then = Date.parse(at);
    if (then >= start) return formatClock(at);
    if (then >= start - 86_400_000) return t("orders.yesterday");
    const d = new Date(at);
    return `${d.getMonth() + 1}/${d.getDate()}`;
  };
}

const TABLE = "flex flex-col overflow-hidden rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)]";
const SKELETON_ROWS = 8;

function TableHead() {
  const { t } = useTranslation();
  return (
    <div className={cn("grid h-11 items-center gap-x-4 px-5 text-xs font-semibold text-muted-foreground", COLUMNS)}>
      <span>{t("orders.columns.file")}</span>
      <span>{t("orders.columns.owner")}</span>
      <span>{t("orders.columns.status")}</span>
      <span>{t("orders.columns.filament")}</span>
      <span>{t("orders.columns.estimate")}</span>
      <span>{t("orders.columns.submitted")}</span>
    </div>
  );
}

/* Rows the height of real ones, shaped like them, while the list loads. */
function SkeletonRows({ phone }: { phone: boolean }) {
  return (
    <div aria-hidden="true">
      {Array.from({ length: SKELETON_ROWS }, (_, i) =>
        phone ? (
          <div key={i} className="flex h-16 items-center gap-3 shadow-[0_-1px_0_var(--border)] first:shadow-none">
            <Skeleton className="size-11 flex-none rounded-[10px]" />
            <span className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-3 w-3/5" />
              <Skeleton className="h-2.5 w-2/5" />
            </span>
          </div>
        ) : (
          <div key={i} className={cn("grid h-16 items-center gap-x-4 px-5 shadow-[0_-1px_0_var(--border)]", COLUMNS)}>
            <span className="flex items-center gap-3">
              <Skeleton className="size-11 flex-none rounded-[10px]" />
              <span className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-3 w-[62%]" />
                <Skeleton className="h-2.5 w-10" />
              </span>
            </span>
            <span className="flex items-center gap-2">
              <Skeleton className="size-6 rounded-full" />
              <Skeleton className="h-3 w-12" />
            </span>
            <Skeleton className="h-6 w-16 rounded-full" />
            <Skeleton className="h-3 w-7" />
            <Skeleton className="h-3 w-12" />
            <Skeleton className="h-3 w-10" />
          </div>
        ),
      )}
    </div>
  );
}

function Table({ orders, total, page, empty, onPage }: { orders: Order[]; total: number; page: number; empty: string; onPage: (p: number) => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const submitted = useSubmitted();
  return (
    <div className={TABLE}>
      <TableHead />
      {orders.length === 0 && <p className="px-5 py-10 text-center text-sm text-muted-foreground shadow-[0_-1px_0_var(--border)]">{empty}</p>}
      <ul className="m-0 list-none p-0">
        {orders.map((o) => {
          const note = statusNote(o, t);
          return (
            <li key={o.id} onClick={() => void navigate(orderPath(o.number))} className={cn("grid min-h-16 cursor-pointer items-center gap-x-4 px-5 shadow-[0_-1px_0_var(--border)] hover:bg-muted/40", COLUMNS)}>
              <span className="flex min-w-0 items-center gap-3">
                <SliceThumb url={o.plate.thumbnailUrl} colour={o.plate.filaments[0]?.colour ?? null} label={t("orders.preview")} className="size-11" />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <Link to={orderPath(o.number)} onClick={(e) => e.stopPropagation()} className="truncate text-sm/5 font-semibold">
                    {o.fileName}
                  </Link>
                  <span className="font-mono text-xs/4 text-muted-foreground">{orderNo(o.number)}</span>
                </span>
              </span>
              <span className="flex min-w-0 items-center gap-2 text-sm">
                <Avatar name={o.owner.name} src={o.owner.avatarUrl} className="size-6 text-xs" />
                <span className="truncate">{o.owner.name}</span>
              </span>
              <span className="flex min-w-0 items-center gap-2">
                <OrderStatusPill status={o.status} />
                {note && <span className={cn(MUTED, "truncate")}>{note}</span>}
              </span>
              <span className="text-sm text-foreground-2">{grams(o.plate.weightGrams)}</span>
              <span className="text-sm text-foreground-2">{formatDuration(o.plate.printSeconds)}</span>
              <span className={MUTED}>{submitted(o.submittedAt)}</span>
            </li>
          );
        })}
      </ul>
      <div className="flex items-center justify-between px-5 py-3 shadow-[inset_0_1px_0_var(--border)]">
        <span className="text-[13px] text-muted-foreground">{t("orders.total", { count: total })}</span>
        <Pager page={page} pages={Math.max(1, Math.ceil(total / PAGE_SIZE))} onPage={onPage} />
      </div>
    </div>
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

function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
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

function PhoneList({ orders, more, onMore, empty }: { orders: Order[]; more: boolean; onMore: () => void; empty: string }) {
  const { t } = useTranslation();
  const submitted = useSubmitted();
  if (orders.length === 0) return <p className="py-10 text-center text-sm text-muted-foreground">{empty}</p>;
  return (
    <>
      <ul className="m-0 flex list-none flex-col overflow-hidden rounded-2xl bg-card p-0 shadow-[inset_0_0_0_1px_var(--border)]">
        {orders.map((o) => {
          const note = statusNote(o, t);
          return (
            <li key={o.id} className="shadow-[0_-1px_0_var(--border)] first:shadow-none">
              <Link to={orderPath(o.number)} className="flex gap-3 px-4 py-3">
                <SliceThumb url={o.plate.thumbnailUrl} colour={o.plate.filaments[0]?.colour ?? null} label={t("orders.preview")} className="size-[52px]" />
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="flex items-baseline gap-2">
                    <span className="min-w-0 flex-1 truncate text-sm/5 font-semibold">{o.fileName}</span>
                    <span className="font-mono text-xs text-muted-foreground">{orderNo(o.number)}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <OrderStatusPill status={o.status} />
                    {note && <span className={cn(MUTED, "truncate")}>{note}</span>}
                  </span>
                  <span className={cn("flex items-center gap-2", MUTED)}>
                    <Avatar name={o.owner.name} src={o.owner.avatarUrl} className="size-6 text-xs" />
                    <span className="truncate">
                      <span className="text-foreground-2">{o.owner.name}</span>
                      {` · ${grams(o.plate.weightGrams)} · ${formatDuration(o.plate.printSeconds)}`}
                    </span>
                    <span className="ml-auto">{submitted(o.submittedAt)}</span>
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {more && (
        <div className="flex justify-center py-2">
          <button type="button" onClick={onMore} className="inline-flex h-9 items-center rounded-full bg-card px-4 text-sm font-semibold shadow-[inset_0_0_0_1px_var(--border)]">
            {t("orders.more")}
          </button>
        </div>
      )}
    </>
  );
}
