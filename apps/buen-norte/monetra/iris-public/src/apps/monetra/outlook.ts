import {balance,monthShift,summary,type Currency,type Data,type Bill} from './model';
export const lengthOf=(month:string)=>new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).getUTCDate();
export const atDay=(month:string,n:number)=>month+'-'+String(Math.min(n,lengthOf(month))).padStart(2,'0');
export function occurrences(b:Bill,from:string,to:string){
 const dates:string[]=[];
 if(!b.monthly)return b.date>=from&&b.date<=to?[b.date]:[];
 let m=(from>b.date?from:b.date).slice(0,7);
 while(m<=to.slice(0,7)){
  const when=m===b.date.slice(0,7)?b.date:atDay(m,b.anchor??+b.date.slice(8));
  if(when>=from&&when<=to)dates.push(when);
  m=monthShift(m,1);
 }
 return dates
}
export function outlook(d:Data,c:Currency,now:string){
 const month=now.slice(0,7),plan=d.plans?.[c]??{day:1,buffer:0};
 const next=atDay(atDay(month,plan.day)>now?month:monthShift(month,1),plan.day);
 const days=Math.round((Date.parse(next)-Date.parse(now))/86400000);
 const end=atDay(month,31);
 const ac=d.accounts.filter(a=>a.currency===c),wallet=ac.filter(a=>!a.reserve);
 const sum=(accounts:typeof ac)=>accounts.reduce((v,a)=>v+balance(d,a,now),0);
 const pending=(until:string,accounts:typeof ac)=>d.bills.filter(b=>accounts.some(a=>a.id===b.account)).reduce((v,b)=>v+occurrences(b,b.date,until).length*b.amount,0);
 const before=new Date(Date.parse(next)-86400000).toISOString().slice(0,10);
 const due=pending(before,wallet);
 const planned=d.movements.filter(m=>m.date>now&&m.date<next&&wallet.some(a=>a.id===m.account)&&(m.kind==='expense'||m.kind==='transfer'&&!wallet.some(a=>a.id===m.to))).reduce((v,m)=>v+m.amount,0);
 const available=sum(wallet)-due-plan.buffer-planned;
 const current=summary(d,c,month);
 const spent=current.monthly.filter(m=>m.date<=now&&m.kind==='expense').reduce((v,m)=>v+m.amount,0);
 const close=current.balance-pending(end,ac);
 return {days,next,available,due,planned,daily:Math.max(0,Math.floor(available/days)),cash:sum(wallet),total:sum(ac),close,spent,plan}
}
export function trends(d:Data,c:Currency,month:string,day:number){
 const history=Array.from({length:6},(_,i)=>{const key=monthShift(month,i-5),s=summary(d,c,key);return {key,total:s.balance,expense:s.expense,known:d.movements.some(m=>m.date<=key+'-31'&&d.accounts.some(a=>a.id===m.account&&a.currency===c))}});
 const src=d.movements.filter(m=>m.kind==='expense'&&m.date<=atDay(month,day)&&d.accounts.some(a=>a.id===m.account&&a.currency===c));
 const prev=monthShift(month,-1),now=src.filter(m=>m.date.startsWith(month)),old=src.filter(m=>m.date.startsWith(prev)&&+m.date.slice(8)<=day);
 const repeated=now.filter((m,i)=>m.note.trim()&&now.findIndex(x=>x.note.toLowerCase()===m.note.toLowerCase())===i&&old.some(o=>o.note.toLowerCase()===m.note.toLowerCase()&&o.amount===m.amount));
 const unusual=now.filter(m=>{const prior=src.filter(x=>x.date<month+'-01'&&x.date>=monthShift(month,-3)+'-01'&&x.category===m.category).map(x=>x.amount).sort((a,b)=>a-b);return prior.length>=3&&m.amount>2*prior[Math.floor(prior.length/2)]!}).sort((a,b)=>b.amount-a.amount);
 const total=(ms:typeof src)=>ms.reduce((v,m)=>v+m.amount,0);
 return {history,repeated,unusual,delta:old.length?total(now)-total(old):null}
}
