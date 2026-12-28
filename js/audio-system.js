import { AudioEffects, BLINK, BUS_DOORS, CUES, EffectLoop, nearbyCar, recordingOf } from './audio-effects.js';
import { createSynthResources, createMotorVoice, engineSound, setControlRate } from './audio-synthesis.js';
import { hornOf, hornVoice, loadHorns } from './audio-horns.js';
import { ENGINES } from './audio-engines.js';
import { createEventResources, playEvent, playThunder, createWindVoice } from './audio-events.js';
import { CityAudioSources } from './audio-sources.js';
import { CityAcoustics } from './audio-acoustics.js';
import { KEYS } from './storage-keys.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (param, value, now, time = 0.035, immediate = false) => {
  param.cancelScheduledValues(now);
  if (immediate) param.setValueAtTime(value, now);
  else param.setTargetAtTime(value, now, time);
};

// Direct sound is muffled behind buildings; the shared reflection path keeps some diffuse sound around corners.
// All voices share one short convolution and the existing collision grid, with no mesh traversal or per-voice reverb.
class SpatialEmitter {
  constructor(context, dry, reflections, acoustics, refDistance, height = 0, directional = false, panning = 'HRTF') {
    this.height = height;
    this.acoustics = acoustics;
    this.nextObstruction = 0;
    this.obstruction = 0;
    this.input = context.createGain();
    this.input.gain.value = 0;
    this.filter = context.createBiquadFilter();
    setControlRate(this.filter.frequency, this.filter.detune, this.filter.Q, this.filter.gain);
    this.filter.type = 'lowpass';
    this.filter.Q.value = 0.5;
    this.panner = context.createPanner();
    setControlRate(
      this.panner.positionX, this.panner.positionY, this.panner.positionZ,
      this.panner.orientationX, this.panner.orientationY, this.panner.orientationZ
    );
    this.panner.panningModel = panning; // (js/audio-system.js CityAudioSystem.panning)
    this.panner.distanceModel = 'inverse';
    this.panner.refDistance = refDistance;
    this.panner.rolloffFactor = 1.15;
    this.panner.maxDistance = 500;
    if (directional) {
      this.panner.coneInnerAngle = 120;
      this.panner.coneOuterAngle = 260;
      this.panner.coneOuterGain = 0.6;
    }
    this.direct = context.createGain();
    this.input.connect(this.filter).connect(this.panner);
    this.panner.connect(this.direct).connect(dry);
    this.panner.connect(reflections);
  }

  update(source, listener, now, range = 160, snap = false, immediate = false) {
    const y = source.y + this.height;
    const distance = Math.hypot(source.x - listener.x, y - listener.y, source.z - listener.z);
    if (snap) {
      this.panner.positionX.cancelScheduledValues(now);
      this.panner.positionY.cancelScheduledValues(now);
      this.panner.positionZ.cancelScheduledValues(now);
      this.panner.positionX.setValueAtTime(source.x, now);
      this.panner.positionY.setValueAtTime(y, now);
      this.panner.positionZ.setValueAtTime(source.z, now);
    } else {
      smooth(this.panner.positionX, source.x, now);
      smooth(this.panner.positionY, y, now);
      smooth(this.panner.positionZ, source.z, now);
    }
    if (this.panner.coneOuterAngle < 360 && Number.isFinite(source.heading)) {
      smooth(this.panner.orientationX, Math.sin(source.heading), now);
      smooth(this.panner.orientationZ, Math.cos(source.heading), now);
    }
    if (snap || now >= this.nextObstruction) {
      this.obstruction = this.acoustics.obstruction(source, listener, this.height);
      this.nextObstruction = now + 0.28 + (Math.abs(source.seed || 0) % 1) * 0.12;
    }
    const fade = clamp((range - distance) / (range * 0.3), 0, 1);
    smooth(this.input.gain, (source.gain ?? 1) * fade * fade * (3 - 2 * fade), now, 0.035, immediate);
    smooth(this.direct.gain, 1 - this.obstruction * 0.78, now, 0.12, immediate);
    const airCutoff = 1800 + 14000 * Math.exp(-distance / 70);
    smooth(this.filter.frequency, airCutoff * Math.pow(0.065, this.obstruction), now, 0.12, immediate);
    return distance;
  }

  dispose() {
    this.input.disconnect();
    this.filter.disconnect();
    this.panner.disconnect();
    this.direct.disconnect();
  }
}

/** What a closed cabin leaves of the world outside: { gain, cutoff (Hz) }, for `share` 0 (outdoors) .. 1 (in a tunnel) */
export const cabinSound = (share) => ({ gain: (1 - clamp(share, 0, 1)) ** 1.5, cutoff: 20000 * 0.02 ** clamp(share, 0, 1) });

/** Which recording a blow has: { name, level }, null for none. `kind`: 'vehicle', 'post', 'building' (anything that stands), `b`: what was
 *  struck; `light`: a bicycle in it; `severity` 0..1 */
function crashSound({ kind, b, speed }, light, severity) {
  if (light) return speed > 2.5 ? { name: 'crash-bike', level: 0.3 + 0.2 * severity } : null;
  if (kind === 'vehicle' || b?.vehicle || b?.loose) return severity < 0.25 ? { name: 'crash-light', level: 0.24 + 0.6 * severity } : { name: 'crash-heavy', level: 0.62 * (0.6 + 0.4 * severity) };
  if (b?.tree) return { name: 'crash-wood', level: 0.3 + 0.25 * severity };
  if (kind === 'post') return { name: 'crash-barrier', level: 0.28 + 0.3 * severity };
  if (kind !== 'building') return null;
  // (a railing: thin and no higher than one leans on)
  const o = b?.obb, thin = o ? Math.min(o.hx, o.hz) : Math.min(b?.maxX - b?.minX, b?.maxZ - b?.minZ) / 2;
  if (thin < 0.2 && b.maxY - (b.minY ?? 0) < 1.6) return { name: 'crash-barrier', level: 0.26 + 0.3 * severity };
  return severity < 0.18 ? { name: 'crash-light', level: 0.22 + 0.6 * severity } : { name: 'crash-wall', level: 0.6 * (0.6 + 0.4 * severity) };
}

const STEPS = { snow: 'snow-steps', gravel: 'steps-gravel', grass: 'steps-grass', wood: 'steps-wood' };
class CityAudioSystem {
  constructor(simulation, { onStateChange = () => {} } = {}) {
    this.sources = new CityAudioSources(simulation);
    this.acoustics = new CityAcoustics(simulation.controllerManager);
    this.onStateChange = onStateChange;
    this.context = null;
    this.effects = new AudioEffects(this);
    this.ready = false;
    this.disposed = false;
    this.supported = !!(globalThis.AudioContext || globalThis.webkitAudioContext);
    this.enabled = true;
    try { this.enabled = localStorage.getItem(KEYS.sound) !== 'off'; } catch { /* Private browsing. */ }
    // iOS: a media element (the radio's live stream, js/car-radio.js) plays in the 'playback' session, which ignores
    // the ring/silent switch and takes the Web Audio along with it; 'ambient' keeps the whole page silent with the
    // switch, as a game's sound is, and lets other apps' music play on (Safari 16.4+; elsewhere there is no such thing)
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* Not settable here. */ }
    const smallDevice = navigator.hardwareConcurrency <= 4 || matchMedia('(pointer: coarse)').matches;
    this.limits = smallDevice ? { motors: 6, sirens: 1, events: 5 } : { motors: 8, sirens: 2, events: 8 };
    // How a voice is placed in the stereo picture. 'HRTF' filters it for each ear (in front, behind, above: heard with
    // headphones), and that costs: the browser loads its table of ear responses and every voice convolves with it, about
    // 35 MB of the page's memory for a phone's twelve voices and the audio thread's time (measured in Chrome 2026-12-19,
    // the sound started by the first tap). A phone, which sits at its memory's limit and mostly plays through its
    // speaker, pans by loudness between left and right instead; distance, the cone and the muffling behind houses stay.
    this.panning = smallDevice ? 'equalpower' : 'HRTF';
    this.motors = new Map();
    this.sirens = new Map();
    this.events = [];
    this.states = new WeakMap();
    this.conversations = new WeakMap();
    this.listener = { x: 0, y: 0, z: 0 };
    this.haveListener = false;
    this.accumulator = 0;
    this.lastHorn = -Infinity;
    this.collisionPairs = new WeakMap();
    this.collisionSequence = 0;
    this.collisionSystems = [simulation.controllerManager, simulation.trafficSystem];
    this.onCollision = (impact) => this.crash(impact);
    for (const system of this.collisionSystems) system.setCollisionListener?.(this.onCollision);
    this.motorParams = { speed: 0, load: 0, verticalSpeed: 0, doppler: 1, seed: 0 };
    this.windParams = { speed: 0, altitude: 0, night: 0, traffic: 0, enclosure: 0, rain: 0, weatherWind: 0 };
    this.weather = { rain: 0, wind: 0 };
    this.cabin = 0;
    this.groundAt = null; // (x, z, y) → 'asphalt', 'gravel', 'grass', 'wood', 'snow' or null (js/main.js): which steps one hears
    this.surroundings = null; // (x, y, z) → what sounds round there, [{ id, name, level, place, ref, range }] (js/soundscape.js)
    this.around = { next: 0, list: [], loops: new Map() };
    this.doors = new WeakMap();
    this.pastures = null; // () → where cows graze now, [{ x, y, z }] (js/main.js)
    this.herd = null;
    this.blink = false;
    this.footPosition = { x: 0, y: 0, z: 0, seed: 0 };
    this.onGesture = (event) => {
      if (event.type === 'keydown' && (event.repeat || event.metaKey || event.ctrlKey || /INPUT|TEXTAREA|SELECT/.test(event.target?.tagName))) return;
      if (this.enabled) this.unlock();
    };
    this.onVisibility = () => {
      this.reset();
      if (document.hidden) this.suspend();
      else if (this.enabled && this.context) this.unlock();
    };
    // Keep gesture handlers: iOS can interrupt a previously running context, and resuming may need another tap.
    document.addEventListener('pointerdown', this.onGesture, { passive: true });
    document.addEventListener('keydown', this.onGesture);
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  unlock() {
    if (!this.supported || !this.enabled || this.disposed || document.hidden) return;
    try {
      if (!this.context) this.initialize();
      if (this.context.state !== 'running') {
        this.context.resume().then(() => {
          if (!this.enabled || document.hidden || this.disposed) return this.suspend();
          this.onStateChange();
        }).catch(() => {}); // A later user gesture can retry autoplay/interruption failures.
      }
    } catch (error) {
      console.warn('[audio] Unable to initialize sound', error);
      this.supported = false;
      this.context?.close().catch(() => {});
      this.onStateChange();
    }
  }

  initialize() {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    const context = this.context = new Context({ latencyHint: 'interactive' });
    const listener = context.listener;
    setControlRate(
      listener.positionX, listener.positionY, listener.positionZ,
      listener.forwardX, listener.forwardY, listener.forwardZ,
      listener.upX, listener.upY, listener.upZ
    );
    this.resources = createEventResources(context, createSynthResources(context));
    this.mix = context.createGain();
    this.compressor = context.createDynamicsCompressor();
    this.compressor.threshold.value = -16;
    this.compressor.knee.value = 12;
    this.compressor.ratio.value = 6;
    this.compressor.attack.value = 0.005;
    this.compressor.release.value = 0.22;
    // the world outside (engines, sirens, voices, wind and rain) on its own way to the mix: dull and quiet behind the
    // windows of a closed cabin (setCabin); what a mission plays itself goes straight to the mix
    this.world = context.createGain();
    this.worldFilter = context.createBiquadFilter();
    this.worldFilter.type = 'lowpass';
    this.worldFilter.Q.value = 0.5;
    this.world.connect(this.worldFilter).connect(this.mix);
    { const { gain, cutoff } = cabinSound(this.cabin); this.world.gain.value = gain; this.worldFilter.frequency.value = cutoff; }
    this.master = context.createGain();
    this.master.gain.value = 0;
    this.mix.connect(this.compressor).connect(this.master).connect(context.destination);
    this.reflections = context.createGain();
    this.reflections.gain.value = 0.02;
    this.reverb = context.createConvolver();
    this.reverb.normalize = false;
    this.reverb.buffer = this.resources.impulse;
    this.reflectionFilter = context.createBiquadFilter();
    setControlRate(this.reflectionFilter.frequency, this.reflectionFilter.detune, this.reflectionFilter.Q, this.reflectionFilter.gain);
    this.reflectionFilter.type = 'lowpass';
    this.reflectionFilter.frequency.value = 2400;
    this.reflectionFilter.Q.value = 0.5;
    this.reflections.connect(this.reverb).connect(this.reflectionFilter).connect(this.world);
    this.wind = createWindVoice(context, this.resources, this.world);
    loadHorns(context, this.resources.horns);
    // (the engines' loops one after the other, before their first car comes by)
    Object.keys(ENGINES).forEach((id, i) => setTimeout(() => { if (!this.disposed && context.state !== 'closed') engineSound(context, this.resources, id); }, 400 + i * 350));
    context.onstatechange = () => this.onStateChange();
  }

  setEnabled(enabled) {
    this.enabled = !!enabled;
    try { localStorage.setItem(KEYS.sound, this.enabled ? 'on' : 'off'); } catch { /* Storage is optional. */ }
    if (this.enabled) this.unlock();
    else {
      this.reset();
      this.suspend();
    }
    this.onStateChange();
  }

  suspend() {
    if (!this.context || this.context.state === 'closed') return;
    // Visibility/mute can change again while suspend is pending. Reconcile after it settles so a rapid unmute
    // cannot leave an enabled system suspended merely because resume saw the old 'running' state.
    return this.context.suspend().then(() => {
      if (this.enabled && !document.hidden && !this.disposed) this.unlock();
    }).catch(() => {});
  }

  /** A place for a sound of one's own out there: { input, update(place, listener, now, range, snap), dispose() } */
  spatial(ref) { return new SpatialEmitter(this.context, this.world, this.reflections, this.acoustics, ref, 0, false, this.panning); }

  /** Ready to be heard: started, unlocked, on */
  get hearing() { return this.ready && this.enabled && this.haveListener && this.context?.state === 'running' && !document.hidden; }

  /** A recording once, out there at `source` { x, y, z }; false while it is not loaded (or too far off). `after`: s from now */
  placed(name, source, { level = 0.4, cue = null, rate = 1, ref = 4, range = 80, after = 0 } = {}) {
    if (!this.hearing) return false;
    const buffer = this.effects.get(name);
    return !!buffer && this.emit('clip', source, { ref, range, clip: { buffer, cue, level, rate }, when: this.context.currentTime + after });
  }

  /** The recorded step for the ground there, or null: then the computed one */
  stepClip(position, speed) {
    const ground = this.groundAt?.(position.x, position.z, position.y);
    if (!ground) return null;
    const running = speed > 3, name = ground === 'asphalt' ? (running ? 'run-asphalt' : 'walk-asphalt') : STEPS[ground], buffer = name && this.effects.get(name);
    return buffer ? { buffer, cue: this.effects.take(name), level: ground === 'snow' ? 0.36 : running ? 0.42 : 0.3 } : null;
  }

  /** Now and then a driver with the recorded horn */
  hornClip(kind, seed) {
    if (!['hatch', 'sedan', 'suv', 'electric'].includes(kind) || Math.abs(Math.sin(seed * 91.7)) > 0.4) return null;
    const buffer = this.effects.get('car-horn');
    return buffer && { buffer, cue: this.effects.take('car-horn'), level: 0.27 };
  }

  /** The recordings under a vehicle's voice (js/audio-effects.js recordingOf), through the same place in the world */
  record(slot, source, params, now) {
    const { player } = source, loops = (slot.recordings ??= new Map());
    let left = 1;
    const want = recordingOf(slot.kind, { player, speed: params.speed, load: params.load, high: slot.voice.high, doppler: params.doppler, full: player || this.limits.motors > 6 });
    for (const [name, loop] of loops) if (!want.some((q) => q.name === name)) loop.set(0);
    for (const q of want) {
      if (!loops.has(q.name)) loops.set(q.name, new EffectLoop(this, q.name, { output: slot.emitter.input }));
      if (loops.get(q.name).set(Math.max(0.005, q.level), q.rate)) left -= q.share;
    }
    slot.voice.duck(Math.max(0, left), now);
  }

  dropSlot(slot) { for (const loop of slot.recordings?.values() || []) loop.stop(0); slot.voice.dispose(); slot.emitter.dispose(); }

  /** The doors of the line buses close by, as they open and close (js/vbd.js says so) */
  busDoors(now) {
    for (const b of this.sources.lines || []) {
      if (!(Math.hypot(b.cx - this.listener.x, b.cz - this.listener.z) < 60)) continue;
      this.effects.get('bus-doors');
      const open = !!b.doorsOpen, was = this.doors.get(b);
      if (was && was.open !== open && now - was.at < 1) this.placed('bus-doors', { x: b.cx, y: b.cy + 1.2, z: b.cz }, { level: 0.43, cue: open ? BUS_DOORS.open : BUS_DOORS.close, ref: 5, range: 60 });
      this.doors.set(b, { open, at: now });
    }
  }

  /** The relay of the indicators, each click with the lamp: loud at the wheel, hardly there outside */
  blinker(position) {
    const { activeMode, entities } = this.sources.controllers, car = activeMode === 'car' ? entities?.car : null;
    const on = !!car?.indicator && (car.indicatorPhase || 0) % 0.75 < 0.4;
    if (on === this.blink) return;
    this.blink = on;
    if (!car) return;
    const p = car.position, inside = Math.hypot(p.x - position.x, p.y - position.y, p.z - position.z) < 4;
    this.effects.play('turn-signal', inside ? 0.23 : 0.06, this.mix, { cue: on ? BLINK.on : BLINK.off });
  }

  /** The wind over the ridges and the bells on the alps; returns how much of the recorded wind there is (0..1) */
  ambience(position, enclosure) {
    // (y: m over the lake, 1558 m; from 2100 m on, all of it from 2500 m)
    const high = clamp((position.y - 540) / 400, 0, 1), share = high * high * (3 - 2 * high) * (1 - enclosure * 0.65);
    const wind = (this.ridge ??= new EffectLoop(this, 'ridge-wind', { output: this.world })).set(share * 0.19 * (0.7 + 0.5 * clamp(this.weather.wind, 0, 1)));
    let near = null, best = 380;
    for (const q of this.pastures?.() || []) { const d = Math.hypot(q.x - position.x, q.z - position.z); if (d < best) { best = d; near = q; } }
    this.bells ??= new EffectLoop(this, 'alpine-cowbells', { ref: 30, range: 380 });
    if (near !== this.herd) { this.bells.stop(0.5); this.herd = near; }
    if (near) this.bells.set(0.4, 1, near);
    this.marmots(near && position, high);
    this.clocks?.update(position.x, position.z);
    // What js/soundscape.js knows of: streams, birds, bells, crowds; looked for twice a second
    const A = this.around, now = this.context.currentTime;
    if (now >= A.next || now < A.next - 1) { A.next = now + 0.5; A.list = this.surroundings?.(position.x, position.y, position.z) || []; }
    for (const [id, loop] of A.loops) if (!A.list.some((q) => q.id === id)) { loop.stop(0.8); A.loops.delete(id); }
    for (const q of A.list) {
      if (!A.loops.has(q.id)) A.loops.set(q.id, new EffectLoop(this, q.name, { ref: q.ref, range: q.range, output: this.world }));
      A.loops.get(q.id).set(q.level * (q.place ? 1 : 1 - enclosure * 0.65), 1, q.place || null);
    }
    // The rain on the roof of the car: at the wheel, less of it from outside
    const { activeMode, entities } = this.sources.controllers, car = activeMode === 'car' && this.sources.worn?.()?.kind !== 'quad' ? entities?.car?.position : null;
    const inside = car && Math.hypot(car.x - position.x, car.y - position.y, car.z - position.z) < 4;
    (this.roof ??= new EffectLoop(this, 'rain-roof')).set(car ? 0.21 * Math.sqrt(clamp(this.weather.rain, 0, 1)) * (inside ? 1 : 0.35) * (1 - enclosure) : 0);
    return wind ? share : 0;
  }

  /** Now and then a marmot's whistle from the slopes round an alp, over the last woods */
  marmots(position, high) {
    const now = this.context.currentTime;
    if (!position || position.y < 250 || this.weather.rain > 0.3) { this.marmot = 0; return; }
    this.effects.get('marmot-whistle');
    if (!this.marmot) this.marmot = now + 8 + 20 * Math.random();
    if (now < this.marmot) return;
    this.marmot = now + 25 + 50 * Math.random();
    const a = Math.random() * 6.283, d = 70 + 90 * Math.random();
    this.placed('marmot-whistle', { x: position.x + Math.sin(a) * d, y: position.y + 5, z: position.z + Math.cos(a) * d }, { level: 0.4 + 0.1 * high, cue: this.effects.take('marmot-whistle'), ref: 30, range: 260 });
  }

  reset() {
    this.effects.stop();
    this.stopRail(true);
    for (const pool of [this.motors, this.sirens]) {
      for (const slot of pool.values()) this.dropSlot(slot);
      pool.clear();
    }
    for (const event of this.events) { event.voice.dispose(true); event.emitter.dispose(); }
    this.events.length = 0;
    this.endHorn();
    this.conversations = new WeakMap();
    this.states = new WeakMap();
    this.collisionPairs = new WeakMap();
    this.haveListener = false;
    this.accumulator = 0;
    if (this.master) {
      this.master.gain.cancelScheduledValues(this.context.currentTime);
      this.master.gain.setValueAtTime(0, this.context.currentTime);
    }
  }

  state(source, now) {
    let state = this.states.get(source.id);
    if (!state) {
      const hash = Math.sin(source.seed * 127.1 + 311.7) * 43758.5453;
      const variation = hash - Math.floor(hash);
      state = { variation, phase: source.phase, grounded: source.grounded, x: source.x, z: source.z,
        signal: now + variation, horn: now + 8 + variation * 13, stopped: 0, stepSequence: 0 };
      this.states.set(source.id, state);
    }
    return state;
  }

  updateConversations(people, now) {
    // Only the nearby pair's first member schedules speech. Shared turn state prevents overlapping replies.
    for (const source of people) {
      const pair = source.conversation;
      if (!pair || pair.a !== source.id || pair.a.conversation !== pair || pair.b.conversation !== pair) continue;
      const partner = people.find(person => person.id === pair.b && person.conversation === pair);
      if (!partner || source.speed > 0.15 || partner.speed > 0.15) continue;
      let state = this.conversations.get(pair);
      if (!state) {
        state = { reply: false, sequence: 0, next: now + 0.3 };
        this.conversations.set(pair, state);
      }
      if (now < state.next) continue;
      const speaker = state.reply ? partner : source;
      if (this.emit('talk', speaker, { intensity: 0.3, seed: speaker.seed + state.sequence, voiceSeed: speaker.seed })) {
        const voice = this.events[this.events.length - 1].voice;
        const pause = 0.35 + (Math.sin(speaker.seed * 53 + state.sequence * 17.13) * 0.5 + 0.5) * 0.75;
        state.next = voice.endTime + pause;
        state.reply = !state.reply;
        state.sequence++;
      } else {
        state.next = now + 0.5;
      }
    }
  }

  updatePool(pool, candidates, limit, now, dt, siren = false) {
    for (const slot of pool.values()) slot.selected = false;
    let count = 0;
    for (const source of candidates) {
      if (siren && !source.police) continue;
      if (++count > limit) break;
      let slot = pool.get(source.id);
      if (slot && slot.kind !== source.kind && !siren) { this.dropSlot(slot); pool.delete(source.id); slot = null; } // (another car under the same driver)
      if (!slot) {
        // Retiring voices count against the budget, so rapid source changes cannot temporarily double the graph.
        if (pool.size >= limit) continue;
        const emitter = new SpatialEmitter(this.context, this.world, this.reflections, this.acoustics,
          siren ? 9 : source.kind === 'helicopter' ? 12 : 4, siren ? 0.9 : 0, siren, this.panning);
        slot = { emitter, kind: source.kind, voice: createMotorVoice(this.context, this.resources, siren ? 'siren' : source.kind, emitter.input),
          distance: 0, x: source.x, y: source.y, z: source.z, fresh: true };
        pool.set(source.id, slot);
      }
      slot.selected = true;
      slot.retire = 0;
      const jumped = Math.hypot(source.x - slot.x, source.y - slot.y, source.z - slot.z) > 35;
      const range = source.range;
      const distance = slot.emitter.update(source, this.listener, now, range, slot.fresh || jumped);
      const radial = slot.fresh || jumped ? 0 : clamp((distance - slot.distance) / dt, -60, 60);
      const params = this.motorParams;
      params.speed = source.speed;
      params.load = source.load;
      params.verticalSpeed = source.verticalSpeed;
      params.seed = source.seed;
      params.doppler = clamp(343 / (343 + radial), 0.85, 1.18);
      slot.voice.update(params, now);
      this.record(slot, source, params, now);
      slot.distance = distance;
      slot.x = source.x; slot.y = source.y; slot.z = source.z;
      slot.fresh = false;
    }
    for (const [id, slot] of pool) {
      if (slot.selected) continue;
      if (!slot.retire) {
        smooth(slot.emitter.input.gain, 0, now, 0.025);
        slot.retire = now + 0.12;
      } else if (now >= slot.retire) {
        this.dropSlot(slot); pool.delete(id);
      }
    }
  }

  removeEvent(index) {
    const event = this.events[index];
    event.voice.dispose(true);
    event.emitter.dispose();
    this.events.splice(index, 1);
  }

  emit(kind, source, options = {}) {
    const now = this.context.currentTime;
    const crash = kind === 'crash';
    const severity = clamp(options.severity ?? options.intensity ?? 1, 0, 1);
    const ref = options.ref ?? (crash ? 4 + severity * 8 : kind === 'horn' ? 8 : kind === 'bell' ? 7 : kind === 'talk' ? 2 : 1.8);
    const range = options.range ?? (crash ? 50 + severity * 110 : kind === 'horn' ? 140 : kind === 'bell' ? 130 : kind === 'talk' ? 30 : kind === 'footstep' ? 22 : 35);
    if (Math.hypot(source.x - this.listener.x, source.y - this.listener.y, source.z - this.listener.z) > range) return false;
    if (crash || options.priority) {
      // Impacts are immediate, between the 10 Hz ambience updates. Reclaim finished events first, then let
      // a strong impact displace a quieter crash or background event without increasing the voice budget.
      for (let i = this.events.length - 1; i >= 0; i--) {
        if (now >= this.events[i].voice.endTime) this.removeEvent(i);
      }
      let crashes = 0, weakest = -1;
      for (let i = 0; i < this.events.length; i++) {
        const event = this.events[i];
        if (event.kind !== 'crash') continue;
        crashes++;
        if (weakest < 0 || event.severity < this.events[weakest].severity) weakest = i;
      }
      if (crash && crashes >= Math.min(3, this.limits.events)) {
        if (severity <= this.events[weakest].severity) return false;
        this.removeEvent(weakest);
      }
      if (this.events.length >= this.limits.events) {
        let background = this.events.findIndex(event => event.kind !== 'crash' && event.kind !== 'horn');
        // A struck driver's reaction must still play when the ambience or a pile-up fills the pool.
        if (background < 0 && options.priority) background = 0;
        if (background < 0) return false;
        this.removeEvent(background);
      }
    }
    if (this.events.length >= this.limits.events) return false;
    const emitter = new SpatialEmitter(this.context, this.world, this.reflections, this.acoustics,
      ref, kind === 'talk' ? 1.5 : 0, kind === 'horn', this.panning);
    // Do not fade away the first few milliseconds of a crash: its spatial gain and filtering are ready at onset.
    emitter.update(source, this.listener, now, range, true, crash || !!options.clip);
    const voice = playEvent(this.context, this.resources, kind, emitter.input, { seed: source.seed, ...options });
    this.events.push({ kind, voice, emitter, id: source.id, range, severity, position: { ...source }, follow: kind === 'talk' || kind === 'horn' });
    return true;
  }

  crash(impact) {
    if (!this.ready || !this.enabled || !this.haveListener || this.context?.state !== 'running' || document.hidden) return false;
    const { a, b, x, y, z, speed } = impact;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || a === b
      || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) || !Number.isFinite(speed) || speed <= 0.5) return false;
    if (Math.hypot(x - this.listener.x, y - this.listener.y, z - this.listener.z) > 160) return false;
    const now = this.context.currentTime;
    let contacts = this.collisionPairs.get(a);
    if (!contacts) this.collisionPairs.set(a, contacts = new WeakMap());
    let contact = contacts.get(b);
    if (!contact) {
      contact = { last: -Infinity, played: -Infinity, horn: -Infinity, speed: 0 };
      contacts.set(b, contact);
      let reverse = this.collisionPairs.get(b);
      if (!reverse) this.collisionPairs.set(b, reverse = new WeakMap());
      reverse.set(a, contact);
    }
    const separated = now - contact.last > 0.3;
    contact.last = now;
    const player = this.sources.controllers.getActiveEntity();
    const vehicle = impact.kind === 'vehicle' ? a === player ? b : b === player ? a : null : null;
    let honked = false;
    if (vehicle && separated && now - contact.horn > 1.5) {
      honked = this.emit('horn', { id: vehicle, x: vehicle.x, y: 0.7, z: vehicle.z,
        heading: vehicle.yaw + vehicle.yawOffset, seed: ++this.collisionSequence },
      { intensity: 0.8, when: now + 0.12, priority: true });
      if (honked) contact.horn = this.lastHorn = now;
    }
    // Both pair orders share the gate. Sustained rubbing stays quiet, but a substantially stronger second hit
    // or a new impact after separation can sound again; muting/reset discards this history rather than queuing it.
    if (speed < 0.8 || now - contact.played < 0.18
      || (!separated && contact.speed > 0 && speed <= Math.max(4, contact.speed * 1.8))) return honked;
    const light = a.type === 'cyclist' || a.type === 'cargobike' || b.type === 'cyclist' || b.type === 'cargobike';
    const severity = clamp((speed - 0.8) / 22, 0, 1) * (light ? 0.65 : 1);
    const intensity = (0.12 + 0.88 * Math.sqrt(severity)) * (light ? 0.7 : 1);
    // The physics record is reused. emit() copies this position so the crash remains at the contact point.
    if (!this.emit('crash', { id: a, x, y, z, seed: ++this.collisionSequence }, { severity, intensity, clip: this.crashClip(impact, light, severity) })) return honked;
    contact.played = now;
    contact.speed = speed;
    return true;
  }

  /** The recording for a blow, by what was struck and how hard; null: the computed one alone */
  crashClip(impact, light, severity) {
    const q = crashSound(impact, light, severity), fx = this.effects;
    if (!q) return null;
    // (among the hard ones the first recording of all, now and then)
    const name = q.name === 'crash-heavy' && fx.buffers.has('car-impact') && Math.random() < 0.2 ? 'car-impact' : q.name;
    const buffer = fx.get(name);
    return buffer && { buffer, level: q.level, cue: CUES[name] ? fx.take(name) : null };
  }

  /** A stroke of a level crossing's bell (js/level-crossings.js): { id, x, y, z, seed } */
  ring(source) {
    if (!this.ready || !this.enabled || !this.haveListener || this.context?.state !== 'running' || document.hidden) return false;
    return this.emit('bell', source, { intensity: 0.5 });
  }

  /** The player's horn: sounds from honk(entity, true) to honk(entity, false) */
  honk(entity, on = true) {
    if (!on) { this.horn?.voice.stop(); return; }
    if (!this.ready || !this.enabled || !this.haveListener || this.context?.state !== 'running' || !entity?.position) return;
    this.endHorn();
    const kind = entity.type === 'car' ? this.sources.engineOf(entity) : entity.type, now = this.context.currentTime;
    const emitter = new SpatialEmitter(this.context, this.world, this.reflections, this.acoustics, 8, 0, true, this.panning);
    emitter.update({ ...entity.position, heading: entity.heading }, this.listener, now, 160, true, true);
    const voice = hornVoice(this.context, this.resources.horns, hornOf(kind), emitter.input, { level: 0.6 });
    if (!voice) { emitter.dispose(); return; }
    this.horn = { entity, emitter, voice, since: now };
    this.lastHorn = now;
  }
  endHorn() { if (this.horn) { this.horn.voice.dispose(); this.horn.emitter.dispose(); this.horn = null; } }
  // In the RhB the wheels are under the listener, outside they pass through the same walls and air as traffic.
  updateRail(train, bodies, talking, braking = false) {
    if (!this.haveListener || !this.effects.live) return;
    const inside = !!train, range = 105;
    const car = inside ? null : nearbyCar(bodies, this.listener, range);
    const speed = inside ? (train.off > 0 ? 0 : train.speed) : car ? Math.hypot(car.vx, car.vz) : 0;
    if (this.rail && (inside !== this.rail.inside || speed < 0.2)) this.stopRail();
    if (!inside && !car) return;
    const buffer = this.effects.get('train-ride');
    if (!buffer || speed < 0.2) return;
    const c = this.context, now = c.currentTime;
    const starting = !this.rail;
    if (starting) {
      const src = c.createBufferSource(), gain = c.createGain();
      const emitter = inside ? null : new SpatialEmitter(c, this.world, this.reflections, this.acoustics, 10, 0.6, false, this.panning);
      src.buffer = buffer; src.loop = true;
      gain.gain.value = 0;
      src.connect(gain).connect(emitter ? emitter.input : this.mix);
      src.onended = () => { src.disconnect(); gain.disconnect(); emitter?.dispose(); };
      src.start(now, Math.random() * buffer.duration);
      this.rail = { src, gain, emitter, inside };
    }
    const { src, gain, emitter } = this.rail;
    if (emitter) {
      // Project the ear onto the carriage. At a platform the sound then travels along
      // the coach instead of jumping from one centre to the next at every coupling.
      const along = clamp((this.listener.x - car.x) * car.sin + (this.listener.z - car.z) * car.cos, -car.halfL, car.halfL);
      emitter.update({ x: car.x + along * car.sin, y: car.y, z: car.z + along * car.cos }, this.listener, now, range, starting);
    }
    const k = clamp(speed / 22.2, 0, 1);
    smooth(src.playbackRate, 0.56 + 0.72 * k, now, 0.18, starting);
    smooth(gain.gain, Math.sqrt(k) * (inside ? 0.9 : 1.3) * (talking ? 0.42 : braking ? 0.6 : 1), now, 0.1);
  }

  stopRail(immediate = false) {
    if (!this.rail) return;
    const { src, gain } = this.rail, now = this.context.currentTime;
    smooth(gain.gain, 0, now, 0.035, immediate);
    src.stop(now + (immediate ? 0 : 0.18));
    this.rail = null;
  }

  /** It goes along with the car; let go of (or forgotten: 6 s), it ends */
  stepHorn(now) {
    const h = this.horn;
    if (!h) return;
    if (now > h.voice.endTime) { this.endHorn(); return; }
    if (now - h.since > 6) h.voice.stop();
    h.emitter.update({ ...h.entity.position, heading: h.entity.heading }, this.listener, now, 160, false);
  }

  update(dt, elapsed, camera, night = false) {
    if (!this.ready || !this.enabled || this.context?.state !== 'running' || document.hidden) return;
    this.blinker(camera.position); // (every frame: with the lamp)
    this.accumulator += dt;
    if (this.accumulator < 0.1) return;
    dt = Math.min(this.accumulator, 0.25);
    this.accumulator %= 0.1;
    const now = this.context.currentTime;
    const position = camera.position;
    if (this.haveListener && Math.hypot(position.x - this.listener.x, position.y - this.listener.y, position.z - this.listener.z) > 60) this.reset();
    this.listener.x = position.x; this.listener.y = position.y; this.listener.z = position.z;
    camera.updateMatrixWorld();
    const m = camera.matrixWorld.elements;
    const listener = this.context.listener;
    if (listener.positionX) {
      const values = [position.x, position.y, position.z, -m[8], -m[9], -m[10], m[4], m[5], m[6]];
      const params = [listener.positionX, listener.positionY, listener.positionZ, listener.forwardX, listener.forwardY,
        listener.forwardZ, listener.upX, listener.upY, listener.upZ];
      for (let i = 0; i < params.length; i++) {
        if (this.haveListener) smooth(params[i], values[i], now, 0.025);
        else params[i].setValueAtTime(values[i], now);
      }
    } else {
      listener.setPosition(position.x, position.y, position.z);
      listener.setOrientation(-m[8], -m[9], -m[10], m[4], m[5], m[6]);
    }
    this.haveListener = true;
    this.acoustics.update(this.listener, now);
    const enclosure = this.acoustics.enclosure;
    smooth(this.reflections.gain, 0.02 + enclosure * 0.22, now, 0.4);
    smooth(this.reflectionFilter.frequency, 2400 + enclosure * 3400, now, 0.4);
    smooth(this.master.gain, 0.65, now, 0.12);
    this.stepHorn(now);
    const sources = this.sources.collect(this.listener, elapsed);
    for (let i = this.events.length - 1; i >= 0; i--) {
      const event = this.events[i];
      if (now >= event.voice.endTime) {
        this.removeEvent(i);
      } else {
        const pair = event.position.conversation;
        if (pair && (pair.a.conversation !== pair || pair.b.conversation !== pair)) {
          event.voice.dispose();
          event.follow = false; // Fade at the old position if the meeting ended or a pedestrian was recycled.
        }
        const source = event.follow && (sources.motors.find(s => s.id === event.id) || sources.people.find(s => s.id === event.id));
        if (source) Object.assign(event.position, source);
        else if (event.kind === 'horn' && event.id.edge) {
          // Collision horns can belong to traffic outside the nearest motor voices.
          event.position.x = event.id.x;
          event.position.z = event.id.z;
          event.position.heading = event.id.yaw + event.id.yawOffset;
        }
        event.emitter.update(event.position, this.listener, now, event.range);
      }
    }
    this.updatePool(this.motors, sources.motors, this.limits.motors, now, dt);
    this.updatePool(this.sirens, sources.sirens, this.limits.sirens, now, dt, true);
    for (const source of sources.people) {
      const state = this.state(source, now);
      const moved = Math.hypot(source.x - state.x, source.z - state.z);
      if (source.grounded && moved < 3 && Number.isFinite(state.phase)) {
        for (let foot = 0; foot < 2; foot++) {
          // The rig plants each foot when its phase wraps, including different stride lengths and running gaits.
          const offset = foot * 0.5;
          const planted = (source.phase + offset) % 1 < (state.phase + offset) % 1;
          if ((planted && source.speed > 0.2) || (!state.grounded && foot === 0)) {
            const position = this.footPosition;
            position.x = foot ? source.rightX : source.leftX;
            position.y = foot ? source.rightY : source.leftY;
            position.z = foot ? source.rightZ : source.leftZ;
            position.seed = source.seed;
            this.emit('footstep', position, { intensity: source.speed > 3 ? 0.65 : 0.4,
              seed: source.seed + state.stepSequence++, speed: source.speed, clip: this.stepClip(position, source.speed) });
          }
        }
      }
      state.phase = source.phase; state.grounded = source.grounded;
      state.x = source.x; state.z = source.z;
    }
    this.updateConversations(sources.people, now);
    for (const source of sources.signals) {
      const state = this.state(source, now);
      if (state.walk !== source.walk) {
        if (state.walk !== undefined) {
          for (let i = this.events.length - 1; i >= 0; i--) {
            const event = this.events[i];
            if (event.kind !== 'signal' || event.id !== source.id) continue;
            this.removeEvent(i);
          }
        }
        state.walk = source.walk;
        state.signal = now;
      }
      if (now + 0.12 >= state.signal) {
        const when = Math.max(now, state.signal);
        this.emit('signal', source, { walk: source.walk, intensity: 0.28, when });
        state.signal = when + (source.walk ? 0.5 : 1);
      }
    }
    if (this.sources.controllers.activeMode === 'car') { for (const name of this.limits.motors > 6 ? ['car-impact', 'crash-light', 'crash-heavy', 'crash-wall', 'crash-barrier'] : ['crash-light', 'crash-heavy']) this.effects.get(name); this.effects.get('turn-signal'); } // (there when it is needed)
    this.effects.trim();
    this.busDoors(now);
    for (const source of sources.motors) {
      if (source.kind === 'bus') { // (it lets the air out of its brakes as it sets off from a stop)
        const state = this.state(source, now);
        if (source.speed < 0.2) { state.still = (state.still || 0) + dt; if (state.still > 1) this.effects.get('bus-air-brake'); }
        else if (source.speed > 0.4) { if (state.still > 1.5) this.placed('bus-air-brake', source, { level: 0.39, ref: 6, range: 90 }); state.still = 0; }
      }
      if (source.player || source.kind === 'helicopter' || source.kind === 'cyclist') continue;
      const state = this.state(source, now);
      state.stopped = source.blocked ? state.stopped + dt : 0;
      if (state.stopped > 4 && now > state.horn && now - this.lastHorn > 3) {
        if (this.emit('horn', source, { intensity: 0.55, horn: source.kind, clip: this.hornClip(source.kind, source.seed) })) {
          state.horn = now + 18 + state.variation * 15;
          this.lastHorn = now;
        }
      }
    }
    const ridge = this.ambience(position, enclosure);
    Object.assign(this.windParams, { ridge, speed: Math.min(sources.motion, 50), altitude: position.y, traffic: sources.traffic, night: night ? 1 : 0, enclosure, rain: this.weather.rain, weatherWind: this.weather.wind });
    this.wind.update(this.windParams, now);
  }

  /** The weather (js/weather.js, js/main.js every few seconds): the rain's hiss and the wind's strength */
  setWeather(rain, wind) {
    this.weather.rain = rain;
    this.weather.wind = wind;
  }

  /** How closed the listener sits: 0 outdoors, 0.7 in a cabin behind glass, 1 in a cabin in a tunnel (nothing of the town
   *  gets in there). Whoever sets it takes it back to 0 (js/missions-parsenn.js) */
  setCabin(share) {
    if (share === this.cabin) return;
    this.cabin = share;
    if (this.world) this.applyCabin(0.35);
  }

  applyCabin(time) {
    const { gain, cutoff } = cabinSound(this.cabin), now = this.context.currentTime;
    this.world.gain.setTargetAtTime(gain, now, time);
    this.worldFilter.frequency.setTargetAtTime(cutoff, now, time);
  }

  /** A lightning's thunder (js/lightning.js): late by the sound's way, duller from afar */
  thunder({ distance, pan, strength }) {
    if (!this.ready || !this.enabled || this.context?.state !== 'running' || document.hidden) return;
    // (both: a storm comes nearer and goes)
    const buffers = { near: this.effects.get('thunder-near'), far: this.effects.get('thunder-far') }, name = distance < 1800 ? 'near' : 'far';
    playThunder(this.context, this.resources, this.world, { distance, pan, strength, clip: buffers[name] && { buffer: buffers[name], cue: this.effects.take(`thunder-${name}`) } });
  }

  dispose() {
    this.disposed = true;
    this.effects.dispose();
    for (const system of this.collisionSystems) system.setCollisionListener?.(null);
    document.removeEventListener('pointerdown', this.onGesture);
    document.removeEventListener('keydown', this.onGesture);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.reset();
    this.wind?.dispose(true);
    for (const node of [this.world, this.worldFilter, this.mix, this.compressor, this.master, this.reflections, this.reverb, this.reflectionFilter]) node?.disconnect();
    if (this.context) {
      this.context.onstatechange = null;
      this.context.close().catch(() => {});
    }
  }
}

export { CityAudioSystem, crashSound };
