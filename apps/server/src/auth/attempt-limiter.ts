const FREE_FAILURES = 2;
const FIRST_WAIT_MS = 1000;
const LONGEST_WAIT_MS = 15 * 60 * 1000;
/* Longer than the longest wait, so sitting one out does not bring back the free tries. */
const FORGET_MS = 60 * 60 * 1000;
const MAX_KEYS = 50_000;

/**
 * Slows down password guessing, in memory (one panel process). From the third failure in a row on,
 * each one doubles the wait before the next try, up to 15 minutes; a success clears the count.
 *
 * A try is counted before the password is checked, not after: checking takes a while, and tries
 * sent in parallel would otherwise all get in before the first failure is known.
 */
export class AttemptLimiter {
  private readonly tries = new Map<string, { n: number; nextAt: number; last: number }>();

  /** Counts a try. `waitMs` above zero: refused, and not counted. Otherwise `n` is how many tries in a row this makes. */
  take(key: string, now = Date.now()): { waitMs: number; n: number } {
    const seen = this.tries.get(key);
    const t = seen && now - seen.last < FORGET_MS ? seen : undefined;
    if (t && now < t.nextAt) return { waitMs: t.nextAt - now, n: t.n };
    const n = (t?.n ?? 0) + 1;
    const wait = n <= FREE_FAILURES ? 0 : Math.min(LONGEST_WAIT_MS, FIRST_WAIT_MS * 2 ** (n - FREE_FAILURES - 1));
    /* Set anew so the map stays ordered by last use, and the oldest go first when it is full. */
    this.tries.delete(key);
    this.tries.set(key, { n, nextAt: now + wait, last: now });
    if (this.tries.size > MAX_KEYS) this.tries.delete(this.tries.keys().next().value!);
    return { waitMs: 0, n };
  }

  clear(key: string) {
    this.tries.delete(key);
  }
}

/** Whether a try is the one that starts the waiting. */
export const startsWaiting = (n: number) => n === FREE_FAILURES + 1;

/** At most `max` calls per key and minute. */
export class MinuteLimiter {
  private windowStart = 0;
  private readonly counts = new Map<string, number>();

  constructor(private readonly max: number) {}

  /** Milliseconds to wait, or 0 when the call is allowed. */
  take(key: string, now = Date.now()): number {
    if (now - this.windowStart >= 60_000) {
      this.windowStart = now;
      this.counts.clear();
    }
    const n = (this.counts.get(key) ?? 0) + 1;
    this.counts.set(key, n);
    return n > this.max ? this.windowStart + 60_000 - now : 0;
  }
}
