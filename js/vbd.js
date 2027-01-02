import * as THREE from 'three/webgpu';
import { VBD_DATA } from './vbd-data.js';
import { busBays } from './bus-bays.js';
import { surfaceHeight, ROAD_TOP } from './terrain.js';
import { vehicleContact, resolveVehicleContact, sweptVehicleContact } from './vehicle-physics.js';
import { detourOf, lineOver } from './road-closures.js';
import { RAIL_CAR_CONTACT, playerContact, playerMass } from './vehicle-specs.js';
import { bellowsPositions, bellowsIndex, bellowsRingCount, trailerYaw, solveTrailerAxle, wrapAngle, MAX_BEND } from './bus-joint.js';
import { MAX_SPEED, BRAKE, DWELL, brakingSpeed, stepBus, stepHailed, hailPoint, enterRoute, nextStop, gapToBody, gapToStanding, bodyInTheWay } from './bus-stopping.js';
import { SERVICE, signMaterial, signGeometry, doorGeometry, doorMaterial } from './bus-signs.js';
import { COUNT, GROUPS, RING, wanted, untilDeparture, onward } from './bus-schedule.js';
import { LENGTH, WHEEL_RADIUS, FLEET_PLATES, buildCitaro, createCitaroMaterial, busData } from './citaro.js';
import { KINDS, MODELS, buildPostAuto, createPostAutoMaterial, postData } from './postauto.js';

// The buses in the valley (js/vbd-data.js, tools/fetch-vbd.mjs: OSM route relations). The Verkehrsbetrieb Davos: lines 301
// (Glaris – Platz – Dorf – Wolfgang – Laret), 303/304 (Platz – Dorf – Stilli), 305 (Dorf – Pischabahn, winter), 312 (Dorf –
// Dischma – Dürrboden, summer), 313 (Dorf – Teufi) and the night bus N34; PostAuto: 183 (Platz – Wiesen – Lenzerheide), 308 (Platz –
// Clavadel – Sertig), 310 (Glaris – Monstein), 331 (Platz – Flüela – Susch, summer) and 572 (Filisur). They leave the ends of their
// ways by the timetable (js/bus-schedule.js); a bus with nothing to drive for a while is off the road, and comes back on the
// line that lacks one. Each bus drives its line's mapped route in the right-hand lane,
// stopping at the stops, keeping its distance to the bus ahead and braking for the player, the cars and bikes in its lane
// and the people on the crosswalks; at the end of a route it carries on with the route of its
// line that starts there; at the edge of the map it drives off. A Mercedes-Benz Citaro in the VBD's yellow and white (js/citaro.js) or PostAuto's Setra or Iveco (js/postauto.js), with LED displays (js/bus-signs.js) at the front,
// behind the front door and across the rear showing the line and the destination. Every bus is a solid body: the player bounces off it, and the traffic (traffic.js) brakes behind it.

const WIDTH = 2.55, HALF_WIDTH = WIDTH / 2, MASS = 1.4e4, LANE = 1.7, BEND = 6;
// (the stepping from stop to stop: js/bus-stopping.js) HEADWAY: the distance kept to a bus ahead on the same route;
// BUS_GAP: to one of another line or route on the same street, BUS_LOOK metres ahead (at a stop they share it pulls up
// once that one has left)
const HEADWAY = 30, BUS_GAP = 5, BUS_LOOK = 60;
// At the end of a route, with the place it starts from taken: looking again every ENTRY_RETRY s, for ENTRY_PATIENCE s
const ENTRY_RETRY = 2, ENTRY_PATIENCE = 60;
// The street traffic (js/traffic.js) in the bus's lane ahead: it stops CAR_GAP metres short of a car or bike, PED_GAP
// short of people on a crosswalk, looking LOOK metres along its route in PROBE-metre pieces (so it follows the bends).
// Held up for BLOCKED seconds by a vehicle standing across its way (one crossing or turning in at a junction, which may
// itself be waiting for the bus), it drives on regardless for PUSH seconds at PUSH_SPEED (the car gets shoved aside): no
// bus and car wait for each other for ever at a junction. Behind a vehicle going its way it queues like everyone else,
// however long (a car ahead never waits for the bus behind it, so there is nothing to break; pushing through a queue
// only left cars and bikes tangled with the bus's front).
const CAR_GAP = 7, PED_GAP = 5, LOOK = 60, PROBE = 10, BLOCKED = 6, PUSH = 4, PUSH_SPEED = 2.5;
// Waiting for its minute at the end of its way: for up to STAND s at the stop, longer out of sight; comes and goes only
// with the player more than UNSEEN m away. A jump of the clock by more than JUMP minutes: all the buses set out anew.
const STAND = 25, STAND_SEEN = 45, UNSEEN = 130, JUMP = 45;
// The spare buses in the depot, for the lines that only run at an event (setLines)
const SPARE = 4;
const JOINT = 0.9; // the bellows' length: the gap between the two cars' end walls, the turntable in its middle
// Level of detail by the distance to the camera: the bus with its displays near, its simple shape in the same paint
// beyond FAR_LOD (back inside FAR_LOD - 20 m); shadows only from the buses within SHADOW_DISTANCE
const FAR_LOD = 160, SHADOW_DISTANCE = 100, OUT_OF_SIGHT = 4000; // (m: the simple shape from, shadows up to, not drawn at all from: three pixels)

function polyline(v) {
  const pts = [];
  if (typeof v.pts[0] === 'number') for (let i = 0; i < v.pts.length; i += 2) pts.push({ x: v.pts[i], z: v.pts[i + 1] });
  else pts.push(...v.pts); // (a detour's: js/road-closures.js)
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  const r = { ...v, pts, cum, len: cum[cum.length - 1] };
  r.bays = routeBays(r);
  return r;
}

// The bus bays along a route (js/bus-bays.js) on its right, the side it serves: from s0 to s1 the bus runs `out` metres
// further right than its lane, in the bay, easing in and out over PULL metres before and after
const PULL = 14, BAY_KERB_GAP = 0.5;
function routeBays(r) {
  const out = [];
  for (const bay of busBays()) {
    const at = (x, z) => {
      let best = null;
      for (let i = 1; i < r.pts.length; i++) {
        const a = r.pts[i - 1], b = r.pts[i], L = r.cum[i] - r.cum[i - 1];
        if (L < 1e-6) continue;
        const dx = (b.x - a.x) / L, dz = (b.z - a.z) / L, t = Math.max(0, Math.min(L, (x - a.x) * dx + (z - a.z) * dz));
        const px = a.x + dx * t, pz = a.z + dz * t, d = Math.hypot(x - px, z - pz);
        if (!best || d < best.d) best = { d, s: r.cum[i - 1] + t, rx: -dz, rz: dx };
      }
      return best;
    };
    const p = at(bay.cx, bay.cz);
    if (!p || p.d > 10 || p.rx * bay.nx + p.rz * bay.nz < 0.5) continue; // (another street, or the far side)
    const pa = at(bay.ax, bay.az), pb = at(bay.bx, bay.bz);
    // (the bus's side in the bay, BAY_KERB_GAP from its kerb)
    const lateral = bay.half + bay.depth - BAY_KERB_GAP - HALF_WIDTH - LANE;
    if (lateral > 0.3) out.push({ s0: Math.min(pa.s, pb.s) - 2, s1: Math.max(pa.s, pb.s) + 4, out: lateral });
  }
  return out;
}
const smooth01 = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** How far right of its lane a route's bus runs at s (in a bay) */
function bayOffset(r, s) {
  let o = 0;
  for (const b of r.bays || []) o = Math.max(o, b.out * smooth01((s - (b.s0 - PULL)) / PULL) * smooth01(((b.s1 + PULL) - s) / PULL));
  return o;
}

// Position (in the right-hand lane) and unit direction at distance s along a route
function pointAt(r, s, out = {}) {
  s = Math.max(0, Math.min(r.len, s));
  let lo = 1, hi = r.cum.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (r.cum[mid] < s) lo = mid + 1; else hi = mid; }
  const a = r.pts[lo - 1], b = r.pts[lo], seg = r.cum[lo] - r.cum[lo - 1] || 1e-6, t = (s - r.cum[lo - 1]) / seg;
  out.dx = (b.x - a.x) / seg; out.dz = (b.z - a.z) / seg;
  // right of the direction of travel (x east, z south): (-dz, dx). Within a few metres of a bend (a junction's corner)
  // the offset turns with the road, from one piece's normal to the next one's, meeting the lane's miter at the node:
  // the lane runs on without a jump sideways, and keeps its distance to the centreline round the corner.
  let nx = -out.dz, nz = out.dx;
  const blend = (c, d, along) => {
    const L = Math.hypot(d.x - c.x, d.z - c.z);
    if (L < 1e-6) return;
    const reach = Math.min(BEND, seg / 2, L / 2), w = 0.5 * (1 - along / reach);
    if (w <= 0) return;
    nx += (-(d.z - c.z) / L - nx) * w; nz += ((d.x - c.x) / L - nz) * w;
  };
  const ta = s - r.cum[lo - 1], tb = r.cum[lo] - s;
  if (lo >= 2 && ta < BEND) blend(r.pts[lo - 2], a, ta);
  if (lo + 1 < r.pts.length && tb < BEND) blend(b, r.pts[lo + 1], tb);
  const m = Math.hypot(nx, nz) || 1, k = (LANE + bayOffset(r, s)) / Math.max(0.6, (nx * -out.dz + nz * out.dx) / m) / m;
  out.x = a.x + (b.x - a.x) * t + nx * k; out.z = a.z + (b.z - a.z) * t + nz * k;
  return out;
}

// --- The bus -----------------------------------------------------------------------------------------------------------
// The joint between the two cars of an articulated bus (js/bus-joint.js), one mesh: the accordion bellows round the
// body's cross-section (`profile`), spanned between the end walls and bent with the bus (setBellowsBend), and the
// turntable under them. Its own geometry per bus (rewritten only when the bend changes); vertex colours: the crests a
// light grey, the valleys dark, the turntable steel. Origin: the hinge on the ground, +z towards the front car.
function bellowsGeometry(profile, gap) {
  const rings = bellowsRingCount(), n = profile.length;
  // the turntable: a flat disc on the floor between the cars, and its ring
  const table = new THREE.CylinderGeometry(0.78, 0.82, 0.14, 24, 1).toNonIndexed();
  table.translate(0, 0.3, 0);
  const tableCount = table.attributes.position.count;
  const count = rings * n + tableCount;
  const position = new Float32Array(count * 3), colour = new Float32Array(count * 3);
  for (let r = 0; r < rings; r++) {
    const c = r === 0 || r === rings - 1 ? 0.02 : r % 2 ? 0.52 : 0.1;
    for (let k = 0; k < n; k++) colour.set([c, c, c * 1.05], (r * n + k) * 3);
  }
  position.set(table.attributes.position.array, rings * n * 3);
  for (let i = rings * n; i < count; i++) colour.set([0.2, 0.205, 0.21], i * 3);
  const index = bellowsIndex(rings, n);
  for (let i = 0; i < tableCount; i++) index.push(rings * n + i);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  g.setIndex(index);
  g.userData = { profile, gap, bend: NaN };
  setBellowsBend(g, 0);
  return g;
}
function setBellowsBend(g, bend) {
  if (Math.abs(bend - g.userData.bend) < 0.002) return;
  g.userData.bend = bend;
  const pos = g.attributes.position;
  bellowsPositions(bend, g.userData.gap, g.userData.profile, { out: pos.array });
  pos.needsUpdate = true;
  g.computeVertexNormals();
  g.computeBoundingSphere();
}

/** `clock`: js/game-clock.js ({ total, minute, season }); without one every line runs as at noon in winter */
export function buildVBD(scene, { clock = null } = {}) {
  const group = new THREE.Group();
  group.name = 'VBD';
  group.userData.terrain = 'absolute';
  scene.add(group);
  const routes = (VBD_DATA?.variants || []).map(polyline);
  const idle = { group, update() {}, collidePlayer() {}, bodies: [], buses: [] };
  if (!routes.length) return idle;

  const citaro = buildCitaro(), material = createCitaroMaterial();
  const bellowsMaterial = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.05, side: THREE.DoubleSide });
  // (the displays and the open doors, placed on the 12 m bus; the articulated one's moved with its two cars)
  const { frontCar, rearCar } = citaro, doorPaint = doorMaterial();
  const solo = { signs: signGeometry(), doors: doorGeometry() };
  const post = Object.fromEntries(KINDS.map((kind) => [kind, { shape: buildPostAuto(kind), own: { signs: signGeometry({ bus: MODELS[kind] }), doors: doorGeometry({ bus: MODELS[kind] }) }, doors: MODELS[kind].doors }])), postPaint = createPostAutoMaterial();
  const artFront = { signs: signGeometry({ rear: false, shift: frontCar.shift }), doors: doorGeometry({ doors: [0, 1], shift: frontCar.shift }) };
  const artRear = { signs: signGeometry({ front: false, shift: rearCar.shift }), doors: doorGeometry({ doors: [1, 2], shift: rearCar.shift }) };
  const rand = (() => { let s = 20261030; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 1) >>> 0) / 4294967296; })();

  // The route a bus takes on from the end of `r`: the line's route starting nearest there (preferring the longest). The
  // 303 and the 304 run the same ring between Platz and Dorf in the two directions: where the one ends with no route of
  // its own back (the 304 at the Stilli, the 303 at Bahnhof Dorf), the bus goes on as the other.
  function nextRoute(r) {
    const end = r.pts[r.pts.length - 1];
    const nearest = (ref) => routes.filter((q) => q.ref === ref && q !== r)
      .map((q) => ({ q, d: Math.hypot(q.pts[0].x - end.x, q.pts[0].z - end.z) }))
      .sort((a, b) => a.d - b.d || b.q.len - a.q.len).find((o) => o.d < 400)?.q;
    return nearest(r.ref) || nearest(RING[r.ref]) || routes.find((q) => q.ref === r.ref && q.from === r.to) || r;
  }

  // The fleet: 1 to 8 the VBD's 12 m buses, from 12 on the articulated ones, each with its own plate
  const buses = [], numbers = { solo: 1, art: 12 };
  let plate = 0, postPlate = 0;
  /** A bus's meshes: per car its body, its displays (both lod.near), its far shape, its open doors */
  function dress(b) {
    const own = b.post ? post[b.kind] : null, paint = own ? postPaint : material;
    b.data = own ? postData(postPlate++, b.kind) : busData(plate++, b.art ? numbers.art++ : numbers.solo++);
    b.doors = own?.doors; // (js/stop-people.js: where people get in)
    b.lod = { far: false, seen: true, near: [], box: [], shadow: [], doors: [] };
    const sign = signMaterial(b.route);
    const car = (shape, own) => {
      const obj = new THREE.Group(), body = new THREE.Mesh(shape.geometry, paint), far = new THREE.Mesh(shape.far, paint);
      const display = new THREE.Mesh(own.signs, sign), doors = new THREE.Mesh(own.doors, doorPaint);
      body.castShadow = body.receiveShadow = far.receiveShadow = true;
      far.visible = doors.visible = false;
      body.userData.keepCpu = true; // (js/gpu-memory.js: a dent is pushed into the vertices, js/vehicle-damage-view.js)
      Object.assign(body.userData, b.data); Object.assign(far.userData, b.data);
      obj.add(body, far, display, doors);
      group.add(obj);
      b.lod.near.push(body, display); b.lod.box.push(far); b.lod.shadow.push(body); b.lod.doors.push(doors);
      return { obj, display };
    };
    const front = own ? car(own.shape, own.own) : car(b.art ? frontCar : citaro, b.art ? artFront : solo);
    b.mesh = front.obj; b.display = front.display;
    if (!b.art) return;
    b.frontLen = frontCar.len; b.rearLen = rearCar.len; b.len = frontCar.len + JOINT + rearCar.len; b.rearArm = rearCar.arm;
    const rear = car(rearCar, artRear);
    b.rear = rear.obj; b.rearDisplay = rear.display;
    b.joint = new THREE.Mesh(bellowsGeometry(frontCar.profile, JOINT), bellowsMaterial);
    b.joint.castShadow = true;
    group.add(b.joint);
  }
  for (const [kind, { buses: count }] of Object.entries(GROUPS)) for (let i = 0; i < count; i++) {
    const b = { route: routes.find((r) => r.ref === GROUPS[kind].lines[0]), kind, post: KINDS.includes(kind), s: LENGTH, speed: 0, dwell: 0, served: -1, y: undefined, ref: '', art: kind === 'art', len: LENGTH, frontLen: LENGTH, off: true };
    dress(b);
    buses.push(b);
  }

  for (let i = 0; i < SPARE && routes.length; i++) {
    const b = { route: routes[0], s: LENGTH, speed: 0, dwell: 0, served: -1, y: undefined, ref: '', art: false, len: LENGTH, frontLen: LENGTH, spare: true, off: true, diverted: true };
    numbers.solo = i % 2 ? 16 : 11; plate = FLEET_PLATES - 1 - i; // (the fleet numbers left free; plates of buses it is never seen beside)
    dress(b); b.mesh.visible = false;
    buses.push(b);
  }

  const bodies = buses.map((b) => ({ x: 1e7, z: 1e7, prevX: 1e7, prevZ: 1e7, y: -1e4, sin: 0, cos: 1, halfW: HALF_WIDTH, halfL: b.len / 2, mass: b.art ? MASS * 1.4 : MASS, vx: 0, vz: 0, angularVel: 0, tram: true }));
  // (bodies[i] goes with buses[i]; an articulated bus taken by the player (js/gta.js) has a second body for its rear car,
  // after them: away at x 1e7 while the bus is in service, its one body then covering both cars)
  for (const b of buses) if (b.art) bodies.push(b.rearBody = { x: 1e7, z: 1e7, prevX: 1e7, prevZ: 1e7, y: -1e4, sin: 0, cos: 1, halfW: HALF_WIDTH, halfL: 3.5, mass: MASS * 0.6, vx: 0, vz: 0, angularVel: 0, tram: true });

  bodies.forEach((body, i) => { body.of = buses[i] || buses.find((b) => b.rearBody === body); }); // (whose it is: js/gta-damage.js)

  const probe = {}, probe2 = {};
  // Distance to `p` ({ x, z, y? }) on the lane ahead of the bus's front, within `reach` (or Infinity)
  function ahead(b, p, reach = 45, side = HALF_WIDTH + 0.5) {
    const f = pointAt(b.route, b.s, probe), dx = p.x - f.x, dz = p.z - f.z;
    if (Math.abs(dx) > reach + 15 || Math.abs(dz) > reach + 15 || (p.y !== undefined && b.y !== undefined && Math.abs(p.y - b.y) > 4)) return Infinity;
    const d = dx * f.dx + dz * f.dz;
    return d > 0 && d < reach && Math.abs(dz * f.dx - dx * f.dz) < side ? d : Infinity;
  }
  const playerAhead = (b, player) => (player ? ahead(b, player) : Infinity);
  // The closed level crossings' barriers (js/level-crossings.js: bodies parked at x 1e7 while open)
  function barrierAhead(b, barriers) {
    let nearest = Infinity;
    for (const o of barriers) if (o.x < 1e6) nearest = Math.min(nearest, ahead(b, o, 80, HALF_WIDTH + (o.halfW || 1.5)));
    return nearest;
  }

  // The nearest car, bike or person on a crosswalk ahead in the bus's lane (traffic.js's obstacle grid): the gap from the
  // bus's front along its route, or Infinity; `hit` gets what it is (kind, speed along the route, heading · route)
  const hit = {}, found = {}, notVehicle = (o) => o.kind !== 'ped';
  // (the solo bus's body reaches NOSE metres past b.s: placed between b.s and b.s - 0.8 LENGTH, LENGTH long)
  const NOSE = LENGTH / 2 - LENGTH * 0.4;
  function trafficAhead(b, nearestAhead) {
    let best = Infinity;
    const nose = b.art && b.rear ? 0 : NOSE;
    for (let d = 0; d < LOOK && d < best; d += PROBE) {
      const p = pointAt(b.route, b.s + nose + d, probe);
      const g = d + nearestAhead(p.x, p.z, p.dx, p.dz, PROBE + 3, HALF_WIDTH + 0.2, b.y, found, b.push > 0 ? notVehicle : null);
      if (g < best) { best = g; hit.kind = found.kind; hit.speed = found.speed; hit.dot = found.dot; hit.own = found.own; }
    }
    return best;
  }

  // The cars of a bus the player drives or has left, as bodies for gapToStanding(): the front one, an articulated one's rear
  const ownFront = { halfW: HALF_WIDTH }, ownCars = [];
  function carsOf(o) {
    ownCars.length = 0;
    if (!Number.isFinite(o.cx)) return ownCars;
    const f = ownFront;
    f.x = o.cx; f.y = o.cy; f.z = o.cz; f.sin = Math.sin(o.yaw); f.cos = Math.cos(o.yaw); f.halfL = o.frontLen / 2;
    ownCars.push(f);
    if (o.rearBody && o.rearBody.x < 1e6) ownCars.push(o.rearBody);
    return ownCars;
  }

  // This frame's world, for limits()
  let frameDt = 0, framePlayer = null, frameBarriers = [], frameTraffic = null, sampled = null;
  const sampleProbe = {}, sampleRoute = (s) => pointAt(sampled, s, sampleProbe);
  // Whatever besides the stops holds the bus back, lowering `limit`: the bus ahead, the bends, the player, the closed
  // level crossings, the traffic
  function limits(b, limit) {
    const r = b.route, here = bodies[buses.indexOf(b)];
    sampled = r;
    for (let i = 0; i < buses.length; i++) {
      const o = buses[i];
      if (o === b || o.diverted || o.off) continue;
      if (o.held || o.parked) {
        // (the player's, driven or left standing off its line: whatever its route says, it is where it stands)
        for (const car of carsOf(o)) limit = Math.min(limit, brakingSpeed(gapToStanding(sampleRoute, b.s + (b.art && b.rear ? 0 : NOSE), car, BUS_LOOK, HALF_WIDTH + 0.3, b.y) - BUS_GAP));
        continue;
      }
      if (o.route === r) {
        const gap = o.s - b.s - o.len;
        if (gap > -o.len && gap < 120) limit = Math.min(limit, brakingSpeed(gap - HEADWAY));
        continue;
      }
      // Another line or route on the same street (they share long stretches, and stops)
      const body = bodies[i], reach = BUS_LOOK + 30;
      if (Math.abs(body.x - here.x) > reach || Math.abs(body.z - here.z) > reach) continue;
      const gap = gapToBody(sampleRoute, b.s + (b.art && b.rear ? 0 : NOSE), body, BUS_LOOK, b.y);
      if (gap < Infinity) limit = Math.min(limit, brakingSpeed(gap - BUS_GAP));
    }
    const a = pointAt(r, b.s + 4, probe), c = pointAt(r, b.s + 24, probe2);
    const turn = Math.acos(Math.max(-1, Math.min(1, a.dx * c.dx + a.dz * c.dz)));
    limit = Math.min(limit, MAX_SPEED * (1 - Math.min(0.65, turn / 1.1)));
    const blocked = playerAhead(b, framePlayer);
    if (blocked < Infinity) limit = Math.min(limit, Math.sqrt(2 * BRAKE * 2 * Math.max(0, blocked - 4)));
    // Stop at a closed level crossing, the bus's front a few metres before the barrier
    const barrier = barrierAhead(b, frameBarriers);
    if (barrier < Infinity) limit = Math.min(limit, brakingSpeed(barrier - 3));
    // ... and short of a closed street
    const closedAt = closureAhead(b);
    if (closedAt < Infinity) limit = Math.min(limit, brakingSpeed(closedAt - 3));
    // The traffic ahead: stop behind it, or follow it at its speed
    let heldBy = null;
    const gap = frameTraffic?.nearestAhead ? trafficAhead(b, frameTraffic.nearestAhead) : Infinity;
    if (gap < Infinity) {
      const keep = hit.kind === 'ped' ? PED_GAP : CAR_GAP;
      const v = Math.sqrt(Math.max(0, hit.speed * hit.speed + 2 * BRAKE * (gap - keep)));
      if (v < limit) { limit = v; heldBy = hit.kind === 'ped' ? null : hit.dot > 0.7 ? 'queue' : 'crossing'; }
    }
    // ...not for ever: held up by a vehicle standing across its way, the bus pushes on after a while (people on a
    // crosswalk always go first; a queue is a queue)
    if (heldBy === 'crossing' && b.speed < 0.5 && hit.own < 0.5) {
      b.blocked = (b.blocked || 0) + frameDt;
      if (b.blocked > BLOCKED) { b.push = PUSH; b.blocked = 0; }
    } else if (heldBy !== 'crossing' || b.speed > 1) b.blocked = 0;
    // pushing on: at a walking pace
    if (b.push > 0) limit = Math.min(limit, PUSH_SPEED);
    return limit;
  }

  // On with the line's route from here (the display changes with it), its tail where the route starts, once there is
  // room: another bus may be standing there (ENTRY_PATIENCE: two buses could each be waiting for the other's place)
  const now = () => (clock ? { minute: clock.minute, season: clock.season } : { minute: 720, season: 'winter' });
  const entryOf = (b) => (b.art ? b.len : LENGTH * 0.8);
  function taken(b, q) {
    const entry = entryOf(b), c = pointAt(q, entry / 2, probe);
    return buses.some((o, i) => o !== b && !o.held && !o.parked && !o.off && bodyInTheWay(c.x, c.z, entry / 2, HALF_WIDTH, bodies[i]));
  }
  const seen = (x, z) => !!framePlayer && Math.hypot(framePlayer.x - x, framePlayer.z - z) < UNSEEN;
  function nextLeg(b) {
    const { minute, season } = now();
    // (an event's own line, js/event-world.js: there and back without a timetable)
    const q = b.spare ? { route: nextRoute(b.route), wait: 0 } : clock ? onward(routes, b.route, season, minute) : { route: nextRoute(b.route), wait: 0 };
    const near = seen(b.cx, b.cz);
    if (b.route.leaves || !q || q.wait > STAND) {
      if (b.route.leaves || !near) { retire(b); return; }
      if (!q) { setService(b, true); b.dwell = ENTRY_RETRY; return; } // (the last run: it leaves once nobody looks)
    }
    b.entryWait ||= 0;
    if (b.entryWait < ENTRY_PATIENCE && taken(b, q.route)) {
      b.entryWait += ENTRY_RETRY; b.dwell = ENTRY_RETRY;
      return;
    }
    b.entryWait = 0;
    b.service = false;
    enterRoute(b, q.route, entryOf(b));
    if (q.wait) b.dwell = Math.min(STAND_SEEN, Math.max(b.dwell || 0, q.wait));
    showSign(b);
  }
  // Off the road, until its group has something to drive for it
  function retire(b) {
    b.off = true; b.service = false; b.entryWait = 0;
    divert(b, true);
    b.cx = b.cz = 1e7;
  }
  // A bus in the depot takes the next departure of a line that lacks one
  function enter(b) {
    const { minute, season } = now();
    let best = null;
    for (const [ref, count] of wanted(routes, b.kind, season, minute)) {
      if (buses.filter((o) => !o.off && !o.spare && o.route.ref === ref).length >= count) continue;
      for (const q of mapped) {
        if (q.ref !== ref) continue;
        const way = detours.get(q) || q, wait = untilDeparture(q, season, minute);
        if (wait > STAND || (best && wait >= best.wait)) continue;
        const p = way.pts[0];
        if (seen(p.x, p.z) || taken(b, way)) continue;
        best = { way, wait };
      }
    }
    if (!best) return;
    Object.assign(b, { route: best.way, off: false, y: undefined, entryWait: 0, blocked: 0, push: 0, cx: undefined, cz: undefined });
    enterRoute(b, best.way, entryOf(b));
    b.dwell = best.way.enters ? best.wait : Math.max(2, best.wait);
    if (best.way.enters) b.speed = 8; // (on its way already)
    showSign(b); divert(b, false);
  }
  // All the buses out on their ways at once (at the start, after a jump of the clock): each line's spread along those of its ways that
  // are driven at this hour, the longest first, there and back in turn
  function setOut() {
    const { minute, season } = now();
    for (const kind of Object.keys(GROUPS)) {
      const free = buses.filter((b) => b.kind === kind && !b.held && !b.parked && !b.hailed);
      for (const b of free) retire(b);
      for (const [ref, count] of wanted(routes, kind, season, minute)) {
        const own = mapped.filter((r) => r.ref === ref && untilDeparture(r, season, minute - 30) <= 90).sort((a, b) => b.len - a.len).slice(0, 2);
        for (let i = 0; i < count && own.length && free.length; i++) {
          const b = free.shift(), q = own[i % own.length], r = detours.get(q) || q, k = Math.floor(i / own.length), n = Math.ceil(count / own.length);
          Object.assign(b, { route: r, s: Math.max(b.len, r.len * (0.1 + 0.8 * (k + 0.5) / n)), speed: 0, dwell: rand() * 10, push: 0, off: false, y: undefined });
          b.served = r.stops.reduce((last, st) => (st.s <= b.s ? st.s : last), -1);
          showSign(b); divert(b, false);
        }
      }
    }
  }
  let clockAt = null, looked = 0;
  function dispatch(dt) {
    if (!clock) return;
    const total = clock.total, jumped = clockAt !== null && Math.abs(total - clockAt) > JUMP;
    clockAt = total;
    if (jumped) { setOut(); return; }
    if ((looked -= dt) > 0) return;
    looked = 1;
    for (const b of buses) if (b.off && !b.spare) enter(b);
  }
  /** The displays of a bus: its route's line and destination, or `Dienstfahrt` off its line */
  function showSign(b) {
    b.ref = b.route.ref;
    const m = signMaterial(b.service ? SERVICE : b.route);
    b.display.material = m;
    if (b.rearDisplay) b.rearDisplay.material = m;
  }

  // A closed street (setClosure: js/missions-wef.js, the march): { pts: [{ x, z }], r } — a bus on it is diverted (off
  // the street, out of sight, until it opens again); a bus coming towards it stops short of it like at a barrier
  let closure = null;
  const inClosure = (x, z) => {
    if (!closure || x == null) return false;
    const r2 = closure.r * closure.r;
    for (const p of closure.pts) { const dx = x - p.x, dz = z - p.z; if (dx * dx + dz * dz < r2) return true; }
    return false;
  };
  function divert(b, on) {
    b.diverted = on;
    for (const o of [b.mesh, b.rear, b.joint]) if (o) o.visible = !on;
    if (!on) return;
    b.speed = 0; b.push = 0;
    setBody(bodies[buses.indexOf(b)], 0, 0, 0, 0, 0, false);
    if (b.rearBody) setBody(b.rearBody, 0, 0, 0, 0, 0, false);
  }
  function setClosure(c) {
    closure = c && c.pts?.length ? c : null;
    if (!closure) for (const b of buses) if (b.diverted && !b.off) divert(b, false);
  }

  // The streets closed for an event (js/road-closures.js: laid closures, js/event-world.js): the routes that run along one
  // take the way round it, `graph` the streets a bus may use, and leave out the stops they no longer pass. A route with
  // no way round is driven as ever: the buses are the last let through. A bus takes the place on its new route nearest to
  // where it stands (it happens behind the fast-forward's veil).
  const mapped = routes.slice();
  let detours = new Map(); // a route as mapped → its way round, both ways round
  function setDetours(closures, graph) {
    const before = detours;
    detours = new Map();
    for (const [i, r] of mapped.entries()) {
      const way = closures.length ? detourOf(r, closures, graph) : null;
      if (way === false) console.warn(`[vbd] no way round for the ${r.ref} ${r.from} → ${r.to}`);
      const now = way ? polyline({ ...r, pts: way.pts, stops: way.stops, bays: undefined, mapped: r }) : r;
      if (way) detours.set(r, now);
      const old = before.get(r) || r;
      routes[i] = now;
      if (old === now) continue;
      for (const b of buses) if (b.route === old) {
        const at = nearestOn(now, pointAt(old, b.s, probe));
        b.route = now; b.s = Math.max(b.len, at); b.speed = 0; b.dwell = 0; b.push = 0;
        // (the stops behind it are served)
        b.served = now.stops.reduce((last, st) => (st.s <= b.s ? st.s : last), -1);
      }
    }
    return detours.size;
  }
  /** The lines that only run at an event (js/event-world.js): [{ ref, colour, from, to, via, stops, buses }]
   *  (js/road-closures.js lineOver), driven by the spare buses; [] sends them back to the depot */
  function setLines(lines, graph, closures = []) {
    const spare = buses.filter((b) => b.spare);
    for (const b of spare) if (!b.off && !b.held && !b.parked) { b.off = true; b.hailed = false; divert(b, true); }
    routes.length = mapped.length;
    let i = 0, run = 0;
    for (const l of lines) {
      const legs = lineOver(graph, l, closures);
      if (!legs) { console.warn(`[vbd] no way for the line ${l.ref} ${l.from} – ${l.to}`); continue; }
      const own = legs.map((leg, k) => polyline({ ref: l.ref, colour: l.colour, from: k ? l.to : l.from, to: k ? l.from : l.to, name: `Bus ${l.ref}`, ...leg }));
      routes.push(...own); run++;
      for (let k = 0; k < (l.buses || 1); k++) {
        while (spare[i] && !spare[i].off) i++; // (one the player has taken)
        const b = spare[i++];
        if (!b) break;
        const r = own[k % 2];
        Object.assign(b, { route: r, s: Math.max(LENGTH, r.len * (0.15 + 0.5 * Math.floor(k / 2))), speed: 0, dwell: 0, push: 0, served: -1, off: false, y: undefined });
        b.served = r.stops.reduce((last, st) => (st.s <= b.s ? st.s : last), -1);
        showSign(b); divert(b, false);
      }
    }
    return run;
  }
  function nearestOn(r, p) {
    let best = Infinity, s = 0;
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i], L = r.cum[i] - r.cum[i - 1] || 1e-6;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / (L * L)));
      const d = Math.hypot(p.x - a.x - (b.x - a.x) * t, p.z - a.z - (b.z - a.z) * t);
      if (d < best) { best = d; s = r.cum[i - 1] + t * L; }
    }
    return s;
  }
  function closureAhead(b) {
    if (!closure) return Infinity;
    const nose = b.art && b.rear ? 0 : NOSE;
    for (let d = 0; d <= LOOK; d += PROBE / 2) { const p = pointAt(b.route, b.s + nose + d, probe); if (inClosure(p.x, p.z)) return d; }
    return Infinity;
  }

  // The lamps of a bus in service and how far its wheels have rolled: braking (and standing), the right indicator before
  // a stop, the left one when it is about to leave and as it pulls out, both while it stops for the player
  const STOP_AHEAD = 30, PULL_OUT = 10;
  function signals(b, before, dt) {
    const l = b.data.lamps;
    spin(b, b.speed * dt);
    b.braking = b.speed < before - 0.3 * dt ? 0.25 : (b.braking || 0) - dt;
    l.x = b.braking > 0 || b.speed < 0.05 ? 1 : 0;
    const stop = b.dwell > 0 ? null : nextStop(b.route.stops, b.s, b.served), near = stop && stop.s - b.s < STOP_AHEAD;
    l.y = b.hailed || (b.dwell > 0 ? b.dwell < 2.5 : !near && b.served >= 0 && b.s - b.served < PULL_OUT) ? 1 : 0;
    l.z = b.hailed || near ? 1 : 0;
    l.w = 1;
  }
  const spin = (b, d) => { b.data.bus.z = (b.data.bus.z + d / WHEEL_RADIUS) % (2 * Math.PI); };

  function step(dt, player, barriers = [], traffic = null) {
    framePlayer = player;
    dispatch(dt);
    frameDt = dt; frameBarriers = barriers; frameTraffic = traffic;
    for (const b of buses) {
      if (b.held || b.parked || b.off) continue; // (the player's, js/gta.js; in the depot)
      const closed = inClosure(b.cx, b.cz);
      if (closed !== !!b.diverted) divert(b, closed);
      if (b.diverted) continue;
      if (b.push > 0) b.push -= dt;
      const before = b.speed;
      if (b.hailed) stepHailed(b, b.route, dt, limits);
      else if (stepBus(b, b.route, dt, limits, rand) === 'end') nextLeg(b);
      signals(b, before, dt);
    }
  }

  const euler = new THREE.Euler(0, 0, 0, 'YXZ'), front = {}, rearP = {};
  // A car spanning s0 (its front) to s1 along the route: centred between them, yawed and pitched to the road
  function placeCar(b, obj, s0, s1, len) {
    pointAt(b.route, s0, front); pointAt(b.route, s1, rearP);
    const yf = surfaceHeight(front.x, front.z, b.y), yr = surfaceHeight(rearP.x, rearP.z, b.y);
    const cx = (front.x + rearP.x) / 2, cz = (front.z + rearP.z) / 2, cy = (yf + yr) / 2;
    const yaw = Math.atan2(front.x - rearP.x, front.z - rearP.z);
    euler.set(-Math.atan2(yf - yr, len), yaw, 0);
    obj.position.set(cx, cy + ROAD_TOP, cz);
    obj.rotation.copy(euler);
    return { cx, cy, cz, yaw };
  }
  // The rear car of an articulated bus and its joint: the rear car hangs on the hinge (hx, hy, hz: on the ground, its
  // y with ROAD_TOP) GAP/2 behind the front car's end wall, turned to `rearYaw` (bent by MAX_BEND at most against the
  // front car's `yaw`); the bellows spanned between the two end walls, bent by the difference (js/bus-joint.js)
  function placeRear(b, hx, hy, hz, yaw, rearYaw, pitch) {
    const bend = Math.max(-MAX_BEND, Math.min(MAX_BEND, wrapAngle(rearYaw - yaw)));
    rearYaw = yaw + bend;
    const sn = Math.sin(rearYaw), cs = Math.cos(rearYaw), rl = b.rearLen, k = JOINT / 2 + rl / 2;
    const cx = hx - sn * k, cz = hz - cs * k;
    const ex = hx - sn * (JOINT / 2 + rl), ez = hz - cs * (JOINT / 2 + rl);
    const ye = surfaceHeight(ex, ez, hy) + ROAD_TOP;
    b.rear.position.set(cx, (hy + ye) / 2, cz);
    b.rear.rotation.set(-Math.atan2(hy - ye, JOINT / 2 + rl), rearYaw, 0, 'YXZ');
    b.joint.position.set(hx, hy, hz);
    b.joint.rotation.set(pitch, yaw, 0, 'YXZ');
    setBellowsBend(b.joint.geometry, bend);
    b.rearYaw = rearYaw;
    b.rearPose = { x: cx, z: cz, y: (hy + ye) / 2, yaw: rearYaw };
  }
  const hingeProbe = {}, axleProbe = {};
  function place() {
    buses.forEach((b, i) => {
      if (b.held || b.parked || b.diverted || b.off) return; // (placed by pose(), js/gta.js; diverted: off the street)
      let c;
      if (b.art && b.rear) {
        // The front car follows the route between its front and its end wall; the rear car hangs on the hinge, its
        // axle on the route (so it cuts the corners like the real one); the bellows bend between them
        const fl = b.frontLen;
        c = placeCar(b, b.mesh, b.s, b.s - fl, fl);
        b.y = c.cy;
        const sn = Math.sin(c.yaw), cs = Math.cos(c.yaw);
        const hinge = { x: c.cx - sn * (fl / 2 + JOINT / 2), z: c.cz - cs * (fl / 2 + JOINT / 2) };
        const hy = surfaceHeight(hinge.x, hinge.z, b.y) + ROAD_TOP;
        const arm = JOINT / 2 + b.rearArm;
        const sAxle = solveTrailerAxle((s) => pointAt(b.route, s, axleProbe), b.s - fl - JOINT / 2, hinge, arm);
        const axle = pointAt(b.route, sAxle, axleProbe);
        const far = Math.hypot(hinge.x - axle.x, hinge.z - axle.z) > 0.5 * arm;
        placeRear(b, hinge.x, hy, hinge.z, c.yaw, far ? Math.atan2(hinge.x - axle.x, hinge.z - axle.z) : c.yaw, b.mesh.rotation.x);
        const tail = pointAt(b.route, b.s - b.len, rearP), head = pointAt(b.route, b.s, front);
        b.cx = c.cx; b.cy = c.cy; b.cz = c.cz;
        c = { cx: (head.x + tail.x) / 2, cy: c.cy, cz: (head.z + tail.z) / 2, yaw: Math.atan2(head.x - tail.x, head.z - tail.z) };
      } else {
        c = placeCar(b, b.mesh, b.s, b.s - LENGTH * 0.8, LENGTH * 0.8);
        // (centre the body between the axles' points)
        b.y = c.cy;
        b.cx = c.cx; b.cy = c.cy; b.cz = c.cz;
      }
      b.yaw = b.mesh.rotation.y;
      const body = bodies[i];
      body.prevX = body.x; body.prevZ = body.z;
      body.x = c.cx; body.z = c.cz; body.y = b.y;
      body.sin = Math.sin(c.yaw); body.cos = Math.cos(c.yaw);
      body.vx = body.sin * b.speed; body.vz = body.cos * b.speed;
    });
  }

  // --- Taken by the player (js/gta.js, js/hijack.js) --------------------------------------------------------------------
  // hold(): out of service, placed by pose() where the player drives it (the articulated bus's rear car swinging behind
  // on its hinge, trailerYaw); park(): left standing, solid; release(): back on its line where it left it.
  const setBody = (body, x, y, z, yaw, halfL, solid) => {
    body.prevX = body.x; body.prevZ = body.z;
    if (!solid) { body.x = body.z = body.prevX = body.prevZ = 1e7; body.vx = body.vz = 0; return; }
    body.x = x; body.y = y; body.z = z; body.halfL = halfL;
    body.sin = Math.sin(yaw); body.cos = Math.cos(yaw);
    body.vx = body.vz = 0;
  };
  function hold(b) {
    b.held = true; b.parked = false; b.hailed = false; b.speed = 0; b.dwell = 0; b.push = 0;
    b.rearYaw ??= b.yaw;
    // Its body away at once, not with the first pose(): that comes after this frame's collidePlayer, which would find
    // the player's car standing inside the bus it has just taken and shove it a bus's width sideways (onto the kerb)
    const i = buses.indexOf(b);
    if (i >= 0) setBody(bodies[i], 0, 0, 0, 0, 0, false);
    if (b.rearBody) b.rearBody.own = true;
  }
  // { x, y (the ground under the front car, road top included), z, yaw, pitch, roll, speed, dt, solid (left standing:
  // both cars solid; driven: the rear car only, `own`: the player does not run into it), lamps (the player's car's state:
  // brake, left, right, reversing) }
  function pose(b, { x, y, z, yaw, pitch = 0, roll = 0, speed = 0, dt = 0, solid = false, lamps = null }) {
    const i = buses.indexOf(b);
    if (i < 0) return;
    b.mesh.position.set(x, y, z);
    b.mesh.rotation.set(pitch, yaw, roll, 'YXZ');
    b.y = y - ROAD_TOP; b.cx = x; b.cy = b.y; b.cz = z; b.yaw = yaw;
    spin(b, speed * dt);
    // (left standing: the lights out, its hazard lamps on; the car's indicators come flashing, 2: as they are)
    if (solid) b.data.lamps.set(0, 1, 1, 0);
    else if (lamps) b.data.lamps.set(lamps.x, lamps.y * 2, lamps.z * 2, lamps.w > 0.5 ? 3 : 1);
    const fl = b.art && b.rear ? b.frontLen : LENGTH;
    setBody(bodies[i], x, b.y, z, yaw, fl / 2, solid);
    if (b.art && b.rear) {
      const sn = Math.sin(yaw), cs = Math.cos(yaw), k = fl / 2 + JOINT / 2;
      b.rearYaw = trailerYaw(b.rearYaw ?? yaw, yaw, speed, dt, JOINT / 2 + b.rearArm);
      placeRear(b, x - sn * k, y, z - cs * k, yaw, b.rearYaw, pitch);
      const r = b.rearPose;
      setBody(b.rearBody, r.x, r.y - ROAD_TOP, r.z, r.yaw, b.rearLen / 2, true);
      b.rearBody.own = !solid;
    }
  }
  function park(b) {
    b.held = false; b.parked = true;
    b.data.lamps.set(0, 1, 1, 0);
    const i = buses.indexOf(b);
    if (i < 0) return;
    const fl = b.art && b.rear ? b.frontLen : LENGTH;
    setBody(bodies[i], b.cx, b.cy, b.cz, b.yaw, fl / 2, true);
    if (b.rearBody) b.rearBody.own = false;
  }
  function release(b) {
    b.held = false; b.parked = false; b.open = false; b.speed = 0; b.dwell = DWELL[0];
    setService(b, false);
    const i = buses.indexOf(b);
    if (i >= 0) bodies[i].halfL = b.len / 2;
    if (b.rearBody) { setBody(b.rearBody, 0, 0, 0, 0, 0, false); b.rearBody.own = false; }
  }

  // --- Flagged down by the player on foot (js/gta-takeover.js) ---
  // hail(): the bus stops for a pedestrian at { x, z }, its hazard lamps on and its door open once it stands, and stays
  // until it is taken (hold) or let go (unhail)
  function hail(b, p) {
    if (b.held || b.parked || b.diverted) return false;
    // (how far along its route they stand, on the way still ahead of it)
    let at = b.s, best = Infinity;
    for (let s = b.s - 20; s <= Math.min(b.route.len, b.s + 70); s += 1) {
      const c = pointAt(b.route, s, probe), d = Math.hypot(p.x - c.x, p.z - c.z);
      if (d < best) { best = d; at = s; }
    }
    b.hailAt = hailPoint(b.s, b.speed, at);
    b.hailed = true; b.push = 0; b.blocked = 0;
    return true;
  }
  function unhail(b) {
    if (!b.hailed) return;
    b.hailed = false;
    if (b.speed === 0) b.dwell = 1.5; // (the door closes)
  }
  /** A bus driven off its line shows it (Dienstfahrt); back on it, the line again */
  function setService(b, on) {
    if (!!b.service === !!on) return;
    b.service = !!on;
    showSign(b);
  }

  // Near: the bus with its displays, casting shadows within SHADOW_DISTANCE; far: its simple shape
  function levelOfDetail(eye) {
    if (!eye) return;
    buses.forEach((b, i) => {
      const d = Math.hypot((b.cx ?? 1e7) - eye.x, (b.cy ?? 0) - eye.y, (b.cz ?? 1e7) - eye.z);
      const far = b.lod.far ? d > FAR_LOD - 20 : d > FAR_LOD, seen = d < OUT_OF_SIGHT;
      if (far !== b.lod.far || seen !== b.lod.seen) {
        b.lod.far = far; b.lod.seen = seen;
        for (const o of b.lod.near) o.visible = !far;
        for (const o of b.lod.box) o.visible = far && seen;
      }
      const shadow = !far && d < SHADOW_DISTANCE;
      for (const o of b.lod.shadow) o.castShadow = shadow;
      // the doors open at a stop, for the player it has stopped for, and for the line driven by the player
      const open = !b.lod.far && !!(b.open || (!b.held && !b.parked && (b.speed || 0) < 0.05 && (b.hailed || b.dwell > 1)));
      b.doorsOpen = open; // (heard: js/audio-system.js busDoors)
      for (const o of b.lod.doors) if (o.visible !== open) o.visible = open;
    });
  }

  function update(dt, { player = null, barriers = [], camera = null, traffic = null } = {}) {
    step(Math.min(dt, 0.1), player, barriers, traffic);
    place();
    levelOfDetail(camera || player);
  }
  setOut();
  place();
  for (const body of bodies) { body.prevX = body.x; body.prevZ = body.z; }

  // The player against the buses: a bus does not give way, so the player takes the whole correction
  const contact = {}, playerBody = { x: 0, z: 0, prevX: 0, prevZ: 0, sin: 0, cos: 1, halfW: 0, halfL: 0, mass: 0, vx: 0, vz: 0, angularVel: 0 };
  function collidePlayer(pe, mode, controllers) {
    if (!pe || mode === 'helicopter' || mode === 'rhb') return;
    // (js/vehicle-specs.js: the mode's own box; the car the body it wears)
    const own = playerContact(mode, null);
    const halfW = own ? own.halfW : (pe.dims?.halfW ?? RAIL_CAR_CONTACT.halfW);
    const halfL = own ? own.halfL : (pe.dims?.halfL ?? RAIL_CAR_CONTACT.halfL);
    for (const b of bodies) {
      if (b.own && mode === 'car') continue; // (the rear car of the bus the player drives)
      const reach = b.halfL + halfL + HALF_WIDTH;
      if (Math.abs(pe.position.x - b.x) > reach + 2 || Math.abs(pe.position.z - b.z) > reach + 2) continue;
      if (pe.position.y > b.y + 3.6 || pe.position.y < b.y - 2) continue;
      const p = playerBody, heading = pe.heading || 0;
      p.x = pe.position.x; p.z = pe.position.z;
      p.prevX = pe.prevX ?? p.x; p.prevZ = pe.prevZ ?? p.z;
      p.sin = Math.sin(heading); p.cos = Math.cos(heading);
      p.halfW = halfW; p.halfL = halfL;
      p.mass = playerMass(mode, pe.dims);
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

  group.userData.stats = { buses: buses.filter((b) => !b.off).length, lines: [...new Set(buses.map((b) => b.ref))], routes: routes.length };
  return {
    group, update, collidePlayer, bodies, buses, routes, hold, pose, park, release, hail, unhail, setService, setClosure, setDetours, setLines, JOINT,
    /** For the player driving a line (js/side-income-jobs.js): where a bus stands at distance s of a route, the route
     *  a line carries on with at its end, and a held bus put on a route (its display shows the new destination) */
    pointAt, nextRoute,
    setRoute(b, route, s = 0, served = -1) { b.route = route; b.s = s; b.served = served; showSign(b); }
  };
}
