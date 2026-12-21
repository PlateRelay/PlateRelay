import type { components } from "@platerelay/shared/api";
import { ChevronRight, LogIn, Megaphone, Upload, X } from "lucide-react";
import { type DragEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router";
import { NotificationButton } from "@/components/NotificationButton";
import { PageHeader } from "@/components/PageHeader";
import { PrinterSection, QueueCard, SUMMARY_CARD } from "@/components/overview/OverviewParts";
import { api } from "@/lib/api";
import { can, useSession } from "@/lib/session";
import { formatDayTime, formatDuration } from "@/lib/time";
import { ok, useLoad } from "@/lib/useLoad";
import { useMedia } from "@/lib/useMedia";
import { Markdown, plainText } from "@/components/Markdown";
import { cn } from "@/lib/utils";
import { DESKTOP } from "@/shells/ApplicantShell";

type Announcement = components["schemas"]["Announcement"];
type OrderSummary = components["schemas"]["OrderSummary"];

/*
 * The one public page: announcement, the viewer's own orders, how long the queue is, and every printer.
 * Guests see the queue and printers only. The page refreshes itself every few seconds.
 */

const REFRESH_MS = 10_000;
const SUBMIT = "order:submit";

export function OverviewPage() {
  const { t } = useTranslation();
  const desktop = useMedia(DESKTOP);
  const me = useSession();
  const member = !!me;
  const submitter = can(me, SUBMIT);
  const overview = useLoad(() => ok(api.GET("/overview")), [], REFRESH_MS);
  const unread = useLoad(async () => (member ? (await ok(api.GET("/notifications", { params: { query: { unread: true, limit: 1 } } }))).items.length > 0 : false), [member], 60_000);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("nav.overview")}
        buttonSize={44}
        actions={member ? <NotificationButton unread={!!unread.data} size={desktop ? 40 : 44} /> : me === null && !desktop ? <SignInPill /> : null}
      />
      <AnnouncementBanner member={member} />
      <div className={cn("grid", desktop ? "gap-4" : "gap-2.5", !member ? "grid-cols-1" : desktop ? "grid-cols-3" : "grid-cols-2")}>
        {submitter && <MyOrdersCard />}
        <QueueCard overview={overview.data} row={!member && desktop} />
        {submitter && desktop && <SubmitTile />}
      </div>
      <PrinterSection printers={overview.data?.printers} failed={overview.failed}
        error={overview.error}
        onRetry={overview.reload} desktop={desktop} />
    </div>
  );
}

function SignInPill() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  return (
    <Link to={`/login?next=${encodeURIComponent(pathname)}`} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-card pr-4 pl-3.5 text-sm font-semibold">
      <LogIn className="size-[18px]" aria-hidden />
      {t("nav.signIn")}
    </Link>
  );
}

/* Guests close the announcement in this browser only; members are remembered by the panel. */
const GUEST_DISMISSED = "platerelay.announcement.dismissed";

function guestDismissed(id: string): boolean {
  try {
    return localStorage.getItem(GUEST_DISMISSED) === id;
  } catch {
    return false;
  }
}

function AnnouncementBanner({ member }: { member: boolean }) {
  const { t } = useTranslation();
  const [closed, setClosed] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const { data } = useLoad(() => ok(api.GET("/announcement")) as Promise<Announcement | null>, [member], 60_000);
  if (!data || data.id === closed || data.dismissed || (!member && guestDismissed(data.id))) return null;

  const dismiss = () => {
    setClosed(data.id);
    if (member) void api.PUT("/announcement/{announcementId}/dismiss", { params: { path: { announcementId: data.id } } });
    else
      try {
        localStorage.setItem(GUEST_DISMISSED, data.id);
      } catch {
        /* private browsing: it stays closed until the page reloads */
      }
  };

  return (
    <aside aria-label={t("overview.announcement")} className="flex items-start gap-3 rounded-2xl bg-card py-3.5 pr-2 pl-4 shadow-[inset_0_0_0_1px_var(--border)]">
      <Megaphone className="mt-px size-5 flex-none" aria-hidden />
      {open ? (
        /* Opened, the text may hold links, which cannot sit inside a button: the date line folds it again. */
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="text-sm/[21px] font-medium">
            <Markdown text={data.body} />
          </div>
          <button type="button" onClick={() => setOpen(false)} aria-expanded className="self-start text-left text-xs/[18px] text-muted-foreground">
            {t("overview.publishedAt", { time: formatDayTime(data.updatedAt) })}
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(true)} aria-expanded={false} className="flex min-w-0 flex-1 flex-col gap-1 text-left">
          <span className="line-clamp-2 text-sm/[21px] font-medium">{plainText(data.body)}</span>
          <span className="text-xs/[18px] text-muted-foreground">{t("overview.publishedAt", { time: formatDayTime(data.updatedAt) })}</span>
        </button>
      )}
      <button
        type="button"
        aria-label={t("overview.dismissAnnouncement")}
        onClick={dismiss}
        className="-mt-1.5 grid size-11 flex-none place-items-center rounded-full text-muted-foreground hover:bg-muted/60 min-[840px]:size-8"
      >
        <X className="size-[18px]" />
      </button>
    </aside>
  );
}

const CARD = SUMMARY_CARD;

/* Which of the viewer's orders the card leads with: ready to collect first, then printing, then waiting. */
const GROUPS = [
  { key: "READY", statuses: ["READY"], tone: "text-status-ok", dot: "bg-status-ok-dot" },
  { key: "PRINTING", statuses: ["PRINTING"], tone: "text-status-busy", dot: "bg-status-busy-dot" },
  { key: "DISPATCHED", statuses: ["DISPATCHED"], tone: "text-status-busy", dot: "bg-status-busy-dot" },
  { key: "QUEUED", statuses: ["QUEUED"], tone: "text-status-wait", dot: "bg-status-wait-dot" },
  { key: "PENDING_REVIEW", statuses: ["PENDING_REVIEW"], tone: "text-status-idle", dot: "bg-status-idle-dot" },
] as const;

const stem = (fileName: string | undefined) => (fileName ?? "").replace(/\.gcode\.3mf$/i, "");
const orderNo = (n: number) => `#${String(n).padStart(4, "0")}`;

function MyOrdersCard() {
  const { t } = useTranslation();
  const status = GROUPS.flatMap((g) => g.statuses).join(",");
  const { data } = useLoad(() => ok(api.GET("/orders/mine", { params: { query: { status, limit: 100 } } })), [], REFRESH_MS);
  if (!data) return <section className={CARD} aria-busy />;

  const grouped = GROUPS.map((g) => ({ ...g, orders: data.items.filter((o) => (g.statuses as readonly string[]).includes(o.status)) }));
  const lead = grouped.find((g) => g.orders.length > 0);
  if (!lead) {
    return (
      <section className={CARD}>
        <span className="text-sm/[22px] font-semibold">{t("overview.myOrders")}</span>
        <span className="text-sm text-muted-foreground">{t("overview.noOrders")}</span>
        <Link to="/submit" className="mt-auto inline-flex h-8 items-center self-start rounded-full bg-primary px-3.5 text-[13px] font-semibold text-primary-foreground">
          {t("overview.submitFile")}
        </Link>
      </section>
    );
  }

  const order = lead.orders[0];
  const others = grouped
    .map((g) => ({ g, count: g.orders.length - (g === lead ? 1 : 0) }))
    .filter(({ count }) => count > 0)
    .map(({ g, count }) => t("overview.alsoItem", { count, status: t(`overview.order.${g.key}`) }));

  return (
    <Link to={`/orders/${order.id}`} className={CARD}>
      <span className="flex items-center justify-between text-sm/[22px] font-semibold">
        {t("overview.myOrders")}
        <ChevronRight className="size-[18px] text-muted-foreground" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className={cn("inline-flex items-center gap-1.5 text-xs/[18px] font-semibold", lead.tone)}>
          <i className={cn("size-2 rounded-full", lead.dot)} />
          {t(`overview.order.${lead.key}`)}
        </span>
        <span className="text-xl/[26px] font-bold tracking-[-0.2px]">{orderNo(order.number)}</span>
        <span className="truncate text-[13px]/[18px] text-foreground-2">{stem(order.fileName) || order.plate.name}</span>
        <span className="truncate text-[13px]/[18px] text-muted-foreground">{orderDetail(order, t)}</span>
      </span>
      {others.length > 0 && <span className="mt-auto text-xs/[18px] text-muted-foreground">{t("overview.alsoHave", { list: others.join(t("overview.listSeparator")) })}</span>}
    </Link>
  );
}

function orderDetail(order: OrderSummary, t: ReturnType<typeof useTranslation>["t"]): string {
  switch (order.status) {
    case "READY":
      return order.storageSlot ? t("overview.storedAt", { slot: order.storageSlot }) : "";
    case "PRINTING":
    case "DISPATCHED": {
      const printer = order.printer?.name ?? "";
      const remaining = order.progress?.remainingSeconds;
      return remaining != null ? t("overview.printingOn", { printer, remaining: formatDuration(remaining) }) : t("overview.printingOnNoTime", { printer });
    }
    case "QUEUED":
      return order.queue ? t("overview.queuePosition", { position: order.queue.position }) : "";
    default:
      return t("overview.submittedAt", { time: formatDayTime(order.submittedAt) });
  }
}

/* Dropping a file here opens the submit page with it; clicking just opens the submit page. */
function SubmitTile() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [over, setOver] = useState(false);
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    const file = e.dataTransfer.files[0];
    if (file) void navigate("/submit", { state: { file } });
  };
  return (
    <Link
      to="/submit"
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
      className={cn("flex min-w-0 flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-faint p-4 text-center", over && "border-foreground bg-card")}
    >
      <Upload className="size-6 text-muted-foreground" aria-hidden />
      <span className="text-sm/[22px] font-semibold">{t("overview.submitFile")}</span>
      <span className="text-[13px]/[18px] text-muted-foreground">{t("overview.submitHint")}</span>
    </Link>
  );
}
