// Draws the factory. Land and belts live in one picture that is redone only
// when something is built or the view leaves it; buildings are pictures too.
// What moves is drawn on top, in depth order.
import { drawBuilding, extrasOf, ink, type Extras } from '../art/buildings';
import { drawGood, goodIcon } from '../art/goods';
import { iso, noise, Pen, penOf, type Pt, type Sheet, tone, unIso, ZH } from '../art/pen';
import { drawHill, drawLand, drawPerson, drawTown, drawTree, drawTruck, drawWagon, type Heading, treesOf, wildTrees } from '../art/scenery';
import { buildingIds, goodIds, isMaker, links, makerIds, makers, type BuildingId, type GoodId } from '../core/data';
import { has, isOffered, levelCost, stageOf, truckCount } from '../core/economy';
import type { Report } from '../core/sim';
import type { State } from '../core/state';
import { Camera } from './camera';
import { along, belts, center, dockBelt, land, lengthOf, lots, pylon, type Spot, townPlots, truckStop, truckWay } from './world';

export interface Look { motion: boolean; battery: boolean; cycle: boolean; labels: boolean }
interface Sprite { c: HTMLCanvasElement; x: number; y: number; k: number }
interface Item { d: number; x: number; y: number; r: number; go: (g: CanvasRenderingContext2D, t: number) => void }
interface Floater { x: number; y: number; text: string; good?: GoodId; t: number; color: string }
const GLYPH = 'Rambla, "Rambla fallback", "Noto Sans", "IBM Plex Sans Arabic", Sarala, sans-serif';
const goodColor: Record<GoodId, string> = { planks: '#e3bf87', bricks: '#b9694a', ore: '#8a6a5a', sand: '#dcc08a', furniture: '#cf965a', steel: '#8fa3a6', glass: '#9ed4cc', parts: '#cf9645', cable: '#c47b4b', circuits: '#3f7a62', motors: '#c47b4b', trams: '#e0a952', robots: '#f1ebdd' };

export class Scene {
  readonly cam: Camera;
  selected: BuildingId | null = null;
  hover: BuildingId | null = null;
  private g: CanvasRenderingContext2D;
  private dpr = 1;
  private sprites = new Map<string, Sprite>();
  private bucket = 0;
  private ground: { c: HTMLCanvasElement; x: number; y: number; z: number; key: string } | null = null;
  private still: Item[] = [];
  private stillKey = '';
  private floaters: Floater[] = [];
  private pops = new Map<BuildingId, { t: number; kind: 'build' | 'grow' | 'tap' }>();
  private trips: { t: number }[] = [];
  private truckAt = 0;
  clock = 0;
  private last = 0;
  private lastPaint = 0;
  private frame = 0;
  private dirty = true;
  private dark = false;
  private groundAt = 0;
  private icons = new Map<GoodId, HTMLImageElement>();
  /** Mean cost of a frame in ms, for the battery saver and the tests. */
  cost = 0;

  constructor(private canvas: HTMLCanvasElement, private read: () => { s: State; r: Report; look: Look }, onTap: (id: BuildingId | null) => void, private currency: (n: number) => string) {
    this.g = canvas.getContext('2d', { alpha: false })!;
    this.cam = new Camera(canvas, (w) => onTap(this.hit(w)), () => { this.dirty = true; }, () => !this.read().look.motion);
    canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !e.buttons) { const h = this.hit(this.cam.toWorld(e.offsetX, e.offsetY)); if (h !== this.hover) { this.hover = h; canvas.style.cursor = h ? 'pointer' : 'grab'; this.dirty = true; } } });
    canvas.addEventListener('pointerleave', () => { this.hover = null; });
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
    this.home();
  }

  resize(): void {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.dpr = Math.min(devicePixelRatio || 1, this.read().look.battery ? 1 : 2);
    this.canvas.width = Math.round(w * this.dpr); this.canvas.height = Math.round(h * this.dpr);
    this.cam.resize(w, h);
    this.ground = null; this.dirty = true;
  }
  /** First view: the sawmill and the yard where it all begins. */
  home(): void { const narrow = this.cam.w < 700, [x, y] = narrow ? iso(14.6, 25.4, 0.4) : iso(17, 23.4, 0.6); this.cam.x = x; this.cam.y = y; this.cam.z = narrow ? Math.max(0.6, this.cam.w / 590) : Math.min(1.15, this.cam.w / 1100); this.dirty = true; }
  focus(id: BuildingId, z?: number): void { const [cx, cy] = center(id), [x, y] = iso(cx, cy, 0.9); this.cam.fly(x, y, z ?? Math.max(this.cam.z, Math.min(1.1, this.cam.w / 420))); }
  showTown(): void { const [x, y] = iso(52.5, 14, 0); this.cam.fly(x, y, Math.max(this.cam.min, Math.min(0.7, this.cam.w / 900))); }

  /** Where a building is on the screen. */
  where(id: BuildingId): Pt { const [cx, cy] = center(id); return this.cam.toScreen(...iso(cx, cy, 0.3)); }

  hit([wx, wy]: Pt): BuildingId | null {
    const { s } = this.read();
    const order = [...buildingIds].sort((a, b) => lots[b].x + lots[b].y - lots[a].x - lots[a].y);
    for (const id of order) {
      const lv = s.plants[id].level, l = lots[id];
      if (!lv && !isOffered(s, id)) continue;
      const top = lv ? extrasOf(id, stageOf(id, lv)).top * 0.82 : 0.2;
      for (let h = 0; h <= top; h += 0.3) { const [x, y] = unIso(wx, wy + h * ZH), m = h ? 0.7 : 0; if (x >= l.x + m && x <= l.x + 5 - m && y >= l.y + m && y <= l.y + 5 - m) return id; }
    }
    return null;
  }

  float(id: BuildingId, text: string, good?: GoodId, color = '#fff6de'): void {
    const [cx, cy] = center(id), { s } = this.read(), [x, y] = iso(cx + (Math.random() - 0.5) * 1.6, cy, Math.min(2.4, extrasOf(id, Math.max(1, stageOf(id, s.plants[id].level))).top * 0.7));
    this.floaters.push({ x, y, text, good, t: this.now(), color });
    if (this.floaters.length > 24) this.floaters.shift();
    this.dirty = true;
  }
  pop(id: BuildingId, kind: 'build' | 'grow' | 'tap'): void { this.pops.set(id, { t: this.now(), kind }); this.dirty = true; }
  /** A truck leaves with what was sold by hand. */
  trip(): void { if (this.trips.length < 5) this.trips.push({ t: truckStop }); this.dirty = true; }
  private now(): number { return performance.now() / 1000; }

  start(): void { if (!this.frame) { this.last = performance.now(); this.frame = requestAnimationFrame(this.loop); } }
  stop(): void { cancelAnimationFrame(this.frame); this.frame = 0; }
  touch(): void { this.dirty = true; }

  private loop = (ms: number): void => {
    this.frame = requestAnimationFrame(this.loop);
    const { look } = this.read(), idle = ms - this.cam.touched > 45000;
    const gap = !look.motion ? 500 : look.battery ? 48 : idle || this.dark ? 31 : 0;
    const busy = this.cam.busy || this.floaters.length > 0;
    if (ms - this.lastPaint < gap && !(busy || (this.dirty && !look.motion)) ) return;
    if (look.battery && ms - this.lastPaint < 30) return;
    const dt = Math.min(0.1, (ms - this.last) / 1000);
    this.last = ms; this.lastPaint = ms;
    this.cam.tick(dt);
    if (look.motion) this.clock += dt;
    const t0 = performance.now();
    this.paint(dt);
    this.cost += (performance.now() - t0 - this.cost) * 0.05;
    this.dirty = false;
  };

  private sprite(key: string, w: [number, number, number, number], draw: (g: CanvasRenderingContext2D) => void): Sprite {
    const id = `${key}@${this.bucket}`;
    let s = this.sprites.get(id);
    if (!s) {
      const c = document.createElement('canvas'), k = this.bucket;
      c.width = Math.ceil((w[2] - w[0]) * k); c.height = Math.ceil((w[3] - w[1]) * k);
      const g = c.getContext('2d')!; g.scale(k, k); g.translate(-w[0], -w[1]); draw(g);
      s = { c, x: w[0], y: w[1], k }; this.sprites.set(id, s);
    }
    return s;
  }
  private put(g: CanvasRenderingContext2D, s: Sprite, x: number, y: number, k = 1): void { g.drawImage(s.c, x + s.x * k, y + s.y * k, (s.c.width / s.k) * k, (s.c.height / s.k) * k); }
  private lot(id: BuildingId, stage: number, lights = false): Sprite { const top = extrasOf(id, stage).top; return this.sprite(`${id}${stage}${lights ? 'l' : ''}`, [-168, -(top * ZH + 14), 236, 168], (g) => drawBuilding(g, id, stage, lights)); }

  private pickBucket(): void {
    const want = this.cam.z * this.dpr, steps = [0.35, 0.5, 0.75, 1, 1.4, 1.9, 2.6];
    const k = steps.find((v) => v >= want * 0.92) ?? 2.6;
    // While the fingers move, the pictures at hand are good enough.
    if (k !== this.bucket && (!this.cam.busy || !this.bucket)) { this.bucket = k; this.sprites.clear(); }
  }

  private groundKey(s: State): string { return `${makerIds.filter((m) => s.plants[m].belt).join()}|${has(s, 'rail')}|${Math.min(24, s.town)}|${s.plants.dock.level > 0 || s.plants.warehouse.level > 0}`; }
  private paintGround(s: State): void {
    const { cam } = this, key = this.groundKey(s), z = cam.z;
    const [l, t] = cam.toWorld(0, 0), [r, b] = cam.toWorld(cam.w, cam.h);
    const q = this.ground;
    const inside = q && l >= q.x && t >= q.y && r <= q.x + q.c.width / (q.z * this.dpr) && b <= q.y + q.c.height / (q.z * this.dpr);
    if (q && q.key === key && inside && (Math.abs(q.z - z) < 0.004 || cam.busy)) return;
    if (q && q.key === key && cam.busy && !this.cam.dragging && q.z !== z && (inside || performance.now() - this.groundAt < 90)) return;
    this.groundAt = performance.now();
    const mx = (r - l) * 0.28, my = (b - t) * 0.28, k = z * this.dpr;
    const c = q?.c ?? document.createElement('canvas');
    c.width = Math.ceil((r - l + mx * 2) * k); c.height = Math.ceil((b - t + my * 2) * k);
    const g = c.getContext('2d')!; g.setTransform(k, 0, 0, k, -(l - mx) * k, -(t - my) * k);
    drawLand(g, { built: new Set(buildingIds.filter((id) => s.plants[id].level > 0)), belts: makerIds.filter((m) => s.plants[m].belt), rail: has(s, 'rail'), town: Math.min(24, s.town) });
    this.ground = { c, x: l - mx, y: t - my, z, key };
  }

  /** Trees, lots, pylons and town, which only change when something is built. */
  private arrange(s: State): void {
    const key = buildingIds.map((id) => (s.plants[id].level ? stageOf(id, s.plants[id].level) : isOffered(s, id) ? 'o' : '-')).join('') + s.links.length + '|' + Math.min(72, s.town);
    if (key === this.stillKey) return;
    this.stillKey = key;
    const list: Item[] = [];
    const tree = (x: number, y: number, k: number) => { const [a, b] = iso(x, y); list.push({ d: x + y, x: a, y: b, r: 60, go: (g) => this.put(g, this.sprite(`tree${k}`, [-34, -96, 62, 24], (q) => drawTree(q, k)), a, b) }); };
    for (const w of wildTrees) tree(w.x, w.y, w.k);
    for (const id of buildingIds) {
      const p = s.plants[id], { x, y } = lots[id];
      if (p.level) { const [a, b] = iso(x, y); list.push({ d: x + y + 5, x: a, y: b, r: 260, go: (g, t) => this.drawLot(g, id, a, b, t) }); }
      else if (isOffered(s, id)) list.push({ d: x + y, x: iso(x, y)[0], y: iso(x, y)[1], r: 220, go: (g) => this.drawPlot(g, id) });
      else for (const w of treesOf(id)) tree(w.x, w.y, w.k);
    }
    const [hx, hy] = iso(30, 1); list.push({ d: 33, x: hx, y: hy, r: 420, go: (g) => this.put(g, this.sprite('hill', [-240, -300, 420, 260], drawHill), hx, hy) });
    for (const id of new Set(links.filter((l) => s.links.includes(l.id)).flatMap((l) => [l.from, l.to]))) { const [px, py] = pylon(id), [a, b] = iso(px, py); list.push({ d: px + py, x: a, y: b, r: 260, go: (g) => this.put(g, this.sprite('pylon', [-40, -216, 70, 24], drawPylon), a, b) }); }
    for (let i = 0; i < Math.min(24, s.town); i++) { const kind = s.raised[i] ?? i, [x, y] = townPlots[i]!, lv = Math.min(3, 1 + Math.floor((s.town - 1 - i) / 24)), [a, b] = iso(x, y); list.push({ d: x + y + 3, x: a, y: b, r: 170, go: (g) => { this.put(g, this.sprite(`town${kind}-${lv}`, [-104, -(130 + lv * 44), 130, 104], (q) => drawTown(q, kind, lv)), a, b); } }); }
    this.still = list.sort((a, b) => a.d - b.d);
  }

  private paint(dt: number): void {
    const { s, r, look } = this.read(), { g, cam } = this, t = this.clock;
    if (cam.w < 2) return;
    this.pickBucket(); this.arrange(s); this.paintGround(s);
    const day = look.cycle && !look.battery ? daylight(t) : daylight(0);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.fillStyle = day.sky; g.fillRect(0, 0, cam.w, cam.h);
    const q = this.ground!;
    const z = cam.z * this.dpr, [ox, oy] = cam.toScreen(0, 0);
    g.setTransform(z, 0, 0, z, ox * this.dpr, oy * this.dpr);
    // Parks handed over in earlier lives float behind, like models on a shelf.
    for (let i = 0; i < Math.min(5, s.parks); i++) { const a = -760 - (i % 3) * 420 + (i > 2 ? 200 : 0), b = -250 + (i % 3) * 190 - (i > 2 ? 190 : 0); this.put(g, this.sprite(`park${i}`, [-210, -170, 210, 150], (c) => drawPark(c, i)), a, b); }
    g.fillStyle = 'rgb(30 46 40 / .07)'; for (const o of [70, 120]) { g.beginPath(); for (const [x, y] of [[land.x0, land.y1], [land.x1, land.y1], [land.x1, land.y0], [land.x0, land.y0]] as Spot[]) { const [a, c] = iso(x, y, -2.3); g.lineTo(a + o, c + o * 0.8); } g.closePath(); g.fill(); }
    g.drawImage(q.c, q.x, q.y, q.c.width / (q.z * this.dpr), q.c.height / (q.z * this.dpr));
    if (this.selected || this.hover) for (const id of new Set([this.hover, this.selected])) if (id) this.ring(g, id, id === this.selected);
    this.flows(g, s, r, t);

    const moving = this.actors(s, r, t, dt, look);
    const [l, top] = cam.toWorld(0, 0), [rr, bb] = cam.toWorld(cam.w, cam.h);
    const all = moving.length ? [...this.still, ...moving].sort((a, b) => a.d - b.d) : this.still;
    for (const i of all) if (i.x + i.r > l && i.x - i.r < rr && i.y + i.r > top && i.y - i.r < bb + 120) i.go(g, t);
    this.cableways(g, s, r, t);

    this.dark = day.dark > 0.01;
    if (this.dark) {
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = day.tint; g.fillRect(0, 0, this.canvas.width, this.canvas.height);
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = day.lamps; g.setTransform(z, 0, 0, z, ox * this.dpr, oy * this.dpr);
      if (day.lamps > 0.02) {
        for (const id of buildingIds) if (s.plants[id].level) { const [a, b] = iso(lots[id].x, lots[id].y); if (a + 260 > l && a - 260 < rr && b + 260 > top && b - 260 < bb) this.put(g, this.lot(id, stageOf(id, s.plants[id].level), true), a, b); }
        for (let i = 0; i < Math.min(24, s.town); i++) { const kind = s.raised[i] ?? i, lv = Math.min(3, 1 + Math.floor((s.town - 1 - i) / 24)), [a, b] = iso(...townPlots[i]!); if (a + 170 > l && a - 170 < rr) this.put(g, this.sprite(`town${kind}-${lv}l`, [-104, -(130 + lv * 44), 130, 104], (c) => drawTown(c, kind, lv, true)), a, b); }
      }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    }
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.pins(g, s, r, t, look);
    this.drawFloaters(g);
  }

  private ring(g: CanvasRenderingContext2D, id: BuildingId, strong: boolean): void {
    const { x, y } = lots[id], o = 0.18; g.beginPath(); for (const [a, b] of [[x - o, y - o], [x + 5 + o, y - o], [x + 5 + o, y + 5 + o], [x - o, y + 5 + o]]) g.lineTo(...iso(a!, b!)); g.closePath();
    g.strokeStyle = strong ? '#fff3cf' : 'rgb(255 243 207 / .6)'; g.lineWidth = strong ? 7 : 4; g.lineJoin = 'round'; g.stroke(); if (strong) { g.strokeStyle = ink.tile; g.lineWidth = 2.6; g.stroke(); }
  }

  private good(good: GoodId): Sprite { return this.sprite(`good-${good}`, [-40, -44, 40, 30], (g) => drawGood(g, good)); }
  /** Goods on the belts: as many as the workshop is really making. */
  private flows(g: CanvasRenderingContext2D, s: State, r: Report, t: number): void {
    makerIds.forEach((id, n) => {
      const p = s.plants[id];
      if (!p.level || !p.belt) return;
      const pace = r.pace[id] ?? 0, st = r.status[id];
      if (!(pace > 0.02) || st === 'full') return;
      this.belt(g, belts[id], makers[id].good, t, n * 0.47, 3.4 - pace * 1.7);
    });
    if (r.income > 0) this.belt(g, dockBelt, goodIds.filter((x) => r.sold[x]).at(-1) ?? 'planks', t, 0, 1.2);
  }
  private belt(g: CanvasRenderingContext2D, way: Spot[], good: GoodId, t: number, phase: number, gap: number): void {
    const len = lengthOf(way), sp = this.good(good);
    for (let d = ((t * 1.15 + phase) % gap); d < len; d += gap) { const a = along(way, d), [x, y] = iso(a.x, a.y, 0.17); this.put(g, sp, x, y, 0.4); }
  }

  private drawLot(g: CanvasRenderingContext2D, id: BuildingId, a: number, b: number, t: number): void {
    const { s, r } = this.read(), stage = stageOf(id, s.plants[id].level), e = extrasOf(id, stage), pop = this.pops.get(id);
    let k = 1, lift = 1;
    if (pop) {
      const u = (this.now() - pop.t) / (pop.kind === 'tap' ? 0.2 : 0.6);
      if (u >= 1) this.pops.delete(id); else if (pop.kind === 'build') lift = 1 - (1 - u) ** 3; else k = 1 + Math.sin(u * Math.PI) * (pop.kind === 'tap' ? 0.018 : 0.06);
    }
    const sp = this.lot(id, stage);
    if (k !== 1 || lift !== 1) { const cy = b + 80; g.save(); g.translate(a, cy + 60); g.scale(k, k * lift); g.translate(-a, -cy - 60); this.put(g, sp, a, b); g.restore(); if (pop && pop.kind !== 'tap') this.dust(g, a, b + 80, (this.now() - pop.t) / 0.6); }
    else this.put(g, sp, a, b);
    const on = !isMaker(id) ? s.plants[id].level > 0 : r.status[id] === 'run' && (r.pace[id] ?? 0) > 0.05;
    this.life(g, e, a, b, t, on, lots[id].x * 1.7);
  }
  private dust(g: CanvasRenderingContext2D, x: number, y: number, u: number): void { if (u >= 1) return; g.fillStyle = `rgb(240 230 206 / ${0.7 * (1 - u)})`; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.28; g.beginPath(); g.arc(x + Math.cos(a) * (90 + u * 90), y + Math.sin(a) * (45 + u * 45) - u * 14, 16 * (1 - u * 0.4), 0, 7); g.fill(); } }
  private life(g: CanvasRenderingContext2D, e: Extras, a: number, b: number, t: number, on: boolean, seed: number): void {
    const at = (x: number, y: number, z: number): Pt => { const [u, v] = iso(x, y, z); return [a + u, b + v]; };
    if (on && e.smoke) for (const [x, y, z, k] of e.smoke) { const [u, v] = at(x, y, z); for (let i = 0; i < 6; i++) { const q = (t * 0.16 + i / 6 + seed * 0.13) % 1; g.fillStyle = `rgb(246 241 226 / ${0.62 * (1 - q) * Math.min(1, q * 8)})`; g.beginPath(); g.arc(u + q * 34 * k + Math.sin(q * 7 + i) * 4, v - q * 62 * k, (4 + q * 17) * k, 0, 7); g.fill(); } }
    if (e.spin) for (const [x, y, z, k] of e.spin) { const [u, v] = at(x, y, z); g.save(); g.transform(0.89, 0.445, 0, 1, u, v); g.rotate(t * 1.5 + x); g.fillStyle = ink.chalk; g.strokeStyle = tone(ink.chalk, -0.25); g.lineWidth = 0.8; for (let i = 0; i < 3; i++) { g.rotate(2.0944); g.beginPath(); g.moveTo(-2.4, 0); g.quadraticCurveTo(-5.4, -18 * k, 0, -46 * k); g.quadraticCurveTo(3.4, -22 * k, 2.4, 0); g.closePath(); g.fill(); g.stroke(); } g.beginPath(); g.arc(0, 0, 4.4, 0, 7); g.fillStyle = ink.tile; g.fill(); g.restore(); }
    if (e.wheel) for (const [x, y, z, k] of e.wheel) { const [u, v] = at(x, y, z), R = k * 36; g.save(); g.transform(0.89, -0.445, 0, 1, u, v); g.rotate(on ? t * 2.4 : 0); g.strokeStyle = ink.night; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, R, 0, 7); g.stroke(); g.lineWidth = 1.3; for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 4); g.beginPath(); g.moveTo(-R, 0); g.lineTo(R, 0); g.stroke(); } g.restore(); }
    if (on && e.hot) for (const [x, y, z, k] of e.hot) { const [u, v] = at(x, y, z), f = k * (46 + Math.sin(t * 7 + seed) * 5 + Math.sin(t * 13) * 3); g.globalCompositeOperation = 'lighter'; const q = g.createRadialGradient(u, v, 0, u, v, f); q.addColorStop(0, 'rgb(255 170 70 / .55)'); q.addColorStop(1, 'rgb(255 140 50 / 0)'); g.fillStyle = q; g.fillRect(u - f, v - f, f * 2, f * 2); g.globalCompositeOperation = 'source-over'; }
    if (e.hook) for (const [p, q, drop] of e.hook) { const w = on ? (Math.sin(t * 0.5 + seed) + 1) / 2 : 0.3, x = p[0] + (q[0] - p[0]) * w, low = p[2] - drop * (0.6 + 0.4 * Math.sin(t * 0.9)), [u, v] = at(x, p[1], p[2]), [, v2] = at(x, p[1], low); g.strokeStyle = ink.night; g.lineWidth = 1.2; g.beginPath(); g.moveTo(u, v); g.lineTo(u, v2); g.stroke(); g.fillStyle = ink.sun; g.fillRect(u - 6, v - 3, 12, 6); g.fillStyle = ink.tile; g.fillRect(u - 8, v2, 16, 7); }
    if (e.blink && Math.sin(t * 2.2 + seed) > 0.2) for (const [x, y, z] of e.blink) { const [u, v] = at(x, y, z); g.fillStyle = '#e8684a'; g.beginPath(); g.arc(u, v, 3, 0, 7); g.fill(); }
  }

  /** Ground marked out for a building that can be bought. */
  private drawPlot(g: CanvasRenderingContext2D, id: BuildingId): void {
    const { x, y } = lots[id], p = new Pen(g), o = 0.25;
    p.face([[x + o, y + o, 0], [x + 5 - o, y + o, 0], [x + 5 - o, y + 5 - o, 0], [x + o, y + 5 - o, 0]], 'rgb(222 206 158 / .85)');
    p.line([[x + o, y + o, 0], [x + 5 - o, y + o, 0], [x + 5 - o, y + 5 - o, 0], [x + o, y + 5 - o, 0], [x + o, y + o, 0]], ink.chalk, 2.6, [9, 8]);
    for (const [a, b] of [[o, o], [5 - o, o], [o, 5 - o], [5 - o, 5 - o]] as Spot[]) { p.line([[x + a, y + b, 0], [x + a, y + b, 0.7]], ink.bark, 2.6); p.face([[x + a, y + b, 0.7], [x + a + 0.3, y + b, 0.62], [x + a, y + b, 0.5]], ink.tile); }
    for (let i = 0; i < 5; i++) { const a = x + 0.8 + noise(i, x + 41) * 3.4, b = y + 0.8 + noise(i, y + 97) * 3.4; p.tube(a, b, 0, 0.14, 0.12, ink.bark, { top: '#dcb886' }); }
  }

  private actors(s: State, r: Report, t: number, dt: number, look: Look): Item[] {
    const out: Item[] = [];
    const n = truckCount(s), len = lengthOf(truckWay), speed = 2.6;
    if (n && r.income > 0 && look.motion) this.truckAt += dt * speed;
    const truck = (d: number, i: number) => {
      const a = along(truckWay, d), [x, y] = iso(a.x, a.y), dir: Heading = a.dx > 0.5 ? 'e' : a.dx < -0.5 ? 'w' : a.dy > 0 ? 's' : 'n', c = [ink.tile, ink.forest, ink.dusk, ink.ochre][i % 4]!, load = d < truckStop ? ink.stone : [ink.cream, ink.sun, ink.tin][i % 3]!;
      const fade = Math.max(0, Math.min(1, d / 2, (len - d) / 2));
      out.push({ d: a.x + a.y, x, y, r: 50, go: (g) => { g.globalAlpha = fade; this.put(g, this.sprite(`truck${dir}${c}${load}`, [-44, -44, 50, 34], (q) => drawTruck(q, dir, c, load)), x, y); g.globalAlpha = 1; } });
    };
    // Trucks wait a moment at the dock: the way has a rest built in.
    for (let i = 0; i < n; i++) { const full = len + 8, u = (this.truckAt + (i * full) / n) % full; truck(u < truckStop ? u : u < truckStop + 8 ? truckStop : u - 8, i); }
    this.trips = this.trips.filter((q) => { q.t += dt * speed * 1.5; if (q.t >= len) return false; truck(q.t, 1); return true; });
    if (has(s, 'rail')) { const u = (t * 5) % 190; for (let i = 0; i < 6; i++) { const x = land.x0 + u - i * 2.15; if (x < land.x0 + 1 || x > land.x1 - 1) continue; const [a, b] = iso(x, land.rail), c = [ink.tile, ink.dusk, ink.ochre, ink.tin][i % 4]!; out.push({ d: x + land.rail, x: a, y: b, r: 60, go: (g) => this.put(g, this.sprite(`wagon${i ? c : ''}`, [-52, -50, 60, 40], (q) => drawWagon(q, !i, c)), a, b) }); } }
    if (s.town > 2) { const y = land.y1 - ((t * 0.5) % 46), x = 41.6 + Math.sin(y * 0.2) * 0.5; if (Math.abs(y - land.road) > 3 && y > land.y0 + 2 && y < land.y1 - 1.6 && Math.abs(y - land.rail) > 2) { const [a, b] = iso(x, y); out.push({ d: x + y, x: a, y: b, r: 60, go: (g) => this.put(g, this.sprite('barge', [-60, -40, 60, 44], drawBarge), a, b) }); } }
    for (const id of buildingIds) {
      const { crew, level } = s.plants[id];
      if (!level) continue;
      const l = lots[id], work = !isMaker(id) || r.status[id] === 'run' || r.status[id] === 'pile', good = isMaker(id) ? makers[id].good : null;
      for (let i = 0; i < Math.min(5, crew); i++) {
        const u = work ? (t * 0.075 + i * 0.29 + l.x * 0.1) % 1 : 0.1 + i * 0.12, back = u > 0.5, w = back ? 2 - u * 2 : u * 2, x = l.x + 0.5 + w * 4, y = l.y + 5.22 + (i % 2) * 0.24, [a, b] = iso(x, y);
        out.push({ d: x + y, x: a, y: b, r: 16, go: (g) => { g.save(); g.translate(a, b); if (back) g.scale(-1, 1); drawPerson(g, work ? t * 8 + i : 0, [ink.dusk, ink.tile, ink.forest, ink.ochre, ink.slate][i]!, work && !back && good ? goodColor[good] : null); g.restore(); } });
      }
      // What nobody has carried yet waits by the lane.
      if (isMaker(id) && !s.plants[id].belt) { const g0 = makers[id].good, heap = Math.min(6, Math.ceil(Math.log2(1 + s.pile[g0]) * 1.1)); for (let i = 0; i < heap; i++) { const x = l.x + 1.3 + (i % 3) * 0.75, y = l.y + 5.45 + Math.floor(i / 3) * 0.6, [a, b] = iso(x, y); out.push({ d: x + y - 0.2, x: a, y: b, r: 30, go: (g) => this.put(g, this.good(g0), a, b, 0.56) }); } }
    }
    return out;
  }

  private cableways(g: CanvasRenderingContext2D, s: State, r: Report, t: number): void {
    links.forEach((l, n) => {
      if (!s.links.includes(l.id)) return;
      const [ax, ay] = pylon(l.from), [bx, by] = pylon(l.to), H = 5.35, [x0, y0] = iso(ax, ay, H), [x1, y1] = iso(bx, by, H), far = Math.hypot(bx - ax, by - ay), sag = 10 + far * 2.2;
      const at = (u: number): Pt => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag];
      g.strokeStyle = 'rgb(36 50 47 / .78)'; g.lineWidth = 1.5; for (const o of [0, 5]) { g.beginPath(); for (let i = 0; i <= 14; i++) { const [x, y] = at(i / 14); if (i) g.lineTo(x, y + o); else g.moveTo(x, y + o); } g.stroke(); }
      const on = (r.pace[l.to] ?? 0) > 0.02, cars = Math.max(2, Math.round(far / 5));
      for (let i = 0; i < cars; i++) { const u = ((on ? t * 0.9 / far : 0) + i / cars + n * 0.07) % 1, [x, y] = at(u); g.strokeStyle = ink.night; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 13); g.stroke(); g.fillStyle = ink.tile; g.beginPath(); g.roundRect(x - 11, y + 13, 22, 6, 3); g.fill(); this.put(g, this.good(l.good), x, y + 13, 0.4); }
    });
  }

  /** Signs over the buildings: prices of what can be built and what is wrong. */
  private pins(g: CanvasRenderingContext2D, s: State, r: Report, t: number, look: Look): void {
    const { cam } = this, u = Math.max(0.78, Math.min(1.15, cam.z));
    const pin = (id: BuildingId, z: number, draw: (x: number, y: number) => void) => { const [cx, cy] = center(id), [x, y] = cam.toScreen(...iso(cx, cy, z)); if (x > -80 && x < cam.w + 80 && y > -40 && y < cam.h + 60) draw(x, y); };
    for (const id of buildingIds) {
      const p = s.plants[id];
      if (!p.level) {
        if (!isOffered(s, id) || cam.z < 0.26) continue;
        const cost = levelCost(s, id, 0), can = s.money >= cost, text = this.currency(cost);
        pin(id, 0.5, (x, y) => {
          g.font = `700 ${Math.round(16 * u)}px ${GLYPH}`; const w = g.measureText(text).width + 42 * u, h = 30 * u, yy = y - (can && look.motion ? Math.abs(Math.sin(t * 2.4)) * 5 : 0);
          g.fillStyle = can ? ink.sun : '#f1ebdd'; g.beginPath(); g.roundRect(x - w / 2, yy - h, w, h, [4, 4, 4, 14 * u]); g.moveTo(x - 6, yy - 0.5); g.lineTo(x, yy + 7); g.lineTo(x + 6, yy - 0.5); g.fill();
          g.fillStyle = can ? '#22362a' : '#5a6656'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'ltr'; g.fillText(text, x + 9 * u, yy - h / 2 + 1);
          coin(g, x - w / 2 + 16 * u, yy - h / 2, 7.5 * u, can);
        });
      } else if (isMaker(id)) {
        const st = r.status[id], lacks = r.lacks[id];
        const what = st === 'idle' ? 'crew' : st === 'pile' ? 'pile' : st === 'full' && s.policy[makers[id].good] !== 'keep' && s.plants.dock.level ? null : st === 'full' ? 'full' : st === 'short' && lacks ? 'short' : null;
        if (!what || cam.z < 0.3) continue;
        pin(id, extrasOf(id, stageOf(id, p.level)).top + 0.5, (x, y) => this.sign(g, x, y, u, what, lacks ?? makers[id].good));
      }
    }
  }
  private sign(g: CanvasRenderingContext2D, x: number, y: number, u: number, what: 'crew' | 'pile' | 'full' | 'short', good: GoodId): void {
    const R = 17 * u; g.fillStyle = what === 'short' || what === 'full' ? ink.tile : '#f1ebdd'; g.beginPath(); g.arc(x, y, R, 0, 7); g.moveTo(x - 6, y + R - 2); g.lineTo(x, y + R + 7); g.lineTo(x + 6, y + R - 2); g.fill(); g.beginPath(); g.arc(x, y, R - 3, 0, 7); g.fillStyle = '#f7f2e4'; g.fill();
    if (what === 'crew') { g.fillStyle = '#22362a'; g.beginPath(); g.arc(x, y - 4 * u, 4 * u, 0, 7); g.fill(); g.beginPath(); g.ellipse(x, y + 8 * u, 7.4 * u, 6.6 * u, 0, Math.PI, 0); g.fill(); return; }
    let im = this.icons.get(good); if (!im) { im = new Image(); im.src = goodIcon(good); this.icons.set(good, im); im.onload = () => this.touch(); }
    if (im.complete && im.naturalWidth) { const k = 23 * u; g.drawImage(im, x - k / 2, y - k / 2 - 1, k, k); }
    if (what === 'short') { g.strokeStyle = ink.tile; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x - R * 0.6, y + R * 0.6); g.lineTo(x + R * 0.6, y - R * 0.6); g.stroke(); }
  }
  private drawFloaters(g: CanvasRenderingContext2D): void {
    const now = this.now(); this.floaters = this.floaters.filter((f) => now - f.t < 1.1);
    for (const f of this.floaters) { const u = (now - f.t) / 1.1, [x, y] = this.cam.toScreen(f.x, f.y), yy = y - (1 - (1 - u) ** 2) * 46; g.globalAlpha = Math.min(1, (1 - u) * 3); g.font = `700 19px ${GLYPH}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'ltr'; g.lineWidth = 4.5; g.lineJoin = 'round'; g.strokeStyle = '#22362a'; g.strokeText(f.text, x, yy); g.fillStyle = f.color; g.fillText(f.text, x, yy); g.globalAlpha = 1; }
  }
}

function coin(g: CanvasRenderingContext2D, x: number, y: number, r: number, dark: boolean): void { g.fillStyle = dark ? '#22362a' : ink.ochre; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = dark ? ink.sun : '#f1ebdd'; for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; g.beginPath(); g.ellipse(x + Math.sin(a) * r * 0.5, y - Math.cos(a) * r * 0.5, r * 0.15, r * 0.3, a, 0, 7); g.fill(); } }
/** Eight minutes from morning to morning. */
function daylight(t: number): { sky: string; tint: string; dark: number; lamps: number } {
  const u = (t / 480) % 1, key: [number, number[], number[], number][] = [[0, [233, 227, 208], [255, 255, 255], 0], [0.5, [233, 227, 208], [255, 255, 255], 0], [0.6, [238, 205, 170], [255, 226, 196], 0.12], [0.68, [120, 118, 140], [150, 140, 182], 0.85], [0.74, [44, 56, 78], [84, 102, 148], 1], [0.88, [44, 56, 78], [84, 102, 148], 1], [0.94, [190, 178, 178], [214, 196, 204], 0.3], [1, [233, 227, 208], [255, 255, 255], 0]];
  let i = 1; while (key[i]![0] < u) i++;
  const [a, b] = [key[i - 1]!, key[i]!], k = (u - a[0]) / (b[0] - a[0] || 1), mix = (p: number[], q: number[]) => `rgb(${p.map((v, j) => Math.round(v + (q[j]! - v) * k)).join(' ')})`, lamps = a[3] + (b[3] - a[3]) * k;
  return { sky: mix(a[1], b[1]), tint: mix(a[2], b[2]), dark: u < 0.5 ? 0 : 1, lamps };
}
export function drawPylon(g: Sheet): void { const p = penOf(g); p.shadow(-0.2, -0.2, 0.4, 0.4, 5); p.box(-0.26, -0.26, 0, 0.52, 0.52, 0.16, ink.concrete); p.lattice([0, 0, 0.16], [0, 0, 5.2], 0.2, ink.tile, 15, 2.2); p.line([[-0.5, 0.5, 5.3], [0.5, -0.5, 5.3]], ink.tile, 4); p.tube(0, 0, 5.24, 0.1, 0.14, ink.sun); }
export function drawBarge(g: Sheet): void { const p = penOf(g); p.face([[-0.5, -1.2, 0], [0.5, -1.2, 0], [0.5, 1.2, 0], [-0.5, 1.2, 0]], 'rgb(60 110 110 / .4)'); p.box(-0.42, -1.1, 0, 0.84, 2.2, 0.26, ink.forest, { top: ink.wood }); p.box(-0.3, -0.95, 0.26, 0.6, 0.5, 0.45, ink.cream); p.windows('l', -0.26, -0.45, 0.36, 0.52, 0.3, 2, 1); for (let i = 0; i < 3; i++) p.box(-0.28, -0.3 + i * 0.44, 0.26, 0.56, 0.36, 0.26, [ink.tile, ink.ochre, ink.tin][i]!); }
/** A finished park, small, on its own piece of land. */
function drawPark(g: CanvasRenderingContext2D, i: number): void {
  g.scale(0.36, 0.36); const p = new Pen(g); p.face([[-7, 7, 0], [7, 7, 0], [7, 7, -1.4], [-7, 7, -1.4]], '#a88a62'); p.face([[7, -7, 0], [7, 7, 0], [7, 7, -1.4], [7, -7, -1.4]], '#8a7252'); p.face([[-7, -7, 0], [7, -7, 0], [7, 7, 0], [-7, 7, 0]], '#bcc38e');
  const set: BuildingId[][] = [['foundry', 'warehouse', 'glassworks', 'sawmill'], ['kiln', 'machineshop', 'lab', 'electronics'], ['robotics', 'joinery', 'motorworks', 'assembly'], ['housing', 'foundry', 'cableworks', 'dock'], ['power', 'electronics', 'kiln', 'robotics']];
  ([[-6, -6], [1, -6], [-6, 1], [1, 1]] as Spot[]).forEach(([x, y], n) => { g.save(); g.translate(...iso(x, y)); drawBuilding(g, set[i % 5]![n]!, 5); g.restore(); });
}
