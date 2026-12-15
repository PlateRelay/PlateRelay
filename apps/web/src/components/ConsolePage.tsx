import { TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { can, useSession } from "@/lib/session";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { DESKTOP } from "@/shells/ApplicantShell";

const SETTINGS = "settings:manage";
/* Where the deployment guide explains setting up HTTPS. */
const DEPLOY_GUIDE = "https://github.com/PlateRelay/PlateRelay#readme";

/**
 * The frame of a console page: margins, and on desktop either a centred column (overview, detail
 * pages) or the full width (tables). Administrators see the HTTPS warning at the top of every page.
 */
export function ConsolePage({ wide = false, className, children }: { wide?: boolean; className?: string; children: ReactNode }) {
  const desktop = useMedia(DESKTOP);
  if (!desktop) {
    return (
      <div className={cn("flex flex-col gap-4 px-4 pt-4 pb-4", className)}>
        <HttpsWarning />
        {children}
      </div>
    );
  }
  return (
    <div className={wide ? "px-8 pt-7 pb-8" : "px-10 pt-7 pb-10"}>
      <div className={cn("flex flex-col gap-6", !wide && "mx-auto max-w-[1040px]", wide && "gap-5", className)}>
        <HttpsWarning />
        {children}
      </div>
    </div>
  );
}

/** Passwords and sessions travel in plain text without HTTPS; administrators are told so they can fix the deployment. */
function HttpsWarning() {
  const { t } = useTranslation();
  const me = useSession();
  if (window.isSecureContext || !can(me, SETTINGS)) return null;
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-[12px] bg-status-wait-surface px-3.5 py-3 text-status-wait">
      <TriangleAlert className="mt-0.5 size-4 flex-none" aria-hidden />
      <span className="flex flex-col gap-0.5">
        <span className="text-sm/5 font-semibold">{t("console.https.title")}</span>
        <span className="text-[13px]/[18px]">
          {t("console.https.body")}
          <a href={DEPLOY_GUIDE} target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-[3px]">
            {t("console.https.docs")}
          </a>
        </span>
      </span>
    </div>
  );
}
