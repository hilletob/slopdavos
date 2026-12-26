import { EISBAHN, EISSTADION } from './landmark-buildings-data.js';
import { createMatch, matchHint, matchLead, matchLine, matchSummary, roundedRink } from './missions-data-hockey.js';
import { msg } from './messages.js';

// js/missions-data-ice.js
// The ice missions (js/missions-data.js lists them in MISSIONS; js/missions-ice.js has their runtime: the rink in
// the Eisstadion): the HCD's match in the Eisstadion, and what the other missions on the ice share: the 400 m track's geometry
// (js/missions-data-skating.js races on it; the curling has js/missions-data-curling.js). No three.js and no DOM in here (tests/missions-ice.test.mjs plays them on plain objects).
// (no import from js/missions-data.js: it imports this module, the cycle would hand us its consts uninitialised)

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** A small seeded random generator (mulberry32): the goalie's reactions repeat for the same seed */
export function seededRandom(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// =====================================================================================================================
// The 400 m track (Natureisbahn, js/landmark-buildings-data.js EISBAHN.track: the ice's outline, a stadium shape round
// a spine of 2 × `half` along u). The lanes: the inner kerb INNER m from the spine (the summer track's kerb), the outer
// edge of the outer lane OUTER (its six lanes); the 400 m are measured on LINE (2 · 81.6 m straights + 2 π · 37.69 m
// = 400 m: the Davos track is short, its lane 1 ~395 m). Counter-clockwise, as raced: along +u on the +v side (the
// infield on the skater's left).
export const TRACK = EISBAHN.track;
const LINE = (400 - 4 * TRACK.half) / (2 * Math.PI);
export const TRACK_LANES = { inner: 36.57, divider: 40.23, outer: 43.89, line: LINE, cut: 34.0, ice: TRACK.r };
export const LAP_LENGTH = 2 * (2 * TRACK.half) + 2 * Math.PI * TRACK_LANES.line;

export const trackLocal = (x, z, t = TRACK) => {
  const dx = x - t.x, dz = z - t.z;
  return { a: dx * t.ux + dz * t.uz, b: dx * -t.uz + dz * t.ux };
};
export const trackWorld = (a, b, t = TRACK) => ({ x: t.x + t.ux * a - t.uz * b, z: t.z + t.uz * a + t.ux * b });

/** The distance (m) of (x, z) from the track's spine: 0 in the middle of the infield, LINE on the measured line */
export function spineDistance(x, z, t = TRACK) {
  const { a, b } = trackLocal(x, z, t);
  const over = Math.abs(a) - t.half;
  return over <= 0 ? Math.abs(b) : Math.hypot(over, b);
}

/** Where (x, z) lies along the lap: 0..LAP_LENGTH m on the measured line, from the start (the beginning of the
 *  straight on the +v side), counter-clockwise */
export function trackParam(x, z, t = TRACK, R = TRACK_LANES.line) {
  const { a, b } = trackLocal(x, z, t);
  const S = 2 * t.half, C = Math.PI * R;
  if (a >= -t.half && a <= t.half) return b >= 0 ? a + t.half : S + C + (t.half - a);
  if (a > t.half) { const th = Math.atan2(b, a - t.half); return S + clamp(Math.PI / 2 - th, 0, Math.PI) * R; }
  const ph = Math.atan2(b, a + t.half);
  let arc = (-Math.PI / 2 - ph) % (2 * Math.PI);
  if (arc < 0) arc += 2 * Math.PI;
  return 2 * S + C + Math.min(arc, Math.PI) * R;
}

/** The point at `s` m along the measured line (and `off` m outwards of it), with the heading of the race there */
export function trackPoint(s, off = 0, t = TRACK, R = TRACK_LANES.line) {
  const S = 2 * t.half, C = Math.PI * R, L = 2 * S + 2 * C;
  s = ((s % L) + L) % L;
  const r = R + off;
  let a, b, da, db; // local position and direction
  if (s < S) { a = -t.half + s; b = r; da = 1; db = 0; }
  else if (s < S + C) { const th = Math.PI / 2 - (s - S) / R; a = t.half + Math.cos(th) * r; b = Math.sin(th) * r; da = Math.sin(th); db = -Math.cos(th); }
  else if (s < 2 * S + C) { a = t.half - (s - S - C); b = -r; da = -1; db = 0; }
  else { const ph = -Math.PI / 2 - (s - 2 * S - C) / R; a = -t.half + Math.cos(ph) * r; b = Math.sin(ph) * r; da = Math.sin(ph); db = -Math.cos(ph); }
  const p = trackWorld(a, b, t);
  const dx = t.ux * da - t.uz * db, dz = t.uz * da + t.ux * db;
  return { x: p.x, z: p.z, heading: Math.atan2(dx, dz) };
}

// =====================================================================================================================
// The HC Davos' match in the Eisstadion: three periods of a minute against the ZSC Lions, five against five; the game
// itself is js/missions-data-hockey.js, the rink's place is here
// The rink (60 × 30 m, corners 8.5 m) inside the arena under its roof, the long axis along the main ridge (WNW-ESE,
// js/landmark-buildings-data.js EISSTADION.kinks), centred under the apex; the goal at the ESE end. Local frame: x
// along the axis from the centre spot (the goal line at +GOAL_X), y across (to the right of a skater facing the goal).
const RIDGE = EISSTADION.kinks;
const RIDGE_L = Math.hypot(RIDGE[1][0] - RIDGE[0][0], RIDGE[1][1] - RIDGE[0][1]);
export const RINK = {
  x: EISSTADION.apex.x, z: EISSTADION.apex.z,
  ux: (RIDGE[1][0] - RIDGE[0][0]) / RIDGE_L, uz: (RIDGE[1][1] - RIDGE[0][1]) / RIDGE_L,
  halfL: 30, halfW: 15, corner: 8.5
};
export const HOCKEY = {
  goalX: 26, // the goal line, 4 m from the end boards
  postY: 0.915, // half the goal's mouth (1.83 m)
  barZ: 1.22, // the crossbar's height
  netDepth: 1.0, // m behind the goal line
  puckR: 0.038
};
// (the rink's local frame: y = across, positive to the right of a skater facing +x)
const RV = { x: -RINK.uz, z: RINK.ux }; // the +y direction in the world... (to the skater's right? see rinkLocal)
export function rinkLocal(x, z, R = RINK) {
  const dx = x - R.x, dz = z - R.z;
  // right of a skater facing u: (-cos h, sin h) with u = (sin h, cos h): right = (-uz, ux)
  return { x: dx * R.ux + dz * R.uz, y: dx * -R.uz + dz * R.ux };
}
export const rinkWorld = (lx, ly, R = RINK) => ({ x: R.x + R.ux * lx - R.uz * ly, z: R.z + R.uz * lx + R.ux * ly });
/** The local heading (0 along +x, positive towards +y) of a world heading, and back */
export const rinkHeadingLocal = (h, R = RINK) => { const fx = Math.sin(h), fz = Math.cos(h); return Math.atan2(fx * -R.uz + fz * R.ux, fx * R.ux + fz * R.uz); };
export const rinkHeadingWorld = (a, R = RINK) => { const dx = R.ux * Math.cos(a) - R.uz * Math.sin(a), dz = R.uz * Math.cos(a) + R.ux * Math.sin(a); return Math.atan2(dx, dz); };
void RV;

/** Keeps a point (local) inside the rink's boards (a rounded rectangle, `margin` m in from them); returns whether it hit */
export function clampToRink(p, margin = 0.5, R = RINK) {
  const hx = R.halfL - margin, hy = R.halfW - margin, c = Math.max(0.1, R.corner - margin);
  let hit = false;
  const ax = Math.abs(p.x), ay = Math.abs(p.y);
  if (ax > hx - c && ay > hy - c) {
    const cx = Math.sign(p.x) * (hx - c), cy = Math.sign(p.y) * (hy - c);
    const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy);
    if (d > c) { p.x = cx + (dx / d) * c; p.y = cy + (dy / d) * c; hit = true; }
  } else {
    if (ax > hx) { p.x = Math.sign(p.x) * hx; hit = true; }
    if (ay > hy) { p.y = Math.sign(p.y) * hy; hit = true; }
  }
  return hit;
}

const HOCKEY_PIN = rinkWorld(RINK.halfL + 26, 0); // outside the ESE gable, on the car park side
const HOCKEY_START = rinkWorld(-1.5, 0);

export const ARENA_RINK = roundedRink({ halfL: RINK.halfL, halfW: RINK.halfW, corner: RINK.corner, goalX: HOCKEY.goalX, postY: HOCKEY.postY, barZ: HOCKEY.barZ, netDepth: HOCKEY.netDepth });
const ARENA_SKATERS = 5;
export const createArenaMatch = (seed) => createMatch({ rink: ARENA_RINK, rand: seededRandom(seed), rules: { skaters: ARENA_SKATERS } });
const arenaLine = (g) => matchLine(g, ['HCD', 'ZSC']);

// (the id is the old penalty shoot-out's: the progress and the pay go by it)
export const HOCKEY_PENALTY_MISSION = {
  id: 'hockey-penalty',
  rules: 3, // (points of another kind than the old games': js/missions-progress.js)
  board: 'hockey-penalty-3', // (another game, a new list: supabase/migrations/20261226200000_hockey_3.sql)
  title: 'HC Davos against the ZSC Lions',
  get intro() { return msg('The Eisstadion Davos is sold out, and you wear the HCD\'s jersey: five against five, three periods of a minute, and the Lions get quicker in each. You always steer the man with the puck, and a pass takes you along to the one who gets it. The goalie stands in the way of any plain shot, so make him move: a deke, a pass across, a shot straight off the pass, or the rebound. Without the puck you change to the marked man, poke, or sprint into the carrier. A draw goes to a penalty shoot-out. The bigger your lead at the end, the more it pays.', 'Das Eisstadion Davos ist ausverkauft, und du trägst das Trikot des HCD: fünf gegen fünf, drei Drittel zu einer Minute, und die Lions werden in jedem Drittel schneller. Du steuerst immer den Mann mit dem Puck, und ein Pass nimmt dich mit zu dem, der ihn bekommt. Einen gewöhnlichen Schuss hält der Goalie, also bring ihn in Bewegung: mit einer Finte, einem Querpass, einem Direktschuss oder dem Abpraller. Ohne Puck wechselst du zum markierten Mann, stocherst oder sprintest in den Gegner hinein. Bei Gleichstand entscheidet das Penaltyschiessen. Je grösser dein Vorsprung am Schluss, desto mehr gibt es dafür.'); },
  mode: 'person',
  season: null,
  time: 'golden',
  features: ['hockeyMatch'],
  hockey: { site: 'arena', skaters: ARENA_SKATERS, squads: ['hcd', 'zsc'] },
  scoreMode: true,
  score: (state) => matchLead(state.game),
  scoreUnit: 'goals ahead',
  medals: { gold: 3, silver: 2, bronze: 1 },
  colour: '#e2231a',
  icon: 'hockey',
  pin: HOCKEY_PIN,
  finish: 'The final horn: the stands sing, and the zamboni rolls out behind you.',
  start: { x: HOCKEY_START.x, z: HOCKEY_START.z, heading: rinkHeadingWorld(0) },
  props: [],
  createState() { return { game: createArenaMatch(Math.floor(Math.random() * 1e9)) }; },
  update() {},
  summary: (state) => matchSummary(state.game),
  objectives: [1, 2, 3].map((n) => ({
    id: `period${n}`,
    title: `Period ${n} of 3`,
    titleText: () => msg('Period {n} of 3', '{n}. Drittel von 3', { n }),
    check(ctx, state) {
      const g = state.game;
      // (the last one ends with the match: a shoot-out belongs to it)
      return { done: g.phase === 'done' || g.period > n || (g.period === n && g.phase === 'break'), progress: g.phase === 'so' ? null : clamp(g.clock / g.rules.periodS, 0, 1), text: arenaLine(g), target: null, hint: matchHint(g) };
    }
  }))
};

export const ICE_MISSIONS = [HOCKEY_PENALTY_MISSION];
