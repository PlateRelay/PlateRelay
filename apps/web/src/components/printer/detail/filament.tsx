import { runningJob } from "@platerelay/shared";
import type { components } from "@platerelay/shared/api";
import { ChevronDown, Minus, Plus, Sun } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ColourPicker } from "@/components/ColourPicker";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog } from "@/components/ui/dialog";
import { api, idempotencyKey } from "@/lib/api";
import { formatDuration } from "@/lib/time";
import { ok, useLoad } from "@/lib/useLoad";
import { cn } from "@/lib/utils";
import type { Printer } from "./sections";

type Tray = components["schemas"]["Tray"];
type AmsUnit = components["schemas"]["AmsUnit"];
type FilamentType = components["schemas"]["FilamentType"];

const GRAMS = "g";
const DEGREES = "°C";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-10 items-center justify-between gap-3 shadow-[0_-1px_0_var(--border)] first:shadow-none">
      <span className="text-[13px] text-muted-foreground">{label}</span>
      <span className="text-sm text-foreground-2">{children}</span>
    </div>
  );
}

/** "Bambu PETG HF", "通用 PLA". */
export function typeName(type: FilamentType, generic: string): string {
  return [type.brand ?? generic, type.material, type.subType].filter(Boolean).join(" ");
}

const HEX = /^#[0-9A-F]{6}$/;
const SWATCH = "shadow-[inset_0_0_0_1px_rgba(0,0,0,.12)]";
const RING = "shadow-[0_0_0_2px_var(--card),0_0_0_4px_var(--foreground)]";
const CUSTOM_EMPTY = "border-[1.5px] border-dashed border-faint text-muted-foreground";
/* Where the picker starts when the tray has no colour yet. */
const DEFAULT_CUSTOM = "#7C3AED";

function Section({ label, aside, children }: { label: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex items-baseline justify-between">
        <span className="text-[13px]/[18px] font-semibold text-muted-foreground">{label}</span>
        {aside && <span className="text-sm">{aside}</span>}
      </div>
      {children}
    </div>
  );
}

/**
 * One tray. An ordinary tray can be set to a filament type and a colour: pick the brand (or generic),
 * the type, and a colour from the ones the catalog holds for that type or any custom one. RFID trays
 * and the tray feeding a running print only show what is loaded. The amount left is the panel's own
 * count and can always be corrected; for a new RFID spool that confirms it.
 */
export function TrayDialog({ printer, tray, open, onClose, onDone }: { printer: Printer; tray: Tray | null; open: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const types = useLoad(() => (open ? ok(api.GET("/filament-types")) : Promise.resolve(undefined)), [open]);
  /* The catalog may be closed to operators without catalog rights; then only custom colours are offered. */
  const catalog = useLoad(() => (open ? api.GET("/catalog").then((r) => r.data ?? []) : Promise.resolve(undefined)), [open]);
  const [grams, setGrams] = useState("");
  const [brand, setBrand] = useState<string | null>(null);
  const [typeId, setTypeId] = useState<string>("");
  const [colour, setColour] = useState("");
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (open && tray) {
      setGrams(String(tray.remainingGrams));
      setTypeId(tray.typeId ?? "");
      setColour(tray.colour ? tray.colour.slice(0, 7).toUpperCase() : "");
      setPicking(false);
      setFailed(false);
    }
    /* Refill only when it opens, not on every refresh. */
  }, [open]);
  const all = types.data ?? [];
  const current = all.find((x) => x.id === typeId);
  useEffect(() => {
    if (current) setBrand(current.brand);
  }, [current?.id]);
  if (!tray) return null;

  const inUse = tray.active && !!runningJob(printer);
  const editable = !tray.rfid && !inUse && !!tray.material;
  const brands = [...new Set(all.map((x) => x.brand))].sort((a, b) => (a === null ? 1 : b === null ? -1 : a.localeCompare(b)));
  const choices = all.filter((x) => x.brand === brand);
  const palette = [...new Map((catalog.data ?? []).filter((row) => row.type.id === typeId).map((row) => [row.colour.toUpperCase(), row.colourName])).entries()];
  const colourName = palette.find(([hex]) => hex === colour)?.[1] ?? null;
  /* A colour none of the swatches hold is a custom one; the custom swatch then shows it and opens the picker. */
  const isCustom = picking || (HEX.test(colour) && !palette.some(([hex]) => hex === colour));
  const shownColour = HEX.test(colour) ? colour : null;
  const filamentChanged = editable && !!typeId && HEX.test(colour) && (typeId !== tray.typeId || colour !== tray.colour?.slice(0, 7).toUpperCase());
  const gramsChanged = grams !== "" && Number(grams) !== tray.remainingGrams;

  const save = async () => {
    setBusy(true);
    setFailed(false);
    const path = { printerId: printer.id, unit: tray.unit, slot: tray.slot };
    const calls: Promise<{ error?: unknown }>[] = [];
    if (filamentChanged) calls.push(api.PUT("/printers/{printerId}/trays/{unit}/{slot}/filament", { params: { path, header: { "Idempotency-Key": idempotencyKey() } }, body: { typeId, colour } }));
    if (gramsChanged) calls.push(api.PUT("/printers/{printerId}/trays/{unit}/{slot}/grams", { params: { path, header: { "Idempotency-Key": idempotencyKey() } }, body: { grams: Math.min(10000, Number(grams)) } }));
    const results = await Promise.all(calls.map((c) => c.catch((e: unknown) => ({ error: e }))));
    setBusy(false);
    if (results.some((r) => r.error)) setFailed(true);
    else onDone();
  };

  const tab = (on: boolean) => cn("inline-flex h-[30px] items-center rounded-full px-3.5 text-sm font-semibold", on ? "bg-neutral-200 text-foreground dark:bg-neutral-700" : "text-foreground-2");
  const box = "flex h-10 items-center gap-1 rounded-[10px] bg-muted px-3 text-sm text-muted-foreground";

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={
        <span className="flex items-center gap-3">
          {shownColour && <i className="size-7 flex-none rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,.12)]" style={{ background: shownColour }} />}
          {editable ? t("trayDialog.editTitle", { label: tray.label }) : t("trayDialog.title", { label: tray.label })}
          {tray.rfid && <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-foreground-2">{t("trayDialog.rfid")}</span>}
        </span>
      }
      width={440}
      actions={
        <>
          <Button onClick={onClose}>{t("trayDialog.cancel")}</Button>
          <Button variant="ink" disabled={busy || (!filamentChanged && !gramsChanged)} onClick={() => void save()}>
            {t("trayDialog.save")}
          </Button>
        </>
      }
    >
      <Section label={t("trayDialog.filament")}>
        {editable ? (
          <div className="flex flex-col gap-4">
            <span role="tablist" className="inline-flex gap-0.5 self-start rounded-full bg-muted p-[3px]">
              {brands.map((b) => (
                <button
                  key={b ?? ""}
                  type="button"
                  role="tab"
                  aria-selected={brand === b}
                  className={tab(brand === b)}
                  onClick={() => {
                    setBrand(b);
                    if (current?.brand !== b) setTypeId("");
                  }}
                >
                  {b ?? t("trayDialog.generic")}
                </button>
              ))}
            </span>
            <span className="relative flex h-10 items-center rounded-[10px] shadow-[inset_0_0_0_1px_var(--input)]">
              <select
                aria-label={t("trayDialog.chooseType")}
                value={typeId}
                onChange={(e) => setTypeId(e.target.value)}
                className={cn("size-full appearance-none rounded-[10px] bg-transparent pr-8 pl-3 text-sm outline-none", !typeId && "text-faint")}
              >
                <option value="">{t("trayDialog.chooseType")}</option>
                {choices.map((x) => (
                  <option key={x.id} value={x.id}>
                    {typeName(x, t("trayDialog.generic"))}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 size-4 text-muted-foreground" />
            </span>
          </div>
        ) : (
          <span className="text-sm">{current ? typeName(current, t("trayDialog.generic")) : [tray.material, tray.subType].filter(Boolean).join(" ") || "—"}</span>
        )}
      </Section>
      {current && (
        <Section label={t("trayDialog.nozzleTemp")}>
          <div className="flex gap-3">
            {[
              [t("trayDialog.tempMax"), current.nozzleTempMax],
              [t("trayDialog.tempMin"), current.nozzleTempMin],
            ].map(([label, value]) => (
              <div key={String(label)} className="flex flex-1 flex-col gap-1.5">
                <span className="text-xs/4 text-muted-foreground">{label}</span>
                <span className={box}>
                  {value ?? "—"}
                  <span className="text-[13px]">{DEGREES}</span>
                </span>
              </div>
            ))}
          </div>
        </Section>
      )}
      <Section label={t("trayDialog.colour")} aside={editable && isCustom ? t("trayDialog.custom") : colourName}>
        {editable ? (
          <div className="flex flex-col gap-3.5">
            <div role="radiogroup" className="grid grid-cols-[repeat(8,32px)] justify-between gap-y-3.5">
              {palette.map(([hex, name]) => (
                <button
                  key={hex}
                  type="button"
                  role="radio"
                  aria-checked={!isCustom && colour === hex}
                  aria-label={name ?? hex}
                  title={name ?? hex}
                  onClick={() => {
                    setPicking(false);
                    setColour(hex);
                  }}
                  className={cn("size-8 rounded-full", !isCustom && colour === hex ? RING : SWATCH)}
                  style={{ background: hex }}
                />
              ))}
              <button
                type="button"
                role="radio"
                aria-checked={isCustom}
                aria-label={t("trayDialog.customColour")}
                title={t("trayDialog.customColour")}
                onClick={() => {
                  setPicking(true);
                  if (!HEX.test(colour)) setColour(DEFAULT_CUSTOM);
                }}
                className={cn("grid size-8 place-items-center rounded-full", isCustom ? RING : CUSTOM_EMPTY)}
                style={isCustom ? { background: colour } : undefined}
              >
                {!isCustom && <Plus className="size-4" />}
              </button>
            </div>
            {isCustom && <ColourPicker value={colour} onChange={setColour} />}
          </div>
        ) : shownColour ? (
          <span className="inline-flex items-center gap-2">
            <i className="size-4 rounded-full shadow-[inset_0_0_0_1px_var(--border-strong)]" style={{ background: shownColour }} />
            <span className="font-mono text-[13px]">{shownColour}</span>
          </span>
        ) : (
          <span className="text-sm">{"—"}</span>
        )}
      </Section>
      {tray.serial && (
        <Section label={t("trayDialog.serial")}>
          <span className="font-mono text-[13px] text-foreground-2">{tray.serial}</span>
        </Section>
      )}
      {inUse && <p className="m-0 -mt-2 text-[13px] text-status-wait">{t("trayDialog.activeHint")}</p>}
      <label className="flex flex-col gap-3.5">
        <span className="flex min-h-[22px] items-center justify-between text-[13px]/[18px] font-semibold text-muted-foreground">
          {t("trayDialog.grams")}
          {tray.gramsUnconfirmed && <span className="rounded-full bg-status-wait-surface px-2 py-0.5 text-xs font-semibold text-status-wait">{t("trayDialog.unconfirmed")}</span>}
        </span>
        <span className="flex h-10 w-40 items-center justify-between gap-1 rounded-[10px] px-3 shadow-[inset_0_0_0_1px_var(--input)] focus-within:shadow-[inset_0_0_0_2px_var(--foreground)]">
          <input inputMode="numeric" value={grams} onChange={(e) => setGrams(e.target.value.replace(/\D/g, "").slice(0, 5))} className="w-full bg-transparent text-sm outline-none" />
          <span className="text-[13px] text-muted-foreground">{GRAMS}</span>
        </span>
      </label>
      {failed && (
        <p role="alert" className="m-0 -mt-2 text-[13px] text-status-alert">
          {t("printerDialog.failedGeneric")}
        </p>
      )}
    </Dialog>
  );
}

/* Drying presets per material, and the hottest each unit allows; while printing every unit is held to 45°C. */
const MATERIALS = { PLA: 50, PETG: 65, ABS: 80, TPU: 70 } as const;
type Material = keyof typeof MATERIALS;
const PRINTING_MAX = 45;
const maxFor = (kind: string) => (/HT/i.test(kind) ? 85 : 65);

function Stepper({ value, unit, onChange, min, max, lessLabel, moreLabel }: { value: number; unit: string; onChange: (v: number) => void; min: number; max: number; lessLabel: string; moreLabel: string }) {
  const round = "grid size-10 place-items-center rounded-full shadow-[inset_0_0_0_1px_var(--input)] disabled:opacity-40";
  return (
    <div className="flex items-center justify-between gap-3">
      <button type="button" aria-label={lessLabel} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))} className={round}>
        <Minus className="size-5" />
      </button>
      <span className="text-[28px]/9 font-semibold">
        {value}
        <span className="text-sm font-normal text-muted-foreground">{` ${unit}`}</span>
      </span>
      <button type="button" aria-label={moreLabel} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))} className={round}>
        <Plus className="size-5" />
      </button>
    </div>
  );
}

/**
 * Drying one AMS unit: material preset, temperature within what the unit allows (lower while printing),
 * hours and rotation. While a unit dries the dialog shows its progress and can stop it.
 */
export function DryDialog({ printer, unit, open, onClose, onDone }: { printer: Printer; unit: AmsUnit | null; open: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const [material, setMaterial] = useState<Material>("PETG");
  const [temp, setTemp] = useState<number>(MATERIALS.PETG);
  const [hours, setHours] = useState(8);
  const [rotate, setRotate] = useState(true);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!unit) return null;
  const printing = !!runningJob(printer);
  const max = printing ? Math.min(PRINTING_MAX, maxFor(unit.kind)) : maxFor(unit.kind);
  const name = printer.trays.find((x) => x.unit === unit.unit)?.label.replace(/\d+$/, "") ?? String(unit.unit);
  const title = t("trayDialog.dryTitle", { unit: `AMS ${name}` });
  const spec = printer.controls.find((c) => c.category === "dry" && c.enabled) ?? printer.controls.find((c) => c.category === "dry");

  const send = async (args: Record<string, unknown>) => {
    if (!spec) return;
    setBusy(true);
    setFailed(false);
    const { error } = await api
      .POST("/printers/{printerId}/control", { params: { path: { printerId: printer.id }, header: { "Idempotency-Key": idempotencyKey() } }, body: { action: spec.action, args } })
      .catch((e: unknown) => ({ error: e }));
    setBusy(false);
    if (error) setFailed(true);
    else onDone();
  };

  const header = (
    <span className="flex items-center gap-3">
      <Sun className={cn("size-5", unit.drying ? "text-heat" : "text-foreground-2")} aria-hidden />
      {title}
    </span>
  );
  const now = unit.humidityPercent != null ? t("trayDialog.dryNow", { humidity: unit.humidityPercent, temp: Math.round(unit.temperatureC ?? 0) }) : undefined;
  const failure = failed && (
    <p role="alert" className="m-0 -mt-2 text-[13px] text-status-alert">
      {t("printerDialog.failedGeneric")}
    </p>
  );

  if (unit.drying) {
    return (
      <Dialog
        open={open}
        onOpenChange={(o) => !o && onClose()}
        title={header}
        width={440}
        actions={
          <>
            <Button onClick={onClose}>{t("trayDialog.close")}</Button>
            <Button variant="danger" disabled={busy || !spec} onClick={() => void send({ unit: unit.unit, stop: true })}>
              {t("trayDialog.stopDry")}
            </Button>
          </>
        }
      >
        <div className="flex flex-col">
          <Row label={t("trayDialog.drying")}>{unit.drying.remainingSeconds != null ? `${t("trayDialog.left")} ${formatDuration(unit.drying.remainingSeconds)}` : "—"}</Row>
          <Row label={t("trayDialog.target")}>{`${Math.round(unit.drying.targetC)}°C`}</Row>
          {unit.humidityPercent != null && <Row label={t("trayDialog.current")}>{`${unit.humidityPercent}%`}</Row>}
        </div>
        {failure}
      </Dialog>
    );
  }

  const pick = (m: Material) => {
    setMaterial(m);
    setTemp(Math.min(MATERIALS[m], max));
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) pick(material);
        else onClose();
      }}
      title={header}
      description={now}
      width={440}
      actions={
        <>
          <Button onClick={onClose}>{t("trayDialog.cancel")}</Button>
          <Button variant="ink" disabled={busy || !spec?.enabled} onClick={() => void send({ unit: unit.unit, material, temperatureC: Math.min(temp, max), hours, rotate })}>
            {t("trayDialog.startDry")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3.5">
        <span className="text-[13px]/[18px] font-semibold text-muted-foreground">{t("trayDialog.material")}</span>
        <span role="radiogroup" className="inline-flex gap-0.5 self-start rounded-full bg-muted p-[3px]">
          {(Object.keys(MATERIALS) as Material[]).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={material === m}
              onClick={() => pick(m)}
              className={cn("inline-flex h-[30px] items-center rounded-full px-3.5 text-sm font-semibold", material === m ? "bg-neutral-200 text-foreground dark:bg-neutral-700" : "text-foreground-2")}
            >
              {m}
            </button>
          ))}
        </span>
      </div>
      <div className="flex flex-col gap-3.5">
        <span className="flex items-baseline justify-between">
          <span className="text-[13px]/[18px] font-semibold text-muted-foreground">{t("trayDialog.temperature")}</span>
          <span className="text-sm">{t("trayDialog.maxTemp", { value: max })}</span>
        </span>
        <Stepper value={Math.min(temp, max)} unit={"°C"} onChange={setTemp} min={30} max={max} lessLabel={t("trayDialog.less")} moreLabel={t("trayDialog.more")} />
      </div>
      <div className="flex flex-col gap-3.5">
        <span className="text-[13px]/[18px] font-semibold text-muted-foreground">{t("trayDialog.hours")}</span>
        <Stepper value={hours} unit={t("trayDialog.hourUnit")} onChange={setHours} min={1} max={24} lessLabel={t("trayDialog.less")} moreLabel={t("trayDialog.more")} />
      </div>
      <label className="flex cursor-pointer items-center gap-2.5 text-sm">
        <Checkbox checked={rotate} onChange={setRotate} label={t("trayDialog.rotate")} />
        <span>{t("trayDialog.rotate")}</span>
      </label>
      {printing && <p className="m-0 -mt-2 text-[13px] text-muted-foreground">{t("trayDialog.printingLimit", { value: PRINTING_MAX })}</p>}
      {failure}
    </Dialog>
  );
}
