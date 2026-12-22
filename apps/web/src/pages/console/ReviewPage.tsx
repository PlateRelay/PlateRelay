import type { components } from "@platerelay/shared/api";
import { ChevronLeft, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { Avatar } from "@/components/Avatar";
import { ConsolePage } from "@/components/ConsolePage";
import { Pager } from "@/components/console/list";
import { FileSection, InfoSection, orderNo } from "@/components/order/OrderSections";
import { SliceThumb } from "@/components/SliceThumb";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog } from "@/components/ui/dialog";
import { FormAlert } from "@/components/ui/field";
import { LoadFailed } from "@/components/ui/states";
import { useOpsT } from "@/i18n/ops";
import { api, idempotencyKey } from "@/lib/api";
import { attempt } from "@/lib/problem";
import { formatClock, formatDuration } from "@/lib/time";
import { toast } from "@/lib/toast";
import { ok, useLoad } from "@/lib/useLoad";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { DESKTOP } from "@/shells/ApplicantShell";
import { useAge } from "./TodoPage";

/*
 * Orders waiting for review, oldest first. Desktop keeps the list on the left and the chosen order on
 * the right with 驳回 and 通过 under it; phones open each order on its own page. A decision moves on
 * to the next order in line.
 */

type Order = components["schemas"]["OrderSummary"];
type Detail = components["schemas"]["OrderDetail"];
type OpsT = ReturnType<typeof useOpsT>["t"];

const REFRESH_MS = 15_000;
const PAGE_SIZE = 20;
/* The panel lists newest first; review goes oldest first, so the whole queue is read, page by page, and turned round. */
const FETCH_SIZE = 200;

function useQueue() {
  return useLoad(async () => {
    const items: Order[] = [];
    for (let page = 1; ; page++) {
      const r = await ok(api.GET("/orders", { params: { query: { status: "PENDING_REVIEW", limit: FETCH_SIZE, page } } }));
      items.push(...r.items);
      if (r.items.length < FETCH_SIZE || items.length >= r.total) break;
    }
    const seen = new Set<string>();
    return items.filter((o) => !seen.has(o.id) && seen.add(o.id)).sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
  }, [], REFRESH_MS);
}

/** The version waiting for a decision: a revision of an approved order, or the submission itself. */
const underReview = (o: Detail) => o.pendingVersion ?? o.activeVersion;
const kindText = (n: number, t: OpsT) => (n > 1 ? t("review.revision", { n }) : t("review.newSubmit"));

export function ReviewPage() {
  const { t } = useOpsT();
  const desktop = useMedia(DESKTOP);
  const navigate = useNavigate();
  const { number } = useParams();
  const [params, setParams] = useSearchParams();
  const queue = useQueue();
  const list = queue.data ?? [];
  const page = Math.max(1, Number(params.get("page")) || 1);
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const shown = desktop ? list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) : list;
  const selected = number ? Number(number) : desktop ? shown[0]?.number : undefined;
  const open = (n: number) => navigate(`/console/review/${n}${params.toString() ? `?${params}` : ""}`, { replace: desktop });
  const next = (decided: number) => {
    queue.reload();
    const rest = list.filter((o) => o.number !== decided);
    const after = rest.find((o) => o.submittedAt >= (list.find((x) => x.number === decided)?.submittedAt ?? "")) ?? rest[0];
    if (desktop && after) open(after.number);
    else navigate("/console/review", { replace: true });
  };

  const header = (
    <header className="flex h-11 items-baseline gap-3">
      <h1 className={cn("m-0 font-bold", desktop ? "text-[28px]/9 tracking-[-0.5px]" : "text-xl/8")}>{t("review.title")}</h1>
      {queue.data && <span className="text-[13px] text-muted-foreground">{t("review.count", { count: list.length })}</span>}
    </header>
  );

  if (!desktop && selected)
    return (
      <ConsolePage>
        <ReviewDetail number={selected} phone onDecided={next} onBack={() => navigate("/console/review")} />
      </ConsolePage>
    );

  const listView = queue.failed && !queue.data ? (
    <LoadFailed title={t("review.loadFailed")} error={queue.error} onRetry={queue.reload} />
  ) : queue.data && list.length === 0 ? (
    <p className="m-0 rounded-2xl bg-card py-14 text-center text-sm text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)]">{t("review.empty")}</p>
  ) : (
    <ReviewList orders={shown} selected={selected} onOpen={open} />
  );

  if (!desktop)
    return (
      <ConsolePage>
        {header}
        {listView}
      </ConsolePage>
    );
  return (
    <ConsolePage wide>
      {header}
      <div className="grid grid-cols-[320px_minmax(0,1fr)] items-start gap-4">
        <div className="flex flex-col gap-3">
          {listView}
          {list.length > PAGE_SIZE && (
            <div className="flex items-center justify-between px-1">
              <span className="text-[13px] text-muted-foreground">{t("review.total", { count: list.length })}</span>
              <Pager
                page={page}
                pages={pages}
                onPage={(p) => {
                  const nextParams = new URLSearchParams(params);
                  if (p > 1) nextParams.set("page", String(p));
                  else nextParams.delete("page");
                  setParams(nextParams, { replace: true });
                }}
              />
            </div>
          )}
        </div>
        {selected ? (
          <ReviewDetail key={selected} number={selected} phone={false} onDecided={next} />
        ) : (
          queue.data && list.length > 0 && <p className="m-0 rounded-2xl bg-card py-14 text-center text-sm text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)]">{t("review.pick")}</p>
        )}
      </div>
    </ConsolePage>
  );
}

function ReviewList({ orders, selected, onOpen }: { orders: Order[]; selected: number | undefined; onOpen: (n: number) => void }) {
  const { t } = useOpsT();
  const age = useAge();
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0 max-[839px]:overflow-hidden max-[839px]:rounded-2xl max-[839px]:bg-card max-[839px]:shadow-[inset_0_0_0_1px_var(--border)]">
      {orders.map((o) => {
        return (
          <li key={o.id}>
            <button
              type="button"
              aria-current={o.number === selected ? "true" : undefined}
              onClick={() => onOpen(o.number)}
              className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-muted/60", o.number === selected && "bg-neutral-200 hover:bg-neutral-200 dark:bg-neutral-800")}
            >
              <SliceThumb url={o.plate.thumbnailUrl} colour={o.plate.filaments[0]?.colour ?? null} label={o.fileName ?? ""} className="size-11" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-sm font-semibold">{o.fileName}</span>
                <span className="truncate text-xs text-foreground-2">{o.owner.name}</span>
                <span className="text-xs text-muted-foreground">{t("review.waited", { age: age(o.submittedAt) })}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function ReviewDetail({ number, phone, onDecided, onBack }: { number: number; phone: boolean; onDecided: (n: number) => void; onBack?: () => void }) {
  const { t } = useOpsT();
  const detail = useLoad(() => ok(api.GET("/orders/by-number/{number}", { params: { path: { number } } })), [number]);
  const [rejecting, setRejecting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const o = detail.data;
  if (!o) return detail.failed ? <LoadFailed title={t("review.loadFailed")} error={detail.error} onRetry={detail.reload} /> : <div className="min-h-80 rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)]" aria-busy />;

  const v = underReview(o);
  const prev = v.n > 1 ? o.versions?.find((x) => x.n === v.n - 1) : undefined;
  const warn = (o.findings ?? []).filter((f) => f.severity === "WARN" && (f.plate == null || f.plate === v.plate.index));
  const failure = (code: string) => (code === "STATE_CONFLICT" || code === "VERSION_CONFLICT" ? t(`review.error.${code}`) : t("review.error.OTHER"));
  const approve = async () => {
    setBusy(true);
    setError(null);
    const r = await attempt(api.POST("/orders/{orderId}/approve", { params: { path: { orderId: o.id }, header: { "Idempotency-Key": idempotencyKey() } }, body: { expectedStatus: o.status, versionId: v.id } }));
    setBusy(false);
    if (r.ok) {
      toast.success(t("review.approved", { no: orderNo(o.number) }));
      onDecided(o.number);
    } else if (r.failure.code === "VERSION_CONFLICT") {
      setError(failure(r.failure.code));
      detail.reload();
    } else setError(failure(r.failure.code));
  };

  const body = (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h2 className="m-0 text-xl/7 font-bold break-all">{v.fileName ?? o.fileName}</h2>
        <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <Avatar name={o.owner.name} src={o.owner.avatarUrl} className="size-5 text-[10px]" />
          <span className="text-sm text-foreground">{o.owner.name}</span>
          <span>{[kindText(v.n, t), t("review.submittedAt", { time: formatClock(v.createdAt) }), orderNo(o.number)].join(" · ")}</span>
        </p>
      </div>
      {warn.map((f, i) => (
        <p key={i} className="m-0 flex items-center gap-2 rounded-xl bg-status-wait-surface px-3.5 py-2.5 text-sm text-status-wait">
          <TriangleAlert className="size-4 flex-none" />
          {t(`review.finding.${f.check}`)}
        </p>
      ))}
      {prev && (
        <div className="flex flex-col gap-2 rounded-xl bg-muted/60 px-4 py-3 text-sm">
          <span className="text-[13px] font-semibold text-muted-foreground">{t("review.compare")}</span>
          <Compare label={t("review.duration")} before={formatDuration(prev.plate.printSeconds)} after={formatDuration(v.plate.printSeconds)} delta={v.plate.printSeconds - prev.plate.printSeconds} unit="time" />
          <Compare label={t("review.weight")} before={`${Math.round(prev.plate.weightGrams)} g`} after={`${Math.round(v.plate.weightGrams)} g`} delta={v.plate.weightGrams - prev.plate.weightGrams} unit="g" />
        </div>
      )}
      <FileSection order={o} version={v} />
      <InfoSection order={o} />
    </div>
  );
  const buttons = (
    <div className="flex justify-end gap-2">
      <Button variant="soft" size="lg" className={cn("h-11", phone && "flex-1")} onClick={() => setRejecting(true)}>
        {t("review.reject")}
      </Button>
      <Button variant="ink" size="lg" className={cn("h-11", phone && "flex-1")} pending={busy} onClick={() => void approve()}>
        {t("review.approve")}
      </Button>
    </div>
  );
  const reject = <RejectDialog order={o} version={v} phone={phone} open={rejecting} onClose={() => setRejecting(false)} onDone={() => onDecided(o.number)} onConflict={(m) => (setRejecting(false), setError(m), detail.reload())} />;

  if (phone)
    return (
      <div className="flex flex-col gap-4 pb-20">
        <header className="flex h-10 items-center gap-1">
          <button type="button" onClick={onBack} aria-label={t("review.back")} className="-ml-2 grid size-10 place-items-center">
            <ChevronLeft className="size-5" />
          </button>
          <span className="text-xl/8 font-bold">{t("review.title")}</span>
        </header>
        {error && <FormAlert>{error}</FormAlert>}
        {body}
        <div className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-card px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))]">{buttons}</div>
        {reject}
      </div>
    );
  return (
    <section className="flex flex-col rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)]">
      <div className="flex flex-col gap-4 p-6">
        {error && <FormAlert>{error}</FormAlert>}
        {body}
      </div>
      <div className="sticky bottom-0 rounded-b-2xl border-t border-border bg-card px-6 py-3">{buttons}</div>
      {reject}
    </section>
  );
}

function Compare({ label, before, after, delta, unit }: { label: string; before: string; after: string; delta: number; unit: "time" | "g" }) {
  const sign = delta > 0 ? "+" : delta < 0 ? "−" : "";
  const amount = unit === "time" ? formatDuration(Math.abs(delta)) : `${Math.round(Math.abs(delta))} g`;
  return (
    <span className="flex items-baseline gap-3">
      <span className="w-16 flex-none text-[13px] text-muted-foreground">{label}</span>
      <span>
        {before}
        {" → "}
        <b className="font-semibold">{after}</b>
        {delta !== 0 && <span className="ml-1.5 text-xs text-muted-foreground">{`（${sign}${amount}）`}</span>}
      </span>
    </span>
  );
}

function RejectDialog({ order: o, version: v, phone, open, onClose, onDone, onConflict }: { order: Detail; version: Detail["activeVersion"]; phone: boolean; open: boolean; onClose: () => void; onDone: () => void; onConflict: (message: string) => void }) {
  const { t } = useOpsT();
  const [reason, setReason] = useState("");
  const [visible, setVisible] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = async () => {
    setBusy(true);
    setError(null);
    const r = await attempt(api.POST("/orders/{orderId}/reject", { params: { path: { orderId: o.id }, header: { "Idempotency-Key": idempotencyKey() } }, body: { expectedStatus: o.status, versionId: v.id, reason: reason.trim(), reasonVisible: visible } }));
    setBusy(false);
    if (r.ok) {
      toast.success(t("review.rejected", { no: orderNo(o.number) }));
      setReason("");
      return onDone();
    }
    if (r.failure.code === "STATE_CONFLICT" || r.failure.code === "VERSION_CONFLICT") return onConflict(t(`review.error.${r.failure.code}`));
    setError(t("review.error.OTHER"));
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(x) => !x && onClose()}
      sheet={phone}
      title={t("review.rejectTitle", { no: orderNo(o.number) })}
      description={`${v.fileName ?? o.fileName ?? ""} · ${o.owner.name}`}
      actions={
        <>
          <Button variant="soft" size="lg" className="h-11" onClick={onClose}>
            {t("review.cancel")}
          </Button>
          <Button variant="ink" size="lg" className="h-11 bg-status-alert-dot text-white hover:bg-status-alert-dot/90" pending={busy} disabled={!reason.trim()} onClick={() => void send()}>
            {t("review.reject")}
          </Button>
        </>
      }
    >
      {error && <FormAlert>{error}</FormAlert>}
      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold">{t("review.reason")}</span>
        <textarea
          value={reason}
          autoFocus
          rows={4}
          maxLength={2000}
          onChange={(e) => setReason(e.target.value)}
          className="w-full resize-none rounded-xl bg-card px-3.5 py-3 text-sm shadow-[inset_0_0_0_1px_var(--input)] outline-none focus:shadow-[inset_0_0_0_2px_var(--foreground)]"
        />
      </label>
      <label className="flex items-center gap-2.5 text-sm">
        <Checkbox checked={visible} onChange={setVisible} label={t("review.visible")} />
        {t("review.visible")}
      </label>
    </Dialog>
  );
}
