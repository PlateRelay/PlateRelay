import { checkFilament, type MappingInput } from "@platerelay/shared";
import type { components } from "@platerelay/shared/api";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Dialog } from "@/components/ui/dialog";
import { colourWord } from "@/lib/colourWord";
import { cn } from "@/lib/utils";
import { HotendMark } from "./MappingCard";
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
      className="top-1/2 -translate-y-1/2 gap-5 px-7 pt-6 pb-7"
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
            const slots = input.hotends.filter((h) => h.place === place && h.extruder === extruder);
            if (slots.length === 0) return null;
            return (
              <div key={place} className="flex flex-col gap-2">
                <span className="text-[13px] font-semibold text-muted-foreground">{t(place === "RACK" ? "dispatch.rack" : "dispatch.toolhead")}</span>
                <div className="grid grid-cols-[repeat(4,72px)] gap-2">
                  {slots.map((h) => (
                    <HotendTile key={h.label} slot={h} chosen={entry?.hotend === h.label} blocked={tryWith({ hotend: h.label }).some((c) => c.rule === "NOZZLE" && c.result === "BLOCK")} onPick={() => onHotend(h.label)} />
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

function HotendTile({ slot, chosen, blocked, onPick }: { slot: HotendSlot; chosen: boolean; blocked: boolean; onPick: () => void }) {
  const { t } = useTranslation();
  const empty = !slot.hotend;
  return (
    <button
      type="button"
      aria-pressed={chosen}
      disabled={blocked || empty}
      onClick={onPick}
      className={cn(
        "relative flex h-24 flex-col items-center justify-end gap-0.5 rounded-[10px] bg-card pb-2 text-foreground",
        empty ? "border border-dashed border-border-strong" : chosen ? RING : LINE,
        blocked && !empty && "opacity-40",
      )}
    >
      <span className="absolute top-1 left-2 text-xs text-muted-foreground">{slot.label}</span>
      <svg viewBox="0 0 9 13" width="18" height="26" aria-hidden="true" className={cn("mb-1", empty && "opacity-50")}>
        <HotendMark x={0} y={0} />
      </svg>
      {slot.hotend ? (
        <>
          <span className="text-[13px] font-bold">{t("dispatch.diameter", { mm: slot.hotend.diameterMm })}</span>
          {slot.hotend.flow && <span className="text-xs text-muted-foreground">{t(`dispatch.flow.${slot.hotend.flow}`)}</span>}
        </>
      ) : (
        <span className="text-[13px] font-bold">{t("dispatch.empty")}</span>
      )}
    </button>
  );
}
