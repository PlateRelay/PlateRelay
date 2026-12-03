import { Menu } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Navigate, NavLink, Outlet, useLocation } from "react-router";
import { Avatar } from "@/components/Avatar";
import { CONSOLE_PERMISSION, can, type Me, useSession } from "@/lib/session";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { AccountMenu } from "./AccountMenu";
import { DESKTOP } from "./ApplicantShell";
import { allowed, CONSOLE_MAIN, CONSOLE_MANAGE, CONSOLE_PHONE_BAR, CONSOLE_SYSTEM, type NavItem } from "./nav";
import { CountBadge, SideBar, SideGroup, SideLink } from "./SideBar";

/** Counts shown next to links; filled in once the to-do and review pages are wired. */
export interface ConsoleCounts {
  todo: number;
  review: number;
}

const NO_COUNTS: ConsoleCounts = { todo: 0, review: 0 };

/** Operators and administrators only; anyone else is sent to sign in, or back to the overview. */
export function ConsoleShell() {
  const me = useSession();
  const desktop = useMedia(DESKTOP);
  const { pathname } = useLocation();
  if (me === undefined) return null;
  if (!me) return <Navigate to={`/login?next=${encodeURIComponent(pathname)}`} replace />;
  if (!can(me, CONSOLE_PERMISSION)) return <Navigate to="/" replace />;
  return desktop ? <Desktop me={me} counts={NO_COUNTS} /> : <Phone me={me} counts={NO_COUNTS} />;
}

function badgeFor(item: NavItem, counts: ConsoleCounts) {
  if (item.to === "/console/todo") return <CountBadge count={counts.todo} tone="alert" />;
  if (item.to === "/console/review") return <CountBadge count={counts.review} tone="ink" />;
  return null;
}

function Desktop({ me, counts }: { me: Me; counts: ConsoleCounts }) {
  const { t } = useTranslation();
  const show = (items: NavItem[]) => items.filter((i) => allowed(i, me.permissions));
  const manage = show(CONSOLE_MANAGE);
  const system = show(CONSOLE_SYSTEM);
  return (
    <div className="flex min-h-dvh">
      <div className="min-w-0 flex-1 px-10 pt-7 pb-10">
        <div className="mx-auto max-w-[1040px]">
          <Outlet context={counts} />
        </div>
      </div>
      <SideBar
        label={t("nav.consoleNav")}
        tag={t("nav.console")}
        dense
        footer={
          <AccountMenu me={me} side="console">
            <button type="button" className="flex w-full items-center gap-2.5 rounded-xl p-2 text-left hover:bg-muted/60">
              <Avatar name={me.user.displayName} src={me.user.avatarUrl} />
              <span className="flex min-w-0 flex-col">
                <span className="text-sm/5 font-semibold">{me.user.displayName}</span>
                <span className="text-xs/4 text-muted-foreground">{t(`roles.${me.user.role}`)}</span>
              </span>
            </button>
          </AccountMenu>
        }
      >
        {show(CONSOLE_MAIN).map((item) => (
          <SideLink key={item.to} item={item} dense badge={badgeFor(item, counts)} />
        ))}
        {manage.length > 0 && <SideGroup>{t("nav.manage")}</SideGroup>}
        {manage.map((item) => (
          <SideLink key={item.to} item={item} dense />
        ))}
        {system.length > 0 && <SideGroup>{t("nav.system")}</SideGroup>}
        {system.map((item) => (
          <SideLink key={item.to} item={item} dense />
        ))}
      </SideBar>
    </div>
  );
}

function Phone({ me, counts }: { me: Me; counts: ConsoleCounts }) {
  const { t } = useTranslation();
  const bar = CONSOLE_MAIN.filter((i) => CONSOLE_PHONE_BAR.includes(i.to) && allowed(i, me.permissions));
  return (
    <div className="flex h-dvh flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-4">
        <Outlet context={counts} />
      </div>
      <nav aria-label={t("nav.consoleNav")} className="flex h-16 flex-none bg-card shadow-[0_-1px_0_var(--border)]">
        {bar.map((item) => (
          <BarLink key={item.to} to={item.to} end={item.end} label={t(`nav.${item.label}`)} icon={item.icon} badge={item.to === "/console/todo" ? counts.todo : 0} />
        ))}
        <BarLink to="/console/more" label={t("nav.more")} icon={Menu} />
      </nav>
    </div>
  );
}

function BarLink({ to, end, label, icon: Icon, badge = 0 }: { to: string; end?: boolean; label: string; icon: NavItem["icon"]; badge?: number }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) => cn("relative flex h-full flex-1 flex-col items-center justify-center gap-0.5 text-xs", isActive ? "font-semibold text-foreground" : "font-medium text-muted-foreground")}
    >
      <Icon className="size-6" strokeWidth={2} />
      {label}
      {badge > 0 && <span className="absolute top-1 left-1/2 ml-1 h-4 min-w-4 rounded-full bg-status-alert-dot px-1 text-center text-xs/4 font-semibold text-white">{badge}</span>}
    </NavLink>
  );
}
