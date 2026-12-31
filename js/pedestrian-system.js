import { blockAt } from './city-config.js';
import { surfaceHeight, ROAD_TOP } from './terrain.js';
import { standLift } from './drawn-ground.js';
import { isWinter } from './season.js';
import { createPedestrianRoutes, swayAt } from './pedestrian-routes.js';
import { PersonRig, habitsOf, PEDESTRIAN_DIVE_DURATION, rollHairstyle } from './pedestrians.js';
import { peopleCrowd } from './character/street.js';
import { loadPersonClips } from './person-clips.js';
import { life } from './character/life.js';
import { QUALITY, LIVE } from './quality.js';
import { gwrCount } from './gwr.js';

// Local pedestrian population: connected walks, curb queues, conversations and player avoidance.
// Traffic supplies crossing permissions and view checks; this system owns the crowd and its animation.
// Davos is a village: a few hundred people within the local radius, spread thinly over its short sidewalks.
// (1000 used to pile up, overlapping, on the few dozen walkable sidewalk lines near the Promenade.)
const NUM_PEDS = QUALITY.pedestrians; // 260 (90 on the mobile profile, js/quality.js)
const PED_SPACING = 8; // m of walking line per person placed on it; spawning never packs a line tighter than this
// ... nor puts one more where CROWD people already are within CROWD_RADIUS m, nor into a connected piece of sidewalk that
// holds one every PIECE_SPACING m of its two lines: some are closed pockets of a hundred metres, and filled up without
// end from the streets round about (50 people within 10 m)
const PIECE_SPACING = 6, CROWD = 4, CROWD_RADIUS = 12, BUNCH = 7;
const MAX_CURB_QUEUE = 5; // people waiting on one side of a crosswalk, walking one way, before others go elsewhere
// Some of Davos' sidewalk lines form small pockets that are easy to walk into but hard to leave (short stubs, curb
// corners only linked one way) or curbs whose crosswalk rarely gets clear. Whoever has not got further than
// STUCK_DISTANCE from where they were STUCK_TIME seconds ago is placed afresh once out of view.
const STUCK_TIME = 45;
const STUCK_DISTANCE = 15;
const PED_RADIUS = 320;
const NEAR_RADIUS = 350;
const PED_SPAWN_DISTANCE = 150;
const PED_AVOID_INTERVAL = 0.12;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

function createPedestrianSystem(network, { player, nearEdges, nearSignals, mayCross, walkOn, visible, nearView }) {
  let clock = 0;
  let focusX = 0, focusZ = 140;
  let hasView = false;
  let pedRange = 0;
  let pedCursor = 0;

  for (const n of network.nodes) {
    n.walkers = []; // pedestrians on its crosswalks
    n.curb = []; // pedestrians at or approaching its curbs
  }

  // One instanced draw per level of detail; every pedestrian has a PersonRig that plants its footsteps on the
  // sidewalk (no sliding), with their own build, height, sex, hair, clothes and gait
  const pedCrowd = peopleCrowd(NUM_PEDS, { role: 'street' });
  // Others drawn with them, posed by whoever put them in: { rig, x, z, shown } (js/stop-people.js on phones)
  const guests = new Set();
  // Motion-captured stances (js/person-clips.js) for whoever stands: idling at a curb or a stop, talking & listening
  let clips = null;
  loadPersonClips().then((lib) => { clips = lib; }).catch((e) => console.warn(e));
  const hash = (i, salt) => {
    const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  const peds = [];
  for (let i = 0; i < NUM_PEDS; i++) {
    const female = hash(i, 1) < 0.48;
    const hairRoll = hash(i, 2);
    peds.push({
      placed: false,
      crossesStreets: i % 6 === 0, // some start near crossings; everyone can use them along their route
      x: 0,
      z: 0,
      ax: 0, // track: start, direction, length; position along it and walking direction
      az: 0,
      ux: 0,
      uz: 1,
      len: 1,
      t: 0,
      dir: 1,
      node: null, // the intersection of its crosswalk, which side of it, where along it
      side: 0,
      coord: 0,
      line: 0, // its line over the crosswalk, off the centre line
      waiting: false,
      speed: 1.22 + (i % 5) * 0.1 + hash(i, 3) * 0.08, // preferred walking speed
      v: 0, // current speed, easing up to it and down to stops
      pause: 0,
      route: null,
      piece: null, // the connected sidewalk it walks on
      nextRoute: null,
      nextLeg: 0,
      goalX: 0,
      goalZ: 0,
      goalTime: 0,
      restTime: 0,
      anchorX: 0, // where it was STUCK_TIME ago, to notice it going round in a pocket of sidewalk
      anchorZ: 0,
      anchorTime: Infinity,
      socialTime: 0,
      conversation: null,
      avoidUntil: 0,
      avoidCheck: 0,
      avoidSpeed: 0,
      avoidT: 0,
      resumeDir: 0,
      dodge: 0,
      dodgeTarget: 0,
      diveStart: -Infinity,
      diveHeading: 0,
      diveT: 0,
      rig: new PersonRig({
        seed: i * 1.6180339 + 0.13,
        female,
        scale: (female ? 0.91 : 0.97) + hash(i, 4) * 0.1,
        girth: 0.9 + hash(i, 5) * 0.24,
        ...rollHairstyle(hairRoll, female),
        armSwing: 0.75 + hash(i, 6) * 0.5,
        stride: 0.94 + hash(i, 7) * 0.12
      })
    });
    peds[i].rig.passerBy = true; // (some are children)
  }

  const KERB = 1.6; // how far along a crosswalk track pedestrians wait to cross (the curb is 2 m along)
  const pedRoutes = createPedestrianRoutes(network, blockAt);
  const track = { ax: 0, az: 0, ux: 0, uz: 1, len: 1, node: null, side: 0, line: 0, route: null };

  function sidewalkTrack(e) {
    const choices = pedRoutes.along(e).filter(pedRoutes.roomy);
    if (!choices.length) return false;
    const route = choices[Math.floor(Math.random() * choices.length)];
    Object.assign(track, route, { route });
    return true;
  }

  // Placed pedestrians per walking line, rebuilt once a frame before replenishing, so spawns spread out instead of
  // filling the few sidewalk lines near the focus.
  const trackLoad = new Map(), loaded = new Set();
  function countTracks() {
    trackLoad.clear();
    for (const piece of loaded) piece.load = 0;
    loaded.clear();
    for (const p of peds) {
      if (!p.placed || !p.route) continue;
      trackLoad.set(p.route, (trackLoad.get(p.route) || 0) + 1);
      if (p.piece) { p.piece.load++; loaded.add(p.piece); }
    }
  }
  const pieceFull = (piece) => piece.load >= Math.max(1, piece.metres / PIECE_SPACING);
  function crowded(x, z, most = CROWD, r = CROWD_RADIUS) {
    let near = 0;
    for (const q of peds) if (q.placed && Math.abs(q.x - x) < r && Math.abs(q.z - z) < r && ++near >= most) return true;
    return false;
  }
  // Walkers bunch at the ends of a sidewalk all the same: one of a bunch nobody sees goes elsewhere (one is looked at a
  // frame)
  let bunchCursor = 0, noRoom = 0;
  function outOfBunch() {
    const p = peds[bunchCursor = (bunchCursor + 1) % NUM_PEDS];
    return p.placed && !p.conversation && !p.waiting && !p.node && crowded(p.x, p.z, BUNCH, 8) && !nearView(p.x, p.z, 2, PED_SPAWN_DISTANCE, p.surfaceY) ? p : null;
  }
  // How many people a walking line takes: one every PED_SPACING m where it runs between houses, one every
  // RURAL_SPACING m out of the villages (the Flüela and Landwasser roads, the side valleys), so that a pass road
  // far from town has a hiker or two instead of the whole crowd walking its shoulders.
  const RURAL_SPACING = 600;
  const BUILT_SAMPLE = 40; // m between the points of a line tested for houses nearby
  const BUILT_RADIUS = 60;
  const BUILT_HOUSES = 3; // register entries within BUILT_RADIUS that make a point built-up
  const trackCapacity = new WeakMap();
  function capacity(route) {
    let cap = trackCapacity.get(route);
    if (cap !== undefined) return cap;
    if (route.node) cap = Math.max(1, Math.floor(route.len / PED_SPACING)); // (crosswalks are in town anyway)
    else {
      const samples = Math.max(1, Math.round(route.len / BUILT_SAMPLE));
      let built = 0;
      for (let k = 0; k < samples; k++) {
        const t = (k + 0.5) / samples * route.len;
        if (gwrCount(route.ax + route.ux * t, route.az + route.uz * t, BUILT_RADIUS, BUILT_HOUSES) >= BUILT_HOUSES) built++;
      }
      const share = built / samples;
      // (a fractional place is rounded up or down at random once per line, so short rural lines are mostly empty)
      cap = Math.floor(route.len * share / PED_SPACING + route.len * (1 - share) / RURAL_SPACING + Math.random());
      if (pedRoutes.twinned(route)) cap = Math.ceil(cap / 2); // (the street's other direction has the same line)
      if (share > 0) cap = Math.max(1, cap);
    }
    trackCapacity.set(route, cap);
    return cap;
  }
  const trackFull = (route) => (trackLoad.get(route) || 0) >= capacity(route);

  function crosswalkTrack(n) {
    const choices = pedRoutes.across(n);
    if (!choices.length) return false;
    const route = choices[Math.floor(Math.random() * choices.length)];
    Object.assign(track, route, { route });
    return true;
  }

  // Who is at (or just past) the curbs of each intersection's crosswalks, for whoever comes up behind to queue
  const QUEUE_GAP = 0.62; // m from one person standing in a queue to the next
  const curbNodes = [];
  const curbProgress = (p) => (p.dir > 0 ? p.t : p.len - p.t); // m along its way over (the curb it waits at is KERB)
  function atCurb(p) {
    const crossing = !p.node && p.nextRoute?.find((leg, i) => i >= p.nextLeg && leg.track.node);
    const n = p.node || crossing?.track.node;
    if (!n || (p.node && curbProgress(p) > KERB + 0.5) || n.curb.includes(p)) return;
    if (!n.curb.length) curbNodes.push(n);
    n.curb.push(p);
  }
  function gatherCurbs() {
    for (const n of curbNodes) n.curb.length = 0;
    curbNodes.length = 0;
    for (const p of peds) if (p.placed) atCurb(p);
  }

  // Try crosswalks first for crossing pedestrians, then fall back to sidewalks if no suitable crossing fits.
  function spawnPed(p, rMin, rMax, protectView) {
    p.surfaceY = undefined; // a new walk: its level comes from the terrain again
    for (let attempt = 0; attempt < 10; attempt++) {
      const crosswalk = p.crossesStreets && nearSignals.length > 0 && attempt < 5;
      const ok = crosswalk
        ? crosswalkTrack(nearSignals[Math.floor(Math.random() * nearSignals.length)])
        : nearEdges.length > 0 && sidewalkTrack(nearEdges[Math.floor(Math.random() * nearEdges.length)]);
      if (!ok || trackFull(track.route)) continue;
      const piece = pedRoutes.piece(track.route);
      if (pieceFull(piece)) continue;
      const along = (focusX - track.ax) * track.ux + (focusZ - track.az) * track.uz;
      const minT = Math.max(0, along - rMax), maxT = Math.min(track.len, along + rMax);
      if (minT > maxT) continue;
      const t = crosswalk ? (Math.random() < 0.5 ? Math.random() * KERB : track.len - Math.random() * KERB) : minT + Math.random() * (maxT - minT);
      const off = track.around ? swayAt(track.around, t) : 0; // (round the parking bays on the line)
      const x = track.ax + track.ux * t + track.uz * off;
      const z = track.az + track.uz * t - track.ux * off;
      const d = Math.hypot(x - focusX, z - focusZ);
      if (d < rMin || d > rMax || (protectView && nearView(x, z, 2, PED_SPAWN_DISTANCE))) continue;
      if (player.active && Math.hypot(x - player.x, z - player.z) < 10) continue;
      if (crosswalk && track.node.curb.some((q) => Math.hypot(q.x - x, q.z - z) < QUEUE_GAP)) continue;
      if (crowded(x, z)) continue;
      if (p.conversation) endConversation(p.conversation);
      Object.assign(p, track);
      p.t = t;
      p.dir = t < track.len * 0.5 ? 1 : -1;
      p.x = x;
      p.z = z;
      p.v = crosswalk ? 0 : p.speed;
      p.pause = 0;
      p.avoidUntil = 0;
      p.resumeDir = 0;
      p.dodge = p.dodgeTarget = 0;
      p.leap = null;
      p.diveStart = -Infinity;
      p.avoidCheck = clock + Math.random() * PED_AVOID_INTERVAL;
      p.nextRoute = null;
      p.nextLeg = 0;
      p.goalTime = 0;
      p.restTime = clock + 25 + Math.random() * 45;
      p.anchorX = x;
      p.anchorZ = z;
      p.anchorTime = clock + STUCK_TIME;
      p.socialTime = clock + 5 + Math.random() * 15;
      p.rig.placed = false; // stands afresh where it now is
      p.placed = true;
      trackLoad.set(track.route, (trackLoad.get(track.route) || 0) + 1);
      p.piece = piece;
      piece.load++;
      loaded.add(piece);
      if (crosswalk) atCurb(p);
      return true;
    }
    return false;
  }

  // Continue through validated sidewalk corners. Crossing tracks retain their curb queues and right of way;
  // only a dead end needs a turnaround. Goals guide local choices without a city-wide path search.
  const PED_ACCEL = 1.3; // m/s^2 setting off
  const PED_BRAKE = 1.6; // m/s^2 easing to a stop
  const TURN_TIME = 0.85; // s turning round at the end of the track
  const PED_ESCAPE_SPEED = 5;
  const PED_ESCAPE_ACCEL = 9;
  const PED_ESCAPE_BRAKE = 6;
  const PED_LOOKAHEAD = 1.5;
  const PED_DIVE_DISTANCE = 1.9;
  const PED_DODGE_SPEED = PED_DIVE_DISTANCE / 0.5;

  // The closed level crossings (js/level-crossings.js gates: { x, z, half, of(x, z) -> { d, l }, lo, hi }): how far p may walk before
  // the place where people wait. Whoever is between the two lines walks on out of them.
  let gates = [];
  function gateRoom(p) {
    let room = Infinity;
    for (const g of gates) {
      if (Math.abs(p.x - g.x) > 40 || Math.abs(p.z - g.z) > 40) continue;
      const a = g.of(p.x, p.z), b = g.of(p.x + p.ux * p.dir, p.z + p.uz * p.dir), way = b.d - a.d;
      if (Math.abs(a.l) > g.half || Math.abs(way) < 0.2) continue;
      const line = way > 0 ? g.lo : g.hi, left = (line - a.d) / way;
      if (left > -0.25) room = Math.min(room, Math.max(0, left - (p.gateSlack ??= Math.random() * 0.9)));
      else if ((way > 0 ? g.hi : g.lo) * Math.sign(way) > a.d * Math.sign(way) && p.conversation) endConversation(p.conversation); // (no chat on the rails)
    }
    return room;
  }

  // Limit an escape to the current validated track, respecting curbs and people in either direction.
  // Only threatened pedestrians do this local scan, at most once every 120 ms.
  function escapeRoom(p, dir) {
    let room = dir > 0 ? p.len - p.t : p.t;
    const s = dir > 0 ? p.t : p.len - p.t;
    if (p.node && s <= KERB && !mayCross(p)) room = Math.min(room, KERB - s);
    for (const q of peds) {
      if (q === p || !q.placed) continue;
      const dx = q.x - p.x, dz = q.z - p.z;
      const forward = (dx * p.ux + dz * p.uz) * dir;
      if (forward <= 0 || forward > Math.min(room + QUEUE_GAP, 6)) continue;
      const side = dx * p.uz - dz * p.ux;
      if (Math.abs(side) < QUEUE_GAP) room = Math.min(room, Math.max(0, forward - Math.sqrt(QUEUE_GAP * QUEUE_GAP - side * side)));
    }
    return room;
  }

  // Sweep the pedestrian against the player's oriented footprint. Short linear segments account for braking,
  // acceleration and track ends without missing fast vehicles between samples or allocating temporary vectors.
  function playerContactTime(p, speed, room, emergency = true, dodgeTarget = p.dodgeTarget, diving = false) {
    const dir = speed < 0 ? -1 : speed > 0 ? 1 : p.dir;
    let v = diving ? speed : dir === p.dir ? p.v * p.dir : 0;
    let moved = 0;
    let side = p.dodge;
    const dx = p.x - player.x, dz = p.z - player.z;
    let x = dx * player.fz - dz * player.fx, z = dx * player.fx + dz * player.fz;
    const ux = p.ux * player.fz - p.uz * player.fx, uz = p.ux * player.fx + p.uz * player.fz;
    const vx = player.vx * player.fz - player.vz * player.fx, vz = player.vx * player.fx + player.vz * player.fz;
    const sideways = dodgeTarget !== p.dodge;
    const diveX = Math.abs(sideways ? uz : ux), diveZ = Math.abs(sideways ? ux : uz);
    // A prone pedestrian is longer than a standing one; project that body into the car's frame too.
    const halfW = player.halfW + (diving ? diveX + 0.4 * diveZ : 0.45);
    const halfL = player.halfL + (diving ? diveZ + 0.4 * diveX : 0.45);
    const acceleration = emergency ? PED_ESCAPE_ACCEL : PED_ACCEL;
    const braking = emergency ? PED_ESCAPE_BRAKE : 2 * PED_BRAKE;
    const step = 0.25;
    for (let time = 0; time < PED_LOOKAHEAD; time += step) {
      const rate = Math.abs(speed) > Math.abs(v) ? acceleration : braking;
      const nextV = diving ? speed : v + clamp(speed - v, -rate * step, rate * step);
      const distance = Math.min(room - moved, Math.abs((v + nextV) * 0.5 * step));
      moved += distance;
      const sideStep = clamp(dodgeTarget - side, -(diving || dodgeTarget ? PED_DODGE_SPEED : 1.8) * step, (diving || dodgeTarget ? PED_DODGE_SPEED : 1.8) * step);
      side += sideStep;
      const sx = ux * dir * distance + uz * sideStep - vx * step;
      const sz = uz * dir * distance - ux * sideStep - vz * step;
      let enter = 0, exit = 1;
      for (let axis = 0; axis < 2; axis++) {
        const pos = axis ? z : x, delta = axis ? sz : sx;
        const extent = axis ? halfL : halfW;
        if (Math.abs(delta) < 1e-6) {
          if (Math.abs(pos) > extent) { exit = -1; break; }
        } else {
          const a = (-extent - pos) / delta, b = (extent - pos) / delta;
          enter = Math.max(enter, Math.min(a, b));
          exit = Math.min(exit, Math.max(a, b));
        }
      }
      if (enter <= exit) return time + enter * step;
      x += sx; z += sz; v = nextV;
    }
    return Infinity;
  }

  function turnPed(p, dir) {
    p.dir = dir;
    p.v = 0;
    p.nextRoute = null;
    p.nextLeg = 0;
    p.waiting = false;
  }

  function dodgeClear(p, offset, diving = false) {
    // Reserve space for the outstretched body as well as its centre when landing.
    const end = offset + (diving ? Math.sign(offset - p.dodge) * 0.9 : 0);
    if (!pedRoutes.canDodge(p, end)) return false;
    const dx = p.uz * (end - p.dodge), dz = -p.ux * (end - p.dodge);
    const lengthSq = dx * dx + dz * dz;
    for (const q of peds) {
      if (q === p || !q.placed) continue;
      const t = clamp(((q.x - p.x) * dx + (q.z - p.z) * dz) / lengthSq, 0, 1);
      if ((p.x + dx * t - q.x) ** 2 + (p.z + dz * t - q.z) ** 2 < QUEUE_GAP ** 2) return false;
    }
    return true;
  }

  // A car almost upon them: a leap out of its way, across the way it is going, to the nearer side with room to land
  // (walls, parked cars: solidAt). It is free of the walking line; up again, they walk back to it once the car has gone.
  const LEAP_TIME = 0.95; // s before it would reach them
  const LEAP_FLY = 0.5; // s in the air
  const LEAP_MAX = 3.6; // m
  // (in the tunnel under them, or on the bridge over them)
  const otherLevel = (p) => Math.abs((player.entity?.position.y ?? 0) - (p.surfaceY ?? player.entity?.position.y ?? 0)) > 3;
  let onLeap = null; // (p) whenever somebody has to
  let solidAt = null; // (x, z, y) -> does something solid stand there
  function leapAside(p) {
    const speed = Math.hypot(player.vx, player.vz);
    if (!pedRange || speed < 3.5 || clock - p.diveStart < PEDESTRIAN_DIVE_DURATION) return false;
    const wx = player.vx / speed, wz = player.vz / speed, dx = p.x - player.x, dz = p.z - player.z;
    const along = dx * wx + dz * wz, reach = player.halfL + 0.4;
    if (otherLevel(p) || along < 0 || along > reach + speed * LEAP_TIME) return false;
    const own = p.leap ? 0 : p.v * p.dir, t = Math.max(0, along - reach) / speed;
    const across = dx * wz - dz * wx, there = across + own * (p.ux * wz - p.uz * wx) * t; // (+: the car's left; now, and as it arrives)
    if (Math.abs(there) > player.halfW + 0.5) return false;
    const clear = player.halfW + 1.25; // (lying down they are long)
    const near = there >= 0 ? 1 : -1;
    for (const side of [near, -near]) {
      const far = Math.max(1.4, clear - side * across);
      if (far > LEAP_MAX) continue;
      const lx = wz * side, lz = -wx * side;
      if (solidAt && (solidAt(p.x + lx * far, p.z + lz * far, p.surfaceY) || solidAt(p.x + lx * far * 0.5, p.z + lz * far * 0.5, p.surfaceY))) continue;
      const ox = p.leap ? p.leap.x : 0, oz = p.leap ? p.leap.z : 0;
      p.leap = { x: ox, z: oz, x0: ox, z0: oz, x1: ox + lx * far, z1: oz + lz * far, heading: Math.atan2(lx, lz) };
      if (p.conversation) endConversation(p.conversation);
      p.diveStart = clock;
      p.diveHeading = p.leap.heading;
      p.diveT = p.avoidT = p.t;
      p.dodgeTarget = p.dodge;
      p.v = p.avoidSpeed = p.pause = 0;
      p.avoidUntil = clock + PEDESTRIAN_DIVE_DURATION;
      p.restTime = Math.max(p.restTime, clock + 5);
      p.socialTime = Math.max(p.socialTime, clock + 5);
      onLeap?.(p);
      return true;
    }
    return false;
  }
  function stepLeap(p, dt) {
    const l = p.leap, since = clock - p.diveStart;
    if (since < PEDESTRIAN_DIVE_DURATION) {
      const k = Math.min(1, since / LEAP_FLY), e = 1 - (1 - k) * (1 - k);
      l.x = l.x0 + (l.x1 - l.x0) * e;
      l.z = l.z0 + (l.z1 - l.z0) * e;
      return;
    }
    // (back to the line, unless the car stands there: then a while later all the same)
    if (since < 14 && player.active && Math.hypot(p.x - l.x - player.x, p.z - l.z - player.z) < player.halfL + 2.5) return;
    const d = Math.hypot(l.x, l.z), step = 1.3 * dt;
    if (d <= step) { p.leap = null; return; }
    l.heading = Math.atan2(-l.x, -l.z);
    l.x -= (l.x / d) * step;
    l.z -= (l.z / d) * step;
  }

  function avoidPlayer(p) {
    if (leapAside(p) || p.leap) return;
    // Commit to the landing and get-up; steering or walking during this pose would slide across the ground.
    if (clock - p.diveStart < PEDESTRIAN_DIVE_DURATION) return;
    // Stay off the walking line until the approaching vehicle has passed; returning is swept too.
    if (p.dodgeTarget && clock >= p.avoidUntil) {
      if ((!p.dodge || dodgeClear(p, 0)) && (!pedRange || playerContactTime(p, 0, 0, true, 0) === Infinity)) p.dodgeTarget = 0;
      else p.avoidUntil = clock + 0.6;
    }
    // A retreat is temporary: once clear, turn back toward the original destination instead of walking into
    // the people behind. Corner transitions below discard this old direction along with the escape boundary.
    if (p.resumeDir && (clock >= p.avoidUntil || !pedRange)) {
      if (p.dir !== p.resumeDir) {
        turnPed(p, p.resumeDir);
        p.pause = TURN_TIME;
      }
      p.resumeDir = 0;
      p.avoidCheck = 0;
    }
    if (!pedRange) { if (!p.dodgeTarget) p.avoidUntil = 0; return; }
    const dx = p.x - player.x, dz = p.z - player.z;
    if (dx * dx + dz * dz > pedRange * pedRange || clock < p.avoidCheck || otherLevel(p)) return;
    p.avoidCheck = clock + PED_AVOID_INTERVAL;
    const ahead = p.dir > 0 ? p.len - p.t : p.t;
    const dodging = p.dodge !== 0 || p.dodgeTarget !== 0;
    const normalSpeed = dodging || p.pause > 0 || p.conversation || p.waiting ? 0 : p.speed;
    const normalRoom = p.node && curbProgress(p) <= KERB && !mayCross(p) ? KERB - curbProgress(p) : ahead;
    const avoiding = clock < p.avoidUntil;
    const escapeAhead = Math.max(0, Math.min(ahead, (p.avoidT - p.t) * p.dir));
    const contact = playerContactTime(p, p.dir * normalSpeed, normalRoom, false);
    if (contact === Infinity
      && (!avoiding || playerContactTime(p, p.dir * p.avoidSpeed, escapeAhead) === Infinity)) return;

    const forward = escapeRoom(p, p.dir);
    const stop = playerContactTime(p, 0, forward);
    const inRoad = p.node && p.t > 2 && p.t < p.len - 2;
    let dir = p.dir, speed = 0, room = forward, best = stop, dodgeTarget = p.dodgeTarget;
    if (!dodging && ((inRoad && player.vx * player.vx + player.vz * player.vz > 1) || stop !== Infinity)) {
      speed = PED_ESCAPE_SPEED;
      best = playerContactTime(p, dir * speed, forward);
      // Corner connectors need their pending route; only full sidewalk/crosswalk tracks can turn around.
      if (p.node || p.route?.edge) {
        const back = escapeRoom(p, -dir);
        const retreat = playerContactTime(p, -dir * speed, back);
        if (retreat > best + (avoiding ? 0.2 : 0)
          || (!avoiding && retreat === Infinity && inRoad && ahead > p.len * 0.5)) {
          dir = -dir; room = back; best = retreat;
        }
      }
      if (stop > best) { dir = p.dir; speed = 0; room = forward; best = stop; }
    }
    if (!inRoad && player.vx * player.vx + player.vz * player.vz > 4 && best !== Infinity) {
      for (const offset of [p.dodge - PED_DIVE_DISTANCE, p.dodge + PED_DIVE_DISTANCE]) {
        if (!dodgeClear(p, offset, true)) continue;
        const escape = playerContactTime(p, 0, 0, true, offset, true);
        if (escape > best + 0.1) {
          best = escape; dodgeTarget = offset; dir = p.dir; speed = 0; room = 0;
        }
      }
    }
    const sideDive = Math.abs(dodgeTarget - p.dodgeTarget) > 0.5;
    const diveT = p.t + dir * PED_DIVE_DISTANCE;
    const flatLanding = !p.node || (Math.abs(diveT - 2) > 1 && Math.abs(diveT - (p.len - 2)) > 1);
    // In a crosswalk, dive along the checked escape route when the car is close. Include the prone body in
    // the room check and predict the stop at the landing, rather than assuming they keep running afterwards.
    const forwardDive = !dodging && !sideDive && contact < 1 && speed > 0 && room >= PED_DIVE_DISTANCE + 0.9 && flatLanding
      && player.vx * player.vx + player.vz * player.vz > 4
      && playerContactTime(p, dir * PED_DODGE_SPEED, PED_DIVE_DISTANCE, true, dodgeTarget, true) === Infinity;
    if (sideDive || forwardDive) {
      p.diveStart = clock;
      p.diveT = forwardDive ? diveT : p.t;
      const side = Math.sign(dodgeTarget - p.dodge);
      p.diveHeading = forwardDive ? Math.atan2(p.ux * dir, p.uz * dir) : Math.atan2(p.uz * side, -p.ux * side);
      speed = 0;
    }
    p.dodgeTarget = dodgeTarget;
    if (p.conversation) endConversation(p.conversation);
    if (!p.resumeDir) p.resumeDir = p.dir;
    if (dir !== p.dir) turnPed(p, dir);
    p.pause = 0;
    p.avoidSpeed = speed;
    p.avoidT = p.t + dir * room;
    p.avoidUntil = Math.max(clock + 0.6, p.diveStart + PEDESTRIAN_DIVE_DURATION);
    p.restTime = Math.max(p.restTime, clock + 5);
    p.socialTime = Math.max(p.socialTime, clock + 5);
  }

  // Is the curb queue at the crosswalk this path leads to already long? Then the pedestrian walks on elsewhere
  // rather than joining it (or turns round at a dead end).
  function queueFull(path) {
    const leg = path.find((l) => l.track.node);
    if (!leg) return false;
    const { node, side, line } = leg.track;
    let queued = 0;
    for (const q of node.curb) {
      const crossing = q.node ? q : q.nextRoute?.find((l, i) => i >= q.nextLeg && l.track.node);
      const track = q.node ? q : crossing?.track;
      if (!track || track.side !== side || Math.abs(track.line - line) > 0.55 || (q.node ? q.dir : crossing.dir) !== leg.dir) continue;
      if (++queued >= MAX_CURB_QUEUE) return true;
    }
    return false;
  }

  const walkedNodes = [];
  function walk(p, dt) {
    const avoiding = clock < p.avoidUntil;
    const diving = clock - p.diveStart < PEDESTRIAN_DIVE_DURATION;
    const dodging = p.dodge !== 0 || p.dodgeTarget !== 0 || !!p.leap;
    const brake = avoiding ? PED_ESCAPE_BRAKE : PED_BRAKE;
    if (p.pause > 0) p.pause = Math.max(0, p.pause - dt);
    const ahead = p.dir > 0 ? p.len - p.t : p.t;
    if (clock >= p.goalTime || Math.hypot(p.x - p.goalX, p.z - p.goalZ) < 25) {
      const destination = nearEdges[Math.floor(Math.random() * nearEdges.length)];
      p.goalX = destination ? destination.sx + destination.dx * destination.len * 0.5 : p.x;
      p.goalZ = destination ? destination.sz + destination.dz * destination.len * 0.5 : p.z;
      p.goalTime = clock + 120 + Math.random() * 180;
    }
    if (!p.nextRoute && p.route && ahead < 4) {
      p.nextRoute = pedRoutes.next(p.route, p.dir, p.goalX, p.goalZ, queueFull);
      p.nextLeg = 0;
      if (!p.node && p.nextRoute) atCurb(p);
    }
    if (!p.node && p.route?.edge && p.t > 6 && p.t < p.len - 6 && clock >= p.restTime) {
      // (some only stop for a moment, some stand a while and look at something beside the way)
      const stays = Math.random() < 0.55;
      p.pause = stays ? 6 + Math.random() * 11 : 1.5 + Math.random() * 3;
      p.aside = stays ? (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.8) : 0;
      p.restTime = clock + 20 + Math.random() * 40;
    }
    let vMax = avoiding ? p.avoidSpeed : p.pause > 0 || p.conversation ? 0 : p.speed;
    if (dodging || diving) p.v = vMax = 0;
    if (!p.nextRoute) vMax = Math.min(vMax, Math.sqrt(2 * brake * ahead));
    let room = Infinity;
    if (!p.node && p.nextRoute) {
      // A queue can reach back onto the sidewalk. Keep clear before entering its track, including short corner
      // segments; actual separation matters where the approach meets the crossing at an angle.
      const crossing = p.nextRoute.find((leg, i) => i >= p.nextLeg && leg.track.node);
      if (crossing) {
        const entranceX = crossing.track.ax + (crossing.dir < 0 ? crossing.track.ux * crossing.track.len : 0);
        const entranceZ = crossing.track.az + (crossing.dir < 0 ? crossing.track.uz * crossing.track.len : 0);
        let leader = null, nearest = Infinity;
        for (const q of crossing.track.node.curb) {
          const next = !q.node && q.nextRoute?.find((leg, i) => i >= q.nextLeg && leg.track.node);
          const queued = q.node ? q : next?.track;
          if (!queued || queued.node !== crossing.track.node || queued.side !== crossing.track.side || (q.node ? q.dir : next.dir) !== crossing.dir || Math.abs(queued.line - crossing.track.line) > 0.55) continue;
          const distance = Math.hypot(q.x - entranceX, q.z - entranceZ);
          if (!q.node && distance < nearest) { leader = q; nearest = distance; }
          if (q === p) continue;
          const dx = q.x - p.x, dz = q.z - p.z;
          const forward = (dx * p.ux + dz * p.uz) * p.dir;
          const lateral2 = Math.max(0, dx * dx + dz * dz - forward * forward);
          if (forward >= 0 && lateral2 < QUEUE_GAP * QUEUE_GAP) {
            room = Math.min(room, Math.max(0, forward - Math.sqrt(QUEUE_GAP * QUEUE_GAP - lateral2)));
          }
        }
        if (leader && leader !== p) {
          // The closest arrival merges first. Keep other approaches outside its remaining walking lines,
          // so perpendicular queues cannot trap each other at the entrance after WALK turns green.
          const yieldToLine = (line) => {
            const side = (p.x - line.ax) * line.uz - (p.z - line.az) * line.ux;
            const toward = (p.ux * line.uz - p.uz * line.ux) * p.dir;
            if (side * toward < 0) room = Math.min(room, Math.max(0, (Math.abs(side) - QUEUE_GAP - 0.01) / Math.abs(toward)));
          };
          yieldToLine(leader);
          for (let i = leader.nextLeg; i < leader.nextRoute.length; i++) {
            yieldToLine(leader.nextRoute[i].track);
            if (leader.nextRoute[i].track.node) break;
          }
        }
      }
    }
    if (p.node) {
      // room to walk before standing: up to the curb unless p may cross, and up to the back of whoever is ahead
      const s = curbProgress(p);
      room = s <= KERB && !mayCross(p) ? KERB - s : Infinity;
      for (const q of p.node.curb) {
        if (q === p || q.node !== p.node || q.side !== p.side || q.dir !== p.dir || Math.abs(q.line - p.line) > 0.55) continue;
        const gap = curbProgress(q) - s;
        if (gap > 0) room = Math.min(room, Math.max(0, gap - QUEUE_GAP));
      }
    }
    if (avoiding) room = Math.min(room, Math.max(0, (p.avoidT - p.t) * p.dir));
    else if (gates.length) room = Math.min(room, gateRoom(p));
    vMax = Math.min(vMax, Math.sqrt(2 * brake * room));
    p.v += clamp(vMax - p.v, -(avoiding ? brake : 2 * brake) * dt, (avoiding ? PED_ESCAPE_ACCEL : PED_ACCEL) * dt);
    const movement = diving ? Math.min(Math.abs(p.diveT - p.t), PED_DODGE_SPEED * dt) : Math.min(p.v * dt, room);
    if (p.v * dt > room) p.v = 0;
    let t = p.t + p.dir * movement;
    const reachesCurb = !!p.node && curbProgress(p) <= KERB && (p.dir > 0 ? t : p.len - t) >= KERB - 1e-6;
    p.waiting = !diving && reachesCurb && !mayCross(p);
    if (p.waiting) {
      t = p.dir > 0 ? Math.min(t, KERB) : Math.max(t, p.len - KERB);
      p.v = 0;
    }
    if (!dodging && !diving && (p.dir > 0 ? t >= p.len : t <= 0)) {
      t = p.dir > 0 ? p.len : 0;
      if (p.nextRoute) {
        p.avoidUntil = 0;
        p.resumeDir = 0;
        p.avoidCheck = 0;
        const leg = p.nextRoute[p.nextLeg++];
        Object.assign(p, leg.track);
        p.route = leg.track;
        p.dir = leg.dir;
        t = p.dir > 0 ? 0 : p.len;
        p.t = t;
        if (p.node) atCurb(p); // later arrivals this frame must see the newly occupied entrance
        if (p.nextLeg === p.nextRoute.length) p.nextRoute = null;
      } else if (!avoiding) {
        p.dir = -p.dir;
        p.v = 0;
        p.pause = TURN_TIME;
      }
    }
    p.t = t;
    const dodgeStep = (diving || p.dodgeTarget ? PED_DODGE_SPEED : 1.8) * dt;
    p.dodge += clamp(p.dodgeTarget - p.dodge, -dodgeStep, dodgeStep);
    const off = p.dodge + (p.around ? swayAt(p.around, t) : 0); // (round the parking bays on its line)
    p.x = p.ax + p.ux * t + p.uz * off;
    p.z = p.az + p.uz * t - p.ux * off;
    if (p.leap) {
      stepLeap(p, dt);
      if (p.leap) { p.x += p.leap.x; p.z += p.leap.z; }
    }
    if (p.node && ((t > KERB && t < p.len - KERB) || (p.waiting && walkOn(p.side)))) {
      p.coord = p.side >= 2 ? p.x : p.z;
      if (!p.node.walkers.length) walkedNodes.push(p.node);
      p.node.walkers.push(p);
    }
  }

  function endConversation(conversation) {
    for (const p of [conversation.a, conversation.b]) {
      p.conversation = null;
      p.socialTime = clock + 30 + Math.random() * 60;
    }
    conversation.remaining = 0;
  }

  const meetingCells = new Map();
  let nextMeeting = 0;
  function meet(dt) {
    for (const p of peds) {
      const conversation = p.conversation;
      if (!conversation || conversation.a !== p) continue;
      conversation.remaining -= dt;
      if (conversation.remaining <= 0) endConversation(conversation);
    }
    if (clock < nextMeeting) return;
    nextMeeting = clock + 1;
    meetingCells.clear();
    for (const p of peds) {
      if (!p.placed || p.node || !p.route?.edge || p.conversation || clock < p.socialTime || p.t < 6 || p.t > p.len - 6) continue;
      const ix = Math.floor(p.x / 2), iz = Math.floor(p.z / 2);
      let partner = null;
      for (let dx = -1; dx <= 1 && !partner; dx++) {
        for (let dz = -1; dz <= 1 && !partner; dz++) {
          for (const q of meetingCells.get(`${ix + dx}:${iz + dz}`) || []) {
            const distance = Math.hypot(p.x - q.x, p.z - q.z);
            if (q.conversation || p.route.block !== q.route.block || distance < 0.75 || distance > 2 || Math.random() > 0.15) continue;
            partner = q;
            break;
          }
        }
      }
      if (partner) {
        p.conversation = partner.conversation = { a: p, b: partner, remaining: 6 + Math.random() * 6 };
        p.v = partner.v = 0;
      } else {
        const key = `${ix}:${iz}`;
        if (!meetingCells.has(key)) meetingCells.set(key, []);
        meetingCells.get(key).push(p);
      }
    }
  }

  // Walking surface around a pedestrian: Zurich's terrain or the bridge deck it walks on (terrain.js; p.surfaceY keeps
  // to the level it is on): the sidewalk is the terrain, the crosswalks are painted on the roadway laid over it, and
  // crosswalk tracks start and end with 2 m of sidewalk (the rig steps over the curbs)
  const CROSSWALK_Y = ROAD_TOP + 0.012;
  function pedGround(p, x, z) {
    const surface = surfaceHeight(x, z, p.surfaceY);
    if (!p.node) return surface + standLift(x, z, surface, isWinter()); // (what is drawn there: the raised sidewalks, the pavements, a yard, js/drawn-ground.js)
    const t = (x - p.ax) * p.ux + (z - p.az) * p.uz;
    return surface + (t > 2 && t < p.len - 2 ? CROSSWALK_Y : standLift(x, z, surface, isWinter()));
  }

  // Every rig's gait advances every frame; only those the camera may see (or whose shadow it may see) solve their
  // bone transforms and are drawn, the far ones with the light LOD.
  function renderPed(p, dt) {
    // (the level it walks on: before its first frame, surfaceY is unset and the ground stands in)
    const draw = !hasView || visible(p.x, p.z, 7, p.surfaceY);
    const partner = p.conversation && (p.conversation.a === p ? p.conversation.b : p.conversation.a);
    const sideStep = p.dodgeTarget - p.dodge;
    const diveTime = clock - p.diveStart;
    const diving = diveTime < PEDESTRIAN_DIVE_DURATION;
    const heading = diving ? p.diveHeading : p.leap ? p.leap.heading : partner ? Math.atan2(partner.x - p.x, partner.z - p.z)
      : Math.abs(sideStep) > 0.01 ? Math.atan2(p.uz * Math.sign(sideStep), -p.ux * Math.sign(sideStep))
      : Math.atan2(p.ux * p.dir, p.uz * p.dir) + (p.pause > 0.9 && p.v < 0.05 ? p.aside || 0 : 0);
    // (out of sight every eighth frame: a few metres' walk at most)
    if (draw || p.surfaceY === undefined || !(--p.groundIn > 0)) { p.surfaceY = surfaceHeight(p.x, p.z, p.surfaceY); p.groundIn = 8; }
    if (clips) {
      const f = p.rig.female;
      const want = partner ? (p.conversation.a === p ? clips.talk(f) : clips.listen(f)) : clips.street(f);
      if (p.rig.clips !== want) { p.rig.setClips(want); p.rig.setHabits(partner && p.conversation.a === p ? null : habitsOf(p.rig.seed, life.cold)); } // (who talks needs their hands)
    }
    // (out of sight the gait goes on in steps of four frames, 0.08 s at most; whoever comes into view is caught up at once)
    const step = dt + (p.owed || 0);
    if (!draw && !diving && p.rig.placed && step < 0.08 && (p.waits = (p.waits ?? Math.floor(p.rig.seed * 97)) + 1) % 4) { p.owed = step; return; }
    p.owed = 0;
    p.rig.update(step, p.x, p.z, heading, pedGround, p, 0, draw, diving ? diveTime : -1);
    if (!draw) return;
    pedCrowd.add(p.rig, Math.hypot(p.x - focusX, p.z - focusZ));
  }

  function stuck(p) {
    if (clock < p.anchorTime) return false;
    if (Math.hypot(p.x - p.anchorX, p.z - p.anchorZ) >= STUCK_DISTANCE || p.conversation) {
      p.anchorX = p.x;
      p.anchorZ = p.z;
      p.anchorTime = clock + STUCK_TIME;
      return false;
    }
    return !nearView(p.x, p.z, 2, PED_SPAWN_DISTANCE, p.surfaceY);
  }

  function update(dt, elapsed, x, z, jump, view, activeMode) {
    clock = elapsed;
    focusX = x;
    focusZ = z;
    hasView = view;
    pedRange = player.active && (activeMode === 'car' || activeMode === 'cyclist' || activeMode === 'cargobike')
      ? Math.hypot(player.vx, player.vz) * PED_LOOKAHEAD + player.halfL + 6 : 0;

    for (const n of walkedNodes) n.walkers.length = 0;
    walkedNodes.length = 0;
    let pedBudget = jump ? NUM_PEDS : noRoom > 0 ? 2 : 12;
    noRoom--;
    countTracks();
    const bunched = outOfBunch();
    for (let scanned = 0; scanned < NUM_PEDS && pedBudget > 0; scanned++) {
      const p = peds[pedCursor], spare = pedCursor >= NUM_PEDS * LIVE.people; // (more than this device is to draw, js/quality.js LEVELS)
      pedCursor = (pedCursor + 1) % NUM_PEDS;
      const d = p.placed ? Math.hypot(p.x - focusX, p.z - focusZ) : Infinity;
      if (spare) {
        if (!p.placed || (d < 90 && !jump)) continue;
        if (p.conversation) endConversation(p.conversation);
        p.placed = false; p.node = null; p.route = p.nextRoute = null;
        continue;
      }
      if (d <= (jump ? NEAR_RADIUS : PED_RADIUS) && p !== bunched && !stuck(p)) continue;
      pedBudget--;
      if (spawnPed(p, jump ? 0 : 60, jump ? NEAR_RADIUS : 280, !jump) || !p.placed || (d <= PED_RADIUS && p !== bunched)) {
        if (!p.placed) noRoom = 30; // (no room round about: looked for less eagerly for a while)
        continue;
      }
      // no room on the walks around (out of the villages): rather than walk on far away, they wait unplaced
      if (p.conversation) endConversation(p.conversation);
      p.placed = false;
      p.node = null;
      p.route = p.nextRoute = null;
    }
    for (const p of peds) if (p.placed) avoidPlayer(p);
    meet(dt);
    gatherCurbs();
    pedCrowd.begin();
    for (let i = 0; i < NUM_PEDS; i++) {
      const p = peds[i];
      if (!p.placed) continue;
      walk(p, dt);
      renderPed(p, dt);
    }
    for (const g of guests) if (g.shown) pedCrowd.add(g.rig, Math.hypot(g.x - focusX, g.z - focusZ));
    pedCrowd.end();
  }

  return { peds, guests, meshes: pedCrowd.meshes, update, setGates(list) { gates = list; }, setSolid(fn) { solidAt = fn; }, setLeapListener(fn) { onLeap = fn; } };
}

export { createPedestrianSystem };
