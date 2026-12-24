import { msg } from './messages.js';
import { makeRoute, mulberry32, projectRoute, routePoint } from './missions-data-work.js';
import { createStreak, multiplier, raise } from './missions-data-snowwork.js';
import { stepKnock } from './missions-data-blaulicht.js';

// js/missions-data-post.js
// The postman's round: the rules, three.js-free (js/missions-post.js is the runtime: the yellow van, the post boxes, the
// letters; tests/missions-post.test.mjs plays them with a bot).
//
//   post-boxes   All year, late morning. The Post's yellow van from the Dischmastrasse through Davos Dorf and along the one-way
//                Promenade to the post office in Platz (Talstrasse 5), before the noon dispatch leaves. Eight boxes:
//     the stop     the van's sliding door right beside the box
//     the letters  a handful at each comes one by one, into three trays: Davos, the rest of Switzerland, abroad. One reads the
//                  postcode: 7278 is Monstein, 7250 is Klosters. Later ones are written by hand, or have the place alone
//     the dog      sits before the box at the Richtstattweg; a biscuit thrown far enough, or the time until it has barked enough
//     the late     somebody waves at the kerb, somebody runs behind the van: a letter more, for a few seconds
//
// The boxes (OSM, fetched 2026-11-09 with amenity=post_box in 46.76,9.78,46.84,9.90, converted with
// js/davos-frame.js lonLatToWorld): wall-mounted ones moved 0.8 m out of the OSM building's wall (the box stands on a
// short pillar in front of it), each turned to face its street. The Bahnhofstrasse box has no collection_times in OSM:
// its plate shows the round's 11:30 (assumed). The Promenade (Dorf) box stands 3.3 m nearer the Promenade than its
// node, out on the pavement (at the node a hedge hides it against the house's corner). Two more boxes of the area are not in the round: Talstrasse 4774889693
// (against the one-way Talstrasse from the Promenade) and Spinabad/Frauenkirch (too far out).

const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(m))} m`);

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// The post office Davos Platz (OSM post_office n13893141571, Talstrasse 5): the van stops in the service yard on its
// north-east side, by the building's loading door
export const POST_OFFICE = { name: 'Post Davos Platz', x: -653.5, z: 412.5, r: 7 };

// The round: [OSM node, ref, street, x, z, yaw (the box's front towards the street), collection times, letters]
export const POST_BOXES = [
  { id: 'n13528933580', ref: '3-7260-10418', where: 'Dischmastrasse', x: 925, z: -763, yaw: -1.01, times: 'Mo–Fr 11:00', letters: 64 },
  { id: 'n13524186494', ref: null, where: 'Bahnhofstrasse', x: 810.6, z: -1522.6, yaw: 0.91, times: 'Mo–Fr 11:30', letters: 138 },
  { id: 'n982616239', ref: null, where: 'Promenade (Dorf)', x: 521.2, z: -919.8, yaw: -1.82, times: 'Mo–Fr 11:30', letters: 92 },
  { id: 'n10302584689', ref: '3-7270-10492', where: 'Promenade/Richtstattweg', x: 212.7, z: -648.7, yaw: 0.04, times: 'Mo–Fr 11:30', letters: 48 },
  { id: 'n4774889695', ref: null, where: 'Promenade', x: -375.5, z: -393.4, yaw: 0.79, times: 'Mo–Fr 11:30', letters: 115 },
  { id: 'n13942129699', ref: '3-7270-10490', where: 'Promenade (Platz)', x: -569, z: -128.2, yaw: -1.87, times: 'Mo–Fr 11:30', letters: 83 },
  { id: 'n6307571960', ref: '3-7270-10489', where: 'Postplatz', x: -640.3, z: 260.7, yaw: -0.29, times: 'Mo–Fr 17:00 · Sa 09:30', letters: 156 },
  { id: 'n2134212916', ref: '3-7270-10496', where: 'Post Davos Platz', x: -661.6, z: 419.5, yaw: 1.02, times: 'Mo–Fr 19:00 · Sa 11:00', letters: 172 }
];

// The way a careful driver takes (the OSM streets, simplified to 1.2 m; tests/missions-post.test.mjs's bot drives it):
// the Dischmastrasse down, the Talstrasse to the Bahnhofstrasse, a turn at its box, the Promenade to the Postplatz,
// the Rathausstutz and the Talstrasse to the post office's yard
export const POST_ROUTE = [
  976.6, -667.4, 925.3, -755.1, 833.9, -901.4, 810.7, -944.1, 797.1, -979.5, 765.1, -1077.7, 753.4, -1106.6, 744, -1121.9,
  722.1, -1146, 702.8, -1157.2, 691.8, -1160.5, 661, -1164.5, 644.3, -1170.9, 647.9, -1204.5, 652.1, -1223.6, 656.8, -1240.5,
  671.5, -1274.3, 681.3, -1290.2, 780.4, -1411.4, 784.3, -1420.7, 784.9, -1430.5, 772.7, -1468.1, 785.2, -1476.9, 816.5, -1518,
  785.2, -1476.9, 772.7, -1468.1, 762.9, -1468, 755.6, -1470.4, 730.8, -1486.7, 719.3, -1487.8, 709.9, -1484.6, 690, -1458.8,
  628.6, -1368.8, 608.4, -1325.1, 594.2, -1287.6, 578.6, -1217.6, 553.1, -1071.4, 533.9, -985.5, 491, -831.8, 479.5, -807.9,
  462.4, -785.4, 312.5, -658.2, 298.4, -649.1, 290.1, -646.1, 269.4, -642.7, -60.6, -629.5, -70.9, -628.5, -105.3, -619.3,
  -134.9, -604.9, -158.8, -585.8, -180.4, -548.9, -192.2, -536.5, -274, -489.6, -289.3, -477.8, -477.2, -276.5, -491.3, -266.8,
  -522.3, -253.8, -540.1, -238.4, -547, -226, -560.4, -187.8, -620.5, 25.7, -627.8, 66.7, -645.3, 237.1, -652.2, 279.2,
  -633.4, 285.8, -617, 296, -604.4, 309.1, -602.2, 322.7, -617, 349.9, -630.6, 392.7, -631.2, 400.3, -627.9, 413.5, -635, 420.3,
  -652, 409.4, -655.1, 414.8
];

// =====================================================================================================================
// The round as a game: the stop, the letters, the dog, the late ones
export const ROUND_WAY = makeRoute(POST_ROUTE);
export const TRAYS = ['davos', 'swiss', 'abroad']; // left, middle, right
export const TRAY_NAMES = { davos: ['Davos', 'Davos'], swiss: ['Switzerland', 'Schweiz'], abroad: ['Abroad', 'Ausland'] };
export const trayName = (id) => msg(...TRAY_NAMES[id]);
export const POST_GAME = {
  reach: 11, still: 0.8, // m from the van's middle to the box, m/s: standing
  perfect: 0.75, good: 2.1, // m the sliding door stands off the box, along the street
  door: 0.35, // m the door's middle lies ahead of the van's
  stopPoints: [10, 30, 60], letter: 11, crash: 60, late: 90, wish: 80,
  first: 2.6, last: 1.45, // s one has for a letter, at the first box and at the last
  flyS: 0.26, gapS: 0.12, wrongS: 0.75, // s a letter flies into its tray, before the next; what a wrong one holds one up
  loseStep: 2, // steps of the multiplier a wrong letter costs
  dog: { box: 3, near: [5.2, 7.4], longest: 9.5, chargeS: 1.15, biscuits: 3, eatS: 16, waitS: 13, points: 110 },
  people: [{ at: 1530, side: -1, d: 5.4, kind: 'waves' }, { at: 2930, side: -1, d: 5.2, kind: 'runs' }, { at: 3420, side: -1, d: 5.2, kind: 'waves' }],
  handS: 1.1, handReach: 7, runs: 4.6, patience: 16,
  dropS: 3, limitS: 760, clock: [11 * 60 + 22, 12 * 60], // the noon dispatch: the clock of the round runs from 11:22
  timePoints: 700, fastS: 440
};
// How many letters lie on top at each box (the rest are bundles), and which of them come: more places, by hand, without a postcode
export const HANDFULS = [7, 8, 8, 8, 10, 10, 11, 12];
// (the postcodes of the Landschaft Davos, and of the neighbours that look like them)
const DAVOS = ['7270 Davos Platz', '7260 Davos Dorf', '7265 Davos Wolfgang', '7276 Davos Frauenkirch', '7277 Davos Glaris', '7278 Davos Monstein', '7272 Davos Clavadel', '7494 Davos Wiesen'];
const SWISS = ['8001 Zürich', '3011 Bern', '4051 Basel', '7000 Chur', '7500 St. Moritz', '6900 Lugano', '1201 Genève', '9000 St. Gallen', '6003 Luzern'];
const NEIGHBOURS = ['7250 Klosters', '7252 Klosters Dorf', '7240 Küblis', '7220 Schiers', '7302 Landquart', '7450 Tiefencastel', '7477 Filisur'];
const ABROAD = ['DE-80331 München', 'AT-6020 Innsbruck', 'IT-39100 Bolzano', 'FR-75011 Paris', 'NL-1012 Amsterdam', 'London, UK', 'ES-08002 Barcelona', 'New York, USA', 'DE-88131 Lindau'];
const SHORT = ['Monstein GR', 'Davos Glaris', 'Wiesen GR', 'Frauenkirch GR'];
const WHO = ['Grosi', 'Tante Vreni', 'Götti Reto', 'Familie Meier', 'Frau Huber', 'Herr Müller', 'Nonna', 'Onkel Sepp', 'Steuerverwaltung', 'Mein Schatz', 'Skiclub', 'WG im 3. Stock'];
const STREET = ['Dorfstrasse 4', 'Bahnhofstrasse 12', 'Kirchgasse 7', 'Postfach', 'Oberdorf 2', 'Sonnenweg 19', 'Hauptstrasse 31', 'Schulweg 5'];
const pick = (rnd, list) => list[Math.floor(rnd() * list.length)];
/** The handful of letters of box `i`: [{ tray, who, street, place, hand (written by hand), kind }] */
export function makeHandful(rnd, i) {
  const n = HANDFULS[i], out = [], abroad = i < 1 ? 0 : 0.26, close = i < 2 ? 0 : 0.2 + 0.03 * i;
  for (let k = 0; k < n; k++) {
    const u = rnd(), tray = u < abroad ? 'abroad' : u < abroad + (1 - abroad) * 0.52 ? 'davos' : 'swiss';
    const place = tray === 'abroad' ? pick(rnd, ABROAD) : tray === 'davos' ? (i > 3 && rnd() < 0.2 ? pick(rnd, SHORT) : pick(rnd, i < 1 ? DAVOS.slice(0, 3) : DAVOS)) : rnd() < close ? pick(rnd, NEIGHBOURS) : pick(rnd, SWISS);
    out.push({ tray, who: pick(rnd, WHO), street: pick(rnd, STREET), place, hand: i > 2 && rnd() < 0.5, kind: 'letter', tint: Math.floor(rnd() * 5), stamp: rnd() < 0.5 });
  }
  // (one a round to the Christkind: the Post answers these, any tray is right)
  if (i === 5) out[4] = { tray: 'any', who: 'Ans Christkind', street: 'Wolke 7', place: 'Himmel', hand: true, kind: 'wish', tint: 4, stamp: false };
  return out;
}

export function createPost(seed = Math.floor(Math.random() * 1e9)) {
  const rnd = mulberry32(seed);
  return {
    t: 0, points: 0, streak: createStreak(5, 1e9), boxes: POST_BOXES.map((b, i) => ({ ...b, i, done: false, rated: null, along: 9, hand: makeHandful(rnd, i) })), at: null, sort: null, sorted: 0, wrong: 0, missed: 0, perfect: 0, emptied: 0, letters: 0, left: 0,
    dog: { state: 'guards', t: 0, biscuits: POST_GAME.dog.biscuits, charge: -1, throwT: 0, power: 0 }, people: POST_GAME.people.map((q, i) => { const p = routePoint(ROUND_WAY, q.at, q.side * q.d); return { ...q, i, x: p.x, z: p.z, hx: p.x, hz: p.z, yaw: p.heading, state: 'home', t: 0 }; }),
    s: 0, late: 0, crashes: 0, ride: { vx: 0, vz: 0, cool: 0, has: false }, drop: 0, atOffice: false, done: 0, timePoints: 0, events: []
  };
}
const ev = (g, kind, o = {}) => g.events.push({ kind, ...o });
const earn = (g, n) => { const got = Math.round(n * multiplier(g.streak)); g.points += got; return got; };
export const nextBox = (g) => g.boxes.find((b) => !b.done && !b.out) || null;
/** s one has for a letter at box i */
export const letterS = (i, P = POST_GAME) => P.first + (P.last - P.first) * (i / (POST_BOXES.length - 1));
/** What a throw of `power` (0..1) carries (m) */
export const biscuitThrow = (power, P = POST_GAME) => 1.5 + (P.dog.longest - 1.5) * clamp(power, 0, 1);

/** The key at a box: open it, or a biscuit for the dog (held: further; let go: thrown) */
export function useKey(g, down, P = POST_GAME) {
  const b = g.at, d = g.dog;
  if (!b || g.sort) return;
  if (b.i === P.dog.box && d.state === 'guards') { if (down && d.throwT <= 0 && d.biscuits > 0) { d.charge = 0; ev(g, 'wind'); } else if (!down && d.charge >= 0) throwBiscuit(g, P); return; }
  // (how the van stands counts once the box is opened: one may back up before)
  if (down && !b.rated) {
    const off = Math.abs(b.along), grade = off <= P.perfect ? 2 : off <= P.good ? 1 : 0; b.rated = { off, grade };
    if (grade === 2) { g.perfect++; raise(g.streak, 0.5); }
    ev(g, 'stop', { grade, off, got: earn(g, P.stopPoints[grade]), box: b.i });
  }
  if (down) { g.sort = { box: b, i: 0, t: 0, fly: 0, tray: -1, hold: 0.5 }; ev(g, 'open', { n: b.hand.length }); }
}
function throwBiscuit(g, P) {
  const d = g.dog; d.power = clamp(d.charge / P.dog.chargeS, 0, 1); d.charge = -1; d.throwT = 0.7; d.biscuits--;
  const far = biscuitThrow(d.power, P); d.far = far; d.good = far >= P.dog.near[0] && far <= P.dog.near[1]; ev(g, 'biscuit', { far });
}
/** A letter into tray `k` (0 left, 1 middle, 2 right) */
export function sortInto(g, k, P = POST_GAME) {
  const s = g.sort; if (!s || s.fly > 0 || s.hold > 0) return;
  const l = s.box.hand[s.i], right = l.tray === 'any' || l.tray === TRAYS[k];
  s.tray = k; s.right = right; s.fly = P.flyS;
  if (l.kind === 'wish') { raise(g.streak); ev(g, 'wish', { got: earn(g, P.wish) }); g.sorted++; } else if (right) { g.sorted++; const got = earn(g, P.letter * (s.t < letterS(s.box.i, P) * 0.42 ? 1.5 : 1)); raise(g.streak, 0.125); ev(g, 'right', { k, got }); } else { g.wrong++; s.hold = P.wrongS; const was = multiplier(g.streak); g.streak.level = Math.max(0, g.streak.level - P.loseStep); ev(g, 'wrong', { k, want: TRAYS.indexOf(l.tray), lost: was > multiplier(g.streak) }); }
}

/** One step: the van { x, z, heading, speed, vx, vz }. What happened is in g.events */
export function stepRound(g, van, dt, P = POST_GAME) {
  if (g.done) return;
  g.t += dt;
  const v = Math.abs(van.speed), still = v < P.still, fx = Math.sin(van.heading), fz = Math.cos(van.heading);
  if (stepKnock(g, van.vx ?? fx * van.speed, van.vz ?? fz * van.speed, dt)) { g.points = Math.max(0, g.points - P.crash); g.streak.level = Math.max(0, g.streak.level - 1); ev(g, 'crash', { cost: P.crash }); }
  // --- the box
  let here = null;
  for (const b of g.boxes) {
    if (b.done) continue;
    const dx = b.x - van.x, dz = b.z - van.z, d = Math.hypot(dx, dz);
    b.along = dx * fx + dz * fz - P.door; b.side = dx * fz - dz * fx; b.far = d;
    if (d < P.reach && (!here || d < here.far)) here = b;
  }
  if (g.sort && !still) { g.sort = null; ev(g, 'away'); }
  g.at = here && still ? here : null;
  stepDog(g, dt, P);
  // --- the letters
  const s = g.sort;
  if (s) {
    const b = s.box;
    if (s.fly > 0) { s.fly -= dt; if (s.fly <= 0) { s.fly = 0; s.i++; s.t = 0; s.tray = -1; s.hold = Math.max(s.hold, P.gapS); if (s.i >= b.hand.length) shut(g, b); } } else if (s.hold > 0) s.hold -= dt; else {
      s.t += dt;
      if (s.t >= letterS(b.i, P)) { g.missed++; g.streak.level = Math.max(0, g.streak.level - 1); ev(g, 'slow'); s.i++; s.t = 0; s.hold = 0.25; if (s.i >= b.hand.length) shut(g, b); }
    }
  }
  for (const b of g.boxes) if (!b.done && !b.out && g.boxes.slice(b.i + 1).some((q) => q.done || (q.far < 30 && q.i > b.i)) && b.far > 60) { b.out = true; g.left++; g.streak.level = 0; ev(g, 'leftOut'); }
  stepPeople(g, van, still, dt, P);
  // --- the post office
  g.atOffice = Math.hypot(van.x - POST_OFFICE.x, van.z - POST_OFFICE.z) <= POST_OFFICE.r;
}
function shut(g, b) { b.done = true; b.out = false; g.emptied++; g.letters += b.letters; g.sort = null; ev(g, 'shut', { box: b.i, n: g.emptied }); }
function stepDog(g, dt, P) {
  const d = g.dog, D = P.dog, b = g.boxes[D.box];
  if (d.charge >= 0) d.charge = g.at === b ? Math.min(D.chargeS, d.charge + dt) : -1;
  if (d.throwT > 0 && (d.throwT -= dt) <= 0) {
    d.throwT = 0;
    if (d.good) { d.state = 'eats'; d.t = D.eatS; raise(g.streak); ev(g, 'dogOff', { got: earn(g, D.points * (d.biscuits === D.biscuits - 1 ? 1 : 0.5)) }); } else { ev(g, 'dogBack', { short: d.far < D.near[0] }); if (d.biscuits <= 0) { d.state = 'friends'; ev(g, 'dogFriend'); } }
  }
  // (whoever throws nothing waits until it has had enough of barking)
  if (d.state === 'guards' && g.at === b && d.charge < 0 && d.throwT <= 0) { d.t += dt; if (d.t > D.waitS) { d.state = 'friends'; ev(g, 'dogFriend'); } }
  if (d.state === 'eats' && (d.t -= dt) <= 0 && !(g.sort && g.sort.box === b)) d.state = 'friends';
}
function stepPeople(g, van, still, dt, P) {
  projectRoute(ROUND_WAY, van.x, van.z, g._p ||= {});
  if (g._p.s > g.s - 5 && g._p.s < g.s + 90) g.s = Math.max(g.s, g._p.s);
  for (const q of g.people) {
    const d = Math.hypot(q.x - van.x, q.z - van.z);
    q.far = d;
    if (q.state === 'home') { if (q.kind === 'waves' ? g.s > q.at - 105 && g.s < q.at : g.s > q.at + 14 && g.s < q.at + 60) { q.state = q.kind; q.t = 0; ev(g, 'late', { i: q.i }); } } else if (q.state === 'waves' || q.state === 'runs') {
      q.t += dt;
      if (q.state === 'runs' || (still && d < P.handReach + 9 && d > 2.6)) { const L = Math.max(0.01, d), go = Math.max(0, Math.min(P.runs * dt * (q.state === 'runs' ? 1 : 0.55), d - 2.4)); q.x += ((van.x - q.x) / L) * go; q.z += ((van.z - q.z) / L) * go; q.yaw = Math.atan2(van.x - q.x, van.z - q.z); q.moving = go > 0; } else q.moving = false;
      if (still && d < 3.4) { q.state = 'hands'; q.t = 0; } else if ((q.state === 'runs' && d > 75) || (q.state === 'runs' && q.t > P.patience) || (q.state === 'waves' && g.s > q.at + 22)) { q.state = 'missed'; q.moving = false; ev(g, 'missedLate', { i: q.i }); }
    } else if (q.state === 'hands') { q.t += dt; q.moving = false; if (d > 5) { q.state = 'missed'; ev(g, 'missedLate', { i: q.i }); } else if (q.t >= P.handS) { q.state = 'glad'; q.t = 0; g.late++; raise(g.streak, 0.5); ev(g, 'lateIn', { got: earn(g, P.late), i: q.i }); } }
  }
}
export function handIn(g, van, dt, P = POST_GAME) {
  if (g.done) return;
  if (g.atOffice && Math.abs(van.speed) < P.still) g.drop += dt;
  if (g.drop < P.dropS) return;
  g.left += g.boxes.filter((b) => !b.done && !b.out).length; g.done = g.t;
  g.timePoints = Math.round(P.timePoints * clamp((P.limitS - g.t) / (P.limitS - P.fastS), 0, 1) * (g.emptied / g.boxes.length)); g.points += g.timePoints; ev(g, 'done', { got: g.timePoints });
}
export const roundClock = (t, P = POST_GAME) => { const m = Math.min(P.clock[1], P.clock[0] + ((P.clock[1] - P.clock[0]) * t) / P.limitS); return `${Math.floor(m / 60)}:${String(Math.floor(m % 60)).padStart(2, '0')}`; };
export const postScore = (g) => Math.round(g.points);

const late = (g) => (g.t > POST_GAME.limitS ? { done: false, fail: 'Twelve o\'clock: the noon dispatch has left, and the letters stay in Davos until the evening.', text: '', progress: 0, target: null, hint: null } : null);
function hint(ctx, g) {
  if (ctx.mode !== 'car') return 'Back into the van';
  if (g.sort) return null;
  const q = g.people.find((o) => o.state === 'waves' || o.state === 'runs' || o.state === 'hands');
  if (q && (q.far ?? 99) < 60) return q.state === 'hands' ? null : q.kind === 'runs' ? 'Somebody is running after you with a letter: wait?' : 'Somebody waves with a letter: stop beside them?';
  const b = g.at;
  if (b) return b.i === POST_GAME.dog.box && g.dog.state === 'guards' ? 'The dog guards the box: hold Space, let go: a biscuit, far enough away' : 'Open the box: Space';
  const n = nextBox(g);
  return n && n.far < 26 && Math.abs(ctx.speed) > 1 ? 'Stop with the sliding door beside the box' : null;
}
export const POST_MISSION = {
  id: 'post-boxes',
  board: 'post-boxes-2', // (another game, a new list: supabase/migrations/20261224170000_outdoor_2.sql)
  rules: 2,
  title: 'Emptying the post boxes',
  intro: 'The late morning round with the yellow van, from the Dischmastrasse through Davos Dorf and along the Promenade to Platz. Stop with the sliding door right beside the box, open it with Space and sort the letters while they come: A for Davos, W for the rest of Switzerland, D for abroad. Watch the postcodes: 7278 is Monstein, 7250 is Klosters. A run of right ones raises the multiplier. One box is guarded by a dog who likes biscuits, and here and there somebody comes running with a last letter. At twelve the dispatch leaves from the post office in Platz.',
  mode: 'car',
  season: null,
  time: 'midday',
  features: ['workVehicle', 'postRound'],
  props: [],
  vehicle: 'postVan',
  colour: '#f5b800',
  icon: 'postbox',
  scoreMode: true,
  scoreUnit: 'pts',
  medals: { gold: 6200, silver: 4200, bronze: 1800 },
  finish: 'Three trays, neatly filled, roll into the dispatch. Tomorrow the letters lie in Zürich, Bern and Basel, and one in Monstein.',
  start: { x: 976.6, z: -667.4, heading: Math.atan2(925.3 - 976.6, -755.1 + 667.4) },
  createState() { return { game: createPost() }; },
  score: (state) => postScore(state.game),
  objectives: [
    {
      id: 'empty', title: 'Empty the post boxes',
      check(ctx, { game: g }) {
        const n = nextBox(g), text = n ? msg('{n} of {of} boxes · next {d}', '{n} von {of} Kästen · nächster {d}', { n: g.emptied, of: g.boxes.length, d: fmtDist(n.far ?? Math.hypot(n.x - ctx.x, n.z - ctx.z)) }) : msg('{n} of {of} boxes', '{n} von {of} Kästen', { n: g.emptied, of: g.boxes.length });
        return late(g) || { done: !n || (g.atOffice && g.emptied > 0 && !g.at && Math.abs(ctx.speed) < 1), progress: g.emptied / g.boxes.length, text, target: n && !g.at && (n.far ?? 99) > 20 ? { x: n.x, z: n.z, r: 1.2 } : null, hint: hint(ctx, g) };
      }
    },
    {
      id: 'drop', title: 'Hand the trays in at the post office',
      check(ctx, { game: g }) {
        handIn(g, ctx, ctx.dt || 0);
        const d = Math.hypot(ctx.x - POST_OFFICE.x, ctx.z - POST_OFFICE.z);
        return late(g) || { done: !!g.done, progress: g.drop / POST_GAME.dropS, text: g.atOffice ? 'The trays go in' : msg('To the post office · {d}', 'Zur Poststelle · {d}', { d: fmtDist(d) }), target: { x: POST_OFFICE.x, z: POST_OFFICE.z, r: POST_OFFICE.r, style: 'pad' }, hint: ctx.mode !== 'car' ? 'Back into the van' : g.atOffice && !g.done ? 'Stand still while the trays go in' : null };
      }
    }
  ],
  summary({ game: g }) {
    return [
      msg('{a} of {of} boxes, {p} stops to the point · {s} letters sorted, {w} wrong, {m} too slow', '{a} von {of} Kästen, {p} Halte auf den Punkt · {s} Briefe sortiert, {w} falsch, {m} zu langsam', { a: g.emptied, of: g.boxes.length, p: g.perfect, s: g.sorted, w: g.wrong, m: g.missed }),
      msg('{l} late letters · {c} knocks · best multiplier ×{b} · time +{t}', '{l} späte Briefe · {c} Rempler · bester Multiplikator ×{b} · Zeit +{t}', { l: g.late, c: g.crashes, b: g.streak.best, t: g.timePoints })
    ];
  }
};
export const POST_MISSIONS = [POST_MISSION];
