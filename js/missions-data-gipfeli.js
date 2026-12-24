import { msg } from './messages.js';
import { makeRoute, routePoint } from './missions-data-work.js';
import { createStreak, multiplier, raise } from './missions-data-snowwork.js';
import { stepKnock } from './missions-data-blaulicht.js';

// js/missions-data-gipfeli.js
// The Gipfeli round of the Bäckerei-Konditorei Weber (Promenade 148, Davos Dorf: OSM n13316557621): the rules, three.js-free
// (js/missions-gipfeli.js is the runtime, tests/missions-counter.test.mjs plays them with bots). Down the Promenade, past the
// station and along the Bahnhofstrasse to the Turmhotel Victoria, 600 m by bike, and nobody stops: the paper bags fly.
//
//   the throw   hold for the left or the right: the arm swings out and back, the ring on the ground shows where the bag comes
//               down, with the bike's own speed in it; let go when it lies on the one who waits
//   the catch   into the hands, a step aside for it, or before the door; else it lies in the road
//   the hotels  want two bags: one after the other on the way past
//   the runner  goes along beside the road and is a moving mark
//   the heat    the bags cool from the first metre: warm Gipfeli are worth more, and who does not brake is paid for it
// The houses are the map's (their walls towards the road); who waits before them, and that the bakery delivers so, is invented.
// GIPFELI has every number.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const WEBER = { door: { x: 639.6, z: -1376.1, r: 2.2 }, bike: { x: 628.6, z: -1369.0, heading: 2.55 } };
export const GIPFELI = {
  bags: 24, swing: 0.95, near: 2.6, far: 13.4, flight: [0.46, 0.042], drag: 0.86, again: 0.16, // s; m; s of flight and s a metre; the bike's speed in it
  caught: 0.85, step: 1.9, door: 3.1, // m from the one who waits
  astray: 13, // m off the road's middle: the light shows the way back
  behind: 9, cool: 175, quick: 4.6, par: 150,
  points: { caught: 60, step: 35, door: 12, quick: 20, warm: 20, second: 3, crash: 40 }
};
// OpenStreetMap's lines: the Promenade (w30421166) from the bakery, the Bahnhofstrasse, the Alte Flüelastrasse (w37105092) to the hotel
export const GIPFELI_ROUTE = makeRoute([630.1, -1371.3, 642.7, -1390.1, 668.4, -1426.3, 690, -1458.8, 709.9, -1484.6, 716.5, -1487.3, 722.2, -1488, 728, -1487.4, 731.8, -1486.3, 735.2, -1484.7, 751.9, -1472.7, 759.6, -1468.8, 765.7, -1467.8, 772.7, -1468.1, 777.9, -1470.6, 781.9, -1473.3, 785.2, -1476.9,
  792.8, -1487.3, 832.4, -1538.5, 860.8, -1574.6, 888.5, -1610.1, 901, -1625.1, 916.3, -1642.7, 952, -1681.9, 971.5, -1703.5, 1005.2, -1743.8, 999.4, -1742, 995.3, -1740.3, 989.9, -1736.8, 977.7, -1727.3]);
// (where they wait: m along the round, the side 1 left / -1 right, how many bags; at a house's wall x, z, else beside the road)
const PLACES = [
  { s: 31, side: -1, x: 653.0, z: -1392.6, bags: 1 }, { s: 56, side: -1, x: 668.1, z: -1413.5, bags: 1 }, { s: 86, side: 1, x: 674.9, z: -1444.4, bags: 1 },
  { s: 122, side: 1, d: 7.4, bags: 2, name: 'Hotel Seehof' }, { s: 172, side: -1, d: 6.2, bags: 1 }, { s: 196, side: 1, d: 5.6, bags: 1, run: 2.7 },
  { s: 253, side: 1, x: 795.9, z: -1506.6, bags: 1 }, { s: 283, side: -1, x: 825.4, z: -1521.3, bags: 2, name: 'Hotel Montana' }, { s: 310, side: -1, x: 843.1, z: -1541.9, bags: 1 },
  { s: 338, side: 1, d: 6.0, bags: 1, run: 2.9 }, { s: 395, side: 1, x: 885.1, z: -1617.6, bags: 1 }, { s: 439, side: 1, x: 914.0, z: -1650.7, bags: 1 }, { s: 468, side: 1, x: 933.4, z: -1672.5, bags: 1 },
  { s: 492, side: -1, x: 959.1, z: -1681.3, bags: 1 }, { s: 512, side: -1, x: 972.8, z: -1696.4, bags: 1 }, { s: 588, side: -1, d: 6.4, bags: 2, name: 'Turmhotel Victoria' }
];
export const GIPFELI_STOPS = PLACES.map((p, i) => { const at = routePoint(GIPFELI_ROUTE, p.s, p.side * (p.d || 0)); return { ...p, i, x: p.x ?? at.x, z: p.z ?? at.z, d: p.d ?? Math.hypot(p.x - at.x, p.z - at.z) }; });
export const GIPFELI_HALF = 330; // m: the first of the two halves ends behind the Hotel Montana

export function createGipfeli() {
  return {
    t: 0, s: 0, off: 0, points: 0, streak: createStreak(5, 1e9), bags: GIPFELI.bags, arm: null, wait: 0, air: [], ids: 0,
    stops: GIPFELI_STOPS.map((q) => ({ ...q, left: q.bags, state: 'wait', px: q.x, pz: q.z, at: q.s, reach: 0 })),
    caught: 0, served: 0, lost: 0, missed: 0, quick: 0, back: null, crashes: 0, ride: { vx: 0, vz: 0, cool: 0, has: false }, done: false, bonus: 0, events: []
  };
}
export const warmth = (g) => clamp(1 - g.t / GIPFELI.cool, 0, 1);
export const swingAt = (t, G = GIPFELI) => { const p = (t / G.swing) % 2; return p < 1 ? p : 2 - p; };
/** Where a bag comes down that leaves the hand now: `side` 1 left, -1 right; { x, z, T } */
export function landing(bike, side, power, G = GIPFELI, out = {}) {
  const s = Math.sin(bike.heading), c = Math.cos(bike.heading), d = G.near + (G.far - G.near) * power, T = G.flight[0] + G.flight[1] * d, f = bike.speed * T * G.drag;
  out.x = bike.x + c * side * d + s * f; out.z = bike.z - s * side * d + c * f; out.T = T;
  return out;
}
/** Which side the next one waits on */
export function nextSide(g) { const q = g.stops.find((o) => o.state === 'wait' && o.left > g.air.filter((a) => a.stop === o.i).length && o.at > g.s - 2); return q ? q.side : 1; }
export function throwStart(g, side) {
  if (g.done || g.arm || g.wait > 0) return false;
  if (!g.bags) { g.events.push({ kind: 'empty' }); return false; }
  g.arm = { side: side || nextSide(g), t: 0 };
  return true;
}
export function throwEnd(g, bike, G = GIPFELI) {
  const a = g.arm;
  if (!a) return null;
  g.arm = null; g.wait = G.again; g.bags--;
  const to = landing(bike, a.side, swingAt(a.t, G), G);
  const b = { id: ++g.ids, x0: bike.x, z0: bike.z, x: to.x, z: to.z, T: to.T, t: 0, side: a.side, speed: bike.speed, state: 'air', stop: near(g, to, G)?.q.i ?? -1 };
  g.air.push(b); g.events.push({ kind: 'throw', side: a.side });
  return b;
}
function near(g, p, G) {
  let q = null, e = G.door;
  for (const o of g.stops) { if (o.state !== 'wait' || o.left <= 0) continue; const d = Math.hypot(o.px - p.x, o.pz - p.z); if (d < e) { e = d; q = o; } }
  return q ? { q, e } : null;
}
const drop = (g) => { g.streak.level = Math.max(0, Math.floor(g.streak.level) - 1); };
function down(g, b, G) {
  const hit = near(g, b, G), P = G.points;
  if (!hit) { b.state = 'road'; g.lost++; drop(g); g.events.push({ kind: 'lost', id: b.id }); return; }
  const { q, e } = hit, how = e <= G.caught ? 'caught' : e <= G.step ? 'step' : 'door', quick = b.speed >= G.quick && how !== 'door';
  b.state = how === 'door' ? 'ground' : 'hands'; b.stop = q.i; q.left--;
  if (how === 'caught') { g.caught++; raise(g.streak, 0.34); } else if (how === 'step') raise(g.streak, 0.17);
  if (quick) g.quick++;
  const got = Math.round((P[how] + (quick ? P.quick : 0) + P.warm * warmth(g)) * multiplier(g.streak));
  g.points += got; g.served++;
  if (q.left <= 0) { q.state = 'got'; q.t = 0; }
  g.events.push({ kind: 'catch', how, got, quick, stop: q.i, left: q.left });
}
/** Where the bike is along the round; `far`: it has left the road, so look further ahead for where it comes back to it */
export function along(x, z, from, far = false) {
  const reach = far ? 220 : 45;
  const { pts, cum } = GIPFELI_ROUTE; let best = 1e9, s = from;
  for (let i = 0; i < cum.length - 1; i++) {
    if (cum[i + 1] < from - 15 || cum[i] > from + reach) continue;
    const ax = pts[i * 2], az = pts[i * 2 + 1], dx = pts[i * 2 + 2] - ax, dz = pts[i * 2 + 3] - az, L = cum[i + 1] - cum[i] || 1, k = clamp(((x - ax) * dx + (z - az) * dz) / (L * L), 0, 1), d = Math.hypot(x - ax - dx * k, z - az - dz * k);
    if (d < best) { best = d; s = cum[i] + k * L; }
  }
  return { s, off: best };
}
/** One step: the bike { x, z, heading, speed } */
export function stepGipfeli(g, bike, dt, G = GIPFELI) {
  if (g.done || dt <= 0) return g;
  g.t += dt; g.wait = Math.max(0, g.wait - dt);
  if (g.arm) g.arm.t += dt;
  const at = along(bike.x, bike.z, g.s, g.off > G.astray); g.s = at.s; g.off = at.off;
  // (off the road: the place to come back to, a little further on)
  if (g.off > G.astray) { const b = routePoint(GIPFELI_ROUTE, g.s + 8); g.back = { x: b.x, z: b.z, d: Math.hypot(b.x - bike.x, b.z - bike.z) }; } else if (g.off < G.astray - 3) g.back = null;
  if (stepKnock(g, Math.sin(bike.heading) * bike.speed, Math.cos(bike.heading) * bike.speed, dt)) { drop(g); g.points = Math.max(0, g.points - G.points.crash); g.events.push({ kind: 'crash', n: G.points.crash }); }
  for (const b of g.air) { b.t += dt; if (b.state === 'air' && b.t >= b.T) down(g, b, G); }
  if (g.air.length > 14) g.air = g.air.filter((b) => b.state === 'air' || b.t < 20);
  for (const q of g.stops) {
    if (q.state !== 'wait') continue;
    // (the runner sets off as the bike comes up)
    if (q.run && g.s > q.s - 34) { q.at += q.run * dt; const p = routePoint(GIPFELI_ROUTE, q.at, q.side * q.d); q.px = p.x; q.pz = p.z; }
    if (g.s > q.at + G.behind && !g.air.some((b) => b.state === 'air')) { q.state = 'missed'; g.missed++; drop(g); g.events.push({ kind: 'missed', stop: q.i }); }
  }
  const last = g.stops[g.stops.length - 1];
  if (!g.air.some((b) => b.state === 'air') && (last.state !== 'wait' || g.s >= GIPFELI_ROUTE.length - 0.5)) {
    g.done = true; g.bonus = Math.round(Math.max(0, G.par - g.t) * G.points.second); g.points += g.bonus; g.events.push({ kind: 'done', n: g.bonus });
  }
  return g;
}
export const gipfeliPoints = (g) => (g ? Math.max(0, Math.round(g.points)) : 0);

const last = GIPFELI_STOPS[GIPFELI_STOPS.length - 1], FINISH = { x: last.x, z: last.z, r: 2 };
const part = (id, title, to) => ({
  id, title, allowModes: ['cyclist'],
  check(ctx, state) {
    const g = state.gipfeli, q = g.stops.find((o) => o.state === 'wait'), d = q ? Math.max(0, q.at - g.s) : 0, done = to < GIPFELI_ROUTE.length ? g.done || g.s >= to : g.done;
    const text = q ? msg(q.name ? '{name} on the {side} in {d} m · {n} bags left' : q.run ? 'A runner on the {side} in {d} m · {n} bags left' : 'On the {side} in {d} m · {n} bags left',
      (p) => `${p.name || (p.run ? 'Jemand am Joggen' : 'Kundschaft')} ${p.l ? 'links' : 'rechts'} in ${p.d} m · noch ${p.n} Säckli`, { name: q.name || '', run: !!q.run, l: q.side > 0, side: q.side > 0 ? 'left' : 'right', d: Math.round(d), n: g.bags }) : 'The round is done';
    if (g.back && !done) return { done, progress: clamp(g.s / GIPFELI_ROUTE.length, 0, 1), text: msg('Back to the road: {d} m, into the light', 'Zurück auf die Strasse: {d} m, zum Lichtkegel', { d: Math.round(g.back.d) }), target: { x: g.back.x, z: g.back.z, r: 3, style: 'plain' }, hint: null };
    return { done, progress: clamp(g.s / GIPFELI_ROUTE.length, 0, 1), text, target: { ...FINISH, style: 'plain' }, hint: null }; // (the light stands at the hotel: over the ones who wait it would hide them)
  }
});
export const GIPFELI_MISSION = {
  id: 'gipfeli-weber',
  title: 'The Weber Gipfeli challenge',
  rules: 2, board: 'gipfeli-weber-2',
  intro: 'Zvieri time, the Swiss afternoon break: at the Bäckerei Weber in Davos Dorf the second batch is out of the oven, the bags are packed, the Gipfeli still warm. Ride down the Promenade and along the Bahnhofstrasse to the Turmhotel Victoria and throw the bags to those who wait, without stopping: hold Q for the left or E for the right (Space takes the side of the next one), the ring shows where the bag comes down, let go when it lies at their feet. The bike\'s own speed carries it along, so throw early. The hotels want two bags. Straight into the hands counts most, and warm Gipfeli and a quick ride pay extra.',
  mode: 'cyclist',
  allowModes: ['cyclist'],
  season: 'summer',
  time: 'midday',
  minute: 15 * 60 + 15, // (Zvieri time: the sun shines along the street, which runs north-east; all morning the houses shade it)
  features: ['gipfeli'],
  scoreMode: 'points',
  // (the bots of tests/helpers/counter-bots.mjs: a practised arm gold, a fair one silver, a slow one bronze)
  medals: { gold: 2800, silver: 1700, bronze: 750 },
  colour: '#d98b2b',
  icon: 'croissant',
  finish: 'Zvieri is served, and half of Davos Dorf has a warm Gipfeli in its hand.',
  start: { ...WEBER.bike },
  props: [],
  createState() { return { gipfeli: createGipfeli() }; },
  score: (state) => gipfeliPoints(state.gipfeli),
  summary(state) {
    const g = state.gipfeli;
    return [msg('{a} bags delivered, {b} straight into the hands · {c} thrown at full speed · {d} in the road · {e} went without', '{a} Säckli geliefert, {b} direkt in die Hände · {c} in voller Fahrt geworfen · {d} auf der Strasse · {e} leer ausgegangen',
      { a: g.served, b: g.caught, c: g.quick, d: g.lost, e: g.missed })];
  },
  objectives: [part('promenade', 'Down the Promenade to the station', GIPFELI_HALF), part('bahnhofstrasse', 'Along the Bahnhofstrasse to the Victoria', GIPFELI_ROUTE.length)]
};
