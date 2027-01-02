import * as THREE from 'three/webgpu';
import { createCapricorns, CONSIST, CAR_GAP as GAP, HALF_WIDTH, SEAT_LIFT, UNIT_LENGTH as TRAIN_LENGTH } from './rhb-model.js';
import { DAVOS_DATA } from './davos-geodata.js';
import { railSurfaceHeight, railTunnelHeight } from './terrain.js';
import { buildOverheadLine } from './rail-overhead.js';
import { buildAlbula, buildLine, carOnRoute, nextStop, routePoint, project } from './rhb-route.js';
import { vehicleContact, resolveVehicleContact, sweptVehicleContact } from './vehicle-physics.js';
import { stationOpen } from './homebase.js';
import { lapsePace, stepPace, hurry } from './rhb-pace.js';
import { RAIL_CAR_CONTACT, playerContact, playerMass } from './vehicle-specs.js';

// The Rhaetian Railway through Davos (js/rhb-route.js): red four-car RhB multiple units, the ABe 4/16 "Capricorn"
// (js/rhb-model.js) that has run Landquart – Davos since 2022, ply the single-track line Wolfgang – Davos Dorf –
// Kongress/Eisstadion – Davos Platz – Frauenkirch – Glaris – Monstein – Wiesen – Filisur and back, stopping at every
// station (at Kongress/Eisstadion during the WEF only, js/homebase.js stationOpen: else they run through).
// The line is cut into blocks between the stations with a passing loop and the ends of the map; a train enters a block
// only when no other train holds it, so opposing trains wait for each other and cross on the loops, each on its own
// track. At Filisur the driver changes ends at the platform, as in reality; beyond the map's northern edge a train turns back
// after a while. A third unit runs on the Albula line, over the Landwasserviadukt and through Filisur, on tracks of its own. Every car is a solid body: the player bounces off it,
// and the traffic (traffic.js) brakes behind it.
// The player can take over one train (the "RhB" mode, takeOver): no steering, bound to the rails, the throttle and the
// brake are the player's, but the train protection is not: it reserves the next block in good time and, when it cannot,
// brakes the train to a stop at the passing loop until the opposing train is through. At the edge of the map the driver
// changes ends and the train goes back.

const CAB = 2.4; // the driver's place behind the leading coupler, m
const NEAR = 190; // m from the camera: the cars with everything on them, beyond it the plain ones
const MASS = 4e4;
const MAX_SPEED = 22.2, ACCEL = 0.55, BRAKE = 0.7, DWELL = [35, 55], TURN = [60, 120]; // 80 km/h; seconds
const UNIT = CONSIST.south;
const TRAINS = 2, ALBULA = 1;
// Destinations on the displays (js/rhb-model.js aTrain.x): southbound towards Filisur, northbound towards Landquart; the Albula line's
const DESTINATIONS = ['Filisur', 'Landquart', 'St. Moritz', 'Chur'];

export function buildRhB(scene) {
  const group = new THREE.Group();
  group.name = 'RhB';
  group.userData.terrain = 'absolute';
  scene.add(group);
  // (a root of its own: it stands still, so the desktop records it, js/static-draws.js)
  const overhead = new THREE.Group(); overhead.name = 'RhB overhead'; overhead.userData.terrain = 'absolute';
  scene.add(overhead); buildOverheadLine(overhead);
  const line = buildLine(DAVOS_DATA.railways, DAVOS_DATA.stations || []);
  const idle = { group, update() {}, collidePlayer() {}, bodies: [], trains: [], takeOver: () => null, setControls() {}, cab: () => null,
    board: () => null, seat: () => null, boardable: () => null, alightSpots: () => [], stationOf: () => null, isTerminus: () => false };
  if (!line || line.stations.length < 2) return idle;

  // A line for its trains: its routes; its blocks between the ends and the passing loops (southbound order): boundaries at the
  // loops' platforms; the stop positions along each route (its own s), in its direction of travel; `ends`: the station at its
  // southern end where the trains reverse: they stand there with their middle at the station, whichever way they face
  function timetable(id, line, ends = null) {
    const routes = { south: line.south, north: line.north }, loops = line.stations.filter((s) => s.loop);
    const stopsOf = (dir) => line.stations
      .map((st) => ({ name: st.name, s: st[dir] + (st.name === ends ? TRAIN_LENGTH / 2 : 0), loop: st.loop, turns: st.name === ends && dir === 'south' }))
      .sort((a, b) => a.s - b.s);
    return { id, line, ends, routes, loops, stops: { south: stopsOf('south'), north: stopsOf('north') }, blocks: Array.from({ length: loops.length + 1 }, () => ({ owner: null })) };
  }
  const davos = timetable('davos', line, line.stations.at(-1).name === 'Filisur' ? 'Filisur' : null), { loops, blocks } = davos;
  const through = buildAlbula(DAVOS_DATA.railways, DAVOS_DATA.stations || []), albula = through && timetable('albula', through);
  // The block a train is in, by the number of loops it has passed (southbound counts up, northbound down)
  const blockAhead = (t) => {
    const passed = t.on.stops[t.dir].filter((s) => s.loop && s.s <= t.s + 1).length;
    return t.dir === 'south' ? passed : t.on.loops.length - passed;
  };

  const rand = (() => { let s = 20261029; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 1) >>> 0) / 4294967296; })();
  // Two trains, entering from opposite ends a few minutes apart
  const trains = Array.from({ length: TRAINS }, (_, i) => ({
    on: davos, dir: i % 2 ? 'north' : 'south', s: -40, speed: 0, dwell: 0, off: 10 + i * 240, served: -Infinity, block: -1
  }));
  if (albula) for (let i = 0; i < ALBULA; i++) trains.push({ on: albula, dir: 'south', s: -40, speed: 0, dwell: 0, off: 30, served: -Infinity, block: -1 });
  // A train that has waited at an end of its line starts from there, once the first block is free: into the map from beyond its
  // edge, or from the platform where the line ends at a station
  function enter(t, speed) {
    const on = t.on, first = t.dir === 'south' ? 0 : on.loops.length, home = t.dir === 'north' && on.ends ? on.stops.north[0] : null;
    if (on.blocks[first].owner && on.blocks[first].owner !== t) { t.off = 1; return; }
    on.blocks[first].owner = t; t.block = first; t.off = 0;
    Object.assign(t, home ? { s: home.s, speed: 0, served: home.s, dwell: 4, y: undefined } : { s: 0, speed, served: -Infinity });
  }
  // The driver changes ends: what was the rear leads back the other way
  function reverse(t) {
    const rear = routePoint(t.on.routes[t.dir], t.s - TRAIN_LENGTH, {});
    t.dir = t.dir === 'south' ? 'north' : 'south';
    t.s = project(t.on.routes[t.dir], rear.x, rear.z).s;
    t.speed = 0; t.y = undefined; t.served = t.s; t.turning = false;
    if (t === riding) seatCar = CAR_COUNT - 1 - seatCar; // (the passenger keeps their seat)
  }

  // The rolling stock: an instanced mesh per car type, near and far (js/rhb-model.js); how near is measured from the
  // camera of the last picture
  const stock = createCapricorns(trains.length, DESTINATIONS), eye = new THREE.Vector3(NaN, 0, 0);
  for (const mesh of stock.meshes) {
    mesh.onBeforeRender = (renderer, scene, camera) => { if (camera.isPerspectiveCamera) eye.setFromMatrixPosition(camera.matrixWorld); };
    group.add(mesh);
  }
  // One oriented box per car, for collisions (refreshed every frame; parked far away while off the map)
  const bodies = [];
  for (let i = 0; i < trains.length * UNIT.length; i++) {
    bodies.push({ x: 1e7, z: 1e7, prevX: 1e7, prevZ: 1e7, y: -1e4, sin: 0, cos: 1, halfW: HALF_WIDTH, halfL: UNIT[i % UNIT.length].len / 2, mass: MASS, vx: 0, vz: 0, angularVel: 0, tram: true });
  }

  // Distance to the player standing on the track ahead (a train brakes for whoever stands on the rails)
  const probe = {};
  function playerAhead(t, player) {
    if (!player || riding) return Infinity; // (a passenger is on board, not on the rails)
    const f = routePoint(t.on.routes[t.dir], t.s, probe), dx = player.x - f.x, dz = player.z - f.z;
    if (Math.abs(dx) > 150 || Math.abs(dz) > 150) return Infinity;
    const ahead = dx * f.dx + dz * f.dz;
    return ahead > 0 && ahead < 140 && Math.abs(dz * f.dx - dx * f.dz) < HALF_WIDTH + 0.6 ? ahead : Infinity;
  }

  // --- Driven by the player ---------------------------------------------------------------------------------------------
  const MANUAL = { accel: 0.6, brake: 1.2, coast: 0.04, protect: 0.9 };
  const controls = { throttle: 0, brake: 0 };
  let manual = null;
  // How far along each route one can drive: to the platform where the line ends at a station, else to the last place still inside
  // the map (the routes begin and end beyond its edges)
  for (const on of [davos, albula]) if (on) {
    on.exitS = {};
    for (const [dir, r] of Object.entries(on.routes)) {
      let last = 0;
      for (let s = 0, p = {}; s <= r.len; s += 5) if (on.line.inside(routePoint(r, s, p).x, p.z)) last = s;
      on.exitS[dir] = on.stops[dir].find((q) => q.turns)?.s + 3 || last;
    }
  }
  const behindOf = (t, k, cur) => (t.dir === 'south' ? k < cur : k > cur);

  function stepManual(t, dt) {
    const { blocks, stops, exitS } = t.on;
    if (t.off > 0) {
      // Taken over beyond the map's edge: back in as soon as the first block is free
      t.off = Math.min(t.off, 2) - dt;
      if (t.off <= 0) enter(t, 0);
      return;
    }
    t.dwell = 0; t.turning = false;
    // The block the front is in must be ours; the ones behind are given back
    const cur = blockAhead(t);
    if (!blocks[cur].owner) blocks[cur].owner = t;
    blocks.forEach((b, k) => { if (b.owner === t && behindOf(t, k, cur)) b.owner = null; });
    t.block = cur;
    // Authority: to the map's edge, short of any passing loop whose next block cannot be had in time
    let limitS = blocks[cur].owner === t ? exitS[t.dir] : t.s;
    const braking = (t.speed * t.speed) / (2 * MANUAL.protect);
    for (const stop of stops[t.dir]) {
      if (!stop.loop || stop.s < t.s - 0.5 || stop.s > limitS) continue;
      const next = blockAhead({ on: t.on, dir: t.dir, s: stop.s + 2 });
      if (blocks[next].owner === t) continue;
      if (!blocks[next].owner && stop.s - t.s < braking + 60) { blocks[next].owner = t; continue; }
      limitS = Math.min(limitS, stop.s);
      break;
    }
    // The player's throttle and brake, then the protection's braking curve to the end of the authority
    if (controls.brake) t.speed = Math.max(0, t.speed - MANUAL.brake * controls.brake * dt);
    else if (controls.throttle) t.speed = Math.min(MAX_SPEED, t.speed + MANUAL.accel * controls.throttle * dt);
    else t.speed = Math.max(0, t.speed - MANUAL.coast * dt);
    t.speed = Math.min(t.speed, Math.sqrt(2 * MANUAL.protect * Math.max(0, limitS - t.s - 1)));
    t.s += t.speed * dt;
    // The stop the driver is on the way to (t.leg, for the announcements): the next one, once they have halted at one or run through it
    const passed = stops[t.dir].find((q) => (t.speed < 0.3 ? Math.abs(q.s - t.s) < 6 : t.s > q.s + 3 && t.s < q.s + 12));
    if (passed) t.served = passed.s;
    nextStop(t, stops[t.dir], open);
    // Stopped at the edge of the map, or at the line's last platform: the driver changes ends (the rear car leads back the other way)
    if (t.s >= exitS[t.dir] - (t.on.ends && t.dir === 'south' ? 8 : 2) && t.speed < 0.2 && controls.throttle) reverse(t);
  }

  // Takes over a train on the map (true; `which`: that train, if on the map) or hands it back to the timetable (false);
  // returns the driven train or null
  function takeOver(on, which = null) {
    if (!on) {
      if (manual) {
        // Back to the automatic run from where it stands: it keeps the block it is in and its next stop is ahead
        const t = manual, { blocks } = t.on, cur = t.off > 0 ? -1 : blockAhead(t);
        blocks.forEach((b, k) => { if (b.owner === t && k !== cur && behindOf(t, k, cur)) b.owner = null; });
        t.block = cur; t.served = t.s; t.manual = false; t.leg = null;
        if (t.dir === 'south' && t.on.ends && t.s > t.on.exitS.south - 12) { t.dwell = TURN[0]; t.turning = true; }
      }
      manual = null; controls.throttle = controls.brake = 0;
      return null;
    }
    if (!manual) {
      manual = (which && trains.includes(which) && which.off <= 0 ? which : null) || trains.find((t) => t.off <= 0 && t.on === davos) || trains[0];
      manual.manual = true; manual.dwell = 0;
    }
    return manual;
  }
  function setControls(throttle = 0, brake = 0) { controls.throttle = throttle; controls.brake = brake; }
  // The driver's seat of the driven train: the front car's cab, its heading and the train's speed
  const cabProbe = {};
  function cab() {
    if (!manual) return null;
    const p = carPose(manual, 0, CONSIST[manual.dir][0], cabProbe), along = p.length / 2 - CAB;
    return { x: p.x + Math.sin(p.yaw) * along, y: p.y + Math.tan(p.climb) * along, z: p.z + Math.cos(p.yaw) * along, heading: p.yaw, speed: manual.speed, visible: manual.off <= 0 };
  }

  // The front of the player's train, driven or ridden: the middle of its nose at the rails, for its headlamps
  // (js/controllers.js), and whether the camera behind the cab, or behind the passenger's car, has a tunnel round it: from
  // shortly before the portal until the camera's place on the open line is out of it too
  const nose = {}, tube = {};
  function front() {
    const t = manual || riding;
    if (!t || t.off > 0) return null;
    const r = t.on.routes[t.dir], p = carPose(t, 0, CONSIST[t.dir][0], nose), at = t.s - (t === riding ? CONSIST[t.dir][0].len * 1.5 : 0);
    let enclosed = false;
    for (let d = 14; d >= -42 && !enclosed; d -= 7) enclosed = at + d > 0 && !!routePoint(r, at + d, tube).tunnel;
    const along = p.length / 2;
    return { x: p.x + Math.sin(p.yaw) * along, y: p.ya, z: p.z + Math.cos(p.yaw) * along, heading: p.yaw, climb: p.climb, tunnel: !!p.a.tunnel, enclosed };
  }
  /** Where the driver has to wait for another train on the single track ahead: { name, left }, or null (js/gta.js) */
  function waiting() {
    const w = manual && manual.off <= 0 ? waitingFor(manual) : null;
    return w && w.left < 260 ? w : null;
  }

  // --- Riding along (js/gta.js): the player as a passenger ------------------------------------------------------------
  const CAR_COUNT = UNIT.length;
  let riding = null, seatCar = 1; // (the car the passenger sits in, from the front)
  // Boards `train` (or gets off: null); returns the train ridden
  function board(train) {
    riding = train && trains.includes(train) && train.off <= 0 ? train : null;
    seatCar = 1;
    return riding;
  }
  // The station the train stands at (stopped within a few metres of one of its stops), or null
  function stationOf(t) {
    if (!t || t.off > 0 || t.speed > 0.15) return null;
    const stop = t.on.stops[t.dir].find((st) => Math.abs(st.s - t.s) < 6);
    return stop ? t.on.line.stations.find((st) => st.name === stop.name) || null : null;
  }
  // The end stations of the line on the map (where the driver may take over a train)
  const isTerminus = (station) => !!station && (station === line.stations[0] || station === line.stations.at(-1) || !!albula?.line.stations.includes(station));
  // The passenger's seat: the middle of the second car (after the driver has changed ends: the third), the train's heading, slope and speed (visible: false while the
  // train is off the map); `car`, `turned`: which car that is and whether it runs with its -z end first; `tunnel`: whether
  // it is in one
  function seat(t) {
    const i = trains.indexOf(t);
    if (i < 0) return null;
    const b = bodies[i * CAR_COUNT + seatCar];
    const visible = t.off <= 0 && b.y > -1e3;
    const car = CONSIST[t.dir][seatCar];
    return { x: b.x, y: b.y + SEAT_LIFT, up: SEAT_LIFT, z: b.z, heading: Math.atan2(b.sin, b.cos), climb: b.climb || 0, tunnel: !!b.tunnel, speed: t.speed, visible, station: stationOf(t), car: car.type, turned: car.flip };
  }
  // A train standing at an open station's platform with a door within `reach` metres of (x, z) (a car's side): { train, station,
  // distance } or null. The driven train is not boarded (its driver is the player).
  function boardable(x, z, reach = 6) {
    let best = null;
    trains.forEach((t, i) => {
      if (t === manual) return;
      const station = stationOf(t);
      if (!station || !stationOpen(station.name, clock)) return;
      for (let c = 0; c < CAR_COUNT; c++) {
        const b = bodies[i * CAR_COUNT + c];
        const dx = x - b.x, dz = z - b.z;
        const lx = dx * b.cos - dz * b.sin, lz = dx * b.sin + dz * b.cos; // across, along the car
        const d = Math.hypot(Math.max(0, Math.abs(lx) - b.halfW), Math.max(0, Math.abs(lz) - b.halfL));
        if (d <= reach && (!best || d < best.distance)) best = { train: t, station, distance: d };
      }
    });
    return best;
  }
  // Where a passenger (or the driver) steps off: beside the second car (the driver: the cab), on the platform side
  // first (away from the other direction's track, which at a passing loop is the other platform's)
  function alightSpots(t, { driver = false } = {}) {
    const i = trains.indexOf(t);
    if (i < 0) return [];
    const b = bodies[i * CAR_COUNT + (driver ? 0 : t === riding ? seatCar : 1)];
    if (b.y < -1e3) return [];
    const along = driver ? b.halfL - 3 : 0;
    const cx = b.x + b.sin * along, cz = b.z + b.cos * along;
    const rx = -b.cos, rz = b.sin; // the right of the direction of travel
    const other = t.on.routes[t.dir === 'south' ? 'north' : 'south'];
    const q = routePoint(other, project(other, cx, cz).s, {});
    const otherSide = (q.x - cx) * rx + (q.z - cz) * rz; // > 0: the other track runs on the right
    const first = Math.abs(otherSide) > 1 && otherSide > 0 ? -1 : 1;
    const heading = Math.atan2(b.sin, b.cos);
    const out = [];
    for (const side of [first, -first]) {
      for (const off of [HALF_WIDTH + 1.6, HALF_WIDTH + 2.6]) {
        for (const shift of [0, 4, -4]) {
          out.push({ x: cx + rx * side * off + b.sin * shift, z: cz + rz * side * off + b.cos * shift, heading }); // (facing along the train: the camera stays clear of it)
        }
      }
    }
    return out;
  }

  let clock = 0; // the game's time (js/game-clock.js total)
  const open = (name) => stationOpen(name, clock);
  // A level crossing kept free (a cycle race, js/missions-tourdesuisse.js): its place on either line, { south, north }, or null.
  // A train that can still stop waits before it (`held`: the booms stay up); one too near goes through first.
  let kept = null;
  const keepFree = (c) => { kept = c; if (!c) for (const t of trains) t.held = false; };
  // While the player drives, a train that holds the block beyond the next passing loop hurries through it out of the player's
  // sight (js/rhb-pace.js hurry): a crossing takes half a minute, not the ten the single track to Wiesen would cost
  function step(dt, player) {
    const wait = manual && manual.off <= 0 ? waitingFor(manual) : null;
    for (const t of trains) {
      const n = t !== manual && t === wait?.other ? hurry(wait.left, apart(t, manual)) : 1;
      t.haste = n;
      for (let i = 0; i < n; i++) stepTrain(t, dt, player);
    }
  }
  const apartA = {}, apartB = {};
  function apart(t, o) {
    if (t.off > 0) return Infinity;
    const a = routePoint(t.on.routes[t.dir], t.s, apartA), b = routePoint(o.on.routes[o.dir], o.s, apartB);
    return Math.hypot(a.x - b.x, a.z - b.z);
  }
  // The passing loop ahead of the driven train whose next block another train holds: { name, left (m to it), other }, or null
  function waitingFor(t) {
    const stop = t.on.stops[t.dir].find((q) => q.loop && q.s > t.s - 0.5);
    if (!stop) return null;
    const other = t.on.blocks[blockAhead({ on: t.on, dir: t.dir, s: stop.s + 2 })]?.owner;
    return other && other !== t ? { name: stop.name, left: stop.s - t.s, other } : null;
  }
  function stepTrain(t, dt, player) {
    if (t === manual) { stepManual(t, dt); return; }
    const { blocks, stops } = t.on, route = t.on.routes[t.dir];
    // Off the map (beyond its edge, turning back): wait, then enter again as soon as the first block is free
    if (t.off > 0) {
      t.off -= dt;
      if (t.off <= 0) enter(t, MAX_SPEED * 0.6);
      return;
    }
    if (t.dwell > 0) {
      t.dwell -= dt;
      if (t.turning && t.dwell < 20) reverse(t); // (the lamps and the display change a while before it leaves)
      if (t.dwell > 0) return;
    }
    // Authority: up to the next stop; at a loop, on into the next block only once it is ours
    const next = nextStop(t, stops[t.dir], open);
    let limitS = route.len + TRAIN_LENGTH + 20;
    t.nextStop = next ? next.s : Infinity; // (the level crossings beyond it stay open meanwhile, js/level-crossings.js)
    if (next) limitS = next.s;
    if (kept && t.on === davos) { const at = kept[t.dir] - 55; t.held = at > t.s && (t.held || at - t.s > (t.speed * t.speed) / (2 * BRAKE) + 20); if (t.held) limitS = Math.min(limitS, at); }
    if (!next && t.s >= route.len + TRAIN_LENGTH) {
      // Gone beyond the map: free the last block and turn back
      if (blocks[t.block]?.owner === t) blocks[t.block].owner = null;
      t.dir = t.dir === 'south' ? 'north' : 'south';
      t.off = TURN[0] + rand() * (TURN[1] - TURN[0]); t.block = -1;
      return;
    }
    let limit = Math.min(MAX_SPEED, Math.sqrt(2 * BRAKE * Math.max(0, limitS - t.s)));
    const blocked = playerAhead(t, player);
    if (blocked < Infinity) limit = Math.min(limit, Math.sqrt(2 * BRAKE * Math.max(0, blocked - 6)));
    t.speed = t.speed < limit ? Math.min(limit, t.speed + ACCEL * dt) : Math.max(limit, t.speed - BRAKE * 2 * dt);
    t.s += t.speed * dt;
    // At the platform: stop, release the block behind (at a loop), and dwell until the block ahead is ours
    if (next && t.s >= next.s - 0.6 && t.speed < 0.4) {
      t.speed = 0;
      if (next.loop) {
        const behind = t.block, ahead = blockAhead({ on: t.on, dir: t.dir, s: next.s + 2 });
        if (blocks[behind]?.owner === t) blocks[behind].owner = null;
        if (blocks[ahead].owner && blocks[ahead].owner !== t) { t.block = -1; t.dwell = 1; t.served = next.s - 2; return; }
        blocks[ahead].owner = t; t.block = ahead;
      }
      t.served = next.s;
      t.turning = next.turns;
      const [least, most] = next.turns ? TURN : DWELL;
      t.dwell = least + rand() * (most - least);
    }
  }
  // The time lapse (js/rhb-pace.js): all trains together, so that they still cross on the loops as ever. `pace` × the time now;
  // `until`: the s of a lower limit ahead of the driver, before which it eases off as before a stop (js/missions-fun.js)
  const lapse = { on: false, pace: 1, until: Infinity };
  function stepLapse(dt) {
    const t = manual || riding;
    if (!t || t.off > 0) lapse.on = false;
    const stop = t && (t === manual ? t.on.stops[t.dir].find((q) => q.s > t.s - 1 && open(q.name))?.s ?? t.on.exitS[t.dir] : t.nextStop);
    lapse.pace = stepPace(lapse.pace, t ? lapsePace({ on: lapse.on, speed: t.speed, left: Math.min(stop ?? Infinity, t === manual ? lapse.until : Infinity) - t.s, driving: t === manual }) : 1, dt);
    if (!t) lapse.pace = 1;
    for (const o of trains) o.pace = lapse.pace * (o.haste || 1); // (the level crossings close in time, js/level-crossings.js)
  }
  function update(dt, { player = null, total = clock } = {}) {
    clock = total;
    const real = Math.min(dt, 0.1);
    stepLapse(real);
    const n = Math.ceil(lapse.pace);
    for (let i = 0; i < n; i++) step((real * lapse.pace) / n, player);
    place(player);
  }

  // Where a car stands, its leading end `offset` metres behind the front of the train: carried by its two bogies on the
  // rails (its ends swing out in a curve, its middle in), pitched to the surface or tunnel grade under them
  function carPose(t, offset, car, out) {
    const { a, b } = carOnRoute(t.on.routes[t.dir], t.s - offset, car, out);
    const ta = railTunnelHeight(a.x, a.z), tb = railTunnelHeight(b.x, b.z);
    const ya = Number.isFinite(ta) && a.tunnel ? ta : railSurfaceHeight(a.x, a.z, t.y);
    const yb = Number.isFinite(tb) && b.tunnel ? tb : railSurfaceHeight(b.x, b.z, t.y);
    out.y = ya + (yb - ya) * out.k; out.ya = ya; out.length = car.len;
    out.climb = Math.atan2(ya - yb, car.rear - car.front);
    return out;
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const euler = new THREE.Euler(0, 0, 0, 'YXZ'), pose = {}, look = [0, 0, 0, 0];
  function place(player = null) {
    let k = 0;
    stock.begin();
    // (no picture yet: everything as the near ones; none of the trains in the last picture: from the player)
    const from = eye.x === eye.x ? eye : player;
    trains.forEach((t, i) => {
      const route = t.on.routes[t.dir];
      let offset = 0;
      CONSIST[t.dir].forEach((car, c) => {
        const len = car.len, body = bodies[k++], s0 = t.s - offset, s1 = s0 - len;
        const visible = t.off <= 0 && s1 > 0 && s0 < route.len;
        if (visible) carPose(t, offset, car, pose);
        offset += len + GAP;
        if (!visible || !t.on.line.inside(pose.x, pose.z)) {
          body.prevX = body.x = 1e7; body.prevZ = body.z = 1e7; body.y = -1e4;
          return;
        }
        if (c === 0) t.y = pose.ya;
        const yaw = pose.yaw + (car.flip ? Math.PI : 0);
        euler.set(pose.climb * (car.flip ? 1 : -1), yaw, 0);
        look[0] = (t.dir === 'south' ? 0 : 1) + (t.on === albula ? 2 : 0); look[1] = (c === 0 ? 1 : 0) + (pose.a.tunnel && pose.b.tunnel ? 2 : 0); look[2] = i; look[3] = yaw;
        m.compose(pos.set(pose.x, pose.y + 0.17, pose.z), q.setFromEuler(euler), one); // on the rails' heads
        stock.set(car.type, m, look, !from || Math.hypot(pose.x - from.x, pose.z - from.z) < NEAR);
        body.prevX = body.x; body.prevZ = body.z;
        body.x = pose.x; body.z = pose.z; body.y = pose.y; body.halfL = len / 2;
        body.sin = Math.sin(pose.yaw); body.cos = Math.cos(pose.yaw); body.climb = pose.climb; body.tunnel = pose.a.tunnel && pose.b.tunnel;
        body.vx = body.sin * t.speed; body.vz = body.cos * t.speed;
      });
    });
    stock.flush();
    eye.x = NaN;
  }
  // Seven minutes of service before the start, so that both trains are already out on the line
  for (let i = 0; i < 4200; i++) step(0.1, null);
  place();
  for (const b of bodies) { b.prevX = b.x; b.prevZ = b.z; }

  // The player against the vehicles: a train does not give way, so the player takes the whole correction
  const contact = {}, playerBody = { x: 0, z: 0, prevX: 0, prevZ: 0, sin: 0, cos: 1, halfW: 0, halfL: 0, mass: 0, vx: 0, vz: 0, angularVel: 0 };
  function collidePlayer(pe, mode, controllers) {
    if (!pe || mode === 'helicopter' || mode === 'rhb') return; // (in the rhb mode the player is the train)
    const { halfW, halfL } = playerContact(mode, RAIL_CAR_CONTACT); // (js/vehicle-specs.js)
    for (const b of bodies) {
      const reach = b.halfL + halfL + HALF_WIDTH;
      if (Math.abs(pe.position.x - b.x) > reach + 2 || Math.abs(pe.position.z - b.z) > reach + 2) continue;
      if (pe.position.y > b.y + 4 || pe.position.y < b.y - 2) continue;
      const p = playerBody, heading = pe.heading || 0;
      p.x = pe.position.x; p.z = pe.position.z;
      p.prevX = pe.prevX ?? p.x; p.prevZ = pe.prevZ ?? p.z;
      p.sin = Math.sin(heading); p.cos = Math.cos(heading);
      p.halfW = halfW; p.halfL = halfL;
      p.mass = playerMass(mode);
      p.vx = p.sin * (pe.speed || 0) + (pe.vx || 0);
      p.vz = p.cos * (pe.speed || 0) + (pe.vz || 0);
      p.angularVel = mode === 'car' ? pe.angularVel || 0 : 0;
      if (!sweptVehicleContact(p, b, contact) && !vehicleContact(p, b, contact)) continue;
      const speed = resolveVehicleContact(p, b, contact);
      pe.position.x = contact.ax + contact.nx * contact.depth;
      pe.position.z = contact.az + contact.nz * contact.depth;
      if (speed <= 0) continue;
      pe.speed = p.vx * p.sin + p.vz * p.cos;
      if (mode === 'car') { pe.vx = p.vx - p.sin * pe.speed; pe.vz = p.vz - p.cos * pe.speed; pe.angularVel = p.angularVel; }
      if (mode !== 'person') controllers?.reportCollision(pe, b, 'vehicle', contact.x, b.y + 0.6, contact.z, contact.nx, 0, contact.nz, speed);
    }
  }

  group.userData.stats = { trains: trains.length, length: Math.round(line.south.len), stations: line.stations.map((s) => s.name), loops: loops.map((s) => s.name) };
  return { group, update, collidePlayer, bodies, trains, line, blocks, takeOver, setControls, cab, board, seat, boardable, alightSpots, stationOf, isTerminus, keepFree, lapse, front, waiting };
}
