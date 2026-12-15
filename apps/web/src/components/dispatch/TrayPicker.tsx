import { checkFilament, type MappingInput } from "@platerelay/shared";
import type { components } from "@platerelay/shared/api";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Dialog } from "@/components/ui/dialog";
import { colourWord } from "@/lib/colourWord";
import { cn } from "@/lib/utils";
import { SpoolGlyph, trayLook } from "./Spool";
import { MIN_FLUSH_GRAMS } from "./dispatchStatus";
import { flushText, NoticeList } from "./StatusStrips";

/*
 * Choosing the tray (and on machines with a hotend rack, the hotend) for one sliced filament. Only the
 * trays its extruder reaches are listed, by unit; each shows what checking it would say: blocked trays
 * are greyed with why, short ones warn. The extruder itself stays as sliced, so the other nozzle's card
 * is shown but cannot be chosen.
 */

type SliceFilament = components["schemas"]["SliceFilament"];
type Tray = components["schemas"]["Tray"];
type HotendSlot = components["schemas"]["HotendSlot"];
type Nozzle = components["schemas"]["Nozzle"];
type Entry = MappingInput["mapping"][number];

const TILE = "relative flex w-[88px] flex-none flex-col items-center gap-1 rounded-[12px] bg-card px-1 py-2 text-foreground";
const RING = "shadow-[inset_0_0_0_2px_var(--foreground)]";
const LINE = "shadow-[inset_0_0_0_1px_var(--border)]";
const SMALL = "h-3.5 text-xs/[14px] whitespace-nowrap";
const TABS = ["trays", "hotends"] as const;

export function nozzleName(n: Pick<Nozzle, "side" | "extruder">, t: ReturnType<typeof useTranslation>["t"]): string {
  return n.side === "LEFT" ? t("dispatch.left") : n.side === "RIGHT" ? t("dispatch.right") : t("dispatch.nozzleN", { n: n.extruder });
}

/* "AMS A" for units A, B…; "AMS HT-A" for the single-slot HT units; the spool holders are "external". */
function unitName(tray: Tray, t: ReturnType<typeof useTranslation>["t"]): string {
  if (tray.unit < 0) return t("dispatch.external");
  return t("dispatch.ams", { name: tray.label.replace(/\d+$/, "") });
}

/* A unit's mark in the nozzle switch: four bars for an AMS, one for a single-slot unit, "EXT" for a holder. */
function UnitMark({ trays }: { trays: Tray[] }) {
  const { t } = useTranslation();
  const box = "grid h-10 min-w-10 place-items-center rounded-[10px] bg-card px-1.5";
  if (trays[0].unit < 0)
    return (
      <span className={box}>
        <span className="flex flex-col items-center gap-px">
          <i className="h-3.5 w-2 rounded bg-foreground-2" />
          <span className="text-xs/3 text-foreground-2">{t("dispatch.ext")}</span>
        </span>
      </span>
    );
  if (trays.length === 1)
    return (
      <span className={box}>
        <i className="block h-3.5 w-2 rounded" style={{ background: trays[0].colour ?? "var(--border-strong)" }} />
      </span>
    );
  return (
    <span className={box}>
      <svg viewBox="0 0 24 20" width="30" height="24" aria-hidden="true">
        <rect x="1" y="9" width="22" height="9" rx="2" fill="var(--foreground-2)" />
        {trays.slice(0, 4).map((tr, i) => (
          <rect key={i} x={3 + i * 4.6} y="3" width="3" height="9" rx="1.5" fill={tr.colour ?? "var(--border-strong)"} />
        ))}
      </svg>
    </span>
  );
}

export function TrayPicker({
  open,
  onClose,
  filament,
  input,
  entry,
  nozzles,
  shared,
  extraFlush,
  phone = false,
  onTray,
  onHotend,
}: {
  open: boolean;
  onClose: () => void;
  filament: SliceFilament;
  input: MappingInput;
  entry: Entry | undefined;
  nozzles: Nozzle[];
  /** Other filaments printing with the chosen hotend. */
  shared: { slot: number; colour: string; name: string }[];
  /** Extra flush waste of the hotends as now chosen, in grams. */
  extraFlush: number | null;
  /** On a phone the hotend places are larger. */
  phone?: boolean;
  onTray: (tray: Tray) => void;
  onHotend: (label: string) => void;
}) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<"trays" | "hotends">("trays");
  const extruder = filament.extruder ?? entry?.extruder ?? 1;
  const rack = input.hotends.length > 0;
  const nozzle = nozzles.find((n) => n.extruder === extruder) ?? { extruder, side: null };
  const reach = input.trays.filter((tr) => tr.extruders.length === 0 || tr.extruders.includes(extruder));

  /* What checking this filament would say with the given tray or hotend in place. */
  const tryWith = (change: Partial<Entry>) => {
    const base: Entry = entry ?? { sliceSlot: filament.slot, extruder, tray: { unit: 0, slot: 0 }, hotend: null };
    const next = { ...base, ...change };
    return checkFilament({ ...input, mapping: [...input.mapping.filter((e) => e.sliceSlot !== filament.slot), next] }, filament);
  };

  const units = [...new Set(reach.map((tr) => tr.unit))].sort((a, b) => (a < 0 ? 1 : b < 0 ? -1 : a - b));
  const subtitle = t("dispatch.pickSubtitle", { material: filament.material, colour: t(`colourWord.${colourWord(filament.colour)}`), grams: Math.round(filament.usedGrams), nozzle: nozzleName(nozzle, t) });

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      width={440}
      close={t("dispatch.close")}
      sheet={phone}
      className={phone ? undefined : "top-1/2 -translate-y-1/2 gap-5 px-7 pt-6 pb-7"}
      title={t("dispatch.pickTitle")}
      description={
        <span className="inline-flex items-center gap-1.5 text-[13px] text-foreground-2">
          <i className="size-2.5 flex-none rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,.12)]" style={{ background: filament.colour }} />
          {subtitle}
        </span>
      }
    >
      {nozzles.length > 1 && (
        <div className="flex gap-2.5">
          {nozzles.map((n) => {
            const own = input.trays.filter((tr) => tr.extruders.includes(n.extruder));
            const groups = [...new Set(own.map((tr) => tr.unit))].sort((a, b) => (a < 0 ? 1 : b < 0 ? -1 : a - b)).map((u) => own.filter((tr) => tr.unit === u));
            const on = n.extruder === extruder;
            return (
              <button
                key={n.extruder}
                type="button"
                aria-pressed={on}
                disabled={!on}
                className={cn("flex min-w-0 flex-1 flex-col items-start gap-2 rounded-[12px] bg-muted px-3 py-2.5 text-foreground", on ? RING : cn(LINE, "opacity-50"))}
              >
                <span className="text-[13px] font-semibold">{nozzleName(n, t)}</span>
                <span className="flex gap-1.5">
                  {groups.map((g) => (
                    <UnitMark key={g[0].unit} trays={g} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      )}
      {rack && (
        <div role="tablist" className="flex gap-0.5 rounded-full bg-muted p-[3px]">
          {TABS.map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={cn("h-9 flex-1 rounded-full text-[13px] font-semibold", tab === k ? "bg-card text-foreground shadow-[0_1px_2px_rgba(0,0,0,.12)]" : "text-foreground-2")}
            >
              {t(k === "trays" ? "dispatch.tabTrays" : "dispatch.tabHotends")}
            </button>
          ))}
        </div>
      )}
      {tab === "trays" || !rack ? (
        <div className="flex flex-col gap-4">
          {units.map((u) => {
            const trays = reach.filter((tr) => tr.unit === u).sort((a, b) => a.slot - b.slot);
            return (
              <div key={u} className="flex flex-col gap-2">
                <span className="text-[13px] font-semibold text-muted-foreground">{unitName(trays[0], t)}</span>
                <div className="flex flex-wrap gap-2.5">
                  {trays.map((tr) => {
                    const checks = tryWith({ tray: { unit: tr.unit, slot: tr.slot } });
                    const block = checks.find((c) => c.result === "BLOCK");
                    const chosen = entry?.tray.unit === tr.unit && entry.tray.slot === tr.slot;
                    const look = trayLook(tr);
                    const short = !!look && checks.some((c) => c.rule === "REMAINING" && c.result === "NOTICE");
                    const empty = !look;
                    const why = block && !empty ? t(`dispatch.blocked.${block.rule}`) : null;
                    return (
                      <button
                        key={tr.slot}
                        type="button"
                        aria-pressed={chosen}
                        disabled={!!block}
                        onClick={() => onTray(tr)}
                        className={cn(TILE, empty ? "border border-dashed border-border-strong" : chosen ? RING : LINE)}
                      >
                        <span className={cn(SMALL, "text-muted-foreground", why && "opacity-45")}>{[tr.material, tr.subType].filter(Boolean).join(" ")}</span>
                        <span className={cn("relative inline-flex h-11 w-10", why && "opacity-45")}>
                          {look && <SpoolGlyph look={look} />}
                          {short && (
                            <span className="absolute -top-1 -right-1.5 grid size-4 place-items-center rounded-full bg-amber-500 text-xs font-bold text-white shadow-[0_0_0_2px_var(--card)]">
                              {"!"}
                            </span>
                          )}
                        </span>
                        <span className={cn("text-xs font-bold", why && "opacity-45")}>{tr.label}</span>
                        <span className={cn(SMALL, short ? "font-semibold text-status-wait" : "text-muted-foreground")}>
                          {empty ? t("dispatch.empty") : why ?? (tr.gramsUnconfirmed ? t("dispatch.about", { grams: tr.remainingGrams }) : t("dispatch.grams", { grams: tr.remainingGrams }))}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {entry?.hotend && shared.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-[12px] bg-muted px-3 py-2.5">
              <span className="text-sm text-foreground-2">{t("dispatch.sharedHotend", { label: entry.hotend })}</span>
              {shared.map((f) => (
                <span key={f.slot} className="inline-flex h-[26px] items-center gap-1.5 rounded-full bg-card px-2.5 text-xs font-semibold shadow-[inset_0_0_0_1px_var(--border)]">
                  <i className="size-2 flex-none rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,.22)]" style={{ background: f.colour }} />
                  {f.name}
                </span>
              ))}
            </div>
          )}
          {(["RACK", "TOOLHEAD"] as const).map((place) => {
            const slots = rackOrder(input.hotends.filter((h) => h.place === place && h.extruder === extruder));
            if (slots.length === 0) return null;
            return (
              <div key={place} className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-muted-foreground">{t(place === "RACK" ? "dispatch.rack" : "dispatch.toolhead")}</span>
                <div className={cn("grid gap-2", phone ? "grid-cols-[repeat(3,88px)]" : "grid-cols-[repeat(3,72px)]")}>
                  {slots.map((h) => (
                    <HotendTile
                      key={h.label}
                      slot={h}
                      phone={phone}
                      chosen={entry?.hotend === h.label}
                      blocked={tryWith({ hotend: h.label }).some((c) => c.rule === "NOZZLE" && c.result === "BLOCK")}
                      onPick={() => onHotend(h.label)}
                    />
                  ))}
                </div>
              </div>
            );
          })}
          {extraFlush !== null && extraFlush >= MIN_FLUSH_GRAMS && <NoticeList items={[flushText(extraFlush, t)]} />}
        </div>
      )}
    </Dialog>
  );
}

/* The rack's two rows as they sit on the machine: odd positions on top, even ones below, three across. */
function rackOrder(slots: HotendSlot[]): HotendSlot[] {
  const n = (h: HotendSlot) => Number(h.label);
  if (!slots.every((h) => Number.isInteger(n(h)))) return slots;
  const sorted = [...slots].sort((a, b) => n(a) - n(b));
  return [...sorted.filter((h) => n(h) % 2 === 1), ...sorted.filter((h) => n(h) % 2 === 0)];
}

/** A hotend, its nozzle tip in the colour of the filament left in it; dashed for an empty place. */
function HotendGlyph({ residue, empty, phone }: { residue: string | null; empty: boolean; phone: boolean }) {
  return (
    <svg
      viewBox="0 0 28 42"
      width={phone ? 35 : 24}
      height={phone ? 52 : 36}
      aria-hidden="true"
      fill="none"
      stroke="var(--muted-foreground)"
      strokeWidth={empty ? 1.5 : 1.6}
      strokeDasharray={empty ? "2.5 2.5" : undefined}
      strokeLinecap={empty ? undefined : "round"}
      strokeLinejoin="round"
    >
      <path d="M4 3.3h20M4 8.3h20M4 13.3h20" />
      <path d="M10.5 17.5H17.5V31.5L14 39L10.5 31.5Z" />
      {residue && !empty && <path d="M14 19.5V31" stroke={residue} strokeWidth="3" strokeLinecap="round" />}
    </svg>
  );
}

function HotendTile({ slot, chosen, blocked, phone, onPick }: { slot: HotendSlot; chosen: boolean; blocked: boolean; phone: boolean; onPick: () => void }) {
  const { t } = useTranslation();
  const empty = !slot.hotend;
  const faded = !phone && blocked && !empty && "opacity-45";
  return (
    <button
      type="button"
      aria-pressed={chosen}
      disabled={blocked || empty}
      onClick={onPick}
      className={cn(
        "relative flex flex-none flex-col items-center rounded-[12px] bg-card text-foreground",
        phone ? "w-[88px] gap-1.5 px-1 pt-2 pb-2.5" : "w-[72px] gap-1 px-1 pt-[18px] pb-2",
        !phone && empty ? "border border-dashed border-border-strong" : chosen ? RING : LINE,
        phone && (empty || blocked) && "opacity-40",
      )}
    >
      <span className={cn("text-xs/[14px] text-muted-foreground", phone ? "self-start pl-1.5" : "absolute top-1.5 left-2", faded)}>{slot.label}</span>
      <span className={cn("inline-flex", faded)}>
        <HotendGlyph residue={slot.hotend?.residue?.colour ?? null} empty={empty} phone={phone} />
      </span>
      <span className="flex flex-col items-center">
        <span className={cn("text-xs/4 font-bold", faded)}>{slot.hotend ? t("dispatch.diameter", { mm: slot.hotend.diameterMm }) : t("dispatch.empty")}</span>
        <span className="h-3.5 text-xs/[14px] whitespace-nowrap text-muted-foreground">{slot.hotend?.flow ? t(`dispatch.flow.${slot.hotend.flow}`) : ""}</span>
      </span>
    </button>
  );
}
