import type { components } from "@platerelay/shared/api";
import { AlignLeft, ChevronDown, Circle, CircleDot, Copy, GripHorizontal, Hash, type LucideIcon, Plus, Square, SquareCheck, Trash2, Type, X } from "lucide-react";
import { type DragEvent, useEffect, useState } from "react";
import { ConsolePage } from "@/components/ConsolePage";
import { UnsavedBar } from "@/components/console/admin";
import { PageHeader } from "@/components/PageHeader";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { LoadFailed } from "@/components/ui/states";
import { Switch } from "@/components/ui/switch";
import { useAdminT } from "@/i18n/admin";
import { api, idempotencyKey } from "@/lib/api";
import { attempt } from "@/lib/problem";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { toast } from "@/lib/toast";
import { ok, useLoad } from "@/lib/useLoad";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { DESKTOP } from "@/shells/ApplicantShell";

/*
 * The questions applicants answer when they submit. Click a question to edit it in place: its title,
 * type, options and whether it must be answered. Drag the handle to reorder. Changes are kept on the
 * page until saved; saving makes a new version, and orders already submitted keep the one they used.
 */

type FormField = components["schemas"]["FormField"];
type FieldType = components["schemas"]["FormFieldType"];

const TYPES: FieldType[] = ["TEXT", "TEXTAREA", "SINGLE", "MULTI", "NUMBER"];
const ICON: Record<FieldType, LucideIcon> = { TEXT: Type, TEXTAREA: AlignLeft, SINGLE: CircleDot, MULTI: SquareCheck, NUMBER: Hash };
const CHOICE: FieldType[] = ["SINGLE", "MULTI"];
const TEXT_TYPES: FieldType[] = ["TEXT", "TEXTAREA"];

const newId = () => `q_${Math.random().toString(36).slice(2, 10)}`;

/** A field turned into another type keeps only what that type uses. */
function retype(field: FormField, type: FieldType): FormField {
  const { options, minLength, maxLength, min, max, placeholder, ...rest } = field;
  return {
    ...rest,
    type,
    ...(CHOICE.includes(type) ? { options: options?.length ? options : [""] } : {}),
    ...(TEXT_TYPES.includes(type) ? { minLength, maxLength } : {}),
    ...(type === "NUMBER" ? { min, max } : {}),
    ...(CHOICE.includes(type) || placeholder == null ? {} : { placeholder }),
  };
}

/** How many questions differ from the saved form: added, removed, changed or moved. */
function changes(saved: FormField[], draft: FormField[]): number {
  const before = new Map(saved.map((f, i) => [f.id, { f: JSON.stringify(f), i }]));
  let n = saved.filter((f) => !draft.some((d) => d.id === f.id)).length;
  draft.forEach((d, i) => {
    const was = before.get(d.id);
    if (!was || was.f !== JSON.stringify(d) || was.i !== i) n += 1;
  });
  return n;
}

export function FormPage() {
  const { t } = useAdminT();
  const desktop = useMedia(DESKTOP);
  const form = useLoad(() => ok(api.GET("/form")), []);
  const [draft, setDraft] = useState<FormField[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState(false);

  /* The draft starts from each version the panel returns (first load, and after a save). */
  const versionId = form.data?.versionId;
  useEffect(() => {
    if (form.data) setDraft(form.data.fields);
  }, [versionId]);

  const fields = draft ?? [];
  const count = form.data && draft ? changes(form.data.fields, draft) : 0;
  const update = (id: string, change: (f: FormField) => FormField) => setDraft((list) => (list ?? []).map((f) => (f.id === id ? change(f) : f)));
  const add = (type: FieldType) => {
    const field = retype({ id: newId(), label: "", type, required: false }, type);
    setDraft((list) => [...(list ?? []), field]);
    setSelected(field.id);
  };
  const duplicate = (field: FormField) => {
    const copy = { ...field, id: newId() };
    setDraft((list) => {
      const next = [...(list ?? [])];
      next.splice(next.findIndex((f) => f.id === field.id) + 1, 0, copy);
      return next;
    });
    setSelected(copy.id);
  };
  const remove = (id: string) => setDraft((list) => (list ?? []).filter((f) => f.id !== id));
  const drop = (target: string) => {
    if (!dragging || dragging === target) return setDragging(null);
    setDraft((list) => {
      const next = [...(list ?? [])];
      const from = next.findIndex((f) => f.id === dragging);
      const [moved] = next.splice(from, 1);
      next.splice(next.findIndex((f) => f.id === target) + (from <= next.findIndex((f) => f.id === target) ? 1 : 0), 0, moved);
      return next;
    });
    setDragging(null);
  };

  const save = async () => {
    if (!form.data || !draft) return;
    if (draft.some((f) => !f.label.trim())) return toast.failed(t("form.needLabel"));
    const cleaned = draft.map((f) => ({ ...f, label: f.label.trim(), ...(f.options ? { options: f.options.map((o) => o.trim()).filter(Boolean) } : {}) }));
    if (cleaned.some((f) => CHOICE.includes(f.type) && !f.options?.length)) return toast.failed(t("form.needOptions"));
    setBusy(true);
    const r = await attempt(api.PUT("/form", { params: { header: { "Idempotency-Key": idempotencyKey() } }, body: { basedOnVersionId: form.data.versionId, fields: cleaned } }));
    setBusy(false);
    if (!r.ok) {
      /* Someone else saved first. Loading their version drops these edits, so the person decides when. */
      if (r.failure.code === "VERSION_CONFLICT") setConflict(true);
      else toast.failed(t("error.OTHER"));
      return;
    }
    toast.success(t("form.saved"));
    form.reload();
  };

  return (
    <ConsolePage wide>
      <div className={cn("flex w-full flex-col", desktop ? "min-h-[calc(100dvh-64px)] max-w-[960px] gap-6" : "min-h-[calc(100dvh-140px)] gap-4")}>
        <PageHeader title={t("form.title")} compact={!desktop} />
        {form.failed && !form.data ? (
          <LoadFailed title={t("form.loadFailed")} error={form.error} onRetry={form.reload} />
        ) : (
          <div className="rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)]">
            {fields.length === 0 && draft && <p className="m-0 py-10 text-center text-sm text-muted-foreground">{t("form.empty")}</p>}
            <ol className="m-0 list-none p-0">
              {fields.map((field, i) => (
                <li
                  key={field.id}
                  onDragOver={(e: DragEvent) => dragging && e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    drop(field.id);
                  }}
                  className={cn("shadow-[0_1px_0_var(--border)]", dragging === field.id && "opacity-50")}
                >
                  {selected === field.id ? (
                    <Editor
                      field={field}
                      index={i}
                      phone={!desktop}
                      onChange={(f) => update(field.id, () => f)}
                      onDuplicate={() => duplicate(field)}
                      onRemove={() => remove(field.id)}
                      onDragStart={() => setDragging(field.id)}
                      onDragEnd={() => setDragging(null)}
                    />
                  ) : (
                    <button type="button" onClick={() => setSelected(field.id)} className={cn("flex w-full flex-col gap-3 text-left", desktop ? "px-7 py-5" : "px-4 py-4")}>
                      <Preview field={field} index={i} />
                    </button>
                  )}
                </li>
              ))}
            </ol>
            <DropdownMenu>
              <DropdownMenuTrigger className="flex h-14 w-full items-center justify-center gap-2 text-sm font-semibold">
                <Plus className="size-4" />
                {t("form.addQuestion")}
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" className="grid w-80 grid-cols-2 gap-1 p-2">
                {TYPES.map((type) => {
                  const Icon = ICON[type];
                  return (
                    <DropdownMenuItem key={type} onSelect={() => add(type)}>
                      <Icon />
                      {t(`form.type.${type}`)}
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
        <UnsavedBar count={count} busy={busy} onDiscard={() => setDraft(form.data?.fields ?? null)} onSave={() => void save()} />
      </div>
      <Dialog
        open={conflict}
        onOpenChange={setConflict}
        role="alertdialog"
        sheet={!desktop}
        title={t("form.conflict")}
        description={t("form.conflictBody")}
        actions={
          <>
            <Button variant="soft" size="lg" onClick={() => setConflict(false)}>
              {t("leave.stay")}
            </Button>
            <Button
              variant="danger"
              size="lg"
              onClick={() => {
                setConflict(false);
                form.reload();
              }}
            >
              {t("form.loadLatest")}
            </Button>
          </>
        }
      />
    </ConsolePage>
  );
}

const REQUIRED_MARK = "*";
const numberOf = (i: number) => `${i + 1}.`;

/** A question as the applicant will see it. */
function Preview({ field, index }: { field: FormField; index: number }) {
  const { t } = useAdminT();
  const box = "block w-full rounded-[10px] shadow-[inset_0_0_0_1px_var(--input)] px-3 py-2.5 text-sm text-faint";
  return (
    <>
      <span className="flex items-baseline gap-2 text-sm font-semibold">
        <span className="font-normal text-muted-foreground">{numberOf(index)}</span>
        {field.label || <span className="text-muted-foreground">{t("form.untitled")}</span>}
        {field.required && <span className="text-status-alert">{REQUIRED_MARK}</span>}
      </span>
      <span className="flex flex-col gap-2 pl-6">
        {CHOICE.includes(field.type) ? (
          (field.options ?? []).map((o, i) => (
            <span key={i} className="flex items-center gap-2.5 text-sm">
              {field.type === "SINGLE" ? <Circle className="size-[18px] text-muted-foreground" /> : <Square className="size-[18px] text-muted-foreground" />}
              {o}
            </span>
          ))
        ) : (
          <span className={cn(box, field.type === "TEXTAREA" ? "h-20" : "h-10")}>{field.placeholder}</span>
        )}
      </span>
    </>
  );
}

function Editor({
  field,
  index,
  phone,
  onChange,
  onDuplicate,
  onRemove,
  onDragStart,
  onDragEnd,
}: {
  field: FormField;
  index: number;
  phone: boolean;
  onChange: (f: FormField) => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onDragStart: () => void;
  onDragEnd: () => void;
}) {
  const { t } = useAdminT();
  const Icon = ICON[field.type];
  const options = field.options ?? [];
  const setOption = (i: number, v: string) => onChange({ ...field, options: options.map((o, j) => (j === i ? v : o)) });
  return (
    <div className={cn("relative flex flex-col gap-4 bg-card shadow-[inset_4px_0_0_var(--foreground),0_8px_24px_rgba(0,0,0,.08)]", phone ? "px-4 pt-6 pb-3" : "px-7 pt-7 pb-4")}>
      <span
        draggable
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = "move";
          onDragStart();
        }}
        onDragEnd={onDragEnd}
        aria-label={t("form.drag")}
        className="absolute top-1 left-1/2 grid h-5 w-10 -translate-x-1/2 cursor-grab place-items-center text-muted-foreground"
      >
        <GripHorizontal className="size-4" />
      </span>
      <div className={cn("flex gap-3", phone ? "flex-col" : "items-center")}>
        <span className="flex min-w-0 flex-1 items-baseline gap-2">
          <span className="text-sm text-muted-foreground">{numberOf(index)}</span>
          <input
            aria-label={t("form.label")}
            autoFocus={!field.label}
            value={field.label}
            placeholder={t("form.untitled")}
            onChange={(e) => onChange({ ...field, label: e.target.value })}
            className="h-9 min-w-0 flex-1 border-b border-border-strong bg-transparent text-sm font-semibold outline-none placeholder:font-normal placeholder:text-faint focus:border-foreground"
          />
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger className="inline-flex h-9 w-fit items-center gap-2 rounded-[10px] px-3 text-sm font-semibold shadow-[inset_0_0_0_1px_var(--input)]">
            <Icon className="size-4 text-muted-foreground" />
            {t(`form.type.${field.type}`)}
            <ChevronDown className="ml-3 size-4 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {TYPES.map((type) => {
              const I = ICON[type];
              return (
                <DropdownMenuItem key={type} onSelect={() => onChange(retype(field, type))}>
                  <I />
                  {t(`form.type.${type}`)}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {CHOICE.includes(field.type) ? (
        <div className="flex flex-col gap-1 pl-6">
          {options.map((o, i) => (
            <span key={i} className="flex h-9 items-center gap-2.5">
              {field.type === "SINGLE" ? <Circle className="size-[18px] flex-none text-muted-foreground" /> : <Square className="size-[18px] flex-none text-muted-foreground" />}
              <input
                aria-label={t("form.option", { n: i + 1 })}
                value={o}
                placeholder={t("form.option", { n: i + 1 })}
                onChange={(e) => setOption(i, e.target.value)}
                className="h-8 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-faint focus:border-b focus:border-foreground"
              />
              <button type="button" aria-label={t("form.removeOption")} onClick={() => onChange({ ...field, options: options.filter((_, j) => j !== i) })} className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted">
                <X className="size-4" />
              </button>
            </span>
          ))}
          <button type="button" onClick={() => onChange({ ...field, options: [...options, ""] })} className="flex h-9 w-fit items-center gap-2.5 text-sm text-muted-foreground hover:text-foreground">
            <Plus className="size-[18px]" />
            {t("form.addOption")}
          </button>
        </div>
      ) : (
        <div className="pl-6">
          <span className={cn("block w-full rounded-[10px] px-3 py-2.5 text-sm text-faint shadow-[inset_0_0_0_1px_var(--input)]", field.type === "TEXTAREA" ? "h-20" : "h-10")}>{field.placeholder}</span>
        </div>
      )}
      <div className="flex items-center justify-end gap-3">
        <label className="flex items-center gap-2 text-sm">
          {t("form.required")}
          <Switch checked={field.required} onChange={(required) => onChange({ ...field, required })} label={t("form.required")} />
        </label>
        <i className="h-5 w-px bg-border" />
        <button type="button" aria-label={t("form.duplicate")} onClick={onDuplicate} className="grid size-9 place-items-center rounded-full text-foreground-2 hover:bg-muted">
          <Copy className="size-[18px]" />
        </button>
        <button type="button" aria-label={t("form.remove")} onClick={onRemove} className="grid size-9 place-items-center rounded-full text-foreground-2 hover:bg-muted">
          <Trash2 className="size-[18px]" />
        </button>
      </div>
    </div>
  );
}
