import { CARE_TASKS, CARE, KAPO, REGA, SPITAL_PAD, SPOTS, STOPS, TOEFF_MISSION, TOEFF_POLIZEI_MISSION, CRASH, onRoad, pullBand, queueOf, stepCare, stepCarry, stepKapo, stepPlace, shieldPoints } from '../../js/missions-data-toeff.js';

// Players for the motorbike crash, to try the rules and set the medals: `skill` 0..1

const DT = 1 / 60;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const mulberry = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** The care with hands of `skill`: what to press now */
export function careBot(g, skill = 1, rnd = Math.random) {
  let lag = 0, x = 0, hold = false, off = null;
  return () => {
    const task = CARE_TASKS[g.task];
    if (task === 'helmet') { if ((lag -= DT) <= 0) { lag = 0.05 + 0.28 * (1 - skill); x = clamp((g.a + g.v * (0.15 + 0.35 * skill)) * 4, -1, 1); } return { x, hold: false }; }
    if (task === 'splint') { if ((lag -= DT) <= 0) { lag = 0.05 + 0.25 * (1 - skill); hold = g.f < pullBand(g.t) + (rnd() - 0.5) * 0.25 * (1 - skill); } return { x: 0, hold }; }
    if (g.t <= 0.02 || off === null) off = (rnd() - 0.5) * (0.1 + 0.6 * (1 - skill));
    return { x: 0, hold: g.wait <= 0 && g.t > 3 * CARE.lift.beat + off && g.t < 3 * CARE.lift.beat + off + 0.1 };
  };
}
/** The whole of the Rega's mission: flown by a simple pilot with the game's own helicopter (js/controllers.js updateHelicopter) */
export function playRega({ skill = 1, seed = 1 } = {}) {
  const m = TOEFF_MISSION, st = m.createState(), rnd = mulberry(seed), g = st.game;
  const h = { x: m.start.x, z: m.start.z, heading: m.start.heading, speed: 0, vs: 0, agl: 40 };
  let mode = 'helicopter', px = 0, pz = 0, i = 0, t = 0, view = null, bot = null;
  const pad = onRoad(32 + (1 - skill) * 40, -6 + (1 - skill) * 14);
  const fly = (to, high, heading = null) => {
    const d = Math.hypot(to.x - h.x, to.z - h.z), steer = (a) => { let e = a - h.heading; e -= Math.round(e / 6.2832) * 6.2832; return clamp(e * (1.2 + skill), -1, 1); };
    const calm = g.call && skill > 0.4, want = d > 220 ? 69 : clamp(d * 0.42, 0, 69), yaw = d > 4 ? steer(Math.atan2(to.x - h.x, to.z - h.z)) : heading === null ? 0 : steer(heading);
    const k = calm ? (h.speed > 60 ? 1 : 0.2) : h.speed < want - 1 ? 1 : h.speed > want + 3 ? -1 : 0;
    if (k) h.speed = clamp(h.speed + k * 24 * DT, -20, 69.4); else h.speed *= 1 - DT * 1.8;
    if (!(calm && g.call.warn < 1)) h.heading += yaw * 1.45 * DT;
    const wantV = calm ? 0 : clamp((high - h.agl) * 1.1, -(high < 1 ? 1 + 0.12 * h.agl + (1 - skill) * 3.2 : 12), 12);
    h.vs += clamp(wantV - h.vs, -22 * DT, 22 * DT);
    h.x += Math.sin(h.heading) * h.speed * DT; h.z += Math.cos(h.heading) * h.speed * DT; h.agl = Math.max(0.25, h.agl + h.vs * DT);
    if (h.agl <= 0.25) h.vs = Math.max(0, h.vs);
  };
  while (i < m.objectives.length && t < 780) {
    t += DT;
    const id = m.objectives[i].id;
    if (id === 'fly') fly(pad, 60);
    else if (id === 'land') { const d = Math.hypot(pad.x - h.x, pad.z - h.z); fly(pad, d < 4 && h.speed < 2 ? 0 : 25, skill > 0.6 ? REGA.wind.from : null); if (d < 3 && Math.abs(h.speed) < 1) h.speed *= 0.9; }
    else if (id === 'reach') { if (mode !== 'person') { mode = 'person'; px = h.x + 3; pz = h.z; } const d = Math.hypot(CRASH.patient.x - px, CRASH.patient.z - pz); px += ((CRASH.patient.x - px) / d) * (4 + 3.5 * skill) * DT; pz += ((CRASH.patient.z - pz) / d) * (4 + 3.5 * skill) * DT; }
    else if (id === 'care') { bot ??= careBot(g.care, skill, rnd); stepCare(g.care, DT, bot()); g.care.events.length = 0; }
    else if (id === 'carry') {
      g.carry ??= { v: 0, h: Math.atan2(h.x - px, h.z - pz), rough: 0, sway: 0 };
      stepCarry(g.carry, DT, { go: g.carry.v < REGA.walk.easy * (1 + 0.35 * (1 - skill)) ? 1 : 0.7, turn: 0 }); g.patient -= g.carry.sway * REGA.roughRate * 0.25 * DT;
      px += Math.sin(g.carry.h) * g.carry.v * DT; pz += Math.cos(g.carry.h) * g.carry.v * DT;
    } else { mode = 'helicopter'; const d = Math.hypot(SPITAL_PAD.x - h.x, SPITAL_PAD.z - h.z); fly(SPITAL_PAD, d < 4 && h.speed < 2 ? 0 : d > 300 ? 90 : 25); if (d < 3 && Math.abs(h.speed) < 1) h.speed *= 0.9; }
    const ctx = mode === 'helicopter' ? { mode, x: h.x, z: h.z, heading: h.heading, speed: h.speed, verticalSpeed: h.vs, agl: h.agl, slope: 3, dt: DT, t: t * 1000 } : { mode, x: px, z: pz, heading: 0, speed: 1, verticalSpeed: 0, agl: 0, dt: DT, t: t * 1000 };
    m.update(ctx, st); g.events.length = 0;
    view = m.objectives[i].check(ctx, st);
    if (view.fail) return { score: 0, fail: view.fail, t };
    if (view.done) i++;
  }
  return { score: m.score(st), t, patient: g.patient, landing: g.lp, care: g.care.got, calls: g.calls, washed: g.washed, st, view, i };
}

/** Who lets which side go: a brain for the one lane */
export function kapoBot(g, skill = 1, rnd = Math.random) {
  let wait = 0, since = 0, goal = null;
  return () => {
    const inp = {};
    since += DT;
    if (g.film && !g.film.whistled && g.film.film < KAPO.filmS - (0.4 + 2.5 * (1 - skill))) inp.whistle = true;
    if ((wait -= DT) > 0) return inp;
    wait = 0.15 + 1.4 * (1 - skill) * rnd();
    const near = () => skill * 9; // (a good one opens while the last car is still leaving)
    const up = queueOf(g, 'up'), down = queueOf(g, 'down'), shut = (g.rega === 'inbound' && g.t > KAPO.rega.cross - 8 - 6 * (1 - skill)) || g.rega === 'down' || g.rega === 'cross', doc = g.doctor && !g.doctor.there;
    if (skill > 0.25 && shut) goal = null;
    else if (doc && skill > 0.35) goal = 'up';
    else if (goal === null) goal = up >= down ? 'up' : 'down';
    else { const other = goal === 'up' ? 'down' : 'up', mine = goal === 'up' ? up : down, theirs = goal === 'up' ? down : up; if ((theirs >= 2 + 2 * skill && since > 9) || (mine === 0 && theirs > 0 && since > 6) || since > 20 && theirs) { goal = other; since = 0; } }
    for (const s of ['up', 'down']) {
      if (g.go[s] && s !== goal) { inp[s] = true; return inp; }
if (!g.go[s] && s === goal && !g.cars.some((c) => c.dir !== s && (s === 'up' ? c.u > KAPO.zone[0] + near() && c.u < STOPS.down - 2 : c.u < KAPO.zone[1] - near() && c.u > STOPS.up + 2) && (skill > 0.3 || rnd() < 0.4))) { inp[s] = true; return inp; }
    }
    return inp;
  };
}
/** The whole of the patrol's: the drive by its time, then the site */
export function playKapo({ skill = 1, seed = 1 } = {}) {
  const m = TOEFF_POLIZEI_MISSION, st = m.createState(), g = st.game, rnd = mulberry(seed);
  st.driveS = 104 + 70 * (1 - skill) + 8 * rnd(); st.crashes = Math.round((1 - skill) * 3 * rnd());
  const p = onRoad(24, skill > 0.4 ? -2.3 : -2.3); st.shield = shieldPoints(p.x, p.z, p.yaw + 0.6 * skill).points;
  g.on = true;
  const order = skill > 0.5 ? [0, 5, 6, 7, 4, 3, 2, 1] : [2, 3, 4, 5, 6, 7, 1, 0];
  let x = p.x, z = p.z, t = 0;
  if (skill > 0.5) order.splice(0, 8, 0, 7, 6, 5, 4, 3, 2, 1);
  while (!g.placed.every(Boolean) && t < 300) {
    t += DT;
    const k = order.find((i) => !g.placed[i]), s = SPOTS[k], d = Math.hypot(s.x - x, s.z - z), v = 4.5 + 3.2 * skill;
    if (d > 1.2) { x += ((s.x - x) / d) * v * DT; z += ((s.z - z) / d) * v * DT; }
    stepKapo(g, DT); stepPlace(g, DT, { x, z });
  }
  g.work = true;
  const bot = kapoBot(g, skill, rnd);
  while (!g.done && t < 600) { t += DT; stepKapo(g, DT, bot()); g.events.length = 0; }
  return { score: m.score(st), passed: g.passed, best: g.best, standoffs: g.standoffs, honks: g.honks, danger: g.danger, screech: g.screech, films: g.filmed, setS: g.setS, clean: g.regaClean, doc: g.doctor?.held, st };
}
