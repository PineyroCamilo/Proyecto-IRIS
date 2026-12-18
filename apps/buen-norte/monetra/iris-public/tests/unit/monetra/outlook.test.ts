import {expect,it} from 'vitest';
import {atDay,occurrences,outlook,trends} from '../../../src/apps/monetra/outlook';
import {demo,payBill,validate} from '../../../src/apps/monetra/model';
it('recovers a long-month date after February',()=>{
 const d=demo('USD','2028-01');const b=d.bills[0]!;b.date='2028-01-31';
 const feb=payBill(d,b,b.date);expect(feb.bills[0]!.date).toBe('2028-02-29');
 expect(payBill(feb,feb.bills[0]!,'2028-02-29').bills[0]!.date).toBe('2028-03-31');
 expect(occurrences(b,'2028-01-01','2028-03-31')).toEqual(['2028-01-31','2028-02-29','2028-03-31'])
});
it('excludes reserved accounts and future income, counts planned expenses once',()=>{
 const d=demo('USD','2026-12');d.accounts[1]!.reserve=true;d.plans={USD:{day:1,buffer:1000}};
 d.movements=[{...d.movements[0]!,date:'2026-12-31'},{...d.movements[2]!,date:'2026-12-30'}];
 const r=outlook(d,'USD','2026-12-29');expect(r.days).toBe(3);expect(r.cash).toBe(40000);expect(r.due).toBe(4000);expect(r.available).toBe(23000);expect(r.daily).toBe(7666);expect(r.close).toBe(314000)
});
it('handles shortfalls and the next payday on a leap year',()=>{
 const d=demo('USD','2028-02');d.plans={USD:{day:31,buffer:9999999}};const r=outlook(d,'USD','2028-02-28');expect(r.next).toBe('2028-02-29');expect(r.daily).toBe(0);expect(r.available).toBeLessThan(0);expect(outlook(d,'USD','2028-02-29').next).toBe('2028-03-31');expect(atDay('2027-02',31)).toBe('2027-02-28')
});
it('rejects invalid plan fields',()=>{const d=demo('USD','2026-12');d.plans={USD:{day:32,buffer:0}};expect(()=>validate(d)).toThrow();d.plans.USD={day:1,buffer:-2};expect(()=>validate(d)).toThrow()});
it('detects repeated notes and unusually high expenses without adding charges',()=>{
 const d=demo('USD','2026-12'),m=d.movements[2]!;m.note='Shop';m.amount=9000;
 for(let i=0;i<4;i++)d.movements.push({...m,id:'old'+i,date:'2026-11-02',amount:i?1000:9000});
 const r=trends(d,'USD','2026-12',17);expect(r.repeated).toContain(m);expect(r.unusual).toContain(m);expect(d.movements.length).toBe(14)
});
