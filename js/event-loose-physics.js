// js/event-loose-physics.js
// How the light things of a road block fly when a car goes through them: cones, beacons, folding signals and plank
// barriers (js/event-loose-props.js draws them, js/event-wef-gates.js sets them up). No three.js in here.
//
// A thing is a flat outline (LOOSE[kind].shape: [u along the way it tips, y] …) that slides, flies, turns about the
// upright and tips one way, `dir`; the outline's lowest point rests on the ground. How it settles follows from the height
// of its middle over that point, so each finds the side it lies on by itself. A cone tips any way, the rest over its
// face or its back. Things at rest cost nothing until a vehicle comes near their group; out of sight, somebody has put
// them back after a while.

const G = 9.81, TAU = Math.PI * 2;
// shape: the outline, metres; com: how high its middle lies; r: reach round the foot; flat: tips only over its face;
// half: half its width across that; bounce, rub: off the ground, over it (m/s²)
export const LOOSE = {
  cone: { shape: [[-0.19, 0], [0.19, 0], [0.19, 0.04], [0.04, 0.75], [-0.04, 0.75], [-0.19, 0.04]], com: 0.2, r: 0.2, bounce: 0.42, rub: 5 },
  beacon: { shape: [[-0.36, 0], [0.36, 0], [0.36, 0.09], [0.04, 1.2], [-0.04, 1.2], [-0.36, 0.09]], com: 0.24, r: 0.24, flat: true, half: 0.2, bounce: 0.25, rub: 6 },
  triopan: { shape: [[-0.34, 0], [0.34, 0], [0.05, 1.25], [-0.05, 1.25]], com: 0.47, r: 0.36, flat: true, half: 0.5, bounce: 0.2, rub: 6.5 },
  plank: { shape: [[-0.3, 0], [0.3, 0], [0.3, 0.05], [0.04, 1.04], [-0.04, 1.04], [-0.3, 0.05]], com: 0.6, r: 0.45, flat: true, half: 0.85, bounce: 0.22, rub: 6 }
};
export const PUT_BACK = { after: 40, clear: 45, unseen: 70 }; // (s at rest; m to the nearest vehicle, to the camera)

/** The lowest point of a kind's outline tipped by `a`, over its foot's middle */
export function lowest(kind, a) {
  const s = Math.sin(a), c = Math.cos(a);
  let low = Infinity;
  for (const [u, y] of LOOSE[kind].shape) low = Math.min(low, y * c - u * s);
  return low;
}
/** How high its middle lies over the ground when it touches it, tipped by `a` */
export const standHeight = (kind, a) => LOOSE[kind].com * Math.cos(a) - lowest(kind, a);
const slope = (kind, a) => (standHeight(kind, a + 0.004) - standHeight(kind, a - 0.004)) / 0.008;

export function looseThing(kind, x, z, yaw = 0, y = 0) {
  return { kind, home: { x, y, z, yaw }, x, y, z, yaw, vx: 0, vy: 0, vz: 0, spin: 0, dir: yaw, tilt: 0, roll: 0, awake: false, away: false, rest: 0, hit: 0 };
}
/** Back upright where it belongs */
export function putBack(t) {
  Object.assign(t, { x: t.home.x, y: t.home.y, z: t.home.z, yaw: t.home.yaw, dir: t.home.yaw, vx: 0, vy: 0, vz: 0, spin: 0, tilt: 0, roll: 0, awake: false, away: false, rest: 0, hit: 0 });
}
export const upright = (t) => Math.cos(t.tilt) > 0.9;

/** What a vehicle does to a thing it touches: m { x, z, sin, cos, halfW, halfL, vx, vz }. → how hard (m/s), 0: nothing */
export function strike(t, m, rand = Math.random) {
  const K = LOOSE[t.kind], lie = Math.sin(t.tilt) * K.com, px = t.x + Math.sin(t.dir) * lie, pz = t.z + Math.cos(t.dir) * lie;
  const dx = px - m.x, dz = pz - m.z, r = K.r;
  const lx = dx * m.cos - dz * m.sin, lz = dx * m.sin + dz * m.cos, ox = m.halfW + r - Math.abs(lx), oz = m.halfL + r - Math.abs(lz);
  if (ox <= 0 || oz <= 0) return 0;
  const v = Math.hypot(m.vx, m.vz), along = m.vx * m.sin + m.vz * m.cos;
  // out of it by the nearest side; a thing the bumper has reached in this very step goes with the bumper
  const nose = Math.abs(along) > 1.2 && Math.sign(lz || 1) === Math.sign(along) && oz < Math.max(0.6, Math.abs(along) * 0.12);
  let nx, nz, deep;
  if (nose || oz < ox) { const s = Math.sign(lz) || 1; nx = m.sin * s; nz = m.cos * s; deep = oz; } else { const s = Math.sign(lx) || 1; nx = m.cos * s; nz = -m.sin * s; deep = ox; }
  t.x += nx * deep; t.z += nz * deep;
  // (a bumper is round: off to the side the further out it was struck)
  const side = (lx / m.halfW) * 0.42 + (rand() - 0.5) * 0.16, ax = nx + m.cos * side, az = nz - m.sin * side, L = Math.hypot(ax, az) || 1;
  const wx = ax / L, wz = az / L, closing = (m.vx - t.vx) * nx + (m.vz - t.vz) * nz;
  t.rest = 0; t.away = true; t.awake = true;
  if (closing <= 0.05) return 0;
  const k = closing * (1.12 + rand() * 0.18);
  t.vx += wx * k; t.vz += wz * k;
  t.vy = Math.max(t.vy, Math.min(5, Math.max(0, closing - 1.5) * (0.28 + rand() * 0.14)));
  if (upright(t)) {
    if (K.flat) t.dir = Math.sin(t.yaw) * wx + Math.cos(t.yaw) * wz >= 0 ? t.yaw : t.yaw + Math.PI;
    else if (Math.abs(t.tilt) < 0.05) t.dir = Math.atan2(wx, wz);
  }
  const over = Math.sin(t.dir) * wx + Math.cos(t.dir) * wz;
  // (struck below the middle its foot goes first: a cone tips back over the bonnet as often as it is knocked forwards)
  t.roll += over * Math.min(15, closing * 1.7) * (rand() < 0.35 && closing > 5 ? -0.8 : 1);
  t.spin += (side * 2.2 + (rand() - 0.5) * 1.4) * Math.min(6, closing * 0.7);
  t.hit = v;
  return closing;
}

/** Somebody on foot brushes past: a thing standing wobbles, one lying is kicked on a little */
export function nudge(t, x, z, vx, vz) {
  const d = Math.hypot(t.x - x, t.z - z), v = Math.hypot(vx, vz);
  if (d > LOOSE[t.kind].r + 0.28 || v < 0.6) return false;
  const nx = (t.x - x) / (d || 1), nz = (t.z - z) / (d || 1);
  t.vx += nx * v * 0.5; t.vz += nz * v * 0.5; t.awake = true; t.away = true; t.rest = 0;
  if (upright(t) && Math.abs(t.tilt) < 0.05) t.dir = LOOSE[t.kind].flat ? (Math.sin(t.yaw) * nx + Math.cos(t.yaw) * nz >= 0 ? t.yaw : t.yaw + Math.PI) : Math.atan2(nx, nz);
  if (v > 3 && Math.abs(t.roll) < 2) t.roll += v * 1.8;
  return true;
}

/** One step of a thing that is awake. ground(x, z) → height; solid(x, z, y) → is there a wall? */
export function moveThing(t, dt, ground, solid = null) {
  const K = LOOSE[t.kind];
  t.vy -= G * dt;
  const wind = 1 / (1 + 0.03 * Math.hypot(t.vx, t.vz) * dt); // (light as they are, the air stops them)
  t.vx *= wind; t.vz *= wind;
  const nx = t.x + t.vx * dt, nz = t.z + t.vz * dt;
  if (solid && (t.vx || t.vz) && solid(nx, nz, t.y + 0.3)) { t.vx *= -0.3; t.vz *= -0.3; t.spin *= -0.6; } else { t.x = nx; t.z = nz; }
  t.y += t.vy * dt;
  t.yaw += t.spin * dt; t.dir += t.spin * dt;
  t.tilt += t.roll * dt;
  const floor = ground(t.x, t.z), low = t.y + lowest(t.kind, t.tilt);
  if (low > floor + 0.012) { t.spin *= Math.exp(-0.4 * dt); return; }
  // on the ground: it bounces a little, rubs along, and falls to the side its middle hangs over
  t.y += Math.max(0, floor - low);
  if (t.vy < -0.9) { t.vy *= -K.bounce; t.roll *= 0.72; t.spin *= 0.7; } else t.vy = 0;
  const v = Math.hypot(t.vx, t.vz), keep = v > 0 ? Math.max(0, v - K.rub * dt) / v : 0;
  t.vx *= keep; t.vz *= keep;
  // (its foot rubbing on the ground tips it the way it goes, a cone on its side rolls)
  const before = slope(t.kind, t.tilt), gyr = 0.3 * (K.com * K.com + 0.12) + K.com * K.com * 0.6;
  t.roll -= G * before / gyr * dt * 0.55;
  t.roll *= Math.exp(-1.6 * dt); t.spin *= Math.exp(-2.6 * dt);
  const a = t.tilt + t.roll * dt, after = slope(t.kind, a);
  // over a corner into a side it can lie on: a knock, not a swing
  if (before * after < 0 && (after - before) * t.roll > 0) { t.roll *= -0.28; if (Math.abs(t.roll) < 0.7) { t.roll = 0; t.tilt = settle(t.kind, t.tilt); t.y = floor - lowest(t.kind, t.tilt); } }
  else if (Math.abs(t.roll) < 0.35 && Math.abs(settle(t.kind, t.tilt) - t.tilt) < 0.02) t.roll = 0;
  if (t.roll === 0 && Math.cos(t.tilt) < -0.9) t.roll = 1.6; // (nothing stands on its head)
  if (Math.hypot(t.vx, t.vz) < 0.04 && Math.abs(t.spin) < 0.25 && t.roll === 0 && t.vy === 0) { t.vx = t.vz = t.spin = 0; t.awake = false; t.rest = 0; }
}
/** The side it lies on next to `a` */
export function settle(kind, a) {
  let step = 0.05, h = standHeight(kind, a);
  while (step > 1e-4) {
    const l = standHeight(kind, a - step), r = standHeight(kind, a + step);
    if (l < h) { a -= step; h = l; } else if (r < h) { a += step; h = r; } else step /= 2;
  }
  return a;
}

/** All the loose things of a set, in groups { x, z, r, things } (a gate each) */
export class LooseWorld {
  constructor({ ground, solid = null, rand = Math.random } = {}) { Object.assign(this, { ground, solid, rand, groups: [], hits: [] }); }
  group(x, z, r = 12) { const g = { x, z, r, things: [], changed: true }; this.groups.push(g); return g; }
  add(g, kind, x, z, yaw = 0) { const t = looseThing(kind, x, z, ((yaw % TAU) + TAU) % TAU, this.ground(x, z)); g.things.push(t); return t; }
  /** movers: [{ x, z, sin, cos, halfW, halfL, vx, vz }]; walker: { x, z, vx, vz } or null; seen(x, z): is it in the picture? */
  step(dt, movers, { walker = null, seen = null } = {}) {
    dt = Math.min(dt, 0.1);
    this.hits.length = 0;
    for (const g of this.groups) {
      let near = Infinity;
      for (const m of movers) near = Math.min(near, Math.hypot(m.x - g.x, m.z - g.z));
      const foot = walker && Math.hypot(walker.x - g.x, walker.z - g.z) < g.r + 25;
      const busy = near < g.r + 40, n = Math.max(1, Math.ceil(dt / 0.017)), h = dt / n;
      for (const t of g.things) {
        if (busy || t.awake) {
          for (let i = 0; i < n; i++) {
            // (where the vehicles were a moment ago: at 30 m/s one is a metre further on each step)
            const back = dt - (i + 1) * h;
            for (const m of movers) {
              if (Math.abs(m.x - t.x) > m.halfL + 3 || Math.abs(m.z - t.z) > m.halfL + 3) continue;
              const hard = strike(t, back > 0 ? { ...m, x: m.x - m.vx * back, z: m.z - m.vz * back } : m, this.rand);
              if (hard > 1) this.hits.push({ t, m, hard });
            }
            if (t.awake) { moveThing(t, h, this.ground, this.solid); g.changed = true; }
          }
        }
        if (foot && nudge(t, walker.x, walker.z, walker.vx, walker.vz)) g.changed = true;
        if (!t.away || t.awake) continue;
        t.rest += dt;
        if (t.rest > PUT_BACK.after && near > PUT_BACK.clear && !(seen?.(t.x, t.z) || seen?.(t.home.x, t.home.z))) { putBack(t); g.changed = true; }
      }
    }
    return this.hits;
  }
}

// --- The arm of a barrier -----------------------------------------------------------------------------------------------------
// At (x, z) its post, across the road of a frame turned by `yaw`; side: +1 the post stands at +x, the arm reaches to −x.
// `open`: an arm that stands up for everybody; `buses: false`: one that no bus lifts (they only pass by before it). lift: 0 lies across, BOOM.up stands; swing: how far a car has struck it round, + along the road's +z
export const BOOM = { up: 1.45, rate: 1.1, see: 30, hold: 2.5, back: 9, clear: 14 }; // (rad, rad/s; m a bus is seen from; s it stays up; s it hangs where it was struck to; m free of cars before it swings back)
export const createBoom = (o) => ({ lift: o.open ? BOOM.up : 0, swing: 0, w: 0, held: 0, hurt: 0, moved: true, ...o });
const letIn = (c) => c.mass > 0 && c.sin !== undefined || c.halfL > 4.5; // (the police, a bus somebody drives)

/** One frame; cars: { x, z, vx, vz, halfW, halfL }, buses: { x, z }. → the speed of the car that has struck it, or 0 */
export function stepBoom(b, dt, cars, buses) {
  const cs = Math.cos(b.yaw), sn = Math.sin(b.yaw), was = b.lift, turned = b.swing;
  const local = (c) => { const dx = c.x - b.x, dz = c.z - b.z; return [(dx * cs - dz * sn) * -b.side, dx * sn + dz * cs]; }; // (from the post over the road; along it)
  const due = (c, far) => { const [u, v] = local(c); return u > -1 && u < b.long + 2 && Math.abs(v) < far; };
  let hit = 0, near = false;
  b.held = b.buses !== false && buses.some((c) => due(c, BOOM.see)) || cars.some((c) => letIn(c) && due(c, BOOM.see)) ? BOOM.hold : Math.max(0, b.held - dt);
  for (const c of cars) {
    const [u, v] = local(c), speed = (c.vx || 0) * sn + (c.vz || 0) * cs, across = Math.max(c.halfW || 0.9, 0.5);
    if (Math.abs(v) < BOOM.clear && u > -2 && u < b.long + 3) near = true;
    if (letIn(c) || b.lift > 0.5 || u + across < 0.3 || u - across > b.long || Math.abs(v) > (c.halfL || 2.2) + 0.2) continue;
    // (the arm at the car's place: struck if the car's front is past it)
    const want = Math.sign(speed || -v || 1) * Math.min(1.5, Math.atan2(Math.abs(v + Math.sign(speed || 1) * (c.halfL || 2.2)), Math.max(0.6, u - across)) + 0.06);
    if (Math.abs(speed) > 0.4 && (want > 0 ? b.swing < want : b.swing > want)) { if (!b.hurt) hit = Math.abs(speed); b.swing = want; b.w = speed * 0.35; b.hurt = BOOM.back; }
  }
  if (b.hurt > 0) {
    b.swing += b.w * dt; b.w *= Math.exp(-2.2 * dt);
    if (Math.abs(b.swing) > 1.55) { b.swing = Math.sign(b.swing) * 1.55; b.w *= -0.25; }
    b.hurt = near ? Math.max(b.hurt, 1) : Math.max(0, b.hurt - dt);
  } else if (b.swing) b.swing = Math.abs(b.swing) < 0.01 ? 0 : b.swing * Math.exp(-1.6 * dt);
  const to = b.held > 0 || b.open ? BOOM.up : 0;
  b.lift += Math.max(-BOOM.rate * dt, Math.min(BOOM.rate * dt, to - b.lift));
  b.moved = b.lift !== was || b.swing !== turned;
  return hit;
}
