import type { components } from "@platerelay/shared/api";
import { API_PREFIX } from "@platerelay/shared/api";
import { ChevronLeft, ChevronUp, Download, FilePen, QrCode, SquareDashedMousePointer, Undo2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { CARD, FileSection, InfoSection, orderNo, Section } from "@/components/order/OrderSections";
import { OrderStatusPill } from "@/components/order/OrderStatusPill";
import { ApplicantTimeline } from "@/components/order/ApplicantTimeline";
import { PrinterCard } from "@/components/printer/PrinterCard";
import { SliceThumb } from "@/components/SliceThumb";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/states";
import { useApplicantT } from "@/i18n/applicant";
import { useOrderT } from "@/i18n/order";
import { api, idempotencyKey } from "@/lib/api";
import { orderNumberFrom } from "@/lib/paths";
import { attempt } from "@/lib/problem";
import { formatDayTime, formatDuration } from "@/lib/time";
import { toast } from "@/lib/toast";
import { items, ok, useLoad } from "@/lib/useLoad";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { ErrorPage, errorKindOf } from "@/pages/ErrorPage";
import { DESKTOP } from "@/shells/ApplicantShell";
import { orderTitle } from "./MyOrdersPage";
import { actionError, CancelSheet, ReviseSheet, SkipSheet } from "./order/sheets";
import { PickupSheet } from "./order/PickupSheet";

/*
 * One of the applicant's orders: where it stands (queue place, the printer at work, or the shelf),
 * its timeline, timelapses, the file and its versions, and what the applicant may still do with it.
 */

type Detail = components["schemas"]["OrderDetail"];
type Sheet = "cancel" | "revise" | "skip" | "pickup" | null;

const REFRESH_MS = 10_000;
const hours = (s: number) => String(Math.max(0.5, Math.round((s / 3600) * 2) / 2));

export function MyOrderPage() {
  const { t } = useApplicantT();
  const navigate = useNavigate();
  const desktop = useMedia(DESKTOP);
  const number = orderNumberFrom(useParams().orderId ?? "");
  const order = useLoad(async () => {
    if (number === null) throw { status: 404, code: "NOT_FOUND" };
    const { data, error, response } = await api.GET("/orders/by-number/{number}", { params: { path: { number } } });
    if (!data) throw { status: response.status, code: (error as { code?: string } | undefined)?.code ?? "INTERNAL", requestId: null };
    return data;
  }, [number], REFRESH_MS);
  /* Right after moving to another order, the previous one's data must not stand in for it. */
  const o = order.data?.number === number ? order.data : undefined;
  const records = useLoad(() => (o ? items(api.GET("/orders/{orderId}/records", { params: { path: { orderId: o.id } } })) : Promise.resolve(undefined)), [o?.id], REFRESH_MS);
  const timelapses = useLoad(() => (o ? items(api.GET("/orders/{orderId}/timelapses", { params: { path: { orderId: o.id } } })).catch(() => []) : Promise.resolve([])), [o?.id, o?.status]);
  const printing = o && (o.status === "PRINTING" || o.status === "DISPATCHED") && o.printer;
  const card = useLoad(async () => (printing ? ((await ok(api.GET("/overview"))).printers.find((p) => p.id === o.printer!.id) ?? null) : null), [printing ? o.printer!.id : null], REFRESH_MS);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [restoring, setRestoring] = useState<number | null>(null);

  /* A refresh that fails keeps the page as it was; only a first load or a gone / forbidden order replaces it. */
  if (order.failed && order.error && (!o || order.error.status === 404 || order.error.status === 403)) return <ErrorPage kind={errorKindOf({ status: order.error.status, code: order.error.code ?? "INTERNAL" })} onRetry={order.reload} />;
  if (!o) return <Placeholder />;

  const can = (op: string) => o.actions.includes(op);
  const done = () => {
    setSheet(null);
    order.reload();
    records.reload();
  };
  const restore = async (n: number) => {
    /* Each restore makes a new version and counts as a revision, so a second press must not send again. */
    if (restoring !== null) return;
    setRestoring(n);
    const r = await attempt(api.POST("/orders/{orderId}/versions/{n}/restore", { params: { path: { orderId: o.id, n }, header: { "Idempotency-Key": idempotencyKey() } }, body: { expectedStatus: o.status } }));
    setRestoring(null);
    if (r.ok) done();
    else toast.failed(t(`orderView.error.${actionError(r.failure.code)}`));
  };
  const withdraw = async () => {
    if (!o.pendingVersion) return;
    const r = await attempt(
      api.POST("/orders/{orderId}/versions/withdraw", { params: { path: { orderId: o.id }, header: { "Idempotency-Key": idempotencyKey() } }, body: { expectedStatus: o.status, versionId: o.pendingVersion.id } }),
    );
    if (r.ok) done();
    else toast.failed(t(`orderView.error.${actionError(r.failure.code)}`));
  };

  const canWithdraw = can("withdrawRevision") && !!o.pendingVersion;
  const canRevise = can("reviseOrder");
  const canCancel = can("cancelOrder");
  const pending = !!o.pendingVersion && o.status !== "PENDING_REVIEW";
  const back = (
    <button type="button" onClick={() => navigate("/orders")} aria-label={t("orderView.back")} className="grid size-11 flex-none place-items-center rounded-full bg-card text-foreground">
      <ChevronLeft className="size-5" />
    </button>
  );
  const sub = <p className="m-0 text-xs text-muted-foreground">{t("orderView.sub", { no: orderNo(o.number), when: formatDayTime(o.submittedAt) })}</p>;
  const pill = <OrderStatusPill status={o.status} applicant label={pending ? t("orderView.revisionPending") : undefined} />;
  const header = desktop ? (
    <header className="flex items-start gap-3">
      {back}
      <div className="flex min-w-0 flex-col gap-1 pt-0.5">
        <div className="flex items-center gap-3">
          <h1 className="m-0 min-w-0 text-xl/7 font-bold break-all">{orderTitle(o, t)}</h1>
          {pill}
        </div>
        {sub}
      </div>
    </header>
  ) : (
    <header className="flex flex-col gap-3">
      {back}
      <div className="flex items-start gap-3">
        <h1 className="m-0 min-w-0 flex-1 text-xl/7 font-bold break-all">{orderTitle(o, t)}</h1>
        {pill}
      </div>
      <div className="-mt-2">{sub}</div>
    </header>
  );

  const top = <TopCard order={o} printerCard={card.data ?? null} titled={desktop} onPickup={() => setSheet("pickup")} onSkip={() => setSheet("skip")} canSkip={!!o.parts?.canSkip && can("skipJobParts")} />;
  const progress = <div className={cn(CARD, "p-4")}>{records.data ? <ApplicantTimeline order={o} records={records.data} /> : <Skeleton className="h-40 w-full" />}</div>;
  const timeline = desktop ? progress : <Section title={t("orderView.section.progress")}>{progress}</Section>;
  const lapse = timelapses.data && timelapses.data.length > 0 && (
    <Section title={t("orderView.section.timelapse")}>
      <video className="aspect-video w-full rounded-2xl bg-black" controls preload="none" src={`${API_PREFIX}/orders/${o.id}/timelapses/${timelapses.data[0].id}`} />
    </Section>
  );
  const file = (
    <FileSection order={o}>
      <Versions order={o} restoring={restoring} onRestore={can("restoreVersion") ? (n) => void restore(n) : null} />
      {canWithdraw ? (
        <Button className="h-11 w-full" onClick={() => void withdraw()}>
          <Undo2 />
          {t("orderView.withdraw")}
        </Button>
      ) : (
        canRevise && (
          <Button className="h-11 w-full" onClick={() => setSheet("revise")}>
            <FilePen />
            {t("orderView.revise")}
          </Button>
        )
      )}
    </FileSection>
  );
  const cancel = canCancel && (
    <Button className="h-11 w-full text-status-alert" onClick={() => setSheet("cancel")}>
      {t("orderView.cancel")}
    </Button>
  );
  const sheets = (
    <>
      <CancelSheet order={o} open={sheet === "cancel"} sheet={!desktop} onClose={() => setSheet(null)} onDone={done} />
      <ReviseSheet order={o} open={sheet === "revise"} sheet={!desktop} onClose={() => setSheet(null)} onDone={done} />
      <SkipSheet order={o} open={sheet === "skip"} sheet={!desktop} onClose={() => setSheet(null)} onDone={done} />
      <PickupSheet order={{ id: o.id, number: o.number, title: orderTitle(o, t), slot: o.storage?.slot ?? o.storageSlot ?? null }} open={sheet === "pickup"} sheet={!desktop} onClose={() => setSheet(null)} onRedeemed={() => order.reload()} />
    </>
  );

  if (desktop)
    return (
      <div className="flex flex-col gap-6">
        {header}
        <div className="grid max-w-[1040px] grid-cols-[440px_minmax(0,1fr)] items-start gap-6">
          <div className="flex flex-col gap-6">
            {top}
            {file}
            <InfoSection order={o} />
            {cancel}
          </div>
          <div className="flex flex-col gap-6">
            {timeline}
            {lapse}
          </div>
        </div>
        {sheets}
      </div>
    );
  return (
    <div className="flex flex-col gap-6">
      {header}
      {top}
      {timeline}
      {lapse}
      {file}
      <InfoSection order={o} />
      {cancel}
      {sheets}
    </div>
  );
}

function Placeholder() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="size-11 rounded-full" />
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-40 w-full rounded-2xl" />
      <Skeleton className="h-64 w-full rounded-2xl" />
    </div>
  );
}

function Big({ label, value, aside, mono, children }: { label: string; value: string; aside?: ReactNode; mono?: boolean; children?: ReactNode }) {
  return (
    <div className={cn(CARD, "flex flex-col gap-4 p-4")}>
      <div className="flex items-end justify-between gap-3">
        <span className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">{label}</span>
          <span className={cn("text-[28px]/8 font-bold tracking-[-0.5px]", mono && "font-mono")}>{value}</span>
        </span>
        {aside && <span className="pb-1 text-xs text-muted-foreground">{aside}</span>}
      </div>
      {children}
    </div>
  );
}

function TopCard({ order: o, printerCard, titled, canSkip, onSkip, onPickup }: { order: Detail; printerCard: components["schemas"]["PrinterCard"] | null; titled: boolean; canSkip: boolean; onSkip: () => void; onPickup: () => void }) {
  const { t } = useApplicantT();
  if (o.status === "QUEUED" && o.queue)
    return (
      <Big
        label={t("orderView.queuePlace")}
        value={t("orderView.place", { n: o.queue.position })}
        aside={o.pendingVersion ? t("orderView.keepsPlace") : o.queue.wait ? t("orderView.wait", { min: hours(o.queue.wait.minSeconds), max: hours(o.queue.wait.maxSeconds) }) : null}
      />
    );
  if (o.status === "READY")
    return (
      <Big mono label={t("orderView.storedAt")} value={o.storage?.slot ?? o.storageSlot ?? "—"}>
        {o.actions.includes("issuePickupCode") && (
          <Button variant="ink" size="lg" className="h-11 w-full text-base" onClick={onPickup}>
            <QrCode />
            {t("orderView.showCode")}
          </Button>
        )}
      </Big>
    );
  if ((o.status === "PRINTING" || o.status === "DISPATCHED") && (printerCard || canSkip)) {
    const skip = canSkip && (
      <button type="button" onClick={onSkip} className="ml-auto inline-flex h-8 items-center gap-1.5 px-1 text-sm font-semibold">
        <SquareDashedMousePointer className="size-4" />
        {t("orderView.skipParts")}
      </button>
    );
    const body = printerCard && <PrinterCard printer={printerCard} />;
    if (titled)
      return (
        <Section title={t("orderView.section.printer")} aside={skip}>
          {body}
        </Section>
      );
    return (
      <div className="flex flex-col gap-2">
        {skip}
        {body}
      </div>
    );
  }
  return null;
}

function Versions({ order: o, restoring, onRestore }: { order: Detail; restoring: number | null; onRestore: ((n: number) => void) | null }) {
  const { t } = useApplicantT();
  const { t: to } = useOrderT();
  const versionName = (n: number) => to("orderDetail.version", { n });
  const [open, setOpen] = useState(true);
  const versions = [...(o.versions ?? [])].sort((a, b) => b.n - a.n);
  if (versions.length < 2) return null;
  return (
    <div className="-mx-4 flex flex-col shadow-[0_-1px_0_var(--border)]">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex items-center gap-2 px-4 py-3 text-left">
        <span className="text-sm font-semibold">{t("orderView.versions")}</span>
        <span className="flex-1 text-xs text-muted-foreground">{t("orderView.versionCount", { n: versions.length })}</span>
        <ChevronUp className={cn("size-4 text-foreground-2 transition-transform", !open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <ul className="m-0 flex list-none flex-col p-0">
          {versions.map((v) => {
            const current = v.id === o.activeVersion.id;
            const pending = v.state === "PENDING";
            return (
              <li key={v.id} className="flex items-center gap-3 px-4 py-2.5 shadow-[0_-1px_0_var(--border)]">
                <SliceThumb url={v.plate.thumbnailUrl} colour={v.plate.filaments[0]?.colour ?? null} label={`v${v.n}`} className="size-11" />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    {versionName(v.n)}
                    {current ? (
                      <span className="rounded-full bg-primary px-2 py-px text-[11px] text-primary-foreground">{t("orderView.current")}</span>
                    ) : (
                      <span className={cn("rounded-full px-2 py-px text-[11px] font-medium", pending ? "bg-status-busy-surface text-status-busy" : "bg-muted text-muted-foreground")}>
                        {to(`orderDetail.versionState.${v.state}`)}
                      </span>
                    )}
                  </span>
                  {v.fileName && <span className="truncate text-xs text-muted-foreground">{v.fileName}</span>}
                  <span className="text-xs text-muted-foreground">{`${formatDayTime(v.createdAt)} · ${formatDuration(v.plate.printSeconds)}`}</span>
                </span>
                {onRestore && !current && !pending && v.state === "APPROVED" && v.fileAvailable && (
                  <Button variant="soft" size="sm" pending={restoring === v.n} disabled={restoring !== null && restoring !== v.n} onClick={() => onRestore(v.n)}>
                    {t("orderView.restore")}
                  </Button>
                )}
                {v.fileAvailable && (
                  <a href={`${API_PREFIX}/orders/${o.id}/versions/${v.n}/file`} download aria-label={t("orderView.download")} className="grid size-9 flex-none place-items-center rounded-full text-foreground-2 hover:bg-muted">
                    <Download className="size-[18px]" />
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
