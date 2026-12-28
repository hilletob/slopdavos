import * as THREE from 'three/webgpu';
import { Hull, both } from './vehicle-kit.js';
import { ROW, drivenBy } from './driver-glass.js';
import { LORRY_KIT } from './lorry.js';
import { CAB, FIRE_LORRY, lorryLamps } from './lorry-shape.js';
import { ownPlate } from './plates.js';

// js/fire-engine.js
// The fire engine of js/missions-feuerwehr.js: a Tanklöschfahrzeug as Swiss brigades run them, no particular one of Davos'
// (no photograph of theirs was at hand). The lorry cab of js/lorry.js in red, a crew's cabin behind it, the body with
// three roller shutters to a side and one behind over the pump, lockers between the wheels, a ladder and a monitor on the
// roof, the reflecting band along it, warning stripes behind. The lettering out of one small canvas; the blue lamps in a
// bar over the cab, in the grille and at the corners behind, each half with its glare.
// Frame: x to the left, y up, z ahead, the origin on the ground under the middle.

const { PART } = LORRY_KIT, L = FIRE_LORRY, RED = 0xb50d10, DARK = 0x17191c, ALU = 0xc4c9cd, YELLOW = 0xdfe51c;
const CREW = { z0: 1.02, z1: L.cabZ - CAB.back + 0.03, half: 1.09, top: CAB.roof + L.lift + 0.02 };
const BODY = { z0: -3.7, z1: 0.95, half: 1.22, foot: 1.12, top: 3.06 };
const SHUTTERS = [[-0.5, 0.82], [-1.98, -0.64], [-3.56, -2.12]];
const p = (x, y, z) => [x, y, z];

function build() {
  const C = new Hull(), K = new Hull(), R = L.wheelRadius, Z = L.cabZ;
  LORRY_KIT.cab(C, L); LORRY_KIT.bumper(C, L);
  LORRY_KIT.plate(C, PART.PLATE_F, 0, 0.66 + L.lift, Z + 0.036, 0.34, 0.09, 1);
  LORRY_KIT.cabFittings(K, L, { wide: 1.2, shade: C });
  LORRY_KIT.chassis(K, L, 0.98);
  // the crew's cabin: its walls, its windows and doors, the steps under them
  const cz = (CREW.z0 + CREW.z1) / 2, cl = CREW.z1 - CREW.z0;
  K.as(PART.PAINT).soft(2 * CREW.half, CREW.top - 1.08, cl, 0.05, 0, (CREW.top + 1.08) / 2, cz);
  both((s) => {
    const X = s * (CREW.half + 0.004);
    K.as(PART.MATTE, DARK).box(0.012, 0.78, 0.86, X, 2.37, cz + 0.02);
    K.as(PART.GLASS, 0x141c22).box(0.016, 0.68, 0.76, X, 2.37, cz + 0.02);
    for (const z of [CREW.z0 + 0.06, CREW.z1 - 0.06]) K.as(PART.MATTE, DARK).box(0.01, 1.72, 0.012, X, 2.0, z);
    K.as(PART.MATTE, DARK).box(0.02, 0.05, 0.16, X, 1.78, CREW.z0 + 0.2);
    K.as(PART.METAL, ALU).rod(p(s * (CREW.half + 0.05), 1.35, CREW.z0 + 0.02), p(s * (CREW.half + 0.05), 2.25, CREW.z0 + 0.02), 0.016, 6);
    K.as(PART.MATTE, DARK).box(0.3, 0.05, 0.8, s * 0.98, 0.72, cz).box(0.3, 0.05, 0.8, s * 0.98, 1.0, cz);
  });
  // the body: its frame in red, the shutters in it, the lockers under it
  const bz = (BODY.z0 + BODY.z1) / 2, bl = BODY.z1 - BODY.z0, X = BODY.half;
  K.as(PART.PAINT).box(2 * X - 0.06, BODY.top - BODY.foot, bl, 0, (BODY.top + BODY.foot) / 2, bz);
  both((s) => {
    K.as(PART.PAINT).box(0.05, 0.36, bl, s * (X - 0.01), BODY.top - 0.18, bz).box(0.05, 0.13, bl, s * (X - 0.01), BODY.foot + 0.065, bz);
    const posts = [BODY.z0 + 0.06, ...SHUTTERS.slice(0, -1).map(([a], i) => (a + SHUTTERS[i + 1][1]) / 2), BODY.z1 - 0.06];
    for (const z of posts) K.as(PART.PAINT).box(0.05, BODY.top - BODY.foot, 0.13, s * (X - 0.01), (BODY.top + BODY.foot) / 2, z);
    for (const [a, b] of SHUTTERS) {
      K.as(PART.SLATS, 0xb2b8bc).box(0.03, 1.46, b - a, s * (X - 0.022), 1.975, (a + b) / 2);
      K.as(PART.METAL, 0x8d949b).box(0.04, 0.06, b - a - 0.03, s * (X - 0.008), 1.29, (a + b) / 2);
      K.as(PART.MATTE, DARK).box(0.03, 0.035, 0.34, s * (X + 0.012), 1.33, (a + b) / 2);
    }
    // the reflecting band, white over yellow
    K.as(PART.TINT, YELLOW).box(0.012, 0.075, bl - 0.06, s * (X + 0.016), 1.165, bz).box(0.012, 0.075, cl - 0.1, s * (CREW.half + 0.01), 1.33, cz);
    // lockers before and behind the rear wheels, the wheel's arch
    for (const [a, b] of [[-0.86, 0.9], [-3.66, -2.24]]) {
      K.as(PART.PAINT).soft(0.42, 0.58, b - a, 0.03, s * (X - 0.23), 0.83, (a + b) / 2, 0, 0, 0, 1);
      K.as(PART.SLATS, 0xa9afb3).box(0.02, 0.42, b - a - 0.16, s * (X - 0.012), 0.84, (a + b) / 2);
      K.as(PART.MATTE, DARK).box(0.03, 0.03, 0.26, s * (X + 0.006), 0.7, (a + b) / 2);
    }
    K.as(PART.MATTE, DARK).mudguard(R, L.axles[1], R + 0.09, 0.035, s * 0.62, s * (X + 0.02), 4, 176, 12);
    K.as(PART.MATTE, 0x141517).box(0.56, 0.4, 0.015, s * 0.92, 0.5, L.axles[1] - R - 0.13);
    for (const z of [0.6, -1.3, -3.4]) K.as(PART.TURN, 0xd87414).box(0.014, 0.04, 0.1, s * (X + 0.018), 1.06, z);
    // the scene lamps under the roof's edge
    for (const z of [0.2, -2.8]) K.as(PART.MATTE, DARK).box(0.05, 0.12, 0.34, s * (X + 0.02), BODY.top - 0.1, z).as(PART.WORK, 0xe6eaec).box(0.012, 0.08, 0.29, s * (X + 0.05), BODY.top - 0.1, z);
  });
  // the roof: its rail, the ladder on its brackets, the monitor, the box of the suction hoses
  K.as(PART.METAL, 0x9aa0a5).box(2 * X - 0.1, 0.02, bl - 0.1, 0, BODY.top + 0.01, bz);
  both((s) => { K.as(PART.METAL, ALU).box(0.05, 0.11, bl - 0.08, s * (X - 0.05), BODY.top + 0.055, bz); });
  const y = BODY.top + 0.24;
  for (const x of [-0.78, -0.34]) K.as(PART.METAL, ALU).box(0.045, 0.07, 4.1, x, y, bz - 0.1).box(0.04, 0.06, 3.5, x + (x < -0.5 ? 0.06 : -0.06), y + 0.09, bz + 0.1);
  for (let i = 0; i < 13; i++) K.as(PART.METAL, 0xaab0b4).cyl(0.016, 0.44, 'x', -0.56, y, bz - 2.0 + i * 0.32, 6);
  for (const z of [-2.9, 0.3]) K.as(PART.MATTE, DARK).box(0.62, 0.2, 0.06, -0.56, BODY.top + 0.12, z);
  K.as(PART.SLATS, 0xb2b8bc).soft(0.62, 0.3, 2.6, 0.03, 0.62, BODY.top + 0.17, -2.0, 0, 0, 0, 1);
  K.as(PART.MATTE, DARK).cyl(0.11, 0.16, 'y', 0.6, BODY.top + 0.1, 0.25, 12);
  K.as(PART.PAINT).cyl(0.075, 0.2, 'y', 0.6, BODY.top + 0.26, 0.25, 12).tube([p(0.6, BODY.top + 0.34, 0.2), p(0.6, BODY.top + 0.44, 0.35), p(0.6, BODY.top + 0.5, 0.85)], 0.055, { round: 8 });
  K.as(PART.MATTE, DARK).cyl(0.07, 0.16, 'z', 0.6, BODY.top + 0.51, 0.92, 10, 0.05);
  // behind: the shutter over the pump, warning stripes, the hose reel's couplings, the step, the steps up
  const zr = BODY.z0 - 0.002;
  K.as(PART.SLATS, 0xb2b8bc).box(1.36, 1.5, 0.03, 0, 1.97, zr - 0.012).as(PART.MATTE, DARK).box(0.36, 0.035, 0.03, 0, 1.3, zr - 0.035);
  both((s) => LORRY_KIT.stripes(K, [p(s * 0.96 + 0.21, 1.2, zr - 0.012), p(s * 0.96 - 0.21, 1.2, zr - 0.012), p(s * 0.96 - 0.21, 2.95, zr - 0.012), p(s * 0.96 + 0.21, 2.95, zr - 0.012)], [0, 0, -1], 0.42, 1.75, s, 0.3));
  both((s) => { K.as(PART.METAL, ALU).cyl(0.06, 0.09, 'z', s * 0.42, 1.08, zr - 0.05, 12).as(PART.TINT, 0x1f55c0).cyl(0.05, 0.03, 'z', s * 0.42, 1.08, zr - 0.1, 12); });
  K.as(PART.METAL, 0x9aa0a5).box(2.3, 0.05, 0.3, 0, 0.98, zr - 0.13);
  for (let i = 0; i < 5; i++) K.as(PART.METAL, ALU).cyl(0.013, 0.3, 'x', 0.98, 1.45 + i * 0.32, zr - 0.09, 6);
  LORRY_KIT.tail(K, L.zRear + 0.02, 0.76, 0.9);
  // the bar over the cab (its blue lenses are meshes of their own)
  const roof = CAB.roof + L.lift;
  K.as(PART.MATTE, DARK).soft(1.72, 0.06, 0.3, 0.025, 0, roof + 0.06, Z - 0.74, 0, 0, 0, 1);
  K.as(PART.TINT, 0xe9ecee).soft(0.42, 0.14, 0.26, 0.04, 0, roof + 0.15, Z - 0.74, 0, 0, 0, 1);
  return { cab: C.geometry(), rest: K.geometry() };
}

/** The lettering: white on nothing, two lines of an atlas */
function letters() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#f6f7f7'; x.textBaseline = 'middle'; x.textAlign = 'center';
  x.font = '800 104px "Helvetica Neue", Arial, sans-serif';
  x.fillText('FEUERWEHR DAVOS', 512, 66, 1000);
  x.font = '800 118px "Helvetica Neue", Arial, sans-serif'; x.fillText('118', 170, 192); x.fillText('FEUERWEHR', 660, 192, 660);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function glareTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [k, a] of [[0, 1], [0.18, 0.55], [0.5, 0.12], [1, 0]]) g.addColorStop(k, `rgba(255,255,255,${a})`);
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The lettering's quads: label(a, b, c, d (left foot, right foot, right top, left top), u0, v0, u1, v1), then mesh() */
export class Lettering {
  constructor() { this.quads = []; this.uv = []; }
  label(a, b, c, d, u0, v0, u1, v1) { this.quads.push(...a, ...b, ...c, ...a, ...c, ...d); this.uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); }
  mesh() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.quads, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.computeVertexNormals();
    return new THREE.Mesh(g, new THREE.MeshStandardNodeMaterial({ map: letters(), transparent: true, roughness: 0.4, side: THREE.DoubleSide, emissive: 0x222222 }));
  }
}
/** Blue lamps in two halves that flash in turn, each with its glare: add(half (0, 1), geometry, x, y, z, the glare's size),
 *  flash(dt, on) every frame */
export class BlueLamps {
  constructor(group) {
    this.group = group; this.t = 0; this.glares = [];
    const map = glareTexture();
    this.lens = [0, 1].map(() => new THREE.MeshBasicMaterial({ color: 0x0a2a6a }));
    this.glareMats = [0, 1].map(() => new THREE.SpriteNodeMaterial({ map, color: 0x3d7dff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  }
  add(i, geo, x, y, z, size) {
    const m = new THREE.Mesh(geo, this.lens[i]); m.position.set(x, y, z); this.group.add(m);
    const sp = new THREE.Sprite(this.glareMats[i]); sp.position.set(x, y, z); sp.scale.set(size, size, 1); sp.renderOrder = 999; sp.visible = false; this.group.add(sp); this.glares.push(sp);
  }
  flash(dt, on) {
    this.t += dt;
    const q = (this.t * 1.5) % 1;
    [0, 1].forEach((i) => {
      const a = (q - i * 0.5 + 1) % 1, lit = on && (a < 0.12 || (a > 0.2 && a < 0.32));
      this.lens[i].color.setHex(lit ? 0x6fa8ff : 0x0a2a6a); if (lit) this.lens[i].color.multiplyScalar(3);
      this.glareMats[i].opacity = lit ? 0.85 : 0;
    });
    if (this.glares[0].visible !== !!on) for (const g of this.glares) g.visible = !!on;
  }
}

/** The engine as js/missions-work.js workVehicle wears it (js/missions-kit.js VEHICLES) */
export function buildFireEngine() {
  const { cab, rest } = LORRY_KIT.once('fire', build), { group, wheels, light } = LORRY_KIT.assemble(L, RED, [cab, rest], 'FireEngine', ownPlate(23));
  drivenBy(group, ROW.feuerwehr + 1); // (js/driver-glass.js; the player's by js/missions-work.js)
  // the lettering along both sides and over the shutter behind; '118' on the cab's doors
  const text = new Lettering(), label = (...o) => text.label(...o);
  both((s) => {
    const X = s * (BODY.half + 0.018), zs = [-3.1, 0.4], f = s > 0 ? [zs[1], zs[0]] : zs; // (read from outside: left to right)
    label(p(X, 2.74, f[0]), p(X, 2.74, f[1]), p(X, 3.03, f[1]), p(X, 3.03, f[0]), 0, 0.5, 1, 1);
    const D = s * (CREW.half + 0.012), g = s > 0 ? [CREW.z1 - 0.12, CREW.z0 + 0.12] : [CREW.z0 + 0.12, CREW.z1 - 0.12];
    label(p(D, 1.42, g[0]), p(D, 1.42, g[1]), p(D, 1.72, g[1]), p(D, 1.72, g[0]), 0.02, 0.02, 0.31, 0.48);
  });
  label(p(0.68, 2.76, BODY.z0 - 0.02), p(-0.68, 2.76, BODY.z0 - 0.02), p(-0.68, 3.0, BODY.z0 - 0.02), p(0.68, 3.0, BODY.z0 - 0.02), 0.32, 0.02, 0.98, 0.48);
  group.add(text.mesh());
  // the blue lamps, two halves in turn
  const Z = L.cabZ, roof = CAB.roof + L.lift + 0.15, blue = new BlueLamps(group), lamp = (...o) => blue.add(...o);
  [1, -1].forEach((sx, i) => {
    lamp(i, new THREE.CapsuleGeometry(0.075, 0.42, 4, 10).rotateZ(Math.PI / 2).scale(1, 1, 1.5), sx * 0.54, roof, Z - 0.74, 2.4);
    lamp(i, new THREE.BoxGeometry(0.14, 0.06, 0.03), sx * 0.36, 1.3 + L.lift, Z + 0.0, 0.9);
    lamp(1 - i, new THREE.CylinderGeometry(0.07, 0.08, 0.15, 12), sx * 1.05, BODY.top + 0.14, BODY.z0 + 0.14, 1.8);
  });
  return {
    group, wheels, lightSpec: { headlight: L.headlight, zFront: L.zFront },
    blue: false,
    // (14 tonnes with the tank full: strong, long to stop, it leans on the bends)
    drive: { speed: 25, reverseSpeed: 5, acceleration: 3.1, powerSpeed: 10, rolling: 0.22, drag: 0.0011, coast: 1.0, brake: 6.2, wheelbase: 4.06, grip: 7.6, cornering: 5.8 },
    dims: { halfW: 1.24, halfL: 3.8, top: 3.35, mass: 14000 }, chase: [12.5, 4.3], label: 'Fire engine',
    pump: { x: 0.42, y: 1.08, z: BODY.z0 - 0.12 },
    pose(_, car, dt = 0) {
      const s = car?.carState?.value, l = car?.lampState?.value;
      if (s) light(s.x, s.y, s.z, lorryLamps((l?.x ?? 1) > 0.5, { high: l?.y > 0.5, reverse: s.w > 0.5, work: !!this.work }));
      blue.flash(dt, this.blue);
    }
  };
}
