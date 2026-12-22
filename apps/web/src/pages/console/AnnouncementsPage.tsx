import type { components } from "@platerelay/shared/api";
import { Bold, Braces, CalendarDays, Italic, Link2, List, ListOrdered, type LucideIcon, Megaphone, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ConsolePage } from "@/components/ConsolePage";
import { fromLocalInput, shortTime, StatePill, toLocalInput, UnsavedBar } from "@/components/console/admin";
import { Markdown, plainText } from "@/components/Markdown";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog } from "@/components/ui/dialog";
import { LoadFailed } from "@/components/ui/states";
import { useAdminT } from "@/i18n/admin";
import { api, idempotencyKey } from "@/lib/api";
import { attempt } from "@/lib/problem";
import { toast } from "@/lib/toast";
import { ok, useLoad } from "@/lib/useLoad";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { DESKTOP } from "@/shells/ApplicantShell";

/*
 * The one announcement everybody sees at the top of the overview. Write it in the editor (a little
 * Markdown and the panel's own variables, filled in when it is shown) and see the banner and the full
 * text beside it. Saving changes the live one quietly; publishing replaces it and shows it to
 * everyone again, including people who closed the old one. Withdrawing takes it down.
 */

type Announcement = components["schemas"]["Announcement"];

/* The values the panel fills in when it shows the text. */
const VARIABLES = ["最多修改次数", "每人未完成订单上限", "取件码有效期", "文件保留天数", "取件地点", "站点名称"];
const token = (name: string) => `{{${name}}}`;

export function AnnouncementsPage() {
  const { t } = useAdminT();
  const desktop = useMedia(DESKTOP);
  const live = useLoad(() => ok(api.GET("/announcement")) as Promise<Announcement | null>, []);
  const current = live.data ?? null;
  const savedBody = current ? (current.bodyMd ?? current.body) : "";
  const savedExpiry = current?.expiresAt ?? null;
  const [body, setBody] = useState<string | null>(null);
  const [expiry, setExpiry] = useState<string | null | undefined>(undefined);
  const [never, setNever] = useState<boolean | null>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);

  /* Start from what is live each time it loads, except after a conflict, when what was typed stays. */
  const keepEdits = useRef(false);
  useEffect(() => {
    if (keepEdits.current) {
      keepEdits.current = false;
      return;
    }
    setBody(null);
    setExpiry(undefined);
    setNever(null);
  }, [live.data]);

  const text = body ?? savedBody;
  const until = expiry === undefined ? savedExpiry : expiry;
  const noExpiry = never ?? (current ? current.expiresAt == null : false);
  const count = current ? Number(text !== savedBody) + Number((noExpiry ? null : until) !== savedExpiry) : 0;
  const discard = () => {
    setEditing(false);
    setBody(null);
    setExpiry(undefined);
    setNever(null);
  };

  const after = (message: string) => {
    toast.success(message);
    setEditing(false);
    live.reload();
  };
  const failed = (code: string) => {
    if (code === "VERSION_CONFLICT") {
      /* Load the live one again so the next save carries its version; keep the text being edited. */
      toast.failed(t("error.CONFLICT_RELOADED"));
      keepEdits.current = true;
      return live.reload();
    }
    toast.failed(t(code === "STATE_CONFLICT" ? "error.STATE_CONFLICT" : "error.OTHER"));
  };
  const ready = () => {
    if (!noExpiry && !until) {
      toast.failed(t("ann.needExpiry"));
      return false;
    }
    return !!text.trim();
  };
  const save = async () => {
    if (!current || !ready()) return;
    setBusy(true);
    const r = await attempt(
      api.PATCH("/announcement/{announcementId}", {
        params: { path: { announcementId: current.id }, header: { "Idempotency-Key": idempotencyKey() } },
        body: { version: current.version, bodyMd: text, expiresAt: noExpiry ? null : until },
      }),
    );
    setBusy(false);
    if (!r.ok) return failed(r.failure.code);
    after(t("ann.saved"));
  };
  const publish = async () => {
    if (!ready()) return;
    setBusy(true);
    const r = await attempt(api.POST("/announcement", { params: { header: { "Idempotency-Key": idempotencyKey() } }, body: { bodyMd: text, expiresAt: noExpiry ? null : until } }));
    setBusy(false);
    if (!r.ok) return failed(r.failure.code);
    after(t("ann.published"));
  };
  const withdraw = async () => {
    if (!current) return;
    setBusy(true);
    const r = await attempt(api.DELETE("/announcement/{announcementId}", { params: { path: { announcementId: current.id }, header: { "Idempotency-Key": idempotencyKey() } } }));
    setBusy(false);
    setConfirm(false);
    if (!r.ok) return failed(r.failure.code);
    after(t("ann.withdrawn"));
  };

  const publishButton = (
    <Button variant="ink" size={desktop ? "lg" : "md"} pending={busy && !confirm} disabled={!text.trim() && !(current && !editing && !desktop)}
      onClick={() => {
        /* On a phone the live one is shown as a card; publishing starts a new one in the editor. */
        if (current && !editing && !desktop) {
          setEditing(true);
          setBody("");
          return;
        }
        void publish();
      }}
    >
      {t("ann.publish")}
    </Button>
  );
  const status = current && (
    <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm text-foreground-2">
      <StatePill tone="ok">{t("ann.live")}</StatePill>
      <span>{[t("ann.since", { at: shortTime(current.createdAt) }), current.expiresAt ? t("ann.until", { at: shortTime(current.expiresAt) }) : t("ann.noExpiry")].join(" · ")}</span>
    </span>
  );
  const withdrawButton = (
    <Button variant="danger" onClick={() => setConfirm(true)}>
      {t("ann.withdraw")}
    </Button>
  );
  const editor = <Editor value={text} onChange={setBody} phone={!desktop} />;
  const side = (
    <>
      <section className="flex flex-col gap-3 rounded-2xl bg-card p-5 shadow-[inset_0_0_0_1px_var(--border)]">
        <h2 className="m-0 text-sm font-semibold">{t("ann.preview")}</h2>
        {text.trim() ? (
          <>
            <span className="text-xs text-muted-foreground">{t("ann.banner")}</span>
            <div className="flex items-start gap-3 rounded-2xl py-3.5 pr-3 pl-4 shadow-[inset_0_0_0_1px_var(--border)]">
              <Megaphone className="mt-px size-5 flex-none" aria-hidden />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="line-clamp-2 text-sm/[21px] font-medium">{plainText(text)}</span>
                <span className="text-xs text-muted-foreground">{t("ann.publishedAt", { at: shortTime(current?.createdAt ?? new Date().toISOString()) })}</span>
              </span>
              <X className="size-[18px] flex-none text-muted-foreground" aria-label={t("ann.dismiss")} />
            </div>
            <span className="mt-2 text-xs text-muted-foreground">{t("ann.full")}</span>
            <div className="rounded-2xl px-4 py-3.5 shadow-[inset_0_0_0_1px_var(--border)]">
              <Markdown text={text} />
            </div>
          </>
        ) : (
          <p className="m-0 grid h-48 place-items-center text-sm text-muted-foreground">{t("ann.noContent")}</p>
        )}
      </section>
      <section className="flex flex-col gap-3 rounded-2xl bg-card p-5 shadow-[inset_0_0_0_1px_var(--border)]">
        <h2 className="m-0 text-sm font-semibold">{t("ann.expiry")}</h2>
        <span className={cn("flex h-10 items-center gap-2.5 rounded-[10px] px-3 shadow-[inset_0_0_0_1px_var(--input)] focus-within:shadow-[inset_0_0_0_1.5px_var(--foreground)]", noExpiry && "opacity-50")}>
          <CalendarDays className="size-4 flex-none text-muted-foreground" />
          <input
            type="datetime-local"
            aria-label={t("ann.expiry")}
            disabled={noExpiry}
            value={toLocalInput(until)}
            onChange={(e) => setExpiry(fromLocalInput(e.target.value))}
            className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none"
          />
        </span>
        <label className="flex items-center gap-2.5 text-sm">
          <Checkbox checked={noExpiry} onChange={setNever} label={t("ann.noExpiry")} />
          {t("ann.noExpiry")}
        </label>
      </section>
    </>
  );

  return (
    <ConsolePage wide>
      <div className={cn("flex w-full flex-col", desktop ? "min-h-[calc(100dvh-64px)] max-w-[960px] gap-5" : "min-h-[calc(100dvh-140px)] gap-4")}>
        <PageHeader title={t("ann.title")} compact={!desktop} actions={publishButton} />
        {live.failed && live.data === undefined ? (
          <LoadFailed title={t("ann.loadFailed")} error={live.error} onRetry={live.reload} />
        ) : live.data === undefined ? null : desktop ? (
          <>
            {current && (
              <div className="flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-card py-2 pr-2 pl-5 shadow-[inset_0_0_0_1px_var(--border)]">
                {status}
                {withdrawButton}
              </div>
            )}
            <div className="grid grid-cols-[minmax(0,1fr)_400px] items-start gap-4">
              {editor}
              <div className="flex flex-col gap-4">{side}</div>
            </div>
          </>
        ) : current && !editing ? (
          <section className="flex flex-col gap-3 rounded-2xl bg-card p-4 shadow-[inset_0_0_0_1px_var(--border)]">
            <span className="flex items-center justify-between gap-2">
              <StatePill tone="ok">{t("ann.live")}</StatePill>
              <span className="text-xs text-muted-foreground">{current.expiresAt ? t("ann.until", { at: shortTime(current.expiresAt) }) : t("ann.noExpiry")}</span>
            </span>
            <Markdown text={current.body} />
            <span className="text-xs text-muted-foreground">{t("ann.since", { at: shortTime(current.createdAt) })}</span>
            <span className="grid grid-cols-2 gap-2">
              <Button variant="soft" size="lg" onClick={() => setEditing(true)}>
                {t("ann.edit")}
              </Button>
              <Button variant="danger" size="lg" onClick={() => setConfirm(true)}>
                {t("ann.withdraw")}
              </Button>
            </span>
          </section>
        ) : (
          <>
            {editor}
            {side}
          </>
        )}
        <UnsavedBar count={count} draft={!current && !!text.trim()} busy={busy && !confirm} onDiscard={discard} onSave={() => void save()} />
      </div>
      <Dialog
        open={confirm}
        onOpenChange={setConfirm}
        role="alertdialog"
        sheet={!desktop}
        title={t("ann.withdrawTitle")}
        actions={
          <>
            <Button variant="soft" size="lg" onClick={() => setConfirm(false)}>
              {t("cancel")}
            </Button>
            <Button variant="danger" size="lg" pending={busy} onClick={() => void withdraw()}>
              {t("ann.withdraw")}
            </Button>
          </>
        }
      />
    </ConsolePage>
  );
}

type Tool = { key: "bold" | "italic" | "link" | "ul" | "ol"; icon: LucideIcon };
const TOOLS: Tool[] = [
  { key: "bold", icon: Bold },
  { key: "italic", icon: Italic },
  { key: "link", icon: Link2 },
  { key: "ul", icon: List },
  { key: "ol", icon: ListOrdered },
];
const LINK_URL = "https://";

/** A plain text box with buttons that wrap the selection in Markdown marks or put a variable at the cursor. */
function Editor({ value, onChange, phone }: { value: string; onChange: (v: string) => void; phone: boolean }) {
  const { t } = useAdminT();
  const ref = useRef<HTMLTextAreaElement>(null);
  const put = (make: (selected: string) => { text: string; select?: [number, number] }) => {
    const el = ref.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const { text, select } = make(value.slice(start, end));
    onChange(value.slice(0, start) + text + value.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      const [a, b] = select ?? [text.length, text.length];
      el?.setSelectionRange(start + a, start + b);
    });
  };
  const wrap = (mark: string, sample: string) => put((s) => ({ text: `${mark}${s || sample}${mark}`, select: [mark.length, mark.length + (s || sample).length] }));
  const list = (ordered: boolean) =>
    put((s) => {
      const lines = (s || "").split("\n");
      const text = lines.map((l, i) => `${ordered ? `${i + 1}.` : "-"} ${l}`).join("\n");
      const before = value.slice(0, ref.current?.selectionStart ?? 0);
      const lead = before && !before.endsWith("\n") ? "\n" : "";
      return { text: lead + text };
    });
  const act: Record<Tool["key"], () => void> = {
    bold: () => wrap("**", t("ann.boldSample")),
    italic: () => wrap("*", t("ann.italicSample")),
    link: () => put((s) => ({ text: `[${s || t("ann.linkSample")}](${LINK_URL})`, select: [(s || t("ann.linkSample")).length + 3, (s || t("ann.linkSample")).length + 3 + LINK_URL.length] })),
    ul: () => list(false),
    ol: () => list(true),
  };
  return (
    <section className="flex flex-col overflow-hidden rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)]">
      <div role="toolbar" className="flex h-11 items-center gap-1 px-2 shadow-[0_1px_0_var(--border)]">
        {TOOLS.map(({ key, icon: Icon }, i) => (
          <span key={key} className="flex items-center gap-1">
            {i === 3 && <i className="mx-1 h-5 w-px bg-border" />}
            <button type="button" aria-label={t(`ann.tool.${key}`)} title={t(`ann.tool.${key}`)} onClick={act[key]} className="grid size-8 place-items-center rounded-lg text-foreground-2 hover:bg-muted">
              <Icon className="size-[18px]" />
            </button>
          </span>
        ))}
      </div>
      <textarea
        ref={ref}
        value={value}
        aria-label={t("ann.title")}
        placeholder={t("ann.placeholder")}
        onChange={(e) => onChange(e.target.value)}
        className={cn("w-full resize-none bg-transparent px-4 py-4 font-mono text-sm/6 outline-none placeholder:font-sans placeholder:text-faint", phone ? "h-56" : "h-[448px]")}
      />
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 shadow-[0_-1px_0_var(--border)]">
        <span className="text-xs text-muted-foreground">{t("ann.insertVar")}</span>
        {VARIABLES.map((name) => (
          <button key={name} type="button" onClick={() => put(() => ({ text: token(name) }))} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-muted px-3 text-[13px] font-semibold hover:bg-track">
            <Braces className="size-3.5 text-muted-foreground" />
            {name}
          </button>
        ))}
      </div>
    </section>
  );
}
