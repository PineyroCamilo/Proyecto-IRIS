// The pace of the game, measured with a patient player. The limits here are
// the design: if a change of numbers breaks them, the change is wrong.
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildingIds, makerIds } from '../../../src/apps/industrial-empire/core/data';
import { offlineHours } from '../../../src/apps/industrial-empire/core/economy';
import { short } from '../../../src/apps/industrial-empire/core/num';
import { run } from '../../../src/apps/industrial-empire/core/sim';
import { newState, type State } from '../../../src/apps/industrial-empire/core/state';
import { broken, play, type Mark, type Style } from './bot';

const T = 1.7e12;
const standing = (s: State) => buildingIds.filter((id) => s.plants[id].level > 0).length;
const at = (m: Mark[], w: string) => m.find((x) => x.what === w)?.t ?? Infinity;

describe('first five minutes', () => {
  const styles: Record<string, Style> = { slow: { taps: 1, think: 6, founds: false }, usual: { taps: 2, think: 3, founds: false }, fast: { taps: 4, think: 1, founds: false } };
  it.each(Object.entries(styles))('a %s player always has something new', (_, style) => {
    const marks: Mark[] = []; const s = play(newState(T, 7), 300, style, marks);
    expect(at(marks, 'first hire')).toBeLessThan(45); expect(at(marks, 'dock')).toBeLessThan(150); expect(at(marks, 'first belt')).toBeLessThan(240);
    expect(standing(s)).toBeGreaterThanOrEqual(5); expect(standing(s)).toBeLessThanOrEqual(11);
    const times = marks.map((m) => m.t); for (let i = 1; i < times.length; i++) expect(times[i]! - times[i - 1]!).toBeLessThan(110);
  });
  it('tapping brings things forward, and stops mattering', () => {
    const after = (sec: number, taps: number) => play(newState(T, 7), sec, { taps, think: 3, founds: false });
    expect(after(300, 4.5).earned).toBeGreaterThan(after(300, 1).earned); expect(standing(after(300, 4.5)) - standing(after(300, 1))).toBeLessThanOrEqual(2);
    expect(after(3600, 4.5).earned / after(3600, 1).earned).toBeLessThan(5);
  });
});

it('an hour, a day and a week', () => {
  const marks: Mark[] = []; let s = newState(T, 7), t = 0; const rows: string[] = [];
  const sit = (sec: number, think: number) => { s = play(s, sec, { taps: 1.5, think, founds: true }, marks, t); t += sec; };
  const leave = (h: number) => { run(s, Math.min(h, offlineHours(s)) * 3600, 15); t += h * 3600; };
  const note = (w: string) => rows.push(`| ${w} | ${standing(s)} | ${s.tech.length} | ${short(s.total)} | ${s.stats.orders} | ${s.parks} | ${makerIds.filter((m) => s.plants[m].level).at(-1)} |`);
  sit(300, 2); note('5 min');
  sit(3300, 2); note('1 h');
  expect(standing(s)).toBeGreaterThanOrEqual(13); expect(standing(s)).toBeLessThan(17); expect(s.parks).toBe(0); expect(at(marks, 'can found 1')).toBe(Infinity);
  // Days with short visits: five or six of fifteen minutes.
  for (let d = 1; d <= 7; d++) { for (let i = 0; i < (d === 1 ? 5 : 6); i++) { leave(d > 1 && i === 0 ? 9 : 2.5); sit(900, 5); } note(`Day ${d}`); if (d === 1) { expect(at(marks, 'electronics')).toBeLessThan(13 * 3600); expect(at(marks, 'motorworks')).toBeLessThan(20 * 3600); expect(s.parks).toBeLessThanOrEqual(1); } }
  expect(s.parks).toBeGreaterThanOrEqual(3); expect(s.parks).toBeLessThanOrEqual(10);
  // The last workshop is a goal for the middle of the week, not for the first day.
  expect(at(marks, 'robotics')).toBeGreaterThan(30 * 3600); expect(at(marks, 'robotics')).toBeLessThan(7 * 24 * 3600);
  // No silence longer than a day between one novelty and the next.
  const m = marks.map((x) => x.t); for (let i = 1; i < m.length; i++) expect((m[i]! - m[i - 1]!) / 3600).toBeLessThan(26);
  if (process.env.IE_REPORT) { const f = (x: number) => (x < 3600 ? `${(x / 60).toFixed(1)} min` : `${(x / 3600).toFixed(1)} h`); writeFileSync(process.env.IE_REPORT, `${rows.join('\n')}\n\n${marks.map((x) => `${f(x.t)} ${x.what}`).join('\n')}\n`); }
}, 60_000);

it('a game left alone for a year of play stays healthy', () => {
  let s = play(newState(T, 11), 5400, { taps: 1, think: 5, founds: false });
  for (let i = 0; i < 365; i++) run(s, 86400, 120);
  expect(broken(s)).toEqual([]); expect(s.money).toBeGreaterThan(0); s = play(s, 60, { taps: 1, think: 5, founds: false }); expect(s.orders.length).toBeLessThanOrEqual(3);
}, 60_000);
