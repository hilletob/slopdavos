import { IntMap } from './int-map.js';
import * as THREE from 'three/webgpu';
import { uniform, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surfaceHeight, groundHeight, deckHeight, streamAt, ROAD_TOP, SIDEWALK_TOP } from './terrain.js';
import { loadYards, softSnow, standLift } from './drawn-ground.js';
import { isWinter } from './season.js';
import {
  TOWN_BOUNDS,
  getTownBoundsAtZ,
  isTypingInField,
  defaultSpawn,
  waterAt
} from './city-config.js';
import { boreBeam, cityUniforms, createContactShadowMaterial } from './tsl-materials.js';
import {
  buildHelicopterBodyGeometry,
  buildHelicopterMainRotorGeometry,
  buildHelicopterTailRotorGeometry,
  createLoftedHelicopterMaterial,
  H145
} from './actor-models.js';
import { PersonCrowd, PersonRig } from './pedestrians.js';
import { seenFromInside } from './character/in-game.js';
import { upright } from './cockpit-specs.js';
import { BIKES, STAND_LEAN, bikeLamp, createBicycle, seatFor, stepSuspension } from './bicycles.js';
import { RIDER_GRIP, riderShape } from './bike-riders.js';
import { applyFigure, chosenFigure } from './player-figure.js';
import { loadPersonClips } from './person-clips.js';
import { beamOnSnow, createVehicleHeadlight, placeVehicleHeadlight } from './vehicle-lights.js';
import { QUALITY } from './quality.js';
import { FRAME } from './davos-frame.js';
import { airObstacleContact } from './air-obstacle-field.js';
import { groundBeamsMesh, setPlayerBeam } from './ground-beams.js';
import { T3, createVwT3Van } from './vw-t3.js';
import { buildSnowcatModel, SNOWCAT_MODEL, BEACON_REV_PER_S, TILLER_RAISED, ARM } from './snowcat.js';
import { stepSetter } from './track-setter.js';
import { inPointRing as pointInRing } from './ring.js';
import { VEHICLE_SPECS, playerMass, DYNAMICS } from './vehicle-specs.js';
import { inLake, lakeFrozen } from './davos-lake.js';
import { stepSpeed, gripFor, crossPull, takeOff, stepTip, tipHeight, tipKickOf, blowOver, digIn, swayed, stepAxles, casterAngle, AXLES, HOP, DRY_ROAD } from './vehicle-dynamics.js';

// js/controllers.js
// Sculpted, non-blocky GTA 6-style 3D models, animations, and physics controllers
// for Third-Person Navigation:
// 1. Person (Skinned Pedestrian: planted-footstep IK walk/run/jump, see pedestrians.js)
// 2. Car (VW T3 Transporter / Caravelle bus, royal blue with a white roof, see vw-t3.js)
// 3. Cyclist (a trekking e-bike, js/bicycles.js; the missions' mountain bike, whatever bike was taken: setBikeKind)
// 4. Cargo Bike (the long john of js/bicycles.js)
// 5. Helicopter (Rega rescue helicopter, Airbus H145 D3)
// 6. Pistenfahrzeug (snow groomer: tracks, front blade, rear tiller; tank steering, climbs off-road up to ~45°)

// Spawn on 5th Ave at 37th St, facing south down the avenue toward the Empire State Building (34th St)
const SPAWN_Z = defaultSpawn?.z ?? 0;
const SPAWN_X = defaultSpawn?.x ?? 0;
const SPAWN_HEADING = defaultSpawn?.heading ?? 0;
function spawnPosition(lateral, forward, y) {
  const sn = Math.sin(SPAWN_HEADING), cs = Math.cos(SPAWN_HEADING);
  return new THREE.Vector3(SPAWN_X + lateral * cs + forward * sn, y, SPAWN_Z - lateral * sn + forward * cs);
}
// The player's car before it is first driven: put away (js/gta.js), nominally on the Dischmastrasse in Davos Dorf, ~35 m
// before its junction with the Talstrasse, in the right-hand lane facing the junction (the street's centreline runs (684.4, -1161.7) -> (671.2, -1162.5) there)
const CAR_HOME = (() => {
  const dx = 671.2 - 684.4, dz = -1162.5 + 1161.7, len = Math.hypot(dx, dz), tx = dx / len, tz = dz / len;
  const cx = 684.4 + tx * 6, cz = -1161.7 + tz * 6; // on the centreline
  return { x: cx - tz * 1.8, z: cz + tx * 1.8, heading: Math.atan2(tx, tz) }; // 1.8 m to the right of it
})();
// Where the other players wait on a first visit (world frame, heading = atan2(dx, dz); main.js sets them onto the
// relief, SAVE_VERSION 7):
// - the pedestrian on the forecourt north-west of the Eisstadion (Vaillant Arena, LV95 2782255/1185816), facing its
//   WNW gable (js/landmark-buildings-data.js EISSTADION.outline)
const PERSON_START = { x: -312, z: -352, heading: 1.136 };
// - the cyclist on the Talstrasse in Davos Dorf beside the Seehof Seeli (OSM natural=water, DAVOS_DATA.water), riding
//   towards Davos Platz and the Jakobshorn down the valley: the Talstrasse is one-way the other way (towards Dorf,
//   OSM w1512988904 oneway=yes), its left lane the buses' and the cyclists' contraflow lane (bus:lanes:backward,
//   oneway:bicycle=no), 1.6 m west of the centreline (784.6, -1422)
const CYCLIST_START = { x: 782.9, z: -1422.3, heading: -0.15 };
// - the Rega H145 hovering 80 m north-west of the Jakobshornbahn's valley station (-544, 457), 40 m over the ground,
//   its nose towards the station
const HELI_START = { x: -601, z: 400, heading: Math.PI / 4, agl: 40 };
// - the snow groomer on the Bündawiese in Davos Dorf, 10 m off the "City-Trail Davos" cross-country track
//   (DAVOS_DATA.loipen, (815.6, -1024.4) -> (947.5, -1067.9)) and well clear of the Bündastrasse, lined up with the track
const SNOWCAT_START = { x: 900, z: -1062, heading: 1.889 };
export const PLAYER_STARTS = { person: PERSON_START, cyclist: CYCLIST_START, car: CAR_HOME, helicopter: HELI_START, snowcat: SNOWCAT_START };
const groundCollider = { type: 'ground' };
const airObstacleCollider = { type: 'air-obstacle' }; // a mast, a conductor or a cable (js/air-obstacle-field.js)

// The turn input every driver reads (this.steer, -1..1, + left): the keys are on or off, so it eases in like a stick —
// a tap a small correction, a held key full lock after STEER_IN s — and centres within STEER_OUT s; the response curve
// (exponent STEER_CURVE) keeps the first part of a key's or a gamepad's travel fine. The bird's-eye stick steering
// (applyStickSteering) is a control loop of its own and is passed through as it is.
const STEER_IN = 0.35, STEER_OUT = 0.1, STEER_CURVE = 1.5;
const BRAKE_HOLD = 0.8; // s: how long a touch screen's brake, held from the roll, holds the standing vehicle before it backs up
// Walking by the camera's view (a touch screen, _cameraSteered): how fast the camera swings toward the side the stick
// is held to (rad/s at the full stick)
const CAMERA_SWING = 0.9;

// The helicopter's ceiling: 4000 m a.s.l. (over every summit of the map: the Schwarzhorn's 3146 m), and never less
// than HELI_CLEAR m over the ground under it. A ceiling only over the ground below pressed it down by hundreds of metres
// where the valley opens under it (from the Jakobshorn over the Landwasser to the Parsenn)
const HELI_CEILING_Y = 4000 - FRAME.H0, HELI_CLEAR = 420;
const heliCeiling = (ground) => Math.max(HELI_CEILING_Y, ground + HELI_CLEAR);

const CAR_DRIVE = {
  speed: 36, reverseSpeed: 10.5, acceleration: 4.5,
  powerSpeed: 14.5, // Above 52 km/h, engine power limits acceleration.
  rolling: 0.18, drag: 0.0012, coast: 0.6, brake: 9,
  wheelbase: 2.46, grip: 9.5, cornering: 10.5 // Wheelbase (m), tire and steering acceleration limits (m/s²).
};
// Snow groomer: 25 km/h flat out, strong low-speed torque, turns on the spot (tracks driven in opposite directions),
// climbs anything up to ~45° (tan 1) with its speed falling off with the grade
const SNOWCAT_DRIVE = {
  speed: 6.9, reverseSpeed: 3.6, acceleration: 2.4, brake: 5.5, coast: 1.6,
  turnRate: 1.05, maxGrade: 1.0, length: 2.3, track: 1.5 // half length & half track width over which it pitches & rolls (m)
};
// m: how far they sink into snow that gives (the groomer's bars bite in, its belts press the snow down)
const SNOW_SINK = { car: 0.04, cyclist: 0.025, cargobike: 0.025, snowcat: 0.11 };
const SETTER_PLATE_Z = ARM.joint[1]; // m: where its plates lie on the snow
// Night lights of the driven vehicle (only the active one is lit, and only from dusk on; `L` toggles the high beam).
// All are plain unshadowed spots, so they stay clustered (no shader rebuild when toggled) and at most 3 burn at once.
// Beams: intensity (cd-like), reach (m), half-angle & penumbra, downward pitch and toe-out (rad); a decay of 1.6
// instead of 2 stands in for the reflector's hot spot near the cutoff, so a beam carries along the road instead of
// pooling just in front of the bumper.
// VW T3: low beam a wide soft carpet over the road and its verges, brightest ~11 m ahead (two narrow cones of 0.13 rad
// were hidden behind the car itself); high beam lifted to just under the horizon, narrower and far stronger
const CAR_BEAMS = {
  low: { intensity: 310, distance: 75, angle: 0.27, penumbra: 1, pitch: 0.088, toeOut: 0.055, decay: 1.2 },
  high: { intensity: 2600, distance: 150, angle: 0.15, penumbra: 0.6, pitch: 0.012, toeOut: 0.018, decay: 1.6 }
};
// The RhB Capricorn: a lamp either side of the nose, wide and steady; full beam reaches down the line. In front of the nose,
// so that the train's own front does not take the light
const TRAIN_BEAMS = {
  pos: [0.8, 1.45, 0.4],
  low: { intensity: 900, distance: 130, angle: 0.24, penumbra: 1, pitch: 0.05, toeOut: 0.02, decay: 1.25 },
  high: { intensity: 5200, distance: 260, angle: 0.14, penumbra: 0.7, pitch: 0.008, toeOut: 0.008, decay: 1.55 }
};
// Snow groomer: a wide flood from the roof LED bar onto the piste ahead plus the headlamps (one spot centred between
// the two lamps in the nose, as bright as both); full beam lifts and narrows the headlamps into long-range driving
// lamps and lets the flood reach further. Positions as in js/snowcat.js.
const SNOWCAT_BEAMS = {
  flood: {
    pos: SNOWCAT_MODEL.flood,
    low: { intensity: 520, distance: 45, angle: 0.6, penumbra: 0.75, pitch: 0.16, toeOut: 0, decay: 1.6 },
    high: { intensity: 700, distance: 60, angle: 0.6, penumbra: 0.75, pitch: 0.13, toeOut: 0, decay: 1.6 }
  },
  head: {
    pos: SNOWCAT_MODEL.head,
    low: { intensity: 1300, distance: 60, angle: 0.26, penumbra: 0.75, pitch: 0.07, toeOut: 0, decay: 1.6 },
    high: { intensity: 4800, distance: 150, angle: 0.16, penumbra: 0.6, pitch: 0.02, toeOut: 0, decay: 1.6 }
  }
};
// Its rotating beacon (K): an orange beam turning with the reflector, slightly down onto the snow around it. Only lit
// while driven at night, as the third and last spot (unshadowed like the others); by day and parked the dome and its
// glow sprite do the flashing.
const SNOWCAT_BEACON = {
  pos: SNOWCAT_MODEL.beacon, color: 0xff7a14,
  low: { intensity: 420, distance: 40, angle: 0.34, penumbra: 0.5, pitch: 0.26, toeOut: 0, decay: 1.6 }
};
// Rega H145 landing light under the nose, angled forward and down; its intensity follows the height above ground so the
// pool on the snow keeps a steady brightness (illuminance ~ I / d²) from a hover in the village to 300 m up.
// Full beam: the searchlight, narrower, brighter and with a longer reach
const HELI_LANDING_LIGHT = {
  pos: [-0.22, 0.46, 2.5], down: 0.5, angle: 0.36, highAngle: 0.17, penumbra: 0.55,
  illuminance: 12, highIlluminance: 45, distance: 320, highDistance: 560, minRange: 9
};
// Points a vehicle-fixed spot from (x, y, z) along +z, `side` (-1/0/1) toeing it outwards, with beam profile `b`
function aimBeam(spot, x, y, z, side, b) {
  const aim = 10;
  spot.position.set(x, y, z);
  spot.target.position.set(x + side * aim * b.toeOut, y - aim * Math.tan(b.pitch), z + aim);
  spot.angle = b.angle;
  spot.penumbra = b.penumbra;
  spot.distance = b.distance;
  spot.decay = b.decay;
}
// The parked VW T3's box for the other players (its collisionBody below) and the cells of the tree trunks (setTrees)
const PARKED_T3 = VEHICLE_SPECS.car.box;
// The boxes of the GTA mode's parked stand-ins (js/gta.js): the H145's fuselage and skids, a bicycle (js/vehicle-specs.js)
const PARKED_DIMS = {
  car: PARKED_T3,
  snowcat: SNOWCAT_MODEL,
  helicopter: VEHICLE_SPECS.helicopter.box,
  cyclist: VEHICLE_SPECS.cyclist.box
};
const TREE_CELL = 16;
// The lamp posts and sign posts (setKnockablePosts): a vehicle at this speed or more knocks one over, slower it stops
const POST_CELL = 32;
const POST_KNOCK_SPEED = 1.5;
const BICYCLE_DRIVE = {
  speed: 19, reverseSpeed: 4.5, acceleration: 9,
  rolling: 0.08, drag: 0.004, coast: 0.2, brake: 7.5 // Backward input is scaled to 0.6, giving 4.5 m/s² braking.
};

function driveSpeed(speed, throttle, dt, drive) {
  // Turning can project tiny sideways motion back into speed after braking to zero.
  // Treat a crawl as stopped when changing direction, so this cannot hold the brakes forever.
  if (speed * throttle < 0 && Math.abs(speed) < 0.05) speed = 0;
  const braking = speed * throttle < 0;
  const magnitude = Math.abs(speed);
  // Extra resistance on release gives a stronger slowdown while coasting.
  const deceleration = drive.rolling + (!throttle ? drive.coast : braking ? Math.abs(throttle) * drive.brake : 0);
  // Constant rolling resistance and quadratic air drag, without crossing zero or large-dt instability.
  const coasting = Math.max(0, magnitude - deceleration * dt) / (1 + drive.drag * magnitude * dt);
  if (!throttle || braking) return Math.sign(speed) * coasting;

  const limit = throttle < 0 ? drive.reverseSpeed : drive.speed;
  let acceleration = drive.acceleration;
  if (drive.powerSpeed) acceleration *= drive.powerSpeed / Math.max(drive.powerSpeed, magnitude);
  // Collision momentum above the powered limit decays naturally instead of being clamped.
  return Math.sign(throttle) * Math.min(Math.max(limit, coasting), coasting + Math.abs(throttle) * acceleration * dt);
}

// Walking surface for the player's pedestrian (its rig samples it around its feet)
// On foot: how far down the feet follow the ground in one step (m: a kerb, a stair; more is a fall), how long before
// landing a jump may be asked for and how long after an edge it still goes (s)
const WALK = { stepDown: 0.35, jumpBuffer: 0.12, edgeGrace: 0.1 };

const personGround = (controllers, x, z, nearY) => controllers.getGroundHeight(x, z, 'person', nearY);

// (`dims`: the car's box when it wears another body than the T3's, js/gta.js setPlayerCarBody)
function collisionBody(mode, radius, heading, margin = 0, dims = null) {
  const car = mode === 'car';
  const cargoBike = mode === 'cargobike';
  const snowcat = mode === 'snowcat';
  const oriented = car || cargoBike || snowcat;
  const sin = Math.sin(heading), cos = Math.cos(heading);
  // (the oriented vehicles' boxes: js/vehicle-specs.js; the car's the body it wears, or the T3's)
  const box = oriented ? VEHICLE_SPECS[mode].box : null;
  const hx = (car ? dims?.halfW ?? box.halfW : oriented ? box.halfW : radius) + margin;
  const hz = (car ? dims?.halfL ?? box.halfL : oriented ? box.halfL : radius) + margin;
  return {
    car, oriented, sin, cos, hx, hz, radius: radius + margin,
    extX: oriented ? Math.abs(cos) * hx + Math.abs(sin) * hz : radius + margin,
    extZ: oriented ? Math.abs(sin) * hx + Math.abs(cos) * hz : radius + margin,
    bottom: mode === 'helicopter' ? -0.25 : 0,
    top: mode === 'helicopter' ? 3.2 : car ? dims?.top ?? box.top : snowcat ? box.top : 1.9
  };
}

// Is (x, z) within the ring [{ x, z }] (even-odd rule)

// Shared by movement and teleport clearance. World bounds reject distant boxes cheaply; the narrow phase
// uses a circle for walking/cycling/flying and all four separating axes for an oriented car rectangle.
function buildingContact(c, x, y, z, body, contact) {
  if (y + body.bottom >= c.maxY || y + body.top <= (c.minY ?? 0)) return false;
  if (x + body.extX <= c.minX || x - body.extX >= c.maxX || z + body.extZ <= c.minZ || z - body.extZ >= c.maxZ) return false;
  const o = c.obb;
  const cs = o ? o.cs : 1, sn = o ? o.sn : 0;
  const hx = o ? o.hx : (c.maxX - c.minX) * 0.5;
  const hz = o ? o.hz : (c.maxZ - c.minZ) * 0.5;
  const dx = x - (o ? o.cx : (c.minX + c.maxX) * 0.5);
  const dz = z - (o ? o.cz : (c.minZ + c.maxZ) * 0.5);
  const lx = dx * cs - dz * sn, lz = dx * sn + dz * cs;
  let nx = 0, nz = 0, depth = Infinity;
  if (body.oriented) {
    const ls = body.sin * cs - body.cos * sn, lc = body.sin * sn + body.cos * cs;
    for (let axis = 0; axis < 4; axis++) {
      const ax = axis === 0 ? 1 : axis === 1 ? 0 : axis === 2 ? lc : ls;
      const az = axis === 0 ? 0 : axis === 1 ? 1 : axis === 2 ? -ls : lc;
      const distance = lx * ax + lz * az;
      const overlap = hx * Math.abs(ax) + hz * Math.abs(az)
        + body.hx * Math.abs(ax * lc - az * ls) + body.hz * Math.abs(ax * ls + az * lc) - Math.abs(distance);
      if (overlap <= 0) return false;
      if (overlap < depth) {
        depth = overlap;
        const sign = distance <= 0 ? -1 : 1;
        nx = ax * sign; nz = az * sign;
      }
    }
  } else {
    const qx = lx - Math.max(-hx, Math.min(hx, lx));
    const qz = lz - Math.max(-hz, Math.min(hz, lz));
    const distance = Math.hypot(qx, qz);
    if (distance >= body.radius) return false;
    if (distance > 0) {
      nx = qx / distance; nz = qz / distance;
      depth = body.radius - distance;
    } else if (hx - Math.abs(lx) <= hz - Math.abs(lz)) {
      nx = lx <= 0 ? -1 : 1;
      depth = hx - Math.abs(lx) + body.radius;
    } else {
      nz = lz <= 0 ? -1 : 1;
      depth = hz - Math.abs(lz) + body.radius;
    }
  }
  if (contact) {
    contact.nx = nx * cs + nz * sn;
    contact.nz = -nx * sn + nz * cs;
    contact.depth = depth;
  }
  return true;
}

class ThirdPersonControllerManager {
  constructor(scene, colliders = []) {
    this.scene = scene;
    this.colliders = colliders;
    this._colliderCells = null; // built on first use, see nearColliders()
    this.buildingInteriors = []; // the buildings' floor plans (setBuildingInteriors)
    this._interiorCells = null; // built on first use, see insideBuilding()
    this.highBeam = false; // L: high beam / searchlight of the driven vehicle
    // (the mobile profile's stand-in for the vehicles' beams, js/ground-beams.js: in the scene from the start, so that the
    // loading screen compiles its one pipeline)
    if (!QUALITY.clusteredLighting) scene.add(groundBeamsMesh());
    this.activeMode = 'car'; // 'person' | 'car' | 'cyclist' | 'cargobike' | 'helicopter' | 'snowcat' | 'rhb' | 'lift'
    this.railway = null; // js/rhb.js, for the rhb mode (setRailway)
    this.rhbPassenger = null; // the train the player rides in as a passenger (the rhb mode without the controls, js/gta.js)
    this.lifts = null; // js/lift-rides.js, for the lift mode (setLifts), and what draws the figure in the seat (js/lift-figure.js)
    this.liftPoser = null;
    // The GTA mode (js/gta.js): parked vehicles look parked (no rider on the bike, the rotor at rest) and the parked
    // instances of the depots (js/vehicle-depots.js: { type, x, y, z, heading }) are solid like the parked T3
    this.gtaParkedLook = false;
    this.parkedVehicles = [];
    // A mission's own movement for the pedestrian (js/missions-snow.js: skis, a snowboard): (dt, manager) => void,
    // called instead of updatePerson while set; null: walking as ever
    this.personDriver = null;
    // A mission's floor over water (js/missions-rink.js: the Seehof Seeli frozen): (x, z) => its height, or NaN where there
    // is none. Where it answers, the water does not stop anyone and the ground is that height; null: none
    this.groundPatch = null;
    this.trailGround = null; // (the same for the built bike trail in the open world, js/flow-trail-world.js: NaN beside it)
    this._modeListeners = new Set();

    this.keys = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      up: false,
      down: false
    };

    this.entities = {
      person: this.createPersonEntity(),
      car: this.createCarEntity(),
      cyclist: this.createCyclistEntity(),
      cargobike: this.createCargoBikeEntity(),
      helicopter: this.createHelicopterEntity(),
      snowcat: this.createSnowcatEntity(),
      rhb: this.createRhBEntity(),
      lift: this.createLiftEntity()
    };
    // The player's figure (js/player-figure.js): the chosen Rocketbox person on foot and on the bikes, once it has loaded
    this.figure = applyFigure(this, chosenFigure()).catch((e) => console.warn('[player-figure]', e));

    Object.values(this.entities).forEach((ent) => {
      if (ent.mesh) {
        ent.mesh.traverse((child) => {
          if (
            child.isMesh &&
            !child.material?.isMeshBasicNodeMaterial &&
            child.material?.type !== 'MeshBasicNodeMaterial' &&
            !child.material?.transparent
          ) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
      }
    });

    this.bindKeyboard();
  }

  setCollisionListener(listener) {
    this._collisionListener = typeof listener === 'function' ? listener : null;
    this._collisionEvent ??= { a: null, b: null, kind: '', x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, speed: 0 };
  }

  // Reuse one synchronous event; consumers must copy retained fields. Normal points from b toward a.
  // `onImpact` (js/gta.js: the vehicles' damage) hears of it whether there is sound or not; `mass`: what was hit, kg
  // (Infinity: it does not give way)
  reportCollision(a, b, kind, x, y, z, nx, ny, nz, speed, mass = Infinity) {
    if (speed > 0.5) this.onImpact?.(a, kind, x, z, nx, nz, speed, mass, b);
    if (!this._collisionListener || speed <= 0.5) return;
    const event = this._collisionEvent;
    event.a = a; event.b = b; event.kind = kind;
    event.x = x; event.y = y; event.z = z;
    event.nx = nx; event.ny = ny; event.nz = nz; event.speed = speed;
    this._collisionListener(event);
  }

  bindKeyboard() {
    const bindings = {
      forward: ['KeyW', 'ArrowUp'],
      backward: ['KeyS', 'ArrowDown'],
      left: ['KeyA', 'ArrowLeft'],
      right: ['KeyD', 'ArrowRight'],
      up: ['Space', 'KeyE'],
      down: ['KeyQ', 'KeyC']
    };
    const actionsByCode = new Map(Object.entries(bindings).flatMap(([action, codes]) => codes.map((code) => [code, action])));
    this._pressedCodes = new Set();
    this._keyboardKeys = {};
    this._touchKeys = {};
    this._gamepadKeys = {};
    this.directionalSteering = false;
    // On foot with the chase camera, the touch stick points where to walk on the screen (see cameraFrame below)
    this.cameraSteering = false;
    this.cameraFrame = null;
    this.touchSteered = false; // (the touch stick has walked the figure by the camera: js/cameras.js looks along its view from then on)
    this._brakeHeld = false; this._brake = null; this._gasHeld = false; this._pedalKeys = {}; // (a touch screen's pedals: setGas, setBrake)
    this.pedalStill = false; this.onPedalChange = null; // (the vehicle stands: the brake pedal would back up; js/main.js relabels it)
    this._stickDirections = { touch: null, gamepad: null };
    this.steer = 0; this._steerStick = 0;

    // (the van's indicators, the high beam, the groomer's beacon and tiller are actions of js/actions.js, bound in
    // js/main.js: the register's keyboard calls toggleIndicator / toggleHighBeam / toggleBeacon / toggleTiller)
    const onKey = (e, isDown) => {
      const action = actionsByCode.get(e.code);
      if (!action || (isDown && isTypingInField(e))) return;
      if (isDown) this._pressedCodes.add(e.code);
      else this._pressedCodes.delete(e.code);
      // Releasing one binding must not cancel another key held for the same action.
      this._keyboardKeys[action] = bindings[action].some((code) => this._pressedCodes.has(code));
      this._blendInput(action);
    };

    window.addEventListener('keydown', (e) => onKey(e, true));
    window.addEventListener('keyup', (e) => onKey(e, false));
    window.addEventListener('blur', () => this.resetInput());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.resetInput();
    });
  }

  // Indicators of the player's van (Q left, E right, X hazard): 'left' | 'right' | 'hazard' toggles; a turn signal cancels itself once the wheel
  // has turned that way and comes back to straight, like the stalk on a real steering column
  toggleIndicator(side) {
    const car = this.entities.car;
    if (!car) return;
    car.indicator = car.indicator === side ? null : side;
    car.indicatorTurned = false;
    car.indicatorPhase = 0;
  }

  // L: high beam of the van, the snow groomer and the helicopter's searchlight (kept when switching vehicles)
  toggleHighBeam() {
    this.highBeam = !this.highBeam;
    return this.highBeam;
  }

  // K: the snow groomer's orange rotating beacon on/off (it stays as left when the player gets out)
  toggleBeacon() {
    const cat = this.entities.snowcat;
    if (!cat) return false;
    cat.beaconOn = !cat.beaconOn;
    return cat.beaconOn;
  }

  // F: the snow groomer's tiller: lowered (grooming) or raised (driving on a road); it swings over ~1.5 s. The track
  // setter rides on it: raising the tiller folds the plates up too
  toggleTiller() {
    const cat = this.entities.snowcat;
    if (!cat) return false;
    cat.tillerRaised = !cat.tillerRaised;
    if (cat.tillerRaised) cat.setterDown = false;
    return cat.tillerRaised;
  }

  // T: its classic track setter (js/track-setter.js): lowered it presses two classic tracks into the groomed snow, which
  // needs the tiller down as well
  toggleSetter() {
    const cat = this.entities.snowcat;
    if (!cat) return false;
    cat.setterDown = !cat.setterDown;
    if (cat.setterDown) cat.tillerRaised = false;
    return cat.setterDown;
  }

  _blendInput(action) {
    const keyboard = this._keyboardKeys[action] || false;
    const touch = this._touchKeys[action] || false;
    const gamepad = this._gamepadKeys[action] || false;
    // (the brake button held: it says what drives and what brakes, whatever the stick asks for)
    if (this._brake && Object.hasOwn(this._brake, action)) { this.keys[action] = this._brake[action] || false; return; }
    const pedal = this._pedalKeys?.[action] || false; // (a touch screen's gas pedal)
    const strength = Math.max(keyboard, touch, gamepad, pedal);
    // Preserve digital button values while allowing either analog source to be strongest.
    this.keys[action] = keyboard === true || touch === true || gamepad === true ? true : strength || false;
  }

  _setAnalogInput(source, action, value) {
    if (!Object.hasOwn(this.keys, action)) return;
    const strength = Number(value);
    source[action] = typeof value === 'boolean' ? value : Number.isFinite(strength) ? Math.max(0, Math.min(1, strength)) : 0;
    this._blendInput(action);
  }

  // The bird's-eye camera's stick steering (js/cameras.js 'topdown', north up on the screen): a stick pushed toward a
  // point of the screen turns the player that way and moves it. js/main.js switches it with the camera, the stick of
  // js/touch-controls.js and the gamepad's left stick hand over their direction (x right, y down, strength 0..1; null
  // lets go), and every frame turns it into the turn & drive inputs of that source (applyStickSteering).
  setDirectionalSteering(on) {
    on = !!on;
    if (!!this._northUp === on) return;
    this.directionalSteering = on;
    for (const source of ['touch', 'gamepad']) if (this._stickDirections[source]) this._dropStick(source);
  }

  // Walking by the camera's view (a touch screen, js/touch-controls.js): on foot behind the chase camera the stick pushed
  // up walks away from the camera, pushed to a side walks to that side of the screen, pulled down comes toward the
  // camera; the figure turns that way at once and the camera keeps its view meanwhile. js/main.js hands over the
  // camera as `cameraFrame`: { active() (the chase camera is on), yaw() (the heading the camera looks along), turn(d)
  // (turns the camera's view by d against the figure) }. Not where a mission moves the figure itself (personDriver:
  // skis, a board) or under the bird's-eye camera (directionalSteering: north up).
  /** Is the stick a direction on the map (the bird's-eye camera)? Not where a mission moves the figure itself: there it stays left and
   *  right, ahead and back, under that camera too */
  get directionalSteering() { return !!this._northUp && !(this.activeMode === 'person' && !!this.personDriver); }
  set directionalSteering(on) { this._northUp = !!on; }

  _cameraSteered() {
    const frame = this.cameraFrame;
    return !this.directionalSteering && this.activeMode === 'person' && !this.personDriver && !!frame && !!frame.active();
  }

  // A touch screen's pedals (the actions 'gas' and 'brake', js/main.js): in a wheeled vehicle the stick only steers
  // and the two buttons drive. The gas is the throttle. The brake, pressed while rolling, brakes to a stand, whichever
  // way the vehicle rolls and whatever else asks for throttle, holds it for BRAKE_HOLD s and then backs up, as S does on
  // the keyboard; pressed while standing, it backs up at once (brakeReverses says which it does now: the button's label).
  setGas(on) {
    this._gasHeld = !!on;
    this._syncPedals();
  }

  setBrake(on) {
    on = !!on;
    if (on && !this._brakeHeld) { this._brakeBacks = this.brakeReverses(); this._stoodFor = 0; }
    this._brakeHeld = on;
    this._syncPedals();
  }

  /** Whether the brake pedal backs up now (the vehicle stands) instead of braking */
  brakeReverses() {
    if (this._brakeHeld) return !!this._brakeBacks;
    return this._wheeled() && Math.abs(this.getActiveEntity()?.speed || 0) <= (this.pedalStill ? 1 : 0.5);
  }

  _syncPedals(dt = 0) {
    const wheeled = this._wheeled();
    if (this._brakeHeld && wheeled) {
      const speed = this.getActiveEntity()?.speed || 0;
      if (!this._brakeBacks && (this._stoodFor = Math.abs(speed) <= 0.3 ? (this._stoodFor || 0) + dt : 0) > BRAKE_HOLD) { this._brakeBacks = true; this.onPedalChange?.(); }
      this._brake = this._brakeBacks ? { forward: 0, backward: 1 } : { forward: speed < -0.3 ? 1 : 0, backward: speed > 0.3 ? 1 : 0 };
    } else this._brake = null;
    this._pedalKeys = this._gasHeld && wheeled ? { forward: 1 } : {};
    this._blendInput('forward'); this._blendInput('backward');
  }

  // (a car, the groomer, a bike: what brakes when the touch stick is let go)
  _wheeled() { return this.activeMode !== 'person' && this.activeMode !== 'helicopter' && this.activeMode !== 'rhb'; }

  _dropStick(source) {
    this._stickDirections[source] = null;
    const keys = source === 'touch' ? this._touchKeys : this._gamepadKeys;
    for (const action of ['forward', 'backward', 'left', 'right']) this._setAnalogInput(keys, action, 0);
  }

  setStickDirection(source, x, y, strength) {
    if (x !== null && strength > 0) {
      this._stickDirections[source] = { x, y, strength: Math.min(1, strength) };
      return;
    }
    // the touch stick let go in a vehicle: it brakes to a stop (a phone has no brake key; the gamepad's triggers do)
    const current = this._stickDirections[source];
    if (source === 'touch' && current && !current.release && this._wheeled()) this._stickDirections.touch = { release: true };
    else this._dropStick(source);
  }

  applyStickSteering(dt) {
    for (const source of ['touch', 'gamepad']) {
      const dir = this._stickDirections[source];
      if (!dir) continue;
      const keys = source === 'touch' ? this._touchKeys : this._gamepadKeys;
      const set = (action, value) => this._setAnalogInput(keys, action, value);
      const ent = this.getActiveEntity();
      if (dir.release) { // (let go: brake until it stands, then hand the stick back)
        if (this._wheeled() && Math.abs(ent.speed) > 0.3) {
          set('forward', ent.speed < 0 ? 0.6 : 0); set('backward', ent.speed > 0 ? 0.6 : 0); set('left', 0); set('right', 0);
        } else this._dropStick(source);
        continue;
      }
      if (this.activeMode === 'rhb') { // (on the rails: up and down the screen are ahead and back)
        set('forward', Math.max(0, -dir.y) * dir.strength); set('backward', Math.max(0, dir.y) * dir.strength);
        set('left', 0); set('right', 0);
        continue;
      }
      // the heading that walks the player toward the stick's point: screen up is north (−z) under the bird's-eye
      // camera, and the way the camera looks behind the figure on foot (cameraSteering)
      const north = this.directionalSteering;
      if (!north && source !== 'touch') continue;
      const target = (north ? Math.PI : this.cameraFrame.yaw()) + Math.atan2(-dir.x, -dir.y);
      let err = target - ent.heading;
      err -= Math.round(err / (Math.PI * 2)) * Math.PI * 2;
      if (this.activeMode === 'person') {
        // a pedestrian faces the way at once (a quick turn instead of the keys' slow one) and sets off as it does
        const step = 14 * dt;
        const turn = Math.max(-step, Math.min(step, err));
        ent.heading += turn;
        // (the camera keeps its view while the figure turns under it, and swings slowly toward the side the figure
        // walks to, so a stick held aslant walks a bend instead of off the picture)
        if (!north) { this.touchSteered = true; this.cameraFrame.turn(-turn - dir.x * dir.strength * CAMERA_SWING * dt); }
        set('left', 0); set('right', 0);
        set('forward', dir.strength * Math.max(0, Math.min(1, (Math.cos(err) + 0.3) / 1.3)));
        set('backward', 0);
      } else if (this.activeMode !== 'helicopter' && Math.abs(err) > 1.9) {
        // pointed back against the way it faces: brake, and once it stands back up with the tail turning toward
        // that way (backing up, the steering turns the body the other way round)
        // (the groomer turns on the spot instead: its tracks)
        const moving = ent.speed > 0.5;
        if (this.activeMode === 'snowcat') {
          const steer = moving ? 0 : Math.sign(err);
          set('left', Math.max(0, steer)); set('right', Math.max(0, -steer));
          set('forward', 0); set('backward', moving ? dir.strength : 0);
          continue;
        }
        let rear = err - Math.PI;
        rear -= Math.round(rear / (Math.PI * 2)) * Math.PI * 2;
        const steer = moving ? 0 : Math.max(-1, Math.min(1, -rear * 1.8));
        set('left', Math.max(0, steer)); set('right', Math.max(0, -steer));
        set('forward', 0); set('backward', dir.strength);
      } else {
        // vehicles steer toward it and drive on; rolling backwards, the forward throttle brakes first
        const steer = Math.max(-1, Math.min(1, err * 1.8));
        set('left', Math.max(0, steer)); set('right', Math.max(0, -steer));
        set('forward', dir.strength); set('backward', 0);
      }
    }
  }

  setTouchInput(action, value) {
    this._setAnalogInput(this._touchKeys, action, value);
  }

  setGamepadInput(action, value) {
    this._setAnalogInput(this._gamepadKeys, action, value);
  }

  clearTouchInput() {
    this._stickDirections.touch = null;
    this._touchKeys = {};
    for (const action of Object.keys(this.keys)) this._blendInput(action);
  }

  clearGamepadInput() {
    this._stickDirections.gamepad = null;
    this._gamepadKeys = {};
    for (const action of Object.keys(this.keys)) this._blendInput(action);
  }

  resetInput() {
    this._pressedCodes.clear();
    this._stickDirections = { touch: null, gamepad: null };
    this.handbrakeOn = false; this._brakeHeld = false; this._brake = null; this._gasHeld = false; this._pedalKeys = {};
    this._keyboardKeys = {};
    this._touchKeys = {};
    this._gamepadKeys = {};
    for (const action of Object.keys(this.keys)) this.keys[action] = false;
    this.steer = this._steerStick = 0;
  }

  // this.steer for this frame (see STEER_IN): the keys eased like a stick, a gamepad's or the touch stick's travel as it is;
  // the driver of the mode (one a frame) calls it with the frame's dt and gets it back
  turnInput(dt) {
    const l = this.keys.left, r = this.keys.right;
    const want = Math.max(-1, Math.min(1, (+l || 0) - (+r || 0)));
    if (this.directionalSteering) return (this.steer = this._steerStick = want);
    let cur = this._steerStick;
    // (a stick's travel comes as a number; true is a key, false a key or a stick let go: both back to the centre)
    if (typeof l !== 'number' && typeof r !== 'number') {
      const out = Math.abs(want) > Math.abs(cur) && Math.sign(want) !== -Math.sign(cur);
      const rate = Math.max(0, dt) / (out ? STEER_IN : STEER_OUT);
      cur += Math.max(-rate, Math.min(rate, want - cur));
    } else cur = want;
    this._steerStick = cur;
    return (this.steer = Math.sign(cur) * Math.abs(cur) ** STEER_CURVE);
  }

  /** The handbrake pulled or let go (js/main.js's action: Space, the pad's B, the touch button) */
  setHandbrake(on) { this.handbrakeOn = !!on; }
  /** Does the car have one now: with the open world's forces, or on a mission's own tyres that turn on two axles */
  hasHandbrake() { return !!this.freePhysics?.() || !!this.entities.car.drive?.axles; }

  // The RhB trains (js/rhb.js buildRhB): in the rhb mode the player drives one of them
  setRailway(railway) {
    this.railway = railway;
  }

  // The lifts (js/lift-rides.js createLiftRides): in the lift mode the player sits in a chair or stands in a cabin, no
  // controls. `poser` (dt, person, manager) puts the figure there
  setLifts(lifts, poser = null) {
    this.lifts = lifts;
    this.liftPoser = poser;
  }

  // `passenger`: a train of js/rhb.js to ride in (the rhb mode without the controls); `train`: the train to drive
  // (otherwise the first one on the map)
  setMode(mode, { passenger = null, train = null } = {}) {
    if (!this.entities[mode]) return;
    const prev = this.activeMode;
    if (mode === 'lift' && !this.lifts?.riding) return; // (js/gta.js boards first)
    if (prev === 'lift' && mode !== 'lift') this.lifts?.leave(); // (a mission's start, a teleport: the chair goes on without)
    if (mode === 'rhb') {
      if (passenger) {
        if (prev === 'rhb' && !this.rhbPassenger) this.railway?.takeOver(false);
        if (!this.railway?.board?.(passenger)) return; // (no such train on the map)
        this.rhbPassenger = passenger;
      } else if (prev === 'rhb' && !train) {
        // already on a train (driving it, or riding along: a mode button pressed again changes nothing)
      } else {
        if (this.rhbPassenger) { this.railway?.board?.(null); this.rhbPassenger = null; }
        if (!this.railway?.takeOver(true, train)) return; // no train to take over
      }
    }
    if (prev === 'rhb' && mode !== 'rhb') {
      if (this.rhbPassenger) this.railway?.board?.(null);
      else this.railway?.takeOver(false);
      this.rhbPassenger = null;
    }
    if (this.entities.rhb) this.entities.rhb.label = this.rhbPassenger ? 'RhB · Passenger' : 'RhB';
    this.activeMode = mode;
    if (mode === 'rhb') this.updateRhB(0);
    if (mode === 'lift') this.updateLift(0);
    const car = this.entities.car;
    if (mode !== 'car' && car?.carState) Object.assign(car.carState.value, { x: 0, y: 0, z: 0, w: 0 });
    if (prev !== mode) for (const fn of this._modeListeners || []) fn(prev, mode);
  }

  // Called with (previous, next) after every change of the active mode (from the mode bar, a mission, getting in)
  onModeChange(fn) {
    (this._modeListeners ??= new Set()).add(fn);
    return () => this._modeListeners.delete(fn);
  }

  // A player model out of the world (the GTA mode: the pedestrian while it sits in a vehicle, a vehicle whose parked
  // stand-in is a lighter copy, js/gta.js); hidden ones are not solid either (dynamicColliders, snowcatTrafficBody)
  setEntityHidden(mode, hidden) {
    const e = this.entities[mode];
    if (!e) return;
    e.hidden = !!hidden;
    e.mesh.visible = !hidden;
    if (e.helmet) e.helmet.visible = !hidden;
  }

  // Is the spot free for a player of `mode` (no building, wall, parked vehicle or post, not in unbridged water)?
  // js/gta.js asks it where the pedestrian steps out of a vehicle.
  isSpotClear(mode, x, z, heading = 0) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
    if (mode !== 'helicopter' && this.isUnbridgedWater(x, z)) return false;
    if (mode !== 'helicopter' && this.insideBuilding(x, z, this.getGroundHeight(x, z, mode))) return false;
    const radius = mode === 'person' ? 0.48 : 0.65;
    const body = collisionBody(mode, radius, heading, 0.15, this.entities[mode]?.dims);
    const y = this.getGroundHeight(x, z, mode);
    const reach = Math.max(body.extX, body.extZ) + 1;
    for (const c of this.nearColliders(x, z, reach)) if (buildingContact(c, x, y, z, body)) return false;
    for (const c of this.dynamicColliders(this.entities[mode], x, z, reach)) if (buildingContact(c, x, y, z, body)) return false;
    return true;
  }

  getActiveEntity() {
    return this.entities[this.activeMode];
  }

  // The buildings' floor plans (js/buildings.js interiors, lifted onto the terrain: { minX, maxX, minZ, maxZ, minY, maxY,
  // ring: [{ x, z }], holes: [ring], roofAt?: (x, z) => the top of a roof that is not flat there, under maxY }). The
  // wall colliders stop the player at the walls but say nothing about the inside: an arrival inside one (the first
  // start, a teleport, stepping out of a vehicle) would be walled in. So the clearance checks refuse the inside of a
  // building, and the movement puts anyone who ends up inside (a gap between the walls, a save from before the building
  // stood) back outside (keepOutOfBuildings)
  setBuildingInteriors(list) {
    this.buildingInteriors = list || [];
    this._interiorCells = null;
  }

  // The building whose floor plan (x, z) lies in, at height y (null: any height), or null
  insideBuilding(x, z, y = null) {
    if (!this.buildingInteriors?.length) return null;
    const cell = 100;
    if (!this._interiorCells) {
      this._interiorCells = new Map();
      for (const b of this.buildingInteriors) {
        for (let ix = Math.floor(b.minX / cell); ix <= Math.floor(b.maxX / cell); ix++) {
          for (let iz = Math.floor(b.minZ / cell); iz <= Math.floor(b.maxZ / cell); iz++) {
            const key = ix * 100003 + iz;
            let list = this._interiorCells.get(key);
            if (!list) this._interiorCells.set(key, (list = []));
            list.push(b);
          }
        }
      }
    }
    const list = this._interiorCells.get(Math.floor(x / cell) * 100003 + Math.floor(z / cell));
    if (!list) return null;
    for (const b of list) {
      if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) continue;
      if (y !== null && (y + 1.9 <= (b.minY ?? -Infinity) || y >= b.maxY)) continue;
      if (!pointInRing(b.ring, x, z)) continue;
      if (b.holes && b.holes.some((h) => pointInRing(h, x, z))) continue;
      // (a roof that is not flat says how high it is at (x, z): `roofAt`, js/landmark-buildings.js' Eisstadion)
      if (y !== null && b.roofAt && y >= b.roofAt(x, z)) continue;
      return b;
    }
    return null;
  }

  // A player of `radius` who is inside a building is set outside it: across the nearest stretch of its outline (the
  // walls are 0.44 m thick), clear of any neighbour sharing that wall. True when it moved
  keepOutOfBuildings(pos, radius) {
    const b = this.insideBuilding(pos.x, pos.z, pos.y);
    if (!b) return false;
    const clearance = radius + 0.6;
    const exits = [];
    for (const ring of [b.ring, ...(b.holes || [])]) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const a = ring[j], c = ring[i];
        const dx = c.x - a.x, dz = c.z - a.z, L2 = dx * dx + dz * dz;
        if (L2 < 1e-6) continue;
        const t = Math.max(0, Math.min(1, ((pos.x - a.x) * dx + (pos.z - a.z) * dz) / L2));
        const qx = a.x + t * dx, qz = a.z + t * dz;
        // Away from the inside: along the line from the player to the outline, or the edge's normal from on the line
        let ox = qx - pos.x, oz = qz - pos.z, d = Math.hypot(ox, oz);
        if (d < 1e-3) {
          const L = Math.sqrt(L2);
          ox = dz / L; oz = -dx / L; d = 0;
          const inward = pointInRing(b.ring, qx + ox * 0.3, qz + oz * 0.3) && !(b.holes || []).some((h) => pointInRing(h, qx + ox * 0.3, qz + oz * 0.3));
          if (inward) { ox = -ox; oz = -oz; }
        } else { ox /= d; oz /= d; }
        exits.push({ d, x: qx + ox * clearance, z: qz + oz * clearance });
      }
    }
    if (!exits.length) return false;
    exits.sort((p, q) => p.d - q.d);
    const exit = exits.find((e) => !this.insideBuilding(e.x, e.z, pos.y)) || exits[0];
    pos.x = exit.x;
    pos.z = exit.z;
    return true;
  }

  teleportActiveTo(x, z, heading = Math.PI, savedAltitude = null) {
    if (this.activeMode === 'lift') this.setMode('person'); // (off the lift, wherever it is)
    const ent = this.getActiveEntity();
    if (this.activeMode === 'rhb') return { x: ent.position.x, z: ent.position.z }; // bound to the rails
    this.resetInput();
    if (!Number.isFinite(heading)) heading = ent.heading;
    const heli = this.activeMode === 'helicopter';
    const ground = surfaceHeight(x, z);
    const altitude = heli ? Math.max(ground + 0.25, Math.min(heliCeiling(ground), savedAltitude ?? Math.max(ground + 92, ent.position.y))) : 0;
    const destination = this.findTeleportPosition(x, z, heading, altitude);
    if (destination) {
      ent.position.x = destination.x;
      ent.position.z = destination.z;
      ent.heading = heading;
      ent.position.y = heli ? altitude : this.getGroundHeight(destination.x, destination.z, this.activeMode, savedAltitude ?? undefined);
    }
    this._settle(this.activeMode, ent);
    return { x: ent.position.x, z: ent.position.z };
  }

  // Sets the player of `mode` down exactly at (x, z) facing `heading`, at rest, without looking for a free spot (the
  // caller has: js/gta.js getting in and out); `y`: its height (else the ground's; the helicopter's skids on it)
  placeEntity(mode, x, z, heading, y = null) {
    const ent = this.entities[mode];
    if (!ent || mode === 'rhb' || mode === 'lift' || !Number.isFinite(x) || !Number.isFinite(z)) return null;
    ent.position.x = x;
    ent.position.z = z;
    if (Number.isFinite(heading)) ent.heading = heading;
    ent.position.y = Number.isFinite(y) ? y : mode === 'helicopter' ? surfaceHeight(x, z) + 0.25 : this.getGroundHeight(x, z, mode);
    this._settle(mode, ent);
    return ent;
  }

  // A player brought to rest where it stands (after a teleport or being set down)
  _settle(mode, ent) {
    const heli = mode === 'helicopter';
    ent.speed = 0;
    if (mode === 'person') {
      ent.verticalVel = 0;
      ent.rig.reset(ent.position.x, ent.position.z, ent.heading, personGround, this);
      ent.crowd.begin();
      ent.crowd.add(ent.rig, 0);
      ent.crowd.end();
    } else if (mode === 'car') {
      ent.prevX = ent.position.x;
      ent.prevZ = ent.position.z;
      ent.vx = ent.vz = ent.angularVel = ent.steerAngle = 0;
      ent.pitchVel = ent.rollVel = ent.heaveY = ent.heaveVel = 0;
      ent.hop = null;
      ent.tip = null;
      ent.chassisPivot.rotation.x = ent.chassisPivot.rotation.z = 0;
      ent.chassisPivot.position.y = 0;
      ent.lastCollisionSpark = null;
      for (const wheel of ent.wheels) if (wheel.isFront) wheel.steerPivot.rotation.y = 0;
      if (ent.carState) Object.assign(ent.carState.value, { x: 0, y: 0, z: 0, w: 0 });
      ent.indicator = null;
    } else if (mode === 'cyclist' || mode === 'cargobike') {
      ent.leanAngle = ent.leanPivot.rotation.z = 0;
      ent.footDown = 0;
      if (ent.frontSteerPivot) ent.frontSteerPivot.rotation.y = 0;
      if (ent.handlebarPivot) ent.handlebarPivot.rotation.y = 0;
      if (ent.bikeFrame) ent.bikeFrame.steerAngle = 0;
    } else if (mode === 'snowcat') {
      ent.slopePitch = ent.slopeRoll = undefined;
    } else if (heli) {
      ent.verticalSpeed = ent.pitchAngle = ent.rollAngle = 0;
      ent.tiltPivot.rotation.x = ent.tiltPivot.rotation.z = 0;
      ent.tiltPivot.position.y = 0;
    }
    ent.mesh.position.copy(ent.position);
    ent.mesh.rotation.y = ent.heading;
  }

  // Find a fully clear arrival before moving the player. Sequential collision pushes can leave a player trapped
  // between overlapping buildings, so test whole candidate footprints instead; retain the old position if none fits.
  findTeleportPosition(x, z, heading, altitude) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    const heli = this.activeMode === 'helicopter';
    const radius = heli ? 4.5 : this.activeMode === 'person' ? 0.48 : 0.65;
    const sinH = Math.sin(heading), cosH = Math.cos(heading);
    const shape = collisionBody(this.activeMode, radius, heading, 0.1, this.getActiveEntity()?.dims);
    const reach = Math.max(shape.extX, shape.extZ);
    const margin = heli ? 6000 : 0;
    const entity = this.getActiveEntity();
    // Conservative body cylinders, including the van's corners, bicycle wheels and helicopter tail/rotor.
    const body = { person: [0.48, 1.9], car: [2.55, 2.0], cyclist: [1.0, 1.9], cargobike: [1.45, 1.9], helicopter: [8.2, 3.4], snowcat: [4.25, 3.3], rhb: [0.1, 0.1], lift: [0.1, 0.1] };
    const others = Object.values(this.entities).filter(e => e !== entity).map(e => ({
      x: e.position.x, z: e.position.z, radius: body[e.type][0],
      bottom: e.position.y - (e.type === 'helicopter' ? 0.7 : 0), top: e.position.y + body[e.type][1]
    }));
    const cameraBack = Math.cos(0.09) * entity.chaseDistance;
    const cameraUp = entity.chaseHeight + Math.sin(0.09) * entity.chaseDistance * 0.85;
    const clampPoint = (px, pz) => {
      pz = Math.max(TOWN_BOUNDS.minZ + (heli ? -6000 : 30), Math.min(TOWN_BOUNDS.maxZ + margin, pz));
      px = Math.max(TOWN_BOUNDS.minX - margin, Math.min(TOWN_BOUNDS.maxX + margin, px));
      if (!heli && getTownBoundsAtZ) {
        const shore = getTownBoundsAtZ(pz);
        const west = shore.westX + 8, east = shore.eastX - 8;
        if (west > east) return null;
        px = Math.max(west, Math.min(east, px));
      }
      return { x: px, z: pz };
    };
    const clear = (p) => {
      if (!p) return false;
      if (!heli && this.isUnbridgedWater(p.x, p.z)) return false;
      const baseY = heli ? altitude : this.getGroundHeight(p.x, p.z, this.activeMode);
      if (!heli && this.insideBuilding(p.x, p.z, baseY)) return false;
      // Keep other player models out of both the arrival and its default chase view. A corridor also prevents a
      // parked car between camera and character from hiding the character even when the camera itself is outside it.
      const viewTop = baseY + Math.max(body[entity.type][1], cameraUp);
      for (const other of others) {
        if (other.bottom > viewTop + 0.3 || other.top < baseY - (heli ? 0.7 : 0) - 0.3) continue;
        const dx = other.x - p.x, dz = other.z - p.z;
        const back = Math.max(0, Math.min(cameraBack, -dx * sinH - dz * cosH));
        if (Math.hypot(dx + sinH * back, dz + cosH * back) < other.radius + Math.max(body[entity.type][0], 0.5) + 0.1) return false;
      }
      for (const c of this.nearColliders(p.x, p.z, reach)) {
        if (buildingContact(c, p.x, baseY, p.z, shape)) return false;
      }
      // A spot clear of every wall can still be walled in (a closed courtyard, the slot between two neighbours): the
      // player must be able to get away from it on the ground (the helicopter lifts out of anything)
      return heli || this.canWalkAway(p.x, p.z, walkRadius, 40, trapped);
    };
    // (a ground vehicle squeezes through what its width allows; the cells found walled in are shared by the candidates)
    const walkRadius = heli ? 0 : shape.oriented ? Math.min(shape.hx, shape.hz) - 0.1 : radius - 0.08;
    const trapped = new Set();
    const origin = clampPoint(x, z);
    if (clear(origin)) return origin;
    // Four-metre rings cover nearby streets and courtyards, with bounded work even for a click inside a large block.
    const cx = origin ? origin.x : Math.max(TOWN_BOUNDS.minX, Math.min(TOWN_BOUNDS.maxX, x));
    const cz = origin ? origin.z : Math.max(TOWN_BOUNDS.minZ + 30, Math.min(TOWN_BOUNDS.maxZ, z));
    for (let distance = 4; distance <= 256; distance += 4) {
      for (let i = 0; i < 32; i++) {
        const angle = i * Math.PI / 16;
        const p = clampPoint(cx + Math.cos(angle) * distance, cz + Math.sin(angle) * distance);
        if (clear(p)) return p;
      }
    }
    return null;
  }

  // Can a body of `radius` get `range` metres away from (x, z) along the ground? A spot clear of every wall can still
  // be walled in: a courtyard closed on all sides (a hole in a block's floor plan, which is not "inside"), the slot
  // between two neighbours' walls, a yard boxed in by parapets and parked cars. A best-first flood over a half-metre
  // grid, always widening from the cell farthest out: in the open it runs straight out in a few dozen steps, and only
  // an enclosure gets filled (up to `limit` cells; more room than that is no trap). `trapped`: a Set of the grid cells
  // already found walled in, shared by the candidates of one search so that a courtyard is filled only once
  canWalkAway(x, z, radius, range = 40, trapped = null, limit = 12000) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
    const STEP = 0.5;
    const body = { oriented: false, radius, extX: radius, extZ: radius, bottom: 0, top: 1.9 };
    const free = (px, pz) => {
      if (this.isUnbridgedWater(px, pz)) return false;
      const y = this.getGroundHeight(px, pz, 'person');
      if (this.insideBuilding(px, pz, y)) return false;
      for (const c of this.nearColliders(px, pz, radius + 0.5)) if (buildingContact(c, px, y, pz, body)) return false;
      return true;
    };
    // (the cells on a world-aligned grid, so that the candidates of one search share them)
    const key = (ix, iz) => (ix + 1e6) * 2e6 + (iz + 1e6);
    const range2 = (range / STEP) ** 2;
    const ox = x / STEP, oz = z / STEP;
    const seen = new Set(), open = []; // (the cells looked at; those of them a body fits in)
    const heap = []; // [d2, ix, iz], the farthest on top
    const push = (ix, iz) => {
      const k = key(ix, iz);
      if (seen.has(k)) return;
      seen.add(k);
      if (!free(ix * STEP, iz * STEP)) return;
      open.push(k);
      const item = [(ix - ox) ** 2 + (iz - oz) ** 2, ix, iz];
      let i = heap.push(item) - 1;
      while (i > 0) {
        const parent = (i - 1) >> 1;
        if (heap[parent][0] >= item[0]) break;
        heap[i] = heap[parent];
        i = parent;
      }
      heap[i] = item;
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        let i = 0;
        for (;;) {
          const l = 2 * i + 1, r = l + 1;
          let m = i, best = last[0];
          if (l < heap.length && heap[l][0] > best) { m = l; best = heap[l][0]; }
          if (r < heap.length && heap[r][0] > best) m = r;
          if (m === i) break;
          heap[i] = heap[m];
          i = m;
        }
        heap[i] = last;
      }
      return top;
    };
    // Into the flood from the four grid points round (x, z)
    const fx = Math.floor(ox), fz = Math.floor(oz);
    for (const [ix, iz] of [[fx, fz], [fx + 1, fz], [fx, fz + 1], [fx + 1, fz + 1]]) {
      if (trapped?.has(key(ix, iz))) return false;
      push(ix, iz);
    }
    let cells = 0;
    while (heap.length) {
      const [d2, ix, iz] = pop();
      if (d2 >= range2 || ++cells > limit) return true;
      push(ix + 1, iz); push(ix - 1, iz); push(ix, iz + 1); push(ix, iz - 1);
    }
    if (trapped) for (const k of open) trapped.add(k);
    return false;
  }

  // =========================================================================
  // 1. PERSON (SKINNED NYC PEDESTRIAN WITH PLANTED-FOOTSTEP IK GAIT, see pedestrians.js)
  // =========================================================================
  createPersonEntity() {
    const root = new THREE.Group();
    root.name = 'PlayerPerson';

    // One skinned person, posed in world space every frame by its rig (walk, run, turn, jump)
    const crowd = new PersonCrowd(1, { farDistance: Infinity });
    crowd.meshes.forEach((m) => this.scene.add(m));
    const rig = new PersonRig({ seed: 4.2, scale: 1.0, girth: 1.02, hair: 0.18, armSwing: 1.0 });

    // Soft Under-Foot Contact Shadow (AO)
    const shadowGeo = new THREE.PlaneGeometry(0.95, 0.95);
    shadowGeo.rotateX(-Math.PI * 0.5);
    const pedShadow = new THREE.Mesh(shadowGeo, createContactShadowMaterial({ round: true }));
    pedShadow.position.y = 0.02;
    pedShadow.renderOrder = 998;
    root.add(pedShadow);

    this.scene.add(root);

    const ent = {
      type: 'person',
      label: 'Pedestrian',
      mesh: root,
      crowd,
      rig,
      position: new THREE.Vector3(PERSON_START.x, SIDEWALK_TOP, PERSON_START.z),
      heading: PERSON_START.heading,
      speed: 0,
      verticalVel: 0,
      cameraTargetOffset: new THREE.Vector3(0, 1.55, 0),
      chaseDistance: 5.2,
      chaseHeight: 2.0
    };

    // Motion-captured stances while the player stands (js/person-clips.js)
    loadPersonClips().then((lib) => { if (!rig.clips) rig.setClips(lib.idle(rig.female)); }).catch((e) => console.warn(e));
    return ent;
  }

  // =========================================================================
  // 2. CAR (VW T3 TRANSPORTER / CARAVELLE BUS, see vw-t3.js)
  // =========================================================================
  createCarEntity() {
    const root = new THREE.Group();
    root.name = 'PlayerVwT3';

    const chassisPivot = new THREE.Group();
    root.add(chassisPivot);

    // 1. The body mesh with its bumpers, plus mirrors; one TSL material paints all the detail, including the Swiss GR
    // plates (shared with the T3s of the traffic, js/vw-t3.js)
    const van = createVwT3Van();
    const carBodyMesh = van.body;
    carBodyMesh.castShadow = true;
    carBodyMesh.receiveShadow = true;
    chassisPivot.add(carBodyMesh);

    // 2. Brake, reverse & turn lights are lit by the van's material from its carState (see updateCar)
    const carState = van.carState;

    // 3. Steerable & spinning tyres on light grey steel wheels
    const wheels = [];
    const wheelCoords = [
      { side: -1, z: T3.axles[0], isFront: true },
      { side: 1, z: T3.axles[0], isFront: true },
      { side: -1, z: T3.axles[1], isFront: false },
      { side: 1, z: T3.axles[1], isFront: false }
    ];
    for (const wc of wheelCoords) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wc.side * T3.wheelX, T3.wheelRadius, wc.z);
      const tire = van.wheel(wc.side);
      tire.castShadow = true;
      tire.receiveShadow = true;
      steerPivot.add(tire);
      root.add(steerPivot);
      wheels.push({ steerPivot, tire, isFront: wc.isFront });
    }

    // 4. Soft under-van contact shadow (AO) + the two round headlamps' spotlights
    const carShadowGeo = new THREE.PlaneGeometry(2.1, 4.95);
    carShadowGeo.rotateX(-Math.PI * 0.5);
    const carShadow = new THREE.Mesh(carShadowGeo, createContactShadowMaterial());
    carShadow.position.set(0, 0.02, 0.0);
    carShadow.renderOrder = 998;
    root.add(carShadow);

    const headLights = [];
    for (const side of [-1, 1]) {
      const spot = createVehicleHeadlight();
      placeVehicleHeadlight(spot, T3, side);
      chassisPivot.add(spot, spot.target);
      headLights.push(spot);
    }

    this.scene.add(root);

    return {
      type: 'car',
      label: T3.label,
      mesh: root,
      chassisPivot,
      carState,
      lampState: van.lampState,
      van, // (its colour and its lamps' state, js/gta-takeover.js, updateVehicleLights)
      headLights,
      wheels,
      position: new THREE.Vector3(CAR_HOME.x, 0, CAR_HOME.z),
      heading: CAR_HOME.heading,
      speed: 0,
      vx: 0,
      vz: 0,
      angularVel: 0,
      pitchVel: 0,
      rollVel: 0,
      heaveY: 0,
      heaveVel: 0,
      lastCollisionSpark: null,
      steerAngle: 0,
      wheelSpin: 0,
      wheelRadius: T3.wheelRadius,
      cameraTargetOffset: new THREE.Vector3(0, 1.1, 0),
      chaseDistance: T3.chase[0],
      chaseHeight: T3.chase[1]
    };
  }

  // =========================================================================
  // 3. CYCLIST & 4. CARGO BIKE: the bikes of js/bicycles.js, one draw each, their moving parts posed every frame (poseBike)
  // =========================================================================
  // A bike and its rider: the skinned figure (js/pedestrians.js), posed every frame on the saddle with its fists round the
  // grips and its feet on the pedals; the helmet rides on its head
  createBikeEntity(kind, { seed, shadow }) {
    const root = new THREE.Group(), leanPivot = new THREE.Group(), model = createBicycle(kind), spec = BIKES[kind];
    root.add(leanPivot);
    leanPivot.add(model.mesh);

    const riderCrowd = new PersonCrowd(1, { farDistance: Infinity, dress: { riders: true }, shape: riderShape });
    riderCrowd.meshes.forEach((m) => this.scene.add(m));
    const riderRig = new PersonRig({ seed, scale: 1.0, girth: 0.97, hair: 0.1, grip: RIDER_GRIP });
    const helmet = new THREE.Group(); // (the figure's, js/player-figure.js; the lofted rider has its own on)
    this.scene.add(helmet);

    const bikeShadow = new THREE.Mesh(new THREE.PlaneGeometry(...shadow).rotateX(-Math.PI * 0.5), createContactShadowMaterial());
    bikeShadow.position.set(0, 0.02, 0.0);
    bikeShadow.renderOrder = 998;
    root.add(bikeShadow);

    const headLight = new THREE.SpotLight(0xfff8e8, 0, 20, 0.32, 0.74, 1.25), lamp = bikeLamp(kind);
    headLight.position.set(...lamp);
    headLight.target.position.set(0, lamp[1] - 0.72, lamp[2] + 7.4);
    leanPivot.add(headLight, headLight.target);
    this.scene.add(root);

    // (how far its wheels and cranks have turned and its bars are over: updateCyclist writes it, poseBike shows it)
    const turning = () => ({ rotation: { x: 0, y: 0, z: 0 } });
    return {
      mesh: root, leanPivot, contactShadow: bikeShadow, model, bikeFrame: model.frame, riderCrowd, riderRig, ridesBike: true, helmet, headLight,
      frontWheel: turning(), rearWheel: turning(), frontWheelRadius: spec.front.r, rearWheelRadius: spec.rear.r, crankPivot: turning(), pedals: [],
      frontSteerPivot: turning(), handlebarPivot: new THREE.Object3D(),
      speed: 0, leanAngle: 0, pedalPhase: 1.1, suspension: {}, standing: 0, onPedals: 0
    };
  }

  createCyclistEntity() {
    const bike = this.createBikeEntity('ebike', { seed: 12.8, shadow: [0.85, 2.25] });
    bike.mesh.name = 'PlayerCyclist';
    // (the instrument of the first person, js/cockpit.js, hangs on the bars, in the bike's own frame: poseBike turns it)
    bike.handlebarPivot.matrixAutoUpdate = false;
    bike.leanPivot.add(bike.handlebarPivot);
    return Object.assign(bike, {
      type: 'cyclist', label: 'Davos Cyclist',
      position: new THREE.Vector3(CYCLIST_START.x, 0, CYCLIST_START.z), heading: CYCLIST_START.heading,
      cameraTargetOffset: new THREE.Vector3(0, 1.35, 0), chaseDistance: 5.8, chaseHeight: 2.1
    });
  }

  createCargoBikeEntity() {
    const bike = this.createBikeEntity('cargo', { seed: 35, shadow: [1.0, 2.5] });
    bike.mesh.name = 'PlayerCargoBike';
    bike.handlebarPivot.position.set(0, 0.80, -0.115);
    bike.leanPivot.add(bike.handlebarPivot);
    return Object.assign(bike, {
      type: 'cargobike', label: 'Cargo bike',
      position: spawnPosition(1, -16, 0), heading: SPAWN_HEADING,
      cameraTargetOffset: new THREE.Vector3(0, 0.62, 0), chaseDistance: 7.4, chaseHeight: 2.4
    });
  }

  /** The bike the player rides as `cyclist`: 'ebike' (its own), 'mtb' (js/missions-snow.js) or 'road'; `paint`: its colour (hex) */
  setBikeKind(kind = 'ebike', paint = null) {
    const b = this.entities.cyclist;
    if (!b?.model) return;
    b.model.setKind(kind, paint === null ? undefined : [paint]);
    b.bikeLook = { kind, paint };
    b.frontWheelRadius = BIKES[kind].front.r;
    b.rearWheelRadius = BIKES[kind].rear.r;
    b.suspension = {};
  }

  // The bike as it stands or rides: its parts to where updateCyclist has turned them, fork and shock over the bumps,
  // the kickstand down when nobody has it, the lamps lit while it is ridden (by day too, as an e-bike's have to be here)
  poseBike(b, mode, dt) {
    const driven = this.activeMode === mode, parked = this.gtaParkedLook && !driven, spec = b.model.spec, cargo = mode === 'cargobike';
    const ease = (from, to, t) => from + (to - from) * (1 - Math.exp(-dt / t));
    b.standing = ease(b.standing, parked ? 1 : 0, 0.18);
    const slowing = driven && dt > 0 ? Math.max(0, Math.min(9, (Math.abs(b.lastSpeed ?? 0) - Math.abs(b.speed)) / dt)) : 0;
    b.lastSpeed = b.speed;
    b.slowing = ease(b.slowing || 0, slowing, 0.08);
    const S = b.suspension, sprung = spec.travel[0] > 0;
    if (sprung) stepSuspension(S, dt, b.position.y, driven ? b.speed : 0, b.slowing, spec.travel);
    // up on the pedals over the trail, the cranks level (the mountain bike, rolling)
    const pedalling = this.keys?.forward > 0 && !b.coasting; // (coasting: a mission's, js/missions-bike.js)
    b.onPedals = ease(b.onPedals, spec.stand && driven && !pedalling && Math.abs(b.speed) > 3 ? 1 : 0, 0.22);
    if (b.onPedals > 0.05 && !pedalling) {
      const level = Math.PI * (Math.round(b.pedalPhase / Math.PI - 0.5) + 0.5);
      b.pedalPhase = ease(b.pedalPhase, level, 0.16);
    }
    const fork = S.fork || 0, shock = S.shock || 0, seat = seatFor(b.riderRig.s);
    const turned = parked ? 0.32 * b.standing : b.frontSteerPivot.rotation.y;
    b.model.pose({
      steer: turned, spinFront: b.frontWheel.rotation.x, spinRear: b.rearWheel.rotation.x, crank: b.pedalPhase, fork, shock, seat,
      stand: b.standing, lamp: driven ? Math.max(0.16, Math.min(1, this.beamScale || 0)) : 0, brake: Math.min(1, b.slowing / 4)
    });
    if (!cargo) b.model.barsMatrix(b.handlebarPivot.matrix);
    // (the wheels stay on the ground: what they come up, the bike goes down)
    const zf = spec.front.z, zr = -spec.rear.z, f = fork * 0.94;
    b.leanPivot.position.y = -(f * zr + shock * zf) / (zf + zr);
    b.leanPivot.rotation.x = Math.atan((f - shock) / (zf + zr));
    if (parked) b.leanPivot.rotation.z = cargo ? 0 : -STAND_LEAN * b.standing;
  }

  // =========================================================================
  // 5. HELICOPTER: Rega's Airbus H145 D3 at its real size (13.54 m, 10.8 m rotor, 4 m high; see H145 in actor-models.js)
  // =========================================================================
  createHelicopterEntity() {
    const root = new THREE.Group();
    root.name = 'PlayerHelicopter';

    const tiltPivot = new THREE.Group();
    root.add(tiltPivot);

    const heliLoftMat = createLoftedHelicopterMaterial();
    const blurDiscMat = new THREE.MeshBasicNodeMaterial({
      color: 0xc8d8e8,
      transparent: true,
      opacity: 0.13,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    // 1. 3D Lofted Monocoque Fuselage + Tailboom + Twin-Turbine Cowling + Swept Fin + Stabilizers + Tubular Skids
    const heliBodyGeo = buildHelicopterBodyGeometry();
    const heliBodyMesh = new THREE.Mesh(heliBodyGeo, heliLoftMat);
    heliBodyMesh.castShadow = true;
    heliBodyMesh.receiveShadow = true;
    heliBodyMesh.userData.keepCpu = true; // (js/gpu-memory.js: its dents are pushed into a copy, js/gta-damage.js)
    tiltPivot.add(heliBodyMesh);

    // 2. Five-bladed bearingless main rotor (10.8 m) on the mast behind the cockpit
    const mainRotorPivot = new THREE.Group();
    mainRotorPivot.position.set(0, H145.hubY, H145.mastZ);
    const mainRotorGeo = buildHelicopterMainRotorGeometry();
    const mainRotorMesh = new THREE.Mesh(mainRotorGeo, heliLoftMat);
    mainRotorMesh.castShadow = true;
    mainRotorPivot.add(mainRotorMesh);

    const blurDisc = new THREE.Mesh(new THREE.CylinderGeometry(5.35, 5.35, 0.015, 40), blurDiscMat);
    mainRotorPivot.add(blurDisc);
    tiltPivot.add(mainRotorPivot);

    // 3. Fenestron: the ten-bladed fan spins inside a shroud set into the fin
    const tailRotorPivot = new THREE.Group();
    tailRotorPivot.position.set(0, H145.fenestron.y, H145.fenestron.z);
    const tailRotorGeo = buildHelicopterTailRotorGeometry();
    const tailRotorMesh = new THREE.Mesh(tailRotorGeo, heliLoftMat);
    tailRotorPivot.add(tailRotorMesh);
    tiltPivot.add(tailRotorPivot);
    const regaRed = new THREE.MeshStandardNodeMaterial({ color: 0xd2101c, roughness: 0.3, metalness: 0.05, side: THREE.DoubleSide });
    const darkMetal = new THREE.MeshStandardNodeMaterial({ color: 0x2a2e33, roughness: 0.45, metalness: 0.6 });
    // The shroud: a thick ring joining the boom, the upper and the ventral fin; inside, the duct and the stator vanes
    const fanR = H145.fenestron.r;
    const shroud = new THREE.Mesh(new THREE.TorusGeometry(fanR + 0.13, 0.16, 12, 32).rotateY(Math.PI * 0.5).scale(0.7, 1, 1), regaRed);
    shroud.position.copy(tailRotorPivot.position);
    const duct = new THREE.Mesh(new THREE.CylinderGeometry(fanR + 0.05, fanR + 0.05, 0.26, 32, 1, true).rotateZ(Math.PI * 0.5), darkMetal);
    duct.position.copy(tailRotorPivot.position);
    tiltPivot.add(shroud, duct);
    for (let k = 0; k < 3; k++) {
      const vane = new THREE.Mesh(new THREE.BoxGeometry(0.02, fanR, 0.06).translate(0, fanR / 2, 0), darkMetal);
      vane.rotation.x = 0.6 + (k * Math.PI * 2) / 3;
      vane.position.set(-0.08, H145.fenestron.y, H145.fenestron.z);
      tiltPivot.add(vane);
    }

    // 4. Rescue winch above the starboard (right, -x) cabin door, the hook hanging under its arm
    const winch = new THREE.Group();
    const winchArm = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.16).translate(-0.31, 0, 0), darkMetal);
    const winchDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 12).rotateX(Math.PI * 0.5), darkMetal);
    winchDrum.position.set(-0.58, -0.06, 0);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.32, 4).translate(0, -0.16, 0), darkMetal);
    cable.position.set(-0.58, -0.17, 0);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 10, Math.PI * 1.4), darkMetal);
    hook.position.set(-0.58, -0.52, 0);
    winch.add(winchArm, winchDrum, cable, hook);
    winch.position.set(-0.86, 2.04, -0.55); // on the cabin roof edge above the right sliding door
    tiltPivot.add(winch);

    // 5. Landing light / searchlight under the nose: its lens glows with lampGlow (see updateVehicleLights), its beam
    //    is one unshadowed spot angled forward and down, carried by the tilt of the airframe
    const lampGlow = uniform(0);
    const lensMaterial = new THREE.MeshStandardNodeMaterial({ color: 0x22262b, roughness: 0.3 });
    lensMaterial.emissiveNode = vec3(1.0, 0.96, 0.86).mul(lampGlow.mul(12).add(0.03));
    const searchlight = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.12, 14), lensMaterial);
    searchlight.rotation.x = 0.5;
    searchlight.position.set(-0.22, 0.52, 2.45);
    tiltPivot.add(searchlight);
    const L = HELI_LANDING_LIGHT;
    const landingLight = new THREE.SpotLight(0xfff6e6, 0, L.distance, L.angle, L.penumbra, 2);
    landingLight.position.set(...L.pos);
    landingLight.target.position.set(L.pos[0], L.pos[1] - Math.sin(L.down) * 10, L.pos[2] + Math.cos(L.down) * 10);
    landingLight.visible = false;
    tiltPivot.add(landingLight, landingLight.target);
    // The sensor turret (FLIR) beside it
    const turret = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), darkMetal);
    turret.position.set(0.24, 0.5, 2.55);
    tiltPivot.add(turret);

    // 6. Navigation lights: red to port (left, +x), green to starboard (right, -x), white at the tail, always on and
    //    brighter at night (navGlow, so they bloom); red anti-collision beacons on the fin and the belly flash twice
    const navGlow = uniform(1);
    const navMaterial = (r, g, b) => {
      const m = new THREE.MeshBasicNodeMaterial();
      m.colorNode = vec3(r, g, b).mul(navGlow);
      return m;
    };
    const navRed = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), navMaterial(1.0, 0.08, 0.06));
    navRed.position.set(H145.stab.span + 0.05, H145.stab.y, H145.stab.z - 0.08);
    const navGreen = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), navMaterial(0.08, 1.0, 0.3));
    navGreen.position.set(-H145.stab.span - 0.05, H145.stab.y, H145.stab.z - 0.08);
    const navTail = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), navMaterial(1.0, 0.97, 0.92));
    navTail.position.set(0, 1.95, H145.fenestron.z - 0.74);
    const strobeMat = navMaterial(1.0, 0.03, 0.02);
    const strobes = [[0, 3.37, -7.95], [0, 0.46, -0.95]].map(([x, y, z]) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), strobeMat);
      m.position.set(x, y, z);
      return m;
    });
    tiltPivot.add(navRed, navGreen, navTail, ...strobes);

    // What never moves on it and is of the same metal (duct, vanes, winch, turret) is one mesh: nine draws a frame less
    const still = [];
    tiltPivot.updateMatrixWorld(true);
    tiltPivot.traverse((o) => { if (o.isMesh && o.material === darkMetal) still.push(o); });
    const back = tiltPivot.matrixWorld.clone().invert();
    const fittings = new THREE.Mesh(mergeGeometries(still.map((o) => o.geometry.clone().applyMatrix4(back.clone().multiply(o.matrixWorld)))), darkMetal);
    for (const o of still) { o.removeFromParent(); o.geometry.dispose(); }
    winch.removeFromParent();
    tiltPivot.add(fittings);

    this.scene.add(root);

    return {
      type: 'helicopter',
      label: 'Rega',
      strobes,
      lampGlow,
      navGlow,
      landingLight,
      mesh: root,
      tiltPivot,
      bodyMesh: heliBodyMesh,
      mainRotorPivot,
      rotorDisc: blurDisc, // (the spinning rotor's blur: hidden while it is at rest)
      tailRotorPivot,
      position: new THREE.Vector3(HELI_START.x, surfaceHeight(HELI_START.x, HELI_START.z) + HELI_START.agl, HELI_START.z),
      heading: HELI_START.heading,
      speed: 0,
      verticalSpeed: 0,
      pitchAngle: 0,
      rollAngle: 0,
      cameraTargetOffset: new THREE.Vector3(0, 1.65, -1.5),
      chaseDistance: 16,
      chaseHeight: 4.0
    };
  }

  // On a raised curb island (city-config.js BLOCKS: the real blocks, malls & plazas), not in a park
  // =========================================================================
  // 6. PISTENFAHRZEUG (snow groomer, built in code: no external model)
  // =========================================================================
  // A groomer of the PistenBully 100 / 400 kind (js/snowcat.js): the red cab with its big panes and the driver in it, two
  // wide tracks with their cross bars, the black blade in front, the load platform behind the cab, the tiller with its
  // finisher and on it the classic track setter. Six draw calls (body, panes, tracks, wheels, the two beacons' glow) plus
  // the contact shadow.
  createSnowcatEntity() {
    const model = buildSnowcatModel();
    const root = model.group;
    root.name = 'PlayerSnowcat';
    // Its light: the roof lamps' wide flood, the headlamps (one spot between them) and the beacon's turning orange beam
    // (+z forward). Three spots at most, as for every vehicle.
    const workLights = [];
    const addSpot = (spec, color = 0xf4f7ff) => {
      const spot = new THREE.SpotLight(color, 0);
      aimBeam(spot, spec.pos[0], spec.pos[1], spec.pos[2], 0, spec.low);
      spot.visible = false;
      root.add(spot, spot.target);
      return spot;
    };
    for (const spec of [SNOWCAT_BEAMS.flood, SNOWCAT_BEAMS.head]) workLights.push({ spot: addSpot(spec), spec, side: 0 });
    const beaconLight = addSpot(SNOWCAT_BEACON, SNOWCAT_BEACON.color);

    const shadowGeo = new THREE.PlaneGeometry(SNOWCAT_MODEL.halfW * 2 + 0.2, SNOWCAT_MODEL.halfL * 2);
    shadowGeo.rotateX(-Math.PI * 0.5);
    const shadow = new THREE.Mesh(shadowGeo, createContactShadowMaterial());
    shadow.position.set(0, 0.02, 0);
    shadow.renderOrder = 998;
    root.add(shadow);

    this.scene.add(root);
    return {
      type: 'snowcat',
      label: 'Snow groomer',
      mesh: root,
      model,
      trackPhases: model.trackPhases,
      lampGlow: model.lampGlow,
      beacon: model.beacon,
      beaconOn: true, // K toggles it; parked, it keeps turning
      tillerRaised: false, // F raises / lowers the tiller
      setter: model.setter, // the classic track setter's plates (js/track-setter.js); T lowers / folds them up
      setterDown: false,
      beaconAngle: 0,
      beaconLight,
      workLights,
      // Parked on the Bündawiese in Davos Dorf beside the cross-country track (OSM "City-Trail Davos", DAVOS_DATA.loipen),
      // lined up with it (SNOWCAT_START)
      position: new THREE.Vector3(SNOWCAT_START.x, surfaceHeight(SNOWCAT_START.x, SNOWCAT_START.z) + ROAD_TOP, SNOWCAT_START.z),
      heading: SNOWCAT_START.heading,
      speed: 0,
      turnRate: 0,
      cameraTargetOffset: new THREE.Vector3(0, 1.4, 0),
      chaseDistance: 12.5,
      chaseHeight: 3.6
    };
  }

  // The train driver: no model of its own (the train is the vehicle, js/rhb.js); it rides in the driven train's cab
  createRhBEntity() {
    const root = new THREE.Group();
    root.name = 'RhBDriver';
    this.scene.add(root);
    // (they stand at the train's nose, not at the player's place in it: a frame of their own)
    const lamps = new THREE.Group();
    lamps.name = 'RhBHeadlamps';
    lamps.rotation.order = 'YXZ';
    const headLights = [-1, 1].map(() => { const spot = createVehicleHeadlight(); lamps.add(spot, spot.target); return spot; });
    this.scene.add(lamps);
    return {
      lamps, headLights,
      type: 'rhb',
      label: 'RhB',
      mesh: root,
      position: new THREE.Vector3(),
      heading: 0,
      speed: 0,
      cameraTargetOffset: new THREE.Vector3(0, 2.6, 0),
      chaseDistance: 30,
      chaseHeight: 9
    };
  }

  // Bound to the rails: W is the throttle, S the brake, no steering; the train protection (rhb.js) has the last word.
  // The entity follows the driven train's cab.
  updateRhB(dt) {
    const e = this.entities.rhb;
    // (in a tunnel the chase camera comes in under the crown, just over the train's roof: js/cameras.js)
    const tube = this.railway?.front?.()?.enclosed ? 1 : 0;
    e.enclosed = dt > 0 ? Math.max(0, Math.min(1, (e.enclosed || 0) + Math.sign(tube - (e.enclosed || 0)) * dt * (tube ? 2.5 : 1))) : tube;
    if (this.rhbPassenger) {
      // Riding along: the seat in the second car, no controls (the timetable drives)
      const seat = this.railway?.seat?.(this.rhbPassenger);
      if (seat?.visible) {
        e.position.set(seat.x, seat.y, seat.z);
        e.railUp = seat.up || 0;
        e.heading = seat.heading;
        e.speed = seat.speed;
      }
      return;
    }
    this.railway?.setControls(this.keys.forward ? Number(this.keys.forward) : 0, this.keys.backward ? Number(this.keys.backward) : 0);
    const cab = this.railway?.cab();
    if (!cab) return;
    e.position.set(cab.x, cab.y, cab.z);
    e.railUp = 0;
    e.heading = cab.heading;
    e.speed = cab.speed;
  }

  // Riding a lift: no model of its own either (the chair is the lift's, the figure the pedestrian's); never seen, so that
  // nothing takes it for a vehicle standing about. `dims`: what a skier under the chair would run into, had it any size
  createLiftEntity() {
    const root = new THREE.Group();
    root.name = 'LiftPassenger';
    root.visible = false;
    this.scene.add(root);
    return {
      type: 'lift', label: 'Lift', mesh: root, position: new THREE.Vector3(), heading: 0, speed: 0, dims: { halfW: 0.3, halfL: 0.3, top: 1.5, mass: 80 },
      cameraTargetOffset: new THREE.Vector3(0, 0.6, 0), chaseDistance: 9, chaseHeight: 1.6, chaseYaw: 0, slopePitch: 0, pov: { forward: 0.2, eye: 0.78 }
    };
  }

  // The entity rides in the seat of js/lift-rides.js. The camera comes out of the station with it: in the hall it stands
  // close (in a cabin inside it), out on the line at its distance and a little to the outside, from where one sees the
  // figure in the chair and not only its back rest, clear of the pylons between the two ropes.
  updateLift(dt) {
    const e = this.entities.lift;
    this.lifts?.update(dt);
    const seat = this.lifts?.seat();
    if (!seat) return;
    // (behind a funicular's car, at whose rear window one stands, from the start: its halls are deep enough, and its other
    // passengers are not made to be looked at from an arm's length)
    const chair = seat.kind === 'chair', rail = seat.kind === 'funicular', tow = seat.kind === 'tow', far = chair ? 9 : tow ? 7.5 : seat.kind === 'gondola' || rail ? 12 : 16, near = chair ? 4.5 : tow ? 5.5 : rail ? 5.5 : 2.4;
    // (the speed as it goes, slow through the stations; hurried on, the lift's own)
    const at = (this._liftAt ??= new THREE.Vector3()).copy(e.position);
    e.position.set(seat.x, seat.y, seat.z);
    if (seat.pose === 'sit') e.position.y -= this.lifts.ride.line.drop;
    else if (seat.kind === 'gondola' && seat.pose === 'stand') e.position.y -= this.lifts.ride.line.drop;
    e.heading = seat.heading;
    const v = dt > 0 ? at.distanceTo(e.position) / dt / this.lifts.pace : 0;
    if (!dt) e.speed = 0;
    else if (v < 15) e.speed += (v - e.speed) * Math.min(1, dt * 3); // (beyond: a jump behind a fade)
    e.label = this.lifts.label();
    e.topSpeedKmh = chair || tow ? 20 : 40;
    const out = Math.max(0, Math.min(1, (seat.along - (chair ? 6 : 4)) / 22)), k = dt > 0 ? 1 - Math.exp(-dt * 1.5) : 1;
    e.chaseDistance += (near + (far - near) * out - e.chaseDistance) * k;
    e.chaseYaw += ((rail ? 0.12 : 0.35) * out - e.chaseYaw) * k;
    e.slopePitch += (-seat.climb * (chair || tow ? 1 : rail ? 0.75 : 0.4) - e.slopePitch) * k; // (higher behind a cabin: through its window, not from under its floor)
    e.chaseHeight = chair ? 1.2 : tow ? 2 : 1.7 + 1.1 * out;
    e.cameraTargetOffset.y = seat.pose === 'sit' ? 0.3 : 0.9;
    e.pov.forward = seat.pose === 'sit' ? 0.2 : 0.35;
    e.pov.eye = seat.pose === 'sit' ? 0.78 : 1.62;
  }

  // The surface under a wheel (the slope a vehicle leans by): a mission's floor over the water, else the terrain's
  slopeHeight(x, z, y) {
    if (this.groundPatch) { const g = this.groundPatch(x, z); if (Number.isFinite(g)) return g; }
    if (this.trailGround) { const g = this.trailGround(x, z); if (Number.isFinite(g)) return g; }
    return surfaceHeight(x, z, y);
  }

  // On a ground of a mission's or a built trail's own (NaN beside them)
  onOwnGround(x, z) { return Number.isFinite(this.groundPatch?.(x, z)) || Number.isFinite(this.trailGround?.(x, z)); }

  // The water, unless a bridge deck carries whoever is up on it (at about height `y`; there is no going under it)
  isUnbridgedWater(x, z, y) {
    if (typeof waterAt !== 'function' || !waterAt(x, z) || streamAt(x, z)) return false;
    if (lakeFrozen() && inLake(x, z)) return false; // (the lake in winter: its bared banks, the ice) // (a stream in its channel is waded)
    if (this.groundPatch && Number.isFinite(this.groundPatch(x, z))) return false;
    const deck = deckHeight(x, z);
    return !(deck === deck && (y === undefined || y > deck - 1));
  }

  // Height of what stands at (x, z): Davos' terrain or a bridge deck (whichever is nearest `nearY`, the entity's current
  // height, so that streets under the Hardbrücke stay under it), on the sidewalk or on the roadway laid over it.
  getGroundHeight(x, z, mode = 'person', nearY) {
    this.lastLift = 0;
    if (this.groundPatch) { const y = this.groundPatch(x, z); if (Number.isFinite(y)) return y; }
    if (this.trailGround && mode !== 'helicopter') { const y = this.trailGround(x, z); if (Number.isFinite(y)) return y; }
    // (up on the raised sidewalks along the streets, the yards, pavements and islands beside them, and in winter on the runs' and the Loipen's snow: js/drawn-ground.js)
    const base = surfaceHeight(x, z, nearY);
    return base + (this.lastLift = standLift(x, z, base, isWinter()));
  }
  // The same for a vehicle `e` rolling along: a step in the drawn ground (off the asphalt onto the meadow, up on a run) is taken over
  // a tenth of a second or so, not from one frame to the next
  rollHeight(e, mode, dt) {
    const { x, y, z } = e.position, ground = this.getGroundHeight(x, z, mode, y), lift = this.lastLift, was = e._roll;
    if (!was || Math.hypot(x - was.x, z - was.z) > 8) { e._roll = { x, z, lift }; return ground; }
    was.x = x; was.z = z;
    was.lift += (lift - was.lift) * (1 - Math.exp(-dt / 0.07));
    return ground - lift + was.lift;
  }

  // Colliders that come and go while playing (js/world-stream.js: the parapets and parked cars of the cells built
  // round the player): into the bucket index, or out of it
  addColliders(list) {
    for (const c of list) {
      c._order = this.colliders.length;
      this.colliders.push(c);
      if (this._colliderCells) this._bucketCollider(c, true);
    }
  }
  removeColliders(list) {
    const gone = new Set(list);
    if (!gone.size) return;
    const all = this.colliders; // (in place: js/main.js keeps the array too)
    let kept = 0;
    for (const c of all) if (!gone.has(c)) all[kept++] = c;
    all.length = kept;
    if (this._colliderCells) for (const c of list) this._bucketCollider(c, false);
  }
  // A collider that moves (a shoved parked car, js/parking.js): `change` sets its new bounds, the bucket index follows
  rebucketCollider(c, change) {
    if (this._colliderCells) this._bucketCollider(c, false);
    change();
    if (this._colliderCells) this._bucketCollider(c, true);
  }
  // Does a box (centre, heading, half width and length, height `top` over y) touch collider c? contact as buildingContact
  boxContact(c, x, y, z, heading, hx, hz, top, contact) {
    const sin = Math.sin(heading), cos = Math.cos(heading);
    const body = this._boxBody ??= { oriented: true, bottom: 0 };
    body.sin = sin; body.cos = cos; body.hx = hx; body.hz = hz; body.top = top;
    body.extX = Math.abs(cos) * hx + Math.abs(sin) * hz;
    body.extZ = Math.abs(sin) * hx + Math.abs(cos) * hz;
    return buildingContact(c, x, y, z, body, contact);
  }
  // A vehicle against a parked car of the car parks (c.loose, js/loose-cars.js): the car is shoved, the vehicle keeps
  // the speed its mass leaves it (the contact of the traffic's cars, js/vehicle-physics.js). false: not a vehicle, or
  // the boxes do not touch (the caller treats the car as a wall)
  shoveLooseCar(c, entity, carEntity, body, pos) {
    if (!this.looseCars || !entity || entity.type === 'person' || this.activeMode === 'helicopter') return false;
    const a = this._looseBody ??= {};
    const speed = entity.speed || 0;
    a.x = pos.x; a.z = pos.z; a.sin = body.sin; a.cos = body.cos;
    a.halfW = body.oriented ? body.hx : body.radius; a.halfL = body.oriented ? body.hz : body.radius;
    a.mass = playerMass(entity.type, entity.dims);
    a.vx = a.sin * speed + (entity.vx || 0); a.vz = a.cos * speed + (entity.vz || 0);
    a.angularVel = carEntity ? carEntity.angularVel || 0 : 0;
    const hit = this.looseCars.strike(a, c.loose);
    if (!hit) return false;
    pos.x += hit.nx * hit.depth * hit.share;
    pos.z += hit.nz * hit.depth * hit.share;
    if (!(hit.speed > 0)) return true;
    entity.speed = a.vx * a.sin + a.vz * a.cos;
    if (carEntity) {
      carEntity.vx = a.vx - a.sin * entity.speed;
      carEntity.vz = a.vz - a.cos * entity.speed;
      carEntity.angularVel = a.angularVel;
      const kick = Math.min(12, hit.impulse / a.mass);
      carEntity.pitchVel = (carEntity.pitchVel || 0) + (hit.nx * a.sin + hit.nz * a.cos) * kick * 0.16;
      carEntity.rollVel = (carEntity.rollVel || 0) - (hit.nx * a.cos - hit.nz * a.sin) * kick * 0.2;
      this.tipKick(carEntity, blowOver(a, hit, kick));
      carEntity.heaveVel = (carEntity.heaveVel || 0) + Math.min(0.7, kick * 0.06);
      if (hit.speed > 2.2) carEntity.lastCollisionSpark = { x: hit.x, y: pos.y + 0.56, z: hit.z, nx: hit.nx, nz: hit.nz, speed: hit.speed };
    }
    this.reportCollision(entity, c, 'building', hit.x, pos.y + 0.56, hit.z, hit.nx, 0, hit.nz, hit.speed, c.loose.mass);
    return true;
  }
  _bucketCollider(c, add) {
    const CELL = 48;
    const key = (ix, iz) => (ix + 4096) * 8192 + (iz + 4096);
    for (let ix = Math.floor(c.minX / CELL); ix <= Math.floor(c.maxX / CELL); ix++) {
      for (let iz = Math.floor(c.minZ / CELL); iz <= Math.floor(c.maxZ / CELL); iz++) {
        const k = key(ix, iz);
        let list = this._colliderCells.get(k);
        if (add) {
          if (!list) this._colliderCells.set(k, (list = []));
          list.push(c);
        } else if (list) {
          const i = list.indexOf(c);
          if (i >= 0) list.splice(i, 1);
          if (!list.length) this._colliderCells.delete(k);
        }
      }
    }
  }
  // The colliders whose bounds come within `r` of (x, z), in their original order. They never move, so they are
  // bucketed once into 48 m cells (tens of thousands of buildings: testing them all every frame cost ~0.5 ms)
  nearColliders(x, z, r) {
    const CELL = 48;
    const key = (ix, iz) => (ix + 4096) * 8192 + (iz + 4096);
    if (!this._colliderCells) {
      this._colliderCells = new Map();
      this.colliders.forEach((c, i) => { c._order = i; this._bucketCollider(c, true); });
      this._nearList = [];
      this._nearStamp = 0;
    }
    const out = this._nearList;
    out.length = 0;
    const stamp = ++this._nearStamp;
    for (let ix = Math.floor((x - r) / CELL); ix <= Math.floor((x + r) / CELL); ix++) {
      for (let iz = Math.floor((z - r) / CELL); iz <= Math.floor((z + r) / CELL); iz++) {
        const list = this._colliderCells.get(key(ix, iz));
        if (!list) continue;
        for (const c of list) {
          if (c._seen === stamp) continue;
          c._seen = stamp;
          out.push(c);
        }
      }
    }
    if (out.length > 1) out.sort((a, b) => a._order - b._order);
    return out;
  }

  resolveHorizontalCollision(pos, radius, carEntity = null, entity = carEntity) {
    // The detailed island (the helicopter may roam out over the harbour & the boroughs)
    const heli = this.activeMode === 'helicopter';
    if (!heli && this.isUnbridgedWater(pos.x, pos.z, pos.y)) {
      const last = entity?._lastDryPosition;
      if (last) { pos.x = last.x; pos.z = last.z; }
      if (entity) { entity.speed *= 0.2; if ('vx' in entity) { entity.vx *= 0.2; entity.vz *= 0.2; } }
    } else if (entity) {
      entity._lastDryPosition ??= {x: pos.x, z: pos.z};
      entity._lastDryPosition.x = pos.x; entity._lastDryPosition.z = pos.z;
    }
    const m = heli ? 1200 : 0;
    pos.x = Math.max(TOWN_BOUNDS.minX - m, Math.min(TOWN_BOUNDS.maxX + m, pos.x));
    pos.z = Math.max(TOWN_BOUNDS.minZ + (heli ? -6000 : 30), Math.min(TOWN_BOUNDS.maxZ + m, pos.z));
    if (this.activeMode !== 'helicopter' && getTownBoundsAtZ) {
      const shore = getTownBoundsAtZ(pos.z);
      const minShoreX = shore.westX + 8.0;
      const maxShoreX = shore.eastX - 8.0;
      if (pos.x < minShoreX) {
        pos.x = minShoreX;
        if (carEntity && carEntity.speed) carEntity.speed *= 0.4;
      } else if (pos.x > maxShoreX) {
        pos.x = maxShoreX;
        if (carEntity && carEntity.speed) carEntity.speed *= 0.4;
      }
    }

    const collisionEntity = entity || this.entities?.[this.activeMode];
    const body = collisionBody(this.activeMode, radius, collisionEntity ? collisionEntity.heading : 0, 0, collisionEntity?.dims);
    const { sin: sinH, cos: cosH, extX, extZ } = body;
    const contact = this._buildingContact ??= { nx: 0, nz: 0, depth: 0 };

    const reach = Math.max(extX, extZ) + 6;
    // Push out of collider c (contact filled by buildingContact), with the impact report and the van's crash response
    const respond = (c) => {
      const { nx, nz, depth } = contact;
      pos.x += nx * depth;
      pos.z += nz * depth;

      if ((this._collisionListener || this.onImpact) && collisionEntity && collisionEntity.type !== 'person') {
        const sin = carEntity ? sinH : Math.sin(collisionEntity.heading);
        const cos = carEntity ? cosH : Math.cos(collisionEntity.heading);
        const approachSpeed = -((sin * collisionEntity.speed + (collisionEntity.vx || 0)) * nx + (cos * collisionEntity.speed + (collisionEntity.vz || 0)) * nz);
        const support = body.oriented
          ? Math.abs(nx * cos - nz * sin) * body.hx + Math.abs(nx * sin + nz * cos) * body.hz
          : radius;
        this.reportCollision(collisionEntity, c, 'building', pos.x - nx * support, pos.y + (heli ? 1.1 : 0.56), pos.z - nz * support,
          nx, 0, nz, approachSpeed);
      }

      if (carEntity) {
        carEntity.rub = 0.15; // (s: how long one still hears it along the wall, js/gta-damage.js)
        const totalVx = sinH * carEntity.speed + (carEntity.vx || 0);
        const totalVz = cosH * carEntity.speed + (carEntity.vz || 0);
        const vn = -(totalVx * nx + totalVz * nz);
        if (vn > 0.5) {
          const headOn = Math.abs(sinH * nx + cosH * nz);
          const sideDot = cosH * nx - sinH * nz;
          // (in the open world the sheet metal takes a blow head on: hardly any bounce)
          const crush = headOn > 0.72 && !!this.freePhysics?.(), push = crush ? 0.08 : 0.42;
          carEntity.vx = (carEntity.vx || 0) + nx * vn * push;
          carEntity.vz = (carEntity.vz || 0) + nz * vn * push;
          if (headOn > 0.72) {
            carEntity.speed = -carEntity.speed * (crush ? 0.08 : 0.25);
          } else {
            carEntity.speed *= (1.0 - 0.62 * headOn);
            carEntity.angularVel = (carEntity.angularVel || 0) + sideDot * (sinH * nx + cosH * nz >= 0 ? -1 : 1) * Math.min(3.2, vn * 0.22);
          }
          carEntity.pitchVel = (carEntity.pitchVel || 0) + (sinH * nx + cosH * nz) * Math.min(14.0, vn) * 0.16;
          carEntity.rollVel = (carEntity.rollVel || 0) - sideDot * Math.min(14.0, vn) * 0.22;
          this.tipKick(carEntity, -sideDot * Math.min(14.0, vn) * 0.7); // (a wall is as high as the car: it holds its roof too)
          carEntity.heaveVel = (carEntity.heaveVel || 0) + Math.min(1.4, vn * 0.11);
          if (vn > 2.2) {
            carEntity.lastCollisionSpark = {
              x: pos.x - nx * extX * 0.92,
              y: pos.y + 0.56,
              z: pos.z - nz * extZ * 0.92,
              nx,
              nz,
              speed: vn
            };
          }
        }
      }
    };
    let gx = pos.x;
    let gz = pos.z;
    let near = this.nearColliders(gx, gz, reach);
    for (let i = 0; i < near.length; i++) {
      const c = near[i];
      if (buildingContact(c, pos.x, pos.y, pos.z, body, contact)) {
        if (c.loose && this.shoveLooseCar(c, collisionEntity, carEntity, body, pos)) continue;
        respond(c);

        // A push that carried it far from where the candidates were gathered (dropped inside a building): gather
        // them again around where it is now, carrying on in the same order
        if (Math.abs(pos.x - gx) > 5 || Math.abs(pos.z - gz) > 5) {
          gx = pos.x;
          gz = pos.z;
          const order = c._order;
          near = this.nearColliders(gx, gz, reach);
          i = -1;
          while (i + 1 < near.length && near[i + 1]._order <= order) i++;
        }
      }
    }
    // Parked player vehicles (the VW T3, the snow groomer) are solid too, the driven groomer stops at trees, and the
    // lamp and sign posts stop everyone but a vehicle at speed, which fells them
    for (const c of this.dynamicColliders(collisionEntity, pos.x, pos.z, reach)) {
      if (!buildingContact(c, pos.x, pos.y, pos.z, body, contact)) continue;
      if (c.post && this.knockOverPost(c.post, collisionEntity, carEntity, body, pos)) continue;
      respond(c);
    }
  }

  // A vehicle at POST_KNOCK_SPEED or more fells the post in its direction of travel: the post's owner animates the
  // fall (set.fall), the vehicle keeps 60 % of its speed with a short jolt, and the impact is reported (the audio
  // system's crash). Slower, or on foot, the post stays a solid collider (false). Fallen posts are passed over.
  knockOverPost(post, entity, carEntity, body, pos) {
    if (!entity || entity.type === 'person' || post.fallen) return false;
    const sin = carEntity ? body.sin : Math.sin(entity.heading), cos = carEntity ? body.cos : Math.cos(entity.heading);
    const vx = sin * entity.speed + (entity.vx || 0), vz = cos * entity.speed + (entity.vz || 0);
    const v = Math.hypot(vx, vz);
    if (v < POST_KNOCK_SPEED) return false;
    const dx = vx / v, dz = vz / v;
    post.fallen = true;
    post.set.fall(post, dx, dz);
    entity.speed *= 0.6;
    if ('vx' in entity) { entity.vx *= 0.6; entity.vz *= 0.6; }
    const jolt = Math.min(14, v);
    if (carEntity) {
      // the van's nose dips and the body heaves, as against a wall but lighter
      carEntity.pitchVel = (carEntity.pitchVel || 0) - jolt * 0.1;
      carEntity.heaveVel = (carEntity.heaveVel || 0) + Math.min(1.0, v * 0.08);
      carEntity.rollVel = (carEntity.rollVel || 0) + ((post.x - pos.x) * cos - (post.z - pos.z) * sin >= 0 ? -1 : 1) * jolt * 0.08;
      if (v > 2.2) carEntity.lastCollisionSpark = { x: post.x, y: 0.56, z: post.z, nx: -dx, nz: -dz, speed: v };
    } else if ('leanAngle' in entity) {
      entity.leanAngle += ((post.x - pos.x) * cos - (post.z - pos.z) * sin >= 0 ? 0.1 : -0.1) * Math.min(1, v / 6);
    }
    this.reportCollision(entity, post, 'post', post.x, pos.y + 0.6, post.z, -dx, 0, -dz, v * 0.8);
    return true;
  }

  // Obstacles that are not buildings: the parked VW T3 and snow groomer as oriented boxes (whatever the player is
  // driving or walking, except that vehicle itself), and for the driven groomer the trunks of the trees around it
  dynamicColliders(entity, x, z, reach) {
    const out = this.vehicleColliders(entity, x, z, reach, this._dynamicColliders ??= []);
    return this._dynamicTail(entity, x, z, reach, out);
  }

  // The vehicles standing about, all but `entity` (the skiers go round them too, js/ski-avoid.js)
  vehicleColliders(entity, x, z, reach, out = []) {
    out.length = 0;
    for (const [type, dims] of [['snowcat', SNOWCAT_MODEL], ['car', PARKED_T3]]) {
      const e = this.entities?.[type];
      if (!e?.position || e === entity || e.mesh?.visible === false) continue;
      this._pushParkedObstacle(out, e, type, e.dims || dims, x, z, reach);
    }
    // The parked stand-ins of the GTA mode's depots (js/gta.js)
    for (const v of this.parkedVehicles || []) {
      const dims = v.dims || PARKED_DIMS[v.type]; // (v.dims: a taken traffic car left standing, js/gta.js)
      if (dims) this._pushParkedObstacle(out, v, v.type, dims, x, z, reach);
    }
    // The cars driving into a bay or out of one (js/parking-traffic.js: { position, heading, dims })
    for (const v of this.manoeuvringVehicles || []) this._pushParkedObstacle(out, v, 'takenCar', v.dims, x, z, reach);
    // Machines standing about as scenery (the ice resurfacers parked for the winter, js/missions-rink.js)
    for (const v of this.sceneryVehicles || []) {
      if (v.visual.visible) this._pushParkedObstacle(out, v, v.type, v.dims, x, z, reach);
    }
    return out;
  }

  _pushParkedObstacle(out, e, type, dims, x, z, reach) {
    {
      const p = e.position;
      if (Math.abs(p.x - x) > reach + dims.halfL || Math.abs(p.z - z) > reach + dims.halfL) return;
      const c = e._obstacle ??= { obb: { cx: 0, cz: 0, hx: dims.halfW, hz: dims.halfL, cs: 1, sn: 0 }, vehicle: e, parked: type };
      const cs = Math.cos(e.heading || 0), sn = Math.sin(e.heading || 0);
      const ex = Math.abs(cs) * dims.halfW + Math.abs(sn) * dims.halfL, ez = Math.abs(sn) * dims.halfW + Math.abs(cs) * dims.halfL;
      Object.assign(c.obb, { cx: p.x, cz: p.z, cs, sn, hx: dims.halfW, hz: dims.halfL });
      c.minX = p.x - ex; c.maxX = p.x + ex; c.minZ = p.z - ez; c.maxZ = p.z + ez;
      c.minY = p.y - 0.5; c.maxY = p.y + dims.top;
      out.push(c);
    }
  }

  // The trees (for the driven groomer) and the posts, after the parked vehicles
  _dynamicTail(entity, x, z, reach, out) {
    if (entity?.type === 'snowcat' && this._treeCells) {
      const pool = this._treePool ??= [];
      let used = 0;
      const CELL = TREE_CELL;
      for (let ix = Math.floor((x - reach) / CELL); ix <= Math.floor((x + reach) / CELL); ix++) {
        for (let iz = Math.floor((z - reach) / CELL); iz <= Math.floor((z + reach) / CELL); iz++) {
          const span = this._treeCells.get(ix * 65536 + iz); // (start * 1024 + count, see setTrees)
          if (span === undefined) continue;
          const cell = this._treeData;
          for (let k = Math.floor(span / 1024) * 3, end = k + (span % 1024) * 3; k < end; k += 3) {
            const tx = cell[k], tz = cell[k + 1], r = cell[k + 2];
            if (Math.abs(tx - x) > reach || Math.abs(tz - z) > reach) continue;
            const c = pool[used] ??= { minY: -1e9, maxY: 1e9, tree: true };
            used++;
            c.minX = tx - r; c.maxX = tx + r; c.minZ = tz - r; c.maxZ = tz + r;
            out.push(c);
          }
        }
      }
    }
    // The standing lamp and sign posts (the helicopter flies over them)
    if (this._postCells && entity?.type !== 'helicopter') {
      const pool = this._postPool ??= [];
      let used = 0;
      const CELL = POST_CELL, posts = this._posts;
      for (let ix = Math.floor((x - reach) / CELL); ix <= Math.floor((x + reach) / CELL); ix++) {
        for (let iz = Math.floor((z - reach) / CELL); iz <= Math.floor((z + reach) / CELL); iz++) {
          const span = this._postCells.get(ix * 65536 + iz); // (start * 1024 + count, see setKnockablePosts)
          if (span === undefined) continue;
          for (let k = Math.floor(span / 1024), end = k + span % 1024; k < end; k++) {
            const p = posts[k];
            if (p.fallen || Math.abs(p.x - x) > reach || Math.abs(p.z - z) > reach) continue;
            const c = pool[used] ??= { minY: -1e9, maxY: 1e9, post: null };
            used++;
            c.post = p;
            c.minX = p.x - p.r; c.maxX = p.x + p.r; c.minZ = p.z - p.r; c.maxZ = p.z + p.r;
            out.push(c);
          }
        }
      }
    }
    return out;
  }

  // The lamp posts (street-details.js) and sign posts (traffic-signs.js) a vehicle can knock over: { x, z, r, set, i }
  // each, set.fall(post, dirX, dirZ) animating the post's fall; bucketed like the trees (the list sorted by cell, a
  // span per cell). Replaces the previous list; returns the number of posts kept.
  setKnockablePosts(posts = []) {
    const list = posts.filter((p) => Number.isFinite(p?.x) && Number.isFinite(p?.z) && p.r > 0 && typeof p.set?.fall === 'function');
    const keyOf = (p) => Math.floor(p.x / POST_CELL) * 65536 + Math.floor(p.z / POST_CELL);
    list.sort((a, b) => keyOf(a) - keyOf(b));
    const cells = new Map();
    list.forEach((p, k) => {
      const key = keyOf(p), span = cells.get(key);
      cells.set(key, span === undefined ? k * 1024 + 1 : span % 1024 < 1023 ? span + 1 : span);
    });
    this._posts = list;
    this._postCells = cells;
    return list.length;
  }
  // ... and more of them later (the hiking signposts come with the routes' data, js/tour-routes.js)
  addKnockablePosts(posts = []) { return this.setKnockablePosts([...(this._posts || []), ...posts]); }

  // The trees (street-details.js sites: { x, z, scale }) whose trunks stop the snow groomer, bucketed once
  // (packed: one typed array of [x, z, r] sorted by cell, and per cell its span as start * 1024 + count, a small integer:
  // an array per cell held ~25 MB of heap for the 150 000 trees, this ~3 MB)
  setTrees(sites = []) {
    const keys = [], values = [];
    for (const t of sites) {
      if (!Number.isFinite(t?.x) || !Number.isFinite(t?.z) || (t.scale ?? 1) < 0.4) continue;
      keys.push(Math.floor(t.x / TREE_CELL) * 65536 + Math.floor(t.z / TREE_CELL));
      values.push(t.x, t.z, Math.max(0.25, Math.min(0.6, 0.35 * (t.scale ?? 1))));
    }
    const order = Array.from(keys.keys()).sort((a, b) => keys[a] - keys[b]);
    const data = new Float32Array(order.length * 3);
    const cells = new IntMap();
    order.forEach((i, k) => {
      data[k * 3] = values[i * 3]; data[k * 3 + 1] = values[i * 3 + 1]; data[k * 3 + 2] = values[i * 3 + 2];
      const span = cells.get(keys[i]);
      cells.set(keys[i], span === undefined ? k * 1024 + 1 : span % 1024 < 1023 ? span + 1 : span); // (1023 trees a cell at most)
    });
    this._treeData = data;
    this._treeCells = cells;
    return cells.size;
  }

  // Pose the skinned characters once every entity has moved: the pedestrian's rig walks (or runs, turns, jumps) it to
  // where it now is, planting its feet on the ground; the cyclist sits on the bike, hands on the grips, feet on the
  // pedals, helmet on its head
  poseCharacters(dt) {
    const p = this.entities.person, aboard = this.activeMode === 'lift' && !!this.liftPoser;
    // (a mission's own pose, js/missions-ice.js: the skater's crouch; (dt, person, manager) => void instead of the walk)
    p.rig.extra = (!aboard && this.activeMode === 'person' && this.personPoser?.hands) || null; // (what the fingers hold: js/character/hands.js)
    if (aboard) this.liftPoser(dt, p, this);
    else if (this.personPoser && this.activeMode === 'person') this.personPoser(dt, p, this);
    else {
      const air = p.position.y - this.getGroundHeight(p.position.x, p.position.z, 'person', p.position.y);
      p.rig.update(dt, p.position.x, p.position.z, p.heading, personGround, this, air > 0.02 ? air : 0);
    }
    p.crowd.begin();
    // (the GTA mode: hidden while it sits in a vehicle; not drawn round a camera pressed into its head by a wall,
    // js/cameras.js applySpringArm)
    if (aboard ? !this.lifts.seat()?.hidden : !p.hidden && !(p.cameraInside && this.activeMode === 'person')) p.crowd.add(p.rig, 0);
    p.crowd.end();

    for (const mode of ['cyclist', 'cargobike']) {
      const bike = this.entities[mode];
      if (bike.hidden && this.activeMode !== mode) { // (put away: nothing to pose)
        bike.helmet.visible = false;
        bike.riderCrowd.begin();
        bike.riderCrowd.end();
        continue;
      }
      this.poseBike(bike, mode, dt);
      const footDown = this.activeMode === mode ? bike.footDown || 0 : 0;
      // (stopped, the rider looks about; riding, into the bend)
      const look = Math.sin((bike.lookTime || 0) * 0.45) * 0.55 * Math.min(1, (bike.lookTime || 0) / 2) * footDown + (bike.gaze || 0) * (1 - footDown);
      bike.riderRig.ride(bike.leanPivot, bike.pedalPhase, { ...upright(bike.bikeFrame, bike.cockpitShown), footDown, footSide: 1, look, stand: bike.onPedals, lift: -bike.leanPivot.position.y });
      // (the GTA mode: a parked bike has no rider)
      // (without a head while the 'pov' camera sits in it with the bars before it: js/cockpit.js)
      const ridden = !bike.hidden && !(this.gtaParkedLook && this.activeMode !== mode) && !bike.ownRider && seenFromInside(bike.riderCrowd, !!bike.cockpitShown); // (ownRider: a mission draws it, js/missions-tourdesuisse.js)
      bike.helmet.visible = ridden && !bike.cockpitShown;
      bike.riderCrowd.begin();
      if (ridden) bike.riderCrowd.add(bike.riderRig, 0);
      bike.riderCrowd.end();
      // (the figure's fitted helmet, js/player-figure.js helmetFit, else the lofted body's)
      const fit = bike.helmetFit, rs = bike.riderRig.s;
      if (fit) bike.helmet.scale.setScalar(fit.s * rs);
      bike.helmet.quaternion.copy(bike.riderRig.headQuaternion);
      bike.helmet.position.set(0, fit ? fit.y * rs : 0.175, fit ? fit.z * rs : -0.012)
        .applyQuaternion(bike.helmet.quaternion).add(bike.riderRig.headPosition);
    }
  }

  update(dt, elapsed) {
    // (the yards and pavements round the player, whose height one stands on: their cells, 120 m each, as they come near)
    const here = this.getActiveEntity()?.position;
    if (here && (this._yardsIn = (this._yardsIn || 0) - dt) <= 0) {
      this._yardsIn = 0.6;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) loadYards(here.x + i * 90, here.z + j * 90);
    }
    // (on foot by the camera: whenever that begins or ends, a mission's skis or another camera, the held stick lets go
    // once and its next move speaks the other way)
    const byCamera = this._cameraSteered();
    if (byCamera !== this.cameraSteering) {
      this.cameraSteering = byCamera;
      if (this._stickDirections.touch) this._dropStick('touch');
    }
    if (this.directionalSteering || byCamera) this.applyStickSteering(dt);
    if (this._brakeHeld || this._gasHeld) this._syncPedals(dt);
    // (standing or rolling, with some play between the two so the brake pedal's label does not flicker)
    const still = this._wheeled() && Math.abs(this.getActiveEntity()?.speed || 0) <= (this.pedalStill ? 1 : 0.5);
    if (still !== this.pedalStill) { this.pedalStill = still; this.onPedalChange?.(); }
    const heli = this.entities.helicopter;
    // (the GTA mode: a parked helicopter's rotors are at rest and its strobes off)
    const heliRunning = !(this.gtaParkedLook && this.activeMode !== 'helicopter');
    if (heli.rotorDisc) heli.rotorDisc.visible = heliRunning;
    if (heliRunning) {
      heli.mainRotorPivot.rotation.y += dt * 24.0;
      heli.tailRotorPivot.rotation.x += dt * 32.0;
    } else if (heli.strobes) for (const m of heli.strobes) m.visible = false;
    // Anti-collision strobes: a double flash every 1.2 s
    if (heli.strobes && heliRunning) { const t = (elapsed ?? performance.now() / 1000) % 1.2; const on = t < 0.05 || (t > 0.12 && t < 0.17); for (const m of heli.strobes) m.visible = on; }
    this.heliWorn?.(heli, dt, heliRunning); // (one of the player's own, js/own-heli.js turnHeli)

    if (this.activeMode === 'person') {
      if (this.personDriver) this.personDriver(dt, this);
      else this.updatePerson(dt, elapsed);
    } else {
      // The pedestrian waits where it was left (Davos: at the Eisstadion on a first visit, PERSON_START; the Manhattan
      // original had it strolling up and down the avenue meanwhile, which here walked it off its forecourt)
      this.entities.person.speed = 0;
    }

    if (this.activeMode === 'car') {
      this.updateCar(dt, elapsed);
    } else if (this.activeMode === 'cyclist') {
      this.updateCyclist(dt, this.entities.cyclist, 'cyclist');
    } else if (this.activeMode === 'cargobike') {
      this.updateCyclist(dt, this.entities.cargobike, 'cargobike');
    } else if (this.activeMode === 'helicopter') {
      this.updateHelicopter(dt, elapsed);
    } else if (this.activeMode === 'snowcat') {
      this.updateSnowcat(dt);
    } else if (this.activeMode === 'rhb') {
      this.updateRhB(dt);
    } else if (this.activeMode === 'lift') {
      this.updateLift(dt);
    }
    this.animateSnowcat(elapsed);

    for (const key of Object.keys(this.entities)) {
      const e = this.entities[key];
      e.mesh.position.copy(e.position);
      e.mesh.rotation.order = 'YXZ';
      e.mesh.rotation.y = e.heading;
      // Wheeled vehicles follow the slope of Davos' streets: pitch over the wheelbase, roll over the track
      if (e.type === 'car' || e.type === 'cyclist' || e.type === 'cargobike' || e.type === 'snowcat') {
        const half = e.type === 'car' ? (e.drive || CAR_DRIVE).wheelbase / 2 : e.type === 'snowcat' ? SNOWCAT_DRIVE.length : 0.55;
        const track = e.type === 'car' ? 0.8 : e.type === 'snowcat' ? SNOWCAT_DRIVE.track : 0;
        const fx = Math.sin(e.heading), fz = Math.cos(e.heading), y = e.position.y;
        const front = this.slopeHeight(e.position.x + fx * half, e.position.z + fz * half, y);
        const back = this.slopeHeight(e.position.x - fx * half, e.position.z - fz * half, y);
        const pitch = Math.atan2(back - front, 2 * half);
        e.slopePitch = (e.slopePitch ?? pitch) + (pitch - (e.slopePitch ?? pitch)) * Math.min(1, dt * 12);
        e.mesh.rotation.x = e.slopePitch;
        let bend = (front + back) / 2; // (the ground under its ends, and under its sides below, over that under its middle)
        if (track) {
          const left = this.slopeHeight(e.position.x + fz * track, e.position.z - fx * track, y);
          const right = this.slopeHeight(e.position.x - fz * track, e.position.z + fx * track, y);
          const roll = Math.atan2(left - right, 2 * track);
          bend += (left + right) / 2;
          e.slopeRoll = (e.slopeRoll ?? roll) + (roll - (e.slopeRoll ?? roll)) * Math.min(1, dt * 12);
          e.mesh.rotation.z = e.slopeRoll;
          if (e.type === 'car' && e.tip?.a) { // (about the outer wheels, which stay where they are)
            const a = e.tip.a, w = (e.dims?.halfW ?? PARKED_T3.halfW) * 0.96, over = Math.sign(a) * w * (1 - Math.cos(a)); // (as lyingPose)
            e.mesh.rotation.z += a;
            e.mesh.position.x -= fz * over;
            e.mesh.position.z += fx * over;
            e.mesh.position.y += w * Math.abs(Math.sin(a));
          }
        }
        // On its wheels or its tracks, not on its middle: down over a hump, up in a hollow; and a little into the snow that gives
        const free = !e.hop && !e.airborne, middle = this.slopeHeight(e.position.x, e.position.z, y);
        const set = !free ? 0 : Math.max(-0.25, Math.min(0.25, (bend - middle * (track ? 2 : 1)) * (e.type === 'snowcat' ? 0.5 : 1)))
          - (isWinter() && !this.onOwnGround(e.position.x, e.position.z) && softSnow(e.position.x, e.position.z) ? SNOW_SINK[e.type] : 0);
        e.settled = (e.settled ?? set) + (set - (e.settled ?? set)) * Math.min(1, dt * 12);
        e.mesh.position.y += e.settled;
      }
    }

    // Modulate clustered vehicle & bike lights by time of day (off during Midday & Golden Hour; fade in at Dusk & Night)
    const glow = cityUniforms && cityUniforms.uInteriorGlow ? cityUniforms.uInteriorGlow.value : 0.48;
    const beamScale = Math.min(1.28, Math.max(0.0, (glow - 0.60) * 1.45));
    this.beamScale = beamScale; // (for the bodies the car wears: the quad's lenses, js/quad.js setQuadLamps)
    this.updateVehicleLights(beamScale);
    for (const mode of ['cyclist', 'cargobike']) {
      const bike = this.entities[mode];
      if (bike.headLight) bike.headLight.intensity = this.activeMode === mode ? 115 * beamScale : 0;
    }
    if (!QUALITY.clusteredLighting) this.updateGroundBeam(beamScale);

    this.poseCharacters(dt);
  }

  // Head-, work and landing lights of the driven vehicle: lit from dusk on (`beamScale`, 0 by day, up to 1.28 at night),
  // dark on the parked ones; `this.highBeam` (L) switches to full beam. Hidden spots leave the light clusters entirely.
  updateVehicleLights(beamScale) {
    const high = !!this.highBeam;
    const lit = (mode) => this.activeMode === mode && beamScale > 0.01;
    const glow = Math.min(1, beamScale);

    // VW T3: the two round headlamps (placed at the lamps by vehicle-lights.js, aimed by CAR_BEAMS)
    const car = this.entities.car;
    if (car?.headLights) {
      const on = lit('car') && !this.lightsOut, beam = high ? CAR_BEAMS.high : CAR_BEAMS.low;
      if (on && car._highBeam !== high) {
        car._highBeam = high;
        car.headLights.forEach((spot, i) => {
          const side = i === 0 ? -1 : 1;
          placeVehicleHeadlight(spot, car.lightSpec || T3, side);
          aimBeam(spot, spot.position.x, spot.position.y, spot.position.z, side, beam);
        });
      }
      // Accelerating does not change the headlamp output or range.
      car.headLights.forEach((spot, i) => {
        const shines = on && !car.lampsOut?.[i]; // (broken: js/gta-damage.js)
        spot.visible = shines;
        spot.intensity = shines ? beam.intensity * beamScale * beamOnSnow(0.25) : 0;
      });
      if (car.lampState) car.lampState.value.set(this.activeMode === 'car' && !this.lightsOut ? 1 : 0, high ? 1 : 0);
      car.van?.sync();
    }

    // The RhB: the headlamps of the train driven or ridden in, in a tunnel by day too
    const train = this.entities.rhb;
    if (train?.headLights) {
      const nose = this.activeMode === 'rhb' ? this.railway?.front?.() : null, beam = high ? TRAIN_BEAMS.high : TRAIN_BEAMS.low;
      const power = nose ? Math.max(beamScale, nose.tunnel ? 0.9 : 0) : 0;
      if (nose) {
        train.lamps.position.set(nose.x, nose.y, nose.z);
        train.lamps.rotation.set(-nose.climb, nose.heading, 0);
      }
      train.headLights.forEach((spot, i) => {
        const side = i ? 1 : -1, [x, y, z] = TRAIN_BEAMS.pos;
        if (nose && train._highBeam !== high) aimBeam(spot, side * x, y, z, side, beam);
        spot.visible = power > 0.01;
        spot.intensity = spot.visible ? beam.intensity * power * beamOnSnow(0.3) : 0;
      });
      if (nose) train._highBeam = high;
      boreBeam.power.value = nose ? power * (high ? 3.4 : 1.8) : 0;
      if (nose) {
        boreBeam.at.value.set(nose.x, nose.y + 1.5, nose.z);
        boreBeam.way.value.set(Math.sin(nose.heading), Math.tan(nose.climb) - 0.02, Math.cos(nose.heading)).normalize();
      }
    }

    // Snow groomer: the roof bar's flood and the cab headlights
    const cat = this.entities.snowcat;
    if (cat?.workLights) {
      const on = lit('snowcat');
      cat.lampGlow.value = this.activeMode === 'snowcat' ? glow * (high ? 1.3 : 1) : 0;
      if (on && cat._highBeam !== high) {
        cat._highBeam = high;
        for (const { spot, spec, side } of cat.workLights) aimBeam(spot, side * spec.pos[0], spec.pos[1], spec.pos[2], side, high ? spec.high : spec.low);
      }
      for (const { spot, spec } of cat.workLights) {
        spot.visible = on;
        spot.intensity = on ? (high ? spec.high : spec.low).intensity * beamScale : 0;
      }
      // The beacon's beam, the third spot (turned in animateSnowcat)
      const beacon = cat.beaconLight;
      if (beacon) {
        beacon.visible = on && cat.beaconOn;
        beacon.intensity = beacon.visible ? SNOWCAT_BEACON.low.intensity * beamScale : 0;
      }
    }

    // Rega H145: navigation lights always (brighter at night), the landing light / searchlight while flown at night
    const heli = this.entities.helicopter;
    if (heli?.landingLight) {
      const on = lit('helicopter'), L = HELI_LANDING_LIGHT, spot = heli.landingLight;
      heli.navGlow.value = 1.2 + 3.5 * glow;
      heli.lampGlow.value = this.activeMode === 'helicopter' ? glow * (high ? 1.6 : 1) : 0;
      spot.visible = on;
      if (on) {
        const p = heli.position;
        const agl = Math.max(0, p.y - surfaceHeight(p.x, p.z));
        const range = high ? L.highDistance : L.distance;
        // Slant range to the snow along the beam, kept inside the light's reach
        const d = Math.min(range * 0.6, Math.max(L.minRange, agl / Math.sin(L.down)));
        spot.distance = range;
        spot.angle = high ? L.highAngle : L.angle;
        spot.intensity = (high ? L.highIlluminance : L.illuminance) * d * d * Math.min(1, beamScale);
      } else {
        spot.intensity = 0;
      }
    }
  }

  // Without real lights (the mobile profile, js/quality.js clusteredLighting: false: no spot light reaches any shader)
  // the driven vehicle's beam is a pool of light laid onto the ground ahead (js/ground-beams.js), faded in with the same
  // `beamScale` and switched to full beam with `this.highBeam`; redraped only when something changed
  updateGroundBeam(beamScale) {
    if (!this._beamFrame) {
      if (!groundBeamsMesh().parent) this.scene.add(groundBeamsMesh());
      this._beamKey = [NaN, NaN, NaN, NaN, NaN, NaN, NaN];
      this._beamPlace = (lat, d, out) => {
        const f = this._beamFrame, x = f.x + f.fx * (f.z0 + d) + f.fz * lat, z = f.z + f.fz * (f.z0 + d) - f.fx * lat;
        out[0] = x; out[2] = z;
        out[1] = (f.air ? this.slopeHeight(x, z, f.y) : this.getGroundHeight(x, z, 'car', f.y)) + 0.1;
      };
      this._beamFrame = { x: 0, y: 0, z: 0, fx: 0, fz: 1, z0: 0, air: false };
    }
    const mode = this.activeMode, e = this.entities[mode], high = !!this.highBeam;
    const fade = Math.min(1, beamScale);
    let beam = null, z0 = 0;
    if (e && beamScale > 0.01 && !(this.lightsOut && mode === 'car')) {
      if (mode === 'car') {
        const spec = e.lightSpec || T3, lampX = spec.headlight[0];
        z0 = spec.zFront;
        beam = high
          ? { lampX, s0: 0.45, spread: 0.12, d0: 0.4, hot: 20, reach: 68, strength: 0.42 * fade }
          : { lampX, s0: 0.35, spread: 0.1, d0: 0.4, hot: 10, reach: 30, strength: 0.3 * fade };
      } else if (mode === 'cyclist' || mode === 'cargobike') {
        z0 = mode === 'cargobike' ? 1.4 : 0.7;
        beam = { lampX: 0, s0: 0.3, spread: 0.12, d0: 0.2, hot: 6, reach: 20, strength: 0.3 * fade };
      } else if (mode === 'rhb' && !this.rhbPassenger) {
        z0 = 2.4;
        beam = high
          ? { lampX: 0.8, s0: 0.8, spread: 0.12, d0: 0.4, hot: 26, reach: 95, strength: 0.5 * fade }
          : { lampX: 0.8, s0: 0.8, spread: 0.16, d0: 0.4, hot: 12, reach: 46, strength: 0.4 * fade };
      } else if (mode === 'snowcat') {
        z0 = SNOWCAT_MODEL.head[2];
        beam = high
          ? { lampX: 0.8, s0: 1.0, spread: 0.24, d0: 0.4, hot: 16, reach: 62, strength: 0.6 * fade }
          : { lampX: 0.8, s0: 1.0, spread: 0.3, d0: 0.4, hot: 8, reach: 36, strength: 0.48 * fade };
      } else if (mode === 'helicopter') {
        // the landing light's spot on the ground ahead and below; the searchlight narrower and brighter
        const L = HELI_LANDING_LIGHT, p = e.position;
        const agl = Math.max(0, p.y - surfaceHeight(p.x, p.z)), slant = Math.max(L.minRange, agl / Math.sin(L.down));
        const range = high ? L.highDistance : L.distance, r = slant * Math.tan(high ? L.highAngle : L.angle);
        const h = agl / Math.tan(L.down), far = 1 - THREE.MathUtils.smoothstep(slant, range * 0.5, range);
        if (far > 0.01) {
          z0 = 0;
          beam = { lampX: 0, s0: r * 0.75, spread: 0, d0: Math.max(0, h - 1.7 * r), rise: Math.max(0, h - 1.7 * r), hot: h, reach: h + 1.7 * r, strength: (high ? 0.4 : 0.28) * fade * far };
        }
      }
    }
    if (!beam) { setPlayerBeam(null); return; }
    const f = this._beamFrame, k = this._beamKey, p = e.position;
    const moved = Math.abs(k[0] - p.x) > 0.3 || Math.abs(k[1] - p.z) > 0.3 || Math.abs(k[2] - e.heading) > 0.004
      || Math.abs(k[3] - beam.strength) > 0.01 || k[4] !== (high ? 1 : 0) || k[5] !== z0 || k[6] !== beam.lampX + beam.reach;
    if (moved) {
      k[0] = p.x; k[1] = p.z; k[2] = e.heading; k[3] = beam.strength; k[4] = high ? 1 : 0; k[5] = z0; k[6] = beam.lampX + beam.reach;
      f.x = p.x; f.y = mode === 'helicopter' ? surfaceHeight(p.x, p.z) : p.y; f.z = p.z;
      f.fx = Math.sin(e.heading); f.fz = Math.cos(e.heading); f.z0 = z0; f.air = mode === 'helicopter';
    }
    setPlayerBeam(beam, this._beamPlace, moved);
  }

  updatePerson(dt) {
    const p = this.entities.person;
    const maxSpeed = 8.2;
    const turnRate = 2.6;

    let targetSpeed = 0;
    if (this.keys.forward) targetSpeed = maxSpeed * this.keys.forward;
    else if (this.keys.backward) targetSpeed = -maxSpeed * 0.65 * this.keys.backward;

    p.heading += turnRate * dt * this.turnInput(dt);

    // Uphill the walk slows with the grade (rise over run along the way it goes): ~half the pace up 30°, at most
    // down to 40 %; downhill as ever. Smoothed, so a kerb or a stair does not jerk the pace.
    let climb = 1;
    if (targetSpeed !== 0) {
      const sin = Math.sin(p.heading), cos = Math.cos(p.heading), y = p.position.y, d = 0.6;
      const front = this.getGroundHeight(p.position.x + sin * d, p.position.z + cos * d, 'person', y);
      const back = this.getGroundHeight(p.position.x - sin * d, p.position.z - cos * d, 'person', y);
      const grade = (front - back) / (2 * d) * Math.sign(targetSpeed);
      if (grade > 0 && Number.isFinite(grade)) climb = Math.max(0.4, 1 - 0.9 * grade);
    }
    p.climb = (p.climb ?? 1) + (climb - (p.climb ?? 1)) * (1 - Math.exp(-dt / 0.3));
    targetSpeed *= p.climb;

    const accelerating = Math.abs(targetSpeed) > Math.abs(p.speed) && p.speed * targetSpeed >= 0;
    const acceleration = accelerating ? 5.5 * Math.abs(targetSpeed) / maxSpeed : 12;
    p.speed += Math.max(-acceleration * dt, Math.min(acceleration * dt, targetSpeed - p.speed));

    const fromX = p.position.x, fromZ = p.position.z;
    p.position.x += Math.sin(p.heading) * p.speed * dt;
    p.position.z += Math.cos(p.heading) * p.speed * dt;
    this.resolveHorizontalCollision(p.position, 0.48, null, p);
    this.keepOutOfBuildings(p.position, 0.48);
    // (against a wall nobody runs on the spot: the pace is what there is of way)
    if (dt > 0 && Math.abs(p.speed) > 0.5) {
      const went = ((p.position.x - fromX) * Math.sin(p.heading) + (p.position.z - fromZ) * Math.cos(p.heading)) / dt * Math.sign(p.speed);
      if (went < Math.abs(p.speed) * 0.7) p.speed += (Math.max(0, went) * Math.sign(p.speed) - p.speed) * (1 - Math.exp(-dt / 0.06));
    }

    // The feet keep to the ground: whoever stood on it and has not jumped goes down with it over a slope, a kerb or a
    // stair (WALK.stepDown at once), instead of falling anew from rest in every frame and trailing over the hill
    const groundY = this.getGroundHeight(p.position.x, p.position.z, 'person', p.position.y);
    const drop = p.position.y - groundY;
    if (p.grounded && drop > 0 && p.verticalVel <= 0 && drop <= Math.max(WALK.stepDown, Math.abs(p.speed) * dt * 1.2)) {
      p.position.y = groundY;
      p.verticalVel = 0;
    }
    // A jump asked for a moment before landing still counts, and so does one just over an edge
    p.jumpAsked = this.keys.up ? WALK.jumpBuffer : Math.max(0, (p.jumpAsked || 0) - dt);
    p.offGround = p.position.y <= groundY + 0.02 ? 0 : (p.offGround || 0) + dt;
    if (p.jumpAsked > 0 && p.verticalVel <= 0 && (p.offGround === 0 || (p.leftEdge && p.offGround < WALK.edgeGrace))) {
      p.verticalVel = 5.2;
      p.jumpAsked = 0;
      p.leftEdge = false;
    } else if (p.offGround === 0) p.leftEdge = true; // (off the ground from here without a jump: over an edge)
    p.verticalVel -= 14.5 * dt;
    p.position.y += p.verticalVel * dt;
    if (p.position.y < groundY) {
      p.position.y = groundY;
      p.verticalVel = 0;
    }
    p.grounded = p.position.y <= groundY + 0.001 && p.verticalVel <= 0;
  }

  // The real forces (js/vehicle-dynamics.js) on wheeled vehicle `e` this frame, or null for the plain handling (a mission
  // that reckons slope and tyres itself; `freePhysics`: js/gta-damage.js). The slope is read off the terrain over the
  // wheelbase and the track (not off the kerbs) and smoothed; the ground under it ten times a second (`groundUnder`).
  roadForces(e, dt, kind, drive, mass, half, track) {
    if (!this.freePhysics?.()) { e._forces = null; return null; }
    const fresh = !e._forces;
    const f = e._forces ??= { drive, dyn: null, mass, grade: 0, bank: 0, ground: { ...DRY_ROAD }, damage: null, wait: 0, x: 0, z: 0 };
    f.drive = drive; f.dyn = DYNAMICS[kind]; f.mass = mass;
    f.damage = e.damage || null;
    const { x, y, z } = e.position, fx = Math.sin(e.heading), fz = Math.cos(e.heading);
    const jumped = fresh || Math.hypot(x - f.x, z - f.z) > 12; // (put somewhere else)
    f.x = x; f.z = z;
    const ease = jumped ? 1 : 1 - Math.exp(-dt / 0.12), at = (dx, dz) => this.slopeHeight(x + dx, z + dz, y);
    const grade = (at(fx * half, fz * half) - at(-fx * half, -fz * half)) / (2 * half);
    const bank = track ? (at(fz * track, -fx * track) - at(-fz * track, fx * track)) / (2 * track) : 0;
    if (Number.isFinite(grade)) f.grade += (Math.max(-1.5, Math.min(1.5, grade)) - f.grade) * ease;
    if (Number.isFinite(bank)) f.bank += (Math.max(-1.5, Math.min(1.5, bank)) - f.bank) * ease;
    f.wait -= dt;
    if (this.groundUnder && (jumped || f.wait <= 0)) { f.wait = 0.1; this.groundUnder(x, z, f.ground); }
    return f;
  }

  // The car's height: on the ground, or over a crest taken fast for a moment above it (js/vehicle-dynamics.js takeOff), down
  // again by gravity, the springs taking the landing. `c.hop` in the air: { v (m/s up), ground (under it, a frame ago), x, z }
  stepHop(c, dt, may) {
    const p = c.position, x = p.x, z = p.z;
    if (c.hop) {
      const h = c.hop, ground = this.getGroundHeight(x, z, 'car', p.y), was = h.ground;
      h.v -= 9.81 * dt;
      h.ground = ground;
      let y = p.y + h.v * dt;
      if (y > ground + HOP.high) { y = ground + HOP.high; h.v = Math.min(h.v, (ground - was) / Math.max(dt, 1e-3)); } // (down a steep hill it skims along)
      if (may && y > ground && Math.hypot(x - h.x, z - h.z) < 12) { p.y = y; h.x = x; h.z = z; return; }
      const hard = Math.max(0, Math.min(3.5, (ground - was) / dt - h.v));
      c.hop = null;
      p.y = ground;
      if (may) { c.heaveVel -= 0.32 * hard; c.pitchVel += 0.05 * hard; }
      return;
    }
    p.y = this.rollHeight(c, 'car', dt);
    if (!may || Math.abs(c.speed) < HOP.minSpeed) return;
    const dx = Math.sin(c.heading) * c.speed * HOP.look, dz = Math.cos(c.heading) * c.speed * HOP.look, y = p.y;
    const v = takeOff(c.speed, this.slopeHeight(x - dx, z - dz, y), this.slopeHeight(x, z, y), this.slopeHeight(x + dx, z + dz, y));
    if (v === null) return;
    c.hop = { v, x, z, ground: y };
    c.heaveVel += 0.35; // (the wheels hang out of the springs)
  }

  // A blow from the side can throw the car onto two wheels, or over (`push`: m/s, + lifts its left side)
  tipKick(c, push) {
    if (c !== this.entities.car || !c.tip || c.tip.down || Math.abs(push) < 3) return;
    c.tip.v += push * c.tip.kick;
  }

  updateCar(dt) {
    if (dt <= 0) return;
    const c = this.entities.car;
    const CAR = c.drive || CAR_DRIVE; // (another body's handling, js/gta.js setPlayerCarBody)
    const real = this.roadForces(c, dt, c.dynamics || 't3', CAR, playerMass('car', c.dims), CAR.wheelbase / 2, 0.8);
    const cosGrade = real ? 1 / Math.sqrt(1 + real.grade * real.grade) : 1, down = real ? 9.81 * real.grade * cosGrade : 0;
    const tyres = real ? gripFor(CAR.grip, real.dyn, real.ground, cosGrade) : CAR.grip, hold = tyres / CAR.grip;
    // (a mission that reckons slope and tyres itself can still have it turn on its two axles, with the handbrake: `axles` in its table)
    const dyn = real ? real.dyn : CAR.axles ? DYNAMICS[c.dynamics || 't3'] : null;
    const hurt = c.damage || null;
    // Off the ground: over a crest (hop), or where a mission has it fly (the quad over its mounds): no drive, no brakes, no steering
    const flying = !!real && (!!c.hop || !!c.airborne);
    // Over its outer wheels, or on its side (js/vehicle-dynamics.js stepTip): there it only slides. (Not the buses: js/vbd.js poses them)
    const tip = real && c.dynamics !== 'bus' ? c.tip ??= { a: 0, v: 0, down: 0, t: 0, kick: 0, was: 0, stays: false, rising: false } : c.tip = null;
    if (tip) tip.stays = c.dynamics !== 'quad' && c.dynamics !== 'plough'; // (js/gta-damage.js: the tow truck, or another car)
    const tipHalf = (c.dims?.halfW ?? PARKED_T3.halfW) * 0.9, tipTop = tip ? tipHeight(real.dyn, CAR.wheelbase) : 0;
    if (tip) tip.kick = tipKickOf(tipTop);

    let throttle = 0;
    if (this.keys.forward) throttle = this.keys.forward;
    else if (this.keys.backward) throttle = -this.keys.backward;

    const braking = c.speed * throttle < 0;
    // The handbrake (setHandbrake): it locks the rear wheels, and with them what drives them
    const axles = dyn?.front ? this._axles ??= {} : null, handbrake = axles && this.handbrakeOn && !flying ? 1 : 0;
    c.handbrake = handbrake;
    if (handbrake && !braking) throttle *= dyn.layout === 'fwd' ? 1 : dyn.layout === 'awd' ? 0.4 : 0;

    const steerInput = this.turnInput(dt);

    const prevX = c.position.x;
    const prevZ = c.position.z;
    c.prevX = prevX;
    c.prevZ = prevZ;
    // Short steps keep grip, impacts and suspension consistent at different display rates.
    const steps = Math.ceil(dt * 120);
    const step = dt / steps;
    const steerResponse = 1 - Math.exp(-10 * step);
    const yawResponse = 1 - Math.exp(-5 * step);
    const tireResponse = 1 - Math.exp(-4 * step);
    for (let i = 0; i < steps; i++) {
      const sin = Math.sin(c.heading), cos = Math.cos(c.heading);
      const vx = sin * c.speed + c.vx, vz = cos * c.speed + c.vz;
      const forward = vx * sin + vz * cos;
      const sideways = vx * cos - vz * sin;
      const lying = !!tip?.down;
      let speed = lying ? Math.sign(forward) * Math.max(0, Math.abs(forward) - 5 * step) : flying ? forward / (1 + 0.0008 * Math.abs(forward) * step) : real ? stepSpeed(forward, throttle, step, real) : driveSpeed(forward, throttle, step, CAR);
      const acceleration = (speed - forward) / step;
      // Braking and cornering share tire grip; air resistance does not use it.
      const tireAcceleration = acceleration + CAR.drag * forward * Math.abs(forward) + down;
      // (in the open world some of it is always left to steer with: an ABS)
      const grip = lying ? 5 : flying ? 0.35 : Math.sqrt(Math.max(dyn ? (0.45 * tyres) ** 2 : 0, tyres ** 2 - tireAcceleration ** 2));

      // Full lock at parking speeds, progressively less steering at road speeds.
      const turn = CAR.wheelbase * CAR.cornering * hold;
      const maxSteer = Math.atan(turn / Math.max(speed * speed, turn / Math.tan(0.60))) * (hurt ? hurt.steer : 1);
      // (a bent axle draws to its side as soon as it rolls)
      const astray = hurt ? hurt.pull * Math.min(1, Math.abs(speed) / 6) * maxSteer : 0;
      // (on two axles, js/vehicle-dynamics.js stepAxles: how much of that counts; slowly it rolls where the wheels point)
      const two = !axles || lying || flying ? 0 : Math.max(0, Math.min(1, (Math.abs(speed) - AXLES.slow) / (AXLES.fast - AXLES.slow)));
      const into = two && !handbrake ? casterAngle(speed, sideways + CAR.wheelbase * (1 - dyn.front) * c.angularVel) * two : 0;
      // (a driver who steers against the slide gets the lock for it)
      const lock = into * steerInput > 0 ? maxSteer + Math.min(0.3, Math.abs(into)) : maxSteer;
      c.steerAngle += (Math.max(-0.6, Math.min(0.6, steerInput * lock + into)) + astray - c.steerAngle) * steerResponse;
      const yawLimit = grip / Math.max(2, Math.abs(speed));
      const targetYaw = Math.max(-yawLimit, Math.min(yawLimit, lying ? 0 : speed * Math.tan(two ? steerInput * maxSteer + astray : c.steerAngle) / CAR.wheelbase));
      // Collision spin remains part of the yaw velocity; the tires gradually regain control.
      const yawStep = grip * 0.65 * step;
      let spin = Math.max(-yawStep, Math.min(yawStep, (targetYaw - c.angularVel) * yawResponse)), pushed = null;
      if (two) {
        const f = this._axleIn ??= {};
        f.u = speed; f.v = sideways; f.w = c.angularVel; f.steer = c.steerAngle; f.ax = acceleration + down; f.grip = tyres; f.base = CAR.wheelbase; f.dyn = dyn; f.brake = handbrake; f.target = targetYaw;
        pushed = stepAxles(f, axles);
        spin += (pushed.aw * step - spin) * two;
        speed -= Math.sign(speed) * Math.min(Math.abs(speed), pushed.drag * two * step);
      } else if (handbrake) speed -= Math.sign(speed) * Math.min(Math.abs(speed), 0.4 * tyres * step);
      c.angularVel += spin;
      c.heading += c.angularVel * step;

      // Turning the chassis must not instantly rotate its momentum. Tires remove sideways slip
      // with a bounded force; longitudinal momentum, including impacts, stays in speed.
      const nextSin = Math.sin(c.heading), nextCos = Math.cos(c.heading);
      const worldX = sin * speed + cos * sideways;
      const worldZ = cos * speed - sin * sideways;
      c.speed = worldX * nextSin + worldZ * nextCos;
      const slip = worldX * nextCos - worldZ * nextSin + (real && !flying && !lying ? crossPull(real.bank, speed, tyres) * step : 0);
      let correction = Math.max(-grip * step, Math.min(grip * step, -slip * tireResponse));
      if (pushed) correction += (pushed.ay * step - correction) * two;
      // Sideways off the road: the wheels dig into the meadow, and what stops them does not stop the body over them
      if (tip && !flying && !lying) correction -= Math.sign(slip) * Math.min(Math.abs(slip), digIn(slip, real.ground) * step);
      c.vx = nextCos * (slip + correction);
      c.vz = -nextSin * (slip + correction);
      c.position.x += (nextSin * c.speed + c.vx) * step;
      c.position.z += (nextCos * c.speed + c.vz) * step;
      // Rear-wheel steering (CAR.rearSteer: the front axle's distance ahead of the body's origin, m): the front axle
      // runs true and the tail swings out of the turn, so the origin moves sideways by −ω·a against the turn.
      if (CAR.rearSteer) {
        const k = -CAR.rearSteer * c.angularVel * step;
        c.position.x += nextCos * k;
        c.position.z -= nextSin * k;
      }
      this.resolveHorizontalCollision(c.position, 1.35, c);
      this.keepOutOfBuildings(c.position, 1.35);

      const targetPitch = -Math.max(-1, Math.min(1, flying ? 0 : (acceleration + down) / CAR.acceleration)) * 0.026;
      const targetRoll = Math.max(-0.09, Math.min(0.09, correction / step * 0.012));
      if (tip && stepTip(tip, step, flying ? 0 : swayed(tip, correction / step, step, tipHalf, tipTop), flying ? 0 : real.bank, tipHalf, tipTop, Math.hypot(c.speed, c.vx, c.vz) < 1) === 'over') this.onRollover?.(c, tip.down);
      c.pitchVel += ((targetPitch - c.chassisPivot.rotation.x) * 68 - c.pitchVel * 11.2) * step;
      c.rollVel += ((targetRoll - c.chassisPivot.rotation.z) * 68 - c.rollVel * 11.2) * step;
      c.chassisPivot.rotation.x = Math.max(-0.22, Math.min(0.22, c.chassisPivot.rotation.x + c.pitchVel * step));
      c.chassisPivot.rotation.z = Math.max(-0.26, Math.min(0.26, c.chassisPivot.rotation.z + c.rollVel * step));
      c.heaveVel += (-c.heaveY * 85 - c.heaveVel * 12) * step;
      c.heaveY = Math.max(-0.08, Math.min(0.14, c.heaveY + c.heaveVel * step));
    }
    // (how fast the rear tyres slide over the ground, m/s, for what is heard and seen of it: js/tyre-marks.js)
    const across = c.vx * Math.cos(c.heading) - c.vz * Math.sin(c.heading) - (axles ? CAR.wheelbase * dyn.front * c.angularVel : 0);
    c.skid = !dyn || flying ? 0 : handbrake ? Math.hypot(c.speed, across) : !axles || axles.slip > 1.15 ? Math.abs(across) : 0;
    // (in a slide the chase camera follows the way it goes, not its nose: one sees it stand across the road)
    const drift = axles && !flying && c.speed > 0 && Math.hypot(c.speed, c.vx, c.vz) > 3 ? Math.atan2(c.vx * Math.cos(c.heading) - c.vz * Math.sin(c.heading), c.speed) : 0;
    c.chaseYaw = (c.chaseYaw || 0) + ((Math.abs(drift) > 0.08 ? Math.max(-1.2, Math.min(1.2, drift)) * 0.8 : 0) - (c.chaseYaw || 0)) * (1 - Math.exp(-5 * dt));
    if (Math.abs(c.chaseYaw) < 1e-4) c.chaseYaw = 0;
    this.stepHop(c, dt, real && !c.airborne);
    c.chassisPivot.position.y = c.heaveY;

    if (c.indicator === 'left' || c.indicator === 'right') {
      const into = (c.indicator === 'left' ? 1 : -1) * c.steerAngle;
      if (into > 0.18) c.indicatorTurned = true;
      else if (c.indicatorTurned && into < 0.04) c.indicator = null;
    }
    c.indicatorPhase = c.indicator ? (c.indicatorPhase || 0) + dt : 0;
    const flash = c.indicator && c.indicatorPhase % 0.75 < 0.4 ? 1 : 0; // ~80 flashes a minute
    if (c.carState) {
      c.carState.value.x = braking ? 1 : 0;
      c.carState.value.y = c.indicator === 'left' || c.indicator === 'hazard' ? flash : 0;
      c.carState.value.z = c.indicator === 'right' || c.indicator === 'hazard' ? flash : 0;
      c.carState.value.w = c.speed < -0.2 ? 1 : 0;
    }

    const forwardDist = (c.position.x - prevX) * Math.sin(c.heading) + (c.position.z - prevZ) * Math.cos(c.heading);
    const rawWheelStep = forwardDist / (c.wheelRadius ?? 0.35);
    const wheelStep = Math.sign(rawWheelStep) * Math.min(Math.abs(rawWheelStep), 0.48);
    c.wheelSpin = (c.wheelSpin + wheelStep) % (Math.PI * 2);
    for (const w of c.wheels) {
      w.tire.rotation.x = c.wheelSpin + (w.isFront ? 0.0 : 0.55);
      if (w.isFront) {
        w.steerPivot.rotation.y = c.steerAngle;
      }
    }
  }

  // Tracked, so: no steering geometry and no sideways slip. Turning works at a standstill; the speed falls off with the
  // grade up to ~45° (beyond, it no longer climbs) and rises a little downhill; it goes anywhere on the relief, off the
  // roads as well, and stops at buildings and water like the others.
  updateSnowcat(dt) {
    if (dt <= 0) return;
    const s = this.entities.snowcat, D = SNOWCAT_DRIVE;
    let throttle = 0;
    if (this.keys.forward) throttle = this.keys.forward;
    else if (this.keys.backward) throttle = -this.keys.backward;
    const steer = this.turnInput(dt);

    // Grade along the heading (rise over run, positive uphill in the direction of travel)
    const sin = Math.sin(s.heading), cos = Math.cos(s.heading), y = s.position.y;
    const front = surfaceHeight(s.position.x + sin * D.length, s.position.z + cos * D.length, y);
    const back = surfaceHeight(s.position.x - sin * D.length, s.position.z - cos * D.length, y);
    const grade = (front - back) / (2 * D.length) * Math.sign(throttle || s.speed || 1);
    const climb = grade > 0 ? Math.max(0, 1 - grade / D.maxGrade) : Math.min(1.25, 1 - grade * 0.4);
    let target = throttle >= 0 ? throttle * D.speed * climb : throttle * D.reverseSpeed * climb;
    // (steeper than its tracks hold, over 45°: it slides down, whatever they do)
    const rise = (front - back) / (2 * D.length);
    if (Math.abs(rise) > D.maxGrade && this.freePhysics?.()) target -= Math.sign(rise) * Math.min(7, (Math.abs(rise) - D.maxGrade) * 9);
    const rate = throttle === 0 ? D.coast : target * s.speed < 0 ? D.brake : D.acceleration;
    s.speed += Math.max(-rate * dt, Math.min(rate * dt, target - s.speed));

    // Turning on the spot at full rate, a little slower at speed
    s.turnRate += (steer * D.turnRate * (1 - 0.35 * Math.min(1, Math.abs(s.speed) / D.speed)) - s.turnRate) * Math.min(1, dt * 6);
    s.heading += s.turnRate * dt;

    const x0 = s.position.x, z0 = s.position.z;
    s.position.x += Math.sin(s.heading) * s.speed * dt;
    s.position.z += Math.cos(s.heading) * s.speed * dt;
    const wantX = s.position.x, wantZ = s.position.z;
    this.resolveHorizontalCollision(s.position, 2.0, null, s);
    this.keepOutOfBuildings(s.position, 2.0);
    // Pushed back by a wall (or the shore): the push eats the speed into it
    const pushed = Math.hypot(s.position.x - wantX, s.position.z - wantZ);
    if (pushed > 0.01) {
      const moved = (s.position.x - x0) * Math.sin(s.heading) + (s.position.z - z0) * Math.cos(s.heading);
      s.speed = Math.abs(moved) < Math.abs(s.speed * dt) * 0.5 ? s.speed * 0.3 : s.speed;
    }
    s.position.y = this.rollHeight(s, 'snowcat', dt);

    // The belts run with the ground; turning drives them in opposite directions
    const forward = (s.position.x - x0) * Math.sin(s.heading) + (s.position.z - z0) * Math.cos(s.heading);
    const spin = s.turnRate * dt * D.track;
    s.trackPhases[0].value -= forward + spin; // left
    s.trackPhases[1].value -= forward - spin; // right
  }

  // The beacon turns whatever the mode (it is parked with its beacon on, until K switches it off): the reflector's lobe
  // on the dome and the glow sprite follow its angle, at night while driven also its orange spot. The road wheels roll
  // with the belts. Parked, it is a solid body for the traffic too (trafficBody, see main.js setTramBodies).
  animateSnowcat(elapsed = 0) {
    const s = this.entities.snowcat;
    if (!s?.beacon) return;
    if (s.beaconOn) s.beaconAngle = ((elapsed * BEACON_REV_PER_S) % 1) * Math.PI * 2;
    // The tiller swings towards its position at a steady hydraulic pace (~1.5 s from end to end), and so do the setter's plates
    const lift = s.model?.tillerLift;
    if (lift) {
      const dt = Math.min(0.1, Math.max(0, elapsed - (s._tillerTime ?? elapsed)));
      s._tillerTime = elapsed;
      const target = s.tillerRaised ? TILLER_RAISED : 0, step = (TILLER_RAISED / 1.5) * dt;
      lift.value += Math.max(-step, Math.min(step, target - lift.value));
      stepSetter(s.setter, { down: s.setterDown && !s.tillerRaised, ready: lift.value < 0.1, dt });
      // (each plate rides on the snow under it, on a cross slope too)
      for (const p of [s.setter.left, s.setter.right]) {
        let y = 0;
        if (p.s > 0.3) {
          const at = s.mesh.localToWorld((this._plateAt ??= new THREE.Vector3()).set(-p.u, 0, SETTER_PLATE_Z));
          y = Math.max(-0.3, Math.min(0.3, this.getGroundHeight(at.x, at.z, 'snowcat', at.y) - at.y));
        }
        p.y += (y - p.y) * Math.min(1, dt * 10);
      }
      s.model.pose(this.activeMode === 'snowcat');
    }
    const a = s.beaconAngle, sn = Math.sin(a), cs = Math.cos(a);
    s.beacon.on.value = s.beaconOn ? 1 : 0;
    s.beacon.dir.value.set(sn, cs);
    s.beacon.world.value.set(Math.sin(s.heading + a), 0, Math.cos(s.heading + a));
    const light = s.beaconLight;
    if (light?.visible) {
      const [x, y, z] = SNOWCAT_BEACON.pos, aim = 10;
      light.target.position.set(x + sn * aim, y - aim * Math.tan(SNOWCAT_BEACON.low.pitch), z + cs * aim);
    }
    const [left, right] = s.trackPhases;
    if (s.model && (left.value !== s._rolledLeft || right.value !== s._rolledRight)) {
      s._rolledLeft = left.value;
      s._rolledRight = right.value;
      s.model.rollWheels(left.value, right.value);
    }
    // The traffic's view of it: where it stands while parked, out of the way while driven (then it is the player)
    const body = this.snowcatTrafficBody;
    const parked = this.activeMode !== 'snowcat' && !s.hidden;
    body.x = body.prevX = parked ? s.position.x : 1e7;
    body.z = body.prevZ = parked ? s.position.z : 1e7;
    body.y = s.position.y;
    body.sin = Math.sin(s.heading);
    body.cos = Math.cos(s.heading);
    body.vx = body.vz = body.angularVel = 0;
  }

  // The parked snow groomer as a solid body for js/traffic.js (like the trams' sections: the cars brake behind it and
  // are pushed clear of it, it does not give way)
  get snowcatTrafficBody() {
    return this._snowcatTrafficBody ??= {
      x: 1e7, z: 1e7, prevX: 1e7, prevZ: 1e7, y: 0, sin: 0, cos: 1,
      halfW: SNOWCAT_MODEL.halfW, halfL: SNOWCAT_MODEL.halfL, mass: SNOWCAT_MODEL.mass, vx: 0, vz: 0, angularVel: 0, parked: 'snowcat'
    };
  }

  updateCyclist(dt, bike = this.entities.cyclist, mode = null) {
    if (!bike || typeof bike !== 'object') bike = this.entities.cyclist;
    mode ||= bike.type === 'cargobike' ? 'cargobike' : 'cyclist';
    const b = bike;
    if (b.driver) { b.driver(dt, this); return; } // (a mission moves it: js/missions-tourdesuisse.js)

    let throttle = 0;
    if (this.keys.forward) throttle = this.keys.forward;
    else if (this.keys.backward) throttle = -0.6 * this.keys.backward;

    const real = dt > 0 ? this.roadForces(b, dt, b.dynamics || mode, BICYCLE_DRIVE, DYNAMICS[mode].mass, 0.55, 0) : null;
    if (real) {
      const steps = Math.ceil(dt * 120);
      for (let i = 0; i < steps; i++) b.speed = stepSpeed(b.speed, throttle, dt / steps, real);
    } else b.speed = driveSpeed(b.speed, throttle, dt, BICYCLE_DRIVE);

    const turnInput = this.turnInput(dt);

    if (Math.abs(b.speed) > 0.15) {
      const dirSign = b.speed >= 0 ? 1 : -1;
      b.heading += turnInput * 2.15 * dirSign * dt;
    }

    b.position.x += Math.sin(b.heading) * b.speed * dt;
    b.position.z += Math.cos(b.heading) * b.speed * dt;
    this.resolveHorizontalCollision(b.position, 0.65, null, b);
    this.keepOutOfBuildings(b.position, 0.65);
    b.position.y = this.rollHeight(b, mode, dt);

    const targetLean = -turnInput * Math.min(1.0, Math.abs(b.speed) / 9.0) * 0.34;
    b.leanAngle += (targetLean - b.leanAngle) * Math.min(1, dt * 9);
    // Stopped: the rider puts the left foot down and the bike tips onto it (js/pedestrians.js PersonRig.ride footDown)
    const stopped = Math.abs(b.speed) < 0.35 && throttle <= 0 ? 1 : 0;
    b.footDown = (b.footDown || 0) + (stopped - (b.footDown || 0)) * (1 - Math.exp(-dt / 0.22));
    b.lookTime = stopped ? (b.lookTime || 0) + dt : 0;
    b.leanPivot.rotation.z = b.leanAngle - b.footDown * (mode === 'cargobike' ? 0.07 : 0.14);

    const distance = b.speed * dt;
    const rearRadius = b.rearWheelRadius || (mode === 'cargobike' ? 0.332 : 0.35);
    const frontRadius = b.frontWheelRadius || (mode === 'cargobike' ? 0.248 : 0.35);
    const rearWheelDelta = distance / rearRadius;
    b.frontWheel.rotation.x += distance / frontRadius;
    b.rearWheel.rotation.x += rearWheelDelta;
    // (the bars: the faster, the less they turn for the same bend)
    const steering = turnInput * 0.34 / (1 + Math.max(0, Math.abs(b.speed) - 4) / 6);
    b.gaze = (b.gaze || 0) + (turnInput * 0.4 - (b.gaze || 0)) * Math.min(1, dt * 5);
    if (b.frontSteerPivot) b.frontSteerPivot.rotation.y = steering;
    if (b.handlebarPivot) b.handlebarPivot.rotation.y = steering;
    if (b.bikeFrame?.steerPivot) b.bikeFrame.steerAngle = steering;

    // The cranks turn with the rear wheel through the gears while pedalling (~110 rpm at cruising speed) and
    // freewheel otherwise; the rider's feet follow the pedals (see poseCharacters)
    if (throttle > 0 && rearWheelDelta > 0) b.pedalPhase += rearWheelDelta / 3.2;
    b.crankPivot.rotation.x = b.pedalPhase;
    for (const pedal of b.pedals) pedal.rotation.x = -b.pedalPhase;
  }

  updateHelicopter(dt, elapsed) {
    const h = this.entities.helicopter;
    const hurt = h.damage || null, power = hurt ? hurt.power : 1; // (js/gta-damage.js, js/vehicle-damage.js heliEffects)
    const maxHorizSpeed = 250 / 3.6; // 250 km/h, the Rega H145's top speed in the game
    const maxVertSpeed = 16.0;

    let fwdInput = 0;
    if (this.keys.forward) fwdInput = this.keys.forward;
    else if (this.keys.backward) fwdInput = -this.keys.backward;

    let yawInput = this.turnInput(dt);

    let vertInput = 0;
    if (this.keys.up) vertInput = this.keys.up * power;
    else if (this.keys.down) vertInput = -this.keys.down;
    // (a hurt tail rotor lets it turn; without its engines it comes down on the turning rotor, still to be steered a little)
    const aloft = !!hurt && h.position.y > surfaceHeight(h.position.x, h.position.z) + 1;
    if (aloft) yawInput += hurt.drift;
    if (hurt?.dead) {
      fwdInput = aloft ? fwdInput * 0.3 : 0;
      vertInput = 0;
      h.verticalSpeed += (-7 - h.verticalSpeed) * Math.min(1, dt * 1.5);
    }

    if (fwdInput !== 0) {
      h.speed += fwdInput * 24.0 * dt;
      h.speed = Math.max(-maxHorizSpeed * power * 0.6, Math.min(maxHorizSpeed * power, h.speed));
    } else {
      h.speed *= Math.max(0, 1 - dt * 1.8);
    }

    if (vertInput !== 0) {
      h.verticalSpeed += vertInput * 22.0 * dt;
      h.verticalSpeed = Math.max(-maxVertSpeed, Math.min(maxVertSpeed, h.verticalSpeed));
    } else if (!hurt?.dead) {
      h.verticalSpeed *= Math.max(0, 1 - dt * 3.5);
    }

    h.heading += yawInput * 1.45 * dt;

    h.position.x += Math.sin(h.heading) * h.speed * dt;
    h.position.z += Math.cos(h.heading) * h.speed * dt;
    h.position.y += h.verticalSpeed * dt;

    // Davos' relief (and the bridge decks) is the floor; the ceiling a height over the sea (heliCeiling): no climb
    // above it, and one that is above it anyway (a save from before) sinks back gently instead of dropping
    const floor = surfaceHeight(h.position.x, h.position.z) + 0.25;
    if (h.position.y < floor) {
      // (how fast into it: down, and forwards into a rising slope; what is left of the speed after a hard one is little)
      const fx = Math.sin(h.heading), fz = Math.cos(h.heading), way = Math.sign(h.speed) * 3;
      const rise = Math.max(0, (surfaceHeight(h.position.x + fx * way, h.position.z + fz * way) + 0.25 - floor) / 3);
      const into = (rise * Math.abs(h.speed) - h.verticalSpeed) / Math.sqrt(1 + rise * rise);
      this.reportCollision(h, groundCollider, 'ground', h.position.x, floor, h.position.z, 0, 1, 0, into);
      if (into > 8) h.speed *= 0.4;
      h.verticalSpeed = Math.max(0, h.verticalSpeed);
    }
    const ceiling = heliCeiling(floor);
    if (h.position.y > ceiling) {
      h.position.y = Math.max(ceiling, h.position.y - maxVertSpeed * dt);
      h.verticalSpeed = Math.min(0, h.verticalSpeed);
    }
    h.position.y = Math.max(floor, h.position.y);
    const wasX = h.position.x, wasZ = h.position.z;
    this.resolveHorizontalCollision(h.position, 4.5, null, h);
    // (pushed back by a wall: the speed into it is gone)
    const back = -Math.sign(h.speed) * ((h.position.x - wasX) * Math.sin(h.heading) + (h.position.z - wasZ) * Math.cos(h.heading));
    if (back > 1e-4) h.speed *= 1 - 0.85 * Math.min(1, back / Math.max(1e-3, Math.abs(h.speed) * dt));

    // The registered air obstacles (power lines, material cables, masts): the helicopter is thrown back off them, its
    // speed gone (a wire strike; the fuselage and the rotor disc as one 5 m ball)
    const strike = airObstacleContact(groundHeight, h.position.x, h.position.y + 1.7, h.position.z, 5);
    if (strike) {
      const push = strike.depth + 0.3;
      h.position.x += strike.nx * push;
      h.position.z += strike.nz * push;
      h.position.y = Math.max(floor, h.position.y + strike.ny * push);
      this.reportCollision(h, airObstacleCollider, 'post', strike.x, strike.y, strike.z, strike.nx, strike.ny, strike.nz, Math.hypot(h.speed, h.verticalSpeed));
      h.speed *= -0.25;
      h.verticalSpeed = strike.ny * Math.max(2, Math.abs(h.verticalSpeed) * 0.4);
      h.airStrike = { kind: strike.kind, at: elapsed };
    }

    const targetPitch = (h.speed / maxHorizSpeed) * 0.24;
    const targetRoll = -yawInput * 0.28;
    h.pitchAngle += (targetPitch - h.pitchAngle) * Math.min(1, dt * 5);
    h.rollAngle += (targetRoll - h.rollAngle) * Math.min(1, dt * 5);

    h.tiltPivot.rotation.x = h.pitchAngle;
    h.tiltPivot.rotation.z = h.rollAngle + (aloft ? Math.sin(elapsed * 23) * 0.022 * hurt.shake : 0);
    h.tiltPivot.position.y = Math.sin(elapsed * 2.6) * 0.18;
  }
}

export { ThirdPersonControllerManager };
