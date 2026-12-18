// A patient player used to measure the pace of the economy. It plays with the
// same actions as a person and can't see anything a person wouldn't.
import { buyBelt, buyLink, canHire, deliver, found, haul, hire, invest, research, sell, transfer, upgrade, work } from '../../../src/apps/industrial-empire/core/actions';
import { buildingIds, links, lineIds, makerIds, makers, techIds, techs, type BuildingId, isMaker } from '../../../src/apps/industrial-empire/core/data';
import { beds, beltCost, canFound, crewTotal, hireCost, isOffered, levelCost, lineCost, linkCost, patentsNow, priceOf, slotsOf, storeCap, techOpen, truckRate, valueRate, wattsMade, wattsNeeded, workRate, nextMilestone, levelsCost } from '../../../src/apps/industrial-empire/core/economy';
import { step } from '../../../src/apps/industrial-empire/core/sim';
import { advance, handOver, missionOf } from '../../../src/apps/industrial-empire/core/story';
import type { State } from '../../../src/apps/industrial-empire/core/state';

export interface Mark { t: number; what: string }
export interface Style { /** Taps per second while present. */ taps: number; /** Seconds between decisions. */ think: number; founds: boolean; /** Follows the campaign: hands materials over and collects the pay. */ story?: boolean }

export function play(s: State, seconds: number, style: Style, marks: Mark[] = [], t0 = 0): State {
  const dt = Math.min(1, style.think);
  let think = 0, inc = 0;
  const seen = new Set(marks.map((m) => m.what));
  const mark = (t: number, what: string) => { if (!seen.has(what)) { seen.add(what); marks.push({ t, what }); } };
  for (let t = 0; t < seconds; t += dt) {
    const r = step(s, dt); inc += (r.income / dt - inc) * Math.min(1, dt * 0.05);
    // Hands: the sawmill at first, and whatever has nobody working in it.
    let hands = style.taps * dt;
    for (const id of [...makerIds].reverse()) {
      if (hands <= 0) break;
      if (!s.plants[id].level) continue;
      if (!s.plants[id].belt && s.pile[makers[id].good] > 4) { haul(s, id); hands -= 1; }
      if (hands > 0 && work(s, id) > 0) hands -= 1;
    }
    if (!s.plants.dock.level && style.taps) sell(s);
    think += dt;
    if (think >= style.think) {
      think = 0;
      decide(s, !!style.story);
      if (style.story) { handOver(s); for (let g = advance(s, inc); g; g = advance(s, inc)) mark(t0 + t, `mission ${g.m.i + 1}${g.end ? ' END' : ''}`); }
      for (const id of buildingIds) if (s.plants[id].level) mark(t0 + t, id);
      for (const x of s.tech) mark(t0 + t, `tech:${x}`);
      if (crewTotal(s)) mark(t0 + t, 'first hire');
      if (makerIds.some((m) => s.plants[m].belt)) mark(t0 + t, 'first belt');
      if (s.links.length) mark(t0 + t, 'first cableway');
      if (canFound(s)) mark(t0 + t, `can found ${s.parks + 1}`);
      if (style.founds && canFound(s) && patentsNow(s) >= Math.max(14, 0.6 * (s.patents + lineIds.reduce((n, l) => n + s.lines[l] * 3, 0)))) {
        mark(t0 + t, `founded ${s.parks + 1} (+${patentsNow(s)})`);
        s = found(s, (['metal', 'mineral', 'tech', 'wood'] as const)[s.parks % 4]!, 0)!;
        for (let i = 0; i < 60; i++) { const l = lineIds.filter((x) => lineCost(s, x) <= s.patents * 0.5).sort((a, b) => lineCost(s, a) - lineCost(s, b))[0]; if (!l || !invest(s, l)) break; }
      }
    }
  }
  return s;
}

function decide(s: State, story = false): void {
  for (const o of [...s.orders]) deliver(s, o.id);
  const t = techIds.filter((x) => techOpen(s, x)).sort((a, b) => techs[a].cost - techs[b].cost)[0];
  if (t) research(s, t);
  for (let i = 0; i < 25; i++) if (!buyBest(s) && !(story && chase(s))) break;
}
/** Someone who follows the campaign card spends on what the mission asks first. */
function chase(s: State): boolean {
  const m = missionOf(s); if (!m) return false; const a = m.aim;
  const lift = (id: BuildingId) => isOffered(s, id) && levelCost(s, id) <= s.money && upgrade(s, id) > 0;
  if (a.k === 'level') return s.plants[a.b].level < a.n && lift(a.b);
  if (a.k === 'every') return makerIds.filter((id) => s.plants[id].level < a.n).sort((x, y) => levelCost(s, x) - levelCost(s, y)).some(lift);
  if (a.k === 'belts') return makerIds.filter((id) => s.plants[id].level && !s.plants[id].belt && beltCost(id) <= s.money).some((id) => buyBelt(s, id));
  if (a.k === 'links') return links.filter((l) => !s.links.includes(l.id) && s.plants[l.from].level && s.plants[l.to].level && linkCost(l) <= s.money).some((l) => buyLink(s, l.id));
  if (a.k === 'crew') return buildingIds.some((id) => s.plants[id].level && canHire(s, id) === 'ok' && hire(s, id));
  if (a.k === 'tech') return techOpen(s, a.t) && research(s, a.t);
  return false;
}
function buyBest(s: State): boolean {
  // Someone in every building comes first.
  const empty = buildingIds.find((id) => s.plants[id].level > 0 && slotsOf(id, 1) > 0 && s.plants[id].crew === 0);
  if (empty) {
    const why = canHire(s, empty);
    if (why === 'ok') return hire(s, empty);
    if (why === 'beds') { const rich = buildingIds.filter((id) => s.plants[id].crew > 1).sort((a, b) => s.plants[b].crew - s.plants[a].crew)[0]; if (rich) return transfer(s, rich, empty); }
  }
  const options: { cost: number; gain: number; go: () => boolean }[] = [];
  const income = makerIds.reduce((n, id) => n + (s.plants[id].belt ? valueRate(s, id) : valueRate(s, id) * 0.3), 0) + 0.5;
  for (const id of makerIds) {
    if (!isOffered(s, id)) continue;
    const l = s.plants[id].level, own = valueRate(s, id);
    // What a starving workshop could make counts for its supplier.
    const g = makers[id].good, held = makerIds.filter((m) => makers[m].needs[g] && s.plants[m].level && s.stock[g] < 1 + workRate(s, m) * makers[m].needs[g]! * 4);
    const v = own + held.reduce((n, m) => n + valueRate(s, m) * 0.7, 0);
    if (!l) { options.push({ cost: levelCost(s, id), gain: makers[id].rate * priceOf(s, makers[id].good) * 3 + income * 0.25, go: () => upgrade(s, id) > 0 }); continue; }
    const m = nextMilestone(l);
    if (m && m - l <= 12) options.push({ cost: levelsCost(s, id, m - l), gain: v * ((2 * m) / l - 1), go: () => upgrade(s, id, m - l) > 0 });
    options.push({ cost: levelCost(s, id), gain: v / l, go: () => upgrade(s, id) > 0 });
    if (!s.plants[id].belt) options.push({ cost: beltCost(id), gain: v * 1.5 + 0.01, go: () => buyBelt(s, id) });
    if (s.plants[id].crew < slotsOf(id, l) && crewTotal(s) < beds(s)) options.push({ cost: hireCost(s), gain: v * 0.2 + 0.01, go: () => hire(s, id) });
  }
  for (const l of links) if (!s.links.includes(l.id) && s.plants[l.from].level && s.plants[l.to].level) options.push({ cost: linkCost(l), gain: valueRate(s, l.to) * 0.25, go: () => buyLink(s, l.id) });
  const flow = makerIds.reduce((n, id) => n + workRate(s, id), 0);
  const svc = (id: BuildingId, gain: number) => { if (isOffered(s, id) && !isMaker(id)) options.push({ cost: levelCost(s, id), gain, go: () => upgrade(s, id) > 0 }); };
  const full = makerIds.some((id) => s.stock[makers[id].good] > storeCap(s, makers[id].good) * 0.9 && s.policy[makers[id].good] === 'auto');
  svc('dock', !s.plants.dock.level ? income * 2 : full && truckRate(s) < flow ? income * 0.4 : 0);
  svc('warehouse', income * 0.03);
  svc('housing', crewTotal(s) >= beds(s) ? income * 0.12 : 0);
  svc('lab', income * 0.06 + (s.plants.lab.level ? 0 : income * 0.4));
  svc('power', wattsMade(s) < wattsNeeded(s) ? income * 0.25 : 0);
  const best = options.filter((o) => o.gain > 0).sort((a, b) => a.cost / a.gain - b.cost / b.gain)[0];
  if (!best) return false;
  if (best.cost > s.money) return false;
  return best.go();
}

/** Every figure of a game that isn't a finite number of zero or more. */
export function broken(node: unknown, path = ''): string[] {
  if (typeof node === 'number') return Number.isFinite(node) && (node >= 0 || path === '.seed') ? [] : [`${path}=${node}`];
  return node && typeof node === 'object' ? Object.entries(node).flatMap(([k, v]) => broken(v, `${path}.${k}`)) : [];
}
