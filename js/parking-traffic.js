import { lotCars, takeLotBay, returnLotBay, paintLotCar, looseParkedCars } from './parking.js';
import { parkVehicle, releaseVehicle, inService } from './hijack.js';
import { leavePath, arrivePath, roundedPath, withRunUp, searchWay, pathAt, speedBefore } from './bay-moves.js';
import { TRAFFIC_MASS, TRAFFIC_MASS_DEFAULT } from './vehicle-specs.js';
import { ROAD_TOP, groundHeight, sidewalkRise } from './terrain.js';
import { TOWN_DATA } from './city-config.js';
import { PARKING_DATA } from './parking-data.js';
import { pointInRing, ringBounds } from './ground-geometry.js';

// The parked cars and the traffic are one town: round the player, now and then a parked car pulls out and drives off, and a
// car of the traffic turns into the bay left empty and parks: one or two a minute in sight of whoever stands about.
// - The way between a bay and the street: a bay beside a street has a curve onto its lane (js/bay-moves.js leavePath,
//   arrivePath); one deeper in a car park a way of its own, searched once over what a car drives on there (the mapped
//   driveways, the car park's asphalt; not over the raised sidewalks, the railway, through walls or other cars), out to
//   the nearest lane. A bay without either keeps its car. The search runs a slice at a time (SLICE), the nearest first.
// - Leaving: the parked car (an instance of js/parking.js) becomes a car of the traffic's pool wearing its paint (as
//   when the player gets into one, js/hijack.js), its bay goes empty (takeLotBay), and it drives itself: indicating,
//   forwards, or backing out where it stands nose first, to the street's edge, where it waits for a gap, and onto the
//   lane, where the traffic's driving takes over (kerb.join). Those the player sees go first, the nearest first.
// - Arriving: a car of the right body coming that way (or one of the pool put on the streets round about where nobody
//   sees it) is led to the bay's lane, slows, turns in and stops; then the bay's own car is back, in the newcomer's
//   paint and standing as it stopped, and the traffic's car goes back to the pool. A bay nobody came to gets its car
//   back unseen once the player is far away.
// While it manoeuvres a car is solid for the player (controllers.manoeuvringVehicles) and the traffic brakes behind it
// (trafficBodies); it waits for whoever is in its way (the player, people, the traffic), and the player can get into it
// (it is a car left standing).

const REACH = 10; // m from a bay's centre to its lane, for a curve straight onto it
const NEAR = 10, FAR = 140; // m from the player: where cars pull out
const EMPTY_MAX = 5, MOVES_MAX = 3;
const PAUSE = 17, PAUSE_MORE = 13, PAUSE_DRIVING = 8; // s between two cars pulling out (for a player who drives past them, more often)
const STAYS = 45; // s: how long a car that has just parked stays
const CRUISE = 2.8, CRUISE_BACK = 1.7; // m/s in the turn
const SET_OFF = 1.3; // s: it indicates before it moves
const RETURN_DISTANCE = 200; // m: an empty bay nobody parked in is filled unseen beyond this
const COMES_FROM = 260; // m of street before the bay on which a car is led to it
const GIVES_UP = 75, HELD_UP = 15; // s: a car led to a bay that has not come by then, or stands in a queue that long
const AGAIN = 180; // s: a bay without a way is looked at again after that
const SLICE = 0.4; // ms a frame for the search of the ways
const OFF_ROAD = 10; // m of a way over ground not known to be paved, at most
const KINDS = new Set(['sedan', 'suv', 'pv5', 'pv5cargo']); // (the bodies the traffic has too: no motorhomes)
// How much lower (m) a bay's car stands than one on the roadway: its lift (js/parking.js pose) is that of the ground it is on
const below = (car) => (car.lift ?? ROAD_TOP) - ROAD_TOP;

// What a car drives on off the streets: the mapped driveways and the car parks' asphalt, by 32 m squares (made once)
const PAVED_CELL = 32;
let pavedCells = null;
function pavedAt(x, z) {
  if (!pavedCells) {
    pavedCells = new Map();
    const add = (minX, maxX, minZ, maxZ, thing) => {
      for (let i = Math.floor(minX / PAVED_CELL); i <= Math.floor(maxX / PAVED_CELL); i++) for (let j = Math.floor(minZ / PAVED_CELL); j <= Math.floor(maxZ / PAVED_CELL); j++) {
        const k = i * 65536 + j;
        if (!pavedCells.has(k)) pavedCells.set(k, []);
        pavedCells.get(k).push(thing);
      }
    };
    const strips = (ways, half, kind) => {
      for (const r of ways) for (let i = 2; i < r.pts.length; i += 2) {
        const ax = r.pts[i - 2], az = r.pts[i - 1], bx = r.pts[i], bz = r.pts[i + 1], h = half(r);
        add(Math.min(ax, bx) - h, Math.max(ax, bx) + h, Math.min(az, bz) - h, Math.max(az, bz) + h, { kind, ax, az, dx: bx - ax, dz: bz - az, h });
      }
    };
    strips(TOWN_DATA.roads.filter((r) => r.kind === 'service' && !r.tunnel && !(r.layer < 0) && !/platz/i.test(r.name || '')), (r) => Math.max(1.6, (r.width || 3.5) / 2) + 0.4, 'drive');
    strips(TOWN_DATA.railways.filter((r) => !r.tunnel), () => 2.6, 'rail');
    for (const lot of PARKING_DATA) {
      if (!(lot.ring?.length >= 6)) continue;
      const b = ringBounds(lot.ring);
      add(b[0], b[2], b[1], b[3], { kind: 'lot', ring: lot.ring });
    }
  }
  let on = null;
  for (const t of pavedCells.get(Math.floor(x / PAVED_CELL) * 65536 + Math.floor(z / PAVED_CELL)) || []) {
    if (t.ring) { if (!on && pointInRing(t.ring, x, z)) on = 'lot'; continue; }
    const u = Math.max(0, Math.min(1, ((x - t.ax) * t.dx + (z - t.az) * t.dz) / (t.dx * t.dx + t.dz * t.dz || 1)));
    if ((t.ax + t.dx * u - x) ** 2 + (t.az + t.dz * u - z) ** 2 > t.h * t.h) continue;
    if (t.kind === 'rail') return 'rail';
    on = t.kind;
  }
  return on;
}

export function createParkingTraffic({ traffic, cm, trafficBodies }) {
  const kerb = traffic?.kerb;
  if (!kerb) return { update() {}, moves: [], empty: new Map() };
  const moves = [];
  const empty = new Map(); // the bays whose car drove off: key → { key, since, serving, coming, comingSince }
  const ways = new Map(); // the ways found: key → { x, z, heading (the car's when it was found), out, into, found }
  const parkedAt = new Map(); // when a car last parked in a bay
  const obstacles = cm.manoeuvringVehicles = [];
  const at = {}, last = { x: 0, z: 0, vx: 0, vz: 0, known: false };
  let clock = 0, leaveIn = 5, scanIn = 0, search = null;

  // What stands in the 16 m square of (x, z): asked for point by point along a line or over a grid (the controllers'
  // own lists are of 48 m squares, sorted at every call), kept for as long as `known` is
  function solidsAt(known, x, z) {
    const i = Math.floor(x / 16), j = Math.floor(z / 16), k = i * 65536 + j;
    let list = known.get(k);
    if (!list) {
      known.set(k, list = cm.nearColliders(i * 16 + 8, j * 16 + 8, 8).filter((c) => c.maxX > i * 16 - 2 && c.minX < i * 16 + 18 && c.maxZ > j * 16 - 2 && c.minZ < j * 16 + 18));
      for (const c of standing(i * 16 + 8, j * 16 + 8, 10)) list.push({ ...c }); // (their objects are used again)
    }
    return list;
  }
  // The trees, the lamp and sign posts, the vehicles left standing: what the snow groomer minds
  const GROOMER = { type: 'snowcat' };
  const standing = (x, z, r) => cm.dynamicColliders?.(GROOMER, x, z, r) || [];
  // Nothing solid stands in the car's way along the path (its own collider aside)
  function clear(path, car, from = 0) {
    for (let d = from; ; d += 1.2) {
      const p = pathAt(path, Math.min(d, path.len), at), y = groundHeight(p.x, p.z);
      for (const c of cm.nearColliders(p.x, p.z, car.half + 2)) {
        if (c === car.collider) continue;
        if (cm.boxContact(c, p.x, y + 0.3, p.z, p.heading, car.halfWidth + 0.1, car.half + 0.1, car.top, null)) return false;
      }
      for (const c of standing(p.x, p.z, car.half + 1)) if (cm.boxContact(c, p.x, y + 0.3, p.z, p.heading, car.halfWidth, car.half, car.top, null)) return false;
      if (d >= path.len) return true;
    }
  }
  // ... nor does it run over a raised sidewalk, unless a driveway crosses it there, or over the grass
  function onRoad(path, car, edges) {
    let off = 0;
    for (let d = 0; d <= path.len; d += 1) {
      const p = pathAt(path, d, at), on = pavedAt(p.x, p.z);
      if (on === 'rail' || (on !== 'drive' && sidewalkRise(p.x, p.z) > 0)) return false;
      if (!on && Math.hypot(p.x - car.x, p.z - car.z) > car.half + 0.5 && !kerb.laneNear(p.x, p.z, 3.4, -4, edges)) off++;
    }
    return off <= 3;
  }

  // --- The ways ----------------------------------------------------------------------------------------------------------
  // Each: out = { legs: paths driven one after the other, e, lane, s: where it joins the lane, mouth, gate: how far along the last leg it
  // stops for a gap }; into = { path, e, lane, s: where on the lane it begins, mouth }
  const placeOn = (foot) => (ds) => { const l = kerb.follow(foot, ds); return l && l[l.length - 1]; };
  // From a bay beside the street, by one curve
  function curves(car, way) {
    const near = kerb.edgesNear(car.x, car.z, 25), foot = near.length ? kerb.laneNear(car.x, car.z, REACH, 8, near) : null;
    if (!foot) return;
    const place = placeOn(foot);
    const out = leavePath(car, foot, foot, place), to = out && place(out.along);
    if (to && onRoad(out, car, near)) way.out = { legs: [out], e: to.e, lane: to.lane, s: to.s, mouth: foot, gate: -1 };
    const path = arrivePath(car, foot, foot, 0, place), from = path && place(path.along);
    if (from && onRoad(path, car, near)) way.into = { path, e: from.e, lane: from.lane, s: from.s, mouth: foot };
  }
  // From one deeper in, by the way found (`found`: from the ground before the bay to the street's edge), its bends as
  // wide as they go
  const cross = (a, b, c) => (b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x);
  const inLine = (a, b, c) => Math.abs(cross(a, b, c)) < 0.2 * Math.hypot(b.x - a.x, b.z - a.z) * Math.hypot(c.x - b.x, c.z - b.z);
  function mouthOf(points, goal) {
    // (the last stretch drawn out to the lane, where it meets it squarely enough: no corner just before the street)
    const a = points[points.length - 2], b = points[points.length - 1], l = a ? Math.hypot(b.x - a.x, b.z - a.z) : 0;
    const across = l > 2 ? ((b.x - a.x) * goal.dz - (b.z - a.z) * goal.dx) / l : 0, off = (goal.x - b.x) * goal.dz - (goal.z - b.z) * goal.dx;
    if (Math.abs(across) < 0.75 || across * off <= 0) return { points, foot: goal };
    const d = off / across, along = kerb.follow(goal, (b.x + (b.x - a.x) / l * d - goal.x) * goal.dx + (b.z + (b.z - a.z) / l * d - goal.z) * goal.dz);
    return along ? { points: points.slice(0, -1), foot: along[along.length - 1] } : { points, foot: goal };
  }
  function* build(car, found, way, radius) {
    const { points: A, foot } = mouthOf(found.points, found.goal);
    // (its bend at the street: from the foot to a place on the lane 6.6 m on, whose own direction it ends up in)
    const bend = (ds) => { const l = kerb.follow(foot, ds), p = l && l[l.length - 1]; return p && [{ x: p.x - p.dx * ds, z: p.z - p.dz * ds }, p]; };
    const ahead = bend(6.6), before = bend(-6.6);
    const points = [car, ...A];
    // (what lies straight ahead of the bay is no corner)
    while (points.length > 2 && inLine(points[0], points[1], points[2])) points.splice(1, 1);
    const next = points[1] || foot, nose = Math.sin(car.heading) * (next.x - car.x) + Math.cos(car.heading) * (next.z - car.z) > 0;
    if (ahead && !way.out) {
      const to = ahead[1];
      let legs = null;
      if (nose) { const p = roundedPath([...points, ...ahead], false, radius); legs = p && [p]; }
      else if (Math.hypot(next.x - car.x, next.z - car.z) < 16) {
        // (backed out to the first corner, the tail swinging away from the way out, and off forwards)
        const n = points[2] || foot, l = Math.hypot(n.x - next.x, n.z - next.z), b = { x: next.x - (n.x - next.x) / l * (radius + 0.3), z: next.z - (n.z - next.z) / l * (radius + 0.3) };
        const back = roundedPath([car, next, b], true, radius), on = roundedPath([b, ...points.slice(1), ...ahead], false, radius);
        legs = back && on && [back, on];
      }
      yield;
      if (legs?.every((p, i) => clear(p, car, i ? 0 : 1))) {
        const path = legs[legs.length - 1];
        let gate = path.len;
        for (const p of path.pts) if (Math.abs((p.x - foot.x) * foot.dz - (p.z - foot.z) * foot.dx) < car.half + 1.5) { gate = p.d; break; }
        way.out = { legs, e: to.e, lane: to.lane, s: to.s, mouth: foot, gate };
      }
    }
    if (before && !way.into) {
      const from = before[1], path = roundedPath([from, before[0], ...points.slice().reverse()], false, radius);
      yield;
      if (path && clear(path, car)) way.into = { path: { ...path, heading: path.pts[path.pts.length - 1].heading }, e: from.e, lane: from.lane, s: from.s, mouth: foot };
    }
  }
  function* findWay(car) {
    const way = { x: car.x, z: car.z, heading: car.heading, out: null, into: null, found: clock };
    ways.set(car.key, way);
    curves(car, way);
    yield;
    if (way.out && !clear(way.out.legs[0], car, 1.5)) way.out = null;
    if (way.into && !clear(way.into.path, car)) way.into = null;
    if (way.out && way.into) return;
    yield;
    const edges = kerb.edgesNear(car.x, car.z, 110), fx = Math.sin(car.heading), fz = Math.cos(car.heading);
    if (!edges.length) return;
    const known = new Map();
    const cost = (x, z) => {
      const on = pavedAt(x, z);
      if (on === 'rail' || (on !== 'drive' && sidewalkRise(x, z) > 0)) return 0;
      const y = groundHeight(x, z);
      if (Math.abs(y - (car.y ?? y)) > 9 || Math.abs(groundHeight(x + 1, z) - y) > 0.3 || Math.abs(groundHeight(x, z + 1) - y) > 0.3) return 0;
      for (const c of solidsAt(known, x, z)) {
        if (c.minX > x + 1.15 || c.maxX < x - 1.15 || c.minZ > z + 1.15 || c.maxZ < z - 1.15) continue;
        if (cm.boxContact(c, x, y + 0.3, z, 0, 1.15, 1.15, 1.5, null)) return 0;
      }
      return on || kerb.laneNear(x, z, 4, -2, edges) ? 1 : 6; // (the street itself, else grass or a yard)
    };
    const goal = (x, z) => kerb.laneNear(x, z, 4.2, 8, edges);
    // (out before the bay: the side where there is room)
    let best = null;
    for (const side of [1, -1]) for (const D of [car.half + 4.2, car.half + 3.2, car.half + 2.4]) {
      const start = { x: car.x + fx * D * side, z: car.z + fz * D * side };
      const found = yield* searchWay(start, cost, goal, best ? best.cost : 110);
      if (found && (!best || found.cost < best.cost)) best = found;
      if (found) break;
    }
    if (!best) return;
    // (over the grass for a few metres at most)
    let off = 0;
    const all = [...best.points, best.goal];
    for (let i = 1; i < all.length; i++) { const l = Math.hypot(all[i].x - all[i - 1].x, all[i].z - all[i - 1].z); for (let d = 0; d < l; d++) if (cost(all[i - 1].x + (all[i].x - all[i - 1].x) * d / l, all[i - 1].z + (all[i].z - all[i - 1].z) * d / l) > 1) off++; }
    if (off > OFF_ROAD) return;
    yield;
    const more = { out: way.out, into: way.into };
    for (const radius of [5.5, 4.4, 3.7]) { yield* build(car, best, more, radius); if (more.out && more.into) break; }
    way.out ||= more.out;
    way.into ||= more.into;
  }
  // The way of a bay's car as it stands now; undefined: not searched yet
  function wayOf(car) {
    const w = ways.get(car.key);
    if (w && !w.out && !w.into && clock - w.found > AGAIN) return undefined; // (something stood in the way perhaps)
    if (!w || Math.hypot(w.x - car.x, w.z - car.z) > 0.3 || Math.abs(Math.sin((w.heading - car.heading) / 2)) > 0.05) return undefined;
    return search?.car === car ? undefined : w;
  }
  function stepSearch() { // (a slice of the search; its longest steps are ~1 ms)
    const until = performance.now() + SLICE;
    do { if (search.run.next().done) { search = null; return; } } while (performance.now() < until);
  }

  const busyNear = (way, r) => moves.some((m) => Math.hypot(m.mouth.x - way.mouth.x, m.mouth.z - way.mouth.z) < r);
  // Could the player see over from where he stands (no house between)?
  const houses = new Map();
  function inSight(player, x, z) {
    if (houses.size > 2000) houses.clear(); // (cells come and go on the phone)
    const d = Math.hypot(x - player.x, z - player.z), y = (player.y ?? groundHeight(player.x, player.z)) + 1.7;
    for (let s = 3; s < d - 5; s += 3) {
      const px = player.x + (x - player.x) * s / d, pz = player.z + (z - player.z) * s / d;
      for (const c of solidsAt(houses, px, pz)) {
        if (c.loose || c.tree || c.minX > px || c.maxX < px || c.minZ > pz || c.maxZ < pz) continue;
        if (cm.boxContact(c, px, y, pz, 0, 0.1, 0.1, 0.4, null)) return false;
      }
    }
    return true;
  }

  function begin(move) {
    const { v, car } = move;
    move.path = move.legs[0]; move.leg = 0;
    move.obstacle = { position: { x: v.x, y: car.y, z: v.z }, heading: v.yaw, dims: { halfW: v.halfWidth, halfL: v.half, top: car.top } };
    move.body = { x: v.x, z: v.z, prevX: v.x, prevZ: v.z, y: car.y, sin: Math.sin(v.yaw), cos: Math.cos(v.yaw), halfW: v.halfWidth, halfL: v.half,
      mass: TRAFFIC_MASS[v.bodyType] || TRAFFIC_MASS_DEFAULT, vx: 0, vz: 0, angularVel: 0, parked: 'manoeuvre' };
    obstacles.push(move.obstacle);
    trafficBodies.push(move.body);
    // (the turn signal: to the side the way leads, from the street or onto it)
    const { pts } = move.legs[move.legs.length - 1], p1 = pts[pts.length - 1];
    const p0 = move.leaving && move.gate > 0 ? pathAt(move.legs[move.legs.length - 1], move.gate - 1) : pts[0];
    const right = (p1.x - p0.x) * Math.cos(p0.heading) - (p1.z - p0.z) * Math.sin(p0.heading);
    move.blink = right > 0 ? 1 : -1;
    move.total = move.legs.reduce((s, p) => s + p.len, 0);
    move.dist = move.driven = move.time = move.waited = move.lookIn = 0;
    move.blocked = false;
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
  // A car of the pool of this body: one off the road, or the farthest that nobody sees
  function spare(kind, player) {
    let best = null, bestD = 60;
    for (const v of traffic.cars) {
      if (v.bodyType !== kind || v.isPolice || v.isTaxi || v.ways || !inService(v)) continue;
      if (!v.edge) return v;
      const d = Math.hypot(v.x - player.x, v.z - player.z);
      if (d > bestD && (d > 300 || !kerb.seen(v.x, v.z, 5))) { best = v; bestD = d; }
    }
    return best;
  }

  // --- Leaving ---------------------------------------------------------------------------------------------------------
  // The cars that could go, those the player sees first, the nearest first. A driver passes them: the ones he is coming to
  function candidates(player, go) {
    const speed = Math.hypot(last.vx, last.vz), px = player.x + last.vx * 4, pz = player.z + last.vz * 4, list = [];
    for (const c of lotCars.all()) {
      if (c.taken || c.ownBody || c.stays || !KINDS.has(c.kind) || looseParkedCars.awake.has(c)) continue;
      const d = Math.hypot(c.x - player.x, c.z - player.z);
      if (d < NEAR || d > FAR || clock - (parkedAt.get(c.key) ?? -1e9) < STAYS) continue;
      const w = wayOf(c);
      if (w && !w.out) continue;
      const near = speed > 4 ? Math.hypot(c.x - px, c.z - pz) : d;
      list.push({ c, w, score: near + (kerb.seen(c.x, c.z, 2) ? 0 : 150) });
    }
    list.sort((a, b) => a.score - b.score);
    list.length = Math.min(list.length, 12);
    if (go) for (const q of list.slice(0, 4)) if (!inSight(player, q.c.x, q.c.z)) q.score += 90;
    return list.sort((a, b) => a.score - b.score);
  }
  function tryLeave(player, go) {
    const list = candidates(player, go);
    // (the ways of the first few are found before one of them goes; the others' meanwhile)
    if (!search) { const q = list.find((c) => !c.w); if (q) search = { car: q.c, run: findWay(q.c) }; }
    if (!go) return false;
    // (not always the very nearest)
    if (list.length > 2 && Math.random() < 0.4 && list[1].score < list[0].score + 30) list.unshift(...list.splice(1, 1));
    for (const { c: car, w } of list) {
      if (!w) return false;
      const way = w.out;
      if (busyNear(way, 22) || !way.legs.every((p, i) => clear(p, car, i ? 0 : 1.5))) continue;
      if (way.gate < 0 && !kerb.laneFree(way.e, way.lane, way.s, car.half + 10)) continue;
      const v = spare(car.kind, player);
      if (!v) continue;
      parkVehicle(v, { x: car.x, z: car.z, yaw: car.heading, y: car.y });
      v.ways = null;
      v.paint = [...car.paint];
      v.kerbLift = below(car);
      takeLotBay(car.key, cm);
      empty.set(car.key, { key: car.key, since: clock, serving: true, coming: null, comingSince: -1e9 });
      begin({ leaving: true, v, car, key: car.key, legs: way.legs, e: way.e, lane: way.lane, s: way.s, gate: way.gate, mouth: way.mouth, speed: 0 });
      return true;
    }
    return false;
  }

  // --- Arriving --------------------------------------------------------------------------------------------------------
  // The car led to the bay is on its lane and near enough to brake: it turns in
  function tryArrive(slot, car, way, player) {
    const v = slot.coming;
    if (v.conn || Math.abs(v.dl) > 0.25 || v.impactTime > 0) return false;
    const lane = kerb.upTo(v, way, 40);
    if (!lane) return false;
    v.slow = Math.max(4, Math.sqrt(CRUISE * CRUISE + 3 * lane.run));
    if (lane.run > 24 || lane.run < Math.max(0.5, (v.speed * v.speed - CRUISE * CRUISE) / (2 * 2.6))) return false;
    if (Math.hypot(car.x - player.x, car.z - player.z) < 7 || busyNear(way, 22) || !clear(way.path, car)) return false;
    const path = withRunUp(lane.points, way.path);
    const speed = v.speed;
    parkVehicle(v, { x: v.x, z: v.z, yaw: v.yaw, y: v.y });
    v.ways = null; v.slow = Infinity;
    slot.serving = true; slot.coming = null;
    begin({ leaving: false, v, car, key: slot.key, legs: [path], mouth: way.mouth, gate: -1, speed });
    return true;
  }
  // Who comes: a car of the traffic already on its way there, or one set on the streets round about where nobody sees it
  function call(slot, car, way, player) {
    slot.comingSince = clock;
    slot.ways ||= kerb.waysTo(way.e, COMES_FROM);
    const left = (e, s) => (e === way.e ? way.s - s : e.len - s + slot.ways.get(e).left + way.s);
    let best = null, bestD = COMES_FROM;
    for (const v of traffic.cars) {
      if (v.bodyType !== car.kind || v.isPolice || v.isTaxi || v.ways || !inService(v) || !v.edge || v.conn || v.wait > 2 || !slot.ways.has(v.edge)) continue;
      const d = left(v.edge, v.s);
      if (d > 28 && d < bestD) { best = v; bestD = d; }
    }
    if (!best) {
      const v = spare(car.kind, player);
      if (!v) return;
      const hidden = (x, z) => { const d = Math.hypot(x - player.x, z - player.z); return d > 25 && (!kerb.seen(x, z, 5) || (d > 60 && !inSight(player, x, z))); };
      let place = null;
      for (const e of [...slot.ways.keys()].sort((a, b) => slot.ways.get(a).left - slot.ways.get(b).left)) {
        for (let s = (e === way.e ? way.s - 30 : e.len - v.half - 1); s > v.half + 1 && !place; s -= 12) {
          const lane = e === way.e ? way.lane : Math.max(0, slot.ways.get(e).move.out.findIndex((j) => j >= 0));
          const x = e.sx + e.dx * s + e.rx * e.lanes[lane], z = e.sz + e.dz * s + e.rz * e.lanes[lane];
          if (left(e, s) > 28 && hidden(x, z) && kerb.laneFree(e, lane, s, car.half + 8)) place = { e, lane, s };
        }
        if (place) break;
      }
      if (!place) return;
      kerb.join(v, place.e, place.lane, place.s, 5);
      best = v;
    }
    kerb.lead(best, slot.ways);
    slot.coming = best;
  }
  function forget(slot) {
    if (slot.coming && slot.coming.ways === slot.ways) { slot.coming.ways = null; slot.coming.slow = Infinity; }
    slot.coming = null;
  }
  // The empty bays: one whose cell is gone is forgotten, one far from the player gets its car back, the others wait
  // for a car of the traffic
  function fillBays(player) {
    for (const slot of [...empty.values()]) {
      if (slot.serving) continue;
      const car = lotCars.get(slot.key);
      if (!car || !lotCars.isTaken(slot.key)) {
        if (!car) lotCars.give(slot.key);
        forget(slot);
        empty.delete(slot.key);
        continue;
      }
      if (Math.hypot(car.x - player.x, car.z - player.z) > RETURN_DISTANCE) {
        forget(slot);
        returnLotBay(slot.key, cm);
        empty.delete(slot.key);
        continue;
      }
      const way = wayOf(car)?.into, v = slot.coming;
      if (!way) continue; // (one that cannot be turned into from the street stays empty till the player is away)
      if (v) {
        // (gone elsewhere, held up, or past the bay)
        const lost = !inService(v) || !v.edge || !slot.ways.has(v.edge) || v.ways !== slot.ways || (v.edge === way.e && !v.conn && v.s > way.s);
        if (lost || v.wait > HELD_UP || clock - slot.comingSince > GIVES_UP) forget(slot);
        else if (moves.length < MOVES_MAX) tryArrive(slot, car, way, player);
      } else if (clock - slot.since > 6 && clock - slot.comingSince > 5) call(slot, car, way, player);
    }
  }
  function parked(move) {
    const { v, key } = move, car = lotCars.get(key);
    if (car) {
      car.heading = move.path.heading;
      paintLotCar(car, v.paint);
      returnLotBay(key, cm); // (while the registry still knows it: out of it first, the car stayed away for good)
      lotCars.remove(car);
      car.moved(car, cm);
    } else lotCars.give(key);
    empty.delete(key);
    parkedAt.set(key, clock);
    end(move);
    releaseVehicle(v);
  }

  // --- A frame of a car on its way -------------------------------------------------------------------------------------
  // Someone in the car's way, in the few metres it drives next: the player, people on foot, the traffic
  function inTheWay(move, player) {
    const { v, path } = move, reach = v.half + 0.4 + Math.min(3, move.speed * move.speed / 5 + 1);
    const p = pathAt(path, Math.min(path.len, move.dist + 1.5), at), sign = path.reverse ? -1 : 1;
    const fx = Math.sin(p.heading) * sign, fz = Math.cos(p.heading) * sign;
    const hit = (x, z, r) => { const dx = x - v.x, dz = z - v.z, a = dx * fx + dz * fz; return a > 0 && a < reach + r && Math.abs(dx * fz - dz * fx) < v.halfWidth + 0.35 + r; };
    if (hit(player.x, player.z, last.known && Math.hypot(last.vx, last.vz) > 4 ? 1.2 : 0.4)) return true;
    for (const q of traffic.peds || []) if (q.placed && hit(q.x, q.z, 0.3)) return true;
    for (const q of traffic.cars) if (q !== v && (q.edge || q.parked) && hit(q.x, q.z, q.half * 0.8)) return true;
    for (const q of traffic.bikes || []) if (q.edge && hit(q.x, q.z, 0.7)) return true;
    return false;
  }
  function step(move, dt, player) {
    const { v, path } = move, final = move.leg === move.legs.length - 1;
    if (v.held || !v.parked) { end(move); return; } // (the player got into it: theirs now; the bay stays empty)
    move.time += dt;
    const rest = path.len - move.dist;
    const cruise = path.reverse ? CRUISE_BACK : CRUISE;
    let cap = move.dist < path.curveFrom ? speedBefore(path.curveFrom - move.dist, cruise, 2.8) : cruise;
    if (!move.leaving || path.reverse || !final) cap = Math.min(cap, speedBefore(rest, 0.25, 1.6));
    if (move.leaving && move.time < SET_OFF) cap = 0;
    // (at the street's edge it waits for a gap; the longer it has waited, the smaller the one it takes)
    if (final && move.gate >= 0 && move.dist < move.gate + 0.5 && !move.through) {
      if (rest - (path.len - move.gate) < 5 && kerb.laneFree(move.e, move.lane, move.s, v.half + (move.waited > 12 ? 3 : 6))) move.through = move.dist > move.gate - 1.5;
      if (!move.through) cap = Math.min(cap, speedBefore(move.gate - move.dist, 0, 1.6));
    }
    // (someone in its way: it waits)
    if ((move.lookIn -= dt) <= 0) { move.lookIn = 0.2; move.blocked = inTheWay(move, player); }
    if (move.blocked && move.time < 90) cap = 0;
    if (move.speed < 0.1) move.waited += dt;
    if (move.waited > 45 && !kerb.seen(v.x, v.z, 5)) { // (hopeless: gone while nobody looks)
      if (move.leaving) { end(move); releaseVehicle(v); } else { move.path = move.legs[move.legs.length - 1]; parked(move); }
      return;
    }
    move.speed = Math.max(0, move.speed + Math.max(-3.5 * dt, Math.min(1.6 * dt, cap - move.speed)));
    const from = move.dist;
    move.dist = Math.min(path.len, move.dist + move.speed * dt);
    move.driven += move.dist - from;
    const p = pathAt(path, move.dist, at);
    let turn = p.heading - v.yaw;
    turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
    const driven = (path.reverse ? -1 : 1) * move.speed * dt;
    v.prevX = v.x; v.prevZ = v.z;
    v.x = p.x; v.z = p.z; v.yaw = p.heading;
    v.tx = Math.sin(p.heading); v.tz = Math.cos(p.heading);
    if (Math.abs(driven) > 1e-4) v.steer += (Math.max(-0.6, Math.min(0.6, Math.atan(2 * v.axle * turn / driven))) - v.steer) * Math.min(1, dt * 8);
    v.blink = move.blink;
    v.kerbLift = below(move.car) * (move.leaving ? 1 - move.driven / move.total : Math.max(0, (move.dist - path.curveFrom) / (path.len - path.curveFrom)));
    const o = move.obstacle, b = move.body;
    o.position.x = p.x; o.position.z = p.z; o.position.y = Number.isFinite(v.y) ? v.y : o.position.y; o.heading = p.heading;
    b.prevX = b.x; b.prevZ = b.z; b.x = p.x; b.z = p.z; b.y = o.position.y; b.sin = v.tx; b.cos = v.tz;
    b.vx = (b.x - b.prevX) / dt; b.vz = (b.z - b.prevZ) / dt;
    if (move.dist < path.len - 0.02) return;
    if (!move.leaving) { parked(move); return; }
    if (!final) { move.path = move.legs[++move.leg]; move.dist = 0; move.speed = 0; return; }
    // On the lane: the traffic's driving takes over, once there is room (or it has waited long enough)
    move.joinWait = (move.joinWait || 0) + dt;
    if (!path.reverse || kerb.laneFree(move.e, move.lane, move.s, v.half + 3) || move.joinWait > 4) {
      end(move);
      kerb.join(v, move.e, move.lane, move.s, Math.max(0.5, move.speed));
    }
  }

  /** `quiet`: nobody pulls out and nobody is led to a bay (a mission has the car park, js/missions-data-resort.js); who is on the way drives on */
  function update(dt, player, quiet = false) {
    if (!player) return;
    clock += dt;
    // (how the player moves; a teleport is no speed)
    const vx = (player.x - last.x) / Math.max(dt, 1e-3), vz = (player.z - last.z) / Math.max(dt, 1e-3);
    last.known = Math.hypot(vx, vz) < 60;
    if (last.known) { last.vx += (vx - last.vx) * Math.min(1, dt * 2); last.vz += (vz - last.vz) * Math.min(1, dt * 2); } else last.vx = last.vz = 0;
    last.x = player.x; last.z = player.z;
    if (search) stepSearch();
    for (const move of [...moves]) step(move, dt, player);
    leaveIn -= dt;
    if (quiet) { leaveIn = Math.max(leaveIn, PAUSE); return; }
    if ((scanIn -= dt) > 0) return;
    scanIn = 0.25;
    fillBays(player);
    if (leaveIn > 6 && search) return; // (the ways for the next one are found in the pause)
    if (tryLeave(player, leaveIn <= 0 && moves.length < MOVES_MAX && empty.size < EMPTY_MAX)) leaveIn = Math.hypot(last.vx, last.vz) > 4 ? PAUSE_DRIVING : PAUSE + Math.random() * PAUSE_MORE;
  }

  return { update, moves, empty, ways, findWay };
}
