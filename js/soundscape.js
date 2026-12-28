import { DAVOS_DATA } from './davos-geodata.js';
import { STREAMS } from './streams-data.js';
import { ST_JOHANN } from './st-johann-data.js';
import { ST_THEODUL } from './st-theodul-data.js';
import { MARIENKIRCHE } from './marienkirche-data.js';
import { CUES } from './audio-effects.js';

// js/soundscape.js
// What sounds round a place without being a vehicle or a person: the nearest stream, the birds of a wood on a summer's
// morning, the bells of the churches, the crowd at an event. js/audio-system.js ambience() asks twice a second and plays
// it: [{ id, name (a file of assets/sounds/effects), level, place { x, y, z } or none: all round, ref, range }].

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** Up from `a` to `b`, down again from `c` to `d` */
const span = (v, a, b, c, d) => clamp(Math.min((v - a) / (b - a), (d - v) / (d - c)), 0, 1);

const HEAR = 70, FROZEN = 3; // m; streams narrower than this (m) are snowed under in winter (js/streams.js SMALL)
const boxed = (pts, o, pad = 0) => {
  const b = { ...o, pts, x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
  for (let i = 0; i < pts.length; i += 2) { b.x0 = Math.min(b.x0, pts[i] - pad); b.x1 = Math.max(b.x1, pts[i] + pad); b.z0 = Math.min(b.z0, pts[i + 1] - pad); b.z1 = Math.max(b.z1, pts[i + 1] + pad); }
  return b;
};
const inBox = (b, x, z) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1;
let water = null, woods = null;

/** The nearest running water: { x, z, d, width } or null */
export function streamNear(x, z, winter = false) {
  water ??= STREAMS.streams.filter((s) => s.kind !== 'ditch' && !s.intermittent).map((s) => boxed(s.pts, { width: s.width }, HEAR));
  let best = null, d2 = HEAR * HEAR;
  for (const s of water) {
    if ((winter && s.width < FROZEN) || !inBox(s, x, z)) continue;
    const p = s.pts;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], t = clamp(((x - p[i]) * dx + (z - p[i + 1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      const qx = p[i] + t * dx, qz = p[i + 1] + t * dz, e = (qx - x) ** 2 + (qz - z) ** 2;
      if (e < d2) { d2 = e; best = { x: qx, z: qz, width: s.width }; }
    }
  }
  return best && Object.assign(best, { d: Math.sqrt(d2) });
}

function inRing(r, x, z) {
  let odd = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) odd = !odd;
  return odd;
}
/** Whether (x, z) lies in a wood */
export function inWood(x, z) {
  woods ??= DAVOS_DATA.parks.filter((p) => p.kind === 'wood').map((p) => boxed(p.ring, { holes: p.holes || [] }));
  return woods.some((w) => inBox(w, x, z) && inRing(w.pts, x, z) && !w.holes.some((h) => inRing(h, x, z)));
}

/** The bell towers: `up` m over the ground, `hz` the note of the bell that strikes the hours. They ring at eleven and at seven in the evening */
export const TOWERS = [
  { id: 'st-johann', x: ST_JOHANN.centre[0], z: ST_JOHANN.centre[1], up: 38, hz: 233 },
  { id: 'st-theodul', x: ST_THEODUL.origin[0], z: ST_THEODUL.origin[1], up: 18, hz: 392 },
  { id: 'marienkirche', x: MARIENKIRCHE.origin[0], z: MARIENKIRCHE.origin[1], up: 24, hz: 311 },
  { id: 'monstein', x: -4188.6, z: 9424.8, up: 12, hz: 440 }
];
const RINGS = [11 * 60, 19 * 60], LONG = 20; // min of the day; how long (a game minute is about a second)
export const ringing = (minute) => Math.max(0, ...RINGS.map((at) => span(minute, at, at + 2, at + LONG - 5, at + LONG)));

/** The hour struck between two looks at the clock (min of the day): 1..12 strokes, 0 for none. Not after a jump of the
 *  clock or in a time lapse, and not where the bells ring at that hour */
export function struck(was, minute) {
  const step = (minute - was + 1440) % 1440, hour = Math.floor(minute / 60);
  if (!(step > 0 && step < 5) || Math.floor(was / 60) === hour || RINGS.includes(hour * 60)) return 0;
  return hour % 12 || 12;
}

// A bell struck once: its partials to the strike note [ratio, level, s to die away], the pairs beating a little
const PARTIALS = [[0.5, 0.5, 2.2], [0.502, 0.3, 2.1], [1, 0.8, 1.5], [1.183, 0.6, 1.2], [1.187, 0.35, 1.2], [1.506, 0.25, 0.8], [2, 0.9, 0.9], [2.008, 0.4, 0.9], [2.514, 0.3, 0.45], [2.662, 0.2, 0.4], [3.011, 0.35, 0.35], [4.166, 0.2, 0.2], [5.433, 0.12, 0.1]];
const TOLL = 6, EVERY = 2.1; // s: how long a stroke sounds, from one to the next
const NOTE = 326; // Hz: the strike note of church-strike.mp3 (its loudest partial, an octave up, at 652)
function strokeOf(ctx, hz) {
  const rate = ctx.sampleRate, buffer = ctx.createBuffer(1, Math.round(rate * TOLL), rate), d = buffer.getChannelData(0);
  for (const [ratio, level, decay] of PARTIALS) {
    const w = 2 * Math.PI * hz * ratio / rate, fall = Math.exp(-1 / (decay * rate));
    for (let i = 0, e = level; i < d.length; i++, e *= fall) d[i] += e * Math.sin(w * i + ratio);
  }
  let top = 0;
  for (let i = 0; i < d.length; i++) { d[i] *= Math.min(1, i / (0.003 * rate), (d.length - i) / (0.3 * rate)); top = Math.max(top, Math.abs(d[i])); }
  for (let i = 0; i < d.length; i++) d[i] *= 0.8 / top;
  return buffer;
}

/** The hours struck by the church towers within hearing: update() every look of js/audio-system.js ambience() */
export class ChurchClocks {
  constructor(audio, { minute, ground }) { Object.assign(this, { audio, minute, ground, was: null, jobs: [], strokes: new Map() }); }
  update(x, z) {
    const a = this.audio, ctx = a.context, now = ctx.currentTime, m = this.minute(), n = this.was === null ? 0 : struck(this.was, m);
    this.was = m;
    if (m % 60 > 50 && TOWERS.some((t) => Math.hypot(t.x - x, t.z - z) < 700)) a.effects?.get('church-strike');
    if (n) for (const t of TOWERS) if (Math.hypot(t.x - x, t.z - z) < 700) {
      for (const j of this.jobs) if (j.t === t) j.left = 0; // (the hour before may still ring out: by night an hour is half a minute)
      const recorded = !!a.effects?.get('church-strike');
      if (!recorded && !this.strokes.has(t.id)) this.strokes.set(t.id, strokeOf(ctx, t.hz));
      const emitter = a.spatial(90);
      // (no two clocks strike at quite the same moment)
      this.jobs.push({ t, recorded, emitter, left: n, next: now + 0.05 + 1.3 * TOWERS.indexOf(t), fresh: true, place: { x: t.x, y: this.ground(t.x, t.z) + t.up, z: t.z } });
    }
    this.jobs = this.jobs.filter((j) => {
      if (!j.left && now > j.next + TOLL * 1.5) { j.emitter.dispose(); return false; }
      j.emitter.update(j.place, a.listener, now, 700, j.fresh); j.fresh = false;
      if (j.left && now >= j.next - 0.15) {
        const at = Math.max(now, j.next);
        j.left--; j.next = at + EVERY;
        if (j.recorded) { a.effects.play('church-strike', 0.42, j.emitter.input, { cue: CUES['church-strike'][TOWERS.indexOf(j.t) % 2], rate: j.t.hz / NOTE, after: at - now }); return true; }
        const src = ctx.createBufferSource(), gain = ctx.createGain();
        src.buffer = this.strokes.get(j.t.id); gain.gain.value = 0.3;
        src.connect(gain).connect(j.emitter.input); src.onended = () => gain.disconnect(); src.start(at);
      }
      return true;
    });
  }
}

/** How loud each crowd's recording is with a hundred people about */
const MURMURS = { 'crowd-murmur': 0.2, 'crowd-winter': 0.24, 'festival-crowd': 0.34, 'crowd-cowbells': 0.22 };
const about = (hours, h) => (hours[0] < hours[1] ? h >= hours[0] && h < hours[1] : h >= hours[0] || h < hours[1]);
/** The people of an event round (x, z): { n, x, z } the middle of those within `reach` m, or null */
export function crowdNear(set, x, z, hour, reach = 55) {
  let n = 0, sx = 0, sz = 0;
  for (const p of set?.crowd || []) if (Math.abs(p.x - x) < reach && Math.abs(p.z - z) < reach && about(p.hours || set.hours, hour)) { n++; sx += p.x; sz += p.z; }
  return n >= 12 ? { n, x: sx / n, z: sz / n } : null;
}

/** `ground(x, z)`: the height there; `winter()`, `minute()`: the clock's; `rain()` 0..1; `event()`: the EventSet that stands, or null */
export function createSoundscape({ ground, winter, minute, rain = () => 0, event = () => null }) {
  return (x, y, z) => {
    const out = [], cold = winter(), m = minute(), high = y - ground(x, z);
    if (high < 60) {
      const s = streamNear(x, z, cold);
      if (s) out.push({ id: 'stream', name: 'mountain-stream', level: 0.28 * clamp(0.4 + s.width / 12, 0.4, 1) * (cold ? 0.6 : 1), place: { x: s.x, y: ground(s.x, s.z) + 0.3, z: s.z }, ref: 4 + Math.min(4, s.width / 3), range: HEAR });
      const song = cold ? 0 : span(m, 285, 330, 600, 690) * (1 - rain());
      if (song > 0 && inWood(x, z)) out.push({ id: 'birds', name: 'forest-birds', level: 0.23 * song });
      const set = event(), c = crowdNear(set, x, z, m / 60), name = set?.murmur || (cold ? 'crowd-winter' : 'crowd-murmur');
      for (const s of set?.sounds || []) if (about(s.hours, m / 60) && Math.hypot(s.x - x, s.z - z) < s.range) out.push({ id: s.id, name: s.name, level: s.level, place: { x: s.x, y: s.y, z: s.z }, ref: s.ref, range: s.range });
      if (c) out.push({ id: name, name, level: MURMURS[name] * Math.min(1, 0.4 + c.n / 100), place: { x: c.x, y: ground(c.x, c.z) + 1.6, z: c.z }, ref: 12, range: 90 });
    }
    const bells = ringing(m);
    if (bells > 0) for (const t of TOWERS) if (Math.hypot(t.x - x, t.z - z) < 700) out.push({ id: t.id, name: 'church-bells', level: 0.14 * bells, place: { x: t.x, y: ground(t.x, t.z) + t.up, z: t.z }, ref: 90, range: 700 });
    return out;
  };
}
