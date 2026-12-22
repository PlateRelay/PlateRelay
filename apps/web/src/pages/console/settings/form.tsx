import type { components } from "@platerelay/shared/api";
import { ChevronDown, Lock, Undo2 } from "lucide-react";
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from "react";
import { UnsavedBar } from "@/components/console/admin";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useSettingsT } from "@/i18n/settings";
import { api, idempotencyKey } from "@/lib/api";
import { attempt, type Failure } from "@/lib/problem";
import { toast } from "@/lib/toast";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { DESKTOP } from "@/shells/ApplicantShell";

/*
 * The parts every settings section is built from. A section is edited as a whole: rows change a
 * draft, a bar at the foot counts what differs from the saved values, and saving shows each change
 * before and after, then sends the whole section with its version.
 */

export type SectionData = components["schemas"]["SettingsSection"];
export type SectionName = SectionData["section"];
export type Values = Record<string, unknown>;
type Secret = SectionData["secrets"][string];

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

interface Described {
  label: string;
  show: (v: unknown) => string;
}
interface Editor {
  draft: Values;
  saved: Values;
  defaults: Values;
  set: (key: string, value: unknown) => void;
  reset: (key: string) => void;
  describe: (key: string, d: Described) => void;
  setBad: (key: string, bad: boolean) => void;
  /** Goes up when edits are thrown away, so boxes holding text that never reached the draft show the draft again. */
  resets: number;
  phone: boolean;
}
const EditorContext = createContext<Editor | null>(null);
export function useEditor(): Editor {
  const e = useContext(EditorContext);
  if (!e) throw new Error("useEditor outside a SectionEditor");
  return e;
}

/** What went wrong when saving a section, as one line for a toast. */
export function saveFailure(f: Failure, t: ReturnType<typeof useSettingsT>["t"]): string {
  if (f.code === "VERSION_CONFLICT") return t("conflict");
  if (f.code === "QUEUE_NOT_EMPTY") return t("queueNotEmpty");
  if (f.code === "VALIDATION_FAILED" || f.code === "RULE_VIOLATION") return t("invalid");
  return t("error");
}

/** Sends a whole section; drawers that edit part of a section use it directly. */
export async function saveSection(section: SectionData, values: Values, secrets?: Record<string, string>) {
  return attempt(
    api.PUT("/settings/{section}", {
      params: { path: { section: section.section }, header: { "Idempotency-Key": idempotencyKey() } },
      body: { version: section.version, values, ...(secrets && Object.keys(secrets).length ? { secrets } : {}), confirm: "true" },
    }),
  );
}

/** The section as the panel has it now, after someone else saved it first. */
export async function freshSection(name: SectionName): Promise<SectionData | undefined> {
  const r = await attempt(api.GET("/settings"));
  return r.ok ? r.data.items.find((s) => s.section === name) : undefined;
}

export function SectionEditor({ data, onSaved, children }: { data: SectionData; onSaved: (s: SectionData) => void; children: ReactNode }) {
  const { t } = useSettingsT();
  const phone = !useMedia(DESKTOP);
  const [draft, setDraft] = useState<Values>(data.values);
  const [bad, setBadKeys] = useState<Record<string, boolean>>({});
  const [resets, setResets] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const described = useRef<Record<string, Described>>({});
  /* When the saved values change (a drawer saved, or someone else did), edits not yet saved are kept on top of them. */
  const base = useRef(data.values);
  const ownSave = useRef(false);
  useEffect(() => {
    const before = base.current;
    base.current = data.values;
    /* After this page's own save, what the panel kept is the draft (it may have tidied a value). */
    if (ownSave.current) {
      ownSave.current = false;
      setDraft(data.values);
      return;
    }
    setDraft((d) => {
      const next: Values = { ...data.values };
      for (const k of Object.keys(d)) if (!same(d[k], before[k])) next[k] = d[k];
      return next;
    });
  }, [data]);
  const changed = Object.keys(draft).filter((k) => !same(draft[k], data.values[k]));
  const editor: Editor = {
    draft,
    saved: data.values,
    defaults: data.defaults,
    set: (k, v) => setDraft((d) => ({ ...d, [k]: v })),
    reset: (k) => {
      setDraft((d) => ({ ...d, [k]: data.values[k] }));
      setBadKeys((b) => ({ ...b, [k]: false }));
      setResets((n) => n + 1);
    },
    describe: (k, d) => {
      described.current[k] = d;
    },
    setBad: (k, b) => setBadKeys((x) => (x[k] === b ? x : { ...x, [k]: b })),
    resets,
    phone,
  };
  const save = async () => {
    setBusy(true);
    const r = await saveSection(data, draft);
    setBusy(false);
    setConfirming(false);
    if (!r.ok) {
      toast.failed(saveFailure(r.failure, t));
      if (r.failure.code === "VERSION_CONFLICT") {
        const fresh = await freshSection(data.section);
        if (fresh) onSaved(fresh);
      }
      return;
    }
    toast.success(t("saved"));
    ownSave.current = true;
    onSaved(r.data);
  };
  const ask = () => {
    if (Object.values(bad).some(Boolean)) toast.failed(t("invalid"));
    else setConfirming(true);
  };
  const show = (k: string, v: unknown) => described.current[k]?.show(v) ?? String(v);
  return (
    <EditorContext.Provider value={editor}>
      <div className={cn("flex flex-1 flex-col", phone ? "gap-4" : "gap-4")}>
        {children}
        <UnsavedBar count={changed.length} busy={busy} onDiscard={() => (setDraft(data.values), setBadKeys({}), setResets((n) => n + 1))} onSave={ask} />
      </div>
      <Dialog
        open={confirming}
        onOpenChange={(o) => !o && !busy && setConfirming(false)}
        title={t("confirm.title")}
        width={480}
        actions={
          <>
            <Button variant="soft" onClick={() => setConfirming(false)} disabled={busy}>
              {t("cancel")}
            </Button>
            <Button variant="ink" pending={busy} onClick={() => void save()}>
              {t("confirm.ok")}
            </Button>
          </>
        }
      >
        <div className="overflow-hidden rounded-xl shadow-[inset_0_0_0_1px_var(--border)]">
          <div className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)] gap-3 px-3.5 py-2.5 text-xs font-semibold text-muted-foreground shadow-[0_1px_0_var(--border)]">
            <span>{t("confirm.item")}</span>
            <span>{t("confirm.before")}</span>
            <span>{t("confirm.after")}</span>
          </div>
          <div className="max-h-[50dvh] overflow-y-auto">
            {changed.map((k) => (
              <div key={k} className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)] gap-3 px-3.5 py-3 text-sm [&+&]:shadow-[0_-1px_0_var(--border)]">
                <span className="break-words">{described.current[k]?.label ?? k}</span>
                <span className="break-words text-muted-foreground">{show(k, data.values[k])}</span>
                <span className="font-semibold break-words">{show(k, draft[k])}</span>
              </div>
            ))}
          </div>
        </div>
      </Dialog>
    </EditorContext.Provider>
  );
}

/** A white card with a title and rows divided by lines. */
export function Card({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  const phone = !useMedia(DESKTOP);
  return (
    <section className="overflow-hidden rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)]">
      <header className={cn("flex min-h-14 items-center justify-between gap-3 shadow-[0_1px_0_var(--border)]", phone ? "px-4" : "px-6")}>
        <h2 className="m-0 text-base font-bold">{title}</h2>
        {action}
      </header>
      <div className="flex flex-col [&>*+*]:shadow-[0_-1px_0_var(--border)]">{children}</div>
    </section>
  );
}

/** A small grey heading between rows of one card. */
export function SubHead({ children }: { children: string }) {
  const phone = !useMedia(DESKTOP);
  return <div className={cn("bg-background/40 py-2.5 text-xs font-semibold text-muted-foreground", phone ? "px-4" : "px-6")}>{children}</div>;
}

export function Tag({ children }: { children: string }) {
  return <span className="inline-flex h-5 flex-none items-center rounded-full px-2 text-[11px] font-medium text-foreground-2 shadow-[inset_0_0_0_1px_var(--input)]">{children}</span>;
}

function ModifiedPill() {
  const { t } = useSettingsT();
  return <span className="inline-flex h-5 flex-none items-center rounded-full bg-muted px-2 text-[11px] font-semibold text-foreground-2">{t("modified")}</span>;
}

/** One setting: its name (with tags), a grey line for the default and range, and the control on the right. */
export function Row({ k, label, tag, hint, control, below, stack = false }: { k?: string; label: string; tag?: string; hint?: ReactNode; control?: ReactNode; below?: ReactNode; stack?: boolean }) {
  const { t } = useSettingsT();
  const ctx = useContext(EditorContext);
  const modified = k && ctx ? !same(ctx.draft[k], ctx.saved[k]) : false;
  const phone = ctx?.phone ?? false;
  const reset = modified && ctx && k && (
    <button type="button" aria-label={t("reset")} title={t("reset")} onClick={() => ctx.reset(k)} className="grid size-8 flex-none place-items-center rounded-full text-foreground-2 hover:bg-muted">
      <Undo2 className="size-4" />
    </button>
  );
  const onRight = control && !(phone && stack);
  return (
    <div className={cn("flex flex-col gap-3", phone ? "px-4 py-3.5" : "px-6 py-3.5")}>
      <div className="flex min-h-9 items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold">
            {label}
            {tag && <Tag>{tag}</Tag>}
            {modified && <ModifiedPill />}
          </span>
          {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
        </div>
        {onRight && reset}
        {onRight && control}
      </div>
      {control && !onRight && (
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">{control}</div>
          {reset}
        </div>
      )}
      {below}
    </div>
  );
}

/** "默认 3 · 范围 1–20，0 为不限" */
export function useHint() {
  const { t } = useSettingsT();
  return ({ def, min, max, note }: { def?: string; min?: number | string; max?: number | string; note?: string }) => {
    const parts: string[] = [];
    if (def !== undefined) parts.push(t("defaultIs", { value: def }));
    const range = min !== undefined && max !== undefined ? t("range", { min, max }) : null;
    if (range) parts.push(note ? `${range}，${note}` : range);
    else if (note) parts.push(note);
    return parts.join(" · ");
  };
}

const field = "h-9 rounded-[10px] bg-card text-sm shadow-[inset_0_0_0_1px_var(--input)] outline-none focus-within:shadow-[inset_0_0_0_1.5px_var(--foreground)]";

/** A number box with its unit inside on the right; refuses values outside the range. */
export function NumberBox({
  value,
  onChange,
  min,
  max,
  unit,
  integer = true,
  zeroText,
  label,
  width = 140,
  onBad,
}: {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  unit?: string;
  integer?: boolean;
  zeroText?: string;
  label: string;
  width?: number;
  onBad?: (bad: boolean) => void;
}) {
  const shown = (v: number) => (v === 0 && zeroText ? "" : String(v));
  const [text, setText] = useState(shown(value));
  const [bad, setBad] = useState(false);
  useEffect(() => {
    setText((cur) => (Number(cur || 0) === value ? cur : shown(value)));
  }, [value]);
  const resets = useContext(EditorContext)?.resets ?? 0;
  const firstReset = useRef(resets);
  useEffect(() => {
    if (resets === firstReset.current) return;
    setText(shown(value));
    setBad(false);
    onBad?.(false);
  }, [resets]);
  const change = (s: string) => {
    setText(s);
    const n = s.trim() === "" && zeroText ? 0 : Number(s);
    const wrong = s.trim() === "" ? !zeroText : !Number.isFinite(n) || n < min || n > max || (integer && !Number.isInteger(n));
    setBad(wrong);
    onBad?.(wrong);
    if (!wrong) onChange(n);
  };
  return (
    <span className={cn(field, "flex items-center gap-1 px-3", bad && "shadow-[inset_0_0_0_1.5px_var(--status-alert)]")} style={{ width }}>
      <input
        inputMode={integer ? "numeric" : "decimal"}
        aria-label={label}
        aria-invalid={bad || undefined}
        value={text}
        placeholder={zeroText}
        onChange={(e) => change(e.target.value)}
        className="h-full min-w-0 flex-1 bg-transparent font-semibold tabular-nums outline-none placeholder:font-semibold placeholder:text-foreground"
      />
      {unit && <span className="flex-none text-sm text-muted-foreground">{unit}</span>}
    </span>
  );
}

export function SelectBox<V extends string>({ value, onChange, options, label, width = 200, full = false }: { value: V; onChange: (v: V) => void; options: [V, string][]; label: string; width?: number; full?: boolean }) {
  return (
    <span className="relative flex" style={full ? undefined : { width }}>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as V)} className={cn(field, "w-full appearance-none pr-9 pl-3.5 font-semibold")}>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
    </span>
  );
}

export function Segmented<V extends string>({ value, onChange, options, label }: { value: V; onChange: (v: V) => void; options: [V, string][]; label: string }) {
  return (
    <span role="radiogroup" aria-label={label} className="inline-flex h-9 flex-none items-center rounded-full bg-muted p-0.5">
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={cn("h-8 rounded-full px-3.5 text-sm font-semibold", value === v ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
        >
          {text}
        </button>
      ))}
    </span>
  );
}

export function TextBox({ value, onChange, label, width = 320, mono = false, placeholder }: { value: string; onChange: (v: string) => void; label: string; width?: number; mono?: boolean; placeholder?: string }) {
  return (
    <span className={cn(field, "flex items-center px-3.5")} style={{ width }}>
      <input aria-label={label} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={cn("h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-faint", mono && "font-mono")} />
    </span>
  );
}

/* Rows bound to one key of the section being edited. */

export function NumberRow({
  k,
  label,
  min,
  max,
  unit,
  integer,
  zeroText,
  tag,
  note,
}: {
  k: string;
  label: string;
  min: number;
  max: number;
  unit?: string;
  integer?: boolean;
  zeroText?: string;
  tag?: string;
  note?: string;
}) {
  const e = useEditor();
  const hint = useHint();
  const fmt = (v: unknown) => (v === 0 && zeroText ? zeroText : `${String(v)}${unit ? ` ${unit}` : ""}`);
  e.describe(k, { label, show: fmt });
  return (
    <Row
      k={k}
      label={label}
      tag={tag}
      hint={hint({ def: fmt(e.defaults[k]), min, max, note })}
      control={<NumberBox value={e.draft[k] as number} onChange={(v) => e.set(k, v)} min={min} max={max} unit={unit} integer={integer} zeroText={zeroText} label={label} width={e.phone ? 112 : 140} onBad={(b) => e.setBad(k, b)} />}
    />
  );
}

export function SwitchRow({ k, label, tag, note, values }: { k: string; label: string; tag?: string; note?: string; values?: [string, string] }) {
  const { t } = useSettingsT();
  const e = useEditor();
  const hint = useHint();
  const isOn = (v: unknown) => (values ? v === values[0] : v === true);
  const fmt = (v: unknown) => t(isOn(v) ? "on" : "off");
  e.describe(k, { label, show: fmt });
  return (
    <Row
      k={k}
      label={label}
      tag={tag}
      hint={hint({ def: fmt(e.defaults[k]), note })}
      control={<Switch label={label} checked={isOn(e.draft[k])} onChange={(on) => e.set(k, values ? values[on ? 0 : 1] : on)} />}
    />
  );
}

export function SelectRow({ k, label, options, tag, note, width }: { k: string; label: string; options: [string, string][]; tag?: string; note?: string; width?: number }) {
  const e = useEditor();
  const hint = useHint();
  const fmt = (v: unknown) => options.find(([o]) => o === v)?.[1] ?? String(v);
  e.describe(k, { label, show: fmt });
  return (
    <Row
      k={k}
      label={label}
      tag={tag}
      stack
      hint={hint({ def: fmt(e.defaults[k]), note })}
      control={<SelectBox value={e.draft[k] as string} onChange={(v) => e.set(k, v)} options={options} label={label} full={e.phone} width={width} />}
    />
  );
}

export function SegmentRow({ k, label, options, note }: { k: string; label: string; options: [string, string][]; note?: string }) {
  const e = useEditor();
  const hint = useHint();
  const fmt = (v: unknown) => options.find(([o]) => o === v)?.[1] ?? String(v);
  e.describe(k, { label, show: fmt });
  return <Row k={k} label={label} hint={hint({ def: fmt(e.defaults[k]), note })} control={<Segmented value={e.draft[k] as string} onChange={(v) => e.set(k, v)} options={options} label={label} />} />;
}

export function TextRow({ k, label, width, note }: { k: string; label: string; width?: number; note?: string }) {
  const e = useEditor();
  const hint = useHint();
  e.describe(k, { label, show: (v) => String(v ?? "") });
  const def = String(e.defaults[k] ?? "");
  return (
    <Row
      k={k}
      label={label}
      stack
      hint={hint({ def: def || undefined, note })}
      control={<TextBox value={String(e.draft[k] ?? "")} onChange={(v) => e.set(k, v)} label={label} width={e.phone ? undefined : width} />}
    />
  );
}

/* Secrets are never sent back: the box shows whether one is set and the last four characters, and 替换 opens it for a new value. */
export function SecretBox({ secret, value, onChange, label }: { secret: Secret | undefined; value: string | undefined; onChange: (v: string | undefined) => void; label: string }) {
  const { t } = useSettingsT();
  if (secret?.fromEnv) {
    return (
      <span className={cn(field, "flex items-center gap-2 bg-muted/50 px-3.5 text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)]")}>
        <Lock className="size-4" />
        {t("set")}
      </span>
    );
  }
  if (value !== undefined || !secret?.set) {
    return (
      <span className={cn(field, "flex items-center px-3.5")}>
        <input type="password" autoComplete="new-password" aria-label={label} value={value ?? ""} onChange={(e) => onChange(e.target.value)} className="h-full min-w-0 flex-1 bg-transparent font-mono outline-none" />
      </span>
    );
  }
  return (
    <span className={cn(field, "flex items-center gap-2 pr-1 pl-3.5")}>
      <Lock className="size-4 flex-none text-muted-foreground" />
      <span className="min-w-0 flex-1 truncate font-mono text-sm">{secret.hint ? `••••${secret.hint}` : t("set")}</span>
      <button type="button" onClick={() => onChange("")} className="h-7 flex-none rounded-lg bg-muted/60 px-3 text-sm font-semibold hover:bg-muted">
        {t("replace")}
      </button>
    </span>
  );
}

/** A secret's label line: "Client Secret · 更新于 11/18" or "密码 · 由环境变量提供". */
export function secretAside(secret: Secret | undefined, t: ReturnType<typeof useSettingsT>["t"]): string | undefined {
  if (secret?.fromEnv) return t("fromEnv");
  if (secret?.updatedAt) {
    const d = new Date(secret.updatedAt);
    return t("updatedOn", { date: `${d.getMonth() + 1}/${d.getDate()}` });
  }
  return undefined;
}

/** A labelled field inside a drawer, with grey text after the label. */
export function DrawerField({ label, aside, children, className }: { label: string; aside?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("flex min-w-0 flex-col gap-2", className)}>
      <span className="text-sm font-semibold">
        {label}
        {aside && <span className="font-normal text-muted-foreground"> · {aside}</span>}
      </span>
      {children}
    </label>
  );
}

/** A plain text input for drawers, as tall as the other drawer controls. */
export function DrawerInput({ value, onChange, mono = false, placeholder, type = "text", readOnly = false }: { value: string; onChange?: (v: string) => void; mono?: boolean; placeholder?: string; type?: string; readOnly?: boolean }) {
  return (
    <span className={cn(field, "flex items-center px-3.5", readOnly && "bg-muted/40 shadow-[inset_0_0_0_1px_var(--border)]")}>
      <input
        type={type}
        value={value}
        readOnly={readOnly}
        placeholder={placeholder}
        onChange={(e) => onChange?.(e.target.value)}
        className={cn("h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-faint", mono && "font-mono")}
      />
    </span>
  );
}
