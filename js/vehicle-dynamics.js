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
  snow: { mu: 0.38, wet: 0.34, roll: 0.8, paved: false },
  ice: { mu: 0.28, wet: 0.18, roll: 0.04, paved: false } // (the lake's, with a little snow blown over it)
};
/** The ground of `surface` ('road' | 'gravel' | 'grass') in the season, `wet` 0..1 (js/weather.js), into `out` */
export function groundOf(surface, { winter = false, wet = 0 } = {}, out = {}) {
  const g = surface === 'ice' ? GROUNDS.ice : winter ? (surface === 'road' ? GROUNDS.snowRoad : GROUNDS.snow) : GROUNDS[surface] || GROUNDS.grass;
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
export const TIP = { firm: 0.85, bank: 0.55, moving: 0.7, side: 1.5, lies: 1.3, up: 0.9 };
/** The height of `dyn`'s centre of gravity (m) over a wheelbase; a quad's rider leans into the bend */
export const tipHeight = (dyn, wheelbase) => Math.max(0.3, (dyn.lean ?? dyn.cg) * wheelbase);
/**
 * A vehicle over its outer wheels, one step: `tip` { a (angle, rad, + the left side up), v (rad/s), down (on its side: ±1), t }.
 * `pull`: what the tyres push it sideways with (m/s², + to the left), `bank` the ground's rise to the left, `half` half the
 * track, `height` of its centre of gravity, `still`: it has stopped. Returns 'over' when it falls on its side, 'up' when it
 * stands again, else null. On two wheels it comes back by itself once the steering lets go, up to the point of balance.
 * `tip.stays`: on its side it stays there, until somebody puts it back up (rightTip: the tow truck). Else (a quad, which its
 * rider pushes over by hand) it gets up by itself after a moment.
 */
export function stepTip(tip, dt, pull, bank, half, height, still) {
  if (tip.down) {
    if (tip.stays && !tip.rising) { tip.a = tip.down * TIP.side; return null; }
    if (still || tip.t > 0) tip.t += dt;
    const k = clamp((tip.t - TIP.lies) / TIP.up, 0, 1);
    tip.a = tip.down * TIP.side * (1 - k * k * (3 - 2 * k));
    if (k < 1) return null;
    tip.a = tip.v = tip.down = tip.t = 0; tip.rising = false;
    return 'up';
  }
  const most = still ? TIP.bank : TIP.moving, slope = Math.atan(clamp(bank, -most, most)), out = pull * Math.cos(slope) + G * Math.sin(slope);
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

/** Puts a vehicle that lies on its side back on its wheels (stepTip eases it up). False: it does not lie */
export function rightTip(tip) {
  if (!tip?.down) return false;
  if (!tip.rising) { tip.rising = true; tip.t = TIP.lies; }
  return true;
}
/**
 * How a vehicle on its side lies: `down` ±1 (+: fallen onto its right), `halfW` and `top` (m) of its box, `heading`. It turned about its
 * outer wheels: { a (the angle, rad), dx, dy, dz (how far its origin moved), box: { dx, dz, halfW, top } (the box it now fills) }
 */
export function lyingPose(down, halfW, top, heading) {
  const a = down * TIP.side, w = halfW * 0.96, over = Math.sign(a) * w * (1 - Math.cos(a)), lx = Math.cos(heading), lz = -Math.sin(heading);
  const out = over + Math.sign(a) * (top / 2);
  return { a, dx: -lx * over, dy: w * Math.abs(Math.sin(a)), dz: -lz * over, box: { dx: -lx * out, dz: -lz * out, halfW: top / 2, top: 2 * halfW } };
}

// What throws a vehicle over in earnest is seldom the bend alone, on a dry road its tyres slide first. It is:
/**
 * - the meadow beside the road, into which its wheels dig when it slides sideways: what they brake its slide (`slip`, m/s) with
 *   on top of the tyres (m/s²). Nothing on a road and on ice, less in snow and on gravel than in a meadow.
 */
export function digIn(slip, ground) {
  if (ground.paved || ground.roll < 0.05) return 0;
  return Math.min(16, Math.max(0, Math.abs(slip) - 3.5) * 2.4) * Math.min(1, ground.roll * 2) * (ground.mu < 0.45 ? 0.6 : 1);
}
/**
 * - the swing from one side to the other, the steering thrown over: the body on its springs comes over from the one side while the
 *   tyres already push to the other. `pull` with it, `tip.was` the pull it still leans to; the taller, the more.
 */
export function swayed(tip, pull, dt, half, height) {
  tip.was = (tip.was || 0) + (pull - (tip.was || 0)) * (1 - Math.exp(-dt / 0.4));
  return pull * tip.was < 0 ? pull - tip.was * 1.1 * Math.min(1, height / half) : pull;
}
/** - a blow: how fast (rad/s) one of 1 m/s across tips it, by the height of its centre of gravity */
export const tipKickOf = (height) => 0.26 * clamp(height / 0.74, 0.8, 1.2);
/**
 * The blow of a collision as js/controllers.js tipKick takes it (m/s, + lifts the left side): struck in the flank by `kick` m/s it
 * goes over away from the blow; with one front wheel onto the other vehicle, that side climbs up it. `a` the vehicle (x, z, sin, cos,
 * halfW), `hit` the contact (js/vehicle-physics.js: the point x, z, the normal nx, nz towards the vehicle)
 */
export function blowOver(a, hit, kick) {
  const across = hit.nx * a.cos - hit.nz * a.sin, along = -(hit.nx * a.sin + hit.nz * a.cos);
  const off = clamp(((hit.x - a.x) * a.cos - (hit.z - a.z) * a.sin) / a.halfW, -1, 1), corner = Math.max(0, Math.abs(off) - 0.35) / 0.65;
  return -across * kick + Math.max(0, along) * Math.sign(off) * corner * Math.max(0, kick - 4) * 1.3;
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

// --- Two axles ---------------------------------------------------------------------------------------------------------
// Turning, each axle with tyres of its own (js/controllers.js updateCar): the front ones are steered, the rear ones follow,
// each holds as much as its share of the weight lets it, and less across the more it pushes, brakes or slides. So the tail
// steps out when it is unloaded (off the gas, on the brakes in a bend), when the engine takes the grip of the rear tyres, and
// at once when the handbrake locks them. What a driver's hands do by themselves is in it too: in a slide the wheel runs
// into it (CASTER), and an ESP (dyn.esp, 0 to 1) turns the vehicle back to where it is steered, but for the handbrake.

/** AXLES: the slip angle (rad) the tyres hold best at; what a locked wheel holds of it; the share of the front wheels' run
 *  into a slide; the speeds (m/s) between which a vehicle goes over from rolling where its wheels point to sliding on them */
export const AXLES = { peak: 0.13, locked: 0.62, caster: 0.72, free: 0.05, slow: 2.2, fast: 5 };
// Of the whole, what an axle's tyres hold across at the slip angle a: up to the peak, a little less beyond it
const hold = (a) => { const x = a / AXLES.peak, m = Math.abs(x); return m < 1 ? x * (1.5 - 0.5 * x * x) : Math.sign(x) * Math.max(0.8, 1 - 0.05 * (m - 1)); };

/** The angle (rad, + to the left) the front wheels run into a slide by themselves: `v` the sideways speed at them */
export function casterAngle(u, v) {
  if (u < AXLES.slow) return 0;
  const a = Math.atan2(v, u), over = Math.max(0, Math.abs(a) - AXLES.free);
  return Math.sign(a) * over * AXLES.caster;
}

/**
 * One step of a vehicle on its two axles. u: its speed along its heading, v: sideways (+ to the left), w: its yaw rate (+ to the
 * left), `steer` the front wheels' angle, `ax` what the engine or the brakes change u with (m/s²), `grip` what all four tyres
 * hold (gripFor), `base` the wheelbase, `brake` the handbrake (0 to 1), `target` the yaw rate an ESP steers to.
 * Into `out`: { ay (the tyres' push across, m/s²), aw (the yaw's change, rad/s²), drag (what sliding takes off u, m/s²), slip (how
 * much the rear tyres slide: 1 at their limit) }.
 */
export function stepAxles({ u, v, w, steer, ax, grip, base, dyn, brake = 0, target = 0 }, out = {}) {
  const way = u < 0 ? -1 : 1, front = dyn.front ?? 0.54, a = base * (1 - front), b = base * front, g = 9.81;
  const load = clamp(front - (dyn.cg * Math.max(-5, Math.min(5, ax))) / g, 0.2, 0.85); // (the weight on the front axle: more on the brakes, less on the gas)
  const F = grip * load, R = grip * (1 - load) * (dyn.tail ?? 1.06), run = Math.max(Math.abs(u), 1.5);
  const af = way * steer - Math.atan2(v + a * w, run), ar = -Math.atan2(v - b * w, run);
  // What the rear tyres push or brake with is not there to hold across; a traction control or an ABS leaves some of it
  const drives = dyn.layout === 'awd' ? 0.5 : dyn.layout === 'rwd' ? 1 : 0, along = ax * u > 0 ? Math.abs(ax) * drives : Math.abs(ax) * (1 - load) * 0.55;
  const spare = Math.sqrt(Math.max((dyn.spare ?? 0.8) ** 2, 1 - Math.min(1, along / Math.max(R, 0.1)) ** 2));
  const pulls = ax * u > 0 ? Math.abs(ax) * (1 - drives) : Math.abs(ax) * load, left = Math.sqrt(Math.max(0.72, 1 - Math.min(1, pulls / Math.max(F, 0.1)) ** 2));
  let ff = F * left * hold(af), fr = R * spare * hold(ar), drag = 0;
  if (brake > 0) {
    // (locked: a tyre that does not roll only rubs, straight against the way it goes)
    const vr = v - b * w, s = Math.hypot(u, vr) || 1, rub = R * AXLES.locked * Math.min(1, s / 1.2);
    fr += (-rub * (vr / s) - fr) * brake;
    drag += rub * (Math.abs(u) / s) * brake;
  }
  drag += Math.abs(ff * Math.sin(steer));
  let aw = (a * ff * Math.cos(steer) - b * fr) / (a * b * (dyn.inertia ?? 1.15));
  const esp = (dyn.esp ?? 0.75) * (1 - brake);
  if (esp > 0) aw += clamp((target - w) * 9 * esp, -grip * 0.55 * esp, grip * 0.55 * esp);
  out.ay = ff * Math.cos(steer) + fr; out.aw = aw; out.drag = drag; out.slip = Math.abs(ar) / AXLES.peak;
  return out;
}
