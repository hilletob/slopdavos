import { msg } from './messages.js';

// js/missions-data-rega.js
// The Rega in winter, two missions (js/missions-data.js spreads REGA_MISSIONS into MISSIONS and re-exports REGA_MISSION;
// js/missions-rega.js is the runtime). No three.js and no DOM in here: tests/missions-rega.test.mjs plays both with bots.
//
//   rega-lawine   a slab has gone on the north-east flank of the Hanengretji (LV95 ~2778610/1184910, 2540 m; 35-42° over
//                 100 m of height on swissALTI3D, orange and red on swisstopo's slope classes) and run out onto the
//                 Tirmetboda. Four of a party of five are buried. The crew comes from the air: where to put the dog team down
//                 (not on the debris, not under the part of the slope that is still loaded, out of the rotor's own snow
//                 cloud), then the search with three senses at once: the transceiver for the two who wear one, the dog sent
//                 across the wind for whoever does not, the eyes for what sticks out. Then who goes first, and the winch.
//   rega-rettung  a snowboarder on the Jakobshorn's east flank above the Dischma (30°, no level ground within 200 m) in a
//                 gusty south-west wind over the crest. Four parties on the slope make signs: only both arms up means "yes, we
//                 need help". Nothing to land on: one skid is held against the slope while the doctor steps out, and again,
//                 the wind turned, while the patient is loaded. Home round the rough air in the lee, gently.
// The accidents and the people are made up. What a buried person's chances do with the minutes follows the Swiss survival
// curve (Rauch et al., JAMA Network Open 2024: over 90 % within ten minutes, about 30 % after 35); in the game it is the
// state somebody is dug out in, and everyone lives. One second here is six out there.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
const dist2d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const share = (t, good, poor) => clamp((poor - t) / (poor - good), 0, 1);
const fmt = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`);
const H0 = 1558; // (the game's zero, m above the sea: js/davos-frame.js)

/** The Rega's pad on the Spital's roof (js/missions.js gives the built one's position to the runtime, which puts it here) */
export const PAD = { x: -1139, z: 924.5, r: 7 };
export const softness = (v) => share(v, 1.0, 5);
const LIMIT = 13 * 60000;
const late = (ctx) => (ctx.t > LIMIT ? 'Too late: a second crew has taken over.' : null);

/** Gusts: -1..1, never the same twice, `s` another one */
export const gust = (t, s = 0) => clamp(0.55 * Math.sin(t * 0.83 + s * 1.7) + 0.4 * Math.sin(t * 1.71 + s * 3.1 + 1) + 0.3 * Math.sin(t * 3.3 + s * 5.3 + 2), -1, 1);

/** Landing on the Spital's pad, the last step of both; `points(g, ctx)` is asked once */
const padDown = (g, ctx) => {
  const down = ctx.mode === 'helicopter' && dist2d(ctx, PAD) < PAD.r && ctx.agl < 1 && Math.abs(ctx.speed) < 0.6 && Math.abs(ctx.verticalSpeed) < 0.6;
  g.padT = down ? g.padT + ctx.dt : 0;
  if (g.padT < 0.8) return false;
  if (!g.doneT) { g.doneT = Math.max(1, ctx.t / 1000); g.padSoft = softness(g.vs); }
  return true;
};
/** The speed of the sink just before the ground */
const touch = (g, ctx) => { if (ctx.agl > 0.35 && ctx.agl < 3) g.vs = Math.max(0, -ctx.verticalSpeed); };

// =========================================================================================================================
// 1. The avalanche
// The debris in a frame of its own: u metres down the way it ran, v metres to its right
const RUN = { x: 0.69, z: -0.724 };
export const FIELD = { x: -3785, z: 478, u0: -74, u1: 46, half: 34, yaw: Math.atan2(RUN.x, RUN.z) };
export const onField = (u, v) => ({ x: FIELD.x + RUN.x * u - RUN.z * v, z: FIELD.z + RUN.z * u + RUN.x * v });
export const fieldAt = (x, z) => { const dx = x - FIELD.x, dz = z - FIELD.z; return { u: dx * RUN.x + dz * RUN.z, v: -dx * RUN.z + dz * RUN.x }; };
/** Half the debris' width at u */
export const fieldHalf = (u) => { const k = clamp((u - FIELD.u0) / (FIELD.u1 - FIELD.u0), 0, 1); return FIELD.half * (0.55 + 0.45 * Math.sin(Math.min(1, k * 1.5) * Math.PI / 2)) * Math.sqrt(clamp((1 - k) * 5, 0, 1)); };
/** Metres from the debris' edge, negative on it */
export function edgeOf(x, z) {
  const { u, v } = fieldAt(x, z), du = Math.max(FIELD.u0 - u, u - FIELD.u1, 0), h = fieldHalf(clamp(u, FIELD.u0, FIELD.u1 - 6));
  return du > 0 ? Math.hypot(du, Math.max(0, Math.abs(v) - h)) : Math.max(Math.abs(v) - h, u - FIELD.u1, FIELD.u0 - u);
}
/** The part of the slope beside the slab that has not gone, with where it would run to */
export const LOADED = { u: -78, v: 78, ru: 112, rv: 42 };
export const underLoaded = (x, z) => { const p = fieldAt(x, z); return ((p.u - LOADED.u) / LOADED.ru) ** 2 + ((p.v - LOADED.v) / LOADED.rv) ** 2 < 1; };

export const AVA = {
  start: { x: -1900, z: 1350, heading: Math.atan2(FIELD.x + 1900, FIELD.z - 1350) },
  minute: 4, perS: 0.1, // (the alarm's minute; a second of the game is six of theirs)
  near: 14, far: 130, flat: 13, steep: 27, landS: 0.8, hoverS: 2.8,
  wash: { agl: 11, grow: 0.24, fade: 0.7 },
  quiet: 38, seenR: 12, // (s without a find until the one who got away points to where another was last seen, within so many m)
  walk: 0.62, // (of the game's own pace: over blocks of snow)
  beacon: { range: 30, fine: 3 }, eyes: 7,
  probe: { gap: 0.36, step: 0.34, reach: 0.34 },
  dig: { perM: 17, helper: 0.62, scoop: 2.7, poor: 1.1, gap: 0.3, period: 1.15, band: 0.17, pace: 2.4 },
  dog: { run: 6.8, trail: 3.3, ahead: 40, sway: 8, sniff: 0.1, digS: 1.6 }
};
/** The state somebody is dug out in, after so many minutes under the snow (0..1) */
const CURVE = [[0, 0.98], [10, 0.92], [15, 0.78], [20, 0.62], [25, 0.48], [30, 0.38], [35, 0.31], [60, 0.24], [130, 0.18]];
export function stateAfter(min) {
  let i = 1;
  while (i < CURVE.length - 1 && CURVE[i][0] < min) i++;
  const [a, p] = CURVE[i - 1], [b, q] = CURVE[i];
  return p + (q - p) * clamp((min - a) / (b - a), 0, 1);
}
export const LAWINE_POINTS = { soft: 80, near: 100, clear: 120, find: 380, seen: 120, probe: 40, strokeFree: 3, first: 150, second: 100, winch: 200, bump: 40, pad: 120, time: 300, timeFast: 265, timeSlow: 420 };
/** What somebody dug out is worth: by the chances they still had, nothing at the curve's foot; whose hand and ski stuck out had air all along */
export const findPoints = (p) => (p.kind === 'part' ? LAWINE_POINTS.seen : Math.round(LAWINE_POINTS.find * clamp((p.state - 0.32) / 0.56, 0, 1)));

/** Who lies where: two with a transceiver, one without, one with a glove and a ski out of the snow */
export function bury(rnd = Math.random) {
  const at = [[-52, -30], [-16, -2], [10, 22], [31, 40]], kinds = ['beacon', 'dog', 'beacon', 'part'];
  for (let i = 3; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  let side = rnd() < 0.5 ? 1 : -1;
  return at.map(([a, b], i) => {
    const kind = kinds[i], u = a + (b - a) * rnd(), v = side * (5 + rnd() * (fieldHalf(u) - 13));
    side = -side;
    const depth = kind === 'part' ? 0.35 : kind === 'dog' ? 0.75 + rnd() * 0.3 : 0.9 + rnd() * 0.5, yaw = rnd() * Math.PI * 2;
    return { i, kind, ...onField(u, v), depth, yaw, found: false, by: null, strokes: 0, work: depth * AVA.dig.perM, dug: 0, out: false, minute: 0, state: 0, care: null };
  });
}
export function createLawine(rnd = Math.random) {
  const a = 0.5 + rnd() * 0.5, s = rnd() < 0.5 ? 1 : -1; // (the wind blows across the debris, a little down it)
  return {
    people: bury(rnd), wind: { x: RUN.x * Math.cos(a) * 0.6 - RUN.z * s * Math.sin(a + 0.6), z: RUN.z * Math.cos(a) * 0.6 + RUN.x * s * Math.sin(a + 0.6) },
    white: 0, washed: false, warned: 0, down: 0, vs: 0, put: null, putPts: 0,
    dog: null, helpers: [], probe: null, dig: { c: 0, dir: 1, wait: 0 }, held: false, sent: false, near: null, signal: null, order: 0, searchT: 0, quietT: 0, seen: null,
    picks: [], best: [], winch: null, winchPts: [], padT: 0, padSoft: 0, doneT: 0, t: 0, events: []
  };
}
export const minuteOf = (g) => AVA.minute + g.t * AVA.perS;
const allOut = (g) => g.people.every((p) => p.out);

/** May the team be put down here: { ok, hover (steep: they jump out of the hover), why } */
export function dropOk(x, z, slope) {
  const e = edgeOf(x, z);
  if (underLoaded(x, z)) return { ok: false, why: 'Not here: the slope above has not gone yet' };
  if (e < AVA.near) return { ok: false, why: 'Off the debris: the rotor wind wipes out what the dog should smell' };
  if (e > AVA.far) return { ok: false, why: 'Too far: they would wade for minutes' };
  if (slope > AVA.steep) return { ok: false, why: 'Too steep: the rotor would touch the slope' };
  return { ok: true, hover: slope > AVA.flat, why: null };
}

/** A frame in the helicopter before the team is out: its own snow cloud, the wash over the debris */
export function stepDrop(st, ctx) {
  const g = st.game, W = AVA.wash, dt = ctx.dt;
  touch(g, ctx);
  const low = clamp(1 - ctx.agl / W.agl, 0, 1);
  g.white = clamp(g.white + (low > 0 ? W.grow * (0.35 + low) * dt : -W.fade * dt), 0, 1);
  g.warned = Math.max(0, g.warned - dt);
  const e = edgeOf(ctx.x, ctx.z);
  if (!g.put && e < 4 && ctx.agl < 16 && !g.warned) { g.warned = 6; if (!g.washed) { g.washed = true; g.events.push({ kind: 'wash' }); } }
}

// --- On the debris ---------------------------------------------------------------------------------------------------------
/** The team steps out at (x, z) */
export function setOut(g, x, z) {
  const c = onField(0, 0), a = Math.atan2(c.x - x, c.z - z), side = (k, back) => ({ x: x + Math.cos(a) * k - Math.sin(a) * back, z: z - Math.sin(a) * k - Math.cos(a) * back });
  g.dog = { ...side(-1.4, 0), yaw: a, v: 0, mode: 'heel', goal: null, t: 0, s: 0, scent: 0 };
  g.helpers = [{ ...side(2.6, 1.5), yaw: a, at: null }, { ...onField(FIELD.u1 + 5, 12), yaw: FIELD.yaw + Math.PI, at: null }]; // (the paramedic; the one who got away)
}
/** What the wind carries from `p` to (x, z): 0..1, a cone that widens and thins downwind; `more`: it takes its time up through the snow */
export function scentAt(p, wind, x, z, more = 1) {
  const l = Math.hypot(wind.x, wind.z) || 1, wx = wind.x / l, wz = wind.z / l, dx = x - p.x, dz = z - p.z, along = dx * wx + dz * wz, across = Math.abs(dx * wz - dz * wx);
  if (Math.hypot(dx, dz) < 1.6) return 1;
  const reach = (30 * more) / (0.6 + p.depth * 0.5);
  if (along < 0 || along > reach) return 0;
  return (1 - along / reach) * clamp(1 - across / ((1.3 + along * 0.34) * more), 0, 1) ** 0.5;
}
const go = (d, tx, tz, v, dt) => { const dx = tx - d.x, dz = tz - d.z, l = Math.hypot(dx, dz), s = Math.min(l, v * dt); if (l > 1e-3) { d.x += (dx / l) * s; d.z += (dz / l) * s; d.yaw += wrap(Math.atan2(dx, dz) - d.yaw) * Math.min(1, dt * 9); } d.v += ((l > 0.05 ? v : 0) - d.v) * Math.min(1, dt * 8); return l - s; };
function find(g, p, by) {
  if (p.found) return;
  p.found = true; p.by = by; p.order = ++g.order; g.quietT = 0; g.seen = null;
  g.events.push({ kind: 'found', i: p.i, by, depth: p.depth, strokes: p.strokes });
}
function stepDog(g, dt, me, send) {
  const d = g.dog, D = AVA.dog;
  if (send && d.mode === 'scent') g.events.push({ kind: 'lether' });
  else if (send && d.mode !== 'dig') { Object.assign(d, { mode: 'run', s: 0, from: { x: me.x, z: me.z }, dir: me.heading }); g.events.push({ kind: 'send' }); }
  g.searchT += dt; d.scent = 0; let best = null;
  const more = 1 + clamp((g.searchT - 45) / 60, 0, 1.6);
  for (const p of g.people) if (!p.found) { const s = scentAt(p, g.wind, d.x, d.z, more); if (s > d.scent) { d.scent = s; best = p; } }
  if (d.mode !== 'dig' && d.mode !== 'scent' && best && d.scent > D.sniff) { d.mode = 'scent'; d.goal = best.i; d.t = 0; g.events.push({ kind: 'scent' }); }
  if (d.mode === 'scent') {
    const p = g.people[d.goal];
    if (p.found) { d.mode = 'heel'; return; }
    d.t += dt;
    const l = dist2d(d, p), w = Math.min(2.4, l * 0.28) * Math.sin(d.t * 2.6), dx = (p.x - d.x) / (l || 1), dz = (p.z - d.z) / (l || 1);
    go(d, l < 1.2 ? p.x : p.x + dz * w - dx * l * 0.4, l < 1.2 ? p.z : p.z - dx * w - dz * l * 0.4, l < 0.6 ? 0.8 : D.trail, dt);
    if (l < 0.55) { d.mode = 'dig'; d.t = 0; d.v = 0; }
  } else if (d.mode === 'dig') { d.v = 0; if ((d.t += dt) > D.digS) { find(g, g.people[d.goal], 'dog'); d.mode = 'heel'; } }
  else if (d.mode === 'run') {
    d.s += D.run * 0.72 * dt;
    const sn = Math.sin(d.dir), cs = Math.cos(d.dir), w = Math.sin(d.s * 0.3) * D.sway * Math.min(1, d.s / 8);
    go(d, d.from.x + sn * (d.s + 1.5) + cs * w, d.from.z + cs * (d.s + 1.5) - sn * w, D.run, dt);
    if (d.s > D.ahead) d.mode = 'heel';
  } else {
    const h = me.heading, tx = me.x - Math.cos(h) * -1.2 + Math.sin(h) * 0.4, tz = me.z + Math.sin(h) * -1.2 + Math.cos(h) * 0.4, l = Math.hypot(tx - d.x, tz - d.z);
    if (l > 0.35) go(d, tx, tz, Math.min(D.run, 1 + l * 1.6), dt); else { d.v += -d.v * Math.min(1, dt * 8); d.yaw += wrap(h - d.yaw) * Math.min(1, dt * 4); }
  }
}
/** The offset of the n-th stroke of the probe round where it began: a spiral, a foot from hole to hole */
export function strokeAt(n, step = AVA.probe.step) { if (!n) return { x: 0, z: 0 }; const r = step * Math.sqrt(n / Math.PI) * 1.05, a = Math.sqrt(n * Math.PI * 4); return { x: Math.cos(a) * r, z: Math.sin(a) * r }; }
/** How far (x, z) is from the body, which lies 1.5 m long */
export function bodyDistance(p, x, z) { const sx = Math.sin(p.yaw), cz = Math.cos(p.yaw), dx = x - p.x, dz = z - p.z, t = clamp(dx * sx + dz * cz, -0.75, 0.75); return Math.hypot(dx - sx * t, dz - cz * t); }

/** A step of the search. `me`: { x, z, heading }, `inp`: { send, work } (held or pressed) */
export function stepSearch(g, dt, me, inp = {}) {
  const A = AVA, send = inp.send && !g.sent, press = inp.work && !g.held;
  g.sent = !!inp.send; g.held = !!inp.work;
  stepDog(g, dt, me, send);
  // nothing for a while: the one who got away shows where somebody was last seen
  if ((g.quietT += dt) > A.quiet && !g.seen) { const p = g.people.find((q) => !q.found); if (p) { const a = p.yaw * 2.3, r = A.seenR * 0.45; g.seen = { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r, r: A.seenR }; g.events.push({ kind: 'seen' }); } }
  // the eyes: a glove and a ski's tip
  for (const p of g.people) if (p.kind === 'part' && !p.found && dist2d(p, me) < A.eyes) find(g, p, 'eyes');
  // the transceiver: the nearest who sends and is not found
  const held = g.signal?.i ?? -1, pull = (i, d) => d * (i === held ? 0.7 : 1); // (it stays with the one it has until another is clearly nearer)
  g.signal = null;
  for (const p of g.people) if (p.kind === 'beacon' && !p.found) { const d = Math.hypot(dist2d(p, me), p.depth); if (d < A.beacon.range && (!g.signal || pull(p.i, d) < pull(g.signal.i, g.signal.d))) g.signal = { d, i: p.i, fine: d < A.beacon.fine + p.depth * 0.35, rel: wrap(Math.atan2(p.x - me.x, p.z - me.z) - me.heading) }; }
  // what the hands do: dig where somebody is found, else probe
  g.near = null;
  for (const p of g.people) if (p.found && !p.out && dist2d(p, me) < 2.6 && (g.near === null || dist2d(p, me) < dist2d(g.people[g.near], me))) g.near = p.i;
  const dg = g.dig;
  dg.wait -= dt; dg.c += dg.dir * (2 / A.dig.period) * dt;
  if (dg.c > 1) { dg.c = 2 - dg.c; dg.dir = -1; } else if (dg.c < 0) { dg.c = -dg.c; dg.dir = 1; }
  if (g.near !== null) {
    g.probe = null;
    if (press && dg.wait <= 0) { const full = Math.abs(dg.c - 0.5) < A.dig.band; dg.wait = A.dig.gap; g.people[g.near].dug += full ? A.dig.scoop : A.dig.poor; g.events.push({ kind: 'scoop', full }); }
  } else if (inp.work) {
    let q = g.probe;
    if (!q || Math.hypot(q.x - me.x, q.z - me.z) > 0.9) q = g.probe = { x: me.x, z: me.z, n: 0, wait: 0.12 };
    if ((q.wait -= dt) <= 0) {
      const o = strokeAt(q.n), x = q.x + o.x, z = q.z + o.z;
      q.wait = A.probe.gap; q.n++;
      const hit = g.people.find((p) => !p.found && p.kind !== 'part' && bodyDistance(p, x, z) < A.probe.reach);
      g.events.push({ kind: 'stroke', x, z, hit: !!hit });
      if (hit) { hit.strokes = q.n; g.probe = null; find(g, hit, 'probe'); }
    }
  }
  // the two with their shovels: whoever was found first
  const next = g.people.filter((p) => p.found && !p.out).sort((a, b) => a.order - b.order)[0] || null;
  g.helpers.forEach((h, k) => {
    h.at = null;
    if (!next) { h.v = 0; return; }
    const a = next.yaw + Math.PI / 2 + k * Math.PI, tx = next.x + Math.sin(a) * 1.35, tz = next.z + Math.cos(a) * 1.35, l = Math.hypot(tx - h.x, tz - h.z);
    if (l > 0.15) { const s = Math.min(l, A.dig.pace * dt); h.x += ((tx - h.x) / l) * s; h.z += ((tz - h.z) / l) * s; h.v = A.dig.pace; h.yaw = Math.atan2(tx - h.x, tz - h.z); } else { h.v = 0; h.at = next.i; h.yaw = a + Math.PI; next.dug += A.dig.helper * dt; }
  });
  for (const p of g.people) if (p.found && !p.out && p.dug >= p.work) {
    p.out = true; p.minute = minuteOf(g); p.state = p.kind === 'part' ? 0.96 : stateAfter(p.minute);
    g.events.push({ kind: 'out', i: p.i, pts: findPoints(p), state: p.state });
    if (allOut(g)) sortOut(g);
  }
}
/** Who is how badly off, once all are out: who lay longest under the snow is unconscious, the next has the thigh, ... */
export const CARES = [
  { id: 'breath', text: 'Unconscious, breathing slowly, very cold', pose: 'lie' },
  { id: 'thigh', text: 'Awake, thigh broken, pale', pose: 'lie' },
  { id: 'cold', text: 'Awake, shivers hard, tells all about it', pose: 'sit' },
  { id: 'wrist', text: 'Sprained wrist, wants to walk', pose: 'sit' }
];
export function sortOut(g) {
  const order = [...g.people].sort((a, b) => a.state - b.state);
  order.forEach((p, k) => { p.care = k; });
  g.best = order.map((p) => p.i);
}
/** Somebody is chosen for the winch: the points, or null */
export function choose(g, i) {
  if (g.picks.length >= 2 || g.picks.includes(i) || !g.people[i]?.out) return null;
  const k = g.picks.length, right = g.best[k] === i, P = LAWINE_POINTS, pts = right ? (k ? P.second : P.first) : g.best.indexOf(i) < 2 ? 50 : 0;
  g.picks.push(i); g.pickPts = (g.pickPts || 0) + pts;
  g.events.push({ kind: 'pick', i, right, pts, k });
  return pts;
}

// --- The winch ---------------------------------------------------------------------------------------------------------------
export const WINCH = { h: 19, g: 9.81, short: 2.2, push: 4.6, drag: 0.95, gust: 1.3, down: 5.2, up: 3.0, loaded: 2.0, damp: 0.24, clipR: 2.4, clipS: 1.2, bumpAt: 0.42, inAt: 0.2, far: 22 };
/** Where the two lie ready, from the point the winch works over (m) */
export const PICKUPS = [{ x: 0, z: 0 }, { x: 11, z: 5 }];
export const createWinch = (x = 15, z = -9) => ({ x, z, vx: 0, vz: 0, L: 3, ax: 0, az: 0, wx: 0, wz: 0, n: 0, stage: 'down', clip: 0, bumpT: 0, bumps: 0, swingSum: 0, upT: 0, t: 0, got: [], over: false, events: [] });
export const hookOf = (w) => ({ x: w.x + Math.sin(w.ax) * w.L, z: w.z + Math.sin(w.az) * w.L, y: WINCH.h - Math.cos(Math.hypot(w.ax, w.az)) * w.L });
export const swingOf = (w) => Math.hypot(w.ax, w.az);
/** One step of hoisting. `inp`: { x, z (-1..1, over the ground), reel (1 in, -1 out) }, `wind`: which way the gusts go */
export function stepWinch(w, dt, inp, wind = { x: 1, z: 0 }, W = WINCH) {
  if (w.over) return;
  w.t += dt; w.bumpT = Math.max(0, w.bumpT - dt);
  const l = Math.hypot(wind.x, wind.z) || 1, G = W.gust * (0.55 + 0.45 * gust(w.t, 3)) * gust(w.t * 0.8, 1), S = W.gust * 0.6 * gust(w.t, 5);
  const ax = inp.x * W.push - w.vx * W.drag + (wind.x * G - wind.z * S) / l, az = inp.z * W.push - w.vz * W.drag + (wind.z * G + wind.x * S) / l;
  w.vx += ax * dt; w.vz += az * dt; w.x = clamp(w.x + w.vx * dt, -W.far, W.far + 10); w.z = clamp(w.z + w.vz * dt, -W.far, W.far + 5);
  // the cable: longer or shorter, a pendulum that swings wider as it shortens
  const load = w.stage === 'up', reel = clamp(inp.reel, -1, 1), before = w.L;
  if (!(w.stage === 'down' && w.clip > 0)) w.L = clamp(w.L + (reel > 0 ? -(load ? W.loaded : W.up) * reel : -W.down * reel) * dt, W.short, W.h - 0.5);
  const dL = (w.L - before) / dt;
  for (const [a, v, acc] of [['ax', 'wx', ax], ['az', 'wz', az]]) {
    w[v] += (-(W.g * Math.sin(w[a]) + acc * Math.cos(w[a])) / w.L - 2 * (dL / w.L) * w[v] - W.damp * w[v] + (load ? 0.09 * gust(w.t, a === 'ax' ? 7 : 9) : 0)) * dt;
    w[a] = clamp(w[a] + w[v] * dt, -1, 1);
  }
  const hook = hookOf(w), swing = swingOf(w), P = LAWINE_POINTS;
  if (w.stage === 'down') {
    const p = PICKUPS[w.n], d = Math.hypot(hook.x - p.x, hook.z - p.z);
    w.d = d;
    if (d < W.clipR && hook.y < 1.7) { w.clip += dt; w.wx *= 1 - dt * 3.5; w.wz *= 1 - dt * 3.5; } // (the paramedic has hold of it)
    else w.clip = Math.max(0, w.clip - dt * 2);
    if (w.clip >= W.clipS) { w.stage = 'up'; w.clip = 0; w.bumps = 0; w.swingSum = 0; w.upT = 0; w.events.push({ kind: 'clip', n: w.n }); }
  } else {
    w.upT += dt; w.swingSum += swing * dt;
    if (swing > W.bumpAt && w.bumpT <= 0) { w.bumpT = 12; w.bumps++; w.events.push({ kind: 'bump' }); }
    if (w.L <= W.short + 0.05 && swing < W.inAt) {
      const calm = share(w.swingSum / w.upT, 0.07, 0.34), quick = share(w.t, 24, 70), pts = Math.max(20, Math.round(P.winch * (0.25 + 0.5 * calm + 0.25 * quick)) - w.bumps * P.bump);
      w.got.push(pts); w.events.push({ kind: 'aboard', n: w.n, pts });
      w.n++; w.stage = 'down'; w.t = 0; w.wx = w.wz = 0;
      if (w.n >= PICKUPS.length) w.over = true;
    }
  }
}

export function lawineScore(st) {
  const g = st.game, P = LAWINE_POINTS;
  let n = g.putPts + (g.pickPts || 0);
  for (const p of g.people) { if (p.out) n += findPoints(p); if (p.by === 'probe') n += Math.max(0, P.probe - 5 * Math.max(0, p.strokes - P.strokeFree)); }
  if (g.winch) for (const q of g.winch.got) n += q;
  if (g.doneT) n += Math.round(P.pad * g.padSoft + P.time * share(g.doneT, P.timeFast, P.timeSlow));
  return n;
}
const foundText = (g) => msg('Minute {m} · found {f} of 4 · out {o}', 'Minute {m} · gefunden {f} von 4 · ausgegraben {o}', { m: Math.round(minuteOf(g)), f: g.people.filter((p) => p.found).length, o: g.people.filter((p) => p.out).length });

export const LAWINE_MISSION = {
  id: 'rega-lawine',
  title: 'Rega: avalanche at the Hanengretji',
  intro: 'A slab has broken loose below the Hanengretji and buried four of a party of five. Every minute counts: after a quarter of an hour under the snow the chances fall steeply. Put the dog team down beside the debris, on level ground, not under the slope that has not gone yet; the rotor whirls up powder until you see nothing, so come down swiftly. Then search with all you have: send the dog across the wind, follow the transceiver, and keep your eyes open. Decide who goes first and bring two of them up on the winch without letting them swing. One second here is six out there.',
  mode: 'helicopter', season: 'winter', time: 'midday',
  features: ['regaLawine'], props: [],
  scoreMode: true, scoreUnit: 'pts',
  medals: { gold: 2150, silver: 1750, bronze: 1250 },
  timeLimitMs: LIMIT, colour: '#ff5a3c', icon: 'rega', pin: { x: -1146, z: 858 }, pad: PAD,
  finish: 'Two are at the Spital, the other two are drinking tea in the second helicopter, and the dog has had her sausage.',
  start: { ...AVA.start },
  createState(rnd) { return { game: createLawine(rnd), points: 0 }; },
  score: lawineScore,
  update(ctx, st) {
    const g = st.game;
    if (ctx.t > 0 && !g.doneT) g.t = ctx.t / 1000;
    if (ctx.mode === 'helicopter') { if (!g.put) stepDrop(st, ctx); else touch(g, ctx); }
    st.points = lawineScore(st);
  },
  objectives: [
    {
      id: 'fly', title: 'Fly to the avalanche',
      check(ctx, st) {
        const d = dist2d(ctx, FIELD);
        return { done: d < 260, fail: late(ctx), progress: null, text: msg('{d} to the Hanengretji · minute {m}', '{d} bis zum Hanengretji · Minute {m}', { d: fmt(d), m: Math.round(minuteOf(st.game)) }), target: { x: FIELD.x, z: FIELD.z }, hint: ctx.t < 8000 ? 'Up over the Grüenihora: the crown is at 2500 m' : null };
      }
    },
    {
      id: 'drop', title: 'Put the dog team down beside the debris',
      check(ctx, st) {
        const g = st.game, slope = ctx.slope ?? 0, can = dropOk(ctx.x, ctx.z, slope), slow = Math.abs(ctx.speed) < 1.8 && Math.abs(ctx.verticalSpeed) < 1.6;
        const on = can.ok && slow && ctx.agl < (can.hover ? 1.7 : 1.1), need = can.hover ? AVA.hoverS : AVA.landS;
        g.down = on ? g.down + ctx.dt : 0;
        const done = g.down >= need;
        if (done && !g.put) {
          const P = LAWINE_POINTS, e = edgeOf(ctx.x, ctx.z);
          g.put = { x: ctx.x, z: ctx.z, heading: ctx.heading, e, hover: can.hover };
          g.putPts = Math.round(P.soft * softness(g.vs) + P.near * share(e, 24, 105)) + (g.washed ? 0 : P.clear);
          g.events.push({ kind: 'put', pts: g.putPts });
        }
        return { done, fail: late(ctx), progress: ctx.agl < 25 && can.ok ? clamp(g.down / need, 0, 1) : null, text: msg('{d} to the debris · minute {m}', '{d} bis zum Lawinenkegel · Minute {m}', { d: fmt(Math.max(0, edgeOf(ctx.x, ctx.z))), m: Math.round(minuteOf(g)) }), target: null,
          hint: ctx.agl < 60 && !can.ok ? can.why : on && can.hover ? 'Hold the hover: they jump out' : g.white > 0.55 ? 'Whiteout: keep the orange marker in sight and set down' : ctx.agl < 60 && can.hover ? 'Too steep to set down: hover a metre up' : 'Level ground beside the debris, the nearer the better' };
      }
    },
    {
      id: 'search', title: 'Find and dig out all four', allowModes: ['person'],
      check(ctx, st) {
        const g = st.game;
        return { done: allOut(g), fail: late(ctx), progress: g.people.reduce((n, p) => n + (p.out ? 1 : p.found ? 0.3 + 0.7 * clamp(p.dug / p.work, 0, 1) : 0), 0) / 4, text: foundText(g), target: g.seen ? { ...g.seen } : null,
          hint: g.near !== null ? 'Shovel: press in the green' : g.signal?.fine ? 'Fine search: smallest number, then probe [E]' : g.dog?.mode === 'scent' ? 'She has something: let her work' : g.seen ? 'Somebody was last seen in the ring: search there with the dog' : !g.people.some((p) => p.found) ? 'Send the dog across the wind [Space]' : null };
      }
    },
    {
      id: 'choose', title: 'Who goes first?', allowModes: ['person'],
      check(ctx, st) {
        const g = st.game;
        return { done: g.picks.length >= 2, fail: late(ctx), progress: g.picks.length / 2, text: g.picks.length ? 'And who is second?' : 'The helicopter takes two: who is first?', target: null, hint: 'The other two follow with the second helicopter' };
      }
    },
    {
      id: 'winch', title: 'Winch them up', allowModes: ['helicopter'],
      check(ctx, st) {
        const w = st.game.winch;
        return { done: !!w?.over, fail: late(ctx), progress: w ? (w.n + (w.stage === 'up' ? 0.4 + 0.6 * (1 - w.L / WINCH.h) : 0)) / 2 : 0, text: !w ? '' : w.stage === 'down' ? msg('Hook {d} m off · {l} m of cable', 'Haken {d} m daneben · {l} m Seil', { d: (w.d ?? 0).toFixed(1), l: Math.round(w.L) }) : msg('Load {l} m below · swing {a}°', 'Last {l} m tiefer · Pendeln {a}°', { l: Math.round(w.L), a: Math.round(swingOf(w) * 57.3) }), target: null,
          hint: !w ? null : w.stage === 'down' ? (w.clip > 0 ? 'Hold it there: they clip in' : 'Bring the hook over them, then let the cable out') : swingOf(w) > 0.25 ? 'It swings: follow the load, then stop' : w.L <= WINCH.short + 0.1 ? 'Calm it down: then they pull it in' : 'Cable in, and keep still' };
      }
    },
    {
      id: 'return', title: 'Bring them to the Spital', allowModes: ['helicopter'],
      check(ctx, st) {
        const d = dist2d(ctx, PAD);
        return { done: padDown(st.game, ctx), fail: late(ctx), progress: null, text: msg('{d} to the Spital', '{d} bis zum Spital', { d: fmt(d) }), target: { ...PAD, style: 'pad' }, hint: d < 60 ? 'Set down gently on the pad' : null };
      }
    }
  ],
  summary(st) {
    const g = st.game, w = g.winch;
    return [
      msg('Dug out in minute {m}: {n} points', 'Ausgegraben in Minute {m}: {n} Punkte', { m: g.people.map((p) => Math.round(p.minute)).sort((a, b) => a - b).join(', '), n: g.people.reduce((n, p) => n + findPoints(p), 0) }),
      msg('Team put down: {a} points · right order: {b} points', 'Team abgesetzt: {a} Punkte · Reihenfolge: {b} Punkte', { a: g.putPts, b: g.pickPts || 0 }),
      w ? msg('Winch: {a} and {b} points', 'Winde: {a} und {b} Punkte', { a: w.got[0] ?? 0, b: w.got[1] ?? 0 }) : ''
    ].filter(Boolean);
  }
};

// =========================================================================================================================
// 2. The rescue on the east flank of the Jakobshorn
/** Four places on the flank, 29-31° steep, with the direction the slope falls (rad, as a heading); m above the sea */
export const SPOTS = [
  { x: 2096, z: 2234, fall: 1.17, y: 2367 }, { x: 2204, z: 2022, fall: 1.9, y: 2336 },
  { x: 2344, z: 2134, fall: 1.57, y: 2249 }, { x: 2028, z: 1966, fall: 2.29, y: 2425 }
];
/** What a party's arms say */
export const SIGNS = ['yes', 'no', 'hello', 'photo'];
export const RESCUE = {
  see: 95, seeS: 0.9, area: { x: 2170, z: 2090, r: 260 },
  tan: Math.tan((30 * Math.PI) / 180), engage: 15, engageH: 10, away: 9,
  band: [0.3, 0.72], grip: [0.16, 0.9], a: 1.15, b: 1.0, press: 1.5,
  outS: 6, inS: 9, clear: 120, ready: 16,
  push: 3.6, drag: 1.2, lift: 0.62,
  wind: [{ from: -0.75, gust: 1 }, { from: -2.6, gust: 1.3 }], // (rad: the heading to look into the wind: from the south-west, then veering north-west)
  drain: 0.05, wash: 6, slip: 5
};
export const RESCUE_POINTS = { find: 180, wrong: 40, hold: 300, slip: 50, clear: 100, metre: 0.06, patient: 6, pad: 120, time: 250, timeFast: 215, timeSlow: 400 };
/** The two ways a helicopter can stand along the slope at a spot */
export const alongSlope = (s) => [wrap(s.fall + Math.PI / 2), wrap(s.fall - Math.PI / 2)];
/** How much the gusts bite: 0.7 with the nose in the wind, 1.3 with it from behind */
export const windBite = (heading, from) => 1 - 0.3 * Math.cos(heading - from);

/** The rough air on the way home: behind the crest up to `top` (m above the sea), and columns over the town's side */
export const ROUGH = [
  ...[[1905, 1770], [1895, 1920], [1905, 2070], [1890, 2220], [1850, 2370], [1790, 2520]].map(([x, z]) => ({ x, z, r: 92, top: 2650 })),
  { x: 1010, z: 1730, r: 120, top: 2900 }, { x: 540, z: 1650, r: 115, top: 2900 }, { x: 60, z: 1375, r: 115, top: 2900 }, { x: -430, z: 1255, r: 105, top: 2900 }
];
/** 0 (still) .. 1 at (x, y, z), y in the game's metres */
export function roughAt(x, y, z) {
  let n = 0;
  for (const c of ROUGH) { const d = Math.hypot(x - c.x, z - c.z); if (d < c.r) n = Math.max(n, clamp((1 - d / c.r) * 2.4, 0, 1) * clamp((c.top - H0 - y) / 25, 0, 1)); }
  return n;
}
export function createRescue(rnd = Math.random) {
  const who = Math.floor(rnd() * SPOTS.length), rest = SIGNS.slice(1);
  for (let i = 2; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  return {
    who, signs: SPOTS.map((_, i) => (i === who ? 'yes' : rest.pop())), seen: SPOTS.map(() => 0), wrong: 0, found: 0,
    patient: 100, hold: null, holds: [], stage: 0, waitT: 0, gone: false, washT: 0, washed: 0, clearPts: 0,
    flow: 0, mult: 1, best: 1, flightPts: 0, far: null, rough: 0, unrest: 0, inRough: false, bumps: 0, prev: null, vs: 0, padT: 0, padSoft: 0, doneT: 0, events: []
  };
}
export const spotOf = (g) => SPOTS[g.who];

/** One skid on the slope. a: m along the nose from the mark, b: m up the slope from it, p: how firmly the skid stands (0 off
 *  it, 1 it slides); heading along the slope, `side` 1: the slope is on the right */
export function createHold(spot, heading, at, stage) {
  const [h0, h1] = alongSlope(spot), h = Math.abs(wrap(heading - h0)) < Math.abs(wrap(heading - h1)) ? h0 : h1, dx = at.x - spot.x, dz = at.z - spot.z, up = spot.fall + Math.PI;
  const a = dx * Math.sin(h) + dz * Math.cos(h), b = dx * Math.sin(up) + dz * Math.cos(up);
  return { heading: h, side: Math.sin(up - h) < 0 ? 1 : -1, bite: windBite(h, RESCUE.wind[stage].from), stage, a, b, y: Math.max(0.6, at.h), va: 0, vb: 0, vy: 0, p: 0, on: false, t: 0, done: 0, need: stage ? RESCUE.inS : RESCUE.outS, good: 0, slips: 0, slipT: 0, left: false, over: false, events: [] };
}
/** Where the helicopter of a hold is: x, z and metres over the snow at the mark */
export function holdAt(spot, h) {
  const up = spot.fall + Math.PI;
  return { x: spot.x + Math.sin(h.heading) * h.a + Math.sin(up) * h.b, z: spot.z + Math.cos(h.heading) * h.a + Math.cos(up) * h.b };
}
/** One step. `inp`: { fwd, right (-1..1), up (-1..1) }. y: the skid over the snow under it (m); at 0 the pressure begins */
export function stepHold(h, dt, inp, C = RESCUE) {
  if (h.over) return;
  h.t += dt; h.slipT = Math.max(0, h.slipT - dt);
  const G = C.wind[h.stage].gust * h.bite, grip = h.y <= 0 ? 1 - 0.8 * clamp(h.p * 1.7, 0, 1) : 1, side = h.side * inp.right; // (side: + up the slope)
  h.va += (inp.fwd * C.push * (h.y <= 0 ? 0.55 : 1) - h.va * C.drag + G * 1.25 * gust(h.t, 1) * grip) * dt;
  h.vb += (side * C.push * (h.y <= 0 ? 0.55 : 1) - h.vb * C.drag + G * 1.05 * gust(h.t, 4) * grip) * dt;
  h.a += h.va * dt; h.b += h.vb * dt;
  if (h.y > 0) { // (in the air: the slope rises under the skid as it comes nearer)
    h.vy += (inp.up * 5 - h.vy * 2.4 + G * 0.35 * gust(h.t, 8)) * dt;
    h.y += (h.vy - h.vb * C.tan) * dt; h.p = 0; h.on = false;
    if (h.y <= 0) { h.y = 0; h.p = clamp(-h.vy * 0.22, 0.05, 0.5); h.vy = 0; if (!h.on) h.events.push({ kind: 'touch' }); h.on = true; }
  } else {
    // the skid stands: up takes weight off it, down puts weight on; the gusts and the slope do the same
    h.p += (-inp.up * C.lift + G * 0.34 * gust(h.t * 1.1, 6) + h.vb * C.tan * 0.55) * dt;
    if (h.p <= 0) { h.y = 0.04; h.vy = 0.25; h.p = 0; h.on = false; }
    else if (h.p >= 1) { h.slips++; h.slipT = 1.4; h.p = 0; h.y = 0.9; h.vy = 1.1; h.b -= 0.8; h.vb = -1.3; h.on = false; h.events.push({ kind: 'slip' }); }
  }
  const near = Math.abs(h.a) < C.a && Math.abs(h.b) < C.b;
  h.steady = h.on && near && h.p > C.grip[0] && h.p < C.grip[1];
  if (h.steady) { h.done += dt; if (h.p > C.band[0] && h.p < C.band[1]) h.good += dt; }
  if (h.done >= h.need) { h.over = true; h.q = clamp((h.good / h.need) * 1.12, 0, 1); h.pts = Math.max(0, Math.round(RESCUE_POINTS.hold * (0.35 + 0.65 * h.q)) - h.slips * RESCUE_POINTS.slip); h.events.push({ kind: 'held', pts: h.pts, q: h.q }); }
  if (!h.on && (h.b < -C.away || Math.abs(h.a) > C.away || h.y > 11)) h.left = true; // (round again)
}

/** A frame of the flight */
export function stepRescue(st, ctx) {
  const g = st.game, dt = ctx.dt, S = spotOf(g), ev = (kind, o = {}) => g.events.push({ kind, ...o });
  if (ctx.mode !== 'helicopter') return;
  touch(g, ctx);
  if (ctx.t > 0 && !g.doneT) g.patient = Math.max(5, g.patient - (g.stage >= 3 ? 0.4 : 1) * RESCUE.drain * dt);
  if (g.stage === 0) SPOTS.forEach((s, i) => {
    if (g.seen[i] < 0 || Math.hypot(ctx.x - s.x, ctx.z - s.z, ctx.y - (s.y - H0)) > RESCUE.see) return;
    if ((g.seen[i] += dt) < RESCUE.seeS) return;
    g.seen[i] = -1;
    if (i === g.who) { g.stage = 1; g.found = Math.max(0, RESCUE_POINTS.find - g.wrong * RESCUE_POINTS.wrong); ev('yes', { pts: g.found }); } else { g.wrong++; ev('wrong', { sign: g.signs[i] }); }
  });
  const d = Math.hypot(ctx.x - S.x, ctx.z - S.z);
  if (g.stage === 2) { // out of the way while the doctor works
    g.waitT += dt; g.washT = Math.max(0, g.washT - dt);
    if (!g.gone && d > RESCUE.clear) { g.gone = true; g.clearPts = Math.round(RESCUE_POINTS.clear * share(g.waitT, 6, 16)); ev('clear', { pts: g.clearPts }); }
    if (!g.gone && g.waitT > 9 && g.washT <= 0) { g.washT = 6; g.washed++; g.patient = Math.max(5, g.patient - RESCUE.wash); ev('wash'); }
  }
  if (g.stage < 4) return;
  // the way home: calm metres count, more the longer it stays calm
  const p = g.prev, acc = p && dt > 0 ? (ctx.speed - p.speed) / dt : 0, yaw = p && dt > 0 ? wrap(ctx.heading - p.heading) / dt : 0, D = dist2d(ctx, PAD);
  g.prev = { speed: ctx.speed, heading: ctx.heading };
  g.acc = (g.acc || 0) + (acc - (g.acc || 0)) * Math.min(1, dt * 6); g.yaw = (g.yaw || 0) + (yaw - (g.yaw || 0)) * Math.min(1, dt * 6);
  g.rough = roughAt(ctx.x, ctx.y, ctx.z) * clamp(0.3 + Math.abs(ctx.speed) / 80, 0, 1);
  g.unrest = Math.max(g.rough * 1.6, Math.min(0.9, Math.abs(g.acc) / 26), Math.abs(g.yaw) * (0.4 + 0.6 * clamp(Math.abs(ctx.speed) / 69, 0, 1)), Math.abs(ctx.verticalSpeed) / 17); // (letting go of the stick slows it down hard: that alone hurts nobody)
  if (g.unrest > 1) { g.patient = Math.max(5, g.patient - 5 * (g.unrest - 0.8) * dt); if (g.mult > 1 || g.flow > 1) { g.bumps++; ev('bump', { rough: g.rough > 0.4 }); } g.flow = 0; g.mult = 1; }
  else if (g.unrest < 0.8) g.flow += dt;
  const m = Math.min(4, 1 + Math.floor(g.flow / 4.5));
  if (m > g.mult) ev('calm', { m });
  g.mult = m; g.best = Math.max(g.best, g.mult);
  if (g.far === null) g.far = D;
  if (D < g.far && D > 60) { if (g.unrest <= 1) g.flightPts += (g.far - D) * RESCUE_POINTS.metre * g.mult; g.far = D; }
}
export function rescueScore(st) {
  const g = st.game, P = RESCUE_POINTS;
  let n = g.found + g.clearPts + Math.round(g.flightPts);
  for (const h of g.holds) n += h;
  if (g.doneT) n += Math.round(g.patient * P.patient + P.pad * g.padSoft + P.time * share(g.doneT, P.timeFast, P.timeSlow));
  return n;
}
const pct = (g) => `${Math.round(g.patient)} %`;
const holdText = (g, S, ctx) => { const h = g.hold; return h ? msg('{n} s to go · patient {p}', 'noch {n} s · Patient {p}', { n: Math.max(0, h.need - h.done).toFixed(0), p: pct(g) }) : msg('{d} to them · patient {p}', '{d} bis zu ihnen · Patient {p}', { d: fmt(dist2d(ctx, S)), p: pct(g) }); };
const holdHint = (g, S, ctx) => {
  const h = g.hold;
  if (!h) return dist2d(ctx, S) < 60 ? 'Slowly in beside them, along the slope' : null;
  if (h.slipT > 0) return 'The skid slides: less weight on it';
  if (!h.on) return Math.abs(h.a) < 1.4 && Math.abs(h.b) < 1.4 ? 'Down until the skid stands' : 'Over the orange mark';
  return h.steady ? 'Hold it: weight in the green' : h.p <= RESCUE.grip[0] ? 'More weight on the skid' : h.p >= RESCUE.grip[1] ? 'Less weight on the skid' : 'Back to the orange mark';
};
/** Done with the skid: the points, the stage */
const heldOut = (g) => { const h = g.hold; if (!h?.over) return false; g.holds.push(h.pts); g.patient = Math.max(5, g.patient - h.slips * RESCUE.slip); return true; };

export const REGA_MISSION = {
  id: 'rega-rettung',
  title: 'Rega: one skid on the slope',
  intro: 'A snowboarder lies hurt on the steep east flank of the Jakobshorn, and a gusty south-west wind blows over the crest. Four parties are on the slope and all of them make signs: both arms up means "yes, we need help". Find them. There is nowhere to land: hold one skid against the slope, neither too light nor too heavy, while the doctor steps out. Get clear, come back when the wind has turned, and take the patient aboard the same way. Fly home high over the crest or round the whirling snow: calm metres count up to four times, and every jolt hurts.',
  mode: 'helicopter', season: 'winter', time: 'golden', nightTime: 'midnight',
  features: ['regaRescue'], props: [], rules: 2, board: 'rega-rettung-2',
  scoreMode: true, scoreUnit: 'pts',
  medals: { gold: 2150, silver: 1700, bronze: 1150 },
  timeLimitMs: LIMIT, colour: '#ff3b3b', icon: 'rega', pin: { x: -1140, z: 890 }, pad: PAD,
  finish: 'The snowboarder is in good hands at the Spital, and the friend is already asking who gets the board.',
  get start() { return { x: PAD.x, z: PAD.z, heading: 1.2, onGround: true }; },
  createState(rnd) { return { game: createRescue(rnd), points: 0 }; },
  score: rescueScore,
  update(ctx, st) { stepRescue(st, ctx); st.points = rescueScore(st); },
  objectives: [
    {
      id: 'find', title: 'Find who needs help',
      check(ctx, st) {
        const g = st.game, d = dist2d(ctx, RESCUE.area);
        return { done: g.stage >= 1, fail: late(ctx), progress: null, text: d > 700 ? msg('{d} to the east flank of the Jakobshorn', '{d} bis zur Ostflanke des Jakobshorns', { d: fmt(d) }) : msg('Four parties · {n} looked at', 'Vier Gruppen · {n} angeschaut', { n: g.seen.filter((s) => s < 0).length }), target: d > 420 ? { x: RESCUE.area.x, z: RESCUE.area.z } : null, hint: ctx.night && !ctx.highBeam ? 'Turn on the searchlight [L]' : d < 700 ? 'Both arms up: yes. One up, one down: no' : 'Climb: the crest is at 2560 m, they are behind it' };
      }
    },
    {
      id: 'out', title: 'One skid on: the doctor steps out',
      check(ctx, st) {
        const g = st.game, S = spotOf(g), done = heldOut(g);
        if (done) { g.hold = null; g.stage = 2; g.waitT = 0; }
        return { done, fail: late(ctx), progress: g.hold ? clamp(g.hold.done / g.hold.need, 0, 1) : null, text: holdText(g, S, ctx), target: g.hold || done ? null : { x: S.x, z: S.z, r: 6 }, hint: holdHint(g, S, ctx) };
      }
    },
    {
      id: 'clear', title: 'Get clear while the doctor works',
      check(ctx, st) {
        const g = st.game, ready = g.gone && g.waitT >= RESCUE.ready;
        if (ready) g.stage = 3;
        return { done: ready, fail: late(ctx), progress: clamp(g.waitT / RESCUE.ready, 0, 1), text: g.gone ? msg('Ready in {n} s · patient {p}', 'Bereit in {n} s · Patient {p}', { n: Math.max(0, Math.ceil(RESCUE.ready - g.waitT)), p: pct(g) }) : msg('{d} of 120 m', '{d} von 120 m', { d: Math.round(dist2d(ctx, spotOf(g))) }), target: null, hint: g.gone ? 'The wind has turned: come in from the other side' : 'Away from the slope: your wind freezes them' };
      }
    },
    {
      id: 'in', title: 'One skid on: the patient comes aboard',
      check(ctx, st) {
        const g = st.game, S = spotOf(g), done = heldOut(g);
        if (done) { g.hold = null; g.stage = 4; }
        return { done, fail: late(ctx), progress: g.hold ? clamp(g.hold.done / g.hold.need, 0, 1) : null, text: holdText(g, S, ctx), target: g.hold || done ? null : { x: S.x, z: S.z, r: 6 }, hint: holdHint(g, S, ctx) };
      }
    },
    {
      id: 'return', title: 'Fly the patient gently to the Spital',
      check(ctx, st) {
        const g = st.game, d = dist2d(ctx, PAD);
        return { done: padDown(g, ctx), fail: late(ctx), progress: g.patient / 100, text: msg('{d} to the Spital · patient {p}', '{d} bis zum Spital · Patient {p}', { d: fmt(d), p: pct(g) }), target: { ...PAD, style: 'pad' }, hint: g.rough > 0.4 ? 'Rough air: out of the whirling snow' : g.unrest > 0.9 ? 'Gently: no jerks' : ctx.x > 1900 ? 'Over 2650 m the crest is calm' : null };
      }
    }
  ],
  summary(st) {
    const g = st.game;
    return [
      msg('One skid on: {a} and {b} points', 'Eine Kufe am Hang: {a} und {b} Punkte', { a: g.holds[0] ?? 0, b: g.holds[1] ?? 0 }),
      msg('Calm flight: {n} points, best ×{m}', 'Ruhiger Flug: {n} Punkte, bestens ×{m}', { n: Math.round(g.flightPts), m: g.best }),
      msg('Patient handed over at {p}', 'Patient mit {p} übergeben', { p: pct(g) })
    ];
  }
};

export const REGA_MISSIONS = [REGA_MISSION, LAWINE_MISSION];
