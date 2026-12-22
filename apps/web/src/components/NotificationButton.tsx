import { Bell } from "lucide-react";
import { Popover } from "radix-ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { NotificationPanel } from "@/pages/me/Notifications";

const DESKTOP = "(min-width: 840px)";

/** The bell: opens the notifications page on a phone and a panel under it on desktop; a red dot means something is unread. */
export function NotificationButton({ unread, size = 40 }: { unread: boolean; size?: 40 | 44 }) {
  const { t } = useTranslation();
  const desktop = useMedia(DESKTOP);
  const [open, setOpen] = useState(false);
  const className = cn("relative grid flex-none place-items-center rounded-full bg-card text-foreground focus-visible:outline-2 focus-visible:outline-ring", size === 44 ? "size-11" : "size-10");
  const label = unread ? t("nav.notificationsUnread") : t("nav.notifications");
  const icon = (
    <>
      <Bell className="size-5" strokeWidth={2} aria-hidden />
      {unread && <i className={cn("absolute size-2 rounded-full bg-status-alert-dot shadow-[0_0_0_2px_var(--card)]", size === 44 ? "top-2 right-[9px]" : "top-[7px] right-2")} />}
    </>
  );
  if (!desktop)
    return (
      <Link to="/notifications" aria-label={label} className={className}>
        {icon}
      </Link>
    );
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger aria-label={label} className={className}>
        {icon}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={8} className="z-50 w-[400px] rounded-2xl bg-card shadow-[0_0_0_1px_var(--border),0_16px_40px_rgba(0,0,0,.18)] outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0">
          <NotificationPanel onClose={() => setOpen(false)} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
