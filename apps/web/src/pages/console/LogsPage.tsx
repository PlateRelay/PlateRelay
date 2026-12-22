import type { components } from "@platerelay/shared/api";
import { Check, ChevronDown, ChevronRight, Copy, Search, Server, Settings2 } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { toast } from "@/lib/toast";
import { useTranslation } from "react-i18next";
import { NavLink, useLocation, useSearchParams } from "react-router";
import { Avatar } from "@/components/Avatar";
import { ConsolePage } from "@/components/ConsolePage";
import { Drawer, GroupLabel, InfoRow, StatePill } from "@/components/console/admin";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { LoadFailed } from "@/components/ui/states";
import { useSystemT } from "@/i18n/system";
import { systemEn } from "@/i18n/system.en";
import { systemZhCN } from "@/i18n/system.zh-CN";
import { api } from "@/lib/api";
import { copyText } from "@/lib/clipboard";
import { useLoad } from "@/lib/useLoad";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { DESKTOP } from "@/shells/ApplicantShell";

/*
 * Two logs. The audit log records who did what to which object, newest first, with the fields that
 * changed. The system log keeps the panel's warnings and errors, one row per recurring problem with
 * how often it happened; it can be searched by the request ID people see on an error message.
 */

type AuditEntry = components["schemas"]["AuditEntry"];
type SystemLogEntry = components["schemas"]["SystemLogEntry"];

const PAGE_SIZE = 20;
const RANGES = ["d1", "d7", "d30", "all"] as const;
type Range = (typeof RANGES)[number];
const DAYS: Record<Range, number | null> = { d1: 1, d7: 7, d30: 30, all: null };
const TABS = ["audit", "system"] as const;
const ACTIONS = ["settings.update", "printer.tray.update", "printer.attention.release", "printer.pause", "printer.stop", "queue.reorder", "order.approve", "order.reject", "order.cancel", "user.update", "invite.create", "daemon.rekey", "daemon.delete", "announcement.publish"];
const TARGETS = ["order", "printer", "settings", "user", "daemon", "invite", "catalog", "form", "announcement"];
const SOURCES = ["panel", "email", "feishu", "sms", "captcha", "backup", "storage", "timelapse", "daemon"];
const LEVEL_TONE = { WARN: "wait", ERROR: "alert" } as const;

/** "11/22 16:31:05". */
function stamp(at: string) {
  const d = new Date(at);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/** A label from one of the log's lists (actions, targets, sources), or the code itself when the panel sends one this page does not know. */
function useLabel() {
  const { i18n } = useTranslation();
  const logs = (i18n.language.startsWith("en") ? systemEn : systemZhCN).logs;
  const pick = (group: Record<string, string>) => (code: string) => group[code.replace(/\./g, "_")] ?? code;
  return { action: pick(logs.actions), target: pick(logs.targets), source: pick(logs.sources) };
}

/** Grows page by page through a cursor-paged list; starts again whenever the query changes. */
function useCursorList<T>(fetch: (cursor: string | undefined) => Promise<{ items: T[]; nextCursor: string | null } | undefined>, deps: unknown[]) {
  const { t } = useSystemT();
  const first = useLoad(() => fetch(undefined), deps);
  const [list, setList] = useState<T[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!first.data) return;
    setList(first.data.items);
    setCursor(first.data.nextCursor);
  }, [first.data]);
  /* A page asked for before the query changed must not join the new list. */
  const generation = useRef(0);
  const key = JSON.stringify(deps);
  useEffect(() => {
    generation.current += 1;
    setCursor(null);
    setBusy(false);
    setList([]);
  }, [key]);
  const more = async () => {
    if (!cursor) return;
    const mine = generation.current;
    setBusy(true);
    const page = await fetch(cursor).catch(() => {
      if (mine === generation.current) toast.failed(t("logs.loadFailed"));
      return undefined;
    });
    if (mine !== generation.current) return;
    setBusy(false);
    if (page) {
      setList((l) => [...l, ...page.items]);
      setCursor(page.nextCursor);
    }
  };
  return { first, list, cursor, busy, more };
}

export function LogsPage() {
  const { t } = useSystemT();
  const desktop = useMedia(DESKTOP);
  const system = useLocation().pathname.endsWith("/system");
  return (
    <ConsolePage wide>
      <PageHeader title={t("logs.title")} compact={!desktop} />
      <nav className="flex gap-6 shadow-[inset_0_-1px_0_var(--border)]">
        {TABS.map((k) => (
          <NavLink
            key={k}
            to={k === "audit" ? "/console/audit" : "/console/audit/system"}
            end
            className={cn("-mb-px flex h-10 items-center border-b-2 text-sm font-semibold", (k === "system") === system ? "border-foreground text-foreground" : "border-transparent text-muted-foreground")}
          >
            {t(`logs.tab.${k}`)}
          </NavLink>
        ))}
      </nav>
      {system ? <SystemLog desktop={desktop} /> : <AuditLog desktop={desktop} />}
    </ConsolePage>
  );
}

/** A pill that opens a menu: "时间 最近 7 天 ⌄". */
function FilterMenu<V extends string>({ label, value, options, onChange }: { label: string; value: V | ""; options: { value: V | ""; text: string }[]; onChange: (v: V | "") => void }) {
  const current = options.find((o) => o.value === value)?.text ?? options[0]?.text;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="inline-flex h-10 flex-none items-center gap-1.5 rounded-full bg-card px-3.5 text-sm shadow-[inset_0_0_0_1px_var(--border)]">
        {label && <span className="text-muted-foreground">{label}</span>}
        <span className="font-semibold">{current}</span>
        <ChevronDown className="size-4 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 overflow-y-auto">
        {options.map((o) => (
          <DropdownMenuItem key={o.value || "all"} onSelect={() => onChange(o.value)}>
            <span className="flex-1">{o.text}</span>
            {o.value === value && <Check className="size-4" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function useFilters() {
  const [params, setParams] = useSearchParams();
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };
  return { params, set };
}

function Table({ head, cols, children, empty, footer }: { head: string[]; cols: string; children: ReactNode; empty: boolean; footer?: ReactNode }) {
  const { t } = useSystemT();
  if (empty) return <p className="m-0 rounded-2xl bg-card py-14 text-center text-sm text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)]">{t("logs.empty")}</p>;
  return (
    <div className="overflow-hidden rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)]">
      <div className={cn("grid h-11 items-center gap-4 px-5 text-xs text-muted-foreground", cols)}>
        {head.map((h, i) => (
          <span key={i}>{h}</span>
        ))}
      </div>
      <ul className="m-0 list-none p-0">{children}</ul>
      {footer}
    </div>
  );
}

function ActorIcon({ entry }: { entry: AuditEntry }) {
  if (entry.actor) return <Avatar name={entry.actor.name} src={entry.actor.avatarUrl} className="size-7 text-xs" />;
  const Icon = entry.actorType === "DAEMON" ? Server : Settings2;
  return (
    <span className="grid size-7 flex-none place-items-center rounded-full bg-muted">
      <Icon className="size-3.5 text-foreground-2" />
    </span>
  );
}

function AuditLog({ desktop }: { desktop: boolean }) {
  const { t } = useSystemT();
  const label = useLabel();
  const { params, set } = useFilters();
  const range = (RANGES.find((r) => r === params.get("range")) ?? "d7") as Range;
  const actorId = params.get("actor") ?? "";
  const action = params.get("action") ?? "";
  const targetType = params.get("target") ?? "";
  const users = useLoad(() => api.GET("/users", { params: { query: { limit: 100 } } }).then((r) => r.data?.items ?? []), []);
  const from = DAYS[range] ? new Date(Date.now() - DAYS[range]! * 86_400_000).toISOString() : undefined;
  const { first, list, cursor, busy, more } = useCursorList<AuditEntry>(
    (c) =>
      api
        .GET("/audit", { params: { query: { limit: PAGE_SIZE, ...(c ? { cursor: c } : {}), ...(from ? { from } : {}), ...(actorId ? { actorId } : {}), ...(action ? { action } : {}), ...(targetType ? { targetType } : {}) } } })
        .then((r) => {
          if (r.error) throw r.error;
          return r.data;
        }),
    [range, actorId, action, targetType],
  );
  const [open, setOpen] = useState<AuditEntry | null>(null);

  const actor = (e: AuditEntry) => e.actor?.name ?? t(`logs.actorType.${e.actorType}`);
  const target = (e: AuditEntry) => [e.targetType ? label.target(e.targetType) : null, e.targetId].filter(Boolean).join(" · ") || t("dash");
  const note = (e: AuditEntry) => e.reason ?? null;
  const result = (e: AuditEntry) => (e.result === "OK" ? null : <StatePill tone={e.result === "FAILED" ? "alert" : "wait"}>{t(`logs.result.${e.result}`)}</StatePill>);
  const rangeMenu = <FilterMenu label={desktop ? t("logs.range.label") : ""} value={range} options={RANGES.map((r) => ({ value: r, text: t(`logs.range.${r}`) }))} onChange={(v) => set("range", v === "d7" ? "" : v)} />;
  const cols = "grid-cols-[150px_minmax(0,1.2fr)_minmax(0,1.8fr)_minmax(0,1.2fr)_90px_20px]";
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {rangeMenu}
        <FilterMenu label={t("logs.actor")} value={actorId} options={[{ value: "", text: t("logs.all") }, ...(users.data ?? []).map((u) => ({ value: u.id, text: u.displayName }))]} onChange={(v) => set("actor", v)} />
        <FilterMenu label={t("logs.action")} value={action} options={[{ value: "", text: t("logs.all") }, ...ACTIONS.map((a) => ({ value: a, text: label.action(a) }))]} onChange={(v) => set("action", v)} />
        <FilterMenu label={t("logs.target")} value={targetType} options={[{ value: "", text: t("logs.all") }, ...TARGETS.map((a) => ({ value: a, text: label.target(a) }))]} onChange={(v) => set("target", v)} />
      </div>
      {first.failed && !first.data ? (
        <LoadFailed title={t("logs.loadFailed")} error={first.error} onRetry={first.reload} />
      ) : !first.data ? null : desktop ? (
        <Table head={[t("logs.col.at"), t("logs.col.actor"), t("logs.col.action"), t("logs.col.target"), t("logs.col.result"), ""]} cols={cols} empty={list.length === 0}>
          {list.map((e) => (
            <li key={e.id} className="shadow-[0_-1px_0_var(--border)]">
              <button type="button" onClick={() => setOpen(e)} className={cn("grid min-h-14 w-full items-center gap-4 px-5 py-2 text-left text-sm hover:bg-muted/40", cols)}>
                <span className="tabular-nums">{stamp(e.at)}</span>
                <span className="flex min-w-0 items-center gap-2.5">
                  <ActorIcon entry={e} />
                  <span className="truncate">{actor(e)}</span>
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-semibold">{label.action(e.action)}</span>
                  {note(e) && <span className="truncate text-xs text-muted-foreground">{note(e)}</span>}
                </span>
                <span className="truncate">{target(e)}</span>
                <span>{result(e)}</span>
                <ChevronRight className="size-4 text-muted-foreground" />
              </button>
            </li>
          ))}
        </Table>
      ) : (
        <ul className="m-0 list-none overflow-hidden rounded-2xl bg-card p-0 shadow-[inset_0_0_0_1px_var(--border)]">
          {list.length === 0 && <li className="py-14 text-center text-sm text-muted-foreground">{t("logs.empty")}</li>}
          {list.map((e) => (
            <li key={e.id} className="shadow-[0_-1px_0_var(--border)] first:shadow-none">
              <button type="button" onClick={() => setOpen(e)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex items-baseline gap-2 text-sm">
                    <span className="font-semibold">{label.action(e.action)}</span>
                    <span className="truncate">{actor(e)}</span>
                  </span>
                  <span className="truncate text-xs text-muted-foreground">{[target(e), stamp(e.at).slice(0, -3)].join(" · ")}</span>
                </span>
                {result(e)}
                <ChevronRight className="size-4 flex-none text-muted-foreground" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {cursor && (
        <Button variant="soft" className="self-center" pending={busy} onClick={() => void more()}>
          {t("loadMore")}
        </Button>
      )}
      {open && <AuditDetail entry={open} phone={!desktop} onClose={() => setOpen(null)} />}
    </>
  );
}

const show = (v: unknown) => (v == null ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v));
/** The fields that differ between before and after; a value that is not an object counts as one field. */
function changes(before: unknown, after: unknown): { field: string; before: unknown; after: unknown }[] {
  const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
  const b = obj(before);
  const a = obj(after);
  if (!b && !a) return before == null && after == null ? [] : [{ field: "", before, after }];
  const keys = [...new Set([...Object.keys(b ?? {}), ...Object.keys(a ?? {})])];
  return keys.filter((k) => JSON.stringify(b?.[k]) !== JSON.stringify(a?.[k])).map((k) => ({ field: k, before: b?.[k], after: a?.[k] }));
}

function CopyId({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <span className="flex items-center gap-1.5 font-mono text-[13px]">
      <span className="truncate">{value}</span>
      <button type="button" aria-label={label} onClick={() => void copyText(value).then(setCopied)} className="grid size-7 flex-none place-items-center rounded-full text-muted-foreground hover:bg-muted">
        {copied ? <Check className="size-4 text-status-ok" /> : <Copy className="size-4" />}
      </button>
    </span>
  );
}

function AuditDetail({ entry, phone, onClose }: { entry: AuditEntry; phone: boolean; onClose: () => void }) {
  const { t } = useSystemT();
  const label = useLabel();
  const diff = changes(entry.before, entry.after);
  return (
    <Drawer open onClose={onClose} phone={phone} title={label.action(entry.action)}>
      <section className="flex flex-col">
        <InfoRow label={t("logs.actor")}>
          <span className="flex items-center gap-2">
            <ActorIcon entry={entry} />
            {entry.actor?.name ?? t(`logs.actorType.${entry.actorType}`)}
          </span>
        </InfoRow>
        <InfoRow label={t("logs.detail.at")}>{stamp(entry.at)}</InfoRow>
        <InfoRow label={t("logs.target")}>{[entry.targetType ? label.target(entry.targetType) : null, entry.targetId].filter(Boolean).join(" · ") || t("dash")}</InfoRow>
        <InfoRow label={t("logs.result.label")}>{t(`logs.result.${entry.result}`)}</InfoRow>
        {entry.reason && <InfoRow label={t("logs.detail.reason")}>{entry.reason}</InfoRow>}
      </section>
      {diff.length > 0 && (
        <section className="flex flex-col gap-2">
          <GroupLabel>{t("logs.detail.changes")}</GroupLabel>
          <div className="overflow-hidden rounded-xl shadow-[inset_0_0_0_1px_var(--border)]">
            <div className="grid grid-cols-3 gap-3 bg-muted/50 px-3.5 py-2 text-xs text-muted-foreground">
              <span>{t("logs.detail.field")}</span>
              <span>{t("logs.detail.before")}</span>
              <span>{t("logs.detail.after")}</span>
            </div>
            {diff.map((d) => (
              <div key={d.field} className="grid grid-cols-3 gap-3 px-3.5 py-2.5 text-sm shadow-[0_-1px_0_var(--border)] [overflow-wrap:anywhere]">
                <span className="font-mono text-[13px]">{d.field}</span>
                <span className="text-muted-foreground">{show(d.before)}</span>
                <span className="font-semibold">{show(d.after)}</span>
              </div>
            ))}
          </div>
        </section>
      )}
      <section className="flex flex-col">
        <GroupLabel>{t("logs.detail.request")}</GroupLabel>
        <InfoRow label={t("logs.detail.code")}>
          <span className="font-mono text-[13px]">{entry.action}</span>
        </InfoRow>
        {entry.requestId && (
          <InfoRow label={t("logs.detail.requestId")}>
            <CopyId value={entry.requestId} label={t("logs.detail.copyRequestId")} />
          </InfoRow>
        )}
        {entry.ip && (
          <InfoRow label={t("logs.detail.ip")}>
            <span className="font-mono text-[13px]">{entry.ip}</span>
          </InfoRow>
        )}
      </section>
    </Drawer>
  );
}

function SystemLog({ desktop }: { desktop: boolean }) {
  const { t } = useSystemT();
  const label = useLabel();
  const { params, set } = useFilters();
  const level = (params.get("level") ?? "") as "" | "WARN" | "ERROR";
  const source = params.get("source") ?? "";
  const requestId = params.get("request") ?? "";
  const [typed, setTyped] = useState(requestId);
  /* A request ID set from outside (a link, back and forward) replaces what was typed. */
  useEffect(() => setTyped((typed) => (typed.trim() === requestId ? typed : requestId)), [requestId])
  useEffect(() => {
    const id = setTimeout(() => typed.trim() !== requestId && set("request", typed.trim()), 400);
    return () => clearTimeout(id);
  });
  const { first, list, cursor, busy, more } = useCursorList<SystemLogEntry>(
    (c) =>
      api
        .GET("/system-logs", { params: { query: { limit: PAGE_SIZE, ...(c ? { cursor: c } : {}), ...(level ? { level } : {}), ...(source ? { source } : {}), ...(requestId ? { requestId } : {}) } } })
        .then((r) => {
          if (r.error) throw r.error;
          return r.data;
        }),
    [level, source, requestId],
  );
  const [open, setOpen] = useState<SystemLogEntry | null>(null);
  const sub = (e: SystemLogEntry) => {
    const err = e.lastContext.err as { message?: string } | undefined;
    return err?.message ?? (typeof e.lastContext.requestId === "string" ? e.lastContext.requestId : e.code);
  };
  const pill = (e: SystemLogEntry) => <StatePill tone={LEVEL_TONE[e.level]}>{t(`logs.level.${e.level}`)}</StatePill>;
  const cols = "grid-cols-[150px_80px_100px_minmax(0,1fr)_70px_20px]";
  return (
    <>
      <div className={cn("flex gap-2", desktop ? "items-center" : "flex-col")}>
        <div className="flex flex-wrap gap-2">
          <FilterMenu label={t("logs.level.label")} value={level} options={[{ value: "", text: t("logs.all") }, { value: "WARN", text: t("logs.level.WARN") }, { value: "ERROR", text: t("logs.level.ERROR") }]} onChange={(v) => set("level", v)} />
          <FilterMenu label={t("logs.source")} value={source} options={[{ value: "", text: t("logs.all") }, ...SOURCES.map((s) => ({ value: s, text: label.source(s) }))]} onChange={(v) => set("source", v)} />
        </div>
        <label className={cn("flex h-10 items-center gap-2 rounded-full bg-card px-3.5 shadow-[inset_0_0_0_1px_var(--border)] focus-within:shadow-[inset_0_0_0_1.5px_var(--foreground)]", desktop && "ml-auto w-[260px]")}>
          <Search className="size-4 flex-none text-muted-foreground" />
          <input type="search" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={t("logs.searchRequest")} aria-label={t("logs.searchRequest")} className="h-full min-w-0 flex-1 bg-transparent font-mono text-sm outline-none placeholder:font-sans placeholder:text-faint" />
        </label>
      </div>
      {first.failed && !first.data ? (
        <LoadFailed title={t("logs.loadFailed")} error={first.error} onRetry={first.reload} />
      ) : !first.data ? null : desktop ? (
        <Table head={[t("logs.col.lastSeen"), t("logs.col.level"), t("logs.col.source"), t("logs.col.content"), t("logs.col.count"), ""]} cols={cols} empty={list.length === 0}>
          {list.map((e) => (
            <li key={e.id} className="shadow-[0_-1px_0_var(--border)]">
              <button type="button" onClick={() => setOpen(e)} className={cn("grid min-h-16 w-full items-center gap-4 px-5 py-2 text-left text-sm hover:bg-muted/40", cols)}>
                <span className="tabular-nums">{stamp(e.lastSeenAt)}</span>
                {pill(e)}
                <span>{label.source(e.source)}</span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-semibold">{e.message}</span>
                  {sub(e) && <span className="truncate text-xs text-muted-foreground">{sub(e)}</span>}
                </span>
                <span className="text-right tabular-nums">{t("times", { count: e.count })}</span>
                <ChevronRight className="size-4 text-muted-foreground" />
              </button>
            </li>
          ))}
        </Table>
      ) : (
        <ul className="m-0 list-none overflow-hidden rounded-2xl bg-card p-0 shadow-[inset_0_0_0_1px_var(--border)]">
          {list.length === 0 && <li className="py-14 text-center text-sm text-muted-foreground">{t("logs.empty")}</li>}
          {list.map((e) => (
            <li key={e.id} className="shadow-[0_-1px_0_var(--border)] first:shadow-none">
              <button type="button" onClick={() => setOpen(e)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex items-center gap-2">
                    {pill(e)}
                    <span className="truncate text-sm font-semibold">{e.message}</span>
                  </span>
                  <span className="truncate text-xs text-muted-foreground">{[label.source(e.source), stamp(e.lastSeenAt).slice(0, -3), t("times", { count: e.count })].join(" · ")}</span>
                </span>
                <ChevronRight className="size-4 flex-none text-muted-foreground" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {cursor && (
        <Button variant="soft" className="self-center" pending={busy} onClick={() => void more()}>
          {t("loadMore")}
        </Button>
      )}
      {open && <SystemDetail entry={open} phone={!desktop} onClose={() => setOpen(null)} />}
    </>
  );
}

/** Where the error was thrown: the file and line of the first frame of its stack. */
function locationOf(stack: string | undefined) {
  const m = stack && /\(([^()]+?):(\d+):\d+\)/.exec(stack);
  return m ? `${m[1].split(/[\\/]/).pop()}:${m[2]}` : null;
}

function SystemDetail({ entry, phone, onClose }: { entry: SystemLogEntry; phone: boolean; onClose: () => void }) {
  const { t } = useSystemT();
  const label = useLabel();
  const { err, ...context } = entry.lastContext as { err?: { type?: string; message?: string; stack?: string } } & Record<string, unknown>;
  const requestId = typeof context.requestId === "string" ? context.requestId : null;
  const where = locationOf(err?.stack);
  const block = "m-0 overflow-x-auto rounded-xl bg-muted px-3.5 py-3 font-mono text-xs/5 whitespace-pre";
  return (
    <Drawer open onClose={onClose} phone={phone} title={t("logs.detail.systemTitle")}>
      <section className="flex flex-col gap-2">
        <StatePill tone={LEVEL_TONE[entry.level]}>{t(`logs.level.${entry.level}`)}</StatePill>
        <h3 className="m-0 text-lg font-bold">{entry.message}</h3>
      </section>
      <section className="flex flex-col">
        <InfoRow label={t("logs.source")}>{label.source(entry.source)}</InfoRow>
        {where && (
          <InfoRow label={t("logs.detail.location")}>
            <span className="font-mono text-[13px]">{where}</span>
          </InfoRow>
        )}
        <InfoRow label={t("logs.detail.firstSeen")}>{stamp(entry.firstSeenAt)}</InfoRow>
        <InfoRow label={t("logs.detail.lastSeen")}>{stamp(entry.lastSeenAt)}</InfoRow>
        <InfoRow label={t("logs.detail.count")}>{t("times", { count: entry.count })}</InfoRow>
        {requestId && (
          <InfoRow label={t("logs.detail.requestId")}>
            <CopyId value={requestId} label={t("logs.detail.copyRequestId")} />
          </InfoRow>
        )}
      </section>
      {err && (
        <section className="flex flex-col gap-2">
          <span className="text-sm font-semibold">{t("logs.detail.errorInfo")}</span>
          <pre className={block}>{err.stack ?? [err.type, err.message].filter(Boolean).join(": ")}</pre>
        </section>
      )}
      {Object.keys(context).length > 0 && (
        <section className="flex flex-col gap-2">
          <span className="text-sm font-semibold">{t("logs.detail.context")}</span>
          <pre className={block}>{JSON.stringify(context, null, 2)}</pre>
        </section>
      )}
    </Drawer>
  );
}
