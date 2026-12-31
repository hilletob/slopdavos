import * as THREE from 'three/webgpu';
import { attribute, instancedBufferAttribute, mix, step, vec3 } from 'three/tsl';
import { QUALITY } from './quality.js';

// js/umbrella.js
// The umbrellas of the passers-by (js/character/street.js): eight ribs, a stick and its handle, all of them one instanced
// draw. Whoever has one up holds it in their right hand (js/pedestrians.js PersonRig.brolly); it opens as the hand comes up.
const RIBS = 8, RADIUS = 0.53, RISE = 0.25, STICK = 0.86; // m; the stick from the hand to the crown
const COLOURS = [0x1a1c20, 0x1a1c20, 0x23304a, 0x7a1f2b, 0x2c4a3c, 0x2b2d33, 0xb5342a, 0xd09a1e, 0x5a7fa0];

function umbrellaGeometry() {
  const pos = [], cloth = [], tri = (a, b, c, k) => { pos.push(...a, ...b, ...c); cloth.push(k, k, k); };
  // the canopy: taut between the ribs, so its edge runs in between them; two rings from the crown to the edge
  const rim = (i, r, between) => { const a = (i / (RIBS * 2)) * Math.PI * 2, q = r * (between ? 0.94 - 0.03 * (r / RADIUS) : 1); return [Math.cos(a) * q, STICK - RISE * (r / RADIUS) ** 1.9 + (between ? 0.012 : 0), Math.sin(a) * q]; };
  const rings = QUALITY.mobile ? [0, RADIUS * 0.6, RADIUS] : [0, RADIUS * 0.33, RADIUS * 0.68, RADIUS];
  for (let k = 1; k < rings.length; k++) for (let i = 0; i < RIBS * 2; i++) {
    const a = rim(i, rings[k - 1], i % 2), b = rim(i + 1, rings[k - 1], (i + 1) % 2), c = rim(i + 1, rings[k], (i + 1) % 2), d = rim(i, rings[k], i % 2);
    if (k > 1) tri(a, b, c, 1);
    tri(a, c, d, 1);
  }
  // the stick, its tip over the crown and the handle in the hand
  for (const [y0, y1, r, k] of [[0.05, STICK + 0.055, 0.005, 0], [-0.075, 0.06, 0.0135, 0.4]]) for (let i = 0; i < 5; i++) {
    const p = (j, y) => [Math.cos((j / 5) * Math.PI * 2) * r, y, Math.sin((j / 5) * Math.PI * 2) * r];
    tri(p(i, y0), p(i, y1), p(i + 1, y1), k); tri(p(i, y0), p(i + 1, y1), p(i + 1, y0), k);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('cloth', new THREE.Float32BufferAttribute(cloth, 1));
  g.computeVertexNormals();
  return g;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _c = new THREE.Color();
const LEAN = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.1, 0, -0.17)); // (from the hand at the side over the head)
export class Umbrellas {
  constructor(max) {
    const dyes = this.dyes = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3), m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.55, metalness: 0 });
    dyes.setUsage(THREE.DynamicDrawUsage);
    const cloth = attribute('cloth', 'float');
    m.colorNode = mix(mix(vec3(0.42, 0.43, 0.45), vec3(0.07, 0.045, 0.03), step(0.2, cloth)), instancedBufferAttribute(dyes, 'vec3'), step(0.9, cloth));
    this.max = max; this.n = 0;
    this.mesh = new THREE.InstancedMesh(umbrellaGeometry(), m, max);
    this.mesh.name = 'Umbrellas'; this.mesh.frustumCulled = false; this.mesh.castShadow = !QUALITY.mobile; this.mesh.receiveShadow = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 1; this.mesh.setMatrixAt(0, _m.makeScale(0, 0, 0)); // (one, nothing to see, until the first rain: the shader compiles at the start)
  }

  begin() { this.n = 0; }
  /** The umbrella in the hand of a PersonRig */
  add(rig) {
    const open = rig.holdW;
    if (!(open > 0.05) || this.n >= this.max) return;
    const k = open * open * (3 - 2 * open), s = rig.s;
    this.mesh.setMatrixAt(this.n, _m.compose(rig.handAt, _q.copy(rig.handQ).multiply(LEAN), _s.set(s * (0.12 + 0.88 * k), s, s * (0.12 + 0.88 * k))));
    _c.set(COLOURS[Math.floor(rig.seed * 97.3) % COLOURS.length]).toArray(this.dyes.array, this.n++ * 3);
  }
  end() {
    if (!this.n) { if (this.mesh.visible && this.shown) this.mesh.visible = false; return; }
    this.shown = true; this.mesh.visible = true; this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true; this.dyes.needsUpdate = true;
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); }
}
