import { Check, Clock, Copy, RotateCw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { encode, QrCodeDataType } from "uqr";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useApplicantT } from "@/i18n/applicant";
import { api, idempotencyKey } from "@/lib/api";
import { onLive } from "@/lib/live";
import { attempt } from "@/lib/problem";
import { cn } from "@/lib/utils";
import { actionError } from "./sheets";

/*
 * The pickup code for a stored order: a QR code and the same code in text, which copies with one
 * tap. Each opening asks the panel for a new code, which voids the previous one. The code counts
 * down to its expiry, then blurs with a button for a new one; once staff redeem it the sheet shows
 * the order as picked up.
 */

export type PickupOrder = { id: string; number: number; title: string; slot: string | null };
type Issued = { code: string; expiresAt: number };

const CHECK_MS = 4000;

export function PickupSheet({ order: o, open, sheet, onClose, onRedeemed }: { order: PickupOrder; open: boolean; sheet: boolean; onClose: () => void; onRedeemed?: () => void }) {
  const { t } = useApplicantT();
  const [issued, setIssued] = useState<Issued | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const [redeemedAt, setRedeemedAt] = useState<Date | null>(null);

  /* Each new code voids the one before, so only the latest request may show its code. */
  const latest = useRef(0);
  const issue = async () => {
    const mine = ++latest.current;
    setBusy(true);
    setError(null);
    const r = await attempt(api.POST("/orders/{orderId}/pickup-code", { params: { path: { orderId: o.id }, header: { "Idempotency-Key": idempotencyKey() } }, body: { expectedStatus: "READY" } }));
    if (mine !== latest.current) return;
    setBusy(false);
    if (r.ok) {
      setIssued({ code: r.data.code, expiresAt: Date.parse(r.data.expiresAt) });
      setNow(Date.now());
    } else setError(t(`orderView.error.${actionError(r.failure.code)}`));
  };

  useEffect(() => {
    if (!open) {
      latest.current += 1;
      setBusy(false);
      return;
    }
    setIssued(null);
    setCopied(false);
    setRedeemedAt(null);
    void issue();
    // A new code each time the sheet opens.
  }, [open, o.id]);

  const expired = !!issued && now >= issued.expiresAt;
  useEffect(() => {
    if (!open || !issued || expired || redeemedAt) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [open, issued, expired, redeemedAt]);

  // Watch for staff redeeming the code: the order's change event, with a slow check as a fallback.
  useEffect(() => {
    if (!open || !issued || redeemedAt) return;
    let stop = false;
    const check = async () => {
      const r = await api.GET("/orders/by-number/{number}", { params: { path: { number: o.number } } });
      if (!stop && r.data && r.data.status === "COMPLETED") {
        setRedeemedAt(new Date());
        onRedeemed?.();
      }
    };
    const off = onLive("order.updated", () => void check());
    const id = setInterval(() => void check(), CHECK_MS);
    return () => {
      stop = true;
      off();
      clearInterval(id);
    };
  }, [open, issued, redeemedAt, o.number, onRedeemed]);

  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(id);
  }, [copied]);

  const copy = () => {
    if (!issued || expired) return;
    void copyText(issued.code).then((done) => setCopied(done));
  };
  const left = issued ? Math.max(0, Math.ceil((issued.expiresAt - now) / 1000)) : 0;
  const countdown = left >= 60 ? t("pickup.leftMin", { m: Math.floor(left / 60), s: left % 60 }) : t("pickup.leftSec", { s: left });
  const pickedAt = redeemedAt ? redeemedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }) : "";
  const slot = o.slot ? t("pickup.slot", { slot: o.slot }) : undefined;

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => !v && onClose()}
      sheet={sheet}
      centered
      title={o.title}
      description={redeemedAt ? undefined : slot}
      actions={
        <Button variant="soft" size="lg" className="h-11 w-full" onClick={onClose}>
          {t("pickup.close")}
        </Button>
      }
    >
      {redeemedAt ? (
        <div className="flex flex-col items-center gap-6 py-6">
          <svg viewBox="0 0 96 96" className="size-24 text-status-ok-dot" aria-hidden>
            <circle cx="48" cy="48" r="42" fill="none" stroke="currentColor" strokeWidth="6" pathLength={1} className="animate-[draw_.4s_ease-out_both] [stroke-dasharray:1]" />
            <path d="M30 49 l12 12 l24 -26" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" pathLength={1} className="animate-[draw_.25s_ease-out_.35s_both] [stroke-dasharray:1]" />
          </svg>
          <p className="m-0 text-sm font-semibold text-status-ok">{t("pickup.redeemed", { time: pickedAt })}</p>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4">
          <div className="relative grid size-60 place-items-center rounded-2xl border border-border bg-white p-3 text-neutral-950">
            {issued ? <QrCode text={issued.code} className={cn("size-full transition-[filter]", expired && "blur-[6px]")} /> : <span className="size-full animate-pulse rounded-lg bg-muted" />}
            {(expired || error) && (
              <button type="button" onClick={() => void issue()} disabled={busy} aria-label={t("pickup.renew")} className="absolute grid size-14 place-items-center rounded-full bg-foreground text-background">
                <RotateCw className={cn("size-6", busy && "animate-spin")} />
              </button>
            )}
          </div>
          {issued && (
            <button
              type="button"
              onClick={copy}
              disabled={expired}
              aria-label={t("pickup.copy")}
              className={cn("inline-flex h-13 items-center gap-3 rounded-xl px-4 font-mono text-[26px] font-bold tracking-[.12em]", expired ? "text-muted-foreground line-through" : "bg-muted")}
            >
              {issued.code}
              {!expired && (copied ? <Check className="size-5 text-status-ok-dot" /> : <Copy className="size-5 text-muted-foreground" />)}
            </button>
          )}
          {error ? (
            <p className="m-0 text-sm text-status-alert">{error}</p>
          ) : (
            issued && (
              <p className={cn("m-0 inline-flex items-center gap-1.5 text-sm", expired ? "text-status-alert" : "text-muted-foreground")}>
                <Clock className="size-4" />
                {expired ? t("pickup.expired") : countdown}
              </p>
            )
          )}
        </div>
      )}
    </Dialog>
  );
}

/** Copies with the clipboard API where the page may use it, otherwise through a hidden field (plain http on a LAN address). */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* Fall through to the old way. */
  }
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.opacity = "0";
  document.body.appendChild(field);
  field.select();
  const done = document.execCommand("copy");
  field.remove();
  return done;
}

/** The code as a QR code: error correction Q, small rounded modules, round-cornered finder squares. */
function QrCode({ text, className }: { text: string; className?: string }) {
  const { size, data, types } = useMemo(() => encode(text, { ecc: "Q", border: 0 }), [text]);
  const finders = [
    [0, 0],
    [size - 7, 0],
    [0, size - 7],
  ];
  const modules: string[] = [];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) if (data[y][x] && types[y][x] !== QrCodeDataType.Position) modules.push(`M${x + 0.1} ${y + 0.4}a.3 .3 0 0 1 .3-.3h.2a.3 .3 0 0 1 .3.3v.2a.3 .3 0 0 1-.3.3h-.2a.3 .3 0 0 1-.3-.3z`);
  return (
    <svg viewBox={`-1 -1 ${size + 2} ${size + 2}`} className={className} role="img" aria-label={text}>
      <path d={modules.join("")} fill="currentColor" />
      {finders.map(([x, y]) => (
        <g key={`${x}-${y}`} fill="currentColor">
          <path fillRule="evenodd" d={`${rounded(x, y, 7, 1.6)}${rounded(x + 1, y + 1, 5, 0.9)}`} />
          <rect x={x + 2} y={y + 2} width={3} height={3} rx={0.8} />
        </g>
      ))}
    </svg>
  );
}

const rounded = (x: number, y: number, s: number, r: number) =>
  `M${x + r} ${y}h${s - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${s - 2 * r}a${r} ${r} 0 0 1-${r} ${r}h-${s - 2 * r}a${r} ${r} 0 0 1-${r}-${r}v-${s - 2 * r}a${r} ${r} 0 0 1 ${r}-${r}z`;
