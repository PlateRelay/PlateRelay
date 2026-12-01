import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { NavLink } from "react-router";
import { PrinterGlyph } from "@/components/icons/PrinterGlyph";
import { cn } from "@/lib/utils";
import type { NavItem } from "./nav";

/** The desktop side bar shared by both sides: brand, links, and whatever goes at the foot (the account card). */
export function SideBar({ label, tag, dense = false, children, footer }: { label: string; tag?: string; dense?: boolean; children: ReactNode; footer?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <nav aria-label={label} className={cn("sticky top-0 order-first flex h-dvh w-[232px] flex-none flex-col overflow-y-auto bg-card px-3 shadow-[1px_0_0_var(--border)]", dense ? "gap-0.5 pt-6 pb-4" : "gap-1 py-6")}>
      <div className={cn("flex h-10 items-center gap-2.5 px-2", dense ? "mb-4" : "mb-5")}>
        <span aria-hidden className="grid size-9 place-items-center rounded-[10px] bg-primary text-primary-foreground">
          <PrinterGlyph className="size-5" />
        </span>
        <span className="text-base font-bold tracking-[-0.2px]">{t("appName")}</span>
        {tag && <span className="ml-auto h-[22px] rounded-full bg-muted px-2 text-xs/[22px] font-semibold text-muted-foreground">{tag}</span>}
      </div>
      {children}
      {footer && <div className="mt-auto">{footer}</div>}
    </nav>
  );
}

export function SideLink({ item, badge, dense = false }: { item: NavItem; badge?: ReactNode; dense?: boolean }) {
  const { t } = useTranslation();
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        cn("flex items-center gap-3 rounded-[10px] px-3 text-sm", dense ? "h-[38px]" : "h-10", isActive ? "bg-muted font-semibold text-foreground" : "font-medium text-foreground-2 hover:bg-muted/60")
      }
    >
      <Icon className="size-5 flex-none" strokeWidth={2} />
      {t(`nav.${item.label}`)}
      {badge}
    </NavLink>
  );
}

export function SideGroup({ children }: { children: ReactNode }) {
  return <span className="px-3 pt-3.5 pb-1.5 text-xs/4 font-semibold text-muted-foreground">{children}</span>;
}

/** A count next to a link: red for things waiting on someone, dark for a queue to work through. */
export function CountBadge({ count, tone, className }: { count: number; tone: "alert" | "ink"; className?: string }) {
  if (!count) return null;
  return (
    <span
      className={cn(
        "ml-auto h-5 min-w-5 rounded-full px-1.5 text-center text-xs/5 font-semibold tabular-nums",
        tone === "alert" ? "bg-status-alert-dot text-white" : "bg-primary text-primary-foreground",
        className,
      )}
    >
      {count}
    </span>
  );
}
