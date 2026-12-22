import { CircleAlert, Mail, Plus, Send } from "lucide-react";
import { createContext, useContext, useState } from "react";
import { Drawer } from "@/components/console/admin";
import { MarkdownEditor } from "@/components/console/MarkdownEditor";
import { Markdown } from "@/components/Markdown";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useSettingsT } from "@/i18n/settings";
import { api, idempotencyKey } from "@/lib/api";
import { attempt } from "@/lib/problem";
import { toast } from "@/lib/toast";
import { ok, useLoad } from "@/lib/useLoad";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { DESKTOP } from "@/shells/ApplicantShell";
import { LinkRow, type Provider, ProviderIcon, useServiceTest } from "./AccountsSection";
import { Card, freshSection, DrawerField, DrawerInput, saveFailure, saveSection, type SectionData, SecretBox, secretAside, Segmented, SelectBox, SubHead } from "./form";

/*
 * Where notifications go (channels) and what each event says (templates per channel and language).
 * Both live in the notifications section's values; their shapes are this page's own until the
 * contract defines them. A channel's password is the secret "channels.{id}.password".
 */

/* Hands a reloaded section back to the page without closing the drawer. */
const Refresh = createContext<(s: SectionData) => void>(() => undefined);

type Props = { data: SectionData; accounts: SectionData | undefined; onSaved: (s: SectionData) => void };
type T = ReturnType<typeof useSettingsT>["t"];

const KINDS = ["SMTP", "FEISHU"] as const;
type Kind = (typeof KINDS)[number];
const SECURITY = ["SSL", "STARTTLS", "NONE"] as const;
interface Channel {
  id: string;
  kind: Kind;
  name: string;
  enabled: boolean;
  host?: string;
  port?: number;
  security?: (typeof SECURITY)[number];
  username?: string;
  from?: string;
  signatureMd?: string;
  providerId?: string;
}
type Locale = "zh-CN" | "en";
type Template = { subject: string; body: string };
interface EventSetting {
  enabled: boolean;
  templates: Partial<Record<Kind, Partial<Record<Locale, Template>>>>;
}
const USER_EVENTS = ["ORDER_APPROVED", "ORDER_REJECTED", "PRINT_STARTED", "PRINT_FAILED", "REPRINT", "RESUBMIT_REQUIRED", "READY_FOR_PICKUP", "ORDER_CANCELLED", "PICKUP_OVERDUE"] as const;
const STAFF_EVENTS = ["TODO_CREATED", "REVIEW_PENDING"] as const;
type EventName = (typeof USER_EVENTS)[number] | (typeof STAFF_EVENTS)[number];

const TEMPLATE_VARIABLES = ["site_name", "user_name", "order_no", "order_title", "order_url", "pickup_location", "contact_phone"];
const SAMPLE: Record<string, string> = {
  site_name: "PlateRelay",
  user_name: "{昵称}",
  order_no: "#0040",
  order_title: "机械臂底座",
  order_url: "#",
  pickup_location: "3 楼服务台",
  contact_phone: "010-8888 6666",
};
const fill = (text: string) => text.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (all, name: string) => SAMPLE[name] ?? all);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const serviceOf = (kind: Kind) => (kind === "SMTP" ? "smtp" : "feishu");

function when(iso: string, t: T): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  const today = new Date().toDateString() === d.toDateString();
  return `${today ? t("today") : `${d.getMonth() + 1}/${d.getDate()}`} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

type Open = { kind: "channel"; channel: Channel | null } | { kind: "event"; event: EventName } | null;

export function NotificationsSection({ data, accounts, onSaved }: Props) {
  const { t } = useSettingsT();
  const [open, setOpen] = useState<Open>(null);
  const services = useLoad(() => ok(api.GET("/settings/services")), [data.version]);
  const channels = (data.values.channels as Channel[] | undefined) ?? [];
  const events = (data.values.events as Record<string, EventSetting> | undefined) ?? {};
  const defaults = (data.defaults.events as Record<string, EventSetting> | undefined) ?? {};
  const providers = ((accounts?.values.providers as Provider[] | undefined) ?? []).filter((p) => p.kind === "FEISHU");
  const failure = (kind: Kind) => {
    const s = services.data?.items.find((x) => x.service === serviceOf(kind));
    return s?.lastFailureAt && (!s.lastSuccessAt || s.lastFailureAt > s.lastSuccessAt) ? s : null;
  };
  const done = (s: SectionData) => {
    onSaved(s);
    setOpen(null);
  };
  const eventRow = (e: EventName) => {
    const v = events[e];
    const sub = v && !v.enabled ? t("notifications.off") : v && defaults[e] && !same(v.templates, defaults[e]!.templates) ? t("notifications.customized") : undefined;
    return <LinkRow key={e} title={t(`notifications.event.${e}`)} sub={sub} onClick={() => setOpen({ kind: "event", event: e })} />;
  };
  return (
    <Refresh.Provider value={onSaved}>
      <div className="flex flex-col gap-4">
        <Card
          title={t("notifications.channels")}
          action={
            <Button variant="soft" size="sm" onClick={() => setOpen({ kind: "channel", channel: null })}>
              <Plus />
              {t("notifications.add")}
            </Button>
          }
        >
          {channels.map((c) => {
            const f = c.enabled ? failure(c.kind) : null;
            const sub = !c.enabled ? (
              t("notifications.disabled")
            ) : f ? (
              <span className="text-status-alert">{t("lastFailed", { at: when(f.lastFailureAt!, t) })}</span>
            ) : c.kind === "SMTP" ? (
              `SMTP · ${c.host ?? ""}`
            ) : (
              `${t("notifications.shortKind.FEISHU")} · ${t("notifications.sharedApp")}`
            );
            const icon =
              c.kind === "SMTP" ? (
                <span aria-hidden className="grid size-9 flex-none place-items-center rounded-[10px] bg-muted">
                  <Mail className="size-[18px]" />
                </span>
              ) : (
                <ProviderIcon kind="FEISHU" />
              );
            return <LinkRow key={c.id} icon={icon} title={c.name} sub={sub} onClick={() => setOpen({ kind: "channel", channel: c })} />;
          })}
        </Card>
        <Card title={t("notifications.events")}>
          <SubHead>{t("notifications.toUsers")}</SubHead>
          {USER_EVENTS.map(eventRow)}
          <SubHead>{t("notifications.toStaff")}</SubHead>
          {STAFF_EVENTS.map(eventRow)}
        </Card>
        {open?.kind === "channel" && (
          <ChannelDrawer data={data} channel={open.channel} providers={providers} failure={open.channel?.enabled ? failure(open.channel.kind) : null} onClose={() => setOpen(null)} onDone={done} />
        )}
        {open?.kind === "event" && <EventDrawer data={data} event={open.event} channels={channels} onClose={() => setOpen(null)} onDone={done} />}
      </div>
    </Refresh.Provider>
  );
}

/** Saves part of the section from a drawer. After a conflict the section reloads and the drawer stays open with what was typed. */
function useSave(data: SectionData, onDone: (s: SectionData) => void) {
  const { t } = useSettingsT();
  const onFresh = useContext(Refresh);
  const [busy, setBusy] = useState(false);
  const save = async (values: Record<string, unknown>, secrets?: Record<string, string>) => {
    setBusy(true);
    const r = await saveSection(data, { ...data.values, ...values }, secrets);
    setBusy(false);
    if (!r.ok) {
      toast.failed(saveFailure(r.failure, t));
      const fresh = r.failure.code === "VERSION_CONFLICT" ? await freshSection(data.section) : undefined;
      if (fresh) onFresh(fresh);
      return;
    }
    toast.success(t("saved"));
    onDone(r.data);
  };
  return { busy, save };
}

function Footer({ t, busy, onCancel, onSave, disabled = false }: { t: T; busy: boolean; onCancel: () => void; onSave: () => void; disabled?: boolean }) {
  return (
    <>
      <Button variant="soft" onClick={onCancel} disabled={busy}>
        {t("cancel")}
      </Button>
      <Button variant="ink" pending={busy} disabled={disabled} onClick={onSave}>
        {t("save")}
      </Button>
    </>
  );
}

type Failure = { lastFailureAt: string | null; lastFailureMessage: string | null };

function ChannelDrawer({
  data,
  channel,
  providers,
  failure,
  onClose,
  onDone,
}: {
  data: SectionData;
  channel: Channel | null;
  providers: Provider[];
  failure: Failure | null;
  onClose: () => void;
  onDone: (s: SectionData) => void;
}) {
  const { t } = useSettingsT();
  const phone = !useMedia(DESKTOP);
  const list = (data.values.channels as Channel[] | undefined) ?? [];
  const [c, setC] = useState<Channel>(
    channel ?? { id: "", kind: "SMTP", name: t("notifications.shortKind.SMTP"), enabled: true, host: "", port: 465, security: "SSL", username: "", from: "", signatureMd: "" },
  );
  const [secret, setSecret] = useState<string | undefined>(undefined);
  const [deleting, setDeleting] = useState(false);
  const { busy, save } = useSave(data, onDone);
  const test = useServiceTest();
  const set = <K extends keyof Channel>(k: K, v: Channel[K]) => setC((x) => ({ ...x, [k]: v }));
  const id =
    channel?.id ??
    (() => {
      const base = c.kind === "SMTP" ? "mail" : "feishu";
      let n = base;
      for (let i = 2; list.some((x) => x.id === n); i++) n = `${base}-${i}`;
      return n;
    })();
  const key = `channels.${id}.password`;
  const smtp = c.kind === "SMTP";
  const valid = c.name.trim() && (smtp ? c.host?.trim() && c.port && c.from?.trim() : (c.providerId ?? providers[0]?.id));
  const submit = () => {
    const next: Channel = smtp
      ? { id, kind: c.kind, name: c.name.trim(), enabled: c.enabled, host: c.host?.trim(), port: c.port, security: c.security, username: c.username?.trim(), from: c.from?.trim(), signatureMd: c.signatureMd ?? "" }
      : { id, kind: c.kind, name: c.name.trim(), enabled: c.enabled, providerId: c.providerId ?? providers[0]?.id };
    const channels = channel ? list.map((x) => (x.id === id ? next : x)) : [...list, next];
    void save({ channels }, secret ? { [key]: secret } : undefined);
  };
  const two = phone ? "grid-cols-1" : "grid-cols-2";
  return (
    <Drawer open onClose={onClose} phone={phone} title={t(channel ? "notifications.editChannel" : "notifications.addChannel")} footer={<Footer t={t} busy={busy} onCancel={onClose} onSave={submit} disabled={!valid} />}>
      {failure && (
        <div role="alert" className="flex gap-2.5 rounded-xl bg-status-alert-surface px-3.5 py-3 text-status-alert">
          <CircleAlert className="mt-0.5 size-4 flex-none" />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-sm font-semibold">{t("lastFailed", { at: when(failure.lastFailureAt!, t) })}</span>
            {failure.lastFailureMessage && <span className="font-mono text-xs break-words">{failure.lastFailureMessage}</span>}
          </span>
        </div>
      )}
      <span className="flex items-center justify-between pb-5 text-sm font-semibold shadow-[0_1px_0_var(--border)]">
        {t("notifications.enabled")}
        <Switch label={t("notifications.enabled")} checked={c.enabled} onChange={(v) => set("enabled", v)} />
      </span>
      <div className={cn("grid gap-x-4 gap-y-5", two)}>
        <DrawerField label={t("notifications.kind")}>
          {channel ? (
            <DrawerInput readOnly value={t(`notifications.channelKind.${c.kind}`)} />
          ) : (
            <SelectBox
              full
              label={t("notifications.kind")}
              value={c.kind}
              onChange={(k) => setC((x) => ({ ...x, kind: k, name: x.name === t(`notifications.shortKind.${x.kind}`) ? t(`notifications.shortKind.${k}`) : x.name }))}
              options={KINDS.map((k) => [k, t(`notifications.channelKind.${k}`)])}
            />
          )}
        </DrawerField>
        <DrawerField label={t("notifications.name")}>
          <DrawerInput value={c.name} onChange={(v) => set("name", v)} />
        </DrawerField>
        {smtp ? (
          <>
            <div className={cn("grid gap-x-4 gap-y-5", phone ? "grid-cols-1" : "col-span-2 grid-cols-[minmax(0,2fr)_minmax(0,1fr)]")}>
              <DrawerField label={t("notifications.host")}>
                <DrawerInput mono value={c.host ?? ""} onChange={(v) => set("host", v)} />
              </DrawerField>
              <DrawerField label={t("notifications.port")}>
                <DrawerInput mono value={String(c.port ?? "")} onChange={(v) => set("port", /^\d{0,5}$/.test(v) ? (v ? Number(v) : undefined) : c.port)} />
              </DrawerField>
            </div>
            <DrawerField label={t("notifications.security")} className={phone ? "" : "col-span-2"}>
              <SelectBox full label={t("notifications.security")} value={c.security ?? "SSL"} onChange={(v) => set("security", v)} options={SECURITY.map((s) => [s, t(`notifications.securityKind.${s}`)])} />
            </DrawerField>
            <DrawerField label={t("notifications.username")}>
              <DrawerInput mono value={c.username ?? ""} onChange={(v) => set("username", v)} />
            </DrawerField>
            <DrawerField label={t("notifications.password")} aside={secretAside(data.secrets[key], t)}>
              <SecretBox secret={channel ? data.secrets[key] : undefined} value={secret} onChange={setSecret} label={t("notifications.password")} />
            </DrawerField>
            <DrawerField label={t("notifications.from")} className={phone ? "" : "col-span-2"}>
              <DrawerInput value={c.from ?? ""} onChange={(v) => set("from", v)} />
            </DrawerField>
            <div className={cn("flex flex-col gap-2", phone ? "" : "col-span-2")}>
              <span className="text-sm font-semibold">{t("notifications.signature")}</span>
              <MarkdownEditor value={c.signatureMd ?? ""} onChange={(v) => set("signatureMd", v)} variables={TEMPLATE_VARIABLES} label={t("notifications.signature")} className="h-32" />
            </div>
          </>
        ) : (
          <DrawerField label={t("notifications.app")} className={phone ? "" : "col-span-2"}>
            {providers.length ? (
              <SelectBox
                full
                label={t("notifications.app")}
                value={c.providerId ?? providers[0]!.id}
                onChange={(v) => set("providerId", v)}
                options={providers.map((p) => [p.id, t("notifications.sharedWith", { name: p.name })])}
              />
            ) : (
              <span className="text-sm text-muted-foreground">{t("notifications.noFeishu")}</span>
            )}
          </DrawerField>
        )}
      </div>
      {channel && (
        <div className="flex flex-col items-start gap-3 pt-5 shadow-[0_-1px_0_var(--border)]">
          <span className="text-sm font-semibold">{t("test")}</span>
          <Button variant="soft" size="sm" pending={test.busy} onClick={() => void test.run(serviceOf(channel.kind))}>
            <Send />
            {t(smtp ? "notifications.sendTestMail" : "notifications.sendTestMessage")}
          </Button>
          <Button variant="danger" size="sm" className="mt-2" onClick={() => setDeleting(true)}>
            {t("notifications.deleteChannel")}
          </Button>
        </div>
      )}
      <Dialog
        open={deleting}
        onOpenChange={(o) => !o && !busy && setDeleting(false)}
        role="alertdialog"
        title={t("notifications.deleteChannelTitle", { name: channel?.name })}
        description={t("notifications.deleteChannelBody")}
        actions={
          <>
            <Button variant="soft" onClick={() => setDeleting(false)} disabled={busy}>
              {t("cancel")}
            </Button>
            <Button variant="danger" pending={busy} onClick={() => void save({ channels: list.filter((x) => x.id !== id) })}>
              {t("delete")}
            </Button>
          </>
        }
      />
    </Drawer>
  );
}

function EventDrawer({ data, event, channels, onClose, onDone }: { data: SectionData; event: EventName; channels: Channel[]; onClose: () => void; onDone: (s: SectionData) => void }) {
  const { t, lang } = useSettingsT();
  const phone = !useMedia(DESKTOP);
  const all = (data.values.events as Record<string, EventSetting> | undefined) ?? {};
  const defaults = (data.defaults.events as Record<string, EventSetting> | undefined)?.[event] ?? { enabled: true, templates: {} };
  const [v, setV] = useState<EventSetting>(all[event] ?? defaults);
  const kinds = KINDS.filter((k) => channels.some((c) => c.enabled && c.kind === k));
  const shownKinds = kinds.length ? kinds : [...KINDS];
  const [kind, setKind] = useState<Kind>(shownKinds[0]!);
  const [locale, setLocale] = useState<Locale>(lang.startsWith("en") ? "en" : "zh-CN");
  const [testing, setTesting] = useState(false);
  const { busy, save } = useSave(data, onDone);
  const tpl: Template = v.templates[kind]?.[locale] ?? { subject: "", body: "" };
  const setTpl = (next: Partial<Template>) => setV((x) => ({ ...x, templates: { ...x.templates, [kind]: { ...x.templates[kind], [locale]: { ...tpl, ...next } } } }));
  const customized = !same(v.templates, defaults.templates);
  const staff = (STAFF_EVENTS as readonly string[]).includes(event);
  const test = async () => {
    setTesting(true);
    const r = await attempt(
      api.POST("/settings/notifications/events/{event}/test", {
        params: { path: { event }, header: { "Idempotency-Key": idempotencyKey() } },
        body: { template: v as unknown as Record<string, unknown> },
      }),
    );
    setTesting(false);
    if (!r.ok) return toast.failed(t("error"));
    const failed = r.data.items.filter((x) => !x.ok);
    if (!failed.length) return toast.success(t("notifications.testSent"));
    const name = (id: string) => channels.find((c) => c.id === id)?.name ?? id;
    toast.failed(t("testFailed", { detail: "" }).replace(/[:：]\s*$/, ""), failed.map((x) => t("notifications.testResult", { channel: name(x.channel), detail: x.detail ?? "" })).join("\n"));
  };
  const subtitle = [t(staff ? "notifications.toStaff" : "notifications.toUsers"), customized && t("notifications.customized")].filter(Boolean).join(" · ");
  return (
    <Drawer
      open
      onClose={onClose}
      phone={phone}
      title={t("notifications.editTitle", { event: t(`notifications.event.${event}`) })}
      header={
        phone ? undefined : (
          <span className="flex flex-col gap-0.5">
            <span className="text-xl font-bold">{t("notifications.editTitle", { event: t(`notifications.event.${event}`) })}</span>
            <span className="text-xs text-muted-foreground">{subtitle}</span>
          </span>
        )
      }
      footer={<Footer t={t} busy={busy} onCancel={onClose} onSave={() => void save({ events: { ...all, [event]: v } })} />}
    >
      <span className="flex items-center justify-between pb-5 text-sm font-semibold shadow-[0_1px_0_var(--border)]">
        {t("notifications.send")}
        <Switch label={t("notifications.send")} checked={v.enabled} onChange={(on) => setV((x) => ({ ...x, enabled: on }))} />
      </span>
      <div className="flex flex-wrap gap-2">
        <Segmented label={t("notifications.kind")} value={kind} onChange={setKind} options={shownKinds.map((k) => [k, t(`notifications.shortKind.${k}`)])} />
        <Segmented
          label={t("site.defaultLocale")}
          value={locale}
          onChange={setLocale}
          options={[
            ["zh-CN", "中文"],
            ["en", "English"],
          ]}
        />
      </div>
      <div className={cn("grid gap-5", phone ? "grid-cols-1" : "grid-cols-2")}>
        <div className="flex min-w-0 flex-col gap-5">
          {kind === "SMTP" && (
            <DrawerField label={t("notifications.subject")}>
              <DrawerInput value={tpl.subject} onChange={(s) => setTpl({ subject: s })} />
            </DrawerField>
          )}
          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold">{t("notifications.body")}</span>
            <MarkdownEditor value={tpl.body} onChange={(b) => setTpl({ body: b })} variables={TEMPLATE_VARIABLES} label={t("notifications.body")} className="h-56" />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <span className="text-sm font-semibold">{t("notifications.preview")}</span>
          <div className="overflow-hidden rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)]">
            {kind === "SMTP" && (
              <div className="flex flex-col gap-0.5 px-4 py-3 shadow-[0_1px_0_var(--border)]">
                <span className="text-[11px] text-muted-foreground">{t("notifications.subject")}</span>
                <span className="text-sm font-semibold break-words">{fill(tpl.subject)}</span>
              </div>
            )}
            <div className="px-4 py-3 text-sm">
              <Markdown text={fill(tpl.body + (kind === "SMTP" ? `\n\n${channels.find((c) => c.kind === "SMTP")?.signatureMd ?? ""}` : ""))} />
            </div>
          </div>
        </div>
      </div>
      <div className="flex flex-col items-start gap-3 pt-5 shadow-[0_-1px_0_var(--border)]">
        <span className="text-sm font-semibold">{t("test")}</span>
        <Button variant="soft" size="sm" pending={testing} disabled={!kinds.length} onClick={() => void test()}>
          <Send />
          {t("notifications.sendTest")}
        </Button>
        {!kinds.length && <span className="text-xs text-muted-foreground">{t("notifications.noChannel")}</span>}
      </div>
      <div className="pt-5 shadow-[0_-1px_0_var(--border)]">
        <Button variant="ghost" size="sm" className="-ml-3" disabled={!customized} onClick={() => setV((x) => ({ ...x, templates: structuredClone(defaults.templates) }))}>
          {t("notifications.restore")}
        </Button>
      </div>
    </Drawer>
  );
}
