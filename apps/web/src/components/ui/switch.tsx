import { cn } from "@/lib/utils";

/* An on/off switch: ink when on, grey track when off; a locked switch shows its state and does not move. */
export function Switch({ checked, onChange, label, disabled, className }: { checked: boolean; onChange: (on: boolean) => void; label: string; disabled?: boolean; className?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn("inline-flex h-6 w-10 flex-none items-center rounded-full p-0.5 transition-colors disabled:opacity-50", checked ? "justify-end bg-primary" : "justify-start bg-track", className)}
    >
      <i className={cn("size-5 rounded-full", checked ? "bg-primary-foreground" : "bg-card shadow-sm")} />
    </button>
  );
}
