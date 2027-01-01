// js/grass.js — the grass round the camera in summer (the desktop, js/quality.js grassReach): blades that stand on the meadows,
// lawns and pastures, in the wind (js/flag-wave.js) and pressed down where somebody walks or drives. Close by the ground was a
// blurred photograph; the blades take their colour out of that very photograph (the light one, js/swissimage.js) or, in the
// settled ground, out of its ground cover, which also says where lawn, shrub and hard ground lie. Up to REACH m they thin out and
// sink into the ground of the same colour, so that nothing ends at an edge.
//
// Two layers: a thick one close by (NEAR), a thinner one of broader blades as far as the profile says (FAR). The ground round the
// camera is cut into a layer's cells; each shown cell has a slot of instances in the layer's one mesh (one draw). A cell is
// planted once, as it comes near, at most one a layer and frame (~0.3 ms), only its slot's part of the buffers is sent again.

import * as THREE from 'three/webgpu';
import {
  attribute, cameraPosition, float, floor, fract, mix, normalize, positionLocal, sin, smoothstep, step, transformNormalToView, uniform, varying, vec2, vec3
} from 'three/tsl';
import { LIVE, QUALITY } from './quality.js';
import { winter, ALPINE_TONE } from './season.js';
import { flagWind } from './flag-wave.js';
import { DAVOS_DATA } from './davos-geodata.js';
import { funicularCutAt, groundHeight, groundNormal, inOpening, meadowFloor, onMappedWater, openingsIn, streamAt, surfaceHeight } from './terrain.js';
import { standLift, yardsReady } from './drawn-ground.js';
import { railClearance } from './rail-clearance.js';
import { GROUND_SPORTS } from './ground-sports-data.js';
import { GOLF } from './golf-data.js';
import { pointInSurface, ringBounds } from './ground-geometry.js';
import { groundClassIndex, orthophotoIndex } from './swissimage.js';

/** `cell` m a side, `tufts` in it, `blades` a tuft, `wide`: half a blade's width at the root (m), `reach` m (FAR's: js/quality.js grassReach) */
export const NEAR = { name: 'near', cell: 3, tufts: 144, blades: 8, wide: 0.0055, reach: 15 }, FAR = { name: 'far', cell: 6, tufts: 210, blades: 5, wide: 0.0085, reach: 42 };
const HIGHEST = 45; // m over the ground up to which there is any grass to see
const LAWN = 0.085, MEADOW = 0.34; // m: how high it stands before the houses, out in the meadows

// --- What the photograph says of a place ------------------------------------------------------------------------------------------
// The tiles round the camera, small, as bytes in memory: { rgb, hard, detail } (sRGB; hard, detail only from the ground cover)
const SIDE = 288, KEPT = 6; // px a tile (2 m each), tiles kept
const tiles = new Map();
let indexes = null;
const readTile = async (url, w, h) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const bitmap = await createImageBitmap(await res.blob(), { resizeWidth: w, resizeHeight: h, resizeQuality: 'medium' });
  const ctx = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0); bitmap.close();
  return ctx.getImageData(0, 0, w, h).data;
};
async function loadTile(t, cover, tint) {
  if (!cover) return { ...t, size: SIDE, rgb: await readTile(new URL(`../data/swissimage/${t.f}`, import.meta.url), SIDE, SIDE), row: 0 };
  // (its picture holds the two fields and the colour one above the other: js/swissimage.js loadCover)
  const full = Math.round((cover.x1 - cover.x0) / cover.res), colour = Math.round((cover.x1 - cover.x0) / tint), k = (SIDE * 2) / full;
  const px = await readTile(new URL(`../data/ground-classes/${cover.f}`, import.meta.url), SIDE * 2, Math.round((2 * full + colour) * k));
  return { ...cover, size: SIDE * 2, cover: true, rgb: px, row: SIDE * 4, tint: colour * k };
}
function tileAt(x, z) {
  if (!indexes) return null;
  const { ortho, classes } = indexes, m = ortho.margin || 0;
  for (const t of tiles.values()) if (x >= t.x0 + m && x < t.x1 - m && z >= t.z0 + m && z < t.z1 - m) return t.ready ? t : null;
  const t = ortho.tiles.find((q) => x >= q.x0 + m && x < q.x1 - m && z >= q.z0 + m && z < q.z1 - m);
  if (!t) return undefined; // (beyond the map)
  const held = { x0: t.x0, x1: t.x1, z0: t.z0, z1: t.z1, ready: false };
  tiles.set(t.f, held);
  for (const [k, v] of tiles) { if (tiles.size <= KEPT) break; if (v.ready) tiles.delete(k); }
  loadTile(t, classes?.byChunk.get(`${t.i0}/${t.j0}`), classes?.tint)
    .then((r) => Object.assign(held, r, { ready: true }))
    .catch((error) => { console.warn('[grass]', t.f, error); Object.assign(held, { ready: true, rgb: null }); });
  return null;
}
const linear = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const WOODS = { r: 0.06, g: 0.088, b: 0.03, high: 0.4, thin: 0.22 }; // here and there a tuft between the trees
/**
 * What grows at a place by its photograph: { r, g, b (linear), high 0..1, thin: the share that stands } or null for none. `px`: the picture's bytes at it,
 * `hard` 0..1 and `detail` 0 shrub – 0.5 lawn – 1 earth where there is a ground cover (else undefined)
 */
export function growth(r8, g8, b8, hard, detail) {
  const r = linear(r8), g = linear(g8), b = linear(b8), lum = r * 0.2126 + g * 0.7152 + b * 0.0722;
  if (hard !== undefined) return hard > 0.36 || detail > 0.68 ? null : { r, g, b, high: Math.max(0, 1 - detail / 0.42) };
  // (out of town: green or straw-coloured and not grey; the woods' dark canopy has a floor of its own)
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b);
  if (lum < 0.05 || (lum < 0.13 && b > g)) return WOODS; // (js/season.js woodsFloor)
  if (lum > 0.5 || (hi - lo) / hi < 0.2 || g < r * 0.9 || b > g * 0.86) return null;
  return { r, g, b, high: 0.6 };
}
function photoAt(t, x, z) {
  if (!t.rgb) return null;
  const u = (x - t.x0) / (t.x1 - t.x0), v = (z - t.z0) / (t.z1 - t.z0), at = (row, size) => (row + Math.floor(v * size)) * t.size * 4 + Math.floor(u * size) * 4;
  if (!t.cover) { const i = at(0, t.size); return growth(t.rgb[i], t.rgb[i + 1], t.rgb[i + 2]); }
  const s = t.size, i = at(2 * s, t.tint), h = at(0, s), d = at(s, s);
  return growth(t.rgb[i], t.rgb[i + 1], t.rgb[i + 2], t.rgb[h] / 255, t.rgb[d] / 255);
}
const hardAt = (t, x, z) => {
  if (!t.cover || !t.rgb) return 0;
  const u = Math.max(0, Math.min(0.999, (x - t.x0) / (t.x1 - t.x0))), v = Math.max(0, Math.min(0.999, (z - t.z0) / (t.z1 - t.z0)));
  return t.rgb[Math.floor(v * t.size) * t.size * 4 + Math.floor(u * t.size) * 4] / 255;
};

// --- Where nothing may grow ---------------------------------------------------------------------------------------------------------
const boxed = (list) => list.map((s) => ({ s, box: ringBounds(s.ring) }));
let laid = null, onRails = null;
const ROUND = [[0, 0], [0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]];
/** Whether the ground is cut open at (x, z) or an arm's length from it (js/subways.js): there blades stood in the air, over the way and on its walls */
export const cutOpen = (x, z) => openingsIn(x - 0.5, x + 0.5, z - 0.5, z + 0.5).length > 0 && ROUND.some(([a, b]) => inOpening(x + a, z + b));
/** The height grass grows at, in a cutting to a way below on its banks (js/subways.js), and the ground's normal there */
export const growHeight = (x, z) => { const m = meadowFloor(x, z); return m === m ? m : groundHeight(x, z); };
function growNormal(x, z, n) {
  const y = meadowFloor(x, z);
  if (y !== y) return groundNormal(x, z, n);
  const d = 0.15, at = (a, b) => { const m = meadowFloor(x + a, z + b); return m === m ? m : y; }, nx = (at(-d, 0) - at(d, 0)) / (2 * d), nz = (at(0, -d) - at(0, d)) / (2 * d), L = Math.hypot(nx, 1, nz);
  n.x = nx / L; n.y = 1 / L; n.z = nz / L;
  return n;
}
/** Something laid on the ground at (x, z): a street, a yard, a path, the rails, a pitch, a green, a house, water */
function covered(x, z, y, inHouse) {
  onRails ??= railClearance(DAVOS_DATA.railways || []);
  laid ??= boxed([...GROUND_SPORTS.sites.flatMap((s) => s.surfaces), ...GOLF.areas.filter((a) => a.kind !== 'rough')]);
  const m = meadowFloor(x, z);
  if (m === m) return false;
  if (surfaceHeight(x, z) - y > 0.03 || standLift(x, z, y, false) > 0 || onRails(x, z, 0.6) || inHouse(x, z) || cutOpen(x, z) || funicularCutAt(x, z)) return true;
  if (x > 384 && x < 428 && z > -186 && z < -161) return true; // (the minigolf at the Waldhuus)
  if (onMappedWater(DAVOS_DATA.water, x, z)) return true;
  const s = streamAt(x, z);
  if (s && s.bank < 0.7) return true;
  for (const { s: a, box } of laid) if (x >= box[0] && x <= box[2] && z >= box[1] && z <= box[3] && pointInSurface(a, x, z)) return true;
  return false;
}

// --- The blades -----------------------------------------------------------------------------------------------------------------------
// A tuft of bent blades (5 corners each), and a flower's head: `position`: x, z m from the tuft's middle where the blade stands (its
// width in it), y 0..1 of its height; `aBlade`: x how far up (0..1), y the blade's own number (0..1), z 1 on the flower; `aLean`: which
// way it leans, in shares of its height
function tuftGeometry({ blades, wide, cell, tufts }) {
  const pos = [], blade = [], leans = [], index = [], rnd = (i) => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
  const spread = (cell / Math.sqrt(tufts)) * 0.62; // (as far as its neighbours: a sward, no rows of bunches)
  for (let b = 0; b < blades; b++) {
    const a = ((b + rnd(b) * 0.8) / blades) * Math.PI * 2, r = spread * Math.sqrt((b + 0.4) / blades), tall = 0.55 + rnd(b + 20) * 0.45, lean = 0.12 + rnd(b + 31) * 0.4, l = a + (rnd(b + 47) - 0.5) * 2.4;
    const face = rnd(b + 60) * Math.PI * 2, wx = Math.cos(face) * wide, wz = Math.sin(face) * wide, n = pos.length / 3;
    for (const [side, up] of [[-1, 0], [1, 0], [-0.75, 0.55], [0.75, 0.55], [0, 1]]) {
      pos.push(Math.cos(a * 2.4) * r + wx * side, up * tall, Math.sin(a * 2.4) * r + wz * side); blade.push(up, b / blades, 0); leans.push(Math.cos(l) * lean * up * up * tall, Math.sin(l) * lean * up * up * tall);
    }
    index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4);
  }
  const n = pos.length / 3, f = 0.0085;
  for (const [x, z] of [[f, 0], [0, f], [-f, 0], [0, -f]]) { pos.push(x, 1.02 + (x + z) * 2, z); blade.push(1, 0, 1); leans.push(0, 0); }
  index.push(n, n + 2, n + 1, n, n + 3, n + 2);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aBlade', new THREE.Float32BufferAttribute(blade, 3));
  g.setAttribute('aLean', new THREE.Float32BufferAttribute(leans, 2));
  g.setIndex(index);
  return g;
}
function grassMaterial(reach, tread) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
  m.name = 'Grass';
  // aPlace: x, y, z, its number 0..1; aLook: colour, height (m); aLie: the ground's slope (normal x, z), the flower's kind (0: none)
  const place = attribute('aPlace', 'vec4'), look = attribute('aLook', 'vec4'), lie = attribute('aLie', 'vec3'), blade = attribute('aBlade', 'vec3'), lean = attribute('aLean', 'vec2');
  const up = blade.x, turn = place.w.mul(61.7), c = turn.cos(), s = turn.sin();
  // Further off fewer of them, each sinking into the ground as its turn comes
  const far = place.xyz.sub(cameraPosition).length(), rank = fract(place.w.mul(7.31));
  const stands = smoothstep(0, 0.22, float(1).sub(far.div(reach)).mul(1.5).sub(rank)).mul(smoothstep(0.55, 0.1, winter));
  const isFlower = blade.z, flower = step(0.5, lie.z).mul(isFlower);
  const height = look.w.mul(stands), there = step(0.004, height).mul(mix(float(1), flower, isFlower));
  const px = positionLocal.x.add(lean.x.mul(height)).mul(there), pz = positionLocal.z.add(lean.y.mul(height)).mul(there);
  const p = vec3(px.mul(c).sub(pz.mul(s)), positionLocal.y.mul(height), px.mul(s).add(pz.mul(c)));
  // the wind: gusts that run over the meadow, and each tuft's own trembling
  const gust = sin(flagWind.phase.mul(0.35).sub(place.x.mul(0.21)).sub(place.z.mul(0.13))).mul(0.5).add(0.6), own = sin(flagWind.phase.mul(1.3).add(turn).add(blade.y.mul(9)));
  const bend = up.mul(up).mul(height), blow = bend.mul(flagWind.force).mul(gust.mul(0.95).add(own.mul(0.22)));
  // trodden: pushed outwards and down round the feet or the wheels
  const away = place.xz.sub(tread.xz), near = smoothstep(tread.w, tread.w.mul(0.35), away.length()).mul(smoothstep(1.2, 0.5, place.y.sub(tread.y).abs())), push = normalize(away.add(vec2(0.001, 0)));
  const y = p.y.mul(float(1).sub(near.mul(0.75)));
  m.positionNode = place.xyz.add(vec3(p.x.add(blow).add(push.x.mul(near).mul(bend).mul(0.8)), y.sub(blow.mul(0.3)).sub(0.01), p.z.add(blow.mul(0.45)).add(push.y.mul(near).mul(bend).mul(0.8))));
  // dark at the root, pale at the tip, every blade a little its own; the head: buttercup, daisy, clover, bellflower
  const kind = floor(lie.z.sub(0.5)), head = mix(mix(vec3(0.72, 0.5, 0.03), vec3(0.75, 0.74, 0.68), step(0.5, kind)), mix(vec3(0.42, 0.12, 0.25), vec3(0.2, 0.17, 0.5), step(2.5, kind)), step(1.5, kind));
  const shade = mix(float(0.4), float(1.36), up).mul(fract(place.w.mul(23.7).add(blade.y.mul(3.1))).mul(0.44).add(0.78));
  const tone = mix(vec3(1), vec3(1.16, 1.04, 0.78), up.mul(fract(place.w.mul(91.3)))); // (some tips straw-coloured)
  // (as it sinks away it takes the ground's own colour, so that none is seen to go)
  m.colorNode = varying(mix(look.xyz.mul(mix(vec3(1), tone.mul(shade), stands.mul(0.75).add(0.25))), head, flower));
  // lit as the ground it stands on is: blades lit each by itself glitter
  m.normalNode = normalize(varying(transformNormalToView(vec3(lie.x, float(1).sub(lie.x.mul(lie.x)).sub(lie.y.mul(lie.y)).max(0.01).sqrt(), lie.y))));
  return m;
}

// --- Planting --------------------------------------------------------------------------------------------------------------------------
const hash = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
const step01 = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The same high up: short and sparse, in the ground's own tone (js/season.js mountainGround), none on the pale stones */
export function alpine(g, y) {
  const A = ALPINE_TONE, up = step01(A.from, A.to, y);
  if (!up) return g;
  const hi = Math.max(g.r, g.g, g.b), sat = (hi - Math.min(g.r, g.g, g.b)) / hi, lum = g.r * 0.2126 + g.g * 0.7152 + g.b * 0.0722, turf = step01(0.96, 1.06, g.g / g.r) * step01(0.24, 0.42, sat);
  const tone = 1 + (A.dark - 1) * step01(A.lo, A.hi, lum) * up;
  return up > 0.3 && (turf < 0.25 || g === WOODS) ? null : { ...g, r: g.r * tone, g: g.g * tone, b: g.b * tone, high: g.high * (1 - up), thin: (g.thin ?? 1) * (1 - up * (1 - turf * 0.8)) };
}
/**
 * The tufts of the layer's cell (i, j) into `place`, `look`, `lie` from the instance `at` on. `ask`: { photo(x, z) → growth or null,
 * open(x, z) → 0 before the houses … 1 out in the meadow, covered(x, z, y), height, normal }. Returns how many stand
 */
export function plantCell({ cell: CELL, tufts: TUFTS }, i, j, at, { place, look, lie }, ask) {
  const side = Math.ceil(Math.sqrt(TUFTS)), n = { x: 0, y: 1, z: 0 };
  let stands = 0;
  const open = ask.open((i + 0.5) * CELL, (j + 0.5) * CELL);
  for (let k = 0; k < TUFTS; k++) {
    const o = at + k, x = (i + ((k % side) + hash(i, j, k)) / side) * CELL, z = (j + (Math.floor(k / side) + hash(j, i, k + 500)) / (TUFTS / side)) * CELL, own = hash(i + 0.3, j, k + 900);
    const seen = ask.photo(x, z), y = seen ? ask.height(x, z) : 0, g = seen && alpine(seen, y);
    look[o * 4 + 3] = 0;
    place[o * 4] = x; place[o * 4 + 1] = y; place[o * 4 + 2] = z; place[o * 4 + 3] = own;
    if (!g || (g.thin && hash(o * 0.013, i, j) > g.thin)) continue;
    ask.normal(x, z, n);
    if (n.y < 0.36 || ask.covered(x, z, y)) continue;
    const patch = 0.5 + 0.5 * Math.sin(x * 0.31 + Math.sin(z * 0.23) * 1.7) * Math.sin(z * 0.27 + Math.sin(x * 0.19) * 1.9);
    const high = Math.min(1, open * (0.55 + 0.45 * patch) + g.high * 0.5 * open);
    look[o * 4] = g.r; look[o * 4 + 1] = g.g; look[o * 4 + 2] = g.b; look[o * 4 + 3] = (LAWN + (MEADOW - LAWN) * high) * (0.7 + 0.6 * hash(k, i, j));
    lie[o * 3] = n.x; lie[o * 3 + 1] = n.z; lie[o * 3 + 2] = high > 0.3 && hash(k + 7, j, i) < 0.05 * patch + 0.012 ? 1 + Math.floor(hash(j, k, i + 3) * 4) : 0;
    stands++;
  }
  return stands;
}

function buildLayer(scene, layer, tread, inHouse) {
  const { cell: CELL, tufts: TUFTS, reach } = layer;
  const around = []; // the cells round the camera's, nearest first
  const R = Math.ceil(reach / CELL);
  for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) { const d = Math.hypot(i, j) * CELL; if (d < reach + CELL * 0.5) around.push([i, j, d]); }
  around.sort((a, b) => a[2] - b[2]);
  const slots = around.length + 16, count = slots * TUFTS, data = { place: new Float32Array(count * 4), look: new Float32Array(count * 4), lie: new Float32Array(count * 3) };
  for (let k = 0; k < count; k++) data.place[k * 4 + 1] = -2000;
  const geometry = tuftGeometry(layer), sent = [['aPlace', data.place, 4], ['aLook', data.look, 4], ['aLie', data.lie, 3]].map(([name, array, size]) => { const a = new THREE.InstancedBufferAttribute(array, size); geometry.setAttribute(name, a); return a; });
  geometry.instanceCount = count;
  const far = uniform(reach), mesh = new THREE.Mesh(geometry, grassMaterial(far, tread)); // (how far they stand at the level in force)
  mesh.name = `Grass ${layer.name}`;
  mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = false;
  mesh.userData.terrain = 'absolute';
  scene.add(mesh);

  const cells = new Map(), free = Array.from({ length: slots }, (_, s) => s); // key → { i, j, slot, n }
  let ci = NaN, cj = NaN, queue = [], tile = null;
  const ask = {
    photo: (x, z) => photoAt(tile, x, z), covered: (x, z, y) => covered(x, z, y, inHouse), height: growHeight, normal: growNormal,
    // (hard ground within 14 m: a lawn that is mown)
    open: (x, z) => { let near = 0; for (let a = 0; a < 8; a++) for (const r of [6, 14]) if (hardAt(tile, x + Math.cos(a * 0.785) * r, z + Math.sin(a * 0.785) * r) > 0.5) near++; return tile.cover ? Math.max(0, 1 - near / 3) : 0.75; }
  };
  const plant = () => {
    while (queue.length) {
      const [i, j] = queue[0], key = i * 100003 + j;
      if (cells.has(key)) { queue.shift(); continue; }
      tile = tileAt((i + 0.5) * CELL, (j + 0.5) * CELL);
      if (tile === undefined) { queue.shift(); continue; }
      if (tile === null || !yardsReady((i + 0.5) * CELL, (j + 0.5) * CELL)) { queue.push(queue.shift()); return; } // (its picture or its yards are on the way: the next one first)
      if (!free.length) { // the furthest cell gives its slot up
        let worst = null, d = -1;
        for (const c of cells.values()) { const e = (c.i - ci) ** 2 + (c.j - cj) ** 2; if (e > d) { d = e; worst = c; } }
        cells.delete(worst.i * 100003 + worst.j); free.push(worst.slot);
      }
      queue.shift();
      const slot = free.pop();
      cells.set(key, { i, j, slot, n: plantCell(layer, i, j, slot * TUFTS, data, ask) });
      for (const a of sent) { a.addUpdateRange(slot * TUFTS * a.itemSize, TUFTS * a.itemSize); a.needsUpdate = true; }
      return;
    }
  };
  let shown = false;
  return {
    mesh,
    update(camera, seen) {
      mesh.visible = seen;
      if (!seen) { shown = false; return; }
      far.value = reach * Math.max(LIVE.grass, layer.name === 'near' ? 0.8 : 0);
      const i = Math.floor(camera.x / CELL), j = Math.floor(camera.z / CELL);
      if (i !== ci || j !== cj || !shown) { ci = i; cj = j; queue = around.map(([a, b]) => [i + a, j + b]).filter(([a, b]) => !cells.has(a * 100003 + b)); }
      shown = true;
      plant();
    },
    stats: () => ({ cells: cells.size, waiting: queue.length, tufts: [...cells.values()].reduce((a, c) => a + c.n, 0) })
  };
}

/** Builds the grass; returns { update(camera, body), stats } (a no-op where the profile has none). `inHouse(x, z)`: inside a building */
export function buildGrass(scene, { inHouse = () => false } = {}) {
  if (!(QUALITY.grassReach > 0)) return { update() {}, stats: () => null };
  const tread = uniform(new THREE.Vector4(0, -9999, 0, 0.5));
  const layers = [NEAR, { ...FAR, reach: QUALITY.grassReach }].map((layer) => buildLayer(scene, layer, tread, inHouse));
  Promise.all([orthophotoIndex(), groundClassIndex()]).then(([ortho, classes]) => { if (ortho) indexes = { ortho, classes }; });
  return {
    layers,
    /** Once a frame. `body`: { x, y, z, r } who treads it down */
    update(camera, body = null) {
      const seen = winter.value < 0.5 && camera.y - groundHeight(camera.x, camera.z) < HIGHEST;
      if (seen && body) tread.value.set(body.x, body.y, body.z, body.r);
      layers.forEach((l, n) => l.update(camera, seen && LIVE.grass > n * 0.5));
    },
    stats: () => layers.map((l) => l.stats())
  };
}
