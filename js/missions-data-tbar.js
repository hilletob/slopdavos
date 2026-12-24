import { BERGBAHNEN } from './bergbahnen-data.js';
import { msg } from './messages.js';

// js/missions-data-tbar.js
// The attendant of the T-bar Hauptertäli on the Parsenn (js/missions-data.js spreads TBAR_MISSIONS into MISSIONS;
// js/missions-tbar.js has the runtime). No three.js and no DOM in here (tests/missions-tbar.test.mjs works the lift with bots).
// The lift: OSM w51510598, its valley station n658524654 at 2441 m, two to a bar (js/bergbahnen-data.js).
//
// How it goes (the Austrian drag-lift rules «Sicherheitstechnische Bestimmungen für Schlepplifte» 6.2, 6.3 and the attendant's duties
// 3.4 to 3.8; photographs): the rope never waits. The next two stand ready on the level, marked spot, the queue behind rails to the
// side. The hanger comes from behind, overhead, its bar wound up. The attendant takes hold of it as it passes, pulls it down (the
// cord runs out of the spring box) and puts it behind both, the stem between them. The hanger goes on over their heads, the cord
// runs out, tightens, and pulls them off: from there the hanger is always `lead` m ahead of them.
//   the bar      Space held: takes hold of the bar that passes and pulls it down; let go: it sits behind them. Let go before the
//                hanger is over their heads, and the spring draws the bar up their backs and away; held until the cord is tight,
//                and it is torn out of the hand and knocks them over
//   the rope     W and S: stop, slow, normal, quick. Children need it slow. Quick sends more up, but a bar set badly then
//                throws them off on the way
//   the singles  someone alone takes a whole bar: E calls a second one from the singles' line, while one waits there
//   the strap    a strap, a scarf hangs loose: it would catch in the bar. Q points it out, it takes them a moment (nobody plainly
//                not ready is given the bar)
//   the track    somebody has fallen off: stop the rope before the next ones run into them, and on again when they are clear
// Points for every skier up, times a multiplier that grows with every four clean bars; a bar gone up empty takes a step off, a
// fall sets it back. Two and a half minutes of the morning rush.
// The world frame is js/davos-frame.js: x = E − 2782500, z = 1185500 − N; heading = atan2(dx, dz).

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const round1 = (v) => Math.round(v * 10) / 10;
const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(m))} m`);
export const fmtClock = (s) => { const v = Math.max(0, Math.ceil(s)); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; };

// The lift as js/bergbahnen.js runs it: the up rope lies gauge / 2 to the right of the line of supports; the bars pass the
// loading point `LOAD_S` m after the valley station's wheel, on the level stretch, where a bar wound up is still in a hand's reach
export const TBAR_LIFT_ID = 'w51510598';
const lift = BERGBAHNEN.ropeways.find((r) => r.id === TBAR_LIFT_ID);
const [s0, s1] = lift.supports, L = Math.hypot(s1.x - s0.x, s1.z - s0.z);
const ldx = (s1.x - s0.x) / L, ldz = (s1.z - s0.z) / L, lrx = -ldz, lrz = ldx; // up the line, to the right of it
const ROPE_OFFSET = 1.3, LOAD_S = 10.5;
const place = (on, side) => ({ x: round1(s0.x + ldx * (LOAD_S + on) + lrx * (ROPE_OFFSET + side)), z: round1(s0.z + ldz * (LOAD_S + on) + lrz * (ROPE_OFFSET + side)) }); // m up the track from the loading point, m to its right
export const TBAR = {
  length: 150, // s
  notch: [0, 1.9, 3, 4], accel: 1.7, // m/s: stop, slow, normal, quick; m/s²
  spacing: (3 * 3600 * (lift.occupancy || 2)) / (lift.capacity || 1000), // m between two bars (js/bergbahnen.js)
  firstGap: 24, // m the first hanger has to go to the loading point
  // where the hanger is when ... (m past the loading point): the bar can be taken; it can be let go behind them, and best so; the cord is tight
  take: [-3.6, -1.5], sit: [-0.1, 2.3], best: [0.45, 1.55], lead: 3.2, pull: 0.42, // (pull: s to get the bar down)
  tug: 0.22, // s: how softly the spring takes them along
  kidSpeed: 2.3, // m/s: above it children fall
  queue: 6, gate: 4.8, gap: 2.6, glide: 2.5, shuffle: 1.7, clear: 2.2, // parties; m from the gate of the rails to the spot, m between two behind it, m/s in and up the lane; m the last ones must be away
  lane: 2.75, single: 1.5, // m to the right of the track: the pairs' lane, the singles'
  singles: 4, singleEvery: [9, 15], joinS: 1.4, strapS: 1.3, lookS: 0.7, // the singles' line; s to come over, to tuck a strap in, lost over nothing
  fall: { rate: [0, 0.05, 0.22, 0.5], at: [20, 46], dangerS: 3.6, clearS: 3.2 }, // by the rope's notch, for a bar not right on the mark; m up the track; s until the next run into them, s to get off it
  hold: 2.6, // s the lift stands after a strap has caught or somebody was run into
  points: { skier: 10, perfect: 10, single: 8, caught: -30, pile: -60, stop: 20 },
  step: 4, multMax: 5,
  loadS: LOAD_S,
  station: { x: s0.x, z: s0.z }, dir: { x: ldx, z: ldz }, right: { x: lrx, z: lrz }, heading: Math.atan2(ldx, ldz),
  load: place(0, 0),
  spot: { ...place(-2.2, -1.15), r: 2.6 }, // the attendant's, between the two ropes
  hut: { x: round1(s0.x + ldx * 9 - lrx * 5.5), z: round1(s0.z + ldz * 9 - lrz * 5.5) } // on the far side of the down rope
};

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** A party in the lane: 'pair', 'kids', 'single', 'strap' (a pair with something hanging loose) */
function party(g) {
  const r = g.rand(), n = ++g.ids, last = g.lane[g.lane.length - 1];
  let kind = n <= 2 ? 'pair' : r < 0.36 ? 'pair' : r < 0.55 ? 'kids' : r < 0.79 ? 'single' : 'strap';
  if (kind !== 'pair' && last?.kind === kind) kind = 'pair'; // (not the same twice running)
  return { id: n, kind, n: kind === 'single' ? 1 : 2, pos: 0, ready: kind !== 'strap', wait: 0, board: kind === 'pair' && g.rand() < 0.3 };
}
export function createLift(seed = 1) {
  const g = {
    rand: rng(seed), ids: 0, t: 0, s: 0, v: TBAR.notch[2], notch: 2, next: 0, hold: null, loose: [], lane: [], singles: 3, singleT: 6, up: [], fallen: [], tumbled: [],
    skiers: 0, bars: 0, full: 0, perfects: 0, empties: 0, knocks: 0, falls: 0, piles: 0, stops: 0, points: 0, mult: 1, clean: 0, best: 1, busy: 0, held: 0, events: [], done: false
  };
  for (let i = 0; i < TBAR.queue; i++) { const p = party(g); p.pos = laneAt(i); g.lane.push(p); }
  return g;
}
const laneAt = (i) => (i ? TBAR.gate + (i - 1) * TBAR.gap : 0);
export const barS = (i) => TBAR.firstGap + i * TBAR.spacing;
/** Where hanger `i` is: m past the loading point (below zero: still to come) */
export const hangerAt = (g, i = g.next) => g.s - barS(i);
export const frontReady = (g) => g.lane.length > 0 && g.lane[0].pos <= 0.2 && g.busy <= 0;
/** Where a party stands `pos` m of its way before the spot: { on: m up the track, side: m to its right, turn: rad to the right } */
export function lanePlace(pos) {
  const G = TBAR.gate, A = G - 0.5;
  if (pos >= G) return { on: -A - (pos - G), side: TBAR.lane, turn: 0 };
  const k = 1 - Math.max(0, pos) / G;
  return { on: -A * (1 - k), side: TBAR.lane * (1 - k * k * (3 - 2 * k)), turn: -Math.atan((TBAR.lane * 6 * k * (1 - k)) / A) };
}
const say = (g, e) => { g.events.push(e); return e; };
const lose = (g, all) => { g.clean = 0; g.mult = all ? 1 : Math.max(1, g.mult - 1); };

/** The rope a notch quicker (1) or slower (-1) */
export function setRope(g, by) {
  if (g.done || g.held > 0) return;
  const was = g.notch;
  g.notch = clamp(g.notch + by, 0, 3);
  if (g.notch !== was) say(g, { kind: 'rope', notch: g.notch });
}
/** E: a second one from the singles' line for the one standing in front */
export function callSingle(g) {
  const p = g.lane[0];
  if (g.done || !p || g.busy > 0) return null;
  if (p.kind !== 'single' || p.n === 2) return say(g, { kind: 'noPlace' });
  if (g.singles <= 0) return say(g, { kind: 'noSingle' });
  g.singles--; g.busy = TBAR.joinS; p.joining = true;
  return say(g, { kind: 'single' });
}
/** Q: the strap that hangs loose */
export function pointOut(g) {
  const p = g.lane[0];
  if (g.done || !p || g.busy > 0) return null;
  if (p.kind !== 'strap' || p.ready) { g.busy = TBAR.lookS; return say(g, { kind: 'fine' }); }
  g.busy = TBAR.strapS; p.tucking = true;
  return say(g, { kind: 'strap' });
}
/** Space down: the hand takes the bar that passes */
export function takeBar(g) {
  if (g.done || g.hold || g.held > 0) return null;
  if (hangerAt(g) < TBAR.take[0]) return say(g, { kind: 'air' });
  g.hold = { bar: g.next, t: 0 };
  return say(g, { kind: 'take' });
}
// The bar is off by itself: wound up by its spring, swinging (`from`: where it was let go: 'hand', 'back', 'track')
const gone = (g, bar, from, on = 0) => { g.loose.push({ bar, from, on, t: 0 }); };
function empty(g, kind) { g.empties++; lose(g, false); return say(g, { kind, bar: g.next }); }
/** Space up: the bar let go. Behind them as it should be, or not */
export function letGo(g) {
  const o = g.hold;
  if (!o) return null;
  const h = hangerAt(g, o.bar), p = g.lane[0], P = TBAR.points;
  g.hold = null;
  let e;
  if (!frontReady(g)) { gone(g, o.bar, 'hand'); e = empty(g, 'nobody'); }
  else if (o.t < TBAR.pull || h < TBAR.sit[0]) { gone(g, o.bar, o.t < TBAR.pull ? 'hand' : 'back'); e = empty(g, 'slip'); }
  else if (!p.ready || h > TBAR.sit[1] || (p.kind === 'kids' && g.v > TBAR.kidSpeed)) {
    gone(g, o.bar, 'back'); g.lane.shift(); lose(g, true); g.knocks++; g.tumbled.push({ ...p, t: 0 });
    if (!p.ready) { g.points = Math.max(0, g.points + P.caught); g.held = TBAR.hold; e = say(g, { kind: 'caught', points: P.caught }); }
    else { g.busy = 1.8; e = say(g, { kind: 'knock', why: h > TBAR.sit[1] ? 'late' : 'fast' }); }
  } else {
    const perfect = h >= TBAR.best[0] && h <= TBAR.best[1];
    g.lane.shift();
    let pts = p.n * P.skier + (perfect ? P.perfect : 0) + (p.kind === 'single' && p.n === 2 ? P.single : 0);
    pts *= g.mult; g.points += pts; g.skiers += p.n; g.bars++; if (p.n === 2) g.full++; if (perfect) g.perfects++;
    if (++g.clean % TBAR.step === 0 && g.mult < TBAR.multMax) { g.mult++; g.best = Math.max(g.best, g.mult); }
    const F = TBAR.fall, falls = !perfect && g.rand() < F.rate[Math.max(1, g.notch)];
    g.up.push({ id: p.id, kind: p.kind, n: p.n, board: p.board, bar: o.bar, p: 0, v: 0, off: false, t: 0, fallAt: falls ? F.at[0] + g.rand() * (F.at[1] - F.at[0]) : null });
    e = say(g, { kind: perfect ? 'perfect' : 'good', points: pts, n: p.n, mult: g.mult });
  }
  g.next++;
  return e;
}

export function stepLift(g, dt) {
  if (g.done || dt <= 0) return g;
  g.t += dt; g.busy = Math.max(0, g.busy - dt);
  if (g.held > 0) { g.held -= dt; g.v = Math.max(0, g.v - 6 * dt); if (g.held <= 0) say(g, { kind: 'again' }); } else { const want = TBAR.notch[g.notch]; g.v += clamp(want - g.v, -TBAR.accel * 2.2 * dt, TBAR.accel * dt); }
  g.s += g.v * dt;
  // the bar in the hand; the cord tight before it is let go tears it out
  if (g.hold) { g.hold.t += dt; if (hangerAt(g, g.hold.bar) >= TBAR.lead) letGo(g); }
  // one nobody takes passes overhead, wound up
  else if (hangerAt(g) > TBAR.take[1]) { empty(g, 'empty'); g.next++; }
  for (const l of g.loose) l.t += dt;
  g.loose = g.loose.filter((l) => l.t < 4);
  // those with a bar behind them stand until the cord is tight; then its spring takes them along
  for (const u of g.up) {
    const room = hangerAt(g, u.bar) - TBAR.lead - u.p;
    if (!u.off) { if (room < 0) continue; u.off = true; say(g, { kind: 'off' }); }
    u.t += dt; u.v += (g.v - u.v) * (1 - Math.exp(-dt / TBAR.tug));
    u.p += Math.min(Math.max(0, room), u.v * dt + Math.max(0, room) * (1 - Math.exp(-dt * 0.9)));
  }
  // the next ones move up; the front ones glide in when the last are away; the singles' line fills again
  const front = g.lane[0];
  if (front && g.busy <= 0) { if (front.joining) { front.joining = false; front.n = 2; } if (front.tucking) { front.tucking = false; front.ready = true; } }
  const away = !g.tumbled.some((q) => q.t < 1.6) && !g.up.some((u) => u.p < TBAR.clear);
  g.lane.forEach((p, i) => { const to = i ? laneAt(i) : away || p.pos < TBAR.gate - 0.3 ? 0 : TBAR.gate; p.pos = Math.max(Math.min(to, p.pos), p.pos - (i ? TBAR.shuffle : TBAR.glide) * dt); });
  while (g.lane.length < TBAR.queue) { const p = party(g); p.pos = Math.max((g.lane[g.lane.length - 1]?.pos ?? 0) + TBAR.gap, laneAt(TBAR.queue)); g.lane.push(p); }
  if ((g.singleT -= dt) <= 0) { g.singles = Math.min(TBAR.singles, g.singles + 1); const [a, b] = TBAR.singleEvery; g.singleT = a + g.rand() * (b - a); }
  for (const q of g.tumbled) q.t += dt;
  g.tumbled = g.tumbled.filter((q) => q.t < 3.2);
  // on the track: who falls off, and whether the rope stands before the next are there
  const F = TBAR.fall;
  for (const u of g.up) if (u.fallAt !== null && !u.fell && u.p >= u.fallAt) { u.fell = true; gone(g, u.bar, 'track', u.p); g.falls++; g.fallen.push({ id: u.id, kind: u.kind, n: u.n, on: u.fallAt, t: 0, off: 0, stopped: false }); say(g, { kind: 'fallen' }); }
  for (const f of g.fallen) {
    if (f.off > 0) { f.off += dt; continue; }
    if (g.v < 0.35) { f.t += dt * 0; f.clear = (f.clear || 0) + dt; f.stopped = true; if (f.clear >= F.clearS) { f.off = dt; g.stops++; g.points += TBAR.points.stop * g.mult; say(g, { kind: 'clear', points: TBAR.points.stop * g.mult }); } } else if ((f.t += dt) >= F.dangerS) { f.off = dt; g.piles++; lose(g, true); g.points = Math.max(0, g.points + TBAR.points.pile); g.held = TBAR.hold; say(g, { kind: 'pile', points: TBAR.points.pile }); }
  }
  g.fallen = g.fallen.filter((f) => f.off < 2.5);
  g.up = g.up.filter((u) => !u.fell && u.p < 420);
  if (g.t >= TBAR.length) { g.done = true; say(g, { kind: 'done' }); }
  return g;
}
/** Somebody lies on the track now: { left: s until the next run into them, stopped } or null */
export const danger = (g) => { const f = g.fallen.find((q) => q.off === 0); return f ? { left: TBAR.fall.dangerS - f.t, clear: (f.clear || 0) / TBAR.fall.clearS, stopped: g.v < 0.35 } : null; };
/** What the party in front needs now: 'slow', 'single', 'strap', 'stop' (the track) or null */
export function need(g) {
  if (danger(g)) return 'stop';
  const p = g.lane[0];
  if (!p) return null;
  if (p.kind === 'kids' && TBAR.notch[g.notch] > TBAR.kidSpeed) return 'slow';
  if (p.kind === 'single' && p.n === 1 && !p.joining && g.singles > 0) return 'single';
  if (p.kind === 'strap' && !p.ready && !p.tucking) return 'strap';
  return null;
}

// --- The Ländler -------------------------------------------------------------------------------------------------------
// A short Swiss Ländler in G, 3/4, the form AABB: the Schwyzerörgeli (accordion) has the tune, the clarinet joins a third
// below on the repeats, the bass and the chords go oom-pah-pah. js/missions-tbar.js synthesises it.
const CHORD_TONES = { G: [7, 11, 2], C: [0, 4, 7], D: [2, 6, 9, 0] }; // pitch classes (D: D7)
const CHORD_BASS = { G: 43, C: 48, D: 38 }; // MIDI: the bass note of each chord
export const LAENDLER_TEMPO = 150; // crotchets a minute
const LAENDLER_A = [
  ['G', 'B4:.5 D5:.5 G5:1 D5:.5 B4:.5'],
  ['G', 'D5:.5 B4:.5 A4:.5 B4:.5 G4:1'],
  ['D', 'A4:.5 C5:.5 F#5:1 E5:.5 D5:.5'],
  ['D', 'C5:.5 D5:.5 A4:1 F#4:1'],
  ['D', 'A4:.5 D5:.5 F#5:.5 A5:.5 F#5:.5 D5:.5'],
  ['D', 'C5:.5 A4:.5 D5:.5 C5:.5 A4:1'],
  ['G', 'B4:.5 G5:.5 F#5:.5 E5:.5 D5:.5 B4:.5'],
  ['G', 'G4:1 G5:1 -:1']
];
const LAENDLER_B = [
  ['C', 'E5:.5 G5:.5 C6:1 G5:.5 E5:.5'],
  ['C', 'E5:.5 F5:.5 E5:.5 D5:.5 C5:1'],
  ['G', 'D5:.5 G5:.5 B5:1 G5:.5 D5:.5'],
  ['G', 'D5:.5 E5:.5 D5:.5 C5:.5 B4:1'],
  ['D', 'A4:.5 D5:.5 F#5:1 A5:.5 F#5:.5'],
  ['D', 'F#5:.5 G5:.5 F#5:.5 E5:.5 D5:1'],
  ['G', 'B4:.5 D5:.5 G5:.5 F#5:.5 E5:.5 D5:.5'],
  ['G', 'G5:1 D5:.5 B4:.5 G4:1']
];
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** 'F#5' → MIDI */
export function noteMidi(name) {
  const m = /^([A-G])(#?)(\d)$/.exec(name);
  return m ? (Number(m[3]) + 1) * 12 + SEMI[m[1]] + (m[2] ? 1 : 0) : null;
}
export const midiHz = (m) => 440 * 2 ** ((m - 69) / 12);
const G_MAJOR = [7, 9, 11, 0, 2, 4, 6];
/** The diatonic third below in G major */
export function thirdBelow(midi) {
  const i = G_MAJOR.indexOf(((midi % 12) + 12) % 12);
  if (i < 0) return midi - 3;
  const pc = G_MAJOR[(i + 5) % 7];
  return midi - (((midi % 12) - pc + 12) % 12);
}
const parseBar = ([chord, tune], clarinet) => ({
  chord, bass: CHORD_BASS[chord], tones: CHORD_TONES[chord], clarinet,
  notes: tune.split(' ').map((n) => { const [name, beats] = n.split(':'); return { midi: name === '-' ? null : noteMidi(name), beats: Number(beats) }; })
});
/** The whole loop, bar by bar: { chord, bass, tones, clarinet, notes: [{ midi | null, beats }] } */
export const LAENDLER = [
  ...LAENDLER_A.map((b) => parseBar(b, false)), ...LAENDLER_A.map((b) => parseBar(b, true)),
  ...LAENDLER_B.map((b) => parseBar(b, false)), ...LAENDLER_B.map((b) => parseBar(b, true))
];
/** Reduced by distance from the hut (m): 1 beside it, silent past 220 m */
export const laendlerLevel = (d) => { const k = clamp(1 - d / 220, 0, 1); return k * k; };

// --- Words ------------------------------------------------------------------------------------------------------------------------
export const PARTY_TEXT = { pair: 'Two', kids: 'Children: slow', single: 'Alone: call one (E)', strap: 'Loose strap (Q)' };
export const ROPE_TEXT = ['Stop', 'Slow', 'Normal', 'Quick'];
export const TBAR_TEXT = {
  up: (e) => (e.kind === 'perfect' ? msg('Sits perfectly  +{p}', 'Sitzt perfekt  +{p}', { p: e.points }) : msg('Up they go  +{p}', 'Hinauf  +{p}', { p: e.points })),
  minus: (e) => (e.kind === 'caught' ? msg('The strap caught in the bar!  {p}', 'Der Riemen hat sich im Bügel verfangen!  {p}', { p: e.points }) : msg('They ran into the fallen!  {p}', 'Sie sind in die Gestürzten gefahren!  {p}', { p: e.points })),
  clear: (e) => msg('The track is clear, on again (W)  +{p}', 'Die Spur ist frei, weiter (W)  +{p}', { p: e.points })
};
const NEED = { stop: 'Fallen on the track: stop the rope (S)', slow: 'Children: rope slower (S)', single: 'One alone: call a second (E)', strap: 'A strap hangs loose: point it out (Q)' };

export const TBAR_MISSION = {
  id: 'tbar-attendant',
  rules: 2, // (points; it counted the skiers)
  board: 'tbar-attendant-2',
  title: 'Lift attendant at the Hauptertäli',
  intro: 'A sunny day on the Parsenn, and the lift hut\'s radio plays a Ländler. You are the attendant of the Hauptertäli T-bar. The hanger comes from behind, its bar wound up. Hold Space as it passes: you take the bar and pull it down behind the two on the spot. Let go when the hanger is over their heads, before the cord is tight. The rope is yours too: W quicker, S slower, down to a stop. Children need it slow. Whoever stands there alone gets a second one from the singles\' line (E), and a strap that hangs loose has to be tucked in first (Q). If somebody falls off on the track, stop the rope before the next ones run into them. Every four clean bars raise the multiplier. Two and a half minutes.',
  mode: 'person',
  season: 'winter',
  time: 'midday',
  features: ['tbarAttendant'],
  scoreMode: true,
  medals: { gold: 1850, silver: 950, bronze: 450 },
  colour: '#2a8fd8',
  icon: 'tbar',
  finish: 'The lunch break: the lane is empty, the Ländler plays on.',
  start: { x: round1(TBAR.spot.x + lrx * 9 + ldx * 13), z: round1(TBAR.spot.z + lrz * 9 + ldz * 13), heading: Math.atan2(-lrx * 9 - ldx * 13, -lrz * 9 - ldz * 13) },
  props: [],
  createState() { return { game: null }; },
  score: (state) => state.game?.points ?? 0,
  summary(state) {
    const g = state.game;
    return g ? [msg('{a} skiers up on {b} bars · {c} set perfectly · best multiplier ×{x}', '{a} Skifahrer oben an {b} Bügeln · {c} perfekt gesetzt · bester Faktor ×{x}', { a: g.skiers, b: g.bars, c: g.perfects, x: g.best }),
      msg('{a} knocked over · {b} empty bars · {c} falls on the track, {d} in time', '{a} umgeworfen · {b} leere Bügel · {c} Stürze auf der Spur, {d} rechtzeitig angehalten', { a: g.knocks, b: g.empties, c: g.falls, d: g.stops })] : [];
  },
  objectives: [
    { id: 'walk', title: 'Go to the loading point', check(ctx) { const S = TBAR.spot, d = Math.hypot(ctx.x - S.x, ctx.z - S.z); return { done: d < S.r, progress: null, text: msg('{d} to the loading point', '{d} bis zur Einstiegsstelle', { d: fmtDist(d) }), target: { ...S, style: 'plain' }, hint: null }; } },
    {
      id: 'operate', title: 'Send them up (2:30)',
      check(_ctx, state) {
        const g = state.game;
        if (!g) return { done: false, progress: 0, text: 'The lift is starting …', target: null, hint: null };
        const n = need(g);
        return { done: g.done, progress: g.t / TBAR.length, text: msg('{n} skiers up · {clock}', '{n} Skifahrer oben · {clock}', { n: g.skiers, clock: fmtClock(TBAR.length - g.t) }), target: null, hint: n ? NEED[n] : null };
      }
    }
  ]
};
export const TBAR_MISSIONS = [TBAR_MISSION];
