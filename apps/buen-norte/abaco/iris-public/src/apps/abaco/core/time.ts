import { CalcError } from './errors';

// Dates are plain calendar days counted in UTC: no clock, no daylight saving.
export interface Day { y: number; m: number; d: number }
const MS = 86_400_000;
const utc = (y: number, m: number, d: number) => { const t = new Date(0); t.setUTCFullYear(y, m - 1, d); return t.getTime(); };
export const serial = (x: Day) => Math.round(utc(x.y, x.m, x.d) / MS);
export const fromSerial = (n: number): Day => { const t = new Date(n * MS); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; };
export const daysIn = (y: number, m: number) => fromSerial(Math.round(utc(y, m + 1, 1) / MS) - 1).d;
export const iso = (x: Day) => `${String(x.y).padStart(4, '0')}-${String(x.m).padStart(2, '0')}-${String(x.d).padStart(2, '0')}`;

export function parseDay(text: string, field?: string): Day {
  if (!text) throw new CalcError('required', field);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  const day = m && { y: +m[1]!, m: +m[2]!, d: +m[3]! };
  // The Gregorian calendar starts in 1583; before that, results would mislead.
  if (!day || day.y < 1583 || day.m < 1 || day.m > 12 || day.d < 1 || day.d > daysIn(day.y, day.m)) throw new CalcError('date', field);
  return day;
}

/** The 31st plus one month is the last day of a shorter month. */
export function addMonths(x: Day, months: number): Day {
  const k = x.y * 12 + (x.m - 1) + months, y = Math.floor(k / 12), m = (k % 12 + 12) % 12 + 1;
  return { y, m, d: Math.min(x.d, daysIn(y, m)) };
}
export function shift(x: Day, years: number, months: number, days: number): Day {
  const r = fromSerial(serial(addMonths(x, years * 12 + months)) + days);
  if (!(r.y >= 1583 && r.y <= 9999)) throw new CalcError('date');
  return r;
}

/** Monday to Friday from `from`, up to but not including `to`. Day 0 was a Thursday. */
function weekdays(from: number, to: number): number {
  const full = Math.floor((to - from) / 7);
  let n = full * 5;
  for (let k = from + full * 7; k < to; k++) if (((k + 3) % 7 + 7) % 7 < 5) n++;
  return n;
}
export function between(a: Day, b: Day, includeEnd: boolean) {
  const reversed = serial(a) > serial(b);
  const [s, e] = reversed ? [b, a] : [a, b];
  const from = serial(s), to = serial(e) + (includeEnd ? 1 : 0), end = fromSerial(to);
  let months = (end.y - s.y) * 12 + end.m - s.m;
  if (serial(addMonths(s, months)) > to) months--;
  return { reversed, days: to - from, years: Math.floor(months / 12), months: months % 12, rest: to - serial(addMonths(s, months)), weekdays: weekdays(from, to) };
}

// ---------------------------------------------------------------- durations
export const seconds = (d: number, h: number, m: number, s: number) => d * 86400 + h * 3600 + m * 60 + s;
export function split(total: number) {
  const t = Math.abs(total);
  return { negative: total < 0, d: Math.floor(t / 86400), h: Math.floor((t % 86400) / 3600), m: Math.floor((t % 3600) / 60), s: t % 60 };
}

// ---------------------------------------------------------------- shifts
export interface Shift { start: number; end: number; pause: number }
export function parseTime(text: string, field?: string): number {
  if (!text) throw new CalcError('required', field);
  const m = /^(\d{2}):(\d{2})/.exec(text);
  if (!m || +m[1]! > 23 || +m[2]! > 59) throw new CalcError('time', field);
  return +m[1]! * 60 + +m[2]!;
}
/** Minutes worked. A shift that ends earlier than it starts ends the next day. */
export function worked({ start, end, pause }: Shift, field = ''): number {
  if (start === end) throw new CalcError('time', `end${field}`);
  const span = (end - start + 1440) % 1440;
  if (pause >= span) throw new CalcError('breakLong', `pause${field}`);
  return span - pause;
}
