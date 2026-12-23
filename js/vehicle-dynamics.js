// js/vehicle-dynamics.js
// The forces on a wheeled vehicle: what its engine pushes with, what the ground under it holds, and the slope it stands on.
// js/controllers.js updateCar and updateCyclist step it, in the open world and in the missions (but the two on winter roads,
// which reckon slope and tyres themselves: controllers.freePhysics). Pure functions, no three.js: tests/vehicle-dynamics.test.mjs.
//
// Along the heading: the engine's pull is what its power gives at the speed (power / v), at most `pull`, at most what the
// driven axle's tyres hold on this ground; against it air, rolling and engine drag; the slope adds g·sin θ. Across it the
// tyres share their grip between turning and pulling (the caller's business: gripFor), and a cross slope draws the
// vehicle down it.
//
// It is meant to be driven, not to be fought: the tyres never spin (a traction control: the pull ends where the grip does),
// the brakes never lock, a vehicle left standing on a road stays there, and on a road every one of them climbs at a walking
// pace at least, in the snow too. Off the road the ground decides: on what is too steep for its tyres a vehicle slides back.
//
// A ground: { mu (grip, 1: dry asphalt), roll (m/s² of rolling resistance on top of the vehicle's), paved }
// The state of the vehicle's damage (js/vehicle-damage.js effects): { power, brake } factors, dead (the engine is off)

const G = 9.81;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** The grounds: grip dry and wet, rolling resistance. In winter the roads are cleared but white, the rest lies under snow */
export const GROUNDS = {
  road: { mu: 1, wet: 0.76, roll: 0, paved: true },
  gravel: { mu: 0.68, wet: 0.6, roll: 0.22, paved: false },
  grass: { mu: 0.56, wet: 0.42, roll: 0.5, paved: false },
  snowRoad: { mu: 0.55, wet: 0.5, roll: 0.08, paved: true },
  snow: { mu: 0.38, wet: 0.34, roll: 0.8, paved: false }
};
/** The ground of `surface` ('road' | 'gravel' | 'grass') in the season, `wet` 0..1 (js/weather.js), into `out` */
export function groundOf(surface, { winter = false, wet = 0 } = {}, out = {}) {
  const g = winter ? (surface === 'road' ? GROUNDS.snowRoad : GROUNDS.snow) : GROUNDS[surface] || GROUNDS.grass;
  out.mu = g.mu + (g.wet - g.mu) * clamp(wet, 0, 1);
  // (a track trodden and driven on is firmer than the open snow)
  if (winter && surface === 'gravel') out.mu *= 1.18;
  out.roll = winter && surface === 'gravel' ? g.roll * 0.45 : g.roll;
  out.paved = g.paved;
  return out;
}
export const DRY_ROAD = Object.freeze({ mu: 1, roll: 0, paved: true });

// How much of the weight stands on the driven axle on the flat
const SHARE = { rwd: 0.52, fwd: 0.6, awd: 1 };
// On a road the pull never falls under what climbs at this (m/s²) up to WALK m/s
const CREEP = 0.7, WALK = 3;

/** The grip (m/s²) all the tyres have: `tyres` (a drive's grip, on dry asphalt), the ground, the slope's angle */
export function gripFor(tyres, dyn, ground, cos) {
  const off = ground.paved ? 1 : dyn?.offroad ?? 1;
  return tyres * Math.min(1, ground.mu * off) * cos;
}

/** What the driven axle can push with (m/s²) up the slope of `sin` in the direction pushed */
export function tractionFor(dyn, ground, sin, cos) {
  const off = ground.paved ? 1 : dyn.offroad ?? 1;
  // (uphill the weight shifts onto the rear axle)
  const share = dyn.layout === 'awd' ? 1 : clamp(SHARE[dyn.layout] + (dyn.layout === 'rwd' ? 1 : -1) * dyn.cg * sin, 0.25, 0.95);
  return Math.min(1.05, ground.mu * off) * G * cos * share;
}

const CAUGHT = 2.5, CATCH = 2; // m/s, m/s²: how fast it may roll back and still be caught, and how hard

/** The engine's pull (m/s²) at `speed` with the pedal down, before the tyres have their say */
export function enginePull(dyn, mass, speed) {
  const v = Math.max(1, Math.abs(speed));
  let power = dyn.power;
  if (dyn.assist) power += dyn.assist.power * clamp((dyn.assist.to - v) / 1.5 + 1, 0, 1);
  return Math.min(dyn.pull, (power * 1000) / (mass * v));
}

/**
 * The speed along the heading after `dt` seconds (short steps: ~1/120 s). `throttle` −1..1 (against the motion: the brake);
 * `drive` a handling table (speed, reverseSpeed, brake, coast), `dyn` its DYNAMICS, `mass` kg, `grade` the ground's rise over
 * run ahead (+ uphill along the heading), `ground` groundOf(), `damage` effects or null.
 */
export function stepSpeed(speed, throttle, dt, { drive, dyn, mass, grade = 0, ground = DRY_ROAD, damage = null }) {
  const cos = 1 / Math.sqrt(1 + grade * grade), sin = grade * cos;
  const still = Math.abs(speed) < 0.05, braking = !still && speed * throttle < 0;
  const pushing = throttle !== 0 && !braking && !damage?.dead;
  const slope = -G * sin; // (along the heading)
  const holds = Math.min(1.05, ground.mu * (ground.paved ? 1 : dyn.offroad ?? 1)) * G * cos; // (all four wheels)

  let push = 0;
  if (pushing) {
    const dir = Math.sign(throttle), limit = dir > 0 ? drive.speed : drive.reverseSpeed;
    if (speed * dir < limit) {
      push = enginePull(dyn, mass, speed) * (damage?.power ?? 1);
      if (ground.paved && speed * dir < WALK) push = Math.max(push, -slope * dir + dyn.roll + ground.roll + CREEP);
      const traction = tractionFor(dyn, ground, sin * dir, cos);
      push = Math.min(push, ground.paved && speed * dir < WALK ? Math.max(traction, -slope * dir + dyn.roll + ground.roll + CREEP) : traction);
      push *= dir * Math.abs(throttle);
    }
  }
  // What only ever slows it down: the wheels' and the air's drag, the engine's on the overrun, the brakes
  let drag = (dyn.roll + ground.roll) * cos;
  if (!pushing && !braking) drag += drive.coast + (dyn.regen ?? 0) * Math.min(1, Math.abs(speed) / 5);
  // (soft ground a mission lays out, the quad's mud: it holds the wheels back, the faster the more)
  if (drive.sink) drag += drive.sink + drive.drag * speed * speed;
  if (braking) drag += Math.min(Math.abs(throttle) * drive.brake * (damage?.brake ?? 1), holds);

  // Creeping backwards with nobody on the pedal (stopped on a climb, the reverse caught for a moment): the driver's foot
  // goes to the brake, it does not roll off down the hill
  else if (!pushing && speed < 0 && speed > -CAUGHT) drag += ground.paved ? Math.abs(slope) + CATCH : Math.min(Math.abs(slope) + CATCH, holds);

  // Standing with nobody on the pedal: the handbrake, as long as the tyres hold. (With the pedal down on what is too
  // steep it does not roll back either, until the tyres themselves let go.)
  if (still && (!pushing || push * slope < 0) && Math.abs(slope) <= (ground.paved ? Infinity : holds)
    && (!pushing || Math.abs(push) <= Math.abs(slope) + drag)) return 0;

  const free = speed + (push + slope) * dt;
  const airDrag = (0.6 * dyn.cda) / mass;
  const slowed = Math.max(0, Math.abs(free) - drag * dt) / (1 + airDrag * Math.abs(free) * dt);
  // (rolling to a stop on a slope, the handbrake again instead of rolling the other way)
  if (free * speed < 0 && !pushing && (ground.paved || Math.abs(slope) <= holds)) return 0;
  return Math.sign(free) * slowed;
}

// Over a crest: how long it looks ahead (s), how far (m) the road must fall away under the free path before the wheels let
// go, and how fast at most (m/s) the vehicle leaves the ground's own way, and how high (m) it gets at most: a hop, not a flight
export const HOP = { look: 0.2, gap: 0.09, minSpeed: 8, maxRise: 2.4, high: 0.4 };
/**
 * Does a vehicle leave the ground here? `behind`, `here`, `ahead`: the ground's height HOP.look seconds back, under it and that far
 * on. The speed up (m/s) it takes off with, or null: the road does not fall away fast enough.
 */
export function takeOff(speed, behind, here, ahead) {
  if (!(Math.abs(speed) >= HOP.minSpeed)) return null;
  const T = HOP.look, up = (here - behind) / T, on = (ahead - here) / T;
  if (!(here + up * T - (G * T * T) / 2 - ahead > HOP.gap)) return null;
  return Math.min(up, on + HOP.maxRise);
}

// Tipping: the share of the still sum's hold a body on springs has, how steep a cross slope counts at most (left standing on one it
// does not fall over), the angle at which it lies on its side, how long it lies there and how long it takes back onto its wheels (s)
export const TIP = { firm: 0.85, bank: 0.55, side: 1.5, lies: 1.3, up: 0.9 };
/** The height of `dyn`'s centre of gravity (m) over a wheelbase; a quad's rider leans into the bend */
export const tipHeight = (dyn, wheelbase) => Math.max(0.3, (dyn.lean ?? dyn.cg) * wheelbase);
/**
 * A vehicle over its outer wheels, one step: `tip` { a (angle, rad, + the left side up), v (rad/s), down (on its side: ±1), t }.
 * `pull`: what the tyres push it sideways with (m/s², + to the left), `bank` the ground's rise to the left, `half` half the
 * track, `height` of its centre of gravity, `still`: it has stopped. Returns 'over' when it falls on its side, 'up' when it
 * stands again, else null. On two wheels it comes back by itself once the steering lets go, up to the point of balance.
 */
export function stepTip(tip, dt, pull, bank, half, height, still) {
  if (tip.down) {
    if (still || tip.t > 0) tip.t += dt;
    const k = clamp((tip.t - TIP.lies) / TIP.up, 0, 1);
    tip.a = tip.down * TIP.side * (1 - k * k * (3 - 2 * k));
    if (k < 1) return null;
    tip.a = tip.v = tip.down = tip.t = 0;
    return 'up';
  }
  const slope = Math.atan(clamp(bank, -TIP.bank, TIP.bank)), out = pull * Math.cos(slope) + G * Math.sin(slope);
  const s = tip.a ? Math.sign(tip.a) : tip.v ? Math.sign(tip.v) : Math.sign(out);
  if (!s) return null;
  const r = Math.hypot(half, height), at = Math.atan2(height, half) + Math.abs(tip.a);
  const turn = (s * out * r * Math.sin(at) - G * Math.cos(slope) * r * Math.cos(at) * TIP.firm) / (1.35 * r * r);
  if (!tip.a && turn <= 0 && s * tip.v <= 0) { tip.v = 0; return null; }
  tip.v += s * turn * dt;
  const a = tip.a + tip.v * dt;
  if (a * s <= 0) { tip.a = tip.v = 0; return null; } // (back on all four)
  tip.a = a;
  if (Math.abs(a) < TIP.side) return null;
  tip.a = s * TIP.side; tip.v = 0; tip.down = s; tip.t = 0;
  return 'over';
}

/**
 * How a cross slope draws a vehicle sideways (m/s², + to the left): `bank` the ground's rise over run to the left, `grip`
 * the tyres' (gripFor). A little at speed (one steers against it), all of it
 * where the tyres cannot hold it (the caller takes off what they do hold).
 */
export function crossPull(bank, speed, grip) {
  const down = (-G * bank) / Math.sqrt(1 + bank * bank);
  return down * (Math.abs(down) > grip ? 1 : 0.3 * Math.min(1, Math.abs(speed) / 8)) + 0; // (+ 0: no minus nought)
}
