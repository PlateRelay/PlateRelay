import type { components } from "@platerelay/shared/api";
import { ChevronDown, ChevronRight, GripVertical, Plus } from "lucide-react";
import { Popover } from "radix-ui";
import { type DragEvent, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ColourPicker } from "@/components/ColourPicker";
import { ConsolePage } from "@/components/ConsolePage";
import { Drawer, StatePill } from "@/components/console/admin";
import { SpoolGlyph } from "@/components/dispatch/Spool";
import { PageHeader } from "@/components/PageHeader";
import { typeName } from "@/components/printer/detail/filament";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormAlert, Input } from "@/components/ui/field";
import { LoadFailed } from "@/components/ui/states";
import { Switch } from "@/components/ui/switch";
import { useAdminT } from "@/i18n/admin";
import { api, idempotencyKey } from "@/lib/api";
import { attempt } from "@/lib/problem";
import { toast } from "@/lib/toast";
import { items, useLoad } from "@/lib/useLoad";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { DESKTOP } from "@/shells/ApplicantShell";

/*
 * The filaments applicants can ask for on the submit page. Printers add what they load; people add
 * the rest by hand. Each row says whether a printer open to applicants has it loaded right now. Rows
 * are dragged into the order the submit page lists them.
 */

type Row = components["schemas"]["CatalogRow"];
type FilamentType = components["schemas"]["FilamentType"];
type Model = components["schemas"]["PrinterModel"];

const HEX = /^#[0-9A-F]{6}$/;
const DEFAULT_COLOUR = "#FFFFFF";

/** The colour's own name, or its name on the type's colour card. */
function colourLabel(row: Pick<Row, "colourName" | "colour" | "type">, lang: string): string | null {
  if (row.colourName) return row.colourName;
  const hit = row.type.colours.find((c) => c.colour === row.colour.toUpperCase());
  return hit ? (hit.names[lang] ?? Object.values(hit.names)[0] ?? null) : null;
}

export function CatalogPage() {
  const { t } = useAdminT();
  const { t: tm, i18n } = useTranslation();
  const desktop = useMedia(DESKTOP);
  const catalog = useLoad(() => items(api.GET("/catalog")), []);
  const models = useLoad(() => items(api.GET("/printer-models")), []);
  const types = useLoad(() => items(api.GET("/filament-types")), []);
  const [open, setOpen] = useState<Row | "new" | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [order, setOrder] = useState<string[] | null>(null);

  const rows = useMemo(() => {
    const list = [...(catalog.data ?? [])].sort((a, b) => a.sort - b.sort);
    if (!order) return list;
    return order.map((id) => list.find((r) => r.id === id)).filter((r): r is Row => !!r);
  }, [catalog.data, order]);
  const modelName = (id: string) => models.data?.find((m) => m.id === id)?.name ?? id;
  const modelsText = (row: Row) => (row.modelIds.length ? row.modelIds.map(modelName).join(" · ") : t("catalog.allModels"));
  const state = (row: Row) =>
    row.hidden ? <StatePill tone="idle">{t("catalog.state.hidden")}</StatePill> : row.loaded ? <StatePill tone="ok">{t("catalog.state.loaded")}</StatePill> : <StatePill tone="wait">{t("catalog.state.needed")}</StatePill>;
  const name = (row: Row) => typeName(row.type, tm);
  const sub = (row: Row) => [colourLabel(row, i18n.language), row.colour].filter(Boolean).join(" ");

  /* Dropping a row renumbers the rows whose place changed, one request each. */
  const drop = async (target: string) => {
    if (!dragging || dragging === target) return setDragging(null);
    const ids = rows.map((r) => r.id);
    ids.splice(ids.indexOf(dragging), 1);
    ids.splice(ids.indexOf(target) + (rows.findIndex((r) => r.id === dragging) < rows.findIndex((r) => r.id === target) ? 1 : 0), 0, dragging);
    setDragging(null);
    setOrder(ids);
    const changed = ids.map((id, i) => ({ row: rows.find((r) => r.id === id)!, sort: i + 1 })).filter(({ row, sort }) => row.sort !== sort);
    for (const { row, sort } of changed) {
      const r = await attempt(api.PATCH("/catalog/{rowId}", { params: { path: { rowId: row.id }, header: { "Idempotency-Key": idempotencyKey() } }, body: { version: row.version, sort } }));
      if (!r.ok) {
        /* Rows are moved one request at a time; say plainly that the order may be only partly saved. */
        toast.failed(t("catalog.reorderPartial"));
        break;
      }
    }
    catalog.reload();
    setOrder(null);
  };
  const dragProps = (row: Row) => ({
    onDragOver: (e: DragEvent) => dragging && e.preventDefault(),
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      void drop(row.id);
    },
  });

  const addButton = (
    <Button variant="ink" size={desktop ? "lg" : "md"} onClick={() => setOpen("new")}>
      <Plus />
      {t("catalog.add")}
    </Button>
  );
  return (
    <ConsolePage wide>
      <PageHeader title={t("catalog.title")} compact={!desktop} actions={addButton} />
      {catalog.failed && !catalog.data ? (
        <LoadFailed title={t("catalog.loadFailed")} error={catalog.error} onRetry={catalog.reload} />
      ) : catalog.data && rows.length === 0 ? (
        <p className="m-0 rounded-2xl bg-card py-14 text-center text-sm text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)]">{t("catalog.empty")}</p>
      ) : desktop ? (
        <div className="overflow-hidden rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)]">
          <div className="grid h-11 grid-cols-[24px_minmax(0,2.4fr)_minmax(0,1fr)_100px_128px_minmax(0,1.2fr)_20px] items-center gap-4 px-5 text-xs text-muted-foreground">
            <span />
            <span className="pl-11">{t("catalog.col.filament")}</span>
            <span>{t("catalog.col.models")}</span>
            <span>{t("catalog.col.origin")}</span>
            <span>{t("catalog.col.shown")}</span>
            <span>{t("catalog.col.note")}</span>
            <span />
          </div>
          <ul className="m-0 list-none p-0">
            {rows.map((row) => (
              <li key={row.id} {...dragProps(row)} className={cn("shadow-[0_-1px_0_var(--border)]", dragging === row.id && "opacity-50")}>
                <div className="grid min-h-16 grid-cols-[24px_minmax(0,2.4fr)_minmax(0,1fr)_100px_128px_minmax(0,1.2fr)_20px] items-center gap-4 px-5 hover:bg-muted/40">
                  <span
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = "move";
                      setDragging(row.id);
                    }}
                    onDragEnd={() => setDragging(null)}
                    aria-label={t("catalog.drag")}
                    className="grid cursor-grab place-items-center text-muted-foreground"
                  >
                    <GripVertical className="size-4" />
                  </span>
                  <button type="button" onClick={() => setOpen(row)} className={cn("col-span-6 grid grid-cols-subgrid items-center text-left", row.hidden && "text-muted-foreground")}>
                    <span className="flex min-w-0 items-center gap-3">
                      <Spool colour={row.colour} faded={row.hidden} />
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate text-sm font-semibold">{name(row)}</span>
                        <span className="truncate font-mono text-xs text-muted-foreground">{sub(row)}</span>
                      </span>
                    </span>
                    <span className="truncate text-sm">{modelsText(row)}</span>
                    <span className="text-[13px] text-muted-foreground">{t(`catalog.origin.${row.origin}`)}</span>
                    <span>{state(row)}</span>
                    <span className="truncate text-[13px] text-muted-foreground">{row.note}</span>
                    <ChevronRight className="size-4 text-muted-foreground" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <ul className="m-0 list-none overflow-hidden rounded-2xl bg-card p-0 shadow-[inset_0_0_0_1px_var(--border)]">
          {rows.map((row) => (
            <li key={row.id} className="shadow-[0_-1px_0_var(--border)] first:shadow-none">
              <button type="button" onClick={() => setOpen(row)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left">
                <Spool colour={row.colour} faded={row.hidden} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className={cn("truncate text-sm font-semibold", row.hidden && "text-muted-foreground")}>{[name(row), colourLabel(row, i18n.language)].filter(Boolean).join(" · ")}</span>
                  <span className="truncate text-xs text-muted-foreground">{[modelsText(row), t(`catalog.origin.${row.origin}`), row.note].filter(Boolean).join(" · ")}</span>
                </span>
                {state(row)}
                <ChevronRight className="size-4 flex-none text-muted-foreground" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && (
        <RowEditor
          key={open === "new" ? "new" : open.id}
          row={open === "new" ? null : open}
          models={models.data ?? []}
          types={types.data ?? []}
          phone={!desktop}
          onClose={() => setOpen(null)}
          onDone={() => {
            setOpen(null);
            catalog.reload();
            types.reload();
          }}
        />
      )}
    </ConsolePage>
  );
}

function Spool({ colour, faded }: { colour: string; faded?: boolean }) {
  return (
    <span className={cn("flex-none [&_svg]:h-9 [&_svg]:w-8", faded && "opacity-45")}>
      <SpoolGlyph look={{ colours: [colour], pattern: "SOLID", transparency: "NONE" }} />
    </span>
  );
}

const trimOrNull = (v: string) => v.trim() || null;
const same = (a: string | null, b: string | null) => (a ?? "").toLowerCase() === (b ?? "").toLowerCase();

/** Adding or changing one row. The brand, material and subtype pick the filament type; a new combination adds a type. */
function RowEditor({ row, models, types, phone, onClose, onDone }: { row: Row | null; models: Model[]; types: FilamentType[]; phone: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useAdminT();
  const [modelIds, setModelIds] = useState<string[]>(row?.modelIds ?? []);
  const [brand, setBrand] = useState(row?.type.brand ?? "");
  const [material, setMaterial] = useState(row?.type.material ?? "");
  const [subType, setSubType] = useState(row?.type.subType ?? "");
  const [colour, setColour] = useState(row?.colour ?? "");
  const [colourName, setColourName] = useState(row?.colourName ?? "");
  const [note, setNote] = useState(row?.note ?? "");
  const [shown, setShown] = useState(!(row?.hidden ?? false));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const materials = useMemo(() => [...new Set(types.filter((x) => !x.support).map((x) => x.material))].sort(), [types]);
  const hex = colour.trim().toUpperCase();
  const colourOk = HEX.test(hex);

  const toggleModel = (id: string) => setModelIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  const failed = (code: string) => setError(t(code === "VERSION_CONFLICT" ? "error.VERSION_CONFLICT" : code === "STATE_CONFLICT" ? "error.DUPLICATE" : "error.OTHER"));

  /** The type matching the three fields, added first when there is none. */
  /* Types this drawer added: a later save must find them even when the row itself failed to save. */
  const added = useRef<FilamentType[]>([]);
  const resolveType = async (): Promise<string | null> => {
    const found = [...types, ...added.current].find((x) => !x.support && same(x.brand, trimOrNull(brand)) && same(x.material, material) && same(x.subType, trimOrNull(subType)));
    if (found) return found.id;
    const r = await attempt(api.POST("/filament-types", { params: { header: { "Idempotency-Key": idempotencyKey() } }, body: { brand: trimOrNull(brand), material, subType: trimOrNull(subType) } }));
    if (!r.ok) {
      failed(r.failure.code);
      return null;
    }
    added.current.push(r.data);
    return r.data.id;
  };

  const save = async () => {
    if (!material || !colourOk) return setError(colourOk ? null : t("catalog.badColour"));
    setBusy(true);
    setError(null);
    const typeId = await resolveType();
    if (!typeId) return setBusy(false);
    const fields = { modelIds, typeId, colour: hex, colourName: trimOrNull(colourName), note: trimOrNull(note) };
    const header = { "Idempotency-Key": idempotencyKey() };
    if (row) {
      const r = await attempt(api.PATCH("/catalog/{rowId}", { params: { path: { rowId: row.id }, header }, body: { version: row.version, ...fields, hidden: !shown } }));
      setBusy(false);
      if (!r.ok) return failed(r.failure.code);
      toast.success(t("catalog.saved"));
      return onDone();
    }
    const r = await attempt(api.POST("/catalog", { params: { header }, body: fields }));
    if (!r.ok) {
      setBusy(false);
      return failed(r.failure.code);
    }
    /* Adding cannot hide the row in the same request, so a failed hide must not read as done. */
    const hide = shown ? null : await attempt(api.PATCH("/catalog/{rowId}", { params: { path: { rowId: r.data.id }, header: { "Idempotency-Key": idempotencyKey() } }, body: { version: r.data.version, hidden: true } }));
    setBusy(false);
    if (hide && !hide.ok) toast.failed(t("catalog.addedNotHidden"));
    else toast.success(t("catalog.added"));
    onDone();
  };
  const remove = async () => {
    if (!row) return;
    setBusy(true);
    const r = await attempt(api.DELETE("/catalog/{rowId}", { params: { path: { rowId: row.id }, header: { "Idempotency-Key": idempotencyKey() } }, body: { version: row.version } }));
    setBusy(false);
    setConfirmDelete(false);
    if (!r.ok) return failed(r.failure.code);
    toast.success(t("catalog.deleted"));
    onDone();
  };

  const chip = (active: boolean) => cn("h-8 rounded-full px-3.5 text-sm font-semibold", active ? "bg-neutral-200 text-foreground dark:bg-neutral-700" : "bg-muted text-foreground-2");
  const small = "h-9 rounded-[10px]";
  return (
    <Drawer
      open
      onClose={onClose}
      phone={phone}
      title={t(row ? "catalog.editTitle" : "catalog.addTitle")}
      footer={
        <>
          <Button variant="soft" size="lg" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button variant="ink" size="lg" pending={busy} disabled={!material || !colour} onClick={() => void save()}>
            {t(row ? "save" : "catalog.confirmAdd")}
          </Button>
        </>
      }
    >
      {error && <FormAlert>{error}</FormAlert>}
      <div className="flex flex-col gap-2.5">
        <span className="text-sm font-semibold">{t("catalog.models")}</span>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={modelIds.length === 0} onClick={() => setModelIds([])} className={chip(modelIds.length === 0)}>
            {t("catalog.all")}
          </button>
          {models.map((m) => (
            <button key={m.id} type="button" aria-pressed={modelIds.includes(m.id)} onClick={() => toggleModel(m.id)} className={chip(modelIds.includes(m.id))}>
              {m.name}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-4">
        <Field label={t("catalog.brand")}>{(id) => <Input id={id} className={small} value={brand} onChange={(e) => setBrand(e.target.value)} />}</Field>
        <Field label={<Required>{t("catalog.material")}</Required>}>
          {(id) => (
            <span className="relative flex">
              <select
                id={id}
                value={material}
                onChange={(e) => setMaterial(e.target.value)}
                className="h-9 w-full appearance-none rounded-[10px] bg-card pr-9 pl-3.5 text-sm shadow-[inset_0_0_0_1px_var(--input)] outline-none focus:shadow-[inset_0_0_0_1.5px_var(--foreground)]"
              >
                {!material && <option value="">{t("catalog.materialPick")}</option>}
                {[...new Set([...materials, ...(material ? [material] : [])])].map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
            </span>
          )}
        </Field>
        <Field label={t("catalog.subType")}>{(id) => <Input id={id} className={small} value={subType} onChange={(e) => setSubType(e.target.value)} />}</Field>
        <Field label={<Required>{t("catalog.colour")}</Required>} error={colour && !colourOk ? t("catalog.badColour") : null}>
          {(id) => (
            <span className={cn("flex h-9 items-center gap-2 rounded-[10px] bg-card pl-2 shadow-[inset_0_0_0_1px_var(--input)] focus-within:shadow-[inset_0_0_0_1.5px_var(--foreground)]")}>
              <Popover.Root>
                <Popover.Trigger aria-label={t("catalog.colour")} className="size-6 flex-none rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,.12)]" style={{ background: colourOk ? hex : undefined }} />
                <Popover.Portal>
                  <Popover.Content side="bottom" align="start" sideOffset={8} className="z-[60] w-[280px] rounded-2xl bg-card p-4 shadow-[0_12px_40px_rgba(0,0,0,.18)]">
                    <ColourPicker value={colourOk ? hex : DEFAULT_COLOUR} onChange={setColour} />
                  </Popover.Content>
                </Popover.Portal>
              </Popover.Root>
              <input id={id} value={colour} onChange={(e) => setColour(e.target.value)} className="h-full min-w-0 flex-1 bg-transparent font-mono text-sm outline-none" />
            </span>
          )}
        </Field>
        <Field label={t("catalog.colourName")}>{(id) => <Input id={id} className={small} value={colourName} onChange={(e) => setColourName(e.target.value)} />}</Field>
        <Field label={t("catalog.note")}>{(id) => <Input id={id} className={small} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
      </div>
      <label className="flex items-center justify-between gap-3 text-sm font-semibold">
        {t("catalog.shown")}
        <Switch checked={shown} onChange={setShown} label={t("catalog.shown")} />
      </label>
      {row && (
        <Button variant="danger" className="w-fit" onClick={() => setConfirmDelete(true)}>
          {t("catalog.delete")}
        </Button>
      )}
      <Dialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        role="alertdialog"
        sheet={phone}
        title={t("catalog.deleteTitle")}
        description={row?.origin === "PRINTER" ? t("catalog.deleteBody") : undefined}
        actions={
          <>
            <Button variant="soft" size="lg" onClick={() => setConfirmDelete(false)}>
              {t("cancel")}
            </Button>
            <Button variant="danger" size="lg" pending={busy} onClick={() => void remove()}>
              {t("catalog.deleteConfirm")}
            </Button>
          </>
        }
      />
    </Drawer>
  );
}

const STAR = "*";

export function Required({ children }: { children: string }) {
  return (
    <>
      {children}
      <span aria-hidden className="ml-0.5 text-status-alert">
        {STAR}
      </span>
    </>
  );
}
