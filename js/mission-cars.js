import * as THREE from 'three/webgpu';
import { BODY_SPECS, buildCarGeometry, createLoftedCarMaterial, buildLightbarGeometry, createLightbarMaterial } from './actor-models.js';
import { createPv5Mesh, lampCode } from './kia-pv5.js';
import { isPv5 } from './kia-pv5-shape.js';
import { createContactShadowMaterial } from './tsl-materials.js';

// js/mission-cars.js
// Cars a mission drives by itself (js/missions-toeff.js: who waits at the closed road; js/missions-polizei.js: the one that
// flees, the second patrol). The traffic's own bodies as instanced draws, one a kind, their lamps, a contact shadow; on the
// phone as on the desktop. Solid for the player and the traffic as bodies among js/traffic.js tramBodies.
//   const pool = new CarPool(run, { kinds: { sedan: 6, suv: 4, police: 1 }, bodies: 10 });
//   pool.draw([{ body: 'sedan', paint: 0xc3c7cb, x, z, y, yaw, speed?, pitch?, roll?, brake?, blink? (-1 | 1 | 2 both), blue?, solid? }]);   every frame
// Everything goes with the run (its group, its trafficBodies).

const AWAY = -1e6;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _s = new THREE.Vector3(1, 1, 1), _p = new THREE.Vector3(), _c = new THREE.Color();
/** The paints one sees most of */
export const PAINTS = [0xc3c7cb, 0x8e9399, 0x5a5f66, 0x2f3338, 0x15181c, 0xf1f2f3, 0x1f2f4d, 0x2b3f63, 0x8e1b1b, 0x2e3d33, 0xb22d23, 0x6f8fa8];
export const HALF = { sedan: 2.35, hatch: 2.05, suv: 2.3, pv5: 2.35, pv5camper: 2.35, pv5cargo: 2.35, police: 2.35, doctor: 2.3 };

export class CarPool {
  constructor(run, { kinds, bodies = 12 }) {
    this.run = run; this.t = 0; this.kinds = {};
    const root = this.root = new THREE.Group();
    root.name = 'MissionCars';
    let total = 0;
    for (const [kind, n] of Object.entries(kinds)) {
      const police = kind === 'police', lit = police || kind === 'doctor', spec = BODY_SPECS[police ? 'sedan' : kind === 'doctor' ? 'suv' : kind];
      let mesh, bar = null;
      if (isPv5(kind)) mesh = createPv5Mesh(kind, 'near', n, { wheels: true });
      else {
        const geo = buildCarGeometry(spec, true), material = createLoftedCarMaterial(spec);
        geo.setAttribute('paintColor', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3));
        geo.setAttribute('carState', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
        material.userData.shared = true; // (kept by js/actor-models.js, the traffic's own)
        mesh = new THREE.InstancedMesh(geo, material, n);
      }
      if (lit) { // ('doctor': the emergency doctor's car, an SUV with a light bar)
        const mat = createLightbarMaterial(); mat.userData.shared = true;
        bar = new THREE.InstancedMesh(buildLightbarGeometry(spec), mat, n);
        bar.frustumCulled = false; root.add(bar);
      }
      mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
      root.add(mesh);
      this.kinds[kind] = { mesh, bar, n, used: 0, pv5: isPv5(kind), police };
      total += n;
    }
    this.shadow = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.22, 1).rotateX(-Math.PI / 2), createContactShadowMaterial(), total);
    this.shadow.renderOrder = 998; this.shadow.frustumCulled = false;
    root.add(this.shadow);
    run.storage(root);
    run.group.add(root);
    this.bodies = Array.from({ length: bodies }, () => {
      const b = { x: 0, z: AWAY, prevX: 0, prevZ: AWAY, y: 0, sin: 0, cos: 1, halfW: 0.95, halfL: 2.35, mass: 1500, vx: 0, vz: 0, angularVel: 0, parked: 'mission' };
      run.hooks.trafficBodies?.push(b); run.trafficBodies.push(b);
      return b;
    });
  }

  draw(list, dt = 0) {
    this.t += dt;
    for (const k of Object.values(this.kinds)) k.used = 0;
    let shadows = 0, solid = 0;
    const on = this.t % 0.8 < 0.4 ? 1 : 0;
    for (const c of list) {
      const K = this.kinds[c.body];
      if (!K || K.used >= K.n) continue;
      const i = K.used++, A = K.mesh.geometry.attributes, paint = A.paintColor?.array, st = A.carState.array, o = i * 4;
      _m.compose(_p.set(c.x, c.y, c.z), _q.setFromEuler(_e.set(c.pitch || 0, c.yaw, c.roll || 0)), _s.set(1, 1, 1));
      K.mesh.setMatrixAt(i, _m);
      K.bar?.setMatrixAt(i, _m);
      if (paint) { _c.setHex(c.paint ?? 0xf1f2f3); if (Math.abs(paint[i * 3] - _c.r) + Math.abs(paint[i * 3 + 1] - _c.g) + Math.abs(paint[i * 3 + 2] - _c.b) > 1e-4) { paint[i * 3] = _c.r; paint[i * 3 + 1] = _c.g; paint[i * 3 + 2] = _c.b; A.paintColor.needsUpdate = true; } }
      const b = [c.brake ? 1 : 0, c.blink === -1 || c.blink === 2 ? on : 0, c.blink === 1 || c.blink === 2 ? on : 0, K.pv5 ? lampCode(true) : K.police ? 1 : 0];
      if (st[o] !== b[0] || st[o + 1] !== b[1] || st[o + 2] !== b[2] || st[o + 3] !== b[3]) { st.set(b, o); A.carState.needsUpdate = true; }
      if (K.bar) K.bar.userData.lit = c.blue !== false;
      const half = HALF[c.body] || 2.35;
      this.shadow.setMatrixAt(shadows++, _m.compose(_p.set(c.x, c.y + 0.02, c.z), _q.setFromEuler(_e.set(c.pitch || 0, c.yaw, 0)), _s.set(1, 1, half * 2 + 0.38)));
      if (c.solid !== false && solid < this.bodies.length) {
        const B = this.bodies[solid++], v = c.speed || 0;
        const jump = B.z === AWAY || Math.hypot(B.x - c.x, B.z - c.z) > 8;
        B.prevX = jump ? c.x : B.x; B.prevZ = jump ? c.z : B.z;
        Object.assign(B, { x: c.x, z: c.z, y: c.y, sin: Math.sin(c.yaw), cos: Math.cos(c.yaw), halfL: half, vx: Math.sin(c.yaw) * v, vz: Math.cos(c.yaw) * v });
      }
    }
    for (const K of Object.values(this.kinds)) for (const m of [K.mesh, K.bar]) if (m) { m.count = K.used; m.visible = K.used > 0; m.instanceMatrix.needsUpdate = true; }
    this.shadow.count = shadows; this.shadow.visible = shadows > 0; this.shadow.instanceMatrix.needsUpdate = true;
    for (; solid < this.bodies.length; solid++) { const B = this.bodies[solid]; if (B.z !== AWAY) Object.assign(B, { x: 0, z: AWAY, prevX: 0, prevZ: AWAY, vx: 0, vz: 0 }); }
  }
}
