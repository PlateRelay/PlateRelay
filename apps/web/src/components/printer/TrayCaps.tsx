import type { components } from "@platerelay/shared/api";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

type Tray = components["schemas"]["Tray"];

/*
 * Filament at a glance: each AMS unit is a small capsule with one stripe per slot in the spool's colour,
 * each external spool a dashed capsule of its own. Capsules pack into rows 92px wide; past four rows the
 * last one shows a count of what is left out. A unit with a run-out slot gets a red outline.
 */

const ROW_WIDTH = 92;
const GAP = 5;
const MAX_ROWS = 4;
const EXTERNAL_UNIT = -1;

type Cap = { key: string; title: string; external: boolean; runout: boolean; slots: Tray[]; width: number };

function capsOf(trays: Tray[], unitTitle: (name: string) => string, externalTitle: string): Cap[] {
  const sorted = [...trays].sort((a, b) => a.unit - b.unit || a.slot - b.slot);
  const caps: Cap[] = [];
  for (const tray of sorted) {
    if (tray.unit === EXTERNAL_UNIT) {
      caps.push({ key: `ext-${tray.slot}`, title: externalTitle, external: true, runout: tray.runout, slots: [tray], width: 20 });
      continue;
    }
    const last = caps[caps.length - 1];
    if (last && !last.external && last.key === `unit-${tray.unit}`) {
      last.slots.push(tray);
      last.runout ||= tray.runout;
      last.width = 48;
    } else {
      caps.push({ key: `unit-${tray.unit}`, title: unitTitle(tray.label.replace(/\d+$/, "")), external: false, runout: tray.runout, slots: [tray], width: 20 });
    }
  }
  return caps;
}

function pack(caps: Cap[]): { caps: Cap[]; more: number }[] {
  const rows: { caps: Cap[]; more: number }[] = [];
  let used = 0;
  for (const cap of caps) {
    const row = rows[rows.length - 1];
    if (row && used + GAP + cap.width <= ROW_WIDTH) {
      row.caps.push(cap);
      used += GAP + cap.width;
    } else {
      rows.push({ caps: [cap], more: 0 });
      used = cap.width;
    }
  }
  if (rows.length <= MAX_ROWS) return rows;
  const hidden = rows.slice(MAX_ROWS - 1).reduce((n, r) => n + r.caps.length, 0);
  return [...rows.slice(0, MAX_ROWS - 1), { caps: rows[MAX_ROWS - 1].caps.slice(0, 1), more: hidden - 1 }];
}

/* Relative luminance of a #rrggbb colour, to outline spools that would vanish against the card. */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const linear = channels.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

function Slot({ tray }: { tray: Tray }) {
  const { t } = useTranslation();
  const colour = tray.material && tray.colour ? tray.colour.slice(0, 7) : null;
  if (!colour) return <i title={t("printer.emptySlot")} className="relative block h-3.5 w-1.5 rounded-[3px] border border-dashed border-faint" />;
  const l = luminance(colour);
  return (
    <i
      title={[tray.label, tray.material].filter(Boolean).join(" ")}
      className={cn("relative block h-3.5 w-1.5 rounded-[3px]", l > 0.6 && "border border-faint", l < 0.04 && "border border-swatch-edge-dark")}
      style={{ background: colour }}
    />
  );
}

export function TrayCaps({ trays }: { trays: Tray[] }) {
  const { t } = useTranslation();
  const rows = pack(capsOf(trays, (unit) => t("printer.unit", { unit }), t("printer.external")));
  return (
    <ul aria-label={t("printer.trays")} className="m-0 flex min-w-0 list-none flex-col justify-center gap-1 p-0">
      {rows.map((row, i) => (
        <li key={i} className="flex min-w-0 items-center gap-[5px]">
          {row.caps.map((cap) => (
            <span
              key={cap.key}
              title={cap.title}
              style={{ width: cap.width }}
              className={cn(
                "relative box-border inline-flex h-[26px] flex-none items-start justify-center gap-[3px] overflow-hidden rounded-[6px] pt-[5px]",
                cap.external ? "border border-dashed border-faint bg-transparent" : "border border-border-strong bg-muted",
                cap.runout && "border-[1.5px] border-solid border-status-alert-dot",
              )}
            >
              {!cap.external && <i className="absolute inset-x-0 bottom-0 h-[7px] bg-border" />}
              {cap.slots.map((tray) => (
                <Slot key={`${tray.unit}-${tray.slot}`} tray={tray} />
              ))}
            </span>
          ))}
          {row.more > 0 && <span className="text-xs leading-none whitespace-nowrap text-muted-foreground">{t("printer.more", { count: row.more })}</span>}
        </li>
      ))}
    </ul>
  );
}
