import * as THREE from 'three/webgpu';
import { attribute, float, mix, normalGeometry, positionGeometry, smoothstep, step, vec3 } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { logoIndex, logoImage, drawLogo } from './logos.js';
import { VBD_DATA } from './vbd-data.js';
import { busBays } from './bus-bays.js';
import { surfaceHeight, ROAD_TOP } from './terrain.js';
import { vehicleContact, resolveVehicleContact, sweptVehicleContact } from './vehicle-physics.js';
import { RAIL_CAR_CONTACT, playerContact, playerMass } from './vehicle-specs.js';
import { clipTriangles, roundedRectProfile, bellowsPositions, bellowsIndex, bellowsRingCount, trailerYaw, solveTrailerAxle, wrapAngle, MAX_BEND } from './bus-joint.js';
import { MAX_SPEED, BRAKE, DWELL, brakingSpeed, stepBus, stepHailed, hailPoint, enterRoute, gapToBody, gapToStanding, bodyInTheWay } from './bus-stopping.js';
import { SERVICE, signMaterial, signGeometry, hazardGeometry, doorGeometry, lampMaterial } from './bus-signs.js';

// The buses of the Verkehrsbetrieb Davos (js/vbd-data.js, tools/fetch-vbd.mjs: OSM route relations): lines 301
// (Glaris – Platz – Dorf – Wolfgang), 303/304 (Platz – Dorf – Stilli), 308 (Platz – Clavadel – Sertig), 312 (Dorf –
// Dischma – Dürrboden) and 313 (Dorf – Teufi), each bus driving its line's mapped route in the right-hand lane,
// stopping at the stops, keeping its distance to the bus ahead and braking for the player, the cars and bikes in its lane
// and the people on the crosswalks; at the end of a route (or the edge of the map) it carries on with the route of its
// line that starts there. 12 m low-floor city buses in the style of the VBD's Mercedes-Benz Citaro, with LED displays (js/bus-signs.js) at the front,
// beside the front door and at the rear showing the line in its colour and the destination. Every bus is a solid body: the player bounces off it, and the traffic (traffic.js) brakes behind it.

const LENGTH = 12, WIDTH = 2.55, HALF_WIDTH = WIDTH / 2, MASS = 1.4e4, LANE = 1.7, BEND = 6;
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
// Buses per line (one direction each, alternating)
const FLEET = { 301: 4, 303: 2, 304: 2, 308: 2, 312: 2, 313: 2 };
// Lines run with the articulated Citaro G (18 m): the busiest, the 301 through the valley
const ARTICULATED = new Set(['301']);
const JOINT = 0.9; // the bellows' length: the gap between the two cars' end walls, the turntable in its middle
// The articulated bus cut from the 12 m model (z from -6 at the back to +6 at the front): the front car ahead of
// CUT_FRONT (its front door, front axle and the middle axle), the rear car behind CUT_REAR (the middle door, the rear
// axle and the back); REAR_AXLE: the model's rear axle (the rear car's)
const CUT_FRONT = -4.7, CUT_REAR = 1.0, REAR_AXLE = -3.9;
// Level of detail by the distance to the camera: the Citaro model (with its decals and display) near, a lettered box
// beyond FAR_LOD (back to the model inside FAR_LOD - 20 m); shadows only from the buses within SHADOW_DISTANCE
const FAR_LOD = 160, SHADOW_DISTANCE = 100;

function polyline(v) {
  const pts = [];
  for (let i = 0; i < v.pts.length; i += 2) pts.push({ x: v.pts[i], z: v.pts[i + 1] });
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
// Citaro-like body along +z (front at +z): white, a dark glazed band (deep windscreen in front), a dark-blue skirt, grey
// roof pods, black wheels in the skirt (colours in linear space)
function mergeParts(parts) {
  parts = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) {
    const arrays = parts.map((g) => g.attributes[name].array);
    const out = new Float32Array(arrays.reduce((n, a) => n + a.length, 0));
    let o = 0;
    for (const a of arrays) { out.set(a, o); o += a.length; }
    merged.setAttribute(name, new THREE.BufferAttribute(out, 3));
  }
  return merged;
}

function busGeometry() {
  const body = new THREE.BoxGeometry(WIDTH, 2.85, LENGTH, 1, 4, 8);
  body.translate(0, 0.32 + 2.85 / 2, 0);
  const pod = new THREE.BoxGeometry(1.6, 0.32, 3.2);
  pod.translate(0, 3.17 + 0.16, -1.5);
  const wheels = [-3.9, 2.4].flatMap((z) => [-1, 1].map((side) => {
    const w = new THREE.CylinderGeometry(0.5, 0.5, 0.3, 14);
    w.rotateZ(Math.PI / 2);
    w.translate(side * (HALF_WIDTH - 0.12), 0.5, z);
    return w;
  }));
  return { body: mergeParts([body, pod]), wheels: mergeParts(wheels) };
}

// (`tyres`: the wheels merged into the body geometry, standing out of its sides, are dark)
function createBusMaterial(tyres = false) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.35, metalness: 0.15 });
  const y = positionGeometry.y, z = positionGeometry.z;
  const side = step(0.7, normalGeometry.x.abs()), front = step(0.7, normalGeometry.z), back = step(0.7, normalGeometry.z.negate());
  // Side windows (with the door bays), the deep windscreen at the front, the rear window
  const band = smoothstep(1.25, 1.3, y).mul(smoothstep(2.75, 2.7, y)).mul(side);
  const doors = smoothstep(0.55, 0.5, z.sub(LENGTH / 2 - 1.3).abs()).max(smoothstep(0.55, 0.5, z.add(0.4).abs())).mul(side).mul(step(y, 2.75)).mul(step(0.4, y));
  const screen = front.mul(smoothstep(0.75, 0.8, y)).mul(smoothstep(2.6, 2.55, y));
  const rear = back.mul(smoothstep(1.6, 1.65, y)).mul(smoothstep(2.7, 2.65, y));
  const glass = band.max(doors).max(screen).max(rear).min(1);
  const skirt = smoothstep(0.75, 0.7, y).mul(float(1).sub(screen));
  const roof = step(0.7, normalGeometry.y).max(step(3.18, y));
  const white = vec3(0.86, 0.87, 0.88), blue = vec3(0.86, 0.56, 0.0), dark = vec3(0.012, 0.016, 0.022); // (blue: the VBD yellow)
  let colour = mix(white, blue, skirt);
  colour = mix(colour, dark, glass);
  colour = mix(colour, vec3(0.45, 0.46, 0.47), roof);
  if (tyres) colour = mix(colour, vec3(0.012, 0.012, 0.012), step(HALF_WIDTH + 0.004, positionGeometry.x.abs()));
  m.colorNode = colour;
  m.roughnessNode = mix(float(0.38), float(0.06), glass);
  m.metalnessNode = mix(float(0.15), float(0.55), glass);
  return m;
}

// --- The Citaro model ---------------------------------------------------------------------------------------------------
// "Low Poly Mercedes-Benz Citaro 530" by giosassets (https://sketchfab.com/giosassets), CC BY 4.0
// (assets/models/citaro-530-lite.glb: the original assets/models/citaro-530.glb with its ~43k-triangle tyres replaced by
// plain cylinders, tools/build-citaro-lite.mjs). Its parts are baked into one geometry along +z (front at +z, found by the headlights),
// scaled to LENGTH and standing on y = 0, with each vertex's part (aPart) for one shared material: the VBD livery on the
// body, glazing, trims, head- and tail-lights, tyres. Its ground plane and camera are left out.
const MODEL_URL = new URL('../assets/models/citaro-530-lite.glb', import.meta.url);
// (the model's panes are Material.004; Material is the black band round them)
const PART = { 'Material.005': 0, 'Material.004': 1, Material: 2, 'Material.001': 2, 'Material.003': 3, 'Material.002': 4, 'Material.006': 5 };

async function loadCitaro() {
  const gltf = await new GLTFLoader().loadAsync(MODEL_URL.href);
  gltf.scene.updateMatrixWorld(true);
  const parts = [];
  gltf.scene.traverse((o) => {
    if (!o.isMesh || !(o.material?.name in PART)) return; // (not the ground plane)
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
    if (!g.attributes.normal) g.computeVertexNormals();
    parts.push({ g, part: PART[o.material.name] });
  });
  const box = new THREE.Box3();
  for (const { g } of parts) { g.computeBoundingBox(); box.union(g.boundingBox); }
  const size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
  // Along +z, centred, on the ground, LENGTH long
  const m = new THREE.Matrix4().makeTranslation(-centre.x, -box.min.y, -centre.z);
  if (size.x > size.z) m.premultiply(new THREE.Matrix4().makeRotationY(Math.PI / 2));
  const scale = LENGTH / Math.max(size.x, size.z);
  m.premultiply(new THREE.Matrix4().makeScale(scale, scale, scale));
  for (const { g } of parts) g.applyMatrix4(m);
  // The headlights at the front (+z)
  const lights = parts.filter((p) => p.part === 3);
  let lz = 0, ln = 0;
  for (const { g } of lights) { const a = g.attributes.position; for (let i = 0; i < a.count; i++) { lz += a.getZ(i); ln++; } }
  if (ln && lz / ln < 0) for (const { g } of parts) g.rotateY(Math.PI);
  // One geometry: position, normal, part
  const count = parts.reduce((n, p) => n + p.g.attributes.position.count, 0);
  const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), part = new Float32Array(count);
  let o = 0;
  for (const p of parts) {
    position.set(p.g.attributes.position.array, o * 3);
    normal.set(p.g.attributes.normal.array, o * 3);
    part.fill(p.part, o, o + p.g.attributes.position.count);
    o += p.g.attributes.position.count;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('aPart', new THREE.BufferAttribute(part, 1));
  geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  // The articulated Citaro G from the same model: the front car (the front, the front door and the middle axle) and
  // the rear car (the middle door, the rear axle and the back), each clipped cleanly at its cut (js/bus-joint.js) and
  // closed there by an end wall in the livery inside a dark frame; centred along z. `profile`: the bellows'
  // cross-section, inside the frame.
  const section = (cut, sign) => {
    const c = clipTriangles(position, normal, part, cut, sign);
    // the body's cross-section at the cut (its widest and highest points within 0.3 m of it)
    let hw = 0, y0 = Infinity, y1 = 0;
    for (let i = 0; i < c.position.length; i += 3) {
      if (Math.abs(c.position[i + 2] - cut) > 0.3) continue;
      const y = c.position[i + 1];
      if (y < 0.2) continue; // (not the tyres)
      hw = Math.max(hw, Math.abs(c.position[i])); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    y0 = Math.max(0.28, y0);
    const outer = roundedRectProfile(hw - 0.015, y0, y1 - 0.02, 0.32, 0.06, 5);
    const inner = roundedRectProfile(hw - 0.13, y0 + 0.1, y1 - 0.13, 0.22, 0.04, 5);
    const pos = [], nor = [], prt = [];
    const nz = -sign; // (the end wall faces out of the car, away from its body)
    // (a, b, d counter-clockwise seen from +z; flipped for an end wall facing -z)
    const tri = (a, b, d, z, n, partId) => {
      for (const v of nz > 0 ? [a, b, d] : [a, d, b]) { pos.push(v[0], v[1], v[2] ?? z); nor.push(n[0], n[1], n[2]); prt.push(partId); }
    };
    const wallZ = cut, frameZ = cut + nz * 0.035;
    // the end wall: a fan over the outer outline (convex), in the livery
    const cx = 0, cy = (y0 + y1) / 2;
    for (let k = 0; k < outer.length; k++) {
      const a = outer[k], b = outer[(k + 1) % outer.length];
      tri([cx, cy, wallZ], [a[0], a[1], wallZ], [b[0], b[1], wallZ], wallZ, [0, 0, nz], 0);
    }
    // the frame: the band between the outer and inner outlines, standing proud of the wall, and its rim
    for (let k = 0; k < outer.length; k++) {
      const a = outer[k], b = outer[(k + 1) % outer.length], ia = inner[k], ib = inner[(k + 1) % inner.length];
      tri([a[0], a[1], frameZ], [b[0], b[1], frameZ], [ib[0], ib[1], frameZ], frameZ, [0, 0, nz], 2);
      tri([a[0], a[1], frameZ], [ib[0], ib[1], frameZ], [ia[0], ia[1], frameZ], frameZ, [0, 0, nz], 2);
      // the rim round the frame's outside: outward normal (CCW outline: the right of the tangent)
      const tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1, n = [ty / l, -tx / l, 0];
      const quad = [[a[0], a[1], wallZ], [b[0], b[1], wallZ], [b[0], b[1], frameZ], [a[0], a[1], frameZ]];
      // (both windings: the rim is thin, seen from any side)
      for (const order of [[0, 1, 2, 0, 2, 3], [0, 2, 1, 0, 3, 2]]) for (const i of order) { pos.push(...quad[i]); nor.push(...n); prt.push(2); }
    }
    const P = new Float32Array(c.position.length + pos.length);
    P.set(c.position); P.set(pos, c.position.length);
    const N = new Float32Array(c.normal.length + nor.length);
    N.set(c.normal); N.set(nor, c.normal.length);
    const R = new Float32Array(c.part.length + prt.length);
    R.set(c.part); R.set(prt, c.part.length);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('aPart', new THREE.BufferAttribute(R, 1));
    g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    const shift = -(min.z + max.z) / 2;
    g.translate(0, 0, shift);
    g.computeBoundingBox(); g.computeBoundingSphere();
    const profile = roundedRectProfile(hw - 0.08, y0 + 0.05, y1 - 0.08, 0.26, 0.05, 4);
    return { geometry: g, len: max.z - min.z, front: (max.z - min.z) / 2, shift, profile };
  };
  const frontCar = section(CUT_FRONT, 1), rearCar = section(CUT_REAR, -1);
  // the rear car's axle behind its front wall (m)
  rearCar.arm = CUT_REAR - REAR_AXLE;
  return { geometry, height: geometry.boundingBox.max.y, front: geometry.boundingBox.max.z, frontCar, rearCar };
}

// The joint between the two cars of an articulated bus (js/bus-joint.js), one mesh: the accordion bellows round the
// body's cross-section (`profile`), spanned between the end walls and bent with the bus (setBellowsBend), and the
// turntable under them. Its own geometry per bus (rewritten only when the bend changes); vertex colours: the crests a
// dark grey, the valleys black, the turntable steel. Origin: the hinge on the ground, +z towards the front car.
function bellowsGeometry(profile, gap) {
  const rings = bellowsRingCount(), n = profile.length;
  // the turntable: a flat disc on the floor between the cars, and its ring
  const table = new THREE.CylinderGeometry(0.78, 0.82, 0.14, 24, 1).toNonIndexed();
  table.translate(0, 0.3, 0);
  const tableCount = table.attributes.position.count;
  const count = rings * n + tableCount;
  const position = new Float32Array(count * 3), colour = new Float32Array(count * 3);
  for (let r = 0; r < rings; r++) {
    const c = r === 0 || r === rings - 1 ? 0.02 : r % 2 ? 0.05 : 0.008;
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

// The VBD livery on the model (Gemeinde Davos photo, Citaro no. 9): white body with the yellow lower body, dark glazing, grey trims, lit head- and tail-lights,
// black tyres (colours in linear space)
function createCitaroMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.35, metalness: 0.15 });
  const part = attribute('aPart', 'float'), is = (k) => step(k - 0.5, part).mul(step(part, k + 0.5));
  const y = positionGeometry.y;
  // VBD: white, the lower body yellow — up to just under the windows on the sides, the bumper at the front
  const skirtTop = mix(float(0.98), float(0.64), smoothstep(0.55, 0.75, normalGeometry.z.abs()));
  const body = mix(vec3(0.86, 0.87, 0.88), vec3(0.86, 0.56, 0.0), smoothstep(skirtTop.add(0.02), skirtTop.sub(0.02), y));
  // (the front: one black pane from pillar to pillar, the windscreen and its frame up to the roof's edge, as on the real
  // bus; the destination display lies behind the top of it, js/bus-signs.js)
  const screen = is(2).mul(smoothstep(0.55, 0.65, normalGeometry.z)).mul(step(1.17, y)), glass = is(1).max(screen);
  let colour = body;
  colour = mix(colour, vec3(0.1, 0.1, 0.105), is(2));
  colour = mix(colour, vec3(0.004, 0.005, 0.007), glass);
  colour = mix(colour, vec3(1, 0.95, 0.85), is(3));
  colour = mix(colour, vec3(0.5, 0.02, 0.02), is(4));
  colour = mix(colour, vec3(0.015, 0.015, 0.015), is(5));
  colour = mix(colour, vec3(0.7, 0.7, 0.7), is(6));
  m.colorNode = colour;
  m.emissiveNode = vec3(1, 0.92, 0.75).mul(is(3).mul(0.8)).add(vec3(0.6, 0.02, 0.02).mul(is(4).mul(0.4)));
  // Tinted glazing, nearly black from outside as on the real buses
  m.roughnessNode = mix(mix(float(0.35), float(0.12), glass), float(0.9), is(5));
  m.metalnessNode = mix(float(0.15), float(0.2), glass);
  return m;
}

// The Gemeinde Davos logo the buses carry (the Davos coat of arms from assets/logos, js/logos.js, beside "GEMEINDE
// DAVOS / Verkehrsbetrieb" lettered here), white-backed decals: on both sides behind the middle door and small on the
// front below the windscreen, as on the fleet (photo of Citaro no. 9). The lettering shows until the arms load.
function davosLogoTexture() {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 160;
  const ctx = c.getContext('2d');
  const draw = (arms) => {
    ctx.clearRect(0, 0, c.width, c.height);
    const s = 136, x0 = 12;
    if (arms) drawLogo(ctx, arms.img, arms.aspect, x0, 12, s, s);
    else { ctx.fillStyle = '#1d4f9c'; ctx.fillRect(x0 + 20, 16, s - 40, s - 8); }
    ctx.fillStyle = '#1d4f9c'; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    ctx.font = '600 34px Inter, Arial, sans-serif'; ctx.fillText('GEMEINDE', x0 + s + 18, 58);
    ctx.font = '800 64px Inter, Arial, sans-serif'; ctx.fillText('DAVOS', x0 + s + 14, 116);
    ctx.font = '500 24px Inter, Arial, sans-serif'; ctx.fillText('Verkehrsbetrieb', x0 + s + 18, 146);
  };
  draw(null);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  logoIndex().then((index) => {
    const e = index['davos-coa'];
    if (!e) return;
    return logoImage(e).then((img) => { draw({ img, aspect: e.aspect }); t.needsUpdate = true; });
  }).catch((error) => console.warn('[vbd] logo', error));
  return t;
}

export function buildVBD(scene) {
  const group = new THREE.Group();
  group.name = 'VBD';
  group.userData.terrain = 'absolute';
  scene.add(group);
  const routes = (VBD_DATA?.variants || []).map(polyline);
  const idle = { group, update() {}, collidePlayer() {}, bodies: [], buses: [] };
  if (!routes.length) return idle;

  const geometry = busGeometry(), material = createBusMaterial();
  const tyres = new THREE.MeshStandardNodeMaterial({ color: 0x111111, roughness: 0.9, metalness: 0 });
  // (the signs, the hazard lamps and the open door are placed on the Citaro model: they show once it is in)
  const signs = signGeometry(), hazards = hazardGeometry(), doors = doorGeometry(), lamps = lampMaterial();
  const rand = (() => { let s = 20261030; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 1) >>> 0) / 4294967296; })();

  // The route a bus takes on from the end of `r`: the line's route starting nearest there (preferring the longest). The
  // 303 and the 304 run the same ring between Platz and Dorf in the two directions: where the one ends with no route of
  // its own back (the 304 at the Stilli, the 303 at Bahnhof Dorf), the bus goes on as the other.
  const RING = { 303: '304', 304: '303' };
  function nextRoute(r) {
    const end = r.pts[r.pts.length - 1];
    const nearest = (ref) => routes.filter((q) => q.ref === ref && q !== r)
      .map((q) => ({ q, d: Math.hypot(q.pts[0].x - end.x, q.pts[0].z - end.z) }))
      .sort((a, b) => a.d - b.d || b.q.len - a.q.len).find((o) => o.d < 400)?.q;
    return nearest(r.ref) || nearest(RING[r.ref]) || routes.find((q) => q.ref === r.ref && q.from === r.to) || r;
  }

  const buses = [];
  for (const [ref, count] of Object.entries(FLEET)) {
    const own = routes.filter((r) => r.ref === ref).sort((a, b) => b.len - a.len);
    if (!own.length) continue;
    // The two longest routes (both directions) share the fleet, spread along them
    const main = own.slice(0, 2);
    for (let i = 0; i < count; i++) {
      const route = main[i % main.length];
      const k = Math.floor(i / main.length), n = Math.ceil(count / main.length);
      const bus = new THREE.Group();
      const body = new THREE.Mesh(geometry.body, material);
      body.castShadow = body.receiveShadow = true;
      const wheels = new THREE.Mesh(geometry.wheels, tyres);
      const display = new THREE.Mesh(signs, signMaterial(route));
      display.visible = false;
      bus.add(body, wheels, display);
      group.add(bus);
      const art = ARTICULATED.has(ref);
      buses.push({ route, s: route.len * (0.1 + 0.8 * (k + 0.5) / n), speed: 0, dwell: rand() * 10, served: -1, y: undefined, mesh: bus, display, ref, art, len: art ? 18.2 : LENGTH, frontLen: LENGTH });
    }
  }

  const bodies = buses.map((b) => ({ x: 1e7, z: 1e7, prevX: 1e7, prevZ: 1e7, y: -1e4, sin: 0, cos: 1, halfW: HALF_WIDTH, halfL: b.len / 2, mass: b.art ? MASS * 1.4 : MASS, vx: 0, vz: 0, angularVel: 0, tram: true }));
  // (bodies[i] goes with buses[i]; an articulated bus taken by the player (js/gta.js) has a second body for its rear car,
  // after them: away at x 1e7 while the bus is in service, its one body then covering both cars)
  for (const b of buses) if (b.art) bodies.push(b.rearBody = { x: 1e7, z: 1e7, prevX: 1e7, prevZ: 1e7, y: -1e4, sin: 0, cos: 1, halfW: HALF_WIDTH, halfL: 3.5, mass: MASS * 0.6, vx: 0, vz: 0, angularVel: 0, tram: true });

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
      if (o === b || o.diverted) continue;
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
  function nextLeg(b) {
    const q = nextRoute(b.route), entry = b.art ? b.len : LENGTH * 0.8, c = pointAt(q, entry / 2, probe);
    b.entryWait ||= 0;
    if (b.entryWait < ENTRY_PATIENCE && buses.some((o, i) => o !== b && !o.held && !o.parked && bodyInTheWay(c.x, c.z, entry / 2, HALF_WIDTH, bodies[i]))) {
      b.entryWait += ENTRY_RETRY; b.dwell = ENTRY_RETRY;
      return;
    }
    b.entryWait = 0;
    enterRoute(b, q, entry);
    showSign(b);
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
    if (!closure) for (const b of buses) if (b.diverted) divert(b, false);
  }
  function closureAhead(b) {
    if (!closure) return Infinity;
    const nose = b.art && b.rear ? 0 : NOSE;
    for (let d = 0; d <= LOOK; d += PROBE / 2) { const p = pointAt(b.route, b.s + nose + d, probe); if (inClosure(p.x, p.z)) return d; }
    return Infinity;
  }

  function step(dt, player, barriers = [], traffic = null) {
    frameDt = dt; framePlayer = player; frameBarriers = barriers; frameTraffic = traffic;
    for (const b of buses) {
      if (b.held || b.parked) continue; // (the player's, js/gta.js)
      const closed = inClosure(b.cx, b.cz);
      if (closed !== !!b.diverted) divert(b, closed);
      if (b.diverted) continue;
      if (b.push > 0) b.push -= dt;
      if (b.hailed) { stepHailed(b, b.route, dt, limits); continue; }
      if (stepBus(b, b.route, dt, limits, rand) === 'end') nextLeg(b);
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
      if (b.held || b.parked || b.diverted) return; // (placed by pose(), js/gta.js; diverted: off the street)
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
  // both cars solid; driven: the rear car only, `own`: the player does not run into it) }
  function pose(b, { x, y, z, yaw, pitch = 0, roll = 0, speed = 0, dt = 0, solid = false }) {
    const i = buses.indexOf(b);
    if (i < 0) return;
    b.mesh.position.set(x, y, z);
    b.mesh.rotation.set(pitch, yaw, roll, 'YXZ');
    b.y = y - ROAD_TOP; b.cx = x; b.cy = b.y; b.cz = z; b.yaw = yaw;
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

  // Near: the model, its decals and display, casting shadows within SHADOW_DISTANCE; far: the box (b.lod, set once
  // the model is in)
  function levelOfDetail(eye) {
    if (!eye) return;
    buses.forEach((b, i) => {
      if (!b.lod) return;
      const d = Math.hypot((b.cx ?? 1e7) - eye.x, (b.cy ?? 0) - eye.y, (b.cz ?? 1e7) - eye.z);
      const far = b.lod.far ? d > FAR_LOD - 20 : d > FAR_LOD;
      if (far !== b.lod.far) {
        b.lod.far = far;
        for (const o of b.lod.near) o.visible = !far;
        for (const o of b.lod.box) o.visible = far;
      }
      const shadow = !far && d < SHADOW_DISTANCE;
      for (const o of b.lod.shadow) o.castShadow = shadow;
      // the hazard lamps of a bus stopped off its stops or left standing; the front door open at a stop
      const near = !b.lod.far, hazard = near && !!(b.hailed || b.parked);
      const open = near && !!(b.open || (!b.held && !b.parked && (b.speed || 0) < 0.05 && (b.hailed || b.dwell > 1)));
      for (const o of b.lod.hazard) if (o.visible !== hazard) o.visible = hazard;
      if (b.lod.door.visible !== open) b.lod.door.visible = open;
    });
  }

  function update(dt, { player = null, barriers = [], camera = null, traffic = null } = {}) {
    step(Math.min(dt, 0.1), player, barriers, traffic);
    place();
    levelOfDetail(camera || player);
  }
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

  // The Citaro model replaces the box bodies once it is in (they stay if it can't be loaded)
  loadCitaro().then(({ geometry: citaro, height, front, frontCar, rearCar }) => {
    const citaroMaterial = createCitaroMaterial();
    const bellowsMaterial = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.05, side: THREE.DoubleSide });
    // The Gemeinde Davos decals (planes just off the body: both sides, the front)
    const decalMaterial = new THREE.MeshStandardNodeMaterial({ map: davosLogoTexture(), transparent: true, roughness: 0.4, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const halfW = citaro.boundingBox.max.x;
    const decalSide = new THREE.PlaneGeometry(1.3, 0.325), decalFront = new THREE.PlaneGeometry(0.56, 0.14);
    const addDecals = (obj, frontZ, sideZ) => {
      const added = [];
      for (const side of [-1, 1]) {
        const d = new THREE.Mesh(decalSide, decalMaterial);
        d.rotation.y = side * Math.PI / 2;
        d.position.set(side * (halfW + 0.012), 1.13, sideZ);
        added.push(d);
      }
      if (frontZ !== null) {
        const f = new THREE.Mesh(decalFront, decalMaterial);
        f.position.set(-0.42, 0.8, frontZ + 0.012); // (left of the front as one faces the bus)
        added.push(f);
      }
      obj.add(...added);
      return added;
    };
    // The far box: the lettered box body with its wheels in one geometry, stretched to the car's length
    const boxGeometry = mergeParts([geometry.body, geometry.wheels]), boxMaterial = createBusMaterial(true);
    const farBox = (len) => {
      const m = new THREE.Mesh(boxGeometry, boxMaterial);
      m.scale.set(1, height / 3.49, len / LENGTH);
      m.receiveShadow = true;
      m.visible = false;
      return m;
    };
    // The displays and lamps of the articulated bus's two cars: placed on the 12 m model, moved with its two pieces
    const artSigns = signGeometry({ rear: false, shift: frontCar.shift }), artRear = signGeometry({ front: false, shift: rearCar.shift });
    const artHazards = hazardGeometry({ rear: false, shift: frontCar.shift }), artRearHazards = hazardGeometry({ front: false, shift: rearCar.shift });
    const artDoor = doorGeometry({ shift: frontCar.shift });
    const lamp = (geometry) => { const m = new THREE.Mesh(geometry, lamps); m.visible = false; return m; };
    for (const b of buses) {
      for (const child of [...b.mesh.children]) if (child !== b.display) b.mesh.remove(child);
      const body = new THREE.Mesh(b.art ? frontCar.geometry : citaro, citaroMaterial);
      body.castShadow = body.receiveShadow = true;
      const box = farBox(b.art ? frontCar.len : LENGTH);
      b.mesh.add(body, box);
      const hazard = lamp(b.art ? artHazards : hazards), door = lamp(b.art ? artDoor : doors);
      b.mesh.add(hazard, door);
      b.display.visible = true;
      b.lod = { far: false, near: [body, b.display], box: [box], shadow: [body], hazard: [hazard], door };
      if (b.art) {
        b.frontLen = frontCar.len; b.rearLen = rearCar.len; b.len = frontCar.len + JOINT + rearCar.len;
        // (the rear car: a group of its model, decals and far box, placed as one)
        b.rear = new THREE.Group();
        const rearBody = new THREE.Mesh(rearCar.geometry, citaroMaterial);
        rearBody.castShadow = rearBody.receiveShadow = true;
        const rearBox = farBox(rearCar.len);
        const rearHazard = lamp(artRearHazards);
        b.rearDisplay = new THREE.Mesh(artRear, b.display.material);
        b.rear.add(rearBody, rearBox, b.rearDisplay, rearHazard);
        b.lod.hazard.push(rearHazard);
        b.rearArm = rearCar.arm;
        b.joint = new THREE.Mesh(bellowsGeometry(frontCar.profile, JOINT), bellowsMaterial);
        b.joint.castShadow = true;
        group.add(b.rear, b.joint);
        bodies[buses.indexOf(b)].halfL = b.len / 2;
        b.display.geometry = artSigns;
        b.lod.near.push(rearBody, b.rearDisplay, ...addDecals(b.mesh, frontCar.front, -frontCar.len * 0.12), ...addDecals(b.rear, null, rearCar.len * 0.1));
        b.lod.box.push(rearBox);
        b.lod.shadow.push(rearBody);
      } else {
        b.lod.near.push(...addDecals(b.mesh, front, -0.6));
      }
    }
    place();
  }).catch((error) => console.warn('[vbd] Citaro model:', error));

  group.userData.stats = { buses: buses.length, lines: [...new Set(buses.map((b) => b.ref))], routes: routes.length };
  return {
    group, update, collidePlayer, bodies, buses, routes, hold, pose, park, release, hail, unhail, setService, setClosure, JOINT,
    /** For the player driving a line (js/side-income-jobs.js): where a bus stands at distance s of a route, the route
     *  a line carries on with at its end, and a held bus put on a route (its display shows the new destination) */
    pointAt, nextRoute,
    setRoute(b, route, s = 0, served = -1) { b.route = route; b.s = s; b.served = served; showSign(b); }
  };
}
