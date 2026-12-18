import {chromium} from 'playwright-core';
import {mkdir} from 'node:fs/promises';
import sharp from 'sharp';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
await mkdir('public/shots',{recursive:true});
for(const locale of ['en','es','zh-hans','hi','ar']){
 for(const [suffix,w,h,scale] of [['',1440,900,1],['-small',390,600,2]]){
  const page=await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:scale});
  await page.goto((process.env.SHOTS_URL??'http://localhost:4401')+'/'+locale+'/apps/monetra/');
  await page.locator('[data-booted]').waitFor();
  await page.locator('[data-demo-toggle]').click();
  await page.evaluate(()=>document.fonts.ready);await page.evaluate(()=>window.scrollTo(0,0));await page.waitForTimeout(260);
  await sharp(await page.screenshot({type:'png'})).webp({quality:88}).toFile(`public/shots/monetra-${locale}${suffix}.webp`);
  await page.close();
 }
}
await browser.close();
