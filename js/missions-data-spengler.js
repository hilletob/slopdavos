import { msg } from './messages.js';

// js/missions-data-spengler.js
// A shift in the Spengler Cup's big tent (js/event-spengler.js; the runtime: js/missions-spengler.js). The rules, without three.js.
// Everything happens in the tent's own frame: x to the arena, z to the street. Guests wave from their tables; whoever comes close
// takes the order (three at most stay in the head). The bar at the street's end fills beer and punch, the counters along the
// training hall the food; standing before one loads what the orders want. Then through the crowd with the tray: it tips with every
// start, stop and turn, more so the fuller it is, and with every guest run into. A shout ("Obacht!") clears the way ahead for a
// moment. The quicker and the cleaner, the higher the tip and the multiplier. In the intermission everybody comes at once, and in the
// last period a goal falls: the whole tent jumps, and one table wants a round for all.
// So that one sees at a glance what to do: every table has its number (counted from the bar, left to right as one looks at the
// stage), every order in the head one of three colours (`slot`), guide() keeps to one next errand until it is done, route() finds
// the way there between the tables, and the first order comes alone, two beers from close by.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const FESTZELT_ID = 'spengler-festzelt';
/** The tent, its tables, its walls: the same numbers as the set's (tests/missions-spengler.test.mjs compares them) */
export const HALL = { x: -172, z: -290, yaw: 2.471, w: 28, l: 44 };
export const HALL_TABLES = [10.4, 6.6, 2.8, -1.8, -5.6, -9.4].flatMap((z) => [-6.4, -2.9, 2.9, 6.4].map((x) => ({ x, z }))); // (a main aisle down the middle, one across)
/** The number on a table */
export const tableNo = (i) => i + 1;
/** The bar tables on the open floor before the bar, off the way to it */
export const HALL_BARS = [[5.6, 15.2], [7.8, 14.2], [6.9, 17.4]];
const cs = Math.cos(HALL.yaw), sn = Math.sin(HALL.yaw);
/** From the tent's frame into the world and back */
export const toWorld = (x, z) => ({ x: HALL.x + x * cs + z * sn, z: HALL.z - x * sn + z * cs });
export const toHall = (x, z) => ({ x: (x - HALL.x) * cs - (z - HALL.z) * sn, z: (x - HALL.x) * sn + (z - HALL.z) * cs });

export const ITEMS = { beer: { points: 40, weight: 1, icon: '🍺' }, punch: { points: 45, weight: 0.8, icon: '☕' }, food: { points: 60, weight: 1.2, icon: '🌭' } };
/** Where the tray is filled */
export const STATIONS = [
  { id: 'beer', x: -5.5, z: 18.3 }, { id: 'punch', x: 1.5, z: 18.3 }, { id: 'food', x: -9.6, z: 7 }, { id: 'food', x: -9.6, z: -5 }
];
export const SHIFT = {
  calmS: 55, rushS: 165, endS: 225, lastS: 262, // the end of the second period, of the intermission, of the game, of everything
  soloS: 26, // (the first order stays the only one until it is served, this long at most)
  head: 3, tray: 8, near: 1.75, slow: 3.2, reach: 1.5, loadS: 0.42, serveS: 0.32,
  waveS: 34, waitS: 70, every: { calm: 9, rush: 6.4, third: 9 }, size: { calm: [1, 3], rush: [2, 4], third: [2, 4] }, open: { calm: 3, rush: 6, third: 4 },
  tip: 0.8, streak: 3, multMax: 4, left: { wave: -20, taken: -60 }, spilt: -20,
  // the tray: a spring that swings back, how far it may lean empty and full, m/s² that push it
  push: 1.05, k: 30, c: 4.6, lean: [0.62, 0.3], jolt: 1.35, spillS: 0.55, pace: [6.6, 5.2],
  guests: { calm: 8, rush: 16, third: 10 }, guestR: 0.62, shoutS: 7, shoutFar: 6.5, asideS: 2.4,
  goalS: 188, cheerS: 6, round: 6
};
// the aisles between the tables, where the guests walk
const XS = [-8.5, -4.65, -1.2, 1.2, 4.65, 9], ZS = [-11.4, -7.5, -3.7, 0.5, 4.7, 8.5, 12.5, 16.4];
export const AISLES = { XS, ZS };

export const phaseAt = (t) => (t < SHIFT.calmS ? 'calm' : t < SHIFT.rushS ? 'rush' : 'third');
const between = (rand, [a, b]) => a + Math.floor(rand() * (b - a + 1));

export function createTentShift(rand = Math.random) {
  const g = {
    rand, t: 0, points: 0, mult: 1, best: 1, clean: 0, served: 0, left: 0, spilt: 0, items: 0, tips: 0, orders: [], seq: 0, nextIn: 1.2,
    tray: [], loadT: 0, serveT: 0, station: null, tilt: { x: 0, z: 0, vx: 0, vz: 0 }, spillT: 0, lean: 0,
    me: { x: 0, z: 0, vx: 0, vz: 0, ax: 0, az: 0, has: false }, guests: [], shout: 0, shoutT: 9, goal: false, cheer: 0, events: [], done: false, step: null, sig: ''
  };
  for (let i = 0; i < SHIFT.guests.rush; i++) { const x = XS[Math.floor(rand() * XS.length)], z = ZS[Math.floor(rand() * ZS.length)]; g.guests.push({ i, x, z, yaw: 0, speed: 0, tx: x, tz: z, wait: rand() * 3, aside: 0, sx: 0, sz: 0, on: i < SHIFT.guests.calm, hit: 0, pace: 0.9 + rand() * 0.6 }); }
  return g;
}
const say = (g, e) => g.events.push(e);
export const trayWeight = (g) => g.tray.reduce((s, k) => s + ITEMS[k].weight, 0);
/** How far the tray may lean before something slides off it */
export const leanLimit = (g) => SHIFT.lean[0] + (SHIFT.lean[1] - SHIFT.lean[0]) * clamp(trayWeight(g) / SHIFT.tray, 0, 1);
/** The quickest one can walk (m/s): slower with a full tray */
export const walkPace = (g) => SHIFT.pace[0] + (SHIFT.pace[1] - SHIFT.pace[0]) * clamp(g.tray.length / SHIFT.tray, 0, 1);
export const taken = (g) => g.orders.filter((o) => o.state === 'taken');
const freeSlot = (g) => { for (let k = 0; ; k++) if (!g.orders.some((o) => o.slot === k)) return k; };
/** What the open orders still want beyond what is on the tray: { beer, punch, food } */
export function wanted(g) {
  const n = { beer: 0, punch: 0, food: 0 };
  for (const o of taken(g)) for (const k of o.items) n[k]++;
  for (const k of g.tray) n[k]--;
  return n;
}
/** Whether an order's things are all on the tray */
export function ready(g, o) { const have = [...g.tray]; return o.items.every((k) => { const i = have.indexOf(k); if (i < 0) return false; have.splice(i, 1); return true; }); }

function order(g, kind = null) {
  if (!g.seq && !kind) { // (the first one shows how it goes: two beers, close to where the shift begins)
    const o = { id: ++g.seq, table: g.rand() < 0.5 ? 1 : 2, items: ['beer', 'beer'], state: 'wave', patience: 1, round: false };
    g.orders.push(o); say(g, { kind: 'wave', o });
    return o;
  }
  const busy = new Set(g.orders.map((o) => o.table)), free = HALL_TABLES.map((_, i) => i).filter((i) => !busy.has(i));
  if (!free.length) return null;
  const ph = phaseAt(g.t), n = kind === 'round' ? SHIFT.round : between(g.rand, SHIFT.size[ph]), items = [];
  const first = g.rand() < 0.62 ? 'beer' : g.rand() < 0.5 ? 'punch' : 'food', second = g.rand() < 0.5 ? 'food' : 'beer';
  for (let i = 0; i < n; i++) items.push(kind === 'round' ? 'beer' : i < Math.ceil(n / 2) ? first : second);
  const o = { id: ++g.seq, table: free[Math.floor(g.rand() * free.length)], items: items.sort(), state: 'wave', patience: 1, round: kind === 'round' };
  g.orders.push(o); say(g, { kind: o.round ? 'round' : 'wave', o });
  return o;
}
function lose(g) { if (g.mult > 1) { g.mult--; say(g, { kind: 'broken' }); } g.clean = 0; }
function spill(g) {
  if (!g.tray.length || g.spillT > 0) return;
  const k = g.tray.splice(Math.floor(g.rand() * g.tray.length), 1)[0];
  g.spillT = SHIFT.spillS; g.spilt++; g.points = Math.max(0, g.points + SHIFT.spilt); lose(g);
  g.tilt.vx *= 0.35; g.tilt.vz *= 0.35;
  say(g, { kind: 'spill', item: k, points: SHIFT.spilt });
}
/** The shout: the guests ahead step aside. Returns whether it was heard */
export function shout(g) {
  if (g.done || g.shoutT < SHIFT.shoutS) return false;
  g.shoutT = 0; let n = 0;
  const { x, z, fx = 0, fz = 1 } = g.me;
  for (const q of g.guests) {
    const dx = q.x - x, dz = q.z - z, ahead = dx * fx + dz * fz, side = dx * fz - dz * fx;
    if (!q.on || ahead < -0.5 || ahead > SHIFT.shoutFar || Math.abs(side) > 2.4) continue;
    const s = side >= 0 ? 1 : -1; q.aside = SHIFT.asideS; q.sx = fz * s; q.sz = -fx * s; n++;
  }
  say(g, { kind: 'shout', n });
  return true;
}

const tableHit = (x, z, r) => HALL_TABLES.some((t) => Math.abs(x - t.x) < 0.72 + r && Math.abs(z - t.z) < 1.1 + r);
function walkGuests(g, dt) {
  const n = SHIFT.guests[phaseAt(g.t)], me = g.me;
  for (const q of g.guests) {
    q.hit = Math.max(0, q.hit - dt); q.on = q.i < n;
    if (!q.on) continue;
    let vx = 0, vz = 0;
    if (q.aside > 0) {
      q.aside -= dt;
      const nx = q.x + q.sx * 1.7 * dt, nz = q.z + q.sz * 1.7 * dt;
      if (q.aside > SHIFT.asideS - 0.55 && !tableHit(nx, nz, 0.1)) { vx = q.sx * 1.7; vz = q.sz * 1.7; }
    } else if (g.cheer > 0) { /* (everybody stands and shouts) */ } else if (q.wait > 0) q.wait -= dt;
    else {
      // along the aisles: first to the crossing's z, then sideways, then up or down the aisle
      const dx = q.tx - q.x, dz = q.tz - q.z;
      let gx = 0, gz = 0;
      if (Math.abs(dx) > 0.12) { const z = ZS.reduce((a, b) => (Math.abs(b - q.z) < Math.abs(a - q.z) ? b : a)); if (Math.abs(z - q.z) > 0.1) gz = Math.sign(z - q.z); else gx = Math.sign(dx); } else if (Math.abs(dz) > 0.12) gz = Math.sign(dz);
      if (!gx && !gz) { q.wait = 1 + g.rand() * 5; q.tx = XS[Math.floor(g.rand() * XS.length)]; q.tz = ZS[Math.floor(g.rand() * ZS.length)]; }
      // (whoever sees the waiter coming slows down; nobody walks into him from the front)
      const ox = me.x - q.x, oz = me.z - q.z, d = Math.hypot(ox, oz), wary = d < 1.5 && ox * gx + oz * gz > 0.4 * d ? 0 : 1;
      vx = gx * q.pace * wary; vz = gz * q.pace * wary;
    }
    q.x += vx * dt; q.z += vz * dt; q.speed = Math.hypot(vx, vz);
    if (q.speed > 0.2) { const to = Math.atan2(vx, vz), d = to - q.yaw; q.yaw += (d - Math.round(d / (Math.PI * 2)) * Math.PI * 2) * Math.min(1, dt * 7); }
  }
}

/** One frame. `p`: { x, z, heading } of the player in the tent's frame (the heading too) */
export function stepTent(g, p, dt) {
  if (g.done || !(dt > 0)) return g;
  g.t += dt; g.shoutT += dt; g.spillT = Math.max(0, g.spillT - dt); g.cheer = Math.max(0, g.cheer - dt);
  const me = g.me, ph = phaseAt(g.t), was = phaseAt(g.t - dt);
  if (ph !== was) { say(g, { kind: ph }); g.nextIn = 0.4; }
  // how the player moves; the jolt on the tray (smoothed over a few frames)
  if (!me.has || Math.hypot(p.x - me.x, p.z - me.z) > 3) Object.assign(me, { x: p.x, z: p.z, vx: 0, vz: 0, ax: 0, az: 0, has: true });
  const e = 1 - Math.exp(-dt / 0.09), vx = (p.x - me.x) / dt, vz = (p.z - me.z) / dt, ox = me.vx, oz = me.vz;
  me.vx += (vx - me.vx) * e; me.vz += (vz - me.vz) * e;
  me.ax += ((me.vx - ox) / dt - me.ax) * e; me.az += ((me.vz - oz) / dt - me.az) * e;
  me.x = p.x; me.z = p.z; me.fx = Math.sin(p.heading); me.fz = Math.cos(p.heading); me.speed = Math.hypot(me.vx, me.vz);
  walkGuests(g, dt);
  // the guests one runs into
  for (const q of g.guests) {
    if (!q.on || q.hit > 0) continue;
    const dx = q.x - me.x, dz = q.z - me.z, d = Math.hypot(dx, dz);
    if (d > SHIFT.guestR) continue;
    const close = d > 0.01 ? (me.vx * dx + me.vz * dz) / d : me.speed;
    q.hit = 1.1;
    if (q.aside <= 0) { q.aside = SHIFT.asideS; const s = dx * me.fz - dz * me.fx >= 0 ? 1 : -1; q.sx = me.fz * s; q.sz = -me.fx * s; }
    if (close < 0.9) continue;
    g.tilt.vx += (dx / (d || 1)) * Math.min(1, close / 4) * SHIFT.jolt; g.tilt.vz += (dz / (d || 1)) * Math.min(1, close / 4) * SHIFT.jolt;
    say(g, { kind: 'bump', i: q.i, hard: close > 2.4 });
  }
  // the tray
  const T = g.tilt, push = SHIFT.push;
  T.vx += (-SHIFT.k * T.x - SHIFT.c * T.vx - push * me.ax) * dt; T.vz += (-SHIFT.k * T.z - SHIFT.c * T.vz - push * me.az) * dt;
  T.x = clamp(T.x + T.vx * dt, -0.8, 0.8); T.z = clamp(T.z + T.vz * dt, -0.8, 0.8);
  const limit = leanLimit(g);
  g.lean = Math.hypot(T.x, T.z) / limit;
  if (g.lean > 1 && g.tray.length) spill(g);

  // --- the orders: new ones, patience
  if (g.t < SHIFT.endS - 6 && !(g.seq === 1 && g.orders.length && g.t < SHIFT.soloS)) {
    g.nextIn -= dt;
    if (g.nextIn <= 0) { g.nextIn = SHIFT.every[ph] * (0.75 + g.rand() * 0.5); if (g.orders.length < SHIFT.open[ph]) order(g); }
  }
  if (!g.goal && g.t >= SHIFT.goalS) { g.goal = true; g.cheer = SHIFT.cheerS; say(g, { kind: 'goal' }); order(g, 'round'); }
  for (const o of [...g.orders]) {
    o.patience -= dt / (o.state === 'wave' ? SHIFT.waveS : SHIFT.waitS * (o.round ? 1.2 : 1));
    if (o.patience > 0) continue;
    g.orders.splice(g.orders.indexOf(o), 1); g.left++; const pts = SHIFT.left[o.state]; g.points = Math.max(0, g.points + pts); if (o.state === 'taken') lose(g); say(g, { kind: 'left', o, points: pts });
  }
  // --- at a table: take the order, or serve
  const at = g.orders.map((o) => ({ o, d: tableAway(HALL_TABLES[o.table], me) })).filter((q) => q.d < SHIFT.near).sort((a, b) => a.d - b.d);
  let serving = false;
  if (me.speed < SHIFT.slow) for (const { o } of at) {
    if (o.state === 'wave') {
      if (taken(g).length >= SHIFT.head) { if (!o.full) { o.full = true; say(g, { kind: 'full' }); } continue; }
      o.slot = freeSlot(g); o.state = 'taken'; o.patience = 1; say(g, { kind: 'taken', o }); break;
    }
    const i = o.items.findIndex((k) => g.tray.includes(k));
    if (i < 0) continue;
    serving = true;
    if ((g.serveT += dt) < SHIFT.serveS) break;
    g.serveT = 0;
    const k = o.items.splice(i, 1)[0]; g.tray.splice(g.tray.indexOf(k), 1); g.items++;
    const pts = Math.round(ITEMS[k].points * (o.round ? 1.5 : 1) * g.mult); g.points += pts; o.earned = (o.earned || 0) + pts;
    say(g, { kind: 'put', o, item: k, points: pts });
    if (!o.items.length) {
      const tip = Math.round(o.earned * SHIFT.tip * Math.max(0, o.patience)); g.points += tip; g.tips += tip; g.served++; g.clean++;
      g.orders.splice(g.orders.indexOf(o), 1); say(g, { kind: 'served', o, tip });
      if (g.clean % SHIFT.streak === 0 && g.mult < SHIFT.multMax) { g.mult++; g.best = Math.max(g.best, g.mult); say(g, { kind: 'mult', mult: g.mult }); }
    }
    break;
  }
  if (!serving) g.serveT = 0;
  // --- at a counter: what the orders want, one thing after the other; nothing for them: back over the counter
  g.station = STATIONS.find((s) => Math.hypot(me.x - s.x, me.z - s.z) < SHIFT.reach) || null;
  const want = wanted(g), k = g.station?.id;
  if (k && want[k] > 0 && g.tray.length < SHIFT.tray && me.speed < SHIFT.slow) {
    if ((g.loadT += dt) >= SHIFT.loadS) { g.loadT = 0; g.tray.push(k); say(g, { kind: 'load', item: k }); }
  } else if (k && want[k] < 0 && me.speed < SHIFT.slow) { if ((g.loadT += dt) >= SHIFT.loadS) { g.loadT = 0; g.tray.splice(g.tray.indexOf(k), 1); say(g, { kind: 'back', item: k }); } } else g.loadT = 0;
  if (g.t >= SHIFT.lastS || (g.t >= SHIFT.endS && !g.orders.length)) { g.done = true; say(g, { kind: 'done' }); }
  return g;
}
/** How far (m) someone stands from a table's edge */
export const tableAway = (t, p) => Math.hypot(Math.max(0, Math.abs(p.x - t.x) - 0.35), Math.max(0, Math.abs(p.z - t.z) - 1.1));

/** What to do now: { kind: 'take' | 'load' | 'serve' | 'wait', x, z, o, id }: the nearest thing that makes sense */
export function nextStep(g) {
  const me = g.me, far = (q) => Math.hypot(q.x - me.x, q.z - me.z), T = taken(g), want = wanted(g);
  const near = (list) => list.map((o) => ({ o, ...HALL_TABLES[o.table] })).sort((a, b) => far(a) - far(b))[0];
  const full = g.tray.length >= SHIFT.tray, done = T.filter((o) => ready(g, o)), some = T.filter((o) => o.items.some((k) => g.tray.includes(k)));
  const ids = Object.keys(want).filter((k) => want[k] > 0);
  const counter = ids.length && !full ? STATIONS.filter((q) => ids.includes(q.id)).sort((p, q) => far(p) - far(q))[0] : null, wave = near(g.orders.filter((o) => o.state === 'wave'));
  const take = wave && T.length < SHIFT.head && { kind: 'take', ...wave };
  // (with an empty tray first the tables that wave; loaded, only one on the way)
  if (take && (g.tray.length ? far(wave) < 4 : !counter || far(wave) < 15)) return take;
  if (counter) return { kind: 'load', id: counter.id, x: counter.x, z: counter.z };
  const d = near(done) || near(some);
  if (d) return { kind: 'serve', ...d };
  return { kind: 'wait', x: STATIONS[0].x, z: STATIONS[0].z };
}

const still = (g, s) => (s.kind === 'take' ? s.o.state === 'wave' && g.orders.includes(s.o) && taken(g).length < SHIFT.head
  : s.kind === 'load' ? wanted(g)[s.id] > 0 && g.tray.length < SHIFT.tray : s.kind === 'serve' ? g.orders.includes(s.o) && s.o.items.some((k) => g.tray.includes(k)) : false);
/** The one errand shown to the player: as nextStep() has it, but it stays until it is done or another one is much closer */
export function guide(g) {
  const n = nextStep(g), s = g.step, far = (q) => Math.hypot(q.x - g.me.x, q.z - g.me.z), sig = `${taken(g).map((o) => o.id)}/${g.tray.length}`;
  if (!s || sig !== g.sig || !still(g, s) || far(n) < far(s) - 5) { if (!s || s.kind !== n.kind || s.o !== n.o || s.id !== n.id || s.x !== n.x || s.z !== n.z) g.step = n; }
  g.sig = sig;
  return g.step;
}
/** Which of each order's things are on the tray already: [{ o, have: [true …] (one for each of its items) }], each glass counted once */
export function shares(g, first = g.step?.o) {
  const on = [...g.tray], T = taken(g), seen = new Map();
  for (const o of [...T].sort((a, b) => (b === first) - (a === first) || ready(g, b) - ready(g, a) || a.patience - b.patience)) seen.set(o, o.items.map((k) => { const i = on.indexOf(k); if (i >= 0) on.splice(i, 1); return i >= 0; }));
  return T.map((o) => ({ o, have: seen.get(o) }));
}

// --- The way there: a grid over the floor, the tables and bar tables left out with room for the elbows
const G = 0.4, X0 = -10, Z0 = -11.6, NX = 59, NZ = 76, cell = (x, z) => clamp(Math.round((x - X0) / G), 0, NX - 1) * NZ + clamp(Math.round((z - Z0) / G), 0, NZ - 1), mid = (i) => ({ x: X0 + Math.floor(i / NZ) * G, z: Z0 + (i % NZ) * G });
export const inTheWay = (x, z, r = 0.3) => x < X0 - 0.3 || x > 13.3 || z < Z0 - 0.3 || z > 18.8 || HALL_TABLES.some((t) => Math.abs(x - t.x) < 0.75 + r && Math.abs(z - t.z) < 1.1 + r) || HALL_BARS.some(([a, b]) => Math.hypot(x - a, z - b) < 0.6 + r);
const shut = Uint8Array.from({ length: NX * NZ }, (_, i) => { const p = mid(i); return inTheWay(p.x, p.z) ? 1 : 0; });
const SIDES = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];
const fields = new Map();
/** How far it is to an errand from every cell (kept: there are only so many tables and counters) */
function field(s) {
  const key = s.o ? s.o.table : `${s.x}/${s.z}`;
  if (fields.has(key)) return fields.get(key);
  const d = new Float32Array(NX * NZ).fill(Infinity), T = s.o && HALL_TABLES[s.o.table];
  let ring = [];
  for (let i = 0; i < d.length; i++) { if (shut[i]) continue; const p = mid(i); if (T ? tableAway(T, p) < 1.05 : Math.hypot(p.x - s.x, p.z - s.z) < 0.6) { d[i] = 0; ring.push(i); } }
  while (ring.length) {
    const next = new Set();
    for (const i of ring) { const a = Math.floor(i / NZ), b = i % NZ; for (const [u, v, w] of SIDES) { const x = a + u, z = b + v, j = x * NZ + z; if (x < 0 || z < 0 || x >= NX || z >= NZ || shut[j] || d[j] <= d[i] + w + 1e-4) continue; d[j] = d[i] + w; next.add(j); } }
    ring = [...next];
  }
  fields.set(key, d);
  return d;
}
const inSight = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.2); for (let i = 1; i < n; i++) if (inTheWay(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, 0.24)) return false; return true; };
/** The way from `me` to an errand (guide()): points { x, z } from here to there, through the aisles */
export function route(me, s) {
  const d = field(s), way = [{ x: me.x, z: me.z }], a = clamp(Math.round((me.x - X0) / G), 0, NX - 1), b = clamp(Math.round((me.z - Z0) / G), 0, NZ - 1);
  let i = cell(me.x, me.z);
  if (!Number.isFinite(d[i])) { let m = Infinity; for (let u = -4; u <= 4; u++) for (let v = -4; v <= 4; v++) { const x = a + u, z = b + v, j = x * NZ + z; if (x < 0 || z < 0 || x >= NX || z >= NZ || !Number.isFinite(d[j])) continue; const q = Math.hypot(u, v) * 50 + d[j]; if (q < m) { m = q; i = j; } } if (m === Infinity) return way; }
  const cells = [mid(i)];
  while (d[i] > 0) { const u = Math.floor(i / NZ), v = i % NZ; let n = i; for (const [p, q] of SIDES) { const x = u + p, z = v + q, j = x * NZ + z; if (x >= 0 && z >= 0 && x < NX && z < NZ && d[j] < d[n]) n = j; } if (n === i) break; i = n; cells.push(mid(i)); }
  // (pulled tight: from each point to the furthest one in sight)
  for (let k = 0; k < cells.length;) { let j = k; const from = way[way.length - 1]; while (j + 1 < cells.length && inSight(from, cells[j + 1])) j++; way.push(cells[j]); k = j + 1; }
  return way;
}

// --- Words and the mission ------------------------------------------------------------------------------------------------------------
const START = (() => { const p = toWorld(0, 13.4); return { x: p.x, z: p.z, heading: HALL.yaw - Math.PI }; })();
/** What to do now, in a line */
export function stepWords(g, s) {
  const n = s.o ? tableNo(s.o.table) : 0;
  if (s.kind === 'take') return msg('Table {n} is waving: go and take the order', 'Tisch {n} winkt: Hol die Bestellung', { n });
  if (s.kind === 'serve') return msg('To table {n} with it, smoothly', 'Damit zu Tisch {n}, schön ruhig', { n });
  if (s.kind === 'load') { const w = { n: wanted(g)[s.id] }; return s.id === 'beer' ? msg('Fetch {n} × beer: stop at the yellow sign', 'Hol {n} × Bier: Halt beim gelben Schild', w) : s.id === 'punch' ? msg('Fetch {n} × punch: stop at the red sign', 'Hol {n} × Punsch: Halt beim roten Schild', w) : msg('Fetch {n} × food: stop at the green sign', 'Hol {n} × Essen: Halt beim grünen Schild', w); }
  return 'A breather: watch for waving guests';
}
const step = (id, title, until) => ({
  id, title,
  check(_ctx, state) {
    const g = state.game, n = guide(g), q = toWorld(n.x, n.z), left = Math.max(0, Math.ceil(SHIFT.endS - g.t));
    return { done: g.done || g.t >= until, progress: clamp(g.t / SHIFT.endS, 0, 1), target: n.kind === 'wait' ? null : { x: q.x, z: q.z }, hint: stepWords(g, n),
      text: msg('{n} tables served · tray {a} of {b} · {s} s', '{n} Tische bedient · Tablett {a} von {b} · {s} s', { n: g.served, a: g.tray.length, b: SHIFT.tray, s: left }) };
  }
});
export const FESTZELT_MISSION = {
  id: FESTZELT_ID,
  rules: 1,
  board: 'spengler-festzelt-1',
  title: 'A shift in the festival tent',
  intro: 'The Spengler Cup, a match night: the big tent beside the arena is full to the last bench, and one of the waiters is stuck in Landquart. Guests wave from their tables: walk up and you have their order, three at most stay in your head. The bar at the street end pours beer (yellow sign) and punch (red sign), the green signs along the side have the food; stop in front and the tray fills. The arrows on the floor always lead to the next errand. Then carry it through the crowd: every hard start, stop or turn tips the tray, the fuller the easier. Space shouts "Mind your backs!" and clears the way ahead. In the intermission everybody comes at once.',
  mode: 'person',
  season: 'winter',
  event: 'spengler',
  time: 'evening',
  features: ['festzelt'],
  scoreMode: true,
  scoreUnit: 'pts',
  score: (state) => state.game.points,
  medals: { gold: 10000, silver: 6500, bronze: 2500 },
  colour: '#18b8c4',
  icon: 'beer',
  finish: 'The siren, the last glasses, the benches go up on the tables. Your ears are ringing, your shoes stick to the floor, and the boss wants to know whether you are free tomorrow.',
  start: START,
  props: [],
  createState() { return { game: createTentShift(), steady: false }; },
  update(ctx, state) {
    if (ctx.mode !== 'person' || !(ctx.t > 0)) return;
    const p = toHall(ctx.x, ctx.z);
    let left = Math.min(ctx.dt || 0, 0.1);
    stepTent(state.game, { x: p.x, z: p.z, heading: ctx.heading - HALL.yaw }, left);
  },
  summary(state) {
    const g = state.game;
    return [msg('{n} tables served, {i} glasses and plates · {t} points in tips · {s} spilt · {l} tables gave up · best multiplier ×{x}', '{n} Tische bedient, {i} Gläser und Teller · {t} Punkte Trinkgeld · {s} verschüttet · {l} Tische haben aufgegeben · bester Faktor ×{x}',
      { n: g.served, i: g.items, t: g.tips, s: g.spilt, l: g.left, x: g.best })];
  },
  objectives: [step('second', 'The second period: take the first orders', SHIFT.calmS), step('rush', 'The intermission: everybody at once', SHIFT.rushS), step('third', 'The last period', Infinity)]
};
export const FESTZELT_MISSIONS = [FESTZELT_MISSION];
