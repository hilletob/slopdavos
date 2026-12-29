import * as THREE from 'three/webgpu';
import { buildRoadNetwork } from './road-network.js';
import { createPedestrianSystem } from './pedestrian-system.js';
import { HAIRSTYLE, PersonRig, rollHairstyle } from './pedestrians.js';
import { peopleCrowd } from './character/street.js';
import { vehicleContact, resolveVehicleContact, sweptVehicleContact } from './vehicle-physics.js';
import { blowOver, lyingPose } from './vehicle-dynamics.js';
import { createObstacleGrid } from './obstacle-grid.js';
import { signalPhase, walkSignal } from './city-config.js';
import { cityUniforms, createContactShadowMaterial, createCarFlareMaterial } from './tsl-materials.js';
import { HEADLIGHTS, beamOnSnow, createVehicleHeadlight, placeVehicleHeadlight } from './vehicle-lights.js';
import { addTrafficBeam, beginTrafficBeams, endTrafficBeams } from './ground-beams.js';
import { surfaceHeight, deckHeight, groundHeight, roadTunnelAt, getLandwasserTunnel, ROAD_TOP } from './terrain.js';
import { LIVE, QUALITY, skipped } from './quality.js';
import { isWinter, onSeasonChange } from './season.js';
import {
  BODY_SPECS,
  OWN_PLATE,
  LAMPS_OUT,
  BUS_SPEC,
  buildCarGeometry,
  buildCarProxyGeometry,
  buildSteerableWheelGeo,
  createLoftedCarMaterial,
  buildLightbarGeometry,
  createLightbarMaterial,
  setLightbar,
  buildLoftedBusBodyGeometry,
  buildBusSignGeometry,
  buildBusWheelGeo,
  createBusWheelMaterial,
  createLoftedBusMaterial
} from './actor-models.js';
import { inService, releaseVehicle } from './hijack.js';
import { closeEdges, edgeAlong } from './road-closures.js';
import { T3, T3_PAINTS, createVwT3Traffic, lampCode } from './vw-t3.js';
import { createPv5Mesh, createPv5Wheels, createPv5Sign, lampCode as pv5Lamps } from './kia-pv5.js';
import { PV5_KINDS, isPv5 } from './kia-pv5-shape.js';
import { createLorryMesh, createLorryWheels } from './lorry.js';
import { LORRY, LORRY_PAINTS, LORRY_WHEEL, lorryLamps } from './lorry-shape.js';
import { taxiPlate } from './plates.js';
import { BIKES, BIKE_KINDS, BIKE_TINTS, TRAFFIC_FRAMES, createBikeTraffic } from './bicycles.js';
import { KIT, RIDER_GRIP, riderShape } from './bike-riders.js';
import { startFall, stepFall } from './bike-fall.js';
import { QUAD_MODEL, QUAD_PAINTS, QUAD_WHEELS, createQuadInstances } from './quad.js';
import { VEHICLE_SPECS, TRAFFIC_MASS, TRAFFIC_MASS_DEFAULT, playerContact, playerMass } from './vehicle-specs.js';
import { GEO } from './geo.js';

// js/traffic.js
// Manhattan traffic and pedestrians on the road graph road-network.js derives from the city as built:
// - 100 European cars (estates, hatchbacks, compact SUVs, taxis, Kia PV5 vans, two VW T3s, three police cars) keep to their lanes and follow the vehicle
//   ahead (Intelligent Driver Model), change lanes to overtake or to reach a turn lane, turn into other streets,
//   stop for the signals street-details.js shows, give way to oncoming traffic when turning left, to the avenue at
//   unsignalized corners and to pedestrians on crosswalks, and never enter an intersection they can't clear.
// - 340 pedestrians follow connected sidewalks, meet to talk, and cross signalized crosswalks on WALK.
// - Fixed-size local populations replenish distant roads and sidewalks in every direction, protecting the near view.
// - The player's vehicle or character pushes and is pushed by the traffic (SAT contact, impulses, sparks).

// (Davos: about half the upstream density — a mountain town, not Manhattan; parked cars are js/parking.js)
const NUM_CARS = QUALITY.cars; // 100 (40 on the mobile profile, js/quality.js)
const NUM_BUSES = 0; // Davos: the VBD buses run their real lines (js/vbd.js) instead of the generic ones
const NUM_BIKES = QUALITY.bikes; // 225 (60 on the mobile profile)
const NUM_QUADS = Math.max(2, Math.round(NUM_CARS * 0.07)); // 7 quads among the 100 cars (3 on the mobile profile)

// A patrol car mostly just drives its rounds, dark and quiet, and stops at the red like anybody. Now and then one is called
// out: for a while its blue lights flash and its siren sounds, it goes quicker and over the red with care. One at a time.
const CALLS = { gap: [180, 360], lasts: [20, 35], pace: 1.35 };

// Intelligent Driver Model: max acceleration, comfortable braking, time headway, standstill gap; and the sideways
// acceleration drivers accept in bends, which sets how fast they take each turn or lane shift
const CAR_DRIVER = { a: 2.0, b: 3.0, T: 1.2, s0: 2.0, aLat: 3.5 };
const BUS_DRIVER = { a: 1.1, b: 2.5, T: 1.5, s0: 2.5, aLat: 2.0 };
// The lorry pulls away slowly, brakes early, keeps a longer gap and takes the bends gently (7.5 t with a high box)
const TRUCK_DRIVER = { a: 1.0, b: 2.4, T: 1.6, s0: 2.6, aLat: 2.0 };
const LOOKAHEAD = 70; // metres a driver looks ahead for vehicles, stop lines and signals

// Retire distant actors even when looking their way: keeping them indefinitely starves upcoming streets.
// Replacements may enter the far view, but nearby visible roads and sidewalks are protected from pop-in.
const VEHICLE_RADIUS = 380;
const NEAR_RADIUS = 350;
const VEHICLE_SPAWN_DISTANCE = 250;
// (Davos) The lanes within NEAR_RADIUS carry at most one vehicle per VEHICLE_SPACING metres: the pools above are
// Manhattan's, and a mountain town's few, single-lane streets round the Promenade would otherwise be filled to jam
// density (325 vehicles on some 5 km of lanes), gridlocking the loops of short links at every junction. Vehicles that
// don't fit stay off the road until others leave the area.
const VEHICLE_SPACING = 30;
// How many of them, by the street's class (road-network.js roadClass: 0 a main axis — Promenade, Talstrasse, the road
// from Wolfgang, the Landwasserstrasse to Wiesen —, 1 a road into a side valley, 2 a quarter's street): the metres of
// lane to a car and to a cyclist. The main axes carry the cars and few cyclists, the quarters few cars and the cyclists.
const CAR_SPACING = [VEHICLE_SPACING + 6, 85, 190];
const BIKE_SPACING = [500, 200, 40];
// In winter hardly anybody cycles at 1560 m: this share of the cyclists, all of them on e-bikes (kind 0)
const WINTER_BIKES = 0.15;
// At a junction a driver takes a road of a class this many times as readily (chooseMove): cars keep to the main roads
// and leave the quarters for them, cyclists turn off into the quarters
const CAR_ROAD_PULL = [5, 2, 1];
const BIKE_ROAD_PULL = [0.5, 1.5, 4];
// Out of town (Monstein, the valley roads to it) fewer drive: below BUILT_UP mapped buildings within NEAR_RADIUS the
// spacing grows with the lack of them, up to RURAL_SPACING_MAX times as far apart (the cyclists', and the cars' on the
// quarters' streets, those up to twice: the main axes and the valley roads carry their traffic through open country)
const BUILT_UP = 60;
const RURAL_SPACING_MAX = 4;
const BUILDING_CELL = 50;

function createBusDestinationTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0c0f14';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#0058b8';
  ctx.fillRect(6, 8, 62, 48);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('M1', 37, 33);
  ctx.fillStyle = '#ff9d1c';
  ctx.font = '800 22px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('5 AV / HARLEM', 78, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

function createTrafficSystem(scene, sidewalks, obstacles, signalIntersections) {
  const group = new THREE.Group();
  group.name = 'TrafficAndPedestrians';
  let collisionListener = null;
  const collisionEvent = { a: null, b: null, kind: 'vehicle', x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, speed: 0 };

  let blowListener = null; // (e, push): the player's car struck by the traffic, js/vehicle-dynamics.js blowOver
  const setBlowListener = (listener) => { blowListener = listener; };
  function setCollisionListener(listener) {
    collisionListener = typeof listener === 'function' ? listener : null;
  }

  // What hits the player's vehicle, sound or not: (entity, 'vehicle', x, z, nx, nz, closing speed, the other's mass, the other)
  // (js/gta-damage.js)
  let impactListener = null;

  // Synchronous notification: listeners must copy any fields they retain. Normal points from b toward a.
  // (`mass`, the other's: for the player's vehicle alone)
  function reportCollision(a, b, x, y, z, nx, nz, speed, mass = 0) {
    if (mass && speed > 0.5) impactListener?.(a, 'vehicle', x, z, nx, nz, speed, mass, b);
    if (!collisionListener || speed <= 0.5) return;
    collisionEvent.a = a; collisionEvent.b = b;
    collisionEvent.x = x; collisionEvent.y = y; collisionEvent.z = z;
    collisionEvent.nx = nx; collisionEvent.nz = nz; collisionEvent.speed = speed;
    collisionListener(collisionEvent);
  }

  const dummy = new THREE.Object3D();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const unitPlane = new THREE.PlaneGeometry(1, 1);
  unitPlane.rotateX(-Math.PI * 0.5);
  const contactShadowMat = createContactShadowMaterial();

  // =========================================================================
  // 0. ROAD NETWORK
  // =========================================================================
  const network = buildRoadNetwork(sidewalks, obstacles, signalIntersections);
  const { nodes, edges, connector, curvePoint } = network;
  const landwasser = getLandwasserTunnel();

  // Sides of an intersection (road-network.js step 9): a grid intersection's are 0 east, 1 west, 2 south, 3 north;
  // centreline junctions number their arms from 4. Where lane i of edge e meets a crosswalk, measured along the
  // crosswalk: along its road's lateral axis (x across north-south roads, z across east-west ones)
  const laneCoord = (e, i) => (e.sx + e.rx * e.lanes[i]) * e.clx + (e.sz + e.rz * e.lanes[i]) * e.clz;

  for (const n of nodes) {
    n.box = new Array(n.groupCount).fill(0); // vehicles crossing it from each road (group: on the grid avenue 0, street 1)
    n.crossing = new Array(n.sideCount).fill(0); // vehicles crossing (or about to cross) the crosswalk on each side
    n.approach = new Array(n.sideCount).fill(null); // the edge arriving over each side's crosswalk
    n.road = new Array(n.sideCount).fill(null); // an edge arriving or leaving over each side's crosswalk: the road it spans
  }
  for (const e of edges) {
    e.occ = e.lanes.map(() => []); // vehicles in each lane, sorted by position
    // e.inSide / e.outSide: the crosswalks crossed on the way into e.to / out of e.from; e.axisIndex: its group at e.to;
    // e.opposite: the oncoming edge of its road there (road-network.js)
    e.to.approach[e.inSide] = e;
    if (!e.spare) e.to.road[e.inSide] = e.from.road[e.outSide] = e;
    e.through = 0; // vehicles from e crossing e.to straight on or to the right
    e.lefts = 0; // and to the left
    // e.tunnel: a street under a mountain (no sidewalks to walk there, and its height is not the ground's)
    const midX = e.x0 + e.dx * e.span / 2, midZ = e.z0 + e.dz * e.span / 2;
    e.tunnel = !!roadTunnelAt(midX, midZ);
    e.noBikes = !!e.transit || (e.tunnel && !!landwasser.project(midX, midZ, 6, true));
  }
  // Cyclists keep off the through roads out of town (e.transit: road-network.js THROUGH_ROADS) and out of the 2.8 km
  // Landwassertunnel. They can't overtake or be overtaken on a single lane, and with no other street near, the vehicle
  // pool fills it: at 4.5-7 m/s they held all traffic to their pace. The road leading only to it is no way for them either (chooseMove, spawnVehicle).
  for (let found = true; found;) {
    found = false;
    for (const e of edges) {
      if (e.noBikes || e.moves.length !== 1 || !e.moves[0].to.noBikes) continue;
      e.noBikes = found = true;
    }
  }
  // Is the intersection box held by vehicles of any road but group g's?
  const boxBusy = (n, g) => {
    for (let k = 0; k < n.box.length; k++) if (k !== g && n.box[k] > 0) return true;
    return false;
  };

  // =========================================================================
  // 1. 3D LOFTED TAXIS, ESTATES, HATCHBACKS, SUVS & KANTONSPOLIZEI PATROL CARS
  // =========================================================================
  function createVehicle(bus, half, halfWidth, axle, driver, v0) {
    return {
      bus, half, halfWidth, axle, driver, v0,
      edge: null, lane: 0, s: 0, speed: 0, acc: 0, gap: Infinity, leaderSpeed: 0,
      move: null, out: 0, conn: null, cs: 0, trail: null, commit: null, claimed: false, yielding: false, yieldAt: 0,
      wait: 0, laneTimer: Math.random() * 0.5,
      dl: 0, dlv: 0, blink: 0, blinkPhase: Math.random() * 0.8,
      // (a mission's wish, js/missions-ambulance.js: `aside` m right of the lane's centre the driver holds the car
      // instead of the centre, pulled over to the kerb; `slow` m/s the driver goes at most, braking down to it gently)
      aside: 0, slow: Infinity,
      blue: false, // (a patrol car on a call: stepCalls)
      x: 0, z: 0, prevX: 0, prevZ: 0, tx: 0, tz: 1, nose: 0, yaw: 0, yawRate: 0, steer: 0,
      pitch: 0, roll: 0, pitchVel: 0, rollVel: 0, vx: 0, vz: 0, yawOffset: 0, yawVel: 0, impactTime: 0,
      pAhead: Infinity, pRight: 0, pSpeed: 0, wheelSpin: Math.random() * Math.PI * 2
    };
  }

  // European body classes (js/car-bodies.js): estate ('sedan', also the police car), hatchback, compact SUV,
  // the taxi (an estate with a roof sign), each with separate spinning wheels; the box lorry ('truck', js/lorry.js); the VW T3
  // ('t3', js/vw-t3.js: a mesh and a material of its own, its axles not the same way from the middle); and the Kia PV5s,
  // the vans of the pool (js/kia-pv5.js, likewise), in their chassis variants: on the mobile profile, where every kind of
  // body is two draws and its own vertices, only the passenger and the cargo van, which share theirs, and the camper one can sleep in
  const PV5_POOL = QUALITY.mobile ? ['pv5', 'pv5cargo', 'pv5camper'] : ['pv5cargo', 'pv5', 'pv5box', 'pv5high', 'pv5camper', 'pv5pickup', 'pv5cargo', 'pv5', 'pv5camper', 'pv5cargo'];
  const KINDS = ['taxi', 'sedan', 'hatch', 'suv', 'truck', 't3', ...new Set(PV5_POOL)];
  const SPECS = { ...BODY_SPECS, ...PV5_KINDS, t3: T3, truck: LORRY };
  const PV5_TAXI = 21; // (one of the taxis is a passenger PV5, in yellow, with its own roof sign)
  const T3_SLOTS = new Set([12, 32]); // (their places in the pool: two, on the mobile profile's 40 cars as well)
  // (the cars' wheels, a draw for each of the two rims, `wheels` of js/car-bodies.js; the right ones are turned round)
  const carWheels = Object.fromEntries(['sedan', 'hatch'].map((kind) => {
    const spec = BODY_SPECS[kind];
    return [spec.wheels, { mesh: new THREE.InstancedMesh(buildSteerableWheelGeo(spec, 1), createLoftedCarMaterial(spec, true), NUM_CARS * 4), radius: spec.wheelRadius, n: 0 }];
  }));

  const policeWhite = new THREE.Color(0xf6f9fc);
  // Swiss car colours: white, black, greys, silver, dark blue, now and then a red, a light blue or a sage green; the taxis dark
  const swiss = [0xf3f4f4, 0x0d0e10, 0x5b6066, 0xb3b8bc, 0x15171a, 0xeceeee, 0x44494f, 0x16233c, 0x83888d, 0xf6f6f3, 0x111316, 0x6f757b, 0x8a1518, 0xc6cace, 0x1d3150, 0x33373c];
  const PALETTES = {
    taxi: [0x0b0c0e, 0x101216, 0x1b1e22],
    sedan: swiss,
    hatch: [...swiss, 0xa3161b, 0x6d92ac, 0xe9e7df],
    suv: [0x0e1012, 0xf2f3f3, 0x7b8085, 0x2c3035, 0x1a2a45, 0x59635b, 0xeceeee, 0xb0b5b9, 0x15171a, 0x4d5257],
    // (the PV5's own colours: clear white, a pale sage, blue-grey, dark ocean; the works' vans mostly white)
    pv5: [0xf0f1ef, 0x3d5560, 0x8d9a8c, 0x2a2d31, 0xc9ccc9, 0x5a7184],
    pv5cargo: [0xf3f4f3, 0xf3f4f3, 0x3e5c86, 0xd8d9d6, 0x47604a],
    pv5high: [0xf3f4f3, 0x9aa0a4], pv5box: [0xf3f4f3, 0x2f4a6b], pv5pickup: [0xb8521f, 0xf3f4f3], pv5camper: [0x7f927f, 0xc9b894],
    truck: LORRY_PAINTS, // (each paint brings its finish: js/lorry-shape.js finishOf)
    t3: T3_PAINTS
  };
  // The two T3s come in all their colours: each time one enters the area it wears the next (the royal blue first)
  const t3Colours = T3_PAINTS.map((hex) => new THREE.Color(hex).toArray().map(Math.fround));
  let t3Colour = 0;
  const pick = (kind, i) => new THREE.Color(PALETTES[kind][(i * 7 + 3) % PALETTES[kind].length]);

  const cars = [];
  const counts = Object.fromEntries(KINDS.map((k) => [k, 0]));
  let policeCount = 0, taxis = 0;

  for (let i = 0; i < NUM_CARS; i++) {
    const isPolice = (i % 40) === 6; // (three patrol cars, one on a phone)
    const k = i % 20;
    // 20% estates, 25% hatchbacks, 20% compact SUVs, 10% vans (the PV5s), 10% taxis (Davos has many), 15% box lorries (the
    // deliveries of a town at the end of its valley), spread through the pool (k = 3, 10, 17: the lanes fill in its order)
    const bodyType = isPolice ? 'sedan' : T3_SLOTS.has(i) ? 't3' : i === PV5_TAXI ? 'pv5' : k === 3 || k === 10 || k === 17 ? 'truck' : k < 2 ? 'taxi' : k < 7 ? 'sedan' : k < 13 ? 'hatch' : k < 18 ? 'suv' : PV5_POOL[(2 * Math.floor(i / 20) + k - 18) % PV5_POOL.length];
    counts[bodyType]++;
    if (isPolice) policeCount++;
    const pv5 = isPv5(bodyType), isTaxi = bodyType === 'taxi' || i === PV5_TAXI, isSUV = bodyType === 'suv';
    const col = isPolice ? policeWhite : i === PV5_TAXI ? new THREE.Color(0xf2c200) : pick(bodyType, pv5 ? Math.floor(i / 20) + k : i);
    const spec = SPECS[bodyType];
    const half = (spec.zFront - spec.zRear) / 2;
    const halfWidth = (typeof spec.halfWidth === 'number' ? spec.halfWidth : Math.max(...spec.halfWidth.map((w) => w[1]))) - 0.02;
    const v0 = bodyType === 'truck' ? 8.4 : bodyType === 't3' ? 8.8 : bodyType === 'pv5box' ? 9.2 : 10; // (a laden lorry is the slowest thing on the road, 50 hp and a brick's shape not much quicker)
    const car = createVehicle(false, half, halfWidth, spec.wheelZ, bodyType === 'truck' ? TRUCK_DRIVER : CAR_DRIVER, v0 + (i % 5) * 0.9);
    // paint as float32 values, so renderCar() can tell whether an instance slot's paint changes by comparing
    const paint = [Math.fround(col.r), Math.fround(col.g), Math.fround(col.b)];
    Object.assign(car, { isTaxi, isPolice, isSUV, isElectric: pv5, bodyType, paint, plate: isTaxi ? taxiPlate(taxis++) : null });
    cars.push(car);
  }

  // Per body type: the full model (with separately instanced spinning wheels near the camera) and, beyond
  // CAR_PROXY_DISTANCE, the ~250-triangle stand-in. Instance slots are handed out every frame to the cars the camera
  // can see (or whose shadow it may see), see renderCar(). Per-instance paint & lamp / livery state the car material
  // reads: brake lights, left (+x) & right (-x) turn signals, livery (1 = police).
  const t3s = createVwT3Traffic(Math.max(1, counts.t3));
  const bodies = { t3: { near: t3s.near, far: t3s.far }, truck: { near: createLorryMesh('near', counts.truck), far: createLorryMesh('far', counts.truck) } };
  for (const kind of KINDS) {
    if (isPv5(kind)) bodies[kind] = { near: createPv5Mesh(kind, 'near', counts[kind]), far: createPv5Mesh(kind, 'far', counts[kind]) };
    if (bodies[kind]) continue;
    const n = Math.max(1, counts[kind]); // (never a zero-sized buffer: WebGPU would blank the frame)
    const mat = createLoftedCarMaterial(BODY_SPECS[kind]);
    const lodMesh = (g) => {
      g.setAttribute('paintColor', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute('carState', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
      return new THREE.InstancedMesh(g, mat, n);
    };
    bodies[kind] = { near: lodMesh(buildCarGeometry(BODY_SPECS[kind], false)), far: lodMesh(buildCarProxyGeometry(BODY_SPECS[kind])) };
  }
  const bodyMeshes = Object.values(bodies).flatMap((b) => [b.near, b.far]);

  const pv5Count = cars.filter((c) => c.isElectric).length;
  const pv5WheelLeft = createPv5Wheels(-1, pv5Count * 2), pv5WheelRight = createPv5Wheels(1, pv5Count * 2), pv5Sign = createPv5Sign(1);
  // (a lorry's wheels: single ones ahead, twins behind; the right ones are the left ones turned round)
  const lorryWheelFront = createLorryWheels(false, 1, counts.truck * 2), lorryWheelRear = createLorryWheels(true, 1, counts.truck * 2);
  const carWheelInsts = Object.values(carWheels).map((w) => w.mesh);

  // 3D Collision Spark & Debris Particle Pool
  const MAX_SPARKS = 120;
  const sparkGeo = new THREE.BoxGeometry(0.038, 0.038, 0.26);
  const sparkMat = new THREE.MeshBasicNodeMaterial({ color: 0xffc438 });
  const sparkInst = new THREE.InstancedMesh(sparkGeo, sparkMat, MAX_SPARKS);
  const sparks = [];
  let sparkCursor = 0;
  for (let s = 0; s < MAX_SPARKS; s++) {
    sparks.push({ x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.4 });
  }
  function spawnCollisionSparks(x, y, z, nx, nz, impactSpeed) {
    const count = Math.min(24, Math.max(8, Math.floor(impactSpeed * 1.4)));
    const tx = -nz;
    const tz = nx;
    for (let k = 0; k < count; k++) {
      const sp = sparks[sparkCursor];
      sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
      const spread = (Math.random() - 0.5) * 2.2;
      const outBoost = (0.3 + Math.random() * 0.9) * Math.min(14.0, impactSpeed * 0.65);
      const tanBoost = spread * Math.min(12.0, impactSpeed * 0.55);
      sp.x = x + (Math.random() - 0.5) * 0.35;
      sp.y = y + (Math.random() - 0.5) * 0.18;
      sp.z = z + (Math.random() - 0.5) * 0.35;
      sp.vx = nx * outBoost + tx * tanBoost;
      sp.vy = 0.6 + Math.random() * 3.4; // (up to 0.35 m: they fly off the sheet metal, not over the roof)
      sp.vz = nz * outBoost + tz * tanBoost;
      sp.maxLife = 0.28 + Math.random() * 0.24;
      sp.life = sp.maxLife;
    }
  }

  // The patrol cars' blue roof light bars (the Kantonspolizei Graubünden livery is painted by the estate material from the
  // instance's carState, see js/car-material.js)
  // (two meshes, since `lit` holds for a mesh as a whole: the dark bars of those on patrol, the flashing ones of a call)
  const lightbars = [false, true].map((lit) => {
    const m = new THREE.InstancedMesh(buildLightbarGeometry(BODY_SPECS.sedan), createLightbarMaterial(), Math.max(1, policeCount));
    setLightbar(m, lit);
    return m;
  });
  const carShadowInst = new THREE.InstancedMesh(unitPlane, contactShadowMat, NUM_CARS);
  carShadowInst.renderOrder = 998;

  // (only the full models near the camera cast shadows: the proxies, beyond CAR_PROXY_DISTANCE, receive them)
  for (const kind of KINDS) {
    bodies[kind].near.castShadow = true;
    for (const m of [bodies[kind].near, bodies[kind].far]) m.receiveShadow = true;
  }
  for (const m of lightbars) m.castShadow = true;
  for (const m of [t3s.wheelLeft, t3s.wheelRight, pv5WheelLeft, pv5WheelRight, lorryWheelFront, lorryWheelRear, ...carWheelInsts]) m.castShadow = m.receiveShadow = true;

  group.add(
    ...bodyMeshes,
    ...carWheelInsts,
    t3s.wheelLeft,
    t3s.wheelRight,
    pv5WheelLeft,
    pv5WheelRight,
    lorryWheelFront,
    lorryWheelRear,
    pv5Sign,
    sparkInst,
    ...lightbars
  );

  // =========================================================================
  // 2. LOFTED MTA SELECT BUS SERVICE BLUE & WHITE CITY BUSES (32 BUSES)
  // =========================================================================
  const busBodyGeo = buildLoftedBusBodyGeometry();
  // Per-instance lamp state the bus material reads: brake lights, left (+x) & right (-x) turn signals (renderBus)
  // (buffers of at least one instance: WebGPU rejects zero-sized buffers, and a rejected one blanks the whole frame)
  const BUS_CAPACITY = Math.max(1, NUM_BUSES);
  const busStates = new THREE.InstancedBufferAttribute(new Float32Array(BUS_CAPACITY * 4), 4);
  busBodyGeo.setAttribute('busState', busStates);
  // Destination signs above the windshield, by the front door & above the rear window
  const busHeaderGeo = buildBusSignGeometry();

  const busBodyMat = createLoftedBusMaterial();
  const busDestMat = new THREE.MeshBasicNodeMaterial({
    map: createBusDestinationTexture()
  });

  const busWheelMat = createBusWheelMaterial();
  const busBodyInst = new THREE.InstancedMesh(busBodyGeo, busBodyMat, BUS_CAPACITY);
  const busHeaderInst = new THREE.InstancedMesh(busHeaderGeo, busDestMat, BUS_CAPACITY);
  const busWheelLeftInst = new THREE.InstancedMesh(buildBusWheelGeo(-1), busWheelMat, BUS_CAPACITY * 2);
  const busWheelRightInst = new THREE.InstancedMesh(buildBusWheelGeo(1), busWheelMat, BUS_CAPACITY * 2);
  const busShadowInst = new THREE.InstancedMesh(unitPlane, contactShadowMat, BUS_CAPACITY);
  busShadowInst.renderOrder = 998;
  for (const mesh of [busBodyInst, busHeaderInst, busShadowInst]) mesh.count = NUM_BUSES;
  busWheelLeftInst.count = busWheelRightInst.count = NUM_BUSES * 2;

  busBodyInst.castShadow = busBodyInst.receiveShadow = true;
  busWheelLeftInst.castShadow = busWheelLeftInst.receiveShadow = true;
  busWheelRightInst.castShadow = busWheelRightInst.receiveShadow = true;

  const buses = [];
  for (let i = 0; i < NUM_BUSES; i++) buses.push(createVehicle(true, 6.0, 1.3, 3.6, BUS_DRIVER, 8 + (i % 3)));
  group.add(busBodyInst, busHeaderInst, busWheelLeftInst, busWheelRightInst);

  // Bicycles sharing the traffic lanes at 16-26 km/h, three kinds of them (js/bicycles.js: e-bikes, mountain bikes and
  // racing bikes), one draw near and one far for all, their wheels, cranks and bars turning in the vertex stage; the
  // riders (js/bike-riders.js) in what one wears on each, with a helmet, fists on the grips
  const BIKE_DRIVER = { a: 1.0, b: 2.0, T: 1.0, s0: 1.5, aLat: 2.0 };
  // The bikes in view are packed to the front each frame, in two sets: those near the camera cast shadows and have their
  // spokes, the distant ones neither.
  const BIKE_NEAR = QUALITY.mobile ? 35 : 60;
  const bikeSet = createBikeTraffic(NUM_BIKES);
  group.add(...bikeSet.meshes);
  // The riders: a few bodies for each kind of bike (js/character/street.js), posed on their bikes by PersonRig.ride
  const riderCrowd = peopleCrowd(NUM_BIKES + NUM_QUADS, { role: 'riders', farDistance: 40, dress: { riders: true }, shape: riderShape });
  for (const m of riderCrowd.meshes) group.add(m);
  const bikeLook = { tint: null, kind: 0, spin: 0, crank: 0, steer: 0 };
  const riderHash = (i, salt) => {
    const v = Math.sin(i * 91.3458 + salt * 47.853) * 23421.631;
    return v - Math.floor(v);
  };
  // (no mohawk under a helmet)
  const helmetHair = (h) => (h.hairstyle === HAIRSTYLE.MOHAWK ? { hairstyle: HAIRSTYLE.PLAIN, hair: 0 } : { ...h, hair: h.hair > 0.9 ? h.hair : h.hair * 0.5 });
  const bikes = [];
  for (let i = 0; i < NUM_BIKES; i++) {
    const bike = createVehicle(false, 0.9, 0.3, 0.55, BIKE_DRIVER, 4.5 + (i % 5) * 0.65);
    bike.bike = true;
    bike.slot = i;
    // three of five are e-bikes, the quicker fifth racing bikes
    bike.kind = [0, 1, 0, 0, 2][i % 5];
    const paints = BIKE_TINTS[BIKE_KINDS[bike.kind]];
    bike.paintHex = paints[Math.floor(riderHash(i, 9) * paints.length)];
    bike.frameTint = new THREE.Color(bike.paintHex);
    bike.wheelSpin = 0;
    // the rider: one of the city's people (js/pedestrians.js), pedalling with the bike's travel, a foot down at a stop
    const female = riderHash(i, 1) < 0.42;
    bike.rider = new PersonRig({
      seed: i * 2.414 + 0.71, female, scale: (female ? 0.96 : 0.99) + riderHash(i, 4) * 0.05,
      girth: (bike.kind === 2 ? 0.8 : 0.88) + riderHash(i, 5) * (bike.kind === 2 ? 0.1 : 0.18), ...helmetHair(rollHairstyle(riderHash(i, 2), female)),
      grip: RIDER_GRIP, kit: [KIT.TOWN, KIT.TRAIL, KIT.RACE][bike.kind]
    });
    bike.pedal = riderHash(i, 6) * Math.PI * 2;
    bike.footDown = 0;
    bike.bank = 0;
    bike.footSide = riderHash(i, 7) < 0.6 ? 1 : -1;
    bikes.push(bike);
  }
  // Quads among the cars (the farmers' and the huts' four-wheelers, on the road in Davos the year round): the quad of
  // js/quad.js, one instanced draw (each its own body colour), the rider one of the city's people sitting on it
  // (PersonRig.ride, no cranks). They drive as the cars do and count with them (update), a little slower. The player
  // takes one like a car (js/gta-takeover.js): held, it is not drawn; left standing (parked), it is, without its rider.
  const QUAD_SEAT = { ...QUAD_MODEL.seat, footDown: 0, footSide: 1, look: 0 };
  QUAD_SEAT.grips = [1, -1].map((side) => ({ at: new THREE.Vector3(side * QUAD_SEAT.gripHalf, QUAD_SEAT.bars.y, QUAD_SEAT.bars.z), dir: new THREE.Vector3(side, 0, -0.25).normalize() }));
  const quadSet = createQuadInstances(NUM_QUADS);
  const quadInst = quadSet.mesh, quadWheelInst = quadSet.wheels;
  let quadsShown = false; // any of them in this frame
  for (const m of [quadInst, quadWheelInst]) { m.frustumCulled = false; m.castShadow = m.receiveShadow = true; }
  const quadWheelM = new THREE.Matrix4(), quadWheelR = new THREE.Euler(0, 0, 0, 'YXZ');
  const quadPalette = [...QUAD_PAINTS, 0x3a3d42];
  const quadColour = new THREE.Color();
  const quads = [];
  for (let i = 0; i < NUM_QUADS; i++) {
    const quad = createVehicle(false, QUAD_MODEL.dims.halfL, QUAD_MODEL.dims.halfW, QUAD_MODEL.wheelZ, CAR_DRIVER, 8.5 + (i % 3) * 0.9);
    const female = riderHash(i, 11) < 0.3;
    Object.assign(quad, { quad: true, slot: i, paintHex: quadPalette[i % quadPalette.length], rider: new PersonRig({
      seed: i * 3.171 + 0.29, female, scale: (female ? 0.93 : 0.98) + riderHash(i, 14) * 0.08,
      girth: 0.92 + riderHash(i, 15) * 0.2, ...helmetHair(rollHairstyle(riderHash(i, 12), female)), grip: RIDER_GRIP
    }) });
    quadInst.setMatrixAt(i, zero);
    for (let k = 0; k < 4; k++) quadWheelInst.setMatrixAt(i * 4 + k, zero);
    quadColour.setHex(quad.paintHex).toArray(quadSet.paint.array, i * 3);
    quads.push(quad);
  }
  group.add(quadInst, quadWheelInst);
  // Cars, buses and bikes interleaved in proportion: the lanes around the focus are filled in this order (update), and
  // where they take only a few (out of town), the first in it would otherwise get them all
  const vehicles = [cars, buses, bikes, quads].flatMap((list) => list.map((v, i) => [(i + 0.5) / list.length, v]))
    .sort((p, q) => p[0] - q[0]).map(([, v]) => v);

  // =========================================================================
  // 3. PEDESTRIAN SYSTEM
  // =========================================================================
  const player = { active: false, entity: null, x: 0, z: 0, vx: 0, vz: 0, fx: 0, fz: 1,
    halfW: VEHICLE_SPECS.car.box.halfW, halfL: VEHICLE_SPECS.car.box.halfL }; // the player's VW T3 (js/vw-t3.js)
  const nearEdges = [];
  const nearSignals = [];
  const pedestrianSystem = createPedestrianSystem(network, {
    player, nearEdges, nearSignals, mayCross, walkOn, visible, nearView
  });
  if (!skipped('pedestrians')) group.add(...pedestrianSystem.meshes); // (?qset=skip:pedestrians: they walk unseen)

  // Add vehicle contact shadows last + pre-allocated Clustered SpotLight / PointLight pools
  group.add(carShadowInst, busShadowInst);

  const HEADLIGHT_POOL_SIZE = 96;
  const POLICE_LIGHT_POOL_SIZE = 6;
  const MAX_LIGHT_DIST = 115;
  const MAX_LIGHT_DIST_SQ = MAX_LIGHT_DIST * MAX_LIGHT_DIST;
  const DUAL_BEAM_DIST_SQ = 96 * 96;
  const DUAL_BEAM_MAX_VEHICLES = 44;

  const trafficLightsGroup = new THREE.Group();
  trafficLightsGroup.name = 'TrafficClusteredLights';
  group.add(trafficLightsGroup);

  const headlightPool = [];
  for (let i = 0; i < HEADLIGHT_POOL_SIZE; i++) {
    const spot = createVehicleHeadlight();
    spot.position.set(0, -1000, 0);
    spot.target.position.set(0, -1001, 0);
    trafficLightsGroup.add(spot, spot.target);
    headlightPool.push(spot);
  }

  const policeLightPool = [];
  for (let i = 0; i < POLICE_LIGHT_POOL_SIZE; i++) {
    const pt = new THREE.PointLight(0x1868ff, 0, 12.0, 1.25); // (Swiss blue lights: no red)
    pt.position.set(0, -1000, 0);
    trafficLightsGroup.add(pt);
    policeLightPool.push(pt);
  }

  // Nothing shows until it has been placed
  const carInstances = [...bodyMeshes, ...carWheelInsts, t3s.wheelLeft, t3s.wheelRight, pv5WheelLeft, pv5WheelRight, lorryWheelFront, lorryWheelRear, pv5Sign, ...lightbars, carShadowInst];
  const busInstances = [busBodyInst, busHeaderInst, busWheelLeftInst, busWheelRightInst, busShadowInst];
  for (const inst of [...carInstances, ...busInstances, sparkInst]) {
    inst.frustumCulled = false;
    for (let i = 0; i < inst.count; i++) inst.setMatrixAt(i, zero);
  }

  scene.add(group);

  // =========================================================================
  // 4. WHO IS WHERE: LANE OCCUPANCY, INTERSECTIONS, VIEW, PLAYER
  // =========================================================================
  let clock = 0;
  let avePhase = 'green';
  let stPhase = 'red';
  let aveWalk = true;
  let stWalk = false;
  const phaseOf = (e) => (e.axisIndex === 0 ? avePhase : stPhase);
  let focusX = 0;
  let focusZ = 140;

  // Lane lists hold pooled { v, s } entries sorted by position s along the lane, rebuilt every frame
  const pool = [];
  let poolUsed = 0;
  const filled = [];
  function occupy(list, v, s) {
    let o = pool[poolUsed++];
    if (!o) pool.push((o = { v: null, s: 0 }));
    o.v = v;
    o.s = s;
    if (!list.length) filled.push(list);
    list.push(o);
    for (let k = list.length - 1; k > 0 && list[k - 1].s > s; k--) {
      list[k] = list[k - 1];
      list[k - 1] = o;
    }
  }

  // Half way through a lane change a vehicle still occupies the lane it is leaving (-1 left, 1 right)
  function straddle(v) {
    if (v.conn) return 0;
    if (v.dl > 0.5 && v.lane + 1 < v.edge.lanes.length) return 1;
    if (v.dl < -0.5 && v.lane > 0) return -1;
    return 0;
  }

  // A vehicle crossing an intersection, or committed to crossing it, holds it against crossing traffic and
  // pedestrians on the crosswalks it passes, and its place in the lane it heads for. The counters it raises are reset
  // next frame for just the nodes and edges touched (a few hundred out of thousands)
  const touchedNodes = [];
  const touchedEdges = [];
  const touchNode = (n) => {
    if (!n.touched) {
      n.touched = true;
      touchedNodes.push(n);
    }
    return n;
  };
  const touchEdge = (e) => {
    if (!e.touched) {
      e.touched = true;
      touchedEdges.push(e);
    }
    return e;
  };
  function claim(v) {
    if (v.claimed) return;
    v.claimed = true;
    const e = v.edge;
    const f = v.move.to;
    touchNode(e.to).box[e.axisIndex]++;
    if (f.passThrough) touchNode(f.to).box[f.axisIndex]++; // and the junction beyond a link it drives through without stopping
    if (!v.conn || v.cs < v.half + 2.5) e.to.crossing[e.inSide]++; // until its tail is past the crosswalk on its way in
    if (v.move.turn !== 'L') touchEdge(e).through++;
    if (!v.yielding) cross(v);
    occupy(f.occ[v.out], v, v.conn ? v.cs - v.conn.len : v.s - e.len - connector(e, v.lane, f, v.out).len);
  }

  // ...and, unless still waiting inside to turn left, the oncoming lanes and the crosswalk on its way out
  function cross(v) {
    const e = v.edge;
    if (v.move.turn === 'L') touchEdge(e).lefts++;
    touchNode(e.to).crossing[v.move.to.outSide]++;
    v.yielding = false;
  }

  function buildOccupancy() {
    for (const list of filled) list.length = 0;
    filled.length = 0;
    poolUsed = 0;
    for (const n of touchedNodes) {
      n.box.fill(0);
      n.crossing.fill(0);
      n.touched = false;
    }
    touchedNodes.length = 0;
    for (const e of touchedEdges) {
      e.through = e.lefts = 0;
      e.touched = false;
    }
    touchedEdges.length = 0;
    for (const v of vehicles) v.claimed = false;
    for (const v of vehicles) {
      const e = v.edge;
      if (!e) continue;
      if (!v.conn) {
        occupy(e.occ[v.lane], v, v.s);
        const side = straddle(v);
        if (side) occupy(e.occ[v.lane + side], v, v.s);
        if (v.commit === e.to) claim(v);
        if (v.s < v.half) touchNode(e.from).crossing[e.outSide]++; // its tail still over the crosswalk behind it
      } else {
        claim(v);
        occupy(e.occ[v.lane], v, e.len + v.cs); // until it is out of the intersection, still ahead of those behind it
      }
    }
  }

  // The camera's view, for drawing and protecting nearby spawn locations
  const frustum = new THREE.Frustum();
  const viewProjection = new THREE.Matrix4();
  let hasView = false;
  let camX = 0;
  let camY = 10;
  let camZ = 140;
  let camFwdX = 0;
  let camFwdZ = 1;
  function updateView(camera) {
    hasView = !!camera;
    if (!camera) return;
    camera.updateMatrixWorld();
    camX = camera.position.x;
    camY = camera.position.y;
    camZ = camera.position.z;
    const me = camera.matrixWorld.elements;
    camFwdX = -me[8];
    camFwdZ = -me[10];
    viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(viewProjection);
  }
  // Could the camera see a sphere of radius r, 1 m above the level `y` something stands on at (x, z)? Without a level,
  // the ground: not for a vehicle on a road, whose level can be a bridge above it or a tunnel 160 m below (elevate).
  // Side planes only: the near and far planes depend on depth conventions, and the side planes alone already rule out
  // everything behind the camera.
  function visible(x, z, r, y = groundHeight(x, z)) {
    if (!hasView) return false;
    y += 1;
    for (let k = 0; k < 4; k++) {
      const { normal, constant } = frustum.planes[k];
      if (normal.x * x + normal.y * y + normal.z * z + constant < -r) return false;
    }
    return true;
  }

  function nearView(x, z, radius, distance, y = groundHeight(x, z)) {
    return hasView && Math.hypot(x - camX, camY - y, z - camZ) < distance && visible(x, z, radius, y);
  }

  // Edges and signalized intersections around the focus, to place vehicles and pedestrians on
  // Mapped buildings per BUILDING_CELL square (by their first corner), for how built up the area around the focus is
  const buildingCells = new Map();
  for (const b of GEO.town?.buildings || []) {
    const k = Math.floor(b.ring[0] / BUILDING_CELL) * 100000 + Math.floor(b.ring[1] / BUILDING_CELL);
    buildingCells.set(k, (buildingCells.get(k) || 0) + 1);
  }
  function buildingsNear(x, z, r) {
    let n = 0;
    for (let ix = Math.floor((x - r) / BUILDING_CELL); ix <= Math.floor((x + r) / BUILDING_CELL); ix++) {
      for (let iz = Math.floor((z - r) / BUILDING_CELL); iz <= Math.floor((z + r) / BUILDING_CELL); iz++) {
        const cx = (ix + 0.5) * BUILDING_CELL - x, cz = (iz + 0.5) * BUILDING_CELL - z;
        if (cx * cx + cz * cz < r * r) n += buildingCells.get(ix * 100000 + iz) || 0;
      }
    }
    return n;
  }

  let nearX = Infinity;
  let nearZ = Infinity;
  // The cars and the cyclists the lanes around the focus take, by the class of their street (CAR_SPACING, BIKE_SPACING),
  // those driving there now (update), and the streets of each class
  let shareWas = LIVE.traffic;
  const carCap = [0, 0, 0], bikeCap = [0, 0, 0];
  onSeasonChange(() => { nearX = Infinity; }); // (the caps anew with the next frame)
  const carsOn = [0, 0, 0], bikesOn = [0, 0, 0];
  const nearClass = [[], [], []];
  function refreshNear() {
    if (Math.hypot(focusX - nearX, focusZ - nearZ) < 40 && shareWas === LIVE.traffic) return;
    shareWas = LIVE.traffic;
    nearX = focusX;
    nearZ = focusZ;
    nearEdges.length = 0;
    nearSignals.length = 0;
    const metres = [0, 0, 0], bikeMetres = [0, 0, 0];
    for (const list of nearClass) list.length = 0;
    for (const e of edges) {
      if (e.spare && !e.open) continue; // (the buses' own lane today)
      const s = clamp((focusX - e.sx) * e.dx + (focusZ - e.sz) * e.dz, 0, e.len);
      const dx = e.sx + e.dx * s - focusX, dz = e.sz + e.dz * s - focusZ;
      if (dx * dx + dz * dz < NEAR_RADIUS * NEAR_RADIUS) {
        nearEdges.push(e);
        // (only the stretch within NEAR_RADIUS: a long valley road's runs reach far beyond it)
        const b = (e.sx - focusX) * e.dx + (e.sz - focusZ) * e.dz;
        const q = Math.sqrt(Math.max(0, b * b - ((e.sx - focusX) ** 2 + (e.sz - focusZ) ** 2 - NEAR_RADIUS * NEAR_RADIUS)));
        const m = Math.max(0, Math.min(e.len, q - b) - Math.max(0, -b - q)) * e.lanes.length;
        const c = e.cls ?? 2;
        nearClass[c].push(e);
        metres[c] += m;
        if (!e.noBikes) bikeMetres[c] += m;
      }
    }
    const rural = clamp(BUILT_UP / Math.max(1, buildingsNear(focusX, focusZ, NEAR_RADIUS)), 1, RURAL_SPACING_MAX);
    for (let c = 0; c < 3; c++) {
      // (never a road with nobody on it: two cars at least where there are 200 m of it)
      carCap[c] = Math.max(metres[c] > 200 ? 2 : 0, Math.floor(metres[c] / (CAR_SPACING[c] * (c === 2 ? Math.min(rural, 2) : 1)) * LIVE.traffic));
      bikeCap[c] = Math.floor((bikeMetres[c] / (BIKE_SPACING[c] * rural)) * (isWinter() ? WINTER_BIKES : 1) * LIVE.traffic);
    }
    for (const n of nodes) {
      const dx = n.x - focusX, dz = n.z - focusZ;
      if (n.signal && dx * dx + dz * dz < NEAR_RADIUS * NEAR_RADIUS) nearSignals.push(n);
    }
  }

  // Where the player is relative to v: metres ahead, metres to the right, and how fast it moves v's way
  function relateToPlayer(v) {
    v.pAhead = Infinity;
    if (!player.active) return;
    const dx = player.x - v.x;
    const dz = player.z - v.z;
    if (Math.abs(dx) > LOOKAHEAD + 10 || Math.abs(dz) > LOOKAHEAD + 10) return;
    const fx = Math.sin(v.yaw);
    const fz = Math.cos(v.yaw);
    v.pAhead = dx * fx + dz * fz;
    v.pRight = dz * fx - dx * fz;
    v.pSpeed = Math.max(0, player.vx * fx + player.vz * fz);
  }

  // The trams' sections (trams.js), solid bodies the traffic brakes behind and bounces off
  let tramBodies = [];
  // The traffic and the people on the crosswalks, hashed once a frame for vehicles off the lane graph (the VBD buses,
  // js/vbd.js) to brake for: nearestAhead(x, z, dx, dz, range, halfWidth, y, out)
  const obstacleGrid = createObstacleGrid();
  function hashObstacles() {
    obstacleGrid.clear();
    for (const v of vehicles) {
      if (v.edge) obstacleGrid.add(v.x, v.z, v.y, Math.sin(v.yaw), Math.cos(v.yaw), v.half, v.halfWidth, v.speed, v.bike ? 'bike' : 'car', v);
    }
    for (const p of pedestrianSystem.peds) if (p.node && !p.waiting) obstacleGrid.add(p.x, p.z, undefined, 0, 0, 0.35, 0.35, 0, 'ped', p);
  }
  // Gap to the nearest tram section ahead in v's lane (v._tramSpeed: how fast it moves v's way)
  function tramGap(v) {
    let gap = Infinity;
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
    for (const b of tramBodies) {
      const dx = b.x - v.x, dz = b.z - v.z;
      if (Math.abs(dx) > LOOKAHEAD + 10 || Math.abs(dz) > LOOKAHEAD + 10) continue;
      const ahead = dx * fx + dz * fz;
      if (ahead < 0 || ahead > LOOKAHEAD) continue;
      // the section's extent along and across v's heading
      const along = b.halfL * Math.abs(b.sin * fx + b.cos * fz) + b.halfW * Math.abs(b.cos * fx - b.sin * fz);
      const across = b.halfL * Math.abs(b.sin * fz - b.cos * fx) + b.halfW * Math.abs(b.cos * fz + b.sin * fx);
      if (Math.abs(dz * fx - dx * fz) > v.halfWidth + across + 0.3) continue;
      const g = ahead - v.half - along;
      if (g < gap) { gap = g; v._tramSpeed = Math.max(0, b.vx * fx + b.vz * fz); }
    }
    return gap;
  }

  // Gap to the player if it is ahead in the lane whose centre is `off` metres to the right of v
  function playerGap(v, off) {
    if (v.pAhead < 0 || v.pAhead > LOOKAHEAD) return Infinity;
    // (pulled over for the player, v.aside: the driver has made the room and rolls on beside it, a hand's breadth is enough)
    if (Math.abs(v.pRight - off) > v.halfWidth + player.halfW + (v.aside ? 0.1 : 0.4)) return Infinity;
    return v.pAhead - v.half - player.halfL;
  }

  // =========================================================================
  // 5. DRIVING
  // =========================================================================
  // The lane nearest to `lane` that move m can be made from (m.out[i] is the lane lane i leads to, or -1)
  function nearestLane(m, lane) {
    let best = -1;
    for (let i = 0; i < m.out.length; i++) {
      if (m.out[i] >= 0 && (best < 0 || Math.abs(i - lane) < Math.abs(best - lane))) best = i;
    }
    return best;
  }

  // First vehicle ahead of position s in a lane list
  function ahead(list, s, v) {
    for (const o of list) if (o.s > s && o.v !== v) return o;
    return null;
  }

  // The front-most vehicle still approaching the end of a lane: not crossing at its end yet, though maybe still coming
  // out of the intersection at its start (at s < 0)
  function leadOf(list) {
    for (let k = list.length - 1; k >= 0; k--) if (!list[k].v.conn || list[k].s < 0) return list[k];
    return null;
  }

  // Intelligent Driver Model: acceleration on a free road, and the braking term for an obstacle `gap` metres
  // (bumper to bumper) ahead moving at `speed`
  const freeAcc = (v) => v.driver.a * (1 - (v.speed / v.v0) ** 4);
  function brake(v, gap, speed, s0 = v.driver.s0, T = v.driver.T) {
    const { a, b } = v.driver;
    const desired = s0 + Math.max(0, v.speed * T + (v.speed * (v.speed - speed)) / (2 * Math.sqrt(a * b)));
    return -a * (desired / Math.max(gap, 0.1)) ** 2;
  }
  // ...and for a line d metres ahead to stop s0 short of: no time gap to keep to a line
  const stopAt = (v, d, s0 = 1) => brake(v, d, 0, s0, 0);

  // Braking for the vehicle ahead of position s in a lane list; remembers the nearest one
  function follow(v, list, s) {
    const o = ahead(list, s, v);
    if (!o) return 0;
    const gap = o.s - o.v.half - s - v.half;
    if (gap > LOOKAHEAD) return 0;
    if (gap < v.gap) {
      v.gap = gap;
      v.leaderSpeed = o.v.speed;
    }
    return brake(v, gap, o.v.speed);
  }

  // Can v, d metres before a line, still stop at it braking no harder than its driver comfortably does?
  const canStopBefore = (v, d) => freeAcc(v) + stopAt(v, d) > -v.driver.b;

  // Braking for a red (or an amber with room to stop) at the end of edge f, `d` metres ahead
  function signalAhead(v, f, d) {
    if (v.blue || !f.to.signal || d > LOOKAHEAD) return 0;
    const phase = phaseOf(f);
    if (phase === 'green' || (phase === 'amber' && !canStopBefore(v, d))) return 0;
    return stopAt(v, d);
  }

  // Mostly straight on, sometimes a turn (buses keep to wide roads). Routes don't follow the camera;
  // distant vehicles are recycled instead. With `fromLane`, only moves the current lane allows.
  const weights = [];
  function chooseMove(v, fromLane) {
    const e = v.edge, led = v.ways?.get(e)?.move; // (on its way to a parking bay: js/parking-traffic.js)
    if (led && (!fromLane || led.out[v.lane] >= 0)) return led;
    let total = 0;
    for (let k = 0; k < e.moves.length; k++) {
      const m = e.moves[k];
      let w = m.turn === 'S' ? (v.bus ? 8 : 3) : 1;
      w *= (v.bike ? BIKE_ROAD_PULL : CAR_ROAD_PULL)[m.to.cls ?? 2];
      if (v.bus && m.turn !== 'S' && m.to.lanes.length < 2) w *= 0.05;
      if (fromLane) {
        if (m.out[v.lane] < 0) w = 0;
      } else if (Math.abs(nearestLane(m, v.lane) - v.lane) * 22 > e.len - v.s) {
        w *= 0.02; // too little road left to change lanes for it
      }
      if (v.bike && m.to.noBikes) w = 0; // (unless it is the only way on: see the retiring in update)
      if (m.to.closed) w = 0; // (closed for an event: setClosures)
      weights[k] = w;
      total += w;
    }
    let r = Math.random() * total;
    let pick = null;
    for (let k = 0; k < e.moves.length; k++) {
      if (weights[k] <= 0) continue;
      pick = e.moves[k];
      r -= weights[k];
      if (r < 0) break;
    }
    // No move from this lane (a lane the road graph couldn't lead anywhere): take any move, changing lanes for it
    if (!pick && fromLane) return chooseMove(v, false);
    return pick || e.moves[0] || null;
  }

  // Could the vehicle of lane entry o, approaching the end of edge a, still stop easily before its line? Vehicles
  // already standing can; drivers who have been waiting a while accept any gap it can still stop for comfortably.
  function canStop(o, a, impatient) {
    const sp = o.v.speed;
    if (sp < 0.5) return true;
    const d = a.len - o.s - o.v.half;
    return impatient ? canStopBefore(o.v, d) : d > (sp * sp) / 5 + sp + 3;
  }

  // A left turn waits for oncoming traffic going straight or right (approach o); vehicles not on o yet haven't picked
  // their way on, and at a red, only police and those already committed to crossing still come. Waiting at the line, v
  // also takes turns with those waiting at theirs: whoever has waited longer goes first, if it has room to go.
  function yieldOncoming(o, impatient, v = null) {
    if (!o) return false;
    if (o.through > 0) return true;
    const red = o.to.signal && phaseOf(o) === 'red';
    for (const list of o.occ) {
      const lead = leadOf(list);
      if (!lead || (lead.v.edge === o && lead.v.move.turn === 'L')) continue;
      if (red && !lead.v.blue) continue;
      if (!canStop(lead, o, impatient)) return true;
      const u = lead.v;
      const j = u.edge === o ? u.move.out[u.lane] : -1;
      if (v && v.wait > 0 && u.wait > v.wait && j >= 0 && o.len - lead.s - u.half < 2 && room(u.move.to, j, u)) return true;
    }
    return false;
  }

  // How far along curve c, out of two-way edge e, v can pull forward before its front corner reaches the
  // oncoming lanes (left of the centre line): where it waits for a gap to turn left
  const corner = { x: 0, z: 0, dx: 0, dz: 1 };
  function yieldPoint(v, c, e) {
    let cs = 0;
    for (; cs < c.len; cs += 0.5) {
      curvePoint(c, cs + v.half, corner);
      const x = corner.x + corner.dz * v.halfWidth;
      const z = corner.z - corner.dx * v.halfWidth;
      if ((x - e.x0) * e.rx + (z - e.z0) * e.rz < 0.3) break;
    }
    return cs - 0.5;
  }

  // At unsignalized corners, give way to the main road. Police passing a non-green signal yield to approaching
  // cross traffic as well as vehicles already in the intersection, instead of treating the light as a clear road.
  function yieldToCrossTraffic(v, n, group = v.edge.axisIndex) {
    for (const a of n.in) {
      if (n.signal ? a.axisIndex === group : a.axisIndex !== 0) continue;
      for (const list of a.occ) {
        const lead = leadOf(list);
        if (lead && !canStop(lead, a, !n.signal && v.wait > 8)) return true;
      }
    }
    return false;
  }

  // Seconds v takes to cover dist metres from now, speeding up from rest if it has to
  const timeTo = (v, dist) => dist / Math.max(v.speed, Math.sqrt((v.driver.a * dist) / 2), 0.1);

  // Do people on crosswalk `side` have the WALK? Across the avenue with the cross street's traffic, across the street
  // with the avenue's.
  function walkOn(side) {
    return side >= 2 ? stWalk : aveWalk;
  }

  // May p step off the curb onto its crosswalk? On the WALK (early in the parallel traffic's green, so red for the
  // traffic arriving over it), once no vehicle is crossing it or committed to, and none is too close to stop
  function mayCross(p) {
    const n = p.node;
    if (!walkOn(p.side) || n.crossing[p.side] > 0) return false;
    const e = n.approach[p.side];
    if (!e) return true;
    for (const list of e.occ) {
      const lead = leadOf(list);
      if (lead && !canStop(lead, e, true)) return false;
    }
    return true;
  }

  // Will anyone on crosswalk `side` of n be within reach of the lane meeting it at `coord` between t0 and t1
  // seconds from now? Unless `onIt`, so is anyone waiting at the curb to step off, however far away: on the WALK, they
  // only wait for the vehicles already holding the crosswalk.
  function pedestrianOn(n, side, coord, t0, t1, onIt = false) {
    for (const p of n.walkers) {
      if (p.side !== side || (onIt && p.waiting)) continue;
      const toGo = (coord - p.coord) * p.dir; // metres p still has to walk to get there
      const avoiding = clock < p.avoidUntil;
      // Runners may enter a lane sooner, then slow or stop before clearing it.
      const fast = Math.max(p.speed, p.v, avoiding ? p.avoidSpeed : 0);
      const slow = Math.max(0.1, avoiding ? Math.min(p.speed, p.v, p.avoidSpeed) : p.speed);
      if (p.waiting || ((toGo + 2.6) / slow > t0 && (toGo - 2.6) / fast < t1)) return true;
    }
    return false;
  }

  // ...on the crosswalk v leaves the intersection over, while v, its front bumper d metres before it, passes? Once v
  // holds that crosswalk (it isn't waiting inside to turn), people at the curb wait for it.
  const pedsOut = (v, d) => d > 0 && pedestrianOn(v.edge.to, v.move.to.outSide, laneCoord(v.move.to, v.out), timeTo(v, d), timeTo(v, d + 3 + 2 * v.half), !v.yielding);

  // Must v, pulled into the intersection to turn, wait there: for people crossing its way out (`peds`) or, turning
  // left, for oncoming traffic?
  const holdsOn = (v, peds) => peds || (v.move.turn === 'L' && yieldOncoming(v.edge.opposite, false));

  // Of two vehicles on the same road headed for the same lane, the one whose front is nearer the line goes first (by
  // the front: a bus waiting at the line goes before the cars that pull up beside it)
  const precedence = (u, s) => s + u.half;

  // Would there be room for v in lane j of edge f if everyone headed there queued bumper to bumper behind its far
  // stop line? (An empty lane always has room, however short.) Vehicles take turns for it: whoever has waited longer
  // to go there from another side, or goes first from v's own road, counts as already in.
  function room(f, j, v) {
    let free = f.len - 1;
    for (const o of f.occ[j]) if (o.v !== v && o.s - o.v.half < f.len) free -= 2 * o.v.half + o.v.driver.s0;
    for (const a of f.from.in) {
      for (const list of a.occ) {
        const o = leadOf(list);
        if (!o || o.v.claimed || !o.v.move || o.v.move.to !== f || o.v.move.out[o.v.lane] !== j) continue;
        if (a === v.edge ? precedence(o.v, o.s) > precedence(v, v.s) : o.v.wait > v.wait) free -= 2 * o.v.half + o.v.driver.s0;
      }
    }
    return free >= Math.min(2 * v.half + 0.5, f.len - 1);
  }

  // Would v, crossing into lane j of f to arrive at position vs, come alongside another vehicle headed there, cut in
  // ahead of one closing in on it, or close in on one ahead in a lane beside (which it doesn't follow)? Turning buses
  // swing wide, so where a bus turns, the lanes either side count too, and for one turning beside v from v's road, so
  // does how far apart they start turning (the outer one has further to go: side by side on f may be one behind the
  // other at the line, and the other way round).
  function alongside(f, j, v, vs, turn) {
    for (let k = Math.max(0, j - 1); k <= Math.min(f.lanes.length - 1, j + 1); k++) {
      for (const o of f.occ[k]) {
        const swing = turn && (v.bus || o.v.bus);
        if (o.v === v || (k !== j && !swing)) continue;
        let lo = o.s - vs; // how far ahead of v o is
        let hi = lo;
        if (swing && o.v.edge === v.edge) {
          const atLine = (o.v.conn ? v.edge.len + o.v.cs : o.v.s) - v.s;
          lo = Math.min(lo, atLine);
          hi = Math.max(hi, atLine);
        }
        const closing = hi < 0 ? o.v.speed - v.speed : lo > 0 && k !== j ? v.speed - o.v.speed : 0;
        const w = o.v.half + v.half + 1 + 2 * Math.max(0, closing);
        if (lo < w && hi > -w) return true;
      }
    }
    return false;
  }

  // Is a bus at the line in the lane on the outside of v's turn? A bus starting to turn swings its tail out over it.
  function besideTail(v) {
    const e = v.edge;
    const k = v.lane + (v.move.turn === 'R' ? -1 : 1);
    const o = v.move.turn !== 'S' && k >= 0 && k < e.lanes.length ? leadOf(e.occ[k]) : null;
    return !!o && o.v.bus && o.v !== v && e.len - o.s - o.v.half < 2;
  }

  // The lead of another of v's lanes that goes first into lane j of f or, turning where a bus is involved, into a lane
  // beside it (turning buses swing wide): v falls in behind it. As an entry { v, s } of f's lane: where it would be on
  // f now.
  const merger = { v: null, s: 0 };
  function mergingAhead(v, f, j) {
    const e = v.edge;
    merger.v = null;
    for (let i = 0; i < e.lanes.length; i++) {
      const o = i === v.lane ? null : leadOf(e.occ[i]);
      if (!o || o.v === v || o.v.claimed || o.v.move.to !== f || precedence(o.v, o.s) <= precedence(v, v.s)) continue;
      if (o.v.bus && besideTail(o.v)) continue; // it waits for the bus beside its tail
      const oj = o.v.move.out[o.v.lane];
      if (oj < 0 || (oj !== j && !(Math.abs(oj - j) === 1 && v.move.turn !== 'S' && (v.bus || o.v.bus)))) continue;
      const s = o.s - e.len - connector(e, o.v.lane, f, oj).len;
      if (!merger.v || s < merger.s) {
        merger.v = o.v;
        merger.s = s;
      }
    }
    return merger.v ? merger : null;
  }

  // A tram or bus (tramBodies: trams.js, vbd.js, off the lane graph) bearing down on node n along a road crossing v's,
  // or oncoming while v turns: v waits at its line for it to pass (within ~4 s of the node). The traffic cannot see
  // them in its lane lists, so without this a car would turn into the bus's path and both would stand on each other.
  // Those going v's way (ahead: tramGap brakes behind them; behind: queued behind v) and oncoming while v goes straight
  // on pass by in their own lane.
  function tramApproaching(v, n, turn) {
    for (const b of tramBodies) {
      const dx = n.x - b.x, dz = n.z - b.z;
      if (Math.abs(dx) > 70 || Math.abs(dz) > 70) continue;
      const dot = b.sin * v.tx + b.cos * v.tz;
      if (dot > 0.7 || (dot < -0.7 && turn === 'S')) continue;
      if (b.y !== undefined && v.y !== undefined && Math.abs(b.y - v.y) > 4) continue;
      const dist = Math.hypot(dx, dz);
      const closing = (b.vx * dx + b.vz * dz) / Math.max(dist, 1e-6); // its speed towards the node
      if (closing < 0.5 || dist - b.halfL > closing * 4 + 6) continue; // standing, past it, or more than ~4 s away
      return true;
    }
    return false;
  }

  // A link too short to wait on clear of the junction at its end (road-network.js: passThrough, e.g. the Tanzbühlstrasse's
  // last 9 m into the Obere Strasse): v, about to enter lane j of it, d metres before the line, goes only when nobody is
  // on it and it can cross that junction too, straight on from lane j (or along the link's straightest move): the
  // light, the box, cross traffic, people on the crosswalks and room beyond. The way on is kept (v.through) for leave().
  function throughClear(v, f, j, d) {
    if (f.occ.some((list) => list.length)) return false;
    const n = f.to;
    let m2 = null;
    for (const m of f.moves) if (m.out[j] >= 0 && (!m2 || (m.turn === 'S' && m2.turn !== 'S'))) m2 = m;
    if (!m2) return false;
    const j2 = m2.out[j];
    if (n.signal && !v.blue && phaseOf(f) !== 'green') return false;
    if (boxBusy(n, f.axisIndex)) return false;
    if (!n.signal && f.axisIndex !== 0 && yieldToCrossTraffic(v, n, f.axisIndex)) return false;
    if (tramBodies.length && tramApproaching(v, n, m2.turn)) return false;
    const reach = d + f.len + 6; // (about: the link's connectors are short)
    if (pedestrianOn(n, f.inSide, laneCoord(f, j), 0, timeTo(v, reach + 2.5 + 2 * v.half))) return false;
    if (pedestrianOn(n, m2.to.outSide, laneCoord(m2.to, j2), timeTo(v, reach), timeTo(v, reach + 6 + 2 * v.half))) return false;
    if (!room(m2.to, j2, v)) return false;
    v.through = m2;
    return true;
  }

  // May v, its front bumper d metres before the stop line, enter the intersection now? Sets the exit lane.
  // Once too close to stop, v is committed: it goes, and holds the intersection from then on (as it is all along a link
  // it drives through without stopping).
  function mayEnter(v, d) {
    const e = v.edge;
    const n = e.to;
    const phase = n.signal ? phaseOf(e) : 'green';
    // Could it still stop? For a light that isn't green, also by crawling up to it, closer than it stops for lines
    const stoppable = canStopBefore(v, d) || (phase !== 'green' && v.speed * v.speed < 2 * v.driver.b * d);
    if (stoppable && !e.passThrough) v.commit = null; // could stop after all: decide afresh
    if (v.commit === n) return true;
    if (v.move.out[v.lane] < 0) {
      // missed the lane for the planned move: go wherever this lane goes instead
      if (d > 12) return false;
      v.move = chooseMove(v, true);
    }
    const m = v.move;
    const f = m.to;
    const j = m.out[v.lane];
    if (!(j >= 0 && j < f.lanes.length)) {
      if (!mayEnter.warned) {
        mayEnter.warned = true;
        console.warn('[traffic] lane leads nowhere', { lane: v.lane, lanes: e.lanes.length, out: m.out.slice(), moves: e.moves.length, x: Math.round(v.x), z: Math.round(v.z) });
      }
      return false;
    }
    if (!v.blue && (phase === 'red' || (phase === 'amber' && stoppable))) return false;
    if (boxBusy(n, e.axisIndex)) return false; // crossing traffic inside
    if (tramBodies.length && tramApproaching(v, n, v.move.turn)) return false; // a bus or tram about to cross
    const lead = ahead(e.occ[v.lane], v.s, v);
    if (lead && lead.v.yielding) return false; // the vehicle ahead waits inside to turn: wait behind the line
    if (v.bus && besideTail(v)) return false; // its tail would swing out over that bus as it starts to turn
    // At a signal, the first in line to turn pulls into the intersection to wait there for the people crossing the
    // road it turns into (they walk on the same green): short of their crosswalk or, turning left across oncoming
    // traffic, short of the oncoming lanes until there is a gap. The light changing stops both for it at the latest.
    const c = connector(e, v.lane, f, j);
    const first = n.signal && (!v.blue || phase === 'green') && m.turn !== 'S' && !lead;
    const across = m.turn === 'L' && !!e.opposite;
    const wait = first ? (across ? yieldPoint(v, c, e) : c.len - 3 - v.half) : -1; // < 0: no room inside to wait
    if (m.turn === 'L' ? across && wait < 0 && yieldOncoming(e.opposite, v.wait > 8, v) : e.opposite && e.opposite.lefts > 0) return false;
    if ((n.signal ? v.blue && phase !== 'green' : e.axisIndex !== 0) && yieldToCrossTraffic(v, n)) return false;
    // nobody on the crosswalks while it passes over them, on the way in and on the way out, and a free place to
    // clear the intersection to, taking turns with lanes merging into it
    if (pedestrianOn(n, e.inSide, laneCoord(e, v.lane), 0, timeTo(v, d + 2.5 + 2 * v.half))) return false;
    if (wait < 0 && pedestrianOn(n, f.outSide, laneCoord(f, j), timeTo(v, d + c.len - 3), timeTo(v, d + c.len + 2 * v.half))) return false;
    const vs = v.s - e.len - c.len; // where on f it would be now
    // (not at a bend of the road itself, a shape node: there is no junction to keep clear, and the mapped line's
    // chords are 5-15 m long on the Promenade — waiting at each for the one ahead to empty stopped the whole queue at
    // every corner of the line. The car follows the one ahead round the bend, as along a straight.)
    if (!n.shape && !room(f, j, v)) return false;
    if (alongside(f, j, v, vs, m.turn !== 'S')) return false;
    if (mergingAhead(v, f, j)) return false;
    if (f.passThrough && !throughClear(v, f, j, d)) return false;
    v.out = j;
    v.yielding = wait >= 0;
    v.yieldAt = wait;
    if (!stoppable) {
      v.commit = n;
      claim(v); // at once, so vehicles and pedestrians deciding later this frame know
    }
    return true;
  }

  // Overtake into an adjacent lane when it is clearly quicker (MOBIL), or work towards a lane the planned turn
  // can be made from; either only if neither v nor its new follower has to brake hard for it. Not while still
  // pulling out of an intersection, nor in the last 12 m before the next.
  function changeLanes(v) {
    const e = v.edge;
    if (v.conn || v.commit || Math.abs(v.dl) > 0.5 || v.s < v.half || e.len - v.s - v.half < 12) return;
    let target = -1;
    if (v.move.out[v.lane] < 0) {
      const t = v.lane + Math.sign(nearestLane(v.move, v.lane) - v.lane);
      if (laneSafe(v, t, -4)) target = t;
    } else if (v.speed > 2) {
      let best = laneAcc(v, v.lane) + 0.6;
      for (let t = v.lane - 1; t <= v.lane + 1; t += 2) {
        if (t < 0 || t >= e.lanes.length || v.move.out[t] < 0 || !laneSafe(v, t, -3)) continue;
        const acc = laneAcc(v, t);
        if (acc > best) {
          best = acc;
          target = t;
        }
      }
    }
    if (target < 0) return;
    v.dl += e.lanes[v.lane] - e.lanes[target]; // same spot, now measured from the new lane's centre
    v.lane = target;
    v.trail = null;
  }

  // Can v move into lane t leaving itself and its new follower at least bSafe (negative) acceleration?
  function laneSafe(v, t, bSafe) {
    let lead = null;
    let back = null;
    for (const o of v.edge.occ[t]) {
      if (o.v === v) continue;
      if (o.s > v.s) {
        lead = o;
        break;
      }
      back = o;
    }
    if (lead) {
      const gap = lead.s - lead.v.half - v.s - v.half;
      if (gap < 1.5 || freeAcc(v) + brake(v, gap, lead.v.speed) < bSafe) return false;
    }
    if (back) {
      const f = back.v;
      const gap = v.s - v.half - back.s - f.half;
      if (gap < 1.5 || freeAcc(f) + brake(f, gap, v.speed) < bSafe) return false;
    }
    const off = v.edge.lanes[t] - v.edge.lanes[v.lane] - v.dl;
    const reach = v.half + player.halfL + 6;
    return !(Math.abs(v.pRight - off) < v.halfWidth + player.halfW + 0.4 && v.pAhead > -reach && v.pAhead < reach);
  }

  // Acceleration v would have in lane t behind the vehicle (or player) ahead there
  function laneAcc(v, t) {
    const o = ahead(v.edge.occ[t], v.s, v);
    let worst = o ? brake(v, o.s - o.v.half - v.s - v.half, o.v.speed) : 0;
    const pg = playerGap(v, v.edge.lanes[t] - v.edge.lanes[v.lane] - v.dl);
    if (pg < LOOKAHEAD) worst = Math.min(worst, brake(v, pg, v.pSpeed));
    return freeAcc(v) + worst;
  }

  // Fastest v can take curve c at without exceeding the sideways acceleration its driver accepts
  const bendSpeed = (v, c) => Math.sqrt(v.driver.aLat / Math.max(c.curv, 1e-3));

  // IDM acceleration for vehicles ahead in the lane (and, through the intersection, in the lane it leads to),
  // the stop line while v may not go, a red beyond, the player, and slowing down for turns and give-way lines
  function accelerate(v) {
    const e = v.edge;
    let worst = 0;
    let cap = Infinity;
    v.gap = Infinity;
    if (!v.conn) {
      worst = follow(v, e.occ[v.lane], v.s);
      const side = straddle(v);
      if (side) worst = Math.min(worst, follow(v, e.occ[v.lane + side], v.s));
      const d = e.len - v.s - v.half;
      if (d < LOOKAHEAD) {
        const go = mayEnter(v, d);
        const f = v.move.to;
        const j = v.move.out[v.lane];
        const c = j < 0 ? null : connector(e, v.lane, f, j);
        const vs = c ? v.s - e.len - c.len : 0; // position on f, measured from its start
        if (!go) {
          worst = Math.min(worst, stopAt(v, d));
        } else {
          worst = Math.min(worst, follow(v, f.occ[j], vs), signalAhead(v, f, f.len - vs - v.half));
          // pulling in to wait inside: slow down for that spot already if it will have to wait there
          if (v.yielding && holdsOn(v, pedsOut(v, d + c.len - 3))) worst = Math.min(worst, stopAt(v, d + v.half + v.yieldAt, 0.5));
        }
        // easing off to fall in behind a vehicle from another lane merging ahead into the same lane (unless committed:
        // then the others wait for v)
        const o = c && !v.claimed && mergingAhead(v, f, j);
        if (o) worst = Math.min(worst, Math.max(-v.driver.b, brake(v, o.s - o.v.half - vs - v.half, o.v.speed)));
        let vt = c ? bendSpeed(v, c) : Infinity;
        // (not at a bend of the road itself, a shape node: nothing crosses there)
        const cautious = e.to.signal ? v.blue && phaseOf(e) !== 'green' : e.axisIndex !== 0 && !e.to.shape;
        if (cautious) vt = Math.min(vt, 5);
        cap = Math.sqrt(vt * vt + 5 * Math.max(0, d));
      }
    } else {
      const f = v.move.to;
      const vs = v.cs - v.conn.len;
      worst = Math.min(follow(v, f.occ[v.out], vs), follow(v, e.occ[v.lane], e.len + v.cs), signalAhead(v, f, f.len - vs - v.half));
      // someone crossing the way out: wait for them inside the intersection, short of the 2.5 m crosswalk
      const d = v.conn.len - 3 - v.cs - v.half;
      const peds = pedsOut(v, d);
      if (v.yielding && v.cs < v.yieldAt && holdsOn(v, peds)) {
        worst = Math.min(worst, stopAt(v, v.yieldAt - v.cs, 0.5)); // waiting inside to turn
      } else {
        if (v.yielding) cross(v);
        if (peds) worst = Math.min(worst, stopAt(v, d, 0.5));
      }
      cap = bendSpeed(v, v.conn);
    }
    const pg = playerGap(v, 0);
    if (pg < LOOKAHEAD) {
      worst = Math.min(worst, brake(v, pg, v.pSpeed));
      if (pg < v.gap) {
        v.gap = pg;
        v.leaderSpeed = v.pSpeed;
      }
    }
    const tg = tramBodies.length ? tramGap(v) : Infinity;
    if (tg < LOOKAHEAD) {
      worst = Math.min(worst, brake(v, Math.max(0.1, tg), v._tramSpeed));
      if (tg < v.gap) {
        v.gap = tg;
        v.leaderSpeed = v._tramSpeed;
      }
    }
    let acc = Math.min(freeAcc(v) + worst, (cap - v.speed) * 2);
    // (asked to go slowly: off the gas and a steady foot on the brake, not an emergency stop)
    if (v.slow < Infinity) acc = Math.min(acc, Math.max(-3.2, (v.slow - v.speed) * 1.5));
    v.acc = clamp(acc, -9, v.driver.a);
  }

  // Front bumper at the stop line: cross if allowed, or if going too fast to stop; otherwise wait there
  function enter(v) {
    const e = v.edge;
    if (!mayEnter(v, 0)) {
      const j = v.move.out[v.lane];
      if (v.speed < 4 || j < 0) {
        v.s = e.len - v.half;
        v.speed = 0;
        return;
      }
      v.out = j;
      v.yielding = false;
    }
    v.cs = v.s - e.len;
    v.conn = connector(e, v.lane, v.move.to, v.out);
    claim(v); // at once, so vehicles deciding later this frame know
  }

  function leave(v) {
    v.s = v.cs - v.conn.len;
    v.edge = v.move.to;
    v.lane = v.out;
    v.trail = v.conn; // the rear axle is still on it
    v.conn = null;
    v.commit = null;
    v.move = chooseMove(v, false);
    if (v.edge.passThrough) {
      // through the junction at its end without stopping, the way checked on entering it (throughClear)
      if (v.through && v.through.out[v.lane] >= 0) v.move = v.through;
      v.out = v.move.out[v.lane];
      v.commit = v.out >= 0 ? v.edge.to : null;
      v.yielding = false;
    }
    v.through = null;
  }

  function drive(v, dt) {
    v.laneTimer -= dt;
    if (v.laneTimer <= 0) {
      v.laneTimer = 0.4 + Math.random() * 0.3;
      changeLanes(v);
    }
    accelerate(v);
    // Give the driver a moment to recover after an impact before accelerating again.
    v.impactTime = Math.max(0, v.impactTime - dt);
    if (v.impactTime > 0) v.acc = Math.min(0, v.acc);
    const speed = v.speed;
    v.speed = Math.max(0, v.speed + v.acc * dt);
    let ds = v.speed * dt;
    if (v.impactTime === 0 && ds > v.gap - 0.3) {
      // never into the vehicle ahead
      ds = Math.max(0, v.gap - 0.3);
      v.speed = Math.min(v.speed, v.leaderSpeed);
    }
    v.acc = Math.max(-9, (v.speed - speed) / dt); // as driven, for the body to pitch with: none standing still
    v.wait = v.speed < 0.5 ? v.wait + dt : 0;
    if (!v.conn) {
      v.s += ds;
      if (v.s + v.half >= v.edge.len) enter(v);
    } else {
      v.cs += ds;
      if (v.cs >= v.conn.len) leave(v);
    }
    // ease sideways onto the lane centre (after lane changes and knocks), steering the front bumper towards it so the
    // nose doesn't swing on into the next lane, and no faster than the wheels can steer it, though even stopped half
    // way into a lane change a driver edges over
    const maxLat = Math.min(1.7, 0.3 + (v.bus ? 0.1 : 0.22) * v.speed);
    const rate = Math.min(1.8, Math.max(v.speed, 1.5) / (v.axle + v.half));
    const target = clamp(-rate * (v.dl - v.aside), -maxLat, maxLat); // (v.aside: pulled over, see createVehicle)
    v.dlv += clamp(target - v.dlv, -2.5 * dt, 2.5 * dt);
    v.dl += v.dlv * dt;
  }

  // Point and direction at distance c along v's path: its lane, the curve through the intersection, and the
  // lane after it (or, just out of an intersection, the curve it came along)
  function lanePoint(e, i, s, out) {
    out.x = e.sx + e.dx * s + e.rx * e.lanes[i];
    out.z = e.sz + e.dz * s + e.rz * e.lanes[i];
    out.dx = e.dx;
    out.dz = e.dz;
    return out;
  }
  function pathPoint(v, c, out) {
    const e = v.edge;
    if (v.conn) {
      if (c < 0) return lanePoint(e, v.lane, e.len + c, out);
      if (c > v.conn.len) return lanePoint(v.move.to, v.out, c - v.conn.len, out);
      return curvePoint(v.conn, c, out);
    }
    if (c < 0 && v.trail) return curvePoint(v.trail, v.trail.len + c, out);
    return lanePoint(e, v.lane, c, out);
  }

  // World position and heading from where v's axles are along its path: the rear axle dl to the right of it, and the
  // body turned `nose` to the right about the rear axle, into a lane change (so the rear axle never slides sideways)
  const front = { x: 0, z: 0, dx: 0, dz: 0 };
  const rear = { x: 0, z: 0, dx: 0, dz: 0 };
  function locate(v) {
    const c = v.conn ? v.cs : v.s;
    pathPoint(v, c + v.axle, front);
    pathPoint(v, c - v.axle, rear);
    const l = Math.hypot(front.x - rear.x, front.z - rear.z) || 1;
    v.tx = (front.x - rear.x) / l;
    v.tz = (front.z - rear.z) / l;
    v.nose = Math.atan2(v.dlv, Math.max(v.speed, 1.5));
    const off = v.dl + v.axle * Math.sin(v.nose);
    v.x = (front.x + rear.x) / 2 - v.tz * off;
    v.z = (front.z + rear.z) / 2 + v.tx * off;
  }

  // Move v along and across its path by (dx, dz), as far as the road allows
  function shove(v, dx, dz) {
    const along = dx * v.tx + dz * v.tz;
    if (v.conn) v.cs = clamp(v.cs + along, -v.half, v.conn.len - 0.01);
    else v.s = clamp(v.s + along, 0, v.edge.len - v.half);
    v.dl = clamp(v.dl + dz * v.tx - dx * v.tz, -2.5, 2.5);
    locate(v);
  }

  // Heading, steering, turn signals, and body pitch & roll from acceleration & turning
  function pose(v, dt) {
    const yaw = Math.atan2(v.tx, v.tz) - v.nose;
    let dYaw = yaw - v.yaw;
    dYaw -= Math.round(dYaw / (Math.PI * 2)) * Math.PI * 2;
    v.yaw = yaw;
    v.yawRate += (dYaw / dt - v.yawRate) * Math.min(1, dt * 8);
    const wheelbase = 2 * v.axle;
    const steer = clamp(Math.atan((wheelbase * v.yawRate) / Math.max(v.speed, 0.5)), -0.6, 0.6);
    v.steer += (steer - v.steer) * Math.min(1, dt * 10);

    const turn = v.move.turn;
    // (the side the car is moving to: back to its lane's centre after a lane change, or over to the kerb, v.aside)
    if (Math.abs(v.dl - v.aside) > 0.3 && Math.abs(v.dlv) > 0.05) v.blink = v.dlv > 0 ? 1 : -1;
    else if (turn !== 'S' && (v.conn || v.edge.len - v.s < 35)) v.blink = turn === 'R' ? 1 : -1;
    else v.blink = 0;

    v.pitchVel += ((-0.008 * v.acc - v.pitch) * 68.0 - v.pitchVel * 10.8) * dt;
    v.pitch = clamp(v.pitch + v.pitchVel * dt, -0.22, 0.22);
    v.rollVel += ((0.01 * v.speed * v.yawRate - v.roll) * 68.0 - v.rollVel * 10.8) * dt;
    v.roll = clamp(v.roll + v.rollVel * dt, -0.26, 0.26);
    v.yawOffset = clamp(v.yawOffset + v.yawVel * dt, -1.35, 1.35);
    v.yawVel += (-v.yawOffset * 3.0 - v.yawVel * 2.5) * dt;
  }

  // Knock velocity from collisions carries v along and across its path, and dies down
  function knock(v, dt) {
    if (v.vx === 0 && v.vz === 0) return;
    shove(v, v.vx * dt, v.vz * dt);
    const damp = Math.exp(-3.5 * dt);
    v.vx *= damp;
    v.vz *= damp;
    if (v.vx * v.vx + v.vz * v.vz < 1e-4) v.vx = v.vz = 0;
  }

  const contactA = {}, contactB = {}, vehicleHit = {};
  const impacted = [];
  let collisionStep = 0;

  function readTrafficBody(v, body) {
    const heading = v.yaw + v.yawOffset;
    body.x = v.x; body.z = v.z;
    body.prevX = v.prevX; body.prevZ = v.prevZ;
    body.sin = Math.sin(heading); body.cos = Math.cos(heading);
    body.halfW = v.halfWidth;
    // (cars: their own body length — hatchbacks to vans)
    body.halfL = v.bus ? 5.72 : v.bike ? 0.95 : v.half - 0.07;
    // (a bike and its rider as the player's, the quad as js/quad.js has it, the cars by their body: js/vehicle-specs.js)
    body.mass = v.bus ? 12000 : v.bike ? VEHICLE_SPECS.cyclist.contact.mass : v.quad ? QUAD_MODEL.dims.mass : TRAFFIC_MASS[v.bodyType] || TRAFFIC_MASS_DEFAULT;
    body.vx = v.tx * v.speed + v.vx;
    body.vz = v.tz * v.speed + v.vz;
    body.angularVel = v.yawRate + v.yawVel;
  }

  function writeTrafficVelocity(v, body) {
    // Keep longitudinal momentum in the driving speed, so it does not disappear
    // with the short-lived tire slip. Traffic can be knocked backwards too.
    v.speed = Math.max(0, body.vx * v.tx + body.vz * v.tz);
    v.vx = body.vx - v.tx * v.speed;
    v.vz = body.vz - v.tz * v.speed;
    v.yawVel = body.angularVel - v.yawRate;
  }

  function impactSuspension(v, nx, nz, speed) {
    const along = nx * v.tx + nz * v.tz;
    const across = nx * v.tz - nz * v.tx;
    const kick = Math.min(10, speed);
    v.pitchVel += along * kick * 0.12;
    v.rollVel -= across * kick * 0.16;
    v.impactTime = Math.max(v.impactTime, 0.8);
  }

  function collideWithPlayer(v) {
    const pe = player.entity;
    const reach = v.half + player.halfL + player.halfW;
    const prevX = pe.prevX ?? pe.position.x, prevZ = pe.prevZ ?? pe.position.z;
    const dx = pe.position.x - prevX - v.x + v.prevX;
    const dz = pe.position.z - prevZ - v.z + v.prevZ;
    if (Math.abs(pe.position.x - v.x) > reach + Math.abs(dx)
      || Math.abs(pe.position.z - v.z) > reach + Math.abs(dz)) return;
    const a = contactA, b = contactB, hit = vehicleHit;
    const heading = pe.heading || 0;
    a.x = pe.position.x; a.z = pe.position.z;
    a.prevX = prevX; a.prevZ = prevZ;
    a.sin = Math.sin(heading); a.cos = Math.cos(heading);
    a.halfW = player.halfW; a.halfL = player.halfL;
    a.mass = playerMass(pe.type, pe.dims);
    a.vx = a.sin * (pe.speed || 0) + (pe.vx || 0);
    a.vz = a.cos * (pe.speed || 0) + (pe.vz || 0);
    a.angularVel = pe.type === 'car' ? pe.angularVel || 0 : 0;
    readTrafficBody(v, b);
    if (!sweptVehicleContact(a, b, hit) && !vehicleContact(a, b, hit)) return;
    const speed = resolveVehicleContact(a, b, hit);
    const pShare = b.mass / (a.mass + b.mass);
    pe.position.x = hit.ax + hit.nx * hit.depth * pShare;
    pe.position.z = hit.az + hit.nz * hit.depth * pShare;
    shove(v, hit.bx - v.x - hit.nx * hit.depth * (1 - pShare), hit.bz - v.z - hit.nz * hit.depth * (1 - pShare));
    // A route boundary can prevent traffic taking its full share of the correction.
    const remainder = Math.max(0, hit.depth * (1 - pShare) + (v.x - hit.bx) * hit.nx + (v.z - hit.bz) * hit.nz);
    pe.position.x += hit.nx * remainder;
    pe.position.z += hit.nz * remainder;
    if (pe.mesh) pe.mesh.position.copy(pe.position);
    if (speed <= 0) return;

    writeTrafficVelocity(v, b);
    pe.speed = a.vx * a.sin + a.vz * a.cos;
    if (pe.type === 'car') {
      pe.vx = a.vx - a.sin * pe.speed;
      pe.vz = a.vz - a.cos * pe.speed;
      pe.angularVel = a.angularVel;
      const kick = Math.min(12, hit.impulse / a.mass);
      pe.pitchVel += (hit.nx * a.sin + hit.nz * a.cos) * kick * 0.16;
      pe.rollVel -= (hit.nx * a.cos - hit.nz * a.sin) * kick * 0.2;
      pe.heaveVel += Math.min(0.7, kick * 0.06);
      blowListener?.(pe, blowOver(a, hit, kick)); // (js/controllers.js tipKick)
    }
    impactSuspension(v, -hit.nx, -hit.nz, hit.impulse / b.mass);
    if (pe.type !== 'person') reportCollision(pe, v, hit.x, pe.position.y + 0.58, hit.z, hit.nx, hit.nz, speed, b.mass);
    if (speed > 2.2) spawnCollisionSparks(hit.x, pe.position.y + 0.58, hit.z, hit.nx, hit.nz, speed);
  }

  // Vehicles touching a tram section are pushed clear of it (a tram does not give way)
  function collideWithTrams() {
    for (const v of vehicles) {
      if (!v.edge) continue;
      for (const b of tramBodies) {
        const reach = v.half + b.halfL + b.halfW;
        if (Math.abs(v.x - b.x) > reach || Math.abs(v.z - b.z) > reach) continue;
        readTrafficBody(v, contactA);
        const hit = vehicleHit;
        if (!vehicleContact(contactA, b, hit)) continue;
        const speed = resolveVehicleContact(contactA, b, hit);
        shove(v, hit.nx * hit.depth, hit.nz * hit.depth);
        if (speed <= 0) continue;
        writeTrafficVelocity(v, contactA);
        impactSuspension(v, hit.nx, hit.nz, hit.impulse / contactA.mass);
        reportCollision(v, b, hit.x, v.y + 0.56, hit.z, hit.nx, hit.nz, speed);
      }
    }
  }

  // Only disturbed traffic needs pair contacts. Newly struck cars join the same
  // queue, and each pair is visited once before any instance matrices are written.
  function collideTraffic() {
    collisionStep++;
    impacted.length = 0;
    for (const v of vehicles) {
      if (v.edge && (v.impactTime > 0 || Math.abs(v.yawOffset) > 0.05 || v.vx * v.vx + v.vz * v.vz > 0.04)) {
        v.contactStep = collisionStep;
        impacted.push(v);
      }
    }
    for (let i = 0; i < impacted.length; i++) {
      const v = impacted[i];
      for (const o of vehicles) {
        if (o === v || !o.edge || o.contactDone === collisionStep) continue;
        const reach = v.half + o.half + 0.5;
        const dx = v.x - o.x, dz = v.z - o.z;
        if (Math.abs(dx) > reach + Math.abs(dx - v.prevX + o.prevX)
          || Math.abs(dz) > reach + Math.abs(dz - v.prevZ + o.prevZ)) continue;
        readTrafficBody(v, contactA);
        readTrafficBody(o, contactB);
        const hit = vehicleHit;
        if (!sweptVehicleContact(contactA, contactB, hit) && !vehicleContact(contactA, contactB, hit)) continue;
        const speed = resolveVehicleContact(contactA, contactB, hit);
        const share = contactB.mass / (contactA.mass + contactB.mass);
        shove(v, hit.ax - v.x + hit.nx * hit.depth * share, hit.az - v.z + hit.nz * hit.depth * share);
        shove(o, hit.bx - o.x - hit.nx * hit.depth * (1 - share), hit.bz - o.z - hit.nz * hit.depth * (1 - share));
        if (speed <= 0) continue;
        writeTrafficVelocity(v, contactA);
        writeTrafficVelocity(o, contactB);
        impactSuspension(v, hit.nx, hit.nz, hit.impulse / contactA.mass);
        impactSuspension(o, -hit.nx, -hit.nz, hit.impulse / contactB.mass);
        reportCollision(v, o, hit.x, 0.56, hit.z, hit.nx, hit.nz, speed);
        if (speed > 2.2) spawnCollisionSparks(hit.x, v.y + 0.56, hit.z, hit.nx, hit.nz, speed);
        if (o.contactStep !== collisionStep) {
          o.contactStep = collisionStep;
          impacted.push(o);
        }
      }
      v.contactDone = collisionStep;
    }
  }

  // =========================================================================
  // 6. PLACING VEHICLES
  // =========================================================================
  // Room at s in a lane list: margin metres to the vehicles either side, and two seconds more for the one behind
  function laneClear(list, s, margin) {
    for (const o of list) if (Math.abs(o.s - s) < o.v.half + margin + (o.s < s ? 2 * o.v.speed : 0)) return false;
    return true;
  }

  function place(v, e, lane, s) {
    v.edge = e;
    v.lane = lane;
    v.s = s;
    v.ways = null;
    v.conn = null;
    v.trail = null;
    v.commit = null;
    v.yielding = false;
    v.wait = 0;
    v.speed = v.v0 * 0.5;
    v.acc = 0;
    v.impactTime = 0;
    v.fall = null;
    v.dl = v.dlv = v.aside = 0;
    v.slow = Infinity;
    v.vx = v.vz = v.yawOffset = v.yawVel = v.pitch = v.pitchVel = v.roll = v.rollVel = 0;
    locate(v);
    v.prevX = v.x;
    v.prevZ = v.z;
    v.yaw = Math.atan2(v.tx, v.tz);
    v.yawRate = v.steer = 0;
    v.move = chooseMove(v, false);
    v.y = undefined; // set from the terrain on the next frame drawn (elevate)
    occupy(e.occ[lane], v, s);
  }

  // --- The kerb: cars that park and pull out (js/parking-traffic.js) drive themselves between a bay and a lane; here is
  // what they need of the road. The lane nearest (x, z) on the streets round the focus (or on those of `list`), within
  // `reach` m and clear of the junctions by `margin` (a bend of the street is none, goesOn): { e, lane, s, x, z, dx, dz,
  // d } or null
  function laneNear(x, z, reach, margin = 8, list = nearEdges) {
    let best = null, bestD = reach;
    for (const e of list) {
      if (e.tunnel) continue;
      const s = (x - e.sx) * e.dx + (z - e.sz) * e.dz;
      if (s < (goesOn(e.from) ? 0 : margin) || s > e.len - (goesOn(e.to) ? 0 : margin)) continue;
      const side = (x - e.sx) * e.rx + (z - e.sz) * e.rz;
      for (let i = 0; i < e.lanes.length; i++) {
        const d = Math.abs(side - e.lanes[i]);
        if (d < bestD) { bestD = d; best = { ...kerbPoint(e, i, s), d }; }
      }
    }
    return best;
  }
  const kerbPoint = (e, lane, s) => ({ e, lane, s, x: e.sx + e.dx * s + e.rx * e.lanes[lane], z: e.sz + e.dz * s + e.rz * e.lanes[lane], dx: e.dx, dz: e.dz });
  // The edges that lead onto e: [{ e, m: the move, lane: a lane it is made from }]
  const leadingTo = (e) => (e.from.in || []).flatMap((f) => f.moves.filter((m) => m.to === e && !m.uturn).map((m) => ({ e: f, m, lane: m.out.findIndex((j) => j >= 0) }))).filter((q) => q.lane >= 0);
  // Nothing but the street itself goes on at this node: nobody turns there, nobody joins
  const goesOn = (n) => (n.goesOn ??= !!n.shape || (n.in || []).every((e) => e.moves.filter((m) => !m.uturn).length === 1 && leadingTo(e.moves.find((m) => !m.uturn).to).length === 1));
  const kerb = {
    laneNear,
    edgesNear: (x, z, r) => nearEdges.filter((e) => { const s = clamp((x - e.sx) * e.dx + (z - e.sz) * e.dz, 0, e.len); return (e.sx + e.dx * s - x) ** 2 + (e.sz + e.dz * s - z) ** 2 < r * r; }),
    /** The lane `ds` m on from (negative: before) a place on it, round the street's bends but over no junction: its places from there on, the last one that far; or null */
    follow(at, ds) {
      const out = [at];
      let { e, lane, s } = at;
      for (let n = 0; n < 8; n++) {
        const t = s + ds;
        if (t >= 0 && t <= e.len) { out.push(kerbPoint(e, lane, t)); return out; }
        const end = kerbPoint(e, lane, t < 0 ? 0 : e.len), node = t < 0 ? e.from : e.to;
        if (!goesOn(node)) return null;
        const on = t < 0 ? leadingTo(e).find((q) => q.m.out[q.lane] === lane) : e.moves.find((m) => !m.uturn && m.out[lane] >= 0);
        if (!on) return null;
        ds = t < 0 ? t : t - e.len;
        if (t < 0) { e = on.e; lane = on.lane; s = e.len; } else { lane = on.out[lane]; e = on.to; s = 0; }
        const p = kerbPoint(e, lane, s), gap = Math.hypot(p.x - end.x, p.z - end.z);
        ds = ds < 0 ? Math.min(-0.01, ds + gap) : Math.max(0.01, ds - gap);
        out.push(end, p);
      }
      return null;
    },
    /** The lane from v to a place on it (kerbPoint), over no junction and `reach` m at most: { points, run: its length }, or null */
    upTo(v, to, reach) {
      const points = [];
      let { edge: e, lane, s } = v, run = 0;
      while (run < reach) {
        points.push(kerbPoint(e, lane, s));
        const last = e === to.e && lane === to.lane && to.s >= s, end = last ? to : kerbPoint(e, lane, e.len);
        run += end.s - s;
        points.push(kerbPoint(e, lane, end.s));
        if (last) return run <= reach ? { points, run } : null;
        const on = goesOn(e.to) && e.moves.find((m) => !m.uturn && m.out[lane] >= 0);
        if (!on) return null;
        lane = on.out[lane]; e = on.to; s = 0;
        const p = kerbPoint(e, lane, 0), q = points[points.length - 1];
        run += Math.hypot(p.x - q.x, p.z - q.z);
      }
      return null;
    },
    /** The ways to a street within `reach` m of road: Map edge → { move to take at its end, m to go from its end to e } */
    waysTo(e, reach) {
      const ways = new Map([[e, { move: null, left: 0 }]]), open = [e];
      for (let i = 0; i < open.length && open.length < 160; i++) {
        const left = ways.get(open[i]).left + (i ? open[i].len : 0);
        if (left > reach) continue;
        for (const q of leadingTo(open[i])) if (!ways.has(q.e) && !q.e.tunnel && !q.e.closed) { ways.set(q.e, { move: q.m, left }); open.push(q.e); }
      }
      return ways;
    },
    /** v is to take these ways (null: to go where it likes again) */
    lead(v, ways) {
      v.ways = ways;
      if (ways && v.edge && !v.conn && !v.commit && !v.claimed) v.move = chooseMove(v, false);
    },
    /** Is the lane free at s, with `margin` m either way (more behind a car coming up: its two seconds)? */
    laneFree: (e, lane, s, margin) => laneClear(e.occ[lane], s, margin),
    /** v, driven by hand until now, is on the lane at s and drives on as traffic */
    join(v, e, lane, s, speed) {
      v.held = false; v.parked = false;
      place(v, e, lane, s);
      v.speed = speed;
    },
    /** Could the camera see what stands at (x, z)? */
    seen: (x, z, r, y) => visible(x, z, r, y)
  };

  // Zurich's relief: a vehicle rides on the roadway laid on the terrain or on a bridge deck, whichever is nearest its
  // current height. A
  // vehicle (re)appearing starts on a deck only if its whole street lies on the bridge; otherwise the street passes
  // under it (the Hardbrücke spans several). `slope`: the pitch of the street over the vehicle's length.
  function appearLevel(e, x, z) {
    const onDeck = !!e && [0, 0.5, 1].every((t) => Number.isFinite(deckHeight(e.x0 + e.dx * e.span * t, e.z0 + e.dz * e.span * t)));
    const tunnel = e && e.tunnel && roadTunnelAt(x, z);
    return tunnel ? tunnel.y : surfaceHeight(x, z, onDeck ? Infinity : -Infinity);
  }
  const UNSEEN_EVERY = 8; // frames: how often what the camera can't see feels for the ground (three heights each)
  function elevate(v, half) {
    if (v.y !== undefined && hasView && !visible(v.x, v.z, half + 14, v.y)) {
      v.groundIn = (v.groundIn ?? Math.floor(Math.random() * UNSEEN_EVERY)) - 1;
      if (v.groundIn > 0) return;
      v.groundIn = UNSEEN_EVERY;
    }
    // (kerbLift: a car driving into a bay or out of one sinks to the car park's level, js/parking-traffic.js)
    if (v.y === undefined) v.y = appearLevel(v.edge, v.x, v.z) + ROAD_TOP + (v.kerbLift || 0);
    else v.y = surfaceHeight(v.x, v.z, v.y) + ROAD_TOP + (v.kerbLift || 0);
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
    const front = surfaceHeight(v.x + fx * half, v.z + fz * half, v.y), back = surfaceHeight(v.x - fx * half, v.z - fz * half, v.y);
    v.slope = Math.atan2(back - front, 2 * half);
  }

  // Put v in a free lane around the focus. Normal replenishment protects the near view; teleports can fill it.
  // Is (x, z) within `margin` metres of a tram section or bus (trams.js, vbd.js), not to appear in or under its nose
  function nearTramBody(x, z, margin) {
    for (const b of tramBodies) {
      const r = b.halfL + margin;
      if (Math.abs(b.x - x) < r && Math.abs(b.z - z) < r && Math.hypot(b.x - x, b.z - z) < r) return true;
    }
    return false;
  }
  function spawnVehicle(v, rMin, rMax, protectView, streets = nearEdges) {
    for (let attempt = 0; attempt < 12; attempt++) {
      const e = streets[Math.floor(Math.random() * streets.length)];
      if (!e || e.closed || (v.bus && e.axis !== 'ave') || (v.bike && e.noBikes) || e.len < 2 * v.half + 10) continue;
      const lane = Math.floor(Math.random() * e.lanes.length);
      const along = (focusX - e.sx) * e.dx + (focusZ - e.sz) * e.dz;
      const minS = Math.max(v.half + 5, along - rMax);
      const maxS = Math.min(e.len - v.half - 5, along + rMax);
      if (minS > maxS) continue;
      const s = minS + Math.random() * (maxS - minS);
      const x = e.sx + e.dx * s + e.rx * e.lanes[lane];
      const z = e.sz + e.dz * s + e.rz * e.lanes[lane];
      const d = Math.hypot(x - focusX, z - focusZ);
      if (d < rMin || d > rMax || (protectView && nearView(x, z, v.half + 4, VEHICLE_SPAWN_DISTANCE, appearLevel(e, x, z)))) continue;
      if (player.active && Math.hypot(x - player.x, z - player.z) < 25) continue;
      if (!laneClear(e.occ[lane], s, v.half + 8)) continue;
      if (nearTramBody(x, z, v.half + 12)) continue;
      if (v.bodyType === 't3') v.paint = [...t3Colours[t3Colour++ % t3Colours.length]];
      place(v, e, lane, s);
      return true;
    }
    return false;
  }

  // =========================================================================
  // 7. RENDERING
  // =========================================================================
  // Beyond CAR_PROXY_DISTANCE, cars use the ~250-triangle stand-in with built-in wheels instead of the full lofted
  // body + 4 separate wheel instances; vehicles outside the view frustum (with a margin for cast shadows and headlight
  // cones) are skipped altogether.
  const CAR_PROXY_DISTANCE = 90;
  const dirtyPaint = new Set();
  const dirtyState = new Set();
  const litVehicles = [];
  let litVehicleCount = 0;
  let wheelT3s = 0, wheelPv5s = 0, wheelLorries = 0, pv5Signs = 0;
  let visibleCars = 0;
  const policeDrawn = [0, 0]; // (dark, flashing)
  let visibleBuses = 0;
  let updates = 0;

  function flagRange(attr, n) {
    attr.clearUpdateRanges();
    attr.addUpdateRange(0, n * attr.itemSize);
    attr.needsUpdate = true;
  }

  // A car left lying on its side (js/hijack.js `lie`): body and wheels alike turned about its outer wheels, by one matrix over theirs
  const lay = new THREE.Matrix4(), layTurn = new THREE.Matrix4(), layAxis = new THREE.Vector3();
  let laid = false;
  function layDown(c) {
    laid = !!c.lie;
    if (!laid) return;
    const yaw = c.yaw + c.yawOffset, L = lyingPose(c.lie, c.halfWidth, SPECS[c.bodyType].top ?? VEHICLE_SPECS.car.box.top, yaw), slope = c.slope || 0;
    layAxis.set(Math.sin(yaw) * Math.cos(slope), -Math.sin(slope), Math.cos(yaw) * Math.cos(slope));
    lay.makeTranslation(c.x + L.dx, c.y + L.dy, c.z + L.dz).multiply(layTurn.makeRotationAxis(layAxis, L.a)).multiply(layTurn.makeTranslation(-c.x, -c.y, -c.z));
  }
  const stamp = () => { dummy.updateMatrix(); if (laid) dummy.matrix.premultiply(lay); };

  // 3D spinning alloy wheels & tires (left & right, front & rear), exact 1:1 ground rolling, steering front wheels.
  // The wheel geometry is modelled at baseRadius (the sedan's 0.35 m car wheel), scaled to the vehicle's radius
  // (`rear`: the rear axle where it is not as far behind the middle as the front one ahead of it, the T3's)
  function placeWheels(v, i, rotY, roll, radius, halfTrack, halfBase, leftInst, rightInst, baseRadius = 0.35, rear = -halfBase) {
    const sinY = Math.sin(rotY);
    const cosY = Math.cos(rotY);
    const scale = radius / baseRadius;
    dummy.scale.set(scale, scale, scale);
    for (let w = 0; w < 2; w++) {
      const wz = w === 0 ? halfBase : rear;
      dummy.rotation.set(v.wheelSpin + w * 0.55, rotY + (w === 0 ? v.steer : 0), roll, 'YXZ');
      const wy = v.y + radius - wz * Math.sin(v.slope);
      dummy.position.set(v.x - halfTrack * cosY + wz * sinY, wy, v.z + halfTrack * sinY + wz * cosY);
      stamp();
      leftInst.setMatrixAt(i * 2 + w, dummy.matrix);

      dummy.position.set(v.x + halfTrack * cosY + wz * sinY, wy, v.z - halfTrack * sinY + wz * cosY);
      stamp();
      rightInst.setMatrixAt(i * 2 + w, dummy.matrix);
    }
  }

  // The box lorry's four: a pair ahead, the twins behind (js/lorry.js: the wheel facing left; to the right it is turned round,
  // so it spins the other way)
  function placeLorryWheels(v, i, rotY, roll) {
    const sinY = Math.sin(rotY), cosY = Math.cos(rotY), R = LORRY.wheelRadius;
    dummy.scale.setScalar(R / LORRY_WHEEL);
    for (let w = 0; w < 2; w++) {
      const wz = LORRY.axles[w], wx = w ? LORRY.twinX : LORRY.wheelX, inst = w ? lorryWheelRear : lorryWheelFront, spin = v.wheelSpin + w * 0.55;
      for (let k = 0; k < 2; k++) {
        const s = k ? -1 : 1;
        dummy.rotation.set(s * spin, rotY + (w ? 0 : v.steer) + (k ? Math.PI : 0), s * roll, 'YXZ');
        dummy.position.set(v.x + s * wx * cosY + wz * sinY, v.y + R - wz * Math.sin(v.slope), v.z - s * wx * sinY + wz * cosY);
        stamp();
        inst.setMatrixAt(i * 2 + k, dummy.matrix);
      }
    }
  }

  // A passenger car's four wheels among those of its rim (js/car-bodies.js: modelled for the left side; one turned round
  // rolls the other way about its own axle)
  function placeCarWheels(v, rotY, spec) {
    const w = carWheels[spec.wheels], sinY = Math.sin(rotY), cosY = Math.cos(rotY);
    dummy.scale.setScalar(spec.wheelRadius / w.radius);
    for (const front of [1, 0]) {
      const wz = front ? spec.wheelZ : -spec.wheelZ, spin = v.wheelSpin + (front ? 0 : 0.55), yaw = rotY + (front ? v.steer : 0);
      for (const side of [1, -1]) {
        dummy.position.set(v.x + side * spec.wheelX * cosY + wz * sinY, v.y + spec.wheelRadius - wz * Math.sin(v.slope), v.z - side * spec.wheelX * sinY + wz * cosY);
        dummy.rotation.set(side * spin, side > 0 ? yaw : yaw + Math.PI, side * v.roll, 'YXZ');
        stamp();
        w.mesh.setMatrixAt(w.n++, dummy.matrix);
      }
    }
  }

  // Lamp state for the car & bus materials: brake lights while slowing down or standing, the turn signal on the side
  // v is heading for (left = +x)
  function writeLampState(v, array, o) {
    const blinkOn = v.blink !== 0 && (clock + v.blinkPhase) % 0.8 <= 0.4;
    array[o] = v.acc < -0.8 || v.speed < 0.3 ? 1 : 0;
    array[o + 1] = blinkOn && v.blink < 0 ? 1 : 0;
    array[o + 2] = blinkOn && v.blink > 0 ? 1 : 0;
  }

  function renderCar(c) {
    const rotY = c.yaw + c.yawOffset;
    const sinY = Math.sin(rotY);
    const cosY = Math.cos(rotY);
    const spec = SPECS[c.bodyType], t3 = c.bodyType === 't3', lorry = c.bodyType === 'truck', pv5 = c.isElectric;
    const forwardDist = (c.x - c.prevX) * sinY + (c.z - c.prevZ) * cosY;
    const rawStep = forwardDist / spec.wheelRadius;
    c.wheelSpin = (c.wheelSpin + Math.sign(rawStep) * Math.min(Math.abs(rawStep), 0.48)) % (Math.PI * 2);
    elevate(c, spec.wheelZ); // also off screen, to keep to the level it drives on
    const seen = !hasView || visible(c.x, c.z, 18, c.y);
    if (c.ownBody) c.ownBody.visible = seen; // (else it would stay behind where it was last seen)
    if (!seen) return;

    layDown(c);
    const near = Math.hypot(c.x - focusX, c.z - focusZ) < CAR_PROXY_DISTANCE;
    // (a dented one is drawn on its own, js/gta-takeover.js: its body only)
    const own = c.ownBody || null, bodyInst = own || (near ? bodies[c.bodyType].near : bodies[c.bodyType].far);
    const slot = own ? 0 : bodyInst.count++;

    dummy.position.set(c.x, c.y, c.z);
    dummy.rotation.set(c.pitch + c.slope, rotY, c.roll, 'YXZ');
    dummy.scale.set(1, 1, 1);
    stamp();
    if (own) { own.matrix.copy(dummy.matrix); own.updateMatrixWorld(true); } else bodyInst.setMatrixAt(slot, dummy.matrix);
    if (c.isPolice) { const k = c.blue ? 1 : 0; lightbars[k].setMatrixAt(policeDrawn[k]++, dummy.matrix); }

    const attrs = bodyInst.geometry.attributes;
    const paint = attrs.paintColor.array;
    const o3 = slot * 3;
    if (paint[o3] !== c.paint[0] || paint[o3 + 1] !== c.paint[1] || paint[o3 + 2] !== c.paint[2]) {
      paint[o3] = c.paint[0];
      paint[o3 + 1] = c.paint[1];
      paint[o3 + 2] = c.paint[2];
      if (own) attrs.paintColor.needsUpdate = true; else dirtyPaint.add(bodyInst);
    }
    const state = attrs.carState.array;
    const o4 = slot * 4;
    const blinkOn = c.blink !== 0 && (clock + c.blinkPhase) % 0.8 <= 0.4;
    const b0 = !c.parked ? (c.acc < -0.8 || c.speed < 0.3 ? 1 : 0) : spec.car ? LAMPS_OUT : 0;
    const b1 = blinkOn && c.blink < 0 ? 1 : 0;
    const b2 = blinkOn && c.blink > 0 ? 1 : 0;
    const b3 = t3 ? lampCode(!c.parked) : pv5 ? pv5Lamps(!c.parked, false, false, c.plate) : lorry ? lorryLamps(!c.parked) : c.isPolice ? 1 : c.isTaxi ? OWN_PLATE + c.plate : 0; // (the T3's and the PV5s' lamps are out while they stand empty)
    if (pv5 && c.isTaxi) {
      const on = pv5Sign.geometry.attributes.carState;
      if (on.array[3] !== b3) { on.array[3] = b3; on.needsUpdate = true; }
      pv5Sign.setMatrixAt(pv5Signs++, dummy.matrix);
    }
    if (state[o4] !== b0 || state[o4 + 1] !== b1 || state[o4 + 2] !== b2 || state[o4 + 3] !== b3) {
      state[o4] = b0;
      state[o4 + 1] = b1;
      state[o4 + 2] = b2;
      state[o4 + 3] = b3;
      if (own) attrs.carState.needsUpdate = true; else dirtyState.add(bodyInst);
    }

    // Soft Under-Car Contact Shadow (AO) stays flat on the asphalt
    const visIdx = visibleCars++;
    dummy.rotation.set(c.slope, rotY, 0, 'YXZ');
    dummy.position.set(c.x, c.y + 0.018, c.z);
    dummy.scale.set(lorry ? 2.75 : 2.22, 1.0, lorry ? 8.5 : c.half > 2.5 && pv5 ? 5.45 : Math.min(5.3, 2 * c.half + 0.38));
    dummy.updateMatrix();
    carShadowInst.setMatrixAt(visIdx, dummy.matrix);

    const dxCam = c.x - camX;
    const dzCam = c.z - camZ;
    const dyCam = camY - c.y;
    const distSq = dxCam * dxCam + dzCam * dzCam + dyCam * dyCam;
    if (distSq < MAX_LIGHT_DIST_SQ && !c.parked) {
      const d = Math.sqrt(distSq);
      const forwardDot = dxCam * camFwdX + dzCam * camFwdZ;
      const effDist = d + Math.max(0, 5.0 - forwardDot) * 3.2;
      if (effDist < MAX_LIGHT_DIST) {
        c._camDistSq = distSq;
        c._effDist = effDist;
        c._sinY = sinY;
        c._cosY = cosY;
        c._braking = b0;
        litVehicles[litVehicleCount++] = c;
      }
    }

    if (near && t3) {
      t3s.paintWheels(wheelT3s, c.paint);
      placeWheels(c, wheelT3s++, rotY, c.roll, spec.wheelRadius, spec.wheelX, spec.axles[0], t3s.wheelLeft, t3s.wheelRight, spec.wheelRadius, spec.axles[1]);
    } else if (near && pv5) {
      placeWheels(c, wheelPv5s++, rotY, c.roll, spec.wheelRadius, spec.wheelX, spec.axles[0], pv5WheelLeft, pv5WheelRight, spec.wheelRadius, spec.axles[1]);
    } else if (near && lorry) {
      placeLorryWheels(c, wheelLorries++, rotY, c.roll);
    } else if (near) {
      placeCarWheels(c, rotY, spec);
    }
  }

  // A cyclist struck by the player ((nx, nz): the way the blow pushes, `speed` the closing speed): over they go
  function knockOver(b, nx, nz, speed) {
    if (!b.edge || b.fall) return;
    b.fall = startFall({ x: b.x, z: b.z, yaw: b.yaw + b.yawOffset }, nx, nz, speed);
  }
  const fallBike = { x: 0, z: 0, yaw: 0 };
  const fallGround = (b, x, z) => surfaceHeight(x, z, b.y) + ROAD_TOP;
  // The bike on its side, its rider beside it: false once they are riding again
  function renderFall(b, dt) {
    const f = b.fall;
    fallBike.x = b.x; fallBike.z = b.z; fallBike.yaw = b.yaw + b.yawOffset;
    if (!stepFall(f, fallBike, dt)) {
      b.fall = null;
      b.impactTime = 0.6; // (settled on the saddle first)
      b.footDown = 1;
      b.bank = b.roll = b.rollVel = b.pitch = b.pitchVel = 0;
      return false;
    }
    const draw = !hasView || visible(b.x, b.z, 8, b.y);
    b.rider.update(dt, f.x, f.z, f.heading, fallGround, b, 0, draw, f.phase === 'down' ? f.dive : -1);
    if (!draw) return true;
    dummy.position.set(b.x, b.y + 0.06 * Math.abs(Math.sin(f.bank)), b.z); // (on the pedal and the bars, not in the road)
    dummy.rotation.set(b.slope, fallBike.yaw, f.bank, 'YXZ');
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    const distance = Math.hypot(b.x - camX, b.y - camY, b.z - camZ);
    Object.assign(bikeLook, { tint: b.frameTint, kind: b.kind, spin: b.wheelSpin, crank: b.pedal, steer: 0.35 * f.side * Math.min(1, Math.abs(f.bank)) });
    bikeSet.add(distance < BIKE_NEAR, dummy.matrix, bikeLook);
    riderCrowd.add(b.rider, distance);
    return true;
  }

  function renderBike(b, dt) {
    elevate(b, 0.55);
    if (b.fall && renderFall(b, dt)) return;
    // pedalling with the travel (~3.2 wheel turns a crank turn), freewheeling while braking; a foot down when stopped
    const travel = Math.hypot(b.x - b.prevX, b.z - b.prevZ);
    if (b.acc > -0.4 && travel < 1) b.pedal += travel / 0.36 / 3.2;
    if (travel < 1) b.wheelSpin += travel / BIKES[BIKE_KINDS[b.kind]].rear.r;
    // (into the bend, as far as its speed and its turn ask for)
    b.bank += (clamp(-Math.atan((b.speed * b.yawRate) / 9.81), -0.42, 0.42) - b.bank) * Math.min(1, dt * 6);
    const stopped = b.speed < 0.35 ? 1 : 0;
    b.footDown += (stopped - b.footDown) * (1 - Math.exp(-dt / 0.3));
    if (hasView && !visible(b.x, b.z, 6, b.y)) return;
    dummy.position.set(b.x, b.y, b.z);
    dummy.rotation.set(b.pitch + b.slope, b.yaw + b.yawOffset, b.bank + (b.vx || b.vz ? b.roll : 0) - b.footSide * 0.14 * b.footDown, 'YXZ');
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    const distance = Math.hypot(b.x - camX, b.y - camY, b.z - camZ);
    const steer = clamp(b.steer, -0.45, 0.45);
    Object.assign(bikeLook, { tint: b.frameTint, kind: b.kind, spin: b.wheelSpin, crank: b.pedal, steer });
    bikeSet.add(distance < BIKE_NEAR, dummy.matrix, bikeLook);
    const riderPose = TRAFFIC_FRAMES[b.kind];
    riderPose.footDown = b.footDown;
    riderPose.footSide = b.footSide;
    riderPose.look = Math.sin(clock * 0.45 + b.slot) * 0.5 * b.footDown + clamp(steer * 1.5, -0.5, 0.5) * (1 - b.footDown);
    b.rider.ride(dummy, b.pedal, riderPose);
    riderCrowd.add(b.rider, distance);
  }

  // A quad on its four wheels, its rider sitting on it (slot by slot: a quad out of sight or off the road is a zero matrix)
  const QUAD_REACH = QUALITY.mobile ? 300 : Infinity; // m: 24,000 triangles each, on a phone a few pixels beyond
  function hideQuad(q) {
    quadInst.setMatrixAt(q.slot, zero);
    for (let k = 0; k < 4; k++) quadWheelInst.setMatrixAt(q.slot * 4 + k, zero);
  }
  function renderQuad(q) {
    if (!q.edge && !q.parked) { hideQuad(q); return; }
    const rotY = q.yaw + q.yawOffset;
    const step = ((q.x - q.prevX) * Math.sin(rotY) + (q.z - q.prevZ) * Math.cos(rotY)) / QUAD_MODEL.wheelRadius;
    q.wheelSpin = (q.wheelSpin + Math.sign(step) * Math.min(Math.abs(step), 0.48)) % (Math.PI * 2);
    elevate(q, QUAD_MODEL.wheelZ); // (one left standing has its height from the player's car, js/gta-takeover.js)
    if (hasView && (!visible(q.x, q.z, 6, q.y) || Math.hypot(q.x - camX, q.z - camZ) > QUAD_REACH)) { hideQuad(q); return; }
    quadsShown = true;
    dummy.position.set(q.x, q.y, q.z);
    dummy.rotation.set(q.pitch + q.slope, rotY, q.roll, 'YXZ');
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    quadInst.setMatrixAt(q.slot, dummy.matrix);
    // the wheels on the body: steered in front, turning with the way driven (the right ones turned half round)
    QUAD_WHEELS.forEach((w, k) => {
      quadWheelR.set(w.yaw ? -q.wheelSpin : q.wheelSpin, w.yaw + (w.front ? q.steer || 0 : 0), 0);
      quadWheelM.makeRotationFromEuler(quadWheelR).setPosition(w.x, w.y, w.z).premultiply(dummy.matrix);
      quadWheelInst.setMatrixAt(q.slot * 4 + k, quadWheelM);
    });
    // the lamps lit while someone rides it
    const lit = q.edge ? 1 : 0;
    if (quadSet.lamp.array[q.slot] !== lit) { quadSet.lamp.array[q.slot] = lit; quadSet.lamp.needsUpdate = true; }
    if (!q.edge) return; // (left standing by the player: nobody on it)
    QUAD_SEAT.look = Math.sin(clock * 0.3 + q.slot) * 0.25 + clamp((q.steer || 0) * 1.5, -0.5, 0.5);
    q.rider.ride(dummy, 0, QUAD_SEAT);
    riderCrowd.add(q.rider, Math.hypot(q.x - camX, q.y - camY, q.z - camZ));
  }

  function renderBus(b) {
    const rotY = b.yaw + b.yawOffset;
    const sinY = Math.sin(rotY);
    const cosY = Math.cos(rotY);
    const forwardDist = (b.x - b.prevX) * sinY + (b.z - b.prevZ) * cosY;
    const rawStep = forwardDist / BUS_SPEC.wheelRadius;
    b.wheelSpin = (b.wheelSpin + Math.sign(rawStep) * Math.min(Math.abs(rawStep), 0.48)) % (Math.PI * 2);
    elevate(b, BUS_SPEC.wheelZ || 3);
    if (hasView && !visible(b.x, b.z, 22, b.y)) return;

    const i = visibleBuses++;
    dummy.position.set(b.x, b.y + 0.018, b.z);
    dummy.rotation.set(b.slope, rotY, 0, 'YXZ');
    dummy.scale.set(2.92, 1.0, 12.1);
    dummy.updateMatrix();
    busShadowInst.setMatrixAt(i, dummy.matrix);

    // Lofted Bus Body is defined in ground-relative Y (0.36m skirt to 3.0m roof crown)
    dummy.position.set(b.x, b.y, b.z);
    dummy.rotation.set(b.pitch + b.slope, rotY, b.roll, 'YXZ');
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    busBodyInst.setMatrixAt(i, dummy.matrix);
    busHeaderInst.setMatrixAt(i, dummy.matrix);
    writeLampState(b, busStates.array, i * 4);

    const dxCam = b.x - camX;
    const dzCam = b.z - camZ;
    const dyCam = camY - b.y;
    const distSq = dxCam * dxCam + dzCam * dzCam + dyCam * dyCam;
    if (distSq < MAX_LIGHT_DIST_SQ) {
      const d = Math.sqrt(distSq);
      const forwardDot = dxCam * camFwdX + dzCam * camFwdZ;
      const effDist = d + Math.max(0, 5.0 - forwardDot) * 3.2;
      if (effDist < MAX_LIGHT_DIST) {
        b._camDistSq = distSq;
        b._effDist = effDist;
        b._sinY = sinY;
        b._cosY = cosY;
        b._braking = b.acc < -0.8 || b.speed < 0.3 ? 1 : 0;
        litVehicles[litVehicleCount++] = b;
      }
    }

    laid = false;
    placeWheels(b, i, rotY, 0, BUS_SPEC.wheelRadius, BUS_SPEC.wheelX, BUS_SPEC.wheelZ, busWheelLeftInst, busWheelRightInst, BUS_SPEC.wheelRadius);
  }

  function smoothDistFade(d, start, end) {
    const t = clamp((end - d) / (end - start), 0, 1);
    return t * t * (3 - 2 * t);
  }

  // Without real lights (the mobile profile: no spot light reaches any shader) the nearest cars lay a short pool of light
  // onto the road ahead instead (js/ground-beams.js), in the plane of the car as its spots are aimed
  const poolMatrix = new THREE.Matrix4();
  const poolBeam = { lampX: 0.6, s0: 0.3, spread: 0.12, d0: 0.3, hot: 6, reach: 15, strength: 0 };
  let poolZ = 0;
  const poolPlace = (lat, d, out) => {
    const e = poolMatrix.elements, x = lat, y = 0.12, z = poolZ + d;
    out[0] = e[0] * x + e[4] * y + e[8] * z + e[12];
    out[1] = e[1] * x + e[5] * y + e[9] * z + e[13];
    out[2] = e[2] * x + e[6] * y + e[10] * z + e[14];
  };
  function groundPools(beamScale) {
    beginTrafficBeams();
    for (let i = 0; i < litVehicleCount && beamScale > 0.001; i++) {
      const v = litVehicles[i];
      const fade = smoothDistFade(v._effDist, 45, 75);
      if (fade <= 0.001) continue;
      const spec = v.bus ? BUS_SPEC : SPECS[v.bodyType];
      let reach = v.bus ? 17 : 15;
      // (not through the player's vehicle stopped ahead)
      if (player.active && v.pAhead > 0 && v.pAhead < 30 && Math.abs(v.pRight) < 3.5) reach = Math.min(reach, Math.max(4.5, v.pAhead - player.halfL - 1.5));
      dummy.position.set(v.x, v.y, v.z);
      dummy.rotation.set(v.pitch + v.slope, v.yaw + v.yawOffset, v.roll, 'YXZ');
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poolMatrix.copy(dummy.matrix);
      poolZ = spec.zFront;
      poolBeam.lampX = spec.headlight[0];
      poolBeam.reach = reach;
      poolBeam.hot = Math.min(6, reach * 0.5);
      poolBeam.strength = 0.34 * Math.min(1, beamScale) * fade;
      if (!addTrafficBeam(poolBeam, poolPlace)) break;
    }
    endTrafficBeams();
  }

  function updateTrafficLights() {
    litVehicles.length = litVehicleCount;
    if (litVehicleCount > 1) {
      litVehicles.sort((a, b) => a._effDist - b._effDist);
    }

    const glow = cityUniforms && cityUniforms.uInteriorGlow ? cityUniforms.uInteriorGlow.value : 0.48;
    // Front headlights are off during Midday (0.24) & Golden Hour (0.48); fade in smoothly for Dusk (1.25) & Night (1.55)
    const beamScale = clamp((glow - 0.60) * 1.45, 0.0, 1.28);
    const tailScale = clamp(0.18 + glow * 0.66, 0.24, 1.22);
    // (the quads' lenses, js/quad.js: lit from dusk on)
    quadSet.look.head.value = Math.min(1, beamScale) * 3.6;
    quadSet.look.tail.value = Math.min(1, beamScale) * 1.1;

    const maxDualVehicles = HEADLIGHT_POOL_SIZE >> 1;
    const vehCutoff = litVehicleCount > maxDualVehicles
      ? Math.min(MAX_LIGHT_DIST, litVehicles[maxDualVehicles]._effDist)
      : MAX_LIGHT_DIST;
    let spotUsed = 0;
    if (beamScale > 0.001) {
      for (let i = 0; i < litVehicleCount && spotUsed + 2 <= HEADLIGHT_POOL_SIZE; i++) {
        const v = litVehicles[i];
        const fade = smoothDistFade(v._effDist, vehCutoff * 0.62, vehCutoff);
        if (fade <= 0.001) continue;
        const spec = v.bus ? BUS_SPEC : SPECS[v.bodyType];
        const fullReach = HEADLIGHTS.distance;
        let maxReach = fullReach;
        if (player.active && v.pAhead > 0 && v.pAhead < 30) {
          const latWeight = smoothDistFade(Math.abs(v.pRight), 2.2, 5.5);
          const clampedReach = Math.max(4.5, v.pAhead - player.halfL - 1.5);
          maxReach = fullReach + (clampedReach - fullReach) * latWeight;
        }

        const baseInt = (v.bus ? HEADLIGHTS.busIntensity : HEADLIGHTS.intensity) * beamScale * fade * beamOnSnow();
        // Match the body instance, including suspension and impact rotation.
        dummy.position.set(v.x, v.y, v.z);
        dummy.rotation.set(v.pitch + v.slope, v.yaw + v.yawOffset, v.roll, 'YXZ');
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        for (let side = -1; side <= 1; side += 2) {
          const spot = headlightPool[spotUsed++];
          placeVehicleHeadlight(spot, spec, side, dummy.matrix);
          spot.distance = maxReach;
          spot.intensity = baseInt;
        }
      }
    }
    for (let i = spotUsed; i < HEADLIGHT_POOL_SIZE; i++) {
      const spot = headlightPool[i];
      spot.intensity = 0;
      spot.position.set(0, -1000, 0);
    }
    if (!QUALITY.clusteredLighting) groundPools(beamScale);

    // 1. The patrol cars' blue lights (Swiss: blue only, no red): a pulsing 360° PointLight hopping between the two
    // halves of the roof bar of each nearby police car
    let policeLightsUsed = 0;
    for (let i = 0; i < litVehicleCount && policeLightsUsed < POLICE_LIGHT_POOL_SIZE; i++) {
      const v = litVehicles[i];
      if (!v.blue || v._effDist >= 88) continue;
      const fade = smoothDistFade(v._effDist, 52, 88);
      if (fade <= 0.001) continue;
      const wave = Math.sin((clock + v.blinkPhase) * Math.PI * 6.0);
      const pulse = 0.35 + 0.65 * Math.abs(wave);
      const side = wave >= 0 ? -0.36 : 0.36;
      const pt = policeLightPool[policeLightsUsed++];
      pt.position.set(v.x + side * v._cosY - 0.25 * v._sinY, v.y + 1.85, v.z - side * v._sinY - 0.25 * v._cosY);
      pt.distance = 12.0;
      pt.intensity = 42.0 * tailScale * fade * pulse;
    }
    for (let i = policeLightsUsed; i < POLICE_LIGHT_POOL_SIZE; i++) {
      const pt = policeLightPool[i];
      pt.intensity = 0;
      pt.position.set(0, -1000, 0);
    }
  }

  function updateSparks(dt) {
    let count = 0;
    for (let s = 0; s < MAX_SPARKS; s++) {
      const sp = sparks[s];
      if (sp.life > 0) {
        sp.life -= dt;
        sp.vy -= 22.0 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.z += sp.vz * dt;
        const floor = surfaceHeight(sp.x, sp.z, sp.y) + ROAD_TOP + 0.03;
        if (sp.y < floor) {
          sp.y = floor;
          sp.vy = Math.abs(sp.vy) * 0.45;
          sp.vx *= 0.78;
          sp.vz *= 0.78;
        }
        const tLife = Math.max(0, sp.life / sp.maxLife);
        const spdXZ = Math.hypot(sp.vx, sp.vz) || 0.001;
        const yawSp = Math.atan2(sp.vx, sp.vz);
        const pitchSp = -Math.atan2(sp.vy, spdXZ);
        dummy.position.set(sp.x, sp.y, sp.z);
        dummy.rotation.set(pitchSp, yawSp, 0, 'YXZ');
        dummy.scale.set(tLife, tLife, Math.max(0.4, Math.min(2.2, spdXZ * 0.16)) * tLife);
        dummy.updateMatrix();
        sparkInst.setMatrixAt(count++, dummy.matrix);
      }
    }
    // Keep one degenerate instance for shader warm-up, then hide the empty pool and stop uploading it.
    sparkInst.visible = count > 0 || updates <= 2;
    if (count === 0 && updates <= 2) sparkInst.setMatrixAt(count++, zero);
    sparkInst.count = count;
    if (count > 0) flagRange(sparkInst.instanceMatrix, count);
  }

  // =========================================================================
  // 8. UPDATE
  // =========================================================================
  let lastFocusX = Infinity;
  let lastFocusZ = Infinity;
  let vehicleCursor = 0;

  const between = ([a, b]) => a + (b - a) * Math.random();
  let call = null, nextCall = between(CALLS.gap) * 0.5; // (call: { v, left, v0 })
  function stepCalls(dt) {
    if (call) {
      const { v } = call;
      if ((call.left -= dt) > 0 && v.edge && inService(v)) return;
      v.blue = false; v.v0 = call.v0;
      call = null; nextCall = between(CALLS.gap);
      return;
    }
    if ((nextCall -= dt) > 0) return;
    const free = cars.filter((v) => v.isPolice && v.edge && inService(v) && Math.hypot(v.x - focusX, v.z - focusZ) < VEHICLE_RADIUS);
    if (!free.length) { nextCall = 10; return; } // (none about just now)
    const v = free[Math.floor(Math.random() * free.length)];
    call = { v, left: between(CALLS.lasts), v0: v.v0 };
    v.blue = true; v.v0 *= CALLS.pace;
  }

  function update(dt, elapsed, focusPos = null, playerEntity = null, activeMode = 'car', camera = null) {
    clock = elapsed;
    avePhase = signalPhase(elapsed, true);
    stPhase = signalPhase(elapsed, false);
    aveWalk = walkSignal(elapsed, true);
    stWalk = walkSignal(elapsed, false);
    focusX = focusPos ? focusPos.x : 0;
    focusZ = focusPos ? focusPos.z : 140;
    // a jump of the camera (teleport, first frame): everything far away can be placed anywhere around it
    const jump = Math.hypot(focusX - lastFocusX, focusZ - lastFocusZ) > 140;
    lastFocusX = focusX;
    lastFocusZ = focusZ;
    refreshNear();
    stepCalls(dt);
    updateView(camera);

    // (on the ground: Davos' streets lie at all heights, so the test is against the relief, not y = 0)
    player.active = Boolean(playerEntity && activeMode !== 'helicopter'
      && playerEntity.position.y - surfaceHeight(playerEntity.position.x, playerEntity.position.z, playerEntity.position.y) < 2.6);
    if (playerEntity) {
      const heading = playerEntity.heading || 0;
      const speed = playerEntity.speed || 0;
      player.entity = playerEntity;
      player.x = playerEntity.position.x;
      player.z = playerEntity.position.z;
      player.fx = Math.sin(heading);
      player.fz = Math.cos(heading);
      player.vx = player.fx * speed + (playerEntity.vx || 0);
      player.vz = player.fz * speed + (playerEntity.vz || 0);
    }
    // (js/vehicle-specs.js: the car, and the helicopter and the train, as the body the car wears or the T3)
    const box = playerContact(activeMode, playerEntity?.dims);
    player.halfW = box?.halfW ?? VEHICLE_SPECS.car.box.halfW;
    player.halfL = box?.halfL ?? VEHICLE_SPECS.car.box.halfL;

    // 1. Cars & buses
    // Limit attempted placements, not just successes, and rotate through the pool so an awkward location
    // cannot monopolize a frame. Previous-frame lane lists protect spawn spacing; rebuild before driving.
    let budget = jump ? vehicles.length : 24;
    const keep = jump ? NEAR_RADIUS : VEHICLE_RADIUS;
    carsOn.fill(0);
    bikesOn.fill(0);
    for (const v of vehicles) if (v.edge && Math.hypot(v.x - focusX, v.z - focusZ) <= keep) (v.bike ? bikesOn : carsOn)[v.edge.cls ?? 2]++;
    for (let scanned = 0; scanned < vehicles.length && budget > 0; scanned++) {
      const v = vehicles[vehicleCursor];
      vehicleCursor = (vehicleCursor + 1) % vehicles.length;
      if (!inService(v)) continue; // (the player's, or left by the player: js/hijack.js)
      // a cyclist whose only way on was a road closed to them leaves it unseen
      // (and so does whoever got into a closed street after all)
      if (v.edge && (v.edge.closed || (v.bike && v.edge.noBikes)) && !nearView(v.x, v.z, v.half + 4, VEHICLE_SPAWN_DISTANCE, v.y)) v.edge = null;
      const on = v.bike ? bikesOn : carsOn, cap = v.bike ? bikeCap : carCap;
      if (v.edge && Math.hypot(v.x - focusX, v.z - focusZ) <= keep) {
        // One too many on its class of street (they turn where they like: the cars that drifted into a quarter, the
        // cyclists that gathered on the Promenade) leaves it unseen, for a street that has room
        const c = v.edge.cls ?? 2;
        // (in winter none too many, and no racing or mountain bikes)
        const spare = v.bike && isWinter() ? 0 : 2, stays = !(v.bike && v.kind !== 0 && isWinter());
        if ((stays && on[c] <= cap[c] * 1.25 + spare) || nearView(v.x, v.z, v.half + 4, VEHICLE_SPAWN_DISTANCE, v.y)) continue;
        on[c]--;
      }
      if (v.bike && v.kind !== 0 && isWinter()) { v.edge = null; continue; }
      budget--;
      // The class of street that lacks most of its share takes it. No room on the lanes around here: off the road until
      // others leave (it is far away, or everything is being placed afresh after a jump)
      let to = -1, lack = 0;
      for (let c = 0; c < 3; c++) {
        const l = (cap[c] - on[c]) / Math.max(1, cap[c]);
        if (cap[c] > on[c] && l > lack) { lack = l; to = c; }
      }
      v.edge = null;
      if (to >= 0 && spawnVehicle(v, jump ? 0 : 100, NEAR_RADIUS, !jump, nearClass[to])) on[to]++;
    }
    buildOccupancy();
    for (const m of bodyMeshes) m.count = 0;
    litVehicleCount = 0;
    for (const w of Object.values(carWheels)) w.n = 0;
    wheelT3s = wheelPv5s = wheelLorries = pv5Signs = 0;
    visibleCars = 0;
    policeDrawn.fill(0);
    visibleBuses = 0;
    bikeSet.begin();
    riderCrowd.begin();
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (!v.edge) continue;

      v.prevX = v.x;
      v.prevZ = v.z;
      relateToPlayer(v);
      if (v.fall) { v.speed = 0; v.impactTime = 1; } // (nobody on it: it stays where it lies)
      drive(v, dt);
      locate(v);
      knock(v, dt);
      pose(v, dt);
    }
    if (player.active) {
      for (const v of vehicles) if (v.edge) collideWithPlayer(v);
    }
    if (tramBodies.length) collideWithTrams();
    collideTraffic();
    for (const v of vehicles) {
      if (v.quad) { renderQuad(v); continue; }
      if (!v.edge) {
        if (v.parked && !v.bus && !v.bike) renderCar(v); // (a car the player left standing, js/hijack.js)
        continue;
      }
      if (v.bus) renderBus(v);
      else if (v.bike) renderBike(v, dt);
      else renderCar(v);
    }
    quadInst.visible = quadWheelInst.visible = quadsShown;
    quadsShown = false;
    quadInst.instanceMatrix.needsUpdate = true;
    quadWheelInst.instanceMatrix.needsUpdate = true;
    const hideEmpty = ++updates > 2;
    riderCrowd.end();
    bikeSet.end(hideEmpty, flagRange);
    for (const m of bodyMeshes) {
      const n = m.count;
      m.visible = n > 0 || !hideEmpty;
      if (n === 0) {
        if (!hideEmpty) {
          m.setMatrixAt(0, zero);
          m.count = 1;
          flagRange(m.instanceMatrix, 1);
        }
        continue;
      }
      flagRange(m.instanceMatrix, n);
      if (dirtyPaint.has(m)) flagRange(m.geometry.attributes.paintColor, n);
      if (dirtyState.has(m)) flagRange(m.geometry.attributes.carState, n);
    }
    dirtyPaint.clear();
    dirtyState.clear();
    const syncInst = (inst, n) => {
      inst.visible = n > 0 || !hideEmpty;
      if (n === 0) {
        if (!hideEmpty) {
          inst.setMatrixAt(0, zero);
          inst.count = 1;
          flagRange(inst.instanceMatrix, 1);
        } else {
          inst.count = 0;
        }
        return;
      }
      inst.count = n;
      flagRange(inst.instanceMatrix, n);
    };
    for (const w of Object.values(carWheels)) syncInst(w.mesh, w.n);
    syncInst(t3s.wheelLeft, wheelT3s * 2);
    syncInst(t3s.wheelRight, wheelT3s * 2);
    syncInst(pv5WheelLeft, wheelPv5s * 2);
    syncInst(pv5WheelRight, wheelPv5s * 2);
    syncInst(lorryWheelFront, wheelLorries * 2);
    syncInst(lorryWheelRear, wheelLorries * 2);
    syncInst(pv5Sign, pv5Signs);
    lightbars.forEach((m, k) => syncInst(m, policeDrawn[k]));
    syncInst(carShadowInst, visibleCars);
    syncInst(busBodyInst, visibleBuses);
    syncInst(busHeaderInst, visibleBuses);
    syncInst(busWheelLeftInst, visibleBuses * 2);
    syncInst(busWheelRightInst, visibleBuses * 2);
    syncInst(busShadowInst, visibleBuses);
    if (visibleBuses > 0) flagRange(busStates, visibleBuses);
    updateTrafficLights();

    // 2. Pedestrians
    pedestrianSystem.update(dt, elapsed, focusX, focusZ, jump, hasView, activeMode);
    hashObstacles();

    // 3. Collision sparks, including the player's own impacts against buildings
    if (playerEntity && playerEntity.lastCollisionSpark) {
      const bs = playerEntity.lastCollisionSpark;
      spawnCollisionSparks(bs.x, bs.y, bs.z, bs.nx, bs.nz, bs.speed);
      playerEntity.lastCollisionSpark = null;
    }
    updateSparks(dt);
  }

  // The streets closed for an event (js/road-closures.js: laid closures): nobody turns into them any more, nobody appears
  // there, and whoever is on one is gone at once (it happens behind the fast-forward's veil, js/event-world.js)
  // `both`: the stretches of one-way streets that carry cars both ways meanwhile, on the buses' lane (js/road-network.js setContraflow)
  let closures = [], contra = [];
  function setClosures(list, both = []) {
    if (!list.length && !closures.length && !both.length && !contra.length) return 0;
    if (both.length || contra.length) { network.setContraflow((e) => both.length > 0 && edgeAlong(e, both)); nearX = Infinity; }
    closures = list; contra = both;
    const n = closeEdges(edges, closures);
    for (const v of vehicles) {
      if (!v.edge || !inService(v)) continue;
      if (v.edge.closed) { v.conn = v.trail = v.commit = v.move = v.through = null; v.speed = 0; v.slow = Infinity; releaseVehicle(v); continue; }
      if (v.move && !v.conn && !v.commit && (v.move.to.closed || !v.edge.moves.includes(v.move))) v.move = chooseMove(v, false);
    }
    return n;
  }

  // What drives about during an event (js/event-world.js): { black: the share of the private cars and vans in black }, null: as ever
  const BLACKS = [0x0b0c0e, 0x101216, 0x15171a].map((hex) => new THREE.Color(hex).toArray().map(Math.fround));
  function setFleet(fleet) {
    cars.forEach((c, i) => {
      if (c.isTaxi || c.isPolice || c.bodyType === 'truck' || c.bodyType === 't3') return;
      c.ownPaint ??= c.paint;
      c.paint = fleet?.black && ((i * 37) % 100) / 100 < fleet.black ? BLACKS[i % BLACKS.length] : c.ownPaint;
    });
  }

  return {
    group,
    update,
    setClosures,
    setFleet,
    /** Who rides a bike or a quad (js/character/spec.js person()); null: not seen yet */
    riderSpec: (v) => (v?.rider ? riderCrowd.specOf(v.rider) : null),
    setCollisionListener,
    setBlowListener,
    setImpactListener(listener) { impactListener = listener; },
    knockOver,
    setSolid(fn) { pedestrianSystem.setSolid(fn); }, // (where nobody can leap to: js/gta-damage.js)
    setLeapListener(fn) { pedestrianSystem.setLeapListener(fn); }, // (who had to leap out of the player's way: js/wef-pursuit-world.js)
    setTramBodies(bodies) { tramBodies = bodies; },
    setGates(gates) { pedestrianSystem.setGates(gates); }, // the closed level crossings (js/level-crossings.js)
    obstacleGrid,
    nearestAhead: obstacleGrid.nearestAhead,
    cars,
    buses,
    bikes,
    quads,
    peds: pedestrianSystem.peds,
    guests: pedestrianSystem.guests,
    network,
    kerb
  };
}

// ============================================================================
// AMBIENT SHORE-HIGHWAY TRAFFIC (West Side Highway, Henry Hudson Parkway, FDR Drive)
// ============================================================================
// The shore highways city-grid.js lays along both rivers are not part of the road graph, so a lighter model fills
// them: cars follow each lane's centre line and keep their distance with the IDM. Nobody changes lanes, so the order
// in a lane never changes and every car's leader is simply the next one (cyclically: cars dip below the deck at the
// end of a lane as if into an underpass and come back up at its start; West St and the FDR's lanes are joined through
// the Battery Park Underpass, lane points well below ground). Cars queue behind the player standing or
// driving in their lane. Within HWY_NEAR_LOD m of the camera they use the full model with wheels and cast shadows,
// up to HWY_MID_LOD m a wheel-less body, further out a coarse ~250-triangle lofted proxy; beyond HWY_FAR_CULL m (or well behind
// the camera) they aren't drawn.
const HWY_DRIVER = { a: 1.6, b: 2.8, T: 1.3, s0: 3.0 };
const HWY_CAR_LEN = 4.6;
const HWY_NEAR_LOD = 170;
const HWY_MID_LOD = 450;
const HWY_FAR_CULL = 1600;
const HWY_RAMP = 32; // the dip at the lane ends: 2.4 m down over this many metres

function createHighwayTraffic(scene, lanes) {
  const group = new THREE.Group();
  group.name = 'HighwayTraffic';
  scene.add(group);
  if (!lanes?.length) return { group, update() {}, cars: [], lanes: [] }; // (Davos has none: no bodies built for it)
  const KINDS = ['taxi', 'sedan', 'hatch', 'suv', 'truck'];
  const PALETTES = {
    taxi: [0x15181c, 0xf1f2f3],
    sedan: [0xc3c7cb, 0x8e9399, 0x2f3338, 0x15181c, 0xf1f2f3, 0x1f2f4d, 0x8e1b1b],
    hatch: [0xc3c7cb, 0x5a5f66, 0x15181c, 0xf1f2f3, 0x2b3f63, 0xb22d23],
    suv: [0x15181c, 0xf1f2f3, 0x8e9399, 0x2f3338, 0x3c4a3e],
    truck: [0xf1f2f3, 0x8e9399, 0x1f2f4d, 0xffcc00, 0xb8451f]
  };
  let seed = 20240917;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // Lanes: arc length and heading at every centre-line vertex, bounds for the player test, cars every 24-74 m
  const cars = [];
  const counts = Object.fromEntries(KINDS.map((k) => [k, 0]));
  for (const lane of lanes) {
    const P = lane.pts;
    lane.cum = [0];
    for (let i = 1; i < P.length; i++) lane.cum.push(lane.cum[i - 1] + P[i].distanceTo(P[i - 1]));
    lane.len = lane.cum[P.length - 1];
    lane.yaw = P.map((p, i) => {
      const a = P[Math.max(0, i - 1)];
      const b = P[Math.min(P.length - 1, i + 1)];
      return Math.atan2(b.x - a.x, b.z - a.z);
    });
    lane.box = [Infinity, -Infinity, Infinity, -Infinity];
    for (const p of P) lane.box = [Math.min(lane.box[0], p.x), Math.max(lane.box[1], p.x), Math.min(lane.box[2], p.z), Math.max(lane.box[3], p.z)];
    lane.cars = [];
    for (let u = rand() * 30; u < lane.len - 12; u += 24 + rand() * 50) {
      const h = rand();
      const kind = h < 0.06 ? 'taxi' : h < 0.38 ? 'sedan' : h < 0.66 ? 'hatch' : h < 0.9 ? 'suv' : 'truck';
      const col = new THREE.Color(PALETTES[kind][Math.floor(rand() * PALETTES[kind].length)]);
      // (float32 values, so update() can tell whether an instance slot's paint changes by comparing with the buffer)
      const car = {
        lane, kind, u, v: lane.speed, acc: 0, seg: 0,
        placed: false, x: 0, y: -1000, z: 0, yaw: 0,
        col: [Math.fround(col.r), Math.fround(col.g), Math.fround(col.b)]
      };
      lane.cars.push(car);
      cars.push(car);
      counts[kind]++;
    }
  }

  // Per body type: [near (with wheels, casts shadows), mid (wheel-less), far (lofted proxy)] instanced meshes sharing
  // the traffic's cached car material (per-instance paintColor & carState)
  const meshes = {};
  for (const kind of KINDS) {
    const spec = BODY_SPECS[kind];
    const n = Math.max(1, counts[kind]);
    meshes[kind] = [0, 1, 2].map((lod) => {
      const geo = lod === 2 ? buildCarProxyGeometry(spec) : buildCarGeometry(spec, lod === 0);
      geo.setAttribute('paintColor', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3));
      geo.setAttribute('carState', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
      const mesh = new THREE.InstancedMesh(geo, createLoftedCarMaterial(spec), n);
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.castShadow = lod === 0;
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    });
  }

  // Night lamp flares: a soft glow on every head- and tail-lamp, at least a couple of pixels wide, so the highways read
  // as streams of white and red lights from across the river once the lamp geometry shrinks below a pixel.
  // (flareCol is rgb + an unused w: 3-component attributes get re-padded to 4 on every upload)
  const flarePos = new Float32Array(cars.length * 4 * 4); // x, y, z, size
  const flareCol = new Float32Array(cars.length * 4 * 4); // r, g, b, -
  const flareGeo = new THREE.PlaneGeometry(1, 1);
  flareGeo.setAttribute('flarePos', new THREE.InstancedBufferAttribute(flarePos, 4));
  flareGeo.setAttribute('flareCol', new THREE.InstancedBufferAttribute(flareCol, 4));
  const flares = new THREE.Mesh(flareGeo, createCarFlareMaterial());
  flares.name = 'HighwayLampFlares';
  flares.frustumCulled = false;
  flares.visible = false;
  flares.renderOrder = 2;
  group.add(flares);
  let flareCount = 0;

  // Clustered SpotLight pool for nearby highway cars (within 105 m)
  const HWY_SPOT_POOL = 28;
  const HWY_LIGHT_DIST = 105;
  const HWY_LIGHT_DIST_SQ = HWY_LIGHT_DIST * HWY_LIGHT_DIST;
  const hwyLightsGroup = new THREE.Group();
  hwyLightsGroup.name = 'HighwayClusteredLights';
  group.add(hwyLightsGroup);

  const hwySpotPool = [];
  for (let i = 0; i < HWY_SPOT_POOL; i++) {
    const spot = createVehicleHeadlight();
    spot.position.set(0, -1000, 0);
    spot.target.position.set(0, -1001, 0);
    hwyLightsGroup.add(spot, spot.target);
    hwySpotPool.push(spot);
  }
  const hwyLitCars = [];
  let hwyLitCount = 0;
  function addFlare(px, py, pz, size, r, g, b) {
    const o = flareCount * 4;
    flarePos[o] = px;
    flarePos[o + 1] = py;
    flarePos[o + 2] = pz;
    flarePos[o + 3] = size;
    const k = flareCount * 4;
    flareCol[k] = r;
    flareCol[k + 1] = g;
    flareCol[k + 2] = b;
    flareCount++;
  }
  const flareFacing = (f) => { const t = Math.min(1, Math.max(0, (f + 0.3) / 0.9)); return t * t * (3 - 2 * t); };

  const D = HWY_DRIVER;
  const brakeTerm = 2 * Math.sqrt(D.a * D.b);
  const ease = (x) => { const t = Math.min(1, Math.max(0, x / HWY_RAMP)); return t * t * (3 - 2 * t); };
  const easeSlope = (x) => { if (x <= 0 || x >= HWY_RAMP) return 0; const t = x / HWY_RAMP; return (6 * t * (1 - t)) / HWY_RAMP; };
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const pos = new THREE.Vector3();
  const ONE = new THREE.Vector3(1, 1, 1);
  const fwd = new THREE.Vector3();
  const dirtyPaint = new Set();
  const dirtyState = new Set();
  let updates = 0;
  // Flags the first n items of an attribute for upload (static usage: once per frame, not once per render pass)
  function flagRange(attr, n) {
    attr.clearUpdateRanges();
    attr.addUpdateRange(0, n * attr.itemSize);
    attr.needsUpdate = true;
  }

  // The player's arc position and speed along `lane` if they are in it (within 2 m of the centre line and near
  // its road height, not on its underground stretches), else null
  function playerInLane(lane, pl) {
    const [x0, x1, z0, z1] = lane.box;
    if (pl.x < x0 - 3 || pl.x > x1 + 3 || pl.z < z0 - 3 || pl.z > z1 + 3) return null;
    const P = lane.pts;
    for (let i = 0; i + 1 < P.length; i++) {
      if (P[i].y < -1 && P[i + 1].y < -1) continue;
      const ax = P[i].x, az = P[i].z;
      const sx = P[i + 1].x - ax, sz = P[i + 1].z - az;
      const horizontalLengthSq = sx * sx + sz * sz;
      if (horizontalLengthSq === 0) continue;
      const L = lane.cum[i + 1] - lane.cum[i];
      const t = ((pl.x - ax) * sx + (pl.z - az) * sz) / horizontalLengthSq;
      if (t < 0 || t > 1) continue;
      const y = P[i].y + (P[i + 1].y - P[i].y) * t;
      if (Math.abs(pl.y - y) >= 2.6) continue;
      if (Math.abs((pl.z - az) * sx - (pl.x - ax) * sz) / Math.sqrt(horizontalLengthSq) < 2.0) {
        // Convert horizontal progress to distance along the sloped lane, as with u above.
        return { u: lane.cum[i] + t * L, v: Math.max(0, ((pl.vx * sx + pl.vz * sz) / horizontalLengthSq) * L) };
      }
    }
    return null;
  }

  function update(dt, camera, entity, mode) {
    // 1. Car following (IDM) in every lane, the player counting as a leader
    const pl = entity && mode !== 'helicopter' ? {
      x: entity.position.x, y: entity.position.y, z: entity.position.z,
      vx: Math.sin(entity.heading || 0) * (entity.speed || 0) + (entity.vx || 0),
      vz: Math.cos(entity.heading || 0) * (entity.speed || 0) + (entity.vz || 0)
    } : null;
    for (const lane of lanes) {
      const list = lane.cars;
      const n = list.length;
      const pIn = pl ? playerInLane(lane, pl) : null;
      for (let k = 0; k < n; k++) {
        const c = list[k];
        let gap = Infinity;
        let dv = 0;
        if (n > 1) {
          const lead = list[(k + 1) % n];
          gap = lead.u - c.u;
          if (gap < 0) gap += lane.len;
          gap -= HWY_CAR_LEN;
          dv = c.v - lead.v;
        }
        if (pIn && pIn.u > c.u && pIn.u - c.u - HWY_CAR_LEN < gap) {
          gap = pIn.u - c.u - HWY_CAR_LEN;
          dv = c.v - pIn.v;
        }
        const sStar = D.s0 + Math.max(0, c.v * D.T + (c.v * dv) / brakeTerm);
        c.acc = Math.max(-9, D.a * (1 - (c.v / lane.speed) ** 4 - (sStar / Math.max(gap, 0.1)) ** 2));
      }
      for (const c of list) {
        c.v = Math.max(0, c.v + c.acc * dt);
        c.u += c.v * dt;
        if (c.u >= lane.len) {
          c.u -= lane.len;
          c.seg = 0;
        }
      }
    }

    // 2. Instances: LOD by distance, far cars well behind the camera skipped; lamp flares at dusk & night
    const cam = camera.position;
    camera.getWorldDirection(fwd);
    for (const kind of KINDS) for (const mesh of meshes[kind]) mesh.count = 0;
    const flaresOn = cityUniforms.uInteriorGlow.value > 0.65;
    const pxAt1m = (2 * Math.tan(((camera.fov || 55) * Math.PI) / 360)) / Math.max(360, window.innerHeight || 800);
    flareCount = 0;
    hwyLitCount = 0;
    for (const c of cars) {
      const lane = c.lane;
      const cum = lane.cum;
      while (c.seg < cum.length - 2 && cum[c.seg + 1] < c.u) c.seg++;
      const i = c.seg;
      const segLen = cum[i + 1] - cum[i];
      const t = Math.min(1, Math.max(0, (c.u - cum[i]) / segLen));
      const a = lane.pts[i];
      const b = lane.pts[i + 1];
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      const toEnd = lane.len - c.u;
      const dip = c.u < toEnd ? c.u : toEnd;
      const y = a.y + (b.y - a.y) * t - 2.4 * (1 - ease(dip));
      let dYaw = lane.yaw[i + 1] - lane.yaw[i];
      if (dYaw > Math.PI) dYaw -= Math.PI * 2;
      else if (dYaw < -Math.PI) dYaw += Math.PI * 2;
      const yaw = lane.yaw[i] + dYaw * t;
      // Keep the current world pose available to audio, including cars behind the camera.
      c.x = x;
      c.y = y;
      c.z = z;
      c.yaw = yaw;
      c.placed = true;
      const dx = x - cam.x;
      const dz = z - cam.z;
      const dy = y - cam.y;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > HWY_FAR_CULL * HWY_FAR_CULL) continue;
      const lod = d2 < HWY_NEAR_LOD * HWY_NEAR_LOD ? 0 : d2 < HWY_MID_LOD * HWY_MID_LOD ? 1 : 2;
      if (lod > 0 && dx * fwd.x + dz * fwd.z < -40) continue;
      if (y < -3.6) continue; // in the Battery Park Underpass, out of sight behind the portals' screens
      const slope = (b.y - a.y) / segLen + 2.4 * easeSlope(dip) * (c.u < toEnd ? 1 : -1);
      euler.set(-Math.atan(slope), yaw, 0);
      q.setFromEuler(euler);
      m4.compose(pos.set(x, y, z), q, ONE);
      const mesh = meshes[c.kind][lod];
      const slot = mesh.count++;
      m4.toArray(mesh.instanceMatrix.array, slot * 16);
      // Paint & brake lights change only when a slot changes hands or a car brakes: flagged for upload just then
      const attrs = mesh.geometry.attributes;
      const paint = attrs.paintColor.array;
      const o3 = slot * 3;
      if (paint[o3] !== c.col[0] || paint[o3 + 1] !== c.col[1] || paint[o3 + 2] !== c.col[2]) {
        paint.set(c.col, o3);
        dirtyPaint.add(mesh);
      }
      const brake = c.acc < -1.2 ? 1 : 0; // brake lights
      if (attrs.carState.array[slot * 4] !== brake) {
        attrs.carState.array[slot * 4] = brake;
        dirtyState.add(mesh);
      }

      if (d2 < HWY_LIGHT_DIST_SQ && dip > 1) {
        const d = Math.sqrt(d2);
        const forwardDot = dx * fwd.x + dz * fwd.z;
        const effDist = d + Math.max(0, 5.0 - forwardDot) * 3.2;
        if (effDist < HWY_LIGHT_DIST) {
          c._d2 = d2;
          c._effDist = effDist;
          c._mesh = mesh;
          c._slot = slot;
          c._brake = brake;
          hwyLitCars[hwyLitCount++] = c;
        }
      }

      // Flares (from 40 m out, full by 120 m): sprites just off the lamp faces, white at the front and red at the back,
      // brightest seen head-on / from behind, dimmed by haze
      if (!flaresOn || d2 < 1600 || dip < 1) continue;
      const d = Math.sqrt(d2);
      const sy = Math.sin(yaw);
      const cy = Math.cos(yaw);
      const facing = -(dx * sy + dz * cy) / d;
      const k = (Math.min(1, (d - 40) / 80) / (1 + (d / 2000) ** 2)) * ease(dip);
      const size = Math.max(0.6, d * pxAt1m * 3);
      const spec = BODY_SPECS[c.kind];
      for (let e = 0; e < 2; e++) {
        const front = e === 0;
        const w = k * (0.3 + 0.7 * flareFacing(front ? facing : -facing));
        const lz = front ? spec.zFront + 0.3 : spec.zRear - 0.3;
        const ly = y + (front ? spec.lamps[0] : spec.lamps[1]);
        for (let s = -1; s <= 1; s += 2) {
          const lx = s * spec.lampX[front ? 0 : 1];
          if (front) addFlare(x + lx * cy + lz * sy, ly, z - lx * sy + lz * cy, size, 4.4 * w, 4.1 * w, 3.6 * w);
          else addFlare(x + lx * cy + lz * sy, ly, z - lx * sy + lz * cy, size, 3.4 * w, 0.16 * w, 0.1 * w);
        }
      }
    }
    // Upload just the instances in use (the buffers hold every car of the kind), and nothing for empty meshes, which
    // are hidden too (an empty instanced mesh still costs a render object update in every pass). They stay visible
    // for the first couple of frames so that the shader precompile & warm-up frame (main.js) see all of them.
    const hideEmpty = ++updates > 2;
    for (const kind of KINDS) {
      for (const mesh of meshes[kind]) {
        const n = mesh.count;
        mesh.visible = n > 0 || !hideEmpty;
        if (n === 0) continue;
        flagRange(mesh.instanceMatrix, n);
        if (dirtyPaint.has(mesh)) flagRange(mesh.geometry.attributes.paintColor, n);
        if (dirtyState.has(mesh)) flagRange(mesh.geometry.attributes.carState, n);
      }
    }
    dirtyPaint.clear();
    dirtyState.clear();
    flares.visible = flareCount > 0;
    flares.count = flareCount;
    if (flareCount > 0) {
      flagRange(flareGeo.attributes.flarePos, flareCount);
      flagRange(flareGeo.attributes.flareCol, flareCount);
    }

    // Update clustered highway SpotLights (dual left/right beams for nearby cars)
    hwyLitCars.length = hwyLitCount;
    if (hwyLitCount > 1) {
      hwyLitCars.sort((a, b) => a._effDist - b._effDist);
    }
    const glow = cityUniforms && cityUniforms.uInteriorGlow ? cityUniforms.uInteriorGlow.value : 0.48;
    const beamScale = clamp((glow - 0.60) * 1.45, 0.0, 1.28);
    const maxHwyVeh = HWY_SPOT_POOL >> 1;
    const hwyCutoff = hwyLitCount > maxHwyVeh
      ? Math.min(HWY_LIGHT_DIST, hwyLitCars[maxHwyVeh]._effDist)
      : HWY_LIGHT_DIST;
    let spotUsed = 0;
    if (beamScale > 0.001) {
      for (let i = 0; i < hwyLitCount && spotUsed + 2 <= HWY_SPOT_POOL; i++) {
        const c = hwyLitCars[i];
        const t = clamp((hwyCutoff - c._effDist) / Math.max(1, hwyCutoff * 0.38), 0, 1);
        const fade = (t * t * (3 - 2 * t)) * ease(Math.min(c.u, c.lane.len - c.u));
        if (fade <= 0.001) continue;
        const spec = BODY_SPECS[c.kind];
        const baseInt = HEADLIGHTS.intensity * beamScale * fade * beamOnSnow();
        // Reuse the exact rendered transform, including the road slope and underpass dip.
        c._mesh.getMatrixAt(c._slot, m4);
        for (let side = -1; side <= 1; side += 2) {
          const spot = hwySpotPool[spotUsed++];
          placeVehicleHeadlight(spot, spec, side, m4);
          spot.intensity = baseInt;
        }
      }
    }
    for (let i = spotUsed; i < HWY_SPOT_POOL; i++) {
      const spot = hwySpotPool[i];
      spot.intensity = 0;
      spot.position.set(0, -1000, 0);
    }
  }

  return { group, update, cars, lanes };
}

export { createTrafficSystem, createHighwayTraffic };
