import { Check, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

/** The design's 20px square checkbox; `mixed` draws a dash, for "some rows selected". */
export function Checkbox({ checked, onChange, label, className }: { checked: boolean | "mixed"; onChange: (checked: boolean) => void; label: string; className?: string }) {
  const on = checked !== false;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked === "mixed" ? "mixed" : checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onChange(checked !== true);
      }}
      className={cn(
        "relative z-10 grid size-5 flex-none place-items-center rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        on ? "bg-primary text-primary-foreground" : "shadow-[inset_0_0_0_1.5px_var(--input)]",
        className,
      )}
    >
      {checked === "mixed" ? <Minus className="size-3" strokeWidth={3} /> : checked ? <Check className="size-3.5" strokeWidth={3} /> : null}
    </button>
  );
}
