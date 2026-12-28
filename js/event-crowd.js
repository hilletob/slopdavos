import * as THREE from 'three/webgpu';
import { attribute, float, normalLocal, positionGeometry, positionLocal, select, sin, time, vec3 } from 'three/tsl';
import { ACCENT, BONES, JACKET, OUTFITS, POSES, bakeFigure, between, boxOf, neckRing, beanie, pack, part, rod } from './mission-people.js';
import { bodies, swapGeometry, whenPeople } from './character/baked.js';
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
// ... a shorter jacket over the suit with the badge on its blue lanyard; the same with a rucksack
const badge = () => [part(rod([0.075, 1.47, 0.085], [0.012, 1.2, 0.158], 0.006, 5), 0x1f5fd0, BONES.CHEST), part(rod([-0.075, 1.47, 0.085], [-0.012, 1.2, 0.158], 0.006, 5), 0x1f5fd0, BONES.CHEST), part(boxOf(0.075, 0.105, 0.006, 0, 1.145, 0.162, -0.04), 0xf4f5f6, BONES.CHEST), part(boxOf(0.075, 0.026, 0.007, 0, 1.186, 0.163, -0.04), 0x1f5fd0, BONES.CHEST)];
OUTFITS.evBadge ??= { top: 0x22304a, hem: 0.86, puff: 0.012, legs: 0x1b1e25, shoes: 0x121317, gear: () => badge() };
OUTFITS.evBadgePack ??= { top: 0x2b2f36, hem: 0.84, puff: 0.018, legs: 0x23262c, shoes: 0x121317, gear: (h) => [neckRing(h, ACCENT), ...badge(), ...pack(0x22252b, 0x3a3f46).map((q) => ({ ...q, kind: 1 }))] };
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
// (men and women among them without a draw more: some poses of a kind of clothing are hers; the police and the like: men, js/event-people.js MEN)
const HERS = new Set(['evWinter|drink', 'evWinter|cheer', 'evCoat|stand', 'evCoat|phone', 'evBadge|drink', 'evBadge|clap', 'evBadgePack|stand', 'evSummer|stand', 'evSummer|bench', 'evSummer|clap', 'fan|wave', 'fan|clap', 'fanScarf|stand', 'fanScarf|cheer']);
function shapeOf(outfit, pose) {
  const key = `${outfit}|${pose}${bodies() ? '' : '|before'}`;
  if (!shapes.has(key)) shapes.set(key, bakeFigure(outfit, CROWD_POSES[pose], { detail: 0, low: true, woman: HERS.has(`${outfit}|${pose}`) }));
  return shapes.get(key);
}
function geometryOf(outfit, pose) {
  const f = shapeOf(outfit, pose), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(f.position, 3));
  g.setAttribute('normal', new THREE.Int8BufferAttribute(f.normal.map((v) => Math.round(v * 127)), 3, true));
  g.setAttribute('aRole', new THREE.Float32BufferAttribute(f.role, 1));
  return g;
}

const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), s = new THREE.Vector3();
// Frozen, from further off, these share the shape of others: fewer draws
const ON_FEET = new Set(['stand', 'drink', 'phone', 'clap', 'wave']);
const STILL = { evBadgePack: 'evBadge' };
/** Somebody's place in their draw */
export const inMatrix = (p, mesh) => mesh.setMatrixAt(p.slot, m.compose(at.set(p.x, p.y, p.z), q.setFromAxisAngle(up, p.yaw), s.setScalar(p.scale)));

/**
 * The meshes of a crowd: `people` [{ x, y, z, yaw, pose, outfit, jacket, pants, accent, skin, scale, jump, sway, beat }]
 * (colours 0xRRGGBB). One InstancedMesh per clothing and pose.
 */
export function crowdMeshes(people, name = 'Crowd') {
  const groups = new Map();
  for (const p of people) { const k = `${STILL[p.outfit] || p.outfit}|${p.pose}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); }
  // (one or two in a pose of their own are not worth a draw: they stand like the most of those in the same clothes)
  for (const [k, list] of groups) {
    const [outfit, pose] = k.split('|');
    if (list.length > 2 || list[0].keep || !ON_FEET.has(pose)) continue;
    let most = null;
    for (const [j, other] of groups) { const [o, q] = j.split('|'); if (j !== k && o === outfit && ON_FEET.has(q) && other.length > (most?.length ?? 0)) most = other; }
    if (most) { most.push(...list); groups.delete(k); }
  }
  const out = [];
  for (const [k, list] of groups) {
    const [outfit, pose] = k.split('|'), g = geometryOf(outfit, pose), n = list.length;
    const look = new Float32Array(n * 4), move = new Float32Array(n * 4);
    const mesh = new THREE.InstancedMesh(g, crowdMaterial(), n);
    list.forEach((p, i) => {
      p.mesh = mesh; p.slot = i; // (js/event-people.js takes them out when they come to life)
      look.set([p.jacket, p.pants, p.accent, p.skin], i * 4);
      move.set([p.phase + (p.lit ? 100 : 0), p.jump, p.sway, p.beat], i * 4);
      inMatrix(p, mesh);
    });
    g.setAttribute('aLook', new THREE.InstancedBufferAttribute(look, 4));
    g.setAttribute('aMove', new THREE.InstancedBufferAttribute(move, 4));
    mesh.name = `${name} ${outfit} ${pose}`;
    mesh.castShadow = !QUALITY.mobile;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    whenPeople(() => { if (mesh.parent) swapGeometry(mesh, geometryOf(outfit, pose)); });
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
  if (kind === 'delegate') {
    const k = rand(), outfit = k < 0.36 ? 'evCoat' : k < 0.66 ? 'evBadge' : k < 0.84 ? 'evBadgePack' : 'evWinter';
    return { ...base, outfit, jacket: outfit === 'evCoat' ? pick([...COATS, 0xb08a5a, 0x8c8f94, 0x5b2230]) : pick([0x15181d, 0x22304a, 0x3a3f46, 0x4a4d52, 0x5a4636, 0x2f4a3f, 0x6b2a2f, 0x39506e]), pants: pick([0x15181d, 0x22262e, 0x2b2f36, 0x2f3d57, 0x4a4a42]), accent: pick([0x1f5fd0, 0xe9ebec, 0xc8202b, 0x3b3128, 0xc9a13b, 0x5b6f86]) };
  }
  const worn = { police: 'kapoWinter', warden: 'wefWarden', soldier: 'wefSoldier' }[kind]; // (js/police-kit.js, js/event-wef-gates.js)
  if (OUTFITS[worn]) kind = worn;
  if (WORK[kind]) { const [jacket, pants, accent] = WORK[kind]; return { ...base, outfit: kind === 'agent' ? 'evCoat' : 'evWinter', jacket, pants, accent }; }
  const o = OUTFITS[kind] || {};
  return { ...base, outfit: OUTFITS[kind] ? kind : 'evWinter', jacket: o.top ?? pick(JACKETS), pants: o.legs ?? base.pants };
}
