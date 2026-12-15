// Rebuilds icons and social images from the real fonts, marks and slogans.
// Needs `npm run build` and Playwright's Chromium. Output is committed.
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const locales = { en: 'ltr', 'zh-hans': 'ltr', hi: 'ltr', es: 'ltr', ar: 'rtl' };
const icon = await readFile('public/favicon.svg', 'utf8');
const petals = icon.match(/<path id="p"[^>]*>.*<\/g>/s)[0].replace('</g>', '');
const base = process.env.BASE_URL ?? 'http://localhost:4321';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage();
await mkdir('public/og', { recursive: true });

for (const [name, size] of [['icon-48', 48], ['apple-touch-icon', 180], ['icon-512', 512]]) {
  await page.setViewportSize({ width: size, height: size });
  const art = name === 'icon-48' ? icon : icon.replace('rx="15"', 'rx="0"');
  await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${art}`);
  await page.screenshot({ path: `public/${name}.png`, omitBackground: name === 'icon-48' });
}
await page.setViewportSize({ width: 1200, height: 630 });
for (const locale of Object.keys(locales)) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`${base}/${locale}/`);
  await page.evaluate(async (g) => {
    const title = document.querySelector('.hero-title').textContent;
    const company = document.querySelector('.footer-origin').firstChild.textContent;
    document.body.innerHTML = `<div style="height:630px;display:grid;grid-template-rows:1fr auto auto;justify-items:center;align-items:center;padding:34px 56px 52px;box-sizing:border-box;text-align:center">
      <svg viewBox="-110 -88 220 176" style="height:300px;color:#c3cea6"><g transform="scale(1.25 1)" fill="currentColor">${g}</g></svg>
      <h1 style="font-size:${document.documentElement.lang === 'ar' ? 92 : 74}px">${title}</h1>
      <p style="font-size:30px;margin-top:18px;color:#c3cea6"><b dir="ltr" style="letter-spacing:.24em">IRIS</b><span style="margin-inline-start:22px">${company}</span></p></div>`;
    await document.fonts.ready;
    await new Promise((r) => setTimeout(r, 400));
  }, petals);
  await page.screenshot({ path: `public/og/${locale}.png` });
}
await browser.close();
console.log('icons and social images ready');
