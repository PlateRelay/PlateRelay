import type { components } from "@platerelay/shared/api";
import { Check, ChevronRight, Clock, Copy, Plus, Server } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { ConsolePage } from "@/components/ConsolePage";
import { Drawer, GroupLabel, InfoRow, shortTime, StatePill } from "@/components/console/admin";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormAlert, Input } from "@/components/ui/field";
import { LoadFailed } from "@/components/ui/states";
import { useSystemT } from "@/i18n/system";
import { api, idempotencyKey } from "@/lib/api";
import { copyText } from "@/lib/clipboard";
import { attempt } from "@/lib/problem";
import { formatClock, useNow } from "@/lib/time";
import { toast } from "@/lib/toast";
import { items, useLoad } from "@/lib/useLoad";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { DESKTOP } from "@/shells/ApplicantShell";

/*
 * The daemons that run next to the printers. Each row shows whether it is connected, how fast it
 * answers, what it runs on and its printers by state. A row opens its details: rename it, see the
 * host's load and the key it signs in with, replace that key (when the machine is lost or replaced),
 * or delete it so its printers can move to another daemon.
 */

type Daemon = components["schemas"]["Daemon"];
type Enrollment = components["schemas"]["Enrollment"];
type Platform = keyof Enrollment["commands"];
type SysT = ReturnType<typeof useSystemT>["t"];

const PLATFORMS: Platform[] = ["linux", "windows", "docker"];
const PLATFORM_NAME: Record<string, string> = { linux: "Linux", windows: "Windows", docker: "Docker", darwin: "macOS", macos: "macOS" };
const platformName = (p: string | null) => (p ? (PLATFORM_NAME[p.toLowerCase()] ?? p) : null);
const REFRESH_MS = 10_000;
const GB = 1024 ** 3;
const gb = (bytes: number) => (bytes / GB).toFixed(bytes < 10 * GB ? 1 : 0);

/** "3 台 · 1 工作 · 1 待清板 · 1 可用". */
function printersText(d: Daemon, t: SysT) {
  const c = d.printerCounts;
  const parts = (["working", "clearingRequired", "attention", "available", "offline"] as const).filter((k) => c[k] > 0).map((k) => t(`daemons.state.${k}`, { n: c[k] }));
  return [t("daemons.printerCount", { count: d.printerCount }), ...parts].join(" · ");
}

function Online({ daemon }: { daemon: Daemon }) {
  const { t } = useSystemT();
  return daemon.online ? <StatePill tone="ok">{t("daemons.online")}</StatePill> : <StatePill tone="idle">{t("daemons.offline")}</StatePill>;
}

function Upgradable() {
  const { t } = useSystemT();
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-status-busy-surface px-2.5 text-xs font-semibold text-status-busy">
      <i className="size-1.5 rounded-full bg-status-busy-dot" />
      {t("daemons.upgradable")}
    </span>
  );
}

export function DaemonsPage() {
  const { t } = useSystemT();
  const desktop = useMedia(DESKTOP);
  const list = useLoad(() => items(api.GET("/daemons")), [], REFRESH_MS);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const daemons = list.data ?? [];
  const opened = daemons.find((d) => d.id === openId);
  const where = (d: Daemon) => d.connectedIp ?? (d.lastSeenAt ? t("daemons.lastSeen", { at: shortTime(d.lastSeenAt) }) : t("daemons.neverSeen"));

  const add = (
    <Button variant="ink" size={desktop ? "lg" : "md"} onClick={() => setAdding(true)}>
      <Plus />
      {t("daemons.add")}
    </Button>
  );
  const cols = "grid-cols-[minmax(0,1.2fr)_90px_70px_90px_minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,2fr)_20px]";
  return (
    <ConsolePage wide>
      <PageHeader title={t("daemons.title")} compact={!desktop} actions={add} />
      {list.failed && !list.data ? (
        <LoadFailed title={t("daemons.loadFailed")} error={list.error} onRetry={list.reload} />
      ) : list.data && daemons.length === 0 ? (
        <p className="m-0 rounded-2xl bg-card py-14 text-center text-sm text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)]">{t("daemons.empty")}</p>
      ) : desktop ? (
        <div className="overflow-hidden rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)]">
          <div className={cn("grid h-11 items-center gap-4 px-5 text-xs text-muted-foreground", cols)}>
            <span>{t("daemons.col.name")}</span>
            <span>{t("daemons.col.state")}</span>
            <span>{t("daemons.col.latency")}</span>
            <span>{t("daemons.col.platform")}</span>
            <span>{t("daemons.col.version")}</span>
            <span>{t("daemons.col.ip")}</span>
            <span>{t("daemons.col.printers")}</span>
            <span />
          </div>
          <ul className="m-0 list-none p-0">
            {daemons.map((d) => (
              <li key={d.id} className="shadow-[0_-1px_0_var(--border)]">
                <button type="button" onClick={() => setOpenId(d.id)} className={cn("grid min-h-16 w-full items-center gap-4 px-5 text-left text-sm hover:bg-muted/40", cols)}>
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="grid size-9 flex-none place-items-center rounded-[10px] bg-muted">
                      <Server className="size-[18px] text-foreground-2" />
                    </span>
                    <span className="truncate font-semibold">{d.name}</span>
                  </span>
                  <Online daemon={d} />
                  <span className="tabular-nums">{d.latencyMs != null ? t("daemons.ms", { n: d.latencyMs }) : t("dash")}</span>
                  <span>{platformName(d.platform) ?? t("dash")}</span>
                  <span className="flex items-center gap-2">
                    {d.daemonVersion ?? t("dash")}
                    {d.needsUpgrade && <Upgradable />}
                  </span>
                  <span className={cn("truncate tabular-nums", !d.online && "text-muted-foreground")}>{where(d)}</span>
                  <span className="truncate">{printersText(d, t)}</span>
                  <ChevronRight className="size-4 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <ul className="m-0 list-none overflow-hidden rounded-2xl bg-card p-0 shadow-[inset_0_0_0_1px_var(--border)]">
          {daemons.map((d) => (
            <li key={d.id} className="shadow-[0_-1px_0_var(--border)] first:shadow-none">
              <button type="button" onClick={() => setOpenId(d.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    <span className="truncate">{d.name}</span>
                    <Online daemon={d} />
                    {d.needsUpgrade && <Upgradable />}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {[platformName(d.platform), d.daemonVersion, d.online ? t("daemons.printerCountShort", { count: d.printerCount }) : where(d)].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <ChevronRight className="size-4 flex-none text-muted-foreground" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {opened && <DaemonDrawer key={opened.id} daemon={opened} phone={!desktop} onClose={() => setOpenId(null)} onChanged={list.reload} />}
      {adding && <InstallDialog phone={!desktop} count={daemons.length} onClose={() => setAdding(false)} />}
    </ConsolePage>
  );
}

function Meter({ used, total }: { used: number; total: number }) {
  return (
    <span className="h-1 w-full max-w-[336px] overflow-hidden rounded-full bg-track">
      <i className="block h-full rounded-full bg-foreground" style={{ width: `${Math.min(100, (used / total) * 100)}%` }} />
    </span>
  );
}

/* A key fingerprint drawn as an 8×8 grid in four shades, so two keys can be told apart at a glance. */
const SHADES = ["fill-neutral-900 dark:fill-neutral-100", "fill-slate-600", "fill-neutral-400", "fill-neutral-200 dark:fill-neutral-700"];
function KeyArt({ hex }: { hex: string }) {
  /* Hex gives its own bits; any other text (say base64) uses each character's code, four bits at a time. */
  const nibbles = /^[0-9a-f]+$/i.test(hex) ? Array.from(hex, (c) => parseInt(c, 16)) : Array.from(hex, (c) => c.charCodeAt(0) & 15);
  while (nibbles.length < 32) nibbles.push(0);
  const cells = Array.from({ length: 64 }, (_, i) => (nibbles[Math.floor(i / 2)]! >> ((i % 2) * 2)) & 3);
  return (
    <svg viewBox="0 0 8 8" className="size-24 flex-none rounded-lg" aria-hidden>
      {cells.map((c, i) => (
        <rect key={i} x={i % 8} y={Math.floor(i / 8)} width="1.02" height="1.02" className={SHADES[c]} />
      ))}
    </svg>
  );
}

function DaemonDrawer({ daemon, phone, onClose, onChanged }: { daemon: Daemon; phone: boolean; onClose: () => void; onChanged: () => void }) {
  const { t } = useSystemT();
  const [name, setName] = useState(daemon.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [dialog, setDialog] = useState<"rekey" | "delete" | null>(null);
  const [reinstall, setReinstall] = useState<Enrollment | null>(null);
  const stats = daemon.hostStats;
  const fp = daemon.keyFingerprint?.replace(/^SHA256:/i, "") ?? null;
  /* Shown exactly as the panel sends it (case matters in base64), only grouped by four. */
  const fpText = fp ? (fp.match(/.{1,4}/g) ?? []).join(" ") : null;

  const save = async () => {
    if (!name.trim() || name.trim() === daemon.name) return onClose();
    setBusy(true);
    const r = await attempt(api.PATCH("/daemons/{daemonId}", { params: { path: { daemonId: daemon.id }, header: { "Idempotency-Key": idempotencyKey() } }, body: { version: daemon.version, name: name.trim() } }));
    setBusy(false);
    if (!r.ok) return setError(t(r.failure.code === "VERSION_CONFLICT" ? "error.VERSION_CONFLICT" : "error.OTHER"));
    toast.success(t("daemons.saved"));
    onChanged();
    onClose();
  };

  return (
    <Drawer
      open
      onClose={onClose}
      phone={phone}
      title={daemon.name}
      footer={
        <>
          <Button variant="soft" size="lg" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button variant="ink" size="lg" pending={busy} disabled={!name.trim()} onClick={() => void save()}>
            {t("save")}
          </Button>
        </>
      }
    >
      <div className={cn("flex flex-col gap-6", phone && "rounded-2xl bg-card p-4 shadow-[inset_0_0_0_1px_var(--border)]")}>
        {error && <FormAlert>{error}</FormAlert>}
        <Field label={t("daemons.name")}>{(id) => <Input id={id} className="h-10 rounded-[10px]" value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        <section className="flex flex-col gap-1">
          <GroupLabel>{t("daemons.info")}</GroupLabel>
          <InfoRow label={t("daemons.status")}>
            <Online daemon={daemon} />
          </InfoRow>
          <InfoRow label={t("daemons.platform")}>{platformName(daemon.platform) ?? t("dash")}</InfoRow>
          <InfoRow label={t("daemons.version")}>
            {daemon.daemonVersion ? (
              <span className="flex items-center gap-2">
                {daemon.needsUpgrade ? daemon.daemonVersion : `${daemon.daemonVersion} · ${t("daemons.latest")}`}
                {daemon.needsUpgrade && <Upgradable />}
              </span>
            ) : (
              t("dash")
            )}
          </InfoRow>
          <InfoRow label={t("daemons.ip")}>{daemon.connectedIp ?? (daemon.lastSeenAt ? t("daemons.lastSeen", { at: shortTime(daemon.lastSeenAt) }) : t("daemons.neverSeen"))}</InfoRow>
          {daemon.latencyMs != null && <InfoRow label={t("daemons.latency")}>{t("daemons.ms", { n: daemon.latencyMs })}</InfoRow>}
          {stats?.cpuPercent != null && <InfoRow label={t("daemons.cpu")}>{t("daemons.percent", { n: Math.round(stats.cpuPercent) })}</InfoRow>}
          {stats?.memUsedBytes != null && stats.memTotalBytes ? (
            <InfoRow label={t("daemons.memory")}>
              <span className="grid grid-cols-[120px_minmax(0,1fr)] items-center gap-3">
                {t("daemons.gb", { used: gb(stats.memUsedBytes), total: gb(stats.memTotalBytes) })}
                <Meter used={stats.memUsedBytes} total={stats.memTotalBytes} />
              </span>
            </InfoRow>
          ) : null}
          {stats?.diskFreeBytes != null && stats.diskTotalBytes ? (
            <InfoRow label={t("daemons.disk")}>
              <span className="grid grid-cols-[120px_minmax(0,1fr)] items-center gap-3">
                {t("daemons.gb", { used: gb(stats.diskTotalBytes - stats.diskFreeBytes), total: gb(stats.diskTotalBytes) })}
                <Meter used={stats.diskTotalBytes - stats.diskFreeBytes} total={stats.diskTotalBytes} />
              </span>
            </InfoRow>
          ) : null}
        </section>
        <section className="flex flex-col gap-3">
          <GroupLabel>{t("daemons.fingerprint")}</GroupLabel>
          {fp && fpText ? (
            <div className="flex items-start gap-4">
              <span className="rounded-xl p-2 shadow-[inset_0_0_0_1px_var(--border)]">
                <KeyArt hex={fp} />
              </span>
              <span className="flex min-w-0 flex-1 items-start justify-between gap-2 self-center">
                <span className="max-w-[200px] font-mono text-sm/6">{fpText}</span>
                <button type="button" aria-label={t("daemons.copyFingerprint")} onClick={() => void copyText(fp).then(setCopied)} className="grid size-8 flex-none place-items-center rounded-full text-muted-foreground hover:bg-muted">
                  {copied ? <Check className="size-4 text-status-ok" /> : <Copy className="size-4" />}
                </button>
              </span>
            </div>
          ) : (
            <p className="m-0 text-sm text-muted-foreground">{t("daemons.noKey")}</p>
          )}
          <Button variant="soft" className="w-fit" onClick={() => setDialog("rekey")}>
            {t("daemons.rekey")}
          </Button>
        </section>
        <section className="flex flex-col gap-2">
          <GroupLabel>{t("daemons.printers")}</GroupLabel>
          <span className="flex items-center justify-between gap-3 text-sm">
            {printersText(daemon, t)}
            <Link to="/console/printers" className="inline-flex flex-none items-center gap-1 font-semibold">
              {t("daemons.viewPrinters")}
              <ChevronRight className="size-4" />
            </Link>
          </span>
        </section>
        <Button variant="danger" className="w-fit" onClick={() => setDialog("delete")}>
          {t("daemons.delete")}
        </Button>
      </div>
      {dialog && (
        <ReasonDialog
          kind={dialog}
          daemon={daemon}
          phone={phone}
          onClose={() => setDialog(null)}
          onDone={(e) => {
            setDialog(null);
            onChanged();
            if (e) setReinstall(e);
            else onClose();
          }}
        />
      )}
      {reinstall && <InstallDialog phone={phone} enrollment={reinstall} title={t("daemons.install.reinstallTitle", { name: daemon.name })} onClose={() => setReinstall(null)} />}
    </Drawer>
  );
}

/** Replacing the key or deleting: both need a reason, which goes into the audit log. Deleting lists the printers that will be unbound. */
function ReasonDialog({ kind, daemon, phone, onClose, onDone }: { kind: "rekey" | "delete"; daemon: Daemon; phone: boolean; onClose: () => void; onDone: (e: Enrollment | null) => void }) {
  const { t } = useSystemT();
  const { t: tm } = useTranslation();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const printers = useLoad(() => (kind === "delete" ? items(api.GET("/printers")) : Promise.resolve([])), [kind]);
  const mine = (printers.data ?? []).filter((p) => p.daemon?.id === daemon.id);
  const send = async () => {
    setBusy(true);
    setError(null);
    const params = { path: { daemonId: daemon.id }, header: { "Idempotency-Key": idempotencyKey() } };
    const body = { version: daemon.version, reason: reason.trim() };
    if (kind === "rekey") {
      const r = await attempt(api.POST("/daemons/{daemonId}/rekey", { params, body }));
      setBusy(false);
      if (!r.ok) return setError(t(r.failure.code === "VERSION_CONFLICT" ? "error.VERSION_CONFLICT" : "error.OTHER"));
      return onDone(r.data);
    }
    const r = await attempt(api.DELETE("/daemons/{daemonId}", { params, body }));
    setBusy(false);
    if (!r.ok) return setError(t(r.failure.code === "VERSION_CONFLICT" ? "error.VERSION_CONFLICT" : "error.OTHER"));
    toast.success(t("daemons.deleted", { name: daemon.name }));
    onDone(null);
  };
  return (
    <Dialog
      open
      onOpenChange={(v) => !v && onClose()}
      role="alertdialog"
      sheet={phone}
      width={440}
      title={t(kind === "rekey" ? "daemons.rekeyTitle" : "daemons.deleteTitle", { name: daemon.name })}
      description={t(kind === "rekey" ? "daemons.rekeyBody" : "daemons.deleteBody")}
      actions={
        <>
          <Button variant="soft" size="lg" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button variant={kind === "rekey" ? "ink" : "danger"} size="lg" pending={busy} disabled={!reason.trim()} onClick={() => void send()}>
            {t(kind === "rekey" ? "daemons.rekeyConfirm" : "daemons.deleteConfirm")}
          </Button>
        </>
      }
    >
      {error && <FormAlert>{error}</FormAlert>}
      {kind === "delete" && mine.length > 0 && (
        <ul className="m-0 flex max-h-56 list-none flex-col overflow-y-auto rounded-xl p-0 shadow-[inset_0_0_0_1px_var(--border)]">
          {mine.map((p) => (
            <li key={p.id} className="flex items-center justify-between px-3.5 py-2.5 text-sm shadow-[0_-1px_0_var(--border)] first:shadow-none">
              <span className="font-semibold">{p.name}</span>
              <span className="text-xs text-muted-foreground">{tm(`printers.filter.${p.state}`)}</span>
            </li>
          ))}
        </ul>
      )}
      <Field label={t("daemons.reason")}>{(id) => <Input id={id} className="h-10 rounded-[10px]" value={reason} autoFocus onChange={(e) => setReason(e.target.value)} />}</Field>
    </Dialog>
  );
}

/**
 * The one-time install command for each platform, valid for a short while. Adding a daemon makes one
 * when the dialog opens; replacing a key hands in the one the panel returned.
 */
function InstallDialog({ phone, count = 0, enrollment, title, onClose }: { phone: boolean; count?: number; enrollment?: Enrollment; title?: string; onClose: () => void }) {
  const { t } = useSystemT();
  const now = useNow(1000);
  const [platform, setPlatform] = useState<Platform>("linux");
  const [made, setMade] = useState<Enrollment | null>(enrollment ?? null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const create = async () => {
    setFailed(false);
    const r = await attempt(api.POST("/daemons/enrollments", { params: { header: { "Idempotency-Key": idempotencyKey() } }, body: { name: t("daemons.defaultName", { n: count + 1 }) } }));
    if (r.ok) setMade(r.data);
    else setFailed(true);
  };
  useEffect(() => {
    if (!enrollment) void create();
  }, []);
  const expired = made ? Date.parse(made.expiresAt) <= now : false;
  const command = made?.commands[platform] ?? "";
  return (
    <Dialog
      open
      onOpenChange={(v) => !v && onClose()}
      sheet={phone}
      width={600}
      title={title ?? t("daemons.add")}
      actions={
        <Button variant="soft" size="lg" onClick={onClose}>
          {t("close")}
        </Button>
      }
    >
      <div className="flex flex-col gap-2.5">
        <span className="text-sm font-semibold">{t("daemons.install.platform")}</span>
        <div role="radiogroup" aria-label={t("daemons.install.platform")} className="grid grid-cols-3 gap-1 rounded-full bg-muted p-1">
          {PLATFORMS.map((p) => (
            <button key={p} type="button" role="radio" aria-checked={platform === p} onClick={() => setPlatform(p)} className={cn("h-9 rounded-full text-sm font-semibold", platform === p ? "bg-card text-foreground shadow-sm" : "text-foreground-2")}>
              {PLATFORM_NAME[p]}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2.5">
        <span className="text-sm font-semibold">{t("daemons.install.command")}</span>
        {failed ? (
          <FormAlert>{t("error.OTHER")}</FormAlert>
        ) : (
          <div className={cn("relative rounded-xl bg-muted py-3.5 pr-14 pl-4", expired && "opacity-50")}>
            <code className="block font-mono text-[13px]/[22px] break-all whitespace-pre-wrap">{command || "\u00A0"}</code>
            <button
              type="button"
              aria-label={t("daemons.install.copyCommand")}
              disabled={!command || expired}
              onClick={() => void copyText(command).then(setCopied)}
              className="absolute top-2.5 right-2.5 grid size-9 place-items-center rounded-[10px] bg-card shadow-[0_1px_2px_rgba(0,0,0,.08)]"
            >
              {copied ? <Check className="size-4 text-status-ok" /> : <Copy className="size-4" />}
            </button>
          </div>
        )}
        {made && (
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="size-3.5" />
            {expired ? t("daemons.install.expired") : t("daemons.install.expires", { at: formatClock(made.expiresAt) })}
            {expired && !enrollment && (
              <button type="button" onClick={() => void create()} className="ml-1 font-semibold text-foreground underline underline-offset-2">
                {t("daemons.install.regenerate")}
              </button>
            )}
          </span>
        )}
      </div>
    </Dialog>
  );
}
