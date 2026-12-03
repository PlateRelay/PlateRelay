import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cn } from "@/lib/utils";

/**
 * The title row at the top of every page: a large title on the left, the theme button and any
 * page actions on the right. `compact` is the console's phone layout (smaller title, 40px row).
 */
export function PageHeader({ title, actions, compact = false, buttonSize = 40 }: { title: ReactNode; actions?: ReactNode; compact?: boolean; buttonSize?: 40 | 44 }) {
  return (
    <header className={cn("flex items-center justify-between", compact ? "h-10" : "h-11")}>
      <h1 className={cn("m-0 font-bold", compact ? "text-xl/8 tracking-[-0.4px]" : "text-[28px]/9 tracking-[-0.5px]")}>{title}</h1>
      <div className="flex items-center gap-2">
        <ThemeToggle size={buttonSize} />
        {actions}
      </div>
    </header>
  );
}
