import type { components } from "@platerelay/shared/api";
import { Ban, CheckCheck, CircleAlert, CircleCheck, CircleX, Clock, FileWarning, Megaphone, PackageCheck, Printer, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { baseName } from "@/components/order/OrderSections";
import { Markdown } from "@/components/Markdown";
import { Button } from "@/components/ui/button";
import { LoadFailed } from "@/components/ui/states";
import { useMeT } from "@/i18n/me";
import { api, idempotencyKey } from "@/lib/api";
import { onLive } from "@/lib/live";
import { failureOf } from "@/lib/problem";
import { formatDayTime, formatWhen, useNow } from "@/lib/time";
import type { LoadError } from "@/lib/useLoad";
import { ok, useLoad } from "@/lib/useLoad";
import { cn } from "@/lib/utils";
import { SubHeader } from "./parts";

/*
 * The applicant's notifications, newest first in 今天 and 更早, with the current announcement on
 * top. Opening one marks it read and goes to its order. Phones get a page; desktop opens the same
 * list in a panel under the bell.
 */

type Notification = components["schemas"]["Notification"];
type Announcement = components["schemas"]["Announcement"];
type MeT = ReturnType<typeof useMeT>["t"];

const PAGE_SIZE = 20;
const KNOWN = ["ORDER_APPROVED", "ORDER_REJECTED", "PRINT_STARTED", "PRINT_FAILED", "REPRINT", "RESUBMIT_REQUIRED", "READY_FOR_PICKUP", "ORDER_CANCELLED", "PICKUP_OVERDUE"] as const;
type Known = (typeof KNOWN)[number] | "OTHER";

const ICONS: Record<Known, { icon: typeof Printer; tone: string }> = {
  ORDER_APPROVED: { icon: CircleCheck, tone: "text-foreground-2" },
  ORDER_REJECTED: { icon: CircleX, tone: "text-status-alert" },
  PRINT_STARTED: { icon: Printer, tone: "text-status-busy" },
  PRINT_FAILED: { icon: CircleAlert, tone: "text-status-alert" },
  REPRINT: { icon: RotateCcw, tone: "text-status-busy" },
  RESUBMIT_REQUIRED: { icon: FileWarning, tone: "text-status-wait" },
  READY_FOR_PICKUP: { icon: PackageCheck, tone: "text-status-ok" },
  ORDER_CANCELLED: { icon: Ban, tone: "text-foreground-2" },
  PICKUP_OVERDUE: { icon: Clock, tone: "text-status-wait" },
  OTHER: { icon: CircleCheck, tone: "text-foreground-2" },
};

const str = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");

/** The words for one notification, from the event and whatever the panel put in its data. */
function wording(n: Notification, t: MeT) {
  const kind: Known = (KNOWN as readonly string[]).includes(n.event) ? (n.event as Known) : "OTHER";
  const d = n.data ?? {};
  const file = baseName(str(d.fileName));
  const plate = Number(d.plateIndex);
  const name = plate > 1 ? t("notifications.plate", { name: file, n: plate }) : file || str(d.orderNumber);
  const vars = { name, reason: str(d.reason), printer: str(d.printerName), slot: str(d.storageSlot) };
  return { kind, title: t(`notifications.item.${kind}.title`, vars), body: t(`notifications.item.${kind}.body`, vars) };
}

function useNotifications() {
  const [state, setState] = useState<{ items: Notification[]; next: string | null; loading: boolean; error: LoadError | null }>({ items: [], next: null, loading: true, error: null });
  /* A reload of the first page outdates any page still on its way. */
  const generation = useRef(0);
  const load = async (cursor: string | null) => {
    if (!cursor) generation.current += 1;
    const mine = generation.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    const { data, error, response } = await api
      .GET("/notifications", { params: { query: { limit: PAGE_SIZE, ...(cursor ? { cursor } : {}) } } })
      .catch((e: unknown) => ({ data: undefined, error: e, response: undefined }));
    if (mine !== generation.current) return;
    if (!data) {
      const f = failureOf(error, response?.status ?? 0);
      return setState((s) => ({ ...s, loading: false, error: { status: f.status, code: f.code, requestId: f.requestId } }));
    }
    setState((s) => ({ items: cursor ? [...s.items, ...data.items] : data.items, next: data.nextCursor, loading: false, error: null }));
  };
  useEffect(() => {
    void load(null);
    // New notifications arrive as events; reload the first page.
    return onLive("notification.created", () => void load(null));
  }, []);
  const markRead = (ids: string[] | "all") => {
    const now = new Date().toISOString();
    setState((s) => ({ ...s, items: s.items.map((n) => (!n.readAt && (ids === "all" || ids.includes(n.id)) ? { ...n, readAt: now } : n)) }));
    void api.POST("/notifications/read", { params: { header: { "Idempotency-Key": idempotencyKey() } }, body: ids === "all" ? { all: true } : { ids } });
  };
  return { ...state, more: () => state.next && void load(state.next), reload: () => void load(null), markRead };
}

export function useNotificationList({ compact = false, onOpen }: { compact?: boolean; onOpen?: () => void }) {
  const { t, lang } = useMeT();
  const navigate = useNavigate();
  const now = useNow(60_000);
  const list = useNotifications();
  const announcement = useLoad(() => ok(api.GET("/announcement")) as Promise<Announcement | null>, []);
  const start = new Date(now).setHours(0, 0, 0, 0);
  const today = list.items.filter((n) => Date.parse(n.createdAt) >= start);
  const earlier = list.items.filter((n) => Date.parse(n.createdAt) < start);
  const unread = list.items.some((n) => !n.readAt);
  const when = (at: string) =>
    formatWhen(at, now, lang, {
      yesterday: (time) => t("notifications.when.yesterday", { time }),
      weekday: (day, time) => t("notifications.when.weekday", { day, time }),
      date: (month, date, time) => t("notifications.when.date", { month, date, time }),
    });
  const open = (n: Notification) => {
    if (!n.readAt) list.markRead([n.id]);
    const number = Number(n.data?.orderNumber);
    if (number) {
      onOpen?.();
      navigate(`/orders/${number}`);
    }
  };
  const card = compact ? "flex flex-col [&>*+*]:border-t [&>*+*]:border-border" : "flex flex-col overflow-hidden rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)] [&>*+*]:border-t [&>*+*]:border-border";
  const group = (title: string, items: Notification[]) =>
    items.length > 0 && (
      <section className="flex flex-col gap-2">
        <h2 className={cn("m-0 text-[13px] font-semibold text-muted-foreground", compact ? "px-4" : "px-1")}>{title}</h2>
        <ul className={cn("m-0 list-none p-0", card)}>
          {items.map((n) => {
            const w = wording(n, t);
            const { icon: Icon, tone } = ICONS[w.kind];
            return (
              <li key={n.id}>
                <button type="button" onClick={() => open(n)} className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-muted/50">
                  <span className={cn("grid size-9 flex-none place-items-center rounded-full bg-muted", tone)}>
                    <Icon className="size-[18px]" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex items-baseline gap-2">
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{w.title}</span>
                      <span className="flex-none text-xs text-muted-foreground tabular-nums">{when(n.createdAt)}</span>
                      {!n.readAt ? <i role="img" aria-label={t("notifications.unread")} className="size-2 flex-none self-center rounded-full bg-status-alert-dot" /> : <i className="size-2 flex-none" />}
                    </span>
                    {w.body && <span className="line-clamp-2 text-xs/[18px] text-muted-foreground">{w.body}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    );

  const head = (
    <div className={cn("flex items-center gap-2", compact && "px-4")}>
      {compact && <h2 className="m-0 flex-1 text-base font-bold">{t("notifications.title")}</h2>}
      <button type="button" disabled={!unread} onClick={() => list.markRead("all")} className={cn("inline-flex h-8 items-center gap-1.5 text-[13px] font-semibold disabled:text-muted-foreground", !compact && "ml-auto")}>
        <CheckCheck className="size-4" />
        {t("notifications.readAll")}
      </button>
    </div>
  );
  return {
    head,
    body: (
      <div className="flex flex-col gap-5">
        {announcement.data && (
          <Link to="/announcement" onClick={onOpen} className={cn("flex items-start gap-3 px-4 py-3 hover:bg-muted/50", compact ? "mx-3 rounded-xl bg-muted/60" : "rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)]")}>
            <span className="grid size-9 flex-none place-items-center rounded-full bg-muted">
              <Megaphone className="size-[18px]" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="flex items-baseline gap-2">
                <span className="flex-1 text-sm font-semibold">{t("notifications.announcement")}</span>
                <span className="text-xs text-muted-foreground">{when(announcement.data.updatedAt)}</span>
              </span>
              <span className="line-clamp-2 text-xs/[18px] whitespace-pre-line text-muted-foreground">{announcement.data.body}</span>
            </span>
          </Link>
        )}
        {group(t("notifications.today"), today)}
        {group(t("notifications.earlier"), earlier)}
        {!list.loading && !list.error && list.items.length === 0 && <p className="m-0 py-10 text-center text-sm text-muted-foreground">{t("notifications.empty")}</p>}
        {list.error && <LoadFailed title={t("notifications.loadFailed")} error={list.error} onRetry={list.reload} className={compact ? "mx-3" : undefined} />}
        {list.next && (
          <div className={compact ? "px-3" : undefined}>
            <Button className="h-11 w-full" pending={list.loading} onClick={list.more}>
              {t("notifications.more")}
            </Button>
          </div>
        )}
      </div>
    ),
  };
}

export function NotificationsPage() {
  const { t } = useMeT();
  const { head, body } = useNotificationList({});
  return (
    <div className="flex flex-col gap-5">
      <SubHeader title={t("notifications.title")} back="/" actions={head} />
      {body}
    </div>
  );
}

export function AnnouncementPage() {
  const { t } = useMeT();
  const { data, failed, error, reload } = useLoad(() => ok(api.GET("/announcement")) as Promise<Announcement | null>, []);
  return (
    <div className="flex max-w-[720px] flex-col gap-5">
      <SubHeader title={t("announcement.title")} back="/" />
      {data ? (
        <article className="flex flex-col gap-4 rounded-2xl bg-card p-5 shadow-[inset_0_0_0_1px_var(--border)]">
          <p className="m-0 text-xs text-muted-foreground">
            {[t("announcement.published", { time: formatDayTime(data.updatedAt) }), data.expiresAt && t("announcement.until", { time: formatDayTime(data.expiresAt) })].filter(Boolean).join(" · ")}
          </p>
          <Markdown text={data.body} className="text-[15px]/7" />
        </article>
      ) : failed ? (
        <LoadFailed title={t("announcement.title")} error={error} onRetry={reload} />
      ) : (
        data === null && <p className="m-0 py-10 text-center text-sm text-muted-foreground">{t("announcement.none")}</p>
      )}
    </div>
  );
}

/** The desktop panel under the bell. */
export function NotificationPanel({ onClose }: { onClose: () => void }) {
  const { head, body } = useNotificationList({ compact: true, onOpen: onClose });
  return (
    <div className="flex max-h-[min(640px,calc(100dvh-120px))] flex-col gap-2 overflow-y-auto py-3">
      {head}
      {body}
    </div>
  );
}
