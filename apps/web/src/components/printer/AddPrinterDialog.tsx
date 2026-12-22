import type { components } from "@platerelay/shared/api";
import { ArrowLeft, ChevronDown, ChevronRight, Plus, RotateCw, Server } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { api, idempotencyKey } from "@/lib/api";
import { items, useLoad } from "@/lib/useLoad";
import { cn } from "@/lib/utils";

type Daemon = components["schemas"]["Daemon"];
type Discovered = components["schemas"]["DiscoveredPrinter"];

/*
 * Adding a printer: pick the daemon, then a printer it hears on the network or enter one by hand,
 * then name it and give its access code. A printer whose old daemon was deleted is bound again,
 * keeping its records. The access code only passes through to the daemon.
 */

const FIELD = "h-10 w-full rounded-[10px] bg-muted px-3.5 text-sm outline-none placeholder:text-faint focus:shadow-[inset_0_0_0_2px_var(--foreground)]";
const MONO = "font-mono";
const ROW = "flex min-h-[60px] w-full items-center gap-3 py-2.5 pr-3 pl-4 text-left";
const DIVIDER = "shadow-[0_-1px_0_var(--border)]";

type Step = { kind: "pick" } | { kind: "found"; printer: Discovered } | { kind: "manual" };

export function AddPrinterDialog({ open, onClose, onAdded }: { open: boolean; onClose: () => void; onAdded: (printerId: string) => void }) {
  const { t } = useTranslation();
  const daemons = useLoad(() => (open ? items(api.GET("/daemons")) : Promise.resolve(undefined)), [open]);
  const [daemonId, setDaemonId] = useState("");
  const [step, setStep] = useState<Step>({ kind: "pick" });
  useEffect(() => {
    if (open) setStep({ kind: "pick" });
  }, [open]);
  useEffect(() => {
    const list = daemons.data ?? [];
    if (!list.some((d) => d.id === daemonId)) setDaemonId((list.find((d) => d.online) ?? list[0])?.id ?? "");
  }, [daemons.data]);
  const daemon = daemons.data?.find((d) => d.id === daemonId);

  const back = (
    <button type="button" aria-label={t("addPrinter.back")} onClick={() => setStep({ kind: "pick" })} className="-ml-2 grid size-9 place-items-center rounded-full hover:bg-muted">
      <ArrowLeft className="size-5" aria-hidden />
    </button>
  );

  if (open && step.kind !== "pick" && daemon) {
    const rebind = step.kind === "found" ? step.printer.rebind : null;
    return (
      <PrinterForm
        key={step.kind === "found" ? step.printer.serial : "manual"}
        daemon={daemon}
        found={step.kind === "found" ? step.printer : null}
        title={
          <span className="flex items-center gap-2">
            {back}
            {rebind ? t("addPrinter.rebindTitle") : t("addPrinter.title")}
          </span>
        }
        onClose={onClose}
        onAdded={onAdded}
      />
    );
  }

  const none = daemons.data?.length === 0;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={t("addPrinter.title")} width={600} actions={<Button onClick={onClose}>{t("addPrinter.cancel")}</Button>}>
      {daemons.failed && !daemons.data && <p className="m-0 text-sm text-muted-foreground">{t("overview.loadFailed")}</p>}
      {none && (
        <div className="flex flex-col items-center gap-4 pt-6 pb-2">
          <span className="grid size-14 place-items-center rounded-full bg-muted text-muted-foreground">
            <Server className="size-6" aria-hidden />
          </span>
          <span className="text-base font-semibold">{t("addPrinter.noDaemon")}</span>
          <span className="text-sm text-muted-foreground">{t("addPrinter.noDaemonHint")}</span>
          <Link to="/console/daemons" className="inline-flex h-10 items-center rounded-full bg-card px-[18px] text-sm font-semibold shadow-[inset_0_0_0_1px_var(--input)]">
            {t("addPrinter.addDaemon")}
          </Link>
        </div>
      )}
      {daemon && (
        <div className="flex flex-col gap-[18px]">
          <Labelled label={t("addPrinter.daemon")}>
            <span className="relative flex">
              <select value={daemonId} onChange={(e) => setDaemonId(e.target.value)} className={cn(FIELD, "appearance-none pr-9 font-semibold")}>
                {daemons.data!.map((d) => (
                  <option key={d.id} value={d.id}>
                    {`${d.name} · ${d.online ? t("addPrinter.online") : t("addPrinter.offline")}`}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-3 right-3 size-4 text-muted-foreground" aria-hidden />
            </span>
          </Labelled>
          <DiscoveredList daemon={daemon} onPick={(printer) => setStep({ kind: "found", printer })} />
          <button
            type="button"
            onClick={() => setStep({ kind: "manual" })}
            className="-ml-2.5 inline-flex h-9 items-center gap-1.5 self-start rounded-full px-2.5 text-sm font-semibold text-foreground-2 hover:bg-muted"
          >
            <Plus className="size-4" aria-hidden />
            {t("addPrinter.manual")}
          </button>
        </div>
      )}
    </Dialog>
  );
}

function Labelled({ label, aside, children }: { label: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span className="flex items-center justify-between text-sm font-semibold">
        {label}
        {aside}
      </span>
      {children}
    </div>
  );
}

/** What the daemon hears on the network; printers another daemon holds, already added, or of a model it does not support cannot be picked. */
function DiscoveredList({ daemon, onPick }: { daemon: Daemon; onPick: (p: Discovered) => void }) {
  const { t } = useTranslation();
  const { data, failed, reload } = useLoad(() => items(api.GET("/daemons/{daemonId}/discovered", { params: { path: { daemonId: daemon.id } } })), [daemon.id]);
  const rescan = (
    <button type="button" aria-label={t("addPrinter.rescan")} onClick={reload} className="grid size-7 place-items-center rounded-full text-foreground-2 hover:bg-muted">
      <RotateCw className="size-4" aria-hidden />
    </button>
  );
  return (
    <Labelled label={t("addPrinter.found")} aside={rescan}>
      {failed && !data ? (
        <p className="m-0 rounded-[12px] px-4 py-5 text-center text-sm text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)]">{daemon.online ? t("overview.loadFailed") : t("addPrinter.daemonOffline")}</p>
      ) : data?.length === 0 ? (
        <p className="m-0 rounded-[12px] px-4 py-5 text-center text-sm text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)]">{t("addPrinter.nothingFound")}</p>
      ) : (
        data && (
          <ul className="m-0 flex max-h-[340px] list-none flex-col overflow-y-auto rounded-[12px] p-0 shadow-[inset_0_0_0_1px_var(--border)]">
            {data.map((p, i) => {
              const name = p.claimedBy?.printerName ?? p.rebind?.name ?? p.name ?? p.serial;
              /* Why this printer cannot be picked, if it cannot. */
              const blocked = p.claimedBy
                ? p.claimedBy.daemonId === daemon.id
                  ? t("addPrinter.added")
                  : t("addPrinter.heldBy", { name: p.claimedBy.daemonName })
                : p.supported
                  ? null
                  : t("addPrinter.unsupported");
              const body = (
                <>
                  <span className={cn("flex min-w-0 flex-1 flex-col gap-0.5", blocked && "opacity-50")}>
                    <span className="flex items-center gap-2 text-sm/5 font-semibold">
                      <span className="truncate">{name}</span>
                      {(p.modelName ?? p.modelId) && <span className="font-normal text-muted-foreground">{p.modelName ?? p.modelId}</span>}
                    </span>
                    <span className="truncate font-mono text-xs/[18px] text-muted-foreground">{`${p.serial} · ${p.host}`}</span>
                  </span>
                  {blocked ? (
                    <span className="inline-flex h-[22px] flex-none items-center rounded-full bg-muted px-2 text-xs font-semibold text-muted-foreground">
                      {blocked}
                    </span>
                  ) : (
                    <span className="inline-flex flex-none items-center gap-0.5 text-muted-foreground">
                      {p.rebind && <span className="inline-flex h-[22px] items-center rounded-full bg-status-busy-surface px-2 text-xs font-semibold text-status-busy">{t("addPrinter.rebind")}</span>}
                      <ChevronRight className="size-5" aria-hidden />
                    </span>
                  )}
                </>
              );
              const row = cn(ROW, i > 0 && DIVIDER);
              return (
                <li key={p.serial}>
                  {blocked ? (
                    <div className={row}>{body}</div>
                  ) : (
                    <button type="button" onClick={() => onPick(p)} className={cn(row, "hover:bg-muted/50")}>
                      {body}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )
      )}
    </Labelled>
  );
}

/** Name and access code for a found printer (its details shown), or everything typed in for a manual one. */
function PrinterForm({ daemon, found, title, onClose, onAdded }: { daemon: Daemon; found: Discovered | null; title: ReactNode; onClose: () => void; onAdded: (printerId: string) => void }) {
  const { t } = useTranslation();
  const rebind = found?.rebind ?? null;
  const [host, setHost] = useState(found?.host ?? "");
  const [serial, setSerial] = useState(found?.serial ?? "");
  const [name, setName] = useState(rebind?.name ?? found?.name ?? "");
  const [code, setCode] = useState("");
  const [note, setNote] = useState(rebind?.note ?? "");
  const [brand, setBrand] = useState(found?.brand ?? daemon.adapters[0]?.brand ?? "");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const ready = !!(brand && host.trim() && serial.trim() && name.trim() && code.trim());

  const submit = async () => {
    setBusy(true);
    setFailed(null);
    const { data, error } = await api
      .POST("/printers", {
        params: { header: { "Idempotency-Key": idempotencyKey() } },
        body: { daemonId: daemon.id, brand, serial: serial.trim(), host: host.trim(), name: name.trim(), accessCode: code.trim(), note: note.trim() || null },
      })
      .catch(() => ({ data: undefined, error: {} as { code?: string } }));
    setBusy(false);
    if (data) onAdded(data.id);
    else setFailed((error as { code?: string } | undefined)?.code ?? "other");
  };

  const info = (label: string, value: string, mono = false) => (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-[13px]/[18px] text-muted-foreground">{label}</span>
      <span className={cn("truncate text-sm/5", mono && MONO)}>{value}</span>
    </div>
  );
  const input = (label: string, value: string, set: (v: string) => void, placeholder?: string, mono = false) => (
    <Labelled label={label}>
      <input value={value} onChange={(e) => set(e.target.value)} placeholder={placeholder} spellCheck={false} autoComplete="off" className={cn(FIELD, mono && "font-mono tracking-[1px] placeholder:font-sans placeholder:tracking-normal")} />
    </Labelled>
  );

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={title}
      width={600}
      actions={
        <>
          <Button onClick={onClose}>{t("addPrinter.cancel")}</Button>
          <Button variant="ink" pending={busy} disabled={!ready} onClick={() => void submit()}>
            {rebind ? t("addPrinter.rebindAction") : t("addPrinter.add")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-[18px]">
        {found ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-3.5">
            {info(t("addPrinter.model"), found.modelName ?? found.modelId ?? "—")}
            {info(t("addPrinter.serial"), found.serial, true)}
            {info(t("addPrinter.host"), found.host, true)}
            {rebind && info(t("addPrinter.oldDaemon"), t("addPrinter.deleted", { name: rebind.daemonName }))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            {input(t("addPrinter.host"), host, setHost, undefined, true)}
            {input(t("addPrinter.serial"), serial, setSerial, t("addPrinter.serialHint"), true)}
          </div>
        )}
        {!found && daemon.adapters.length > 1 && (
          <Labelled label={t("addPrinter.brand")}>
            <select value={brand} onChange={(e) => setBrand(e.target.value)} className={FIELD}>
              {daemon.adapters.map((a) => (
                <option key={a.brand} value={a.brand}>
                  {a.brand}
                </option>
              ))}
            </select>
          </Labelled>
        )}
        <div className="grid grid-cols-2 gap-4">
          {input(t("addPrinter.name"), name, setName, t("addPrinter.nameHint"))}
          {input(t("addPrinter.accessCode"), code, setCode, t("addPrinter.accessCodeHint"), true)}
        </div>
        {input(t("addPrinter.note"), note, setNote, t("addPrinter.optional"))}
        {!found && !brand && <p className="m-0 text-[13px] text-muted-foreground">{t("addPrinter.noAdapter")}</p>}
        {failed && (
          <p role="alert" className="m-0 text-[13px] text-status-alert">
            {failed === "PRINTER_UNREACHABLE" ? t("addPrinter.unreachable") : failed === "STATE_CONFLICT" ? t("addPrinter.taken") : failed === "MODEL_NOT_SUPPORTED" ? t("addPrinter.modelNotSupported") : t("addPrinter.failed")}
          </p>
        )}
      </div>
    </Dialog>
  );
}
