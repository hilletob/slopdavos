import * as THREE from 'three/webgpu';
import { VEHICLES } from './missions-kit.js';
import { gameClock } from './game-clock.js';
import { QUALITY } from './quality.js';

// js/gta-plough.js
// The GTA mode (js/gta.js, js/gta-takeover.js): the municipal snow ploughs standing ready in winter (PLOUGH_STANDS),
// which the player gets into to clear streets for money (js/side-income.js createSnowJob, js/side-income-jobs.js).
// Like a quad (js/gta-quads.js) a plough is a body the player's car wears (js/gta-takeover.js
// setPlayerCarBody({ kind: 'plough', plough })): the lorry is the plough mission's own model (js/missions-plough.js,
// VEHICLES.plough: cab, spreader, blade, beacons), one built per stand the first time the player comes near in
// winter. Worn, it hangs on the car with its wheels on steering pivots, its size, handling, headlamp places and chase
// camera; left, it stands where it was got out of, solid, and goes back to its stand once the player is far away.
// In summer the ploughs are in their sheds: none stands about (one being driven is driven on).

/** Where the ploughs stand (world frame, js/vehicle-depots.js): beside the road, clear of bays and pavements */
export const PLOUGH_STANDS = [
  // by the Talstrasse at the Bahnhof Davos Platz, in view of where the game begins
  { id: 'plough-platz', x: -667.5, z: 486.4, heading: 2.561, label: 'Bahnhof Davos Platz' },
  // by the Dischmastrasse in Davos Dorf
  { id: 'plough-dorf', x: 782.5, z: -1062.1, heading: 0.315, label: 'Davos Dorf' }
];
/** How close (m) the pedestrian must stand to a plough's outline to get in, its outline, and how far away the player
 *  must be for one left somewhere to go home */
export const PLOUGH_ENTER_RADIUS = 3.5;
export const PLOUGH_FOOTPRINT = { halfW: 1.25, halfL: 3.3 };
export const PLOUGH_RETURN_M = 700;

/** The plough the pedestrian at `player` ({ x, y?, z }) can get into: the nearest standing one within `radius` of its
 *  outline and 3 m of height: { plough, distance } or null */
export function findPlough(player, ploughs, radius = PLOUGH_ENTER_RADIUS) {
  let best = null, bestD = Infinity;
  for (const q of ploughs || []) {
    if (q.held || q.away) continue;
    if (Number.isFinite(player.y) && Number.isFinite(q.y) && Math.abs(player.y - q.y) > 3) continue;
    const sn = Math.sin(q.heading || 0), cs = Math.cos(q.heading || 0), dx = player.x - q.x, dz = player.z - q.z;
    const d = Math.hypot(Math.max(0, Math.abs(dx * cs - dz * sn) - PLOUGH_FOOTPRINT.halfW), Math.max(0, Math.abs(dx * sn + dz * cs) - PLOUGH_FOOTPRINT.halfL));
    if (d <= radius && d < bestD) { best = q; bestD = d; }
  }
  return best ? { plough: best, distance: bestD } : null;
}

const SHOW_RADIUS = QUALITY.mobile ? 180 : 420;
const LIGHTS = { headlight: [0.82, 1.62], zFront: 3.05 }; // (the plough lamps on their posts, js/missions-plough.js LAMPS)
const BLADE_UP = 0.32, BLADE_ANGLE = 0.384;

export function createPloughs({ scene, cm, trafficBodies = null }) {
  const car = cm.entities.car;
  const group = new THREE.Group();
  group.name = 'GtaPloughs';
  scene.add(group);
  // { id, home, x, z, heading, held, away (summer: in its shed), model, collider, body }
  const ploughs = PLOUGH_STANDS.map((s) => ({ id: s.id, home: s, x: s.x, z: s.z, heading: s.heading, held: false, away: true, model: null, collider: null, body: null }));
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
    if (q.away || q.held) return;
    const y = q.y = ground(q.x, q.z);
    const d = { halfW: PLOUGH_FOOTPRINT.halfW, halfL: PLOUGH_FOOTPRINT.halfL, top: 2.95, mass: 14000 };
    q.collider = { type: 'takenCar', position: { x: q.x, y, z: q.z }, heading: q.heading, dims: d };
    if (trafficBodies) {
      q.body = { x: q.x, z: q.z, prevX: q.x, prevZ: q.z, y, sin: Math.sin(q.heading), cos: Math.cos(q.heading), halfW: d.halfW, halfL: d.halfL, mass: d.mass, vx: 0, vz: 0, angularVel: 0, parked: 'taken' };
      trafficBodies.push(q.body);
    }
    if (q.model) place(q);
  }
  // (the model: the mission's lorry, its wheels each on a pivot that steers, js/controllers.js updateCar)
  function modelOf(q) {
    if (q.model) return q.model;
    const m = VEHICLES.plough();
    const wheels = m.wheels.map((w) => {
      const steerPivot = new THREE.Group();
      steerPivot.position.copy(w.mesh.position);
      w.mesh.position.set(0, 0, 0);
      steerPivot.add(w.mesh);
      m.group.add(steerPivot);
      return { steerPivot, tire: w.mesh, isFront: w.front };
    });
    m.blade.position.y = BLADE_UP;
    q.model = { root: m.group, wheels, blade: m.blade, spinner: m.spinner, pose: m.pose, drive: m.drive, dims: m.dims, chase: m.chase };
    return q.model;
  }
  // on the slope, like the stand-ins of js/gta.js
  function place(q) {
    const v = q.model.root, fx = Math.sin(q.heading), fz = Math.cos(q.heading), L = 1.55, T = 0.86;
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
    for (const q of ploughs) {
      if (q.held) continue;
      const near = !q.away && Math.hypot(q.x - p.x, q.z - p.z) < SHOW_RADIUS;
      if (near && !q.model) { group.add(modelOf(q).root); place(q); } else if (near && !q.model.root.visible) place(q); // (the terrain may have sharpened)
      if (q.model) q.model.root.visible = near;
    }
  }

  // --- The driven one -----------------------------------------------------------------------------------------------------
  let worn = null;
  /** The player's car wears plough q: what js/gta-takeover.js gives the car (size, handling, lamps, camera) */
  function wear(q) {
    const m = modelOf(q);
    worn = q;
    q.held = true;
    q.away = false;
    drop(q);
    m.root.visible = true;
    m.root.position.set(0, 0, 0);
    m.root.rotation.set(0, 0, 0);
    car.chassisPivot.add(m.root);
    for (const w of m.wheels) car.mesh.add(w.steerPivot);
    return {
      wheels: m.wheels, wheelRadius: 0.48, dims: m.dims, drive: m.drive, lightSpec: LIGHTS,
      label: 'Snow plough', chaseDistance: m.chase[0], chaseHeight: m.chase[1]
    };
  }
  /** Off the car again; with a pose, the plough stands there */
  function unwear(pose = null) {
    if (!worn) return;
    const q = worn, m = q.model;
    worn = null;
    for (const w of m.wheels) { w.steerPivot.rotation.set(0, 0, 0); m.root.add(w.steerPivot); }
    group.add(m.root);
    m.blade.position.y = BLADE_UP;
    m.blade.rotation.y = 0;
    q.held = false;
    if (pose) { q.x = pose.x; q.z = pose.z; q.heading = pose.heading; }
    stand(q);
    place(q);
  }

  let frame = 0, blade = false;
  function update(dt, active) {
    frame++;
    if (worn) {
      const m = worn.model;
      // the blade down and swung to the kerb while there is snow to clear, up otherwise; the spinner turns when driving
      const y = blade ? 0 : BLADE_UP, yaw = blade ? -BLADE_ANGLE : 0;
      m.blade.position.y += (y - m.blade.position.y) * Math.min(1, dt * 4);
      m.blade.rotation.y += (yaw - m.blade.rotation.y) * Math.min(1, dt * 3);
      m.spinner.rotation.y += dt * (active && Math.abs(car.speed || 0) > 0.5 ? 14 : 0);
      m.pose?.(m.root, car, dt);
    }
    if (frame % 30 !== 1) return false;
    const p = cm.getActiveEntity()?.position;
    if (!p) return false;
    const winter = gameClock.season === 'winter';
    let moved = false;
    for (const q of ploughs) {
      if (q.held) continue;
      const far = Math.hypot(p.x - q.x, p.z - q.z) > PLOUGH_RETURN_M && Math.hypot(p.x - q.home.x, p.z - q.home.z) > PLOUGH_RETURN_M / 4;
      const offStand = Math.hypot(q.x - q.home.x, q.z - q.home.z) > 0.5;
      // (the season turns at midnight: the ploughs come out and go in while the player is not looking at them)
      if (q.away === winter || (offStand && far)) {
        if (offStand && far) { q.x = q.home.x; q.z = q.home.z; q.heading = q.home.heading; }
        q.away = !winter;
        stand(q);
        moved = true;
      }
    }
    showNear(p);
    return moved; // (the colliders want to know, js/gta.js)
  }

  return {
    ploughs, wear, unwear, update,
    find: (p) => findPlough(p, ploughs),
    get worn() { return worn; },
    /** The blade down (there is snow to clear) or up */
    setBlade(down) { blade = !!down; },
    colliders: () => ploughs.filter((q) => q.collider).map((q) => q.collider),
    state: () => ploughs.map((q) => ({ id: q.id, x: +q.x.toFixed(2), z: +q.z.toFixed(2), heading: +q.heading.toFixed(4) })),
    restore(list) {
      for (const s of Array.isArray(list) ? list : []) {
        const q = ploughs.find((c) => c.id === s.id);
        if (!q || q.held || ![s.x, s.z, s.heading].every(Number.isFinite)) continue;
        q.x = s.x; q.z = s.z; q.heading = s.heading;
        stand(q);
      }
    }
  };
}
