// js/bike-fall.js
// A cyclist of the traffic knocked over by the player's vehicle: the bike tips onto its side, the rider is thrown clear
// (the dive of js/pedestrians.js PersonRig: hands first, a pause on the ground, up again), walks back, picks the bike up
// and rides on. Pure numbers (no three.js); js/traffic.js moves the bike and draws both.

/** Below this closing speed (m/s) the rider only wobbles */
export const KNOCK_SPEED = 2.2;
/** How far the bike lies over (rad): on its pedal and the end of its bars */
export const LIE = 1.32;
const TIP_S = 0.45, FLY_S = 0.55, PRONE_S = 0.9, WALK = 1.5, LIFT_S = 0.7, BESIDE = 0.48;
const DIVE_S = 2.5; // (js/pedestrians.js PEDESTRIAN_DIVE_DURATION)

/**
 * The rider of a bike at (x, z), riding along `yaw`, is struck: (nx, nz) the way the blow pushes, `speed` the closing speed (m/s).
 * null if they stay on.
 */
export function startFall({ x, z, yaw }, nx, nz, speed) {
  if (!(speed >= KNOCK_SPEED)) return null;
  const left = nx * Math.cos(yaw) - nz * Math.sin(yaw);
  return {
    t: 0, phase: 'down', side: left >= 0 ? 1 : -1, // (the side it falls to: 1 the left)
    bank: 0, x, z, x0: x, z0: z, nx, nz,
    throwBy: Math.min(2.4, 0.7 + speed * 0.14),
    hold: Math.min(2.5, speed * 0.16), // (longer on the ground after a hard one)
    heading: Math.atan2(nx, nz), dive: 0, lift: 0
  };
}

/**
 * A step of the fall `f`, the bike now at `bike` ({ x, z, yaw }). Phases: 'down' (thrown, lying, getting up: `dive` is the
 * dive's time), 'back' (walking to the bike), 'lift' (standing it up). Returns false once the rider is on the bike again.
 */
export function stepFall(f, bike, dt) {
  f.t += dt;
  if (f.phase === 'down') {
    const tip = Math.min(1, f.t / TIP_S);
    f.bank = -f.side * LIE * tip * tip; // (faster and faster, as things fall)
    const fly = Math.min(1, f.t / FLY_S), gone = f.throwBy * (1 - (1 - fly) * (1 - fly));
    f.x = f.x0 + f.nx * gone;
    f.z = f.z0 + f.nz * gone;
    f.dive = f.t < PRONE_S ? f.t : Math.max(PRONE_S, f.t - f.hold);
    if (f.dive >= DIVE_S) { f.phase = 'back'; f.dive = -1; }
    return true;
  }
  // (beside the bike, on the side it does not lie on)
  const bx = bike.x - f.side * BESIDE * Math.cos(bike.yaw), bz = bike.z + f.side * BESIDE * Math.sin(bike.yaw);
  const dx = bx - f.x, dz = bz - f.z, d = Math.hypot(dx, dz);
  if (f.phase === 'back') {
    const step = Math.min(d, WALK * dt);
    if (d > 0.05) { f.x += (dx / d) * step; f.z += (dz / d) * step; f.heading = Math.atan2(dx, dz); return true; }
    f.phase = 'lift';
  }
  if (d > 0.6) { f.phase = 'back'; return true; } // (pushed away meanwhile)
  f.heading = bike.yaw;
  f.lift = Math.min(1, f.lift + dt / LIFT_S);
  const k = f.lift * f.lift * (3 - 2 * f.lift);
  f.bank = -f.side * LIE * (1 - k);
  return f.lift < 1;
}
