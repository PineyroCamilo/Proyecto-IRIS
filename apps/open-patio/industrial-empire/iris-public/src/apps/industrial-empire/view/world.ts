// Where everything stands. Lots of 5 x 5 tiles with lanes of 2 between them;
// the belts follow the lanes and all of them end in the warehouse.
import { isMaker, makerIds, type BuildingId, type MakerId } from '../core/data';

export const land = { x0: -4, y0: -5, x1: 62, y1: 37, river: [39, 44.5] as const, road: 31.1, rail: 34.6 };
const at = (i: number, j: number) => ({ x: 2 + i * 7, y: 2 + j * 7 });
export const lots: Record<BuildingId, { x: number; y: number }> = {
  robotics: at(0, 0), electronics: at(2, 0), motorworks: at(3, 0),
  assembly: at(0, 1), cableworks: at(1, 1), machineshop: at(2, 1), glassworks: at(3, 1), mine: at(4, 1),
  power: at(0, 2), joinery: at(1, 2), warehouse: at(2, 2), foundry: at(3, 2), quarry: at(4, 2),
  housing: at(0, 3), sawmill: at(1, 3), dock: at(2, 3), kiln: at(3, 3), lab: at(4, 3),
};
export type Spot = [number, number];
export const center = (id: BuildingId): Spot => [lots[id].x + 2.5, lots[id].y + 2.5];
export const hitLot = (x: number, y: number): BuildingId | null => {
  for (const [id, l] of Object.entries(lots)) if (x >= l.x - 0.4 && x < l.x + 5.4 && y >= l.y - 0.4 && y < l.y + 5.4) return id as BuildingId;
  return null;
};

const ware = lots.warehouse;
/** Way of each belt, from the door of the workshop to the warehouse. */
export const belts: Record<MakerId, Spot[]> = Object.fromEntries(makerIds.map((id) => {
  const { x, y } = lots[id], cx = x + 2.5, mid = ware.y + 2.5;
  const j = (y - 2) / 7, side = cx < ware.x ? ware.x - 1 : ware.x + 6, door = cx < ware.x ? ware.x : ware.x + 5;
  if (j === 2) {
    if (Math.abs(x - ware.x) === 7) return [id, [[x < ware.x ? x + 5 : x, mid], [door, mid]]];
    return [id, [[cx, y + 5], [cx, y + 6], [side, y + 6], [side, mid], [door, mid]]];
  }
  if (j === 3) return [id, [[cx, y], [cx, y - 1], [side, y - 1], [side, mid], [door, mid]]];
  const top = ware.y - 1, into: Spot[] = [[ware.x + 2.5, top], [ware.x + 2.5, ware.y]];
  if (j === 1) return [id, cx === ware.x + 2.5 ? [[cx, y + 5], [cx, ware.y]] : [[cx, y + 5], [cx, top], ...into]];
  const s = cx <= ware.x + 2.5 ? ware.x - 1 : ware.x + 6;
  return [id, [[cx, y + 5], [cx, y + 6], [s, y + 6], [s, top], ...into]];
})) as Record<MakerId, Spot[]>;
export const dockBelt: Spot[] = [[ware.x + 2.5, ware.y + 5], [ware.x + 2.5, lots.dock.y + 0.4]];

export const lengthOf = (way: Spot[]): number => way.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - way[i]![0], p[1] - way[i]![1]), 0);
/** Point and heading at a distance along a way. */
export function along(way: Spot[], d: number): { x: number; y: number; dx: number; dy: number } {
  for (let i = 1; i < way.length; i++) {
    const [a, b] = [way[i - 1]!, way[i]!], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= l || i === way.length - 1) { const t = Math.min(1, d / l); return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, dx: (b[0] - a[0]) / l, dy: (b[1] - a[1]) / l }; }
    d -= l;
  }
  return { x: way[0]![0], y: way[0]![1], dx: 1, dy: 0 };
}
const r = land.road;
/** From the town to the loading yard, and back by the other lane. */
export const truckWay: Spot[] = [[58, r - 0.55], [20.2, r - 0.55], [20.2, 27.3], [17.2, 27.3], [17.2, r + 0.55], [58, r + 0.55]];
export const truckStop = 58 - 20.2 + (r - 0.55 - 27.3) + 1.5;
export const pylon = (id: BuildingId): Spot => [lots[id].x - 0.55, lots[id].y - 0.55];
/** Twenty-four plots on the other side of the river. */
export const townPlots: Spot[] = Array.from({ length: 24 }, (_, i) => { const k = [9, 13, 8, 14, 10, 5, 17, 12, 4, 18, 6, 16, 1, 21, 0, 22, 2, 20, 3, 23, 7, 11, 15, 19][i]!; return [46.4 + (k % 4) * 3.75, 1.6 + Math.floor(k / 4) * 4.5]; });
export const isWorkshop = isMaker;
