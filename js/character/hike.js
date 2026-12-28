// js/character/hike.js
// Walking with two poles, on top of a PersonRig's gait: the studio's hiker, the missions' (js/missions-tour.js poleArms) and
// the winter hikers (js/winter-hikers.js) alike. Each pole goes with the other side's foot: set down beside it as that foot
// comes down, the hand before the ribs; it stays where it is while the body goes past, pressed down and back until the
// hand is by the hip; then the hand swings forward low, the tip trailing just off the ground. Quicker than one walks (the
// missions go at a mountain run) the poles are carried: bent arms, the tips behind, off the ground.
import * as THREE from 'three/webgpu';
import { flow, keyed, softReach, trunk } from './moves.js';

const { sin, cos, min, max, sqrt, acos } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v));
export const POLE_LONG = 1.12; // m from the hand to the tip, for somebody of the rig's own height
const HAND = [ // through a cycle, 0: the other side's foot comes down: out from the middle · up · ahead of the hips (m)
  [-0.12, 0.25, 1.05, 0.33], [0, 0.245, 1.08, 0.43], [0.12, 0.245, 1.06, 0.37], [0.34, 0.255, 0.99, 0.16], [0.52, 0.27, 0.94, -0.03], [0.6, 0.28, 0.935, -0.08], [0.72, 0.28, 0.95, 0.04], [0.88, 0.25, 1.05, 0.33], [1, 0.245, 1.08, 0.43], [1.12, 0.245, 1.06, 0.37]];
/** How they walk (js/pedestrians.js PersonRig.stand()): quick steps rather than long ones, and no running with poles */
export const TREK = { spread: 0.088, toeOut: 0.1, flick: 0.2, walk: 1.65 };
const REST = [0.27, 1.03, 0.25], LIFT = 0.55;
const _t = new THREE.Vector3(), _p = new THREE.Vector3();

export class Hike {
  constructor(long = POLE_LONG) {
    this.long = long;
    this.poles = [0, 1].map(() => ({ hand: new THREE.Vector3(), dir: new THREE.Vector3(0, -0.94, -0.34), long, tip: null, done: false })); // (dir: from the hand to the tip)
    this.extra = { hand: [{ along: [0, -1, 0] }, { along: [0, -1, 0] }], curl: [0.85, 0.85], thumb: [0.8, 0.8] }; // (FullPose.expand()'s)
  }

  /** poser: { rig, reach(i, target, pole) }, the rig just updated; ground(x, z) → m; look: they glance about and at the path */
  step(poser, ground, dt, { look = true } = {}) {
    const { rig } = poser;
    if (!rig.footing.walk && !rig.footing.stiff) rig.stand(TREK);
    const s = rig.s, sy = sin(rig.yaw), cy = cos(rig.yaw), g = clamp((rig.speed - 0.15) / 0.75), up = clamp(rig.slope, -0.6, 0.7), L = this.long * s, under = rig.pelvisY - 0.945 * s, t = rig.time;
    const jog = clamp((rig.speed - 3) / 1.4), press = (1 - jog) * max(0, sin(rig.phase * 4 * Math.PI)) * g; // (onto the poles, twice a cycle)
    const aside = look ? keyed([[0, 0], [3, 0], [4, 0.4], [5.6, 0.34], [6.6, 0], [10, 0], [11, -0.34], [12.2, -0.3], [13, 0], [15, 0]], t, 15) : 0, down = look ? keyed([[0, 0.1], [2.8, 0.12], [4, -0.03], [6, 0], [7.5, 0.13], [15, 0.1]], t, 15) : 0;
    trunk(poser, [0.055 * g * (1 - 1.6 * jog) + 0.045 * press + 0.05 * max(0, up) * (1 - jog), rig.twist * 0.35 + aside * 0.18, -0.25 * rig.aside], { look: [down * g, aside * 0.8, 0], follow: 0.2 });
    for (let i = 0; i < 2; i++) {
      const side = i ? -1 : 1, P = this.poles[i], q = (rig.phase + (i ? 0 : 0.5)) % 1, swing = cos(q * 2 * Math.PI), run = [0.25 - 0.035 * swing, 1.09 + 0.07 * swing, 0.17 + 0.17 * swing], k = flow(HAND, q).map((x, n) => (REST[n] + (x - REST[n]) * g) * (1 - jog) + run[n] * jog), on = jog < 0.5 && (g < 0.25 || q < LIFT);
      _t.set(rig.x + sy * k[2] * s + cy * side * k[0] * s, under + (k[1] + up * k[2] * 0.6) * s, rig.z + cy * k[2] * s - sy * side * k[0] * s);
      if (!on) { P.tip = null; P.done = false; } else if (!P.tip && !P.done) {
        // set down where it reaches the ground behind the hand
        const back = sqrt(max(0.02, L * L - (_t.y - ground(_t.x, _t.z)) ** 2)), x = _t.x - sy * back + cy * side * 0.045 * s, z = _t.z - cy * back - sy * side * 0.045 * s;
        P.tip = new THREE.Vector3(x, ground(x, z), z); P.done = true;
      }
      if (P.tip) { // it does not give: the hand goes round its tip
        const f = Math.hypot(_t.x - P.tip.x, _t.z - P.tip.z);
        if (f > 0.8 * L || _t.distanceTo(P.tip) > L * 1.18) P.tip = null; else _t.y += clamp(P.tip.y + sqrt(L * L - f * f) - _t.y, -0.12 * s, 0.12 * s) * g;
      }
      softReach(poser, i, _t, _p.set(cy * side * 0.2 - sy, -0.5, -sy * side * 0.2 - cy)); P.hand.copy(_t);
      if (P.tip) _p.subVectors(P.tip, _t); else {
        const free = 0.03 + 0.05 * sin(clamp((q - LIFT) / (1 - LIFT)) * Math.PI), y = _t.y - ground(_t.x - sy * 0.5 * s, _t.z - cy * 0.5 * s) - free * s, a = acos(clamp(y / L, 0.3, 0.97)) * (1 - jog) + (1.02 - 0.16 * swing) * jog;
        _p.set(-sy * sin(a) + cy * side * 0.09, -cos(a), -cy * sin(a) - sy * side * 0.09);
      }
      const far = P.tip ? _p.length() : L, soft = 1 - Math.exp(-dt / (P.tip ? 0.03 : 0.07));
      P.dir.lerp(_p.normalize(), soft).normalize(); P.long += (far - P.long) * soft;
      this.extra.hand[i].along = [P.dir.x, P.dir.y, P.dir.z];
    }
    return this.extra;
  }
}
