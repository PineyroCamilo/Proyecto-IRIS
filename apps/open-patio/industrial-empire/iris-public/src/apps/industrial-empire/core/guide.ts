// The line at the top of the screen: one thing worth doing now. It teaches the
// game in the first minutes and later keeps the next step in sight.
import { buildingIds, links, makerIds, makers, techIds, techs, type BuildingId, type GoodId, type Link, type TechId, isMaker } from './data';
import { canHire, sellable } from './actions';
import { beltCost, canFound, crewTotal, isOffered, levelCost, levelsCost, linkCost, nextMilestone, patentsNow, slotsOf, techOpen } from './economy';
import type { State } from './state';

export type Goal =
  | { k: 'tap' | 'hire' | 'belt'; b: BuildingId; cost?: number }
  | { k: 'sell' }
  | { k: 'dock' | 'build' | 'crew' | 'beltFor' | 'saving'; b: BuildingId; cost?: number }
  | { k: 'milestone'; b: BuildingId; n: number; cost: number }
  | { k: 'order'; id: number; place: number }
  | { k: 'tech'; t: TechId }
  | { k: 'link'; link: Link }
  | { k: 'found' };

export const onHand = (s: State, g: GoodId): number => s.stock[g] + s.pile[g];

export function nextGoal(s: State): Goal | null {
  const fresh = s.parks === 0 && s.plants.dock.level === 0;
  if (fresh && !crewTotal(s)) {
    if (canHire(s, 'sawmill') === 'ok') return { k: 'hire', b: 'sawmill' };
    return onHand(s, 'planks') >= 10 ? { k: 'sell' } : { k: 'tap', b: 'sawmill' };
  }
  const empty = buildingIds.find((id) => s.plants[id].level > 0 && slotsOf(id, 1) > 0 && !s.plants[id].crew);
  if (empty && canHire(s, empty) === 'ok') return { k: 'crew', b: empty };
  if (!s.plants.dock.level) {
    const cost = levelCost(s, 'dock');
    if (s.money >= cost) return { k: 'dock', b: 'dock', cost };
    return makerIds.reduce((n, m) => n + sellable(s, makers[m].good) + s.pile[makers[m].good], 0) >= 10 ? { k: 'sell' } : { k: 'saving', b: 'dock', cost };
  }
  // Until the first belt, somebody has to carry what is in the yard.
  if (!s.plants.sawmill.belt && s.pile.planks >= 10 && s.money < beltCost('sawmill')) return { k: 'tap', b: 'sawmill' };
  const order = s.orders.find((o) => s.stock[o.good] >= o.qty);
  if (order) return { k: 'order', id: order.id, place: order.place };
  if (canFound(s) && patentsNow(s) >= 12) return { k: 'found' };
  const t = techIds.filter((x) => techOpen(s, x) && s.ideas >= techs[x].cost).sort((a, b) => techs[a].cost - techs[b].cost)[0];
  if (t) return { k: 'tech', t };
  const open = buildingIds.filter((id) => !s.plants[id].level && isOffered(s, id)).map((id) => ({ id, cost: levelCost(s, id) })).sort((a, b) => a.cost - b.cost);
  if (!s.plants.sawmill.belt && s.money >= beltCost('sawmill')) return { k: 'belt', b: 'sawmill', cost: beltCost('sawmill') };
  if (open[0] && s.money >= open[0].cost) return { k: 'build', b: open[0].id, cost: open[0].cost };
  const bare = makerIds.find((id) => s.plants[id].level && !s.plants[id].belt && s.money >= beltCost(id));
  if (bare) return { k: 'beltFor', b: bare, cost: beltCost(bare) };
  const link = links.find((l) => !s.links.includes(l.id) && s.plants[l.from].level && s.plants[l.to].level && s.money >= linkCost(l) * 1.5);
  if (link) return { k: 'link', link };
  const near = buildingIds.filter((id) => s.plants[id].level && (isMaker(id) || id === 'dock')).flatMap((id) => { const m = nextMilestone(s.plants[id].level); if (!m) return []; const n = m - s.plants[id].level; return n <= 25 ? [{ id, n, cost: levelsCost(s, id, n) }] : []; }).sort((a, b) => a.cost - b.cost)[0];
  if (near && s.money >= near.cost) return { k: 'milestone', b: near.id, n: near.n, cost: near.cost };
  const aim = open[0];
  if (aim && (!near || aim.cost < near.cost * 6)) return { k: 'saving', b: aim.id, cost: aim.cost };
  return near ? { k: 'milestone', b: near.id, n: near.n, cost: near.cost } : null;
}
