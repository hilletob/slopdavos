// js/kia-pv5-shape.js
// The Kia PV5's measures and lines (js/kia-pv5.js), read by its material, by tools/build-kia-pv5.mjs, which samples the
// body along them, and by the tests. Pure data (no imports). The van's own space: origin on the ground in the middle of its
// length, z forward, y up, x to the left, metres. Data sheet (Passenger / Cargo, standard length): 4695 x 1895 (without the
// mirrors) x 1899 mm, wheelbase 2995, overhangs 775 / 925, tyres 215/65 R16.

export const PV5 = {
  zFront: 2.3475,
  zRear: -2.3475,
  halfWidth: 0.9475,
  height: 1.899,
  axles: [1.5725, -1.4225],
  wheelRadius: 0.343,
  wheelX: 0.8,
  highRoof: 0.3, // how much higher the high roof is
  cabRear: -0.06, // the back of the front doors: where the cab of the box and the pickup ends
  arch: 0.412, // the wheel arches' radius
  sill: 0.225
};

/** The lower edge of the body's side at z: the sill, over the wheels their arch */
export function sillLine(z) {
  for (const az of PV5.axles) {
    const d = Math.abs(z - az);
    if (d < PV5.arch - 1e-3) return PV5.wheelRadius + Math.sqrt(PV5.arch ** 2 - d * d);
  }
  if (z > PV5.axles[0]) return z > 1.9 ? 0.28 : PV5.sill;
  return PV5.sill + Math.max(0, -1.9 - z) * 0.3; // (up into the rear bumper)
}

/** The dark cladding's upper edge at z: the band over the sill, the flares over the wheels, the bumpers' corners.
 *  FLARES: [middle, half width, foot, height over the foot] */
export const FLARES = [[1.5, 0.51, 0.51, 0.41], [-1.432, 0.518, 0.515, 0.37]];
export const FLARE_POWER = 2.5;
export function claddingLine(z) {
  for (const [zc, half, foot, rise] of FLARES) {
    const u = Math.abs(z - zc) / half;
    if (u < 1) return foot + rise * (1 - u ** FLARE_POWER) ** (1 / FLARE_POWER);
  }
  return z > 2 ? 0.63 : 0.515;
}

/** The boxes stand over the rear end: with them the cab sits this much farther ahead of the middle of the whole */
export const CAB_SHIFT = 0.2;
const long = { zFront: PV5.zFront + CAB_SHIFT, zRear: -(PV5.zFront + CAB_SHIFT), axles: PV5.axles.map((z) => z + CAB_SHIFT) };

/** The door mirrors, the left one (+x), the right one its mirror image (the fields: js/vehicle-specs.js T3_MIRROR) */
export const PV5_MIRROR = { at: [1.0, 1.3, 1.09], size: [0.19, 0.25, 0.1], turn: 0.12, arm: [[0.85, 1.21, 1.13], [0.96, 1.21, 1.11]] };

/**
 * The variants, each a body kind of the traffic (js/traffic.js KINDS): the same front end with
 *   pv5        the passenger van: windows all round
 *   pv5cargo   the cargo van: closed behind the front doors, two doors at the back
 *   pv5high    the cargo van with the high roof
 *   pv5box     the chassis cab with a box body, a cooling unit over the cab
 *   pv5pickup  the chassis cab with an open bed and drop sides
 *   pv5camper  the light camper: the passenger van with a pop-up roof, an awning along it and a solar panel
 * label: the name in the prompt; top: the height for the collision box (m); mass kg; chase: the chase camera's distance and
 * height; pull: the acceleration (m/s²; the electric motor, 120 kW, moves the light ones quicker)
 */
const variant = (o) => ({ name: o.kind, zFront: PV5.zFront, zRear: PV5.zRear, axles: PV5.axles, halfWidth: 0.92, top: PV5.height, wheelRadius: PV5.wheelRadius, wheelX: PV5.wheelX,
  wheelZ: (PV5.axles[0] - PV5.axles[1]) / 2, headlight: [0.4, 0.775], taillight: [0.78, 1.2], chase: [8, 1.9], ...o });
export const PV5_KINDS = {
  pv5: variant({ kind: 'pv5', label: 'Kia PV5', mass: 2150, pull: 6.4 }),
  pv5cargo: variant({ kind: 'pv5cargo', label: 'PV5 Cargo', mass: 2300, pull: 6.0 }),
  pv5high: variant({ kind: 'pv5high', label: 'PV5 high roof', mass: 2400, pull: 5.8, top: PV5.height + PV5.highRoof, chase: [8.6, 2.2] }),
  pv5box: variant({ kind: 'pv5box', label: 'PV5 box van', mass: 2800, pull: 5.2, top: 2.62, halfWidth: 1.0, ...long, chase: [9.6, 2.7] }),
  pv5pickup: variant({ kind: 'pv5pickup', label: 'PV5 pickup', mass: 2250, pull: 6.0, halfWidth: 0.97, ...long, chase: [8.6, 2.0] }),
  pv5camper: variant({ kind: 'pv5camper', label: 'PV5 camper', mass: 2550, pull: 5.6, top: 2.13, chase: [8.4, 2.1] })
};
export const isPv5 = (kind) => Object.hasOwn(PV5_KINDS, kind);
export const PV5_MASS = Object.fromEntries(Object.entries(PV5_KINDS).map(([k, v]) => [k, v.mass]));

/** The PV5 driven (the fields: js/hijack.js driveFor): quick off the line, 135 km/h at most, its battery low in the floor */
export const pv5Drive = (kind) => ({
  electric: true, speed: 37.5, reverseSpeed: 9, acceleration: PV5_KINDS[kind].pull, powerSpeed: 13, rolling: 0.17, drag: 0.0011, coast: 0.8, brake: 10,
  wheelbase: PV5.axles[0] - PV5.axles[1], grip: 10, cornering: PV5_KINDS[kind].top > 2.1 ? 9 : 10.5
});
