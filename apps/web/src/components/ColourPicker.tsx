import { type KeyboardEvent, type PointerEvent, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

/* Colours are "#RRGGBB"; the picker works in hue (0–360), saturation and value (0–1). */
type Hsv = { h: number; s: number; v: number };

const HEX = /^#[0-9A-F]{6}$/;

function toHsv(hex: string): Hsv {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const h = d === 0 ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: max === 0 ? 0 : d / max, v: max };
}

function toHex({ h, s, v }: Hsv): string {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255);
  };
  return `#${[f(5), f(3), f(1)].map((x) => x.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const HUES = "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)";
const THUMB = "absolute box-border rounded-full border-[2.5px] border-white shadow-[0_0_0_1px_rgba(0,0,0,.25)]";
const STEP = 0.02;

/** Follows the pointer while it is pressed on the element, reporting where it is as fractions of its box. */
function drag(onMove: (x: number, y: number) => void) {
  const at = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    onMove(clamp((e.clientX - box.left) / box.width), clamp((e.clientY - box.top) / box.height));
  };
  return {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      at(e);
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) at(e);
    },
  };
}

/** Arrow keys nudge a value; returns null for other keys. */
function nudge(e: KeyboardEvent, horizontal: boolean): number | null {
  const keys: Record<string, number> = horizontal ? { ArrowRight: 1, ArrowLeft: -1 } : { ArrowUp: 1, ArrowDown: -1 };
  if (!(e.key in keys)) return null;
  e.preventDefault();
  return keys[e.key] * (e.shiftKey ? STEP * 5 : STEP);
}

/**
 * Any colour: a saturation–brightness square, a hue bar, and the colour with its hex value, which can
 * also be typed. Reports each valid colour as it changes.
 */
export function ColourPicker({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  const { t } = useTranslation();
  const [hsv, setHsv] = useState<Hsv>(() => toHsv(HEX.test(value) ? value : "#FFFFFF"));
  const [text, setText] = useState(value);
  /* Follow a colour set from outside (a swatch), but keep the hue when only the shade moved. */
  useEffect(() => {
    if (HEX.test(value) && value !== toHex(hsv)) setHsv(toHsv(value));
    if (value !== text && HEX.test(value)) setText(value);
  }, [value]);

  const set = (next: Hsv) => {
    setHsv(next);
    const hex = toHex(next);
    setText(hex);
    onChange(hex);
  };
  const hex = toHex(hsv);
  const pure = toHex({ h: hsv.h, s: 1, v: 1 });

  return (
    <div className="flex flex-col gap-[18px] pt-2.5">
      <div
        role="slider"
        tabIndex={0}
        aria-label={t("trayDialog.shade")}
        aria-valuenow={Math.round(hsv.s * 100)}
        aria-valuetext={hex}
        className="relative h-[140px] touch-none overflow-hidden rounded-[12px] outline-none focus-visible:shadow-[0_0_0_2px_var(--foreground)]"
        style={{ background: `linear-gradient(to top, #000, rgba(0,0,0,0)), linear-gradient(to right, #fff, ${pure})` }}
        {...drag((x, y) => set({ ...hsv, s: x, v: 1 - y }))}
        onKeyDown={(e) => {
          const ds = nudge(e, true);
          const dv = ds === null ? nudge(e, false) : null;
          if (ds !== null) set({ ...hsv, s: clamp(hsv.s + ds) });
          else if (dv !== null) set({ ...hsv, v: clamp(hsv.v + dv) });
        }}
      >
        <span className={`${THUMB} -m-[9px] size-[18px]`} style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: hex }} />
      </div>
      <div
        role="slider"
        tabIndex={0}
        aria-label={t("trayDialog.hue")}
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(hsv.h)}
        className="relative h-3 touch-none rounded-full outline-none focus-visible:shadow-[0_0_0_2px_var(--card),0_0_0_4px_var(--foreground)]"
        style={{ background: HUES }}
        {...drag((x) => set({ ...hsv, h: Math.min(359.9, x * 360) }))}
        onKeyDown={(e) => {
          const d = nudge(e, true);
          if (d !== null) set({ ...hsv, h: (hsv.h + d * 360 + 360) % 360 });
        }}
      >
        <span className={`${THUMB} top-1/2 -m-2.5 size-5`} style={{ left: `${(hsv.h / 360) * 100}%`, background: hex }} />
      </div>
      <div className="flex items-center gap-2.5">
        <span className="size-10 flex-none rounded-[10px] shadow-[inset_0_0_0_1px_rgba(0,0,0,.12)]" style={{ background: hex }} />
        <input
          aria-label={t("trayDialog.hex")}
          value={text}
          spellCheck={false}
          onChange={(e) => {
            const v = `#${e.target.value.toUpperCase().replace(/[^0-9A-F]/g, "").slice(0, 6)}`;
            setText(v);
            if (HEX.test(v)) {
              setHsv(toHsv(v));
              onChange(v);
            }
          }}
          className="h-10 min-w-0 flex-1 rounded-[10px] bg-transparent px-3 font-mono text-sm shadow-[inset_0_0_0_1.5px_var(--foreground)] outline-none"
        />
      </div>
    </div>
  );
}
