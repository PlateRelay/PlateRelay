import { cardAlert } from "@platerelay/shared";
import type { components } from "@platerelay/shared/api";
import { ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { PrinterGlyph } from "@/components/icons/PrinterGlyph";
import { PageHeader } from "@/components/PageHeader";
import { PrinterSection, QueueCard, SUMMARY_CARD } from "@/components/overview/OverviewParts";
import { api } from "@/lib/api";
import { can, useSession } from "@/lib/session";
import { useNow } from "@/lib/time";
import { ok, useLoad } from "@/lib/useLoad";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { DESKTOP } from "@/shells/ApplicantShell";

type Overview = components["schemas"]["Overview"];
type TodoItem = components["schemas"]["TodoItem"];
type TFn = ReturnType<typeof useTranslation>["t"];

/*
 * Where operators start: the first few to-dos, what waits for review, the queue, and the printers.
 * The full lists are one click away on the to-do, review and printers pages.
 */

const REFRESH_MS = 10_000;
const TODO_SHOWN = 3;
const REVIEW = "order:review";
const MANAGE_PRINTERS = "printer:manage";

/* Dot colour of a to-do: red when something is wrong, amber when a person has a step to take, grey otherwise. */
const TODO_DOT: Record<TodoItem["kind"], string> = {
  ATTENTION: "bg-status-alert-dot",
  UNKNOWN_OUTCOME: "bg-status-alert-dot",
  START_UNCONFIRMED: "bg-status-alert-dot",
  CLEAR_BED: "bg-status-wait-dot",
  STORE: "bg-status-wait-dot",
  PAUSED_TOO_LONG: "bg-status-wait-dot",
  LOW_FILAMENT: "bg-status-wait-dot",
  UNCLAIMED: "bg-status-idle-dot",
};

export function ConsoleOverviewPage() {
  const { t } = useTranslation();
  const desktop = useMedia(DESKTOP);
  const me = useSession();
  const overview = useLoad(() => ok(api.GET("/overview")), [], REFRESH_MS);
  const todo = useLoad(() => ok(api.GET("/todo")), [], REFRESH_MS);
  const reviewer = can(me, REVIEW);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("nav.overview")} compact={!desktop} />
      <div className={cn("grid gap-4", desktop ? (reviewer ? "grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)]" : "grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]") : "grid-cols-1 gap-2.5")}>
        <TodoCard items={todo.data} printers={overview.data?.printers} />
        {reviewer && <ReviewCard queue={overview.data?.queue} />}
        <QueueCard overview={overview.data} />
      </div>
      <PrinterSection
        printers={overview.data?.printers}
        failed={overview.failed}
        desktop={desktop}
        allTo="/console/printers"
        empty={<NoPrinters canAdd={can(me, MANAGE_PRINTERS)} />}
      />
    </div>
  );
}

function useAge() {
  const { t } = useTranslation();
  const now = useNow();
  return (since: string) => {
    const minutes = Math.max(0, Math.floor((now - Date.parse(since)) / 60_000));
    if (minutes < 60) return t("console.age.minutes", { count: Math.max(1, minutes) });
    if (minutes < 24 * 60) return t("console.age.hours", { count: Math.floor(minutes / 60) });
    return t("console.age.days", { count: Math.floor(minutes / (24 * 60)) });
  };
}

/* What a to-do is about, said as briefly as the row allows; a printer's problem is spelt out from its card. */
function todoText(item: TodoItem, printers: Overview["printers"] | undefined, t: TFn): string {
  if (item.kind === "ATTENTION") {
    const printer = printers?.find((p) => p.id === item.printerId);
    const alert = printer ? cardAlert(printer) : null;
    if (alert?.kind === "runout") return t("console.attention.runout", { trays: alert.trays.join("、") });
    if (alert?.kind === "error" && alert.message) return alert.message;
    if (alert?.kind === "attention") return t(`console.attention.${alert.reason}`);
  }
  return t(`console.todoKind.${item.kind}`);
}

const orderNo = (n: number) => `#${String(n).padStart(4, "0")}`;

function TodoCard({ items, printers }: { items: TodoItem[] | undefined; printers: Overview["printers"] | undefined }) {
  const { t } = useTranslation();
  const age = useAge();
  if (!items) return <section className={SUMMARY_CARD} aria-busy />;
  if (items.length === 0) {
    return (
      <Link to="/console/todo" className={SUMMARY_CARD}>
        <CardTitle>{t("console.todo")}</CardTitle>
        <span className="text-[28px]/[34px] font-bold tracking-[-0.3px]">{t("console.todoEmpty", { count: 0 })}</span>
      </Link>
    );
  }
  const rest = items.length - TODO_SHOWN;
  return (
    <Link to="/console/todo" className={SUMMARY_CARD}>
      <CardTitle>{t("console.todoTitle", { count: items.length })}</CardTitle>
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
        {items.slice(0, TODO_SHOWN).map((item, i) => (
          <li key={`${item.kind}-${item.printerId ?? item.orderId ?? i}`} className="flex min-w-0 items-center gap-2.5 text-sm/5">
            <i className={cn("size-2 flex-none rounded-full", TODO_DOT[item.kind])} />
            <span className="flex-none font-mono text-[13px] font-semibold">{item.printerName ?? (item.orderNumber != null ? orderNo(item.orderNumber) : "")}</span>
            <span className="min-w-0 flex-1 truncate text-foreground-2">{todoText(item, printers, t)}</span>
            <span className="flex-none text-xs text-muted-foreground">{age(item.since)}</span>
          </li>
        ))}
      </ul>
      {rest > 0 && <span className="mt-auto text-xs/[18px] text-muted-foreground">{t("console.moreItems", { count: rest })}</span>}
    </Link>
  );
}

function ReviewCard({ queue }: { queue: Overview["queue"] | undefined }) {
  const { t } = useTranslation();
  const age = useAge();
  if (!queue) return <section className={SUMMARY_CARD} aria-busy />;
  const count = queue.pendingReview ?? 0;
  return (
    <Link to="/console/review" className={SUMMARY_CARD}>
      <CardTitle>{t("console.review")}</CardTitle>
      <span className="flex flex-col gap-0.5">
        <span className="text-[28px]/[34px] font-bold tracking-[-0.3px]">{t("console.reviewCount", { count })}</span>
        {count > 0 && queue.pendingReviewSince && <span className="text-[13px]/[18px] text-muted-foreground">{t("console.oldestWait", { age: age(queue.pendingReviewSince) })}</span>}
      </span>
      {!!queue.pendingRevisions && <span className="mt-auto text-xs/[18px] text-muted-foreground">{t("console.revisions", { count: queue.pendingRevisions })}</span>}
    </Link>
  );
}

function CardTitle({ children }: { children: string }) {
  return (
    <span className="flex items-center justify-between text-sm/[22px] font-semibold">
      {children}
      <ChevronRight className="size-[18px] text-muted-foreground" aria-hidden />
    </span>
  );
}

function NoPrinters({ canAdd }: { canAdd: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl bg-card px-6 py-14 shadow-[inset_0_0_0_1px_var(--border)]">
      <span className="grid size-14 place-items-center rounded-full bg-muted text-muted-foreground">
        <PrinterGlyph className="size-6" aria-hidden />
      </span>
      <span className="text-base/6 font-semibold">{t("console.noPrinters")}</span>
      {canAdd && (
        <Link to="/console/printers/add" className="inline-flex h-10 items-center rounded-full bg-card px-[18px] text-sm font-semibold shadow-[inset_0_0_0_1px_var(--input)]">
          {t("console.addPrinter")}
        </Link>
      )}
    </div>
  );
}
