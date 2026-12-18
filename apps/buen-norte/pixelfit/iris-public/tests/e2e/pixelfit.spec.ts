import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Download, type Page } from '@playwright/test';
import { inspect } from '../../src/apps/pixelfit/core/inspect';
import { localeIds } from '../../src/i18n/locales';

const pic = (...names: string[]) => names.map((n) => `tests/fixtures/pixelfit/${n}`);
const errors = new WeakMap<Page, string[]>();

async function open(page: Page, locale = 'en') {
  const log: string[] = [];
  errors.set(page, log);
  page.on('pageerror', (e) => log.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') log.push(m.text()); });
  await page.goto(`/${locale}/apps/pixelfit/`);
  await page.waitForSelector('[data-booted]');
}
const load = (page: Page, ...names: string[]) => page.locator('[data-file]').setInputFiles(pic(...names));
const settled = async (page: Page) => { await page.waitForTimeout(260); await expect(page.locator('[data-pf]')).not.toHaveAttribute('data-working', ''); };
const choose = async (page: Page, name: string, value: string) => {
  const option = page.locator(`input[name=${name}][value="${value}"]`);
  await option.waitFor();
  await option.check({ force: true });
};
async function save(page: Page, button = 'download'): Promise<{ name: string; data: Buffer }> {
  const [d]: [Download, void] = await Promise.all([page.waitForEvent('download'), page.locator(`[data-act=${button}]`).click()]);
  return { name: d.suggestedFilename(), data: await readFile(await d.path()) };
}
/** Colour of one pixel of a downloaded picture, read by the browser. */
const pixel = (page: Page, data: Buffer, x: number, y: number) => page.evaluate(async ([b64, px, py]) => {
  const bytes = Uint8Array.from(atob(b64 as string), (c) => c.charCodeAt(0));
  const bmp = await createImageBitmap(new Blob([bytes]));
  const c = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d')!;
  c.drawImage(bmp, 0, 0);
  return [...c.getImageData(px as number, py as number, 1, 1).data];
}, [data.toString('base64'), x, y] as const);
const entries = (zip: Buffer) => {
  const out: { name: string; data: Buffer }[] = [];
  for (let at = 0; zip.readUInt32LE(at) === 0x04034b50; ) {
    const size = zip.readUInt32LE(at + 18), n = zip.readUInt16LE(at + 26), from = at + 30 + n;
    out.push({ name: zip.subarray(at + 30, from).toString('utf8'), data: zip.subarray(from, from + size) });
    at = from + size;
  }
  return out;
};

test.afterEach(({ page }) => { expect(errors.get(page) ?? []).toEqual([]); });

test('resizes by percentage and by pixels, locked and unlocked', async ({ page }) => {
  await open(page);
  await load(page, 'photo.jpg');
  await choose(page, 'mode', 'percent');
  await page.locator('[name=percentNumber]').fill('25');
  await settled(page);
  let f = await save(page);
  expect(f.name).toBe('photo-400x300.jpg');
  expect(inspect(f.data)).toMatchObject({ type: 'image/jpeg', w: 400, h: 300 });
  await choose(page, 'mode', 'pixels');
  await page.locator('[name=width]').fill('1000');
  await expect(page.locator('[name=height]')).toHaveValue('750');
  await page.locator('[name=height]').fill('300');
  await expect(page.locator('[name=width]')).toHaveValue('400');
  await page.locator('[name=lock]').uncheck();
  await page.locator('[name=width]').fill('500');
  await page.locator('[name=height]').fill('500');
  await settled(page);
  f = await save(page);
  expect(inspect(f.data)).toMatchObject({ w: 500, h: 500 });
});

test('crops by dragging, with fixed ratios and with the keyboard', async ({ page }) => {
  await open(page);
  await load(page, 'photo.jpg');
  await settled(page);
  const corner = (await page.locator('[data-handle=se]').boundingBox())!;
  const host = (await page.locator('[data-cropper]').boundingBox())!;
  await page.mouse.move(corner.x + 22, corner.y + 22);
  await page.mouse.down();
  await page.mouse.move(host.x + host.width / 2, host.y + host.height / 2, { steps: 6 });
  await page.mouse.up();
  await settled(page);
  let facts = inspect((await save(page)).data)!;
  expect(Math.abs(facts.w - 800)).toBeLessThan(6);
  expect(Math.abs(facts.h - 600)).toBeLessThan(6);
  for (const [id, r] of [['1:1', 1], ['3:4', 3 / 4], ['4:3', 4 / 3], ['16:9', 16 / 9], ['9:16', 9 / 16]] as const) {
    await choose(page, 'ratio', id);
    await settled(page);
    const size = (await page.locator('[data-after-size]').textContent())!.split(' × ').map(Number);
    expect(Math.abs(size[0]! / size[1]! - r), id).toBeLessThan(0.004);
  }
  await choose(page, 'ratio', '1:1');
  await page.locator('[data-box]').focus();
  for (let i = 0; i < 40; i++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowUp');
  await settled(page);
  facts = inspect((await save(page)).data)!;
  expect(facts.w).toBe(facts.h);
  expect(facts.w).toBeLessThan(1200);
});

test('the crop is the part of the photo that was chosen', async ({ page }) => {
  await open(page);
  await load(page, 'transparent.png');
  await choose(page, 'ratio', '1:1');
  await settled(page);
  const f = await save(page);
  expect(inspect(f.data)).toMatchObject({ type: 'image/png', w: 400, h: 400 });
  expect((await pixel(page, f.data, 5, 5))[3]).toBe(0);
  const ring = await pixel(page, f.data, 80, 200);
  expect(Math.abs(ring[0]! - 193) + Math.abs(ring[1]! - 139) + Math.abs(ring[2]! - 81)).toBeLessThan(9);
});

test('converts between formats and fills transparency with the chosen colour', async ({ page }) => {
  await open(page);
  await load(page, 'transparent.png');
  for (const [type, ext] of [['image/webp', 'webp'], ['image/png', 'png'], ['image/jpeg', 'jpg']] as const) {
    await choose(page, 'format', type);
    await settled(page);
    const f = await save(page);
    expect(f.name).toBe(`transparent-600x400.${ext}`);
    expect(inspect(f.data)).toMatchObject({ type, w: 600, h: 400 });
    if (type === 'image/jpeg') expect((await pixel(page, f.data, 3, 3)).every((v) => v > 250)).toBe(true);
    else expect((await pixel(page, f.data, 3, 3))[3]).toBe(0);
  }
  await page.locator('[name=background]').fill('#ff0000');
  await settled(page);
  const [r, g] = await pixel(page, (await save(page)).data, 3, 3);
  expect(r!).toBeGreaterThan(245);
  expect(g!).toBeLessThan(12);
});

test('quality and weight limit change the real file', async ({ page }) => {
  await open(page);
  await load(page, 'photo.jpg');
  await settled(page);
  const normal = (await save(page)).data.length;
  await page.locator('[name=quality]').fill('30');
  await settled(page);
  const low = (await save(page)).data.length;
  expect(low).toBeLessThan(normal * 0.6);
  await page.locator('[name=quality]').fill('95');
  await page.locator('[name=limit]').fill('60');
  await settled(page);
  const limited = (await save(page)).data.length;
  expect(limited).toBeLessThanOrEqual(60 * 1024);
  expect(limited).toBeGreaterThan(35 * 1024);
  await expect(page.locator('[data-weight]')).toContainText('Quality set to');
  await page.locator('[name=limit]').fill('5');
  await settled(page);
  await expect(page.locator('[data-weight]')).toContainText('can’t be met');
  await choose(page, 'format', 'image/png');
  await expect(page.locator('[data-lossless]')).toBeVisible();
  await expect(page.locator('[name=quality]')).toBeHidden();
});

test('respects the camera rotation and drops its private data', async ({ page }) => {
  await open(page);
  await load(page, 'rotated.jpg');
  await settled(page);
  await expect(page.locator('[data-before-size]')).toHaveText('600 × 800');
  const f = await save(page);
  expect(inspect(f.data)).toMatchObject({ w: 600, h: 800 });
  expect(f.data.includes('SECRET-CAMERA')).toBe(false);
  expect(f.data.includes('Exif')).toBe(false);
});

test('batch: one preset, different photos, one ZIP', async ({ page }) => {
  await open(page);
  await load(page, 'photo.jpg', 'portrait.webp', 'transparent.png', 'rotated.jpg');
  await expect(page.locator('[data-strip] li')).toHaveCount(4);
  await load(page, 'photo.jpg');
  await expect(page.locator('[data-strip] li')).toHaveCount(5);
  await page.locator('[name=preset]').selectOption('ig-portrait');
  await choose(page, 'format', 'image/jpeg');
  await settled(page);
  const zip = await save(page);
  expect(zip.name).toBe('pixelfit.zip');
  const files = entries(zip.data);
  expect(files.map((f) => f.name)).toEqual(['photo-1080x1350.jpg', 'portrait-1080x1350.jpg', 'transparent-1080x1350.jpg', 'rotated-1080x1350.jpg', 'photo-1080x1350 (2).jpg']);
  for (const f of files) expect(inspect(f.data)).toMatchObject({ type: 'image/jpeg', w: 1080, h: 1350 });
  await page.locator('[data-strip] .pf-thumb').nth(1).click();
  await settled(page);
  expect((await save(page, 'download-one')).name).toBe('portrait-1080x1350.jpg');
  await page.locator('[data-strip] .pf-x').first().click({ force: true });
  await expect(page.locator('[data-strip] li')).toHaveCount(4);
});

test('explains files it can’t open and keeps the good ones', async ({ page }) => {
  await open(page, 'es');
  await load(page, 'fake.jpg', 'damaged.jpg');
  await expect(page.locator('[data-error-list] li')).toHaveText([/^fake\.jpg: Este archivo no es una imagen/, /^damaged\.jpg: El archivo está dañado/]);
  await expect(page.locator('[data-pf]')).toHaveAttribute('data-state', 'start');
  await load(page, 'fake.jpg', 'animated.gif');
  await settled(page);
  await expect(page.locator('[data-animated]')).toBeVisible();
  expect(inspect((await save(page)).data)).toMatchObject({ type: 'image/png', w: 120, h: 90 });
  await choose(page, 'mode', 'pixels');
  await page.locator('[name=width]').fill('16384');
  await expect(page.locator('[data-weight]')).toContainText('demasiado grande');
  await expect(page.locator('[data-act=download]')).toBeDisabled();
  await page.locator('[name=width]').fill('200');
  await expect(page.locator('[data-act=download]')).toBeEnabled();
});

test('opens by drop and by paste', async ({ page }) => {
  await open(page);
  const send = async (kind: 'drop' | 'paste') => {
    const b64 = (await readFile(pic('transparent.png')[0]!)).toString('base64');
    await page.evaluate(([data, type]) => {
      const t = new DataTransfer();
      t.items.add(new File([Uint8Array.from(atob(data!), (c) => c.charCodeAt(0))], 'from-outside.png', { type: 'image/png' }));
      if (type === 'paste') document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: t, bubbles: true, cancelable: true }));
      else for (const name of ['dragenter', 'dragover', 'drop']) document.body.dispatchEvent(new DragEvent(name, { dataTransfer: t, bubbles: true, cancelable: true }));
    }, [b64, kind]);
  };
  await send('drop');
  await expect(page.locator('[data-after-size]')).toHaveText('600 × 400');
  await expect(page.locator('[data-pf]')).not.toHaveAttribute('data-drag', '');
  await send('paste');
  await expect(page.locator('[data-strip] li')).toHaveCount(2);
});

test('compares, resets and starts again', async ({ page }) => {
  await open(page);
  await load(page, 'photo.jpg');
  await page.locator('[name=preset]').selectOption('ig-square');
  await page.locator('[data-view-to=compare]').click();
  await settled(page);
  await page.locator('[data-divider]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-compare]')).toHaveAttribute('style', /--at: ?51%/);
  await page.locator('[data-act=reset]').click();
  await settled(page);
  await expect(page.locator('[data-after-size]')).toHaveText('1600 × 1200');
  await page.locator('[data-act=restart]').click();
  await expect(page.locator('[data-dialog]')).toBeVisible();
  await page.locator('[data-act=cancel]').click();
  await expect(page.locator('[data-editor]')).toBeVisible();
  await save(page);
  await page.locator('[data-act=restart]').click(); // already downloaded: nothing to lose, no question
  await expect(page.locator('[data-start]')).toBeVisible();
  await load(page, 'portrait.webp');
  await expect(page.locator('[data-before-size]')).toHaveText('900 × 1200');
});

test('no picture, name or event leaves the device', async ({ page }) => {
  const sent: string[] = [];
  await open(page);
  page.on('request', (r) => { if (!/^(blob|data):/.test(r.url()) && !/\/fonts\/|\/_astro\//.test(r.url())) sent.push(`${r.method()} ${r.url()}`); });
  const seen = await page.evaluateHandle(() => { const list: unknown[] = []; document.addEventListener('iris:app', (e) => list.push((e as CustomEvent).detail)); return list; });
  await load(page, 'photo.jpg');
  await settled(page);
  await save(page);
  expect(sent).toEqual([]);
  expect(await seen.jsonValue()).toEqual([
    { app: 'pixelfit', name: 'edit_start', images: 1 }, { app: 'pixelfit', name: 'edit_complete', images: 1, format: 'jpg' }, { app: 'pixelfit', name: 'download', kind: 'single', images: 1 },
  ]);
  expect(await page.evaluate(() => Object.keys(localStorage).concat(Object.keys(sessionStorage)))).toEqual([]);
  const blocked = await page.evaluate(() => fetch('/en/').then(() => 'sent', () => 'blocked'));
  expect(blocked).toBe('blocked');
  errors.get(page)!.length = 0; // the line above logs the expected CSP refusal
});

for (const id of localeIds) test(`${id}: reads well, fits every screen and passes axe`, async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, id);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const overflow = () => page.evaluate(() => {
    const w = document.documentElement.clientWidth, out: string[] = [];
    if (document.documentElement.scrollWidth > w) out.push(`page ${document.documentElement.scrollWidth}`);
    for (const el of document.querySelectorAll<HTMLElement>('.pf h1, .pf h2, .pf p, .pf .button, .pf .link, .pf legend, .pf dd, .pf-seg span, .pf-ratio span, .pf-tabs button')) {
      if (!el.checkVisibility() || el.closest('.sr, .pf-door, .lang-panel') || getComputedStyle(el).clipPath !== 'none') continue;
      const r = document.createRange(); r.selectNodeContents(el);
      const b = r.getBoundingClientRect();
      if (b.width && (b.left < -1 || b.right > w + 1)) out.push(`${el.className}: ${el.textContent?.trim().slice(0, 30)}`);
      const host = el.closest('.pf-seg label');
      if (host && b.width > host.getBoundingClientRect().width + 1) out.push(`tight: ${el.textContent}`);
    }
    return out;
  });
  const axe = async () => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`);
  for (const [w, h] of [[320, 640], [390, 844], [768, 1024], [1024, 768], [1440, 900]]) { await page.setViewportSize({ width: w!, height: h! }); expect(await overflow(), `start ${w}`).toEqual([]); }
  expect(await axe()).toEqual([]);
  await load(page, 'photo.jpg', 'portrait.webp');
  await choose(page, 'mode', 'pixels');
  await settled(page);
  for (const [w, h] of [[1440, 900], [1024, 768], [768, 1024], [390, 844], [320, 640], [740, 360]]) {
    await page.setViewportSize({ width: w!, height: h! });
    for (const tab of w! < 900 ? ['crop', 'size', 'format'] : ['']) {
      if (tab) await page.locator(`[data-tab-to=${tab}]`).click();
      await page.waitForTimeout(60);
      expect(await overflow(), `editor ${w} ${tab}`).toEqual([]);
      const photo = (await page.locator('.pf-photo:visible').boundingBox())!, button = (await page.locator('[data-act=download]').boundingBox())!;
      expect(photo.height, `photo at ${w}x${h} ${tab}`).toBeGreaterThan(h! < 700 ? 90 : 200);
      expect(button.y + button.height, `download at ${w}x${h}`).toBeLessThanOrEqual(h!);
    }
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const view of ['crop', 'compare']) { await page.locator(`[data-view-to=${view}]`).click(); await settled(page); expect(await axe(), view).toEqual([]); }
});

test('catalogue and product page open the tool in the same language', async ({ page }) => {
  for (const id of localeIds) {
    await page.goto(`/${id}/products/?status=preview`);
    await expect(page.locator('[data-slug=pixelfit]')).toBeVisible();
    await page.locator('[data-slug=pixelfit] a').click();
    await page.locator(`.product-hero a[href="/${id}/apps/pixelfit/"]`).click();
    await expect(page).toHaveURL(new RegExp(`/${id}/apps/pixelfit/$`));
    await expect(page.locator('.pf-home')).toHaveAttribute('href', `/${id}/products/pixelfit/`);
  }
  await page.locator('.pf .lang summary').click();
  await page.locator('.pf .lang-panel a[lang=es]').click();
  await expect(page).toHaveURL(/\/es\/apps\/pixelfit\/$/);
});

test('works by touch on a phone @phone', async ({ page }) => {
  await open(page, 'es');
  await page.locator('[data-file]').setInputFiles(pic('photo.jpg'));
  await settled(page);
  const host = (await page.locator('[data-cropper]').boundingBox())!;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number, y?: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y: y! }] });
  await touch('touchStart', host.x + 2, host.y + 2);
  for (let i = 1; i <= 8; i++) { await touch('touchMove', host.x + (host.width / 2) * (i / 8), host.y + (host.height / 2) * (i / 8)); await page.waitForTimeout(16); }
  await touch('touchEnd');
  await settled(page);
  const size = (await page.locator('[data-after-size]').textContent())!.split(' × ').map(Number);
  expect(Math.abs(size[0]! - 800)).toBeLessThan(25);
  for (const b of await page.locator('.pf-bar button:visible, .pf-tabs button, .pf-ratio').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.locator('[data-tab-to=format]').tap();
  await expect(page.locator('[data-compare]')).toBeVisible();
  await page.locator('label:has([value="image/webp"])').tap();
  await settled(page);
  const [d] = await Promise.all([page.waitForEvent('download'), page.locator('[data-act=download]').tap()]);
  expect(d.suggestedFilename()).toMatch(/^photo-\d+x\d+\.webp$/);
});
