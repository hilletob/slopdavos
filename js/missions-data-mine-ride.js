import { clamp, lerp, mineRandom } from './mine-cave.js';

// js/missions-data-mine-ride.js
// The ride out of the Silberberg on the ore cart (the end of js/missions-data-mine-ore.js; drawn by js/missions-mine-ride.js):
// the old haulage gallery as a track and the rules of the ride, without three.js and the DOM.
//
// The cart steers itself. The player leans into the bends (the faster, the more it takes: too fast or upright, and the
// cart tips and sheds ore), ducks under the beams, brakes before the hairpin, but not before the gap in the track, which
// wants speed, sets the points at the two forks by leaning the way he wants to go, and picks ore off the walls in the
// straights by leaning towards it. The dust of the collapse is behind him all the way.
//
// The track: its middle line in steps of 1 m (x, z, y, heading, grade, bend: 1/m, + to the right), its own frame with the start at
// the origin, +z ahead.

export const RIDE = {
  start: 7, top: 18.5, pull: 9.81 * 0.82, drag: 0.0034, roll: 0.14, brake: 8.5, crawl: 4.5, // m/s, m/s²
  hold: 3.4, lean: 6.4, // m/s² to the side: what the cart takes upright, and leaning right in
  leanIn: 7, duckIn: 9, // 1/s: how fast the body follows
  beamAt: 0.6, // how low one must be under a beam
  jump: 11, // m/s the gap wants
  chase: 10.4, lag: 30, // the dust: its speed, how far back it begins
  grab: 0.5, // the lean that reaches the ore on the wall
  points: { duck: 25, grab: 40, silver: 90, bend: 6, fork: 40, jump: 70, beam: -40, tip: -60, block: -60, gap: -70, caught: -40, second: 9 },
  par: 82 // s: every second under it pays
};

// The gallery's pieces: { l: m, turn: ° (+ right), down: % , w: half the width, h: the height, pit: how far the floor lies below
// the track (trestles), and what waits in it }
const PIECES = [
  { l: 34, down: 13 },
  { l: 18, down: 9, beam: [10] },
  { l: 34, down: 9, turn: 62 },
  { l: 40, down: 9, grab: [[12, -1], [28, 1]] },
  { l: 30, down: 8, turn: -58 },
  { l: 14, down: 9 },
  { l: 46, down: 7, w: 5.6, h: 6.2, fork: { bad: -1 } },
  { l: 12, down: 9 },
  { l: 82, down: 8, turn: 105, w: 15, h: 15, pit: 11, hall: 'lake' },
  { l: 26, down: 10, beam: [15] },
  { l: 26, down: 9, turn: -68 },
  { l: 28, down: 9, turn: 74 },
  { l: 40, down: 10, beam: [12, 30] },
  { l: 52, down: 36, grab: [[24, 1, 's']] },
  { l: 24, down: 5, turn: -112, hairpin: true },
  { l: 40, down: 11, beam: [30], grab: [[16, -1]] },
  { l: 46, down: 7, w: 5.6, h: 6.2, fork: { bad: 1, ore: true } },
  { l: 44, down: 13 },
  { l: 60, down: 8, w: 12, h: 14, pit: 14, hall: 'fall', gap: [24, 31] },
  { l: 26, down: 9, turn: 66 },
  { l: 28, down: 9, turn: -72, beam: [27] },
  { l: 40, down: 10, grab: [[12, 1], [22, -1, 's'], [33, 1]] },
  { l: 22, down: 8, turn: 34, beam: [21] },
  { l: 34, down: 5, gate: 30 }
];

let track = null;
/** The track, laid once: { n, x, z, y, a (heading), bend, w, h, pit: Float32Array each, beams, grabs, forks, gap, halls, bends, gate, length } */
export function rideTrack() {
  if (track) return track;
  const n = PIECES.reduce((s, p) => s + p.l, 0) + 1, T = { n, length: n - 1, beams: [], grabs: [], forks: [], halls: [], bends: [], gap: null, gate: 0 };
  for (const k of ['x', 'z', 'y', 'a', 'bend', 'down', 'w', 'h', 'pit']) T[k] = new Float32Array(n);
  const raw = { bend: new Float32Array(n), down: new Float32Array(n), w: new Float32Array(n), h: new Float32Array(n), pit: new Float32Array(n) };
  let s = 0;
  for (const p of PIECES) {
    const k = p.turn ? (p.turn * Math.PI) / 180 / p.l : 0;
    for (let i = 0; i < p.l; i++) { raw.bend[s + i] = k; raw.down[s + i] = p.down / 100; raw.w[s + i] = p.w || 2.5; raw.h[s + i] = p.h || 4.3; raw.pit[s + i] = p.pit || 0; }
    for (const b of p.beam || []) T.beams.push(s + b);
    for (const [g, side, kind] of p.grab || []) T.grabs.push({ s: s + g, side, silver: kind === 's' });
    if (p.fork) { T.forks.push({ from: s + 3, to: s + p.l - 3, bad: p.fork.bad, ore: !!p.fork.ore }); if (p.fork.ore) for (const g of [18, 23, 28]) T.grabs.push({ s: s + g, side: 0, lane: -p.fork.bad }); }
    if (p.hall) T.halls.push({ kind: p.hall, from: s, to: s + p.l });
    if (p.turn) T.bends.push({ from: s, to: s + p.l, side: Math.sign(p.turn), k: Math.abs(k), hairpin: !!p.hairpin });
    if (p.gap) T.gap = { from: s + p.gap[0], to: s + p.gap[1] };
    if (p.gate) T.gate = s + p.gate;
    s += p.l;
  }
  for (const key in raw) raw[key][n - 1] = raw[key][n - 2];
  // (the pieces run into one another: a bend is eased in and out over 8 m)
  const soft = (src, out, r) => { for (let i = 0; i < n; i++) { let v = 0, w = 0; for (let j = -r; j <= r; j++) { const q = clamp(i + j, 0, n - 1), k = r + 1 - Math.abs(j); v += src[q] * k; w += k; } out[i] = v / w; } };
  soft(raw.bend, T.bend, 5); soft(raw.down, T.down, 6); soft(raw.w, T.w, 3); soft(raw.h, T.h, 3); soft(raw.pit, T.pit, 2);
  for (let i = 1; i < n; i++) {
    T.a[i] = T.a[i - 1] - T.bend[i - 1]; // (x to the left of +z: a turn to the right lowers the heading)
    T.x[i] = T.x[i - 1] + Math.sin((T.a[i] + T.a[i - 1]) / 2); T.z[i] = T.z[i - 1] + Math.cos((T.a[i] + T.a[i - 1]) / 2);
    T.y[i] = T.y[i - 1] - T.down[i - 1];
  }
  T.beams.sort((a, b) => a - b); T.grabs.sort((a, b) => a.s - b.s);
  return track = T;
}
/** How far to the side the two lanes of a fork lie at s (0 outside one) */
export function laneShift(T, s) {
  for (const f of T.forks) if (s > f.from && s < f.to) { const k = Math.min(1, (s - f.from) / 9, (f.to - s) / 9); return 2.35 * k * k * (3 - 2 * k); }
  return 0;
}
/** The track at s: { x, y, z, a, bend, down, pit, w, h } (`side` m to the right of its middle) */
export function trackAt(T, s, side = 0, out = {}) {
  s = clamp(s, 0, T.length - 1e-3);
  const i = Math.floor(s), k = s - i;
  for (const q of ['x', 'y', 'z', 'a', 'bend', 'down', 'pit', 'w', 'h']) out[q] = lerp(T[q][i], T[q][i + 1], k);
  if (side) { out.x -= Math.cos(out.a) * side; out.z += Math.sin(out.a) * side; }
  return out;
}

export const createRide = () => {
  const T = rideTrack();
  return { T, s: 0, v: RIDE.start, t: 0, lean: 0, duck: 0, tilt: 0, lane: T.forks[0].bad, chase: -RIDE.lag, air: 0, shake: 0, points: 0, lost: 0, done: false,
    beams: T.beams.map(() => null), grabs: T.grabs.map(() => null), forks: T.forks.map(() => null), bends: T.bends.map(() => ({ over: 0, tipped: false, done: false })), gap: null, events: [], count: { ducked: 0, hit: 0, tipped: 0, got: 0 } };
};
const say = (r, kind, o = {}) => r.events.push({ kind, ...o });
const pay = (r, n) => { r.points += n; if (n < 0) r.lost -= n; return n; };

/** What comes next, for the display and the bots: { kind: 'lean' | 'duck' | 'brake' | 'fork' | 'fast' | 'grab' | 'gate', side, d (m), on } or null */
export function rideNext(r) {
  const { T, s, v } = r, look = 8 + v * 1.55, list = [];
  const add = (kind, at, o = {}) => { if (at - s < look) list.push({ kind, d: at - s, ...o }); };
  T.beams.forEach((b, i) => { if (!r.beams[i] && b > s) add('duck', b); });
  for (const b of T.bends) {
    if (b.to - 5 < s) continue;
    const max = Math.sqrt((RIDE.hold + RIDE.lean) / b.k);
    if (b.hairpin && v > max && b.from - s < 46) list.push({ kind: 'brake', d: Math.max(0, b.from - s), on: true });
    else add('lean', Math.max(s, b.from), { side: b.side, on: s >= b.from - 2 });
  }
  T.forks.forEach((f, i) => { if (!r.forks[i] && f.from > s) add('fork', f.from, { side: -f.bad, set: r.lane, ore: f.ore }); });
  if (T.gap && !r.gap) add('fast', T.gap.from);
  T.grabs.forEach((g, i) => { if (!r.grabs[i] && g.side && g.s > s) add('grab', g.s, { side: g.side, silver: g.silver }); });
  if (T.gate > s) add('gate', T.gate);
  list.sort((a, b) => (b.kind === 'brake') - (a.kind === 'brake') || a.d - b.d);
  return list;
}

/** A step of the ride; input { left, right, duck, brake } (0..1 each) */
export function stepRide(r, input, dt) {
  if (r.done) return r;
  const { T } = r, R = RIDE, P = R.points, here = trackAt(T, r.s), before = r.s;
  r.t += dt;
  const to = clamp((+input.right || 0) - (+input.left || 0), -1, 1), low = input.duck ? 1 : 0;
  r.duck += (low - r.duck) * (1 - Math.exp(-R.duckIn * dt));
  r.lean += (to * (1 - 0.6 * r.duck) - r.lean) * (1 - Math.exp(-R.leanIn * dt)); // (low in the box one cannot lean far)
  // the points: set by leaning towards the lane one wants, until the cart is on them
  const fork = T.forks.findIndex((f, i) => !r.forks[i] && f.from > r.s && f.from - r.s < 42);
  if (fork >= 0 && Math.abs(to) > 0.4 && Math.sign(to) !== r.lane) { r.lane = Math.sign(to); say(r, 'points', { side: r.lane }); }
  // the speed
  const flying = r.air > 0;
  let acc = flying ? 0 : R.pull * here.down * (1 + 0.12 * r.duck) - R.roll - R.drag * r.v * r.v;
  if (!flying && input.brake) acc -= R.brake * clamp(+input.brake, 0, 1) * (r.v > R.crawl ? 1 : 0);
  r.braking = !flying && !!input.brake && r.v > R.crawl;
  r.v = clamp(r.v + acc * dt, R.crawl * 0.8, R.top);
  r.s += r.v * dt;
  if (r.air > 0) r.air = Math.max(0, r.air - dt);
  r.shake = Math.max(0, r.shake - dt);
  // the bend: what pushes the cart over, and what the body holds against it
  const push = r.v * r.v * Math.abs(here.bend), side = Math.sign(here.bend), inward = r.lean * side;
  const over = push - R.hold - R.lean * inward;
  // (hanging out over the side on the straight tips it as well, slowly)
  const idle = push < 1 ? Math.max(0, Math.abs(r.lean) - 0.55) * 2.2 : 0;
  r.tilt = clamp(r.tilt + (over > 0 ? over * 0.42 : idle > 0 && r.tilt < 0.5 ? idle * 0.4 : -2.4) * dt, 0, 1);
  r.tiltSide = push > 1 ? -side : r.tiltSide || 0;
  const bend = T.bends.findIndex((b) => r.s >= b.from - 3 && r.s < b.to + 3), B = r.bends[bend];
  if (B) { B.top = Math.max(B.top || 0, r.v); if (r.tilt >= 1) { B.tipped = true; r.tilt = 0; r.v *= 0.55; r.shake = 0.7; r.count.tipped++; say(r, 'tip', { n: pay(r, P.tip) }); } }
  T.bends.forEach((b, i) => { const q = r.bends[i]; if (!q.done && r.s > b.to) { q.done = true; if (!q.tipped) { const n = Math.round(P.bend * clamp((q.top || 0) - 8, 0, 8)); if (n > 0) say(r, 'bend', { n: pay(r, n) }); } } });
  const passed = (at) => before < at && r.s >= at;
  T.beams.forEach((b, i) => {
    if (r.beams[i] || !passed(b)) return;
    r.beams[i] = r.duck >= R.beamAt ? 'ducked' : 'hit';
    if (r.beams[i] === 'ducked') { r.count.ducked++; say(r, 'duck', { n: pay(r, P.duck) }); } else { r.count.hit++; r.v *= 0.72; r.shake = 0.6; say(r, 'beam', { n: pay(r, P.beam) }); }
  });
  T.grabs.forEach((g, i) => {
    if (r.grabs[i] || !passed(g.s)) return;
    const ok = g.side ? r.lean * g.side > R.grab : r.lane === g.lane;
    r.grabs[i] = ok ? 'got' : 'missed';
    if (ok) { r.count.got++; say(r, 'grab', { n: pay(r, g.silver ? P.silver : P.grab), silver: g.silver, side: g.side }); }
  });
  T.forks.forEach((f, i) => {
    if (r.forks[i] || !passed(f.from + 14)) return;
    r.forks[i] = r.lane === f.bad ? 'bad' : 'good';
    if (r.lane === f.bad) { r.v *= 0.45; r.shake = 0.9; r.count.hit++; say(r, 'block', { n: pay(r, P.block) }); } else say(r, 'fork', { n: pay(r, P.fork) });
    if (T.forks[i + 1]) r.nextLane = T.forks[i + 1].bad;
  });
  // (the next points stand against him again)
  if (r.nextLane !== undefined && laneShift(T, r.s) === 0 && T.forks.every((f, i) => !r.forks[i] || r.s > f.to)) { r.lane = r.nextLane; r.nextLane = undefined; }
  if (T.gap && !r.gap && passed(T.gap.from)) {
    const w = T.gap.to - T.gap.from;
    if (r.v >= R.jump) { r.gap = 'jumped'; r.air = r.airOf = (w + 1) / r.v; say(r, 'jump', { n: pay(r, P.jump) }); } else { r.gap = 'fell'; r.s = T.gap.to; r.v = 6; r.shake = 1.1; r.count.hit++; say(r, 'gap', { n: pay(r, P.gap) }); }
  }
  // the dust behind
  r.chase = Math.max(r.chase + R.chase * dt, r.s - 60);
  if (r.chase > r.s - 3) { r.chase = r.s - R.lag; r.v = Math.min(R.top, r.v + 3.5); r.shake = 0.5; say(r, 'caught', { n: pay(r, P.caught) }); }
  if (r.s >= T.length - 1) { r.done = true; const n = Math.max(0, Math.round((R.par - r.t) * P.second)); say(r, 'out', { n: n ? pay(r, n) : 0 }); }
  return r;
}
/** How far the cart is off the middle of the track now, + to the right */
export const rideSide = (r) => laneShift(r.T, r.s) * r.lane;

/** A driver: `skill` 0 (slow, forgets) .. 1 */
export function rideBot(skill = 1, seed = 1) {
  const rnd = mineRandom(seed), mood = new Map();
  return (r) => {
    const out = { left: 0, right: 0, duck: 0, brake: 0 };
    const lean = (side, k = 1) => { if (side > 0) out.right = k; else out.left = k; };
    for (const c of rideNext(r)) {
      const key = `${c.kind}${Math.round(r.s + c.d)}`;
      const known = [...mood.keys()].find((k) => k.startsWith(c.kind) && Math.abs(+k.slice(c.kind.length) - r.s - c.d) < 4);
      const m = c.kind === 'lean' ? mood.get(`lean${r.T.bends.findIndex((b) => b.to - 5 >= r.s)}`) : mood.get(known);
      const q = m || { sees: rnd() < 0.42 + 0.58 * skill, late: (1 - skill) * rnd() * 0.55 };
      if (!m) mood.set(c.kind === 'lean' ? `lean${r.T.bends.findIndex((b) => b.to - 5 >= r.s)}` : known || key, q);
      if (!q.sees) continue;
      const s = c.d / Math.max(4, r.v) + q.late;
      if (c.kind === 'duck' && s < 0.42 && c.d / r.v < 0.42) out.duck = 1;
      else if (c.kind === 'lean' && s < 0.22 && !out.duck) lean(c.side);
      else if (c.kind === 'brake') out.brake = 1;
      else if (c.kind === 'fork' && c.set !== c.side) lean(c.side);
      else if (c.kind === 'grab' && s < 0.4 && !out.left && !out.right) lean(c.side);
    }
    return out;
  };
}
