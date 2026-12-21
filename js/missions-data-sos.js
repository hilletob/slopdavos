import { SKI_PISTES } from './ski-pistes-data.js';
import { msg } from './messages.js';
import { createRider, stepRider, riderSpeed, travelHeading, pointAt, SKI_PARAMS, SNOW_GRAVITY } from './missions-data-snow.js';

// js/missions-data-sos.js
// The piste rescue on the Jakobshorn (js/missions-data.js spreads SOS_MISSIONS into MISSIONS; js/missions-sos.js has the
// runtime: the SOS post, the casualty's scene, the rescue sledge and the patroller between its shafts, the hand-over at
// the Jschalp, the patient's meter). Like the other packages: no three.js and no DOM in here, so that
// tests/missions-sos.test.mjs drives the sledge with a bot down the real terrain.
//
//   sos-jakobshorn  A patroller of the SOS, the Pisten- und Rettungsdienst, on duty at the summit (2590 m). The radio:
//                   a skier down on the red Bräma run, a leg that will not carry. On skis from the summit station along
//                   the ridge track and down the black Nord run (piste 5), over the Bräma's flat top (piste 2) to the
//                   crossed skis planted in the snow above the casualty, as on every piste. First aid, the leg splinted,
//                   the casualty bedded and strapped in the rescue sledge a colleague has brought. Then the descent: the
//                   patroller skis in front between the shafts in a snow plough, 120 kg of sledge and patient pushing
//                   from behind, down the rest of the Bräma and the last pitch of the Traverse (piste 4) to the Jschalp
//                   (the Jakobshornbahn's middle station), where the cable car's crew takes the patient down to the
//                   ambulance at Bolgen.
//
// The way is OpenStreetMap's (js/ski-pistes-data.js): w40383531 and w97419649 "Jakobshorn Nord", w1498176784 and
// w1013440501 "Bräma (rot)", w29263244 "Traverse", left 30 m before its end for the level shelf behind the
// Jschalp's buildings. 2.4 km and 630 m of drop in all; the casualty lies 200 m down the Bräma's red part.
//
// The skier is js/missions-data-snow.js's rider (stepRider; js/missions-snow.js's `skis` feature steps it and draws it).
// With the sledge it is the same rider with a sledge's numbers (SOS_TOW_PARAMS: heavy, slow to turn, the plough and the
// sledge's brake chain for a brake) and its keys read another way (towInput): hands off, the patroller holds a plough
// that keeps a walking pace of ~30 km/h; W opens the plough and lets the sledge run, S digs the edges in. The sledge
// itself is a trailer on the shafts (stepTow: dragged by its hitch, it cuts the corners and swings out behind), and what
// it goes through is what the patient feels (comfortStep): the speed over 45 km/h, the knolls taken too fast (the
// sledge's pitch changing under it: v · dθ/dt), a jump's landing, a turn too sharp, the deep snow beside the piste, a
// skier run into. Comfort starts at 100; every point lost adds half a second to the time (state.penaltyMs, as the
// slalom's missed gates), and at nought the run is over: the Rega has to come.

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrapPi = (a) => { a %= TAU; if (a > Math.PI) a -= TAU; else if (a < -Math.PI) a += TAU; return a; };
const nearAngle = (a, ref) => a - Math.round((a - ref) / TAU) * TAU;
const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(m))} m`);

// --- The way -----------------------------------------------------------------------------------------------------------
export const SOS_RUNS = ['w40383531', 'w97419649', 'w1498176784', 'w1013440501', 'w29263244'];
export const SOS_CASUALTY_RUN = 'w1013440501'; // the Bräma's red part
// (the same way by hand, should a run go missing from the data: the runs' corner points)
const SOS_FALLBACK = [
  1567.4, 2569.6, 1474.8, 2550, 1374.7, 2514.9, 1449.2, 2364.9, 1478.6, 2254.7, 1423.3, 2130.9, 1344.2, 1992.4, 1362.8, 1921.6,
  1347, 1809.6, 1209.5, 1727.3, 1089.7, 1632.8, 956.9, 1442.5, 870, 1382.3, 725, 1346.2, 645.5, 1311.8, 571.7, 1225.1, 408.3, 1178.3,
  360.9, 1099.3, 306.1, 1008.4, 296.2, 996.5
];
const SOS_FALLBACK_CASUALTY_S = 1161; // (the corners cut: the same spot comes 24 m sooner)

export const SOS = {
  half: 13, // m: the pistes' half width (26 m wide but for the ridge track)
  start: 6, // m along the way: where the patroller stands, by the summit station
  casualtyDown: 200, // m down the Bräma's red part
  casualtySide: -8.5, // m off the piste's middle (+ left of the way down): at its edge, out of the traffic
  reach: 18, // m from the casualty: there
  care: { radius: 11, still: 1.2, seconds: 6 },
  // the hand-over at the Jschalp: the level shelf behind the Sektion 1 hall (OSM w117012185) and the long white building
  // beside it, above the bank down to the hall's door; the Traverse's way runs on past it to the Bräma Jet's chairs (its
  // last nodes within `cut` m of the hand-over are left out)
  // (the cable car's two and the SOS sign stand past the ring towards the hall, clear of the Bräma Jet's valley station
  // beside the white building)
  handover: { x: 297, z: 981, r: 6.5, still: 2.5, cut: 30, crew: [[292.6, 972.6], [290.9, 975.2]], sign: [291.4, 970.6] },
  // the edges on the way down that throw a sledge into the air unless it creeps over them: the downhill bank of the
  // cat track that crosses the foot of the Bräma (the grade breaks from 12 % to 60 %); `kmh`: what it takes
  edges: [{ x: 443, z: 1184, kmh: 20, warn: 80 }],
  hitch: 2.35, // m from the patroller's boots back to the sledge's middle
  base: 1.5, // m: half the base the sledge's pitch is taken over
  comfort: {
    speed: 12.5, speedLoss: 1.3, // m/s (45 km/h); points a second for each m/s over it
    vertG: 0.55, vertLoss: 16, // g of the sledge's vertical acceleration it takes; points a second for each g over
    latG: 0.5, latLoss: 14, // the same sideways (a turn too sharp for the speed)
    landFrom: 1.2, landPer: 7, joltMax: 30, // a landing: m/s into the snow that it takes, points for each m/s over
    offMargin: 4, offLoss: 3, // m beside the piste's edge where the deep snow begins; points a second in it
    hit: 12, hitCool: 2.5, // a skier run into
    secondsPerPoint: 0.5
  },
  // the plough the patroller holds with the hands off the keys: none under `from` m/s, all of `hold` from `to` on
  cruise: { from: 7, to: 11, hold: 0.85 },
  steerRate: 2.4, brakeRate: 4 // how fast the towing patroller's steer and brake follow the keys (1/s)
};

/** The way as a flat polyline with its arc lengths: { pts, cum, length, half, casualtyS, edges: [{ x, z, kmh, warn, s }] } */
export function sosCourse(runs = SKI_PISTES.runs, S = SOS) {
  let pts = [], casualtyS = null;
  const len = (p) => { let L = 0; for (let i = 2; i < p.length; i += 2) L += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return L; };
  for (const id of SOS_RUNS) {
    const r = runs.find((q) => q.id === id);
    if (!r) { pts = null; break; }
    if (id === SOS_CASUALTY_RUN) casualtyS = len(pts) + S.casualtyDown;
    // (each run begins where the one before ends)
    const joined = pts.length && Math.hypot(r.pts[0] - pts[pts.length - 2], r.pts[1] - pts[pts.length - 1]) < 2;
    for (let i = joined ? 2 : 0; i < r.pts.length; i++) pts.push(r.pts[i]);
  }
  if (!pts) { pts = SOS_FALLBACK.slice(); casualtyS = SOS_FALLBACK_CASUALTY_S; }
  const H = S.handover;
  while (pts.length > 4 && Math.hypot(pts[pts.length - 2] - H.x, pts[pts.length - 1] - H.z) < H.cut) pts.length -= 2;
  pts.push(H.x, H.z);
  const n = pts.length / 2, cum = new Float64Array(n);
  for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]);
  const course = { pts, cum, length: cum[n - 1], half: S.half, casualtyS, edges: [] };
  course.edges = S.edges.map((e) => ({ ...e, s: projectOnWay(course, e.x, e.z).s }));
  return course;
}

/** The point of the way nearest (x, z): { s, d (m off its middle, + left of the way down), x, z, tx, tz } */
export function projectOnWay(course, x, z, out = {}) {
  const { pts, cum } = course, n = pts.length / 2;
  let best = Infinity;
  for (let i = 0; i < n - 1; i++) {
    const ax = pts[i * 2], az = pts[i * 2 + 1], dx = pts[i * 2 + 2] - ax, dz = pts[i * 2 + 3] - az, L2 = dx * dx + dz * dz || 1;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / L2, 0, 1);
    const px = ax + dx * t, pz = az + dz * t, d2 = (x - px) ** 2 + (z - pz) ** 2;
    if (d2 < best) { best = d2; const L = Math.sqrt(L2); out.x = px; out.z = pz; out.tx = dx / L; out.tz = dz / L; out.s = cum[i] + t * L; }
  }
  out.d = (x - out.x) * out.tz - (z - out.z) * out.tx;
  return out;
}

/** The way's direction at arc length s (the controllers' heading), over ±span m */
export function wayHeading(course, s, span = 8) {
  const a = pointAt(course.pts, clamp(s - span, 0, course.length)), b = pointAt(course.pts, clamp(s + span, 0, course.length));
  return Math.atan2(b.x - a.x, b.z - a.z);
}

/** How far (x, z) lies beside the piste's edge (m, 0 on the piste) */
export const besidePiste = (course, x, z, out = {}) => Math.max(0, Math.abs(projectOnWay(course, x, z, out).d) - course.half);

/** The places: the start at the summit, the casualty at the piste's edge with the crossed skis above them, the companion,
 *  the sledge waiting beside them and the colleague who brought it, the hand-over and the crew there */
export function sosPlaces(course = sosCourse(), S = SOS) {
  const st = pointAt(course.pts, S.start);
  const c = pointAt(course.pts, course.casualtyS);
  const lx = c.tz, lz = -c.tx; // the left of the way down
  const side = Math.sign(S.casualtySide) || 1;
  const casualty = { x: c.x + lx * S.casualtySide, z: c.z + lz * S.casualtySide };
  const down = Math.atan2(c.tx, c.tz); // the way down past the casualty
  // the sledge waits 2.8 m in from the casualty (towards the piste's middle), its bow down the piste
  const sledge = { x: casualty.x - lx * side * 2.8 + c.tx * 0.4, z: casualty.z - lz * side * 2.8 + c.tz * 0.4, heading: down };
  const H = S.handover;
  return {
    start: { x: st.x, z: st.z, heading: wayHeading(course, S.start, 12) },
    casualty, down,
    skis: { x: casualty.x - c.tx * 9, z: casualty.z - c.tz * 9 }, // the crossed skis, 9 m up the piste
    companion: { x: casualty.x + lx * side * 1.5 - c.tx * 1.2, z: casualty.z + lz * side * 1.5 - c.tz * 1.2 },
    sledge,
    // between the shafts: where the patroller takes the sledge over
    hitch: { x: sledge.x + c.tx * S.hitch, z: sledge.z + c.tz * S.hitch, heading: down },
    // the colleague who brought it, at its stern
    colleague: { x: sledge.x - c.tx * 1.7 - lx * side * 0.7, z: sledge.z - c.tz * 1.7 - lz * side * 0.7 },
    handover: { x: H.x, z: H.z, r: H.r },
    // the cable car's two at the hand-over and the sign behind them, turned to the ring
    crew: H.crew.map(([x, z]) => ({ x, z })),
    sign: { x: H.sign[0], z: H.sign[1], heading: Math.atan2(H.x - H.sign[0], H.z - H.sign[1]) },
    // the banners before each edge, either side of the piste
    banners: course.edges.map((ed) => { const q = pointAt(course.pts, ed.s - 38); return { x: q.x, z: q.z, tx: q.tx, tz: q.tz, heading: Math.atan2(q.tx, q.tz) }; })
  };
}

// --- The patroller: on skis, and between the shafts ---------------------------------------------------------------------
// (on skis: the slalom's racer, but W at a crawl steps up the slope in a herringbone: back up to a casualty overshot)
export const SOS_SKI_PARAMS = { ...SKI_PARAMS, push: 5.4, pushSpeed: 2.6 };
// (with the loaded sledge: its tub drags and pushes, the turn is a slow stem, the plough and the brake chain under the
// bow hold it on the Bräma's steepest pitch, 51 %, with ~1.3 m/s² to spare)
export const SOS_TOW_PARAMS = {
  ...SKI_PARAMS,
  mu: 0.085, drag: 0.006, tuckDrag: 0.006,
  maxSpeed: 19,
  turnRate: 1.15, maxLatG: 0.8,
  grip: 9, carveKeep: 0.62,
  brake: 5.6, brakeSkid: 0.2, // (a plough keeps its edges: the brake takes little of the grip)
  push: 2.4, pushSpeed: 3
};

/** The towing patroller's filter state (the eased steer and brake) */
export const createTowFilter = () => ({ steer: 0, brake: 0 });

/**
 * What the rider gets of the keys with the sledge behind: the steer eased further (a stem turn, not a short swing), the
 * brake the plough: S all of it, W none, hands off what holds the cruise. `input`: js/missions-snow.js riderInput
 */
export function towInput(input, f, speed, dt, S = SOS) {
  const C = S.cruise;
  const cruise = clamp((speed - C.from) / (C.to - C.from), 0, 1) * C.hold;
  const back = clamp(input.brake || 0, 0, 1), fwd = clamp(input.tuck || 0, 0, 1);
  const want = back > 0.05 ? Math.max(cruise, back) : cruise * (1 - fwd);
  f.brake += (want - f.brake) * Math.min(1, dt * S.brakeRate);
  f.steer += clamp(clamp(input.steer || 0, -1, 1) - f.steer, -S.steerRate * dt, S.steerRate * dt);
  return { steer: f.steer, tuck: back > 0.05 ? 0 : fwd, brake: f.brake, spin: 0, flip: 0, grab: false };
}

// --- The sledge on its shafts -------------------------------------------------------------------------------------------
/** The sledge behind a rider standing at (rider.x, rider.z): { x, y, z (its middle), heading, pitch (+ nose up), roll,
 *  swing (its heading off the patroller's), speed, vertG, latG (what it goes through, in g, smoothed) } */
export function createTow(rider, height, S = SOS) {
  const x = rider.x - Math.sin(rider.heading) * S.hitch, z = rider.z - Math.cos(rider.heading) * S.hitch;
  const t = { x, z, y: height(x, z), heading: rider.heading, pitch: 0, roll: 0, swing: 0, speed: 0, vertG: 0, latG: 0 };
  t.pitch = towPitch(t, height, S);
  return t;
}

function towPitch(t, height, S) {
  const fx = Math.sin(t.heading), fz = Math.cos(t.heading), B = S.base;
  return Math.atan2(height(t.x + fx * B, t.z + fz * B) - height(t.x - fx * B, t.z - fz * B), 2 * B);
}

/**
 * One frame of the sledge: dragged by its hitch (the patroller's boots, `S.hitch` m ahead of its middle), it follows the
 * way a trailer does. Its pitch and roll are the snow's under it; what the patient feels is how fast the pitch changes
 * at this speed (v · dθ/dt, a knoll or a hollow) and how fast the sledge is swung round (v · dψ/dt), eased over ~0.12 s.
 */
export function stepTow(t, rider, dt, height, S = SOS) {
  if (!(dt > 0)) return t;
  let dx = rider.x - t.x, dz = rider.z - t.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-4) { dx = Math.sin(t.heading); dz = Math.cos(t.heading); } else { dx /= d; dz /= d; }
  const px = t.x, pz = t.z, ph = t.heading, pp = t.pitch;
  t.x = rider.x - dx * S.hitch; t.z = rider.z - dz * S.hitch;
  t.heading = nearAngle(Math.atan2(dx, dz), ph);
  t.swing = wrapPi(t.heading - rider.heading);
  t.speed = Math.hypot(t.x - px, t.z - pz) / dt;
  const ground = height(t.x, t.z);
  // (off a lip with the patroller: it flies as far as the shafts lift it, and comes down with them)
  t.y = rider.airborne ? Math.max(ground, t.y - 3 * dt, ground + (rider.y - height(rider.x, rider.z)) * 0.7) : ground;
  t.pitch = towPitch(t, height, S);
  const lx = Math.cos(t.heading), lz = -Math.sin(t.heading);
  t.roll = Math.atan2(height(t.x + lx * 0.4, t.z + lz * 0.4) - height(t.x - lx * 0.4, t.z - lz * 0.4), 0.8);
  const k = Math.min(1, dt / 0.12);
  t.vertG += (Math.abs(t.speed * (t.pitch - pp) / dt) / SNOW_GRAVITY - t.vertG) * k;
  t.latG += (Math.abs(t.speed * (t.heading - ph) / dt) / SNOW_GRAVITY - t.latG) * k;
  return t;
}

// --- The patient ---------------------------------------------------------------------------------------------------------
export const COMFORT_KINDS = ['speed', 'bump', 'turn', 'off', 'hit'];
/** The patient's comfort: { value (100 … 0), lost: by what, jolts (hard ones), strain (what drains it now) } */
export const createComfort = () => ({ value: 100, lost: { speed: 0, bump: 0, turn: 0, off: 0, hit: 0 }, jolts: 0, strain: null, strainT: 0 });

/**
 * One frame of what the patient goes through. `s`: { speed (m/s), vertG, latG (the sledge's, stepTow), impact (m/s into
 * the snow, a landing this frame; else 0), off (m beside the piste's edge), hit (a skier run into this frame) }.
 * Returns the hard jolt of this frame, { kind, loss }, or null.
 */
export function comfortStep(c, s, dt, C = SOS.comfort) {
  if (c.value <= 0) return null;
  const take = (kind, n) => { n = Math.min(Math.max(0, n), c.value); c.value -= n; c.lost[kind] += n; return n; };
  const rates = {
    speed: Math.max(0, (s.speed || 0) - C.speed) * C.speedLoss,
    bump: Math.max(0, (s.vertG || 0) - C.vertG) * C.vertLoss,
    turn: Math.max(0, (s.latG || 0) - C.latG) * C.latLoss,
    off: (s.off || 0) > C.offMargin ? C.offLoss : 0
  };
  let worst = null;
  for (const kind of ['speed', 'bump', 'turn', 'off']) {
    if (rates[kind] <= 0) continue;
    take(kind, rates[kind] * dt);
    if (!worst || rates[kind] > rates[worst]) worst = kind;
  }
  if (worst) { c.strain = worst; c.strainT = 0.9; } else if (c.strainT > 0 && (c.strainT -= dt) <= 0) c.strain = null;
  let jolt = null;
  if ((s.impact || 0) > C.landFrom) jolt = { kind: 'bump', loss: take('bump', Math.min(C.joltMax, (s.impact - C.landFrom) * C.landPer)) };
  if (s.hit) jolt = { kind: 'hit', loss: take('hit', C.hit) + (jolt?.loss || 0) };
  if (jolt) { c.jolts++; c.strain = jolt.kind; c.strainT = 1.6; }
  return jolt;
}

/** The time the lost comfort costs (ms) */
export const comfortPenaltyMs = (c, C = SOS.comfort) => Math.round((100 - c.value) * C.secondsPerPoint * 10) * 100;

// --- A run on its own: the patroller with the sledge, frame by frame (the tests' bot; the runtime does the same with the
// `skis` feature's rider, js/missions-sos.js) --------------------------------------------------------------------------------
const SUBSTEP = 1 / 120;
/** A patroller between the shafts at (x, z) facing `heading`, the sledge behind: { rider, tow, filter, comfort } */
export function createTowRun(x, z, heading, height) {
  const rider = createRider(x, height(x, z), z, heading);
  return { rider, tow: createTow(rider, height), filter: createTowFilter(), comfort: createComfort(), t: 0 };
}
/** One frame of it (dt ≤ 0.1 s): the keys through towInput, the rider in substeps, the sledge, the patient */
export function stepTowRun(run, input, dt, height, course = null) {
  const r = run.rider, inp = towInput(input, run.filter, riderSpeed(r), dt);
  let impact = 0;
  for (let left = dt; left > 1e-6; left -= SUBSTEP) {
    const landing = stepRider(r, inp, Math.min(SUBSTEP, left), height, SOS_TOW_PARAMS);
    if (landing) impact = Math.max(impact, landing.impact);
  }
  stepTow(run.tow, r, dt, height);
  run.t += dt;
  return comfortStep(run.comfort, { speed: riderSpeed(r), vertG: run.tow.vertG, latG: run.tow.latG, impact, off: course ? besidePiste(course, r.x, r.z) : 0, hit: false }, dt);
}

/**
 * The keys of a patroller who knows the way (the tests' bot, and a hand for checking the mission in the browser): steers
 * for a point ahead on the way, holds `speed` m/s (W under it, S over it), slower where the way turns, and stops at
 * arc length `stopS`. `rider`: the rider; `P`: its numbers (the brake it can count on)
 */
export function sosBot(course, rider, { speed = 11.5, stopS = course.length, look = 1.1, brake = 3, edges = true } = {}) {
  const sp = riderSpeed(rider), p = projectOnWay(course, rider.x, rider.z);
  const tgt = pointAt(course.pts, Math.min(course.length, p.s + Math.max(10, sp * look)));
  const err = wrapPi(Math.atan2(tgt.x - rider.x, tgt.z - rider.z) - travelHeading(rider, rider.heading));
  // (what the brake still takes off before the stop, and before an edge: over it and 12 m on at its pace)
  let vMax = Math.min(speed, Math.sqrt(2 * brake * Math.max(0, stopS - p.s - 2)));
  if (edges) for (const e of course.edges) {
    const d = e.s - p.s, v = e.kmh / 3.6;
    if (d > -12) vMax = Math.min(vMax, Math.sqrt(v * v + 2 * brake * Math.max(0, d - 4)));
  }
  const slow = sp > vMax + 0.2 || Math.abs(err) > 0.9;
  return { steer: clamp(err * 2.4, -1, 1), tuck: !slow && sp < vMax - 0.8 ? 1 : 0, brake: slow ? clamp((sp - vMax) / 1.5, 0.35, 1) : 0, s: p.s };
}

// --- The mission ---------------------------------------------------------------------------------------------------------
export const SOS_ID = 'sos-jakobshorn';
const COURSE = sosCourse();
const PLACES = sosPlaces(COURSE);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const pct = (v) => Math.max(0, Math.ceil(v - 1e-9));
const kmh = (v) => Math.round(Math.abs(v) * 3.6);

/** The care's stages as its seconds pass (the HUD's line under the step) */
const CARE_STAGES = ['Talking to the casualty, checking the leg …', 'Splinting the leg …', 'Into the rescue sledge, blanket on, straps tight …'];
/** What shakes the patient right now, as a hint */
const STRAIN_HINTS = {
  speed: 'Too fast for the patient: brake (S)',
  bump: 'A hard bump: slower over the knolls',
  turn: 'Too sharp a turn: the sledge swings out',
  off: 'Deep snow beside the piste: back onto it',
  hit: 'You ran into a skier!'
};
export const SOS_TEXT = {
  /** The toast of a hard jolt (js/missions-sos.js) */
  jolt: (kind, loss) => (kind === 'hit' ? msg('Collision! Patient −{n}', 'Zusammenstoss! Patient −{n}', { n: Math.round(loss) }) : msg('Hard landing! Patient −{n}', 'Harte Landung! Patient −{n}', { n: Math.round(loss) })),
  /** The patient's meter */
  comfort: (v) => msg('Patient {n} %', 'Patient {n} %', { n: pct(v) }),
  loaded: () => msg('Patient strapped in: between the shafts and off', 'Patient festgezurrt: zwischen die Holme und los')
};

export const SOS_MISSION = {
  id: SOS_ID,
  title: 'SOS Jakobshorn: the rescue sledge',
  intro: 'You are on duty with the SOS, the piste rescue service, at the summit of the Jakobshorn. The radio crackles: a skier is down on the red Bräma run and cannot get up, a suspected broken leg. Ski down the black Nord run and on over the Bräma to the crossed skis planted in the snow: A/D steer, W tucks, S puts the skis across to brake. Stop beside the casualty for first aid and bed them in the rescue sledge your colleague has brought. Then you take the sledge down to the Jschalp: you ski in front between the shafts in a snow plough, the loaded sledge pushes from behind and turns slowly. Hands off, you hold a steady plough; W lets it run, S brakes hard. Spare the patient: more than 45 km/h, knolls taken fast, sharp turns, the deep snow beside the piste and other skiers shake them. Every point of comfort lost adds half a second to your time, and at zero the Rega has to take over.',
  mode: 'person',
  season: 'winter',
  time: 'midday',
  features: ['skis', 'sos'], // (js/missions-snow.js: the pedestrian on skis; js/missions-sos.js: the rescue on top of it)
  // (js/missions-props.js: the casualty until they lie in the sledge, the companion waving, the cable car's two at the Jschalp)
  props: [
    { id: 'patient', type: 'patient', x: PLACES.casualty.x, z: PLACES.casualty.z, heading: PLACES.down + 2.2, hideAfter: 'care' },
    { id: 'companion', type: 'helper', x: PLACES.companion.x, z: PLACES.companion.z, face: PLACES.skis },
    ...PLACES.crew.map((p, i) => ({ id: `crew${i + 1}`, type: 'helper', x: p.x, z: p.z, face: PLACES.handover }))
  ],
  colour: '#e2231a',
  icon: 'akja',
  // (the bot of tests/missions-sos.test.mjs: ~1:00 on skis to the casualty, 6 s of care, the sledge down at 43 km/h in
  // ~1:57 with two points lost: ~3:05. Hands off, the plough's own pace takes ~2:25 with the sledge: gold wants the Nord
  // skied fast or the sledge let run where the piste is smooth)
  bonusMs: 215 * 1000,
  medals: { gold: 215000, silver: 265000, bronze: 340000 },
  finish: 'Jschalp: the patient is handed over, warm under the blanket and strapped in tight. The Jakobshornbahn takes them down to Bolgen, where the ambulance is waiting. Well driven, patroller.',
  get start() { return { ...PLACES.start }; },
  course: COURSE,
  places: PLACES,
  createState() {
    return { casualty: { ...PLACES.casualty }, handover: { ...PLACES.handover }, care: 0, loaded: false, comfort: createComfort(), penaltyMs: 0, off: 0, topKmh: 0 };
  },
  update(ctx, state) {
    state.penaltyMs = comfortPenaltyMs(state.comfort);
    if (state.loaded) state.topKmh = Math.max(state.topKmh, kmh(ctx.speed));
  },
  summary(state) {
    const c = state.comfort, n = c.jolts;
    return [msg('Patient comfort {c} % · penalty +{s} s · {n} hard jolt{pl} · top speed with the sledge {v} km/h',
      (p) => `Patientenkomfort ${p.c} % · Zuschlag +${p.s} s · ${p.n} ${p.n === 1 ? 'harter Schlag' : 'harte Schläge'} · Spitze mit dem Schlitten ${p.v} km/h`,
      { c: pct(c.value), s: (comfortPenaltyMs(c) / 1000).toFixed(1), n, pl: n === 1 ? '' : 's', v: state.topKmh })];
  },
  objectives: [
    {
      id: 'reach',
      title: 'Ski to the casualty',
      check(ctx, state) {
        const d = dist(ctx, state.casualty);
        return {
          done: d < SOS.reach, progress: null,
          text: msg('{d} to the casualty on the Bräma run', '{d} bis zur verletzten Person auf der Bräma-Piste', { d: fmtDist(d) }),
          target: { ...state.casualty, r: SOS.care.radius, style: 'hazard' },
          hint: d < 160 ? 'The crossed skis: brake (S) and stop beside the casualty' : null
        };
      }
    },
    {
      id: 'care',
      title: 'First aid, into the rescue sledge',
      check(ctx, state) {
        const K = SOS.care, d = dist(ctx, state.casualty);
        const near = d <= K.radius, still = Math.abs(ctx.speed) <= K.still;
        if (near && still) state.care += ctx.dt;
        const done = state.care >= K.seconds;
        if (done) state.loaded = true;
        const stage = CARE_STAGES[Math.min(CARE_STAGES.length - 1, Math.floor((state.care / K.seconds) * CARE_STAGES.length))];
        const text = state.care > 0 && near ? stage
          : near ? 'Stop: skis across (S)'
            : msg('{d} to the casualty: stop beside them', '{d} bis zur verletzten Person: daneben anhalten', { d: fmtDist(d) });
        return {
          done, progress: Math.min(1, state.care / K.seconds), text,
          target: { ...state.casualty, r: K.radius, style: 'hazard' },
          hint: near ? null : 'Too far: turn uphill and step back up with W'
        };
      }
    },
    {
      id: 'descent',
      title: 'With the rescue sledge down to the Jschalp',
      check(ctx, state) {
        const H = state.handover, d = dist(ctx, H), c = state.comfort;
        const fail = c.value <= 0 ? 'The patient cannot take any more of this ride: you stop, and the Rega has to fly them out. Gentler next time.' : null;
        const inside = d <= H.r;
        // (an edge within its warning distance ahead)
        const at = projectOnWay(COURSE, ctx.x, ctx.z).s, edge = COURSE.edges.find((e) => e.s - at > -2 && e.s - at < e.warn);
        const still = Math.abs(ctx.speed) <= SOS.handover.still;
        const text = inside && !still ? 'Stop at the hand-over'
          : msg('{d} to the Jschalp · patient {c} % · {v} km/h', '{d} bis zur Jschalp · Patient {c} % · {v} km/h', { d: fmtDist(d), c: pct(c.value), v: kmh(ctx.speed) });
        return {
          done: inside && still, progress: c.value / 100, text,
          target: { x: H.x, z: H.z, r: H.r },
          hint: (edge ? 'A cat-track edge ahead: creep over it, brake (S)' : STRAIN_HINTS[c.strain]) || (d < 120 ? 'The Jschalp: brake (S) and stop in the ring' : null), fail
        };
      }
    }
  ]
};

export const SOS_MISSIONS = [SOS_MISSION];
