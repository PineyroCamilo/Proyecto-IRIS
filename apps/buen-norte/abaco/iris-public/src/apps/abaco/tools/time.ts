import { CalcError } from '../core/errors';
import { between, parseDay, parseTime, seconds, shift, split, worked } from '../core/time';
import { dayLines } from './figures';
import { cash, row, type Context, type Row, type Tool } from './types';

/** "1 year, 2 months, 3 days" in the reader's language, skipping the zeros. */
const spell = (c: Context, parts: [number, string][]): string => {
  const said = parts.filter(([n]) => n).map(([n, u]) => c.f.unit(n, u));
  return said.length ? said.join(c.l('listComma')) : c.f.unit(0, parts.at(-1)![1]);
};
const words = (label: Row['label'], text: string): Row => ({ label, text, words: true });

export const dateDifference: Tool = {
  id: 'date-difference', category: 'time', noRounding: true,
  modes: [{ id: 'between', label: 'mBetweenDates' }, { id: 'add', label: 'mAddDate' }, { id: 'subtract', label: 'mSubtractDate' }],
  fields: [
    { id: 'start', kind: 'date', label: 'startDate', value: 'today' }, { id: 'end', kind: 'date', label: 'endDate', value: 'today+100', modes: ['between'] },
    { id: 'inclusive', kind: 'check', label: 'includeEnd', modes: ['between'] },
    ...(['years', 'months', 'days'] as const).map((id) => ({ id, kind: 'number' as const, label: id, rule: 'nonneg' as const, int: true, optional: true, modes: ['add', 'subtract'], ...(id === 'days' ? { value: 30 } : {}) })),
  ],
  compute(c) {
    const a = parseDay(c.str('start'), 'start');
    const day = (x: typeof a) => c.f.day(x.y, x.m, x.d);
    if (c.mode === 'between') {
      const b = parseDay(c.str('end'), 'end'), r = between(a, b, c.on('inclusive'));
      return {
        main: words('totalDays', c.f.unit(r.days, 'day')),
        rows: [words('inWords', spell(c, [[r.years, 'year'], [r.months, 'month'], [r.rest, 'day']])), words('weeks', spell(c, [[Math.floor(r.days / 7), 'week'], [r.days % 7, 'day']])), { label: 'weekdays', text: c.f.integer(r.weekdays) }, words('startDate', day(r.reversed ? b : a)), words('endDate', day(r.reversed ? a : b))],
        ...(r.reversed ? { note: 'reversed' as const } : {}),
      };
    }
    const k = c.mode === 'add' ? 1 : -1, [y, m, d] = [c.opt('years'), c.opt('months'), c.opt('days')];
    if (y > 8000 || m > 96000 || d > 3e6) throw new CalcError('big', y > 8000 ? 'years' : m > 96000 ? 'months' : 'days');
    const r = shift(a, k * y, k * m, k * d);
    return { main: words('resultDate', day(r)), rows: [words('startDate', day(a)), words(c.mode === 'add' ? 'added' : 'subtracted', spell(c, [[y, 'year'], [m, 'month'], [d, 'day']]))] };
  },
};

const clock = ['days', 'hours', 'minutes', 'seconds'] as const;
export const durations: Tool = {
  id: 'durations', category: 'time',
  modes: [{ id: 'add', label: 'mAddTime' }, { id: 'subtract', label: 'mSubtractTime' }],
  fields: (['a', 'b'] as const).flatMap((g) => clock.map((u) => ({ id: g + u, kind: 'number' as const, label: u, rule: 'nonneg' as const, optional: true, ...({ ahours: { value: 8 }, aminutes: { value: 45 }, bhours: { value: 2 }, bminutes: { value: 30 } }[g + u] ?? {}) }))),
  compute(c) {
    const total = (g: string) => { const [d, h, m, s] = clock.map((u) => c.opt(g + u)) as [number, number, number, number]; const t = seconds(d, h, m, s); if (t > 1e12) throw new CalcError('big', `${g}days`); return t; };
    const a = total('a'), b = total('b'), t = Math.round((c.mode === 'add' ? a + b : a - b) * 1000) / 1000, p = split(t);
    const said = (x: number) => { const q = split(x); return spell(c, [[q.d, 'day'], [q.h, 'hour'], [q.m, 'minute'], [q.s, 'second']]); };
    return {
      main: words('result', `${p.negative ? '− ' : ''}${said(t)}`),
      rows: [row(c, 'inDays', t / 86400), row(c, 'inHours', t / 3600), row(c, 'inMinutes', t / 60), row(c, 'inSeconds', t)],
      steps: [`«${c.f.n(a)}» " s" ${c.mode === 'add' ? '+' : '-'} «${c.f.n(b)}» " s" = «${c.f.n(t)}» " s"`],
    };
  },
};

export const workHours: Tool = {
  id: 'work-hours', category: 'time', noRounding: true,
  fields: [{ id: 'shifts', kind: 'shifts', label: 'shifts' }, { id: 'pay', kind: 'number', label: 'hourlyPay', rule: 'nonneg', optional: true }],
  compute(c) {
    const list = JSON.parse(c.str('shifts')) as { i: number; start: string; end: string; pause: string }[];
    const rows = list.filter((r) => r.start || r.end);
    if (!rows.length) throw new CalcError('required', `start${list[0]?.i ?? 0}`);
    const done = rows.map((r) => {
      const start = parseTime(r.start, `start${r.i}`), end = parseTime(r.end, `end${r.i}`), pause = c.opt(`pause${r.i}`);
      if (!Number.isInteger(pause)) throw new CalcError('minutes', `pause${r.i}`);
      return { start, end, pause, minutes: worked({ start, end, pause }, String(r.i)) };
    });
    const total = done.reduce((s, r) => s + r.minutes, 0), pauses = done.reduce((s, r) => s + r.pause, 0), hm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`, pay = c.opt('pay');
    return {
      main: words('workedTime', spell(c, [[Math.floor(total / 60), 'hour'], [total % 60, 'minute']])),
      rows: [row(c, 'inHours', total / 60), { label: 'shifts', text: c.f.integer(done.length) }, words('averageShift', spell(c, [[Math.floor(Math.round(total / done.length) / 60), 'hour'], [Math.round(total / done.length) % 60, 'minute']])), ...(pauses ? [words('breaks', spell(c, [[Math.floor(pauses / 60), 'hour'], [pauses % 60, 'minute']]))] : []), ...(pay ? [cash(c, 'totalPay', (total / 60) * pay)] : [])],
      steps: [`${done.map((r) => `«${hm(r.minutes)}»`).join(' + ')} = «${hm(total)}»`, ...(pay ? [`frac{${total}}{60} * ${c.f.q(pay)} = «${c.f.money((total / 60) * pay)}»`] : [])],
      figure: dayLines(done, c.l('shifts')),
    };
  },
};
