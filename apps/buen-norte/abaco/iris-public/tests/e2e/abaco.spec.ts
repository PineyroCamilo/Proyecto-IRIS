import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { calcText } from '../../src/apps/abaco/i18n';
import { casIds, toolIds } from '../../src/apps/abaco/ids';
import { localeIds } from '../../src/i18n/locales';

const errors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => { const log: string[] = []; errors.set(page, log); page.on('pageerror', (e) => log.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') log.push(m.text()); }); });
test.afterEach(({ page }) => { expect(errors.get(page)).toEqual([]); });
const open = async (page: Page, tool = '', locale = 'en') => { await page.goto(`/${locale}/apps/abaco/${tool ? `${tool}/` : ''}`); await page.waitForSelector('[data-booted]', { state: 'attached' }); };
const answer = (page: Page) => page.locator('[data-answer]');
const mode = (page: Page, m: string) => page.locator(`input[name=mode][value=${m}]`).check({ force: true });
const overflow = (page: Page) => page.evaluate(() => {
  const w = document.documentElement.clientWidth, out: string[] = [];
  if (document.documentElement.scrollWidth > w) out.push(`page ${document.documentElement.scrollWidth} > ${w}`);
  for (const el of document.querySelectorAll<HTMLElement>('.ca h1, .ca h2, .ca p, .ca label, .ca legend, .ca dt, .ca dd, .ca .link, .ca-number, .ca li a, .ca-keys button, .ca-panels button, .ca-add, .ca-spaces a')) {
    if (!el.checkVisibility() || el.closest('.sr, .lang-panel, .ca-scroll, dialog')) continue;
    const r = document.createRange(); r.selectNodeContents(el);
    const b = r.getBoundingClientRect();
    if (b.width > 1 && (b.left < -1 || b.right > w + 1)) out.push(`${el.className || el.tagName}: ${el.textContent!.trim().slice(0, 30)}`);
  }
  return out;
});

test('calculator: keys, keyboard, angles, history and errors', async ({ page }) => {
  await open(page, 'calculator');
  const tap = async (keys: string[]) => { for (const k of keys) await page.locator(`[data-key="${k}"]`).click(); };
  await tap(['1', '2', '×', '(', '3', '+', '4', ')', '=']);
  await expect(answer(page)).toHaveText('84');
  await tap(['+', '1', '6', '=']); // goes on from the result
  await expect(page.locator('[data-expression]')).toHaveValue('100');
  await tap(['7']); // a digit starts again
  await expect(page.locator('[data-expression]')).toHaveValue('7');
  await tap(['clear', 'sin(', '3', '0', ')']);
  await expect(answer(page)).toHaveText('0.5');
  await page.locator('input[name=angle][value=rad]').check({ force: true });
  await expect(answer(page)).toHaveText(/^≈\s*−0.988031624093$/);
  await tap(['clear', 'inv', 'asin(']);
  await expect(page.locator('[data-expression]')).toHaveValue('asin(');
  await tap(['del']);
  await expect(page.locator('[data-expression]')).toHaveValue('');
  await page.locator('[data-expression]').focus();
  await page.keyboard.type('0.1+0.2');
  await page.keyboard.press('Enter');
  await expect(answer(page)).toHaveText('0.3');
  await page.keyboard.press('Escape');
  await page.keyboard.type('5/0');
  await expect(page.locator('[data-general]')).toContainText('dividing by zero');
  await page.keyboard.press('Escape');
  await page.keyboard.type('2+');
  await expect(page.locator('[data-general]')).toBeEmpty(); // unfinished isn't wrong
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-general]')).toContainText('missing');
  await page.keyboard.press('Escape');
  await page.locator('[data-history] button').last().click();
  await expect(page.locator('[data-expression]')).toHaveValue('84');
  await page.keyboard.type('');
});

test('a tool recalculates, explains, refuses and resets', async ({ page }) => {
  await open(page, 'percentage');
  await expect(answer(page)).toHaveText('36');
  await page.locator('[name=whole]').fill('1,250');
  await expect(answer(page)).toHaveText('187.5');
  await expect(page.locator('[data-steps]')).toContainText('1,250');
  await mode(page, 'what');
  await expect(page.locator('[name=percent]')).toBeHidden();
  await page.locator('[name=whole]').fill('0');
  await expect(page.locator('#err-whole')).toContainText('dividing by zero');
  await expect(page.locator('[name=whole]')).toHaveAttribute('aria-invalid', 'true');
  await expect(answer(page)).toBeHidden();
  await page.locator('[name=whole]').fill('7');
  await expect(answer(page)).toHaveText(/≈\s*514.2857143/);
  await page.locator('[data-decimals]').selectOption('2');
  await expect(answer(page)).toHaveText(/≈\s*514.29/);
  await page.locator('[data-reset]').click();
  await expect(page.locator('[name=whole]')).toHaveValue('240');
  await page.locator('[data-sign=part]').click();
  await expect(page.locator('[name=part]')).toHaveValue('-36');
});

test('converts, swaps and lists every unit', async ({ page }) => {
  await open(page, 'length-converter');
  await page.locator('[name=value]').fill('1');
  await page.locator('[name=from]').selectOption('mi');
  await page.locator('[name=to]').selectOption('km');
  await expect(answer(page)).toContainText('1.609344');
  await page.locator('[data-swap]').click();
  await expect(page.locator('[name=from]')).toHaveValue('km');
  await expect(answer(page)).toContainText('0.6213711922');
  await expect(page.locator('[data-units] tbody tr')).toHaveCount(11);
});

test('money starts empty, fills an example and shows a schedule that ends at zero', async ({ page }) => {
  await open(page, 'loan-payment');
  await expect(page.locator('[name=rate]')).toHaveValue('');
  await expect(page.locator('.ca-waiting')).toBeVisible();
  await expect(page.locator('.ca-error:visible')).toHaveCount(0);
  await page.locator('[data-example]').click();
  await expect(answer(page)).toHaveText('322.67');
  await expect(page.locator('.ca-blank')).toBeHidden();
  await page.locator('[data-table] summary').click();
  await expect(page.locator('[data-table] tbody tr')).toHaveCount(36);
  await expect(page.locator('[data-table] tbody tr').last().locator('td').last()).toHaveText('0.00');
  await open(page, 'tax');
  await page.locator('[data-example]').click();
  await expect(answer(page)).toHaveText('220.00');
});

test('fractions, dates, shifts and lists', async ({ page }) => {
  await open(page, 'fractions');
  await expect(answer(page)).toHaveText('5/4');
  await open(page, 'date-difference');
  await page.locator('[name=start]').fill('2024-02-28');
  await page.locator('[name=end]').fill('2024-03-01');
  await expect(answer(page)).toHaveText('2 days');
  await page.locator('[name=inclusive]').check();
  await expect(answer(page)).toHaveText('3 days');
  await mode(page, 'add');
  await page.locator('[name=days]').fill('2');
  await expect(answer(page)).toContainText('March 1, 2024');
  await open(page, 'work-hours');
  await expect(answer(page)).toHaveText('12 hours');
  await page.locator('[data-add-shift]').click();
  await page.locator('[data-shift]').last().locator('[data-part=start]').fill('22:00');
  await page.locator('[data-shift]').last().locator('[data-part=end]').fill('06:30');
  await expect(answer(page)).toHaveText('20 hours, 30 minutes');
  await page.locator('[data-remove]').first().click();
  await expect(answer(page)).toHaveText('12 hours, 30 minutes');
  await page.locator('[name=pay]').fill('10');
  await expect(page.locator('[data-rows]')).toContainText('125.00');
  await open(page, 'statistics');
  await page.locator('[name=data]').fill('2 4 4 4 5 5 7 9');
  await mode(page, 'population');
  await expect(page.locator('[data-rows] > div').nth(1)).toContainText('2');
  await open(page, 'area');
  for (const v of await page.locator('[name=mode] option').evaluateAll((o) => o.map((x) => (x as HTMLOptionElement).value))) { await page.locator('[name=mode]').selectOption(v); await expect(answer(page), v).toBeVisible(); await expect(page.locator('[data-figure] svg'), v).toBeVisible(); await expect(page.locator('.ca-formula math:visible').first(), v).toBeVisible(); }
});

test.describe('regional numbers', () => {
  test.use({ locale: 'es-MX' });
  test('follow the reader, not only the language', async ({ page }) => {
    await open(page, 'percentage', 'es');
    await expect(page.locator('[data-numbers]')).toContainText('1,234.5');
    await page.locator('[name=whole]').fill('1,234.5');
    await page.locator('[name=percent]').fill('10');
    await expect(answer(page)).toHaveText('123.45');
  });
});

test('search filters by name, meaning and without accents', async ({ page }) => {
  await open(page, '', 'es');
  await page.locator('#ca-index').fill('iva');
  await expect(page.locator('.ca-chapters li:visible')).toHaveCount(1);
  await page.locator('#ca-index').fill('zzzz');
  await expect(page.locator('[data-none]')).toContainText('zzzz');
  await page.locator('[data-clear]').click();
  await expect(page.locator('.ca-chapters li:visible')).toHaveCount(toolIds.length + casIds.length + 3);
  await page.locator('#ca-index').fill('pitagoras');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/pythagorean-theorem/);
  await page.locator('[data-find]').click();
  await page.locator('#ca-q').fill('velocidad');
  await page.locator('dialog li:visible a').click();
  await expect(page).toHaveURL(/\/es\/apps\/abaco\/speed-converter\/$/);
});

test('navigation keeps the language, from the catalogue to each tool', async ({ page }) => {
  for (const id of localeIds) {
    await page.goto(`/${id}/products/?status=preview`);
    await page.locator('[data-slug=abaco] a').click();
    await page.locator(`.product-hero a[href="/${id}/apps/abaco/"]`).click();
    await expect(page.locator('.ca-index h1')).toHaveText(calcText[id].tagline);
    await page.locator('.ca-spaces a[href$="/calculators/"]').click();
    await page.locator('.ca-index .ca-chapters a[href$="/fractions/"]').click();
    await expect(page.locator('.ca-tool h1')).toHaveText(calcText[id].tools.fractions.name);
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex');
  }
  await page.locator('.ca .lang summary').click();
  await page.locator('.ca .lang-panel a[lang=es]').click();
  await expect(page).toHaveURL(/\/es\/apps\/abaco\/fractions\/$/);
});

test('figures stay on the device', async ({ page }) => {
  const sent: string[] = [];
  await open(page, 'percentage');
  page.on('request', (r) => { if (!/\/fonts\/|\/_astro\//.test(r.url())) sent.push(r.url()); });
  const seen = await page.evaluateHandle(() => { const list: unknown[] = []; document.addEventListener('iris:app', (e) => list.push((e as CustomEvent).detail)); return list; });
  await page.locator('[name=whole]').fill('987');
  await expect(answer(page)).toHaveText('148.05');
  expect(sent).toEqual([]);
  expect(await seen.jsonValue()).toEqual([{ app: 'abaco', name: 'calc_complete', tool: 'percentage' }]);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
});

test('chinese titles never mix typefaces', async ({ page }) => {
  const subset = new Set(readFileSync('scripts/fonts/zh-chars.txt', 'utf8'));
  const missing = new Set<string>();
  for (const t of ['', 'graph', 'geometry', 'data', 'algebra', 'calculus', 'calculators', 'converters', ...casIds, ...toolIds]) {
    await open(page, t, 'zh-hans');
    if (await page.locator('form [data-example]').count()) await page.locator('form [data-example]').click();
    const used = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.ca *')].filter((e) => /^"?(IRIS Serif|Iris Serif|Noto Serif)|Piazzolla/i.test(getComputedStyle(e).fontFamily) && !e.closest('math, input, select')).flatMap((e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent)).join(''));
    expect(used.length, t).toBeGreaterThan(5);
    for (const c of used) if (/[　-〿一-鿿＀-￯]/.test(c) && !subset.has(c)) missing.add(c);
  }
  expect([...missing]).toEqual([]);
});

for (const id of localeIds) test(`${id}: every tool fits a phone and a desktop, and passes axe`, async ({ page }) => {
  test.setTimeout(420_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const bad: string[] = [];
  for (const t of ['', 'graph', 'geometry', 'data', 'algebra', 'calculus', 'calculators', 'converters', ...casIds, ...toolIds]) {
    await open(page, t, id);
    if (await page.locator('form [data-example]').count()) await page.locator('form [data-example]').click();
    for (const [w, h] of [[320, 640], [390, 844], [768, 1024], [1024, 768], [1440, 900]]) {
      await page.setViewportSize({ width: w!, height: h! });
      for (const o of await overflow(page)) bad.push(`${t || 'index'} ${w}: ${o}`);
    }
    if (t === 'data') for (const b of ['[data-act=sample]', '[data-view=two]']) await page.locator(b).click();
    if ((casIds as readonly string[]).includes(t)) await expect(page.locator('[data-plate]'), t).toHaveAttribute('data-state', 'ready');
    if (['', 'graph', 'geometry', 'data', 'algebra', ...casIds, 'calculators', 'calculator', 'fractions', 'area', 'loan-payment', 'length-converter', 'work-hours', 'statistics', 'date-difference'].includes(t)) {
      const found = (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations;
      for (const v of found) bad.push(`${t || 'index'} axe ${v.id}: ${v.nodes.slice(0, 2).map((n) => `${n.target.join(' ')} ${n.any[0]?.message ?? ''}`).join(' | ')}`);
    }
  }
  expect(bad).toEqual([]);
});

test('works by touch on a phone, with the answer always in view @phone', async ({ page }) => {
  await open(page, 'calculator', 'es');
  const box = (await page.locator('[data-key="="]').boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  for (const k of ['7', '×', '8']) await page.locator(`[data-key="${k}"]`).tap();
  await expect(answer(page)).toHaveText('56');
  await expect(page.locator('[data-key="sin("]')).toBeHidden();
  await page.locator('[data-more]').tap();
  await expect(page.locator('[data-key="sin("]')).toBeVisible();
  for (const b of await page.locator('.ca-keys button:visible, .ca-bar button:visible').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await open(page, 'volume', 'es');
  await page.locator('[name=height]').tap();
  await page.locator('[name=height]').fill('10');
  await expect(answer(page)).toContainText('400');
  await page.evaluate(() => scrollTo(0, 500));
  await expect(answer(page)).toBeInViewport();
});

// ---------------------------------------------------------------- Geometry
/** Clicks on the plane, in its own coordinates, reading the scale from the saved address. */
const plane = async (page: Page) => {
  const c = page.locator('canvas[data-canvas]'), box = (await c.boundingBox())!;
  const at = async (x: number, y: number) => { const v = JSON.parse(decodeURIComponent(new URL(page.url()).hash.slice(3))) as { x: number[]; y: number[] }; return [box.x + ((x - v.x[0]!) / (v.x[1]! - v.x[0]!)) * box.width, box.y + ((v.y[1]! - y) / (v.y[1]! - v.y[0]!)) * box.height] as const; };
  return { click: async (x: number, y: number) => page.mouse.click(...(await at(x, y))), drag: async (a: [number, number], b: [number, number]) => { await page.mouse.move(...(await at(...a))); await page.mouse.down(); await page.mouse.move(...(await at(...b)), { steps: 6 }); await page.mouse.up(); } };
};
const objects = (page: Page) => page.locator('[data-objects] li');
/** An empty board with a known window: one unit per grid line. */
const blankBoard = async (page: Page) => { await page.goto(`/en/apps/abaco/geometry/#f=${encodeURIComponent(JSON.stringify({ o: [], x: [-8, 8], y: [-6, 6] }))}`); await page.waitForSelector('[data-booted]', { state: 'attached' }); await page.keyboard.press('Tab'); await page.locator('canvas[data-canvas]').focus(); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowRight'); };
const use = async (page: Page, tool: string) => { const b = page.locator(`[data-tool=${tool}]`).last(); const g = await b.evaluate((e) => e.closest<HTMLElement>('[data-tools]')!.dataset.tools!); await page.locator(`[data-group-to=${g}]`).click(); await page.locator(`[data-tools=${g}] [data-tool=${tool}]`).click(); };

test('geometry: what is built follows what it was built on', async ({ page }) => {
  await blankBoard(page);
  // The empty board has no address yet: the first point writes it.
  await use(page, 'point');
  await page.locator('[data-place] input').fill('-3, 0'); await page.keyboard.press('Enter');
  await page.locator('[data-place] input').fill('3, 0'); await page.keyboard.press('Enter');
  await expect(objects(page)).toHaveCount(2);
  await expect.poll(() => page.url()).toContain('#f=');
  await page.waitForTimeout(500);
  const p = await plane(page);
  await use(page, 'segment'); await p.click(-3, 0); await p.click(3, 0);
  await expect(objects(page).nth(2)).toContainText('Segment AB');
  await use(page, 'mediatrix'); await p.click(-3, 0); await p.click(3, 0);
  await use(page, 'point'); await p.click(0, 4); // lands on the bisector, and stays on it
  await expect(objects(page).nth(4)).toContainText('Point on b');
  await use(page, 'polygon'); await p.click(-3, 0); await p.click(3, 0); await p.click(0, 4); await p.click(-3, 0);
  await expect(objects(page).nth(5)).toContainText('Polygon ABC');
  await expect(objects(page).nth(5)).toContainText('12');
  await use(page, 'select'); await p.drag([3, 0], [5, 0]);
  await expect(objects(page).nth(1)).toContainText('(5, 0)');
  await expect(objects(page).nth(2)).toContainText('8');
  await expect(objects(page).nth(3)).toContainText('x = 1');
  await expect(objects(page).nth(5)).toContainText('16');
  await page.locator('[data-act=undo]').click();
  await expect(objects(page).nth(1)).toContainText('(3, 0)');
  await page.locator('[data-act=redo]').click();
  await expect(objects(page).nth(1)).toContainText('(5, 0)');
  await page.waitForTimeout(500);
  await page.reload(); await page.waitForSelector('[data-booted]', { state: 'attached' });
  await expect(objects(page)).toHaveCount(6);
  await expect(objects(page).nth(1)).toContainText('(5, 0)');
  await objects(page).nth(1).locator('button').last().click(); // B takes everything built on it along
  await expect(objects(page)).toHaveCount(1);
});

test('geometry: crossings, tangents, angles and refusals', async ({ page }) => {
  await blankBoard(page);
  await use(page, 'point');
  for (const c of ['0, 0', '5, 0', '1, 0', '0, 5']) { await page.locator('[data-place] input').fill(c); await page.keyboard.press('Enter'); }
  await page.waitForTimeout(500);
  const p = await plane(page);
  await use(page, 'compass'); await page.locator('[data-value-box] input').fill('3'); await page.locator('[data-value-box] input').blur(); await p.click(0, 0);
  await expect(objects(page).nth(4)).toContainText('r = 3');
  await use(page, 'tangent'); await p.click(5, 0); await p.click(0, -3);
  await expect(objects(page)).toHaveCount(7);
  await p.click(1, 0); await p.click(0, -3);
  await expect(page.locator('[data-note]')).toContainText('no tangents');
  await expect(objects(page)).toHaveCount(7);
  await use(page, 'line'); await p.click(0, 0); await p.click(5, 0);
  await use(page, 'meet'); await p.click(6.5, 0); await p.click(0, -3);
  await expect(objects(page)).toHaveCount(10);
  await expect(objects(page).nth(8)).toContainText('(−3, 0)'); await expect(objects(page).nth(9)).toContainText('(3, 0)');
  await use(page, 'angle'); await p.click(5, 0); await p.click(0, 0); await p.click(0, 5);
  await expect(objects(page).nth(10)).toContainText('90°');
  await use(page, 'segment'); await p.click(5, 0); await page.keyboard.press('Escape'); // half-made things leave nothing
  await expect(objects(page)).toHaveCount(11);
});

test('geometry: everything can be done from the keyboard', async ({ page }) => {
  await blankBoard(page);
  await use(page, 'point');
  for (const c of ['(0, 0)', '4 0', '0, 3']) { await page.locator('[data-place] input').fill(c); await page.keyboard.press('Enter'); }
  await page.locator('[data-place] input').fill('hello'); await page.keyboard.press('Enter');
  await expect(page.locator('[data-note]')).toContainText('two figures');
  await use(page, 'distance');
  for (const i of [1, 2]) { await page.locator('.ca-object').nth(i).focus(); await page.keyboard.press('Space'); }
  await expect(objects(page).nth(3)).toContainText('5');
  await use(page, 'parallel');
  await expect(page.locator('.ca-object').nth(3)).toBeDisabled(); // a distance is no use here
  await use(page, 'select');
  await page.locator('.ca-object').nth(1).focus(); await page.keyboard.press('Enter');
  await page.locator('canvas[data-canvas]').focus(); await page.keyboard.press('Shift+ArrowRight');
  await expect(objects(page).nth(1)).not.toContainText('(4, 0)');
  await page.locator('[data-edit] input').first().fill('12'); await page.keyboard.press('Tab');
  await expect(objects(page).nth(1)).toContainText('(12, 0)');
  await page.locator('canvas[data-canvas]').focus(); await page.keyboard.press('Delete');
  await expect(objects(page)).toHaveCount(2);
  await page.keyboard.press('Control+z');
  await expect(objects(page)).toHaveCount(4);
});

test('geometry: examples, image and a harmless address', async ({ page }) => {
  await page.goto('/en/apps/abaco/geometry/#f=%7B%22o%22%3A%5B%5B1%2C0%2C%5B%5D%2C%5B0%5D%2C%22%3Cimg%3E%22%5D%5D%7D'); await page.waitForSelector('[data-booted]', { state: 'attached' });
  await expect(objects(page)).toHaveCount(9);
  for (const [id, n] of [['thales', 9], ['pythagoras', 10], ['square', 10], ['kaleidoscope', 10]] as const) { await page.locator(`[data-figure=${id}]`).click(); await expect(objects(page)).toHaveCount(n); await expect(page.locator('[data-objects]')).not.toContainText('doesn’t exist'); }
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator('[data-act=light]').click()]);
  expect(file.suggestedFilename()).toMatch(/\.png$/); expect(readFileSync(await file.path()).length).toBeGreaterThan(15_000);
});

// ---------------------------------------------------------------- Data
const cellAt = (page: Page, i: number, j: number) => page.locator(`[data-at="${i}:${j}"]`);
const rowOf = (page: Page, name: string) => page.locator('[data-rows] > div').filter({ has: page.locator('dt', { hasText: new RegExp(`^${name}$`) }) }).locator('dd');

test('data: typing, moving between cells and the summary', async ({ page }) => {
  await open(page, 'data');
  await expect(page.locator('[data-about]')).toContainText('Add some data');
  await cellAt(page, 0, 0).focus();
  for (const v of [2, 4, 4, 4, 5, 5, 7, 9]) { await page.keyboard.type(String(v)); await page.keyboard.press('Enter'); }
  await expect(rowOf(page, 'Mean')).toHaveText('5'); await expect(rowOf(page, 'Median')).toHaveText('4.5'); await expect(rowOf(page, 'Population standard deviation')).toHaveText('2'); await expect(rowOf(page, 'Outliers')).toHaveText('9');
  await page.keyboard.type('none'); await expect(page.locator('[data-extra]')).toContainText('left out: 1');
  await page.locator('[data-kind]').selectOption('box'); await expect(page.locator('[data-chart] svg')).toHaveAttribute('aria-label', /Box plot/);
  await page.locator('[data-method]').selectOption('halves'); await expect(rowOf(page, 'Third quartile')).toHaveText('6');
  await page.locator('[data-act=clear]').click(); await expect(cellAt(page, 0, 0)).toHaveValue(''); await page.locator('[data-act=undo]').click(); await expect(cellAt(page, 1, 0)).toHaveValue('4');
});

test('data: files in other regions’ decimals, trends and the way to the graph', async ({ page }) => {
  await open(page, 'data');
  const csv = `Día;Ventas;Zona\n${Array.from({ length: 12 }, (_, i) => `${i + 1};${String(2.5 * (i + 1) + 1).replace('.', ',')};${i % 2 ? 'Sur' : '"Norte; alto"'}`).join('\n')}`;
  await page.locator('[data-file]').setInputFiles({ name: 'ventas.csv', mimeType: 'text/csv', buffer: Buffer.from(csv, 'latin1') });
  await expect(page.locator('[data-note]')).toHaveText('12 rows and 3 columns.');
  await expect(page.locator('[data-head] input').first()).toHaveValue('Día');
  await expect(cellAt(page, 0, 1)).toHaveValue('3.5');
  await page.locator('[data-view=two]').click();
  await expect(rowOf(page, 'Correlation \\(r\\)')).toHaveText('1'); await expect(rowOf(page, 'Equation')).toHaveText(/y\s*=\s*2.5\s*x\s*\+\s*1/);
  await page.locator('[data-estimate] input').fill('20'); await expect(page.locator('[data-estimated]')).toContainText('51'); await expect(page.locator('[data-estimated]')).toContainText('outside');
  await page.locator('[data-graph]').click(); await page.waitForSelector('[data-ca=graph][data-booted]', { state: 'attached' });
  await expect(page.locator('.ca-lines li')).toHaveCount(13); await expect(page.locator('.ca-lines .ca-error:not(:empty)')).toHaveCount(0);
  await page.goBack(); await page.waitForSelector('[data-ca=data][data-booted]', { state: 'attached' });
});

test('data: thousands of rows stay light, and come back out', async ({ page }) => {
  await open(page, 'data');
  await page.locator('[data-file]').setInputFiles({ name: 'big.csv', mimeType: 'text/csv', buffer: Buffer.from(`a,b\n${Array.from({ length: 15_000 }, (_, i) => `${i},${(i * 37) % 101}`).join('\n')}`) });
  await expect(rowOf(page, 'Number of values')).toHaveText('15,000');
  expect(await page.locator('[data-body] tr').count()).toBeLessThan(60);
  await page.locator('[data-scroller]').evaluate((e) => { e.scrollTop = 44 * 9000; });
  await expect(cellAt(page, 9000, 0)).toHaveValue('9000');
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator('[data-act=save]').click()]);
  expect(readFileSync(await file.path(), 'utf8').trim().split('\r\n')).toHaveLength(15_001);
  const [img] = await Promise.all([page.waitForEvent('download'), page.locator('[data-act=image]').click()]);
  expect(readFileSync(await img.path()).length).toBeGreaterThan(8000);
  await page.locator('[data-file]').setInputFiles({ name: 'no.xlsx', mimeType: 'text/csv', buffer: Buffer.from('PK\u0003\u0004\u0000\u0000') });
  await expect(page.locator('[data-note]')).toContainText('couldn’t be read');
});

test('data: pasting from a spreadsheet, words and comparing', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page, 'data');
  await page.evaluate(() => navigator.clipboard.writeText('Pot\tHeight\tLight\nClay\t3\t1\nGlass\t5\t2\nClay\t4\t4\n'));
  await cellAt(page, 0, 0).focus(); await page.keyboard.press('Control+v');
  await expect(page.locator('[data-head] input')).toHaveCount(3);
  await page.locator('[data-pick=of]').selectOption('0');
  await expect(rowOf(page, 'Mode')).toHaveText('Clay');
  await page.locator('[data-view=all]').click();
  await expect(page.locator('[data-compare] thead th')).toHaveText(['Height', 'Light']);
  await page.locator('[data-head] button').first().click(); await expect(page.locator('[data-head] input')).toHaveCount(2);
  await page.evaluate(() => navigator.clipboard.writeText('<img src=x onerror=alert(1)>')); await cellAt(page, 0, 0).fill('<img src=x>'); await page.waitForTimeout(400);
});

// ---------------------------------------------------------------- Algebra and calculus
const ready = (page: Page) => expect(page.locator('[data-plate]')).toHaveAttribute('data-state', 'ready');
const field = (page: Page, name: string) => page.locator(`form [name=${name}]`);

test('algebra: solves, shows the working, checks it and opens the graph', async ({ page }) => {
  await open(page, 'equation-solver');
  await expect(answer(page).locator('math')).toHaveCount(2);
  await expect(page.locator('[data-kind]')).toHaveText('Exact');
  await expect(page.locator('[data-steps] li')).toHaveCount(3);
  await field(page, 'equation').fill('sqrt(x+3)=x-3');
  await expect(answer(page)).toHaveText(/^x\s*=\s*6$/);
  await expect(page.locator('[data-steps]')).toContainText('Square both sides');
  await field(page, 'equation').fill('cos(x)=x');
  await expect(page.locator('[data-kind]')).toHaveText('There may be more');
  await field(page, 'equation').fill('(x-1)/(x+2)>=');
  await page.waitForTimeout(700);
  await expect(page.locator('[data-error=equation]')).toBeEmpty(); // unfinished isn't wrong
  await field(page, 'equation').press('Enter');
  await expect(page.locator('[data-error=equation]')).toContainText('missing');
  await expect(field(page, 'equation')).toHaveAttribute('aria-invalid', 'true');
  await page.locator('[data-examples] button').nth(4).click();
  await expect(page.locator('[data-figure] svg')).toBeVisible();
  await page.locator('[data-examples] button').nth(0).click();
  await expect(page.locator('[data-decimal]')).toContainText('−2.5');
  await page.locator('[data-graph]').click();
  await page.waitForSelector('[data-booted]', { state: 'attached' });
  await expect(points(page)).toContainText(['Root(−2.5, 0)', 'Root(1, 0)']);
});

test('algebra: matrices grow, move with the arrows and explain refusals', async ({ page }) => {
  await open(page, 'matrices');
  await expect(answer(page)).toHaveText(/−19/);
  await page.locator('[data-field=a] [data-size=columns]').selectOption('2');
  await expect(page.locator('[data-error=a]')).toContainText('square');
  await page.locator('[data-field=a] [data-size=rows]').selectOption('2');
  await expect(answer(page)).toHaveText(/−2/);
  const cells = page.locator('[data-field=a] [data-cells] input');
  await expect(cells).toHaveCount(4);
  await cells.nth(0).focus();
  await page.keyboard.press('ArrowDown');
  await expect(cells.nth(2)).toBeFocused();
  await page.keyboard.type('1/2');
  await page.keyboard.press('ArrowUp');
  await expect(answer(page).locator('mfrac')).toHaveCount(1);
  await expect(page.locator('[data-field=b]')).toBeHidden();
  await page.locator('[name=mode]').selectOption('product');
  await expect(page.locator('[data-field=b]')).toBeVisible();
  await expect(page.locator('[data-error=a]')).toContainText('sizes');
  await open(page, 'vectors');
  await page.locator('[data-size=both]').selectOption('3');
  await expect(page.locator('[data-rows]')).toContainText('Cross product');
});

test('calculus: areas, modes, keys of symbols and limits that don’t exist', async ({ page }) => {
  await open(page, 'integral');
  await expect(page.locator('[data-decimal]')).toContainText('2.666666667');
  // The shaded area is really painted under the curve.
  expect(await page.locator('[data-curve]').evaluate((c: HTMLCanvasElement) => { const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i]! > 0x5c && d[i]! < 0x90 && d[i + 1]! > 0x3c && d[i + 1]! < 0x60 && d[i + 2]! < 0x55) n++; return n; })).toBeGreaterThan(500);
  await field(page, 'function').fill('1/x');
  await field(page, 'from').fill('-1');
  await expect(page.locator('.ca-words')).toContainText('diverges');
  await mode(page, 'indefinite');
  await expect(field(page, 'from')).toBeHidden();
  await expect(answer(page)).toContainText('ln');
  await field(page, 'function').fill('');
  await page.locator('[data-write="sin(|)"]').click();
  await page.keyboard.type('x');
  await expect(field(page, 'function')).toHaveValue('sin(x)');
  await expect(answer(page)).toContainText('cos');
  await open(page, 'limit');
  await field(page, 'function').fill('1/x');
  await expect(page.locator('.ca-words')).toContainText('does not exist');
  await page.locator('[name=side]').selectOption('right');
  await expect(answer(page)).toContainText('∞');
});

test('algebra: the region’s decimals and nothing leaves the page', async ({ browser }) => {
  const page = await (await browser.newContext({ locale: 'es-UY' })).newPage(), log: string[] = [], sent: string[] = [];
  errors.set(page, log);
  page.on('pageerror', (e) => log.push(e.message));
  await open(page, 'equation-solver', 'es');
  await ready(page);
  page.on('request', (r) => { if (!/\/fonts\/|\/_astro\//.test(r.url())) sent.push(r.url()); });
  await field(page, 'equation').fill('0,5x=1,25');
  await expect(page.locator('[data-decimal]')).toContainText('2,5');
  await page.locator('h1').click();
  await expect(page.locator('[data-field=equation] [data-math]')).toContainText('0,5');
  expect(sent).toEqual([]);
  expect(log).toEqual([]);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
});

test('the engine only travels to the pages that need it', async ({ page }) => {
  const heavy: string[] = [];
  page.on('response', async (r) => { if (r.url().endsWith('.js') && Number(r.headers()['content-length'] ?? 0) > 1e6) heavy.push(r.url()); });
  for (const t of ['', 'algebra', 'graph', 'geometry', 'data', 'percentage']) { await open(page, t); await page.waitForTimeout(250); }
  expect(heavy).toEqual([]);
});

// ---------------------------------------------------------------- Graph Studio
const write = async (page: Page, n: number, text: string) => { const i = page.locator('input[data-text]').nth(n); await i.focus(); await i.fill(text); };
const points = (page: Page) => page.locator('[data-points] li');
const label = (page: Page) => page.locator('canvas[data-canvas]').getAttribute('aria-label');
/** Colours along a vertical strip of the plane, to see what is really drawn. */
const strip = (page: Page, x: number, from = 0, to = 1) => page.evaluate(([px, a, b]) => {
  const c = document.querySelector<HTMLCanvasElement>('canvas[data-canvas]')!, k = c.width / c.clientWidth, d = c.getContext('2d')!.getImageData(Math.round(px! * k), Math.round(c.height * a!), 1, Math.round(c.height * (b! - a!))).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i]! - 0xef) + Math.abs(d[i + 1]! - 0xb2) + Math.abs(d[i + 2]! - 0x7c) < 60) n++;
  return n / k;
}, [x, from, to]);

test('graph: expressions, key points and notation follow the typing', async ({ page }) => {
  await open(page, 'graph');
  await expect(points(page)).toContainText(['Root(−2, 0)', 'Root(2, 0)', 'Minimum(0, −4)', 'Crosses the y axis(0, −4)', 'Meets x+2(−2, 0)', 'Meets x+2(3, 5)']);
  await write(page, 0, '(x-1)/(x-2)');
  await expect(points(page)).toContainText(['Root(1, 0)']);
  await expect(page.locator('[data-points]')).toContainText('Vertical asymptotex = 2');
  await page.locator('input[data-text]').first().press('Escape');
  await expect(page.locator('[data-line-none], .ca-lines li').first().locator('mfrac')).toHaveCount(1);
  await write(page, 0, 'x+');
  await expect(page.locator('.ca-lines .ca-error').first()).toBeEmpty(); // still typing
  await page.locator('input[data-text]').first().press('Escape');
  await expect(page.locator('.ca-lines .ca-error').first()).toContainText('missing');
  await write(page, 0, 'sin(x)');
  await expect(page.locator('[data-points]')).toContainText('(π, 0)');
  await page.locator('input[data-text]').first().press('Enter');
  await page.keyboard.type('x^2{x>0}');
  await expect(page.locator('.ca-lines li')).toHaveCount(3);
  await page.locator('[data-drop]').nth(1).click();
  await expect(page.locator('.ca-lines li')).toHaveCount(2);
  await page.locator('[data-toggle]').first().click();
  await expect.poll(() => label(page)).not.toContain('sin');
});

test('graph: never joins the sides of an asymptote or a jump', async ({ page }) => {
  await open(page, 'graph');
  await page.locator('[data-drop]').nth(1).click();
  const box = (await page.locator('canvas[data-canvas]').boundingBox())!, at = (x: number) => ((x + 10) / 20) * box.width;
  for (const [text, x] of [['1/(x-3)', 3], ['{x<3: -2, x>=3: 4}', 3], ['floor(x/3)*3', 3]] as const) {
    await write(page, 0, text);
    await page.waitForTimeout(350);
    // A joined curve would paint the whole strip between both sides.
    expect(await strip(page, at(x) + 0.5, 0.25, 0.75), text).toBeLessThan(box.height * 0.2);
    expect(await strip(page, at(x - 1), 0, 1), text).toBeGreaterThan(1);
  }
  await write(page, 0, 'tanh(200(x-3))*3');
  await page.waitForTimeout(350);
  expect(await strip(page, at(3), 0, 1)).toBeGreaterThan(100); // steep but continuous
});

test('graph: sliders, animation and functions that use others', async ({ page }) => {
  await open(page, 'graph');
  await write(page, 0, 'f(x)=a x^2');
  await page.locator('[data-missing] button').click();
  await expect(page.locator('.ca-lines li')).toHaveCount(3);
  const range = page.locator('input[type=range]:visible');
  await range.fill('3');
  await expect(page.locator('input[data-text]').nth(1)).toHaveValue('a = 3');
  await write(page, 2, 'f(2)');
  await page.locator('[data-panel-to=table]').click();
  await expect(page.locator('[data-values] tbody tr').first()).toContainText('−5');
  await expect(page.locator('[data-values] tbody tr').first()).toContainText('75');
  await expect(page.locator('[data-values] tbody tr').first()).toContainText('12');
  await page.locator('[data-play]:visible').click();
  await page.waitForTimeout(500);
  await page.locator('[data-play]:visible').click();
  expect(await page.locator('input[data-text]').nth(1).inputValue()).not.toBe('a = 3');
  await write(page, 1, 'a=b'); await write(page, 2, 'b=a');
  await page.keyboard.press('Escape');
  await expect(page.locator('.ca-lines')).toContainText('depends on itself');
});

test('graph: moves and zooms with mouse, wheel, keyboard and exact figures', async ({ page }) => {
  await open(page, 'graph');
  const canvas = page.locator('canvas[data-canvas]'), box = (await canvas.boundingBox())!, [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
  await expect.poll(() => label(page)).toContain('from −10 to 10');
  await page.mouse.move(cx + 150, cy + 80); await page.mouse.down(); await page.mouse.move(cx + 150 - box.width / 4, cy + 80, { steps: 4 }); await page.mouse.up();
  await expect.poll(() => label(page)).toContain('from −5 to 15');
  await canvas.focus();
  await page.keyboard.press('0');
  await expect.poll(() => label(page)).toContain('from −10 to 10');
  await page.keyboard.press('+');
  await expect.poll(() => label(page)).toContain('from −8 to 8');
  await page.keyboard.press('0');
  await expect.poll(() => label(page)).toContain('from −10 to 10');
  await page.mouse.move(cx, cy); await page.mouse.wheel(0, 100);
  await expect.poll(() => label(page)).not.toContain('from −10 to 10');
  await page.locator('[data-panel-to=view]').click();
  await page.locator('[data-window=x0]').fill('-1'); await page.locator('[data-window=x0]').press('Enter');
  await page.locator('[data-window=x1]').fill('3'); await page.locator('[data-window=x1]').press('Enter');
  await expect.poll(() => label(page)).toContain('from −1 to 3');
  await page.locator('[data-window=x1]').fill('-9'); await page.locator('[data-window=x1]').press('Enter'); // upside down
  await expect(page.locator('[data-window=x1]')).toHaveValue('3');
  await page.locator('[data-act=home]').click();
  await expect.poll(() => label(page)).toContain('from −10 to 10');
});

test('graph: points can be dragged and curves pinned', async ({ page }) => {
  await open(page, 'graph');
  await write(page, 1, 'P=(2, 1)');
  const box = (await page.locator('canvas[data-canvas]').boundingBox())!, u = box.width / 20, [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(cx + 2 * u, cy - u); await page.mouse.down(); await page.mouse.move(cx + 5 * u, cy - 3 * u, { steps: 6 }); await page.mouse.up();
  await expect(page.locator('input[data-text]').nth(1)).toHaveValue(/P = \(5(\.0\d?)?, 3(\.0\d?)?\)/);
  await page.mouse.click(cx + 2 * u, cy);
  await expect(page.locator('[data-live]')).toHaveText('(2, 0)');
});

test('graph: the address keeps the work, and no region misreads it', async ({ page, browser }) => {
  await open(page, 'graph');
  await write(page, 0, 'log(x, 2)+1.5');
  await page.locator('[data-toggle]').nth(1).click();
  await expect.poll(() => page.url()).toContain('#g=');
  await page.waitForTimeout(500);
  const url = page.url().replace('/en/', '/es/'), other = await browser.newContext({ locale: 'es-UY' }), p = await other.newPage();
  await p.goto(url);
  await p.waitForSelector('[data-booted]', { state: 'attached' });
  await expect(p.locator('input[data-text]').first()).toHaveValue('log(x; 2)+1,5');
  await expect(p.locator('.ca-lines li').nth(1)).toHaveAttribute('data-off', '');
  await p.locator('.ca .lang summary').click();
  await p.locator('.ca .lang-panel a[lang=ar]').click();
  await expect(p).toHaveURL(/\/ar\/apps\/abaco\/graph\/#g=/);
  await p.waitForSelector('[data-booted]', { state: 'attached' });
  await expect(p.locator('input[data-text]').first()).toHaveValue('log(x, 2)+1.5');
  await p.goto(url.split('#')[0] + '#g=%7Bbroken');
  await p.reload();
  await p.waitForSelector('[data-booted]', { state: 'attached' });
  await expect(p.locator('.ca-lines li')).toHaveCount(2); // the usual start
  await other.close();
});

test('graph: saves a real image, light or dark', async ({ page }) => {
  await open(page, 'graph');
  await page.locator('[data-panel-to=save]').click();
  for (const [kind, paper] of [['light', [251, 246, 238]], ['dark', [61, 37, 45]]] as const) {
    const [d] = await Promise.all([page.waitForEvent('download'), page.locator(`[data-panel=save] [data-act=${kind}]`).click()]);
    expect(d.suggestedFilename()).toBe('abaco-graph.png');
    const b64 = readFileSync(await d.path()).toString('base64');
    const seen = await page.evaluate(async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d')!; x.drawImage(i, 0, 0); return { w: i.width, h: i.height, px: [...x.getImageData(3, i.height - 3, 1, 1).data].slice(0, 3) }; }, b64);
    expect(seen.w).toBeGreaterThanOrEqual(1600);
    expect(seen.px).toEqual([...paper]);
  }
});

test('graph: every example draws, in degrees too', async ({ page }) => {
  await open(page, 'graph', 'es');
  for (const b of await page.locator('[data-example]').all()) {
    await b.click();
    await page.waitForTimeout(250);
    await expect(page.locator('.ca-lines .ca-error:not(:empty)')).toHaveCount(0);
    await expect(page.locator('.ca-lines math').first()).toBeVisible();
    expect(await label(page)).toContain('Gráfico de');
  }
  await write(page, 0, 'sin(x)');
  await page.locator('[data-panel-to=view]').click();
  await page.locator('input[name=deg][value="1"]').check({ force: true });
  await page.locator('[data-panel-to=table]').click();
  await page.locator('[data-table-set=step]').fill('30'); await page.locator('[data-table-set=step]').press('Tab');
  await page.locator('[data-table-set=from]').fill('0'); await page.locator('[data-table-set=from]').press('Tab');
  await expect(page.locator('[data-values] tbody tr').nth(1)).toContainText('0,5');
});

test('light or dark: follows the system and remembers a choice', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await open(page, 'percentage');
  await expect(page.locator('html')).toHaveAttribute('data-ca-theme', 'dark');
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  for (const t of ['', 'graph', 'calculator', 'loan-payment', 'statistics']) {
    await open(page, t);
    if (await page.locator('form [data-example]').count()) await page.locator('form [data-example]').click();
    const found = (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations;
    expect(found.map((v) => `${t} ${v.id}: ${v.nodes[0]!.target} ${v.nodes[0]!.any[0]?.message}`)).toEqual([]);
  }
  await page.locator('[data-theme-switch]').click();
  await expect(page.locator('html')).toHaveAttribute('data-ca-theme', 'light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-ca-theme', 'light');
});

test('old addresses lead to the new ones', async ({ page }) => {
  for (const [a, b] of [['/es/apps/calcatlas/', '/es/apps/abaco/'], ['/es/apps/mathora/geometry/', '/es/apps/abaco/geometry/'], ['/hi/products/mathora/', '/hi/products/abaco/'], ['/ar/apps/calcatlas/tax/', '/ar/apps/abaco/tax/'], ['/en/products/calcatlas/', '/en/products/abaco/']]) { await page.goto(a!); await expect(page).toHaveURL(new RegExp(`${b}$`)); }
});

test('graph by touch: pan, pinch and type on a phone @phone', async ({ page }) => {
  await open(page, 'graph', 'es');
  await expect.poll(() => label(page)).toContain('de −6 a 6');
  const box = (await page.locator('canvas[data-canvas]').boundingBox())!, [x, y] = [box.x + box.width / 2, box.y + box.height / 2], cdp = await page.context().newCDPSession(page);
  const touch = async (type: 'touchStart' | 'touchMove' | 'touchEnd', ...p: [number, number][]) => { await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p.map(([a, b], id) => ({ x: a, y: b, id })) }); await page.waitForTimeout(16); };
  await touch('touchStart', [x - 40, y + 60]); for (let i = 1; i <= 6; i++) await touch('touchMove', [x - 40 + (i * box.width) / 24, y + 60]); await touch('touchEnd');
  await expect.poll(() => label(page)).toContain('de −9 a 3');
  await touch('touchStart', [x - 40, y], [x + 40, y]); for (let i = 1; i <= 6; i++) await touch('touchMove', [x - 40 - i * 10, y], [x + 40 + i * 10, y]); await touch('touchEnd');
  await expect.poll(async () => { const [, a, b] = /de (\S+) a (\S+) y/.exec((await label(page))!)!, n = (s: string) => Number(s.replace('−', '-').replace(',', '.')); return Math.abs(n(b!) - n(a!) - 12 * 0.4) < 0.4; }).toBe(true);
  await page.locator('input[data-text]').first().tap();
  await expect(page.locator('[data-symbols]')).toBeVisible();
  await page.locator('input[data-text]').first().fill('');
  await page.locator('[data-put="√(|)"]').tap();
  await page.keyboard.type('x');
  await expect(page.locator('input[data-text]').first()).toHaveValue('√(x)');
  await expect.poll(() => label(page)).toContain('√(x)');
  for (const b of await page.locator('.ca-symbols button, .ca-zoom button, .ca-panels button, .ca-lines button:visible').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(43.9);
});
