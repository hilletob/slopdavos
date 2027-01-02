import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, cameraProjectionMatrix, cameraWorldMatrix, float, mix, screenSize, smoothstep, step, vec3, varying } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BERGBAHNEN } from './bergbahnen-data.js';
import { DAVOS_DATA } from './davos-geodata.js';
import { inFlatRing } from './ring.js';
import { groundHeight, trodHeight } from './terrain.js';
import { nightGlow } from './building-kit.js';
import { isWinter, onSeasonChange } from './season.js';
import { liftOpen } from './lift-hours.js';
import { Kit, STEEL, liftMaterial, numberAndTilt } from './lift-parts.js';
import { clearLanes } from './lift-clearance.js';
import { CHAIR_STYLES, SEAT, TBAR_REST, chairKit, chairStyle, chairWidth, riderKit, tbarBarKit, tbarCordKit, tbarKit } from './lift-chairs.js';
import { APART, LEAD, barMatrices, towLine, towParty, towRide, towedKit } from './lift-tows.js';
import { CABINS, GONDOLA_DROP, cabinDropOf, cabinId, cabinKit } from './lift-cabins.js';
import { PYLONS, pylonKit, pylonType, trainKit } from './lift-pylons.js';
import { STATION_H, chairStation, stationBoxes, stationStyle } from './lift-stations.js';
import { MEIERHOF, chairHall } from './meierhoftaelli.js';
import { terminalKit } from './lift-terminals.js';
import { at, linesSphere, polyline, shuttle, vehicleMaterial } from './lift-track.js';
import { QUALITY } from './quality.js';

// js/lift-lines.js
// The ropeways in motion: each lift's line as built (the data's supports, the chair lifts' level stretch through their
// stations, the T-bars' pylons where OpenStreetMap maps none), its ropes, pylons, stations, and the vehicles on the loop.
// The detachable lifts' chairs and cabins let go of the rope: they slow down under the cover, turn round the wheel at a
// walking pace and speed up again; the others turn with it. The tramways' cabins shuttle.
//
// Two shapes of everything. The far ones stand for good: a mesh of vehicles a lift, a mesh of pylons a type, the stations
// merged by squares of 1.5 km. Near the camera, vehicles and pylons change to the full shapes, drawn from one pool a kind
// (as many draws as there are kinds near by; the far instance shrinks to nothing meanwhile), and a station's full shape is
// built when the camera comes within reach and let go again behind it (the far one hides inside it).

const PHONE = QUALITY.mobile;
const NEAR = PHONE ? 65 : 150, NEAR_MAX = PHONE ? 10 : 28; // the vehicles
const PYLON_NEAR = PHONE ? 90 : 210, PYLON_MAX = PHONE ? 5 : 12;
const STATION_NEAR = PHONE ? 110 : 260;
const DETACH = { chair_lift: 1.0, gondola: 0.5, mixed_lift: 0.5 }; // m/s through a station
const LIFT_SPEED = (r) => (r.kind === 'gondola' || r.kind === 'mixed_lift' ? 5 : r.kind === 'chair_lift' ? (detachable(r) ? 5 : 2.3) : 3);
// (the Carjöl's two-seaters let go of the rope as well: only the Schatzalp's chairs are clamped to it for good)
const detachable = (r) => r.kind === 'gondola' || r.kind === 'mixed_lift' || (r.kind === 'chair_lift' && !/Schatzalp/.test(r.name));
// In summer only the Jakobshornbahn and the Rinerhornbahn run (and the funiculars, js/bergbahnen.js): the chairs, bars and
// the Schifer's cabins are in their halls then, the other tramways' cabins stand in the stations
const allYear = (r) => /Jakobshornbahn|Rinerhornbahn/.test(r.name);
const isTbar = (r) => !/chair_lift|gondola|mixed_lift|cable_car/.test(r.kind);

// --- The lines as built ---------------------------------------------------------------------------------------------------------
const heightAt = (x, z, near, height = groundHeight) => { const g = height(x, z); return Number.isFinite(g) && Math.abs(g - near) < 12 ? g : near; }; // (beyond the terrain grid the relief is coarser)
/** A T-bar's mast reaches from the rope down to its place's ground */
const tall = (kind, s) => { if (PYLONS[kind].gauge > 3 && kind !== 'portal') return kind; const h = Math.ceil((s.y - Math.min(groundHeight(s.x, s.z), s.twin ? groundHeight(s.twin.x, s.twin.z) : Infinity)) * 2 - 0.05) / 2; return h > 3 && h !== PYLONS[kind].h ? `${kind}@${h}` : kind; };
/** A T-bar's rope runs clear of the snow with its bars wound up: another tower on every hump it would come too near to, or the
 *  tower beside it taller where the hump is right next to one */
const CLEAR = TBAR_REST + 0.7, TOWER_APART = 14; // m
function keepClear(nodes, { sag, beside }, gauge) {
  // (the ropes' places across the line; a twin's, under the same portals, too)
  const A = nodes[0], Z = nodes.at(-1), L = Math.hypot(Z.x - A.x, Z.z - A.z), off = beside ? ((Z.x - A.x) * (beside.z - A.z) - (Z.z - A.z) * (beside.x - A.x)) / L : 0;
  const across = [-gauge / 2, gauge / 2, ...(beside ? [off - gauge / 2, off + gauge / 2] : [])];
  for (let i = 1, tries = 0; i < nodes.length && tries < 400; i++) {
    const a = nodes[i - 1], b = nodes[i], dx = b.x - a.x, dz = b.z - a.z, span = Math.hypot(dx, dz), n = Math.ceil(span / 2);
    let worst = CLEAR, at = null;
    for (let k = 1; k < n; k++) {
      const t = k / n, d = t * span;
      if ((a.kind === 'station' && d < TOWER_APART) || (b.kind === 'station' && span - d < TOWER_APART)) continue; // (the ropes come down to the wheel)
      const x = a.x + dx * t, z = a.z + dz * t, y = a.y + (b.y - a.y) * t - 4 * sag * span * t * (1 - t);
      const g = Math.max(...across.map((o) => groundHeight(x - (dz / span) * o, z + (dx / span) * o)));
      if (Number.isFinite(g) && Math.abs(g - y) < 40 && y - g < worst) { worst = y - g; at = { x, z, d }; }
    }
    if (!at) continue;
    tries++;
    // (where the towers are known to stand, none is added: the nearer one is taller)
    const known = a.known || b.known, reach = known ? Infinity : TOWER_APART, aNear = at.d < reach && a.kind === 'pylon', bNear = span - at.d < reach && b.kind === 'pylon';
    const near = aNear && (!bNear || at.d < span / 2) ? a : bNear ? b : null;
    if (near) { near.y += known ? 0.25 : CLEAR - worst + 0.1; i = Math.max(0, i - 2); continue; }
    const g = groundHeight(at.x, at.z);
    nodes.splice(i, 0, { x: at.x, z: at.z, ground: g, y: g + PYLONS.tbar.h, kind: 'pylon' });
    i--;
  }
}
/** { gauge, nodes: [{ x, z, y, ground, kind }], ends: the chair lifts' two stations } */
function buildLine(r, supports, defaults, shared) {
  const nodes = supports.map((s) => ({ ...s })), type = pylonType(r), gauge = r.kind === 'chair_lift' ? PYLONS[type].gauge : defaults.gauge, ends = [];
  if (isTbar(r)) {
    // a pylon every hundred metres or so where the map shows a long span with none
    const out = [nodes[0]];
    for (let i = 1; i < nodes.length; i++) {
      const a = nodes[i - 1], b = nodes[i], span = Math.hypot(b.x - a.x, b.z - a.z), n = span > 150 && !nodes[1].known && r.kind === 't-bar' ? Math.ceil(span / 105) : 1;
      for (let k = 1; k < n; k++) {
        const t = k / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, g = groundHeight(x, z);
        if (Number.isFinite(g) && g > a.ground - 30 && g < b.ground + 30) out.push({ x, z, ground: g, y: g + PYLONS.tbar.h, kind: 'pylon' });
      }
      out.push(b);
    }
    keepClear(out, defaults, gauge);
    return { gauge, type, nodes: out, ends };
  }
  // (the Güggel's short line: no tower where one is mapped on the station itself)
  if (r.kind !== 'chair_lift') return { gauge, type, ends, nodes: nodes.filter((s, i) => !i || i === nodes.length - 1 || [nodes[0], nodes.at(-1)].every((e) => Math.hypot(e.x - s.x, e.z - s.z) > 15)) };
  const open = stationStyle(r) === 'schatz';
  for (const [i, j] of [[0, 1], [nodes.length - 1, nodes.length - 2]]) {
    const a = nodes[i], b = nodes[j], dx = b.x - a.x, dz = b.z - a.z, span = Math.hypot(dx, dz) || 1, ux = dx / span, uz = dz / span;
    // (where two lifts meet, their wheels stand back to back)
    const off = shared(a) ? gauge / 2 + 1.7 : 0;
    if (off) { a.x += ux * off; a.z += uz * off; a.ground = heightAt(a.x, a.z, a.ground); }
    a.y = a.ground + STATION_H;
    const L = open ? 2.6 : Math.max(8, Math.min(gauge > 5.5 ? 14 : 12.5, span - off - 5.5)), out = L + 0.6;
    const mouth = { x: a.x + ux * out, z: a.z + uz * out, y: a.y, ground: heightAt(a.x + ux * out, a.z + uz * out, a.ground), kind: 'mouth' };
    // the first pylon stands lower where it is close: the rope climbs no steeper than chairs hang clear
    const run = Math.max(1, span - off - out);
    b.y = Math.max(mouth.y - run * 0.5, Math.min(mouth.y + run * 0.42, b.y));
    ends.push({ x: a.x, z: a.z, ground: a.ground, yaw: Math.atan2(ux, uz), L, valley: i === 0, mouth });
  }
  nodes.splice(1, 0, ends[0].mouth);
  nodes.splice(nodes.length - 1, 0, ends[1].mouth);
  return { gauge, type, nodes, ends };
}
// Two T-bars side by side, the Juonli's and the Nüllisch's: the second line's pylons beside the first one's, at one height,
// under one portal
const TWIN = { 'Juonli II': 'Juonli I', 'Nüllisch II': 'Nüllisch I' };
function pairUp(first, second) {
  const A = second[0], B = second[second.length - 1], l = Math.hypot(B.x - A.x, B.z - A.z), ux = (B.x - A.x) / l, uz = (B.z - A.z) / l;
  const mates = first.filter((s) => s.kind === 'pylon').map((s) => {
    const d = (s.x - A.x) * ux + (s.z - A.z) * uz, x = A.x + ux * d, z = A.z + uz * d, g = groundHeight(x, z), y = Math.max(s.y, g + PYLONS.portal.h);
    s.y = y; s.twin = { x, z };
    return { x, z, y, ground: g, kind: 'pylon', bare: true };
  });
  return [A, ...mates, B];
}
// The rope between two supports: a parabola sagging `sag` of the span, sampled every ~8 m, `offset` to the right of the line
function ropeLine(nodes, offset, sag, from = 0) {
  const pts = [], step = PHONE ? 14 : 8;
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[i - 1], b = nodes[i], span = Math.hypot(b.x - a.x, b.z - a.z), s = a.kind === 'mouth' && i === nodes.length - 1 || b.kind === 'mouth' && i === 1 ? 0 : sag;
    const dx = (b.x - a.x) / (span || 1), dz = (b.z - a.z) / (span || 1), n = Math.max(2, Math.ceil(span / step));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) {
      const t = k / n;
      pts.push({ x: a.x + (b.x - a.x) * t - dz * offset, y: a.y + (b.y - a.y) * t - 4 * s * span * t * (1 - t) + from, z: a.z + (b.z - a.z) * t + dx * offset });
    }
  }
  return polyline(pts);
}

// The loop: up the right rope, round the top wheel, down the left one, round the valley's. place(s, out) by its length;
// `slow` (m/s through the stations, over `zone` m before and after the wheel): warp(t) turns the clock (metres at full speed)
// into the place on it
function makeLoop(right, left, nodes, gauge, speed, slow, zone) {
  const R = gauge / 2, arc = Math.PI * R, total = right.len + left.len + 2 * arc;
  const dir = (a, b) => { const l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: (b.x - a.x) / l, z: (b.z - a.z) / l }; };
  const n = nodes.length, d1 = dir(nodes[n - 2], nodes[n - 1]), d0 = dir(nodes[0], nodes[1]);
  const wheels = [{ c: nodes[n - 1], u: d1, r: { x: -d1.z, z: d1.x } }, { c: nodes[0], u: { x: -d0.x, z: -d0.z }, r: { x: d0.z, z: -d0.x } }];
  const turn = ({ c, u, r }, s, out) => {
    const q = s / R, co = Math.cos(q), si = Math.sin(q);
    out.x = c.x + (r.x * co + u.x * si) * R; out.y = c.y; out.z = c.z + (r.z * co + u.z * si) * R;
    out.dx = -r.x * si + u.x * co; out.dy = 0; out.dz = -r.z * si + u.z * co;
    out.end = 0;
    return out;
  };
  const place = (s, out) => {
    out.down = false;
    if (s < right.len) { at(right, s, out); out.end = Math.min(s, right.len - s); return out; }
    s -= right.len;
    if (s < arc) return turn(wheels[0], s, out);
    s -= arc; out.down = true;
    if (s < left.len) { at(left, left.len - s, out); out.dx = -out.dx; out.dy = -out.dy; out.dz = -out.dz; out.end = Math.min(s, left.len - s); return out; }
    return turn(wheels[1], Math.min(arc, s - left.len), out);
  };
  const parts = { up: right.len, down: left.len, arc }; // (the loop's stretches in the order it goes: up, the top wheel, down, the valley's)
  if (!slow) return { len: total, place, warp: (t) => t, parts };
  const Z = Math.min(zone, right.len / 3), pieces = [];
  let s = 0, t = 0;
  const go = (len, v0, v1) => { const dur = (2 * len) / (v0 + v1); pieces.push({ t, s, v: v0, a: (v1 - v0) / dur }); s += len; t += dur; };
  for (const rope of [right, left]) { go(Z, slow, speed); go(rope.len - 2 * Z, speed, speed); go(Z, speed, slow); go(arc, slow, slow); }
  const len = t * speed;
  const warp = (m) => { const T = m / speed; let i = pieces.length - 1; while (i && pieces[i].t > T) i--; const p = pieces[i], q = T - p.t; return p.s + p.v * q + 0.5 * p.a * q * q; };
  return { len, place, warp, parts };
}

// The circulating lifts' handles (r.id -> { clock { t, speed, kick }, count, spacing, loopLen, place(s, out) on the up rope, where(t, out)
// on the loop by the clock }):
// js/missions-tbar.js drives the T-bar's clock (`worked`: it has its own riders) so that the bar in its game is the bar on the rope. For the player who rides
// along (js/lift-rides.js): `parts` the loop's stretches, `clockAt(s)` the clock's reading for a place on it, `entry(k)` the
// vehicle as it is drawn (px, py, pz, yaw, pitch; `taken`: nobody else gets on), `ends` a chair lift's two wheels, `running()`,
// and clock.boost: so many times as fast for whoever holds the key (clock.speed stays: `stored` below compares it).
export const LIFT_CONTROLS = new Map();
// The tramways' shuttles (r.id -> run: `s` along the right rope from the valley, `held`: tools/changelog-shots.mjs; `entry(0 | 1)`
// the cabin on the right rope, on the left one (`cars` 1: there is none), `drop` its floor under the rope, `running()`, `boost` as above)
export const TRAM_CONTROLS = new Map();

// --- The ropes ------------------------------------------------------------------------------------------------------------------
// Ribbons that face the camera, as wide as the rope but never narrower than a pixel: what a pixel is too wide for goes
// into the opacity, so that they neither flicker nor stand as hard black strokes far off.
export function buildRopes(group, ropes) {
  let n = 0, segs = 0;
  for (const { line } of ropes) { n += line.pts.length; segs += line.pts.length - 1; }
  const pos = new Float32Array(n * 6), along = new Int16Array(n * 8), index = n * 2 > 65535 ? new Uint32Array(segs * 6) : new Uint16Array(segs * 6);
  let v = 0, f = 0;
  for (const { line: { pts }, radius } of ropes) pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1;
    for (const e of [-1, 1]) {
      pos.set([p.x, p.y, p.z], v * 3);
      along.set([((b.x - a.x) / l) * 32767, ((b.y - a.y) / l) * 32767, ((b.z - a.z) / l) * 32767, e * (radius / 0.05) * 32767], v * 4);
      v++;
    }
    if (i) { const k = v - 4; index.set([k, k + 1, k + 3, k, k + 3, k + 2], f); f += 6; }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('along', new THREE.BufferAttribute(along, 4, true));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.name = 'Ropeway ropes';
  const p = attribute('position', 'vec3'), a = attribute('along', 'vec4'), to = cameraPosition.sub(p), dist = to.length();
  const real = a.w.abs().mul(0.05), pixel = dist.mul(1.15).div(cameraProjectionMatrix.element(1).y.abs().mul(screenSize.y)), half = real.max(pixel);
  m.positionNode = p.add(a.xyz.cross(to).normalize().mul(half).mul(a.w.sign()));
  const share = varying(real.div(half)), far = varying(dist);
  m.opacityNode = share.pow(0.62).mul(float(1).sub(smoothstep(900, 3200, far)));
  m.colorNode = mix(vec3(0.075, 0.08, 0.088), vec3(0.012, 0.014, 0.018), nightGlow());
  // Their shadow on the snow: the same ribbon turned to the sun, no narrower than the shadow map can hold (its texel, by the
  // shadow camera's own frame); where that would be a beam, from the air, there is none
  const texel = float(2 / (QUALITY.shadowMapSize || 3072)).div(cameraProjectionMatrix.element(0).x.abs());
  const shade = real.max(texel.mul(0.5)).mul(step(texel, 0.2));
  m.castShadowPositionNode = p.add(a.xyz.cross(cameraWorldMatrix.element(2).xyz).normalize().mul(shade).mul(a.w.sign()));
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'Ropeway ropes';
  mesh.renderOrder = 2.8; // (after the pistes, the Loipen and the road paint, see-through as it is: they do not know that a rope hangs over them and would paint it out)
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  group.add(mesh);
}

// --- The pools of the near shapes -------------------------------------------------------------------------------------------------
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const BELOW = new THREE.Matrix4().makeTranslation(0, -2000, 0);
function makePool(group, name, geometry, material, max, posed) {
  if (posed) geometry.setAttribute('pose', new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage));
  const mesh = new THREE.InstancedMesh(geometry, material, max);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.name = name;
  mesh.frustumCulled = false; // (what is round the camera: one batch)
  mesh.castShadow = mesh.receiveShadow = true;
  // (one far below the map until the first update: the loading screen compiles the pipelines with it)
  mesh.setMatrixAt(0, BELOW);
  mesh.count = 1;
  group.add(mesh);
  return { mesh, max, near: [] };
}
function showPool({ mesh }, n) {
  mesh.count = n;
  mesh.visible = n > 0;
  if (!n) return;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.geometry.attributes.pose) mesh.geometry.attributes.pose.needsUpdate = true;
}

// Where a chair or a T-bar lets go of its riders: LIFT_CONTROLS' `letGo` { x, z, dx, dz (the way on), on: m straight ahead, out of the
// next one's way } (tools/build-lift-exits.mjs looks for the ways onto the runs from there)
const UP_AT = 2.5; // m before a chair lift's wheel, where one stands up
function letGo(r, line, s, on) {
  const p = at(line, s, {}), l = Math.hypot(p.dx, p.dz) || 1;
  LIFT_CONTROLS.get(r.id).letGo = { x: p.x, z: p.z, dx: p.dx / l, dz: p.dz / l, on };
}

export function buildRopeways(group, { supportsOf, gaugeOf, sags, terminals, ropes: more = [], covers: liftCovers = [] }) {
  const ropes = [...more], pylons = [], movers = [], stations = [], colliders = [];
  const farOf = new Map(), pools = new Map(), lanes = []; // (`lanes`: where the vehicles pass, js/lift-clearance.js)
  const pool = (id, near) => { if (!pools.has(id)) pools.set(id, makePool(group, `Lifts near ${id}`, near().geometry(), liftMaterial({ glass: true, poses: true }), NEAR_MAX, true)); return pools.get(id); };
  const far = (id, build) => { if (!farOf.has(id)) farOf.set(id, build().plain()); return farOf.get(id); };
  const sets = [];
  const junctions = BERGBAHNEN.ropeways.filter((r) => r.kind === 'chair_lift').flatMap((r) => [r.supports[0], r.supports.at(-1)].map((s) => ({ r, s })));
  const probe = {};
  const covers = new Set(liftCovers), walls = (DAVOS_DATA.buildings || []).filter((b) => !covers.has(b.id) && junctions.some(({ s }) => Math.hypot(b.ring[0] - s.x, b.ring[1] - s.z) < 60));
  const feet = BERGBAHNEN.ropeways.filter(isTbar).map((r) => r.supports[0]), houses = (DAVOS_DATA.buildings || []).filter((b) => feet.some((s) => Math.hypot(b.ring[0] - s.x, b.ring[1] - s.z) < 60)); // (round the T-bars' queues)
  const built = new Map(), named = (n) => BERGBAHNEN.ropeways.find((r) => r.name === n);
  for (const [b, a] of Object.entries(TWIN)) {
    const first = named(a), second = named(b);
    if (!first || !second) continue;
    const lines = [first, second].map((r) => buildLine(r, supportsOf(r), { gauge: gaugeOf(r), sag: sags[r.kind] || 0.02, beside: r === first ? supportsOf(second)[0] : null }, () => false));
    lines[1].nodes = pairUp(lines[0].nodes, lines[1].nodes);
    built.set(first, lines[0]); built.set(second, lines[1]);
  }
  for (const r of BERGBAHNEN.ropeways) {
    const sag = sags[r.kind] || 0.02, meets = (a) => junctions.some((o) => o.r !== r && Math.hypot(o.s.x - a.x, o.s.z - a.z) < 3);
    // (the first of twins needs the second's pylons before its rope is drawn: both lines are built by then)
    const line = built.get(r) || buildLine(r, supportsOf(r), { gauge: gaugeOf(r), sag }, meets), { nodes, gauge, type } = line, half = gauge / 2;
    const right = ropeLine(nodes, half, sag), left = ropeLine(nodes, -half, sag), tram = r.kind === 'cable_car', solo = tram && !gauge; // (solo: one cabin to and fro on its own ropes)
    const sphere = linesSphere([right, left], 12); // (the cabins hang up to ~10 m below the rope)
    for (const e of solo ? [1] : [-1, 1]) {
      const l = e < 0 ? left : right;
      if (!tram) { ropes.push({ line: l, radius: isTbar(r) ? 0.011 : 0.023 }); continue; }
      // (two track ropes a cabin, the haul rope under them)
      for (const o of PHONE ? [0] : [-0.35, 0.35]) ropes.push({ line: PHONE ? l : ropeLine(nodes, e * half + o, sag), radius: 0.026 });
      if (!PHONE) ropes.push({ line: ropeLine(nodes, e * half, sag * 1.12, -0.5), radius: 0.015 });
    }
    // the signal cables over the pylons' upper beams
    if (!PHONE && (r.kind === 'chair_lift' || r.kind === 'gondola')) {
      const over = nodes.filter((s) => s.kind === 'pylon').map((s) => ({ ...s, y: s.y + 1.45 }));
      if (over.length > 1) for (const e of [-1, 1]) ropes.push({ line: ropeLine(over, e * half * 0.92, sag * 0.8), radius: 0.009 });
    }
    {
      const chair = r.kind === 'chair_lift' ? CHAIR_STYLES[chairStyle(r)] : null, cabin = chair || isTbar(r) ? null : CABINS[cabinId(r)];
      lanes.push({ id: r.name || r.id, ropes: [right.pts, left.pts], half: chair ? chairWidth(chair.seats) / 2 : cabin ? (cabin.w || 2.1) / 2 : 1.3, drop: chair ? 4.4 : cabin ? cabinDropOf(cabinId(r)) : Infinity, feet: nodes.filter((s) => s.kind === 'pylon') });
    }
    // The pylons, their rollers along the rope as it comes in and goes out
    nodes.forEach((s, i) => {
      if (s.kind === 'station' || s.kind === 'mouth' || !i || i === nodes.length - 1) return;
      const a = nodes[i - 1], b = nodes[i + 1], q = (o, w) => { const l = Math.hypot(o.x - s.x, o.z - s.z) || 1; return (o.y - s.y) / l - 4 * w * sag; };
      const up = q(b, 1), down = q(a, 1); // (the slopes the ropes leave with, up and down the line)
      // (`bare`: only the rollers, under the twin line's portal)
      const t = s.twin, yaw = Math.atan2(b.x - a.x, b.z - a.z);
      pylons.push({ x: s.x, y: s.y, z: s.z, yaw, mx: t ? (s.x + t.x) / 2 : s.x, mz: t ? (s.z + t.z) / 2 : s.z, wide: t ? Math.hypot(s.x - t.x, s.z - t.z) / PYLONS.portal.gauge : 1, type: s.bare ? null : tall(t ? 'portal' : type, s), half, number: pylons.filter((p) => p.r === r).length + 1, r, slopes: [up, down], hold: up + down > 0, small: gauge < 3, tram });
    });
    // The chair lifts' stations
    for (const e of line.ends) {
      const cos = Math.cos(e.yaw), sin = Math.sin(e.yaw), ground = (x, z) => heightAt(e.x + x * cos + z * sin, e.z - x * sin + z * cos, e.ground, trodHeight) - e.ground; // (on a path's bench: its tread)
      // (the hut on the side where the ground is more level, and none at the second of two stations back to back)
      const free = (x, z) => !walls.some((b) => inFlatRing(b.ring, e.x + x * cos + z * sin, e.z - x * sin + z * cos)), room = (x, z, a, b) => [[0, 0], [-a, -b], [a, -b], [-a, b], [a, b]].every(([p, q]) => free(x + p, z + q));
      const beside = (d) => Math.abs(ground(d * (half + 5), -half)) + (room(d * (half + 5), -half - 0.6, 2.2, 1.8) ? 0 : 50), second = meets(e.valley ? r.supports[0] : r.supports.at(-1)) && e.valley;
      const o = { G: gauge, L: e.L, seats: r.occupancy || 2, valley: e.valley, ground, hut: second || Math.min(beside(1), beside(-1)) > 40 ? 0 : beside(1) <= beside(-1) ? 1 : -1 };
      const hall = r.id === MEIERHOF.lift && e.valley; // (the hall for the chairs beside it, the control room in it)
      if (hall) { o.hut = 0; const at = MEIERHOF.origin; stations.push({ x: at.x, y: at.y, z: at.z, yaw: at.yaw, kit: chairHall }); }
      o.gates = e.valley && [-1, 1].every((d) => room(d * half * 0.6, -half - 5, half * 0.6, 1.5)); // (none where a house stands)
      stations.push({ x: e.x, y: e.ground, z: e.z, yaw: e.yaw, kit: (near) => chairStation(stationStyle(r), { ...o, near }) });
      for (const [x, z, hx, hz, h] of stationBoxes(stationStyle(r), o)) {
        const cx = e.x + x * cos + z * sin, cz = e.z - x * sin + z * cos, ex = Math.abs(cos) * hx + Math.abs(sin) * hz, ez = Math.abs(sin) * hx + Math.abs(cos) * hz, y = e.ground + ground(x, z);
        colliders.push({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y - 1, minY: y - 1, maxY: y + h, obb: { cx, cz, hx, hz, cs: cos, sn: -sin } });
      }
    }
    for (const t of terminals) if (t.r === r) { t.next = t.valley ? nodes[1] : nodes[nodes.length - 2]; t.node = t.valley ? nodes[0] : nodes[nodes.length - 1]; }
    // The vehicles
    const entries = [];
    if (tram) {
      const v = r.duration ? Math.min(12, r.length / (r.duration * 60)) : 8, run = shuttle(right.len, v, 0.5, 40);
      TRAM_CONTROLS.set(r.id, run);
      // (after the last way down they stay in the stations: js/lift-hours.js)
      const step = (dt) => { if (run.v === 0 && !run.ridden && (run.s === 0 || run.s === run.len) && !liftOpen(r.id)) return; for (let n = run.boost || 1; n > 0; n--) run.update(dt); };
      if (allYear(r)) movers.push({ update: step });
      else movers.push({ update(dt) { if (isWinter()) return step(dt); run.s = 0; run.v = run.a = 0; run.dir = 1; } });
      // (the arm on the outside of both lanes: the second cabin hangs the other way round)
      for (const [l, s, sgn] of [[right, () => run.s, 1], [left, () => left.len - run.s, -1]].slice(0, solo ? 1 : 2)) entries.push({ place: (out) => { at(l, s(), out); out.end = 99; if (sgn < 0) { out.dx = -out.dx; out.dz = -out.dz; } return out; }, grade: () => sgn * chordGrade(l, s()), sway: () => run.a, phase: movers.length * 2 + entries.length, number: entries.length + (/Sektion 2/.test(r.name) ? 3 : 1) });
      const id = cabinId(r);
      Object.assign(run, { cars: entries.length, entry: (k) => entries[k], drop: cabinDropOf(id), running: () => allYear(r) || isWinter() });
      sets.push(farSet(group, far(id, () => cabinKit(id, false)), vehicleMaterial(), entries, sphere, pool(id, () => cabinKit(id))));
      continue;
    }
    // Circulating: vehicles evenly spaced round the loop (up on the right, down on the left)
    const speed = LIFT_SPEED(r), occ = r.occupancy || (r.kind === 'gondola' ? 8 : 2), cap = r.capacity || 1000, zone = line.ends[0] ? line.ends[0].L + 0.6 : 12;
    const loop = makeLoop(right, left, nodes, gauge, speed, detachable(r) ? DETACH[r.kind] : 0, zone);
    let spacing = Math.max(12, (speed * 3600 * occ) / cap);
    const count = Math.min(400, Math.floor(loop.len / spacing));
    if (!isTbar(r)) spacing = loop.len / count; // (no gap where the loop closes; the T-bars' is what js/missions-data-resort.js reckons with)
    const clock = { t: Math.random() * loop.len, speed, kick: null };
    // (outside its hours it stands, once the last ones are off: js/lift-hours.js)
    movers.push({ update: (dt) => { if (!liftOpen(r.id) && !entries.some((en) => en.taken || en.riders > 0)) return; clock.t = (clock.t + clock.speed * dt * (clock.boost || 1)) % loop.len; } });
    LIFT_CONTROLS.set(r.id, {
      clock, count, spacing, nodes, loopLen: loop.len, place: (s, out) => at(right, s, out), where: (t, out) => loop.place(loop.warp(t % loop.len), out),
      parts: loop.parts, ends: line.ends, gauge, seats: r.kind === 'chair_lift' ? CHAIR_STYLES[chairStyle(r)].seats : 0, drop: r.kind === 'chair_lift' ? -SEAT.y : GONDOLA_DROP,
      clockAt(s) { let a = 0, b = loop.len; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (loop.warp(m) < s) a = m; else b = m; } return b; },
      entry: (k) => entries[k], running: () => allYear(r) || isWinter()
    });
    for (let k = 0; k < count; k++) entries.push({ place: (out) => loop.place(loop.warp((clock.t + k * spacing) % loop.len), out), kick: () => (clock.kick?.index === k ? clock.kick.value : 0), number: k + 1 });
    const id = r.kind === 'chair_lift' ? chairStyle(r) : isTbar(r) ? 'tbar' : cabinId(r);
    const kit = (near) => (r.kind === 'chair_lift' ? chairKit(id, near) : isTbar(r) ? tbarKit(near) : cabinKit(id, near));
    const set = farSet(group, far(id, () => kit(false)), vehicleMaterial(), entries, sphere, pool(id, () => kit(true)), zone);
    set.mesh.castShadow = !isTbar(r);
    if (r.kind === 'chair_lift') set.seats = CHAIR_STYLES[id].seats;
    if (r.kind === 'chair_lift') letGo(r, right, right.len - UP_AT, UP_AT + gauge / 2 + 2.5);
    if (isTbar(r)) { set.out = pool('tbar out', () => tbarKit(true, true)); set.tow = towLine(r, { up: right.len, len: loop.len, spacing, at: (s, out) => at(right, s, out), clock }, (x, z) => !houses.some((b) => inFlatRing(b.ring, x, z))); if (set.tow) { LIFT_CONTROLS.get(r.id).tow = set.tow; letGo(r, right, set.tow.off - LEAD, 4); } }
    set.id = r.id;
    if (!allYear(r)) set.stored = () => !isWinter() && clock.speed === speed; // (unless a mission has taken the lift over: js/missions-resort.js)
    sets.push(set);
  }
  buildRopes(group, ropes);
  for (const t of terminals) {
    const place = terminalKit(t);
    if (place) stations.push(place);
  }
  const updateStations = buildStations(group, stations), updatePylons = buildPylons(group, pylons);
  const riders = makePool(group, 'Lift riders', riderKit().geometry(), liftMaterial({ poses: true }), PHONE ? 16 : 60, true);
  const plainPool = (name, kit, n, posed) => makePool(group, name, kit.geometry(), liftMaterial(posed ? { poses: true } : {}), PHONE ? Math.ceil(n / 3) : n, posed);
  const tows = { bars: plainPool('T-bars out', tbarBarKit(!PHONE), 36, false), cords: plainPool('T-bar cords', tbarCordKit(), 36, false), left: plainPool('T-bar riders left', towedKit(1), 30, true), right: plainPool('T-bar riders right', towedKit(-1), 30, true) };
  const crowd = { share: 1, anew: true }, moved = updateVehicles(sets, pools, riders, probe, crowd, tows);
  const update = (dt, focus = null) => {
    for (const run of movers) run.update(dt);
    moved(dt, focus);
    if (focus) { updatePylons(focus); updateStations(focus); }
  };
  /** How many of the day's skiers are out (js/day-cycle.js skiersOut, 0 .. 1): each chair is filled by it as it leaves the
   *  valley, so that the evening's last ones finish their ride. `anew`: the clock has jumped, all of them at once */
  const setSkiers = (share, anew = false) => { crowd.share = share; crowd.anew ||= anew; };
  /** `fn(lift id, { number, side (m to the right of the seat's middle), speed })` as somebody gets off at the top within LEAVE_WITHIN of
   *  the camera (js/winter-sports.js: the skier who rides on down the run); it gives back whether it has taken them */
  const onLeave = (fn) => { crowd.leave = fn; };
  /** Takes the trees out of `sites` that stand in a lift's way; how many by lift */
  const clearTrees = (sites) => clearLanes(sites, lanes, (x, z) => { const g = groundHeight(x, z); return Number.isFinite(g) ? g : -1e4; });
  return { update, colliders, setSkiers, onLeave, clearTrees };
}

function farSet(group, geometry, material, entries, sphere, near, zone = 0) {
  const mesh = new THREE.InstancedMesh(geometry, material, entries.length);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.castShadow = true;
  mesh.boundingSphere = sphere;
  mesh.name = 'Lift vehicles';
  if (firstOf.has(geometry)) mesh.userData.sharesPipelineWith = firstOf.get(geometry); else firstOf.set(geometry, mesh);
  group.add(mesh);
  return { mesh, entries, near, zone };
}
const firstOf = new Map();

// Every cabin and chair of the valley is placed along its rope: the biggest item of a frame's JavaScript when all of them
// moved every frame. Those within NEAR_UPDATE of `focus` (the camera) do; the others every fourth frame, a quarter of them
// at a time: a chair a kilometre off moves well under half a metre in between.
const NEAR_UPDATE = 900, LEAVE_WITHIN = 500;
// The ropes' slope (rad) under a tramway's carriage of eight pairs of wheels: between its two ends, so that it tips over a
// pylon's saddle little by little
const CARRIAGE = 1.8, _back = {}, _ahead = {};
function chordGrade(line, s) {
  at(line, s - CARRIAGE, _back); at(line, s + CARRIAGE, _ahead);
  return Math.atan2(_ahead.y - _back.y, Math.hypot(_ahead.x - _back.x, _ahead.z - _back.z) || 1e-6);
}
/** ... and under the short grip of a chair or a cabin on the loop, which follows the rope with a little delay */
function gripGrade(en, dt, tick) {
  if (en.grade) return en.grade();
  const fresh = en.gripAt === undefined || tick - en.gripAt > 4;
  en.grip = fresh ? en.climb : en.grip + (en.climb - en.grip) * (1 - Math.exp(-dt / 0.12));
  en.gripAt = tick;
  return en.grip;
}
function updateVehicles(sets, pools, riders, probe, crowd, tows) {
  const barAt = new THREE.Matrix4(), cordAt = new THREE.Matrix4(), towed = { bars: 0, sides: [0, 0] };
  const m = new THREE.Matrix4(), chair = new THREE.Matrix4(), seat = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), pos = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  let time = 0, tick = 0;
  return (dt, focus) => {
    time += dt;
    const anew = crowd.anew, all = !focus || tick < 4 || anew, turn = tick++ & 3;
    for (const p of pools.values()) p.near.length = 0;
    towed.bars = towed.sides[0] = towed.sides[1] = 0;
    for (const set of sets) {
      const { mesh, entries, near, zone } = set;
      if (set.stored) { mesh.visible = !set.stored(); if (!mesh.visible) continue; }
      let moved = false;
      for (let i = 0; i < entries.length; i++) {
        const en = entries[i];
        if (!all && !en.taken && (i & 3) !== turn && Math.abs(en.px - focus.x) + Math.abs(en.pz - focus.z) > NEAR_UPDATE) continue;
        moved = true;
        en.place(probe);
        en.px = probe.x; en.py = probe.y; en.pz = probe.z;
        // Hanging plumb, turned along the rope; a tramway cabin swings with its acceleration, the others gently on the line
        const free = zone ? Math.max(0, Math.min(1, (probe.end - zone) / 12)) : 1;
        const swing = en.sway ? Math.max(-0.08, Math.min(0.08, en.sway() * 0.06)) + Math.sin(time * 0.9 + en.phase) * 0.006 : Math.sin(time * 1.3 + i * 1.7) * 0.02 * free;
        en.yaw = Math.atan2(probe.dx, probe.dz); en.pitch = swing + (en.kick?.() || 0); en.climb = Math.atan2(probe.dy, Math.hypot(probe.dx, probe.dz)); en.open = zone ? 1 - Math.max(0, Math.min(1, (probe.end - zone * 0.8) / 14)) : 0;
        const up = !probe.down && probe.end > 2.5;
        const leaves = set.seats && en.up && !up && !anew && !en.taken ? en.riders : 0;
        if (set.seats && (up !== en.up || anew)) en.riders = up ? boarding(en, set) : 0;
        en.up = up;
        const d = near && focus ? Math.hypot(en.px - focus.x, en.py - focus.y, en.pz - focus.z) : Infinity;
        if (leaves && d < LEAVE_WITHIN) for (let k = 0, from = firstSeat(en, set, leaves); k < leaves; k++) crowd.leave?.(set.id, { number: riderNumber(en, k), side: ((set.seats - 1) / 2 - from - k) * 0.5, speed: 1.2 });
        if (set.tow && !set.tow.clock.worked) ride(set, en, i, d, anew);
        if (d < NEAR) { en.d = d; en.set = set; en.i = i; (en.bar ? set.out : near).near.push(en); if (en.bar) en.pitch = en.bar.tilt || 0; }
        e.set(en.pitch, en.yaw, 0);
        mesh.setMatrixAt(i, m.compose(pos.set(en.px, en.py, en.pz), q.setFromEuler(e), one));
      }
      if (moved) mesh.instanceMatrix.needsUpdate = true;
    }
    crowd.anew = false;
    if (!focus) return;
    let aboard = 0;
    // The nearest of each kind in full, the farthest first: their panes are blended over what stands behind
    for (const p of pools.values()) {
      const list = p.near, { mesh } = p, pose = mesh.geometry.attributes.pose;
      list.sort((a, b) => a.d - b.d);
      const n = Math.min(list.length, p.max);
      for (let k = 0; k < n; k++) {
        const en = list[n - 1 - k];
        e.set(en.pitch, en.yaw, 0);
        mesh.setMatrixAt(k, chair.compose(pos.set(en.px, en.py, en.pz), q.setFromEuler(e), one));
        if (en.bar) hang(en, chair); else if (en.riders && en.set.seats && !en.taken) aboard = seatRiders(en, chair, aboard);
        pose.setXYZW(k, Math.cos(en.yaw), Math.sin(en.yaw), en.open * en.open * (3 - 2 * en.open), numberAndTilt(en.number, gripGrade(en, dt, tick) + en.pitch)); // (en.pitch: nose down)
        en.set.mesh.setMatrixAt(en.i, HIDDEN);
      }
      showPool(p, n);
    }
    showPool(riders, aboard);
    showPool(tows.bars, towed.bars); showPool(tows.cords, towed.bars); showPool(tows.left, towed.sides[0]); showPool(tows.right, towed.sides[1]);
  };
  // The T-bars' ordinary traffic (js/lift-tows.js): who rides is settled on the way down, out of sight
  function ride(set, en, i, d, anew) {
    const { tow } = set;
    const u = (tow.clock.t + i * tow.spacing) % tow.len;
    if (anew || (u > tow.up + 20 && u < tow.len - 5 * tow.spacing)) en.riders = isWinter() && liftOpen(set.id, 'valley') ? towParty(en, crowd.share, tow.quiet) : 0;
    if (en.taken) en.riders = -1; else if (en.riders < 0 && u < tow.off) en.riders = 0; // (the player's bar, wound in once they have let go of it)
    if (u < tow.off || u > tow.off + 24) en.away = false;
    else if (en.riders > 0 && !en.off && !anew && d < LEAVE_WITHIN) for (let k = 0; k < en.riders; k++) en.away = !!crowd.leave?.(set.id, { number: riderNumber(en, k), side: k ? APART : -APART, speed: tow.clock.speed }) || en.away;
    en.off = u >= tow.off && u <= tow.off + 24;
    if (d < NEAR + 20) towRide(tow, en, u, stand); else en.bar = null;
  }
  function stand(x, y, z, yaw, pitch, side, number) {
    const k = side > 0 ? 0 : 1, p = k ? tows.right : tows.left, n = towed.sides[k];
    if (n >= p.max) return;
    p.mesh.setMatrixAt(n, seat.compose(pos.set(x, y + 0.03, z), q.setFromEuler(e.set(pitch, yaw, 0)), one));
    p.mesh.geometry.attributes.pose.setXYZW(n, 1, 0, 0, number);
    towed.sides[k]++;
  }
  function hang(en, hanger) {
    if (towed.bars >= tows.bars.max) return;
    barMatrices(hanger, en.bar, barAt, cordAt);
    tows.bars.mesh.setMatrixAt(towed.bars, barAt); tows.cords.mesh.setMatrixAt(towed.bars++, cordAt);
  }
  // How many get on as a chair leaves the valley: a chair in two empty, the others with one to all their seats taken; early
  // and late in the day fewer chairs, at night and in summer nobody
  function boarding(en, set) {
    if (en.taken || !isWinter() || !liftOpen(set.id, 'valley') || (en.number * 0.7548777) % 1 >= crowd.share) return 0;
    const luck = luckOf(en, set);
    return luck < 0.42 ? 0 : 1 + Math.floor(((luck - 0.42) / 0.58) * set.seats);
  }
  function riderNumber(en, i) { return en.number * 7 + i * 3 + 1; } // (their clothes)
  function firstSeat(en, set, n) { return Math.floor((set.seats - n) * ((luckOf(en, set) * 7.3) % 1) + 0.5); }
  function luckOf(en, set) { return (en.number * 0.6180339 + set.entries.length * 0.37) % 1; }
  function seatRiders(en, chair, count) {
    const seats = en.set.seats, n = en.riders, pose = riders.mesh.geometry.attributes.pose, from = firstSeat(en, en.set, n);
    for (let i = 0; i < n && count < riders.max; i++, count++) {
      riders.mesh.setMatrixAt(count, seat.makeTranslation((from + i - (seats - 1) / 2) * 0.5, SEAT.y, SEAT.z).premultiply(chair));
      pose.setXYZW(count, 1, 0, 0, riderNumber(en, i));
    }
    return count;
  }
}

function buildPylons(group, pylons) {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), pos = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const set = (mesh, i, x, y, z, yaw, pitch = 0, wide = 1) => { e.set(pitch, yaw, 0); one.x = wide; mesh.setMatrixAt(i, m.compose(pos.set(x, y, z), q.setFromEuler(e), one)); };
  const mast = (mesh, i, p) => set(mesh, i, p.mx, p.y, p.mz, p.yaw, 0, p.wide);
  const types = new Map(), material = liftMaterial({ plates: true }), plain = liftMaterial();
  for (const p of pylons) {
    if (!types.has(p.type)) types.set(p.type, []);
    p.i = types.get(p.type).push(p) - 1;
  }
  const near = [], winterOnly = [];
  for (const [type, list] of types) {
    if (!type) { near.push({ pool: null, list }); continue; }
    const mesh = new THREE.InstancedMesh(pylonKit(type, false).plain(), vehicleMaterial(), list.length);
    list.forEach((p, i) => { mast(mesh, i, p); p.far = mesh; });
    mesh.name = 'Lift pylons';
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
    const kit = pylonKit(type), pool = makePool(group, `Pylons near ${type}`, kit.geometry(), material, PYLON_MAX, true);
    if (kit.solid < kit.index.length) winterOnly.push({ mesh: pool.mesh, solid: kit.solid });
    near.push({ pool, list });
  }
  // (the mats round the feet are a winter's thing)
  const mats = () => { for (const { mesh, solid } of winterOnly) mesh.geometry.setDrawRange(0, isWinter() ? Infinity : solid); };
  mats(); onSeasonChange(mats);
  const trains = {};
  for (const [id, hold, small] of [['support', false, false], ['hold', true, false], ['tbar', false, true], ['tbarHold', true, true]]) trains[id] = makePool(group, `Rollers ${id}`, trainKit(hold ? 'hold' : 'support', small).geometry(), plain, PYLON_MAX * 4, false);
  let last = null, shown = [];
  return (focus) => {
    if (last && Math.hypot(last.x - focus.x, last.y - focus.y, last.z - focus.z) < 8) return;
    last = { x: focus.x, y: focus.y, z: focus.z };
    for (const p of shown) mast(p.far, p.i, p);
    const touched = new Set(shown.map((p) => p.far));
    shown = [];
    const used = { support: 0, hold: 0, tbar: 0, tbarHold: 0 };
    for (const { pool, list } of near) {
      const close = [];
      for (const p of list) { p.d = Math.hypot(p.x - focus.x, p.y - 6 - focus.y, p.z - focus.z); if (p.d < PYLON_NEAR) close.push(p); }
      close.sort((a, b) => a.d - b.d);
      close.length = Math.min(close.length, PYLON_MAX);
      close.forEach((p, k) => {
        if (pool) {
          mast(pool.mesh, k, p);
          pool.mesh.geometry.attributes.pose.setXYZW(k, 1, 0, 0, p.number % 32);
          p.far.setMatrixAt(p.i, HIDDEN);
          touched.add(p.far); shown.push(p);
        }
        if (p.tram) return;
        const id = `${p.small ? 'tbar' : p.hold ? 'hold' : 'support'}${p.small && p.hold ? 'Hold' : ''}`, t = trains[id].mesh;
        for (const s of [-1, 1]) for (const [turned, slope] of [[0, p.slopes[0]], [Math.PI, p.slopes[1]]]) if (used[id] < trains[id].max) set(t, used[id]++, p.x + s * p.half * Math.cos(p.yaw), p.y, p.z - s * p.half * Math.sin(p.yaw), p.yaw + turned, -Math.atan(slope));
      });
      if (pool) showPool(pool, close.length);
    }
    for (const id of Object.keys(trains)) showPool(trains[id], used[id]);
    for (const mesh of touched) mesh.instanceMatrix.needsUpdate = true;
  };
}

// The stations: their far shapes merged by 1.5 km squares (all in one were drawn whenever any station of the valley was in
// view; the squares out of view are culled), the near ones built within reach of the camera, one a frame at most
function buildStations(group, stations) {
  const cells = new Map(), up = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (const s of stations) {
    const far = s.kit(false);
    if (!far.count) continue; // (only what stands in a hall of another module)
    const g = far.plain();
    if (s.own) {
      s.far = new THREE.Mesh(g, vehicleMaterial());
      s.far.position.set(s.x, s.y, s.z); s.far.rotation.y = s.yaw;
      s.far.name = 'Lift station far';
      s.far.castShadow = s.far.receiveShadow = true;
      group.add(s.far);
      continue;
    }
    g.applyMatrix4(m.compose(new THREE.Vector3(s.x, s.y, s.z), q.setFromAxisAngle(up, s.yaw), new THREE.Vector3(1, 1, 1)));
    const key = `${Math.floor(s.x / 1500)}/${Math.floor(s.z / 1500)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(g);
  }
  for (const list of cells.values()) {
    const mesh = new THREE.Mesh(mergeGeometries(list, false), vehicleMaterial());
    mesh.name = 'Lift terminals';
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    list.forEach((g) => g.dispose());
  }
  const material = liftMaterial({ stone: true });
  // (one far below the map, never in view: its pipeline is made with the others behind the loading screen, not when the
  // first station comes within reach)
  const spare = new THREE.Mesh(new Kit().box(1, 1, 1, 0, -2000, 0, STEEL.galv).geometry(), material);
  spare.castShadow = spare.receiveShadow = true;
  group.add(spare);
  const show = (s) => {
    s.mesh = new THREE.Mesh(s.kit(true).geometry(), material);
    s.mesh.name = 'Lift station near';
    s.mesh.position.set(s.x, s.y, s.z);
    s.mesh.rotation.y = s.yaw;
    s.mesh.castShadow = s.mesh.receiveShadow = true;
    s.mesh.userData.keepCpu = true;
    group.add(s.mesh);
    s.mesh.updateMatrixWorld(true);
    if (s.far) s.far.visible = false;
  };
  return (focus) => {
    let built = false;
    for (const s of stations) {
      const d = Math.hypot(s.x - focus.x, s.y - focus.y, s.z - focus.z);
      if (!s.mesh && !built && d < STATION_NEAR) { show(s); built = true; }
      else if (s.mesh && d > STATION_NEAR + 60) { s.mesh.removeFromParent(); s.mesh.geometry.dispose(); s.mesh = null; if (s.far) s.far.visible = true; }
    }
  };
}
