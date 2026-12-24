import { msg } from './messages.js';
import { mulberry32 } from './missions-data-work.js';
import { createStreak, lose, multiplier, raise } from './missions-data-snowwork.js';
import { groundHeight } from './terrain.js';

// js/missions-data-ibex.js
// The ibex hunt above the Schatzalp: the rules, three.js-free (js/missions-ibex.js is the runtime, js/ibex.js the animals,
// tests/missions-ibex.test.mjs plays them with bots).
//
// Real (Amt für Jagd und Fischerei Graubünden, gr.ch "Steinwildjagd"): the ibex hunt runs from 1 October to 15 November,
// apart from the Hochjagd in September; who may go is drawn by lot, and the permit says which class of age one may take: for
// bucks one to three years, four and five, or six and older. The Schiawang, the sunny flank under the Schiahorn, is where the
// ibex of the colony Rothorn-Weissfluh-Hochwang are seen (graubuenden.ch, "Auf den Spuren der Steinböcke in Davos"). Through a
// spotting scope a buck's age is told by the knots on its horns: their number divided by two, plus one (Swiss National Park).
//
//   judging    through the scope: nanny, or which class of buck. Count the knots; a nanny has a young buck's length of horn, but thin
//   stalking   seen, heard, smelt: behind the rocks and in the hollows one is not seen, on tiptoe not heard. The
//              flank looks west: until noon the cold air flows down it to the hunter; once it warms the air climbs, the scent with it
//   the shot   the right buck, broadside, no other behind it, near enough, a calm breath. A bad shot is no shot
//
// The game's: which animals stand there and where, the rocks one hides behind, the weather and the points.
// World frame: js/davos-frame.js; heading = atan2(dx, dz).

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
const share = (t, fast, slow) => clamp((slow - t) / (slow - fast), 0, 1);
const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(m))} m`);

export const HUNT = {
  start: { x: -1792, z: -2092, heading: Math.atan2(-1560 + 1792, -2150 + 2092) },
  // the walker (the same on tiptoe and out of breath as on snowshoes, a little quicker)
  walk: 4.4, sneak: 1.35, accel: 4, turn: 2.1, back: 0.9, climbLoss: 0.5, climbFull: 0.55, tired: 0.6,
  breath: { level: 0.008, climb: 0.075, sneak: 0.3, rest: 0.12, held: 0.16 },
  eyes: { up: 1.62, low: 0.95, rest: 0.8 }, // m: standing, bent low, down behind a rock
  // what an ibex notices, a second: moving in sight, near; a step on loose stones; the wind
  sight: { far: 240, rate: 0.46, still: 0.03, low: 0.34, headUp: 2.1 }, hear: { far: 65, rate: 0.75 }, scent: { far: 230, cone: 0.42, rate: 0.26 }, settle: 0.05,
  warn: 0.55, // from here it whistles, and the others look up
  wind: { turns: [165, 225], speed: [1.6, 3.4] }, // s: the slope wind sets in between these
  flights: 3, // they run on this often, then they are over the ridge
  rounds: 3, far: 150, near: 70, vitals: 0.17, // m
  // (points)
  points: { judge: 70, first: 100, shot: 900, unseen: 260, time: 320, flee: 150, behind: 150, body: 260, wrong: 500 },
  fastS: 200, slowS: 480, limitS: 660
};
/** The classes of the permit (gr.ch): the ages of a buck, and the nanny */
export const CLASSES = {
  nanny: { ages: [2, 99], name: ['Nanny', 'Geiss'] },
  young: { ages: [1, 3], name: ['Buck, 1 to 3 years', 'Bock, 1 bis 3 Jahre'] },
  middle: { ages: [4, 5], name: ['Buck, 4 and 5 years', 'Bock, 4 und 5 Jahre'] },
  old: { ages: [6, 99], name: ['Buck, 6 years and older', 'Bock, ab 6 Jahren'] }
};
export const CLASS_IDS = Object.keys(CLASSES);
export const className = (id) => msg(...CLASSES[id].name);
/** The knots on a buck's horn (js/ibex.js draws as many): age = knots / 2 + 1 */
export const knotsOf = (a) => (a.sex === 'f' ? 0 : Math.max(0, 2 * (a.age - 1)));
export const classOf = (a) => (a.sex === 'f' ? 'nanny' : a.age <= 3 ? 'young' : a.age <= 5 ? 'middle' : 'old');

// Where they stand: three terraces of the flank, and where they run to when disturbed (along it, then over the shoulder)
export const STATIONS = [
  [{ x: -1572, z: -2150, r: 13 }, { x: -1540, z: -2196, r: 13 }, { x: -1520, z: -2120, r: 12 }],
  [{ x: -1585, z: -2235, r: 13 }, { x: -1548, z: -2262, r: 12 }, { x: -1612, z: -2262, r: 12 }],
  [{ x: -1668, z: -2318, r: 12 }, { x: -1735, z: -2335, r: 10 }, { x: -1702, z: -2342, r: 11 }]
];
/** The rocks: { x, z, r, h } — cover for the one who stalks */
export const ROCKS = [
  [-1756, -2100, 1.9, 1.5], [-1738, -2136, 2.2, 1.7], [-1722, -2092, 1.8, 1.4], [-1706, -2122, 2.4, 1.8], [-1700, -2160, 2, 1.6], [-1688, -2094, 1.7, 1.3], [-1678, -2136, 2.3, 1.8], [-1672, -2182, 2.1, 1.7], [-1660, -2110, 1.9, 1.5],
  [-1652, -2156, 2.6, 2], [-1646, -2204, 2.2, 1.7], [-1640, -2086, 1.9, 1.5], [-1632, -2130, 2.2, 1.7], [-1628, -2180, 2.3, 1.8], [-1622, -2060, 2, 1.6], [-1610, -2100, 2.1, 1.7], [-1672, -2232, 2.2, 1.7], [-1640, -2246, 2.1, 1.7],
  [-1706, -2212, 2, 1.6], [-1712, -2262, 2.3, 1.8], [-1746, -2296, 2.2, 1.7], [-1694, -2282, 2, 1.6], [-1748, -2184, 2, 1.6], [-1612, -2210, 1.8, 1.4]
].map(([x, z, r, h]) => ({ x, z, r, h }));

// Nannies and bucks of every class: at least two of each a permit may name
const HERD = [['m', 2], ['m', 3], ['m', 3], ['m', 4], ['m', 5], ['m', 5], ['m', 6], ['m', 8], ['m', 10], ['f', 5], ['f', 7]];
export function createHerd(rnd, station = 0) {
  const list = HERD.map(([sex, age], i) => ({ i, sex, age, x: 0, z: 0, heading: 0, up: false, lie: false, walk: 0, look: 0, t: 0, tx: null, tz: null, state: 'rest', alert: 0, seen: false, judged: null, told: false, turn: 0 }));
  // (whoever stands with whom changes from hunt to hunt)
  const order = list.map((a) => [rnd(), a]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
  settleAt(order, station, rnd);
  for (const a of list) { a.x = a.hx; a.z = a.hz; a.heading = rnd() * 6.28; a.t = rnd() * 4; a.up = rnd() < 0.4; }
  return list;
}
/** Their places at a station, apart from each other: a.hx, a.hz */
function settleAt(list, station, rnd) {
  const S = STATIONS[station], put = [];
  list.forEach((a, i) => {
    const c = S[i % S.length];
    let best = null, bd = -1;
    for (let k = 0; k < 14; k++) { const w = rnd() * 6.28, r = c.r * Math.sqrt(rnd()), x = c.x + Math.cos(w) * r, z = c.z + Math.sin(w) * r, d = Math.min(99, ...put.map((p) => Math.hypot(p.x - x, p.z - z))); if (d > bd) { bd = d; best = { x, z }; } if (d > 6.5) break; }
    put.push(best); a.hx = best.x; a.hz = best.z;
  });
}

export function createHunt(seed = Math.floor(Math.random() * 1e9), height = groundHeight) {
  const rnd = mulberry32(seed);
  return {
    seed, rnd, height, t: 0, points: 0, permit: rnd() < 0.5 ? 'middle' : 'old', streak: createStreak(3, 1e9), herd: createHerd(rnd), station: 0,
    walker: { heading: HUNT.start.heading, speed: 0, breath: 0.1, blown: false, noise: 0, low: false, cover: false }, card: null, rounds: HUNT.rounds, right: 0, wrong: 0, flights: 0, alarm: 0, why: null,
    shots: [], over: null, overT: 0, done: false, timePoints: 0, senseAt: 0, events: []
  };
}
const ev = (g, kind, o = {}) => g.events.push({ kind, ...o });
const earn = (g, n) => { const got = Math.round(n * multiplier(g.streak)); g.points += got; return got; };
const cost = (g, n) => { const c = Math.min(n, g.points); g.points -= c; return n; };

/** Which way the air goes (rad, towards) and how fast: down the slope while it is cold, up it once the sun has warmed it */
export function windOf(t, H = HUNT) {
  const k = clamp((t - H.wind.turns[0]) / (H.wind.turns[1] - H.wind.turns[0]), 0, 1), down = -1.75, up = 1.35;
  return { dir: k < 0.5 ? down + 0.25 * Math.sin(t * 0.05) : up + 0.25 * Math.sin(t * 0.06), speed: k < 0.5 ? H.wind.speed[0] * (1 - 1.8 * k) : H.wind.speed[1] * (1.8 * k - 0.8), upwards: k >= 0.5, turning: k > 0 && k < 1 };
}

/** One step of the walker. input { forward 0..1, back, steer, sneak }, env { grade } */
export function stepHunter(w, input, dt, env, H = HUNT) {
  const f = clamp(input.forward || 0, 0, 1), up = clamp((env.grade || 0) / H.climbFull, 0, 1), low = !!input.sneak;
  let v = f * (low ? H.sneak : H.walk) * (1 - H.climbLoss * up) * (w.blown ? H.tired : 1);
  if (input.back && !f) v = -H.back * clamp(input.back, 0, 1);
  w.low = low;
  w.heading += (input.steer || 0) * H.turn * dt;
  w.speed += clamp(v - w.speed, -H.accel * 2.2 * dt, H.accel * dt);
  const B = H.breath, s = Math.abs(w.speed) / H.walk;
  if (s > 0.08) w.breath += (B.level + B.climb * up) * s * (low ? B.sneak : 1) * dt - (low ? 0.02 * dt : 0); else w.breath -= B.rest * dt;
  w.breath = clamp(w.breath, 0, 1);
  if (w.breath >= 1) w.blown = true; else if (w.breath < 0.6) w.blown = false;
  w.noise = clamp(s ** 1.6 + 0.2 * clamp((w.breath - 0.72) / 0.28, 0, 1), 0, 1.2);
  return w;
}
/** The rock one kneels behind or beside, or null */
export const rockAt = (x, z, reach = 1.5) => ROCKS.find((r) => Math.hypot(r.x - x, r.z - z) < r.r + reach) || null;

/** Is the line from (x, z, eye m over the ground) to the animal free of the ground and the rocks? */
export function inSight(x, z, eye, a, height = groundHeight, up = 0.85) {
  const y0 = height(x, z) + eye, y1 = height(a.x, a.z) + up, dx = a.x - x, dz = a.z - z, L = Math.hypot(dx, dz) || 1;
  for (const r of ROCKS) {
    const k = ((r.x - x) * dx + (r.z - z) * dz) / (L * L);
    if (k <= 0.002 || k >= 1 || Math.abs((r.x - x) * dz - (r.z - z) * dx) / L > r.r * 0.85) continue;
    if (y0 + (y1 - y0) * k < height(r.x, r.z) + r.h) return false;
  }
  const n = Math.min(26, Math.ceil(L / 7));
  for (let i = 1; i < n; i++) { const k = i / n; if (height(x + dx * k, z + dz * k) > y0 + (y1 - y0) * k + 0.05) return false; }
  return true;
}
/** How high the hunter's eye is: over a rock with the rifle laid on it, down behind it, bent low, upright */
export function eyeOf(g, me, H = HUNT) {
  const r = me.aim || g.walker.low ? rockAt(me.x, me.z) : null;
  if (r && me.aim) return Math.max(H.eyes.low, g.height(r.x, r.z) + r.h + 0.22 - g.height(me.x, me.z));
  return r ? H.eyes.rest : g.walker.low ? H.eyes.low : H.eyes.up;
}
/** Its flank to the one who looks: 1 broadside, 0 from straight ahead or behind */
export const broadside = (a, x, z) => Math.abs(Math.sin(a.heading - Math.atan2(x - a.x, z - a.z)));

// --- Judging ------------------------------------------------------------------------------------------------------------
export function openCard(g, a) { if (g.card || g.over || !a || a.judged || a.state !== 'rest') return false; g.card = { a, sel: 1, t: 0, answer: null }; ev(g, 'card'); return true; }
export const moveCard = (g, by) => { if (g.card && !g.card.answer) { g.card.sel = (g.card.sel + by + 4) % 4; ev(g, 'move'); } };
export const shutCard = (g) => { if (g.card) { g.card = null; ev(g, 'cardShut'); } };
export function judge(g, i = g.card?.sel, H = HUNT) {
  const c = g.card;
  if (!c || c.answer) return;
  const is = classOf(c.a), right = CLASS_IDS[i] === is;
  c.sel = i; c.t = 0; c.answer = { right, is, age: c.a.age, knots: knotsOf(c.a) }; c.a.judged = is; c.a.told = right;
  if (right) { g.right++; const first = is === g.permit && !g.herd.some((o) => o !== c.a && o.judged === g.permit), got = earn(g, H.points.judge + (first ? H.points.first : 0)); raise(g.streak, 0.5); ev(g, 'judged', { got, is, mine: is === g.permit }); } else { g.wrong++; ev(g, 'misjudged', { is, age: c.a.age, knots: knotsOf(c.a), lost: lose(g.streak) }); }
}

// --- The herd -------------------------------------------------------------------------------------------------------------
function flee(g, from, H = HUNT) {
  if (g.over && g.over !== 'shot') return;
  if (g.card) shutCard(g);
  g.flights++; g.alarm = 0;
  if (!g.over) { cost(g, H.points.flee); lose(g.streak); }
  const gone = g.flights > H.flights;
  if (!gone) { g.station = g.flights % STATIONS.length; settleAt(g.herd.filter((a) => a.state !== 'down'), g.station, g.rnd); }
  for (const a of g.herd) { if (a.state === 'down') continue; a.state = 'flee'; a.t = 0.15 + 0.6 * g.rnd(); a.up = true; a.lie = false; a.alert = 0; if (gone) { a.hx = a.x + 40 + 60 * g.rnd(); a.hz = a.z - 130; } }
  ev(g, gone ? 'overRidge' : 'fled', { from, cost: H.points.flee });
  if (gone && !g.over) { g.over = 'gone'; g.overT = 0; }
}
function stepHerd(g, me, dt) {
  for (const a of g.herd) {
    if (a.state === 'down') continue;
    a.t -= dt;
    if (a.state === 'flee') {
      a.walk = 0; if (a.t > 0) { a.run = 0; continue; }
      const dx = a.hx - a.x, dz = a.hz - a.z, d = Math.hypot(dx, dz), v = Math.min(8.5, 1.5 + d * 0.8);
      a.run = v; a.heading += wrap(Math.atan2(dx, dz) + 0.35 * Math.sin(a.i * 2 + d * 0.12) - a.heading) * Math.min(1, dt * 5);
      a.x += Math.sin(a.heading) * v * dt; a.z += Math.cos(a.heading) * v * dt;
      if (d < 2.5) { a.state = 'rest'; a.run = 0; a.t = 2 + 3 * g.rnd(); a.up = true; }
      continue;
    }
    if (g.card?.a === a && !g.card.answer) { // (the one in the glass: its head up, it comes round and shows its horns from the side)
      a.up = true; a.lie = false; a.walk = 0; a.tx = null; a.look = 0; a.t = Math.max(a.t, 1.5); a.turn = 0;
      const to = Math.atan2(me.x - a.x, me.z - a.z), side = Math.sin(a.heading - to) < 0 ? -1 : 1, off = wrap(to + side * 1.45 - a.heading);
      a.heading += clamp(off, -0.8 * dt, 0.8 * dt); continue;
    }
    if (a.t <= 0) { // feeding, looking up, a few steps, lying down for a while
      const r = g.rnd();
      a.lie = r > 0.9 && a.alert < 0.2; a.up = a.lie || (!a.up && r < 0.62); a.t = a.lie ? 9 + 6 * r : a.up ? 2.4 + 3.4 * g.rnd() : 3 + 4 * g.rnd(); a.look = a.up ? (g.rnd() - 0.5) * 1.6 : 0;
      a.turn = (g.rnd() - 0.5) * 1.9; if (!a.up && g.rnd() < 0.55) { const w = g.rnd() * 6.28, q = 1.5 + 3 * g.rnd(); a.tx = a.hx + Math.cos(w) * q; a.tz = a.hz + Math.sin(w) * q; } else a.tx = null;
    }
    if (a.tx !== null && !a.up) {
      const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz); a.walk = d > 0.25 ? 0.42 : 0;
      if (d > 0.25) { a.heading += wrap(Math.atan2(dx, dz) - a.heading) * Math.min(1, dt * 1.6); a.x += Math.sin(a.heading) * 0.42 * dt; a.z += Math.cos(a.heading) * 0.42 * dt; } else a.tx = null;
    } else { a.walk = 0; if (a.turn) { const q = clamp(a.turn, -0.5 * dt, 0.5 * dt); a.heading += q; a.turn -= q; } }
  }
}
/** What the herd notices of the hunter: every animal in turn, the most uneasy counts */
function sense(g, me, dt, H = HUNT) {
  const w = g.walker, wind = windOf(g.t), eye = eyeOf(g, me), v = Math.abs(w.speed) / H.walk;
  g.senseAt = (g.senseAt + 1) % 4;
  let top = 0, why = null, sees = false, smells = false;
  for (const a of g.herd) {
    if (a.state !== 'rest') continue;
    const dx = a.x - me.x, dz = a.z - me.z, d = Math.hypot(dx, dz);
    if (a.i % 4 === g.senseAt || a.sight === undefined) a.sight = d < H.sight.far && inSight(me.x, me.z, eye, a, g.height);
    let gain = 0, because = null;
    if (a.sight) {
      const near = 1 - d / H.sight.far, s = (H.sight.still * near ** 2 + H.sight.rate * near ** 1.4 * v) * (w.low ? H.sight.low : 1) * (a.up ? H.sight.headUp : 1) + (d < 22 ? 0.5 : 0);
      gain += s; if (s > 0.02) because = 'seen'; sees = true;
    }
    if (d < H.hear.far) { const s = H.hear.rate * w.noise * (1 - d / H.hear.far); gain += s; if (s > gain * 0.55) because = 'heard'; }
    if (wind.speed > 0.6 && d < H.scent.far && Math.abs(wrap(Math.atan2(dx, dz) - wind.dir)) < H.scent.cone) { const s = H.scent.rate * (1.1 - d / H.scent.far); gain += s; smells = true; if (s > gain * 0.5) because = 'smelt'; }
    const was = a.alert;
    a.alert = clamp(a.alert + (gain > 0.012 ? gain : -H.settle) * dt, 0, 1);
    if (was < H.warn && a.alert >= H.warn) { ev(g, 'whistle', { a, why: because }); for (const o of g.herd) if (o !== a && o.state === 'rest') { o.up = true; o.lie = false; o.t = Math.max(o.t, 2.2); o.alert = Math.min(0.85, o.alert + 0.12); } }
    if (a.alert > top) { top = a.alert; why = because || a.why; } if (because) a.why = because;
    if (a.alert >= 1) { flee(g, because || a.why || 'seen'); return; }
  }
  g.alarm = top; g.why = top > 0.1 ? why : null; g.seen = sees; g.smelt = smells;
}

/** One step of the hunt. `me`: { x, z, aim (behind the rifle or the scope) } */
export function stepHunt(g, me, dt, H = HUNT) {
  if (g.done) return;
  g.t += dt;
  if (g.card) { g.card.t += dt; if (g.card.answer && g.card.t > 1.7) shutCard(g); }
  stepHerd(g, me, dt);
  if (!g.over) sense(g, me, dt, H);
  if (g.over) { g.overT += dt; if (g.overT > (g.over === 'shot' ? 3.4 : 4.5)) finish(g, H); } else if (g.t > H.limitS) { g.over = 'late'; g.overT = 2; ev(g, 'late'); }
}
function finish(g, H) {
  g.done = true;
  if (g.over === 'shot') { g.timePoints = Math.round(H.points.time * share(g.t, H.fastS, H.slowS)); if (!g.flights || g.flights === 1 && g.shotFled) g.unseen = H.points.unseen; g.points += g.timePoints + (g.unseen || 0); }
  ev(g, 'end');
}

// --- The shot -----------------------------------------------------------------------------------------------------------------
/** The animal's parts for a line from `eye` along `dir` (unit): the vitals behind the shoulder, the body. { a, part, off (m from the middle of the vitals), far } or null */
export function onLine(g, eye, dir, skip = null) {
  let best = null;
  for (const a of g.herd) {
    if (a.state === 'down' || a === skip) continue;
    const s = a.sex === 'f' ? 0.82 : a.age < 3 ? 0.84 : a.age < 4 ? 0.9 : a.age < 6 ? 0.96 : 1.03, y = g.height(a.x, a.z) + (a.lie ? -0.43 * s : 0), sx = Math.sin(a.heading), cx = Math.cos(a.heading);
    const near = (f, up) => { const x = a.x + sx * f * s - eye.x, yy = y + up * s - eye.y, z = a.z + cx * f * s - eye.z, k = x * dir.x + yy * dir.y + z * dir.z; return k <= 0 ? null : { k, d: Math.hypot(x - dir.x * k, yy - dir.y * k, z - dir.z * k) }; };
    const vit = near(0.2, 0.66), parts = [[0.2, 0.68, 0.25], [-0.08, 0.68, 0.22], [-0.34, 0.7, 0.21]].map(([f, up, r]) => { const n = near(f, up); return n && n.d < r * s ? n : null; }).filter(Boolean);
    if (!parts.length || !vit || (best && best.far < vit.k)) continue;
    best = { a, part: vit.d < HUNT.vitals * s ? 'vitals' : 'body', off: vit.d, far: vit.k };
  }
  return best;
}
/** The trigger. The line of the shot, `rest`: the rifle lies on a rock */
export function fire(g, me, eye, dir, H = HUNT) {
  if (g.over || g.rounds <= 0 || g.card) return null;
  g.rounds--;
  let hit = onLine(g, eye, dir);
  if (hit && !inSight(me.x, me.z, eye.y - g.height(me.x, me.z), hit.a, g.height, 0.7)) hit = null;
  if (!hit) {
    g.shots.push({ kind: 'miss' }); ev(g, 'shot', { result: 'miss' }); g.shotFled = false;
    if (g.rounds <= 0) { g.over = 'empty'; g.overT = 0; }
    flee(g, 'shot'); return 'miss';
  }
  const a = hit.a, side = broadside(a, me.x, me.z), is = classOf(a), behind = onLine(g, eye, dir, a), risky = !!behind && behind.far - hit.far < 45;
  a.state = 'down'; a.downT = 0; g.over = 'shot'; g.overT = 0;
  const near = 1 - 0.75 * clamp((hit.far - H.near) / (H.far - H.near), 0, 1), centre = 1 - clamp(hit.off / (H.vitals * 1.1), 0, 1);
  const shot = { is, age: a.age, far: hit.far, side, risky, kind: is !== g.permit ? 'wrong' : hit.part === 'vitals' && side > 0.62 && hit.far < H.far * 1.25 ? 'clean' : 'poor', q: 0, got: 0 };
  if (shot.kind === 'wrong') { cost(g, H.points.wrong); lose(g.streak); } else if (shot.kind === 'clean') { shot.q = clamp(0.45 * (0.35 + 0.65 * centre) + 0.3 * near + 0.25 * clamp((side - 0.62) / 0.3, 0, 1), 0, 1); shot.got = Math.round(H.points.shot * shot.q); } else shot.got = Math.round(H.points.body * near);
  if (risky) { cost(g, H.points.behind); shot.got = Math.round(shot.got * 0.7); }
  g.points += shot.got; g.shots.push(shot); ev(g, 'shot', { result: shot.kind, shot });
  g.flightsBefore = g.flights; g.shotFled = true; flee(g, 'shot');
  return shot.kind;
}
export const huntScore = (g) => Math.max(0, Math.round(g.points));

const WHY = { seen: ['They see you', 'Sie sehen dich'], heard: ['They hear you', 'Sie hören dich'], smelt: ['The wind carries your scent to them', 'Der Wind trägt ihnen deinen Geruch zu'], shot: ['The shot', 'Der Schuss'] };
export const whyText = (id) => msg(...(WHY[id] || WHY.seen));
const found = (g) => g.herd.some((a) => a.judged === g.permit && a.state === 'rest');

export const IBEX_MISSION = {
  id: 'ibex-hunt',
  rules: 2,
  board: 'ibex-hunt-2',
  title: 'Ibex hunt on the Schiawang',
  intro: 'An October noon on the Schiawang above the Schatzalp, and the sun has only just reached the flank. You were drawn for the ibex hunt, and your permit is good for one buck of one class of age. C raises the spotting scope: the knots on the horns, halved and one added, are a buck\'s years (Space judges); a nanny has thin horns without knots. Then stalk: Q goes low and quiet, rocks and hollows hide you. Still the cold air flows down to you, but once the slope is warm the wind turns and carries your scent up to them. F raises the rifle: only the right buck, broadside, none behind it, under 150 m. On a rock the rifle lies still, Shift holds your breath.',
  mode: 'person',
  season: 'summer',
  time: 'midday', // (the flank looks west: the sun is on it from noon)
  features: ['ibexHunt'],
  scoreMode: true,
  medals: { gold: 1500, silver: 1000, bronze: 500 },
  colour: '#8b5a2b',
  icon: 'ibex',
  finish: 'The game warden counts the rings on the horns, signs your permit and shakes your hand.',
  start: { ...HUNT.start },
  props: [],
  createState() { return { game: createHunt() }; },
  score: (state) => huntScore(state.game),
  summary(state) {
    const g = state.game, s = g.shots.at(-1), lines = [msg('{a} judged rightly · {b} wrongly · {f} times disturbed', '{a} richtig angesprochen · {b} falsch · {f}-mal gestört', { a: g.right, b: g.wrong, f: Math.max(0, g.flights - (g.shotFled ? 1 : 0)) })];
    if (g.over === 'shot' && s.kind === 'wrong') lines.push(msg('The wrong animal: {what|t}. You report it to the warden yourself', 'Das falsche Tier: {what|t}. Du meldest es selbst dem Wildhüter', { what: className(s.is) }));
    else if (g.over === 'shot') lines.push(msg('Buck of {age} years at {d} m · shot {q} · time +{t}', 'Bock von {age} Jahren auf {d} m · Schuss {q} · Zeit +{t}', { age: s.age, d: Math.round(s.far), q: `+${s.got}`, t: g.timePoints }));
    else lines.push('No buck today: that is hunting, too');
    return lines;
  },
  objectives: [
    {
      id: 'judge', title: 'Find the buck your permit is for',
      check(ctx, state) {
        const g = state.game;
        return { done: found(g) || !!g.over, progress: null, text: msg('Permit: {what|t} · {n} judged', 'Patent: {what|t} · {n} angesprochen', { what: className(g.permit), n: g.right + g.wrong }), target: null, hint: g.alarm > 0.35 ? whyText(g.why) : msg('C: the spotting scope. Knots ÷ 2 + 1 = years', 'C: das Spektiv. Knoten ÷ 2 + 1 = Jahre') };
      }
    },
    {
      id: 'stalk', title: 'Stalk up to it and take it',
      check(ctx, state) {
        const g = state.game, list = g.herd.filter((a) => a.judged === g.permit && a.state !== 'down'), d = Math.min(...list.map((a) => Math.hypot(a.x - ctx.x, a.z - ctx.z)));
        return { done: g.done, progress: null, text: Number.isFinite(d) ? msg('{d} to your buck · {n} rounds', '{d} bis zu deinem Bock · {n} Patronen', { d: fmtDist(d), n: g.rounds }) : msg('Permit: {what|t}', 'Patent: {what|t}', { what: className(g.permit) }), target: null, hint: g.over ? null : g.alarm > 0.35 ? whyText(g.why) : d > HUNT.far ? 'Closer: under 150 m' : 'F: the rifle. Broadside, none behind it' };
      }
    }
  ]
};
export const IBEX_MISSIONS = [IBEX_MISSION];
