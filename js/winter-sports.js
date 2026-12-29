import * as THREE from 'three/webgpu';
import { attribute, float, max, mix, normalWorld, positionGeometry, positionLocal, select, smoothstep, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SKI_PISTES } from './ski-pistes-data.js';
import { groundHeight } from './terrain.js';
import { winter, isWinter } from './season.js';
import { QUALITY, LIVE } from './quality.js';
import { BOARD_TOES, DressedCrowd, POSES, STANCE, Poser, bakeFigure, between } from './mission-people.js';
import { bodies, coarse, crowdModel, swapGeometry, whenPeople } from './character/baked.js';
import { STANDS } from './character/footwear.js';
import { carving } from './character/moves.js';
import { bodyOnPath, HALT_FOR, planAside, PLAN_EVERY, pathFrame } from './ski-avoid.js';
import { layOnSnow, snowLift } from './snow-surface.js';
import { Victim } from './ski-victim.js';
import { onWay, riderClothes, waysOf } from './lift-exits.js';

// js/winter-sports.js
// Skiers and snowboarders on the downhill runs (js/ski-pistes-data.js), in winter and near the camera only.
// - A small population (up to MAX) lives within RADIUS of the camera: each rides a run down in linked turns (a sine
//   across the run's fall line: short swings, long carved arcs, the boarders' heel- and toe-side turns), leaning into
//   every turn as far as its speed and radius ask (atan(a / g)), crouched lower in the turn, the skiers planting the
//   inside pole as they change edges. They give way (js/ski-avoid.js) to the player, to vehicles standing about and to
//   whoever is below them: their line shifts across the run, or they brake. At the foot of a run they carry on down the next one (OSM: the runs passing
//   within 30 m, tools/fetch-ski-pistes.mjs), else they reappear at a run out of sight (as if back from the lift).
// - Whoever gets off a chair or a T-bar near the camera (fromLift, told by js/lift-lines.js) rides on as one of them: straight on out of the
//   next chair's way, a moment's wait (the boarders have a binding to close), then down one of the runs (js/lift-exits.js).
// - The nearest few (DRESSED, not on the phone) are the game's converted people in ski clothes (js/mission-people.js
//   DressedCrowd: two figures, a man and a woman, one draw each), every one posed for their turn: the knees and the hips
//   into it, the trunk upright over them, the inside ski ahead, the hands with the poles; the boarders turned along
//   their board, crouched over the toe or the heel edge. Their models are fetched once somebody skis near the camera.
// - The others are cheap rigid figures in the same clothes, helmet and goggles, on skis with poles or on a board: one
//   merged geometry for both kinds (the other kind's triangles collapse per instance), instanced: a near level of
//   detail (the new people's body frozen in its stance, js/character/baked.js, casting shadows) and a far one with a
//   tenth of its triangles, so two draw calls. Until the people's library is there the lofted body, boxes and tubes.

const MAX = QUALITY.skiers; // figures at most (72; 24 on the mobile profile, js/quality.js)
const RADIUS = 750; // around the camera (m)
const NEAR = 110; // the detailed figures within this distance
const DRESSED = QUALITY.mobile ? 0 : 55; // the posed people within this one ...
const MAX_DRESSED = 8; // ... so many of either figure at most
const FAR = 1100; // none drawn beyond
const SAMPLE = 25; // spawn points along the runs every SAMPLE m
const CELL = 250;
const G = 9.81;
const ON_PISTE = 0.24; // m over the terrain: the piste is a ribbon 0.22 m over it, drawn a little towards the camera (js/ski-pistes.js)

// --- Figures ----------------------------------------------------------------------------------------------------------
// Local frame: +z forward (the direction of travel), +y up, +x left; the feet at y = 0.
// Parts: 0 jacket, 1 trousers, 2 accent (helmet, skis, board), 3 skin, 4 dark (boots, gloves, goggle frame),
// 5 pole metal, 6 goggle lens
const PART = { jacket: 0, pants: 1, accent: 2, skin: 3, dark: 4, metal: 5, lens: 6 };

function withAttributes(g, part, kind, poleSide = 0, poleFrom = null, poleTo = null) {
  const geo = g.index ? g.toNonIndexed() : g;
  if (geo !== g) g.dispose();
  geo.deleteAttribute('uv');
  const n = geo.attributes.position.count;
  // figure = (part, kind, pole): the kind of figure the vertex belongs to (0 skier, 1 snowboarder); pole: along the
  // pole (0 at the hand, 1 at the tip), signed by its side (+1 left, -1 right), 0 elsewhere. (One vertex buffer:
  // WebGPU allows 8 in all, the instance matrix and the per-instance look and pose included.)
  const f = new Float32Array(n * 3);
  const p = geo.attributes.position, len = poleFrom ? poleFrom.distanceTo(poleTo) : 1, v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    f[i * 3] = part; f[i * 3 + 1] = kind;
    f[i * 3 + 2] = poleSide ? poleSide * Math.min(1, v.fromBufferAttribute(p, i).distanceTo(poleFrom) / len) : 0;
  }
  geo.setAttribute('figure', new THREE.Float32BufferAttribute(f, 3));
  return geo;
}

class FigureBuilder {
  constructor(detail) { this.detail = detail; this.parts = []; }
  // A tube from a to b, radii ra → rb, its cross-section squashed to `flat` across (along local x of the tube)
  tube(a, b, ra, rb, part, kind, { flat = 1, pole = 0 } = {}) {
    const seg = this.detail ? 8 : 4;
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const len = A.distanceTo(B);
    const g = new THREE.CylinderGeometry(rb, ra, len, seg, 1, false);
    g.scale(1, 1, flat);
    g.translate(0, len / 2, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    g.applyQuaternion(q);
    g.translate(A.x, A.y, A.z);
    this.parts.push(withAttributes(g, part, kind, pole, A, B));
  }
  box(c, s, part, kind, rot = [0, 0, 0]) {
    const g = new THREE.BoxGeometry(...s);
    g.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)));
    g.translate(...c);
    this.parts.push(withAttributes(g, part, kind));
  }
  sphere(c, r, part, kind, { top = false, scale = [1, 1, 1] } = {}) {
    const g = new THREE.SphereGeometry(r, this.detail ? 10 : 5, this.detail ? (top ? 4 : 7) : 3, 0, Math.PI * 2, 0, top ? Math.PI * 0.55 : Math.PI);
    g.scale(...scale);
    g.translate(...c);
    this.parts.push(withAttributes(g, part, kind));
  }
  build() {
    const g = mergeGeometries(this.parts, false);
    this.parts.forEach((p) => p.dispose());
    g.computeBoundingSphere();
    return g;
  }
}

function addSkier(f, near) {
  const K = 0;
  for (const s of [1, -1]) {
    const x = 0.11 * s;
    f.box([x, 0.025, 0.02], [0.085, 0.028, 1.62], PART.accent, K); // ski
    if (near) f.box([x, 0.06, 0.88], [0.085, 0.024, 0.16], PART.accent, K, [-0.5, 0, 0]); // its tip
    f.box([x, 0.15, 0.0], [0.12, 0.24, 0.3], PART.dark, K); // boot
    f.tube([x, 0.24, 0.04], [0.12 * s, 0.56, 0.24], 0.06, 0.065, PART.pants, K); // shin
    f.tube([0.12 * s, 0.56, 0.24], [0.1 * s, 0.9, 0.0], 0.07, 0.085, PART.pants, K); // thigh
    f.tube([0.2 * s, 1.32, 0.12], [0.26 * s, 1.1, 0.3], 0.055, 0.05, PART.jacket, K); // upper arm
    f.tube([0.26 * s, 1.1, 0.3], [0.25 * s, 1.03, 0.5], 0.05, 0.045, PART.jacket, K); // forearm
    if (near) {
      f.box([0.25 * s, 1.02, 0.53], [0.08, 0.09, 0.1], PART.dark, K); // glove
      f.tube([0.25 * s, 1.04, 0.53], [0.33 * s, 0.04, -0.32], 0.011, 0.009, PART.metal, K, { pole: s }); // pole
    }
  }
  f.tube([0, 0.84, 0.0], [0, 1.36, 0.15], 0.16, 0.185, PART.jacket, K, { flat: 0.68 }); // torso
  if (near) f.tube([0, 1.34, 0.15], [0, 1.45, 0.18], 0.05, 0.05, PART.skin, K); // neck
  f.sphere([0, 1.54, 0.2], 0.1, PART.skin, K, { scale: [0.92, 1.08, 1] }); // head
  f.sphere([0, 1.555, 0.19], 0.125, PART.accent, K, { top: true, scale: [0.95, 1, 1.1] }); // helmet
  if (near) {
    f.box([0, 1.53, 0.305], [0.2, 0.065, 0.03], PART.lens, K); // goggles
    f.box([0, 1.53, 0.29], [0.215, 0.08, 0.02], PART.dark, K); // their frame
  }
}

function addBoarder(f, near) {
  const K = 1;
  // Board along the direction of travel (+z), the rider standing across it: regular, the left foot ahead, facing -x (the
  // toe side; T the way he faces). (js/missions-splitboard.js stands its rider at the transition the same way.)
  const T = -1;
  f.box([0, 0.022, 0], [0.27, 0.022, 1.36], PART.accent, K);
  if (near) for (const e of [1, -1]) f.box([0, 0.05, 0.73 * e], [0.27, 0.02, 0.14], PART.accent, K, [0.45 * e, 0, 0]);
  for (const e of [1, -1]) {
    const z = 0.25 * e;
    f.box([0.0, 0.13, z], [0.28, 0.22, 0.13], PART.dark, K); // boot (and binding)
    f.tube([0.02 * T, 0.22, z], [0.2 * T, 0.52, z * 0.85], 0.06, 0.065, PART.pants, K); // shin
    f.tube([0.2 * T, 0.52, z * 0.85], [0.0, 0.86, z * 0.5], 0.07, 0.085, PART.pants, K); // thigh
    f.tube([0.06 * T, 1.3, 0.19 * e], [0.12 * T, 1.12, 0.42 * e], 0.055, 0.05, PART.jacket, K); // upper arm, out for balance
    f.tube([0.12 * T, 1.12, 0.42 * e], [0.18 * T, 1.0, 0.6 * e], 0.05, 0.045, PART.jacket, K); // forearm
    if (near) f.box([0.18 * T, 0.99, 0.63 * e], [0.1, 0.09, 0.08], PART.dark, K); // glove
  }
  f.tube([0, 0.84, 0], [0.12 * T, 1.34, 0.03], 0.17, 0.19, PART.jacket, K, { flat: 1.45 }); // torso, wide along z
  if (near) f.tube([0.12 * T, 1.33, 0.03], [0.14 * T, 1.44, 0.04], 0.05, 0.05, PART.skin, K);
  f.sphere([0.15 * T, 1.53, 0.05], 0.1, PART.skin, K, { scale: [1, 1.08, 0.92] });
  f.sphere([0.145 * T, 1.545, 0.05], 0.125, PART.accent, K, { top: true, scale: [1.1, 1, 0.95] });
  if (near) {
    // Goggles looking ahead over the front shoulder (towards T·x + z)
    f.box([0.215 * T, 1.52, 0.135], [0.2, 0.065, 0.03], PART.lens, K, [0, T * Math.PI / 4, 0]);
    f.box([0.205 * T, 1.52, 0.125], [0.215, 0.08, 0.02], PART.dark, K, [0, T * Math.PI / 4, 0]);
  }
}

/** The near figure: a body in the riders' outfit, on skis (a man) and across a board (a woman) */
let nearFigure = null, nearOf = null; // (nearOf: the library it was made from)
/** The far one of the new people: next to no triangles, the skis and the board as plain as before */
function buildFarGeometry() {
  const kinds = [bakeFigure('rider', POSES.ski, { far: true, low: true }), bakeFigure('rider', POSES.board, { far: true, low: true, woman: true, yaw: -Math.PI / 2 })].map((k) => coarse(k, 0.12)), f = new FigureBuilder(0);
  for (const s of [1, -1]) f.box([0.13 * s, 0.025, 0.02], [0.085, 0.028, 1.62], PART.accent, 0);
  f.box([0, 0.022, 0], [0.27, 0.022, 1.36], PART.accent, 1);
  kinds.forEach((k, kind) => {
    const g = new THREE.BufferGeometry(), figure = new Float32Array(k.count * 3);
    for (let i = 0; i < k.count; i++) { figure[i * 3] = k.role[i]; figure[i * 3 + 1] = kind; }
    g.setAttribute('position', new THREE.Float32BufferAttribute(k.position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(k.normal, 3)); g.setAttribute('figure', new THREE.BufferAttribute(figure, 3));
    f.parts.push(g);
  });
  return f.build();
}
function buildNearGeometry() {
  if (!nearFigure || nearOf !== bodies()) {
    nearOf = bodies();
    const o = { detail: QUALITY.mobile ? 0 : 1, low: QUALITY.mobile };
    const kinds = [bakeFigure('rider', POSES.ski, { ...o, kinds: ['skis', 'poles'] }), bakeFigure('rider', POSES.board, { ...o, kinds: ['board'], woman: true, yaw: -Math.PI / 2 })];
    const n = kinds[0].count + kinds[1].count, position = new Float32Array(n * 3), normal = new Int8Array(n * 3), figure = new Float32Array(n * 3);
    let i = 0;
    kinds.forEach((k, kind) => {
      position.set(k.position, i * 3);
      for (let c = 0; c < k.count; c++, i++) {
        for (let e = 0; e < 3; e++) normal[i * 3 + e] = Math.round(k.normal[c * 3 + e] * 127);
        figure[i * 3] = k.role[c]; figure[i * 3 + 1] = kind; figure[i * 3 + 2] = k.side[c] * k.along[c];
      }
    });
    nearFigure = { position, normal, figure };
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(nearFigure.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nearFigure.normal, 3, true));
  g.setAttribute('figure', new THREE.BufferAttribute(nearFigure.figure, 3));
  g.computeBoundingSphere();
  return g;
}

function buildFigureGeometry(near) {
  if (near) return buildNearGeometry();
  if (bodies()) return buildFarGeometry();
  const f = new FigureBuilder(0);
  addSkier(f, false);
  addBoarder(f, false);
  return f.build();
}

function createFigureMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.62, metalness: 0, side: THREE.DoubleSide }); // (the helmet's shell, the boots' cuffs: open surfaces)
  const figure = attribute('figure', 'vec3');
  const part = figure.x;
  // Per instance: look = (jacket, trousers, accent as 0xRRGGBB, kind); pose = (world direction of travel, signed pole
  // plant: + left, - right)
  const look = attribute('aLook', 'vec4'), pose = attribute('aPose', 'vec4');
  const unpack = (c) => vec3(c.div(65536).floor(), c.div(256).floor().mod(256), c.mod(256)).div(255).pow(vec3(2.2));
  const pick = (k) => part.sub(k).abs().lessThan(0.5);
  // (the goggles' pane: the snow in its lower half, the sky along its top)
  const up = normalWorld.y, mirrored = mix(mix(vec3(1.0, 0.6, 0.16), vec3(0.72, 0.2, 0.03), smoothstep(-0.35, 0.12, up)), vec3(0.45, 0.66, 0.95), smoothstep(0.12, 0.5, up).mul(0.75));
  m.colorNode = select(pick(0), unpack(look.x),
    select(pick(1), unpack(look.y),
      select(pick(2), unpack(look.z),
        select(pick(3), vec3(0.78, 0.55, 0.42),
          select(pick(4), vec3(0.045, 0.045, 0.05),
            select(pick(5), vec3(0.55, 0.57, 0.6), mirrored))))));
  m.roughnessNode = select(pick(6), float(0.14), select(pick(5), float(0.35), float(0.62)));
  m.metalnessNode = select(pick(6).or(pick(5)), float(0.6), float(0));
  // (applied after the instance transform: world-space offsets) The planting pole's tip swings forward;
  // the other kind's triangles collapse to a point
  const plant = max(figure.z.mul(pose.w), 0);
  // (`feet`, in the fraction of the kind: how much higher per metre to the rider's left the snow is than their frame, which
  // leans about the middle between the skis: each leg stands on it by itself, the inside one bent, the outside one long)
  const feet = look.w.sub(look.w.add(0.5).floor()).mul(4), leg = select(figure.z.abs().lessThan(1e-4).and(figure.y.lessThan(0.5)), smoothstep(0.86, 0.2, positionGeometry.y), float(0));
  const inner = positionGeometry.x.div(0.08).clamp(-1, 1).mul(leg).mul(feet), stance = inner.mul(0.13);
  // (the inside ski a little ahead; the trunk back over the outside ski, away from the slope's side or the turn's)
  const height = select(figure.z.abs().lessThan(1e-4), positionGeometry.y, float(0.92)), over = max(height.sub(0.8), 0).mul(select(figure.y.lessThan(0.5), feet, float(0))).mul(-0.42);
  const moved = positionLocal.add(pose.xyz.mul(plant.mul(0.62).add(inner.mul(0.09)))).add(vec3(pose.z.mul(over), plant.mul(0.12).add(stance), pose.x.mul(over).negate()));
  // (kind 2: the skier without the skis and the poles, standing in the boots: js/missions-splitboard.js at the transition;
  // kind 3: the snowboarder without the board, on the splitboard's own model there)
  const bare = look.w.greaterThan(1.5);
  const boardless = look.w.greaterThan(2.5);
  const kind = select(boardless, float(1), select(bare, float(0), look.w));
  const gear = part.sub(PART.accent).abs().lessThan(0.5).and(positionGeometry.y.lessThan(0.5)).or(pick(5).and(positionGeometry.y.lessThan(select(figure.y.lessThan(0.5), float(0.16), float(0.3))))).or(figure.z.abs().greaterThan(1e-4)); // (the skis, their bindings, the poles)
  const shown = figure.y.sub(kind).abs().lessThan(0.5).and(bare.and(gear).not());
  m.positionNode = select(shown, moved, vec3(0, -1e4, 0).mul(winter.add(1)));
  return m;
}

// --- Runs ------------------------------------------------------------------------------------------------------------
const POPULARITY = { novice: 1, easy: 1, intermediate: 0.85, advanced: 0.5, freeride: 0.12 };

function prepareRuns() {
  return SKI_PISTES.runs.map((r, index) => {
    const n = r.pts.length / 2;
    const cum = new Float32Array(n), tx = new Float32Array(n), tz = new Float32Array(n);
    for (let k = 1; k < n; k++) cum[k] = cum[k - 1] + Math.hypot(r.pts[k * 2] - r.pts[k * 2 - 2], r.pts[k * 2 + 1] - r.pts[k * 2 - 1]);
    for (let k = 0; k < n; k++) {
      const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1);
      const dx = r.pts[b * 2] - r.pts[a * 2], dz = r.pts[b * 2 + 1] - r.pts[a * 2 + 1], L = Math.hypot(dx, dz) || 1;
      tx[k] = dx / L; tz[k] = dz / L;
    }
    const length = cum[n - 1];
    return {
      index, run: r, n, cum, tx, tz, length, stop: length - 2, half: r.w / 2,
      grade: Math.max(0.03, (r.drop || 0) / Math.max(1, length)),
      weight: (POPULARITY[r.d] ?? 0.5) * (r.road ? 0.5 : 1)
    };
  }).filter((p) => p.length > 30);
}

// Position (x, z) and unit tangent (tx, tz) at arc length s along a prepared run
function sampleRun(p, s, out) {
  const { cum, n, run } = p;
  s = Math.min(Math.max(s, 0), p.length);
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] <= s) lo = mid; else hi = mid; }
  const seg = cum[hi] - cum[lo] || 1, t = (s - cum[lo]) / seg;
  out.x = run.pts[lo * 2] + (run.pts[hi * 2] - run.pts[lo * 2]) * t;
  out.z = run.pts[lo * 2 + 1] + (run.pts[hi * 2 + 1] - run.pts[lo * 2 + 1]) * t;
  // (the tangent blends from vertex to vertex: no kinks at the corners)
  let ux = p.tx[lo] + (p.tx[hi] - p.tx[lo]) * t, uz = p.tz[lo] + (p.tz[hi] - p.tz[lo]) * t;
  const L = Math.hypot(ux, uz) || 1;
  out.tx = ux / L; out.tz = uz / L;
  return out;
}

// --- Clothes -----------------------------------------------------------------------------------------------------------
const JACKETS = [0xd7261e, 0x1f5fd1, 0xf2c014, 0xf06a12, 0x13a3a8, 0xe0368f, 0x2f9e44, 0xf4f4f2, 0x18191c, 0x6b3fb5, 0x9fd3f0, 0xc8e03a, 0x8b1e2e];
const PANTS = [0x15161a, 0x15161a, 0x1c2a4a, 0x3a3d42, 0xeeeeea, 0xb22222, 0x5b5642, 0x24467a, 0x2e2e33];
const ACCENTS = [0xf2f2f0, 0x111114, 0xd42a20, 0x1d4fbf, 0x6d7177, 0xf0c419, 0xe24a97, 0x2bb3a3, 0xffffff];

/** What the posed people add to an agent's colours: which figure, how tall, the jacket's lower part, the forward foot */
function lookOf(i) {
  const h = (k) => { const v = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  return { woman: h(1) < 0.45, tall: 0.95 + h(2) * 0.1, tone: h(3), split: 1.08 + h(4) * 0.24, goofy: h(5) < 0.3 };
}
const shade = (hex, k) => (Math.round((hex >> 16) * k) << 16) | (Math.round(((hex >> 8) & 255) * k) << 8) | Math.round((hex & 255) * k);

// --- The posed people ----------------------------------------------------------------------------------------------------
const _pose = { hip: [0, 0, 0], hipR: [0, 0, 0], spine: [0, 0, 0], head: [0, 0, 0], hands: [[0, 0, 0], [0, 0, 0]], elbows: null, feet: [[0, 0, 0], [0, 0, 0]], feetR: null, knees: [[0, 0, 1], [0, 0, 1]] };
const FEET_BOARD = [[0, 0, 0], [0, -0.1, 0]];
const set3 = (o, x, y, z) => { o[0] = x; o[1] = y; o[2] = z; };
/**
 * A skier in the frame of their skis: js/character/moves.js carving(). `a`: { lean: tan of its lean, + to the left; plant: -1 … 1 the pole;
 * turn: how far the skis point off the fall line (rad, + left); t: any clock; style, skill (1: good) }. The boots stand 0.13 m over
 * the frame's ground, each ski under its own (the caller lays them on the snow); `poles`: which way they go from the hands, in the frame
 */
export function skierPose(a) {
  const l = a.lean, k = Math.min(1, Math.abs(l) / 0.7), short = a.style === 'short' ? 0.35 : 0, timid = Math.max(0, 1 - (a.skill ?? 1)), p = carving(l, a.plant, a.t || 0, a.turn || 0);
  p.hip[1] += 0.03 * short - 0.25 * timid * (1 - k) - 0.05 * k; p.hip[2] -= 0.25 * timid;
  p.hipR[0] += 0.3 * timid; p.spine[0] += 0.3 * timid;
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1, inside = Math.max(0, s * l), plant = Math.max(0, s * a.plant);
    p.feet[i] = [s * (0.13 + 0.08 * k + 0.25 * timid), 0.13, 0.12 * inside - 0.03 * Math.max(0, -s * l)];
    if (short) p.hands[i][2] += 0.02;
    p.poles[i] = [s * 0.16, -0.75, -0.72 + 0.62 * plant];
  }
  return p;
}
/** The way down somebody has been taking, turn after turn (rad, near `heading`): `was` a moment later */
export const wayOn = (was, heading, dt) => { const near = was + Math.round((heading - was) / (Math.PI * 2)) * Math.PI * 2; return near + (heading - near) * Math.min(1, dt * 0.9); };
/** Which way the poles of a skierPose() go in the world, its frame turned by `q`: into `out`, two vectors */
export const polesOf = (pose, q, out) => pose.poles.map((d, i) => out[i].set(d[0], d[1], d[2]).normalize().applyQuaternion(q));
/** A snowboarder as they stand (facing across the board; `lean`: + over the toes; `g`: 1 the left foot ahead, -1 the right) */
export function boarderPose(a, lean, g) {
  const p = _pose, k = Math.min(1, Math.abs(lean) / 0.7), toe = Math.max(0, lean) / 0.7, heel = Math.max(0, -lean) / 0.7, up = Math.atan(lean), low = 0.12 * k;
  set3(p.hip, 0.02 * g, 0.78 - low, -0.04 + 0.1 * toe - 0.12 * heel);
  // (over the toes the hips forward and the back arched, over the heels as on a chair)
  set3(p.hipR, 0.16 - 0.5 * up + 0.22 * heel, 0.32 * g, 0);
  set3(p.spine, 0.18 - 0.14 * up + 0.1 * heel, 0.26 * g, 0);
  set3(p.head, -0.12 - 0.1 * k, (0.8 - 0.4 * lean) * g, 0); // (along the way, and into the turn)
  const lead = g > 0 ? 0 : 1, rear = 1 - lead, sway = 0.06 * Math.sin(a.phase * 2);
  set3(p.hands[lead], 0.56 * g, 1.02 - low + sway, 0.12 + 0.1 * heel);
  set3(p.hands[rear], -0.46 * g, 1.0 - low - sway, 0.28 + 0.14 * heel - 0.1 * toe);
  for (let i = 0; i < 2; i++) { const s = i ? -1 : 1; set3(p.feet[i], s * STANCE, STANDS.board, BOARD_TOES); set3(p.knees[i], s * 0.25 - 0.1 * g * k, 0, 1); }
  p.elbows = POSES.board.elbows; p.feetR = FEET_BOARD;
  return p;
}

/** The same for whoever rides a board either end first, `back` 0 … 1 the way over from the left foot ahead to the right */
export function eitherBoarder(a, lean, back) {
  if (back < 0.01) return boarderPose(a, lean, 1);
  const p = structuredClone(boarderPose(a, lean, 1));
  return between(p, boarderPose(a, lean, -1), back * back * (3 - 2 * back));
}

/** The two crowds of posed people, their models fetched: add(agent), begin() and end() round a frame's */
class DressedRiders {
  constructor(group) {
    this.crowds = null;
    // (one after the other, a moment apart: dressing a figure is a few milliseconds' work, its first draw a pipeline's)
    const later = () => new Promise((resolve) => { setTimeout(resolve, 200); });
    const dress = async () => {
      const crowds = [], posers = [];
      for (const id of ['m02', 'f04']) {
        const model = await crowdModel(id);
        crowds.push(new DressedCrowd(group, MAX_DRESSED, { model, outfit: 'rider' }));
        posers.push(new Poser({ scale: model.scale, female: model.female }));
        await later();
      }
      this.crowds = crowds; this.posers = posers;
    };
    dress().catch((e) => console.warn('[winter-sports] figures', e));
  }

  begin() { if (this.crowds) for (const c of this.crowds) c.begin(); }
  end() { if (this.crowds) for (const c of this.crowds) c.end(); }
  get count() { return this.crowds ? this.crowds[0].count + this.crowds[1].count : 0; }

  /** false: no model yet, or its crowd is full */
  add(a) {
    if (!this.crowds) return false;
    const i = a.woman ? 1 : 0, crowd = this.crowds[i], poser = this.posers[i];
    if (crowd.count >= crowd.max) return false;
    poser.rig.s = crowd.scale * a.tall;
    const [bx, by, bz] = a.basis;
    let way = null;
    if (a.board) {
      // (the rider's own frame: their left along the way for the left foot ahead, facing the run's right; else the other way round)
      const g = a.goofy ? -1 : 1;
      _q.setFromRotationMatrix(_m.makeBasis(_x.copy(bz).multiplyScalar(g), by, _z.copy(bx).multiplyScalar(-g)));
      poser.strike(boarderPose(a, -a.lean * g, g), a.x, a.y, a.z, _q);
    } else {
      _q.setFromRotationMatrix(_m.makeBasis(bx, by, bz));
      let pose = skierPose(a);
      if (a.skew) for (const f of pose.feet) f[1] += (f[0] * a.skew) / Math.max(0.5, by.y);
      if (a.rise > 0) pose = between(pose, POSES.tuck, a.rise); // (up from the chair)
      poser.strike(pose, a.x, a.y, a.z, _q);
      way = polesOf(pose, _q, _way);
    }
    return crowd.add(poser.rig, this.clothes(a), way);
  }
  // (a third of the jackets in one colour, the others darker or black from the chest down)
  clothes(a) {
    const second = a.tone < 0.35 ? a.jacket : a.tone < 0.75 ? shade(a.jacket, 0.5) : 0x1b1d22;
    return { jacket: a.jacket, second, split: a.split, pants: a.pants, accent: a.accent, board: a.board };
  }
  /** On foot, their skis or board taken (js/ski-victim.js) */
  walker(look, victim) {
    if (!this.crowds) return false;
    const crowd = this.crowds[look.woman ? 1 : 0];
    return crowd.add(victim.rig, { ...this.clothes(look), bare: true });
  }
  scaleOf(a) { const c = this.crowds?.[a.woman ? 1 : 0]; return { scale: (c?.scale || 1) * a.tall, female: c ? c.female : a.woman }; }
}
const _way = [new THREE.Vector3(), new THREE.Vector3()];
const _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _z = new THREE.Vector3();

/** Has the clock jumped (a mission, the fast-forward, a time chosen) since the last frame, by the share of people out (js/day-cycle.js skiersOut)? Dusk itself takes a minute */
export const clockJumped = (was, out, dt) => Math.abs(out - was) > Math.max(0.004, 0.1 * dt);

export function buildWinterSports(scene) {
  let built = null;
  const snowFloor = (x, z) => { const g = groundHeight(x, z), b = built ? built(x, z) : NaN; return b > g ? b : g; };
  // (the snow as it is drawn, js/snow-surface.js; the run's ribbon a little towards the camera)
  const SEAT = ON_PISTE - 0.22, onSnow = (x, z) => snowFloor(x, z) + snowLift(x, z) + SEAT, lay = {};
  const group = new THREE.Group();
  group.name = 'Skiers & snowboarders';
  group.userData.terrain = 'absolute';
  const runs = prepareRuns();

  // Spawn points along the runs, in CELL cells
  const cells = new Map();
  for (const p of runs) {
    for (let s = 10; s < p.length - 15; s += SAMPLE) {
      const q = sampleRun(p, s, {});
      const key = `${Math.floor(q.x / CELL)},${Math.floor(q.z / CELL)}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push({ p, s, x: q.x, z: q.z, w: p.weight });
    }
  }

  // Two instanced meshes (near & far), one draw call each; per-instance clothes, kind, pole plant & heading
  const makeMesh = (near) => {
    const geo = buildFigureGeometry(near);
    for (const name of ['aLook', 'aPose']) geo.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage));
    const mesh = new THREE.InstancedMesh(geo, material, MAX);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false; // (a few dozen figures around the camera: drawn as one batch)
    mesh.castShadow = near;
    mesh.receiveShadow = near;
    mesh.name = near ? 'Skiers near' : 'Skiers far';
    // One figure far below the map until the first update: the loading screen compiles the pipelines with it
    mesh.setMatrixAt(0, new THREE.Matrix4().makeTranslation(0, -2000, 0));
    mesh.count = 1;
    group.add(mesh);
    return mesh;
  };
  const material = createFigureMaterial();
  const nearMesh = makeMesh(true), farMesh = makeMesh(false);
  const triangles = { near: 0, far: 0 }, count = () => { triangles.near = nearMesh.geometry.attributes.position.count / 6; triangles.far = farMesh.geometry.attributes.position.count / 6; };
  count();
  whenPeople(() => { swapGeometry(nearMesh, buildFigureGeometry(true)); swapGeometry(farMesh, buildFigureGeometry(false)); count(); });

  // The population
  let seed = 12345;
  const rand = () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 1) >>> 0) / 4294967296;
  const agents = [];
  for (let i = 0; i < MAX; i++) {
    const board = rand() < 0.3;
    const style = board ? 'board' : rand() < 0.45 ? 'carve' : 'short';
    agents.push({
      active: false, board, style,
      jacket: JACKETS[Math.floor(rand() * JACKETS.length)],
      pants: PANTS[Math.floor(rand() * PANTS.length)],
      accent: ACCENTS[Math.floor(rand() * ACCENTS.length)],
      skill: 0.75 + rand() * 0.5,
      wave: style === 'carve' ? 30 + rand() * 14 : style === 'board' ? 24 + rand() * 12 : 10 + rand() * 5,
      amp: style === 'carve' ? 5 + rand() * 3 : style === 'board' ? 4 + rand() * 3 : 1.5 + rand() * 1,
      p: null, s: 0, phase: rand() * Math.PI * 2, ox: 0, oz: 0,
      lane: rand() * 2 - 1, wait: 0, i,
      way: null, d: 0, side: 0, lot: 0, stay: 0, ease: 1, rise: 0, // from the lift to the run: the way, m along it, m beside it off the chair, where they gather; the swing's share as they set off
      aside: 0, asideTo: 0, asideV: 0, asideA: 0, v: 0, pace: 1, planT: i * 0.017, // giving way: m right of its line, the speed now
      ...lookOf(i), lean: 0, turn: 0, t: 0, dressed: false,
      x: 0, y: 0, z: 0, basis: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], crouch: 1, skew: 0, plant: 0, fx: 0, fy: 0, fz: 1
    });
  }

  const frustum = new THREE.Frustum(), projView = new THREE.Matrix4(), sphere = new THREE.Sphere(new THREE.Vector3(), 3);
  const pick = (camX, camZ, { hidden = false } = {}) => {
    // A weighted random spawn point within RADIUS of the camera (out of sight if `hidden`: behind the camera, or far)
    const list = [];
    let total = 0;
    const r = Math.ceil(RADIUS / CELL);
    const cx = Math.floor(camX / CELL), cz = Math.floor(camZ / CELL);
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
      const c = cells.get(`${cx + i},${cz + j}`);
      if (!c) continue;
      for (const q of c) {
        const d = Math.hypot(q.x - camX, q.z - camZ);
        if (d > RADIUS) continue;
        if (hidden) {
          sphere.center.set(q.x, groundHeight(q.x, q.z) + 1, q.z);
          if (d < 450 && frustum.intersectsSphere(sphere)) continue;
        }
        list.push(q); total += q.w;
      }
    }
    if (!list.length) return null;
    let t = rand() * total;
    for (const q of list) { t -= q.w; if (t <= 0) return q; }
    return list[list.length - 1];
  };
  const spawn = (a, camX, camZ, hidden) => {
    const q = pick(camX, camZ, { hidden });
    if (!q) { a.active = false; return; }
    a.active = true; a.p = q.p; a.s = Math.min(q.p.stop - 3, q.s + (rand() - 0.5) * SAMPLE); a.ox = a.oz = 0;
    pace(a);
    a.v = a.speed; a.pace = 1; a.halt = null; a.way = null; a.ease = 1; a.rise = 0; a.aside = a.asideTo = a.asideV = a.asideA = 0;
  };

  // Progress down the run (m/s): as fast as the turn shape allows at the lateral acceleration the rider takes on
  // (0.35-0.8 g, more on steeper runs), within 2.5-9 m/s
  const pace = (a) => {
    const amp = Math.max(0.4, Math.min(a.amp, a.p.half - 2.5));
    const accel = G * Math.min(0.8, (0.3 + a.p.grade * 0.6) * a.skill);
    a.speed = Math.min(9, Math.max(2.5, (a.wave / (Math.PI * 2)) * Math.sqrt(accel / amp)));
  };
  const tmp = {}, m4 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), P = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0), Yc = new THREE.Vector3(), Xc = new THREE.Vector3();
  let lastCam = null, populated = 0, dressed = null, wasOut = 1;
  const stats = { active: 0, dressed: 0, near: 0, far: 0, runs: runs.length };

  // The swing of the turns, its room beside the edges, and the rider's own line across the run (m to its right)
  const swingOf = (a) => Math.max(0.4, Math.min(a.amp, a.p.half - 2.5)) * a.ease;
  const lineOf = (a, amp) => Math.max(-1, Math.min(1, a.lane)) * Math.max(0, a.p.half - 2.5 - (a.ease < 1 ? Math.max(0.4, Math.min(a.amp, a.p.half - 2.5)) : amp));
  const asideRate = (a) => Math.min(4.5, 0.6 + 0.6 * a.v);

  // Giving way: to the bodies (js/ski-avoid.js) and to the riders below (whoever comes from above has to see to it)
  function giveWay(a, bodies) {
    const { cum, run } = a.p, others = [], near = {};
    for (const b of bodies) {
      if (Math.abs(b.y - a.y) > 2.6 + 0.3 * Math.hypot(b.x - a.x, b.z - a.z)) continue; // (on the lift, in the air; the slope apart)
      const o = bodyOnPath(b, run.pts, cum, a.s, 1, a.v, a.x, a.z);
      if (o) others.push(o);
    }
    for (const b of agents) {
      if (b === a || !b.active || !b.p) continue;
      if (b.way && b.v < 0.3 && b.d < b.way.len - 12) continue; // (still standing by the lift)
      const reach = 6 + 3 * a.v;
      if (Math.abs(b.x - a.x) > reach || Math.abs(b.z - a.z) > reach) continue;
      const o = bodyOnPath({ x: b.x, z: b.z, vx: b.fx * b.v, vz: b.fz * b.v, fx: b.fx, fz: b.fz, halfW: 0.35, halfL: 0.8 }, run.pts, cum, a.s, 1, a.v, a.x, a.z);
      if (!o || o.ds < -0.3 || (o.ds < 0.3 && b.i > a.i)) continue;
      if (b.p === a.p && !b.way) { // (its turns are known)
        const amp = swingOf(b), line = o.lat - amp * Math.sin(b.phase), w = (Math.PI * 2 * b.v) / b.wave;
        o.vs = b.v;
        o.at = (t) => line + amp * Math.sin(b.phase + w * t);
      }
      others.push(o);
    }
    if (!others.length) { a.asideTo = 0; a.pace = 1; return; }
    const amp = swingOf(a), line = lineOf(a, amp), edge = a.p.half - 0.8 - amp;
    // (still gliding over from the last run: that far off its line)
    sampleRun(a.p, a.s, near);
    const off = a.oz * near.tx - a.ox * near.tz;
    planAside({
      v: a.v, cruise: a.speed, aside: a.aside, target: a.asideTo, rate: asideRate(a) * 0.75, lo: Math.min(0, -edge - line), hi: Math.max(0, edge - line),
      over: 2, half: 0.85, brake: 5, accel: 2.5, swing: (m) => line + off + amp * Math.sin(a.phase + (Math.PI * 2 * m) / a.wave)
    }, others, near);
    a.asideTo = near.aside;
    a.pace = near.pace;
  }

  /** Told to stop: the speed at which the rider still goes (m/s), steering to a place beside whoever stopped them */
  function pullUp(a) {
    const h = a.halt, f = pathFrame(p0(a), a.p.cum, a.s, h.x, h.z, 60, haltAt);
    if (!f) return 0;
    const ahead = f.s - a.s - 0.8;
    if (ahead <= 0) return 0;
    const amp = swingOf(a), there = lineOf(a, amp) + amp * Math.sin(a.phase + (Math.PI * 2 * ahead) / a.wave);
    h.side ??= there + a.aside >= f.lat ? 1 : -1;
    if (ahead > 1.5) a.asideTo = Math.max(-a.p.half - 1, Math.min(a.p.half + 1, f.lat + h.side * 1.7)) - there;
    return Math.sqrt(6 * ahead);
  }
  const haltAt = {}, p0 = (a) => a.p.run.pts;

  // --- From the lift onto the run -------------------------------------------------------------------------------------------------
  const runAt = new Map(runs.map((p) => [p.index, p]));
  let eye = null, wanted = MAX;
  /** Somebody gets off lift `id` at the top (js/lift-lines.js onLeave): one of the riders takes their place, in their clothes. false: nobody is free */
  function fromLift(id, { number, side = 0, speed = 1.2, d = 0 }) {
    const ways = waysOf(id).filter((w) => runAt.has(w.run));
    if (!ways.length || !eye) return false;
    const { x, z } = onWay(ways[0], d, side, wayAt), close = Math.hypot(x - eye.x, z - eye.z) < 90;
    // (one who is not out, else the farthest one nobody sees; near the camera a skier, as they sat on the chair)
    let a = null, far = 140;
    for (let i = 0; i < Math.min(wanted, MAX); i++) {
      const b = agents[i];
      if (close && b.board) continue;
      if (!b.active) { a = b; break; }
      const e = Math.hypot(b.x - eye.x, b.z - eye.z);
      if (e > far && (e > 450 || !frustum.intersectsSphere(sphere.set(P.set(b.x, b.y + 1, b.z), 3)))) { a = b; far = e; }
    }
    if (!a) return false;
    // (no more than a handful standing about: with a crowd there the others ride straight on)
    const crowd = agents.filter((b) => b.active && b.way && b.stay > 0 && Math.hypot(b.x - x, b.z - z) < 40).length;
    let t = rand() * ways.reduce((sum, w) => sum + runAt.get(w.run).weight, 0), way = ways[0];
    for (const w of ways) { way = w; if ((t -= runAt.get(w.run).weight) <= 0) break; }
    Object.assign(a, {
      ...riderClothes(number), active: true, way, p: runAt.get(way.run), s: way.s, d, side, v: speed, lot: Math.min(way.len - 6, 9 + rand() * 8), stay: crowd > 4 ? 0 : a.board ? 5 + rand() * 12 : rand() < 0.35 ? 0 : 1 + rand() * 7,
      spread: (rand() * 2 - 1) * way.wide, phase: rand() < 0.5 ? 0 : Math.PI, ease: 0, rise: d > 0 ? 0 : 1, ox: 0, oz: 0, aside: 0, asideTo: 0, asideV: 0, asideA: 0, pace: 1, halt: null, wait: 0, plant: 0, stuck: 0, dressed: false
    });
    pace(a);
    glide(a, 0, NOBODY);
    return true;
  }
  const wayAt = {}, NOBODY = [];
  const soft = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  /** Is anybody (a body or another rider by the lift) close ahead? */
  function blocked(a, bodies) {
    const ahead = (x, z, r) => { const dx = x - a.x, dz = z - a.z, f = dx * a.fx + dz * a.fz; return f > 0 && f < 1.2 + r + a.v * 0.8 && Math.abs(dx * a.fz - dz * a.fx) < 0.35 + r; };
    for (const b of bodies) if (Math.abs(b.y - a.y) < 2.5 && ahead(b.x, b.z, b.halfW || 0.4)) return true;
    for (const b of agents) if (b !== a && b.active && b.way && ahead(b.x, b.z, 0.3)) return true;
    return false;
  }
  /** A rider on the way from the lift: a frame further. Down on the run they are one of the others */
  function glide(a, dt, bodies) {
    const w = a.way;
    a.rise = Math.max(0, a.rise - dt * 1.4);
    if (a.halt && (a.halt.t -= dt) <= 0) a.halt = null;
    // off the lift at its pace, to a stop where they gather, then faster and faster onto the run
    let want = a.d < a.lot ? Math.min(2.6, Math.sqrt(2.4 * Math.max(0, a.lot - a.d)) + 0.12) : Math.min(a.speed, 1.4 + (a.d - a.lot) * 0.35);
    if (a.d >= a.lot - 0.15 && a.stay > 0) { a.stay -= dt; want = 0; }
    if (a.halt) want = 0;
    else if (want > 0 && dt > 0 && blocked(a, bodies)) { a.stuck += dt; if (a.stuck < 2.5) want = 0; else { want = Math.min(want, 1); a.side = Math.max(-2, Math.min(2, a.side + dt * (a.i & 1 ? 0.8 : -0.8))); } } else a.stuck = Math.max(0, a.stuck - dt * 0.5); // (round whoever stays)
    a.v += Math.max(-4 * dt, Math.min(1.5 * dt, want - a.v));
    a.d += a.v * dt;
    // beside the way: as they sat, spread out where they gather, then over to their own line down the run
    const amp = swingOf(a), u = (d) => a.side * (1 - soft((d - a.lot) / 8)) + a.spread * soft((d - 4) / 7) * (1 - soft((d - a.lot) / Math.max(6, w.len - a.lot))) + lineOf(a, amp) * soft((d - a.lot) / Math.max(6, w.len - a.lot));
    const q = onWay(w, a.d, u(a.d), wayAt), du = u(a.d + 0.5) - u(a.d - 0.5);
    let hx = q.tx - q.tz * du, hz = q.tz + q.tx * du;
    const hl = Math.hypot(hx, hz) || 1;
    hx /= hl; hz /= hl;
    const lift = snowAt(q.x, q.z);
    a.lean += (Math.max(-0.5, Math.min(0.5, (-a.v * a.v * q.bend) / G)) - a.lean) * Math.min(1, dt * 5);
    if (a.d >= w.len) { // (on the run now; the turns grow from nothing)
      a.way = null; a.s = w.s + (a.d - w.len); a.ease = 0.02; a.aside = a.asideV = a.asideA = 0;
      const { x, z } = q;
      if (!step(a, 0)) return false;
      a.ox = x - a.x; a.oz = z - a.z; a.x = x; a.z = z; a.y = lift;
      return true;
    }
    a.x = q.x; a.z = q.z; a.y = lift;
    const grade = groundHeight(a.x + hx, a.z + hz) - groundHeight(a.x, a.z);
    Z.set(hx, grade, hz).normalize();
    X.crossVectors(UP, Z).normalize();
    Y.crossVectors(Z, X).addScaledVector(X, a.lean).normalize();
    X.crossVectors(Y, Z).normalize();
    a.skew = ((groundHeight(a.x + hz * 0.3, a.z - hx * 0.3) - groundHeight(a.x - hz * 0.3, a.z + hx * 0.3)) / 0.6) * (X.x * hz - X.z * hx) - X.y; // (each ski on the snow, leaning or not)
    a.basis[0].copy(X); a.basis[1].copy(Y); a.basis[2].copy(Z);
    a.crouch = a.board ? 0.97 : 0.95; a.plant = a.turn = 0; a.t += dt;
    a.fx = hx; a.fz = hz; a.fy = grade;
    return true;
  }
  /** After a jump of the camera: whoever would be standing about by the lifts there already */
  function peopleTheTops() {
    for (const { id, x, z, open } of tops) {
      if (Math.hypot(x - eye.x, z - eye.z) > 300 || !open()) continue;
      const len = waysOf(id)[0]?.len || 0;
      for (let k = 0; k < 5; k++) fromLift(id, { number: Math.floor(rand() * 900) + 1, side: rand() - 0.5, d: Math.min(len - 4, 5 + k * 4 + rand() * 2) });
    }
  }
  let tops = [];
  /** `list` [{ id, x, z, open() }]: the lifts' tops (js/main.js) */
  const setLiftTops = (list) => { tops = list; };

  function step(a, dt, depth = 0) {
    const p = a.p;
    if (a.ease < 1) a.ease = Math.min(1, a.ease + dt / 2.5);
    // Along the run at the skier's own pace; the turns across it
    let want = a.speed * a.pace;
    if (a.halt && (a.halt.t -= dt) <= 0) a.halt = null;
    if (a.halt) want = Math.min(want, pullUp(a)); // (stopped by the player, js/ski-theft.js)
    a.v += Math.max(-5 * dt, Math.min(2.5 * dt, want - a.v));
    const along = a.v;
    a.s += along * dt;
    const omega = (Math.PI * 2 * along) / a.wave;
    a.phase += omega * dt;
    if (a.s >= p.stop && p.stop < p.length - 2) return false; // (an event stands on the run's foot: keepOut)
    if (a.s >= p.length - 2) {
      // The run's foot: carry on down a linked run (gliding over from where this one ended), else back up
      const next = p.run.next;
      const fromX = a.x, fromZ = a.z;
      const nx = next.length ? next[Math.floor(rand() * next.length)] : null;
      const target = nx && runs.find((r) => r.index === nx[0]);
      if (!target || depth > 3) return false;
      a.p = target; a.s = target.cum[nx[1]];
      a.aside = a.asideTo = a.asideV = a.asideA = 0; // (the offset below takes it over)
      pace(a);
      if (!step(a, 0, depth + 1)) return false;
      // (gliding over from where the rider was: the offset fades out over the next seconds)
      a.ox += fromX - a.x; a.oz += fromZ - a.z; a.x = fromX; a.z = fromZ; a.y = onSnow(fromX, fromZ);
      return true;
    }
    const decay = Math.exp(-dt * 0.7);
    a.ox *= decay; a.oz *= decay;
    sampleRun(a.p, a.s, tmp);
    const amp = swingOf(a);
    // Aside, giving way: swinging over and back without a jolt
    if (dt > 0) {
      const rate = asideRate(a), was = a.asideV;
      a.asideV += Math.max(-7 * dt, Math.min(7 * dt, Math.max(-rate, Math.min(rate, (a.asideTo - a.aside) * 2)) - a.asideV));
      a.aside += a.asideV * dt;
      a.asideA += ((a.asideV - was) / dt - a.asideA) * Math.min(1, dt * 8);
    }
    // (each rider keeps to a line of their own across the run)
    const u = lineOf(a, amp) + a.aside + amp * Math.sin(a.phase), ddu = -amp * omega * omega * Math.sin(a.phase) + a.asideA;
    // (the way across per metre down the run: the heading keeps while braking to a stop)
    const du = (amp * Math.PI * 2 * Math.cos(a.phase)) / a.wave + a.asideV / Math.max(along, 2);
    // (right of the run: (-tz, tx))
    const rx = -tmp.tz, rz = tmp.tx;
    a.x = tmp.x + rx * u + a.ox; a.z = tmp.z + rz * u + a.oz;
    let hx = tmp.tx + rx * du, hz = tmp.tz + rz * du;
    const hl = Math.hypot(hx, hz) || 1;
    hx /= hl; hz /= hl;
    // Pitched with the slope along the heading, leaning into the turn (the lateral acceleration against gravity)
    // (the skis on the snow under their tips and tails, not on the slope of the metre ahead of them)
    layOnSnow(onSnow, a.x, a.z, hx, hz, 0.7, lay);
    const grade = lay.pitch;
    a.y = lay.y;
    Z.set(hx, grade, hz).normalize();
    X.crossVectors(UP, Z).normalize(); // left
    Y.crossVectors(Z, X);
    // (the skis push back along a + g: the body leans towards the turn's centre, here the run's right for ddu > 0)
    const lean = Math.max(-0.8, Math.min(0.8, ddu / G));
    Y.addScaledVector(P.set(rx, 0, rz), lean).normalize();
    X.crossVectors(Y, Z).normalize();
    Z.crossVectors(X, Y);
    // (across the slope the lower ski stands lower: the figure's feet along the snow, upright all the same (`skew`: up per metre to its left))
    const across = (onSnow(a.x + hz * 0.3, a.z - hx * 0.3) - onSnow(a.x - hz * 0.3, a.z + hx * 0.3)) / 0.6, side = X.x * hz - X.z * hx;
    a.skew = across * side - X.y;
    // (a board is as wide as both boots: of the edge it stands on no more than a finger's breadth goes into the snow)
    if (a.board && a.dressed) {
      let over = 0;
      for (const u of [-0.5, 0, 0.5]) for (const e of [-0.13, 0.13]) over = Math.max(over, onSnow(a.x + X.x * e + Z.x * u, a.z + X.z * e + Z.z * u) - a.y - X.y * e - Z.y * u);
      a.y += Math.min(0.2, Math.max(0, over - 0.015));
    }
    a.basis[0].copy(X); a.basis[1].copy(Y); a.basis[2].copy(Z);
    a.lean = lean * (rx * hz - rz * hx); // (+ to the rider's left, which is (hz, -hx))
    a.crouch = 1 - Math.min(0.14, Math.abs(lean) * 0.2) - (a.board ? 0.03 : 0.05);
    // The pole plant just before the edge change (sin(phase) through 0): the inside pole of the coming turn (for
    // cos(phase) > 0 the run's left, the figure's +x)
    const c = Math.cos(a.phase), sn = Math.sin(a.phase + 0.35 * Math.sign(c));
    a.plant = a.board ? 0 : Math.exp(-((sn / 0.3) ** 2)) * Math.sign(c) * (rx * X.x + rz * X.z <= 0 ? 1 : -1);
    // (how far off the fall line, + to the rider's left; the shoulders stay with it)
    a.turn = -Math.atan(du); a.t += dt;
    a.fx = hx; a.fz = hz; a.fy = grade;
    return true;
  }

  function write(mesh, slot, a, kind = a.board ? 1 : 0) {
    const [bx, by, bz] = a.basis;
    m4.makeBasis(a.skew ? Xc.copy(bx).setY(bx.y + a.skew) : bx, Yc.copy(by).multiplyScalar(a.crouch), bz).setPosition(P.set(a.x, a.y, a.z));
    mesh.setMatrixAt(slot, m4);
    const g = mesh.geometry.attributes;
    g.aLook.array.set([a.jacket, a.pants, a.accent, kind], slot * 4);
    g.aPose.array.set([a.fx, a.fy, a.fz, a.plant], slot * 4);
  }

  // --- Robbed of their skis or board (js/ski-theft.js) ---------------------------------------------------------------------
  const onFoot = []; // { look (the rider's), victim }
  const snowAt = (x, z) => groundHeight(x, z) + snowLift(x, z) + SEAT;
  function walkers(dt, cam, bodies) {
    for (let i = onFoot.length - 1; i >= 0; i--) {
      const { victim: w } = onFoot[i];
      if (dressed?.crowds) w.update(dt, bodies[0]); else w.t += dt; // (without the posed figures they just stand there)
      const d = Math.hypot(w.x - cam.x, w.z - cam.z);
      sphere.center.set(w.x, w.y + 1, w.z);
      if (d > 300 || (w.gone && (d > DRESSED * 1.4 || !frustum.intersectsSphere(sphere)))) onFoot.splice(i, 1);
    }
  }
  /** Who is within r m of (x, z), for js/ski-theft.js: { kind, x, y, z, hx, hz, v, halted, halt(), rob() } */
  function victims(x, z, r) {
    const out = [];
    for (const a of agents) {
      if (!a.active || !a.p || Math.abs(a.x - x) > r || Math.abs(a.z - z) > r) continue;
      out.push({
        kind: a.board ? 'board' : 'ski', x: a.x, y: a.y, z: a.z, hx: a.fx, hz: a.fz, v: a.v, halted: !!a.halt,
        halt: () => { a.halt = { x, z, t: HALT_FOR }; },
        rob(from) {
          if (!a.active) return null;
          const got = { kind: a.board ? 'board' : 'ski', colour: a.accent, x: a.x, z: a.z, heading: Math.atan2(a.fx, a.fz) };
          const look = { woman: a.woman, tall: a.tall, tone: a.tone, split: a.split, jacket: a.jacket, pants: a.pants, accent: a.accent, board: a.board };
          onFoot.push({ look, victim: new Victim(a.x, a.z, from, snowAt, dressed?.scaleOf(a)) });
          a.active = false; a.halt = null; a.wait = 60;
          return got;
        }
      });
    }
    return out;
  }

  /** `out`: how many of the day's skiers are out (js/day-cycle.js skiersOut: 0 at night .. 1). Those too many leave where
   *  nobody sees it, all at once when the clock jumps; whoever was robbed of their skis walks on */
  function update(dt, camera, bodies = [], out = 1) {
    const on = isWinter() && winter.value > 0.5;
    if (!on) {
      if (populated) { for (const a of agents) a.active = false; populated = 0; }
      onFoot.length = 0;
      nearMesh.count = farMesh.count = 0;
      nearMesh.visible = farMesh.visible = false;
      dressed?.begin(); dressed?.end();
      stats.active = stats.dressed = stats.near = stats.far = 0;
      return;
    }
    const cam = camera.position;
    projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projView);
    // A jump of the camera (teleport, camera switch): repopulate around it anywhere, in sight or not
    const jumped = !lastCam || Math.hypot(cam.x - lastCam.x, cam.z - lastCam.z) > 300;
    lastCam = { x: cam.x, z: cam.z };
    eye = cam;
    if (jumped) {
      for (const a of agents) a.active = false;
      populated = 0;
    }
    // How many: as the runs nearby allow (a crowd on a single short run looks wrong)
    let nearbySamples = 0;
    const r = Math.ceil(RADIUS / CELL), cx = Math.floor(cam.x / CELL), cz = Math.floor(cam.z / CELL);
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) nearbySamples += cells.get(`${cx + i},${cz + j}`)?.length || 0;
    const want = Math.min(MAX, Math.round(nearbySamples * 0.45 * out * LIVE.people));
    const anew = clockJumped(wasOut, out, dt);
    wasOut = out; wanted = want;
    if (anew) populated = 0;
    if ((jumped || anew) && out > 0.3) peopleTheTops();
    const unseen = (x, y, z) => {
      if (Math.hypot(x - cam.x, z - cam.z) > 450) return true;
      sphere.center.set(x, y + 1, z);
      return !frustum.intersectsSphere(sphere);
    };
    const step_dt = Math.min(dt, 0.05);
    let nearCount = 0, farCount = 0, active = 0;
    dressed?.begin();
    if (onFoot.length) {
      walkers(dt, cam, bodies);
      bodies = bodies.concat(onFoot.map((o) => o.victim.body)); // (the others steer round them too)
      for (const { look, victim: w } of onFoot) {
        if (dressed?.walker(look, w) || nearCount >= MAX) continue;
        X.set(Math.cos(w.yaw), 0, -Math.sin(w.yaw)); Z.set(Math.sin(w.yaw), 0, Math.cos(w.yaw));
        write(nearMesh, nearCount++, { ...look, basis: [X, UP, Z], crouch: 1, x: w.x, y: w.y, z: w.z, fx: Z.x, fy: 0, fz: Z.z, plant: 0 }, look.board ? 3 : 2);
      }
    }
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      if (i >= want && (!a.active || anew || unseen(a.x, a.y, a.z))) { a.active = false; continue; }
      if (!a.active) {
        // (back from the lift after a while, so that the riders don't come down in a queue)
        if (a.wait > 0 && populated) { a.wait -= dt; continue; }
        spawn(a, cam.x, cam.z, populated >= want || (out < 1 && !anew && !jumped));
        if (!a.active) continue;
        a.phase = rand() * Math.PI * 2;
      }
      if (!a.way && (a.planT -= dt) <= 0) { a.planT = PLAN_EVERY; giveWay(a, bodies); }
      if (!(a.way ? glide(a, step_dt, bodies) : step(a, step_dt)) || Math.hypot(a.x - cam.x, a.z - cam.z) > RADIUS + 150) {
        // At the foot of a run that leads nowhere further, or out of the neighbourhood: off to the lift
        a.active = false;
        a.wait = 2 + rand() * 25;
        continue;
      }
      const d = Math.hypot(a.x - cam.x, a.y - cam.y, a.z - cam.z);
      active++;
      if (d < DRESSED * 1.6) dressed ??= new DressedRiders(group);
      // (a little further before someone changes back; whoever is behind the camera, shadow and all, needs no pose)
      if (d < DRESSED * (a.dressed ? 1.12 : 1)) {
        sphere.center.set(a.x, a.y + 1, a.z);
        if (d > 12 && !frustum.intersectsSphere(sphere)) continue;
        a.dressed = dressed.add(a);
        if (a.dressed) continue;
      } else a.dressed = false;
      if (d < NEAR && nearCount < MAX) write(nearMesh, nearCount++, a);
      else if (d < FAR) write(farMesh, farCount++, a);
    }
    populated = Math.max(populated, active);
    dressed?.end();
    for (const [mesh, count] of [[nearMesh, nearCount], [farMesh, farCount]]) {
      mesh.count = count;
      mesh.visible = count > 0;
      if (!count) continue;
      mesh.instanceMatrix.needsUpdate = true;
      const g = mesh.geometry.attributes;
      g.aLook.needsUpdate = g.aPose.needsUpdate = true;
    }
    Object.assign(stats, { active, dressed: dressed?.count || 0, near: nearCount, far: farCount, want });
  }

  scene.add(group);
  group.userData.riders = agents; // (who is on the runs now, { active, x, y, z }: js/missions-sos.js keeps its rescue sledge clear of them)
  /** The runs end before what an event has put on them (`rings` [[x, z] …], js/event-world.js); [] : they are whole again */
  let kept = null;
  const keepOut = (rings) => {
    if (rings === kept) return;
    kept = rings;
    const inside = (x, z) => rings.some((r) => { let c = false; for (let i = 0, k = r.length - 1; i < r.length; k = i++) if ((r[i][1] > z) !== (r[k][1] > z) && x < ((r[k][0] - r[i][0]) * (z - r[i][1])) / (r[k][1] - r[i][1]) + r[i][0]) c = !c; return c; });
    const at = {};
    for (const p of runs) { p.stop = p.length - 2; if (rings.length) for (let s = 0; s < p.length; s += 4) { sampleRun(p, s, at); if (inside(at.x, at.z)) { p.stop = Math.max(4, s - 14); break; } } }
  };
  // (what somebody has built of snow across a piste: the Rinerhorn's sled run, js/flow-trail-world.js)
  const builtOver = (at) => { built = at; };
  const api = { group, update, keepOut, builtOver, victims, onFoot, fromLift, setLiftTops, stats: () => ({ ...stats, triangles }) };
  if (typeof window !== 'undefined') window.__winterSports = api; // (probe hook)
  return api;
}

/**
 * One figure of the same make for the player (js/missions-snow.js: the slalom skier, the big air's snowboarder): an
 * instanced mesh of one, the near level of detail with its own material. The caller poses it through its single
 * instance matrix (world space, the mesh itself left at the origin: the pole plant's offsets are world-space) and
 * aPose (x, y, z: the direction of travel, w: the pole plant, + left, - right); aLook.w the kind: 0 the skier, 1 the snowboarder,
 * 2 the skier without the skis and the poles, 3 the snowboarder without the board.
 */
export function createRiderFigure({ board = false, jacket = 0xd7261e, pants = 0x15161a, accent = 0xf2f2f0 } = {}) {
  const geo = buildFigureGeometry(true);
  geo.setAttribute('aLook', new THREE.InstancedBufferAttribute(new Float32Array([jacket, pants, accent, board ? 1 : 0]), 4).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aPose', new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 1, 0]), 4).setUsage(THREE.DynamicDrawUsage));
  const mesh = new THREE.InstancedMesh(geo, createFigureMaterial(), 1);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = board ? 'Player snowboarder' : 'Player skier';
  whenPeople(() => swapGeometry(mesh, buildFigureGeometry(true)));
  return mesh;
}
const _fX = new THREE.Vector3(), _fY = new THREE.Vector3(), _fZ = new THREE.Vector3(), _fP = new THREE.Vector3(), _fQ = new THREE.Quaternion(), _fM = new THREE.Matrix4(), _fUp = new THREE.Vector3(0, 1, 0);
/** A rider's figure where it is: `yaw` the way its skis or board point, `grade` the snow's rise per metre that way, `lean` to its left
 *  (rad), `flip` (rad, + forwards), `crouch` its height 0..1, `plant` the pole's plant -1..1, `across` the snow's rise per metre to its
 *  left (null: in the air, fallen: the skis stay as the figure holds them) */
export function placeRiderFigure(fig, { x, y, z, yaw, grade = 0, lean = 0, flip = 0, crouch = 1, plant = 0, across = null }) {
  _fZ.set(Math.sin(yaw), grade, Math.cos(yaw)).normalize();
  _fX.crossVectors(_fUp, _fZ).normalize(); // left
  _fY.crossVectors(_fZ, _fX).normalize();
  _fY.addScaledVector(_fX, Math.tan(lean)).normalize();
  _fX.crossVectors(_fY, _fZ).normalize();
  _fZ.crossVectors(_fX, _fY).normalize();
  if (flip) { _fQ.setFromAxisAngle(_fX, -flip); _fY.applyQuaternion(_fQ); _fZ.applyQuaternion(_fQ); }
  fig.setMatrixAt(0, _fM.makeBasis(_fX, _fY.multiplyScalar(crouch), _fZ).setPosition(_fP.set(x, y, z)));
  fig.instanceMatrix.needsUpdate = true;
  // (the frame's left is level until it leans: what it dips is the lean's)
  const look = fig.geometry.attributes.aLook, kind = Math.round(look.array[3]), feet = across === null || flip ? 0 : Math.max(-1.4, Math.min(1.4, across * Math.hypot(_fX.x, _fX.z) - _fX.y));
  if (kind === 0 && look.array[3] !== feet / 4) { look.array[3] = feet / 4; look.needsUpdate = true; }
  const pose = fig.geometry.attributes.aPose;
  pose.array[0] = Math.sin(yaw); pose.array[1] = 0; pose.array[2] = Math.cos(yaw); pose.array[3] = plant;
  pose.needsUpdate = true;
}
