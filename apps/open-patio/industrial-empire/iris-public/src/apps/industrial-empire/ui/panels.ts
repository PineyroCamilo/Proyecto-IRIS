// What the side sheet shows. Each panel gives a signature: while it stays the
// same only the figures are refreshed, so nothing jumps under a finger.
import { featIds, featKinds, feats, nextTier } from '../core/feats';
import { goodIcon } from '../art/goods';
import { buildingIds, families, goodIds, isMaker, lineIds, lines, links, makerFor, makerIds, makers, rules, techIds, techs, type BuildingId, type Family, type GoodId, type MakerId } from '../core/data';
import * as A from '../core/actions';
import { affordable, beds, beltCost, canFound, crewTotal, hireCost, isOffered, labRate, levelCost, levelsCost, lineCost, linkCost, maxLevel, nextMilestone, patentsNow, powerFactor, priceOf, slotsOf, stageOf, storeCap, storeSeconds, tapUnits, techOpen, truckRate, wattsMade, wattsNeeded, wattsOf, workRate, electrified } from '../core/economy';
import { short, span } from '../core/num';
import type { Game } from '../game';
import { goodImg, h, icon } from './dom';

export type PanelId = 'plant' | 'store' | 'research' | 'orders' | 'company' | 'settings' | BuildingId;
export interface View { title: string; kicker?: string; body: HTMLElement; live: () => void }
type Live = (() => void)[];

const set = (el: HTMLElement, text: string): void => { if (el.textContent !== text) el.textContent = text; };
const able = (b: HTMLButtonElement, ok: boolean): void => { if (b.getAttribute('aria-disabled') !== String(!ok)) b.setAttribute('aria-disabled', String(!ok)); };

/** Button with a price: its light says whether there is enough. */
function buy(g: Game, key: string, label: string, cost: () => number, go: () => unknown, live: Live, ready: () => boolean = () => true, unit: 'money' | 'ideas' = 'money'): HTMLButtonElement {
  const price = h('span', { class: `ie-price ie-${unit}` }), name = h('span', null, label), b = h('button', { type: 'button', class: 'ie-buy', key, on: { click: () => { if (b.getAttribute('aria-disabled') === 'true' || !go()) g.sound.play('no'); else g.changed(); } } }, name, price);
  live.push(() => { const c = cost(); set(price, short(c)); able(b, ready() && (unit === 'money' ? g.s.money : g.s.ideas) >= c); });
  return b;
}
const meter = (live: Live, value: () => number): HTMLElement => { const bar = h('i'); live.push(() => { bar.style.inlineSize = `${Math.max(0, Math.min(100, value() * 100)).toFixed(1)}%`; }); return h('span', { class: 'ie-meter', 'aria-hidden': 'true' }, bar); };

export function signature(g: Game, id: PanelId): string {
  const { s } = g;
  if (id === 'plant') return buildingIds.map((b) => `${s.plants[b].level > 0 ? 1 : isOffered(s, b) ? 0 : '-'}`).join('');
  if (id === 'store') return goodIds.filter((x) => s.stats.made[x] > 0).length + Object.values(s.policy).join();
  if (id === 'research') return s.tech.join() + (s.plants.lab.level > 0);
  if (id === 'orders') return s.orders.map((o) => o.id).join() + s.town + (s.plants.kiln.level > 0);
  if (id === 'company') return [s.patents, s.parks, canFound(s), g.choosing, s.feats.length, Object.values(s.lines).join()].join('|');
  if (id === 'settings') return g.settingsKey();
  const p = s.plants[id];
  return [p.level > 0, stageOf(id, p.level), p.crew, p.belt, s.links.length, s.tech.length, g.step, nextMilestone(p.level), p.level >= maxLevel(id), crewTotal(s) >= beds(s), isMaker(id) ? makerIds.map((m) => s.plants[m].level > 0).join('') : ''].join('|');
}

export function panel(g: Game, id: PanelId): View {
  switch (id) {
    case 'plant': return plant(g);
    case 'store': return store(g);
    case 'research': return research(g);
    case 'orders': return orders(g);
    case 'company': return company(g);
    case 'settings': return g.settingsPanel();
    default: return building(g, id);
  }
}
const done = (title: string, body: HTMLElement, live: Live, kicker?: string): View => { const run = () => live.forEach((f) => f()); run(); return { title, body, live: run, ...(kicker ? { kicker } : {}) }; };

function building(g: Game, id: BuildingId): View {
  const { s, x, f } = g, live: Live = [], [name, text] = x.buildings[id], body = h('div', { class: 'ie-body' }, h('p', { class: 'ie-lead' }, text)), p = s.plants[id], b = x.b;
  const maker = isMaker(id) ? makers[id] : null;
  if (maker) body.append(recipe(g, id as MakerId, live));
  if (!p.level) {
    body.append(buy(g, 'build', b.build, () => levelCost(s, id), () => g.upgrade(id, 1), live));
    return done(name, body, live);
  }
  if (maker) {
    const state = h('p', { class: 'ie-state' }); body.append(state);
    live.push(() => { const st = g.r.status[id as MakerId], lacks = g.r.lacks[id as MakerId]; state.dataset.s = st; set(state, st === 'idle' ? b.idle : st === 'short' && lacks ? f(b.short, { g: x.goods[lacks] }) : st === 'full' ? f(b.full, { g: x.goods[maker.good] }) : st === 'pile' ? f(b.pile, { g: x.goods[maker.good] }) : f(b.run, { n: Math.round((g.r.pace[id as MakerId] ?? 0) * 100) })); });
  }
  if (id === 'dock') body.append(dock(g, live));
  if (id === 'warehouse') { const t = h('p', { class: 'ie-fact' }); live.push(() => set(t, f(b.holds, { t: span(storeSeconds(s), x.units) }))); body.append(t, h('button', { type: 'button', class: 'ie-link', key: 'store', on: { click: () => g.open('store') } }, x.store.lead)); }
  if (id === 'housing') { const t = h('p', { class: 'ie-fact' }); live.push(() => set(t, f(b.beds, { a: crewTotal(s), b: beds(s) }))); body.append(t, h('p', { class: 'ie-note' }, b.bedsNext)); }
  if (id === 'lab') { const t = h('p', { class: 'ie-fact' }); live.push(() => set(t, p.crew ? f(b.ideasRate, { n: short(labRate(s)) }) : b.labNeeds)); body.append(t, h('button', { type: 'button', class: 'ie-link', key: 'research', on: { click: () => g.open('research') } }, x.research.title)); }
  if (id === 'power') { const t = h('p', { class: 'ie-fact' }); live.push(() => { const need = wattsNeeded(s); set(t, need ? f(b.supply, { a: `${short(wattsMade(s))} kW`, b: `${short(need)} kW` }) : b.supplyNone); }); body.append(t, meter(live, () => (wattsNeeded(s) ? wattsMade(s) / wattsNeeded(s) : 1))); }

  // Expand: how many levels, what it brings and what it costs.
  const top = maxLevel(id), box = h('section', { class: 'ie-grow' }), next = isMaker(id) || id === 'dock' || id === 'power' ? nextMilestone(p.level) : null;
  if (p.level >= top) box.append(h('p', { class: 'ie-note' }, b.max));
  else {
    if (next) { const prev = [0, 10, 25, 50, 75, 100, 150, 200, 250, 300, 350, 400, 450, 500, 600, 700, 800, 900].filter((m) => m < next).at(-1) ?? 0; box.append(h('p', { class: 'ie-note' }, f(b.next, { n: next })), meter(live, () => (p.level - prev) / (next - prev))); }
    const count = (): number => { const left = top - p.level; return g.step === 'next' ? Math.min(left, (next ?? p.level + 10) - p.level) : g.step === 'max' ? Math.max(1, affordable(s, id)) : Math.min(left, g.step); };
    const opts: [typeof g.step, string][] = [[1, b.by1], [10, b.by10], ...(next ? [['next', b.byNext] as [typeof g.step, string]] : []), ['max', b.byMax]];
    const label = h('span'), price = h('span', { class: 'ie-price ie-money' }), go = h('button', { type: 'button', class: 'ie-buy', key: 'up', on: { click: () => { if (g.upgrade(id, count())) g.changed(); else g.sound.play('no'); } } }, label, price);
    live.push(() => { const n = count(), c = levelsCost(s, id, n); set(label, n === 1 ? b.upgrade1 : f(b.upgrade, { n })); set(price, short(c)); able(go, s.money >= c); });
    box.append(h('div', { class: 'ie-steps', role: 'radiogroup', 'aria-label': b.upgrade.replace('{n}', '') }, opts.map(([v, t]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(g.step === v), key: `step${v}`, on: { click: () => { g.step = v; g.changed(); } } }, t))), go);
  }
  body.append(box);
  if (slotsOf(id, p.level)) body.append(people(g, id, live));
  if (maker) body.append(hands(g, id as MakerId, live), works(g, id as MakerId, live));
  const v = done(name, body, live, f(b.level, { n: p.level }));
  return v;
}

function recipe(g: Game, id: MakerId, live: Live): HTMLElement {
  const { s, x, f } = g, m = makers[id], cell = (good: GoodId, n: string | null, role: string) => h('li', { class: role }, goodImg(goodIcon(good)), h('span', null, n ? h('b', null, n) : null, x.goods[good]));
  const rate = h('b'), box = h('ul', { class: 'ie-recipe', role: 'list' }, (Object.entries(m.needs) as [GoodId, number][]).map(([k, q]) => cell(k, String(q), 'in')), h('li', { class: 'to', 'aria-hidden': 'true' }, icon('arrow')), h('li', { class: 'out' }, goodImg(goodIcon(m.good)), h('span', null, x.goods[m.good])));
  const line = h('p', { class: 'ie-rate' }, rate);
  live.push(() => { const r = s.plants[id].level ? workRate(s, id) * (g.r.pace[id] ?? 0) : m.rate; set(rate, r >= 1 ? f(x.units.perSec, { n: short(r) }) : f(x.units.perMin, { n: short(r * 60) })); });
  return h('div', { class: 'ie-flow' }, box, line);
}
function people(g: Game, id: BuildingId, live: Live): HTMLElement {
  const { s, x, f } = g, b = x.b, p = s.plants[id], slots = slotsOf(id, p.level), free = p.crew < slots;
  const box = h('section', { class: 'ie-row' }, h('div', null, h('h3', null, b.crew), h('span', { class: 'ie-crew', role: 'img', 'aria-label': f(b.crewOf, { a: p.crew, b: slots }) }, Array.from({ length: slots }, (_, i) => { const q = icon('person'); if (i < p.crew) q.classList.add('on'); return q; }))));
  if (!free) box.append(h('p', { class: 'ie-note' }, b.crewFull));
  else if (crewTotal(s) < beds(s)) box.append(buy(g, 'hire', b.hire, () => hireCost(s), () => g.hire(id), live));
  else {
    const from = buildingIds.filter((o) => o !== id && s.plants[o].crew > 1).sort((a, c) => s.plants[c].crew - s.plants[a].crew)[0];
    if (from && !p.crew) box.append(h('button', { type: 'button', class: 'ie-plain', key: 'bring', on: { click: () => { if (A.transfer(s, from, id)) { g.sound.play('hire'); g.changed(); } } } }, f(b.bring, { b: x.buildings[from][0] })));
    box.append(h('button', { type: 'button', class: 'ie-link', key: 'beds', on: { click: () => g.select('housing') } }, b.noBeds));
  }
  return box;
}
function hands(g: Game, id: MakerId, live: Live): HTMLElement {
  const { s, x, f } = g, b = x.b, good = makers[id].good, box = h('section', { class: 'ie-hands' });
  const work = h('button', { type: 'button', class: 'ie-plain', key: 'work', on: { click: () => g.work(id) } }); live.push(() => set(work, f(b.work, { n: g.qty(tapUnits(s, id), good) }))); box.append(work);
  if (!s.plants[id].belt) { const haul = h('button', { type: 'button', class: 'ie-plain', key: 'haul', on: { click: () => { if (A.haul(s, id)) { g.sound.play('clink'); g.changed(); } } } }); live.push(() => { set(haul, f(b.haul, { n: g.qty(Math.floor(s.pile[good]), good) })); able(haul, s.pile[good] >= 1); }); box.append(haul); }
  return box;
}
/** Belt, cableways and electricity: what connects this workshop to the rest. */
function works(g: Game, id: MakerId, live: Live): HTMLElement {
  const { s, x, f } = g, b = x.b, box = h('div', { class: 'ie-works' });
  const row = (key: string, title: string, text: string, on: boolean, cost: () => number, go: () => unknown) => h('section', { class: 'ie-row' }, h('div', null, h('h3', null, title), h('p', { class: 'ie-note' }, text)), on ? h('p', { class: 'ie-ok' }, icon('check'), b.installed) : buy(g, key, b.buy, cost, go, live));
  box.append(row('belt', b.belt, b.beltText, s.plants[id].belt, () => beltCost(id), () => g.belt(id)));
  for (const l of links.filter((q) => q.to === id)) if (s.plants[l.from].level) box.append(row(`link-${l.id}`, f(b.link, { b: x.buildings[l.from][0] }), b.linkText, s.links.includes(l.id), () => linkCost(l), () => g.link(l.id)));
  if (electrified(s)) { const t = h('p', { class: 'ie-note' }); live.push(() => set(t, wattsOf(s, id) ? f(b.powerText, { n: Math.round((powerFactor(s, id) - 1) * 100) }) : b.powerOff)); box.append(h('section', { class: 'ie-row' }, h('div', null, h('h3', null, b.power), t))); }
  return box;
}
function dock(g: Game, live: Live): HTMLElement {
  const { s, x, f } = g, t = h('p', { class: 'ie-fact' }), b = h('button', { type: 'button', class: 'ie-plain', key: 'truck', on: { click: () => g.sell() } });
  live.push(() => { set(t, f(x.b.trucks, { n: short(truckRate(s)) })); const n = goodIds.reduce((a, q) => a + A.sellable(s, q), 0); set(b, n >= 1 ? x.b.truckNow : x.b.truckEmpty); able(b, n >= 1); });
  return h('section', { class: 'ie-hands' }, t, b);
}

function plant(g: Game): View {
  const { s, x, f } = g, live: Live = [], body = h('div', { class: 'ie-body' }), list = h('ul', { class: 'ie-list', role: 'list' });
  for (const id of buildingIds) {
    if (!s.plants[id].level && !isOffered(s, id)) continue;
    const side = h('span', { class: 'ie-side' }), sub = h('span', { class: 'ie-sub' });
    live.push(() => { const p = s.plants[id]; set(side, p.level ? f(x.b.level, { n: p.level }) : short(levelCost(s, id))); side.classList.toggle('ie-money', !p.level); side.classList.toggle('can', !p.level && s.money >= levelCost(s, id)); const st = isMaker(id) && p.level ? g.r.status[id] : null, lacks = isMaker(id) ? g.r.lacks[id] : null; set(sub, !p.level ? x.b.build : st === 'idle' ? x.b.idle : st === 'short' && lacks ? f(x.b.short, { g: x.goods[lacks] }) : st === 'full' || st === 'pile' ? f(x.b.full, { g: x.goods[makers[id as MakerId].good] }) : isMaker(id) ? f(x.units.perSec, { n: short(workRate(s, id) * (g.r.pace[id] ?? 0)) }) : x.buildings[id][1]); sub.dataset.s = st ?? ''; });
    list.append(h('li', null, h('button', { type: 'button', key: id, on: { click: () => g.select(id) } }, isMaker(id) ? goodImg(goodIcon(makers[id].good)) : h('span', { class: 'ie-mono' }, icon(({ dock: 'truck', warehouse: 'store', housing: 'home', lab: 'research', power: 'plant' } as const)[id])), h('span', null, h('b', null, x.buildings[id][0]), sub), side)));
  }
  body.append(list);
  return done(x.ui.plant, body, live);
}

function store(g: Game): View {
  const { s, x, f } = g, live: Live = [], t = x.store, body = h('div', { class: 'ie-body' }), known = goodIds.filter((q) => s.plants[makerFor[q]].level > 0 || s.stock[q] > 0.5);
  body.append(h('p', { class: 'ie-lead' }, t.autoText));
  const list = h('ul', { class: 'ie-goods', role: 'list' });
  for (const q of known) {
    const n = h('b'), pr = h('span', { class: 'ie-price ie-money' }), name = x.goods[q];
    live.push(() => { set(n, f(x.b.crewOf, { a: short(Math.floor(s.stock[q])), b: short(storeCap(s, q)) })); set(pr, short(priceOf(s, q))); });
    const pick = h('div', { class: 'ie-steps', role: 'radiogroup', 'aria-label': `${t.lead}: ${name}` }, (['auto', 'sell', 'keep'] as const).map((v) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(s.policy[q] === v), key: `${q}-${v}`, on: { click: () => { A.setPolicy(s, q, v); g.changed(); } } }, t[v])));
    list.append(h('li', null, goodImg(goodIcon(q)), h('div', { class: 'ie-g' }, h('h3', { class: 'ie-cap' }, name), n, pr), meter(live, () => s.stock[q] / storeCap(s, q)), pick));
  }
  body.append(list);
  return done(t.title, body, live);
}

function research(g: Game): View {
  const { s, x, f } = g, live: Live = [], t = x.research, body = h('div', { class: 'ie-body' }, h('p', { class: 'ie-lead' }, s.plants.lab.level ? t.lead : t.office));
  const now = techIds.filter((q) => techOpen(s, q)), later = techIds.filter((q) => !s.tech.includes(q) && !techOpen(s, q));
  if (!now.length && !later.length) body.append(h('p', { class: 'ie-fact' }, t.none));
  body.append(h('ul', { class: 'ie-techs', role: 'list' }, now.map((q) => h('li', null, h('h3', null, x.techs[q][0]), h('p', { class: 'ie-note' }, x.techs[q][1]), buy(g, `t-${q}`, t.go, () => techs[q].cost, () => g.research(q), live, () => true, 'ideas')))));
  if (later.length) body.append(h('details', { class: 'ie-more' }, h('summary', { key: 'later' }, t.later), h('ul', { role: 'list' }, later.map((q) => h('li', null, h('b', null, x.techs[q][0]), h('span', null, x.techs[q][1]), h('small', null, f(t.needs, { t: techs[q].needs.filter((n) => !s.tech.includes(n)).map((n) => x.techs[n][0]).join(', ') })))))));
  if (s.tech.length) body.append(h('details', { class: 'ie-more' }, h('summary', { key: 'known' }, t.done), h('ul', { role: 'list' }, s.tech.map((q) => h('li', null, h('b', null, x.techs[q][0]), h('span', null, x.techs[q][1]))))));
  return done(t.title, body, live);
}

function orders(g: Game): View {
  const { s, x, f } = g, live: Live = [], t = x.orders, body = h('div', { class: 'ie-body' });
  if (!s.plants.kiln.level && !s.orders.length) { body.append(h('p', { class: 'ie-lead' }, t.closed)); return done(t.title, body, live); }
  body.append(h('p', { class: 'ie-lead' }, t.lead));
  body.append(h('ul', { class: 'ie-orders', role: 'list' }, s.orders.map((o) => {
    const have = h('span', { class: 'ie-sub' }), b = h('button', { type: 'button', class: 'ie-buy', key: `o-${o.id}`, on: { click: () => { if (g.deliver(o.id)) g.changed(); else g.sound.play('no'); } } }, h('span', null, t.deliver));
    live.push(() => { set(have, f(t.have, { a: short(Math.floor(Math.min(s.stock[o.good], o.qty))), b: short(o.qty) })); able(b, s.stock[o.good] >= o.qty); });
    return h('li', null, goodImg(goodIcon(o.good)), h('div', null, h('h3', null, f(s.raised.includes(o.place) ? t.grown : t.for, { p: x.places[o.place]! })), h('p', null, f(t.line, { n: short(o.qty), g: x.goods[o.good] }))), meter(live, () => s.stock[o.good] / o.qty), have, h('p', { class: 'ie-note' }, f(t.pay, { a: short(o.pay), b: short(o.ideas) })), h('div', { class: 'ie-pair' }, b, h('button', { type: 'button', class: 'ie-plain', key: `s-${o.id}`, on: { click: () => { if (A.swapOrder(s, o.id)) g.changed(); } } }, t.swap)));
  })));
  if (s.orders.length < rules.orders) { const w = h('p', { class: 'ie-note' }); live.push(() => set(w, f(t.next, { t: span(Math.max(1, s.orderWait), x.units) }))); body.append(w); }
  if (s.town) body.append(h('section', { class: 'ie-row' }, h('p', null, f(t.town, { n: Math.min(24, s.town) })), h('button', { type: 'button', class: 'ie-plain', key: 'town', on: { click: () => g.town() } }, t.see)));
  return done(t.title, body, live);
}

function company(g: Game): View {
  const { s, x, f } = g, live: Live = [], t = x.company, body = h('div', { class: 'ie-body' });
  if (s.vocation) body.append(h('p', { class: 'ie-fact' }, f(t.trade, { f: x.families[s.vocation][0] })));
  const hand = h('section', { class: 'ie-hand' }, h('h3', null, t.hand), h('p', null, t.handText));
  if (canFound(s)) {
    const now = h('p', { class: 'ie-fact' }); live.push(() => set(now, f(t.now, { n: short(patentsNow(s)) }))); hand.append(now);
    hand.append(h('fieldset', { class: 'ie-trades' }, h('legend', null, t.choose), families.map((q: Family) => h('label', null, h('input', { type: 'radio', name: 'trade', value: q, checked: g.choosing === q, key: `f-${q}`, on: { change: () => { g.choosing = q; g.changed(); } } }), h('span', null, h('b', null, x.families[q][0]), h('small', null, x.families[q][1]), s.mastery[q] ? h('small', null, f(t.mastery, { n: s.mastery[q] * 15 })) : null)))));
    const b = h('button', { type: 'button', class: 'ie-buy', key: 'found', 'aria-disabled': String(!g.choosing), on: { click: () => { if (g.choosing) g.found(g.choosing); } } }, h('span', null, t.confirm)); hand.append(b);
  } else {
    const pr = h('p', { class: 'ie-sub' }); live.push(() => set(pr, f(t.progress, { a: short(Math.min(s.earned, rules.found.from)), b: short(rules.found.from) })));
    hand.append(h('p', { class: 'ie-note' }, f(t.notYet, { n: short(rules.found.from) })), meter(live, () => Math.log10(1 + s.earned) / Math.log10(rules.found.from)), pr);
  }
  body.append(hand);
  if (s.parks || s.patents) body.append(h('section', null, h('h3', null, t.patents), h('p', { class: 'ie-fact' }, f(t.have, { n: short(s.patents) })), h('p', { class: 'ie-note' }, t.patentsText), h('ul', { class: 'ie-techs', role: 'list' }, lineIds.map((q) => { const top = s.lines[q] >= lines[q].max, c = lineCost(s, q); return h('li', null, h('h3', null, x.lines[q][0]), h('p', { class: 'ie-note' }, x.lines[q][1]), h('small', null, f(t.level, { n: s.lines[q] })), top ? h('p', { class: 'ie-ok' }, icon('check'), t.top) : h('button', { type: 'button', class: 'ie-buy', key: `l-${q}`, 'aria-disabled': String(s.patents < c), on: { click: () => { if (A.invest(s, q)) { g.sound.play('idea'); g.changed(); } else g.sound.play('no'); } } }, h('span', null, f(t.invest, { n: c })))); }))));
  const stat = (k: string, v: () => string) => { const d = h('dd'); live.push(() => set(d, v())); return [h('dt', null, k), d]; };
  body.append(h('section', null, h('h3', null, t.stats), h('dl', { class: 'ie-stats' }, stat(t.total, () => short(s.total)), stat(t.made, () => short(goodIds.reduce((n, q) => n + s.stats.made[q], 0))), stat(t.orders, () => short(s.stats.orders)), stat(t.hired, () => short(s.stats.hired)), stat(t.parks, () => String(s.parks)), stat(t.played, () => span(s.stats.played, x.units)))));
  const sum = h('p', { class: 'ie-fact' }); live.push(() => set(sum, f(x.feats.total, { a: s.feats.length, b: featIds.length, n: s.feats.length * 2 })));
  hand.before(h('section', null, h('h3', null, x.feats.title), sum, h('p', { class: 'ie-note' }, x.feats.note), h('ul', { class: 'ie-feats', role: 'list' }, featKinds.map((k) => { const q = nextTier(s, k), n = q?.n ?? feats[k].tiers.at(-1)!, how = h('b'); live.push(() => set(how, q ? `${short(Math.min(n, feats[k].of(s)))} / ${short(n)}` : x.feats.done)); return h('li', null, h('span', null, f(x.feats.of[k], { n: short(n) })), how, meter(live, () => feats[k].of(s) / n)); }))));
  return done(t.title, body, live);
}
