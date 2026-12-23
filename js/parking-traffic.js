import { lotCars, takeLotBay, returnLotBay, paintLotCar, looseParkedCars } from './parking.js';
import { pickPoolCar, parkVehicle, releaseVehicle, inService } from './hijack.js';
import { leavePath, arrivePath, pathAt, speedBefore } from './bay-moves.js';
import { TRAFFIC_MASS, TRAFFIC_MASS_DEFAULT } from './vehicle-specs.js';
import { ROAD_TOP } from './terrain.js';

// The parked cars and the traffic are one town: round the player, now and then a car parked in a bay beside a street
// pulls out and drives off, and a car of the traffic coming along such a street turns into the bay left empty and
// parks. Only the bays that lie at a lane (js/traffic.js kerb.laneNear: no aisles, no deep car parks), and only a few
// at a time.
// - Leaving: the parked car (an instance of js/parking.js) becomes a car of the traffic's pool wearing its paint (as
//   when the player gets into one, js/hijack.js), its bay goes empty (takeLotBay), and it drives itself along a curve
//   (js/bay-moves.js: forwards out of a bay along the street, backwards out of one it stands in nose first) onto the
//   lane, where the traffic's driving takes over (kerb.join).
// - Arriving: a car of the right body coming up the lane of an empty bay is taken off its lane, slows, turns in and
//   stops; then the bay's own car is back, in the newcomer's paint and standing as it stopped, and the traffic's car
//   goes back to the pool. To a bay that stays empty a car of the pool is sent: it appears out of sight up the bay's
//   street and comes driving along. A bay nobody came to gets its car back unseen once the player is far away.
// While it manoeuvres a car is solid for the player (controllers.manoeuvringVehicles) and the traffic brakes behind it
// (trafficBodies); it waits for the player in its way, and the player can get into it (it is a car left standing).

const REACH = 10; // m from a bay's centre to its lane
const NEAR = 18, FAR = 130; // m from the player: where cars pull out
const EMPTY_MAX = 5, MOVES_MAX = 2;
const CRUISE = 2.8, CRUISE_BACK = 1.7; // m/s in the turn
const RETURN_DISTANCE = 170; // m: an empty bay nobody parked in is filled unseen beyond this
const KINDS = new Set(['sedan', 'suv', 'pv5', 'pv5cargo']); // (the bodies the traffic has too: no motorhomes)
// How much lower (m) a bay's car stands than one on the roadway: its lift (js/parking.js pose) is that of the ground it is on
const below = (car) => (car.lift ?? ROAD_TOP) - ROAD_TOP;

export function createParkingTraffic({ traffic, cm, trafficBodies }) {
  const kerb = traffic?.kerb;
  if (!kerb) return { update() {}, moves: [], empty: new Map() };
  const moves = [];
  const empty = new Map(); // the bays whose car drove off: key → { key, since, access, serving }
  const obstacles = cm.manoeuvringVehicles = [];
  const at = {};
  let clock = 0, leaveIn = 5, scanIn = 0;

  // The lane a bay lies at and the way between them, or null
  function access(pose, arriving, run) {
    const lane = kerb.laneNear(pose.x, pose.z, REACH);
    if (!lane) return null;
    const path = arriving ? arrivePath(pose, lane, lane, run) : leavePath(pose, lane, lane);
    if (!path) return null;
    const s = lane.s + path.along;
    if (s < 6 || s > lane.e.len - 8) return null;
    return { lane, path, s };
  }
  // Nothing solid stands in the car's way along the path (its own collider aside)
  function clear(path, car, from) {
    for (let d = from; ; d += 1.2) {
      const p = pathAt(path, Math.min(d, path.len), at);
      for (const c of cm.nearColliders(p.x, p.z, car.half + 2)) {
        if (c === car.collider) continue;
        if (cm.boxContact(c, p.x, car.y + 0.25, p.z, p.heading, car.halfWidth + 0.1, car.half + 0.1, car.top, null)) return false;
      }
      if (d >= path.len) return true;
    }
  }
  const busyNear = (x, z, r) => moves.some((m) => Math.hypot(m.v.x - x, m.v.z - z) < r || Math.hypot(m.car.x - x, m.car.z - z) < r);

  function begin(move) {
    const { v, car } = move;
    move.obstacle = { position: { x: v.x, y: car.y, z: v.z }, heading: v.yaw, dims: { halfW: v.halfWidth, halfL: v.half, top: car.top } };
    move.body = { x: v.x, z: v.z, prevX: v.x, prevZ: v.z, y: car.y, sin: Math.sin(v.yaw), cos: Math.cos(v.yaw), halfW: v.halfWidth, halfL: v.half,
      mass: TRAFFIC_MASS[v.bodyType] || TRAFFIC_MASS_DEFAULT, vx: 0, vz: 0, angularVel: 0, parked: 'manoeuvre' };
    obstacles.push(move.obstacle);
    trafficBodies.push(move.body);
    // (the turn signal: to the side the way leads)
    const p0 = move.path.pts[0], p1 = move.path.pts[move.path.pts.length - 1];
    const right = (p1.x - p0.x) * Math.cos(p0.heading) - (p1.z - p0.z) * Math.sin(p0.heading);
    move.blink = right > 0 ? 1 : -1;
    move.dist = 0; move.time = 0; move.waited = 0;
    moves.push(move);
  }
  function end(move) {
    const i = moves.indexOf(move), j = obstacles.indexOf(move.obstacle), k = trafficBodies.indexOf(move.body);
    if (i >= 0) moves.splice(i, 1);
    if (j >= 0) obstacles.splice(j, 1);
    if (k >= 0) trafficBodies.splice(k, 1);
    move.v.kerbLift = 0;
    move.v.blink = 0;
    const slot = empty.get(move.key);
    if (slot) slot.serving = false;
  }

  // --- Leaving ---------------------------------------------------------------------------------------------------------
  function tryLeave(player) {
    const pool = [];
    for (const c of lotCars.all()) {
      if (c.taken || c.ownBody || c.stays || !KINDS.has(c.kind) || looseParkedCars.awake.has(c)) continue;
      const d = Math.hypot(c.x - player.x, c.z - player.z);
      if (d > NEAR && d < FAR) pool.push(c);
    }
    for (let tries = 0; tries < 10 && pool.length; tries++) {
      const car = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      if (busyNear(car.x, car.z, 25)) continue;
      const a = access(car, false);
      if (!a || !clear(a.path, car, 1.5) || !kerb.laneFree(a.lane.e, a.lane.lane, a.s, car.half + 10)) continue;
      const v = pickPoolCar(traffic.cars, car.kind, player.x, player.z);
      if (!v) return false;
      parkVehicle(v, { x: car.x, z: car.z, yaw: car.heading, y: car.y });
      v.paint = [...car.paint];
      v.kerbLift = below(car);
      takeLotBay(car.key, cm);
      empty.set(car.key, { key: car.key, since: clock, access: undefined, serving: true, sent: undefined });
      begin({ leaving: true, v, car, key: car.key, path: a.path, lane: a.lane, s: a.s, speed: 0 });
      return true;
    }
    return false;
  }

  // --- Arriving --------------------------------------------------------------------------------------------------------
  function tryArrive(slot, car, player) {
    if (slot.access === undefined) slot.access = access(car, true, 12);
    const a = slot.access;
    if (!a) return false;
    const { e, lane } = a.lane;
    const turnAt = a.s + a.path.curveFrom; // where on the lane the turn into the bay begins
    for (const v of traffic.cars) {
      if (v.edge !== e || v.lane !== lane || v.conn || v.bodyType !== car.kind || v.isPolice || v.isTaxi || !inService(v)) continue;
      if (Math.abs(v.dl) > 0.25 || v.impactTime > 0) continue;
      const run = turnAt - v.s;
      if (run > 40 || run < Math.max(5, (v.speed * v.speed - CRUISE * CRUISE) / (2 * 2.6))) continue;
      if (Math.hypot(car.x - player.x, car.z - player.z) < 14 || busyNear(car.x, car.z, 25)) return false;
      const path = arrivePath(car, a.lane, a.lane, run);
      if (!clear(path, car, path.curveFrom)) { slot.access = null; return false; }
      const speed = v.speed;
      parkVehicle(v, { x: v.x, z: v.z, yaw: v.yaw, y: v.y });
      slot.serving = true;
      begin({ leaving: false, v, car, key: slot.key, path, lane: a.lane, s: a.s, speed });
      return true;
    }
    return false;
  }
  // Nobody came by: a car of the pool sets out for the bay, from up its street where the camera does not see it
  function send(slot, car, player) {
    const a = slot.access;
    if (!a) return;
    const { e, lane } = a.lane;
    const s = Math.max(car.half + 3, a.s + a.path.curveFrom - 38);
    if (a.s + a.path.curveFrom - s < 10) return;
    const x = e.sx + e.dx * s + e.rx * e.lanes[lane], z = e.sz + e.dz * s + e.rz * e.lanes[lane];
    if (Math.hypot(x - player.x, z - player.z) < 25 || kerb.seen(x, z, 4) || !kerb.laneFree(e, lane, s, car.half + 8)) return;
    const v = pickPoolCar(traffic.cars, car.kind, player.x, player.z);
    if (!v || (v.edge && Math.hypot(v.x - player.x, v.z - player.z) < 200)) return; // (not one driving about near by)
    kerb.join(v, e, lane, s, 4);
    slot.sent = clock;
  }
  // The empty bays: one whose cell is gone is forgotten, one far from the player gets its car back, the others wait
  // for a car of the traffic
  function fillBays(player) {
    for (const slot of [...empty.values()]) {
      if (slot.serving) continue;
      const car = lotCars.get(slot.key);
      if (!car || !lotCars.isTaken(slot.key)) {
        if (!car) lotCars.give(slot.key);
        empty.delete(slot.key);
        continue;
      }
      if (Math.hypot(car.x - player.x, car.z - player.z) > RETURN_DISTANCE) {
        returnLotBay(slot.key, cm);
        empty.delete(slot.key);
        continue;
      }
      if (clock - slot.since > 8 && moves.length < MOVES_MAX && tryArrive(slot, car, player)) continue;
      if (clock - slot.since > 20 && clock - (slot.sent ?? -1e9) > 20) send(slot, car, player);
    }
  }
  function parked(move) {
    const { v, key } = move, car = lotCars.get(key);
    if (car) {
      lotCars.remove(car);
      car.heading = move.path.heading;
      paintLotCar(car, v.paint);
      returnLotBay(key, cm);
      car.moved(car, cm);
    } else lotCars.give(key);
    empty.delete(key);
    end(move);
    releaseVehicle(v);
  }

  // --- A frame of a car on its way -------------------------------------------------------------------------------------
  function step(move, dt, player) {
    const { v, path } = move;
    if (v.held || !v.parked) { end(move); return; } // (the player got into it: theirs now; the bay stays empty)
    move.time += dt;
    const rest = path.len - move.dist;
    const cruise = path.reverse ? CRUISE_BACK : CRUISE;
    let cap = move.dist < path.curveFrom ? speedBefore(path.curveFrom - move.dist, cruise, 2.8) : cruise;
    if (!move.leaving || path.reverse) cap = Math.min(cap, speedBefore(rest, 0.25, 1.6));
    // (the player in its way: it waits)
    const pd = Math.hypot(player.x - v.x, player.z - v.z);
    if (pd < 6.5 && move.time < 90) { cap = 0; move.waited += dt; }
    move.speed += Math.max(-3.5 * dt, Math.min(1.6 * dt, cap - move.speed));
    move.dist = Math.min(path.len, move.dist + move.speed * dt);
    const p = pathAt(path, move.dist, at);
    let turn = p.heading - v.yaw;
    turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
    const driven = (path.reverse ? -1 : 1) * move.speed * dt;
    v.prevX = v.x; v.prevZ = v.z;
    v.x = p.x; v.z = p.z; v.yaw = p.heading;
    v.tx = Math.sin(p.heading); v.tz = Math.cos(p.heading);
    if (Math.abs(driven) > 1e-4) v.steer += (Math.max(-0.6, Math.min(0.6, Math.atan(2 * v.axle * turn / driven))) - v.steer) * Math.min(1, dt * 8);
    v.blink = move.blink;
    v.kerbLift = below(move.car) * (move.leaving ? 1 - move.dist / path.len : Math.max(0, (move.dist - path.curveFrom) / (path.len - path.curveFrom)));
    const o = move.obstacle, b = move.body;
    o.position.x = p.x; o.position.z = p.z; o.position.y = Number.isFinite(v.y) ? v.y : o.position.y; o.heading = p.heading;
    b.prevX = b.x; b.prevZ = b.z; b.x = p.x; b.z = p.z; b.y = o.position.y; b.sin = v.tx; b.cos = v.tz;
    b.vx = (b.x - b.prevX) / dt; b.vz = (b.z - b.prevZ) / dt;
    if (move.dist < path.len - 0.02) return;
    if (!move.leaving) { parked(move); return; }
    // On the lane: the traffic's driving takes over, once there is room (or it has waited long enough)
    move.joinWait = (move.joinWait || 0) + dt;
    const { e, lane } = move.lane;
    if (!path.reverse || kerb.laneFree(e, lane, move.s, v.half + 3) || move.joinWait > 4) {
      end(move);
      kerb.join(v, e, lane, move.s, Math.max(0.5, move.speed));
    }
  }

  function update(dt, player) {
    if (!player) return;
    clock += dt;
    for (const move of [...moves]) step(move, dt, player);
    if ((scanIn -= dt) <= 0) { scanIn = 0.4; fillBays(player); }
    if ((leaveIn -= dt) <= 0) {
      const went = moves.length < MOVES_MAX && empty.size < EMPTY_MAX && tryLeave(player);
      leaveIn = went ? 7 + Math.random() * 8 : 2.5;
    }
  }

  return { update, moves, empty };
}
