import { offlineHours } from './economy';
import { run, type Report } from './sim';
import type { State } from './state';

const HOUR = 3600, DAY_MS = 864e5;
export interface Away {
  /** Seconds since the last visit, and how many of them counted. */
  gone: number;
  counted: number;
  limit: number;
  report: Report;
  /** The device clock had been moved; nothing was lost, nothing was added. */
  clock: boolean;
}

/**
 * Seconds of absence that can be trusted. Time is only paid once: after the
 * clock jumps ahead, it has to catch up with itself before paying again. A
 * clock that was wrong by more than a week is taken as a mistake and forgotten,
 * but if it later returns to where it was, only what is beyond that point counts.
 */
export function elapsed(s: State, now: number): { seconds: number; clock: boolean } {
  if (!Number.isFinite(now) || now <= 0) return { seconds: 0, clock: true };
  if (now < s.high) {
    if (s.high - now > 7 * DAY_MS) { s.peak = Math.max(s.peak, s.high); s.high = now; }
    s.seen = now;
    // A few seconds backwards are normal: clocks are adjusted over the network.
    return { seconds: 0, clock: s.high - now > 12e4 || s.high === now };
  }
  let seconds = (now - Math.max(s.seen, s.high)) / 1000;
  if (s.peak && now > s.peak - 7 * DAY_MS) {
    seconds = Math.max(0, Math.min(seconds, (now - s.peak) / 1000));
    s.seen = now; s.high = Math.max(now, s.peak); s.peak = 0;
    return { seconds, clock: seconds === 0 };
  }
  s.seen = now;
  s.high = now;
  return { seconds, clock: false };
}

export function comeBack(s: State, now: number): Away {
  const { seconds, clock } = elapsed(s, now);
  const limit = offlineHours(s) * HOUR;
  const counted = Math.min(seconds, limit);
  return { gone: seconds, counted, limit, report: run(s, counted, 15), clock };
}
