// js/missions-data-care.js
// A gentle job (js/missions-data.js spreads CARE_MISSIONS into MISSIONS; js/missions-care.js has their runtime). Like
// js/missions-data.js: no three.js and no DOM in here, so that tests/missions-care.test.mjs drives them with synthetic frames.
//
//  - cast-spital: the plaster room of the Spital Davos, Promenade 4 (OSM w93469657; the door from the federal address point,
//    LV95 2781383.5 / 1184587.1, on the courtyard side). Three skiers the Rega flew in: read the X-ray, set the angle, pad,
//    wet, wrap, smooth, sign. Scored: above all the evenness of the wrap, and the time.
// The world frame is js/davos-frame.js: x = E − 2782500, z = 1185500 − N; heading = atan2(dx, dz) (0: +z, south).
import { seededRandom } from './missions-data-resort.js';
import { msg } from './messages.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(m))} m`);
const fmtClock = (s) => { const v = Math.max(0, Math.ceil(s)); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; };
/** The cast's pop when it is wrapped (js/missions-care.js) */
export const wrappedText = (gaps, lumps) => msg('{g} gaps · {l} lumps', '{g} Lücken · {l} Klumpen', { g: gaps, l: lumps });
/** The pop of a patient done: the name and the points */
export const patientDoneText = (name, pts) => msg('{name}: {pts} pts', '{name}: {pts} Pkt.', { name, pts });
const headingTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

// =====================================================================================================================
// A plaster cast at the Spital Davos
// =====================================================================================================================
const CAST_DOOR = { x: -1116.5, z: 907.5, r: 2.6 };
const CAST_START = { x: -1172, z: 878 };
export const SPITAL = { door: CAST_DOOR, start: { ...CAST_START, heading: headingTo(CAST_START, CAST_DOOR) } };

export const CAST_STAGES = ['xray', 'angle', 'pad', 'wet', 'wrap', 'smooth', 'sign'];
export const CAST = {
  cells: 24, // the cast's length in cells
  pace: [1, 1.25, 1.55], // each patient quicker than the one before
  limit: [80, 65, 52], // s: inside this the patient's time bonus counts down from full to none
  angle: { short: { min: 60, max: 120, target: 90 }, long: { min: 0, max: 45, target: 20 }, rate: 28, tolerance: 15 },
  pad: { width: 0.14, rate: 5, need: 0.9, lump: 2.6 },
  wet: { centre: 4, half: 0.9, fall: 1.5, overflow: 3 },
  wrap: { width: 0.16, speed: 0.2, gap: 1.2, lump: 3, accel: 0.9, friction: 2, vmax: 0.8 },
  smooth: { set: 10, width: 0.2, rate: 7, accel: 3, vmax: 1.4 },
  points: { xray: 40, wrongLeg: 20, wrongLength: 15, angle: 30, pad: 20, wet: 30, wrap: 80, smooth: 40, sign: 5, quick: 15 },
  medals: { gold: 620, silver: 460, bronze: 260 }
};
export const CAST_PATIENTS = [
  { name: 'Herr Buol', from: 'the Parsenn, red run', quip: 'The Rega pilot says hello. Lovely view from up there, by the way.' },
  { name: 'Frau Meisser', from: 'the Jakobshorn, a mogul', quip: 'Will it match my ski suit? No? Then sign it nicely.' },
  { name: 'Herr Flury', from: 'the Pischa, the beginners’ slope', quip: 'It was the snow’s fault. Write that on the cast.' }
];

const newCell = () => ({ pad: 0, layers: 0, smooth: 0 });

function castPatient(g, i) {
  const base = CAST_PATIENTS[i];
  const long = g.rand() < 0.5; // short: broken by the ankle; long: up by the knee
  const a = CAST.angle[long ? 'long' : 'short'];
  const off = (10 + g.rand() * 12) * (g.rand() < 0.5 ? -1 : 1);
  return {
    ...base, i, leg: g.rand() < 0.5 ? 'left' : 'right', length: long ? 'long' : 'short', at: long ? 0.2 + g.rand() * 0.12 : 0.74 + g.rand() * 0.12,
    pace: CAST.pace[i], stage: 'xray', pickedLeg: null, wrongLeg: 0, wrongLength: 0,
    angle: clamp(a.target + off, a.min, a.max), angleErr: null,
    cells: Array.from({ length: CAST.cells }, newCell), u: 0, v: 0, contact: false, pass: 0,
    wet: 0, wetting: false, wetErr: null, set: 0, ink: 0, t: 0, parts: null, points: 0
  };
}

export function createCastGame(seed = 7) {
  const g = { rand: seededRandom(seed), t: 0, done: false, score: 0, i: 0, patient: null, patients: [], last: null, events: [] };
  g.patient = castPatient(g, 0);
  return g;
}

const nextStage = (g, p) => {
  p.stage = CAST_STAGES[CAST_STAGES.indexOf(p.stage) + 1];
  p.u = 0; p.v = 0; p.contact = false;
  g.events.push({ kind: 'stage', stage: p.stage });
};

/** The X-ray: which leg */
export function castPickLeg(g, leg) {
  const p = g.patient;
  if (g.done || p.stage !== 'xray' || p.pickedLeg) return false;
  if (leg !== p.leg) { p.wrongLeg++; g.events.push({ kind: 'wrong-leg' }); return false; }
  p.pickedLeg = leg;
  g.events.push({ kind: 'right-leg' });
  return true;
}
/** The X-ray: how long a cast */
export function castPickLength(g, length) {
  const p = g.patient;
  if (g.done || p.stage !== 'xray' || !p.pickedLeg) return false;
  if (length !== p.length) { p.wrongLength++; g.events.push({ kind: 'wrong-length' }); return false; }
  nextStage(g, p);
  return true;
}
/** Space or the button: the angle is set, or the name is on the cast */
export function castConfirm(g) {
  const p = g.patient;
  if (g.done) return false;
  if (p.stage === 'angle') {
    p.angleErr = Math.abs(p.angle - CAST.angle[p.length].target);
    g.events.push({ kind: 'angle', err: p.angleErr });
    nextStage(g, p);
    return true;
  }
  if (p.stage === 'sign') { castFinishPatient(g); return true; }
  return false;
}
/** A stroke of the pen on the cast (its length in canvas units) */
export function castInk(g, length) {
  if (!g.done && g.patient.stage === 'sign') g.patient.ink += length;
}

function moveTool(p, input, dt, accel, friction, vmax) {
  if (input.u != null) {
    const v = (input.u - p.u) / Math.max(dt, 1e-3);
    p.v += (v - p.v) * Math.min(1, dt / 0.08);
    p.u = clamp(input.u, 0, 1);
    p.contact = true;
    return;
  }
  if (input.push) { p.v = clamp(p.v + input.push * accel * dt, -vmax, vmax); p.contact = true; } else {
    p.v -= Math.sign(p.v) * Math.min(Math.abs(p.v), friction * dt);
    p.contact = Math.abs(p.v) > 0.03;
  }
  p.u = clamp(p.u + p.v * dt, 0, 1);
}

/** The bandage: the cells with a gap in them, with a lump; the cotton wool: the share laid */
export const castGaps = (p) => p.cells.filter((c) => c.layers < CAST.wrap.gap).length;
export const castLumps = (p) => p.cells.filter((c) => c.layers > CAST.wrap.lump).length;
export const padShare = (p) => p.cells.filter((c) => c.pad >= 1).length / p.cells.length;
/** The speed (cast lengths a second) at which one pass lays one even layer */
export const wrapSpeed = (p) => CAST.wrap.speed * p.pace;
/** The seconds in the bucket */
export const wetWindow = (p) => { const c = CAST.wet.centre / p.pace, h = CAST.wet.half / p.pace; return [c - h, c + h]; };
export const setSeconds = (p) => CAST.smooth.set / p.pace;

/** How even the wrap is: 1 for two layers everywhere */
export function wrapEvenness(p) {
  let dev = 0;
  for (const c of p.cells) dev += Math.abs(c.layers - 2);
  return clamp(1 - dev / p.cells.length, 0, 1);
}

function wetOut(g, p) {
  const [lo, hi] = wetWindow(p);
  p.wetErr = p.wet < lo ? lo - p.wet : p.wet > hi ? p.wet - hi : 0;
  g.events.push({ kind: 'wet', err: p.wetErr, soggy: p.wet > hi });
  nextStage(g, p);
}

/** The time goes on. input: { u: the finger on the cast (0-1) or null, push: -1 | 0 | 1, adjust: -1 | 0 | 1, hold: the bandage in the bucket } */
export function castStep(g, input = {}, dt = 0) {
  if (g.done || dt <= 0) return g;
  g.t += dt;
  const p = g.patient;
  p.t += dt;
  if (p.stage === 'angle') {
    const a = CAST.angle[p.length];
    if (input.u != null) p.angle = a.min + (a.max - a.min) * clamp(input.u, 0, 1);
    else if (input.adjust) p.angle = clamp(p.angle + input.adjust * CAST.angle.rate * dt, a.min, a.max);
  } else if (p.stage === 'pad') {
    const P = CAST.pad, before = p.u;
    moveTool(p, input, dt, 1.2, 3, 0.9);
    if (p.contact && p.u !== before) {
      for (let i = 0; i < p.cells.length; i++) if (Math.abs((i + 0.5) / p.cells.length - p.u) <= P.width / 2) p.cells[i].pad += P.rate * dt;
    }
    if (input.u == null && p.u >= 0.995 && padShare(p) < P.need) { p.u = 0; p.v = 0; } // (the keys: again from the toes)
    if (padShare(p) >= P.need) nextStage(g, p);
  } else if (p.stage === 'wet') {
    if (input.hold) { p.wetting = true; p.wet += dt; }
    if (p.wetting && (!input.hold || p.wet > wetWindow(p)[1] + CAST.wet.overflow)) wetOut(g, p);
  } else if (p.stage === 'wrap') {
    const W = CAST.wrap, rate = wrapSpeed(p) / W.width;
    moveTool(p, input, dt, W.accel, W.friction, W.vmax);
    if (p.contact) for (let i = 0; i < p.cells.length; i++) if (Math.abs((i + 0.5) / p.cells.length - p.u) <= W.width / 2) p.cells[i].layers += rate * dt;
    if (p.pass === 0 && p.u >= 0.99) { p.pass = 1; p.v = 0; g.events.push({ kind: 'turn' }); }
    else if (p.pass === 1 && p.u <= 0.01) {
      g.events.push({ kind: 'wrapped', gaps: castGaps(p), lumps: castLumps(p) });
      nextStage(g, p);
    }
  } else if (p.stage === 'smooth') {
    const S = CAST.smooth;
    p.set = Math.min(1, p.set + dt / setSeconds(p));
    if (input.u == null && input.push) {
      // (the keys: the hand goes up and down the cast by itself while the key is held)
      p.dir = p.dir || 1;
      if (p.u >= 0.995) p.dir = -1; else if (p.u <= 0.005) p.dir = 1;
      moveTool(p, { push: p.dir }, dt, S.accel, S.accel, S.vmax);
    } else moveTool(p, input, dt, S.accel, S.accel, S.vmax);
    const move = Math.abs(p.v);
    if (p.contact && move > 0.05) {
      for (let i = 0; i < p.cells.length; i++) if (Math.abs((i + 0.5) / p.cells.length - p.u) <= S.width / 2) p.cells[i].smooth = Math.min(1, p.cells[i].smooth + S.rate * Math.min(move, 1) * dt);
    }
    const all = p.cells.every((c) => c.smooth >= 0.99);
    if (all || p.set >= 1) { g.events.push({ kind: all ? 'smoothed' : 'hardened' }); nextStage(g, p); }
  }
  return g;
}

/** A patient's points */
export function castQuality(p) {
  const P = CAST.points;
  const xray = Math.max(0, P.xray - p.wrongLeg * P.wrongLeg - p.wrongLength * P.wrongLength);
  const angle = P.angle * clamp(1 - (p.angleErr ?? CAST.angle.tolerance) / CAST.angle.tolerance, 0, 1);
  const lumpsOfPad = p.cells.filter((c) => c.pad > CAST.pad.lump).length;
  const pad = clamp(P.pad * padShare(p) - lumpsOfPad * 0.5, 0, P.pad);
  const wet = P.wet * clamp(1 - (p.wetErr ?? CAST.wet.fall) / CAST.wet.fall, 0, 1);
  const wrap = P.wrap * wrapEvenness(p);
  const smooth = P.smooth * (p.cells.reduce((a, c) => a + c.smooth, 0) / p.cells.length);
  const sign = p.ink > 0 ? P.sign : 0;
  const limit = CAST.limit[p.i];
  const quick = P.quick * clamp((1 - p.t / limit) * 2, 0, 1); // (full up to half the limit)
  const total = xray + angle + pad + wet + wrap + smooth + sign + quick;
  return { xray, angle: Math.round(angle), pad: Math.round(pad), wet: Math.round(wet), wrap: Math.round(wrap), smooth: Math.round(smooth), sign, quick: Math.round(quick), gaps: castGaps(p), lumps: castLumps(p), total: Math.round(total) };
}

function castFinishPatient(g) {
  const p = g.patient;
  p.stage = 'done';
  p.parts = castQuality(p);
  p.points = p.parts.total;
  g.score += p.points;
  g.patients.push(p);
  g.last = { name: p.name, quip: p.quip, points: p.points, parts: p.parts, at: g.t };
  g.events.push({ kind: 'patient', points: p.points });
  g.i++;
  if (g.i >= CAST_PATIENTS.length) { g.done = true; return; }
  g.patient = castPatient(g, g.i);
}

export const CAST_MISSION = {
  id: 'cast-spital',
  title: 'A plaster cast at the Spital',
  intro: 'A busy day in the plaster room of the Spital Davos: the Rega keeps flying skiers in from the pistes, and you are the plaster technician. Walk to the door on the courtyard side. Then, for three patients, each quicker than the last: read the X-ray and pick the leg and the length of the cast (keys 1 and 2 or tap). Set the angle (A/D or drag, Space to fix it). Pad with cotton wool, then hold the bandage in the bucket for the right time (hold Space or the bucket). Wrap up the leg and back down in even turns (hold D or drag in the green pace): too fast leaves gaps, too slow makes lumps. Smooth it before the plaster sets, then sign the cast. An even cast and a quick job make the score.',
  mode: 'person',
  season: 'winter',
  time: 'midday',
  features: ['castRoom'],
  scoreMode: true,
  medals: CAST.medals,
  colour: '#c8423b',
  icon: 'cast',
  finish: 'Three skiers in neat white casts, three signatures, and the Rega is already on its way back with the next one.',
  start: { ...SPITAL.start },
  props: [],
  createState() { return { room: null }; },
  score: (state) => state.room?.score ?? 0,
  summary(state) {
    const g = state.room;
    return g ? [msg('{n} casts · {rest} · {g} gaps · {l} lumps', (q) => `${q.n} Gipse · ${q.list || 'kein Gips fertig'} · ${q.g} Lücken · ${q.l} Klumpen`,
      { n: g.patients.length, rest: g.patients.map((p) => p.points).join(' · ') || 'no cast finished', list: g.patients.map((p) => p.points).join(' · '), g: g.patients.reduce((a, p) => a + p.parts.gaps, 0), l: g.patients.reduce((a, p) => a + p.parts.lumps, 0) })] : [];
  },
  objectives: [
    {
      id: 'enter',
      title: 'Go into the Spital Davos',
      check(ctx) {
        const d = Math.hypot(ctx.x - CAST_DOOR.x, ctx.z - CAST_DOOR.z);
        return { done: d < CAST_DOOR.r, progress: null, text: msg('{d} to the Spital Davos', '{d} bis zum Spital Davos', { d: fmtDist(d) }), target: { ...CAST_DOOR, style: 'plain' }, hint: null };
      }
    },
    {
      id: 'room',
      title: 'Plaster three legs',
      check(ctx, state) {
        const g = state.room;
        if (!g) return { done: false, progress: 0, text: 'Mixing the plaster …', target: null, hint: null };
        return { done: g.done, progress: g.i / CAST_PATIENTS.length, text: msg('Patient {n} of {of} · {pts} pts · {clock}', 'Patient {n} von {of} · {pts} Pkt. · {clock}', { n: Math.min(g.i + 1, CAST_PATIENTS.length), of: CAST_PATIENTS.length, pts: g.score, clock: fmtClock(g.t) }), target: null, hint: null };
      }
    }
  ]
};

export const CARE_MISSIONS = [CAST_MISSION];
