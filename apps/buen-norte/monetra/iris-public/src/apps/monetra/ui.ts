import {atDay,lengthOf,occurrences,outlook,trends} from './outlook';
import {icon} from './icons';
import {balance,csv,currencies,demo,empty,expenseCategories,goalMonthly,id,incomeCategories,major,minor,money,monthShift,payBill,summary,today,validDate,validate,type Account,type Bill,type Budget,type Category,type Currency,type Data,type Goal,type Kind,type Movement} from './model';
import type {Copy} from './i18n';
import {emitMonetra} from './events';
type View='overview'|'movements'|'accounts'|'plan'|'settings';
type Entity='movement'|'account'|'budget'|'goal'|'bill';
const root=document.querySelector<HTMLElement>('[data-monetra]');
if(root)boot(root);
function boot(root:HTMLElement){
 const q=<T extends HTMLElement=HTMLElement>(sel:string)=>root.querySelector<T>(sel)!;
 const t=JSON.parse(root.dataset.copy!) as Copy, locale=root.dataset.locale!, es=root.lang==='es';
 const key='iris:monetra:v1';
 const esc=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
 const date=(s:string)=>new Intl.DateTimeFormat(locale,{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(s+'T00:00:00Z'));
 const monthName=(m:string)=>new Intl.DateTimeFormat(locale,{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(m+'-01T00:00:00Z'));
 const amount=(n:number,c=currency)=>masked?'••••':money(n,c,locale);
 const number=(n:number)=>new Intl.NumberFormat(locale,{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:true}).format(n/100);
 const category=(c:Category)=>t[c==='bills'?'billsCat':c];
 const opts=(arr:readonly [string,string][],selected:string)=>arr.map(([v,l])=>`<option value="${esc(v)}" ${v===selected?'selected':''}>${esc(l)}</option>`).join('');
 let data:Data=empty(), sample:Data|null=null, corrupt=false;
 if(es)data.currency='UYU';else if(locale==='hi')data.currency='INR';else if(locale.startsWith('zh'))data.currency='CNY';else if(locale==='ar')data.currency='AED';
 try{const raw=localStorage.getItem(key);if(raw)data=validate(JSON.parse(raw));}catch{corrupt=true}
 let currency=data.currency, month=today().slice(0,7), view:View='overview', search='', typeFilter='all', edit:{entity:Entity;id?:string}|null=null;
 const dialog=q<HTMLDialogElement>('[data-dialog]'), form=q<HTMLFormElement>('[data-form]');
 const get=()=>sample??data;
 let timer=0;const notify=(s:string,error=false)=>{const a=q('[data-alert]');a.textContent=s;a.dataset.error=String(error);a.hidden=false;clearTimeout(timer);if(!error)timer=window.setTimeout(()=>a.hidden=true,2300);};
 function commit(next:Data, force=false){
   validate(next);
   if(sample){sample=next;sampleDirty=true;render();notify(tr('Solo en el ejemplo. Exportá antes de salir.','Example only. Export before leaving.'));return}
   if(corrupt&&!force)throw Error('storageInvalid');
   try{localStorage.setItem(key,JSON.stringify(next));corrupt=false;data=next;render();notify(t.savedMessage)}
   catch{data=next;render();notify(t.storageError,true)}
 }
 function saveCurrency(){
  if(sample){sample={...sample,currency};return}
  if(corrupt)return;
  try{data={...data,currency};localStorage.setItem(key,JSON.stringify(data))}catch{notify(t.storageError,true)}
 }
 const btn=(label:string,act:string,extra='')=>`<button type="button" class="mn-secondary" data-action="${act}" ${extra}>${esc(label)}</button>`;
 const actions=(entity:Entity,ref:string)=>`<div class="mn-actions-inline">${entity==='movement'?`<button type="button" data-action="repeat-entry" data-id="${esc(ref)}">${tr('Repetir','Repeat')}</button>`:''}<button type="button" data-action="edit-${entity}" data-id="${esc(ref)}">${esc(t.edit)}</button><button type="button" data-action="delete-${entity}" data-id="${esc(ref)}" data-danger>${esc(t.remove)}</button></div>`;
 const panel=(heading:string,content:string,right='')=>`<section class="mn-panel"><div class="mn-panel-head"><h2>${esc(heading)}</h2>${right}</div>${content}</section>`;
 const blank=(message:string,action?:string,label?:string)=>`<div class="mn-empty"><p>${esc(message)}</p>${action?`<button type="button" class="mn-primary" data-action="${action}">${esc(label)}</button>`:''}</div>`;
 let masked=false, catFilter:Category|null=null;
 const cash=(n:number)=>masked?'••••':new Intl.NumberFormat(es?'es-UY':locale,{style:'currency',currency,minimumFractionDigits:n%100?2:0,maximumFractionDigits:2,useGrouping:true}).format(n/100);
 const tones:Record<Category,string>={housing:'#3859e9',food:'#1a9d82',shopping:'#ff9459',transport:'#9482e8',health:'#e66f94',bills:'#e5b038',leisure:'#5d9bc3',education:'#467872',salary:'#158664',freelance:'#158664',other:'#8391aa'};
 const sort=(ms:Movement[])=>[...ms].reverse().sort((a,b)=>b.date.localeCompare(a.date));
 const tr=(a:string,b:string)=>es?a:b;
 const goalArt=(g:Goal)=>`<span class="v3art" style="--tone:${ink[g.art??0]}">${icon(['plan','housing','transport','education','health'][g.art??0]!,22)}</span>`;
 const ink=['#3155db','#167b6f','#a45328','#714eb8','#a33064'];
 let chosenDay='',theme='light',land='sea',sampleDirty=false;
 const pref=(k:string)=>{try{return localStorage.getItem(key+':'+k)}catch{return null}};
 const remember=(k:string,v:string)=>{try{localStorage.setItem(key+':'+k,v)}catch{notify(t.storageError,true)}};
 theme=pref('theme')==='dark'?'dark':'light';land=['sea','forest','sunset'].includes(pref('land')??'')?pref('land')!:'sea';masked=pref('mask')==='yes';
 function dayView(){
  const o=outlook(get(),currency,today());
  const line=(label:string,v:number)=>`<div class="v3line"><span>${label}</span><b>${esc(cash(v))}</b></div>`;
  return `<section class="mn-panel v3today"><div class="mn-panel-head"><h2>${tr('Disponible por día','Available per day')}</h2><button class="mn-link" data-action="configure">${tr('Ajustar','Adjust')} ${icon('settings',16)}</button></div>
  <strong class="v3big">${esc(cash(o.daily))}</strong>
  <p>${o.days} ${(o.days===1?tr('día hasta el cobro del','day until payday on'):tr('días hasta el cobro del','days until payday on'))} ${esc(date(o.next))}</p>
  <div class="v3ticks" aria-hidden="true">${Array.from({length:o.days},(_,i)=>`<i class="${i===0?'first':''}"></i>`).join('')}</div>
  ${o.available<0?line(tr('Faltante','Shortfall'),-o.available):line(tr('Disponible en el período','Available this period'),o.available)}
  <details><summary>${tr('Ver cálculo','Show calculation')}</summary>${line(tr('Cuentas de uso diario','Spending accounts'),o.cash)}${line(tr('Pagos y salidas previstas','Bills and planned outflows'),-o.due-o.planned)}${line(tr('Reserva','Buffer'),-o.plan.buffer)}
  <p>${tr('Dividimos el disponible entre los días que faltan, incluyendo hoy. No sumamos ingresos futuros. Las metas manuales no se descuentan.','Available funds divided by remaining days including today. Future income and manual goals are excluded.')}</p></details>
  ${line(tr('Cierre previsto del mes','Projected month end'),o.close)}<small>${tr('Todas las cuentas, movimientos registrados y vencimientos pendientes hasta fin de mes.','All accounts, recorded entries and unpaid bills through month end.')}</small></section>`
 }
 function configure(){
  const plan=get().plans?.[currency]??{day:1,buffer:0};
  edit=null;dialog.dataset.entity='preferences';
  q('#mn-dialog-title').textContent=tr('Hasta el próximo cobro','Until payday')+' · '+currency;
  q('[data-fields]').innerHTML=field(tr('Día de cobro mensual','Monthly payday'),input('payday',plan.day,'number','required min="1" max="31" step="1"'),true)+moneyField('buffer',plan.buffer,tr('Importe a reservar','Amount to set aside'))+`<p class="mn-detail wide">${tr('En meses cortos se usa el último día. Marcá las cuentas de ahorro en Cuentas para excluirlas del disponible.','Short months use their last day. Mark savings in Accounts to exclude them.')}</p>`;
  q('[data-form-error]').hidden=true;dialog.showModal()
 }
 function calendar(){
  const first=month+'-01',last=atDay(month,31),d=get(),ac=d.accounts.filter(a=>a.currency===currency);
  const due=d.bills.filter(b=>ac.some(a=>a.id===b.account)).flatMap(b=>occurrences(b,first,last).map(when=>({b,when})));
  const ms=summary(d,currency,month).monthly;
  const selected=chosenDay.startsWith(month)?chosenDay:today().startsWith(month)?today():first;
  const cells=Array.from({length:lengthOf(month)},(_,i)=>{
   const key=atDay(month,i+1),hasDue=due.some(x=>x.when===key),hasMove=ms.some(m=>m.date===key);
   return `<button type="button" data-action="day" data-id="${key}" aria-pressed="${selected===key}" aria-label="${key} ${hasDue?t.bills:''} ${hasMove?t.movements:''}">${i+1}<span>${hasDue?'<i></i>':''}${hasMove?'<i class="entry-dot"></i>':''}</span></button>`
  });
  const start=(new Date(first+'T00:00Z').getUTCDay()+6)%7;
  const rows=due.filter(x=>x.when===selected).map(({b,when})=>`<div class="mn-record"><b>${esc(b.name)} · ${esc(cash(b.amount))}</b>${b.date===when?btn(t.paid,'pay',`data-id="${esc(b.id)}"`):esc(tr('Repetición prevista','Expected repeat'))}</div>`).join('');
  const items=ms.filter(m=>m.date===selected);
  return panel(tr('Calendario','Calendar'),`<div class="v3calendar"><div><div class="v3days">${(es?'LMXJVSD':'MTWTFSS').split('').map(x=>'<b>'+x+'</b>').join('')}${'<span></span>'.repeat(start)}${cells.join('')}</div><div class="v3key"><i></i>${tr('Pagos','Bills')} <i class="entry-dot"></i>${t.movements}</div></div><div class="v3selected"><h3>${esc(date(selected))}</h3>${rows}${items.length?ledger(items):rows?'':blank(tr('Sin actividad para este día.','No activity on this day.'))}${btn(t.addMovement,'dated',`data-id="${selected}"`)}</div></div>`,esc(monthName(month)))
 }
 function analysis(){
  const day=month===today().slice(0,7)?+today().slice(8):31;
  const r=trends(get(),currency,month,day),values=r.history.filter(x=>x.known).map(x=>x.total);
  const lo=Math.min(0,...values),hi=Math.max(0,...values),range=hi-lo||1;
  const chart=r.history.map(x=>`<button data-action="history" data-id="${x.key}"><small>${esc(x.known?cash(x.total):'—')}</small><span><i style="bottom:${100*(Math.min(x.total,0)-lo)/range}%;height:${x.known?Math.max(1,100*Math.abs(x.total)/range):0}%;background:${x.total<0?'#e7836d':'var(--accent)'}"></i></span><small>${esc(monthName(x.key).slice(0,3))}</small></button>`).join('');
  const note=r.delta===null?tr('El comparativo se activa con gastos del mes anterior.','Add prior month expenses to compare.'):tr('Gastos frente al mismo período del mes anterior','Spending vs. the same period last month')+' · '+(r.delta>0&&!masked?'+':'')+esc(cash(r.delta));
  const row=(label:string,x:Movement)=>`<button class="v3signal" data-action="edit-movement" data-id="${esc(x.id)}"><span>${label}<b>${esc(x.note||category(x.category))}</b></span><b>${esc(cash(x.amount))}</b></button>`;
  return panel(tr('Evolución del saldo','Balance history'),`<div class="v3bars">${chart}</div><p class="v3note">${note}</p>${r.repeated.slice(0,3).map(x=>row(tr('Posible pago recurrente','Possible recurring payment'),x)).join('')}${r.unusual.slice(0,3).map(x=>row(tr('Más del doble de la mediana de la categoría','Over twice the category median'),x)).join('')}<small>${tr('Saldos al cierre con movimientos registrados. Los meses sin historial previo se muestran sin dato.','Recorded month-end balances. No values shown before the first transaction.')}</small>`)
 }
 function preferences(){
  return panel(tr('Apariencia','Appearance'),`<div class="v3choices">${[['light',tr('Claro','Light')],['dark',tr('Oscuro','Dark')]].map(([k,n])=>`<button data-action="theme" data-id="${k}" aria-pressed="${theme===k}">${n}</button>`).join('')}</div><div class="v3choices">${[['sea',tr('Costa','Coast')],['forest',tr('Bosque','Forest')],['sunset',tr('Atardecer','Sunset')]].map(([k,n])=>`<button data-action="land" data-id="${k}" aria-pressed="${land===k}"><i class="v3scene ${k}"></i>${n}</button>`).join('')}</div><div class="mn-record"><b>${tr('Día de cobro y reserva','Payday and buffer')} · ${currency}</b>${btn(tr('Ajustar','Adjust'),'configure')}</div><p class="v3note">${tr('Si borrás los datos del navegador se pierde el historial. Guardá una copia JSON fuera del dispositivo.','Clearing browser storage removes history. Keep a JSON backup off this device.')}</p><p class="v3note" data-offline>${offlineText}</p>`)
 }
 let offlineText=location.protocol==='file:'?tr('Archivo local autónomo. Para instalar la app usá la versión web HTTPS.','Standalone file. Install from the HTTPS web version.'):tr('Preparando el acceso sin conexión…','Preparing offline access…');
 function status(s:string){offlineText=s;const el=root.querySelector('[data-offline]');if(el)el.textContent=s}
 if(location.protocol!=='file:'&&'serviceWorker' in navigator&&window.isSecureContext){
   const url=new URL('./',location.href);
   const link=document.createElement('link');link.rel='manifest';link.href=new URL('app.webmanifest',url).href;document.head.append(link);
   const apple=document.createElement('link');apple.rel='apple-touch-icon';apple.href='/monetra/icon-192.png';document.head.append(apple);
   navigator.serviceWorker.register(new URL('../../monetra-sw.js',url),{scope:url.pathname}).then(()=>navigator.serviceWorker.ready).then(()=>status(tr('Disponible sin conexión. Para instalar, usá el menú del navegador o Compartir → Agregar a inicio.','Available offline. Install from the browser menu or Share → Add to Home Screen.'))).catch(()=>status(tr('No se pudo activar el modo sin conexión.','Offline setup failed.')))
 }else if(location.protocol!=='file:')status(tr('El modo sin conexión requiere HTTPS y un navegador compatible.','Offline access needs HTTPS and a supported browser.'));
 function ledger(ms:Movement[],withActions=false){
  if(!ms.length)return blank(view==='movements'&&(search||catFilter||typeFilter!=='all')?t.noMatch:t.noMovements);
  return '<div class="mn-list">'+ms.map(m=>{
   const a=get().accounts.find(a=>a.id===m.account)!, to=get().accounts.find(a=>a.id===m.to);
   const label=m.kind==='transfer'?t.transfer:category(m.category);
   const sign=m.kind==='income'?'+':m.kind==='expense'?'−':'';
   return `<div class="mn-item"><button type="button" class="mn-entry" data-action="edit-movement" data-id="${esc(m.id)}"><span class="mn-glyph" style="--tone:${tones[m.category]}">${icon(to?'movements':m.category,19)}</span><span class="mn-itemname"><strong>${esc(m.note||label)}</strong><small>${esc(m.note?label:a.name)}${to?' → '+esc(to.name):''}</small></span><span class="mn-itemdate">${esc(date(m.date))}</span><strong class="mn-amt ${m.kind==='income'?'mn-pos':''}">${masked?'':sign}${esc(cash(m.amount))}</strong></button>${withActions?actions('movement',m.id):''}</div>`
  }).join('')+'</div>'
 }
 const link=(label:string,act:string)=>`<button class="mn-link" data-action="${act}" type="button">${esc(label)} ${icon('right',16)}</button>`;
 function overview(){
  const d=get(),current=month===today().slice(0,7),s=summary(current?{...d,movements:d.movements.filter(m=>m.date<=today())}:d,currency,month),ac=d.accounts.filter(a=>a.currency===currency);
  const metric=(label:string,n:number,dir:string)=>`<div class="mn-metric"><span>${icon(dir,16)}${esc(label)}</span><b>${esc(cash(n))}</b></div>`;
  const hero=`<div class="mn-hero"><div class="mn-balance"><div>${current?tr('Saldo de hoy','Balance today'):t.balance} <button data-action="mask" aria-label="${masked?(es?'Mostrar importes':'Show amounts'):(es?'Ocultar importes':'Hide amounts')}">${icon(masked?'blind':'eye',19)}</button></div><strong class="${number(s.balance).length>11?'compact':''}">${masked?'••••••':esc(new Intl.NumberFormat(es?'es-UY':locale,{style:'currency',currency,useGrouping:true}).format(s.balance/100))}</strong></div><div class="mn-metrics">${metric(t.income,s.income,'down')}${metric(t.expense,s.expense,'up')}</div></div>`;
  if(!ac.length)return `<div class="mn-dash">${hero}<section class="mn-panel mn-start"><h2>${es?'Tu primera cuenta en ':'Your first account in '}${currency}</h2><p>${es?'Dale un nombre e ingresá el saldo que tenés hoy. Podés empezar con efectivo o una cuenta bancaria.':'Name your cash or bank account and enter your starting balance.'}</p><button class="mn-primary" data-action="new-account">${icon('plus')}${esc(t.start)}</button>${!sample?link(t.restore,'restore'):''}</section></div>`;
  const bills=d.bills.filter(b=>ac.some(a=>a.id===b.account)).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,3);
  const due=bills.map(b=>`<button class="mn-due" data-action="edit-bill" data-id="${esc(b.id)}"><span class="mn-day">${b.date.slice(8)}<small>${esc(new Intl.DateTimeFormat(locale,{month:'short',timeZone:'UTC'}).format(new Date(b.date+'T00:00Z')))}</small></span><span>${esc(b.name)}<small>${esc(ac.find(a=>a.id===b.account)?.name)}</small></span><b>${esc(cash(b.amount))}</b></button>`).join('');
  const cats=s.categories,group=cats.length>5;
  const slices=cats.slice(0,group?4:5).map(c=>({key:c.category as Category|null,name:category(c.category),color:tones[c.category],value:c.amount}));
  if(group)slices.push({key:null,name:es?'Resto':'Remaining',color:'#bcc6dc',value:cats.slice(4).reduce((n,c)=>n+c.amount,0)});
  const percentages=slices.map(x=>100*x.value/s.expense);
  const rounded=percentages.map(Math.floor);
  const rank=percentages.map((v,i)=>({i,r:v-rounded[i]!})).sort((a,b)=>b.r-a.r);
  for(const {i} of rank.slice(0,100-rounded.reduce((a,b)=>a+b,0)))rounded[i]!++;
  let pos=0;
  const stops=slices.map(x=>{const start=pos;pos+=x.value/s.expense*100;return `${x.color} ${start}% ${Math.max(start,pos-.6)}%,white ${Math.max(start,pos-.6)}% ${pos}%`}).join(',');
  const breakdown=panel(t.spending,slices.length?`<div class="mn-break"><div class="mn-wheel" style="background:conic-gradient(${stops})"><div><small>${esc(t.total)}</small><b>${esc(cash(s.expense))}</b></div></div><div class="mn-key">${slices.map((x,i)=>`<button data-action="category" data-id="${x.key??'rest'}"><i style="background:${x.color}"></i><span>${esc(x.name)}</span><b>${rounded[i]}%</b></button>`).join('')}</div></div>`:blank(es?'Al registrar un gasto vas a ver cuánto destinás a cada categoría.':'Record an expense to see spending by category.')) ;
  const recent=panel(t.latest,ledger(sort(s.monthly).slice(0,5)),link(t.all,'all'));
  const payments=panel(es?'Próximos pagos':t.bills,due||blank(t.noBills,'new-bill',t.addBill),link(t.plan,'planning'));
  const buckets=Array.from({length:Math.ceil(new Date(Date.UTC(+month.slice(0,4),+month.slice(-2),0)).getUTCDate()/7)},()=>({income:0,expense:0}));
  for(const m of s.monthly)if(m.kind!=='transfer')buckets[Math.floor((+m.date.slice(8)-1)/7)]![m.kind]+=m.amount;
  const max=Math.max(1,...buckets.flatMap(b=>[b.income,b.expense]));
  const flow=panel(t.flow,`<div class="mn-flow">${buckets.map((b,i)=>`<div><span><i style="height:${100*b.income/max}%"></i><i style="height:${100*b.expense/max}%"></i></span><small>${i*7+1}–${Math.min(i*7+7,new Date(Date.UTC(+month.slice(0,4),+month.slice(-2),0)).getUTCDate())}</small><small>${esc(cash(b.income-b.expense))}</small></div>`).join('')}</div><div class="mn-legend"><span>${t.income}</span><span>${t.expense}</span></div>`,esc(t.net)+' '+esc(cash(s.net)));
  const goal=d.goals.find(g=>g.currency===currency);
  const goalView=goal?panel(t.goals,`<button class="mn-goal" data-action="edit-goal" data-id="${esc(goal.id)}"><b class="v3goal">${goalArt(goal)}${esc(goal.name)}</b><span>${Math.round(goal.saved/goal.target*100)}%</span><div class="mn-track"><i style="width:${Math.min(100,goal.saved/goal.target*100)}%"></i></div><small>${esc(cash(goal.saved))} / ${esc(cash(goal.target))}</small></button>`):'';
  return `<div class="mn-dash">${hero}${current?dayView():breakdown}<div class="mn-left">${recent}${analysis()}${flow}</div><div class="mn-right">${current?breakdown:''}${payments}${goalView}</div></div>`
 }
 function matches(m:Movement){
  const rest=summaryCache;
  return (catFilter===null||m.category===catFilter)&&(typeFilter==='all'||m.kind===typeFilter)&&(!rest||rest.includes(m.category))&&[m.note,category(m.category),get().accounts.find(a=>a.id===m.account)?.name??''].join(' ').toLocaleLowerCase().includes(search.toLocaleLowerCase())
 }
 let summaryCache:Category[]|null=null;
 function movements(){
  const s=summary(get(),currency,month), filtered=sort(s.monthly).filter(matches);
  return panel(t.movements,`<div class="mn-filters"><input type="search" data-search aria-label="${esc(t.search)}" placeholder="${esc(t.search)}" value="${esc(search)}"><select data-filter aria-label="${esc(t.kind)}">${opts([['all',t.filter],['income',t.income],['expense',t.expense],['transfer',t.transfer]],typeFilter)}</select></div>${catFilter||summaryCache?btn((catFilter?category(catFilter):es?'Resto':'Remaining')+' ×','unfilter'):''}<div data-ledger>${ledger(filtered,true)}</div>`,btn(t.exportCsv,'csv'))
 }
 function accounts(){
  const ac=get().accounts;
  return panel(t.accounts,ac.length?ac.map(a=>`<div class="mn-record v3account" style="--acct:${ink[a.color??0]}"><div><strong>${esc(a.name)}${a.reserve?tr(' · Ahorro',' · Savings'):''}</strong><p>${esc(a.currency)} · ${esc(t.opening)} ${esc(amount(a.opening,a.currency))}</p></div><div class="mn-number"><strong>${esc(amount(balance(get(),a),a.currency))}</strong>${actions('account',a.id)}</div></div>`).join(''):blank(t.noAccounts),btn(t.addAccount,'new-account'))
 }
 function plan(){
  const d=get(), s=summary(d,currency,month);
  const budget=d.budgets.filter(b=>b.currency===currency&&b.month===month);
  const goals=d.goals.filter(g=>g.currency===currency);
  const bills=d.bills.filter(b=>d.accounts.find(a=>a.id===b.account)?.currency===currency).sort((a,b)=>a.date.localeCompare(b.date));
  return `<div class="mn-plan">${calendar()}${panel(t.budget,budget.length?budget.map(b=>{const spent=s.categories.find(x=>x.category===b.category)?.amount??0;return `<div class="mn-record"><div><strong>${esc(category(b.category))}</strong><p>${esc(amount(spent))} / ${esc(amount(b.amount))}</p></div><div class="mn-number"><strong class="${spent>b.amount?'mn-neg':'mn-pos'}">${esc(spent>b.amount?t.over:t.within)}</strong>${actions('budget',b.id)}</div><div class="mn-track"><i style="width:${Math.min(100,spent/b.amount*100)}%;background:${spent>b.amount?'#9b4a37':'#548369'}"></i></div></div>`}).join(''):blank(t.noBudgets),btn(t.addBudget,'new-budget'))}
  ${panel(t.goals,(goals.length?goals.map(g=>`<div class="mn-record"><div><strong class="v3goal">${goalArt(g)}${esc(g.name)}</strong><p>${esc(amount(g.saved))} / ${esc(amount(g.target))} · ${esc(date(g.date))} ${g.date.slice(0,4)}</p><p>${esc(t.perMonth)}: ${esc(amount(goalMonthly(g,today().slice(0,7))))}</p></div><div class="mn-number"><strong>${Math.round(g.saved/g.target*100)}%</strong>${actions('goal',g.id)}</div><div class="mn-track"><i style="width:${Math.min(100,g.saved/g.target*100)}%"></i></div></div>`).join(''):blank(t.noGoals))+`<p class="mn-detail">${esc(t.manualGoal)}</p>`,btn(t.addGoal,'new-goal'))}
  ${panel(t.bills,(bills.length?bills.map(b=>`<div class="mn-record"><div><strong>${esc(b.name)}</strong><p class="${b.date<today()?'mn-neg':''}">${esc(date(b.date))} ${b.date.slice(0,4)} · ${esc(d.accounts.find(a=>a.id===b.account)?.name)}${b.monthly?' · '+esc(t.repeat):''}</p></div><div class="mn-number"><strong>${esc(amount(b.amount))}</strong><button type="button" class="mn-link" data-action="pay" data-id="${esc(b.id)}">${esc(t.paid)}</button>${actions('bill',b.id)}</div></div>`).join(''):blank(t.noBills))+`<p class="mn-detail">${esc(t.billsHelp)}</p>`,btn(t.addBill,'new-bill'))}</div>`
 }
 function settings(){
 return preferences()+panel(t.settings,`<div class="mn-settings">${!sample?'<small>'+tr('Última exportación solicitada en este navegador · ','Last export requested in this browser · ')+esc(pref('backup')||'—')+'</small>':''}<p>${esc(t.privacy)} ${esc(t.demoWarning)}</p><p>${esc(t.noMixed)}</p><div class="mn-record"><div><strong>${esc(t.backup)}</strong><p>${esc(t.backupHelp)}</p></div>${btn(t.backup,'backup')}</div><div class="mn-record"><div><strong>${esc(t.restore)}</strong><p>JSON</p></div>${btn(t.restore,'restore')}</div><div class="mn-record"><div><strong>${esc(t.exportCsv)}</strong></div>${btn(t.exportCsv,'csv')}</div><div class="mn-record"><div><strong>${esc(sample?t.resetDemo:t.clear)}</strong></div>${btn(sample?t.resetDemo:t.clear,'clear')}</div></div>`)
 }
 function render(){
  q<HTMLSelectElement>('[data-currency]').value=currency; q<HTMLInputElement>('[data-month]').value=month;
  q('[data-heading]').textContent=t[view];
  root.dataset.view=view;root.dataset.theme=theme;root.dataset.land=land;
  const maskButton=q('[data-toolmask]');maskButton.hidden=view==='overview';maskButton.innerHTML=icon(masked?'blind':'eye');maskButton.setAttribute('aria-label',masked?tr('Mostrar importes','Show amounts'):tr('Ocultar importes','Hide amounts'));
  q('.mn-foot').classList.toggle('v3welcome',view==='overview'&&!get().accounts.some(a=>a.currency===currency));q('[data-demo-banner] span').textContent=tr('Ejemplo · cambios temporales','Sample · temporary changes');
  const long=monthName(month).replace(' de ',' ');q('[data-period]').textContent=long.charAt(0).toUpperCase()+long.slice(1);
  q('[data-action=today]').hidden=month===today().slice(0,7);
  q('[data-action=prev]').toggleAttribute('disabled',month==='1900-01');
  q('[data-action=next]').toggleAttribute('disabled',month==='2199-12');
  q('.mn-add').hidden=!get().accounts.length||view==='settings';root.classList.toggle('has-add',!q('.mn-add').hidden);
  q('.mn-month-control').hidden=view==='accounts'||view==='settings';
  
  root.querySelectorAll<HTMLElement>('[data-nav]').forEach(b=>b.dataset.nav===view?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  q('[data-demo-banner]').hidden=!sample; q('[data-demo-toggle]').hidden=!!sample;
  q('[data-view]').innerHTML=({overview,movements,accounts,plan,settings}[view])();
  if(view==='overview'&&!sample&&data.movements.length>0&&(!pref('backup')||Date.now()-Date.parse(pref('backup')!)>30*86400000))q('[data-view]').insertAdjacentHTML('beforeend',`<div class="v3reminder"><span>${tr('Tus datos viven en este navegador. Guardá una copia para recuperarlos si lo cambiás.','Keep a backup to recover your records if you change browsers.')}</span>${btn(t.backup,'backup')}</div>`);
 }
 function go(v:View){view=v;catFilter=null;summaryCache=null;search='';typeFilter='all';render();window.scrollTo({top:0,behavior:'instant'})}
 const field=(label:string,html:string,wide=false)=>`<label class="mn-field ${wide?'wide':''}"><span>${esc(label)}</span>${html}</label>`;
 const input=(name:string,value:unknown='',type='text',attrs='')=>`<input name="${name}" type="${type}" value="${esc(value)}" ${attrs}>`;
 const select=(name:string,arr:readonly [string,string][],value:string)=>`<select name="${name}" required>${opts(arr,value)}</select>`;
 const categoryOptions=(kind:Kind)=> (kind==='income'?incomeCategories:expenseCategories).map(c=>[c,category(c)] as [string,string]);
 const accountOptions=()=>get().accounts.map(a=>[a.id,a.name+' · '+a.currency] as [string,string]);
 const curOpts=()=>currencies.map(c=>[c,c] as [string,string]);
 const moneyField=(name:string,value:number|undefined,label:string,required=true)=>field(label,input(name,value===undefined?'':major(value),'text',`inputmode="decimal" maxlength="14" ${required?'required':''}`));
 function open(entity:Entity,ref?:string){
  const d=get();
  if((entity==='movement'||entity==='bill')&&!d.accounts.length){notify(t.noAccount);open('account');return}
  edit={entity,...(ref?{id:ref}:{})};
  const a=d.accounts.find(a=>a.id===ref), m=d.movements.find(m=>m.id===ref), b=d.budgets.find(b=>b.id===ref), g=d.goals.find(g=>g.id===ref), bill=d.bills.find(b=>b.id===ref);
  const nameField=(value:string)=>field(t.name,input('name',value,'text','required maxlength="100"'),true);
  const dayField=(value:string,label=t.date)=>field(label,input('date',value,'date','required min="1900-01-01" max="2199-12-31"'));
  const chosen=d.accounts.find(a=>a.currency===currency)?.id??d.accounts[0]?.id??'';
  let fields='';
  if(entity==='account'){
   const used=a&& (d.movements.some(m=>m.account===a.id||m.to===a.id)||d.bills.some(b=>b.account===a.id));
   fields=nameField(a?.name??'')+field(t.currency,used?input('currency',a.currency,'text','readonly'):select('currency',curOpts(),a?.currency??currency))+moneyField('opening',a?.opening??0,t.opening)+`<p class="mn-detail" style="grid-column:1/-1">${esc(t.openingHelp)}</p>`+field(tr('Color','Color'),select('color',(es?['Azul','Verde','Cobre','Violeta','Rosa']:['Blue','Green','Copper','Violet','Rose']).map((x,i)=>[String(i),x] as [string,string]),String(a?.color??0)))+field(tr('Ahorro · excluir del disponible','Savings · exclude from spending'),`<input type="checkbox" name="reserve" ${a?.reserve?'checked':''}>`);
  }
  if(entity==='movement')fields=`<div class="mn-choose" role="group" aria-label="${esc(t.kind)}">${(['expense','income','transfer'] as const).map(k=>`<button type="button" data-action="kind" data-id="${k}">${esc(t[k])}</button>`).join('')}<input type="hidden" name="kind" value="${m?.kind??'expense'}"></div>`+field(t.account,select('account',accountOptions(),m?.account??chosen),true)+`<div class="mn-field wide" data-category-wrap>${field(t.category,select('category',categoryOptions(m?.kind??'expense'),m?.category??'other'))}</div><div class="mn-field wide" data-dest-wrap hidden>${field(t.destination,select('to',accountOptions(),m?.to??''))}</div>`+moneyField('amount',m?.amount,t.amount)+dayField(m?.date??(month===today().slice(0,7)?today():month+'-01'))+field(t.note,input('note',m?.note??'','text','maxlength="200"'),true);
  if(entity==='budget')fields=field(t.category,select('category',categoryOptions('expense'),b?.category??'food'),true)+field(t.currency,select('currency',curOpts(),b?.currency??currency))+field(t.month,input('month',b?.month??month,'month','required min="1900-01" max="2199-12"'))+moneyField('amount',b?.amount,t.amount);
  if(entity==='goal')fields=nameField(g?.name??'')+field(t.currency,select('currency',curOpts(),g?.currency??currency))+dayField(g?.date??monthShift(today().slice(0,7),3)+'-01',t.deadline)+moneyField('target',g?.target,t.target)+moneyField('saved',g?.saved??0,t.saved)+field(tr('Ilustración','Illustration'),select('art',[t.goals,t.housing,t.transport,t.education,t.health].map((x,i)=>[String(i),x] as [string,string]),String(g?.art??0)),true);
  if(entity==='bill')fields=nameField(bill?.name??'')+field(t.account,select('account',accountOptions(),bill?.account??chosen),true)+field(t.category,select('category',categoryOptions('expense'),bill?.category??'bills'),true)+moneyField('amount',bill?.amount,t.amount)+dayField(bill?.date??today())+field(t.repeat,`<input type="checkbox" name="monthly" ${bill?.monthly?'checked':''}>`,true);
  q('#mn-dialog-title').textContent=(ref?t.edit:({movement:t.addMovement,account:t.addAccount,budget:t.addBudget,goal:t.addGoal,bill:t.addBill}[entity]));
  dialog.dataset.entity=entity;
  q('[data-fields]').innerHTML=fields;
  if(entity==='movement'){
   const amountInput=q<HTMLInputElement>('[name=amount]');amountInput.placeholder='0,00';amountInput.autocomplete='off';
   const amountLabel=amountInput.closest('label')!; amountLabel.classList.add('mn-big-amount','wide');
   q('.mn-choose').after(amountLabel);
   amountLabel.insertAdjacentHTML('afterend',`<div class="v3keyboard"><button type="button" class="mn-link" data-action="keypad" aria-expanded="false">${tr('Teclado numérico','Number pad')}</button><div class="v3pad" hidden>${['1','2','3','4','5','6','7','8','9',es?',':'.','0','⌫'].map(x=>`<button type="button" data-action="digit" data-id="${x}">${x}</button>`).join('')}</div></div>`);
   q('[name=note]').closest('label')!.classList.remove('wide');
  }q('[data-form-error]').hidden=true;
  if(entity==='movement')updateMovement(true,m?.category,m?.to);
  if(!dialog.open)dialog.showModal();dialog.scrollTop=0;if(entity==='movement')q<HTMLInputElement>('[name=amount]').focus({preventScroll:true});
 }
 function updateMovement(initial=false,cat?:Category,to?:string){
  if(edit?.entity!=='movement')return;
  root.querySelectorAll<HTMLElement>('[data-action=kind]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===q<HTMLInputElement>('[name=kind]').value)));
  const kind=q<HTMLSelectElement>('[name=kind]').value as Kind, account=q<HTMLSelectElement>('[name=account]').value;
  const catEl=q<HTMLSelectElement>('[name=category]'), dest=q<HTMLSelectElement>('[name=to]');
  const prev=cat??catEl.value, oldTo=to??dest.value;
  q('[data-category-wrap]').hidden=kind==='transfer';catEl.disabled=kind==='transfer';
  if(kind!=='transfer')catEl.innerHTML=opts(categoryOptions(kind),prev);
  q('[data-dest-wrap]').hidden=kind!=='transfer';dest.disabled=kind!=='transfer';
  const a=get().accounts.find(a=>a.id===account);
  q('.mn-big-amount span').textContent=t.amount+' · '+(a?.currency??currency);
  if(kind==='transfer')dest.innerHTML=opts(accountOptions().filter(([i])=>i!==account&&get().accounts.find(a=>a.id===i)?.currency===a?.currency),oldTo);
  const blocked=kind==='transfer'&&!dest.options.length;
  if(!initial||blocked)q('[data-form-error]').hidden=!blocked;
  if(blocked)q('[data-form-error]').textContent=t.noTransfer;
 }
 function upsert<T extends {id:string}>(list:T[],value:T):T[]{return list.some(x=>x.id===value.id)?list.map(x=>x.id===value.id?value:x):[...list,value]}
 function onSubmit(ev:SubmitEvent){
  ev.preventDefault();
  if(dialog.dataset.entity==='preferences'){
   try{
    const day=Number(q<HTMLInputElement>('[name=payday]').value),buffer=minor(q<HTMLInputElement>('[name=buffer]').value,true);
    const d=get();commit({...d,plans:{...d.plans,[currency]:{day,buffer}}});dialog.close()
   }catch{q('[data-form-error]').hidden=false;q('[data-form-error]').textContent=t.invalid}return
  }
  if(!edit)return;
  const f=new FormData(form), val=(k:string)=>String(f.get(k)??'').trim();
  const d=get(), next:Data={...d}, ref=edit.id??id(), entity=edit.entity;
  try{
   if(entity==='account'){const a:Account={id:ref,name:val('name'),currency:val('currency') as Currency,opening:minor(val('opening'),true),reserve:f.has('reserve'),color:+val('color')};next.accounts=upsert(d.accounts,a);if(!edit.id){currency=a.currency; next.currency=currency}}
   if(entity==='movement'){const kind=val('kind') as Kind,a=d.accounts.find(a=>a.id===val('account'));if(kind==='transfer'&&!val('to'))throw Error('noTransfer');const m:Movement={id:ref,kind,account:val('account'),category:kind==='transfer'?'other':val('category') as Category,amount:minor(val('amount')),date:val('date'),note:val('note'),...(kind==='transfer'?{to:val('to')}:{})};next.movements=upsert(d.movements,m);if(a){currency=a.currency;month=m.date.slice(0,7);next.currency=currency}}
   if(entity==='budget'){const b:Budget={id:ref,currency:val('currency') as Currency,month:val('month'),category:val('category') as Budget['category'],amount:minor(val('amount'))};if(d.budgets.some(x=>x.id!==ref&&x.currency===b.currency&&x.month===b.month&&x.category===b.category))throw Error('noBudgetDup');next.budgets=upsert(d.budgets,b);currency=b.currency;month=b.month;next.currency=currency}
   if(entity==='goal'){const g:Goal={id:ref,name:val('name'),currency:val('currency') as Currency,target:minor(val('target')),saved:minor(val('saved'),true),date:val('date'),art:+val('art')};next.goals=upsert(d.goals,g);currency=g.currency;next.currency=currency}
   if(entity==='bill'){const b:Bill={id:ref,name:val('name'),account:val('account'),category:val('category') as Bill['category'],amount:minor(val('amount')),date:val('date'),monthly:f.has('monthly'),anchor:d.bills.find(b=>b.id===ref&&b.date===val('date')&&b.monthly)?.anchor??+val('date').slice(8)};next.bills=upsert(d.bills,b);currency=d.accounts.find(a=>a.id===b.account)?.currency??currency;next.currency=currency}
   const achieved=entity==='goal'&&next.goals.some(g=>g.id===ref&&g.saved>=g.target)&&!d.goals.some(g=>g.id===ref&&g.saved>=g.target);
   commit(next);if(achieved){if(!matchMedia('(prefers-reduced-motion: reduce)').matches)root.querySelector('.mn-alert')?.animate?.([{transform:'translate(-50%,20px)'},{transform:'translate(-50%,0)'}],{duration:300});notify(tr('¡Meta alcanzada!','Goal reached!'))}if(!sample)emitMonetra('record_saved');dialog.close();edit=null;
  }catch(e){const msg=e instanceof Error?e.message:'';q('[data-form-error]').textContent=msg==='amount'?(es?'Ingresá un importe válido con hasta dos decimales.':'Enter a valid amount with up to two decimals.'):msg in t?t[msg as keyof Copy]:t.invalid;q('[data-form-error]').hidden=false}
 }
 function del(entity:Entity,ref:string){
  const d=get();if(entity==='account'&&(d.movements.some(m=>m.account===ref||m.to===ref)||d.bills.some(b=>b.account===ref))){notify(t.noDelete,true);return}
  if(!confirm(t.confirmDelete))return;
  const next={...d};
  switch(entity){case 'movement':next.movements=d.movements.filter(x=>x.id!==ref);break;case 'account':next.accounts=d.accounts.filter(x=>x.id!==ref);break;case 'budget':next.budgets=d.budgets.filter(x=>x.id!==ref);break;case 'goal':next.goals=d.goals.filter(x=>x.id!==ref);break;case 'bill':next.bills=d.bills.filter(x=>x.id!==ref)}
  commit(next);notify(t.deleted)
 }
 function download(name:string,text:string,mime:string){const url=URL.createObjectURL(new Blob([text],{type:mime}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000)}
 function example(){
   const d=demo(currency,month),a=d.accounts[0]!;
   d.accounts[1]!.reserve=true;d.accounts[1]!.color=1;
   const names=es?['Sueldo','Alquiler','Mercado','Transporte','Electricidad','Cine','','Supermercado','Farmacia','Tienda de ropa']:['Salary','Rent','Market','Transit','Electricity','Cinema','','Groceries','Pharmacy','Clothing'];
   if(es){a.name='Cuenta diaria';d.accounts[1]!.name='Ahorros';d.goals[0]!.name='Fondo de emergencia'}
   d.movements.forEach((m,i)=>{m.note=names[i]!;m.date=month+'-'+String(Math.max(1,Math.min(18,+today().slice(8))-18+Number(m.date.slice(8)))).padStart(2,'0')});
   const base=d.bills[0]!;
   d.bills.push({...base,id:'bill-2',name:es?'Electricidad':'Electricity',date:month+'-25',amount:base.amount*2},{...base,id:'bill-3',name:es?'Alquiler':'Rent',date:monthShift(month,1)+'-02',amount:d.movements[1]!.amount,category:'housing'});
   return d
 }
 if(root.hasAttribute('data-preview-demo')&&!data.accounts.length&&!corrupt&&!localStorageSafe())sample=example();
 function localStorageSafe(){try{return localStorage.getItem(key)!==null||localStorage.getItem(key+':example')==='off'}catch{return true}}
 let touch:{x:number;y:number;id:string}|null=null;
 root.addEventListener('touchstart',e=>{const row=(e.target as Element).closest<HTMLElement>('.mn-entry'),a=e.touches[0];touch=row&&a?{x:a.clientX,y:a.clientY,id:row.dataset.id!}:null},{passive:true});
 root.addEventListener('touchend',e=>{const a=e.changedTouches[0];if(touch&&a&&!masked&&touch.x-a.clientX>75&&Math.abs(touch.y-a.clientY)<26)open('movement',touch.id);touch=null},{passive:true});
 form.addEventListener('submit',onSubmit);
 dialog.addEventListener('close',()=>{edit=null});
 root.addEventListener('click',ev=>{
  const target=(ev.target as Element).closest<HTMLElement>('[data-action],[data-nav]');if(!target)return;
  try{
   if(target.dataset.nav){go(target.dataset.nav as View);return}
   const act=target.dataset.action!, ref=target.dataset.id??'';
   if(act.startsWith('new-')){open(act.slice(4) as Entity);return}
   if(act.startsWith('edit-')){if(masked&&!confirm(tr('El editor mostrará el importe. ¿Continuar?','Editing reveals the amount. Continue?')))return;open(act.slice(5) as Entity,ref);return}
   if(act.startsWith('delete-')){del(act.slice(7) as Entity,ref);return}
   if(act==='theme'||act==='land'){if(act==='theme')theme=ref;else land=ref;remember(act,ref);render();return}
   if(act==='day'){chosenDay=ref;render();q('[data-action=day][data-id="'+ref+'"]').focus({preventScroll:true});return}
   if(act==='dated'){open('movement');if(q('[name=date]'))q<HTMLInputElement>('[name=date]').value=ref;return}
   if(act==='history'){month=ref;go('overview');return}
   if(act==='configure'){configure();return}
   if(act==='close'){dialog.close();return}
   if(act==='prev'||act==='next'){summaryCache=null;month=monthShift(month,act==='prev'?-1:1);render();return}
   if(act==='today'){month=today().slice(0,7);render();return}
   if(act==='repeat-entry'){if(masked&&!confirm(tr('El editor mostrará el importe. ¿Continuar?','Editing reveals the amount. Continue?')))return;
    const source=get().movements.find(m=>m.id===ref);if(!source)return;
    open('movement',ref);edit={entity:'movement'};q('#mn-dialog-title').textContent=t.addMovement;q<HTMLInputElement>('[name=date]').value=today();return
   }
   if(act==='keypad'){
    const pad=q('.v3pad'),el=q<HTMLInputElement>('[name=amount]');pad.hidden=!pad.hidden;
    target.setAttribute('aria-expanded',String(!pad.hidden));el.readOnly=!pad.hidden;
    if(!pad.hidden){el.blur();el.setSelectionRange(0,el.value.length)}
    else el.focus();return
   }
   if(act==='digit'){
    const el=q<HTMLInputElement>('[name=amount]'),a=el.selectionStart??0,b=el.selectionEnd??0,del=ref==='⌫';
    const start=del&&a===b?Math.max(0,a-1):a;
    let insert=del?'':ref;if(!start&&/[.,]/.test(insert))insert='0'+insert;
    const next=el.value.slice(0,start)+insert+el.value.slice(b);
    if(/^\d{0,10}([.,]\d{0,2})?$/.test(next)){el.value=next;el.setSelectionRange(start+insert.length,start+insert.length)}
    return
   }
   if(act==='kind'){q<HTMLInputElement>('[name=kind]').value=ref;updateMovement();return}
   if(act==='mask'){masked=!masked;remember('mask',masked?'yes':'no');render();q(view==='overview'?'.mn-balance [data-action=mask]':'[data-toolmask]').focus({preventScroll:true});return}
   if(act==='planning'){go('plan');return}
   if(act==='category'){go('movements');typeFilter='expense';if(ref==='rest')summaryCache=summary(get(),currency,month).categories.slice(4).map(x=>x.category);else catFilter=ref as Category;render();return}
   if(act==='unfilter'){go('movements');return}
   if(act==='all'){go('movements');return}
   if(act==='demo'){
    if(sample&&sampleDirty&&!confirm(tr('Los cambios del ejemplo se perderán. ¿Salir? Para conservar una copia, cancelá y exportá desde Ajustes.','Sample changes will be lost. Exit? Cancel and export in Settings to keep a copy.')))return;
    sampleDirty=false;
    q('[data-alert]').hidden=true;catFilter=null;summaryCache=null;search='';typeFilter='all';month=today().slice(0,7);view='overview';window.scrollTo(0,0);
    if(sample){sample=null;currency=data.currency;try{localStorage.setItem(key+':example','off')}catch{}}else{sample=example()}render();return
   }
   if(act==='pay'){const b=get().bills.find(b=>b.id===ref);if(b&&confirm(t.paidNote))commit(payBill(get(),b,today()));return}
   if(act==='backup'){download('monetra-'+(sample?'demo-':'')+today()+'.json',JSON.stringify(get(),null,2),'application/json');if(!sample){remember('backup',today());emitMonetra('backup_exported');render()}return}
   if(act==='csv'){download('monetra-'+(sample?'demo-':'')+today()+'.csv',csv(get()),'text/csv;charset=utf-8');return}
   if(act==='restore'){if(sample){notify(t.demoWarning,true);return}q<HTMLInputElement>('[data-import]').click();return}
   if(act==='clear'){
    if(sample){if(confirm(t.confirmDelete)){sample=example();sampleDirty=false;render()}}else if(confirm(t.confirmClear)){const d=empty();d.currency=currency;commit(d,true)}
   }
  }catch(e){notify(e instanceof Error&&e.message in t?t[e.message as keyof Copy]:t.invalid,true)}
 });
 root.addEventListener('change',ev=>{
  const el=ev.target as HTMLInputElement;
  if(el.matches('[data-currency]')){summaryCache=null;currency=el.value as Currency;saveCurrency();render()}
  if(el.matches('[data-month]')&&validDate(el.value+'-01')){month=el.value;render()}
  if(el.matches('[data-filter]')){typeFilter=el.value;catFilter=null;summaryCache=null;render()}
  if(el.matches('[name=kind],[name=account]'))updateMovement();
  if(el.matches('[data-import]'))void (async()=>{const file=el.files?.[0];if(!file)return;try{if(file.size>8_000_000)throw Error();const d=validate(JSON.parse(await file.text()));if(confirm(t.confirmImport)){currency=d.currency;commit(d,true)}}catch{notify(t.invalid,true)}finally{el.value=''}})()
 });
 root.addEventListener('input',ev=>{
  const el=ev.target as HTMLInputElement;if(!el.matches('[data-search]'))return;
  search=el.value;const s=summary(get(),currency,month);
  q('[data-ledger]').innerHTML=ledger(sort(s.monthly).filter(matches),true)
 });
 window.addEventListener('storage',ev=>{if(ev.key!==key||sample)return;try{data=ev.newValue?validate(JSON.parse(ev.newValue)):empty();currency=data.currency;corrupt=false;render()}catch{notify(t.storageInvalid,true)}});
 render();if(corrupt)notify(t.storageInvalid,true);root.dataset.booted='';emitMonetra('app_open');
}
