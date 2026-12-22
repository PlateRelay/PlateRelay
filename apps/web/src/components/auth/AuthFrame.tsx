import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { useBaseT } from "@/i18n/base";
import { PrinterGlyph } from "@/components/icons/PrinterGlyph";
import { DESKTOP } from "@/shells/ApplicantShell";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";

/*
 * Pages outside the app's navigation (sign in, register, reset password, first install). On a phone
 * they fill the screen with the footer link at the bottom; on a desktop they sit in a 440px card in
 * the middle of the page, the footer link inside the card.
 */
export function AuthFrame({
  title,
  subtitle,
  logo = false,
  onBack,
  top,
  footer,
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  /** The app's mark above the title (sign in). */
  logo?: boolean;
  /** Shows the back arrow at the top left. */
  onBack?: () => void;
  /** Above the title inside the card, e.g. the setup wizard's step bar. */
  top?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useBaseT();
  const desktop = useMedia(DESKTOP);
  const back = onBack && (
    <button type="button" aria-label={t("auth.back")} onClick={onBack} className="-ml-2 grid size-10 place-items-center rounded-full hover:bg-muted/60">
      <ChevronLeft className="size-6" />
    </button>
  );
  const head = (
    <div className={cn("flex flex-col", logo ? "gap-5" : "gap-2")}>
      {logo && (
        <span aria-hidden="true" className="grid size-[52px] place-items-center rounded-2xl bg-primary text-primary-foreground">
          <PrinterGlyph className="size-7" />
        </span>
      )}
      <h1 className="m-0 text-[28px]/9 font-bold tracking-[-0.5px]">{title}</h1>
      {subtitle && <p className="m-0 text-sm text-muted-foreground">{subtitle}</p>}
    </div>
  );

  if (desktop)
    return (
      <main className="grid min-h-dvh place-items-center px-6 py-16">
        <div className="flex w-[440px] flex-col gap-8 rounded-2xl bg-card p-10 shadow-[0_0_0_1px_var(--border)]">
          {top}
          {back && <div className="-mt-4 -mb-4">{back}</div>}
          {head}
          {children}
          {footer && <p className="m-0 text-center text-sm text-muted-foreground">{footer}</p>}
        </div>
      </main>
    );

  return (
    <main className="flex min-h-dvh flex-col px-6 pb-10">
      <div className={cn("flex flex-col gap-8", onBack ? "pt-5" : "pt-[88px]")}>
        {top}
        {back && <div className="-mb-2">{back}</div>}
        {head}
        {children}
      </div>
      {footer && <p className="m-0 mt-auto pt-10 text-center text-sm text-muted-foreground">{footer}</p>}
    </main>
  );
}
