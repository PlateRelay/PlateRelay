import { cardAlert, consoleStatus, runningJob } from "@platerelay/shared";
import type { components } from "@platerelay/shared/api";
import { ChevronLeft } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { ConsolePage } from "@/components/ConsolePage";
import { AttentionCard, CameraPanel, HistoryCard, InfoCard, NoteCard, type Printer, ProgressCard, StateCard, TrayPanel } from "@/components/printer/detail/sections";
import { DryDialog, TrayDialog } from "@/components/printer/detail/filament";
import { ClearedDialog, FanDialog, JudgeDialog, LinkDialog, ReleaseDialog, StopDialog, StoreDialog } from "@/components/printer/detail/dialogs";
import { StatusPill } from "@/components/printer/status";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { api, idempotencyKey } from "@/lib/api";
import { printerIdFrom } from "@/lib/paths";
import { can, useSession } from "@/lib/session";
import { formatClock } from "@/lib/time";
import { useLoad } from "@/lib/useLoad";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { DESKTOP } from "@/shells/ApplicantShell";
import { LoadFailed, Skeleton } from "@/components/ui/states";

/*
 * One printer for operators: camera, what it is printing, its history and details on the left; what needs
 * handling, its settings and filament on the right (one column on phones). The buttons in the title row
 * change with the printer's state.
 */

const REFRESH_MS = 5_000;
/* Past this the camera would grow taller than the screen; wider windows keep the page centred. */
const DETAIL_WIDTH = "mx-auto w-full max-w-[1180px]";
const P = { control: "printer:control", maintain: "printer:maintenance", manage: "printer:manage", store: "order:store", dispatch: "order:dispatch", catalog: "filament:catalog" };

type Dialogs = "maintenance" | "note" | "stop" | "store" | "cleared" | "judge" | "release" | "link" | "fan" | "tray" | "dry" | null;

export function PrinterDetailPage() {
  const { t } = useTranslation();
  /* Empty when the address holds no printer ID; the page then shows not found. */
  const printerId = printerIdFrom(useParams().printerId ?? "") ?? "";
  const desktop = useMedia(DESKTOP);
  const me = useSession();
  const [dialog, setDialog] = useState<Dialogs>(null);
  const [linkTarget, setLinkTarget] = useState<{ jobId: string; title: string } | null>(null);
  const [tray, setTray] = useState<{ unit: number; slot: number } | null>(null);
  const [dryUnit, setDryUnit] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const printer = useLoad(
    async () => {
      if (!printerId) return null;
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
    return (
      <ConsolePage wide className={DETAIL_WIDTH}>
        {printer.failed ? (
          <LoadFailed title={t("printerDetail.loadFailed")} error={printer.error} onRetry={printer.reload} className="min-h-80 rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)]" />
        ) : (
          <div aria-hidden="true" className="flex flex-col gap-4">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-64 w-full rounded-2xl" />
            <Skeleton className="h-40 w-full rounded-2xl" />
          </div>
        )}
      </ConsolePage>
    );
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

  const done = () => {
    setDialog(null);
    printer.reload();
  };
  const canLink = can(me, P.dispatch);
  const openLink = (jobId: string, title: string) => {
    setLinkTarget({ jobId, title });
    setDialog("link");
  };
  const linkCurrent = canLink && p.job && !p.job.orderId ? () => openLink(p.job!.jobId, p.job!.fileName ?? "") : undefined;
  const linkPast = canLink ? (job: { id: string; fileName: string | null }) => openLink(job.id, job.fileName ?? "") : undefined;
  const stateCard = (
    <StateCard
      printer={p}
      onLight={can(me, P.control) ? (on) => control("light", { on }) : undefined}
      onEdit={can(me, P.control) ? (category) => category === "fan" && setDialog("fan") : undefined}
      onTemp={can(me, P.control) ? (heater, target) => control("temperature", { heater, target }) : undefined}
      onSpeed={can(me, P.control) ? (level) => control("speed", { level }) : undefined}
    />
  );
  const trayPanel = (
    <TrayPanel
      printer={p}
      onTray={can(me, P.catalog) ? (x) => {
        setTray({ unit: x.unit, slot: x.slot });
        setDialog("tray");
      } : undefined}
      onDry={can(me, P.control) ? (u) => {
        setDryUnit(u);
        setDialog("dry");
      } : undefined}
    />
  );
  const header = <Header printer={p} actions={<HeaderActions printer={p} me={me} onControl={control} onOpen={setDialog} onMaintenance={() => setDialog("maintenance")} onClearMaintenance={() => void act((h) => api.DELETE("/printers/{printerId}/maintenance", { params: { path: { printerId }, header: h } }))} />} />;
  const attention = <AttentionCard printer={p} actions={<AttentionActions printer={p} me={me} onControl={control} onOpen={setDialog} />} />;
  const left = (
    <>
      <div className="contents @[960px]:hidden">{attention}</div>
      <CameraPanel printer={p} />
      <ProgressCard printer={p} onLink={linkCurrent} />
      <HistoryCard printerId={printerId} onLink={linkPast} />
    </>
  );
  const right = (
    <>
      <div className="hidden @[960px]:contents">{attention}</div>
      {stateCard}
      {trayPanel}
    </>
  );
  const info = (
    <div className={cn("grid gap-5", desktop ? "grid-cols-2" : "grid-cols-1")}>
      <InfoCard printer={p} />
      <NoteCard printer={p} onEdit={can(me, P.manage) ? () => setDialog("note") : undefined} />
    </div>
  );

  return (
    <ConsolePage wide className={DETAIL_WIDTH}>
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
          <ProgressCard printer={p} onLink={linkCurrent} />
          {stateCard}
          {trayPanel}
          <HistoryCard printerId={printerId} onLink={linkPast} />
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
      {p.job && (
        <>
          <StopDialog printer={p} job={p.job} open={dialog === "stop"} onClose={() => setDialog(null)} onDone={done} />
          <StoreDialog job={p.job} open={dialog === "store"} onClose={() => setDialog(null)} onDone={done} />
          <JudgeDialog job={p.job} open={dialog === "judge"} onClose={() => setDialog(null)} onDone={done} />
        </>
      )}
      <ClearedDialog printer={p} open={dialog === "cleared"} onClose={() => setDialog(null)} onDone={done} />
      <ReleaseDialog printer={p} open={dialog === "release"} onClose={() => setDialog(null)} onDone={done} />
      {linkTarget && <LinkDialog jobId={linkTarget.jobId} title={linkTarget.title} open={dialog === "link"} onClose={() => setDialog(null)} onDone={done} />}
      <TrayDialog printer={p} tray={p.trays.find((x) => x.unit === tray?.unit && x.slot === tray?.slot) ?? null} open={dialog === "tray"} onClose={() => setDialog(null)} onDone={done} />
      <DryDialog printer={p} unit={p.amsUnits.find((u) => u.unit === dryUnit) ?? null} open={dialog === "dry"} onClose={() => setDialog(null)} onDone={done} />
      <FanDialog printer={p} open={dialog === "fan"} onClose={() => setDialog(null)} onApply={(fans) => control("fan", { fans })} />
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
function HeaderActions({
  printer,
  me,
  onControl,
  onOpen,
  onMaintenance,
  onClearMaintenance,
}: {
  printer: Printer;
  me: Me;
  onControl: ControlFn;
  onOpen: (d: Dialogs) => void;
  onMaintenance: () => void;
  onClearMaintenance: () => void;
}) {
  const { t } = useTranslation();
  const job = runningJob(printer);
  const attention = (printer.reasons ?? []).some((r) => r !== "OFFLINE");
  const enabled = (c: string) => printer.controls.some((s) => s.category === c && s.enabled);
  const buttons: ReactNode[] = [];
  if (job && !attention) {
    if (can(me, P.control) && enabled("pause")) buttons.push(<Button key="pause" variant="quiet" onClick={() => onControl("pause")}>{t("printerDetail.actions.pause")}</Button>);
    if (can(me, P.control) && enabled("resume")) buttons.push(<Button key="resume" variant="quiet" onClick={() => onControl("resume")}>{t("printerDetail.actions.resume")}</Button>);
    if (can(me, "printer:stop")) buttons.push(<Button key="stop" variant="danger" onClick={() => onOpen("stop")}>{t("printerDetail.actions.stop")}</Button>);
  } else if (printer.state === "CLEARING_REQUIRED") {
    if (printer.job?.outcome === "FINISHED" && printer.job.orderId && can(me, P.store)) buttons.push(<Button key="store" variant="ink" onClick={() => onOpen("store")}>{t("printerDetail.actions.store")}</Button>);
    else buttons.push(<Button key="cleared" variant="ink" onClick={() => onOpen("cleared")}>{t("printerDetail.actions.cleared")}</Button>);
  }
  /* Maintenance is a marker of its own: it can be set or ended in any state and leaves a running job alone. */
  if (can(me, P.maintain)) {
    buttons.push(
      printer.maintenance ? (
        <Button key="m" variant="quiet" onClick={onClearMaintenance}>
          {t("printerDetail.actions.clearMaintenance")}
        </Button>
      ) : (
        <Button key="m" variant="quiet" onClick={onMaintenance}>
          {t("printerDetail.actions.setMaintenance")}
        </Button>
      ),
    );
  }
  return <>{buttons}</>;
}

/* The buttons inside "needs attention": resume after a refill and stop for a paused job, handling the order when the result is unknown, clearing a failed send. */
function AttentionActions({ printer, me, onControl, onOpen }: { printer: Printer; me: Me; onControl: ControlFn; onOpen: (d: Dialogs) => void }) {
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
    if (can(me, "printer:stop")) buttons.push(<Button key="stop" onClick={() => onOpen("stop")}>{t("printerDetail.stopPrint")}</Button>);
  }
  if (reasons.includes("JUDGE") && can(me, P.dispatch)) buttons.push(<Button key="judge" variant="ink" onClick={() => onOpen("judge")}>{t("printerDetail.handleOrder")}</Button>);
  if (reasons.includes("SEND_FAILED") && can(me, "printer:operate")) buttons.push(<Button key="release" variant="ink" onClick={() => onOpen("release")}>{t("printerDetail.release")}</Button>);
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
            pending={saving}
            disabled={!reason.trim()}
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
  useEffect(() => {
    if (open) setNote(printer.note ?? "");
    /* Refill only when it opens, not on every refresh. */
  }, [open]);
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={t("printerDetail.noteTitle")}
      description={printer.name}
      width={480}
      actions={
        <>
          <Button onClick={onClose}>{t("printerDetail.cancel")}</Button>
          <Button
            variant="ink"
            pending={saving}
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
