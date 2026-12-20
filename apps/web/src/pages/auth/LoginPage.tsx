import { type FormEvent, useState } from "react";
import { useBaseT } from "@/i18n/base";
import { Link, Navigate, useNavigate } from "react-router";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { Button } from "@/components/ui/button";
import { Field, FormAlert, Input, PasswordInput } from "@/components/ui/field";
import { api } from "@/lib/api";
import { attempt } from "@/lib/problem";
import { setSession } from "@/lib/session";
import { oidcStart, ProviderMark, useAuthMethods, useNext, withCaptcha } from "./shared";

export function LoginPage() {
  const { t } = useBaseT();
  const navigate = useNavigate();
  const next = useNext();
  const methods = useAuthMethods();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (methods?.setupRequired) return <Navigate to="/setup" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!username || !password) return;
    setPending(true);
    setError(null);
    const r = await withCaptcha((captcha) => attempt(api.POST("/auth/login", { body: { username, password, ...(captcha ? { captcha } : {}) } })));
    setPending(false);
    if (r.ok) {
      setSession(r.data);
      navigate(next, { replace: true });
      return;
    }
    setError(r.failure.code);
  };

  const canRegister = methods?.register.some((m) => m !== "OIDC");
  return (
    <AuthFrame
      logo
      title={t("auth.loginTitle", { name: t("appName") })}
      footer={
        canRegister && (
          <>
            {t("auth.noAccount")}
            <Link to={`/register${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`} className="ml-1 font-semibold text-foreground">
              {t("auth.register")}
            </Link>
          </>
        )
      }
    >
      {error && <FormAlert>{t(`auth.loginError.${error === "BAD_CREDENTIALS" || error === "RATE_LIMITED" || error === "NETWORK" ? error : "OTHER"}`)}</FormAlert>}
      <form onSubmit={submit} className="flex flex-col gap-[18px]">
        <Field label={t("auth.username")}>{(id) => <Input id={id} autoComplete="username" autoCapitalize="none" value={username} onChange={(e) => setUsername(e.target.value)} />}</Field>
        <Field
          label={t("auth.password")}
          aside={
            <Link to="/forgot-password" className="text-xs text-muted-foreground hover:text-foreground">
              {t("auth.forgot")}
            </Link>
          }
        >
          {(id) => <PasswordInput id={id} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
        </Field>
        <Button type="submit" variant="ink" size="lg" className="mt-1.5 h-11" pending={pending} disabled={!username || !password}>
          {t("auth.login")}
        </Button>
      </form>
      {!!methods?.oidc.length && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <i className="h-px flex-1 bg-border" />
            {t("auth.or")}
            <i className="h-px flex-1 bg-border" />
          </div>
          {methods.oidc.map((p) => (
            <a key={p.id} href={oidcStart(p.id)} className="inline-flex h-11 items-center justify-center gap-2.5 rounded-full text-sm font-semibold shadow-[inset_0_0_0_1px_var(--input)] hover:bg-muted/60">
              <ProviderMark provider={p} />
              {t("auth.loginWith", { name: p.displayName })}
            </a>
          ))}
        </div>
      )}
    </AuthFrame>
  );
}
