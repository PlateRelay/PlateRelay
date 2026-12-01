import { Moon, Sun, SunMoon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { nextTheme, setTheme, useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const ICON = { system: SunMoon, light: Sun, dark: Moon } as const;

/** Cycles system → light → dark. The icon shows the current choice. Sits next to the notification button and matches its size. */
export function ThemeToggle({ size = 40, className }: { size?: 40 | 44; className?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const Icon = ICON[theme];
  const label = t(`theme.${theme}`);
  return (
    <button
      type="button"
      onClick={() => setTheme(nextTheme(theme))}
      aria-label={label}
      title={label}
      className={cn("grid flex-none place-items-center rounded-full bg-card text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring", size === 44 ? "size-11" : "size-10", className)}
    >
      <Icon className="size-5" strokeWidth={2} aria-hidden />
    </button>
  );
}
