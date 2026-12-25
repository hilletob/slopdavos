import { LAP_LENGTH, TRACK, TRACK_LANES, trackPoint } from './missions-data-ice.js';
import { msg } from './messages.js';

// js/missions-data-skating.js
// Speed skating on the Natureisbahn (js/missions-data.js spreads SKATING_MISSIONS into MISSIONS; js/missions-skating.js has its
// runtime): 1000 m in a pair, as it is raced on a 400 m track. No three.js and no DOM in here (tests/missions-skating.test.mjs
// skates it with bots).
//
// The rules are the sport's (ISU, «The rules of the backstretch», isu-skating.com): two skaters, each in a lane of their own; on
// the straight opposite the finish they change lanes, so that both skate as far; whoever comes from the outer lane has the right
// of way. The one from the inner lane wears the white armband, the other the red. The 1000 m start on the back straight and end
// at the finishing line after two laps and a half: 200, 600 and 1000 m are its splits, and there are two changes.
//
// What the player does:
//   the start     «Go to the start» – «Ready» – the gun after a second or two. A push before it is a false start; the second one
//                 is the end
//   the strokes   one after another, right and left: Space just as the needle comes to the mark. Long strokes on the straight,
//                 short crossovers in the bend: the rhythm changes twice a lap
//   the legs      every stroke costs; Shift (all out) pushes harder and costs far more. Empty legs push at half their strength
//   the line      the bend carries outwards: lean in with A, but the cones of the lane stand close
//   the pair      two metres behind the other skater there is hardly any wind; at the change the player gives way at the first
//                 one (from the inner lane) and has the right of way at the second

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const HALF_STRAIGHT = 2 * TRACK.half; // m of a straight
export const CORNER = Math.PI * TRACK_LANES.line; // m of a bend on the measured line
export const OUTER = TRACK_LANES.divider + 0.5 - TRACK_LANES.line; // m: the outer lane's line outside the measured one
const HOME = LAP_LENGTH; // (the finishing line: s = 0 of every lap, js/missions-data-ice.js trackParam)
const BACK = HALF_STRAIGHT + CORNER; // where the back straight begins

export const SK = {
  distance: 1000,
  splits: [200, 600, 1000],
  // the stroke: its period (s) on the straight, in the bend, off the line; the push
  period: { start: 0.46, bend: 0.62, straight: 0.92, full: 9 }, // (from `full` m/s on at its full length)
  push: 3.6, most: 1.12, vRef: 16, // m/s a stroke gives: push · (1 − v / vRef), at most `most`
  perfect: 0.075, good: 0.17, early: 0.62, late: 1.36, // of the period, off the mark; before `early` it is a stumble, at `late` it comes by itself
  gain: { perfect: 1, good: 0.8, poor: 0.5, late: 0.4 },
  allOut: 1.3, // the push with W, its cost squared
  drag0: 0.05, drag2: 0.0052, brake: 3.2,
  legs: { stroke: 0.0094, rest: 0.0035, glide: 0.022, tired: 0.35, least: 0.4 }, // a stroke's cost, what comes back a second, below `tired` the push fades to `least`
  drift: 0.72, spring: 0.36, steer: 1.25, // m/s out of the bend at 12 m/s, 1/s back to the lane's line, m/s aside
  cone: { inner: -0.86, outer: 1.75, cost: 0.75, again: 1.1 }, // m from the lane's line in the bend; m/s a cone costs
  draft: { near: 1, far: 9, side: 1.3, save: 0.36 }, // m behind the other, how much of the wind is gone
  crash: { along: 2.6, side: 0.95, ms: 3000, slow: 0.72 }, // the one with the right of way hindered
  wrongLaneMs: 5000,
  start: { call: 1.3, ready: [1.1, 2.4] } // s
};

/** Whether the lap's metre `s` lies in a bend */
export const inBend = (s) => { const m = ((s % HOME) + HOME) % HOME; return (m >= HALF_STRAIGHT && m < BACK) || m >= BACK + HALF_STRAIGHT; };
/** The back straight after `s0`'s first bends: the changes lie in [600, 681.6] and [1000, 1081.6] of the measured line */
export const CHANGES = [1, 2].map((n) => ({ from: n * HOME + BACK, to: n * HOME + BACK + HALF_STRAIGHT }));
export const FINISH = 3 * HOME;
/** Where each starts, so that both skate 1000 m: the inner one has two outer bends, the other three */
export const startOf = (inner) => FINISH - (SK.distance - (inner ? 2 : 3) * Math.PI * OUTER);
/** The lane's line (m outside the measured one) a skater belongs in at `s`; `inner`: started inside */
export function laneAt(s, inner) {
  const n = CHANGES.filter((c) => s >= (c.from + c.to) / 2).length, isIn = (n % 2 === 0) === inner;
  return isIn ? 0 : OUTER;
}

const skater = (inner) => ({ s: startOf(inner), off: laneAt(startOf(inner), inner), v: 0, t: 0, side: 1, strokes: 0, lean: 0, aside: 0, legs: 1, dist: 0, lane: laneAt(startOf(inner), inner), done: null, last: null, lastAge: 9 });

export function createDuel(seed = 1, rival = SK_RIVAL) {
  let a = (seed * 2654435761) >>> 0;
  const rand = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  return {
    rand, phase: 'wait', phaseT: 0, gunAt: SK.start.call + SK.start.ready[0] + rand() * (SK.start.ready[1] - SK.start.ready[0]), falseStarts: 0, reaction: null,
    t: 0, me: skater(true), rival: Object.assign(skater(false), { plan: rival, tick: 0 }), splits: [], rivalSplits: [], perfects: 0, series: 0, best: 0, stumbles: 0, cones: 0, coneT: 0,
    penaltyMs: 0, wrong: [false, false], hindered: false, draft: false, topSpeed: 0, events: [], failed: null, over: false
  };
}
/** The other skater: the speed he holds at every point of the race (m/s at metres), his reaction at the gun */
export const SK_RIVAL = { react: 0.2, pace: [[0, 0], [6, 4.6], [15, 7.8], [35, 10.6], [65, 12.4], [115, 13.4], [240, 13.4], [420, 12.8], [620, 12.3], [850, 11.7], [1000, 11.2]] };
function paceAt(pace, d) {
  for (let i = 1; i < pace.length; i++) if (d <= pace[i][0]) { const [a, va] = pace[i - 1], [b, vb] = pace[i]; return va + ((vb - va) * (d - a)) / (b - a); }
  return pace[pace.length - 1][1];
}

/** The period of the stroke now (s) */
export function strokePeriod(k) {
  const long = inBend(k.s + 3) ? SK.period.bend : SK.period.straight;
  return SK.period.start + (long - SK.period.start) * clamp(k.v / SK.period.full, 0, 1);
}
/** The needle: 0 after a stroke, 1 at the mark */
export const needle = (k) => k.t / strokePeriod(k);

const say = (g, e) => g.events.push(e);

function stroke(g, k, kind, allOut) {
  const L = SK.legs, tired = k.legs < L.tired ? L.least + (1 - L.least) * (k.legs / L.tired) : 1, eff = allOut ? SK.allOut : 1;
  k.v += Math.min(SK.most, SK.push * Math.max(0.03, 1 - k.v / SK.vRef)) * SK.gain[kind] * tired * eff;
  k.legs = Math.max(0, k.legs - L.stroke * eff * eff * (kind === 'perfect' ? 0.88 : 1.05) * (inBend(k.s) ? 0.8 : 1.1));
  k.t = 0; k.side = -k.side; k.strokes++; k.last = kind; k.lastAge = 0;
  if (kind === 'perfect') { g.perfects++; g.series++; g.best = Math.max(g.best, g.series); } else if (kind !== 'good') g.series = 0;
  say(g, { kind: 'stroke', hit: kind });
}

/** Moves a skater along: `aside` m/s across the lanes; in the bend the outer lane is the longer way */
function glide(k, dt, aside) {
  const R = TRACK_LANES.line, along = Math.sqrt(Math.max(0, k.v * k.v - aside * aside));
  k.s += (inBend(k.s) ? along / (1 + k.off / R) : along) * dt;
  k.dist += k.v * dt; k.off += aside * dt; k.aside = aside;
  const lean = inBend(k.s) ? Math.atan2(k.v * k.v, 9.81 * (R + k.off)) : -aside * 0.08;
  k.lean += (lean - k.lean) * Math.min(1, dt * 5);
}

/**
 * One frame. `input`: { push (the key went down), allOut, brake (0..1), steer (-1..1, + to the left: towards the infield) }
 */
export function stepDuel(g, input, dt) {
  if (g.over || dt <= 0) return g;
  const k = g.me, r = g.rival;
  k.lastAge += dt;
  // --- the start
  if (g.phase !== 'race') {
    if (g.phase === 'wait') { if (input.push || input.allOut || input.any) { g.phase = 'call'; g.phaseT = 0; say(g, { kind: 'call' }); } return g; }
    const was = g.phaseT;
    g.phaseT += dt;
    if (was < SK.start.call && g.phaseT >= SK.start.call) { g.phase = 'ready'; say(g, { kind: 'ready' }); }
    if (g.phase === 'ready' && input.push) {
      g.falseStarts++;
      if (g.falseStarts > 1) { g.failed = 'Two false starts: disqualified.'; g.over = true; say(g, { kind: 'disqualified' }); return g; }
      g.phase = 'call'; g.phaseT = -1.4; g.gunAt = SK.start.call + SK.start.ready[0] + g.rand() * (SK.start.ready[1] - SK.start.ready[0]);
      say(g, { kind: 'false' });
      return g;
    }
    if (g.phaseT >= g.gunAt) { g.phase = 'race'; g.t = 0; k.t = strokePeriod(k); say(g, { kind: 'gun' }); }
    return g;
  }
  g.t += dt;
  // --- the strokes
  k.t += dt;
  const T = strokePeriod(k), n = k.t / T;
  if (input.push && k.done === null) {
    if (g.reaction === null) { g.reaction = g.t; k.t = 0; stroke(g, k, 'good', !!input.allOut); say(g, { kind: 'reaction', s: g.t }); }
    else if (n < SK.early) { g.stumbles++; g.series = 0; k.v *= 0.965; k.t = 0; k.last = 'early'; k.lastAge = 0; say(g, { kind: 'stumble' }); }
    else { const off = Math.abs(n - 1); stroke(g, k, off <= SK.perfect ? 'perfect' : off <= SK.good ? 'good' : 'poor', !!input.allOut); }
  } else if (g.reaction !== null && n >= SK.late && k.done === null && !input.brake) stroke(g, k, 'late', false);
  const L = SK.legs;
  k.legs = Math.min(1, k.legs + (k.t > T * 1.1 ? L.glide : L.rest) * dt);
  // --- the wind: less of it behind the other
  const D = SK.draft, gap = r.s - k.s;
  g.draft = gap > D.near && gap < D.far && Math.abs(r.off - k.off) < D.side && k.done === null;
  k.v = Math.max(0, k.v - (SK.drag0 + SK.drag2 * k.v * k.v * (g.draft ? 1 - D.save : 1) + (input.brake || 0) * SK.brake) * dt);
  g.topSpeed = Math.max(g.topSpeed, k.v);
  // --- the line
  const bend = inBend(k.s), C = SK.cone;
  const other = k.lane === 0 ? OUTER : 0, ch = CHANGES.findIndex((c) => k.s >= c.from && k.s < c.to);
  if (ch >= 0 && Math.abs(k.off - other) < OUTER / 2) k.lane = other; // (over the middle: the new lane draws him)
  let aside = -(input.steer || 0) * SK.steer * Math.min(1, k.v / 4);
  aside += (k.lane - k.off) * SK.spring * (bend ? 1 : ch >= 0 && input.steer ? 0 : 0.8);
  if (bend) aside += SK.drift * (k.v / 12) ** 2;
  g.coneT = Math.max(0, g.coneT - dt);
  if (bend) {
    const e = k.off - k.lane, wide = k.lane === 0 ? C.outer : TRACK_LANES.outer - TRACK_LANES.line - OUTER + 0.4;
    if ((e < C.inner && aside < 0) || (e > wide && aside > 0)) {
      aside = 0;
      if (g.coneT <= 0) { g.coneT = C.again; g.cones++; g.series = 0; k.v = Math.max(0, k.v - C.cost); say(g, { kind: 'cone', inner: e < 0 }); }
    }
  } else k.off = clamp(k.off, -1, OUTER + 2.2);
  const before = k.s;
  glide(k, dt, aside);
  // --- the changes: into the next bend in the right lane
  CHANGES.forEach((c, i) => {
    if (before < c.from && k.s >= c.from) say(g, { kind: 'change', n: i, priority: i === 1 });
    if (before < c.to && k.s >= c.to && k.lane !== laneAt(k.s, true)) { g.wrong[i] = true; g.penaltyMs += SK.wrongLaneMs; say(g, { kind: 'wrongLane', ms: SK.wrongLaneMs }); }
  });
  // --- the other skater
  rivalStep(g, r, k, dt);
  const X = SK.crash;
  if (ch >= 0 && !g.hindered && Math.abs(r.s - k.s) < X.along && Math.abs(r.off - k.off) < X.side) {
    if (ch === 0) { g.hindered = true; g.penaltyMs += X.ms; k.v *= X.slow; g.series = 0; say(g, { kind: 'hindered', ms: X.ms }); }
  }
  // --- the splits (the finishing line: the time between two frames)
  for (const [who, list, a] of [[k, g.splits, before], [r, g.rivalSplits, r.before]]) {
    for (let m = 1; m <= 3; m++) if (a < m * HOME && who.s >= m * HOME) {
      const t = g.t - (dt * (who.s - m * HOME)) / Math.max(1e-6, who.s - a);
      list.push(t);
      if (m === 3) who.done = t;
      if (who === k) say(g, { kind: 'split', n: m, t });
    }
  }
  if (k.done !== null) { g.over = true; say(g, { kind: 'finish', t: k.done, won: r.done === null || r.done > k.done + g.penaltyMs / 1000 }); }
  if (g.t > 240) { g.failed = 'The ice is being swept: the race is over.'; g.over = true; }
  return g;
}
function rivalStep(g, r, k, dt) {
  r.before = r.s;
  if (g.t < r.plan.react) return;
  const want = paceAt(r.plan.pace, r.dist + 1.2) || 1.2;
  let v = Math.max(1.2, want);
  const c = CHANGES[1];
  // (at the second change the player has the right of way: he lets him by)
  if (r.s > c.from - 25 && r.s < c.to && Math.abs(k.s - r.s) < 3.6 && k.s > r.s - 3) v *= 0.94;
  r.v += clamp(v - r.v, -3 * dt, 6 * dt);
  const lane = laneAt(r.s + 24, false), ch = CHANGES.some((q) => r.s >= q.from && r.s < q.to);
  let aside = 0;
  if (ch || Math.abs(lane - r.off) < 0.6) aside = clamp((lane - r.off) * 1.1, -1.15, 1.15);
  if (r.done === null || r.s < FINISH + 90) glide(r, dt, r.v > 2 ? aside : 0);
  r.t += dt;
  if (r.t >= strokePeriod(r)) { r.t = 0; r.side = -r.side; }
}
/** The skaters after the finish: they glide on, upright */
export function rollOut(g, dt) { for (const k of [g.me, g.rival]) { k.v = Math.max(0, k.v - (0.35 + 0.012 * k.v * k.v) * dt); if (k.v > 0.05) glide(k, dt, clamp((k.lane - k.off) * 0.4, -1, 1)); k.t += dt; } }

/** Where a skater stands in the world: { x, z, heading } */
export function skaterPose(k) {
  const p = trackPoint(k.s, k.off);
  return { x: p.x, z: p.z, heading: p.heading - Math.atan2(k.aside, Math.max(3, k.v)) };
}
/** m the player leads (+) or trails (−), by what each still has to skate */
export const leadOf = (g) => left(g.rival, false) - left(g.me, true);
function left(k, inner) {
  // (what is left on the lanes' own lines)
  let s = k.s, sum = 0;
  for (let i = 0; i < 400 && s < FINISH; i++) { const d = Math.min(8, FINISH - s); sum += inBend(s + d / 2) ? d * (1 + laneAt(s + d / 2, inner) / TRACK_LANES.line) : d; s += d; }
  return sum;
}
/** What lies ahead: { kind: 'change', priority, d } on the way to the back straight and on it, or null */
export function nextChange(g) {
  const i = CHANGES.findIndex((c) => g.me.s < c.to);
  if (i < 0) return null;
  const d = CHANGES[i].from - g.me.s;
  return d < 70 ? { i, priority: i === 1, d: Math.max(0, d), side: laneAt(CHANGES[i].to, true) > 0 ? 1 : -1, done: g.me.lane === laneAt(CHANGES[i].to, true) } : null;
}

// --- The mission ---------------------------------------------------------------------------------------------------------
/** 1:23.45 */
export const raceTime = (s) => `${Math.floor(s / 60)}:${(Math.floor((s % 60) * 100) / 100).toFixed(2).padStart(5, '0')}`;
const gapText = (g) => { const i = Math.min(g.splits.length, g.rivalSplits.length) - 1; if (i < 0) return ''; const d = g.splits[i] - g.rivalSplits[i]; return `${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(2)} s`; };
const START = (() => { const p = trackPoint(startOf(true)); return { x: p.x, z: p.z, heading: p.heading }; })();

export const SPEED_SKATING_MISSION = {
  id: 'speed-skating',
  rules: 2, // (another distance and another race than the old two laps alone)
  board: 'speed-skating-2',
  title: 'Speed skating: 1000 m in a pair',
  get intro() {
    return msg('The Natureisbahn Davos, a natural ice rink with a 400 m track. You skate 1000 m against a rival in the other lane. Wait for the gun: a push before it is a false start. Then one stroke after another: Space just as the needle meets the mark, long strokes on the straight, short ones in the bend. Hold Shift to go all out, but your legs only last for part of the race. In the bend lean in with A, without touching the cones. On the back straight you change lanes: whoever comes from the outer lane has the right of way. At the first change that is your rival, and close behind him you are out of the wind.',
      'Die Natureisbahn Davos mit ihrer 400-m-Bahn: Du läufst 1000 m gegen einen Gegner auf der anderen Bahn. Warte auf den Startschuss, wer vorher abstösst, macht einen Fehlstart. Dann Schritt um Schritt: Space genau dann, wenn der Zeiger auf der Marke ist, lange Schritte auf der Geraden, kurze in der Kurve. Mit Shift gibst du alles, aber deine Beine halten das nur einen Teil des Rennens durch. In der Kurve lehnst du dich mit A hinein, ohne die Kegel zu berühren. Auf der Gegengeraden wechselt ihr die Bahn: Wer von aussen kommt, hat Vortritt. Beim ersten Wechsel ist das dein Gegner, und dicht hinter ihm läufst du im Windschatten.');
  },
  mode: 'person',
  season: 'winter',
  time: 'golden',
  features: ['speedDuel'],
  bonusMs: 83000,
  medals: { gold: 83000, silver: 88000, bronze: 97000 },
  colour: '#36c5f0',
  icon: 'skate',
  finish: 'Over the line, hands on the knees: a thousand metres on natural ice.',
  start: START,
  props: [],
  createState() { return { game: createDuel(1 + Math.floor(Math.random() * 1e6)), get penaltyMs() { return this.game.penaltyMs; } }; },
  update() {},
  summary(state) {
    const g = state.game, out = [];
    if (g.me.done !== null && g.rivalSplits.length) {
      const own = g.me.done + g.penaltyMs / 1000, his = g.rival.done;
      out.push(his === null || his > own ? msg('Won the pair', 'Das Paar gewonnen') : msg('Your rival was {d} s ahead', 'Dein Gegner war {d} s schneller', { d: (own - his).toFixed(2) }));
    }
    out.push(msg('Reaction {r} s · {p} of {n} strokes on the mark, {b} in a row · top speed {v} km/h', 'Reaktion {r} s · {p} von {n} Schritten genau, {b} in Folge · Höchsttempo {v} km/h',
      { r: (g.reaction ?? 0).toFixed(2), p: g.perfects, n: g.me.strokes, b: g.best, v: Math.round(g.topSpeed * 3.6) }));
    if (g.penaltyMs) out.push(msg('Penalties: +{s} s', 'Strafzeit: +{s} s', { s: g.penaltyMs / 1000 }));
    return out;
  },
  objectives: SK.splits.map((m, i) => ({
    id: `m${m}`,
    title: i === 2 ? 'To the finish at 1000 m' : `To the split at ${m} m`,
    titleText: () => (i === 2 ? msg('To the finish at 1000 m', 'Ins Ziel bei 1000 m') : msg('To the split at {m} m', 'Zur Zwischenzeit bei {m} m', { m })),
    check(ctx, state) {
      const g = state.game;
      if (g.failed) return { done: false, fail: g.failed, progress: null, text: '', target: null, hint: null };
      if (g.phase !== 'race') return { done: false, progress: 0, text: g.phase === 'wait' ? 'At the start, inner lane, white armband' : 'Wait for the gun …', target: null, hint: null };
      const d = Math.min(1000, Math.max(0, 1000 - left(g.me, true))), gap = gapText(g), c = nextChange(g);
      const hint = c && !c.done ? changeText(c) : null;
      return { done: g.splits.length > i, progress: clamp(d / 1000, 0, 1), text: gap ? msg('{d} m · {t} to your rival at the split', '{d} m · {t} auf den Gegner bei der Zwischenzeit', { d: Math.round(d), t: gap }) : msg('{d} m', '{d} m', { d: Math.round(d) }), target: null, hint };
    }
  }))
};
/** The word at the change: which way, and who has the right of way */
export const changeText = (c) => (c.priority ? 'Change to the inner lane (A): you have the right of way' : 'Change to the outer lane (D): your rival has the right of way');
export const SK_TEXT = {
  split: (g, n) => { const t = g.splits[n - 1], r = g.rivalSplits[n - 1]; return r === undefined ? msg('{m} m: {t}, ahead', '{m} m: {t}, vorne', { m: SK.splits[n - 1], t: raceTime(t) }) : msg('{m} m: {t} · {d}', '{m} m: {t} · {d}', { m: SK.splits[n - 1], t: raceTime(t), d: `${t < r ? '−' : '+'}${Math.abs(t - r).toFixed(2)}` }); },
  reaction: (s) => msg('Reaction {s} s', 'Reaktion {s} s', { s: s.toFixed(2) }),
  penalty: (why, ms) => (why === 'hindered' ? msg('He had the right of way: +{s} s', 'Er hatte Vortritt: +{s} s', { s: ms / 1000 }) : msg('Wrong lane: +{s} s', 'Falsche Bahn: +{s} s', { s: ms / 1000 }))
};

export const SKATING_MISSIONS = [SPEED_SKATING_MISSION];
