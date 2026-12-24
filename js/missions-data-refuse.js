import { msg } from './messages.js';
import { makeRoute, routePoint } from './missions-data-work.js';
import { createStreak, lose, multiplier, raise } from './missions-data-snowwork.js';
import { stepKnock } from './missions-data-blaulicht.js';

// js/missions-data-refuse.js
// The refuse round through the Hof quarter: the rules, three.js-free (js/missions-refuse.js is the runtime,
// tests/missions-townwork.test.mjs plays them with bots).
//
// Up the Hofstrasse, along the Maienstrasse, down the Obere Hofstrasse and back. Two loaders stand on the steps at the tail;
// they do the work, how well they can is up to the driver:
//   the stop     the tail right beside the bags: short ways, points, one more on the multiplier
//   the press    the hopper holds four bags; a container needs three of them. Space presses (also while driving): with the
//                hopper well filled it counts, nearly empty it is a waste, over a loader's hands it does not start
//   the step     braking hard, a corner too fast, more than 30 km/h, and they jump down (nobody is hurt, they run after). Nobody
//                stays on the step when the truck reverses
//   the queue    who drives behind waits while one stands: when their patience is out the multiplier falls. A neighbour in
//                slippers with a last bag takes four more seconds of it
//   the plant    at the KMA backwards to the hall's gate, straight and right up to the kerb
//
// REFUSE has every number. The truck's frame: +z ahead, +x to its left (as js/refuse-truck.js); d along the route: + left.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(m))} m`);

export const REFUSE = {
  tail: -4.75, step: { x: 1.0, z: -4.5 }, mouth: { x: 0.5, z: -5.15 }, lift: { x: 0.42, z: -5.35 }, // m in the truck's frame
  reach: 7.5, still: 0.45, // m from the hopper to the pile at which they get off; m/s that count as standing
  perfect: 0.9, good: 2, stopPoints: [10, 25, 50], emptied: 30,
  hopper: 4, size: { bags: 1, container: 3 }, pressS: 1.6, pressGood: 0.7, pressPoints: 15,
  walk: 3.0, bring: 2.5, run: 4.0, roll: 1.9, pickS: 0.3, throwS: 0.5, liftS: 2.6, // m/s and s
  limit: 31 / 3.6, side: 3.7, brake: 3.4, gripUp: 1.25, gripDown: 0.55, // what the two on the step can take (m/s, m/s²)
  patience: 12, patienceBack: 0.55, crowd: 0.2, // s of standing the queue takes; how fast it forgets while one drives; faster for each car
  late: { ahead: 12, speed: 2.7, points: 60 },
  crash: 60, leave: 13,
  timePoints: 600, fastS: 270, slowS: 480, limitS: 660,
  gate: { x: -1231.1, z: 1609.35, nx: 0.8215, nz: 0.5702 }, // the KMA's hall: the middle of its yard wall, and out of it
  dock: { gap: 2.1, reach: 2.9, turn: 0.24, points: 150, tipS: 4.5 } // (the tail before the chute's edge)
};
/** Up the Hofstrasse, the Maienstrasse, down the Obere Hofstrasse to the Hofstrasse (OpenStreetMap's lines) */
const GARBAGE_LOOP = [-1188.9, 1605.8, -1163.5, 1589.6, -1161.5, 1588.1, -1145, 1574.2, -1143.2, 1572.5, -1128.3, 1555.8, -1126.6, 1553.6, -1112.5, 1531.8, -1097.2, 1502.7, -1059.8, 1431.7, -1049.7, 1406.8, -1031.3, 1361.3, -1013.6, 1312.9, -996.5, 1255.1, -937.4, 1276.7, -994.2, 1419, -1049.7, 1406.8];
const back = [-1059.8, 1431.7, -1097.2, 1502.7, -1112.5, 1531.8, -1126.6, 1553.6, -1128.3, 1555.8, -1143.2, 1572.5, -1145, 1574.2, -1161.5, 1588.1, -1163.5, 1589.6, -1186, 1603.4];
/** The round: the loop, then the Hofstrasse back down */
export const ROUND = makeRoute([...GARBAGE_LOOP, ...back]);
export const LOOP_END = makeRoute(GARBAGE_LOOP).length;
const JUNCTION = 408; // m: where the Maienstrasse leaves the Hofstrasse, who follows drives straight on
export const NORTH = makeRoute([-996.5, 1255.1, -1005.3, 1248.6, -1010.2, 1243.2, -1013.6, 1235.6, -1014.4, 1229.9, -1009.7, 1187.4, -1008.3, 1152.6]);

// The collection points: m along the round, the side (-1: the right), what stands there, who comes too late
const PLACES = [
  [45, -1, { bags: 4 }], [100, -1, { container: 1 }], [215, -1, { bags: 5 }, 1], [300, -1, { container: 1, bags: 2 }],
  [440, -1, { container: 2 }], [500, -1, { bags: 4 }, -1], [545, -1, { container: 1, bags: 1 }], [600, -1, { bags: 5 }], [775, -1, { bags: 3, container: 1 }, 1]
];
export const STOPS = PLACES.map(([s, side, what, late = 0], i) => { const p = routePoint(ROUND, s, side * 4.3); return { i, s, side, what, late, x: p.x, z: p.z, tx: p.tx, tz: p.tz, heading: p.heading }; });
// The parked cars that make the streets narrow: m along the round, how far off its middle
export const PARKED = [{ s: 72, d: 2.1 }, { s: 150, d: -2.15 }, { s: 172, d: 2.1 }, { s: 255, d: -2.15 }, { s: 335, d: -2.15 }, { s: 470, d: -2.15 }, { s: 522, d: 2.1 }, { s: 572, d: -2.15 }, { s: 640, d: 2.1 }, { s: 728, d: 2.1 }, { s: 820, d: -2.15 }];

/** A point of the truck's frame in the world */
export const onTruck = (t, x, z, out = {}) => { const s = Math.sin(t.heading), c = Math.cos(t.heading); out.x = t.x + c * x + s * z; out.z = t.z - s * x + c * z; return out; };
/** The nearest place on the round within [from, to] m of it (it runs twice over the Hofstrasse) */
export function along(x, z, from, to, out = {}) {
  const { pts, cum } = ROUND;
  let best = 1e9;
  for (let i = 0; i < cum.length - 1; i++) {
    if (cum[i + 1] < from || cum[i] > to) continue;
    const ax = pts[i * 2], az = pts[i * 2 + 1], dx = pts[i * 2 + 2] - ax, dz = pts[i * 2 + 3] - az, L = cum[i + 1] - cum[i] || 1, k = clamp(((x - ax) * dx + (z - az) * dz) / (L * L), clamp((from - cum[i]) / L, 0, 1), clamp((to - cum[i]) / L, 0, 1)), px = ax + dx * k, pz = az + dz * k, d = Math.hypot(x - px, z - pz);
    if (d < best) { best = d; out.s = cum[i] + k * L; out.d = ((x - px) * dz - (z - pz) * dx) / L; out.off = d; out.heading = Math.atan2(dx, dz); }
  }
  return out;
}

export function createRound() {
  const items = [];
  for (const st of STOPS) {
    const n = (st.what.bags || 0), c = st.what.container || 0, put = (kind, a, b, yaw) => items.push({ kind, stop: st.i, x: st.x + st.tx * a + st.tz * b * -st.side * -1, z: st.z + st.tz * a - st.tx * b * -st.side * -1, yaw, state: 'lies', by: -1, k: 0 });
    for (let i = 0; i < c; i++) put('container', (i - (c - 1) / 2) * 1.6, 0, st.heading + (st.side < 0 ? 0 : Math.PI));
    for (let i = 0; i < n; i++) put('bags', (c ? 1.25 + c * 0.4 : 0) + ((i % 3) - 1) * 0.62 + (i > 2 ? 0.3 : 0), i > 2 ? 0.55 : 0, i * 1.7);
  }
  for (const it of items) { it.x0 = it.x; it.z0 = it.z; it.yaw0 = it.yaw; }
  return {
    t: 0, points: 0, s: 0, streak: { ...createStreak(5, REFUSE.patience), left: REFUSE.patience }, stops: STOPS.map((st) => ({ ...st, rated: null, done: false, left: 0, neighbour: null })), items,
    crew: [1, -1].map((side, i) => ({ i, side, mode: 'step', x: 0, z: 0, item: null, t: 0 })), at: null, emptied: 0,
    hopper: 0, press: 0, presses: 0, goodPresses: 0, tons: 0, grip: 0, ax: 0, v: 0, falls: 0, dropped: 0, late: 0, perfect: 0, chased: false,
    cars: [], carT: 0, honks: 0, ride: { vx: 0, vz: 0, cool: 0, has: false }, crashes: 0, dock: null, tip: 0, dockGot: 0, done: 0, events: []
  };
}
const units = (what) => (what.bags || 0) * REFUSE.size.bags + (what.container || 0) * REFUSE.size.container;
/** The next stop with something left at it, on the way ahead (one passed by counts as left out once the truck is well past) */
export const nextStop = (g) => g.stops.find((q) => !q.done && !q.out) || null;

/** The key: the press starts, or a loader's hands are in the way */
export function pressNow(g, R = REFUSE) {
  if (g.press > 0 || g.done || g.tip > 0) return;
  if (g.crew.some((c) => c.mode === 'throw' || (c.mode === 'lift' && c.t < R.liftS * 0.6))) { if (g.t - (g.handsT ?? -9) > 0.8) { g.handsT = g.t; g.events.push({ kind: 'hands' }); } return; }
  const r = g.hopper / R.hopper;
  if (r <= 0.01) { g.events.push({ kind: 'empty' }); return; }
  g.press = R.pressS; g.presses++; g.pressed = g.hopper;
  if (r >= R.pressGood) { g.goodPresses++; raise(g.streak, 0.25); g.streak.left = Math.min(g.streak.holdS, g.streak.left + 2.5); const got = R.pressPoints * multiplier(g.streak); g.points += got; g.events.push({ kind: 'press', good: true, got }); } else g.events.push({ kind: 'press', good: false });
}

const go = (c, x, z, v, dt) => { const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), m = Math.min(d, v * dt); if (d > 1e-4) { c.x += (dx / d) * m; c.z += (dz / d) * m; } if (d > 0.06) c.yaw = Math.atan2(dx, dz); return d - m; };

/**
 * One step: the truck { x, z, heading, speed (backwards negative), vx, vz (its velocity) }. What happened is in g.events
 */
export function stepRound(g, truck, dt, R = REFUSE) {
  if (g.done) return;
  const ev = (kind, o = {}) => g.events.push({ kind, ...o }), k = g.streak, v = truck.speed, still = Math.abs(v) < R.still;
  g.t += dt;
  const at = along(truck.x, truck.z, g.s - 12, g.s + 40, g.place ||= {});
  g.s = at.s; g.offRoute = at.off;
  // --- what the two on the step feel
  if (dt > 0) {
    const a = (v - g.v) / dt; g.v = v; g.ax += (clamp(a, -14, 14) - g.ax) * Math.min(1, dt / 0.12);
    const w = wrap(truck.heading - (g.h ?? truck.heading)) / dt; g.h = truck.heading; g.w = (g.w || 0) + (w - (g.w || 0)) * Math.min(1, dt / 0.12);
  }
  const on = g.crew.some((c) => c.mode === 'step'), side = Math.abs(g.w * v), shake = Math.max(side / R.side, Math.abs(g.ax) / R.brake, v > R.limit ? 1.25 + (v - R.limit) * 0.3 : 0);
  g.shake = on ? shake : 0; g.cause = v > R.limit ? 'fast' : side / R.side > Math.abs(g.ax) / R.brake ? 'corner' : 'brake';
  g.grip = clamp(g.grip + (on && shake > 1 ? (shake - 0.75) * R.gripUp : -R.gripDown) * dt, 0, 1);
  if (stepKnock(g, truck.vx ?? Math.sin(truck.heading) * v, truck.vz ?? Math.cos(truck.heading) * v, dt)) { g.points = Math.max(0, g.points - R.crash); ev('crash', { cost: R.crash, lost: lose(k) }); if (on) g.grip = Math.min(1, g.grip + 0.5); }
  if (on && g.grip >= 1) { g.falls++; g.grip = 0; ev('off', { cause: g.cause, lost: lose(k) }); for (const c of g.crew) if (c.mode === 'step') { c.mode = 'board'; c.off = 1.1; } }
  if (on && v < -0.5 && !g.dock) { ev('reverse'); for (const c of g.crew) if (c.mode === 'step') { c.mode = 'board'; c.off = 0.6; } }
  // --- the press
  if (g.press > 0) { g.press -= dt; g.hopper = Math.max(0, g.hopper - (g.pressed / R.pressS) * dt); g.tons += (g.pressed / R.pressS) * dt * 0.021; if (g.press <= 0) { g.press = 0; g.hopper = 0; } }
  // --- the stop
  const tail = onTruck(truck, 0, R.tail, g.tail ||= {});
  let here = null;
  for (const st of g.stops) {
    if (st.done) continue;
    st.off = (tail.x - st.x) * st.tx + (tail.z - st.z) * st.tz; st.far = Math.hypot(tail.x - st.x, tail.z - st.z);
    if (st.far < R.reach && Math.abs(g.s - st.s) < 30) here = st; else if (g.s > st.s + 24 && !st.out && !g.items.some((o) => o.stop === st.i && o.by >= 0)) { st.out = true; ev('leftOut'); }
    if (st.out && here === st) st.out = false;
  }
  if (here && still && !here.rated) {
    const d = Math.abs(here.off), grade = d <= R.perfect ? 2 : d <= R.good ? 1 : 0;
    here.rated = { d, grade }; if (grade) raise(k, grade === 2 ? 0.8 : 0.4);
    k.left = k.holdS; if (grade === 2) g.perfect++;
    const got = R.stopPoints[grade] * multiplier(k); g.points += got; ev('stop', { grade, d, got });
  }
  g.at = here && still ? here : null;
  // --- the two loaders
  for (const c of g.crew) stepLoader(g, c, truck, here, still, dt, ev, R);
  const away = g.crew.filter((c) => c.mode !== 'step');
  const far = Math.max(0, ...away.map((c) => Math.hypot(c.x - tail.x, c.z - tail.z)));
  if (far > R.leave && v > 1 && !g.chased && !g.dock) { g.chased = true; g.dropped++; ev('chase', { lost: lose(k) }); }
  if (!away.length) g.chased = false;
  for (const st of g.stops) {
    if (st.done || !st.rated) continue;
    const left = g.items.some((o) => o.stop === st.i && o.state !== 'in' && o.state !== 'done');
    if (left) continue;
    if (st.late && !st.neighbour) { const p = onStop(st, st.late * R.late.ahead, 0.2); st.neighbour = { state: 'run', x: p.x, z: p.z, yaw: 0, t: 0 }; ev('late', { stop: st.i }); }
    st.done = true; g.emptied++;
    raise(k, 0.25); k.left = Math.min(k.holdS, k.left + 4);
    const got = R.emptied * multiplier(k); g.points += got; ev('emptied', { got, stop: st.i });
  }
  // --- the neighbour with the last bag
  for (const st of g.stops) {
    const q = st.neighbour;
    if (!q || q.state === 'in' || q.state === 'missed') continue;
    if (q.state === 'run') {
      const m = onTruck(truck, -0.55 * 1, R.mouth.z - 0.1), d = go(q, m.x, m.z, R.late.speed, dt);
      if (v > 2 || (Math.abs(v) > 0.6 && d > 4 && q.t > 1.2)) { q.state = 'missed'; ev('missed', {}); } else if (d < 0.5 && still && g.press <= 0 && g.hopper + 1 <= R.hopper) { q.state = 'in'; g.hopper += 1; g.late++; raise(k, 0.5); k.left = k.holdS; const got = R.late.points * multiplier(k); g.points += got; ev('lateIn', { got }); }
      q.t += dt; q.wait = q.state === 'run' && d < 0.6 && g.hopper + 1 > R.hopper;
    }
  }
  // --- who waits behind
  stepQueue(g, truck, still, dt, ev, R);
  stepDock(g, truck, still, dt, ev, R);
}
const onStop = (st, a, b) => ({ x: st.x + st.tx * a + st.tz * b * st.side, z: st.z + st.tz * a - st.tx * b * st.side });

function stepLoader(g, c, truck, here, still, dt, ev, R) {
  const step = onTruck(truck, c.side * R.step.x, R.step.z), it = c.item === null ? null : g.items[c.item];
  if (c.off > 0) { c.off -= dt; if (c.x === 0) { c.x = step.x; c.z = step.z; } return; }
  if (c.mode === 'step') {
    c.x = step.x; c.z = step.z; c.yaw = truck.heading;
    if (still && here && !here.done && g.items.some((o) => o.stop === here.i && o.state === 'lies' && o.by < 0)) { c.mode = 'free'; ev('hop', { i: c.i }); }
    return;
  }
  // (the truck has gone on: what one holds goes along, what stands at the kerb stays)
  if (it && c.mode !== 'board' && Math.hypot(it.x0 - truck.x, it.z0 - truck.z) > 26) { if (it.state !== 'in') { it.state = 'lies'; it.by = -1; it.x = it.x0; it.z = it.z0; it.yaw = it.yaw0; } c.item = null; c.mode = 'board'; }
  if (c.mode === 'free') {
    let best = null, near = 1e9;
    if (here) g.items.forEach((o, i) => { if (o.stop !== here.i || o.state !== 'lies' || o.by >= 0) return; const d = Math.hypot(o.x - c.x, o.z - c.z) - (o.kind === 'container' ? 3 : 0); if (d < near) { near = d; best = i; } });
    if (best === null) c.mode = 'board'; else { c.item = best; g.items[best].by = c.i; c.mode = 'fetch'; }
  } else if (c.mode === 'fetch') {
    if (go(c, it.x, it.z, R.walk, dt) < (it.kind === 'container' ? 0.85 : 0.35) && (c.t += dt) > R.pickS) { c.t = 0; it.state = 'held'; c.mode = 'bring'; }
  } else if (c.mode === 'bring') {
    if (it.kind === 'container') {
      const p = onTruck(truck, c.side * R.lift.x, R.lift.z - 0.95), d = go(c, p.x, p.z, R.roll, dt), q = onTruck(truck, c.side * R.lift.x, R.lift.z);
      it.x = c.x + Math.sin(c.yaw) * 0.85; it.z = c.z + Math.cos(c.yaw) * 0.85; it.yaw = c.yaw;
      if (d < 0.12) { it.x = q.x; it.z = q.z; it.yaw = c.yaw = truck.heading; c.wait = g.hopper + R.size.container > R.hopper; if (still && !c.wait && g.press <= 0 && !g.crew.some((o) => o !== c && (o.mode === 'lift' || o.mode === 'throw'))) { c.mode = 'lift'; c.t = 0; it.state = 'lift'; ev('lift'); } }
    } else {
      const p = onTruck(truck, c.side * R.mouth.x, R.mouth.z), d = go(c, p.x, p.z, R.bring, dt);
      it.x = c.x; it.z = c.z;
      if (d < 0.15) { c.yaw = truck.heading; c.wait = g.hopper + R.size.bags > R.hopper; if (!c.wait && g.press <= 0) { c.mode = 'throw'; c.t = 0; it.state = 'flies'; ev('throw'); } }
    }
  } else if (c.mode === 'throw') {
    c.t += dt; it.k = clamp(c.t / R.throwS, 0, 1);
    if (it.k >= 1) { it.state = 'in'; g.hopper += R.size.bags; c.item = null; c.t = 0; c.mode = 'free'; ev('in', { full: g.hopper / R.hopper }); }
  } else if (c.mode === 'lift') {
    c.t += dt; it.k = clamp(c.t / R.liftS, 0, 1);
    if (it.k >= 0.45 && !it.empty) { it.empty = true; g.hopper += R.size.container; ev('in', { full: g.hopper / R.hopper, container: true }); }
    if (it.k >= 1) { it.state = 'back'; it.k = 0; c.mode = 'return'; c.t = 0; }
  } else if (c.mode === 'return') {
    const d = go(c, it.x0, it.z0, R.roll * 1.25, dt);
    it.x = c.x; it.z = c.z; it.yaw = c.yaw;
    if (d < 0.1) { it.x = it.x0; it.z = it.z0; it.yaw = it.yaw0; it.state = 'done'; c.item = null; c.mode = 'free'; }
  } else if (c.mode === 'board') {
    const far = Math.hypot(step.x - c.x, step.z - c.z);
    if (g.dock) { const p = onDock(g, c.i); go(c, p.x, p.z, R.walk, dt); if (Math.hypot(p.x - c.x, p.z - c.z) < 0.1) c.yaw = p.yaw; return; }
    if (go(c, step.x, step.z, far > 8 ? R.run : R.walk, dt) < 0.3 && truck.speed < 1.4 && truck.speed > -0.3) { c.mode = 'step'; ev('board', { all: g.crew.every((o) => o.mode === 'step') }); } else if (still && here && !here.done && g.items.some((o) => o.stop === here.i && o.state === 'lies' && o.by < 0)) c.mode = 'free';
  }
}
/** Where the two stand at the plant: beside the gate, one of them waves the truck in */
export const onDock = (g, i, R = REFUSE) => { const G = R.gate, s = i ? -1 : 1; return { x: G.x + G.nx * (2.2 + i * 1.2) - G.nz * s * 3.1, z: G.z + G.nz * (2.2 + i * 1.2) + G.nx * s * 3.1, yaw: Math.atan2(G.nx, G.nz) }; };

function stepQueue(g, truck, still, dt, ev, R) {
  const k = g.streak, tailS = g.s + R.tail, n = g.cars.length, plant = !!g.dock || g.s > ROUND.length - 45;
  // (they come from behind, out of the driver's sight; none at the start, none on the last stretch to the plant)
  if (!plant && n < 3 && (g.carT -= dt) <= 0 && g.s > 60 && (g.s < JUNCTION - 70 || g.s > 560)) { g.carT = n ? 13 : 26; const s = Math.min(tailS, ...g.cars.filter((c) => !c.off).map((c) => c.s)) - 34; if (s > 4) g.cars.push({ s, v: 7, id: (g.carN = (g.carN || 0) + 1), off: 0 }); }
  let ahead = tailS - 10.5;
  for (const c of g.cars) {
    if (c.off || (c.s >= JUNCTION - 1 && c.s < 470)) { // (straight on over the crossing)
      c.off = (c.off || 0.01) + c.v * dt; c.v += (8 - c.v) * dt * 0.8; continue;
    }
    if (plant && c.s > ROUND.length - 60) c.gone = true;
    const gap = ahead - c.s, want = clamp(gap * 0.7, 0, 8.5);
    c.v += clamp(want - c.v, -7 * dt, 2.2 * dt); c.v = Math.max(0, c.v); c.s += c.v * dt; c.brake = want < c.v - 0.3 || c.v < 0.2;
    ahead = c.s - 6.6;
  }
  g.cars = g.cars.filter((c) => !c.gone && c.off < NORTH.length - 2);
  g.waiting = g.cars.filter((c) => !c.off && c.v < 1.5 && tailS - c.s < 40).length;
  if (plant || g.t < 4) return;
  const slow = Math.abs(truck.speed) < 2;
  k.left = slow ? k.left - dt * (0.8 + R.crowd * g.waiting) : Math.min(k.holdS, k.left + dt * R.patienceBack);
  if (k.left < 4 && slow && g.waiting && !g.warned) { g.warned = true; ev('honk', { cars: g.waiting }); }
  if (k.left > 6) g.warned = false;
  if (k.left <= 0) { const had = multiplier(k) > 1; k.level = Math.max(0, Math.floor(k.level) - 1); k.left = k.holdS * 0.6; g.honks++; if (had) ev('impatient', { cars: g.waiting }); }
}

/** How the truck stands to the plant's gate: gap (m from the wall to the tail), side (m off its middle), turn (rad) */
export function dockPose(truck, R = REFUSE) {
  const G = R.gate, t = onTruck(truck, 0, R.tail), dx = t.x - G.x, dz = t.z - G.z;
  return { gap: dx * G.nx + dz * G.nz, side: dx * -G.nz + dz * G.nx, turn: wrap(truck.heading - Math.atan2(G.nx, G.nz)) };
}
function stepDock(g, truck, still, dt, ev, R) {
  const near = Math.hypot(truck.x - R.gate.x, truck.z - R.gate.z);
  if (!g.dock) {
    if (g.s < LOOP_END + 60 || near > 27 || !still && truck.speed > 0 && near > 14) return;
    if (g.emptied < 5 || g.crew.some((c) => c.item !== null)) return;
    g.dock = { ok: false }; for (const c of g.crew) if (c.mode === 'step') { c.mode = 'board'; } ev('dock');
  }
  const p = Object.assign(g.dock, dockPose(truck, R)), D = R.dock;
  p.ok = p.gap < D.reach && p.gap > -0.4 && Math.abs(p.side) < 1.6 && Math.abs(p.turn) < D.turn;
  if (g.tip > 0 || (p.ok && still && (p.t = (p.t || 0) + dt) > 0.5)) {
    if (g.tip === 0) {
      const f = clamp(1.25 - Math.abs(p.side) / 1.6 - Math.abs(p.turn) / 0.4 - Math.abs(p.gap - D.gap) / 2.5, 0.1, 1);
      g.dockGot = Math.round(D.points * f) * multiplier(g.streak); g.points += g.dockGot; ev('docked', { f, got: g.dockGot });
    }
    if (g.press > 0) return;
    g.tip += dt;
    if (g.tip >= D.tipS) { g.done = g.t; g.hopper = 0; ev('done'); }
  } else if (!still) p.t = 0;
}
export const refuseTimePoints = (t, R = REFUSE) => Math.round(R.timePoints * clamp((R.slowS - t) / (R.slowS - R.fastS), 0, 1));
/** (the time counts with the share of the round that was emptied) */
export const refuseScore = (g) => Math.round(g.points + (g.done ? refuseTimePoints(g.done) * (g.emptied / g.stops.length) : 0));
export const REFUSE_UNITS = STOPS.reduce((n, s) => n + units(s.what), 0);

const G = REFUSE.gate, YARD = { x: G.x + G.nx * 10, z: G.z + G.nz * 10 };
const count = (g) => msg('{n} of {of} collection points emptied', '{n} von {of} Sammelstellen geleert', { n: g.emptied, of: g.stops.length });
const late = (g) => (g.t > REFUSE.limitS ? { done: false, fail: 'It is noon and the bags are still out on the street.', text: '', progress: 0, target: null, hint: null } : null);
function hint(ctx, g, next) {
  if (ctx.mode !== 'car') return 'Back into the truck';
  const off = g.crew.some((c) => c.mode !== 'step'), v = Math.abs(ctx.speed);
  if (g.grip > 0.45) return g.cause === 'fast' ? 'Not over 30 km/h with people on the step' : g.cause === 'corner' ? 'Gently into the corners: they stand on the step' : 'Brake gently: they stand on the step';
  if (g.crew.some((c) => c.wait && c.mode === 'bring') || g.stops.some((s) => s.neighbour?.wait)) return 'The hopper is full: Space presses';
  if (g.stops.some((s) => s.neighbour?.state === 'run')) return 'A last bag is coming: wait for it?';
  if (!g.dock && off && !g.at && v > 1) return 'Stop: your loaders are running behind';
  if (!g.dock && off) return g.at && !g.at.done ? null : 'Wait until both are back on the step';
  if (next && next.far < 11 && v > REFUSE.still) return 'Stop with the tail beside the bags';
  if (g.hopper >= REFUSE.hopper * REFUSE.pressGood && g.press <= 0) return 'Press while you drive: Space';
  return null;
}

export const REFUSE_MISSION = {
  id: 'garbage-run',
  board: 'garbage-run-2', // (another game, a new list: supabase/migrations/20261224160000_town_work_2.sql)
  rules: 2,
  title: 'Refuse round in Davos Platz',
  intro: 'Refuse day in the Hof quarter, and two loaders stand on the step at your tail. Stop with the hopper right beside the bags, press in time with Space, and drive so that nobody has to jump: no hard braking, no sharp corners, not over 30 km/h. Behind you the cars are waiting; a good stop keeps them patient and raises the multiplier. At the end back the truck up to the gate of the KMA.',
  mode: 'car',
  season: null,
  time: 'midday',
  features: ['workVehicle', 'refuse'],
  props: [],
  vehicle: 'garbage',
  colour: '#7c8b3a',
  icon: 'garbage',
  scoreMode: true,
  scoreUnit: 'pts',
  medals: { gold: 5000, silver: 3800, bronze: 2000 },
  finish: 'The hopper is empty, the Hof quarter tidy for another week. The two on the step get off for their coffee.',
  start: { x: -1203.5, z: 1611.5, heading: Math.atan2(-1188.9 + 1203.5, 1605.8 - 1611.5) },
  createState() { return { game: createRound() }; },
  score: (state) => refuseScore(state.game),
  objectives: [
    {
      id: 'collect', title: 'Empty the collection points',
      check(ctx, { game: g }) {
        const next = nextStop(g), over = !!g.dock || !next && !g.at;
        return late(g) || { done: over && g.emptied > 0, progress: g.emptied / g.stops.length, text: next && !g.at ? msg('{n} of {of} emptied · next {d}', '{n} von {of} geleert · nächste {d}', { n: g.emptied, of: g.stops.length, d: fmtDist(next.far ?? 60) }) : count(g), target: next && !g.at && (next.far ?? 99) > 18 ? { x: next.x, z: next.z, r: 1.2 } : null, hint: hint(ctx, g, next) };
      }
    },
    {
      id: 'unload', title: 'Back up to the gate of the KMA',
      check(ctx, { game: g }) {
        const d = Math.hypot(ctx.x - YARD.x, ctx.z - YARD.z), p = g.dock;
        return late(g) || {
          done: !!g.done, progress: g.tip / REFUSE.dock.tipS, text: g.tip > 0 ? 'The truck pushes out its load' : p ? msg('Back up to the gate: {d}', 'Rückwärts ans Tor: {d}', { d: `${Math.max(0, p.gap).toFixed(1)} m` }) : msg('To the KMA · {d}', 'Zur KMA · {d}', { d: fmtDist(d) }),
          target: p ? null : { ...YARD, r: 5, style: 'pad' }, hint: hint(ctx, g, null) || (g.tip > 0 ? null : p ? (p.ok ? 'Stand still' : Math.abs(p.turn) > 1.2 ? 'Turn the tail to the gate and reverse [S]' : 'Slowly back [S], straight between the lines') : null)
        };
      }
    }
  ],
  summary({ game: g }) {
    return [
      msg('{p} perfect stops of {n} · pressed {a} ×, {b} × well · best multiplier ×{m}', '{p} von {n} Stopps perfekt · {a} × gepresst, {b} × gut · bester Multiplikator ×{m}', { p: g.perfect, n: g.emptied, a: g.presses, b: g.goodPresses, m: g.streak.best }),
      msg('Jumped off the step {f} × · {l} last bags · {c} knocks', '{f} × abgesprungen · {l} letzte Säcke · {c} Rempler', { f: g.falls, l: g.late, c: g.crashes }),
      msg('At the gate +{d} · time +{t}', 'Am Tor +{d} · Zeit +{t}', { d: g.dockGot, t: Math.round(refuseTimePoints(g.done || 1e9) * (g.emptied / g.stops.length)) })
    ];
  }
};
export const REFUSE_MISSIONS = [REFUSE_MISSION];
