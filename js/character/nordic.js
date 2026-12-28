// js/character/nordic.js
// Somebody on cross-country skis: the movements of js/character/moves.js on the snow as it lies, one technique going over
// into the next, the skis under the feet, the poles in the snow while they push and swinging after the hands. The skiers
// on the Loipen (js/cross-country.js), the player (js/ski-theft.js, js/missions-nordic.js) and the studio move by it.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Poser } from '../mission-people.js';
import { PERSON_BONES as BONE } from '../pedestrians.js';
import { TECH, CLASSIC } from '../cross-country-routes.js';
import { layOnSnow } from '../snow-surface.js';
import { STANDS } from './footwear.js';
import { diagonalStride, doublePoling, herringbone, nordicStand, nordicTuck, snowSkating, softReach } from './moves.js';
import { qaxis, qmul, qrot } from './skeleton.js';

const { min, max, sin, cos, hypot } = Math, SIDES = [1, -1];
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
const mixAll = (a, b, k) => a.map((v, i) => (Array.isArray(v) ? mixAll(v, b[i], k) : mix(v, b[i], k)));
const PARTS = ['hip', 'hipR', 'spine', 'head', 'knees', 'reach'];
/** The movement `k` of the way from a to b */
function between(a, b, k) {
  const out = { ...b };
  for (const p of PARTS) out[p] = mixAll(a[p], b[p], k);
  out.skis = b.skis.map((s, i) => ({ p: mixAll(a.skis[i].p, s.p, k), r: mixAll(a.skis[i].r, s.r, k), heel: mix(a.skis[i].heel, s.heel, k) }));
  return out;
}

/** The movement of a technique (TECH) at `u` 0 … 1 of its cycle, `v` m/s, on the slope `grade`; `style` CLASSIC or SKATE */
export function movement(tech, u, v, grade, style) {
  const wide = style === CLASSIC ? 0.11 : 0.14, up = max(0, grade);
  switch (tech) {
    // (slowly, and up a slope, shorter steps)
    case TECH.DIAGONAL: { const p = diagonalStride(u), k = clamp((0.42 + 0.2 * v) * (1 - 1.6 * up), 0.45, 1); return k < 0.99 ? { ...between(REST, p, k), push: p.push } : p; }
    case TECH.DOUBLE_POLE: return doublePoling(u, wide);
    case TECH.V2: return snowSkating(u, 2, min(0.3, up * 1.6));
    case TECH.V2_ALT: return snowSkating(u, 1, min(0.34, up * 1.8));
    case TECH.HERRINGBONE: return herringbone(u, min(0.6, 0.3 + up * 1.1));
    case TECH.STAND: return nordicStand(u, wide);
    default: return nordicTuck(u * 4, wide);
  }
}
const REST = (() => { const p = diagonalStride(0.1), o = diagonalStride(0.6); return between(p, o, 0.5); })();

const BAR_UP = 0.036, BAR_ON = 0.101; // m: the bar at the boot's toes over the ski's base, and ahead of the point the movements move
const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _d = new THREE.Vector3(), _fwd = new THREE.Vector3(), _left = new THREE.Vector3(), _lay = {}, UP = new THREE.Vector3(0, 1, 0);
const LENGTH = { [CLASSIC]: 2.0 }, SKATING = 1.8, POLE = { [CLASSIC]: 1.45 }, SKATING_POLE = 1.58; // (m, of somebody 1.75 m tall)

/** What holds the boot's bar, at the origin: a plate under the sole and the catch before the toes; for a ski of 1 m drawn `long` m long */
export function nordicBinding(long = 1.9) {
  const box = (w, h, y, a, b) => new THREE.BoxGeometry(w, h, (b - a) / long).translate(0, y, (a + b) / 2 / long).toNonIndexed();
  return mergeGeometries([box(0.041, 0.018, 0.0275, -0.235, 0.03), box(0.036, 0.022, 0.035, 0.022, 0.066), box(0.026, 0.012, 0.0325, 0.066, 0.092)]);
}

/** What a rig (js/pedestrians.js PersonRig) does on cross-country skis; after pose() rig.skis (two matrices) and rig.hands (the grips) */
export class NordicBody {
  constructor(rig) {
    this.poser = Object.assign(Object.create(Poser.prototype), { rig, saved: new Float32Array(rig.pose.length) });
    rig.skis ??= [new THREE.Matrix4(), new THREE.Matrix4()];
    rig.hands ??= [new THREE.Vector3(), new THREE.Vector3()];
    this.poles = SIDES.map(() => ({ planted: false, used: false, tip: new THREE.Vector3(), dir: new THREE.Vector3(0, -0.8, -0.6), length: 1 }));
    this.tech = this.before = null; this.fade = 1;
    this.extra = { hand: [{ along: [0, -1, 0] }, { along: [0, -1, 0] }], curl: [0.88, 0.88], thumb: [0.6, 0.6] };
  }
  /** Put down somewhere else: the poles out of the snow, no movement to come from */
  anew() { this.tech = null; this.fade = 1; for (const p of this.poles) p.planted = p.used = false; }

  /**
   * At (x, z), facing rig.yaw, over `ground(x, z)` (where the skis' bases lie). turning: stepping round on the spot, { u, way: ±1 };
   * look: the head turned (rad, + left); plain: from far, without the last care for the arms
   */
  pose({ tech, u, v, grade, style, x, z, ground, dt, look = 0, turning = null, plain = false }) {
    const { poser } = this, rig = poser.rig, s = rig.s, yaw = rig.yaw, sn = sin(yaw), cs = cos(yaw);
    if (tech !== this.tech) { this.before = this.tech === null ? null : this.tech; this.fade = this.before === null ? 1 : 0; this.tech = tech; }
    this.fade = min(1, this.fade + dt / 0.4);
    let m = movement(tech, u, v, grade, style);
    if (this.fade < 1) m = between(movement(this.before, u, v, grade, style), m, smooth(this.fade));
    if (turning) SIDES.forEach((sg, i) => { const a = max(0, sin(turning.u * Math.PI * 2) * sg); m.skis[i].p[1] += 0.07 * a; m.skis[i].r[1] += turning.way * 0.22 * a; });
    // the skis, each where the snow is under it; the boots in their bindings
    const long = (LENGTH[style] ?? SKATING) * s, feet = [], feetR = [], base = [0, 0];
    for (let i = 0; i < 2; i++) {
      const { p, r, heel } = m.skis[i], fx = x + (cs * p[0] + sn * p[2]) * s, fz = z + (cs * p[2] - sn * p[0]) * s, way = yaw + r[1];
      layOnSnow(ground, fx, fz, sin(way), cos(way), long * 0.42, _lay);
      const pitch = r[0] - Math.atan(_lay.pitch); base[i] = _lay.y;
      const q = qmul(qaxis([0, 1, 0], r[1]), qmul(qaxis([1, 0, 0], pitch), qaxis([0, 0, 1], r[2]))), toe = qrot(q, [0, BAR_UP, BAR_ON]), boot = qmul(q, qaxis([1, 0, 0], heel)), back = qrot(boot, [0, -STANDS.nordicBar[0], -STANDS.nordicBar[1]]);
      _q.setFromAxisAngle(UP, yaw).multiply(_v2q(q));
      rig.skis[i].compose(_v.set(fx, _lay.y + p[1] * s, fz).add(_w.set(0, 0, BAR_ON * s).applyQuaternion(_q)), _q, _w.set(1, 1, long));
      feet.push([p[0] + toe[0] + back[0], p[1] + toe[1] + back[1], p[2] + toe[2] + back[2]]); _e.setFromQuaternion(_v2q(boot)); feetR.push([_e.x, _e.y, _e.z]);
    }
    const y = (base[0] + base[1]) / 2;
    for (let i = 0; i < 2; i++) feet[i][1] += (base[i] - y) / s;
    // into the hill, or a little back from it; the hips no higher than both legs reach
    const lean = clamp(grade * 0.9, -0.08, 0.2), hip = [m.hip[0], m.hip[1], m.hip[2] + clamp(grade * 0.5, -0.05, 0.12)];
    for (let i = 0; i < 2; i++) { const dx = hip[0] + SIDES[i] * 0.09 - feet[i][0], dz = hip[2] - feet[i][2], d = dx * dx + dz * dz; hip[1] = min(hip[1], feet[i][1] + Math.sqrt(max(0.2, 0.835 * 0.835 - d)) + 0.04); }
    const head = [m.head[0] - lean * 0.8, m.head[1] + look, m.head[2]];
    _q.setFromAxisAngle(UP, yaw);
    const hands = SIDES.map((sg) => [sg * 0.3, 1, 0.3]);
    poser.strike({ hip, hipR: [m.hipR[0] + lean, m.hipR[1], m.hipR[2]], spine: m.spine, head, hands, elbows: ELBOWS, feet, feetR, knees: m.knees }, x, y, z, _q);
    // the hands from their shoulders
    const a = rig.pose;
    for (let i = 0; i < 2; i++) {
      const b = i ? BONE.UPPER_ARM_R : BONE.UPPER_ARM_L, o = b * 8, [out, up, on] = m.reach[i], side = SIDES[i] * out;
      _v.copy(rig.bind[b]).multiplyScalar(s).applyQuaternion(_q.set(a[o], a[o + 1], a[o + 2], a[o + 3]));
      const hand = rig.hands[i].set(_v.x + a[o + 4] + (cs * side + sn * on) * s, _v.y + a[o + 5] + up * s, _v.z + a[o + 6] + (cs * on - sn * side) * s);
      if (plain) poser.reach(i, hand, _w.set(cs * SIDES[i] * 0.3 - sn * 0.8, -0.5, -sn * SIDES[i] * 0.3 - cs * 0.8)); else softReach(poser, i, hand, null, 0.4);
    }
    this.swing(m, x, y, z, ground, dt, (POLE[style] ?? SKATING_POLE) * s);
    return rig;
  }

  /** The poles: the tip stays where it is in the snow while the hand presses on it; else it comes after the hand, just over the snow */
  swing(m, x, y, z, ground, dt, long) {
    const { rig } = this.poser, sn = sin(rig.yaw), cs = cos(rig.yaw);
    _fwd.set(sn, 0, cs); _left.set(cs, 0, -sn);
    for (let i = 0; i < 2; i++) {
      const pole = this.poles[i], hand = rig.hands[i], sg = SIDES[i], push = m.push[i] && this.fade > 0.5, high = max(0.05, hand.y - ground(hand.x, hand.z) + 0.03);
      pole.length = long;
      if (push && !pole.planted && !pole.used) {
        pole.tip.copy(hand).addScaledVector(_fwd, -Math.sqrt(max(0, long * long - high * high)) * 0.92).addScaledVector(_left, sg * 0.08);
        pole.tip.y = ground(pole.tip.x, pole.tip.z) - 0.05;
        pole.planted = pole.used = true;
      }
      if (!push) pole.used = false;
      const far = pole.planted ? pole.tip.distanceTo(hand) : 0;
      if (pole.planted && (!push || far > long * 1.06 || far < long * 0.6)) pole.planted = false;
      if (pole.planted) { pole.dir.subVectors(pole.tip, hand); pole.length = min(long * 1.06, far); pole.dir.divideScalar(far || 1); } else {
        const on = ((hand.x - x) * sn + (hand.z - z) * cs) / rig.s;
        const back = m.under ? 1.42 : max(Math.acos(min(1, high / long)) + 0.03, m.push.some(Boolean) || this.tech !== TECH.STAND ? 0.85 - 0.45 * clamp((on - 0.13) / 0.5, -0.6, 1) : 0);
        _d.copy(UP).multiplyScalar(-cos(back)).addScaledVector(_fwd, -sin(back)).addScaledVector(_left, sg * 0.1).normalize();
        pole.dir.lerp(_d, 1 - Math.exp(-dt * 12)).normalize();
        // (never into the snow)
        const tip = hand.y + pole.dir.y * long, floor = ground(hand.x + pole.dir.x * long, hand.z + pole.dir.z * long) - 0.03;
        if (tip < floor) { const dy = max(-1, (floor - hand.y) / long), k = Math.sqrt(1 - dy * dy) / (hypot(pole.dir.x, pole.dir.z) || 1); pole.dir.set(pole.dir.x * k, dy, pole.dir.z * k); }
      }
      // (the fist round the grip, let go of behind)
      const E = this.extra, h = E.hand[i].along; h[0] = pole.dir.x; h[1] = pole.dir.y; h[2] = pole.dir.z;
      E.curl[i] = m.under ? 0.9 : 0.3 + 0.58 * clamp((((hand.x - x) * sn + (hand.z - z) * cs) / rig.s + 0.3) / 0.3);
    }
  }
}
const ELBOWS = [[0.4, -0.5, -0.8], [-0.4, -0.5, -0.8]], _q2 = new THREE.Quaternion(), _v2q = (q) => _q2.set(q[0], q[1], q[2], q[3]);
