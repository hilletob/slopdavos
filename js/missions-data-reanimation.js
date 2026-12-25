import { msg } from './messages.js';
import { clamp, driveLine, driveObjective, driveOf, driveState, share } from './missions-data-blaulicht.js';

// js/missions-data-reanimation.js
// The heart alarm in the Sertig (js/missions-data.js spreads REANIMATION_MISSIONS into MISSIONS; js/missions-reanimation.js is
// the runtime: the meadow, the people, the beat). No three.js and no DOM in here: tests/missions-reanimation.test.mjs plays it.
//
//   ambulanz-herzalarm   Noon in the Sertig: a hiker has collapsed on the meadow by the road. The ambulance is on its way back
//                        from a call in the valley and 1.2 km off. There the player presses: in the beat, 110 a minute, thirty
//                        times, then two breaths (hold, let go in the green), and on. The blood only flows while somebody
//                        presses, and what has been built up is gone after a few seconds' pause. Meanwhile the partner gets the
//                        defibrillator ready, if the onlookers let her: A and D send them back on the left and on the
//                        right, and one of them can be asked by name of his jacket to hold the others off. When the device
//                        analyses, hands off; when everyone is clear, the shock; and at once on with the pressing.
//
// The numbers a player learns here are the guidelines' (100 to 120 a minute, 30 : 2, no pause longer than needed, nobody
// touches at the shock). The times are the game's: in earnest the device looks every two minutes.

export const START = { x: 1259.9, z: 6690.3, heading: 0.17 }; // (in the right-hand lane)
export const ROUTE_PTS = [
  1261.5, 6690, 1263.2, 6703.6, 1267.9, 6725.3, 1297, 6844.6, 1314.7, 6969.1, 1320.9, 7000.2, 1335.6, 7022.9, 1375.9, 7074.1, 1410.2, 7105.3, 1416.9, 7114, 1432.2, 7154.7, 1444.7, 7202.1,
  1448.1, 7208.5, 1476.6, 7248.6, 1482.2, 7258.7, 1494.8, 7296.8, 1511.7, 7336.1, 1513, 7357.7, 1511.4, 7381.3, 1501.6, 7427.3, 1502.1, 7440.1, 1509.2, 7449.6, 1552.2, 7478.3, 1571.3, 7493.2,
  1583.3, 7505, 1588.4, 7515.5, 1594.1, 7553.6, 1597.7, 7563, 1639.2, 7645.2, 1641.8, 7652.8, 1644.1, 7671.3, 1647.2, 7680.7, 1668.8, 7725.7, 1690.6, 7757.9, 1709.5, 7781
];
export const STOP = { x: 1708.5, z: 7780.5, r: 7 };
export const CLOSED = { x: 1710, z: 7780, near: 26, far: 48, cones: [{ x: 1685.5, z: 7750.5, a: -0.55 }, { x: 1732.5, z: 7809, a: -0.7 }] };
/** The patient on the meadow, the feet along `yaw`; who presses kneels on the right of him, the partner at his head */
export const PATIENT = { x: 1718.2, z: 7776.8, yaw: 1.66 };

// --- The rhythm and the heart -----------------------------------------------------------------------------------------------------
export const CPR = {
  bpm: 110, set: 30, perfect: 0.065, good: 0.135, lead: 1.6, // s off the beat; s until the first beat of a set
  gain: { perfect: 0.165, good: 0.115, off: 0.03 }, leak: 0.075, collapse: 0.42, still: 0.9, // how a press fills the flow, what runs off a second, how fast it falls after `still` s without one
  drain: 1.55, late: { from: 70, rate: 0.28, most: 35 }, // what goes off the reserve a second without any flow; what a slow drive has cost already
  breaths: 2, fill: 1.15, green: [0.52, 0.8], breathMax: 6.5, breathGap: 0.55, // s to fill the chest; the green range
  aed: { ready: 27, look: 2.7, wait: 1.2 }, sets: 2, // s until the pads are on; s the device listens; sets between two shocks
  rosc: [9, 0.63, 0.42, 0], // the flow on average that it takes at the 1st, 2nd, 3rd, 4th shock
  crowd: { grow: [0.048, 0.075], burst: 0.34, every: [9, 15], cool: 0.7, held: 0.45, helperAt: 9 }
};
export const BEAT = 60 / CPR.bpm;
export const POINTS = { drive: 300, driveFast: 78, driveSlow: 200, crash: 30, perfect: 6, good: 4, steps: [12, 30, 55], breath: 70, breathOk: 25, shock: 220, crowd: 30, early: [0, 700, 350, 120], reserve: 5, helper: 60, longer: 0.3 }; // (longer: what a press is worth past the second shock)

export function createHeart() {
  return {
    started: false, done: false, t: 0, phase: 'set', clock: 0, n: 0, hit: 0, beatDone: -1, combo: 0, mult: 1, score: 0, count: { perfect: 0, good: 0, off: 0, miss: 0 },
    flow: 0, sum: 0, sumT: 0, reserve: 100, last: 9, depth: 0, breath: 0, chest: 0, breaths: 0, breathT: 0, gap: 0, air: { good: 0, all: 0 },
    aed: 0, sets: 0, shocks: 0, lookT: 0, clearT: 0, alive: false, crowd: { l: 0.25, r: 0.1, lOver: false, rOver: false, cool: 0, helper: false, asked: false, side: 1, next: 7 }, events: []
  };
}
/** The ambulance is there after `s` s: a slow drive has already cost some of the reserve */
export function arrive(g, s, C = CPR) { g.reserve = 100 - clamp((s - C.late.from) * C.late.rate, 0, C.late.most); g.first = g.reserve; g.started = true; g.phase = 'set'; g.clock = -C.lead; g.beatDone = -1; g.n = 0; }

export const multOf = (combo, P = POINTS) => 1 + P.steps.filter((n) => combo >= n).length;
/** The time to the beat nearest now (s, - early, + late), and which one it is */
export function beatAt(g) { const i = Math.max(0, Math.round(g.clock / BEAT)); return { i, off: g.clock - i * BEAT }; }
/** Everybody out of the way: nobody pushes close on either side */
export const clearOf = (g) => g.crowd.l < 0.55 && g.crowd.r < 0.55;

/**
 * One step. `input`: { press (a press just now), hold (held down), left, right (send them back, just now), act (E, just now) }.
 * What happened is in g.events.
 */
export function stepHeart(g, dt, input, C = CPR, P = POINTS) {
  if (!g.started || g.done) return;
  const ev = (kind, o = {}) => g.events.push({ kind, ...o });
  g.t += dt; g.last += dt; g.clock += dt;
  g.depth = Math.max(0, g.depth - dt * 5.5);
  people(g, dt, input, ev, C, P);
  // the partner with the device: only while there is room to work
  if (g.aed < 1 && g.crowd.l < 1 && g.crowd.r < 1) { g.aed = Math.min(1, g.aed + dt / C.aed.ready); if (g.aed >= 1) ev('aed'); }
  if (g.phase === 'set') press(g, input, ev, C, P);
  else if (g.phase === 'breath') breathe(g, dt, input, ev, C, P);
  else if (g.phase === 'look') {
    if (input.press) { g.lookT = 0; g.combo = 0; g.mult = 1; ev('touched'); }
    if ((g.lookT += dt) >= C.aed.look) { g.phase = 'clear'; g.clearT = 0; ev('advise'); }
  } else if (g.phase === 'clear') shock(g, dt, input, ev, C, P);
  // the flow: it leaks away, and falls fast once nobody presses
  g.flow = Math.max(0, g.flow - (C.leak * g.flow + (g.last > C.still ? C.collapse * Math.max(0.15, g.flow) : 0)) * dt);
  if (g.phase === 'set' || g.phase === 'breath') { g.sum += g.flow * dt; g.sumT += dt; }
  if (!g.alive) { g.reserve = Math.max(0, g.reserve - C.drain * (1 - g.flow) * dt); if (g.reserve <= 0) ev('spent'); }
}
function press(g, input, ev, C, P) {
  const { i, off } = beatAt(g);
  if (input.press && g.clock > -0.4) {
    const a = Math.abs(off), hit = g.beatDone < i && a <= C.good;
    const kind = !hit ? 'off' : a <= C.perfect ? 'perfect' : 'good';
    if (hit) { g.beatDone = i; g.n++; }
    g.count[kind]++; g.last = 0; g.depth = 1;
    g.flow = Math.min(1, g.flow + C.gain[kind] * (1 - g.flow) * (kind === 'off' ? 1 : 1));
    if (kind === 'off') { if (g.beatDone < i || a > C.good) { g.combo = Math.max(0, Math.min(g.combo - 6, P.steps[Math.max(0, g.mult - 2)] - 1)); } } else { g.combo++; g.score += P[kind] * multOf(g.combo, P) * (g.shocks < 2 ? 1 : P.longer); }
    ev('press', { how: kind, off });
  }
  // (a beat gone by without a press)
  const past = Math.floor((g.clock - C.good) / BEAT);
  if (past > g.beatDone && past >= 0) { if (g.beatDone < past) { g.count.miss += past - g.beatDone; g.beatDone = past; g.combo = Math.max(0, Math.floor(g.combo / 2)); ev('miss'); } }
  const m = multOf(g.combo, P);
  if (m > g.mult) ev('mult', { m });
  g.mult = m;
  if (g.beatDone >= C.set - 1) {
    g.sets++; g.n = 0;
    if (g.aed >= 1 && g.sets >= C.sets) { g.phase = 'look'; g.lookT = 0; ev('look'); } else { g.phase = 'breath'; g.breaths = 0; g.breath = 0; g.breathT = 0; g.gap = C.breathGap; g.holding = true; ev('breath'); }
  }
}
/** Two breaths: held, the chest rises; let go in the green */
function breathe(g, dt, input, ev, C, P) {
  g.breathT += dt; g.gap = Math.max(0, g.gap - dt);
  if (!input.hold) g.ready = true;
  if (g.gap <= 0 && g.ready && input.hold) { g.breath = Math.min(1.15, g.breath + dt / C.fill); g.blowing = true; }
  const over = g.breath >= 1.12;
  if (g.blowing && (!input.hold || over)) {
    const good = g.breath >= C.green[0] && g.breath <= C.green[1], v = g.breath;
    g.blowing = false; g.ready = !over; g.breath = 0; g.gap = 0.4; g.breaths++; g.air.all++;
    if (good) { g.air.good++; g.score += P.breath; g.reserve = Math.min(100, g.reserve + 1.2); } else if (v > 0.2) g.score += P.breathOk;
    ev('air', { good, over: v > C.green[1] });
  }
  g.chest = g.blowing ? g.breath : Math.max(0, g.chest - dt * 1.6);
  if (g.breaths >= C.breaths || g.breathT > C.breathMax) { g.phase = 'set'; g.clock = -C.lead * 0.72; g.beatDone = -1; g.n = 0; g.ready = false; ev('press again'); }
}
/** The device is charged: the button once nobody stands too close */
function shock(g, dt, input, ev, C, P) {
  g.clearT += dt;
  if (!input.act) return;
  if (!clearOf(g)) { ev('notClear'); return; }
  const quick = share(g.clearT, C.aed.wait, 7);
  g.shocks++; g.score += P.shock * quick; g.sets = 0;
  const flow = g.sumT > 0 ? g.sum / g.sumT : 0, need = C.rosc[Math.min(C.rosc.length - 1, g.shocks - 1)];
  g.average = flow; g.sum = 0; g.sumT = 0;
  ev('shock', { quick });
  if (flow >= need) { g.alive = true; g.done = true; ev('alive', { shocks: g.shocks }); return; }
  g.phase = 'set'; g.clock = -C.lead; g.beatDone = -1; g.n = 0;
}
/** The onlookers: they come closer on either side until somebody sends them back */
function people(g, dt, input, ev, C, P) {
  const K = g.crowd, Q = C.crowd, slow = K.helper ? Q.held : 1;
  K.cool = Math.max(0, K.cool - dt);
  if ((K.next -= dt) <= 0) { K.side = -K.side; K.next = Q.every[0] + ((g.t * 5.77) % 1) * (Q.every[1] - Q.every[0]); K[K.side > 0 ? 'l' : 'r'] += Q.burst * slow; ev('crowd in', { left: K.side > 0 }); }
  K.l = Math.min(1.05, K.l + Q.grow[1] * slow * dt * (0.7 + 0.3 * Math.sin(g.t * 0.5))); K.r = Math.min(1.05, K.r + Q.grow[0] * slow * dt * (0.8 + 0.4 * Math.sin(g.t * 0.37 + 2)));
  for (const [side, k] of [['left', 'l'], ['right', 'r']]) {
    if (input[side] && K.cool <= 0) { K.cool = Q.cool; const was = K[k]; K[k] = Math.max(0, was - 0.9); K[`${k}Over`] = false; ev('back', { left: side === 'left', close: was > 0.45 }); }
    if (K[k] >= 1 && !K[`${k}Over`]) { K[`${k}Over`] = true; g.score -= P.crowd; ev('crowd', { left: side === 'left' }); }
  }
  // (one of them can help: whoever is asked directly does)
  if (!K.asked && g.t > Q.helperAt) { K.asked = true; ev('ask'); }
  if (K.asked && !K.helper && input.act && g.phase !== 'clear') { K.helper = true; g.score += P.helper; K.l = Math.min(K.l, 0.3); K.r = Math.min(K.r, 0.3); ev('helper'); }
}
export const heartPoints = (g, P = POINTS) => Math.round(g.score + (g.alive ? P.early[Math.min(P.early.length - 1, g.shocks - 1)] + g.reserve * P.reserve : 0));

// --- The mission --------------------------------------------------------------------------------------------------------------------
const LIMIT = 11 * 60000;
const DRIVE = driveOf(ROUTE_PTS, STOP, POINTS);
export const ROUTE = DRIVE.route, ROUTE_LENGTH = DRIVE.length;
export const heartScore = (st) => Math.max(0, DRIVE.score(st) + heartPoints(st.game));
const late = (ctx) => (ctx.t > LIMIT ? 'Too late: the Rega\'s doctor has taken over.' : null);
const spent = (g) => (g.started && g.reserve <= 0 ? 'You have nothing left in your arms. The Rega has landed, and its crew takes over.' : null);
export function heartHint(g) {
  if (g.phase === 'look') return 'Hands off: the device is listening';
  if (g.phase === 'clear') return clearOf(g) ? 'All clear: E, the shock!' : 'Send them all back first: A left, D right';
  if (g.phase === 'breath') return 'Hold Space: a breath, let go in the green';
  if (g.crowd.l > 0.72) return msg('They crowd in on the left: send them back (A)', 'Links drängen sie heran: schick sie zurück (A)');
  if (g.crowd.r > 0.72) return msg('They crowd in on the right: send them back (D)', 'Rechts drängen sie heran: schick sie zurück (D)');
  if (g.crowd.asked && !g.crowd.helper) return 'E: ask the man in the red jacket to hold the others off';
  if (g.t < 9) return 'Space in the beat: press when the dots meet in the heart';
  return null;
}
const REANIMATION_MISSION = {
  id: 'ambulanz-herzalarm',
  title: 'Ambulance: heart alarm in the Sertig',
  intro: 'Noon in the Sertig: a hiker has collapsed on the meadow by the road and does not breathe. You are the nearest, on the way back from a call in the valley: blue light and siren on (K), every second counts. There you press on his chest: Space in the beat, thirty times, then two breaths (hold Space, let go in the green), and on. The blood only flows while you press. The onlookers crowd in and keep your partner from the defibrillator: A sends them back on the left, D on the right. When the device listens, hands off. When everyone is clear, E gives the shock.',
  mode: 'car',
  season: 'summer',
  time: 'midday',
  features: ['workVehicle', 'heartAlarm'],
  props: [],
  vehicle: 'ambulance',
  colour: '#d6284b',
  icon: 'heart',
  scoreMode: true,
  scoreUnit: 'pts',
  medals: { gold: 3700, silver: 2700, bronze: 1400 },
  timeLimitMs: LIMIT,
  finish: 'He breathes by himself again, and his hand is warm. The Rega takes him to the Spital, and the whole meadow claps.',
  start: { x: START.x, z: START.z, heading: START.heading },
  createState() { return { ...driveState(), game: createHeart() }; },
  score: heartScore,
  objectives: [
    driveObjective(DRIVE, { title: 'Drive to the Sertig Dörfli', far: (d) => msg('{d} to the meadow past the church', '{d} bis zur Wiese hinter der Kirche', { d }), stop: 'Stop beside the people on the meadow', late }),
    {
      id: 'heart',
      title: 'Bring him back',
      allowModes: ['person'],
      check(ctx, state) {
        const g = state.game, fail = late(ctx) || spent(g);
        const text = g.phase === 'breath' ? msg('Breath {n} of 2', 'Beatmung {n} von 2', { n: Math.min(2, g.breaths + 1) }) : g.phase === 'set' ? msg('{n} of 30 · shocks {s}', '{n} von 30 · Schocks {s}', { n: Math.min(30, Math.max(0, g.beatDone + 1)), s: g.shocks }) : g.phase === 'look' ? 'The device analyses …' : 'Shock advised';
        return { done: !fail && g.done, fail, progress: g.reserve / 100, text: g.started ? text : '', target: null, hint: g.started ? heartHint(g) : null };
      }
    }
  ],
  summary(state) {
    const g = state.game, c = g.count, all = Math.max(1, c.perfect + c.good + c.off + c.miss);
    return [
      driveLine(state),
      msg('{p} of the presses in the beat, {q} of them to a hair', '{p} der Stösse im Takt, {q} davon aufs Haar genau', { p: `${Math.round((100 * (c.perfect + c.good)) / all)} %`, q: `${Math.round((100 * c.perfect) / Math.max(1, c.perfect + c.good))} %` }),
      msg('His heart beats again after {n} shocks, {a} of {b} breaths good', (q) => `Das Herz schlägt nach ${q.n} ${q.n === 1 ? 'Schock' : 'Schocks'} wieder, ${q.a} von ${q.b} Beatmungen gut`, { n: g.shocks, a: g.air.good, b: g.air.all })
    ];
  }
};
export { REANIMATION_MISSION };
export const REANIMATION_MISSIONS = [REANIMATION_MISSION];
