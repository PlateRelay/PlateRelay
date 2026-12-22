import { cardAlert } from "@platerelay/shared";
import type { components } from "@platerelay/shared/api";
import { ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router";
import { ConsolePage } from "@/components/ConsolePage";
import { Pager, TabLink } from "@/components/console/list";
import { PageHeader } from "@/components/PageHeader";
import { ClearedDialog } from "@/components/printer/detail/dialogs";
import { shortAlert } from "@/components/printer/status";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormAlert, Input } from "@/components/ui/field";
import { LoadFailed } from "@/components/ui/states";
import { useOpsT } from "@/i18n/ops";
import { api, idempotencyKey } from "@/lib/api";
import { attempt } from "@/lib/problem";
import { useNow } from "@/lib/time";
import { toast } from "@/lib/toast";
import { items, ok, useLoad } from "@/lib/useLoad";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { DESKTOP } from "@/shells/ApplicantShell";

/*
 * Everything operators and administrators have to do, oldest first in each kind's urgency: filter by
 * printers or orders, a page at a time. A row opens where the work is done: the printer, the order,
 * or for a plate to clear and an uncollected order a dialog right here.
 */

type TodoItem = components["schemas"]["TodoItem"];
type PrinterCard = components["schemas"]["PrinterCard"];
type OpsT = ReturnType<typeof useOpsT>["t"];

const REFRESH_MS = 10_000;
const PAGE_SIZE = 20;
const TABS = ["all", "printer", "order"] as const;
type Tab = (typeof TABS)[number];

/* Red when something is wrong, amber when a person has a step to take, grey for a heads-up. */
const TONE: Record<TodoItem["kind"], string> = {
  ATTENTION: "bg-status-alert-surface text-status-alert",
  START_UNCONFIRMED: "bg-status-alert-surface text-status-alert",
  UNKNOWN_OUTCOME: "bg-status-alert-surface text-status-alert",
  UNCLAIMED: "bg-status-alert-surface text-status-alert",
  PAUSED_TOO_LONG: "bg-status-wait-surface text-status-wait",
  STORE: "bg-status-wait-surface text-status-wait",
  CLEAR_BED: "bg-status-wait-surface text-status-wait",
  LOW_FILAMENT: "bg-status-idle-surface text-status-idle",
};
const DOT: Record<TodoItem["kind"], string> = {
  ATTENTION: "bg-status-alert-dot",
  START_UNCONFIRMED: "bg-status-alert-dot",
  UNKNOWN_OUTCOME: "bg-status-alert-dot",
  UNCLAIMED: "bg-status-alert-dot",
  PAUSED_TOO_LONG: "bg-status-wait-dot",
  STORE: "bg-status-wait-dot",
  CLEAR_BED: "bg-status-wait-dot",
  LOW_FILAMENT: "bg-status-idle-dot",
};

const orderNo = (n: number | null) => (n == null ? "" : `#${String(n).padStart(4, "0")}`);
const str = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");

export function useAge() {
  const { t } = useTranslation();
  const now = useNow();
  return (since: string) => {
    const minutes = Math.max(0, Math.floor((now - Date.parse(since)) / 60_000));
    if (minutes < 60) return t("console.age.minutes", { count: Math.max(1, minutes) });
    if (minutes < 24 * 60) return t("console.age.hours", { count: Math.floor(minutes / 60) });
    return t("console.age.days", { count: Math.floor(minutes / (24 * 60)) });
  };
}

/** What a row says after its subject; reads the optional details the panel adds to each kind. */
function detail(item: TodoItem, printers: PrinterCard[] | undefined, t: OpsT, tm: ReturnType<typeof useTranslation>["t"]): string {
  const d = item.data ?? {};
  /* The order number leads the row when there is no printer, so the text does not repeat it. */
  const no = item.printerName ? orderNo(item.orderNumber) : "";
  switch (item.kind) {
    case "ATTENTION": {
      const printer = printers?.find((p) => p.id === item.printerId);
      const alert = printer ? cardAlert(printer) : null;
      return alert ? shortAlert(alert, tm) : t("todo.text.attention");
    }
    case "START_UNCONFIRMED":
      return t("todo.text.startUnconfirmed", { no });
    case "PAUSED_TOO_LONG":
      return t("todo.text.paused", { no });
    case "STORE":
      return t("todo.text.store", { no });
    case "CLEAR_BED":
      return item.orderNumber != null ? t(d.outcome === "FAILED" ? "todo.text.clearBedFailed" : "todo.text.clearBed", { no }) : t("todo.text.clearBedNoOrder");
    case "UNCLAIMED":
      return t("todo.text.unclaimed", { no, owner: str(d.ownerName), slot: str(d.storageSlot) });
    case "UNKNOWN_OUTCOME":
      return t("todo.text.unknown", { no, owner: str(d.ownerName), file: str(d.fileName) });
    case "LOW_FILAMENT":
      return d.tray ? t("todo.text.lowFilament", { tray: str(d.tray), grams: str(d.grams) }) : t("todo.text.lowFilamentPlain");
  }
}

function KindPill({ kind }: { kind: TodoItem["kind"] }) {
  const { t } = useOpsT();
  return (
    <span className={cn("inline-flex h-6 w-fit items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap", TONE[kind])}>
      <i className={cn("size-1.5 rounded-full", DOT[kind])} />
      {t(`todo.kind.${kind}`)}
    </span>
  );
}

type Open = { kind: "clear"; item: TodoItem } | { kind: "dispose"; item: TodoItem } | null;

export function TodoPage() {
  const { t } = useOpsT();
  const { t: tm } = useTranslation();
  const desktop = useMedia(DESKTOP);
  const navigate = useNavigate();
  const age = useAge();
  const [params, setParams] = useSearchParams();
  const tab = (TABS.find((k) => k === params.get("tab")) ?? "all") as Tab;
  const page = Math.max(1, Number(params.get("page")) || 1);
  const todo = useLoad(() => items(api.GET("/todo")), [], REFRESH_MS);
  const overview = useLoad(() => ok(api.GET("/overview")), [], REFRESH_MS);
  const [open, setOpen] = useState<Open>(null);

  const all = todo.data ?? [];
  const counts = { all: all.length, printer: all.filter((i) => i.printerId).length, order: all.filter((i) => !i.printerId).length };
  const shown = all.filter((i) => tab === "all" || (tab === "printer" ? !!i.printerId : !i.printerId));
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const rows = desktop ? shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) : shown;
  const set = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true });
  };

  const go = (item: TodoItem) => {
    if (item.kind === "CLEAR_BED" && item.printerId) return setOpen({ kind: "clear", item });
    if (item.kind === "UNCLAIMED" && item.orderId) return setOpen({ kind: "dispose", item });
    if (item.printerId) return navigate(`/console/printers/${item.printerId}`);
    if (item.orderNumber != null) navigate(`/console/orders/${item.orderNumber}`);
  };
  const done = () => {
    setOpen(null);
    todo.reload();
  };

  const subject = (item: TodoItem) => item.printerName ?? orderNo(item.orderNumber);
  const text = (item: TodoItem) => detail(item, overview.data?.printers, t, tm).trim();
  return (
    <ConsolePage wide>
      <PageHeader title={t("todo.title")} compact={!desktop} />
      <nav aria-label={t("todo.title")} className={cn("flex gap-1", !desktop && "-mx-4 gap-0.5 overflow-x-auto px-4")}>
        {TABS.map((k) => (
          <TabLink key={k} active={tab === k} label={t(`todo.tab.${k}`)} count={todo.data ? counts[k] : undefined} onClick={() => set({ tab: k === "all" ? null : k, page: null })} compact={!desktop} />
        ))}
      </nav>
      {todo.failed && !todo.data ? (
        <LoadFailed title={t("todo.loadFailed")} error={todo.error} onRetry={todo.reload} />
      ) : todo.data && shown.length === 0 ? (
        <p className="m-0 rounded-2xl bg-card py-14 text-center text-sm text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)]">{t("todo.empty")}</p>
      ) : desktop ? (
        <div className="overflow-hidden rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)]">
          <div className="grid h-10 grid-cols-[140px_minmax(0,1fr)_120px_24px] items-center gap-4 px-5 text-xs text-muted-foreground">
            <span>{t("todo.col.kind")}</span>
            <span>{t("todo.col.content")}</span>
            <span>{t("todo.col.waited")}</span>
            <span />
          </div>
          <ul className="m-0 list-none p-0">
            {rows.map((item, i) => (
              <li key={`${item.kind}-${item.printerId ?? ""}-${item.orderId ?? i}`}>
                <button type="button" onClick={() => go(item)} className="grid min-h-14 w-full grid-cols-[140px_minmax(0,1fr)_120px_24px] items-center gap-4 px-5 text-left shadow-[0_-1px_0_var(--border)] hover:bg-muted/40">
                  <KindPill kind={item.kind} />
                  <span className="flex min-w-0 items-baseline gap-2.5 text-sm">
                    <span className="flex-none font-mono text-[13px] font-semibold">{subject(item)}</span>
                    <span className="truncate text-foreground-2">{text(item)}</span>
                  </span>
                  <span className="text-[13px] text-muted-foreground">{age(item.since)}</span>
                  <ChevronRight className="size-4 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between px-5 py-3 shadow-[inset_0_1px_0_var(--border)]">
            <span className="text-[13px] text-muted-foreground">{t("todo.total", { count: shown.length })}</span>
            <Pager page={page} pages={pages} onPage={(p) => set({ page: p > 1 ? String(p) : null })} />
          </div>
        </div>
      ) : (
        <ul className="m-0 flex list-none flex-col overflow-hidden rounded-2xl bg-card p-0 shadow-[inset_0_0_0_1px_var(--border)]">
          {rows.map((item, i) => (
            <li key={`${item.kind}-${item.printerId ?? ""}-${item.orderId ?? i}`} className="shadow-[0_-1px_0_var(--border)] first:shadow-none">
              <button type="button" onClick={() => go(item)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="flex items-center gap-2">
                    <KindPill kind={item.kind} />
                    <span className="ml-auto text-xs text-muted-foreground">{age(item.since)}</span>
                  </span>
                  <span className="flex min-w-0 items-baseline gap-2 text-sm">
                    <span className="flex-none font-mono text-[13px] font-semibold">{subject(item)}</span>
                    <span className="truncate text-foreground-2">{text(item)}</span>
                  </span>
                </span>
                <ChevronRight className="size-4 flex-none text-muted-foreground" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {open?.kind === "clear" && <ClearFromTodo item={open.item} onClose={() => setOpen(null)} onDone={done} />}
      {open?.kind === "dispose" && <DisposeDialog item={open.item} phone={!desktop} onClose={() => setOpen(null)} onDone={done} />}
    </ConsolePage>
  );
}

/** The printer page's 已清板 dialog, opened from the list once the printer's details have loaded. */
function ClearFromTodo({ item, onClose, onDone }: { item: TodoItem; onClose: () => void; onDone: () => void }) {
  const { t } = useOpsT();
  const printer = useLoad(() => ok(api.GET("/printers/{printerId}", { params: { path: { printerId: item.printerId! } } })), [item.printerId]);
  /* Without the printer there is no dialog to show: say so and let the row be pressed again. */
  useEffect(() => {
    if (printer.failed && !printer.data) {
      toast.failed(t("todo.printerFailed"));
      onClose();
    }
  }, [printer.failed]);
  if (!printer.data) return null;
  return <ClearedDialog printer={printer.data} open onClose={onClose} onDone={onDone} />;
}

/** An uncollected order put aside for good: the reason is required and hidden from the applicant unless ticked. */
function DisposeDialog({ item, phone, onClose, onDone }: { item: TodoItem; phone: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useOpsT();
  const [reason, setReason] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const no = orderNo(item.orderNumber);
  const send = async () => {
    setBusy(true);
    const r = await attempt(api.POST("/orders/{orderId}/dispose", { params: { path: { orderId: item.orderId! }, header: { "Idempotency-Key": idempotencyKey() } }, body: { expectedStatus: "READY", reason: reason.trim(), reasonVisible: visible } }));
    setBusy(false);
    if (r.ok) {
      toast.success(t("todo.dispose.done", { no }));
      return onDone();
    }
    if (r.failure.code === "STATE_CONFLICT") {
      toast.failed(t("todo.handled"));
      return onDone();
    }
    setError(t("review.error.OTHER"));
  };
  return (
    <Dialog
      open
      onOpenChange={(v) => !v && onClose()}
      sheet={phone}
      title={t("todo.dispose.title")}
      description={t("todo.dispose.sub", { no, owner: str(item.data?.ownerName), slot: str(item.data?.storageSlot) })}
      actions={
        <>
          <Button variant="soft" size="lg" className="h-11" onClick={onClose}>
            {t("todo.dispose.cancel")}
          </Button>
          <Button variant="ink" size="lg" className="h-11" pending={busy} disabled={!reason.trim()} onClick={() => void send()}>
            {t("todo.dispose.confirm")}
          </Button>
        </>
      }
    >
      {error && <FormAlert>{error}</FormAlert>}
      <Field label={t("todo.dispose.reason")}>{(id) => <Input id={id} value={reason} autoFocus onChange={(e) => setReason(e.target.value)} />}</Field>
      <label className="flex items-center gap-2.5 text-sm">
        <Checkbox checked={visible} onChange={setVisible} label={t("todo.dispose.visible")} />
        {t("todo.dispose.visible")}
      </label>
    </Dialog>
  );
}
