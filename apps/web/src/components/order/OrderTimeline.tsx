import { isRecordKind } from "@platerelay/shared";
import type { components } from "@platerelay/shared/api";
import { Eye, X } from "lucide-react";
import type { ReactNode } from "react";
import { TONE } from "@/components/printer/status";
import { type OrderKey, type OrderT, useOrderT } from "@/i18n/order";
import { formatClock, formatDayTime } from "@/lib/time";
import { cn } from "@/lib/utils";

/*
 * An order's way through its six steps, with everything recorded under the step it belongs to. Steps
 * done have a dark dot, the step the order is at takes the order's status colour, steps still ahead
 * are hollow and grey. The line is solid between steps done and dashed from the current one on. An
 * order that ended short of pickup (rejected, cancelled, ended after failing) gets a grey cross on its
 * last step and nothing after it.
 */

type Detail = components["schemas"]["OrderDetail"];
type OrderRecord = components["schemas"]["OrderRecord"];
type TimelineNode = components["schemas"]["TimelineNode"];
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
      return n.label;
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
              {/* The reason for rejecting the order is shown above the file, so its record does not repeat it. */}
              {items.map((r) => {
                const text = recordText(r, t);
                return (
                  <RecordLine key={r.id} when={when(r.at)} text={text} tail={recordTail(r, text, t)}>
                    {r.note && r.kind !== "order.rejected" && <Note author={r.actor?.name ?? null} text={r.note} visible={r.noteVisible} />}
                  </RecordLine>
                );
              })}
            </div>
          </li>
        );
      })}
    </ol>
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
