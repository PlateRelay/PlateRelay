import { ClipboardCheck, Cylinder, FileText, LayoutGrid, ListTodo, type LucideIcon, Megaphone, Package, ScanLine, ScrollText, Server, Settings, Upload, User, Users } from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { PrinterGlyph } from "@/components/icons/PrinterGlyph";
import type { Messages } from "@/i18n/zh-CN";

export type NavIcon = LucideIcon | ComponentType<SVGProps<SVGSVGElement>>;

export interface NavItem {
  to: string;
  label: keyof Messages["nav"];
  icon: NavIcon;
  /** Shown only to people who can open the page behind it. */
  permission?: string | string[];
  /** Exact match only (the overview at the root of each side). */
  end?: boolean;
}

/* Applicant pages. 我的 sits in the phone's bottom bar; on a desktop it is the account card at the foot of the side bar. */
export const APPLICANT_NAV: NavItem[] = [
  { to: "/", label: "overview", icon: LayoutGrid, end: true },
  { to: "/submit", label: "submit", icon: Upload },
  { to: "/orders", label: "orders", icon: Package },
];
export const APPLICANT_ME: NavItem = { to: "/me", label: "me", icon: User };

/* Console, in the side bar's three groups. */
export const CONSOLE_MAIN: NavItem[] = [
  { to: "/console", label: "overview", icon: LayoutGrid, end: true },
  { to: "/console/todo", label: "todo", icon: ListTodo, permission: "printer:operate" },
  { to: "/console/review", label: "review", icon: ClipboardCheck, permission: "order:review" },
  { to: "/console/orders", label: "consoleOrders", icon: Package, permission: "order:view:any" },
  { to: "/console/printers", label: "printers", icon: PrinterGlyph, permission: "printer:operate" },
  { to: "/console/pickup", label: "pickup", icon: ScanLine, permission: "order:redeem" },
];
export const CONSOLE_MANAGE: NavItem[] = [
  { to: "/console/catalog", label: "catalog", icon: Cylinder, permission: "filament:catalog" },
  { to: "/console/form", label: "form", icon: FileText, permission: "form:configure" },
  { to: "/console/announcements", label: "announcements", icon: Megaphone, permission: "announcement:manage" },
  { to: "/console/users", label: "users", icon: Users, permission: "user:manage" },
];
export const CONSOLE_SYSTEM: NavItem[] = [
  { to: "/console/daemons", label: "daemons", icon: Server, permission: "daemon:manage" },
  { to: "/console/audit", label: "audit", icon: ScrollText, permission: "audit:view" },
  { to: "/console/settings", label: "settings", icon: Settings, permission: ["settings:manage", "resource:configure"] },
];

/* The console's phone bar keeps the daily work; everything else is on the 更多 page. */
export const CONSOLE_PHONE_BAR = ["/console", "/console/todo", "/console/orders", "/console/pickup"];

export function allowed(item: NavItem, permissions: readonly string[]): boolean {
  if (!item.permission) return true;
  const need = Array.isArray(item.permission) ? item.permission : [item.permission];
  return need.some((p) => permissions.includes(p));
}
