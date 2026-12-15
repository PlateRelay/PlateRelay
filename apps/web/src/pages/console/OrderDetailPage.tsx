import type { components } from "@platerelay/shared/api";
import { API_PREFIX } from "@platerelay/shared/api";
import { ChevronLeft, ChevronRight, Download, Plus, RotateCcw, TriangleAlert } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { Avatar } from "@/components/Avatar";
import { ConsolePage } from "@/components/ConsolePage";
import { bedName, PrintDialog } from "@/components/dispatch/PrintDialog";
import { PrinterGlyph } from "@/components/icons/PrinterGlyph";
import { ErrorCode, errorData } from "@/components/order/PrinterError";
import { orderEnded, OrderTimeline } from "@/components/order/OrderTimeline";
import { JudgeDialog } from "@/components/printer/detail/dialogs";
import { nozzleText, TONE } from "@/components/printer/status";
import { SliceThumb } from "@/components/SliceThumb";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog } from "@/components/ui/dialog";
import { LoadFailed, Skeleton } from "@/components/ui/states";
import { type OrderT, useOrderT } from "@/i18n/order";
import { api, idempotencyKey } from "@/lib/api";
import { colourWord } from "@/lib/colourWord";
import { orderNumberFrom, printerPath } from "@/lib/paths";
import { formatClock, formatDayTime, formatDuration, minutesSince, useNow } from "@/lib/time";
import { items, useLoad } from "@/lib/useLoad";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { DESKTOP } from "@/shells/ApplicantShell";
import { OrderStatusPill } from "./OrdersPage";

/*
 * One order for staff. The title row says what it is, whose it is and where it stands, with the actions
 * its status allows (taken from the order's own list of actions). The left column shows what matters
 * for the status (place in line, why it was rejected, where it is shelved, the print and its photo),
 * then the file and the applicant's answers; the right column is the order's record, step by step,
 * where staff can add notes. Phones get one column.
 */

type Detail = components["schemas"]["OrderDetail"];
type OrderRecord = components["schemas"]["OrderRecord"];
type Job = components["schemas"]["Job"];
type Dialogs = "print" | "reprint" | "decline" | "resolve" | "note" | null;

const REFRESH_MS = 10_000;
const DETAIL_WIDTH = "mx-auto w-full max-w-[1180px]";
const CARD = "rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)]";
const LABEL = "text-xs text-muted-foreground";

const orderNo = (n: number) => `#${String(n).padStart(4, "0")}`;
const baseName = (name: string) => name.replace(/\.gcode\.3mf$/i, "");

export function OrderDetailPage() {
  const { t } = useOrderT();
  const number = orderNumberFrom(useParams().number ?? "");
  const desktop = useMedia(DESKTOP);
  const [dialog, setDialog] = useState<Dialogs>(null);
  const detail = useLoad(
    async () => {
      if (number === null) return null;
      const { data, error, response } = await api.GET("/orders/by-number/{number}", { params: { path: { number } } });
      if (response.status === 404) return null;
      if (!data) throw Object.assign(new Error(`HTTP ${response.status}`), { problem: error, status: response.status });
      return data;
    },
    [number],
    REFRESH_MS,
  );
  const orderId = detail.data?.id;
  const records = useLoad(() => (orderId ? items(api.GET("/orders/{orderId}/records", { params: { path: { orderId } } })) : Promise.resolve(undefined)), [orderId], REFRESH_MS);

  if (detail.data === null) {
    return (
      <ConsolePage>
        <p className="py-20 text-center text-sm text-muted-foreground">{t("orderDetail.notFound")}</p>
      </ConsolePage>
    );
  }
  if (!detail.data) {
    return (
      <ConsolePage wide className={DETAIL_WIDTH}>
        {detail.failed ? <LoadFailed title={t("orderDetail.loadFailed")} error={detail.error} onRetry={detail.reload} className={cn("min-h-80", CARD)} /> : <PageSkeleton desktop={desktop} />}
      </ConsolePage>
    );
  }

  const o = detail.data;
  const reload = () => {
    detail.reload();
    records.reload();
  };
  const done = () => {
    setDialog(null);
    reload();
  };
  const job = o.printJobs?.[0] ?? null;
  const list = records.data ?? [];
  const label = `${orderNo(o.number)} ${baseName(o.fileName ?? "")}`;

  const status = <StatusSection order={o} records={list} />;
  const print = job && ["DISPATCHED", "PRINTING", "FAILED", "PRINTED", "READY", "COMPLETED", "DISPOSED"].includes(o.status) ? <PrintSection order={o} job={job} records={list} /> : null;
  /* Where the order sits on the shelf comes before its print; otherwise the print leads. */
  const left = (
    <>
      {o.status === "READY" ? (
        <>
          {status}
          {print}
        </>
      ) : (
        <>
          {print}
          {status}
        </>
      )}
      <FileSection order={o} />
      <InfoSection order={o} />
    </>
  );
  const right = (
    <Section
      title={t("orderDetail.section.records")}
      aside={
        o.actions.includes("addOrderNote") && (
          <Button variant="quiet" size="sm" className="-my-1.5" onClick={() => setDialog("note")}>
            <Plus aria-hidden />
            {t("orderDetail.action.addNote")}
          </Button>
        )
      }
    >
      <div className={cn(CARD, "px-5 py-5")}>
        {records.data ? (
          <OrderTimeline order={o} records={list} />
        ) : records.failed ? (
          <LoadFailed title={t("orderDetail.loadFailed")} error={records.error} onRetry={records.reload} />
        ) : (
          <div aria-hidden className="flex flex-col gap-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-4 w-3/5" />
            ))}
          </div>
        )}
      </div>
    </Section>
  );

  return (
    <ConsolePage wide className={DETAIL_WIDTH}>
      <Header order={o} onOpen={setDialog} />
      {desktop ? (
        <div className="@container">
          <div className="grid grid-cols-1 items-start gap-6 @[960px]:grid-cols-[minmax(0,520px)_minmax(0,1fr)]">
            <div className="flex min-w-0 flex-col gap-6">{left}</div>
            <div className="flex min-w-0 flex-col gap-6">{right}</div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {left}
          {right}
        </div>
      )}

      {o.actions.includes("dispatchOrder") && <PrintDialog open={dialog === "print"} phone={!desktop} orderId={o.id} onClose={() => setDialog(null)} onSent={done} />}
      {o.actions.includes("reprintOrder") && <ReprintDialog order={o} label={label} open={dialog === "reprint"} onClose={() => setDialog(null)} onDone={done} />}
      {o.actions.includes("declineReprint") && <DeclineDialog order={o} label={label} open={dialog === "decline"} onClose={() => setDialog(null)} onDone={done} />}
      {o.actions.includes("addOrderNote") && <NoteDialog order={o} label={label} open={dialog === "note"} onClose={() => setDialog(null)} onDone={done} />}
      {o.actions.includes("resolveUnknownOrder") && (
        <JudgeDialog job={{ orderId: o.id, orderNumber: o.number, fileName: o.fileName, owner: o.owner }} open={dialog === "resolve"} onClose={() => setDialog(null)} onDone={done} />
      )}
    </ConsolePage>
  );
}

function PageSkeleton({ desktop }: { desktop: boolean }) {
  return (
    <div aria-hidden="true" className="flex flex-col gap-6">
      <div className="flex items-center gap-3.5">
        <Skeleton className="size-10 rounded-full" />
        <span className="flex flex-col gap-2">
          <Skeleton className="h-5 w-56" />
          <Skeleton className="h-3 w-40" />
        </span>
      </div>
      <div className={cn("grid gap-6", desktop && "grid-cols-[minmax(0,520px)_minmax(0,1fr)]")}>
        <div className="flex flex-col gap-6">
          <Skeleton className="h-64 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    </div>
  );
}

function Header({ order: o, onOpen }: { order: Detail; onOpen: (d: Dialogs) => void }) {
  const { t } = useOrderT();
  const desktop = useMedia(DESKTOP);
  const ended = orderEnded(o);
  const has = (a: string) => o.actions.includes(a);
  const can = { decline: has("declineReprint"), reprint: has("reprintOrder"), dispatch: has("dispatchOrder"), resolve: has("resolveUnknownOrder") };
  return (
    <header className={cn("flex items-center gap-3.5", !desktop && "flex-wrap")}>
      <Link to="/console/orders" aria-label={t("orderDetail.back")} className="grid size-10 flex-none place-items-center rounded-full bg-card">
        <ChevronLeft className="size-5" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="m-0 min-w-0 text-xl/7 font-bold [overflow-wrap:anywhere]">{t("orderDetail.title", { name: baseName(o.fileName ?? ""), plate: o.plate.index })}</h1>
          {ended && o.status === "FAILED" ? <EndedPill label={t("orderDetail.ended")} /> : <OrderStatusPill status={o.status} />}
        </div>
        <p className="m-0 flex min-w-0 items-center gap-1.5 text-xs/4 text-muted-foreground">
          <span>{orderNo(o.number)}</span>
          <span aria-hidden>·</span>
          <Avatar name={o.owner.name} src={o.owner.avatarUrl} className="size-4 text-[10px]" />
          <span className="truncate">{o.owner.name}</span>
          <span aria-hidden>·</span>
          <span className="whitespace-nowrap">{t("orderDetail.submitted", { when: formatDayTime(o.submittedAt) })}</span>
        </p>
      </div>
      <span className={cn("flex items-center gap-2", !desktop && "w-full justify-end")}>
        {can.decline && (
          <Button variant="quiet" onClick={() => onOpen("decline")}>
            {t("orderDetail.action.decline")}
          </Button>
        )}
        {can.reprint && (
          <Button variant="ink" onClick={() => onOpen("reprint")}>
            <RotateCcw aria-hidden />
            {t("orderDetail.action.reprint")}
          </Button>
        )}
        {can.dispatch && (
          <Button variant="ink" onClick={() => onOpen("print")}>
            <PrinterGlyph aria-hidden />
            {t("orderDetail.action.dispatch")}
          </Button>
        )}
        {can.resolve && (
          <Button variant="ink" onClick={() => onOpen("resolve")}>
            {t("orderDetail.action.resolve")}
          </Button>
        )}
      </span>
    </header>
  );
}

/* A failed order that will not be printed again reads as ended, in grey. */
function EndedPill({ label }: { label: string }) {
  return (
    <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap", TONE.idle.pill)}>
      <i className={cn("size-[7px] rounded-full border", TONE.idle.dot)} />
      {label}
    </span>
  );
}

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex h-6 items-center justify-between px-1">
        <h2 className="m-0 text-[13px] font-semibold text-muted-foreground">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Pair({ label, children, mono }: { label: string; children: ReactNode; mono?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className={LABEL}>{label}</span>
      <span className={cn("text-sm font-semibold", mono && "font-mono")}>{children}</span>
    </div>
  );
}

/** Half hours, as "0.5", "1", "1.5". */
const hours = (seconds: number) => String(Math.max(0.5, Math.round((seconds / 3600) * 2) / 2));

/* What the status adds on the left: the place in line, the reason for rejection, or the shelf. */
function StatusSection({ order: o, records }: { order: Detail; records: OrderRecord[] }) {
  const { t } = useOrderT();
  if (o.status === "QUEUED" && o.queue) {
    const wait = o.queue.wait;
    return (
      <Section title={t("orderDetail.section.queue")}>
        <div className={cn(CARD, "grid grid-cols-2 gap-4 px-4 py-4")}>
          <Pair label={t("orderDetail.position")}>{t("orderDetail.positionValue", { n: o.queue.position })}</Pair>
          {wait && <Pair label={t("orderDetail.wait")}>{t("orderDetail.waitHours", { min: hours(wait.minSeconds), max: hours(wait.maxSeconds) })}</Pair>}
        </div>
      </Section>
    );
  }
  if (o.status === "REJECTED") {
    const reason = o.activeVersion.reason ?? [...records].reverse().find((r) => r.kind === "order.rejected" || r.kind === "version.rejected")?.note ?? null;
    if (!reason) return null;
    return (
      <Section title={t("orderDetail.section.review")}>
        <div className={cn(CARD, "p-4")}>
          <div className="flex flex-col gap-1.5 rounded-[12px] bg-muted px-3.5 py-3">
            <span className="text-sm font-semibold">{t("orderDetail.rejectReason")}</span>
            <p className="m-0 text-sm [overflow-wrap:anywhere] whitespace-pre-wrap">{reason}</p>
          </div>
        </div>
      </Section>
    );
  }
  if (o.status === "READY") {
    const slot = o.storage?.slot ?? o.storageSlot;
    const stored = [...records].reverse().find((r) => r.kind === "order.stored");
    return (
      <Section title={t("orderDetail.section.pickup")}>
        <div className={cn(CARD, "grid grid-cols-2 gap-4 px-4 py-4")}>
          <Pair label={t("orderDetail.slot")} mono>
            {slot ?? "—"}
          </Pair>
          {stored && <Pair label={t("orderDetail.stored")}>{[formatClock(stored.at), stored.actor?.name].filter(Boolean).join(" · ")}</Pair>}
        </div>
      </Section>
    );
  }
  return null;
}

const PRINTER_TONE = { AVAILABLE: "ok", WORKING: "busy", ATTENTION: "alert", CLEARING_REQUIRED: "wait" } as const;

/* The printer's state beside its name while the order's print still bears on it. */
function PrinterPill({ printer }: { printer: NonNullable<Detail["printer"]> }) {
  const { t } = useTranslation();
  const offline = printer.reasons.includes("OFFLINE");
  const tone = TONE[offline ? "idle" : PRINTER_TONE[printer.state]];
  return (
    <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap", tone.pill)}>
      <i className={cn("size-[7px] rounded-full border", tone.dot, offline && "bg-transparent")} />
      {offline ? t("printer.status.OFFLINE") : t(`printers.filter.${printer.state}`)}
    </span>
  );
}

function PrintSection({ order: o, job, records }: { order: Detail; job: Job; records: OrderRecord[] }) {
  const { t } = useOrderT();
  const now = useNow(REFRESH_MS);
  const unknown = !!o.unknownOutcome;
  const printing = (o.status === "PRINTING" || o.status === "DISPATCHED") && !unknown;
  const failed = o.status === "FAILED";
  const showPill = !!o.printer && (o.status === "DISPATCHED" || o.status === "PRINTING" || failed);
  const progress = job.lastProgress;
  const layers = progress && progress.layer != null && progress.totalLayers != null ? t("orderDetail.progress", { percent: progress.percent, layer: progress.layer, total: progress.totalLayers }) : progress ? t("orderDetail.progressPercent", { percent: progress.percent }) : null;
  const error = [...records].reverse().find((r) => r.kind === "print.error");
  const err = errorData(error?.data);
  const lost = [...records].reverse().find((r) => r.kind === "print.outcome_unknown");
  const remaining = o.progress?.remainingSeconds;

  return (
    <Section title={t("orderDetail.section.print")}>
      <div className={cn(CARD, "flex flex-col gap-4 p-4")}>
        <Link to={printerPath(job.printer.id)} className="-my-1 flex min-w-0 items-center gap-2 py-1">
          <span className="font-mono text-sm font-semibold">{job.printer.name}</span>
          {o.plate.modelName && <span className="truncate text-xs text-muted-foreground">{o.plate.modelName}</span>}
          <span className="ml-auto flex flex-none items-center gap-2">
            {showPill && <PrinterPill printer={o.printer!} />}
            <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
          </span>
        </Link>

        {printing ? <Photo src={`${API_PREFIX}/printers/${job.printer.id}/camera/snapshot?t=${Math.floor(now / REFRESH_MS)}`} label={t("orderDetail.live")} /> : job.endPhoto && <Photo src={job.endPhoto.url} label={`${t("orderDetail.endPhoto")} · ${formatClock(job.endPhoto.capturedAt, true)}`} />}

        {failed && (
          <Alert title={t("orderDetail.errorTitle", { reason: err.message ?? job.failReason ?? "" })}>
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {err.code && <ErrorCode code={err.code} onColour />}
              {progress && progress.layer != null && progress.totalLayers != null && <span>{t("orderDetail.errorAt", { layer: progress.layer, total: progress.totalLayers, percent: progress.percent })}</span>}
              {err.helpUrl && <ErrorCode helpUrl={err.helpUrl} className="ml-1.5" />}
            </span>
          </Alert>
        )}
        {unknown && (
          <Alert title={t("orderDetail.unknownTitle")} small>
            {t("orderDetail.unknownHint", { ago: t("orderDetail.minutesAgo", { n: minutesSince(lost?.at ?? progress?.reportedAt ?? new Date(now).toISOString(), now) }) })}
          </Alert>
        )}

        {(printing || unknown) && progress && (
          <div className="flex flex-col gap-2">
            <div className="h-1.5 overflow-hidden rounded-full bg-track">
              <div className={cn("h-full rounded-full", unknown ? "bg-faint" : TONE.busy.bar)} style={{ width: `${progress.percent}%` }} />
            </div>
            <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
              <span>{layers && <LayerLine text={layers} percent={progress.percent} />}</span>
              {unknown ? (
                <span>{t("orderDetail.lastReport", { time: formatClock(progress.reportedAt) })}</span>
              ) : (
                remaining != null && (
                  <span>
                    {t("orderDetail.remaining")} <b className="font-semibold text-foreground">{formatDuration(remaining)}</b>
                  </span>
                )
              )}
            </div>
          </div>
        )}
      </div>
    </Section>
  );
}

/* "62% · 第 133 / 215 层" with the percentage in bold. */
function LayerLine({ text, percent }: { text: string; percent: number }) {
  const head = `${percent}%`;
  return text.startsWith(head) ? (
    <>
      <b className="font-semibold text-foreground">{head}</b>
      {text.slice(head.length)}
    </>
  ) : (
    <>{text}</>
  );
}

function Photo({ src, label }: { src: string; label: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  return (
    <div className="relative aspect-video overflow-hidden rounded-[12px] bg-neutral-800">
      {broken !== src && <img src={src} alt={label} className="absolute inset-0 size-full object-cover" onError={() => setBroken(src)} />}
      <span className="absolute bottom-2.5 left-2.5 h-[22px] rounded-[6px] bg-black/70 px-2 font-mono text-xs/[22px] text-neutral-50">{label}</span>
    </div>
  );
}

function Alert({ title, small, children }: { title: string; small?: boolean; children: ReactNode }) {
  return (
    <div role="status" className="flex items-start gap-2.5 rounded-[12px] bg-status-alert-surface px-3.5 py-3 text-status-alert">
      <TriangleAlert className="mt-0.5 size-4 flex-none" aria-hidden />
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-sm font-semibold">{title}</span>
        {children && <span className={small ? "text-xs" : "text-sm"}>{children}</span>}
      </span>
    </div>
  );
}

function FileSection({ order: o }: { order: Detail }) {
  const { t } = useOrderT();
  const { t: tm } = useTranslation();
  const v = o.activeVersion;
  const plate = o.plate;
  const download = o.actions.includes("downloadVersionFile") && v.fileAvailable;
  return (
    <Section title={t("orderDetail.section.file")}>
      <div className={cn(CARD, "flex flex-col gap-4 p-4")}>
        <div className="flex min-w-0 items-center gap-3">
          <SliceThumb url={plate.thumbnailUrl} colour={plate.filaments[0]?.colour ?? null} label={o.fileName ?? ""} className="size-14" />
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="truncate text-sm font-semibold">{o.fileName}</span>
            {/* Only worth a number once there is more than one version. */}
            {(o.versions?.length ?? 1) > 1 && <span className="text-xs text-muted-foreground">{t("orderDetail.version", { n: v.n })}</span>}
          </span>
          {download && (
            <a href={`${API_PREFIX}/orders/${o.id}/versions/${v.n}/file`} download aria-label={t("orderDetail.download")} title={t("orderDetail.download")} className="grid size-9 flex-none place-items-center rounded-full text-foreground-2 hover:bg-muted">
              <Download className="size-[18px]" />
            </a>
          )}
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-3">
          <Pair label={t("orderDetail.model")}>{plate.modelName?.replace(/^Bambu Lab /, "") ?? plate.modelId}</Pair>
          <Pair label={t("orderDetail.nozzle")}>{`${nozzleText(plate.nozzles)} mm`}</Pair>
          <Pair label={t("orderDetail.duration")}>{formatDuration(plate.printSeconds)}</Pair>
          <Pair label={t("orderDetail.filament")}>{`${Math.round(plate.weightGrams)} g`}</Pair>
        </div>
        {plate.filaments.length > 0 && (
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {plate.filaments.map((f) => (
              <li key={f.slot} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-muted pr-2.5 pl-1.5 text-sm">
                <i className="size-4 rounded-full shadow-[inset_0_0_0_1px_var(--border-strong)]" style={{ background: f.colour }} aria-hidden />
                <span className="font-semibold">{`${f.material} · ${tm(`colourWord.${colourWord(f.colour)}`)}`}</span>
                <span className="text-muted-foreground">{`${Math.round(f.usedGrams)} g`}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Section>
  );
}

function answerText(value: components["schemas"]["Answer"]["value"]): string {
  if (value == null || value === "") return "—";
  return Array.isArray(value) ? value.join("、") : String(value);
}

function InfoSection({ order: o }: { order: Detail }) {
  const { t } = useOrderT();
  const { t: tm } = useTranslation();
  const rows: [string, string][] = [
    ...(o.answers ?? []).map((a): [string, string] => [a.label, answerText(a.value)]),
    [t("orderDetail.colourPref"), t(`orderDetail.colour.${o.colourPref}`)],
    [t("orderDetail.bed"), o.bedType ? t("orderDetail.bedSame", { bed: bedName(o.bedType, tm) }) : bedName(null, tm)],
  ];
  return (
    <Section title={t("orderDetail.section.info")}>
      <dl className={cn(CARD, "m-0 flex flex-col")}>
        {rows.map(([label, value], i) => (
          <div key={i} className="flex gap-4 px-4 py-3 shadow-[0_-1px_0_var(--border)] first:shadow-none">
            <dt className="w-[96px] flex-none pt-px text-xs/5 text-muted-foreground">{label}</dt>
            <dd className="m-0 min-w-0 text-sm/5 [overflow-wrap:anywhere] whitespace-pre-wrap">{value}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

/* ---- Dialogs: each sends with a fresh idempotency key, closes and reloads on success, stays open with the refusal on failure. ---- */

function useSend(onDone: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = async (call: (header: { "Idempotency-Key": string }) => Promise<{ error?: unknown }>) => {
    setBusy(true);
    setError(null);
    const { error: problem } = await call({ "Idempotency-Key": idempotencyKey() }).catch((e: unknown) => ({ error: e }));
    setBusy(false);
    if (problem) setError((problem as { code?: string } | undefined)?.code ?? "");
    else onDone();
  };
  return { busy, error, send, reset: () => setError(null) };
}

function ErrorLine({ code, t }: { code: string | null; t: OrderT }) {
  if (code === null) return null;
  return (
    <p role="alert" className="m-0 -mt-2 text-[13px] text-status-alert">
      {code ? t("orderDetail.dialog.failed", { reason: code }) : t("orderDetail.dialog.failedGeneric")}
    </p>
  );
}

function TextField({ label, hint, value, onChange }: { label: string; hint?: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="flex items-baseline justify-between">
        <span className="text-sm font-semibold">{label}</span>
        {hint && <span className="text-[13px] text-muted-foreground">{hint}</span>}
      </span>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={2000}
        rows={3}
        className="resize-none rounded-[12px] bg-muted px-3.5 py-2.5 text-sm outline-none focus:shadow-[inset_0_0_0_2px_var(--foreground)]"
      />
    </label>
  );
}

function VisibleCheck({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold">
      <Checkbox checked={checked} onChange={onChange} label={label} />
      <span>{label}</span>
    </label>
  );
}

type DialogProps = { order: Detail; label: string; open: boolean; onClose: () => void; onDone: () => void };

/** Back to its old place in line; a note is optional. */
function ReprintDialog({ order: o, label, open, onClose, onDone }: DialogProps) {
  const { t } = useOrderT();
  const [note, setNote] = useState("");
  const { busy, error, send } = useSend(() => {
    setNote("");
    onDone();
  });
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title={t("orderDetail.dialog.reprintTitle")}
      description={t("orderDetail.dialog.reprintHint", { order: label })}
      width={488}
      actions={
        <>
          <Button variant="quiet" className="bg-muted hover:bg-muted/70" onClick={onClose}>
            {t("orderDetail.dialog.cancel")}
          </Button>
          <Button
            variant="ink"
            pending={busy}
            onClick={() =>
              void send((header) =>
                api.POST("/orders/{orderId}/reprint", { params: { path: { orderId: o.id }, header }, body: { expectedStatus: o.status as "FAILED" | "PRINTED", note: note.trim() || null } }),
              )
            }
          >
            {t("orderDetail.dialog.reprintConfirm")}
          </Button>
        </>
      }
    >
      <TextField label={t("orderDetail.dialog.note")} hint={t("orderDetail.dialog.optional")} value={note} onChange={setNote} />
      <ErrorLine code={error} t={t} />
    </Dialog>
  );
}

/** The order stays failed and is not printed again; the applicant is told why and has to submit again. */
function DeclineDialog({ order: o, label, open, onClose, onDone }: DialogProps) {
  const { t } = useOrderT();
  const [reason, setReason] = useState("");
  const [visible, setVisible] = useState(true);
  const { busy, error, send } = useSend(() => {
    setReason("");
    onDone();
  });
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => !v && onClose()}
      role="alertdialog"
      title={t("orderDetail.dialog.declineTitle")}
      description={t("orderDetail.dialog.declineHint", { order: label })}
      width={488}
      actions={
        <>
          <Button variant="quiet" className="bg-muted hover:bg-muted/70" onClick={onClose}>
            {t("orderDetail.dialog.cancel")}
          </Button>
          <Button
            variant="ink"
            pending={busy}
            disabled={!reason.trim()}
            onClick={() =>
              void send((header) =>
                api.POST("/orders/{orderId}/decline-reprint", { params: { path: { orderId: o.id }, header }, body: { expectedStatus: "FAILED", reason: reason.trim(), reasonVisible: visible } }),
              )
            }
          >
            {t("orderDetail.dialog.declineConfirm")}
          </Button>
        </>
      }
    >
      <TextField label={t("orderDetail.dialog.reason")} value={reason} onChange={setReason} />
      <VisibleCheck checked={visible} onChange={setVisible} label={t("orderDetail.dialog.visible")} />
      <ErrorLine code={error} t={t} />
    </Dialog>
  );
}

/** A note under the step the order is at; hidden from the applicant unless ticked. */
function NoteDialog({ order: o, label, open, onClose, onDone }: DialogProps) {
  const { t } = useOrderT();
  const [note, setNote] = useState("");
  const [visible, setVisible] = useState(false);
  const { busy, error, send } = useSend(() => {
    setNote("");
    setVisible(false);
    onDone();
  });
  const at = o.nodes.find((n) => n.state === "ACTIVE" || n.state === "PROBLEM") ?? [...o.nodes].reverse().find((n) => n.state !== "NOT_REACHED") ?? o.nodes[0];
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title={t("orderDetail.dialog.noteTitle")}
      description={at ? t("orderDetail.dialog.noteHint", { order: label, node: t(`orderDetail.node.${at.node}`) }) : label}
      width={488}
      actions={
        <>
          <Button variant="quiet" className="bg-muted hover:bg-muted/70" onClick={onClose}>
            {t("orderDetail.dialog.cancel")}
          </Button>
          <Button
            variant="ink"
            pending={busy}
            disabled={!note.trim()}
            onClick={() => void send((header) => api.POST("/orders/{orderId}/notes", { params: { path: { orderId: o.id }, header }, body: { note: note.trim(), noteVisible: visible } }))}
          >
            {t("orderDetail.dialog.noteConfirm")}
          </Button>
        </>
      }
    >
      <TextField label={t("orderDetail.dialog.note")} value={note} onChange={setNote} />
      <VisibleCheck checked={visible} onChange={setVisible} label={t("orderDetail.dialog.visible")} />
      <ErrorLine code={error} t={t} />
    </Dialog>
  );
}
