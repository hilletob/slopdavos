import { vehicleContact, resolveVehicleContact } from './vehicle-physics.js';
import { PV5_MASS } from './kia-pv5-shape.js';

// The parked cars of the car parks (js/parking.js) are not bolted down: a vehicle that runs into one shoves it. Each is a
// planar rigid body (js/vehicle-physics.js: the same contact as between the player and the traffic) standing on locked
// wheels: struck, it slides and turns against the tyres' grip (more across the car than along it), rocks on its
// springs, pushes the next parked car in turn and stops at walls. A car at rest costs nothing: only the ones set moving
// (awake) are stepped, and they fall asleep again where they come to rest.
//
// A car: { x, z, heading, half, halfWidth, mass, collider } and, kept here, vx, vz, spin (rad/s), pitch, roll (the body
// on its springs, rad, over the ground's slope) with pitchVel, rollVel. The surroundings (env) are the caller's:
//   leave(car)                before the car is moved (out of a spatial index)
//   moved(car)                after it: place it on the ground, move its collider, draw it
//   near(car)                 the solid colliders round it (a parked car's collider has .loose = the car)
//   contact(collider, car, o) does the car's box touch this solid collider? o = { nx, nz, depth }, normal towards the car

/** A parked car's mass by its body, kg (the traffic's, js/vehicle-specs.js TRAFFIC_MASS; the motorhome's its own) */
export const LOOSE_MASS = { sedan: 1600, suv: 1800, camper: 3200, ...PV5_MASS };
const GRIP_ALONG = 2.2, GRIP_ACROSS = 4.2; // m/s²: handbrake on, tyres dragged sideways
const SPIN_GRIP = 1.2, SPIN_DRAG = 0.8; // rad/s² and 1/s
const SPRING = 62, DAMPING = 6.5, LEAN_MAX = 0.11; // the body on its springs
const REST_SPEED = 0.06, REST_SPIN = 0.05, REST_LEAN = 0.002;
const STEP = 0.35; // m: the longest move between two looks at the surroundings
const PIN_TIME = 0.3; // s: how long a car that met a wall counts as backed against it

export function createLooseCars() {
  const awake = new Set();
  const A = {}, B = {}, hit = {}, touch = { nx: 0, nz: 0, depth: 0 };
  let clock = 0;
  const sim = { awake, env: null, wake, drop, strike, step };

  function ready(car) {
    if (car.vx === undefined) {
      car.vx = car.vz = car.spin = 0;
      car.pitch = car.roll = car.pitchVel = car.rollVel = 0;
      car.pinX = car.pinZ = 0; car.pinUntil = -1;
    }
    return car;
  }
  function wake(car) { awake.add(ready(car)); }
  /** The car is gone (taken, or its cell torn down): at rest, out of the stepped ones */
  function drop(car) {
    awake.delete(car);
    if (car.vx !== undefined) car.vx = car.vz = car.spin = car.pitch = car.roll = car.pitchVel = car.rollVel = 0;
  }

  function read(car, body) {
    ready(car);
    body.x = car.x; body.z = car.z;
    body.sin = Math.sin(car.heading); body.cos = Math.cos(car.heading);
    body.halfW = car.halfWidth; body.halfL = car.half;
    body.mass = car.mass;
    body.vx = car.vx; body.vz = car.vz; body.angularVel = car.spin;
    return body;
  }
  function write(car, body) { car.vx = body.vx; car.vz = body.vz; car.spin = body.angularVel; }
  // Backed against a wall on the side it would be pushed to (the push goes along (dx, dz)): it does not give
  const pinned = (car, dx, dz) => car.pinUntil > clock && dx * car.pinX + dz * car.pinZ < -0.5;
  // The body rocks away from the blow ((nx, nz): the direction the blow pushes it, `kick` m/s)
  function rock(car, nx, nz, kick) {
    const s = Math.sin(car.heading), c = Math.cos(car.heading), k = Math.min(10, kick);
    car.pitchVel += (nx * s + nz * c) * k * 0.1;
    car.rollVel -= (nx * c - nz * s) * k * 0.16;
  }

  /**
   * The body `a` ({ x, z, sin, cos, halfW, halfL, mass, vx, vz, angularVel }: the player's vehicle) against the parked
   * `car`. null if they do not touch; else the contact (normal from the car to a): a's velocity is changed in place,
   * the car is shoved and set moving, and `share` is the part of `depth` a has to back out by.
   */
  function strike(a, car) {
    const b = read(car, B);
    if (!vehicleContact(a, b, hit)) return null;
    if (pinned(car, -hit.nx, -hit.nz)) b.mass = 0;
    const speed = resolveVehicleContact(a, b, hit);
    // (a vehicle standing against the car, not pressing: the car stays asleep)
    const give = b.mass > 0 && (speed > REST_SPEED || hit.depth > 0.02) ? a.mass / (a.mass + b.mass) : 0;
    hit.share = 1 - give;
    if (give > 0) {
      sim.env?.leave(car);
      car.x -= hit.nx * hit.depth * give;
      car.z -= hit.nz * hit.depth * give;
      if (speed > 0) {
        write(car, b);
        rock(car, -hit.nx, -hit.nz, hit.impulse / b.mass);
      }
      wake(car);
      sim.env?.moved(car);
    }
    return hit;
  }

  // The moving car against what stands round it: the next parked car is pushed on, a wall stops it
  function collide(car, env) {
    for (const c of env.near(car)) {
      if (c === car.collider) continue;
      const other = c.loose;
      if (other) {
        if (other.taken) continue;
        const a = read(car, A), b = read(other, B);
        if (!vehicleContact(a, b, hit)) continue;
        if (pinned(other, -hit.nx, -hit.nz)) b.mass = 0;
        const speed = resolveVehicleContact(a, b, hit);
        const give = b.mass > 0 ? a.mass / (a.mass + b.mass) : 0;
        car.x += hit.nx * hit.depth * (1 - give);
        car.z += hit.nz * hit.depth * (1 - give);
        if (speed > 0) { write(car, a); rock(car, hit.nx, hit.nz, hit.impulse / a.mass); }
        if (give > 0) {
          env.leave(other);
          other.x -= hit.nx * hit.depth * give;
          other.z -= hit.nz * hit.depth * give;
          if (speed > 0) { write(other, b); rock(other, -hit.nx, -hit.nz, hit.impulse / b.mass); }
          wake(other);
          env.moved(other);
        } else {
          car.pinX = hit.nx; car.pinZ = hit.nz; car.pinUntil = clock + PIN_TIME; // (a row backed against a wall)
        }
      } else if (env.contact(c, car, touch)) {
        const { nx, nz, depth } = touch;
        car.x += nx * depth;
        car.z += nz * depth;
        const vn = car.vx * nx + car.vz * nz;
        if (vn < 0) {
          car.vx -= 1.15 * vn * nx;
          car.vz -= 1.15 * vn * nz;
          car.spin *= 0.6;
          rock(car, nx, nz, -vn);
        }
        car.pinX = nx; car.pinZ = nz; car.pinUntil = clock + PIN_TIME;
      }
    }
  }

  function advance(car, dt, env) {
    const s = Math.sin(car.heading), c = Math.cos(car.heading);
    // The tyres' grip: along the car and across it
    let along = car.vx * s + car.vz * c, across = car.vx * c - car.vz * s;
    along -= Math.sign(along) * Math.min(Math.abs(along), GRIP_ALONG * dt);
    across -= Math.sign(across) * Math.min(Math.abs(across), GRIP_ACROSS * dt);
    car.vx = s * along + c * across;
    car.vz = c * along - s * across;
    car.spin -= Math.sign(car.spin) * Math.min(Math.abs(car.spin), (SPIN_GRIP + Math.abs(car.spin) * SPIN_DRAG) * dt);
    car.x += car.vx * dt;
    car.z += car.vz * dt;
    car.heading += car.spin * dt;
    collide(car, env);
  }

  /** A frame: the cars set moving slide on, push their neighbours, rock out and fall asleep */
  function step(dt, env = sim.env) {
    if (!awake.size || !env) return;
    clock += dt;
    for (const car of [...awake]) {
      if (!awake.has(car)) continue;
      env.leave(car);
      const n = Math.max(1, Math.min(8, Math.ceil(Math.hypot(car.vx, car.vz) * dt / STEP)));
      for (let i = 0; i < n; i++) advance(car, dt / n, env);
      car.pitchVel += (-SPRING * car.pitch - DAMPING * car.pitchVel) * dt;
      car.rollVel += (-SPRING * car.roll - DAMPING * car.rollVel) * dt;
      car.pitch = Math.max(-LEAN_MAX, Math.min(LEAN_MAX, car.pitch + car.pitchVel * dt));
      car.roll = Math.max(-LEAN_MAX, Math.min(LEAN_MAX, car.roll + car.rollVel * dt));
      if (Math.hypot(car.vx, car.vz) < REST_SPEED && Math.abs(car.spin) < REST_SPIN
        && Math.abs(car.pitch) < REST_LEAN && Math.abs(car.roll) < REST_LEAN
        && Math.abs(car.pitchVel) < 0.02 && Math.abs(car.rollVel) < 0.02) drop(car);
      env.moved(car);
    }
  }

  return sim;
}
