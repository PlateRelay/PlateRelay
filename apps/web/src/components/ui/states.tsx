import { CircleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { LoadError } from "@/lib/useLoad";
import { cn } from "@/lib/utils";
import { Button } from "./button";

/* The design's shared states for something that loads: placeholders shaped like what is coming, and a failure with a retry. */

/** A grey placeholder bar or block that pulses while its content loads. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("block animate-shimmer rounded-md bg-track", className)} />;
}

/** "Couldn't load …", with what went wrong for support (status · code · request ID) and a retry. */
export function LoadFailed({ title, error, onRetry, className }: { title: string; error: LoadError | null; onRetry: () => void; className?: string }) {
  const { t } = useTranslation();
  const detail = error ? [error.status || null, error.code, error.requestId?.slice(0, 8)].filter(Boolean).join(" · ") : "";
  return (
    <div role="alert" className={cn("flex flex-col items-center justify-center gap-2 p-8 text-center", className)}>
      <span aria-hidden="true" className="grid size-12 place-items-center rounded-full bg-status-alert-surface text-status-alert">
        <CircleAlert className="size-[22px]" />
      </span>
      <span className="text-base font-semibold">{title}</span>
      {detail && <span className="font-mono text-xs text-muted-foreground">{detail}</span>}
      <Button variant="quiet" className="mt-2 bg-muted hover:bg-muted/70" onClick={onRetry}>
        {t("states.retry")}
      </Button>
    </div>
  );
}
