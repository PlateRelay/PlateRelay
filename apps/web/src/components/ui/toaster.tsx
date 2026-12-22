import { ChevronDown, ChevronUp, CircleCheck, CircleX, Clock, LoaderCircle, X } from "lucide-react";
import { useState } from "react";
import { useBaseT } from "@/i18n/base";
import { dismiss, type Toast, useToasts } from "@/lib/toast";

const ICON = {
  pending: <LoaderCircle className="size-5 animate-spin text-muted-foreground" />,
  success: <CircleCheck className="size-5 text-status-ok-dot" />,
  failed: <CircleX className="size-5 text-status-alert-dot" />,
  timeout: <Clock className="size-5 text-status-wait-dot" />,
};

/** Where operation feedback appears: above the bottom bar on phones, bottom right on desktops. `details` shows 详情 (the console). */
export function Toaster({ details = false }: { details?: boolean }) {
  const toasts = useToasts();
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-[104px] z-[60] flex flex-col items-center gap-2.5 min-[840px]:inset-x-auto min-[840px]:right-6 min-[840px]:bottom-6 min-[840px]:items-end">
      {toasts.map((t) => (
        <ToastCard key={t.id} toast={t} details={details} />
      ))}
    </div>
  );
}

function ToastCard({ toast, details }: { toast: Toast; details: boolean }) {
  const { t } = useBaseT();
  const [open, setOpen] = useState(false);
  const rows = details ? toast.details : undefined;
  return (
    <div role={toast.tone === "failed" ? "alert" : "status"} className="pointer-events-auto flex w-full max-w-[380px] gap-2.5 rounded-xl bg-card px-4 py-3.5 shadow-[0_0_0_1px_var(--border),0_8px_24px_rgba(0,0,0,.12)]">
      <span className="flex-none">{ICON[toast.tone]}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-sm/5 font-semibold">{toast.title}</span>
        {toast.body && <span className="text-sm/5 text-foreground-2">{toast.body}</span>}
        {toast.code && <span className="font-mono text-xs text-muted-foreground">{toast.code}</span>}
        {rows && open && (
          <dl className="m-0 mt-1.5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 rounded-lg bg-muted px-3 py-2.5 text-xs">
            {rows.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted-foreground">{t(`toast.detail.${k}`)}</dt>
                <dd className="m-0 font-mono break-all">{v}</dd>
              </div>
            ))}
          </dl>
        )}
        {rows && (
          <button type="button" onClick={() => setOpen((o) => !o)} className="mt-0.5 flex items-center gap-0.5 self-start text-[13px] font-semibold">
            {open ? t("toast.collapse") : t("toast.details")}
            {open ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
          </button>
        )}
      </div>
      {toast.tone !== "pending" && (
        <button type="button" aria-label={t("toast.close")} onClick={() => dismiss(toast.id)} className="-mt-0.5 grid size-6 flex-none place-items-center rounded-full text-muted-foreground hover:text-foreground">
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}
