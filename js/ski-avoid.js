// js/ski-avoid.js
// How the skiers give way: the cross-country skiers on the Loipen (js/cross-country.js) and the skiers and snowboarders
// on the runs (js/winter-sports.js) steer round whoever is in their path (the player on foot or in any vehicle, the
// vehicles left standing) or brake where there is no room. Pure logic without three.js (tests/ski-avoid.test.mjs).
//
// Everything is reckoned in the frame of the skier's own path (the trail, the run): how far along it something is and how
// far to its right. planAside() tries a handful of lines beside the skier's own, each at full speed, slower and
// stopping, looks a few seconds ahead along each and takes the cheapest one that touches nobody.

import { VEHICLE_SPECS, playerContact } from './vehicle-specs.js';

export const HORIZON = 3; // s looked ahead
const STEP = 0.2;
const NOSE = 1.1; // m from a skier's middle to the ski tips (and a little)
const DRIFT = 1.2; // s for which somebody's sideways movement is taken to go on
const PACES = [1, 0.6, 0.25, 0];
export const PLAN_EVERY = 0.12; // s between two plans of one skier

/**
 * The bodies skiers give way to, kept up to date from the controllers: the player ({ player: true }) as the box of what
 * they drive, with the speed their position really changes by (the missions move it too), and the vehicles left standing.
 */
export function createSkiBodies(controllers) {
  const bodies = [], player = { player: true, x: 0, y: 0, z: 0, vx: 0, vz: 0, fx: 0, fz: 1, halfW: 0.32, halfL: 0.32 };
  let last = null;
  return {
    bodies,
    update(dt) {
      bodies.length = 0;
      const e = controllers.getActiveEntity?.();
      if (!e) return bodies;
      const p = e.position, h = e.heading || 0, box = playerContact(controllers.activeMode, e.dims) || VEHICLE_SPECS.car.box;
      if (last && dt > 1e-4) {
        const vx = (p.x - last.x) / dt, vz = (p.z - last.z) / dt, k = Math.min(1, dt * 12);
        // (a teleport is no speed)
        if (last.entity !== e || Math.hypot(vx, vz) > 70) player.vx = player.vz = 0;
        else { player.vx += (vx - player.vx) * k; player.vz += (vz - player.vz) * k; }
      }
      if (!last || dt > 1e-4) last = { x: p.x, z: p.z, entity: e };
      Object.assign(player, { x: p.x, y: p.y, z: p.z, fx: Math.sin(h), fz: Math.cos(h), halfW: box.halfW, halfL: box.halfL });
      bodies.push(player);
      for (const c of controllers.vehicleColliders?.(e, p.x, p.z, 400) || []) {
        const b = c.obb;
        bodies.push({ x: b.cx, y: c.vehicle.position.y, z: b.cz, vx: 0, vz: 0, fx: b.sn, fz: b.cs, halfW: b.hx, halfL: b.hz });
      }
      return bodies;
    }
  };
}

/** Where (x, z) lies along a polyline (pts [x, z, ...], cum its lengths), looked for within `reach` m of arc length s:
 *  { s, lat (+ to the right of the way it is drawn), tx, tz }. Beyond either end the line goes on straight. */
export function pathFrame(pts, cum, s, x, z, reach, out = {}) {
  const n = cum.length;
  let best = Infinity;
  for (let i = 1; i < n; i++) {
    if (cum[i] < s - reach || cum[i - 1] > s + reach) continue;
    const ax = pts[i * 2 - 2], az = pts[i * 2 - 1], dx = pts[i * 2] - ax, dz = pts[i * 2 + 1] - az, L = Math.hypot(dx, dz);
    if (L < 1e-6) continue;
    const tx = dx / L, tz = dz / L;
    let along = (x - ax) * tx + (z - az) * tz;
    if (i > 1) along = Math.max(0, along);
    if (i < n - 1) along = Math.min(L, along);
    const ex = x - ax - tx * along, ez = z - az - tz * along, d = ex * ex + ez * ez;
    if (d < best) { best = d; out.s = cum[i - 1] + along; out.lat = Math.sign(ez * tx - ex * tz) * Math.sqrt(d); out.tx = tx; out.tz = tz; }
  }
  return best < Infinity ? out : null;
}

/**
 * A body as planAside() wants it, for a skier at arc length s going `dir` (+1, -1) along the path; null: too far off to
 * matter. { ds (m ahead), vs (its speed that way), lat, vl (m and m/s to the right of the skier's way), halfL, halfW }
 */
export function bodyOnPath(b, pts, cum, s, dir, v, x, z, out = {}) {
  const reach = 14 + HORIZON * (v + Math.hypot(b.vx, b.vz));
  if (Math.abs(b.x - x) > reach || Math.abs(b.z - z) > reach) return null;
  const f = pathFrame(pts, cum, s, b.x, b.z, reach, out);
  if (!f) return null;
  const tx = f.tx * dir, tz = f.tz * dir;
  const straight = Math.abs(b.fx * tx + b.fz * tz), across = Math.abs(b.fz * tx - b.fx * tz);
  out.ds = (f.s - s) * dir;
  out.lat = f.lat * dir;
  out.vs = b.vx * tx + b.vz * tz;
  out.vl = b.vz * tx - b.vx * tz;
  out.halfL = straight * b.halfL + across * b.halfW;
  out.halfW = straight * b.halfW + across * b.halfL;
  return out;
}

/**
 * The line and the pace that keep a skier clear of `others` (bodyOnPath's; `at(t)` instead of lat and vl where the way
 * across is known).
 * `me`: v (m/s now), cruise (m/s it wants), aside (m to the right of its own line now), target (the last plan's), rate
 * (m/s sideways), lo & hi (how far aside there is groomed snow), over (m beyond them at a pinch), half (its own half
 * width with some air), swing(m) (its own line's place across the path, `m` metres on), brake & accel (m/s²).
 * Returns { aside, pace (0..1 of cruise), clear }.
 */
export function planAside(me, others, out = {}) {
  out.aside = 0; out.pace = 1; out.clear = true;
  if (!others.length) return out;
  const { brake = 5, accel = 1.5, over = 0, swing = null } = me;
  let best = Infinity;
  const consider = (aside) => {
    const beyond = Math.max(0, aside - me.hi, me.lo - aside);
    if (beyond > over + 1e-6) return;
    const base = Math.abs(aside) * 0.15 + Math.abs(aside - me.target) * 0.35 + (beyond > 1e-6 ? 1.5 + beyond * 0.4 : 0);
    for (const pace of PACES) {
      let cost = base + (1 - pace) * 3;
      if (cost >= best) break; // (slower costs more)
      const want = me.cruise * pace;
      let v = me.v, moved = 0, side = me.aside, touched = 0, blocked = false, coming = false;
      for (let t = 0; t <= HORIZON + 1e-6; t += STEP) {
        const own = side + (swing ? swing(moved) : 0);
        blocked = coming = false;
        for (const o of others) {
          const ds = o.ds + o.vs * t - moved, dl = (o.at ? o.at(t) : o.lat + o.vl * Math.min(t, DRIFT)) - own;
          if (Math.abs(dl) >= o.halfW + me.half) continue;
          if (Math.abs(ds) < o.halfL + NOSE) { touched++; break; }
          if (ds > 0 && ds < o.halfL + NOSE + 2.5) blocked = true;
          if (Math.abs(o.vs) > 0.5 && ds * (o.vs - v) < 0) coming = true;
        }
        v += Math.max(-brake * STEP, Math.min(accel * STEP, want - v));
        moved += v * STEP;
        side += Math.max(-me.rate * STEP, Math.min(me.rate * STEP, aside - side));
      }
      // (stopping behind somebody is no way past them; braking for who is coming this way only puts it off)
      cost += touched * 10 + (coming ? 4 : blocked && pace < 1 ? 2 : 0);
      if (cost < best) { best = cost; out.aside = aside; out.pace = pace; out.clear = !touched; }
    }
  };
  consider(me.target);
  consider(0);
  const from = me.lo - over, to = me.hi + over, step = Math.max(0.5, (to - from) / 24);
  for (let a = from; a <= to + 1e-6; a += step) consider(a);
  return out;
}

/** How fast someone at (x, z) going (hx, hz) still goes who has been told to stop at `halt` { x, z }: pulling up just before it (m/s) */
export function speedToStop(halt, x, z, hx, hz) {
  const ahead = (halt.x - x) * hx + (halt.z - z) * hz - 1.2;
  return ahead > 0 ? Math.sqrt(5 * ahead) : 0;
}
export const HALT_FOR = 14; // s they wait for whoever stopped them

/**
 * `bodies` (createSkiBodies) and whatever drives within `reach` m of (x, z), for the walkers on the roads and the winter
 * hiking trails (js/winter-hikers.js): `moving` the line buses and the trains (js/vbd.js bodies: { x, y, z, sin, cos, vx, vz,
 * halfW, halfL }), `vehicles` the traffic's (js/traffic.js: { x, z, yaw, speed, half, halfWidth }).
 */
export function roadBodies(bodies, moving, vehicles, x, z, reach, out = []) {
  out.length = 0;
  for (const b of bodies) out.push(b);
  for (const b of moving) {
    if (Math.abs(b.x - x) < reach && Math.abs(b.z - z) < reach) out.push({ x: b.x, y: b.y, z: b.z, vx: b.vx || 0, vz: b.vz || 0, fx: b.sin, fz: b.cos, halfW: b.halfW, halfL: b.halfL });
  }
  for (const v of vehicles) {
    if (!v.edge || Math.abs(v.x - x) > reach || Math.abs(v.z - z) > reach) continue;
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
    out.push({ x: v.x, y: v.y, z: v.z, vx: fx * v.speed, vz: fz * v.speed, fx, fz, halfW: v.halfWidth, halfL: v.half });
  }
  return out;
}

const VERGE = 4.6; // m from the trail's middle: off the road and into the snow beside it if need be
const HURRY = 2.6; // m/s sideways
/**
 * A group of walkers on a trail (js/winter-hikers.js) steps out of the way: plans `g.asideTo` (m to the right of their own
 * line) and `g.pace` and moves `g.aside`. `at` { x, y, z } where they are, `lat` & `half` their middle and half their width to
 * the right of the trail's middle, `path` { pts, cum }.
 */
export function walkersAside(g, bodies, at, lat, half, path, dt) {
  g.aside ??= 0; g.asideTo ??= 0; g.asideV ??= 0; g.pace ??= 1;
  if ((g.planT = (g.planT ?? 0) - dt) <= 0) {
    g.planT = PLAN_EVERY;
    const others = [];
    for (const b of bodies) {
      if (b.y !== undefined && Math.abs(b.y - at.y) > 3) continue;
      const o = bodyOnPath(b, path.pts, path.cum, g.s, g.dir, g.v, at.x, at.z);
      if (o) others.push(o);
    }
    const plan = planAside({ v: g.v, cruise: g.base, aside: g.aside, target: g.asideTo, rate: HURRY * 0.85, lo: -VERGE - lat, hi: VERGE - lat, half: half + 0.6, brake: 3, accel: 1.5, swing: () => lat }, others);
    g.asideTo = plan.aside;
    g.pace = plan.pace;
  }
  // (in a hurry out of the way, at a stroll back)
  const most = Math.abs(g.asideTo) > Math.abs(g.aside) || g.asideTo * g.aside < 0 ? HURRY : 0.9;
  const want = Math.max(-most, Math.min(most, (g.asideTo - g.aside) * 3));
  g.asideV += Math.max(-9 * dt, Math.min(9 * dt, want - g.asideV));
  g.aside += g.asideV * dt;
}
