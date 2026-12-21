import * as THREE from 'three/webgpu';
import { BODY_SPECS, buildCarGeometry, createLoftedCarMaterial, buildSteerableWheelGeo } from './actor-models.js';
import { distanceToBox, TAKE_RADIUS } from './hijack.js';
import { TRAFFIC_MASS, TRAFFIC_MASS_DEFAULT } from './vehicle-specs.js';
import { QUALITY } from './quality.js';

// js/gta-garage.js
// The GTA mode (js/gta.js, js/gta-takeover.js): the cars that come with the player's homes (js/homebase.js
// garageCars), standing in the bays of their yards. One is got into like a car parked in a car park, and from there
// on it is a taken car like any other (js/gta-takeover.js setPlayerCarBody({ kind: 'traffic', own: car, … }): the
// traffic's body in the car's paint, with the model's livelier drive); this module draws and keeps the ones standing.
// Left somewhere, a car stands where it was got out of, solid, and is back in its bay once the player is far away.
// setCars() says which cars there are: a home bought brings its cars, a home full of WEF tenants loses them (one the
// player is driving just then is driven on, and goes when it has been left behind).

/** How far away (m) the player must be for a car left somewhere to be back in its bay */
export const GARAGE_RETURN_M = 500;
const SHOW_RADIUS = QUALITY.mobile ? 160 : 420;

/** The outline of a body of the traffic: { halfW, halfL, top } */
export function carOutline(bodyType) {
  const spec = BODY_SPECS[bodyType] || BODY_SPECS.sedan;
  return { halfW: Math.max(...spec.halfWidth.map((w) => w[1])), halfL: (spec.zFront - spec.zRear) / 2, top: bodyType === 'van' ? 2.0 : 1.55 };
}

/** The standing car the pedestrian at `player` ({ x, y?, z }) can get into: { car, distance } or null */
export function findGarageCar(player, cars, radius = TAKE_RADIUS.car) {
  let best = null, bestD = Infinity;
  for (const q of cars || []) {
    if (q.held || q.gone) continue;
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
  // { id, base, bodyType, label, tune, paint, home: { x, z, heading }, x, z, heading, y, dims, held, gone, visual, collider, body }
  let cars = [];
  const saved = new Map(); // where the cars stood when the game was saved (restore() may come before setCars())
  const ground = (x, z, y) => cm.getGroundHeight(x, z, 'car', y);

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
    const y = q.y = ground(q.x, q.z);
    const d = q.dims;
    q.collider = { type: 'takenCar', position: { x: q.x, y, z: q.z }, heading: q.heading, dims: { halfW: d.halfW, halfL: d.halfL, top: d.top } };
    if (trafficBodies) {
      q.body = { x: q.x, z: q.z, prevX: q.x, prevZ: q.z, y, sin: Math.sin(q.heading), cos: Math.cos(q.heading), halfW: d.halfW, halfL: d.halfL, mass: d.mass, vx: 0, vz: 0, angularVel: 0, parked: 'taken' };
      trafficBodies.push(q.body);
    }
    if (q.visual) place(q);
  }

  // The standing car's model: the traffic's body in its paint (the shared lofted material: no shader of its own) on
  // the traffic's wheels
  const wheelGeo = {};
  function modelOf(q) {
    const spec = BODY_SPECS[q.bodyType] || BODY_SPECS.sedan;
    const geo = buildCarGeometry(spec, false);
    geo.setAttribute('paintColor', new THREE.InstancedBufferAttribute(new Float32Array(q.paint), 3));
    geo.setAttribute('carState', new THREE.InstancedBufferAttribute(new Float32Array(4), 4));
    const mesh = new THREE.InstancedMesh(geo, createLoftedCarMaterial(spec), 1);
    mesh.setMatrixAt(0, new THREE.Matrix4());
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const root = new THREE.Group();
    root.name = `GarageCar_${q.id}`;
    root.add(mesh);
    const wheelMat = createLoftedCarMaterial(BODY_SPECS.sedan, 0xffbe14); // (the traffic's, cached)
    const scale = spec.wheelRadius / 0.35;
    for (const side of [-1, 1]) {
      const g = wheelGeo[side] ||= buildSteerableWheelGeo(BODY_SPECS.sedan, side);
      for (const wz of [spec.wheelZ, -spec.wheelZ]) {
        const tire = new THREE.Mesh(g, wheelMat);
        tire.position.set(side * spec.wheelX, spec.wheelRadius, wz);
        tire.scale.setScalar(scale);
        tire.castShadow = true;
        root.add(tire);
      }
    }
    q.wheelbase = spec.wheelZ;
    q.track = spec.wheelX;
    return root;
  }
  // on the slope, like the stand-ins of js/gta.js
  function place(q) {
    const v = q.visual, fx = Math.sin(q.heading), fz = Math.cos(q.heading), L = q.wheelbase, T = q.track;
    const y = q.y = ground(q.x, q.z);
    if (q.collider) q.collider.position.y = y;
    v.position.set(q.x, y, q.z);
    v.rotation.order = 'YXZ';
    const front = ground(q.x + fx * L, q.z + fz * L, y), back = ground(q.x - fx * L, q.z - fz * L, y);
    const left = ground(q.x + fz * T, q.z - fx * T, y), right = ground(q.x - fz * T, q.z + fx * T, y);
    v.rotation.set(Math.atan2(back - front, 2 * L), q.heading, Math.atan2(left - right, 2 * T));
    v.updateMatrixWorld(true);
  }
  function showNear(p) {
    for (const q of cars) {
      const near = !q.held && Math.hypot(q.x - p.x, q.z - p.z) < SHOW_RADIUS;
      if (near && !q.visual) { q.visual = modelOf(q); group.add(q.visual); place(q); } else if (near && !q.visual.visible) place(q); // (the terrain may have sharpened)
      if (q.visual) q.visual.visible = near;
    }
  }
  function remove(q) {
    drop(q);
    if (q.visual) {
      group.remove(q.visual);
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
        id: c.id, base: c.base, bodyType: c.bodyType, label: c.label, tune: c.tune, paint: c.paint,
        home: { x: c.x, z: c.z, heading: c.heading }, x: at.x, z: at.z, heading: at.heading, y: 0,
        dims: { ...outline, mass: TRAFFIC_MASS[c.bodyType] || TRAFFIC_MASS_DEFAULT }, held: false, gone: false, visual: null, collider: null, body: null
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
    q.x = at.x; q.z = at.z; q.heading = at.heading;
    if (!cars.includes(q)) return;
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
            q.x = q.home.x; q.z = q.home.z; q.heading = q.home.heading;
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
    setCars, take, leave, update,
    find: (p) => findGarageCar(p, cars),
    colliders: () => cars.filter((q) => q.collider).map((q) => q.collider),
    /** The cars standing away from their bays: [{ id, x, z, heading }] */
    state: () => cars.filter((q) => !q.held && !q.gone && Math.hypot(q.x - q.home.x, q.z - q.home.z) > 0.5).map((q) => ({ id: q.id, x: +q.x.toFixed(2), z: +q.z.toFixed(2), heading: +q.heading.toFixed(4) })),
    restore(list) {
      for (const s of Array.isArray(list) ? list : []) {
        if (typeof s?.id !== 'string' || ![s.x, s.z, s.heading].every(Number.isFinite)) continue;
        const q = cars.find((c) => c.id === s.id);
        if (!q) { saved.set(s.id, { x: s.x, z: s.z, heading: s.heading }); continue; }
        if (q.held) continue;
        q.x = s.x; q.z = s.z; q.heading = s.heading;
        stand(q);
      }
    }
  };
}
