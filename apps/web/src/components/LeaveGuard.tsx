import { useEffect, useRef, useState } from "react";
import { useBlocker } from "react-router";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useAdminT } from "@/i18n/admin";
import { useMedia } from "@/lib/useMedia";
import { DESKTOP } from "@/shells/ApplicantShell";

/* What the mounted guard answers with; null while nothing on the page would be lost. */
let ask: (() => Promise<boolean>) | null = null;

/** For steps that leave without a page change, such as signing out: resolves to false when the person stays. */
export const mayLeave = (): Promise<boolean> => ask?.() ?? Promise.resolve(true);

/**
 * While `when` is true, asks before going to another page of the panel, and has the browser ask before
 * the tab closes, reloads or goes to another site (its own dialog, whose text a page cannot set).
 */
export function LeaveGuard({ when }: { when: boolean }) {
  const { t } = useAdminT();
  const desktop = useMedia(DESKTOP);
  /* Filters and the like live in the address too: only another page loses the edits. */
  const blocker = useBlocker(({ currentLocation, nextLocation }) => when && currentLocation.pathname !== nextLocation.pathname);
  const answer = useRef<((leave: boolean) => void) | null>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (!when) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      /* Older browsers only ask when this is set. */
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    const mine = () =>
      new Promise<boolean>((resolve) => {
        answer.current?.(false);
        answer.current = resolve;
        setAsking(true);
      });
    ask = mine;
    return () => {
      window.removeEventListener("beforeunload", warn);
      if (ask === mine) ask = null;
    };
  }, [when]);

  const decide = (leave: boolean) => {
    if (blocker.state === "blocked") {
      if (leave) blocker.proceed();
      else blocker.reset();
    }
    answer.current?.(leave);
    answer.current = null;
    setAsking(false);
  };

  /* Saved while the question was open: nothing is lost any more, so go on. */
  useEffect(() => {
    if (!when) decide(true);
  }, [when]);

  return (
    <Dialog
      open={asking || blocker.state === "blocked"}
      onOpenChange={(open) => !open && decide(false)}
      role="alertdialog"
      sheet={!desktop}
      title={t("leave.title")}
      description={t("leave.body")}
      actions={
        <>
          <Button variant="soft" size="lg" onClick={() => decide(false)}>
            {t("leave.stay")}
          </Button>
          <Button variant="danger" size="lg" onClick={() => decide(true)}>
            {t("leave.go")}
          </Button>
        </>
      }
    />
  );
}
