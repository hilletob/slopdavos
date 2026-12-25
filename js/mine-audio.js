// js/mine-audio.js
// The Silberberg's sounds (js/missions-mine*.js), made with Web Audio on the city's mix: everything goes through a cave's
// echo. Single sounds (a blow, a stone, the blast, a knock from somewhere) and loops that swell and fade (`loop`): the
// mountain's hum, its rumble, a burning fuse, water, the cart on its rails. Silent and free while the sound is off.

const LOOPS = {
  hum: { type: 'lowpass', f: 180, base: 0.05 }, rumble: { type: 'lowpass', f: 130 }, fuse: { type: 'highpass', f: 3600 }, water: { type: 'bandpass', f: 620, q: 0.5 },
  roll: { type: 'bandpass', f: 340, q: 0.6 }, brake: { type: 'bandpass', f: 2900, q: 9 }, wheel: { type: 'bandpass', f: 420, q: 0.7 }
};

export class MineAudio {
  constructor(audio) { this.audio = audio; this.nextDrip = 1; this.loops = {}; }
  get live() { const a = this.audio; return !!(a && a.enabled && a.context && a.context.state === 'running' && a.mix); }
  init() {
    if (this.out || !this.live) return !!this.out && this.live;
    const ctx = this.audio.context, rate = ctx.sampleRate;
    this.out = ctx.createGain(); this.out.gain.value = 0.75; this.out.connect(this.audio.mix);
    const n = Math.floor(rate * 1.9), ir = ctx.createBuffer(2, n, rate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 40; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
    this.verb = ctx.createConvolver(); this.verb.buffer = ir;
    const wet = ctx.createGain(), lp = ctx.createBiquadFilter(), dry = ctx.createGain();
    wet.gain.value = 0.5; lp.type = 'lowpass'; lp.frequency.value = 2600; dry.gain.value = 0.8;
    this.verb.connect(lp).connect(wet).connect(this.out); dry.connect(this.out);
    this.bus = ctx.createGain(); this.bus.connect(dry); this.bus.connect(this.verb);
    const nb = Math.floor(rate * 1.3), d = (this.noise = ctx.createBuffer(1, nb, rate)).getChannelData(0);
    for (let i = 0; i < nb; i++) d[i] = Math.random() * 2 - 1;
    for (const [id, o] of Object.entries(LOOPS)) {
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = this.noise; src.loop = true; src.playbackRate.value = 0.8 + Math.random() * 0.4; f.type = o.type; f.frequency.value = o.f; if (o.q) f.Q.value = o.q; g.gain.value = o.base || 0;
      src.connect(f).connect(g).connect(this.bus); src.start(); this.loops[id] = { src, f, g };
    }
    return true;
  }
  /** A loop's loudness (and, if given, its filter's Hz) from now on */
  loop(id, v, hz = 0) { const l = this.out && this.loops[id]; if (!l) return; const now = this.audio.context.currentTime; l.g.gain.setTargetAtTime(v, now, 0.09); if (hz) l.f.frequency.setTargetAtTime(hz, now, 0.09); }
  quiet() { for (const id in this.loops) this.loop(id, LOOPS[id].base || 0); }

  /** A burst of noise: at s from now, for s, `v` loud, through a filter at hz (falling to hz1) */
  burst({ at = 0, s = 0.2, v = 0.3, type = 'bandpass', hz = 1000, hz1 = 0, q = 0.8, pan = 0, attack = 0.003 } = {}) {
    if (!this.init()) return;
    const ctx = this.audio.context, now = ctx.currentTime + at, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner();
    src.buffer = this.noise; src.loop = true; f.type = type; f.frequency.setValueAtTime(hz, now); if (hz1) f.frequency.exponentialRampToValueAtTime(hz1, now + s); f.Q.value = q;
    g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(v, now + attack); g.gain.exponentialRampToValueAtTime(0.0001, now + s); p.pan.value = pan;
    src.connect(f).connect(g).connect(p).connect(this.bus); src.start(now, Math.random()); src.stop(now + s + 0.03);
  }
  tone({ at = 0, s = 0.2, v = 0.1, hz = 440, hz1 = 0, type = 'sine', pan = 0 } = {}) {
    if (!this.init()) return;
    const ctx = this.audio.context, now = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner();
    o.type = type; o.frequency.setValueAtTime(hz, now); if (hz1) o.frequency.exponentialRampToValueAtTime(hz1, now + s);
    g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(v, now + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, now + s); p.pan.value = pan;
    o.connect(g).connect(p).connect(this.bus); o.start(now); o.stop(now + s + 0.03);
  }
  drip(dt) { if (!this.init() || (this.nextDrip -= dt) > 0) return; this.nextDrip = 0.7 + Math.random() * 2.8; const f = 900 + Math.random() * 1400; this.tone({ hz: f, hz1: f * 1.9, s: 0.08, v: 0.05 + Math.random() * 0.05, pan: Math.random() * 1.6 - 0.8 }); }
  blast() { this.burst({ s: 2.6, v: 1.6, type: 'lowpass', hz: 900, hz1: 50, attack: 0.005 }); this.tone({ hz: 95, hz1: 26, s: 1.3, v: 0.9 }); for (let i = 0; i < 9; i++) this.stone(0.5 + Math.random() * 1.8, 0.16, Math.random() * 1.4 - 0.7); }
  stone(at = 0, v = 0.3, pan = 0) { this.burst({ at, s: 0.16, v, hz: 500 + Math.random() * 900, hz1: 220, pan }); this.tone({ at, hz: 130, hz1: 55, s: 0.16, v: v * 0.8, pan }); }
  slab() { this.burst({ s: 0.9, v: 1, type: 'lowpass', hz: 500, hz1: 60 }); this.tone({ hz: 70, hz1: 28, s: 0.7, v: 0.7 }); }
  quake(s = 2.6) { this.burst({ s, v: 0.95, type: 'lowpass', hz: 95, attack: 0.5 }); for (let i = 0; i < 6; i++) this.burst({ at: 0.5 + Math.random() * s * 0.7, s: 0.07, v: 0.2, hz: 900 + Math.random() * 1800, q: 2 }); }
  /** Timber giving way: a creak that climbs, then a crack */
  creak(v = 0.12) { for (let i = 0; i < 5; i++) this.tone({ at: i * 0.07, hz: 170 + i * 26 + Math.random() * 20, hz1: 240 + i * 30, s: 0.09, v, type: 'sawtooth' }); }
  crack() { this.burst({ s: 0.09, v: 0.7, hz: 1900, q: 0.7 }); this.burst({ at: 0.03, s: 0.25, v: 0.35, hz: 600 }); }
  strike(pan = 0) { this.burst({ s: 0.1, v: 0.4, hz: 2300 }); this.tone({ hz: 2700, s: 0.25, v: 0.1, pan }); this.tone({ hz: 4300, s: 0.2, v: 0.05, pan }); }
  pick(k = 0) { const f = 620 * 2 ** (Math.min(12, k) / 12); this.tone({ hz: f, s: 0.12, v: 0.12, type: 'triangle' }); this.burst({ s: 0.05, v: 0.12, hz: 3200 }); }
  silver() { [1319, 1760, 2349].forEach((hz, i) => this.tone({ at: i * 0.06, hz, s: 0.3, v: 0.09, type: 'triangle' })); }
  tip(n) { for (let i = 0; i < Math.min(9, n + 2); i++) this.burst({ at: i * 0.045 + Math.random() * 0.02, s: 0.12, v: 0.3, type: 'lowpass', hz: 700 + Math.random() * 700 }); [784, 988, 1175].forEach((hz, i) => this.tone({ at: 0.15 + i * 0.07, hz, s: 0.2, v: 0.08, type: 'triangle' })); }
  /** Someone knocking on rock, `v` 0..1 near, from the side `pan` */
  knock(v = 1, pan = 0, n = 1, far = false) { for (let i = 0; i < n; i++) { const at = i * 0.24; this.burst({ at, s: 0.09, v: 0.5 * v, hz: far ? 700 : 1700, pan }); this.tone({ at, hz: far ? 340 : 520, hz1: far ? 280 : 420, s: 0.16, v: 0.35 * v, pan, type: 'triangle' }); } }
  splash(v = 0.2) { this.burst({ s: 0.3, v, hz: 1100, hz1: 500, attack: 0.03 }); }
  good() { [784, 1175].forEach((hz, i) => this.tone({ at: i * 0.08, hz, s: 0.18, v: 0.1, type: 'triangle' })); }
  bad() { this.tone({ hz: 220, hz1: 150, s: 0.28, v: 0.14, type: 'triangle' }); }
  thud() { this.tone({ hz: 110, hz1: 45, s: 0.22, v: 0.5 }); this.burst({ s: 0.15, v: 0.35, type: 'lowpass', hz: 700 }); }
  whoosh(v = 0.3) { this.burst({ s: 0.5, v, hz: 420, hz1: 1300, attack: 0.18 }); }
  dispose() { for (const l of Object.values(this.loops)) try { l.src.stop(); } catch { /* (stopped) */ } this.loops = {}; this.out?.disconnect(); this.out = null; }
}
