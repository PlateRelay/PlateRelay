import { cn } from "@/lib/utils";

/* People without a photo get the last character of their name on one of five colours, picked by the first character. */
const COLOURS = ["bg-sky-500", "bg-violet-500", "bg-rose-500", "bg-teal-500", "bg-amber-500"];

export function Avatar({ name, src, className }: { name: string; src?: string | null; className?: string }) {
  if (src) return <img src={src} alt="" className={cn("size-8 flex-none rounded-full object-cover", className)} />;
  const colour = COLOURS[name ? name.charCodeAt(0) % COLOURS.length : 0];
  return (
    <span aria-hidden="true" className={cn("grid size-8 flex-none place-items-center rounded-full text-[13px] font-semibold text-white", colour, className)}>
      {name.slice(-1)}
    </span>
  );
}
