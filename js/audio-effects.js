// Short recordings share the city's AudioContext and master volume. Request them close to use.
// A late download never plays a past event. Callers can use their original sounds in the meantime.
const BASE = new URL('../assets/sounds/effects/', import.meta.url);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smoothstep = (v, lo, hi) => { const k = clamp((v - lo) / (hi - lo), 0, 1); return k * k * (3 - 2 * k); };

/** The takes inside a file, [from, to) in seconds (assets/sounds/effects/README.md) */
export const CUES = {
  'snow-steps': [[0.12, 0.69], [0.91, 1.44], [1.82, 2.32], [2.73, 3.24], [3.58, 4.07], [4.49, 4.98], [5.36, 5.96]],
  'walk-asphalt': [[0.61, 0.99], [1.17, 1.57], [1.75, 2.13], [2.27, 2.66], [2.87, 3.22], [3.39, 3.79], [3.95, 4.34], [4.50, 4.91], [5.13, 5.46], [5.60, 5.96]],
  'run-asphalt': [0.17, 0.50, 0.82, 1.15, 1.48, 1.80, 2.11, 2.43, 2.75, 3.09, 3.40, 3.74, 4.05, 4.39, 4.71].map((t) => [t - 0.07, t + 0.2]),
  'cross-country-ski': [[1.22, 2.97], [3.01, 4.76]],
  'dog-bark': [[2.01, 2.69], [3.16, 3.90]],
  'car-horn': [[0.03, 0.37], [0.37, 0.87]],
  'steps-gravel': [[0, 0.42], [0.62, 1.06], [1.24, 1.71], [1.86, 2.35], [2.48, 2.97], [3.1, 3.59], [3.72, 4.22], [4.34, 4.84]],
  'steps-grass': [[0, 0.58], [0.72, 1.3], [1.44, 2.02], [2.16, 2.74], [2.88, 3.46], [3.6, 4.18], [4.32, 4.9], [5.04, 5.62]],
  'steps-wood': [[0, 0.45], [0.58, 1.03], [1.16, 1.61], [1.74, 2.19], [2.32, 2.77], [2.9, 3.35], [3.48, 3.93], [4.06, 4.51], [4.64, 5.09], [5.22, 5.67]]
};
export const DOUBLE_BARK = [0.21, 1.04], BLINK = { on: [0, 0.15], off: [0.3, 0.48] }, BUS_DOORS = { open: [0, 1.47], close: [1.82, 2.98] };
export const STRIDES = 1.75; // s: the two strides of a take of cross-country-ski

// These keep both channels: they play straight into the mix. All others stand somewhere in the world, where the panner
// makes the two sides, and one channel is half the memory (a phone sits at its limit: there the wind and the like (AIRY) too have only one).
const WIDE = new Set(['applause', 'ice-hockey', 'train-ride', 'police-radio', 'funicular-horn', 'ridge-wind', 'forest-birds', 'rain-roof', 'cablecar-hum']);
const AIRY = new Set(['ridge-wind', 'forest-birds', 'rain-roof', 'cablecar-hum']);
// Loops, and what else is long or belongs to one place: let go of again once nobody has asked for it for so many seconds
const LOOPS = new Set(['ridge-wind', 'alpine-cowbells', 'rescue-helicopter', 'police-siren', 'fire-engine-siren', 'fire-crackle', 'fire-hose', 'engine-petrol', 'engine-diesel', 'engine-electric', 'mtb-freehub',
  'ambulance-siren', 'engine-petrol-idle', 'engine-petrol-high', 'engine-diesel-idle', 'engine-diesel-high', 'engine-t3', 'quad-engine', 'snow-groomer', 'ski-glide', 'cablecar-hum',
  'forest-birds', 'mountain-stream', 'rain-roof', 'crowd-murmur', 'campfire', 'church-bells', 'avalanche-roar', 'steps-gravel', 'steps-grass', 'steps-wood']);
const KEEP = 120;

function toMono(context, buffer) {
  if (!(buffer.numberOfChannels > 1)) return buffer;
  const mono = context.createBuffer(1, buffer.length, buffer.sampleRate), out = mono.getChannelData(0), n = buffer.numberOfChannels;
  for (let c = 0; c < n; c++) { const d = buffer.getChannelData(c); for (let i = 0; i < out.length; i++) out[i] += d[i] / n; }
  return mono;
}

export class AudioEffects {
  constructor(audio) {
    this.audio = audio;
    this.buffers = new Map();
    this.pending = new Map();
    this.retry = new Map();
    this.active = new Set();
    this.used = new Map();
    this.last = new Map();
  }

  get live() {
    const a = this.audio;
    return a.enabled && !a.disposed && a.context?.state === 'running' && !document.hidden;
  }

  get(name) {
    if (!this.live) return null;
    const buffer = this.buffers.get(name);
    if (LOOPS.has(name)) this.used.set(name, performance.now());
    if (buffer) return buffer;
    if (!this.pending.has(name) && performance.now() >= (this.retry.get(name) || 0)) {
      this.pending.set(name, this.load(name));
    }
    return null;
  }

  loading(name) { return this.pending.has(name); }

  /** Drops the loops nobody plays any more */
  trim(now = performance.now()) {
    for (const [name, at] of this.used) if (now - at > KEEP * 1000) { this.buffers.delete(name); this.used.delete(name); }
  }

  /** A take of the file, never the same one twice running */
  take(name) {
    const list = CUES[name], n = list.length, was = this.last.get(name);
    let i = Math.floor(Math.random() * n);
    if (i === was) i = (i + 1) % n;
    this.last.set(name, i);
    return list[i];
  }

  async load(name) {
    const c = this.audio.context;
    try {
      const response = await fetch(new URL(name + '.mp3', BASE));
      if (!response.ok) throw new Error('Missing effect');
      let buffer = await c.decodeAudioData(await response.arrayBuffer());
      if (!WIDE.has(name) || (AIRY.has(name) && this.audio.limits?.motors <= 6)) buffer = toMono(c, buffer);
      if (!this.audio.disposed && c === this.audio.context) this.buffers.set(name, buffer);
    } catch {
      this.retry.set(name, performance.now() + 30000);
    } finally {
      this.pending.delete(name);
    }
  }

  // Same stop/over contract as Voices.say, including when the city silences a playing clip.
  // `cue`: only that take of it; `rate`: faster or slower; `after`: s from now (the whole file)
  play(name, level, output = this.audio.mix, { cue = null, rate = 1, after = 0 } = {}) {
    const buffer = this.get(name);
    if (!buffer) return null;
    const c = this.audio.context, src = c.createBufferSource(), gain = c.createGain();
    src.buffer = buffer;
    gain.gain.value = level;
    src.connect(gain).connect(output);
    const end = () => {
      v.over = true;
      this.active.delete(v);
      src.onended = null;
      src.disconnect(); gain.disconnect();
    };
    const v = { over: false, stop() { if (!v.over) { src.stop(); end(); } } };
    this.active.add(v);
    src.onended = end;
    if (rate !== 1) src.playbackRate.value = rate;
    if (cue) {
      const now = c.currentTime, s = (cue[1] - cue[0]) / rate;
      fadeCue(gain.gain, level, now, s);
      src.start(now, cue[0]);
      src.stop(now + s);
    } else if (after > 0) src.start(c.currentTime + after);
    else src.start();
    return v;
  }

  /** The whole file round and round, faded in: { over, src, gain, stop(seconds of the fade) }, null while it is not loaded */
  loop(name, output = this.audio.mix, onend = null) {
    const buffer = this.get(name);
    if (!buffer) return null;
    const c = this.audio.context, src = c.createBufferSource(), gain = c.createGain();
    src.buffer = buffer; src.loop = true;
    gain.gain.value = 0;
    src.connect(gain).connect(output);
    let gone = false;
    const free = () => { if (gone) return; gone = true; src.onended = null; src.disconnect(); gain.disconnect(); onend?.(); };
    const v = {
      over: false, src, gain,
      stop: (fade = 0) => {
        if (v.over) return;
        v.over = true;
        this.active.delete(v);
        const now = c.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0, now, fade / 3);
        src.stop(now + fade);
        if (fade) src.onended = free; else free();
      }
    };
    this.active.add(v);
    src.start(c.currentTime, Math.random() * buffer.duration);
    return v;
  }

  stop() { for (const v of this.active) v.stop(); }
  dispose() { this.stop(); this.buffers.clear(); }
}

/** A take's edges: 4 ms up, 25 ms down, so that neither clicks */
export function fadeCue(param, level, at, seconds) {
  param.setValueAtTime(0, at);
  param.linearRampToValueAtTime(level, at + 0.004);
  param.setValueAtTime(level, at + Math.max(0.004, seconds - 0.025));
  param.linearRampToValueAtTime(0, at + seconds);
}

// A recording that goes on for as long as somebody says so: `set(level, rate, place)` every frame, and it falls silent by
// itself when nobody does any more (a pause, a restart, the end of a mission). True while it can be heard: the computed
// sound it stands in for keeps quiet then. `place` { x, y, z }: out there, heard within `range` m; without: in the mix, or `output`
const HOLD = 0.4; // s without a word
export class EffectLoop {
  constructor(audio, name, { ref = 6, range = 120, output = null } = {}) {
    Object.assign(this, { audio, name, ref, range, output, voice: null, emitter: null, next: 0 });
  }

  set(level, rate = 1, place = null) {
    const a = this.audio, fx = a?.effects;
    if (this.voice?.over) this.voice = null;
    if (!(level > 0.004)) { this.stop(); return false; }
    if (!fx?.live || (place && !a.haveListener)) return false;
    const now = a.context.currentTime, fresh = !this.voice;
    if (fresh) {
      if (!fx.get(this.name)) return false;
      const emitter = place ? a.spatial(this.ref) : null;
      this.voice = fx.loop(this.name, emitter ? emitter.input : this.output || a.mix, () => emitter?.dispose());
      this.emitter = emitter;
    } else if (now < this.next) return true;
    else fx.get(this.name); // (still wanted: trim)
    this.next = now + 0.07;
    const { src, gain } = this.voice;
    if (place) this.emitter?.update(place, a.listener, now, this.range, fresh);
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(level, now, 0.05);
    gain.gain.setTargetAtTime(0, now + HOLD, 0.05);
    src.playbackRate.cancelScheduledValues(now);
    if (fresh) src.playbackRate.setValueAtTime(rate, now); else src.playbackRate.setTargetAtTime(rate, now, 0.08);
    return true;
  }

  stop(fade = 0.12) { this.voice?.stop(fade); this.voice = this.emitter = null; }
}

// The engines recorded at three speeds: the level of each, idling, in the middle, at the top
const STAGES = { petrol: [0.22, 0.3, 0.24], diesel: [0.17, 0.24, 0.22] };
const FUEL = { hatch: 'petrol', sedan: 'petrol', suv: 'petrol', bus: 'diesel', truck: 'diesel' };
const single = (name, level, rate, share) => [{ name, level, rate, share }];
/** The recordings under a vehicle's computed voice (js/audio-synthesis.js): [{ name, level, rate, share: how much of the
 *  voice it stands in for }], none where there is none. `high`: 0 idling .. 1 at the top. `full`: all three speeds of an
 *  engine, one fading into the next; without, the middle one alone, and the voice has the high revs (a phone's traffic) */
export function recordingOf(kind, { player = false, speed = 0, load = 0, high = 0, doppler = 1, full = true } = {}) {
  const fuel = FUEL[kind], pull = 0.65 + 0.35 * load;
  if (fuel) {
    const [idle, mid, top] = STAGES[fuel], last = smoothstep(high, 0.4, 0.75), first = full ? 1 - smoothstep(high, 0.03, 0.2) : 0;
    const stages = [
      [`engine-${fuel}-idle`, idle, first, clamp(0.95 + high, 0.95, 1.2)],
      [`engine-${fuel}`, mid, 1 - first - last, clamp(0.85 + (full ? high - 0.1 : high) * 0.8, 0.85, 1.2)],
      [`engine-${fuel}-high`, top, full ? last : 0, clamp(0.85 + (high - 0.4) * 0.6, 0.85, 1.2)]
    ];
    return stages.filter((q) => q[2] > 0.02).map(([name, level, w, rate]) => ({ name, level: level * pull * Math.sqrt(w), rate: rate * doppler, share: 0.55 * w }));
  }
  if (kind === 't3') return single('engine-t3', 0.24 * pull, clamp(0.72 + high * 0.75, 0.72, 1.35) * doppler, 0.55);
  if (kind === 'quad') return single('quad-engine', 0.25 * pull, clamp(0.75 + high * 0.8, 0.75, 1.45) * doppler, 0.55);
  if (kind === 'snowcat') return single('snow-groomer', 0.29 * pull, clamp(0.85 + high * 0.35, 0.85, 1.2) * doppler, 0.65);
  if (kind === 'electric') return player ? single('engine-electric', 0.21 * smoothstep(speed, 0.3, 7), 0.85 + 0.35 * clamp(speed / 25, 0, 1), 0.4) : [];
  if (kind === 'helicopter') return single('rescue-helicopter', 0.33 * (0.75 + 0.25 * load), (0.97 + 0.05 * load) * doppler, 0.5);
  if (kind === 'siren') return single('police-siren', 0.18, doppler, 1);
  // (the freewheel: only while nobody pedals)
  if (kind === 'cyclist') return player && load === 0 && speed > 0.5 ? single('mtb-freehub', 0.3 * smoothstep(speed, 0.5, 3), clamp(speed / 8, 0.55, 1.6), 0.65) : [];
  return [];
}

// One set of wheels at a time. Outside, follow the nearest moving carriage above ground.
export function nearbyCar(bodies, ear, range) {
  let best = null, distance = range * range;
  for (const b of bodies) {
    if (b.tunnel || b.vx ** 2 + b.vz ** 2 < 0.04) continue;
    const d = (b.x - ear.x) ** 2 + (b.z - ear.z) ** 2 + (b.y - ear.y) ** 2;
    if (d < distance) { best = b; distance = d; }
  }
  return best;
}
