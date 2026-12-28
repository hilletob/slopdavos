import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surfaceHeight } from './terrain.js';
import { MASK_BLOCKED } from './missions-data-work.js';
import { multiplier } from './missions-data-snowwork.js';
import { MOW, gardenersEye, laneQuality, lawnEdge, offAxis, rainOf, stepMow, toggleDeck } from './missions-data-mowing.js';
import { GridMesh, VEHICLES, lump, particles } from './missions-kit.js';
import { CameraShake, FX_SHARE, SlideSound } from './missions-fx.js';
import { BONES as B, Cast, OUTFITS, POSES, boxOf, neckRing, part } from './mission-people.js';
import { rescueHud } from './missions-blaulicht.js';
import { chime, live, tone, wrapPi } from './police-kit.js';
import { painted } from './missions-props.js';
import { chosenFigure } from './player-figure.js';
import { seenFromInside } from './character/in-game.js';
import { upright } from './cockpit-specs.js';
import { atWheel } from './cockpit-body.js';
import { KIT, buildFrontMower, kitMaterial } from './lawn-mower.js';
import { Hull, both } from './vehicle-kit.js';
import { QUALITY } from './quality.js';
import { msg } from './messages.js';

// js/missions-mowing.js
// The runtime of the lawn in the Kurpark (js/missions-data-mowing.js has the rules): the grass as a map and a tuft a cell that the
// deck cuts down, the two flower beds, the trailer with its heap, the two on their blanket, the hedgehog, three alphorns that
// tune up for the concert; the front mower (js/lawn-mower.js) with the player in the gardeners' green at its wheel; two lines on the
// grass ahead of the deck that say how it lies to the last lane; the clouds that come up; and the lawn from above at the end.
// (hud-kit)

VEHICLES.mower = buildFrontMower;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t);
const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const mat = (color, o = {}) => new THREE.MeshStandardNodeMaterial({ color, roughness: 0.8, ...o });
const UP = new THREE.Vector3(0, 1, 0), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Color();
const F = MOW.frame, at = (u, v) => { const p = F.toWorld(u, v); return { x: p.x, y: surfaceHeight(p.x, p.z), z: p.z }; };
const GOOD = 0x4ade80, BAD = 0xff5a48, OPEN = 0xffc83d;

OUTFITS.gardener = { top: 0x3f7d3a, hem: 0.86, puff: 0.012, legs: 0x2e4a35, hands: 0x8a6a3c, shoes: 0x3a2c1f, band: 0xe3e8ec, bands: [9, 9, 9, 9], gear: (h) => [neckRing(h, 0x33682f), part(boxOf(0.09, 0.06, 0.012, 0.1, 1.32, 0.145, -0.1), 0xf1efe6, B.CHEST)] };
OUTFITS.alphorn = { top: 0xb3271f, hem: 0.95, puff: 0.012, legs: 0x23262c, shoes: 0x17181b, gear: (h) => [neckRing(h, 0xf0eee6, { y0: 1.44, y1: 1.5, wide: 0.012 }), part(boxOf(0.05, 0.42, 0.012, 0, 1.18, 0.15, -0.05), 0xf0eee6, B.CHEST), part(boxOf(0.34, 0.05, 0.26, 0, 0.99, 0), 0x17181b, B.PELVIS)] };

// --- The grass -----------------------------------------------------------------------------------------------------------------
const TALL = new THREE.Color(0.075, 0.15, 0.03), WET = new THREE.Color(0.03, 0.095, 0.03), LIGHT = new THREE.Color(0.19, 0.345, 0.07), DARK = new THREE.Color(0.075, 0.185, 0.038), HAY = new THREE.Color(0.3, 0.3, 0.12), RIM = new THREE.Color(0.17, 0.3, 0.07), SOIL = new THREE.Color(0.16, 0.1, 0.06);
/** Blades leaning out of one foot: dark at the foot, light at the tip */
function tuftGeometry(n) {
  const pos = [], col = [], nor = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, r = 0.03 + 0.075 * hash(i + 3), h = 0.17 + 0.1 * hash(i), lean = 0.03 + 0.085 * hash(i + 9), w = 0.011 + 0.006 * hash(i + 5), c = Math.cos(a), s = Math.sin(a), x = c * r, z = s * r, tx = -s * w, tz = c * w, mx = x + c * lean * 0.35, mz = z + s * lean * 0.35, ex = x + c * lean, ez = z + s * lean;
    const L = [x - tx, 0, z - tz], R = [x + tx, 0, z + tz], l = [mx - tx * 0.8, h * 0.55, mz - tz * 0.8], q = [mx + tx * 0.8, h * 0.55, mz + tz * 0.8], T = [ex, h, ez];
    for (const [v, k] of [[L, 0.45], [R, 0.45], [q, 0.85], [L, 0.45], [q, 0.85], [l, 0.85], [l, 0.85], [q, 0.85], [T, 1.35]]) { pos.push(...v); col.push(k * (0.9 + 0.25 * hash(i)), k, k * 0.85); nor.push(c * 0.35, 0.93, s * 0.35); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}
function flowerGeometry() {
  const list = [];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7, r = 0.05 + 0.05 * hash(i), x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.2 + 0.08 * hash(i + 2);
    list.push(painted(new THREE.CylinderGeometry(0.006, 0.008, h, 4).translate(x, h / 2, z), 0x3d6b2a), painted(new THREE.SphereGeometry(0.052, 7, 5).scale(1, 0.55, 1).translate(x, h, z), 0xffffff), painted(new THREE.SphereGeometry(0.02, 5, 4).translate(x, h + 0.026, z), 0xf0c23a));
  }
  for (let i = 0; i < 6; i++) list.push(painted(new THREE.PlaneGeometry(0.05, 0.16).translate(0, 0.08, 0).rotateX(0.5).rotateY(i * 1.05).translate(Math.cos(i * 1.05) * 0.05, 0, Math.sin(i * 1.05) * 0.05), 0x3f7030));
  const g = mergeGeometries(list.map((q) => (q.index ? q.toNonIndexed() : q)));
  for (const q of list) q.dispose();
  return g;
}

// --- The things beside it ---------------------------------------------------------------------------------------------------------
/** The gardeners' trailer: a tray with drop sides on one axle, its shaft on a stand */
function buildTrailer() {
  const K = new Hull(), P = KIT, W = MOW.trailer.half.u, L = MOW.trailer.half.v;
  K.as(P.PAINT, 0x3f7d3a).box(W * 2, 0.06, L * 2, 0, 0.62, 0);
  both((s) => { K.as(P.PAINT, 0x3f7d3a).soft(0.05, 0.44, L * 2, 0.02, s * W, 0.86, 0).as(P.PAINT, 0x33682f); for (let i = -2; i <= 2; i++) K.box(0.03, 0.4, 0.07, s * (W + 0.03), 0.86, i * 0.78); });
  for (const s of [1, -1]) K.as(P.PAINT, 0x3f7d3a).soft(W * 2, 0.44, 0.05, 0.02, 0, 0.86, s * L).as(P.METAL, 0x9aa1a8).box(0.05, 0.12, 0.03, 0.7, 1.0, s * (L + 0.03)).box(0.05, 0.12, 0.03, -0.7, 1.0, s * (L + 0.03));
  K.as(P.MATTE, 0x26292d).box(0.09, 0.12, L * 2, 0.4, 0.53, 0).box(0.09, 0.12, L * 2, -0.4, 0.53, 0).bar([0.4, 0.53, L], [0, 0.5, L + 1.1], 0.07, 0.09).bar([-0.4, 0.53, L], [0, 0.5, L + 1.1], 0.07, 0.09).rod([0, 0.5, L + 0.95], [0, 0.02, L + 0.95], 0.03).cyl(0.08, 0.05, 'y', 0, 0.03, L + 0.95, 10).cyl(0.045, W * 2 + 0.2, 'x', 0, 0.36, -0.1, 8);
  both((s) => { K.as(P.MATTE, 0x17191b).cyl(0.36, 0.2, 'x', s * (W + 0.14), 0.36, -0.1, 22).as(P.PAINT, 0xe9e6dc).cyl(0.2, 0.21, 'x', s * (W + 0.14), 0.36, -0.1, 16).as(P.PAINT, 0x33682f).mudguard(0.36, -0.1, 0.42, 0.03, s * (W + 0.02), s * (W + 0.27), 5, 175, 10); });
  both((s) => K.as(P.LAMP, 0x9e1a14).box(0.14, 0.07, 0.02, s * 0.62, 0.55, -L - 0.04));
  const g = new THREE.Group(), m = new THREE.Mesh(K.geometry(), kitMaterial());
  m.castShadow = m.receiveShadow = true; g.add(m);
  // the heap in it: a lumpy dome
  const heap = new THREE.SphereGeometry(1, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), pos = heap.attributes.position;
  for (let i = 0; i < pos.count; i++) { const k = 1 + 0.16 * (hash(Math.round(pos.getX(i) * 9) + Math.round(pos.getZ(i) * 7) * 13) - 0.5); pos.setXYZ(i, Math.sign(pos.getX(i)) * Math.abs(pos.getX(i)) ** 0.6 * k, pos.getY(i) * k, Math.sign(pos.getZ(i)) * Math.abs(pos.getZ(i)) ** 0.6 * k); }
  heap.computeVertexNormals();
  const h = new THREE.Mesh(heap, mat(0x4d7a26, { roughness: 1 })); h.position.y = 0.66; h.castShadow = h.receiveShadow = true; g.add(h);
  g.name = 'GardenTrailer';
  return { group: g, heap: h };
}
/** The hedgehog: a brown dome of spines, the pale face with its snout, four short legs that patter */
function buildHedgehog() {
  const g = new THREE.Group(), body = [painted(new THREE.SphereGeometry(0.115, 14, 10).scale(0.95, 0.8, 1.25).translate(0, 0.115, -0.01), 0x4a3524)], R = 260;
  for (let i = 0; i < R; i++) { // (spines on a golden spiral over the back, combed backwards)
    const y = 1 - (i / R) * 0.98, r = Math.sqrt(1 - y * y), a = i * 2.39996, nx = Math.cos(a) * r, nz = Math.sin(a) * r;
    if (nz > 0.78) continue;
    const c = new THREE.ConeGeometry(0.0065, 0.062, 4).translate(0, 0.022, 0);
    _q.setFromUnitVectors(UP, _a.set(nx * 0.9, y * 0.9 + 0.12, nz - 0.45).normalize());
    body.push(painted(c.applyQuaternion(_q).translate(nx * 0.109, 0.115 + y * 0.092, nz * 0.143 - 0.01), i % 3 ? 0x6e5236 : 0xb39a72));
  }
  body.push(painted(new THREE.SphereGeometry(0.066, 12, 9).scale(0.95, 0.85, 1).translate(0, 0.088, 0.125), 0xb8946a), painted(new THREE.ConeGeometry(0.036, 0.09, 10).rotateX(Math.PI / 2 + 0.12).translate(0, 0.072, 0.2), 0xa9835a), painted(new THREE.SphereGeometry(0.014, 8, 6).translate(0, 0.068, 0.248), 0x15110e));
  for (const s of [1, -1]) body.push(painted(new THREE.SphereGeometry(0.0095, 8, 6).translate(s * 0.036, 0.105, 0.178), 0x0c0a08), painted(new THREE.SphereGeometry(0.02, 8, 6).scale(0.8, 1, 0.4).translate(s * 0.052, 0.135, 0.12), 0x9a7348));
  const m = new THREE.Mesh(mergeGeometries(body.map((q) => (q.index ? q.toNonIndexed() : q))), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.95 }));
  for (const q of body) q.dispose();
  m.castShadow = true; g.add(m);
  const legs = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, z]) => { const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.04, 3, 6).translate(0, -0.025, 0), mat(0x7a5c3c)); l.position.set(x * 0.06, 0.055, z * 0.075); g.add(l); return l; });
  g.scale.setScalar(1.35); // (a little larger than life: seen from a mower's seat)
  g.name = 'Hedgehog';
  return { group: g, body: m, legs };
}
/** The blanket with its checks, the basket, two bottles */
function buildBlanket() {
  const g = new THREE.Group(), c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'); x.fillStyle = '#b8322a'; x.fillRect(0, 0, 128, 128);
  x.fillStyle = 'rgba(245,240,228,0.85)'; for (let i = 0; i < 4; i++) { x.fillRect(i * 32 + 6, 0, 9, 128); x.fillRect(0, i * 32 + 6, 128, 9); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const cloth = new THREE.PlaneGeometry(1.9, 1.7, 12, 10).rotateX(-Math.PI / 2), p = cloth.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, 0.012 * Math.sin(p.getX(i) * 7 + 1) * Math.cos(p.getZ(i) * 6));
  cloth.computeVertexNormals();
  const m = new THREE.Mesh(cloth, new THREE.MeshStandardNodeMaterial({ map, roughness: 0.95, side: THREE.DoubleSide })); m.position.y = 0.05; m.receiveShadow = true;
  const list = [painted(new THREE.CylinderGeometry(0.2, 0.16, 0.2, 16).scale(1.25, 1, 0.85).translate(0.02, 0.15, -0.55), 0xa87a42), painted(new THREE.TorusGeometry(0.2, 0.014, 6, 18, Math.PI).translate(0.02, 0.24, -0.55), 0x8a6232), painted(new THREE.BoxGeometry(0.34, 0.01, 0.24).translate(0.02, 0.255, -0.55), 0xeee8d8), painted(new THREE.CylinderGeometry(0.035, 0.035, 0.18, 10).translate(-0.42, 0.14, -0.5), 0x2f6b3f), painted(new THREE.CylinderGeometry(0.013, 0.03, 0.08, 8).translate(-0.42, 0.27, -0.5), 0x2f6b3f)];
  const b = new THREE.Mesh(mergeGeometries(list.map((q) => (q.index ? q.toNonIndexed() : q))), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.8 })); b.castShadow = true;
  for (const q of list) q.dispose();
  g.add(m, b); g.name = 'Picnic';
  return g;
}
/** An alphorn, its mouthpiece at the origin, running down ahead (+z) `down` m to its bell on the ground */
function alphornGeometry(down) {
  const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [0, -down * 0.3, 0.95], [0, -down * 0.68, 2.05], [0, -down + 0.1, 2.75], [0, -down + 0.07, 3.02], [0, -down + 0.2, 3.24], [0, -down + 0.42, 3.36]].map((q) => new THREE.Vector3(...q))), N = 40, SEG = 12, fr = curve.computeFrenetFrames(N), pos = [], idx = [];
  for (let i = 0; i <= N; i++) { const t = i / N, c = curve.getPointAt(t), r = t < 0.02 ? 0.02 : 0.016 + 0.028 * t + (t > 0.86 ? ((t - 0.86) / 0.14) ** 1.6 * 0.1 : 0); for (let k = 0; k <= SEG; k++) { const a = (k / SEG) * Math.PI * 2; pos.push(c.x + (fr.normals[i].x * Math.cos(a) + fr.binormals[i].x * Math.sin(a)) * r, c.y + (fr.normals[i].y * Math.cos(a) + fr.binormals[i].y * Math.sin(a)) * r, c.z + (fr.normals[i].z * Math.cos(a) + fr.binormals[i].z * Math.sin(a)) * r); if (i && k) { const o = i * (SEG + 1) + k, u = o - SEG - 1; idx.push(o, u, o - 1, u, u - 1, o - 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const HORNS = [{ u: 33.2, v: 5.2 }, { u: 34, v: 8.2 }, { u: 33.2, v: 11.2 }]; // (they face the lawn)

// --- The mission ---------------------------------------------------------------------------------------------------------------------
const mowing = {
  setup(run) {
    const cm = run.hooks.controllerManager, car = cm.entities.car, grid = (run.state?.game || run.def.createState().game).grid, n = grid.cols * grid.rows, phone = QUALITY.mobile;
    const w = run.work = { grid, g: {}, f: {}, shake: new CameraShake(), sound: new SlideSound(run.audio?.audio, 'edge'), clip: 0, tipFrom: null, t: 0, heap: 0, key: false, look: 0 };
    w.mesh = new GridMesh(grid, {
      toWorld: (u, v) => F.toWorld(u, v), base: (x, z) => surfaceHeight(x, z), name: 'Lawn', lift: 0.025,
      height: (h, k) => (grid.mask[k] === MASK_BLOCKED ? 0.06 : 0.01 + Math.min(1, h) * 0.03 + (grid.clump[k] ? 0.03 * hash(k) : 0)),
      colour: (h, k, out) => {
        if (grid.mask[k] === MASK_BLOCKED) return out.copy(SOIL).multiplyScalar(0.8 + 0.4 * hash(k));
        const u = (k % grid.cols + 0.5) * grid.cell, v = (Math.floor(k / grid.cols) + 0.5) * grid.cell;
        if (lawnEdge(u, v) > 0) return out.copy(RIM);
        if (h > 0.01) return out.copy(TALL).lerp(WET, grid.wet[k] * 0.9).multiplyScalar(0.8 + 0.3 * hash(k));
        if (grid.clump[k] && hash(k * 3) > 0.35) return out.copy(HAY).multiplyScalar(0.8 + 0.5 * hash(k));
        const d = grid.dir[k];
        return (d ? out.copy(d % 2 ? LIGHT : DARK) : out.copy(RIM)).multiplyScalar(0.95 + 0.1 * hash(k));
      }
    });
    run.group.add(w.mesh.mesh);
    // the tufts and the flowers, one a cell (every other one on a phone)
    const tufts = w.tufts = new THREE.InstancedMesh(tuftGeometry(phone ? 6 : 11), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), phone ? n / 2 : n);
    const blooms = []; for (let k = 0; k < n; k++) if (grid.mask[k] === MASK_BLOCKED) blooms.push(k);
    w.blooms = new Map(blooms.map((k, i) => [k, i]));
    const flowers = w.flowers = new THREE.InstancedMesh(flowerGeometry(), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }), blooms.length), palette = [0xe0393f, 0xf6d65c, 0xa06ad0, 0xff9a2e, 0xf7f5ee];
    w.y = new Float32Array(n);
    for (let k = 0; k < n; k++) {
      const p = F.toWorld((k % grid.cols + 0.5) * grid.cell, (Math.floor(k / grid.cols) + 0.5) * grid.cell); w.y[k] = surfaceHeight(p.x, p.z);
      const dry = 0.85 + 0.35 * hash(k + 7), wet = grid.wet[k];
      if (!phone || !((k + Math.floor(k / grid.cols)) % 2)) tufts.setColorAt(phone ? k >> 1 : k, _c.setRGB((0.105 - 0.055 * wet) * dry, (0.235 - 0.08 * wet) * (0.85 + 0.3 * hash(k + 3)), (0.045 - 0.005 * wet) * dry));
    }
    blooms.forEach((k, i) => { const u = k % grid.cols, v = Math.floor(k / grid.cols), b = MOW.beds.reduce((m, q) => { const d = Math.hypot((u + 0.5) * grid.cell - q.u, (v + 0.5) * grid.cell - q.v) / q.r; return d < m ? d : m; }, 9); flowers.setColorAt(i, _c.set(palette[Math.min(4, Math.floor(b * 4.99))])); }); // (planted in rings)
    for (const m of [tufts, flowers]) { m.frustumCulled = false; m.receiveShadow = true; run.group.add(run.storage(m)); }
    flowers.castShadow = true;
    // the beds' rims of cobbles
    const stones = []; for (const b of MOW.beds) for (let i = 0; i < Math.round(b.r * 26); i++) { const a = (i / Math.round(b.r * 26)) * Math.PI * 2, q = at(b.u + Math.cos(a) * (b.r + 0.04), b.v + Math.sin(a) * (b.r + 0.04)); stones.push(painted(new THREE.DodecahedronGeometry(0.105, 0), i % 3 ? 0x8d8c86 : 0x77766f).scale(1.05, 0.75, 1).rotateY(i).translate(q.x, q.y + 0.055, q.z)); }
    const rims = new THREE.Mesh(mergeGeometries(stones), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.9 })); for (const s of stones) s.dispose(); rims.castShadow = rims.receiveShadow = true; run.group.add(rims);
    // the trailer: solid for the mower
    const T = MOW.trailer, tp = at(T.u, T.v);
    w.trailer = buildTrailer(); w.trailer.group.position.set(tp.x, tp.y, tp.z); run.group.add(w.trailer.group); w.tp = tp;
    const body = { x: tp.x, z: tp.z, prevX: tp.x, prevZ: tp.z, y: tp.y, sin: 0, cos: 1, halfW: T.half.u + 0.25, halfL: T.half.v + 0.1, mass: 9000, vx: 0, vz: 0, angularVel: 0, parked: 'mission' };
    run.hooks.trafficBodies?.push(body); run.trafficBodies.push(body);
    // the hedgehog, the blanket, the alphorns
    w.hog = buildHedgehog(); w.blanket = buildBlanket(); run.group.add(w.hog.group, w.blanket);
    w.ground = (_o, x, z) => surfaceHeight(x, z) + 0.02;
    w.cast = new Cast(run, 6);
    w.me = w.cast.add({ model: chosenFigure(), me: true, outfit: 'gardener', seed: 0.3 });
    w.pair = [w.cast.add({ model: phone ? null : 'f01', seed: 0.4, female: true }), w.cast.add({ model: phone ? null : 'm02', seed: 0.6 })];
    w.horns = HORNS.map((h, i) => { const q = at(h.u, h.v), yaw = Math.atan2(-1, (MOW.size.v / 2 - h.v) / 26), m = new THREE.Mesh(alphornGeometry(1.42), mat(0xd6b27a, { roughness: 0.42 })), f = w.cast.add({ model: phone ? 'm02' : ['m04', 'f04', 'm02'][i], outfit: 'alphorn', seed: 0.2 + i * 0.3, female: !phone && i === 1 }); m.castShadow = true; m.rotation.set(0, yaw, 0); run.group.add(m); return { ...q, yaw, m, f }; });
    // where the deck will go
    w.guides = [1, -1].map(() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9 * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage)); const idx = []; for (let i = 0; i < 8; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); g.setIndex(idx); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: GOOD, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 5; run.group.add(m); return m; });
    w.hud = rescueHud(run, [{ id: 'lane', label: 'Lane', colour: '#4ade80', band: [0.8, 1] }, { id: 'load', label: 'Blades', colour: '#cfe3ff', band: [0, 0.6] }, { id: 'box', label: 'Grass box', colour: '#8fcf5a', band: [MOW.box.good, 1] }]);
    run.actions([{ id: 'deck', role: 'act', label: 'Deck up / down', touchLabel: 'Deck', icon: 'i-mower', keyboard: false, run: () => mowing.deck(run) }], { replace: false });
    run.button('up', null);
    run.cleanups.push(() => { run.hooks.mixWeather?.(null, 0); });
    w.chase = [car.chaseDistance, car.chaseHeight];
  },
  reset(run) {
    const w = run.work, g = run.state.game;
    // (the new state's map shown by the same mesh)
    for (const key of ['h', 'mask', 'dir', 'clump', 'wet']) w.grid[key].set(g.grid[key]);
    g.grid = w.grid; w.grid.dirty = null;
    w.mesh.refresh(); mowing.instances(run, 0, w.grid.cols - 1, 0, w.grid.rows - 1);
    w.heap = 0; w.look = 0; w.tipFrom = null; w.hogYaw = 0; w.picnicAt = null; w.hornsOn = 0; w.eye = null;
    w.pair.forEach((f) => { f.placed = false; });
    w.hud.clear(); w.hud.root.hidden = false;
    run.hooks.mixWeather?.(null, 0);
    run.workParticles?.clear?.();
    mowing.handling(run, false);
  },
  teardown(run) { run.hooks.cameraSystem.orbitYawOffset = 0; },
  key(run, e) {
    if (e.code !== 'Space' || run.phase === 'intro') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!e.repeat) mowing.deck(run);
  },
  place(run) { const car = run.hooks.controllerManager.entities.car, w = run.work, p = F.toGrid(car.position.x, car.position.z, w.g), f = F.dirToGrid(Math.sin(car.heading), Math.cos(car.heading), w.f); return { u: p.u, v: p.v, a: Math.atan2(f.v, f.u) }; },
  deck(run) {
    const g = run.state?.game;
    if (!g || g.done || g.tip > 0 || g.stop > 0 || !live(run) || run.hooks.controllerManager.activeMode !== 'car') return;
    toggleDeck(g, mowing.place(run)); mowing.handling(run, g.down);
    run.audio?.thump?.(0.08);
  },
  /** The deck down: slower, and it turns wider */
  handling(run, down) { const d = run.vehicle.drive, q = down ? MOW.down : MOW.up; if (d.speed !== q.speed) Object.assign(d, q); },
  /** The tufts and flowers of the cells [i0..i1] x [j0..j1]: standing, torn or cut */
  instances(run, i0, i1, j0, j1) {
    const w = run.work, G = w.grid, half = QUALITY.mobile;
    for (let j = Math.max(0, j0); j <= Math.min(G.rows - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(G.cols - 1, i1); i++) {
      const k = j * G.cols + i, bloom = w.blooms.get(k), up = G.h[k] > 0.01;
      const drawn = !(half && (i + j) % 2), on = up && bloom === undefined && drawn;
      if (on || bloom !== undefined) {
        const p = F.toWorld((i + 0.5 + (hash(k) - 0.5) * 0.7) * G.cell, (j + 0.5 + (hash(k + 1) - 0.5) * 0.7) * G.cell), s = bloom === undefined ? (0.72 + 0.5 * hash(k + 5)) * Math.min(1.9, G.h[k] * (1 + 0.25 * G.wet[k])) : 0.85 + 0.4 * hash(k), wide = bloom === undefined ? (half ? 1.5 : 1.12) : 1;
        _m.compose(_p.set(p.x, w.y[k] + 0.02, p.z), _q.setFromAxisAngle(UP, hash(k + 2) * 6.28), _s.set(wide, s, wide));
      }
      if (drawn) w.tufts.setMatrixAt(half ? k >> 1 : k, on ? _m : ZERO);
      if (bloom !== undefined) { if (!up) _m.compose(_p.set(_m.elements[12], w.y[k] + 0.03, _m.elements[14]), _q, _s.set(1.1, 0.2, 1.1)); w.flowers.setMatrixAt(bloom, _m); }
    }
    w.tufts.instanceMatrix.needsUpdate = true; w.flowers.instanceMatrix.needsUpdate = true;
  },
  update(run, ctx, dt, cm) {
    const w = run.work, g = run.state.game, car = cm.entities.car, p = mowing.place(run);
    w.t += dt;
    if (run.phase === 'running' && ctx.mode === 'car') {
      for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 60) if (stepMow(g, p, car.speed || 0, Math.min(left, 1 / 60)).hold) { car.speed = 0; car.vx = car.vz = 0; }
      if (g.down !== w.wasDown) { w.wasDown = g.down; mowing.handling(run, g.down); }
      // (the wheel let go: the machine settles into its lane)
      if (!cm.keys.left && !cm.keys.right) car.heading = wrapPi(car.heading - gardenersEye(g, p, car.speed || 0, dt));
      if (g.done && run.index >= 3) { run.state.look += dt; car.speed *= Math.exp(-6 * dt); }
      for (const e of g.events) mowing.event(run, e, car);
      g.events.length = 0;
      const rain = rainOf(g.t), cloud = clamp((g.t - MOW.rain.from + 80) / 80, 0, 1);
      if (!g.done) run.hooks.mixWeather?.('rain', rain > 0 ? 0.55 + 0.45 * rain : 0.5 * cloud);
      mowing.clippings(run, car, dt);
    }
    w.sound.set(live(run) && g.down && g.stop <= 0 ? 0.25 + 0.5 * clamp(g.load, 0, 1.2) : 0, 0.5 - 0.12 * clamp(g.load, 0, 1.3));
    const d = w.grid.dirty;
    if (d) mowing.instances(run, d.i0, d.i1, d.j0, d.j1);
    w.mesh.update(dt);
    const v = g.view, q = g.down && g.fill > 0.04 ? g.quality : g.down && v ? laneQuality(v, offAxis(p.a)) : 0, wd = g.lane ? `${Math.round(g.lane.m)} m` : '';
    w.hud.update(dt, { points: g.points, mult: multiplier(g.streak), rows: {
      lane: { f: q, text: wd, colour: q >= 0.8 ? '#4ade80' : q >= 0.5 ? '#ffc83d' : '#f87171' },
      load: { f: g.load / 1.75, low: g.load > MOW.over, colour: g.load > MOW.over ? '#f87171' : g.load > 0.95 ? '#ffc83d' : '#cfe3ff' },
      box: { f: g.box / MOW.box.room, text: `${Math.min(100, Math.round((100 * g.box) / MOW.box.room))} %`, low: g.full, colour: g.full ? '#f87171' : g.box > MOW.box.room * MOW.box.good ? '#ffc83d' : '#8fcf5a' } } });
  },
  event(run, e, car) {
    const w = run.work, H = w.hud, fx = Math.sin(car.heading), fz = Math.cos(car.heading);
    if (e.kind === 'lane') { H.flash(e.grade === 2 ? msg('Perfect lane +{n}', 'Perfekte Bahn +{n}', { n: e.got }) : e.grade === 1 ? msg('Good lane +{n}', 'Gute Bahn +{n}', { n: e.got }) : msg('Crooked lane +{n}', 'Krumme Bahn +{n}', { n: e.got }), e.grade === 2 ? 'is-gold' : e.grade ? 'is-good' : '', 1.5); if (e.grade === 2) chime(run); }
    else if (e.kind === 'start') H.flash(msg('Clean start +{n}', 'Sauber angesetzt +{n}', { n: e.got }), 'is-good', 0.9);
    else if (e.kind === 'crooked') H.flash(e.gap ? 'A strip is left standing!' : 'Not straight!', 'is-bad', 1.1);
    else if (e.kind === 'torn') { H.flash(e.wet ? 'Too fast in the wet grass: torn!' : 'Too fast: torn!', 'is-bad', 1.8); run.audio?.thump?.(0.35); w.shake.kick(0.012, { seconds: 0.4 }); }
    else if (e.kind === 'full') { H.flash('The box is full: the grass stays lying', 'is-bad', 2.4); tone(run, [[620, 0, 0.12], [620, 0.2, 0.12]], { level: 0.06 }); }
    else if (e.kind === 'tipped') { w.tipFrom = null; H.flash(e.got ? msg('A full box! +{n}', 'Voller Korb! +{n}', { n: e.got }) : 'Emptied', e.got ? 'is-gold' : 'is-good', 1.6); w.heap = Math.min(1, w.heap + e.fill * 0.36); }
    else if (e.kind === 'bed') { H.flash(msg('The flower bed! −{n}', 'Das Blumenbeet! −{n}', { n: e.cost }), 'is-bad', 1.8); run.audio?.thump?.(0.3); }
    else if (e.kind === 'hog') H.flash('Something rustles: a hedgehog!', 'is-gold', 2.4);
    else if (e.kind === 'hogStop') { H.flash('Blades stopped just in time', 'is-bad', 2.4); run.audio?.thump?.(0.5); }
    else if (e.kind === 'hogSafe') { H.flash(msg('The hedgehog is through +{n}', 'Der Igel ist drüben +{n}', { n: e.got }), 'is-gold', 2); chime(run); }
    else if (e.kind === 'picnic') H.flash(msg('They move onto the short grass +{n}', 'Sie ziehen auf den kurzen Rasen um +{n}', { n: e.got }), 'is-good', 2.2);
    else if (e.kind === 'picnicUp') H.flash('You have startled them off their blanket', 'is-bad', 2);
    else if (e.kind === 'rain') H.flash('The first drops: wet grass is heavier', 'is-bad', 2.6);
    else if (e.kind === 'mown') { H.flash('The lawn is short!', 'is-gold', 2.2); chime(run); }
    if (e.kind === 'torn') { const pb = particles(run); for (let i = 0; i < 16 * FX_SHARE; i++) lump(pb, { x: car.position.x + fx * 1.5 + (Math.random() - 0.5) * 1.4, y: car.position.y + 0.25, z: car.position.z + fz * 1.5 + (Math.random() - 0.5) * 1.4 }, { x: car.position.x + fx * 2.2 + (Math.random() - 0.5) * 3, y: car.position.y + 0.05, z: car.position.z + fz * 2.2 + (Math.random() - 0.5) * 3 }, 0.55, { size: 0.09, grow: 0.05, r: 0.12, g: 0.24, bl: 0.05, alpha: 1 }); }
  },
  /** Grass flying: a little about the deck, out of the box into the trailer when it is tipped */
  clippings(run, car, dt) {
    const w = run.work, g = run.state.game, pb = particles(run), h = car.heading, fx = Math.sin(h), fz = Math.cos(h), lx = fz, lz = -fx;
    if (g.down && g.fill > 0.1 && car.speed > 0.4) {
      w.clip += dt * (18 + 40 * Math.min(1.4, g.load)) * FX_SHARE;
      while (w.clip >= 1) { w.clip--; const s = Math.random() < 0.5 ? 1 : -1, r = Math.random(), a = { x: car.position.x + fx * (1.2 + r * 0.7) + lx * s * 0.74, y: car.position.y + 0.1, z: car.position.z + fz * (1.2 + r * 0.7) + lz * s * 0.74 }; lump(pb, a, { x: a.x + lx * s * (0.2 + r * 0.5) - fx * 0.3, y: a.y - 0.05, z: a.z + lz * s * (0.2 + r * 0.5) - fz * 0.3 }, 0.28 + 0.15 * r, { size: 0.035, grow: 0.03, r: 0.2, g: 0.4 + 0.1 * r, bl: 0.07, alpha: 1 }); }
    }
    const v = run.vehicle, k = g.tip > 0 ? clamp(g.tip / MOW.box.tipS, 0, 1) : 0;
    if (k > 0.42 && k < 0.88) {
      w.clip += dt * 130 * FX_SHARE;
      v.hopper.getWorldPosition(_a);
      while (w.clip >= 1) { w.clip--; lump(pb, { x: _a.x + (Math.random() - 0.5) * 0.9, y: _a.y - 0.1 * Math.random(), z: _a.z + (Math.random() - 0.5) * 0.9 }, { x: w.tp.x + (Math.random() - 0.5) * 1.1, y: w.tp.y + 0.95, z: w.tp.z + clamp(_a.z - w.tp.z, -1.2, 1.2) * 0.8 + (Math.random() - 0.5) * 0.9 }, 0.42 + 0.15 * Math.random(), { size: 0.11 + 0.12 * Math.random(), grow: 0.05, r: 0.17, g: 0.32 + 0.1 * Math.random(), bl: 0.06, alpha: 1 }); }
    }
  },
  /** The machine's own parts: the deck, the box, the player at the wheel */
  machine(run, dt, cm) {
    const w = run.work, g = run.state.game, v = run.vehicle, car = cm.entities.car, up = g.down ? 0 : 1;
    w.lift = (w.lift ?? 1) + clamp(up - (w.lift ?? 1), -4 * dt, 3 * dt);
    v.deck.position.y = 0.17 * ease(w.lift); v.deck.rotation.x = -0.1 * ease(w.lift);
    const t = g.tip / MOW.box.tipS, k = g.tip > 0 ? (t < 0.45 ? t / 0.45 : t < 0.8 ? 1 : (1 - t) / 0.2) : 0;
    const dx = w.tp.x - car.position.x, dz = w.tp.z - car.position.z, s = Math.sin(car.heading), c = Math.cos(car.heading);
    v.tipBox(clamp(k, 0, 1), dx * c - dz * s, dx * s + dz * c);
    w.wheel = (w.wheel || 0) + ((car.steerAngle || 0) - (w.wheel || 0)) * Math.min(1, dt * 12);
    const me = w.me;
    me.shown = seenFromInside(me, !!car.cockpitShown);
    v.group.updateMatrixWorld(true);
    me.rig.ride(v.group, 0, { ...upright(w.seat ??= atWheel(me.rig, v.seat), car.cockpitShown, car.cockpit?.back), look: -w.wheel * 0.6 });
  },
  others(run, dt, ctx) {
    const w = run.work, g = run.state.game, h = g.hog, me = run.hooks.controllerManager.entities.car.position;
    // the hedgehog
    const H = w.hog, q = at(h.u, h.v);
    H.group.visible = h.state === 'out' || h.state === 'scared';
    H.group.position.set(q.x, q.y + 0.03, q.z);
    const walk = h.state === 'out' && !h.near && g.t > 0 ? 1 : 0, yaw = Math.atan2(F.ux * Math.cos(h.yaw || 0) + F.vx * Math.sin(h.yaw || 0), F.uz * Math.cos(h.yaw || 0) + F.vz * Math.sin(h.yaw || 0));
    H.group.rotation.y = yaw + 0.12 * Math.sin(w.t * 3) * walk;
    H.legs.forEach((l, i) => { l.rotation.x = walk * 0.7 * Math.sin(w.t * 15 + (i === 1 || i === 2 ? Math.PI : 0)); });
    H.body.position.y = walk * 0.006 * Math.abs(Math.sin(w.t * 15)); w.curl = (w.curl || 0) + ((walk ? 0 : 1) - (w.curl || 0)) * Math.min(1, dt * 6); H.body.scale.set(1 + 0.06 * w.curl, 1 + 0.08 * w.curl, 1 - 0.18 * w.curl);
    // the two on the blanket
    const P = g.picnic, moving = P.state === 'walk', f = moving ? clamp(P.t / MOW.picnic.walkS, 0, 1) : 0, c = moving ? { u: P.from.u + (P.to.u - P.from.u) * f, v: P.from.v + (P.to.v - P.from.v) * f } : P, bp = at(c.u, c.v), dir = moving ? Math.atan2(P.to.u - P.from.u, P.to.v - P.from.v) : 0;
    w.blanket.visible = !moving; w.blanket.position.set(bp.x, bp.y + 0.02, bp.z); w.blanket.rotation.y = 0.5;
    w.pair.forEach((a, i) => {
      const s = i ? 1 : -1, yw = 0.5 + s * 0.3 + 0.4, x = moving ? bp.x + Math.cos(dir) * s * 0.55 : bp.x + s * 0.42 * Math.cos(0.5), z = moving ? bp.z - Math.sin(dir) * s * 0.55 : bp.z - s * 0.42 * Math.sin(0.5) + 0.1;
      a.shown = true;
      if (!a.placed) { a.place(x, z, yw, w.ground); a.placed = true; }
      if (moving) { a.step(dt, x, z, dir, w.ground); w.sit = 0; } else {
        a.step(dt, x, z, yw, w.ground); w.sit = Math.min(1, (w.sit ?? 1) + dt * 0.9);
        a.strike(POSES.sit, x, bp.y + 0.06, z, _q.setFromAxisAngle(UP, yw), { k: ease(w.sit) });
      }
      a.look(dt, Math.hypot(me.x - x, me.z - z) < 12 ? { x: me.x, y: me.y + 1.5, z: me.z } : null, 0.8);
    });
    // the alphorns: tuning up in turn while one mows, all three once the lawn is short
    w.hornsOn = Math.max(0, (w.hornsOn || 0) - dt);
    w.horns.forEach((o, i) => {
      const { f: a } = o; a.shown = true;
      if (!o.set) { a.place(o.x, o.z, o.yaw, w.ground); o.set = true; }
      a.step(dt, o.x, o.z, o.yaw, w.ground);
      const sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), s = a.rig.s, y = o.y + 1.5 * s, mx = o.x + sn * 0.17, mz = o.z + cs * 0.17;
      o.m.position.set(mx, y, mz);
      for (let n = 0; n < 2; n++) { const d = n ? 0.42 : 0.24, sd = n ? -1 : 1; a.reach(n, _a.set(mx + sn * d + cs * sd * 0.03, y - d * 0.47, mz + cs * d - sn * sd * 0.03), _b.set(cs * sd * 0.8, -0.8, -sn * sd * 0.8), 1); }
      a.look(dt, { x: mx + sn * 3, y: y - 0.6, z: mz + cs * 3 }, 0.6);
    });
    w.cast.flush();
    const T = w.trailer.heap, fill = w.heap; T.visible = fill > 0.02; T.scale.set(MOW.trailer.half.u * 0.95, 0.16 + 0.75 * fill, MOW.trailer.half.v * 0.95);
  },
  after(run, ctx, dt, cm) {
    if (run.disposed || !run.state?.game) return;
    const w = run.work, g = run.state.game, car = cm.entities.car;
    mowing.machine(run, dt, cm);
    mowing.others(run, dt, ctx);
    // the two lines ahead of the deck
    const on = live(run) && run.index < 2 && !car.cockpitShown && g.tip <= 0 && run.phase !== 'intro', v = g.view, p = mowing.place(run), edge = lawnEdge(p.u + Math.cos(p.a) * 3, p.v + Math.sin(p.a) * 3) < 0.6;
    const q = v ? laneQuality(v, offAxis(p.a)) : 1, tint = v?.side === 'gap' && v.fresh > 0.9 ? BAD : q >= 0.99 ? GOOD : q >= 0.6 ? OPEN : BAD;
    w.guides.forEach((m, i) => {
      m.visible = on && edge;
      if (!m.visible) return;
      const s = i ? -1 : 1, fx = Math.sin(car.heading), fz = Math.cos(car.heading), lx = fz, lz = -fx, a = m.geometry.attributes.position;
      for (let j = 0; j <= 8; j++) for (let e = 0; e < 2; e++) { const d = 1.95 + j * 0.85, o = s * (MOW.deck.half + (e ? 0.035 : -0.035)), x = car.position.x + fx * d + lx * o, z = car.position.z + fz * d + lz * o; a.setXYZ(j * 2 + e, x, surfaceHeight(x, z) + 0.3, z); }
      a.needsUpdate = true; m.material.color.setHex(tint); m.material.opacity = g.down ? 0.75 : 0.4;
    });
    // the lawn from above
    if (g.done && run.index >= 3) {
      if (!w.eye) { const c = ctx.camera; w.eye = { p: c.position.clone(), q: c.quaternion.clone(), t: 0 }; w.hud.root.hidden = true; run.hooks.mixWeather?.('fair', 0); alphorns(run); }
      w.eye.t += dt;
      const k = ease(clamp(w.eye.t / 3.2, 0, 1)), a = -0.55 + w.eye.t * 0.035, mid = at(MOW.size.u / 2 + 1.5, MOW.size.v / 2), cam = ctx.camera;
      _a.set(mid.x - Math.cos(a) * 24, mid.y + 25, mid.z + Math.sin(-a) * 24 * 0.9); _m.lookAt(_a, _b.set(mid.x, mid.y, mid.z), UP); _q.setFromRotationMatrix(_m);
      cam.position.lerpVectors(w.eye.p, _a, k); cam.quaternion.slerpQuaternions(w.eye.q, _q, k); cam.updateMatrixWorld();
    }
    w.shake.apply(ctx.camera, dt);
    run.workParticles?.update(dt, ctx.camera);
  }
};
/** A slow chord of the three horns, in F sharp as alphorns are tuned */
function alphorns(run) { tone(run, [[185, 0.8, 2.6], [277.2, 1.4, 2.2], [370, 2.0, 3.2], [466.2, 2.7, 2.4]], { type: 'triangle', level: 0.05 }); }

export const MOWING_FEATURES = { mowing };
