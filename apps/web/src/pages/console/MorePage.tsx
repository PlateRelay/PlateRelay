import { ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useOutletContext } from "react-router";
import { Avatar } from "@/components/Avatar";
import { ConsolePage } from "@/components/ConsolePage";
import { PageHeader } from "@/components/PageHeader";
import { useSession } from "@/lib/session";
import { useMedia } from "@/lib/useMedia";
import { AccountMenu } from "@/shells/AccountMenu";
import { DESKTOP } from "@/shells/ApplicantShell";
import type { ConsoleCounts } from "@/shells/ConsoleShell";
import { allowed, CONSOLE_MAIN, CONSOLE_MANAGE, CONSOLE_PHONE_BAR, CONSOLE_SYSTEM, type NavItem } from "@/shells/nav";
import { CountBadge } from "@/shells/SideBar";

/** The console's phone page for everything that does not fit in the bottom bar. Desktops have it all in the side bar. */
export function MorePage() {
  const { t } = useTranslation();
  const me = useSession();
  const desktop = useMedia(DESKTOP);
  const counts = useOutletContext<ConsoleCounts>();
  if (desktop) return <Navigate to="/console" replace />;
  if (!me) return null;
  const show = (items: NavItem[]) => items.filter((i) => allowed(i, me.permissions));
  const main = show(CONSOLE_MAIN).filter((i) => !CONSOLE_PHONE_BAR.includes(i.to));
  const groups: { title?: string; items: NavItem[] }[] = [
    { items: main },
    { title: t("nav.manage"), items: show(CONSOLE_MANAGE) },
    { title: t("nav.system"), items: show(CONSOLE_SYSTEM) },
  ];
  return (
    <ConsolePage className="gap-3.5">
      <PageHeader title={t("nav.more")} compact />
      <AccountMenu me={me} side="console">
        <button type="button" className="flex items-center gap-3 rounded-2xl bg-card py-3.5 pr-3 pl-4 text-left shadow-[inset_0_0_0_1px_var(--border)]">
          <Avatar name={me.user.displayName} src={me.user.avatarUrl} className="size-10 text-sm" />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-sm/[22px] font-semibold">{me.user.displayName}</span>
            <span className="truncate text-[13px]/[18px] text-muted-foreground">
              {t("account.roleAndUsername", { role: t(`roles.${me.user.role}`), username: me.user.username })}
            </span>
          </span>
          <ChevronRight className="size-5 text-muted-foreground" />
        </button>
      </AccountMenu>
      {groups
        .filter((g) => g.items.length > 0)
        .map((g, i) => (
          <section key={i} className="contents">
            {g.title && <h2 className="mt-1 mb-[-4px] ml-1 text-[13px]/[18px] font-semibold text-muted-foreground">{g.title}</h2>}
            <ul className="m-0 list-none overflow-hidden rounded-2xl bg-card p-0 shadow-[inset_0_0_0_1px_var(--border)]">
              {g.items.map((item, j) => {
                const Icon = item.icon;
                return (
                  <li key={item.to} className={j > 0 ? "shadow-[0_-1px_0_var(--border)]" : undefined}>
                    <Link to={item.to} className="flex min-h-[52px] items-center gap-3 pr-3 pl-4">
                      <Icon className="size-5 flex-none text-foreground-2" strokeWidth={2} />
                      <span className="flex-1 text-sm font-medium">{t(`nav.${item.label}`)}</span>
                      {item.to === "/console/review" && <CountBadge count={counts.review} className="ml-0" />}
                      <ChevronRight className="size-5 text-muted-foreground" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
    </ConsolePage>
  );
}
