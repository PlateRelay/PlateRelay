import { useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Six boxes for a one-time code, in two groups of three. Typing moves to the next box, Backspace
 * to the previous one (removing only that digit), and pasting a whole code fills all six.
 */
export function CodeInput({ value, onChange, label, invalid, autoFocus }: { value: string; onChange: (v: string) => void; label: string; invalid?: boolean; autoFocus?: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? "");
  const put = (box: number, text: string) => {
    const clean = text.replace(/\D/g, "");
    if (!clean) return;
    /* The code has no gaps: a digit typed past the end goes into the first empty box. */
    const i = Math.min(box, value.length);
    /* One digit replaces the one in this box; several (paste, autofill) fill from here on. */
    const next = clean.length > 1 ? (value.slice(0, i) + clean).slice(0, 6) : (value.slice(0, i) + clean + value.slice(i + 1)).slice(0, 6);
    onChange(next);
    refs.current[Math.min(clean.length > 1 ? next.length : i + 1, 5)]?.focus();
  };
  const box = (i: number) => (
    <input
      key={i}
      ref={(el) => {
        refs.current[i] = el;
      }}
      inputMode="numeric"
      autoComplete={i === 0 ? "one-time-code" : "off"}
      autoFocus={autoFocus && i === 0}
      aria-label={`${label} ${i + 1}`}
      aria-invalid={invalid || undefined}
      value={digits[i]}
      onChange={(e) => {
        const typed = e.target.value.replace(/\D/g, "");
        /* A box that already held a digit gets the old digit plus the new one: keep the new one. */
        put(i, typed.length === 2 && digits[i] ? typed.replace(digits[i]!, "") || typed.slice(-1) : typed);
      }}
      onPaste={(e) => {
        e.preventDefault();
        put(0, e.clipboardData.getData("text"));
      }}
      onKeyDown={(e) => {
        if (e.key === "Backspace") {
          e.preventDefault();
          const at = digits[i] ? i : Math.max(0, i - 1);
          onChange(value.slice(0, at) + value.slice(at + 1));
          refs.current[at]?.focus();
        }
      }}
      className={cn(
        "h-[52px] w-full min-w-0 rounded-xl bg-card text-center font-mono text-xl font-semibold outline-none shadow-[inset_0_0_0_1px_var(--input)] focus:shadow-[inset_0_0_0_2px_var(--foreground)]",
        invalid && "shadow-[inset_0_0_0_1.5px_var(--status-alert)]",
      )}
    />
  );
  return (
    <div role="group" aria-label={label} className="flex items-center gap-2">
      <span className="grid flex-1 grid-cols-3 gap-2">{[0, 1, 2].map(box)}</span>
      <span aria-hidden="true" className="text-muted-foreground">
        -
      </span>
      <span className="grid flex-1 grid-cols-3 gap-2">{[3, 4, 5].map(box)}</span>
    </div>
  );
}
