import { msg } from './messages.js';
import { MASK_BLOCKED, MASK_MARGIN, MASK_TARGET, createGrid, forCellsInBox, gridFraction, makeFrame, touch } from './missions-data-work.js';
import { createStreak, lose, multiplier, raise, stepStreak } from './missions-data-snowwork.js';

// js/missions-data-mowing.js
// Mowing the Kurpark before the Sunday concert: the rules, three.js-free (js/missions-mowing.js is the runtime,
// tests/missions-townwork.test.mjs plays them with bots).
//
// A front mower with its deck ahead of the driver, a lawn of 28 x 17 m. What counts is the lane: straight, and a hand's
// breadth over the last one. Good lanes raise the multiplier; a strip left standing between two does not. Space lifts the
// deck: raised, the machine is quick and turns on the spot nearly, so one lifts at the end of a lane and sets down at the
// start of the next. The grass goes into the box; it is emptied at the trailer at the lawn's west end (at the end of every
// second lane, then), and the fuller it is the more that brings, but once it is full the grass stays lying. Three hollows are
// tall and wet from the night: too fast and the blades tear. The sun dries them; from the Schatzalp comes the rain. A hedgehog
// has slept in the tall grass, two people lie on it. At the end the lawn is looked at from above.
//
// MOW has every number. The map: u to the east (28 m), v to the south (17 m); an angle `a` is atan2(facing v, facing u).

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
const pct = (f) => `${Math.floor(f * 100)} %`;
const QUARTER = Math.PI / 2;

export const MOW = {
  x0: -76, z0: -479, size: { u: 28, v: 17 }, cell: 0.25, corner: 2.4, frame: null,
  deck: { half: 0.9, ahead: 1.35, halfL: 0.4 }, // m: its half width, its middle ahead of the machine's, its half length
  body: { half: 0.62, back: 1.15, front: 0.7 }, // the wheels' footprint
  down: { speed: 4.0, wheelbase: 1.0, cornering: 5 }, up: { speed: 5.2, wheelbase: 0.6, cornering: 8 }, // m/s with the deck down, raised; how tight it turns
  beds: [{ u: 8.4, v: 5.6, r: 1.4 }, { u: 25.6, v: 15.3, r: 1.5 }], bedCost: 60, bedCool: 3,
  // the wet hollows: how much taller the grass is there, how much more it asks of the blades while it is wet
  hollows: [{ u: 13.4, v: 2.9, ru: 3.0, rv: 1.7 }, { u: 24.2, v: 5.8, ru: 2.1, rv: 2.5 }, { u: 5.0, v: 13.2, ru: 2.8, rv: 1.9 }],
  tall: 0.7, wetLoad: 1.35, dryFrom: 50, dryTo: 160,
  loadAt: 4.8, over: 1.1, // m/s at which ordinary grass asks all of the blades; from here on they tear
  torn: 0.45, // the height torn grass is left at
  rain: { from: 180, full: 220 }, rainLoad: 0.75, // s; what the rain adds to the load
  box: { room: 200, tipS: 2.4, good: 0.7, points: 90 }, // m² of ordinary grass in it; a tip at `good` or more scores by its fill
  trailer: { u: -6.6, v: 8.5, half: { u: 0.85, v: 1.75 }, reach: 2.9 },
  lane: { step: 10, settle: 4, least: 8, perfect: 0.88, good: 0.7, points: [15, 35, 60] }, // m of clean lane for one more on the multiplier; m that count as a lane; its points
  perM2: 1, streakS: 11,
  cleanStart: 0.9, startPoints: 10, // m from the edge at which the deck is set down
  eye: { turn: 0.3, reach: 0.65, over: 0.12, rate: 0.7 }, // (gardenersEye: rad from the lane, m it looks for the edge, m of overlap, rad/s)
  hog: { at: 0.42, from: { u: 14.4, v: 10.2 }, to: { u: 12.2, v: 20.4 }, speed: 0.55, shy: 2.6, hit: 0.55, points: 150, stopS: 3 },
  // the two on the blanket: they move once there is short grass elsewhere
  picnic: { u: 17.4, v: 5.4, r: 1.35, moveAt: 0.38, near: 2.2, walkS: 7, points: 80 },
  goal: 0.95, limitS: 600,
  timePoints: 600, fastS: 180, slowS: 360, stripePoints: 800
};
MOW.frame = makeFrame(MOW.x0, MOW.z0, 1, 0, 0);

const cellAt = (g, u, v) => (u < 0 || v < 0 || u >= g.cols * g.cell || v >= g.rows * g.cell ? -1 : Math.floor(v / g.cell) * g.cols + Math.floor(u / g.cell));
/** How far (u, v) is outside of the lawn with its round corners (m, negative inside) */
export function lawnEdge(u, v, M = MOW) {
  const r = M.corner, x = Math.abs(u - M.size.u / 2) - M.size.u / 2 + r, y = Math.abs(v - M.size.v / 2) - M.size.v / 2 + r;
  return Math.hypot(Math.max(x, 0), Math.max(y, 0)) + Math.min(Math.max(x, y), 0) - r;
}
/** 0..1: how deep in one of the wet hollows */
export const hollowAt = (u, v, M = MOW) => M.hollows.reduce((m, h) => Math.max(m, clamp(1.6 * (1 - Math.hypot((u - h.u) / h.ru, (v - h.v) / h.rv)), 0, 1)), 0);
export const dryness = (t, M = MOW) => clamp((t - M.dryFrom) / (M.dryTo - M.dryFrom), 0, 1);
export const rainOf = (t, M = MOW) => clamp((t - M.rain.from) / (M.rain.full - M.rain.from), 0, 1);

export function createLawn(M = MOW) {
  const g = createGrid(Math.round(M.size.u / M.cell), Math.round(M.size.v / M.cell), M.cell), n = g.cols * g.rows;
  g.clump = new Uint8Array(n); // 1: cut grass lies on it
  g.wet = new Float32Array(n);
  for (let j = 0; j < g.rows; j++) for (let i = 0; i < g.cols; i++) {
    const k = j * g.cols + i, u = (i + 0.5) * g.cell, v = (j + 0.5) * g.cell;
    const bed = Math.min(...M.beds.map((b) => Math.hypot(u - b.u, v - b.v) - b.r));
    g.wet[k] = hollowAt(u, v, M);
    g.h[k] = 1 + M.tall * g.wet[k];
    g.mask[k] = bed <= 0 ? MASK_BLOCKED : bed <= 0.45 || lawnEdge(u, v, M) > -0.12 ? MASK_MARGIN : MASK_TARGET;
    if (lawnEdge(u, v, M) > 0) g.h[k] = 0;
  }
  return g;
}
export const lawnShort = (g) => gridFraction(g, (h) => h <= 0.01);

export function createMowGame() {
  return {
    grid: createLawn(), t: 0, points: 0, short: 0, shortT: 0, streak: createStreak(5, MOW.streakS),
    down: false, load: 0, fill: 0, box: 0, full: false, tip: 0, tips: 0, lane: null, lanes: 0, perfect: 0, quality: 1, torn: 0, tornCool: 0, bedCool: 0, beds: 0, stop: 0,
    hog: { state: 'asleep', u: MOW.hog.from.u, v: MOW.hog.from.v, near: false }, picnic: { state: 'there', u: MOW.picnic.u, v: MOW.picnic.v, t: 0, to: null },
    atTrailer: false, home: false, done: 0, stripes: 0, events: []
  };
}

/** The deck up or down (the key): set down close to the lawn's edge it is a clean start */
export function toggleDeck(g, p, M = MOW) {
  g.down = !g.down;
  const u = p.u + Math.cos(p.a) * M.deck.ahead, v = p.v + Math.sin(p.a) * M.deck.ahead, e = lawnEdge(u, v, M);
  if (g.down && Math.abs(e) <= M.cleanStart && Math.abs(offAxis(p.a)) < 0.2) { const got = M.startPoints * multiplier(g.streak); g.points += got; g.events.push({ kind: 'start', got }); } else g.events.push({ kind: g.down ? 'down' : 'up' });
}
/** The turn from the nearest of the lawn's two directions (rad) */
export const offAxis = (a) => wrap(a - Math.round(a / QUARTER) * QUARTER);

/**
 * How the deck lies to what is cut already, where it cuts next: { fresh (0..1 of its width uncut), side: 'edge' (a neighbour or the
 * lawn's rim right beside it), 'gap' (a strip left between), 'open' (nothing cut beside it) }
 */
export function deckView(g, p, M = MOW, ahead = 0.55) {
  const c = Math.cos(p.a), s = Math.sin(p.a), D = M.deck, u0 = p.u + c * (D.ahead + ahead), v0 = p.v + s * (D.ahead + ahead), n = 13;
  const tall = (w) => { const k = cellAt(g.grid, u0 - s * w, v0 + c * w); return k >= 0 && g.grid.mask[k] !== MASK_BLOCKED && g.grid.h[k] > 0.01; };
  let fresh = 0;
  for (let i = 0; i < n; i++) if (tall(-D.half + 0.06 + ((2 * D.half - 0.12) * i) / (n - 1))) fresh++;
  fresh /= n;
  if (fresh < 0.96) return { fresh, side: 'edge' };
  const L = [1, -1].map((d) => (!tall(d * (D.half + 0.16)) ? 'edge' : !tall(d * (D.half + 0.42)) || !tall(d * (D.half + 0.75)) ? 'gap' : 'open'));
  return { fresh, side: L.includes('gap') ? 'gap' : L.includes('edge') ? 'edge' : 'open' };
}
/**
 * The gardener's eye: with the deck down and the wheel let go the machine settles into the lawn's direction, a hand's breadth over the
 * last lane if that is near. How much it turns in `dt` s (rad); 0 where the player has to steer himself
 */
export function gardenersEye(g, p, speed, dt, M = MOW) {
  const off = offAxis(p.a);
  if (!g.down || speed < 0.8 || Math.abs(off) > M.eye.turn) return 0;
  const axis = p.a - off, c = Math.cos(axis), s = Math.sin(axis), half = M.deck.half, G = g.grid;
  const tall = (d, w) => { const q = cellAt(G, p.u + c * d - s * w, p.v + s * d + c * w); return q >= 0 && G.mask[q] !== MASK_BLOCKED && G.h[q] > 0.01; };
  // (where the grass ends beside the deck, on either side, a stretch ahead)
  let shift = null;
  for (const side of [1, -1]) {
    let sum = 0, n = 0;
    for (const d of [2.2, 3, 3.8]) { if (!tall(d, side * (half - M.eye.reach))) continue; for (let w = half - M.eye.reach; w <= half + M.eye.reach; w += 0.125) if (!tall(d, side * w)) { sum += w; n++; break; } }
    if (n >= 2) { const e = side * (sum / n - (half - M.eye.over)); if (shift === null || Math.abs(e) < Math.abs(shift)) shift = e; }
  }
  const want = axis + clamp((shift ?? 0) * 0.55, -0.2, 0.2);
  return clamp(wrap(want - p.a) * 4 * dt, -M.eye.rate * dt, M.eye.rate * dt);
}
/** What a lane is worth right here, 0..1: the overlap and how straight it runs */
export function laneQuality(view, off) {
  const f = view.fresh, over = f >= 0.96 ? (view.side === 'gap' ? 0.25 : view.side === 'open' ? 0.85 : 1) : f >= 0.7 ? 1 : f >= 0.5 ? 0.75 : f > 0.2 ? 0.5 : 0.35, a = Math.abs(off);
  return over * (a < 0.075 ? 1 : a < 0.16 ? 0.75 : a < 0.3 ? 0.4 : 0.15);
}

function endLane(g, ev, M) {
  const L = g.lane;
  g.lane = null;
  if (!L || L.m < M.lane.least) return;
  const q = L.q / (L.n || 1), grade = q >= M.lane.perfect ? 2 : q >= M.lane.good ? 1 : 0, got = M.lane.points[grade] * multiplier(g.streak);
  g.lanes++; if (grade === 2) g.perfect++;
  g.points += got; g.streak.left = g.streak.holdS;
  ev('lane', { grade, q, got });
}

/**
 * One step: the mower at p = { u, v, a }, `speed` m/s (its own, backwards negative). What happened is in g.events. Returns { hold }: true
 * while the machine must not move (it tips, the blades' safety stop)
 */
export function stepMow(g, p, speed, dt, M = MOW) {
  const ev = (kind, o = {}) => g.events.push({ kind, ...o }), G = g.grid, k = g.streak, c = Math.cos(p.a), s = Math.sin(p.a), D = M.deck, du = p.u + c * D.ahead, dv = p.v + s * D.ahead;
  if (g.done) return { hold: false };
  g.t += dt;
  g.tornCool = Math.max(0, g.tornCool - dt); g.bedCool = Math.max(0, g.bedCool - dt); g.stop = Math.max(0, g.stop - dt);
  const rain = rainOf(g.t, M), dry = dryness(g.t, M);
  if (rain > 0 && !g.rains) { g.rains = true; ev('rain'); }
  // --- the trailer: alongside or with the back to it, standing
  const T = M.trailer, out = Math.hypot(Math.max(0, Math.abs(p.u - T.u) - T.half.u), Math.max(0, Math.abs(p.v - T.v) - T.half.v)), ahead = ((T.u - p.u) * c + (T.v - p.v) * s) / (Math.hypot(T.u - p.u, T.v - p.v) || 1);
  g.atTrailer = out < T.reach; g.facing = ahead > 0.8;
  const tips = g.atTrailer && !g.facing && Math.abs(speed) < 0.5 && g.box > 4;
  if (tips || g.tip > 0) {
    if (g.tip === 0) { g.down = false; endLane(g, ev, M); ev('tipping'); }
    g.tip += dt; k.left = Math.max(k.left, k.holdS * 0.8);
    if (g.tip >= M.box.tipS) {
      const f = Math.min(1, g.box / M.box.room), got = f >= M.box.good ? Math.round(M.box.points * f) * multiplier(k) : 0;
      g.tip = 0; g.tips++; g.box = 0; g.full = false; g.points += got; k.left = k.holdS;
      ev('tipped', { fill: f, got });
    }
  } else stepStreak(k, dt);
  // --- the blades
  const cutting = g.down && g.stop <= 0 && speed > 0.25;
  let cut = 0, fresh = 0, deep = 0, n = 0;
  if (cutting) {
    forCellsInBox(G, du + c * 0.45, dv + s * 0.45, c, s, 0.25, D.half, (q) => { if (G.mask[q] === MASK_BLOCKED) return; n++; if (G.h[q] > 0.01) { fresh++; deep += G.h[q] * (1 + (M.wetLoad - 1 + (1 - dry) * 0.75) * G.wet[q] * (1 - dry * 0.7) + rain * M.rainLoad); } });
    const load = n ? (deep / n) * (speed / M.loadAt) : 0;
    g.load += (load - g.load) * Math.min(1, dt / 0.18); g.fill = n ? fresh / n : 0;
    const tears = g.load > M.over, stripe = Math.abs(c) >= Math.abs(s) ? (c >= 0 ? 1 : 2) : s >= 0 ? 3 : 4;
    forCellsInBox(G, du, dv, c, s, D.halfL + speed * dt * 0.5, D.half, (q, i, j) => {
      if (G.mask[q] === MASK_BLOCKED) return;
      if (G.h[q] > 0.01) {
        const left = tears && (i * 7 + j * 13) % 5 < 3 ? Math.min(G.h[q], M.torn) : 0, vol = (G.h[q] - left) * G.cell * G.cell;
        if (vol > 0) { cut += vol; G.h[q] = left; g.box += vol; G.clump[q] = g.full && left === 0 ? 1 : 0; G.dir[q] = stripe; touch(G, i, j); }
      } else if (G.dir[q] !== stripe || (G.clump[q] && !g.full)) { G.dir[q] = stripe; if (!g.full) G.clump[q] = 0; touch(G, i, j); }
    });
    if (tears && g.tornCool <= 0 && cut > 0) { g.torn++; g.tornCool = 4; ev('torn', { lost: lose(k), wet: hollowAt(du, dv, M) > 0.15 ? 1 : 0 }); }
  } else { g.load += (0 - g.load) * Math.min(1, dt / 0.25); g.fill = 0; }
  if (g.box >= M.box.room && !g.full) { g.full = true; ev('full', { lost: lose(k) }); }
  // --- the lane
  const view = g.view = deckView(g, p, M), off = offAxis(p.a);
  if (cutting && g.fill > 0.12 && speed > 0.6) {
    const round = M.beds.some((b) => Math.hypot(du - b.u, dv - b.v) < b.r + 2.4) && g.fill > 0.2; // (round a flower bed a lane has to bend)
    const q = Math.max(round ? 0.8 : 0, laneQuality(view.fresh > 0 ? view : { fresh: g.fill, side: 'edge' }, off)), d = speed * dt;
    g.quality = q;
    // (a lane is one way: turned round with the deck down, a new one)
    if (g.lane && Math.abs(wrap(p.a - g.lane.a)) > 0.8) endLane(g, ev, M);
    const L = g.lane ||= { m: 0, q: 0, n: 0, a: Math.round(p.a / QUARTER) * QUARTER, idle: 0 };
    L.m += d; if (L.m > M.lane.settle) { L.q += q * d; L.n += d; } L.idle = 0; // (how one came into it does not count)
    if (!g.full) {
      const was = multiplier(k);
      if (q >= 0.8) { raise(k, d / M.lane.step); if (multiplier(k) > was) ev('mult', { mult: multiplier(k) }); } else if (q >= 0.5) k.left = k.holdS; else if (q < 0.3) { k.level = Math.max(0, k.level - d / 7); if (multiplier(k) < was) ev('crooked', { gap: view.side === 'gap' && view.fresh > 0.9 }); }
      g.points += cut * M.perM2 * multiplier(k) * (q >= 0.5 ? 1 : 0.5);
    }
  } else if (g.lane && (!g.down || (g.lane.idle += dt) > 0.7)) endLane(g, ev, M);
  // --- the flower beds: once, until one is well off them again
  let bed = false;
  for (const b of M.beds) for (const [x, y] of [[M.body.front, M.body.half], [M.body.front, -M.body.half], [-M.body.back, M.body.half], [-M.body.back, -M.body.half], [g.down ? D.ahead + 0.3 : 0, g.down ? D.half - 0.12 : 0], [g.down ? D.ahead + 0.3 : 0, g.down ? 0.12 - D.half : 0]]) if (Math.hypot(p.u + c * x - s * y - b.u, p.v + s * x + c * y - b.v) < b.r - 0.1) bed = true;
  if (bed) { if (g.bedCool <= 0) { g.beds++; g.points = Math.max(0, g.points - M.bedCost); ev('bed', { cost: M.bedCost, lost: lose(k) }); } g.bedCool = M.bedCool; }
  g.onBed = bed;
  if (bed) forCellsInBox(G, p.u + c * -0.2, p.v + s * -0.2, c, s, 0.9, M.body.half, (q, i, j) => { if (G.mask[q] === MASK_BLOCKED && G.h[q] > 0) { G.h[q] = 0; touch(G, i, j); } });
  stepHog(g, p, du, dv, cutting, dt, ev, M);
  stepPicnic(g, du, dv, cutting, dt, ev, M);
  if ((g.shortT -= dt) <= 0) { g.shortT = 0.2; g.short = lawnShort(G); }
  if (g.short >= M.goal && !g.mown) { g.mown = true; endLane(g, ev, M); ev('mown'); }
  return { hold: g.tip > 0 || g.stop > 0 };
}

function stepHog(g, p, du, dv, cutting, dt, ev, M) {
  const h = g.hog, H = M.hog;
  if (h.state === 'asleep') {
    // (it wakes when half of the lawn is short, or when the blades come near)
    if (g.short < H.at && !(cutting && Math.hypot(du - h.u, dv - h.v) < 4.5)) return;
    h.state = 'out'; ev('hog');
  }
  if (h.state !== 'out') return;
  const near = Math.hypot(du - h.u, dv - h.v), T = H.to, d = Math.hypot(T.u - h.u, T.v - h.v);
  h.near = near < H.shy && cutting; // (it rolls up and waits while the blades are close)
  if (cutting && near < H.hit + M.deck.half) { h.state = 'scared'; g.stop = H.stopS; g.down = false; endLane(g, ev, M); ev('hogStop', { lost: lose(g.streak) }); return; }
  if (!h.near) { const m = Math.min(d, H.speed * dt); h.u += ((T.u - h.u) / (d || 1)) * m; h.v += ((T.v - h.v) / (d || 1)) * m; }
  h.yaw = Math.atan2(T.v - h.v, T.u - h.u);
  if (d < 0.1) { h.state = 'safe'; g.points += H.points; ev('hogSafe', { got: H.points }); }
}

/** Short grass, far from what still stands: where the blanket goes next */
export function shortSpot(g, M = MOW) {
  const G = g.grid;
  let best = null, most = -1;
  for (let v = 3; v <= M.size.v - 3; v += 1) for (let u = 3; u <= M.size.u - 3; u += 1) {
    if (M.beds.some((b) => Math.hypot(u - b.u, v - b.v) < b.r + 2) || Math.hypot(u - M.picnic.u, v - M.picnic.v) < 5) continue;
    let r = 0;
    ring: for (; r < 5; r += 0.5) for (let a = 0; a < 12; a++) { const q = cellAt(G, u + Math.cos(a * 0.524) * r, v + Math.sin(a * 0.524) * r); if (q >= 0 && G.mask[q] === MASK_TARGET && G.h[q] > 0.01) break ring; }
    const w = r - Math.hypot(u - M.picnic.u, v - M.picnic.v) * 0.05;
    if (w > most) { most = w; best = { u, v }; }
  }
  return most > 1.2 ? best : null;
}
function stepPicnic(g, du, dv, cutting, dt, ev, M) {
  const q = g.picnic, P = M.picnic;
  if (q.state === 'walk') { if ((q.t += dt) >= P.walkS) { q.state = 'moved'; q.u = q.to.u; q.v = q.to.v; } return; }
  const near = Math.hypot(du - q.u, dv - q.v), leave = () => { q.to = shortSpot(g, M) || { u: M.size.u + 3.4, v: 5 }; q.from = { u: q.u, v: q.v }; q.state = 'walk'; q.t = 0; };
  if (q.state === 'there' && g.short >= P.moveAt) { leave(); g.points += P.points; return ev('picnic', { got: P.points }); }
  if (cutting && near < P.near && q.state === 'there') { leave(); ev('picnicUp', { lost: lose(g.streak) }); }
  if (cutting && near < P.near * 0.8 && q.state === 'moved') { q.state = 'gone'; q.from = { u: q.u, v: q.v }; q.to = { u: M.size.u + 3.4, v: 5 }; q.state = 'walk'; q.t = 0; ev('picnicUp', { lost: lose(g.streak) }); }
}

/** How clean the stripes are, 0..1: every spot cut, free of loose grass, its stripe the same a little way along the lawn's main direction */
export function stripeScore(g) {
  const G = g.grid, n = [0, 0, 0, 0, 0];
  let all = 0;
  for (let q = 0; q < G.h.length; q++) if (G.mask[q] === MASK_TARGET) { all++; if (G.h[q] <= 0.01) n[G.dir[q]]++; }
  const along = n[1] + n[2] >= n[3] + n[4], [a, b] = along ? [1, 2] : [3, 4], step = Math.round(1.25 / G.cell) * (along ? 1 : G.cols);
  let ok = 0;
  for (let q = 0; q < G.h.length; q++) {
    if (G.mask[q] !== MASK_TARGET || G.h[q] > 0.01 || G.clump[q]) continue;
    const d = G.dir[q];
    if (d !== a && d !== b) continue;
    const l = G.mask[q - step] === MASK_TARGET ? G.dir[q - step] : d, r = G.mask[q + step] === MASK_TARGET ? G.dir[q + step] : d;
    ok += l === d && r === d ? 1 : l === d || r === d ? 0.5 : 0;
  }
  // (to and fro: both ways about as often, else there are no stripes)
  const less = Math.min(n[a], n[b]) / Math.max(1, Math.max(n[a], n[b]));
  return all ? (ok / all) * clamp(less / 0.55, 0.3, 1) : 0;
}
export const mowTimePoints = (t, M = MOW) => Math.round(M.timePoints * clamp((M.slowS - t) / (M.slowS - M.fastS), 0, 1));
export function finishMow(g, M = MOW) {
  g.done = g.t; g.stripes = stripeScore(g);
  g.stripePoints = Math.round(M.stripePoints * clamp((g.stripes - 0.35) / 0.55, 0, 1)); g.timeGot = mowTimePoints(g.t, M);
}
export const mowScore = (g) => Math.round(g.points + (g.done ? g.stripePoints + g.timeGot : 0));

const at = (u, v) => MOW.frame.toWorld(u, v);
const TRAILER = at(MOW.trailer.u + 2.6, MOW.trailer.v), MIDDLE = at(MOW.size.u / 2, MOW.size.v / 2);
const text = (g) => msg('Lawn mown {a} of {b}', 'Rasen gemäht: {a} von {b}', { a: pct(g.short), b: pct(MOW.goal) });
function hint(ctx, g) {
  if (ctx.mode !== 'car') return 'Back onto the mower';
  if (g.stop > 0) return 'Blades stopped: the hedgehog goes first';
  if (g.tip > 0) return 'The box is being emptied';
  if (g.atTrailer && g.box > 4 && g.facing) return 'The deck is in the way: come alongside the trailer';
  if (g.atTrailer && g.box > MOW.box.room * 0.5 && !g.down) return 'Stand still beside the trailer: the box empties itself';
  if (g.full) return 'The box is full: to the trailer at the west end';
  if (g.hog.state === 'out') return 'A hedgehog! Keep away until it has crossed';
  if (g.onBed) return 'Off the flower bed!';
  if (g.load > 1) return 'Tall wet grass: slower, or the blades tear it';
  if (!g.down && !g.lanes) return 'At the edge of the lawn: Space sets the deck down';
  if (g.view && g.down && g.view.side === 'gap' && g.view.fresh > 0.95) return 'Closer to the last lane: a strip is left standing';
  return null;
}
const late = (g) => (g.t > MOW.limitS ? { done: false, fail: 'The concert starts and the grass is still high.', text: '', progress: g.short, target: null, hint: null } : null);

export const MOWING_MISSION = {
  id: 'lawn-mowing',
  board: 'lawn-mowing-2', // (another game, a new list: supabase/migrations/20261224160000_town_work_2.sql)
  rules: 2,
  title: 'Mowing the Kurpark lawn',
  intro: 'On Sunday there is a concert in the Kurpark, and over the Schatzalp it is clouding up. Mow the lawn in straight lanes, each a hand\'s breadth over the last: that raises the multiplier. Space lifts the deck for the turn and sets it down again. Empty the box at the trailer, as full as you dare; slow down where the grass is tall and wet. Mind the flower beds, the two on their blanket and whoever else sleeps in the grass.',
  mode: 'car',
  season: 'summer',
  time: 'midday',
  weather: 'fair',
  features: ['workVehicle', 'mowing'],
  props: [],
  vehicle: 'mower',
  colour: '#4caf50',
  icon: 'mower',
  scoreMode: true,
  scoreUnit: 'pts',
  medals: { gold: 4200, silver: 2800, bronze: 1500 },
  finish: 'The lawn lies in stripes, the alphorns are tuning up. Sunday can come.',
  get start() { const p = at(-2.6, 0.7); return { x: p.x, z: p.z, heading: Math.PI / 2 }; },
  createState() { return { game: createMowGame(), look: 0 }; },
  score: (state) => mowScore(state.game),
  objectives: [
    {
      id: 'half', title: 'Mow half of the lawn',
      check(ctx, { game: g }) { return late(g) || { done: g.short >= 0.5, progress: g.short / MOW.goal, text: text(g), target: g.full ? { ...TRAILER, r: 1.6 } : Math.hypot(ctx.x - MIDDLE.x, ctx.z - MIDDLE.z) > 26 ? { ...MIDDLE, r: 4 } : null, hint: hint(ctx, g) }; }
    },
    {
      id: 'all', title: 'Mow the whole lawn',
      check(ctx, { game: g }) { return late(g) || { done: !!g.mown, progress: g.short / MOW.goal, text: text(g), target: g.full ? { ...TRAILER, r: 1.6 } : null, hint: hint(ctx, g) }; }
    },
    {
      id: 'last', title: 'The last load to the trailer',
      check(ctx, { game: g }) { const empty = g.box <= 4 && g.tip <= 0; if (empty && !g.done) finishMow(g); return late(g) || { done: empty, progress: 1, text: 'Empty the box at the trailer', target: { ...TRAILER, r: 1.6 }, hint: hint(ctx, g) }; }
    },
    {
      id: 'look', title: 'The lawn from above',
      check(ctx, state) { const g = state.game; return { done: state.look >= 6.5, progress: 1, text: msg('Stripes {p}', 'Streifenbild {p}', { p: pct(g.stripes) }), target: null, hint: null }; }
    }
  ],
  summary({ game: g }) {
    return [
      msg('{n} lanes, {p} of them perfect · best multiplier ×{m} · box emptied {t} ×', '{n} Bahnen, {p} davon perfekt · bester Multiplikator ×{m} · {t} × geleert', { n: g.lanes, p: g.perfect, m: g.streak.best, t: g.tips }),
      msg('Stripes {s} (+{a}) · before the rain +{b}', 'Streifenbild {s} (+{a}) · vor dem Regen +{b}', { s: pct(g.stripes), a: g.stripePoints || 0, b: g.timeGot || 0 }),
      msg('Hedgehog {h} · {b} × in the flower bed', (q) => `Igel ${q.safe ? 'in Sicherheit' : 'erschreckt'} · ${q.b} × im Blumenbeet`, { h: g.hog.state === 'scared' ? 'startled' : 'safe', safe: g.hog.state !== 'scared', b: g.beds })
    ];
  }
};
export const MOWING_MISSIONS = [MOWING_MISSION];
