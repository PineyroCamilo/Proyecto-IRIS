import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { buildingIds, makerIds, techIds, type BuildingId } from '../../src/apps/industrial-empire/core/data';
import { hireCost, levelCost, levelsCost, maxLevel, slotsOf } from '../../src/apps/industrial-empire/core/economy';
import { serialize } from '../../src/apps/industrial-empire/core/save';
import { newState, type State } from '../../src/apps/industrial-empire/core/state';

const PATH = '/apps/industrial-empire/', A = 'iris:industrial-empire:a', B = 'iris:industrial-empire:b', H = 36e5;
type Peek = { s: State; inspect(): { state: State; frame: number; trucks: number; screen(id: string): [number, number] }; scene: { cam: { x: number; y: number; z: number } } };
declare global { interface Window { industrialEmpire: Peek; audios: number } }

/** A game already under way, as if saved `ago` milliseconds before. */
function game(change: (s: State) => void = () => {}, ago = 0): State { const t = Date.now() - ago, s = newState(t, 7); s.stats.taps = 20; s.tut = { step: 99, n: 0, skipped: true }; s.camp.step = 99; change(s); s.seen = s.high = t; return s; }
const big = (s: State): void => {
  for (const id of buildingIds) { const p = s.plants[id]; p.level = Math.min(60, maxLevel(id)); p.crew = slotsOf(id, p.level); if (makerIds.includes(id as never)) p.belt = true; }
  s.tech = techIds.slice(0, 20); s.links = ['sawmill-joinery', 'mine-foundry', 'foundry-machineshop', 'foundry-cableworks']; s.money = 1e12; s.ideas = 1e6; s.town = 14; s.raised = [0, 1, 2, 3, 4, 5, 6, 7]; s.stats.hired = 60; s.earned = 3e12; s.total = 3e12;
};
/** Puts a save in place before the first load only, so that reloads are real. */
async function enter(page: Page, o: { locale?: string; state?: State; raw?: Record<string, string> } = {}): Promise<void> {
  const data = o.raw ?? (o.state ? { [A]: serialize(o.state) } : {});
  await page.addInitScript((d) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); localStorage.setItem('iris:industrial-empire:settings', JSON.stringify({ foot: false })); for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v); }, data);
  await page.goto(`/${o.locale ?? 'en'}${PATH}`); await page.locator('[data-ie][data-booted]').waitFor();
}
const state = (page: Page): Promise<State> => page.evaluate(() => window.industrialEmpire.s);
async function tapOn(page: Page, id: BuildingId, touch = false): Promise<void> { const [x, y] = await page.evaluate((b) => window.industrialEmpire.inspect().screen(b), id); if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); }
const sheet = (page: Page) => page.locator('.ie-sheet');
const tool = async (page: Page, id: string): Promise<void> => { if (id === 'settings' && await sheet(page).isVisible()) await page.locator('[data-close]').click(); await page.locator(`[data-tool="${id}"]`).click(); };
const press = (page: Page, key: string) => page.locator(`[data-key="${key}"]`).click();

test('after the first steps, the story goes on mission by mission, with works to hand over @both', async ({ page }) => {
  await enter(page, { state: game((s) => { s.camp.step = 3; Object.assign(s.plants.sawmill, { level: 60, crew: 3, belt: true }); Object.assign(s.plants.kiln, { level: 30, crew: 2, belt: true }); s.plants.dock.level = 24; s.money = 1e5; }) });
  const card = page.locator('[data-lesson]'), step = () => page.locator('[data-ie]').getAttribute('data-step');
  await expect(card).toContainText('Chapter 1: The first yard · 4 of 6'); await expect(card).toContainText('Loading yard to level 25'); await expect(card.locator('[data-lcount]')).toHaveText('24 / 25');
  const money = (await state(page)).money; await page.evaluate(() => { window.industrialEmpire.s.plants.dock.level = 25; });
  await expect(card).toHaveAttribute('data-done', ''); await expect.poll(step, { timeout: 10_000 }).toBe('m5'); expect((await state(page)).money).toBeGreaterThan(money + 100);
  await page.evaluate(() => { const s = window.industrialEmpire.s; s.plants.joinery.level = 25; s.plants.joinery.crew = 1; }); await expect.poll(step, { timeout: 10_000 }).toBe('m6');
  await expect(card).toContainText('The town fence'); const give = card.locator('[data-give]');
  await page.evaluate(() => { const s = window.industrialEmpire.s; s.stock.planks = 1000; s.stock.bricks = 0; s.policy.planks = 'keep'; });
  await expect(give).toContainText('Hand over:'); await give.click(); expect((await state(page)).camp.got.planks).toBeGreaterThanOrEqual(1000);
  await expect(card.locator('[data-lcount]')).not.toHaveText('0 %');
  await page.evaluate(() => { const s = window.industrialEmpire.s; s.stock.planks = 1e9; s.stock.bricks = 1e9; }); await give.click();
  await expect(page.locator('[data-toast]')).toContainText('Chapter 1 complete', { timeout: 10_000 }); await expect.poll(step, { timeout: 10_000 }).toBe('m7'); await expect(card).toContainText('Chapter 2: The workshop');
  await card.locator('[data-lskip]').click(); await expect(card.locator('[data-lhow]')).toBeHidden(); await expect(card.locator('[data-lskip]')).toHaveAttribute('aria-expanded', 'false');
  const r = await new AxeBuilder({ page }).include('[data-lesson]').analyze(); expect(r.violations).toEqual([]);
});

test('on the map, the first steps teach and pay too @both', async ({ page, isMobile }) => {
  test.setTimeout(150_000); const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await enter(page); const lesson = () => page.locator('[data-ie]').getAttribute('data-step'), next = (id: string) => expect.poll(lesson, { timeout: 20_000 }).toBe(id);
  await expect(page.locator('[data-lesson]')).toBeVisible(); await expect(page.locator('dialog')).toHaveCount(0); const seen = new Set<string>(), end = Date.now() + 120_000;
  while (Date.now() < end) {
    const id = (await lesson()) ?? ''; seen.add(id); if (id === 'kiln') break;
    const panel = async (b: string) => { await tool(page, 'plant'); await press(page, b); };
    if (['look', 'walk', 'strike', 'streak'].includes(id) && await sheet(page).isVisible()) await page.locator('[data-close]').click();
    if (await page.locator('[data-lstay]').isVisible()) await page.locator('[data-lstay]').click();
    else if (id === 'work' || id === 'sell' && !(await page.locator('[data-sell]').isVisible())) { if (await sheet(page).isVisible()) await page.locator('[data-close]').click(); await tapOn(page, 'sawmill', isMobile); await page.waitForTimeout(240); }
    else if (id === 'sell') await page.locator('[data-sell]').click();
    else if (id === 'hire') { await panel('sawmill'); const b = page.locator('.ie-sheet [data-key="hire"]'); if (!(await b.count())) await page.waitForTimeout(300); else if ((await b.getAttribute('aria-disabled')) === 'false') await b.click(); else { await page.locator('[data-close]').click(); for (let i = 0; i < 6; i++) { await tapOn(page, 'sawmill', isMobile); await page.waitForTimeout(240); } await page.locator('[data-sell]').click(); } }
    else if (id === 'dock') { if (await sheet(page).isVisible()) await page.locator('[data-close]').click(); await panel('dock'); const b = page.locator('.ie-sheet [data-key="build"]'); if (await b.isVisible() && (await b.getAttribute('aria-disabled')) === 'false') await b.click(); else { if (await sheet(page).isVisible()) await page.locator('[data-close]').click(); for (let i = 0; i < 6; i++) { await tapOn(page, 'sawmill', isMobile); await page.waitForTimeout(240); } if (await page.locator('[data-sell]').isVisible()) await page.locator('[data-sell]').click(); } }
    else await page.waitForTimeout(200);
  }
  await next('kiln'); expect([...seen]).toEqual(expect.arrayContaining(['look', 'walk', 'work', 'strike', 'streak', 'sell', 'hire', 'dock']));
  const s = await state(page); expect(s.plants.dock.level).toBe(1); expect(s.stats.hired).toBe(1); expect(s.tut.step).toBe(8); expect(errors).toEqual([]);
});

test('buying, hiring, belts and cableways cost what they say and change the plant', async ({ page }) => {
  const st = game((s) => { s.plants.sawmill = { level: 9, crew: 1, belt: false }; s.plants.joinery = { level: 5, crew: 1, belt: true }; s.plants.dock.level = 1; s.plants.kiln.level = 1; s.tech = ['handling']; s.money = 1e6; s.policy.planks = 'keep'; s.policy.furniture = 'keep'; });
  await enter(page, { state: st }); await tapOn(page, 'sawmill'); await expect(page.locator('.ie-title')).toHaveText('Sawmill');
  let before = (await state(page)).money;
  await press(page, 'up'); await expect(page.locator('.ie-kicker')).toContainText('10'); expect(before - (await state(page)).money).toBe(levelCost(st, 'sawmill', 9));
  await expect(page.locator('[data-say]')).not.toBeEmpty();
  st.plants.sawmill.level = 10; before = (await state(page)).money; await press(page, 'step10'); await press(page, 'up'); expect(before - (await state(page)).money).toBe(levelsCost(st, 'sawmill', 10));
  before = (await state(page)).money; await press(page, 'hire'); expect((await state(page)).plants.sawmill.crew).toBe(2); expect(before - (await state(page)).money).toBe(hireCost(st));
  await press(page, 'belt'); expect((await state(page)).plants.sawmill.belt).toBe(true); await expect(page.locator('[data-key="belt"]')).toHaveCount(0);
  const planks = (await state(page)).stock.planks; await page.waitForTimeout(1500); expect((await state(page)).stock.planks).toBeGreaterThan(planks);
  await tapOn(page, 'joinery'); await press(page, 'link-sawmill-joinery'); expect((await state(page)).links).toEqual(['sawmill-joinery']);
  await page.waitForTimeout(1200); expect((await state(page)).stats.made.furniture).toBeGreaterThan(0);
});

test('a button that can’t be paid does nothing', async ({ page }) => { await enter(page, { state: game((s) => { s.money = 3; }) }); await tool(page, 'plant'); await press(page, 'sawmill'); const up = page.locator('[data-key="up"]'); await expect(up).toHaveAttribute('aria-disabled', 'true'); await up.click({ force: true }); const s = await state(page); expect(s.plants.sawmill.level).toBe(1); expect(s.money).toBe(3); });

test('orders, research and the store', async ({ page }) => {
  await enter(page, { state: game((s) => { big(s); s.tech = ['blades', 'handling']; s.links = []; s.stock.planks = 500; s.orders = [{ id: 1, good: 'planks', qty: 100, place: 9, pay: 5000, ideas: 40 }]; s.nextOrder = 2; }) });
  const before = await state(page); await tool(page, 'orders'); await press(page, `o-${before.orders[0]!.id}`); let s = await state(page); expect(s.stats.orders).toBe(before.stats.orders + 1); expect(s.raised).toContain(9); expect(s.orders.some((o) => o.id === before.orders[0]!.id)).toBe(false);
  await tool(page, 'research'); await press(page, 't-metallurgy'); s = await state(page); expect(s.tech).toContain('metallurgy');
  await tool(page, 'store'); await press(page, 'steel-keep'); s = await state(page); expect(s.policy.steel).toBe('keep'); await expect(page.locator('[data-key="steel-keep"]')).toBeFocused();
});

test('handing over the park asks first and keeps what is learnt', async ({ page }) => {
  await enter(page, { state: game(big) }); await tool(page, 'company'); await expect(page.locator('[data-key="found"]')).toHaveAttribute('aria-disabled', 'true');
  await page.locator('[data-key="f-metal"]').check({ force: true }); await press(page, 'found'); const d = page.locator('dialog'); await expect(d).toBeVisible(); await d.locator('button').nth(1).click(); expect((await state(page)).parks).toBe(0);
  await press(page, 'found'); await page.locator('dialog button').first().click(); const s = await state(page); expect(s.parks).toBe(1); expect(s.patents).toBeGreaterThan(8); expect(s.vocation).toBe('metal'); expect(s.plants.foundry.level).toBe(0); expect(s.town).toBe(14);
  await tool(page, 'company'); await press(page, 'l-craft'); expect((await state(page)).lines.craft).toBe(1); await page.reload(); await page.locator('[data-booted]').waitFor(); expect((await state(page)).parks).toBe(1);
});

test('saves on its own and opens as it was @both', async ({ page }) => {
  await enter(page, { state: game((s) => { s.plants.sawmill.level = 4; s.money = 500; }) }); await page.evaluate(() => { window.industrialEmpire.s.money = 4321; }); await page.waitForTimeout(10_800);
  const kept = await page.evaluate((k) => k.map((x) => localStorage.getItem(x)?.slice(0, 4)), [A, B]); expect(kept).toEqual(['IE6.', 'IE6.']);
  await page.evaluate(() => { window.industrialEmpire.s.money = 9876; }); await page.reload(); await page.locator('[data-booted]').waitFor(); expect((await state(page)).money).toBe(9876); expect((await state(page)).plants.sawmill.level).toBe(4);
});

test.describe('coming back', () => {
  const busy = (s: State) => { s.plants.sawmill = { level: 30, crew: 3, belt: true }; s.plants.dock.level = 25; };
  test('says what was made and pays only the hours that count @both', async ({ page }) => {
    await enter(page, { state: game(busy, 20 * H) }); const d = page.locator('dialog'); await expect(d).toBeVisible(); await expect(d).toContainText('20 h'); await expect(d).toContainText('4 h'); await expect(d.locator('.ie-haul li')).toHaveCount(1);
    const s = await state(page); expect(s.money).toBeGreaterThan(1000); await d.locator('button').click(); await expect(d).toHaveCount(0);
    await page.reload(); await page.locator('[data-booted]').waitFor(); await expect(page.locator('dialog')).toHaveCount(0); expect((await state(page)).money).toBeLessThan(s.money * 1.1);
  });
  test('moving the clock doesn’t pay twice', async ({ page }) => {
    await enter(page, { state: game(busy, 10 * H) }); const money = (await state(page)).money; await page.locator('dialog button').click();
    for (const ahead of [3, -5, 3, -900, 2.9]) { await page.clock.setSystemTime(Date.now() + ahead * H); await page.reload(); await page.locator('[data-booted]').waitFor(); }
    const s = await state(page); expect(s.money).toBeGreaterThan(money * 1.5); expect(s.money).toBeLessThan(money * 1.95);
  });
  test('nobody working makes nothing, and it says so', async ({ page }) => { await enter(page, { state: game((s) => { s.plants.sawmill.level = 3; }, 5 * H) }); await expect(page.locator('dialog')).toBeVisible(); await expect(page.locator('dialog .ie-haul')).toHaveCount(0); expect((await state(page)).money).toBe(0); });
});

test.describe('when a save goes wrong', () => {
  const good = () => serialize(game((s) => { s.money = 777; s.stats.played = 50; }));
  test('one broken copy: the other opens', async ({ page }) => { await enter(page, { raw: { [A]: good(), [B]: 'IE4.AAAA.zzz' } }); await expect(page.locator('dialog')).toBeVisible(); expect((await state(page)).money).toBe(777); });
  test('both broken: a new game, and the text is kept', async ({ page }) => { await enter(page, { raw: { [A]: '{"old":1}', [B]: good().slice(0, 90) } }); await expect(page.locator('dialog')).toBeVisible(); expect((await state(page)).plants.sawmill.level).toBe(1); await page.locator('dialog button').click(); await tool(page, 'settings'); await page.locator('[data-key="lost"]').click(); await expect(page.locator('.ie-more textarea')).not.toBeEmpty(); });
  test('without storage it can still be played, and warns', async ({ page }) => { await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } }); HTMLCanvasElement.prototype.getContext = ((o) => function (this: HTMLCanvasElement, k: string, ...a: unknown[]) { return k === 'webgl2' ? null : (o as (...q: unknown[]) => unknown).call(this, k, ...a); })(HTMLCanvasElement.prototype.getContext) as never; }); await page.goto(`/en${PATH}`); await page.locator('[data-booted]').waitFor(); await tapOn(page, 'sawmill'); await page.waitForTimeout(400); expect((await state(page)).stats.taps).toBeGreaterThan(0); });
});

test('export, start again and import @both', async ({ page }) => {
  await enter(page, { state: game((s) => { s.money = 5555; s.plants.sawmill.level = 8; }) }); await tool(page, 'settings'); await press(page, 'exp'); const text = await page.locator('.ie-sheet textarea').inputValue(); expect(text).toMatch(/^IE6\./);
  const [file] = await Promise.all([page.waitForEvent('download'), press(page, 'file')]); expect(file.suggestedFilename()).toMatch(/^industrial-empire-.*\.txt$/);
  await press(page, 'reset'); const go = page.locator('[data-key="wipe"]'); await expect(go).toHaveAttribute('aria-disabled', 'true'); await go.click({ force: true }); expect((await state(page)).money).toBe(5555);
  const word = page.locator('[data-key="word"]'), label = (await word.getAttribute('aria-label'))!; await word.fill(label.match(/\b[A-Z]{4,}\b/)![0].toLowerCase()); await go.click(); expect((await state(page)).money).toBe(0); await page.reload(); await page.locator('[data-booted]').waitFor(); expect((await state(page)).plants.sawmill.level).toBe(1);
  await tool(page, 'settings'); await press(page, 'imp'); await page.locator('[data-key="area"]').fill('nonsense'); await press(page, 'load'); await expect(page.locator('.ie-error')).not.toBeEmpty(); expect((await state(page)).money).toBe(0);
  await page.locator('[data-key="area"]').fill(text); await press(page, 'load'); expect((await state(page)).money).toBe(5555); expect((await state(page)).plants.sawmill.level).toBe(8);
});

test('a second tab takes over without losing anything', async ({ page, context }) => {
  await enter(page, { state: game((s) => { s.money = 50; }) }); await page.evaluate(() => { window.industrialEmpire.s.money = 60; }); await page.waitForTimeout(300);
  const two = await context.newPage(); await two.goto(`/en${PATH}`); await two.locator('[data-booted]').waitFor(); await expect(page.locator('dialog')).toBeVisible();
  await two.waitForTimeout(500); expect((await state(two)).money).toBe(60); await two.evaluate(() => { window.industrialEmpire.s.money = 90; }); await page.locator('dialog button').click(); await expect(two.locator('dialog')).toBeVisible(); await page.waitForTimeout(500); expect((await state(page)).money).toBe(90);
});

test('the view moves with mouse, wheel and keys', async ({ page }) => {
  await enter(page, { state: game(big) }); const cam = () => page.evaluate(() => { const { x, y, z } = window.industrialEmpire.scene.cam; return { x, y, z }; });
  const a = await cam(); await page.mouse.move(600, 500); await page.mouse.down(); await page.mouse.move(400, 420, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(700); const b = await cam(); expect(b.x).toBeGreaterThan(a.x + 50); await expect(sheet(page)).toBeHidden();
  await page.mouse.wheel(0, -600); await page.waitForTimeout(500); const c = await cam(); expect(c.z).toBeGreaterThan(b.z * 1.1);
  await page.locator('[data-map]').focus(); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(400); expect((await cam()).x).toBeLessThan(c.x); await page.keyboard.press('-'); await page.waitForTimeout(400); expect((await cam()).z).toBeLessThan(c.z);
});

test('fingers drag and pinch, and a drag isn’t a tap @phone', async ({ page }) => {
  await enter(page, { state: game(big) }); const cam = () => page.evaluate(() => { const { x, z } = window.industrialEmpire.scene.cam; return { x, z }; }), taps = (await state(page)).stats.taps, cdp = await page.context().newCDPSession(page);
  const touch = (type: string, p: number[][]) => cdp.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: p.map(([x, y], id) => ({ x: x!, y: y!, id })) });
  const a = await cam(); await touch('touchStart', [[300, 400]]); for (let i = 1; i <= 8; i++) await touch('touchMove', [[300 - i * 20, 400]]); await touch('touchEnd', []); await page.waitForTimeout(700); const b = await cam(); expect(b.x).toBeGreaterThan(a.x + 60); expect((await state(page)).stats.taps).toBe(taps); await expect(sheet(page)).toBeHidden();
  await touch('touchStart', [[180, 400], [230, 400]]); for (let i = 1; i <= 8; i++) await touch('touchMove', [[180 - i * 10, 400], [230 + i * 10, 400]]); await touch('touchEnd', []); await page.waitForTimeout(400); expect((await cam()).z).toBeGreaterThan(b.z * 1.4); expect(await page.evaluate(() => visualViewport!.scale)).toBe(1);
});

test.describe('fits any screen', () => {
  for (const [w, h] of [[320, 568], [360, 740], [412, 915], [568, 320], [844, 390], [768, 1024], [1024, 768], [1280, 720], [1920, 1080]] as const) test(`${w}×${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h }); await enter(page, { locale: w < 400 ? 'es' : 'en', state: game(big) });
    for (const id of ['', 'plant', 'store', 'research', 'orders', 'company', 'settings', 'foundry']) {
      if (id === 'foundry') { await tool(page, 'plant'); await press(page, id); } else if (id) await tool(page, id);
      const r = await page.evaluate(() => {
        const W = innerWidth, H = innerHeight, bad: string[] = []; if (document.documentElement.scrollWidth > W || document.documentElement.scrollHeight > H) bad.push('page scrolls');
        const body = document.querySelector('.ie-scroll')!; if (body.scrollWidth > body.clientWidth + 1) bad.push('sheet overflows');
        for (const b of document.querySelectorAll<HTMLElement>('[data-ie] button, [data-ie] a')) { if (!b.offsetParent) continue; const q = b.getBoundingClientRect(); if (!q.width) continue; if (q.left < -1 || q.right > W + 1) bad.push(`out: ${b.textContent}`); if (Math.max(q.height, q.width) < 40 || Math.min(q.height, q.width) < 24) bad.push(`small: ${b.textContent} ${q.width}×${q.height}`); if (b.matches('.ie-buy, .ie-plain, [data-tool]') && (q.height < 43 || b.scrollWidth > b.clientWidth + 1)) bad.push(`tight: ${b.textContent} ${q.width}×${q.height}`); }
        return bad;
      }); expect(r, id).toEqual([]);
    }
    const c = await page.evaluate(() => { const k = document.querySelector('[data-map]')!.getBoundingClientRect(), s = document.querySelector<HTMLElement>('.ie-sheet')!.getBoundingClientRect(); return { all: k.width * k.height, sheet: s.width * s.height }; }); expect(c.sheet / c.all, 'the factory is still in view').toBeLessThan(0.7);
  });
});

for (const locale of ['en', 'zh-hans', 'hi', 'es', 'ar']) test(`reads well and passes axe in ${locale} @both`, async ({ page }) => {
  await enter(page, { locale, state: game(big) }); expect(await page.evaluate(() => document.documentElement.dir || 'ltr')).toBe(locale === 'ar' ? 'rtl' : 'ltr');
  for (const id of ['', 'plant', 'store', 'research', 'orders', 'company', 'settings']) { if (id) await tool(page, id); const r = await new AxeBuilder({ page }).analyze(); expect(r.violations.map((v) => `${id}: ${v.id} ${v.nodes[0]?.html.slice(0, 120)}`)).toEqual([]); const t = await page.locator('[data-ie]').innerText(); expect(t).not.toMatch(/undefined|NaN|\{\w+\}|OP-0/); }
  expect(await page.evaluate(() => [...document.querySelectorAll('.ie-scroll')].some((e) => e.scrollWidth > e.clientWidth + 1) || document.documentElement.scrollWidth > innerWidth)).toBe(false);
});

test('it can be played with the keyboard', async ({ page }) => {
  await enter(page, { state: game((s) => { s.money = 1e4; }) }); await page.locator('[data-tool="plant"]').focus(); await page.keyboard.press('Enter'); await expect(page.locator('.ie-title')).toBeFocused();
  await page.locator('[data-key="sawmill"]').focus(); await page.keyboard.press('Enter'); await page.locator('[data-key="up"]').focus(); await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await expect(page.locator('[data-key="up"]')).toBeFocused(); expect((await state(page)).plants.sawmill.level).toBe(3); await page.keyboard.press('Escape'); await expect(sheet(page)).toBeHidden();
});

test('silent until asked, nothing from outside, no prices in real money', async ({ page }) => {
  const asked: string[] = []; page.on('request', (r) => { if (!r.url().startsWith('http://localhost:4396') && !/^(data|blob):/.test(r.url())) asked.push(r.url()); });
  await page.addInitScript(() => { window.audios = 0; const K = window.AudioContext; window.AudioContext = class extends K { constructor() { super(); window.audios++; } }; });
  await enter(page); await tapOn(page, 'sawmill'); await page.waitForTimeout(400); expect(await page.evaluate(() => window.audios)).toBe(0);
  await tool(page, 'settings'); await expect(page.locator('[data-key="set-sound"]')).not.toBeChecked(); await page.locator('[data-key="set-music"]').check({ force: true }); expect(await page.evaluate(() => window.audios)).toBe(1);
  await page.waitForTimeout(1500); await page.reload(); await page.locator('[data-booted]').waitFor(); expect(await page.evaluate(() => window.audios)).toBe(0); await page.mouse.click(640, 400); await expect.poll(() => page.evaluate(() => window.audios)).toBe(1);
  expect(asked).toEqual([]); expect(await page.context().cookies()).toEqual([]); expect(await page.content()).not.toMatch(/US\$|€|buy now|OP-00\d|adsbygoogle|gtag/i);
});

test.describe('care for the device', () => {
  const count = (page: Page) => page.evaluate(() => new Promise<number>((ok) => { const p = CanvasRenderingContext2D.prototype, o = p.setTransform; let n = 0, last = 0; const c = document.querySelector('[data-map]'); p.setTransform = function (this: CanvasRenderingContext2D, ...a: unknown[]) { if (this.canvas === c) { const t = performance.now(); if (t - last > 4) n++; last = t; } return (o as (...b: unknown[]) => void).apply(this, a); } as never; setTimeout(() => { p.setTransform = o; ok(n / 2); }, 2000); }));
  test('battery saving draws less, stillness almost nothing', async ({ page }) => {
    await enter(page, { state: game(big) }); await page.waitForTimeout(800); const full = await count(page); await tool(page, 'settings'); await page.locator('[data-key="set-battery"]').check({ force: true }); await page.locator('[data-close]').click(); await page.waitForTimeout(500); const low = await count(page);
    expect(full).toBeGreaterThan(10); expect(low).toBeLessThanOrEqual(Math.max(16, full * 0.8));
    await tool(page, 'settings'); await page.locator('[data-key="set-battery"]').uncheck({ force: true }); await page.locator('[data-key="set-motion"]').uncheck({ force: true }); await page.locator('[data-close]').click(); await page.waitForTimeout(800); expect(await count(page)).toBeLessThan(8);
  });
  test('reduced motion starts still', async ({ page }) => { await page.emulateMedia({ reducedMotion: 'reduce' }); await enter(page); await expect(page.locator('[data-ie]')).toHaveAttribute('data-still', ''); });
  test('a large plant running for a while stays light', async ({ page }) => {
    test.setTimeout(120_000); await enter(page, { state: game(big) }); await page.waitForTimeout(3000); const cdp = await page.context().newCDPSession(page); await cdp.send('HeapProfiler.enable');
    const heap = async () => { await cdp.send('HeapProfiler.collectGarbage'); return (await cdp.send('Runtime.getHeapUsage')).usedSize / 1e6; }, nodes = () => page.evaluate(() => document.querySelectorAll('*').length);
    const h0 = await heap(), n0 = await nodes(); for (let i = 0; i < 10; i++) { await tool(page, (['plant', 'store', 'research', 'orders', 'company'] as const)[i % 5]!); await page.waitForTimeout(2500); await page.locator('[data-zoom]').nth(i % 2).click(); } await page.locator('[data-close]').click(); await page.waitForTimeout(1000);
    const h1 = await heap(), frame = await page.evaluate(() => window.industrialEmpire.inspect().frame); console.log(`heap ${h0.toFixed(1)} → ${h1.toFixed(1)} MB, nodes ${n0} → ${await nodes()}, frame ${frame.toFixed(2)} ms`); expect(h1 - h0).toBeLessThan(8); expect(frame).toBeLessThan(25); expect((await state(page)).stats.played).toBeGreaterThan(25);
  });
});
