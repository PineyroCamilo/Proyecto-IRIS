import { beforeEach, describe, expect, it } from 'vitest';
import { techIds } from '../../../src/apps/industrial-empire/core/data';
import { offlineHours } from '../../../src/apps/industrial-empire/core/economy';
import { comeBack, elapsed } from '../../../src/apps/industrial-empire/core/offline';
import { checksum, load, parse, rescued, sanitize, save, SaveError, serialize } from '../../../src/apps/industrial-empire/core/save';
import { step } from '../../../src/apps/industrial-empire/core/sim';
import { newState, SAVE_VERSION } from '../../../src/apps/industrial-empire/core/state';
import { broken, play } from './bot';

const T = 1.7e12, H = 36e5;
class Memory { m = new Map<string, string>(); getItem(k: string) { return this.m.get(k) ?? null; } setItem(k: string, v: string) { this.m.set(k, v); } removeItem(k: string) { this.m.delete(k); } }
let store: Memory;
beforeEach(() => { store = new Memory(); });
const played = (sec = 900) => { const s = play(newState(T, 3), sec, { taps: 2, think: 2, founds: false }); s.seen = s.high = T; return s; };
const pack = (v: number, o: unknown) => { const b = Buffer.from(JSON.stringify(o)).toString('base64'); return `IE${v}.${b}.${checksum(b)}`; };
const why = (text: string) => { try { parse(text, T); return 'ok'; } catch (e) { return e instanceof SaveError ? e.reason : 'other'; } };

describe('saved games', () => {
  it('come back exactly as they were', () => { const s = played(); const b = parse(serialize(s), T); b.orders.forEach((o, i) => { o.id = s.orders[i]!.id; }); b.nextOrder = s.nextOrder; expect(b).toEqual(s); });
  it('survive being wrapped in lines by a mail program', () => { const s = played(60), t = serialize(s).replace(/(.{60})/g, '$1\n  '); expect(parse(t, T).money).toBe(s.money); });
  it('say what is wrong with a text', () => { const t = serialize(played(30)); expect(why('')).toBe('empty'); expect(why('hello')).toBe('format'); expect(why(t.slice(0, -40))).toMatch(/format|damaged/); expect(why(t.replace(/\.(.)/, (_, c) => `.${c === 'A' ? 'B' : 'A'}`))).toBe('damaged'); expect(why(pack(SAVE_VERSION + 1, {}))).toBe('newer'); expect(why(pack(SAVE_VERSION, 'text'))).toBe('damaged'); expect(why('x'.repeat(3e5))).toBe('format'); });
  it('older versions are brought up to date', () => {
    const old = { v: 1, belts: true, created: T, seen: T, high: T, money: 50, plants: { sawmill: { level: 12, crew: 2 }, kiln: { level: 3, crew: 1 }, mine: { level: 0, crew: 0 } } };
    const s = parse(pack(1, old), T); expect(s.v).toBe(SAVE_VERSION); expect(s.plants.sawmill).toEqual({ level: 12, crew: 2, belt: true }); expect(s.plants.mine.belt).toBe(false); expect(s.policy.planks).toBe('auto'); expect(s.money).toBe(50);
  });
  it('hostile content is reduced to a valid game', () => {
    const s = sanitize({ money: 1e999, ideas: 'lots', earned: -5, town: 3.7, raised: [1, 99, 'x', 2], plants: { sawmill: { level: 1e9, crew: 999, belt: 1 }, kiln: 'no', '__proto__': { level: 5 }, robotics: { level: -3 } }, tech: ['standards', 'blades', 'blades', 'toString'], links: ['sawmill-joinery', 'sawmill-joinery', '<img>'], stock: { planks: NaN, ore: -1, gold: 5 }, orders: [{ good: 'planks', qty: -1 }, { good: 'gold', qty: 1 }, null, { good: 'bricks', qty: 5, place: 900, pay: 'x' }], vocation: 'constructor', lines: { craft: 1e6 }, patents: Infinity, seed: 'a' }, T);
    expect(s.money).toBe(1e300); expect(s.ideas).toBe(0); expect(s.earned).toBe(0); expect(s.town).toBe(3); expect(s.raised).toEqual([1, 2]); expect(s.plants.sawmill.level).toBe(1000); expect(s.plants.sawmill.crew).toBeLessThanOrEqual(5); expect(s.plants.kiln.level).toBe(0); expect(s.plants.robotics.level).toBe(0); expect(s.tech).toEqual(['blades']); expect(s.links).toEqual(['sawmill-joinery']); expect(s.stock.ore).toBe(0); expect(s.vocation).toBeNull(); expect(s.lines.craft).toBe(50); expect(s.orders.every((o) => o.qty >= 1 && o.place < 24)).toBe(true);
    for (const x of [null, 5, [], 'a', undefined]) expect(sanitize(x, T).plants.sawmill.level).toBe(1);
    expect(broken(s)).toEqual([]);
  });
  it('research is kept only with everything it depends on', () => { const s = sanitize({ tech: [...techIds] }, T); expect(s.tech).toEqual([...techIds]); expect(sanitize({ tech: techIds.filter((t) => t !== 'metallurgy') }, T).tech).not.toContain('grid'); });
  it('two copies take turns: if one breaks, the other opens', () => {
    const s = played(60); save(store, s); s.stats.played += 10; s.money = 777; save(store, s); expect(store.m.size).toBe(2); expect(load(store, T).state.money).toBe(777);
    const last = [...store.m.entries()].find(([, v]) => parse(v, T).money === 777)![0]; store.m.set(last, store.m.get(last)!.slice(0, 200)); const l = load(store, T); expect(l.from).toBe('backup'); expect(l.state.stats.played).toBeGreaterThan(50); expect(rescued(store)).toBeTruthy();
  });
  it('if everything is broken a new game starts and the text is kept', () => { store.setItem('iris:industrial-empire:a', 'garbage'); const l = load(store, T); expect(l.from).toBe('damaged'); expect(l.state.plants.sawmill.level).toBe(1); expect(rescued(store)).toBe('garbage'); expect(load(new Memory(), T).from).toBe('new'); });
  it('a blocked or full storage doesn’t stop the game', () => { const no = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('full'); }, removeItem: () => { throw new Error('blocked'); } }; expect(load(no, T).from).toBe('new'); expect(save(no, newState(T))).toBe(false); });
});

describe('time away', () => {
  it('pays the hours that count and no more', () => {
    const s = played(1800), limit = offlineHours(s), a = structuredClone(s), b = structuredClone(s), c = structuredClone(s);
    const half = comeBack(a, T + (limit / 2) * H), whole = comeBack(b, T + limit * H), week = comeBack(c, T + 168 * H);
    expect(half.counted).toBeCloseTo((limit / 2) * 3600); expect(whole.report.income).toBeGreaterThan(half.report.income * 1.5); expect(week.counted).toBe(limit * 3600); expect(week.gone).toBeCloseTo(168 * 3600); expect(week.report.income).toBeCloseTo(whole.report.income, -3);
  });
  it('is the same as having stayed', () => { const a = played(1500), b = structuredClone(a); const away = comeBack(a, T + H), stay = b; let income = 0; for (let i = 0; i < 3600; i++) { const { seconds } = elapsed(stay, T + (i + 1) * 1000); income += comeBackOne(stay, seconds); } expect(away.report.income / income).toBeGreaterThan(0.92); expect(away.report.income / income).toBeLessThan(1.08); });
  it('nothing is made if nobody works', () => { const s = newState(T); s.plants.sawmill.level = 50; const a = comeBack(s, T + 5 * H); expect(a.report.income).toBe(0); expect(Object.values(a.report.made).every((n) => !n)).toBe(true); });
  it('moving the clock forward and back pays only once', () => {
    const s = played(1200); comeBack(s, T + 4 * H); const after = s.money;
    for (let i = 0; i < 20; i++) { const back = comeBack(s, T + i * 1000); expect(back.counted).toBe(0); const again = comeBack(s, T + 4 * H); expect(again.counted).toBe(0); } expect(s.money).toBe(after); expect(comeBack(s, T + 5 * H).counted).toBe(3600);
  });
  it('a clock that was wrong for years is forgiven', () => { const s = played(1200); s.seen = s.high = T + 900 * 24 * H; const a = comeBack(s, T); expect(a.clock).toBe(true); expect(a.counted).toBe(0); expect(comeBack(s, T + H).counted).toBe(3600); });
  it('a trip to the past and back isn’t paid either', () => { const s = played(1200), m = s.money; for (let i = 0; i < 10; i++) { expect(comeBack(s, 1e6).counted).toBe(0); expect(comeBack(s, T).counted).toBe(0); } expect(s.money).toBe(m); comeBack(s, 1e6); expect(comeBack(s, T - H).counted).toBe(0); expect(comeBack(s, T + 2 * H).counted).toBe(7200); });
  it('impossible dates are ignored', () => { const s = played(300), m = s.money; for (const t of [NaN, Infinity, -1, 0]) expect(comeBack(s, t).counted).toBe(0); expect(s.money).toBe(m); expect(comeBack(s, T + H).counted).toBe(3600); });
});

function comeBackOne(s: ReturnType<typeof newState>, seconds: number): number { return step(s, seconds).income; }
