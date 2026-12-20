import type { components } from "@platerelay/shared/api";
import { Camera, ScanLine } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Avatar } from "@/components/Avatar";
import { ConsolePage } from "@/components/ConsolePage";
import { TabLink } from "@/components/console/list";
import { baseName, orderNo } from "@/components/order/OrderSections";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormAlert } from "@/components/ui/field";
import { LoadFailed } from "@/components/ui/states";
import { useOpsT } from "@/i18n/ops";
import { api, idempotencyKey } from "@/lib/api";
import { attempt } from "@/lib/problem";
import { formatClock } from "@/lib/time";
import { toast } from "@/lib/toast";
import { ok, useLoad } from "@/lib/useLoad";
import { useMedia } from "@/lib/useMedia";
import { useQrScanner } from "@/lib/useQrScanner";
import { cn } from "@/lib/utils";
import { DESKTOP } from "@/shells/ApplicantShell";

/*
 * The pickup desk: scan the applicant's code (or type it), check the order and its slot, and hand it
 * over. Beside the scanner, the orders waiting to be collected and those still to be stored.
 */

type Order = components["schemas"]["OrderSummary"];
type Lookup = components["schemas"]["PickupLookup"];

const REFRESH_MS = 15_000;
const LIST_LIMIT = 100;
/* Codes look like PR1-XXXX-XXXX; anything a scanner reads that is not one is ignored. */
const CODE_SHAPE = "PR1-XXXX-XXXX";
const CODE = /^PR\d-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

export function PickupPage() {
  const { t } = useOpsT();
  const desktop = useMedia(DESKTOP);
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "store" ? "store" : "waiting";
  const ready = useLoad(() => ok(api.GET("/orders", { params: { query: { status: "READY", limit: LIST_LIMIT } } })), [], REFRESH_MS);
  const printed = useLoad(() => ok(api.GET("/orders", { params: { query: { status: "PRINTED", limit: LIST_LIMIT } } })), [], REFRESH_MS);
  const [found, setFound] = useState<{ code: string; lookup: Lookup } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [typed, setTyped] = useState("");

  const lookup = async (raw: string) => {
    const code = raw.trim().toUpperCase();
    if (!code || busy) return;
    setBusy(true);
    setError(null);
    const r = await attempt(api.GET("/pickup/{code}", { params: { path: { code } } }));
    setBusy(false);
    if (r.ok) {
      setFound({ code, lookup: r.data });
      setTyped("");
    } else setError(t(r.failure.code === "NOT_FOUND" || r.failure.code === "PICKUP_CODE_INVALID" ? "pickup.invalid" : "pickup.lookupFailed"));
  };
  const scanner = useQrScanner(!found && !busy, (text) => CODE.test(text.trim().toUpperCase()) && void lookup(text));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void lookup(typed);
  };
  const camText = scanner.state === "live" ? t("pickup.scanHint") : scanner.state === "idle" ? null : t(`pickup.cam.${scanner.state}`);
  const scan = (
    <div className={cn("flex flex-col gap-3", desktop ? "w-[360px] flex-none" : "w-full")}>
      <div className={cn("relative w-full overflow-hidden rounded-2xl bg-neutral-950 text-white", desktop ? "aspect-square" : "aspect-[4/3]")}>
        <video ref={scanner.videoRef} muted playsInline className={cn("absolute inset-0 size-full object-cover", scanner.mirror && "-scale-x-100", scanner.state !== "live" && "invisible")} />
        {/* The viewfinder's four corners. */}
        <span aria-hidden className="pointer-events-none absolute inset-[18%]">
          <i className="absolute top-0 left-0 size-7 rounded-tl-lg border-t-[3px] border-l-[3px] border-white" />
          <i className="absolute top-0 right-0 size-7 rounded-tr-lg border-t-[3px] border-r-[3px] border-white" />
          <i className="absolute bottom-0 left-0 size-7 rounded-bl-lg border-b-[3px] border-l-[3px] border-white" />
          <i className="absolute right-0 bottom-0 size-7 rounded-br-lg border-r-[3px] border-b-[3px] border-white" />
        </span>
        <div className="absolute inset-x-0 bottom-4 flex justify-center px-4">
          {scanner.state === "idle" ? (
            <button type="button" onClick={() => void scanner.start()} className="inline-flex h-10 items-center gap-2 rounded-full bg-white/15 px-4 text-sm font-semibold">
              <Camera className="size-4" />
              {t("pickup.cam.start")}
            </button>
          ) : (
            camText && <span className="rounded-full bg-black/50 px-3 py-1.5 text-center text-xs">{camText}</span>
          )}
        </div>
      </div>
      <form onSubmit={submit} className="flex gap-2">
        <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full bg-card px-4 shadow-[inset_0_0_0_1px_var(--input)] focus-within:shadow-[inset_0_0_0_2px_var(--foreground)]">
          <ScanLine className="size-4 flex-none text-muted-foreground" />
          <input value={typed} onChange={(e) => setTyped(e.target.value.toUpperCase())} placeholder={CODE_SHAPE} aria-label={t("pickup.manual")} autoCapitalize="characters" spellCheck={false} className="min-w-0 flex-1 bg-transparent font-mono text-sm outline-none placeholder:text-faint" />
        </label>
        <Button type="submit" variant="ink" size="lg" className="h-11" pending={busy} disabled={!typed.trim()}>
          {t("pickup.redeem")}
        </Button>
      </form>
      {error && <FormAlert>{error}</FormAlert>}
    </div>
  );

  const set = (k: string | null) => {
    const next = new URLSearchParams(params);
    if (k) next.set("tab", k);
    else next.delete("tab");
    setParams(next, { replace: true });
  };
  const list = tab === "store" ? printed : ready;
  const lists = (
    <div className="flex min-w-0 flex-1 flex-col gap-3">
      <nav aria-label={t("pickup.title")} className="flex gap-1">
        <TabLink active={tab === "waiting"} label={t("pickup.tab.waiting")} count={ready.data?.total} onClick={() => set(null)} compact={!desktop} />
        <TabLink active={tab === "store"} label={t("pickup.tab.store")} count={printed.data?.total} onClick={() => set("store")} compact={!desktop} />
      </nav>
      {list.failed && !list.data ? (
        <LoadFailed title={t("pickup.lookupFailed")} error={list.error} onRetry={list.reload} />
      ) : (
        list.data && <OrderList orders={list.data.items} desktop={desktop} />
      )}
    </div>
  );

  return (
    <ConsolePage wide>
      <PageHeader title={t("pickup.title")} compact={!desktop} />
      {desktop ? (
        <div className="flex items-start gap-6">
          {scan}
          {lists}
        </div>
      ) : (
        <>
          {scan}
          {lists}
        </>
      )}
      {found && (
        <RedeemDialog
          code={found.code}
          lookup={found.lookup}
          phone={!desktop}
          onClose={() => setFound(null)}
          onDone={() => {
            setFound(null);
            ready.reload();
          }}
        />
      )}
    </ConsolePage>
  );
}

function OrderList({ orders, desktop }: { orders: Order[]; desktop: boolean }) {
  const { t } = useOpsT();
  if (orders.length === 0) return <p className="m-0 rounded-2xl bg-card py-14 text-center text-sm text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)]">{t("pickup.emptyWaiting")}</p>;
  return (
    <div className="overflow-hidden rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)]">
      {desktop && (
        <div className="grid h-10 grid-cols-[minmax(0,1fr)_160px_100px] items-center gap-4 px-5 text-xs text-muted-foreground">
          <span>{t("pickup.col.order")}</span>
          <span>{t("pickup.col.owner")}</span>
          <span>{t("pickup.col.slot")}</span>
        </div>
      )}
      <ul className="m-0 list-none p-0">
        {orders.map((o) => {
          return (
            <li key={o.id} className="shadow-[0_-1px_0_var(--border)] first:shadow-none md:first:shadow-[0_-1px_0_var(--border)]">
              <Link to={`/console/orders/${o.number}`} className={cn("items-center gap-4 px-5 py-3 hover:bg-muted/40", desktop ? "grid grid-cols-[minmax(0,1fr)_160px_100px]" : "flex px-4")}>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-sm font-semibold">{baseName(o.fileName ?? "")}</span>
                  <span className="font-mono text-xs text-muted-foreground">{desktop ? orderNo(o.number) : `${orderNo(o.number)} · ${o.owner.name}`}</span>
                </span>
                {desktop && (
                  <span className="flex min-w-0 items-center gap-2 text-sm">
                    <Avatar name={o.owner.name} src={o.owner.avatarUrl} className="size-6 text-xs" />
                    <span className="truncate">{o.owner.name}</span>
                  </span>
                )}
                <span className="font-mono text-sm font-semibold">{o.storageSlot ?? "—"}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function RedeemDialog({ code, lookup: l, phone, onClose, onDone }: { code: string; lookup: Lookup; phone: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useOpsT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const o = l.order;
  const redeem = async () => {
    setBusy(true);
    setError(null);
    const r = await attempt(api.POST("/pickup/{code}/redeem", { params: { path: { code }, header: { "Idempotency-Key": idempotencyKey() } }, body: { expectedStatus: "READY" } }));
    setBusy(false);
    if (r.ok) {
      toast.success(t("pickup.redeemed", { time: formatClock(new Date().toISOString()) }));
      return onDone();
    }
    setError(t(r.failure.code === "STATE_CONFLICT" ? "todo.handled" : r.failure.code === "NOT_FOUND" || r.failure.code === "PICKUP_CODE_INVALID" ? "pickup.invalid" : "pickup.lookupFailed"));
  };
  const row = "flex items-center justify-between gap-3 py-2.5 text-sm shadow-[0_-1px_0_var(--border)] first:shadow-none";
  return (
    <Dialog
      open
      onOpenChange={(v) => !v && onClose()}
      sheet={phone}
      title={t("pickup.verifyTitle")}
      description={o.fileName ?? ""}
      actions={
        <>
          <Button variant="soft" size="lg" className="h-11" onClick={onClose}>
            {t("pickup.cancel")}
          </Button>
          <Button variant="ink" size="lg" className="h-11" pending={busy} onClick={() => void redeem()}>
            {t("pickup.confirm")}
          </Button>
        </>
      }
    >
      {error && <FormAlert>{error}</FormAlert>}
      <div className="grid h-20 place-items-center rounded-xl bg-muted font-mono text-[32px] font-bold tracking-[.12em]">{l.storageSlot}</div>
      <div className="flex flex-col">
        <div className={row}>
          <span className="text-muted-foreground">{t("pickup.owner")}</span>
          <span className="flex items-center gap-2">
            <Avatar name={o.owner.name} src={o.owner.avatarUrl} className="size-6 text-xs" />
            {o.owner.name}
          </span>
        </div>
        <div className={row}>
          <span className="text-muted-foreground">{t("pickup.order")}</span>
          <span className="font-mono font-semibold">{orderNo(o.number)}</span>
        </div>
      </div>
      {l.photoUrl && (
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold text-muted-foreground">{t("pickup.photo")}</span>
          <img src={l.photoUrl} alt="" className="h-24 w-fit rounded-lg object-cover shadow-[inset_0_0_0_1px_var(--border)]" />
        </div>
      )}
    </Dialog>
  );
}
