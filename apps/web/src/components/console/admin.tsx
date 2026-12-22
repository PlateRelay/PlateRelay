import { Check, ChevronLeft, Copy, X } from "lucide-react";
import { Dialog as D } from "radix-ui";
import { type ReactNode, useState } from "react";
import { LeaveGuard } from "@/components/LeaveGuard";
import { Button } from "@/components/ui/button";
import { useAdminT } from "@/i18n/admin";
import { copyText } from "@/lib/clipboard";
import { cn } from "@/lib/utils";

/* Pieces shared by the console's management pages. */

/**
 * An editor beside the list: on a desktop a 640px panel slides in from the right over the dimmed page,
 * with the title on top and the buttons along the bottom. On a phone it is a page of its own with a
 * back button, and the buttons fill the bottom edge.
 */
export function Drawer({
  open,
  onClose,
  title,
  header,
  phone,
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Replaces the title on a desktop (a person's avatar and name). */
  header?: ReactNode;
  phone: boolean;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useAdminT();
  return (
    <D.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <D.Portal>
        {!phone && <D.Overlay className="fixed inset-0 z-50 bg-black/45 data-[state=open]:animate-in data-[state=open]:fade-in-0" />}
        <D.Content
          aria-describedby={undefined}
          className={cn(
            "fixed z-50 flex flex-col bg-card outline-none",
            phone ? "inset-0 bg-background" : "inset-y-0 right-0 w-[640px] max-w-full shadow-[-20px_0_50px_rgba(0,0,0,.18)] data-[state=open]:animate-in data-[state=open]:slide-in-from-right",
          )}
        >
          {phone ? (
            <div className="flex h-14 flex-none items-center gap-2 px-2">
              <D.Close aria-label={t("back")} className="grid size-10 place-items-center rounded-full">
                <ChevronLeft className="size-5" />
              </D.Close>
              <D.Title className="m-0 text-lg font-bold">{title}</D.Title>
            </div>
          ) : (
            <div className={cn("flex flex-none items-center justify-between gap-3 px-8", header ? "pt-6 pb-2" : "h-[72px] shadow-[0_1px_0_var(--border)]")}>
              {header ? (
                <>
                  <D.Title className="sr-only">{title}</D.Title>
                  {header}
                </>
              ) : (
                <D.Title className="m-0 text-xl font-bold">{title}</D.Title>
              )}
              <D.Close aria-label={t("close")} className="grid size-9 flex-none place-items-center rounded-full text-foreground-2 hover:bg-muted">
                <X className="size-5" />
              </D.Close>
            </div>
          )}
          <div className={cn("flex min-h-0 flex-1 flex-col overflow-y-auto", phone ? "gap-4 px-4 pb-4" : "gap-6 px-8 py-6")}>{children}</div>
          {footer && (
            <div className={cn("flex flex-none gap-2", phone ? "px-4 pt-2 pb-4 [&>*]:h-12 [&>*]:flex-1" : "justify-end px-8 py-4 shadow-[0_-1px_0_var(--border)]")}>{footer}</div>
          )}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

/**
 * The bar that floats at the foot of an edit page while it has changes nobody has saved. Leaving the
 * page then asks first; `draft` asks as well for something new that has no saved version to count against.
 */
export function UnsavedBar({ count, draft = false, busy, onDiscard, onSave }: { count: number; draft?: boolean; busy: boolean; onDiscard: () => void; onSave: () => void }) {
  const { t } = useAdminT();
  return (
    <>
      <LeaveGuard when={count > 0 || draft} />
      {count > 0 && (
        <div className="sticky bottom-4 z-10 mt-auto flex items-center gap-2 rounded-2xl bg-card py-2 pr-2 pl-6 shadow-[0_8px_30px_rgba(0,0,0,.12),inset_0_0_0_1px_var(--border)]">
          <span className="flex-1 text-sm text-foreground-2">{t("unsaved.count", { count })}</span>
          <Button variant="soft" onClick={onDiscard} disabled={busy}>
            {t("unsaved.discard")}
          </Button>
          <Button variant="ink" pending={busy} onClick={onSave}>
            {t("unsaved.save")}
          </Button>
        </div>
      )}
    </>
  );
}

export type Tone = "ok" | "wait" | "idle" | "alert";
const PILL: Record<Tone, string> = {
  ok: "bg-status-ok-surface text-status-ok",
  wait: "bg-status-wait-surface text-status-wait",
  idle: "bg-muted text-foreground-2",
  alert: "bg-status-alert-surface text-status-alert",
};
const PILL_DOT: Record<Tone, string> = {
  ok: "bg-status-ok-dot",
  wait: "bg-status-wait-dot",
  /* Something that no longer applies: a hollow dot. */
  idle: "border-[1.5px] border-muted-foreground",
  alert: "bg-status-alert-dot",
};

/** A small status pill with a dot: green for in effect, amber for a step to take, grey for no longer in use. */
export function StatePill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={cn("inline-flex h-6 w-fit items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap", PILL[tone])}>
      <i className={cn("size-1.5 rounded-full", PILL_DOT[tone])} />
      {children}
    </span>
  );
}

/** A code shown large in a grey box, with a button that copies it. */
export function CodeBox({ code }: { code: string }) {
  const { t } = useAdminT();
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex h-16 items-center justify-between gap-3 rounded-xl bg-muted pr-3 pl-5">
      <span className="font-mono text-xl font-bold tracking-[1px]">{code}</span>
      <button
        type="button"
        onClick={() => void copyText(code).then((done) => setCopied(done))}
        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-card px-3.5 text-[13px] font-semibold shadow-[0_1px_2px_rgba(0,0,0,.06)]"
      >
        {copied ? <Check className="size-4 text-status-ok" /> : <Copy className="size-4" />}
        {copied ? t("copied") : t("copy")}
      </button>
    </div>
  );
}

/** A label on the left and its value on the right, as in a detail panel. */
export function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid min-h-9 grid-cols-[108px_minmax(0,1fr)] items-center gap-3 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </div>
  );
}

/** A small grey heading over a group in a panel. */
export function GroupLabel({ children }: { children: ReactNode }) {
  return <span className="text-xs font-semibold text-muted-foreground">{children}</span>;
}

/** "11/20 14:02" in the viewer's time zone. */
export function shortTime(at: string): string {
  const d = new Date(at);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** A date-time field's value ("2026-11-30T23:59") from an ISO time, and back. */
export const toLocalInput = (at: string | null) => {
  if (!at) return "";
  const d = new Date(at);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
export const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);
