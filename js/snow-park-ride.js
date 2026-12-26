import { SNOW_GRAVITY, scoreJump, stepRider, travelHeading, yawError } from './missions-data-snow.js';
import { SNOW_PARKS, bigAirU, parkAt, parkFrame, parkSnow, railLine } from './snow-park-data.js';

// js/snow-park-ride.js
// Riding a snow park (js/snow-park-data.js) on the riders' physics (js/missions-data-snow.js stepRider): over the kickers as over
// any other snow, and here the rails and boxes. Whoever comes up a rail's ramp straight, or drops onto it out of the air, slides
// along it (r.rail) and has to keep the balance: the board tips over one side more and more, A and D hold against it. S turns the
// board across (a boardslide: more points, less steady), Space let go jumps off before the end. Three.js-free: the slopestyle
// (js/missions-data-slopestyle.js), the free ride (js/ski-theft.js) and the tests step it.

export const RAIL = {
  minSpeed: 2.6, aside: 0.7, // m/s along it and rad off its line at most, to get on
  reach: { rail: 0.75, box: 0.95 }, // m beside its middle that still gets on (the board is wider than the rail)
  drop: 0.5, // m under its top the board may be at the end of the ramp
  tip: { rail: 13, box: 6 }, across: 1.35, // how fast it tips over (1/s²), with the board across
  hold: 17, damp: 1.6, wobble: 3.2, // what the steering holds against it; the unrest of the ride
  mu: 0.045, turn: 5.5, pop: 2.4
};
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const _f = {};
let lines = new WeakMap();
const lineOf = (p, r, ground) => { let l = lines.get(r); if (!l || l.ground !== ground) lines.set(r, l = Object.assign(railLine(p, r, ground), { ground })); return l; };
/** (another world's ground, in the tests) */
export const forgetRails = () => { lines = new WeakMap(); };

/** The rail (x, y, z) gets onto, coming from s0 along it, or null: { p, r, line, s, d } */
function railUnder(r, before, ground) {
  const p = parkAt(r.x, r.z);
  if (!p?.rails.length) return null;
  const { u, v } = parkFrame(p, r.x, r.z, _f), speed = r.vx * p.ax + r.vz * p.az;
  if (speed < RAIL.minSpeed || Math.abs(yawError(travelHeading(r), p.heading, false)) > RAIL.aside) return null;
  for (const q of p.rails) {
    const s = u - q.u, d = v - q.v;
    if (s < 0 || s > q.length - 0.6 || Math.abs(d) > RAIL.reach[q.kind]) continue;
    const line = lineOf(p, q, ground), top = line.y(s), s0 = (before.x - p.start.x) * p.ax + (before.z - p.start.z) * p.az - q.u;
    // (off the ramp's end onto it, or down onto it out of the air)
    const offRamp = s0 < 0 && r.y > top - RAIL.drop && r.y < top + 0.6 && r.vy < 2.2 && !before.up;
    const down = r.airborne && before.y >= line.y(Math.max(0, s0)) - 0.12 && r.y <= top + 0.05 && r.vy < 1.5;
    if (offRamp || down) return { p, r: q, line, s, d };
  }
  return null;
}

function getOn(r, at) {
  const a = r.air, along = r.vx * at.p.ax + r.vz * at.p.az, aside = r.vx * at.p.az - r.vz * at.p.ax;
  const err = yawError(r.heading, at.p.heading, true), across = Math.abs(err) > Math.PI / 4 ? 1 : 0;
  const reach = RAIL.reach[at.r.kind];
  r.rail = {
    park: at.p, def: at.r, line: at.line, s: at.s, v: along, bal: clamp((at.d / reach) * 0.5, -0.5, 0.5), balV: clamp(aside * 0.25, -0.8, 0.8),
    // (which way round the board points: the way it came, or the other end first)
    base: r.heading - (across ? 0 : err), across, side: err < 0 ? -1 : 1, from: r.heading,
    time: 0, m: 0, acrossM: 0, onSpin: a && a.time > 0.15 ? Math.abs(a.spin) : 0, seed: at.p.start.x * 0.7 + at.r.u + Math.round(along * 10)
  };
  if (across) r.rail.base = r.heading - r.rail.side * Math.PI / 2;
  r.airborne = false; r.air = null; r.spring = 0;
}

/** Off it: over its end, with a jump, or over the side (`fell`) */
function getOff(r, up, fell = 0) {
  const q = r.rail, p = q.park;
  r.rail = null;
  r.airborne = true;
  r.skid = 0; r.edge = 0; r.load = 1; r.lean = 0;
  r.vy += up;
  if (fell) { r.vx = r.vx * 0.8 + p.az * fell * 1.5; r.vz = r.vz * 0.8 - p.ax * fell * 1.5; }
  r.air = {
    time: 0, spin: 0, flip: 0, spinRate: 0, flipRate: 0, grab: 0, peak: 0, x: r.x, z: r.z, speed: q.v, heading: p.heading,
    meant: true, rail: { park: p.id, id: q.def.id, kind: q.def.kind, m: q.m, acrossM: q.acrossM, onSpin: q.onSpin, fell: !!fell }
  };
}

function slide(r, input, dt) {
  const q = r.rail, { park: p, def } = q, e = 0.25, grade = (q.line.y(q.s + e) - q.line.y(q.s - e)) / (2 * e), k = Math.hypot(1, grade);
  q.v += (-SNOW_GRAVITY * grade / k - RAIL.mu * SNOW_GRAVITY / k - 0.004 * q.v * q.v) * dt;
  q.time += dt;
  const want = clamp(input.brake || 0, 0, 1) > 0.4 ? 1 : 0;
  q.across += clamp(want - q.across, -RAIL.turn * dt, RAIL.turn * dt);
  const ds = q.v / k * dt;
  q.s += ds; q.m += ds; q.acrossM += ds * (q.across > 0.7 ? 1 : 0);
  // the balance: tipping over by itself, the ride's unrest, the arms against it
  const tip = RAIL.tip[def.kind] * (1 + (RAIL.across - 1) * q.across), unrest = Math.sin(q.time * 5.3 + q.seed) * RAIL.wobble * (def.kind === 'box' ? 0.55 : 1);
  q.balV += (tip * q.bal + unrest + clamp(input.steer || 0, -1, 1) * RAIL.hold - q.balV * RAIL.damp) * dt;
  q.bal += q.balV * dt;
  r.x = q.line.a.x + p.ax * q.s; r.z = q.line.a.z + p.az * q.s; r.y = q.line.y(q.s) + 0.02;
  r.vx = p.ax * q.v / k; r.vz = p.az * q.v / k; r.vy = q.v * grade / k;
  r.heading = q.base + q.side * q.across * Math.PI / 2;
  r.lean = clamp(q.bal, -1, 1) * 0.55; r.brake = 0; r.skid = 0; r.omega = 0;
  r.tuck += (0.35 - r.tuck) * Math.min(1, dt * 6);
  if (Math.abs(q.bal) >= 1 || q.v < 0.8) { getOff(r, 0.6, Math.sign(q.bal) || 1); return; }
  if (input.grab) r.spring = Math.min(1, r.spring + dt * 3.5);
  else if (r.spring > 0) { const up = RAIL.pop * r.spring; r.spring = 0; if (up > 0.6) { getOff(r, up); return; } }
  if (q.s >= def.length) getOff(r, 0.5 + RAIL.pop * r.spring);
}

/** One step of a rider in or out of a park, as stepRider; `ground` the snow without the parks' (the rails stand on it). A landing
 *  off a rail carries `rail` { park, id, kind, m, acrossM, onSpin, fell } */
export function stepParkRider(r, input, dt, height, P, ground) {
  r.landing = null;
  if (r.rail) { slide(r, input, dt); return null; }
  const before = { x: r.x, y: r.y, z: r.z, up: r.airborne && r.air.spin !== 0 }, rail = r.air?.rail || null;
  const landing = stepRider(r, input, dt, height, P);
  if (r.air && r.air.time === 0 && !r.air.meant && parkSnow(r.x, r.z) > 0.4) r.air.meant = true; // (off a kicker: tricks at once)
  if (landing && rail) { landing.rail = rail; if (rail.fell && landing.quality === 'clean') landing.quality = 'sketchy'; }
  if (!landing && !(r.crashT > 0) && !(r.air?.rail && r.air.time < 0.4)) { const at = railUnder(r, before, ground); if (at) getOn(r, at); }
  return landing;
}

// --- What it is worth -----------------------------------------------------------------------------------------------------------
/** A slide with the landing after it: { points, name, quality } (names as the riders say them, in both languages) */
export function scoreRail(landing) {
  const q = landing.rail, factor = q.fell ? 0.3 : landing.quality === 'clean' ? 1 : landing.quality === 'sketchy' ? 0.6 : 0;
  const slideAcross = q.acrossM > q.m * 0.4, on = Math.round(q.onSpin / (Math.PI / 2)) * 90, out = Math.round(Math.abs(landing.spin) / Math.PI) * 180;
  const points = Math.round((8 + q.m * 1.1 + q.acrossM * 1.3 + (q.kind === 'rail' ? 8 : 0) + (on / 90) * 5 + (out / 180) * 10) * factor);
  const parts = [];
  if (on >= 90) parts.push(`${on} on`);
  parts.push(slideAcross ? 'Boardslide' : '50-50');
  if (out) parts.push(`${out} out`);
  return { points, name: parts.join(', '), quality: q.fell && landing.quality !== 'crash' ? 'sketchy' : landing.quality, fell: q.fell };
}

/** Which feature of a park a landing belongs to: { park, index (its place down the line), points, name, quality } or null */
export function parkTrick(landing, parks = SNOW_PARKS) {
  if (!landing) return null;
  if (landing.rail) { const park = parks.find((p) => p.id === landing.rail.park); return park ? { park, index: featureOf(park, landing.rail.id), ...scoreRail(landing) } : null; }
  if (landing.time < 0.35) return null;
  for (const park of parks) for (const k of park.kickers) {
    const u = bigAirU(landing.takeoff.x, landing.takeoff.z, k), v = parkFrame(park, landing.takeoff.x, landing.takeoff.z, _f).v - k.v;
    if (u > k.kickerLength - 4 && u < k.kickerLength + 2.5 && Math.abs(v) < k.kickerWidth / 2 + 1.5) return { park, index: featureOf(park, k), ...scoreJump(landing) };
  }
  return null;
}
/** The features down a park's line, two rails side by side as one: [{ u, end, kind: 'kicker' | 'rail', of: [ids or the kicker] }] */
export function features(park) {
  if (park.features) return park.features;
  const out = park.kickers.map((k) => ({ u: k.u, end: k.u + k.kickerLength + 6, kind: 'kicker', of: [k] }));
  for (const r of park.rails) { const at = out.find((f) => f.kind === 'rail' && Math.abs(f.u - r.u) < 6); if (at) { at.of.push(r.id); at.end = Math.max(at.end, r.u + r.length + 2); } else out.push({ u: r.u, end: r.u + r.length + 2, kind: 'rail', of: [r.id] }); }
  return (park.features = out.sort((a, b) => a.u - b.u));
}
const featureOf = (park, what) => features(park).findIndex((f) => f.of.includes(what));

// --- Somebody riding it well (the boarders of the park, js/snow-park.js, and the tests) ------------------------------------------
/** The input of a rider down the park's line: `box` over the boxes, else the rails; `spins` the half turns over each kicker in turn;
 *  `across` boardslides; `grab`. (r, dt) => input of stepParkRider */
export function parkBot(park, { box = false, spins = [], across = true, grab = true, tuck = 1 } = {}) {
  const list = features(park);
  return (r) => {
    const f = parkFrame(park, r.x, r.z), i = list.findIndex((q) => f.u < q.end), at = list[i], q = r.rail;
    if (q) return { steer: clamp(-(q.bal * 3 + q.balV * 1.2), -1, 1), tuck: 0, brake: across && q.s < q.def.length * 0.6 ? 1 : 0, spin: 0, flip: 0, grab: false };
    if (r.airborne) {
      const n = list.slice(0, i < 0 ? list.length : i + 1).filter((k) => k.kind === 'kicker').length - 1, left = r.air.rail ? 0 : (spins[n] || 0) * Math.PI - Math.abs(r.air.spin);
      return { steer: 0, tuck: 0, brake: 0, spin: left > 0.72 ? 1 : 0, flip: 0, grab: grab && !r.air.rail && r.air.time > 0.1 && r.air.time < 1.1 };
    }
    const lane = at?.kind === 'rail' ? park.rails.find((k) => at.of.includes(k.id) && (k.kind === 'box') === box).v : 0;
    return { steer: clamp((lane - f.v) * 0.25 - Math.sin(travelHeading(r) - park.heading) * 3, -1, 1), tuck: f.u > park.length - 12 ? 0 : tuck, brake: f.u > park.length - 12 ? 0.6 : 0, spin: 0, flip: 0, grab: false };
  };
}
