import { finishedPicture } from './gpu-memory.js';
import * as THREE from 'three/webgpu';
import { attribute, texture } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BREWERY_GATE as G } from './bolgenstrasse-data.js';
import { nightGlow } from './building-kit.js';
import { logoImage } from './logos.js';
import { SHOP_EXCLUSIONS } from './shops.js';
import { QUALITY } from './quality.js';

// js/craft-beer-brewery.js
// The Davoser Craft Beer in the old slaughterhouse behind the station (Bolgenstrasse 1; the house itself is one of
// js/bolgenstrasse-data.js'). After the photographs of blog.brunnenbraeu.eu (2023): the blue roller gate with the
// brewery's Wildmannli in yellow, set back in the house's end wall, chequer plate on the corners, a concrete slab over
// it, the sandwich board, the tree stump with its plaque, broom and shovel, the light shafts' gratings. And what the
// beer round (js/missions-local.js) needs besides: the gate rolling up (setBreweryGate), the brewhouse behind it
// (brewhouse(): built when the gate opens first, gone with the round) and the crates of bottles (crateGeometry).
//
// One atlas for all of it (gate, board, the wide logo, a white patch for what has a colour only), one material: colour
// by vertex × the atlas. Frame: x along the wall to the right for someone before it, z out of it, y over the yard.

const SIDE = 1024;
const CELLS = { gate: [0, 0, 640, 680], board: [656, 0, 352, 512], logo: [656, 528, 352, 112], white: [664, 664, 8, 8], plaque: [700, 656, 160, 100] };
const BLUE = '#17387f', NAVY = '#1c2747', YELLOW = '#f2cf2b';
const HEADING = Math.atan2(-(G.b[1] - G.a[1]), G.b[0] - G.a[0]); // (the frame's x along a → b)

SHOP_EXCLUSIONS.add('n10834095305'); // (its name is on the gate: no generic sign, js/shops.js)

let atlas = null, shared = null, gate = null;

/** The emblem and the lettering out of the wide logo, as sharp as the canvas (the files are small) */
function crisp(img, sx, sy, sw, sh, w, h, tint) {
  const c = document.createElement('canvas');
  c.width = Math.round(w); c.height = Math.round(h);
  const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high';
  x.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height), t = new THREE.Color(tint).convertLinearToSRGB();
  for (let i = 0; i < d.data.length; i += 4) {
    d.data[i] = t.r * 255; d.data[i + 1] = t.g * 255; d.data[i + 2] = t.b * 255;
    d.data[i + 3] = Math.max(0, Math.min(255, (d.data[i + 3] - 128) * 3 + 128));
  }
  x.putImageData(d, 0, 0);
  return c;
}

function drawAtlas(x, emblem, wide) {
  const at = (cell, draw) => { const [a, b, w, h] = CELLS[cell]; x.save(); x.beginPath(); x.rect(a, b, w, h); x.clip(); x.translate(a, b); draw(w, h); x.restore(); };
  // (emblem over lettering, centred on cx: the lettering is the wide logo's right part)
  const sign = (cx, top, em, word) => {
    if (emblem) x.drawImage(crisp(emblem, 0, 0, emblem.width, emblem.height, em, em, YELLOW), cx - em / 2, top);
    if (wide) { const sx = wide.width * 0.215, sw = wide.width - sx, h = (word * wide.height) / sw; x.drawImage(crisp(wide, sx, 0, sw, wide.height, word, h, YELLOW), cx - word / 2, top + em * 1.03); }
  };
  x.fillStyle = '#fff'; x.fillRect(640, 640, 48, 48);
  at('gate', (w, h) => {
    x.fillStyle = BLUE; x.fillRect(0, 0, w, h);
    sign(w / 2, 52, 430, 420);
    // the slats: a lit upper edge, a dark joint, a scrape here and there down where the crates go through
    for (let y = 0; y < h; y += 17) {
      const g = x.createLinearGradient(0, y, 0, y + 17);
      g.addColorStop(0, 'rgba(255,255,255,0.16)'); g.addColorStop(0.35, 'rgba(255,255,255,0.02)'); g.addColorStop(0.8, 'rgba(0,0,0,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0.55)');
      x.fillStyle = g; x.fillRect(0, y, w, 17);
    }
    for (let i = 0; i < 46; i++) { // (a fixed scatter: the same gate every time)
      const r = (n) => { const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
      x.fillStyle = `rgba(210,220,240,${0.05 + r(1) * 0.2})`; x.fillRect(r(2) * w, h - 20 - r(3) * 190, 4 + r(4) * 26, 1.5);
    }
  });
  at('board', (w, h) => {
    x.fillStyle = '#b9bdc2'; x.fillRect(0, 0, w, h);
    x.fillStyle = NAVY; x.fillRect(16, 16, w - 32, h - 32);
    sign(w / 2, 44, 300, 280);
  });
  at('logo', (w, h) => {
    x.fillStyle = '#14295c'; x.fillRect(0, 0, w, h);
    if (wide) { const k = (w - 24) / wide.width; x.drawImage(crisp(wide, 0, 0, wide.width, wide.height, w - 24, wide.height * k, YELLOW), 12, (h - wide.height * k) / 2); }
  });
  at('plaque', (w, h) => {
    x.fillStyle = '#b98a4e'; x.fillRect(0, 0, w, h);
    if (wide) { const k = (w - 20) / wide.width; x.drawImage(crisp(wide, 0, 0, wide.width, wide.height, w - 20, wide.height * k, '#20160c'), 10, (h - wide.height * k) / 2); }
  });
}

/** The atlas: the plain colours at once, the brewery's logo when its files have come */
function breweryAtlas() {
  if (atlas) return atlas;
  const k = QUALITY.mobile ? 0.5 : 1, c = document.createElement('canvas');
  c.width = c.height = SIDE * k;
  const x = c.getContext('2d');
  x.scale(k, k);
  drawAtlas(x, null, null);
  atlas = new THREE.CanvasTexture(c);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 4;
  Promise.all(['davoser-craft-beer-emblem.png', 'davoser-craft-beer.png'].map((file) => logoImage({ file })))
    .then(([emblem, wide]) => { drawAtlas(x, emblem, wide); atlas.needsUpdate = true; finishedPicture(atlas); }).catch(() => {});
  return atlas;
}
export function breweryMaterial() {
  if (shared) return shared;
  const map = breweryAtlas();
  shared = new THREE.MeshStandardNodeMaterial({ map, vertexColors: true, roughness: 0.6, metalness: 0.05 });
  // (the lamp under the slab, once it is dark: the gate and what stands before it stay readable)
  shared.emissiveNode = texture(map).rgb.mul(attribute('color', 'vec3')).mul(nightGlow()).mul(0.35);
  return shared;
}

// --- Pieces: a geometry in one colour (the atlas' white patch) or with a cell of the atlas on it ------------------------
const _c = new THREE.Color();
function piece(geometry, colour, cell = 'white', shade = null) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry, n = g.attributes.position.count;
  const col = new Float32Array(n * 3), [cx, cy, cw, ch] = CELLS[cell], uv = g.attributes.uv, N = g.attributes.normal;
  _c.set(colour);
  for (let i = 0; i < n; i++) {
    const k = shade ? shade(N.getX(i), N.getY(i), N.getZ(i), g.attributes.position.getY(i)) : 1;
    col[i * 3] = _c.r * k; col[i * 3 + 1] = _c.g * k; col[i * 3 + 2] = _c.b * k;
    if (cell === 'white') uv.setXY(i, (cx + cw / 2) / SIDE, 1 - (cy + ch / 2) / SIDE);
    else uv.setXY(i, (cx + uv.getX(i) * cw) / SIDE, 1 - (cy + (1 - uv.getY(i)) * ch) / SIDE);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
const box = (w, h, d, x, y, z, colour, shade) => piece(new THREE.BoxGeometry(w, h, d).translate(x, y, z), colour, 'white', shade);
const span = (x0, x1, y0, y1, z0, z1, colour, shade) => box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, colour, shade);
const tube = (r0, r1, h, x, y, z, colour, seg = 16, shade = null) => piece(new THREE.CylinderGeometry(r1, r0, h, seg).translate(x, y + h / 2, z), colour, 'white', shade);
const lean = (g, x, y, z, rx, ry, rz) => g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);

function inFrame(object) {
  object.position.set(G.a[0], G.y, G.a[1]);
  object.rotation.y = HEADING;
  object.updateMatrixWorld(true);
  return object;
}
/** A point of the frame (x along the wall, z out of it) in the world: [x, z] */
export const atGate = (x, z) => [G.a[0] + Math.cos(HEADING) * x + Math.sin(HEADING) * z, G.a[1] - Math.sin(HEADING) * x + Math.cos(HEADING) * z];
/** The way out of the gate (a heading) */
export const GATE_FACING = HEADING;
/** The gate's middle in the frame */
export const GATE_MIDDLE = G.s;

/** The gate and its yard into `scene` */
export function buildBrewery(scene) {
  const group = new THREE.Group();
  group.name = 'CraftBeerBrewery';
  group.userData.terrain = 'absolute';
  const g0 = G.s - G.w / 2, g1 = G.s + G.w / 2, back = -G.deep, low = -0.45;
  const CONCRETE = '#a5a39c', STEEL = '#85898d', DARK = '#33373b', WOOD = '#6f4a2c', RENDER = '#b5a58a';
  const parts = [
    span(g0 - 0.55, g1 + 0.55, G.h + 0.02, G.h + 0.36, -0.05, 1.15, CONCRETE), // the slab
    span(g0, g1, G.h - 0.03, G.h + 0.02, back, 0, CONCRETE), // the recess: its ceiling, its cheeks, its floor
    span(g0 - 0.02, g0 + 0.01, low, G.h, back - 0.3, 0, RENDER), span(g1 - 0.01, g1 + 0.02, low, G.h, back - 0.3, 0, RENDER),
    span(g0, g1, low, 0.1, back - 0.2, 0.0, '#77756f'),
    span(g0, g0 + 0.09, 0, G.h, back - 0.05, back + 0.06, STEEL), span(g1 - 0.09, g1, 0, G.h, back - 0.05, back + 0.06, STEEL), // the guide rails
    span(G.s - 0.7, G.s + 0.7, G.h - 0.08, G.h - 0.02, back + 0.32, back + 0.44, '#f4f1e4') // the lamp
  ];
  // the sill's ramp down to the yard
  const ramp = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([g0, -0.28, 0.75, g1, -0.42, 0.75, g1, 0.1, 0, g0, -0.28, 0.75, g1, 0.1, 0, g0, 0.1, 0], 3));
  ramp.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(12), 2));
  ramp.computeVertexNormals();
  parts.push(piece(ramp, '#77756f'));
  // chequer plate round the corners, to 1.35 m
  for (const [s, d] of [[g0, -1], [g1, 1]]) {
    parts.push(span(Math.min(s, s - d * 0.022), Math.max(s, s - d * 0.022), 0, 1.35, back + 0.07, 0.045, STEEL));
    parts.push(span(Math.min(s - d * 0.022, s + d * 0.45), Math.max(s - d * 0.022, s + d * 0.45), low, 1.35, 0.02, 0.045, STEEL));
  }
  // the light shafts' gratings
  for (const [x0, x1, y] of [[g0 - 1.6, g0 - 0.6, 0.02], [g1 + 0.9, g1 + 2.1, -0.36]]) {
    parts.push(span(x0, x1, y - 0.12, y, 0.06, 0.75, DARK));
    for (let k = 0; k <= 8; k++) { const x = x0 + ((x1 - x0) * k) / 8; parts.push(span(x - 0.012, x + 0.012, y, y + 0.012, 0.06, 0.75, STEEL)); }
  }
  // the sandwich board: two leaves leaning together
  const board = [];
  for (const k of [1, -1]) {
    const leaf = [piece(new THREE.PlaneGeometry(0.66, 0.96).translate(0, 0.62, 0.012), '#ffffff', 'board'), box(0.68, 1.0, 0.02, 0, 0.62, 0, '#b9bdc2'), box(0.03, 0.16, 0.02, -0.3, 0.06, 0, '#b9bdc2'), box(0.03, 0.16, 0.02, 0.3, 0.06, 0, '#b9bdc2')];
    for (const p of leaf) board.push(p.rotateX(-0.17).translate(0, 0, 0.19).rotateY(k > 0 ? 0 : Math.PI));
  }
  for (const p of board) parts.push(p.rotateY(0.28).translate(g0 - 0.3, -0.14, 1.0));
  // the stump with its plaque, broom and shovel against the pier
  const sx = g1 + 0.36, sz = 0.42, bark = (x, y, z) => (y > 0.5 ? 2.1 : 0.75 + 0.35 * Math.abs(Math.sin(Math.atan2(z, x) * 7)));
  parts.push(tube(0.25, 0.22, 0.95, sx, -0.32, sz, '#5a3d27', 18, bark));
  parts.push(piece(new THREE.PlaneGeometry(0.26, 0.16).translate(sx, 0.2, sz + 0.262), '#ffffff', 'plaque'));
  parts.push(lean(tube(0.013, 0.013, 1.5, 0, 0, 0, WOOD, 6), sx + 0.5, -0.3, sz - 0.1, -0.16, 0, 0.03), lean(box(0.34, 0.09, 0.07, 0, 0.03, 0, '#2a2523'), sx + 0.5, -0.3, sz - 0.1, -0.16, 0, 0.03));
  parts.push(lean(tube(0.014, 0.014, 1.25, 0, 0.3, 0, WOOD, 6), sx + 0.78, -0.3, sz - 0.12, -0.18, 0, -0.04), lean(box(0.28, 0.36, 0.02, 0, 0.18, 0, STEEL), sx + 0.78, -0.3, sz - 0.12, -0.18, 0, -0.04));
  const yard = new THREE.Mesh(mergeGeometries(parts), breweryMaterial());
  yard.name = 'BreweryYard';
  yard.castShadow = yard.receiveShadow = true;
  // the gate itself, behind the wall's face: rolling up, it goes out of sight behind it
  gate = new THREE.Mesh(mergeGeometries([
    piece(new THREE.PlaneGeometry(G.w, G.h + 0.05).translate(G.s, G.h / 2 + 0.05, back - 0.02), '#ffffff', 'gate'), box(G.w, 0.1, 0.06, G.s, 0.13, back, '#8f959b')
  ]), breweryMaterial());
  gate.name = 'BreweryGate';
  gate.receiveShadow = true;
  gate.userData.dynamic = true; // (js/static-draws.js: it moves)
  group.add(yard, gate);
  scene.add(inFrame(group));
  return { group, colliders: [] };
}

/** The gate rolled up by `k` (0 shut, 1 open) */
export function setBreweryGate(k) {
  if (!gate) return;
  const y = Math.max(0, Math.min(1, k)) * (G.h - 0.08);
  if (Math.abs(gate.position.y - y) < 1e-4) return;
  gate.position.y = y;
  gate.updateMatrixWorld();
}

// --- The brewhouse behind the gate: unlit, its light baked into the colours ----------------------------------------------
/** What shows through the open gate: the mash tun with its two hatches, the tanks, the green floor, the tiled wall, the
 *  strip light. The caller adds it to its group and disposes of it (the atlas' material is shared: its own here) */
const FLOOR = { y: 0.12, tilt: 0.075 };
export function brewhouse() {
  // (its own x from 1.2 to 6.4 about the gate at 3.8, its z back from the gate: moved to the frame at the end)
  const x0 = 1.25, x1 = 6.35, zb = -5.6, zf = -0.06, top = 3.62;
  const room = (nx, ny, nz, y) => 0.62 + 0.3 * Math.min(1, Math.max(0, y / 3));
  const steel = (nx, ny) => 0.42 + 0.3 * Math.max(0, nx * 0.4 + ny * 0.7) + 0.75 * Math.exp(-(((nx - 0.45) / 0.16) ** 2)) + 0.25 * Math.exp(-(((nx + 0.6) / 0.2) ** 2));
  const lit = (nx, ny, nz) => 0.55 + 0.35 * Math.max(0, ny) + 0.2 * Math.max(0, nz);
  const S = '#b4babf', W = '#d9d6cb', TILE = '#e4e6e2', D = '#1c1f22';
  const p = [
    box(x1 - x0, 0.02, zf - zb + 0.1, (x0 + x1) / 2, 0, (zb + zf) / 2, '#7f8d63', () => 0.7).applyMatrix4(new THREE.Matrix4().makeRotationX(FLOOR.tilt)).translate(0, FLOOR.y, 0), // the floor, over the ground under the house
    span(x0, x1, top, top + 0.1, zb, zf, W, () => 0.62),
    span(x0, x1, 0, top, zb - 0.1, zb, W, room), span(x0, x1, 0, 1.5, zb, zb + 0.02, TILE, room),
    span(x0 - 0.1, x0, 0, top, zb, zf, W, room), span(x1, x1 + 0.1, 0, top, zb, zf, W, room),
    span(3.0, 5.6, 3.3, 3.38, -2.4, -2.28, '#ffffff', () => 1.6), // the strip light
    span(2.2, 4.2, 1.75, 3.0, zb + 0.02, zb + 0.05, D, () => 1) // the donors' black board
  ];
  p.push(piece(new THREE.PlaneGeometry(1.2, 0.38).translate(3.2, 2.4, zb + 0.06), '#ffffff', 'logo'));
  // the mash tun: a steel drum on feet, its two hatches, the pipes
  const mx = 2.55, mz = -2.5, R = 0.95;
  p.push(tube(R, R, 1.85, mx, 0.25, mz, S, 48, steel), tube(R + 0.02, R * 0.9, 0.1, mx, 2.1, mz, S, 48, steel));
  for (const a of [0.6, 2.2, 3.9, 5.4]) p.push(tube(0.05, 0.05, 0.27, mx + Math.sin(a) * 0.8, 0, mz + Math.cos(a) * 0.8, '#7d8388', 8));
  for (const y of [0.75, 1.55]) {
    const hatch = [box(0.52, 0.52, 0.09, 0, y, R, '#d3d8dc', lit), box(0.38, 0.38, 0.1, 0, y, R + 0.005, D)];
    for (const h of hatch) p.push(h.rotateY(0.45).translate(mx, 0, mz));
  }
  p.push(tube(0.035, 0.035, 1.3, mx + 1.08, 0.6, mz + 0.15, '#cfd4d8', 10, steel), tube(0.16, 0.16, 0.3, mx + 0.1, 2.2, mz, '#8b9095', 14, steel));
  // the tall tank with its dimpled jacket, two fermenters on their cones
  p.push(tube(0.5, 0.5, 2.7, 4.0, 0.35, -4.7, S, 32, steel));
  for (const [x, z, r] of [[5.0, -4.3, 0.62], [5.6, -2.9, 0.68]]) {
    p.push(tube(0.08, r, 0.75, x, 0.5, z, S, 36, steel), tube(r, r, 1.15, x, 1.25, z, S, 36, steel), tube(r, 0.12, 0.28, x, 2.4, z, S, 36, steel));
    for (const a of [0.8, 2.4, 3.9, 5.5]) p.push(tube(0.035, 0.035, 1.35, x + Math.sin(a) * r * 0.92, 0, z + Math.cos(a) * r * 0.92, '#9aa0a5', 8));
    p.push(piece(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 20).rotateX(Math.PI / 2).translate(0, 1.7, r).rotateY(-0.5).translate(x, 0, z), '#e2e6e9', 'white', lit));
  }
  const map = breweryAtlas(), mesh = new THREE.Mesh(mergeGeometries(p), new THREE.MeshBasicNodeMaterial({ map, vertexColors: true }));
  mesh.geometry.translate(G.s - 3.8, 0, -G.deep);
  mesh.name = 'Brewhouse';
  return inFrame(mesh);
}

// --- The crates ----------------------------------------------------------------------------------------------------------
export const CRATE = { w: 0.4, h: 0.24, d: 0.3 };
/** A crate of 24 bottles of a third of a litre with caps in the beer's colour; `empty`: a few empties without caps */
export function crateGeometry(cap = '#f2cf2b', empty = false) {
  const { w, h, d } = CRATE, seg = QUALITY.mobile ? 5 : 7, BODY = '#17336f', EDGE = '#22458f', HOLE = '#070d1c', parts = [];
  parts.push(box(w, 0.014, d, 0, 0.007, 0, BODY));
  for (const s of [-1, 1]) {
    parts.push(box(w, h, 0.014, 0, h / 2, s * (d / 2 - 0.007), BODY), box(0.014, h, d, s * (w / 2 - 0.007), h / 2, 0, BODY));
    parts.push(box(w + 0.012, 0.022, 0.024, 0, h - 0.011, s * (d / 2 - 0.006), EDGE), box(0.024, 0.022, d + 0.012, s * (w / 2 - 0.006), h - 0.011, 0, EDGE)); // the rim
    parts.push(box(0.018, 0.036, 0.12, s * (w / 2 - 0.007), h - 0.062, 0, HOLE)); // the handle
    parts.push(piece(new THREE.PlaneGeometry(0.31, 0.099).rotateY(s > 0 ? 0 : Math.PI).translate(0, 0.125, s * (d / 2 + 0.002)), '#ffffff', 'logo'));
    for (const k of [-1, 1]) parts.push(box(0.02, h, 0.02, s * (w / 2 - 0.004), h / 2, k * (d / 2 - 0.004), EDGE));
  }
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
    if (empty && (i * 7 + j * 5) % 3) continue;
    const x = (i - 2.5) * 0.0615, z = (j - 1.5) * 0.068;
    parts.push(piece(new THREE.CylinderGeometry(0.0135, 0.029, 0.09, seg, 1, true).translate(x, h - 0.03, z), empty ? '#5b3315' : '#3c1e0b'));
    parts.push(piece(new THREE.CylinderGeometry(0.0155, 0.0165, 0.012, seg).translate(x, h + 0.02, z), empty ? '#2a1509' : cap));
  }
  return mergeGeometries(parts);
}
