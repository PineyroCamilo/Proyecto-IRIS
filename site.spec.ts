import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { products } from '../../src/content/catalog';
import { localeIds } from '../../src/i18n/locales';

const sample = ['', 'brands/', 'brands/open-patio/', 'brands/buen-norte/', 'brands/pineyro-autos/', 'products/', 'products/pixelfit/', 'products/pineyro-services/', 'about/', 'contact/', 'privacy/', 'nope/'];
const widths = [320, 390, 768, 1280, 1440];

const watch = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errors.push(m.text()); });
  return errors;
};
async function scrollThrough(page: Page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); }
  });
}

for (const id of localeIds) {
  test(`${id}: no sideways scroll, no clipped text, no errors`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = watch(page);
    for (const width of widths) for (const path of sample) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`/${id}/${path}`);
      await page.evaluate(() => document.fonts.ready);
      const report = await page.evaluate(() => {
        const w = document.documentElement.clientWidth;
        const out: string[] = [];
        if (document.documentElement.scrollWidth > w) out.push(`page is ${document.documentElement.scrollWidth}px wide`);
        for (const el of document.querySelectorAll<HTMLElement>('h1, h2, h3, p, .button, .chip, dd, dt, td, summary, .voice-slogan, .footer a')) {
          if (!el.checkVisibility() || el.closest('.shelf-track, .sr, .satellites, .menu-panel, .lang-panel')) continue;
          const range = document.createRange();
          range.selectNodeContents(el);
          const r = range.getBoundingClientRect();
          if (r.width && (r.left < -1 || r.right > w + 1)) out.push(`${el.tagName}.${el.className}: ${el.textContent?.slice(0, 40)}`);
        }
        return out;
      });
      expect(report, `${id}/${path} at ${width}`).toEqual([]);
    }
    expect(errors).toEqual([]);
  });

  test(`${id}: axe finds no WCAG A/AA violations`, async ({ page }) => {
    test.setTimeout(180_000);
    // Without motion every chapter shows its own background, so contrast can be measured.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const path of ['', 'brands/', 'brands/open-patio/', 'brands/buen-norte/', 'brands/pineyro-autos/', 'products/', 'products/monetra/', 'products/pineyro-news/', 'about/', 'contact/', 'privacy/', 'nope/']) {
      await page.goto(`/${id}/${path}`);
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`), `${id}/${path}`).toEqual([]);
    }
  });
}

test('chinese titles never mix typefaces', async ({ page }) => {
  test.setTimeout(90_000);
  const subset = new Set(readFileSync('scripts/fonts/zh-chars.txt', 'utf8'));
  for (const path of [...sample, 'terms/', 'accessibility/', ...products.map((p) => `products/${p.slug}/`)]) {
    await page.goto(`/zh-hans/${path}`);
    const used = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.closest('[lang=zh-Hans]') && /^.?IRIS Serif SC/.test(getComputedStyle(e).fontFamily)).map((e) => e.textContent).join(''));
    expect(used.length).toBeGreaterThan(5);
    expect([...new Set(used)].filter((c) => /[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]/.test(c) && !subset.has(c)), path).toEqual([]);
  }
});

test('language switch keeps route and filters, and is remembered', async ({ page }) => {
  await page.goto('/en/products/?brand=buen-norte&q=shift');
  await expect(page.locator('[data-result]')).toHaveText('1 product');
  await page.locator('.header .lang summary').click();
  await page.locator('.lang-panel a[lang=ar]').click();
  await expect(page).toHaveURL(/\/ar\/products\/\?brand=buen-norte&q=shift$/);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.goto('/');
  await expect(page).toHaveURL(/\/ar\/$/);
  // An explicit address wins over the saved language.
  await page.goto('/es/about/');
  await expect(page).toHaveURL(/\/es\/about\/$/);
});

test('entry page suggests the browser language without redirecting', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'hi-IN' });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('[data-suggested]')).toHaveAttribute('lang', 'hi');
  await expect(page).toHaveURL(/localhost:\d+\/$/);
  await expect(page.locator('main a[hreflang]')).toHaveCount(5);
  await context.close();
});

test('catalogue filters, empty state, reset and shared links', async ({ page }) => {
  await page.goto('/es/products/');
  const shown = page.locator('[data-grid] [data-slug]:visible');
  await expect(shown).toHaveCount(14);
  await page.getByLabel('Piñeyro Autos', { exact: true }).check({ force: true });
  await expect(shown).toHaveCount(4);
  await expect(page).toHaveURL(/brand=pineyro-autos/);
  await page.getByLabel('Juego', { exact: true }).check({ force: true });
  await expect(page.locator('[data-empty]')).toBeVisible();
  await page.locator('[data-empty] [data-reset]').click();
  await expect(shown).toHaveCount(14);
  await expect(page).toHaveURL(/\/es\/products\/$/);
  await page.getByRole('searchbox').fill('financiacion');
  await expect(shown.first()).toHaveAttribute('data-slug', /pineyro/);
  await page.goto('/es/products/?type=game&brand=%22%3E%3Cscript%3E');
  await expect(shown).toHaveCount(2);
});

test('home search, shelf filter and arrows', async ({ page }) => {
  await page.goto('/en/');
  await page.locator('.shelf').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Buen Norte', exact: true }).click();
  await expect(page.locator('.shelf-track .product:visible')).toHaveCount(4);
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await page.locator('[data-shelf-move="1"]').click();
  await expect.poll(() => page.locator('[data-shelf-track]').evaluate((e) => e.scrollLeft)).toBeGreaterThan(200);
  await page.getByRole('searchbox', { name: 'Search products' }).fill('photo');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page).toHaveURL(/\/en\/products\/\?q=photo/);
  await expect(page.locator('[data-grid] [data-slug]:visible').first()).toContainText('PixelFit');
});

test('arabic shelf moves in reading direction', async ({ page }) => {
  await page.goto('/ar/');
  await page.locator('.shelf').scrollIntoViewIfNeeded();
  await page.locator('[data-shelf-move="1"]').click();
  await expect.poll(() => page.locator('[data-shelf-track]').evaluate((e) => e.scrollLeft)).toBeLessThan(-200);
});

test('mobile menu: opens, traps, closes with Escape and returns focus', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/hi/');
  const button = page.locator('.menu summary');
  await button.click();
  await expect(page.locator('.menu-panel nav a')).toHaveCount(5);
  await expect(page.locator('main')).toHaveJSProperty('inert', true);
  await expect(button).toHaveAttribute('aria-label', 'मेन्यू बंद करें');
  await page.keyboard.press('Tab');
  await expect(page.locator('.menu-panel nav a').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.menu-panel')).toBeHidden();
  await expect(button).toBeFocused();
  await button.click();
  await page.locator('.menu-panel nav a').nth(2).click();
  await expect(page).toHaveURL(/\/hi\/products\/$/);
});

test('keyboard: skip link, language list, principles', async ({ page }) => {
  await page.goto('/en/');
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  const summary = page.locator('.header .lang summary');
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.lang-panel')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.lang-panel')).toBeHidden();
  await page.locator('.principles-list summary').nth(2).press('Enter');
  await expect(page.locator('.principles-list details[open]')).toHaveCount(1);
  await expect(page.locator('[data-pair="2"][data-on]')).toHaveCount(2);
});

test('reduced motion: nothing moves and nothing is missing', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/en/');
  await expect(page.locator('[data-story]')).not.toHaveAttribute('data-live', '');
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)).toBe(0);
  await scrollThrough(page);
  for (const h of await page.locator('main h2').all()) await expect(h).toHaveCSS('opacity', '1');
  await expect(page.locator('.chapter-brand .brand-mark').first()).toBeVisible();
});

test('motion control switches live and is remembered', async ({ page }) => {
  await page.goto('/en/');
  await expect(page.locator('[data-story]')).toHaveAttribute('data-live', '');
  await page.locator('[data-motion-toggle]').click();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off');
  await expect(page.locator('[data-story]')).not.toHaveAttribute('data-live', '');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off');
  await page.locator('[data-motion-toggle]').click();
  await expect(page.locator('[data-story]')).toHaveAttribute('data-live', '');
});

test('clicks during a page or filter transition are not lost', async ({ page }) => {
  await page.goto('/es/');
  for (let i = 0; i < 4; i++) {
    await page.locator('.nav a[href="/es/products/"]').click();
    await page.waitForURL('**/es/products/');
    await page.waitForFunction(() => !!document.documentElement.dataset.motion && document.readyState === 'complete');
    await page.locator('input[value=game]').click({ force: true });
    await page.locator('input[value=planned]').click({ force: true });
    await expect(page).toHaveURL(/type=game&status=planned/);
    await page.locator('.nav a[href="/es/"]').click();
    await page.waitForURL('**/es/');
  }
});

test('card drawings rest until someone looks at them', async ({ page }) => {
  await page.goto('/en/products/');
  const running = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && (a.effect as KeyframeEffect).target?.closest('.art')).length);
  await page.mouse.move(2, 2);
  await expect.poll(running).toBe(0);
  await page.locator('[data-slug=pixelfit]').hover();
  await expect.poll(running).toBeGreaterThan(0);
});

test('story: seeds draw, backgrounds change and all titles appear', async ({ page }) => {
  await page.goto('/en/');
  await page.locator('[data-chapter=buen-norte] h2').scrollIntoViewIfNeeded();
  await page.evaluate(() => { const c = document.querySelector('[data-chapter=buen-norte]')!.getBoundingClientRect(); scrollBy(0, c.top + c.height / 2 - innerHeight / 2); });
  await expect(page.locator('.story-view')).toHaveCSS('background-color', 'rgb(23, 60, 50)');
  const painted = await page.locator('[data-story] canvas').evaluate((c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data.some((v) => v > 0));
  expect(painted).toBe(true);
  await scrollThrough(page);
  await expect(page.locator('h2.will-reveal:not(.is-in)')).toHaveCount(0);
});

test('without JavaScript the content is all there', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  for (const path of ['/en/', '/ar/products/', '/es/brands/open-patio/']) {
    await page.goto(path);
    for (const h of await page.locator('main :is(h1, h2)').all()) if (await h.isVisible()) await expect(h).toHaveCSS('opacity', '1');
  }
  await page.goto('/ar/products/');
  await expect(page.locator('[data-slug]:visible')).toHaveCount(14);
  await expect(page.locator('[data-filters]')).toBeHidden();
  await context.close();
});
