import { useEffect, useState } from "react";
import { useBaseT } from "@/i18n/base";
import { cn } from "@/lib/utils";

/* zxcvbn is large; it loads the first time someone types a new password. */
let scorer: Promise<(password: string) => number> | null = null;
function loadScorer() {
  scorer ??= Promise.all([import("@zxcvbn-ts/core"), import("@zxcvbn-ts/language-common")]).then(([core, common]) => {
    const factory = new core.ZxcvbnFactory({ graphs: common.adjacencyGraphs, dictionary: common.dictionary });
    return (password: string) => factory.check(password).score;
  });
  return scorer;
}

const LEVELS = [
  { key: "weak", bars: 1, tone: "bg-status-alert-dot", text: "text-status-alert" },
  { key: "fair", bars: 2, tone: "bg-status-wait-dot", text: "text-status-wait" },
  { key: "strong", bars: 3, tone: "bg-status-ok-dot", text: "text-status-ok" },
  { key: "veryStrong", bars: 4, tone: "bg-status-ok-dot", text: "text-status-ok" },
] as const;

/** Four thin bars under a new password and a word on the right. Advice only: only the minimum length stops a submit. */
export function PasswordStrength({ password }: { password: string }) {
  const { t } = useBaseT();
  const [score, setScore] = useState<number | null>(null);
  useEffect(() => {
    if (!password) return setScore(null);
    let live = true;
    void loadScorer().then((score) => live && setScore(score(password)));
    return () => {
      live = false;
    };
  }, [password]);
  /* zxcvbn scores 0–4; the two weakest share one level. */
  const level = score === null ? null : LEVELS[Math.max(0, score - 1)]!;
  return (
    <span className="flex items-center gap-3" aria-live="polite">
      <span className="grid flex-1 grid-cols-4 gap-1">
        {[1, 2, 3, 4].map((i) => (
          <i key={i} className={cn("h-1 rounded-full", level && i <= level.bars ? level.tone : "bg-track")} />
        ))}
      </span>
      <span className={cn("w-8 text-right text-xs font-semibold", level?.text)}>{level ? t(`auth.strength.${level.key}`) : ""}</span>
    </span>
  );
}
