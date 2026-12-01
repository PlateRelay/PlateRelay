import { useTranslation } from "react-i18next";
import { useLocation } from "react-router";

/** Stands in for a page that has not been built from the design yet. */
export function NotBuilt() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-1 text-center">
      <p className="text-base font-semibold">{t("notBuilt")}</p>
      <p className="font-mono text-sm text-muted-foreground">{pathname}</p>
    </div>
  );
}
