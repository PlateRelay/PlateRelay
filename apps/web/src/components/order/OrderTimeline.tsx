import { isRecordKind } from "@platerelay/shared";
import type { components } from "@platerelay/shared/api";
import { ChevronDown, Eye, X } from "lucide-react";
import { type ReactNode, useState } from "react";
import { TONE } from "@/components/printer/status";
import { Dialog } from "@/components/ui/dialog";
import { type OrderKey, type OrderT, useOrderT } from "@/i18n/order";
import { formatClock, formatDayTime } from "@/lib/time";
import { cn } from "@/lib/utils";

/*
 * An order's way through its six steps, with everything recorded under the step it belongs to. Steps
 * done have a dark dot, the step the order is at takes the order's status colour, steps still ahead
 * are hollow and grey. The line is solid between steps done and dashed from the current one on. An
 * order that ended short of pickup (rejected, cancelled, ended after failing) gets a grey cross on its
 * last step and nothing after it.
 *
 * Review lists each version once, with its state as a tag. A print that was tried more than once
 * splits into one part per try, named by printer and start time; only the latest is open. Each try's
 * end photo, and the shelf photo, sit under the record they belong to.
 */

type Detail = components["schemas"]["OrderDetail"];
type OrderRecord = components["schemas"]["OrderRecord"];
type TimelineNode = components["schemas"]["TimelineNode"];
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

/* A step in trouble is red whatever the order's status says (a print whose result is unknown is still "printing"). */
const stepTone = (n: TimelineNode, statusTone: Tone): Tone => (n.state === "PROBLEM" ? "alert" : statusTone);

/** Whether the order stopped for good before being picked up. */
export const orderEnded = (o: Pick<Detail, "status" | "reprintDeclined">) => o.status === "REJECTED" || o.status === "CANCELLED" || (o.status === "FAILED" && !!o.reprintDeclined);

/* "queue.moved_back" → "orderRecord.queue.movedBack". */
const recordKey = (kind: string) => `orderRecord.${kind.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())}` as OrderKey;

function recordText(r: OrderRecord, t: OrderT): string {
  if (!isRecordKind(r.kind)) return r.kind;
  const data = r.data as Record<string, unknown>;
  const partIds = Array.isArray(data.partIds) ? data.partIds : null;
  return t(recordKey(r.kind), { ...data, n: r.versionN ?? "", ...(partIds ? { count: partIds.length } : {}) }).trim();
}

/** Who or what the record is about, in grey after its text: the printer (unless the text names it already), the person, or the system. */
function recordTail(r: OrderRecord, text: string, t: OrderT): string {
  const printer = (r.data as Record<string, unknown>).printer;
  if (typeof printer === "string" && printer && !text.includes(printer)) return printer;
  return r.actor?.name ?? t("orderDetail.system");
}

/** The words beside a step's name. */
function nodeStateText(o: Detail, n: TimelineNode, t: OrderT): string | null {
  if (n.state === "NOT_REACHED") return null;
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

export function OrderTimeline({ order, records }: { order: Detail; records: OrderRecord[] }) {
  const { t } = useOrderT();
  const ended = orderEnded(order);
  /* An ended order stops at the last step it reached. */
  const lastReached = order.nodes.reduce((last, n, i) => (n.state !== "NOT_REACHED" ? i : last), 0);
  const nodes = ended ? order.nodes.slice(0, lastReached + 1) : order.nodes;
  const current = nodes.findIndex((n) => n.state === "ACTIVE" || n.state === "PROBLEM");
  /* From here on the line is dashed: the current step, or the first not reached. */
  const dashFrom = current >= 0 ? current : nodes.findIndex((n) => n.state === "NOT_REACHED");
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
      {nodes.map((n, i) => {
        const last = i === nodes.length - 1;
        const isEnd = ended && i === lastReached;
        const isCurrent = !isEnd && (n.state === "ACTIVE" || n.state === "PROBLEM");
        const reached = n.state !== "NOT_REACHED";
        const state = nodeStateText(order, n, t);
        const items = records.filter((r) => r.node === n.node);
        const dashed = dashFrom >= 0 && i >= dashFrom;
        const tone = stepTone(n, statusTone);
        return (
          <li key={n.node} className="relative flex gap-3.5 pb-5 last:pb-0">
            {!last && <i aria-hidden className={cn("absolute top-[19px] bottom-[-3px] left-[4px] w-0 border-l", dashed ? "border-dashed border-border-strong" : "border-border-strong")} />}
            <span aria-hidden className="relative grid h-5 w-[9px] flex-none place-items-center">
              {isEnd ? (
                <span className="grid size-[13px] place-items-center rounded-full bg-faint text-card">
                  <X className="size-[9px]" strokeWidth={3.5} />
                </span>
              ) : isCurrent ? (
                <i className={cn("size-[9px] rounded-full border", TONE[tone].dot)} />
              ) : reached ? (
                <i className="size-[9px] rounded-full bg-foreground" />
              ) : (
                <i className="size-[9px] rounded-full border-[1.5px] border-faint bg-card" />
              )}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <p className="m-0 flex items-baseline gap-2 text-sm/5">
                <span className={cn("font-semibold", !reached && "font-medium text-muted-foreground")}>{t(`orderDetail.node.${n.node}`)}</span>
                {state && <span className={cn("text-[13px]", isCurrent ? TEXT[tone] : "text-muted-foreground")}>{state}</span>}
              </p>
              {n.node === "REVIEW" ? (
                <ReviewBody order={order} records={items} when={when} />
              ) : n.node === "PRINT" ? (
                <PrintBody order={order} records={items} when={when} />
              ) : (
                items.map((r) => <Record key={r.id} record={r} when={when} photo={r.kind === "order.stored" && order.storage?.photoUrl ? { url: order.storage.photoUrl, label: t("orderDetail.shelfPhoto"), at: r.at } : null} />)
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

type When = (at: string) => string;
type PhotoRef = { url: string; label: string; at: string };

const REVIEW_KINDS = new Set(["order.approved", "order.rejected", "version.submitted", "version.rejected", "version.withdrawn", "version.restored"]);

/** One record: time, what happened, who or what; its note and photo under it. */
function Record({ record: r, when, photo }: { record: OrderRecord; when: When; photo?: PhotoRef | null }) {
  const { t } = useOrderT();
  const text = recordText(r, t);
  return (
    <RecordLine when={when(r.at)} text={text} tail={recordTail(r, text, t)}>
      {r.note && <Note author={r.actor?.name ?? null} text={r.note} visible={r.noteVisible} />}
      {photo && <PhotoThumb photo={photo} />}
    </RecordLine>
  );
}

/* One line per version, oldest first, with the notes made while reviewing it. Other records (notes added later) follow. */
function ReviewBody({ order: o, records, when }: { order: Detail; records: OrderRecord[]; when: When }) {
  const { t } = useOrderT();
  const versions = [...(o.versions ?? [o.activeVersion])].sort((a, b) => a.n - b.n);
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
          <Record key={r.id} record={r} when={when} />
        ))}
    </>
  );
}

/* Which try a record belongs to: the latest one begun by then. */
function attemptOf(r: OrderRecord, jobs: Job[]): Job | undefined {
  let found = jobs[0];
  for (const j of jobs) if (Date.parse(j.observedAt) <= Date.parse(r.at)) found = j;
  return found;
}

function endPhoto(job: Job | undefined, t: OrderT): PhotoRef | null {
  return job?.endPhoto ? { url: job.endPhoto.url, label: t("orderDetail.endPhoto"), at: job.endPhoto.capturedAt } : null;
}

/* The print step: one try reads as plain records; several split into parts, the latest open. */
function PrintBody({ order: o, records, when }: { order: Detail; records: OrderRecord[]; when: When }) {
  const { t } = useOrderT();
  const jobs = [...(o.printJobs ?? [])].sort((a, b) => a.observedAt.localeCompare(b.observedAt));
  if (jobs.length <= 1) {
    const photo = endPhoto(jobs[0], t);
    return (
      <>
        {records.map((r) => (
          <Record key={r.id} record={r} when={when} />
        ))}
        {photo && <PhotoThumb photo={photo} />}
      </>
    );
  }
  const byJob = new Map<string, OrderRecord[]>();
  for (const r of records) {
    const j = attemptOf(r, jobs);
    if (j) byJob.set(j.id, [...(byJob.get(j.id) ?? []), r]);
  }
  return (
    <div className="flex flex-col">
      {jobs.map((j, i) => (
        <Attempt key={j.id} order={o} job={j} records={byJob.get(j.id) ?? []} when={when} latest={i === jobs.length - 1} />
      ))}
    </div>
  );
}

function Attempt({ order: o, job, records, when, latest }: { order: Detail; job: Job; records: OrderRecord[]; when: When; latest: boolean }) {
  const { t } = useOrderT();
  const [open, setOpen] = useState(latest);
  const outcome = job.outcome ?? (o.unknownOutcome?.jobId === job.id ? "UNKNOWN" : "RUNNING");
  const photo = endPhoto(job, t);
  return (
    <div className="flex flex-col gap-1.5 border-t border-border py-2.5 first:border-t-0 first:pt-0 last:pb-0">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex items-center gap-2 text-left text-[13px]/5">
        <span className="font-mono font-semibold">{job.printer.name}</span>
        <span className="text-muted-foreground">{formatClock(job.startedAt ?? job.observedAt)}</span>
        <Tag tone={outcome === "FAILED" || outcome === "UNKNOWN" ? "alert" : outcome === "RUNNING" ? "busy" : undefined}>{t(`orderDetail.outcome.${outcome}`)}</Tag>
        <ChevronDown className={cn("ml-auto size-4 text-muted-foreground transition-transform", open && "rotate-180")} aria-label={open ? t("orderDetail.collapse") : t("orderDetail.expand")} />
      </button>
      {open && (
        <>
          {records.map((r) => (
            <Record key={r.id} record={r} when={when} />
          ))}
          {photo && <PhotoThumb photo={photo} />}
        </>
      )}
    </div>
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

function RecordLine({ when, text, tail, children }: { when: string; text: string; tail: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="m-0 flex gap-3 text-sm/5">
        <span className="flex-none text-muted-foreground tabular-nums">{when}</span>
        <span className="min-w-0 [overflow-wrap:anywhere]">
          {text}
          <span className="ml-1.5 text-muted-foreground">{tail}</span>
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
