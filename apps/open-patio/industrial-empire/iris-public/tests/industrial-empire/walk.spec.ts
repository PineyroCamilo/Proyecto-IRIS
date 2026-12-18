import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { buildingIds, makerIds, techIds } from '../../src/apps/industrial-empire/core/data';
import { levelCost, maxLevel, slotsOf } from '../../src/apps/industrial-empire/core/economy';
import { center } from '../../src/apps/industrial-empire/view/world';
import { planSpots, plansOf } from '../../src/apps/industrial-empire/core/rounds';
import { serialize } from '../../src/apps/industrial-empire/core/save';
import { newState, type State } from '../../src/apps/industrial-empire/core/state';

const PATH = '/apps/industrial-empire/', A = 'iris:industrial-empire:a';
/** The parts of the walk these tests look at, private ones included. */
interface Feet { x: number; y: number; z: number; yaw: number; pitch: number; target: string | null; keys: Set<string>; blocks: { x0: number; y0: number; x1: number; y1: number; z: number }[]; stage: { bars: { v: boolean; c: number; a: number; b: number }[]; paint: { calls: number; tris: number; gl: WebGL2RenderingContext } }; stand(x: number, y: number, a: number, b: number): void; move(dt: number): void; stop(): void; start(): void }
type Api = { s: State; inspect(): { foot: boolean; frame: number; walk: Feet | null } };
const api = <T>(page: Page, f: (g: Api, a: never) => T, a?: unknown): Promise<T> => page.evaluate(`(${f.toString()})(window.industrialEmpire, ${JSON.stringify(a)})`) as Promise<T>;
function game(change: (s: State) => void = () => {}): State { const t = Date.now(), s = newState(t, 7); s.stats.taps = 20; s.tut = { step: 99, n: 0, skipped: true }; s.camp.step = 99; change(s); return s; }
const big = (s: State): void => {
  for (const id of buildingIds) { const p = s.plants[id]; p.level = Math.min(60, maxLevel(id)); p.crew = slotsOf(id, p.level); if (makerIds.includes(id as never)) p.belt = true; }
  s.tech = [...techIds]; s.links = ['sawmill-joinery', 'mine-foundry']; s.money = 1e12; s.ideas = 1e6; s.town = 24; s.raised = Array.from({ length: 24 }, (_, i) => i); s.stats.hired = 60; s.parks = 2;
};
async function enter(page: Page, o: { locale?: string; state?: State } = {}): Promise<void> {
  await page.addInitScript((d) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); if (d) localStorage.setItem('iris:industrial-empire:a', d); }, o.state ? serialize(o.state) : '');
  await page.goto(`/${o.locale ?? 'en'}${PATH}`); await page.locator('[data-ie][data-booted]').waitFor();
  // The machine that runs the tests draws without a graphics card: fewer pixels, same game.
  await api(page, (g) => { const w = g.inspect().walk as unknown as { scale: number; resize(): void }; w.scale = 0.22; w.resize(); }); await expect.poll(() => api(page, (g) => (g.inspect().walk?.stage.paint.calls ?? 0) > 5)).toBe(true);
}
const stand = (page: Page, x: number, y: number, a: number, b: number) => api(page, (g, q: number[]) => g.inspect().walk!.stand(q[0]!, q[1]!, q[2]!, q[3]!), [x, y, a, b]);
const act = (page: Page) => page.locator('[data-act]');

test('the first steps lead, by hand, from the first look to the loading yard, paying each @both', async ({ page, isMobile }) => {
  test.setTimeout(170_000); const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await enter(page); expect(await api(page, (g) => g.inspect().foot)).toBe(true); const card = page.locator('[data-lesson]'), lesson = () => page.locator('[data-ie]').getAttribute('data-step'), money = () => api(page, (g) => g.s.money);
  const next = async (id: string) => { await expect.poll(lesson, { timeout: 20_000 }).toBe(id); };
  await expect(card).toBeVisible(); await expect(card).toContainText('Look around'); await expect(page.locator('button[data-goal]')).toBeHidden(); let flew = 0; await page.exposeFunction('flew', () => flew++); await page.evaluate(() => new MutationObserver((m) => m.forEach((r) => r.addedNodes.forEach((n) => (n as Element).classList?.contains('ie-fly') && (window as unknown as { flew(): void }).flew()))).observe(document.querySelector('[data-ie]')!, { childList: true }));
  const cdp = await page.context().newCDPSession(page), touch = (type: string, p: [number, number, number][]) => cdp.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: p.map(([id, x, y]) => ({ x, y, id })) });
  // Look around, with what each device has.
  for (let k = 0; k < 4 && (await lesson()) === 'look'; k++) { if (isMobile) { await touch('touchStart', [[1, 340, 260]]); for (let i = 1; i <= 12; i++) await touch('touchMove', [[1, 340 - i * 18, 260]]); await touch('touchEnd', []); } else { await page.mouse.move(700, 350); await page.mouse.down(); await page.mouse.move(250, 340, { steps: 12 }); await page.mouse.up(); } await page.waitForTimeout(300); }
  await next('walk'); expect(await money()).toBe(2); await expect(card).toContainText('Walk to the sawmill');
  // Walk up to the sawmill.
  const [cx, cy] = center('sawmill'); await stand(page, cx, cy + 5.6, cx, cy); if (isMobile) { await touch('touchStart', [[1, 80, 600]]); await touch('touchMove', [[1, 80, 545]]); } else { await page.locator('[data-walk]').focus(); await page.keyboard.down('w'); }
  await expect.poll(lesson, { timeout: 30_000 }).toBe('work'); if (isMobile) await touch('touchEnd', []); else await page.keyboard.up('w');
  await next('work'); expect(await money()).toBe(5); await expect(act(page)).toContainText('planks');
  const tap = async () => { if (isMobile) await act(page).tap(); else await page.keyboard.press('e'); await page.waitForTimeout(260); };
  await expect(card).toContainText('0 / 3'); await tap(); await expect(card).toContainText('1 / 3'); await tap(); await tap(); await next('strike'); expect(await money()).toBe(9);
  const strike = async () => { await api(page, (g) => { const w = g.inspect().walk as unknown as Toy; w.beat = Math.ceil(w.beat / Math.PI + 1) * Math.PI; const b = document.querySelector('[data-act]')!; b.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 9, bubbles: true, cancelable: true })); b.dispatchEvent(new PointerEvent('pointerup', { pointerId: 9, bubbles: true })); }); await page.waitForTimeout(320); };
  await strike(); await next('streak'); for (let i = 0; i < 8 && (await lesson()) === 'streak'; i++) await strike(); await next('sell');
  await page.locator('[data-sell]').click(); await next('hire'); expect(await money()).toBeGreaterThan(35);
  if (isMobile) await page.locator('[data-board]').tap(); else await page.keyboard.press('q'); await page.locator('[data-key="hire"]').click(); await page.locator('[data-close]').click(); await next('dock');
  for (let i = 0; i < 40 && (await money()) < 45; i++) { await strike(); if (i % 6 === 5) await page.locator('[data-sell]').click(); } await page.locator('[data-sell]').click();
  const [dx] = center('dock'); await stand(page, dx, 29.8, dx, 26); await expect(act(page)).toContainText('Build'); await tap(); await next('kiln');
  expect(await api(page, (g) => [g.s.plants.dock.level, g.s.tut.step])).toEqual([1, 8]); expect(flew).toBeGreaterThan(5); await expect(card).not.toHaveAttribute('data-done', ''); await expect(card.locator('[data-lpay]')).toContainText('50'); expect(errors).toEqual([]);
});

test('keys walk, run, jump and turn', async ({ page }) => {
  await enter(page); await stand(page, 10, 30.4, 30, 30.4); const at = () => api(page, (g) => { const w = g.inspect().walk!; return [w.x, w.y, w.z, w.yaw]; }); await page.locator('[data-walk]').focus();
  await page.keyboard.down('w'); await page.waitForTimeout(1200); await page.keyboard.up('w'); const a = await at(); expect(a[0]!).toBeGreaterThan(10.3); expect(Math.abs(a[1]! - 30.4)).toBeLessThan(0.1);
  await page.keyboard.down('d'); await page.waitForTimeout(700); await page.keyboard.up('d'); expect((await at())[1]!).toBeGreaterThan(a[1]! + 0.1);
  await page.keyboard.press('ArrowRight', { delay: 500 }); expect((await at())[3]!).toBeGreaterThan(a[3]! + 0.2); await page.keyboard.down('Space'); await expect.poll(async () => (await at())[2]!, { intervals: [30] }).toBeGreaterThan(0.05); await page.keyboard.up('Space'); await expect.poll(async () => (await at())[2]!).toBeLessThan(0.01);
  const turned = (await at())[3]!; await page.mouse.move(700, 300); await page.mouse.down(); await page.mouse.move(500, 260, { steps: 5 }); await page.mouse.up(); expect((await at())[3]!).toBeLessThan(turned - 0.2);
});

test('nobody goes through walls, over the river or out of the park', async ({ page }) => {
  await enter(page, { state: game(big) });
  const bad = await api(page, (g) => {
    const w = g.inspect().walk!; w.stop(); const out: string[] = []; let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); let far = 0;
    for (let run = 0; run < 60; run++) {
      w.stand(14.4 + rnd() * 1.2, 9 + rnd() * 19, rnd() * 40, rnd() * 34); if (run % 3 === 0) w.stand(rnd() * 34, 31 + rnd(), rnd() * 60, 31);
      w.keys.clear(); w.keys.add('KeyW'); w.keys.add('ShiftLeft'); const x0 = w.x, y0 = w.y; for (let i = 0; i < 240; i++) { if (i % 40 === 39) w.yaw += (rnd() - 0.5) * 3; if (rnd() < 0.02) w.keys.add('Space'); else w.keys.delete('Space'); w.move(0.05); if (![w.x, w.y, w.z].every(Number.isFinite)) out.push('NaN'); if (w.x < -3.5 || w.x > 61.5 || w.y < -4.5 || w.y > 36.5) out.push(`out ${w.x},${w.y}`); for (const b of w.blocks) if (b.z > w.z + 0.2 && w.x > b.x0 + 0.02 && w.x < b.x1 - 0.02 && w.y > b.y0 + 0.02 && w.y < b.y1 - 0.02) out.push(`in ${JSON.stringify(b)} from ${x0},${y0}`); if (w.x > 40 && w.x < 43.6 && Math.abs(w.y - 31.1) > 1.5 && Math.abs(w.y - 34.6) > 0.9) out.push(`river ${w.x},${w.y}`); }
      far = Math.max(far, Math.hypot(w.x - x0, w.y - y0));
    }
    w.keys.clear(); w.start(); return [...new Set(out)].slice(0, 6).concat(far > 12 ? [] : [`never got far: ${far}`]);
  }); expect(bad).toEqual([]);
});

test('from the road every building can be reached and used', async ({ page }) => {
  await enter(page, { state: game(big) }); const missing: string[] = [];
  for (const id of buildingIds) { const r = await api(page, (g, b: string) => { const w = g.inspect().walk! as Feet & { place(b: string): void; aim(dt: number): void }; w.place(b); for (let i = 0; i < 12; i++) w.move(0.05); w.aim(0.016); return w.target; }, id); if (r !== id) missing.push(`${id}: ${r}`); } expect(missing).toEqual([]);
});

test('the belts carry whoever stands on them', async ({ page }) => {
  await enter(page, { state: game(big) }); const d = await api(page, (g) => { const w = g.inspect().walk!; w.stop(); w.stand(18.5, 14.25, 18.5, 20); for (let i = 0; i < 4; i++) w.move(0.05); const a = w.y, z = w.z; for (let i = 0; i < 12; i++) w.move(0.05); const moved = w.y - a; w.start(); return [z, moved]; }); expect(d[0]!).toBeCloseTo(0.17, 1); expect(d[1]!).toBeGreaterThan(0.4);
});

test('a tune-up is given by holding, and a plan is picked up', async ({ page }) => {
  const st = game((s) => { big(s); s.call = 'kiln'; s.tuned.kiln = 0; }); await enter(page, { state: st }); await stand(page, 25.2, 29.2, 25.5, 25); await expect(act(page)).toContainText('Tune up'); await page.locator('[data-walk]').focus();
  await page.keyboard.down('e'); await page.waitForTimeout(150); await page.keyboard.up('e'); expect(await api(page, (g) => g.s.tuned.kiln)).toBe(0); await page.keyboard.down('e'); await expect.poll(() => api(page, (g) => g.s.tuned.kiln), { timeout: 20_000 }).toBeGreaterThan(200); await page.keyboard.up('e'); await expect(page.locator('[data-toast]')).toBeVisible();
  const i = await api(page, (g) => g.s.plans.length); expect(i).toBe(0); const spot = plansOf(st)[0]!, [x, y] = planSpots[spot]!; await stand(page, x + 0.5, y, x, y); await expect(act(page)).toContainText('plan'); const ideas = await api(page, (g) => g.s.ideas); await act(page).dispatchEvent('pointerdown', { pointerId: 3, pointerType: 'mouse', button: 0 }); await act(page).dispatchEvent('pointerup', { pointerId: 3 }); await expect.poll(() => api(page, (g) => g.s.plans.length)).toBe(1); expect(await api(page, (g) => g.s.ideas)).toBeGreaterThan(ideas + 9);
});

test('map and walk are the same game @both', async ({ page }) => {
  await enter(page, { state: game((s) => { s.money = 5000; s.plants.kiln.level = 1; s.plants.dock.level = 1; }) }); const mode = page.locator('[data-mode]');
  await stand(page, 25.5, 29, 25.5, 25); await page.locator('[data-board]').click(); const cost = levelCost(game((s) => { s.plants.kiln.level = 1; }), 'kiln', 1); await page.locator('[data-key="up"]').click(); expect(await api(page, (g) => g.s.money)).toBeLessThanOrEqual(5000 - cost + 60); await page.locator('[data-close]').click();
  await mode.click(); await expect(page.locator('[data-walk]')).toBeHidden(); await expect(page.locator('[data-map]')).toBeVisible(); expect(await api(page, (g) => g.s.plants.kiln.level)).toBe(2); await page.reload(); await page.locator('[data-booted]').waitFor(); expect(await api(page, (g) => g.inspect().foot)).toBe(false); expect(await api(page, (g) => g.s.plants.kiln.level)).toBe(2);
  await page.locator('[data-tool="plant"]').click(); await page.locator('[data-key="kiln"]').click(); if ((page.viewportSize()?.width ?? 0) > 800) { await mode.click(); await expect.poll(() => api(page, (g) => g.inspect().walk?.target)).toBe('kiln'); await expect(page.locator('.ie-sheet')).toBeHidden(); await page.keyboard.press('m'); await expect(page.locator('[data-map]')).toBeVisible(); }
});

test('thumbs walk and look, each on its side @phone', async ({ page }) => {
  await enter(page, { state: game(big) }); await stand(page, 10, 30.4, 30, 30.4); const at = () => api(page, (g) => { const w = g.inspect().walk!; return [w.x, w.yaw, w.pitch]; }), a = await at(), cdp = await page.context().newCDPSession(page);
  const touch = (type: string, p: [number, number, number][]) => cdp.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: p.map(([id, x, y]) => ({ x, y, id })) });
  await touch('touchStart', [[1, 80, 560]]); await touch('touchMove', [[1, 80, 500]]); await page.waitForTimeout(900); await expect(page.locator('[data-stick]')).toBeVisible(); await touch('touchStart', [[1, 80, 500], [2, 300, 400]]); for (let i = 1; i < 8; i++) await touch('touchMove', [[1, 80, 500], [2, 300 - i * 12, 400 - i * 4]]); await touch('touchEnd', []); const b = await at(); expect(b[0]!).toBeGreaterThan(a[0]! + 0.3); expect(b[1]!).not.toBeCloseTo(a[1]!, 1); await expect(page.locator('[data-stick]')).toBeHidden(); const c = await at(); await page.waitForTimeout(700); expect(Math.abs((await at())[0]! - c[0]!)).toBeLessThan(0.3);
});

test('on the map, a lesson on foot can be left for later', async ({ page }) => { await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto(`/en${PATH}`); await page.locator('[data-booted]').waitFor(); await expect(page.locator('[data-lesson]')).toContainText('This lesson is on foot'); await page.locator('[data-lstay]').click(); await expect(page.locator('[data-lesson]')).toContainText('Walk to the sawmill'); await page.locator('[data-lstay]').click(); await expect(page.locator('[data-lesson]')).toContainText('Tap the sawmill'); expect(await api(page, (g) => g.s.money)).toBe(0); await page.locator('[data-lskip]').click(); await page.locator('dialog button').first().click(); await expect(page.locator('[data-lesson]')).toContainText('Sawmill to level 50'); await expect(page.locator('button[data-goal]')).toBeVisible(); });
test('a gamepad walks, looks and uses', async ({ page }) => {
  await page.addInitScript(() => { const pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; (window as unknown as { pad: typeof pad }).pad = pad; Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] }); });
  await enter(page, { state: game(big) }); await stand(page, 10, 30.4, 30, 30.4); const at = () => api(page, (g) => { const w = g.inspect().walk!; return [w.x, w.yaw]; }), a = await at();
  await page.evaluate(() => { (window as unknown as { pad: { axes: number[] } }).pad.axes = [0, -1, 0.8, 0]; }); await page.waitForTimeout(900); await page.evaluate(() => { (window as unknown as { pad: { axes: number[] } }).pad.axes = [0, 0, 0, 0]; }); const b = await at(); expect(Math.hypot(b[0]! - a[0]!, 0)).toBeGreaterThan(0.5); expect(b[1]!).toBeGreaterThan(a[1]! + 0.3);
  await stand(page, 25.5, 29, 25.5, 25); await expect(page.locator('[data-act] kbd')).toHaveText('A'); const t = await api(page, (g) => g.s.stats.taps); await page.evaluate(() => { (window as unknown as { pad: { buttons: { pressed: boolean }[] } }).pad.buttons[0]!.pressed = true; }); await page.waitForTimeout(150); await page.evaluate(() => { (window as unknown as { pad: { buttons: { pressed: boolean }[] } }).pad.buttons[0]!.pressed = false; }); await expect.poll(() => api(page, (g) => g.s.stats.taps)).toBeGreaterThan(t);
});
test('the truck goes back to the road when it gets stuck', async ({ page }) => { await enter(page, { state: game(big) }); const r = await api(page, (g) => { const w = g.inspect().walk as unknown as Toy & { board(): void; road(): void }; w.board(); w.rig.park(30, 18.6, 0); w.road(); return [w.rig.x, w.rig.y]; }); expect(Math.min(Math.abs(r[0]! - 22), Math.abs(r[0]! - 15), Math.abs(r[1]! - 15), Math.abs(r[1]! - 22))).toBeLessThan(0.9); });
test('without 3D the game opens on the map', async ({ page }) => { await page.addInitScript(() => { const o = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, k: string, ...a: unknown[]) { return k === 'webgl2' ? null : (o as (...q: unknown[]) => unknown).call(this, k, ...a); } as never; }); await page.goto(`/en${PATH}`); await page.locator('[data-booted]').waitFor(); await expect(page.locator('[data-map]')).toBeVisible(); await expect(page.locator('[data-mode]')).toBeHidden(); });
test('if the graphics card lets go, the map takes over and the walk can return', async ({ page }) => { await enter(page); await api(page, (g) => { g.inspect().walk!.stage.paint.gl.getExtension('WEBGL_lose_context')!.loseContext(); }); await expect(page.locator('[data-map]')).toBeVisible(); expect(await api(page, (g) => g.s.plants.sawmill.level)).toBe(1); });
test('who prefers less motion starts on the map', async ({ page }) => { await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto(`/en${PATH}`); await page.locator('[data-booted]').waitFor(); expect(await api(page, (g) => g.inspect().foot)).toBe(false); await expect(page.locator('[data-mode]')).toBeVisible(); });

for (const locale of ['en', 'zh-hans', 'hi', 'es', 'ar']) test(`on foot it reads well in ${locale} @both`, async ({ page }) => {
  await enter(page, { locale, state: game(big) }); await stand(page, 25.5, 29, 25.5, 25); await expect(act(page)).toBeVisible(); const r = await new AxeBuilder({ page }).disableRules(['color-contrast']).analyze(); expect(r.violations.map((v) => `${v.id} ${v.nodes[0]?.html.slice(0, 120)}`)).toEqual([]); expect(await page.locator('[data-ie]').innerText()).not.toMatch(/undefined|NaN|\{\w+\}|OP-0/);
});
for (const [w, h] of [[320, 568], [360, 740], [568, 320], [844, 390], [768, 1024], [1024, 768], [1920, 1080]] as const) test(`on foot nothing overlaps at ${w}×${h}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h }); await enter(page, { locale: 'es', state: game(big) }); await stand(page, 25.5, 29, 25.5, 25); await expect(act(page)).toBeVisible();
  expect(await page.evaluate(() => { const q = ['.ie-top', '.ie-gear', '.ie-mode', '[data-goal]', '[data-act]', '[data-board]', '.ie-tools', '[data-near]'].map((s) => [s, document.querySelector<HTMLElement>(s)!] as const).filter(([, e]) => e.offsetParent && e.getBoundingClientRect().width).map(([s, e]) => [s, e.getBoundingClientRect()] as const), bad: string[] = []; for (const [s, r] of q) if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) bad.push(`out ${s}`); for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) { const [a, x] = q[i]!, [b, y] = q[j]!; if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 2 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 2) bad.push(`${a} over ${b}`); } return bad; })).toEqual([]);
});

test('a long walk through a finished park stays light', async ({ page }) => {
  test.setTimeout(150_000); await enter(page, { state: game(big) }); const cdp = await page.context().newCDPSession(page); await cdp.send('HeapProfiler.enable'); const heap = async () => { await cdp.send('HeapProfiler.collectGarbage'); return (await cdp.send('Runtime.getHeapUsage')).usedSize / 1e6; }; await page.waitForTimeout(4000); const h0 = await heap(); let calls = 0, tris = 0;
  for (let i = 0; i < 18; i++) { await stand(page, 14.6 + (i % 2) * 7, 9 + (i % 9) * 2.2, 18 + Math.cos(i) * 20, 16 + Math.sin(i) * 20); await page.waitForTimeout(1300); const q = await api(page, (g) => { const p = g.inspect().walk!.stage.paint; return [p.calls, p.tris]; }); calls = Math.max(calls, q[0]!); tris = Math.max(tris, q[1]!); }
  const h1 = await heap(); console.log(`walk: heap ${h0.toFixed(1)} → ${h1.toFixed(1)} MB, ${calls} draws, ${Math.round(tris / 1000)}k triangles, script ${(await api(page, (g) => g.inspect().frame)).toFixed(1)} ms`); expect(h1 - h0).toBeLessThan(10); expect(calls).toBeLessThan(520); expect(tris).toBeLessThan(700_000);
});

// ---- What there is to play with -------------------------------------------------
type Toy = Feet & { mode: string; streak: number; beat: number; deed: { k: string } | null; cargo: { id: number; place: number; crates: number; t: number; par: number; good: string } | null; path: [number, number][] | null; rig: { x: number; y: number; yaw: number; speed: number; park(x: number, y: number, yaw: number): void; step: (...a: unknown[]) => number }; cat: { x: number; y: number; mode: string }; parcel: { x: number; y: number; z: number } | null; drift: { gone: boolean } | null; wind: number; drive(dt: number): void; around(dt: number): void; glide(dt: number): void; aim(dt: number): void };
const ready = (s: State): void => { big(s); s.stock.planks = 1e6; s.orders = [{ id: 1, good: 'planks', qty: 10, place: 3, pay: 5000, ideas: 40 }]; s.nextOrder = 2; s.town = 4; s.raised = [0, 1, 2, 4]; };

test('striking at the right moment pays more and builds a streak @both', async ({ page, isMobile }) => {
  await enter(page); await expect(page.locator('[data-beat]')).toBeVisible();
  const strike = async (phase: number) => { await api(page, (g, p: number) => { const w = g.inspect().walk as unknown as Toy; w.beat = Math.ceil(w.beat / Math.PI + 1) * Math.PI + p; document.querySelector('[data-act]')!.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 9, bubbles: true, cancelable: true })); document.querySelector('[data-act]')!.dispatchEvent(new PointerEvent('pointerup', { pointerId: 9, bubbles: true })); }, phase); await page.waitForTimeout(320); };
  for (let i = 0; i < 9; i++) await strike(0); const a = await api(page, (g) => [g.s.stats.perfect, g.s.stats.streak, g.s.stock.planks + g.s.pile.planks, g.s.feats.length]); expect(a[0]).toBe(9); expect(a[1]).toBe(9); expect(a[2]!).toBeGreaterThan(50); expect(a[3]).toBeGreaterThan(0); await expect(page.locator('[data-beat] b')).toHaveText('×9');
  await strike(Math.PI / 2); expect(await api(page, (g) => (g.inspect().walk as unknown as Toy).streak)).toBe(0); expect(await api(page, (g) => g.s.stats.perfect)).toBe(9); if (isMobile) await expect(page.locator('[data-jump]')).toBeVisible();
});

test('an order is driven to every place of the town, on time and in one piece', async ({ page }) => {
  test.setTimeout(150_000); await enter(page, { state: game(ready) }); await stand(page, 22.9, 31, 22.9, 29.8); await expect(act(page)).toContainText('Take the order'); await page.locator('[data-walk]').focus(); await page.keyboard.press('e'); await expect(page.locator('[data-trip]')).toBeVisible(); expect(await api(page, (g) => g.inspect().walk!.target)).toBeNull();
  const log = await api(page, (g) => {
    const w = g.inspect().walk as unknown as Toy; w.stop(); const out: string[] = [];
    (w as unknown as { stage: { trucks: unknown[] } }).stage.trucks.length = 0;
    for (let place = 0; place < 24; place++) {
      g.s.raised = Array.from({ length: 24 }, (_, i) => i).filter((i) => i !== place); g.s.town = 23; g.s.stock.planks = 1e6; g.s.orders = [{ id: 1000 + place, good: 'planks', qty: 10, place, pay: 100, ideas: 1 }]; w.cargo = null; w.rig.park(22.9, 29.8, 0.35); (w as unknown as { load(): void }).load(); if (!w.cargo) { out.push(`${place}: not loaded`); continue; }
      const before = g.s.stats.drives, par = (w.cargo as { par: number }).par; let t = 0, crates = 5;
      // Drives like someone who looks a little ahead along the lights.
      for (; t < 90 && w.cargo; t += 1 / 30) { const way = w.path!; let left = 1.7, tx = way.at(-1)![0], ty = way.at(-1)![1]; for (let i = 1; i < way.length; i++) { const a = way[i - 1]!, b = way[i]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l >= left) { tx = a[0] + ((b[0] - a[0]) * left) / l; ty = a[1] + ((b[1] - a[1]) * left) / l; break; } left -= l; } const e = Math.atan2(Math.sin(Math.atan2(ty - w.rig.y, tx - w.rig.x) - w.rig.yaw), Math.cos(Math.atan2(ty - w.rig.y, tx - w.rig.x) - w.rig.yaw)), end = way.at(-1)!, near = Math.hypot(end[0] - w.rig.x, end[1] - w.rig.y); w.keys.clear(); if (e > 0.08) w.keys.add('KeyD'); if (e < -0.08) w.keys.add('KeyA'); const want = Math.abs(e) > 0.7 ? 1.4 : near < 4 ? 1.8 : 4.2; if (w.rig.speed < want) w.keys.add('KeyW'); else if (w.rig.speed > want + 0.5) w.keys.add('KeyS'); crates = (w.cargo as { crates: number }).crates; w.drive(1 / 30); }
      if (g.s.stats.drives !== before + 1) out.push(`${place}: never arrived, at ${w.rig.x.toFixed(1)},${w.rig.y.toFixed(1)}`); else if (t > par * 1.15) out.push(`${place}: ${t.toFixed(0)} s of ${par}`); else if (crates < 4) out.push(`${place}: ${crates} crates`);
    }
    w.keys.clear(); w.start(); return out;
  }); expect(log).toEqual([]);
  const s = await api(page, (g) => [g.s.stats.drives, g.s.stats.fast, g.s.stats.clean]); console.log(`trips: ${s.join()}`); expect(s[0]).toBe(24); expect(s[1]!).toBeGreaterThan(20); expect(s[2]!).toBeGreaterThan(15);
  await expect(act(page)).toContainText('Back to the yard'); await page.keyboard.press('q'); await expect.poll(() => api(page, (g) => (g.inspect().walk as unknown as Toy).mode)).toBe('feet'); await page.waitForTimeout(400); const d = await api(page, (g) => { const w = g.inspect().walk as unknown as Toy; return [Math.hypot(w.x - w.rig.x, w.y - w.rig.y), w.blocks.filter((b) => b.z > 0.3 && w.x > b.x0 && w.x < b.x1 && w.y > b.y0 && w.y < b.y1).length]; }); expect(d[0]!).toBeLessThan(2.5); expect(d[1]).toBe(0);
});

test('driving pays more than handing over from the list', async ({ page }) => {
  await enter(page, { state: game((s) => { ready(s); s.money = 0; for (const id of buildingIds) s.plants[id].crew = 0; }) }); const pay = await api(page, (g) => { const w = g.inspect().walk as unknown as Toy; g.s.orders = [{ id: 77, good: 'planks', qty: 10, place: 3, pay: 5000, ideas: 40 }]; w.stop(); (w as unknown as { board(): void }).board(); const before = g.s.money, ideas = g.s.ideas; const p = w.path!.at(-1)!; w.rig.park(p[0], p[1], 0); w.drive(0.02); w.start(); return [g.s.money - before, g.s.ideas - ideas, g.s.town]; }); expect(pay).toEqual([10000, 80, 5]); await expect(page.locator('[data-toast]')).toContainText('Perfect delivery');
});

test('the cableway carries people, and jumping off is allowed', async ({ page }) => {
  await enter(page, { state: game(big) }); 
  const r = await api(page, (g) => { const w = g.inspect().walk as unknown as Toy & { own(d: unknown): boolean; keys: Set<string> }; w.stop(); w.stand(8.2, 22.2, 8, 20); const out: unknown[] = [w.own({ k: 'ride', from: 'sawmill', to: 'joinery' })]; let top = 0, n = 0; for (; n < 4000 && w.mode === 'ride'; n++) { w.glide(0.02); top = Math.max(top, w.z); } out.push(top, n * 0.02, w.mode, w.z, g.s.stats.rides); w.own({ k: 'ride', from: 'sawmill', to: 'joinery' }); for (let i = 0; i < 120; i++) w.glide(0.02); w.keys.add('Space'); w.glide(0.02); w.keys.clear(); const high = w.z; for (let i = 0; i < 200; i++) w.move(0.02); out.push(high, w.z, g.s.stats.rides); w.start(); return out; }) as [boolean, number, number, string, number, number, number, number, number];
  expect(r[0]).toBe(true); expect(r[1]).toBeGreaterThan(3); expect(r[2]).toBeGreaterThan(2); expect(r[2]).toBeLessThan(25); expect(r[3]).toBe('feet'); expect(r[4]).toBe(0); expect(r[5]).toBe(1); expect(r[6]).toBeGreaterThan(1.5); expect(r[7]).toBeLessThan(1.5); expect(r[8]).toBe(1);
});

test('the balloon leaves a parcel within reach, and the cat can be petted', async ({ page }) => {
  await enter(page, { state: game(big) }); const p = await api(page, (g) => { const w = g.inspect().walk as unknown as Toy; w.stop(); w.wind = 0; for (let i = 0; i < 4000 && !(w.parcel && w.parcel.z < 0.4); i++) w.around(0.02); w.start(); return w.parcel ? [w.parcel.x, w.parcel.y] : null; }); expect(p).not.toBeNull();
  await stand(page, p![0]! + 0.6, p![1]!, p![0]!, p![1]!); await expect(act(page)).toContainText('parcel'); const before = await api(page, (g) => g.s.money + g.s.ideas); await page.locator('[data-walk]').focus(); await page.keyboard.press('e'); await expect.poll(() => api(page, (g) => g.s.stats.parcels)).toBe(1); expect(await api(page, (g) => g.s.money + g.s.ideas)).toBeGreaterThan(before);
  await api(page, (g) => { const w = g.inspect().walk as unknown as Toy; w.stand(w.cat.x - 0.5, w.cat.y, w.cat.x, w.cat.y); w.cat.mode = 'sit'; }); await expect(act(page)).toContainText('Pet the cat'); await page.keyboard.press('e'); await expect.poll(() => api(page, (g) => g.s.stats.pets)).toBe(1); expect(await api(page, (g) => (g.inspect().walk as unknown as Toy).cat.mode)).toBe('lead');
});

test('the feats are listed with their progress @both', async ({ page }) => { await enter(page, { state: game((s) => { s.stats.perfect = 40; s.feats = ['perfect-10']; }) }); await page.locator('[data-tool="company"]').click(); await expect(page.locator('.ie-feats li')).toHaveCount(18); await expect(page.locator('.ie-feats li').first()).toContainText('40'); expect(await page.evaluate(() => { const e = document.querySelector('.ie-scroll')!; return e.scrollWidth <= e.clientWidth + 1; })).toBe(true); });
for (const [w, h] of [[360, 740], [844, 390], [1280, 720]] as const) test(`at the wheel nothing overlaps at ${w}×${h}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h }); await enter(page, { locale: 'es', state: game(ready) }); await api(page, (g) => (g.inspect().walk as unknown as { board(): void }).board()); await expect(page.locator('[data-trip]')).toBeVisible(); await page.waitForTimeout(500);
  expect(await page.evaluate(() => { const q = ['.ie-top', '.ie-gear', '.ie-mode', '.ie-trip', '[data-act]', '[data-board]', '.ie-tools', '[data-toast]'].map((s) => [s, document.querySelector<HTMLElement>(s)!] as const).filter(([, e]) => e.getClientRects().length).map(([s, e]) => [s, e.getBoundingClientRect()] as const), bad: string[] = []; for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) { const [a, x] = q[i]!, [b, y] = q[j]!; if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 2 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 2) bad.push(`${a} over ${b}`); } return bad; })).toEqual([]);
});
void A;
