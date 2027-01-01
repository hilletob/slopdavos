import { tally } from './play-stats.js';
import * as THREE from 'three/webgpu';
import {
  BODY_SPECS, LAMPS_OUT, OWN_PLATE, buildCarGeometry, createLoftedCarMaterial, buildLightbarGeometry, createLightbarMaterial, setLightbar, buildSteerableWheelGeo
} from './actor-models.js';
import { Cast, waveElbow, waveTarget } from './mission-people.js';
import { MissionAudio } from './missions-fx.js';
import {
  findTakeableCar, findTakeableBike, findTakeableBus, findStoppableBus, hailStep, trafficLabel, driveFor, holdVehicle, parkVehicle, releaseVehicle,
  shouldRelease, MAX_LEFT, pickPoolCar, borrowVehicle, endBorrow, bayIsClear, clearSpotBeside, distanceToBox, TAKE_RADIUS
} from './hijack.js';
import { lyingPose } from './vehicle-dynamics.js';
import { lotCars, takeLotBay, returnLotBay } from './parking.js';
import { createQuads } from './gta-quads.js';
import { createPloughs } from './gta-plough.js';
import { createGarage } from './gta-garage.js';
import { TRAFFIC_MASS, TRAFFIC_MASS_DEFAULT, VEHICLE_SPECS } from './vehicle-specs.js';
import { wrapAngle } from './bus-joint.js';
import { T3, T3_PAINTS, createVwT3Van } from './vw-t3.js';
import { showDamage, undent } from './vehicle-damage-view.js';
import { isDamaged } from './vehicle-damage.js';
import { outlineOf } from './gta-damage.js';
import { createPv5Mesh, createPv5Wheels, createPv5Sign, lampCode } from './kia-pv5.js';
import { PV5_KINDS, isPv5 } from './kia-pv5-shape.js';
import { createLorryMesh, createLorryWheels } from './lorry.js';
import { LORRY, LORRY_WHEEL, lorryLamps } from './lorry-shape.js';
import { BIKE_KINDS } from './bicycles.js';
import { msg } from './messages.js';
import { carCockpit, pv5Cockpit, busCockpit, PLOUGH_COCKPIT, QUAD_COCKPIT, seatOf, roofSeat } from './cockpit-specs.js';
import { PLAYER, drivenBy, rowOf } from './driver-glass.js';
import { driverSpec } from './drivers.js';

// js/gta-takeover.js
// The GTA mode (js/gta.js): taking over the vehicles on the road (the rules: js/hijack.js). The player's car (the
// controllers' one `car` entity, js/controllers.js, with the VW T3's physics) wears the taken vehicle's body:
// setPlayerCarBody() swaps the T3's body and wheels for a traffic car's (its kind, paint, livery and so its plate:
// js/actor-models.js hashes the plate from the paint) or hides them under a VBD bus (js/vbd.js pose(): the bus's own
// meshes follow the car; the articulated one's rear car swings behind on its hinge), and gives the car the body's size,
// mass, handling (hijack.js driveFor), headlamp places and chase camera. A VW T3 of the traffic ('t3') is the car's own
// body in the taken one's colour. With nothing taken the car is put away; wearing nothing (body null: the royal blue T3) is
// for the missions that bring their own car, and what is left of it afterwards becomes one of the traffic's T3s (leaveCar).
// Got out of, the taken vehicle stays where it stands, parked in its own system (the traffic draws it with its own
// instances; the bus stays the bus), solid for the player and the traffic, and the car entity is put away (hidden); it goes back into service once the player is RELEASE_DISTANCE away. A bike standing at a signal is taken
// by the player's bike (the traffic's goes back into its pool at once).
// A car parked in a car park (js/parking.js) is got into the same way, empty (no driver, no horn): its bay goes empty, a
// traffic car of its kind is borrowed from the pool for the slot (hijack.js borrowVehicle) with the parked car's paint, and
// from there on it is a taken car like the others. When it goes back into service the parked car is back in its bay.
// A quad of the traffic is taken the same way: the car wears it ({ kind: 'quad', quad: { v, paint } }, js/gta-quads.js),
// the player's figure rides it.
// A car of the player's own, standing in a bay of one of their homes (js/gta-garage.js, js/homebase.js), is got into
// like a parked car and worn like a car of the traffic ({ kind: 'traffic', own: car }: no vehicle of the pool behind
// it), with its model's own drive; got out of, it stands where it was left, in the garage's own draw.
// The driver gets out by the driver's door, waves a fist and walks off; a horn. The patrol car's blue light and siren:
// K, as in the mission.

const DEFAULT_TOP = 1.55;
const T3_BLUE = new THREE.Color(T3_PAINTS[0]).toArray().map(Math.fround);
const wearsT3 = (b) => !b || (b.kind === 'traffic' && b.bodyType === 't3');
const BUS = { halfW: 1.28, top: 3.2, wheelbase: 5.9, mass: 14000, door: null, chase: [17, 4.6] };

export function createTakeover({ scene, cm, traffic = null, vbd = null, trafficBodies = null, audio = null, damage = null }) {
  const car = cm.entities.car;
  const siren = audio ? new MissionAudio(audio) : null;
  // The T3's own parts, to hide and bring back
  const t3 = {
    meshes: car.chassisPivot.children.filter((o) => o.isMesh),
    wheels: car.wheels,
    shadow: car.mesh.children.find((o) => o.isMesh && o.renderOrder === 998) || null
  };

  for (const m of t3.meshes) drivenBy(m, PLAYER);
  const quads = createQuads({ scene, cm });
  const ploughs = createPloughs({ scene, cm, trafficBodies }); // (the snow ploughs of the winter, worn like a quad: { kind: 'plough', plough })
  const garage = createGarage({ scene, cm, trafficBodies }); // (the cars of the player's homes: worn as { kind: 'traffic', own })
  let body = null; // what the car wears: null (the T3) | { kind: 'traffic', v, bodyType, paint, police, model } | { kind: 'bus', bus } | { kind: 'quad', quad }
  let blue = false;
  let hail = null; // the bus stopping for the player on foot: { bus, x, z (where they asked), t, still }
  let ownDamage = null; // (and what it had taken)
  let ownBody = null; // the id of the player's own car the game was saved in, until it is worn again (wearOwn)
  const left = []; // { kind: 'traffic' | 'bus', ref, x, z, heading, collider, trafficBody }
  const returning = []; // the bays whose car went back into service, until they are clear for it

  // --- The traffic cars' bodies for the player's car (one per kind and livery, made once, shared materials) -----------
  const models = new Map();
  function carBody(bodyType, police, wheels = false) {
    const spec = BODY_SPECS[bodyType] || BODY_SPECS.sedan, geo = buildCarGeometry(spec, wheels);
    geo.setAttribute('paintColor', new THREE.InstancedBufferAttribute(new Float32Array(3), 3));
    geo.setAttribute('carState', new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 0, police ? 1 : 0]), 4));
    const mesh = new THREE.InstancedMesh(geo, createLoftedCarMaterial(spec), 1);
    mesh.setMatrixAt(0, new THREE.Matrix4());
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.userData.keepCpu = true; // (js/gpu-memory.js: a dent is pushed into the vertices, js/vehicle-damage-view.js)
    return mesh;
  }
  const specOf = (t) => (t === 't3' ? T3 : t === 'truck' ? LORRY : PV5_KINDS[t] || BODY_SPECS[t] || BODY_SPECS.sedan);
  // A dented car of the traffic, left standing or rammed: a body of its own in the traffic's draw (js/traffic.js
  // renderCar moves it, and draws its wheels), until the player takes it or it goes back into service. One of a car
  // park's (`lot`, js/parking.js) has its wheels on it
  function standIn(v, lot = false) {
    if (!isDamaged(v.damage)) return;
    const t = lot ? v.kind : v.bodyType, spec = specOf(t), outline = outlineOf(spec, { halfW: v.halfWidth });
    if (v.ownBody) { showDamage(v.ownBody, v.damage, outline); return; }
    const mesh = t === 't3' ? createVwT3Van().body : t === 'truck' ? createLorryMesh('near', 1) : isPv5(t) ? createPv5Mesh(t, 'near', 1, { wheels: lot }) : carBody(t, v.isPolice, lot);
    mesh.setMatrixAt(0, new THREE.Matrix4());
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = mesh.matrixAutoUpdate = false;
    mesh.name = 'DentedCar';
    showDamage(mesh, v.damage, outline);
    scene.add(mesh);
    if (!lot) { v.ownBody = mesh; return; }
    mesh.geometry.attributes.paintColor.array.set(v.paint);
    mesh.geometry.attributes.carState.array[0] = isPv5(t) ? 0 : LAMPS_OUT;
    v.setOwnBody(v, mesh);
  }
  function dropStandIn(v) {
    const mesh = v?.ownBody;
    if (!mesh) return;
    mesh.removeFromParent();
    undent(mesh);
    mesh.geometry.dispose(); // (a shared one keeps its vertices: its dispose does nothing)
    if (v.setOwnBody) v.setOwnBody(v, null); else v.ownBody = null;
  }
  function trafficModel(bodyType, police) {
    const key = `${bodyType}|${police ? 1 : 0}`;
    if (models.has(key)) return models.get(key);
    if (isPv5(bodyType) || bodyType === 'truck') { const m = bodyType === 'truck' ? lorryModel() : pv5Model(bodyType); models.set(key, m); return m; }
    const mesh = carBody(bodyType, police), { paintColor: paint, carState: state } = mesh.geometry.attributes;
    const spec = BODY_SPECS[bodyType] || BODY_SPECS.sedan;
    const root = new THREE.Group();
    root.name = `TakenCar_${key}`;
    root.add(mesh);
    let bar = null;
    if (police) {
      bar = new THREE.InstancedMesh(buildLightbarGeometry(BODY_SPECS.sedan), createLightbarMaterial(), 1);
      bar.setMatrixAt(0, new THREE.Matrix4());
      bar.frustumCulled = false;
      setLightbar(bar, false);
      root.add(bar);
    }
    // the wheels with the kind's rims, steering in front (js/controllers.js updateCar turns
    // and spins them like the T3's)
    const wheels = [];
    for (const side of [-1, 1]) {
      const g = buildSteerableWheelGeo(spec, side);
      for (const wz of [spec.wheelZ, -spec.wheelZ]) {
        const steerPivot = new THREE.Group();
        steerPivot.position.set(side * spec.wheelX, spec.wheelRadius, wz);
        const tire = new THREE.Mesh(g, createLoftedCarMaterial(spec, true));
        tire.castShadow = true;
        steerPivot.add(tire);
        root.add(steerPivot);
        wheels.push({ steerPivot, tire, isFront: wz > 0 });
      }
    }
    const m = { root, paint, state, bar, wheels, spec, wheelsRoot: wheels.map((w) => w.steerPivot) };
    models.set(key, m);
    return m;
  }

  // A Kia PV5 (js/kia-pv5.js): its own body, wheels and roof sign (a taxi's, shown by setPlayerCarBody)
  function pv5Model(kind) {
    const spec = PV5_KINDS[kind], root = new THREE.Group(), one = (mesh) => { mesh.setMatrixAt(0, new THREE.Matrix4()); mesh.castShadow = true; mesh.frustumCulled = false; return mesh; };
    const mesh = one(createPv5Mesh(kind, 'near', 1)), sign = one(createPv5Sign(1)), wheels = [];
    mesh.receiveShadow = true;
    root.name = `TakenCar_${kind}`;
    root.add(mesh, sign);
    sign.geometry.setAttribute('carState', mesh.geometry.attributes.carState);
    for (const side of [-1, 1]) for (const wz of spec.axles) {
      const steerPivot = new THREE.Group(), tire = one(createPv5Wheels(side, 1));
      steerPivot.position.set(side * spec.wheelX, spec.wheelRadius, wz);
      steerPivot.add(tire);
      root.add(steerPivot);
      wheels.push({ steerPivot, tire, isFront: wz > 0 });
    }
    const { paintColor: paint, carState: state } = mesh.geometry.attributes;
    return { root, paint, state, bar: null, sign, wheels, spec, wheelsRoot: wheels.map((w) => w.steerPivot) };
  }

  // The box lorry (js/lorry.js): its body, a single wheel to either side ahead, twins behind
  function lorryModel() {
    const spec = LORRY, root = new THREE.Group(), one = (mesh) => { mesh.setMatrixAt(0, new THREE.Matrix4()); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; return mesh; };
    const mesh = one(createLorryMesh('near', 1)), wheels = [];
    root.name = 'TakenCar_truck';
    root.add(mesh);
    for (const side of [-1, 1]) for (const rear of [false, true]) {
      const steerPivot = new THREE.Group(), tire = one(createLorryWheels(rear, side));
      steerPivot.position.set(side * (rear ? spec.twinX : spec.wheelX), spec.wheelRadius, spec.axles[rear ? 1 : 0]);
      tire.scale.setScalar(spec.wheelRadius / LORRY_WHEEL);
      steerPivot.add(tire);
      root.add(steerPivot);
      wheels.push({ steerPivot, tire, isFront: !rear });
    }
    const { paintColor: paint, carState: state } = mesh.geometry.attributes;
    return { root, paint, state, bar: null, wheels, spec, wheelsRoot: wheels.map((w) => w.steerPivot) };
  }

  // --- The driver's seat --------------------------------------------------------------------------------------------------
  // What the 'pov' camera and the interior need of body `b` (js/cockpit-specs.js, js/cockpit.js): `cockpit` (the
  // interior and the eye in it; null: the T3's own, false: none), `pov` (the seat, for js/cameras.js) and `povHide`
  // (the body's outside, hidden while one looks out of it; asked for when the view opens: the model is on by then)
  function seatFor(b) {
    if (wearsT3(b)) return { cockpit: null, pov: null, povHide: t3.meshes };
    let cockpit = false, povHide = null;
    if (b.kind === 'traffic') {
      cockpit = isPv5(b.bodyType) ? pv5Cockpit(b.bodyType, { taxi: b.v?.isTaxi }) : carCockpit(b.bodyType, BODY_SPECS[b.bodyType] || BODY_SPECS.sedan, { police: b.police, paint: b.paint });
      if (b.police) cockpit.beacon = () => blue; // (the blue light's tell-tale)
      povHide = () => [b.model?.root];
    } else if (b.kind === 'bus') {
      cockpit = busCockpit({ halfL: (b.bus.art && b.bus.rear ? b.bus.frontLen : 12) / 2 });
      povHide = () => [b.bus.mesh];
    } else if (b.kind === 'plough') {
      cockpit = { ...PLOUGH_COCKPIT, beacon: () => true };
      // (the lorry's cab and frame, the model's first mesh: its blade, lamps, hopper and mirrors stay in view)
      povHide = () => [b.plough.model?.root.children.find((o) => o.isMesh)];
    } else if (b.kind === 'quad') cockpit = QUAD_COCKPIT; // (the quad stays in view; its rider is not drawn meanwhile: js/gta-quads.js)
    if (cockpit) return { cockpit, pov: seatOf(cockpit), povHide };
    // (a body without an interior: a camera over its nose at roof height, by its outline once it has one)
    let dims = null, seat = null;
    return { cockpit: false, povHide: null, pov: { get seat() { if (dims !== car.dims) { dims = car.dims; seat = roofSeat(dims).seat; } return seat; } } };
  }

  // --- The body swap ----------------------------------------------------------------------------------------------------
  /**
   * The player's car wears `desc`: null (the royal blue VW T3), { kind: 'traffic', bodyType, paint: [r, g, b], police, v } or
   * { kind: 'bus', bus } (a VBD bus, js/vbd.js). Size, mass, handling, lamps and camera follow the body.
   */
  function setPlayerCarBody(desc) {
    damage?.unwear();
    car.cockpitView?.release(); // (the interior of the body worn so far, and its outside back in view: js/cockpit.js)
    if (body?.kind === 'traffic' && body.model) {
      body.model.root.removeFromParent();
      for (const p of body.model.wheelsRoot) p.removeFromParent();
    }
    if (quads.worn) quads.unwear();
    if (body?.kind === 'plough' && ploughs.worn) ploughs.unwear();
    if (body?.own?.held && desc?.own !== body.own) garage.leave(body.own); // (not left standing: back in its bay)
    siren?.siren(false);
    blue = false;
    if (body?.kind === 'bus' && body.bus !== desc?.bus) drivenBy(body.bus.mesh, 0);
    body = desc || null;
    Object.assign(car, seatFor(body));
    const on = wearsT3(body);
    for (const m of t3.meshes) m.visible = on;
    for (const w of t3.wheels) w.steerPivot.visible = on;
    if (t3.shadow) { t3.shadow.visible = true; t3.shadow.scale.set(1, 1, 1); }
    car._highBeam = undefined; // (the headlamps placed afresh, js/controllers.js updateVehicleLights)
    if (on) {
      car.van?.paint(body?.paint || T3_BLUE);
      Object.assign(car, { wheels: t3.wheels, wheelRadius: T3.wheelRadius, dims: null, drive: null, lightSpec: null, label: body ? trafficLabel(body) : T3.label, chaseDistance: T3.chase[0], chaseHeight: T3.chase[1] });
      damage?.wear(body, t3.meshes[0], T3);
      return;
    }
    if (body.kind === 'traffic') {
      const m = body.model = trafficModel(body.bodyType, body.police);
      drivenBy(m.root, PLAYER);
      const spec = m.spec;
      m.paint.array.set(body.paint || [0.5, 0.5, 0.5]);
      m.paint.needsUpdate = true;
      m.state.array.set([0, 0, 0, body.own ? OWN_PLATE + body.own.plate : body.police ? 1 : body.v?.isTaxi ? OWN_PLATE + body.v.plate : 0]); // (the livery, or the own car's own plate, or the taxi's)
      m.state.needsUpdate = true;
      if (m.bar) setLightbar(m.bar, false); // (dark on the roof until K)
      if (m.sign) m.sign.visible = !!body.v?.isTaxi;
      car.chassisPivot.add(m.root);
      // (the wheels on the car's root, not its sprung chassis, like the T3's)
      for (const p of m.wheelsRoot) car.mesh.add(p);
      const pv5 = isPv5(body.bodyType), halfW = typeof spec.halfWidth === 'number' ? spec.halfWidth : Math.max(...spec.halfWidth.map((w) => w[1]));
      const halfL = (spec.zFront - spec.zRear) / 2;
      Object.assign(car, {
        wheels: m.wheels, wheelRadius: spec.wheelRadius,
        dims: { halfW, halfL, top: spec.top ?? DEFAULT_TOP, mass: TRAFFIC_MASS[body.bodyType] || TRAFFIC_MASS_DEFAULT },
        drive: driveFor(body.bodyType === 'truck' || pv5 ? body.bodyType : 'car', { wheelbase: 2 * spec.wheelZ, police: body.police }),
        lightSpec: spec, label: body.police ? 'Kapo patrol car' : trafficLabel({ bodyType: body.bodyType, isTaxi: body.v?.isTaxi }),
        chaseDistance: spec.chase?.[0] ?? 7.6, chaseHeight: spec.chase?.[1] ?? 1.75
      });
      if (body.own) { car.drive = { ...car.drive, ...body.own.tune }; car.label = body.own.label; } // (a car of the player's own: its model's drive and name)
      if (t3.shadow) t3.shadow.scale.set((2 * halfW + 0.2) / 2.1, 1, (2 * halfL + 0.2) / 4.95);
    } else if (body.kind === 'quad') {
      Object.assign(car, quads.wear(body.quad));
      const d = car.dims;
      if (t3.shadow) t3.shadow.scale.set((2 * d.halfW + 0.1) / 2.1, 1, (2 * d.halfL + 0.1) / 4.95);
    } else if (body.kind === 'plough') {
      Object.assign(car, ploughs.wear(body.plough));
      const d = car.dims;
      if (t3.shadow) t3.shadow.scale.set((2 * d.halfW + 0.2) / 2.1, 1, (2 * d.halfL + 0.2) / 4.95);
    } else {
      const b = body.bus;
      drivenBy(b.mesh, PLAYER); // (until they get out: below)
      const fl = b.art && b.rear ? b.frontLen : 12;
      if (t3.shadow) t3.shadow.visible = false;
      Object.assign(car, {
        wheels: [], wheelRadius: 0.5,
        dims: { halfW: BUS.halfW, halfL: fl / 2, top: BUS.top, mass: b.art ? BUS.mass * 1.4 : BUS.mass },
        drive: driveFor('bus', { wheelbase: BUS.wheelbase }),
        lightSpec: { headlight: [0.95, 0.72], zFront: fl / 2 }, label: `${b.post ? 'PostAuto' : 'VBD bus'} ${b.ref}`,
        chaseDistance: BUS.chase[0] + (b.art ? 4 : 0), chaseHeight: BUS.chase[1]
      });
    }
    // (what it has been through, js/gta-damage.js; a quad and a plough show no dents)
    damage?.wear(body, body.model?.root.children[0] || (body.kind === 'bus' ? body.bus.mesh.children[0] : null), body.model?.spec || null);
  }

  // --- What can be taken here -------------------------------------------------------------------------------------------
  /** The vehicle on the road the pedestrian at `p` can take: { kind: 'take', source, ref, distance, label, sub } or null */
  function candidate(p) {
    // (a bus is stopping for the player: until they are in, F lets it go again)
    if (hail) return { kind: 'take', source: 'bus', ref: hail.bus, distance: 0, hailing: true, tap: 'Cancel', label: msg('The bus is stopping for you', 'Der Bus hält für dich an'), sub: msg('Press again to let it go', 'Nochmals drücken: weiterfahren lassen') };
    const opts = [];
    if (traffic) {
      const c = findTakeableCar(p, traffic.cars);
      if (c) opts.push({ source: 'car', ref: c.car, distance: c.distance, label: msg('Take the {v}', '{v|t} übernehmen', { v: trafficLabel(c.car) }), sub: c.car.isPolice ? 'K: blue light' : c.car.isTaxi ? msg('Earn money with passengers', 'Fahrgäste fahren und verdienen') : null });
      const l = findTakeableCar(p, traffic.cars, { parked: true, maxSpeed: Infinity });
      if (l) opts.push({ source: 'car', ref: l.car, distance: l.distance, label: msg('Get in the {v}', 'Einsteigen: {v|t}', { v: trafficLabel(l.car) }), sub: null, parked: true });
      const tq = findTakeableCar(p, traffic.quads);
      if (tq) opts.push({ source: 'trafficQuad', ref: tq.car, distance: tq.distance, label: msg('Take the quad', 'Quad übernehmen'), sub: null });
      const lq = findTakeableCar(p, traffic.quads, { parked: true, maxSpeed: Infinity });
      if (lq) opts.push({ source: 'trafficQuad', ref: lq.car, distance: lq.distance, label: 'Get on the quad', sub: null, parked: true });
      const k = findTakeableBike(p, traffic.bikes);
      if (k) opts.push({ source: 'bike', ref: k.bike, distance: k.distance, label: 'Take the bike', sub: null });
      const parkedCar = lotCars.find(p);
      if (parkedCar && pickPoolCar(traffic.cars, parkedCar.car.kind, p.x, p.z)) {
        opts.push({ source: 'lot', ref: parkedCar.car, distance: parkedCar.distance, label: msg('Get in the {v}', 'Einsteigen: {v|t}', { v: trafficLabel({ bodyType: parkedCar.car.kind }) }), sub: null, parked: true });
      }
    }
    if (vbd?.buses?.length) {
      const b = findTakeableBus(p, vbd.buses, vbd.bodies);
      const line = (bus) => (bus.art ? msg('Line {ref} · articulated', 'Linie {ref} · Gelenkbus', { ref: bus.ref }) : msg('Line {ref}', 'Linie {ref}', { ref: bus.ref }));
      if (b) opts.push({ source: 'bus', ref: b.bus, distance: b.distance, label: 'Drive the bus', sub: line(b.bus), tap: 'Drive', parked: !!b.bus.parked });
      else {
        const s = findStoppableBus(p, vbd.buses, vbd.bodies);
        if (s) opts.push({ source: 'bus', ref: s.bus, distance: s.distance, label: msg('Stop the bus', 'Bus anhalten'), sub: line(s.bus), tap: 'Stop', stop: true });
      }
    }
    const pl = ploughs.find(p);
    if (pl) opts.push({ source: 'plough', ref: pl.plough, distance: pl.distance, label: msg('Get in the snow plough', 'Einsteigen: Schneepflug'), sub: msg('Clear streets for money', 'Strassen räumen gegen Lohn'), parked: true });
    const own = garage.find(p);
    if (own) opts.push({ source: 'garage', ref: own.car, distance: own.distance, label: msg('Get in the {v}', 'Einsteigen: {v|t}', { v: own.car.label }), sub: msg('Your car', 'Dein Auto'), parked: true });
    opts.sort((a, b) => a.distance - b.distance);
    return opts[0] ? { kind: 'take', ...opts[0] } : null;
  }

  // --- On its side ----------------------------------------------------------------------------------------------------------
  /** The box of a car left standing (`rec`: collider, trafficBody, dims at x, z, heading) as it lies (`lie` ±1), or on its wheels (0) */
  function layBox(rec, lie) {
    const { x, z, heading, dims, collider, trafficBody } = rec, b = lie ? lyingPose(lie, dims.halfW, dims.top, heading).box : { dx: 0, dz: 0, halfW: dims.halfW, top: dims.top };
    collider.position.x = x + b.dx; collider.position.z = z + b.dz;
    Object.assign(collider.dims, { halfW: b.halfW, top: b.top });
    Object.assign(trafficBody, { x: x + b.dx, z: z + b.dz, prevX: x + b.dx, prevZ: z + b.dz, halfW: b.halfW });
  }
  /** The car on its side next to the pedestrian at `p`: { distance, label, own (a car of the player's garage, or null), right() } or null */
  function lyingAt(p) {
    let best = null;
    const near = (pos, heading, d, make) => {
      if (Number.isFinite(p.y) && Number.isFinite(pos.y) && Math.abs(p.y - pos.y) > 3) return;
      const distance = distanceToBox(d.halfW, d.halfL, pos.x, pos.z, heading, p.x, p.z);
      if (distance <= TAKE_RADIUS.car && (!best || distance < best.distance)) best = { distance, ...make() };
    };
    for (const r of left) if (r.ref.lie) near(r.collider.position, r.heading, r.collider.dims, () => ({ label: trafficLabel(r.ref), own: null, right() { r.ref.lie = 0; layBox(r, 0); moved = true; } }));
    for (const q of garage.cars) if (q.lie && q.collider && !q.held) near(q.collider.position, q.heading, q.collider.dims, () => ({ label: q.label, own: q, right() { garage.right(q); } }));
    return best;
  }

  // --- Left standing ----------------------------------------------------------------------------------------------------
  function addLeft(rec) {
    left.push(rec);
    while (left.length > MAX_LEFT) releaseLeft(left[0]);
  }
  function dropLeft(ref) {
    const rec = left.find((r) => r.ref === ref);
    if (!rec) return;
    dropStandIn(rec.ref);
    left.splice(left.indexOf(rec), 1);
    if (rec.trafficBody && trafficBodies) { const i = trafficBodies.indexOf(rec.trafficBody); if (i >= 0) trafficBodies.splice(i, 1); }
  }
  function releaseLeft(rec) {
    dropLeft(rec.ref);
    if (rec.kind === 'bus') damage?.healBus(rec.ref);
    rec.ref.damage = null; // (whole again in service)
    if (rec.kind === 'traffic') {
      const bay = endBorrow(rec.ref);
      if (bay) returning.push(bay);
      releaseVehicle(rec.ref);
    } else vbd?.release?.(rec.ref);
  }
  // The parked cars back in their bays, once these are clear (not under the player's nose, nor where a vehicle stands)
  function settleBays(player) {
    const others = [...(cm.parkedVehicles || []), ...(car.hidden ? [] : [car])];
    for (let i = returning.length - 1; i >= 0; i--) {
      const parkedCar = lotCars.get(returning[i]);
      if (parkedCar && !bayIsClear(parkedCar, player, others)) continue;
      returnLotBay(returning[i], cm);
      returning.splice(i, 1);
    }
  }
  /** The van of a mission (no body: the T3) as one of the traffic's T3s from here on, as if it had been taken there: the one
   *  farthest away, else one the player has left standing. False if none can be had. */
  function adoptT3() {
    const p = car.position, find = () => pickPoolCar(traffic?.cars, 't3', p.x, p.z);
    let v = find();
    if (!v) {
      const rec = left.find((r) => r.ref.bodyType === 't3');
      if (rec) { releaseLeft(rec); v = find(); }
    }
    if (!v) return false;
    v.paint = [...T3_BLUE];
    v.damage = damage?.vanDamage || null; // (its dents stay with it)
    dropStandIn(v);
    holdVehicle(v);
    setPlayerCarBody({ kind: 'traffic', v, bodyType: 't3', paint: [...T3_BLUE], police: false });
    return true;
  }
  /** The player is out of the car for good (js/gta.js): what it wears stays where it stands, the entity is put away */
  function leaveCar() {
    if (body || adoptT3()) leaveBody();
    else cm.setEntityHidden('car', true);
  }
  /** The car entity's vehicle stays where it stands; the entity is put away */
  function leaveBody() {
    if (!body) return;
    const x = car.position.x, z = car.position.z, heading = car.heading, lie = car.tip?.rising ? 0 : car.tip?.down || 0; // (on its side it stays so, unless the tow truck has it halfway up)
    if (body.own) {
      garage.leave(body.own, { x, z, heading, lie });
    } else if (body.kind === 'traffic' || body.kind === 'quad') {
      // (a car of the traffic, or one of its quads: it stands in the traffic's own draw)
      const v = body.kind === 'quad' ? body.quad.v : body.v;
      if (body.kind === 'quad') quads.unwear();
      parkVehicle(v, { x, z, yaw: heading, y: body.kind === 'quad' ? car.position.y : undefined, lie: body.kind === 'quad' ? 0 : lie });
      const d = car.dims || VEHICLE_SPECS.car.box; // (the T3 wears none)
      const collider = { type: 'takenCar', position: { x, y: car.position.y, z }, heading, dims: { halfW: d.halfW, halfL: d.halfL, top: d.top } };
      const tb = { x, z, prevX: x, prevZ: z, y: car.position.y, sin: Math.sin(heading), cos: Math.cos(heading), halfW: d.halfW, halfL: d.halfL, mass: d.mass, vx: 0, vz: 0, angularVel: 0, parked: 'taken' };
      trafficBodies?.push(tb);
      if (body.kind === 'traffic') standIn(v);
      const rec = { kind: 'traffic', ref: v, x, z, heading, collider, trafficBody: tb, dims: { halfW: d.halfW, halfL: d.halfL, top: d.top } };
      if (v.lie) layBox(rec, v.lie);
      addLeft(rec);
    } else if (body.kind === 'plough') {
      ploughs.unwear({ x, z, heading });
    } else {
      const b = body.bus;
      poseBus(0, true);
      vbd.park(b);
      addLeft({ kind: 'bus', ref: b, x, z, heading });
    }
    setPlayerCarBody(null);
    cm.setEntityHidden('car', true);
  }

  // --- Taking -------------------------------------------------------------------------------------------------------------
  // `place(type, x, z, heading)`: js/gta.js puts the player's entity there (leaving its stand-in where it stood)
  function take(a, { place }) {
    if (a.stop) { flagDown(a.ref); return; }
    if (a.hailing) { dropHail(); return; }
    if (hail && hail.bus !== a.ref) dropHail();
    hail = null;
    if (a.source !== 'garage') tally('taken');
    if (a.source === 'bike') {
      const v = a.ref, yaw = (v.yaw || 0) + (v.yawOffset || 0), who = traffic?.riderSpec?.(v);
      releaseVehicle(v); // (back to the pool: it rides on elsewhere, out of sight)
      const { x, z } = v;
      place('cyclist', x, z, yaw, () => cm.setBikeKind?.(BIKE_KINDS[v.kind], v.paintHex));
      flee(who, x, z, yaw, 0.5, false);
      return;
    }
    if (body) leaveBody(); // (not expected: taking happens on foot)
    if (a.source === 'car') {
      const v = a.ref, wasParked = !!v.parked;
      const x = v.x, z = v.z, yaw = (v.yaw || 0) + (v.yawOffset || 0), speed = wasParked ? 0 : Math.max(0, v.speed || 0);
      dropLeft(v);
      dropStandIn(v); // (rammed before: its dents come along, v.damage)
      holdVehicle(v);
      place('car', x, z, yaw, () => setPlayerCarBody({ kind: 'traffic', v, bodyType: v.bodyType, paint: [...v.paint], police: !!v.isPolice }));
      car.speed = speed * 0.5;
      if (!wasParked) flee(driverSpec(rowOf(v)), x, z, yaw, (car.dims?.halfW ?? 0.9) + 0.5, true, v.bodyType === 'truck' ? 3 : 0.9); // (by the cab's door)
    } else if (a.source === 'lot') {
      const c = a.ref, v = pickPoolCar(traffic.cars, c.kind, c.x, c.z);
      if (!v) return;
      borrowVehicle(v, { key: c.key, paint: c.paint });
      dropStandIn(v);
      v.damage = c.damage || null;
      dropStandIn(c);
      c.damage = null;
      takeLotBay(c.key, cm);
      place('car', c.x, c.z, c.heading, () => setPlayerCarBody({ kind: 'traffic', v, bodyType: v.bodyType, paint: [...v.paint], police: false }));
      car.speed = 0;
    } else if (a.source === 'trafficQuad') {
      const v = a.ref, wasParked = !!v.parked;
      const x = v.x, z = v.z, yaw = (v.yaw || 0) + (v.yawOffset || 0), speed = wasParked ? 0 : Math.max(0, v.speed || 0);
      dropLeft(v);
      holdVehicle(v);
      place('car', x, z, yaw, () => setPlayerCarBody({ kind: 'quad', quad: { v, paint: v.paintHex } }));
      car.speed = speed * 0.5;
      if (!wasParked) flee(traffic?.riderSpec?.(v), x, z, yaw, (car.dims?.halfW ?? 0.6) + 0.5, true, 0);
    } else if (a.source === 'plough') {
      const q = a.ref;
      place('car', q.x, q.z, q.heading, () => setPlayerCarBody({ kind: 'plough', plough: q }));
      car.speed = 0;
    } else if (a.source === 'garage') {
      const q = a.ref;
      garage.take(q);
      place('car', q.x, q.z, q.heading, () => setPlayerCarBody({ kind: 'traffic', v: null, bodyType: q.bodyType, paint: [...q.paint], police: false, own: q }));
      car.speed = 0;
    } else if (a.source === 'bus') {
      const b = a.ref, wasParked = !!b.parked;
      dropLeft(b);
      vbd.hold(b);
      place('car', b.cx, b.cz, b.yaw, () => setPlayerCarBody({ kind: 'bus', bus: b }));
      const spot = clearSpotBeside(b.cx, b.cz, b.yaw, (x, z) => cm.isSpotClear('car', x, z, b.yaw));
      if (spot && (spot.x !== b.cx || spot.z !== b.cz)) cm.placeEntity('car', spot.x, spot.z, b.yaw);
      if (!wasParked) flee(driverSpec(rowOf(b, true)), b.cx, b.cz, b.yaw, BUS.halfW + 0.6, true, (car.dims.halfL - 1.4));
    }
  }

  // --- A bus flagged down ------------------------------------------------------------------------------------------------
  function flagDown(b) {
    dropHail();
    const p = cm.getActiveEntity().position;
    if (vbd.hail(b, p)) hail = { bus: b, x: p.x, z: p.z, t: 0, still: 0 };
  }
  function dropHail() {
    if (hail) vbd.unhail(hail.bus);
    hail = null;
  }
  /** Every frame (js/gta.js): `p` the pedestrian, or null while they may not take a vehicle. Gives back what to take
   *  as soon as the bus stands for them, else null */
  function stepHail(dt, p) {
    if (!hail) return null;
    const b = hail.bus, then = hailStep(hail, p, b, vbd.bodies[vbd.buses.indexOf(b)], dt);
    if (then === 'gone') dropHail();
    return then === 'board' ? { kind: 'take', source: 'bus', ref: b, distance: 0, label: 'Drive the bus', sub: null } : null;
  }

  // --- The driver walking off ---------------------------------------------------------------------------------------------
  const walkerGround = (_owner, x, z) => cm.getGroundHeight(x, z, 'person'), _fist = new THREE.Vector3(), _elbow = new THREE.Vector3();
  let walker = null;
  /** `who`: whoever was seen in it or on it, out at the left; `along`: how far the seat is ahead of (x, z) */
  function flee(who, x, z, yaw, out, horn, along = 0.9) {
    if (!walker) {
      const cast = Object.assign(new Cast({ group: scene, cleanups: [] }, 1), { passersBy: true });
      walker = { cast, f: cast.add({ model: 'm02', seed: 0.58, spec: who }), t: 0 };
    } else if (who) walker.f.become(who);
    const lx = Math.cos(yaw), lz = -Math.sin(yaw); // the left: the driver's door
    walker.x = x + lx * out + Math.sin(yaw) * along;
    walker.z = z + lz * out + Math.cos(yaw) * along;
    // off to the side and back the way the car came, a little
    const dx = lx * 0.8 - Math.sin(yaw) * 0.6, dz = lz * 0.8 - Math.cos(yaw) * 0.6, l = Math.hypot(dx, dz);
    walker.dx = dx / l; walker.dz = dz / l;
    walker.t = 0;
    walker.f.shown = true;
    walker.f.place(walker.x, walker.z, Math.atan2(-walker.dx, -walker.dz), walkerGround);
    if (horn && audio?.ready && audio.enabled) {
      try { audio.emit('horn', { id: walker, x, y: car.position.y, z, heading: yaw, seed: 9 }, { intensity: 0.85, priority: true }); } catch { /* (no sound) */ }
    }
  }
  function updateWalker(dt) {
    if (!walker?.f.shown) return;
    const w = walker;
    w.t += dt;
    // a moment shouting by the car, then away, turning back now and then
    const go = w.t > 1.2 ? 2.1 : 0;
    w.x += w.dx * go * dt; w.z += w.dz * go * dt;
    const { f } = w, turn = wrapAngle((go ? Math.atan2(w.dx, w.dz) : Math.atan2(-w.dx, -w.dz)) - f.yaw), yaw = f.yaw + Math.max(-5 * dt, Math.min(5 * dt, turn));
    f.feeling = 'angry';
    f.mood(go ? 'idle' : 'talk');
    f.step(dt, w.x, w.z, yaw, walkerGround);
    if (!go) { // (a fist in the air)
      f.reach(1, waveTarget(_fist, f, walkerGround(null, w.x, w.z), w.t * 1.6), waveElbow(_elbow, f));
    }
    if (w.t > 9) f.shown = false;
    w.cast.flush();
  }

  // --- Every frame -------------------------------------------------------------------------------------------------------
  function poseBus(dt, solid = false) {
    const b = body?.bus;
    if (!b) return;
    const p = car.position, cp = car.chassisPivot;
    vbd.pose(b, { x: p.x, y: p.y + (cp?.position.y || 0), z: p.z, yaw: car.heading, pitch: cp?.rotation.x || 0, roll: cp?.rotation.z || 0, speed: car.speed || 0, dt, solid, lamps: car.carState?.value });
  }
  let frame = 0, moved = false;
  function update(dt) {
    frame++;
    const active = cm.activeMode === 'car', lit = active && !cm.lightsOut; // (lightsOut: asleep in it, js/camper-sleep-world.js)
    if (body?.kind === 'traffic' && body.model) {
      // the lamps: brake and turn signals from the car's state (js/controllers.js updateCar), the livery
      const s = car.carState?.value, a = body.model.state.array;
      const reversing = active && s?.w > 0.5, x = !active ? (body.model.spec.car ? LAMPS_OUT : 0) : body.model.spec.car && reversing ? 2 : s?.x || 0, y = active ? s?.y || 0 : 0, z = active ? s?.z || 0 : 0;
      // (a PV5's and the lorry's head, tail and reverse lamps go by the instance too)
      const w = isPv5(body.bodyType) ? lampCode(lit, lit && !!cm.highBeam, reversing, body.v?.plate)
        : body.bodyType === 'truck' ? lorryLamps(active, { high: !!cm.highBeam, reverse: reversing }) : a[3];
      if (a[0] !== x || a[1] !== y || a[2] !== z || a[3] !== w) { a[0] = x; a[1] = y; a[2] = z; a[3] = w; body.model.state.needsUpdate = true; }
      if (!active && blue) { siren?.siren(false); }
      else if (active && blue) siren?.siren(true);
    }
    if (body?.kind === 'bus') poseBus(dt, !active);
    quads.update(active);
    if (ploughs.update(dt, active)) moved = true;
    if (garage.update()) moved = true;
    updateWalker(dt);
    // far enough away: back into service
    if (frame % 30 === 0 && (left.length || returning.length)) {
      const e = cm.getActiveEntity()?.position;
      if (e) for (const rec of [...left]) if (shouldRelease(rec, e.x, e.z)) releaseLeft(rec);
      if (e && returning.length) settleBays(e);
    }
  }

  /** K in the patrol car: the blue light and the siren */
  function toggleBlue() {
    if (!body?.police || cm.activeMode !== 'car') return false;
    blue = !blue;
    if (body.model?.bar) setLightbar(body.model.bar, blue);
    siren?.siren(blue);
    return true;
  }

  // --- Saved with the GTA state (js/gta.js) ------------------------------------------------------------------------------
  function state() {
    const d = body?.own ? { kind: 'own', id: body.own.id }
      : body?.kind === 'traffic' ? { kind: 'traffic', bodyType: body.bodyType, paint: body.paint.map((c) => +c.toFixed(4)), police: !!body.police, taxi: body.v?.isTaxi || undefined, lotBay: body.v?.lotBay || undefined }
      : body?.kind === 'bus' ? { kind: 'bus', index: vbd.buses.indexOf(body.bus) }
        : body?.kind === 'quad' ? { kind: 'quad', slot: body.quad.v.slot }
          : body?.kind === 'plough' ? { kind: 'plough', id: body.plough.id } : null;
    if (d) d.damage = damage?.pack();
    return { body: d, ploughs: ploughs.state(), garage: garage.state() };
  }
  function restore(s) {
    if (cm.activeMode !== 'car') cm.setEntityHidden('car', true); // (nothing taken: no car of the player's stands about)
    if (!s) return;
    ploughs.restore(s.ploughs);
    garage.restore(s.garage);
    const hurt = damage?.unpack(s.body?.damage) || null;
    ownBody = s.body?.kind === 'own' && cm.activeMode === 'car' ? s.body.id : null;
    ownDamage = hurt; // (worn once the garage has its cars: wearOwn)
    const plough = s.body?.kind === 'plough' ? ploughs.ploughs.find((q) => q.id === s.body.id) : null;
    if (plough && cm.activeMode === 'car') { plough.damage = hurt; setPlayerCarBody({ kind: 'plough', plough }); return; }
    let quad = null;
    if (s.body?.kind === 'quad' && cm.activeMode === 'car') {
      // (one of the traffic's quads ridden on: the same one if it is free, else another; so too for a quad of the fixed
      // stands there were once, saved without a slot)
      const list = traffic?.quads || [], free = (c) => c && !c.held && !c.parked;
      const v = [list[s.body.slot], ...list].find(free);
      if (v) { holdVehicle(v); v.damage = hurt; quad = { v, paint: v.paintHex }; }
    }
    if (quad && cm.activeMode === 'car') setPlayerCarBody({ kind: 'quad', quad });
    else if (s.body && cm.activeMode === 'car') {
      if (s.body.kind === 'traffic' && traffic) {
        const kind = s.body.bodyType === 'van' ? 'pv5' : s.body.bodyType; // (the minibus the PV5 has taken the place of)
        const fits = (c) => c.bodyType === kind && !!c.isPolice === !!s.body.police && (kind === 'taxi' || !!c.isTaxi === !!s.body.taxi) && !c.held && !c.parked;
        const v = traffic.cars.find((c) => fits(c) && !c.edge) || traffic.cars.find(fits);
        if (v) {
          // (a parked car driven on: its bay stays empty, no second one; the other taken bays come back filled)
          if (s.body.lotBay) { borrowVehicle(v, { key: s.body.lotBay, paint: s.body.paint.map(Math.fround) }); takeLotBay(s.body.lotBay, cm); }
          else if (Array.isArray(s.body.paint) && s.body.paint.length === 3) v.paint = s.body.paint.map(Math.fround);
          holdVehicle(v);
          v.damage = hurt;
          setPlayerCarBody({ kind: 'traffic', v, bodyType: v.bodyType, paint: [...v.paint], police: !!v.isPolice });
        }
      } else if (s.body.kind === 'bus' && vbd?.buses?.[s.body.index]) {
        const b = vbd.buses[s.body.index];
        vbd.hold(b);
        b.damage = hurt;
        setPlayerCarBody({ kind: 'bus', bus: b });
        poseBus(0);
      }
    }
  }

  // The game was saved at the wheel of a car of the player's own: it is worn again once js/homebase-world.js has told
  // the garage its cars (after the saved state is restored)
  function wearOwn() {
    const q = ownBody && garage.cars.find((c) => c.id === ownBody);
    ownBody = null;
    if (!q || body || cm.activeMode !== 'car') return;
    garage.take(q);
    q.damage = ownDamage || q.damage;
    setPlayerCarBody({ kind: 'traffic', v: null, bodyType: q.bodyType, paint: [...q.paint], police: false, own: q });
  }

  return {
    setPlayerCarBody, candidate, take, stepHail, leaveBody, leaveCar, update, toggleBlue, state, restore, wearOwn,
    /** Driving a taken patrol car (the blue light's K, js/gta.js) */
    inPatrolCar: () => !!body?.police && cm.activeMode === 'car',
    blueOn: () => blue,
    get body() { return body; },
    t3Mesh: t3.meshes[0],
    get left() { return left; },
    /** The bays waiting to get their car back */
    get returning() { return returning; },
    /** The colliders of the cars left standing (js/controllers.js parkedVehicles) */
    colliders() { return left.filter((r) => r.collider).map((r) => r.collider).concat(ploughs.colliders(), garage.colliders()); },
    /** Did a plough or a car of the player's go back to its place since the last call? (js/gta.js: the colliders anew) */
    standsMoved() { const m = moved; moved = false; return m; },
    ploughs, garage, standIn, dropStandIn, lyingAt,
    /** Where the pedestrian gets out of the worn body: its footprint and door (js/vehicle-depots.js exitSpots) */
    footprint() {
      if (!body || !car.dims) return null;
      return { halfW: car.dims.halfW, halfL: car.dims.halfL, door: body.kind === 'bus' ? car.dims.halfL - 1.4 : body.kind === 'quad' ? 0 : body.kind === 'plough' ? 1.5 : 0.6 };
    }
  };
}
