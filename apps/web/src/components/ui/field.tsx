import { CircleAlert, Eye, EyeOff } from "lucide-react";
import { type InputHTMLAttributes, type ReactNode, useId, useState } from "react";
import { useBaseT } from "@/i18n/base";
import { cn } from "@/lib/utils";

/*
 * The design's form fields: a bold label (with an optional link on its right), a 48px input with a
 * 1px outline, and a red line under it when the value is refused.
 */

export function Field({ label, aside, error, children, className }: { label: ReactNode; aside?: ReactNode; error?: ReactNode; children: (id: string) => ReactNode; className?: string }) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <span className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm/5 font-semibold">
          {label}
        </label>
        {aside}
      </span>
      {children(id)}
      {error && (
        <span id={`${id}-error`} className="text-[13px]/[18px] text-status-alert">
          {error}
        </span>
      )}
    </div>
  );
}

const box =
  "flex h-12 w-full min-w-0 items-center gap-2 rounded-xl bg-card px-3.5 text-sm text-foreground shadow-[inset_0_0_0_1px_var(--input)] focus-within:shadow-[inset_0_0_0_1.5px_var(--foreground)] aria-invalid:shadow-[inset_0_0_0_1.5px_var(--status-alert)]";

export function Input({ className, invalid, ...props }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return (
    <span className={cn(box, className)} aria-invalid={invalid || undefined}>
      <input {...props} aria-invalid={invalid || undefined} className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-faint" />
    </span>
  );
}

/** A password field with a button that shows what was typed. */
export function PasswordInput({ className, invalid, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { invalid?: boolean }) {
  const { t } = useBaseT();
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <span className={cn(box, "pr-2", className)} aria-invalid={invalid || undefined}>
      <input {...props} type={shown ? "text" : "password"} aria-invalid={invalid || undefined} className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-faint" />
      <button
        type="button"
        aria-label={t(shown ? "auth.hidePassword" : "auth.showPassword")}
        aria-pressed={shown}
        onClick={() => setShown((s) => !s)}
        className="grid size-8 flex-none place-items-center rounded-full text-muted-foreground hover:text-foreground"
      >
        <Icon className="size-5" />
      </button>
    </span>
  );
}

/** A red box at the top of a form for a failure that belongs to no single field (wrong username or password). */
export function FormAlert({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="flex items-center gap-2.5 rounded-xl bg-status-alert-surface px-3.5 py-3 text-sm/5 text-status-alert">
      <CircleAlert className="size-[18px] flex-none" aria-hidden="true" />
      {children}
    </div>
  );
}
