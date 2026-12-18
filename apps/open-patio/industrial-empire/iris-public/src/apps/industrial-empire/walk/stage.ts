// Draws the park around a person: places every model, lights the scene and
// decides what is worth drawing from where they stand.
import { extrasOf, ink, type Extras } from '../art/buildings';
import { goodIcon } from '../art/goods';
import { noise } from '../art/pen';
import { treeKinds, treesOf, wildTrees, type Bar } from '../art/scenery';
import { buildingIds, goodIds, isMaker, links, makerIds, makers, type BuildingId, type GoodId } from '../core/data';
import { has, isOffered, levelCost, stageOf, truckCount } from '../core/economy';
import { planSpots, plansOf } from '../core/rounds';
import type { Report } from '../core/sim';
import type { State } from '../core/state';
import { along, belts, dockBelt, land, lengthOf, lots, pylon, type Spot, townPlots, truckStop, truckWay } from '../view/world';
import { invert, type Light, look as lookAt, type M4, type Mesh, mul, ortho, Painter, perspective, unit } from './gl';
import type { Block } from './mold';
import * as P from './place';

export interface Eye { x: number; y: number; z: number; yaw: number; pitch: number }
export interface Frame { s: State; r: Report; eye: Eye; t: number; dt: number; clock: number; cycle: boolean; motion: boolean; shadows: number; target: BuildingId | null; hold: GoodId | null; swing: number; fov: number; toys: Toys }
/** What moves because of the person: the truck, the cat, the balloon and loose goods. */
export interface Toys {
  rig: { x: number; y: number; z: number; yaw: number; steer: number; spin: number; lean: number; good: GoodId | null; crates: number; slide: number } | null;
  way: readonly Spot[] | null; dest: number | null;
  cat: { x: number; y: number; z: number; yaw: number; step: number; still: boolean; love: number };
  balloon: { x: number; y: number; z: number } | null; parcel: { x: number; y: number; z: number } | null;
  car: { x: number; y: number; z: number; yaw: number } | null;
  loose: readonly { x: number; y: number; z: number; good: GoodId; k: number; spin: number }[];
}
interface Stand { mesh: Mesh; model: P.Model; stage: number; extras: Extras }
interface Words { name: (id: BuildingId) => string; level: (n: number) => string; price: (n: number) => string; rtl: boolean; font: string; display: string }

/** Instances of each model, ordered so that shadows and view share them. */
class Crowd {
  private lists = new Map<Mesh, [number[], number[], number[]]>();
  data = new Float32Array(8192);
  draws: { m: Mesh; from: number; see: number; both: number; cast: number }[] = [];
  clear(): void { for (const l of this.lists.values()) for (const a of l) a.length = 0; }
  /** kind: 0 only seen, 1 seen and casting, 2 only casting. */
  add(m: Mesh, kind: 0 | 1 | 2, x: number, y: number, z: number, k = 1, yaw = 0, pitch = 0, stretch = 1, tint = 0): void { let l = this.lists.get(m); if (!l) { l = [[], [], []]; this.lists.set(m, l); } l[kind].push(x, z, y, k, yaw, pitch, stretch, tint); }
  forget(m: Mesh): void { this.lists.delete(m); }
  pack(): void {
    let n = 0; for (const l of this.lists.values()) n += l[0].length + l[1].length + l[2].length; if (n > this.data.length) this.data = new Float32Array(n * 2);
    this.draws.length = 0; let o = 0; for (const [m, l] of this.lists) { const from = o / 8; for (const a of l) { this.data.set(a, o); o += a.length; } if (o / 8 > from) this.draws.push({ m, from, see: l[0].length / 8, both: l[1].length / 8, cast: l[2].length / 8 }); }
  }
  get used(): Float32Array { const d = this.draws.at(-1); return this.data.subarray(0, d ? (d.from + d.see + d.both + d.cast) * 8 : 0); }
}

const PUFFS = 900;
type Sky = { sky: number[]; fog: number[]; sun: number[]; ground: number[]; night: number; dir: [number, number, number] };

export class Stage {
  readonly paint: Painter;
  private crowd = new Crowd();
  private puffs = new Float32Array(PUFFS * 8);
  private np = 0;
  private meshes = new Map<string, { mesh: Mesh; model: P.Model }>();
  private stands = new Map<BuildingId, Stand>();
  private ground: Mesh;
  private roads: { key: string; mesh: Mesh; bars: Bar[] } | null = null;
  private cables: { key: string; mesh: Mesh } | null = null;
  private signKey = '';
  private sheet = document.createElement('canvas');
  private icons = new Map<GoodId, HTMLImageElement>();
  private truckAt = 0;
  private trips: number[] = [];
  private bursts: { x: number; y: number; z: number; t: number; c: number[]; n: number; up: number }[] = [];
  private outer: { x: number; y: number; z: number; k: number; s: number }[] = [];
  private grown = new Map<BuildingId, number>();
  /** Trucks of this frame, so that nobody stands inside one. */
  trucks: { x: number; y: number; yaw: number }[] = [];
  view: M4 = new Float32Array(16); proj: M4 = new Float32Array(16);

  constructor(canvas: HTMLCanvasElement, private words: Words, smooth = true) {
    this.paint = new Painter(canvas, smooth); this.ground = this.paint.mesh(P.terrain());
    for (let i = 0; i < 900 && this.outer.length < 420; i++) { const x = -95 + noise(i, 61) * 250, y = -100 + noise(i, 62) * 230; if (x > land.x0 - 1 && x < land.x1 + 1 && y > land.y0 - 1 && y < land.y1 + 1) continue; if (Math.abs(y - land.road) < 3 || Math.abs(y - land.rail) < 2 || Math.abs(x - 41.8) < 6) continue; if (noise(Math.floor(x / 11), Math.floor(y / 11)) < 0.36) continue; this.outer.push({ x, y, z: P.height(x, y) - 0.05, k: Math.floor(noise(i, 63) * treeKinds), s: 1.1 + noise(i, 64) * 1.1 }); }
    void document.fonts?.ready.then(() => { this.signKey = ''; });
  }
  private get(key: string, make: () => P.Model): Mesh { return this.model(key, make).mesh; }
  private model(key: string, make: () => P.Model): { mesh: Mesh; model: P.Model } { let m = this.meshes.get(key); if (!m) { const model = make(); m = { mesh: this.paint.mesh(model.geo), model }; this.meshes.set(key, m); } return m; }

  /** Brings the models up to date with the game. Returns true if something changed. */
  sync(s: State): boolean {
    let moved = false;
    for (const id of buildingIds) {
      const lv = s.plants[id].level, stage = lv ? stageOf(id, lv) : 0, now = this.stands.get(id);
      if ((now?.stage ?? 0) === stage) continue;
      if (now) { this.paint.free(now.mesh); this.crowd.forget(now.mesh); this.stands.delete(id); }
      if (stage) { const model = P.building(id, stage); this.stands.set(id, { mesh: this.paint.mesh(model.geo), model, stage, extras: extrasOf(id, stage) }); }
      moved = true;
    }
    const on = makerIds.filter((m) => s.plants[m].belt), dock = s.plants.dock.level > 0 || s.plants.warehouse.level > 0, rail = has(s, 'rail'), town = Math.min(24, s.town), key = `${on.join()}|${dock}|${rail}|${town}`;
    if (this.roads?.key !== key) { if (this.roads) { this.paint.free(this.roads.mesh); this.crowd.forget(this.roads.mesh); } const p = P.paving({ belts: on, dock, rail, town }); this.roads = { key, mesh: this.paint.mesh(p.geo), bars: p.bars }; moved = true; }
    const ck = s.links.join(); if (this.cables?.key !== ck) { if (this.cables) { this.paint.free(this.cables.mesh); this.crowd.forget(this.cables.mesh); } this.cables = { key: ck, mesh: this.paint.mesh(P.ropes(s.links)) }; }
    this.letter(s);
    return moved;
  }
  get bars(): Bar[] { return this.roads?.bars ?? []; }
  blocks(s: State): Block[] {
    const out: Block[] = [], put = (b: Block, x: number, y: number) => out.push({ x0: b.x0 + x, x1: b.x1 + x, y0: b.y0 + y, y1: b.y1 + y, z: b.z });
    for (const [id, q] of this.stands) for (const b of q.model.blocks) put(b, lots[id].x, lots[id].y);
    for (const id of buildingIds) { const p = s.plants[id], [bx, by] = P.boardSpot(id), side = id === 'dock'; if (p.level || isOffered(s, id)) out.push(side ? { x0: bx - 0.05, x1: bx + 0.05, y0: by - 0.46, y1: by + 0.46, z: 0.9 } : { x0: bx - 0.46, x1: bx + 0.46, y0: by - 0.05, y1: by + 0.05, z: 1 }); if (!p.level && !isOffered(s, id)) for (const t of treesOf(id)) out.push({ x0: t.x - 0.07, x1: t.x + 0.07, y0: t.y - 0.07, y1: t.y + 0.07, z: 1 }); }
    for (const b of this.model('hill', P.hill).model.blocks) put(b, 30, 1);
    for (const t of wildTrees) if (t.x > land.x0 + 0.9 && t.x < land.x1 - 0.9 && t.y > land.y0 + 0.9 && t.y < land.y1 - 0.9) out.push({ x0: t.x - 0.07, x1: t.x + 0.07, y0: t.y - 0.07, y1: t.y + 0.07, z: 1 });
    for (let i = 0; i < Math.min(24, s.town); i++) { const [x, y] = townPlots[i]!, [k, lv] = townOf(s, i); for (const b of this.model(`town${k}-${lv}`, () => P.town(k, lv)).model.blocks) put(b, x, y); }
    for (const [x, y] of P.postSpots) out.push({ x0: x - 0.06, x1: x + 0.06, y0: y - 0.06, y1: y + 0.06, z: 1.2 });
    return out;
  }
  trip(): void { if (this.trips.length < 5) this.trips.push(truckStop); }
  burst(x: number, y: number, z: number, c: number[], n = 14, up = 1): void { this.bursts.push({ x, y, z, t: 0, c, n, up }); if (this.bursts.length > 12) this.bursts.shift(); }
  grow(id: BuildingId): void { this.grown.set(id, 0); }
  private raisedAt = new Map<number, number>();
  /** A new building of the town goes up in front of whoever brought the goods. */
  raise(plot: number): void { this.raisedAt.set(plot, 0); }
  /** Coloured paper, for what deserves it. */
  party(x: number, y: number, z: number, n = 5): void { for (let i = 0; i < n; i++) this.bursts.push({ x: x + (noise(i, 31) - 0.5) * 1.6, y: y + (noise(i, 32) - 0.5) * 1.6, z: z + noise(i, 33) * 0.5, t: -i * 0.09, c: [[0.88, 0.45, 0.28], [0.95, 0.75, 0.36], [0.98, 0.95, 0.86], [0.42, 0.62, 0.5], [0.35, 0.5, 0.62]][i % 5]!, n: 18, up: 2.2 }); }
  topOf(id: BuildingId): number { return this.stands.get(id)?.extras.top ?? 0.8; }

  private puff(x: number, y: number, z: number, size: number, r: number, g: number, b: number, a: number): void { if (this.np >= PUFFS) return; this.puffs.set([x, z, y, size, r, g, b, a], this.np++ * 8); }

  /** Signs: one picture with the text of every board. */
  private letter(s: State): void {
    const key = buildingIds.map((id) => (s.plants[id].level ? `L${s.plants[id].level}` : isOffered(s, id) ? (s.money >= levelCost(s, id, 0) ? 'y' : 'n') : '-')).join();
    if (key === this.signKey) return; this.signKey = key;
    const c = this.sheet, W = 512, H = 158; if (c.width !== 1024) { c.width = 1024; c.height = 1448; } const g = c.getContext('2d')!; g.clearRect(0, 0, 1024, 1448); const quads: number[] = []; const { rtl } = this.words;
    buildingIds.forEach((id, i) => {
      const lv = s.plants[id].level, offer = !lv && isOffered(s, id); if (!lv && !offer) return;
      const x = (i % 2) * W, y = Math.floor(i / 2) * H, good = isMaker(id) ? makers[id].good : null; g.save(); g.beginPath(); g.rect(x, y, W, H); g.clip(); g.fillStyle = offer ? '#e0a952' : '#202f29'; g.fillRect(x, y, W, H); g.translate(x, y);
      g.direction = rtl ? 'rtl' : 'ltr'; g.textAlign = rtl ? 'right' : 'left'; const a = rtl ? W - 26 : 26, room = W - (good ? 176 : 52); g.fillStyle = offer ? '#22302a' : '#f7f2e4'; let size = 60; const name = this.words.name(id);
      do { g.font = `500 ${size}px ${this.words.display}`; size -= 2; } while (g.measureText(name).width > room && size > 26); g.textBaseline = 'alphabetic'; g.fillText(name, a, 74); g.font = `700 38px ${this.words.font}`; g.fillStyle = offer ? '#22302a' : '#b9cf95';
      if (offer) { g.beginPath(); g.arc(rtl ? a - 15 : a + 15, 115, 15, 0, 7); g.fill(); g.direction = 'ltr'; g.textAlign = rtl ? 'right' : 'left'; g.fillText(this.words.price(levelCost(s, id, 0)), rtl ? a - 42 : a + 42, 128); } else g.fillText(this.words.level(lv), a, 128);
      if (good) { let im = this.icons.get(good); if (!im) { im = new Image(); im.onload = () => { this.signKey = ''; }; im.src = goodIcon(good); this.icons.set(good, im); } if (im.complete && im.naturalWidth) g.drawImage(im, rtl ? 14 : W - 140, 16, 126, 126); }
      g.restore();
      const [bx, by] = P.boardSpot(id), u0 = (x + 2) / 1024, u1 = (x + W - 2) / 1024, v0 = (y + 2) / 1448, v1 = (y + H - 2) / 1448, w = 0.482, z0 = 0.59, z1 = 0.885, side = id === 'dock';
      for (const f of [1, -1]) { const at = (a: number, z: number): number[] => (side ? [bx - 0.026 * f, z, by + a * f] : [bx + a * f, z, by + 0.026 * f]), [A, B, C, D] = [[...at(-w, z0), u0, v1], [...at(w, z0), u1, v1], [...at(w, z1), u1, v0], [...at(-w, z1), u0, v0]]; quads.push(...A!, ...B!, ...C!, ...A!, ...C!, ...D!); }
    });
    this.paint.text(c, new Float32Array(quads));
  }

  render(f: Frame, w: number, h: number): void {
    const { s, eye, t, dt } = f, { crowd } = this, cp = Math.cos(eye.pitch), dir = [Math.cos(eye.yaw) * cp, Math.sin(eye.pitch), Math.sin(eye.yaw) * cp], at = [eye.x, eye.z, eye.y];
    const aspect = w / h, fov = (aspect > 1 ? 1.12 : 1.36) * f.fov; this.view = lookAt(at, dir); this.proj = perspective(fov, aspect, 0.045, 420);
    const sky = daylight(f.cycle ? f.clock : 60), half = Math.atan(Math.hypot(Math.tan(fov / 2), Math.tan(fov / 2) * aspect)), cosHalf = Math.cos(Math.min(1.5, half));
    /** 0 seen, 1 also casts, 2 only casts, -1 neither. */
    const kind = (x: number, y: number, z: number, rad: number, far = 400, cast = 26): -1 | 0 | 1 | 2 => {
      const dx = x - eye.x, dy = y - eye.y, dz = z - eye.z, d = Math.hypot(dx, dy, dz); const near = f.shadows > 0 && d < cast + rad; let see = d < rad * 1.3;
      if (!see && d < far) { const c = (dx * dir[0]! + dy * dir[2]! + dz * dir[1]!) / d, a = Math.asin(Math.min(1, rad / d)); see = c > cosHalf * Math.cos(a) - Math.sqrt(Math.max(0, 1 - cosHalf * cosHalf)) * Math.sin(a); }
      return see ? (near ? 1 : 0) : near ? 2 : -1;
    };
    const put = (m: Mesh, x: number, y: number, z: number, rad: number, k = 1, yaw = 0, pitch = 0, stretch = 1, tint = 0, far = 400, cast = 26) => { const q = kind(x, y, z + rad * 0.5, rad, far, cast); if (q >= 0) crowd.add(m, q as 0 | 1 | 2, x, y, z, k, yaw, pitch, stretch, tint); };
    crowd.clear(); this.np = 0;
    crowd.add(this.ground, 0, 0, 0, 0); crowd.add(this.roads!.mesh, f.shadows ? 1 : 0, 0, 0, 0); if (s.links.length) crowd.add(this.cables!.mesh, 0, 0, 0, 0);
    this.still(f, put); this.lots(f, put, sky.night); this.goods(f, put); this.people(f, put); this.traffic(f, put, dt); this.lines(f, put); this.grass(f, put); this.toys(f, put); this.hands(f);
    for (const b of this.bursts) { b.t += dt; if (b.t < 0) continue; const u = b.t / (b.up > 2 ? 1.5 : 0.8); for (let i = 0; i < b.n; i++) { const a = noise(i, 3) * 6.28, v = 0.3 + noise(i, 5) * 0.9; this.puff(b.x + Math.cos(a) * v * u, b.y + Math.sin(a) * v * u, b.z + (noise(i, 8) * 1.1 * u - u * u * 0.7) * b.up, (0.05 + 0.16 * u * noise(i, 9)) * (b.up > 2 ? 0.45 : 1), b.c[0]!, b.c[1]!, b.c[2]!, 0.75 * (1 - u)); } } this.bursts = this.bursts.filter((b) => b.t < (b.up > 2 ? 1.5 : 0.8));
    if (sky.night > 0.05 && f.motion) for (let i = 0; i < 26; i++) { const x = eye.x + (noise(i, 71) - 0.5) * 22 + Math.sin(t * 0.3 + i) * 1.1, y = eye.y + (noise(i, 72) - 0.5) * 22 + Math.cos(t * 0.24 + i * 2) * 1.1; this.puff(x, y, 0.25 + noise(i, 73) * 0.6 + Math.sin(t + i) * 0.1, 0.03, 0.95, 0.95, 0.5, -sky.night * Math.max(0, Math.sin(t * 1.4 + i * 1.7))); }
    crowd.pack(); this.paint.places(crowd.used); this.paint.calls = this.paint.tris = 0;

    const sun = sky.dir, R = 22, c = [eye.x + dir[0]! * 13, 0.5, eye.y + dir[2]! * 13], size = f.shadows || 1024, sv = lookAt([0, 0, 0], sun.map((v) => -v)), px = (2 * R) / size;
    // The map moves in whole steps, so the edges of the shadows don't swim.
    const cx = Math.round((sv[0]! * c[0]! + sv[4]! * c[1]! + sv[8]! * c[2]!) / px) * px, cy = Math.round((sv[1]! * c[0]! + sv[5]! * c[1]! + sv[9]! * c[2]!) / px) * px, cz = sv[2]! * c[0]! + sv[6]! * c[1]! + sv[10]! * c[2]!; sv[12] = -cx; sv[13] = -cy; sv[14] = -cz;
    const light: Light = { view: this.view, proj: this.proj, inv: invert(mul(this.proj, this.view)), shadow: mul(ortho(R, -48, 48), sv), eye: [eye.x, eye.z, eye.y], sun, sunCol: sky.sun, sky: sky.sky, ground: sky.ground, fog: sky.fog, night: sky.night, time: f.motion ? t : 0, far: 88 };
    if (f.shadows) this.paint.shadow(f.shadows, light, () => { for (const d of crowd.draws) this.paint.draw(d.m, d.from + d.see, d.both + d.cast); });
    this.paint.begin(light, f.shadows > 0); for (const d of crowd.draws) if (d.m !== this.ground) this.paint.draw(d.m, d.from, d.see + d.both); for (const d of crowd.draws) if (d.m === this.ground) this.paint.draw(d.m, d.from, 1);
    this.paint.drawSky(light); this.paint.drawSigns(light); this.paint.drawPuffs(light, this.puffs, this.np);
  }

  private still({ s, eye, t, dt }: Frame, put: Put): void {
    const tree = (x: number, y: number, z: number, k: number, size: number, tint: number, far = 400) => { const off = Math.hypot(x - eye.x, y - eye.y) > 20; put(this.get(`tree${k}${off}`, () => P.tree(k, off)), x, y, z, 1.9 * size, size, tint * 6.28, 0, 1, 0.05 + tint * 0.9, far, 20); };
    wildTrees.forEach((w, i) => tree(w.x, w.y, 0, w.k, 1.15 + noise(i, 81) * 0.5, noise(i, 82)));
    for (const id of buildingIds) if (!s.plants[id].level && !isOffered(s, id)) treesOf(id).forEach((w, i) => tree(w.x, w.y, 0, w.k, 1.15 + noise(i, 83) * 0.4, noise(i, 84)));
    this.outer.forEach((w, i) => tree(w.x, w.y, w.z, w.k, w.s * 1.2, noise(i, 85)));
    put(this.get('hill', P.hill), 30, 1, 0, 11);
    for (const id of new Set(links.filter((l) => s.links.includes(l.id)).flatMap((l) => [l.from, l.to]))) { const [x, y] = pylon(id); put(this.get('pole', P.pole), x, y, 0, 4); }
    for (let i = 0; i < Math.min(24, s.town); i++) { const [x, y] = townPlots[i]!, [k, lv] = townOf(s, i); let up = 1; const g = this.raisedAt.get(i); if (g !== undefined) { const u = g + dt / 1.4; if (u >= 1) this.raisedAt.delete(i); else { this.raisedAt.set(i, u); up = Math.max(0.02, 1 - (1 - u) ** 3 + Math.sin(u * Math.PI) * 0.1); } } kindly(put, this.get(`town${k}-${lv}`, () => P.town(k, lv)), x, y, 1.5, 4, up); }
    const pole = this.get('post', P.post); for (const [x, y, a] of P.postSpots) put(pole, x, y, 0, 1.2, 1, a);
    const fence = this.get('fence', P.fence); for (let x = land.x0 + 0.4; x < land.x1 - 1; x += 2) for (const y of [land.y0 + 0.4, land.y1 - 0.4]) if (x + 2 < 38.6 || x > 45.6) put(fence, x, y, 0, 1.4, 1, 0, 0, 1, 0, 60, 14); for (let y = land.y0 + 0.4; y < land.y1 - 2; y += 2) for (const x of [land.x0 + 0.4, land.x1 - 0.4]) if (Math.abs(y + 1 - land.road) > 2.4 && Math.abs(y + 1 - land.rail) > 1.8) put(fence, x, y, 0, 1.4, 1, Math.PI / 2, 0, 1, 0, 60, 14);
    // Parks handed over in earlier lives smoke on the horizon.
    for (let i = 0; i < Math.min(5, s.parks); i++) { const a = [-2.4, -1.9, 2.5, -2.9, 2.1][i]!, set = (['foundry', 'kiln', 'power', 'glassworks', 'robotics'] as const)[i]!, x = 18 + Math.cos(a) * 72, y = 16 + Math.sin(a) * 66, z = P.height(x + 5, y + 5) - 0.2, k = 2.4; put(this.get(`far-${set}`, () => P.building(set, 5)), x, y, z, 14, k); for (const [sx, sy, sz] of extrasOf(set, 5).smoke ?? []) for (let j = 0; j < 4; j++) { const q = (t * 0.05 + j / 4 + i * 0.2) % 1; this.puff(x + sx * k + q * 5, y + sy * k, z + sz * k + q * 5, 0.6 + q * 2.2, 0.94, 0.92, 0.86, 0.4 * (1 - q) * Math.min(1, q * 6)); } }
    const plan = this.get('plan', P.plan); for (const i of plansOf(s)) if (!s.plans.includes(i)) { const [x, y] = planSpots[i]!, d = Math.hypot(x - eye.x, y - eye.y); if (d > 40) continue; const z = 0.36 + Math.sin(t * 1.7 + i) * 0.04; put(plan, x, y, z, 0.3, 0.9, t * 0.9 + i, 0.35); for (let j = 0; j < 4; j++) { const q = (t * 0.5 + j / 4 + i * 0.3) % 1; this.puff(x + Math.cos(j * 1.9 + i) * 0.16, y + Math.sin(j * 1.9 + i) * 0.16, 0.12 + q * 0.6, 0.028, 1, 0.85, 0.5, -0.9 * Math.sin(q * Math.PI)); } }
  }

  private lots({ s, r, t, dt, target, motion }: Frame, put: Put, night: number): void {
    const board = this.get('board', P.board), plot = this.get('plot', P.plot);
    if (target) { const l = lots[target]; put(this.get('ring', P.ring), l.x, l.y, 0, 6, 1, 0, 0, 1, 0, 60, 0); }
    for (const id of buildingIds) {
      const { x, y } = lots[id], q = this.stands.get(id); if (!q && !isOffered(s, id)) continue;
      const [bx, by] = P.boardSpot(id); put(board, bx, by, 0, 1.1, 1, id === 'dock' ? Math.PI / 2 : 0); if (!q) { put(plot, x, y, 0, 5, 1, 0, 0, 1, 0, 70, 12); continue; }
      let up = 1; const g = this.grown.get(id); if (g !== undefined) { const u = g + dt / 0.7; if (u >= 1) this.grown.delete(id); else { this.grown.set(id, u); up = Math.max(0.02, 1 - (1 - u) ** 3 + Math.sin(u * Math.PI) * 0.08); } }
      const cx = x + 2.5, cy = y + 2.5, top = q.extras.top; kindly(put, q.mesh, x, y, 2.5, Math.max(3.8, top * 0.75), up);
      const on = isMaker(id) ? r.status[id] === 'run' && (r.pace[id] ?? 0) > 0.05 : true, e = q.extras, seed = x * 1.7;
      if (on && e.smoke) for (const [a, b, c, k] of e.smoke) for (let i = 0; i < 11; i++) { const u = (t * 0.11 + i / 11 + seed * 0.13) % 1; this.puff(x + a + u * 1.1 * k + Math.sin(u * 6 + i) * 0.08, y + b - u * 0.5 * k, c + u * 2.3 * k, (0.1 + u * 0.46) * k, 0.95, 0.93, 0.87, 0.5 * (1 - u) * Math.min(1, u * 9)); }
      if (e.spin) for (const [a, b, c, k] of e.spin) put(this.get('rotor', P.rotor), x + a, y + b, c, 1.4 * k, k, 0, motion ? t * 1.5 + a : 0.3);
      if (e.wheel) for (const [a, b, c, k] of e.wheel) put(id === 'sawmill' ? this.get('saw', P.saw) : this.get('wheel', P.wheel), x + a, y + b, c, k, k, id === 'sawmill' ? 0 : Math.PI / 2, on && motion ? t * (id === 'sawmill' ? 9 : 2.4) : 0);
      if (on && e.hot) for (const [a, b, c, k] of e.hot) { this.puff(x + a, y + b + 0.1, c, k * (1.1 + Math.sin(t * 7 + seed) * 0.12), 1, 0.5, 0.16, -(0.35 + night * 0.25)); for (let i = 0; i < 5; i++) { const u = (t * 0.7 + i / 5 + seed) % 1; this.puff(x + a + (noise(i, 2) - 0.5) * 0.5 * u, y + b + 0.16 + noise(i, 4) * 0.3 * u, c + u * 0.7, 0.014, 1, 0.65, 0.2, -(1 - u)); } }
      if (e.hook) for (const [p, o, drop] of e.hook) { const w = on && motion ? (Math.sin(t * 0.5 + seed) + 1) / 2 : 0.3, hx = x + p[0] + (o[0] - p[0]) * w, hy = y + p[1], len = drop * (0.6 + 0.4 * Math.sin(t * 0.9)); put(this.get('trolley', P.trolley), hx, hy, p[2], 0.4); put(this.get('rope', P.rope), hx, hy, p[2], 1, 1, 0, 0, len); put(this.get('load', P.load), hx, hy, p[2] - len, 0.5); }
      if (e.blink && Math.sin(t * 2.2 + seed) > 0.2) for (const p of e.blink) this.puff(x + p[0], y + p[1], p[2] + 0.1, 0.16, 1, 0.3, 0.2, -0.9);
      if (night > 0.02) for (const p of q.model.lamps) this.puff(x + p[0], y + p[1], p[2], 0.5, 1, 0.7, 0.34, -0.5 * night);
      if (isMaker(id)) {
        if (s.call === id) { for (let i = 0; i < 12; i++) { const u = (t * 0.8 + i / 12) % 1, a = i * 2.4; this.puff(cx + 1.6 + Math.cos(a) * 0.16 * u, y + 5.05 + Math.sin(a) * 0.16 * u + u * 0.2, 0.3 + u * 1.5, 0.05 + u * 0.24, 0.97, 0.97, 0.95, 0.55 * (1 - u)); } this.puff(bx, by, 0.98, 0.22 + Math.abs(Math.sin(t * 3)) * 0.16, 1, 0.62, 0.2, -0.9); }
        if (s.tuned[id] > 0) for (let i = 0; i < 6; i++) { const u = (t * 0.35 + i / 6) % 1, a = i * 1.05 + t * 0.4; this.puff(cx + Math.cos(a) * 2.7, cy + Math.sin(a) * 2.7, u * (top + 0.4), 0.035, 1, 0.84, 0.45, -Math.sin(u * Math.PI)); }
      }
    }
    if (night > 0.02) for (const [x, y, a] of P.postSpots) { const lx = x + Math.cos(a) * 0.26, ly = y + Math.sin(a) * 0.26; this.puff(lx, ly, 1.13, 0.55, 1, 0.74, 0.4, -0.62 * night); this.puff(lx, ly, 0.22, 0.95, 1, 0.66, 0.3, -0.1 * night); }
  }

  private good(g: GoodId): Mesh { return this.get(`good-${g}`, () => P.good(g)); }
  private goods({ s, r, t }: Frame, put: Put): void {
    const belt = (way: readonly [number, number][], g: GoodId, phase: number, gap: number) => { const len = lengthOf(way as [number, number][]), m = this.good(g); for (let d = (t * 1.15 + phase) % gap; d < len; d += gap) { const a = along(way as [number, number][], d); put(m, a.x, a.y, 0.175, 0.3, 0.4, Math.atan2(a.dy, a.dx), 0, 1, 0, 60, 12); } };
    makerIds.forEach((id, n) => {
      const p = s.plants[id]; if (!p.level) return; const pace = r.pace[id] ?? 0, g = makers[id].good;
      if (p.belt) { if (pace > 0.02 && r.status[id] !== 'full') belt(belts[id], g, n * 0.47, 3.4 - pace * 1.7); }
      else { const heap = Math.min(8, Math.ceil(Math.log2(1 + s.pile[g]) * 1.2)), l = lots[id]; for (let i = 0; i < heap; i++) put(this.good(g), l.x + 0.75 + (i % 4) * 0.6, l.y + 5.42 + Math.floor(i / 4) * 0.5, 0, 0.5, 0.48, noise(i, 12) * 0.3, 0, 1, 0, 60, 14); }
    });
    if (r.income > 0) belt(dockBelt, goodIds.filter((x) => r.sold[x]).at(-1) ?? 'planks', 0, 1.2);
  }
  private people({ s, r, t, motion }: Frame, put: Put): void {
    const shirts = [ink.dusk, ink.tile, ink.forest, ink.ochre, ink.slate], leg = this.get('leg', () => P.limb(ink.night, 0.215));
    const person = (x: number, y: number, yaw: number, step: number, shirt: number, good: GoodId | null) => {
      const c = Math.cos(yaw), q = Math.sin(yaw), bob = Math.abs(Math.sin(step)) * 0.008; put(this.get(`body${shirt}`, () => P.person(shirts[shirt]!)), x, y, bob, 0.5, 1, yaw, 0, 1, 0, 70, 14);
      for (const o of [-1, 1]) { const a = Math.sin(step) * 0.55 * o; put(leg, x - q * 0.03 * o, y + c * 0.03 * o, 0.215 + bob, 0.3, 1, yaw, a, 1, 0, 45, 14); put(this.get(`arm${shirt}`, () => P.limb(shirts[shirt]!, 0.15)), x - q * 0.083 * o, y + c * 0.083 * o, 0.36 + bob, 0.3, 1, yaw, good ? 1.15 : -a * 0.8, 1, 0, 45, 14); }
      if (good) put(this.good(good), x + c * 0.15, y + q * 0.15, 0.24 + bob, 0.2, 0.2, yaw, 0, 1, 0, 45, 14);
    };
    for (const id of buildingIds) {
      const { crew, level } = s.plants[id]; if (!level) continue; const l = lots[id], work = motion && (!isMaker(id) || r.status[id] === 'run' || r.status[id] === 'pile'), good = isMaker(id) ? makers[id].good : null;
      for (let i = 0; i < Math.min(5, crew); i++) { const u = work ? (t * 0.06 + i * 0.29 + l.x * 0.1) % 1 : 0.1 + i * 0.12, back = u > 0.5, w = back ? 2 - u * 2 : u * 2; person(l.x + 0.4 + w * 3.1, l.y + 5.13 + (i % 2) * 0.17, work ? (back ? Math.PI : 0) : 1.4 + i * 0.5, work ? t * 6 + i : 0, i, work && !back && good ? good : null); }
    }
    if (s.town > 3) for (let i = 0; i < Math.min(10, s.town); i++) { const x = [45.15, 53.6, 60][i % 3]!, u = (t * 0.02 + i * 0.137) % 1, back = i % 2 > 0, y = 1.5 + (back ? 1 - u : u) * 26; person(x, y, back ? -Math.PI / 2 : Math.PI / 2, motion ? t * 6 + i * 2 : 0, (i * 2) % 5, null); }
  }
  private traffic({ s, r, t, motion }: Frame, put: Put, dt: number): void {
    const n = truckCount(s), len = lengthOf(truckWay), speed = 2.2; if (n && r.income > 0 && motion) this.truckAt += dt * speed; this.trucks.length = 0;
    const truck = (d: number, i: number) => { const a = along(truckWay, d), b = along(truckWay, Math.min(len, d + 0.7)), yaw = Math.atan2(b.y - a.y, b.x - a.x) || Math.atan2(a.dy, a.dx), c = [ink.tile, ink.forest, ink.dusk, ink.ochre][i % 4]!, load = d < truckStop ? ink.stone : [ink.cream, ink.sun, ink.tin][i % 3]!; this.trucks.push({ x: a.x, y: a.y, yaw }); put(this.get(`truck${c}${load}`, () => P.truck(c, load)), a.x, a.y, 0, 1, 1, yaw); };
    for (let i = 0; i < n; i++) { const full = len + 8, u = (this.truckAt + (i * full) / n) % full; truck(u < truckStop ? u : u < truckStop + 8 ? truckStop : u - 8, i); }
    this.trips = this.trips.map((d) => d + dt * speed * 1.4).filter((d) => d < len); this.trips.forEach((d) => truck(d, 1));
    if (has(s, 'rail')) { const u = (t * 5) % 300; for (let i = 0; i < 6; i++) { const x = -70 + u - i * 2.15, c = [ink.tile, ink.dusk, ink.ochre, ink.tin][i % 4]!; put(this.get(`wagon${i ? c : ''}`, () => P.wagon(!i, c)), x, land.rail, 0.05, 1.2, 1, 0); } }
    if (s.town > 2) { const y = 60 - ((t * 0.5) % 110), x = 41.6 + Math.sin(y * 0.2) * 0.5; put(this.get('barge', P.barge), x, y, -0.34, 1.4); }
  }
  private lines({ s, r, t, toys }: Frame, put: Put): void {
    links.forEach((l, n) => { if (!s.links.includes(l.id)) return; const [ax, ay] = pylon(l.from), [bx, by] = pylon(l.to), far = Math.hypot(bx - ax, by - ay), on = (r.pace[l.to] ?? 0) > 0.02, cars = Math.max(2, Math.round(far / 5)), yaw = Math.atan2(by - ay, bx - ax); for (let i = 0; i < cars; i++) { const u = ((on ? (t * 0.9) / far : 0) + i / cars + n * 0.07) % 1, [x, y, z] = P.onRope(l.from, l.to, u); if (toys.car && Math.hypot(x - toys.car.x, y - toys.car.y) < 1.7) continue; put(this.get('car', P.car), x, y, z, 0.6, 1, yaw); put(this.good(l.good), x, y, z - 0.36, 0.4, 0.34, yaw); } });
  }
  /** Grass only around the feet: it's where it is seen. */
  private grass({ s, eye, shadows }: Frame, put: Put): void {
    const R = shadows ? 9 : 6, step = 0.42, x0 = Math.floor((eye.x - R) / step), y0 = Math.floor((eye.y - R) / step), n = Math.ceil((R * 2) / step), kinds = [0, 1, 2, 3].map((k) => this.get(`tuft${k}`, () => P.tuft(k)));
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = x0 + i, b = y0 + j, v = noise(a, b); if (v > 0.74) continue; const x = (a + noise(a + 7, b)) * step, y = (b + noise(a, b + 9)) * step, d = Math.hypot(x - eye.x, y - eye.y); if (d > R || !grassy(s, x, y)) continue; put(kinds[v < 0.1 ? 2 + (a & 1) : a & 1]!, x, y, 0, 0.2, (0.75 + v * 0.7) * Math.min(1, (R - d) / 2), v * 40, 0, 1, 0.05 + noise(b, a) * 0.9, 12, 0); }
  }
  private toys({ toys: q, t, motion, s }: Frame, put: Put): void {
    const { rig, cat } = q;
    if (rig && s.plants.dock.level) {
      const c = Math.cos(rig.yaw), n = Math.sin(rig.yaw), at = (a: number, b: number): [number, number] => [rig.x + a * c - b * n, rig.y + a * n + b * c]; put(this.get('pickup', P.pickup), rig.x, rig.y, rig.z, 1.1, 1, rig.yaw, rig.lean); const tyre = this.get('tyre', P.tyre);
      for (const a of [-0.55, 0.6]) for (const b of [-0.27, 0.27]) { const [x, y] = at(a, b); put(tyre, x, y, rig.z + 0.112, 0.4, 1, rig.yaw + (a > 0 ? rig.steer * 0.5 : 0), -rig.spin); }
      if (rig.good) for (let i = 0; i < rig.crates; i++) { const [a, b, z] = ([[-0.66, 0, 0], [-0.28, 0, 0], [0.1, 0, 0], [-0.48, 0.02, 0.2], [-0.08, -0.02, 0.2]] as const)[i]!, [x, y] = at(a, b); put(this.good(rig.good), x, y, rig.z + 0.255 + z, 0.4, 0.33, rig.yaw + (noise(i, 5) - 0.5) * 0.3); }
      if (rig.slide > 0.9 && motion) for (let i = 0; i < 6; i++) { const u = (t * 2 + i / 6) % 1, [x, y] = at(-0.7 - u * 0.5, i % 2 ? 0.28 : -0.28); this.puff(x, y, 0.06 + u * 0.16, 0.06 + u * 0.18, 0.9, 0.87, 0.78, 0.4 * (1 - u)); }
    }
    if (q.way) { let left = 0.9 - ((t * 1.6) % 0.9); const p = q.way; for (let i = 1; i < p.length; i++) { const a = p[i - 1]!, b = p[i]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]); let d = left; for (; d < l; d += 0.9) { const u = d / l; this.puff(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, 0.07, 0.11, 1, 0.8, 0.4, -0.85); } left = d - l; } }
    if (q.dest !== null) { const [x, y] = townPlots[q.dest]!; put(this.get('ring', P.ring), x, y, 0.02, 3, 0.6); for (let i = 0; i < 16; i++) { const u = (t * 0.22 + i / 16) % 1; this.puff(x + 1.5 + Math.cos(i * 2.4 + t) * 0.3, y + 1.6 + Math.sin(i * 2.4 + t) * 0.3, u * 6, 0.16 * (1 - u * 0.6), 1, 0.82, 0.44, -0.6 * (1 - u)); } }
    const cc = Math.cos(cat.yaw), cn = Math.sin(cat.yaw); put(this.get(`cat${cat.still}`, () => P.catBody(cat.still)), cat.x, cat.y, cat.z + (cat.still ? 0 : Math.abs(Math.sin(cat.step)) * 0.006), 0.25, 1, cat.yaw, 0, 1, 0, 60, 12);
    if (!cat.still) for (const [a, b, o] of [[0.065, 0.022, 0], [0.065, -0.022, 3.1], [-0.06, 0.022, 3.1], [-0.06, -0.022, 0]] as const) put(this.get('paw', P.paw), cat.x + a * cc - b * cn, cat.y + a * cn + b * cc, cat.z + 0.085, 0.1, 1, cat.yaw, Math.sin(cat.step + o) * 0.6, 1, 0, 40, 12);
    if (cat.love > 0) for (let i = 0; i < 9; i++) { const u = (t * 0.6 + i / 9) % 1; this.puff(cat.x + Math.sin(i * 2 + t) * 0.14 * u, cat.y + Math.cos(i * 3 + t) * 0.14 * u, cat.z + 0.25 + u * 0.5, 0.03 * (1.3 - u), 1, 0.52, 0.42, -0.9 * Math.min(1, cat.love) * Math.sin(u * Math.PI)); }
    if (q.balloon) { const b = q.balloon; put(this.get('balloon', P.balloon), b.x, b.y, b.z, 3, 1.25, t * 0.05); this.puff(b.x, b.y, b.z + 0.75, 0.2 + Math.max(0, Math.sin(t * 0.9)) * 0.2, 1, 0.6, 0.2, -0.8); }
    if (q.parcel) { const b = q.parcel; put(this.get('parcel', P.parcel), b.x, b.y, b.z, 0.5, 1, t * (b.z > 0.02 ? 0.5 : 0)); if (b.z > 0.02) put(this.get('chute', P.chute), b.x, b.y, b.z, 1.4); else for (let i = 0; i < 10; i++) { const u = (t * 0.3 + i / 10) % 1; this.puff(b.x + u * 0.5, b.y - u * 0.2, 0.35 + u * 3.4, 0.08 + u * 0.3, 0.92, 0.46, 0.3, 0.5 * (1 - u)); } }
    if (q.car) put(this.get('gondola', P.gondola), q.car.x, q.car.y, q.car.z, 1.2, 1, q.car.yaw);
    for (const l of q.loose) put(this.good(l.good), l.x, l.y, l.z, 0.3, l.k, l.spin, l.spin * 0.7);
  }
  /** What the person carries, low on the right, and its swing while working. */
  private hands({ eye, hold, swing }: Frame): void {
    if (!hold) return; const c = Math.cos(eye.yaw), q = Math.sin(eye.yaw), p = eye.pitch, u = Math.sin(swing * Math.PI), f = 0.3 + u * 0.05, side = 0.15, low = -0.15 + u * 0.06; const x = eye.x + c * (f * Math.cos(p) - low * Math.sin(p)) - q * side, y = eye.y + q * (f * Math.cos(p) - low * Math.sin(p)) + c * side, z = eye.z + f * Math.sin(p) + low * Math.cos(p);
    this.crowd.add(this.good(hold), 0, x, y, z, 0.052, eye.yaw - 0.5, 0); for (const o of [-1, 1]) this.crowd.add(this.get('glove', () => P.limb(ink.forest, 0.1)), 0, x - q * 0.034 * o - c * 0.03, y + c * 0.034 * o - q * 0.03, z + 0.006, 0.3, eye.yaw, 0.95);
  }
  dispose(): void { this.paint.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
type Put = (m: Mesh, x: number, y: number, z: number, rad: number, k?: number, yaw?: number, pitch?: number, stretch?: number, tint?: number, far?: number, cast?: number) => void;
/** Models whose corner is the origin are judged by their centre. */
function kindly(put: Put, m: Mesh, x: number, y: number, half: number, rad: number, stretch = 1): void { void half; put(m, x, y, 0, rad + half, 1, 0, 0, stretch); }
const townOf = (s: State, i: number): [number, number] => [s.raised[i] ?? i, Math.min(3, 1 + Math.floor((s.town - 1 - i) / 24))];
const near = (v: number, c: number, w: number): boolean => Math.abs(v - c) < w;
function grassy(s: State, x: number, y: number): boolean {
  if (near(y, land.road, 1.65) || (y > 28.4 && near(x, 18.5, 2.7) && y < 31)) return false; if (has(s, 'rail') && near(y, land.rail, 0.85)) return false; if (x > 37.6 && x < 46.1) return false;
  if (x > 0.9 && x < 36.6 && (near(y, 15, 0.9) || near(y, 22, 0.9) || near(y, 8, 0.75))) return false; if (y > 7.9 && y < 30.1 && (near(x, 15, 0.9) || near(x, 22, 0.9))) return false;
  if (x > 44.8 && y > 0.4 && y < 31) { for (const c of [45.6, 53.1, 60.4]) if (near(x, c, 0.7)) return false; for (const c of [5.4, 14.4, 23.4]) if (near(y, c, 0.5)) return false; for (let i = 0; i < Math.min(24, s.town); i++) { const [a, b] = townPlots[i]!; if (x > a && x < a + 3 && y > b && y < b + 3.2) return false; } }
  if (x > 27 && x < 39 && y > -3.2 && y < 4.5) return false;
  for (const id of buildingIds) if (s.plants[id].level || isOffered(s, id)) { const l = lots[id]; if (x > l.x - 0.05 && x < l.x + 5.05 && y > l.y - 0.05 && y < l.y + 5.05) return false; } return true;
}

/** Eight minutes from morning to morning, the same clock as on the map. */
export function daylight(t: number): Sky {
  const u = (t / 480) % 1, K: [number, number[], number[], number[], number[], number][] = [
    [0, [0.6, 0.76, 0.87], [0.9, 0.89, 0.82], [1, 0.92, 0.76], [0.56, 0.53, 0.4], 0], [0.3, [0.55, 0.75, 0.89], [0.87, 0.9, 0.87], [1, 0.95, 0.84], [0.57, 0.55, 0.42], 0], [0.54, [0.62, 0.74, 0.84], [0.94, 0.86, 0.72], [1, 0.85, 0.62], [0.56, 0.5, 0.38], 0.02], [0.64, [0.62, 0.58, 0.7], [0.97, 0.68, 0.48], [1, 0.56, 0.3], [0.42, 0.34, 0.3], 0.35],
    [0.7, [0.26, 0.31, 0.48], [0.42, 0.38, 0.5], [0.3, 0.3, 0.42], [0.2, 0.2, 0.25], 0.85], [0.76, [0.22, 0.3, 0.46], [0.2, 0.26, 0.38], [0.36, 0.46, 0.64], [0.17, 0.2, 0.26], 1], [0.88, [0.22, 0.3, 0.46], [0.2, 0.26, 0.38], [0.36, 0.46, 0.64], [0.17, 0.2, 0.26], 1], [0.945, [0.52, 0.54, 0.68], [0.88, 0.72, 0.66], [1, 0.7, 0.5], [0.4, 0.35, 0.33], 0.3], [1, [0.6, 0.76, 0.87], [0.9, 0.89, 0.82], [1, 0.92, 0.76], [0.56, 0.53, 0.4], 0]];
  let i = 1; while (K[i]![0] < u) i++; const a = K[i - 1]!, b = K[i]!, k = (u - a[0]) / (b[0] - a[0] || 1), mix = (p: number[], q: number[]) => p.map((v, j) => v + (q[j]! - v) * k);
  const p = (u + 0.07) / 0.77, up = p < 1, el = up ? 0.12 + Math.sin(Math.max(0, p) * Math.PI) * 0.86 : 0.85, az = up ? 2.75 - p * 3 : -2.3, dir = unit([Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)]) as [number, number, number];
  return { sky: mix(a[1], b[1]), fog: mix(a[2], b[2]), sun: mix(a[3], b[3]), ground: mix(a[4], b[4]), night: a[5] + (b[5] - a[5]) * k, dir };
}
