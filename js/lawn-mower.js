import * as THREE from 'three/webgpu';
import { attribute, float, step, vec3 } from 'three/tsl';
import { Hull, both } from './vehicle-kit.js';
import { MOW } from './missions-data-mowing.js';

// js/lawn-mower.js
// The machine of js/missions-mowing.js: a front mower as Swiss towns run them on their parks (no maker's in particular). The
// deck hangs ahead of the driver on two arms, its caster wheels before it; the driver sits between the big front wheels under a
// roll bar, the engine behind and below; the grass goes through the wide pipe on the right into the box over the tail, which is
// lifted on two arms and tipped. The rear wheels steer. Paint: the orange of municipal machines.
// Frame: x to the left, y up, z ahead, the origin on the ground under the seat.

export const KIT = { PAINT: 0, MATTE: 1, METAL: 2, GLASS: 3, LAMP: 4 };
/** One material for all of a small machine: the colour out of the hull's corners, how it shines by the part */
export function kitMaterial() {
  const t = attribute('tint', 'vec4'), part = t.a.mul(255), is = (n) => step(n - 0.5, part).mul(step(part, n + 0.5)), m = new THREE.MeshStandardNodeMaterial(), rgb = vec3(t.rgb).mul(t.rgb);
  m.colorNode = rgb;
  m.roughnessNode = float(0.42).add(is(1).mul(0.42)).sub(is(2).mul(0.08)).sub(is(3).mul(0.36));
  m.metalnessNode = float(0.06).add(is(2).mul(0.6)).add(is(3).mul(0.3));
  m.emissiveNode = rgb.mul(is(4)).mul(0.7);
  return m;
}
const ORANGE = 0xe8641b, SHADE = 0xb54a10, DARK = 0x1f2225, BLACK = 0x141517, STEEL = 0x9aa1a8, CREAM = 0xe9e6dc;

function machine() {
  const K = new Hull(), P = KIT;
  // the frame, the front axle, the footplate with its mat and two pedals
  K.as(P.MATTE, DARK).box(0.5, 0.16, 1.9, 0, 0.42, -0.25).cyl(0.07, 1.0, 'x', 0, 0.42, 0.55, 10).cyl(0.05, 0.8, 'x', 0, 0.28, -0.75, 8);
  K.as(P.PAINT, ORANGE).soft(0.86, 0.09, 0.72, 0.035, 0, 0.56, 0.6);
  K.as(P.MATTE, BLACK).box(0.78, 0.012, 0.6, 0, 0.612, 0.6).box(0.09, 0.02, 0.17, -0.26, 0.66, 0.78, -0.5).box(0.09, 0.02, 0.13, 0.24, 0.66, 0.78, -0.5);
  // the wings over the big wheels, the consoles beside the seat
  both((s) => {
    K.as(P.PAINT, ORANGE).mudguard(0.42, 0.55, 0.47, 0.035, s * 0.36, s * 0.76, -8, 172, 12);
    K.as(P.PAINT, SHADE).soft(0.22, 0.3, 0.86, 0.05, s * 0.4, 0.78, -0.02);
    K.as(P.MATTE, BLACK).soft(0.13, 0.05, 0.4, 0.02, s * 0.42, 1.12, -0.06).box(0.04, 0.18, 0.05, s * 0.42, 1.02, -0.18);
    K.as(P.LAMP, 0xfff0cc).cyl(0.055, 0.03, 'z', s * 0.3, 0.74, 1.0, 12);
    K.as(P.MATTE, DARK).cyl(0.07, 0.05, 'z', s * 0.3, 0.74, 0.975, 12);
  });
  K.as(P.METAL, STEEL).rod([-0.42, 0.95, 0.12], [-0.42, 1.22, 0.16], 0.014).as(P.MATTE, BLACK).add(new THREE.SphereGeometry(0.03, 10, 8), -0.42, 1.24, 0.165); // the deck's lever
  // the column with its little panel, the wheel
  K.as(P.MATTE, DARK).soft(0.2, 0.62, 0.15, 0.04, 0, 0.88, 0.76, -0.24).as(P.GLASS, 0x16242c).box(0.13, 0.08, 0.012, 0, 1.17, 0.755, -0.75);
  K.as(P.MATTE, BLACK).add(new THREE.TorusGeometry(0.165, 0.017, 8, 26), 0, 1.235, 0.6, -0.98 + Math.PI, 0, 0).rod([0, 1.13, 0.68], [0, 1.23, 0.603], 0.022);
  for (const a of [0.5, 2.6, 4.7]) K.rod([0, 1.225, 0.605], [Math.cos(a) * 0.16, 1.235 + Math.sin(a) * 0.16 * 0.56, 0.6 + Math.sin(a) * 0.16 * 0.83], 0.01, 5);
  // the seat with its armrests, the hood over the engine behind it with its slots
  K.as(P.MATTE, 0x26292d).soft(0.48, 0.12, 0.46, 0.05, 0, 0.9, -0.06).soft(0.46, 0.56, 0.12, 0.055, 0, 1.2, -0.31, -0.14);
  K.as(P.PAINT, 0x3a3f44).soft(0.3, 0.4, 0.02, 0.01, 0, 1.22, -0.243, -0.14);
  K.as(P.PAINT, ORANGE).soft(0.84, 0.36, 0.86, 0.07, 0, 0.72, -0.72);
  for (let i = 0; i < 4; i++) both((s) => K.as(P.MATTE, BLACK).box(0.012, 0.022, 0.42, s * 0.422, 0.65 + i * 0.05, -0.76));
  K.as(P.MATTE, DARK).soft(0.78, 0.14, 0.09, 0.03, 0, 0.42, -1.2);
  both((s) => K.as(P.LAMP, 0x8e1b16).soft(0.08, 0.05, 0.02, 0.008, s * 0.32, 0.6, -1.155));
  K.as(P.PAINT, CREAM).box(0.24, 0.12, 0.01, 0, 0.45, -1.25);
  // the roll bar with the beacon
  K.as(P.MATTE, DARK).tube([[0.41, 0.7, -0.42], [0.41, 1.5, -0.46], [0.4, 2.0, -0.48], [0.3, 2.12, -0.48], [0, 2.13, -0.48], [-0.3, 2.12, -0.48], [-0.4, 2.0, -0.48], [-0.41, 1.5, -0.46], [-0.41, 0.7, -0.42]], 0.028, { along: 34, round: 7, bend: 0.35 });
  K.as(P.MATTE, BLACK).cyl(0.06, 0.03, 'y', 0.22, 2.17, -0.48, 12).as(P.LAMP, 0xff9a1a).cyl(0.05, 0.1, 'y', 0.22, 2.23, -0.48, 12, 0.056);
  // the pipe from the deck, along the right side, up into the box
  K.as(P.MATTE, 0x2b2e32).tube([[-0.72, 0.34, 1.05], [-0.82, 0.5, 0.7], [-0.84, 0.95, 0.1], [-0.74, 1.35, -0.42], [-0.45, 1.56, -0.62]], 0.115, { along: 18, round: 10 });
  for (const [x, y, z] of [[-0.8, 0.5, 0.7], [-0.84, 0.95, 0.1], [-0.74, 1.35, -0.42]]) K.as(P.METAL, STEEL).add(new THREE.TorusGeometry(0.12, 0.012, 6, 14), x, y, z, 0.9, 0, 0);
  // the two arms the box is lifted on: their feet
  both((s) => K.as(P.PAINT, SHADE).bar([s * 0.46, 0.62, -0.5], [s * 0.46, 1.0, -0.62], 0.06, 0.09));
  return K.geometry();
}
function deck() {
  const K = new Hull(), P = KIT, W = MOW.deck.half;
  K.as(P.PAINT, ORANGE).soft(W * 2, 0.15, 0.72, 0.06, 0, 0.17, 0).as(P.PAINT, SHADE).soft(W * 2 - 0.16, 0.05, 0.54, 0.02, 0, 0.255, -0.02);
  for (const x of [-0.56, 0, 0.56]) K.as(P.MATTE, DARK).cyl(0.13, 0.05, 'y', x, 0.295, -0.02, 18).as(P.METAL, STEEL).cyl(0.035, 0.05, 'y', x, 0.335, -0.02, 8);
  K.as(P.MATTE, BLACK).box(W * 2 - 0.06, 0.07, 0.02, 0, 0.075, 0.355).box(W * 2 - 0.06, 0.07, 0.02, 0, 0.075, -0.355);
  K.as(P.PAINT, 0xf2c40d).box(0.02, 0.05, 0.5, W + 0.004, 0.18, 0).box(0.02, 0.05, 0.5, -W - 0.004, 0.18, 0); // (its edges, to aim by)
  both((s) => {
    K.as(P.MATTE, DARK).bar([s * 0.64, 0.28, 0.2], [s * 0.68, 0.3, 0.56], 0.07, 0.05).rod([s * 0.68, 0.31, 0.56], [s * 0.68, 0.2, 0.56], 0.02);
    K.as(P.MATTE, BLACK).cyl(0.105, 0.075, 'x', s * 0.68, 0.105, 0.52, 16).as(P.PAINT, CREAM).cyl(0.05, 0.08, 'x', s * 0.68, 0.105, 0.52, 12);
    K.as(P.PAINT, SHADE).bar([s * 0.3, 0.27, -0.2], [s * 0.26, 0.42, -0.72], 0.06, 0.08);
  });
  K.as(P.MATTE, 0x2b2e32).soft(0.3, 0.16, 0.3, 0.05, -W + 0.1, 0.3, -0.2);
  return K.geometry();
}
function box() {
  const K = new Hull(), P = KIT;
  // (its own frame: the middle of the box)
  K.as(P.PAINT, CREAM).soft(1.08, 0.66, 0.78, 0.09, 0, 0, 0, 0, 0, 0, 3);
  for (let i = 0; i < 5; i++) { K.as(P.MATTE, 0x43484d).box(0.88, 0.028, 0.012, 0, -0.14 + i * 0.075, -0.392); both((s) => K.box(0.012, 0.028, 0.5, s * 0.542, -0.14 + i * 0.075, 0)); }
  K.as(P.MATTE, DARK).soft(1.0, 0.05, 0.05, 0.015, 0, -0.3, 0.4).soft(1.0, 0.05, 0.05, 0.015, 0, -0.3, -0.4);
  K.as(P.PAINT, SHADE).box(1.09, 0.04, 0.6, 0, 0.29, 0);
  return K.geometry();
}
const wheelGeo = (r, w, side) => new Hull().turned([[-w / 2, r * 0.7], [-w / 2, r * 0.93], [-w * 0.32, r], [w * 0.32, r], [w / 2, r * 0.93], [w / 2, r * 0.62], [w * 0.36, r * 0.56], [w * 0.3, r * 0.26], [w * 0.52, r * 0.22], [w * 0.52, 0.001]],
  [[KIT.MATTE, BLACK], [KIT.MATTE, 0x1b1d1f], [KIT.MATTE, 0x232528], [KIT.MATTE, 0x1b1d1f], [KIT.MATTE, BLACK], [KIT.PAINT, CREAM], [KIT.PAINT, CREAM], [KIT.PAINT, CREAM], [KIT.METAL, STEEL]], side, 0, 0, 0, 22).geometry();

export function buildFrontMower() {
  const group = new THREE.Group(), mat = kitMaterial(), mesh = (g, parent = group) => { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  group.name = 'FrontMower';
  mesh(machine());
  const deckPivot = new THREE.Group(); deckPivot.position.set(0, 0, MOW.deck.ahead); mesh(deck(), deckPivot); group.add(deckPivot);
  const hopper = new THREE.Group(), home = new THREE.Vector3(0, 1.36, -0.98); hopper.position.copy(home); mesh(box(), hopper); group.add(hopper);
  const arms = [1, -1].map((s) => { const a = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 1).translate(0, 0, 0.5), new THREE.MeshStandardNodeMaterial({ color: SHADE, roughness: 0.5 })); a.castShadow = true; a.position.set(s * 0.46, 1.0, -0.62); group.add(a); return a; });
  const wheels = [];
  for (const [x, z, r, w] of [[0.56, 0.55, 0.42, 0.34], [0.42, -0.75, 0.27, 0.2]]) for (const s of [1, -1]) { const h = new THREE.Group(); h.position.set(s * x, r, z); mesh(wheelGeo(r, w, s), h); group.add(h); wheels.push({ mesh: h, r, front: z > 0 }); }
  const _d = new THREE.Vector3(), _ax = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  return {
    group, wheels, deck: deckPivot, hopper, ownDriver: true, // (js/missions-mowing.js seats the player's own figure)
    /** The box: `k` 0 down, 1 tipped over, towards (x, z) in the machine's frame */
    tipBox(k, x = 0, z = -1) {
      const up = Math.min(1, k / 0.55), over = Math.max(0, (k - 0.5) / 0.5), e = up * up * (3 - 2 * up), o = over * over * (3 - 2 * over);
      _d.set(x, 0, z).normalize(); _ax.crossVectors(UP, _d);
      hopper.position.set(home.x + _d.x * 0.75 * e, home.y + 0.62 * e + 0.12 * o, home.z + _d.z * 0.42 * e);
      hopper.quaternion.setFromAxisAngle(_ax, 1.9 * o);
      for (const a of arms) { _d.set(hopper.position.x + Math.sign(a.position.x) * 0.46 - a.position.x, hopper.position.y - 0.2 - a.position.y, hopper.position.z + 0.2 - a.position.z); a.scale.z = _d.length(); a.lookAt(_ax.copy(_d).add(a.position).applyMatrix4(group.matrixWorld)); }
      _ax.crossVectors(UP, _d);
    },
    drive: { speed: MOW.up.speed, reverseSpeed: 1.9, acceleration: 2.6, powerSpeed: 0, rolling: 0.6, drag: 0, coast: 2.6, brake: 5.5, wheelbase: MOW.up.wheelbase, grip: 10, cornering: MOW.up.cornering, rearSteer: 0.3 },
    dims: { halfW: 0.72, halfL: 1.3, top: 2.2, mass: 780 }, chase: [6.6, 4.7], label: 'Ride-on mower',
    seat: { seat: new THREE.Vector3(0, 0.97, -0.1), bars: new THREE.Vector3(0, 1.235, 0.6), wheel: { at: [0, 1.235, 0.6], rake: 0.98, radius: 0.165 }, gripHalf: 0.15, bracket: new THREE.Vector3(0, 0.63, 0.66), crankLength: 0, pedalHalf: 0.2, lean: 0.05 }
  };
}
