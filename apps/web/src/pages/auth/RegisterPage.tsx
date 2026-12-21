import { type FormEvent, useState } from "react";
import { type BaseMessages, useBaseT } from "@/i18n/base";
import { Link, Navigate, useNavigate } from "react-router";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { PasswordStrength } from "@/components/auth/PasswordStrength";
import { Button } from "@/components/ui/button";
import { Field, FormAlert, Input, PasswordInput } from "@/components/ui/field";
import { api, idempotencyKey } from "@/lib/api";
import { attempt } from "@/lib/problem";
import { setSession } from "@/lib/session";
import { useAuthMethods, useNext, withCaptcha } from "./shared";

const MIN_PASSWORD = 8;

/** Username, nickname and password; an invitation code only where the site requires one. */
export function RegisterPage() {
  const { t } = useBaseT();
  const navigate = useNavigate();
  const next = useNext();
  const methods = useAuthMethods();
  const [form, setForm] = useState({ username: "", displayName: "", password: "", inviteCode: "" });
  const [pending, setPending] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<keyof BaseMessages["auth"]["registerError"] | null>(null);

  if (methods === undefined) return null;
  if (methods?.setupRequired) return <Navigate to="/setup" replace />;
  /* Open registration needs no code; otherwise an invitation is the only way in from this page. */
  const method: "OPEN" | "INVITE" | null = methods?.register.includes("OPEN") ? "OPEN" : methods?.register.includes("INVITE") ? "INVITE" : null;
  if (!method) return <Navigate to={`/login${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`} replace />;

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setFields((f) => ({ ...f, [`/${k}`]: "" }));
  };
  const ready = form.username.trim() && form.displayName.trim() && form.password.length >= MIN_PASSWORD && (method === "OPEN" || form.inviteCode.trim());

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready || !method) return;
    setPending(true);
    setError(null);
    const body = {
      method,
      username: form.username.trim(),
      displayName: form.displayName.trim(),
      password: form.password,
      ...(method === "INVITE" ? { inviteCode: form.inviteCode.trim() } : {}),
    };
    /* Each send is a new request: a refused one is kept by the panel under its key. */
    const r = await withCaptcha((captcha) =>
      attempt(api.POST("/auth/register", { params: { header: { "Idempotency-Key": idempotencyKey() } }, body: { ...body, ...(captcha ? { captcha } : {}) } })),
    );
    setPending(false);
    if (r.ok) {
      setSession(r.data);
      navigate(next, { replace: true });
      return;
    }
    const f = r.failure;
    if (f.code === "USERNAME_TAKEN") setFields({ "/username": "USERNAME_TAKEN" });
    else if (Object.keys(f.fields).length) setFields(f.fields);
    else setError(f.code === "RULE_VIOLATION" && method === "INVITE" ? "INVITE_INVALID" : f.code === "NETWORK" || f.code === "RATE_LIMITED" ? f.code : "OTHER");
  };

  const fieldError = (path: string) => (fields[path] ? t(`auth.fieldError.${fields[path] === "USERNAME_TAKEN" ? "USERNAME_TAKEN" : path === "/inviteCode" ? "INVITE_INVALID" : "INVALID"}`) : undefined);
  return (
    <AuthFrame
      title={t("auth.registerTitle")}
      onBack={() => navigate(-1)}
      footer={
        <>
          {t("auth.haveAccount")}
          <Link to={`/login${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`} className="ml-1 font-semibold text-foreground">
            {t("auth.login")}
          </Link>
        </>
      }
    >
      {error && <FormAlert>{t(`auth.registerError.${error}`)}</FormAlert>}
      <form onSubmit={submit} className="flex flex-col gap-[18px]">
        <Field label={t("auth.username")} error={fieldError("/username")}>
          {(id) => <Input id={id} autoComplete="username" autoCapitalize="none" value={form.username} onChange={set("username")} invalid={!!fields["/username"]} />}
        </Field>
        <Field label={t("auth.displayName")} error={fieldError("/displayName")}>
          {(id) => <Input id={id} autoComplete="nickname" value={form.displayName} onChange={set("displayName")} invalid={!!fields["/displayName"]} />}
        </Field>
        <Field label={t("auth.password")} error={fieldError("/password")}>
          {(id) => (
            <>
              <PasswordInput id={id} autoComplete="new-password" minLength={MIN_PASSWORD} value={form.password} onChange={set("password")} invalid={!!fields["/password"]} />
              <PasswordStrength password={form.password} />
            </>
          )}
        </Field>
        {method === "INVITE" && (
          <Field label={t("auth.inviteCode")} error={fieldError("/inviteCode")}>
            {(id) => <Input id={id} autoCapitalize="characters" value={form.inviteCode} onChange={set("inviteCode")} invalid={!!fields["/inviteCode"]} />}
          </Field>
        )}
        <Button type="submit" variant="ink" size="lg" className="mt-1.5 h-11" pending={pending} disabled={!ready}>
          {t("auth.register")}
        </Button>
      </form>
    </AuthFrame>
  );
}
