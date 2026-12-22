import { LayoutGrid, LogOut, MonitorCog, User } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { mayLeave } from "@/components/LeaveGuard";
import { CONSOLE_PERMISSION, can, type Me, signOut } from "@/lib/session";

/**
 * What opens from the account card. On the applicant side: 我的, the console for those who can use it,
 * and signing out. In the console: leaving it for the overview, and signing out.
 */
export function AccountMenu({ me, side, children }: { me: Me; side: "applicant" | "console"; children: ReactNode }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-[208px]">
        {side === "applicant" ? (
          <>
            <DropdownMenuItem onSelect={() => navigate("/me")}>
              <User />
              {t("nav.me")}
            </DropdownMenuItem>
            {can(me, CONSOLE_PERMISSION) && (
              <DropdownMenuItem onSelect={() => navigate("/console")}>
                <MonitorCog />
                {t("nav.console")}
              </DropdownMenuItem>
            )}
          </>
        ) : (
          <DropdownMenuItem onSelect={() => navigate("/")}>
            <LayoutGrid />
            {t("nav.leaveConsole")}
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={async () => {
            if (!(await mayLeave())) return;
            await signOut();
            navigate("/");
          }}
        >
          <LogOut />
          {t("nav.signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
