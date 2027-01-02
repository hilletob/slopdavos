import * as THREE from 'three/webgpu';
import { float, fract, mix, mx_noise_float, normalGeometry, positionGeometry, positionWorld, smoothstep, step, uv, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DAVOS_DATA } from './davos-geodata.js';
import { drapeOverlay, surfaceHeight, railSurfaceHeight, ROAD_TOP, OVERPASSES } from './terrain.js';
import { chunkedMeshes } from './scene-culling.js';
import { QUALITY, worldRegion } from './quality.js';
import { vehicleContact, resolveVehicleContact, sweptVehicleContact } from './vehicle-physics.js';
import { RAIL_CAR_CONTACT, playerContact, playerMass } from './vehicle-specs.js';

// Davos's tracks (OSM railway=rail / narrow_gauge / tram in js/davos-geodata.js):
//  - the Rhaetian Railway's metre-gauge lines on their ballast (Landquart–Davos–Filisur through Davos Dorf and Davos
//    Platz), laid on the terrain or the bridge decks; Davos has no trams, so the tram code below only runs where
//    railway=tram ways exist (none in the mapped area) and otherwise stays idle;
//  - blue and white articulated trams (five ~7 m sections, each following the track, so a tram bends through the
//    curves) running on the right-hand track of double lines (the direction of a track is inferred from the parallel
//    one), stopping at the tram stops, keeping their distance and braking for whatever stands on the track ahead;
//  - every section is a solid body: the player bounces off them, and the traffic (traffic.js) brakes behind them.

const TRAM_SECTIONS = 5, SECTION = 7.3, GAP = 0.25, PITCH = SECTION + GAP; // ~37 m, like a Flexity
const TRAM_COUNT = 40;
const MAX_SPEED = 13, ACCEL = 1.1, BRAKE = 1.4, HEADWAY = 18, DWELL = [12, 22];
const HALF_WIDTH = 1.2, TRAM_MASS = 4e4 / TRAM_SECTIONS, CLEARANCE = 1.7, STOP_SHORT = 4;

// --- Track network ---------------------------------------------------------------------------------------------------------
function polyline(flat) {
  const pts = [];
  for (let i = 0; i < flat.length; i += 2) pts.push({ x: flat[i], z: flat[i + 1] });
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  return { pts, cum, len: cum[cum.length - 1] };
}

// Position and unit direction at distance s along a way
function pointAt(way, s, out) {
  const { pts, cum } = way;
  s = Math.max(0, Math.min(way.len, s));
  let i = 1;
  while (i < cum.length - 1 && cum[i] < s) i++;
  const a = pts[i - 1], b = pts[i], seg = cum[i] - cum[i - 1] || 1e-6, t = (s - cum[i - 1]) / seg;
  out.x = a.x + (b.x - a.x) * t; out.z = a.z + (b.z - a.z) * t;
  out.dx = (b.x - a.x) / seg; out.dz = (b.z - a.z) / seg;
  return out;
}

function buildNetwork() {
  const ways = DAVOS_DATA.railways.filter((r) => r.kind === 'tram' && !r.tunnel && r.pts.length >= 4).map((r) => ({ ...polyline(r.pts), id: r.id, bridge: r.bridge, stops: [], dirs: 0 }));
  // Ends meeting at the same OSM node share their (rounded) coordinates
  const key = (p) => `${Math.round(p.x * 2)},${Math.round(p.z * 2)}`;
  const nodes = new Map();
  for (const w of ways) {
    for (const [end, p] of [[0, w.pts[0]], [1, w.pts[w.pts.length - 1]]]) {
      const k = key(p);
      if (!nodes.has(k)) nodes.set(k, []);
      nodes.get(k).push({ way: w, end });
    }
    w.ends = [key(w.pts[0]), key(w.pts[w.pts.length - 1])];
  }
  // Right-hand running: a track whose parallel twin lies on its left is run in its drawing direction (dirs = 1),
  // with the twin on its right against it (-1); single track both ways (0)
  const CELL = 16, grid = new Map();
  ways.forEach((w) => w.pts.forEach((p, i) => {
    if (!i) return;
    const k = `${Math.floor(p.x / CELL)},${Math.floor(p.z / CELL)}`;
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push({ w, i });
  }));
  const probe = {};
  for (const w of ways) {
    let left = 0, right = 0;
    for (let f = 0.2; f < 0.9; f += 0.2) {
      const m = pointAt(w, w.len * f, probe), lx = m.dz, lz = -m.dx;
      for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) {
        for (const { w: o, i } of grid.get(`${Math.floor(m.x / CELL) + gx},${Math.floor(m.z / CELL) + gz}`) || []) {
          if (o === w) continue;
          const a = o.pts[i - 1], b = o.pts[i], ex = b.x - a.x, ez = b.z - a.z, L2 = ex * ex + ez * ez || 1e-9;
          if (Math.abs((ex * m.dx + ez * m.dz) / Math.sqrt(L2)) < 0.9) continue; // not parallel
          const t = Math.max(0, Math.min(1, ((m.x - a.x) * ex + (m.z - a.z) * ez) / L2));
          const px = a.x + ex * t - m.x, pz = a.z + ez * t - m.z, d = Math.hypot(px, pz);
          if (d < 2 || d > 5) continue;
          if (px * lx + pz * lz > 0) left++; else right++;
        }
      }
    }
    w.dirs = left > right ? 1 : right > left ? -1 : 0;
  }
  // Tram stops within 4 m of a track, as distances along it
  for (const stop of DAVOS_DATA.tramStops) {
    for (const w of ways) {
      for (let i = 1; i < w.pts.length; i++) {
        const a = w.pts[i - 1], b = w.pts[i], ex = b.x - a.x, ez = b.z - a.z, L2 = ex * ex + ez * ez || 1e-9;
        const t = Math.max(0, Math.min(1, ((stop.x - a.x) * ex + (stop.z - a.z) * ez) / L2));
        if (Math.hypot(a.x + ex * t - stop.x, a.z + ez * t - stop.z) < 4) { w.stops.push(w.cum[i - 1] + Math.sqrt(L2) * t); break; }
      }
    }
  }
  for (const w of ways) w.stops.sort((p, q) => p - q);
  return { ways, nodes };
}

// --- Track geometry ----------------------------------------------------------------------------------------------------------
// Over a rail bridge across a street (js/terrain.js OVERPASSES) the slab js/city-grid.js lays reaches past the short
// bridge way OSM maps: the plain track's pieces over it lie on the deck too, not down in the street's cut under the slab
const RAIL_SLABS = OVERPASSES.filter((o) => o.rail);
function overSlab(x, z) {
  for (const o of RAIL_SLABS) {
    const dx = x - o.x, dz = z - o.z, s = dx * o.ux + dz * o.uz, v = -dx * o.uz + dz * o.ux;
    if (Math.abs(s) < o.along + 1 && Math.abs(v) < o.wall + 3) return true;
  }
  return false;
}
const SLAB_STEP = 1; // m: a plain track's pieces near a slab, classed one by one
const DECK_STEP = 2; // m: a track's pieces on a deck, each laid at the rails' own height
const LIFT = 0.05; // m (drapeOverlay's)

const PIECES_AT_ONCE = 48, METRES_AT_ONCE = 60, LONGEST = 40; // quads, and metres of the way, laid on the ground in one go (stripSteps); m of a straight's parts
/** The strips' geometry (the generator's result), with a pause offered (yield) after every few pieces laid on the ground */
function* stripSteps(list, offsets, width, y, region) {
  const geometries = [];
  for (const r of list) {
    // uv: u across the strip (0 left edge, 1 right edge), v the distance along the way in metres (sleepers)
    const sets = {}; // 'deck', 'ground'
    let along = 0, metres = 0;
    const lay = (lies) => {
      const { positions, uvs } = sets[lies];
      delete sets[lies];
      if (!positions.length) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(positions.length).fill(0).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      // (on a deck: laid already, below; on the ground cut along the terrain's own triangles, or the ground came up
      // through the ballast and the rails wherever it bends between two of their corners)
      if (lies === 'deck') { geometries.push(g); return; }
      geometries.push(drapeOverlay(g, { surface: 'rail', fit: true, slack: QUALITY.fitSlack }));
      g.dispose();
    };
    const pieces = [];
    for (let i = 2; i < r.pts.length; i += 2) {
      const ax = r.pts[i - 2], az = r.pts[i - 1], bx = r.pts[i], bz = r.pts[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      // (a plain track's segment that comes near a slab: cut into metre pieces, each on the deck or the ground)
      const near = !r.bridge && RAIL_SLABS.some((o) => {
        const t = Math.max(0, Math.min(1, ((o.x - ax) * (bx - ax) + (o.z - az) * (bz - az)) / (L * L || 1e-9)));
        return Math.hypot(ax + (bx - ax) * t - o.x, az + (bz - az) * t - o.z) < o.along + o.wall + 6;
      });
      const n = near ? Math.max(1, Math.ceil(L / SLAB_STEP)) : r.bridge ? Math.max(1, Math.ceil(L / DECK_STEP)) : 1;
      for (let k = 0; k < n; k++) {
        const x0 = ax + ((bx - ax) * k) / n, z0 = az + ((bz - az) * k) / n, x1 = ax + ((bx - ax) * (k + 1)) / n, z1 = az + ((bz - az) * (k + 1)) / n;
        pieces.push([x0, z0, x1, z1, !!r.bridge || (near && overSlab((x0 + x1) / 2, (z0 + z1) / 2))]);
      }
    }
    for (const [x0, z0, x1, z1, deck] of pieces) {
      const whole = Math.hypot(x1 - x0, z1 - z0);
      if (whole < 0.05) continue;
      // (the mobile profile, js/quality.js worldRadius: the track bed cell by cell round the player, js/world-stream.js)
      if (!region.ownsSegment(x0, z0, x1, z1)) { along += whole; continue; }
      const nx = -(z1 - z0) / whole, nz = (x1 - x0) / whole;
      // (on the ground a long straight, up to 900 m, in parts: laid in one go it held the picture up for 50 ms)
      const parts = deck ? 1 : Math.ceil(whole / LONGEST), L = whole / parts;
      for (let i = 0; i < parts; i++) {
        const ax = x0 + ((x1 - x0) * i) / parts, az = z0 + ((z1 - z0) * i) / parts, bx = x0 + ((x1 - x0) * (i + 1)) / parts, bz = z0 + ((z1 - z0) * (i + 1)) / parts;
        const set = (sets[deck ? 'deck' : 'ground'] ||= { positions: [], uvs: [] }), positions = set.positions, uvs = set.uvs;
        // (on a deck the strip lies level across at the height of the track's centre line: its edges, 1.4 m out for the
        // ballast, may lie off the deck's footprint where a track crosses a street aslant, and would hang down into the
        // street's cut under the slab)
        const ya = deck ? railSurfaceHeight(ax, az) + y + LIFT : y, yb = deck ? railSurfaceHeight(bx, bz) + y + LIFT : y;
        for (const o of offsets) {
          const p = (s, side) => [(s ? bx : ax) + nx * (o + side * width / 2), s ? yb : ya, (s ? bz : az) + nz * (o + side * width / 2)];
          const t = (s, side) => [(side + 1) / 2, along + (s ? L : 0)];
          // (counter-clockwise seen from above, so that the strips face up)
          positions.push(...p(0, -1), ...p(1, 1), ...p(1, -1), ...p(0, -1), ...p(0, 1), ...p(1, 1));
          uvs.push(...t(0, -1), ...t(1, 1), ...t(1, -1), ...t(0, -1), ...t(0, 1), ...t(1, 1));
        }
        along += L;
        if (!deck && ((metres += L) >= METRES_AT_ONCE || positions.length >= PIECES_AT_ONCE * 18)) { lay('ground'); metres = 0; yield; }
      }
    }
    for (const lies of Object.keys(sets)) { lay(lies); yield; }
  }
  return geometries.length ? mergeGeometries(geometries, false) : null;
}

// The RhB's track bed: grey granite ballast (coarse stones, darker and oil-stained between the rails, settling towards
// the shoulders), concrete sleepers every 0.6 m, rust along the rails. `width`: the ballast strip's width in metres.
function createBallastMaterial(width) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 1, metalness: 0 });
  const across = uv().x.sub(0.5).mul(width), along = uv().y; // metres from the centre line, metres along the track
  const stones = mx_noise_float(positionWorld.xz.mul(9)).mul(0.5).add(0.5);
  const grit = mx_noise_float(positionWorld.xz.mul(31)).mul(0.5).add(0.5);
  const patches = mx_noise_float(positionWorld.xz.mul(0.35)).mul(0.5).add(0.5);
  let ballast = mix(vec3(0.11, 0.105, 0.1), vec3(0.24, 0.23, 0.215), stones.mul(0.65).add(grit.mul(0.35)));
  ballast = ballast.mul(patches.mul(0.25).add(0.85));
  // Shoulders: the stones fall away (darker, with fines and grass at the very edge)
  const shoulder = smoothstep(1.05, width / 2, across.abs());
  ballast = mix(ballast, mix(vec3(0.08, 0.075, 0.06), vec3(0.07, 0.09, 0.04), smoothstep(0.85, 1, shoulder).mul(patches)), shoulder.mul(0.75));
  // Between the rails: dust and oil
  ballast = mix(ballast, ballast.mul(0.62), smoothstep(0.45, 0.3, across.abs()));
  // Concrete sleepers (1.8 m long, 0.26 m wide), weathered, with the fastenings by the rails
  const phase = fract(along.div(0.6));
  const sleeper = smoothstep(0.0, 0.025, phase).mul(smoothstep(0.455, 0.43, phase)).mul(smoothstep(0.92, 0.88, across.abs()));
  const concrete = mix(vec3(0.26, 0.255, 0.24), vec3(0.36, 0.35, 0.33), grit).mul(patches.mul(0.2).add(0.85));
  const clip = smoothstep(0.12, 0.06, across.abs().sub(0.5).abs()).mul(sleeper);
  let color = mix(ballast, concrete, sleeper);
  color = mix(color, vec3(0.05, 0.045, 0.04), clip.mul(0.8));
  // Rust stains under and beside the rails
  const rust = smoothstep(0.16, 0.0, across.abs().sub(0.5).abs()).mul(float(1).sub(sleeper.mul(0.6)));
  m.colorNode = mix(color, vec3(0.16, 0.075, 0.035), rust.mul(0.55));
  return m;
}

let trackMats = null; // (one set of materials for every cell's track bed)
/**
 * The track bed (ballast, rails) of the railways in `region` (js/quality.js regions), as meshes in world heights:
 * the whole valley's on the desktop profile; on the mobile one js/world-stream.js asks for its cells round the player.
 */
export function buildTrackBed(region = worldRegion()) {
  const steps = trackBedSteps(region);
  for (;;) { const { done, value } = steps.next(); if (done) return value; }
}
/** The same in small steps: `pause()` (a promise) is awaited whenever one has taken more than `ms` */
export async function buildTrackBedCalmly(region, pause, ms = 4) {
  const steps = trackBedSteps(region);
  for (let from = performance.now(); ;) {
    const { done, value } = steps.next();
    if (done) return value;
    if (performance.now() - from > ms) { await pause(); from = performance.now(); }
  }
}
function* trackBedSteps(region) {
  if (!trackMats) {
    trackMats = {
      steel: new THREE.MeshStandardNodeMaterial({ color: 0xa9adb2, roughness: 0.28, metalness: 0.9 }),
      railWeb: new THREE.MeshStandardNodeMaterial({ color: 0x3a2a20, roughness: 0.85, metalness: 0.3 }),
      ballast: createBallastMaterial(2.8)
    };
  }
  const { steel, railWeb, ballast } = trackMats;
  const tram = DAVOS_DATA.railways.filter((r) => r.kind === 'tram' && !r.tunnel);
  const rail = DAVOS_DATA.railways.filter((r) => /^(rail|narrow_gauge)$/.test(r.kind) && !r.tunnel);
  // (cut into cells for frustum culling; the thin rails only near the camera: beyond ~350 m they are under a pixel
  // wide, and the ballast's rust lines carry them on)
  const parts = [
    [yield* stripSteps(rail, [0], 2.8, 0.03, region), ballast, Infinity],
    [yield* stripSteps(rail, [-0.5, 0.5], 0.16, 0.07, region), railWeb, 350], // the rusty web and foot of the rails, under their heads
    [yield* stripSteps(rail, [-0.5, 0.5], 0.07, 0.11, region), steel, 350], // RhB metre gauge: the polished heads
    [yield* stripSteps(tram, [-0.5, 0.5], 0.075, 0.075, region), steel, 350] // metre gauge, flush with the road
  ];
  const meshes = [];
  for (const [geometry, material, maxDistance] of parts) {
    if (!geometry) continue;
    const cell = Number.isFinite(maxDistance) ? 400 : 800;
    meshes.push(...chunkedMeshes(geometry, material, { cell, maxDistance, setup: (mesh) => { mesh.receiveShadow = true; } }));
  }
  return meshes;
}
function buildTracks(group) {
  // (the mobile profile, js/quality.js worldRadius: js/world-stream.js builds the track bed cell by cell instead)
  if (QUALITY.worldRadius > 0) return;
  group.add(...buildTrackBed());
}

// --- Trams -------------------------------------------------------------------------------------------------------------------
// VBZ livery: white body, blue skirt and stripe, dark glazing, grey roof (colours in linear space)
function createTramMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.35, metalness: 0.1 });
  const y = positionGeometry.y, side = float(1).sub(step(0.7, normalGeometry.y.abs()));
  const glazing = smoothstep(1.28, 1.32, y).mul(smoothstep(2.62, 2.58, y)).mul(side);
  const skirt = smoothstep(0.98, 0.94, y);
  const stripe = smoothstep(2.78, 2.8, y).mul(smoothstep(2.95, 2.93, y)).mul(side);
  const roof = step(0.7, normalGeometry.y);
  const white = vec3(0.82, 0.83, 0.84), blue = vec3(0.0, 0.07, 0.32);
  const body = mix(mix(white, blue, skirt.add(stripe).min(1)), vec3(0.015, 0.02, 0.03), glazing);
  m.colorNode = mix(body, vec3(0.25, 0.26, 0.27), roof);
  m.roughnessNode = mix(float(0.4), float(0.08), glazing);
  m.metalnessNode = mix(float(0.1), float(0.6), glazing);
  return m;
}

function tramSectionGeometry() {
  const g = new THREE.BoxGeometry(2.4, 3.15, SECTION, 1, 4, 1);
  g.translate(0, 0.3 + 3.15 / 2, 0); // low floor, 0.3 m above the rails
  return g;
}

export function buildTrams(scene) {
  const group = new THREE.Group();
  group.name = 'DavosTrains';
  group.userData.terrain = 'absolute';
  buildTracks(group);
  const { ways, nodes } = buildNetwork();
  const sections = new THREE.InstancedMesh(tramSectionGeometry(), createTramMaterial(), TRAM_COUNT * TRAM_SECTIONS);
  sections.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sections.castShadow = sections.receiveShadow = true;
  sections.frustumCulled = false;
  group.add(sections);
  scene.add(group);

  const runnable = ways.filter((w) => w.len > 40);
  const totalLen = runnable.reduce((a, w) => a + w.len, 0);
  const rand = (() => { let s = 20260520; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 1) >>> 0) / 4294967296; })();
  const pickWay = () => { let r = rand() * totalLen; for (const w of runnable) if ((r -= w.len) <= 0) return w; return runnable[0]; };

  // The way a tram enters from (way, end) heading out of the node: straightest continuations first, with variety
  function nextWay(way, end) {
    const here = pointAt(way, end ? way.len : 0, {});
    const hx = end ? here.dx : -here.dx, hz = end ? here.dz : -here.dz;
    const options = [];
    for (const c of nodes.get(way.ends[end]) || []) {
      if (c.way === way) continue;
      const dir = c.end === 0 ? 1 : -1;
      if (c.way.dirs && c.way.dirs !== dir) continue;
      const p = pointAt(c.way, c.end ? c.way.len : 0, {});
      const cos = hx * p.dx * dir + hz * p.dz * dir;
      if (cos > 0.5) options.push({ way: c.way, dir, weight: cos * cos });
    }
    if (!options.length) return null;
    let r = rand() * options.reduce((a, o) => a + o.weight, 0);
    for (const o of options) if ((r -= o.weight) <= 0) return o;
    return options[0];
  }

  // A tram somewhere on the network, its sections following the front's trail (laid straight along the way to start)
  function place(t) {
    const way = pickWay();
    Object.assign(t, { way, dir: way.dirs || (rand() < 0.5 ? 1 : -1), s: way.len * (0.2 + rand() * 0.6), speed: MAX_SPEED * 0.5, dwell: 0, served: null, trail: [], y: undefined, waiting: 0 });
    const p = pointAt(way, t.s, {});
    for (let d = PITCH * TRAM_SECTIONS + 2; d >= 0; d -= 1) t.trail.push({ x: p.x - p.dx * t.dir * d, z: p.z - p.dz * t.dir * d });
    return t;
  }
  // No tram ways (Davos): no trams, and no idle bodies parked at the origin
  const count = runnable.length ? TRAM_COUNT : 0;
  sections.count = count * TRAM_SECTIONS;
  sections.visible = count > 0; // (no trams: no empty draws)
  const trams = Array.from({ length: count }, () => place({}));

  const probe = {}, m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), scale = new THREE.Vector3(1, 1, 1), euler = new THREE.Euler(0, 0, 0, 'YXZ');
  // Point at distance d behind the front along the trail (front last)
  function behind(trail, d, out) {
    for (let i = trail.length - 1; i > 0; i--) {
      const a = trail[i], b = trail[i - 1], L = Math.hypot(a.x - b.x, a.z - b.z);
      if (d <= L) { const f = d / (L || 1); out.x = a.x + (b.x - a.x) * f; out.z = a.z + (b.z - a.z) * f; return out; }
      d -= L;
    }
    out.x = trail[0].x; out.z = trail[0].z;
    return out;
  }

  // One oriented box per section, for collisions (refreshed every frame)
  const bodies = Array.from({ length: count * TRAM_SECTIONS }, () => ({
    x: 0, z: 0, prevX: 0, prevZ: 0, y: 0, sin: 0, cos: 1, halfW: HALF_WIDTH, halfL: SECTION / 2, mass: TRAM_MASS, vx: 0, vz: 0, angularVel: 0, tram: true
  }));

  // Distance to the nearest obstacle on the track ahead of the tram's front (straight-line look-ahead): the player and
  // the traffic (`obstacles`: lists of { x, z } and the player's position)
  function obstacleAhead(t, obstacles) {
    const f = pointAt(t.way, t.s, {}), fx = f.dx * t.dir, fz = f.dz * t.dir;
    let nearest = Infinity;
    const test = (p) => {
      const dx = p.x - f.x, dz = p.z - f.z;
      if (Math.abs(dx) > 50 || Math.abs(dz) > 50) return;
      const ahead = dx * fx + dz * fz;
      if (ahead > 0 && ahead < 45 && Math.abs(dz * fx - dx * fz) < CLEARANCE && ahead < nearest) nearest = ahead;
    };
    for (const list of obstacles.vehicles || []) for (const v of list) if (v.edge) test(v);
    if (obstacles.player) test(obstacles.player);
    return nearest;
  }

  function update(dt, obstacles = {}) {
    for (const t of trams) {
      // Next stop ahead on this way, and the tram ahead on the same track
      const ahead = t.way.stops.filter((s) => (s - t.s) * t.dir > 0.5 && s !== t.served).map((s) => Math.abs(s - t.s));
      let limit = MAX_SPEED;
      if (ahead.length) limit = Math.min(limit, Math.sqrt(2 * BRAKE * Math.max(0, Math.min(...ahead) - 0.5)));
      for (const o of trams) {
        if (o === t || o.way !== t.way || o.dir !== t.dir) continue;
        const gap = (o.s - t.s) * t.dir - PITCH * TRAM_SECTIONS;
        if (gap > -PITCH * TRAM_SECTIONS && gap < 200) limit = Math.min(limit, Math.sqrt(2 * BRAKE * Math.max(0, gap - HEADWAY)));
      }
      // Brake for whatever stands on the track; after 15 s at a standstill (a car facing it on a shared lane, which
      // waits for the tram in turn) carry on: the collision pushes the car aside
      const blocked = obstacleAhead(t, obstacles);
      if (blocked === Infinity) t.waiting = 0;
      else if (t.speed < 0.3 || t.waiting >= 15) t.waiting += dt;
      if (blocked < Infinity && t.waiting < 15) limit = Math.min(limit, Math.sqrt(2 * BRAKE * 2 * Math.max(0, blocked - STOP_SHORT)));
      if (t.dwell > 0) { t.dwell -= dt; t.speed = 0; continue; }
      t.speed = t.speed < limit ? Math.min(limit, t.speed + ACCEL * dt) : Math.max(limit, t.speed - BRAKE * 2 * dt);
      if (ahead.length && Math.min(...ahead) < 0.8 && t.speed < 0.3) {
        t.served = t.way.stops.find((s) => Math.abs(s - t.s) < 0.8) ?? null;
        t.dwell = DWELL[0] + rand() * (DWELL[1] - DWELL[0]);
      }
      t.s += t.speed * dt * t.dir;
      // Leaving the way: on to the next one; at a dead end (a depot, the edge of the map) the tram starts over elsewhere
      if (t.s > t.way.len || t.s < 0) {
        const end = t.s > t.way.len ? 1 : 0;
        const over = end ? t.s - t.way.len : -t.s;
        const next = nextWay(t.way, end);
        if (!next) { place(t); continue; }
        t.way = next.way; t.dir = next.dir; t.s = next.dir > 0 ? over : next.way.len - over;
        t.served = null;
      }
      const front = pointAt(t.way, t.s, probe);
      const last = t.trail[t.trail.length - 1];
      if (Math.hypot(front.x - last.x, front.z - last.z) > 0.5) {
        t.trail.push({ x: front.x, z: front.z });
        if (t.trail.length > 120) t.trail.splice(0, t.trail.length - 120);
      }
    }
    // Sections: centred between their couplings along the trail, upright on the surface they cross
    let k = 0;
    const a = {}, b = {};
    for (const t of trams) {
      const front = pointAt(t.way, t.s, probe);
      const trail = [...t.trail, { x: front.x, z: front.z }];
      for (let n = 0; n < TRAM_SECTIONS; n++) {
        behind(trail, n * PITCH, a);
        behind(trail, n * PITCH + SECTION, b);
        const cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2;
        const ya = surfaceHeight(a.x, a.z, t.y), yb = surfaceHeight(b.x, b.z, t.y);
        if (n === 0) t.y = ya;
        const yaw = Math.atan2(a.x - b.x, a.z - b.z);
        euler.set(Math.atan2(yb - ya, SECTION), yaw, 0);
        const body = bodies[k];
        body.prevX = body.x; body.prevZ = body.z;
        body.x = cx; body.z = cz; body.y = (ya + yb) / 2;
        body.sin = Math.sin(yaw); body.cos = Math.cos(yaw);
        body.vx = body.sin * t.speed; body.vz = body.cos * t.speed;
        sections.setMatrixAt(k++, m.compose(pos.set(cx, (ya + yb) / 2 + ROAD_TOP + 0.015, cz), q.setFromEuler(euler), scale)); // on the rails' heads
      }
    }
    sections.count = k;
    sections.instanceMatrix.needsUpdate = true;
  }
  update(0);
  for (const b of bodies) { b.prevX = b.x; b.prevZ = b.z; }

  // The player against the sections: a tram does not give way, so the player takes the whole correction
  const contact = {}, playerBody = { x: 0, z: 0, prevX: 0, prevZ: 0, sin: 0, cos: 1, halfW: 0, halfL: 0, mass: 0, vx: 0, vz: 0, angularVel: 0 };
  function collidePlayer(pe, mode, controllers) {
    if (!pe || mode === 'helicopter') return;
    const { halfW, halfL } = playerContact(mode, RAIL_CAR_CONTACT); // (js/vehicle-specs.js)
    const reach = SECTION / 2 + halfL + HALF_WIDTH;
    for (const b of bodies) {
      if (Math.abs(pe.position.x - b.x) > reach + 2 || Math.abs(pe.position.z - b.z) > reach + 2) continue;
      if (pe.position.y > b.y + 3.6 || pe.position.y < b.y - 2) continue;
      const a = playerBody, heading = pe.heading || 0;
      a.x = pe.position.x; a.z = pe.position.z;
      a.prevX = pe.prevX ?? a.x; a.prevZ = pe.prevZ ?? a.z;
      a.sin = Math.sin(heading); a.cos = Math.cos(heading);
      a.halfW = halfW; a.halfL = halfL;
      a.mass = playerMass(mode);
      a.vx = a.sin * (pe.speed || 0) + (pe.vx || 0);
      a.vz = a.cos * (pe.speed || 0) + (pe.vz || 0);
      a.angularVel = mode === 'car' ? pe.angularVel || 0 : 0;
      if (!sweptVehicleContact(a, b, contact) && !vehicleContact(a, b, contact)) continue;
      const speed = resolveVehicleContact(a, b, contact);
      pe.position.x = contact.ax + contact.nx * contact.depth;
      pe.position.z = contact.az + contact.nz * contact.depth;
      if (speed <= 0) continue;
      pe.speed = a.vx * a.sin + a.vz * a.cos;
      if (mode === 'car') { pe.vx = a.vx - a.sin * pe.speed; pe.vz = a.vz - a.cos * pe.speed; pe.angularVel = a.angularVel; }
      if (mode !== 'person') controllers?.reportCollision(pe, b, 'vehicle', contact.x, b.y + 0.6, contact.z, contact.nx, 0, contact.nz, speed);
    }
  }

  group.userData.stats = { trams: count, ways: ways.length, stops: ways.reduce((a, w) => a + w.stops.length, 0) };
  return { group, update, collidePlayer, bodies, trams };
}
