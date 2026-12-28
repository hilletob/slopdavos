import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Hull, both } from './vehicle-kit.js';
import { ROW, drivenBy } from './driver-glass.js';
import { LORRY_KIT } from './lorry.js';
import { CAB, FIRE_LORRY, lorryLamps } from './lorry-shape.js';
import { BlueLamps, Lettering } from './fire-engine.js';
import { painted } from './missions-props.js';
import { ownPlate } from './plates.js';
import { LADDER } from './missions-data-drehleiter.js';

// js/ladder-engine.js
// The turntable ladder of js/missions-drehleiter.js: the lorry cab of js/lorry.js in red before a low body with lockers, the
// turntable over the rear axle with the ladder's five telescoping parts on it, the rescue basket at its tip, the four
// outriggers. No particular one of Davos' (no photograph of theirs was at hand); the lettering and the blue lamps are the
// fire engine's (js/fire-engine.js).
// Frame: x to the left, y up, z ahead, the origin on the ground under the middle. The ladder's own frame: along +z from the
// hinge; aim(yaw, up, len) sets it, the basket hangs level.

const { PART } = LORRY_KIT, L = FIRE_LORRY, RED = 0xb50d10, DARK = 0x17191c, ALU = 0xc4c9cd, YELLOW = 0xdfe51c;
const BODY = { z0: -3.72, z1: L.cabZ - CAB.back - 0.06, half: 1.22, foot: 0.62, deck: 1.52 }, P = LADDER.pivot;
const PARTS = 5, LONG = LADDER.min - 0.1;
const p = (x, y, z) => [x, y, z];

function build() {
  const C = new Hull(), K = new Hull(), R = L.wheelRadius, Z = L.cabZ, X = BODY.half;
  LORRY_KIT.cab(C, L); LORRY_KIT.bumper(C, L);
  LORRY_KIT.plate(C, PART.PLATE_F, 0, 0.66 + L.lift, Z + 0.036, 0.34, 0.09, 1);
  LORRY_KIT.cabFittings(K, L, { wide: 1.2, shade: C });
  LORRY_KIT.chassis(K, L, 0.98);
  // the low body: the deck, its edge in red, the lockers between and behind the wheels
  const bz = (BODY.z0 + BODY.z1) / 2, bl = BODY.z1 - BODY.z0;
  K.as(PART.PAINT).box(2 * X - 0.08, 0.34, bl, 0, BODY.deck - 0.17, bz);
  K.as(PART.METAL, 0x9aa0a5).box(2 * X - 0.12, 0.03, bl - 0.06, 0, BODY.deck + 0.012, bz);
  both((s) => {
    K.as(PART.TINT, YELLOW).box(0.012, 0.09, bl - 0.08, s * (X - 0.032), BODY.deck - 0.26, bz);
    for (const [a, b] of [[-0.88, 1.66], [-3.66, -2.24]]) {
      K.as(PART.PAINT).soft(0.44, 0.7, b - a, 0.03, s * (X - 0.24), 0.9, (a + b) / 2, 0, 0, 0, 1);
      const n = b - a > 2 ? 2 : 1, w = (b - a) / n;
      for (let i = 0; i < n; i++) { const z = a + w * (i + 0.5); K.as(PART.SLATS, 0xb2b8bc).box(0.02, 0.52, w - 0.16, s * (X - 0.012), 0.92, z).as(PART.MATTE, DARK).box(0.03, 0.03, 0.26, s * (X + 0.004), 0.71, z); }
    }
    K.as(PART.MATTE, DARK).mudguard(R, L.axles[1], R + 0.09, 0.035, s * 0.62, s * (X + 0.02), 4, 176, 12);
    for (const z of [1.3, -0.6, -3.4]) K.as(PART.TURN, 0xd87414).box(0.014, 0.04, 0.1, s * (X + 0.002), 1.1, z);
    // the steps up to the deck, a rail behind the cab
    K.as(PART.METAL, ALU).rod(p(s * (X - 0.1), BODY.deck, 1.75), p(s * (X - 0.1), 2.45, 1.75), 0.018, 6).rod(p(s * (X - 0.1), 2.45, 1.75), p(s * (X - 0.1), 2.45, 1.2), 0.018, 6).rod(p(s * (X - 0.1), 2.45, 1.2), p(s * (X - 0.1), BODY.deck, 1.2), 0.018, 6);
  });
  // on the deck: a locker behind the cab, the cradle the ladder lies in, hoses rolled up
  K.as(PART.PAINT).soft(1.5, 0.62, 0.5, 0.03, 0, BODY.deck + 0.31, 1.62, 0, 0, 0, 1);
  K.as(PART.SLATS, 0xb2b8bc).box(1.3, 0.44, 0.02, 0, BODY.deck + 0.32, 1.36);
  both((s) => K.as(PART.MATTE, DARK).bar(p(s * 0.62, BODY.deck + 0.6, 1.62), p(s * 0.55, P.y - 0.32, 1.72), 0.08));
  K.as(PART.MATTE, DARK).box(1.22, 0.07, 0.16, 0, P.y - 0.3, 1.72);
  for (const z of [0.5, 0.05]) K.as(PART.TINT, 0xb8a07a).cyl(0.24, 0.14, 'x', 0.72, BODY.deck + 0.26, z, 16).as(PART.MATTE, DARK).cyl(0.07, 0.16, 'x', 0.72, BODY.deck + 0.26, z, 10);
  // behind: the warning stripes, the tail
  const zr = BODY.z0 - 0.002;
  both((s) => LORRY_KIT.stripes(K, [p(s * 0.72 + 0.44, 0.86, zr - 0.012), p(s * 0.72 - 0.44, 0.86, zr - 0.012), p(s * 0.72 - 0.44, 1.5, zr - 0.012), p(s * 0.72 + 0.44, 1.5, zr - 0.012)], [0, 0, -1], 0.88, 0.64, s, 0.3));
  LORRY_KIT.tail(K, L.zRear + 0.02, 0.66, 0.8);
  const roof = CAB.roof + L.lift;
  K.as(PART.MATTE, DARK).soft(1.72, 0.06, 0.3, 0.025, 0, roof + 0.05, Z - 1.3, 0, 0, 0, 1);
  return { cab: C.geometry(), rest: K.geometry() };
}

// --- The turntable, the ladder, the basket: plain painted parts ---------------------------------------------------------------
const box = (w, h, l, hex, x, y, z, rx = 0, ry = 0) => painted(new THREE.BoxGeometry(w, h, l), hex).rotateX(rx).rotateY(ry).translate(x, y, z);
const rodAt = (a, b, r, hex, seg = 6) => { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), l = D.length(); return painted(new THREE.CylinderGeometry(r, r, l, seg), hex).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.divideScalar(l))).translate(...a); };
const cyl = (r, h, hex, x, y, z, seg = 20, r2 = r) => painted(new THREE.CylinderGeometry(r2, r, h, seg), hex).translate(x, y, z);
const mat = (o = {}) => new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15, ...o });
const mesh = (parts, m) => { const o = new THREE.Mesh(mergeGeometries(parts), m); for (const g of parts) g.dispose(); o.castShadow = o.receiveShadow = true; return o; };

/** One part of the ladder: two girders of tubes with their braces, the rungs between them */
function ladderPart(i) {
  const half = 0.52 - i * 0.055, high = 0.52 - i * 0.05, hex = 0xb9bec3, low = -high * 0.35, top = low + high, list = [];
  for (const s of [-1, 1]) {
    list.push(box(0.06, 0.08, LONG, hex, s * half, low, LONG / 2), box(0.04, 0.05, LONG, hex, s * half, top, LONG / 2));
    const n = 11;
    for (let k = 0; k < n; k++) { const z0 = (k / n) * LONG, z1 = ((k + 1) / n) * LONG; list.push(rodAt([s * half, k % 2 ? top : low, z0 + 0.02], [s * half, k % 2 ? low : top, z1 - 0.02], 0.016, hex, 5)); }
  }
  for (let k = 0; k < 20; k++) list.push(rodAt([-half, low + 0.04, 0.16 + k * 0.31], [half, low + 0.04, 0.16 + k * 0.31], 0.015, 0x8d949b, 5));
  return list;
}
/** The basket: its floor, a closed foot in yellow, the rails, the doors' posts, the lever box ahead */
export const BASKET = { half: 1.0, deep: LADDER.half, rail: 1.08 };
function basketParts() {
  const { half: h, deep: d, rail: r } = BASKET, list = [box(2 * h, 0.05, 2 * d, 0x6d747a, 0, -0.025, 0), box(2 * h + 0.06, 0.09, 2 * d + 0.06, DARK, 0, -0.09, 0)];
  const posts = [[-h, -d], [h, -d], [-h, d], [h, d], [-0.36, d], [0.36, d]];
  for (const [x, z] of posts) list.push(rodAt([x, 0, z], [x, r, z], 0.02, 0xd9dde1));
  for (const y of [0.55, r]) list.push(rodAt([-h, y, -d], [h, y, -d], 0.02, 0xd9dde1), rodAt([-h, y, -d], [-h, y, d], 0.02, 0xd9dde1), rodAt([h, y, -d], [h, y, d], 0.02, 0xd9dde1), rodAt([-h, y, d], [-0.36, y, d], 0.02, 0xd9dde1), rodAt([0.36, y, d], [h, y, d], 0.02, 0xd9dde1));
  for (const s of [-1, 1]) list.push(box(0.03, 0.42, 2 * d - 0.05, YELLOW, s * (h + 0.012), 0.24, 0), box(h - 0.4, 0.42, 0.03, YELLOW, s * (h + 0.36) / 2, 0.24, d + 0.012));
  list.push(box(2 * h - 0.05, 0.42, 0.03, YELLOW, 0, 0.24, -d - 0.012));
  list.push(box(0.34, 0.3, 0.16, DARK, -0.68, 0.98, d - 0.06, -0.3), box(0.03, 0.12, 0.03, 0xd22a1c, -0.76, 1.17, d - 0.1), box(0.03, 0.12, 0.03, 0xd22a1c, -0.6, 1.17, d - 0.1));
  for (const s of [-1, 1]) list.push(box(0.22, 0.12, 0.09, DARK, s * 0.86, r + 0.1, d + 0.03));
  return list;
}

/** The ladder as js/missions-work.js workVehicle wears it (js/missions-kit.js VEHICLES) */
export function buildLadderEngine() {
  const { cab, rest } = LORRY_KIT.once('ladder', build), { group, wheels, light } = LORRY_KIT.assemble(L, RED, [cab, rest], 'LadderEngine', ownPlate(24));
  drivenBy(group, ROW.feuerwehr + 1); // (js/driver-glass.js; the player's by js/missions-work.js)
  const text = new Lettering();
  both((s) => {
    const D = s * (CAB.halfW + 0.014), zs = [L.cabZ - 1.42, L.cabZ - 0.5], g = s > 0 ? [zs[1], zs[0]] : zs, X = s * (BODY.half - 0.034), b = s > 0 ? [1.75, -0.75] : [-0.75, 1.75];
    text.label(p(D, 1.18 + L.lift, g[0]), p(D, 1.18 + L.lift, g[1]), p(D, 1.44 + L.lift, g[1]), p(D, 1.44 + L.lift, g[0]), 0.02, 0.02, 0.31, 0.48);
    text.label(p(X, 1.3, b[0]), p(X, 1.3, b[1]), p(X, 1.49, b[1]), p(X, 1.49, b[0]), 0, 0.5, 1, 1);
  });
  group.add(text.mesh());
  const blue = new BlueLamps(group), roof = CAB.roof + L.lift + 0.14, Z = L.cabZ;
  [1, -1].forEach((sx, i) => {
    blue.add(i, new THREE.CapsuleGeometry(0.075, 0.42, 4, 10).rotateZ(Math.PI / 2).scale(1, 1, 1.5), sx * 0.54, roof, Z - 1.3, 2.4);
    blue.add(i, new THREE.BoxGeometry(0.14, 0.06, 0.03), sx * 0.36, 1.3 + L.lift, Z, 0.9);
    blue.add(1 - i, new THREE.CylinderGeometry(0.07, 0.08, 0.15, 12), sx * 1.08, BODY.deck + 0.1, BODY.z0 + 0.14, 1.8);
  });
  const metal = mat(), paint = mat({ roughness: 0.35 }), cage = mat({ emissive: 0x3a362c });
  // the turntable with its arms, the lifting rams, the seat of whoever works it from below
  const turn = new THREE.Group();
  turn.position.set(0, 0, P.z);
  const y0 = BODY.deck, arm = [cyl(0.92, 0.2, DARK, 0, y0 + 0.12, 0), cyl(0.84, 0.16, RED, 0, y0 + 0.3, 0)];
  for (const s of [-1, 1]) arm.push(box(0.12, P.y - y0 - 0.3, 0.62, RED, s * 0.7, (P.y + y0) / 2 + 0.16, -0.12), box(0.13, 0.5, 0.9, RED, s * 0.7, y0 + 0.62, 0.1), painted(new THREE.CylinderGeometry(0.16, 0.16, 0.16, 16), DARK).rotateZ(Math.PI / 2).translate(s * 0.72, P.y, 0), rodAt([s * 0.42, y0 + 0.45, 0.55], [s * 0.42, P.y - 0.42, 1.5], 0.06, 0xb9bec3, 10));
  arm.push(box(0.5, 0.06, 0.5, DARK, 1.2, y0 + 0.62, -0.1), box(0.5, 0.6, 0.06, DARK, 1.2, y0 + 0.92, -0.34), box(0.34, 0.5, 0.18, DARK, 1.2, y0 + 0.75, 0.42));
  turn.add(mesh(arm, paint));
  const hinge = new THREE.Group();
  hinge.position.set(0, P.y, 0);
  turn.add(hinge);
  const parts = Array.from({ length: PARTS }, (_, i) => { const m = mesh(ladderPart(i), metal); hinge.add(m); return m; });
  hinge.add(mesh([box(1.3, 0.3, 0.7, DARK, 0, -0.1, -0.35)], paint)); // (the counterweight and the winch)
  group.add(turn);
  const basket = new THREE.Group();
  basket.add(mesh(basketParts(), cage)); // (its own lamps shine on it)
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff3d2 });
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.09, 0.02), lampMat); m.position.set(s * 0.86, BASKET.rail + 0.1, BASKET.deep + 0.085); basket.add(m); }
  group.add(basket);
  // the outriggers: a beam to either side ahead of and behind the rear axle, its foot
  const legs = [1, -1].flatMap((s) => [0.95, -3.2].map((z) => {
    const g = new THREE.Group(), foot = mesh([cyl(0.055, 0.8, 0xc9ced3, 0, 0.02, 0, 10), cyl(0.2, 0.05, 0xdfe51c, 0, -0.4, 0, 16)], metal);
    g.add(mesh([box(1.1, 0.2, 0.2, 0xe8b81a, -s * 0.5, 0, 0), cyl(0.1, 0.42, 0xe8b81a, 0, 0.02, 0, 12)], paint), foot);
    group.add(g);
    return { g, foot, s, z };
  }));
  const api = {
    group, wheels, basket, turn, lightSpec: { headlight: L.headlight, zFront: L.zFront }, blue: false,
    // (15 tonnes, high over its axles: long to stop, it leans on the bends)
    drive: { speed: 24, reverseSpeed: 5, acceleration: 2.9, powerSpeed: 9.5, rolling: 0.22, drag: 0.0011, coast: 1.0, brake: 6, wheelbase: 4.06, grip: 7.4, cornering: 5.6 },
    dims: { halfW: 1.24, halfL: 3.8, top: 3.5, mass: 15000 }, chase: [13.5, 4.6], label: 'Turntable ladder',
    yaw: 0, up: LADDER.rest, len: LADDER.min, jack: 0,
    /** The ladder's pose, the basket level at its tip */
    aim(yaw, up, len) {
      turn.rotation.y = yaw; hinge.rotation.x = -up;
      parts.forEach((m, i) => { m.position.z = ((len - LADDER.min) * i) / (PARTS - 1); });
      const out = len * Math.cos(up) + LADDER.seat;
      basket.position.set(Math.sin(yaw) * out, P.y + len * Math.sin(up) - LADDER.sill, P.z + Math.cos(yaw) * out);
      basket.rotation.y = yaw;
    },
    /** 0 the outriggers in, 1 out and down */
    jacks(k) { const out = Math.min(1, k * 1.7), down = Math.max(0, k * 2.4 - 1.4); for (const q of legs) { q.g.position.set(q.s * (0.72 + 1.45 * out), 0.86, q.z); q.g.visible = k > 0.01; q.foot.position.y = -0.38 * down; } },
    pose(_, car, dt = 0) {
      const s = car?.carState?.value, l = car?.lampState?.value;
      if (s) light(s.x, s.y, s.z, lorryLamps((l?.x ?? 1) > 0.5, { high: l?.y > 0.5, reverse: s.w > 0.5, work: !!this.work }));
      blue.flash(dt, this.blue);
    }
  };
  api.aim(0, LADDER.rest, LADDER.min); api.jacks(0);
  return api;
}
