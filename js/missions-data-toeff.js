import { msg } from './messages.js';
import { routeOf, projectRoute, routeAhead, trailAt } from './missions-data-wef.js';

// js/missions-data-toeff.js
// The motorbike crash on the Flüelapassstrasse, told twice (js/missions-data.js spreads TOEFF_MISSIONS into MISSIONS;
// js/missions-toeff.js is the runtime). No three.js and no DOM in here: tests/missions-toeff.test.mjs plays both with bots.
//
//   toeff-unfall          the Rega's crew. The alarm reaches them in the air over Davos Dorf. At the site the pilot chooses
//                         where to set down: near saves the patient minutes, nearer than CRASH.wash the rotor's wind blows
//                         through the accident; into the wind (the smoke shows it), softly, on the level. Then on foot with
//                         the rucksack to the patient: the helmet comes off while the head is held still, the leg gets its
//                         splint under a steady pull, everyone lifts on three. The stretcher is carried to the helicopter,
//                         quickly but smoothly, and on the way to the Spital the doctor asks for calm air three times.
//   toeff-unfall-polizei  the patrol. Up the pass road with blue light; the car goes where the traffic of the closed lane
//                         comes from. The warning triangles and the cones go out while cars still come round the bend, the
//                         blind side first. Then one lane has to do for both directions: hold one side, let the other go,
//                         let the emergency doctor through, both sides shut while the Rega's crew crosses with the
//                         stretcher, move on who stops to film.
// The road is OSM's Flüelapassstrasse (w606814561 … w186141615), the site its bend above the Tschuggen (LV95 ~2787490/1186390):
// a rock wall and a blind curve on the Davos side, level meadow to the south. The accident and its people are made up.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const dist2d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const fmt = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`);
const share = (t, fast, slow) => clamp((slow - t) / (slow - fast), 0, 1);
const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

// --- The road: u metres up the pass from the motorbike, lat metres to the right of its axis (to the south) -----------------
export const ROAD_PTS = [
  2946.5, -1504.4, 2969.5, -1504.6, 2986.2, -1501.4, 3030.5, -1488.1, 3056.3, -1483.2, 3124.9, -1476.2, 3166.7, -1463.3, 3181.6, -1460.7, 3206.4, -1461.9, 3220, -1465,
  3241.2, -1472.2, 3263.6, -1475.9, 3275.8, -1475.8, 3366.3, -1463.6, 3385, -1463.5, 3411.7, -1467.9, 3425.4, -1468.8, 3452.5, -1463.5, 3538.6, -1434.3, 3583.1, -1425.4,
  3597.8, -1423.6, 3623.5, -1424.1, 3702.1, -1437, 3724.3, -1437.2, 3838.3, -1422.6, 3872.1, -1412.9, 3907.8, -1399.7, 3937.9, -1392.9, 3964.3, -1391.2, 4007.4, -1393,
  4022.4, -1391.9, 4037.4, -1388.5, 4068.9, -1378.7, 4116.5, -1373.7, 4160, -1361.3, 4183.7, -1356.8, 4202.3, -1357.2, 4252.2, -1367.4, 4263, -1367.9, 4273.5, -1366.9,
  4283.7, -1364.7, 4333.7, -1349.4, 4359.9, -1342.9, 4390, -1337.6, 4436.4, -1331.6, 4458.8, -1327.3, 4475.6, -1320.2, 4516.3, -1293.2, 4526, -1288.6, 4544, -1284,
  4580.8, -1279.8, 4609.4, -1272.5, 4628.9, -1263.3, 4646.5, -1250.5, 4659, -1238.5, 4671.6, -1224, 4742.3, -1137.9, 4759.2, -1119.7, 4824.6, -1054.6, 4836.2, -1039.5,
  4845.4, -1023.4, 4859.3, -986.6, 4867.3, -968.6, 4875.1, -956.4, 4885.3, -946.6, 4900.6, -936.3, 4978.1, -893.1, 4985.4, -890.3, 5004.2, -886, 5033.5, -882.3,
  5054, -878.5, 5070.9, -873, 5083.9, -866.2, 5102.8, -852.5, 5195.7, -767.4, 5212, -754.1, 5236.7, -740.2, 5257.3, -732.8, 5271.6, -729.8
];
export const ROAD = routeOf(ROAD_PTS);
export const S0 = projectRoute(ROAD, 4990, -888, 0, 0, 1e9).s;
const _t = { x: 0, z: 0, dx: 0, dz: 1 };
/** The point `u` m up the road from the motorbike, `lat` m right of the axis, with the heading up the pass */
export function onRoad(u, lat = 0) {
  trailAt(ROAD, S0 + u, _t);
  return { x: _t.x - _t.dz * lat, z: _t.z + _t.dx * lat, yaw: Math.atan2(_t.dx, _t.dz) };
}
/** Where (x, z) is on the road: { u, lat } */
export function roadAt(x, z) {
  const p = projectRoute(ROAD, x, z, 0, 0, 1e9);
  trailAt(ROAD, p.s, _t);
  return { u: p.s - S0, lat: (x - _t.x) * -_t.dz + (z - _t.z) * _t.dx };
}

// The scene: the bike slid down the pass on the gravel of the bend's inside and lies in the lane towards Davos; its rider on
// the road's edge beyond it
const at = (u, lat, turn = 0) => { const p = onRoad(u, lat); return { x: p.x, z: p.z, yaw: p.yaw + turn }; };
export const CRASH = {
  bike: at(0, -1.9, 0.9), helmet: at(-3.2, -2.6), skid: { from: 34, to: 1.5, lat0: -2.9, lat1: -1.9 },
  patient: at(-6.5, -3.9, Math.PI + 0.25), friend: at(-7.6, -5.0), friendBike: at(-14, -4.3, Math.PI + 0.12),
  wash: 26 // m from the patient: nearer and the rotor's wind blows through the scene
};
const PATIENT = CRASH.patient;

// =========================================================================================================================
// The Rega
export const SPITAL_PAD = { x: -1139, z: 924.5, r: 7 };
export const REGA = {
  start: { x: 1900, z: -1560, heading: Math.atan2(4990 - 1900, -888 + 1560) },
  wind: { from: 1.35, speed: 4.2 }, // (rad: the heading to land into, up the pass road; m/s)
  slope: 10, far: 120, landS: 0.8,
  // what the patient loses: a second without help, after the care; a mistake
  drain: 0.085, drainCared: 0.035, washLoss: 8, roughRate: 9,
  walk: { top: 3.1, easy: 2.25, load: 1.1, brake: 2.6, turn: 1.5 },
  calls: [{ d: 5000, what: 'drip' }, { d: 3300, what: 'line' }, { d: 1650, what: 'pain' }], warnS: 3, callS: 4,
  calm: { acc: 5, yaw: 0.16, climb: 4 }
};
export const REGA_POINTS = { soft: 200, wind: 120, near: 260, wash: 100, task: 200, slip: 40, call: 100, patient: 12, pad: 150, time: 400, timeFast: 235, timeSlow: 430 };

/** How soft a touchdown at `v` m/s is, 0..1 */
export const softness = (v) => share(v, 1.0, 5);
/** What a landing is worth: { d: m to the patient, vs: m/s at the touch, heading } */
export function landingPoints(l, P = REGA_POINTS) {
  const off = Math.abs(wrap(l.heading - REGA.wind.from));
  return { soft: Math.round(P.soft * softness(l.vs)), wind: Math.round(P.wind * share(off, 0.5, 1.6)), near: Math.round(P.near * share(l.d, 36, 105)) };
}

// --- The care: three tasks, each done with the hands -------------------------------------------------------------------------
export const CARE = {
  helmet: { s: 4.6, band: 0.34, fall: 3.4, push: 2.6, steer: 7, drag: 2.2 },
  splint: { s: 4.2, half: 0.11, up: 0.85, down: 0.62, over: 0.97 },
  lift: { beat: 0.72, good: 0.24, best: 0.1 }
};
export const CARE_TASKS = ['helmet', 'splint', 'lift'];
export function createCare() { return { task: 0, t: 0, done: 0, a: 0.05, v: 0, f: 0, got: [], errors: 0, slipT: 0, held: false, beat: -1, wait: 1.1, inS: 0, events: [], over: false }; }
/** Where the band of the pull is just now */
export const pullBand = (t) => 0.56 + 0.17 * Math.sin(t * 0.9 + 0.4) + 0.05 * Math.sin(t * 2.3);
/** One step of the care. `inp`: { x: -1..1 (A/D), hold (Space held) } */
export function stepCare(g, dt, inp, C = CARE) {
  if (g.over) return;
  const ev = (kind, o = {}) => g.events.push({ kind, ...o }), press = inp.hold && !g.held;
  g.held = !!inp.hold;
  if ((g.wait -= dt) > 0) return; // (reaching for the next thing)
  g.t += dt; g.slipT = Math.max(0, g.slipT - dt);
  const finish = (q) => { const pts = Math.max(0, Math.round(REGA_POINTS.task * q) - g.errors * REGA_POINTS.slip); g.got.push(pts); ev('task', { task: CARE_TASKS[g.task], pts, q }); g.task++; g.t = 0; g.done = 0; g.inS = 0; g.errors = 0; g.wait = 1.5; g.f = 0; if (g.task >= CARE_TASKS.length) g.over = true; };
  const task = CARE_TASKS[g.task];
  if (task === 'helmet') {
    // the head wants to roll away; the helmet comes off only while it is held in the middle
    const H = C.helmet, push = Math.sin(g.t * 1.7) * 0.6 + Math.sin(g.t * 3.1 + 1) * 0.4;
    g.v += (g.a * H.fall + push * H.push - inp.x * H.steer - g.v * H.drag) * dt; g.a += g.v * dt;
    if (Math.abs(g.a) > 1) { g.a = 0; g.v = 0; g.errors++; g.slipT = 1; g.wait = 0.7; ev('slip', { task }); return; }
    if (Math.abs(g.a) < H.band) g.done += dt / H.s;
    if (Math.abs(g.a) < H.band * 0.6) g.inS += dt;
    if (g.done >= 1) finish(0.5 + 0.5 * clamp((g.inS / g.t) * 1.25, 0, 1));
  } else if (task === 'splint') {
    // the pull on the leg: held Space builds it up, letting go eases it; inside the band the splint is strapped on
    const S = C.splint, c = pullBand(g.t);
    g.f = clamp(g.f + (inp.hold ? S.up : -S.down) * dt, 0, 1);
    if (g.f >= S.over) { g.f = 0.3; g.errors++; g.slipT = 1; ev('slip', { task }); }
    if (Math.abs(g.f - c) < S.half) { g.done += dt / S.s; g.inS += dt; }
    if (g.done >= 1) finish(0.4 + 0.6 * clamp((S.s + 1.2) / g.t, 0, 1));
  } else {
    // one, two, THREE: everyone lifts on the third beat
    const L = C.lift, n = Math.floor(g.t / L.beat);
    if (n !== g.beat && n <= 3) { g.beat = n; if (n >= 1) ev('count', { n }); }
    const off = g.t - 3 * L.beat;
    if (press && g.t > L.beat * 0.6) {
      if (Math.abs(off) <= L.good) { ev('lift', { off }); g.beat = -1; finish(Math.abs(off) <= L.best ? 1 : 0.75); } else { g.errors++; g.t = -0.6; g.beat = -1; ev('slip', { task, early: off < 0 }); }
    } else if (off > L.good) { g.errors++; g.t = -0.6; g.beat = -1; ev('slip', { task, early: false }); }
    if (g.errors >= 3 && task === 'lift' && !g.over) { g.beat = -1; finish(0.7); } // (the crew counts for you)
  }
}

/** The stretcher's walk: { v, h (heading), rough }; `inp`: { go (0..1), turn (-1..1) }. Over the easy pace it sways */
export function stepCarry(c, dt, inp, W = REGA.walk) {
  const want = W.top * clamp(inp.go, -0.3, 1);
  c.v += clamp(want - c.v, -W.brake * dt, W.load * dt);
  c.h += inp.turn * W.turn * dt * (0.45 + 0.55 * clamp(1 - Math.abs(c.v) / W.top, 0, 1));
  c.rough = clamp((c.v - W.easy) / (W.top - W.easy), 0, 1) + (Math.abs(inp.turn) > 0.6 && c.v > 1.6 ? 0.35 : 0);
  c.sway += (c.rough - c.sway) * Math.min(1, dt * 3);
  return c;
}

/** The flight's calm: how much one moves, 0 (still) and over 1 (too much) */
export const unrest = (acc, yaw, climb, K = REGA.calm) => Math.max(Math.abs(acc) / K.acc, Math.abs(yaw) / K.yaw, Math.abs(climb) / K.climb);

export function createRega() {
  return { patient: 100, washed: 0, washT: 0, touch: null, vs: 0, down: 0, landed: null, lp: null, cared: false, care: createCare(), carry: null, loaded: false, calls: REGA.calls.map(() => null), call: null, prev: null, padT: 0, padVs: 9, padPts: 0, doneT: 0, slope: 0, events: [] };
}
export function regaScore(st) {
  const g = st.game, P = REGA_POINTS;
  let n = g.care.got.reduce((a, b) => a + b, 0) - g.washed * P.wash;
  if (g.lp) n += g.lp.soft + g.lp.wind + g.lp.near;
  for (const c of g.calls) if (c !== null) n += Math.round(P.call * c);
  if (g.doneT) n += Math.round(g.patient * P.patient) + g.padPts + Math.round(P.time * share(g.doneT, P.timeFast, P.timeSlow));
  return Math.max(0, n);
}
const regaPct = (g) => `${Math.max(1, Math.round(g.patient))} %`;

/** A frame of the helicopter: the rotor's wind over the scene, the touch, the calls for calm air on the way back */
export function stepRega(st, ctx) {
  const g = st.game, dt = ctx.dt, ev = (kind, o = {}) => g.events.push({ kind, ...o });
  if (ctx.t > 0 && !g.doneT) g.patient = Math.max(0, g.patient - (g.cared ? REGA.drainCared : REGA.drain) * dt);
  if (ctx.mode !== 'helicopter') { g.prev = null; return; }
  const d = dist2d(ctx, PATIENT);
  // the lowest speed of the sink just before the ground
  if (ctx.agl > 0.35 && ctx.agl < 3) g.vs = Math.max(0, -ctx.verticalSpeed);
  g.washT = Math.max(0, g.washT - dt);
  if (!g.landed && d < CRASH.wash && ctx.agl < 22 && g.washT <= 0) { g.washT = 7; if (g.washed < 3) { g.washed++; g.patient -= REGA.washLoss; ev('wash'); } }
  if (!g.loaded) return;
  // the calls
  const p = g.prev, acc = p && dt > 0 ? (ctx.speed - p.speed) / dt : 0, yaw = p && dt > 0 ? wrap(ctx.heading - p.heading) / dt : 0;
  g.prev = { speed: ctx.speed, heading: ctx.heading };
  g.acc = (g.acc || 0) + (acc - (g.acc || 0)) * Math.min(1, dt * 8); g.yaw = (g.yaw || 0) + (yaw - (g.yaw || 0)) * Math.min(1, dt * 8);
  g.unrest = unrest(g.acc, g.yaw, ctx.verticalSpeed);
  if (!g.call) {
    const i = g.calls.indexOf(null), D = dist2d(ctx, SPITAL_PAD);
    if (i >= 0 && D < REGA.calls[i].d) { g.call = { i, what: REGA.calls[i].what, warn: REGA.warnS, left: REGA.callS, calm: 0 }; ev('call', { what: g.call.what }); }
  } else if (g.call.warn > 0) { g.call.warn -= dt; if (g.call.warn <= 0) ev('now', { what: g.call.what }); } else {
    const c = g.call;
    c.left -= dt; if (g.unrest <= 1) c.calm += dt;
    if (c.left <= 0) { const q = clamp(c.calm / REGA.callS * 1.06, 0, 1); g.calls[c.i] = q; g.patient = Math.max(0, g.patient - REGA.roughRate * (1 - q)); g.call = null; ev('called', { what: c.what, q, pts: Math.round(REGA_POINTS.call * q) }); }
  }
}
/** May one stand here: { ok, why } */
export function landingOk(d, slope) {
  if (d < CRASH.wash) return { ok: false, why: 'Too close: the rotor wind blows through the accident site' };
  if (d > REGA.far) return { ok: false, why: 'Too far from the patient' };
  if (slope > REGA.slope) return { ok: false, why: 'Too steep: look for level ground' };
  return { ok: true, why: null };
}
const LIMIT = 13 * 60000;
const late = (ctx) => (ctx.t > LIMIT ? 'Too late: another crew has taken over.' : null);
const lost = (g) => (g.patient <= 0 ? 'The patient could not wait any longer: the emergency doctor on the ground takes over.' : null);
export const callText = (what) => (what === 'drip' ? 'The drip goes in' : what === 'line' ? 'Second look at the splint' : 'The painkiller goes in');

export const TOEFF_MISSION = {
  id: 'toeff-unfall',
  title: 'Motorbike crash on the pass road',
  intro: 'Alarm over Davos Dorf: on the Flüelapassstrasse a rider has slid on gravel and lies hurt at the road\'s edge. You fly the Rega and choose where to set down: as near as you dare, but not under 26 m from the patient (the rotor wind!), on level ground and into the wind; the smoke shows where it comes from. Then run over with the rucksack, take the helmet off, splint the leg, lift on three, and bring the stretcher smoothly to the helicopter. On the way to the Spital the doctor needs calm air three times. Points for the landing, your hands and above all the state of the patient.',
  mode: 'helicopter', season: 'summer', time: 'midday', nightTime: 'midnight',
  features: ['regaCrash'], props: [], rules: 2, board: 'toeff-unfall-2',
  scoreMode: true, scoreUnit: 'pts',
  medals: { gold: 2850, silver: 2150, bronze: 1200 },
  timeLimitMs: LIMIT, colour: '#ff4f8b', icon: 'rega', pin: { x: -1122, z: 886 }, pad: SPITAL_PAD,
  finish: 'The rider is at the Spital, the leg is in good hands, and the friend has already sent a picture of the helicopter to the whole club.',
  start: { ...REGA.start },
  createState() { return { game: createRega(), points: 0 }; },
  score: regaScore,
  update(ctx, st) { stepRega(st, ctx); st.points = regaScore(st); },
  objectives: [
    {
      id: 'fly', title: 'Fly to the accident site',
      check(ctx, st) {
        const d = dist2d(ctx, PATIENT);
        return { done: d < 230, fail: late(ctx) || lost(st.game), progress: null, text: msg('{d} to the Flüelapassstrasse', '{d} bis zur Flüelapassstrasse', { d: fmt(d) }), target: { x: PATIENT.x, z: PATIENT.z }, hint: ctx.t < 9000 ? 'Up the Flüela valley: follow the road' : null };
      }
    },
    {
      id: 'land', title: 'Set down near the patient',
      check(ctx, st) {
        const g = st.game, d = dist2d(ctx, PATIENT), can = landingOk(d, ctx.slope ?? 0), down = ctx.agl < 1.1 && Math.abs(ctx.speed) < 1.5 && Math.abs(ctx.verticalSpeed) < 1.6;
        g.down = down && can.ok ? g.down + ctx.dt : 0;
        const done = g.down >= REGA.landS;
        if (done && !g.landed) { g.landed = { d, vs: g.vs, heading: ctx.heading, x: ctx.x, z: ctx.z }; g.lp = landingPoints(g.landed); g.events.push({ kind: 'landed', ...g.lp }); }
        return { done, fail: late(ctx) || lost(g), progress: g.patient / 100, text: msg('{d} from the patient · patient {p}', '{d} vom Patienten · Patient {p}', { d: fmt(d), p: regaPct(g) }), target: null, hint: ctx.agl < 45 && !can.ok ? can.why : ctx.agl < 30 ? 'Into the wind, and gently' : 'Outside the red ring, the nearer the better: the road or the meadow' };
      }
    },
    {
      id: 'reach', title: 'Run to the patient', allowModes: ['person'],
      check(ctx, st) {
        const d = dist2d(ctx, PATIENT);
        return { done: ctx.mode === 'person' && d < 2.7, fail: late(ctx) || lost(st.game), progress: st.game.patient / 100, text: msg('{d} to the patient · patient {p}', '{d} bis zum Patienten · Patient {p}', { d: fmt(d), p: regaPct(st.game) }), target: { x: PATIENT.x, z: PATIENT.z, r: 2.4 }, hint: null };
      }
    },
    {
      id: 'care', title: 'Care for the patient', allowModes: ['person'],
      check(ctx, st) {
        const g = st.game, c = g.care;
        if (c.over) g.cared = true;
        return { done: c.over, fail: late(ctx) || lost(g), progress: (c.task + clamp(c.done, 0, 1)) / 3, text: c.task === 0 ? 'Hold the head still while the helmet comes off' : c.task === 1 ? 'Pull steadily while the splint goes on' : 'Lift together on three', target: null, hint: c.task === 0 ? 'A/D: against the roll of the head' : c.task === 1 ? 'Hold and release Space: stay in the green band' : 'Space on THREE' };
      }
    },
    {
      id: 'carry', title: 'Bring the stretcher to the helicopter', allowModes: ['person'],
      check(ctx, st) {
        const g = st.game, l = g.landed || PATIENT, d = dist2d(ctx, l);
        const done = !!g.carry && d < 4.6;
        if (done) g.loaded = true;
        return { done, fail: late(ctx) || lost(g), progress: g.patient / 100, text: msg('{d} to the helicopter · patient {p}', '{d} bis zum Helikopter · Patient {p}', { d: fmt(d), p: regaPct(g) }), target: { x: l.x, z: l.z, r: 4 }, hint: g.carry && g.carry.sway > 0.45 ? 'Not so fast: the stretcher sways' : null };
      }
    },
    {
      id: 'return', title: 'Bring the patient to the Spital', allowModes: ['helicopter'],
      check(ctx, st) {
        const g = st.game, d = dist2d(ctx, SPITAL_PAD), c = g.call;
        const down = ctx.mode === 'helicopter' && d < SPITAL_PAD.r && ctx.agl < 1 && Math.abs(ctx.speed) < 0.6 && Math.abs(ctx.verticalSpeed) < 0.6;
        g.padT = down ? g.padT + ctx.dt : 0;
        const done = g.padT >= 1;
        if (done && !g.doneT) { g.doneT = Math.max(1, ctx.t / 1000); g.padPts = Math.round(REGA_POINTS.pad * softness(g.vs)); st.points = regaScore(st); }
        return {
          done, fail: late(ctx) || lost(g), progress: g.patient / 100,
          text: c ? (c.warn > 0 ? msg('{what|t} in {n} s: get steady', '{what|t} in {n} s: ruhig werden', { what: callText(c.what), n: Math.ceil(c.warn) }) : msg('{what|t}: hold still, {n} s', '{what|t}: ruhig halten, {n} s', { what: callText(c.what), n: Math.ceil(c.left) }))
            : msg('{d} to the Spital · patient {p}', '{d} bis zum Spital · Patient {p}', { d: fmt(d), p: regaPct(g) }),
          target: { ...SPITAL_PAD, style: 'pad' }, hint: c && c.warn <= 0 && g.unrest > 1 ? 'Too much: no steering, no climbing, even speed' : d > 5400 ? 'Down the valley and over the town: the mountain is in the straight way' : null
        };
      }
    }
  ],
  summary(st) {
    const g = st.game, l = g.landed;
    return [
      l ? msg('Set down {d} m from the patient: {n} points', '{d} m vom Patienten gelandet: {n} Punkte', { d: Math.round(l.d), n: g.lp.soft + g.lp.wind + g.lp.near }) : '',
      msg('Care: {n} points · calm air {c} of 3', 'Versorgung: {n} Punkte · ruhige Luft {c} von 3', { n: g.care.got.reduce((a, b) => a + b, 0), c: g.calls.filter((q) => q > 0.8).length }),
      msg('Patient handed over at {p} after {t} s', 'Patient mit {p} übergeben nach {t} s', { p: regaPct(g), t: Math.round(g.doneT) })
    ].filter(Boolean);
  }
};

// =========================================================================================================================
// The patrol
export const PATROL_START = (() => { const p = onRoad(-S0 + 330, 2.3); return { x: p.x, z: p.z, heading: p.yaw }; })();
export const LANE = 2.3;
/** The shield: where the traffic of the closed lane (down the pass) comes from */
export const SHIELD = { u: 17, from: 8, to: 34 };
export const STOPS = { up: -21, down: 33 }; // (u where either side waits)
/** What is set out on foot, by the two sides: the warning triangle well ahead, the cones that lead into the open lane */
export const SPOTS = [
  { id: 'tri-up', kind: 'triangle', side: 'up', u: -72, lat: 4.4 }, { id: 'tri-down', kind: 'triangle', side: 'down', u: 82, lat: -4.4 },
  { id: 'c1', kind: 'cone', side: 'down', u: 28.5, lat: -4.1 }, { id: 'c2', kind: 'cone', side: 'down', u: 26.5, lat: -2.3 }, { id: 'c3', kind: 'cone', side: 'down', u: 24.5, lat: -0.5 },
  { id: 'c4', kind: 'cone', side: 'down', u: 9, lat: -0.2 }, { id: 'c5', kind: 'cone', side: 'up', u: -3, lat: -0.2 }, { id: 'c6', kind: 'cone', side: 'up', u: -14, lat: -1.4 }
].map((s) => ({ ...s, ...(({ x, z }) => ({ x, z }))(onRoad(s.u, s.lat)) }));
export const KAPO = {
  spotR: 1.9, placeS: 0.45, unwarnedS: 6,
  // the traffic: speeds (m/s) on the open road, past the accident; the drivers' gaps and patience (s waiting until the horn)
  open: 15, past: 9.6, gap: 6.7, headway: 1.0, acc: 3, brake: 5.5, patience: 30, longest: 7,
  zone: [-17, 28], filmS: 5.5, whistleS: 2.6,
  shiftS: 120, streakStep: 4, most: 4,
  doctor: { at: 17, v: 17, stop: -11 }, rega: { warn: 50, lands: 64, cross: 71, over: 79, leaves: 87 }, films: [31, 58, 100]
};
export const KAPO_POINTS = { drive: 400, driveFast: 98, driveSlow: 200, crash: 40, shield: 120, angle: 60, spot: 20, setTime: 260, setFast: 30, setSlow: 95, screech: 50, pass: 12, film: 40, doctor: 180, rega: 260, danger: 150, standoff: 90, honk: 15, long: 60 };

const mulberry = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const BODIES = ['sedan', 'hatch', 'suv', 'sedan', 'hatch', 'pv5camper', 'suv', 'pv5'];
export function createKapo(seed = 7) {
  return {
    rnd: mulberry(seed), t: 0, on: false, work: false, cars: [], id: 0, next: { up: 7.5, down: 13 }, go: { up: false, down: false }, warned: { up: false, down: false },
    placed: SPOTS.map(() => false), hold: 0, setS: 0, order: null, shield: 0, screech: 0, screechT: 0, points: 0, mult: 1, streak: 0, best: 1, passed: 0, honks: 0, longT: 0,
    doctor: null, doctorS: 0, rega: 'none', crossK: 0, danger: 0, standoffs: 0, film: null, films: 0, filmed: 0, blockT: 0, regaClean: true, whistleT: 0, done: false, events: []
  };
}
const ahead = (dir) => (dir === 'up' ? 1 : -1);
const inZone = (c, Z = KAPO.zone) => c.u > Z[0] && c.u < Z[1];
export const queueOf = (g, dir) => g.cars.filter((c) => c.dir === dir && !c.film && c.v < 1.5 && (dir === 'up' ? c.u <= STOPS.up + 1 : c.u >= STOPS.down - 1)).length;
export const zoneBusy = (g) => g.cars.some((c) => inZone(c));

/** While the helicopter lands and stands there nobody grumbles */
const stillFor = (g, K) => g.rega === 'down' || g.rega === 'cross' || (g.rega === 'inbound' && g.t > K.rega.lands - 8);
/** A step of the road at the accident. `inp`: { up, down (pressed: switch that side), whistle (pressed), x, z (the officer), run } */
export function stepKapo(g, dt, inp = {}, K = KAPO, P = KAPO_POINTS) {
  if (!g.on || g.done) return;
  const ev = (kind, o = {}) => g.events.push({ kind, ...o }), lose = (n) => { g.points -= n; g.mult = 1; g.streak = 0; };
  g.screechT = Math.max(0, g.screechT - dt); g.whistleT = Math.max(0, g.whistleT - dt);
  if (g.work) {
    g.t += dt;
    for (const side of ['up', 'down']) if (inp[side]) { g.go[side] = !g.go[side]; ev('sign', { side, go: g.go[side] }); }
  }
  const T = g.t;
  // --- who comes: more from Davos at first, more from the pass later
  for (const dir of ['up', 'down']) {
    if ((g.next[dir] -= dt) > 0) continue;
    const calm = !g.work, late = T > K.shiftS - 12;
    g.next[dir] = (calm ? 8 : dir === 'up' ? 7.4 : 8.2) * (0.55 + 0.9 * g.rnd());
    if (late || g.cars.filter((c) => c.dir === dir).length > 9) continue;
    const u = dir === 'up' ? -185 : 215;
    if (g.cars.some((c) => c.dir === dir && Math.abs(c.u - u) < 14)) continue;
    g.cars.push({ id: ++g.id, dir, u, v: K.open, lat: LANE * ahead(dir), body: BODIES[Math.floor(g.rnd() * BODIES.length)], paint: Math.floor(g.rnd() * 12), wait: 0, honked: false, film: 0, told: false, counted: false });
  }
  // --- the emergency doctor: past the waiting cars on the other lane; needs it free
  if (g.work && T > K.doctor.at && !g.doctor) { g.doctor = { u: -190, v: K.doctor.v, there: false, held: 0 }; ev('doctor'); }
  const D = g.doctor;
  if (D && !D.there) {
    const block = g.cars.some((c) => c.dir === 'down' && c.u > D.u && c.u - D.u < 34 && c.u < K.zone[1] + 2) 
    const slow = g.cars.find((c) => c.dir === 'up' && c.u > D.u && c.u - D.u < 15 && c.u > K.zone[0] - 6); // (behind who drives past just now)
    const left = K.doctor.stop - D.u, want = block ? 0 : Math.min(slow ? slow.v : 99, K.doctor.v, Math.sqrt(2 * 3.5 * Math.max(0, left)));
    D.v += clamp(want - D.v, -7 * dt, 3.5 * dt); D.u += D.v * dt; g.doctorS += dt;
    if (block && D.v < 1) D.held += dt;
    if (left < 0.6) { D.there = true; const pts = Math.round(P.doctor * share(D.held, 0.3, 9)); g.points += pts; ev('doctorThere', { pts }); }
  }
  // --- the Rega: announced, down on the meadow, the crew crosses with the stretcher, away again
  if (g.work) {
    const R = K.rega, step = (name, ev2) => { g.rega = name; ev(ev2 || name); };
    if (g.rega === 'none' && T > R.warn) step('inbound', 'regaWarn');
    else if (g.rega === 'inbound' && T > R.lands) step('down', 'regaDown');
    else if (g.rega === 'down' && T > R.cross && !zoneBusy(g)) step('cross', 'regaCross');
    else if (g.rega === 'cross') {
      g.crossK = Math.min(1, g.crossK + dt / (R.over - R.cross));
      if (g.crossK >= 1) { const pts = g.regaClean ? P.rega : Math.round(P.rega * 0.35); g.points += pts; step('loaded', 'regaOver'); g.events[g.events.length - 1].pts = pts; g.leaveT = T + (R.leaves - R.over); }
    } else if (g.rega === 'loaded' && T > g.leaveT) step('gone', 'regaGone');
    if (g.rega === 'down' && T > R.cross + 4 && zoneBusy(g)) g.regaClean = false; // (they wait at the kerb with the stretcher)
  }
  // --- the drivers
  let block = null;
  for (const dir of ['up', 'down']) {
    const s = ahead(dir), list = g.cars.filter((c) => c.dir === dir).sort((a, b) => s * (b.u - a.u));
    let lead = null, n = 0;
    for (const c of list) {
      const stop = STOPS[dir], before = s * (stop - c.u); // (m to the stop line; behind it once passed)
      const zone = inZone(c), warned = g.warned[dir];
      let want = before < 60 && s * (c.u - (dir === 'up' ? K.zone[1] : K.zone[0])) < 0 ? (before > 0 ? (warned ? Math.max(K.past, 0.24 * before) : K.open) : K.past) : K.open;
      let room = Infinity;
      if (lead) room = s * (lead.u - c.u) - K.gap - K.headway * Math.max(0, c.v - 2) * 0.6;
      const held = !g.go[dir] || (g.rega === 'cross');
      if (before > -1.5 && held && !(before < 1.5 && c.v > 6 && !g.work)) room = Math.min(room, before);
      // an unwarned driver sees the accident late, and everyone hears it
      if (!warned && !g.work && before < 36 && before > 0 && c.v > 9 && !c.told) { c.told = true; if (g.screechT <= 0 && g.screech < 5) { g.screechT = K.unwarnedS; g.screech++; ev('screech', { dir, id: c.id }); } c.hard = true; }
      // somebody stops to film
      if (c.film > 0) { want = 0; c.film -= dt; g.film = c; if (inp.whistle && !c.whistled) { c.whistled = true; g.filmed++; g.points += P.film * g.mult; ev('whistled', { pts: P.film * g.mult, id: c.id }); c.film = 0.25; } if (c.film <= 0) { g.film = null; c.film = 0; if (!c.whistled) ev('filmed'); } }
      else if (g.work && g.films < K.films.length && T > K.films[g.films] && zone && Math.abs(c.u - (dir === 'up' ? -9 : 9)) < 2 && g.rega !== 'cross' && !c.whistled) { g.films++; c.film = K.filmS; ev('film', { id: c.id }); }
      // nose to nose with someone from the other side
      const face = g.cars.find((o) => o.dir !== dir && inZone(o) && zone && s * (o.u - c.u) > 0 && s * (o.u - c.u) < 13);
      if (face) { room = Math.min(room, s * (face.u - c.u) - 8); block = [c, face]; }
      const safe = room === Infinity ? K.open : Math.sqrt(2 * (c.hard ? 7 : 3.2) * Math.max(0, room));
      want = Math.min(want, safe);
      c.v += clamp(want - c.v, -(c.hard ? 9 : K.brake) * dt, K.acc * dt);
      if (c.v < 0.05 && want < 0.05) c.v = 0;
      if (c.back) { if (before > 0.5) c.back = false; else { c.u -= s * 4.5 * dt; c.v = 0; } } else if (lead && s * (lead.u - c.u) < K.gap - 0.5 && s * (c.u - (dir === 'up' ? K.zone[1] : K.zone[0])) < 0) { c.u -= s * 4.5 * dt; c.v = 0; } // (whoever stands behind one who backs out makes room)
      else c.u += s * c.v * dt;
      // round the accident in the open lane (the south one)
      const narrow = c.u > K.zone[0] - 8 && c.u < STOPS.down - 1.5, lat = narrow ? LANE + 0.35 : LANE * s;
      c.lat += clamp(lat - c.lat, -Math.max(0.6, c.v) * 0.3 * dt, Math.max(0.6, c.v) * 0.3 * dt);
      if (before > -1 && c.v < 1) { n++; if (!stillFor(g, K)) c.wait += dt; }
      if (g.work && c.wait > K.patience && !c.honked && before > -1 && n === 1 && !g.go[dir]) // (who stands first)
        { c.honked = true; g.honks++; g.points -= P.honk; g.streak = Math.max(0, g.streak - K.streakStep); g.mult = Math.min(K.most, 1 + Math.floor(g.streak / K.streakStep)); ev('honk', { dir }); }
      // past it
      if (!c.counted && s * (c.u - (dir === 'up' ? K.zone[1] : K.zone[0])) > 0) {
        c.counted = true;
        if (g.work) { g.passed++; g.streak++; const was = g.mult; g.mult = Math.min(K.most, 1 + Math.floor(g.streak / K.streakStep)); g.best = Math.max(g.best, g.mult); g.points += P.pass * g.mult; ev('pass', { pts: P.pass * g.mult, up: g.mult > was }); }
      }
      lead = c;
    }
    if (g.work && dir === 'up' && n > K.longest) { g.longT += dt; if (g.longT > 3 && !g.long) { g.long = true; lose(P.long); ev('long'); } } else if (dir === 'up') { g.longT = 0; if (n < K.longest - 2) g.long = false; }
  }
  // both sides in the one lane: they stand, then the one who came later backs out
  if (block) {
    if ((g.blockT += dt) > 0.6 && !g.cars.some((c) => c.back)) {
      const inside = (dir) => g.cars.filter((c) => c.dir === dir && inZone(c)), out = inside('up').length <= inside('down').length ? 'up' : 'down';
      for (const c of g.cars) if (c.dir === out && ahead(out) * (STOPS[out] - c.u) < -1 && ahead(out) * (c.u - (out === 'up' ? K.zone[1] : K.zone[0])) < 0) c.back = true;
      g.go[out] = false; g.standoffs++; lose(P.standoff); ev('standoff', { out });
    }
  } else g.blockT = 0;
  // a car let into the stretcher's way
  if (g.rega === 'cross' && zoneBusy(g) && !g.dangerNow) { g.dangerNow = true; g.danger++; g.regaClean = false; lose(P.danger); ev('danger'); } else if (!zoneBusy(g)) g.dangerNow = false;
  for (const c of g.cars) if ((c.dir === 'up' && c.u > 225) || (c.dir === 'down' && c.u < -195)) c.gone = true;
  if (g.cars.some((c) => c.gone)) g.cars = g.cars.filter((c) => !c.gone);
  if (g.work && T > K.shiftS && !g.done) { g.done = true; ev('done'); }
}

/** The officer on foot sets out what he carries: standing at a spot long enough. Returns the spot set, or -1 */
export function stepPlace(g, dt, p, K = KAPO, P = KAPO_POINTS) {
  g.setS += dt;
  let i = SPOTS.findIndex((s, k) => !g.placed[k] && dist2d(p, s) < K.spotR);
  g.at = i;
  if (i < 0) { g.hold = 0; return -1; }
  if ((g.hold += dt) < K.placeS) return -1;
  g.hold = 0; g.placed[i] = true; g.points += P.spot;
  const s = SPOTS[i];
  if (s.kind === 'triangle') { g.warned[s.side] = true; g.order ??= s.side; }
  g.events.push({ kind: 'placed', i, what: s.kind });
  if (g.placed.every(Boolean)) { const n = Math.round(P.setTime * share(g.setS, P.setFast, P.setSlow)); g.points += n; g.events.push({ kind: 'set', pts: n }); }
  return i;
}
/** Where the patrol car stands: what it is worth as a shield */
export function shieldPoints(x, z, heading, P = KAPO_POINTS) {
  const r = roadAt(x, z), good = r.u >= SHIELD.from && r.u <= SHIELD.to && r.lat < 0.9 && r.lat > -5.5, along = Math.abs(Math.cos(heading - onRoad(r.u).yaw));
  return { good, points: good ? P.shield + Math.round(P.angle * share(along, 0.85, 0.99)) : 0, u: r.u, lat: r.lat };
}
const driveKapo = (st, P = KAPO_POINTS) => (st.driveS > 0 ? Math.max(0, Math.round(P.drive * share(st.driveS, P.driveFast, P.driveSlow)) - st.crashes * P.crash) : 0);
export const kapoScore = (st) => Math.max(0, driveKapo(st) + st.game.points + st.shield - st.game.screech * KAPO_POINTS.screech);
const _pr = { s: 0, d: 0 };
function guide(st, ctx) {
  projectRoute(ROAD, ctx.x, ctx.z, st.s, 60, 160, _pr);
  if (_pr.d > 60) projectRoute(ROAD, ctx.x, ctx.z, 0, 0, 1e9, _pr);
  st.s = _pr.s;
  return routeAhead(ROAD, st.s, 80, S0 + SHIELD.u);
}
/** What to do now while the traffic is regulated */
export function kapoHint(g, K = KAPO) {
  if (g.film) return 'Someone stops to film: whistle! [Space]';
  if (g.rega === 'cross') return 'The stretcher crosses the road: nobody moves';
  if (g.rega === 'down' && zoneBusy(g)) return 'Both sides shut: the crew waits at the kerb with the stretcher';
  if (g.rega === 'inbound' && g.t > K.rega.lands - 7) return 'The Rega lands: stop both sides and let the road run empty';
  if (g.doctor && !g.doctor.there) return 'The emergency doctor comes up from Davos: keep the oncoming lane free';
  if (g.go.up && g.go.down) return 'Only one side at a time!';
  if (!g.go.up && !g.go.down && g.t < 9) return 'Let one side go: A Davos, D the pass';
  if (queueOf(g, 'up') >= K.longest - 1) return 'The queue reaches the blind bend: let Davos go';
  return null;
}

export const TOEFF_POLIZEI_MISSION = {
  id: 'toeff-unfall-polizei',
  title: 'Police: motorbike crash on the Flüela road',
  intro: 'Control centre to the patrol of the Kantonspolizei: motorbike crash on the Flüelapassstrasse, one person hurt. Go up with blue light and siren (K). The patrol car becomes the shield: pass the site and leave it across the closed lane, above the motorbike, where the traffic from the pass comes. Then on foot: warning triangles and cones, and think which side is blind. After that one lane has to do for both directions. A lets the Davos side go or stops it, D the pass side, Space is your whistle for those who stop to film. Every car that gets by counts, more in a run; the emergency doctor needs a free lane, and while the stretcher is taken across to the Rega, nobody may move.',
  mode: 'car', season: 'summer', time: 'midday', nightTime: 'midnight',
  features: ['workVehicle', 'kapoCrash'], vehicle: 'patrol', tough: 0.5, props: [], rules: 2, board: 'toeff-unfall-polizei-2',
  scoreMode: true, scoreUnit: 'pts',
  medals: { gold: 1900, silver: 1300, bronze: 700 },
  timeLimitMs: LIMIT, colour: '#3f8bff', icon: 'police',
  finish: 'The Rega has the rider, the road is open again, and the last driver in the queue even says thank you.',
  start: { ...PATROL_START },
  createState() { return { s: 330, driveS: 0, crashes: 0, shield: 0, ride: { has: false, vx: 0, vz: 0, cool: 0 }, blue: true, game: createKapo(), points: 0 }; },
  score: kapoScore,
  objectives: [
    {
      id: 'drive', title: 'Drive to the accident site',
      check(ctx, st) {
        const d = dist2d(ctx, PATIENT), done = d < 75;
        if (done && !st.driveS) st.driveS = Math.max(1, ctx.t / 1000);
        return { done, fail: late(ctx), progress: null, text: msg('{d} to the accident site', '{d} bis zur Unfallstelle', { d: fmt(d) }), target: guide(st, ctx), hint: st.blue ? null : 'Turn on the blue lights [K]' };
      }
    },
    {
      id: 'shield', title: 'Shield the site with the patrol car',
      check(ctx, st) {
        const q = shieldPoints(ctx.x, ctx.z, ctx.heading), stands = Math.abs(ctx.speed) < 0.4;
        st.stand = stands && q.good ? (st.stand || 0) + ctx.dt : 0;
        const done = st.stand > 0.5;
        if (done) { st.shield = q.points; st.game.events.push({ kind: 'shield', pts: q.points }); }
        const p = onRoad(SHIELD.u, -LANE);
        return { done, fail: late(ctx), progress: null, text: q.u < SHIELD.from ? 'Past the motorbike, in the open lane' : q.good ? 'Stop here' : 'Into the closed lane, across it', target: { x: p.x, z: p.z, r: 6, style: 'hazard' }, hint: q.u > SHIELD.to ? 'Too far up: back to the site' : 'Slanted across the lane is best' };
      }
    },
    {
      id: 'signs', title: 'Set out triangles and cones', allowModes: ['person'],
      check(ctx, st) {
        const g = st.game, n = g.placed.filter(Boolean).length;
        return { done: g.placed.every(Boolean), fail: late(ctx), progress: n / SPOTS.length, text: msg('{n} of {m} set out', '{n} von {m} aufgestellt', { n, m: SPOTS.length }), target: null, hint: !g.warned.up && !g.warned.down ? 'The triangles first: which side comes round a blind bend?' : !g.warned.up ? 'Nobody warns those from Davos yet!' : !g.warned.down ? 'Nobody warns those from the pass yet!' : null };
      }
    },
    {
      id: 'traffic', title: 'Two directions, one lane', allowModes: ['person'],
      check(ctx, st) { const g = st.game; return { done: g.done, fail: late(ctx), progress: clamp(g.t / KAPO.shiftS, 0, 1), text: msg('{n} cars by · x{m}', '{n} Autos durch · x{m}', { n: g.passed, m: g.mult }), target: null, hint: kapoHint(g) }; }
    }
  ],
  summary(st) {
    const g = st.game;
    return [
      msg('There in {t} s · shield {s} points', 'Nach {t} s vor Ort · Absicherung mit dem Wagen {s} Punkte', { t: Math.round(st.driveS), s: st.shield }),
      msg('Site secured in {t} s, {n} emergency stops', (p) => `In ${p.t} s abgesichert, ${p.n} ${p.n === 1 ? 'Vollbremsung' : 'Vollbremsungen'}`, { t: Math.round(g.setS), n: g.screech }),
      msg('{n} cars by, best run x{m}', '{n} Autos durch, beste Serie x{m}', { n: g.passed, m: g.best })
    ];
  }
};

export const TOEFF_MISSIONS = [TOEFF_MISSION, TOEFF_POLIZEI_MISSION];
