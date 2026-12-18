// Pure formulas. They read the state and never change it.
import { buildingIds, goods, lines, makerIds, makers, milestones, perChapter, rules, services, serviceStages, stageLevels, techs, type BuildingId, type GoodId, type LineId, type Link, type MakerId, type TechId, isMaker } from './data';
import type { State } from './state';

export const cap = (n: number): number => (Number.isNaN(n) ? 0 : Math.min(Math.max(n, 0), rules.maxNumber));
export const has = (s: State, t: TechId): boolean => s.tech.includes(t);

export function stageOf(id: BuildingId, level: number): number {
  const steps = isMaker(id) ? stageLevels : serviceStages[id];
  let n = 0;
  for (const l of steps) if (level >= l) n++;
  return n;
}
export const slotsOf = (id: BuildingId, level: number): number => (isMaker(id) || id === 'lab' ? stageOf(id, level) : 0);
export const milestoneBoost = (level: number): number => 2 ** milestones.filter((m) => level >= m).length;
export const nextMilestone = (level: number): number | null => milestones.find((m) => m > level) ?? null;

export function crewFactor(s: State, id: BuildingId): number {
  const p = s.plants[id], slots = slotsOf(id, p.level);
  if (!slots || !p.crew) return 0;
  return rules.crewFloor + (1 - rules.crewFloor) * Math.min(1, p.crew / slots);
}

/** What every workshop gets, whatever it makes. */
export function globalBoost(s: State): number {
  return (1 + 0.02 * s.patents) * (1 + 0.02 * s.feats.length) * (1 + 0.05 * Math.floor(Math.min(10 * perChapter, s.camp.step) / perChapter)) * (1 + 0.25 * s.lines.craft) * (has(s, 'shifts') ? 1.25 : 1) * (has(s, 'belts') ? 1.3 : 1)
    * (has(s, 'automation') ? 2 : 1) * (has(s, 'standards') ? 2 : 1);
}
export function familyBoost(s: State, good: GoodId): number {
  const f = goods[good].family;
  let m = 1 + 0.15 * s.mastery[f];
  if (s.vocation === f) m *= 2;
  if (f === 'wood' && has(s, 'blades')) m *= 2;
  if (f === 'metal' && has(s, 'tempering')) m *= 2;
  if ((good === 'circuits' || good === 'glass') && has(s, 'cleanroom')) m *= 2;
  if ((good === 'motors' || good === 'trams') && has(s, 'servo')) m *= 2;
  return m;
}
export const linksInto = (s: State, id: MakerId, all: Link[]): number => all.filter((l) => l.to === id && s.links.includes(l.id)).length;

/** Units per second with a full crew, power and materials: the number on the plate. */
export function nominalRate(s: State, id: MakerId, level = s.plants[id].level): number {
  const m = makers[id];
  let joined = 0;
  for (const l of s.links) if (l.endsWith(`-${id}`)) joined++;
  return cap(m.rate * level * milestoneBoost(level) * globalBoost(s) * familyBoost(s, m.good) * (1 + rules.linkBonus * joined));
}

export const electrified = (s: State): boolean => has(s, 'grid');
/** Machines bigger than level 10 draw current once there is a grid. */
export const wattsOf = (s: State, id: MakerId): number => {
  const l = s.plants[id].level;
  return electrified(s) && l >= 10 && s.plants[id].crew > 0 ? makers[id].watts * l * 1.25 ** milestones.filter((m) => l >= m).length * 0.1 : 0;
};
export const wattsNeeded = (s: State): number => makerIds.reduce((n, id) => n + wattsOf(s, id), 0);
export function wattsMade(s: State): number {
  const l = s.plants.power.level;
  return rules.watts * l * 1.25 ** milestones.filter((m) => l >= m).length * (has(s, 'turbines') ? 3 : 1) * 0.1 * (1 + 0.2 * s.lines.logistics);
}
/** 1.5 with all the current it asks for, 1 without any: electricity never punishes. */
export function powerFactor(s: State, id: MakerId): number {
  if (!wattsOf(s, id)) return 1;
  return 1 + 0.5 * Math.min(1, wattsMade(s) / Math.max(1e-9, wattsNeeded(s)));
}

export const workRate = (s: State, id: MakerId): number => nominalRate(s, id) * crewFactor(s, id) * powerFactor(s, id) * (s.tuned[id] > 0 ? rules.tune.gain : 1);
export const tapUnits = (s: State, id: MakerId): number => Math.max(1, nominalRate(s, id) * rules.tap.seconds * (has(s, 'handling') ? 3 : 1));

export const storeSeconds = (s: State): number => (rules.store.seconds + rules.store.perLevel * s.plants.warehouse.level) * (1 + 0.15 * s.lines.logistics);
export const storeCap = (s: State, good: GoodId): number => {
  const id = makerIds.find((m) => makers[m].good === good)!;
  return Math.ceil(Math.max(rules.store.floor * (1 + s.plants.warehouse.level), nominalRate(s, id, Math.max(1, s.plants[id].level)) * storeSeconds(s)));
};
export const pileCap = (s: State, id: MakerId): number => Math.ceil(Math.max(12, nominalRate(s, id) * rules.pileSeconds));

export const priceOf = (s: State, good: GoodId): number =>
  goods[good].price * (has(s, 'catalogue') ? 1.25 : 1) * (has(s, 'quality') ? 1.5 : 1) * (1 + 0.15 * s.lines.trade);
/** Units per second the trucks take away on their own. */
export const truckRate = (s: State): number => {
  const l = s.plants.dock.level;
  return cap(rules.truck.rate * l * milestoneBoost(l) * (has(s, 'pallets') ? 2 : 1) * (has(s, 'rail') ? 3 : 1) * (1 + 0.2 * s.lines.logistics));
};
export const truckLoad = (s: State): number => Math.ceil(Math.max(rules.truck.load, truckRate(s) * 6));
export const truckCount = (s: State): number => (s.plants.dock.level ? Math.min(7, 1 + Math.floor(Math.log2(1 + s.plants.dock.level / 4))) : 0);

export const labRate = (s: State): number =>
  cap(rules.lab * s.plants.lab.level ** 1.35 * 1.1 ** s.plants.lab.level * crewFactor(s, 'lab') * (1 + 0.3 * s.lines.knowledge) * (1 + 0.04 * Math.min(s.town, rules.townMax)));

export const beds = (s: State): number => rules.freeBeds + rules.bedsPerLevel * s.plants.housing.level;
export const crewTotal = (s: State): number => buildingIds.reduce((n, id) => n + s.plants[id].crew, 0);
export const hireCost = (s: State): number => Math.ceil(rules.hire.cost * rules.hire.growth ** crewTotal(s));

export function levelCost(s: State, id: BuildingId, level = s.plants[id].level): number {
  const d = isMaker(id) ? makers[id] : services[id];
  // The first service level is the price on the plate; workshops are bought at level 0.
  return cap(Math.ceil(d.cost * d.growth ** level));
}
export const maxLevel = (id: BuildingId): number => (isMaker(id) ? 1000 : services[id].max);
/** Cost of `count` levels in one go. */
export function levelsCost(s: State, id: BuildingId, count: number): number {
  let sum = 0;
  const from = s.plants[id].level;
  for (let i = 0; i < count; i++) sum += levelCost(s, id, from + i);
  return cap(sum);
}
/** How many levels the money reaches, up to `limit`. */
export function affordable(s: State, id: BuildingId, limit = 100): number {
  let sum = 0, n = 0;
  const from = s.plants[id].level, top = Math.min(limit, maxLevel(id) - from);
  while (n < top) { sum += levelCost(s, id, from + n); if (sum > s.money) break; n++; }
  return n;
}
export const beltCost = (id: MakerId): number => makers[id].cost * rules.beltCost * (id === 'sawmill' ? 4 : 1);
export const linkCost = (l: Link): number => makers[l.to].cost * rules.linkCost;

/** A building appears on the plan when its turn comes, even if it isn't paid yet. */
export function isOffered(s: State, id: BuildingId): boolean {
  const d = isMaker(id) ? makers[id] : services[id];
  return (!d.after || s.plants[d.after].level > 0) && (!d.tech || has(s, d.tech));
}
export const techOpen = (s: State, t: TechId): boolean => !has(s, t) && techs[t].needs.every((n) => has(s, n));

export const offlineHours = (s: State): number => {
  const base = has(s, 'darkfactory') ? 24 : has(s, 'longnight') ? 14 : has(s, 'nightshift') ? 8 : rules.offlineHours;
  return base + 2 * s.lines.rest;
};

/** Patents the company would register today if it handed the park over. */
export const patentsNow = (s: State): number =>
  s.earned < rules.found.from ? 0 : Math.floor(rules.found.base * (s.earned / rules.found.from) ** rules.found.power);
export const canFound = (s: State): boolean => patentsNow(s) > 0 && s.plants.electronics.level > 0;
export const lineCost = (s: State, id: LineId): number => lines[id].cost + lines[id].step * s.lines[id];

/** Value made per second, as it would be sold: used for the headline and for orders. */
export const valueRate = (s: State, id: MakerId): number => workRate(s, id) * priceOf(s, makers[id].good);
