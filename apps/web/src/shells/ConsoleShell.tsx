import { Menu, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Navigate, NavLink, Outlet, useLocation } from "react-router";
import { Avatar } from "@/components/Avatar";
import { api } from "@/lib/api";
import { CONSOLE_PERMISSION, can, type Me, useSession } from "@/lib/session";
import { ok, useLoad } from "@/lib/useLoad";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { AccountMenu } from "./AccountMenu";
import { DESKTOP } from "./ApplicantShell";
import { allowed, CONSOLE_MAIN, CONSOLE_MANAGE, CONSOLE_PHONE_BAR, CONSOLE_SYSTEM, type NavItem } from "./nav";
import { CountBadge, SideBar, SideGroup, SideLink } from "./SideBar";

/** Counts shown next to links: open to-dos and orders waiting for review. */
export interface ConsoleCounts {
  todo: number;
  review: number;
}

const COUNTS_REFRESH_MS = 15_000;
const SETTINGS = "settings:manage";
/* Where the deployment guide explains setting up HTTPS. */
const DEPLOY_GUIDE = "https://github.com/PlateRelay/PlateRelay#readme";

function useCounts(me: Me): ConsoleCounts {
  const todo = useLoad(() => ok(api.GET("/todo")), [me.user.id], COUNTS_REFRESH_MS);
  const overview = useLoad(() => ok(api.GET("/overview")), [me.user.id], COUNTS_REFRESH_MS);
  return { todo: todo.data?.length ?? 0, review: overview.data?.queue.pendingReview ?? 0 };
}

/** Operators and administrators only; anyone else is sent to sign in, or back to the overview. */
export function ConsoleShell() {
  const me = useSession();
  const desktop = useMedia(DESKTOP);
  const { pathname } = useLocation();
  if (me === undefined) return null;
  if (!me) return <Navigate to={`/login?next=${encodeURIComponent(pathname)}`} replace />;
  if (!can(me, CONSOLE_PERMISSION)) return <Navigate to="/" replace />;
  return desktop ? <Desktop me={me} /> : <Phone me={me} />;
}

function badgeFor(item: NavItem, counts: ConsoleCounts) {
  if (item.to === "/console/todo") return <CountBadge count={counts.todo} tone="alert" />;
  if (item.to === "/console/review") return <CountBadge count={counts.review} tone="ink" />;
  return null;
}

function Desktop({ me }: { me: Me }) {
  const { t } = useTranslation();
  const counts = useCounts(me);
  const show = (items: NavItem[]) => items.filter((i) => allowed(i, me.permissions));
  const manage = show(CONSOLE_MANAGE);
  const system = show(CONSOLE_SYSTEM);
  return (
    <div className="flex min-h-dvh">
      <div className="min-w-0 flex-1 px-10 pt-7 pb-10">
        <div className="mx-auto flex max-w-[1040px] flex-col gap-6">
          <HttpsWarning me={me} />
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

function Phone({ me }: { me: Me }) {
  const { t } = useTranslation();
  const counts = useCounts(me);
  const bar = CONSOLE_MAIN.filter((i) => CONSOLE_PHONE_BAR.includes(i.to) && allowed(i, me.permissions));
  return (
    <div className="flex h-dvh flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pt-4 pb-4">
        <HttpsWarning me={me} />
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

/** Administrators are told when the panel is reached without HTTPS: passwords and sessions travel in plain text. */
function HttpsWarning({ me }: { me: Me }) {
  const { t } = useTranslation();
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