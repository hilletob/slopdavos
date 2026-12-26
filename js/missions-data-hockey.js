// js/missions-data-hockey.js
// Ice hockey: the engine both hockey missions play on (js/missions-data-ice.js: the HCD's match in the Eisstadion, five
// against five with goalies; js/missions-data-outdoor.js: the locals on the Seehofseeli, three against three without),
// js/missions-hockey.js draws it. Pure logic, no three.js, no DOM, no world coordinates: tests/missions-hockey.test.mjs
// plays whole matches with bots on it. How many skate is a rule (rules.skaters): nobody is looked up by a number, but by
// his team and his place in it (`sides`, `slot`: 0 the centre, 1 and 2 the wings, 3 and 4 the defenders; of three the
// third stays home).
//
// The rink's own frame: x along the ice towards the goal the player's team attacks, y across (to the right of somebody
// skating towards +x), z up; a heading is 0 along +x and grows towards +y. Team 0 is the player's and attacks +x.
//
// What makes it a game rather than a dice throw:
//   skating   momentum: the skates turn first, the body follows on its edges; against the way he goes: a hard stop
//   duels     a poke has a wind-up and must find the puck, past the carrier's body; a check needs closing speed from the
//             front or the side; chance has no say in either
//   the goalie sees the puck late, stands on its line to the goal, and needs time to react and to reach: what beats him is
//             whatever moves the puck across faster than he follows (a deke, a pass, a one-timer), a screen, a rebound
//   the mates  get open, hold the points at the blue line, and stand in a box before their goal on the defensive
//
// Whom the player steers goes by the puck, as in the hockey games on a console: whoever of his team has it is his man; a pass
// makes the man it is meant for his at once, while it is on its way (so that he can wind up for a one-timer). Without the
// puck he changes by the pass button, or by itself when his man is out of the play (control, nextMan, autoChange).
// Offside and icing are left out on purpose: the periods last a minute, and a whistle for either would cost a tenth of it;
// the wings wait at the blue line for the puck all the same (attackFive).

import { msg } from './messages.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
const lerp = (a, b, f) => a + (b - a) * f;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export const SKATING = {
  accel: 8.2, // m/s² from standing, less and less towards the top speed
  speed: 7.7, sprint: 9.4, // m/s
  carry: 0.93, // with the puck
  turnSlow: 9.5, turnFast: 3.9, // rad/s: on the spot .. at 8 m/s
  grip: 6.5, // 1/s: how fast the edges take the sideways drift out
  keep: 0.86, // of the drift's energy goes on forwards (a carve costs little, a skid is brake enough)
  stop: 15, // m/s²: the hard stop, skates across
  glide: 0.35, // m/s²: nothing pressed
  drain: 0.36, regain: 0.15, // the sprint's stamina per second (0..1)
  body: 0.42 // m: a skater's radius
};
export const PUCK = {
  r: 0.038, ice: 0.75, // m/s² of friction
  reach: 1.05, // m from the skater's blade at which he takes a loose puck
  take: 13, // m/s: a faster one he only stops if it was meant for him
  boards: 0.62, wristSpeed: 21, slapSpeed: 34
};
export const DUEL = {
  reach: 1.75, cone: 1.05, wind: 0.09, active: 0.16, cooldown: 0.75, whiff: 0.65, // (a poke at nothing: s off balance)
  // (the player's own checks: skating into him with the sprint held)
  checkSpeed: 4.3, checkCone: 0.85, behind: 0.75, stun: 0.45, stunPer: 0.12, stunMax: 1.0
};
/** The change of the man the player steers: s between two of them by themselves, s after one by hand; how much sooner (s) the
 *  other must be at the puck: just after it was lost, and when his own man is `far` m out of the play */
export const CHANGE = { every: 0.8, byHand: 1.7, lost: 0.45, away: 0.8, far: 8.5, hold: 0.25 };
/** A flick of the stick across: the puck pulled to the other side, quicker than the hands go otherwise */
export const DEKE = { flick: 0.22, time: 0.26, speed: 6.4, cooldown: 0.9 };
export const CHARGE = { tap: 0.16, full: 0.75, hold: 1.4 }; // s: below `tap` a wrist shot; the full slapshot; it goes by itself

/** A goalie's skill: react (s), lag (s behind the puck), slide and shuffle (m/s), reach (m) and how fast (m/s) */
const GOALIES = {
  1: { react: 0.2, lag: 0.17, shuffle: 2.75, slide: 1.4, reach: 0.5, reachV: 3.6 },
  2: { react: 0.185, lag: 0.155, shuffle: 3, slide: 1.6, reach: 0.54, reachV: 4 },
  3: { react: 0.175, lag: 0.14, shuffle: 3.2, slide: 1.75, reach: 0.57, reachV: 4.3 }
};
/** A side's skill: speed (m/s), think (s between two decisions), aim (rad of error), poke (s of wind-up, the player's
 *  warning), press (0..1: how far up the ice they hunt), eager (1/s: how readily they poke), hit (0..1: body checks) */
const SIDES = {
  mates: { speed: 6.9, think: 0.3, aim: 0.045, passErr: 0.045, poke: 0.3, press: 0.55, eager: 1.2, hit: 0.2 },
  friends: { speed: 7.1, think: 0.24, aim: 0.014, passErr: 0.025, poke: 0.3, press: 0.55, eager: 1.4, hit: 0.05 },
  locals: { speed: 7.3, think: 0.26, aim: 0.03, passErr: 0.028, poke: 0.27, press: 0.85, eager: 2.8, hit: 0.15 },
  easy: { speed: 6.8, think: 0.32, aim: 0.04, passErr: 0.05, poke: 0.36, press: 0.45, eager: 1.2, hit: 0.15 },
  mid: { speed: 7.2, think: 0.26, aim: 0.032, passErr: 0.035, poke: 0.32, press: 0.65, eager: 1.5, hit: 0.35 },
  hard: { speed: 7.5, think: 0.22, aim: 0.026, passErr: 0.025, poke: 0.28, press: 0.9, eager: 1.8, hit: 0.55 }
};

/** The rink with boards, posts, nets and goalies: `contain(p, margin)` keeps p on the ice and returns the way back in */
export function roundedRink({ halfL, halfW, corner, goalX, postY, barZ, netDepth }) {
  const n = { nx: 0, ny: 0 };
  return {
    halfL, halfW, corner, goalX, postY, barZ, netDepth, goalies: true, boards: PUCK.boards,
    blue: 7.14, // the blue lines (js/missions-ice.js rinkTexture paints them)
    dots: [[0, 0], [goalX - 6, 7], [goalX - 6, -7], [6 - goalX, 7], [6 - goalX, -7]],
    contain(p, margin) {
      const hx = halfL - margin, hy = halfW - margin, c = Math.max(0.1, corner - margin), ax = Math.abs(p.x), ay = Math.abs(p.y);
      if (ax > hx - c && ay > hy - c) {
        const cx = Math.sign(p.x) * (hx - c), cy = Math.sign(p.y) * (hy - c), dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy);
        if (d <= c) return null;
        n.nx = -dx / d; n.ny = -dy / d;
        p.x = cx - n.nx * c; p.y = cy - n.ny * c;
        return n;
      }
      if (ax <= hx && ay <= hy) return null;
      n.nx = ax > hx ? -Math.sign(p.x) : 0; n.ny = ay > hy ? -Math.sign(p.y) : 0;
      if (ax > hx) p.x = Math.sign(p.x) * hx;
      if (ay > hy) p.y = Math.sign(p.y) * hy;
      return n;
    }
  };
}

const RULES = {
  skaters: 5, periods: 3, periodS: 60, firstTo: 0, foes: ['easy', 'mid', 'hard'], keepers: [1, 1, 2], keeper: 1, mate: 'mates', shootout: true, sudden: false, capS: 0,
  faceoffS: 1.3, goalS: 2.6, whistleS: 1.1, breakS: 2.4, soRounds: 3, soMax: 8, soTime: 11
};

/** Who skates: [the number on his back (null: none, a jacket), his name] by place */
export const SQUADS = {
  hcd: [[19, 'Flütsch'], [11, 'Casutt'], [27, 'Zinsli'], [4, 'Hartmann'], [44, 'Bernegger']],
  zsc: [[91, 'Keller'], [14, 'Frei'], [71, 'Graf'], [5, 'Brunner'], [62, 'Steiner']],
  friends: [[null, 'You'], [null, 'Andri'], [null, 'Marco']],
  locals: [[null, 'Urs'], [null, 'Luzi'], [null, 'Valentin']]
};

function player(i, team, slot) {
  return {
    i, team, slot, x: 0, y: 0, vx: 0, vy: 0, h: team ? Math.PI : 0, side: 0.3, stamina: 1, puffed: false, lean: 0, gait: i * 1.7, push: 0, stop: 0, stopSide: 1,
    stun: 0, fall: 0, pick: 0, immune: 0, poke: -1, pokeWind: 0, pokeCd: 0, slow: 0, wind: -1, windAim: 0, windPower: 0, swing: 0, swingK: 0.4,
    ai: { t: 0, x: 0, y: 0, sprint: false, role: '', hold: 0, bias: 0, hunt: false, opt: -1 },
    deke: 0, dekeCd: 0, dekeTo: 0, lat: 0, latT: 9
  };
}
const goalie = (team) => ({ team, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, react: 0, shot: 0, down: 0, reach: 0, reachY: 0, reachZ: 0.3, poke: -1, pokeA: 0, pokeCd: 0, slip: 0, cover: 0, caught: false, saveT: 9, sag: 0, set: 0, habit: 0, mood: 0, bold: 0 });

/** @param {{ rink: object, rand: () => number, rules?: object }} o - rand: a seeded generator, so that a match can be replayed */
export function createMatch({ rink, rand, rules: own = {} }) {
  const rules = { ...RULES, ...own }, n = rules.skaters, players = Array.from({ length: 2 * n }, (_, i) => player(i, i < n ? 0 : 1, i % n));
  const g = {
    rink, rand, rules, n, sides: [players.slice(0, n), players.slice(n)], phase: 'ready', t: 0, period: 1, clock: 0, played: 0, us: 0, them: 0, sudden: false,
    players, goalies: rink.goalies ? [goalie(0), goalie(1)] : [],
    puck: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, holder: -1, last: -1, lastT: 0, to: -1, toT: 0, from: -1, assist: -1, shot: 0, shotBy: -1, shotT: 9, oneTimer: false, told: 0, inNet: 0 },
    // (me: the man the player steers; next: the one the button would change to; changed: when, by the match's clock)
    me: 0, next: -1, changed: -9, wait: 0, away: 0, lostT: 9, again: 0, sprinting: false, passWay: null, charge: -1, quick: 0.4, spot: [0, 0], drop: 0, dropWon: -1, early: false, stall: 0, stallX: 0, stallY: 0, so: null, scorer: -1, scoredBy: 0,
    stats: { shots: [0, 0], onGoal: [0, 0], saves: [0, 0], myGoals: 0, myAssists: 0, checks: 0, steals: 0, passes: 0, whistles: 0 },
    events: [], prev: { shoot: false, pass: false }
  };
  lineUp(g, 0, 0);
  return g;
}
export function startMatch(g) { if (g.phase === 'ready') faceoff(g, 0, 0); return g; }

const say = (g, kind, more) => { g.events.push(more ? { kind, ...more } : { kind }); };
const foesOf = (g) => SIDES[g.rules.foes[Math.min(g.period, g.rules.foes.length) - 1]];
const skill = (g, team) => (team ? foesOf(g) : SIDES[g.rules.mate]);
const centre = (g, team) => g.sides[team][0], pointMan = (g, team) => g.sides[team][g.n > 3 ? 3 : g.n - 1];
const goalieSkill = (g, team) => GOALIES[team ? g.rules.keepers[Math.min(g.period, g.rules.keepers.length) - 1] : g.rules.keeper];


// --- Lining up ---------------------------------------------------------------------------------------------------------
// (the centre, the wings, those behind; the other team point-mirrored)
const FORMATION = { 3: [[-0.95, 0], [-4.2, -6], [-9, 2.2]], 5: [[-0.95, 0], [-1.7, -5.8], [-1.7, 5.8], [-7, -3], [-7.6, 3.4]] };
function lineUp(g, sx, sy) {
  const { rink } = g;
  for (const p of g.players) {
    const s = p.team ? -1 : 1, [fx, fy] = FORMATION[g.n][p.slot];
    Object.assign(p, { x: sx + s * fx, y: sy + s * fy, vx: 0, vy: 0, h: p.team ? Math.PI : 0, side: 0.3, stun: 0, fall: 0, pick: 0, immune: 0, poke: -1, pokeCd: 0, slow: 0, wind: -1, swing: 0, lean: 0, stop: 0, deke: 0, dekeCd: 0, off: false });
    if (g.n === 3 && Math.abs(sy) > 1 && p.slot === 1) p.y = sy - Math.sign(sy) * 6; // (the wing on the side with room, not in the boards)
    p.x = clamp(p.x, -rink.goalX + 1.5, rink.goalX - 1.5);
    rink.contain(p, 0.8);
    p.ai.t = 0; p.ai.hunt = false; p.ai.opt = -1;
  }
  for (const k of g.goalies) {
    const s = k.team ? 1 : -1;
    // (his mood for this one: a little to one side, further out or deeper, quicker or later with the stick)
    k.mood = g.rand() * 2 - 1; k.bold = g.rand() * 2 - 1;
    Object.assign(k, { x: s * (rink.goalX - 0.9), y: 0, vx: 0, vy: 0, tx: sx, ty: sy, react: 0, shot: 0, down: 0, reach: 0, poke: -1, pokeCd: 0, slip: 0, cover: 0, caught: false, saveT: 9, sag: 0, set: 0 });
  }
  Object.assign(g.puck, { x: sx, y: sy, z: 0, vx: 0, vy: 0, vz: 0, holder: -1, last: -1, lastT: 0, to: -1, from: -1, assist: -1, shot: 0, shotBy: -1, shotT: 9, oneTimer: false, inNet: 0 });
  g.me = 0; g.next = -1; g.charge = -1; g.wait = 0; g.away = 0; g.lostT = 9; g.passWay = null; g.stall = 0; g.stallX = sx; g.stallY = sy;
}
function faceoff(g, sx, sy) {
  lineUp(g, sx, sy);
  g.phase = 'faceoff'; g.t = 0; g.spot = [sx, sy]; g.dropWon = -1; g.early = false;
  g.drop = g.rules.faceoffS + g.rand() * 0.7; // (not to be counted out)
  g.quick = 0.3 + 0.34 * g.rand(); // (the other centre's reaction: a new one each time)
  say(g, 'faceoff');
}
function whistle(g, why, x, y) {
  let best = g.rink.dots[0], bd = Infinity;
  for (const d of g.rink.dots) { const q = Math.hypot(d[0] - x, d[1] - y); if (q < bd) { bd = q; best = d; } }
  g.phase = 'whistle'; g.t = 0; g.spot = best;
  g.stats.whistles++;
  say(g, 'whistle', { why });
}

// --- Skating -----------------------------------------------------------------------------------------------------------
/** One step on the ice towards (mx, my), |m| 0..1. Exported for the tests: the feel of the ice is a set of numbers */
export function skate(p, mx, my, sprint, dt, top = SKATING.speed) {
  const S = SKATING;
  const v = Math.hypot(p.vx, p.vy);
  let m = Math.min(1, Math.hypot(mx, my)), omega = 0;
  if (p.stun > 0) m = 0;
  // (run dry he is out of breath until some of it is back: slower, and no sprint)
  if (p.stamina <= 0.01) p.puffed = true; else if (p.stamina > 0.4) p.puffed = false;
  const fast = sprint && m > 0.4 && !p.puffed;
  if (fast) p.stamina = Math.max(0, p.stamina - S.drain * dt); else p.stamina = Math.min(1, p.stamina + S.regain * dt * (sprint ? 0.5 : m > 0.1 ? 1 : 1.6)); // (pushing on regardless, it comes back slowly)
  const max = top * (fast ? S.sprint / S.speed : 1) * (p.slow > 0 ? 0.5 : p.puffed ? 0.88 : 1);
  p.stop = Math.max(0, p.stop - dt * 5);
  if (m > 0.06) {
    const want = Math.atan2(my, mx), against = v > 2.2 && (p.vx * mx + p.vy * my) / (v * Math.hypot(mx, my)) < -0.3;
    const rate = lerp(S.turnSlow, S.turnFast, clamp(v / 8, 0, 1)) * (against ? 1.7 : 1), dh = clamp(wrap(want - p.h), -rate * dt, rate * dt);
    p.h = wrap(p.h + dh);
    omega = dh / Math.max(dt, 1e-4);
    if (against) {
      // the skates across: the snow flies
      const nv = Math.max(0, v - S.stop * dt);
      p.vx *= nv / v; p.vy *= nv / v;
      if (p.stop === 0) p.stopSide = Math.sign(omega) || 1;
      p.stop = Math.min(1, p.stop + dt * 14);
    } else {
      const c = Math.cos(p.h), s = Math.sin(p.h);
      let f = p.vx * c + p.vy * s, l = -p.vx * s + p.vy * c;
      const l1 = l * Math.exp(-S.grip * dt);
      f = Math.sign(f || 1) * Math.sqrt(f * f + S.keep * (l * l - l1 * l1));
      l = l1;
      const lim = max * m;
      f += f < lim ? Math.min(S.accel * dt * Math.max(0.12, 1 - f / (max * 1.08)), lim - f) : -Math.min(f - lim, 2.2 * dt);
      p.vx = c * f - s * l; p.vy = s * f + c * l;
    }
  } else if (v > 0) {
    const nv = Math.max(0, v - (S.glide + (p.stun > 0 ? 3.2 : 0.02 * v * v)) * dt);
    p.vx *= nv / v; p.vy *= nv / v;
  }
  p.x += p.vx * dt; p.y += p.vy * dt;
  const now = Math.hypot(p.vx, p.vy);
  // (what the figure shows: the stroke, the push, the lean into the bend)
  p.push += ((m > 0.1 && now < max * 0.97 ? 1 : m > 0.1 ? 0.6 : 0.12) * clamp(now / 2.5, 0.25, 1) - p.push) * Math.min(1, dt * 5);
  p.gait += dt * (m > 0.1 ? 2.2 + now * 0.55 + (fast ? 1.6 : 0) : 0.5);
  p.lean += (clamp((now * omega) / 9.81, -0.55, 0.55) - p.lean) * Math.min(1, dt * 7);
  return now;
}

/** Off the boards, round the nets, off the goalies */
function keepOff(g, p) {
  const R = g.rink, r = SKATING.body, hit = R.contain(p, r + 0.12);
  if (hit) {
    const vn = p.vx * hit.nx + p.vy * hit.ny;
    if (vn < 0) { p.vx -= 1.1 * vn * hit.nx; p.vy -= 1.1 * vn * hit.ny; if (vn < -5 && p.i === g.me) say(g, 'boards', { k: Math.min(1, -vn / 9), body: true }); }
  }
  if (R.goalies) {
    const s = Math.sign(p.x) || 1, ax = Math.abs(p.x), a = R.goalX - r * 0.6, b = R.goalX + R.netDepth + r, w = R.postY + r;
    if (ax > a && ax < b && Math.abs(p.y) < w) {
      const front = ax - a, back = b - ax, side = w - Math.abs(p.y);
      if (side < front && side < back) { p.y = Math.sign(p.y) * w; if (p.vy * p.y < 0) p.vy = 0; } else if (back < front) { p.x = s * b; if (p.vx * s < 0) p.vx = 0; } else { p.x = s * a; if (p.vx * s > 0) p.vx *= 0.2; }
    }
    for (const k of g.goalies) {
      const dx = p.x - k.x, dy = p.y - k.y, d = Math.hypot(dx, dy), min = r + 0.36;
      if (d >= min || d < 1e-4) continue;
      p.x = k.x + (dx / d) * min; p.y = k.y + (dy / d) * min;
      const vn = (p.vx * dx + p.vy * dy) / d;
      if (vn < 0) { p.vx -= vn * (dx / d); p.vy -= vn * (dy / d); }
    }
  }
}

/** Bodies: nobody goes through anybody; hard, from the front or the side, into the man with the puck: a body check */
function bodies(g) {
  const pl = g.players, pk = g.puck;
  for (let a = 1; a < pl.length; a++) for (let b = 0; b < a; b++) {
    const A = pl[a], B = pl[b], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy), min = SKATING.body * 2;
    if (d >= min || d < 1e-4) continue;
    const nx = dx / d, ny = dy / d, o = (min - d) / 2;
    A.x -= nx * o; A.y -= ny * o; B.x += nx * o; B.y += ny * o;
    const va = A.vx * nx + A.vy * ny, vb = B.vx * nx + B.vy * ny, closing = va - vb;
    if (closing <= 0) continue;
    if (A.team !== B.team) {
      const H = va > -vb ? A : B, V = H === A ? B : A, s = H === A ? 1 : -1;
      const carrier = pk.holder === V.i || (pk.last === V.i && pk.lastT < 0.35 && pk.holder < 0);
      const facing = Math.abs(wrap(Math.atan2(ny * s, nx * s) - H.h)), behind = Math.abs(wrap(V.h - H.h)) < DUEL.behind && Math.hypot(V.vx, V.vy) > 1.5;
      const meant = H.i === g.me ? g.sprinting : H.ai.hunt;
      if (closing > DUEL.checkSpeed && carrier && meant && facing < DUEL.checkCone && !behind && H.stun <= 0 && V.stun <= 0) {
        V.stun = Math.min(DUEL.stunMax, DUEL.stun + DUEL.stunPer * (closing - DUEL.checkSpeed)); V.fall = V.stun;
        V.vx = H.vx * 0.55; V.vy = H.vy * 0.55; H.vx *= 0.5; H.vy *= 0.5;
        const had = pk.holder === V.i;
        if (had) loosen(g, V, Math.atan2(ny * s, nx * s) + (g.rand() - 0.5) * 1.4, 2.5 + closing * 0.3);
        H.ai.hunt = false;
        if (H.i === g.me) g.stats.checks++;
        say(g, 'check', { by: H.i, on: V.i, puck: had });
        continue;
      }
    }
    const j = closing * 0.55;
    A.vx -= nx * j; A.vy -= ny * j; B.vx += nx * j; B.vy += ny * j;
  }
}

// --- The puck ------------------------------------------------------------------------------------------------------------
/** Where the blade holds the puck: ahead, `side` m to the right */
function blade(p, out) {
  const c = Math.cos(p.h), s = Math.sin(p.h), f = 1.0 - 0.35 * Math.abs(p.side);
  out.x = p.x + c * f - s * p.side; out.y = p.y + s * f + c * p.side;
  return out;
}
const _b = { x: 0, y: 0 };
/** The stick hand: the puck goes where he leans, and away from whoever reaches for it (the body in between) */
function handle(g, p, mx, my, dt) {
  const m = Math.hypot(mx, my);
  let want = 0.3;
  if (m > 0.2) { const l = (-mx * Math.sin(p.h) + my * Math.cos(p.h)) / Math.max(1, m); if (Math.abs(l) > 0.18) want = 0.62 * clamp(l * 1.6, -1, 1); }
  for (const q of g.players) {
    if (q.team === p.team || q.stun > 0) continue;
    const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
    if (d < 2.3) want -= 0.45 * clamp((-dx * Math.sin(p.h) + dy * Math.cos(p.h)) / d, -1, 1) * (1 - d / 2.8);
  }
  if (p.deke > 0) { p.deke -= dt; want = p.dekeTo; }
  const v = p.deke > 0 ? DEKE.speed : 3.1;
  p.side += clamp(clamp(want, -0.65, 0.65) - p.side, -v * dt, v * dt);
}
/** The stick flicked from one side to the other within a moment: the deke */
function flick(g, p, mx, my, dt) {
  const l = -mx * Math.sin(p.h) + my * Math.cos(p.h), to = l > 0.6 ? 1 : l < -0.6 ? -1 : 0;
  p.dekeCd = Math.max(0, p.dekeCd - dt); p.latT += dt;
  if (!to) return;
  if (p.lat && to !== p.lat && p.latT < DEKE.flick && p.dekeCd <= 0) { p.deke = DEKE.time; p.dekeTo = 0.65 * to; p.dekeCd = DEKE.cooldown; say(g, 'deke', { by: p.i }); }
  p.lat = to; p.latT = 0;
}
function loosen(g, from, a, v) {
  const pk = g.puck;
  pk.holder = -1; pk.last = from.i; pk.lastT = 0; pk.to = -1; pk.from = -1; pk.assist = -1; pk.shot = 0; pk.shotBy = -1;
  pk.vx = Math.cos(a) * v; pk.vy = Math.sin(a) * v; pk.vz = 0; pk.z = 0;
  from.pick = Math.max(from.pick, 0.42); from.wind = -1;
  if (from.i === g.me) { g.charge = -1; g.lostT = 0; }
}
function take(g, p) {
  const pk = g.puck, was = pk.last, passed = pk.to >= 0 && g.players[pk.to].team === p.team;
  if (pk.from >= 0 && pk.from !== p.i && g.players[pk.from].team === p.team) pk.assist = pk.from; else if (was < 0 || g.players[was].team !== p.team) pk.assist = -1;
  if (was >= 0 && g.players[was].team !== p.team) {
    if (p.i === g.me) g.stats.steals++;
    say(g, 'turnover', { by: p.i, from: was, pass: pk.to >= 0 });
  } else if (passed) say(g, 'received', { by: p.i });
  const late = pk.shot > 0 && pk.shotT < 2.5;
  pk.holder = p.i; pk.to = -1; pk.from = -1; pk.shot = 0; pk.vx = pk.vy = pk.vz = 0; pk.z = 0; pk.last = p.i;
  p.immune = 0.35; p.ai.hold = 0; p.ai.t = late ? 0.05 : Math.min(p.ai.t, 0.12);
  const l = -(pk.x - p.x) * Math.sin(p.h) + (pk.y - p.y) * Math.cos(p.h);
  p.side = clamp(l, -0.65, 0.65); p.deke = 0; p.lat = 0;
  g.stall = 0;
  // (whoever of his team has it is the player's man)
  if (!p.team) control(g, p.i, 'puck'); else if (was >= 0 && !g.players[was].team) g.lostT = 0;
}
/** The player steers `i` from now on. `why`: 'puck' (he has it), 'pass' (it is on its way to him), 'hand', 'auto' */
function control(g, i, why) {
  if (g.me === i || g.phase === 'so') return;
  const old = g.players[g.me];
  g.again = 0;
  old.ai.t = 0; old.ai.x = old.x; old.ai.y = old.y; old.ai.sprint = false; old.ai.hunt = false;
  g.me = i; g.next = -1; g.charge = -1; g.changed = g.played; g.away = 0;
  g.wait = why === 'hand' ? CHANGE.byHand : CHANGE.every;
  say(g, 'switch', { from: old.i, to: i, why });
}
/** Off the blade: from where the puck is, `a` the way, `v` m/s, `zg` m high after `d` m (0: along the ice) */
function release(g, p, a, v, zg = 0, d = 10) {
  const pk = g.puck;
  blade(p, pk);
  g.rink.contain(pk, 0.1);
  if (g.rink.goalies) outOfNet(g, pk);
  pk.holder = -1; pk.last = p.i; pk.lastT = 0; pk.to = -1; pk.from = -1; pk.shot = 0; pk.shotBy = -1;
  pk.vx = Math.cos(a) * v; pk.vy = Math.sin(a) * v; pk.z = 0;
  const T = d / v;
  pk.vz = zg > 0.02 ? Math.min(6.6, zg / T + 4.905 * T) : 0; // (from right before the goal it does not get up any more)
  p.pick = 0.4;
}
/** How a shot leaves the stick: how far it strays (rad) for this shooter now */
const strayOf = (p, power, one) => 0.012 + 0.014 * power + 0.0016 * Math.hypot(p.vx, p.vy) + 0.03 * Math.min(1, Math.abs(p.lean) * 2) + (one ? 0.035 : 0) + (p.side < 0 ? 0.008 : 0);
let shotId = 0;
function shoot(g, p, aimY, power, one = false, extra = 0) {
  const pk = g.puck, R = g.rink, gx = p.team ? -R.goalX : R.goalX;
  blade(p, _b);
  const d = Math.max(0.6, Math.hypot(gx - _b.x, aimY - _b.y));
  const gauss = (g.rand() + g.rand() + g.rand() - 1.5) * 1.15 * (R.goalies ? 1 : 2.2); // (the pond's ice is no hall's)
  const a = Math.atan2(aimY - _b.y, gx - _b.x) + gauss * (strayOf(p, power, one) + extra);
  const v = lerp(PUCK.wristSpeed, PUCK.slapSpeed, power) * (R.goalies ? 1 : 0.72);
  const zg = R.goalies ? Math.max(0.02, 0.1 + 0.78 * power + (g.rand() - 0.5) * 0.4) : Math.max(0, 0.42 * power * power + (g.rand() - 0.6) * 0.2);
  const by = pk.assist;
  release(g, p, a, v, zg, d);
  Object.assign(pk, { shot: ++shotId, shotBy: p.i, shotT: 0, oneTimer: one, assist: by, told: one ? 0 : power }); // (told: a long wind-up tells him when it comes)
  p.swing = 1; p.swingK = power; p.wind = -1;
  g.stats.shots[p.team]++;
  say(g, 'shot', { by: p.i, power, one });
}
/** A free puck sent somewhere (off the boards, out of the zone): no shot at the goal */
function dump(g, p, a, power) {
  // (sent away, not aimed: from afar it is no shot at a goal nobody stands in)
  release(g, p, a + (g.rand() + g.rand() - 1) * 0.24, (12 + 12 * power) * (g.rink.goalies ? 1 : 0.8), power > 0.4 ? 0.8 : 0, 14);
  p.swing = 0.7; p.swingK = 0.3;
  say(g, 'pass', { by: p.i, to: -1 });
}
function pass(g, p, m, err = 0) {
  blade(p, _b);
  const d = dist(_b, m), v = clamp(10.5 + d * 0.42, 11, 19), T = d / (v - 1.2);
  // (to where he will be: his way on, a little less than all of it)
  const tx = m.x + m.vx * T * 0.85 + Math.cos(m.h) * 0.6, ty = m.y + m.vy * T * 0.85 + Math.sin(m.h) * 0.6;
  const by = p.i;
  release(g, p, Math.atan2(ty - _b.y, tx - _b.x) + (g.rand() + g.rand() - 1) * err * 1.6, v);
  g.puck.to = m.i; g.puck.toT = 0; g.puck.from = by; g.puck.assist = -1;
  p.swing = 0.5; p.swingK = 0.05;
  g.stats.passes++;
  say(g, 'pass', { by, to: m.i });
  if (by === g.me) { control(g, m.i, 'pass'); g.passWay = { x: g.stickX, y: g.stickY }; }
}

function outOfNet(g, pk) {
  const R = g.rink, ax = Math.abs(pk.x), s = Math.sign(pk.x);
  if (ax <= R.goalX || ax >= R.goalX + R.netDepth + 0.05 || Math.abs(pk.y) >= R.postY + 0.05) return false;
  const back = R.goalX + R.netDepth + 0.05 - ax, side = R.postY + 0.05 - Math.abs(pk.y);
  if (side < back) pk.y = Math.sign(pk.y || 1) * (R.postY + 0.05); else pk.x = s * (R.goalX + R.netDepth + 0.05);
  return true;
}

function goal(g, team) {
  const pk = g.puck, pl = g.players;
  // (whoever of the scoring team touched it last; off a defender it still counts for the shooter)
  let scorer = pk.shotBy >= 0 && pl[pk.shotBy].team === team ? pk.shotBy : pk.last >= 0 && pl[pk.last].team === team ? pk.last : -1;
  if (scorer < 0) scorer = centre(g, team).i;
  const assist = pk.assist >= 0 && pk.assist !== scorer && pl[pk.assist].team === team ? pk.assist : -1;
  pk.holder = -1; pk.inNet = team ? -1 : 1;
  g.stats.onGoal[team]++;
  if (g.phase === 'so') { g.so.result = 'goal'; say(g, 'goal', { team, scorer, assist: -1, so: true }); return; }
  if (team) g.them++; else g.us++;
  // (every shot of his team is the player's, and so is the pass before it)
  if (!team) { g.stats.myGoals++; if (assist >= 0) g.stats.myAssists++; }
  g.phase = 'goal'; g.t = 0; g.scorer = scorer; g.scoredBy = team;
  say(g, 'goal', { team, scorer, assist, one: pk.oneTimer });
}

/** The free puck: slides, flies, comes off the boards, the posts, the nets, the goalies; over the line: a goal */
function flyPuck(g, dt) {
  const pk = g.puck, R = g.rink;
  pk.lastT += dt; pk.shotT += dt; pk.toT += dt;
  const n = Math.max(1, Math.ceil((Math.hypot(pk.vx, pk.vy) * dt) / 0.12)), h = dt / n;
  for (let k = 0; k < n; k++) {
    if (pk.z > 0 || pk.vz > 0) {
      pk.vz -= 9.81 * h; pk.z += pk.vz * h;
      if (pk.z <= 0) { pk.z = 0; pk.vz = pk.vz < -1.4 ? -pk.vz * 0.28 : 0; }
    } else {
      const v = Math.hypot(pk.vx, pk.vy);
      if (v > 0) { const nv = Math.max(0, v - PUCK.ice * (pk.inNet ? 14 : R.goalies ? 1 : 1.9) * h) / v; pk.vx *= nv; pk.vy *= nv; }
    }
    const x0 = pk.x, y0 = pk.y;
    pk.x += pk.vx * h; pk.y += pk.vy * h;
    if (pk.inNet) { inTheNet(g); continue; }
    const s = Math.sign(pk.x) || 1, ax = Math.abs(pk.x);
    if (ax > R.goalX - 2.6 && g.goalies.length) { const gk = g.goalies[s > 0 ? 1 : 0]; if (save(g, gk, x0, y0)) return; }
    if (ax > R.goalX - 1 && pk.z < R.barZ + 0.05) {
      // the posts
      for (const side of [-1, 1]) {
        const px = s * R.goalX, py = side * R.postY, dx = pk.x - px, dy = pk.y - py, d = Math.hypot(dx, dy), min = PUCK.r + (R.goalies ? 0.035 : 0.16);
        if (d >= min) continue;
        const nx = dx / (d || 1), ny = dy / (d || 1), vn = pk.vx * nx + pk.vy * ny;
        pk.x = px + nx * min; pk.y = py + ny * min;
        if (vn < 0) { const e = R.goalies ? 1.6 : 1.25; pk.vx -= e * vn * nx; pk.vy -= e * vn * ny; if (vn < -3) say(g, 'post', { by: pk.shotBy }); if (g.phase === 'so') g.so.touched = true; }
      }
      const ax1 = Math.abs(pk.x), x1 = Math.abs(x0);
      if (x1 <= R.goalX && ax1 > R.goalX) {
        const f = (R.goalX - x1) / Math.max(1e-6, ax1 - x1), y = y0 + (pk.y - y0) * f;
        if (Math.abs(y) < R.postY && pk.z < R.barZ) { goal(g, s > 0 ? 0 : 1); return; }
      }
      if (R.goalies && outOfNet(g, pk)) {
        // the net from outside: its cords take most of it
        if (Math.abs(pk.y) > R.postY) pk.vy = Math.sign(pk.y) * Math.abs(pk.vy) * 0.3; else pk.vx = s * Math.abs(pk.vx) * 0.25;
        pk.vx *= 0.7;
        if (Math.hypot(pk.vx, pk.vy) > 3) say(g, 'net');
      }
    }
    const hit = R.contain(pk, 0.05);
    if (hit) {
      const vn = pk.vx * hit.nx + pk.vy * hit.ny;
      if (vn < 0) {
        pk.vx -= (1 + R.boards) * vn * hit.nx; pk.vy -= (1 + R.boards) * vn * hit.ny;
        pk.vx *= 0.93; pk.vy *= 0.93;
        if (vn < -2.5) say(g, 'boards', { k: Math.min(1, -vn / 18) });
      }
    }
  }
}
function inTheNet(g) {
  const pk = g.puck, R = g.rink, s = pk.inNet;
  if (!R.goalies) { pk.vx *= 0.94; pk.vy *= 0.94; g.rink.contain(pk, 0.2); return; } // (between the boots, out into the bank)
  const ax = pk.x * s, back = R.goalX + R.netDepth - 0.08, side = R.postY - 0.08;
  if (ax > back) { if (pk.vx * s > 4) say(g, 'bulge', { y: pk.y, z: pk.z, k: Math.min(1.2, (pk.vx * s) / 26), s }); pk.x = s * back; pk.vx = -pk.vx * 0.1; pk.vy *= 0.3; pk.vz = Math.min(0, pk.vz); }
  if (Math.abs(pk.y) > side) { pk.y = Math.sign(pk.y) * side; pk.vy *= -0.2; }
  if (pk.x * s < R.goalX + 0.12) { pk.x = s * (R.goalX + 0.12); pk.vx = Math.abs(pk.vx) * s * 0.2; }
  pk.z = Math.min(pk.z, R.barZ - 0.12);
}

/** Who gets a loose puck: the nearest blade; a hard one only the man it was meant for (or somebody's body stops it) */
function pickUp(g) {
  const pk = g.puck, v = Math.hypot(pk.vx, pk.vy);
  let best = null, bd = Infinity;
  if (pk.z > 0.5) return;
  for (const p of g.players) {
    if (p.stun > 0 || p.pick > 0 || p.off) continue;
    const c = Math.cos(p.h), s = Math.sin(p.h), dx = pk.x - (p.x + c * 0.55), dy = pk.y - (p.y + s * 0.55), d = Math.hypot(dx, dy);
    const mine = pk.to === p.i, mate = pk.to >= 0 && g.players[pk.to].team === p.team;
    // (a shot of his own side he lets through)
    if (pk.shot && pk.shotT < 0.6 && v > 9 && g.players[pk.shotBy]?.team === p.team) continue;
    if (v > PUCK.take && !mine) {
      if (mate || pk.lastT < 0.05) continue;
      const bx = pk.x - p.x, by = pk.y - p.y;
      // (with no goalie behind them they put a leg or the stick in its way too)
      if (Math.hypot(bx, by) < (g.rink.goalies ? 0.36 : 0.68) && pk.z < 0.9 && g.players[pk.last]?.team !== p.team) { blocked(g, p); return; }
      continue;
    }
    const reach = mine ? 1.3 : mate ? 0.7 : pk.to >= 0 && v > 8 ? 0.62 : PUCK.reach;
    if (d < reach && d < bd) { bd = d; best = p; }
  }
  if (!best) return;
  take(g, best);
  // the one-timer: wound up while the pass was on its way, it goes as it arrives
  if (best.i === g.me && g.charge >= 0) {
    const power = clamp((g.charge - CHARGE.tap) / (CHARGE.full - CHARGE.tap), 0.35, 1);
    const aim = aimOf(g, best, g.stickX, g.stickY);
    if (aim.goal) { shoot(g, best, aim.y, power, true); g.charge = -1; }
  }
}
function blocked(g, p) {
  const pk = g.puck, v = Math.hypot(pk.vx, pk.vy), a = Math.atan2(-pk.vy, -pk.vx) + (g.rand() - 0.5) * 2.2;
  pk.vx = Math.cos(a) * v * 0.22; pk.vy = Math.sin(a) * v * 0.22; pk.vz = 0;
  if (pk.shot) say(g, 'block', { by: p.i });
  pk.last = p.i; pk.lastT = 0; pk.to = -1; pk.from = -1; pk.shot = 0; pk.assist = -1;
}

// --- The goalie ----------------------------------------------------------------------------------------------------------
const HABIT = 0.36; // m he leans to the corner he has seen the most shots at
/** Does somebody stand in his sight? */
function screened(g, k) {
  const pk = g.puck, dx = k.x - pk.x, dy = k.y - pk.y, L2 = dx * dx + dy * dy || 1;
  for (const p of g.players) {
    if (p.i === pk.shotBy || p.off) continue;
    const t = ((p.x - pk.x) * dx + (p.y - pk.y) * dy) / L2;
    if (t < 0.15 || t > 0.95) continue;
    if (Math.hypot(pk.x + dx * t - p.x, pk.y + dy * t - p.y) < 0.5) return true;
  }
  return false;
}
function stepGoalie(g, k, dt) {
  const R = g.rink, pk = g.puck, K = goalieSkill(g, k.team), s = k.team ? 1 : -1, gx = s * R.goalX;
  const tired = g.phase === 'so' ? 1 + 0.06 * Math.max(0, g.so.round - 3) : 1; // (a shoot-out has to end some time)
  k.saveT += dt; k.pokeCd = Math.max(0, k.pokeCd - dt); k.slip = Math.max(0, k.slip - dt);
  if (k.caught) { k.down = Math.max(0.35, k.down - dt); k.reach *= 1 - Math.min(1, dt * 4); return; }
  // he sees the puck as it was a moment ago
  const f = 1 - Math.exp(-dt / (K.lag * tired));
  // (a skater's way he reads ahead, not what the stick does, nor a pass)
  const lead = pk.holder >= 0 ? K.lag + 0.04 : pk.to >= 0 ? K.lag * 0.45 : 0;
  k.tx += (pk.x + pk.vx * lead - k.tx) * f; k.ty += (pk.y + pk.vy * lead - k.ty) * f;
  const out = (gx - k.tx) * s, d = Math.hypot(out, k.ty);
  let wo, wy;
  if (out < 1.2) { wo = 0.32; wy = clamp(k.ty, -1, 1) * (R.postY - 0.2); } else {
    const far = clamp(1.05 + 0.06 * (d - 3.5) + 0.2 * k.bold, 0.8, 1.9);
    wo = Math.max(0.35, (out / d) * far); wy = clamp((k.ty / d) * far, -R.postY, R.postY);
  }
  // set: square to a puck he has seen for a while, standing still. Set, he covers more and answers sooner; whatever makes
  // him move (a deke, a pass across) or hides the puck costs him that
  const still = Math.abs(k.vy) < 0.75 && Math.abs(pk.y - k.ty) < 0.42 && k.slip <= 0;
  k.set = clamp(k.set + (still ? 2.2 : -5) * dt, 0, 1);
  // ... and he remembers where the last ones went: who always shoots at the same corner finds him there
  const lean = k.habit * HABIT + k.mood * 0.13;
  if (out >= 1.2) wy = clamp(wy + lean, -R.postY, R.postY);
  const flying = pk.holder < 0 && pk.shot && pk.vx * s > 6;
  if (flying && k.shot !== pk.shot) { k.shot = pk.shot; k.react = K.react * tired * (1 - 0.35 * k.set) * (1 - 0.12 * k.bold) * (pk.oneTimer ? 1 : 1 - 0.6 * pk.told) + (screened(g, k) ? 0.09 : 0); }
  let max = K.shuffle * (k.slip > 0 ? 0.35 : 1) * (1 - 0.3 * k.down), down = 0, reach = 0;
  if (flying) {
    k.react -= dt;
    if (k.react <= 0) {
      const T = Math.max(0, ((k.x - pk.x) * s) / (Math.abs(pk.vx) + 1e-3)), y = pk.y + pk.vy * T, z = Math.max(0, pk.z + pk.vz * T - 4.905 * T * T);
      wy = clamp(y, -1.2, 1.2); max = K.slide; wo = (gx - k.x) * s;
      down = z < 0.42 ? 1 : 0.35; reach = 1; k.reachY = y - k.y; k.reachZ = z;
    } else { wy = k.y; wo = (gx - k.x) * s; } // (caught where he is)
  } else {
    // low as the puck comes close; the pads down on a scramble before him
    const near = Math.hypot(pk.x - k.x, pk.y - k.y);
    if (near < 2.4 && pk.holder < 0) down = 0.9;
    // (a wind-up: he comes out and stands ready, 'told' below; a man before him with it: down early, the ice is shut and the top is open)
    else if (pk.holder >= 0 && g.players[pk.holder].team !== k.team && near < 4.2 && out > 1) down = clamp((4.2 - near) / 1.4, 0, 0.85);
  }
  const dx = gx - s * wo - k.x, dy = wy - k.y, L = Math.hypot(dx, dy), v = Math.min(max, L * 13);
  const ax = L > 1e-4 ? (dx / L) * v : 0, ay = L > 1e-4 ? (dy / L) * v : 0, e = Math.min(1, dt * 14);
  k.vx += (ax - k.vx) * e; k.vy += (ay - k.vy) * e;
  k.x += k.vx * dt; k.y += k.vy * dt;
  k.down = clamp(k.down + (down > k.down ? 6.2 : -2.2) * dt, 0, Math.max(down, k.down));
  k.reach = clamp(k.reach + (reach ? K.reachV / tired : -2.4) * dt, 0, K.reach);
  // his poke check: the man with the puck close before him; it goes where the puck was when he made up his mind
  const c = pk.holder >= 0 ? g.players[pk.holder] : null, px = pk.x - k.x, py = pk.y - k.y, pd = Math.hypot(px, py);
  const winds = c && (c.i === g.me ? g.charge > CHARGE.tap : c.wind > 0); // (a big wind-up right before him invites it)
  if (k.poke < 0 && c && c.team !== k.team && pd < 1.95 + 0.3 * k.bold + (winds ? 0.6 : 0) && k.pokeCd <= 0 && k.slip <= 0) { k.poke = 0; k.pokeA = Math.atan2(k.ty - k.y, k.tx - k.x); }
  if (k.poke >= 0) {
    k.poke += dt;
    if (k.poke > 0.2 && k.poke < 0.34 && c && c.team !== k.team && pd < (winds ? 2 : 1.7) && Math.abs(wrap(Math.atan2(py, px) - k.pokeA)) * pd < (winds ? 0.75 : 0.38)) {
      loosen(g, c, k.pokeA + (g.rand() - 0.5) * 1.6, 6 + g.rand() * 3);
      pk.last = -1; k.poke = 0.34;
      say(g, 'goaliePoke', { team: k.team, on: c.i });
      if (g.phase === 'so') g.so.result ??= 'poke';
    }
    if (k.poke > 0.46) { k.poke = -1; k.pokeCd = 1.1; k.slip = 0.45; } // (out of his stance for a moment)
  }
  // he covers it only when it lies under him
  if (pk.holder < 0 && !pk.inNet && pd < 0.72 && Math.hypot(pk.vx, pk.vy) < 2.6 && pk.z < 0.3) {
    k.cover += dt;
    if (k.cover > 0.3) smother(g, k, 'cover');
  } else k.cover = 0;
}
function smother(g, k, how) {
  const pk = g.puck;
  k.caught = true; k.cover = 0; k.saveT = 0;
  pk.vx = pk.vy = pk.vz = 0; pk.holder = -1;
  if (g.phase === 'so') { g.so.result ??= 'save'; return; }
  whistle(g, how, k.x, pk.y || (g.rand() - 0.5));
}
/** The puck at the goalie: what of him is in its way? True when it hit him */
function save(g, k, x0, y0) {
  const pk = g.puck, s = k.team ? 1 : -1;
  if (pk.z > 1.35 || k.caught) return false;
  // (square to the puck's way, so that he covers a shot from the side as he does one from the slot)
  const v = Math.hypot(pk.vx, pk.vy);
  if (v < 0.5 || pk.vx * s < 0) return false;
  const ux = pk.vx / v, uy = pk.vy / v, a = (x0 - k.x) * ux + (y0 - k.y) * uy, b = (pk.x - k.x) * ux + (pk.y - k.y) * uy;
  if (!(a < 0 && b >= 0)) return false;
  const f = -a / Math.max(1e-6, b - a), dy = ((pk.y - k.y) * ux - (pk.x - k.x) * uy) * s, y = k.y + dy, low = pk.z < 0.34;
  if ((x0 + (pk.x - x0) * f) * s > g.rink.goalX) return false;
  const towards = Math.sign(k.reachY || 1) === Math.sign(dy) ? k.reach : 0;
  let half = low ? 0.3 + 0.12 * k.set + 0.36 * k.down + towards * 0.55 : 0.27 + 0.1 * k.set + towards;
  if (pk.shot && g.players[pk.shotBy]?.team !== k.team) k.habit += (clamp((y + k.habit * HABIT - k.y) * 2.6, -1, 1) - k.habit) * 0.4;
  if (pk.z > 1.05) half *= 0.75; // (over the shoulder)
  // between the pads: open while he moves across, or until he is down
  const hole = low && Math.abs(dy) < 0.085 && (Math.abs(k.vy) > 1.1 || (k.down > 0.08 && k.down < 0.55));
  if (Math.abs(dy) > half || hole) return false;
  pk.x = k.x - s * 0.2; pk.y = y;
  k.saveT = 0; k.reachY = dy; k.reachZ = pk.z;
  const shooter = pk.shotBy, glove = pk.z > 0.42 && dy * s > 0.16 && v < 31; // (his catching hand: his left)
  if (pk.shot && shooter >= 0 && g.players[shooter].team !== k.team) { g.stats.saves[k.team]++; g.stats.onGoal[1 - k.team]++; say(g, 'save', { team: k.team, by: shooter, glove, k: v / 34 }); }
  if (g.phase === 'so') g.so.result ??= 'save';
  if (glove) { smother(g, k, 'glove'); return true; }
  // the rebound: off the pads out to the side it came to, off the body it drops before him
  // (set, he deadens it and steers it into the corner)
  const wide = Math.abs(dy) > 0.24 || low, calm = 1 - 0.4 * k.set, r = (wide ? 2.2 + v * 0.17 : 1.6 + v * 0.06) * calm + (wide ? 1.6 * k.set : 0);
  const ang = Math.atan2(clamp(dy * 2.6, -1.6, 1.6) * (1 + 1.5 * k.set) + (g.rand() - 0.5) * 0.7, -s);
  pk.vx = Math.cos(ang) * r; pk.vy = Math.sin(ang) * r; pk.vz = low ? 0 : 0.6;
  pk.to = -1; pk.from = -1; pk.shot = 0; pk.lastT = 0;
  return true;
}

// --- Pokes ---------------------------------------------------------------------------------------------------------------
function startPoke(p, wind) { if (p.poke >= 0 || p.pokeCd > 0 || p.stun > 0) return false; p.poke = 0; p.pokeWind = wind; return true; }
function stepPoke(g, p, dt) {
  p.pokeCd = Math.max(0, p.pokeCd - dt);
  if (p.poke < 0) return;
  const pk = g.puck;
  p.poke += dt;
  if (p.poke < p.pokeWind) return;
  const c = pk.holder >= 0 ? g.players[pk.holder] : null, dx = pk.x - p.x, dy = pk.y - p.y, d = Math.hypot(dx, dy);
  const there = d < DUEL.reach && Math.abs(wrap(Math.atan2(dy, dx) - p.h)) < DUEL.cone && pk.z < 0.4;
  if (there && c && c.team !== p.team && c.immune <= 0) {
    // the carrier's body between the stick and the puck: shielded
    const t = clamp(((c.x - p.x) * dx + (c.y - p.y) * dy) / (d * d || 1), 0, 1), off = Math.hypot(p.x + dx * t - c.x, p.y + dy * t - c.y);
    if (off > 0.3 || d < 0.6) {
      // swept off his blade, to the poker's side
      const a = Math.atan2(p.y - pk.y, p.x - pk.x) + (g.rand() - 0.5) * 1.5;
      loosen(g, c, a, 3.2 + g.rand() * 1.6);
      pk.vx += p.vx * 0.55; pk.vy += p.vy * 0.55;
      p.pick = 0.1; p.poke = -1; p.pokeCd = DUEL.cooldown;
      say(g, 'poke', { by: p.i, on: c.i, hit: true });
      return;
    }
  } else if (there && !c && p.pick <= 0 && Math.hypot(pk.vx, pk.vy) < PUCK.take) { take(g, p); p.poke = -1; p.pokeCd = DUEL.cooldown * 0.5; return; }
  if (p.poke > p.pokeWind + DUEL.active) {
    p.poke = -1; p.pokeCd = DUEL.cooldown; p.slow = DUEL.whiff;
    if (p.i === g.me) say(g, 'poke', { by: p.i, on: -1, hit: false });
  }
}

// --- The skaters nobody holds ----------------------------------------------------------------------------------------------
/** How good a shot from (x, y) would be for `team`, 0..1: near, in front, the goalie out of the way */
export function chance(g, team, x, y) {
  const R = g.rink, s = team ? -1 : 1, ox = R.goalX - x * s, oy = y;
  if (ox < 0.8) return 0;
  const d = Math.hypot(ox, oy), open = Math.atan2(2 * R.postY * ox, d * d - R.postY * R.postY); // (the angle the mouth shows him)
  let q = clamp(open / 0.42, 0, 1) * clamp(1.25 - d / 19, 0, 1);
  const k = g.goalies[1 - team];
  if (k) { const f = clamp((k.x * s - x * s) / Math.max(0.5, ox), 0, 1), line = y * (1 - f); q *= 0.6 + clamp(Math.abs(line - k.y) * 1.1, 0, 0.9); }
  return clamp(q, 0, 1);
}
function laneWidth(g, a, bx, by, team) {
  const dx = bx - a.x, dy = by - a.y, L2 = dx * dx + dy * dy || 1;
  let w = 9;
  for (const f of g.players) {
    if (f.team === team || f.stun > 0 || f.off) continue;
    const t = ((f.x - a.x) * dx + (f.y - a.y) * dy) / L2;
    if (t < 0 || t > 1.05) continue;
    w = Math.min(w, Math.hypot(a.x + dx * t - f.x, a.y + dy * t - f.y));
  }
  return w;
}
const nearestFoe = (g, p) => { let best = null, bd = Infinity; for (const f of g.players) if (f.team !== p.team && !f.off) { const d = dist(f, p); if (d < bd) { bd = d; best = f; } } return { f: best, d: bd }; };
/** s until p could be at the puck, where it will be then */
function timeTo(g, p, out = null) {
  const pk = g.puck;
  let T = 0;
  for (let i = 0; i < 3; i++) {
    const k = Math.max(0, 1 - T * 0.12), x = pk.x + pk.vx * T * k, y = pk.y + pk.vy * T * k;
    T = Math.hypot(x - p.x, y - p.y) / 6.8;
    if (out) { out.x = x; out.y = y; }
  }
  return T + (p.stun > 0 ? p.stun + 0.4 : 0);
}
const _t = { x: 0, y: 0 };
const go = (p, x, y, sprint = false) => { p.ai.x = x; p.ai.y = y; p.ai.sprint = sprint; };

/** The one who goes for the puck: to where it will be when it is loose, goal side of the man who has it otherwise */
function goFor(g, p, holder, T, D) {
  const R = g.rink, s = p.team ? -1 : 1, gx = -R.goalX * s;
  if (!holder) { timeTo(g, p, _t); go(p, _t.x, _t.y, T > 0.7); p.ai.hunt = false; return; }
  const hisX = holder.x * s; // (in our own attacking frame: how far up the ice he is)
  const lead = clamp(dist(p, holder) / 9, 0, 0.7), cx = holder.x + holder.vx * lead, cy = holder.y + holder.vy * lead;
  const toGoal = Math.hypot(gx - cx, cy) || 1, goalSide = (p.x - holder.x) * -s > -0.4;
  if (hisX > lerp(-4, R.goalX, D.press) && goalSide) {
    // deep in his own end: wait for him higher up
    go(p, cx - s * 5.5, cy * 0.7);
    p.ai.hunt = false;
    return;
  }
  // goal side of him, closing in; now and then right through him
  // (he comes on at speed: skating back before him, not past him)
  const d = dist(p, holder), rush = goalSide && !p.ai.hunt && d < 9 && -(holder.vx * s) > 3;
  if (rush) { const T = clamp(d / 8, 0.35, 0.8), hx = holder.x + holder.vx * T, hy = holder.y + holder.vy * T, L = Math.hypot(gx - hx, hy) || 1, k = clamp(d * 0.35, 0.5, 2); go(p, hx + ((gx - hx) / L) * k, hy - (hy / L) * k, true); return; }
  const gap = clamp(dist(p, holder) - 1.6, 0, 1.6);
  if (!p.ai.hunt && dist(p, holder) < 5 && g.rand() < D.hit * 0.22) p.ai.hunt = true;
  const k = p.ai.hunt ? 0 : gap;
  go(p, cx + ((gx - cx) / toGoal) * k, cy + ((0 - cy) / toGoal) * k, dist(p, holder) > 3.5 || p.ai.hunt || !goalSide);
}

/** s for whom goes: a man the carrier has already left behind catches him too late */
const chaseTime = (g, p, holder) => timeTo(g, p) + (holder && (p.x - holder.x) * (p.team ? -1 : 1) > 1 ? 1.3 : 0);

// --- Five of them: their places ----------------------------------------------------------------------------------------------
/** His side of the ice: -1 or 1 (the centre 0). The other team's is mirrored through the centre spot */
const sideOf = (p) => (p.slot ? (p.slot % 2 ? -1 : 1) * (p.team ? -1 : 1) : 0);
/** `p` to (x, y) in his team's attacking frame, in from the boards */
function place(g, p, x, y, hurry = 8) {
  const R = g.rink, wx = clamp(x, 2.5 - R.goalX, R.goalX - 2) * (p.team ? -1 : 1), wy = clamp(y, 2.4 - R.halfW, R.halfW - 2.4);
  p.ai.hunt = false;
  go(p, wx, wy, Math.hypot(wx - p.x, wy - p.y) > hurry);
}
/** The puck is theirs. Before the other goal: a man at the crease, one across for the one-timer, one in the slot or behind the
 *  carrier, and the points held at the blue line. On the way there: the wings wide ahead, but no farther than the line until
 *  the puck is over it; the defenders behind it, never both up */
function attackFive(g, team, holder, mine, ai, px, sgn) {
  const R = g.rink, s = team ? -1 : 1, B = R.blue, inZone = px > B + 0.6, pk = g.puck;
  const spots = inZone
    ? [[R.goalX - 2.9, -sgn * 1.4], [R.goalX - 6.6, -sgn * 5.6], [R.goalX - 10.5, -sgn * 1], [R.goalX - 5, sgn * 9.5], [R.goalX - 9.5, sgn * 6]]
    : [[px + 9, -9], [px + 9, 9], [px + 5, -sgn * 2.5], [px + 2, sgn * 5], [px + 1, -sgn * 6]];
  const taken = mine.filter((p) => p !== holder && p.i === g.me).map((p) => ({ x: p.x, y: p.y }));
  for (const p of ai) {
    if (p === holder) continue;
    const side = sideOf(p);
    if (p.slot > 2) {
      // (the partner has it: level with him or a little behind, on the other side)
      const partner = holder.slot > 2;
      if (inZone) place(g, p, B + 1.8 + (side === sgn && px < R.goalX - 5 ? 1.2 : 0), side * 5.6 + pk.y * 0.2);
      else place(g, p, partner ? px - 2.5 : Math.min(px - 6, B - 2), partner ? -sgn * 6 : side * 4.4 + pk.y * 0.15);
      continue;
    }
    let best = 0, bs = -Infinity;
    spots.forEach(([ax, ay], i) => {
      const lx = inZone ? ax : Math.min(ax, B + 1.5), x = lx * s, y = ay;
      let v = -0.075 * Math.hypot(x - p.x, y - p.y) + 0.35 * Math.min(2.5, laneWidth(g, pk, x, y, team)) + 2.4 * chance(g, team, x, y) + (p.ai.opt === i ? 0.45 : 0) - (inZone ? 0 : 0.05 * Math.abs(y - side * 8)) - 0.05 * i;
      for (const f of g.sides[1 - team]) v += 0.1 * Math.min(4, Math.hypot(f.x - x, f.y - y));
      for (const q of taken) v -= 3 * Math.max(0, 1 - Math.hypot(q.x - x, q.y - y) / 5.5);
      if (v > bs) { bs = v; best = i; }
    });
    p.ai.opt = best;
    const x = inZone ? spots[best][0] : Math.min(spots[best][0], B + 1.5);
    taken.push({ x: x * s, y: spots[best][1] });
    place(g, p, x, spots[best][1], 9);
  }
}
/** The puck is not: one goes for it (`press`: a second one shuts the way out), the others keep their line; in the own zone a box
 *  of four before the goal, each drawn to the man who stands in his corner of it, nobody else to the puck */
function defendFive(g, team, holder, ai, px, sgn, D) {
  const R = g.rink, pk = g.puck, s = team ? -1 : 1, B = R.blue, gX = R.goalX, own = px < -B + 1, human = team ? null : g.players[g.me];
  let chaser = null, ct = Infinity;
  // (a defender leaves his line only for a puck in his own half)
  for (const p of ai) { const T = chaseTime(g, p, holder) + (p.slot > 2 && px > 0 ? 1.2 : 0) + (p.ai.role === 'chase' ? -0.2 : 0); if (T < ct) { ct = T; chaser = p; } }
  const humanAt = !!human && timeTo(g, human) < ct * (holder ? 0.7 : 0.8) && dist(human, pk) < 7;
  if (humanAt) chaser = null;
  let rest = ai.filter((p) => p !== chaser);
  if (chaser) { chaser.ai.role = 'chase'; goFor(g, chaser, holder, timeTo(g, chaser), D); }
  for (const p of rest) p.ai.role = '';
  const foes = g.sides[1 - team].filter((f) => f !== holder && !f.off);
  if (px > B && holder && D.press > 0.7) {
    // the second forechecker: on the line to the carrier's nearest man
    const f2 = rest.filter((p) => p.slot < 3).sort((a, b) => dist(a, pk) - dist(b, pk))[0], m = foes.slice().sort((a, b) => dist(a, holder) - dist(b, holder))[0];
    if (f2 && m) { place(g, f2, lerp(holder.x, m.x, 0.45) * s, lerp(holder.y, m.y, 0.45), 6); rest = rest.filter((p) => p !== f2); }
  }
  const posts = own
    ? [[3 - gX, sgn * 2.4, 1], [2.9 - gX, -sgn * 1.8, 1], [9.5 - gX, sgn * 4.6, 0], [10 - gX, -sgn * 3.6, 0]]
    : px > B
      ? [[B - 1.5, -5, 1], [B - 1.5, 5, 1], [B + 5, -sgn * 3, 0], [B + 1.5, sgn * 4, 0]]
      : [[Math.max(px - 6.5, 4 - gX), -3.6 + pk.y * 0.3, 1], [Math.max(px - 6.5, 4 - gX), 3.6 + pk.y * 0.3, 1], [px - 2, -sgn * 5, 0], [px - 3, sgn * 0.5, 0]];
  // (the player stands in one of the places: that one is his)
  if (human && !humanAt && human.stun <= 0) { let k = -1, kd = 9; posts.forEach((q, i) => { const d = Math.hypot(q[0] - human.x, q[1] - human.y); if (d < kd) { kd = d; k = i; } }); if (k >= 0 && rest.length < posts.length) posts.splice(k, 1); }
  for (const [x, y, back] of posts) {
    if (!rest.length) break;
    let p = null, bd = Infinity;
    for (const q of rest) { const d = Math.hypot(x * s - q.x, y - q.y) + (back !== (q.slot > 2 ? 1 : 0) ? 7 : 0) + (sideOf(q) * y < 0 ? 1.5 : 0); if (d < bd) { bd = d; p = q; } }
    rest = rest.filter((q) => q !== p);
    let tx = x, ty = y;
    if (own) {
      // drawn to the man in his corner, goal side of him
      let f = null, fd = 5;
      for (const m of foes) { const d = Math.hypot(m.x * s - x, m.y - y); if (!m.marked && d < fd) { fd = d; f = m; } }
      if (f) { f.marked = true; const dx = -gX - f.x * s, dy = -f.y, L = Math.hypot(dx, dy) || 1, k = Math.min(1.3, L * 0.4); tx = lerp(x, f.x * s + (dx / L) * k, 0.7); ty = lerp(y, f.y + (dy / L) * k, 0.7); }
    }
    // nobody crowds the puck: that is the chaser's
    const qx = tx - px, qy = ty - pk.y, qd = Math.hypot(qx, qy), room = px < 5 - gX ? 2 : 3.4;
    if (qd < room) { const k = qd > 0.2 ? room / qd : 0; tx = k ? px + qx * k : px - room; ty = k ? pk.y + qy * k : pk.y; }
    place(g, p, tx, ty, own ? 6 : 7);
  }
  for (const p of rest) place(g, p, Math.min(px - 4, B - 2), sideOf(p) * 5);
  for (const f of foes) f.marked = false;
}

function think(g, team) {
  const pl = g.players, pk = g.puck, R = g.rink, D = skill(g, team), s = team ? -1 : 1;
  const holder = pk.holder >= 0 ? pl[pk.holder] : pk.to >= 0 ? pl[pk.to] : null;
  const own = holder && holder.team === team, theirs = holder && holder.team !== team;
  const mine = pl.filter((p) => p.team === team && !p.off), ai = mine.filter((p) => p.i !== g.me);
  const px = pk.x * s, sgn = Math.sign(pk.y || (team ? 1 : -1));
  if (g.n > 3) { if (own) attackFive(g, team, holder, mine, ai, px, sgn); else defendFive(g, team, theirs ? holder : null, ai, px, sgn, D); return; }
  if (own) {
    // open for the pass: the places that a pass could be shot from (or that carry the puck out), each taken by one
    const deep = px > R.goalX - 15;
    const spots = deep
      ? [[R.goalX - 4.2, -sgn * 2.8], [R.goalX - 8.5, -sgn * 5], [R.goalX - 10, sgn * 1.5], [R.goalX - 13.5, -sgn * 3], [R.goalX - 5, -sgn * 6]]
      : [[px + 8, -sgn * 5.5], [px + 6, sgn * 7], [px - 4.5, -sgn * 4], [px + 11, -sgn * 1], [px - 5, sgn * 2]];
    const taken = mine.filter((p) => p !== holder && p.i === g.me).map((p) => ({ x: p.x, y: p.y }));
    // (without a goalie one stays home: behind the puck, ready to turn back)
    let home = null;
    if (!R.goalies) for (const p of ai) if (p !== holder && (!home || p.x * s < home.x * s)) home = p;
    for (const p of ai) {
      if (p === holder) continue;
      if (p === home) { go(p, clamp(px - 8, 5 - R.goalX, R.goalX - 12) * s, -sgn * 2.5, p.x * s > px - 3); continue; }
      let best = 0, bs = -Infinity;
      spots.forEach(([ax, ay], i) => {
        const x = clamp(ax, 4 - R.goalX, R.goalX - 2.5) * s, y = clamp(ay, 3 - R.halfW, R.halfW - 3);
        let v = -0.075 * Math.hypot(x - p.x, y - p.y) + 0.35 * Math.min(2.5, laneWidth(g, pk, x, y, team)) + 2.4 * chance(g, team, x, y) + (p.ai.opt === i ? 0.45 : 0);
        for (const f of pl) if (f.team !== team) v += 0.12 * Math.min(4, Math.hypot(f.x - x, f.y - y));
        for (const q of taken) v -= 3 * Math.max(0, 1 - Math.hypot(q.x - x, q.y - y) / 6);
        if (v > bs) { bs = v; best = i; }
      });
      p.ai.opt = best;
      const x = clamp(spots[best][0], 4 - R.goalX, R.goalX - 2.5) * s, y = clamp(spots[best][1], 3 - R.halfW, R.halfW - 3);
      taken.push({ x, y });
      go(p, x, y, Math.hypot(x - p.x, y - p.y) > 9);
    }
    return;
  }
  // without it: one at the puck, the others between their men and the goal
  const gx = -R.goalX * s;
  const human = mine.find((p) => p.i === g.me);
  let chaser = null, ct = Infinity;
  for (const p of ai) { const T = chaseTime(g, p, theirs ? holder : null); if (T < ct) { ct = T; chaser = p; } }
  if (human && chaser) {
    // (the player's own man goes for it when he is clearly nearer: his mate covers for him instead)
    const T = timeTo(g, human);
    if (T < ct * (theirs ? 0.6 : 0.75) && dist(human, pk) < 6) chaser = null;
  }
  const men = pl.filter((f) => f.team !== team && f !== holder && !f.off).sort((a, b) => Math.abs(a.x - gx) - Math.abs(b.x - gx));
  // (no goalie: the hindmost stands before the goal while the puck is on our side of the ice)
  let guard = null;
  if (!R.goalies && px < 14) for (const p of ai) if (p !== chaser && (!guard || Math.abs(p.x - gx) < Math.abs(guard.x - gx))) guard = p;
  for (const p of ai) {
    if (p === guard) { const dx = pk.x - gx, L = Math.hypot(dx, pk.y) || 1, k = clamp(L * 0.32, 1.2, 6); p.ai.hunt = false; go(p, gx + (dx / L) * k, (pk.y / L) * k, dist(p, { x: gx, y: 0 }) > 9); continue; }
    if (p === chaser) {
      goFor(g, p, theirs ? holder : null, ct, D);
      continue;
    }
    p.ai.hunt = false;
    // (left behind by the carrier: back before the own goal, all out, instead of after a man)
    if (theirs && !R.goalies && Math.abs(p.x - gx) > Math.abs(holder.x - gx) - 1) { go(p, gx + s * 2.6, clamp(p.y, -2, 2), true); continue; }
    const f = men.length ? men.reduce((a, b) => (a.marked ? b : b.marked ? a : dist(p, a) * 0.5 + Math.abs(a.x - gx) < dist(p, b) * 0.5 + Math.abs(b.x - gx) ? a : b)) : null;
    // the last man stands in the slot when the puck is near, else goal side of the man he takes
    if (f && !f.marked) {
      f.marked = true;
      const dx = gx - f.x, dy = -f.y, L = Math.hypot(dx, dy) || 1, k = Math.min(2.2, L * 0.3);
      go(p, f.x + (dx / L) * k + (pk.x - f.x) * 0.12, f.y + (dy / L) * k + (pk.y - f.y) * 0.12, Math.hypot(f.x - p.x, f.y - p.y) > 6);
    } else { const dx = pk.x - gx, L = Math.hypot(dx, pk.y) || 1; go(p, gx + (dx / L) * 5, (pk.y / L) * 5, dist(p, { x: gx, y: 0 }) > 14); }
  }
  for (const f of men) f.marked = false;
}

/** The man with the puck decides: shoot, pass, or carry it on through the gap */
function decide(g, p, dt) {
  const pk = g.puck, R = g.rink, D = skill(g, p.team), s = p.team ? -1 : 1, A = p.ai;
  A.hold += dt;
  if (p.wind >= 0) { // (the wind-up: seen, blocked, poked away)
    p.wind += dt;
    if (p.wind > 0.16 + 0.26 * p.windPower) shoot(g, p, p.windAim, p.windPower, false, D.aim);
    return;
  }
  A.t -= dt;
  const fd = nearestFoe(g, p).d;
  if (A.t <= 0) {
    A.t = D.think * (0.8 + 0.4 * g.rand());
    const q = chance(g, p.team, pk.x, pk.y), lane = laneWidth(g, pk, s * R.goalX, 0, p.team), gd = Math.hypot(R.goalX - pk.x * s, pk.y);
    // who is better placed, and can be reached?
    let best = null, bv = 0;
    for (const m of g.players) {
      if (m.team !== p.team || m === p || m.stun > 0 || m.off) continue;
      const d = dist(m, p);
      if (d < 2.5 || d > 26) continue;
      const w = laneWidth(g, pk, m.x + m.vx * 0.4, m.y + m.vy * 0.4, p.team);
      if (w < 0.95) continue;
      const open = Math.min(4, nearestFoe(g, m).d) * 0.07;
      const v = 1.25 * chance(g, p.team, m.x, m.y) - q + 0.022 * (m.x - p.x) * s + open + (fd < 2 ? 0.28 : 0);
      if (v > bv) { bv = v; best = m; }
    }
    if (q > 0.34 && lane > 0.42 && A.hold > 0.15 && (q > 0.55 || gd < 7 || g.rand() < 0.42) && !(best && bv > 0.55 && g.rand() < 0.6)) { windUp(g, p, clamp(0.15 + 0.7 * g.rand() * clamp(gd / 10, 0.4, 1), 0, 1)); return; }
    if (best && A.hold > 0.3 && bv > 0.42 + 0.3 * g.rand()) { pass(g, p, best, D.passErr); return; }
    // (from the point or the half wall, with a way through: for the rebound)
    if (g.n > 3 && gd < 19 && q > 0.1 && lane > 0.5 && A.hold > 0.6 && g.rand() < 0.3) { windUp(g, p, 0.45 + 0.5 * g.rand()); return; }
    if (gd < 5 && q > 0.2) { windUp(g, p, 0.1); return; }
    // on through the gap: a few ways ahead, the one with the most room that leads to the goal
    let bx = 0, bs = -Infinity;
    const home = Math.atan2(-pk.y * 0.9, (R.goalX - 3.2 - pk.x * s) * s);
    for (let i = -4; i <= 4; i++) {
      const a = home + i * 0.36, x = p.x + Math.cos(a) * 5, y = p.y + Math.sin(a) * 5;
      let v = -Math.abs(i) * 0.24 + (A.bias === Math.sign(i) ? 0.2 : 0);
      for (const o of g.players) if (o.team !== p.team && o.stun <= 0 && !o.off) {
        const t = clamp(((o.x - p.x) * Math.cos(a) + (o.y - p.y) * Math.sin(a)) / 5, 0, 1), w = Math.hypot(p.x + Math.cos(a) * 5 * t - o.x, p.y + Math.sin(a) * 5 * t - o.y);
        v -= 1.9 * Math.max(0, 1 - w / 2.7) * (1 - 0.4 * t);
      }
      _t.x = x; _t.y = y;
      if (R.contain(_t, 1.6)) v -= 0.9;
      if (v > bs) { bs = v; bx = i; }
    }
    A.bias = Math.sign(bx);
    const a = home + bx * 0.36;
    go(p, p.x + Math.cos(a) * 5, p.y + Math.sin(a) * 5, false);
  }
}
function windUp(g, p, power) {
  const k = g.goalies[1 - p.team], R = g.rink;
  // at the side the goalie leaves open
  const side = k ? (Math.abs(k.y - p.y * 0.1) > 0.08 ? -Math.sign(k.y - p.y * 0.1) : g.rand() < 0.5 ? -1 : 1) : g.rand() < 0.5 ? -1 : 1;
  p.wind = 0; p.windPower = power; p.windAim = side * R.postY * (0.45 + 0.42 * g.rand());
}

function driveAi(g, p, dt) {
  const D = skill(g, p.team), pk = g.puck, A = p.ai;
  let mx = A.x - p.x, my = A.y - p.y, sprint = A.sprint;
  if (pk.to === p.i) { timeTo(g, p, _t); mx = _t.x - p.x; my = _t.y - p.y; sprint = false; if (Math.hypot(mx, my) < 0.8) { mx = (pk.x - p.x) * 0.1; my = (pk.y - p.y) * 0.1; } }
  const d = Math.hypot(mx, my), k = d > 2.2 ? 1 / d : d > 0.35 ? 1 / 2.2 : 0;
  mx *= k; my *= k;
  // (standing off the puck: turned towards it)
  if (d < 0.6 && pk.holder !== p.i) p.h = wrap(p.h + clamp(wrap(Math.atan2(pk.y - p.y, pk.x - p.x) - p.h), -4 * dt, 4 * dt));
  if (pk.holder === p.i) handle(g, p, mx, my, dt);
  skate(p, mx, my, sprint, dt, D.speed * (pk.holder === p.i ? SKATING.carry : 1));
  if (p.stamina < 0.25) p.stamina += dt * 0.1;
  const c = pk.holder >= 0 ? g.players[pk.holder] : null;
  if (c && c.team !== p.team && c.immune <= 0 && p.poke < 0 && p.pokeCd <= 0 && dist(p, pk) < DUEL.reach * 0.95 && Math.abs(wrap(Math.atan2(pk.y - p.y, pk.x - p.x) - p.h)) < 0.8 && g.rand() < D.eager * dt) startPoke(p, D.poke);
}

// --- The player ------------------------------------------------------------------------------------------------------------
/** Where a shot of his would go for this stick: { goal: in reach of the mouth, y: the point on the goal line, a: the way }.
 *  The stick picks the corner; let go, it goes the way he skates, helped into the mouth */
const _aim = { goal: false, y: 0, a: 0 };
export function aimOf(g, p, mx, my) {
  const R = g.rink, s = p.team ? -1 : 1, gx = R.goalX * s, ox = (gx - p.x) * s;
  const lat = my, way = Math.hypot(mx, my) > 0.3 ? Math.atan2(my, mx) : p.h, to = Math.atan2(-p.y, gx - p.x);
  _aim.a = way;
  _aim.goal = ox > 0.6 && Math.hypot(ox, p.y) < (R.goalies ? 27 : 12) && (Math.abs(wrap(p.h - to)) < 1.45 || Math.abs(wrap(way - to)) < 1.0) && (Math.abs(p.y) < ox * 4);
  if (Math.abs(lat) > 0.22) _aim.y = clamp(lat * 1.25, -1, 1) * R.postY * (R.goalies ? 0.84 : 0.5);
  else { const c = Math.cos(p.h) * s; _aim.y = c > 0.2 ? clamp(p.y + (Math.sin(p.h) / Math.cos(p.h)) * (gx - p.x), -R.postY * 0.62, R.postY * 0.62) : 0; }
  return _aim;
}
/** The mate a pass would go to for this stick (or null: along the stick) */
export function passTo(g, p, mx, my) {
  const way = Math.hypot(mx, my) > 0.3 ? Math.atan2(my, mx) : p.h;
  let best = null, bs = Infinity;
  for (const m of g.players) {
    if (m.team !== p.team || m === p || m.off) continue;
    const a = Math.abs(wrap(Math.atan2(m.y - p.y, m.x - p.x) - way)), d = dist(m, p);
    if (a > 1.9) continue;
    const v = a + 0.015 * d + 0.35 * Math.max(0, 1 - laneWidth(g, p, m.x, m.y, p.team));
    if (v < bs) { bs = v; best = m; }
  }
  return best;
}
/** What the buttons do now: 'puck' | 'receive' (a pass is on its way to him) | 'chase' (theirs or loose) | 'faceoff' | 'penalty' | 'watch' */
export function situation(g) {
  if (g.phase === 'faceoff') return 'faceoff';
  if (g.phase === 'so') return g.so.side === 0 ? 'penalty' : 'watch';
  if (g.phase !== 'play') return 'watch';
  if (g.puck.holder === g.me) return 'puck';
  return g.puck.holder < 0 && g.puck.to === g.me ? 'receive' : 'chase';
}
/** Who should have the player's stick now: with it held the nearest man that way, else the one who can do the most about the
 *  puck (soonest at it, goal side of it) */
const worth = (g, p) => timeTo(g, p) + (p.x > g.puck.x + 1 ? 0.5 : 0) + (p.i === g.next ? -0.12 : 0);
export function nextMan(g, mx = 0, my = 0) {
  const me = g.players[g.me], way = Math.hypot(mx, my) > 0.35 ? Math.atan2(my, mx) : null;
  let best = -1, bs = Infinity, that = -1, ts = Infinity;
  for (const p of g.sides[0]) {
    if (p === me || p.stun > 0 || p.off) continue;
    const v = worth(g, p);
    if (v < bs) { bs = v; best = p.i; }
    if (way === null) continue;
    const a = Math.abs(wrap(Math.atan2(p.y - me.y, p.x - me.x) - way)), d = dist(p, me) * (1 + 1.3 * a) - (p.i === g.next ? 0.8 : 0);
    if (a < 0.9 && d < ts) { ts = d; that = p.i; }
  }
  return that >= 0 ? that : best;
}
/** Without the puck: the change nobody asked for, when his man is out of the play and another is well placed. Never in the
 *  middle of a check or a poke, and not again at once */
function autoChange(g, p, dt) {
  const pk = g.puck, since = g.played - g.changed, d = dist(p, pk);
  g.lostT += dt;
  if (since < g.wait || p.poke >= 0 || p.stun <= 0 && (d < 2.4 || p.pokeCd > DUEL.cooldown - 0.2)) { g.away = 0; return; }
  const to = nextMan(g);
  if (to < 0) return;
  const gain = worth(g, p) - worth(g, g.players[to]), lost = g.lostT < 1.2;
  const out = p.stun > 0.3 || gain > (lost ? CHANGE.lost : CHANGE.away) && (lost || d > CHANGE.far);
  g.away = out ? g.away + dt : 0;
  if (g.away > CHANGE.hold) control(g, to, 'auto');
}

function drivePlayer(g, inp, dt) {
  const p = g.players[g.me], pk = g.puck, has = pk.holder === p.i;
  const down = inp.shoot && !g.prev.shoot, up = !inp.shoot && g.prev.shoot, passDown = inp.pass && !g.prev.pass;
  let mx = inp.x || 0, my = inp.y || 0, sprint = !!inp.sprint;
  g.stickX = mx; g.stickY = my; g.sprinting = sprint;
  const role = situation(g);
  if (role === 'chase' && g.phase === 'play') {
    g.next = nextMan(g, mx, my);
    if (passDown && g.next >= 0) { control(g, g.next, 'hand'); return drivePlayer(g, { ...inp, pass: false }, dt); }
    autoChange(g, p, dt);
    if (g.me !== p.i) return drivePlayer(g, inp, dt);
  } else g.next = -1;
  if (p.stun > 0) g.charge = -1;
  else if (role === 'chase') {
    g.charge = -1;
    if (down) startPoke(p, DUEL.wind);
  } else {
    if (down) g.charge = 0;
    if (g.charge >= 0) {
      g.charge += dt;
      const power = clamp((g.charge - CHARGE.tap) / (CHARGE.full - CHARGE.tap), 0, 1);
      if (has && (up || !inp.shoot || g.charge > CHARGE.hold)) {
        const aim = aimOf(g, p, mx, my);
        if (aim.goal) shoot(g, p, aim.y, power); else if (g.phase !== 'so') dump(g, p, aim.a, power);
        g.charge = -1;
      } else if (!inp.shoot && !has) g.charge = -1;
    }
    // (pressed while the pass is still on its way: on at once, with the first touch)
    g.again = Math.max(0, g.again - dt);
    if (passDown && role === 'receive') { g.again = 1.2; g.charge = -1; }
    if ((passDown || g.again > 0) && has && g.phase === 'play') {
      g.again = 0;
      const m = passTo(g, p, mx, my);
      g.charge = -1;
      if (m) { pass(g, p, m, 0.012); return drivePlayer(g, { ...inp, pass: false }, dt); } // (the other is his man now)
      dump(g, p, Math.hypot(mx, my) > 0.3 ? Math.atan2(my, mx) : p.h, 0.1);
    }
  }
  if (role === 'receive') {
    // The pass on its way: he skates to meet it by himself. The stick still held where the pass was sent means the pass, not
    // his way; moved since, it steers him, helped a little towards the puck
    const w = g.passWay;
    if (w && (Math.hypot(mx - w.x, my - w.y) > 0.55)) g.passWay = null;
    timeTo(g, p, _t);
    let tx = _t.x - p.x, ty = _t.y - p.y;
    const d = Math.hypot(tx, ty), k = d > 2.2 ? 1 / d : d > 0.35 ? 1 / 2.2 : 0;
    tx *= k; ty *= k;
    if (g.passWay || Math.hypot(mx, my) < 0.2) { mx = tx; my = ty; sprint = sprint && d > 3; } else { mx = mx * 0.6 + tx * 0.5; my = my * 0.6 + ty * 0.5; const L = Math.max(1, Math.hypot(mx, my)); mx /= L; my /= L; }
    if (d < 0.5) p.h = wrap(p.h + clamp(wrap(Math.atan2(pk.y - p.y, pk.x - p.x) - p.h), -4 * dt, 4 * dt));
  }
  // winding up he glides, turned towards the corner the stick picks
  const winding = g.charge >= 0 && has;
  if (winding) {
    const f = g.charge > CHARGE.tap ? Math.exp(-1.1 * dt) : 1, aim = aimOf(g, p, mx, my);
    p.vx *= f; p.vy *= f;
    if (aim.goal) p.h = wrap(p.h + clamp(wrap(Math.atan2(aim.y - p.y, g.rink.goalX - p.x) - p.h), -5 * dt, 5 * dt));
    mx = my = 0;
  }
  if (has) { flick(g, p, mx, my, dt); handle(g, p, winding ? 0 : mx, winding ? 0 : my, dt); }
  skate(p, mx, my, sprint && !winding, dt, SKATING.speed * (has ? SKATING.carry : 1));
}

// --- The shoot-out -----------------------------------------------------------------------------------------------------------
/** Penalties, in turn: the player's team first. Best of three, then one each until it is decided */
function startShootout(g) {
  g.so = { round: 1, side: 0, by: 0, us: [], them: [], stage: 'set', t: 0, result: null, touched: false, maxX: 0, plan: null };
  g.phase = 'so';
  setPenalty(g);
  say(g, 'shootout');
}
function setPenalty(g) {
  // (another man each round, the centre first)
  const so = g.so, p = g.sides[so.side][(so.round - 1) % g.n], s = so.side ? -1 : 1, watcher = centre(g, 0);
  lineUp(g, 0, 0);
  so.by = p.i;
  if (!so.side) g.me = p.i;
  for (const q of g.players) q.off = q !== p;
  Object.assign(p, { x: -1.6 * s, y: 0, h: so.side ? Math.PI : 0 });
  if (so.side) Object.assign(watcher, { off: false, x: 4, y: 0, h: Math.PI }); // (the player watches from the centre circle)
  Object.assign(g.puck, { x: 0, y: 0, holder: p.i, last: p.i });
  blade(p, g.puck);
  Object.assign(so, { stage: 'set', t: 0, result: null, touched: false, maxX: 0 });
  // the other side's idea for this one: where from, which side, a move across the goalie or not
  so.plan = { y: (g.rand() - 0.5) * 9, d: 4 + g.rand() * 4.5, side: g.rand() < 0.5 ? -1 : 1, deke: g.rand() < 0.45, power: g.rand() * 0.7 };
}
function soDecided(so, rules) {
  const a = so.us.filter((r) => r === 'goal').length, b = so.them.filter((r) => r === 'goal').length, n = rules.soRounds;
  if (so.us.length <= n && so.them.length <= n) { const la = n - so.us.length, lb = n - so.them.length; return a > b + lb ? 1 : b > a + la ? -1 : la + lb === 0 && a !== b ? Math.sign(a - b) : 0; }
  if (so.us.length !== so.them.length) return 0;
  if (a !== b) return Math.sign(a - b);
  return so.us.length >= rules.soMax ? -1 : 0;
}
function stepShootout(g, inp, dt) {
  const so = g.so, pk = g.puck, R = g.rink, p = g.players[so.by], s = so.side ? -1 : 1, k = g.goalies[so.side ? 0 : 1];
  so.t += dt;
  if (so.stage === 'set') {
    if (so.t > (so.side ? 0.9 : 0.5)) { so.stage = 'go'; so.t = 0; }
    g.charge = -1;
    return;
  }
  if (so.stage === 'go') {
    if (!so.side) { if (pk.holder === p.i || pk.lastT < 0.1) drivePlayer(g, inp, dt); else skate(p, 0, 0, false, dt); } else if (pk.holder === p.i) penaltyAi(g, p, k, dt); else skate(p, 0, 0, false, dt);
    keepOff(g, p);
    stepGoalie(g, k, dt);
    if (pk.holder >= 0) carry(g); else flyPuck(g, dt);
    so.maxX = Math.max(so.maxX, pk.x * s);
    if (!so.result) {
      if (so.t > g.rules.soTime) so.result = 'time';
      else if (pk.x * s > R.goalX + 0.05 && !pk.inNet) so.result = so.touched ? 'post' : 'wide';
      else if (pk.x * s < so.maxX - 4) so.result = so.touched ? 'post' : 'back';
      else if (pk.holder < 0 && pk.lastT > 0.15 && Math.hypot(pk.vx, pk.vy) < 1) so.result = so.touched ? 'post' : 'wide';
    }
    if (so.result) {
      (so.side ? so.them : so.us).push(so.result);
      if (so.result !== 'goal') say(g, 'penalty', { side: so.side, result: so.result });
      so.stage = 'result'; so.t = 0; g.charge = -1;
    }
    return;
  }
  // the result: the puck and the goalie play themselves out
  skate(p, 0, 0, false, dt); keepOff(g, p);
  k.shot = pk.shot;
  if (pk.holder < 0) flyPuck(g, dt); else { pk.holder = -1; pk.lastT = 0; }
  stepGoalie(g, k, dt);
  if (g.phase !== 'so' || so.t < 2.1) return;
  const won = soDecided(so, g.rules);
  if (won) {
    for (const q of g.players) q.off = false;
    if (won > 0) g.us++; else g.them++;
    so.won = won;
    finish(g);
    return;
  }
  if (so.side) so.round++;
  so.side = 1 - so.side;
  setPenalty(g);
  say(g, 'next', { side: so.side });
}
function penaltyAi(g, p, k, dt) {
  const so = g.so, pl = so.plan, R = g.rink, s = p.team ? -1 : 1, left = R.goalX - g.puck.x * s, D = skill(g, 1);
  if (p.wind >= 0) { p.wind += dt; if (p.wind > 0.14 + 0.2 * p.windPower) shoot(g, p, p.windAim, p.windPower, false, D.aim * 0.6); skate(p, 0, 0, false, dt, D.speed); return; }
  let y = pl.y * clamp((left - 5) / 14, 0, 1);
  if (pl.deke && left < 6.5) y = pl.side * 1.9;
  const mx = s, my = clamp((y - p.y) * 0.4, -1, 1);
  handle(g, p, mx, my, dt);
  skate(p, mx * (left < 6 ? 0.75 : 0.95), my, false, dt, D.speed);
  if (left < (pl.deke ? 3.1 : pl.d)) { windUp(g, p, pl.deke ? 0.1 : pl.power); if (pl.deke) p.windAim = pl.side * R.postY * 0.8; }
}

/** The puck on the carrier's blade: clear of the nets, over the line if he tucks it in, lost if he runs into the goalie */
function carry(g) {
  const pk = g.puck, p = g.players[pk.holder], R = g.rink;
  const x0 = pk.x;
  blade(p, pk);
  pk.vx = p.vx; pk.vy = p.vy; pk.z = 0; pk.lastT = 0; pk.last = p.i;
  R.contain(pk, 0.06);
  if (!R.goalies) { if (Math.abs(pk.y) < R.postY - 0.05 && Math.abs(x0) <= R.goalX && Math.abs(pk.x) > R.goalX && Math.sign(pk.x) === (p.team ? -1 : 1)) goal(g, p.team); return; }
  const k = g.goalies[pk.x > 0 ? 1 : 0];
  if (k.team !== p.team && Math.hypot(pk.x - k.x, pk.y - k.y) < 0.4 + 0.12 * k.down) {
    k.saveT = 0;
    loosen(g, p, Math.atan2(pk.y - k.y, pk.x - k.x) + (g.rand() - 0.5) * 0.8, 3.2);
    pk.last = -1;
    say(g, 'save', { team: k.team, by: p.i, glove: false, k: 0.3 });
    if (g.phase === 'so') g.so.result ??= 'save';
    return;
  }
  const s = Math.sign(pk.x), ax = Math.abs(pk.x);
  if (ax > R.goalX && Math.abs(x0) <= R.goalX + 0.02 && Math.abs(pk.y) < R.postY - 0.04 && s === (p.team ? -1 : 1) && Math.abs(p.x) < R.goalX) { pk.shotBy = p.i; goal(g, p.team); pk.vx = s * 2; pk.vy = 0; return; }
  outOfNet(g, pk);
}

function finish(g) { g.phase = 'done'; g.t = 0; say(g, 'over'); }

// --- One step ------------------------------------------------------------------------------------------------------------------
/** inp: { x, y: the stick in the rink's frame, |.| 0..1; shoot, pass, sprint: held }. What happened is in g.events */
export function stepMatch(g, dt, inp) {
  const n = Math.max(1, Math.ceil(dt / 0.0168 - 1e-6));
  for (let i = 0; i < n; i++) step(g, dt / n, inp);
  return g;
}
function step(g, dt, inp) {
  const pk = g.puck, pl = g.players, r = g.rules;
  g.t += dt;
  g.stickX = inp.x || 0; g.stickY = inp.y || 0;
  for (const p of pl) {
    p.pick = Math.max(0, p.pick - dt); p.immune = Math.max(0, p.immune - dt); p.slow = Math.max(0, p.slow - dt); p.swing = Math.max(0, p.swing - dt * 2.6);
    p.stun = Math.max(0, p.stun - dt); p.fall = Math.max(0, p.fall - dt * 0.8);
  }
  if (g.phase === 'so') stepShootout(g, inp, dt);
  else if (g.phase === 'faceoff') stepFaceoff(g, inp);
  else if (g.phase === 'play') play(g, inp, dt);
  else if (g.phase !== 'ready' && g.phase !== 'done') {
    // the whistle, a goal, a break: everybody glides on
    for (const p of pl) { skate(p, 0, 0, false, dt); keepOff(g, p); }
    if (pk.holder >= 0) carry(g); else flyPuck(g, dt);
    for (const k of g.goalies) if (g.phase !== 'goal') stepGoalie(g, k, dt); else k.sag = k.team !== g.scoredBy ? Math.min(1, k.sag + dt) : 0;
    if (g.phase === 'goal' && g.t > r.goalS) {
      if ((r.firstTo && Math.max(g.us, g.them) >= r.firstTo) || g.sudden) finish(g); else if (g.clock >= r.periodS) endPeriod(g); else faceoff(g, 0, 0);
    } else if (g.phase === 'whistle' && g.t > r.whistleS) faceoff(g, g.spot[0], g.spot[1]);
    else if (g.phase === 'break' && g.t > r.breakS) { g.period++; g.clock = 0; faceoff(g, 0, 0); }
  }
  g.prev.shoot = !!inp.shoot; g.prev.pass = !!inp.pass;
}
function endPeriod(g) {
  const r = g.rules, last = g.period >= r.periods;
  say(g, 'periodEnd', { period: g.period });
  if (!last) { g.phase = 'break'; g.t = 0; return; }
  if (g.us !== g.them) finish(g); else if (r.shootout) startShootout(g); else finish(g);
}
/** The face-off: the puck drops when it drops; whoever's stick is quicker sends it back to his man */
function stepFaceoff(g, inp) {
  const pressed = (inp.shoot && !g.prev.shoot) || (inp.pass && !g.prev.pass), after = g.t - g.drop;
  if (pressed && after < 0) { g.early = true; return; }
  if (after < 0) return;
  if (g.dropWon < 0) { g.dropWon = 2; say(g, 'drop'); }
  if (pressed && !g.early) return drawn(g, 0);
  if (after > (g.early ? 0.12 : g.quick)) drawn(g, 1);
}
function drawn(g, team) {
  const pk = g.puck, back = pointMan(g, team), me = centre(g, team);
  g.phase = 'play'; g.t = 0;
  pk.last = me.i; pk.lastT = 0; pk.to = back.i; pk.toT = 0;
  const a = Math.atan2(back.y - pk.y, back.x - pk.x) + (g.rand() - 0.5) * 0.25;
  pk.vx = Math.cos(a) * 8.5; pk.vy = Math.sin(a) * 8.5;
  centre(g, 0).pick = centre(g, 1).pick = 0.35;
  if (!team) { me.swing = 0.4; control(g, back.i, 'pass'); }
  say(g, 'draw', { team, early: g.early });
}

function play(g, inp, dt) {
  const pk = g.puck, pl = g.players, r = g.rules;
  g.clock += dt; g.played += dt;
  drivePlayer(g, inp, dt);
  g.thinkT = (g.thinkT ?? 0) - dt;
  if (g.thinkT <= 0) { g.thinkT = 0.12; think(g, 0); think(g, 1); }
  for (const p of pl) {
    if (p.i !== g.me) {
      if (pk.holder === p.i && p.stun <= 0) decide(g, p, dt); else p.wind = -1;
      if (g.phase !== 'play') return;
      driveAi(g, p, dt);
    }
    stepPoke(g, p, dt);
  }
  bodies(g);
  for (const p of pl) keepOff(g, p);
  for (const k of g.goalies) { stepGoalie(g, k, dt); if (g.phase !== 'play') return; }
  if (pk.holder >= 0) carry(g);
  else {
    const had = pk.to;
    flyPuck(g, dt);
    if (g.phase !== 'play') return;
    pickUp(g);
    if (pk.holder >= 0 && had === pk.holder && pk.holder !== g.me) firstTime(g, pl[pk.holder]);
    if (pk.to >= 0 && (pk.toT > 2.6 || Math.hypot(pk.vx, pk.vy) < 2)) pk.to = -1;
  }
  if (g.phase !== 'play') return;
  // nothing gets stuck: a puck nobody frees (under the bodies, dead in a corner) is whistled
  if (Math.hypot(pk.x - g.stallX, pk.y - g.stallY) > 2.2 || pk.holder === g.me) { g.stall = 0; g.stallX = pk.x; g.stallY = pk.y; } else if ((g.stall += dt) > 4.5) whistle(g, 'stuck', pk.x, pk.y);
  if (g.phase === 'play' && !g.sudden && g.clock >= r.periodS && !(pk.shot && pk.shotT < 0.8)) {
    // (a shot in the air is played out)
    if (r.sudden && g.period >= r.periods && g.us === g.them) { g.sudden = true; say(g, 'sudden'); } else endPeriod(g);
  } else if (g.sudden && r.capS && g.clock >= r.capS) finish(g);
}
/** One of theirs who gets a good pass in a good place shoots it first time */
function firstTime(g, p) {
  const q = chance(g, p.team, p.x, p.y), D = skill(g, p.team), s = p.team ? -1 : 1;
  if (q < 0.36 || laneWidth(g, g.puck, s * g.rink.goalX, 0, p.team) < 0.4 || g.rand() > (p.team ? 0.35 + 0.4 * D.press : 0.85)) return;
  windUp(g, p, 0.35 + 0.35 * g.rand());
  shoot(g, p, p.windAim, p.windPower, true, D.aim * 0.8);
}

/** The lead at the end (0: none), what the medals and the lists go by */
/** The name on the ice of man `i`: [number or null, name] */
export const nameOf = (g, squads, i) => SQUADS[squads[g.players[i].team]][g.players[i].slot];
/** Who scored, as it is said: 'Goal: 19 Flütsch, assist 27 Zinsli' ('You' is the player himself, on the pond) */
export function goalText(g, squads, scorer, assist = -1) {
  const who = (i) => { const [n, name] = nameOf(g, squads, i); return n === null ? name : `${n} ${name}`; };
  return assist >= 0 ? msg('Goal: {who|t}, assist {by|t}', 'Tor: {who|t}, Assist {by|t}', { who: who(scorer), by: who(assist) }) : msg('Goal: {who|t}', 'Tor: {who|t}', { who: who(scorer) });
}
export const matchLead = (g) => Math.max(0, g.us - g.them);
export const secondsLeft = (g) => Math.max(0, g.rules.periodS - g.clock);

// --- The camera ----------------------------------------------------------------------------------------------------------------
/** High behind the play, always looking the way the player's team attacks ("Dynamic High"): it follows the puck, not the man,
 *  hardly turns, comes closer before the other goal and goes back for a long pass. wide and tall: a landscape picture and a
 *  phone held upright. fov (degrees, upright), base: m behind what it looks at, near: before the other goal, far: at the most;
 *  high: m up for each of them back; edge: how much of the half picture the man and the puck may use, foot: downwards (the
 *  thumbs' buttons lie there) */
export const CAMERA = {
  wide: { fov: 46, base: 15.5, near: 13.5, far: 25, high: 0.68, ahead: 2.6, edge: 0.84, foot: 0.66 },
  tall: { fov: 62, base: 18.5, near: 15.5, far: 27, high: 0.7, ahead: 1.5, edge: 0.84, foot: 0.44 }
};
/** Where (x, y, z) of the ice lies in the picture of camera `C`: { sx, sy: -1..1 inside it, depth: m before it } */
export function inPicture(C, x, y, z, aspect, out = {}) {
  const fx = C.lx - C.x, fy = C.ly - C.y, fz = C.lz - C.z, L = Math.hypot(fx, fy, fz) || 1, flat = Math.hypot(fx, fy) || 1e-6;
  const dx = x - C.x, dy = y - C.y, dz = z - C.z, tv = Math.tan((C.fov * Math.PI) / 360);
  const depth = (dx * fx + dy * fy + dz * fz) / L, right = (-dx * fy + dy * fx) / flat, up = (dz * flat - ((dx * fx + dy * fy) / flat) * fz) / L;
  out.depth = depth; out.sx = right / (Math.max(0.1, depth) * tv * aspect); out.sy = up / (Math.max(0.1, depth) * tv);
  return out;
}
const _see = {};
/**
 * One step of the camera. `C`: its state (null: a new one, placed at once), v: { puck, me, to: the man a pass is meant for or
 * null, aspect, goalX, reach: { back, side, top } (how far it may go: the stands, the roof) }. The state holds x, y, z and the
 * point it looks at (lx, ly, lz) in the rink's frame, fov, and a: the way "up the ice" that the stick is read by.
 */
export function followPlay(C, v, dt) {
  const K = v.aspect < 0.9 ? CAMERA.tall : CAMERA.wide, first = !C, P = v.puck, M = v.me, R = v.reach;
  C ||= { fx: P.x, fy: P.y, d: K.base, a: 0, x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, fov: K.fov };
  const e = (r) => (first ? 1 : 1 - Math.exp(-r * dt));
  // what it looks at: the puck and where it goes, drawn a little to the man, and before the other goal towards that
  const wx = lerp(P.x + clamp((P.vx || 0) * 0.32, -4, 4), M.x, 0.25), wy = lerp(P.y + clamp((P.vy || 0) * 0.2, -2, 2), M.y, 0.3) * (P.x > v.goalX * 0.45 ? (K === CAMERA.tall ? 0.62 : 0.8) : 1);
  C.fx += (wx - C.fx) * e(3.4); C.fy += (wy - C.fy) * e(3);
  C.fov = K.fov;
  C.a += (clamp(Math.atan2(-C.fy * 0.4, Math.max(12, v.goalX + 10 - C.fx)), -0.1, 0.1) - C.a) * e(1.2);
  const deep = clamp((C.fx - v.goalX * 0.25) / (v.goalX * 0.4), 0, 1);
  let want = lerp(K.base, K.near, deep * deep * (3 - 2 * deep));
  if (v.to) want += clamp((Math.hypot(v.to.x - P.x, v.to.y - P.y) - 10) * 0.35, 0, 5);
  const c = Math.cos(C.a), s = Math.sin(C.a);
  const stand = (d) => {
    const x = C.fx - c * d, y = C.fy * 0.86 - s * d;
    C.x = clamp(x, -R.back, R.back); C.y = clamp(y, -R.side, R.side);
    // (as far back as it may: it goes up instead)
    C.z = Math.min(R.top, d * K.high + 0.35 * Math.max(0, C.x - x));
    // (before the goal it looks at the slot, not at the stands behind)
    C.lx = C.fx + c * (K.ahead - 4.2 * deep); C.ly = C.fy * 0.94 + s * K.ahead; C.lz = 0.6;
  };
  const inside = (q) => { inPicture(C, q.x, q.y, 0, v.aspect, _see); return _see.depth > 0.5 && Math.abs(_see.sx) < K.edge && _see.sy > -K.foot && _see.sy < 0.86; };
  // back until the man and the puck are both well inside
  for (stand(want); want < K.far && !(inside(M) && inside(P)); stand(want)) want += 0.5;
  C.d += (want - C.d) * e(want > C.d ? 6 : 1.1);
  stand(C.d);
  return C;
}

// --- The replay ----------------------------------------------------------------------------------------------------------------
const MAN = ['x', 'y', 'h', 'vx', 'vy', 'side', 'lean', 'gait', 'push', 'stop', 'stopSide', 'fall', 'wind', 'windPower', 'swing', 'swingK', 'poke', 'pokeWind', 'stamina'];
const KEEPER = ['x', 'y', 'tx', 'ty', 'down', 'reach', 'reachY', 'reachZ', 'poke', 'pokeA', 'saveT', 'sag'], DISC = ['x', 'y', 'z', 'vx', 'vy', 'holder', 'to'];
const JUMPS = new Set(['wind', 'swing', 'poke', 'saveT', 'holder', 'to', 'stopSide']); // (not from one to the next: they start afresh)
/** The last seconds of a match, written down as they pass (a ring of numbers, no garbage), to be shown once more: `view` is a
 *  match to look at, with everything js/missions-hockey.js draws */
export class Tape {
  constructor(g, seconds = 4.5, rate = 30) {
    this.size = g.players.length * MAN.length + g.goalies.length * KEEPER.length + DISC.length + 2; // (+ the time, who is steered)
    this.max = Math.ceil(seconds * rate); this.step = 1 / rate;
    this.data = new Float32Array(this.max * this.size); this.times = new Float64Array(this.max);
    this.n = 0; this.head = 0; this.t = 0; this.due = 0;
    this.view = { ...g, phase: 'replay', players: g.players.map((p) => ({ ...p })), goalies: g.goalies.map((k) => ({ ...k })), puck: { ...g.puck }, charge: -1, events: [] };
  }
  clear() { this.n = 0; this.due = 0; }
  record(g, dt) {
    this.t += dt; this.due -= dt;
    if (this.due > 0) return;
    this.due = Math.max(this.due + this.step, 0); // (what was late is made up, but never by more than a picture)
    this.times[this.head] = this.t;
    let o = this.head * this.size;
    const D = this.data;
    D[o++] = this.t % 1000; D[o++] = g.me;
    for (const p of g.players) { for (const k of MAN) D[o++] = p[k]; if (p.i === g.me && g.charge >= 0) D[o - MAN.length + MAN.indexOf('wind')] = g.charge * 0.4; }
    for (const p of g.goalies) for (const k of KEEPER) D[o++] = p[k];
    for (const k of DISC) D[o++] = g.puck[k];
    this.head = (this.head + 1) % this.max; this.n = Math.min(this.max, this.n + 1);
  }
  /** s on the tape */
  get length() { return this.n > 1 ? this.time(this.n - 1) - this.time(0) : 0; }
  /** When picture `j` was taken (the pictures lie as far apart as the frames allowed) */
  time(j) { return this.times[(this.head - this.n + j + 2 * this.max) % this.max]; }
  /** The view as it was `s` seconds after the tape's beginning */
  show(s) {
    const V = this.view, D = this.data, t = this.n ? this.time(0) + s : 0;
    let i = 0, hi = this.n - 1; // (the last picture at or before then)
    while (i < hi) { const m = (i + hi + 1) >> 1; if (this.time(m) <= t) i = m; else hi = m - 1; }
    const next = i < this.n - 1 ? this.time(i + 1) - this.time(i) : 0, k = next > 0 ? clamp((t - this.time(i)) / next, 0, 1) : 0;
    const at = (j) => ((this.head - this.n + Math.min(j, this.n - 1) + 2 * this.max) % this.max) * this.size;
    let a = at(i) + 1, b = at(i + 1) + 1;
    V.me = D[a++]; b++;
    const read = (o, keys) => { for (const key of keys) { const u = D[a++], w = D[b++]; o[key] = key === 'h' ? u + wrap(w - u) * k : JUMPS.has(key) ? (k < 0.5 ? u : w) : u + (w - u) * k; } };
    for (const p of V.players) { read(p, MAN); p.off = false; }
    for (const p of V.goalies) read(p, KEEPER);
    read(V.puck, DISC);
    return V;
  }
}

// --- What the missions say about it -----------------------------------------------------------------------------------------------
const fmtClock = (s) => { const v = Math.max(0, Math.ceil(s)); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; };
const ORDINAL = ['1st', '2nd', '3rd'];
const marks = (list) => list.map((r) => (r === 'goal' ? '●' : '○')).join('') || '–';
/** The score with the time beside it. `names`: [the player's side, the others] in English, `de` in German */
export function matchLine(g, names, de = names) {
  const [a, b] = names, [da, db] = de, q = { a: g.us, b: g.them, na: a, nb: b, da, db };
  if (g.so) return msg('{na} {a} : {b} {nb} · penalties {x} / {y}', (p) => `${p.da} ${p.a} : ${p.b} ${p.db} · Penaltys ${p.x} / ${p.y}`, { ...q, x: marks(g.so.us), y: marks(g.so.them) });
  if (g.sudden) return msg('{na} {a} : {b} {nb} · next goal wins', (p) => `${p.da} ${p.a} : ${p.b} ${p.db} · das nächste Tor entscheidet`, q);
  if (g.rules.periods === 1) return msg('{na} {a} : {b} {nb} · {clock}', (p) => `${p.da} ${p.a} : ${p.b} ${p.db} · ${p.clock}`, { ...q, clock: fmtClock(secondsLeft(g)) });
  return msg('{na} {a} : {b} {nb} · {nth} period · {clock}', (p) => `${p.da} ${p.a} : ${p.b} ${p.db} · ${p.n}. Drittel · ${p.clock}`, { ...q, n: g.period, nth: ORDINAL[g.period - 1], clock: fmtClock(secondsLeft(g)) });
}
/** The mission panel's hint: the two moments that need saying (what the buttons do now they say themselves) */
export const matchHint = (g) => (g.phase === 'faceoff' ? 'Face-off: press as the puck drops' : g.phase === 'so' ? (g.so.side ? 'Their penalty: your goalie has it' : 'Your penalty: make him move, then shoot') : null);
/** The end panel's lines */
export function matchSummary(g) {
  const s = g.stats, won = g.us > g.them, result = won ? 'Won' : g.us === g.them ? 'Drawn' : 'Lost', so = !!g.so;
  return [
    msg('{result} {a} : {b}{so} · your goals: {m} · assists: {n}', (p) => `${{ Won: 'Gewonnen', Drawn: 'Unentschieden', Lost: 'Verloren' }[p.result]} ${p.a} : ${p.b}${p.so ? ' nach Penaltyschiessen' : ''} · deine Tore: ${p.m} · Assists: ${p.n}`, { result, a: g.us, b: g.them, so: so ? ' after penalties' : '', m: s.myGoals, n: s.myAssists }),
    msg('Shots {x} : {y} · pucks won: {p} · body checks: {c}', 'Schüsse {x} : {y} · Pucks erobert: {p} · Bodychecks: {c}', { x: s.shots[0], y: s.shots[1], p: s.steals, c: s.checks })
  ];
}
