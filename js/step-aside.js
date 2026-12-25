// js/step-aside.js
// How somebody standing about gets out of a vehicle's way (js/event-people.js): the leap of js/pedestrian-system.js for
// those with no walking line of their own. Pure logic, no three.js (tests/step-aside.test.mjs).
// A vehicle: { x, z, vx, vz, halfW, halfL }; somebody: a point; `blocked(x, z)`: something solid stands there.

export const ASIDE = {
  leapV: 3.5, leapT: 1.05, leapMax: 4.2, clear: 1.25, // m/s from which they leap; s before it would reach them; m at most; m from the car's side, lying
  walkT: 2.4, near: 0.9, band: 1.9, step: 1.15 // s ahead they step back; m beside a slow car, a quick one; m from its side they step to
};

/** Where the vehicle passes them: { t (s until its nose is there), across (+: its left), wx, wz, speed } or null (it goes elsewhere) */
export function passing(car, x, z) {
  const speed = Math.hypot(car.vx, car.vz);
  if (speed < 0.3) return null;
  const wx = car.vx / speed, wz = car.vz / speed, dx = x - car.x, dz = z - car.z, along = dx * wx + dz * wz;
  if (along < -car.halfL) return null;
  return { t: Math.max(0, along - car.halfL - 0.4) / speed, across: dx * wz - dz * wx, wx, wz, speed };
}

/**
 * What they do about it: null | { leap, x, z, heading }: a leap to (x, z), or a few quick steps there. To the nearer side if
 * there is room, else to the other, else as far as they get
 */
export function aside(car, x, z, blocked = () => false, A = ASIDE) {
  const p = passing(car, x, z);
  if (!p) return null;
  const off = Math.abs(p.across), leap = p.speed >= A.leapV && p.t < A.leapT && off < car.halfW + 0.55;
  if (!leap && (p.t > A.walkT || off > car.halfW + (p.speed >= A.leapV ? A.band : A.near))) return null;
  const near = p.across >= 0 ? 1 : -1, want = car.halfW + (leap ? A.clear : p.speed >= A.leapV ? A.band + 0.3 : A.step);
  let best = null;
  for (const side of leap ? [near, -near] : [near]) {
    const far = Math.max(leap ? 1.4 : 0.4, want - side * p.across), sx = p.wz * side, sz = -p.wx * side;
    if (leap && far > A.leapMax) continue;
    // (as far as nothing solid stands in the way)
    let free = 0;
    for (let d = 0.35; d <= far + 0.01; d += 0.35) { if (blocked(x + sx * d, z + sz * d)) break; free = d; }
    const got = free >= far - 0.36 ? far : free, room = side * p.across + got - car.halfW;
    if (!best || room > best.room + 0.2) best = { room, got, sx, sz };
    if (got === far) break;
  }
  if (!best || best.got < 0.3) return null;
  return { leap, x: x + best.sx * best.got, z: z + best.sz * best.got, heading: Math.atan2(best.sx, best.sz) };
}

/** Is the place (x, z) free of the vehicle again: gone past, or standing well away from it */
export function gone(car, x, z) {
  const d = Math.hypot(x - car.x, z - car.z);
  if (d < car.halfL + 1.8) return false;
  const p = passing(car, x, z);
  return !p || p.t > 5 || Math.abs(p.across) > car.halfW + 2.4;
}
