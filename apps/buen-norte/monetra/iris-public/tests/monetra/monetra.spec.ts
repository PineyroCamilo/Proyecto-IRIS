import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const path='/es/apps/monetra/';
test.beforeEach(async({page})=>{await page.goto(path);await page.locator('[data-booted]').waitFor()});
test('empty personal records and sample mode are isolated',async({page})=>{
 await expect(page.locator('.mn-balance strong')).toContainText('0,00');
 await page.locator('[data-demo-toggle]').click();await expect(page.locator('[data-demo-banner]')).toBeVisible();
 await expect(page.locator('.mn-balance strong')).toContainText('84.600');
 await page.locator('[data-demo-banner] button').click();await expect(page.locator('.mn-balance strong')).toContainText('0,00');
 await expect(page.locator('[data-demo-banner]')).toBeHidden();
});
test('accounts, income, expenses, persistence, transfer and budget',async({page})=>{
 const click=async(action:string)=>page.locator(`[data-action="${action}"]`).first().click();
 const submit=async()=>page.locator('[data-form] button[type=submit]').click();
 await click('new-account');await page.locator('[name=name]').fill('BROU');await page.locator('[name=currency]').selectOption('UYU');await page.locator('[name=opening]').fill('1000');await submit();
 await click('new-movement');await page.locator('[data-action=kind][data-id=income]').click();await page.locator('[name=category]').selectOption('salary');await page.locator('[name=amount]').fill('5000');await submit();
 await click('new-movement');await page.locator('[name=category]').selectOption('food');await page.locator('[name=amount]').fill('200');await submit();
 await expect(page.locator('.mn-balance strong')).toContainText('5.800');
 await page.reload();await page.locator('[data-booted]').waitFor();await expect(page.locator('.mn-balance strong')).toContainText('5.800');
 await page.locator('[data-nav=accounts]').click();await click('new-account');await page.locator('[name=name]').fill('Ahorros');await page.locator('[name=opening]').fill('0');await submit();
 await click('new-movement');await page.locator('[data-action=kind][data-id=transfer]').click();await page.locator('[name=account]').selectOption({label:'BROU · UYU'});await page.locator('[name=to]').selectOption({label:'Ahorros · UYU'});await page.locator('[name=amount]').fill('300');await submit();
 await page.locator('[data-nav=overview]').click();await expect(page.locator('.mn-balance strong')).toContainText('5.800');
 await page.locator('[data-nav=plan]').click();await click('new-budget');await page.locator('[name=category]').selectOption('food');await page.locator('[name=amount]').fill('1000');await submit();await expect(page.getByText('Dentro del presupuesto')).toBeVisible();
 await click('new-goal');await page.locator('[name=name]').fill('Boda');await page.locator('[name=target]').fill('1000');await page.locator('[name=saved]').fill('250');await submit();await expect(page.getByText('25%',{exact:true})).toBeVisible();
 await click('new-bill');await page.locator('[name=name]').fill('Internet');await page.locator('[name=amount]').fill('100');await page.locator('[name=monthly]').check();await submit();
 page.once('dialog',d=>d.accept());await click('pay');await page.locator('[data-nav=overview]').click();await expect(page.locator('.mn-balance strong')).toContainText('5.700');
});
test('mobile layout, sample accessibility, no external requests',async({page})=>{
 const external:string[]=[];page.on('request',r=>{if(!r.url().startsWith('http://localhost:4401/'))external.push(r.url())});
 await page.setViewportSize({width:390,height:844});await page.locator('[data-demo-toggle]').click();
 const issues=(await new AxeBuilder({page}).include('.monetra').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations;
 expect(issues.map(i=>({id:i.id,nodes:i.nodes.map(n=>n.target)}))).toEqual([]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 await page.locator('[data-nav=plan]').click();expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 expect(external).toEqual([]);
});
test('privacy, category drilldown and mobile transaction editor',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.locator('[data-demo-toggle]').click();
 await page.locator('.mn-balance [data-action=mask]').click();
 await expect(page.locator('.mn-view')).not.toContainText('84.600');
 await expect(page.locator('.mn-view')).not.toContainText('47.400');
 await page.locator('.mn-balance [data-action=mask]').click();
 await page.locator('[data-action=category][data-id=food]').click();
 await expect(page.locator('.mn-entry')).toHaveCount(2);
 await page.locator('[data-action=unfilter]').click();
 await expect(page.locator('.mn-entry')).toHaveCount(10);
 await page.locator('.mn-add').click();
 await page.locator('[name=amount]').fill('21,50');
 await page.locator('[data-form] button[type=submit]').click();
 await page.locator('[data-nav=overview]').click();
 await expect(page.locator('.mn-balance strong')).toContainText('84.578,50');page.once('dialog',d=>d.accept());
 await page.locator('[data-demo-banner] button').click();
 await expect(page.locator('.mn-balance strong')).toContainText('0,00')
});
