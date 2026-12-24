import * as THREE from 'three/webgpu';
import { attribute, float, normalLocal, positionGeometry, positionLocal, select, sin, time, vec3 } from 'three/tsl';
import { ACCENT, JACKET, OUTFITS, POSES, bakeFigure, between, neckRing, beanie } from './mission-people.js';
import { nightGlow } from './building-kit.js';
import { QUALITY } from './quality.js';

// js/event-crowd.js
// The people of the events' sets (js/event-kit.js): figures frozen in a pose (js/mission-people.js bakeFigure), one
// instanced draw for each kind of clothing and pose, each in colours of their own; they shift their weight, sway to the
// music and jump for joy in the vertex shader, so that a few hundred of them cost nothing in JavaScript.

const arms = (l, r, el, er) => ({ hands: [l, r], elbows: [el, er] });
export const CROWD_POSES = {
  stand: POSES.stand,
  // talking: a cup held before the chest
  drink: { ...POSES.stand, ...arms([0.27, 0.86, 0.06], [-0.13, 1.18, 0.3], [0.3, 0, -1], [-0.5, -0.7, -0.4]) },
  // both arms up
  cheer: { ...POSES.stand, head: [-0.12, 0, 0], ...arms([0.36, 1.86, 0.12], [-0.36, 1.86, 0.12], [1, 0.1, -0.2], [-1, 0.1, -0.2]) },
  // on the phone
  phone: { ...POSES.stand, head: [0.05, 0.1, 0.12], ...arms([0.27, 0.86, 0.06], [-0.13, 1.6, 0.06], [0.3, 0, -1], [-0.9, -0.5, 0.1]) },
  // clapping
  clap: { ...POSES.stand, ...arms([0.035, 1.24, 0.34], [-0.035, 1.24, 0.34], [0.7, -0.5, -0.2], [-0.7, -0.5, -0.2]) },
  // one hand up, a photo or a wave
  wave: { ...POSES.stand, ...arms([0.27, 0.86, 0.06], [-0.34, 1.82, 0.14], [0.3, 0, -1], [-1, 0, -0.2]) },
  // sitting on a bench 0.46 m high, the hands on the table or the knees
  bench: { ...POSES.stand, hip: [0, 0.55, -0.08], hipR: [0.05, 0, 0], spine: [0.1, 0, 0], ...arms([0.17, 0.78, 0.32], [-0.17, 0.78, 0.32], [0.6, -0.4, -0.5], [-0.6, -0.4, -0.5]), feet: [[0.12, 0.08, 0.36], [-0.12, 0.08, 0.36]], knees: [[0.1, 0.5, 1], [-0.1, 0.5, 1]] },
  // running, one leg ahead
  run: { ...POSES.stand, hip: [0, 0.94, 0], hipR: [0.12, 0, 0], spine: [0.08, 0, 0], ...arms([0.22, 1.06, 0.26], [-0.24, 0.98, -0.22], [0.3, -0.5, -1], [-0.3, -0.5, -1]), feet: [[0.08, 0.32, -0.42], [-0.08, 0.1, 0.36]], feetR: [[0.9, 0, 0], [-0.1, 0, 0]] }
};
export { between };

// Clothes the missions had no use for: a winter coat with a cap, a dark coat of the congress, a summer shirt
OUTFITS.evWinter ??= { top: 0x2d4a73, hem: 0.82, puff: 0.02, legs: 0x23262c, shoes: 0x1b1d22, hands: 0x1b1d22, gear: (h) => beanie(h, ACCENT).concat(neckRing(h, JACKET)) };
OUTFITS.evCoat ??= { top: 0x1c2027, hem: 0.62, puff: 0.014, legs: 0x1b1e25, shoes: 0x121317, gear: (h) => [neckRing(h, ACCENT)] };
OUTFITS.evSummer ??= { top: 0xd8dde0, hem: 0.88, puff: 0.004, sleeves: false, legs: 0x3f5673, shoes: 0xe4e4e0 };

let material = null;
function crowdMaterial() {
  if (material) return material;
  const m = material = new THREE.MeshStandardNodeMaterial({ roughness: 0.8, metalness: 0, side: THREE.DoubleSide });
  const role = attribute('aRole', 'float'), look = attribute('aLook', 'vec4'), move = attribute('aMove', 'vec4');
  const unpack = (c) => vec3(c.div(65536).floor(), c.div(256).floor().mod(256), c.mod(256)).div(255).pow(vec3(2.2));
  const is = (k) => role.sub(k).abs().lessThan(0.5);
  const colour = select(is(0), unpack(look.x), select(is(1), unpack(look.y), select(is(2), unpack(look.z), select(is(3), unpack(look.w), vec3(0.05, 0.045, 0.042)))));
  m.colorNode = colour;
  // (under the lamps of a tent: the phase carries it, + 100)
  m.emissiveNode = colour.mul(vec3(1, 0.8, 0.62)).mul(normalLocal.y.mul(0.45).add(0.55)).mul(select(move.x.greaterThan(50), nightGlow().mul(0.42), float(0)));
  // (move: phase, how high they jump, how far they sway, the beat in rad/s)
  const h = positionGeometry.y, t = time.mul(move.w).add(move.x);
  const lean = sin(t.mul(0.5)).mul(move.z).mul(h.mul(h).mul(0.35));
  m.positionNode = positionLocal.add(vec3(lean, sin(t).max(float(0)).mul(move.y), lean.mul(sin(move.x)).mul(0.6)));
  return m;
}

const shapes = new Map();
function shapeOf(outfit, pose) {
  const key = `${outfit}|${pose}`;
  if (!shapes.has(key)) shapes.set(key, bakeFigure(outfit, CROWD_POSES[pose], { detail: 0, low: true }));
  return shapes.get(key);
}

/**
 * The meshes of a crowd: `people` [{ x, y, z, yaw, pose, outfit, jacket, pants, accent, skin, scale, jump, sway, beat }]
 * (colours 0xRRGGBB). One InstancedMesh per clothing and pose.
 */
export function crowdMeshes(people, name = 'Crowd') {
  const groups = new Map();
  for (const p of people) { const k = `${p.outfit}|${p.pose}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); }
  const out = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), s = new THREE.Vector3();
  for (const list of groups.values()) {
    const f = shapeOf(list[0].outfit, list[0].pose), g = new THREE.BufferGeometry(), n = list.length;
    g.setAttribute('position', new THREE.Float32BufferAttribute(f.position, 3));
    g.setAttribute('normal', new THREE.Int8BufferAttribute(f.normal.map((v) => Math.round(v * 127)), 3, true));
    g.setAttribute('aRole', new THREE.Float32BufferAttribute(f.role, 1));
    const look = new Float32Array(n * 4), move = new Float32Array(n * 4);
    const mesh = new THREE.InstancedMesh(g, crowdMaterial(), n);
    list.forEach((p, i) => {
      look.set([p.jacket, p.pants, p.accent, p.skin], i * 4);
      move.set([p.phase + (p.lit ? 100 : 0), p.jump, p.sway, p.beat], i * 4);
      mesh.setMatrixAt(i, m.compose(at.set(p.x, p.y, p.z), q.setFromAxisAngle(up, p.yaw), s.setScalar(p.scale)));
    });
    g.setAttribute('aLook', new THREE.InstancedBufferAttribute(look, 4));
    g.setAttribute('aMove', new THREE.InstancedBufferAttribute(move, 4));
    mesh.name = `${name} ${list[0].outfit} ${list[0].pose}`;
    mesh.castShadow = !QUALITY.mobile;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    out.push(mesh);
  }
  return out;
}

const JACKETS = [0x2d4a73, 0x8c2f2a, 0x3f5b42, 0x23262c, 0x6b6f76, 0xc9a13b, 0x4b3a63, 0x9aa3ab, 0x1f6f78, 0xb5562b, 0xe1e4e6, 0x51372a];
const SHIRTS = [0xe6e8e9, 0x5d8bb5, 0xc8443a, 0x74a05b, 0xe0b84a, 0x2f3640, 0xd98fa6, 0x8fb8c9, 0xf0ece0, 0x3f6b5a, 0x7a4f8c, 0xd9772e];
const COATS = [0x15181d, 0x1d222b, 0x2b2f36, 0x3b3128, 0x22304a, 0x4a4d52, 0x6a5a48];
const PANTS = [0x23262c, 0x2f3d57, 0x4a4a42, 0x3a3f46, 0x5a4a3a, 0x1b1d22];
const CAPS = [0xb3271f, 0x1f2b45, 0xe9ebec, 0x2f6f8f, 0xd9a02e, 0x2a2f36, 0x5b7f4a];
const SKINS = [0xd9a98a, 0xe5bd9f, 0xc68b66, 0x8a5a3c, 0xefcbb0, 0x5f3d29];
const WORK = { agent: [0x0f1114, 0x0f1114, 0x0f1114], warden: [0xf0d21e, 0xd9bd1a, 0x23262c], soldier: [0x5a6048, 0x4a503c, 0x3a4032], police: [0x18213a, 0x151b2c, 0x10141f] };
/** Somebody: `kind` 'winter' | 'coat' | 'summer' | 'fan' | an outfit's name; `rand` 0–1 */
export function somebody(rand, kind) {
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const base = { pants: pick(PANTS), skin: pick(SKINS), accent: pick(CAPS), scale: 0.93 + rand() * 0.14, phase: rand() * 6.28 };
  if (kind === 'fan') { const home = rand() < 0.7; return { ...base, outfit: rand() < 0.6 ? 'fan' : 'fanScarf', jacket: home ? pick([0x1b3b80, 0x173f94, 0xf2c200, 0x23262c]) : pick([0xa8252c, 0x1f6f55, 0xe9ebec]), accent: home ? pick([0xf2c200, 0x173f94]) : pick([0xe9ebec, 0x1f6f55]) }; }
  if (kind === 'coat') return { ...base, outfit: 'evCoat', jacket: pick(COATS), pants: pick([0x15181d, 0x22262e, 0x2b2f36]) };
  if (kind === 'summer') return { ...base, outfit: 'evSummer', jacket: pick(SHIRTS) };
  if (kind === 'winter') return { ...base, outfit: 'evWinter', jacket: pick(JACKETS) };
  // the week of the WEF: dark coats with a badge, bodyguards, wardens in yellow, soldiers, the police
  if (kind === 'delegate') return rand() < 0.8 ? { ...base, outfit: 'evCoat', jacket: pick(COATS), pants: pick([0x15181d, 0x22262e, 0x2b2f36, 0x2f3d57]), accent: pick([0x1f5fd0, 0xe9ebec, 0xc8202b, 0x3b3128]) } : { ...base, outfit: 'evWinter', jacket: pick([0x23262c, 0x1f2b45, 0x3a3f46]), accent: pick([0x23262c, 0x2a2f36]) };
  if (WORK[kind]) { const [jacket, pants, accent] = WORK[kind]; return { ...base, outfit: kind === 'agent' ? 'evCoat' : 'evWinter', jacket, pants, accent }; }
  const o = OUTFITS[kind] || {};
  return { ...base, outfit: OUTFITS[kind] ? kind : 'evWinter', jacket: o.top ?? pick(JACKETS), pants: o.legs ?? base.pants };
}
