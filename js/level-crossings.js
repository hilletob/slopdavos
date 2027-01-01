import * as THREE from 'three/webgpu';
import { uniformArray } from 'three/tsl';
import { groundHeight, drapeOverlay, sidewalkRise } from './terrain.js';
import { mappedRoadAt } from './mapped-geometry.js';
import { inCornerCut, isCarriageway, streetCorners } from './street-corners.js';
import { TOWN_DATA } from './city-config.js';
import { playerContact } from './vehicle-specs.js';
import { crossingSites, crossingFrame, crossingTracks, crossingTrackList, crossingSidewalks, crossingKind, trackAt, SIDE, EDGE } from './level-crossing-sites.js';
import { Kit, LAY, PIVOT, boom, cabinet, drive, fork, hardwareMaterial, railing, signal, surfaceMaterial, trough } from './level-crossing-parts.js';
import { QUALITY } from './quality.js';

export { crossingFrame, crossingTracks };

// The level crossings of the RhB line (js/level-crossings-data.js, tools/fetch-level-crossings.mjs: OSM; laid out by
// js/level-crossing-sites.js, built of js/level-crossing-parts.js). Swiss practice (SSV Art. 93): where barriers stand, each
// approach has the flashing signal, a black triangle with two red lamps, at its right, a second one at its left on
// a broad road; the booms close the whole road, on a two-lane one the lane into the crossing first and the lane out of
// it later. Paths have the St Andrew's cross, and lamps with it in the stations. The road lies level with the rails on
// rubber mats.
// Everything of a crossing near by is one draw, built when the player comes near and dropped again; all of them far off
// are another, their ground a third.
//
// An approaching train starts the lamps (and the bell) about 25 s ahead, the booms follow after PRE_LIGHT; they rise
// when no train is near any more. While closed, a body across each approach (pushed to trafficSystem's tram bodies)
// makes the traffic stop in front of the boom — also while the lane beyond is full, so that nobody waits on the
// rails; `gates` tells the people on the sidewalks to wait (js/pedestrian-system.js). The player may walk under a boom
// and drive through one: it swings aside on its shear bolts and is back in its place a while later.

const STOP_LINE = 5.6;      // stop lines: metres outside the outermost track
const PEOPLE_LINE = 4.3;    // where people wait
const TRAIN_LENGTH = 78;    // a Capricorn unit and a little
const PRE_LIGHT = 4;        // s of flashing before the booms move
const EXIT_LATER = 3;       // s the booms over the lanes out of the crossing follow
const LOWER = 6, RAISE = 5; // s for the booms to come down / go up
const CLEAR = 1.5;          // s after the train has cleared before they rise
const UP = 1.5;             // rad: a boom at rest
const FLASH = 1.15;         // s: both lamps once
const BELL = 0.62;          // s between two strokes
const NEAR = QUALITY.name === 'mobile' ? 90 : 150, KEEP = 40; // m: a crossing with everything on it; before it is dropped again
const FAR_AWAY = 1e7;

// A quadrilateral strip: ground points with their height over the ground and what they are (aLay), two triangles a cell
class Ground {
  constructor() { this.pos = []; this.lay = []; }
  quad(a, b, c, d) {
    // (wound to face up, whichever way the corners come)
    const area = (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x) + (c.x - a.x) * (d.z - a.z) - (c.z - a.z) * (d.x - a.x);
    for (const p of area > 0 ? [a, c, b, a, d, c] : [a, b, c, a, c, d]) { this.pos.push(p.x, p.y, p.z); this.lay.push(...p.lay); }
  }
  geometry(surface) {
    const g = new THREE.BufferGeometry(), n = this.pos.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => +(i % 3 === 1)), 3));
    g.setAttribute('aLay', new THREE.Float32BufferAttribute(this.lay, 4));
    const out = drapeOverlay(g, { surface, fit: true, lift: 0 });
    g.dispose();
    return out;
  }
}

/** The ground of a crossing: per track the mats and their beams, following its curve; between a path's tracks its plates; the stop lines */
function layGround(G, c, kind) {
  const half = c.foot && !kind.barrier ? Math.min(c.width, 2.4) / 2 : c.width / 2, side = crossingSidewalks(c), tracks = crossingTrackList(c);
  const l0 = -half - (side.left ? side.left + 0.2 : 0.15), l1 = half + (side.right ? side.right + 0.2 : 0.15);
  // Level with the rails: 0.14 on the carriageway (the asphalt 0.11), a little over the sidewalks' slabs beside it
  const TOP = 0.142, FOOT = c.foot ? 0.06 : 0.111, raised = (l) => ((l < -half && side.left) || (l > half && side.right) ? Math.min(1, (Math.abs(l) - half) / 0.22) : 0);
  const stations = [l0, -half - 0.22, -half, half, half + 0.22, l1].filter((l, i, a) => l >= l0 && l <= l1 && a.indexOf(l) === i);
  const cuts = [];
  for (let i = 1; i < stations.length; i++) { const a = stations[i - 1], b = stations[i], n = Math.max(1, Math.ceil((b - a) / 1.5)); for (let k = i > 1 ? 1 : 0; k <= n; k++) cuts.push(a + ((b - a) * k) / n); }
  const lay = kind.barrier || !kind.station ? LAY.RUBBER : LAY.PLATES;
  const row = (track, l) => {
    const p = trackAt(c, track, l);
    if (!p) return null;
    const sin = Math.max(0.35, Math.abs(p.dx * c.dz - p.dz * c.dx)), along = p.x * p.dx + p.z * p.dz, r = raised(l);
    return (o, y) => ({ x: p.x + (c.dx * o) / sin, z: p.z + (c.dz * o) / sin, y: y + (0.176 - TOP) * r, lay: [o, along, lay, l] });
  };
  const PROFILE = [[-EDGE, FOOT], [-1.25, TOP], [1.25, TOP], [EDGE, FOOT]];
  let before = null;
  for (const track of tracks) {
    let last = null, first = [];
    for (const l of cuts) {
      const at = row(track, l);
      if (at && last) for (let i = 1; i < PROFILE.length; i++) G.quad(last(...PROFILE[i - 1]), last(...PROFILE[i]), at(...PROFILE[i]), at(...PROFILE[i - 1]));
      // (the ends: down to the ballast)
      if (at && (l === l0 || l === l1)) { const e = l < 0 ? -0.03 : 0.03; for (let i = 1; i < PROFILE.length; i++) { const out = (o) => { const p = at(o, 0.02); p.x += -c.dz * e; p.z += c.dx * e; return p; }; G.quad(at(...PROFILE[i - 1]), at(...PROFILE[i]), out(PROFILE[i][0]), out(PROFILE[i - 1][0])); } }
      if (at) first.push(at);
      last = at;
    }
    // A path goes on between two tracks on the same plates
    if (before && c.foot && before.length === first.length) for (let i = 1; i < first.length; i++) {
      const p = (at, o) => { const v = at(o, FOOT); v.lay = [1.0, v.x * c.dx + v.z * c.dz, lay, 0]; return v; };
      G.quad(p(before[i - 1], EDGE), p(before[i], EDGE), p(first[i], -EDGE), p(first[i - 1], -EDGE));
    }
    before = first;
  }
  // The stop line across the lane into the crossing (a narrow road: across all of it), parallel to the rails
  if (kind.barrier && !c.foot) {
    const { at } = crossingFrame(c), { lo, hi } = crossingTracks(c);
    for (const s of [-1, 1]) {
      const a0 = !kind.two ? -half + 0.15 : s < 0 ? 0.12 : -half + 0.15, a1 = !kind.two ? half - 0.15 : s < 0 ? half - 0.15 : -0.12, d = (s < 0 ? lo : hi) + s * STOP_LINE;
      const p = (dd, l) => ({ ...at(d + dd, l), y: 0.131, lay: [0, l, LAY.LINE, l] });
      G.quad(p(-0.22, a0), p(0.22, a0), p(0.22, a1), p(-0.22, a1));
    }
  }
}

// --- What stands where ----------------------------------------------------------------------------------------------------------
const onRoad = (x, z, r) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some(([a, b]) => mappedRoadAt(x + a, z + b, isCarriageway) || inCornerCut(streetCorners(TOWN_DATA.roads), x + a, z + b));
/** The first of the places [d, l] that lies on no carriageway (the first, if none does) */
function clear(at, places, r = 0.3) {
  for (const [d, l] of places) { const p = at(d, l); if (!onRoad(p.x, p.z, r)) return { ...p, d, l }; }
  const [d, l] = places[0];
  return { ...at(d, l), d, l };
}
const standing = (p) => groundHeight(p.x, p.z) + sidewalkRise(p.x, p.z);

/** The hardware of a crossing: { signals, drives, forks, box, railings, troughs }, in the world */
export function layoutCrossing(c, number, kind = crossingKind(c)) {
  const { at, sin } = crossingFrame(c), { lo, hi } = crossingTracks(c), half = c.foot && !kind.barrier ? Math.min(c.width, 2.4) / 2 : c.width / 2;
  const walk = crossingSidewalks(c), yaw = Math.atan2(c.dx, c.dz);
  const taken = { 1: 0, [-1]: 0 }; // (how far out the drives stand, right and left)
  const L = { number, signals: [], drives: [], forks: [], box: null, railings: [], troughs: [] };
  const beside = (s, w) => { const q = s > 0 ? walk.right : walk.left; return s * (half + (q ? q + 0.2 : 0) + w); }; // (s: 1 right of the road)
  for (const s of [-1, 1]) {
    // Approaching from side -1 the traffic heads +road and keeps right (+l); from +1 it heads -road (-l)
    const edge = s < 0 ? lo : hi, right = -s, face = s < 0 ? yaw + Math.PI : yaw; // (the boards face the approaching traffic)
    if (kind.barrier) {
      const X = beside(right, 0.7), left = beside(-right, 0.7), line = edge + s * SIDE;
      // (out of a junction's rounded corner beside the road: the boom reaches that much further)
      const make = (near, to, exit) => {
        const { l: from, ...p } = clear(at, [0, 0.4, 0.8, 1.2, 1.6, 2, 2.4].map((o) => [line, near + Math.sign(near) * o])), q = at(line, to), len = Math.hypot(q.x - p.x, q.z - p.z), dir = Math.atan2(-(q.z - p.z), q.x - p.x);
        const w = from > 0 ? walk.right : walk.left;
        const d = { x: p.x, y: standing(p), z: p.z, yaw: dir, len, exit, side: s, fringe: w ? [0.7 / sin, (w + 0.75) / sin] : null };
        L.drives.push(d);
        taken[from > 0 ? 1 : -1] = Math.max(taken[from > 0 ? 1 : -1], Math.abs(from));
        return { q, d };
      };
      if (kind.two && kind.barrier === 'full') {
        make(X, -right * -0.12, false);
        make(left, right * -0.12, true);
      } else {
        const { q, d } = make(X, kind.barrier === 'half' ? right * -0.1 : left - Math.sign(left) * 0.25, false);
        if (kind.barrier === 'full') { const back = 0.16 / d.len, f = { x: q.x + (d.x - q.x) * back, z: q.z + (d.z - q.z) * back }; L.forks.push({ ...f, y: standing(f), yaw: d.yaw, h: d.y + PIVOT - standing(f) }); }
      }
      const places = (l) => [[line + s * 0.95, l], [line + s * 0.55, l], [line - s * 0.8, l], [line - s * 0.8, l + Math.sign(l) * 0.3]];
      const r = clear(at, [0, 0.4, 0.8, 1.2, 1.6, 2, 2.4].flatMap((o) => places(X + right * o)));
      L.signals.push({ ...r, y: standing(r), yaw: face, cross: null, triangle: true });
      if (c.width >= 7) { const o = clear(at, [0, 0.4, 0.8, 1.2, 1.6, 2, 2.4].flatMap((e) => places(left - right * e))); L.signals.push({ ...o, y: standing(o), yaw: face, cross: null, triangle: true }); }
    } else {
      const out = kind.station ? 2.35 : 2.9, l = right * (half + 0.5);
      const p = clear(at, [[edge + s * out, l], [edge + s * out, -l]]);
      L.signals.push({ ...p, y: standing(p), yaw: face, cross: kind.saltire, triangle: kind.lights });
    }
  }
  // The signal box, the cables' trough and a piece of railing, where there is room beside the track
  const corners = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([s, r]) => ({ s, r, edge: s < 0 ? lo : hi, l: taken[r] ? r * taken[r] : beside(r, 0.7) }));
  const free = corners.filter(({ s, r, edge, l }) => [1, 2.5, 4.5].every((o) => { const p = at(edge + s * 3, l + r * o); return !mappedRoadAt(p.x, p.z); }));
  const skip = LEAVE_OUT[c.id] || '';
  if (kind.barrier && !skip.includes('box')) {
    const k = free.shift();
    if (k) { const p = at(k.edge + k.s * 3.1, k.l + k.r * 2.1); L.box = { ...p, y: groundHeight(p.x, p.z), yaw: Math.atan2(-c.rdz * 1, c.rdx * 1) }; }
    for (const r of [-1, 1]) for (let i = 0; i < 4; i++) {
      const a = at(lo - 1.86, r * (half + 0.3) + (beside(r, 0) - r * half) + r * i * 2 * sin), b = at(lo - 1.86, r * (half + 0.3) + (beside(r, 0) - r * half) + r * (i + 1) * 2 * sin), m = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
      if (mappedRoadAt(m.x, m.z)) break;
      L.troughs.push([m.x, groundHeight(m.x, m.z), m.z, Math.atan2(-(b.z - a.z), b.x - a.x), Math.hypot(b.x - a.x, b.z - a.z) - 0.01]);
    }
  }
  if (!kind.station && !skip.includes('railing')) {
    const timber = !!c.foot || c.kind === 'service';
    const k = free.find((q) => (q.r > 0 ? walk.right : walk.left)) || free[0];
    if (k) {
      const d = k.edge + k.s * (kind.barrier ? SIDE + 0.1 : 2.6), from = k.l + k.r * (kind.barrier ? 0.55 : 0.45), a = at(d, from), b = at(d, from + k.r * (timber ? 6 : 3.4) * sin);
      L.railings.push({ a: [a.x, groundHeight(a.x, a.z), a.z], b: [b.x, groundHeight(b.x, b.z), b.z], timber });
    }
  }
  return L;
}
// (places too tight for them: a house, a wall or a platform stands there)
const LEAVE_OUT = { n1371572688: 'railing' };

/** The hardware as one geometry: `near` with everything on it, else only what is seen from afar */
export function crossingGeometry(layouts, near) {
  const K = new Kit();
  for (const L of layouts) {
    K.tie({ boom: 0, crossing: L.number, extra: 0, near: near ? 1 : 0 });
    for (const s of L.signals) { K.at(s.x, s.y, s.z, s.yaw); signal(K, { triangle: s.triangle, cross: s.cross, near }); }
    for (const d of L.drives) {
      K.at(d.x, d.y, d.z, d.yaw); drive(K, near);
      K.tie({ boom: d.index }); boom(K, d.len, { near, fringe: d.fringe }); K.tie({ boom: 0 });
    }
    if (L.box) { K.at(L.box.x, L.box.y, L.box.z, L.box.yaw); cabinet(K, { near }); }
    if (!near) continue;
    for (const f of L.forks) { K.at(f.x, f.y, f.z, f.yaw); fork(K, f.h); }
    for (const t of L.troughs) trough(K, ...t);
    for (const r of L.railings) railing(K, r.a, r.b, r.timber);
  }
  return { geometry: K.geometry(), triangles: K.triangles };
}

// --- The booms -----------------------------------------------------------------------------------------------------------------
const ease = (t) => t * t * (3 - 2 * t);
/** One boom: `down` 0 up .. 1 down; it settles with a little bounce, and swings aside when it is run into */
export function createBoom(at) {
  return {
    at, down: 0, target: 0, wobble: 0, swing: 0, spin: 0, aside: 0, mend: 0, angle: UP,
    /** Moves on by dt; `held`: something stands under it. Whether its pose has changed */
    step(dt, held) {
      const was = this.down, before = this.angle, turned = this.swing;
      if (!(held && this.target > was)) this.down = this.target > was ? Math.min(this.target, was + dt / LOWER) : Math.max(this.target, was - dt / RAISE);
      if (this.down !== was && (this.down === 1 || this.down === 0)) this.wobble = this.down ? 0.035 : 0.022;
      else if (this.wobble) { this.age = (this.age || 0) + dt; this.wobble *= Math.exp(-2.6 * dt); if (this.wobble < 0.0006) this.wobble = 0; }
      if (!this.wobble) this.age = 0;
      this.angle = UP * (1 - ease(this.down)) + (this.wobble ? Math.abs(Math.sin((this.age || 0) * 7.5)) * this.wobble * (this.down > 0.5 ? 1 : -1) : 0);
      // (a spring to the side it was knocked to; mended, slowly back)
      if (this.aside || this.swing) {
        if (this.aside) { this.mend -= dt; this.spin += ((this.aside - this.swing) * 26 - this.spin * 2.4) * dt; if (this.mend <= 0 && this.down === 0) this.aside = this.spin = 0; }
        if (this.aside) this.swing = Math.max(-1.9, Math.min(1.9, this.swing + this.spin * dt));
        else this.swing = Math.abs(this.swing) < 0.01 ? 0 : this.swing * Math.exp(-1.2 * dt);
      }
      return this.angle !== before || this.swing !== turned;
    },
    /** Run into from one side (dir: ±1, the way its tip goes): off it swings */
    knock(dir, speed) { this.aside = dir * 1.25; this.spin = dir * Math.min(9, 3 + speed * 0.5); this.mend = 25; },
    /** Whether a box (its middle, heading, half width and length) touches the boom, low enough to; the side it comes from */
    touches(x, z, heading, halfW, halfL) {
      if (this.angle > 0.75 || this.aside) return false;
      const { x: X, z: Z, yaw, len } = this.at, c = Math.cos(yaw), s = Math.sin(yaw), dx = x - X, dz = z - Z;
      const along = dx * c - dz * s, across = dx * s + dz * c, turn = heading - yaw; // (heading 0 looks along +z)
      const ex = halfL * Math.abs(Math.sin(turn)) + halfW * Math.abs(Math.cos(turn)), ez = halfL * Math.abs(Math.cos(turn)) + halfW * Math.abs(Math.sin(turn));
      return Math.abs(across) < ez && along + ex > 0.5 && along - ex < len;
    }
  };
}

/**
 * Whether a train (js/rhb.js trains[i]) holds the crossing `c` shut: from 25 s before its front reaches it until its
 * rear has left. One that stands at a platform before the crossing (dwelling, or waiting for the block ahead), or is
 * about to stop at one, leaves it open until it is about to go; `keep`: shut already, so a second train a little further off keeps it so.
 */
export function trainHolds(c, t, keep = false) {
  if (t.off > 0 || t.on?.id === 'albula' || !Number.isFinite(c[t.dir])) return false;
  const ahead = c[t.dir] - t.s;
  if (ahead <= -(TRAIN_LENGTH + 6)) return false;
  if (ahead < 1.5) return true;
  if (t.held && ahead > 40) return false; // (waiting before it for a race, js/rhb.js keepFree)
  if (t.speed < 0.3) {
    if (t.manual) return ahead < 45 && (t.idle || 0) < 20;
    if (t.block === -1 || t.dwell > 15) return false;
    if (t.dwell > 0) return ahead < 420;
  }
  if (!t.manual && t.nextStop < c[t.dir] - 2) return false;
  return ahead < Math.max(t.manual ? 130 : 250, t.speed * (t.pace || 1) * 25) * (keep ? 1.35 : 1);
}

export function buildLevelCrossings(scene, rhb) {
  const group = new THREE.Group();
  group.name = 'LevelCrossings';
  group.userData.terrain = 'absolute';
  scene.add(group);
  const list = crossingSites(), bodies = [], gates = [];
  if (!list.length) return { group, bodies, gates, update() {} };

  const ground = new Map([['ground', new Ground()], ['trod', new Ground()]]), crossings = [], booms = [];
  list.forEach((c, number) => {
    const kind = crossingKind(c), layout = layoutCrossing(c, number, kind), frame = crossingFrame(c), tracks = crossingTracks(c), half = c.width / 2;
    layGround(ground.get(c.foot ? 'trod' : 'ground'), c, kind);
    const st = { c, kind, layout, frame, tracks, booms: [], bodies: [], clock: 0, release: 0, closed: false, lamps: [0, 0], phase: (number * 0.37) % FLASH, ring: 0, mesh: null, near: false, held: 0 };
    for (const d of layout.drives) { d.index = booms.length + 1; const b = createBoom(d); booms.push(b); st.booms.push(b); }
    if (kind.barrier) for (const side of [-1, 1]) {
      // The body that stops the traffic of this approach in front of the stop line (parked far away while open)
      // (square to the road: on an oblique crossing pushed out until its near corner stays clear of the boom)
      const yaw = Math.atan2(c.dx, c.dz), edge = side < 0 ? tracks.lo : tracks.hi, { cos, sin } = frame;
      const s = frame.at(edge + side * Math.max(STOP_LINE - 0.6, SIDE + 0.6 + (half / 2 + 0.3) * cos + 0.3 * sin), side < 0 ? half / 2 : -half / 2);
      const body = { x: FAR_AWAY, z: FAR_AWAY, prevX: FAR_AWAY, prevZ: FAR_AWAY, y: groundHeight(s.x, s.z), sin: Math.sin(yaw), cos: Math.cos(yaw),
        halfW: half / 2 + 0.1, halfL: 0.3, mass: 1e6, vx: 0, vz: 0, angularVel: 0, tram: true, home: s, side, full: false };
      bodies.push(body);
      st.bodies.push(body);
    }
    // Where the people wait on either side: `closed` for them as the lamps flash, or, where there are none, with a train in sight
    st.gate = { x: c.x, z: c.z, nx: frame.nx, nz: frame.nz, lo: tracks.lo - PEOPLE_LINE, hi: tracks.hi + PEOPLE_LINE, half: half + 6, of: frame.of };
    crossings.push(st);
  });

  // The state the shader reads: per boom its pivot and pose (0: what does not turn), per crossing its lamps and whether it is drawn near by
  const pivots = [new THREE.Vector4(), ...booms.map(({ at }) => new THREE.Vector4(at.x, at.y + PIVOT, at.z, at.yaw))];
  const poses = [new THREE.Vector4(), ...booms.map(() => new THREE.Vector4(UP, 0, 0, 0))], states = crossings.map(() => new THREE.Vector4());
  const material = hardwareMaterial({ pivots: uniformArray(pivots, 'vec4'), poses: uniformArray(poses, 'vec4'), states: uniformArray(states, 'vec4') });
  const far = crossingGeometry(crossings.map((s) => s.layout), false), farMesh = new THREE.Mesh(far.geometry, material);
  farMesh.name = 'Level crossings, far';
  farMesh.frustumCulled = false; // (along the whole line)
  group.add(farMesh);
  const lay = surfaceMaterial();
  for (const [surface, G] of ground) {
    if (!G.pos.length) continue;
    const mesh = new THREE.Mesh(G.geometry(surface), lay);
    mesh.name = `Level crossings, ${surface}`;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const shown = new Set();
  function show(st) {
    const { geometry, triangles } = crossingGeometry([st.layout], true), mesh = st.mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'Level crossing';
    mesh.castShadow = mesh.receiveShadow = true;
    // (the booms' vertices lie about the origin until the shader puts them in their place)
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(st.c.x, groundHeight(st.c.x, st.c.z) + 3, st.c.z), 26);
    mesh.userData.triangles = triangles;
    group.add(mesh); mesh.updateMatrixWorld(true);
    shown.add(st);
  }
  function hide(st) { group.remove(st.mesh); st.mesh.geometry.dispose(); st.mesh = null; shown.delete(st); }
  let look = 0;
  function streamNear(x, z) {
    let built = 0;
    crossings.forEach((st, i) => {
      const d = Math.hypot(st.c.x - x, st.c.z - z);
      if (!st.mesh && d < NEAR && !built++) show(st); // (one a time)
      else if (st.mesh && d > NEAR + KEEP) hide(st);
      states[i].z = st.mesh ? 1 : 0;
    });
  }

  // --- The traffic round a crossing -----------------------------------------------------------------------------------------
  const around = []; // the vehicles near the crossing in hand: { d, l, v } in its frame
  const reach = (st) => Math.max(st.tracks.hi, -st.tracks.lo) + 24;
  function gather(st, traffic, player) {
    around.length = 0;
    const r = reach(st), { x, z } = st.c;
    const put = (o, halfL, halfW, heading, speed) => { const { d, l } = st.frame.of(o.x, o.z); around.push({ x: o.x, z: o.z, d, l, halfL, halfW, heading, speed, way: Math.sin(heading) * st.c.dx + Math.cos(heading) * st.c.dz }); };
    for (const vehicles of [traffic?.cars, traffic?.bikes, traffic?.quads]) for (const v of vehicles || []) {
      if (!v.edge || Math.abs(v.x - x) > r || Math.abs(v.z - z) > r) continue;
      put(v, v.half, v.halfWidth || 0.9, v.yaw, v.speed);
    }
    for (const b of traffic?.lineBuses || []) if (Math.abs(b.x - x) < r + 6 && Math.abs(b.z - z) < r + 6) put(b, b.halfL, b.halfW, Math.atan2(b.sin, b.cos), Math.hypot(b.vx, b.vz));
    if (player) put(player, player.halfL, player.halfW, player.heading, player.speed);
  }
  // The approach shut to the traffic: the body put across it, but on nobody already there or too near to stop
  function shut(st, body, want) {
    const { side } = body, edge = side < 0 ? st.tracks.lo : st.tracks.hi;
    let on = want;
    if (on && body.x > 1e6) for (const v of around) {
      if (Math.abs(v.l) > st.c.width / 2 + 1 || Math.abs(v.way) < 0.35) continue; // (on the street along the rails)
      const before = (v.d - edge) * side, in_ = v.way * -side > 0; // (metres outside the track; on the way in)
      const lane = Math.sign(v.l) === -side || Math.abs(v.l) < 0.6 || !st.kind.two;
      if (!lane) continue;
      if (in_ && before > 0 && before - v.halfL < STOP_LINE + Math.min(9, v.speed * v.speed * 0.12) && (before - v.halfL < STOP_LINE + 0.2 || v.speed > 4)) on = false; // (over the line, or too fast for it)
      if (!in_ && before > -14 && before - v.halfL < STOP_LINE + 1) on = false; // (on its way out past it)
    }
    body.x = on ? body.home.x : FAR_AWAY; body.z = on ? body.home.z : FAR_AWAY;
  }
  // The lane out of the crossing is full: whoever drove on now would stand on the rails
  function noRoom(st, side) {
    const out = side < 0 ? st.tracks.hi : st.tracks.lo;
    return around.some((v) => v.way * -side > 0.5 && v.speed < 0.8 && Math.abs(v.l) < st.c.width / 2 + 0.5 && (v.d - out) * -side > -1 && (v.d - out) * -side - v.halfL < 6.5);
  }

  const mover = {}, SHOULDER = 0.35;
  /** dt; { traffic, buses, player, mode, camera, ring(source), knocked(x, y, z, speed) } */
  function update(dt, { traffic = null, buses = null, player = null, mode = 'person', camera = null, ring = null, knocked = null } = {}) {
    for (const t of rhb?.trains || []) if (t.manual) t.idle = t.speed < 0.05 ? (t.idle || 0) + dt : 0;
    const eye = camera || player?.position;
    if (eye && (look -= dt) <= 0) { look = 0.25; streamNear(eye.x, eye.z); }
    const world = traffic && { cars: traffic.cars, bikes: traffic.bikes, quads: traffic.quads, lineBuses: buses };
    const at = player?.position, afoot = mode === 'person', drives = at && !afoot && mode !== 'helicopter' && mode !== 'rhb';
    if (at) {
      const box = afoot ? { halfW: SHOULDER, halfL: SHOULDER } : playerContact(mode, BOX);
      Object.assign(mover, { x: at.x, y: at.y, z: at.z, heading: player.heading || 0, halfW: box.halfW, halfL: box.halfL, speed: Math.abs(player.speed || 0), way: Math.sign(player.speed || 1) });
    }
    gates.length = 0;
    crossings.forEach((st, i) => {
      const { c } = st;
      const near = (rhb?.trains || []).some((t) => trainHolds(c, t, st.closed));
      if (near) { st.closed = true; st.release = CLEAR; } else if (st.closed && (st.release -= dt) <= 0) st.closed = false;
      st.clock = st.closed ? st.clock + dt : 0;
      const close = eye && Math.abs(c.x - eye.x) < 400 && Math.abs(c.z - eye.z) < 400;

      // The lamps in turn, from the first second until the booms are nearly up again
      const flashing = st.kind.lights && (st.closed || st.booms.some((b) => b.down > 0.55));
      st.phase = (st.phase + dt) % FLASH;
      for (const k of [0, 1]) {
        const on = flashing && (st.phase < FLASH / 2) === (k === 0) ? 1 : 0;
        st.lamps[k] += (on - st.lamps[k]) * Math.min(1, dt * 16); // (a filament glows on a moment)
        if (st.lamps[k] < 0.004) st.lamps[k] = 0;
      }
      states[i].x = st.lamps[0]; states[i].y = st.lamps[1];

      if (st.booms.length) {
        const moving = st.booms.some((b) => b.down > 0 || b.target || b.swing);
        // (who is about: every frame while it is shut or moving, else four times a second)
        const counted = close && (st.closed || moving || (st.held -= dt) <= 0);
        around.length = 0;
        if (counted) { gather(st, world, drives ? mover : null); st.held = 0.25; }
        st.booms.forEach((b) => {
          b.target = st.closed && st.clock > PRE_LIGHT + (b.at.exit ? EXIT_LATER : 0) ? 1 : 0;
          // Run into (or walked under, which only makes it nod); it waits over a vehicle that stands below it
          let under = false;
          if (b.down > 0 && b.target) for (const v of around) if (b.angle > 0.2 && v.speed < 1 && underneath(b, v)) under = true;
          if (drives && Math.abs(mover.y - b.at.y) < 2 && mover.speed > 1 && b.touches(mover.x, mover.z, mover.heading, mover.halfW, mover.halfL)) {
            const across = (Math.sin(mover.heading) * Math.sin(b.at.yaw) + Math.cos(mover.heading) * Math.cos(b.at.yaw)) * mover.way;
            b.knock(across > 0 ? -1 : 1, mover.speed);
            knocked?.(mover.x + Math.sin(mover.heading) * mover.halfL * mover.way, b.at.y + PIVOT, mover.z + Math.cos(mover.heading) * mover.halfL * mover.way, mover.speed);
          } else if (at && afoot && b.down === 1 && !b.wobble && Math.abs(mover.y - b.at.y) < 1 && b.touches(mover.x, mover.z, mover.heading, SHOULDER, SHOULDER)) b.wobble = 0.03;
          if (b.step(dt, under)) poses[b.at.index].set(b.angle, b.swing, 0, 0);
        });
        if (st.closed && close && ring && c.bell && st.booms.some((b) => b.down < 1) && (st.ring -= dt) <= 0) {
          st.ring = BELL;
          ring({ id: st, x: st.layout.signals[0].x, y: st.layout.signals[0].y + 2.6, z: st.layout.signals[0].z, seed: i + 1 });
        }
        for (const b of st.bodies) {
          b.prevX = b.x; b.prevZ = b.z;
          if (counted) shut(st, b, st.closed || noRoom(st, b.side));
          else if (!close) { b.x = st.closed ? b.home.x : FAR_AWAY; b.z = st.closed ? b.home.z : FAR_AWAY; }
        }
      }
      if (close && (st.closed || (st.kind.barrier && st.booms.some((b) => b.down > 0.3)))) gates.push(st.gate);
    });
  }
  const underneath = (b, v) => { const was = b.angle; b.angle = 0; const on = b.touches(v.x, v.z, v.heading, v.halfW, v.halfL); b.angle = was; return on; };

  group.userData.stats = { crossings: list.length, signalled: crossings.filter((s) => s.kind.lights).length, booms: booms.length, bodies: bodies.length, farTriangles: far.triangles, get near() { return [...shown].map((s) => s.mesh.userData.triangles); } };
  return { group, bodies, gates, update, crossings };
}
const BOX = { halfW: 0.9, halfL: 2.2 };
