import type { components } from "@platerelay/shared/api";
import { Pencil } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ConsolePage } from "@/components/ConsolePage";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog } from "@/components/ui/dialog";
import { api, idempotencyKey } from "@/lib/api";
import { can, useSession } from "@/lib/session";
import { items, useLoad } from "@/lib/useLoad";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { DESKTOP } from "@/shells/ApplicantShell";
import { PrintersHeader } from "./PrintersPage";
import { LoadFailed, Skeleton } from "@/components/ui/states";

type Model = components["schemas"]["PrinterModel"];

/*
 * Each printer model with how many printers it has, their nozzle sizes, the plates this event uses
 * and a note. Editing picks the plates from those the model takes; applicants choose from them.
 */

const EDIT = "filament:catalog";
const COLUMNS = "grid-cols-[100px_80px_120px_minmax(0,1fr)_140px_48px]";
const MM = "mm";

export function PrinterModelsPage() {
  const { t } = useTranslation();
  const desktop = useMedia(DESKTOP);
  const me = useSession();
  const { data, failed, error, reload } = useLoad(() => items(api.GET("/printer-models")), []);
  const [editing, setEditing] = useState<Model | null>(null);
  const editable = can(me, EDIT);

  return (
    <ConsolePage wide>
      <PrintersHeader />
      {failed && !data && <LoadFailed title={t("printerModels.loadFailed")} error={error} onRetry={reload} className="rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)]" />}
      {!failed && !data && (
        <div aria-hidden="true" className="flex flex-col overflow-hidden rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)]">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex h-16 items-center gap-4 px-5 shadow-[0_-1px_0_var(--border)] first:shadow-none">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-3 w-12" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          ))}
        </div>
      )}
      {data && data.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">{t("printerModels.none")}</p>}
      {data && data.length > 0 && (desktop ? <Table rows={data} onEdit={editable ? setEditing : undefined} /> : <PhoneList rows={data} onEdit={editable ? setEditing : undefined} />)}
      <EditDialog
        model={editing}
        onClose={() => setEditing(null)}
        onDone={() => {
          setEditing(null);
          reload();
        }}
      />
    </ConsolePage>
  );
}

const nozzles = (m: Model) => (m.nozzleDiameters.length ? `${m.nozzleDiameters.join(" / ")} ${MM}` : "—");

/** The plate's name as the slicer writes it, translated when known. */
function usePlateName() {
  const { t, i18n } = useTranslation();
  return (bedType: string) => (i18n.exists(`bedType.${bedType}`) ? t(`bedType.${bedType}` as "bedType.Cool Plate") : bedType);
}

function Plates({ model }: { model: Model }) {
  const plate = usePlateName();
  return (
    <span className="flex flex-wrap gap-1.5">
      {model.bedTypes.map((b) => (
        <span key={b} className="inline-flex h-7 items-center rounded-full bg-muted px-3 text-[13px] text-foreground-2">
          {plate(b)}
        </span>
      ))}
    </span>
  );
}

function EditButton({ model, onEdit }: { model: Model; onEdit: (m: Model) => void }) {
  const { t } = useTranslation();
  return (
    <button type="button" aria-label={t("printerModels.edit", { name: model.name })} onClick={() => onEdit(model)} className="grid size-8 place-items-center rounded-full text-foreground-2 hover:bg-muted">
      <Pencil className="size-[18px]" aria-hidden />
    </button>
  );
}

function Table({ rows, onEdit }: { rows: Model[]; onEdit?: (m: Model) => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)]">
      <div className={cn("grid h-11 items-center gap-x-4 px-5 text-xs font-semibold text-muted-foreground", COLUMNS)}>
        <span>{t("printerModels.columns.model")}</span>
        <span>{t("printerModels.columns.printers")}</span>
        <span>{t("printerModels.columns.nozzle")}</span>
        <span>{t("printerModels.columns.plates")}</span>
        <span>{t("printerModels.columns.note")}</span>
        <span />
      </div>
      <ul className="m-0 list-none p-0">
        {rows.map((m) => (
          <li key={m.id} className={cn("grid min-h-[68px] items-center gap-x-4 px-5 py-3 shadow-[0_-1px_0_var(--border)]", COLUMNS)}>
            <span className="text-sm font-semibold">{m.name}</span>
            <span className="text-sm text-foreground-2">{t("printerModels.count", { count: m.printers })}</span>
            <span className="text-sm text-foreground-2">{nozzles(m)}</span>
            <Plates model={m} />
            <span className="text-[13px] text-muted-foreground">{m.note}</span>
            <span className="flex justify-end">{onEdit && <EditButton model={m} onEdit={onEdit} />}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PhoneList({ rows, onEdit }: { rows: Model[]; onEdit?: (m: Model) => void }) {
  const { t } = useTranslation();
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {rows.map((m) => (
        <li key={m.id} className="flex flex-col gap-2 rounded-2xl bg-card px-4 py-3.5 shadow-[inset_0_0_0_1px_var(--border)]">
          <span className="flex items-center gap-2">
            <span className="text-base/[22px] font-semibold">{m.name}</span>
            <span className="text-[13px] text-muted-foreground">{[t("printerModels.count", { count: m.printers }), nozzles(m)].join(" · ")}</span>
            <span className="ml-auto">{onEdit && <EditButton model={m} onEdit={onEdit} />}</span>
          </span>
          <Plates model={m} />
          {m.note && <span className="text-[13px] text-muted-foreground">{m.note}</span>}
        </li>
      ))}
    </ul>
  );
}

/** Ticks the plates this event has for the model, out of those its adapter says it takes, and the note. */
function EditDialog({ model, onClose, onDone }: { model: Model | null; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const plate = usePlateName();
  const [chosen, setChosen] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<"conflict" | "other" | null>(null);
  useEffect(() => {
    if (model) {
      setChosen(model.bedTypes);
      setNote(model.note ?? "");
      setFailed(null);
    }
    /* Refill only when it opens, not on every refresh. */
  }, [model?.id]);
  if (!model) return null;

  const save = async () => {
    setBusy(true);
    setFailed(null);
    const { error, response } = await api
      .PATCH("/printer-models/{modelId}", {
        params: { path: { modelId: model.id }, header: { "Idempotency-Key": idempotencyKey() } },
        body: { version: model.version, bedTypes: model.bedTypeOptions.filter((b) => chosen.includes(b)), note: note.trim() || null },
      })
      .catch(() => ({ error: true, response: null }));
    setBusy(false);
    if (!error) onDone();
    else setFailed(response?.status === 409 ? "conflict" : "other");
  };

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={model.name}
      width={480}
      actions={
        <>
          <Button onClick={onClose}>{t("printerModels.cancel")}</Button>
          <Button variant="ink" pending={busy} onClick={() => void save()}>
            {t("printerModels.save")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold">{t("printerModels.plates")}</span>
        <div className="flex flex-col">
          {model.bedTypeOptions.map((b) => {
            const on = chosen.includes(b);
            const toggle = () => setChosen(on ? chosen.filter((x) => x !== b) : [...chosen, b]);
            return (
              <div key={b} onClick={toggle} className="flex min-h-12 cursor-pointer items-center gap-3 text-sm shadow-[0_-1px_0_var(--border)]">
                <Checkbox checked={on} onChange={toggle} label={plate(b)} />
                {plate(b)}
              </div>
            );
          })}
        </div>
      </div>
      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold">{t("printerModels.note")}</span>
        <input
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t("printerModels.notePlaceholder")}
          className="h-11 rounded-[12px] bg-muted px-3.5 text-sm outline-none placeholder:text-faint focus:shadow-[inset_0_0_0_2px_var(--foreground)]"
        />
      </label>
      {failed && (
        <p role="alert" className="m-0 text-[13px] text-status-alert">
          {failed === "conflict" ? t("printerModels.conflict") : t("printerModels.failed")}
        </p>
      )}
    </Dialog>
  );
}
