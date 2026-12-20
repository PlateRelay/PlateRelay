import type { components } from "@platerelay/shared/api";
import { useTranslation } from "react-i18next";
import { TONE } from "@/components/printer/status";
import { cn } from "@/lib/utils";

type Status = components["schemas"]["OrderStatus"];

/* The console colours every state that needs someone; applicants only see their order moving (blue) or ready (green). */
const CONSOLE_TONE: Record<Status, keyof typeof TONE> = {
  PENDING_REVIEW: "wait",
  REJECTED: "idle",
  QUEUED: "idle",
  DISPATCHED: "busy",
  PRINTING: "busy",
  FAILED: "alert",
  PRINTED: "wait",
  READY: "ok",
  COMPLETED: "idle",
  CANCELLED: "idle",
  DISPOSED: "idle",
};
const APPLICANT_TONE: Partial<Record<Status, keyof typeof TONE>> = { DISPATCHED: "busy", PRINTING: "busy", READY: "ok" };

export function OrderStatusPill({ status, applicant = false, label: override }: { status: Status; applicant?: boolean; label?: string }) {
  const { t } = useTranslation();
  const tone = TONE[applicant ? (APPLICANT_TONE[status] ?? "idle") : CONSOLE_TONE[status]];
  /* Applicants see a print that waits for the shelf as finished: storing it is the operators' step. */
  const label = override ?? (applicant && status === "PRINTED" ? t("orders.applicantPrinted") : t(`orders.status.${status}`));
  return (
    <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap", tone.pill)}>
      <i className={cn("size-[7px] rounded-full border", tone.dot)} />
      {label}
    </span>
  );
}
