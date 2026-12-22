import { isRecordKind } from "@platerelay/shared";
import type { components } from "@platerelay/shared/api";
import { ChevronDown, Eye, X } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Link } from "react-router";
import { ErrorCode, errorData } from "@/components/order/PrinterError";
import { TONE } from "@/components/printer/status";
import { Dialog } from "@/components/ui/dialog";
import { type OrderKey, type OrderT, useOrderT } from "@/i18n/order";
import { printerPath } from "@/lib/paths";
import { formatClock, formatDayTime } from "@/lib/time";
import { cn } from "@/lib/utils";

/*
 * What happened to an order, as a line of steps that grows as things happen. Records are read in time
 * order and a new step starts each time the order moves on, so a print that failed and was tried again
 * reads 打印 → 排队 → 打印; the steps still ahead follow, hollow and grey. Steps done have a dark dot,
 * the step the order is at takes the order's status colour. The line is solid between steps done and
 * dashed from the current one on. An order that ended short of pickup (rejected, cancelled, ended after
 * failing) gets a grey cross on its last step and nothing after it.
 *
 * A step that came round again later is folded: it keeps the records that say how it ended, and any
 * notes, and the rest open on a click. A print step names its printer beside its name, so its records
 * don't repeat it. Review lists each version once, with its state as a tag. End and shelf photos sit
 * under the step they belong to.
 */

type Detail = components["schemas"]["OrderDetail"];
type OrderRecord = components["schemas"]["OrderRecord"];
type TimelineNode = components["schemas"]["TimelineNode"];
type ProcessNode = TimelineNode["node"];
type Version = components["schemas"]["OrderVersion"];
type Job = components["schemas"]["Job"];
type Status = Detail["status"];
type Tone = keyof typeof TONE;

/** How the order's current step is coloured, by order status. */
const CURRENT_TONE: Partial<Record<Status, Tone>> = {
  PENDING_REVIEW: "wait",
  QUEUED: "idle",
  DISPATCHED: "busy",
  PRINTING: "busy",
  FAILED: "alert",
  PRINTED: "wait",
  READY: "ok",
};
const TEXT: Record<Tone, string> = { busy: "text-status-busy", wait: "text-status-wait", ok: "text-status-ok", idle: "text-muted-foreground", alert: "text-status-alert" };

const STEPS: ProcessNode[] = ["SUBMIT", "REVIEW", "QUEUE", "PRINT", "STORE", "PICKUP"];

/* A step in trouble is red whatever the order's status says (a print whose result is unknown is still "printing"). */
const stepTone = (n: TimelineNode | undefined, statusTone: Tone): Tone => (n?.state === "PROBLEM" ? "alert" : statusTone);

/** Whether the order stopped for good before being picked up. */
export const orderEnded = (o: Pick<Detail, "status" | "reprintDeclined">) => o.status === "REJECTED" || o.status === "CANCELLED" || (o.status === "FAILED" && !!o.reprintDeclined);

/* "queue.moved_back" → "orderRecord.queue.movedBack". */
const recordKey = (kind: string) => `orderRecord.${kind.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())}` as OrderKey;

function recordText(r: OrderRecord, t: OrderT): string {
  if (!isRecordKind(r.kind)) return r.kind;
  const data = r.data as Record<string, unknown>;
  if (r.kind === "print.error") {
    const { message } = errorData(data);
    return message ? t("orderRecord.print.error", { message }) : t("orderRecord.print.errorBare");
  }
  const partIds = Array.isArray(data.partIds) ? data.partIds : null;
  return t(recordKey(r.kind), { ...data, n: r.versionN ?? "", ...(partIds ? { count: partIds.length } : {}) }).trim();
}

/** Who did it, in grey after the text. In a print step the printer is named on the step, so only a person is shown there. */
function recordTail(r: OrderRecord, t: OrderT): string | null {
  if (r.actor) return r.actor.name;
  return r.node === "PRINT" ? null : t("orderDetail.system");
}

/* The records that say how a step ended; a folded step keeps these and its notes. */
const KEY_KINDS = new Set([
  "dispatch.sent",
  "dispatch.send_failed",
  "dispatch.stopped_before_start",
  "order.reprinted",
  "print.error",
  "print.finished",
  "print.failed",
  "print.stopped",
  "print.stopped_on_device",
  "print.outcome_unknown",
  "print.resolved_printed",
  "print.resolved_requeued",
]);

type Step = { node: ProcessNode; records: OrderRecord[]; reached: boolean };

/** Cuts the records into steps, a new one each time the step changes, then adds the steps the order has not come back from yet and those still ahead. */
function buildSteps(order: Detail, records: OrderRecord[]): Step[] {
  const steps: Step[] = [];
  for (const r of [...records].sort((a, b) => a.at.localeCompare(b.at))) {
    const last = steps[steps.length - 1];
    if (last && last.node === r.node) last.records.push(r);
    else steps.push({ node: r.node, records: [r], reached: true });
  }
  const after = steps.length ? STEPS.indexOf(steps[steps.length - 1]!.node) : -1;
  for (const n of order.nodes) if (STEPS.indexOf(n.node) > after) steps.push({ node: n.node, records: [], reached: n.state !== "NOT_REACHED" });
  return steps;
}

/** The words beside the latest step of its kind. */
export function nodeStateText(o: Detail, n: TimelineNode | undefined, t: OrderT): string | null {
  if (!n || n.state === "NOT_REACHED") return null;
  switch (n.node) {
    case "SUBMIT":
      return t("orderDetail.nodeState.submitted");
    case "REVIEW":
      /* Each version's line carries its own state. */
      return null;
    case "QUEUE":
      if (n.state !== "ACTIVE" && n.state !== "PROBLEM") return t("orderDetail.nodeState.dispatched");
      if (o.status === "CANCELLED") return t("orderDetail.nodeState.cancelled");
      return o.queue ? t("orderDetail.nodeState.queued", { n: o.queue.position }) : null;
    case "PRINT":
      if (o.status === "CANCELLED") return t("orderDetail.nodeState.cancelled");
      if (o.status === "FAILED") return o.reprintDeclined ? t("orderDetail.nodeState.declined") : t("orderDetail.nodeState.failed");
      if (o.unknownOutcome) return t("orderDetail.nodeState.unknown");
      if (o.status === "DISPATCHED") return t("orderDetail.nodeState.preparing");
      if (o.status === "PRINTING") return t("orderDetail.nodeState.printing");
      return t("orderDetail.nodeState.finished");
    case "STORE":
      if (o.status === "PRINTED") return t("orderDetail.nodeState.waitingStore");
      return o.storage?.slot ?? o.storageSlot ?? null;
    case "PICKUP":
      if (o.status === "READY") return t("orderDetail.nodeState.ready");
      if (o.status === "COMPLETED") return t("orderDetail.nodeState.collected");
      if (o.status === "DISPOSED") return t("orderDetail.nodeState.disposed");
      return null;
  }
}

/* The print job a print step is about: the latest one sent before the step began. */
function jobOf(step: Step, jobs: Job[]): Job | undefined {
  const from = step.records[0]?.at;
  if (!from) return jobs[jobs.length - 1];
  let found: Job | undefined;
  for (const j of jobs) if (j.observedAt <= from) found = j;
  return found ?? jobs[0];
}

export function OrderTimeline({ order, records }: { order: Detail; records: OrderRecord[] }) {
  const { t } = useOrderT();
  const ended = orderEnded(order);
  const jobs = [...(order.printJobs ?? [])].sort((a, b) => a.observedAt.localeCompare(b.observedAt));
  const all = buildSteps(order, records);
  const lastReached = all.reduce((last, s, i) => (s.reached ? i : last), 0);
  /* An ended order stops at the last step it reached. */
  const steps = ended ? all.slice(0, lastReached + 1) : all;
  const nodeOf = (node: ProcessNode) => order.nodes.find((n) => n.node === node);
  const lastStep = steps[lastReached];
  const lastNode = lastStep && nodeOf(lastStep.node);
  const current = !ended && lastNode && (lastNode.state === "ACTIVE" || lastNode.state === "PROBLEM") ? lastReached : -1;
  /* From here on the line is dashed: the current step, or the first not reached. */
  const dashFrom = current >= 0 ? current : steps.findIndex((s) => !s.reached);
  const statusTone = CURRENT_TONE[order.status] ?? "idle";

  /* Records come oldest first; a date is shown only where the day changes. */
  let day = new Date(order.submittedAt).toDateString();
  const when = (at: string) => {
    const d = new Date(at).toDateString();
    const text = d === day ? formatClock(at) : formatDayTime(at);
    day = d;
    return text;
  };

  return (
    <ol className="m-0 flex list-none flex-col p-0">
      {steps.map((s, i) => {
        const last = i === steps.length - 1;
        const isEnd = ended && i === lastReached;
        const isCurrent = i === current;
        const superseded = steps.slice(i + 1).some((later) => later.node === s.node && later.reached);
        const node = nodeOf(s.node);
        const job = s.node === "PRINT" && s.reached ? jobOf(s, jobs) : undefined;
        const outcome = job?.outcome;
        const state = !s.reached ? null : superseded ? (s.node === "QUEUE" ? t("orderDetail.nodeState.dispatched") : s.node === "PRINT" ? (outcome ? t(`orderDetail.outcome.${outcome}`) : null) : nodeStateText(order, node, t)) : nodeStateText(order, node, t);
        const dashed = dashFrom >= 0 && i >= dashFrom;
        const tone = stepTone(node, statusTone);
        const photo: PhotoRef | null =
          s.node === "PRINT" && job?.endPhoto
            ? { url: job.endPhoto.url, label: t("orderDetail.endPhoto"), at: job.endPhoto.capturedAt }
            : s.node === "STORE" && order.storage?.photoUrl && s.records.some((r) => r.kind === "order.stored")
              ? { url: order.storage.photoUrl, label: t("orderDetail.shelfPhoto"), at: s.records.find((r) => r.kind === "order.stored")!.at }
              : null;
        return (
          <li key={`${s.node}-${i}`} className="relative flex gap-3.5 pb-5 last:pb-0">
            {!last && <i aria-hidden className={cn("absolute top-[19px] bottom-[-3px] left-[4px] w-0 border-l", dashed ? "border-dashed border-border-strong" : "border-border-strong")} />}
            <span aria-hidden className="relative grid h-5 w-[9px] flex-none place-items-center">
              {isEnd ? (
                <span className="grid size-[13px] place-items-center rounded-full bg-faint text-card">
                  <X className="size-[9px]" strokeWidth={3.5} />
                </span>
              ) : isCurrent ? (
                <i className={cn("size-[9px] rounded-full border", TONE[tone].dot)} />
              ) : s.reached ? (
                <i className="size-[9px] rounded-full bg-foreground" />
              ) : (
                <i className="size-[9px] rounded-full border-[1.5px] border-faint bg-card" />
              )}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <p className="m-0 flex flex-wrap items-baseline gap-x-2 text-sm/5">
                <span className={cn("font-semibold", !s.reached && "font-medium text-muted-foreground")}>{t(`orderDetail.node.${s.node}`)}</span>
                {job && (
                  <>
                    <Link to={printerPath(job.printer.id)} className="text-[13px] text-foreground-2 underline decoration-border-strong underline-offset-[3px] hover:decoration-current">
                      {job.printer.name}
                    </Link>
                    {state && <span className="text-[13px] text-muted-foreground">·</span>}
                  </>
                )}
                {state && <span className={cn("text-[13px]", isCurrent ? TEXT[tone] : "text-muted-foreground")}>{state}</span>}
              </p>
              {s.node === "REVIEW" ? (
                <ReviewBody order={order} records={s.records} when={when} latest={!superseded} />
              ) : (
                <StepBody records={s.records} photo={photo} folded={superseded} when={when} />
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/* A step's records; folded, only the ones that say how it ended and those with notes, the rest one click away. */
function StepBody({ records, photo, folded, when }: { records: OrderRecord[]; photo: PhotoRef | null; folded: boolean; when: When }) {
  const { t } = useOrderT();
  const [open, setOpen] = useState(false);
  let kept = records.filter((r) => KEY_KINDS.has(r.kind) || r.note);
  if (kept.length === 0) kept = records.slice(-1);
  const hidden = records.length - kept.length;
  const foldable = folded && (hidden > 0 || !!photo);
  const shown = foldable && !open ? kept : records;
  /* Times are worked out in order, so hidden records still pass through when() to keep the day changes right. */
  const lines = records.map((r) => ({ r, at: when(r.at) }));
  return (
    <>
      {lines
        .filter(({ r }) => shown.includes(r))
        .map(({ r, at }) => (
          <Record key={r.id} record={r} at={at} />
        ))}
      {photo && (!foldable || open) && <PhotoThumb photo={photo} />}
      {foldable && (
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="ml-[52px] inline-flex w-fit items-center gap-1 text-xs text-muted-foreground">
          {open ? t("orderDetail.collapse") : t("orderDetail.moreRecords", { count: hidden })}
          <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} aria-hidden />
        </button>
      )}
    </>
  );
}

type When = (at: string) => string;
type PhotoRef = { url: string; label: string; at: string };

const REVIEW_KINDS = new Set(["order.approved", "order.rejected", "version.submitted", "version.rejected", "version.withdrawn", "version.restored"]);

/** One record: time, what happened, who; a printer error carries its code and help link; the note under it. */
function Record({ record: r, at }: { record: OrderRecord; at: string }) {
  const { t } = useOrderT();
  const error = r.kind === "print.error" ? errorData(r.data) : null;
  return (
    <RecordLine when={at} text={recordText(r, t)} tail={recordTail(r, t)} extra={error && <ErrorCode code={error.code} helpUrl={error.helpUrl} className="ml-2" />}>
      {r.note && <Note author={r.actor?.name ?? null} text={r.note} visible={r.noteVisible} />}
    </RecordLine>
  );
}

/* One line per version this round of review was about, oldest first, with the notes made while reviewing it. Other records (notes added later) follow. */
function ReviewBody({ order: o, records, when, latest }: { order: Detail; records: OrderRecord[]; when: When; latest: boolean }) {
  const { t } = useOrderT();
  const all = o.versions ?? [o.activeVersion];
  const here = new Set(records.filter((r) => REVIEW_KINDS.has(r.kind)).map((r) => r.versionN));
  let versions = all.filter((v) => here.has(v.n));
  /* The order is waiting for its first review: nothing recorded yet, the version is still to be decided. */
  if (versions.length === 0 && latest) versions = [o.activeVersion];
  versions.sort((a, b) => a.n - b.n);
  /* The reason for rejecting the whole order is shown above the file, so it is not repeated here. */
  const shownAbove = (v: Version) => o.status === "REJECTED" && v.id === o.activeVersion.id;
  return (
    <>
      {versions.map((v) => {
        const notes = shownAbove(v) ? [] : records.filter((r) => REVIEW_KINDS.has(r.kind) && r.versionN === v.n && r.note);
        const decided = v.state !== "PENDING" && !!v.decidedAt;
        return (
          <div key={v.id} className="flex flex-col gap-2">
            <p className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm/5">
              <span className="flex-none text-muted-foreground tabular-nums">{when(decided ? v.decidedAt! : v.createdAt)}</span>
              <span>{t("orderDetail.version", { n: v.n })}</span>
              <Tag tone={v.state === "PENDING" ? "wait" : undefined}>{t(`orderDetail.versionState.${v.state}`)}</Tag>
              {v.restoredFromN != null && <Tag>{t("orderDetail.restoredFrom", { n: v.restoredFromN })}</Tag>}
              {decided && v.decidedBy && <span className="text-muted-foreground">{v.decidedBy.name}</span>}
            </p>
            {notes.map((r) => (
              <Note key={r.id} author={r.actor?.name ?? null} text={r.note!} visible={r.noteVisible} />
            ))}
            {notes.length === 0 && v.reason && !shownAbove(v) && <Note author={v.decidedBy?.name ?? null} text={v.reason} visible />}
          </div>
        );
      })}
      {records
        .filter((r) => !REVIEW_KINDS.has(r.kind))
        .map((r) => (
          <Record key={r.id} record={r} at={when(r.at)} />
        ))}
    </>
  );
}

function Tag({ tone, children }: { tone?: Tone; children: ReactNode }) {
  return <span className={cn("inline-flex h-5 items-center rounded-full px-2 text-xs font-medium whitespace-nowrap", tone ? TONE[tone].pill : "bg-muted text-muted-foreground")}>{children}</span>;
}

/* A small photo under its record; opens large. */
function PhotoThumb({ photo }: { photo: PhotoRef }) {
  const { t } = useOrderT();
  const [open, setOpen] = useState(false);
  const caption = `${photo.label} · ${formatClock(photo.at, true)}`;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="ml-[52px] flex w-fit flex-col gap-1 text-left">
        <img src={photo.url} alt={caption} className="aspect-video w-36 rounded-lg bg-neutral-800 object-cover" />
        <span className="text-xs text-muted-foreground">{caption}</span>
      </button>
      <Dialog open={open} onOpenChange={setOpen} title={caption} width={760} close={t("orderDetail.close")}>
        <img src={photo.url} alt={caption} className="aspect-video w-full rounded-[12px] bg-neutral-800 object-cover" />
      </Dialog>
    </>
  );
}

function RecordLine({ when, text, tail, extra, children }: { when: string; text: string; tail: string | null; extra?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="m-0 flex gap-3 text-sm/5">
        <span className="flex-none text-muted-foreground tabular-nums">{when}</span>
        <span className="min-w-0 [overflow-wrap:anywhere]">
          {text}
          {tail && <span className="ml-1.5 text-muted-foreground">{tail}</span>}
          {extra}
        </span>
      </p>
      {children}
    </div>
  );
}

function Note({ author, text, visible }: { author: string | null; text: string; visible: boolean }) {
  const { t } = useOrderT();
  return (
    <div className="ml-[52px] flex items-start gap-3 rounded-[10px] bg-muted px-2.5 py-2 text-[13px]/5">
      <p className="m-0 min-w-0 flex-1 [overflow-wrap:anywhere] whitespace-pre-wrap">
        {author && <span className="text-muted-foreground">{t("orderDetail.noteBy", { name: author })}</span>}
        {text}
      </p>
      {visible && (
        <span className="inline-flex h-5 flex-none items-center gap-1 rounded-full bg-card px-2 text-xs text-muted-foreground">
          <Eye className="size-3" aria-hidden />
          {t("orderDetail.visible")}
        </span>
      )}
    </div>
  );
}
