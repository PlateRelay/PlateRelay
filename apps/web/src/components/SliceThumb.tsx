import { cn } from "@/lib/utils";

/*
 * A plate's slice preview. Without the slicer's image it draws the design's stand-in: a block on the
 * build plate in the first filament's colour, its sides shaded darker.
 */
export function SliceThumb({ url, colour, label, className }: { url: string | null; colour: string | null; label: string; className?: string }) {
  const box = cn("flex-none overflow-hidden rounded-[10px] bg-muted", className);
  if (url) return <img src={url} alt={label} className={cn(box, "object-cover")} />;
  const c = colour ?? "#A3A3A3";
  const shade = (dark: number) => ({ fill: `color-mix(in srgb, ${c} ${100 - dark}%, #000)` });
  return (
    <div role="img" aria-label={label} className={box}>
      <svg viewBox="0 0 88 88" width="100%" height="100%" aria-hidden="true">
        <path d="M44 62 L84 44 L44 26 L4 44 Z" className="fill-neutral-200 dark:fill-neutral-700" />
        <g transform="translate(34 40) scale(2)">
          <path d="M0 0 L10 -4 L20 0 L10 4 Z" style={{ fill: c }} />
          <path d="M0 0 L10 4 L10 12 L0 8 Z" style={shade(18)} />
          <path d="M20 0 L10 4 L10 12 L20 8 Z" style={shade(36)} />
        </g>
      </svg>
    </div>
  );
}
