import { DAVOS_DATA } from './davos-geodata.js';
import { linePoint, makeLine, projectOnLine } from './missions-data-sport.js';
import { msg } from './messages.js';

// js/missions-data-loipe.js
// The night shift on the Dischma Loipe (js/missions-data.js spreads LOIPE_MISSIONS into MISSIONS; js/missions-loipe.js has the
// runtime). No three.js and no DOM in here (tests/missions-loipe.test.mjs grooms it with bots).
//
// The trail: the «Dischmatal Warm-Up» (OSM w1034080622), 1.9 km of classic and skating track from the mouth of the Dischma up
// to the Dischmabach's first bend and round it. Where it crosses the farm tracks is OSM's as well (w75117206, the Dischmaweg
// twice, w1295683239), and so is the hairpin at 1.5 km. Which stretches are icy, which are soft, and who is still out on skis is
// made up. So are the figures for the pace: there is no published one; a groomer of this kind does 25 km/h at most.
//
// What makes a good trail, ten metres at a time:
//   the line     the middle of the snowcat on the middle of the trail
//   the pace     the tiller needs time to break the snow: on ice go slowly, on soft snow it may run
//   the tiller   down (F), but up over the farm tracks: its teeth on gravel are the end of them. It takes a second and a half
//   the setter   its two plates press the classic tracks (T); up in the hairpin, no skier stays in a track that turns so tightly
//   the skiers   still out in the dark: pass them at a walking pace
// Points for every ten metres by how good they are, times a multiplier that grows with six good ones in a row.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const LOIPE_ID = 'dischma-loipe';
export const TRAIL_ID = 'w1034080622';
const trail = DAVOS_DATA.loipen.find((l) => l.id === TRAIL_ID);
export const TRAIL = makeLine(trail.pts);
export const LOIPE = {
  cell: 10, back: 3.3, // m of trail judged at a time; the tiller behind the snowcat's middle (js/groom-map.js)
  line: { good: 0.7, none: 2.6 }, // m off the middle: still right, worth nothing
  pace: { ice: [9, 14], soft: [18, 25], plain: [14, 21] }, fade: 6, // km/h by the snow; km/h outside it until it is worth nothing
  crossHalf: 4.5, // m either side of a farm track's middle where the tiller has to be up
  walk: 8, wide: 9, // km/h past a skier, m round them
  points: { cell: 10, track: 4, gravel: -150, scare: -150, cross: 60, pass: 60, minute: 90 },
  good: 0.78, step: 6, multMax: 5,
  parS: 430, limitS: 900
};
/** The farm tracks: s of their middles, how wide they are taken together */
export const CROSSINGS = [{ s: 269, w: 0 }, { s: 1310, w: 0 }, { s: 1449.5, w: 8.5 }, { s: 1743, w: 0 }];
/** The hairpin at the turning place: no classic track */
export const BEND = [1492, 1612];
/** The snow along the way */
export const SNOW = [{ from: 340, to: 480, kind: 'ice' }, { from: 620, to: 780, kind: 'soft' }, { from: 960, to: 1100, kind: 'ice' }, { from: 1160, to: 1270, kind: 'soft' }, { from: 1640, to: 1725, kind: 'ice' }];
/** The late skiers: s, the side they stand on (+ to the left of the way) */
export const SKIERS = [{ s: 545, side: 1 }, { s: 885, side: -1 }, { s: 1380, side: 1 }, { s: 1800, side: -1 }];

export const snowAt = (s) => SNOW.find((z) => s >= z.from && s < z.to)?.kind || 'plain';
export const inBend = (s) => s >= BEND[0] && s < BEND[1];
export const crossingAt = (s, m = 0) => CROSSINGS.find((c) => Math.abs(s - c.s) <= LOIPE.crossHalf + c.w + m) || null;

/** The tiller's place behind the snowcat */
export const tillerOf = (cat) => ({ x: cat.x - Math.sin(cat.heading) * LOIPE.back, z: cat.z - Math.cos(cat.heading) * LOIPE.back });
/** m to the left (+) or right (-) of the trail's middle at s */
export function sideOf(x, z, s) { const p = linePoint(TRAIL, s); return (x - p.x) * p.dz - (z - p.z) * p.dx; }

export function createShift() {
  const n = Math.ceil(TRAIL.length / LOIPE.cell);
  return {
    t: 0, s: 0, front: 0, off: 0, kmh: 0, cells: Array.from({ length: n }, (_, i) => ({ s: (i + 0.5) * LOIPE.cell, q: 0, n: 0, setter: 0, done: false, points: 0, grade: null })),
    points: 0, mult: 1, run: 0, best: 1, good: 0, judged: 0, tracks: 0,
    crossings: CROSSINGS.map(() => ({ hit: false, done: false })), skiers: SKIERS.map((o) => ({ ...o, aside: 0, seen: false, scared: false, done: false })),
    events: [], done: false, at: -1, why: null
  };
}
const say = (g, e) => g.events.push(e);
const lose = (g) => { g.run = 0; g.mult = 1; };
/** How good the tiller's work is now (0..1) and what is wrong with it: 'line' | 'fast' | 'slow' | 'tiller' | null */
export function judgeNow(g, cat) {
  if (!cat.tiller) return { q: 0, why: 'tiller' };
  const L = LOIPE.line, a = Math.abs(g.off), line = a <= L.good ? 1 : clamp(1 - (a - L.good) / (L.none - L.good), 0, 1);
  const [lo, hi] = LOIPE.pace[snowAt(g.s)], over = g.kmh > hi ? g.kmh - hi : g.kmh < lo ? lo - g.kmh : 0, pace = clamp(1 - over / LOIPE.fade, 0, 1);
  return { q: line * pace, why: line < 0.8 && line <= pace ? 'line' : pace < 0.8 ? (g.kmh > hi ? 'fast' : 'slow') : null };
}
function close(g, i) {
  const c = g.cells[i];
  if (!c || c.done) return;
  c.done = true; g.judged++;
  // (over a farm track nothing is to be groomed: it neither counts nor breaks the row)
  if (crossingAt(c.s, 5.5)) { c.grade = 'cross'; return; }
  const q = c.n ? c.q / c.n : 0, track = c.n > 0 && c.setter / c.n > 0.6, bend = inBend(c.s);
  c.grade = q >= LOIPE.good ? 'good' : q > 0.35 ? 'fair' : 'bad';
  c.points = Math.round((LOIPE.points.cell * q + (bend ? (track ? -LOIPE.points.track : 0) : track ? LOIPE.points.track * q : 0)) * g.mult);
  g.points = Math.max(0, g.points + c.points);
  if (track && !bend) g.tracks++;
  if (c.grade === 'good') {
    g.good++;
    if (++g.run % LOIPE.step === 0 && g.mult < LOIPE.multMax) { g.mult++; g.best = Math.max(g.best, g.mult); say(g, { kind: 'mult', mult: g.mult }); }
  } else if (c.grade === 'bad') { if (g.mult > 1) say(g, { kind: 'broken' }); lose(g); } else g.run = 0;
}
/**
 * One frame. `cat`: { x, z, heading, speed (m/s), tiller (down on the snow), setter (its plates down) }
 */
export function stepShift(g, cat, dt) {
  if (g.done || dt <= 0) return g;
  g.t += dt; g.kmh = Math.abs(cat.speed) * 3.6;
  const t = tillerOf(cat), p = projectOnLine(TRAIL, t.x, t.z, g.s - 14, g.s + 26), far = projectOnLine(TRAIL, cat.x, cat.z, g.s - 14, g.s + 34);
  g.front = far.s;
  if (p.d < 14 && p.s > g.s) g.s = p.s;
  g.off = sideOf(t.x, t.z, g.s); g.away = p.d;
  const i = Math.min(g.cells.length - 1, Math.floor(g.s / LOIPE.cell));
  if (i !== g.at) { for (let k = Math.max(0, g.at); k < i; k++) close(g, k); g.at = i; }
  const now = judgeNow(g, cat), c = g.cells[i];
  g.why = now.why; g.q = now.q;
  if (cat.speed > 0.4 && !c.done) { c.q += now.q * dt; c.n += dt; if (cat.setter && cat.tiller) c.setter += dt; }
  // the farm tracks
  CROSSINGS.forEach((x, k) => {
    const st = g.crossings[k], half = LOIPE.crossHalf + x.w;
    if (st.done) return;
    if (!st.hit && cat.tiller && Math.abs(g.s - x.s) < half - 1.2 && p.d < 6) { st.hit = true; lose(g); g.points = Math.max(0, g.points + LOIPE.points.gravel); say(g, { kind: 'gravel', points: LOIPE.points.gravel }); }
    if (g.s > x.s + half) { st.done = true; if (!st.hit) { const pts = LOIPE.points.cross * g.mult; g.points += pts; say(g, { kind: 'cross', points: pts }); } }
  });
  // the late skiers: they step aside for a slow machine; past a fast one they jump
  for (const o of g.skiers) {
    if (o.done) continue;
    const q = linePoint(TRAIL, o.s), d = Math.hypot(cat.x - q.x, cat.z - q.z);
    if (d < 45 && !o.seen) { o.seen = true; say(g, { kind: 'skier' }); }
    if (d < 26) o.aside = Math.min(1, o.aside + dt * 0.5);
    if (!o.scared && d < LOIPE.wide && g.kmh > LOIPE.walk) { o.scared = true; lose(g); g.points = Math.max(0, g.points + LOIPE.points.scare); say(g, { kind: 'scare', points: LOIPE.points.scare }); }
    if (g.front > o.s + LOIPE.wide) { o.done = true; if (!o.scared) { const pts = LOIPE.points.pass * g.mult; g.points += pts; say(g, { kind: 'pass', points: pts }); } }
  }
  if (g.front >= TRAIL.length - 1.5 || g.t >= LOIPE.limitS) {
    for (let k = Math.max(0, g.at); k < g.cells.length; k++) if (g.front >= TRAIL.length - 1.5 && k <= i) close(g, k);
    g.done = true; g.bonus = g.t < LOIPE.parS ? Math.round(((LOIPE.parS - g.t) / 60) * LOIPE.points.minute) : 0; g.points += g.bonus;
    say(g, { kind: 'done' });
  }
  return g;
}
/** What comes next along the way: [{ kind: 'cross' | 'bend' | 'bendEnd' | 'ice' | 'soft' | 'skier', d }], the nearest first; `cat` ahead of the tiller */
export function ahead(g, n = 2, far = 130) {
  const out = [], add = (kind, s) => { const d = s - g.front; if (d > -2 && d < far) out.push({ kind, d: Math.max(0, d) }); };
  for (const c of CROSSINGS) add('cross', c.s - LOIPE.crossHalf - c.w);
  add('bend', BEND[0]); add('bendEnd', BEND[1]);
  for (const z of SNOW) add(z.kind, z.from);
  for (const o of g.skiers) if (!o.done) add('skier', o.s - LOIPE.wide);
  return out.sort((a, b) => a.d - b.d).slice(0, n);
}
/** What the driver has to do right now, or null: a word of js/i18n.js */
export function orderNow(g, cat) {
  const near = crossingAt(g.s + 7, 0) || crossingAt(g.s, 0);
  if (near && cat.tiller) return 'Tiller up (F): a farm track';
  const o = g.skiers.find((q) => !q.done && Math.abs(q.s - g.front) < 24);
  if (o && g.kmh > LOIPE.walk) return 'A skier on the trail: walking pace';
  if (!near && !cat.tiller) return inBend(g.s) ? 'Tiller down (F)' : 'Tiller and setter down (T)';
  if (inBend(g.s + 4) && cat.setter) return 'Hairpin: track setter up (T)';
  if (!inBend(g.s) && !inBend(g.s + 12) && !near && cat.tiller && !cat.setter) return 'Track setter down (T)';
  if (g.away > 5) return 'Back onto the trail';
  return g.why === 'fast' ? (snowAt(g.s) === 'ice' ? 'Ice: slower' : 'Too fast: the snow comes out rough') : g.why === 'line' ? (g.off > 0 ? 'Further to the right' : 'Further to the left') : null;
}

// --- Words and the mission ------------------------------------------------------------------------------------------------------------
export const AHEAD_TEXT = { cross: 'Farm track: tiller up (F)', bend: 'Hairpin: setter up (T)', bendEnd: 'Straight on: setter down (T)', ice: 'Ice: slowly', soft: 'Soft snow: let it run', skier: 'A skier on the trail' };
export const LOIPE_TEXT = {
  gravel: (e) => msg('The tiller in the gravel!  {p}', 'Die Fräse im Schotter!  {p}', { p: e.points }),
  scare: (e) => msg('Too fast past the skier!  {p}', 'Zu schnell am Langläufer vorbei!  {p}', { p: e.points }),
  cross: (e) => msg('Clean over the farm track  +{p}', 'Sauber über den Feldweg  +{p}', { p: e.points }),
  pass: (e) => msg('The skier waves his thanks  +{p}', 'Der Langläufer winkt dankend  +{p}', { p: e.points })
};
const catOf = (ctx) => ({ x: ctx.x, z: ctx.z, heading: ctx.heading, speed: ctx.speed, tiller: !ctx.tillerRaised && ctx.tillerLift < 0.06, setter: !ctx.setterRaised });
const START = (() => { const p = linePoint(TRAIL, 0), h = Math.atan2(p.dx, p.dz); return { x: p.x - Math.sin(h) * 6, z: p.z - Math.cos(h) * 6, heading: h }; })();
const step = (id, title, goal) => ({
  id, title,
  check(ctx, state) {
    const g = state.game, cat = state.cat || catOf(ctx);
    const text = msg('{d} of {len} m · {n} of {of} parts good', '{d} von {len} m · {n} von {of} Abschnitten gut', { d: Math.round(g.s), len: Math.round(TRAIL.length), n: g.good, of: g.judged });
    return { done: g.s >= goal || g.done, progress: clamp(g.s / TRAIL.length, 0, 1), text, target: g.away > 12 ? { x: linePoint(TRAIL, g.s + 10).x, z: linePoint(TRAIL, g.s + 10).z } : null, hint: g.t > 0 ? orderNow(g, cat) : 'Tiller and setter down (T)' };
  }
});
export const LOIPE_MISSION = {
  id: LOIPE_ID,
  rules: 2, // (points for the work; it was judged by time)
  board: 'dischma-loipe-2',
  title: 'Night shift on the Dischma trail',
  intro: 'The night shift is calling: 1.9 km of cross-country trail in the Dischma valley want fresh corduroy by the morning. Drive the snowcat along the middle of the trail with the tiller and the track setter down: T lowers both. The pace makes the snow: slowly on ice, quicker where it is soft. Lift the tiller over the farm tracks (F), or its teeth end up in the gravel; it takes a second and a half. In the hairpin the track setter goes up (T). And somebody is still out there with a headlamp: pass at a walking pace. Every ten metres count, and six good ones in a row raise the multiplier.',
  mode: 'snowcat',
  season: 'winter',
  time: 'twilight',
  features: ['loipeShift'],
  scoreMode: true,
  score: (state) => state.game.points,
  medals: { gold: 7800, silver: 5700, bronze: 2500 },
  colour: '#ff8a3d',
  icon: 'snowcat',
  finish: 'The corduroy is down, the tracks are pressed, and nobody will have been here before the first skier of the morning.',
  start: START,
  props: [],
  createState() { return { game: createShift(), cat: null }; },
  update(ctx, state) { if (ctx.mode !== 'snowcat' || !(ctx.t > 0)) return; state.cat = catOf(ctx); stepShift(state.game, state.cat, Math.min(ctx.dt || 0, 0.1)); },
  summary(state) {
    const g = state.game;
    return [msg('{n} of {of} parts good · best multiplier ×{x} · {c} of {cs} farm tracks clean · {k} of {ks} skiers passed slowly', '{n} von {of} Abschnitten gut · bester Faktor ×{x} · {c} von {cs} Feldwegen sauber · {k} von {ks} Langläufern langsam passiert',
      { n: g.good, of: g.judged, x: g.best, c: g.crossings.filter((q) => q.done && !q.hit).length, cs: CROSSINGS.length, k: g.skiers.filter((q) => q.done && !q.scared).length, ks: SKIERS.length })]
      .concat(g.bonus ? [msg('Quick work +{n}', 'Zügige Arbeit +{n}', { n: g.bonus })] : []);
  },
  objectives: [step('valley', 'To the Dischmaweg', CROSSINGS[1].s), step('end', 'Round the hairpin to the end', Infinity)]
};
export const LOIPE_MISSIONS = [LOIPE_MISSION];
