import { useTranslation } from "react-i18next";
import { useLocation } from "react-router";
import { PageHeader } from "@/components/PageHeader";
import type { Messages } from "@/i18n/zh-CN";

/** Stands in for a page that has not been built from the design yet. */
export function NotBuilt({ title, compact }: { title?: keyof Messages["nav"]; compact?: boolean }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  return (
    <div className="flex flex-col gap-6">
      {title && <PageHeader title={t(`nav.${title}`)} compact={compact} buttonSize={pathname.startsWith("/console") ? 40 : 44} />}
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-1 text-center">
        <p className="text-base font-semibold">{t("notBuilt")}</p>
        <p className="font-mono text-sm text-muted-foreground">{pathname}</p>
      </div>
    </div>
  );
}
