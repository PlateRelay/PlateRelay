import { cardAlert, consoleStatus, runningJob } from "@platerelay/shared";
import type { components } from "@platerelay/shared/api";
import { ChevronLeft } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { ConsolePage } from "@/components/ConsolePage";
import { AttentionCard, CameraPanel, HistoryCard, InfoCard, NoteCard, type Printer, ProgressCard, StateCard, TrayPanel } from "@/components/printer/detail/sections";
import { StatusPill } from "@/components/printer/status";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { api, idempotencyKey } from "@/lib/api";
import { can, useSession } from "@/lib/session";
import { formatClock } from "@/lib/time";
import { useLoad } from "@/lib/useLoad";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { DESKTOP } from "@/shells/ApplicantShell";

/*
 * One printer for operators: camera, what it is printing, its history and details on the left; what needs
 * handling, its settings and filament on the right (one column on phones). The buttons in the title row
 * change with the printer's state.
 */

const REFRESH_MS = 5_000;
const P = { control: "printer:control", maintain: "printer:maintenance", manage: "printer:manage", store: "order:store", dispatch: "order:dispatch" };

type Dialogs = "maintenance" | "note" | null;

export function PrinterDetailPage() {
  const { t } = useTranslation();
  const { printerId = "" } = useParams();
  const desktop = useMedia(DESKTOP);
  const me = useSession();
  const [dialog, setDialog] = useState<Dialogs>(null);
  const [failed, setFailed] = useState(false);
  const printer = useLoad(
    async () => {
      const { data, response } = await api.GET("/printers/{printerId}", { params: { path: { printerId } } });
      if (response.status === 404) return null;
      if (!data) throw new Error(`HTTP ${response.status}`);
      return data;
    },
    [printerId],
    REFRESH_MS,
  );

  if (printer.data === null) {
    return (
      <ConsolePage>
        <p className="py-20 text-center text-sm text-muted-foreground">{t("printerDetail.notFound")}</p>
      </ConsolePage>
    );
  }
  if (!printer.data) {
    return <ConsolePage wide>{printer.failed && <p className="text-sm text-muted-foreground">{t("printerDetail.loadFailed")}</p>}</ConsolePage>;
  }
  const p = printer.data;

  /* Every write: one idempotency key per click, reload on success, a short message on failure. */
  const act = async (call: (key: { "Idempotency-Key": string }) => Promise<{ error?: unknown }>) => {
    setFailed(false);
    const { error } = await call({ "Idempotency-Key": idempotencyKey() }).catch((e: unknown) => ({ error: e }));
    if (error) setFailed(true);
    printer.reload();
    return !error;
  };
  const control = (category: components["schemas"]["ControlSpec"]["category"], args: Record<string, unknown> = {}) => {
    const spec = p.controls.find((c) => c.category === category && c.enabled);
    if (!spec) return;
    void act((header) => api.POST("/printers/{printerId}/control", { params: { path: { printerId }, header }, body: { action: spec.action, args } }));
  };

  const header = <Header printer={p} actions={<HeaderActions printer={p} me={me} onControl={control} onMaintenance={() => setDialog("maintenance")} onClearMaintenance={() => void act((h) => api.DELETE("/printers/{printerId}/maintenance", { params: { path: { printerId }, header: h } }))} />} />;
  const attention = <AttentionCard printer={p} actions={<AttentionActions printer={p} me={me} onControl={control} />} />;
  const left = (
    <>
      <div className="contents @[960px]:hidden">{attention}</div>
      <CameraPanel printer={p} />
      <ProgressCard printer={p} />
      <HistoryCard printerId={printerId} />
    </>
  );
  const right = (
    <>
      <div className="hidden @[960px]:contents">{attention}</div>
      <StateCard printer={p} onLight={can(me, P.control) ? (on) => control("light", { on }) : undefined} />
      <TrayPanel printer={p} />
    </>
  );
  const info = (
    <div className={cn("grid gap-5", desktop ? "grid-cols-2" : "grid-cols-1")}>
      <InfoCard printer={p} />
      <NoteCard printer={p} onEdit={can(me, P.manage) ? () => setDialog("note") : undefined} />
    </div>
  );

  return (
    <ConsolePage wide>
      {header}
      {failed && (
        <p role="alert" className="-mt-2 text-[13px] text-status-alert">
          {t("printerDetail.commandFailed")}
        </p>
      )}
      {desktop ? (
        <div className="@container">
        <div className="grid grid-cols-1 items-start gap-5 @[960px]:grid-cols-[minmax(0,1fr)_400px]">
          <div className="flex min-w-0 flex-col gap-5">
            {left}
            {info}
          </div>
          <div className="flex min-w-0 flex-col gap-5">{right}</div>
        </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {attention}
          <CameraPanel printer={p} />
          <ProgressCard printer={p} />
          <StateCard printer={p} onLight={can(me, P.control) ? (on) => control("light", { on }) : undefined} />
          <TrayPanel printer={p} />
          <HistoryCard printerId={printerId} />
          {info}
        </div>
      )}

      <MaintenanceDialog
        open={dialog === "maintenance"}
        printer={p}
        onClose={() => setDialog(null)}
        onSave={async (reason) => {
          if (await act((h) => api.PUT("/printers/{printerId}/maintenance", { params: { path: { printerId }, header: h }, body: { reason } }))) setDialog(null);
        }}
      />
      <NoteDialog
        open={dialog === "note"}
        printer={p}
        onClose={() => setDialog(null)}
        onSave={async (note) => {
          if (await act((h) => api.PATCH("/printers/{printerId}", { params: { path: { printerId }, header: h }, body: { version: p.version, note } }))) setDialog(null);
        }}
      />
    </ConsolePage>
  );
}

function Header({ printer, actions }: { printer: Printer; actions: ReactNode }) {
  const { t } = useTranslation();
  const desktop = useMedia(DESKTOP);
  const status = consoleStatus(printer);
  const offline = status === "OFFLINE";
  return (
    <header className={cn("flex items-center gap-3.5", desktop ? "h-11" : "flex-wrap")}>
      <Link to="/console/printers" aria-label={t("printerDetail.back")} className="grid size-10 flex-none place-items-center rounded-full bg-card">
        <ChevronLeft className="size-5" />
      </Link>
      <h1 className={cn("m-0 font-mono font-semibold tracking-[-0.5px]", desktop ? "text-[28px]/9" : "text-xl/8")}>{printer.name}</h1>
      {desktop && <span className="text-sm text-muted-foreground">{printer.modelName}</span>}
      <StatusPill status={status} variant="list" />
      {offline && printer.lastReportAt && <span className="text-[13px] text-muted-foreground">{t("printerDetail.lastOnline", { time: formatClock(printer.lastReportAt) })}</span>}
      {printer.maintenance && status !== "MAINTENANCE" && <StatusPill status="MAINTENANCE" variant="list" />}
      <span className="ml-auto flex items-center gap-2">{actions}</span>
    </header>
  );
}

type Me = ReturnType<typeof useSession>;
type ControlFn = (category: components["schemas"]["ControlSpec"]["category"], args?: Record<string, unknown>) => void;

/* The title row's buttons: printing → pause or resume and stop; bed to clear → store or confirm cleared; otherwise maintenance. */
function HeaderActions({ printer, me, onControl, onMaintenance, onClearMaintenance }: { printer: Printer; me: Me; onControl: ControlFn; onMaintenance: () => void; onClearMaintenance: () => void }) {
  const { t } = useTranslation();
  const job = runningJob(printer);
  const attention = (printer.reasons ?? []).some((r) => r !== "OFFLINE");
  const enabled = (c: string) => printer.controls.some((s) => s.category === c && s.enabled);
  const buttons: ReactNode[] = [];
  if (job && !attention) {
    if (can(me, P.control) && enabled("pause")) buttons.push(<Button key="pause" variant="quiet" onClick={() => onControl("pause")}>{t("printerDetail.actions.pause")}</Button>);
    if (can(me, P.control) && enabled("resume")) buttons.push(<Button key="resume" variant="quiet" onClick={() => onControl("resume")}>{t("printerDetail.actions.resume")}</Button>);
    if (can(me, "printer:stop")) buttons.push(<Button key="stop" variant="danger">{t("printerDetail.actions.stop")}</Button>);
  } else if (printer.state === "CLEARING_REQUIRED") {
    if (printer.job?.outcome === "FINISHED" && printer.job.orderId && can(me, P.store)) buttons.push(<Button key="store" variant="ink">{t("printerDetail.actions.store")}</Button>);
    else buttons.push(<Button key="cleared" variant="ink">{t("printerDetail.actions.cleared")}</Button>);
  }
  if (can(me, P.maintain) && !attention) {
    buttons.push(
      printer.maintenance ? (
        <Button key="m" variant="quiet" onClick={onClearMaintenance}>
          {t("printerDetail.actions.clearMaintenance")}
        </Button>
      ) : !job ? (
        <Button key="m" variant="quiet" onClick={onMaintenance}>
          {t("printerDetail.actions.setMaintenance")}
        </Button>
      ) : null,
    );
  }
  return <>{buttons}</>;
}

/* The buttons inside "needs attention": resume after a refill and stop for a paused job, handling the order when the result is unknown, clearing a failed send. */
function AttentionActions({ printer, me, onControl }: { printer: Printer; me: Me; onControl: ControlFn }) {
  const { t } = useTranslation();
  const alert = cardAlert(printer);
  const reasons = printer.reasons ?? [];
  const job = runningJob(printer);
  const buttons: ReactNode[] = [];
  if (job?.phase === "PAUSED" && !reasons.includes("OFFLINE")) {
    if (can(me, P.control) && printer.controls.some((c) => c.category === "resume" && c.enabled))
      buttons.push(
        <Button key="resume" variant="ink" onClick={() => onControl("resume")}>
          {alert?.kind === "runout" ? t("printerDetail.resumeAfterRefill") : t("printerDetail.actions.resume")}
        </Button>,
      );
    if (can(me, "printer:stop")) buttons.push(<Button key="stop">{t("printerDetail.stopPrint")}</Button>);
  }
  if (reasons.includes("JUDGE") && can(me, P.dispatch)) buttons.push(<Button key="judge" variant="ink">{t("printerDetail.handleOrder")}</Button>);
  if (reasons.includes("SEND_FAILED") && can(me, "printer:operate")) buttons.push(<Button key="release" variant="ink">{t("printerDetail.release")}</Button>);
  return buttons.length ? <>{buttons}</> : null;
}

function MaintenanceDialog({ open, printer, onClose, onSave }: { open: boolean; printer: Printer; onClose: () => void; onSave: (reason: string) => Promise<void> }) {
  const { t } = useTranslation();
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={t("printers.maintenanceTitle", { count: 1 })}
      description={printer.name}
      actions={
        <>
          <Button onClick={onClose}>{t("printerDetail.cancel")}</Button>
          <Button
            variant="ink"
            disabled={saving || !reason.trim()}
            onClick={() => {
              setSaving(true);
              void onSave(reason.trim()).finally(() => setSaving(false));
            }}
          >
            {t("printers.confirm")}
          </Button>
        </>
      }
    >
      <TextArea label={t("printers.maintenanceReason")} value={reason} onChange={setReason} placeholder={t("printers.maintenancePlaceholder")} />
    </Dialog>
  );
}

function NoteDialog({ open, printer, onClose, onSave }: { open: boolean; printer: Printer; onClose: () => void; onSave: (note: string | null) => Promise<void> }) {
  const { t } = useTranslation();
  const [note, setNote] = useState(printer.note ?? "");
  const [saving, setSaving] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) setNote(printer.note ?? "");
        else onClose();
      }}
      title={t("printerDetail.noteTitle")}
      description={printer.name}
      width={480}
      actions={
        <>
          <Button onClick={onClose}>{t("printerDetail.cancel")}</Button>
          <Button
            variant="ink"
            disabled={saving}
            onClick={() => {
              setSaving(true);
              void onSave(note.trim() || null).finally(() => setSaving(false));
            }}
          >
            {t("printerDetail.save")}
          </Button>
        </>
      }
    >
      <TextArea label={t("printerDetail.note")} value={note} onChange={setNote} placeholder={t("printerDetail.notePlaceholder")} rows={5} />
    </Dialog>
  );
}

export function TextArea({ label, value, onChange, placeholder, rows = 3 }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; rows?: number }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-sm font-semibold">{label}</span>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={2000}
        rows={rows}
        placeholder={placeholder}
        className="resize-none rounded-[12px] bg-card px-3.5 py-2.5 text-sm shadow-[inset_0_0_0_1px_var(--input)] outline-none placeholder:text-faint focus:shadow-[inset_0_0_0_2px_var(--foreground)]"
      />
    </label>
  );
}
