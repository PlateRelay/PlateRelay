import type { components } from "@platerelay/shared/api";
import { Package, QrCode } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { NotificationButton } from "@/components/NotificationButton";
import { baseName, CARD, orderNo } from "@/components/order/OrderSections";
import { OrderStatusPill } from "@/components/order/OrderStatusPill";
import { SliceThumb } from "@/components/SliceThumb";
import { Button } from "@/components/ui/button";
import { LoadFailed, Skeleton } from "@/components/ui/states";
import { type PickupOrder, PickupSheet } from "./order/PickupSheet";
import { useApplicantT } from "@/i18n/applicant";
import { api } from "@/lib/api";
import { type LoadError, ok, useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { formatDayTime, formatDuration } from "@/lib/time";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { DESKTOP } from "@/shells/ApplicantShell";

/*
 * The applicant's orders: everything still moving on top (all of it, it stays short), the ended ones
 * below a page at a time. Ready orders lead to their pickup code.
 */

type Order = components["schemas"]["OrderSummary"];
type ApplicantT = ReturnType<typeof useApplicantT>["t"];

const ACTIVE = "PENDING_REVIEW,QUEUED,DISPATCHED,PRINTING,FAILED,PRINTED,READY";
const ENDED = "COMPLETED,CANCELLED,REJECTED,DISPOSED";
const PAGE = 20;
const REFRESH_MS = 15_000;
/* Ready orders first: they are what someone comes here for. */
const ORDER: Partial<Record<Order["status"], number>> = { READY: 0 };

export const orderTitle = (o: Pick<Order, "fileName" | "plate">, t: ApplicantT) => {
  const name = baseName(o.fileName ?? "");
  return o.plate.index > 1 ? t("myOrders.plate", { name, n: o.plate.index }) : name;
};

const hours = (s: number) => String(Math.max(0.5, Math.round((s / 3600) * 2) / 2));

function progressText(o: Order, t: ApplicantT): { text: string; alert?: boolean } | null {
  const printer = o.printer?.name ?? "";
  switch (o.status) {
    case "READY":
      return o.storageSlot ? { text: t("myOrders.storedAt", { slot: o.storageSlot }) } : null;
    case "FAILED":
      return { text: t("myOrders.failed") };
    case "PRINTING":
      return { text: o.progress?.remainingSeconds != null ? t("myOrders.remaining", { printer, duration: formatDuration(o.progress.remainingSeconds) }) : printer };
    case "DISPATCHED":
      return { text: t("myOrders.preparing", { printer }) };
    case "QUEUED":
      if (!o.queue) return null;
      return { text: o.queue.wait ? t("myOrders.queuedWait", { n: o.queue.position, min: hours(o.queue.wait.minSeconds), max: hours(o.queue.wait.maxSeconds) }) : t("myOrders.queued", { n: o.queue.position }) };
    case "PRINTED":
      return printer ? { text: t("myOrders.printed", { printer }) } : null;
    default:
      return null;
  }
}

const estimated = (o: Order) => (["PENDING_REVIEW", "QUEUED", "DISPATCHED", "PRINTING"].includes(o.status) ? formatDuration(o.plate.printSeconds) : null);

/** Every page of a cursor list, for the short list of moving orders. */
async function allMine(status: string): Promise<Order[]> {
  const out: Order[] = [];
  let cursor: string | undefined;
  do {
    const page = await ok(api.GET("/orders/mine", { params: { query: { status, limit: 100, ...(cursor ? { cursor } : {}) } } }));
    out.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  return out;
}

function useEnded(enabled: boolean) {
  const [state, setState] = useState<{ items: Order[]; next: string | null; loading: boolean; error: LoadError | null }>({ items: [], next: null, loading: true, error: null });
  const load = async (cursor: string | null) => {
    setState((s) => ({ ...s, loading: true, error: null }));
    const { data, error, response } = await api.GET("/orders/mine", { params: { query: { status: ENDED, limit: PAGE, ...(cursor ? { cursor } : {}) } } }).catch(() => ({ data: undefined, error: undefined, response: undefined }));
    if (!data) {
      const e = error as { code?: string; requestId?: string } | undefined;
      return setState((s) => ({ ...s, loading: false, error: { status: response?.status ?? 0, code: e?.code ?? "NETWORK", requestId: e?.requestId ?? null } }));
    }
    setState((s) => ({ items: cursor ? [...s.items, ...data.items] : data.items, next: data.nextCursor, loading: false, error: null }));
  };
  useEffect(() => {
    if (enabled) void load(null);
  }, [enabled]);
  return { ...state, more: () => state.next && void load(state.next), reload: () => void load(null) };
}

export function MyOrdersPage() {
  const { t } = useApplicantT();
  const me = useSession();
  const desktop = useMedia(DESKTOP);
  const member = !!me;
  const active = useLoad(() => (member ? allMine(ACTIVE) : Promise.resolve([])), [member], REFRESH_MS);
  const ended = useEnded(member);
  const [pickup, setPickup] = useState<PickupOrder | null>(null);
  const unread = useLoad(async () => (member ? (await ok(api.GET("/notifications", { params: { query: { unread: true, limit: 1 } } }))).items.length > 0 : false), [member], 60_000);

  const header = (
    <header className="flex h-11 items-center justify-between">
      <h1 className="m-0 text-[28px]/9 font-bold tracking-[-0.5px]">{t("myOrders.title")}</h1>
      {member && <NotificationButton unread={!!unread.data} size={desktop ? 40 : 44} />}
    </header>
  );

  if (me === undefined) return header;
  if (!me) return <div className="flex flex-col gap-6">{header}<Guest /></div>;

  const moving = [...(active.data ?? [])].sort((a, b) => (ORDER[a.status] ?? 1) - (ORDER[b.status] ?? 1));
  const loading = active.data === undefined && !active.failed;
  const activeFailed = active.failed && !active.data;
  if (!loading && !activeFailed && moving.length === 0 && ended.items.length === 0 && !ended.loading && !ended.error)
    return (
      <div className="flex flex-col gap-6">
        {header}
        <Empty icon={<Package className="size-7" strokeWidth={1.5} />} text={t("myOrders.empty")}>
          <Link to="/submit" className="inline-flex h-9 items-center rounded-full bg-primary px-[18px] text-sm font-semibold text-primary-foreground">
            {t("myOrders.submitFile")}
          </Link>
        </Empty>
      </div>
    );

  const List = desktop ? Table : Cards;
  const show = (o: Order) => setPickup({ id: o.id, number: o.number, title: orderTitle(o, t), slot: o.storageSlot ?? null });
  const redeemed = () => {
    active.reload();
    ended.reload();
  };
  return (
    <div className="flex flex-col gap-6">
      {header}
      <Group title={t("myOrders.active")} count={active.data?.length}>
        {activeFailed ? (
          <LoadFailed title={t("myOrders.loadFailed")} error={active.error} onRetry={active.reload} />
        ) : loading ? (
          <Placeholder desktop={desktop} />
        ) : (
          moving.length > 0 && <List orders={moving} onPickup={show} />
        )}
      </Group>
      {(ended.items.length > 0 || ended.error) && (
        <Group title={t("myOrders.ended")}>
          {ended.items.length > 0 && <List orders={ended.items} onPickup={show} />}
          {ended.error && <LoadFailed title={t("myOrders.loadFailed")} error={ended.error} onRetry={ended.reload} />}
          {ended.next && (
            <Button className="h-11 w-full" pending={ended.loading} onClick={ended.more}>
              {t("myOrders.more")}
            </Button>
          )}
        </Group>
      )}
      {pickup && <PickupSheet order={pickup} open sheet={!desktop} onClose={() => setPickup(null)} onRedeemed={redeemed} />}
    </div>
  );
}

function Group({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="m-0 px-1 text-[13px] font-semibold">
        {title}
        {count !== undefined && <span className="ml-1.5 font-normal text-muted-foreground">{count}</span>}
      </h2>
      {children}
    </section>
  );
}

function Placeholder({ desktop }: { desktop: boolean }) {
  return (
    <div className={cn(CARD, "flex flex-col gap-4 p-4")}>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="size-14 rounded-[10px]" />
          <span className="flex flex-1 flex-col gap-2">
            <Skeleton className={cn("h-4", desktop ? "w-60" : "w-40")} />
            <Skeleton className="h-3 w-24" />
          </span>
        </div>
      ))}
    </div>
  );
}

function Empty({ icon, text, children }: { icon: ReactNode; text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 pt-32 text-center">
      <span aria-hidden className="text-muted-foreground">
        {icon}
      </span>
      <p className="m-0 text-sm text-muted-foreground">{text}</p>
      {children}
    </div>
  );
}

function Guest() {
  const { t } = useApplicantT();
  const { pathname } = useLocation();
  const next = `?next=${encodeURIComponent(pathname)}`;
  return (
    <Empty icon={<Package className="size-7" strokeWidth={1.5} />} text={t("myOrders.signInFirst")}>
      <Link to={`/login${next}`} className="inline-flex h-9 items-center rounded-full bg-primary px-[18px] text-sm font-semibold text-primary-foreground">
        {t("myOrders.signIn")}
      </Link>
      <p className="m-0 text-sm text-muted-foreground">
        {t("myOrders.noAccount")}
        <Link to={`/register${next}`} className="ml-1 font-semibold text-foreground">
          {t("myOrders.register")}
        </Link>
      </p>
    </Empty>
  );
}

function ProgressBar({ percent }: { percent: number }) {
  return (
    <span className="flex items-center gap-3">
      <span className="h-1 flex-1 overflow-hidden rounded-full bg-track">
        <span className="block h-full rounded-full bg-status-busy-dot" style={{ width: `${percent}%` }} />
      </span>
      <span className="text-[13px] font-semibold tabular-nums">{`${percent}%`}</span>
    </span>
  );
}

function Cards({ orders, onPickup }: { orders: Order[]; onPickup: (o: Order) => void }) {
  const { t } = useApplicantT();
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {orders.map((o) => {
        const p = progressText(o, t);
        const est = estimated(o);
        return (
          <li key={o.id} className={cn(CARD, "relative flex flex-col gap-3 p-4")}>
            <div className="flex gap-3">
              <SliceThumb url={o.plate.thumbnailUrl} colour={o.plate.filaments[0]?.colour ?? null} label={o.fileName ?? ""} className="size-16" />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <div className="flex items-start gap-2">
                  <Link to={`/orders/${o.number}`} className="line-clamp-2 min-w-0 flex-1 text-sm font-semibold break-all after:absolute after:inset-0">
                    {orderTitle(o, t)}
                  </Link>
                  <OrderStatusPill status={o.status} applicant />
                </div>
                {p && <span className={cn("text-sm text-foreground-2", p.alert && "text-status-alert")}>{p.text}</span>}
                <span className="text-xs text-muted-foreground">
                  {[orderNo(o.number), t("myOrders.submittedAt", { when: formatDayTime(o.submittedAt) }), est && t("myOrders.estimate", { duration: est })].filter(Boolean).join(" · ")}
                </span>
              </div>
            </div>
            {o.status === "PRINTING" && o.progress && <ProgressBar percent={o.progress.percent} />}
            {o.status === "READY" && (
              <Button variant="ink" size="lg" className="relative z-10 h-11 w-full" onClick={() => onPickup(o)}>
                <QrCode />
                {t("myOrders.showCode")}
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

const COLUMNS = "grid-cols-[72px_minmax(0,1fr)_120px_minmax(0,360px)_140px_80px]";

function Table({ orders, onPickup }: { orders: Order[]; onPickup: (o: Order) => void }) {
  const { t } = useApplicantT();
  const navigate = useNavigate();
  return (
    <div className={cn(CARD, "overflow-hidden")} role="table">
      <div role="row" className={cn("grid items-center gap-x-4 px-4 py-3 text-xs text-muted-foreground shadow-[0_1px_0_var(--border)]", COLUMNS)}>
        <span />
        <span role="columnheader">{t("myOrders.columns.file")}</span>
        <span role="columnheader">{t("myOrders.columns.status")}</span>
        <span role="columnheader">{t("myOrders.columns.progress")}</span>
        <span role="columnheader">{t("myOrders.columns.submitted")}</span>
        <span role="columnheader" className="text-right">
          {t("myOrders.columns.estimate")}
        </span>
      </div>
      {orders.map((o) => {
        const p = progressText(o, t);
        return (
          <div
            key={o.id}
            role="row"
            onClick={() => navigate(`/orders/${o.number}`)}
            className={cn("grid min-h-[76px] cursor-pointer items-center gap-x-4 px-4 py-2.5 shadow-[0_-1px_0_var(--border)] first-of-type:shadow-none hover:bg-muted/50", COLUMNS)}
          >
            <SliceThumb url={o.plate.thumbnailUrl} colour={o.plate.filaments[0]?.colour ?? null} label={o.fileName ?? ""} className="size-14" />
            <span role="cell" className="flex min-w-0 flex-col gap-0.5">
              <Link to={`/orders/${o.number}`} onClick={(e) => e.stopPropagation()} className="truncate text-sm font-semibold">
                {orderTitle(o, t)}
              </Link>
              <span className="font-mono text-xs text-muted-foreground">{orderNo(o.number)}</span>
            </span>
            <span role="cell">
              <OrderStatusPill status={o.status} applicant />
            </span>
            <span role="cell" className="flex min-w-0 flex-col gap-1.5 text-sm text-foreground-2">
              <span className="flex items-center gap-2">
                {p && <span className={cn("truncate", p.alert && "text-status-alert")}>{p.text}</span>}
                {o.status === "READY" && (
                  <Button
                    variant="soft"
                    size="sm"
                    className="h-7 px-2.5 text-xs"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPickup(o);
                    }}
                  >
                    <QrCode />
                    {t("myOrders.pickupCode")}
                  </Button>
                )}
              </span>
              {o.status === "PRINTING" && o.progress && <ProgressBar percent={o.progress.percent} />}
            </span>
            <span role="cell" className="text-[13px] text-muted-foreground tabular-nums">
              {formatDayTime(o.submittedAt)}
            </span>
            <span role="cell" className="text-right text-[13px] text-muted-foreground tabular-nums">
              {estimated(o) ?? "—"}
            </span>
          </div>
        );
      })}
    </div>
  );
}
