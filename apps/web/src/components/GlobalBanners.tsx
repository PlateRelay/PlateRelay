import { RefreshCw, Server, Unplug, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";
import { useBaseT } from "@/i18n/base";
import { serviceDown } from "@/lib/api";
import { liveDownSince, reconnectLive } from "@/lib/live";
import { createStore } from "@/lib/store";

/** Set when a newly deployed panel no longer has the code this tab asks for. */
export const newVersion = createStore(false);

const LIVE_GRACE_MS = 5000;

function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    addEventListener("online", up);
    addEventListener("offline", down);
    return () => {
      removeEventListener("online", up);
      removeEventListener("offline", down);
    };
  }, []);
  return online;
}

/**
 * Bars across the top of the page for problems that affect the whole page, most serious first:
 * the network is gone, live updates stopped for more than 5 seconds, the panel answered 503, or a
 * newer panel was deployed. One at a time.
 */
export function GlobalBanners() {
  const { t } = useBaseT();
  const online = useOnline();
  const liveDown = liveDownSince.use();
  const down = serviceDown.use();
  const updated = newVersion.use();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (liveDown === null || now - liveDown >= LIVE_GRACE_MS) return;
    const id = setTimeout(() => setNow(Date.now()), Math.max(0, liveDown + LIVE_GRACE_MS - Date.now()) + 50);
    return () => clearTimeout(id);
  }, [liveDown, now]);

  const pill = "h-7 rounded-full px-3 text-[13px] font-semibold";
  let bar = null;
  if (!online)
    bar = (
      <div className="flex h-11 items-center justify-center gap-2.5 bg-primary px-4 text-sm font-semibold text-primary-foreground">
        <WifiOff className="size-4" aria-hidden="true" />
        {t("banner.offline")}
      </div>
    );
  else if (liveDown !== null && now - liveDown >= LIVE_GRACE_MS)
    bar = (
      <div className="flex min-h-11 flex-wrap items-center justify-center gap-2.5 bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
        <Unplug className="size-4" aria-hidden="true" />
        {t("banner.liveDown")}
        <button type="button" className={`${pill} bg-primary-foreground text-primary`} onClick={() => (reconnectLive(), location.reload())}>
          {t("banner.reload")}
        </button>
      </div>
    );
  else if (down)
    bar = (
      <div className="flex min-h-11 flex-wrap items-center justify-center gap-2.5 bg-status-alert-surface px-4 py-2 text-sm font-semibold text-status-alert shadow-[0_1px_0_var(--border)]">
        <Server className="size-4" aria-hidden="true" />
        {t("banner.serviceDown")}
        <button type="button" className={`${pill} bg-destructive text-white`} onClick={() => location.reload()}>
          {t("banner.retry")}
        </button>
      </div>
    );
  else if (updated)
    bar = (
      <div className="flex min-h-11 flex-wrap items-center justify-center gap-2.5 bg-status-busy-surface px-4 py-2 text-sm font-semibold text-status-busy shadow-[0_1px_0_var(--border)]">
        <RefreshCw className="size-4" aria-hidden="true" />
        {t("banner.newVersion")}
        <button type="button" className={`${pill} bg-status-busy text-white dark:text-neutral-900`} onClick={() => location.reload()}>
          {t("banner.refresh")}
        </button>
      </div>
    );
  return bar ? (
    <div role="status" className="sticky top-0 z-[55]">
      {bar}
    </div>
  ) : null;
}
