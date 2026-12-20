import type { components } from "@platerelay/shared/api";
import { Check, ChevronDown, CircleAlert, CircleX, File as FileIcon, FileUp, Upload, X } from "lucide-react";
import { type DragEvent, type ReactNode, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { CARD } from "@/components/order/OrderSections";
import { nozzleText } from "@/components/printer/status";
import { SliceThumb } from "@/components/SliceThumb";
import { Button } from "@/components/ui/button";
import { useApplicantT } from "@/i18n/applicant";
import { colourWord } from "@/lib/colourWord";
import { formatDuration } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { FileCheck, SubmitFile } from "./useSubmitFile";

type Plate = components["schemas"]["Plate"];
type Resources = components["schemas"]["Resources"];
type ColourPref = components["schemas"]["ColourPref"];

const mb = (bytes: number) => (bytes / 1024 / 1024).toFixed(1);
const ACCEPT = ".gcode.3mf";

/* ---- The file card: empty, sending, checking, checked, turned away. ---- */

export function FileCard({ file, limitBytes, large, onPick, onCancel }: { file: SubmitFile; limitBytes: number; large: boolean; onPick: (f: File) => void; onCancel: () => void }) {
  const { t } = useApplicantT();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const pick = () => input.current?.click();
  const limitMb = Math.round(limitBytes / 1024 / 1024);
  const hidden = (
    <input
      ref={input}
      type="file"
      accept={ACCEPT}
      hidden
      onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (f) onPick(f);
      }}
    />
  );
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    const f = e.dataTransfer.files[0];
    if (f) onPick(f);
  };
  const chooseButton = (
    <Button variant="ink" onClick={pick}>
      <FileUp />
      {t("submit.file.choose")}
    </Button>
  );

  if (file.kind === "none")
    return (
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
        className={cn(
          "flex flex-col items-center justify-center rounded-2xl border-[1.5px] border-dashed border-faint bg-card text-center transition-colors",
          large ? "h-[384px] gap-2" : "gap-3 px-6 py-6",
          over && "border-foreground bg-muted",
        )}
      >
        {hidden}
        {large ? (
          <>
            <Upload className="mb-2 size-7 text-foreground-2" strokeWidth={1.75} aria-hidden />
            <p className="m-0 text-base font-semibold">{t("submit.file.drop")}</p>
            <p className="m-0 text-xs text-muted-foreground">{t("submit.file.max", { mb: limitMb })}</p>
            <span className="mt-3">{chooseButton}</span>
          </>
        ) : (
          <>
            <span aria-hidden className="grid size-11 place-items-center rounded-full bg-muted text-foreground-2">
              <Upload className="size-5" />
            </span>
            {chooseButton}
            <p className="m-0 text-xs text-muted-foreground">{t("submit.file.accepts", { mb: limitMb })}</p>
          </>
        )}
      </div>
    );

  const failed = file.kind === "failed";
  const name = file.kind === "ready" ? file.check.fileName : file.name;
  let sub: ReactNode;
  let bar: ReactNode = null;
  if (file.kind === "uploading") {
    const seconds = Math.max(0.25, (Date.now() - file.started) / 1000);
    const percent = file.total ? Math.round((file.sent / file.total) * 100) : 0;
    sub = t("submit.file.uploading", { sent: mb(file.sent), total: mb(file.total), speed: mb(file.sent / seconds), percent });
    bar = (
      <span className="mt-3 block h-1 overflow-hidden rounded-full bg-track" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        <span className="block h-full rounded-full bg-foreground transition-[width]" style={{ width: `${percent}%` }} />
      </span>
    );
  } else if (file.kind === "checking") {
    sub = file.parsing ? t("submit.file.parsing") : t("submit.file.checking", { size: mb(file.size) });
    bar = (
      <span className="relative mt-3 block h-1 overflow-hidden rounded-full bg-track" role="progressbar">
        <span className="absolute inset-y-0 w-[35%] animate-indeterminate rounded-full bg-foreground" />
      </span>
    );
  } else if (file.kind === "ready") {
    sub = (
      <>
        {`${mb(file.check.sizeBytes)} MB · `}
        <span className="inline-flex items-center gap-1 text-status-ok">
          <Check className="size-3.5" strokeWidth={2.5} aria-hidden />
          {t("submit.file.passed")}
        </span>
      </>
    );
  } else {
    sub = (
      <span className="inline-flex items-center gap-1 text-status-alert">
        <CircleX className="size-3.5 flex-none" aria-hidden />
        {t(`submit.file.error.${file.error}`, { mb: limitMb })}
      </span>
    );
  }
  const busy = file.kind === "uploading" || file.kind === "checking";
  return (
    <div className={cn(CARD, "p-4")}>
      {hidden}
      <div className="flex items-center gap-3">
        <span aria-hidden className={cn("grid size-10 flex-none place-items-center rounded-[10px]", failed ? "bg-status-alert-surface text-status-alert" : "bg-muted text-muted-foreground")}>
          <FileIcon className="size-5" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-sm font-semibold">{name}</span>
          <span className="truncate text-[13px] text-muted-foreground">{sub}</span>
        </span>
        {busy ? (
          <button type="button" onClick={onCancel} aria-label={t("submit.file.cancel")} className="grid size-9 flex-none place-items-center rounded-full text-foreground-2 hover:bg-muted">
            <X className="size-[18px]" />
          </button>
        ) : (
          <Button variant="soft" onClick={pick}>
            {file.kind === "ready" && <FileUp />}
            {t(file.kind === "ready" ? "submit.file.replace" : "submit.file.resubmit")}
          </Button>
        )}
      </div>
      {bar}
    </div>
  );
}

/* ---- What each plate needs, worked out against what this site has. ---- */

type Hint = { tone: "warn" | "block"; text: string };
export type PlateReview = {
  blocked: boolean;
  /** The model or nozzle line is what blocks it. */
  modelBad: boolean;
  /** Per filament slot: not in the catalog (or not in that colour), or in it but not loaded. */
  filament: Record<number, "missing" | "swap" | undefined>;
  hint: Hint | null;
};

type ApplicantT = ReturnType<typeof useApplicantT>["t"];
type MainT = ReturnType<typeof useTranslation>["t"];

export function reviewPlate(plate: Plate, check: FileCheck, resources: Resources | undefined, pref: ColourPref, others: boolean, t: ApplicantT, tm: MainT): PlateReview {
  const model = plate.modelName ?? plate.modelId;
  const shortModel = model.replace(/^Bambu Lab /, "");
  const filament: PlateReview["filament"] = {};
  const block = (text: string): PlateReview => ({ blocked: true, modelBad: false, filament, hint: { tone: "block", text: others ? t("submit.hint.skipped", { reason: text }) : text } });

  const finding = check.findings.find((f) => f.severity === "REJECT" && f.plate === plate.index);
  if (finding) return block(t(`submit.finding.${finding.check}`));
  if (!plate.submittable) {
    const models = resources?.printers.filter((p) => p.modelId === plate.modelId) ?? [];
    const text = models.length ? t("submit.hint.nozzleMismatch", { model: shortModel, d: nozzleText(plate.nozzles) }) : t("submit.hint.noPrinter", { model: shortModel });
    return { ...block(text), modelBad: true };
  }

  let hint: Hint | null = null;
  if (resources) {
    const rows = resources.catalog.filter((r) => !r.hidden && (r.modelIds.length === 0 || r.modelIds.includes(plate.modelId)));
    for (const f of plate.filaments) {
      const sameMaterial = rows.filter((r) => r.type.material === f.material);
      if (sameMaterial.length === 0) {
        filament[f.slot] = "missing";
        hint ??= { tone: "warn", text: t("submit.hint.notInCatalog", { material: f.material }) };
        continue;
      }
      const word = colourWord(f.colour);
      const sameColour = sameMaterial.filter((r) => colourWord(r.colour) === word);
      if (pref !== "ANY" && sameColour.length === 0) {
        filament[f.slot] = "missing";
        hint ??= { tone: "warn", text: t("submit.hint.colourMissing", { colour: tm(`colourWord.${word}`), material: f.material }) };
        continue;
      }
      if (!(pref === "ANY" ? sameMaterial : sameColour).some((r) => r.loaded)) filament[f.slot] = "swap";
    }
  }
  return { blocked: false, modelBad: false, filament, hint };
}

export function PlateCard({ plate, review }: { plate: Plate; review: PlateReview }) {
  const { t } = useApplicantT();
  const { t: tm } = useTranslation();
  const model = plate.modelName ?? plate.modelId;
  const dual = plate.nozzles.length > 1;
  return (
    <article className={cn(CARD, "flex flex-col gap-3 p-4")}>
      <div className="flex gap-3.5">
        <SliceThumb url={plate.thumbnailUrl} colour={plate.filaments[0]?.colour ?? null} label={t("submit.plate", { n: plate.index })} className="size-[88px] rounded-xl" />
        <div className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
          <p className="m-0 flex items-baseline gap-2">
            <span className="font-bold">{t("submit.plate", { n: plate.index })}</span>
            <span className="text-xs text-muted-foreground">{`${formatDuration(plate.printSeconds)} · ${Math.round(plate.weightGrams)} g`}</span>
          </p>
          <p className={cn("m-0", review.modelBad && "text-status-alert")}>{`${model} · ${t("submit.nozzle", { d: nozzleText(plate.nozzles) })}`}</p>
          <ul className={cn("m-0 flex list-none gap-x-4 gap-y-1 p-0", dual ? "flex-col" : "flex-wrap")}>
            {plate.filaments.map((f) => {
              const nozzle = plate.nozzles.find((n) => n.extruder === f.extruder);
              const flag = review.filament[f.slot];
              return (
                <li key={f.slot} className="flex items-center gap-1.5">
                  {dual && nozzle?.side && <span className="w-5 text-xs text-muted-foreground">{t(`submit.side.${nozzle.side}`)}</span>}
                  <i aria-hidden className="size-3 flex-none rounded-full shadow-[inset_0_0_0_1px_var(--border-strong)]" style={{ background: f.colour }} />
                  <span className={cn(flag === "missing" && "font-semibold text-status-wait")}>{`${f.material} ${tm(`colourWord.${colourWord(f.colour)}`)}`}</span>
                  {flag === "swap" && <span className="ml-1 rounded-full bg-muted px-2 py-px text-xs text-muted-foreground">{t("submit.needsSwap")}</span>}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      {review.hint && (
        <p
          className={cn(
            "m-0 flex items-start gap-2 rounded-[10px] px-3 py-2.5 text-[13px]/[18px]",
            review.hint.tone === "block" ? "bg-status-alert-surface text-status-alert" : "bg-status-wait-surface text-status-wait",
          )}
        >
          {review.hint.tone === "block" ? <CircleX className="mt-px size-4 flex-none" aria-hidden /> : <CircleAlert className="mt-px size-4 flex-none" aria-hidden />}
          {review.hint.text}
        </p>
      )}
    </article>
  );
}

/* ---- What this site can print with, folded by default. ---- */

export function ResourcesCard({ resources, failed, onRetry }: { resources: Resources | undefined; failed: boolean; onRetry: () => void }) {
  const { t } = useApplicantT();
  const { t: tm } = useTranslation();
  const [open, setOpen] = useState(false);
  const catalog = resources?.catalog.filter((r) => !r.hidden) ?? [];
  return (
    <section className={cn(CARD, "overflow-hidden")}>
      <button type="button" onClick={() => resources && setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-sm font-semibold">{t("resources.title")}</span>
          <span className="text-xs text-muted-foreground">
            {resources ? t("resources.summary", { models: resources.printers.length, filaments: catalog.length }) : failed ? t("resources.loadFailed") : "\u00a0"}
          </span>
        </span>
        {failed && !resources ? (
          <Button
            variant="soft"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              onRetry();
            }}
          >
            {t("resources.retry")}
          </Button>
        ) : (
          <ChevronDown className={cn("size-5 flex-none text-foreground-2 transition-transform", open && "rotate-180")} aria-hidden />
        )}
      </button>
      {open && resources && (
        <div className="flex flex-col gap-4 px-4 pt-1 pb-4">
          <div className="flex flex-col gap-2">
            <h3 className="m-0 text-xs font-semibold text-muted-foreground">{t("resources.printers")}</h3>
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-sm">
              {resources.printers.map((p) => (
                <li key={p.modelId} className="flex items-baseline justify-between gap-3">
                  <span>{`${p.modelName} · ${t("submit.nozzle", { d: nozzleText(p.nozzles) })}`}</span>
                  <span className="flex-none text-xs text-muted-foreground">{t("resources.available", { available: p.available, count: p.count })}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="m-0 text-xs font-semibold text-muted-foreground">{t("resources.catalog")}</h3>
            <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
              {catalog.map((r) => (
                <li key={r.id} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-muted pr-2.5 pl-1.5 text-[13px]">
                  <i aria-hidden className="size-4 rounded-full shadow-[inset_0_0_0_1px_var(--border-strong)]" style={{ background: r.colour }} />
                  {`${r.type.material}${r.type.subType ? ` ${r.type.subType}` : ""} · ${r.colourName ?? tm(`colourWord.${colourWord(r.colour)}`)}`}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}

/* ---- The request: the site's own fields, then colour and build plate. ---- */

type FormField = components["schemas"]["FormField"];
export type AnswerValue = string | string[];

/** The refusal for one answer, or null when it can be sent. */
export function answerError(f: FormField, v: AnswerValue | undefined, t: ApplicantT): string | null {
  const text = typeof v === "string" ? v.trim() : "";
  const empty = Array.isArray(v) ? v.length === 0 : text === "";
  if (empty) return f.required ? t("submit.required") : null;
  if (f.type === "NUMBER") {
    const n = Number(text);
    if (!Number.isFinite(n) || (f.min !== undefined && n < f.min) || (f.max !== undefined && n > f.max)) return t("submit.outOfRange", { min: f.min ?? "−∞", max: f.max ?? "∞" });
  }
  if (f.type === "TEXT" || f.type === "TEXTAREA") {
    if (f.minLength && text.length < f.minLength) return t("submit.tooShort", { n: f.minLength });
    if (f.maxLength && text.length > f.maxLength) return t("submit.tooLong", { n: f.maxLength });
  }
  return null;
}

const boxed = "w-full rounded-xl bg-card px-3.5 text-sm shadow-[inset_0_0_0_1px_var(--input)] outline-none placeholder:text-faint focus:shadow-[inset_0_0_0_1.5px_var(--foreground)] aria-invalid:shadow-[inset_0_0_0_1.5px_var(--status-alert)]";

function Label({ id, children, required }: { id?: string; children: ReactNode; required?: boolean }) {
  return (
    <label htmlFor={id} className="text-sm font-semibold">
      {children}
      {required && <span className="ml-0.5 text-status-alert">*</span>}
    </label>
  );
}

export function AnswerField({ field: f, value, error, onChange }: { field: FormField; value: AnswerValue | undefined; error: string | null; onChange: (v: AnswerValue) => void }) {
  const id = `field-${f.id}`;
  const text = typeof value === "string" ? value : "";
  const list = Array.isArray(value) ? value : [];
  let control: ReactNode;
  if (f.type === "TEXTAREA")
    control = <textarea id={id} rows={3} value={text} placeholder={f.placeholder} aria-invalid={!!error || undefined} onChange={(e) => onChange(e.target.value)} className={cn(boxed, "min-h-[72px] resize-y py-2.5")} />;
  else if (f.type === "TEXT" || f.type === "NUMBER")
    control = <input id={id} inputMode={f.type === "NUMBER" ? "decimal" : undefined} value={text} placeholder={f.placeholder} aria-invalid={!!error || undefined} onChange={(e) => onChange(e.target.value)} className={cn(boxed, "h-11")} />;
  else
    control = (
      <div role={f.type === "SINGLE" ? "radiogroup" : "group"} aria-labelledby={id} className="flex flex-wrap gap-2">
        {(f.options ?? []).map((o) => {
          const on = f.type === "SINGLE" ? text === o : list.includes(o);
          return (
            <button
              key={o}
              type="button"
              role={f.type === "SINGLE" ? "radio" : "checkbox"}
              aria-checked={on}
              onClick={() => onChange(f.type === "SINGLE" ? o : on ? list.filter((x) => x !== o) : [...list, o])}
              className={cn("h-9 rounded-full px-3.5 text-sm", on ? "bg-primary font-semibold text-primary-foreground" : "bg-card shadow-[inset_0_0_0_1px_var(--input)] hover:bg-muted/60")}
            >
              {o}
            </button>
          );
        })}
      </div>
    );
  return (
    <div className="flex flex-col gap-2">
      <span id={f.type === "SINGLE" || f.type === "MULTI" ? id : undefined}>
        <Label id={f.type === "SINGLE" || f.type === "MULTI" ? undefined : id} required={f.required}>
          {f.label}
        </Label>
      </span>
      {f.description && <p className="m-0 -mt-1 text-xs whitespace-pre-wrap text-muted-foreground">{f.description}</p>}
      {control}
      {error && <span className="text-[13px] text-status-alert">{error}</span>}
    </div>
  );
}

export function SegmentedField<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <Label>{label}</Label>
      <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-full bg-muted p-1">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => onChange(o.value)}
            className={cn("h-9 rounded-full text-sm", value === o.value ? "bg-card font-semibold shadow-[0_1px_2px_rgb(0_0_0/0.08)]" : "text-muted-foreground hover:text-foreground")}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function SelectField({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <Label id="bed-select">{label}</Label>
      <span className="relative">
        <select id="bed-select" value={value} onChange={(e) => onChange(e.target.value)} className={cn(boxed, "h-11 appearance-none pr-10")}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-foreground-2" aria-hidden />
      </span>
    </div>
  );
}

