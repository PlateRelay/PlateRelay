import { checkMapping, consoleStatus, type MappingInput, worstResult } from "@platerelay/shared";
import type { components } from "@platerelay/shared/api";
import { Check, ChevronDown, LoaderCircle, RefreshCw } from "lucide-react";
import { Dialog as D, Popover } from "radix-ui";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { PrinterGlyph } from "@/components/icons/PrinterGlyph";
import { StatusPill } from "@/components/printer/status";
import { SliceThumb } from "@/components/SliceThumb";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { api, idempotencyKey } from "@/lib/api";
import { BAMBU_COMPAT, compatText } from "@/lib/bambuCompat";
import { colourWord } from "@/lib/colourWord";
import { formatDuration, minutesSince, useNow } from "@/lib/time";
import { items, ok, useLoad } from "@/lib/useLoad";
import { cn } from "@/lib/utils";
import { type DispatchStatus, dispatchStatus, extraFlushGrams } from "./dispatchStatus";
import { type CardState, MappingCard } from "./MappingCard";
import { trayLook } from "./Spool";
import { StatusStrips } from "./StatusStrips";
import { nozzleName, TrayPicker } from "./TrayPicker";
import { UploadSection, useUpload } from "./UploadSection";

/*
 * Sending a queued order to a printer. Pick the order (first in line by default) and a printer of its
 * model (the panel's suggestion by default; busy ones are listed but cannot be chosen, ones in
 * maintenance can after confirming), then check the proposed filament mapping: each sliced filament's
 * card opens a picker for its tray and, on machines with a hotend rack, its hotend. Problems are listed
 * under the cards: blocks must be fixed, warnings need a reason. The bed has to be confirmed by hand
 * because the printer does not report it. On phones the same runs as three steps in a bottom sheet.
 */

type Order = components["schemas"]["OrderSummary"];
type Printer = components["schemas"]["PrinterDetail"];
type Options = components["schemas"]["DispatchOptions"];
type Entry = components["schemas"]["MappingEntry"];
type Check = components["schemas"]["MappingCheck"];
type Plate = components["schemas"]["Plate"];
type PrintOptions = components["schemas"]["PrintOptions"];
type PrintOption = components["schemas"]["PrintOption"];
type OptionChoices = Options["printOptions"];
type TFn = ReturnType<typeof useTranslation>["t"];
type Source = "order" | "file";
type Job = { plate: Plate; colourPref: Order["colourPref"]; key: string; query: { orderId: string } | { fileId: string; plate: number }; name: string };

const SOURCES: Source[] = ["order", "file"];

const LABEL = "m-0 text-[13px]/[18px] font-semibold text-muted-foreground";
const CHIP = "inline-flex h-[22px] items-center rounded-full bg-muted px-2 text-xs/[22px] font-semibold whitespace-nowrap";
const FIELD = "flex w-full items-center gap-3.5 rounded-[12px] text-left shadow-[inset_0_0_0_1px_var(--border)] data-[state=open]:shadow-[inset_0_0_0_1.5px_var(--foreground)]";
const SOFT = "bg-muted shadow-none hover:bg-muted/70";
const MENU = "z-[60] w-[var(--radix-popover-trigger-width)] overflow-hidden rounded-[16px] bg-card p-1.5 shadow-[0_12px_32px_rgba(0,0,0,.16),0_0_0_1px_var(--border)]";

const orderNo = (n: number) => `#${String(n).padStart(4, "0")}`;

/** "H2C · 1h 50m · 42 g": the model without its brand. */
const plateLine = (p: Plate) => [p.modelName?.replace(/^Bambu Lab /, "") ?? p.modelId, formatDuration(p.printSeconds), `${Math.round(p.weightGrams)} g`].join(" · ");

/* Busy printers say when they free up; idle ones how long they have waited. */
function printerLine(p: Printer, now: number, t: TFn): string {
  const nozzle = `${[...new Set(p.nozzles.map((n) => n.diameterMm))].join(" / ") || "—"} mm`;
  if (p.job?.remainingSeconds && p.state === "WORKING") return `${nozzle} · ${t("dispatch.freeIn", { time: formatDuration(p.job.remainingSeconds) })}`;
  const minutes = minutesSince(p.stateSince, now);
  const since = minutes >= 120 ? t("dispatch.hours", { n: Math.floor(minutes / 60) }) : t("dispatch.minutes", { n: minutes });
  if (p.state === "CLEARING_REQUIRED") return `${nozzle} · ${t("dispatch.finishedAgo", { time: since })}`;
  return `${nozzle} · ${t("dispatch.idleFor", { time: since })}`;
}

const selectable = (p: Printer) => p.state === "AVAILABLE";

/** How often to ask again while the printer is busy with its rack or its hotend plan. */
const POLL_MS = 1500;
const OPTION_KEYS = ["bedLeveling", "flowCalibration", "nozzleOffsetCalibration"] as const;

/* Each supported option starts at the settings' default; without "auto" on this printer, a default of auto means on. */
function defaultPrintOptions(choices: OptionChoices): PrintOptions {
  const values: PrintOptions = {};
  for (const k of OPTION_KEYS) {
    const c = choices[k];
    if (c) values[k] = c.choices.includes(c.default) ? c.default : c.default === "AUTO" && c.choices.includes("ON") ? "ON" : c.choices[0];
  }
  return values;
}

/** Only what the printer supports goes with the print. */
const supportedOptions = (choices: OptionChoices, values: PrintOptions): PrintOptions => Object.fromEntries(OPTION_KEYS.filter((k) => choices[k] && values[k]).map((k) => [k, values[k]]));

/** `orderId` opens it on that queued order instead of the first in line. */
export function PrintDialog({ open, onClose, onSent, phone, orderId: preselected }: { open: boolean; onClose: () => void; onSent: () => void; phone: boolean; orderId?: string }) {
  const { t } = useTranslation();
  const now = useNow();
  const queued = useLoad(() => (open ? ok(api.GET("/orders", { params: { query: { status: "QUEUED", limit: 200 } } })) : Promise.resolve(undefined)), [open]);
  const printers = useLoad(() => (open ? items(api.GET("/printers")) : Promise.resolve(undefined)), [open]);
  const suggested = useLoad(() => (open ? items(api.GET("/queue/suggestions")) : Promise.resolve(undefined)), [open]);
  const orders = useMemo(() => [...(queued.data?.items ?? [])].sort((a, b) => (a.queue?.position ?? 0) - (b.queue?.position ?? 0)), [queued.data]);

  const [source, setSource] = useState<Source>("order");
  const upload = useUpload(open);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [printerId, setPrinterId] = useState<string | null>(null);
  const order = orders.find((o) => o.id === orderId) ?? orders[0];

  /* What gets printed: the order's plate, or the chosen plate of an upload (held to "similar" colours). */
  const job: Job | null =
    source === "file"
      ? upload.plate && upload.state.kind === "ready"
        ? { plate: upload.plate, colourPref: "SIMILAR", key: `${upload.state.check.fileId}:${upload.plate.index}`, query: { fileId: upload.state.check.fileId, plate: upload.plate.index }, name: upload.state.check.fileName }
        : null
      : order
        ? { plate: order.plate, colourPref: order.colourPref, key: order.id, query: { orderId: order.id }, name: order.fileName ?? "" }
        : null;
  const suggestion = (p: Printer) => source === "order" && !!suggested.data?.some((s) => s.printerId === p.id && s.orderId === order?.id);
  const fits = useMemo(() => {
    const rank = (p: Printer) => (suggestion(p) ? 0 : selectable(p) && !p.maintenance ? 1 : selectable(p) ? 2 : 3);
    return (printers.data ?? []).filter((p) => p.modelId === job?.plate.modelId).sort((a, b) => rank(a) - rank(b) || a.stateSince.localeCompare(b.stateSince));
  }, [printers.data, suggested.data, job?.key]);
  const printer = fits.find((p) => p.id === printerId) ?? fits.find(selectable);

  /* Print options start from the printer's defaults for each job and printer, and only last for this print. */
  const target = `${job?.key ?? ""}:${printer?.id ?? ""}`;
  const [chosen, setChosen] = useState<{ target: string; values: PrintOptions } | null>(null);
  const [rackSeen, setRackSeen] = useState<string | null>(null);
  /* Machines with a hotend rack ask the printer for a new hotend plan when flow calibration changes. */
  const flowCalibration = rackSeen === target && chosen?.target === target ? chosen.values.flowCalibration : undefined;
  const options = useLoad(
    () =>
      open && job && printer
        ? ok(api.GET("/printers/{printerId}/dispatch-options", { params: { path: { printerId: printer.id }, query: { ...job.query, ...(flowCalibration ? { flowCalibration } : {}) } } }))
        : Promise.resolve(undefined),
    [open, job?.key, printer?.id, flowCalibration],
  );
  const [mapping, setMapping] = useState<Entry[]>([]);
  /* Slots whose tray or hotend someone chose by hand; a fresh proposal keeps those choices. */
  const [touched, setTouched] = useState<{ trays: Set<number>; hotends: Set<number> }>({ trays: new Set(), hotends: new Set() });
  const [bedOk, setBedOk] = useState(false);
  const [maintenanceOk, setMaintenanceOk] = useState(false);
  const [picking, setPicking] = useState<number | null>(null);
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /* Options still on screen from the previous printer or job are not this one's: treat them as loading. */
  const o = options.data && job && printer && options.data.printerId === printer.id && ("orderId" in job.query ? options.data.orderId === job.query.orderId : options.data.fileId === job.query.fileId && options.data.plate === job.query.plate) ? options.data : undefined;

  useEffect(() => {
    const data = o;
    if (!data) return setMapping([]);
    if (data.hotendRack) setRackSeen(target);
    if (chosen?.target !== target) setChosen({ target, values: defaultPrintOptions(data.printOptions) });
    setMapping((current) =>
      data.proposal.map(({ entry }) => {
        const mine = current.find((e) => e.sliceSlot === entry.sliceSlot);
        if (!mine) return entry;
        return { ...entry, ...(touched.trays.has(entry.sliceSlot) ? { tray: mine.tray, mismatchReason: mine.mismatchReason, reasonVisibleToApplicant: mine.reasonVisibleToApplicant } : {}), ...(touched.hotends.has(entry.sliceSlot) ? { hotend: mine.hotend } : {}) };
      }),
    );
  }, [o]);
  useEffect(() => {
    setBedOk(false);
    setMaintenanceOk(false);
    setError(null);
    setMapping([]);
    setTouched({ trays: new Set(), hotends: new Set() });
  }, [job?.key, printer?.id]);
  useEffect(() => {
    if (open) return void setOrderId(preselected ?? null);
    setSource("order");
    setOrderId(null);
    setPrinterId(null);
    setStep(1);
  }, [open]);

  const input: MappingInput | null =
    o && job && printer
      ? {
          filaments: job.plate.filaments,
          plateNozzles: job.plate.nozzles,
          trays: o.trays,
          nozzles: printer.nozzles,
          hotends: o.hotends,
          mapping,
          colourPref: job.colourPref,
          rules: o.mappingRules,
          printer: printer.modelId ? { compat: BAMBU_COMPAT, modelId: printer.modelId, amsUnits: printer.amsUnits, filamentSwitch: o.filamentSwitch.installed } : undefined,
        }
      : null;
  const checks = input ? checkMapping(input) : new Map<number, Check[]>();
  const worst = (slot: number) => worstResult(checks.get(slot) ?? []);
  const entryOf = (slot: number) => mapping.find((e) => e.sliceSlot === slot);
  const status = o && job ? dispatchStatus(o, job.plate, mapping, checks) : null;
  const blocked = !input || !job || job.plate.filaments.some((f) => worst(f.slot) === "BLOCK");
  const reasonMissing = !!input && !!job && job.plate.filaments.some((f) => worst(f.slot) === "WARN" && !entryOf(f.slot)?.mismatchReason);
  const ready = !!o && !!status && !status.waiting && !status.stop && !blocked && !reasonMissing && (!o.bedType.needsConfirmation || bedOk) && (!o.maintenance || maintenanceOk);

  /* While the rack reads or moves, or the printer works out its plan, ask again until it is done. */
  const waiting = !!status?.waiting;
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => options.reload(), POLL_MS);
    return () => clearTimeout(timer);
  }, [waiting, options.data]);

  const choose = (key: keyof PrintOptions, value: PrintOption) => {
    if (!chosen) return;
    setChosen({ ...chosen, values: { ...chosen.values, [key]: value } });
    /* A new plan replaces the hotends, hand-picked ones too. */
    if (key === "flowCalibration" && o?.hotendRack) setTouched((x) => ({ ...x, hotends: new Set() }));
  };

  const update = (slot: number, change: Partial<Entry>) => {
    setTouched((x) => ({ trays: "tray" in change ? new Set(x.trays).add(slot) : x.trays, hotends: "hotend" in change ? new Set(x.hotends).add(slot) : x.hotends }));
    setMapping((m) => {
      const extruder = job?.plate.filaments.find((f) => f.slot === slot)?.extruder ?? null;
      const current = m.find((e) => e.sliceSlot === slot) ?? { sliceSlot: slot, extruder, tray: { unit: 0, slot: 0 }, hotend: null, mismatchReason: null, reasonVisibleToApplicant: true };
      return [...m.filter((e) => e.sliceSlot !== slot), { ...current, ...change }].sort((a, b) => a.sliceSlot - b.sliceSlot);
    });
  };

  const send = async () => {
    if (!o || !job || !printer) return;
    setBusy(true);
    setError(null);
    const params = { path: { printerId: printer.id }, header: { "Idempotency-Key": idempotencyKey() } };
    const common = {
      expectedState: "AVAILABLE" as const,
      bedType: o.bedType.required,
      maintenanceConfirmed: o.maintenance && maintenanceOk,
      mapping: mapping.map((e) => (worst(e.sliceSlot) === "WARN" ? e : { ...e, mismatchReason: null })),
      printOptions: chosen?.target === target ? supportedOptions(o.printOptions, chosen.values) : undefined,
    };
    const q = job.query;
    const { error: problem } = await ("orderId" in q
      ? api.POST("/printers/{printerId}/dispatch", { params, body: { ...common, orderId: q.orderId, expectedStatus: "QUEUED" } })
      : api.POST("/printers/{printerId}/print-file", { params, body: { ...common, fileId: q.fileId, plate: q.plate } })
    ).catch((e: unknown) => ({ error: e }));
    setBusy(false);
    if (problem) {
      const code = (problem as { code?: string }).code;
      setError(t(code === "STATE_CONFLICT" || code === "PRINTER_NOT_AVAILABLE" ? "dispatch.errorChanged" : "dispatch.errorGeneric"));
      options.reload();
      printers.reload();
      return;
    }
    onSent();
  };

  const filament = picking === null ? undefined : job?.plate.filaments.find((f) => f.slot === picking);
  /* The other filaments a hotend also prints, as the hotend tab names them. */
  const sharedWith = (slot: number) => {
    const hotend = entryOf(slot)?.hotend;
    if (!hotend || !job) return [];
    return job.plate.filaments
      .filter((f) => f.slot !== slot && entryOf(f.slot)?.hotend === hotend)
      .map((f) => ({ slot: f.slot, colour: f.colour, name: `${f.material} ${t(`colourWord.${colourWord(f.colour)}`)}` }));
  };
  const loading = !queued.data || !printers.data;
  const empty = !!queued.data && orders.length === 0;

  const tabs = (
    <div role="tablist" aria-label={t("dispatch.source")} className={cn("flex gap-0.5 rounded-full bg-muted p-[3px]", phone && "w-full")}>
      {SOURCES.map((s) => (
        <button
          key={s}
          type="button"
          role="tab"
          aria-selected={source === s}
          onClick={() => setSource(s)}
          className={cn("h-[30px] rounded-full px-3.5 text-sm font-semibold", phone && "h-9 flex-1", source === s ? "bg-card text-foreground shadow-[0_1px_2px_rgba(0,0,0,.12)]" : "text-foreground-2")}
        >
          {t(`dispatch.from.${s}`)}
        </button>
      ))}
    </div>
  );
  const orderSection = order && <OrderSelect orders={orders} order={order} onPick={setOrderId} />;
  const printerSection = job && (
    <PrinterSelect printers={fits} printer={printer} suggestion={suggestion} now={now} onPick={setPrinterId} onRefresh={() => printers.reload()} />
  );
  const mappingSection = job && printer && (
    <MappingSection
      plate={job.plate}
      printer={printer}
      options={o}
      failed={options.failed}
      mapping={mapping}
      checks={checks}
      status={status}
      onRefresh={() => options.reload()}
      onOpen={setPicking}
      onReason={(slot, reason) => update(slot, { mismatchReason: reason || null })}
      onVisible={(slot, visible) => update(slot, { reasonVisibleToApplicant: visible })}
    />
  );
  const optionsSection = o && chosen?.target === target && OPTION_KEYS.some((k) => o.printOptions[k]) && (
    <Section label={t("dispatch.printOptions")}>
      <PrintOptionsGrid choices={o.printOptions} values={chosen.values} phone={phone} onChoose={choose} />
    </Section>
  );
  const confirmations = o && (
    <>
      {o.maintenance && (
        <label className="flex cursor-pointer items-center gap-2.5 text-sm">
          <Checkbox checked={maintenanceOk} onChange={setMaintenanceOk} label={t("dispatch.maintenanceConfirm")} />
          <span>{t("dispatch.maintenanceConfirm")}</span>
        </label>
      )}
      {o.bedType.needsConfirmation && (
        <label className="flex cursor-pointer items-center gap-2.5 text-sm">
          <Checkbox checked={bedOk} onChange={setBedOk} label={t("dispatch.bedConfirm", { bed: bedName(o.bedType.required, t) })} />
          <span>
            {t("dispatch.bedConfirmPrefix")}
            <b className="font-semibold underline decoration-faint decoration-dashed underline-offset-4">{bedName(o.bedType.required, t)}</b>
          </span>
        </label>
      )}
      {error && (
        <p role="alert" className="m-0 text-[13px] text-status-alert">
          {error}
        </p>
      )}
    </>
  );
  const picker = filament && input && (
    <TrayPicker
      open
      onClose={() => setPicking(null)}
      filament={filament}
      input={input}
      entry={entryOf(filament.slot)}
      nozzles={printer?.nozzles ?? []}
      shared={sharedWith(filament.slot)}
      extraFlush={o ? extraFlushGrams(o, mapping) : null}
      phone={phone}
      onTray={(tray) => {
        update(filament.slot, { tray: { unit: tray.unit, slot: tray.slot } });
        if (!input.hotends.length) setPicking(null);
      }}
      onHotend={(hotend) => update(filament.slot, { hotend })}
    />
  );
  const nothing = source === "order" && (loading || empty) && <p className="m-0 py-6 text-center text-sm text-muted-foreground">{loading ? "" : t("dispatch.noQueued")}</p>;

  if (phone) {
    const titles = [t("dispatch.stepOrder"), t("dispatch.stepPrinter"), t("dispatch.stepMapping")];
    return (
      <D.Root open={open} onOpenChange={(v) => !v && onClose()}>
        <D.Portal>
          <D.Overlay className="fixed inset-0 z-50 bg-black/45" />
          <D.Content aria-describedby={undefined} onOpenAutoFocus={(e) => e.preventDefault()} className="fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-[24px] bg-card outline-none">
            <i className="mx-auto mt-2 h-1 w-9 flex-none rounded-full bg-border-strong" />
            <div className="mx-4 mt-4 h-1 flex-none overflow-hidden rounded-full bg-border">
              <i className="block h-full rounded-full bg-foreground transition-[width]" style={{ width: `${(step / 3) * 100}%` }} />
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pt-4 pb-4">
              <div className="flex items-center justify-between">
                <D.Title className="m-0 text-xl font-bold">{titles[step - 1]}</D.Title>
                <span className="text-[13px] text-muted-foreground">{`${step} / 3`}</span>
              </div>
              {step === 1 && tabs}
              {nothing}
              {step === 1 && (source === "order" ? order && <OrderList orders={orders} order={order} onPick={setOrderId} /> : <UploadSection upload={upload} />)}
              {job && step > 1 && <Summary name={job.name} plate={job.plate} printer={step === 3 ? printer : undefined} />}
              {job && step === 2 && <PrinterList printers={fits} printer={printer} suggestion={suggestion} onPick={setPrinterId} />}
              {step === 3 && (
                <>
                  {mappingSection}
                  {optionsSection}
                  {confirmations}
                </>
              )}
            </div>
            <div className="grid flex-none grid-cols-2 gap-2 px-4 pt-2 pb-5">
              <Button size="lg" className={cn("w-full", SOFT)} onClick={() => (step === 1 ? onClose() : setStep(step - 1))}>
                {step === 1 ? t("dispatch.cancel") : t("dispatch.back")}
              </Button>
              {step < 3 ? (
                <Button size="lg" variant="ink" className="w-full" disabled={!job || (step === 2 && !printer)} onClick={() => setStep(step + 1)}>
                  {t("dispatch.next")}
                </Button>
              ) : (
                <Button size="lg" variant="ink" className="w-full" pending={busy} disabled={!ready} onClick={() => void send()}>
                  {t("dispatch.send")}
                </Button>
              )}
            </div>
            {picker}
          </D.Content>
        </D.Portal>
      </D.Root>
    );
  }

  return (
    <D.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-black/45 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <D.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => e.preventDefault()}
          className="fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-32px)] w-[720px] max-w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl bg-card shadow-[0_20px_50px_rgba(0,0,0,.25)] outline-none"
        >
          <div className="flex min-h-0 flex-col gap-[22px] overflow-y-auto px-8 pt-7 pb-6">
            <div className="flex items-center justify-between">
              <D.Title className="m-0 text-xl/[26px] font-bold">{t("dispatch.title")}</D.Title>
              {tabs}
            </div>
            {nothing}
            {source === "order" ? order && <Section label={t("dispatch.order")}>{orderSection}</Section> : <Section label={t("dispatch.file.label")}>{<UploadSection upload={upload} />}</Section>}
            {job && (
              <>
                <Section
                  label={t("dispatch.printer")}
                  aside={
                    <button type="button" aria-label={t("dispatch.refresh")} onClick={() => printers.reload()} className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted">
                      <RefreshCw className="size-4" />
                    </button>
                  }
                >
                  {printerSection}
                </Section>
                {printer && <Section label={t("dispatch.mapping")}>{mappingSection}</Section>}
                {optionsSection}
                {confirmations}
              </>
            )}
          </div>
          <footer className="flex flex-none justify-end gap-2 px-6 py-4 shadow-[inset_0_1px_0_var(--border)]">
            <Button className={SOFT} onClick={onClose}>
              {t("dispatch.cancel")}
            </Button>
            <Button variant="ink" pending={busy} disabled={!ready} onClick={() => void send()}>
              {t("dispatch.send")}
            </Button>
          </footer>
          {picker}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

/* The plate's own name where there is one, else as the slicer writes it. */
const BEDS = {
  "Cool Plate": "bedType.Cool Plate",
  "Supertack Plate": "bedType.Supertack Plate",
  "Engineering Plate": "bedType.Engineering Plate",
  "High Temp Plate": "bedType.High Temp Plate",
  "Textured PEI Plate": "bedType.Textured PEI Plate",
  "Textured Cool Plate": "bedType.Textured Cool Plate",
} as const;
export function bedName(bed: string | null, t: TFn): string {
  if (!bed) return t("dispatch.bedAny");
  return bed in BEDS ? t(BEDS[bed as keyof typeof BEDS]) : bed;
}

function Section({ label, aside, children }: { label: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex min-h-7 items-center justify-between">
        <h3 className={LABEL}>{label}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

/* Place in line, and how often later orders went first. */
function QueueChips({ order }: { order: Order }) {
  const { t } = useTranslation();
  const q = order.queue;
  if (!q) return null;
  return (
    <span className="ml-auto flex flex-none gap-1.5">
      {!!q.bypassCount && (
        <span title={t("dispatch.bypassedTitle", { count: q.bypassCount })} className={cn(CHIP, "text-muted-foreground")}>
          {t("orders.bypassed", { count: q.bypassCount })}
        </span>
      )}
      <span className={cn(CHIP, "px-[9px] text-foreground-2")}>{t("orders.position", { position: q.position })}</span>
    </span>
  );
}

function OrderBody({ order, size }: { order: Order; size: number }) {
  const { t } = useTranslation();
  return (
    <>
      <SliceThumb url={order.plate.thumbnailUrl} colour={order.plate.filaments[0]?.colour ?? null} label={t("orders.preview")} className={size === 56 ? "size-14" : "size-12"} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-sm/[22px] font-semibold">{order.fileName}</span>
        <span className="text-sm/[18px] text-foreground-2">
          {`${plateLine(order.plate)} · `}
          <span className="font-mono">{orderNo(order.number)}</span>
          {` · ${order.owner.name}`}
        </span>
      </span>
    </>
  );
}

function OrderSelect({ orders, order, onPick }: { orders: Order[]; order: Order; onPick: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger className={cn(FIELD, "py-2 pr-3.5 pl-2")}>
        <OrderBody order={order} size={56} />
        <QueueChips order={order} />
        <ChevronDown className="size-4 flex-none opacity-55" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content sideOffset={6} align="start" className={MENU}>
          <div role="listbox" className="flex max-h-[360px] flex-col overflow-y-auto">
            {orders.map((o) => (
              <button
                key={o.id}
                type="button"
                role="option"
                aria-selected={o.id === order.id}
                onClick={() => {
                  onPick(o.id);
                  setOpen(false);
                }}
                className="flex items-center gap-3.5 rounded-[10px] p-2 pr-3 text-left hover:bg-muted"
              >
                <OrderBody order={o} size={48} />
                <QueueChips order={o} />
                <span className="w-[18px] flex-none">{o.id === order.id && <Check className="size-4" />}</span>
              </button>
            ))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function PrinterBody({ printer, suggested, now }: { printer: Printer; suggested: boolean; now: number }) {
  const { t } = useTranslation();
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="flex min-w-0 items-center gap-2">
        <span className="font-mono text-sm font-semibold">{printer.name}</span>
        <span className="truncate text-[13px] text-muted-foreground">{printer.modelName}</span>
        {suggested && <span className={cn(CHIP, "px-[9px] text-foreground-2")}>{t("dispatch.suggested")}</span>}
      </span>
      <span className="text-xs/4 text-muted-foreground">{printerLine(printer, now, t)}</span>
    </span>
  );
}

function PrinterSelect({
  printers,
  printer,
  suggestion,
  now,
  onPick,
  onRefresh,
}: {
  printers: Printer[];
  printer: Printer | undefined;
  suggestion: (p: Printer) => boolean;
  now: number;
  onPick: (id: string) => void;
  onRefresh: () => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  if (!printer) return <p className="m-0 rounded-[12px] px-4 py-3 text-sm text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)]">{t("dispatch.noPrinter")}</p>;
  return (
    <Popover.Root open={open} onOpenChange={(v) => (setOpen(v), v && onRefresh())}>
      <Popover.Trigger className={cn(FIELD, "py-2.5 pr-3.5 pl-2.5")}>
        <span className="grid size-10 flex-none place-items-center rounded-[10px] bg-muted text-foreground-2">
          <PrinterGlyph className="size-5" />
        </span>
        <PrinterBody printer={printer} suggested={suggestion(printer)} now={now} />
        <StatusPill status={consoleStatus(printer)} variant="list" />
        <ChevronDown className="size-4 flex-none opacity-55" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content sideOffset={6} align="start" className={MENU}>
          <div role="listbox" className="flex max-h-[360px] flex-col overflow-y-auto">
            {printers.map((p) => (
              <button
                key={p.id}
                type="button"
                role="option"
                aria-selected={p.id === printer.id}
                aria-disabled={!selectable(p)}
                disabled={!selectable(p)}
                onClick={() => {
                  onPick(p.id);
                  setOpen(false);
                }}
                className="flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-left enabled:hover:bg-muted disabled:opacity-45"
              >
                <PrinterBody printer={p} suggested={suggestion(p)} now={now} />
                <StatusPill status={consoleStatus(p)} variant="list" />
                <span className="w-[18px] flex-none">{p.id === printer.id && <Check className="size-4" />}</span>
              </button>
            ))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/* Phone step 1: the queue as radio cards. */
function OrderList({ orders, order, onPick }: { orders: Order[]; order: Order; onPick: (id: string) => void }) {
  const { t } = useTranslation();
  return (
    <div role="radiogroup" className="flex flex-col gap-2">
      {orders.map((o) => {
        const on = o.id === order.id;
        const q = o.queue;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onPick(o.id)}
            className={cn("flex items-center gap-3 rounded-[12px] p-2 pl-2.5 text-left", on ? "shadow-[inset_0_0_0_1.5px_var(--foreground)]" : "shadow-[inset_0_0_0_1px_var(--border)]")}
          >
            <Radio on={on} />
            <OrderBody order={o} size={48} />
            {q && (
              <span className={cn(CHIP, "flex-none text-foreground-2")}>
                {[t("orders.position", { position: q.position }), q.bypassCount ? t("orders.bypassed", { count: q.bypassCount }) : null].filter(Boolean).join(" · ")}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function Radio({ on }: { on: boolean }) {
  return <i className={cn("grid size-5 flex-none place-items-center rounded-full", on ? "bg-foreground" : "shadow-[inset_0_0_0_1.5px_var(--faint)]")}>{on && <i className="size-2 rounded-full bg-card" />}</i>;
}

/* Phone steps 2 and 3: what has been chosen so far. */
function Summary({ name, plate, printer }: { name: string; plate: Plate; printer?: Printer }) {
  const sep = <i className="h-3 w-px bg-border-strong" />;
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-[12px] bg-muted px-3 py-2.5 text-xs">
      <span className="truncate font-semibold">{name}</span>
      {sep}
      <span className="flex-none text-foreground-2">{plateLine(plate).split(" · ").slice(1).join(" · ")}</span>
      {printer && (
        <>
          {sep}
          <span className="flex-none font-mono font-semibold">{printer.name}</span>
        </>
      )}
    </div>
  );
}

function PrinterList({ printers, printer, suggestion, onPick }: { printers: Printer[]; printer: Printer | undefined; suggestion: (p: Printer) => boolean; onPick: (id: string) => void }) {
  const { t } = useTranslation();
  return (
    <div role="radiogroup" className="flex flex-col gap-2">
      {printers.map((p) => {
        const on = p.id === printer?.id;
        return (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={!selectable(p)}
            onClick={() => onPick(p.id)}
            className={cn("flex h-[52px] items-center gap-2.5 rounded-[12px] px-3 text-left disabled:opacity-50", on ? "shadow-[inset_0_0_0_1.5px_var(--foreground)]" : "shadow-[inset_0_0_0_1px_var(--border)]")}
          >
            <Radio on={on} />
            <span className="font-mono text-sm font-semibold">{p.name}</span>
            {suggestion(p) && <span className={cn(CHIP, "text-foreground-2")}>{t("dispatch.suggested")}</span>}
            <span className="ml-auto">
              <StatusPill status={consoleStatus(p)} variant="list" />
            </span>
          </button>
        );
      })}
    </div>
  );
}

const CARD_STATE: Record<Check["result"], CardState> = { BLOCK: "block", WARN: "warn", NOTICE: "default", OK: "default" };
const ISSUE = { REACH: "reach", EMPTY: "empty", TYPE: "type", NOZZLE: "nozzle", HARDNESS: "hardness", BLACKLIST: "blacklist", SUB_TYPE: "subType", COLOUR: "colour", REMAINING: "remaining" } as const satisfies Record<Check["rule"], string>;
/* Chip colours per result; a notice is only shown, so it stays neutral. */
const CHIP_TONE = { BLOCK: "bg-status-alert-surface text-status-alert", WARN: "bg-status-wait-surface text-status-wait", NOTICE: "bg-muted text-foreground-2", OK: "" } as const;
const DOT_TONE = { BLOCK: "bg-status-alert-dot", WARN: "bg-status-wait-dot", NOTICE: "bg-muted-foreground", OK: "" } as const;

function MappingSection({
  plate,
  printer,
  options,
  failed,
  mapping,
  checks,
  status,
  onRefresh,
  onOpen,
  onReason,
  onVisible,
}: {
  plate: Plate;
  printer: Printer;
  options: Options | undefined;
  failed: boolean;
  mapping: Entry[];
  checks: Map<number, Check[]>;
  status: DispatchStatus | null;
  onRefresh: () => void;
  onOpen: (slot: number) => void;
  onReason: (slot: number, reason: string) => void;
  onVisible: (slot: number, visible: boolean) => void;
}) {
  const { t, i18n } = useTranslation();
  if (failed && !options) return <p className="m-0 text-sm text-muted-foreground">{t("dispatch.optionsFailed")}</p>;
  /* Nothing is known about the trays yet: the whole mapping loads as one. */
  if (!options) {
    return (
      <div role="status" aria-label={t("dispatch.loading")} className="grid h-[120px] place-items-center rounded-[12px] bg-muted">
        <LoaderCircle className="size-5 animate-spin text-muted-foreground" aria-hidden="true" />
      </div>
    );
  }
  const rack = options.hotends.length > 0;
  const filaments = plate.filaments;
  const extruders = printer.nozzles.length > 1 ? printer.nozzles : [{ extruder: filaments[0]?.extruder ?? 1, side: null } as const];
  const trayOf = (e: Entry | undefined) => e && options.trays.find((tr) => tr.unit === e.tray.unit && tr.slot === e.tray.slot);
  const word = (hex: string) => t(`colourWord.${colourWord(hex)}`);
  /*
   * Until the printer's hotend plan is in, a card shows "?" for its hotend, as Bambu Studio does; the wait
   * is said once above the cards. Notices are listed there too; each filament only shows what blocks or warns.
   */
  const planless = rack && options.hotendPlan?.status !== "READY";
  const shown = (slot: number) => (checks.get(slot) ?? []).filter((c) => !(planless && c.rule === "NOZZLE") && (c.result === "BLOCK" || c.result === "WARN" || c.result === "OK"));

  return (
    <>
      {status && <StatusStrips status={status} nozzles={printer.nozzles} onRefresh={onRefresh} />}
      <div className="flex flex-wrap items-stretch gap-3">
        {extruders.map((n) => {
          const own = filaments.filter((f) => (printer.nozzles.length > 1 ? (f.extruder ?? 1) === n.extruder : true));
          if (own.length === 0 && printer.nozzles.length > 1) return null;
          return (
            <div key={n.extruder} className="flex min-w-[200px] flex-1 flex-col gap-2.5 rounded-[12px] bg-muted p-3">
              {printer.nozzles.length > 1 && <span className="text-[13px]/[18px] font-semibold text-foreground-2">{nozzleName(n, t)}</span>}
              <div className="flex flex-wrap gap-2.5">
                {own.map((f) => {
                  const e = mapping.find((m) => m.sliceSlot === f.slot);
                  const tray = trayOf(e);
                  const result = worstResult(shown(f.slot));
                  const state = CARD_STATE[result];
                  return (
                    <MappingCard
                      key={f.slot}
                      material={f.material}
                      colour={f.colour}
                      tray={tray?.label ?? null}
                      look={tray ? trayLook(tray) : null}
                      hotend={e?.hotend ?? (planless ? "?" : null)}
                      rack={rack}
                      state={state}
                      label={t("dispatch.cardLabel", { slot: f.slot, material: f.material, colour: word(f.colour), tray: tray?.label ?? t("dispatch.noTray"), nozzle: nozzleName(n, t), hotend: e?.hotend ?? "—" })}
                      onClick={() => onOpen(f.slot)}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      {filaments.map((f) => {
        const list = shown(f.slot).filter((c) => c.result !== "OK");
        if (list.length === 0) return null;
        const e = mapping.find((m) => m.sliceSlot === f.slot);
        const tray = trayOf(e);
        const warnOnly = worstResult(list) === "WARN";
        const trayText = tray ? `${tray.label} · ${[tray.material, tray.subType].filter(Boolean).join(" ")} ${tray.colourName ?? (tray.colour ? word(tray.colour) : "")}`.trim() : t("dispatch.noTraySelected");
        return (
          <div key={f.slot} className="flex flex-col gap-3 rounded-[12px] px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--border)]">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm">
              <i className="size-2.5 flex-none rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,.12)]" style={{ background: f.colour }} />
              <span className="font-semibold">{`${f.material} ${word(f.colour)}`}</span>
              <span className="text-[13px] text-muted-foreground">{`→ ${trayText}`}</span>
              {list.map((c, i) => (
                <span key={`${c.rule}${i}`} className={cn("inline-flex h-[22px] items-center gap-1.5 rounded-full px-2 text-xs font-semibold", CHIP_TONE[c.result])}>
                  <i className={cn("size-1.5 rounded-full", DOT_TONE[c.result])} />
                  {!tray
                    ? t("dispatch.issue.none")
                    : c.rule === "REMAINING"
                      ? t("dispatch.issue.remaining", { left: tray.remainingGrams, need: Math.round(f.usedGrams) })
                      : (compatText(c, printer.nozzles, t, i18n.language) ?? t(`dispatch.issue.${ISSUE[c.rule]}`))}
                </span>
              ))}
            </div>
            {warnOnly && options && (
              <div className="flex items-center justify-between gap-3">
                <span className="relative flex h-9 w-60 min-w-0 shrink items-center rounded-[10px] shadow-[inset_0_0_0_1px_var(--input)]">
                  <select
                    aria-label={t("dispatch.reason")}
                    value={e?.mismatchReason ?? ""}
                    onChange={(ev) => onReason(f.slot, ev.target.value)}
                    className={cn("size-full appearance-none rounded-[10px] bg-transparent pr-8 pl-3 text-sm outline-none", !e?.mismatchReason && "text-muted-foreground")}
                  >
                    <option value="">{t("dispatch.reasonPlaceholder")}</option>
                    {options.mappingRules.mismatchReasons.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 size-4 text-muted-foreground" />
                </span>
                <label className="flex flex-none items-center gap-2.5 text-sm whitespace-nowrap">
                  {t("dispatch.visible")}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={e?.reasonVisibleToApplicant ?? true}
                    aria-label={t("dispatch.visible")}
                    onClick={() => onVisible(f.slot, !(e?.reasonVisibleToApplicant ?? true))}
                    className={cn("inline-flex h-6 w-10 items-center rounded-full p-0.5", (e?.reasonVisibleToApplicant ?? true) ? "justify-end bg-primary" : "justify-start bg-track")}
                  >
                    <i className={cn("size-5 rounded-full", (e?.reasonVisibleToApplicant ?? true) ? "bg-primary-foreground" : "bg-card shadow-sm")} />
                  </button>
                </label>
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

/* Each calibration the printer supports, with its choices; what is not supported is not shown. */
function PrintOptionsGrid({ choices, values, phone, onChoose }: { choices: OptionChoices; values: PrintOptions; phone: boolean; onChoose: (key: keyof PrintOptions, value: PrintOption) => void }) {
  const { t } = useTranslation();
  return (
    <div className={cn("grid gap-x-8 gap-y-2.5", phone ? "grid-cols-1" : "grid-cols-2")}>
      {OPTION_KEYS.map((k) => {
        const c = choices[k];
        if (!c) return null;
        const label = t(`dispatch.printOption.${k}`);
        return (
          <div key={k} className="flex min-w-0 items-center justify-between gap-3">
            <span className="text-sm/5 whitespace-nowrap">{label}</span>
            <span role="radiogroup" aria-label={label} className="inline-flex flex-none rounded-full bg-muted p-[3px]">
              {c.choices.map((v) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={values[k] === v}
                  onClick={() => onChoose(k, v)}
                  className={cn("inline-flex h-[30px] items-center rounded-full px-3.5 text-sm font-semibold whitespace-nowrap", values[k] === v ? "bg-card text-foreground shadow-[0_1px_2px_rgba(0,0,0,.08)]" : "text-muted-foreground")}
                >
                  {t(`dispatch.printOptionValue.${v}`)}
                </button>
              ))}
            </span>
          </div>
        );
      })}
    </div>
  );
}
