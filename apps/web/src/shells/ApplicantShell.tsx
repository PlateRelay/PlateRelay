import { ChevronRight, LogIn } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { Avatar } from "@/components/Avatar";
import { Toaster } from "@/components/ui/toaster";
import { type Me, useSession } from "@/lib/session";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { AccountMenu } from "./AccountMenu";
import { APPLICANT_ME, APPLICANT_NAV, type NavItem } from "./nav";
import { SideBar, SideLink } from "./SideBar";

export const DESKTOP = "(min-width: 840px)";

/** Applicant pages: a bottom bar on phones, a side bar on desktops. Guests see the same navigation and are sent to sign in from pages that need it. */
export function ApplicantShell({ children }: { children?: ReactNode }) {
  const desktop = useMedia(DESKTOP);
  const me = useSession();
  const page = children ?? <Outlet />;
  return desktop ? <Desktop me={me} page={page} /> : <Phone page={page} />;
}

function Desktop({ me, page }: { me: Me | null | undefined; page: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-dvh">
      <div className="min-w-0 flex-1 px-10 pt-7 pb-10">
        <div className="mx-auto max-w-[1040px]">
          {page}
          <Toaster />
        </div>
      </div>
      <SideBar label={t("nav.applicantNav")} footer={me === undefined ? null : me ? <AccountCard me={me} /> : <SignInCard />}>
        {APPLICANT_NAV.map((item) => (
          <SideLink key={item.to} item={item} />
        ))}
      </SideBar>
    </div>
  );
}

function AccountCard({ me }: { me: Me }) {
  return (
    <AccountMenu me={me} side="applicant">
      <button type="button" className="flex w-full items-center gap-2.5 rounded-xl p-2 text-left hover:bg-muted/60">
        <Avatar name={me.user.displayName} src={me.user.avatarUrl} />
        <span className="flex min-w-0 flex-col">
          <span className="text-sm font-semibold">{me.user.displayName}</span>
          <span className="truncate text-xs text-muted-foreground">{me.user.username}</span>
        </span>
      </button>
    </AccountMenu>
  );
}

function SignInCard() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  return (
    <Link to={`/login?next=${encodeURIComponent(pathname)}`} className="flex items-center gap-2.5 rounded-xl p-2 text-foreground-2 hover:bg-muted/60">
      <span aria-hidden className="grid size-8 flex-none place-items-center rounded-full bg-muted text-muted-foreground">
        <LogIn className="size-4" />
      </span>
      <span className="flex-1 text-sm font-semibold text-foreground">{t("nav.signIn")}</span>
      <ChevronRight className="size-4 text-muted-foreground" />
    </Link>
  );
}

function Phone({ page }: { page: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="min-h-dvh">
      <div className="px-4 pt-5 pb-[120px]">
        {page}
          <Toaster />
      </div>
      <nav aria-label={t("nav.applicantNav")} className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 bg-card px-2 pt-2 pb-[26px] shadow-[0_-1px_0_var(--border)]">
        {[...APPLICANT_NAV, APPLICANT_ME].map((item) => (
          <TabLink key={item.to} item={item} />
        ))}
      </nav>
    </div>
  );
}

function TabLink({ item }: { item: NavItem }) {
  const { t } = useTranslation();
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) => cn("flex flex-col items-center gap-1 py-1.5 text-xs", isActive ? "font-semibold text-foreground" : "font-medium text-muted-foreground")}
    >
      <Icon className="size-6" strokeWidth={2} />
      {t(`nav.${item.label}`)}
    </NavLink>
  );
}
