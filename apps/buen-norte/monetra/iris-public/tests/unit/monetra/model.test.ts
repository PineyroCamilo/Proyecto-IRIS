import {describe,expect,it} from 'vitest';
import {balance,csv,demo,empty,goalMonthly,minor,monthShift,nextDue,payBill,summary,validDate,validate,type Data} from '../../../src/apps/monetra/model';
describe('Monetra money and persistence',()=>{
 it('parses decimal money as integer cents',()=>{expect(minor('0.10')+minor('0,20')).toBe(30);expect(minor('-15.99',true)).toBe(-1599);for(const bad of ['0','-1','1.001','1e5','Infinity',''])expect(()=>minor(bad)).toThrow()});
 it('rejects invalid dates and increments months',()=>{expect(validDate('2026-02-29')).toBe(false);expect(validDate('2028-02-29')).toBe(true);expect(monthShift('2026-12',1)).toBe('2027-01');expect(nextDue('2026-01-31')).toBe('2026-02-28')});
 const seeded=()=>demo('USD','2026-12');
 it('keeps transfers out of income and expenses',()=>{const d=seeded(), s=summary(d,'USD','2026-12');expect(s.income).toBe(210000);expect(s.expense).toBe(118500);expect(s.net).toBe(91500);expect(s.balance).toBe(211500);expect(balance(d,d.accounts[1]!)).toBe(110000)});
 it('separates currencies',()=>{const d=seeded();d.accounts.push({id:'uy',name:'Peso',currency:'UYU',opening:100000});expect(summary(d,'USD','2026-12').balance).toBe(211500);expect(summary(d,'UYU','2026-12').balance).toBe(100000)});
 it('filters transactions by month and month-end balance',()=>{const d=seeded();expect(summary(d,'USD','2026-11').balance).toBe(120000);expect(summary(d,'USD','2027-01').net).toBe(0);expect(summary(d,'USD','2027-01').balance).toBe(211500)});
 it('rejects a cross-currency transfer, duplicate IDs, invalid values and dangling references',()=>{const d=seeded();expect(validate(d)).toBe(d);d.accounts[1]!.currency='UYU';expect(()=>validate(d)).toThrow();d.accounts[1]!.currency='USD';d.movements[0]!.amount=1.1;expect(()=>validate(d)).toThrow();d.movements[0]!.amount=100;d.accounts.pop();expect(()=>validate(d)).toThrow()});
 it('rejects duplicate budgets and huge amounts',()=>{const d=seeded();d.budgets.push({...d.budgets[0]!,id:'duplicate'});expect(()=>validate(d)).toThrow();d.budgets.pop();d.accounts[0]!.opening=Number.MAX_SAFE_INTEGER;expect(()=>validate(d)).toThrow()});
 it('marks paid and advances recurring bills without autocharging',()=>{const d=seeded(), b=d.bills[0]!, n=payBill(d,b,'2026-12-22');expect(n.movements.length).toBe(d.movements.length+1);expect(n.bills[0]!.date).toBe('2027-01-22');expect(n.movements.at(-1)?.amount).toBe(4000);expect(d.movements.length).toBe(10)});
 it('calculates a goal over remaining months',()=>{expect(goalMonthly({id:'a',name:'Goal',currency:'USD',target:100000,saved:40000,date:'2027-02-01'},'2026-12')).toBe(20000)});
 it('CSV escapes spreadsheet formulas and quotes',()=>{const d=seeded();d.movements[0]!.note=' =HYPERLINK("a")';expect(csv(d)).toContain("' =HYPERLINK");expect(csv(d)).toContain('""a""')});
 it('does not seed personal finance data',()=>{const d:Data=empty();expect(d.accounts).toEqual([]);expect(d.movements).toEqual([]);expect(validate(JSON.parse(JSON.stringify(d)))).toEqual(d)});
});
