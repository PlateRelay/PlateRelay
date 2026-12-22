import { RefreshCw } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { type BaseMessages, useBaseT } from "@/i18n/base";
import { useNavigate } from "react-router";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { CodeInput } from "@/components/auth/CodeInput";
import { PasswordStrength } from "@/components/auth/PasswordStrength";
import { Button } from "@/components/ui/button";
import { Field, FormAlert, Input, PasswordInput } from "@/components/ui/field";
import { api, idempotencyKey } from "@/lib/api";
import { attempt } from "@/lib/problem";
import { setSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { maskEmail, withCaptcha } from "./shared";

const RESEND_SECONDS = 60;
const MIN_PASSWORD = 8;

/**
 * Reset a forgotten password in three steps: the email address, the code sent to it, then the new
 * password typed twice. The code is only checked together with the new password, so a wrong code
 * comes back to the code step.
 */
export function ForgotPasswordPage() {
  const { t } = useBaseT();
  const navigate = useNavigate();
  const [step, setStep] = useState<"email" | "code" | "password">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<keyof BaseMessages["auth"]["resetError"] | null>(null);
  const [codeWrong, setCodeWrong] = useState(false);
  const [sentAt, setSentAt] = useState(0);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (step !== "code") return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [step]);
  const wait = Math.max(0, RESEND_SECONDS - Math.floor((now - sentAt) / 1000));

  const send = async () => {
    setPending(true);
    setError(null);
    const r = await withCaptcha((captcha) =>
      attempt(api.POST("/auth/otp", { params: { header: { "Idempotency-Key": idempotencyKey() } }, body: { channel: "EMAIL", target: email.trim(), purpose: "RESET_PASSWORD", ...(captcha ? { captcha } : {}) } })),
    );
    setPending(false);
    if (!r.ok) {
      setError(r.failure.code === "RATE_LIMITED" || r.failure.code === "NETWORK" || r.failure.code === "UPSTREAM_UNAVAILABLE" ? r.failure.code : "OTHER");
      return false;
    }
    setSentAt(Date.now());
    setNow(Date.now());
    return true;
  };

  const reset = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < MIN_PASSWORD || password !== confirm) return;
    setPending(true);
    setError(null);
    const r = await withCaptcha((captcha) =>
      attempt(api.POST("/auth/password-reset", { params: { header: { "Idempotency-Key": idempotencyKey() } }, body: { email: email.trim(), otp: code, password, ...(captcha ? { captcha } : {}) } })),
    );
    setPending(false);
    if (r.ok) {
      setSession(r.data);
      navigate("/", { replace: true });
    } else if (r.failure.code === "OTP_INVALID") {
      setCodeWrong(true);
      setCode("");
      setStep("code");
    } else setError(r.failure.code === "NETWORK" || r.failure.code === "RATE_LIMITED" ? r.failure.code : "OTHER");
  };

  const errorBox = error && <FormAlert>{t(`auth.resetError.${error}`)}</FormAlert>;
  const back = () => (step === "email" ? navigate(-1) : (setError(null), setStep(step === "password" ? "code" : "email")));

  if (step === "email")
    return (
      <AuthFrame title={t("auth.resetTitle")} onBack={back}>
        {errorBox}
        <form
          className="flex flex-col gap-[18px]"
          onSubmit={(e) => {
            e.preventDefault();
            if (/^\S+@\S+$/.test(email.trim())) void send().then((ok) => ok && (setCodeWrong(false), setCode(""), setStep("code")));
          }}
        >
          <Field label={t("auth.email")}>{(id) => <Input id={id} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
          <Button type="submit" variant="ink" size="lg" className="mt-1.5 h-11" pending={pending} disabled={!/^\S+@\S+$/.test(email.trim())}>
            {t("auth.next")}
          </Button>
        </form>
      </AuthFrame>
    );

  if (step === "code")
    return (
      <AuthFrame title={t("auth.codeTitle")} subtitle={t("auth.codeSentTo", { email: maskEmail(email.trim()) })} onBack={back}>
        {errorBox}
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.length === 6) setStep("password");
          }}
        >
          <CodeInput label={t("auth.code")} value={code} onChange={(v) => (setCode(v), setCodeWrong(false))} invalid={codeWrong} autoFocus />
          {codeWrong && <span className="text-[13px] text-status-alert">{t("auth.codeWrong")}</span>}
          <button
            type="button"
            disabled={wait > 0 || pending}
            onClick={() => void send()}
            className={cn("flex items-center gap-1.5 self-start text-[13px] font-medium", wait > 0 ? "text-faint" : "text-muted-foreground hover:text-foreground")}
          >
            <RefreshCw className="size-4" />
            {wait > 0 ? t("auth.resendIn", { seconds: wait }) : t("auth.resend")}
          </button>
          <Button type="submit" variant="ink" size="lg" className="mt-2 h-11" disabled={code.length !== 6}>
            {t("auth.verify")}
          </Button>
        </form>
      </AuthFrame>
    );

  const mismatch = confirm.length > 0 && confirm !== password;
  return (
    <AuthFrame title={t("auth.newPasswordTitle")} onBack={back}>
      {errorBox}
      <form onSubmit={reset} className="flex flex-col gap-[18px]">
        <Field label={t("auth.newPassword")}>
          {(id) => (
            <>
              <PasswordInput id={id} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              <PasswordStrength password={password} />
            </>
          )}
        </Field>
        <Field label={t("auth.confirmPassword")} error={mismatch ? t("auth.passwordMismatch") : undefined}>
          {(id) => <PasswordInput id={id} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} invalid={mismatch} />}
        </Field>
        <Button type="submit" variant="ink" size="lg" className="mt-1.5 h-11" pending={pending} disabled={password.length < MIN_PASSWORD || password !== confirm}>
          {t("auth.saveAndLogin")}
        </Button>
      </form>
    </AuthFrame>
  );
}
