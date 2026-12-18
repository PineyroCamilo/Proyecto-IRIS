// In the shoes of whoever runs the place: walking, looking and using things.
import { buildingIds, isMaker, links, makers, type BuildingId, type GoodId } from '../core/data';
import { isOffered, levelCost } from '../core/economy';
import { planSpots, plansOf } from '../core/rounds';
import type { Report } from '../core/sim';
import type { State } from '../core/state';
import { shore } from '../art/scenery';
import { belts, center, dockBelt, hitLot, land, lots, pylon, type Spot, townPlots } from '../view/world';
import { mul, Painter } from './gl';
import type { Block } from './mold';
import { Stage } from './stage';
import { Cat } from './cat';
import { arrived, HOME, parOf, paved, Rig, route } from './rig';
import { onRope } from './place';
import type { Cue } from '../audio';
import { strikeGain, type Trip } from '../core/rounds';

export type Deed = { k: 'work' | 'sell' | 'build' | 'board' | 'tune'; id: BuildingId; off?: boolean; cost?: number; gain?: number } | { k: 'plan'; spot: number } | { k: 'drive'; place?: number } | { k: 'back' | 'exit' | 'parcel' | 'pet' } | { k: 'ride'; from: BuildingId; to: BuildingId };
export interface WalkLook { motion: boolean; battery: boolean; cycle: boolean; turn: number; invert: boolean }
export interface Hands {
  read(): { s: State; r: Report; look: WalkLook };
  act(d: Deed): void;
  board(id: BuildingId): void;
  words(d: Deed): string;
  name(id: BuildingId): string;
  level(n: number): string; price(n: number): string;
  goal(): BuildingId | 'rig' | 'cat' | null;
  cue(c: Cue): void;
  strike(n: number): void;
  engine(v: number | null): void;
  /** A driven order arrived. False if it could no longer be handed over. */
  trip(order: number, t: Trip): boolean;
  loaded(place: number): void;
  rode(): void;
  parcel(): void;
  pet(leads: boolean): void;
  learn(c: 'look' | 'walk'): void;
  step(): void;
  leave(): void;
  follow(): void;
  tool(n: number): void;
  meters(n: number): string;
  rtl: boolean;
}
const EYE = 0.455, RADIUS = 0.13, HOLD = 1.1, SPEED = 1.75, RUN = 3.3, STEP = 0.19;

export class Walk {
  static able = Painter.able;
  readonly stage: Stage;
  x = 17.6; y = 28.9; z = 0; yaw = -1.98; pitch = 0.03;
  /** Shared with the map, so that night falls at once in both. */
  clock = 0;
  cost = 0;
  target: BuildingId | null = null;
  deed: Deed | null = null;
  inset = { left: 0, right: 0, top: 0, bottom: 0 };
  private vx = 0; private vy = 0; private vz = 0;
  private air = false;
  private keys = new Set<string>();
  private stick: { id: number; x: number; y: number; dx: number; dy: number } | null = null;
  private drag: { id: number; x: number; y: number; moved: number; at: number } | null = null;
  private using = false; private used = 0; private held = 0;
  private swing = 1; private stride = 0; private foot = 0;
  private frame = 0; private last = 0; private lastPaint = 0; private time = 0; private slow = 0; private scale = 1; private fit = 0;
  private blocks: Block[] = []; private built = '';
  private facing: { yaw: number; pitch: number } | null = null;
  private $ = <T extends HTMLElement = HTMLElement>(q: string): T => this.hud.querySelector<T>(q)!;
  private w = 0; private h = 0;
  private locked = false; private relock = false;
  private coarse = matchMedia('(pointer: coarse)').matches;
  private told = '';
  /** What the person is using: it decides which key names the prompts show. */
  input: 'keys' | 'touch' | 'pad' = 'keys';
  private turned = 0; private walked = 0; private lastId: BuildingId | null = null; private lastAt = 0;
  private pad: { dx: number; dy: number } | null = null; private padWas: boolean[] = []; private padGas = 0;
  mode: 'feet' | 'rig' | 'ride' = 'feet';
  readonly rig = new Rig();
  readonly cat = new Cat();
  cargo: { id: number; place: number; good: GoodId; crates: number; t: number; par: number } | null = null;
  streak = 0;
  private beat = 0; private hitAt = -1; private pressed = 0; private struck = 0;
  private cam = 0; private lookX = 0; private lookY = 0; private idle = 0;
  private love = 0; private shake = 0; private fov = 1; private bumpAt = 0; private rz = 0;
  private line: { from: BuildingId; to: BuildingId; u: number; t: number; yaw: number } | null = null;
  private loose: { x: number; y: number; z: number; vx: number; vy: number; vz: number; good: GoodId; k: number; spin: number; t: number }[] = [];
  private wind = 45; private drift: { x: number; y: number; to: Spot; gone: boolean } | null = null;
  parcel: { x: number; y: number; z: number } | null = null;

  constructor(private canvas: HTMLCanvasElement, private hud: HTMLElement, private api: Hands) {
    const css = getComputedStyle(hud); this.stage = new Stage(canvas, { name: api.name, level: api.level, price: api.price, rtl: api.rtl, font: css.getPropertyValue('--text') || 'sans-serif', display: css.getPropertyValue('--display') || 'serif' }, (devicePixelRatio || 1) < 2.5);
    this.wire(); new ResizeObserver(() => this.resize()).observe(canvas); this.resize();
  }

  // ---- Life of the view -----------------------------------------------------
  start(): void { if (this.frame) return; this.last = performance.now(); this.frame = requestAnimationFrame(this.loop); }
  stop(): void { cancelAnimationFrame(this.frame); this.frame = 0; this.api.engine(null); this.release(); }
  release(): void { this.keys.clear(); this.stick = null; this.drag = null; this.using = false; if (document.pointerLockElement === this.canvas) document.exitPointerLock(); }
  /** Lets go of the mouse to use the sheet, and takes it back afterwards. */
  pause(): void { this.relock = this.locked; this.keys.clear(); this.using = false; if (this.locked) document.exitPointerLock(); }
  resume(): void { if (this.relock && !this.coarse) this.grab(); this.relock = false; }
  private grab(): void { try { const p = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.(() => {}); } catch { /* not allowed here: dragging works too */ } }
  resize(): void {
    this.w = this.canvas.clientWidth; this.h = this.canvas.clientHeight; if (!this.w) return; const { battery } = this.api.read().look, k = Math.min(devicePixelRatio || 1, battery ? 1 : this.coarse ? 1.7 : 2) * this.scale;
    this.canvas.width = Math.max(1, Math.round(this.w * k)); this.canvas.height = Math.max(1, Math.round(this.h * k));
  }

  /** In front of a building, looking at it. */
  place(id: BuildingId): void { if (this.mode === 'rig') this.api.engine(null); this.mode = 'feet'; this.line = null; const l = lots[id]; this.x = l.x + 1.3; this.y = l.y + 6.48; if (id === 'dock') { this.x = l.x + 2.5; this.y = l.y + 6.9; } this.z = 0; this.vx = this.vy = this.vz = 0; const c = center(id); this.yaw = Math.atan2(c[1] - this.y, c[0] - this.x); this.pitch = 0.1; this.facing = null; }
  /** Still close to, and roughly in front of, a lot: keeps the aim from flickering at its edge. */
  private ahead(id: BuildingId): boolean { const [cx, cy] = center(id), dx = cx - this.x, dy = cy - this.y, a = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - this.yaw), Math.cos(Math.atan2(dy, dx) - this.yaw))); return Math.hypot(dx, dy) < 5.2 && a < 0.8; }
  home(): void { this.place('sawmill'); this.x = 14.4; this.y = 30; this.yaw = Math.atan2(25.2 - this.y, 11.4 - this.x); this.pitch = 0.05; }
  face(id: BuildingId): void { const c = center(id), d = Math.hypot(c[0] - this.x, c[1] - this.y); this.facing = { yaw: Math.atan2(c[1] - this.y, c[0] - this.x), pitch: d < 4 ? 0.12 : 0.04 }; }

  /** Paper in the air: something worth celebrating. */
  cheer(): void { const c = Math.cos(this.heading), q = Math.sin(this.heading); this.stage.party(this.x + c * 2.2, this.y + q * 2.2, this.z + 0.9, 8); }
  /** A new park starts with the truck in its place and nothing pending. */
  settle(): void { if (this.mode === 'rig') this.api.engine(null); this.mode = 'feet'; this.line = null; this.cargo = null; this.parcel = null; this.drift = null; this.wind = 45; this.streak = 0; this.rig.park(HOME.x, HOME.y, HOME.yaw); }
  float(id: BuildingId, text: string, _good?: GoodId, kind?: string): void {
    const c = center(id), same = this.target === id, p = same ? [this.w / 2 + (Math.random() - 0.5) * 70, this.h * 0.46] : this.project(c[0], c[1], Math.min(2, this.stage.topOf(id) * 0.8)); if (!p) return;
    const e = document.createElement('span'); e.className = kind === 'hit' ? 'ie-float ie-hit' : 'ie-float'; e.textContent = text; e.style.translate = `${p[0]}px ${p[1]}px`; this.$('[data-floats]').append(e); setTimeout(() => e.remove(), 1000);
  }
  pop(id: BuildingId, kind: 'build' | 'grow' | 'tap'): void {
    const l = lots[id]; if (kind !== 'tap') { this.stage.grow(id); for (const [a, b] of [[0.3, 0.3], [4.7, 0.3], [0.3, 4.7], [4.7, 4.7], [2.5, 5]]) this.stage.burst(l.x + a!, l.y + b!, 0.1, [0.9, 0.86, 0.74], 16); }
    else { this.swing = 0; const a = this.yaw; this.stage.burst(this.x + Math.cos(a) * 0.9, this.y + Math.sin(a) * 0.9, 0.34, isMaker(id) && makers[id].good === 'planks' ? [0.93, 0.8, 0.56] : [0.88, 0.84, 0.74], 7, 0.6); }
  }
  trip(): void { this.stage.trip(); }

  private loop = (ms: number): void => {
    this.frame = requestAnimationFrame(this.loop); const { look } = this.api.read(); if (look.battery && ms - this.lastPaint < 31) return;
    const real = ms - this.last, dt = Math.min(0.05, real / 1000); this.last = ms; this.lastPaint = ms; if (!this.w) return;
    this.time += dt; if (look.motion) this.clock += dt;
    const t0 = performance.now(); this.gamepad(dt); if (this.mode === 'feet') this.move(dt); else { this.world(); if (this.mode === 'rig') this.drive(dt); else this.glide(dt); } this.around(dt); this.aim(dt); this.draw(dt); this.cost += (performance.now() - t0 - this.cost) * 0.05;
    // A device that can't keep up gets fewer pixels, not fewer frames.
    this.slow += ((real > (look.battery ? 45 : 24) ? 1 : real < (look.battery ? 36 : 18) ? -0.25 : 0) - this.slow) * 0.03; this.fit += dt;
    if (this.fit > 2.5 && this.slow > 0.45 && this.scale > 0.45) { this.scale = Math.max(0.45, this.scale * 0.82); this.fit = 0; this.slow = 0; this.resize(); }
  };
  private draw(dt: number): void {
    const { s, r, look } = this.api.read(), bob = look.motion && !this.air ? Math.sin(this.stride * 2) * 0.009 * Math.min(1, Math.hypot(this.vx, this.vy)) : 0;
    const id = this.target, good: GoodId | null = id && s.plants[id].level && isMaker(id) && this.deed?.k === 'work' ? makers[id].good : null; this.swing = Math.min(1, this.swing + dt * 5);
    const shadows = look.battery ? 0 : this.coarse || this.scale < 0.8 ? 1024 : 2048;
    const v = this.mode === 'rig' ? Math.abs(this.rig.speed) : 0, kick = look.motion ? (this.mode === 'rig' ? 1 + v * 0.028 : this.mode === 'ride' ? 1.06 : Math.hypot(this.vx, this.vy) > 2 ? 1.07 : 1) : 1; this.fov += (kick - this.fov) * Math.min(1, dt * 5); this.shake = Math.max(0, this.shake - dt * 2.6);
    const q = look.motion ? this.shake * this.shake * 0.05 : 0, jx = Math.sin(this.time * 71) * q, jy = Math.cos(this.time * 83) * q, eye = this.mode === 'rig' ? this.chase() : { x: this.x, y: this.y, z: this.z + EYE + bob, yaw: this.yaw, pitch: this.pitch }; eye.yaw += jx; eye.pitch += jy;
    const { rig, cat, cargo } = this, way = this.mode === 'rig' ? this.path : null, t = this.line;
    const toys = { rig: { x: rig.x, y: rig.y, z: this.rz, yaw: rig.yaw, steer: rig.steer, spin: rig.spin, lean: 0, good: cargo?.good ?? null, crates: cargo?.crates ?? 0, slide: this.mode === 'rig' ? rig.slide : 0 }, way, dest: cargo ? cargo.place % 24 : null, cat: { x: cat.x, y: cat.y, z: this.floor(cat.x, cat.y), yaw: cat.yaw, step: cat.step, still: cat.still, love: this.love }, balloon: this.drift ? { x: this.drift.x, y: this.drift.y, z: 8.2 } : null, parcel: this.parcel, car: t ? { x: this.x, y: this.y, z: this.z + 0.95, yaw: t.yaw } : null, loose: this.loose };
    this.stage.render({ s, r, fov: this.fov, toys, eye, t: look.motion ? this.time : 0, dt, clock: this.clock, cycle: look.cycle && !look.battery, motion: look.motion, shadows, target: this.mode === 'feet' ? id : null, hold: this.mode === 'feet' ? good : null, swing: this.swing }, this.canvas.width, this.canvas.height);
  }

  // ---- The truck, the cableway and what flies over ---------------------------------
  private world(): void { const { s } = this.api.read(); if (this.stage.sync(s) || this.built !== this.keyOf(s)) { this.built = this.keyOf(s); this.blocks = this.stage.blocks(s); } }
  /** Behind and above, a little late in the corners. */
  private chase(): { x: number; y: number; z: number; yaw: number; pitch: number } {
    const { rig } = this, yaw = this.cam + this.lookX; let d = 2.9; const c = Math.cos(yaw), q = Math.sin(yaw); for (let k = 0.6; k < d; k += 0.2) { const x = rig.x - c * k, y = rig.y - q * k; if (this.blocks.some((b) => b.z > 1.25 && x > b.x0 - 0.1 && x < b.x1 + 0.1 && y > b.y0 - 0.1 && y < b.y1 + 0.1)) { d = Math.max(0.9, k - 0.2); break; } }
    const up = 1.32 + (2.9 - d) * 0.25; return { x: rig.x - c * d, y: rig.y - q * d, z: this.rz + up, yaw, pitch: Math.max(-1.1, Math.min(0.5, Math.atan2(0.62 - up, d + 0.8) + this.lookY)) };
  }
  /** The way to the order on board. */
  get path(): Spot[] | null { return this.cargo ? route(this.rig.x, this.rig.y, this.cargo.place) : null; }
  private load(): void {
    const { s } = this.api.read(), { rig } = this; if (this.cargo || rig.x < 13 || rig.x > 27 || rig.y < 26.5) return; const o = s.orders.find((q) => s.stock[q.good] >= q.qty); if (!o) return;
    this.cargo = { id: o.id, place: o.place, good: o.good, crates: 5, t: 0, par: parOf(rig.x, rig.y, o.place) }; this.api.loaded(o.place);
  }
  private board(): void { this.told2(); this.mode = 'rig'; this.streak = 0; this.cam = this.rig.yaw; this.lookX = this.lookY = 0; this.load(); this.api.cue('build'); }
  private exit(): void { const { rig } = this, c = Math.cos(rig.yaw), q = Math.sin(rig.yaw), { s } = this.api.read(); this.mode = 'feet'; this.api.engine(null); rig.vx = rig.vy = 0; this.vx = this.vy = this.vz = 0; this.z = 0; this.yaw = rig.yaw; this.pitch = 0.02; this.stage.trucks.length = 0; const side = [[q * 0.75, -c * 0.75], [-q * 0.75, c * 0.75], [-c * 1.4, -q * 1.4]].map(([a, b]) => [a!, b!, ...this.free(rig.x + a!, rig.y + b!, s)]).sort((m, n) => Math.hypot(m[2]! - rig.x - m[0]!, m[3]! - rig.y - m[1]!) - Math.hypot(n[2]! - rig.x - n[0]!, n[3]! - rig.y - n[1]!))[0]!; this.x = side[2]!; this.y = side[3]!; }
  private drive(dt: number): void {
    const { s } = this.api.read(), { rig, keys: k } = this, on = (...a: string[]) => a.some((c) => k.has(c)), st = this.stick ?? this.pad;
    const gas = st ? -st.dy * 1.15 : (on('KeyW', 'ArrowUp') ? 1 : 0) - (on('KeyS', 'ArrowDown') ? 1 : 0), turn = st ? st.dx * 1.1 : (on('KeyD', 'ArrowRight') ? 1 : 0) - (on('KeyA', 'ArrowLeft') ? 1 : 0);
    const bump = rig.step(dt, { gas: this.padGas ? this.padGas : st && Math.abs(st.dy) < 0.2 ? Math.hypot(st.dx, st.dy) * 0.6 : gas, turn, brake: on('Space') }, this.blocks, this.stage.trucks); this.rz += (this.floor(rig.x, rig.y, 0.2) - this.rz) * Math.min(1, dt * 12);
    if (bump > 1.1) { this.shake = Math.min(1, bump * 0.3); this.stage.burst(rig.x + Math.cos(rig.yaw) * 0.8, rig.y + Math.sin(rig.yaw) * 0.8, 0.3, [0.85, 0.8, 0.7], 12); if (this.time - this.bumpAt > 0.5) { this.api.cue('crash'); if (bump > 2 && this.cargo && this.cargo.crates > 1) { this.cargo.crates--; this.toss(rig.x, rig.y, 0.6, this.cargo.good, 0.33, 1.6); } } this.bumpAt = this.time; }
    this.api.engine(Math.abs(rig.speed)); this.cam += Math.atan2(Math.sin(rig.yaw - this.cam), Math.cos(rig.yaw - this.cam)) * Math.min(1, dt * (rig.speed < -0.3 ? 0 : 3.4)); this.idle += dt; if (this.idle > 1.2) { const e = Math.exp(-dt * 3); this.lookX *= e; this.lookY *= e; }
    this.x = rig.x; this.y = rig.y; const c = this.cargo;
    if (c && !s.orders.some((o) => o.id === c.id)) this.cargo = null;
    else if (c) { c.t += dt; if (arrived(rig.x, rig.y, c.place) && Math.abs(rig.speed) < 2.4) { const fresh = !s.raised.includes(c.place) && s.raised.length < 24, n = s.raised.length; if (this.api.trip(c.id, { seconds: c.t, par: c.par, crates: c.crates })) { const p = townPlots[c.place % 24]!; this.stage.raise(fresh ? n : c.place % 24); this.stage.party(p[0] + 1.5, p[1] + 1.6, 1.6, 10); for (let i = 0; i < c.crates; i++) this.toss(rig.x, rig.y, 0.55, c.good, 0.33, 1.2); this.shake = 0.5; } this.cargo = null; } }
    else if (Math.abs(rig.speed) < 1.5) this.load();
  }
  private toss(x: number, y: number, z: number, good: GoodId, k: number, up: number): void { const a = Math.random() * 6.28, v = 0.5 + Math.random() * 0.8; this.loose.push({ x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: up + Math.random() * 0.6, good, k, spin: a, t: 0 }); if (this.loose.length > 24) this.loose.shift(); }
  private glide(dt: number): void {
    this.turnTo(dt); const t = this.line!, [ax, ay] = pylon(t.from), [bx, by] = pylon(t.to), far = Math.hypot(bx - ax, by - ay); t.t += dt; t.u = Math.min(1, t.u + (dt * Math.min(2.7, 0.4 + t.t * 1.6, 0.5 + (1 - t.u) * far * 1.3)) / far); const p = onRope(t.from, t.to, 0.02 + t.u * 0.96);
    this.x = p[0]; this.y = p[1]; this.z = Math.min(p[2] - 0.95, this.z + dt * (3 + t.t * 9)); const off = this.keys.has('Space') && t.t > 0.9;
    if (t.u >= 1 || off) { this.mode = 'feet'; this.line = null; this.vx = this.vy = this.vz = 0; this.air = true; if (!off) { const s = this.api.read().s; [this.x, this.y] = this.free(bx - 0.35, by - 0.35, s); this.z = 0; this.air = false; this.api.rode(); } }
  }
  /** The cat, the balloon, the loose goods: they live whatever the person does. */
  private around(dt: number): void {
    const { s, look } = this.api.read(); this.love = Math.max(0, this.love - dt); if (look.motion) this.cat.move(dt, this.x, this.y);
    for (const l of this.loose) { l.t += dt; l.vz -= 5.4 * dt; l.x += l.vx * dt; l.y += l.vy * dt; l.z += l.vz * dt; if (l.z < 0) { l.z = 0; l.vz *= -0.4; l.vx *= 0.6; l.vy *= 0.6; if (Math.abs(l.vz) < 0.2) l.vz = 0; } else if (l.vz || l.z > 0.01) l.spin += dt * 5; } this.loose = this.loose.filter((l) => l.t < 5);
    if (s.plants.dock.level && !this.parcel && !this.drift) { this.wind -= dt; if (this.wind <= 0) { const spots: Spot[] = [[15, 11.8], [22, 11.8], [15, 18.6], [22, 18.6], [8.4, 14.6], [29.4, 14.6], [8.4, 21.6], [29.4, 21.6], [6, 30.2], [30, 30.2], [45.6, 19], [53.1, 10]], far = spots.filter(([x, y]) => Math.hypot(x - this.x, y - this.y) > 7), to = far[Math.floor(Math.random() * far.length)] ?? spots[0]!; this.drift = { x: to[0] - 34, y: to[1], to, gone: false }; } }
    const b = this.drift; if (b) { b.x += dt * 2.1; b.y = b.to[1] + Math.sin(b.x * 0.2) * 0.4; if (!b.gone && b.x >= b.to[0]) { b.gone = true; this.parcel = { x: b.to[0], y: b.to[1], z: 7.6 }; } if (b.x > b.to[0] + 48) { this.drift = null; this.wind = 110; } }
    if (this.parcel && this.parcel.z > 0) { const fall = 0.75 * dt; this.parcel.z = Math.max(this.floor(this.parcel.x, this.parcel.y, 0), this.parcel.z - fall); }
  }
  /** Where the needle is, from -1 to 1, and how wide the good part is. */
  private get needle(): { n: number; w: number } { return { n: Math.sin(this.beat), w: Math.max(0.28, 0.42 - this.streak * 0.005) }; }
  private hit(): void {
    const d = this.deed; if (d?.k !== 'work') return; const { n, w } = this.needle, turn = Math.round(this.beat / Math.PI), now = performance.now(); this.pressed = now; this.used = now;
    if (Math.abs(n) <= w && turn !== this.hitAt) { this.hitAt = turn; this.streak++; this.struck = now; this.api.strike(this.streak); this.api.act({ ...d, gain: strikeGain(this.streak) }); this.shake = Math.max(this.shake, 0.28 + Math.min(0.2, this.streak * 0.01)); const good = makers[d.id as keyof typeof makers]?.good; if (good) { const c = Math.cos(this.yaw), q = Math.sin(this.yaw); for (let i = 0; i < 1 + Math.min(3, Math.floor(this.streak / 6)); i++) this.toss(this.x + c * 1.1, this.y + q * 1.1, 0.4, good, 0.16, 1.7); } if (this.streak % 10 === 0) this.stage.party(this.x + Math.cos(this.yaw) * 1.6, this.y + Math.sin(this.yaw) * 1.6, 0.7, 4); }
    else { if (turn !== this.hitAt) this.streak = 0; this.api.act(d); }
  }

  // ---- Body ------------------------------------------------------------------
  private move(dt: number): void {
    const { s } = this.api.read(); this.world();
    const k = this.keys, on = (...a: string[]) => a.some((c) => k.has(c)); if (on('ArrowLeft')) { this.yaw -= dt * 1.9; this.turned += dt * 1.9; this.facing = null; } if (on('ArrowRight')) { this.yaw += dt * 1.9; this.turned += dt * 1.9; this.facing = null; }
    this.turnTo(dt);
    let f = (on('KeyW', 'ArrowUp') ? 1 : 0) - (on('KeyS', 'ArrowDown') ? 1 : 0), a = (on('KeyD') ? 1 : 0) - (on('KeyA') ? 1 : 0), fast = on('ShiftLeft', 'ShiftRight');
    const st = this.stick ?? this.pad; if (st) { f = -st.dy; a = st.dx; fast = Math.hypot(f, a) > 0.93; } const l = Math.hypot(f, a); if (l > 1) { f /= l; a /= l; }
    const v = fast ? RUN : SPEED, c = Math.cos(this.yaw), q = Math.sin(this.yaw), tx = (c * f - q * a) * v, ty = (q * f + c * a) * v, e = Math.min(1, dt * (this.air ? 3 : 12)); this.vx += (tx - this.vx) * e; this.vy += (ty - this.vy) * e;
    let nx = this.x + this.vx * dt, ny = this.y + this.vy * dt;
    const ride = !this.air ? this.belt(this.x, this.y) : null; if (ride && this.z > 0.1) { nx += ride[0] * 1.15 * dt; ny += ride[1] * 1.15 * dt; }
    [nx, ny] = this.free(nx, ny, s); this.walked += Math.hypot(nx - this.x, ny - this.y); this.x = nx; this.y = ny;
    const floor = this.floor(nx, ny); if (on('Space') && !this.air) { this.vz = 1.62; this.air = true; } if (this.air || this.z > floor + 0.01) { this.vz -= 5.4 * dt; this.z += this.vz * dt; this.air = true; if (this.z <= floor) { this.z = floor; this.vz = 0; this.air = false; } } else this.z += (floor - this.z) * Math.min(1, dt * 16);
    const walked = Math.hypot(this.vx, this.vy); if (!this.air && walked > 0.3) { this.stride += walked * dt * 4.4; const n = Math.floor((this.stride * 2) / Math.PI / 2); if (n !== this.foot) { this.foot = n; this.api.step(); } }
  }
  private turnTo(dt: number): void { if (!this.facing) return; const turn = Math.atan2(Math.sin(this.facing.yaw - this.yaw), Math.cos(this.facing.yaw - this.yaw)); this.yaw += turn * Math.min(1, dt * 7); this.pitch += (this.facing.pitch - this.pitch) * Math.min(1, dt * 7); if (Math.abs(turn) < 0.01) this.facing = null; }
  private keyOf(s: State): string { return `${buildingIds.map((id) => (s.plants[id].level ? 1 : isOffered(s, id) ? 2 : 0)).join('')}${s.town}`; }
  private belt(x: number, y: number): [number, number] | null {
    const { s, r } = this.api.read(); for (const b of this.stage.bars) if (b.v ? Math.abs(x - b.c) < 0.32 && y > b.a && y < b.b : Math.abs(y - b.c) < 0.32 && x > b.a && x < b.b) {
      const ways = [...(Object.keys(belts) as (keyof typeof belts)[]).filter((m) => s.plants[m].belt && (r.pace[m] ?? 0) > 0.02).map((m) => belts[m]), ...(r.income > 0 ? [dockBelt] : [])]; let best = 0.4, dir: [number, number] | null = null;
      for (const way of ways) for (let i = 1; i < way.length; i++) { const p = way[i - 1]!, o = way[i]!, len = Math.hypot(o[0] - p[0], o[1] - p[1]), ux = (o[0] - p[0]) / len, uy = (o[1] - p[1]) / len, t = Math.max(0, Math.min(len, (x - p[0]) * ux + (y - p[1]) * uy)), d = Math.hypot(p[0] + ux * t - x, p[1] + uy * t - y); if (d < best) { best = d; dir = [ux, uy]; } } return dir ?? [0, 0]; }
    return null;
  }
  private floor(x: number, y: number, reach = STEP): number { let z = 0; for (const b of this.stage.bars) if (b.v ? Math.abs(x - b.c) < 0.36 && y > b.a && y < b.b : Math.abs(y - b.c) < 0.36 && x > b.a && x < b.b) z = 0.17; if (reach === STEP) for (const b of this.blocks) if (b.z <= this.z + STEP && b.z > z && x > b.x0 - 0.05 && x < b.x1 + 0.05 && y > b.y0 - 0.05 && y < b.y1 + 0.05) z = b.z; return z; }
  private free(x: number, y: number, s: State): [number, number] {
    for (let pass = 0; pass < 2; pass++) for (const b of this.blocks) {
      if (x < b.x0 - RADIUS || x > b.x1 + RADIUS || y < b.y0 - RADIUS || y > b.y1 + RADIUS || b.z <= this.z + STEP) continue;
      const px = Math.max(b.x0, Math.min(b.x1, x)), py = Math.max(b.y0, Math.min(b.y1, y)), dx = x - px, dy = y - py, d = Math.hypot(dx, dy);
      if (d > RADIUS) continue; if (d > 1e-5) { x = px + (dx / d) * RADIUS; y = py + (dy / d) * RADIUS; } else { const o = [x - b.x0, b.x1 - x, y - b.y0, b.y1 - y], m = Math.min(...o), i = o.indexOf(m); if (i === 0) x = b.x0 - RADIUS; else if (i === 1) x = b.x1 + RADIUS; else if (i === 2) y = b.y0 - RADIUS; else y = b.y1 + RADIUS; }
    }
    for (const t of s.plants.dock.level && this.mode === 'feet' ? [...this.stage.trucks, this.rig] : this.stage.trucks) { const c = Math.cos(t.yaw), q = Math.sin(t.yaw), dx = x - t.x, dy = y - t.y, u = dx * c + dy * q, v = dy * c - dx * q; if (Math.abs(u) < 1.12 && Math.abs(v) < 0.46) { const w = (v < 0 ? -1 : 1) * 0.46; x = t.x + u * c - w * q; y = t.y + u * q + w * c; } }
    const a = shore(0, y) - 0.5, b = shore(1, y) + 0.5, over = Math.abs(this.y - land.road) < 1.36 || (s.tech.includes('rail') && Math.abs(this.y - land.rail) < 0.72);
    if (x > a && x < b) { if (over) { const rail = Math.abs(this.y - land.rail) < 0.72, c = rail ? land.rail : land.road, w = rail ? 0.7 : 1.34; y = Math.max(c - w, Math.min(c + w, y)); } else x = this.x <= (a + b) / 2 ? a : b; }
    return [Math.max(land.x0 + 0.65, Math.min(land.x1 - 0.65, x)), Math.max(land.y0 + 0.65, Math.min(land.y1 - 0.65, y))];
  }

  // ---- What is at hand ---------------------------------------------------------
  private seek(s: State): { id: BuildingId | null; deed: Deed | null } {
    const b = this.parcel; if (b && b.z < 0.4 && Math.hypot(b.x - this.x, b.y - this.y) < 1.05) return { id: null, deed: { k: 'parcel' } };
    for (const i of plansOf(s)) if (!s.plans.includes(i)) { const [x, y] = planSpots[i]!; if (Math.hypot(x - this.x, y - this.y) < 1) return { id: null, deed: { k: 'plan', spot: i } }; }
    const sees = (x: number, y: number, r: number) => { const d = Math.hypot(x - this.x, y - this.y); return d < r && ((x - this.x) * Math.cos(this.yaw) + (y - this.y) * Math.sin(this.yaw) > d * 0.5 || d < 0.35); };
    if (this.love <= 0 && sees(this.cat.x, this.cat.y, 0.85)) return { id: null, deed: { k: 'pet' } };
    if (s.plants.dock.level && sees(this.rig.x, this.rig.y, 1.75)) { const o = this.cargo ?? (this.rig.x > 13 && this.rig.x < 27 && this.rig.y > 26.5 ? s.orders.find((q) => s.stock[q.good] >= q.qty) : undefined); return { id: null, deed: o ? { k: 'drive', place: o.place } : { k: 'drive' } }; }
    let ride: { from: BuildingId; to: BuildingId; a: number } | null = null; for (const l of links) if (s.links.includes(l.id)) for (const [from, to] of [[l.from, l.to], [l.to, l.from]] as [BuildingId, BuildingId][]) { const [x, y] = pylon(from), [p, o] = pylon(to); if (Math.hypot(x - this.x, y - this.y) > 1.05) continue; const a = ((p - x) * Math.cos(this.yaw) + (o - y) * Math.sin(this.yaw)) / Math.hypot(p - x, o - y); if (!ride || a > ride.a) ride = { from, to, a }; }
    if (ride) return { id: null, deed: { k: 'ride', from: ride.from, to: ride.to } };
    const c = Math.cos(this.yaw), q = Math.sin(this.yaw); let id: BuildingId | null = null;
    const there = (at: BuildingId | null) => at !== null && (s.plants[at].level > 0 || isOffered(s, at)), inside = (at: BuildingId, x: number, y: number) => { const l = lots[at]; return x > l.x && x < l.x + 5 && y > l.y && y < l.y + 5; };
    // What is straight ahead first; then, whatever lot is right beside.
    for (const strict of [true, false]) for (let d = 0; d <= 3 && !id; d += 0.12) { const x = this.x + c * d, y = this.y + q * d, at = hitLot(x, y); if (there(at) && (!strict || inside(at!, x, y))) id = at; }
    // A little help to the aim: a lot just off the centre of the view also counts.
    for (const o of [0.22, -0.22, 0.45, -0.45]) for (let d = 0.3; d <= 2.6 && !id; d += 0.15) { const x = this.x + Math.cos(this.yaw + o) * d, y = this.y + Math.sin(this.yaw + o) * d, at = hitLot(x, y); if (there(at) && inside(at!, x, y)) id = at; }
    // And it doesn't flicker: what was aimed at stays a moment.
    const now = performance.now(); if (id) { this.lastId = id; this.lastAt = now; } else if (this.lastId && now - this.lastAt < 350 && there(this.lastId) && this.ahead(this.lastId)) id = this.lastId;
    if (!id) return { id: null, deed: null }; const lv = s.plants[id].level;
    if (!lv) { const cost = levelCost(s, id, 0); return { id, deed: { k: 'build', id, cost, off: s.money < cost } }; }
    if (s.call === id) return { id, deed: { k: 'tune', id } }; if (isMaker(id)) return { id, deed: { k: 'work', id } }; return { id, deed: { k: id === 'dock' ? 'sell' : 'board', id } };
  }
  private aim(dt: number): void {
    const { s } = this.api.read(), was = this.deed, { id, deed } = this.mode === 'feet' ? this.seek(s) : { id: null, deed: (this.mode === 'rig' && !this.cargo ? { k: 'back' } : null) as Deed | null }; this.target = id; this.deed = deed;
    if (!deed || was?.k !== deed.k) this.held = 0;
    if (this.using && deed) { const now = performance.now(); if (deed.k === 'tune') { this.held += dt; if (this.held >= HOLD) { this.held = 0; this.using = false; this.api.act(deed); } } else if (deed.k === 'work' && now - this.pressed > 420 && now - this.used > 235) { this.used = now; this.streak = 0; this.api.act(deed); } } else this.held = 0;
    const work = deed?.k === 'work', half = Math.max(0.44, 0.7 - this.streak * 0.0075); this.beat += (dt * Math.PI) / half; if (!work || performance.now() - this.pressed > 4000) this.streak = 0;
    const dial = this.$('[data-beat]'), ago = performance.now() - this.struck; if (dial.hidden !== !work) dial.hidden = !work; if (work) { const q = this.needle; dial.style.setProperty('--n', `${(q.n * 62).toFixed(1)}deg`); dial.style.setProperty('--w', String(Math.round(q.w * 124))); dial.toggleAttribute('data-hit', ago < 170); const c = dial.querySelector('b')!, n = this.streak > 1 ? `×${this.streak}` : ''; if (c.textContent !== n) c.textContent = n; }
    this.meter();
    const text = deed ? this.api.words(deed) : '', act = this.$('[data-act]'), sign = `${this.mode}|${text}|${id}|${deed && 'off' in deed ? deed.off : ''}`;
    if (sign !== this.told) { this.told = sign; act.hidden = !deed; act.querySelector('span')!.textContent = text; act.setAttribute('aria-disabled', String(!!(deed && 'off' in deed && deed.off))); const two = this.$('[data-board]'); two.hidden = this.mode === 'ride' || (this.mode === 'feet' && (!id || deed?.k === 'board')); two.querySelector('span')!.textContent = this.mode === 'rig' ? this.api.words({ k: 'exit' }) : this.api.words({ k: 'board', id: 'dock' }); this.hud.dataset.body = this.mode; const n = this.$('[data-near]'); n.textContent = id ? this.api.name(id) : ''; n.hidden = !id; this.$('.ie-dot').toggleAttribute('data-on', !!deed); }
    act.style.setProperty('--h', String(Math.min(1, this.held / HOLD))); this.mark();
    if (this.turned > 0.9) { this.turned = 0; this.api.learn('look'); } if (this.walked > 1.5 && Math.hypot(center('sawmill')[0] - this.x, center('sawmill')[1] - this.y) < 4.3) { this.walked = 0; this.api.learn('walk'); }
    const kb = this.input === 'pad' ? ['A', 'B'] : ['E', 'Q'], k1 = act.querySelector('kbd')!, k2 = this.$('[data-board] kbd'); if (k1.textContent !== kb[0]) { k1.textContent = kb[0]!; k2.textContent = kb[1]!; } this.$('[data-ghost]').hidden = !this.coarse || !!this.stick || this.mode === 'ride';
  }
  /** Shows the way to what the guide suggests, even behind the back. */
  private mark(): void {
    const { s } = this.api.read(), call = s.call, ask = this.api.goal(), goal = ask ?? call, { rig, cargo, parcel } = this, two = this.$('[data-mark2]');
    if (parcel && this.mode !== 'ride' && this.deed?.k !== 'parcel') this.point(two, parcel.x, parcel.y, parcel.z + 0.7, false); else two.hidden = true;
    const el = this.$('[data-mark]'); if (cargo && this.mode === 'rig') { const p = townPlots[cargo.place % 24]!; if (Math.hypot(p[0] + 1.5 - rig.x, p[1] + 1.6 - rig.y) < 16) this.point(el, p[0] + 1.5, p[1] + 1.6, 2.4, false); else el.hidden = true; return; }
    if (!goal || goal === this.target || this.mode !== 'feet' || (goal === 'rig' && this.deed?.k === 'drive')) { el.hidden = true; return; }
    if (goal === 'rig') this.point(el, rig.x, rig.y, 1.2, false); else if (goal === 'cat') { if (this.deed?.k === 'pet') el.hidden = true; else this.point(el, this.cat.x, this.cat.y, 0.7, false); } else { const [x, y] = center(goal); this.point(el, x, y, Math.min(2.6, this.stage.topOf(goal) + 0.5), goal === call && ask === null); }
  }
  private meter(): void {
    const el = this.$('[data-trip]'), c = this.mode === 'rig' ? this.cargo : null; if (el.hidden !== !c) el.hidden = !c; if (!c) return; const left = Math.ceil(c.par - c.t), text = left >= 0 ? `${left}` : `+${-left}`, b = el.querySelector('b')!; if (b.textContent !== text) b.textContent = text; el.toggleAttribute('data-late', left < 0); el.style.setProperty('--t', String(Math.max(0, 1 - c.t / c.par))); [...el.querySelectorAll('i')].forEach((q, i) => q.toggleAttribute('data-on', i < c.crates));
  }
  private point(el: HTMLElement, cx: number, cy: number, cz: number, calls: boolean): void {
    const d = Math.hypot(cx - this.x, cy - this.y), p = this.project(cx, cy, cz), L = this.inset.left + 46, R = this.w - this.inset.right - 46, T = this.inset.top + 118, B = this.h - this.inset.bottom - 190; el.hidden = false;
    const turn = Math.atan2(Math.sin(Math.atan2(cy - this.y, cx - this.x) - this.heading), Math.cos(Math.atan2(cy - this.y, cx - this.x) - this.heading)); let x = p?.[0] ?? (turn > 0 ? R : L), y = p?.[1] ?? (T + B) / 2; const out = !p || x < L || x > R; x = Math.max(L, Math.min(R, x)); y = Math.max(T, Math.min(Math.max(T, B), y));
    el.style.translate = `${Math.round(x)}px ${Math.round(y)}px`; el.style.setProperty('--a', out ? (turn > 0 ? '-90deg' : '90deg') : '0deg'); el.toggleAttribute('data-call', calls); const b = el.querySelector('b')!, text = this.api.meters(Math.max(1, Math.round(d * 3.6))); if (b.textContent !== text) b.textContent = text;
  }
  private project(x: number, y: number, z: number): [number, number] | null { const m = mul(this.stage.proj, this.stage.view), w = m[3]! * x + m[7]! * z + m[11]! * y + m[15]!; if (w < 0.1) return null; return [(((m[0]! * x + m[4]! * z + m[8]! * y + m[12]!) / w) * 0.5 + 0.5) * this.w, (0.5 - ((m[1]! * x + m[5]! * z + m[9]! * y + m[13]!) / w) * 0.5) * this.h]; }
  private get heading(): number { return this.mode === 'rig' ? this.cam : this.yaw; }
  private once(): void {
    const d = this.deed; if (!d) { if (this.mode === 'rig') this.api.cue('horn'); return; } if (d.k === 'tune') return; if (d.k === 'work') { this.hit(); return; } this.used = performance.now();
    if (!this.own(d)) this.api.act(d);
  }
  /** What the body does by itself; the rest is up to the game. */
  private own(d: Deed): boolean {
    if (d.k === 'drive') this.board();
    else if (d.k === 'back') { this.rig.park(HOME.x, HOME.y, HOME.yaw); this.cam = HOME.yaw; this.load(); this.api.cue('order'); }
    else if (d.k === 'ride') { const [ax, ay] = pylon(d.from), [bx, by] = pylon(d.to); this.mode = 'ride'; this.line = { from: d.from, to: d.to, u: 0, t: 0, yaw: Math.atan2(by - ay, bx - ax) }; this.facing = { yaw: this.line.yaw, pitch: -0.12 }; this.api.cue('ride'); }
    else if (d.k === 'parcel') { const b = this.parcel; if (!b) return true; this.parcel = null; this.stage.party(b.x, b.y, 0.5, 4); this.api.parcel(); }
    else if (d.k === 'pet') { const { s } = this.api.read(), open = plansOf(s).filter((i) => !s.plans.includes(i)).map((i) => planSpots[i]!).sort((a, b) => Math.hypot(a[0] - this.cat.x, a[1] - this.cat.y) - Math.hypot(b[0] - this.cat.x, b[1] - this.cat.y))[0]; this.love = 3.2; const to: Spot | null = open ? [open[0], open[1]] : this.parcel ? [this.parcel.x, this.parcel.y] : null; this.cat.lead(to); this.api.pet(!!to); }
    else return false;
    return true;
  }

  // ---- Keys, mouse and fingers -----------------------------------------------------
  private turnBy(dx: number, dy: number): void { const { look } = this.api.read(), k = 0.0021 * look.turn; if (look.invert) dy = -dy; this.turned += Math.abs(dx * k) + Math.abs(dy * k) * 0.5; if (this.mode === 'rig') { this.lookX = Math.max(-2.6, Math.min(2.6, this.lookX + dx * k)); this.lookY = Math.max(-0.5, Math.min(0.9, this.lookY - dy * k)); this.idle = 0; return; } this.yaw += dx * k; this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch - dy * k)); this.facing = null; }
  private wire(): void {
    const { canvas } = this, live = () => this.frame !== 0 && !document.querySelector('dialog[open]');
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; this.hud.toggleAttribute('data-locked', this.locked); if (!this.locked) { this.keys.clear(); this.using = false; } });
    document.addEventListener('mousemove', (e) => { if (this.locked) this.turnBy(Math.max(-220, Math.min(220, e.movementX)), Math.max(-220, Math.min(220, e.movementY))); });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => {
      canvas.focus({ preventScroll: true });
      if (e.pointerType === 'mouse') { this.input = 'keys'; if (this.locked) { if (e.button === 2) { if (this.target) this.api.board(this.target); return; } this.using = true; this.once(); return; } this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, at: performance.now() }; try { canvas.setPointerCapture(e.pointerId); } catch { /* gone */ } return; }
      this.coarse = true; this.input = 'touch'; this.hud.toggleAttribute('data-touch', true); const box = canvas.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top; try { canvas.setPointerCapture(e.pointerId); } catch { /* gone */ }
      if (!this.stick && x < box.width * 0.45 && y > box.height * 0.38) { this.stick = { id: e.pointerId, x, y, dx: 0, dy: 0 }; this.knob(); } else if (!this.drag) this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, at: performance.now() };
    });
    canvas.addEventListener('pointermove', (e) => {
      if (this.stick?.id === e.pointerId) { const box = canvas.getBoundingClientRect(); let dx = (e.clientX - box.left - this.stick.x) / 54, dy = (e.clientY - box.top - this.stick.y) / 54; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } if (l < 0.12) dx = dy = 0; this.stick.dx = dx; this.stick.dy = dy; this.knob(); return; }
      if (this.drag?.id !== e.pointerId || this.locked) return; const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y; this.drag.x = e.clientX; this.drag.y = e.clientY; this.drag.moved += Math.abs(dx) + Math.abs(dy); if (this.drag.moved > 5) this.turnBy(dx * (e.pointerType === 'mouse' ? 1.5 : 2.4), dy * (e.pointerType === 'mouse' ? 1.5 : 2.2));
    });
    const end = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') this.using = false; if (this.stick?.id === e.pointerId) { this.stick = null; this.knob(); return; } if (this.drag?.id !== e.pointerId) return; const tap = this.drag.moved < 9 && performance.now() - this.drag.at < 350 && e.type === 'pointerup'; this.drag = null;
      if (tap) { if (e.pointerType === 'mouse') { if (!this.locked) this.grab(); this.told2(); } else this.once(); }
    };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    const act = this.$('[data-act]'); act.addEventListener('pointerdown', (e) => { e.preventDefault(); this.using = true; this.once(); try { act.setPointerCapture(e.pointerId); } catch { /* gone */ } }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) act.addEventListener(t, () => { this.using = false; });
    // A press from the keyboard or an assistive tool does the whole deed at once.
    act.addEventListener('click', (e) => { if (e.detail === 0 && this.deed && !this.own(this.deed)) this.api.act(this.deed); });
    this.$('[data-board]').addEventListener('click', () => this.second()); const jump = this.$('[data-jump]'); jump.addEventListener('pointerdown', (e) => { e.preventDefault(); this.keys.add('Space'); }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) jump.addEventListener(t, () => this.keys.delete('Space'));
    addEventListener('keydown', (e) => {
      const at = e.target as HTMLElement; if (!live() || e.ctrlKey || e.metaKey || e.altKey || at.closest?.('input, textarea')) return; const free = at === canvas || at === document.body;
      this.input = 'keys'; if (/^(Key[WASD]|Shift(Left|Right))$/.test(e.code) || (free && /^(Arrow|Space)/.test(e.code))) { this.keys.add(e.code); this.told2(); if (free) e.preventDefault(); }
      else if (e.code === 'KeyE' || (free && e.code === 'Enter')) { if (!e.repeat) { this.using = true; this.once(); } } else if (e.repeat) return; else if (e.code === 'KeyQ' || e.code === 'KeyF') this.second(); else if (e.code === 'KeyH' && this.mode === 'rig') this.api.cue('horn'); else if (e.code === 'KeyR' && this.mode === 'rig') this.road(); else if (e.code === 'KeyM') this.api.leave(); else if (e.code === 'KeyG') this.api.follow(); else if (/^Digit[1-5]$/.test(e.code)) this.api.tool(Number(e.code[5]) - 1);
    });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); if (e.code === 'KeyE' || e.code === 'Enter') this.using = false; }); addEventListener('blur', () => { this.keys.clear(); this.using = false; });
  }
  /** Puts the truck back on the nearest road, facing along it: for when it gets stuck. */
  road(): void {
    const { rig } = this; let best: [number, number, number] | null = null;
    for (let dx = -8; dx <= 8; dx += 0.5) for (let dy = -8; dy <= 8; dy += 0.5) { const x = rig.x + dx, y = rig.y + dy, d = Math.hypot(dx, dy); if ((!best || d < best[2]) && paved(x, y) && !this.blocks.some((b) => b.z > 0.3 && x > b.x0 - 0.5 && x < b.x1 + 0.5 && y > b.y0 - 0.5 && y < b.y1 + 0.5)) best = [x, y, d]; }
    const [x, y] = best ?? [HOME.x, HOME.y], along = paved(x + 1, y) && paved(x - 1, y) ? (Math.cos(rig.yaw) >= 0 ? 0 : Math.PI) : Math.sin(rig.yaw) >= 0 ? Math.PI / 2 : -Math.PI / 2;
    rig.park(x, y, along); this.cam = along; this.stage.burst(x, y, 0.2, [0.9, 0.86, 0.74], 12); this.api.cue('build');
  }
  /** Any standard gamepad: left stick moves, right stick looks, A uses, B is the second action, X jumps or brakes, Y the map. */
  private gamepad(dt: number): void {
    const p = [...(navigator.getGamepads?.() ?? [])].find((g) => g?.connected) ?? null; if (!p) { this.pad = null; this.padGas = 0; return; }
    const dead = (v = 0) => (Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84), [lx, ly, rx, ry] = [0, 1, 2, 3].map((i) => dead(p.axes[i])) as [number, number, number, number], b = p.buttons.map((q) => q.pressed || q.value > 0.5), was = this.padWas;
    const edge = (i: number) => b[i] && !was[i]; this.padWas = b; if (lx || ly || rx || ry || b.some(Boolean)) { this.input = 'pad'; this.told2(); }
    this.pad = lx || ly ? { dx: lx, dy: ly } : null; this.padGas = this.mode === 'rig' ? (p.buttons[7]?.value ?? 0) - (p.buttons[6]?.value ?? 0) : 0;
    if (rx || ry) this.turnBy(rx * dt * 1100, ry * dt * 800);
    if (b[2]) this.keys.add('Space'); else if (was[2]) this.keys.delete('Space');
    if (edge(0)) { this.using = true; this.once(); } else if (!b[0] && was[0]) this.using = false;
    if (edge(1)) this.second(); if (edge(3)) this.api.leave(); if (edge(12)) this.api.follow(); if (edge(13) && this.mode === 'rig') this.road();
  }
  private second(): void { if (this.mode === 'rig') this.exit(); else if (this.target && this.mode === 'feet') this.api.board(this.target); }
  private told2(): void { this.hud.toggleAttribute('data-known', true); }
  private knob(): void { const el = this.$('[data-stick]'), q = this.stick; el.hidden = !q; if (q) { this.told2(); el.style.translate = `${q.x}px ${q.y}px`; (el.firstElementChild as HTMLElement).style.translate = `${q.dx * 40}px ${q.dy * 40}px`; } }
  /** For the tests: stands somewhere and looks at something. */
  stand(x: number, y: number, tx: number, ty: number): void { this.x = x; this.y = y; this.z = 0; this.yaw = Math.atan2(ty - y, tx - x); this.pitch = 0.04; this.facing = null; }
}
