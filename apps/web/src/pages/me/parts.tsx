import { API_PREFIX, type components } from "@platerelay/shared/api";
import { Check, ChevronLeft, ChevronRight, KeyRound } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Link, useNavigate } from "react-router";
import { PasswordStrength } from "@/components/auth/PasswordStrength";
import { Button } from "@/components/ui/button";
import { Field, FormAlert, Input, PasswordInput } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { type Locale, setLocale } from "@/i18n";
import { useMeT } from "@/i18n/me";
import { api, idempotencyKey } from "@/lib/api";
import { attempt } from "@/lib/problem";
import { loadSession, setSession, useSession } from "@/lib/session";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

/*
 * The pieces of the 我的 pages. Phones give each its own page; desktop puts them on one page and
 * opens the small forms in dialogs, so each form takes an `onDone` and leaves navigation to its host.
 */

export type LoginMethods = components["schemas"]["LoginMethods"];
type Pref = components["schemas"]["NotificationPref"];
type MeT = ReturnType<typeof useMeT>["t"];

/** Why a profile change failed; a change made elsewhere first reloads who is signed in, so trying again works. */
function profileError(code: string) {
  if (code !== "VERSION_CONFLICT") return "login.error.OTHER";
  void loadSession();
  return "profileChanged";
}

export const LIST = "flex flex-col overflow-hidden rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)] [&>*+*]:border-t [&>*+*]:border-border";
const MIN_PASSWORD = 8;

/** A phone sub-page's title row: back arrow and title. */
export function SubHeader({ title, back = "/me", actions }: { title: string; back?: string; actions?: ReactNode }) {
  const { t } = useMeT();
  const navigate = useNavigate();
  return (
    <header className="flex h-11 items-center gap-2">
      <button type="button" onClick={() => navigate(back)} aria-label={t("back")} className="-ml-2 grid size-11 flex-none place-items-center rounded-full">
        <ChevronLeft className="size-5" />
      </button>
      <h1 className="m-0 min-w-0 flex-1 text-xl/7 font-bold">{title}</h1>
      {actions}
    </header>
  );
}

/** A row in a list card: label, value on the right, and a chevron when it opens something. */
export function Row({ label, value, to, onClick, children, className }: { label: ReactNode; value?: ReactNode; to?: string; onClick?: () => void; children?: ReactNode; className?: string }) {
  const body = (
    <>
      <span className="flex min-w-0 flex-col text-sm">{label}</span>
      <span className="ml-auto flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
        {value != null && <span className="truncate">{value}</span>}
        {children}
        {(to || onClick) && <ChevronRight className="size-4 flex-none" />}
      </span>
    </>
  );
  const row = cn("flex min-h-[52px] w-full items-center gap-3 px-4 py-2.5 text-left", className);
  if (to)
    return (
      <Link to={to} className={cn(row, "hover:bg-muted/50")}>
        {body}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={cn(row, "hover:bg-muted/50")}>
        {body}
      </button>
    );
  return <div className={row}>{body}</div>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="m-0 px-1 text-[13px] font-semibold text-muted-foreground">{children}</h2>;
}

/** The buttons of a form: one wide save button on a phone page, 取消 and 保存 on the right in a dialog. */
export function FormButtons({ dialog, busy, disabled, onCancel }: { dialog: boolean; busy: boolean; disabled?: boolean; onCancel?: () => void }) {
  const { t } = useMeT();
  if (!dialog)
    return (
      <Button type="submit" variant="ink" size="lg" className="h-11 w-full" pending={busy} disabled={disabled}>
        {t("save")}
      </Button>
    );
  return (
    <div className="flex justify-end gap-2">
      <Button type="button" variant="soft" size="lg" className="h-11" onClick={onCancel}>
        {t("cancel")}
      </Button>
      <Button type="submit" variant="ink" size="lg" className="h-11" pending={busy} disabled={disabled}>
        {t("save")}
      </Button>
    </div>
  );
}

/* ---------- Nickname ---------- */

export function NicknameForm({ dialog = false, onDone }: { dialog?: boolean; onDone: () => void }) {
  const { t } = useMeT();
  const me = useSession();
  const [name, setName] = useState(me?.user.displayName ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!me) return null;
  const save = async () => {
    if (!name.trim()) return setError(t("nickname.required"));
    setBusy(true);
    const r = await attempt(api.PATCH("/me", { params: { header: { "Idempotency-Key": idempotencyKey() } }, body: { version: me.user.version, displayName: name.trim() } }));
    setBusy(false);
    if (!r.ok) return setError(t(profileError(r.failure.code)));
    setSession(r.data);
    toast.success(t("nickname.saved"));
    onDone();
  };
  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <Field label={t("nickname.label")} error={error}>
        {(id) => (
          <Input
            id={id}
            value={name}
            maxLength={32}
            autoFocus
            invalid={!!error}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
          />
        )}
      </Field>
      <FormButtons dialog={dialog} busy={busy} disabled={!name.trim() || name.trim() === me.user.displayName} onCancel={onDone} />
    </form>
  );
}

/* ---------- Password ---------- */

/** Change the password, or set one for an account that only signs in with an external account. */
export function PasswordForm({ hasPassword, dialog = false, onDone }: { hasPassword: boolean; dialog?: boolean; onDone: () => void }) {
  const { t } = useMeT();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [errors, setErrors] = useState<{ current?: string; next?: string; again?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const found: typeof errors = {};
    if (next.length < MIN_PASSWORD) found.next = t("password.tooShort", { n: MIN_PASSWORD });
    if (again !== next) found.again = t("password.mismatch");
    if (found.next || found.again) return setErrors(found);
    setBusy(true);
    const r = await attempt(api.PUT("/me/password", { params: { header: { "Idempotency-Key": idempotencyKey() } }, body: hasPassword ? { current, next } : { next } }));
    setBusy(false);
    if (!r.ok) return setErrors(r.failure.code === "BAD_CREDENTIALS" ? { current: t("password.wrong") } : { form: t(r.failure.code === "RATE_LIMITED" ? "password.tooMany" : "login.error.OTHER") });
    toast.success(t(hasPassword ? "password.saved" : "password.setSaved"));
    onDone();
  };
  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      {errors.form && <FormAlert>{errors.form}</FormAlert>}
      {hasPassword && (
        <Field label={t("password.current")} error={errors.current}>
          {(id) => <PasswordInput id={id} autoComplete="current-password" value={current} invalid={!!errors.current} onChange={(e) => (setCurrent(e.target.value), setErrors({}))} />}
        </Field>
      )}
      <Field label={t("password.next")} error={errors.next}>
        {(id) => (
          <div className="flex flex-col gap-2">
            <PasswordInput id={id} autoComplete="new-password" value={next} invalid={!!errors.next} onChange={(e) => (setNext(e.target.value), setErrors({}))} />
            <PasswordStrength password={next} />
          </div>
        )}
      </Field>
      <Field label={t("password.confirm")} error={errors.again}>
        {(id) => <PasswordInput id={id} autoComplete="new-password" value={again} invalid={!!errors.again} onChange={(e) => (setAgain(e.target.value), setErrors({}))} />}
      </Field>
      <FormButtons dialog={dialog} busy={busy} disabled={(hasPassword && !current) || !next || !again} onCancel={onDone} />
    </form>
  );
}

/* ---------- Language ---------- */

const LOCALES: Locale[] = ["zh-CN", "en"];

/** The interface language, saved to the account so it follows the person to other devices. */
export function LanguageForm({ dialog = false, onDone }: { dialog?: boolean; onDone: () => void }) {
  const { t, lang } = useMeT();
  const me = useSession();
  const [picked, setPicked] = useState<Locale>(lang === "en" ? "en" : "zh-CN");
  const [busy, setBusy] = useState(false);
  const save = async (locale: Locale) => {
    if (!me) return;
    setBusy(true);
    const r = await attempt(api.PATCH("/me", { params: { header: { "Idempotency-Key": idempotencyKey() } }, body: { version: me.user.version, locale } }));
    setBusy(false);
    if (!r.ok) return toast.failed(t(profileError(r.failure.code)));
    setLocale(locale);
    setSession(r.data);
    onDone();
  };
  const options = (
    <div role="radiogroup" aria-label={t("language.title")} className={LIST}>
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={picked === l}
          onClick={() => {
            setPicked(l);
            // A phone page saves on tap; the dialog waits for 保存.
            if (!dialog && l !== lang) void save(l);
          }}
          className="flex h-[52px] items-center justify-between px-4 text-left text-sm hover:bg-muted/50"
        >
          {t(`language.options.${l}`)}
          {picked === l && <Check className="size-5" />}
        </button>
      ))}
    </div>
  );
  if (!dialog) return options;
  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (picked === lang) onDone();
        else void save(picked);
      }}
    >
      {options}
      <FormButtons dialog busy={busy} onCancel={onDone} />
    </form>
  );
}

/* ---------- Login methods ---------- */

const PROVIDER_TONES = ["bg-teal-600", "bg-blue-500", "bg-violet-500", "bg-amber-500", "bg-rose-500"];
/* Feishu keeps its own blue; other providers without an icon take colours in list order. */
const FEISHU_TONE = "bg-blue-500";

function ProviderIcon({ name, url, index, feishu }: { name: string; url: string | null; index: number; feishu: boolean }) {
  if (url) return <img src={url} alt="" className="size-8 flex-none rounded-lg object-cover" />;
  return (
    <span aria-hidden className={cn("grid size-8 flex-none place-items-center rounded-lg text-[13px] font-semibold text-white", feishu ? FEISHU_TONE : PROVIDER_TONES[index % PROVIDER_TONES.length])}>
      {name.slice(0, 1)}
    </span>
  );
}

/** Starts linking an external account: the panel sends the browser to the provider and back. */
export const linkProvider = (providerId: string) => window.location.assign(`${API_PREFIX}/auth/oidc/${encodeURIComponent(providerId)}/start?mode=LINK`);

type LinkError = "LAST_LOGIN_METHOD" | "BINDING_REQUIRED" | "IDENTITY_TAKEN" | "OTHER";
export const linkError = (code: string | null | undefined): LinkError => (code === "LAST_LOGIN_METHOD" || code === "BINDING_REQUIRED" || code === "IDENTITY_TAKEN" ? code : "OTHER");

/** The password row and one row per external provider, with change, link and unlink. */
export function LoginMethodsList({ methods, onPassword, onChange, initialError }: { methods: LoginMethods; onPassword: () => void; onChange: (m: LoginMethods) => void; initialError?: LinkError | null }) {
  const { t } = useMeT();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<LinkError | null>(initialError ?? null);
  const unlink = async (p: LoginMethods["providers"][number]) => {
    setBusy(p.providerId);
    setError(null);
    const r = await attempt(api.DELETE("/me/identities/{providerId}", { params: { path: { providerId: p.providerId }, header: { "Idempotency-Key": idempotencyKey() } } }));
    setBusy(null);
    if (!r.ok) return setError(linkError(r.failure.code));
    onChange(r.data);
    toast.success(t("login.unbound_done", { name: p.displayName }));
  };
  const small = "h-8 rounded-full px-3.5 text-[13px]";
  return (
    <div className="flex flex-col gap-3">
      {error && <FormAlert>{t(`login.error.${error}`)}</FormAlert>}
      <div className={LIST}>
        <div className="flex min-h-[60px] items-center gap-3 px-4 py-2.5">
          <span className="grid size-8 flex-none place-items-center rounded-lg bg-muted text-foreground-2">
            <KeyRound className="size-[18px]" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm">{t("login.password")}</span>
            <span className="text-xs text-muted-foreground">{t(methods.hasPassword ? "login.passwordSet" : "login.passwordUnset")}</span>
          </span>
          <Button variant="soft" className={small} onClick={onPassword}>
            {t(methods.hasPassword ? "login.change" : "login.set")}
          </Button>
        </div>
        {methods.providers.map((p, i) => (
          <div key={p.providerId} className="flex min-h-[60px] items-center gap-3 px-4 py-2.5">
            <ProviderIcon name={p.displayName} url={p.iconUrl} index={i} feishu={p.providerId.toLowerCase() === "feishu"} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="flex items-center gap-1.5 text-sm">
                {p.displayName}
                {p.required && <span className="rounded-full bg-muted px-1.5 text-[11px]/[18px] text-foreground-2">{t("login.required")}</span>}
              </span>
              <span className="truncate text-xs text-muted-foreground">{p.identity ? (p.identity.accountLabel ?? "") : t("login.unbound")}</span>
            </span>
            {p.identity ? (
              !p.required && (
                <Button variant="soft" className={small} pending={busy === p.providerId} onClick={() => void unlink(p)}>
                  {t("login.unbind")}
                </Button>
              )
            ) : (
              <Button variant="soft" className={small} onClick={() => linkProvider(p.providerId)}>
                {t("login.bind")}
              </Button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Notification settings ---------- */

const EXTERNAL = ["EMAIL", "FEISHU"] as const;
type External = (typeof EXTERNAL)[number];
const KNOWN_EVENTS = ["ORDER_APPROVED", "ORDER_REJECTED", "PRINT_STARTED", "PRINT_FAILED", "REPRINT", "RESUBMIT_REQUIRED", "READY_FOR_PICKUP", "ORDER_CANCELLED", "PICKUP_OVERDUE"] as const;

export const eventLabel = (t: MeT, event: string) => ((KNOWN_EVENTS as readonly string[]).includes(event) ? t(`notify.event.${event as (typeof KNOWN_EVENTS)[number]}`) : event);

/**
 * The panel keeps one switch per event and channel. The page shows a switch per channel and one per
 * event that covers email and Feishu together: an event row is on when either external channel sends
 * it, and turning a channel back on gives it the events that are switched on.
 */
export function useNotifyModel(prefs: Pref[] | undefined, save: (next: Pref[]) => void) {
  const list = prefs ?? [];
  const channels = [...new Set(list.map((p) => p.channel))];
  const events = [...new Set(list.map((p) => p.event))];
  const channelOn = (c: string) => list.some((p) => p.channel === c && p.enabled);
  const eventOn = (e: string) => list.some((p) => p.event === e && (EXTERNAL as readonly string[]).includes(p.channel) && p.enabled);
  const eventLocked = (e: string) => list.some((p) => p.event === e && p.locked);
  const setChannel = (c: External, on: boolean) => {
    const anyEvent = events.some(eventOn);
    save(list.map((p) => (p.channel === c && !p.locked ? { ...p, enabled: on && (anyEvent ? eventOn(p.event) : true) } : p)));
  };
  const setEvent = (e: string, on: boolean) => save(list.map((p) => (p.event === e && (EXTERNAL as readonly string[]).includes(p.channel) && !p.locked && channelOn(p.channel) ? { ...p, enabled: on } : p)));
  return { channels, events, channelOn, eventOn, eventLocked, setChannel, setEvent };
}

export function NotifySettings({ prefs, methods, onSave, phone }: { prefs: Pref[]; methods: LoginMethods | undefined; onSave: (next: Pref[]) => void; phone: boolean }) {
  const { t } = useMeT();
  const me = useSession();
  const m = useNotifyModel(prefs, onSave);
  const feishu = methods?.providers.find((p) => p.providerId.toLowerCase() === "feishu");
  const channelRow = (c: string) => {
    const label = t(`notify.channel.${c as "IN_APP" | "EMAIL" | "FEISHU"}`);
    if (c === "IN_APP")
      return (
        <ChannelRow key={c} label={label} sub={t("notify.locked")}>
          <Switch checked disabled label={label} onChange={() => undefined} />
        </ChannelRow>
      );
    if (c === "EMAIL")
      return (
        <ChannelRow key={c} label={label} sub={me?.user.email ?? t("notify.noEmail")}>
          <Switch checked={!!me?.user.email && m.channelOn(c)} disabled={!me?.user.email} label={label} onChange={(on) => m.setChannel("EMAIL", on)} />
        </ChannelRow>
      );
    if (c === "FEISHU" && feishu && !feishu.identity)
      return (
        <ChannelRow key={c} label={label} sub={t("notify.unbound")}>
          <Button variant="soft" className="h-8 rounded-full px-3.5 text-[13px]" onClick={() => linkProvider(feishu.providerId)}>
            {t("notify.bind")}
          </Button>
        </ChannelRow>
      );
    return (
      <ChannelRow key={c} label={label} sub={feishu?.identity?.accountLabel ?? undefined}>
        <Switch checked={m.channelOn(c)} label={label} onChange={(on) => m.setChannel(c as External, on)} />
      </ChannelRow>
    );
  };
  const ordered = ["IN_APP", "EMAIL", "FEISHU"].filter((c) => m.channels.includes(c as Pref["channel"]));
  const external = ordered.some((c) => c !== "IN_APP");
  return (
    <div className="flex flex-col gap-3">
      <SectionTitle>{t("section.channels")}</SectionTitle>
      <div className={LIST}>{ordered.map(channelRow)}</div>
      {external && (
        <>
          <div className="mt-3">
            <SectionTitle>{t(phone ? "section.eventsPhone" : "section.events")}</SectionTitle>
          </div>
          <div className={LIST}>
            {m.events.map((e) => {
              const locked = m.eventLocked(e);
              const label = eventLabel(t, e);
              return (
                <div key={e} className="flex min-h-[48px] items-center gap-3 px-4 py-2">
                  <span className="min-w-0 flex-1 text-sm">{label}</span>
                  {locked && <span className="text-xs text-muted-foreground">{t("notify.locked")}</span>}
                  <Switch checked={locked || m.eventOn(e)} disabled={locked} label={label} onChange={(on) => m.setEvent(e, on)} />
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function ChannelRow({ label, sub, children }: { label: string; sub?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-[52px] items-center gap-3 px-4 py-2">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm">{label}</span>
        {sub && <span className="truncate text-xs text-muted-foreground">{sub}</span>}
      </span>
      {children}
    </div>
  );
}

/** One line for the 我的 list: which external channels are on. */
export function notifySummary(t: MeT, prefs: Pref[] | undefined): string | undefined {
  if (!prefs) return undefined;
  const on = EXTERNAL.filter((c) => prefs.some((p) => p.channel === c && p.enabled)).map((c) => t(`notify.channel.${c}`));
  return on.length ? on.join("、") : t("notifyOff");
}
