import * as THREE from 'three/webgpu';
import { float, texture } from 'three/tsl';
import { nightGlow } from './building-kit.js';
import { CROWD_POSES } from './event-crowd.js';

// js/paper-flags.js
// Little paper flags in the raised right hands of an event's people (js/event-crowd.js, js/event-people.js). A flag belongs to
// whoever holds it: it is there while they are (their hours, as far as they are drawn) and goes where their hand goes when they
// come to life, wave, or step out of somebody's way. One instanced draw for each kind of flag.

const STICK = 0.05; // (the share of the picture that is the stick's colour)
/** The stick from the palm up, the paper at its top to the bearer's right; its picture on both sides */
function flagShape() {
  const p = [], uv = [], index = [];
  const quad = (a, b, c, d, u0, u1) => { const n = p.length / 3; for (const q of [a, b, c, d]) p.push(...q); uv.push(u0, 0, u1, 0, u1, 1, u0, 1); index.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  const at = (y) => [-0.06 * (y + 0.06) / 0.44, y, 0.06 * (y + 0.06) / 0.44], lo = at(-0.06), hi = at(0.38), w = 0.008;
  for (const [x, z] of [[w, 0], [0, w]]) quad([lo[0] - x, lo[1], lo[2] - z], [lo[0] + x, lo[1], lo[2] + z], [hi[0] + x, hi[1], hi[2] + z], [hi[0] - x, hi[1], hi[2] - z], 0.01, STICK - 0.02);
  const a = at(0.18), b = at(0.38);
  quad([a[0] - 0.26, a[1], a[2]], a, b, [b[0] - 0.26, b[1], b[2]], STICK, 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals();
  return g;
}
function picture(art) {
  if (typeof document === 'undefined') return new THREE.Texture(); // (the tests: nothing to draw on)
  const c = document.createElement('canvas'), W = 128, H = 96, s = Math.ceil(W * STICK);
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.translate(s, 0); art.draw(g, W - s, H); g.translate(-s, 0);
  g.fillStyle = '#e9dcc0'; g.fillRect(0, 0, s, H);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), NONE = new THREE.Matrix4().makeScale(0, 0, 0);
/** Where the flag of `p` is, or null while nobody is to be seen: the living figure's palm, the frozen one's */
export function flagPlace(p, out = _m) {
  const a = p.actor;
  if (!a && !(p.mesh?.visible)) return null;
  if (a) { a.palm(1, _p); _q.setFromAxisAngle(UP, a.yaw); } else {
    const [x, y, z] = CROWD_POSES.wave.hands[1], sn = Math.sin(p.yaw), cs = Math.cos(p.yaw);
    _p.set(p.x + (x * cs + z * sn) * p.scale, p.y + y * p.scale, p.z + (z * cs - x * sn) * p.scale); _q.setFromAxisAngle(UP, p.yaw);
  }
  return out.compose(_p, _q, _s.setScalar(p.scale));
}

export class PaperFlags {
  /** `held`: [{ p: somebody of a built set's crowd, art: { key, draw(g, W, H) } }] */
  constructor(held, name = 'Paper flags') {
    this.group = new THREE.Group(); this.group.name = name;
    this.shape = flagShape(); this.kinds = [];
    for (const { p, art } of held) {
      let k = this.kinds.find((q) => q.art === art);
      if (!k) this.kinds.push(k = { art, people: [], still: [] });
      k.people.push(p);
    }
    for (const k of this.kinds) {
      k.map = picture(k.art);
      const m = new THREE.MeshStandardNodeMaterial({ map: k.map, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
      m.emissiveNode = texture(k.map).rgb.mul(nightGlow().mul(float(0.3)));
      k.mesh = new THREE.InstancedMesh(this.shape, m, k.people.length);
      k.mesh.name = `${name} ${k.art.key}`; k.mesh.frustumCulled = false; k.mesh.visible = false; // (the people move: no sphere of their own)
      k.people.forEach((_p2, i) => k.mesh.setMatrixAt(i, NONE));
      this.group.add(k.mesh);
    }
  }

  /** After the people of the set have moved; `on`: whether the set shows at all */
  update(on = true) {
    for (const k of this.kinds) {
      let any = false, changed = false;
      if (on) k.people.forEach((p, i) => {
        // (a frozen one's stays where it is: written once)
        const state = p.actor ? 'live' : p.mesh?.visible ? 'still' : 'none';
        any ||= state !== 'none';
        if (state === k.still[i] && state !== 'live') return;
        k.still[i] = state; changed = true;
        k.mesh.setMatrixAt(i, flagPlace(p) || NONE);
      });
      k.mesh.visible = any;
      if (changed) k.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() { this.shape.dispose(); for (const k of this.kinds) { k.map.dispose(); k.mesh.material.dispose(); k.mesh.dispose(); } this.group.removeFromParent(); }
}
