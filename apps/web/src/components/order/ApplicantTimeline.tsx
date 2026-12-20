import type { components } from "@platerelay/shared/api";
import { ChevronDown, Image } from "lucide-react";
import { useState } from "react";
import { useApplicantT } from "@/i18n/applicant";
import { useOrderT } from "@/i18n/order";
import { formatClock } from "@/lib/time";
import { cn } from "@/lib/utils";
import { nodeStateText } from "./OrderTimeline";

/*
 * The applicant's progress: the six steps an order goes through, one line each with its state and
 * time, the step it is at in colour, and below a step what the applicant should read (a reason, the
 * shelf) or look at (the print's end photo, the shelf photo).
 */

type Detail = components["schemas"]["OrderDetail"];
type OrderRecord = components["schemas"]["OrderRecord"];
type Node = components["schemas"]["TimelineNode"];

const STEPS: Node["node"][] = ["SUBMIT", "REVIEW", "QUEUE", "PRINT", "STORE", "PICKUP"];

const ACTIVE_TONE: Partial<Record<Detail["status"], string>> = { PRINTING: "text-status-busy", DISPATCHED: "text-status-busy", READY: "text-status-ok" };
const DOT_TONE: Partial<Record<Detail["status"], string>> = { PRINTING: "bg-status-busy-dot", DISPATCHED: "bg-status-busy-dot", READY: "bg-status-ok-dot" };

export function ApplicantTimeline({ order: o, records }: { order: Detail; records: OrderRecord[] }) {
  const { t } = useOrderT();
  const { t: ta } = useApplicantT();
  return (
    <ol className="m-0 flex list-none flex-col p-0">
      {STEPS.map((step, i) => {
        const { reached, active, problem, at, text, tone, note, photo } = stepView(o, step, records, t, ta);
        const last = i === STEPS.length - 1;
        return (
          <li key={step} className="relative flex gap-3 pb-4 last:pb-0">
            {!last && <i aria-hidden className={cn("absolute top-[18px] bottom-0 left-[4.5px] w-px", reached ? "bg-border-strong" : "border-l border-dashed border-border-strong bg-transparent")} />}
            <i
              aria-hidden
              className={cn(
                "relative mt-[6px] size-2.5 flex-none rounded-full",
                problem ? "bg-status-alert-dot" : active ? (DOT_TONE[o.status] ?? "bg-foreground") : reached ? "bg-foreground-2" : "bg-card shadow-[inset_0_0_0_1.5px_var(--faint)]",
              )}
            />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <p className={cn("m-0 flex items-baseline gap-2 text-sm/[22px]", !reached && "text-muted-foreground")}>
                <span className={cn(reached && "font-semibold")}>{t(`orderDetail.node.${step}`)}</span>
                {text && <span className={cn("min-w-0 flex-1", tone || "text-muted-foreground", (active || problem) && "font-medium")}>{text}</span>}
                {at && <span className="ml-auto flex-none text-xs text-muted-foreground tabular-nums">{formatClock(at)}</span>}
              </p>
              {note && <p className="m-0 rounded-[10px] bg-muted px-3 py-2 text-[13px]/5 whitespace-pre-wrap">{note}</p>}
              {photo && <PhotoToggle url={photo.url} label={photo.label} />}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

type OrderT = ReturnType<typeof useOrderT>["t"];
type ApplicantT = ReturnType<typeof useApplicantT>["t"];

/** What one step shows: its state words, time, colour, the note below it and a photo. */
function stepView(o: Detail, step: Node["node"], records: OrderRecord[], t: OrderT, ta: ApplicantT) {
  const job = o.printJobs?.[0];
  const n = o.nodes.find((x) => x.node === step);
  const state = n?.state ?? "NOT_REACHED";
  const reached = state !== "NOT_REACHED";
  const active = state === "ACTIVE";
  const problem = state === "PROBLEM";
  const at = [...records].reverse().find((r) => r.node === step)?.at ?? null;
  const slot = step === "STORE" && reached ? (o.storage?.slot ?? o.storageSlot ?? null) : null;
  let text: string | null = step === "REVIEW" ? (n?.label ?? null) : nodeStateText(o, n, t);
  if (step === "STORE" && o.status === "PRINTED") text = ta("orderView.waitingStore");
  else if (slot) text = ta("orderView.stored");
  if (step === "PRINT" && reached && job && text) text = `${job.printer.name} · ${text}`;
  const tone = problem ? "text-status-alert" : active ? (ACTIVE_TONE[o.status] ?? "") : "";
  const note = n?.note ?? (slot ? ta("orderView.slotNote", { slot }) : null);
  const photoUrl = step === "PRINT" && reached ? (job?.endPhoto?.url ?? null) : slot ? (o.storage?.photoUrl ?? null) : null;
  const photo = photoUrl ? { url: photoUrl, label: step === "PRINT" ? t("orderDetail.endPhoto") : t("orderDetail.shelfPhoto") } : null;
  return { reached, active, problem, at, text, tone, note, photo };
}

function PhotoToggle({ url, label }: { url: string; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="inline-flex h-8 w-fit items-center gap-1.5 rounded-full bg-muted px-3 text-[13px]">
        <Image className="size-4" aria-hidden />
        {label}
        <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && <img src={url} alt={label} className="w-full rounded-xl bg-muted object-cover" />}
    </div>
  );
}
