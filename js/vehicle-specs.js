// js/vehicle-specs.js
// The travel modes' measures in one place: one descriptor per mode of the controllers (js/controllers.js), read by
// every module that needs the same number. Pure data (no imports but data), so that the tests can load it as it is.
//
//   box:     the vehicle's outline, m (half width across, half length along, top over the ground) and mass, kg: the
//            walls' oriented box of a driven car, cargo bike or groomer (js/controllers.js collisionBody), the parked
//            stand-ins' boxes (PARKED_DIMS) and the enterable footprints (js/vehicle-depots.js VEHICLE_FOOTPRINTS)
//   contact: the player's box and mass against the other vehicles (the traffic, js/traffic.js; the trains, trams and
//            buses, js/rhb.js, js/trams.js, js/vbd.js). The car's against the traffic is its box (or the body it
//            wears, car.dims); against the trains, trams and buses it is RAIL_CAR_CONTACT. A mode without one (the
//            helicopter, the train) counts as the car's box and the pedestrian's mass where it is not left out.
//   topSpeedKmh: the speed meter's full scale (js/main.js; the cargo bike has none: 80)
//   topdown: the bird's-eye camera's base height, m (js/cameras.js)
//   camera:  the chase, action and pov presets' per-mode numbers (js/cameras.js); what is left out takes the default
//            there (CAMERA_DEFAULTS). pov.seat: the eye in the vehicle's own frame ([x to the left, y up, z ahead]),
//            riding with the body; a mode without one keeps the eye over its origin (forward, eye). The seats of
//            the helicopter, the groomer, the train's cab and the bikes are set on their entities by js/cockpit.js
//            (js/cockpit-specs.js); forward / eye here stay for the headset's rig and a passenger on the train
//
// The bodies the car wears in the GTA mode (js/gta-takeover.js) carry their own measures: a traffic car's from its
// body spec and TRAFFIC_MASS, the quad's from js/quad.js QUAD_MODEL, the bus's from js/gta-takeover.js BUS.

import { PV5_MASS } from './kia-pv5-shape.js';

export const VEHICLE_SPECS = {
  person: {
    contact: { halfW: 0.32, halfL: 0.32, mass: 80 },
    topSpeedKmh: 30, // (boosted: js/controllers.js caps the modes at 8.2, 36, 19 & 52 m/s)
    topdown: 28,
    camera: {}
  },
  car: {
    box: { halfW: 0.93, halfL: 2.33, top: 1.97, mass: 1700 }, // the VW T3 (js/vw-t3.js)
    topSpeedKmh: 130,
    topdown: 45,
    // (pov: the driver's seat on the left, in the van's own frame, js/cockpit-specs.js T3_COCKPIT; forward / eye: the
    // same without the body's frame, for the headset's rig)
    camera: { lookUpBias: 0.45, action: { side: 2.65, back: 3.6 }, pov: { forward: 0.55, eye: 1.52, seat: [0.42, 1.5, 1.3] } }
  },
  cyclist: {
    box: { halfW: 0.3, halfL: 0.85, top: 1.1 }, // the parked bicycle's
    contact: { halfW: 0.35, halfL: 0.85, mass: 95 },
    topSpeedKmh: 69,
    topdown: 34,
    camera: { pov: { forward: 0.35, eye: 1.55 } }
  },
  cargobike: {
    box: { halfW: 0.38, halfL: 1.34 },
    contact: { halfW: 0.38, halfL: 1.34, mass: 140 },
    topdown: 34,
    camera: { lookUpBias: 0.8, lookAhead: 0.35, pov: { forward: -0.5, eye: 1.55 } }
  },
  helicopter: {
    box: { halfW: 1.3, halfL: 4.6, top: 3.4 }, // the H145's fuselage and skids, parked
    topSpeedKmh: 188,
    topdown: 90,
    camera: { lookUpBias: 0.2, action: { side: 4.2, back: 8.5 }, pov: { forward: 1.65, eye: 1.65 } }
  },
  snowcat: {
    box: { halfW: 2.2, halfL: 3.6, top: 3.3, mass: 9000 }, // over the tracks and blade wings, blade lip to comb; the beacons
    topSpeedKmh: 25,
    topdown: 45,
    camera: { action: { side: 3.6, back: 5.4 }, pov: { forward: 1.1, eye: 2.26 } } // (pov: the driver's seat, high in the cab)
  },
  rhb: {
    topSpeedKmh: 60,
    topdown: 65,
    camera: { action: { side: 3.4, back: 9 }, pov: { forward: 0.6, eye: 2.75 } } // (pov: behind the raked windscreen)
  }
};
VEHICLE_SPECS.car.contact = VEHICLE_SPECS.car.box;
VEHICLE_SPECS.snowcat.contact = VEHICLE_SPECS.snowcat.box;

/** The VW T3's door mirrors, the left one (+x), the right one its mirror image: the housing's middle [x, y, z] in the van's
 *  frame, its width, height and depth, turned `turn` rad so that the glass looks back and a little inwards; the arm
 *  from the door's front lower window corner to it. Read by the body (js/vw-t3.js) and by the view from the seat
 *  (js/cockpit.js). They stand out beyond the collision box. */
export const T3_MIRROR = { at: [1.025, 1.42, 1.74], size: [0.165, 0.22, 0.055], turn: 0.12, arm: [[0.8, 1.285, 1.75], [0.98, 1.36, 1.745]] };

/** The modes the controllers know, in the order of the touch screen's mode buttons */
export const MODES = Object.keys(VEHICLE_SPECS);

/** The camera presets' numbers for a mode that has none of its own (the pedestrian's; js/cameras.js) */
export const CAMERA_DEFAULTS = { lookUpBias: 1.55, lookAhead: 5.2, action: { side: 0.95, back: 2.8 }, pov: { forward: 0.35, eye: 1.68 } };

/** The car's box against the trains, trams and buses (narrower and shorter than the T3's box against the traffic) */
export const RAIL_CAR_CONTACT = { halfW: 0.86, halfL: 2.18 };

/** A traffic car's mass by its body type (js/traffic.js, and the same body worn by the player's car, js/gta-takeover.js) */
export const TRAFFIC_MASS = { suv: 1800, hatch: 1300, sedan: 1600, taxi: 1600, sport: 1650, gt: 1550, truck: 7500, t3: VEHICLE_SPECS.car.box.mass, ...PV5_MASS };
export const TRAFFIC_MASS_DEFAULT = 1600;

/**
 * The player's box against another vehicle in `mode`: the mode's own contact box, else `carBox` (the car, and the
 * modes without one)
 */
export function playerContact(mode, carBox) {
  return (mode !== 'car' && VEHICLE_SPECS[mode]?.contact) || carBox;
}

/** The player's mass in `mode`: the car's body's (`dims`, the body it wears) or the T3's; a mode without one 80 kg */
export function playerMass(mode, dims = null) {
  if (mode === 'car') return dims?.mass ?? VEHICLE_SPECS.car.box.mass;
  return VEHICLE_SPECS[mode]?.contact?.mass ?? VEHICLE_SPECS.person.contact.mass;
}

/**
 * What drives and holds each body (js/vehicle-dynamics.js), in the open world and in the missions:
 *   power: kW at the wheels; pull: the most it pulls off the line, m/s² on the flat; layout: 'rwd' | 'fwd' | 'awd', the axle
 *   that does it; cda: drag area, m²; roll: rolling resistance on asphalt, m/s²; cg: the centre of gravity's height over
 *   the wheelbase (how much a climb or a brake shifts from one axle to the other); regen: m/s² more on the overrun (an electric
 *   motor); offroad: how much better than road tyres its tyres hold off the asphalt.
 *   front: the front axle's share of the weight; tail: how well the rear tyres hold against the front ones (over 1: it pushes
 *   straight on at the limit, under 1: the tail comes first); esp: how firmly the electronics turn it back in a slide, 0 none;
 *   spare: what is left of the driven tyres' hold across with the pedal down (a traction control's); inertia: how unwillingly it
 *   turns (js/vehicle-dynamics.js stepAxles).
 * The mass is the body's own (its box, TRAFFIC_MASS), top speed, brakes, grip and steering its `drive`'s.
 */
export const DYNAMICS = {
  t3: { power: 54, pull: 4.2, layout: 'rwd', cda: 1.15, roll: 0.14, cg: 0.3, front: 0.46, tail: 0.97, esp: 0.1, spare: 0.62, inertia: 1.2 },
  hatch: { power: 62, pull: 4.8, layout: 'fwd', cda: 0.64, roll: 0.12, cg: 0.21, front: 0.61, esp: 0.6 },
  sedan: { power: 105, pull: 5.6, layout: 'fwd', cda: 0.66, roll: 0.12, cg: 0.2, front: 0.59 },
  taxi: { power: 105, pull: 5.6, layout: 'fwd', cda: 0.68, roll: 0.12, cg: 0.2, front: 0.59 },
  police: { power: 165, pull: 6.8, layout: 'awd', cda: 0.72, roll: 0.12, cg: 0.2, offroad: 1.05, front: 0.55, esp: 0.5, tail: 1.03 },
  suv: { power: 140, pull: 6.2, layout: 'awd', cda: 0.85, roll: 0.14, cg: 0.24, offroad: 1.3, front: 0.55 },
  sport: { power: 235, pull: 8.2, layout: 'rwd', cda: 0.62, roll: 0.12, cg: 0.18, offroad: 0.85, front: 0.47, tail: 1, esp: 0.35, spare: 0.6 },
  gt: { power: 320, pull: 9.4, layout: 'awd', cda: 0.62, roll: 0.12, cg: 0.17, offroad: 0.8, front: 0.5, esp: 0.45, spare: 0.7 },
  pv5: { power: 105, pull: 6.0, layout: 'fwd', cda: 0.95, roll: 0.12, cg: 0.19, regen: 0.7, front: 0.52, esp: 0.85 },
  truck: { power: 135, pull: 2.4, layout: 'rwd', cda: 4.6, roll: 0.09, cg: 0.3, front: 0.42, tail: 1.12, esp: 0.8, inertia: 1.5 },
  bus: { power: 230, pull: 1.6, layout: 'rwd', cda: 5.2, roll: 0.08, cg: 0.2, front: 0.36, tail: 1.18, esp: 0.95, inertia: 1.6 },
  plough: { power: 265, pull: 2.2, layout: 'awd', cda: 5.5, roll: 0.1, cg: 0.34, offroad: 1.35, front: 0.5, tail: 1.12, esp: 0.8, inertia: 1.5 },
  // (the missions' own: js/gta-damage.js MISSION_KINDS; the loaded lorries of 18 t, the ambulance, the machines)
  hgv: { power: 260, pull: 1.9, layout: 'rwd', cda: 5.6, roll: 0.09, cg: 0.3, front: 0.36, tail: 1.14, esp: 0.9, inertia: 1.6 },
  ambulance: { power: 140, pull: 4.4, layout: 'rwd', cda: 2.3, roll: 0.13, cg: 0.27, front: 0.44, esp: 0.7 },
  blower: { power: 75, pull: 2.2, layout: 'awd', cda: 4, roll: 0.3, cg: 0.4, offroad: 1.7, front: 0.5, tail: 1.15, esp: 0.9 },
  mower: { power: 20, pull: 3, layout: 'rwd', cda: 1, roll: 0.25, cg: 0.35, offroad: 2.4, front: 0.5, tail: 1.15, esp: 1 }, // (turf tyres: it turns on the spot, nearly)
  resurfacer: { power: 55, pull: 2.4, layout: 'awd', cda: 3, roll: 0.25, cg: 0.35, offroad: 2.6, front: 0.5, tail: 1.15, esp: 1 }, // (studded tyres)
  quad: { power: 24, pull: 5.4, layout: 'awd', cda: 0.75, roll: 0.3, cg: 0.4, lean: 0.3, offroad: 1.45, front: 0.5, tail: 1.02, esp: 0.3, spare: 0.72, inertia: 1.2 },
  // (the rider's legs, a strong one's; the cargo bike's motor helps up to 25 km/h: assist)
  cyclist: { power: 1, pull: 3, layout: 'rwd', cda: 0.36, roll: 0.06, cg: 0.6, offroad: 1.2, mass: 95 },
  mtb: { power: 1, pull: 3, layout: 'rwd', cda: 0.42, roll: 0.08, cg: 0.6, offroad: 1.5, mass: 95 },
  cargobike: { power: 0.45, pull: 2.4, layout: 'rwd', cda: 0.5, roll: 0.08, cg: 0.4, mass: 140, assist: { power: 0.45, to: 7 } }
};
/** The entry of DYNAMICS for a body of the car's (js/gta-takeover.js): its kind, a PV5 of any variant 'pv5' */
export const dynamicsKind = (kind) => (DYNAMICS[kind] ? kind : /^pv5/.test(kind || '') ? 'pv5' : 'sedan');
