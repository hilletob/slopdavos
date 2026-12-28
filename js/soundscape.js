import { DAVOS_DATA } from './davos-geodata.js';
import { STREAMS } from './streams-data.js';
import { ST_JOHANN } from './st-johann-data.js';
import { ST_THEODUL } from './st-theodul-data.js';
import { MARIENKIRCHE } from './marienkirche-data.js';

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

/** The bell towers: `up` m over the ground. They ring at eleven and at seven in the evening */
export const TOWERS = [
  { id: 'st-johann', x: ST_JOHANN.centre[0], z: ST_JOHANN.centre[1], up: 38 },
  { id: 'st-theodul', x: ST_THEODUL.origin[0], z: ST_THEODUL.origin[1], up: 18 },
  { id: 'marienkirche', x: MARIENKIRCHE.origin[0], z: MARIENKIRCHE.origin[1], up: 24 },
  { id: 'monstein', x: -4188.6, z: 9424.8, up: 12 }
];
const RINGS = [11 * 60, 19 * 60], LONG = 20; // min of the day; how long (a game minute is about a second)
export const ringing = (minute) => Math.max(0, ...RINGS.map((at) => span(minute, at, at + 2, at + LONG - 5, at + LONG)));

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
