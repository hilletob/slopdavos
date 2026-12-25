import { Cave, Rockfall, createWalker, gallery, hall, mineRandom, stepWalker, wayAt, wayOf, wayOn, wishTo } from './mine-cave.js';
import { createRide, rideBot, stepRide } from './missions-data-mine-ride.js';

// js/missions-data-mine-ore.js
// Ore in the Silberberg (js/missions-data-mine.js has the mission, js/missions-mine-ore.js draws it): the rules of the
// shift, without three.js and the DOM. Three chambers off the main gallery, one blast in each:
//   charge   three holes drilled in the vein: powder poured in while the button is held. Too little brings little ore,
//            too much loosens the roof as well; the mark in the middle is just right
//   fuse     lit, it burns for a few seconds: into cover behind the timber. In at the last moment pays more
//   gather   the ore lies about the chamber, for half a minute: walked over it is in the basket (eight pieces, a full one
//            is heavy), tipped into the cart at the chamber's mouth. One piece quickly after the other multiplies. Stones
//            come down meanwhile, ever more of them, each with its shadow first; a hit spills three pieces. When the
//            chamber goes, whoever is still in there loses the basket
//   flee     after the third blast the mountain gives way: back along the gallery to the cart, the collapse behind
//   ride     js/missions-data-mine-ride.js
// Local metres: the portal at the origin, +z into the mountain, +x to the left of the way in.

export const ORE = {
  fill: 0.62, green: [0.52, 0.82], mark: [0.62, 0.73], least: 0.28, // 1/s; of the hole
  fuse: [9.5, 8.6, 7.8], gather: [28, 30, 32], warn: 5, // s
  cover: 3.4, late: 2, // m about the cover; s before the blast that count as the last moment
  basket: 8, heavy: 0.24, reach: 1.35, bank: 2.6, spill: 3, // pieces; how much slower full; m
  chain: 3, link: 0.3, // s for the next piece, what each adds to the multiplier
  kinds: { galena: { value: 16, colour: 0xb9cbe4 }, sphalerite: { value: 11, colour: 0xe79a2c }, silver: { value: 60, colour: 0xffffff } },
  points: { mark: 25, good: 12, cover: 25, late: 60, open: -60, caught: -60, flee: 260 },
  front: { lag: 17, wait: 1.4, speed: 4.2, back: 9 } // the collapse: m behind, s before it comes, m/s, m it falls back after it caught him
};

const RUN = 2.5, CROSS = [[2, 44], [-3, 70], [3, 96]]; // (the main gallery's half width; where the chambers branch off)
/** The chambers: c the middle, r, h, `face` the way to the vein (heading), `cart` where the cart stands, `cover` behind the timber */
export const CHAMBERS = [
  { c: [-17, 46], r: 8.2, h: 8, face: -Math.PI / 2, cart: [0.5, 40.6], cover: [1.4, 35.5] },
  { c: [17, 73], r: 8.8, h: 9, face: Math.PI / 2, cart: [-3.3, 66.4], cover: [-1.4, 60.6] },
  { c: [-16, 99], r: 9.6, h: 10, face: -Math.PI / 2, cart: [1.0, 92.4], cover: [-0.4, 86] }
].map((c, i) => ({ ...c, id: i, mouth: CROSS[i], holes: [-0.42, 0, 0.42].map((a) => ({ x: c.c[0] + Math.sin(c.face + a) * (c.r - 1), z: c.c[1] + Math.cos(c.face + a) * (c.r - 1), a: c.face + a })), fuse: { x: c.c[0] - Math.sin(c.face) * 3, z: c.c[1] } }));
export const HALL = [0, 23], RIDE_CART = [5.2, 23.5];

export function oreCave(o) {
  const g = [gallery([0, 0], [0, 17], 2.1, 3.7), hall(HALL, 7.6, 6.6), gallery(HALL, CROSS[0], RUN, 3.9), gallery(CROSS[0], CROSS[1], RUN, 3.9), gallery(CROSS[1], CROSS[2], RUN, 3.9), hall(CROSS[2], 3, 4.2)];
  for (const c of CHAMBERS) g.push(gallery(c.mouth, c.c, [2.6, 3], [4, 5]), hall(c.c, c.r, c.h));
  g.push(gallery([5, 23.5], [15, 23.5], 2.2, 4, { walk: false })); // (the old haulage gallery: the cart's way out, boarded up to here)
  return new Cave(g, o);
}
export const FLEE_WAY = wayOf([[CHAMBERS[2].c[0], CHAMBERS[2].c[1]], CROSS[2], CROSS[1], CROSS[0], [HALL[0], HALL[1] + 4], RIDE_CART]);
/** The timbers that have come down across the gallery on the way back: each leaves one side open */
export const BEAMS = [[30, 1], [43, -1], [56, 1], [69, -1], [80, 1]].map(([s, side]) => { const p = wayAt(FLEE_WAY, s); return { s, side, x: p.x - p.tz * side * 1.35, z: p.z + p.tx * side * 1.35, r: 0.85 }; });

/** What one walks round: the cart, the chambers that have come down */
const SHUT = CHAMBERS.map((c) => { const dx = c.c[0] - c.mouth[0], dz = c.c[1] - c.mouth[1], l = Math.hypot(dx, dz); return { x: c.mouth[0] + (dx / l) * 6, z: c.mouth[1] + (dz / l) * 6, r: 2.7 }; });
const solidsOf = (g) => (g.phase === 'flee' ? [...BEAMS, ...SHUT] : [{ x: chamberOf(g).cart[0], z: chamberOf(g).cart[1], r: 0.7 }, ...SHUT.slice(0, g.blast)]);
export { SHUT };

let plan = null; // (the shapes alone, without the rock: enough for the rules)
export function createOre(seed = 1, cave = (plan ??= oreCave())) {
  const w = createWalker(0, 6, 0);
  return {
    cave, w, seed, rnd: mineRandom(seed), phase: 'charge', blast: 0, t: 0, pt: 0, points: 0, holes: CHAMBERS.map((c) => c.holes.map(() => ({ fill: 0, done: null }))), at: null, holding: false,
    burn: 0, rocks: new Rockfall(), nextRock: 0, chunks: [], basket: [], level: 1, best: 1, since: 99, pieces: { galena: 0, sphalerite: 0, silver: 0 }, hits: 0, lost: 0, marks: 0, covers: 0, fleeS: 0, front: 0, ride: null, events: []
  };
}
const say = (g, kind, o = {}) => { g.events.push({ kind, ...o }); };
const pay = (g, n) => { const v = Math.max(-g.points, Math.round(n)); g.points += v; return v; };
const go = (g, phase) => { g.phase = phase; g.pt = 0; say(g, 'phase', { phase, blast: g.blast }); };
export const chamberOf = (g) => CHAMBERS[Math.min(g.blast, 2)];
export const orePoints = (g) => Math.round(g.points);
export const oreMult = (g) => Math.min(4, 1 + Math.floor(g.level - 1));
const near = (p, q, d) => Math.hypot(p.x - (q.x ?? q[0]), p.z - (q.z ?? q[1])) < d;
/** Whether a blast in the chamber cannot reach him: in the cover, or out of the chamber and well away */
export const inCover = (g) => { const c = chamberOf(g); return near(g.w, c.cover, ORE.cover) || Math.hypot(g.w.x - c.c[0], g.w.z - c.c[1]) > c.r + 13.5; };
/** The rest of the powder's quality of a chamber, 0..1, and how much too much there is */
const charge = (g) => { let q = 0, over = 0; for (const h of g.holes[g.blast]) { q += h.done === 'mark' ? 1 : h.done === 'good' ? 0.8 : h.done === 'over' ? 0.8 : 0.45; if (h.done === 'over') over++; } return { q: q / 3, over }; };

function knock(g, s, why) {
  g.w.down = s; g.w.vx = g.w.vz = 0; g.level = 1; g.hits++;
  const drop = g.basket.splice(-ORE.spill);
  drop.forEach((c, i) => { const a = g.rnd() * 6.28, d = 1.3 + i * 0.4, p = g.cave.settle({ x: g.w.x + Math.cos(a) * d, z: g.w.z + Math.sin(a) * d }, 0.6); g.chunks.push({ ...c, x: p.x, z: p.z, fx: g.w.x, fz: g.w.z, born: g.t, taken: false, id: g.chunkId = (g.chunkId || 0) + 1 }); });
  say(g, 'knock', { why, n: drop.length });
}
function explode(g) {
  const c = chamberOf(g), { q, over } = charge(g), safe = inCover(g);
  say(g, 'blast', { chamber: c.id, safe });
  if (!safe) { knock(g, 2.2, 'blast'); say(g, 'open', { n: pay(g, ORE.points.open) }); } else { g.covers++; const late = g.coverT < ORE.late; say(g, late ? 'late' : 'cover', { n: pay(g, late ? ORE.points.late : ORE.points.cover) }); }
  const n = Math.round(8 + 10 * q + c.id);
  g.chunks = [];
  for (let i = 0; i < n; i++) {
    const v = g.rnd(), kind = i < 1 + (q > 0.93 ? 1 : 0) ? 'silver' : v < 0.55 ? 'galena' : 'sphalerite';
    // (most lie towards the vein, the silver right under it)
    const a = c.face + (g.rnd() - 0.5) * (kind === 'silver' ? 1.2 : 4.4), d = c.r * (kind === 'silver' ? 0.78 : 0.25 + 0.55 * Math.sqrt(g.rnd())), p = g.cave.settle({ x: c.c[0] + Math.sin(a) * d, z: c.c[1] + Math.cos(a) * d }, 0.9);
    g.chunks.push({ id: g.chunkId = (g.chunkId || 0) + 1, kind, x: p.x, z: p.z, fx: c.c[0] + Math.sin(c.face) * (c.r - 0.6), fz: c.c[1] + Math.cos(c.face) * (c.r - 0.6), born: g.t + g.rnd() * 0.25, taken: false });
  }
  g.danger = 0.55 + c.id * 0.22 + over * 0.28; g.nextRock = 2.2; g.slab = c.id ? 13 : 99;
  go(g, 'gather');
}
/** The basket into the cart */
function bank(g) {
  let n = 0;
  for (const c of g.basket) { n += c.pts; g.pieces[c.kind]++; }
  const k = g.basket.length; g.basket = [];
  say(g, 'bank', { n: pay(g, n), k });
}
const nextChamber = (g) => {
  // (nobody is left behind the rock that shuts the chamber)
  const c = chamberOf(g), q = SHUT[c.id], w = g.w;
  if (Math.hypot(w.x - c.c[0], w.z - c.c[1]) < Math.hypot(q.x - c.c[0], q.z - c.c[1]) + q.r + 0.4) { w.x = c.mouth[0]; w.z = c.mouth[1]; }
  g.chunks = []; g.rocks.list = []; if (++g.blast < 3) go(g, 'charge'); else { g.blast = 2; g.fleeS = wayOn(FLEE_WAY, g.w.x, g.w.z).s; g.front = Math.min(g.fleeS, 14) - ORE.front.lag; go(g, 'flee'); }
};

/** A step; input { x, z (the way to go, 0..1 long), act (the button, held) } — on the ride { left, right, duck, brake } */
export function stepOre(g, input, dt) {
  if (g.phase === 'done') return g;
  g.t += dt; g.pt += dt; g.since += dt;
  if (g.phase === 'ride') {
    const r = g.ride, was = r.points;
    stepRide(r, input, dt);
    if (r.points !== was) pay(g, r.points - was);
    if (r.done) { g.rideS = r.t; go(g, 'done'); }
    return g;
  }
  const c = chamberOf(g), w = g.w, act = !!input.act, pressed = act && !g.held;
  g.held = act;
  const pouring = g.phase === 'charge' && g.holding;
  stepWalker(w, g.cave, pouring || g.phase === 'board' ? { x: 0, z: 0 } : input, dt, { speed: 1 - ORE.heavy * (g.basket.length / ORE.basket), solids: solidsOf(g) });
  for (const s of g.rocks.step(dt, w)) { say(g, 'stone', { x: s.x, z: s.z, r: s.r, hit: s.hit }); if (s.hit && !w.down) knock(g, s.r > 2 ? 1.6 : 0.9, 'stone'); }
  if (g.since > ORE.chain && g.level > 1) { g.level = Math.max(1, g.level - dt * 1.2); }

  if (g.phase === 'charge') {
    const H = g.holes[g.blast];
    if (H.some((h) => !h.done)) {
      g.at = null;
      let d = 1.9;
      c.holes.forEach((h, i) => { const k = Math.hypot(w.x - h.x, w.z - h.z); if (!H[i].done && k < d) { d = k; g.at = i; } });
      if (g.holding && !act) {
        const h = H[g.holding - 1], f = h.fill; g.holding = false;
        if (f >= ORE.least) { h.done = f < ORE.green[0] ? 'under' : f > ORE.green[1] ? 'over' : f >= ORE.mark[0] && f <= ORE.mark[1] ? 'mark' : 'good'; if (h.done === 'mark') g.marks++; say(g, 'filled', { how: h.done, n: h.done === 'mark' ? pay(g, ORE.points.mark) : h.done === 'good' ? pay(g, ORE.points.good) : 0 }); }
      } else if (g.holding) { const h = H[g.holding - 1]; h.fill = Math.min(1, h.fill + ORE.fill * dt); if (h.fill >= 1) { h.done = 'over'; g.holding = false; say(g, 'filled', { how: 'over', n: 0 }); } } else if (pressed && g.at !== null) { g.holding = g.at + 1; w.vx = w.vz = 0; w.heading = c.holes[g.at].a; say(g, 'pour'); }
    } else {
      g.at = near(w, c.fuse, 1.9) ? 'fuse' : null;
      if (pressed && g.at) { g.burn = g.burnOf = ORE.fuse[g.blast]; g.at = null; g.coverT = 0; go(g, 'fuse'); }
    }
  } else if (g.phase === 'fuse') {
    g.burn -= dt; g.coverT = inCover(g) ? g.coverT + dt : 0;
    if (g.burn <= 0) explode(g);
  } else if (g.phase === 'gather') {
    const T = ORE.gather[g.blast], left = T - g.pt, inside = Math.hypot(w.x - c.c[0], w.z - c.c[1]) < c.r + 0.8;
    // the stones: towards where he is going, or anywhere in the chamber; more and more of them
    if (g.pt > g.nextRock) {
      const k = g.pt / T; g.nextRock = g.pt + (1.5 - 0.95 * k) / g.danger * (0.7 + 0.6 * g.rnd());
      const mine = inside && g.rnd() < 0.62, a = g.rnd() * 6.28, d = Math.sqrt(g.rnd()) * c.r * 0.85;
      const p = mine ? { x: w.x + w.vx * 1.1 + (g.rnd() - 0.5) * 1.4, z: w.z + w.vz * 1.1 + (g.rnd() - 0.5) * 1.4 } : { x: c.c[0] + Math.cos(a) * d, z: c.c[1] + Math.sin(a) * d };
      if (Math.hypot(p.x - c.c[0], p.z - c.c[1]) < c.r) g.rocks.add(p.x, p.z, 0.95 + g.rnd() * 0.4);
    }
    if (g.pt > g.slab) { g.slab += 9; const a = g.rnd() * 6.28; g.rocks.add(c.c[0] + Math.cos(a) * c.r * 0.45, c.c[1] + Math.sin(a) * c.r * 0.45, 3.1, 2.1); say(g, 'crack'); }
    for (const q of g.chunks) {
      if (q.taken || g.t - q.born < 0.7 || g.basket.length >= ORE.basket || w.down || Math.hypot(q.x - w.x, q.z - w.z) > ORE.reach) continue;
      q.taken = true; g.level = g.since < ORE.chain ? Math.min(4.99, g.level + ORE.link) : Math.max(1, g.level); g.since = 0; g.best = Math.max(g.best, oreMult(g));
      const pts = q.pts ?? ORE.kinds[q.kind].value * oreMult(g);
      g.basket.push({ kind: q.kind, pts }); say(g, 'pick', { ore: q.kind, n: pts, full: g.basket.length >= ORE.basket });
    }
    if (g.basket.length && near(w, c.cart, ORE.bank)) bank(g);
    if (left < ORE.warn && !g.warned) { g.warned = true; say(g, 'warn'); }
    const rest = g.chunks.some((q) => !q.taken);
    g.at = !g.basket.length && near(w, c.cart, ORE.bank) && g.pt > 6 ? 'on' : null;
    if (left <= 0 || (!rest && !g.basket.length && !g.rocks.list.length) || (pressed && g.at === 'on')) {
      g.warned = false; g.at = null;
      if (left <= 0) {
        say(g, 'collapse', { chamber: c.id, inside });
        if (inside) { const lost = g.basket.reduce((s, q) => s + q.pts, 0); g.lost += lost; g.basket = []; w.x = c.mouth[0]; w.z = c.mouth[1]; knock(g, 1.8, 'chamber'); say(g, 'buried', { n: lost }); } else if (g.basket.length) bank(g); // (out just in time: the haulers take the basket)
      }
      nextChamber(g);
    }
  } else if (g.phase === 'flee') {
    const F = ORE.front, L = FLEE_WAY.length, on = wayOn(FLEE_WAY, w.x, w.z);
    g.fleeS = on.s;
    if (g.pt > F.wait) g.front = Math.max(g.front, g.fleeS - 24) + F.speed * dt;
    // (stones ahead of him in the gallery)
    if (g.pt > g.nextRock || g.pt < dt * 1.5) { g.nextRock = g.pt + 0.95 + g.rnd() * 0.5; const p = wayAt(FLEE_WAY, Math.min(L - 5, g.fleeS + 5.6)), k = (g.rnd() - 0.5) * 2.6; if (g.fleeS > 8 && g.fleeS < L - 12) g.rocks.add(p.x - p.tz * k, p.z + p.tx * k, 0.9, 1.15); }
    if (g.front > g.fleeS - 0.8) {
      say(g, 'caught', { n: pay(g, ORE.points.caught) }); knock(g, 0.9, 'dust');
      // (the blast of air throws him on)
      const p = wayAt(FLEE_WAY, Math.min(L - 3, g.fleeS + 3.5)); w.x = p.x; w.z = p.z; g.cave.move(w, 0, 0, 0.45, solidsOf(g)); g.front = g.fleeS - F.back;
    }
    if (near(w, RIDE_CART, 2.3)) { g.fleeT = g.pt; const n = Math.max(0, ORE.points.flee - 14 * Math.max(0, g.pt - 17)); say(g, 'aboard', { n: pay(g, n) }); w.heading = Math.PI / 2; go(g, 'board'); }
  } else if (g.phase === 'board' && g.pt > 1.3) { g.ride = createRide(); go(g, 'ride'); }
  return g;
}

/** Where to now: { x, z, kind: 'hole' | 'fuse' | 'cover' | 'cart' | 'ore' | 'ride' } or null (the marker, the bots) */
export function oreGoal(g) {
  const c = chamberOf(g), w = g.w;
  if (g.phase === 'charge') {
    const H = g.holes[g.blast], open = c.holes.map((h, i) => ({ ...h, i })).filter((h) => !H[h.i].done);
    if (!open.length) return { ...c.fuse, kind: 'fuse' };
    const h = open.reduce((a, b) => (Math.hypot(a.x - w.x, a.z - w.z) < Math.hypot(b.x - w.x, b.z - w.z) ? a : b));
    return { x: h.x, z: h.z, kind: 'hole', i: h.i };
  }
  if (g.phase === 'fuse') return { x: c.cover[0], z: c.cover[1], kind: 'cover' };
  if (g.phase === 'gather') return g.basket.length >= ORE.basket || !g.chunks.some((q) => !q.taken) ? { x: c.cart[0], z: c.cart[1], kind: 'cart' } : null;
  if (g.phase === 'flee') return { x: RIDE_CART[0], z: RIDE_CART[1], kind: 'ride' };
  return null;
}

/** Through the galleries towards a point: along the main gallery, round the chambers' mouths */
export function oreWish(g, x, z, stop = 0.4) {
  const w = g.w, room = (px, pz) => CHAMBERS.findIndex((c) => Math.abs(px - c.mouth[0]) > 3 && Math.hypot(px - c.c[0], pz - c.c[1]) < Math.hypot(c.mouth[0] - c.c[0], c.mouth[1] - c.c[1]) - 2);
  const a = room(w.x, w.z), b = room(x, z);
  if (a >= 0 && a !== b) return wishTo(w, ...CHAMBERS[a].mouth, 0.2);
  if (a === b && a >= 0) return wishTo(w, x, z, stop);
  // (in the main gallery: to the goal's mouth, or straight along)
  const [tx, tz] = b >= 0 ? CHAMBERS[b].mouth : [x, z], up = tz > w.z, on = [...CROSS, [HALL[0], HALL[1]]].sort((p, q) => p[1] - q[1]);
  if (b >= 0 && Math.abs(w.z - tz) < 1 && Math.abs(w.x - tx) < 4) return wishTo(w, x, z, stop);
  const n = on.findIndex((p) => p[1] > w.z), q = on[n], p0 = on[n - 1], ax = n > 0 ? p0[0] + ((q[0] - p0[0]) * (w.z - p0[1])) / (q[1] - p0[1]) : w.x;
  if (Math.abs(w.x - ax) > 1.5 && w.z > HALL[1] + 7) return wishTo(w, ax, w.z, 0.1); // (out of a chamber's mouth first)
  const mid = on.filter((p) => (up ? p[1] > w.z + 0.8 && p[1] < tz - 0.5 : p[1] < w.z - 0.8 && p[1] > tz + 0.5)).sort((p, q) => (up ? p[1] - q[1] : q[1] - p[1]))[0];
  return mid ? wishTo(w, mid[0], mid[1], 0.2) : wishTo(w, tx, tz, stop);
}

/** A miner: `skill` 0 (clumsy, slow to see things) .. 1 */
export function oreBot(skill = 1, seed = 1) {
  const rnd = mineRandom(seed * 7 + 3), ride = rideBot(skill, seed);
  let wait = 0, aim = 0.67, act = false, last = '';
  return (g, dt) => {
    if (g.phase === 'ride') return ride(g.ride);
    const w = g.w, slow = 0.72 + 0.28 * skill, G = oreGoal(g), key = `${g.phase}${g.blast}${G?.kind}${G?.i ?? ''}`;
    if (key !== last) { last = key; wait = (1 - skill) * (0.6 + rnd() * 1.4); aim = 0.675 + (rnd() - 0.5) * (0.05 + (1 - skill) * 0.55); act = false; }
    if ((wait -= dt) > 0) return { x: 0, z: 0, act: false };
    let wish = { x: 0, z: 0 };
    if (g.phase === 'charge') {
      const h = g.at !== null && g.at !== 'fuse' ? g.holes[g.blast][g.at] : null;
      if (h || g.holding) { const q = g.holding ? g.holes[g.blast][g.holding - 1] : h; act = q.fill < aim; return { ...wish, act }; }
      if (g.at === 'fuse') { act = !act; return { ...wish, act }; }
      wish = oreWish(g, G.x, G.z, 0.3);
    } else if (g.phase === 'fuse') wish = oreWish(g, G.x, G.z, 1);
    else if (g.phase === 'gather') {
      const c = chamberOf(g), left = ORE.gather[g.blast] - g.pt, home = Math.hypot(w.x - c.mouth[0], w.z - c.mouth[1]) / 4, full = g.basket.length >= Math.round(ORE.basket * (0.55 + 0.45 * skill));
      const list = g.chunks.filter((q) => !q.taken && g.t - q.born > 0.4);
      if (full || (!list.length && g.basket.length) || (left < home + 0.4 + 2 * (1 - skill) * rnd() + 1 && g.basket.length)) wish = oreWish(g, ...c.cart, 0.5);
      else if (left < 6 && !g.basket.length) wish = oreWish(g, ...c.cart, 1);
      else if (list.length) { const q = list.reduce((a, b) => { const s = (p) => Math.hypot(p.x - w.x, p.z - w.z) - (p.kind === 'silver' ? 3 : 0); return s(a) <= s(b) ? a : b; }); wish = oreWish(g, q.x, q.z, 0.1); }
      if (rnd() < 0.2 + 0.8 * skill) wish = g.rocks.dodge(w, wish, skill);
    } else if (g.phase === 'flee') {
      const at = wayAt(FLEE_WAY, g.fleeS + 3), B = BEAMS.find((b) => b.s > g.fleeS - 0.5 && b.s < g.fleeS + 4.5);
      let x = at.x, z = at.z;
      if (B) { const p = wayAt(FLEE_WAY, B.s); x = p.x + p.tz * B.side * 1.05; z = p.z - p.tx * B.side * 1.05; if (g.fleeS > B.s - 0.6) { x += p.tx * 2; z += p.tz * 2; } }
      wish = FLEE_WAY.length - g.fleeS < 5 ? wishTo(w, ...RIDE_CART) : wishTo(w, x, z, 0.1);
      if (rnd() < 0.2 + 0.8 * skill) wish = g.rocks.dodge(w, wish, skill);
    }
    return { x: wish.x * slow, z: wish.z * slow, act: false };
  };
}
/** A shift played out by a bot: the state at the end (`most` s) */
export function playOre(skill, seed = 1, { dt = 1 / 30, most = 600, bot = oreBot(skill, seed), on = null } = {}) {
  const g = createOre(seed);
  while (g.phase !== 'done' && g.t < most) { stepOre(g, bot(g, dt), dt); on?.(g); g.events.length = 0; if (g.ride) g.ride.events.length = 0; }
  return g;
}
