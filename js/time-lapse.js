// js/time-lapse.js
// The time lapses on the long ways of the tours and walks (js/missions-splitboard.js, js/missions-hike.js, the helicopter's
// flight across the valley js/missions-heliblast.js): the clock that runs along, the camera flying beside whoever is on the way.
// What a lapse leaves out counts on the mission's clock as if it had been walked: state.lapseMs, js/missions.js penaltyMs.
import * as THREE from 'three/webgpu';
import { groundHeight } from './terrain.js';
import { gameClock } from './game-clock.js';

export const ease = (u) => { const v = u < 0 ? 0 : u > 1 ? 1 : u; return v * v * (3 - 2 * v); };
const UP = new THREE.Vector3(0, 1, 0), _eye = new THREE.Vector3(), _aim = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();

/** The game's clock moved on by the lapses of a run, in steps of two minutes (each brings the light along); back at a restart */
export class LapseClock {
  constructor() { this.base = gameClock.total; this.shown = 0; }
  reset() { if (this.shown) { gameClock.jumpTo(this.base); this.shown = 0; } else this.base = gameClock.total; }
  /** `minutes` since the run began */
  to(minutes) {
    const step = Math.floor(minutes / 2) * 2;
    if (step === this.shown) return;
    this.shown = step;
    gameClock.jumpTo(this.base + step);
  }
}

/** The camera drawn over to (eye) looking at (aim), by `k` (0: the game's own, 1: all the way) */
export function drawOver(cam, eye, aim, k) {
  if (k <= 0) return;
  eye.y = Math.max(eye.y, groundHeight(eye.x, eye.z) + 1.6);
  cam.position.lerp(eye, k);
  cam.quaternion.slerp(_q.setFromRotationMatrix(_m.lookAt(eye, aim, UP)), k);
  cam.updateMatrixWorld();
}

/** Flying along beside somebody on their way: `at(s)` the point { x, z } at `s` m of it, its bends smoothed out of the flight;
 *  `f` how far through the lapse, `side` 1 the left, `k` as in drawOver */
export function flyBeside(cam, at, s, f, k, { side = 1, off = 17, back = 15, up = 7 } = {}) {
  const a = { ...at(Math.max(0, s - 45)) }, b = { ...at(s + 45) }, now = { ...at(s) }, L = Math.hypot(b.x - a.x, b.z - a.z) || 1, dx = (b.x - a.x) / L, dz = (b.z - a.z) / L;
  const y = groundHeight(now.x, now.z), o = off * (1 - 0.25 * f) * side, r = back * (1 - 0.4 * f);
  _eye.set(now.x - dx * r + dz * o, y + up + 2 * f, now.z - dz * r - dx * o);
  _aim.set(now.x + dx * 6, y + 2.4, now.z + dz * 6);
  drawOver(cam, _eye, _aim, k);
}
