// Photographs the real tools in every language for their product pages.
//   npm run build && node scripts/serve.mjs dist &   then   npm run shots
// Needs CHROMIUM_PATH when Playwright's own browser isn't installed. Run it
// again whenever the look of a tool changes.
import { execFileSync } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const base = process.env.SHOTS_URL ?? 'http://localhost:4321';
const locales = ['en', 'zh-hans', 'hi', 'es', 'ar'];
const sizes = [{ name: '', width: 1440, height: 900, scale: 1 }, { name: '-small', width: 390, height: 600, scale: 2 }];

const tools = {
  async abaco(page, locale) {
    await page.goto(`${base}/${locale}/apps/abaco/graph/`);
    await page.waitForSelector('[data-booted]', { state: 'attached' });
  },
  async pixelfit(page, locale) {
    await page.goto(`${base}/${locale}/apps/pixelfit/`);
    await page.waitForSelector('[data-booted]', { state: 'attached' });
    await page.locator('[data-file]').setInputFiles(process.env.SHOTS_PHOTO ?? 'tests/fixtures/pixelfit/photo.jpg');
  },
};

await mkdir('public/shots', { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
for (const [tool, prepare] of Object.entries(tools)) for (const locale of locales) for (const s of sizes) {
  const page = await browser.newPage({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: s.scale, colorScheme: 'light', reducedMotion: 'reduce', locale });
  await prepare(page, locale);
  await page.waitForTimeout(900);
  const out = `public/shots/${tool}-${locale}${s.name}`;
  await page.screenshot({ path: `${out}.png` });
  execFileSync('python3', ['-c', 'import sys; from PIL import Image; Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2], quality=82, method=6)', `${out}.png`, `${out}.webp`]);
  await rm(`${out}.png`);
  await page.close();
}
await browser.close();
