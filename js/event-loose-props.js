import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, float, hash, instanceIndex, mix, step, time, vec3 } from 'three/tsl';
import { nightGlow } from './building-kit.js';
import { LooseWorld, PUT_BACK } from './event-loose-physics.js';
import { QUALITY } from './quality.js';

// js/event-loose-props.js
// The light things of an event's road blocks that a car knocks over (js/event-loose-physics.js moves them): traffic
// cones, beacons and plank barriers with their amber lamps, the police's folding signal. One instanced draw for each
// kind of a set; only the groups (gates) near the camera are in it.
//
//   const loose = new LooseProps(set);                       // set: js/event-kit.js EventSet
//   const g = loose.group(x, z, 12);                         // a gate: the middle and how far its things stand from it
//   loose.put(g, frame, 'cone' | 'beacon' | 'triopan' | 'plank', x, z, yaw);
//   loose.finish();                                          // the meshes into the set, before set.part()
//
// What hits them: the vehicles of the set's ctx.cars() (js/main.js: the player's, the police behind it) and whatever is
// in `looseMovers`: a function → a vehicle or a list of them, { x, z, yaw (or sin, cos), v (or vx, vz), halfW, halfL }.

export const looseMovers = new Set();

const NEAR = QUALITY.mobile ? 150 : 420;
const BLACK = 0x1b1d20, ORANGE = 0xf0541c, WHITE = 0xf3f4f2, RED = 0xd01f26, AMBER = 0xffa21a, STEEL = 0x9aa1a6;
const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _p = new THREE.Vector3(), _a = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);

// --- The shapes ----------------------------------------------------------------------------------------------------------------
// (aFx: how much of it the headlights and lamps throw back at night, how much of a blinking lamp it is)
function painted(g, hex, shine = 0, lamp = 0) {
  const o = g.index ? g.toNonIndexed() : g, n = o.attributes.position.count, colour = new Float32Array(n * 3), fx = new Float32Array(n * 2);
  _c.setHex(hex);
  for (let i = 0; i < n; i++) { colour.set([_c.r, _c.g, _c.b], i * 3); fx[i * 2] = shine; fx[i * 2 + 1] = lamp; }
  o.deleteAttribute('uv');
  o.setAttribute('color', new THREE.BufferAttribute(colour, 3)); o.setAttribute('aFx', new THREE.BufferAttribute(fx, 2));
  return o;
}
const box = (w, h, d, x, y, z, hex, shine) => painted(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), hex, shine);
const ring = (r0, r1, h, y, hex, shine, seg = 14, open = false) => painted(new THREE.CylinderGeometry(r1, r0, h, seg, 1, open).translate(0, y + h / 2, 0), hex, shine);
/** Flat polygons [[x, y] …] at z, facing +z, or -z (`back`: mirrored, as seen from there) */
function flat(polys, z, hex, shine, back = false, lean = 0) {
  const pos = [], s = back ? -1 : 1;
  for (const p of polys) for (let i = 1; i + 1 < p.length; i++) for (const q of [p[0], p[i], p[i + 1]]) pos.push(q[0] * s, q[1], (z - q[1] * lean) * s);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return painted(g, hex, shine);
}
/** What of a convex polygon lies on the side a·x + b·y ≤ c */
function clip(poly, a, b, c) {
  const out = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length], u = a * p[0] + b * p[1] - c, v = a * q[0] + b * q[1] - c;
    if (u <= 0) out.push(p);
    if (u * v < 0) { const t = u / (u - v); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  });
  return out;
}
/** Slanting stripes over the panel [x0, x1] × [y0, y1] */
function stripes(x0, x1, y0, y1, w, lean = 1) {
  const all = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], out = [], c = [x0, x1].flatMap((x) => [y0, y1].map((y) => x + y * lean));
  for (let k = Math.min(...c) + w * 0.5; k < Math.max(...c); k += 2 * w) { const p = clip(clip(all, 1, lean, k + w), -1, -lean, -k); if (p.length > 2) out.push(p); }
  return out;
}
// (letters of 5 × 7 dots, in runs: no texture for a word on a folding signal)
const GLYPH = {
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'], O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'], L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'], Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'], E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111']
};
function word(text, x, y, h) {
  const d = h / 7, out = [], W = text.length * 6 * d - d;
  [...text].forEach((ch, i) => GLYPH[ch].forEach((row, r) => {
    for (const m of row.matchAll(/1+/g)) { const a = x - W / 2 + (i * 6 + m.index) * d, b = a + m[0].length * d, t = y + h - r * d; out.push([[a, t - d * 1.04], [b, t - d * 1.04], [b, t], [a, t]]); }
  }));
  return out;
}
const lamp = (x, y) => [box(0.13, 0.1, 0.09, x, y, 0, 0x2a2c2f, 0), painted(new THREE.CylinderGeometry(0.085, 0.085, 0.1, 14).rotateX(Math.PI / 2).translate(x, y + 0.18, 0), AMBER, 0.2, 1)];

const SHAPES = {
  cone: () => [box(0.38, 0.035, 0.38, 0, 0, 0, BLACK), ring(0.135, 0.032, 0.71, 0.035, ORANGE, 0.12), ring(0.1125, 0.089, 0.155, 0.2, WHITE, 0.5), ring(0.0745, 0.0605, 0.095, 0.455, WHITE, 0.5)],
  beacon: () => [
    box(0.4, 0.09, 0.72, 0, 0, 0, BLACK), box(0.06, 0.3, 0.05, 0, 0.05, 0, STEEL), box(0.27, 0.9, 0.035, 0, 0.18, 0, WHITE, 0.3),
    ...[false, true].map((b) => flat(stripes(-0.13, 0.13, 0.19, 1.07, 0.125, b ? -1 : 1), 0.0195, RED, 0.45, b)), ...lamp(0, 1.08)
  ],
  // (Triopan: three cloths on a folding frame; two of them here, the word under the triangle)
  triopan: () => [
    ...[false, true].flatMap((b) => [
      flat([[[-0.5, 0.2], [0.5, 0.2], [0.03, 1.12], [-0.03, 1.12]]], 0.2, RED, 0.4, b, 0.16),
      flat([[[-0.345, 0.3], [0.345, 0.3], [0, 0.965]]], 0.204, WHITE, 0.4, b, 0.16),
      flat([[[-0.032, 0.47], [0.032, 0.47], [0.05, 0.79], [-0.05, 0.79]], [[-0.04, 0.35], [0.04, 0.35], [0.04, 0.43], [-0.04, 0.43]]], 0.208, BLACK, 0, b, 0.16),
      flat([[[-0.47, 0.02], [0.47, 0.02], [0.47, 0.2], [-0.47, 0.2]]], 0.2, WHITE, 0.45, b, 0.16), flat(word('POLIZEI', 0, 0.055, 0.11), 0.204, BLACK, 0, b, 0.16)
    ]).map((g) => g.translate(0, 0.13, 0)), // (clear of the snow on its four feet)
    ...[-1, 1].flatMap((s) => [box(0.03, 0.02, 0.66, s * 0.4, 0, 0, STEEL), ...[-1, 1].map((k) => box(0.025, 0.17, 0.025, s * 0.4, 0, k * 0.21, STEEL))]), ...lamp(0, 1.23)
  ],
  plank: () => [
    ...[-1, 1].flatMap((s) => [box(0.06, 0.05, 0.62, s * 0.62, 0, 0, STEEL), box(0.045, 1.02, 0.045, s * 0.62, 0.03, 0, STEEL)]),
    ...[0.42, 0.82].flatMap((y) => [box(1.72, 0.2, 0.03, 0, y, 0.035, WHITE, 0.3), ...[false, true].map((b) => flat(stripes(-0.86, 0.86, y, y + 0.2, 0.2, b ? -0.7 : 0.7), b ? -0.0185 : 0.0515, RED, 0.45, b))]),
    ...lamp(-0.62, 1.05), ...lamp(0.62, 1.05)
  ]
};

let material = null;
function looseMaterial() {
  if (material) return material;
  material = new THREE.MeshStandardNodeMaterial({ roughness: 0.6, metalness: 0.02 });
  const colour = attribute('color', 'vec3'), fx = attribute('aFx', 'vec2');
  // (each lamp in its own time, a short flash about once a second)
  const own = hash(instanceIndex), flash = step(0.62, time.mul(own.mul(0.25).add(0.95)).add(own).fract());
  material.colorNode = colour;
  material.emissiveNode = colour.mul(fx.x.mul(nightGlow()).mul(0.55)).add(vec3(1, 0.5, 0.06).mul(fx.y).mul(mix(float(0.05), float(5), flash)));
  return material;
}

/** What stands loose in a set */
export class LooseProps {
  constructor(set) {
    this.set = set; this.t = 0; this.lookIn = 0; this.meshes = {}; this.movers = [];
    this.world = new LooseWorld({ ground: set.ground });
    this.walker = { x: 0, z: 0, vx: 0, vz: 0 };
  }
  group(x, z, r) { return this.world.group(x, z, r); }
  put(g, f, kind, x, z, yaw = 0) { const [wx, wz] = f.world(x, z); return this.world.add(g, kind, wx, wz, f.yaw + yaw); }

  finish() {
    const root = this.root = new THREE.Group(), count = {};
    root.name = `${this.set.name} loose`;
    for (const g of this.world.groups) for (const t of g.things) count[t.kind] = (count[t.kind] || 0) + 1;
    for (const [kind, n] of Object.entries(count)) {
      const m = this.meshes[kind] = new THREE.InstancedMesh(mergeGeometries(SHAPES[kind]()), looseMaterial(), n);
      m.name = `loose ${kind}`; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.count = 0; m.visible = false;
      root.add(m);
    }
    this.set.group.add(root);
    this.set.updates.push((dt, ctx) => this.update(dt, ctx));
    return this;
  }

  /** The vehicles that may hit something, each with the way it points */
  collect(ctx) {
    const out = this.movers;
    out.length = 0;
    const add = (c) => {
      if (!c || !Number.isFinite(c.x + c.z)) return;
      const speed = c.v ?? c.speed ?? 0, own = c.vx === undefined, yaw = c.yaw ?? c.heading;
      let { sin, cos } = c;
      if (sin === undefined) {
        const v = own ? 0 : Math.hypot(c.vx, c.vz), a = yaw ?? (v > 1 ? Math.atan2(c.vx, c.vz) : ctx.player?.heading ?? 0);
        sin = Math.sin(a); cos = Math.cos(a);
      }
      out.push({ x: c.x, z: c.z, sin, cos, vx: own ? sin * speed : c.vx, vz: own ? cos * speed : c.vz, halfW: c.halfW ?? 0.95, halfL: c.halfL ?? 2.35 });
    };
    for (const c of ctx.cars?.() || []) add(c);
    for (const f of looseMovers) { const l = typeof f === 'function' ? f() : f; if (Array.isArray(l)) l.forEach(add); else add(l); }
    return out;
  }

  update(dt, ctx) {
    const c = ctx.camera, me = ctx.player, W = this.world;
    W.solid = ctx.solid || null;
    let walker = null;
    if (ctx.mode === 'person' && me?.position) {
      const v = me.speed || 0;
      walker = Object.assign(this.walker, { x: me.position.x, z: me.position.z, vx: Math.sin(me.heading || 0) * v, vz: Math.cos(me.heading || 0) * v });
    }
    const seen = c ? (x, z) => Math.hypot(x - c.x, z - c.z) < PUT_BACK.unseen : null;
    for (const h of W.step(dt, this.collect(ctx), { walker, seen })) ctx.knocked?.(h.t.x, h.t.y + 0.4, h.t.z, h.hard * 0.4);
    let draw = false;
    if (c && (this.lookIn -= dt) <= 0) {
      this.lookIn = 0.4;
      for (const g of W.groups) { const near = Math.hypot(g.x - c.x, g.z - c.z) < NEAR; if (near !== !!g.shown) { g.shown = near; draw = true; } }
    }
    for (const g of W.groups) if (g.shown && g.changed) draw = true;
    if (draw) this.draw();
  }

  draw() {
    const used = {};
    for (const g of this.world.groups) {
      if (!g.shown) continue;
      g.changed = false;
      for (const t of g.things) {
        const i = used[t.kind] = (used[t.kind] ?? -1) + 1;
        // (tipped about the level axis across the way it falls, after its own turn)
        _q.setFromAxisAngle(UP, t.yaw).premultiply(_r.setFromAxisAngle(_a.set(Math.cos(t.dir), 0, -Math.sin(t.dir)), t.tilt));
        this.meshes[t.kind].setMatrixAt(i, _m.compose(_p.set(t.x, t.y, t.z), _q, _s));
      }
    }
    for (const [kind, m] of Object.entries(this.meshes)) { m.count = (used[kind] ?? -1) + 1; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
  }
}
