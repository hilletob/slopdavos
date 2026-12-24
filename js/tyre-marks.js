import * as THREE from 'three/webgpu';
import { attribute, float, uv, smoothstep, vec3, vec4 } from 'three/tsl';
import { QUALITY } from './quality.js';

// js/tyre-marks.js
// What sliding tyres leave behind (js/gta-damage.js steps it for the car the player drives): black marks of the rear wheels on
// the asphalt, the oldest going first, and what rises from them: smoke on a dry road, snow in winter, dust off the road.
// One mesh for all marks: a ring of quads, each from one step of a wheel to the next.

const MAX = QUALITY.mobile ? 160 : 700, STEP = 0.34; // (quads; m between two)
const FROM = 1.6; // (m/s a tyre must slide to leave anything)

export class TyreMarks {
  constructor(scene) {
    this.scene = scene; this.next = 0; this.used = 0; this.last = [null, null]; this.puff = 0;
  }
  _mesh() {
    if (this.mesh) return this.mesh;
    const g = new THREE.BufferGeometry(), n = MAX * 6;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    g.setAttribute('aDark', new THREE.BufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < MAX; i++) [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]].forEach(([u, v], k) => g.attributes.uv.setXY(i * 6 + k, u, v));
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
    // (soft along its edges)
    const u = uv().x, edge = smoothstep(0, 0.22, u).mul(smoothstep(0, 0.22, float(1).sub(u)));
    m.colorNode = vec4(vec3(0.012, 0.012, 0.013), attribute('aDark', 'float').mul(edge));
    m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -6;
    const mesh = this.mesh = new THREE.Mesh(g, m);
    mesh.name = 'Tyre marks'; mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.userData.dynamic = true;
    this.scene.add(mesh);
    return mesh;
  }
  /** One wheel's strip on from where it was: a, b the edges [x, y, z] of the last step and of this one */
  _quad(a, b, c, d, dark) {
    const { position, aDark } = this._mesh().geometry.attributes, o = this.next * 6;
    [a, b, c, a, c, d].forEach((p, k) => { position.setXYZ(o + k, p[0], p[1], p[2]); aDark.setX(o + k, dark); });
    this.next = (this.next + 1) % MAX; this.used = Math.min(MAX, this.used + 1);
    // (the oldest fade before they are overwritten)
    for (let i = 0; i < 24; i++) { const q = ((this.next + i) % MAX) * 6; for (let k = 0; k < 6; k++) aDark.setX(q + k, Math.min(aDark.getX(q + k), 0.6 * (i / 24))); }
    position.needsUpdate = aDark.needsUpdate = true;
  }
  /**
   * A frame: `car` (position, heading, skid: how fast its rear tyres slide, m/s), `half` half its track, `axle` the rear axle's distance
   * behind its origin, `ground(x, z)` the height of what it drives on, `on` { paved, winter, wet }, `spawn` a ParticleBatch's.
   */
  step(dt, car, { half = 0.72, axle = 1.23, ground, on, spawn, share = 1 }) {
    const skid = car.skid || 0;
    if (skid < FROM || car.hop || car.airborne || car.tip?.down) { this.last[0] = this.last[1] = null; return; }
    const sin = Math.sin(car.heading), cos = Math.cos(car.heading), hard = Math.min(1, (skid - FROM) / 6 + 0.25), w = 0.1;
    // (across the way it slides, not across the car)
    const mx = sin * car.speed + (car.vx || 0), mz = cos * car.speed + (car.vz || 0), l = Math.hypot(mx, mz) || 1, nx = mz / l, nz = -mx / l;
    for (const e of [0, 1]) {
      const s = e ? 1 : -1, x = car.position.x - sin * axle + cos * half * s, z = car.position.z - cos * axle - sin * half * s, was = this.last[e];
      if (was && Math.hypot(x - was.x, z - was.z) < STEP) continue;
      const y = ground(x, z) + 0.022, a = [x - nx * w, y, z - nz * w], b = [x + nx * w, y, z + nz * w];
      if (was && Math.hypot(x - was.x, z - was.z) < 3 && on.paved && !on.winter) this._quad(was.a, was.b, b, a, 0.62 * hard * (1 - 0.6 * (on.wet || 0)));
      this.last[e] = { x, z, a, b };
      if (!spawn || Math.random() > hard * share) continue;
      const rise = { x, y: y + 0.12, z, vx: mx * 0.22 + (Math.random() - 0.5), vz: mz * 0.22 + (Math.random() - 0.5), kind: 'smoke' };
      if (on.winter) spawn({ ...rise, vy: 0.9 + Math.random(), gravity: 3, drag: 1.2, life: 0.8, size0: 0.25, size1: 1.3, alpha: 0.5, r: 0.86, g: 0.9, b: 0.96 });
      else if (on.paved) { if (skid > 3.5 && (on.wet || 0) < 0.4) spawn({ ...rise, vy: 0.5 + Math.random() * 0.5, drag: 1.6, life: 1.1 + Math.random() * 0.7, size0: 0.35, size1: 2.1, alpha: 0.2 + 0.16 * hard, r: 0.72, g: 0.72, b: 0.74 }); }
      else spawn({ ...rise, vy: 0.8 + Math.random() * 0.6, drag: 1.3, life: 1 + Math.random() * 0.5, size0: 0.3, size1: 1.7, alpha: 0.3, r: 0.5, g: 0.43, b: 0.33 });
    }
  }
}
