export const currencies = ['UYU','USD','EUR','ARS','BRL','GBP','INR','CNY','AED','MXN'] as const;
export type Currency = typeof currencies[number];
export const expenseCategories = ['food','housing','transport','bills','health','leisure','shopping','education','other'] as const;
export const incomeCategories = ['salary','freelance','other'] as const;
export type Category = typeof expenseCategories[number] | typeof incomeCategories[number];
export type Kind = 'income' | 'expense' | 'transfer';
export interface Account { id:string; name:string; currency:Currency; opening:number;color?:number;reserve?:boolean }
export interface Movement { id:string; kind:Kind; account:string; to?:string; category:Category; amount:number; date:string; note:string }
export interface Budget { id:string; currency:Currency; month:string; category:typeof expenseCategories[number]; amount:number }
export interface Goal { id:string; name:string; currency:Currency; target:number; saved:number; date:string; art?:number }
export interface Bill { id:string; name:string; account:string; category:typeof expenseCategories[number]; amount:number; date:string; monthly:boolean;anchor?:number }
export interface Data { plans?:Partial<Record<Currency,{day:number;buffer:number}>>; version:1; accounts:Account[]; movements:Movement[]; budgets:Budget[]; goals:Goal[]; bills:Bill[]; currency:Currency }
export const empty = ():Data => ({version:1,accounts:[],movements:[],budgets:[],goals:[],bills:[],currency:'USD'});
export const id = () => crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4)), n=>n.toString(16)).join('-');
export function today(d = new Date()) {return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
export function validDate(s:unknown):s is string {
  if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)||s<'1900-01-01'||s>'2199-12-31')return false;
  const d=new Date(s+'T00:00:00Z');return !isNaN(+d)&&d.toISOString().slice(0,10)===s;
}
export function monthShift(month:string,change:number){const [y,m]=month.split('-').map(Number);return new Date(Date.UTC(y!,m!-1+change,1)).toISOString().slice(0,7)}
export function nextDue(date:string,anchor=+date.slice(8)){const month=monthShift(date.slice(0,7),1);const end=new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).getUTCDate();return month+'-'+String(Math.min(anchor,end)).padStart(2,'0')}
export function minor(input:string, signed=false):number {
  const s=input.trim().replace(',','.');
  if(!/^-?\d{1,10}(\.\d{1,2})?$/.test(s))throw Error('amount');
  const [whole,fraction='']=s.replace('-','').split('.');
  const n=(Number(whole)*100+Number(fraction.padEnd(2,'0')))*(s.startsWith('-')?-1:1);
  if(!Number.isSafeInteger(n)||(!signed&&n<=0))throw Error('amount');
  return n;
}
export const major = (n:number) => (n/100).toFixed(2);
export const money = (n:number,c:Currency,locale:string) => new Intl.NumberFormat(locale,{style:'currency',currency:c,currencyDisplay:'code',useGrouping:true,minimumFractionDigits:2,maximumFractionDigits:2}).format(n/100);
export function balance(data:Data,account:Account,until='9999-12-31'){
  return data.movements.filter(m=>m.date<=until).reduce((n,m)=>n+(m.account===account.id?(m.kind==='income'?m.amount:-m.amount):0)+(m.kind==='transfer'&&m.to===account.id?m.amount:0),account.opening)
}
export function summary(data:Data,c:Currency,month:string){
  const accounts=data.accounts.filter(a=>a.currency===c), ids=new Set(accounts.map(a=>a.id)), monthly=data.movements.filter(m=>m.date.startsWith(month)&&ids.has(m.account));
  const income=monthly.filter(m=>m.kind==='income').reduce((n,m)=>n+m.amount,0);
  const expense=monthly.filter(m=>m.kind==='expense').reduce((n,m)=>n+m.amount,0);
  const categories=expenseCategories.map(category=>({category,amount:monthly.filter(m=>m.kind==='expense'&&m.category===category).reduce((n,m)=>n+m.amount,0)})).filter(r=>r.amount>0).sort((a,b)=>b.amount-a.amount);
  return {income,expense,net:income-expense,balance:accounts.reduce((n,a)=>n+balance(data,a,month+'-31'),0),monthly,categories}
}
export function payBill(data:Data,bill:Bill,date:string):Data{
  if(!validDate(date))throw Error('date');
  if(!data.bills.some(b=>b.id===bill.id))throw Error('missing');
  const movement:Movement={id:id(),kind:'expense',account:bill.account,category:bill.category,amount:bill.amount,date,note:bill.name};
  return {...data,movements:[...data.movements,movement],bills:bill.monthly?data.bills.map(b=>b.id===bill.id?{...b,anchor:b.anchor??+b.date.slice(8),date:nextDue(b.date,b.anchor)}:b):data.bills.filter(b=>b.id!==bill.id)}
}
export function goalMonthly(goal:Goal,month:string){if(goal.saved>=goal.target)return 0;const y=+goal.date.slice(0,4)-+month.slice(0,4),m=+goal.date.slice(5,7)-+month.slice(5,7);return Math.ceil((goal.target-goal.saved)/Math.max(1,y*12+m+1))}
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const str=(x:unknown,max=100):x is string=>typeof x==='string'&&x.length<=max;
const nonempty=(x:unknown)=>str(x,100)&&x.trim().length>0;
const num=(x:unknown,positive=true)=>typeof x==='number'&&Number.isSafeInteger(x)&&Math.abs(x)<=100000000000&&(!positive||x>0);
const curr=(x:unknown)=>currencies.includes(x as Currency);
const cat=(x:unknown,group:readonly string[])=>group.includes(x as string);
const list=(x:unknown,max:number):x is Record<string,unknown>[]=>Array.isArray(x)&&x.length<=max&&x.every(obj)&&x.every(v=>str(v.id,100)&&v.id.length>0)&&new Set(x.map(v=>v.id)).size===x.length;
export function validate(x:unknown):Data {
 if(!obj(x)||x.version!==1||!curr(x.currency)||!list(x.accounts,100)||!list(x.movements,10000)||!list(x.budgets,5000)||!list(x.goals,100)||!list(x.bills,500))throw Error('invalid');
 const day=(n:unknown)=>Number.isInteger(n)&&Number(n)>=1&&Number(n)<=31;
 if(x.plans!==undefined&&(!obj(x.plans)||!Object.entries(x.plans).every(([k,p])=>curr(k)&&obj(p)&&day(p.day)&&num(p.buffer,false)&&Number(p.buffer)>=0)))throw Error('invalid');
 if(!x.accounts.every(a=>(a.reserve===undefined||typeof a.reserve==='boolean')&&(a.color===undefined||[0,1,2,3,4].includes(Number(a.color))&&typeof a.color==='number')))throw Error('invalid');
 if(!x.bills.every(b=>b.anchor===undefined||day(b.anchor)))throw Error('invalid');
 const acc=new Map(x.accounts.map(a=>[a.id,a]));
 if(!x.accounts.every(a=>nonempty(a.name)&&curr(a.currency)&&num(a.opening,false)))throw Error('invalid');
 if(!x.movements.every(m=>{
  if(!acc.has(m.account)||!num(m.amount)||!validDate(m.date)||!str(m.note,200))return false;
  return m.kind==='income'?cat(m.category,incomeCategories)&&m.to===undefined:m.kind==='expense'?cat(m.category,expenseCategories)&&m.to===undefined:m.kind==='transfer'&&m.category==='other'&&m.account!==m.to&&acc.has(m.to)&&acc.get(m.account)?.currency===acc.get(m.to)?.currency;
 }))throw Error('invalid');
 if(!x.budgets.every(b=>curr(b.currency)&&typeof b.month==='string'&&validDate(b.month+'-01')&&cat(b.category,expenseCategories)&&num(b.amount))||new Set(x.budgets.map(b=>[b.currency,b.month,b.category].join(':'))).size!==x.budgets.length)throw Error('invalid');
 if(!x.goals.every(g=>(g.art===undefined||[0,1,2,3,4].includes(g.art as number))&&nonempty(g.name)&&curr(g.currency)&&num(g.target)&&num(g.saved,false)&&Number(g.saved)>=0&&validDate(g.date)))throw Error('invalid');
 if(!x.bills.every(b=>nonempty(b.name)&&acc.has(b.account)&&cat(b.category,expenseCategories)&&num(b.amount)&&validDate(b.date)&&typeof b.monthly==='boolean'))throw Error('invalid');
 return x as unknown as Data;
}
export function csv(data:Data){
 const accounts=new Map(data.accounts.map(a=>[a.id,a]));
 const cell=(v:unknown)=>'"'+String(v??'').replace(/^[\s\uFEFF]*[=+@-]/,s=>"'"+s).replaceAll('"','""')+'"';
 return '\uFEFF'+[['date','kind','account','destination','currency','category','amount','note'],...data.movements.map(m=>[m.date,m.kind,accounts.get(m.account)?.name,accounts.get(m.to??'')?.name,accounts.get(m.account)?.currency,m.category,major(m.amount),m.note])].map(row=>row.map(cell).join(',')).join('\r\n');
}
export function demo(currency:Currency,month:string):Data{
 const factor=currency==='UYU'?40:1, v=(n:number)=>n*factor*100;
 const a:Account={id:'demo-a',name:'Everyday',currency,opening:v(400)}, b:Account={id:'demo-b',name:'Savings',currency,opening:v(800)};
 const m=(i:number,kind:Kind,amount:number,category:Category,day:string,note:string,to?:string):Movement=>({id:'demo-'+i,kind,account:a.id,amount:v(amount),category,date:month+'-'+day,note,...(to?{to}:{})});
 return {version:1,currency,accounts:[a,b],movements:[m(1,'income',2100,'salary','01',''),m(2,'expense',650,'housing','02',''),m(3,'expense',120,'food','04',''),m(4,'expense',80,'transport','06',''),m(5,'expense',45,'bills','07',''),m(6,'expense',65,'leisure','09',''),m(7,'transfer',300,'other','10','',b.id),m(8,'expense',95,'food','12',''),m(9,'expense',40,'health','15',''),m(10,'expense',90,'shopping','18','')],budgets:[{id:'budget-1',currency,month,category:'food',amount:v(350)},{id:'budget-2',currency,month,category:'leisure',amount:v(130)}],goals:[{id:'goal-1',name:'Emergency fund',currency,target:v(3000),saved:v(1100),date:monthShift(month,6)+'-01'}],bills:[{id:'bill-1',name:'Internet',account:a.id,category:'bills',amount:v(40),date:month+'-22',monthly:true}]};
}
