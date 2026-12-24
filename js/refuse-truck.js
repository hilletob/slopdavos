import * as THREE from 'three/webgpu';
import { Hull, both } from './vehicle-kit.js';
import { LORRY_KIT } from './lorry.js';
import { CAB, REFUSE_LORRY, lorryLamps } from './lorry-shape.js';
import { ownPlate } from './plates.js';

// js/refuse-truck.js
// The refuse truck of js/missions-refuse.js: a two-axle rear loader as Swiss towns run them in their narrow streets (no maker's
// in particular). The lorry cab of js/lorry.js in white, behind it the green body with its ribs; at its back the tailgate, hung on a
// hinge at the roof so that it swings up to unload, with the hopper, the press plate that sweeps it out, the comb of the lift that
// tips the containers, and the two steps with their handles for the loaders.
// Frame: x to the left, y up, z ahead, the origin on the ground under the middle. js/missions-data-refuse.js REFUSE has where the
// loaders stand, the hopper's mouth and the lift.

const { PART } = LORRY_KIT, L = REFUSE_LORRY, WHITE = 0xf0f1ee, GREEN = 0x2f7d34, RIB = 0x276b2c, DARK = 0x17191c, ALU = 0xc4c9cd, STEEL = 0x8d949b;
const BODY = { z0: -2.42, z1: 2.12, half: 1.22, foot: 1.14, top: 3.32 };
/** The hinge of the tailgate, the sill the lift turns about, the press plate's axle */
export const TRUCK_JOINTS = { hinge: [0, 3.2, -2.4], sill: [0, 1.24, -4.32], press: [0, 2.0, -3.55] };
/** Where the loaders hold on (in the truck's frame, the left one's; the right one's mirrored) */
export const HOLD = { outer: [1.33, 1.98, -4.16], inner: [0.62, 2.28, -4.27], foot: 0.53 };
const p = (x, y, z) => [x, y, z];

function build() {
  const C = new Hull(), K = new Hull(), R = L.wheelRadius, Z = L.cabZ;
  LORRY_KIT.cab(C, L); LORRY_KIT.bumper(C, L);
  LORRY_KIT.plate(C, PART.PLATE_F, 0, 0.66 + L.lift, Z + 0.036, 0.34, 0.09, 1);
  LORRY_KIT.cabFittings(K, L, { wide: 1.2, shade: C });
  LORRY_KIT.chassis(K, L, 0.98);
  // the frame goes on under the tailgate
  both((s) => K.as(PART.MATTE, 0x26292d).box(0.08, 0.2, 1.5, s * 0.42, 0.98, -3.1));
  // the body: rounded along the roof, ribs down its sides, a rail at the foot and under the roof
  const bz = (BODY.z0 + BODY.z1) / 2, bl = BODY.z1 - BODY.z0, X = BODY.half;
  K.as(PART.TINT, GREEN).soft(2 * X, BODY.top - BODY.foot, bl, 0.3, 0, (BODY.top + BODY.foot) / 2, bz, 0, 0, 0, 5);
  K.as(PART.TINT, GREEN).box(2 * X, 0.4, bl, 0, BODY.foot + 0.2, bz);
  for (let z = BODY.z1 - 0.16; z > BODY.z0; z -= 0.545) { both((s) => K.as(PART.TINT, RIB).soft(0.06, 1.62, 0.09, 0.02, s * (X + 0.012), 2.15, z)); K.as(PART.TINT, RIB).box(1.84, 0.045, 0.08, 0, BODY.top + 0.012, z); }
  both((s) => {
    K.as(PART.TINT, RIB).box(0.05, 0.13, bl, s * (X + 0.012), BODY.foot + 0.06, bz).box(0.05, 0.08, bl, s * (X + 0.012), 2.98, bz);
    K.as(PART.TINT, 0xdfe51c).box(0.012, 0.065, bl - 0.1, s * (X + 0.044), BODY.foot + 0.06, bz); // (the reflecting stripe)
    for (const z of [1.9, 0.2, -2.2]) K.as(PART.TURN, 0xd87414).box(0.014, 0.04, 0.1, s * (X + 0.05), BODY.foot + 0.16, z);
    // under it: the guard between the wheels, the tank, the boxes, the mudguards
    K.as(PART.METAL, ALU).box(0.03, 0.11, 2.05, s * 1.17, 0.56, 0.32).box(0.03, 0.11, 2.05, s * 1.17, 0.86, 0.32);
    for (const z of [1.2, -0.55]) K.as(PART.MATTE, DARK).box(0.06, 0.56, 0.06, s * 1.14, 0.78, z);
    K.as(PART.MATTE, DARK).mudguard(R, L.axles[1], R + 0.09, 0.035, s * 0.6, s * (X + 0.02), 4, 176, 12);
    K.as(PART.MATTE, 0x141517).box(0.56, 0.4, 0.015, s * 0.92, 0.5, L.axles[1] - R - 0.13);
    K.as(PART.METAL, STEEL).rod(p(s * 1.29, 1.5, -1.85), p(s * 1.29, 2.32, -2.62), 0.05, 8).as(PART.MATTE, DARK).rod(p(s * 1.29, 1.5, -1.85), p(s * 1.29, 1.98, -2.3), 0.075, 9).box(0.1, 0.2, 0.2, s * 1.27, 1.48, -1.84); // the rams of the tailgate
  });
  K.as(PART.METAL, 0xb6bcc1).cyl(0.25, 1.0, 'z', 0.86, 0.72, 0.5, 18).as(PART.MATTE, DARK).soft(0.42, 0.44, 0.7, 0.03, -0.88, 0.74, 0.75, 0, 0, 0, 1);
  // behind the cab: the frame of the body with its ladder, the exhaust
  K.as(PART.TINT, RIB).box(2.3, 0.1, 0.08, 0, 3.12, BODY.z1 + 0.03).box(2.3, 0.1, 0.08, 0, 1.3, BODY.z1 + 0.03);
  K.as(PART.METAL, STEEL).rod(p(-1.0, 1.1, BODY.z1 + 0.13), p(-1.0, 3.35, BODY.z1 + 0.13), 0.055, 10);
  // the beacons on the cab, the work lamps
  const roof = CAB.roof + L.lift;
  both((s) => { K.as(PART.MATTE, DARK).cyl(0.085, 0.05, 'y', s * 0.82, roof + 0.045, Z - 0.8, 14).as(PART.BEACON, 0xff9a1a).cyl(0.072, 0.15, 'y', s * 0.82, roof + 0.14, Z - 0.8, 14, 0.08); });
  return { cab: C.geometry(), rest: K.geometry() };
}
/** The tailgate about its hinge */
function buildGate() {
  const K = new Hull(), [, HY, HZ] = TRUCK_JOINTS.hinge, y = (v) => v - HY, z = (v) => v - HZ, X = 1.22;
  // its side cheeks and its back: one outline (z, y), the mouth cut out of the middle part
  const side = (mouth) => [[-2.42, 3.32], [-3.3, 3.32], [-3.62, 3.2], [-3.84, 3.0], [-4.26, 2.36], [-4.33, 2.2], ...(mouth ? [[-4.3, 2.06], [-3.42, 2.06], [-3.3, 1.32], [-4.3, 1.26]] : [[-4.42, 1.34], [-4.4, 1.2]]), [-4.34, 1.06], [-4.1, 0.92], [-3.0, 0.92], [-2.72, 1.14], [-2.42, 1.14]];
  const slab = (mouth, x0, x1, bevel) => { const S = new THREE.Shape(side(mouth).map(([a, b]) => new THREE.Vector2(z(a), y(b)))), g = new THREE.ExtrudeGeometry(S, { depth: x1 - x0 - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }); return g.rotateY(-Math.PI / 2).translate(x1 - bevel, 0, 0); };
  K.as(PART.TINT, GREEN).add(slab(true, -1.08, 1.08, 0)).add(slab(false, 1.06, X, 0.03)).add(slab(false, -X, -1.06, 0.03));
  // ribs over the back, the seam to the body
  for (const x of [-0.72, 0, 0.72]) for (const [a, b] of [[[-3.3, 3.33], [-3.64, 3.21]], [[-3.62, 3.22], [-3.86, 3.01]], [[-3.85, 3.02], [-4.24, 2.42]]]) K.as(PART.TINT, RIB).bar(p(x, y(a[1]), z(a[0])), p(x, y(b[1]), z(b[0])), 0.09, 0.05);
  K.as(PART.TINT, RIB).box(2.5, 0.1, 0.09, 0, y(3.3), z(-2.47));
  both((s) => { K.as(PART.TINT, RIB).box(0.05, 1.9, 0.1, s * (X + 0.01), y(2.2), z(-2.52)).bar(p(s * (X + 0.015), y(1.2), z(-2.7)), p(s * (X + 0.015), y(2.5), z(-4.0)), 0.05, 0.09); K.as(PART.MATTE, DARK).box(0.1, 0.18, 0.2, s * 1.27, y(2.36), z(-2.66)); });
  // the hopper's dark inside, its steel lip
  K.as(PART.MATTE, 0x0d0f10).box(2.12, 0.02, 0.9, 0, y(2.05), z(-3.86)).box(2.12, 0.76, 0.02, 0, y(1.68), z(-3.35), 0.16).box(2.12, 0.03, 1.0, 0, y(1.29), z(-3.82));
  K.as(PART.METAL, 0xa7aeb3).box(2.16, 0.09, 0.12, 0, y(1.27), z(-4.34)).as(PART.MATTE, 0x3b4044).box(2.12, 0.012, 0.9, 0, y(1.312), z(-3.86), -0.05);
  // the warning stripes: over the mouth, down the cheeks
  const zr = -4.44, W = 1.08;
  LORRY_KIT.stripes(K, [p(W, y(2.1), z(-4.35)), p(-W, y(2.1), z(-4.35)), p(-W, y(2.24), z(-4.36)), p(W, y(2.24), z(-4.36))], [0, 0, -1], 2.16, 0.14, 1);
  both((s) => {
    // the handles, the step with its guard, the lamps in the cheek
    const o = HOLD.outer; K.as(PART.METAL, 0xe3b91a).rod(p(s * o[0], y(1.2), z(o[2])), p(s * o[0], y(2.26), z(o[2])), 0.018, 8).rod(p(s * 1.22, y(1.24), z(o[2])), p(s * o[0], y(1.24), z(o[2])), 0.016).rod(p(s * 1.22, y(2.2), z(o[2])), p(s * o[0], y(2.2), z(o[2])), 0.016);
    K.as(PART.METAL, ALU).box(0.46, 0.035, 0.4, s * 1.0, y(0.5), z(-4.52)).as(PART.MATTE, DARK).box(0.05, 0.46, 0.05, s * 0.82, y(0.72), z(-4.32)).box(0.05, 0.46, 0.05, s * 1.18, y(0.72), z(-4.32)).box(0.48, 0.12, 0.03, s * 1.0, y(0.56), z(-4.32));
    K.as(PART.MATTE, DARK).box(0.14, 0.66, 0.05, s * 1.14, y(1.72), z(zr + 0.03));
    K.as(PART.TURN, 0xd87414).box(0.1, 0.13, 0.02, s * 1.14, y(1.95), z(zr)).as(PART.TAIL, 0xb00f14).box(0.1, 0.24, 0.02, s * 1.14, y(1.73), z(zr)).as(PART.REVERSE, 0xd9dee1).box(0.1, 0.11, 0.02, s * 1.14, y(1.5), z(zr));
    K.as(PART.MATTE, DARK).cyl(0.085, 0.05, 'y', s * 0.95, y(3.36), z(-3.05), 14).as(PART.BEACON, 0xff9a1a).cyl(0.072, 0.15, 'y', s * 0.95, y(3.455), z(-3.05), 14, 0.08);
  });
  K.as(PART.METAL, 0xe3b91a).rod(p(0.82, y(HOLD.inner[1]), z(HOLD.inner[2])), p(-0.82, y(HOLD.inner[1]), z(HOLD.inner[2])), 0.018, 8);
  K.as(PART.MATTE, DARK).box(0.42, 0.06, 0.1, 0, y(2.32), z(-4.3), 0.5).as(PART.WORK, 0xe6eaec).box(0.34, 0.02, 0.07, 0, y(2.285), z(-4.33), 0.5);
  K.as(PART.MATTE, DARK).box(2.2, 0.1, 0.1, 0, y(0.62), z(-4.12)); LORRY_KIT.plate(K, PART.PLATE_R, 0, y(0.8), z(-4.36), 0.5, 0.11, -1); K.as(PART.MATTE, DARK).box(0.54, 0.14, 0.03, 0, y(0.8), z(-4.33));
  // the box with the loaders' two buttons
  K.as(PART.TINT, 0xe8c21a).soft(0.1, 0.18, 0.06, 0.015, -1.15, y(1.22), z(zr), 0, 0, 0, 1).as(PART.TINT, 0xc0161d).cyl(0.022, 0.02, 'z', -1.15, y(1.26), z(zr - 0.035), 10).as(PART.TINT, 0x2f9a3c).cyl(0.022, 0.02, 'z', -1.15, y(1.18), z(zr - 0.035), 10);
  return K.geometry();
}
/** The lift: the comb the containers hang on, about the sill */
function buildLift() {
  const K = new Hull();
  K.as(PART.METAL, 0x5b6166).box(1.7, 0.1, 0.07, 0, -0.16, -0.14).box(1.7, 0.08, 0.05, 0, -0.52, -0.13);
  for (let i = 0; i < 9; i++) K.as(PART.METAL, 0xa7aeb3).box(0.06, 0.1, 0.05, -0.72 + i * 0.18, -0.08, -0.17, 0.25);
  both((s) => K.as(PART.METAL, 0x5b6166).bar(p(s * 0.62, 0, 0.02), p(s * 0.62, -0.55, -0.12), 0.07, 0.07).as(PART.MATTE, DARK).box(0.5, 0.3, 0.03, s * 0.42, -0.36, -0.15));
  return K.geometry();
}
/** The press plate about its axle: swung back it hangs over the mouth, down it sweeps the trough into the body */
function buildPress() {
  const K = new Hull();
  K.as(PART.MATTE, 0x4a5055).box(2.06, 0.66, 0.05, 0, -0.33, 0).as(PART.METAL, 0x6d747a).box(2.06, 0.09, 0.14, 0, -0.65, 0.04).cyl(0.055, 2.08, 'x', 0, 0, 0, 10);
  for (const x of [-0.7, 0, 0.7]) K.as(PART.METAL, 0x555b60).box(0.07, 0.56, 0.07, x, -0.31, -0.05);
  return K.geometry();
}

let letters = null;
function lettering() {
  if (letters) return letters;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#f4f5f2'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '900 150px "Helvetica Neue", Arial, sans-serif'; x.fillText('DAVOS', 512, 90);
  x.fillRect(180, 178, 664, 7);
  x.font = '600 48px "Helvetica Neue", Arial, sans-serif'; x.fillText('Kehrichtabfuhr', 512, 220);
  letters = new THREE.CanvasTexture(c); letters.colorSpace = THREE.SRGBColorSpace; letters.anisotropy = 4;
  return letters;
}

/** The truck as js/missions-work.js workVehicle wears it (js/missions-kit.js VEHICLES) */
export function buildRefuseTruck() {
  const { cab, rest } = LORRY_KIT.once('refuse', build), { group, wheels, light, add } = LORRY_KIT.assemble(L, WHITE, [cab, rest], 'RefuseTruck', ownPlate(20));
  const joint = (at, parent, geo, from = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]); add(LORRY_KIT.once(`refuse|${geo.name}`, geo), g); parent.add(g); return g; };
  const J = TRUCK_JOINTS, gate = joint(J.hinge, group, buildGate), lift = joint(J.sill, gate, buildLift, J.hinge), press = joint(J.press, gate, buildPress, J.hinge);
  const text = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), new THREE.MeshStandardNodeMaterial({ map: lettering(), transparent: true, roughness: 0.4 })), other = text.clone();
  lettering().needsUpdate = true;
  text.material.map.userData.shared = true;
  text.position.set(BODY.half + 0.047, 2.2, -0.12); text.rotation.y = Math.PI / 2; other.position.set(-BODY.half - 0.047, 2.2, -0.12); other.rotation.y = -Math.PI / 2;
  group.add(text, other);
  return {
    group, wheels, gate, lift, press, lightSpec: { headlight: L.headlight, zFront: L.zFront },
    drive: { speed: 12.5, reverseSpeed: 3.2, acceleration: 1.7, powerSpeed: 6, rolling: 0.25, drag: 0.0009, coast: 0.5, brake: 5.5, wheelbase: 4.41, grip: 6.5, cornering: 4.6 },
    dims: { halfW: 1.27, halfL: 4.35, top: 3.55, mass: 16000 }, chase: [14, 5.2], label: 'Refuse truck',
    pose(_, car) {
      const s = car?.carState?.value, l = car?.lampState?.value;
      if (s) light(s.x, s.y, s.z, lorryLamps((l?.x ?? 1) > 0.5, { high: l?.y > 0.5, reverse: s.w > 0.5, work: !!this.work }));
    }
  };
}
