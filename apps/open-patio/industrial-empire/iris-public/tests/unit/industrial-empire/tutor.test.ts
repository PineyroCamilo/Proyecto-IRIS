import { describe, expect, it } from 'vitest';
import { checksum, parse, serialize } from '../../../src/apps/industrial-empire/core/save';
import { newState, type State } from '../../../src/apps/industrial-empire/core/state';
import { award } from '../../../src/apps/industrial-empire/core/feats';
import { lessonOf, lessons, skipLesson, tutor, tutorDone, tutorPay } from '../../../src/apps/industrial-empire/core/tutor';
import { found } from '../../../src/apps/industrial-empire/core/actions';
import { buildingIds } from '../../../src/apps/industrial-empire/core/data';
import { empireText } from '../../../src/apps/industrial-empire/i18n';
import { localeIds } from '../../../src/i18n/locales';

const T = 1.7e12;
/** Does what each lesson asks, in order, as the game would report it. */
function walkThrough(s: State): string[] {
  const done: string[] = [];
  for (let guard = 0; guard < 200 && !tutorDone(s); guard++) {
    const l = lessonOf(s)!;
    if (l.id === 'hire') s.stats.hired = 1; else if (l.id === 'dock') s.plants.dock.level = 1; else if (l.id === 'kiln') s.plants.kiln.level = 1; else if (l.id === 'belt') s.plants.sawmill.belt = true;
    const got = tutor(s, l.on, l.on === 'streak' ? 3 : 1); if (got) done.push(got.id);
  }
  return done;
}
describe('first steps', () => {
  it('a new game starts at the first lesson and goes through all of them, paying each', () => {
    const s = newState(T); expect(lessonOf(s)!.id).toBe('look'); const ids = walkThrough(s);
    expect(ids).toEqual(lessons.map((l) => l.id)); expect(s.money).toBe(tutorPay().money); expect(s.ideas).toBe(tutorPay().ideas); expect(tutor(s, 'look')).toBeNull();
    expect(award(s)).toContain('school-1');
  });
  it('the reward is a push, not a shortcut', () => { const p = tutorPay(); expect(p.money).toBeGreaterThan(150); expect(p.money).toBeLessThan(400); expect(p.ideas).toBeLessThanOrEqual(30); });
  it('only the right cue counts, and the streak counts its length', () => {
    const s = newState(T); expect(tutor(s, 'work')).toBeNull(); expect(s.tut.n).toBe(0); tutor(s, 'look'); tutor(s, 'walk'); expect(lessonOf(s)!.id).toBe('work');
    tutor(s, 'work'); tutor(s, 'work'); expect(s.tut.n).toBe(2); expect(tutor(s, 'work')!.id).toBe('work'); tutor(s, 'strike'); tutor(s, 'streak', 2); expect(lessonOf(s)!.id).toBe('streak'); expect(tutor(s, 'streak', 1)).toBeNull(); expect(tutor(s, 'streak', 3)!.id).toBe('streak');
  });
  it('lessons on foot wait while on the map; the rest count anywhere, even if already done', () => {
    const s = newState(T); expect(tutor(s, 'look', 1, false)).toBeNull(); skipLesson(s); skipLesson(s); expect(tutor(s, 'work', 1, false)).toBeNull(); expect(s.tut.n).toBe(1);
    s.tut.step = 6; s.stats.hired = 3; expect(tutor(s, undefined, 1, false)!.id).toBe('hire'); expect(s.money).toBe(12);
  });
  it('skipping leaves no reward and no feat', () => { const s = newState(T); skipLesson(s, true); expect(tutorDone(s)).toBe(true); expect(s.money).toBe(0); expect(award(s)).not.toContain('school-1'); });
  it('is kept when saving and when handing over the park', () => {
    const s = newState(T); tutor(s, 'look'); tutor(s, 'walk'); tutor(s, 'work'); const b = parse(serialize(s), T); expect(b.tut).toEqual({ step: 2, n: 1, skipped: false });
    for (const id of buildingIds) s.plants[id].level = 40; s.earned = 1e13; expect(found(s, 'wood', T)!.tut).toEqual(s.tut);
  });
  it('whoever already played skips them; a new player from an old version doesn’t', () => {
    const pack = (o: object) => { const b = Buffer.from(JSON.stringify({ ...o, v: 4 })).toString('base64'); return parse(`IE4.${b}.${checksum(b)}`, T); };
    const old = newState(T) as unknown as Record<string, unknown>; delete old.tut;
    expect(pack(old).tut.step).toBe(0); expect(pack({ ...old, parks: 2 }).tut).toEqual({ step: lessons.length, n: 0, skipped: true });
    expect(parse(serialize({ ...newState(T), tut: { step: 999, n: -4, skipped: false } }), T).tut).toEqual({ step: lessons.length, n: 0, skipped: false });
  });
  it.each(localeIds)('every lesson is written in %s, for keys, fingers and the map', (id) => {
    const t = empireText[id].tut.lessons; expect(t).toHaveLength(lessons.length);
    lessons.forEach((l, i) => { expect(t[i]!.t && t[i]!.k && t[i]!.p).toBeTruthy(); expect(!!t[i]!.m, l.id).toBe(!l.foot); });
  });
});
