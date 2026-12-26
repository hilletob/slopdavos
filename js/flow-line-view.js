import * as THREE from 'three/webgpu';
import { groundHeight } from './terrain.js';
import { makeCrowd } from './missions-gastro.js';
import { boardPlace, sponsorBoards } from './sponsor-boards.js';
import { FX_SHARE } from './missions-fx.js';
import { waving } from './flag-wave.js';
import { COLUMNS, headingOf, nearLine, placeOn } from './flow-line.js';

// js/flow-line-view.js
// What a line of js/flow-line.js looks like, for the bike (js/missions-bike.js) and the horn sledge (js/missions-rinerhorn.js): its
// surface, exactly the grid one rides on, in pieces along its way, of earth or of snow; the lips' planks and flags, the arches,
// spectators; the dust or the snow thrown up; a camera that follows the line and not the bars, so that a hairpin does not swing it round.

const PIECE = 160, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const _m = new THREE.Matrix4(), _c = new THREE.Color(), _p = {}, _q = {}, _eye = new THREE.Vector3(), _aim = new THREE.Vector3();
export const ARCH = { next: 0xff7a1a, ahead: 0xf2f2f0, done: 0x3fd66b };

// --- The trail -------------------------------------------------------------------------------------------------------------
/** Packed earth, light: the ruts of the tyres along it, small stones (v along the trail, 4 m a turn) */
function earthTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  let r = 11; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#cfcac2'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const l = 120 + rnd() * 130 | 0; g.fillStyle = `rgba(${l},${l - 6},${l - 16},${0.1 + rnd() * 0.2})`; g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 4, 1 + rnd() * 5); }
  for (const [x, w, a] of [[104, 10, 0.2], [142, 12, 0.22], [124, 8, 0.13]]) { g.fillStyle = `rgba(70,58,46,${a})`; for (let y = 0; y < 256; y += 4) g.fillRect(x + Math.sin((y / 256) * 6.283) * 4, y, w, 4); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function plankTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  for (let i = 0; i < 8; i++) { const l = 150 + ((i * 53) % 40); g.fillStyle = `rgb(${l},${l * 0.78 | 0},${l * 0.52 | 0})`; g.fillRect(0, i * 16, 128, 15); g.fillStyle = 'rgba(40,24,10,.75)'; g.fillRect(0, i * 16 + 14, 128, 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** Groomed snow, the runners' grooves along it */
function snowTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#eef3f8'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '140,165,195'},${0.05 + rnd() * 0.12})`; g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 4, 2 + rnd() * 9); }
  for (const x of [96, 106, 138, 148, 118]) { g.fillStyle = 'rgba(105,130,165,.24)'; for (let y = 0; y < 256; y += 4) g.fillRect(x + Math.sin((y / 256) * 6.283) * 5, y, 4, 4); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
/** What it is made of: the texture, the surface's, the rim's and the bank's colour, the roughness, the dust's colour */
export const EARTH = { texture: earthTexture, on: [0.5, 0.37, 0.25], rim: [0.42, 0.33, 0.21], bank: [0.2, 0.25, 0.1], rough: 0.96, dust: [0.62, 0.5, 0.36] };
export const SNOW = { texture: snowTexture, on: [0.9, 0.93, 0.97], rim: [0.7, 0.78, 0.9], bank: [0.86, 0.9, 0.96], rough: 0.9, dust: [0.95, 0.97, 1] };
/** The line's meshes: the grid's columns, and on either side the bank down into the slope */
export function buildSurface(run, S, look = EARTH) { for (const m of surfacePieces(S, look)) run.group.add(m); }
/** One after the other */
export function* surfacePieces(S, look = EARTH) {
  const { c, y, cols } = S, W = cols + 4, ON = look.on, RIM = look.rim, GRASS = look.bank;
  const mat = new THREE.MeshStandardNodeMaterial({ map: look.texture(), vertexColors: true, roughness: look.rough, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  for (let from = 0; from < c.n - 1; from += PIECE) {
    const rows = Math.min(PIECE, c.n - 1 - from) + 1, pos = new Float32Array(rows * W * 3), uv = new Float32Array(rows * W * 2), col = new Float32Array(rows * W * 3), idx = [];
    for (let a = 0; a < rows; a++) {
      const i = from + a, s = i * c.step;
      const put = (j, d, h, C) => {
        const k = a * W + j; placeOn(c, s, d, _p);
        pos[k * 3] = _p.x; pos[k * 3 + 1] = h ?? groundHeight(_p.x, _p.z) - 0.3; pos[k * 3 + 2] = _p.z;
        uv[k * 2] = 0.5 + d / (4 * c.T.half); uv[k * 2 + 1] = s / 4; col.set(C, k * 3);
      };
      for (let j = 0; j < cols; j++) { const u = COLUMNS[j], edge = u < 0 ? c.right[i] : c.left[i]; put(j + 2, u * edge, y[i * cols + j], Math.abs(u) > 0.9 ? RIM : ON); }
      for (const [side, near, far, j] of [[-1, 1, 0, 0], [1, W - 2, W - 1, cols - 1]]) {
        const edge = side < 0 ? c.right[i] : c.left[i], h = y[i * cols + j];
        placeOn(c, s, side * (edge + 0.8), _q);
        put(near, side * (edge + 0.3), h - 0.04, GRASS);
        let foot = clamp((h - groundHeight(_q.x, _q.z)) * 1.3, 0.5, 2.6);
        // (not out over the next leg of a hairpin)
        while (foot > 0.4 && (placeOn(c, s, side * (edge + 0.5 + foot), _q), nearLine(c, _q.x, _q.z, c.T.half + c.T.wall + 0.1, s))) foot -= 0.4;
        put(far, side * (edge + 0.3 + Math.max(0.1, foot)), null, GRASS);
      }
      if (a) for (let j = 0; j < W - 1; j++) { const p = (a - 1) * W + j, q = a * W + j; idx.push(p, q, p + 1, p + 1, q, q + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.name = 'FlowLine'; m.receiveShadow = true;
    yield m;
  }
}
/** The lips: planks up to the edge, their two sides, a flag at each corner */
export function buildLips(run, S) {
  const { c } = S, tables = c.features.filter((f) => f.kind === 'table'), wide = 1.15, pos = [], uv = [], idx = [];
  const quad = (P, U) => { const b = pos.length / 3; for (let i = 0; i < 4; i++) { pos.push(...P[i]); uv.push(...U[i]); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  const at = (s, d, h) => { placeOn(c, s, d, _p); return [_p.x, S.at(s, d) + h, _p.z]; };
  const poles = [], colour = new THREE.MeshBasicNodeMaterial({ color: 0xff7a1a, side: THREE.DoubleSide });
  for (const f of tables) {
    const end = f.s0 + f.T.lip, n = 8, from = f.s0 + 1.2;
    for (let i = 0; i < n; i++) {
      const a = from + ((end - from) * i) / n, b = from + ((end - from) * (i + 1)) / n;
      quad([at(a, -wide, 0.05), at(a, wide, 0.05), at(b, wide, 0.05), at(b, -wide, 0.05)], [[0, a], [1, a], [1, b], [0, b]]);
    }
    quad([at(end, -wide, 0.05), at(end, wide, 0.05), at(end + 0.02, wide, -0.25), at(end + 0.02, -wide, -0.25)], [[0, 0], [1, 0], [1, 0.3], [0, 0.3]]);
    for (const side of [-1, 1]) { placeOn(c, end, side * (c.T.half + 0.15), _q); poles.push([_q.x, S.at(end, side * c.T.half), _q.z, _q.h, side]); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const wood = new THREE.Mesh(g, new THREE.MeshStandardNodeMaterial({ map: plankTexture(), roughness: 0.85, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  wood.name = 'FlowLineLips'; wood.receiveShadow = true;
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 5).translate(0, 0.75, 0), new THREE.MeshStandardNodeMaterial({ color: 0x2a2d33, roughness: 0.6 }), poles.length);
  const cloth = new THREE.InstancedMesh(waving(new THREE.PlaneGeometry(0.42, 0.28, 4, 1).translate(0.23, 1.32, 0), colour, 0.02), colour, poles.length);
  poles.forEach(([x, h, z, yaw, side], i) => { _m.makeRotationY(yaw + (side < 0 ? Math.PI : 0)).setPosition(x, h - 0.05, z); pole.setMatrixAt(i, _m); cloth.setMatrixAt(i, _m); });
  pole.frustumCulled = cloth.frustumCulled = false; pole.name = cloth.name = 'FlowLineFlags';
  run.group.add(wood, run.storage(pole), run.storage(cloth));
}

export function buildArches(run, S, cps) {
  const wide = S.c.T.half + 0.8;
  // two posts and a banner over the trail, one instanced mesh
  const parts = [new THREE.BoxGeometry(0.16, 3.4, 0.16).translate(wide, 1.7, 0), new THREE.BoxGeometry(0.16, 3.4, 0.16).translate(-wide, 1.7, 0), new THREE.BoxGeometry(wide * 2 + 0.3, 0.6, 0.08).translate(0, 3.2, 0)];
  const arches = new THREE.InstancedMesh(mergeBoxes(parts), new THREE.MeshStandardNodeMaterial({ roughness: 0.6 }), cps.length);
  cps.forEach((q, i) => { arches.setMatrixAt(i, _m.makeRotationY(Math.atan2(q.tx, q.tz)).setPosition(q.x, S.at(q.s, 0) - 0.15, q.z)); arches.setColorAt(i, _c.set(ARCH.ahead)); });
  arches.castShadow = true; arches.frustumCulled = false; arches.name = 'FlowLineArches';
  run.group.add(run.storage(arches));
  // the advertising beside the last arches, facing the rider
  run.group.add(sponsorBoards(cps.slice(-4).flatMap((q, i) => { const h = Math.atan2(q.tx, q.tz); return [1, -1].map((side) => boardPlace(groundHeight, q.x + Math.cos(h) * (wide + 2) * side, q.z - Math.sin(h) * (wide + 2) * side, h + Math.PI, { w: 2.8, h: 0.8, who: (i + (side > 0 ? 1 : 0)) % 2 })); })));
  return arches;
}
function mergeBoxes(parts) {
  const pos = [], nor = [], idx = [];
  for (const g of parts) { const base = pos.length / 3; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (const i of g.index.array) idx.push(base + i); g.dispose(); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setIndex(idx);
  return geo;
}
/** A few people beside two of the jumps and at the finish */
export function buildCrowds(run, S) {
  const { c } = S, tables = c.features.filter((f) => f.kind === 'table'), spots = [0.3, 0.72].map((k) => { const f = tables[Math.round(k * (tables.length - 1))]; return f.s0 + f.T.lip + f.T.top; });
  return [...spots, c.length - 6].map((s, n) => {
    const p = placeOn(c, s, 0, {}), g = new THREE.Group();
    const at = [[-2.1, -1.2], [-2.4, 0.1], [-2, 1.3], [2.2, 0.4]].map(([out, ahead], i) => {
      const side = out + Math.sign(out) * c.T.half;
      const x = Math.cos(p.h) * side + Math.sin(p.h) * ahead, z = -Math.sin(p.h) * side + Math.cos(p.h) * ahead;
      return { x, z, y: groundHeight(p.x + x, p.z + z), yaw: Math.atan2(-x, -z), female: i % 2 === 1, figure: ['m04', 'f04', 'm02', 'f01'][(i + n) % 4] };
    });
    // (each on their own ground: one group a person's height, the slope is steep)
    const people = at.map((q) => { const one = new THREE.Group(); one.position.set(p.x + q.x, q.y, p.z + q.z); g.add(one); return makeCrowd([{ x: 0, z: 0, yaw: q.yaw, female: q.female, figure: q.figure }], one); });
    run.group.add(g);
    return { x: p.x, z: p.z, group: g, people };
  });
}

// --- Sounds and dust --------------------------------------------------------------------------------------------------------
/** Tyres over dirt, runners over ice: a short rasp of filtered noise */
export function rasp(run, level = 0.4) {
  const A = run.audio;
  if (!A?.live) return;
  const ctx = A.audio.context, now = ctx.currentTime, src = A._noiseSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
  bp.type = 'bandpass'; bp.Q.value = 1.8;
  bp.frequency.setValueAtTime(1500, now); bp.frequency.exponentialRampToValueAtTime(650, now + 0.45);
  g.gain.setValueAtTime(0.001, now); g.gain.exponentialRampToValueAtTime(level, now + 0.04); g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
  src.connect(bp).connect(g).connect(A.audio.mix);
  src.start(now, Math.random()); src.stop(now + 0.55);
}
export function dust(run, c, r, n, out = 0, look = EARTH) {
  const pb = run.workParticles, h = headingOf(c, r.s), [red, green, blue] = look.dust; placeOn(c, r.s, r.d, _p);
  for (let i = 0; i < n * FX_SHARE; i++) {
    const a = Math.random() * 6.3, v = 0.4 + Math.random() * 1.4;
    pb.spawn({ x: _p.x - Math.sin(h) * 0.5, y: r.y + 0.12, z: _p.z - Math.cos(h) * 0.5, vx: Math.sin(h) * r.v * 0.3 + Math.cos(a) * v + Math.cos(h) * out, vy: 0.5 + Math.random() * 1.1, vz: Math.cos(h) * r.v * 0.3 + Math.sin(a) * v - Math.sin(h) * out, gravity: 0.8, drag: 1.4, life: 0.7 + Math.random() * 0.6, size0: 0.15, size1: 1.1, alpha: 0.26, r: red, g: green, b: blue, kind: 'smoke' });
  }
}

/** Behind the rider along the line, a little above the wall; it looks through the bend, and lets a jump rise in the picture. `w`: { S, eye, look, camOn } */
const CAM = { back: 5.4, fast: 0.13, up: 2.15, ahead: 5 };
export function followLine(w, r, cam, dt) {
  const { S } = w, c = S.c, back = CAM.back + CAM.fast * r.v, s = r.s - back, over = Math.min(0, s), want = _eye, aim = _aim;
  placeOn(c, Math.max(0, s), r.d * 0.55, _p);
  want.set(_p.x + Math.sin(_p.h) * over, 0, _p.z + Math.cos(_p.h) * over);
  // (in a hairpin the way back is not the way behind: half of each keeps the bike in the picture)
  const h = headingOf(c, r.s); placeOn(c, r.s, r.d, _q);
  want.x += (_q.x - Math.sin(h) * back - want.x) * 0.45; want.z += (_q.z - Math.cos(h) * back - want.z) * 0.45;
  const floor = Math.max(groundHeight(want.x, want.z), S.at(Math.max(0, s), 0));
  want.y = Math.max(floor + 1.5, S.at(r.s, 0) + CAM.up + (r.y - S.at(r.s, r.d)) * 0.4);
  placeOn(c, Math.min(c.length, r.s + (r.crashT > 0 ? 0.5 : CAM.ahead * (0.35 + 0.65 * Math.min(1, r.v / 8)))), r.d * 0.6, _p);
  aim.set(_q.x + (_p.x - _q.x) * 0.7, r.y + 0.95, _q.z + (_p.z - _q.z) * 0.7);
  if (!w.camOn || w.eye.distanceTo(want) > 20) { w.eye.copy(want); w.look.copy(aim); } else { w.eye.lerp(want, ease(6.5, dt)); w.look.lerp(aim, ease(11, dt)); }
  w.camOn = true;
  cam.position.copy(w.eye);
  cam.lookAt(w.look);
  cam.updateMatrixWorld();
}
