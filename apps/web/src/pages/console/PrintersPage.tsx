import { cardAlert, consoleStatus, runningJob } from "@platerelay/shared";
import type { components } from "@platerelay/shared/api";
import { ChevronRight, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useMatch, useNavigate, useSearchParams } from "react-router";
import { ConsolePage } from "@/components/ConsolePage";
import { AddPrinterDialog } from "@/components/printer/AddPrinterDialog";
import { PageHeader } from "@/components/PageHeader";
import { idleText, nozzleText, shortAlert, StatusPill } from "@/components/printer/status";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog } from "@/components/ui/dialog";
import { api, idempotencyKey } from "@/lib/api";
import { printerPath } from "@/lib/paths";
import { can, useSession } from "@/lib/session";
import { formatClock, useNow } from "@/lib/time";
import { ok, useLoad } from "@/lib/useLoad";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { DESKTOP } from "@/shells/ApplicantShell";

type Printer = components["schemas"]["PrinterDetail"];
type State = Printer["state"];

/*
 * Every printer as a table (cards on phones), filtered by state. Administrators can select printers
 * to set or end maintenance or delete them; a running job blocks only deleting.
 */

const REFRESH_MS = 10_000;
const MANAGE = "printer:manage";
const MAINTAIN = "printer:maintenance";
const STATES: State[] = ["AVAILABLE", "WORKING", "ATTENTION", "CLEARING_REQUIRED"];
/* Columns drop out as the table narrows: firmware and note first, then IP; the current order keeps a minimum width. */
const COLUMNS =
  "grid-cols-[20px_130px_200px_minmax(140px,1fr)_90px_20px] @[880px]:grid-cols-[20px_130px_200px_minmax(140px,1fr)_90px_128px_20px] @[1080px]:grid-cols-[20px_130px_200px_minmax(0,1.1fr)_90px_128px_96px_minmax(0,0.9fr)_20px]";
const IP_COLUMN = "hidden @[880px]:block";
const WIDE_COLUMN = "hidden @[1080px]:block";

export function PrintersPage() {
  const { t } = useTranslation();
  const desktop = useMedia(DESKTOP);
  const me = useSession();
  const [params, setParams] = useSearchParams();
  const filter = (params.get("state") as State | null) ?? null;
  const { data, failed, reload } = useLoad(() => ok(api.GET("/printers")), [], REFRESH_MS);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const selectable = can(me, MANAGE) || can(me, MAINTAIN);
  const adding = !!useMatch("/console/printers/add");
  const navigate = useNavigate();

  const counts = useMemo(() => Object.fromEntries(STATES.map((s) => [s, data?.filter((p) => p.state === s).length ?? 0])), [data]);
  const rows = data?.filter((p) => !filter || p.state === filter);
  const chosen = data?.filter((p) => selected.has(p.id)) ?? [];

  const setFilter = (state: State | null) => {
    const next = new URLSearchParams(params);
    if (state) next.set("state", state);
    else next.delete("state");
    setParams(next, { replace: true });
  };

  return (
    <ConsolePage wide>
      <PrintersHeader />
      {chosen.length > 0 ? (
        <SelectionBar
          printers={chosen}
          canManage={can(me, MANAGE)}
          canMaintain={can(me, MAINTAIN)}
          onDone={() => {
            setSelected(new Set());
            reload();
          }}
          onClear={() => setSelected(new Set())}
        />
      ) : (
        <nav aria-label={t("printers.statusFilter")} className="-mx-1 flex gap-1 overflow-x-auto">
          <FilterPill active={!filter} onClick={() => setFilter(null)} label={t("printers.filter.all")} />
          {STATES.map((s) => (
            <FilterPill key={s} active={filter === s} onClick={() => setFilter(s)} label={t(`printers.filter.${s}`)} count={counts[s]} />
          ))}
        </nav>
      )}
      {failed && !data && <p className="text-sm text-muted-foreground">{t("overview.loadFailed")}</p>}
      {rows &&
        (desktop ? (
          <Table rows={rows} selectable={selectable} selected={selected} onSelect={setSelected} />
        ) : (
          <PhoneList rows={rows} />
        ))}
      <AddPrinterDialog open={adding && can(me, MANAGE)} onClose={() => void navigate("/console/printers")} onAdded={(id) => void navigate(printerPath(id))} />
    </ConsolePage>
  );
}

/** The page title, the add button and the printers / models tabs, shared by both tabs. */
export function PrintersHeader() {
  const { t } = useTranslation();
  const desktop = useMedia(DESKTOP);
  const me = useSession();
  const models = !!useMatch("/console/printers/models");
  return (
    <>
      <PageHeader
        title={t("nav.printers")}
        compact={!desktop}
        actions={
          can(me, MANAGE) && (
            <Link to="/console/printers/add" className="inline-flex h-9 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">
              <Plus className="size-4" aria-hidden />
              {desktop && t("printers.add")}
            </Link>
          )
        }
      />
      <nav aria-label={t("printers.views")} className="flex gap-6 shadow-[inset_0_-1px_0_var(--border)]">
        <ViewTab to="/console/printers" active={!models} label={t("printers.tabPrinters")} />
        <ViewTab to="/console/printers/models" active={models} label={t("printers.tabModels")} />
      </nav>
    </>
  );
}

/* The printers tab stays current while the add dialog is open over it. */
function ViewTab({ to, active, label }: { to: string; active: boolean; label: string }) {
  return (
    <Link
      to={to}
      aria-current={active ? "page" : undefined}
      className={cn("inline-flex h-10 items-center px-0.5 text-sm font-semibold", active ? "text-foreground shadow-[inset_0_-2px_0_var(--primary)]" : "text-muted-foreground")}
    >
      {label}
    </Link>
  );
}

function FilterPill({ active, onClick, label, count }: { active: boolean; onClick: () => void; label: string; count?: number }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-[34px] flex-none items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold",
        active ? "bg-neutral-200 text-foreground dark:bg-neutral-700" : "text-foreground-2 hover:bg-muted/60",
      )}
    >
      {label}
      {count != null && <span className={cn("font-medium", active ? "text-foreground-2" : "text-muted-foreground")}>{count}</span>}
    </button>
  );
}

/* The status cell: the pill, plus why for problems and when it was last seen for offline printers. */
function StatusCell({ printer }: { printer: Printer }) {
  const { t } = useTranslation();
  const status = consoleStatus(printer);
  const alert = cardAlert(printer);
  const note = status === "OFFLINE" && printer.lastReportAt ? t("printers.lastOnline", { time: formatClock(printer.lastReportAt) }) : status === "ATTENTION" && alert ? shortAlert(alert, t) : null;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <StatusPill status={status} variant="list" />
      {note && <span className="truncate text-[13px] text-muted-foreground">{note}</span>}
    </span>
  );
}

const orderNo = (n: number) => `#${String(n).padStart(4, "0")}`;

/* Who and what the current job is: the order and its owner, or where an order-less job came from. */
function jobLine(printer: Printer, t: ReturnType<typeof useTranslation>["t"]): { file: string; who: string } | null {
  const job = printer.job;
  if (!job) return null;
  const who = job.orderNumber != null ? [orderNo(job.orderNumber), job.owner?.name].filter(Boolean).join(" · ") : job.source === "EXTERNAL" ? t("printers.external") : t("printers.uploaded");
  return { file: job.fileName ?? "", who };
}

function Table({ rows, selectable, selected, onSelect }: { rows: Printer[]; selectable: boolean; selected: Set<string>; onSelect: (s: Set<string>) => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const allOn = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const someOn = rows.some((r) => selected.has(r.id));
  const toggle = (id: string, on: boolean) => {
    const next = new Set(selected);
    if (on) next.add(id);
    else next.delete(id);
    onSelect(next);
  };
  const cell = "font-mono text-[13px] text-foreground-2";
  return (
    <div className="@container flex flex-col overflow-hidden rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)]">
      <div className={cn("grid h-11 items-center gap-x-4 px-5 text-xs font-semibold text-muted-foreground", COLUMNS)}>
        {selectable ? <Checkbox checked={allOn ? true : someOn ? "mixed" : false} onChange={(on) => onSelect(on ? new Set(rows.map((r) => r.id)) : new Set())} label={t("printers.selectAll")} /> : <span />}
        <span>{t("printers.columns.name")}</span>
        <span>{t("printers.columns.status")}</span>
        <span>{t("printers.columns.order")}</span>
        <span>{t("printers.columns.nozzle")}</span>
        <span className={IP_COLUMN}>{t("printers.columns.ip")}</span>
        <span className={WIDE_COLUMN}>{t("printers.columns.firmware")}</span>
        <span className={WIDE_COLUMN}>{t("printers.columns.note")}</span>
        <span />
      </div>
      {rows.length === 0 && <p className="px-5 py-10 text-center text-sm text-muted-foreground shadow-[0_-1px_0_var(--border)]">{t("printers.none")}</p>}
      <ul className="m-0 list-none p-0">
        {rows.map((p) => {
          const job = jobLine(p, t);
          const on = selected.has(p.id);
          return (
            <li
              key={p.id}
              onClick={() => void navigate(printerPath(p.id))}
              className={cn("grid min-h-16 cursor-pointer items-center gap-x-4 px-5 shadow-[0_-1px_0_var(--border)] hover:bg-muted/40", COLUMNS, on && "bg-muted hover:bg-muted")}
            >
              {selectable ? <Checkbox checked={on} onChange={(v) => toggle(p.id, v)} label={t("printers.select", { name: p.name })} /> : <span />}
              <span className="flex min-w-0 flex-col gap-0.5">
                <Link to={printerPath(p.id)} onClick={(e) => e.stopPropagation()} className="font-mono text-sm/5 font-semibold">
                  {p.name}
                </Link>
                <span className="truncate text-xs/4 text-muted-foreground">{p.modelName}</span>
              </span>
              <StatusCell printer={p} />
              {job ? (
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate text-sm/5 font-semibold">{job.file}</span>
                  <span className="truncate text-xs/4 text-muted-foreground">{job.who}</span>
                </span>
              ) : (
                <span className="text-sm text-muted-foreground">—</span>
              )}
              <span className="text-sm text-foreground-2">{nozzleText(p.nozzles)}</span>
              <span className={cn(cell, IP_COLUMN)}>{p.host}</span>
              <span className={cn(cell, WIDE_COLUMN)}>{p.firmware ?? "—"}</span>
              <span className={cn("truncate text-[13px] text-muted-foreground", WIDE_COLUMN)}>{p.note}</span>
              <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function PhoneList({ rows }: { rows: Printer[] }) {
  const { t } = useTranslation();
  const now = useNow();
  if (rows.length === 0) return <p className="py-10 text-center text-sm text-muted-foreground">{t("printers.none")}</p>;
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {rows.map((p) => {
        const status = consoleStatus(p);
        const job = jobLine(p, t);
        const alert = status === "ATTENTION" ? cardAlert(p) : null;
        const sub = [alert && shortAlert(alert, t), job?.who].filter(Boolean).join(" · ");
        return (
          <li key={p.id}>
            <Link to={printerPath(p.id)} className={cn("flex flex-col gap-1 rounded-2xl bg-card px-4 py-3.5 shadow-[inset_0_0_0_1px_var(--border)]", status === "OFFLINE" && "opacity-55")}>
              <span className="flex items-center gap-2">
                <span className="font-mono text-base/[22px] font-semibold">{p.name}</span>
                <span className="ml-auto">
                  <StatusPill status={status} variant="list" />
                </span>
              </span>
              {job ? (
                <>
                  <span className="truncate text-sm/5 font-medium">{job.file}</span>
                  <span className="truncate text-[13px]/[18px] text-muted-foreground">{sub}</span>
                </>
              ) : (
                <span className="truncate text-[13px]/[18px] text-muted-foreground">
                  {status === "OFFLINE" && p.lastReportAt
                    ? t("printers.lastOnline", { time: formatClock(p.lastReportAt) })
                    : status === "AVAILABLE"
                      ? idleText(p.stateSince, now, t)
                      : sub || nozzleText(p.nozzles)}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/*
 * Actions on the selected printers, one request per printer. Maintenance does not touch a running job,
 * so only deleting is greyed out while one prints; ending maintenance needs a selected printer in maintenance.
 */
function SelectionBar({
  printers,
  canManage,
  canMaintain,
  onDone,
  onClear,
}: {
  printers: Printer[];
  canManage: boolean;
  canMaintain: boolean;
  onDone: () => void;
  onClear: () => void;
}) {
  const { t } = useTranslation();
  const [dialog, setDialog] = useState<"maintenance" | "delete" | null>(null);
  const [reason, setReason] = useState("");
  const [busyWith, setBusyWith] = useState(false);
  const [failedNames, setFailedNames] = useState<string[]>([]);
  const busy = printers.some((p) => runningJob(p));
  const inMaintenance = printers.filter((p) => p.maintenance);
  const names = printers.map((p) => p.name).join("、");

  const run = async (targets: Printer[], call: (p: Printer) => Promise<{ error?: unknown }>) => {
    setBusyWith(true);
    const failed: string[] = [];
    for (const p of targets) {
      const { error } = await call(p).catch((e: unknown) => ({ error: e }));
      if (error) failed.push(p.name);
    }
    setBusyWith(false);
    setDialog(null);
    setFailedNames(failed);
    onDone();
  };

  const headers = () => ({ "Idempotency-Key": idempotencyKey() });
  const setMaintenance = () =>
    run(printers, (p) => api.PUT("/printers/{printerId}/maintenance", { params: { path: { printerId: p.id }, header: headers() }, body: { reason: reason.trim() } }));
  const clearMaintenance = () => run(inMaintenance, (p) => api.DELETE("/printers/{printerId}/maintenance", { params: { path: { printerId: p.id }, header: headers() } }));
  const remove = () => run(printers, (p) => api.DELETE("/printers/{printerId}", { params: { path: { printerId: p.id }, header: headers() }, body: { version: p.version } }));

  return (
    <>
      <div className="flex h-[34px] items-center gap-2">
        <span className="pr-2 pl-3.5 text-sm font-semibold">{t("printers.selected", { count: printers.length })}</span>
        {canMaintain && (
          <Button variant="quiet" disabled={busyWith} onClick={() => setDialog("maintenance")}>
            {t("printers.setMaintenance")}
          </Button>
        )}
        {canMaintain && (
          <Button variant="quiet" disabled={inMaintenance.length === 0 || busyWith} onClick={() => void clearMaintenance()}>
            {t("printers.clearMaintenance")}
          </Button>
        )}
        {canManage && (
          <Button variant="danger" disabled={busy || busyWith} title={busy ? t("printers.busyHint") : undefined} onClick={() => setDialog("delete")}>
            {t("printers.delete")}
          </Button>
        )}
        <Button variant="ghost" onClick={onClear}>
          {t("printers.clearSelection")}
        </Button>
        {failedNames.length > 0 && (
          <span role="alert" className="ml-2 truncate text-[13px] text-status-alert">
            {t("printers.partlyFailed", { names: failedNames.join("、") })}
          </span>
        )}
      </div>

      <Dialog
        open={dialog === "delete"}
        onOpenChange={(o) => !o && setDialog(null)}
        role="alertdialog"
        title={t("printers.deleteTitle", { count: printers.length })}
        description={names}
        actions={
          <>
            <Button onClick={() => setDialog(null)}>{t("printers.cancel")}</Button>
            <Button variant="danger" disabled={busyWith} onClick={() => void remove()}>
              {t("printers.delete")}
            </Button>
          </>
        }
      />

      <Dialog
        open={dialog === "maintenance"}
        onOpenChange={(o) => !o && setDialog(null)}
        title={t("printers.maintenanceTitle", { count: printers.length })}
        description={names}
        actions={
          <>
            <Button onClick={() => setDialog(null)}>{t("printers.cancel")}</Button>
            <Button variant="ink" disabled={busyWith || !reason.trim()} onClick={() => void setMaintenance()}>
              {t("printers.confirm")}
            </Button>
          </>
        }
      >
        <label className="flex flex-col gap-2">
          <span className="text-sm font-semibold">{t("printers.maintenanceReason")}</span>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={2000}
            rows={3}
            placeholder={t("printers.maintenancePlaceholder")}
            className="resize-none rounded-[12px] bg-card px-3.5 py-2.5 text-sm shadow-[inset_0_0_0_1px_var(--input)] outline-none placeholder:text-faint focus:shadow-[inset_0_0_0_2px_var(--foreground)]"
          />
        </label>
      </Dialog>
    </>
  );
}
