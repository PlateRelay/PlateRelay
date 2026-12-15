import type { components } from "@platerelay/shared/api";
import { ChevronDown, ImagePlus, X } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog } from "@/components/ui/dialog";
import { api, idempotencyKey } from "@/lib/api";
import { ok, useLoad } from "@/lib/useLoad";
import { cn } from "@/lib/utils";
import type { Printer } from "./sections";

/*
 * The detail page's dialogs. Each one sends its request with a fresh idempotency key, closes and reloads
 * the page on success, and keeps itself open with the refusal's code on failure.
 */

type Problem = { code?: string } | undefined;
const orderNo = (n: number) => `#${String(n).padStart(4, "0")}`;

/** Runs a request, tracking whether it is in flight and why it was refused. */
export function useSend(onDone: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = async (call: (header: { "Idempotency-Key": string }) => Promise<{ error?: unknown }>) => {
    setBusy(true);
    setError(null);
    const { error: problem } = await call({ "Idempotency-Key": idempotencyKey() }).catch((e: unknown) => ({ error: e }));
    setBusy(false);
    if (problem) setError((problem as Problem)?.code ?? "");
    else onDone();
  };
  return { busy, error, setError, send };
}

export function ErrorLine({ code }: { code: string | null }) {
  const { t } = useTranslation();
  if (code === null) return null;
  return (
    <p role="alert" className="m-0 -mt-2 text-[13px] text-status-alert">
      {code ? t("printerDialog.failed", { reason: code }) : t("printerDialog.failedGeneric")}
    </p>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex items-baseline justify-between">
        <span className="text-[13px]/[18px] font-semibold text-muted-foreground">{label}</span>
        {hint && <span className="text-[13px] text-muted-foreground">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

export function TextInput({ value, onChange, placeholder, rows = 3 }: { value: string; onChange: (v: string) => void; placeholder?: string; rows?: number }) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      maxLength={2000}
      rows={rows}
      placeholder={placeholder}
      className="resize-none rounded-[12px] bg-card px-3.5 py-2.5 text-sm shadow-[inset_0_0_0_1px_var(--input)] outline-none placeholder:text-faint focus:shadow-[inset_0_0_0_2px_var(--foreground)]"
    />
  );
}

export function CheckLine({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 text-sm">
      <Checkbox checked={checked} onChange={onChange} label={children} />
      <span>{children}</span>
    </label>
  );
}

type Job = NonNullable<Printer["job"]>;

/** Stop the print the operator is looking at; the reason is required and may be shown to the applicant. */
export function StopDialog({ printer, job, open, onClose, onDone }: { printer: Printer; job: Job; open: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const [reason, setReason] = useState("");
  const [visible, setVisible] = useState(true);
  const { busy, error, send } = useSend(onDone);
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      role="alertdialog"
      title={t("printerDialog.stopTitle")}
      description={[job.fileName, job.orderNumber != null ? orderNo(job.orderNumber) : null].filter(Boolean).join(" · ")}
      actions={
        <>
          <Button onClick={onClose}>{t("printerDialog.cancel")}</Button>
          <Button
            variant="danger"
            pending={busy}
            disabled={!reason.trim()}
            onClick={() =>
              void send((header) =>
                api.POST("/printers/{printerId}/stop", {
                  params: { path: { printerId: printer.id }, header },
                  body: { expectedState: printer.state, expectedJobId: job.jobId, expectedRunIdentity: job.runIdentity ?? null, reason: reason.trim(), reasonVisible: visible },
                }),
              )
            }
          >
            {t("printerDialog.stopConfirm")}
          </Button>
        </>
      }
    >
      <Field label={t("printerDialog.stopReason")}>
        <TextInput value={reason} onChange={setReason} placeholder={t("printerDialog.stopReasonPlaceholder")} rows={2} />
      </Field>
      {job.orderId && (
        <CheckLine checked={visible} onChange={setVisible}>
          {t("printerDialog.stopReasonVisible")}
        </CheckLine>
      )}
      <ErrorLine code={error} />
    </Dialog>
  );
}

/** The bed is clear and nothing needs storing: the printer becomes available. */
export function ClearedDialog({ printer, open, onClose, onDone }: { printer: Printer; open: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const { busy, error, send } = useSend(onDone);
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      role="alertdialog"
      title={t("printerDialog.clearedTitle")}
      description={printer.name}
      actions={
        <>
          <Button onClick={onClose}>{t("printerDialog.cancel")}</Button>
          <Button
            variant="ink"
            pending={busy}
            onClick={() =>
              void send((header) =>
                api.POST("/printers/{printerId}/clear-bed", { params: { path: { printerId: printer.id }, header }, body: { expectedState: "CLEARING_REQUIRED", expectedJobId: printer.job?.jobId ?? null } }),
              )
            }
          >
            {t("printerDialog.clearedConfirm")}
          </Button>
        </>
      }
    >
      <ErrorLine code={error} />
    </Dialog>
  );
}

function Select({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; options: string[]; label: string }) {
  return (
    <span className="relative flex h-10 min-w-0 items-center rounded-[10px] shadow-[inset_0_0_0_1px_var(--input)]">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn("size-full appearance-none rounded-[10px] bg-transparent pr-8 pl-3 font-mono text-sm font-medium outline-none", !value && "font-sans font-normal text-faint")}
      >
        <option value="">{label}</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 size-4 text-muted-foreground" />
    </span>
  );
}

/** Store the finished part: pick a free slot, add a photo, confirm the bed is clear. The printer becomes available. */
export function StoreDialog({ job, open, onClose, onDone }: { job: Job; open: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const slots = useLoad(() => (open ? ok(api.GET("/pickup/slots")) : Promise.resolve(undefined)), [open]);
  const full = useLoad(() => (open ? ok(api.GET("/jobs/{jobId}", { params: { path: { jobId: job.jobId } } })) : Promise.resolve(undefined)), [open, job.jobId]);
  const [zone, setZone] = useState("");
  const [row, setRow] = useState("");
  const [cell, setCell] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [cleared, setCleared] = useState(false);
  const { busy, error, send } = useSend(onDone);
  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const layout = slots.data?.zones.find((z) => z.zone === zone);
  const slot = zone && row && cell ? `${zone}-${row}-${cell}` : "";
  const taken = slots.data?.occupied.find((o) => o.slot === slot);
  const skipped = (full.data?.parts ?? []).filter((part) => full.data?.skippedParts?.includes(part.id));
  const range = (n: number | undefined) => Array.from({ length: n ?? 0 }, (_, i) => String(i + 1));

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={t("printerDialog.storeTitle")}
      description={[job.fileName, job.orderNumber != null ? orderNo(job.orderNumber) : null].filter(Boolean).join(" · ")}
      width={440}
      actions={
        <>
          <Button onClick={onClose}>{t("printerDialog.cancel")}</Button>
          <Button
            variant="ink"
            pending={busy}
            disabled={!slot || !!taken || !photo || !cleared || !job.orderId}
            onClick={() =>
              void send((header) =>
                api.POST("/orders/{orderId}/store", {
                  params: { path: { orderId: job.orderId! }, header },
                  body: { expectedStatus: "PRINTED", expectedJobId: job.jobId, slot, bedCleared: "true", photo: "" },
                  bodySerializer: () => {
                    const form = new FormData();
                    form.set("expectedStatus", "PRINTED");
                    form.set("expectedJobId", job.jobId);
                    form.set("slot", slot);
                    form.set("bedCleared", "true");
                    form.set("photo", photo!);
                    return form;
                  },
                }),
              )
            }
          >
            {t("printerDialog.storeConfirm")}
          </Button>
        </>
      }
    >
      <Field label={t("printerDialog.slot")}>
        <div className="grid grid-cols-3 gap-2">
          <Select
            label={t("printerDialog.zone")}
            value={zone}
            onChange={(v) => {
              setZone(v);
              setRow("");
              setCell("");
            }}
            options={slots.data?.zones.map((z) => z.zone) ?? []}
          />
          <Select label={t("printerDialog.row")} value={row} onChange={setRow} options={range(layout?.rows)} />
          <Select label={t("printerDialog.cell")} value={cell} onChange={setCell} options={range(layout?.cells)} />
        </div>
        {taken && <span className="-mt-1.5 text-[13px] text-status-alert">{t("printerDialog.occupied", { order: orderNo(taken.orderNumber) })}</span>}
      </Field>
      {skipped.length > 0 && (
        <Field label={t("printerDialog.skipped")}>
          <div className="flex flex-wrap gap-2">
            {skipped.map((part) => (
              <span key={part.id} className="inline-flex h-7 items-center rounded-full bg-muted px-3 text-[13px] text-foreground-2">
                {part.name}
              </span>
            ))}
          </div>
        </Field>
      )}
      <Field label={t("printerDialog.photo")}>
        {preview ? (
          <span className="relative block size-24">
            <img src={preview} alt="" className="size-24 rounded-[12px] object-cover shadow-[inset_0_0_0_1px_var(--input)]" />
            <button type="button" aria-label={t("printerDialog.removePhoto")} onClick={() => setPhoto(null)} className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground">
              <X className="size-3.5" />
            </button>
          </span>
        ) : (
          <label className="grid size-24 cursor-pointer place-items-center rounded-[12px] text-muted-foreground shadow-[inset_0_0_0_1px_var(--input)] hover:bg-muted/50">
            <ImagePlus className="size-6" aria-hidden />
            <span className="sr-only">{t("printerDialog.addPhoto")}</span>
            <input type="file" accept="image/jpeg,image/*" capture="environment" className="sr-only" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
          </label>
        )}
      </Field>
      <CheckLine checked={cleared} onChange={setCleared}>
        {t("printerDialog.bedCleared")}
      </CheckLine>
      <ErrorLine code={error} />
    </Dialog>
  );
}

function Choice({ checked, onSelect, title, hint }: { checked: boolean; onSelect: () => void; title: string; hint: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      className={cn("flex items-start gap-3 rounded-[12px] px-3.5 py-3 text-left", checked ? "shadow-[inset_0_0_0_2px_var(--foreground)]" : "shadow-[inset_0_0_0_1px_var(--input)]")}
    >
      <span className={cn("mt-0.5 grid size-[18px] flex-none place-items-center rounded-full", checked ? "bg-primary" : "shadow-[inset_0_0_0_1.5px_var(--input)]")}>
        {checked && <i className="size-2 rounded-full bg-primary-foreground" />}
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="text-sm font-semibold">{title}</span>
        <span className="text-[13px] text-muted-foreground">{hint}</span>
      </span>
    </button>
  );
}

/**
 * The result of a print is unknown: the operator says whether it printed (the order waits to be stored)
 * or queues it again. Only possible once the printer reports something else or idle, and when idle only
 * after someone checked on site.
 */
export function JudgeDialog({ job, open, onClose, onDone }: { job: Pick<Job, "orderId" | "orderNumber" | "fileName" | "owner">; open: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const order = useLoad(() => (open && job.orderId ? ok(api.GET("/orders/{orderId}", { params: { path: { orderId: job.orderId } } })) : Promise.resolve(undefined)), [open, job.orderId]);
  const [action, setAction] = useState<"CONFIRM_PRINTED" | "REQUEUE">("CONFIRM_PRINTED");
  const [note, setNote] = useState("");
  const [site, setSite] = useState(false);
  const { busy, error, send } = useSend(onDone);
  const unknown = order.data?.unknownOutcome;
  const status = order.data?.status;
  const ready = !!unknown?.resolvable && (status === "DISPATCHED" || status === "PRINTING") && (!unknown.needsSiteConfirmation || site);
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={t("printerDialog.judgeTitle")}
      description={[job.fileName, job.orderNumber != null ? orderNo(job.orderNumber) : null, job.owner?.name].filter(Boolean).join(" · ")}
      width={440}
      actions={
        <>
          <Button onClick={onClose}>{t("printerDialog.cancel")}</Button>
          <Button
            variant="ink"
            pending={busy}
            disabled={!ready}
            onClick={() =>
              void send((header) =>
                api.POST("/orders/{orderId}/resolve-unknown", {
                  params: { path: { orderId: job.orderId! }, header },
                  body: { expectedStatus: status as "DISPATCHED" | "PRINTING", expectedJobId: unknown!.jobId, action, siteConfirmed: site, note: note.trim() || null },
                }),
              )
            }
          >
            {t("printerDialog.confirm")}
          </Button>
        </>
      }
    >
      <Field label={t("printerDialog.how")}>
        <div role="radiogroup" className="flex flex-col gap-2">
          <Choice checked={action === "CONFIRM_PRINTED"} onSelect={() => setAction("CONFIRM_PRINTED")} title={t("printerDialog.confirmPrinted")} hint={t("printerDialog.confirmPrintedHint")} />
          <Choice checked={action === "REQUEUE"} onSelect={() => setAction("REQUEUE")} title={t("printerDialog.requeue")} hint={t("printerDialog.requeueHint")} />
        </div>
      </Field>
      <Field label={t("printerDialog.note")} hint={t("printerDialog.optional")}>
        <TextInput value={note} onChange={setNote} placeholder={t("printerDialog.notePlaceholder")} rows={2} />
      </Field>
      {unknown?.needsSiteConfirmation && (
        <CheckLine checked={site} onChange={setSite}>
          {t("printerDialog.siteConfirm")}
        </CheckLine>
      )}
      {unknown && !unknown.resolvable && unknown.blockedReason && <p className="m-0 text-[13px] text-status-wait">{t(`printerDialog.blocked.${unknown.blockedReason}`)}</p>}
      <ErrorLine code={error} />
    </Dialog>
  );
}

/** Clear a problem a person can clear (a file that was never sent); the printer then waits for its bed to be cleared. */
export function ReleaseDialog({ printer, open, onClose, onDone }: { printer: Printer; open: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const [reason, setReason] = useState("");
  const { busy, error, send } = useSend(onDone);
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      role="alertdialog"
      title={t("printerDialog.releaseTitle", { name: printer.name })}
      description={t("printerDialog.releaseHint")}
      actions={
        <>
          <Button onClick={onClose}>{t("printerDialog.cancel")}</Button>
          <Button
            variant="ink"
            pending={busy}
            disabled={!reason.trim()}
            onClick={() => void send((header) => api.POST("/printers/{printerId}/release", { params: { path: { printerId: printer.id }, header }, body: { expectedState: "ATTENTION", reason: reason.trim() } }))}
          >
            {t("printerDialog.releaseConfirm")}
          </Button>
        </>
      }
    >
      <Field label={t("printerDialog.reason")}>
        <TextInput value={reason} onChange={setReason} placeholder={t("printerDialog.releasePlaceholder")} rows={2} />
      </Field>
      <ErrorLine code={error} />
    </Dialog>
  );
}

/** Attach a print that has no order (uploaded or started on the printer) to a queued order for the same file. */
export function LinkDialog({ jobId, title, open, onClose, onDone }: { jobId: string; title: string; open: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const orders = useLoad(() => (open ? ok(api.GET("/orders", { params: { query: { status: "QUEUED", limit: 50 } } })) : Promise.resolve(undefined)), [open]);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [match, setMatch] = useState(false);
  const { busy, error, send } = useSend(onDone);
  /* Orders for the same file come first: those are almost always the one that was printed. */
  const items: components["schemas"]["OrderSummary"][] = [...(orders.data?.items ?? [])].sort((a, b) => Number(b.fileName === title) - Number(a.fileName === title));
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={t("printerDialog.linkTitle")}
      description={title}
      width={480}
      actions={
        <>
          <Button onClick={onClose}>{t("printerDialog.cancel")}</Button>
          <Button
            variant="ink"
            pending={busy}
            disabled={!orderId || !match}
            onClick={() =>
              void send((header) => api.POST("/jobs/{jobId}/link", { params: { path: { jobId }, header }, body: { orderId: orderId!, expectedOrderStatus: "QUEUED", confirmMatch: match } }))
            }
          >
            {t("printerDialog.link")}
          </Button>
        </>
      }
    >
      <Field label={t("printerDialog.order")}>
        {orders.data && items.length === 0 && <p className="m-0 text-sm text-muted-foreground">{t("printerDialog.noCandidates")}</p>}
        <div role="radiogroup" className="flex max-h-[280px] flex-col gap-2 overflow-y-auto">
          {items.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={orderId === o.id}
              onClick={() => setOrderId(o.id)}
              className={cn("flex items-center gap-3 rounded-[12px] px-3.5 py-3 text-left", orderId === o.id ? "shadow-[inset_0_0_0_2px_var(--foreground)]" : "shadow-[inset_0_0_0_1px_var(--input)]")}
            >
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-sm font-semibold">{o.fileName}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {[o.plate.modelName, `${Math.round(o.plate.printSeconds / 60)}m`, `${Math.round(o.plate.weightGrams)} g`].filter(Boolean).join(" · ")}
                </span>
                <span className="text-xs text-muted-foreground">
                  <span className="font-mono">{orderNo(o.number)}</span>
                  {` · ${o.owner.name}`}
                </span>
              </span>
              {o.queue && <span className="flex-none text-xs text-muted-foreground">{t("printerDialog.position", { n: o.queue.position })}</span>}
            </button>
          ))}
        </div>
      </Field>
      <CheckLine checked={match} onChange={setMatch}>
        {t("printerDialog.confirmMatch")}
      </CheckLine>
      <ErrorLine code={error} />
    </Dialog>
  );
}

const FANS = ["part", "aux", "chamber"] as const;

/** Fan speeds in percent, sent together. */
export function FanDialog({ printer, open, onClose, onApply }: { printer: Printer; open: boolean; onClose: () => void; onApply: (fans: Record<string, number>) => void }) {
  const { t } = useTranslation();
  const [values, setValues] = useState<Record<string, string>>({});
  const shown = FANS.filter((f) => printer.controlState.fans[f] != null);
  useEffect(() => {
    if (open) setValues(Object.fromEntries(shown.map((f) => [f, String(printer.controlState.fans[f])])));
    /* Refill only when it opens, not on every refresh. */
  }, [open]);
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={t("printerDialog.fanTitle")}
      description={printer.name}
      width={360}
      actions={
        <>
          <Button onClick={onClose}>{t("printerDialog.cancel")}</Button>
          <Button
            variant="ink"
            onClick={() => {
              onApply(Object.fromEntries(shown.map((f) => [f, Math.min(100, Math.max(0, Number(values[f] ?? printer.controlState.fans[f])))])));
              onClose();
            }}
          >
            {t("printerDialog.fanApply")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {shown.map((f) => (
          <label key={f} className="flex items-center gap-3 text-sm">
            <span className="w-16">{t(`printerDetail.fan.${f}`)}</span>
            <span className="ml-auto inline-flex h-10 w-28 items-center gap-1 rounded-[10px] px-3 shadow-[inset_0_0_0_1px_var(--input)] focus-within:shadow-[inset_0_0_0_2px_var(--foreground)]">
              <input
                inputMode="numeric"
                value={values[f] ?? ""}
                onChange={(e) => setValues({ ...values, [f]: e.target.value.replace(/\D/g, "").slice(0, 3) })}
                className="w-full bg-transparent text-base font-medium outline-none"
              />
              <span className="text-[13px] text-muted-foreground">{"%"}</span>
            </span>
          </label>
        ))}
      </div>
    </Dialog>
  );
}
