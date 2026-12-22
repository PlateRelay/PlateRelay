import { Bird, Check, ChevronDown, ChevronRight, Copy, KeyRound, Plus, Send, Upload } from "lucide-react";
import { createContext, type ReactNode, useContext, useRef, useState } from "react";
import { Drawer } from "@/components/console/admin";
import { MarkdownEditor } from "@/components/console/MarkdownEditor";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { useSettingsT } from "@/i18n/settings";
import { api, idempotencyKey } from "@/lib/api";
import { copyText } from "@/lib/clipboard";
import { attempt } from "@/lib/problem";
import { toast } from "@/lib/toast";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { DESKTOP } from "@/shells/ApplicantShell";
import { Card, freshSection, DrawerField, DrawerInput, Row, saveFailure, saveSection, type SectionData, SectionEditor, SecretBox, secretAside, SelectBox, useEditor, useHint } from "./form";

/*
 * Who can get an account and how people sign in. The sign-up methods are edited on the page; the
 * agreements, each sign-in provider, SMS and the captcha open in a drawer and save on their own.
 * The shapes of providers, sms and captcha inside the section's values are this page's own until
 * the contract defines them; their secrets are keyed "providers.{id}.clientSecret",
 * "sms.accessKeySecret" and "captcha.secretKey".
 */

/* Hands a reloaded section back to the page without closing the drawer. */
const Refresh = createContext<(s: SectionData) => void>(() => undefined);

type Props = { data: SectionData; onSaved: (s: SectionData) => void };
type T = ReturnType<typeof useSettingsT>["t"];

const URL_HINT = "https://";
const METHODS = ["OPEN", "INVITE", "PHONE", "OIDC"] as const;
const PROVIDER_KINDS = ["FEISHU", "DINGTALK", "WECOM", "GITHUB", "GITLAB", "OIDC"] as const;
type ProviderKind = (typeof PROVIDER_KINDS)[number];
export interface Provider {
  id: string;
  kind: ProviderKind;
  name: string;
  clientId: string;
  issuer: string | null;
  iconId: string | null;
  allowRegister: boolean;
  required: boolean;
}
const SMS_KINDS = ["ALIYUN", "TENCENT"] as const;
interface Sms {
  provider: (typeof SMS_KINDS)[number];
  accessKeyId: string;
  signName: string;
  templateId: string;
  codeVar: string;
}
const CAPTCHA_KINDS = ["BUILTIN", "TURNSTILE", "HCAPTCHA", "RECAPTCHA", "CUSTOM"] as const;
/* The sign-in and upload pages can only answer the built-in check so far; offering another would lock people out. */
const CAPTCHA_OFFERED: readonly Captcha["provider"][] = ["BUILTIN"];
interface Captcha {
  provider: (typeof CAPTCHA_KINDS)[number];
  scriptUrl: string;
  verifyUrl: string;
  tokenField: string;
  siteKey: string;
}

type Open = { kind: "doc"; key: "termsMd" | "privacyMd" } | { kind: "provider"; provider: Provider | null } | { kind: "sms" } | { kind: "captcha" } | null;

export function ProviderIcon({ kind, url }: { kind: string; url?: string | null }) {
  if (url) return <img src={url} alt="" className="size-9 flex-none rounded-[10px] object-cover" />;
  const Icon = kind === "FEISHU" ? Bird : KeyRound;
  return (
    <span aria-hidden className="grid size-9 flex-none place-items-center rounded-[10px] bg-muted text-foreground">
      <Icon className="size-[18px]" />
    </span>
  );
}

/** A row in a card that opens something: title, a grey line and a chevron. */
export function LinkRow({ icon, title, sub, onClick }: { icon?: ReactNode; title: string; sub?: ReactNode; onClick: () => void }) {
  const phone = !useMedia(DESKTOP);
  return (
    <button type="button" onClick={onClick} className={cn("flex min-h-14 w-full items-center gap-3 py-3 text-left hover:bg-muted/40", phone ? "px-4" : "px-6")}>
      {icon}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-semibold">{title}</span>
        {sub && <span className="text-xs text-muted-foreground">{sub}</span>}
      </span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" />
    </button>
  );
}

export function AccountsSection({ data, onSaved }: Props) {
  const { t } = useSettingsT();
  const [open, setOpen] = useState<Open>(null);
  const v = data.values;
  const providers = (v.providers as Provider[] | undefined) ?? [];
  const sms = (v.sms as Sms | null | undefined) ?? null;
  const captcha = (v.captcha as Captcha | undefined) ?? { provider: "BUILTIN", scriptUrl: "", verifyUrl: "", tokenField: "", siteKey: "" };
  const icons = (data.info.providerIcons as Record<string, string> | undefined) ?? {};
  const docSub = (key: "termsMd" | "privacyMd") => {
    if (!v[key]) return t("notSet");
    const at = data.updatedAt ? new Date(data.updatedAt) : null;
    return at ? `${t("set")} · ${t("updatedOn", { date: `${at.getMonth() + 1}/${at.getDate()}` })}` : t("set");
  };
  const close = () => setOpen(null);
  const done = (s: SectionData) => {
    onSaved(s);
    setOpen(null);
  };
  return (
    <Refresh.Provider value={onSaved}>
      <SectionEditor data={data} onSaved={onSaved}>
        <Card title={t("accounts.group")}>
          <RegisterMethods />
          <LinkRow title={t("accounts.terms")} sub={docSub("termsMd")} onClick={() => setOpen({ kind: "doc", key: "termsMd" })} />
          <LinkRow title={t("accounts.privacy")} sub={docSub("privacyMd")} onClick={() => setOpen({ kind: "doc", key: "privacyMd" })} />
        </Card>
        <Card
          title={t("accounts.providers")}
          action={
            <Button variant="soft" size="sm" onClick={() => setOpen({ kind: "provider", provider: null })}>
              <Plus />
              {t("accounts.add")}
            </Button>
          }
        >
          {providers.map((p) => (
            <LinkRow
              key={p.id}
              icon={<ProviderIcon kind={p.kind} url={icons[p.id]} />}
              title={p.name}
              sub={[p.allowRegister && t("accounts.allowRegister"), p.required && t("accounts.required")].filter(Boolean).join(" · ") || (p.kind === "OIDC" || p.name === t(`accounts.providerKind.${p.kind}`) ? "OIDC" : t(`accounts.providerKind.${p.kind}`))}
              onClick={() => setOpen({ kind: "provider", provider: p })}
            />
          ))}
        </Card>
        <Card title={t("accounts.verify")}>
          <LinkRow title={t("accounts.sms")} sub={sms ? `${t(`accounts.smsKind.${sms.provider}`)} · ${t("accounts.configured")}` : t("accounts.notConfigured")} onClick={() => setOpen({ kind: "sms" })} />
          <LinkRow title={t("accounts.captcha")} sub={t(`accounts.captchaKind.${captcha.provider}`)} onClick={() => setOpen({ kind: "captcha" })} />
        </Card>
        {open?.kind === "doc" && <DocDrawer data={data} field={open.key} onClose={close} onDone={done} />}
        {open?.kind === "provider" && <ProviderDrawer data={data} provider={open.provider} iconUrl={open.provider ? icons[open.provider.id] : undefined} onClose={close} onDone={done} />}
        {open?.kind === "sms" && <SmsDrawer data={data} sms={sms} onClose={close} onDone={done} />}
        {open?.kind === "captcha" && <CaptchaDrawer data={data} captcha={captcha} onClose={close} onDone={done} />}
      </SectionEditor>
    </Refresh.Provider>
  );
}

function RegisterMethods() {
  const { t } = useSettingsT();
  const e = useEditor();
  const hint = useHint();
  const list = (e.draft.registerMethods as string[]) ?? [];
  const show = (v: unknown) => {
    const l = (v as string[]) ?? [];
    if (l.length === 0) return t("accounts.noMethod");
    const names = METHODS.filter((m) => l.includes(m)).map((m) => t(`accounts.method.${m}`));
    return names.length === 1 ? t("accounts.methodOnly", { method: names[0] }) : names.join("、");
  };
  e.describe("registerMethods", { label: t("accounts.registerMethods"), show });
  const toggle = (m: string) => e.set("registerMethods", list.includes(m) ? list.filter((x) => x !== m) : METHODS.filter((x) => x === m || list.includes(x)));
  return (
    <Row
      k="registerMethods"
      label={t("accounts.registerMethods")}
      hint={hint({ def: show(e.defaults.registerMethods) })}
      stack
      control={
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={t("accounts.registerMethods")}
            className={cn("flex h-9 items-center justify-between gap-2 rounded-[10px] bg-card pr-3 pl-3.5 text-sm font-semibold shadow-[inset_0_0_0_1px_var(--input)] outline-none", e.phone ? "w-full" : "w-[200px]")}
          >
            <span className="truncate">{list.length ? METHODS.filter((m) => list.includes(m)).map((m) => t(`accounts.method.${m}`)).join("、") : t("accounts.noMethod")}</span>
            <ChevronDown className="size-4 flex-none text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[200px]">
            {METHODS.map((m) => (
              <DropdownMenuItem
                key={m}
                onSelect={(ev) => {
                  ev.preventDefault();
                  toggle(m);
                }}
              >
                <span className="flex-1">{t(`accounts.method.${m}`)}</span>
                {list.includes(m) && <Check className="!text-foreground" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      }
    />
  );
}

/** Cancel and save at the foot of a drawer. */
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

/** Runs a connection test for one external service and says how it went. */
export function useServiceTest() {
  const { t } = useSettingsT();
  const [busy, setBusy] = useState(false);
  const run = async (service: string) => {
    setBusy(true);
    const r = await attempt(api.POST("/settings/services/{service}/test", { params: { path: { service }, header: { "Idempotency-Key": idempotencyKey() } } }));
    setBusy(false);
    if (!r.ok) return toast.failed(t("error"));
    if (r.data.ok) toast.success(t("testOk"));
    else toast.failed(t("testFailed", { detail: r.data.detail ?? "" }));
  };
  return { busy, run };
}

function DocDrawer({ data, field, onClose, onDone }: { data: SectionData; field: "termsMd" | "privacyMd"; onClose: () => void; onDone: (s: SectionData) => void }) {
  const { t } = useSettingsT();
  const phone = !useMedia(DESKTOP);
  const [text, setText] = useState(String(data.values[field] ?? ""));
  const { busy, save } = useSave(data, onDone);
  const title = t(field === "termsMd" ? "accounts.terms" : "accounts.privacy");
  return (
    <Drawer open onClose={onClose} phone={phone} title={title} footer={<Footer t={t} busy={busy} onCancel={onClose} onSave={() => void save({ [field]: text })} disabled={text === (data.values[field] ?? "")} />}>
      <MarkdownEditor value={text} onChange={setText} variables={[]} label={title} placeholder={t("accounts.docPlaceholder")} className="h-[60dvh]" />
    </Drawer>
  );
}

const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "provider";

function ProviderDrawer({ data, provider, iconUrl, onClose, onDone }: { data: SectionData; provider: Provider | null; iconUrl?: string; onClose: () => void; onDone: (s: SectionData) => void }) {
  const { t } = useSettingsT();
  const phone = !useMedia(DESKTOP);
  const list = (data.values.providers as Provider[] | undefined) ?? [];
  const [p, setP] = useState<Provider>(provider ?? { id: "", kind: "FEISHU", name: t("accounts.providerKind.FEISHU"), clientId: "", issuer: null, iconId: null, allowRegister: false, required: false });
  const [secret, setSecret] = useState<string | undefined>(undefined);
  const [icon, setIcon] = useState<string | null>(iconUrl ?? null);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const { busy, save } = useSave(data, onDone);
  const id = provider?.id ?? (() => {
    const base = p.kind === "OIDC" ? slug(p.name) : p.kind.toLowerCase();
    let n = base;
    for (let i = 2; list.some((x) => x.id === n); i++) n = `${base}-${i}`;
    return n;
  })();
  const secretKey = `providers.${id}.clientSecret`;
  const base = (data.info.callbackBase as string | undefined) ?? `${location.origin}/auth/callback/`;
  const callback = `${base}${id}`;
  const set = <K extends keyof Provider>(k: K, v: Provider[K]) => setP((x) => ({ ...x, [k]: v }));
  const valid = p.name.trim() && p.clientId.trim() && (p.kind !== "OIDC" || p.issuer?.trim()) && (provider || secret);
  const submit = () => {
    const next = { ...p, id, name: p.name.trim(), clientId: p.clientId.trim() };
    const providers = provider ? list.map((x) => (x.id === id ? next : x)) : [...list, next];
    void save({ providers }, secret ? { [secretKey]: secret } : undefined);
  };
  const upload = async (f: File) => {
    setUploading(true);
    const r = await attempt(
      api.POST("/settings/images", {
        params: { header: { "Idempotency-Key": idempotencyKey() } },
        body: { file: "" },
        bodySerializer: () => {
          const form = new FormData();
          form.append("file", f);
          return form;
        },
      }),
    );
    setUploading(false);
    if (!r.ok) return toast.failed(t("error"));
    set("iconId", r.data.imageId);
    setIcon(r.data.url);
  };
  return (
    <Drawer
      open
      onClose={onClose}
      phone={phone}
      title={t(provider ? "accounts.editProvider" : "accounts.addProvider")}
      footer={<Footer t={t} busy={busy} onCancel={onClose} onSave={submit} disabled={!valid} />}
    >
      <div className={cn("grid gap-x-4 gap-y-5", phone ? "grid-cols-1" : "grid-cols-2")}>
        <DrawerField label={t("accounts.provider")}>
          <SelectBox
            full
            label={t("accounts.provider")}
            value={p.kind}
            onChange={(k) => setP((x) => ({ ...x, kind: k, name: x.name === t(`accounts.providerKind.${x.kind}`) || !x.name ? (k === "OIDC" ? "" : t(`accounts.providerKind.${k}`)) : x.name }))}
            options={PROVIDER_KINDS.map((k) => [k, t(`accounts.providerKind.${k}`)])}
          />
        </DrawerField>
        <DrawerField label={t("accounts.displayName")}>
          <DrawerInput value={p.name} onChange={(v) => set("name", v)} />
        </DrawerField>
        {p.kind === "OIDC" && (
          <>
            <DrawerField label={t("accounts.icon")} aside={t("optional")} className={phone ? "" : "col-span-2"}>
              <span className="flex items-center gap-3">
                <ProviderIcon kind={p.kind} url={icon} />
                <Button variant="soft" size="sm" pending={uploading} onClick={() => file.current?.click()}>
                  <Upload />
                  {t("upload")}
                </Button>
                <input
                  ref={file}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  hidden
                  onChange={(ev) => {
                    const f = ev.target.files?.[0];
                    ev.target.value = "";
                    if (f) void upload(f);
                  }}
                />
              </span>
            </DrawerField>
            <DrawerField label={t("accounts.issuer")} className={phone ? "" : "col-span-2"}>
              <DrawerInput mono value={p.issuer ?? ""} onChange={(v) => set("issuer", v || null)} placeholder={URL_HINT} />
            </DrawerField>
          </>
        )}
        <DrawerField label={t("accounts.callback")} className={phone ? "" : "col-span-2"}>
          <span className="flex h-9 items-center gap-2 rounded-[10px] bg-muted/40 pr-1 pl-3.5 shadow-[inset_0_0_0_1px_var(--border)]">
            <span className="min-w-0 flex-1 truncate font-mono text-sm">{callback}</span>
            <button
              type="button"
              aria-label={t("copy")}
              title={t("copy")}
              onClick={() => void copyText(callback).then(() => toast.success(t("copied")))}
              className="grid size-7 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
            >
              <Copy className="size-4" />
            </button>
          </span>
        </DrawerField>
        <DrawerField label={t("accounts.clientId")}>
          <DrawerInput mono value={p.clientId} onChange={(v) => set("clientId", v)} />
        </DrawerField>
        <DrawerField label={t("accounts.clientSecret")} aside={secretAside(data.secrets[secretKey], t)}>
          <SecretBox secret={provider ? data.secrets[secretKey] : undefined} value={secret} onChange={setSecret} label={t("accounts.clientSecret")} />
        </DrawerField>
      </div>
      <div className="flex flex-col gap-5 pt-5 shadow-[0_-1px_0_var(--border)]">
        <span className="flex items-center justify-between text-sm font-semibold">
          {t("accounts.allowRegister")}
          <Switch label={t("accounts.allowRegister")} checked={p.allowRegister} onChange={(v) => set("allowRegister", v)} />
        </span>
        <span className="flex items-center justify-between text-sm font-semibold">
          {t("accounts.required")}
          <Switch label={t("accounts.required")} checked={p.required} onChange={(v) => set("required", v)} />
        </span>
      </div>
      {provider && (
        <div>
          <Button variant="danger" size="sm" onClick={() => setDeleting(true)}>
            {t("accounts.deleteProvider")}
          </Button>
        </div>
      )}
      <Dialog
        open={deleting}
        onOpenChange={(o) => !o && !busy && setDeleting(false)}
        role="alertdialog"
        title={t("accounts.deleteProviderTitle", { name: provider?.name })}
        description={t("accounts.deleteProviderBody")}
        actions={
          <>
            <Button variant="soft" onClick={() => setDeleting(false)} disabled={busy}>
              {t("cancel")}
            </Button>
            <Button variant="danger" pending={busy} onClick={() => void save({ providers: list.filter((x) => x.id !== id) })}>
              {t("delete")}
            </Button>
          </>
        }
      />
    </Drawer>
  );
}

function SmsDrawer({ data, sms, onClose, onDone }: { data: SectionData; sms: Sms | null; onClose: () => void; onDone: (s: SectionData) => void }) {
  const { t } = useSettingsT();
  const phone = !useMedia(DESKTOP);
  const [s, setS] = useState<Sms>(sms ?? { provider: "ALIYUN", accessKeyId: "", signName: "", templateId: "", codeVar: "code" });
  const [secret, setSecret] = useState<string | undefined>(undefined);
  const { busy, save } = useSave(data, onDone);
  const test = useServiceTest();
  const set = <K extends keyof Sms>(k: K, v: Sms[K]) => setS((x) => ({ ...x, [k]: v }));
  const key = "sms.accessKeySecret";
  const valid = s.accessKeyId.trim() && s.signName.trim() && s.templateId.trim() && (data.secrets[key]?.set || secret);
  return (
    <Drawer
      open
      onClose={onClose}
      phone={phone}
      title={t("accounts.smsTitle")}
      footer={<Footer t={t} busy={busy} onCancel={onClose} onSave={() => void save({ sms: { ...s, codeVar: s.codeVar.trim() || "code" } }, secret ? { [key]: secret } : undefined)} disabled={!valid} />}
    >
      <div className={cn("grid gap-x-4 gap-y-5", phone ? "grid-cols-1" : "grid-cols-2")}>
        <DrawerField label={t("accounts.provider")} className={phone ? "" : "col-span-2"}>
          <SelectBox full label={t("accounts.provider")} value={s.provider} onChange={(v) => set("provider", v)} options={SMS_KINDS.map((k) => [k, t(`accounts.smsKind.${k}`)])} />
        </DrawerField>
        <DrawerField label={t("accounts.accessKeyId")}>
          <DrawerInput mono value={s.accessKeyId} onChange={(v) => set("accessKeyId", v)} />
        </DrawerField>
        <DrawerField label={t("accounts.accessKeySecret")} aside={secretAside(data.secrets[key], t)}>
          <SecretBox secret={data.secrets[key]} value={secret} onChange={setSecret} label={t("accounts.accessKeySecret")} />
        </DrawerField>
        <DrawerField label={t("accounts.signName")} className={phone ? "" : "col-span-2"}>
          <DrawerInput value={s.signName} onChange={(v) => set("signName", v)} />
        </DrawerField>
        <DrawerField label={t("accounts.templateId")}>
          <DrawerInput mono value={s.templateId} onChange={(v) => set("templateId", v)} />
        </DrawerField>
        <DrawerField label={t("accounts.codeVar")} aside={t("defaultIs", { value: "code" })}>
          <DrawerInput mono value={s.codeVar} onChange={(v) => set("codeVar", v)} />
        </DrawerField>
      </div>
      {sms && (
        <div className="flex flex-col items-start gap-3 pt-5 shadow-[0_-1px_0_var(--border)]">
          <span className="text-sm font-semibold">{t("test")}</span>
          <Button variant="soft" size="sm" pending={test.busy} onClick={() => void test.run("sms")}>
            <Send />
            {t("accounts.sendTestSms")}
          </Button>
        </div>
      )}
    </Drawer>
  );
}

function CaptchaDrawer({ data, captcha, onClose, onDone }: { data: SectionData; captcha: Captcha; onClose: () => void; onDone: (s: SectionData) => void }) {
  const { t } = useSettingsT();
  const phone = !useMedia(DESKTOP);
  const [c, setC] = useState<Captcha>(captcha);
  const [secret, setSecret] = useState<string | undefined>(undefined);
  const { busy, save } = useSave(data, onDone);
  const set = <K extends keyof Captcha>(k: K, v: Captcha[K]) => setC((x) => ({ ...x, [k]: v }));
  const key = "captcha.secretKey";
  const external = c.provider !== "BUILTIN";
  const valid = !external || (c.siteKey.trim() && (data.secrets[key]?.set || secret) && (c.provider !== "CUSTOM" || (c.scriptUrl.trim() && c.verifyUrl.trim() && c.tokenField.trim())));
  return (
    <Drawer
      open
      onClose={onClose}
      phone={phone}
      title={t("accounts.captcha")}
      footer={<Footer t={t} busy={busy} onCancel={onClose} onSave={() => void save({ captcha: c }, secret ? { [key]: secret } : undefined)} disabled={!valid} />}
    >
      <div className={cn("grid gap-x-4 gap-y-5", phone ? "grid-cols-1" : "grid-cols-2")}>
        <DrawerField label={t("accounts.provider")} className={phone ? "" : "col-span-2"}>
          <SelectBox full label={t("accounts.provider")} value={c.provider} onChange={(v) => set("provider", v)} options={CAPTCHA_KINDS.filter((k) => CAPTCHA_OFFERED.includes(k) || k === captcha.provider).map((k) => [k, t(`accounts.captchaKind.${k}`)])} />
          {!external && <span className="text-xs text-muted-foreground">{t("accounts.builtinHint")}</span>}
        </DrawerField>
        {c.provider === "CUSTOM" && (
          <>
            <DrawerField label={t("accounts.scriptUrl")} className={phone ? "" : "col-span-2"}>
              <DrawerInput mono value={c.scriptUrl} onChange={(v) => set("scriptUrl", v)} placeholder={URL_HINT} />
            </DrawerField>
            <DrawerField label={t("accounts.verifyUrl")} className={phone ? "" : "col-span-2"}>
              <DrawerInput mono value={c.verifyUrl} onChange={(v) => set("verifyUrl", v)} placeholder={URL_HINT} />
            </DrawerField>
            <DrawerField label={t("accounts.tokenField")} className={phone ? "" : "col-span-2"}>
              <DrawerInput mono value={c.tokenField} onChange={(v) => set("tokenField", v)} />
            </DrawerField>
          </>
        )}
        {external && (
          <>
            <DrawerField label={t("accounts.siteKey")}>
              <DrawerInput mono value={c.siteKey} onChange={(v) => set("siteKey", v)} />
            </DrawerField>
            <DrawerField label={t("accounts.secretKey")} aside={secretAside(data.secrets[key], t)}>
              <SecretBox secret={data.secrets[key]} value={secret} onChange={setSecret} label={t("accounts.secretKey")} />
            </DrawerField>
          </>
        )}
      </div>
    </Drawer>
  );
}
