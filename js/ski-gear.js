import * as THREE from 'three/webgpu';
import { attribute, mix, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { QUALITY } from './quality.js';
import { carvingBoard, carvingSki } from './mission-people.js';

// js/ski-gear.js
// The skis and snowboards the passers-by carry through the town in winter (js/character/street.js): a pair of skis over the right
// shoulder, the arm laid over it, its poles in the left hand, a board under the right arm (js/pedestrians.js HOLDS: where the hand is). An instanced draw each for the skis,
// the poles and the boards, each in two colours of their own.
const TOPS = [0xc4262e, 0x16181c, 0x1d5bc4, 0xe9e7e0, 0x0f7f86, 0xe2b414, 0x2c2f36, 0xd8591c, 0x6b3f8f], SECONDS = [0xf0efe8, 0xd8402a, 0x16181c, 0x2b7f9e, 0xe2b414, 0x8fc41f];
const METAL = [0.28, 0.3, 0.33], DARK = [0.012, 0.013, 0.016];

// (tone: a colour of its own where dye is 0, the first or the second of the owner's where it is 1 or 2)
function toned(geometry, tone, dye = 0) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry, n = g.attributes.position.count;
  g.deleteAttribute('uv');
  g.setAttribute('tone', new THREE.Float32BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => tone[i % 3]), 3));
  g.setAttribute('dye', new THREE.Float32BufferAttribute(new Float32Array(n).fill(dye), 1));
  return g;
}
const rod = (r, r2, l, x, y, z) => new THREE.CylinderGeometry(r2, r, l, QUALITY.mobile ? 4 : 6).rotateX(Math.PI / 2).translate(x, y, z);

/** A pair base to base lying flat, tips ahead (+z), the hand on it at the origin */
export function shoulderedSkis() {
  const fine = !QUALITY.mobile, parts = [], HAND = 0.74, UP = -0.068; // (m from the bindings' middle to the hand, towards the tips: the bindings lie behind the shoulder; the bases' height under it)
  for (const turn of [0, Math.PI]) {
    const s = carvingSki({ fine }), to = (g, tone, dye) => parts.push(toned(g.rotateZ(turn).translate(0, UP + (turn ? -0.002 : 0.002), -HAND), tone, dye));
    to(s.top, DARK, 1); to(s.shovel, DARK, 2); to(s.side, DARK); to(s.binding, METAL);
    if (s.stripe) to(s.stripe, METAL);
  }
  return mergeGeometries(parts);
}
/** Their two poles in the other hand, held just under the grips at the origin, the tips down behind */
export function carriedPoles() {
  const fine = !QUALITY.mobile, parts = [];
  for (const [x, y, z] of [[-0.011, 0.006, 0], [0.011, -0.006, 0.03]]) {
    parts.push(toned(rod(0.0052, 0.0078, 1.02, x, y, z - 0.42), DARK, 2), toned(rod(0.0145, 0.016, 0.12, x, y, z + 0.13), DARK));
    if (fine) parts.push(toned(rod(0.032, 0.024, 0.01, x * 2.4, y * 2, z - 0.85), DARK), toned(rod(0.0185, 0.017, 0.02, x, y, z + 0.195), DARK));
  }
  return mergeGeometries(parts);
}
/** A board on its edge along the body, its base towards it, the fingers under it at the origin */
export function carriedBoard() {
  const b = carvingBoard({ fine: !QUALITY.mobile }), parts = [], to = (g, tone, dye) => parts.push(toned(g.rotateZ(Math.PI / 2).translate(-0.02, 0.155, -0.04), tone, dye));
  // (its top with the bindings looks away from the body: to the wearer's right, -x; the bars of its graphic on the base too)
  if (b.graphic) to(b.graphic.clone().translate(0, -0.0148, 0), DARK, 1);
  to(b.top, DARK, 1); to(b.side, DARK, 2); to(b.binding, METAL); to(b.straps, DARK);
  if (b.graphic) to(b.graphic, DARK, 2);
  return mergeGeometries(parts);
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _c = new THREE.Color();
// how each lies in the chest's frame: the skis sloping a little down to the hand ahead, tips a little outwards; the poles' tips down behind, a hand's breadth over the ground; the board's nose a little up
const LIES = { poles: new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.15, 0.06, 0, 'YXZ')), skis: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.22, -0.06, 0, 'YXZ')), board: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.13, 0.05, 0.06, 'YXZ')) };
const part = (x) => x - Math.floor(x);

export class SkiGear {
  constructor(max) {
    const material = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.38, metalness: 0 }), dye = attribute('dye', 'float');
    material.colorNode = mix(mix(attribute('tone', 'vec3'), attribute('own', 'vec3'), dye.min(1)), attribute('second', 'vec3'), dye.sub(1).max(0)).max(vec3(0));
    this.max = max; this.group = new THREE.Group(); this.group.name = 'Carried skis';
    this.kinds = Object.fromEntries(Object.entries({ skis: shoulderedSkis, poles: carriedPoles, board: carriedBoard }).map(([kind, make]) => {
      const geometry = make(), dyes = ['own', 'second'].map((name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); a.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute(name, a); return a; });
      const mesh = new THREE.InstancedMesh(geometry, material, max);
      mesh.name = `Carried ${kind}`; mesh.frustumCulled = false; mesh.castShadow = !QUALITY.mobile; mesh.receiveShadow = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 1; mesh.setMatrixAt(0, _m.makeScale(0, 0, 0)); // (one, nothing to see, until somebody carries some: the shader compiles at the start)
      this.group.add(mesh);
      return [kind, { mesh, dyes, n: 0, shown: false }];
    }));
  }
  begin() { for (const k of Object.values(this.kinds)) k.n = 0; }
  /** What a PersonRig carries (rig.brolly: 'skis', 'board') */
  add(rig) {
    if (!this.kinds[rig.held] || !rig.handAt || rig.holdW < 0.5) return;
    this.put(rig.held, rig, rig.handAt);
    if (rig.held === 'skis' && rig.otherAt) this.put('poles', rig, rig.otherAt);
  }
  put(kind, rig, at) {
    const k = this.kinds[kind];
    if (k.n >= this.max) return;
    k.mesh.setMatrixAt(k.n, _m.compose(at, _q.copy(rig.handQ).multiply(LIES[kind]), _s.setScalar(1)));
    _c.set(TOPS[Math.floor(part(rig.seed * 61.7) * TOPS.length)]).toArray(k.dyes[0].array, k.n * 3);
    _c.set(SECONDS[Math.floor(part(rig.seed * 37.9) * SECONDS.length)]).toArray(k.dyes[1].array, k.n++ * 3);
  }
  end() {
    for (const k of Object.values(this.kinds)) {
      if (!k.n) { if (k.shown) k.mesh.visible = false; continue; }
      k.shown = true; k.mesh.visible = true; k.mesh.count = k.n;
      k.mesh.instanceMatrix.needsUpdate = true; for (const a of k.dyes) a.needsUpdate = true;
    }
  }
  dispose() { this.group.removeFromParent(); for (const { mesh } of Object.values(this.kinds)) { mesh.geometry.dispose(); mesh.dispose(); } this.kinds.skis.mesh.material.dispose(); }
}
