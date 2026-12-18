// The campaign: missions after the first steps, up to the end of the story.
import { describe, expect, it } from 'vitest';
import { found } from '../../../src/apps/industrial-empire/core/actions';
import { buildingIds, goodIds, perChapter, techIds } from '../../../src/apps/industrial-empire/core/data';
import { globalBoost, offlineHours } from '../../../src/apps/industrial-empire/core/economy';
import { award } from '../../../src/apps/industrial-empire/core/feats';
import { checksum, parse, serialize } from '../../../src/apps/industrial-empire/core/save';
import { reserveOf, run, step } from '../../../src/apps/industrial-empire/core/sim';
import { newState, type State } from '../../../src/apps/industrial-empire/core/state';
import { advance, chapterCount, giveable, handOver, missing, missionOf, missions, needOf, prepare, progress, storyDone } from '../../../src/apps/industrial-empire/core/story';
import { play, type Mark } from './bot';

const T = 1.7e12;
const ready = (): State => { const s = newState(T, 7); s.tut = { step: 12, n: 0, skipped: false }; return s; };
const at = (s: State, i: number) => { s.camp.step = i; s.camp.at = 0; prepare(s); return missions[i]!; };

describe('the campaign', () => {
  it('has ten chapters of six missions, each about something that exists', () => {
    expect(chapterCount).toBe(10); expect(missions).toHaveLength(10 * perChapter);
    for (const m of missions) {
      const a = m.aim;
      if (a.k === 'level') expect(buildingIds).toContain(a.b);
      if (a.k === 'tech') expect(techIds).toContain(a.t);
      if (a.k === 'give') expect(Object.keys(a.need).every((g) => (goodIds as readonly string[]).includes(g))).toBe(true);
    }
    // Every chapter ends with a work of the town, and the last one ends the story.
    for (let c = 0; c < 10; c++) expect(missions[c * perChapter + perChapter - 1]!.aim.k === 'give' || missions[c * perChapter + perChapter - 1]!.aim.k === 'parks').toBe(true);
    expect(missions.at(-1)!.aim).toMatchObject({ k: 'give', w: 'city' });
  });
  it('waits for the first steps, then pays each mission once', () => {
    const s = newState(T, 7); expect(missionOf(s)).toBeNull();
    s.tut.step = 12; const m = missionOf(s)!; expect(m.i).toBe(0); expect(advance(s, 10)).toBeNull();
    s.plants.sawmill.level = 50; const money = s.money, ideas = s.ideas, g = advance(s, 10)!;
    expect(g.m).toBe(m); expect(s.money - money).toBe(g.money); expect(g.money).toBeGreaterThanOrEqual(600); expect(s.ideas - ideas).toBe(g.ideas);
    expect(s.camp.step).toBe(1); expect(advance(s, 10)).toBeNull();
  });
  it('counts orders from the moment the mission begins', () => {
    const s = ready(); s.stats.orders = 40; const i = missions.findIndex((m) => m.aim.k === 'orders'); at(s, i); s.camp.base = 40;
    expect(progress(s, missions[i]!).a).toBe(0); s.stats.orders = 43; expect(progress(s, missions[i]!).a).toBe(3);
  });
  it('a work waits for its workshops, asks for minutes of what they make and takes only from the warehouse', () => {
    const s = ready(), m = at(s, 5); expect(m.aim.k).toBe('give');
    expect(missing(s, m)).toBe('sawmill'); expect(progress(s, m)).toEqual({ a: 0, b: 1 }); expect(advance(s, 0)).toBeNull();
    Object.assign(s.plants.sawmill, { level: 60, crew: 3, belt: true }); Object.assign(s.plants.kiln, { level: 30, crew: 2, belt: true }); prepare(s);
    expect(needOf(s, 'planks')).toBeGreaterThan(2000); expect(needOf(s, 'bricks')).toBeGreaterThan(300); expect(needOf(s, 'steel')).toBe(0);
    const need = needOf(s, 'planks'); s.stats.orders += 0; step(s, 1); expect(needOf(s, 'planks')).toBe(need);
    s.stock.planks = 500; s.pile.planks = 9e9; s.stock.bricks = 0; expect(giveable(s)).toBe(500); expect(handOver(s)).toBe(500); expect(s.stock.planks).toBe(0); expect(s.camp.got.planks).toBe(500);
    // The trucks leave alone what the site still waits for.
    expect(reserveOf(s, 'bricks')).toBeGreaterThanOrEqual(Math.min(needOf(s, 'bricks'), 1));
    s.stock.planks = 9e9; s.stock.bricks = 9e9; handOver(s); expect(s.camp.got.planks).toBe(need); expect(progress(s, m).a).toBe(progress(s, m).b);
    expect(advance(s, 100)!.chapter).toBe(true); expect(s.camp.got.planks).toBe(0);
  });
  it('each chapter adds 5% to production for good, and three of them are feats', () => {
    const s = ready(), base = globalBoost(s); s.camp.step = 3 * perChapter; expect(globalBoost(s) / base).toBeCloseTo(1.15, 5);
    award(s); expect(s.feats).toContain('story-3'); expect(s.feats).not.toContain('story-6');
  });
  it('the last mission ends the story; nothing comes after', () => {
    const s = ready(); s.camp.step = missions.length - 1; s.camp.at = s.camp.step + 1; s.stats.played = 4e5;
    const g = advance(s, 1)!; expect(g.end).toBe(true); expect(storyDone(s)).toBe(true); expect(s.camp.end).toBe(4e5); expect(missionOf(s)).toBeNull(); expect(advance(s, 1)).toBeNull();
  });
  it('goes with the company to a new park', () => {
    const s = ready(); s.camp.step = 20; s.camp.got.steel = 7; s.total = s.earned = 1e15; s.plants.electronics.level = 1;
    const n = found(s, 'wood', T)!; expect(n.camp.step).toBe(20); expect(n.camp.got.steel).toBe(7); n.camp.got.steel = 0; expect(s.camp.got.steel).toBe(7);
  });
  it('is saved, checked and brought from older saves', () => {
    const s = ready(); s.camp.step = 7; s.camp.got.bricks = 30; s.camp.at = 8; s.camp.need.bricks = 900;
    expect(parse(serialize(s), T).camp).toEqual(s.camp);
    expect(parse(serialize({ ...s, camp: { ...s.camp, step: 999, at: 'x' as unknown as number } }), T).camp).toMatchObject({ step: missions.length, at: 0 });
    // Version 5: whoever already plays passes, without pay, what is already true.
    const old = (o: object) => { const b = Buffer.from(JSON.stringify({ ...ready(), ...o, v: 5, camp: undefined })).toString('base64'); return parse(`IE5.${b}.${checksum(b)}`, T); };
    const p = newState(T, 7).plants; p.sawmill = { level: 80, crew: 3, belt: true }; p.kiln = { level: 30, crew: 1, belt: true }; p.dock = { level: 30, crew: 0, belt: false }; p.joinery = { level: 30, crew: 2, belt: true }; p.housing.level = 5;
    const was = old({ plants: p, money: 77, stats: { ...ready().stats, orders: 12 } });
    expect(was.camp.step).toBe(2); expect(was.money).toBe(77); expect(was.camp.base).toBe(12);
    expect(old({}).camp.step).toBe(0);
  });
});

describe('the pace of the story', () => {
  it('someone who follows the card gets many missions in the first hour and the end within the second week', () => {
    const marks: Mark[] = []; let s = ready(), t = 0;
    const sit = (sec: number, think: number) => { s = play(s, sec, { taps: 1.5, think, founds: true, story: true }, marks, t); t += sec; };
    const leave = (h: number) => { run(s, Math.min(h, offlineHours(s)) * 3600, 15); t += h * 3600; };
    sit(3600, 2);
    expect(s.camp.step).toBeGreaterThanOrEqual(15); expect(s.camp.step).toBeLessThanOrEqual(30);
    for (let d = 1; d <= 12 && !storyDone(s); d++) for (let i = 0; i < 6; i++) { leave(i === 0 ? 9 : 2.5); sit(900, 5); }
    const done = marks.filter((x) => x.what.startsWith('mission')).map((x) => x.t);
    expect(done).toHaveLength(missions.length);
    expect(done.at(-1)! / 86400).toBeGreaterThan(4); expect(done.at(-1)! / 86400).toBeLessThan(11);
    // The longest wait between one mission and the next, with play every day.
    let gap = 0; for (let i = 1; i < done.length; i++) gap = Math.max(gap, done[i]! - done[i - 1]!);
    expect(gap / 3600).toBeLessThan(55);
  }, 120_000);
});
