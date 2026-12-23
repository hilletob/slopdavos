// js/ski-victim.js
// Somebody whose skis or board have just been taken (js/ski-theft.js): a moment shouting after the thief with the fist up,
// then off on foot through the snow, a look back now and then. The skiers of the runs (js/winter-sports.js) and of the
// Loipen (js/cross-country.js) each draw their own; this walks them.
import * as THREE from 'three/webgpu';
import { Poser, waveElbow, waveTarget } from './mission-people.js';

const SHOUT = 2.2; // s
const PACE = 1.15; // m/s through the snow in ski boots
const STAY = 30; // s before they may go, out of sight
const _hand = new THREE.Vector3(), _elbow = new THREE.Vector3();
const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

export class Victim {
  /** On foot at (x, z) with the thief at `from`; `rig` a PersonRig to walk in (default: their own), `ground(x, z)` the snow */
  constructor(x, z, from, ground, { rig = null, scale = 1, female = false } = {}) {
    this.poser = rig ? Object.assign(Object.create(Poser.prototype), { rig, saved: new Float32Array(rig.pose.length) }) : new Poser({ scale, female });
    this.rig = this.poser.rig;
    this.from = { x: from.x, z: from.z };
    // (a step aside, off the skis, and later away from the thief)
    const dx = x - from.x, dz = z - from.z, d = Math.hypot(dx, dz);
    this.dx = d > 0.05 ? dx / d : 1; this.dz = d > 0.05 ? dz / d : 0;
    this.x = x + this.dx * 0.9; this.z = z + this.dz * 0.9;
    this.ground = (_, gx, gz) => ground(gx, gz);
    this.t = 0;
    this.yaw = Math.atan2(-this.dx, -this.dz);
    this.rig.reset(this.x, this.z, this.yaw, this.ground);
    this.y = ground(this.x, this.z);
  }

  get gone() { return this.t > STAY; }
  /** What the other skiers steer round (js/ski-avoid.js) */
  get body() { return { x: this.x, y: this.y, z: this.z, vx: 0, vz: 0, fx: this.dx, fz: this.dz, halfW: 0.35, halfL: 0.35 }; }

  /** `thief` { x, z }: where they are now (they shout after them) */
  update(dt, thief) {
    thief ||= this.from;
    this.t += dt;
    const shouting = this.t < SHOUT, back = !shouting && this.t < 14 && this.t % 4 > 3.1;
    const v = shouting || back ? 0 : PACE * Math.min(1, (this.t - SHOUT) * 2);
    this.x += this.dx * v * dt; this.z += this.dz * v * dt;
    const want = shouting || back ? Math.atan2(thief.x - this.x, thief.z - this.z) : Math.atan2(this.dx, this.dz);
    const turn = wrap(want - this.yaw);
    this.yaw += Math.max(-5 * dt, Math.min(5 * dt, turn));
    this.rig.update(dt, this.x, this.z, this.yaw, this.ground);
    this.y = this.ground(null, this.x, this.z);
    if (shouting || back) this.poser.reach(1, waveTarget(_hand, this, this.y, this.t * 1.6), waveElbow(_elbow, this), Math.min(1, this.t * 4));
  }
}
