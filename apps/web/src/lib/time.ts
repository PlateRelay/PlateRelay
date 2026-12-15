import { useEffect, useState } from "react";

/** The current time, refreshed every `everyMs` so "idle 26 minutes" and finish times keep moving. */
export function useNow(everyMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
  return now;
}

/** "1h 04m", "42m"; the same in every language, as on the printers' own screens. */
export function formatDuration(seconds: number): string {
  const minutes = Math.max(0, Math.round(seconds / 60));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
}

/** "15:42" in the viewer's time zone. */
export function formatClock(at: number | string, withSeconds = false): string {
  const d = new Date(at);
  const pad = (n: number) => String(n).padStart(2, "0");
  return withSeconds ? `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` : `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "11/16 18:30": an absolute date and time, short. */
export function formatDayTime(at: string): string {
  const d = new Date(at);
  return `${d.getMonth() + 1}/${d.getDate()} ${formatClock(at)}`;
}

/**
 * When something happened, as short as the date allows: "13:52" today, "昨天 17:05", "周二 16:40" within
 * the week, otherwise "11/16 18:30". `words` supplies the wording for the current language.
 */
export function formatWhen(
  at: string,
  now: number,
  locale: string,
  words: { yesterday: (time: string) => string; weekday: (day: string, time: string) => string; date: (month: number, date: number, time: string) => string },
): string {
  const d = new Date(at);
  const time = formatClock(at);
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const days = Math.floor((startOfToday.getTime() - new Date(d).setHours(0, 0, 0, 0)) / 86_400_000);
  if (days <= 0) return time;
  if (days === 1) return words.yesterday(time);
  if (days < 7) return words.weekday(new Intl.DateTimeFormat(locale, { weekday: "short" }).format(d), time);
  return words.date(d.getMonth() + 1, d.getDate(), time);
}

/** Whole minutes from `since` to `now`, never negative. */
export function minutesSince(since: string, now: number): number {
  return Math.max(0, Math.floor((now - Date.parse(since)) / 60_000));
}
