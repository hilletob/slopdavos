import * as THREE from 'three/webgpu';
import { KIND, Kit, STEEL, paint } from './lift-parts.js';
import { TBAR_BOX, TBAR_REST, TBAR_STEM, skierInto } from './lift-chairs.js';
import { POSES } from './mission-people.js';
import { bodies, twice } from './character/baked.js';
import { groundHeight } from './terrain.js';
import { QUALITY } from './quality.js';

// js/lift-tows.js
// The T-bars at work (js/lift-lines.js draws them, js/missions-tbar.js has its attendant's game on one of them). The rope never
// waits. The hanger comes from behind, overhead, its bar wound up under the spring box; the bar is drawn down behind the two who
// stand ready, the hanger goes on over their heads, the cord runs out and tightens, and from there the hanger is LEAD m ahead of
// them, the cord slanting back from the box to the bar at their thighs. At the top they let go, and the spring winds it in.
//   entry.bar    where a hanger's bar is when it is not wound up: { x, y, z: the T's middle, yaw, twist: rad about its stem, tilt: rad the hanger
//                leans back towards it }; js/lift-lines.js draws the hanger without its bar then, the bar and the cord to it
//   towRide()    the ordinary traffic: who rides, waits and gets off, from nothing but where the hanger is

export const LEAD = 3.2; // m the hanger is ahead of its riders: 32 to 40 degrees off the vertical under a rope 6 to 7 m up
export const SEAT_Y = 0.8, SEAT_Z = -0.27, APART = 0.33; // the T behind their thighs: over the snow, behind their boots; m from the stem to each of them
export const TILT = 0.3;
export const LOAD = 10.5; // m from the wheel to where they get on
const OFF = 7, LOW = 3; // m from the top wheel to where they get off; m the rope has to be over the snow for it
const LANE = 2.75, GATE = 4.8, GAP = 2.6, WAITING = 3; // the queue beside the track (js/missions-data-tbar.js lanePlace has the attendant's)
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), smooth = (k) => { k = clamp01(k); return k * k * (3 - 2 * k); };

const _b = new THREE.Vector3(), _t = new THREE.Vector3(), _u = new THREE.Vector3(), _r = new THREE.Vector3(), _f = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
/** The bar's and its cord's matrices for a hanger standing at `hanger` (its matrix) */
export function barMatrices(hanger, bar, outBar, outCord) {
  _b.set(0, -TBAR_BOX, 0).applyMatrix4(hanger);
  _t.set(bar.x, bar.y, bar.z);
  _u.subVectors(_b, _t);
  const L = _u.length() || 1;
  _u.divideScalar(L);
  // (the T square to its stem, across the way they go)
  _r.set(Math.cos(bar.yaw), 0, -Math.sin(bar.yaw)); _r.addScaledVector(_u, -_r.dot(_u)).normalize();
  if (bar.twist) _r.applyAxisAngle(_u, bar.twist); // (loaded on one half only, it turns about its stem)
  _f.crossVectors(_r, _u);
  outBar.makeBasis(_r, _u, _f).setPosition(_t);
  const cord = Math.max(0.02, L - TBAR_STEM);
  outCord.compose(_t.addScaledVector(_u, TBAR_STEM), _q.setFromRotationMatrix(_m.makeBasis(_r, _u, _f)), _s.set(1, cord, 1));
}
/** Where a bar wound up hangs under the rope at (x, y, z), swung by `swing` rad along the way `yaw` */
export function atRest(out, x, y, z, yaw, swing = 0) {
  const d = Math.sin(swing) * TBAR_REST;
  out.x = x + Math.sin(yaw) * d; out.y = y - Math.cos(swing) * TBAR_REST; out.z = z + Math.cos(yaw) * d;
  return out;
}

// --- The riders of the ordinary traffic ---------------------------------------------------------------------------------------
/** Someone on skis with the bar behind the thighs, on the left of its stem (side 1) or the right (-1), the inner hand on it, both
 *  poles in the outer: the origin on the snow between the boots; clothes by the instance's number (js/lift-chairs.js riderKit) */
export function towedKit(side) {
  if (bodies()) { // (the inner hand on the stem, both poles in the outer)
    const inner = [0.31 * -side, 1.2, 0.18], outer = [0.27 * side, 1.02, 0.2], left = side < 0; // (+x is the rider's left)
    const pose = { ...POSES.ski, hip: [0, 0.88, -0.1], hipR: [0.02, 0, 0], spine: [-0.02, 0, 0], head: [0.02, 0, 0], hands: left ? [inner, outer] : [outer, inner], feet: [[0.12, 0.13, 0.03], [-0.12, 0.13, 0.03]] };
    return skierInto(new Kit(), pose, [0, 0, 0], { woman: left }).bar([outer[0], 1.06, 0.24], [0.36 * side, 0.12, -0.62], 0.02, 0.03, STEEL.galv);
  }
  const fine = !QUALITY.mobile, k = twice(new Kit(), () => towedKit(side)), jacket = paint(0xff0000, 0.8, 0, KIND.CLOTH), trousers = { ...jacket, rgb: [0.45, 0, 0] }, helmet = { ...jacket, r: 0.35, rgb: [0.12, 0, 0] }, skin = paint(0xc98f6d, 0.7), boot = paint(0x24262a, 0.5), sides = fine ? 6 : 5;
  k.tube([[0, 0.84, -0.13], [0, 1.08, -0.16], [0, 1.3, -0.15], [0, 1.41, -0.13]], [0.17, 0.15], jacket, { sides, caps: true });
  k.tube([[0, 1.39, -0.12], [0, 1.49, -0.1]], 0.06, skin, { sides: 5 });
  k.box(0.15, 0.13, 0.1, 0, 1.53, -0.05, skin); k.box(0.17, 0.05, 0.03, 0, 1.565, 0.01, STEEL.black);
  k.tube([[0, 1.5, -0.14], [0, 1.61, -0.13]], [0.112, 0.122], helmet, { sides: sides + 1 }); k.tube([[0, 1.61, -0.13], [0, 1.71, -0.11]], [0.122, 0.055], helmet, { sides: sides + 1, caps: true });
  for (const e of [-1, 1]) {
    k.tube([[e * 0.09, 0.9, -0.13], [e * 0.11, 0.5, 0.08], [e * 0.12, 0.24, 0.02]], [0.088, 0.066], trousers, { sides: 5 });
    k.box(0.11, 0.26, 0.25, e * 0.12, 0.16, 0.05, boot, { skip: 'b' });
    k.box(0.085, 0.025, 1.6, e * 0.12, 0.02, 0.1, { ...helmet, rgb: [0.8, 0, 0] });
  }
  // (+x is the rider's left: the stem is on the inner side)
  const i = -side;
  k.tube([[i * 0.2, 1.34, -0.13], [i * 0.27, 1.12, -0.02], [i * 0.31, 1.2, 0.16]], [0.062, 0.048], jacket, { sides: 4 });
  k.tube([[-i * 0.2, 1.34, -0.13], [-i * 0.27, 1.08, -0.06], [-i * 0.26, 1.02, 0.2]], [0.062, 0.048], jacket, { sides: 4 });
  k.bar([-i * 0.26, 1.06, 0.24], [-i * 0.36, 0.12, -0.62], 0.02, 0.03, STEEL.galv);
  return k;
}

const luckOf = (n) => (n * 0.6180339) % 1, _p = {};
/** How many ride hanger `en`, decided before they are in sight: a hanger in three goes up empty, one in six with one alone */
export function towParty(en, share, quiet = false) { const l = luckOf(en.number); return quiet || (en.number * 0.7548777) % 1 >= share || l < 0.3 ? 0 : l < 0.45 ? 1 : 2; }
/** `free(x, z)`: no house stands there. The line of a T-bar that carries riders, or null (the short practice lifts). `off`:
 *  where its hanger is as they let go; `quiet`: nobody but the player rides it (the farmers' one with its bar every 200 m) */
export function towLine(r, line, free = () => true) {
  if (r.kind === 'drag_lift' || line.up < 150) return null;
  let top = line.up - OFF;
  for (; top > line.up * 0.7; top -= 2) { const q = line.at(top, _p); if (q.y - groundHeight(q.x, q.z) > LOW) break; }
  // the places in the queue that no house stands on
  const q = line.at(LOAD, _p), l = Math.hypot(q.dx, q.dz), dx = q.dx / l, dz = q.dz / l;
  let waiting = 0;
  while (waiting < WAITING) { const on = -(GATE - 0.5) - waiting * GAP; if (![-0.9, 0.9].every((a) => [-0.9, 0.9].every((b) => free(q.x + dx * (on + a) - dz * (LANE + b), q.z + dz * (on + a) + dx * (LANE + b))))) break; waiting++; }
  return { ...line, top, waiting, off: top - LEAD, quiet: line.spacing > 60 };
}
/**
 * Where hanger `en` has its bar and its riders. `line`: towLine's { up: the up rope's length, top: where they let go, len: the loop's, spacing, at(s, out): the up
 * rope }, `u`: m along the loop, `put(x, y, z, yaw, pitch, side, number)` once a rider. `en.riders` -1: the player alone (js/lift-rides.js; drawn by
 * js/lift-figure.js), `en.away`: they have let go and are the runs' skiers now (js/winter-sports.js)
 */
export function towRide(line, en, u, put) {
  const h = (u > line.len - (WAITING + 1) * line.spacing ? u - line.len : u) - LOAD, mine = en.riders < 0, n = mine ? 1 : en.riders, last = line.top - LOAD - LEAD;
  en.bar = null;
  if (!n || h > last + 24) return;
  const at = (s) => line.at(Math.max(0, Math.min(line.up, s)), _p), both = (x, z, yaw, wide, pitch) => {
    for (let i = mine ? n : 0; i < n; i++) { const e = i ? -1 : 1, px = x + Math.cos(yaw) * wide * e, pz = z - Math.sin(yaw) * wide * e; put(px, groundHeight(px, pz), pz, yaw, pitch, e, en.number * 7 + i * 3 + 1); }
  };
  const bar = (x, z, yaw, k, hanger) => {
    const o = (en.own ||= {}), y = groundHeight(x, z) + SEAT_Y, bx = x + Math.sin(yaw) * SEAT_Z, bz = z + Math.cos(yaw) * SEAT_Z;
    atRest(o, hanger.x, hanger.y, hanger.z, yaw);
    o.x += (bx - o.x) * k; o.y += (y - o.y) * k; o.z += (bz - o.z) * k; o.yaw = yaw; o.twist = n === 1 ? 0.35 * k : 0; o.tilt = 0;
    en.bar = o;
  };
  if (h < LEAD) {
    // waiting beside the track, gliding in once the last ones are away, standing on the spot
    const q = at(LOAD), yaw = Math.atan2(q.dx, q.dz), lx = q.x, lz = q.z, since = h - (LEAD - line.spacing) - 2.6, slot = since < 0 ? Math.ceil(-since / line.spacing) : 0;
    const up = slot > 1 ? smooth((((since % line.spacing) + line.spacing) % line.spacing) / 3) : 1, k = slot ? 0 : clamp01(since / 6), back = slot > 1 ? (slot - up) * GAP : 0;
    if (slot > line.waiting || (slot === 0 && k === 0 && !line.waiting)) return;
    const on = -(GATE - 0.5) * (1 - k) - back, side = LANE * (1 - smooth(k)), s = Math.sin(yaw), c = Math.cos(yaw);
    const turn = Math.atan((LANE * 6 * k * (1 - k)) / (GATE - 0.5));
    both(lx + s * on - c * side, lz + c * on + s * side, yaw + turn, APART, 0.06);
    if (h > -2.6) { const g = at(LOAD + h); bar(lx, lz, yaw, smooth((h + 2.6) / 3.4), g); if (h > 0) en.bar.tilt = TILT * (h / LEAD); }
    return;
  }
  const s = LOAD + h - LEAD, off = h - last, q = at(s), yaw = Math.atan2(q.dx, q.dz), x = q.x, z = q.z;
  if (off < 0) {
    const g1 = groundHeight(x + Math.sin(yaw), z + Math.cos(yaw)), g0 = groundHeight(x - Math.sin(yaw), z - Math.cos(yaw));
    both(x, z, yaw, APART, -Math.atan2(g1 - g0, 2) * 0.75); bar(x, z, yaw, 1, at(LOAD + h)); en.bar.tilt = TILT;
    return;
  }
  // off at the top: the bar is wound in, they ski away to the side
  if (off < 3) { const b = at(s), g = { ...at(Math.min(line.up, LOAD + h)) }; bar(b.x, b.z, yaw, 1 - smooth(off / 3), g); en.bar.tilt = TILT * (1 - off / 3); }
  if (en.away) return;
  const e = at(LOAD + last - LEAD), ey = Math.atan2(e.dx, e.dz), a = Math.min(1, off / 9) * 0.9, d = off;
  both(e.x + Math.sin(ey - a * 0.6) * d, e.z + Math.cos(ey - a * 0.6) * d, ey - a, APART + off * 0.05, 0.05);
}
