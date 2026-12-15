import { type SpoolLook, SpoolPaths } from "./Spool";

/*
 * One sliced filament's card in the mapping, as the design draws it on a 67-wide grid shown at 84px:
 * the material on a band in the sliced colour, the tray it is mapped to, and on machines with a hotend
 * rack the hotend under a dashed line. The border says how the mapping checks out; a filament without
 * a tray shows a red mark where the tray would be.
 */

export type CardState = "default" | "selected" | "warn" | "block";

const FONT = "Inter, Noto Sans SC, sans-serif";
const CHEVRON = "M.18 2.02C.38 1.82.69 1.82.89 2.02L4 5.13 7.11 2.02C7.31 1.82 7.62 1.82 7.82 2.02 8.01 2.21 8.01 2.53 7.82 2.72L4.71 5.84C4.32 6.23 3.68 6.23 3.29 5.84L.18 2.72C-.01 2.53-.01 2.21.18 2.02Z";
const BORDER: Record<CardState, { stroke: string; width: number }> = {
  default: { stroke: "var(--border-strong)", width: 1 },
  selected: { stroke: "var(--foreground)", width: 2 },
  warn: { stroke: "var(--status-wait-dot)", width: 2 },
  block: { stroke: "var(--status-alert-dot)", width: 2 },
};

/* Dark text on light bands, light text on dark ones. */
function inkOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.55 ? "#171717" : "#fafafa";
}

/** The small hotend mark, 9×12.5. */
export function HotendMark({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} fill="var(--muted-foreground)">
      <rect x="0" y="0" width="9" height="2.2" rx=".8" />
      <rect x="0" y="3" width="9" height="1.6" rx=".6" opacity=".6" />
      <rect x="2.5" y="5" width="4" height="4.5" rx=".6" />
      <path d="M2.5 9.5H6.5L4.5 12.5Z" />
    </g>
  );
}

export function MappingCard({
  material,
  colour,
  tray,
  look,
  hotend,
  rack,
  state,
  label,
  onClick,
}: {
  material: string;
  /** The sliced filament's colour. */
  colour: string;
  /** The tray's label, or null when nothing is mapped. */
  tray: string | null;
  look: SpoolLook | null;
  hotend: string | null;
  /** The machine has a hotend rack: the card gets its hotend row. */
  rack: boolean;
  state: CardState;
  label: string;
  onClick: () => void;
}) {
  const height = rack ? 68 : 52;
  const border = BORDER[!tray && state === "default" ? "block" : state];
  const inset = border.width === 2 ? 1 : 0.5;
  const unmatched = !tray;
  const band = unmatched ? "#E5484D" : colour;
  return (
    <button type="button" aria-label={label} onClick={onClick} className="flex-none rounded-[6px] p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground">
      <svg viewBox={`0 0 67 ${height}`} width="84" height={rack ? 85 : 65} overflow="visible" aria-hidden="true">
        <rect x=".5" y=".5" width="66" height={height - 1} rx="5" fill="var(--card)" />
        <path d="M1 5.5A4.5 4.5 0 0 1 5.5 1H61.5A4.5 4.5 0 0 1 66 5.5V20H1Z" fill={band} />
        <text x="33.5" y="10.5" textAnchor="middle" dominantBaseline="central" fontSize={material.length > 6 ? 10 : 12} fontFamily={FONT} fontWeight="500" fill={inkOn(band)}>
          {material}
        </text>
        <line x1="1" y1="20.5" x2="66" y2="20.5" stroke="var(--border)" />
        <g transform="translate(5 22) scale(1.0417)">
          <SpoolPaths look={look} />
        </g>
        {unmatched ? (
          <>
            <circle cx="35" cy="31.5" r="6.5" fill="var(--status-alert-dot)" />
            <text x="35" y="32" textAnchor="middle" dominantBaseline="central" fontSize="10" fontWeight="700" fontFamily={FONT} fill="#fff">
              {"!"}
            </text>
            <path transform="translate(50 32)" d={CHEVRON} fill="var(--muted-foreground)" />
          </>
        ) : (
          <>
            <text x="28" y="35.5" dominantBaseline="central" fontSize={tray.length > 2 ? 9.5 : 12} fontWeight="700" fontFamily={FONT} fill="var(--foreground)">
              {tray}
            </text>
            <path transform="translate(55 32)" d={CHEVRON} fill="var(--muted-foreground)" />
          </>
        )}
        {rack && (
          <>
            <line x1="5" y1="46" x2="62" y2="46" stroke="var(--border)" strokeDasharray="2 2" />
            <HotendMark x={7} y={49.5} />
            <text x="22" y="56.5" dominantBaseline="central" fontSize="12" fontWeight="700" fontFamily={FONT} fill="var(--foreground)">
              {hotend ?? "—"}
            </text>
          </>
        )}
        <rect x={inset} y={inset} width={67 - inset * 2} height={height - inset * 2} rx="5" fill="none" stroke={border.stroke} strokeWidth={border.width} />
      </svg>
    </button>
  );
}
