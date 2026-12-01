import { Bell } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { cn } from "@/lib/utils";

/** Opens the notifications page; a red dot means something is unread. */
export function NotificationButton({ unread, size = 40 }: { unread: boolean; size?: 40 | 44 }) {
  const { t } = useTranslation();
  return (
    <Link
      to="/notifications"
      aria-label={unread ? t("nav.notificationsUnread") : t("nav.notifications")}
      className={cn("relative grid flex-none place-items-center rounded-full bg-card text-foreground focus-visible:outline-2 focus-visible:outline-ring", size === 44 ? "size-11" : "size-10")}
    >
      <Bell className="size-5" strokeWidth={2} aria-hidden />
      {unread && <i className={cn("absolute size-2 rounded-full bg-status-alert-dot shadow-[0_0_0_2px_var(--card)]", size === 44 ? "top-2 right-[9px]" : "top-[7px] right-2")} />}
    </Link>
  );
}
