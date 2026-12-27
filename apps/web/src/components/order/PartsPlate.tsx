import { Minus, Plus } from "lucide-react";
import { type PointerEvent, useEffect, useId, useRef, useState } from "react";
import { useApplicantT } from "@/i18n/applicant";
import { MAX_ZOOM, MIN_ZOOM, panBy, type PartShape, WHOLE_PLATE, zoomAt } from "@/lib/partsPlate";
import { cn } from "@/lib/utils";

/*
 * The plate from above with its parts to pick from. Red hatching is picked, grey hatching is skipped
 * already and does not react. Wheel or pinch zooms, dragging moves; numbers, outlines and hatching keep
 * their size on screen. The list beside it does the same job from the keyboard.
 */

export interface PlatePart {
  id: number;
  /** The number the list shows. */
  n: number;
  shape: PartShape;
}

/** How far the pointer may wander, in pixels, before a press is a drag. */
const DRAG_START_PX = 4;
const BUTTON_STEP = 0.2;
const HATCHES = ["picked", "skipped"] as const;

export function PartsPlate({
  parts,
  side,
  size,
  label,
  picked,
  skipped,
  highlighted,
  onHighlight,
  onToggle,
  zoomButtons,
}: {
  parts: PlatePart[];
  /** The side of the image the shapes were traced from, in its pixels. */
  side: number;
  /** The side on screen, in CSS pixels. */
  size: number;
  label: string;
  picked: number[];
  skipped: Set<number>;
  highlighted: number | null;
  onHighlight: (id: number | null) => void;
  /** Leave out to only show the parts. */
  onToggle?: (id: number) => void;
  zoomButtons: boolean;
}) {
  const { t } = useApplicantT();
  const [view, setView] = useState(WHOLE_PLATE);
  const box = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const press = useRef({ x: 0, y: 0, moved: false });
  const key = useId();

  /* React listens to these passively, and the page must not scroll along. */
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const at = el.getBoundingClientRect();
      const turn = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY * 16 : e.deltaY;
      setView((v) => zoomAt(v, v.zoom * Math.exp(-turn / 500), (e.clientX - at.left) / at.width, (e.clientY - at.top) / at.height));
    };
    const pinch = (e: TouchEvent) => {
      if (e.touches.length > 1) e.preventDefault();
    };
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("touchmove", pinch, { passive: false });
    return () => {
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("touchmove", pinch);
    };
  }, []);

  const down = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (pointers.current.size === 0) press.current = { x: e.clientX, y: e.clientY, moved: false };
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    const before = pointers.current.get(e.pointerId);
    if (!before) return;
    const now = { x: e.clientX, y: e.clientY };
    const at = e.currentTarget.getBoundingClientRect();
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    if (!press.current.moved) {
      if (!other && Math.hypot(now.x - press.current.x, now.y - press.current.y) < DRAG_START_PX) return;
      press.current.moved = true;
    }
    /* From here on the gesture goes on outside the plate too. */
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, now);
    if (!other) {
      setView((v) => panBy(v, (now.x - before.x) / at.width, (now.y - before.y) / at.height));
      return;
    }
    const spread = Math.hypot(now.x - other.x, now.y - other.y) / Math.max(1, Math.hypot(before.x - other.x, before.y - other.y));
    const middle = { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 };
    setView((v) => zoomAt(panBy(v, (now.x - before.x) / 2 / at.width, (now.y - before.y) / 2 / at.height), v.zoom * spread, (middle.x - at.left) / at.width, (middle.y - at.top) / at.height));
  };
  const up = (e: PointerEvent) => void pointers.current.delete(e.pointerId);
  const leave = (e: PointerEvent<HTMLElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) up(e);
  };

  const { zoom } = view;
  /* Image pixels per CSS pixel. */
  const px = side / (zoom * size);
  const font = size > 300 ? 15 : 11;
  const hatch = size > 300 ? 11 : 6;
  const step = (by: number) => setView((v) => zoomAt(v, v.zoom + by, 0.5, 0.5));

  return (
    <div
      ref={box}
      style={{ width: size, height: size }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onPointerLeave={leave}
      /* The whole plate in view cannot be dragged, so a finger on it scrolls the sheet. */
      className={cn("relative flex-none overflow-hidden rounded-xl bg-neutral-800 select-none", zoom > 1 ? "cursor-grab touch-none active:cursor-grabbing" : "touch-pan-y")}
    >
      <svg role="img" aria-label={label} viewBox={`${view.x * side} ${view.y * side} ${side / zoom} ${side / zoom}`} className="block size-full">
        <defs>
          <pattern id={`${key}grid`} width={side / 10} height={side / 10} patternUnits="userSpaceOnUse">
            <path d={`M${side / 10} 0H0V${side / 10}`} fill="none" vectorEffect="non-scaling-stroke" className="stroke-neutral-700/60" />
          </pattern>
          {HATCHES.map((kind) => (
            <pattern key={kind} id={`${key}${kind}`} width={hatch} height={hatch} patternUnits="userSpaceOnUse" patternTransform={`rotate(45) scale(${px})`}>
              <rect width={hatch} height={hatch} className={kind === "picked" ? "fill-red-950" : "fill-neutral-700"} />
              <rect width={hatch * 0.4} height={hatch} className={kind === "picked" ? "fill-red-500" : "fill-neutral-500"} />
            </pattern>
          ))}
        </defs>
        <rect width={side} height={side} fill={`url(#${key}grid)`} />
        {parts.map(({ id, n, shape }) => {
          const done = skipped.has(id);
          const on = !done && picked.includes(id);
          const hatched = done || on;
          return (
            <g
              key={id}
              onClick={onToggle && !done ? () => !press.current.moved && onToggle(id) : undefined}
              onPointerEnter={(e) => e.pointerType === "mouse" && onHighlight(id)}
              onPointerLeave={(e) => e.pointerType === "mouse" && onHighlight(null)}
              className={cn("transition-opacity", highlighted !== null && highlighted !== id && "opacity-30", onToggle && !done && "cursor-pointer")}
            >
              <path
                d={shape.path}
                fillRule="evenodd"
                fill={hatched ? `url(#${key}${done ? "skipped" : "picked"})` : undefined}
                strokeWidth={2.5}
                vectorEffect="non-scaling-stroke"
                className={cn(on ? "stroke-red-500" : done ? "stroke-neutral-500" : "fill-neutral-200")}
              />
              {/* On a part too small for its number, the number shows up once zoomed in. */}
              {onToggle && shape.room / px > font * 0.55 && (
                <text
                  x={shape.x}
                  y={shape.y}
                  fontSize={font * px}
                  strokeWidth={(hatched ? 3 : 0) * px}
                  textAnchor="middle"
                  dominantBaseline="central"
                  paintOrder="stroke"
                  className={cn("pointer-events-none font-bold", on ? "fill-neutral-50 stroke-red-950" : done ? "fill-neutral-50 stroke-neutral-800" : "fill-neutral-900")}
                >
                  {n}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {zoomButtons && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute right-2 bottom-2 flex cursor-default items-center rounded-full bg-neutral-900 p-0.5 text-neutral-50 shadow-[inset_0_0_0_1px_var(--color-neutral-600)]"
        >
          <ZoomButton label={t("orderView.skipSheet.zoomOut")} disabled={zoom <= MIN_ZOOM} onClick={() => step(-BUTTON_STEP)}>
            <Minus className="size-4" />
          </ZoomButton>
          <span className="w-11 text-center text-xs font-medium tabular-nums">{`${Math.round(zoom * 100)}%`}</span>
          <ZoomButton label={t("orderView.skipSheet.zoomIn")} disabled={zoom >= MAX_ZOOM} onClick={() => step(BUTTON_STEP)}>
            <Plus className="size-4" />
          </ZoomButton>
        </div>
      )}
    </div>
  );
}

function ZoomButton({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-8 place-items-center rounded-full hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-ring disabled:text-neutral-500 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}
