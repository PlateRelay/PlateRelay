import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { useOrderT } from "@/i18n/order";
import { cn } from "@/lib/utils";

/*
 * A printer's error as the printer reports it: the maker's own wording, its code in a box that copies it
 * on a click (people search the code), and a link to the maker's help page when there is one.
 */

export type PrinterErrorData = { message?: string; code?: string; helpUrl?: string };

export function errorData(data: unknown): PrinterErrorData {
  const d = (data ?? {}) as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
  return { message: text(d.message), code: text(d.code), helpUrl: text(d.helpUrl) };
}

/** The code and the help link, set inline after the error's wording. */
/** On a coloured box the code sits on the card colour instead of grey. */
export function ErrorCode({ code, helpUrl, onColour, className }: { code?: string; helpUrl?: string; onColour?: boolean; className?: string }) {
  const { t } = useOrderT();
  if (!code && !helpUrl) return null;
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 align-middle", className)}>
      {code && <CopyCode code={code} label={t("orderDetail.copyCode", { code })} onColour={onColour} />}
      {helpUrl && (
        <a href={helpUrl} target="_blank" rel="noreferrer" className="text-[13px]/[18px] underline underline-offset-[3px]">
          {t("orderDetail.help")}
        </a>
      )}
    </span>
  );
}

function CopyCode({ code, label, onColour }: { code: string; label: string; onColour?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => {
        void navigator.clipboard?.writeText(code).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        });
      }}
      className={cn("inline-flex h-[22px] items-center gap-1.5 rounded-md px-[7px] font-mono text-xs text-foreground ring-1 ring-border ring-inset", onColour ? "bg-card" : "bg-muted")}
    >
      {code}
      {done ? <Check className="size-3.5 text-status-ok" aria-hidden /> : <Copy className="size-[13px] text-muted-foreground" aria-hidden />}
    </button>
  );
}
