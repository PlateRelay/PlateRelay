import { Moon, Sun, SunMoon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { nextTheme, setTheme, useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const ICON = { system: SunMoon, light: Sun, dark: Moon } as const;

/** Cycles system → light → dark. The icon shows the current choice. */
export function ThemeToggle({ className }: { className?: string }) {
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
      className={cn("inline-flex size-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring", className)}
    >
      <Icon className="size-5" strokeWidth={2} aria-hidden />
    </button>
  );
}
