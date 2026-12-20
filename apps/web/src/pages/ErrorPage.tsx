import { LockKeyhole, LogIn, SearchX, WifiOff } from "lucide-react";
import { useBaseT } from "@/i18n/base";
import { useLocation, useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import type { Failure } from "@/lib/problem";

export type ErrorKind = "notFound" | "denied" | "down" | "expired";

const ICONS = { notFound: SearchX, denied: LockKeyhole, down: WifiOff, expired: LogIn };

/** Kind of whole-page error a failed load means. */
export function errorKindOf(f: Pick<Failure, "status" | "code">): ErrorKind {
  if (f.status === 401) return "expired";
  if (f.status === 403) return "denied";
  if (f.status === 404) return "notFound";
  return "down";
}

/**
 * A page that cannot open, inside the app's navigation: a page that does not exist, one the person
 * may not open, a server that cannot be reached, or a sign-in that has run out. The console adds
 * the status, code and request ID for whoever reads the system log.
 */
export function ErrorPage({ kind = "notFound", failure, console: inConsole = false, onRetry }: { kind?: ErrorKind; failure?: Failure | null; console?: boolean; onRetry?: () => void }) {
  const { t } = useBaseT();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const Icon = ICONS[kind];
  const home = inConsole ? "/console" : "/";
  const action =
    kind === "down"
      ? { label: t("errorPage.retry"), run: onRetry ?? (() => location.reload()) }
      : kind === "expired"
        ? { label: t("errorPage.signInAgain"), run: () => navigate(`/login?next=${encodeURIComponent(pathname + search)}`) }
        : { label: t(inConsole ? "errorPage.backToOverview" : "errorPage.backHome"), run: () => navigate(home) };
  const diag = inConsole && failure && kind !== "expired" ? [failure.status || null, failure.code.toLowerCase(), failure.requestId && t("errorPage.requestId", { id: failure.requestId })].filter(Boolean).join(" · ") : "";
  return (
    <div className="flex min-h-[80dvh] flex-col items-center justify-center gap-2 px-6 text-center">
      <span aria-hidden="true" className="mb-4 grid size-14 place-items-center rounded-full bg-card text-muted-foreground shadow-[0_0_0_1px_var(--border)]">
        <Icon className="size-6" />
      </span>
      <h1 className="m-0 text-xl font-bold">{t(`errorPage.${kind}.title`)}</h1>
      <p className="m-0 text-sm text-muted-foreground">{t(`errorPage.${kind}.body`)}</p>
      <Button variant="ink" className="mt-5" onClick={action.run}>
        {action.label}
      </Button>
      {diag && <p className="m-0 mt-5 font-mono text-xs text-muted-foreground select-all">{diag}</p>}
    </div>
  );
}
