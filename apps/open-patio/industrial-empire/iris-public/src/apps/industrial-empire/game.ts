// The game: one state, one clock, and the bridge between the drawing, the
// sheet and the person playing.
import { goodIcon } from './art/goods';
import * as A from './core/actions';
import { buildingIds, goodIds, isMaker, links, makerIds, makers, type BuildingId, type Family, type GoodId, type MakerId, type TechId } from './core/data';
import { canFound, stageOf, tapUnits, techOpen, truckCount, truckLoad } from './core/economy';
import { techs, techIds, rules } from './core/data';
import { nextGoal, type Goal } from './core/guide';
import { setDecimal, short, span } from './core/num';
import { comeBack, elapsed, type Away } from './core/offline';
import { erase, load, parse, rescued, save, SaveError, serialize, type Loaded } from './core/save';
import { step, type Report } from './core/sim';
import { newState, type State } from './core/state';
import type { Text } from './i18n/en';
import { Sound } from './audio';
import { goodImg, h } from './ui/dom';
import { panel, signature, type PanelId, type View } from './ui/panels';
import { Scene, type Look } from './view/scene';
import { tuneUp, pickPlan, planCount, openParcel, tripGain, tripStars } from './core/rounds';
import { type FeatKind, featIds, suggest } from './core/feats';
import { lessonOf, lessons, skipLesson, tutor, tutorDone, type Lesson, type TutorCue } from './core/tutor';
import { advance, giveable, handOver, missing, missionAt, missionOf, missionPay, needOf, progress, type Mission, type Reward } from './core/story';
import { Walk, type Deed } from './walk/walk';

interface Settings extends Look { sound: boolean; music: boolean; large: boolean; foot: boolean; turn: number; invert: boolean }
const SETTINGS = 'iris:industrial-empire:settings', OWNER = 'iris:industrial-empire:tab';
const tools: PanelId[] = ['plant', 'store', 'research', 'orders', 'company'];

/** Events for a future, optional and anonymous measurement. Nobody listens yet. */
const tell = (name: string, detail: Record<string, string | number> = {}): void => { document.dispatchEvent(new CustomEvent('industrial-empire', { detail: { name, ...detail } })); };

export class Game {
  s!: State;
  r: Report;
  step: 1 | 10 | 'next' | 'max' = 1;
  choosing: Family | null = null;
  readonly sound = new Sound();
  private scene: Scene;
  private walk: Walk | null = null;
  /** True while the person is inside the park instead of over it. */
  private foot = false;
  private set: Settings;
  private openId: PanelId | null = null;
  private view: View | null = null;
  private sig = '';
  private goal: Goal | null = null;
  private goalKey = '';
  private idle = false;
  private lastSave = 0;
  private canSave = true;
  private hidden = false;
  private paused = false;
  private tab = Math.random().toString(36).slice(2);
  private tapAt = 0;
  private ownedAt = 0;
  private income = 0;
  private asking: 'import' | 'export' | 'reset' | null = null;
  private note = '';
  private rtl: boolean;
  private $ = <T extends HTMLElement = HTMLElement>(q: string): T => this.root.querySelector<T>(q)!;

  constructor(private root: HTMLElement, readonly x: Text, tag: string) {
    this.rtl = root.closest('[dir=rtl]') !== null || document.documentElement.dir === 'rtl';
    setDecimal(tag);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.set = { motion: !calm, battery: false, cycle: true, labels: true, sound: false, music: false, large: false, foot: !calm, turn: 1, invert: false };
    try { const raw = JSON.parse(localStorage.getItem(SETTINGS) ?? '{}') as Partial<Settings>; for (const k of Object.keys(this.set) as (keyof Settings)[]) if (typeof raw[k] === typeof this.set[k]) (this.set as unknown as Record<string, unknown>)[k] = raw[k]; this.set.turn = Math.max(0.5, Math.min(2, this.set.turn || 1)); } catch { /* defaults */ }
    const now = Date.now(), found = load(localStore, now);
    this.s = found.state;
    const away = found.from === 'new' ? null : comeBack(this.s, now);
    this.r = step({ ...structuredClone(this.s) }, 0.2);
    this.scene = new Scene(this.$('[data-map]'), () => ({ s: this.s, r: this.r, look: this.set }), (id) => this.tapped(id), (n) => short(n));
    this.wire();
    this.applySettings(false);
    this.own();
    this.refresh(true);
    if (this.set.foot && found.from === 'new') this.set.foot = Walk.able();
    if (this.set.foot && this.enter(null)) this.walk!.home(); else this.leave(false);
    if (found.from === 'damaged' || found.from === 'backup' || away) this.welcome(away, found);
    window.setInterval(() => this.tick(), 200);
    root.dataset.booted = '';
    tell('start', { parks: this.s.parks });
  }

  /** Puts values in a phrase; in Arabic each one keeps its own direction. */
  f = (text: string, v: Record<string, string | number>): string => text.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? (this.rtl && !String(v[k]).startsWith('\u2067') ? `\u2068${v[k]}\u2069` : String(v[k])) : m));
  /** "320 bricks", in the order each script reads it. */
  qty = (n: number, good: GoodId): string => (this.rtl ? `\u2067\u2066${short(n)}\u2069 ${this.x.goods[good]}\u2069` : `${short(n)} ${this.x.goods[good]}`);

  // ---- Time -------------------------------------------------------------
  private tick(): void {
    if (this.paused) return;
    const now = Date.now();
    if (now >= this.s.high && now - this.s.high > 90_000) { this.welcome(comeBack(this.s, now), null); this.changed(); this.store(); return; }
    const { seconds } = elapsed(this.s, now);
    // A slow tab still does all its work, in short steps.
    let left = Math.min(seconds, 90);
    while (left > 1e-4) { const dt = Math.min(1, left); this.r = step(this.s, dt); this.income += (this.r.income / dt - this.income) * Math.min(1, dt * 0.35); left -= dt; }
    if (this.s.stats.bestRate < this.income) this.s.stats.bestRate = this.income;
    if (!document.hidden) this.refresh(false);
    this.calls(); this.honours(); this.teach(); this.quest();
    if (now - this.lastSave > 10_000) this.store();
  }
  private store(): void { if (this.paused) return; this.lastSave = Date.now(); this.canSave = save(localStore, this.s); }
  /** Only one tab plays: two would overwrite each other's work. */
  private own(): void { this.ownedAt = performance.now(); try { localStorage.setItem(OWNER, this.tab); } catch { /* blocked */ } }
  private yield(): void {
    if (this.paused) return;
    this.store(); this.paused = true; this.still(); this.sound.sleep(true);
    this.dialog(this.x.ui.preview && 'Industrial Empire', [h('p', null, this.x.away.other)], [[this.x.away.here, () => { const l = load(localStore, Date.now()); this.s = l.state; comeBack(this.s, Date.now()); this.paused = false; this.own(); this.live(); this.changed(); }]], true);
  }

  // ---- Over the park, or inside it ----------------------------------------
  private get show(): Pick<Scene, 'pop' | 'trip' | 'float'> | Walk { return this.foot ? this.walk! : this.scene; }
  private live(): void { if (this.foot) this.walk!.start(); else this.scene.start(); }
  private still(): void { this.scene.stop(); this.walk?.stop(); }
  private begin(): void { this.scene.home(); this.walk?.home(); }
  /** Goes down to the park, in front of a building if one was chosen. */
  private enter(id: BuildingId | null): boolean {
    const { x } = this, canvas = this.$<HTMLCanvasElement>('[data-walk]');
    if (!this.walk) {
      try {
        this.walk = new Walk(canvas, this.$('[data-hud]'), {
          read: () => ({ s: this.s, r: this.r, look: this.set }), act: (d) => this.deed(d), board: (b) => this.select(b), words: (d) => this.words(d), name: (b) => x.buildings[b][0], level: (n) => this.f(x.b.level, { n }), price: (n) => short(n),
          goal: () => { const l = lessonOf(this.s); if (l) return l.at; const at = missionAt(missionOf(this.s)); if (at && this.s.plants[at].level) return at; const g = this.goal; return !g || g.k === 'found' || g.k === 'saving' || g.k === 'sell' ? null : g.k === 'order' ? (this.s.plants.dock.level ? 'rig' : null) : g.k === 'tech' ? (this.s.plants.lab.level ? 'lab' : null) : g.k === 'link' ? g.link.to : g.b; },
          cue: (c) => this.sound.play(c), strike: (n) => { this.teach('strike'); this.teach('streak', n); this.s.stats.perfect++; this.s.stats.streak = Math.max(this.s.stats.streak, n); this.sound.strike(n); }, engine: (v) => this.sound.engine(v),
          trip: (id, t) => { const stars = tripStars(t), o = this.s.orders.find((q) => q.id === id), st = this.s.stats; if (!o || !A.deliver(this.s, id, tripGain[stars - 1]!)) { this.toast(x.walk.lacks); return false; }
            st.drives++; this.teach('drive'); this.fly(this.$('[data-trip]'), short(o.pay * (1 + tripGain[stars - 1]!))); if (t.crates >= 5) st.clean++; if (t.seconds <= t.par) st.fast++; this.sound.play('cheer'); this.toast(this.f(x.walk.trips[stars - 1]!, { p: x.places[o.place]!, n: short(o.pay * (1 + tripGain[stars - 1]!)), t: span(t.seconds, x.units) })); this.store(); tell('order', { total: st.orders, stars }); return true; },
          loaded: (p) => this.toast(this.f(x.walk.loaded, { p: x.places[p]! })), rode: () => { this.s.stats.rides++; }, learn: (c) => this.teach(c), pet: (leads) => { this.teach('pet'); this.s.stats.pets++; this.sound.play('purr'); window.setTimeout(() => this.sound.play('meow'), 1100); if (leads) this.toast(x.walk.leads); },
          parcel: () => { const g = openParcel(this.s, this.income); this.fly(null, short(g.ideas || g.money), !!g.ideas); this.sound.play('plan'); this.toast(this.f(g.ideas ? x.walk.parcelIdeas : x.walk.parcelMoney, { n: short(g.ideas || g.money) })); this.store(); tell('parcel', { total: this.s.stats.parcels }); },
          step: () => this.sound.play('step'), leave: () => this.leave(), follow: () => this.follow(), tool: (n) => { const id = tools[n]!; if (this.openId === id) this.close(); else this.open(id); }, meters: (n) => this.f(x.walk.meters, { n }), rtl: this.rtl,
        });
        canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.walk = null; this.leave(); });
      } catch { this.walk = null; this.say(x.walk.none); this.leave(false); return false; }
    }
    if (id) { this.walk.place(id); this.close(); }
    this.scene.stop(); this.walk.clock = this.scene.clock; this.foot = true; this.mode(); if (!document.hidden && !this.paused) this.walk.start(); return true;
  }
  private leave(write = true): void {
    const at = this.walk?.target ?? null; if (this.walk && this.foot) this.scene.clock = this.walk.clock; this.walk?.stop(); this.foot = false; this.mode(write); if (!document.hidden && !this.paused) this.scene.start(); this.scene.touch(); if (at) this.scene.focus(at);
  }
  private mode(write = true): void {
    this.root.toggleAttribute('data-foot', this.foot); this.$('[data-walk]').hidden = this.$('[data-hud]').hidden = !this.foot; this.$('[data-map]').hidden = this.foot;
    const b = this.$('[data-mode]'); b.querySelector('span')!.textContent = this.foot ? this.x.walk.map : this.x.walk.enter; b.setAttribute('aria-label', this.foot ? this.x.walk.map : this.x.walk.enter); b.hidden = !Walk.able(); this.goalKey = ''; this.set.foot = this.foot; if (write) this.applySettings(); this.scene.resize(); this.inset(); if (this.foot) this.walk!.resize(); this.refresh(true);
  }
  private words(d: Deed): string {
    const { x, s } = this; if (d.k === 'drive') return d.place === undefined ? x.walk.drive : this.f(x.walk.take, { p: x.places[d.place]! }); if (d.k === 'back') return x.walk.back; if (d.k === 'exit') return x.walk.exit; if (d.k === 'parcel') return x.walk.parcel; if (d.k === 'pet') return x.walk.pet; if (d.k === 'ride') return this.f(x.walk.ride, { b: x.buildings[d.to][0] }); if (d.k === 'plan') return x.walk.plan; if (d.k === 'tune') return x.walk.tune; if (d.k === 'board') return x.walk.open; if (d.k === 'sell') return x.b.truckNow;
    if (d.k === 'build') return d.off ? this.f(x.walk.missing, { n: short(Math.max(0, (d.cost ?? 0) - s.money)) }) : `${x.b.build} (${short(d.cost ?? 0)})`;
    const id = (d.k === 'work' ? d.id : 'sawmill') as MakerId, g = makers[id].good; return this.f(x.b.work, { n: this.qty(tapUnits(s, id), g) });
  }
  private deed(d: Deed): void {
    if (d.k === 'plan') { const n = pickPlan(this.s, d.spot); if (!n) return; this.sound.play('plan'); this.toast(this.f(this.x.walk.planGot, { n: short(n), a: this.s.plans.length, b: planCount })); this.store(); tell('plan', { total: this.s.stats.plans }); }
    else if (d.k === 'tune') { if (!tuneUp(this.s, d.id as MakerId)) return; this.sound.play('tune'); this.show.pop(d.id, 'tap'); this.toast(this.f(this.x.walk.tuned, { b: this.x.buildings[d.id][0], t: span(rules.tune.seconds, this.x.units) })); tell('tune', { building: d.id }); }
    else if (d.k === 'work') this.work(d.id as MakerId, d.gain); else if (d.k === 'sell') this.sell(); else if (d.k === 'board') this.select(d.id); else if (d.k === 'build') { if (!this.upgrade(d.id, 1)) this.sound.play('no'); }
    this.refresh(false);
  }
  /** A line that stays a few seconds, for what happens while walking. */
  private toast(text: string): void { this.lines.push(text); if (this.lines.length > 4) this.lines.splice(1, 1); if (!this.toastTimer) this.nextLine(); }
  private lines: string[] = [];
  /** One after another, with time to read each. */
  private nextLine(): void { const el = this.$('[data-toast]'), text = this.lines.shift(); this.toastTimer = 0; if (text === undefined) { el.hidden = true; return; } this.say(text); el.textContent = text; el.hidden = false; this.toastTimer = window.setTimeout(() => this.nextLine(), this.lines.length ? 2400 : 3800); }
  private toastTimer = 0;
  // ---- First steps, and the reward that every action deserves ------------------
  private cheerUntil = 0;
  private cheered: Lesson | null = null;
  /** Counts a cue for the current lesson, or looks at the state; pays and celebrates. */
  private teach(cue?: TutorCue, n = 1): void {
    const s = this.s; if (tutorDone(s)) return; const l = lessonOf(s)!;
    if (l.foot && !Walk.able()) { skipLesson(s); this.teach(); return; }
    const got = tutor(s, cue, n, this.foot); if (!got) return;
    this.cheered = got; this.won = null; this.cheerUntil = performance.now() + 1500; this.sound.play('lesson'); tell('lesson', { id: got.id });
    const chip = this.$('[data-lpay]'); if (got.pay) this.fly(chip, short(got.pay)); if (got.ideas) this.fly(chip, short(got.ideas), true);
    if (this.foot) this.walk!.cheer(); this.say(`${this.x.tut.done}: ${this.x.tut.lessons[lessons.indexOf(got)]!.t}`);
    if (tutorDone(s)) { window.setTimeout(() => { this.toast(this.x.tut.end); this.toast(this.x.camp.chapters[0]!.p); this.sound.play('cheer'); if (this.foot) this.walk?.cheer(); }, 1400); }
    this.store(); this.lessonCard();
  }
  // ---- The campaign: missions after the first steps, up to the end of the story -
  private won: Reward | null = null;
  private small = false;
  /** Pays the mission that is done, one celebration at a time. */
  private quest(): void {
    const s = this.s; if (!tutorDone(s) || performance.now() < this.cheerUntil) return;
    const g = advance(s, this.income); if (!g) return;
    const { x } = this; this.won = g; this.cheered = null; this.cheerUntil = performance.now() + 1600; this.sound.play('lesson'); tell('mission', { n: g.m.i + 1 });
    const chip = this.$('[data-lpay]'); this.fly(chip, short(g.money)); if (g.ideas) this.fly(chip, short(g.ideas), true);
    if (this.foot) this.walk!.cheer(); this.say(`${x.tut.done}: ${this.aimText(g.m)}`);
    if (g.chapter) window.setTimeout(() => { this.toast(this.f(x.camp.chapter, { c: g.m.ch + 1 })); this.sound.play('cheer'); if (this.foot) this.walk?.cheer(); const next = x.camp.chapters[g.m.ch + 1]; if (next && !g.end) this.toast(next.p); }, 1500);
    if (g.end) window.setTimeout(() => this.ending(), 2200);
    this.store(); this.lessonKey = ''; this.lessonCard();
  }
  aimText(m: Mission): string {
    const { x } = this, a = m.aim, t = x.camp.aim;
    switch (a.k) {
      case 'level': return a.n === 1 ? this.f(t.build, { b: x.buildings[a.b][0] }) : this.f(t.level, { b: x.buildings[a.b][0], n: a.n });
      case 'tech': return this.f(t.tech, { t: x.techs[a.t][0] });
      case 'give': return x.camp.works[a.w];
      case 'parks': return a.n === 1 ? t.parks : this.f(t.parksN, { n: a.n });
      default: return this.f(t[a.k], { n: a.n });
    }
  }
  private ending(): void {
    const { s, x } = this, t = x.camp, row = (k: string, v: string) => h('div', null, h('dt', null, k), h('dd', null, v));
    this.sound.play('found'); if (this.foot) this.walk?.cheer();
    this.dialog(t.endT, [h('p', null, t.endP), h('dl', { class: 'ie-sum' }, row(t.played, span(s.stats.played, x.units)), row(t.parks, String(s.parks)), row(t.orders, String(s.stats.orders)), row(t.earned, short(s.total)))], [[t.go, () => {}]]);
  }
  private give(): void {
    const n = handOver(this.s); if (!n) { this.sound.play('no'); return; }
    this.sound.play('order'); this.fly(null, short(n)); this.lessonKey = ''; this.quest(); this.lessonCard(); this.store();
  }
  private campCard(el: HTMLElement, now: number): boolean {
    const { s, x } = this, cheer = now < this.cheerUntil ? this.won : null, m = cheer?.m ?? missionOf(s);
    this.root.toggleAttribute('data-camp', !!m); if (!m) return false;
    const j = m.i % 6, p = cheer ? { a: 1, b: 1 } : progress(s, m), wait = m.aim.k === 'give' && !cheer ? missing(s, m) : null, a = m.aim;
    const how = a.k === 'give' ? (wait ? this.f(x.camp.first, { b: x.buildings[wait][0] }) : this.f(x.camp.how.give, { list: goodIds.filter((g) => needOf(s, g)).map((g) => `${short(Math.min(needOf(s, g), s.camp.got[g]))} / ${short(needOf(s, g))} ${x.goods[g]}`).join(', ') })) : x.camp.how[a.k];
    const pay = cheer ? { money: cheer.money, ideas: cheer.ideas } : missionPay(s, m, this.income), chip = [`+${short(pay.money)}`, pay.ideas ? this.f(x.tut.ideas, { n: short(pay.ideas) }) : ''].filter(Boolean).join('  ');
    const count = cheer || a.k === 'tech' ? '' : a.k === 'give' ? (wait ? '' : p.a > 0 && p.a * 100 < p.b ? '<1 %' : `${Math.floor((100 * p.a) / p.b)} %`) : `${short(p.a)} / ${short(p.b)}`;
    const can = a.k === 'give' && !cheer && !wait ? giveable(s) : -1, progressOf = Math.min(1, p.a / p.b);
    const key = ['m', m.i, !!cheer, how, count, chip, can, this.small].join('|'); el.style.setProperty('--p', String(progressOf)); if (key === this.lessonKey) return true; this.lessonKey = key;
    el.hidden = false; el.toggleAttribute('data-done', !!cheer); el.toggleAttribute('data-small', this.small);
    this.$('[data-lstep]').textContent = this.f(x.camp.step, { c: m.ch + 1, t: x.camp.chapters[m.ch]!.t, a: j + 1, b: 6 });
    const title = this.aimText(m); this.$('[data-ltitle]').textContent = cheer ? `${x.tut.done}: ${title}` : title; this.$('[data-lhow]').textContent = how; this.$('[data-lcount]').textContent = count; this.$('[data-lpay] span:last-child').textContent = chip;
    const skip = this.$('[data-lskip]'); skip.textContent = this.small ? x.camp.show : x.camp.hide; skip.setAttribute('aria-label', skip.textContent); skip.setAttribute('aria-expanded', String(!this.small));
    this.$('[data-laway]').hidden = true; const gp = this.$('[data-lgive]'), gb = this.$<HTMLButtonElement>('[data-give]'); gp.hidden = can < 0; gb.disabled = can === 0; gb.querySelector('span')!.textContent = can > 0 ? `${x.camp.give}: ${short(can)}` : x.camp.none;
    this.root.dataset.step = cheer ? '' : `m${m.i + 1}`; this.cardEdge(el); return true;
  }
  /** Whatever sits under the card moves with its height. */
  private cardEdge(el: HTMLElement): void { requestAnimationFrame(() => { if (!el.hidden) this.root.style.setProperty('--card', `${Math.round(el.offsetTop + el.offsetHeight)}px`); }); }
  private lessonKey = '';
  private lessonCard(): void {
    const { s, x } = this, el = this.$('[data-lesson]'), now = performance.now(), cheer = now < this.cheerUntil ? this.cheered : null, l = cheer ?? lessonOf(s);
    if (!l) { const on = this.campCard(el, now); this.root.toggleAttribute('data-tut', on); if (!on) { el.hidden = true; this.lessonKey = ''; delete this.root.dataset.step; } return; }
    this.root.toggleAttribute('data-tut', true); this.root.removeAttribute('data-camp'); el.removeAttribute('data-small'); this.$('[data-lgive]').hidden = true; const sk = this.$('[data-lskip]'); sk.textContent = x.tut.short; sk.setAttribute('aria-label', x.tut.skip); sk.removeAttribute('aria-expanded');
    const i = lessons.indexOf(l), t = x.tut.lessons[i]!, touch = matchMedia('(pointer: coarse)').matches, away = l.foot && !this.foot, pad = this.foot && this.walk?.input === 'pad';
    let how = away ? x.tut.foot : !this.foot && t.m ? t.m : touch ? t.p : t.k; if (pad) how = how.replace(/\bE\b/g, 'A').replace(/\bQ\b/g, 'B');
    const order = l.id === 'drive' && !cheer ? s.orders.reduce<{ a: number; b: number } | null>((best, o) => { const a = Math.min(o.qty, Math.floor(s.stock[o.good])); return !best || a / o.qty > best.a / best.b ? { a, b: o.qty } : best; }, null) : null;
    const wait = order && order.a < order.b ? this.f(x.tut.wait, { a: short(order.a), b: short(order.b) }) : '';
    const progress = cheer ? 1 : l.need > 1 ? Math.min(1, s.tut.n / l.need) : 0, pay = [l.pay ? `+${short(l.pay)}` : '', l.ideas ? this.f(x.tut.ideas, { n: l.ideas }) : ''].filter(Boolean).join('  ');
    const key = [i, !!cheer, how, wait, progress, pay, s.tut.n].join('|'); el.style.setProperty('--p', String(progress)); if (key === this.lessonKey) return; this.lessonKey = key;
    el.hidden = false; el.toggleAttribute('data-done', !!cheer); this.$('[data-lstep]').textContent = this.f(x.tut.step, { a: Math.min(lessons.length, i + 1), b: lessons.length });
    this.$('[data-ltitle]').textContent = cheer ? `${x.tut.done}: ${t.t}` : t.t; this.$('[data-lhow]').textContent = wait || how; this.$('[data-lcount]').textContent = !cheer && l.need > 1 ? `${Math.min(s.tut.n, l.need)} / ${l.need}` : '';
    this.$('[data-lpay] span:last-child').textContent = pay; this.$('[data-laway]').hidden = !away || !Walk.able(); this.root.dataset.step = cheer ? '' : l.id; this.cardEdge(el);
  }
  private shown = 0; private rolling = 0;
  /** The purse counts up to a lump instead of jumping, and gives a small bounce. */
  private purse(): void {
    const el = this.$('[data-money]'), to = this.s.money, from = this.shown; this.shown = to;
    if (!this.set.motion || to <= from || to - from < Math.max(1, from * 0.04) || document.hidden) { if (!this.rolling) { const t = short(to); if (el.textContent !== t) el.textContent = t; } return; }
    const p = el.closest('p')!; p.removeAttribute('data-bump'); void p.offsetWidth; p.setAttribute('data-bump', ''); cancelAnimationFrame(this.rolling); const t0 = performance.now();
    const go = (now: number): void => { const u = Math.min(1, (now - t0) / 650), e = 1 - (1 - u) ** 3; el.textContent = short(from + (this.shown - from) * e); this.rolling = u < 1 ? requestAnimationFrame(go) : 0; if (!this.rolling) el.textContent = short(this.shown); };
    this.rolling = requestAnimationFrame(go);
  }
  /** A coin (or an idea) flies from where it was earned to the purse. */
  fly(from: HTMLElement | null, text: string, ideas = false): void {
    if (!this.set.motion || document.hidden) return; const to = this.$(ideas ? '[data-ideas]' : '[data-money]').getBoundingClientRect(), box = this.root.getBoundingClientRect(), a = from && !from.hidden ? from.getBoundingClientRect() : null;
    const x0 = (a ? a.left + a.width / 2 : box.left + box.width / 2) - box.left, y0 = (a ? a.top + a.height / 2 : box.top + box.height * 0.45) - box.top, x1 = to.left + to.width / 2 - box.left, y1 = to.top + to.height / 2 - box.top;
    const e = h('span', { class: ideas ? 'ie-fly ie-fly-idea' : 'ie-fly', 'aria-hidden': 'true' }, `+${text}`); this.root.append(e);
    e.animate([{ translate: `${x0}px ${y0}px`, scale: '0.6', opacity: 0 }, { translate: `${x0 + (x1 - x0) * 0.15}px ${y0 - 60}px`, scale: '1.25', opacity: 1, offset: 0.25 }, { translate: `${x1}px ${y1}px`, scale: '0.7', opacity: 0.9 }], { duration: 900, easing: 'cubic-bezier(.5,0,.6,1)' }).onfinish = () => { e.remove(); const p = this.$(ideas ? '.ie-brain' : '.ie-purse p'); p.removeAttribute('data-bump'); void p.offsetWidth; p.setAttribute('data-bump', ''); };
  }

  private known = -1;
  /** Says each feat when it is achieved, even those of the factory. */
  private honours(): void {
    const { feats: list } = this.s; if (this.known < 0 || list.length < this.known) this.known = list.length; if (list.length === this.known) return;
    const fresh = list.slice(this.known); this.known = list.length; this.sound.play('feat');
    for (const [i, id] of fresh.entries()) { const [k, n] = id.split('-') as [FeatKind, string]; if (i < 3) this.toast(this.f(this.x.feats.got, { f: this.f(this.x.feats.of[k], { n: short(Number(n)) }), a: this.known - fresh.length + i + 1, b: featIds.length })); tell('feat', { id }); }
    if (this.foot) this.walk!.cheer(); this.store();
  }
  private called: MakerId | null = null;
  private calls(): void { const c = this.s.call; if (c === this.called) return; this.called = c; if (c && this.foot) this.toast(this.f(this.x.walk.call, { b: this.x.buildings[c][0] })); }

  // ---- What the person does ----------------------------------------------
  private tapped(id: BuildingId | null): void {
    if (!id) { if (this.openId) this.close(); return; }
    const p = this.s.plants[id];
    if (p.level && isMaker(id)) this.work(id);
    else if (p.level && id === 'dock') this.sell(true);
    // At the very beginning the first taps only cut wood, without covering the view.
    const opening = id === 'sawmill' && this.s.plants.dock.level === 0 && this.s.parks === 0 && this.s.stats.hired === 0 && this.openId === null && this.goal?.k === 'tap';
    if (!opening && this.openId !== id) this.select(id);
  }
  work(id: MakerId, gain = 1): void {
    const now = performance.now();
    if (gain === 1 && now - this.tapAt < rules.tap.rest * 1000) return;
    this.tapAt = now;
    const g = makers[id].good, carried = this.s.plants[id].belt ? 0 : A.haul(this.s, id), n = A.work(this.s, id, gain);
    if (n > 0) { this.teach('work'); if (!this.s.plants[id].belt) A.haul(this.s, id); this.show.float(id, `+${short(n + (carried >= 1 ? carried : 0))}`, g, gain > 1 ? 'hit' : undefined); this.show.pop(id, 'tap'); if (gain === 1) this.sound.play(g === 'planks' || g === 'furniture' ? 'saw' : 'clink'); }
    else if (carried >= 1) { this.show.float(id, `+${short(carried)}`, g); this.sound.play('clink'); } else this.sound.play('no');
    this.refresh(false);
  }
  sell(quiet = false): void {
    for (const id of makerIds) if (!this.s.plants[id].belt) A.haul(this.s, id);
    const r = A.sell(this.s);
    if (r.units < 0.5) { if (!quiet) this.sound.play('no'); return; }
    this.teach('sell'); this.fly(this.$('[data-sell]').hidden ? null : this.$('[data-sell]'), short(r.income)); this.show.float('dock', `+${short(r.income)}`, undefined, '#f2cf8e'); if (this.s.plants.dock.level) this.show.trip(); this.sound.play('coin'); this.refresh(false);
  }
  upgrade(id: BuildingId, n: number): boolean {
    const before = stageOf(id, this.s.plants[id].level), was = this.s.plants[id].level;
    if (!A.upgrade(this.s, id, n)) return false;
    const after = stageOf(id, this.s.plants[id].level), name = this.x.buildings[id][0];
    if (!was) { this.show.pop(id, 'build'); this.sound.play('build'); this.say(this.f(this.x.say.built, { b: name })); this.store(); tell('build', { building: id }); }
    else if (after > before) { this.show.pop(id, 'grow'); this.sound.play('grow'); this.say(this.f(this.x.say.grown, { b: name })); tell('stage', { building: id, stage: after }); }
    else { this.show.pop(id, 'tap'); this.sound.play('clink'); }
    return true;
  }
  hire(id: BuildingId): boolean { if (!A.hire(this.s, id)) return false; this.sound.play('hire'); return true; }
  belt(id: MakerId): boolean { if (!A.buyBelt(this.s, id)) return false; this.sound.play('build'); this.show.pop(id, 'tap'); return true; }
  link(id: string): boolean { if (!A.buyLink(this.s, id)) return false; this.sound.play('grow'); return true; }
  research(t: TechId): boolean { if (!A.research(this.s, t)) return false; this.sound.play('idea'); this.say(this.f(this.x.say.tech, { t: this.x.techs[t][0] })); tell('research', { tech: t }); return true; }
  deliver(id: number): boolean {
    const o = this.s.orders.find((q) => q.id === id);
    if (!o || !A.deliver(this.s, id)) return false;
    this.sound.play('order'); this.say(this.f(this.x.say.delivered, { p: this.x.places[o.place]! })); this.show.float('dock', `+${short(o.pay)}`, undefined, '#f2cf8e'); tell('order', { total: this.s.stats.orders }); return true;
  }
  town(): void { if (innerWidth < 800) this.close(); if (this.foot) this.leave(); this.scene.showTown(); }
  found(v: Family): void {
    this.dialog(this.x.company.hand, [h('p', null, this.f(this.x.company.now, { n: A.found(structuredClone(this.s), v, Date.now())!.patents - this.s.patents }))], [[this.x.company.confirm, () => {
      const n = A.found(this.s, v, Date.now()); if (!n) return;
      this.s = n; this.choosing = null; this.walk?.settle(); this.income = 0; this.r = step(this.s, 0.01); this.close(); this.begin(); this.sound.play('found'); this.say(this.x.say.founded); this.changed(); this.store(); tell('found', { parks: n.parks });
    }], [this.x.set.cancel, () => {}]]);
  }

  select(id: BuildingId): void { this.scene.selected = id; this.open(id); if (this.foot) this.walk!.face(id); else this.scene.focus(id); }
  open(id: PanelId): void {
    if (!buildingIds.includes(id as BuildingId)) this.scene.selected = null;
    const same = this.openId === id; this.openId = id; this.sig = ''; this.refresh(true);
    if (!same) this.$('.ie-scroll').scrollTop = 0;
    this.root.dataset.sheet = ''; this.inset(); if (this.foot) this.walk!.pause();
  }
  close(): void {
    const was = this.openId; this.openId = null; this.view = null; this.sig = ''; this.asking = null; this.scene.selected = null;
    delete this.root.dataset.sheet; this.inset(); this.refresh(true);
    const inside = was && this.$('.ie-sheet').contains(document.activeElement); if (this.foot) { this.$('[data-walk]').focus({ preventScroll: true }); this.walk!.resume(); } else if (inside) (this.root.querySelector<HTMLElement>(`[data-tool="${was}"]`) ?? this.$('[data-map]')).focus({ preventScroll: true });
  }
  changed(): void { this.refresh(true); this.scene.touch(); }

  // ---- The screen ----------------------------------------------------------
  private inset(): void {
    const side = matchMedia('(min-width: 800px), (max-height: 480px) and (orientation: landscape)').matches, sheet = this.$('.ie-sheet'), on = this.openId !== null;
    const c = this.scene.cam; c.inset = side ? { top: 0, bottom: 0, left: on && this.rtl ? sheet.offsetWidth : 0, right: on && !this.rtl ? sheet.offsetWidth : 0 } : { top: 70, bottom: on ? sheet.offsetHeight : 60, left: 0, right: 0 };
    if (this.walk) this.walk.inset = { ...c.inset };
    this.scene.touch();
  }
  private refresh(full: boolean): void {
    const { s, x } = this, put = (q: string, t: string) => { const el = this.$(q); if (el.textContent !== t) el.textContent = t; };
    this.purse();
    put('[data-income]', this.income > 0.005 ? this.f(x.ui.income, { n: short(this.income) }) : '');
    this.$('[data-income]').hidden = !(this.income > 0.005);
    put('[data-ideas]', short(Math.floor(s.ideas))); this.$('.ie-brain').hidden = !s.ideas && !s.plants.lab.level;
    const spare = Math.floor(goodIds.reduce((n, g) => n + A.sellable(s, g), 0) + makerIds.reduce((n, m) => n + s.pile[makers[m].good], 0)), sell = this.$<HTMLButtonElement>('[data-sell]');
    sell.hidden = s.plants.dock.level > 0 || s.stats.taps < 1; if (!sell.hidden) { put('[data-sell] span', this.f(x.ui.sell, { n: short(Math.min(spare, truckLoad(s))) })); sell.setAttribute('aria-disabled', String(spare < 1)); }
    this.guide(); if (!full) this.teach(); this.lessonCard();
    const ready: Record<string, boolean> = { research: techIds.some((t) => techOpen(s, t) && s.ideas >= techs[t].cost), orders: s.orders.some((o) => s.stock[o.good] >= o.qty), company: canFound(s) };
    for (const b of this.root.querySelectorAll<HTMLButtonElement>('[data-tool]')) { const id = b.dataset.tool!; b.toggleAttribute('data-ready', !!ready[id]); b.setAttribute('aria-expanded', String(this.openId === id)); }
    if (this.openId) {
      const sig = this.openId + signature(this, this.openId);
      if (sig !== this.sig) this.draw(sig); else this.view?.live();
      if (buildingIds.includes(this.openId as BuildingId) && s.plants[this.openId as BuildingId].level) put('.ie-kicker', this.f(x.b.level, { n: s.plants[this.openId as BuildingId].level }));
    } else if (full) this.$('.ie-sheet').hidden = true;
    this.sound.life = makerIds.filter((m) => this.r.status[m] === 'run').length / makerIds.length;
  }
  private draw(sig: string): void {
    const sheet = this.$('.ie-sheet'), scroll = this.$('.ie-scroll'), top = scroll.scrollTop, focus = (document.activeElement as HTMLElement | null)?.closest('.ie-sheet') ? (document.activeElement as HTMLElement).dataset.key : undefined, opened = [...scroll.querySelectorAll<HTMLElement>('details[open] > summary')].map((e) => e.dataset.key);
    this.sig = sig; this.view = panel(this, this.openId!);
    this.$('.ie-title').textContent = this.view.title; const k = this.$('.ie-kicker'); k.textContent = this.view.kicker ?? ''; k.hidden = !this.view.kicker;
    const first = sheet.hidden; sheet.hidden = false; scroll.replaceChildren(this.view.body); scroll.scrollTop = top;
    for (const q of opened) if (q) scroll.querySelector(`summary[data-key="${q}"]`)?.parentElement?.setAttribute('open', '');
    if (focus) (scroll.querySelector<HTMLElement>(`[data-key="${focus}"]`) ?? this.$('.ie-title')).focus({ preventScroll: true }); else if (first) this.$('.ie-title').focus({ preventScroll: true });
  }
  private guide(): void {
    const { s, x } = this, g = (this.goal = tutorDone(s) ? nextGoal(s) : null), el = this.$<HTMLButtonElement>('[data-goal]'), b = (id: BuildingId) => x.buildings[id][0], t = x.goal;
    const text = !g ? '' : g.k === 'tap' ? t.tap : g.k === 'sell' ? t.sell : g.k === 'hire' ? t.hire : g.k === 'dock' ? t.dock : g.k === 'belt' ? t.belt : g.k === 'build' ? this.f(t.build, { b: b(g.b) }) : g.k === 'crew' ? this.f(t.crew, { b: b(g.b) }) : g.k === 'beltFor' ? this.f(t.beltFor, { b: b(g.b) }) : g.k === 'saving' ? this.f(t.saving, { b: b(g.b) }) : g.k === 'milestone' ? this.f(t.milestone, { b: b(g.b), n: g.n }) : g.k === 'order' ? this.f(t.order, { p: x.places[g.place]! }) : g.k === 'tech' ? this.f(t.tech, { t: x.techs[g.t][0] }) : g.k === 'link' ? this.f(t.link, { a: b(g.link.from), b: b(g.link.to) }) : t.found; const idle = this.foot && tutorDone(s) && (!g || g.k === 'saving') ? suggest(s) : null, said = idle ? `${this.f(x.feats.of[idle.k], { n: short(idle.n) })} (${short(idle.at)}/${short(idle.n)})` : this.foot && g?.k === 'tap' ? x.walk.goal : text; this.idle = !!idle;
    el.hidden = !g && !idle;
    if (said !== this.goalKey) { this.goalKey = said; el.querySelector('span')!.textContent = said; }
    const cost = g && 'cost' in g ? g.cost : undefined; el.style.setProperty('--p', idle ? String(idle.at / idle.n) : cost ? String(Math.min(1, s.money / cost)) : '1');
    this.root.dataset.goal = g?.k ?? '';
  }
  private follow(): void {
    if (this.idle) { this.open('company'); return; }
    const g = this.goal; if (!g) return;
    if (g.k === 'sell') this.sell(); else if (g.k === 'tap') { if (this.foot) this.walk!.face('sawmill'); else this.work('sawmill'); } else if (g.k === 'order') this.open('orders'); else if (g.k === 'tech') this.open('research'); else if (g.k === 'found') this.open('company'); else if (g.k === 'link') this.select(g.link.to); else this.select(g.b);
  }
  private say(t: string): void { this.$('[data-say]').textContent = t; }

  // ---- Coming back, and other dialogs ---------------------------------------
  private dialog(title: string, body: Node[], buttons: [string, () => void][], must = false): HTMLDialogElement {
    const d = h('dialog', { class: 'ie-dialog', 'aria-labelledby': 'ie-dt' }, h('h2', { id: 'ie-dt', tabindex: '-1' }, title), body, h('div', { class: 'ie-pair' }, buttons.map(([t, go], i) => h('button', { type: 'button', class: i ? 'ie-plain' : 'ie-buy', on: { click: () => { d.close(); go(); } } }, h('span', null, t)))));
    d.addEventListener('close', () => d.remove()); if (must) d.addEventListener('cancel', (e) => e.preventDefault());
    this.root.append(d); d.showModal(); return d;
  }
  private welcome(a: Away | null, found: Loaded | null): void {
    const { x } = this, t = x.away, body: Node[] = [];
    if (found?.from === 'damaged') body.push(h('p', null, t.damaged)); if (found?.from === 'backup') body.push(h('p', null, t.backup));
    if (a?.clock) body.push(h('p', null, t.clock));
    const long = !!a && a.gone >= 60;
    if (long) {
      const made = goodIds.filter((g) => (a.report.made[g] ?? 0) >= 1);
      body.push(h('p', null, this.f(t.gone, { t: span(a.gone, x.units) }), a.gone > a.limit ? ` ${this.f(t.limit, { t: span(a.limit, x.units) })}` : ''));
      if (!made.length) body.push(h('p', null, t.nothing));
      else {
        body.push(h('dl', { class: 'ie-sum' }, h('div', null, h('dt', null, t.earned), h('dd', { class: 'ie-money' }, short(a.report.income))), a.report.ideas >= 1 ? h('div', null, h('dt', null, t.ideas), h('dd', { class: 'ie-ideas' }, short(a.report.ideas))) : null));
        body.push(h('h3', null, t.made), h('ul', { class: 'ie-haul', role: 'list' }, made.map((g: GoodId) => h('li', null, goodImg(goodIcon(g)), h('b', null, short(a.report.made[g]!)), h('span', null, x.goods[g])))));
      }
    }
    if (body.length) this.dialog(long ? t.title : 'Industrial Empire', body, [[t.go, () => this.sound.set(this.set.sound, this.set.music)]]);
  }

  // ---- Settings -------------------------------------------------------------
  settingsKey(): string { return JSON.stringify(this.set) + this.asking + this.note + this.canSave; }
  private applySettings(write = true): void {
    const r = this.root; r.toggleAttribute('data-large', this.set.large); r.toggleAttribute('data-still', !this.set.motion);
    if (write) { try { localStorage.setItem(SETTINGS, JSON.stringify(this.set)); } catch { /* blocked */ } this.sound.set(this.set.sound, this.set.music); this.scene.resize(); this.walk?.resize(); }
  }
  settingsPanel(): View {
    const { x } = this, t = x.set, live: (() => void)[] = [], body = h('div', { class: 'ie-body' });
    const sw = (k: Exclude<keyof Settings, 'turn' | 'invert'>, name: string, text?: string) => h('label', { class: 'ie-switch' }, h('span', null, h('b', null, name), text ? h('small', null, text) : null), h('input', { type: 'checkbox', role: 'switch', checked: this.set[k], key: `set-${k}`, on: { change: () => { this.set[k] = !this.set[k]; this.applySettings(); this.changed(); } } }));
    body.append(h('div', { class: 'ie-switches' }, sw('sound', t.sound), sw('music', t.music), sw('motion', t.motion), sw('cycle', t.cycle), sw('battery', t.battery, t.batteryText), sw('large', t.large)));
    if (Walk.able()) body.append(h('div', { class: 'ie-switches' }, h('label', { class: 'ie-switch' }, h('span', null, x.ctl.invert), h('input', { type: 'checkbox', role: 'switch', key: 'set-invert', checked: this.set.invert, on: { change: (e: Event) => { this.set.invert = (e.target as HTMLInputElement).checked; this.applySettings(); } } }))));
    if (Walk.able()) body.append(h('section', null, h('h3', null, x.walk.turn), h('div', { class: 'ie-steps', role: 'radiogroup', 'aria-label': x.walk.turn }, ([[0.6, x.walk.slow], [1, x.walk.mid], [1.6, x.walk.fast]] as const).map(([v, name]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(this.set.turn === v), key: `turn-${v}`, on: { click: () => { this.set.turn = v; this.applySettings(); this.changed(); } } }, name)))));
    body.append(h('section', null, h('h3', null, t.language), this.$<HTMLTemplateElement>('template[data-langs]').content.cloneNode(true) as DocumentFragment as unknown as Node));
    const when = h('p', { class: 'ie-note' }); live.push(() => { const ago = (Date.now() - this.lastSave) / 1000; const q = !this.canSave ? t.noSave : ago < 5 ? t.justNow : this.f(t.saved, { t: span(ago, x.units) }); if (when.textContent !== q) when.textContent = q; });
    const ask = (k: typeof this.asking) => () => { this.asking = this.asking === k ? null : k; this.note = ''; this.changed(); };
    const game = h('section', null, h('h3', null, t.game), when, h('div', { class: 'ie-pair' }, h('button', { type: 'button', class: 'ie-plain', key: 'exp', 'aria-expanded': String(this.asking === 'export'), on: { click: ask('export') } }, t.export), h('button', { type: 'button', class: 'ie-plain', key: 'imp', 'aria-expanded': String(this.asking === 'import'), on: { click: ask('import') } }, t.import)));
    if (this.asking === 'export') {
      this.store(); const text = serialize(this.s), area = h('textarea', { readonly: true, rows: 4, dir: 'ltr', 'aria-label': t.game, on: { focus: () => area.select() } }, text);
      game.append(area, h('div', { class: 'ie-pair' }, h('button', { type: 'button', class: 'ie-buy', key: 'copy', on: { click: async (e) => { const b = e.currentTarget as HTMLElement; area.select(); try { await navigator.clipboard.writeText(text); b.textContent = t.copied; } catch { area.focus(); } } } }, t.copy), h('button', { type: 'button', class: 'ie-plain', key: 'file', on: { click: () => { const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/plain' })), download: `industrial-empire-${new Date().toISOString().slice(0, 10)}.txt` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); } } }, t.file)));
    }
    if (this.asking === 'import') {
      const area = h('textarea', { rows: 4, dir: 'ltr', 'aria-label': t.paste, key: 'area' }), err = h('p', { class: 'ie-error', role: 'alert' });
      const file = h('input', { type: 'file', accept: '.txt,text/plain', class: 'sr', tabindex: '-1', 'aria-hidden': 'true', on: { change: async () => { const q = file.files?.[0]; if (q) area.value = q.size > 4e5 ? 'x' : await q.text(); } } });
      game.append(h('p', { class: 'ie-note' }, t.paste), area, file, err, h('div', { class: 'ie-pair' }, h('button', { type: 'button', class: 'ie-buy', key: 'load', on: { click: () => { try { const now = Date.now(), s = parse(area.value, now); s.seen = s.high = now; this.s = s; this.asking = null; this.income = 0; this.r = step(this.s, 0.01); this.store(); this.store(); this.begin(); this.sound.play('order'); this.changed(); } catch (e) { err.textContent = t.bad[e instanceof SaveError ? e.reason : 'format']; this.sound.play('no'); } } } }, t.load), h('button', { type: 'button', class: 'ie-plain', key: 'choose', on: { click: () => file.click() } }, t.choose)), h('p', { class: 'ie-note' }, t.loadText));
    }
    const lost = rescued(localStore); if (lost) game.append(h('details', { class: 'ie-more' }, h('summary', { key: 'lost' }, t.rescued), h('textarea', { readonly: true, rows: 3, dir: 'ltr', 'aria-label': t.rescued }, lost)));
    body.append(game);
    const wipe = h('section', null);
    if (this.asking !== 'reset') wipe.append(h('button', { type: 'button', class: 'ie-link', key: 'reset', on: { click: ask('reset') } }, t.reset));
    else {
      const word = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', key: 'word', 'aria-label': this.f(t.resetText, { w: t.resetWord }) }), go = h('button', { type: 'button', class: 'ie-danger', key: 'wipe', 'aria-disabled': 'true', on: { click: () => { if (go.getAttribute('aria-disabled') === 'true') return; erase(localStore); this.s = newState(Date.now()); this.r = step(this.s, 0.01); this.income = 0; this.asking = null; this.close(); this.begin(); this.store(); this.store(); this.changed(); } } }, t.resetDo);
      word.addEventListener('input', () => go.setAttribute('aria-disabled', String(word.value.trim().toLocaleUpperCase() !== t.resetWord.toLocaleUpperCase())));
      wipe.append(h('h3', null, t.reset), h('p', null, this.f(t.resetText, { w: t.resetWord })), word, h('div', { class: 'ie-pair' }, go, h('button', { type: 'button', class: 'ie-plain', key: 'no', on: { click: ask(null) } }, t.cancel)));
    }
    body.append(wipe, h('p', { class: 'ie-note' }, t.about), h('p', { class: 'ie-note' }, t.credits), this.$<HTMLTemplateElement>('template[data-about]').content.cloneNode(true) as DocumentFragment as unknown as Node);
    live.forEach((f) => f());
    return { title: t.title, body, live: () => live.forEach((f) => f()) };
  }

  private wire(): void {
    const { root } = this;
    root.addEventListener('click', (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!el) return;
      const tool = el.dataset.tool as PanelId | undefined;
      if (tool) { if (this.openId === tool) this.close(); else { this.open(tool); if (tools.includes(tool)) this.sound.play('clink'); } }
      else if ('close' in el.dataset) this.close(); else if ('goal' in el.dataset) this.follow(); else if ('sell' in el.dataset) this.sell(); else if ('lgo' in el.dataset) this.enter(null); else if ('lstay' in el.dataset) { skipLesson(this.s); this.lessonKey = ''; this.teach(); this.refresh(false); } else if ('give' in el.dataset) this.give(); else if ('lskip' in el.dataset && this.root.hasAttribute('data-camp')) { this.small = !this.small; this.lessonKey = ''; this.lessonCard(); } else if ('lskip' in el.dataset) this.dialog(this.x.tut.skip, [], [[this.x.tut.skip, () => { skipLesson(this.s, true); this.store(); this.refresh(true); }], [this.x.set.cancel, () => {}]]);
      else if ('mode' in el.dataset) { if (this.foot) this.leave(); else this.enter(this.scene.selected); } else if (el.dataset.zoom === 'in') this.scene.cam.step(1.35); else if (el.dataset.zoom === 'out') this.scene.cam.step(1 / 1.35); else if (el.dataset.zoom === 'home') this.scene.focus('sawmill', 1);
    });
    // Sound only wakes up after a gesture, even if it was on last time.
    const wake = () => { if (this.set.sound || this.set.music) this.sound.set(this.set.sound, this.set.music); }; addEventListener('pointerdown', wake, { once: true }); addEventListener('keydown', wake, { once: true });
    addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !this.foot && !e.repeat && !e.ctrlKey && !e.metaKey && Walk.able() && !(e.target as HTMLElement).closest?.('input, textarea, dialog')) this.enter(this.scene.selected); if (e.key === 'Escape' && this.openId && !document.querySelector('dialog[open]')) this.close(); });
    document.addEventListener('visibilitychange', () => { this.hidden = document.hidden; if (this.hidden) { this.tick(); this.store(); this.still(); this.sound.sleep(true); } else if (!this.paused) { this.tick(); this.live(); this.sound.sleep(false); } });
    addEventListener('pagehide', () => this.store());
    addEventListener('pageshow', (e) => { if (e.persisted) { this.own(); this.tick(); } });
    addEventListener('storage', (e) => { 
      if (e.key === OWNER && e.newValue && e.newValue !== this.tab) this.yield();
      // The tab that steps back saves its last seconds: this one picks them up.
      else if (!this.paused && e.newValue && e.key !== OWNER && e.key !== SETTINGS && e.key?.startsWith('iris:industrial-empire:') && performance.now() - this.ownedAt < 3000) {
        const last = load(localStore, Date.now()).state; if (last.stats.played > this.s.stats.played || last.high > this.s.high - 5000 && last.money !== this.s.money) { this.s = last; elapsed(this.s, Date.now()); this.changed(); }
      }
    });
    new ResizeObserver(() => this.inset()).observe(this.$('.ie-sheet')); addEventListener('resize', () => this.inset());
  }

  /** For the tests: the same view of the game that the person has, in numbers. */
  inspect(): { state: State; frame: number; trucks: number; links: number; foot: boolean; walk: Walk | null; screen: (id: BuildingId) => [number, number] } {
    return { foot: this.foot, walk: this.walk, state: this.s, frame: this.foot ? this.walk!.cost : this.scene.cost, trucks: truckCount(this.s), links: links.filter((l) => this.s.links.includes(l.id)).length, screen: (id) => this.scene.where(id) };
  }
}
/** Storage that may be blocked: the game goes on, and says it can't be saved. */
const localStore = { getItem: (k: string) => localStorage.getItem(k), setItem: (k: string, v: string) => localStorage.setItem(k, v), removeItem: (k: string) => localStorage.removeItem(k) };
