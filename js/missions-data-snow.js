import { SKI_PISTES } from './ski-pistes-data.js';
import { msg } from './messages.js';

// js/missions-data-snow.js
// The mountain missions (js/missions-data.js lists them; js/missions-snow.js has their runtime: the skis, the board, the
// gates and the kicker in the world): their definitions and the pure logic behind
// them, three.js-free like js/missions-data.js (tests/missions-snow.test.mjs drives it with synthetic frames).
//   - ski-slalom: down the Davos Vertical (Jakobshorn, OSM w1202616660) on skis through 24 red and blue gates; a missed
//     gate costs 3 s, the fourth one disqualifies.
//   - big-air: three jumps over the kicker in the JatzPark (beside the Jatz Junior T-bar) on a snowboard, judged by the
//     points of the tricks (rotation, flip, grab, amplitude, landing): a scoreMode mission (js/missions-progress.js).
//
// The rider (stepRider): a point on the snow with a velocity and the direction of the skis or the board (`heading`, the
// controllers' convention: 0 along +z, π/2 along +x; turning left raises it). On the snow the velocity stays in the
// slope's plane: gravity along the slope, snow friction and air drag (less in a tuck), and the edges: the skis turn
// the rider at most as tight as their sidecut and the grip allow (the lateral acceleration capped), the velocity's
// sideways part is carved away into the direction of the skis (a skid loses some of it). Braking puts the skis across
// (a hockey stop). With `edges` (the skis and the board; not the sledges, which run on the plain numbers) the edges are real
// ones: rolling from one to the other takes a moment, they hold only so much, more where the snow presses against the
// rider (a hollow, a compression) and less over a crest and in the deep snow beside the piste, and what they do not
// hold skids: the line runs wide and speed is scrubbed off. A turn carved within the hold costs next to nothing. Where the snow falls away faster than the rider (the kicker's lip, a knoll) the rider flies: gravity
// only, and the board turns (spin), flips and is grabbed in the air; the landing is judged by how far the board is
// from the direction of travel (switch counts) and from upright.

export const SNOW_GRAVITY = 9.81;
const TAU = Math.PI * 2;
const wrapPi = (a) => { a %= TAU; if (a > Math.PI) a -= TAU; else if (a < -Math.PI) a += TAU; return a; };

// --- Rider physics ---------------------------------------------------------------------------------------------------
export const SKI_PARAMS = {
  kind: 'ski',
  mu: 0.035, // snow friction (waxed, on the cold piste)
  drag: 0.0046, tuckDrag: 0.0028, // air drag per m (a v² term): ~28 m/s on the Davos Vertical's 23° in a tuck
  maxSpeed: 31, // m/s (~110 km/h)
  turnRate: 2.4, // rad/s at most (a tight short swing at low speed)
  maxLatG: 1.9, // the lateral acceleration the edges hold, in g (beyond it: the turn is as tight as that)
  grip: 14, // 1/s: how fast the sideways part of the velocity is carved away
  carveKeep: 0.72, // of the carved-away sideways speed, what goes into the direction of the skis
  brake: 6.5, // m/s² with the skis across (S)
  push: 2.4, pushSpeed: 5, // poling / skating with W when slow
  spinRate: 4.5, flipRate: 4, // rad/s in the air
  airLift: 0.03, // m: the snow this far below the rider's path: airborne
  // the edges: how fast they roll over (full edge to flat, 1/s), the grip carving (1/s), how much tighter than they hold one can
  // ask for (the rest skids), the spring of the legs off the snow (m/s, Space), the landings the legs do not take (m/s into the
  // snow: a stagger, a fall), what the deep snow does (friction, drag per m, the hold left, a softer landing)
  edges: { roll: 5.5, grip: 26, over: 1.22, pop: 2.3, hard: 10.5, fall: 14.5, deep: { mu: 0.05, drag: 0.0025, hold: 0.72, soft: 1.4 } }
};

export const BOARD_PARAMS = {
  ...SKI_PARAMS,
  kind: 'board',
  mu: 0.03,
  drag: 0.0048, tuckDrag: 0.0034,
  maxSpeed: 26,
  turnRate: 2.1,
  maxLatG: 1.6,
  grip: 11,
  carveKeep: 0.68,
  brake: 6,
  push: 1.6, pushSpeed: 4,
  spinRate: 6.2, flipRate: 4.6,
  // (one wide edge: slower over than two skis, and it floats in the deep snow)
  edges: { roll: 4, grip: 21, over: 1.25, pop: 2.6, hard: 11.5, fall: 15.5, deep: { mu: 0.03, drag: 0.0015, hold: 0.85, soft: 1.5 } }
};

/** Off a crest without meaning to (`P.air`): the keys one rides with do no tricks in the air, unless Space is held there. Left alone, skis
 *  and board level out and turn to where they go (`settle`, 1/s), the edge is kept and takes the steering along, so that the turn goes on
 *  where it lands; and a trick that comes round not quite is forgiven a little (`forgive`). (Not in the slalom and the Big Air: their
 *  lists were ridden without it.) */
export const EASY_AIR = { settle: 6, forgive: 1.35 };

/** The board off the runs altogether (the splitboard tour): tracked spring snow over a soft base */
export const TOUR_BOARD_PARAMS = { ...BOARD_PARAMS, snow: () => 0.4, air: EASY_AIR, edges: { ...BOARD_PARAMS.edges, roll: 5.2 } };

/** The player's own skis and board in the open world (js/ski-theft.js): the runs as in the races, but beside them the deep snow
 *  carries and glides, as on the Pischahorn (js/missions-data-pischahorn.js); the races keep their numbers, and their times */
export const FREE_SKI_PARAMS = { ...SKI_PARAMS, mu: 0.03, turnRate: 2.3, snow: (x, z) => deepSnowAt(x, z), air: EASY_AIR, edges: { ...SKI_PARAMS.edges, roll: 5, over: 1.2, deep: { mu: 0.012, drag: 0.0015, hold: 0.88, soft: 1.8 } } };
export const FREE_BOARD_PARAMS = { ...BOARD_PARAMS, snow: (x, z) => deepSnowAt(x, z), air: EASY_AIR, edges: { ...BOARD_PARAMS.edges, roll: 5.2, deep: { mu: 0.012, drag: 0.0012, hold: 0.9, soft: 1.8 } } };

let groomed = null;
/** How deep the snow is at (x, z): 0 on a groomed run, 1 a few metres beside it (the `snow` of a rider's numbers) */
export function deepSnowAt(x, z) {
  groomed ??= SKI_PISTES.runs.filter((r) => r.groomed && r.pts?.length > 3).map((r) => {
    const m = r.w / 2 + 6; let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < r.pts.length; i += 2) { x0 = Math.min(x0, r.pts[i]); x1 = Math.max(x1, r.pts[i]); z0 = Math.min(z0, r.pts[i + 1]); z1 = Math.max(z1, r.pts[i + 1]); }
    return { pts: r.pts, half: r.w / 2, x0: x0 - m, x1: x1 + m, z0: z0 - m, z1: z1 + m };
  });
  let deep = 1;
  for (const r of groomed) {
    if (x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) continue;
    for (let i = 2; i < r.pts.length; i += 2) {
      const ax = r.pts[i - 2], az = r.pts[i - 1], dx = r.pts[i] - ax, dz = r.pts[i + 1] - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      deep = Math.min(deep, Math.max(0, (Math.hypot(x - ax - dx * t, z - az - dz * t) - r.half) / 4));
      if (!deep) return 0;
    }
  }
  return deep;
}

/** A rider at rest at (x, y, z), its skis or board pointing along `heading` */
export function createRider(x, y, z, heading = 0) {
  return {
    x, y, z, vx: 0, vy: 0, vz: 0, heading, airborne: false,
    lean: 0, edge: 0, brake: 0, tuck: 0, omega: 0,
    load: 1, skid: 0, deep: 0, snowT: 0, spring: 0, // (P.edges: the pressure on the snow in g, the sideways slide in m/s, the deep snow, the legs bent for a jump)
    // in the air: the board's rotation about the vertical (spin, rad, signed: + to the left) and about its own
    // lateral axis (flip, rad, + forwards); the grab's time; the time in the air and the highest point over the snow
    air: null,
    landing: null, // the last landing { quality, yawError, flipError, impact, ... } (stepRider sets it, the caller takes it)
    crashT: 0 // s: down after a crash, no control
  };
}

const _n = { x: 0, y: 1, z: 0 };
/** The snow's normal at (x, z) from a height function (central differences) */
export function surfaceNormal(height, x, z, out = { x: 0, y: 1, z: 0 }, e = 0.4) {
  const hx = (height(x + e, z) - height(x - e, z)) / (2 * e);
  const hz = (height(x, z + e) - height(x, z - e)) / (2 * e);
  const L = Math.hypot(hx, 1, hz);
  out.x = -hx / L; out.y = 1 / L; out.z = -hz / L;
  return out;
}

/** The snow's normal under a rider moving along (dx, dz): the slope along the way taken from behind (so that a lip
 *  is the ramp up to its edge, not the drop beyond it), across it from both sides */
export function trackNormal(height, x, z, dx, dz, out = { x: 0, y: 1, z: 0 }, e = 0.3) {
  const L = Math.hypot(dx, dz);
  if (L < 1e-6) return surfaceNormal(height, x, z, out, e);
  const ax = dx / L, az = dz / L;
  const h0 = height(x, z);
  const sa = (h0 - height(x - ax * e, z - az * e)) / e;
  const sb = (height(x + az * e, z - ax * e) - height(x - az * e, z + ax * e)) / (2 * e);
  const gx = sa * ax + sb * az, gz = sa * az - sb * ax;
  const n = Math.hypot(gx, 1, gz);
  out.x = -gx / n; out.y = 1 / n; out.z = -gz / n;
  return out;
}

export const riderSpeed = (r) => Math.hypot(r.vx, r.vy, r.vz);
export const travelHeading = (r, fallback = r.heading) => (Math.hypot(r.vx, r.vz) > 0.3 ? Math.atan2(r.vx, r.vz) : fallback);

/**
 * One step of the rider (dt <= ~1/60 s; js/missions-snow.js steps at 1/120). `input`: { steer (-1..1, + left), tuck
 * (0..1, W), brake (0..1, S), spin (-1..1, + left), flip (-1..1, + forwards), grab (bool) }; `height(x, z)`: the snow.
 * Returns the landing when this step landed (r.landing), else null.
 */
export function stepRider(r, input, dt, height, P = SKI_PARAMS) {
  const g = SNOW_GRAVITY, E = P.edges || null;
  r.landing = null;
  if (r.crashT > 0) {
    r.crashT = Math.max(0, r.crashT - dt);
    input = { steer: 0, tuck: 0, brake: 1, spin: 0, flip: 0, grab: false };
  }
  if (r.airborne) {
    const a = r.air;
    r.vy -= g * dt;
    const sp = riderSpeed(r), k = 1 / (1 + P.drag * 0.6 * sp * dt);
    r.vx *= k; r.vy *= k; r.vz *= k;
    r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt;
    a.time += dt;
    const trick = !P.air || input.grab, spinIn = trick ? Math.max(-1, Math.min(1, input.spin || 0)) : 0, flipIn = trick ? Math.max(-1, Math.min(1, input.flip || 0)) : 0;
    // (the rotation builds up quickly and runs on a little after the key is let go: ~40° more at full spin)
    a.spinRate += (spinIn * P.spinRate - a.spinRate) * Math.min(1, dt * (spinIn ? 7 : 9));
    a.flipRate += (flipIn * P.flipRate - a.flipRate) * Math.min(1, dt * (flipIn ? 7 : 9));
    a.spin += a.spinRate * dt;
    a.flip += a.flipRate * dt;
    r.heading += a.spinRate * dt;
    if (P.air && !trick) {
      const k = 1 - Math.exp(-P.air.settle * dt), turn = -yawError(r.heading, travelHeading(r), P.kind === 'board') * k;
      r.heading += turn; a.spin += turn; a.flip -= wrapPi(a.flip) * k;
      r.edge += Math.max(-E.roll * dt, Math.min(E.roll * dt, Math.max(-1, Math.min(1, input.steer || 0)) - r.edge));
    }
    if (input.grab) a.grab += dt;
    const ground = height(r.x, r.z);
    a.peak = Math.max(a.peak, r.y - ground);
    if (r.y <= ground) land(r, ground, height, P);
    return r.landing;
  }

  // On the snow
  const n = Math.hypot(r.vx, r.vz) > 0.5 ? trackNormal(height, r.x, r.z, r.vx, r.vz, _n) : surfaceNormal(height, r.x, r.z, _n);
  // (the velocity as it came, along the snow it was on: what the rider carries off a lip)
  const pvx = r.vx, pvy = r.vy - g * dt, pvz = r.vz;
  // the velocity in the slope's plane
  let vn = r.vx * n.x + r.vy * n.y + r.vz * n.z;
  r.vx -= vn * n.x; r.vy -= vn * n.y; r.vz -= vn * n.z;
  if (E) {
    // (the snow under the skis turns the rider: pressed into it in a hollow, light over a crest; smoothed by the legs)
    const load = Math.max(0, Math.min(2.6, n.y - vn / dt / g));
    r.load += (load - r.load) * Math.min(1, dt * 7);
    if (P.snow && (r.snowT -= dt) <= 0) { r.snowT = 0.1; r.deep = P.snow(r.x, r.z); }
  }
  // gravity along the slope
  r.vx += g * n.y * n.x * dt; r.vy += (-g + g * n.y * n.y) * dt; r.vz += g * n.y * n.z * dt;
  let speed = riderSpeed(r);
  // steering: the turn as tight as the edges hold (at speed) or a pivot (slow)
  const steer = Math.max(-1, Math.min(1, input.steer || 0));
  const brake = Math.max(0, Math.min(1, input.brake || 0));
  const tuck = Math.max(0, Math.min(1, input.tuck || 0));
  const hold = E ? P.maxLatG * g * Math.max(0.25, r.load) * (1 + (E.deep.hold - 1) * r.deep) : 0; // (m/s² the edges take)
  if (E) {
    // (over to the other edge quicker than up onto it: the turn itself throws the rider across)
    const rate = E.roll * (steer * r.edge < 0 ? 1.7 : 1) * dt;
    r.edge += Math.max(-rate, Math.min(rate, steer - r.edge));
    r.omega = r.edge * Math.min(P.turnRate, (hold * E.over) / Math.max(0.5, speed));
  } else r.omega = steer * Math.min(P.turnRate, Math.max(P.turnRate * 0.55, (P.maxLatG * g) / Math.max(0.5, speed)));
  r.heading += r.omega * dt;
  // the direction of the skis in the slope's plane
  const fx = Math.sin(r.heading), fz = Math.cos(r.heading);
  const fy = -(n.x * fx + n.z * fz) / n.y;
  const fl = Math.hypot(fx, fy, fz);
  const dx = fx / fl, dy = fy / fl, dz = fz / fl;
  // forward or backward along them (a rider going backwards rides switch)
  let par = r.vx * dx + r.vy * dy + r.vz * dz;
  let lx = r.vx - par * dx, ly = r.vy - par * dy, lz = r.vz - par * dz;
  const lat = Math.hypot(lx, ly, lz);
  // braking: the skis across, the sideways part kept as a skid and a strong friction; else carving
  // (P.brakeSkid: how much of the grip the brake takes; a snow plough keeps its edges, js/missions-data-sos.js)
  const grip = (E ? E.grip : P.grip) * (1 - (P.brakeSkid ?? 0.75) * brake);
  let keep = Math.exp(-grip * dt);
  if (E && lat > 1e-6) keep = Math.max(keep, 1 - (hold * (1 - 0.6 * brake) * dt) / lat);
  const lost = lat * (1 - keep);
  lx *= keep; ly *= keep; lz *= keep;
  // (the edges push square to the skis: nothing of it drives them on)
  if (E) r.skid += (lat - r.skid) * Math.min(1, dt * 12); else if (par >= 0) par += lost * P.carveKeep; else par -= lost * P.carveKeep;
  r.vx = par * dx + lx; r.vy = par * dy + ly; r.vz = par * dz + lz;
  // friction, drag, brake; poling when slow
  speed = riderSpeed(r);
  if (speed > 1e-6) {
    let decel = P.mu * g * n.y + (P.drag + (P.tuckDrag - P.drag) * tuck) * speed * speed + P.brake * brake;
    if (E) decel += r.deep * (E.deep.mu * g + E.deep.drag * speed * speed) + (P.brake * brake + P.mu * g) * (Math.min(1.6, r.load) - 1) * 0.6;
    const s2 = Math.max(0, speed - decel * dt);
    const k = s2 / speed;
    r.vx *= k; r.vy *= k; r.vz *= k;
    speed = s2;
  }
  if (tuck > 0 && speed < P.pushSpeed && !brake) {
    const a = P.push * tuck * dt * (par >= -0.1 ? 1 : -1);
    r.vx += dx * a; r.vy += dy * a; r.vz += dz * a;
    speed = riderSpeed(r);
  }
  if (speed > P.maxSpeed) { const k = P.maxSpeed / speed; r.vx *= k; r.vy *= k; r.vz *= k; speed = P.maxSpeed; }
  // the lean into the turn (atan(a / g)), the edge angle, the stance
  const latAcc = E ? Math.sign(r.omega) * Math.min(Math.abs(r.omega * speed), hold) : r.omega * speed;
  r.lean += (Math.max(-1.1, Math.min(1.1, Math.atan(latAcc / g))) - r.lean) * Math.min(1, dt * 10);
  r.brake += (brake - r.brake) * Math.min(1, dt * 8);
  r.tuck += (tuck - r.tuck) * Math.min(1, dt * 6);
  // the jump: the legs bent while Space is held, off the snow as it is let go, or with the lip that comes first
  let up = 0;
  if (E?.pop) {
    if (input.grab && !r.crashT) r.spring = Math.min(1, r.spring + dt * 3.5);
    else if (r.spring > 0) { up = E.pop * r.spring; r.spring = 0; }
  }
  // on along the slope; airborne where the snow falls away
  const y0 = r.y;
  r.x += r.vx * dt; r.z += r.vz * dt;
  const ground = height(r.x, r.z);
  const free = y0 + pvy * dt;
  if (up > 0.6) {
    r.vy += up;
    r.y = Math.max(ground, y0 + r.vy * dt);
    leave(r, speed, P);
  } else if (free > ground + P.airLift && Math.hypot(pvx, pvy, pvz) > 2) {
    // the snow falls away faster than the rider: off the lip with the velocity it came with
    const k = speed / Math.max(1e-6, Math.hypot(pvx, pvy, pvz));
    r.vx = pvx * k; r.vy = pvy * k; r.vz = pvz * k;
    r.y = free;
    if (r.spring > 0) { r.vy += E.pop * r.spring; r.spring = 0; }
    leave(r, speed, P);
  } else {
    r.y = ground;
  }
  return null;
}

function leave(r, speed, P) {
  r.airborne = true;
  r.skid = 0;
  if (!P.air) r.edge = 0;
  r.load = 1;
  r.air = { time: 0, spin: 0, flip: 0, spinRate: 0, flipRate: 0, grab: 0, peak: 0, x: r.x, z: r.z, speed, heading: travelHeading(r) };
}

/** The landing's verdict: the board's yaw off the direction of travel (rad; `switchOk`: either end first) and how far
 *  it is from upright after the flips -> 'clean' | 'sketchy' | 'crash' */
export function judgeLanding(yawError, flipError) {
  const y = Math.abs(yawError), f = Math.abs(flipError);
  if (y <= 0.45 && f <= 0.5) return 'clean'; // ±26°, ±29°
  if (y <= 0.85 && f <= 0.85) return 'sketchy'; // ±49°
  return 'crash';
}

/** The yaw error of a board pointing along `heading` against the travel direction (`switchOk`: backwards counts too) */
export function yawError(heading, travel, switchOk = true) {
  const d = wrapPi(heading - travel);
  if (!switchOk) return d;
  return Math.abs(d) > Math.PI / 2 ? wrapPi(d - Math.PI) : d;
}

function land(r, ground, height, P) {
  const a = r.air;
  const n = surfaceNormal(height, r.x, r.z, _n);
  const vn = r.vx * n.x + r.vy * n.y + r.vz * n.z;
  r.vx -= vn * n.x; r.vy -= vn * n.y; r.vz -= vn * n.z;
  r.y = ground;
  r.airborne = false;
  const travel = travelHeading(r);
  const switchOk = P.kind === 'board';
  const yawErr = yawError(r.heading, travel, switchOk);
  const flipErr = wrapPi(a.flip);
  const forgive = P.air?.forgive || 1;
  let quality = a.time < 0.25 ? 'clean' : judgeLanding(yawErr / forgive, flipErr / forgive);
  const E = P.edges;
  if (E && a.time >= 0.25) { // (how hard: onto the flat from high up the legs give way; the deep snow is softer)
    const impact = -vn / (1 + (E.deep.soft - 1) * r.deep);
    if (impact > E.fall) quality = 'crash'; else if (impact > E.hard && quality === 'clean') quality = 'sketchy';
  }
  const switchLanding = switchOk && Math.abs(wrapPi(r.heading - travel)) > Math.PI / 2;
  if (quality === 'crash') {
    r.vx *= 0.25; r.vy *= 0.25; r.vz *= 0.25;
    r.crashT = 1.6;
  } else {
    // the board snaps into the direction of travel (or the other end first: riding switch)
    r.heading = switchLanding ? travel + Math.PI : travel;
    if (quality === 'sketchy') { r.vx *= 0.8; r.vy *= 0.8; r.vz *= 0.8; }
  }
  r.landing = { quality, yawError: yawErr, flipError: flipErr, impact: -vn, time: a.time, spin: a.spin, flip: a.flip, grab: a.grab, peak: a.peak, takeoff: { x: a.x, z: a.z, speed: a.speed, heading: a.heading }, switchLanding };
  r.air = null;
}

// --- Tricks ----------------------------------------------------------------------------------------------------------
const SPIN_NAMES = { 180: '180', 360: '360', 540: '540', 720: '720', 900: '900', 1080: '1080', 1260: '1260', 1440: '1440' };

/**
 * The points of a jump: { time (s in the air), spin (rad, signed), flip (rad, signed), grab (s held), quality, peak (m) }
 * -> { points, name, spinDeg, flips, grabbed, quality }. The rotation counts in whole halves (180°) and the flips in
 * whole turns; a crash scores nothing, a sketchy landing 60 %.
 */
export function scoreJump({ time = 0, spin = 0, flip = 0, grab = 0, quality = 'clean', peak = 0 }) {
  const spinDeg = Math.round(Math.abs(spin) / Math.PI) * 180;
  const flips = Math.round(Math.abs(flip) / TAU);
  const grabbed = grab >= 0.25;
  let points = (spinDeg / 180) * 12 + flips * 30;
  if (grabbed) points += 10 + Math.min(10, (grab - 0.25) * 12);
  points += Math.min(15, time * 5) + Math.min(5, peak);
  const factor = quality === 'clean' ? 1 : quality === 'sketchy' ? 0.6 : 0;
  points = Math.round(points * factor);
  const parts = [];
  if (flips) parts.push(`${flips > 1 ? `${flips}x ` : ''}${flip > 0 ? 'Front' : 'Back'}flip`);
  if (spinDeg) parts.push(`${spin > 0 ? 'Backside' : 'Frontside'} ${SPIN_NAMES[spinDeg] || spinDeg}`);
  if (grabbed) parts.push('Grab');
  const name = parts.length ? parts.join(' ') : 'Straight air';
  return { points, name, spinDeg, flips, grabbed, quality };
}

// --- Gates and checkpoints -------------------------------------------------------------------------------------------
const LENGTHS = new WeakMap(); // a polyline -> the arc length at each of its points
function lengthsOf(pts) {
  let cum = LENGTHS.get(pts);
  if (cum?.length === pts.length / 2) return cum;
  cum = new Float64Array(pts.length / 2);
  for (let i = 1; i < cum.length; i++) {
    const L = Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]);
    cum[i] = cum[i - 1] + (L < 1e-9 ? 0 : L);
  }
  LENGTHS.set(pts, cum);
  return cum;
}
/**
 * The point and the unit tangent at arc length `s` along a flat polyline [x0, z0, x1, z1, ...]. Asked several times a step
 * by whoever rides along one: the lengths are kept with the polyline, whose points must not be moved afterwards
 */
export function pointAt(pts, s) {
  const cum = lengthsOf(pts), last = cum.length - 1;
  let lo = 1, hi = last; // (the first point at or beyond s, else the last)
  while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] >= s) hi = m; else lo = m + 1; }
  for (let k = lo; k <= last; k++) {
    const ax = pts[k * 2 - 2], az = pts[k * 2 - 1], bx = pts[k * 2], bz = pts[k * 2 + 1];
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 1e-9) continue; // (two points in one place)
    const t = Math.max(0, Math.min(1, (s - cum[k - 1]) / L));
    return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, tx: (bx - ax) / L, tz: (bz - az) * 1 / L, s };
  }
  return { x: pts[0], z: pts[1], tx: 0, tz: 1, s: 0 };
}

export function lineLength(pts) {
  let L = 0;
  for (let i = 2; i < pts.length; i += 2) L += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
  return L;
}

/** The smoothed direction of the polyline round arc length s (over ±span m): { tx, tz } */
function smoothTangent(pts, s, span = 15) {
  const a = pointAt(pts, Math.max(0, s - span)), b = pointAt(pts, s + span);
  const L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return { tx: (b.x - a.x) / L, tz: (b.z - a.z) / L };
}

/**
 * The slalom gates along a run: `count` gates from `from` m to `length - to` m, their centres alternately `offset` m
 * left and right of the run's line, `half` m from the centre to each pole. A gate: { i, x, z, tx, tz (the way
 * through), nx, nz (its left), half, colour ('red' | 'blue'), side (+1 left, -1 right), s }
 */
export function buildSlalomGates(pts, { count = 24, from = 45, to = 45, offset = 4, half = 3 } = {}) {
  const L = lineLength(pts);
  const gates = [];
  for (let i = 0; i < count; i++) {
    const s = from + ((L - from - to) * i) / Math.max(1, count - 1);
    const p = pointAt(pts, s);
    const { tx, tz } = smoothTangent(pts, s);
    const nx = tz, nz = -tx; // (the left of the direction of travel: heading + π/2 is the left in this frame)
    const side = i % 2 ? -1 : 1;
    gates.push({ i, x: p.x + nx * offset * side, z: p.z + nz * offset * side, tx, tz, nx, nz, half, colour: i % 2 ? 'blue' : 'red', side, s });
  }
  return gates;
}

/**
 * Whether the move a -> b crosses the line of the gate (its way through): null (not crossed, or far beside it: more
 * than `reach` m), else { pass: |offset| <= half + tolerance, offset (m, + left) }
 */
export function crossGate(gate, ax, az, bx, bz, { tolerance = 0.4, reach = 35 } = {}) {
  const d0 = (ax - gate.x) * gate.tx + (az - gate.z) * gate.tz;
  const d1 = (bx - gate.x) * gate.tx + (bz - gate.z) * gate.tz;
  if (!(d0 < 0 && d1 >= 0)) return null;
  const t = d0 / (d0 - d1);
  const px = ax + (bx - ax) * t, pz = az + (bz - az) * t;
  const offset = (px - gate.x) * gate.nx + (pz - gate.z) * gate.nz;
  if (Math.abs(offset) > reach) return null;
  return { pass: Math.abs(offset) <= gate.half + tolerance, offset };
}

/**
 * The slalom's bookkeeping for a move a -> b: the next gate (and any later one crossed meanwhile, the ones before it
 * missed) passed or missed. state: { gates, next, passed, missed, penaltyMs, results: ['pass' | 'miss' | null] }.
 * Returns the events [{ i, pass }]
 */
export function updateSlalom(state, ax, az, bx, bz, penaltyMs = 3000) {
  const events = [];
  for (let k = state.next; k < Math.min(state.gates.length, state.next + 3); k++) {
    const hit = crossGate(state.gates[k], ax, az, bx, bz);
    if (!hit) continue;
    // the gates skipped on the way: missed
    for (let j = state.next; j < k; j++) { state.results[j] = 'miss'; state.missed++; state.penaltyMs += penaltyMs; events.push({ i: j, pass: false }); }
    state.results[k] = hit.pass ? 'pass' : 'miss';
    if (hit.pass) state.passed++; else { state.missed++; state.penaltyMs += penaltyMs; }
    events.push({ i: k, pass: hit.pass });
    state.next = k + 1;
    break;
  }
  return events;
}

/** Checkpoints every ~`spacing` m along a polyline (the last one at its end): [{ i, x, z, tx, tz, s }] */
export function buildCheckpoints(pts, spacing = 110, first = 60) {
  const L = lineLength(pts);
  const n = Math.max(1, Math.round((L - first) / spacing));
  const out = [];
  for (let i = 0; i <= n; i++) {
    const s = Math.min(L, first + ((L - first) * i) / n);
    const p = pointAt(pts, s);
    const { tx, tz } = smoothTangent(pts, s, 6);
    out.push({ i, x: p.x, z: p.z, tx, tz, s });
  }
  return out;
}

/**
 * The checkpoints in order: the next one within `radius` m is taken; standing at a later one (a shortcut) takes
 * nothing and reports the one missed. state: { cps, next, skipped (index | null) }. Returns 'next' | 'skipped' | null
 */
export function updateCheckpoints(state, x, z, radius = 8) {
  const cp = state.cps[state.next];
  if (!cp) return null;
  if (Math.hypot(cp.x - x, cp.z - z) <= radius) { state.next++; state.skipped = null; return 'next'; }
  for (let k = state.next + 1; k < state.cps.length; k++) {
    const c = state.cps[k];
    if (Math.hypot(c.x - x, c.z - z) <= radius) { state.skipped = state.next; return 'skipped'; }
  }
  return null;
}

// --- The places ------------------------------------------------------------------------------------------------------
// The Davos Vertical (OSM w1202616660): 987 m and 423 m of drop from below the Jakobshorn's Brämabüel side down to the
// Bolgen meadows, 22 m wide; the start house at its top (228.8, 2003.3), the finish at its foot (-445.5, 1356.5)
export const SLALOM_RUN_ID = 'w1202616660';
const SLALOM_FALLBACK = [228.8, 2003.3, 130, 1857.2, -428.8, 1363.1, -445.5, 1356.5];
export const slalomRun = (runs = SKI_PISTES.runs) => runs.find((r) => r.id === SLALOM_RUN_ID)?.pts || SLALOM_FALLBACK;
export const SLALOM_GATES = 24;
export const SLALOM_MISS_MS = 3000;
export const SLALOM_MAX_MISSES = 3;

// The JatzPark's big air, on the open slope between the Jatz Junior T-bar and the Jakobshorn's piste, 35 m and more from both (it
// used to jump over the T-bar): the in-run from the top of the park down to the kicker; the kicker 3.6 m high, its lip 35° up from the slope; a table and the
// landing hill beyond it (js/missions-snow.js builds them and adds them to the snow's height: bigAirProfile)
export const BIG_AIR = {
  start: { x: 1672.9, z: 3113.2 },
  kicker: { x: 1595.3, z: 3082.2, heading: -1.95 }, // the foot of the kicker, its axis down the in-run
  kickerLength: 11.5, kickerHeight: 3.6, kickerWidth: 7,
  table: 9, landingDrop: 0.14, landingWidth: 22 // m of table past the lip; extra height lost per m past it; width
};
export const BIG_AIR_JUMPS = 3;

/**
 * The extra snow of the kicker, its table and the landing hill over the terrain at (x, z) (m, 0 elsewhere):
 * along the axis u (from the kicker's foot), across it v
 */
export function bigAirProfile(x, z, park = BIG_AIR) {
  const k = park.kicker;
  const ax = Math.sin(k.heading), az = Math.cos(k.heading);
  const dx = x - k.x, dz = z - k.z;
  const u = dx * ax + dz * az, v = dx * az - dz * ax;
  const L = park.kickerLength, H = park.kickerHeight;
  if (u < -2 || u > L + park.table + H / park.landingDrop + 4) return 0;
  const R = (L * L + H * H) / (2 * H); // the transition's radius through the foot and the lip
  const side = (half, edge) => { const a = Math.abs(v); return a <= half ? 1 : a >= half + edge ? 0 : 0.5 + 0.5 * Math.cos(((a - half) / edge) * Math.PI); };
  if (u <= L) {
    if (u < 0) return 0;
    const h = R - Math.sqrt(Math.max(0, R * R - u * u));
    return h * side(park.kickerWidth / 2, 1.5);
  }
  // the gap down to the table, then the table, then the landing falling away
  const tableH = H * 0.75;
  const w = side(park.landingWidth / 2, 4);
  if (u <= L + 1.5) return Math.max(tableH, H - (u - L) * 0.5) * Math.max(w, side(park.kickerWidth / 2, 1.5));
  if (u <= L + park.table) return tableH * w;
  return Math.max(0, tableH - (u - L - park.table) * park.landingDrop) * w;
}

/** Along the big air's axis: u of (x, z) from the kicker's foot (the lip at kickerLength) */
export function bigAirU(x, z, park = BIG_AIR) {
  const k = park.kicker;
  return (x - k.x) * Math.sin(k.heading) + (z - k.z) * Math.cos(k.heading);
}

// --- The missions ----------------------------------------------------------------------------------------------------
const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`);
const headingAlong = (pts, s = 0, ahead = 12) => { const a = pointAt(pts, s), b = pointAt(pts, s + ahead); return Math.atan2(b.x - a.x, b.z - a.z); };

/** A line across the end of a polyline (the finish), as a gate `half` m wide each side */
function finishLine(pts, half) {
  const L = lineLength(pts);
  const p = pointAt(pts, L);
  const { tx, tz } = smoothTangent(pts, L - 10, 10);
  return { i: -1, x: p.x, z: p.z, tx, tz, nx: tz, nz: -tx, half, s: L };
}

export const SLALOM_MISSION = {
  id: 'ski-slalom',
  board: 'ski-slalom-2', // (js/leaderboard.js; supabase/migrations holds its limits)
  title: 'Slalom on the Davos Vertical',
  intro: `Race day on the Jakobshorn: the Davos Vertical is set with ${SLALOM_GATES} slalom gates, red and blue. Ski down through every gate (between its two poles) and over the finish line. Steer A/D, tuck W, skis across to brake S. A missed gate costs ${SLALOM_MISS_MS / 1000} s, the ${SLALOM_MAX_MISSES + 1}th disqualifies.`,
  mode: 'person',
  season: 'winter',
  time: 'midday',
  features: ['skis'],
  course: 'slalom', // (js/missions-snow.js sets the gates, the start house and the finish)
  // (a bot through all the gates, braking before the turns at 20 m/s: 56 s, at 16 m/s: 66 s; flat out it skids past them)
  bonusMs: 62 * 1000,
  medals: { gold: 62000, silver: 80000, bronze: 110000 },
  colour: '#e3262e',
  icon: 'ski',
  finish: 'In the finish area of the Davos Vertical: the crowd cheers, the skis come off.',
  pin: { x: -452, z: 1372 },
  get start() {
    const pts = slalomRun();
    return { x: pts[0], z: pts[1], heading: headingAlong(pts, 0, 25) };
  },
  props: [],
  createState() {
    const pts = slalomRun();
    const gates = buildSlalomGates(pts, { count: SLALOM_GATES });
    return { pts, gates, finishLine: finishLine(pts, 16), next: 0, passed: 0, missed: 0, penaltyMs: 0, results: gates.map(() => null), prev: null, finished: false, last: null };
  },
  update(ctx, state) {
    if (ctx.mode !== 'person') { state.prev = null; return; }
    const p = state.prev;
    if (p && Math.hypot(ctx.x - p.x, ctx.z - p.z) < 40) {
      const events = updateSlalom(state, p.x, p.z, ctx.x, ctx.z, SLALOM_MISS_MS);
      if (events.length) state.last = { ...events[events.length - 1], t: ctx.t };
      if (state.next >= state.gates.length && crossGate(state.finishLine, p.x, p.z, ctx.x, ctx.z, { reach: 40 })) state.finished = true;
    }
    state.prev = { x: ctx.x, z: ctx.z };
  },
  summary(state) {
    return [msg('{a} of {b} gates clean · {c} missed{s}', '{a} von {b} Toren sauber · {c} verpasst{s}', { a: state.passed, b: state.gates.length, c: state.missed, s: state.missed ? ` (+${(state.missed * SLALOM_MISS_MS) / 1000} s)` : '' })];
  },
  objectives: [
    {
      id: 'gates',
      title: `Through the ${SLALOM_GATES} gates`,
      titleText: () => msg('Through the {n} gates', 'Durch alle {n} Tore', { n: SLALOM_GATES }),
      check(ctx, state) {
        const n = state.gates.length, g = state.gates[state.next];
        const fail = state.missed > SLALOM_MAX_MISSES ? msg('Disqualified: {n} gates missed.', 'Disqualifiziert: {n} Tore verpasst.', { n: state.missed }) : null;
        const pen = (state.missed * SLALOM_MISS_MS) / 1000;
        const text = msg('Gate {g}/{of} · {c} clean{missed}', (p) => `Tor ${p.g}/${p.of} · ${p.c} sauber${p.m ? ` · ${p.m} verpasst (+${p.s} s)` : ''}`,
          { g: Math.min(n, state.next + 1), of: n, c: state.passed, missed: state.missed ? ` · ${state.missed} missed (+${pen} s)` : '', m: state.missed, s: pen });
        const last = state.last;
        const hint = last && !last.pass && ctx.t - last.t < 2500 ? msg('Gate {n} missed: +{s} s', 'Tor {n} verpasst: +{s} s', { n: last.i + 1, s: SLALOM_MISS_MS / 1000 }) : null;
        return { done: state.next >= n, progress: state.next / n, text, target: g ? { x: g.x, z: g.z, r: g.half, style: 'plain' } : null, hint, fail };
      }
    },
    {
      id: 'finish',
      title: 'Over the finish line',
      check(ctx, state) {
        const f = state.finishLine;
        return { done: state.finished, progress: null, text: msg('{d} to the finish', '{d} bis zum Ziel', { d: fmtDist(Math.hypot(f.x - ctx.x, f.z - ctx.z)) }), target: { x: f.x, z: f.z }, hint: null };
      }
    }
  ]
};

/** Whether a take-off was the kicker's (off its lip, not a bump beside it) */
export function offTheKicker(takeoff, park = BIG_AIR) {
  if (!takeoff) return false;
  const k = park.kicker;
  const ax = Math.sin(k.heading), az = Math.cos(k.heading);
  const dx = takeoff.x - k.x, dz = takeoff.z - k.z;
  const u = dx * ax + dz * az, v = dx * az - dz * ax;
  return u > park.kickerLength - 4 && u < park.kickerLength + 2.5 && Math.abs(v) < park.kickerWidth / 2 + 1.5;
}

/** A landing of the board scored into the big air's state (only a jump off the kicker counts); returns the jump or null */
export function recordBigAirJump(state, landing, park = BIG_AIR) {
  if (!landing || state.jumps.length >= BIG_AIR_JUMPS || !offTheKicker(landing.takeoff, park)) return null;
  const jump = { ...scoreJump(landing), time: landing.time };
  state.jumps.push(jump);
  return jump;
}

export const bigAirTotal = (state) => state.jumps.reduce((a, j) => a + j.points, 0);

export const BIG_AIR_MISSION = {
  id: 'big-air',
  title: 'Snowboard Big Air in the JatzPark',
  intro: 'The JatzPark has built its big air kicker. Three jumps, judged by the tricks: ride down the in-run onto the kicker, then in the air spin with A/D, flip with W/S and hold Space to grab. Land with the board along the way you are going (switch counts) and upright. The points of all three jumps count.',
  mode: 'person',
  season: 'winter',
  time: 'midday',
  features: ['board'],
  park: BIG_AIR, // (js/missions-snow.js builds the kicker and adds it to the snow)
  scoreMode: true,
  score: (state) => bigAirTotal(state),
  bonusMs: 3 * 60 * 1000,
  medals: { gold: 200, silver: 120, bronze: 50 },
  colour: '#8a4dff',
  icon: 'snowboard',
  finish: 'Three jumps in the JatzPark: the judges have their scores.',
  get start() {
    const s = BIG_AIR.start, k = BIG_AIR.kicker;
    return { x: s.x, z: s.z, heading: Math.atan2(k.x - s.x, k.z - s.z) };
  },
  props: [],
  createState() { return { jumps: [], penaltyMs: 0, airborne: false, note: null }; },
  update() {},
  summary(state) { return state.jumps.map((j, i) => msg('Jump {n}: {name} · {quality} landing · {pts} pts', 'Sprung {n}: {name} · Landung {quality} · {pts} Pkt.', { n: i + 1, name: j.name, quality: j.quality, pts: j.points })); },
  objectives: Array.from({ length: BIG_AIR_JUMPS }, (_, i) => ({
    id: `jump${i + 1}`,
    title: `Jump ${i + 1} of ${BIG_AIR_JUMPS}`,
    titleText: () => msg('Jump {n} of {of}', 'Sprung {n} von {of}', { n: i + 1, of: BIG_AIR_JUMPS }),
    check(ctx, state) {
      const k = BIG_AIR.kicker, last = state.jumps[state.jumps.length - 1];
      const lip = { x: k.x + Math.sin(k.heading) * BIG_AIR.kickerLength, z: k.z + Math.cos(k.heading) * BIG_AIR.kickerLength };
      const text = last ? msg('{name}: {pts} pts · total {total}', '{name}: {pts} Pkt. · total {total}', { name: last.name, pts: last.points, total: bigAirTotal(state) })
        : msg('{d} to the kicker', '{d} bis zum Kicker', { d: fmtDist(Math.hypot(lip.x - ctx.x, lip.z - ctx.z)) });
      const hint = state.airborne ? 'Spin A/D · flip W/S · grab Space' : state.note || (ctx.mode === 'person' ? 'Down to the kicker: tuck (W) for speed' : null);
      return { done: state.jumps.length > i, progress: null, text, target: state.airborne ? null : { x: lip.x, z: lip.z }, hint };
    }
  }))
};

export const SNOW_MISSIONS = [SLALOM_MISSION, BIG_AIR_MISSION];

// The runtime's moving texts (js/missions-snow.js), with their German beside them (js/messages.js)
export const SNOW_TEXT = {
  /** The slalom's toast for a gate gone by */
  gateMissed: (n) => msg('Gate {n} missed', 'Tor {n} verpasst', { n })
};
