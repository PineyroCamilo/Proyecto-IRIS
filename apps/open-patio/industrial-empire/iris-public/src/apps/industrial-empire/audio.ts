// Sound made on the spot with Web Audio: no files, nothing borrowed. It stays
// silent until the person turns it on, and sleeps when the page is hidden.
export type Cue = 'saw' | 'clink' | 'coin' | 'build' | 'grow' | 'hire' | 'idea' | 'order' | 'found' | 'no' | 'step' | 'tune' | 'plan' | 'horn' | 'crash' | 'purr' | 'meow' | 'ride' | 'feat' | 'cheer' | 'lesson';

export class Sound {
  private ctx: AudioContext | null = null;
  private fx!: GainNode;
  private band!: GainNode;
  private timer = 0;
  private beat = 0;
  private next = 0;
  private lastCue = 0;
  sounds = false;
  music = false;
  /** From 0 to 1: how much of the park is running. It sets the arrangement. */
  life = 0;

  /** Must be called from a tap or a key, as browsers ask. */
  set(sounds: boolean, music: boolean): void {
    this.sounds = sounds; this.music = music;
    if ((sounds || music) && !this.ctx) {
      const C = window.AudioContext; if (!C) return;
      const c = this.ctx = new C();
      const out = c.createDynamicsCompressor(); out.threshold.value = -18; out.connect(c.destination);
      this.fx = c.createGain(); this.fx.gain.value = 0.5; this.fx.connect(out);
      this.band = c.createGain(); this.band.gain.value = 0; this.band.connect(out);
      const room = c.createDelay(0.6), back = c.createGain(), soft = c.createBiquadFilter(); room.delayTime.value = 0.29; back.gain.value = 0.28; soft.type = 'lowpass'; soft.frequency.value = 1800; this.band.connect(room); room.connect(soft); soft.connect(back); back.connect(room); back.connect(out);
    }
    if (!this.ctx) return;
    if (sounds || music) void this.ctx.resume(); else void this.ctx.suspend();
    this.band.gain.setTargetAtTime(music ? 0.34 : 0, this.ctx.currentTime, 0.6);
    clearInterval(this.timer); this.timer = 0;
    if (music) { this.next = this.ctx.currentTime + 0.1; this.timer = window.setInterval(() => this.compose(), 120); }
  }
  sleep(hidden: boolean): void { if (this.ctx && (this.sounds || this.music)) void (hidden ? this.ctx.suspend() : this.ctx.resume()); }

  private tone(f: number, t: number, len: number, vol: number, type: OscillatorType, to: AudioNode, bend = 1): void {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (bend !== 1) o.frequency.exponentialRampToValueAtTime(f * bend, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(to); o.start(t); o.stop(t + len + 0.02);
  }
  private hiss(t: number, len: number, vol: number, freq: number, q: number, to: AudioNode): void {
    const c = this.ctx!, n = Math.ceil(c.sampleRate * len), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol; s.connect(f); f.connect(g); g.connect(to); s.start(t);
  }
  /** A wooden bar: the fundamental and the fourth harmonic, very short. */
  private bar(f: number, t: number, vol: number, to: AudioNode): void { this.tone(f, t, 0.5, vol, 'sine', to); this.tone(f * 3.98, t, 0.09, vol * 0.34, 'sine', to); }

  play(cue: Cue): void {
    if (!this.sounds || !this.ctx) return;
    const t = this.ctx.currentTime; if (t - this.lastCue < 0.045) return; this.lastCue = t;
    const { fx } = this, v = 0.94 + Math.random() * 0.12;
    switch (cue) {
      case 'saw': this.hiss(t, 0.13, 0.5, 2300 * v, 1.2, fx); this.tone(190 * v, t, 0.1, 0.34, 'triangle', fx, 0.7); break;
      case 'clink': this.tone(1250 * v, t, 0.24, 0.16, 'sine', fx); this.tone(2790 * v, t, 0.16, 0.1, 'sine', fx); break;
      case 'coin': this.tone(880, t, 0.1, 0.18, 'triangle', fx); this.tone(1318, t + 0.06, 0.26, 0.2, 'triangle', fx); break;
      case 'build': for (const d of [0, 0.11, 0.22]) { this.hiss(t + d, 0.06, 0.6, 900, 0.8, fx); this.tone(130, t + d, 0.1, 0.4, 'triangle', fx, 0.6); } this.bar(523, t + 0.34, 0.3, fx); break;
      case 'grow': [392, 523, 659, 784].forEach((f, i) => this.bar(f, t + i * 0.08, 0.28, fx)); break;
      case 'hire': this.bar(440, t, 0.26, fx); this.bar(587, t + 0.09, 0.26, fx); break;
      case 'idea': [659, 988, 1319].forEach((f, i) => this.tone(f, t + i * 0.07, 0.4, 0.14, 'sine', fx)); break;
      case 'order': [523, 659, 784, 1047].forEach((f, i) => this.bar(f, t + i * 0.1, 0.3, fx)); this.hiss(t + 0.4, 0.3, 0.1, 5200, 0.7, fx); break;
      case 'found': [262, 330, 392, 523, 659, 784].forEach((f, i) => { this.bar(f, t + i * 0.14, 0.32, fx); this.tone(f / 2, t + i * 0.14, 1.2, 0.12, 'triangle', fx); }); break;
      case 'step': this.hiss(t, 0.06, 0.1, 420 * v, 0.9, fx); this.tone(86 * v, t, 0.05, 0.08, 'sine', fx, 0.7); break;
      case 'tune': this.hiss(t, 0.5, 0.22, 1500, 0.6, fx); [330, 494, 659].forEach((f, i) => this.tone(f, t + 0.12 + i * 0.09, 0.4, 0.16, 'triangle', fx)); break;
      case 'plan': [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, t + i * 0.06, 0.45, 0.12, 'sine', fx)); break;
      case 'horn': this.tone(311, t, 0.34, 0.2, 'sawtooth', fx); this.tone(392, t, 0.34, 0.18, 'sawtooth', fx); break;
      case 'crash': this.hiss(t, 0.28, 0.7, 520 * v, 0.6, fx); this.tone(90, t, 0.2, 0.5, 'triangle', fx, 0.5); break;
      case 'purr': for (let i = 0; i < 22; i++) this.hiss(t + i * 0.045, 0.035, 0.16 + 0.08 * Math.sin(i * 0.5), 180, 1.4, fx); break;
      case 'meow': this.tone(620 * v, t, 0.16, 0.12, 'triangle', fx, 1.45); this.tone(890 * v, t + 0.13, 0.3, 0.12, 'triangle', fx, 0.62); break;
      case 'ride': this.hiss(t, 0.7, 0.2, 900, 0.5, fx); [392, 494, 587].forEach((f, i) => this.tone(f, t + i * 0.12, 0.5, 0.12, 'sine', fx)); break;
      case 'feat': [523, 659, 784, 1047, 1319].forEach((f, i) => this.bar(f, t + i * 0.075, 0.32, fx)); this.tone(262, t, 0.9, 0.16, 'triangle', fx); break;
      case 'cheer': for (let i = 0; i < 9; i++) this.hiss(t + i * 0.05 + Math.random() * 0.03, 0.09, 0.22, 1300 + Math.random() * 900, 2, fx); [523, 659, 784, 1047].forEach((f, i) => this.bar(f, t + i * 0.1, 0.3, fx)); break;
      case 'lesson': this.tone(988, t, 0.12, 0.16, 'triangle', fx); this.tone(1480, t + 0.07, 0.3, 0.18, 'triangle', fx); [523, 784, 1047].forEach((f, i) => this.bar(f, t + 0.14 + i * 0.07, 0.3, fx)); break;
      case 'no': this.tone(165, t, 0.12, 0.22, 'triangle', fx, 0.8); break;
    }
  }

  /** The right moment: one note of the scale higher for each hit in a row. */
  strike(streak: number): void {
    if (!this.sounds || !this.ctx) return; const t = this.ctx.currentTime, scale = [0, 2, 4, 7, 9], n = Math.min(19, streak - 1), f = 392 * 2 ** ((scale[n % 5]! + 12 * Math.floor(n / 5)) / 12);
    this.bar(f, t, 0.42, this.fx); this.tone(150, t, 0.09, 0.4, 'triangle', this.fx, 0.5); this.hiss(t, 0.05, 0.3, 3200, 1.4, this.fx);
  }
  private motor: { o: OscillatorNode; g: GainNode } | null = null;
  /** The engine follows the speed; null turns it off. */
  engine(v: number | null): void {
    const c = this.ctx; if (!c || !this.sounds || v === null) { if (this.motor) { const m = this.motor; this.motor = null; m.g.gain.setTargetAtTime(0, m.g.context.currentTime, 0.08); m.o.stop(m.g.context.currentTime + 0.5); } return; }
    if (!this.motor) { const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0; o.connect(f); f.connect(g); g.connect(this.fx); o.start(); this.motor = { o, g }; }
    const { o, g } = this.motor, gear = v < 1.6 ? v / 1.6 : v < 3.4 ? 0.45 + (v - 1.6) / 3.2 : 0.5 + (v - 3.4) / 4; o.frequency.setTargetAtTime(46 + gear * 62, c.currentTime, 0.05); g.gain.setTargetAtTime(0.1 + Math.min(0.1, v * 0.02), c.currentTime, 0.1);
  }

  /** Slow work song in a pentatonic scale; instruments join as the park grows. */
  private compose(): void {
    const c = this.ctx!; if (c.state !== 'running') { this.next = c.currentTime + 0.1; return; }
    const step = 60 / 84 / 2, roots = [0, 0, -4, -4, -7, -7, -5, -2], scale = [0, 2, 4, 7, 9, 12, 14, 16];
    const hz = (n: number) => 220 * 2 ** (n / 12);
    while (this.next < c.currentTime + 0.45) {
      const i = this.beat % 64, bar = Math.floor(i / 8), k = i % 8, root = roots[bar]!, t = this.next, chance = (n: number) => { const x = Math.sin((this.beat + 1) * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
      if (k === 0) { this.tone(hz(root - 12), t, 2.4, 0.3, 'triangle', this.band); this.tone(hz(root + 7 - 12), t, 2.4, 0.12, 'sine', this.band); }
      if (chance(1) < 0.42 + this.life * 0.2 || k === 0) this.bar(hz(root % 5 + scale[Math.floor(chance(2) * scale.length)]! + 12), t, 0.2 + chance(3) * 0.12, this.band);
      if (this.life > 0.15 && (k === 2 || k === 6)) this.hiss(t, 0.05, 0.16, 3400, 2, this.band);
      if (this.life > 0.35 && k % 4 === 0) this.tone(78, t, 0.16, 0.4, 'sine', this.band, 0.6);
      if (this.life > 0.6 && k === 5 && chance(4) < 0.7) { this.tone(1560, t, 0.3, 0.05, 'sine', this.band); this.tone(2340, t, 0.2, 0.03, 'sine', this.band); }
      this.next += step; this.beat++;
    }
  }
}
