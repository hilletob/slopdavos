import * as THREE from 'three/webgpu';
import { uniform, vec3 } from 'three/tsl';
import { surfaceHeight, groundHeight, deckHeight, ROAD_TOP, SIDEWALK_TOP, sidewalkRise } from './terrain.js';
import {
  TOWN_BOUNDS,
  getTownBoundsAtZ,
  isTypingInField,
  blockAt,
  defaultSpawn,
  waterAt
} from './city-config.js';
import { cityUniforms, createCarPaintMaterial, createContactShadowMaterial } from './tsl-materials.js';
import {
  buildHelicopterBodyGeometry,
  buildHelicopterMainRotorGeometry,
  buildHelicopterTailRotorGeometry,
  createLoftedHelicopterMaterial,
  H145
} from './actor-models.js';
import { PersonCrowd, PersonRig } from './pedestrians.js';
import { applyFigure, chosenFigure } from './player-figure.js';
import { loadPersonClips } from './person-clips.js';
import { createVehicleHeadlight, placeVehicleHeadlight } from './vehicle-lights.js';
import { QUALITY } from './quality.js';
import { FRAME } from './davos-frame.js';
import { airObstacleContact } from './air-obstacle-field.js';
import { groundBeamsMesh, setPlayerBeam } from './ground-beams.js';
import { T3, createVwT3Van } from './vw-t3.js';
import { buildSnowcatModel, SNOWCAT_MODEL, BEACON_REV_PER_S, TILLER_RAISED, ARM } from './snowcat.js';
import { stepSetter } from './track-setter.js';
import { inPointRing as pointInRing } from './ring.js';
import { VEHICLE_SPECS, playerMass } from './vehicle-specs.js';

// js/controllers.js
// Sculpted, non-blocky GTA 6-style 3D models, animations, and physics controllers
// for Third-Person Navigation:
// 1. Person (Skinned Pedestrian: planted-footstep IK walk/run/jump, see pedestrians.js)
// 2. Car (VW T3 Transporter / Caravelle bus, royal blue with a white roof, see vw-t3.js)
// 3. Cyclist (Sculpted Road Cyclist with Drop-Bar Frame & Aero Helmet)
// 4. Cargo Bike (front-loader frame with an upright rider)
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
const SETTER_PLATE_Z = ARM.joint[1]; // m: where its plates lie on the snow
const SETTER_BACK = 3.3; // m behind the groomer's middle: where js/groom-map.js stamps what the tiller and the setter leave
// Night lights of the driven vehicle (only the active one is lit, and only from dusk on; `L` toggles the high beam).
// All are plain unshadowed spots, so they stay clustered (no shader rebuild when toggled) and at most 3 burn at once.
// Beams: intensity (cd-like), reach (m), half-angle & penumbra, downward pitch and toe-out (rad); a decay of 1.6
// instead of 2 stands in for the reflector's hot spot near the cutoff, so a beam carries along the road instead of
// pooling just in front of the bumper.
// VW T3: low beam with its hot spot ~13 m ahead and the cone's soft upper edge near the horizon; high beam lifted to
// just under the horizon, narrower and about eight times as strong
const CAR_BEAMS = {
  low: { intensity: 340, distance: 60, angle: 0.13, penumbra: 0.7, pitch: 0.066, toeOut: 0.012, decay: 1.6 },
  high: { intensity: 2600, distance: 150, angle: 0.15, penumbra: 0.6, pitch: 0.012, toeOut: 0.018, decay: 1.6 }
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

function addBikeTube(parent, start, end, radius, material, radialSegments = 8) {
  const a = new THREE.Vector3(...start);
  const b = new THREE.Vector3(...end);
  const axis = b.clone().sub(a);
  const tube = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, axis.length(), radialSegments),
    material
  );
  tube.position.copy(a).add(b).multiplyScalar(0.5);
  tube.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize());
  parent.add(tube);
  return tube;
}

function addBikeBox(parent, size, position, material) {
  const box = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  box.position.set(...position);
  parent.add(box);
  return box;
}

function addBikeBeam(parent, start, end, startRadius, endRadius, material, radialSegments = 10) {
  const a = new THREE.Vector3(...start);
  const b = new THREE.Vector3(...end);
  const axis = b.clone().sub(a);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(endRadius, startRadius, axis.length(), radialSegments),
    material
  );
  beam.position.copy(a).add(b).multiplyScalar(0.5);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize());
  parent.add(beam);
  return beam;
}

function alignBikeLink(link, start, end) {
  const a = new THREE.Vector3(...start);
  const b = new THREE.Vector3(...end);
  const axis = b.clone().sub(a);
  link.position.copy(a).add(b).multiplyScalar(0.5);
  link.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize());
  link.scale.y = axis.length();
}

// Sweep a rounded rectangular aluminium section through the curved cargo frame.
// Indexed rings keep the painted faces smooth where the rails converge in plan view.
function createCargoRailGeometry(side) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.033, 0.31, -0.49),
    new THREE.Vector3(side * 0.105, 0.27, -0.30),
    new THREE.Vector3(side * 0.208, 0.25, -0.075),
    new THREE.Vector3(side * 0.208, 0.25, 0.25),
    new THREE.Vector3(side * 0.208, 0.25, 0.49),
    new THREE.Vector3(side * 0.177, 0.31, 0.595),
    new THREE.Vector3(side * 0.094, 0.48, 0.69),
    new THREE.Vector3(side * 0.025, 0.61, 0.745)
  ], false, 'centripetal');
  const positions = [], indices = [];
  const rings = 80, segments = 20;
  for (let i = 0; i <= rings; i++) {
    const center = curve.getPoint(i / rings);
    const tangent = curve.getTangent(i / rings).normalize();
    const across = new THREE.Vector3(1, 0, 0).addScaledVector(tangent, -tangent.x).normalize();
    const up = new THREE.Vector3().crossVectors(tangent, across).normalize();
    for (let j = 0; j < segments; j++) {
      const a = j / segments * Math.PI * 2;
      const c = Math.cos(a), t = Math.sin(a);
      const x = Math.sign(c) * Math.pow(Math.abs(c), 0.35) * 0.020;
      const y = Math.sign(t) * Math.pow(Math.abs(t), 0.35) * 0.037;
      const point = center.clone().addScaledVector(across, x).addScaledVector(up, y);
      positions.push(point.x, point.y, point.z);
      if (i) {
        const prev = (i - 1) * segments + j, next = (j + 1) % segments;
        indices.push(prev, (i - 1) * segments + next, i * segments + j,
          (i - 1) * segments + next, i * segments + next, i * segments + j);
      }
    }
  }
  for (const ring of [0, rings]) {
    const center = curve.getPoint(ring / rings);
    const index = positions.length / 3;
    positions.push(center.x, center.y, center.z);
    for (let j = 0; j < segments; j++) {
      const a = ring * segments + j, b = ring * segments + (j + 1) % segments;
      indices.push(index, ring === 0 ? b : a, ring === 0 ? a : b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createBikeSpokeGeometry(radius) {
  const positions = [];
  const indices = [];
  const spokeRadius = 0.00135;
  const sides = 6;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 16; i++) {
      const startAngle = i * Math.PI / 8;
      const endAngle = startAngle + (i % 2 === 0 ? Math.PI / 8 : -Math.PI / 8);
      const start = [side * 0.024, Math.cos(startAngle) * 0.044, Math.sin(startAngle) * 0.044];
      const end = [side * 0.008, Math.cos(endAngle) * (radius - 0.047), Math.sin(endAngle) * (radius - 0.047)];
      const axis = [end[0] - start[0], end[1] - start[1], end[2] - start[2]];
      const length = Math.hypot(...axis) || 1;
      const around = [0, axis[2] / length, -axis[1] / length];
      const base = positions.length / 3;
      for (const point of [start, end]) {
        for (let j = 0; j < sides; j++) {
          const angle = j * Math.PI * 2 / sides;
          positions.push(
            point[0] + Math.cos(angle) * spokeRadius,
            point[1] + Math.sin(angle) * around[1] * spokeRadius,
            point[2] + Math.sin(angle) * around[2] * spokeRadius
          );
        }
      }
      for (let j = 0; j < sides; j++) {
        const next = (j + 1) % sides;
        const a = base + j, b = base + next, c = base + sides + j, d = base + sides + next;
        indices.push(a, c, b, b, c, d);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createBikeAnnulusGeometry(innerRadius, outerRadius, segments = 48) {
  const positions = [];
  const indices = [];
  for (let i = 0; i <= segments; i++) {
    const angle = i / segments * Math.PI * 2;
    const c = Math.cos(angle), s = Math.sin(angle);
    positions.push(innerRadius * c, innerRadius * s, 0, outerRadius * c, outerRadius * s, 0);
    if (i === 0) continue;
    const a = (i - 1) * 2, b = a + 1, c0 = i * 2, d = c0 + 1;
    indices.push(a, c0, b, b, c0, d);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createBikeFenderGeometry(radius, width = 0.047, startAngle = 0, endAngle = Math.PI) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const segments = 28;
  const outerRadius = radius + 0.014;
  for (let i = 0; i <= segments; i++) {
    const angle = startAngle + i / segments * (endAngle - startAngle);
    const y = Math.sin(angle) * outerRadius;
    const z = Math.cos(angle) * outerRadius;
    positions.push(-width * 0.5, y, z, width * 0.5, y, z);
    uvs.push(0, i / segments, 1, i / segments);
    if (i === 0) continue;
    const a = (i - 1) * 2, b = a + 1, c = i * 2, d = c + 1;
    indices.push(a, c, b, b, c, d);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function roundedBikeShape(width, height, radius) {
  const x = width * 0.5, y = height * 0.5, r = Math.min(radius, x, y);
  const shape = new THREE.Shape();
  shape.moveTo(-x + r, -y);
  shape.lineTo(x - r, -y);
  shape.quadraticCurveTo(x, -y, x, -y + r);
  shape.lineTo(x, y - r);
  shape.quadraticCurveTo(x, y, x - r, y);
  shape.lineTo(-x + r, y);
  shape.quadraticCurveTo(-x, y, -x, y - r);
  shape.lineTo(-x, -y + r);
  shape.quadraticCurveTo(-x, -y, -x + r, -y);
  return shape;
}

function addBikeCable(parent, points, material, radius = 0.0032) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
  const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, radius, 5, false), material);
  parent.add(cable);
  return cable;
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
    this.activeMode = 'car'; // 'person' | 'car' | 'cyclist' | 'cargobike' | 'helicopter' | 'snowcat' | 'rhb'
    this.railway = null; // js/rhb.js, for the rhb mode (setRailway)
    this.rhbPassenger = null; // the train the player rides in as a passenger (the rhb mode without the controls, js/gta.js)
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
      rhb: this.createRhBEntity()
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
  reportCollision(a, b, kind, x, y, z, nx, ny, nz, speed) {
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
    if (this.directionalSteering === on) return;
    this.directionalSteering = on;
    for (const source of ['touch', 'gamepad']) if (this._stickDirections[source]) this._dropStick(source);
  }

  // Walking by the camera's view (a touch screen, js/touch-controls.js): on foot behind the chase camera the stick pushed
  // up walks away from the camera, pushed to a side walks to that side of the screen, pulled down comes toward the
  // camera; the figure turns that way at once and the camera keeps its view meanwhile. js/main.js hands over the
  // camera as `cameraFrame`: { active() (the chase camera is on), yaw() (the heading the camera looks along), turn(d)
  // (turns the camera's view by d against the figure) }. Not where a mission moves the figure itself (personDriver:
  // skis, a board) or under the bird's-eye camera (directionalSteering: north up).
  _cameraSteered() {
    const frame = this.cameraFrame;
    return !this.directionalSteering && this.activeMode === 'person' && !this.personDriver && !!frame && !!frame.active();
  }

  // A touch screen's pedals (the actions 'gas' and 'brake', js/main.js): in a wheeled vehicle the stick only steers
  // and the two buttons drive. The gas is the throttle. The brake, pressed while rolling, brakes to a stand and holds
  // it, whichever way the vehicle rolls and whatever else asks for throttle; pressed while standing, it backs up for
  // as long as it is held (brakeReverses says which a press does: the button's label).
  setGas(on) {
    this._gasHeld = !!on;
    this._syncPedals();
  }

  setBrake(on) {
    on = !!on;
    if (on && !this._brakeHeld) this._brakeBacks = this.brakeReverses();
    this._brakeHeld = on;
    this._syncPedals();
  }

  /** Whether the brake pedal backs up now (the vehicle stands) instead of braking */
  brakeReverses() {
    if (this._brakeHeld) return !!this._brakeBacks;
    return this._wheeled() && Math.abs(this.getActiveEntity()?.speed || 0) <= (this.pedalStill ? 1 : 0.5);
  }

  _syncPedals() {
    const wheeled = this._wheeled();
    if (this._brakeHeld && wheeled) {
      const speed = this.getActiveEntity()?.speed || 0;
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
    this._brakeHeld = false; this._brake = null; this._gasHeld = false; this._pedalKeys = {};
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

  // The RhB trains (js/rhb.js buildRhB): in the rhb mode the player drives one of them
  setRailway(railway) {
    this.railway = railway;
  }

  // `passenger`: a train of js/rhb.js to ride in (the rhb mode without the controls); `train`: the train to drive
  // (otherwise the first one on the map)
  setMode(mode, { passenger = null, train = null } = {}) {
    if (!this.entities[mode]) return;
    const prev = this.activeMode;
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
    if (!ent || mode === 'rhb' || !Number.isFinite(x) || !Number.isFinite(z)) return null;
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
    const body = { person: [0.48, 1.9], car: [2.55, 2.0], cyclist: [1.0, 1.9], cargobike: [1.45, 1.9], helicopter: [8.2, 3.4], snowcat: [4.25, 3.3], rhb: [0.1, 0.1] };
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
  // 3. CYCLIST (original road bike)
  // =========================================================================
  createCyclistEntity() {
    const root = new THREE.Group();
    root.name = 'PlayerCyclist';

    const leanPivot = new THREE.Group();
    root.add(leanPivot);

    const frameMat = createCarPaintMaterial(0x0078e8);
    const tireMat = new THREE.MeshStandardNodeMaterial({
      color: 0x181a1e,
      roughness: 0.60
    });
    const chromeMat = new THREE.MeshStandardNodeMaterial({
      color: 0xe0e8f0,
      roughness: 0.16,
      metalness: 0.78
    });
    const shortsMat = new THREE.MeshStandardNodeMaterial({
      color: 0x1c2028,
      roughness: 0.55
    });
    const helmetMat = new THREE.MeshStandardNodeMaterial({
      color: 0xf4f7fb,
      emissive: 0x181c22,
      roughness: 0.22,
      metalness: 0.25
    });

    const wheelTorusGeo = new THREE.TorusGeometry(0.35, 0.038, 12, 24);
    wheelTorusGeo.rotateY(Math.PI * 0.5);
    const rimTorusGeo = new THREE.TorusGeometry(0.31, 0.018, 8, 24);
    rimTorusGeo.rotateY(Math.PI * 0.5);

    const frontWheel = new THREE.Mesh(wheelTorusGeo, tireMat);
    frontWheel.add(new THREE.Mesh(rimTorusGeo, chromeMat));
    frontWheel.position.set(0, 0.38, 0.58);
    leanPivot.add(frontWheel);

    const rearWheel = new THREE.Mesh(wheelTorusGeo, tireMat);
    rearWheel.add(new THREE.Mesh(rimTorusGeo, chromeMat));
    rearWheel.position.set(0, 0.38, -0.58);
    leanPivot.add(rearWheel);

    // Rear red LED safety strobe on seatpost
    const tailLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 8, 8),
      new THREE.MeshBasicNodeMaterial({ color: 0xff1e26 })
    );
    tailLed.position.set(0, 0.86, -0.32);
    leanPivot.add(tailLed);

    const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.72, 10), frameMat);
    topTube.rotation.x = Math.PI * 0.46;
    topTube.position.set(0, 0.78, 0.04);
    leanPivot.add(topTube);

    const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.78, 10), frameMat);
    downTube.rotation.x = Math.PI * 0.28;
    downTube.position.set(0, 0.58, 0.16);
    leanPivot.add(downTube);

    const seatTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.64, 10), frameMat);
    seatTube.rotation.x = -0.22;
    seatTube.position.set(0, 0.66, -0.22);
    leanPivot.add(seatTube);

    const saddle = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.16, 8, 10), shortsMat);
    saddle.rotation.x = Math.PI * 0.5;
    saddle.scale.set(1.15, 1.0, 0.55);
    saddle.position.set(0, 0.96, -0.28);
    leanPivot.add(saddle);

    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.016, 0.68, 10), chromeMat);
    fork.rotation.x = -0.24;
    fork.position.set(0, 0.68, 0.48);
    leanPivot.add(fork);

    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.48, 10), chromeMat);
    handlebar.rotation.z = Math.PI * 0.5;
    handlebar.position.set(0, 0.98, 0.40);
    leanPivot.add(handlebar);

    // Pedal cranks at the bottom bracket (they turn with the pedal phase, the pedals stay level)
    const bikeFrame = {
      seat: new THREE.Vector3(0, 0.98, -0.28),
      bars: new THREE.Vector3(0, 0.98, 0.4),
      gripHalf: 0.22,
      bracket: new THREE.Vector3(0, 0.34, -0.145),
      crankLength: 0.17
    };
    const crankPivot = new THREE.Group();
    crankPivot.position.copy(bikeFrame.bracket);
    const crankGeo = new THREE.BoxGeometry(0.016, bikeFrame.crankLength, 0.03).translate(0, -bikeFrame.crankLength / 2, 0);
    const pedalGeo = new THREE.BoxGeometry(0.09, 0.018, 0.07);
    const pedals = [];
    for (const side of [1, -1]) {
      const arm = new THREE.Group();
      arm.rotation.x = side > 0 ? 0 : Math.PI;
      const crank = new THREE.Mesh(crankGeo, chromeMat);
      crank.position.x = side * 0.065;
      const pedal = new THREE.Mesh(pedalGeo, tireMat);
      pedal.position.set(side * 0.1, -bikeFrame.crankLength, 0);
      arm.add(crank, pedal);
      crankPivot.add(arm);
      pedals.push(pedal);
    }
    leanPivot.add(crankPivot);

    // Skinned rider (see pedestrians.js), posed every frame with its hands on the grips and feet on the pedals; the
    // helmet rides on its head
    const riderCrowd = new PersonCrowd(1, { farDistance: Infinity });
    riderCrowd.meshes.forEach((m) => this.scene.add(m));
    const riderRig = new PersonRig({ seed: 12.8, scale: 1.0, girth: 0.97, hair: 0.1 });
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), helmetMat);
    helmet.scale.set(0.95, 0.68, 1.28);
    this.scene.add(helmet);

    const bikeShadowGeo = new THREE.PlaneGeometry(0.85, 2.25);
    bikeShadowGeo.rotateX(-Math.PI * 0.5);
    const bikeShadow = new THREE.Mesh(bikeShadowGeo, createContactShadowMaterial());
    bikeShadow.position.set(0, 0.02, 0.0);
    bikeShadow.renderOrder = 998;
    root.add(bikeShadow);

    const headLight = new THREE.SpotLight(0xf2f7ff, 0, 20, 0.34, 0.76, 1.25);
    headLight.position.set(0, 1.32, 0.62);
    headLight.target.position.set(0, 0.0, 7.6);
    leanPivot.add(headLight, headLight.target);

    this.scene.add(root);

    return {
      type: 'cyclist',
      label: 'Davos Cyclist',
      mesh: root,
      leanPivot,
      frontWheel,
      rearWheel,
      crankPivot,
      pedals,
      bikeFrame,
      riderCrowd,
      riderRig,
      helmet,
      headLight,
      position: new THREE.Vector3(CYCLIST_START.x, 0, CYCLIST_START.z),
      heading: CYCLIST_START.heading,
      speed: 0,
      leanAngle: 0,
      pedalPhase: 0,
      cameraTargetOffset: new THREE.Vector3(0, 1.35, 0),
      chaseDistance: 5.8,
      chaseHeight: 2.1
    };
  }

  // =========================================================================
  // 4. CARGO BIKE
  // =========================================================================
  createCargoBikeEntity() {
    const root = new THREE.Group();
    root.name = 'PlayerCargoBike';
    const leanPivot = new THREE.Group();
    root.add(leanPivot);

    const frameMat = new THREE.MeshPhysicalNodeMaterial({
      color: 0xffd000, roughness: 0.27, metalness: 0.14, clearcoat: 0.68, clearcoatRoughness: 0.22
    });
    const alloyMat = new THREE.MeshStandardNodeMaterial({ color: 0xbfc4c6, roughness: 0.3, metalness: 0.82 });
    const brightMetalMat = new THREE.MeshStandardNodeMaterial({ color: 0xe0e2df, roughness: 0.24, metalness: 0.88 });
    const darkMetalMat = new THREE.MeshStandardNodeMaterial({ color: 0x25282b, roughness: 0.42, metalness: 0.58 });
    const blackMat = new THREE.MeshStandardNodeMaterial({ color: 0x17191b, roughness: 0.68, metalness: 0.08 });
    const rubberMat = new THREE.MeshStandardNodeMaterial({ color: 0x111315, roughness: 0.9, metalness: 0.01 });
    const gripMat = new THREE.MeshStandardNodeMaterial({ color: 0x171819, roughness: 0.83 });
    const fenderMat = new THREE.MeshStandardNodeMaterial({ color: 0x1b1d20, roughness: 0.28, metalness: 0.25, side: THREE.DoubleSide });
    const spokeMat = new THREE.MeshStandardNodeMaterial({ color: 0xc2c7ca, roughness: 0.36, metalness: 0.85 });
    const rotorMat = new THREE.MeshStandardNodeMaterial({ color: 0xc3c9cc, roughness: 0.35, metalness: 0.45, side: THREE.DoubleSide });
    const helmetMat = new THREE.MeshStandardNodeMaterial({ color: 0xf4f1e9, roughness: 0.32, metalness: 0.06 });

    // Pixel calibration: manual side image, 2.43 m overall (see docs/cargo-bike-reference.md).
    const frontWheelRadius = 0.248;
    const rearWheelRadius = 0.332;
    const frontAxle = [0, frontWheelRadius, 0.925];
    const rearAxle = [0, rearWheelRadius, -0.92];
    const deckStart = -0.04;
    const deckEnd = 0.63;
    const deckCenter = (deckStart + deckEnd) * 0.5;
    const deckWidth = 0.40;

    // Fine non-slip texture for the open load surface.
    const deckCanvas = document.createElement('canvas');
    deckCanvas.width = deckCanvas.height = 256;
    const deckContext = deckCanvas.getContext('2d');
    deckContext.fillStyle = '#292c30';
    deckContext.fillRect(0, 0, 256, 256);
    deckContext.strokeStyle = 'rgba(210,216,218,.13)';
    deckContext.lineWidth = 1;
    for (let y = 0; y <= 256; y += 16) {
      deckContext.beginPath(); deckContext.moveTo(0, y); deckContext.lineTo(256, y); deckContext.stroke();
    }
    let noiseSeed = 37;
    const deckRandom = () => ((noiseSeed = (noiseSeed * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < 1100; i++) {
      deckContext.fillStyle = `rgba(225,230,231,${0.025 + deckRandom() * 0.065})`;
      deckContext.fillRect(deckRandom() * 256, deckRandom() * 256, 1 + deckRandom() * 2, 1);
    }
    const deckTexture = new THREE.CanvasTexture(deckCanvas);
    deckTexture.colorSpace = THREE.SRGBColorSpace;
    deckTexture.wrapS = deckTexture.wrapT = THREE.RepeatWrapping;
    const deckMat = new THREE.MeshStandardNodeMaterial({ color: 0xffffff, map: deckTexture, roughness: 0.94, metalness: 0.02 });

    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(createCargoRailGeometry(side), frameMat);
      rail.castShadow = rail.receiveShadow = true;
      leanPivot.add(rail);
    }

    // The load board fits between the rails; low-profile tie downs stay flush with the deck.
    const deckShape = roundedBikeShape(deckWidth, deckEnd - deckStart, 0.025);
    const deckGeometry = new THREE.ExtrudeGeometry(deckShape, {
      depth: 0.018, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.004, bevelSegments: 2, curveSegments: 8
    });
    deckGeometry.rotateX(-Math.PI * 0.5);
    const deck = new THREE.Mesh(deckGeometry, deckMat);
    deck.position.set(0, 0.25, deckCenter);
    deck.receiveShadow = true;
    leanPivot.add(deck);
    const tieDownGeo = new THREE.TorusGeometry(0.018, 0.0028, 5, 16);
    tieDownGeo.rotateX(Math.PI * 0.5);
    for (const x of [-0.16, 0.16]) {
      for (const z of [0.01, 0.29, 0.58]) {
        const loop = new THREE.Mesh(tieDownGeo, brightMetalMat);
        loop.position.set(x, 0.274, z);
        leanPivot.add(loop);
      }
    }
    const deckBoltGeo = new THREE.SphereGeometry(0.005, 8, 6);
    for (const side of [-1, 1]) {
      for (const z of [0.02, 0.57]) {
        const bolt = new THREE.Mesh(deckBoltGeo, brightMetalMat);
        bolt.position.set(side * 0.222, 0.255, z);
        bolt.scale.set(1.1, 0.8, 0.8);
        leanPivot.add(bolt);
      }
    }

    // Bottom bracket, paired chain stays, paired seat stays, and a proper sloping seat tube.
    const bracket = [0, 0.279, -0.542];
    const seatJunction = [0, 0.685, -0.663];
    for (const side of [-1, 1]) {
      addBikeBeam(leanPivot, [side * 0.08, 0.279, -0.542], [side * 0.055, rearAxle[1], rearAxle[2]], 0.017, 0.013, frameMat, 12);
      addBikeBeam(leanPivot, [side * 0.055, rearAxle[1], rearAxle[2]], [side * 0.06, seatJunction[1], seatJunction[2]], 0.012, 0.014, frameMat, 10);
    }
    addBikeBeam(leanPivot, bracket, seatJunction, 0.022, 0.020, frameMat, 16);

    // Curved rear cargo braces converge at the steering-column crown.
    for (const side of [-1, 1]) {
      const brace = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.202, 0.275, -0.055),
        new THREE.Vector3(side * 0.202, 0.55, -0.075),
        new THREE.Vector3(side * 0.18, 0.625, -0.09),
        new THREE.Vector3(side * 0.08, 0.715, -0.115),
        new THREE.Vector3(0, 0.744, -0.115)
      ]);
      leanPivot.add(new THREE.Mesh(new THREE.TubeGeometry(brace, 28, 0.016, 12, false), frameMat));
    }
    addBikeBeam(leanPivot, [0, 0.245, -0.115], [0, 0.80, -0.115], 0.026, 0.024, frameMat, 18);
    const topTube = addBikeBeam(leanPivot, [0, 0.685, -0.663], [0, 0.744, -0.115], 0.023, 0.027, frameMat, 18);
    topTube.scale.x = 0.84;

    // Thin infill follows the nose between the converging beams.
    const noseVertices = [];
    const noseIndices = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const z = 0.51 + t * 0.22;
      const y = 0.268 + t * 0.33;
      const halfWidth = 0.188 * (1 - t) + 0.025 * t;
      noseVertices.push(-halfWidth, y, z, halfWidth, y, z);
      if (i) { const a = (i - 1) * 2; noseIndices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const noseGeometry = new THREE.BufferGeometry();
    noseGeometry.setAttribute('position', new THREE.Float32BufferAttribute(noseVertices, 3));
    noseGeometry.setIndex(noseIndices);
    noseGeometry.computeVertexNormals();
    const noseMat = blackMat.clone();
    noseMat.side = THREE.DoubleSide;
    leanPivot.add(new THREE.Mesh(noseGeometry, noseMat));

    // Seatpost, clamp, underside rails and a shaped padded saddle.
    addBikeBeam(leanPivot, [0, 0.685, -0.663], [0, 0.985, -0.712], 0.027, 0.022, darkMetalMat, 12);
    const postClamp = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.005, 6, 18), alloyMat);
    postClamp.rotation.x = Math.PI * 0.5;
    postClamp.position.set(0, 0.755, -0.674);
    leanPivot.add(postClamp);
    const saddleShape = new THREE.Shape();
    saddleShape.moveTo(0, -0.15);
    saddleShape.bezierCurveTo(-0.04, -0.14, -0.058, -0.09, -0.063, -0.02);
    saddleShape.bezierCurveTo(-0.12, 0.005, -0.13, 0.09, -0.105, 0.135);
    saddleShape.bezierCurveTo(-0.07, 0.18, 0.07, 0.18, 0.105, 0.135);
    saddleShape.bezierCurveTo(0.13, 0.09, 0.12, 0.005, 0.063, -0.02);
    saddleShape.bezierCurveTo(0.058, -0.09, 0.04, -0.14, 0, -0.15);
    saddleShape.closePath();
    const saddleGeometry = new THREE.ExtrudeGeometry(saddleShape, {
      depth: 0.018, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.010, bevelSegments: 4, curveSegments: 10
    });
    saddleGeometry.scale(0.61, 0.78, 1);
    saddleGeometry.rotateX(-Math.PI * 0.5);
    const saddle = new THREE.Mesh(saddleGeometry, blackMat);
    saddle.position.set(0, 0.982, -0.712);
    saddle.castShadow = true;
    leanPivot.add(saddle);
    for (const side of [-1, 1]) {
      addBikeBeam(leanPivot, [side * 0.018, 0.965, -0.712], [side * 0.045, 0.96, -0.64], 0.004, 0.004, alloyMat, 6);
    }

    // Tall narrow battery pack tucked just behind the front column.
    const batteryShape = roundedBikeShape(0.115, 0.33, 0.035);
    const batteryGeometry = new THREE.ExtrudeGeometry(batteryShape, {
      depth: 0.085, bevelEnabled: true, bevelThickness: 0.009, bevelSize: 0.01, bevelSegments: 3, curveSegments: 8
    });
    batteryGeometry.translate(0, 0, -0.0425);
    const battery = new THREE.Mesh(batteryGeometry, new THREE.MeshStandardNodeMaterial({ color: 0x202326, roughness: 0.56, metalness: 0.2 }));
    battery.position.set(0, 0.49, -0.175);
    battery.castShadow = true;
    leanPivot.add(battery);
    const batterySeam = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.008, 0.092), darkMetalMat);
    batterySeam.position.set(0, 0.50, -0.175);
    leanPivot.add(batterySeam);

    // Front steering axis is at the raised nose; the small wheel trails from the swept fork.
    const frontSteerPivot = new THREE.Group();
    frontSteerPivot.position.set(0, 0.60, 0.77);
    leanPivot.add(frontSteerPivot);
    addBikeBeam(leanPivot, [0, 0.52, 0.765], [0, 0.65, 0.72], 0.028, 0.028, frameMat, 18);
    addBikeBeam(leanPivot, [0, 0.65, 0.72], [0, 0.66, 0.717], 0.028, 0.028, blackMat, 18);
    const frontWheel = new THREE.Group();
    frontWheel.position.set(0, frontAxle[1] - 0.60, frontAxle[2] - 0.77);
    frontSteerPivot.add(frontWheel);
    const rearWheel = new THREE.Group();
    rearWheel.position.set(...rearAxle);
    leanPivot.add(rearWheel);

    const buildWheel = (wheel, radius) => {
      const tireGeometry = new THREE.TorusGeometry(radius - 0.024, 0.024, 14, 64);
      tireGeometry.rotateY(Math.PI * 0.5);
      const tire = new THREE.Mesh(tireGeometry, rubberMat);
      tire.castShadow = true;
      wheel.add(tire);
      const sidewallGeometry = new THREE.TorusGeometry(radius - 0.026, 0.0015, 5, 64);
      sidewallGeometry.rotateY(Math.PI * 0.5);
      for (const side of [-1, 1]) {
        const stripe = new THREE.Mesh(sidewallGeometry, darkMetalMat);
        stripe.position.x = side * 0.021;
        wheel.add(stripe);
      }
      const rimGeometry = new THREE.TorusGeometry(radius - 0.052, 0.007, 7, 64);
      rimGeometry.rotateY(Math.PI * 0.5);
      wheel.add(new THREE.Mesh(rimGeometry, blackMat));
      const beadGeometry = new THREE.TorusGeometry(radius - 0.031, 0.0015, 5, 64);
      beadGeometry.rotateY(Math.PI * 0.5);
      for (const side of [-1, 1]) {
        const bead = new THREE.Mesh(beadGeometry, alloyMat);
        bead.position.x = side * 0.021;
        wheel.add(bead);
      }
      wheel.add(new THREE.Mesh(createBikeSpokeGeometry(radius), spokeMat));
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.12, 16), darkMetalMat);
      hub.rotation.z = -Math.PI * 0.5;
      wheel.add(hub);
      for (const side of [-1, 1]) {
        const endCap = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.018, 12), alloyMat);
        endCap.rotation.z = -Math.PI * 0.5;
        endCap.position.x = side * 0.066;
        wheel.add(endCap);
      }
      const rotorShape = new THREE.Shape();
      rotorShape.absarc(0, 0, 0.09, 0, Math.PI * 2, false);
      const centerHole = new THREE.Path();
      centerHole.absarc(0, 0, 0.066, 0, Math.PI * 2, true);
      rotorShape.holes.push(centerHole);
      for (let i = 0; i < 24; i++) {
        const a = i * Math.PI / 12;
        const hole = new THREE.Path();
        hole.absarc(Math.cos(a) * 0.078, Math.sin(a) * 0.078, 0.0038, 0, Math.PI * 2, true);
        rotorShape.holes.push(hole);
      }
      const rotor = new THREE.Mesh(new THREE.ShapeGeometry(rotorShape, 48), rotorMat);
      rotor.rotation.y = Math.PI * 0.5;
      rotor.position.x = -0.055;
      wheel.add(rotor);
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        addBikeBeam(wheel, [-0.055, Math.cos(a) * 0.019, Math.sin(a) * 0.019],
          [-0.055, Math.cos(a + 0.3) * 0.069, Math.sin(a + 0.3) * 0.069], 0.0038, 0.0045, brightMetalMat, 6);
      }
    };
    buildWheel(frontWheel, frontWheelRadius);
    buildWheel(rearWheel, rearWheelRadius);

    // Broad sheet fenders follow each wheel's upper half and stay clear of the rotating tyre.
    const rearFender = new THREE.Mesh(createBikeFenderGeometry(rearWheelRadius), fenderMat);
    rearFender.position.copy(rearWheel.position);
    rearFender.receiveShadow = true;
    leanPivot.add(rearFender);
    const frontFender = new THREE.Mesh(createBikeFenderGeometry(frontWheelRadius, 0.047, 1.25, 3.12), fenderMat);
    frontFender.position.copy(frontWheel.position);
    frontFender.receiveShadow = true;
    frontSteerPivot.add(frontFender);
    for (const side of [-1, 1]) {
      addBikeBeam(leanPivot, [side * 0.045, rearAxle[1], rearAxle[2]],
        [side * 0.024, rearAxle[1] + 0.02, rearAxle[2] - rearWheelRadius - 0.012], 0.002, 0.002, alloyMat, 6);
      addBikeBeam(frontSteerPivot, [side * 0.045, frontWheel.position.y, frontWheel.position.z],
        [side * 0.024, frontWheel.position.y + 0.02, frontWheel.position.z - frontWheelRadius - 0.012], 0.002, 0.002, alloyMat, 6);
    }

    // Curved tapered fork blades and short forged dropouts.
    for (const side of [-1, 1]) {
      const forkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.045, -0.055, 0.008), new THREE.Vector3(side * 0.053, -0.16, 0.055),
        new THREE.Vector3(side * 0.062, -0.28, 0.115), new THREE.Vector3(side * 0.066, -0.352, 0.155)
      ]);
      frontSteerPivot.add(new THREE.Mesh(new THREE.TubeGeometry(forkCurve, 24, 0.014, 14, false), frameMat));
      addBikeBeam(frontSteerPivot, [side * 0.066, -0.352, 0.155], [side * 0.066, -0.36, 0.155], 0.022, 0.023, darkMetalMat, 8);
    }

    // This small bridge welds the wide deck rail nose into the center head tube.
    addBikeBeam(frontSteerPivot, [-0.045, -0.055, 0.008], [0.045, -0.055, 0.008], 0.015, 0.015, frameMat, 12);

    // Front and rear brake calipers are mounted to the fork/stay while the rotors turn with the wheels.
    const frontCaliper = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.085, 0.06), blackMat);
    frontCaliper.scale.setScalar(0.7);
    frontCaliper.position.set(-0.065, -0.287, 0.11);
    frontSteerPivot.add(frontCaliper);
    const rearCaliper = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.055), blackMat);
    rearCaliper.scale.setScalar(0.7);
    rearCaliper.position.set(-0.065, 0.394, -0.87);
    leanPivot.add(rearCaliper);

    // 183 mm chainring and 225 mm largest cassette sprocket, traced independently
    // from the rear tyre. The chain engages a small cassette sprocket, not its outer guard.
    const crankLength = 0.17;
    const crankPivot = new THREE.Group();
    crankPivot.position.set(...bracket);
    const ringShape = new THREE.Shape();
    ringShape.absarc(0, 0, 0.0915, 0, Math.PI * 2, false);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      const hole = new THREE.Path();
      hole.absarc(Math.cos(a) * 0.055, Math.sin(a) * 0.055, 0.024, 0, Math.PI * 2, true);
      ringShape.holes.push(hole);
    }
    const ringGeometry = new THREE.ExtrudeGeometry(ringShape, { depth: 0.005, bevelEnabled: true, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 2, curveSegments: 24 });
    ringGeometry.rotateY(Math.PI / 2);
    const chainring = new THREE.Mesh(ringGeometry, blackMat);
    chainring.position.x = 0.085;
    crankPivot.add(chainring);
    const teeth = new THREE.InstancedMesh(new THREE.BoxGeometry(0.004, 0.006, 0.004), darkMetalMat, 44);
    const toothTransform = new THREE.Object3D();
    for (let i = 0; i < 44; i++) {
      const a = i / 44 * Math.PI * 2;
      toothTransform.position.set(0.088, Math.cos(a) * 0.091, Math.sin(a) * 0.091);
      toothTransform.rotation.x = a;
      toothTransform.updateMatrix();
      teeth.setMatrixAt(i, toothTransform.matrix);
    }
    crankPivot.add(teeth);
    const crankGeo = new THREE.BoxGeometry(0.025, crankLength, 0.025).translate(0, -crankLength / 2, 0);
    const pedals = [];
    for (const side of [1, -1]) {
      const arm = new THREE.Group();
      arm.rotation.x = side > 0 ? 0 : Math.PI;
      const crank = new THREE.Mesh(crankGeo, darkMetalMat);
      crank.position.x = side * 0.106;
      arm.add(crank);
      const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.018, 0.062), blackMat);
      pedal.position.set(side * 0.14, -crankLength, 0);
      arm.add(pedal);
      crankPivot.add(arm);
      pedals.push(pedal);
    }
    leanPivot.add(crankPivot);
    const motorShape = roundedBikeShape(0.20, 0.13, 0.04);
    const motorGeometry = new THREE.ExtrudeGeometry(motorShape, { depth: 0.10, bevelEnabled: true, bevelThickness: 0.009, bevelSize: 0.009, bevelSegments: 3, curveSegments: 12 });
    motorGeometry.translate(0, 0, -0.05);
    motorGeometry.rotateY(Math.PI / 2);
    const motor = new THREE.Mesh(motorGeometry, darkMetalMat);
    motor.position.set(0, 0.28, -0.50);
    leanPivot.add(motor);
    const cassetteSpokes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0015, 1, 0.004), rotorMat, 55);
    const cassetteTransform = new THREE.Object3D();
    for (let i = 0; i < 11; i++) {
      const radius = 0.038 + i * 0.0075;
      const shape = new THREE.Shape();
      const toothCount = 13 + i * 3;
      for (let j = 0; j < toothCount * 4; j++) {
        const a = j / (toothCount * 4) * Math.PI * 2;
        const r = j % 4 === 1 || j % 4 === 2 ? radius : radius - 0.003;
        if (j === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      shape.closePath();
      const axleHole = new THREE.Path();
      axleHole.absarc(0, 0, radius - 0.007, 0, Math.PI * 2, true);
      shape.holes.push(axleHole);
      const cog = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.0015, bevelEnabled: false, curveSegments: 10 }), rotorMat);
      cog.rotation.y = Math.PI / 2;
      cog.position.x = 0.092 - i * 0.0035;
      rearWheel.add(cog);
      for (let j = 0; j < 5; j++) {
        const a = j * Math.PI * 2 / 5;
        const inner = 0.017, outer = radius - 0.004;
        cassetteTransform.position.set(0.092 - i * 0.0035, Math.cos(a) * (inner + outer) / 2, Math.sin(a) * (inner + outer) / 2);
        cassetteTransform.rotation.set(a, 0, 0);
        cassetteTransform.scale.set(1, outer - inner, 1);
        cassetteTransform.updateMatrix();
        cassetteSpokes.setMatrixAt(i * 5 + j, cassetteTransform.matrix);
      }
    }
    rearWheel.add(cassetteSpokes);
    const derailleur = new THREE.Group();
    derailleur.position.x = 0.10;
    leanPivot.add(derailleur);
    addBikeBeam(derailleur, [0, 0.332, -0.92], [0.01, 0.25, -0.95], 0.019, 0.015, blackMat, 10);
    addBikeBeam(derailleur, [0.01, 0.25, -0.95], [0.01, 0.219, -0.966], 0.017, 0.014, blackMat, 10);
    for (const side of [-1, 1]) {
      addBikeBeam(derailleur, [side * 0.007, 0.219, -0.966], [side * 0.007, 0.146, -1.021], 0.008, 0.008, darkMetalMat, 8);
    }
    for (const [y, z] of [[0.219, -0.966], [0.146, -1.021]]) {
      const jockey = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.012, 12), blackMat);
      jockey.rotation.z = Math.PI / 2;
      jockey.position.set(0, y, z);
      derailleur.add(jockey);
      const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), alloyMat);
      bolt.position.set(0.009, y, z);
      derailleur.add(bolt);
    }
    const chainPoints = [
      [0.088, 0.3705, -0.542], [0.092, 0.370, -0.92],
      [0.092, 0.358, -0.948], [0.092, 0.332, -0.958], [0.096, 0.300, -0.944],
      [0.10, 0.24, -0.946], [0.10, 0.219, -0.943], [0.10, 0.198, -0.962],
      [0.10, 0.165, -1.038], [0.10, 0.146, -1.044], [0.10, 0.126, -1.033],
      [0.10, 0.123, -1.021], [0.088, 0.1875, -0.542]
    ];
    for (let i = 1; i <= 20; i++) {
      const a = -Math.PI / 2 + i / 20 * Math.PI;
      chainPoints.push([0.088, 0.279 + Math.sin(a) * 0.0915, -0.542 + Math.cos(a) * 0.0915]);
    }
    const chainPath = new THREE.CurvePath();
    for (let i = 1; i < chainPoints.length; i++) {
      chainPath.add(new THREE.LineCurve3(new THREE.Vector3(...chainPoints[i - 1]), new THREE.Vector3(...chainPoints[i])));
    }
    leanPivot.add(new THREE.Mesh(new THREE.TubeGeometry(chainPath, 180, 0.0031, 5, false), brightMetalMat));

    // Folded twin kickstand tucks under the frame.
    const standPivot = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.04, 10), darkMetalMat);
    standPivot.rotation.x = Math.PI * 0.5;
    standPivot.position.set(0, 0.18, -0.02);
    leanPivot.add(standPivot);
    for (const side of [-1, 1]) {
      addBikeBeam(leanPivot, [side * 0.025, 0.19, -0.02], [side * 0.12, 0.15, -0.24], 0.012, 0.01, darkMetalMat, 8);
      const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.045, 4, 8), blackMat);
      foot.rotation.z = Math.PI * 0.5;
      foot.position.set(side * 0.12, 0.15, -0.24);
      leanPivot.add(foot);
    }

    // Upright riser and swept-back cockpit with rubber grips, brake levers, bell and a small unbranded display.
    const handlebarPivot = new THREE.Group();
    handlebarPivot.position.set(0, 0.80, -0.115);
    leanPivot.add(handlebarPivot);
    const handlebarRiser = addBikeBeam(handlebarPivot, [0, 0, 0], [0, 0.15, 0.02], 0.021, 0.019, darkMetalMat, 16);
    const stemFace = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.055, 0.035), darkMetalMat);
    stemFace.position.set(0, 0.27, 0.06);
    handlebarPivot.add(stemFace);
    for (const side of [-1, 1]) {
      for (const y of [0.255, 0.285]) {
        const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), brightMetalMat);
        bolt.position.set(side * 0.021, y, 0.083);
        handlebarPivot.add(bolt);
      }
    }
    const barCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.34, 0.29, 0.00), new THREE.Vector3(-0.25, 0.29, 0.045),
      new THREE.Vector3(-0.13, 0.305, 0.065), new THREE.Vector3(0, 0.31, 0.07),
      new THREE.Vector3(0.13, 0.305, 0.065), new THREE.Vector3(0.25, 0.29, 0.045),
      new THREE.Vector3(0.34, 0.29, 0.00)
    ]);
    handlebarPivot.add(new THREE.Mesh(new THREE.TubeGeometry(barCurve, 36, 0.012, 8, false), darkMetalMat));
    for (const side of [-1, 1]) {
      addBikeBeam(handlebarPivot, [side * 0.255, 0.29, 0.04], [side * 0.34, 0.29, 0.00], 0.023, 0.024, gripMat, 10);
      const endCap = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 12), blackMat);
      endCap.rotation.z = Math.PI * 0.5;
      endCap.position.set(side * 0.343, 0.29, 0);
      handlebarPivot.add(endCap);
      const clamp = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.004, 6, 16), alloyMat);
      clamp.rotation.y = Math.PI * 0.5;
      clamp.position.set(side * 0.205, 0.29, 0.05);
      handlebarPivot.add(clamp);
      addBikeBeam(handlebarPivot, [side * 0.20, 0.285, 0.03], [side * 0.26, 0.225, -0.06], 0.008, 0.006, blackMat, 8);
      const brakeHousing = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.045, 0.055), blackMat);
      brakeHousing.position.set(side * 0.23, 0.29, 0.015);
      handlebarPivot.add(brakeHousing);
    }
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.023, 0.016, 16), alloyMat);
    bell.position.set(-0.11, 0.325, 0.065);
    handlebarPivot.add(bell);
    const screenCanvas = document.createElement('canvas');
    screenCanvas.width = 160;
    screenCanvas.height = 104;
    const screenContext = screenCanvas.getContext('2d');
    screenContext.fillStyle = '#11191a';
    screenContext.fillRect(0, 0, 160, 104);
    screenContext.strokeStyle = '#586162';
    screenContext.lineWidth = 4;
    screenContext.strokeRect(3, 3, 154, 98);
    screenContext.fillStyle = '#c7e5d0';
    screenContext.font = 'bold 41px ui-monospace, monospace';
    screenContext.fillText('0.0', 17, 65);
    screenContext.font = 'bold 14px ui-monospace, monospace';
    screenContext.fillText('km/h', 96, 64);
    screenContext.strokeStyle = '#c7e5d0';
    screenContext.lineWidth = 3;
    screenContext.strokeRect(118, 18, 25, 12);
    screenContext.fillRect(143, 21, 4, 6);
    screenContext.fillRect(122, 21, 15, 6);
    const screenTexture = new THREE.CanvasTexture(screenCanvas);
    screenTexture.colorSpace = THREE.SRGBColorSpace;
    const screenHousing = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.085, 0.025), blackMat);
    screenHousing.scale.setScalar(0.62);
    screenHousing.rotation.x = -0.85;
    screenHousing.position.set(0.10, 0.31, 0.005);
    handlebarPivot.add(screenHousing);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.108, 0.068), new THREE.MeshBasicNodeMaterial({ map: screenTexture, toneMapped: false }));
    screen.scale.setScalar(0.62);
    screen.rotation.set(-0.85, Math.PI, 0);
    screen.position.set(0.10, 0.317, -0.002);
    handlebarPivot.add(screen);

    for (const part of handlebarPivot.children) if (part !== handlebarRiser) part.position.y -= 0.13;

    // The steering rod links the rear crank to the fork arm and is repositioned as both pivots turn.
    addBikeBeam(handlebarPivot, [0, -0.53, 0], [0.18, -0.53, 0], 0.011, 0.01, darkMetalMat, 8);
    addBikeBeam(frontSteerPivot, [0, -0.21, 0], [0.13, -0.21, 0], 0.011, 0.01, darkMetalMat, 8);
    const steeringLinkage = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 8), darkMetalMat);
    alignBikeLink(steeringLinkage, [0.18, 0.27, -0.115], [0.13, 0.39, 0.77]);
    leanPivot.add(steeringLinkage);
    for (const [x, y, z] of [[0.18, 0.27, -0.115], [0.13, 0.39, 0.77]]) {
      const joint = new THREE.Mesh(new THREE.SphereGeometry(0.021, 9, 7), alloyMat);
      joint.position.set(x, y, z);
      leanPivot.add(joint);
    }

    const cockpitCableMat = new THREE.MeshStandardNodeMaterial({ color: 0x17191a, roughness: 0.68 });
    addBikeCable(leanPivot, [[-0.21, 0.96, -0.10], [-0.18, 0.90, 0.03], [-0.10, 0.82, 0.08], [-0.035, 0.75, -0.075], [-0.035, 0.30, -0.075], [-0.20, 0.23, 0.15], [-0.20, 0.23, 0.52], [-0.08, 0.38, 0.80]], cockpitCableMat, 0.0022);
    addBikeCable(leanPivot, [[0.22, 0.96, -0.10], [0.20, 0.88, 0.04], [0.10, 0.78, 0.07], [0.035, 0.72, -0.115], [0.035, 0.68, -0.50], [0.045, 0.60, -0.68], [-0.06, 0.394, -0.87]], cockpitCableMat, 0.0022);

    // The e-bike front light and rear safety light are attached to the fork and fender support.
    addBikeBeam(frontSteerPivot, [0, 0.015, 0.015], [0, 0, 0.085], 0.005, 0.005, blackMat, 8);
    const frontLampShell = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.042, 0.075, 16), darkMetalMat);
    frontLampShell.rotation.x = Math.PI * 0.5;
    frontLampShell.scale.setScalar(0.66);
    frontLampShell.position.set(0, 0, 0.085);
    frontSteerPivot.add(frontLampShell);
    const frontLampLens = new THREE.Mesh(new THREE.SphereGeometry(0.031, 14, 10), new THREE.MeshBasicNodeMaterial({ color: 0xf5f1d9 }));
    frontLampLens.scale.set(0.66, 0.53, 0.28);
    frontLampLens.position.set(0, 0, 0.11);
    frontSteerPivot.add(frontLampLens);
    const headLight = new THREE.SpotLight(0xfff8e8, 0, 20, 0.30, 0.72, 1.25);
    headLight.position.set(0, 0, 0.11);
    headLight.target.position.set(0, -0.55, 7.5);
    frontSteerPivot.add(headLight, headLight.target);
    addBikeBeam(leanPivot, [0, 0.44, -1.22], [0, 0.43, -1.29], 0.007, 0.006, darkMetalMat, 6);
    const tailLed = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.028, 4, 8), new THREE.MeshBasicNodeMaterial({ color: 0xff2830 }));
    tailLed.rotation.x = Math.PI * 0.5;
    tailLed.position.set(0, 0.43, -1.30);
    leanPivot.add(tailLed);

    // The existing skinned rider rests on the saddle with both hands on swept grips and both feet on the cranks.
    const bikeFrame = {
      seat: new THREE.Vector3(0, 1.0, -0.712),
      bars: new THREE.Vector3(0, 0.96, -0.045),
      steerPivot: new THREE.Vector3(0, 0.80, -0.115),
      steerAngle: 0,
      gripHalf: 0.28,
      pedalHalf: 0.14,
      lean: 0.60,
      bracket: new THREE.Vector3(...bracket),
      crankLength
    };
    const riderCrowd = new PersonCrowd(1, { farDistance: Infinity });
    riderCrowd.meshes.forEach((m) => this.scene.add(m));
    const riderRig = new PersonRig({ seed: 35, scale: 1.0, girth: 0.97, hair: 0.1 });
    const helmet = new THREE.Group();
    const helmetShell = new THREE.Mesh(new THREE.SphereGeometry(0.127, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.68), helmetMat);
    helmetShell.scale.set(0.98, 0.76, 1.26);
    helmet.add(helmetShell);
    for (const x of [-0.035, 0, 0.035]) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.004, 0.044), blackMat);
      vent.position.set(x, 0.096 - Math.abs(x) * 0.12, 0.006);
      vent.rotation.x = -0.22;
      helmet.add(vent);
    }
    addBikeBeam(helmet, [-0.095, -0.045, 0.01], [0, -0.105, -0.035], 0.006, 0.006, blackMat, 6);
    addBikeBeam(helmet, [0, -0.105, -0.035], [0.095, -0.045, 0.01], 0.006, 0.006, blackMat, 6);
    const helmetBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.015, 0.012), alloyMat);
    helmetBuckle.position.set(0, -0.112, -0.035);
    helmet.add(helmetBuckle);
    this.scene.add(helmet);

    const bikeShadowGeo = new THREE.PlaneGeometry(1.0, 2.5);
    bikeShadowGeo.rotateX(-Math.PI * 0.5);
    const bikeShadow = new THREE.Mesh(bikeShadowGeo, createContactShadowMaterial());
    bikeShadow.position.set(0, 0.02, 0.0);
    bikeShadow.renderOrder = 998;
    root.add(bikeShadow);
    this.scene.add(root);

    return {
      type: 'cargobike', label: 'Cargo bike', mesh: root, leanPivot, frontSteerPivot, handlebarPivot, steeringLinkage,
      linkageRearPivot: [0, 0.80, -0.115], linkageRearLocal: [0.18, -0.53, 0],
      linkageFrontPivot: [0, 0.60, 0.77], linkageFrontLocal: [0.13, -0.21, 0],
      frontWheel, rearWheel, frontWheelRadius, rearWheelRadius, crankPivot, pedals, bikeFrame, riderCrowd, riderRig,
      helmet, headLight,
      position: spawnPosition(1, -16, 0), heading: SPAWN_HEADING, speed: 0, leanAngle: 0, pedalPhase: 0,
      cameraTargetOffset: new THREE.Vector3(0, 0.62, 0), chaseDistance: 7.4, chaseHeight: 2.4
    };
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
    return {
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
    if (this.rhbPassenger) {
      // Riding along: the seat in the second car, no controls (the timetable drives)
      const seat = this.railway?.seat?.(this.rhbPassenger);
      if (seat?.visible) {
        e.position.set(seat.x, seat.y, seat.z);
        e.heading = seat.heading;
        e.speed = seat.speed;
      }
      return;
    }
    this.railway?.setControls(this.keys.forward ? Number(this.keys.forward) : 0, this.keys.backward ? Number(this.keys.backward) : 0);
    const cab = this.railway?.cab();
    if (!cab) return;
    e.position.set(cab.x, cab.y, cab.z);
    e.heading = cab.heading;
    e.speed = cab.speed;
  }

  isPointOnSidewalk(x, z) {
    const b = blockAt(x, z);
    return !!b && !(b.park > 0.6 && !b.median);
  }

  // The surface under a wheel (the slope a vehicle leans by): a mission's floor over the water, else the terrain's
  slopeHeight(x, z, y) {
    if (this.groundPatch) { const g = this.groundPatch(x, z); if (Number.isFinite(g)) return g; }
    return surfaceHeight(x, z, y);
  }

  // The water, unless a bridge deck carries whoever is up on it (at about height `y`; there is no going under it)
  isUnbridgedWater(x, z, y) {
    if (typeof waterAt !== 'function' || !waterAt(x, z)) return false;
    if (this.groundPatch && Number.isFinite(this.groundPatch(x, z))) return false;
    const deck = deckHeight(x, z);
    return !(deck === deck && (y === undefined || y > deck - 1));
  }

  // Height of what stands at (x, z): Davos' terrain or a bridge deck (whichever is nearest `nearY`, the entity's current
  // height, so that streets under the Hardbrücke stay under it), on the sidewalk or on the roadway laid over it.
  getGroundHeight(x, z, mode = 'person', nearY) {
    if (this.groundPatch) { const y = this.groundPatch(x, z); if (Number.isFinite(y)) return y; }
    // (up on the raised sidewalks along the streets, js/city-grid.js)
    return surfaceHeight(x, z, nearY) + Math.max(this.isPointOnSidewalk(x, z) ? SIDEWALK_TOP : ROAD_TOP, sidewalkRise(x, z));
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
      carEntity.heaveVel = (carEntity.heaveVel || 0) + Math.min(0.7, kick * 0.06);
      if (hit.speed > 2.2) carEntity.lastCollisionSpark = { x: hit.x, y: 0.56, z: hit.z, nx: hit.nx, nz: hit.nz, speed: hit.speed };
    }
    this.reportCollision(entity, c, 'building', hit.x, pos.y + 0.56, hit.z, hit.nx, 0, hit.nz, hit.speed);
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

      if (this._collisionListener && collisionEntity && collisionEntity.type !== 'person') {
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
        const totalVx = sinH * carEntity.speed + (carEntity.vx || 0);
        const totalVz = cosH * carEntity.speed + (carEntity.vz || 0);
        const vn = -(totalVx * nx + totalVz * nz);
        if (vn > 0.5) {
          const headOn = Math.abs(sinH * nx + cosH * nz);
          const sideDot = cosH * nx - sinH * nz;
          carEntity.vx = (carEntity.vx || 0) + nx * vn * 0.42;
          carEntity.vz = (carEntity.vz || 0) + nz * vn * 0.42;
          if (headOn > 0.72) {
            carEntity.speed = -carEntity.speed * 0.25;
          } else {
            carEntity.speed *= (1.0 - 0.62 * headOn);
            carEntity.angularVel = (carEntity.angularVel || 0) + sideDot * (sinH * nx + cosH * nz >= 0 ? -1 : 1) * Math.min(3.2, vn * 0.22);
          }
          carEntity.pitchVel = (carEntity.pitchVel || 0) + (sinH * nx + cosH * nz) * Math.min(14.0, vn) * 0.16;
          carEntity.rollVel = (carEntity.rollVel || 0) - sideDot * Math.min(14.0, vn) * 0.22;
          carEntity.heaveVel = (carEntity.heaveVel || 0) + Math.min(1.4, vn * 0.11);
          if (vn > 2.2) {
            carEntity.lastCollisionSpark = {
              x: pos.x - nx * extX * 0.92,
              y: 0.56,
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
    const out = this._dynamicColliders ??= [];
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
    return this._dynamicTail(entity, x, z, reach, out);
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
    const cells = new Map();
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
    const p = this.entities.person;
    // (a mission's own pose, js/missions-ice.js: the skater's crouch; (dt, person, manager) => void instead of the walk)
    if (this.personPoser && this.activeMode === 'person') this.personPoser(dt, p, this);
    else {
      const air = p.position.y - this.getGroundHeight(p.position.x, p.position.z, 'person', p.position.y);
      p.rig.update(dt, p.position.x, p.position.z, p.heading, personGround, this, air > 0.02 ? air : 0);
    }
    p.crowd.begin();
    // (the GTA mode: hidden while it sits in a vehicle; not drawn round a camera pressed into its head by a wall,
    // js/cameras.js applySpringArm)
    if (!p.hidden && !(p.cameraInside && this.activeMode === 'person')) p.crowd.add(p.rig, 0);
    p.crowd.end();

    for (const mode of ['cyclist', 'cargobike']) {
      const bike = this.entities[mode];
      const footDown = this.activeMode === mode ? bike.footDown || 0 : 0;
      const look = Math.sin((bike.lookTime || 0) * 0.45) * 0.55 * Math.min(1, (bike.lookTime || 0) / 2) * footDown;
      bike.riderRig.ride(bike.leanPivot, bike.pedalPhase, { ...bike.bikeFrame, footDown, footSide: 1, look });
      // (the GTA mode: a parked bike has no rider)
      // (nor while the 'pov' camera sits in the rider's head with the bars before it: js/cockpit.js)
      const ridden = !bike.hidden && !(this.gtaParkedLook && this.activeMode !== mode) && !bike.cockpitShown;
      bike.helmet.visible = ridden;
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
    // (on foot by the camera: whenever that begins or ends, a mission's skis or another camera, the held stick lets go
    // once and its next move speaks the other way)
    const byCamera = this._cameraSteered();
    if (byCamera !== this.cameraSteering) {
      this.cameraSteering = byCamera;
      if (this._stickDirections.touch) this._dropStick('touch');
    }
    if (this.directionalSteering || byCamera) this.applyStickSteering(dt);
    if (this._brakeHeld || this._gasHeld) this._syncPedals();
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
        if (track) {
          const left = this.slopeHeight(e.position.x + fz * track, e.position.z - fx * track, y);
          const right = this.slopeHeight(e.position.x - fz * track, e.position.z + fx * track, y);
          const roll = Math.atan2(left - right, 2 * track);
          e.slopeRoll = (e.slopeRoll ?? roll) + (roll - (e.slopeRoll ?? roll)) * Math.min(1, dt * 12);
          e.mesh.rotation.z = e.slopeRoll;
        }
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
      const on = lit('car'), beam = high ? CAR_BEAMS.high : CAR_BEAMS.low;
      if (on && car._highBeam !== high) {
        car._highBeam = high;
        car.headLights.forEach((spot, i) => {
          const side = i === 0 ? -1 : 1;
          placeVehicleHeadlight(spot, car.lightSpec || T3, side);
          aimBeam(spot, spot.position.x, spot.position.y, spot.position.z, side, beam);
        });
      }
      // Accelerating does not change the headlamp output or range.
      for (const spot of car.headLights) {
        spot.visible = on;
        spot.intensity = on ? beam.intensity * beamScale : 0;
      }
      if (car.lampState) car.lampState.value.set(this.activeMode === 'car' ? 1 : 0, high ? 1 : 0);
      car.van?.sync();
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
    if (e && beamScale > 0.01) {
      if (mode === 'car') {
        const spec = e.lightSpec || T3, lampX = spec.headlight[0];
        z0 = spec.zFront;
        beam = high
          ? { lampX, s0: 0.45, spread: 0.12, d0: 0.4, hot: 20, reach: 68, strength: 0.42 * fade }
          : { lampX, s0: 0.35, spread: 0.1, d0: 0.4, hot: 10, reach: 30, strength: 0.3 * fade };
      } else if (mode === 'cyclist' || mode === 'cargobike') {
        z0 = mode === 'cargobike' ? 1.4 : 0.7;
        beam = { lampX: 0, s0: 0.3, spread: 0.12, d0: 0.2, hot: 6, reach: 20, strength: 0.3 * fade };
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

    p.position.x += Math.sin(p.heading) * p.speed * dt;
    p.position.z += Math.cos(p.heading) * p.speed * dt;
    this.resolveHorizontalCollision(p.position, 0.48, null, p);
    this.keepOutOfBuildings(p.position, 0.48);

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

  updateCar(dt) {
    if (dt <= 0) return;
    const c = this.entities.car;
    const CAR = c.drive || CAR_DRIVE; // (another body's handling, js/gta.js setPlayerCarBody)

    let throttle = 0;
    if (this.keys.forward) throttle = this.keys.forward;
    else if (this.keys.backward) throttle = -this.keys.backward;

    const braking = c.speed * throttle < 0;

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
      const speed = driveSpeed(forward, throttle, step, CAR);
      const acceleration = (speed - forward) / step;
      // Braking and cornering share tire grip; air resistance does not use it.
      const tireAcceleration = acceleration + CAR.drag * forward * Math.abs(forward);
      const grip = Math.sqrt(Math.max(0, CAR.grip ** 2 - tireAcceleration ** 2));

      // Full lock at parking speeds, progressively less steering at road speeds.
      const turn = CAR.wheelbase * CAR.cornering;
      const maxSteer = Math.atan(turn / Math.max(speed * speed, turn / Math.tan(0.60)));
      c.steerAngle += (steerInput * maxSteer - c.steerAngle) * steerResponse;
      const yawLimit = grip / Math.max(2, Math.abs(speed));
      const targetYaw = Math.max(-yawLimit, Math.min(yawLimit, speed * Math.tan(c.steerAngle) / CAR.wheelbase));
      // Collision spin remains part of the yaw velocity; the tires gradually regain control.
      const yawStep = grip * 0.65 * step;
      c.angularVel += Math.max(-yawStep, Math.min(yawStep, (targetYaw - c.angularVel) * yawResponse));
      c.heading += c.angularVel * step;

      // Turning the chassis must not instantly rotate its momentum. Tires remove sideways slip
      // with a bounded force; longitudinal momentum, including impacts, stays in speed.
      const nextSin = Math.sin(c.heading), nextCos = Math.cos(c.heading);
      const worldX = sin * speed + cos * sideways;
      const worldZ = cos * speed - sin * sideways;
      c.speed = worldX * nextSin + worldZ * nextCos;
      const slip = worldX * nextCos - worldZ * nextSin;
      const correction = Math.max(-grip * step, Math.min(grip * step, -slip * tireResponse));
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

      const targetPitch = -Math.max(-1, Math.min(1, acceleration / CAR.acceleration)) * 0.026;
      const targetRoll = Math.max(-0.09, Math.min(0.09, correction / step * 0.012));
      c.pitchVel += ((targetPitch - c.chassisPivot.rotation.x) * 68 - c.pitchVel * 11.2) * step;
      c.rollVel += ((targetRoll - c.chassisPivot.rotation.z) * 68 - c.rollVel * 11.2) * step;
      c.chassisPivot.rotation.x = Math.max(-0.22, Math.min(0.22, c.chassisPivot.rotation.x + c.pitchVel * step));
      c.chassisPivot.rotation.z = Math.max(-0.26, Math.min(0.26, c.chassisPivot.rotation.z + c.rollVel * step));
      c.heaveVel += (-c.heaveY * 85 - c.heaveVel * 12) * step;
      c.heaveY = Math.max(-0.08, Math.min(0.14, c.heaveY + c.heaveVel * step));
    }
    c.position.y = this.getGroundHeight(c.position.x, c.position.z, 'car', c.position.y);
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
    const target = throttle >= 0 ? throttle * D.speed * climb : throttle * D.reverseSpeed * climb;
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
    s.position.y = this.getGroundHeight(s.position.x, s.position.z, 'snowcat', s.position.y);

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
    // The tiller swings towards its position at a steady hydraulic pace (~1.5 s from end to end); the setter's plates swing
    // down and slide to where the Loipe under them has its classic tracks
    const lift = s.model?.tillerLift;
    if (lift) {
      const dt = Math.min(0.1, Math.max(0, elapsed - (s._tillerTime ?? elapsed)));
      s._tillerTime = elapsed;
      const target = s.tillerRaised ? TILLER_RAISED : 0, step = (TILLER_RAISED / 1.5) * dt;
      lift.value += Math.max(-step, Math.min(step, target - lift.value));
      const back = s.setterDown ? SETTER_BACK : 0; // (js/loipen.js loipeTracksAt, set by js/main.js)
      const at = back && this.loipeTracks ? this.loipeTracks(s.position.x - Math.sin(s.heading) * back, s.position.z - Math.cos(s.heading) * back, s.heading) : null;
      stepSetter(s.setter, { down: s.setterDown && !s.tillerRaised, ready: lift.value < 0.1, at, dt });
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

    let throttle = 0;
    if (this.keys.forward) throttle = this.keys.forward;
    else if (this.keys.backward) throttle = -0.6 * this.keys.backward;

    b.speed = driveSpeed(b.speed, throttle, dt, BICYCLE_DRIVE);

    const turnInput = this.turnInput(dt);

    if (Math.abs(b.speed) > 0.15) {
      const dirSign = b.speed >= 0 ? 1 : -1;
      b.heading += turnInput * 2.15 * dirSign * dt;
    }

    b.position.x += Math.sin(b.heading) * b.speed * dt;
    b.position.z += Math.cos(b.heading) * b.speed * dt;
    this.resolveHorizontalCollision(b.position, 0.65, null, b);
    this.keepOutOfBuildings(b.position, 0.65);
    b.position.y = this.getGroundHeight(b.position.x, b.position.z, mode, b.position.y);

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
    const steering = turnInput * 0.34;
    if (b.frontSteerPivot) b.frontSteerPivot.rotation.y = steering;
    if (b.handlebarPivot) b.handlebarPivot.rotation.y = steering;
    if (b.bikeFrame?.steerPivot) b.bikeFrame.steerAngle = steering;
    if (b.steeringLinkage && b.linkageRearPivot && b.linkageFrontPivot) {
      const sin = Math.sin(steering), cos = Math.cos(steering);
      const rotateAnchor = (pivot, local) => [
        pivot[0] + local[0] * cos + local[2] * sin,
        pivot[1] + local[1],
        pivot[2] - local[0] * sin + local[2] * cos
      ];
      alignBikeLink(
        b.steeringLinkage,
        rotateAnchor(b.linkageRearPivot, b.linkageRearLocal),
        rotateAnchor(b.linkageFrontPivot, b.linkageFrontLocal)
      );
    }

    // The cranks turn with the rear wheel through the gears while pedalling (~110 rpm at cruising speed) and
    // freewheel otherwise; the rider's feet follow the pedals (see poseCharacters)
    if (throttle > 0 && rearWheelDelta > 0) b.pedalPhase += rearWheelDelta / 3.2;
    b.crankPivot.rotation.x = b.pedalPhase;
    for (const pedal of b.pedals) pedal.rotation.x = -b.pedalPhase;
  }

  updateHelicopter(dt, elapsed) {
    const h = this.entities.helicopter;
    const maxHorizSpeed = 250 / 3.6; // 250 km/h, the Rega H145's top speed in the game
    const maxVertSpeed = 16.0;

    let fwdInput = 0;
    if (this.keys.forward) fwdInput = this.keys.forward;
    else if (this.keys.backward) fwdInput = -this.keys.backward;

    const yawInput = this.turnInput(dt);

    let vertInput = 0;
    if (this.keys.up) vertInput = this.keys.up;
    else if (this.keys.down) vertInput = -this.keys.down;

    if (fwdInput !== 0) {
      h.speed += fwdInput * 24.0 * dt;
      h.speed = Math.max(-maxHorizSpeed * 0.6, Math.min(maxHorizSpeed, h.speed));
    } else {
      h.speed *= Math.max(0, 1 - dt * 1.8);
    }

    if (vertInput !== 0) {
      h.verticalSpeed += vertInput * 22.0 * dt;
      h.verticalSpeed = Math.max(-maxVertSpeed, Math.min(maxVertSpeed, h.verticalSpeed));
    } else {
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
      this.reportCollision(h, groundCollider, 'ground', h.position.x, floor, h.position.z, 0, 1, 0, -h.verticalSpeed);
    }
    const ceiling = heliCeiling(floor);
    if (h.position.y > ceiling) {
      h.position.y = Math.max(ceiling, h.position.y - maxVertSpeed * dt);
      h.verticalSpeed = Math.min(0, h.verticalSpeed);
    }
    h.position.y = Math.max(floor, h.position.y);
    this.resolveHorizontalCollision(h.position, 4.5, null, h);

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
    h.tiltPivot.rotation.z = h.rollAngle;
    h.tiltPivot.position.y = Math.sin(elapsed * 2.6) * 0.18;
  }
}

export { ThirdPersonControllerManager };
