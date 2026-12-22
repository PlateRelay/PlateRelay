import { ChevronDown, TriangleAlert } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useBaseT } from "@/i18n/base";
import { Navigate, useNavigate } from "react-router";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { PasswordStrength } from "@/components/auth/PasswordStrength";
import { Button } from "@/components/ui/button";
import { Field, FormAlert, Input, PasswordInput } from "@/components/ui/field";
import { api, idempotencyKey } from "@/lib/api";
import { attempt } from "@/lib/problem";
import { setSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { setupFinished, useAuthMethods } from "./shared";

const MIN_PASSWORD = 8;

function offsetOf(zone: string): string {
  const part = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "longOffset" }).formatToParts(new Date()).find((p) => p.type === "timeZoneName");
  const v = part?.value.replace("GMT", "") || "+00:00";
  return `UTC${v}`;
}

/* A panel reached over plain http from anything but this computer sends passwords in the clear. */
const insecure = location.protocol === "http:" && !["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);

/** First install: the site's name and time zone, then the first administrator. Only shown while the panel has no users. */
export function SetupPage() {
  const { t, lang } = useBaseT();
  const navigate = useNavigate();
  const methods = useAuthMethods();
  const [step, setStep] = useState<1 | 2>(1);
  const [site, setSite] = useState({ orgName: "", timezone: Intl.DateTimeFormat().resolvedOptions().timeZone });
  const [admin, setAdmin] = useState({ username: "", displayName: "", password: "" });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<"NETWORK" | "OTHER" | null>(null);
  const [zones] = useState(() => {
    const all = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [site.timezone];
    return (all.includes(site.timezone) ? all : [site.timezone, ...all]).map((z) => ({ z, label: `${z}（${offsetOf(z)}）` }));
  });

  if (methods && !methods.setupRequired) return <Navigate to="/login" replace />;

  const bar = (
    <div className="grid grid-cols-2 gap-1.5" aria-label={t("auth.setupStep", { step, total: 2 })}>
      <i className="h-[3px] rounded-full bg-foreground" />
      <i className={cn("h-[3px] rounded-full", step === 2 ? "bg-foreground" : "bg-track")} />
    </div>
  );

  if (step === 1)
    return (
      <AuthFrame top={bar} title={t("auth.setupTitle", { name: t("appName") })}>
        {insecure && (
          <div role="note" className="-mt-2 flex gap-2.5 rounded-xl bg-status-wait-surface px-3.5 py-3 text-[13px]/5 text-status-wait">
            <TriangleAlert className="mt-0.5 size-[18px] flex-none" aria-hidden="true" />
            <span className="flex flex-col">
              <span className="text-sm font-semibold">{t("auth.httpTitle")}</span>
              <span>
                {t("auth.httpBody")}
                <a className="font-semibold underline underline-offset-2" href={lang === "en" ? "https://platerelay.app/docs/server/" : "https://platerelay.app/zh-cn/docs/server/"} target="_blank" rel="noreferrer">
                  {t("auth.httpLink")}
                </a>
              </span>
            </span>
          </div>
        )}
        <form
          className={cn("flex flex-col gap-[18px]", insecure && "-mt-3")}
          onSubmit={(e) => {
            e.preventDefault();
            if (site.orgName.trim()) setStep(2);
          }}
        >
          <Field label={t("auth.orgName")}>{(id) => <Input id={id} value={site.orgName} onChange={(e) => setSite((s) => ({ ...s, orgName: e.target.value }))} />}</Field>
          <Field label={t("auth.timezone")}>
            {(id) => (
              <span className="relative flex">
                <select
                  id={id}
                  value={site.timezone}
                  onChange={(e) => setSite((s) => ({ ...s, timezone: e.target.value }))}
                  className="h-12 w-full appearance-none rounded-xl bg-card pr-10 pl-3.5 text-sm shadow-[inset_0_0_0_1px_var(--input)] outline-none focus:shadow-[inset_0_0_0_1.5px_var(--foreground)]"
                >
                  {zones.map(({ z, label }) => (
                    <option key={z} value={z}>
                      {label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
              </span>
            )}
          </Field>
          <Button type="submit" variant="ink" size="lg" className="mt-2.5 h-12" disabled={!site.orgName.trim()}>
            {t("auth.next")}
          </Button>
        </form>
      </AuthFrame>
    );

  const ready = admin.username.trim() && admin.displayName.trim() && admin.password.length >= MIN_PASSWORD;
  const create = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    setPending(true);
    setError(null);
    const r = await attempt(
      api.POST("/setup", {
        params: { header: { "Idempotency-Key": idempotencyKey() } },
        body: { orgName: site.orgName.trim(), timezone: site.timezone, username: admin.username.trim(), displayName: admin.displayName.trim(), password: admin.password },
      }),
    );
    setPending(false);
    if (r.ok) {
      setupFinished();
      setSession(r.data);
      navigate("/console", { replace: true });
    } else setError(r.failure.code === "NETWORK" ? "NETWORK" : "OTHER");
  };
  const set = (k: keyof typeof admin) => (e: { target: { value: string } }) => setAdmin((a) => ({ ...a, [k]: e.target.value }));
  return (
    <AuthFrame top={bar} title={t("auth.setupAdminTitle")}>
      {error && <FormAlert>{t(`auth.registerError.${error}`)}</FormAlert>}
      <form onSubmit={create} className="flex flex-col gap-[18px]">
        <Field label={t("auth.username")}>{(id) => <Input id={id} autoComplete="username" autoCapitalize="none" value={admin.username} onChange={set("username")} />}</Field>
        <Field label={t("auth.displayName")}>{(id) => <Input id={id} autoComplete="nickname" value={admin.displayName} onChange={set("displayName")} />}</Field>
        <Field label={t("auth.password")}>
          {(id) => (
            <>
              <PasswordInput id={id} autoComplete="new-password" value={admin.password} onChange={set("password")} />
              <PasswordStrength password={admin.password} />
            </>
          )}
        </Field>
        <span className="mt-2.5 grid grid-cols-2 gap-2.5">
          <Button size="lg" variant="quiet" className="h-12 bg-muted hover:bg-muted/70" onClick={() => setStep(1)}>
            {t("auth.previous")}
          </Button>
          <Button type="submit" variant="ink" size="lg" className="h-12" pending={pending} disabled={!ready}>
            {t("auth.create")}
          </Button>
        </span>
      </form>
    </AuthFrame>
  );
}
