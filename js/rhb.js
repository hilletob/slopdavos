import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createCapricorns, CONSIST, CAR_GAP as GAP, HALF_WIDTH, SEAT_LIFT, UNIT_LENGTH as TRAIN_LENGTH } from './rhb-model.js';
import { DAVOS_DATA } from './davos-geodata.js';
import { LEVEL_CROSSINGS } from './level-crossings-data.js';
import { railSurfaceHeight, groundHeight, deckHeight, railTunnelHeight } from './terrain.js';
import { SEEHORN_GALLERY } from './tunnel-profile.js';
import { VIADUCT_WAYS } from './wiesener-viadukt-data.js';
import { buildLine, carOnRoute, nextStop, routePoint, project } from './rhb-route.js';
import { vehicleContact, resolveVehicleContact, sweptVehicleContact } from './vehicle-physics.js';
import { stationOpen } from './homebase.js';
import { lapsePace, stepPace, hurry } from './rhb-pace.js';
import { RAIL_CAR_CONTACT, playerContact, playerMass } from './vehicle-specs.js';

// The Rhaetian Railway through Davos (js/rhb-route.js): red four-car RhB multiple units, the ABe 4/16 "Capricorn"
// (js/rhb-model.js) that has run Landquart – Davos since 2022, ply the single-track line Wolfgang – Davos Dorf –
// Kongress/Eisstadion – Davos Platz – Frauenkirch – Glaris – Monstein – Wiesen and back, stopping at every
// station (at Kongress/Eisstadion during the WEF only, js/homebase.js stationOpen: else they run through).
// The line is cut into blocks between the stations with a passing loop and the ends of the map; a train enters a block
// only when no other train holds it, so opposing trains wait for each other and cross on the loops, each on its own
// track. Beyond the map's edge a train turns back after a while. Every car is a solid body: the player bounces off it,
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
const TRAINS = 2;
// Destinations on the displays (js/rhb-model.js aTrain.x): southbound towards Filisur, northbound towards Landquart
const DESTINATIONS = ['Filisur', 'Landquart'];

// --- Overhead line ----------------------------------------------------------------------------------------------------------
// 11 kV 16.7 Hz, as on the whole RhB network: a mast every ~50 m beside the track (one for the parallel tracks of a
// station: masts closer than 7 m to another are left out) with a cantilever over the track, the contact wire 4.95 m
// above the rails, staggered ±0.2 m from mast to mast so that it wears the pantographs evenly, and the catenary wire
// 1.1 m above it. None in the tunnels; on bridges the line follows the deck. No mast stands on a level crossing: the
// ways are cut at their crossings, so a span point there moves along the track until the mast is clear of the road, and
// the wires go on to the way's end without one.
const CONTACT_WIRE = 4.95, MESSENGER = 1.1, SPAN = 50, MAST_OFFSET = 2.4;

/** The overhead line's masts ({ x, z, base, top, yaw, wireY }) and wires (line segments' coordinates) */
export function overheadLinePlan() {
  const ways = DAVOS_DATA.railways.filter((r) => r.kind === 'narrow_gauge' && !r.tunnel && r.pts.length >= 4);
  // The ground or the deck at (x, z), whichever lies at the level `y` of the track there
  const levelAt = (x, z, y) => {
    const d = deckHeight(x, z), g = groundHeight(x, z);
    return d === d && Math.abs(d - y) <= Math.abs(g - y) ? d : g;
  };
  const [minX, minZ, maxX, maxZ] = DAVOS_DATA.meta.bounds;
  const inside = DAVOS_DATA.railways.find((r) => r.id === SEEHORN_GALLERY)?.pts, portals = inside ? [inside.slice(0, 2), inside.slice(-2)] : [];
  const masts = [], cells = new Map(), wires = [];
  const near = (x, z) => {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      for (const m of cells.get(`${Math.floor(x / 8) + i},${Math.floor(z / 8) + j}`) || []) if (Math.hypot(m.x - x, m.z - z) < 7) return true;
    }
    return false;
  };
  for (const r of ways) {
    // Points every SPAN metres along the way (and its two ends)
    const pts = [];
    for (let i = 0; i < r.pts.length; i += 2) pts.push({ x: r.pts[i], z: r.pts[i + 1] });
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    const len = cum[cum.length - 1], n = Math.max(1, Math.round(len / SPAN));
    const at = (s) => {
      let i = 1;
      while (i < cum.length - 1 && cum[i] < s) i++;
      const a = pts[i - 1], b = pts[i], seg = cum[i] - cum[i - 1] || 1e-6, t = (s - cum[i - 1]) / seg;
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx: (b.x - a.x) / seg, dz: (b.z - a.z) / seg };
    };
    // The rails' top `s` metres along the way. Where a deck lies well above the ground the track may be on it (the way's
    // end on the slab of an underpass) or under it (a street's bridge over the line): the nearest place along the way
    // without such a deck tells which
    const twoLevels = (p) => deckHeight(p.x, p.z) - groundHeight(p.x, p.z) >= 2;
    const railTop = (s) => {
      const p = at(s);
      if (r.bridge) { const d = deckHeight(p.x, p.z); return (d === d ? d : groundHeight(p.x, p.z)) + 0.11; }
      if (!twoLevels(p)) return railSurfaceHeight(p.x, p.z) + 0.11;
      for (let o = 1; o < len; o++) {
        for (const t of [s - o, s + o]) {
          if (t < 0 || t > len) continue;
          const e = at(t);
          if (!twoLevels(e)) return levelAt(p.x, p.z, railSurfaceHeight(e.x, e.z)) + 0.11;
        }
      }
      return railSurfaceHeight(p.x, p.z) + 0.11;
    };
    // Level crossings beside this way (js/level-crossings-data.js), with the stretch of track their road covers
    const crossings = (LEVEL_CROSSINGS?.crossings || []).filter((c) => {
      for (let i = 0; i < pts.length; i++) if (Math.hypot(pts[i].x - c.x, pts[i].z - c.z) < 30) return true;
      return false;
    });
    const clearOfCrossings = (s) => {
      for (let pass = 0; pass < 3; pass++) {
        const p = at(s);
        let moved = false;
        for (const c of crossings) {
          const vx = c.x - p.x, vz = c.z - p.z, d = vx * p.dx + vz * p.dz;
          if (Math.abs(vx * -p.dz + vz * p.dx) > 8) continue; // (another track's crossing)
          const sin = Math.abs(p.dx * c.dz - p.dz * c.dx); // the road's angle to the track (dx, dz: the road; rdx, rdz: the rails)
          const clear = (c.width / 2 + 1.5) / Math.max(sin, 0.35) + MAST_OFFSET * Math.sqrt(Math.max(0, 1 - sin * sin)) / Math.max(sin, 0.35);
          if (Math.abs(d) >= clear) continue;
          // away from the crossing, into the way (at its ends the crossing is the end itself)
          const back = s > len - clear ? true : s < clear ? false : d > 0;
          s = Math.min(len, Math.max(0, back ? s + d - clear : s + d + clear));
          moved = true;
        }
        if (!moved) break;
      }
      return s;
    };
    // The span points; a way's end whose mast stands back from a crossing keeps a point of the wires alone
    const spans = [];
    for (let k = 0; k <= n; k++) {
      const s = clearOfCrossings((len * k) / n);
      if (k === 0 && s > 0.5) spans.push({ s: 0, k, bare: true });
      spans.push({ s, k });
      if (k === n && s < len - 0.5) spans.push({ s: len, k, bare: true });
    }
    let prev = null;
    for (const { s, k, bare } of spans) {
      const p = at(s);
      // Only over the map (some ways of other lines reach in from far beyond it)
      if (p.x < minX || p.x > maxX || p.z < minZ || p.z > maxZ) { prev = null; continue; }
      const y = railTop(s);
      const stagger = bare ? 0 : k % 2 ? 0.2 : -0.2, nx = -p.dz, nz = p.dx; // left of the direction of the way
      const wire = { x: p.x + nx * stagger, y: y + CONTACT_WIRE, z: p.z + nz * stagger, cx: p.x, cz: p.z };
      if (prev) {
        wires.push(prev.x, prev.y, prev.z, wire.x, wire.y, wire.z);
        wires.push(prev.cx, prev.y + MESSENGER, prev.cz, wire.cx, wire.y + MESSENGER, wire.cz);
        // A dropper half-way
        const hx = (prev.x + wire.x) / 2, hy = (prev.y + wire.y) / 2, hz = (prev.z + wire.z) / 2;
        wires.push(hx, hy, hz, hx, hy + MESSENGER, hz);
      }
      prev = wire;
      if (bare) continue;
      // (on the Wiesener Viadukt the masts stand by the north railing: the walkway runs along the south side)
      // (nor in the Seehorn gallery's portals: the wire hangs from its slab)
      if (portals.some(([gx, gz]) => Math.hypot(p.x - gx, p.z - gz) < 3)) continue;
      const side = VIADUCT_WAYS.has(r.id) ? -1 : 1;
      const mx = p.x + side * nx * MAST_OFFSET, mz = p.z + side * nz * MAST_OFFSET;
      if (near(mx, mz) || near(p.x - side * nx * MAST_OFFSET, p.z - side * nz * MAST_OFFSET)) continue;
      // (on the lid of an underpass: not down through its roof onto the road below, nor up on a street's bridge over the line)
      const mast = { x: mx, z: mz, base: levelAt(mx, mz, y), top: y + CONTACT_WIRE + MESSENGER + 0.3, yaw: Math.atan2(-side * nx, -side * nz), wireY: y + CONTACT_WIRE };
      masts.push(mast);
      const key = `${Math.floor(mx / 8)},${Math.floor(mz / 8)}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(mast);
    }
  }
  return { masts, wires };
}

function buildOverheadLine(group) {
  const { masts, wires } = overheadLinePlan();
  if (!masts.length) return;
  const steel = new THREE.MeshStandardNodeMaterial({ color: 0x8b9095, roughness: 0.55, metalness: 0.6 });
  // Mast (an H-beam, unit height scaled per mast), and the cantilever: a tube from the mast to over the track and its stay
  const mastGeometry = new THREE.BoxGeometry(0.22, 1, 0.28);
  mastGeometry.translate(0, 0.5, 0);
  const armGeometry = mergeGeometries([
    new THREE.BoxGeometry(0.07, 0.07, MAST_OFFSET + 0.5).translate(0, 0, (MAST_OFFSET + 0.5) / 2).toNonIndexed(),
    new THREE.BoxGeometry(0.05, 0.05, MAST_OFFSET + 0.6).rotateX(-0.42).translate(0, 0.5, (MAST_OFFSET + 0.5) / 2).toNonIndexed(),
    new THREE.BoxGeometry(0.06, MESSENGER + 0.25, 0.06).translate(0, (MESSENGER + 0.25) / 2 - 0.1, MAST_OFFSET).toNonIndexed()
  ], false);
  const mastMesh = new THREE.InstancedMesh(mastGeometry, steel, masts.length);
  const armMesh = new THREE.InstancedMesh(armGeometry, steel, masts.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  masts.forEach((mast, i) => {
    q.setFromAxisAngle(up, mast.yaw);
    mastMesh.setMatrixAt(i, m.compose(new THREE.Vector3(mast.x, mast.base - 0.3, mast.z), q, new THREE.Vector3(1, mast.top - mast.base + 0.3, 1)));
    armMesh.setMatrixAt(i, m.compose(new THREE.Vector3(mast.x, mast.wireY, mast.z), q, new THREE.Vector3(1, 1, 1)));
  });
  for (const mesh of [mastMesh, armMesh]) { mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); }
  const wireGeometry = new THREE.BufferGeometry();
  wireGeometry.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
  const lines = new THREE.LineSegments(wireGeometry, new THREE.LineBasicNodeMaterial({ color: 0x2a2c2e }));
  lines.name = 'RhB overhead wires';
  group.add(lines);
  group.userData.overheadLine = { masts: masts.length, wireSegments: wires.length / 6 };
}

export function buildRhB(scene) {
  const group = new THREE.Group();
  group.name = 'RhB';
  group.userData.terrain = 'absolute';
  scene.add(group);
  buildOverheadLine(group);
  const line = buildLine(DAVOS_DATA.railways, DAVOS_DATA.stations || [], DAVOS_DATA.meta.bounds);
  const idle = { group, update() {}, collidePlayer() {}, bodies: [], trains: [], takeOver: () => null, setControls() {}, cab: () => null,
    board: () => null, seat: () => null, boardable: () => null, alightSpots: () => [], stationOf: () => null, isTerminus: () => false };
  if (!line || line.stations.length < 2) return idle;
  const routes = { south: line.south, north: line.north };

  // Blocks between the ends and the passing loops (southbound order): boundaries at the loops' platforms
  const loops = line.stations.filter((s) => s.loop);
  const blocks = Array.from({ length: loops.length + 1 }, () => ({ owner: null }));
  // Stop positions along each route (its own s), in its direction of travel
  const stopsOf = (dir) => line.stations
    .map((st) => ({ name: st.name, s: st[dir], loop: st.loop }))
    .sort((a, b) => a.s - b.s);
  const stops = { south: stopsOf('south'), north: stopsOf('north') };
  // The block a train is in, by the number of loops it has passed (southbound counts up, northbound down)
  const blockAhead = (t) => {
    const passed = stops[t.dir].filter((s) => s.loop && s.s <= t.s + 1).length;
    return t.dir === 'south' ? passed : loops.length - passed;
  };

  const rand = (() => { let s = 20261029; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 1) >>> 0) / 4294967296; })();
  // Two trains, entering from opposite ends a few minutes apart
  const trains = Array.from({ length: TRAINS }, (_, i) => ({
    dir: i % 2 ? 'north' : 'south', s: -40, speed: 0, dwell: 0, off: 10 + i * 240, served: -Infinity, block: -1
  }));

  // The rolling stock: an instanced mesh per car type, near and far (js/rhb-model.js); how near is measured from the
  // camera of the last picture
  const stock = createCapricorns(TRAINS, DESTINATIONS), eye = new THREE.Vector3(NaN, 0, 0);
  for (const mesh of stock.meshes) {
    mesh.onBeforeRender = (renderer, scene, camera) => { if (camera.isPerspectiveCamera) eye.setFromMatrixPosition(camera.matrixWorld); };
    group.add(mesh);
  }
  // One oriented box per car, for collisions (refreshed every frame; parked far away while off the map)
  const bodies = [];
  for (let i = 0; i < TRAINS * UNIT.length; i++) {
    bodies.push({ x: 1e7, z: 1e7, prevX: 1e7, prevZ: 1e7, y: -1e4, sin: 0, cos: 1, halfW: HALF_WIDTH, halfL: UNIT[i % UNIT.length].len / 2, mass: MASS, vx: 0, vz: 0, angularVel: 0, tram: true });
  }

  // Distance to the player standing on the track ahead (a train brakes for whoever stands on the rails)
  const probe = {};
  function playerAhead(t, player) {
    if (!player || riding) return Infinity; // (a passenger is on board, not on the rails)
    const f = routePoint(routes[t.dir], t.s, probe), dx = player.x - f.x, dz = player.z - f.z;
    if (Math.abs(dx) > 150 || Math.abs(dz) > 150) return Infinity;
    const ahead = dx * f.dx + dz * f.dz;
    return ahead > 0 && ahead < 140 && Math.abs(dz * f.dx - dx * f.dz) < HALF_WIDTH + 0.6 ? ahead : Infinity;
  }

  // --- Driven by the player ---------------------------------------------------------------------------------------------
  const MANUAL = { accel: 0.6, brake: 1.2, coast: 0.04, protect: 0.9 };
  const controls = { throttle: 0, brake: 0 };
  let manual = null;
  // The last distance along each route that is still inside the map (the routes begin and end beyond its edges)
  const exitS = {};
  for (const [dir, r] of Object.entries(routes)) {
    let last = 0;
    for (let s = 0, p = {}; s <= r.len; s += 5) if (line.inside(routePoint(r, s, p).x, p.z)) last = s;
    exitS[dir] = last;
  }
  const behindOf = (t, k, cur) => (t.dir === 'south' ? k < cur : k > cur);

  function stepManual(t, dt) {
    const route = routes[t.dir];
    if (t.off > 0) {
      // Taken over beyond the map's edge: back in as soon as the first block is free
      t.off = Math.min(t.off, 2) - dt;
      if (t.off <= 0) {
        const first = t.dir === 'south' ? 0 : loops.length;
        if (blocks[first].owner && blocks[first].owner !== t) { t.off = 1; return; }
        blocks[first].owner = t; t.block = first;
        Object.assign(t, { s: 0, speed: 0, served: -Infinity });
      }
      return;
    }
    t.dwell = 0;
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
      const next = blockAhead({ dir: t.dir, s: stop.s + 2 });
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
    // Stopped at the edge of the map: the driver changes ends (the rear car leads back the other way)
    if (t.s >= exitS[t.dir] - 2 && t.speed < 0.2 && controls.throttle) {
      const rear = routePoint(route, t.s - TRAIN_LENGTH, {});
      t.dir = t.dir === 'south' ? 'north' : 'south';
      t.s = project(routes[t.dir], rear.x, rear.z).s;
      t.speed = 0; t.y = undefined; t.served = t.s;
    }
  }

  // Takes over a train on the map (true; `which`: that train, if on the map) or hands it back to the timetable (false);
  // returns the driven train or null
  function takeOver(on, which = null) {
    if (!on) {
      if (manual) {
        // Back to the automatic run from where it stands: it keeps the block it is in and its next stop is ahead
        const t = manual, cur = t.off > 0 ? -1 : blockAhead(t);
        blocks.forEach((b, k) => { if (b.owner === t && k !== cur && behindOf(t, k, cur)) b.owner = null; });
        t.block = cur; t.served = t.s; t.manual = false;
      }
      manual = null; controls.throttle = controls.brake = 0;
      return null;
    }
    if (!manual) {
      manual = (which && trains.includes(which) && which.off <= 0 ? which : null) || trains.find((t) => t.off <= 0) || trains[0];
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
    const r = routes[t.dir], p = carPose(t, 0, CONSIST[t.dir][0], nose), at = t.s - (t === riding ? CONSIST[t.dir][0].len * 1.5 : 0);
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
  let riding = null;
  const CAR_COUNT = UNIT.length;
  // Boards `train` (or gets off: null); returns the train ridden
  function board(train) {
    riding = train && trains.includes(train) && train.off <= 0 ? train : null;
    return riding;
  }
  // The station the train stands at (stopped within a few metres of one of its stops), or null
  function stationOf(t) {
    if (!t || t.off > 0 || t.speed > 0.15) return null;
    const stop = stops[t.dir].find((st) => Math.abs(st.s - t.s) < 6);
    return stop ? line.stations.find((st) => st.name === stop.name) || null : null;
  }
  // The end stations of the line on the map (where the driver may take over a train)
  const isTerminus = (station) => !!station && (station === line.stations[0] || station === line.stations[line.stations.length - 1]);
  // The passenger's seat: the middle of the second car, the train's heading, slope and speed (visible: false while the
  // train is off the map); `car`, `turned`: which car that is and whether it runs with its -z end first; `tunnel`: whether
  // it is in one
  function seat(t) {
    const i = trains.indexOf(t);
    if (i < 0) return null;
    const b = bodies[i * CAR_COUNT + 1];
    const visible = t.off <= 0 && b.y > -1e3;
    const car = CONSIST[t.dir][1];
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
    const b = bodies[i * CAR_COUNT + (driver ? 0 : 1)];
    if (b.y < -1e3) return [];
    const along = driver ? b.halfL - 3 : 0;
    const cx = b.x + b.sin * along, cz = b.z + b.cos * along;
    const rx = -b.cos, rz = b.sin; // the right of the direction of travel
    const other = routes[t.dir === 'south' ? 'north' : 'south'];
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
    const a = routePoint(routes[t.dir], t.s, apartA), b = routePoint(routes[o.dir], o.s, apartB);
    return Math.hypot(a.x - b.x, a.z - b.z);
  }
  // The passing loop ahead of the driven train whose next block another train holds: { name, left (m to it), other }, or null
  function waitingFor(t) {
    const stop = stops[t.dir].find((q) => q.loop && q.s > t.s - 0.5);
    if (!stop) return null;
    const other = blocks[blockAhead({ dir: t.dir, s: stop.s + 2 })]?.owner;
    return other && other !== t ? { name: stop.name, left: stop.s - t.s, other } : null;
  }
  function stepTrain(t, dt, player) {
    if (t === manual) { stepManual(t, dt); return; }
    const route = routes[t.dir];
    // Off the map (beyond its edge, turning back): wait, then enter again as soon as the first block is free
    if (t.off > 0) {
      t.off -= dt;
      if (t.off <= 0) {
        const first = t.dir === 'south' ? 0 : loops.length;
        if (blocks[first].owner && blocks[first].owner !== t) { t.off = 1; return; }
        blocks[first].owner = t; t.block = first;
        Object.assign(t, { s: 0, speed: MAX_SPEED * 0.6, served: -Infinity });
      }
      return;
    }
    if (t.dwell > 0) {
      t.dwell -= dt;
      if (t.dwell > 0) return;
    }
    // Authority: up to the next stop; at a loop, on into the next block only once it is ours
    const next = nextStop(t, stops[t.dir], open);
    let limitS = route.len + TRAIN_LENGTH + 20;
    t.nextStop = next ? next.s : Infinity; // (the level crossings beyond it stay open meanwhile, js/level-crossings.js)
    if (next) limitS = next.s;
    if (kept) { const at = kept[t.dir] - 55; t.held = at > t.s && (t.held || at - t.s > (t.speed * t.speed) / (2 * BRAKE) + 20); if (t.held) limitS = Math.min(limitS, at); }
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
        const behind = t.block, ahead = blockAhead({ dir: t.dir, s: next.s + 2 });
        if (blocks[behind]?.owner === t) blocks[behind].owner = null;
        if (blocks[ahead].owner && blocks[ahead].owner !== t) { t.block = -1; t.dwell = 1; t.served = next.s - 2; return; }
        blocks[ahead].owner = t; t.block = ahead;
      }
      t.served = next.s;
      t.dwell = DWELL[0] + rand() * (DWELL[1] - DWELL[0]);
    }
  }
  // The time lapse (js/rhb-pace.js): all trains together, so that they still cross on the loops as ever. `pace` × the time now;
  // `until`: the s of a lower limit ahead of the driver, before which it eases off as before a stop (js/missions-fun.js)
  const lapse = { on: false, pace: 1, until: Infinity };
  function stepLapse(dt) {
    const t = manual || riding;
    if (!t || t.off > 0) lapse.on = false;
    const stop = t && (t === manual ? stops[t.dir].find((q) => q.s > t.s - 1 && open(q.name))?.s ?? exitS[t.dir] : t.nextStop);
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
    const { a, b } = carOnRoute(routes[t.dir], t.s - offset, car, out);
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
      const route = routes[t.dir];
      let offset = 0;
      CONSIST[t.dir].forEach((car, c) => {
        const len = car.len, body = bodies[k++], s0 = t.s - offset, s1 = s0 - len;
        const visible = t.off <= 0 && s1 > 0 && s0 < route.len;
        if (visible) carPose(t, offset, car, pose);
        offset += len + GAP;
        if (!visible || !line.inside(pose.x, pose.z)) {
          body.prevX = body.x = 1e7; body.prevZ = body.z = 1e7; body.y = -1e4;
          return;
        }
        if (c === 0) t.y = pose.ya;
        const yaw = pose.yaw + (car.flip ? Math.PI : 0);
        euler.set(pose.climb * (car.flip ? 1 : -1), yaw, 0);
        look[0] = t.dir === 'south' ? 0 : 1; look[1] = (c === 0 ? 1 : 0) + (pose.a.tunnel && pose.b.tunnel ? 2 : 0); look[2] = i; look[3] = yaw;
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

  group.userData.stats = { trains: TRAINS, length: Math.round(line.south.len), stations: line.stations.map((s) => s.name), loops: loops.map((s) => s.name) };
  return { group, update, collidePlayer, bodies, trains, line, blocks, takeOver, setControls, cab, board, seat, boardable, alightSpots, stationOf, isTerminus, keepFree, lapse, front, waiting };
}
