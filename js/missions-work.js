import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { groundHeight } from './terrain.js';
import { PersonCrowd, PersonRig, rollHairstyle } from './pedestrians.js';
import { DAVOS_DATA } from './davos-geodata.js';
import { TLM_TREES } from './tlm-trees-data.js';
import {
  BLOWER, stepBlower, chuteLanding, routePoint, projectRoute, augerTake,
  stepPicking,
  MUSHROOMS, createMushrooms, nearestMushroom,
  CRANE, CRANE_WING, craneNextText, createCraneSite, craneSurface, createCrane, stepCrane, stepCraneLoad, craneHookAction, craneNextMove, craneHook, craneTrolley, craneWind, swingOf,
  LOADER, TIP_SPOT, createLoaderRoute, createLoaderGrid, createLoaderTruck, stepLoaderTruck, stepChute, shedInBend, tipPose, stepTip, blowerHitsTruck, depositHeap, inRingXZ
} from './missions-data-work.js';
import { VEHICLES, holdButton, bindHold, holdKey, holding, createToast, particles, lump, GridMesh } from './missions-kit.js';
import { workSeat } from './cockpit-specs.js';
import { inFlatRing as inRing } from './ring.js';
import { paintPlate, onPlateArms } from './plates.js';
import { msg } from './messages.js';

// js/missions-work.js
// The runtime of the eight work missions (js/missions-data-work.js has their definitions and the pure logic; js/missions.js
// takes WORK_FEATURES into its FEATURES):
//   workVehicle   — the player's car (js/controllers.js `car`, its physics) wears the mission's vehicle: the snow
//                   blower, the front mower (js/lawn-mower.js), the refuse truck (js/refuse-truck.js) ..., with its own
//                   handling (car.drive), size (car.dims) and chase camera; the VW T3 hidden meanwhile, all of it given
//                   back at the end (as the patrol car of js/missions.js policeCar).
//   mushrooms     — the mushrooms in the forest (four instanced meshes, only those within ~32 m drawn).
//   towerCrane    — the crane at the Hotel Derby (merged boxes under one material), its new wing and site, the rope, the
//                   loads, the marks and the crew; the keys drive the crane once the walker has reached the ladder, the
//                   camera behind the load or in the cab (V).
//   snowLoad      — the Bündastrasse's snow map once more, the tipper alongside with its bed filling, the swap into it, the
//                   load tipped at the Davosersee.
// Everything is built for the run and goes with its group (js/missions.js disposes it); the maps are plain arrays.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrapPi = (a) => { a %= Math.PI * 2; if (a > Math.PI) a -= Math.PI * 2; else if (a < -Math.PI) a += Math.PI * 2; return a; };
const hash = (i) => { let x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);
const mat = (color, o = {}) => new THREE.MeshStandardNodeMaterial({ color, roughness: 0.75, ...o });

/** Copies a fresh grid's values into the run's (a restart) */
function resetGrid(g, fresh) {
  g.h.set(fresh.h); g.mask.set(fresh.mask); g.dir.set(fresh.dir);
  g.dirty = { i0: 0, i1: g.cols - 1, j0: 0, j1: g.rows - 1 };
}

const SNOW = new THREE.Color(0.93, 0.94, 0.97), ASPHALT = new THREE.Color(0.13, 0.135, 0.145);

// =====================================================================================================================
// 2.-4. The work vehicles on the player's car
function wheel(r, w, colour = 0x1d1e20) {
  const g = new THREE.Group();
  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 16).rotateZ(Math.PI / 2), mat(colour, { roughness: 0.9 }));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.5, w + 0.02, 10).rotateZ(Math.PI / 2), mat(0xb8b8b0, { roughness: 0.4, metalness: 0.5 }));
  tyre.castShadow = true;
  g.add(tyre, hub);
  return g;
}

// --- The rotary snow blower --------------------------------------------------------------------------------------------
// Modelled after a compact municipal Schneeschleuder (a Zaugg SF head on a Rolba / Boschung-like carrier): a short
// four-wheeled carrier with its visibility cab over the front axle and the engine behind, and the milling head bolted
// to the nose — side plates with skids, the cutting edge on the ground, the two counter-wound auger ribbons feeding the
// impeller in the middle and the chute turning on top of the housing.
// Built from boxes and cylinders, merged per paint into ~8 meshes (the wheels, the auger, the impeller and the chute
// stay apart because they turn).
const BLOWER_PAINT = {
  orange: { c: 0xf07d1a, o: { roughness: 0.5, metalness: 0.15 } },
  shade: { c: 0xc4620e, o: { roughness: 0.55, metalness: 0.15 } }, // the head and the frame, a shade darker
  dark: { c: 0x2a2b2e, o: { roughness: 0.7 } },
  steel: { c: 0x9aa0a6, o: { roughness: 0.35, metalness: 0.7 } },
  white: { c: 0xe9e9e4, o: { roughness: 0.6 } },
  red: { c: 0xb3121b, o: { roughness: 0.6 } },
  lamp: { c: 0xfff3d0, o: { emissive: 0xffe7a8, emissiveIntensity: 0.8, roughness: 0.3 } },
  amber: { c: 0xffb300, o: { emissive: 0xff8f00, emissiveIntensity: 0.7, roughness: 0.3 } },
  tail: { c: 0x8e1b16, o: { emissive: 0x6a0f0c, emissiveIntensity: 0.5, roughness: 0.4 } }
};
/** Collects geometries per paint and merges each bin into one mesh */
function paintBins() {
  const bins = new Map();
  return {
    add(key, ...geos) { const b = bins.get(key) || bins.set(key, []).get(key); b.push(...geos); return this; },
    meshes() {
      const out = [];
      for (const [key, geos] of bins) {
        const spec = BLOWER_PAINT[key];
        const m = new THREE.Mesh(mergeGeometries(geos), key === 'glass'
          ? mat(0x35485c, { roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.62 }) // (the driver shows through)
          : mat(spec.c, spec.o));
        m.castShadow = true; m.receiveShadow = true;
        for (const g of geos) g.dispose();
        out.push(m);
      }
      return out;
    }
  };
}
const gbox = (w, h, l, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, l).translate(x, y, z);
/** A cylinder along `axis` ('x' | 'y' | 'z'), its middle at (x, y, z) */
const gcyl = (r, len, axis, x, y, z, seg = 12, open = false, t0 = 0, t1 = Math.PI * 2) => {
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, open, t0, t1);
  if (axis === 'x') g.rotateZ(Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2);
  return g.translate(x, y, z);
};
/** One ribbon of the auger: a band along a helix about the x axis, x0 → x1, `hand` its winding */
function augerRibbon(x0, x1, radius, turns, hand) {
  const pts = Array.from({ length: 33 }, (_, i) => {
    const t = i / 32, a = hand * turns * Math.PI * 2 * t;
    return new THREE.Vector3(x0 + (x1 - x0) * t, Math.sin(a) * radius, Math.cos(a) * radius);
  });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 56, 0.05, 4, false);
}

function buildBlowerModel() {
  const g = new THREE.Group();
  g.name = 'SnowBlower';
  const P = paintBins();
  const AH = BLOWER.ahead, HW = BLOWER.workHalf; // the head's centre ahead of the carrier, its half width

  // --- the carrier: the chassis, the cab over the front axle, the engine behind ---
  P.add('dark', gbox(2.1, 0.34, 3.7, 0, 0.62, -0.35)); // the chassis frame
  P.add('orange', gbox(2.15, 0.5, 1.7, 0, 1.0, 0.3)); // the sill under the cab
  P.add('orange', gbox(2.05, 1.2, 1.75, 0, 1.4, -1.3)); // the engine hood behind the cab
  P.add('shade', gbox(2.1, 0.12, 1.8, 0, 2.05, -1.3)); // its lid
  for (const x of [1.04, -1.04]) for (const dz of [-0.45, -0.95, -1.45]) P.add('dark', gbox(0.04, 0.6, 0.12, x, 1.4, dz + 0.15)); // the louvres
  P.add('dark', gbox(2.12, 0.14, 1.6, 0, 0.88, -1.3)); // the skirt under the engine
  P.add('dark', gbox(1.5, 0.5, 0.06, 0, 1.5, -2.19)); // the radiator grille behind
  for (let i = 0; i < 5; i++) P.add('steel', gbox(1.4, 0.04, 0.03, 0, 1.3 + i * 0.1, -2.23));
  P.add('dark', gbox(0.22, 0.16, 0.1, 0, 2.0, -2.19)); P.add('lamp', gcyl(0.06, 0.04, 'z', 0, 2.0, -2.26, 10)); // the lamp over it
  P.add('steel', gcyl(0.075, 1.5, 'y', 0.88, 2.55, -0.35, 8)); // the exhaust stack
  P.add('dark', gcyl(0.1, 0.18, 'y', 0.88, 3.35, -0.35, 8));
  // the cab: a frame of posts with the glass between, the roof over it
  P.add('orange', gbox(1.8, 0.45, 1.75, 0, 1.52, 0.3)); // the cab's lower panel
  for (const x of [0.87, -0.87]) for (const z of [1.09, -0.53]) P.add('shade', gbox(0.1, 1.05, 0.1, x, 2.27, z));
  P.add('shade', gbox(1.9, 0.14, 1.95, 0, 2.86, 0.28)); // the roof
  P.add('dark', gbox(1.84, 0.06, 1.88, 0, 2.77, 0.28));
  for (const [w, h, l, x, y, z] of [[1.66, 1.0, 0.05, 0, 2.27, 1.1], [1.66, 1.0, 0.05, 0, 2.27, -0.54], [0.05, 1.0, 1.5, 0.87, 2.27, 0.28], [0.05, 1.0, 1.5, -0.87, 2.27, 0.28]]) P.add('glass', gbox(w, h, l, x, y, z));
  P.add('dark', gbox(0.5, 0.1, 0.45, 0, 1.79, 0.05), gbox(0.5, 0.5, 0.1, 0, 2.03, -0.17)); // the driver's seat
  P.add('dark', gcyl(0.03, 0.3, 'y', 0, 2.0, 0.6, 6)); // the steering column
  P.add('dark', new THREE.TorusGeometry(0.17, 0.025, 5, 14).rotateX(Math.PI / 2 - 0.35).translate(0, 2.16, 0.68));
  for (const x of [0.91, -0.91]) { // the door: its seam, the handle and the grab rail beside it
    P.add('dark', gbox(0.04, 1.4, 0.05, x, 2.1, -0.38), gbox(0.04, 0.05, 1.3, x, 1.42, 0.22), gbox(0.05, 0.1, 0.22, x, 2.0, -0.2));
    P.add('steel', gcyl(0.03, 1.2, 'y', x, 1.75, -0.48, 6));
  }
  for (const x of [0.92, -0.92]) { // the mirrors on their arms, the step under the door
    P.add('dark', gcyl(0.025, 0.42, 'x', x + Math.sign(x) * 0.21, 2.62, 1.0, 6), gbox(0.06, 0.34, 0.2, x + Math.sign(x) * 0.42, 2.44, 1.0));
    P.add('steel', gbox(0.4, 0.05, 0.42, x + Math.sign(x) * 0.14, 0.9, 0.35));
  }
  // the lamps: the headlamps in the cab's panel, the beacons and the work lamps on the roof, the tail lamps behind
  for (const x of [0.6, -0.6]) { P.add('dark', gbox(0.26, 0.2, 0.14, x, 1.52, 1.14)); P.add('lamp', gcyl(0.075, 0.05, 'z', x, 1.52, 1.21, 10)); }
  for (const x of [0.62, -0.62]) { P.add('dark', gcyl(0.12, 0.05, 'y', x, 2.95, 1.0, 10)); P.add('amber', gcyl(0.1, 0.16, 'y', x, 3.05, 1.0, 10)); }
  for (const x of [0.62, -0.62]) { P.add('dark', gbox(0.3, 0.16, 0.12, x, 2.98, 1.3)); P.add('lamp', gbox(0.24, 0.1, 0.04, x, 2.98, 1.37)); }
  for (const x of [0.85, -0.85]) P.add('tail', gbox(0.18, 0.3, 0.06, x, 1.35, -2.21));
  // the rear: the warning chevrons and the tow hitch
  for (let i = 0; i < 7; i++) P.add(i % 2 ? 'white' : 'red', gbox(0.27, 0.42, 0.06, -0.81 + i * 0.27, 0.95, -2.21));
  P.add('dark', gbox(0.22, 0.22, 0.3, 0, 0.6, -2.3), gbox(1.9, 0.18, 0.12, 0, 0.42, -2.25));

  // --- the head: the lift frame, the housing, the cutting edge, the skids ---
  for (const x of [0.62, -0.62]) P.add('dark', gbox(0.14, 0.2, 1.0, x, 0.62, AH - 1.0));
  for (const x of [0.5, -0.5]) P.add('steel', gcyl(0.06, 0.8, 'z', x, 1.1, AH - 0.95, 8)); // the lift rams
  P.add('shade', gbox(HW * 2, 1.3, 0.1, 0, 0.75, AH - 0.45)); // the back plate
  P.add('shade', gbox(HW * 2, 0.12, 0.95, 0, 1.34, AH - 0.02)); // the top deck
  P.add('shade', gbox(HW * 2, 0.1, 0.16, 0, 1.3, AH + 0.42)); // the front rail
  for (const x of [HW - 0.05, -(HW - 0.05)]) {
    P.add('shade', gbox(0.1, 1.3, 0.95, x, 0.75, AH - 0.02));
    P.add('dark', gbox(0.16, 0.22, 0.6, x, 0.18, AH - 0.15)); // the skid
    for (let i = 0; i < 4; i++) P.add(i % 2 ? 'white' : 'red', gbox(0.11, 0.24, 0.22, x + Math.sign(x) * 0.06, 1.0 - i * 0.24, AH - 0.02)); // the chevrons on the plate
  }
  P.add('dark', gbox(HW * 2 - 0.2, 1.15, 0.06, 0, 0.73, AH - 0.37)); // the mouth's dark inside behind the auger
  P.add('shade', gbox(HW * 2, 0.1, 0.3, 0, 1.26, AH + 0.33)); // the deck's lip over the mouth
  P.add('dark', gbox(HW * 2, 0.14, 0.5, 0, 0.07, AH + 0.12)); // the cutting edge on the ground
  P.add('steel', gcyl(0.62, 0.5, 'z', 0, 0.78, AH - 0.68, 16)); // the impeller's scroll housing behind the middle
  for (const x of [1.12, -1.12]) { // the work lamps on the deck, on their brackets
    P.add('shade', gbox(0.1, 0.2, 0.1, x, 1.46, AH - 0.05));
    P.add('dark', gbox(0.2, 0.18, 0.12, x, 1.58, AH + 0.02));
    P.add('lamp', gcyl(0.06, 0.04, 'z', x, 1.58, AH + 0.09, 10));
  }

  for (const m of P.meshes()) g.add(m);

  // the auger: two ribbons wound against each other on one shaft, feeding the middle
  const auger = new THREE.Group();
  auger.position.set(0, 0.74, AH + 0.02);
  const augerMat = mat(0x8d949b, { metalness: 0.65, roughness: 0.35 });
  const ribbons = [augerRibbon(-(HW - 0.1), -0.2, 0.46, 1.35, 1), augerRibbon(HW - 0.1, 0.2, 0.46, 1.35, 1)];
  const spokes = [];
  for (let i = 0; i < 8; i++) { // the flighting's supports from the shaft out to the ribbon
    const side = i < 4 ? -1 : 1, t = (i % 4) / 3, a = 1.35 * Math.PI * 2 * t;
    spokes.push(gbox(0.08, 0.46, 0.05, side * (HW - 0.1 - t * (HW - 0.3)), 0.23, 0).rotateX(-a + Math.PI / 2).translate(0, 0, 0));
  }
  const augerMesh = new THREE.Mesh(mergeGeometries([...ribbons, ...spokes, gcyl(0.1, HW * 2 - 0.2, 'x', 0, 0, 0, 10)]), augerMat);
  augerMesh.castShadow = true;
  auger.add(augerMesh);
  g.add(auger);
  // the impeller inside the housing: four paddles on the fan's disc, turning about z
  const impeller = new THREE.Group();
  impeller.position.set(0, 0.78, AH - 0.62);
  const blades = [gcyl(0.14, 0.26, 'z', 0, 0, 0, 10)];
  for (let i = 0; i < 4; i++) blades.push(gbox(0.09, 0.62, 0.24, 0, 0.33, 0).rotateZ((i * Math.PI) / 2));
  const impMesh = new THREE.Mesh(mergeGeometries(blades), mat(0x74797f, { metalness: 0.6, roughness: 0.4 }));
  impeller.add(impMesh);
  g.add(impeller);
  // the chute on the housing: the turn ring, the tube, the deflector hood over its mouth
  const chute = new THREE.Group();
  chute.position.set(0, 1.4, AH - 0.62);
  const TOP = 1.15, BEND = 0.5, TUBE = 0.24; // the tube up to TOP, then a quarter bend of BEND out to the side
  const chuteParts = new THREE.Mesh(mergeGeometries([
    gcyl(0.36, 0.12, 'y', 0, 0.02, 0, 14), // the turn ring on the housing
    new THREE.CylinderGeometry(TUBE, TUBE + 0.06, TOP - 0.08, 14).translate(0, (TOP + 0.08) / 2, 0),
    new THREE.TorusGeometry(BEND, TUBE, 8, 12, Math.PI / 2).rotateZ(Math.PI / 2).translate(BEND, TOP, 0)
  ]), mat(BLOWER_PAINT.shade.c, BLOWER_PAINT.shade.o));
  chuteParts.castShadow = true;
  // the deflector at the mouth: the flared ring and the plate leaning over it, both to the throwing side
  const hood = new THREE.Mesh(
    mergeGeometries([
      gcyl(TUBE + 0.04, 0.3, 'x', BEND + 0.16, TOP + BEND, 0, 12, true),
      new THREE.BoxGeometry(0.4, 0.05, 0.56).rotateZ(-0.45).translate(BEND + 0.26, TOP + BEND + 0.24, 0)
    ]), mat(BLOWER_PAINT.dark.c, { ...BLOWER_PAINT.dark.o, side: THREE.DoubleSide })
  );
  chute.add(chuteParts, hood);
  g.add(chute);

  const wheels = [];
  for (const [x, z] of [[1.04, 0.75], [-1.04, 0.75], [1.04, -1.35], [-1.04, -1.35]]) {
    const w = wheel(0.56, 0.44);
    w.position.set(x, 0.56, z);
    g.add(w);
    wheels.push({ mesh: w, r: 0.56, front: z > 0 });
  }
  return {
    group: g, wheels, auger, impeller, chute,
    drive: { speed: 6.5, reverseSpeed: 2.6, acceleration: 1.7, powerSpeed: 0, rolling: 0.45, drag: 0, coast: 1.4, brake: 5, wheelbase: 1.9, grip: 6.5, cornering: 5.5 },
    dims: { halfW: 1.25, halfL: 2.65, top: 3.15, mass: 4800 }, chase: [9.5, 3.6], label: 'Snow blower',
    seat: { seat: new THREE.Vector3(0, 1.86, 0.03), bars: new THREE.Vector3(0, 2.16, 0.66), gripHalf: 0.17, bracket: new THREE.Vector3(0, 1.62, 0.78), crankLength: 0, pedalHalf: 0.14, lean: 0.08 }
  };
}

/** The ride-on mower: a low body, the seat, the steering wheel, the cutting deck under its middle */
VEHICLES.blower = buildBlowerModel;

const workVehicle = {
  setup(run) {
    const cm = run.hooks.controllerManager, car = cm.entities.car;
    const v = run.vehicle = VEHICLES[run.def.vehicle]();
    run.group.add(v.group);
    const saved = { visible: car.mesh.visible, drive: car.drive, dims: car.dims, chaseDistance: car.chaseDistance, chaseHeight: car.chaseHeight, label: car.label, pov: car.pov, cockpit: car.cockpit, povHide: car.povHide };
    // (the 'pov' camera, js/cameras.js and js/cockpit.js: the driver's seat in this model, with its cab's interior or a
    // small instrument where it has one, else a camera over its nose — js/cockpit-specs.js workSeat; the seat of the
    // body the car wore before would sit somewhere in this one's sheet metal)
    car.cockpitView?.release();
    Object.assign(car, { drive: v.drive, dims: v.dims, chaseDistance: v.chase[0], chaseHeight: v.chase[1], label: v.label }, workSeat(run.def.vehicle, v));
    car.mesh.visible = false;
    run.cleanups.push(() => {
      car.cockpitView?.release(); // (the interior hangs on the model that goes now)
      Object.assign(car, { drive: saved.drive, dims: saved.dims, chaseDistance: saved.chaseDistance, chaseHeight: saved.chaseHeight, label: saved.label, pov: saved.pov, cockpit: saved.cockpit, povHide: saved.povHide });
      car.mesh.visible = saved.visible;
    });
    if (v.lightSpec && car.headLights?.length) {
      // the car's two headlamp spots shine from the vehicle's lamps (the hidden van's would stay dark): they hang on its
      // model for the run, placed by js/controllers.js updateVehicleLights from car.lightSpec
      const home = car.headLights[0].parent, spec = car.lightSpec;
      for (const spot of car.headLights) v.group.add(spot, spot.target);
      car.lightSpec = v.lightSpec;
      car._highBeam = undefined;
      run.cleanups.push(() => {
        for (const spot of car.headLights) home.add(spot, spot.target);
        car.lightSpec = spec;
        car._highBeam = undefined;
      });
    }
    if (v.seat && !v.ownDriver) { // (ownDriver: the mission seats somebody itself, js/missions-mowing.js)
      // the driver on the open seat (the mower)
      const crowd = new PersonCrowd(1, { farDistance: 1e9 });
      for (const m of crowd.meshes) run.group.add(m);
      v.driver = { crowd, rig: new PersonRig({ seed: 0.2718, girth: 1.05, hair: 0.3 }) };
    }
  },
  reset(run) {
    const car = run.hooks.controllerManager.entities.car;
    car.speed = 0; car.vx = 0; car.vz = 0; car.angularVel = 0;
    car.mesh.visible = false;
    workVehicle.follow(run, 0, run.hooks.controllerManager);
  },
  after(run, ctx, dt, cm) { workVehicle.follow(run, dt, cm); },
  follow(run, dt, cm) {
    const car = cm.entities.car, v = run.vehicle, g = v.group;
    car.mesh.visible = false;
    g.position.copy(car.tip?.a ? car.mesh.position : car.position); // (tipped over: about its outer wheels)
    if (car.chassisPivot) g.position.y += car.chassisPivot.position.y;
    // (the pitch and the roll of the car's sprung chassis, js/controllers.js; the slope from the mesh's own tilt)
    g.rotation.set((car.mesh.rotation.x || 0) + (car.chassisPivot?.rotation.x || 0), car.heading, (car.mesh.rotation.z || 0) + (car.chassisPivot?.rotation.z || 0), 'YXZ');
    for (const w of v.wheels) {
      w.mesh.rotation.order = 'YXZ'; // (steer first, then roll about the steered axle)
      w.mesh.rotation.x += ((car.speed || 0) * dt) / w.r;
      // (a rear-steered machine, drive.rearSteer — the ice resurfacer: the rear wheels turn, against the steer)
      if (car.drive?.rearSteer ? !w.front : w.front) w.mesh.rotation.y = (car.drive?.rearSteer ? -1 : 1) * (car.steerAngle || 0);
    }
    v.animate?.(cm, car, dt); // (its own moving parts and lamps: the quad's bars and lenses, js/missions-rural.js)
    v.pose?.(g, car, dt); // (a vehicle's own body motion over the physics: the quad of js/missions-rural.js)
    g.updateMatrixWorld(true);
    if (v.driver) {
      v.driver.rig.ride(g, 0, v.seat);
      v.driver.crowd.begin();
      if (!car.cockpitShown) v.driver.crowd.add(v.driver.rig, 0); // (not round the 'pov' camera's eye: js/cockpit.js)
      v.driver.crowd.end();
    }
  }
};

// =====================================================================================================================
// 6. The mushrooms
let MUSHROOM_SITES = null; // (where they stand: the forest test over swissTLM3D is done once)
function forestTest() {
  const f = MUSHROOMS.field;
  const areas = (TLM_TREES?.areas || []).filter((a) => a.kind === 'forest' && a.rings[0].some((v, i) => i % 2 === 0 && v > f.x0 - 600 && v < f.x1 + 600 && a.rings[0][i + 1] > f.z0 - 600 && a.rings[0][i + 1] < f.z1 + 600));
  return (x, z) => areas.some((a) => { let c = false; for (const r of a.rings) if (inRing(r, x, z)) c = !c; return c; });
}
function flyAgaricTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#d0201a'; x.fillRect(0, 0, 128, 128);
  x.fillStyle = '#f6f2e8';
  for (let i = 0; i < 26; i++) { x.beginPath(); x.arc(hash(i) * 128, 10 + hash(i + 40) * 64, 3 + hash(i + 9) * 4, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = '#f1ead8'; x.fillRect(0, 96, 128, 32); // (the gills under the cap)
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const MUSH_LOOK = {
  porcini: { cap: 0x6e4220, stem: 0xe8dcc0, stemW: 1.45, shape: 'bolete' },
  bitter: { cap: 0x8a6438, stem: 0xa98a62, stemW: 1.3, shape: 'bolete' },
  chanterelle: { cap: 0xf0b622, stem: 0xf0b622, stemW: 0.7, shape: 'funnel' },
  falseChanterelle: { cap: 0xe9731a, stem: 0xd86a18, stemW: 0.55, shape: 'funnel' },
  flyAgaric: { cap: 0xffffff, stem: 0xf4f0e2, stemW: 1, shape: 'agaric' }
};
const MUSH_SCALE = 1.7; // (bigger than life: they have to be found on a screen)
const DRAW_RADIUS = 32;

const mushrooms = {
  setup(run) {
    MUSHROOM_SITES ||= createMushrooms(forestTest());
    const n = MUSHROOM_SITES.length;
    const capGeo = new THREE.SphereGeometry(0.075, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1).translate(0, 0.09, 0);
    const funnelGeo = mergeGeometries([0, 1, 2].map((i) => new THREE.CylinderGeometry(0.045, 0.012, 0.075, 10, 1, false).translate(Math.cos(i * 2.1) * 0.06 * (i ? 1 : 0), 0.04, Math.sin(i * 2.1) * 0.06 * (i ? 1 : 0)).scale(1, 1 - i * 0.15, 1)));
    const stemGeo = new THREE.CylinderGeometry(0.022, 0.03, 0.1, 8).translate(0, 0.05, 0);
    const meshes = {
      stem: new THREE.InstancedMesh(stemGeo, mat(0xffffff, { roughness: 0.8 }), n),
      bolete: new THREE.InstancedMesh(capGeo, mat(0xffffff, { roughness: 0.6 }), n),
      funnel: new THREE.InstancedMesh(funnelGeo, mat(0xffffff, { roughness: 0.7 }), n),
      agaric: new THREE.InstancedMesh(capGeo.clone().scale(1.35, 1.1, 1.35), new THREE.MeshStandardNodeMaterial({ map: flyAgaricTexture(), roughness: 0.5 }), n)
    };
    for (const key of ['stem', 'bolete', 'funnel']) meshes[key].setColorAt(0, _c.set(0xffffff)); // (the colour attribute from the start: the pipeline is built with it)
    for (const m of Object.values(meshes)) { m.count = 0; m.castShadow = true; m.frustumCulled = false; run.group.add(run.storage(m)); }
    // (the colours once: per-instance colour index = the slot of the drawn list, so they are set as drawn)
    run.work = { meshes, toast: createToast(run), keyHold: false, touchHold: false, drawT: 1, drawnAt: null };
    bindHold(run);
    holdButton(run, 'Pick', { icon: 'i-hand' });
  },
  reset(run) {
    const w = run.work;
    run.state.items = MUSHROOM_SITES.map((m) => ({ ...m, picked: false, y: groundHeight(m.x, m.z) }));
    w.drawT = 1; w.drawnAt = null;
    w.keyHold = w.touchHold = false;
    w.toast.hide();
  },
  key(run, e) { holdKey(run, e); },
  /** The mushrooms within DRAW_RADIUS of (x, z) into the instanced meshes */
  draw(run, x, z) {
    const w = run.work, M = w.meshes, items = run.state.items;
    const counts = { stem: 0, bolete: 0, funnel: 0, agaric: 0 };
    for (const m of items) {
      if (m.picked || Math.abs(m.x - x) > DRAW_RADIUS || Math.abs(m.z - z) > DRAW_RADIUS) continue;
      const L = MUSH_LOOK[m.kind], s = m.size * MUSH_SCALE;
      _q.setFromAxisAngle(UP, m.yaw);
      const add = (key, sx, sy, colour) => {
        const mesh = M[key], k = counts[key]++;
        mesh.setMatrixAt(k, _m.compose(_p.set(m.x, m.y - 0.01, m.z), _q, _s.set(s * sx, s * sy, s * sx)));
        if (colour != null) mesh.setColorAt(k, _c.set(colour));
      };
      if (L.shape === 'funnel') add('funnel', 1, 1, L.cap);
      else {
        add('stem', L.stemW, L.shape === 'agaric' ? 1.5 : 1, L.stem);
        if (L.shape === 'agaric') add('agaric', 1, 1, null); else add('bolete', L.stemW * 0.85, 1, L.cap);
      }
    }
    for (const [key, mesh] of Object.entries(M)) {
      mesh.count = counts[key];
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    w.drawnAt = { x, z };
  },
  update(run, ctx, dt, cm) {
    const w = run.work, st = run.state;
    if (!st.items) return;
    const live = run.phase === 'ready' || run.phase === 'running';
    let picked = false;
    if (live && ctx.mode === 'person' && run.index === 0) {
      const m = nearestMushroom(st.items, ctx.x, ctx.z, MUSHROOMS.reach);
      if (stepPicking(st, m, holding(run), dt, MUSHROOMS.pickS) === 'done') {
        m.picked = true;
        st.basket.push(m.kind);
        picked = true;
        w.keyHold = false;
        w.toast.show(msg('Into the basket ({n}/{of})', 'In den Korb ({n}/{of})', { n: st.basket.length, of: MUSHROOMS.basket }), '#f3d9a4', 1.1);
      }
    } else st.picking = null;
    // (redrawn when the player has moved a few metres, or one was picked)
    w.drawT += dt;
    const moved = !w.drawnAt || Math.hypot(ctx.x - w.drawnAt.x, ctx.z - w.drawnAt.z) > 4;
    if (picked || (moved && w.drawT > 0.3)) { w.drawT = 0; mushrooms.draw(run, ctx.x, ctx.z); }
    w.toast.update(dt);
  }
};

// =====================================================================================================================
// 7. The tower crane at the Hotel Derby. Everything static is one merged mesh of boxes with vertex colours under one material;
// the slewing part, the trolley, the hook and each load are one merged mesh more.
function boxBatch() {
  const parts = [], c = new THREE.Color(), m4 = new THREE.Matrix4(), from = new THREE.Vector3(), to = new THREE.Vector3();
  const tint = (g, colour) => {
    c.set(colour);
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    g.deleteAttribute('uv');
    parts.push(g);
  };
  return {
    /** A box w × h × l round (x, y, z) */
    add(w, h, l, colour, x = 0, y = 0, z = 0, yaw = 0) { const g = new THREE.BoxGeometry(w, h, l); if (yaw) g.rotateY(yaw); g.translate(x, y, z); tint(g, colour); return this; },
    /** A square bar t thick from a to b ([x, y, z]) */
    bar(a, b, t, colour) {
      from.set(a[0], a[1], a[2]); to.set(b[0], b[1], b[2]);
      const g = new THREE.BoxGeometry(t, t, from.distanceTo(to));
      g.applyMatrix4(m4.lookAt(to, from, Math.abs(to.x - from.x) + Math.abs(to.z - from.z) < 1e-4 ? _s.set(1, 0, 0) : UP));
      g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      tint(g, colour);
      return this;
    },
    geo(g, colour) { tint(g, colour); return this; },
    mesh(material, name) {
      const m = new THREE.Mesh(mergeGeometries(parts), material);
      for (const p of parts) p.dispose();
      parts.length = 0;
      m.name = name;
      m.castShadow = true; m.receiveShadow = true;
      return m;
    }
  };
}

const YELLOW = 0xf2b705, CONCRETE = 0xa5a7a3, STEEL = 0x55595e, RUST = 0x8a4a2c, TIMBER = 0xb08a54;

/** The mast in the world's frame: four corner posts, a diagonal a panel */
function addMast(B, x, z, y0, y1, half) {
  const c = [[-half, -half], [half, -half], [half, half], [-half, half]];
  for (const [a, b] of c) B.bar([x + a, y0, z + b], [x + a, y1, z + b], 0.22, YELLOW);
  const panel = 3;
  for (let y = y0, i = 0; y < y1 - 0.1; y += panel, i++) {
    const top = Math.min(y1, y + panel);
    for (let k = 0; k < 4; k++) {
      const [a, b] = c[k], [d, e] = c[(k + 1) % 4];
      B.bar([x + a, top, z + b], [x + d, top, z + e], 0.1, YELLOW);
      if (i % 2) B.bar([x + a, y, z + b], [x + d, top, z + e], 0.08, YELLOW); else B.bar([x + d, y, z + e], [x + a, top, z + b], 0.08, YELLOW);
    }
  }
}

/** The slewing part, its origin the mast's top, +z along the jib: the jib, the counter-jib with its ballast, the cab, the A-frame */
function buildSlewing(material) {
  const B = boxBatch(), L = CRANE.rMax + 2, back = 14;
  // the jib: a triangle of chords, a brace every 3 m
  const cz = (z) => [[-0.55, 0, z], [0.55, 0, z], [0, 1.1, z]];
  for (let k = 0; k < 3; k++) B.bar(cz(0)[k], cz(L)[k], 0.14, YELLOW);
  for (let z = 0; z < L - 0.1; z += 3) {
    const a = cz(z), b = cz(Math.min(L, z + 3));
    B.bar(a[0], b[1], 0.07, YELLOW).bar(a[1], b[2], 0.07, YELLOW).bar(a[2], b[0], 0.07, YELLOW).bar(a[0], a[1], 0.07, YELLOW);
  }
  // the counter-jib and its ballast
  B.add(1.2, 0.3, back, YELLOW, 0, 0.1, -back / 2);
  B.add(2, 2.2, 2.6, CONCRETE, 0, -1.1, -back + 1.4);
  B.add(1.1, 1, 1.4, STEEL, 0, 0.75, -back * 0.45);
  // the A-frame and its stays
  B.bar([-0.8, 0, 0], [0, 6, 0], 0.18, YELLOW).bar([0.8, 0, 0], [0, 6, 0], 0.18, YELLOW);
  B.bar([0, 6, 0], [0, 1.1, 26], 0.05, STEEL).bar([0, 6, 0], [0, 0.3, -back + 1], 0.05, STEEL);
  // the slewing ring and the cab under the jib's root
  B.add(2.6, 0.6, 2.6, STEEL, 0, -0.45, 0);
  B.add(1.5, 2, 2, 0xf4f1e6, 1.5, -1.5, 1.1);
  B.add(1.4, 1.1, 0.06, 0x24323f, 1.5, -1.2, 2.11);
  B.add(0.06, 1, 1.5, 0x24323f, 2.26, -1.2, 1.2);
  B.add(0.06, 1, 1.5, 0x24323f, 0.74, -1.2, 1.2);
  return B.mesh(material, 'CraneSlewing');
}

/** The new wing with its terraces, the scaffold, the site round it; `site`: js/missions-data-work.js createCraneSite */
function buildCraneSite(material, site) {
  const B = boxBatch(), W = CRANE_WING, T = CRANE.tower, g = site.ground;
  addMast(B, T.x, T.z, site.baseY - 0.3, site.jibY - 0.6, CRANE.mastHalf);
  B.add(5, 0.9, 5, CONCRETE, T.x, site.baseY + 0.1, T.z); // the footing
  // the ladder up the mast's near side
  B.bar([CRANE.ladder.x - 1.45, site.baseY, CRANE.ladder.z - 0.1], [CRANE.ladder.x - 1.45, site.baseY + 8, CRANE.ladder.z - 0.1], 0.09, 0xd8392b);
  // the terraces: columns, slabs, a parapet of scaffold on the open sides
  W.steps.forEach((x1, i) => {
    const y = site.decks[i], x0 = W.x0, below = i ? site.decks[i - 1] : site.top - 8;
    B.add(x1 - x0, 0.35, W.z1 - W.z0, CONCRETE, (x0 + x1) / 2, y - 0.175, (W.z0 + W.z1) / 2);
    const n = Math.max(2, Math.round((x1 - x0) / 5));
    for (let k = 0; k <= n; k++) {
      const x = x0 + 0.3 + ((x1 - x0 - 0.6) * k) / n;
      for (const z of [W.z0 + 0.3, (W.z0 + W.z1) / 2, W.z1 - 0.3]) B.add(0.42, y - below, 0.42, 0x8f918d, x, (y + below) / 2, z);
    }
    // the east wall of the storey above is left as a low rim; the scaffold's rail round the open deck
    for (const z of [W.z0 - 0.5, W.z1 + 0.5]) { B.bar([x0, y + 1, z], [x1 + 0.5, y + 1, z], 0.05, 0xc9ccc9); B.bar([x0, y + 0.5, z], [x1 + 0.5, y + 0.5, z], 0.05, 0xc9ccc9); }
    B.add(0.8, 0.05, W.z1 - W.z0 + 1, TIMBER, x1 + 0.45, y - 0.3, (W.z0 + W.z1) / 2);
  });
  // the scaffold's standards along the long sides (down to the terrain)
  for (let x = W.x0; x <= W.x1 + 0.6; x += 3.5) for (const z of [W.z0 - 0.5, W.z1 + 0.5]) {
    const y0 = g(x, z), top = site.decks[x < W.steps[2] ? 2 : x < W.steps[1] ? 1 : 0] + 1.1;
    B.bar([x, y0, z], [x, top, z], 0.06, 0xb9bcbb);
  }
  // the site office and the tool container
  const O = CRANE.office, Oy = g(O.x, O.z), K = CRANE.tools, Ky = g(K.x, K.z);
  B.add(6, 2.6, 2.4, 0xd9dcd6, O.x, Oy + 1.3, O.z).add(6.1, 0.1, 2.5, 0x6d7276, O.x, Oy + 2.65, O.z).add(0.9, 1.9, 0.05, 0x3a5d87, O.x - 1.5, Oy + 0.95, O.z + 1.23);
  B.add(6, 2.6, 2.4, 0x2f6d9c, K.x, Ky + 1.3, K.z);
  B.add(5.9, 0.08, 2.3, 0x28587f, K.x, Ky + 2.62, K.z);
  // the fence round the yard, open at the gate on the line from the start to the ladder; a post every 3 m on the slope
  const F = { x0: 527, x1: 580, z0: -1281, z1: -1240 };
  const fence = (ax, az, bx, bz) => {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 3));
    for (let k = 0; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n, y = g(x, z);
      B.add(0.07, 2, 0.07, 0x4b4f52, x, y + 1, z);
      if (k < n) {
        const x2 = ax + ((bx - ax) * (k + 1)) / n, z2 = az + ((bz - az) * (k + 1)) / n, y2 = g(x2, z2);
        B.bar([x, y + 1.9, z], [x2, y2 + 1.9, z2], 0.05, 0x4b4f52).bar([x, y + 0.15, z], [x2, y2 + 0.15, z2], 0.05, 0x4b4f52).bar([x, y + 1, z], [x2, y2 + 1, z2], 0.03, 0xe46b1f);
      }
    }
  };
  const gate = CRANE.start.z + ((CRANE.ladder.z - CRANE.start.z) * (CRANE.start.x - F.x1)) / (CRANE.start.x - CRANE.ladder.x);
  fence(F.x0, F.z1, F.x1, F.z1); fence(F.x1, F.z1, F.x1, gate + 2.6); fence(F.x1, gate - 2.6, F.x1, F.z0); fence(F.x1, F.z0, F.x0, F.z0);
  // a heap of gravel, a stack of formwork, the pallets under the loads
  B.geo(new THREE.ConeGeometry(3.6, 2.2, 10).translate(574, g(574, -1264) + 0.9, -1264), 0x7d7a72);
  B.add(2.5, 0.8, 1.3, TIMBER, 556, g(556, -1246) + 0.4, -1243, 0.3);
  B.add(2.5, 0.5, 1.3, 0xc8a56a, 556, g(556, -1246) + 1, -1243, 0.32);
  return B.mesh(material, 'CraneSite');
}

/** A load: its origin in the middle of its underside. Plus its slings up to the hook */
function buildCraneLoad(load, material) {
  const B = boxBatch(), h = load.half;
  if (load.id === 'bucket') {
    B.geo(new THREE.CylinderGeometry(h.x, h.x * 0.5, h.y * 2 - 0.2, 12).translate(0, h.y + 0.1, 0), 0x6f7377);
    B.geo(new THREE.CylinderGeometry(h.x * 0.92, h.x * 0.92, 0.06, 12).translate(0, h.y * 2 - 0.12, 0), 0xb4b4ac);
    B.add(0.5, 0.2, 0.5, STEEL, 0, 0.1, 0);
  } else if (load.id === 'rebar') {
    for (let i = 0; i < 16; i++) { const a = (i % 4) * 0.27 - 0.4, b = Math.floor(i / 4) * 0.17 + 0.08; B.add(0.07, 0.07, h.z * 2, RUST, a * (h.x / 0.45), b, ((i * 7) % 5) * 0.03); }
    for (const z of [-h.z * 0.6, h.z * 0.6]) B.add(h.x * 2 + 0.05, h.y * 2 - 0.05, 0.08, 0x222222, 0, h.y, z);
  } else {
    B.add(h.x * 2, 0.16, h.z * 2, TIMBER, 0, 0.08, 0);
    B.geo(new THREE.CylinderGeometry(h.x * 0.98, h.x * 0.85, h.y * 2 - 0.22, 18).translate(0, h.y + 0.08, 0), 0xf3f6f7);
    B.geo(new THREE.CylinderGeometry(h.x * 0.82, h.x * 0.82, 0.04, 18).translate(0, h.y * 2 - 0.1, 0), 0x38bcd1);
  }
  const mesh = B.mesh(material, `CraneLoad-${load.id}`);
  const S = boxBatch();
  const top = [0, h.y * 2 + CRANE.sling, 0];
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) S.bar(top, [a * h.x * 0.8, h.y * 2 - 0.05, b * h.z * 0.8], 0.04, 0x202020);
  const sling = S.mesh(material, 'CraneSling');
  sling.visible = false;
  mesh.add(sling);
  return { mesh, sling };
}

// The crane's controls while the driver is up in the cab (hold / release below), in the register (js/actions.js):
// the key bar shows the crane's keys instead of the walker's, the touch screen's jump and descend buttons lift and
// lower (the joystick slews and runs the trolley), the hook and the view are buttons of the small row
function craneControls(run) {
  return [
    run.actions([
      { kind: 'hint', kbd: ['A', 'D'], label: 'Slew' }, { kind: 'hint', kbd: ['W', 'S'], label: 'Trolley' },
      { kind: 'hint', kbd: ['E'], label: 'Lift' }, { kind: 'hint', kbd: ['Q'], label: 'Lower' },
      { id: 'hook', label: 'Hook on / let go', touchLabel: 'Hook', icon: 'i-hook', keys: ['KeyF'], keyboard: false, pad: 'right', run: () => towerCrane.hookAction(run) },
      { id: 'view', label: 'View', icon: 'i-camera', keys: ['KeyV'], keyboard: false, pad: 'b', run: () => { run.work.view = run.work.view === 'chase' ? 'cab' : 'chase'; } }
    ], { replace: true }),
    run.button('up', 'Lift'),
    run.button('down', 'Lower')
  ];
}

const towerCrane = {
  setup(run) {
    const cm = run.hooks.controllerManager;
    const ground = (x, z) => cm.getGroundHeight(x, z, 'person');
    const site = createCraneSite(ground, DAVOS_DATA.buildings);
    const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.8 });
    run.group.add(buildCraneSite(material, site));
    const slew = buildSlewing(material);
    slew.position.set(CRANE.tower.x, site.jibY, CRANE.tower.z);
    run.group.add(slew);
    const tb = boxBatch();
    tb.add(1.4, 0.3, 1.2, 0xe04a23, 0, -0.1, 0);
    const trolley = tb.mesh(material, 'CraneTrolley');
    slew.add(trolley);
    const hb = boxBatch();
    hb.add(0.5, 0.25, 0.35, 0xe0a019, 0, 0.3, 0).add(0.12, 0.45, 0.12, 0x2a2a2a, 0, -0.05, 0).add(0.3, 0.1, 0.1, 0x2a2a2a, 0, -0.3, 0);
    const hook = hb.mesh(material, 'CraneHook');
    const rope = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1, 0.07).translate(0, -0.5, 0), mat(0x1a1a1a, { roughness: 0.6 }));
    rope.name = 'CraneRope';
    rope.frustumCulled = false;
    run.group.add(hook, rope);
    const loads = site.loads.map((l) => { const x = buildCraneLoad(l, material); run.group.add(x.mesh); return x; });
    // the marks: a bright ring and cross for the spot in play, a small one under the load
    const markMat = new THREE.MeshBasicNodeMaterial({ color: 0xffd21f, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false });
    const ring = new THREE.RingGeometry(CRANE.padR - 0.22, CRANE.padR, 32).rotateX(-Math.PI / 2);
    const cross = mergeGeometries([ring.toNonIndexed(), new THREE.PlaneGeometry(CRANE.padR * 2, 0.18).rotateX(-Math.PI / 2).toNonIndexed(), new THREE.PlaneGeometry(0.18, CRANE.padR * 2).rotateX(-Math.PI / 2).toNonIndexed()]);
    ring.dispose();
    const pad = new THREE.Mesh(cross, markMat);
    pad.name = 'CranePad';
    pad.renderOrder = 5;
    const plumb = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.62, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ color: 0x38e1ff, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }));
    plumb.name = 'CranePlumb';
    plumb.renderOrder = 6;
    run.group.add(pad, plumb);
    // the crew, all sorts of hair (js/pedestrians.js rollHairstyle)
    const crowd = new PersonCrowd(6, { farDistance: 1e9 });
    for (const m of crowd.meshes) run.group.add(m);
    const spots = [[570, -1261, 1.4], [566, -1272, -0.8], [558, -1278, -2.2], [549, -1247, -1.2], [541, -1255, 1.6], [576, -1248, 0.5]];
    const crew = spots.map(([x, z, yaw], i) => {
      const female = i % 3 === 2;
      const rig = new PersonRig({ seed: ((i + 5) * 0.6180339) % 1, female, girth: 1 + (i % 3) * 0.07, ...rollHairstyle(hash(i * 3 + 11), female) });
      const onDeck = x < CRANE_WING.x1;
      const y = onDeck ? craneSurface(site, x, z) : ground(x, z);
      const gf = () => y;
      rig.reset(x, z, yaw, gf);
      return { rig, x, z, yaw, gf };
    });
    run.work = { site, slew, trolley, hook, rope, loads, pad, plumb, crowd, crew, toast: createToast(run), crane: createCrane(site), view: 'chase', cam: new THREE.Vector3(), look: new THREE.Vector3(), camInit: false, t: 0, held: false, wind: {} };
    run.cleanups.push(() => towerCrane.release(run));
  },
  /** The walker stays at the foot of the mast while the driver is up in the cab (the keys are the crane's) */
  hold(run) {
    const w = run.work, cm = run.hooks.controllerManager;
    if (w.held) return;
    w.held = { had: 'personDriver' in cm, prev: cm.personDriver, controls: craneControls(run) };
    // no tree between the camera and the load: a clearing round the mast while up in the cab
    w.trees = run.scene?.getObjectByName('Trees')?.userData.field || null;
    w.trees?.setClearing({ x: CRANE.tower.x, z: CRANE.tower.z, r: CRANE.rMax + 30 });
    cm.personDriver = (dt, m) => { m.entities.person.speed = 0; };
    run.vehiclePanel({ label: 'Crane', speed: false, camera: false }); // (the cluster at the bottom right, js/main.js: up in the cab)
  },
  release(run) {
    const w = run.work, cm = run.hooks.controllerManager;
    if (!w?.held) return;
    run.vehiclePanel(null);
    for (const off of w.held.controls) off();
    w.trees?.setClearing(null);
    if (w.held.had) cm.personDriver = w.held.prev; else delete cm.personDriver;
    w.held = false;
  },
  reset(run) {
    const w = run.work;
    towerCrane.release(run);
    w.crane = createCrane(w.site);
    w.view = 'chase';
    w.camInit = false;
    w.t = 0;
    w.nextIn = 0;
    w.toast.hide();
    w.site.loads.forEach((l, i) => {
      w.loads[i].mesh.position.set(l.yard.x, l.restY, l.yard.z);
      w.loads[i].mesh.rotation.set(0, 0, 0);
      w.loads[i].sling.visible = false;
    });
    towerCrane.pose(run);
  },
  key(run, e) {
    if (run.phase === 'intro' || !run.state?.cab) return;
    if (e.code === 'KeyF' && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); towerCrane.hookAction(run); }
    if (e.code === 'KeyV' && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); run.work.view = run.work.view === 'chase' ? 'cab' : 'chase'; }
  },
  hookAction(run) {
    const w = run.work, st = run.state;
    if (!st?.cab || !(run.phase === 'running' || run.phase === 'ready')) return;
    const r = craneHookAction(w.crane, w.site, st);
    if (r === 'hooked') { w.toast.show('Hooked: E lifts it', '#ffe9a6', 1.6); run.audio?.thump?.(); }
    else if (r === 'released') {
      const last = st.results[st.results.length - 1];
      const placed = w.site.loads[st.index - 1];
      w.loads[st.index - 1].sling.visible = false;
      w.loads[st.index - 1].mesh.position.set(last.x, last.y, last.z);
      if (last.hard) w.toast.show(msg('Hard landing  -{p}', 'Harte Landung  -{p}', { p: Math.round(CRANE.points.hard * placed.fragile) }), '#ff8f80', 2);
      else w.toast.show(msg('Set down  +{p}', 'Abgesetzt  +{p}', { p: Math.round(last.points) }), '#a8ffb0', 1.6);
      // (what comes next, after the score: the next load in the yard, its yellow ring)
      w.nextIn = w.site.loads[st.index] ? 1.7 : 0;
    } else if (r === 'off-spot') w.toast.show('Not on the marked spot: E lifts it again', '#ff8f80', 1.6);
    else if (r === 'not-down') w.toast.show('Lower it onto the spot first (Q)', '#fff', 1.4);
    else w.toast.show('The hook is not over the load', '#fff', 1.2);
  },
  update(run, ctx, dt, cm) {
    const w = run.work, st = run.state, C = w.crane, S = w.site;
    w.toast.update(dt);
    if (w.nextIn > 0 && (w.nextIn -= dt) <= 0 && !st.carried && S.loads[st.index]) w.toast.show(craneNextText(S.loads[st.index].name), '#ffe9a6', 2.2);
    if (st.cab) {
      towerCrane.hold(run);
      w.t += dt;
      const k = cm.keys;
      const input = {
        // (the slew is the crane's turning: the game's eased turn input, a tap a small correction, a gamepad's stick fine)
        slew: cm.turnInput ? cm.turnInput(dt) : (+k.left || 0) - (+k.right || 0),
        trolley: (+k.forward || 0) - (+k.backward || 0),
        hoist: clamp((+k.up || 0) - (+k.down || 0), -1, 1)
      };
      const load = S.loads[st.index];
      const gust = st.carried && load ? load.gust : 0;
      const wind = gust ? craneWind(w.t, gust, w.wind) : null;
      const hookNow = craneHook(C);
      // how far the hook may go down: a seated load's top (a little slack), the ground under an empty hook
      const floor = st.carried ? (st.seated ? st.ly + load.half.y * 2 + CRANE.sling - 0.3 : -Infinity) : craneSurface(S, hookNow.x, hookNow.z) + 0.5;
      stepCrane(C, input, Math.min(dt, 0.05), wind, S.jibY - floor);
      const ev = stepCraneLoad(C, S, st, dt);
      if (ev === 'hit') { w.toast.show(msg('Hit!  -{p}', 'Getroffen!  -{p}', { p: CRANE.points.hit }), '#ff8f80', 1.6); run.audio?.thump?.(); }
      else if (ev === 'seated' && st.lifted) {
        if (st.seatV > CRANE.hardLanding) { w.toast.show('Too hard!', '#ff8f80', 1.4); run.audio?.thump?.(); }
      }
      // what the HUD says
      if (load) {
        const hook = craneHook(C);
        const target = st.carried ? load.pad : load.yard;
        const px = st.carried ? st.lx : hook.x, pz = st.carried ? st.lz : hook.z;
        const above = st.carried ? st.ly - load.padY : hook.y - (load.restY + load.half.y * 2 + CRANE.sling);
        st.view = {
          dist: Math.hypot(px - target.x, pz - target.z), above, swing: swingOf(C.swing), wind: wind ? Math.hypot(wind.x, wind.z) : 0,
          ready: !st.carried && Math.hypot(hook.x - target.x, hook.z - target.z) <= CRANE.pickReach && above <= CRANE.pickAbove && above >= -CRANE.pickBelow,
          move: craneNextMove(C, S, st) // (the objective's step hint: js/missions-data-work.js CRANE_MOVES)
        };
      }
    }
    towerCrane.pose(run);
    // the crew at rest
    w.crowd.begin();
    for (const p of w.crew) { p.rig.update(dt, p.x, p.z, p.yaw, p.gf); w.crowd.add(p.rig, 0); }
    w.crowd.end();
  },
  /** The crane, the rope, the hook, the load on it and the marks where the sim has them */
  pose(run) {
    const w = run.work, st = run.state, C = w.crane, S = w.site;
    w.slew.rotation.y = C.theta;
    w.trolley.position.set(0, -0.15, C.r);
    const t = craneTrolley(C), h = craneHook(C);
    w.hook.position.set(h.x, h.y, h.z);
    _p.set(h.x - t.x, h.y + 0.4 - S.jibY, h.z - t.z);
    const len = _p.length();
    w.rope.position.set(t.x, S.jibY - 0.3, t.z);
    w.rope.quaternion.setFromUnitVectors(_s.set(0, -1, 0), _p.normalize());
    w.rope.scale.set(1, Math.max(0.1, len), 1);
    const load = st ? S.loads[st.index] : null;
    if (st?.carried && load) {
      const L = w.loads[st.index];
      L.mesh.position.set(st.lx, st.ly, st.lz);
      L.sling.visible = !st.seated || Math.abs(h.y - (st.ly + load.half.y * 2 + CRANE.sling)) < 0.5;
    }
    // the spot in play; the plumb ring under the hook (it shows where a load would stand)
    const inPlay = st?.cab && load;
    w.pad.visible = !!inPlay;
    w.plumb.visible = !!inPlay;
    if (inPlay) {
      if (st.carried) { w.pad.position.set(load.pad.x, load.padY + 0.06, load.pad.z); w.pad.scale.setScalar(1); }
      else { w.pad.position.set(load.yard.x, load.restY + 0.12, load.yard.z); w.pad.scale.setScalar(CRANE.pickReach / CRANE.padR); }
      w.plumb.position.set(h.x, craneSurface(S, h.x, h.z) + 0.1, h.z);
    }
  },
  after(run, ctx, dt) {
    const w = run.work, st = run.state;
    if (!st?.cab) return;
    const cam = ctx.camera, S = w.site, h = craneHook(w.crane), load = S.loads[st.index];
    const fy = st.carried && load ? st.ly + load.half.y : h.y;
    if (w.view === 'cab') {
      const s = Math.sin(w.crane.theta), c = Math.cos(w.crane.theta);
      cam.position.set(CRANE.tower.x + c * 1.5 + s * 2.2, S.jibY - 1.2, CRANE.tower.z - s * 1.5 + c * 2.2);
      cam.up.set(0, 1, 0);
      cam.lookAt(h.x, fy, h.z);
    } else {
      // The view takes in the hook and where it is to go (the load in the yard, then its spot on the deck): it looks at a
      // point between the two, from the tower's side but well off the jib's line (the mast out of the way to one side, the
      // rope and the load not hidden under the jib), as far back as both need to stay in the picture, 32° down onto the site
      const goal = load ? (st.carried ? load.pad : load.yard) : h;
      const goalY = load ? (st.carried ? load.padY : load.restY) : fy;
      const ax = (h.x + goal.x) / 2, az = (h.z + goal.z) / 2, ay = (fy + goalY) / 2;
      const span = Math.hypot(h.x - goal.x, h.z - goal.z, fy - goalY);
      const dist = clamp(24 + span * 0.9, 26, 60);
      const ox = ax - CRANE.tower.x, oz = az - CRANE.tower.z, oL = Math.hypot(ox, oz) || 1;
      const yaw = Math.atan2(ox / oL, oz / oL) + 0.95; // (the heading from the mast out to the view's centre, turned off it)
      const back = dist * Math.cos(0.56), up = dist * Math.sin(0.56);
      _p.set(ax - Math.sin(yaw) * back, Math.max(ay + up, S.top + 8), az - Math.cos(yaw) * back);
      if (!w.camInit) { w.cam.copy(_p); w.look.set(ax, ay, az); w.camInit = true; }
      else { const k = Math.min(1, dt * 1.8); w.cam.lerp(_p, k); w.look.lerp(_s.set(ax, ay, az), k); }
      cam.position.copy(w.cam);
      cam.up.set(0, 1, 0);
      cam.lookAt(w.look);
    }
    cam.updateMatrixWorld();
  }
};

// =====================================================================================================================
// 8. Carting the snow: the blower of mission 2 fills the tipper driving alongside, the player takes the truck to the lake
// The tipper is a real mesh, assets/models/dump-truck.glb (tools/build-dump-truck.mjs), from "Man Tga dump truck" by
// zairiq-zairiq-123-pixar-cars-bfdi (https://sketchfab.com/3d-models/man-tga-dump-truck-6e9329c43a3542d5a47b5d40d6c0a086),
// CC BY 4.0: a three-axle truck with a dropside bed, in cm, its front at +z, its parts as nodes (the bed `platform` with
// its origin on the hinge at the tail, the tail board `platform_door` hinged at its top, the ram `hydraulic_part1` on the
// chassis and its rod `hydraulic_part2` under the bed, the six wheels centred on their axles). Scaled by TIPPER.scale
// (its wheels 0.52 m, the body 7.45 m long; LOADER.bed and LOADER.truckBody of js/missions-data-work.js are measured on it).
const TIPPER_URL = new URL('../assets/models/dump-truck.glb', import.meta.url);
export const TIPPER = {
  scale: 1.28,
  hinge: { y: 1.037, z: -2.706 }, // m in the model (×scale): the bed's hinge
  bed: { halfW: 0.92, z0: -0.15, z1: 4.1, floor: 0.1 }, // m in the bed's frame (×scale): inside the walls, the floor
  wheelR: 0.4074 // m (×scale)
};
let tipperModel = null;
const loadTipper = () => (tipperModel ||= new GLTFLoader().loadAsync(TIPPER_URL.href).then((gltf) => { grisonsPlates(gltf); return gltf; }));

// The model's plates are a foreign "VIS HF 66": painted over in its colour atlas (512 px, drawn at twice that) with a
// Graubünden plate as the cars around Davos carry them (js/plates.js), GR 7270 (Davos's postcode). Their places in the
// atlas (px) and how they are mapped: the front one turned half round, the rear one (with the shields) upside down.
const TIPPER_PLATE = { kind: 'ch', canton: 'GR', number: '7270' };
const PLATES = [
  { x: 179, y: 354, w: 51, h: 13, turn: true, rear: false },
  { x: 153, y: 475, w: 37, h: 11, flip: true, rear: true }
];
function grisonsPlates(gltf) {
  let tex = null;
  gltf.scene.traverse((o) => { if (o.isMesh && o.material?.name === 'dumper_truck_main_color') tex = o.material.map; });
  const img = tex?.image;
  if (!img || typeof document === 'undefined') return;
  const K = 2, c = document.createElement('canvas');
  c.width = img.width * K; c.height = img.height * K;
  const ctx = c.getContext('2d');
  const draw = () => {
    ctx.drawImage(img, 0, 0, c.width, c.height);
    for (const p of PLATES) {
      const w = p.w * K, h = p.h * K;
      ctx.save();
      ctx.translate((p.x + p.w / 2) * K, (p.y + p.h / 2) * K);
      if (p.turn) ctx.rotate(Math.PI);
      if (p.flip) ctx.scale(1, -1);
      paintPlate(ctx, TIPPER_PLATE, -w / 2, -h / 2, w, h, p.rear);
      ctx.restore();
    }
  };
  draw();
  tex.image = c;
  tex.needsUpdate = true;
  onPlateArms(() => { draw(); tex.needsUpdate = true; });
}

const _ramA = new THREE.Vector3(), _ramB = new THREE.Vector3();

/**
 * The tipper (the snow haul's here, js/missions-snowfarm.js's too): `opts` overrides its name, drive, dims, chase and
 * the load's colour; `ready` resolves with the model's nodes by name once it is loaded
 */
export function buildTipperModel(opts = {}) {
  const g = new THREE.Group();
  g.name = opts.name || 'SnowTipper';
  const S = TIPPER.scale;
  // the bed tips round its hinge at the tail; the model's bed is moved into it once loaded
  const bed = new THREE.Group();
  bed.position.set(0, TIPPER.hinge.y * S, TIPPER.hinge.z * S);
  g.add(bed);
  // the load: a dome that grows with the fill, between the bed's walls
  const Wd = TIPPER.bed.halfW * 2 * S, L = (TIPPER.bed.z1 - TIPPER.bed.z0) * S, mid = ((TIPPER.bed.z0 + TIPPER.bed.z1) / 2) * S;
  const heapGeo = mergeGeometries([new THREE.BoxGeometry(Wd, 0.9, L).translate(0, 0.45, 0).toNonIndexed(), new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(Wd / 2, 0.75, L / 2).translate(0, 0.9, 0).toNonIndexed()].map((p) => { p.deleteAttribute('uv'); return p; }));
  const heap = new THREE.Mesh(heapGeo, mat(opts.load ?? 0xeef2f8, { roughness: 0.95 }));
  heap.name = 'TipperLoad';
  heap.position.set(0, TIPPER.bed.floor * S, mid);
  heap.scale.set(1, 0.01, 1);
  heap.castShadow = true;
  bed.add(heap);
  const wheels = [];
  const model = {
    group: g, wheels, bed, heap, heapMid: mid, door: null, ram: null,
    drive: { speed: 12.5, reverseSpeed: 3.2, acceleration: 1.5, powerSpeed: 6, rolling: 0.25, drag: 0.0009, coast: 0.5, brake: 6, wheelbase: 4.0, grip: 6.5, cornering: 4.6 },
    dims: { halfW: LOADER.truckBody.halfW, halfL: LOADER.truckBody.halfL, top: 3.5, mass: 18000 }, chase: [14, 4.6], label: 'Tipper',
    ready: null,
    /** The bed raised by `angle` (rad): the tail board hangs, the ram follows the bed */
    tilt(angle) {
      bed.rotation.x = -angle;
      if (model.door) model.door.rotation.x = angle;
      const r = model.ram;
      if (!r) return;
      g.updateMatrixWorld(true);
      // the cylinder (its mesh along -z) points at the rod's foot, the rod (along +z) back at the cylinder's
      r.cyl.parent.worldToLocal(r.rod.getWorldPosition(_ramB));
      _ramA.copy(r.cyl.position);
      r.cyl.rotation.set(Math.atan2(_ramB.y - _ramA.y, -(_ramB.z - _ramA.z)), 0, 0);
      const len = _ramB.distanceTo(_ramA);
      r.rod.parent.worldToLocal(r.cyl.getWorldPosition(_ramA));
      r.rod.rotation.set(Math.atan2(-(_ramA.y - r.rod.position.y), _ramA.z - r.rod.position.z), 0, 0);
      r.rod.scale.z = Math.max(1, (len - r.cylLen + 10) / r.rodLen); // (the rod runs out of the cylinder)
    }
  };
  if (opts.drive) model.drive = opts.drive;
  if (opts.dims) model.dims = opts.dims;
  if (opts.chase) model.chase = opts.chase;
  model.ready = loadTipper().then((gltf) => {
    const root = gltf.scene.clone(true);
    root.scale.setScalar(S);
    const parts = {};
    root.traverse((o) => {
      if (o.name) parts[o.name] = o;
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    });
    g.add(root);
    g.updateMatrixWorld(true);
    bed.attach(parts.platform);
    model.door = parts.platform_door;
    model.ram = { cyl: parts.hydraulic_part1, rod: parts.hydraulic_part2, cylLen: 136, rodLen: 95 }; // (cm: their meshes' lengths)
    for (const name of ['wheel_front_left', 'wheel_front_right', 'wheel_back_axis1_left', 'wheel_back_axis1_right', 'wheel_back_axis2_left', 'wheel_back_axis2_right']) {
      wheels.push({ mesh: parts[name], r: TIPPER.wheelR * S, front: name.startsWith('wheel_front') });
    }
    model.tilt(-bed.rotation.x);
    return parts;
  });
  model.ready.catch((err) => console.warn('[tipper] model:', err));
  return model;
}

const snowLoad = {
  setup(run) {
    const route = createLoaderRoute();
    const grid = createLoaderGrid(route);
    const cm = run.hooks.controllerManager, car = cm.entities.car;
    const pt = {};
    const mesh = new GridMesh(grid, {
      toWorld: (u, v) => routePoint(route, u, v - BLOWER.half, pt), base: (x, z) => cm.getGroundHeight(x, z, 'car'), name: 'RoadSnow',
      height: (h) => Math.max(0, h),
      colour: (h, k, out) => (h < 0.08 ? out.copy(ASPHALT).lerp(SNOW, clamp(h / 0.08, 0, 1)) : out.copy(SNOW)).multiplyScalar(0.93 + 0.07 * hash(k))
    });
    run.group.add(mesh.mesh);
    const tipper = buildTipperModel();
    run.group.add(tipper.group);
    // the snow already on the shore, and what this load adds to it
    const dump = new THREE.Mesh(new THREE.ConeGeometry(6, 3, 14).translate(0, 1.2, 0), mat(0xe6ebf2, { roughness: 0.95 }));
    dump.name = 'SnowDump';
    dump.castShadow = true;
    dump.position.set(TIP_SPOT.x + 3.5, cm.getGroundHeight(TIP_SPOT.x + 3.5, TIP_SPOT.z - 0.5, 'person') - 0.5, TIP_SPOT.z - 0.5);
    run.group.add(dump);
    const blower = run.vehicle;
    const blowerDrive = { ...blower.drive, speed: LOADER.blowerSpeed };
    const lake = DAVOS_DATA.water.find((a) => a.name === 'Davosersee');
    const body = { x: 0, z: 0, prevX: 0, prevZ: 0, y: 0, sin: 0, cos: 1, halfW: LOADER.truckBody.halfW, halfL: LOADER.truckBody.halfL, mass: 18000, vx: 0, vz: 0, angularVel: 0, parked: 'tipper' };
    if (run.hooks.trafficBodies) { run.hooks.trafficBodies.push(body); run.trafficBodies.push(body); }
    run.work = { route, grid, mesh, tipper, blower, blowerDrive, dump, lake, body, truck: createLoaderTruck(8), prev: new THREE.Vector3(), lastHeading: 0, lastHit: -1e9, toast: createToast(run), proj: {}, spawnAcc: 0, keyHold: false, touchHold: false, started: false };
    car.drive = blowerDrive;
    bindHold(run);
    // (V turns the chute while loading; E climbs across into the truck once it is full)
    run.actions([{ id: 'chute', label: 'Chute', icon: 'i-chute', keys: ['KeyV'], keyboard: false, pad: 'right', when: () => run.index === 0, run: () => snowLoad.turnChute(run) }]);
    holdButton(run, 'Climb across', { icon: 'i-swap', when: () => run.index >= 1 });
  },
  /** Into the blower or the tipper: the car wears it, its handling and its size */
  wear(run, model, drive) {
    const car = run.hooks.controllerManager.entities.car;
    run.vehicle = model;
    Object.assign(car, { drive, dims: model.dims, chaseDistance: model.chase[0], chaseHeight: model.chase[1], label: model.label });
    const hudLabel = document.getElementById('hud-active-mode'); // (js/main.js writes it only when the mode changes)
    if (hudLabel) hudLabel.textContent = model.label;
  },
  reset(run) {
    const w = run.work, cm = run.hooks.controllerManager;
    resetGrid(w.grid, createLoaderGrid(w.route));
    w.mesh.refresh();
    snowLoad.wear(run, w.blower, w.blowerDrive);
    w.truck = createLoaderTruck(8);
    const car = cm.entities.car;
    car.speed = 0; car.vx = 0; car.vz = 0; car.angularVel = 0;
    workVehicle.follow(run, 0, cm);
    w.prev.copy(car.position);
    w.lastHeading = car.heading;
    w.lastHit = -1e9;
    w.started = false;
    w.keyHold = w.touchHold = false;
    w.tipper.heap.scale.set(1, 0.01, 1);
    w.tipper.heap.position.z = w.tipper.heapMid;
    w.tipper.tilt(0);
    w.dump.scale.setScalar(0.45);
    w.toast.hide();
    snowLoad.poseTruck(run, 0, cm);
  },
  key(run, e) {
    if (run.phase === 'intro') return;
    if (e.code === 'KeyV' && !e.repeat && run.index === 0) { e.preventDefault(); e.stopImmediatePropagation(); snowLoad.turnChute(run); }
    if ((e.code === 'KeyE' || e.code === 'Space') && run.index >= 1) holdKey(run, e);
  },
  turnChute(run) { if (run.state) run.state.chute = -(run.state.chute || 1); },
  /** The tipper driven by itself along the road, at the road's height */
  poseTruck(run, dt, cm) {
    const w = run.work, T = w.truck, g = w.tipper.group, b = w.body;
    if (run.state?.inTruck) return;
    const p = routePoint(w.route, T.s, T.d);
    const y = cm.getGroundHeight(p.x, p.z, 'car');
    // (the road is a polyline: the heading eases round its corners)
    T.heading = T.heading == null || !dt ? p.heading : T.heading + wrapPi(p.heading - T.heading) * Math.min(1, dt * 1.5);
    T.x = p.x; T.z = p.z;
    g.position.set(p.x, y, p.z);
    g.rotation.set(0, T.heading, 0, 'YXZ');
    for (const wh of w.tipper.wheels) wh.mesh.rotation.x += (T.v * dt) / wh.r;
    b.prevX = b.x; b.prevZ = b.z;
    b.x = p.x; b.z = p.z; b.y = y;
    b.sin = Math.sin(T.heading); b.cos = Math.cos(T.heading);
    b.vx = b.sin * T.v; b.vz = b.cos * T.v;
  },
  /** E beside the full truck: the car jumps across, the blower is left parked where it stands */
  swap(run, cm) {
    const w = run.work, st = run.state, car = cm.entities.car, T = w.truck, b = w.body;
    st.inTruck = true;
    b.prevX = b.x = car.position.x; b.prevZ = b.z = car.position.z;
    b.sin = Math.sin(car.heading); b.cos = Math.cos(car.heading);
    b.halfW = w.blower.dims.halfW; b.halfL = w.blower.dims.halfL; b.mass = 4800; b.vx = b.vz = 0;
    snowLoad.wear(run, w.tipper, w.tipper.drive);
    cm.teleportActiveTo(T.x, T.z, T.heading);
    car.speed = 0; car.vx = 0; car.vz = 0; car.angularVel = 0;
    run.lastPos?.copy(car.position);
    w.lastHeading = car.heading;
    w.toast.show('Into the tipper: to the Davosersee', '#cfe6ff', 2);
  },
  update(run, ctx, dt, cm) {
    const w = run.work, st = run.state, car = cm.entities.car, v = run.vehicle, T = w.truck;
    const live = run.phase === 'ready' || run.phase === 'running';
    st.choke = false; st.shedding = false;
    if (live && ctx.mode === 'car' && !st.inTruck) {
      const proj = projectRoute(w.route, car.position.x, car.position.z, w.proj);
      const a = wrapPi(car.heading - Math.atan2(proj.tx, proj.tz));
      const p = { s: proj.s, d: proj.d };
      st.s = p.s;
      if (Math.abs(car.speed) > 0.2) w.started = true;
      T.full = run.index > 0;
      stepLoaderTruck(T, p.s, w.started, dt);
      if (run.index === 0) {
        // (in the truck's own frame: the road's corners do not count)
        const dx = car.position.x - (T.x ?? car.position.x + 99), dz = car.position.z - (T.z ?? car.position.z), th = T.heading ?? car.heading, sn = Math.sin(th), cs = Math.cos(th);
        if (blowerHitsTruck({ s: dx * sn + dz * cs, d: dz * sn - dx * cs }, wrapPi(car.heading - th), { s: 0, d: 0 })) {
          car.position.x = w.prev.x; car.position.z = w.prev.z;
          car.speed = Math.min(0, car.speed) * 0.3; car.vx = car.vz = 0;
          const now = performance.now();
          if (now - w.lastHit > 2500 && run.phase === 'running') {
            w.lastHit = now; st.hits++;
            w.toast.show(msg('Knocked the truck  -{p}', 'Lastwagen gerammt  -{p}', { p: LOADER.points.hit }), '#ff8f80', 2);
            run.audio?.thump?.();
          }
        }
        const speed = car.speed || 0;
        const vol = stepBlower(w.grid, p, { u: Math.cos(a), v: Math.sin(a) }, speed);
        if (vol > 0) {
          st.choke = augerTake(speed) < 1;
          const land = chuteLanding(p, a, st.chute, LOADER);
          const waste = stepChute(st, vol, land, T);
          if (waste > 0) depositHeap(w.grid, land.s, land.d + BLOWER.half, (waste / LOADER.packing) * 0.2, 1.1);
          snowLoad.chuteFx(run, car, land, vol, dt);
        }
      }
      st.truckAt = routePoint(w.route, T.s, T.d);
      st.truckDist = Math.hypot(car.position.x - st.truckAt.x, car.position.z - st.truckAt.z);
      if (run.index === 1 && holding(run) && st.truckDist <= LOADER.swapReach) { w.keyHold = w.touchHold = false; snowLoad.swap(run, cm); }
    }
    if (live && st.inTruck) {
      const yaw = wrapPi(car.heading - w.lastHeading) / Math.max(dt, 1e-3);
      if (shedInBend(st, car.speed || 0, yaw, dt) > 0) {
        st.shedding = true;
        snowLoad.spray(run, car, 1);
      }
      st.pose = tipPose(car.position.x, car.position.z, car.heading, car.speed || 0);
      st.inLake = w.lake ? inRingXZ(w.lake.ring, car.position.x, car.position.z) : false;
      if (run.index === 3) {
        const out = stepTip(st, st.pose.ok, holding(run), dt);
        if (out > 0) snowLoad.dumpFx(run, car, out, dt);
      }
    }
    w.lastHeading = car.heading;
    w.prev.copy(car.position);
    // the load and the bed
    const P = w.tipper;
    P.heap.scale.y = Math.max(0.01, (st.load / LOADER.capacity));
    P.tilt(st.raise * 0.9);
    P.heap.position.z = P.heapMid - (st.raise > LOADER.tip.fallFrom ? (1 - st.load / Math.max(0.01, st.load + st.tipped)) * 1.6 : 0);
    w.dump.scale.setScalar(0.45 + 0.35 * clamp(st.tipped / LOADER.capacity, 0, 1));
    w.mesh.update(dt);
    w.toast.update(dt);
    run.workParticles?.update(dt, ctx.camera);
    // the blower's auger and chute, while it is the one driven
    if (!st.inTruck && v?.auger) {
      v.auger.rotation.x += dt * (Math.abs(car.speed) > 0.2 ? 9 : 2.5);
      const target = st.chute > 0 ? 0 : Math.PI; // (as the snow blower's: the tube to the side the snow lands on)
      v.chute.rotation.y += (target - v.chute.rotation.y) * Math.min(1, dt * 5);
    }
    snowLoad.poseTruck(run, dt, cm);
  },
  chuteFx(run, car, land, vol, dt) {
    const w = run.work, pb = particles(run);
    w.spawnAcc += Math.min(1, vol / Math.max(dt, 1e-3) / 0.6) * 45 * dt;
    if (w.spawnAcc < 1) return;
    const h = car.heading, fx = Math.sin(h), fz = Math.cos(h);
    const o = { x: car.position.x + fx * (BLOWER.ahead - 0.35), y: car.position.y + 2.7, z: car.position.z + fz * (BLOWER.ahead - 0.35) };
    const tgt = routePoint(w.route, land.s, land.d);
    const y0 = groundHeight(tgt.x, tgt.z) + (run.state.onBed ? 1.6 + run.state.load / LOADER.capacity : 0.3);
    while (w.spawnAcc >= 1) {
      w.spawnAcc--;
      lump(pb, o, { x: tgt.x + (Math.random() - 0.5) * 1.5, y: y0, z: tgt.z + (Math.random() - 0.5) * 1.5 }, 0.5 + Math.random() * 0.15, { size: 0.26, grow: 0.5, alpha: 0.85 });
    }
  },
  /** Lumps off the load in a bend */
  spray(run, car, n) {
    const pb = particles(run), h = car.heading;
    for (let i = 0; i < n; i++) {
      const a = { x: car.position.x - Math.sin(h) * 1.2, y: car.position.y + 2.6, z: car.position.z - Math.cos(h) * 1.2 };
      lump(pb, a, { x: a.x + Math.cos(h) * (Math.random() < 0.5 ? 3 : -3), y: car.position.y, z: a.z - Math.sin(h) * 3 }, 0.6, { size: 0.3, grow: 0.3 });
    }
  },
  /** The load sliding off the tail, into the water */
  dumpFx(run, car, out, dt) {
    const w = run.work, pb = particles(run), h = car.heading;
    w.spawnAcc += (out / Math.max(dt, 1e-3)) * 7 * dt;
    while (w.spawnAcc >= 1) {
      w.spawnAcc--;
      const tail = LOADER.truckBody.halfL + 0.2;
      const a = { x: car.position.x - Math.sin(h) * tail, y: car.position.y + 1.8, z: car.position.z - Math.cos(h) * tail };
      const b = { x: a.x - Math.sin(h) * (1.5 + Math.random() * 3) + (Math.random() - 0.5) * 2, y: car.position.y - 0.3, z: a.z - Math.cos(h) * (1.5 + Math.random() * 3) + (Math.random() - 0.5) * 2 };
      lump(pb, a, b, 0.55 + Math.random() * 0.2, { size: 0.5, grow: 0.6 });
    }
  }
};

export const WORK_FEATURES = { workVehicle, mushrooms, towerCrane, snowLoad };
