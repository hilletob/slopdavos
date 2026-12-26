import * as THREE from 'three/webgpu';
import { BODY_SPECS, LAMPS_OUT, OWN_PLATE, buildCarGeometry, createLoftedCarMaterial, buildSteerableWheelGeo } from './actor-models.js';
import { distanceToBox, TAKE_RADIUS } from './hijack.js';
import { TRAFFIC_MASS, TRAFFIC_MASS_DEFAULT } from './vehicle-specs.js';
import { lyingPose } from './vehicle-dynamics.js';
import { QUALITY } from './quality.js';
import { drawnHeight, loadYards, springs, wheelPlane } from './drawn-ground.js';
import { ownPlate } from './plates.js';
import { showDamage, undent } from './vehicle-damage-view.js';
import { packDamage, unpackDamage } from './vehicle-damage.js';

// js/gta-garage.js
// The GTA mode (js/gta.js, js/gta-takeover.js): the cars that come with the player's homes (js/homebase.js
// garageCars), standing in the bays of their yards. One is got into like a car parked in a car park, and from there
// on it is a taken car like any other (js/gta-takeover.js setPlayerCarBody({ kind: 'traffic', own: car, … }): the
// traffic's body in the car's paint, with the model's livelier drive); this module draws and keeps the ones standing.
// They stand on the ground as it is drawn (js/drawn-ground.js), on their four wheels, and each carries a plate of its own.
// Left somewhere, a car stands where it was got out of, solid, and is back in its bay once the player is far away.
// What it has been through stays with it (q.damage, js/gta-damage.js), in the bay and in the save too.
// setCars() says which cars there are: a home bought brings its cars, a home full of WEF tenants loses them (one the
// player is driving just then is driven on, and goes when it has been left behind).

/** How far away (m) the player must be for a car left somewhere to be back in its bay */
export const GARAGE_RETURN_M = 500;
const SHOW_RADIUS = QUALITY.mobile ? 160 : 420;

/** The outline of a body of the traffic: { halfW, halfL, top } */
export function carOutline(bodyType) {
  const spec = BODY_SPECS[bodyType] || BODY_SPECS.sedan;
  return { halfW: Math.max(...spec.halfWidth.map((w) => w[1])), halfL: (spec.zFront - spec.zRear) / 2, top: spec.top ?? 1.55 };
}

/** The standing car the pedestrian at `player` ({ x, y?, z }) can get into: { car, distance } or null */
export function findGarageCar(player, cars, radius = TAKE_RADIUS.car) {
  let best = null, bestD = Infinity;
  for (const q of cars || []) {
    if (q.held || q.gone || q.lie) continue; // (on its side: the tow truck, js/gta-damage.js towOffer)
    if (Number.isFinite(player.y) && Number.isFinite(q.y) && Math.abs(player.y - q.y) > 3) continue;
    const d = distanceToBox(q.dims.halfW, q.dims.halfL, q.x, q.z, q.heading, player.x, player.z);
    if (d <= radius && d < bestD) { best = q; bestD = d; }
  }
  return best ? { car: best, distance: bestD } : null;
}

export function createGarage({ scene, cm, trafficBodies = null }) {
  const group = new THREE.Group();
  group.name = 'GtaGarage';
  scene.add(group);
  // { id, base, bodyType, label, tune, paint, plate, home: { x, z, heading }, x, z, heading, y, stance, dims, held, gone, visual, collider, body }
  let cars = [];
  const saved = new Map(); // where the cars stood when the game was saved (restore() may come before setCars())
  // How q stands on its four wheels (js/drawn-ground.js wheelPlane); true when that is new
  function settle(q) {
    const { wheelZ, wheelX } = BODY_SPECS[q.bodyType] || BODY_SPECS.sedan, was = q.stance;
    const s = q.stance = wheelPlane(q.x, q.z, q.heading, wheelZ, wheelX, (x, z) => drawnHeight(x, z, q.y));
    q.y = s.y;
    if (q.collider) q.collider.position.y = s.y;
    return !was || ['y', 'pitch', 'roll', 'warp'].some((k) => Math.abs(s[k] - was[k]) > 1e-3);
  }
  // The yard under it may only be known a moment later
  function awaitYards(q) {
    loadYards(q.x, q.z).then((fresh) => { if (fresh) for (const c of cars) if (!c.held && settle(c) && c.visual) place(c); });
  }

  function drop(q) {
    const i = trafficBodies && q.body ? trafficBodies.indexOf(q.body) : -1;
    if (i >= 0) trafficBodies.splice(i, 1);
    q.body = null;
    q.collider = null;
  }
  /** Solid where it stands */
  function stand(q) {
    drop(q);
    if (q.held) return;
    q.y = undefined;
    settle(q);
    // (on its side, where it was left so: the box it fills there)
    const y = q.y, l = q.lie ? lyingPose(q.lie, q.dims.halfW, q.dims.top, q.heading).box : null, d = l ? { ...q.dims, halfW: l.halfW, top: l.top } : q.dims;
    const x = q.x + (l ? l.dx : 0), z = q.z + (l ? l.dz : 0);
    q.collider = { type: 'takenCar', position: { x, y, z }, heading: q.heading, dims: { halfW: d.halfW, halfL: d.halfL, top: d.top } };
    if (trafficBodies) {
      q.body = { x, z, prevX: x, prevZ: z, y, sin: Math.sin(q.heading), cos: Math.cos(q.heading), halfW: d.halfW, halfL: d.halfL, mass: d.mass, vx: 0, vz: 0, angularVel: 0, parked: 'taken' };
      trafficBodies.push(q.body);
    }
    if (q.visual) place(q);
    awaitYards(q);
  }

  // The standing car's model: the traffic's body in its paint (the shared material: no shader of its own) on wheels of
  // its own rims
  const wheelGeo = {};
  function modelOf(q) {
    const spec = BODY_SPECS[q.bodyType] || BODY_SPECS.sedan;
    const geo = buildCarGeometry(spec, false);
    geo.setAttribute('paintColor', new THREE.InstancedBufferAttribute(new Float32Array(q.paint), 3));
    geo.setAttribute('carState', new THREE.InstancedBufferAttribute(new Float32Array([LAMPS_OUT, 0, 0, OWN_PLATE + q.plate]), 4));
    const mesh = new THREE.InstancedMesh(geo, createLoftedCarMaterial(spec), 1);
    mesh.setMatrixAt(0, new THREE.Matrix4());
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.userData.keepCpu = true; // (js/gpu-memory.js: a dent is pushed into the vertices, js/vehicle-damage-view.js)
    const root = new THREE.Group();
    root.name = `GarageCar_${q.id}`;
    root.add(mesh);
    const wheelMat = createLoftedCarMaterial(spec, true);
    for (const side of [-1, 1]) {
      const g = wheelGeo[`${spec.name}|${side}`] ||= buildSteerableWheelGeo(spec, side);
      for (const wz of [spec.wheelZ, -spec.wheelZ]) {
        const tire = new THREE.Mesh(g, wheelMat);
        tire.position.set(side * spec.wheelX, spec.wheelRadius, wz);
        tire.castShadow = true;
        // (warp > 0: the ground stands higher under the front left wheel and the rear right one)
        tire.userData = { rest: spec.wheelRadius, warp: side * Math.sign(wz) };
        root.add(tire);
      }
    }
    return root;
  }
  /** Its dents, or the whole body again (q.damage: js/gta-damage.js) */
  function dress(q) {
    const mesh = q.visual?.children[0], spec = BODY_SPECS[q.bodyType] || BODY_SPECS.sedan;
    if (!mesh) return;
    if (q.damage) showDamage(mesh, q.damage, { halfW: q.dims.halfW, halfL: spec.zFront, lamps: { front: spec.headlight, rear: spec.taillight } });
    else undent(mesh);
  }
  // On its wheels as settle() found the ground: pitched and rolled with it, the springs taking up a kerb under one wheel or a twist
  function place(q) {
    const v = q.visual, { y, pitch, roll, warp } = q.stance;
    const { up, down, lift } = springs(warp);
    v.position.set(q.x, y + lift, q.z);
    v.rotation.order = 'YXZ';
    v.rotation.set(pitch, q.heading, roll);
    for (const tire of v.children) if (tire.userData.warp) tire.position.y = tire.userData.rest + (tire.userData.warp * warp > 0 ? up : -down);
    if (q.lie) {
      const L = lyingPose(q.lie, q.dims.halfW, q.dims.top, q.heading);
      v.position.x += L.dx; v.position.y += L.dy; v.position.z += L.dz;
      v.rotation.z = roll + L.a;
    }
    v.updateMatrixWorld(true);
  }
  /** Back on its wheels, where it is */
  function right(q) {
    q.lie = 0;
    stand(q);
    changed = true;
  }
  let looks = 0;
  function showNear(p) {
    looks++;
    for (const q of cars) {
      const near = !q.held && Math.hypot(q.x - p.x, q.z - p.z) < SHOW_RADIUS;
      if (near && !q.visual) { q.visual = modelOf(q); group.add(q.visual); dress(q); settle(q); place(q); }
      // (now and then again: the raised sidewalks come with the cells of js/world-stream.js on a phone, a cell of yards
      // that could not be fetched is asked for once more)
      else if (near && looks % 4 === 0) { if (settle(q) || !q.visual.visible) place(q); awaitYards(q); }
      if (q.visual) q.visual.visible = near;
    }
  }
  function remove(q) {
    drop(q);
    if (q.visual) {
      group.remove(q.visual);
      undent(q.visual.children[0]);
      q.visual.children[0].geometry.dispose(); // (the body's own, with its paint; the wheels' and the materials are shared)
      q.visual = null;
    }
    cars = cars.filter((c) => c !== q);
  }

  let changed = false, frame = 0;
  /** The cars there are now (js/homebase.js garageCars): new ones stand in their bays, the others go */
  function setCars(list) {
    const want = new Map(list.map((c) => [c.id, c]));
    for (const q of [...cars]) {
      if (want.has(q.id)) { q.gone = false; continue; }
      if (q.held) q.gone = true; else remove(q); // (driven just now: it goes once it has been left behind)
      changed = true;
    }
    for (const c of list) {
      if (cars.some((q) => q.id === c.id)) continue;
      const at = saved.get(c.id) || c;
      const outline = carOutline(c.bodyType);
      const q = {
        id: c.id, base: c.base, bodyType: c.bodyType, label: c.label, tune: c.tune, paint: c.paint, plate: ownPlate(c.slot || 0),
        home: { x: c.x, z: c.z, heading: c.heading }, x: at.x, z: at.z, heading: at.heading, y: 0,
        dims: { ...outline, mass: TRAFFIC_MASS[c.bodyType] || TRAFFIC_MASS_DEFAULT }, held: false, gone: false, lie: at.lie || 0, visual: null, collider: null, body: null, damage: at.damage || null
      };
      saved.delete(c.id);
      cars.push(q);
      stand(q);
      changed = true;
    }
  }

  /** The player got into q (js/gta-takeover.js wears its body from here on) */
  function take(q) {
    q.held = true;
    drop(q);
    if (q.visual) q.visual.visible = false;
    changed = true;
  }
  /** The player left q at `pose` ({ x, z, heading }); without one it is back in its bay */
  function leave(q, pose = null) {
    if (!q.held) return;
    q.held = false;
    const at = pose || q.home;
    q.x = at.x; q.z = at.z; q.heading = at.heading; q.lie = at.lie || 0;
    if (!cars.includes(q)) return;
    dress(q);
    stand(q);
    changed = true;
  }
  /** Repaired and back in its bay (js/gta-damage.js) */
  function mend(q) {
    q.damage = null; q.lie = 0;
    dress(q);
    if (q.held) return;
    q.x = q.home.x; q.z = q.home.z; q.heading = q.home.heading;
    stand(q);
    changed = true;
  }

  /** Every frame; true when a car came, went or moved (js/gta.js: the colliders anew) */
  function update() {
    frame++;
    if (frame % 30 === 7) {
      const p = cm.getActiveEntity()?.position;
      if (p) {
        for (const q of [...cars]) {
          if (q.held) continue;
          const away = Math.hypot(p.x - q.x, p.z - q.z);
          if (q.gone) { if (away > 120) { remove(q); changed = true; } continue; }
          const offBay = Math.hypot(q.x - q.home.x, q.z - q.home.z) > 0.5;
          if (offBay && away > GARAGE_RETURN_M && Math.hypot(p.x - q.home.x, p.z - q.home.z) > GARAGE_RETURN_M / 4) {
            q.x = q.home.x; q.z = q.home.z; q.heading = q.home.heading; q.lie = 0;
            stand(q);
            changed = true;
          }
        }
        showNear(p);
      }
    }
    const c = changed;
    changed = false;
    return c;
  }

  return {
    get cars() { return cars; },
    setCars, take, leave, mend, right, dress, update,
    find: (p) => findGarageCar(p, cars),
    colliders: () => cars.filter((q) => q.collider).map((q) => q.collider),
    /** The cars standing away from their bays, those on their side and the damaged ones: [{ id, x, z, heading, lie, damage }] */
    state: () => cars.filter((q) => !q.held && !q.gone && (Math.hypot(q.x - q.home.x, q.z - q.home.z) > 0.5 || q.lie || packDamage(q.damage))).map((q) => ({ id: q.id, x: +q.x.toFixed(2), z: +q.z.toFixed(2), heading: +q.heading.toFixed(4), lie: q.lie || 0, damage: packDamage(q.damage) })),
    restore(list) {
      for (const s of Array.isArray(list) ? list : []) {
        if (typeof s?.id !== 'string' || ![s.x, s.z, s.heading].every(Number.isFinite)) continue;
        const q = cars.find((c) => c.id === s.id);
        const damage = unpackDamage(s.damage), lie = Math.sign(Number(s.lie) || 0);
        if (!q) { saved.set(s.id, { x: s.x, z: s.z, heading: s.heading, lie, damage }); continue; }
        if (q.held) continue;
        q.x = s.x; q.z = s.z; q.heading = s.heading; q.lie = lie;
        q.damage = damage;
        dress(q);
        stand(q);
      }
    }
  };
}
