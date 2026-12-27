import type { components } from "@platerelay/shared/api";
import { useEffect, useState } from "react";
import { baseName, orderNo } from "@/components/order/OrderSections";
import { PartsPlate } from "@/components/order/PartsPlate";
import { nozzleText } from "@/components/printer/status";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog } from "@/components/ui/dialog";
import { FormAlert } from "@/components/ui/field";
import { useApplicantT } from "@/i18n/applicant";
import { api, idempotencyKey } from "@/lib/api";
import { loadPartIds, partShapes } from "@/lib/partsPlate";
import { attempt } from "@/lib/problem";
import { formatDuration } from "@/lib/time";
import { ok, useLoad } from "@/lib/useLoad";
import { cn } from "@/lib/utils";
import { FileCard } from "../submit/parts";
import { useSubmitFile } from "../submit/useSubmitFile";

/*
 * What an applicant can do to an order from its page: cancel it with a reason, replace its file
 * with a new version, or skip parts of the print under way. Each stays open with the refusal when
 * the panel says no.
 */

type Detail = components["schemas"]["OrderDetail"];
type Props = { order: Detail; open: boolean; sheet: boolean; onClose: () => void; onDone: () => void };

const KNOWN = [
  "ORDER_DISPATCHED",
  "ORDER_STARTED",
  "REVISION_LIMIT_REACHED",
  "MODEL_NOT_SUPPORTED",
  "FILE_EXPIRED",
  "STATE_CONFLICT",
  "VERSION_CONFLICT",
  "SKIP_ALL_PARTS",
  "PRINTER_UNREACHABLE",
  "PARTS_UNKNOWN",
  "NETWORK",
] as const;
export type ActionError = (typeof KNOWN)[number] | "OTHER";
export const actionError = (code: string): ActionError => ((KNOWN as readonly string[]).includes(code) ? (code as ActionError) : "OTHER");

function Actions({ back, children }: { back: () => void; children: React.ReactNode }) {
  const { t } = useApplicantT();
  return (
    <div className="grid w-full grid-cols-2 gap-3">
      <Button variant="soft" size="lg" className="h-11" onClick={back}>
        {t("orderView.cancelSheet.back")}
      </Button>
      {children}
    </div>
  );
}

const REASONS = ["wrongFile", "notNeeded", "changeModel", "other"] as const;

export function CancelSheet({ order: o, open, sheet, onClose, onDone }: Props) {
  const { t } = useApplicantT();
  const [reason, setReason] = useState<(typeof REASONS)[number] | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ActionError | null>(null);
  useEffect(() => {
    if (open) {
      setReason(null);
      setNote("");
      setError(null);
    }
  }, [open]);
  const text = [reason && t(`orderView.cancelSheet.reasons.${reason}`), note.trim()].filter(Boolean).join("：");
  const send = async () => {
    setBusy(true);
    const r = await attempt(api.POST("/orders/{orderId}/cancel", { params: { path: { orderId: o.id }, header: { "Idempotency-Key": idempotencyKey() } }, body: { expectedStatus: o.status, reason: text } }));
    setBusy(false);
    if (r.ok) onDone();
    else setError(actionError(r.failure.code));
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => !v && onClose()}
      sheet={sheet}
      title={t("orderView.cancelSheet.title")}
      description={`${baseName(o.fileName ?? "")} · ${orderNo(o.number)}`}
      actions={
        <Actions back={onClose}>
          <Button variant="ink" size="lg" className="h-11 bg-status-alert-dot text-white hover:bg-status-alert-dot/90" disabled={!text} pending={busy} onClick={() => void send()}>
            {t("orderView.cancelSheet.confirm")}
          </Button>
        </Actions>
      }
    >
      <div className="flex flex-col gap-3">
        <span className="text-sm font-semibold">{t("orderView.cancelSheet.reason")}</span>
        <div role="radiogroup" className="flex flex-wrap gap-2">
          {REASONS.map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={reason === r}
              onClick={() => setReason(r)}
              className={cn("h-9 rounded-full px-3.5 text-sm", reason === r ? "bg-primary font-semibold text-primary-foreground" : "bg-card shadow-[inset_0_0_0_1px_var(--input)]")}
            >
              {t(`orderView.cancelSheet.reasons.${r}`)}
            </button>
          ))}
        </div>
        <textarea
          rows={3}
          value={note}
          maxLength={2000}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t("orderView.cancelSheet.note")}
          className="min-h-[76px] w-full resize-y rounded-xl bg-card px-3.5 py-2.5 text-sm shadow-[inset_0_0_0_1px_var(--input)] outline-none placeholder:text-faint focus:shadow-[inset_0_0_0_1.5px_var(--foreground)]"
        />
        {error && <FormAlert>{t(`orderView.error.${error}`)}</FormAlert>}
      </div>
    </Dialog>
  );
}

export function ReviseSheet({ order: o, open, sheet, onClose, onDone }: Props) {
  const { t } = useApplicantT();
  const settings = useLoad(() => (open ? ok(api.GET("/settings/public")) : Promise.resolve(undefined)), [open]);
  const limit = settings.data?.uploadLimits.modelFileBytes ?? 200 * 1024 * 1024;
  const upload = useSubmitFile(limit);
  const [plate, setPlate] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ActionError | null>(null);
  useEffect(() => {
    if (!open) {
      upload.reset();
      setError(null);
    }
  }, [open]);
  const check = upload.state.kind === "ready" ? upload.state.check : null;
  const usable = check?.plates.filter((p) => p.submittable) ?? [];
  const chosen = usable.find((p) => p.index === plate) ?? usable[0] ?? null;
  const before = o.activeVersion.plate;
  const nextN = Math.max(...(o.versions ?? [o.activeVersion]).map((v) => v.n)) + 1;
  const rev = o.revisions;

  const send = async () => {
    if (!check || !chosen) return;
    setBusy(true);
    const r = await attempt(
      api.POST("/orders/{orderId}/versions", { params: { path: { orderId: o.id }, header: { "Idempotency-Key": idempotencyKey() } }, body: { expectedStatus: o.status, fileId: check.fileId, plate: chosen.index } }),
    );
    setBusy(false);
    if (r.ok) onDone();
    else setError(actionError(r.failure.code));
  };

  const delta = chosen ? Math.round((chosen.printSeconds - before.printSeconds) / 60) : 0;
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => !v && onClose()}
      sheet={sheet}
      width={480}
      title={t("orderView.reviseSheet.title")}
      description={t("orderView.reviseSheet.sub", { name: baseName(o.fileName ?? ""), no: orderNo(o.number), from: o.activeVersion.n, to: nextN })}
      actions={
        <Actions back={onClose}>
          <Button variant="ink" size="lg" className="h-11" disabled={!chosen} pending={busy} onClick={() => void send()}>
            {t("orderView.reviseSheet.submit")}
          </Button>
        </Actions>
      }
    >
      <div className="flex flex-col gap-4">
        <FileCard file={upload.state} limitBytes={limit} large={false} onPick={(f) => void upload.choose(f)} onCancel={upload.reset} />
        {check && usable.length > 1 && (
          <div role="radiogroup" aria-label={t("orderView.reviseSheet.plate")} className="flex flex-wrap gap-2">
            {usable.map((p) => (
              <button
                key={p.index}
                type="button"
                role="radio"
                aria-checked={chosen?.index === p.index}
                onClick={() => setPlate(p.index)}
                className={cn("h-9 rounded-full px-3.5 text-sm", chosen?.index === p.index ? "bg-primary font-semibold text-primary-foreground" : "bg-card shadow-[inset_0_0_0_1px_var(--input)]")}
              >
                {t("submit.plate", { n: p.index })}
              </button>
            ))}
          </div>
        )}
        {chosen && (
          <dl className="m-0 flex flex-col text-sm">
            <Row label={t("orderView.reviseSheet.model")}>{`${(chosen.modelName ?? chosen.modelId).replace(/^Bambu Lab /, "")} · ${nozzleText(chosen.nozzles)} mm`}</Row>
            <Row label={t("orderView.reviseSheet.duration")}>
              {`${formatDuration(before.printSeconds)} → `}
              <b>{formatDuration(chosen.printSeconds)}</b>
              {delta !== 0 && <span className="ml-1.5 text-xs text-muted-foreground">{t(delta > 0 ? "orderView.reviseSheet.longer" : "orderView.reviseSheet.shorter", { n: Math.abs(delta) })}</span>}
            </Row>
            <Row label={t("orderView.reviseSheet.grams")}>{`${Math.round(before.weightGrams)} g → ${Math.round(chosen.weightGrams)} g`}</Row>
            {rev && <Row label={t("orderView.reviseSheet.revisions")}>{t("orderView.reviseSheet.revisionsValue", { n: rev.used + 1, max: rev.max })}</Row>}
          </dl>
        )}
        {error && <FormAlert>{t(`orderView.error.${error}`)}</FormAlert>}
      </div>
    </Dialog>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-4 py-2.5 shadow-[0_-1px_0_var(--border)] first:shadow-none">
      <dt className="w-[72px] flex-none text-xs/5 text-muted-foreground">{label}</dt>
      <dd className="m-0 min-w-0">{children}</dd>
    </div>
  );
}

/** The plate's side on screen, in CSS pixels. */
const PLATE_PX = { sheet: 220, dialog: 400 };

/** The plate's parts and, where the slicer's pick image can be read, their outlines on it. */
async function loadParts(orderId: string) {
  const data = await ok(api.GET("/orders/{orderId}/parts", { params: { path: { orderId } } }));
  if (!data.pickUrl) return { ...data, plate: null };
  try {
    const image = await loadPartIds(data.pickUrl);
    const shapes = partShapes(image, data.parts.map((p) => p.id));
    return { ...data, plate: shapes.size > 0 ? { side: Math.max(image.width, image.height), shapes } : null };
  } catch {
    /* The list alone is enough to skip parts. */
    return { ...data, plate: null };
  }
}

export function SkipSheet({ order: o, open, sheet, onClose, onDone }: Props) {
  const { t } = useApplicantT();
  const parts = useLoad(() => (open ? loadParts(o.id) : Promise.resolve(undefined)), [open, o.id]);
  const [chosen, setChosen] = useState<number[]>([]);
  const [highlighted, setHighlighted] = useState<number | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ActionError | null>(null);
  useEffect(() => {
    if (open) {
      setChosen([]);
      setHighlighted(null);
      setConfirm(false);
      setError(null);
    }
  }, [open]);
  const job = o.printJobs?.find((j) => j.id === o.parts?.jobId);
  const list = parts.data?.parts ?? [];
  const skipped = new Set([...(parts.data?.skipped ?? []), ...(o.parts?.skipped ?? [])]);
  const left = list.filter((p) => !skipped.has(p.id));
  /* Someone else may skip a part while it is picked here. */
  const picked = chosen.filter((id) => !skipped.has(id));
  const supported = !!o.parts?.canSkip && list.length > 0;
  const all = supported && picked.length > 0 && picked.length === left.length;
  const names = list.filter((p) => picked.includes(p.id)).map((p) => p.name);
  const toggle = (id: number) => setChosen((x) => (x.includes(id) ? x.filter((other) => other !== id) : [...x, id]));
  const { layer, totalLayers } = job?.lastProgress ?? {};
  const printer = o.printer?.name ?? "";
  const plate = parts.data?.plate;

  const send = async () => {
    if (!o.parts || !job?.runIdentity) return;
    setBusy(true);
    const r = await attempt(
      api.POST("/jobs/{jobId}/skip-parts", { params: { path: { jobId: o.parts.jobId }, header: { "Idempotency-Key": idempotencyKey() } }, body: { expectedRunIdentity: job.runIdentity, partIds: picked } }),
    );
    setBusy(false);
    setConfirm(false);
    if (r.ok) onDone();
    else setError(actionError(r.failure.code));
  };

  const back = (
    <Button variant="soft" onClick={onClose}>
      {t("orderView.skipSheet.back")}
    </Button>
  );
  const skip = (
    <Button
      variant="ink"
      size={sheet ? "lg" : "md"}
      className={cn("bg-status-alert-dot text-white hover:bg-status-alert-dot/90", sheet && "h-11")}
      disabled={!supported || picked.length === 0 || all}
      onClick={() => setConfirm(true)}
    >
      {t("orderView.skipSheet.skip", { n: picked.length })}
    </Button>
  );

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(v) => !v && onClose()}
        sheet={sheet}
        width={800}
        title={t("orderView.skipSheet.title")}
        description={layer != null && totalLayers != null ? t("orderView.skipSheet.sub", { printer, layer, total: totalLayers }) : printer}
        actions={
          sheet ? (
            <Actions back={onClose}>{skip}</Actions>
          ) : (
            <>
              {back}
              {skip}
            </>
          )
        }
      >
        <div className="flex flex-col gap-4">
          <div className={cn("flex", sheet ? "flex-col gap-4" : "items-start gap-7")}>
            {plate ? (
              <div className={cn("flex-none", sheet && "self-center")}>
                <PartsPlate
                  parts={list.flatMap((p, i) => {
                    const shape = plate.shapes.get(p.id);
                    return shape ? [{ id: p.id, n: i + 1, shape }] : [];
                  })}
                  side={plate.side}
                  size={sheet ? PLATE_PX.sheet : PLATE_PX.dialog}
                  label={t("orderView.skipSheet.plate")}
                  picked={picked}
                  skipped={skipped}
                  highlighted={highlighted}
                  onHighlight={setHighlighted}
                  onToggle={supported ? toggle : undefined}
                  zoomButtons={!sheet && supported}
                />
              </div>
            ) : (
              parts.data?.topUrl && (
                <img
                  src={parts.data.topUrl}
                  alt=""
                  style={{ width: sheet ? PLATE_PX.sheet : PLATE_PX.dialog }}
                  className={cn("aspect-square flex-none rounded-xl bg-neutral-800 object-contain", sheet && "self-center")}
                />
              )
            )}
            {parts.data && !supported && <p className="m-0 min-w-0 flex-1 rounded-xl bg-muted px-3 py-3 text-sm">{t("orderView.skipSheet.unsupported")}</p>}
            {supported && (
              <div className={cn("flex min-w-0 flex-col", !sheet && "max-h-[400px] flex-1")}>
                <div className="flex items-baseline justify-between pb-1.5 text-sm">
                  <span className="font-semibold">{t("orderView.skipSheet.parts")}</span>
                  <span className="text-xs text-muted-foreground">{t("orderView.skipSheet.selected", { n: picked.length, total: left.length })}</span>
                </div>
                <ul className="-mx-2 my-0 flex min-h-0 list-none flex-col overflow-y-auto px-2 py-0">
                  {list.map((p, i) => {
                    const done = skipped.has(p.id);
                    return (
                      <li
                        key={p.id}
                        onClick={done ? undefined : () => toggle(p.id)}
                        onPointerEnter={(e) => e.pointerType === "mouse" && setHighlighted(p.id)}
                        onPointerLeave={(e) => e.pointerType === "mouse" && setHighlighted(null)}
                        className={cn(
                          "flex h-10 flex-none items-center gap-2.5 text-sm",
                          done ? "text-muted-foreground" : "cursor-pointer",
                          /* The highlighted row is a rounded block, with no lines touching it. */
                          highlighted === p.id ? "-mx-2 rounded-lg bg-muted px-2" : i > 0 && list[i - 1].id !== highlighted && "shadow-[inset_0_1px_0_var(--border)]",
                        )}
                      >
                        {done ? <span className="size-5 flex-none" /> : <Checkbox checked={picked.includes(p.id)} label={p.name} onChange={() => toggle(p.id)} />}
                        <span className="w-5 flex-none text-xs font-semibold text-muted-foreground tabular-nums">{i + 1}</span>
                        <span title={p.name} className="min-w-0 flex-1 truncate">
                          {p.name}
                        </span>
                        {done && <span className="flex-none text-xs">{t("orderView.skipSheet.skipped")}</span>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
          {all && <p className={cn("m-0 text-xs/5 text-muted-foreground", sheet ? "text-center" : "text-right")}>{t("orderView.skipSheet.keepOne")}</p>}
          {error && <FormAlert>{t(`orderView.error.${error}`)}</FormAlert>}
        </div>
      </Dialog>
      <Dialog
        open={confirm}
        onOpenChange={setConfirm}
        role="alertdialog"
        title={t("orderView.skipSheet.confirmTitle")}
        description={t("orderView.skipSheet.confirmBody", { names: names.join("、") })}
        actions={
          <Actions back={() => setConfirm(false)}>
            <Button variant="ink" size="lg" className="h-11 bg-status-alert-dot text-white hover:bg-status-alert-dot/90" pending={busy} onClick={() => void send()}>
              {t("orderView.skipSheet.confirm")}
            </Button>
          </Actions>
        }
      />
    </>
  );
}
