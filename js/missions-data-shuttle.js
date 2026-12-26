import { msg } from './messages.js';
import { NOSE, RINGS, lagoAt } from './missions-data-heliport.js';

// js/missions-data-shuttle.js
// wef-shuttle: flying the summit's guests about in one's own helicopter (js/homebase.js: three homes come with one; whoever has none is
// lent one). From the Lago heliport by the lake to the Schatzalp, on to the Villa Lydia and back, two guests each time. No three.js and no
// DOM in here (tests/missions-shuttle.test.mjs flies it with a bot); js/missions-shuttle.js is the runtime, the tower speaks by js/radio.js.
//   The guests get in while it stands on its pad; the tower clears the first take-off. In the air their comfort counts: no jerks, no
//   hard turns, no falling. Over the Kongresszentrum the airspace is closed: the straight way back leads through it. Before the
//   heliport the tower has one wait over the lake until a pad is free. Last the landing: softly, on the pad's middle.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
const share = (t, good, poor) => clamp((poor - t) / (poor - good), 0, 1);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const fmt = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`);

const RING = RINGS[4];
export const SHUTTLE_PADS = {
  lago: { ...lagoAt(RING.t, RING.s), heading: NOSE, r: 5.5 },
  // (beside the owner's own pads, js/homebase.js: their helicopter may stand there)
  schatzalp: { x: -1152, z: -514, heading: 2.2, r: 6.2 }, lydia: { x: -1381, z: 1423, heading: 0.6, r: 6.2 }
};
/** The closed airspace over the Kongresszentrum, all the way up */
export const ZONE = { x: 185, z: -650, r: 480, out: 12, again: 5 }; // (out: s in it altogether, and the air force comes; a warning every so many s)
/** Where one waits, over the lake */
export const HOLD = { ...lagoAt(120, -230), r: 85, s: 6, from: 1000, slow: 9, low: 20 };
export const LEGS = [
  { id: 'schatzalp', from: 'lago', to: 'schatzalp' }, { id: 'lydia', from: 'schatzalp', to: 'lydia' }, { id: 'lago', from: 'lydia', to: 'lago', hold: true }
];
export const SHUTTLE = {
  boardS: 5.5, clearS: 3.5, offS: 4, downS: 0.7, reach: 9, lift: 2.5,
  pace: 58, slack: 21, // m/s over the straight way and s on top: a leg's par time
  points: { comfort: 300, soft: 100, spot: 100, time: 200, rules: 300, breach: 150 }, limit: 14 * 60000
};
export const parOf = (leg) => (dist(SHUTTLE_PADS[leg.from], SHUTTLE_PADS[leg.to]) + (leg.hold ? 700 : 0)) / SHUTTLE.pace + SHUTTLE.slack + (leg.hold ? 16 : 0);

export function createShuttle() {
  return { leg: 0, stage: 'board', t: 0, boardT: 0, offT: 0, left: false, asked: false, unrest: 0, flyT: 0, cleared: false, comfort: 100, worst: -9, breaches: 0, zoneT: 0, zoneIn: false, zoneSaid: 0, holdT: 0, held: false, padT: 0, vs: 0, acc: 0, yaw: 0, prev: null, legs: [], done: false, escorted: false, events: [] };
}
const say = (g, kind, o = {}) => g.events.push({ kind, ...o });
const breach = (g, kind) => { g.breaches++; say(g, kind); };
/** Standing on the pad `p`: near its middle, on the ground, still */
const standing = (ctx, p, reach = SHUTTLE.reach) => dist(ctx, p) < reach && ctx.agl < 1 && Math.abs(ctx.speed) < 0.8 && Math.abs(ctx.verticalSpeed) < 0.8;

/** One frame. ctx as js/missions.js gives it: { x, z, agl, speed, verticalSpeed, heading, mode, dt } */
export function stepShuttle(g, ctx) {
  const dt = Math.min(ctx.dt || 0, 0.1), S = SHUTTLE;
  if (g.done || g.escorted || !(dt > 0) || ctx.mode !== 'helicopter') return g;
  const leg = LEGS[g.leg], to = SHUTTLE_PADS[leg.to], from = SHUTTLE_PADS[leg.from];
  g.t += dt;
  // the closed airspace, whatever one is about
  const inside = dist(ctx, ZONE) < ZONE.r && ctx.agl > 1;
  if (inside) {
    if (!g.zoneIn) { breach(g, 'zone'); g.zoneSaid = g.zoneT; }
    g.zoneT += dt;
    if (g.zoneT - g.zoneSaid > ZONE.again) { g.zoneSaid = g.zoneT; say(g, 'zone-last'); }
    if (g.zoneT > ZONE.out) { g.escorted = true; say(g, 'escorted'); }
  }
  g.zoneIn = inside;
  if (g.stage === 'board') {
    if (ctx.agl > S.lift && g.t > 0.5) {
      // (off without them, or without the tower's word)
      if (g.boardT < S.boardS) { if (!g.left) { g.left = true; breach(g, 'without'); } return g; }
      if (!g.cleared) { g.cleared = true; breach(g, 'early'); }
      g.stage = 'fly'; g.flyT = 0; g.comfort = 100; g.prev = null; g.vs = 0; say(g, 'off', { leg });
      return g;
    }
    if (!standing(ctx, from, S.reach + 3)) return g;
    g.left = false;
    const was = g.boardT;
    g.boardT = was + dt;
    if (was < S.boardS && g.boardT >= S.boardS) say(g, 'aboard', { leg });
    if (!g.cleared && g.boardT >= S.boardS + (g.leg ? 0.4 : S.clearS)) { g.cleared = true; say(g, 'cleared', { leg }); }
    return g;
  }
  if (g.stage === 'fly') {
    g.flyT += dt;
    // comfort: how hard one is pushed about, smoothed (as js/missions-data-rega.js has its patient)
    const p = g.prev, acc = p ? (ctx.speed - p.speed) / dt : 0, yaw = p ? wrap(ctx.heading - p.heading) / dt : 0, e = Math.min(1, dt * 6);
    g.prev = { speed: ctx.speed, heading: ctx.heading };
    g.acc += (acc - g.acc) * e; g.yaw += (yaw - g.yaw) * e;
    g.unrest = Math.max(Math.abs(g.acc) / 25, Math.abs(g.yaw) * (0.35 + 0.65 * clamp(Math.abs(ctx.speed) / 69, 0, 1)), ctx.verticalSpeed < 0 ? -ctx.verticalSpeed / 13 : ctx.verticalSpeed / 18);
    if (g.unrest > 0.95) { g.comfort = Math.max(0, g.comfort - 9 * (g.unrest - 0.7) * dt); if (g.t - g.worst > 6) { g.worst = g.t; say(g, 'rough'); } }
    if (ctx.agl > 0.35 && ctx.agl < 3) g.vs = Math.max(0, -ctx.verticalSpeed);
    const d = dist(ctx, to);
    if (leg.hold && !g.held) {
      if (!g.asked && dist(ctx, HOLD) < HOLD.from) { g.asked = true; say(g, 'hold'); }
      const on = dist(ctx, HOLD) < HOLD.r && Math.abs(ctx.speed) < HOLD.slow && ctx.agl > HOLD.low;
      g.holdT = on ? g.holdT + dt : Math.max(0, g.holdT - dt * 0.5);
      if (g.holdT >= HOLD.s) { g.held = true; say(g, 'land'); }
    }
    const down = standing(ctx, to);
    g.padT = down ? g.padT + dt : 0;
    if (g.padT >= S.downS) {
      if (leg.hold && !g.held) { g.held = true; breach(g, 'uncleared'); }
      const P = S.points, par = parOf(leg), r = { id: leg.id, comfort: g.comfort, soft: share(g.vs, 0.9, 4.5), spot: share(d, 1, 6), time: share(g.flyT, par, par * 1.9), t: g.flyT };
      r.points = Math.round(P.comfort * r.comfort / 100 + P.soft * r.soft + P.spot * r.spot + P.time * r.time);
      g.legs.push(r); g.stage = 'off'; g.offT = 0;
      say(g, 'down', { leg, r });
    }
    return g;
  }
  // the guests get off
  g.offT += dt;
  if (g.offT < S.offS || !standing(ctx, to, S.reach + 3)) return g;
  if (g.leg === LEGS.length - 1) { g.done = true; say(g, 'end'); return g; }
  g.leg++; g.stage = 'board'; g.boardT = 0; g.cleared = false; g.padT = 0;
  say(g, 'next', { leg: LEGS[g.leg] });
  return g;
}
export const shuttlePoints = (g) => g.legs.reduce((a, r) => a + r.points, 0) + (g.legs.length === LEGS.length ? Math.max(0, SHUTTLE.points.rules - SHUTTLE.points.breach * g.breaches) : 0);

// --- Words and the mission ------------------------------------------------------------------------------------------------------------
const WHERE = { schatzalp: msg('Schatzalp', 'Schatzalp'), lydia: msg('Villa Lydia', 'Villa Lydia'), lago: msg('Lago heliport', 'Heliport Lago') };
function hintOf(g, ctx) {
  const leg = LEGS[g.leg];
  if (g.zoneIn) return 'Closed airspace: out of the red ring!';
  if (g.stage === 'board') return g.boardT >= SHUTTLE.boardS ? (g.cleared ? 'Cleared: up, gently' : 'Wait for the tower') : g.left ? 'Back down: the guests are still outside' : 'The guests are getting in';
  if (g.stage === 'off') return 'The guests are getting out';
  if (leg.hold && g.asked && !g.held) return dist(ctx, HOLD) < HOLD.r ? 'Hover here until the tower calls you in' : 'Wait over the lake, in the ring';
  if (leg.hold && !g.asked) return 'Round the red ring over the Kongresszentrum, not through it';
  return dist(ctx, SHUTTLE_PADS[leg.to]) < 250 ? 'Down softly, on the middle of the pad' : g.unrest > 0.8 ? 'More gently: the champagne is spilling' : null;
}
const step = (i, title) => ({
  id: LEGS[i].id, title,
  check(ctx, state) {
    const g = state.game, leg = LEGS[Math.min(g.leg, i)], to = SHUTTLE_PADS[leg.to], hold = leg.hold && g.stage === 'fly' && !g.held, d = dist(ctx, hold ? HOLD : to);
    return {
      done: g.leg > i || g.done, progress: g.stage === 'fly' ? g.comfort / 100 : clamp(g.boardT / SHUTTLE.boardS, 0, 1),
      fail: g.escorted ? 'Two fighters bring you down: that was the closed airspace.' : ctx.t > SHUTTLE.limit ? 'Too late: the guests have taken the limousine.' : null,
      target: g.stage !== 'fly' ? null : hold ? { x: HOLD.x, z: HOLD.z, r: 30 } : { ...to, style: 'pad' },
      hint: hintOf(g, ctx),
      text: g.stage === 'fly' ? msg('{d} to: {w} · comfort {c} %', '{d} bis: {w} · Komfort {c} %', { d: fmt(d), w: hold ? msg('the lake', 'über dem See') : WHERE[leg.to], c: Math.round(g.comfort) })
        : msg('Flight {n} of {b}: {w}', 'Flug {n} von {b}: {w}', { n: Math.min(g.leg, i) + 1, b: LEGS.length, w: WHERE[leg.to] })
    };
  }
});
export const SHUTTLE_MISSION = {
  id: 'wef-shuttle', rules: 1, board: 'wef-shuttle-1',
  title: 'VIP shuttle at the WEF',
  intro: 'The summit is on and the limousines are stuck in traffic. Three flights with two guests each: from the Lago heliport to the Schatzalp, on to the Villa Lydia and back. If you own a helicopter you fly your own, otherwise you are lent one. Wait for the tower’s clearance, fly gently and keep out of the closed airspace over the Kongresszentrum: the straight way back leads right through it.',
  mode: 'helicopter', season: 'winter', event: 'wef', time: 'midday', features: ['shuttle'],
  scoreMode: true, scoreUnit: 'pts', score: (state) => shuttlePoints(state.game),
  medals: { gold: 2000, silver: 1600, bronze: 1100 },
  colour: '#c9a24a', icon: 'helicopter',
  finish: 'Three landings, six guests, and not a drop spilled. One of them wants to know whether the helicopter is for sale.',
  get start() { const p = SHUTTLE_PADS.lago; return { x: p.x, z: p.z, heading: p.heading, onGround: true }; }, props: [],
  createState() { return { game: createShuttle() }; },
  update(ctx, state) { stepShuttle(state.game, ctx); }, // (before the clock runs too: the guests get in)
  summary(state) {
    const g = state.game, n = g.legs.length || 1, mean = (k) => g.legs.reduce((a, r) => a + r[k], 0) / n;
    return [
      msg('Comfort of the guests: {c} %', 'Komfort der Gäste: {c} %', { c: Math.round(mean('comfort')) }),
      msg('Landings: {s} % soft, {p} % on the middle', 'Landungen: {s} % sanft, {p} % auf der Mitte', { s: Math.round(mean('soft') * 100), p: Math.round(mean('spot') * 100) }),
      g.breaches ? msg('{n} {w} against the tower’s rules', (p) => `${p.n} ${p.n === 1 ? 'Verstoss' : 'Verstösse'} gegen die Regeln des Towers`, { n: g.breaches, w: g.breaches === 1 ? 'offence' : 'offences' }) : 'Every rule of the tower kept'
    ];
  },
  objectives: [step(0, 'Two guests to the Schatzalp'), step(1, 'On to the Villa Lydia'), step(2, 'Back to the heliport')]
};
export const SHUTTLE_MISSIONS = [SHUTTLE_MISSION];
