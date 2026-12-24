import {
  AVA, FIELD, LAWINE_MISSION, PAD, PICKUPS, REGA_MISSION, RESCUE, ROUGH, SPOTS, WINCH, alongSlope, choose, createHold, createWinch, edgeOf, holdAt, onField, setOut, spotOf, stepHold, stepSearch, stepWinch, swingOf
} from '../../js/missions-data-rega.js';
import { groundHeight } from '../../js/terrain.js';

// Players for the two missions of the Rega, to try the rules and set the medals: `skill` 0..1

const DT = 1 / 60;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
export const mulberry = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const slopeAt = (x, z, d = 3.2) => Math.atan(Math.hypot(groundHeight(x + d, z) - groundHeight(x - d, z), groundHeight(x, z + d) - groundHeight(x, z - d)) / (2 * d)) * 57.3;

/** A simple pilot in the game's own helicopter (js/controllers.js updateHelicopter) */
export class Pilot {
  constructor(at, skill) { Object.assign(this, { x: at.x, z: at.z, heading: at.heading, speed: 0, vs: 0, y: groundHeight(at.x, at.z) + (at.onGround ? 0.25 : 60), skill }); }
  get agl() { return this.y - groundHeight(this.x, this.z); }
  /** Towards (to), `agl` m over the ground there or at `y` */
  fly(to, { agl = 60, y = null, gentle = false, most = 69 } = {}) {
    const d = Math.hypot(to.x - this.x, to.z - this.z), k = 1.2 + this.skill, e = wrap(Math.atan2(to.x - this.x, to.z - this.z) - this.heading);
    const want = Math.min(most, d > 220 ? 69 : d * 0.42), push = this.speed < want - 1 ? 1 : this.speed > want + 3 ? -1 : 0, soft = gentle ? 0.6 : 1;
    if (push) this.speed = clamp(this.speed + push * 24 * soft * DT, -20, 69.4); else this.speed *= 1 - DT * (gentle ? 0.5 : 1.8);
    const turn = d > 4 ? clamp(e * k, -1, 1) : 0;
    this.heading += clamp(turn, gentle ? -0.4 : -1, gentle ? 0.4 : 1) * 1.45 * DT;
    const ahead = Math.max(groundHeight(this.x, this.z), groundHeight(this.x + Math.sin(this.heading) * this.speed * 3, this.z + Math.cos(this.heading) * this.speed * 3)), high = y ?? ahead + agl, h = high - this.y;
    const v = clamp(h * 1.1, agl < 1 ? -Math.min(12, 1 + 0.12 * this.agl + (1 - this.skill) * 3) : gentle ? -13 : -14, gentle ? 13 : 15);
    this.vs += clamp(v - this.vs, -22 * DT, 22 * DT);
    this.x += Math.sin(this.heading) * this.speed * DT; this.z += Math.cos(this.heading) * this.speed * DT;
    if (d < 3 && Math.abs(this.speed) < 1) this.speed *= 0.9;
    const floor = groundHeight(this.x, this.z) + 0.25;
    this.y += this.vs * DT; if (this.y <= floor) { this.y = floor; this.vs = Math.max(0, this.vs); }
    return d;
  }
  frame(t) { return { mode: 'helicopter', x: this.x, y: this.y, z: this.z, heading: this.heading, speed: this.speed, verticalSpeed: this.vs, agl: this.agl, slope: slopeAt(this.x, this.z), night: false, highBeam: false, dt: DT, t: t * 1000 }; }
}

/** One skid on the slope: what to press */
export function holdBot(h, skill = 1, rnd = Math.random) {
  let lag = 0, o = { fwd: 0, right: 0, up: 0 };
  return () => {
    if ((lag -= DT) > 0) return o;
    lag = 0.04 + 0.3 * (1 - skill) * (0.5 + rnd());
    const err = (1 - skill) * 1.1, b = -(h.b + h.vb * 0.5 + (rnd() - 0.5) * err) * 1.6, near = Math.abs(h.a) < 1.3 && Math.abs(h.b) < 1.2;
    const up = !h.on ? (near ? -0.55 : clamp((1.6 - h.y) * 0.8, -1, 1)) : clamp((h.p - 0.5 + (rnd() - 0.5) * err) * 5, -1, 1);
    return (o = { fwd: key(-(h.a + h.va * 0.5 + (rnd() - 0.5) * err) * 1.6), right: key(b) * h.side, up: key(up) });
  };
}
export function playRescue({ skill = 1, seed = 1 } = {}) {
  const m = REGA_MISSION, rnd = mulberry(seed), st = m.createState(rnd), g = st.game, h = new Pilot(m.start, skill), S = spotOf(g), up = S.fall + Math.PI;
  let i = 0, t = 0, view = null, bot = null, look = SPOTS.map((_, k) => k);
  // (a good one reads the signs from afar and goes to the right party, a poor one has to go round)
  look = look.sort((a, b) => (a === g.who ? -1 : b === g.who ? 1 : 0)); if (skill < 0.7) look.splice(skill < 0.35 ? 3 : 1, 0, look.shift());
  const crest = { x: 1820, z: 2120 }, slip = skill > 0.6;
  // home: over the crest high, then between the columns
  const way = slip ? [{ x: 1450, z: 2010 }, { x: 960, z: 1930 }, { x: 440, z: 1470 }, { x: -60, z: 1540 }, { x: -400, z: 1090 }] : [];
  let leg = 0, over = false;
  while (i < m.objectives.length && t < 780) {
    t += DT;
    const id = m.objectives[i].id;
    if (id === 'find') {
      if (h.x < 1700 && !over) h.fly(crest, { agl: 90, y: 1050 }); else { over = true; const s = SPOTS[look.find((k) => g.seen[k] >= 0) ?? g.who]; h.fly({ x: s.x + 30, z: s.z }, { agl: 45, most: 45 }); }
    } else if (id === 'out' || id === 'in') {
      if (!g.hold) {
        const d = h.fly({ x: S.x - Math.sin(up) * 9, z: S.z - Math.cos(up) * 9 }, { agl: 9, most: 40 });
        if (d < 4 && Math.abs(h.speed) < 3) { const stage = id === 'in' ? 1 : 0, two = alongSlope(S), good = two.slice().sort((a, b) => Math.cos(b - RESCUE.wind[stage].from) - Math.cos(a - RESCUE.wind[stage].from)); g.hold = createHold(S, good[skill > 0.45 ? 0 : 1], { x: h.x, z: h.z, h: 5 }, stage); bot = holdBot(g.hold, skill, rnd); }
      } else {
        stepHold(g.hold, DT, bot()); g.hold.events.length = 0;
        const p = holdAt(S, g.hold); h.x = p.x; h.z = p.z; h.heading = g.hold.heading; h.speed = h.vs = 0; h.y = groundHeight(h.x, h.z) + 1;
        if (g.hold.left) g.hold = null;
      }
    } else if (id === 'clear') h.fly({ x: S.x - Math.sin(up) * 260, z: S.z - Math.cos(up) * 260 }, { agl: 70, most: g.gone ? 15 : 69 });
    else if (slip && h.x > 1900 && h.y < 1080) h.fly({ x: 1700, z: h.z - 200 }, { y: 1130, gentle: true, most: 7 });
    else if (leg < way.length) { if (h.fly(way[leg], { agl: 150, y: leg ? null : 1110, gentle: true, most: 62 }) < 130) leg++; }
    else { const d = Math.hypot(PAD.x - h.x, PAD.z - h.z); h.fly(PAD, { agl: d < 4 && h.speed < 2 ? 0 : d > 300 ? 90 : 25, gentle: skill > 0.4 && d > 200 }); }
    const ctx = h.frame(t);
    m.update(ctx, st); g.events.length = 0;
    view = m.objectives[i].check(ctx, st);
    if (view.fail) return { score: 0, fail: view.fail, t };
    if (view.done) i++;
  }
  return { score: m.score(st), t, holds: g.holds, found: g.found, clear: g.clearPts, flight: g.flightPts, best: g.best, bumps: g.bumps, patient: g.patient, st, i, seen: g.seen };
}

/** The search on the debris: a walk across the wind, the dog sent ahead, the transceiver followed when it speaks */
export function searchBot(g, skill = 1, rnd = Math.random) {
  const me = { x: g.put.x, z: g.put.z, heading: 0 }, w = g.wind, l = Math.hypot(w.x, w.z), wx = w.x / l, wz = w.z / l;
  let k = 0, send = 0, tap = 0, wait = 0, still = 0;
  const lanes = [[38, 1], [22, -1], [4, 1], [-14, -1], [-28, 1], [-44, -1], [-54, 1], [-62, -1]];
  return () => {
    const inp = { send: false, work: false }, walk = (4.6 + 0.5 * skill) * (0.4 + 0.6 * skill), to = (p, near = 0.05) => { const dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz), s = Math.min(Math.max(0, d - near), walk * DT); if (d > 0.05) { me.x += (dx / d) * s; me.z += (dz / d) * s; me.heading = Math.atan2(dx, dz); } return d; };
    if ((wait -= DT) > 0) return [me, inp];
    const s = g.signal, open = g.people.filter((p) => p.found && !p.out);
    if (s && s.d < (skill > 0.5 ? 40 : 18)) { // down to the smallest number, then the probe
      const p = g.people[s.i], off = (1 - skill) * 1.3, goal = { x: p.x + off * Math.sin(seedOf(p)), z: p.z + off * Math.cos(seedOf(p)) };
      if (g.probe || to(goal) < 0.12) { still += DT; if (still > 0.5 + (1 - skill)) inp.work = true; if (g.probe && g.probe.n > 34) { me.x += 0.8; g.probe = null; } }
      else still = 0;
    } else if (open.length && (g.people.every((p) => p.found) || (skill > 0.5 && g.people.filter((p) => !p.found).length === 0))) {
      const p = open.sort((a, b) => a.order - b.order)[0];
      if (to(p, 1.2) < 1.6 && (tap -= DT) <= 0 && (skill < 0.3 || Math.abs(g.dig.c - 0.5) < AVA.dig.band * (1.4 - skill * 0.6))) { inp.work = true; tap = 0.36 + 0.4 * (1 - skill); }
    } else {
      const lane = lanes[k % lanes.length], goal = onField(lane[0] + 6 * (Math.floor(k / lanes.length) % 3), lane[1] * (13 - 4 * (Math.floor(k / lanes.length) % 3)));
      if (g.seen) { const a = k * 1.9, r = 4 + (k % 3) * 4; goal.x = g.seen.x + Math.sin(a) * r; goal.z = g.seen.z + Math.cos(a) * r; }
      if (to(goal, 0.4) < 1) { k++; wait = 3 * (1 - skill); }
      if ((send -= DT) <= 0 && g.dog.mode === 'heel') { me.heading = Math.atan2(goal.x - me.x, goal.z - me.z); inp.send = rnd() < 0.3 + 0.7 * skill; send = 2.5 + 5 * (1 - skill); }
    }
    return [me, inp, wx, wz];
  };
}
const seedOf = (p) => p.yaw * 3 + p.i;
/** Keys are pressed or not */
const key = (v, dead = 0.3) => (Math.abs(v) < dead ? 0 : Math.sign(v));
export function winchBot(w, skill = 1, rnd = Math.random) {
  let lag = 0, o = { x: 0, z: 0, reel: 0 };
  return () => {
    if ((lag -= DT) > 0) return o;
    lag = 0.05 + 0.3 * (1 - skill) * (0.5 + rnd());
    const p = PICKUPS[w.n] || PICKUPS[1], up = w.stage === 'up', k = 0.16 + 0.1 * skill, e = (1 - skill) * 2.2, damp = 0.9 * skill;
    // (steer the hook, not the helicopter; follow the load to take the swing out)
    const ax = (up ? 0 : (p.x - w.x) * k + (rnd() - 0.5) * e) - w.vx * 0.3 + w.wx * w.L * damp * 0.12, az = (up ? 0 : (p.z - w.z) * k + (rnd() - 0.5) * e) - w.vz * 0.3 + w.wz * w.L * damp * 0.12, near = Math.hypot(w.x - p.x, w.z - p.z) < 6;
    const low = WINCH.h - 1.1;
    return (o = { x: key(ax), z: key(az), reel: up ? (swingOf(w) < 0.26 + 0.6 * (1 - skill) ? 1 : 0) : near ? clamp((w.L - low) * 1.2, -1, 1) : clamp((w.L - 9) * 0.6, -1, 1) });
  };
}
export function playLawine({ skill = 1, seed = 1 } = {}) {
  const m = LAWINE_MISSION, rnd = mulberry(seed), st = m.createState(rnd), g = st.game, h = new Pilot(m.start, skill);
  const spot = skill > 0.6 ? onField(68, 6) : skill > 0.3 ? onField(92, -20) : onField(120, 20), log = {};
  let i = 0, t = 0, view = null, bot = null, mode = 'helicopter', me = null, wait = 0;
  while (i < m.objectives.length && t < 780) {
    t += DT;
    const id = m.objectives[i].id;
    if (id === 'fly') h.fly(spot, { agl: 55 });
    else if (id === 'drop') { const d = Math.hypot(spot.x - h.x, spot.z - h.z); h.fly(spot, { agl: d < 4 && Math.abs(h.speed) < 2 ? 0 : 22 }); }
    else if (id === 'search') {
      if (!bot) { mode = 'person'; setOut(g, h.x, h.z); bot = searchBot(g, skill, rnd); log.search = t; }
      const [who, inp] = bot(); me = who; stepSearch(g, DT, me, inp);
    } else if (id === 'choose') { log.choose ??= t; if ((wait += DT) > 3 + 4 * (1 - skill)) { wait = 0; choose(g, rnd() < 0.25 + 0.75 * skill ? g.best[g.picks.length] : g.best[3 - g.picks.length]); } }
    else if (id === 'winch') { if (!g.winch) { log.winch = t; mode = 'helicopter'; g.winch = createWinch(); bot = winchBot(g.winch, skill, rnd); } stepWinch(g.winch, DT, bot(), g.wind); g.winch.events.length = 0; }
    else { log.home ??= t; const d = Math.hypot(PAD.x - h.x, PAD.z - h.z); h.fly(PAD, { agl: d < 4 && h.speed < 2 ? 0 : d > 300 ? 90 : 25 }); }
    const ctx = mode === 'helicopter' ? h.frame(t) : { mode, x: me.x, y: 0, z: me.z, heading: me.heading, speed: 1, verticalSpeed: 0, agl: 0, dt: DT, t: t * 1000 };
    m.update(ctx, st); g.events.length = 0;
    view = m.objectives[i].check(ctx, st);
    if (view.fail) return { score: 0, fail: view.fail, t };
    if (view.done) i++;
  }
  return { score: m.score(st), t, log, put: g.putPts, people: g.people.map((p) => `${p.kind}:${p.by}@${p.minute.toFixed(0)}/${p.strokes}`), pick: g.pickPts, winch: g.winch?.got, st, i, edge: edgeOf(spot.x, spot.z), slope: slopeAt(spot.x, spot.z) };
}
export { FIELD, ROUGH };
