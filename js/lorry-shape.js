// js/lorry-shape.js
// The measures of the lorries built in js/lorry.js, all on one cab-over cab (after photographs of a modern 12-tonne
// distribution lorry): the box lorry of the traffic, the municipal snow plough (js/missions-plough.js) and the
// green-waste lorry (js/missions-rural.js). Pure data (no imports), read by the traffic, the camera seats, the tests too.
// Frame of a lorry: x to its left, y up from the ground, z ahead, the origin under its middle.

/** The cab by itself, in its own frame: z back from its foremost point, y up from the ground of the lorry on small wheels
 *  (a high one stands `lift` higher): half its width, its sill, the windscreen's foot and head, the roof, its depth, the
 *  front axle, how far the bumper stands out */
export const CAB = { halfW: 1.12, sill: 0.84, screen: [1.5, 2.54], roof: 2.72, back: 1.68, axle: 1.24, bumper: 0.05 };
/** The wheel as built: its radius; the pivots of the single front wheel and of the twins behind (the middle of both) are
 *  given with each lorry */
export const LORRY_WHEEL = 0.4;

/** The box lorry of the traffic ('truck'): 8 m long, 2.5 m wide, 3.45 m high */
export const LORRY = {
  name: 'truck', zFront: 4, zRear: -4, halfWidth: 1.25, top: 3.45,
  cabZ: 3.95, lift: 0, axles: [2.71, -1.72], wheelZ: 2.215, wheelX: 1.02, twinX: 0.93, wheelRadius: LORRY_WHEEL,
  headlight: [0.84, 0.67], taillight: [0.93, 0.62], chase: [13, 4.4],
  box: { z0: -3.84, z1: 2.16, y0: 0.98, y1: 3.42 }
};
/** The snow plough: the same cab standing higher over large wheels; the plough lamps beside the windscreen's foot */
export const PLOUGH_LORRY = {
  cabZ: 2.8, lift: 0.3, axles: [1.56, -1.8], wheelX: 0.99, twinX: 0.85, wheelRadius: 0.5, zRear: -3.05,
  lamps: { headlight: [1.02, 2], zFront: 2.9 }
};
/** The green-waste lorry: a short dropside on the small wheels */
export const BIO_LORRY = { cabZ: 2.9, lift: 0, axles: [1.66, -1.5], wheelX: 1.02, twinX: 0.9, wheelRadius: LORRY_WHEEL, zRear: -2.75, headlight: [0.84, 0.67], zFront: 2.95 };
/** The refuse truck (js/refuse-truck.js): the cab on large wheels, the body with its hopper behind */
export const REFUSE_LORRY = { cabZ: 4.05, lift: 0.22, axles: [2.81, -1.6], wheelX: 0.99, twinX: 0.87, wheelRadius: 0.5, zRear: -2.7, headlight: [0.84, 0.89], zFront: 4.1 };
/** The fire engine (js/fire-engine.js): the cab on large wheels, a crew's cabin behind it, the body with its shutters */
export const FIRE_LORRY = { cabZ: 3.75, lift: 0.26, axles: [2.51, -1.55], wheelX: 0.99, twinX: 0.87, wheelRadius: 0.5, zRear: -3.75, headlight: [0.84, 0.93], zFront: 3.8 };

/** The seat's cab for js/cockpit-specs.js lorryCockpit(): the cab above at z, `lift` higher */
export const cabMeasures = ({ cabZ, lift }) => ({
  roofY: CAB.roof + lift - 0.02, belt: CAB.screen[0] + lift, halfW: CAB.halfW - 0.02, rail: 1.02, dz: 0, cowl: cabZ - 0.03, roofFront: cabZ - 0.24, deck: cabZ - CAB.back
});

// ---- The box lorry's finishes ------------------------------------------------------------------------------------------
/** The box white, in the cab's colour, or a curtain-sider's green tarpaulin */
export const FINISH = { WHITE: 0, PAINT: 1, CURTAIN: 2 };
const fract = (v) => v - Math.floor(v);
/** The finish goes by the paint ([r, g, b], linear), which every lorry carries wherever it is drawn (as the number plates
 *  do): the same sum as in the paint of js/lorry.js */
export const finishOf = ([r, g, b]) => Math.min(2, Math.floor(fract(r * 5 + g * 11 + b * 3 + 0.21) * 3));
/** The traffic's lorries' paints: white with a white box, white with the green curtain; yellow, turquoise and red all
 *  over; blue and grey cabs before a white box */
export const LORRY_PAINTS = [0xf1f3f3, 0xf0f1f0, 0xffc700, 0x929a99, 0x2b5590, 0x2fb4a5, 0xbf401f, 0xf1f3f3];

/** carState.w of a lorry: headlamps and tail lamps on (the high beam), the reverse lamps, the beacons turning, the
 *  plough's or the work lamps lit */
export const lorryLamps = (on, { high = false, reverse = false, beacon = false, work = false } = {}) => (on ? 1 : 0) + (on && high ? 2 : 0) + (reverse ? 4 : 0) + (beacon ? 8 : 0) + (work ? 16 : 0);
