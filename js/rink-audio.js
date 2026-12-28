import { EffectLoop, PICK } from './audio-effects.js';
import { BANK, HALL, RATE, bank, hallResponse } from './rink-voices.js';

// js/rink-audio.js
// The ice rink's Web Audio (what is to be heard decides js/rink-atmosphere.js): a fixed set of running loops whose
// loudness, pitch and side follow the play (the blades near the puck, the spray of a stop, the puck's sliding, the crowd's
// murmur, roar and applause, the wind on the pond), and single sounds of a few nodes each, SHOTS of them at once at most
// (the stands' counted by themselves: a chant takes no body check its sound).
// A hall has its echo (one convolver, a response made here), the pond has none. Everything goes to the city's mix and is
// gone with dispose().

const SHOTS = { ice: 14, stands: 10 }, SHOTS_PHONE = { ice: 8, stands: 6 };
/** The parts beside each other, measured against the goal horn (rinkSound 'horn', -24 dB over 100 ms): nothing is louder, the
 *  resting hall lies 10 dB under it. wet: the echo, crowdWet: the stands' share in it */
const MIX = { ice: 1, crowd: 0.2, wet: 0.55, crowdWet: 0.4, murmur: 0.92, roar: 1.15, applause: 1.8, blade: 0.22 };
// Seconds in ice-hockey.mp3. Each sound follows its own event, with the rest of the rink still live.
const ICE_CUES = {
  shot: [3.93, 0.63, 0.85], pass: [8.31, 0.18, 1.05], stop: [6.57, 0.86, 0.65]
};
/** The hits that have a file of their own: its name, how loud `k` 0..1 hard, which of its takes */
const HITS = {
  boards: (k) => ['hockey-boards', 0.2 + 0.3 * k, k < 0.6 ? PICK.light : PICK.hard], glass: (k) => ['hockey-boards', 0.2 + 0.3 * k, k < 0.6 ? PICK.light : PICK.hard],
  check: (k) => ['hockey-check', 0.45 * k], post: (k) => ['hockey-post', 0.44 * k], pads: (k) => ['hockey-save', 0.5 * k, PICK.pads], glove: (k) => ['hockey-save', 0.5 * k, PICK.glove]
};
// What the hall wants at any moment; a phone does without the drums and the boos
const HALL_FILES = ['stadium-murmur', 'stadium-roar', 'stadium-goal', 'stadium-ooh', 'applause-big', 'goal-horn', 'referee-whistle', 'hockey-boards', 'hockey-check', 'hockey-post', 'hockey-save', 'skate-glide'];
const HALL_MORE = ['stadium-boo', 'fan-drums', 'clap-rhythm'];
// How loud the stands' files are at the full (the stands themselves: MIX.crowd)
const STANDS = { murmur: 1.5, roar: 1.35, goal: 2.4, win: 3.6, ooh: 1.6, boo: 1.5, 'fan-drums': 1.2, 'clap-rhythm': 1.9 };
const BUILD_MS = 2.5, BUILD_MS_PHONE = 1.5; // of a frame at most for making the crowd's voices

/** A parameter that goes gently to a value, told only when the value has changed */
class Glide {
  constructor(param, tau) { this.param = param; this.tau = tau; this.v = param.value; }
  to(v, now, tau = this.tau) { if (Math.abs(v - this.v) <= 0.012 * Math.max(Math.abs(v), Math.abs(this.v)) || !Number.isFinite(v)) return; this.v = v; this.param.setTargetAtTime(v, now, tau); }
}

export class RinkAudio {
  /** audio: the run's MissionAudio (js/missions-fx.js); blades: how many skaters are heard at once */
  constructor(audio, { hall, mobile = false, blades = 4 }) {
    Object.assign(this, { audio, hall, mobile, blades, on: false, dead: false, shots: { ice: 0, stands: 0 }, buffers: {}, loops: {}, sources: [], nodes: [] });
  }
  get live() { return !this.dead && !!this.audio?.live; }
  get ctx() { return this.audio.audio.context; }

  /** The running part, made when the sound is first on; false while there is nothing to play on */
  init() {
    if (!this.live) return false;
    if (this.on) return true;
    this.on = true;
    const c = this.ctx;
    const gain = (v, to) => { const g = this.keep(c.createGain()); g.gain.value = v; if (to) g.connect(to); return g; };
    this.out = gain(1, this.audio.audio.mix);
    // (`ice`: what happens on it, and the hall's own loudspeakers; `stands`: the people, taken back while the speaker talks)
    this.ice = gain(MIX.ice, this.out); this.stands = gain(MIX.crowd, this.out);
    if (this.hall) {
      const verb = this.keep(c.createConvolver()), ir = hallResponse(c.sampleRate, this.mobile ? 0.7 : 1.5, this.mobile ? 1 : 2), b = c.createBuffer(ir.length, ir[0].length, c.sampleRate);
      ir.forEach((d, i) => b.copyToChannel(d, i));
      verb.buffer = b;
      const wet = gain(MIX.wet, this.out); verb.connect(wet);
      this.ice.connect(verb); this.stands.connect(gain(MIX.crowdWet, verb));
    }
    if (this.hall) {
      this.audio.audio.effects.get('ice-hockey');
      const audio = this.audio.audio, fx = audio.effects;
      this.letGo = fx.hold?.(...HALL_FILES, ...(this.mobile ? [] : HALL_MORE));
      this.crowdLoops = { murmur: new EffectLoop(audio, 'stadium-murmur', { output: this.stands }), roar: new EffectLoop(audio, 'stadium-roar', { output: this.stands }) };
      this.skates = new EffectLoop(audio, 'skate-glide', { output: this.ice });
    }
    this.duck = new Glide(this.stands.gain, 0.25);
    // one noise for all the blades: each hears another band of it
    const noise = this.audio._noiseSource(); noise.start(0, Math.random()); this.sources.push(noise);
    const band = (type, hz, q, tau) => {
      const f = this.keep(c.createBiquadFilter()), g = gain(0), p = this.keep(c.createStereoPanner());
      f.type = type; f.frequency.value = hz; f.Q.value = q;
      noise.connect(f).connect(g).connect(p).connect(this.ice);
      return { hz: new Glide(f.frequency, tau), gain: new Glide(g.gain, tau), pan: new Glide(p.pan, 0.08) };
    };
    this.keep(noise);
    this.blade = Array.from({ length: this.blades }, () => band('bandpass', 3000, 0.9, 0.018));
    this.under = band('bandpass', 380, 0.8, 0.04); // (the weight on the ice under the player's own man)
    this.spray = band('highpass', 2600, 0.4, 0.03);
    this.slide = band('bandpass', 900, 1.6, 0.03);
    if (!this.hall) this.wind = band('lowpass', 320, 0.6, 0.7);
    this.making = bank(this.hall ? HALL : BANK, { share: this.mobile ? 0.4 : 1, stereo: !this.mobile });
    return true;
  }
  keep(node) { this.nodes.push(node); return node; }

  /** Makes some more of the crowd, a moment a frame, and starts its loops as they are ready */
  build() {
    if (!this.making) return;
    const until = performance.now() + (this.mobile ? BUILD_MS_PHONE : BUILD_MS);
    do {
      const { value: s, done } = this.making.next();
      if (done) { this.making = null; return; }
      if (!s) continue;
      const b = this.ctx.createBuffer(s.channels.length, s.channels[0].length, RATE);
      s.channels.forEach((d, i) => b.copyToChannel(d, i));
      this.buffers[s.name] = b;
      if (s.loop) this.loop(s.name, b);
    } while (performance.now() < until);
  }
  loop(name, buffer) {
    const c = this.ctx, g = this.keep(c.createGain()), L = this.loops[name] = { rates: [] };
    g.gain.value = 0;
    let to = g;
    if (name === 'murmur') { const f = this.keep(c.createBiquadFilter()); f.type = 'lowpass'; f.frequency.value = 1400; f.connect(g); to = f; L.hz = new Glide(f.frequency, 0.3); }
    g.connect(this.stands);
    L.gain = new Glide(g.gain, 0.12);
    // (the talk twice, one a little slower: it does not come round for minutes)
    for (const rate of name === 'murmur' && !this.mobile ? [1, 0.93] : [1]) {
      const s = this.keep(c.createBufferSource()); s.buffer = buffer; s.loop = true; s.playbackRate.value = rate;
      s.connect(to); s.start(0, Math.random() * buffer.duration); this.sources.push(s); L.rates.push({ rate, glide: new Glide(s.playbackRate, 0.4) });
    }
  }

  /** One frame: `ice` (IceMix) or null (nothing on the ice is heard), `crowd` (CrowdMood) */
  frame(ice, crowd, talking) {
    if (!this.init()) return;
    this.build();
    const now = this.ctx.currentTime;
    for (let i = 0; i < this.blade.length; i++) {
      const b = this.blade[i], v = ice?.voices[i];
      b.gain.to(v ? v.level * MIX.blade : 0, now);
      if (v && v.level > 0.002) { b.hz.to(v.hz, now); b.pan.to(v.pan, now); }
    }
    const skates = this.skates?.set(ice ? Math.max(0.005, 0.26 * Math.min(1, ice.under * 1.6)) : 0, 0.9 + 0.25 * (ice?.under || 0));
    this.under.gain.to(ice ? ice.under * (skates ? 0.08 : 0.16) : 0, now);
    // A single scrape on a hard stop. A turn held across many frames must not retrigger it.
    if (this.hall && ice?.spray > 0.32 && !this.braking && now >= (this.nextStop || 0)) {
      this.braking = true;
      if (this.cue('stop', ice.spray, ice.sprayPan, 1)) this.nextStop = now + 0.85;
    }
    if (!ice || ice.spray < 0.12) this.braking = false;
    this.spray.gain.to(ice ? ice.spray * (this.nextStop > now ? 0.09 : 0.24) : 0, now); if (ice) this.spray.pan.to(ice.sprayPan, now);
    this.slide.gain.to(ice ? ice.slide * 0.22 : 0, now); if (ice) { this.slide.hz.to(ice.slideHz, now); this.slide.pan.to(ice.slidePan, now); }
    this.duck.to(MIX.crowd * (talking ? 0.6 : 1), now);
    if (this.wind) { this.wind.gain.to(0.05 + 0.13 * crowd.gust, now); this.wind.hz.to(240 + 260 * crowd.gust, now); }
    const { murmur, roar, applause } = this.loops, burst = this.round && !this.round.over, L = this.crowdLoops;
    // (the recorded hall instead of the computed one, once it is there; under a burst of joy the roar steps back)
    const talk = L?.murmur.set(STANDS.murmur * crowd.murmur * (1 - 0.5 * crowd.roar), 1 + 0.03 * crowd.tension), shouts = L?.roar.set(STANDS.roar * crowd.roar * (burst ? 0.5 : 1), 0.98 + 0.05 * crowd.tension) || (talk && crowd.roar < 0.02);
    if (murmur) { murmur.gain.to(talk ? 0 : crowd.murmur * MIX.murmur, now); murmur.hz.to(1100 + 3800 * crowd.tension, now); for (const r of murmur.rates) r.glide.to(r.rate * (1 + 0.09 * crowd.tension), now); }
    if (roar) { roar.gain.to(shouts ? 0 : crowd.roar * MIX.roar, now); roar.rates[0].glide.to(0.94 + 0.12 * crowd.tension, now); }
    // The long round follows a home goal or win. The short reactions still follow the crowd model.
    if (this.hall && crowd.clapS > 6 && crowd.clapS > (this.lastClap || 0) && (!this.round || this.round.over)) {
      const fx = this.audio.audio.effects, won = crowd.clapS > 12;
      this.round = fx.play(won ? 'applause-big' : 'stadium-goal', won ? STANDS.win : STANDS.goal, this.stands) || fx.play('applause', 3.6, this.stands);
    }
    this.lastClap = crowd.clapS;
    if (!crowd.clapS && this.round) { this.round.stop(0.6); this.round = null; }
    if (applause) applause.gain.to(crowd.applause * MIX.applause * (this.round && !this.round.over ? 0.28 : 1), now);
  }

  // --- Single sounds ---------------------------------------------------------------------------------------------------
  room(cost = 1, where = 'ice') { return this.init() && this.shots[where] + cost <= (this.mobile ? SHOTS_PHONE : SHOTS)[where]; }
  start(src, chain, until, where = 'ice') {
    this.shots[where]++;
    src.onended = () => { src.onended = null; this.shots[where]--; for (const n of [src, ...chain]) n.disconnect(); };
    let from = src;
    for (const n of chain) { from.connect(n); from = n; }
    from.connect(this[where]);
    src.stop(until);
  }
  envelope(v, at, attack, s) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + s); return g; }
  /** One of the crowd's sounds at the context's time `at` */
  play(name, v = 1, { at = 0, rate = 1, pan = 0 } = {}) {
    if (this.hall && name === 'groan' && this.audio.take?.('stadium-ooh', STANDS.ooh * v, { out: this.stands, rate })) return;
    if (this.hall && name === 'boo' && !this.mobile) { if (this.boos && !this.boos.over) return; this.boos = this.audio.audio.effects.play('stadium-boo', STANDS.boo * v, this.stands); if (this.boos) return; }
    if (!this.buffers[name] || v < 0.005 || !this.room(1, 'stands')) return;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), t = Math.max(at, c.currentTime);
    s.buffer = this.buffers[name]; s.playbackRate.value = rate; g.gain.value = v; p.pan.value = pan;
    s.start(t);
    this.start(s, [g, p], t + s.buffer.duration / rate + 0.02, 'stands');
  }
  burst(v, s, type, hz, q, pan, { at = 0, hz1 = 0, attack = 0.0015 } = {}) {
    if (!this.room()) return;
    const c = this.ctx, t = c.currentTime + at, src = this.audio._noiseSource(), f = c.createBiquadFilter(), p = c.createStereoPanner();
    f.type = type; f.frequency.setValueAtTime(hz, t); if (hz1) f.frequency.exponentialRampToValueAtTime(hz1, t + s); f.Q.value = q; p.pan.value = pan;
    src.start(t, Math.random() * 1.9);
    this.start(src, [f, this.envelope(v, t, attack, s), p], t + s + 0.03);
  }
  ping(v, s, hz, pan, { at = 0, hz1 = 0, attack = 0.0015, type = 'sine', wave = null } = {}) {
    if (!this.room()) return;
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), p = c.createStereoPanner();
    if (wave) o.setPeriodicWave(wave); else o.type = type;
    o.frequency.setValueAtTime(hz, t); if (hz1) o.frequency.exponentialRampToValueAtTime(hz1, t + s); p.pan.value = pan;
    o.start(t);
    this.start(o, [this.envelope(v, t, attack, s), p], t + s + 0.03);
  }

  /** The fans' drum and hands for eight seconds; null: not there, then the computed ones */
  fans() {
    if (this.mobile || !this.on) return null;
    const drums = Math.random() < 0.65, name = drums ? 'fan-drums' : 'clap-rhythm';
    return this.audio.audio.effects.play(name, STANDS[name], this.stands, { times: drums ? 1 : 2 });
  }

  cue(kind, k, pan, rate) {
    if (!this.room()) return false;
    const fx = this.audio.audio.effects, own = HITS[kind]?.(k), buffer = fx.get(own ? own[0] : 'ice-hockey');
    if (!buffer) return false;
    const take = own && fx.take(own[0], own[2]), [from, length, level] = own ? [take[0], take[1] - take[0], own[1]] : ICE_CUES[kind];
    if (own) k = 1;
    const c = this.ctx, at = c.currentTime, end = at + length / rate;
    const src = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner();
    src.buffer = buffer; src.playbackRate.value = rate; p.pan.value = pan;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(k * level, at + 0.004);
    g.gain.setValueAtTime(k * level, end - 0.06);
    g.gain.linearRampToValueAtTime(0, end);
    src.start(at, from);
    this.start(src, [g, p], end);
    return true;
  }
  reset() {
    this.round?.stop();
    this.lastClap = this.nextStop = 0;
    this.braking = false;
  }

  /** What hits what, `k` 0..1 hard, from the side `pan` */
  hit(kind, k = 1, pan = 0) {
    if (!this.room()) return;
    const j = 0.94 + 0.12 * Math.random(); // (no two the same)
    if (this.hall && HITS[kind] && this.cue(kind, k, pan, j)) return;
    if (kind === 'check') { this.hit('body', k, pan); this.hit('glass', 0.9 * k, pan); return; }
    if (this.hall && (kind === 'shot' || kind === 'pass') && this.cue(kind, kind === 'shot' ? 0.4 + 0.6 * k : k, pan, j)) return;
    if (!this.room(2)) return;
    switch (kind) {
      // the blade through the ice into the puck: the crack, the shaft's spring, on a slapshot the slap before it
      case 'shot': this.burst(0.24 + 0.34 * k, 0.05, 'bandpass', 2300 * j, 0.8, pan); this.ping(0.12 + 0.22 * k, 0.09, 430 * j, pan, { hz1: 260 }); if (k > 0.45) this.burst(0.5 * k, 0.13, 'lowpass', 620, 0.8, pan); break;
      case 'pass': this.burst(0.3 * k, 0.028, 'bandpass', 1900 * j, 1.1, pan); this.ping(0.16 * k, 0.05, 760 * j, pan, { hz1: 520 }); break;
      case 'take': this.burst(0.2 * k, 0.03, 'bandpass', 1300 * j, 1.2, pan); this.ping(0.13 * k, 0.06, 520 * j, pan, { hz1: 390 }); break;
      case 'tap': this.burst(0.16 * k, 0.02, 'bandpass', 2500 * j, 1.4, pan); this.ping(0.06 * k, 0.03, 980 * j, pan); break;
      case 'sticks': for (let i = 0; i < 3; i++) this.burst((0.34 - 0.08 * i) * k, 0.03, 'bandpass', (1500 + 700 * Math.random()), 1.6, pan, { at: i * (0.03 + 0.03 * Math.random()) }); break;
      // the boards: a hollow boom behind the knock
      case 'boards': this.burst(0.34 * k, 0.04, 'bandpass', 1250 * j, 0.9, pan); this.ping(0.31 * k, 0.24, 128 * j, pan, { hz1: 84 }); this.burst(0.24 * k, 0.16, 'lowpass', 420, 1, pan); break;
      // the glass: it rattles in its frame
      case 'glass': this.ping(0.24 * k, 0.3, 172 * j, pan, { hz1: 120 }); for (let i = 0; i < 3; i++) this.burst((0.24 - 0.06 * i) * k, 0.05, 'bandpass', 2700 * j, 2.2, pan, { at: i * 0.042 }); break;
      case 'body': this.burst(0.4 * k, 0.16, 'lowpass', 340, 0.9, pan); this.ping(0.36 * k, 0.2, 96 * j, pan, { hz1: 58 }); break;
      case 'post': this.burst(0.2 * k, 0.02, 'highpass', 3000, 0.7, pan); for (const [f, v, s] of [[1870, 0.14, 0.9], [2963, 0.1, 0.6], [4310, 0.045, 0.3]]) this.ping(v * k, s, f * j, pan); break;
      case 'boots': this.burst(0.3 * k, 0.1, 'lowpass', 520, 0.9, pan); break;
      case 'pads': this.burst(0.5 * k, 0.13, 'lowpass', 460, 1, pan); this.ping(0.24 * k, 0.12, 118 * j, pan, { hz1: 76 }); break;
      case 'glove': this.burst(0.42 * k, 0.05, 'bandpass', 950 * j, 0.9, pan); this.burst(0.25 * k, 0.09, 'lowpass', 500, 1, pan); break;
      case 'net': this.burst(0.15 * k, 0.24, 'bandpass', 1500, 0.6, pan, { attack: 0.02, hz1: 700 }); break;
      case 'drop': this.burst(0.2 * k, 0.025, 'bandpass', 1500 * j, 1.4, pan); this.ping(0.14 * k, 0.05, 640, pan); this.burst(0.1 * k, 0.02, 'bandpass', 1700, 1.4, pan, { at: 0.07 }); break;
      default:
    }
  }
  /** The loudspeakers' two notes before somebody speaks */
  gong() { this.ping(0.1, 0.9, 659.3, 0, { attack: 0.006 }); this.ping(0.03, 0.5, 1318.5, 0, { attack: 0.006 }); this.ping(0.11, 1.3, 523.3, 0, { at: 0.38, attack: 0.006 }); this.ping(0.03, 0.7, 1046.5, 0, { at: 0.38, attack: 0.006 }); }
  /** The hall's organ: [[s from now, s long, Hz], …], a few notes of its own */
  organ(notes, v = 0.05) {
    if (!this.room(notes.length)) return;
    // (drawbars: the ground tone, the octaves, the fifth over them)
    this.wave ||= this.ctx.createPeriodicWave(new Float32Array([0, 1, 0.7, 0.5, 0.35, 0, 0.22, 0, 0.18]), new Float32Array(9));
    const c = this.ctx;
    for (const [at, s, hz] of notes) {
      const t = c.currentTime + 0.02 + at, o = c.createOscillator(), g = c.createGain();
      o.setPeriodicWave(this.wave); o.frequency.value = hz;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.setValueAtTime(v, t + Math.max(0.02, s - 0.05)); g.gain.linearRampToValueAtTime(0, t + s);
      o.start(t);
      this.start(o, [g], t + s + 0.02);
    }
  }

  dispose() {
    if (this.dead) return;
    this.reset();
    this.dead = true; this.making = null;
    for (const l of [this.crowdLoops?.murmur, this.crowdLoops?.roar, this.skates]) l?.stop();
    this.letGo?.();
    for (const s of this.sources) { try { s.stop(); } catch { /* it never ran */ } }
    for (const n of this.nodes) n.disconnect();
    this.sources.length = this.nodes.length = 0; this.buffers = {}; this.loops = {}; this.blade = [];
  }
}
