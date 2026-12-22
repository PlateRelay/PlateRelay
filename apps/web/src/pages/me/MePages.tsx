import type { components } from "@platerelay/shared/api";
import { ChevronRight, ImagePlus, LogOut, Pencil } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Avatar } from "@/components/Avatar";
import { NotificationButton } from "@/components/NotificationButton";
import { Dialog } from "@/components/ui/dialog";
import { LoadFailed } from "@/components/ui/states";
import { useMeT } from "@/i18n/me";
import { api, idempotencyKey } from "@/lib/api";
import { attempt } from "@/lib/problem";
import { signOut, useSession } from "@/lib/session";
import { toast } from "@/lib/toast";
import { useMedia } from "@/lib/useMedia";
import { DESKTOP } from "@/shells/ApplicantShell";
import { ok, useLoad } from "@/lib/useLoad";
import { cn } from "@/lib/utils";
import { AvatarCrop, pickImage } from "./AvatarCrop";
import { LanguageForm, LIST, linkError, type LoginMethods, LoginMethodsList, NicknameForm, NotifySettings, notifySummary, PasswordForm, Row, SectionTitle, SubHeader } from "./parts";

/*
 * 我的 and its sub-pages. On a phone 我的 is a short list leading to one page per subject; on desktop
 * everything is on one page in two columns, and the small forms open in dialogs.
 */

type Pref = components["schemas"]["NotificationPref"];

function usePrefs(enabled: boolean) {
  const { t } = useMeT();
  const loaded = useLoad(async () => (enabled ? (await ok(api.GET("/me/notification-prefs"))).items : undefined), [enabled]);
  const [local, setLocal] = useState<Pref[] | null>(null);
  /* A fresh load wins over what this page last set. */
  useEffect(() => setLocal(null), [loaded.data]);
  const prefs = local ?? loaded.data;
  // Each switch saves at once; a refusal puts the switches back.
  const save = async (next: Pref[]) => {
    setLocal(next);
    const r = await attempt(api.PUT("/me/notification-prefs", { params: { header: { "Idempotency-Key": idempotencyKey() } }, body: { prefs: next } }));
    if (r.ok) setLocal(r.data.items as Pref[]);
    else {
      /* Another switch may have been saved meanwhile, so read back what the panel holds rather than undo both. */
      toast.failed(t("notify.saveFailed"));
      loaded.reload();
    }
  };
  return { prefs, failed: loaded.failed, error: loaded.error, reload: loaded.reload, save: (next: Pref[]) => void save(next) };
}

function useMethods(enabled: boolean) {
  const loaded = useLoad(async () => (enabled ? ok(api.GET("/me/identities")) : undefined), [enabled]);
  const [local, setLocal] = useState<LoginMethods | null>(null);
  useEffect(() => setLocal(null), [loaded.data]);
  return { methods: local ?? loaded.data, failed: loaded.failed, error: loaded.error, reload: loaded.reload, set: setLocal };
}

function useAvatar() {
  const [file, setFile] = useState<File | null>(null);
  return { file, pick: () => pickImage(setFile), set: setFile, close: () => setFile(null) };
}

function SignOutButton({ className }: { className?: string }) {
  const { t } = useMeT();
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={async () => {
        await signOut();
        navigate("/");
      }}
      className={cn("inline-flex items-center justify-center gap-2 rounded-full bg-card text-sm font-semibold text-status-alert shadow-[inset_0_0_0_1px_var(--border)] hover:bg-status-alert-surface", className)}
    >
      <LogOut className="size-4" />
      {t("signOut")}
    </button>
  );
}

const PAGE = "flex flex-col gap-6";

export function MePage() {
  const desktop = useMedia(DESKTOP);
  return desktop ? <MeDesktop /> : <MePhone />;
}

function MeHeader() {
  const { t } = useMeT();
  const desktop = useMedia(DESKTOP);
  const unread = useLoad(async () => (await ok(api.GET("/notifications", { params: { query: { unread: true, limit: 1 } } }))).items.length > 0, [], 60_000);
  return (
    <header className="flex h-11 items-center justify-between">
      <h1 className="m-0 text-[28px]/9 font-bold tracking-[-0.5px]">{t("title")}</h1>
      <NotificationButton unread={!!unread.data} size={desktop ? 40 : 44} />
    </header>
  );
}

function MePhone() {
  const { t, lang } = useMeT();
  const { t: tm } = useTranslation();
  const me = useSession();
  const { prefs } = usePrefs(!!me);
  if (!me) return null;
  const u = me.user;
  return (
    <div className={PAGE}>
      <MeHeader />
      <Link to="/me/profile" className="flex items-center gap-3.5 rounded-2xl bg-card p-4 shadow-[inset_0_0_0_1px_var(--border)] hover:bg-muted/50">
        <Avatar name={u.displayName} src={u.avatarUrl} className="size-14 text-xl" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-lg font-bold">{u.displayName}</span>
          <span className="truncate text-xs text-muted-foreground">{u.email ? t("roleEmail", { role: tm(`roles.${u.role}`), email: u.email }) : tm(`roles.${u.role}`)}</span>
        </span>
        <ChevronRight className="size-4 flex-none text-muted-foreground" />
      </Link>
      <div className={LIST}>
        <Row to="/me/notify" label={t("rows.notify")} value={notifySummary(t, prefs)} />
        <Row to="/me/login-methods" label={t("rows.login")} />
        <Row to="/me/language" label={t("rows.language")} value={t(`language.options.${lang === "en" ? "en" : "zh-CN"}`)} />
      </div>
      <SignOutButton className="h-11 w-full" />
    </div>
  );
}

type DialogKind = "nickname" | "password" | "language" | null;

function MeDesktop() {
  const { t, lang } = useMeT();
  const { t: tm } = useTranslation();
  const me = useSession();
  const [params] = useSearchParams();
  const [dialog, setDialog] = useState<DialogKind>(null);
  const prefs = usePrefs(!!me);
  const methods = useMethods(!!me);
  const avatar = useAvatar();
  if (!me) return null;
  const u = me.user;
  const close = () => setDialog(null);
  const titles: Record<Exclude<DialogKind, null>, string> = { nickname: t("nickname.dialogTitle"), password: t(methods.methods?.hasPassword === false ? "password.setTitle" : "password.title"), language: t("language.title") };
  return (
    <div className={PAGE}>
      <MeHeader />
      <div className="grid max-w-[1040px] grid-cols-[400px_minmax(0,1fr)] items-start gap-6">
        <div className="flex flex-col gap-3">
          <SectionTitle>{t("section.profile")}</SectionTitle>
          <div className={LIST}>
            <div className="flex items-center gap-4 px-4 py-4">
              <Avatar name={u.displayName} src={u.avatarUrl} className="size-16 text-2xl" />
              <ChangeAvatarButton onClick={avatar.pick} />
            </div>
            <ProfileRow label={t("profile.nickname")} value={u.displayName}>
              <button type="button" aria-label={t("profile.editNickname")} onClick={() => setDialog("nickname")} className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted">
                <Pencil className="size-4" />
              </button>
            </ProfileRow>
            <ProfileRow label={t("profile.username")} value={u.username} />
            <ProfileRow label={t("profile.email")} value={u.email ?? t("profile.none")} />
            <ProfileRow label={t("profile.role")} value={tm(`roles.${u.role}`)} />
          </div>
          <div className="mt-3">
            <SectionTitle>{t("section.login")}</SectionTitle>
          </div>
          {methods.methods ? (
            <LoginMethodsList methods={methods.methods} onPassword={() => setDialog("password")} onChange={methods.set} initialError={params.get("error") ? linkError(params.get("error")) : null} />
          ) : (
            methods.failed && <LoadFailed title={t("login.error.OTHER")} error={methods.error} onRetry={methods.reload} />
          )}
          <div className="mt-3">
            <SectionTitle>{t("section.ui")}</SectionTitle>
          </div>
          <div className={LIST}>
            <Row label={t("rows.language")} value={t(`language.options.${lang === "en" ? "en" : "zh-CN"}`)} onClick={() => setDialog("language")} />
          </div>
          <SignOutButton className="mt-3 h-9 w-fit px-4" />
        </div>
        <div>{prefs.prefs ? <NotifySettings prefs={prefs.prefs} methods={methods.methods} onSave={prefs.save} phone={false} /> : prefs.failed && <LoadFailed title={t("notify.saveFailed")} error={prefs.error} onRetry={prefs.reload} />}</div>
      </div>
      {dialog && (
        <Dialog open onOpenChange={(v) => !v && close()} title={titles[dialog]}>
          {dialog === "nickname" && <NicknameForm dialog onDone={close} />}
          {dialog === "password" && (
            <PasswordForm
              dialog
              hasPassword={methods.methods?.hasPassword ?? true}
              onDone={() => {
                close();
                methods.reload();
              }}
            />
          )}
          {dialog === "language" && <LanguageForm dialog onDone={close} />}
        </Dialog>
      )}
      {avatar.file && <AvatarCrop file={avatar.file} phone={false} onClose={avatar.close} onPick={avatar.set} />}
    </div>
  );
}

function ProfileRow({ label, value, children }: { label: string; value: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-[48px] items-center gap-3 px-4 py-2">
      <span className="w-20 flex-none text-[13px] text-muted-foreground">{label}</span>
      <span className="min-w-0 flex-1 truncate text-sm">{value}</span>
      {children}
    </div>
  );
}

function ChangeAvatarButton({ onClick }: { onClick: () => void }) {
  const { t } = useMeT();
  return (
    <button type="button" onClick={onClick} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-card px-3 text-[13px] font-semibold shadow-[inset_0_0_0_1px_var(--border)] hover:bg-muted">
      <ImagePlus className="size-4" />
      {t("profile.changeAvatar")}
    </button>
  );
}

/* ---------- Phone sub-pages ---------- */

export function ProfilePage() {
  const { t } = useMeT();
  const { t: tm } = useTranslation();
  const me = useSession();
  const avatar = useAvatar();
  if (!me) return null;
  const u = me.user;
  return (
    <div className={PAGE}>
      <SubHeader title={t("profile.title")} />
      <div className="flex flex-col items-center gap-3 py-2">
        <Avatar name={u.displayName} src={u.avatarUrl} className="size-[88px] text-3xl" />
        <ChangeAvatarButton onClick={avatar.pick} />
      </div>
      <div className={LIST}>
        <Row to="/me/nickname" label={t("profile.nickname")} value={u.displayName} />
        <Row label={t("profile.username")} value={u.username} />
        <Row label={t("profile.email")} value={u.email ?? t("profile.none")} />
        <Row label={t("profile.role")} value={tm(`roles.${u.role}`)} />
      </div>
      {avatar.file && <AvatarCrop file={avatar.file} phone onClose={avatar.close} onPick={avatar.set} />}
    </div>
  );
}

export function NicknamePage() {
  const { t } = useMeT();
  const navigate = useNavigate();
  return (
    <div className={PAGE}>
      <SubHeader title={t("nickname.title")} back="/me/profile" />
      <NicknameForm onDone={() => navigate("/me/profile")} />
    </div>
  );
}

export function PasswordPage() {
  const { t } = useMeT();
  const navigate = useNavigate();
  const { methods } = useMethods(true);
  return (
    <div className={PAGE}>
      <SubHeader title={t(methods?.hasPassword === false ? "password.setTitle" : "password.title")} back="/me/login-methods" />
      {methods && <PasswordForm hasPassword={methods.hasPassword} onDone={() => navigate("/me/login-methods")} />}
    </div>
  );
}

export function LanguagePage() {
  const { t } = useMeT();
  return (
    <div className={PAGE}>
      <SubHeader title={t("language.title")} />
      <LanguageForm onDone={() => undefined} />
    </div>
  );
}

export function LoginMethodsPage() {
  const { t } = useMeT();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const m = useMethods(true);
  return (
    <div className={PAGE}>
      <SubHeader title={t("rows.login")} />
      {m.methods ? (
        <LoginMethodsList methods={m.methods} onPassword={() => navigate("/me/password")} onChange={m.set} initialError={params.get("error") ? linkError(params.get("error")) : null} />
      ) : (
        m.failed && <LoadFailed title={t("login.error.OTHER")} error={m.error} onRetry={m.reload} />
      )}
    </div>
  );
}

export function NotifyPage() {
  const { t } = useMeT();
  const p = usePrefs(true);
  const m = useMethods(true);
  return (
    <div className={PAGE}>
      <SubHeader title={t("notify.title")} />
      {p.prefs ? <NotifySettings prefs={p.prefs} methods={m.methods} onSave={p.save} phone /> : p.failed && <LoadFailed title={t("notify.saveFailed")} error={p.error} onRetry={p.reload} />}
    </div>
  );
}
