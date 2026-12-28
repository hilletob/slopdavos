// js/cockpit-specs.js
// The first-person view from the driver's seat (the camera preset 'pov', js/cameras.js; the interiors: js/cockpit.js):
// where the eye sits in each vehicle and what stands around it, as numbers. Pure data and arithmetic (no three.js, no
// DOM; imports only measures), so that the tests can load it as it is.
//
// Frame: the vehicle's own (x to the LEFT of the driver, y up, z ahead; the origin on the ground under the middle of
// the body, as the models are built). Davos drives on the right: the driver sits on the left, at +x.
//
//   a cockpit   { kind, key, seat: [x, y, z], ... }: `kind` names the builder of js/cockpit.js (registerCockpit),
//               `key` the built interior in its cache (one per kind of body, not per vehicle), `seat` the eye. The
//               rest is the builder's own. An entity carries its cockpit as `entity.cockpit` and the seat for the
//               camera as `entity.pov = { seat }` (seatOf()); js/gta-takeover.js sets both with every body the car wears.
//   'cabin'     a closed cab laid out by cabin() from a handful of measures: the windscreen, the belt line, the roof,
//               the walls; the dash, the instrument pod and the steering wheel placed from the eye (see cabin()).
//               The VW T3, the Kia PV5s, the traffic's cars and lorry, the VBD bus; the missions' lorries (lorryCockpit():
//               the snow plough, the green-waste lorry, the ambulance, the tipper); the snow groomer; the train's cab.
//   'quad'      no cabin: a display on the handlebars (the quad itself stays as it is drawn).
//   'gauge'     a small one for the bikes, a round dial for a work machine with an open seat (gauge(), openSeat()).
//   'heli'      the helicopter's cockpit from the right-hand seat (HELI_COCKPIT).
//   workSeat()  what a mission's work vehicle gives the camera, by its key in js/missions-kit.js VEHICLES.
//
// The dials: dialMax() the full scale for a top speed, dialAngle() the needle (and the ticks) for a value, revs() the
// rev counter's share for a speed (there is no gearbox in the physics: it is made up from the speed).

import { PV5, PV5_KINDS, PV5_MIRROR, CAB_SHIFT } from './kia-pv5-shape.js';
import { T3_MIRROR } from './vehicle-specs.js';
import { BIO_LORRY, FIRE_LORRY, REFUSE_LORRY, LORRY, PLOUGH_LORRY, cabMeasures } from './lorry-shape.js';

const DEG = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// --- The dials ------------------------------------------------------------------------------------------------------
/** A dial's sweep: the needle turns from +DIAL_HALF (zero, at 8 o'clock) clockwise to -DIAL_HALF (full, at 4 o'clock) */
export const DIAL_HALF = 120 * DEG;
const DIAL_SCALES = [20, 40, 60, 80, 100, 120, 140, 160, 180, 200, 220, 240, 260, 300];
/** The speedometer's full scale (km/h) for a vehicle that reaches `topKmh`: the next round scale with a little air */
export function dialMax(topKmh) {
  const want = Math.max(1, topKmh || 0) * 1.18;
  return DIAL_SCALES.find((s) => s >= want) ?? DIAL_SCALES[DIAL_SCALES.length - 1];
}
/** The scale's divisions: a numbered tick every `label`, a long one every `major`, a short one every `minor` */
export function dialSteps(max) {
  if (max <= 20) return { label: 5, major: 5, minor: 1 };
  if (max <= 60) return { label: 10, major: 10, minor: 5 };
  if (max <= 120) return { label: 20, major: 10, minor: 5 };
  if (max >= 300) return { label: 100, major: 50, minor: 10 }; // (the helicopter's airspeed)
  // (in forties, as few figures as read well; 200 in fifties, or "80" and "120" would crowd each other at the top)
  if (max % 50 === 0 && max % 80 !== 0) return { label: 50, major: 10, minor: 5 };
  return { label: 40, major: 20, minor: 10 };
}
/** The needle's angle (rad, counter-clockwise from 12 o'clock as the driver sees it) for `value` on a scale 0..max */
export function dialAngle(value, max, half = DIAL_HALF) {
  return half - 2 * half * clamp((value || 0) / max, 0, 1);
}
/** The VW T3's own scale: 20 to 180 km/h over 260°, 100 at the top; the needle rests on its pin under the 20 */
export const t3Angle = (kmh) => ((100 - clamp(kmh || 0, 14, 184)) / 80) * 130 * DEG;
/** The shown speed (km/h) of a body moving at `speed` m/s: the HUD's number (js/main.js) */
export const shownKmh = (speed) => Math.abs(speed || 0) * 3.6;
/**
 * The rev counter's share of its scale (0..1) at `speed` m/s for a vehicle that reaches `top` m/s: five made-up gears,
 * the revs climbing through each and dropping at the change; idling at a standstill.
 */
export function revs(speed, top) {
  const f = clamp(Math.abs(speed || 0) / Math.max(1, top || 1), 0, 1);
  const g = Math.pow(f, 0.75) * 5, gear = Math.min(4, Math.floor(g)), p = clamp(g - gear, 0, 1);
  return gear === 0 ? 0.13 + 0.62 * p : 0.34 + 0.44 * p;
}

// --- A cabin's layout -----------------------------------------------------------------------------------------------
// The instruments and the wheel are placed from the eye, not from the body: the pod's middle CLUSTER_DROP under the
// line of sight ahead (in the lower third of the picture, above the HUD's key hints), the wheel's rim just under it
// (WHEEL_TOP), so that the rim never hides the dials or the road. What the body gives is how far ahead the pod may
// stand (not through the windscreen) and where the dash's shelf lies (the windscreen's foot).
export const CLUSTER_DROP = 21 * DEG, WHEEL_TOP = 28.5 * DEG;
const POD_AHEAD = 0.64; // the pod's face ahead of the eye, m, where there is room
/** The camera's pitch from a seat (rad, + up) for the orbit's pitch offset (js/cameras.js): a little down at rest, on
 *  the road and the dials; from 12° up to 26° down */
export const seatPitch = (orbitPitch) => Math.atan((-0.8 - 30 * Math.sin(orbitPitch || 0)) / 40);

const WHEELS = {
  car: { form: 'car', radius: 0.185, rake: 26 * DEG, ratio: 7.5, ahead: 0.42 }, // (two arms and a split one down, flat at the bottom)
  twin: { form: 'twin', radius: 0.188, rake: 26 * DEG, ratio: 7.5, ahead: 0.42 }, // (the big saloon's: round, silver arms)
  sport: { form: 'sport', radius: 0.182, rake: 24 * DEG, ratio: 7.5, ahead: 0.42 }, // (a red mark at the top)
  gt: { form: 'gt', radius: 0.18, rake: 22 * DEG, ratio: 7.5, ahead: 0.42 },
  van: { radius: 0.205, rake: 52 * DEG, spokes: 'bar', ratio: 9, ahead: 0.4 }, // (the T3's: big, thin and flat, one broad bar across it for its two spokes)
  electric: { form: 'electric', radius: 0.18, rake: 34 * DEG, ratio: 7.5, ahead: 0.42 }, // (the PV5's: small, rather square, two spokes)
  lorry: { form: 'lorry', radius: 0.225, rake: 60 * DEG, ratio: 10, ahead: 0.38 },
  groomer: { form: 'half', radius: 0.15, rake: 38 * DEG, ratio: 1.6, ahead: 0.4 } // (the snow groomer's small wheel, open at the bottom)
};
// (the colours: the dash and its pad, the doors' panels, the pillars, the roof lining, the seats, the floor)
const TRIMS = {
  car: { dash: 0x313338, pad: 0x24262a, panel: 0x62666d, pillar: 0x6c7076, liner: 0x9a9da2, seat: 0x4d5158, floor: 0x35373b },
  t3: { dash: 0x3d3c3e, pad: 0x55555a, panel: 0x857b6b, pillar: 0x9b9485, liner: 0xc9c2b1, seat: 0x7d705e, floor: 0x35322f },
  pv5: { dash: 0x33373a, pad: 0x3f4447, panel: 0x6d7176, pillar: 0x8a8e92, liner: 0xb9bcbe, seat: 0x3f444c, floor: 0x2b2d31 },
  lorry: { dash: 0x34373c, pad: 0x27292d, panel: 0x696e75, pillar: 0x73777d, liner: 0xa3a6aa, seat: 0x4a5260, floor: 0x393b3f },
  limousine: { dash: 0x2e3035, pad: 0x212327, panel: 0x3c3f45, pillar: 0x9a958c, liner: 0xb9b3a8, seat: 0x3a3d44, floor: 0x2c2e32 },
  sport: { dash: 0x2a2c30, pad: 0x1e2024, panel: 0x484b51, pillar: 0x4a4d53, liner: 0x54575d, seat: 0x6b1f1a, floor: 0x26282c },
  // (the ambulance's: a Sprinter's black dash and seats under a light lining)
  ambulance: { dash: 0x303237, pad: 0x232529, panel: 0x4b4f56, pillar: 0x8b9096, liner: 0xb4b7b9, seat: 0x272a30, floor: 0x26282c },
  bus: { dash: 0x565a61, pad: 0x666b72, panel: 0x9a9ea3, pillar: 0xb4b7ba, liner: 0xd6d8da, seat: 0x2a52a0, floor: 0x55585d },
  rail: { dash: 0x4a4e55, pad: 0x33363b, panel: 0x8c9096, pillar: 0x2a2c30, liner: 0xc4c6c8, seat: 0x3a4250, floor: 0x44474c }
};

/**
 * A cabin from its measures (see the fields below); gives back the full cockpit: the measures, and the pod, the wheel
 * and the dash placed from the seat.
 *   key        the cache key
 *   seat       [x, y, z] the eye
 *   screen     { z0, y0, z1, y1 }: the windscreen's foot and head
 *   halfW, roofHalfW   the cabin's inner half width at the belt line and under the roof
 *   floor, belt, roof  heights: the floor, the side windows' sill, the ceiling
 *   back       { z, kind: 'window' | 'wall' | 'saloon', sill?: y } the cabin's rear end
 *   pillars    [z, ...] the pillars behind the windscreen's (B, C ...)
 *   benches    [z, ...] the seat rows behind the front seats (their backrests)
 *   look       the dashboard: a key of js/cockpit-dashes.js DASHES (none: the VW T3's own)
 *   wheel      a key of WHEELS | null (none: the train's desk)
 *   topKmh     the top speed the speedometer's scale is chosen for (else the entity's drive.speed)
 *   single     one seat only (the groomer, the train: the driver in the middle)
 *   outside    [{ size: [w, h, l], at: [x, y, z], colour, rx?, ry? }, ...] what is seen of the vehicle itself outside the
 *              glass once its body is hidden (the groomer's nose and blade)
 *   bonnet     [[z, halfW, y, crown], ...] | null: what is seen of the body ahead of the windscreen
 *   mirror     the interior mirror; mirrors: 'car' | 'tall' | 'own' (mirrorAt: as js/vehicle-specs.js T3_MIRROR) | null the door mirrors
 *   podWidth, dialsAt   the pod's width where it is not a car's, and how far from its middle the dials then stand (m)
 *   extras     ['console' | 'stick' (a car's console with its lever, or the long stick from the floor) | 'taximeter' | 'blue' (the
 *              patrol car's lamp) | 'beacon' (a works vehicle's) | 'lever' (the train's power and brake lever) | 'line' (the bus's screen)
 *              | 'ambulance' (its panel, the call's screen, the radio: js/ambulance-interior.js)
 *              | 't3' (the VW T3's boxy binnacle, its quarter lights, frames and pillars in the body's paint)
 *              | 'nose' (the train's broad pillars between windscreen and flank)]
 *   trim       'car' | 't3' | 'lorry' | 'ambulance' | 'bus' | 'rail'
 *   door       [z0, z1] | null: a glazed door on the right (the bus)
 */
export function cabin(o) {
  const [sx, sy, sz] = o.seat, s = o.screen;
  // the windscreen's plane: z at height y
  const screenZ = (y) => s.z0 + (s.z1 - s.z0) * clamp((y - s.y0) / (s.y1 - s.y0), 0, 1);
  const w = { ...WHEELS[o.wheel || 'car'], ...(o.wheelFit || {}) };
  const steered = o.wheel !== null;
  // the pod: its face `ahead` of the eye and CLUSTER_DROP under it, as far ahead as the windscreen lets it (a pod
  // that has to stand nearer is smaller by as much: the same size in the picture)
  let ahead = o.clusterAhead ?? POD_AHEAD;
  for (let i = 0; i < 3; i++) ahead = Math.min(ahead, screenZ(sy - ahead * Math.tan(CLUSTER_DROP) + 0.09) - 0.07 - sz);
  const k = Math.min(1, ahead / POD_AHEAD), r = 0.064 * k;
  const cy = sy - ahead * Math.tan(CLUSTER_DROP);
  // the wheel: the top of its rim WHEEL_TOP under the line of sight
  const topAhead = w.ahead + w.radius * Math.sin(w.rake);
  const wy = sy - topAhead * Math.tan(WHEEL_TOP) - w.radius * Math.cos(w.rake);
  // the dash's top: at the windscreen's foot, and under the pod (which stands on it)
  const height = 0.17 * k, shelf = Math.min(s.y0 + 0.01, cy - (height / 2 + 0.01) * Math.cos(CLUSTER_DROP) - 0.012);
  return {
    kind: 'cabin', mirror: false, mirrors: 'car', extras: [], pillars: [], benches: [], bonnet: null, door: null, paint: null,
    ...o,
    trim: { ...TRIMS[o.trim || 'car'] },
    wheel: steered ? { ...w, at: [sx, wy, sz + w.ahead] } : null,
    cluster: { at: [sx, cy, sz + ahead], tilt: CLUSTER_DROP, r, width: (o.podWidth ?? 0.36) * k, height, scale: k },
    dash: { top: shelf, edge: sz + ahead - 0.03, front: s.z0 + 0.16 }
  };
}

// --- The bodies -------------------------------------------------------------------------------------------------------
/** The VW T3 (js/vw-t3-body.js): forward control, the seat over the front axle, the upright windscreen right ahead, no bonnet */
export const T3_COCKPIT = cabin({
  key: 't3', trim: 't3', wheel: 'van',
  seat: [0.42, 1.5, 1.3],
  screen: { z0: 2.03, y0: 1.3, z1: 1.63, y1: 1.79 },
  halfW: 0.85, roofHalfW: 0.735, floor: 0.6, belt: 1.29, roof: 1.815,
  back: { z: -2.13, kind: 'window', sill: 1.27, head: -1.94 }, pillars: [0.66, -0.63, -1.79], benches: [-0.62, -1.4],
  podWidth: 0.45, dialsAt: 0.106,
  mirror: true, mirrors: 'own', mirrorAt: T3_MIRROR, extras: ['stick', 't3']
});

// A curve of js/actor-models.js BODY_SPECS ([[z, value], ...], z falling) at z, straight between its points
function curve(points, z) {
  if (z >= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [z1, v1] = points[i];
    if (z >= z1) { const [z0, v0] = points[i - 1]; return v0 + (v1 - v0) * (z0 - z) / (z0 - z1 || 1); }
  }
  return points[points.length - 1][1];
}
/** Where the windscreen of `spec` stands before the driver: one that bows ahead stands farther ahead than at its corners */
const screenFoot = (spec) => spec.cabin.cowl + 0.85 * (spec.bow?.foot ?? 0);
/** What the driver sees of a lofted body ahead of its windscreen: stations [z, half width, edge height, crown] from
 *  the cowl to the nose, rounded off into the tip as the body is (spec.nose) */
export function bonnetOf(spec, dz = 0) {
  const z0 = +screenFoot(spec).toFixed(3), z1 = spec.zFront;
  if (z1 - z0 < 0.3) return null;
  const out = [], n = Math.max(3, Math.round((z1 - z0) / 0.22));
  const tip = (t, [len, value, power], full) => {
    const u = clamp((z1 - t) / len, 0, 1); // 0 at the tip, 1 where the rounding begins
    return value + (full - value) * Math.pow(1 - Math.pow(1 - u, power), 1 / power);
  };
  for (let i = 0; i <= n; i++) {
    const z = z0 + (z1 - z0) * (i === n ? 0.985 : i / n);
    out.push([
      +(z + dz).toFixed(3),
      +tip(z, spec.nose.halfWidth, curve(spec.halfWidth, z)).toFixed(3),
      +tip(z, spec.nose.edge, curve(spec.edge, z)).toFixed(3),
      +curve(spec.crown, z).toFixed(3)
    ]);
  }
  return out;
}

// What differs by the kind of car (js/car-bodies.js CAR_SPECS): how far behind the windscreen's head the
// driver sits and how far under the roof, the wheel, the dials
const CAR_KINDS = {
  sedan: { look: 'estate' }, taxi: { look: 'limousine', wheel: 'twin', trim: 'limousine', extras: ['console', 'taximeter'] }, hatch: { look: 'hatch' }, suv: { look: 'suv' },
  // (the dear cars of the player's homes: low under a low roof, engines that turn higher)
  sport: { look: 'sport', wheel: 'sport', trim: 'sport', behind: 0.23, under: 0.225 },
  gt: { look: 'gt', wheel: 'gt', trim: 'sport', behind: 0.24, under: 0.2 }
};
/**
 * The cockpit of a passenger car (`bodyType` of js/actor-models.js BODY_SPECS, js/car-bodies.js, `spec` its entry): the eye under the
 * roof's front edge on the left, the cabin by the body's own curves, its bonnet ahead in its paint ([r, g, b] linear).
 */
export function carCockpit(bodyType, spec, { police = false, paint = null } = {}) {
  if (bodyType === 'truck') return LORRY_COCKPIT; // (js/lorry.js: a cab of its own)
  const k = CAR_KINDS[bodyType] || CAR_KINDS.sedan, c = spec.cabin;
  const seatZ = c.roofFront - (k.behind ?? 0.21);
  const roofY = curve(c.roofY, seatZ);
  const outer = curve(spec.halfWidth, seatZ);
  const belt = curve(spec.edge, seatZ) + 0.015;
  const seat = [+(outer * (k.across ?? 0.42)).toFixed(3), +(roofY - (k.under ?? 0.25)).toFixed(3), +seatZ.toFixed(3)];
  const extras = [...(k.extras || ['console'])];
  if (police) extras.push('blue');
  return cabin({
    key: `${spec.name}${police ? '|police' : ''}`, look: k.look, trim: k.trim || 'car', wheel: k.wheel || 'car',
    seat,
    // (the windscreen bows ahead: as far as it does before the driver; its foot sunk behind the bonnet)
    screen: { z0: +screenFoot(spec).toFixed(3), y0: +(curve(spec.edge, c.cowl) - 0.035).toFixed(3), z1: +(c.roofFront + 0.85 * spec.bow.head).toFixed(3), y1: +(curve(c.roofY, c.roofFront) - spec.roofDrop * 0.4).toFixed(3) },
    halfW: +(outer - 0.085).toFixed(3), roofHalfW: +(c.rail[0] - 0.03).toFixed(3),
    // (the floor: over the sill)
    floor: +Math.max(curve(spec.sill, seatZ) + 0.04, belt - 0.72).toFixed(3), belt: +belt.toFixed(3), roof: +(roofY - 0.07).toFixed(3),
    back: { z: c.deck, kind: 'window', sill: +(curve(spec.edge, c.deck) + 0.02).toFixed(3), head: c.roofRear },
    pillars: c.pillars.filter((z) => z < seatZ + 0.1),
    benches: [seatZ - 0.92],
    bonnet: bonnetOf(spec), paint: paint ? [...paint] : null,
    mirror: k.mirror ?? true, mirrors: k.mirrors || 'car', extras
  });
}

/**
 * The Kia PV5 (js/kia-pv5.js) of variant `kind`: the seat high behind a flat wheel, the big windscreen's foot low and far
 * ahead over a short nose, a screen behind the wheel (the charge and the speed); behind the front doors windows and
 * benches, or the partition of a cargo van, the cab's back wall.
 */
export function pv5Cockpit(kind, { taxi = false } = {}) {
  const spec = PV5_KINDS[kind], cab = spec.zRear < PV5.zRear, dz = cab ? CAB_SHIFT : 0, windows = kind === 'pv5' || kind === 'pv5camper';
  return cabin({
    key: `${cab ? 'pv5cab' : windows ? 'pv5' : 'pv5cargo'}${taxi ? '|taxi' : ''}`, look: 'electric', trim: 'pv5', wheel: 'electric',
    seat: [0.41, 1.5, 0.62 + dz],
    screen: { z0: 1.76 + dz, y0: 1.3, z1: 1.24 + dz, y1: 1.79 },
    halfW: 0.81, roofHalfW: 0.72, floor: 0.52, belt: 1.215, roof: 1.83,
    back: windows ? { z: -2.12, kind: 'window', sill: 1.28 } : { z: PV5.cabRear - 0.02 + dz, kind: 'wall' },
    pillars: windows ? [-0.02, -1.14] : [], benches: windows ? [-0.42, -1.4] : [],
    bonnet: [[1.78, 0.7, 1.33, 0.02], [1.95, 0.67, 1.31, 0.02], [2.08, 0.62, 1.24, 0.02], [2.16, 0.56, 1.14, 0.01], [2.19, 0.5, 1.05, 0]].map(([z, ...r]) => [z + dz, ...r]),
    paint: [0.012, 0.014, 0.018], // (what one sees of the nose is its black panel)
    mirror: windows, mirrors: 'own', mirrorAt: { ...PV5_MIRROR, at: [PV5_MIRROR.at[0], PV5_MIRROR.at[1], PV5_MIRROR.at[2] + dz], arm: PV5_MIRROR.arm.map(([x, y, z]) => [x, y, z + dz]) },
    extras: taxi ? ['taximeter'] : []
  });
}

/** A VBD bus (js/vbd.js, the Citaro; `halfL`: half the length of the car the driver sits in, the front car of an
 *  articulated one): the seat high on its platform at the front left, the saloon behind */
export function busCockpit({ halfL = 6 } = {}) {
  const f = halfL;
  return cabin({
    key: `bus|${f.toFixed(2)}`, look: 'bus', trim: 'bus', wheel: 'lorry',
    seat: [0.72, 1.98, +(f - 1.62).toFixed(3)],
    screen: { z0: f - 0.14, y0: 1.08, z1: f - 0.34, y1: 2.78 },
    halfW: 1.2, roofHalfW: 1.16, floor: 0.82, belt: 1.32, roof: 2.72,
    back: { z: -f + 0.1, kind: 'saloon' }, pillars: [f - 2.05],
    door: [f - 1.85, f - 0.6], mirrors: 'tall', extras: ['line'], clusterAhead: 0.66
  });
}

/**
 * A cab-over lorry (js/lorry.js: the traffic's box lorry, the snow plough, the green-waste lorry; the ambulance of
 * js/ambulance-body.js; the tipper): the cab by its own numbers (`roofY` the roof, `belt` the windows' sill, `halfW` the
 * body's half width at the doors, `rail` the roof's, `cowl`, `roofFront`, `deck` of its cabin; `dz`: the body stands this
 * far ahead of the model's origin). No bonnet; the mirrors and whatever stands before the cab are the model's own, left as they are.
 */
export function lorryCockpit({ key, roofY, belt, halfW, rail, dz = 0.2, cowl = 2.42, roofFront = 2.12, deck = 0.99, across = 0.57, extras = ['stick', 'beacon'], wheel = 'lorry', trim = 'lorry', look = 'lorry', bonnet = null, paint = null, mirrors = null }) {
  const r = (v) => +v.toFixed(3);
  return cabin({
    key, look, trim, wheel, wheelFit: wheel === 'lorry' ? { ahead: 0.25, rake: 50 * DEG } : null, // (the board stands close ahead here)
    seat: [r((halfW - 0.1) * across), r(roofY - 0.44), r(roofFront + dz - 0.48)],
    screen: { z0: r(cowl + dz - 0.02), y0: r(belt), z1: r(roofFront + dz - 0.02), y1: r(roofY - 0.06) },
    halfW: r(halfW - 0.1), roofHalfW: r(rail - 0.06), floor: r(belt - 0.68), belt: r(belt + 0.02), roof: r(roofY - 0.12),
    back: { z: r(deck + dz + 0.03), kind: 'wall' },
    mirrors, extras, bonnet, paint
  });
}
/** The snow plough: the blade, the plough lamps and the mirrors ahead are the model's own */
export const PLOUGH_COCKPIT = lorryCockpit({ key: 'plough', look: 'plough', ...cabMeasures(PLOUGH_LORRY) });
/** The fire engine (js/fire-engine.js): the plough's cabin behind another nose */
export const FIRE_COCKPIT = lorryCockpit({ key: 'plough', look: 'plough', ...cabMeasures(FIRE_LORRY) });
/** The refuse truck (js/refuse-truck.js) */
export const REFUSE_COCKPIT = lorryCockpit({ key: 'bio', ...cabMeasures(REFUSE_LORRY) });
/** The box lorry of the traffic (hidden from the seat with everything on it: so the interior has mirrors of its own) */
export const LORRY_COCKPIT = lorryCockpit({ key: 'truck', ...cabMeasures(LORRY), extras: ['stick'], mirrors: 'tall' });
/** The green-waste lorry, and the ambulance (js/ambulance-body.js: a van's cab before the box, its windscreen further
 *  ahead and lower) */
export const BIO_COCKPIT = lorryCockpit({ key: 'bio', ...cabMeasures(BIO_LORRY) });
// (the ambulance's short bonnet in its yellow, as far as the dash lets one see it: the curves bonnetOf() reads)
const AMBULANCE_NOSE = {
  zFront: 3.15, cabin: { cowl: 2.2 },
  halfWidth: [[3.15, 0.9], [2.6, 0.97], [1.05, 0.99]], edge: [[3.05, 1.0], [2.7, 1.15], [2.2, 1.24]], crown: [[3.05, 0.03], [2.2, 0.02]],
  nose: { halfWidth: [0.26, 0.78, 3], edge: [0.12, 0.94, 3] }
};
export const AMBULANCE_COCKPIT = lorryCockpit({
  key: 'ambulance', roofY: 2.28, belt: 1.25, halfW: 0.98, rail: 0.86, dz: 0, cowl: 2.2, roofFront: 1.7, deck: 0.9,
  look: 'van', wheel: 'twin', trim: 'ambulance', extras: ['blue', 'ambulance'], bonnet: bonnetOf(AMBULANCE_NOSE), paint: [0.86, 0.77, 0.012]
});
/**
 * The tipper (js/missions-work.js buildTipperModel: the MAN of assets/models/dump-truck.glb at 1.28): its cab's painted
 * shell, its dark panes, its black plastic (the model's own dashboard and wheel, which would cross this one's; the
 * bumper, the visor and the mirrors' housings with them) and the mirrors' glass are parts of their own (TIPPER_SHELL),
 * hidden from the seat; the chassis, the lamps and the bed stay, the mirrors are the interior's own. The cab by the
 * model's measures (the panes 1.92-2.69 m up, the shell 1.22 m to the side, its front at 3.73 m), cut off behind the seats.
 */
export const TIPPER_COCKPIT = lorryCockpit({ key: 'tipper', look: 'tipper', roofY: 2.75, belt: 1.92, halfW: 1.22, rail: 1.1, dz: 0, cowl: 3.62, roofFront: 3.4, deck: 2.3, mirrors: 'tall' });
export const TIPPER_SHELL = ['main_color', 'windows', 'plastic', 'mirrors'].map((part) => `body_main_1_dumper_truck_${part}_0`);

// --- The other modes (js/vehicle-specs.js): the groomer, the train, the helicopter, the bikes --------------------------
const GROOMER_RED = 0xc9141b, GROOMER_BLACK = 0x1a1c1e, GROOMER_ALU = 0x9aa0a5;
/**
 * The snow groomer (js/snowcat.js: its body and its panes are two meshes, hidden from the seat): the driver in the middle
 * of the forward cab over the tracks, the tall raked windscreen close ahead with next to no nose under it, a small wheel
 * and at the right hand the armrest with its joystick and screens; outside, the black blade with its wings and the grille on top, the tracks to either side, behind
 * the rear window the engine's hood, the load platform and the track setter's plates (the model's own measures).
 */
export const SNOWCAT_COCKPIT = cabin({
  key: 'snowcat', look: 'groomer', trim: 'lorry', wheel: 'groomer', single: true, topKmh: 25,
  seat: [0, 2.26, 1.08],
  screen: { z0: 2.2, y0: 1.5, z1: 1.9, y1: 2.77 },
  halfW: 0.93, roofHalfW: 0.86, floor: 1.18, belt: 1.55, roof: 2.8,
  back: { z: 0.2, kind: 'window', sill: 1.98 }, pillars: [0.44],
  mirrors: 'tall', extras: ['beacon'],
  outside: [
    { size: [1.9, 0.2, 0.1], at: [0, 1.36, 2.2], colour: GROOMER_RED }, // the nose under the windscreen
    { size: [2.24, 0.75, 0.06], at: [0, 0.43, 3.13], colour: GROOMER_BLACK }, // the blade
    { size: [2.24, 0.045, 0.05], at: [0, 1.1, 3.29], colour: GROOMER_BLACK }, // ... the grille's rail over it
    { size: [2.24, 0.02, 0.03], at: [0, 0.95, 3.28], colour: GROOMER_BLACK },
    ...Array.from({ length: 13 }, (_, k) => ({ size: [0.025, 0.3, 0.025], at: [-1.12 + k * 0.1867, 0.95, 3.28], colour: GROOMER_BLACK })),
    ...[1, -1].flatMap((s) => [
      { size: [1.0, 0.85, 0.06], at: [s * 1.58, 0.47, 3.33], colour: GROOMER_BLACK, ry: -s * 0.4 }, // its wings
      { size: [1.0, 0.045, 0.05], at: [s * 1.52, 1.02, 3.48], colour: GROOMER_BLACK, ry: -s * 0.4 },
      { size: [0.02, 0.7, 0.02], at: [s * 2.04, 1.1, 3.51], colour: GROOMER_BLACK }, // the marker rods
      { size: [0.04, 0.08, 0.04], at: [s * 2.04, 1.46, 3.51], colour: 0xff6a00 },
      { size: [0.12, 0.16, 1.1], at: [s * 0.64, 0.5, 2.5], colour: GROOMER_BLACK }, // the push arms
      { size: [0.03, 0.03, 1.7], at: [s * 0.98, 1.52, -1.45], colour: GROOMER_ALU }, // the platform's railing
      { size: [0.78, 0.03, 0.7], at: [s * 1.25, 1.9, -3.62], colour: GROOMER_BLACK, rx: -0.78 } // the setter's plates, folded up
    ]),
    { size: [1.76, 0.86, 0.6], at: [0, 1.57, -0.14], colour: GROOMER_RED }, // the engine's hood
    { size: [2.0, 0.06, 1.8], at: [0, 1.17, -1.42], colour: GROOMER_ALU } // the load platform
  ]
});

/**
 * The RhB railcar's cab (js/rhb-model.js: the Capricorn's nose; the entity is the cab's point on the track, js/rhb.js
 * CAB behind the leading coupler, 17 cm under the car's own zero): the driver in the middle behind the raked windscreen
 * where the nose has it, the desk with the speedometer (to 80 km/h), the radio and a display, the power and brake lever
 * at the right hand, the side windows of the flanks. The train's own shell is not seen from within (its faces look
 * outwards); its wiper and mirrors are.
 */
export const RHB_COCKPIT = cabin({
  key: 'rhb', look: 'rail', trim: 'rail', wheel: null, single: true, topKmh: 80,
  seat: [0, 2.6, 0.45],
  screen: { z0: 1.8, y0: 2.05, z1: 1.23, y1: 3.12 },
  halfW: 1.15, roofHalfW: 1.03, floor: 1.13, belt: 1.95, roof: 3.2,
  back: { z: -0.6, kind: 'wall' },
  mirrors: null, extras: ['lever', 'nose']
});

/**
 * Rega's H145 (js/actor-models.js: the lofted fuselage, hidden from the seat with everything fixed to it; the rotor
 * stays): the pilot on the right (-x), the wide instrument panel on its pedestal with its three displays, before the pilot
 * the horizon, the airspeed, the height (metres above the sea, the HUD's number) and the vertical speed, the cyclic between the knees, the canopy's centre post and door posts, glass down to the chin.
 */
export const HELI_COCKPIT = {
  kind: 'heli', key: 'h145', topKmh: 250,
  seat: [-0.36, 1.55, 1.42],
  floor: 0.62, roof: 2.0, halfW: 0.88, sill: 1.0, back: 0.86, post: 1.72,
  // (the canopy's top line over the nose, js/actor-models.js fuselageProfile: [z, y])
  canopy: [[3.04, 1.3], [2.72, 1.56], [2.25, 1.84], [1.72, 2.0]],
  panel: { ahead: 0.64, halfW: 0.5, height: 0.262 },
  climbMax: 16
};

/**
 * A round instrument on a handlebar or a console, for a seat in the open (the bikes, the ice resurfacer, the snow
 * blower, the mower): `seat` the eye, `pitch` how far it looks down by itself, `at` the instrument (in the frame it
 * hangs in), `tilt` its face's lean, `r` its radius.
 */
export const gauge = (o) => ({ kind: 'gauge', tilt: 40 * DEG, r: 0.055, pitch: 0.16, ...o });
/** The bicycle (js/bicycles.js; `at` in the bike's frame, turned with the bars) and the cargo bike (its bars turn:
 *  the instrument hangs on them, `at` from the bars' pivot) */
export const BIKE_COCKPIT = gauge({ key: 'bike', look: 'bike', seat: [0, 1.62, -0.15], pitch: 0.24, r: 0.06, at: [0, 1.1, 0.47], topKmh: 69 });
export const CARGOBIKE_COCKPIT = gauge({ key: 'cargobike', look: 'bike', seat: [0, 1.62, -0.63], pitch: 0.24, r: 0.06, at: [0, 0.37, 0.125], topKmh: 69 });
/** How far a rider leans forward while one looks out of their eyes (js/pedestrians.js PersonRig.ride `lean`): upright, so that the
 *  bars and the hands on them are in the picture; the eye of the seats above and below is just behind theirs then. back: how far they sit back for it (m) */
export const upright = (seat, inside, back = 0) => (inside ? { ...seat, seat: seat.seat.clone().setZ(seat.seat.z - back), lean: Math.min(seat.lean ?? 0.42, back ? 0 : 0.1) } : seat);
/** A work vehicle driven from an open seat (js/missions-work.js: `seat` of its model, js/pedestrians.js PersonRig.ride's
 *  frame: the saddle and the bars or wheel the hands hold) */
export function openSeat(key, seat, topKmh, top = Infinity) {
  const r = (v) => +v.toFixed(3);
  return gauge({
    key: `seat|${key}`, topKmh, pitch: 0.2, back: 0.15,
    // (a seated driver's eyes over the saddle; under a roof, `top`, clear of it)
    seat: [0, r(Math.min(seat.seat.y + 0.75, top - 0.72)), r(seat.seat.z + 0.1)],
    at: [0, r(seat.bars.y + 0.01), r(seat.bars.z + 0.15)]
  });
}

/** The quad (js/quad.js): the rider's eyes over the saddle, sitting upright, the look a little down onto the bars
 *  and the track (`pitch`, rad below a car driver's); the instrument stands on the bars' clamp and turns with them
 *  (`pivot`: js/quad.js QUAD_MODEL.steerPivot; `at`: from it). The rider's own figure has no head meanwhile
 *  (js/gta-quads.js: the eye sits in it). */
export const QUAD_COCKPIT = {
  kind: 'quad', key: 'quad',
  seat: [0, 1.55, -0.24], back: 0.17, pitch: 0.3,
  pivot: [0, 0.93, 0.27], at: [0, 0.15, 0.08], tilt: 38 * DEG, r: 0.062
};

/** The seat for the camera: what an entity carries as `pov` (js/cameras.js) */
export const seatOf = (cockpit) => (cockpit.pitch ? { seat: cockpit.seat, pitch: cockpit.pitch } : { seat: cockpit.seat });

/**
 * What a mission's work vehicle gives the 'pov' camera (js/missions-work.js workVehicle; `key` of js/missions-kit.js
 * VEHICLES, `v` its model): { pov, cockpit, povHide } for the car entity.
 *  - a lofted lorry or van (the plough, the green-waste lorry, the ambulance, the post van): its cab's interior, the
 *    body mesh (the model's first) hidden meanwhile; the fittings on it stay
 *  - the tipper: its cab's interior, the loaded model's cab shell and panes hidden (`ready`: not before it is loaded)
 *  - a machine with an open seat (`v.seat`: the ice resurfacer, the snow blower, the mower, the quad): the driver's
 *    eyes and a small speedometer; the driver's figure is drawn without its head meanwhile
 *  - anything else: the camera over the nose (roofSeat)
 * The interior hangs on the model (`anchor`), which follows the hidden car.
 */
const WORK_CABS = {
  plough: () => PLOUGH_COCKPIT,
  bioTruck: () => BIO_COCKPIT,
  garbage: () => REFUSE_COCKPIT,
  ambulance: () => AMBULANCE_COCKPIT,
  fireEngine: () => FIRE_COCKPIT,
  ladderEngine: () => FIRE_COCKPIT,
  postVan: () => pv5Cockpit('pv5cargo')
};
// (what one wears at work in them: js/character/wardrobe.js OUTFITS)
const WORK_CLOTHES = { fireEngine: 'feuerwehr', ladderEngine: 'feuerwehr', ambulance: 'rettung', postVan: 'pullover' };
export function workSeat(key, v) {
  if (key === 'snowfarmTipper' || key === 'tipper') {
    let shell = null;
    const parts = () => (shell?.length ? shell : (shell = TIPPER_SHELL.map((name) => v.group.getObjectByName(name)).filter(Boolean)));
    const cockpit = { ...TIPPER_COCKPIT, wear: 'arbeit', anchor: v.group, beacon: () => true, ready: () => parts().length === TIPPER_SHELL.length };
    return { pov: seatOf(cockpit), cockpit, povHide: parts };
  }
  const cab = WORK_CABS[key]?.();
  if (cab) {
    // (the works vehicles' beacon turns all the time; the ambulance's blue lamps as its mission switches them: `blue`)
    const cockpit = { ...cab, wear: WORK_CLOTHES[key] || 'arbeit', anchor: v.group, beacon: key === 'ambulance' || key === 'fireEngine' || key === 'ladderEngine' ? () => !!v.blue : () => true };
    return { pov: seatOf(cockpit), cockpit, povHide: [v.group.children.find((o) => o.isMesh)] };
  }
  if (key === 'quad') { const cockpit = { ...QUAD_COCKPIT, anchor: v.group }; return { pov: seatOf(cockpit), cockpit, povHide: null }; }
  if (v.seat?.seat && v.seat.bars) {
    const cockpit = { ...openSeat(key, v.seat, (v.drive?.speed || 6) * 3.6, v.dims?.top), anchor: v.group };
    return { pov: seatOf(cockpit), cockpit, povHide: null };
  }
  return { pov: v.pov || roofSeat(v.dims), cockpit: false, povHide: null };
}

/**
 * A vehicle without a cockpit of its own (a mission's work vehicle, js/missions-work.js: only its outline is known):
 * a camera over its nose at the height of its roof, where nothing of the vehicle stands in the way (a lorry's beacon,
 * a groomer's lamps: all behind it).
 */
export function roofSeat(dims) {
  const top = dims?.top ?? 1.9, halfL = dims?.halfL ?? 2.3;
  return { seat: [0, +(top + 0.14).toFixed(3), +(halfL * 0.86).toFixed(3)] };
}
