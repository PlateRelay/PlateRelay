import { useId } from "react";

/*
 * A filament spool as the design draws it, on a 22×24 grid: the wound filament between two flanges.
 * The filament shows the spool's look: one colour, a gradient, colours side by side (multi), and a
 * checkerboard behind it for translucent (colour at 45%) or fully transparent spools.
 */

export type SpoolLook = { colours: string[]; pattern: "SOLID" | "GRADIENT" | "MULTI" | null; transparency: "NONE" | "TRANSLUCENT" | "TRANSPARENT" | null };

const WOUND = "M5.47 3.55H15.07C16.71 4.43 16.71 19.57 15.07 20.5H5.47Z";
const FAR_FLANGE =
  "M16.76 22.26C18.43 22.26 19.79 17.68 19.79 12.02C19.79 6.37 18.43 1.79 16.76 1.79C16.13 1.79 15.55 2.44 15.07 3.55C15.1 3.57 16.71 4.43 16.71 12C16.71 19.57 15.1 20.48 15.07 20.5C15.55 21.61 16.13 22.26 16.76 22.26Z";

/** Gradient stops for a look: a smooth blend, or hard-edged bands for multi-colour. */
export function stops(look: SpoolLook): { offset: number; colour: string }[] {
  const cs = look.colours;
  if (cs.length < 2) return [];
  if (look.pattern === "GRADIENT") return cs.map((colour, i) => ({ offset: i / (cs.length - 1), colour }));
  const band = 1 / cs.length;
  return cs.flatMap((colour, i) => [
    { offset: i === 0 ? 0 : i * band + 0.025, colour },
    { offset: i === cs.length - 1 ? 1 : (i + 1) * band - 0.025, colour },
  ]);
}

/**
 * The defs and fill for an area spanning x1..x2 in the look's colours. `checker` sizes the transparency
 * checkerboard squares.
 */
export function useLookFill(look: SpoolLook | null, x1: number, x2: number, checker: number) {
  const id = useId().replace(/:/g, "");
  if (!look || look.colours.length === 0) return { defs: null, fill: null, overlay: null };
  const see = look.transparency === "TRANSLUCENT" || look.transparency === "TRANSPARENT";
  const board = see ? (
    <pattern id={`${id}c`} width={checker * 2} height={checker * 2} patternUnits="userSpaceOnUse">
      <rect width={checker * 2} height={checker * 2} fill="var(--card)" />
      <rect width={checker} height={checker} fill="var(--border-strong)" />
      <rect x={checker} y={checker} width={checker} height={checker} fill="var(--border-strong)" />
    </pattern>
  ) : null;
  const s = stops(look);
  const blend = s.length ? (
    <linearGradient id={`${id}g`} gradientUnits="userSpaceOnUse" x1={x1} x2={x2} y1={0} y2={0}>
      {s.map((st, i) => (
        <stop key={i} offset={st.offset} stopColor={st.colour} />
      ))}
    </linearGradient>
  ) : null;
  const colourFill = blend ? `url(#${id}g)` : look.colours[0];
  return {
    defs: (
      <defs>
        {board}
        {blend}
      </defs>
    ),
    /* Transparent spools show only the board; translucent ones the colour over it. */
    fill: see ? `url(#${id}c)` : colourFill,
    overlay: look.transparency === "TRANSLUCENT" ? colourFill : null,
  };
}

/** The spool's paths in its own 22×24 space; place it with a transform. `outline` rings the filament (tray tiles). */
export function SpoolPaths({ look, outline = false }: { look: SpoolLook | null; outline?: boolean }) {
  const { defs, fill, overlay } = useLookFill(look, 5.47, 16.7, 2);
  return (
    <>
      {defs}
      {fill && <path d={WOUND} fill={fill} stroke={outline && !overlay ? "var(--faint)" : undefined} strokeWidth={0.5} />}
      {overlay && <path d={WOUND} fill={overlay} fillOpacity={0.45} stroke={outline ? "var(--faint)" : undefined} strokeWidth={0.5} />}
      <ellipse cx="5.47" cy="12.02" rx="3.02" ry="10.24" fill="var(--card)" stroke="var(--muted-foreground)" />
      <ellipse cx="5.01" cy="12.02" rx=".47" ry="1.54" fill="var(--muted-foreground)" />
      <path d={FAR_FLANGE} fill="var(--card)" stroke="var(--muted-foreground)" />
      <path d="M6.74 3.55H15.59M6.74 20.49H15.59" stroke="var(--muted-foreground)" />
    </>
  );
}

/** A spool on its own, 40×44 as in the tray picker. */
export function SpoolGlyph({ look }: { look: SpoolLook | null }) {
  return (
    <svg viewBox="0 0 22 24" width="40" height="44" aria-hidden="true">
      <SpoolPaths look={look} outline />
    </svg>
  );
}

/** The look of a tray, or null when it is empty. */
export function trayLook(tray: { colours: string[]; colour?: string | null; pattern: SpoolLook["pattern"]; transparency: SpoolLook["transparency"]; material?: string | null }): SpoolLook | null {
  const colours = tray.colours.length ? tray.colours : tray.colour ? [tray.colour] : [];
  if (!tray.material || colours.length === 0) return null;
  return { colours: colours.map((c) => c.slice(0, 7)), pattern: tray.pattern ?? "SOLID", transparency: tray.transparency ?? "NONE" };
}
