import * as THREE from 'three/webgpu';
import { Fn, attribute, cameraPosition, clamp as tclamp, dot, float, floor, fract, length, max, mix, normalWorld, normalize, positionWorld, pow, reflect, sin, smoothstep, step, texture, time, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './terrain.js';
import { MINE_LIFT } from './missions-data-mine.js';
import { bakeLight, clamp, lerp, mineRandom, probeLight, wrapPi } from './mine-cave.js';
import { BONES as B, Cast, OUTFITS, belt, boxOf, neckRing, part, rod, shell } from './mission-people.js';
import { ParticleBatch } from './missions-fx.js';
import { QUALITY } from './quality.js';
import { el } from './dom.js';
import { t } from './i18n.js';

// js/mine-world.js
// What the Silberberg missions are drawn with (js/missions-mine-ore.js, js/missions-mine-ride.js, js/missions-mine-tour.js;
// the shapes are js/mine-cave.js's): a mine under black, hung 400 m over its adit so that nothing of the town is near it.
//
//   light     no light of three.js: every material lights itself. The lanterns are baked into the corners (`lit`), over a
//             cool twilight in which one always finds one's way; three lamps move (`lamps`: the one on the helmet with its
//             cone, a flash or a fuse, Jöri's lantern), and a glimmer can run through the rock as a ring (`wave`)
//   Builder   timber, iron, stone: boxes and cylinders gathered into one mesh, their light baked with the rock's
//   Things    many of one kind (stones, ore, planks), each lit by the light at its place
//   Marks     on the ground: the shadow of a stone about to fall, rings, arrows
//   Glows     what shines: flames, glints, sparks
//   people    js/mission-people.js's figures in a miner's clothes, their cloth put under the mine's light
//   chase     the camera behind the player, never in the rock
// Everything goes with leave().

const PHONE = !!QUALITY.mobile;
const STYLE = 'body.mine-indoor .mission-prompt,body.mine-indoor .gta-prompt{display:none!important}';
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _c = new THREE.Color(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _s = new THREE.Vector3(1, 1, 1);

// --- The rock's grain: a small tile of noise (r: lumps, g: grain, b: cracks) ----------------------------------------------------
function grainTexture() {
  const N = 128, d = new Uint8Array(N * N * 4), rnd = mineRandom(7), tables = new Map();
  const noise = (x, y, p) => {
    if (!tables.has(p)) tables.set(p, Float32Array.from({ length: p * p }, () => rnd()));
    const T = tables.get(p), u = (x / N) * p, v = (y / N) * p, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, f = a * a * (3 - 2 * a), g = b * b * (3 - 2 * b), at = (m, n) => T[(m % p) + p * (n % p)];
    return lerp(lerp(at(i, j), at(i + 1, j), f), lerp(at(i, j + 1), at(i + 1, j + 1), f), g);
  };
  const cells = Array.from({ length: 26 }, () => [rnd() * N, rnd() * N]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let a = 1e9, b = 1e9;
    for (const [cx, cy] of cells) { const dx = Math.abs(x - cx), dy = Math.abs(y - cy), q = Math.hypot(Math.min(dx, N - dx), Math.min(dy, N - dy)); if (q < a) { b = a; a = q; } else if (q < b) b = q; }
    const lumps = noise(x, y, 4) * 0.5 + noise(x, y, 8) * 0.3 + noise(x, y, 16) * 0.2, grain = noise(x, y, 32) * 0.6 + noise(x, y, 64) * 0.4, o = (y * N + x) * 4;
    d[o] = 255 * lumps; d[o + 1] = 255 * grain; d[o + 2] = 255 * clamp((b - a + noise(x, y, 16) * 3 - 1.5) / 5, 0, 1); d[o + 3] = 255;
  }
  const tex = new THREE.DataTexture(d, N, N);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true;
  return tex;
}

// --- Light ---------------------------------------------------------------------------------------------------------------------
function createLight(origin) {
  const lamp = () => ({ pos: uniform(new THREE.Vector3(0, -99, 0)), col: uniform(new THREE.Vector3()) });
  return {
    origin: uniform(origin.clone()), ambient: uniform(new THREE.Vector3(0.115, 0.14, 0.19)), flicker: uniform(1), lamps: [lamp(), lamp(), lamp()], dir: uniform(new THREE.Vector3(0, 0, 1)), cone: uniform(0),
    wave: uniform(new THREE.Vector4(0, 0, 0, -1)), glimmer: uniform(0), grain: grainTexture()
  };
}
/** The moving lamps' light at p (mine's metres) with the normal n */
const moving = (L, p, n) => {
  let sum = vec3(0);
  L.lamps.forEach((l, i) => {
    const to = l.pos.sub(p), d2 = dot(to, to), dir = to.div(d2.max(0.01).sqrt()), wrap = dot(dir, n).mul(0.72).add(0.28).max(0);
    let v = wrap.div(d2.mul(0.11).add(1));
    if (i === 0) v = v.mul(mix(float(1), smoothstep(0.35, 0.93, dot(dir.negate(), L.dir)).mul(1.6).add(0.3), L.cone));
    sum = sum.add(l.col.mul(v));
  });
  // (the ring of a knock: where it is just passing the rock glimmers, and behind it for a moment)
  const r = length(p.sub(L.wave.xyz)), back = L.wave.w.sub(r);
  return sum.add(vec3(0.36, 0.72, 1.0).mul(L.glimmer).mul(smoothstep(-0.6, 0.3, back)).mul(smoothstep(20, 0.5, back).mul(0.45).add(smoothstep(2.2, 0.2, back).mul(1.2))));
};
/** The light on something at its place: `baked` a node of the lanterns' light there */
const lightOn = (L, baked, open = float(1)) => { const p = positionWorld.sub(L.origin).toVar(), n = normalize(normalWorld).toVar(); return L.ambient.mul(open).mul(n.y.mul(0.22).add(0.9)).add(baked.mul(L.flicker)).add(moving(L, p, n).mul(open.mul(0.5).add(0.5))); };

/** The rock and everything built into it: one material */
function solidMaterial(L) {
  const m = new THREE.MeshBasicNodeMaterial({ fog: false });
  m.colorNode = Fn(() => {
    const base = attribute('color', 'vec4'), lit = attribute('lit', 'vec4'), ore = attribute('ore', 'float');
    const p = positionWorld.sub(L.origin).toVar(), n = normalize(normalWorld).toVar(), w = pow(n.abs(), vec3(4)).toVar();
    w.divAssign(w.x.add(w.y).add(w.z));
    const read = (s) => texture(L.grain, p.zy.mul(s)).mul(w.x).add(texture(L.grain, p.xz.mul(s)).mul(w.y)).add(texture(L.grain, p.xy.mul(s)).mul(w.z));
    const big = read(0.11).toVar(), small = read(0.43).toVar();
    const grain = big.x.mul(0.9).add(small.y.mul(0.5)).add(0.28).mul(mix(float(0.62), float(1), big.z)).mul(mix(float(0.8), float(1), small.z));
    const light = lightOn(L, lit.xyz.mul(lit.xyz).mul(4), lit.w).toVar();
    // the vein: a band broken up by the grain, silver-blue galena and honey-brown sphalerite, its facets catching the light
    const vein = smoothstep(0.52, 0.6, ore.add(big.x.sub(0.5).mul(1.1)).add(small.x.sub(0.5).mul(0.3))).mul(step(0.02, ore)).toVar();
    const oreCol = mix(vec3(0.5, 0.6, 0.78), vec3(0.95, 0.52, 0.13), smoothstep(0.46, 0.56, read(0.055).x.add(small.x.mul(0.12)).sub(0.06)));
    const cell = floor(p.mul(15)), h = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))).mul(43758.5453)), glint = pow(sin(h.mul(80).add(dot(cameraPosition, vec3(1.7, 1.1, 1.9))).add(time.mul(0.7))).mul(0.5).add(0.5), 18).mul(step(0.72, h));
    const beds = sin(p.y.mul(5.2).add(big.x.mul(7)).add(big.y.mul(4))).mul(0.5).add(0.5), stone = base.xyz.mul(mix(float(1), grain.mul(grain).mul(0.62).add(0.08).mul(mix(float(0.78), float(1.12), beds.mul(w.y.oneMinus()).add(w.y.mul(0.6)))), base.w)), col = mix(stone, oreCol.mul(small.y.mul(1.1).add(0.2)).mul(mix(float(0.5), float(1), small.z)), vein);
    // (wet rock: a little shine under the lamp)
    const view = normalize(cameraPosition.sub(positionWorld)), wet = pow(max(dot(reflect(view.negate(), n), normalize(L.lamps[0].pos.sub(p))), 0), 12).mul(small.y).mul(base.w).mul(0.16);
    return col.mul(mix(light, light.min(1.0), vein)).add(light.mul(wet)).add(oreCol.mul(vein).mul(glint.mul(light.length().min(1.6).add(0.25)).mul(1.5).add(0.05)));
  })();
  return m;
}
/** Things of one kind: the light at each one's place in `probe` (rgb; w: how much it shines by itself) */
function thingMaterial(L, { sparkle = 0 } = {}) {
  const m = new THREE.MeshBasicNodeMaterial({ fog: false });
  m.colorNode = Fn(() => {
    const probe = attribute('probe', 'vec4'), tint = attribute('tint', 'vec3'), col = attribute('color', 'vec3').mul(tint);
    let out = col.mul(lightOn(L, probe.xyz)).add(col.mul(probe.w));
    if (sparkle) { const n = normalize(normalWorld), g = pow(max(dot(n, normalize(cameraPosition.sub(positionWorld))), 0), 10); out = out.add(col.mul(g).mul(sparkle)); }
    return out;
  })();
  return m;
}

// --- Building -----------------------------------------------------------------------------------------------------------------------
/** Boxes and cylinders gathered into one mesh; the light is baked when it is made (MineWorld.add) */
export class Builder {
  constructor(seed = 3) { this.parts = []; this.rnd = mineRandom(seed); }
  /** `m` a Matrix4 the part is put through; `grain`: how much of the rock's grain shows on it, `glow` it shines by itself (0..1) */
  put(geometry, hex, { m = null, grain = 0.35, vary = 0.16 } = {}) {
    let g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (g !== geometry) geometry.dispose();
    for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
    if (m) g.applyMatrix4(m);
    if (this.at) g.applyMatrix4(this.at);
    g.computeVertexNormals();
    const n = g.attributes.position.count, c = new Float32Array(n * 4), f = 1 - vary / 2 + vary * this.rnd();
    _c.set(hex);
    for (let i = 0; i < n; i++) { c[i * 4] = _c.r * f; c[i * 4 + 1] = _c.g * f; c[i * 4 + 2] = _c.b * f; c[i * 4 + 3] = grain; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 4)); this.parts.push(g);
    return this;
  }
  box(w, h, d, x, y, z, hex, { rx = 0, ry = 0, rz = 0, ...o } = {}) { return this.put(new THREE.BoxGeometry(w, h, d), hex, { m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(_e.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1)), ...o }); }
  /** A beam from a to b ([x, y, z]), w wide and h high (round: a trunk) */
  beam(a, b, w, h, hex, o = {}) {
    const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), l = D.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.divideScalar(l));
    const g = o.round ? new THREE.CylinderGeometry(w / 2, w * 0.56, l, 7) : new THREE.BoxGeometry(w, l, h);
    return this.put(g, hex, { m: new THREE.Matrix4().compose(A.addScaledVector(D, l / 2), q, new THREE.Vector3(1, 1, 1)), ...o });
  }
  cyl(r0, r1, h, x, y, z, hex, seg = 10, o = {}) { return this.put(new THREE.CylinderGeometry(r0, r1, h, seg), hex, { m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0)), new THREE.Vector3(1, 1, 1)), ...o }); }
  /** Everything put in by `f` turned by yaw and moved to (x, y, z) */
  group(x, y, z, yaw, f) { const was = this.at; this.at = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z); if (was) this.at.premultiply(was); f(this); this.at = was; return this; }
  merge() { const g = mergeGeometries(this.parts); for (const p of this.parts) p.dispose(); this.parts = []; return g; }
}
const WOOD = 0x9a6a3c, IRON = 0x5d5f66;
export { WOOD, IRON };
/** A set of timbers across a gallery at (x, z), its way along `yaw`; w half the width, h the height */
export function timbers(b, x, y, z, yaw, w, h, hex = WOOD) {
  b.group(x, y, z, yaw, () => {
    b.beam([-w * 1.0, 0, 0], [-w * 0.82, h, 0.03], 0.26, 0.26, hex, { round: true }).beam([w * 1.0, 0, 0], [w * 0.82, h, -0.03], 0.26, 0.26, hex, { round: true }).beam([-w * 0.98, h + 0.08, 0], [w * 0.98, h + 0.08, 0.04], 0.3, 0.3, hex, { round: true });
    for (const s of [-1, 1]) b.beam([s * w * 0.86, h - 0.75, 0.02], [s * w * 0.52, h - 0.05, 0.02], 0.13, 0.13, hex);
  });
}
/** A lantern at (x, y, z), hung by its hook */
export function lantern(b, x, y, z) {
  b.cyl(0.075, 0.1, 0.07, x, y + 0.15, z, 0x3a3227, 8, { grain: 0 }).cyl(0.1, 0.1, 0.05, x, y - 0.13, z, 0x3a3227, 8, { grain: 0 }).cyl(0.012, 0.012, 0.24, x, y + 0.3, z, 0x2a2622, 4, { grain: 0 });
  for (let i = 0; i < 4; i++) b.box(0.014, 0.24, 0.014, x + Math.cos(i * 1.571 + 0.78) * 0.082, y, z + Math.sin(i * 1.571 + 0.78) * 0.082, 0x3a3227, { grain: 0 });
}
/** Rails along points [{ x, y, z }] (every ~1 m) */
export function rails(b, P, { gauge = 0.36, sleepers = true, skip = null } = {}) {
  for (let i = 0; i + 1 < P.length; i++) {
    if (skip?.(i)) continue;
    const a = P[i], c = P[i + 1], dx = c.x - a.x, dz = c.z - a.z, l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l;
    for (const s of [-1, 1]) b.beam([a.x + nx * gauge * s, a.y + 0.13, a.z + nz * gauge * s], [c.x + nx * gauge * s, c.y + 0.13, c.z + nz * gauge * s], 0.06, 0.08, 0x9a9ca3, { grain: 0.15 });
    if (sleepers) b.box(gauge * 2 + 0.42, 0.09, 0.2, a.x, a.y + 0.045, a.z, 0x7a5634, { ry: Math.atan2(dx, dz) });
  }
}

/** The ore cart as a mesh of its own (Things' light): a wooden box with iron bands on four wheels */
export function cartGeometry() {
  const b = new Builder(11), W = 0.52, L = 0.8, y0 = 0.42, H = 0.62;
  b.box(W * 1.8, 0.07, L * 1.9, 0, y0, 0, 0x7a5230);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) { b.box(0.05, H / 3 - 0.015, L * 2, s * (W + k * 0.035), y0 + 0.13 + (k * H) / 3, 0, 0xa06b3a, { rz: -s * 0.12 }); b.box(W * 2 + k * 0.06, H / 3 - 0.015, 0.05, 0, y0 + 0.13 + (k * H) / 3, s * (L + k * 0.02), 0xa06b3a, { rx: s * 0.05 }); }
    for (const z of [-0.6, 0, 0.6]) b.box(0.03, H + 0.04, 0.07, s * (W + 0.07), y0 + H / 2 + 0.02, z, 0x4d5058, { rz: -s * 0.12 });
    b.box(0.07, 0.05, L * 2.1, s * (W + 0.11), y0 + H + 0.05, 0, 0x5d6068); b.box(W * 2.3, 0.05, 0.07, 0, y0 + H + 0.05, s * (L + 0.05), 0x5d6068);
    for (const z of [-0.48, 0.48]) { b.cyl(0.21, 0.21, 0.07, s * 0.37, 0.3, z, 0x44464d, 14, { rz: Math.PI / 2 }); b.cyl(0.06, 0.06, 0.1, s * 0.4, 0.3, z, 0x8b8e96, 8, { rz: Math.PI / 2 }); }
  }
  for (const z of [-0.48, 0.48]) b.cyl(0.035, 0.035, 0.8, 0, 0.3, z, 0x44464d, 6, { rz: Math.PI / 2 });
  // the brake's lever and the lantern at the front
  b.beam([-W - 0.18, 0.35, -0.3], [-W - 0.22, 1.25, -0.55], 0.05, 0.05, 0x6a6d75).box(0.07, 0.16, 0.07, -W - 0.22, 1.27, -0.55, 0xc8452c);
  b.cyl(0.09, 0.11, 0.24, 0, y0 + H - 0.12, L + 0.17, 0xffd98a, 8).cyl(0.12, 0.1, 0.05, 0, y0 + H + 0.03, L + 0.17, 0x3a3227, 8);
  return strip(b.merge());
}
/** A geometry of a Builder for Things: its colour as three floats */
const strip = (g) => { const c = g.attributes.color, a = new Float32Array(c.count * 3); for (let i = 0; i < c.count; i++) { a[i * 3] = c.array[i * 4]; a[i * 3 + 1] = c.array[i * 4 + 1]; a[i * 3 + 2] = c.array[i * 4 + 2]; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
/** A lump of rock (r 1), every corner pushed in or out */
export function stoneGeometry(seed = 1, detail = 1, vary = 0.34) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, rnd = mineRandom(seed), key = new Map();
  for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; if (!key.has(k)) key.set(k, 1 - vary * rnd()); p.setXYZ(i, p.getX(i) * key.get(k), p.getY(i) * key.get(k), p.getZ(i) * key.get(k)); }
  const b = new Builder(seed); b.put(g, 0xffffff, { vary: 0 });
  return strip(b.merge());
}
export function thingGeometry(f, seed = 5) { const b = new Builder(seed); f(b); return strip(b.merge()); }

export class Things {
  constructor(world, geometry, max, { sparkle = 0 } = {}) {
    this.world = world; this.max = max;
    for (const [k, n] of [['probe', 4], ['tint', 3]]) geometry.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage));
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    const m = this.mesh = new THREE.InstancedMesh(geometry, thingMaterial(world.L, { sparkle }), max);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; this.probe = geometry.attributes.probe; this.tint = geometry.attributes.tint;
    world.group.add(m); this.n = 0;
  }
  begin() { this.n = 0; }
  /** One at (x, y, z), turned (rx, ry, rz) or by a quaternion, `s` large (a number or [x, y, z]); tint a hex, glow 0.. */
  add(x, y, z, { rx = 0, ry = 0, rz = 0, q = null, s = 1, tint = 0xffffff, glow = 0, probe = null } = {}) {
    if (this.n >= this.max) return;
    const i = this.n++;
    if (Array.isArray(s)) _s.set(...s); else _s.set(s, s, s);
    this.mesh.setMatrixAt(i, _m.compose(_v.set(x, y, z), q || _q.setFromEuler(_e.set(rx, ry, rz)), _s));
    const l = probe || this.world.probe(x, y + 0.3, z);
    this.probe.setXYZW(i, l[0], l[1], l[2], glow); _c.set(tint); this.tint.setXYZ(i, _c.r, _c.g, _c.b);
  }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) this.mesh.instanceMatrix.needsUpdate = this.probe.needsUpdate = this.tint.needsUpdate = true; }
}

/** What shines: round glows facing the camera, added to the picture */
class Glows {
  constructor(world, max) {
    const g = new THREE.PlaneGeometry(1, 1), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    this.col = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('glow', this.col);
    m.colorNode = Fn(() => { const r = length(uv().sub(0.5)).mul(2), k = tclamp(float(1).sub(r), 0, 1); return attribute('glow', 'vec3').mul(k.mul(k).mul(k).add(smoothstep(0.24, 0.05, r).mul(0.9))); })();
    this.mesh = new THREE.InstancedMesh(g, m, max); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.renderOrder = 995; this.max = max; this.n = 0; world.group.add(this.mesh);
  }
  begin(q) { this.n = 0; this.q = q; }
  add(x, y, z, size, r, g, b) { if (this.n >= this.max) return; const i = this.n++; this.mesh.setMatrixAt(i, _m.compose(_v.set(x, y, z), this.q, _s.set(size, size, size))); this.col.setXYZ(i, r, g, b); }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = this.col.needsUpdate = true; }
}
/** Signs on the ground: 0 the shadow of a falling stone (k: how near it is), 1 a ring, 2 an arrow */
class Marks {
  constructor(world, most) {
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3).setUsage(THREE.DynamicDrawUsage); this.c = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('mark', this.a); g.setAttribute('tint', this.c);
    const node = Fn(() => {
      const k = attribute('mark', 'vec3'), tint = attribute('tint', 'vec3'), p = uv().sub(0.5).mul(2).toVar(), r = length(p), rim = smoothstep(0.84, 0.9, r).mul(smoothstep(1, 0.95, r));
      const dark = smoothstep(k.y.mul(0.85).add(0.1), k.y.mul(0.85).sub(0.02), r).mul(0.8), shadow = vec4(mix(vec3(0), tint, rim), max(dark, rim));
      const ring = vec4(tint, rim.add(smoothstep(0.9, 0.2, r).mul(0.16)).mul(k.z));
      // (the arrow: a chevron pointing to -v, the way it is turned)
      const q = p.y.sub(p.x.abs().mul(0.75)), arrow = vec4(tint, smoothstep(-0.66, -0.6, q).mul(smoothstep(-0.16, -0.22, q)).mul(smoothstep(0.86, 0.8, p.x.abs())).mul(k.z));
      return mix(mix(shadow, ring, step(0.5, k.x)), arrow, step(1.5, k.x));
    })();
    m.colorNode = node.xyz; m.opacityNode = node.w;
    this.mesh = new THREE.InstancedMesh(g, m, most); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.renderOrder = 980; this.max = most; this.n = 0; world.group.add(this.mesh);
  }
  begin() { this.n = 0; }
  add(kind, x, y, z, size, hex, { k = 1, alpha = 1, yaw = 0 } = {}) { if (this.n >= this.max) return; const i = this.n++; this.mesh.setMatrixAt(i, _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(0, yaw, 0)), _s.set(size, 1, size))); this.a.setXYZ(i, kind, k, alpha); _c.set(hex); this.c.setXYZ(i, _c.r, _c.g, _c.b); }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = this.a.needsUpdate = this.c.needsUpdate = true; }
}

/** Water: dark, the lamps on its ripples */
export function waterMesh(world, w, d, { colour = 0x1b4650, alpha = 0.82, flow = 0.05 } = {}) {
  const L = world.L, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }), c = new THREE.Color(colour);
  const node = Fn(() => {
    const p = positionWorld.sub(L.origin).toVar(), a = texture(L.grain, p.xz.mul(0.13).add(vec2(time.mul(flow), time.mul(flow * 0.4)))).x, b = texture(L.grain, p.xz.mul(0.21).sub(vec2(time.mul(flow * 0.7), time.mul(-flow)))).x;
    const n = normalize(vec3(a.sub(0.5).mul(0.55), 1, b.sub(0.5).mul(0.55))), view = normalize(cameraPosition.sub(positionWorld)).toVar(), r = reflect(view.negate(), n).toVar(), fres = pow(float(1).sub(max(dot(view, vec3(0, 1, 0)), 0)), 3).mul(0.6).add(0.12);
    let shine = vec3(0);
    for (const l of L.lamps) { const to = l.pos.sub(p), dd = dot(to, to); shine = shine.add(l.col.mul(pow(max(dot(r, normalize(to)), 0), 40)).mul(2.4).div(dd.mul(0.03).add(1))); }
    const lit = L.ambient.mul(1.5).add(moving(L, p, vec3(0, 1, 0)).mul(0.6)), crest = smoothstep(0.58, 0.72, a.add(b).mul(0.5));
    return vec4(vec3(c.r, c.g, c.b).mul(lit).mul(1.6).add(lit.mul(fres).mul(0.4)).add(lit.mul(crest).mul(0.22)).add(shine), float(alpha).add(fres.mul(0.15)));
  })();
  m.colorNode = node.xyz; m.opacityNode = node.w;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m); mesh.frustumCulled = false; mesh.renderOrder = 960;
  world.group.add(mesh);
  return mesh;
}

// --- The people ------------------------------------------------------------------------------------------------------------------
const lampHat = (h, hex) => [part(shell(h, 0.03, (a) => 1.5 - 0.22 * Math.max(0, Math.sin(a)) + 0.15 * Math.max(0, -Math.sin(a))), hex, B.HEAD), part(new THREE.CylinderGeometry(0.034, 0.04, 0.05, 12).rotateX(Math.PI / 2).translate(0, h.y + 0.055, h.z + h.rz + 0.035), 0xfff2c4, B.HEAD)];
const basket = () => [ // (on the back: kind 5, Figure.wear({ pack }))
  part(new THREE.CylinderGeometry(0.2, 0.15, 0.44, 10, 1, true).scale(1, 1, 0.8).translate(0, 1.22, -0.27), 0xa8783f, B.CHEST, 5), part(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 10).scale(1, 1, 0.8).translate(0, 1.01, -0.27), 0x6d4a26, B.CHEST, 5),
  ...[1.1, 1.26, 1.42].map((y) => part(new THREE.TorusGeometry(0.168 + (y - 1.1) * 0.12, 0.012, 5, 14).rotateX(Math.PI / 2).scale(1, 1, 0.8).translate(0, y, -0.27), 0x5d3d1e, B.CHEST, 5)),
  // (its straps over the shoulders, down the chest and back under the arms)
  ...[-1, 1].flatMap((s) => [[[0.1, 1.44, -0.14], [0.105, 1.535, -0.035], 0.019], [[0.105, 1.535, -0.035], [0.107, 1.515, 0.045], 0.019], [[0.107, 1.515, 0.045], [0.115, 1.4, 0.112], 0.018], [[0.115, 1.4, 0.112], [0.13, 1.2, 0.132], 0.016], [[0.13, 1.2, 0.132], [0.165, 1.08, -0.08], 0.013]].map(([a, b, r]) => part(rod([a[0] * s, a[1], a[2]], [b[0] * s, b[1], b[2]], r, 6), 0x4a2f1a, B.CHEST, 5)))
];
OUTFITS.mineVisitor ||= { top: 0xc9742a, hem: 0.88, puff: 0.014, legs: 0x3b4658, shoes: 0x1c1a19, gear: (h) => [neckRing(h, 0x8a4a18), ...lampHat(h, 0xe7bd3c), ...belt(0x3a2817), ...basket()] };
OUTFITS.mineGuide ||= { top: 0x2f3440, hem: 0.84, puff: 0.02, legs: 0x4a3c30, shoes: 0x1a1512, gear: (h) => [
  neckRing(h, 0xb33a2a), part(new THREE.CylinderGeometry(0.155, 0.165, 0.018, 18).translate(0, h.y + 0.055, h.z), 0x2a1f17, B.HEAD), part(new THREE.CylinderGeometry(0.085, 0.108, 0.13, 16).translate(0, h.y + 0.12, h.z), 0x32251b, B.HEAD), part(new THREE.CylinderGeometry(0.11, 0.111, 0.025, 16).translate(0, h.y + 0.07, h.z), 0xb33a2a, B.HEAD),
  ...belt(0x6b4a2c, { buckle: 0xd8b45a }), part(boxOf(0.3, 0.34, 0.02, 0, 0.8, -0.15, 0.05), 0x7a5230, B.PELVIS), ...[1.18, 1.28, 1.38].map((y) => part(boxOf(0.022, 0.022, 0.012, 0, y, 0.14), 0xd8b45a, B.CHEST))] };

// --- The mine --------------------------------------------------------------------------------------------------------------------------
export class MineWorld {
  constructor(run, door, { people = 1, glows = 220, dust = PHONE ? 110 : 240 } = {}) {
    this.run = run;
    const o = this.origin = new THREE.Vector3(door.x, groundHeight(door.x, door.z) + MINE_LIFT, door.z);
    const g = this.group = new THREE.Group(); g.name = 'MineInterior'; g.position.copy(o); g.userData.terrain = 'absolute'; run.group.add(g);
    this.L = createLight(o); this.solid = solidMaterial(this.L); this.levels = []; this.level = null; this.t = 0; this.shake = 0; this.cast = new Cast(run, people);
    this.hull = new THREE.Mesh(new THREE.BoxGeometry(150, 150, 150), new THREE.MeshBasicNodeMaterial({ color: 0x000000, side: THREE.BackSide, fog: false })); this.hull.frustumCulled = false; g.add(this.hull);
    this.marks = new Marks(this, 56); this.glows = new Glows(this, glows); this.dust = new ParticleBatch(g, { max: dust });
    this.dust.mesh.material.fog = false;
    this.cam = { yaw: 0, pitch: 0.42, dist: 3, x: 0, y: 0, z: 0, set: false, free: 0, roll: 0, fov: 0 };
    if (!document.getElementById('mine-indoor-css')) { const s = el('style', null, STYLE); s.id = 'mine-indoor-css'; document.head.append(s); }
    document.body.classList.add('mine-indoor');
    this.fade = el('div'); this.fade.style.cssText = 'position:fixed;inset:0;background:#000;z-index:11;pointer-events:none;opacity:1;transition:opacity .7s'; document.body.append(this.fade);
    requestAnimationFrame(() => requestAnimationFrame(() => { if (this.fade) this.fade.style.opacity = '0'; }));
    const cm = run.hooks.controllerManager; this.prevDriver = cm.personDriver ?? null;
    cm.personDriver = (_dt, m) => { m.entities.person.speed = 0; }; // (the walker waits at the door)
    this.snow = run.scene.getObjectByName('precipitation');
  }
  /** The picture dark (true) or clear again, over `s` seconds */
  dark(on, s = 0.5) { this.fade.style.transition = `opacity ${s}s`; this.fade.style.opacity = on ? '1' : '0'; }

  /** A level: a cave with its lanterns { x, y, z, c, s, r } and a Builder; `paint(x, y, z, nx, ny, nz)` → [r, g, b, ore] of the rock */
  addLevel(cave, lamps, builder, paint) {
    const group = new THREE.Group(), mesh = cave.mesh || cave.build(), field = (x, y, z) => cave.field(x, y, z), n = mesh.position.length / 3, geo = new THREE.BufferGeometry(), col = new Float32Array(n * 4), ore = new Float32Array(n);
    for (let i = 0; i < n; i++) { const k = i * 3, c = paint(mesh.position[k], mesh.position[k + 1], mesh.position[k + 2], mesh.normal[k], mesh.normal[k + 1], mesh.normal[k + 2]); col[i * 4] = c[0]; col[i * 4 + 1] = c[1]; col[i * 4 + 2] = c[2]; col[i * 4 + 3] = 1; ore[i] = c[3] || 0; }
    geo.setAttribute('position', new THREE.BufferAttribute(mesh.position, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(mesh.normal, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 4)); geo.setAttribute('ore', new THREE.BufferAttribute(ore, 1));
    geo.setAttribute('lit', new THREE.BufferAttribute(bakeLight(mesh.position, mesh.normal, lamps, field), 4, true)); geo.setIndex(new THREE.BufferAttribute(mesh.index, 1));
    const level = { group, cave, lamps, field, flames: lamps.filter((l) => l.flame !== false) };
    group.add(new THREE.Mesh(geo, this.solid));
    this.addBuilt(level, builder);
    this.group.add(group); group.visible = false; this.levels.push(level);
    return level;
  }
  /** What a Builder holds, its light baked, into a level (the ride makes its rock itself) */
  addBuilt(level, builder, shade = true) {
    if (!builder?.parts.length) return null;
    const g = builder.merge(), n = g.attributes.position.count;
    g.setAttribute('ore', new THREE.BufferAttribute(new Float32Array(n), 1));
    g.setAttribute('lit', new THREE.BufferAttribute(bakeLight(g.attributes.position.array, g.attributes.normal.array, level.lamps, shade ? level.field : null), 4, true));
    const m = new THREE.Mesh(g, this.solid); level.group.add(m);
    return m;
  }
  show(level) { this.level = level; for (const l of this.levels) l.group.visible = l === level; this.cam.set = false; }
  probe(x, y, z) { return probeLight(this.level?.lamps || [], x, y, z, null); }

  // --- People
  person(o) { const f = this.cast.add(o); f.mesh.castShadow = f.mesh.receiveShadow = false; f.lit = uniform(new THREE.Vector3()); this.relight(f); return f; }
  /** The figure's cloth under the mine's light (again when its model has come: js/mission-people.js makes a new material) */
  relight(f) {
    const was = f.mesh.material;
    if (was === f.mine) return;
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, alphaTest: was.alphaTestNode ? 0 : 0.5, fog: false }), skin = was.emissiveNode ? was.colorNode.add(was.emissiveNode) : was.colorNode; // (teeth and eyes: js/character/material.js has their brightness in the emissive part)
    m.positionNode = was.positionNode; m.colorNode = skin.mul(lightOn(this.L, f.lit)).add(skin.mul(0.05)); m.opacityNode = was.opacityNode; m.alphaTestNode = was.alphaTestNode; m.userData = was.userData;
    f.mine = f.mesh.material = m; f.warm = Math.max(f.warm, 3);
    if (f.gear) { // (what they carry: js/mission-people.js)
      const g = f.gear.material, n = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false });
      n.positionNode = g.positionNode; n.colorNode = g.colorNode.mul(lightOn(this.L, f.lit)).add(g.colorNode.mul(0.05)); n.userData = g.userData;
      f.gear.material = n;
    }
  }
  /** The ground for a figure's feet, in the world (as PersonRig asks for it: owner, x, z) */
  get ground() { return this._ground ??= (_, x, z) => this.origin.y + (this.level?.cave ? this.level.cave.floor(x - this.origin.x, z - this.origin.z) : 0); }
  lightPerson(f, x, y, z) { this.relight(f); const p = this.probe(x, y + 1.1, z); f.lit.value.set(p[0], p[1], p[2]); }

  // --- Lamps
  lamp(i, x, y, z, r, g, b) { const l = this.L.lamps[i]; l.pos.value.set(x, y, z); l.col.value.set(r, g, b); }
  /** A ring of glimmer from (x, y, z), k: its strength */
  glimmerAt(x, y, z, k = 1) { this.L.wave.value.set(x, y, z, 0); this.waveK = k; this.waveT = 0; }

  // --- The camera
  /** The turns the player made with the mouse, a finger or the right stick since the last frame */
  look() { const cs = this.run.hooks.cameraSystem, y = cs.orbitYawOffset || 0, p = cs.orbitPitchOffset || 0; cs.orbitYawOffset = cs.orbitPitchOffset = 0; if (Math.abs(y) + Math.abs(p) > 1e-4) this.cam.free = 1.6; return { y, p }; }
  /** Behind (x, y, z), looking along the yaw of its own; `follow` the yaw it turns to by itself, `rate` 1/s */
  chase(cam, dt, { x, y, z, follow = null, rate = 1.2, dist = 4.4, pitch = 0.36, high = 1.45, ahead = 1.2, fov = 0 }) {
    const c = this.cam, field = this.level.cave, turn = this.look();
    c.yaw = wrapPi(c.yaw + turn.y); c.tilt = clamp((c.tilt || 0) + turn.p, -0.35, 0.6); c.free = Math.max(0, c.free - dt);
    if (follow !== null && !c.free) { c.yaw = wrapPi(c.yaw + wrapPi(follow - c.yaw) * (1 - Math.exp(-rate * dt))); c.tilt *= Math.exp(-dt * 0.8); }
    if (c.set && Math.hypot(x - c.x, y + high - c.y, z - c.z) > 5) c.set = false; // (set down somewhere else)
    if (!c.set && follow !== null) c.yaw = follow;
    c.pitch = c.set ? lerp(c.pitch, pitch, 1 - Math.exp(-dt * 2.5)) : pitch;
    const k = c.set ? 1 - Math.exp(-dt * 14) : 1; c.x = lerp(c.x, x, k); c.y = lerp(c.y, y + high, k); c.z = lerp(c.z, z, k);
    const P = clamp(c.pitch + c.tilt, -0.1, 1.15), fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), bx = -fx * Math.cos(P), by = Math.sin(P), bz = -fz * Math.cos(P);
    const free = field.reach(c.x, c.y, c.z, bx, by, bz, dist, 0.32);
    c.dist = c.set ? (free < c.dist ? lerp(c.dist, free, 1 - Math.exp(-dt * 16)) : lerp(c.dist, free, 1 - Math.exp(-dt * 2.6))) : free;
    c.dist = Math.min(c.dist, free + 0.25); c.set = true;
    this.place(cam, dt, c.x + bx * c.dist, c.y + by * c.dist, c.z + bz * c.dist, c.x + fx * ahead, c.y - 0.12, c.z + fz * ahead, fov);
    return c.dist;
  }
  /** The camera at a point looking at another (the mine's metres), shaken as much as it shakes */
  place(cam, dt, x, y, z, tx, ty, tz, fov = 0, roll = 0) {
    const o = this.origin;
    if (!this.camera) { this.camera = cam; this.was = { near: cam.near, far: cam.far, fov: cam.fov }; }
    const f = fov || (innerWidth < innerHeight ? 74 : 60);
    if (cam.near !== 0.1 || cam.far !== 260 || Math.abs(cam.fov - f) > 0.02) { cam.near = 0.1; cam.far = 260; cam.fov = f; cam.updateProjectionMatrix(); }
    this.shake = Math.max(0, this.shake - dt * 1.4);
    const s = Math.min(1, this.shake) ** 2 * 0.22, T = this.t * 31;
    cam.position.set(o.x + x + Math.sin(T) * s, o.y + y + Math.sin(T * 1.31 + 1) * s, o.z + z + Math.sin(T * 0.83 + 2) * s);
    cam.lookAt(o.x + tx + Math.sin(T * 1.17) * s, o.y + ty, o.z + tz + Math.cos(T * 0.93) * s);
    if (roll) cam.rotateZ(roll);
    cam.updateMatrixWorld();
    this.hull.position.set(x, y, z);
    if (this.snow) this.snow.visible = false;
  }

  // --- Dust and stones
  puff(x, y, z, { n = 6, size = 1.2, grow = 3, spread = 0.8, up = 0.6, life = 1.6, alpha = 0.5, tone = [0.42, 0.37, 0.31], drag = 1.4, vx = 0, vz = 0 } = {}) {
    if (PHONE) { n = Math.ceil(n * 0.5); alpha = Math.min(0.9, alpha * 1.15); }
    const l = this.probe(x, y, z), k = clamp(0.35 + (l[0] + l[1] + l[2]) / 3, 0.35, 1.25);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.random() * spread; this.dust.spawn({ x: x + Math.cos(a) * r, y: y + Math.random() * 0.4, z: z + Math.sin(a) * r, vx: vx + Math.cos(a) * r * 1.6, vz: vz + Math.sin(a) * r * 1.6, vy: up * (0.4 + Math.random()), life: life * (0.7 + 0.6 * Math.random()), size0: size * (0.6 + 0.5 * Math.random()), size1: size * grow, r: tone[0] * k, g: tone[1] * k, b: tone[2] * k, alpha, drag }); }
  }
  /** Grit trickling from the roof over (x, z) */
  trickle(x, z, y, h) { this.dust.spawn({ x: x + (Math.random() - 0.5) * 0.7, y: y + h - 0.3, z: z + (Math.random() - 0.5) * 0.7, vy: -0.5, gravity: 6, life: 0.95, size0: 0.1, size1: 0.22, r: 0.6, g: 0.53, b: 0.43, alpha: 0.9 }); }
  /** The stones of a Rockfall: their shadows on the ground, grit from the roof, the stone itself */
  fallingStones(fall, things, dt, roof = null) {
    for (const s of fall.list) {
      const y = this.level.cave.floor(s.x, s.z, _up), h = roof ?? _up.h, k = clamp(s.t / s.warn, 0, 1), drop = 0.42, left = s.warn - s.t;
      if (!s.down) { this.marks.add(0, s.x, y + 0.09, s.z, s.r * 1.12, k > 0.6 ? 0xff5a34 : 0xffb23e, { k: 0.25 + 0.75 * k }); if (Math.random() < dt * (PHONE ? 9 : 18)) this.trickle(s.x, s.z, y, h); }
      const big = s.r > 2, size = big ? 1.5 : 0.36 + (s.id % 5) * 0.05;
      if (left < drop && left > 0) things.add(s.x, y + size * 0.5 + (h - 0.5) * (1 - (1 - left / drop) ** 2), s.z, { rx: s.id + left * 6, rz: s.id * 2 + left * 4, s: big ? [2.1, 1.2, 2] : size, tint: 0x9a8b7a });
      else if (left <= 0) { const e = Math.min(1, -left / 1.4); if (big) things.add(s.x, y + 0.4 - e * e * 1.8, s.z, { rx: 0.1, ry: s.id, s: [2.1, 1.0, 2], tint: 0x9a8b7a }); else for (let i = 0; i < 3; i++) { const a = s.id * 1.7 + i * 2.1, r = Math.min(1, -left * 5) * (0.35 + i * 0.12); things.add(s.x + Math.cos(a) * r, y + size * 0.35 - e * e * 0.5, s.z + Math.sin(a) * r, { rx: a, ry: i, s: size * (0.62 - i * 0.12), tint: 0x9a8b7a }); } }
    }
  }
  /** After everything: lights, glows, dust */
  frame(cam, dt) {
    this.t += dt;
    const T = this.t;
    this.L.flicker.value = 0.96 + 0.035 * Math.sin(T * 9.7) * Math.sin(T * 6.1) + 0.015 * Math.sin(T * 23);
    if (this.waveK) { this.waveT += dt; this.L.wave.value.w = this.waveT * 17; this.L.glimmer.value = this.waveK * clamp(1.9 - this.waveT * 0.7, 0, 1); if (this.waveT > 2.8) { this.waveK = 0; this.L.glimmer.value = 0; } }
    // (the lanterns' flames and their halo)
    const G = this.glows;
    if (this.level) this.level.flames.forEach((l, i) => { const f = 0.9 + 0.1 * Math.sin(T * 11 + i * 2.3) * Math.sin(T * 7 + i), d = l.size || 1; G.add(l.x, l.y, l.z, 0.95 * d * f, l.c[0] * 0.5, l.c[1] * 0.45, l.c[2] * 0.4); G.add(l.x, l.y - 0.01, l.z, 0.24 * d, l.c[0] * 2.2, l.c[1] * 2, l.c[2] * 1.6); });
    this.dust.update(dt, cam);
    this.cast.flush();
  }
  leave() {
    if (!this.group) return;
    const geometries = new Set(), materials = new Set();
    this.cast.gone = true;
    for (const f of this.cast.people) { f.shown = false; f.mesh.removeFromParent(); f.mesh.geometry.dispose(); f.mesh.material.dispose(); }
    this.dust.dispose?.();
    this.group.removeFromParent();
    this.group.traverse((o) => { if (o.geometry) geometries.add(o.geometry); if (o.material) materials.add(o.material); if (o.isInstancedMesh) o.dispose(); });
    for (const g of geometries) g.dispose();
    for (const m of materials) { m.map?.dispose(); m.dispose(); }
    this.solid.dispose(); this.L.grain.dispose();
    this.fade.remove(); document.body.classList.remove('mine-indoor');
    if (this.camera) { Object.assign(this.camera, this.was); this.camera.updateProjectionMatrix(); }
    if (this.snow) this.snow.visible = true;
    this.run.hooks.controllerManager.personDriver = this.prevDriver;
    const cs = this.run.hooks.cameraSystem; cs.orbitYawOffset = cs.orbitPitchOffset = 0; cs.resetForTeleport?.();
    for (const l of this.levels) if (l.cave) l.cave.grid = l.cave.mesh = null;
    this.group = null; this.levels = []; this.level = null;
  }
}
const _up = { h: 4 };

/** The walk's wish from the keys, the stick or the pad: as the camera looks */
export function walkWish(cm, yaw) {
  const num = (v) => (v === true ? 1 : +v || 0), k = cm.keys, f = num(k.forward) - num(k.backward), s = num(k.right) - num(k.left), l = Math.max(1, Math.hypot(f, s));
  return { x: (Math.sin(yaw) * f - Math.cos(yaw) * s) / l, z: (Math.cos(yaw) * f + Math.sin(yaw) * s) / l, f, s };
}
/** A board with a word on it */
export function signMesh(world, text, w, h, { bg = '#3b2716', fg = '#f7e6bf' } = {}) {
  const c = el('canvas'); c.width = 512; c.height = Math.round((512 * h) / w);
  const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 512, c.height); x.strokeStyle = fg; x.lineWidth = 8; x.strokeRect(8, 8, 496, c.height - 16); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  const words = t(text); let s = Math.round(c.height * 0.6); do x.font = `800 ${s}px Georgia, serif`; while (x.measureText(words).width > 440 && --s > 12);
  x.fillText(words, 256, c.height / 2 + 2);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  // (the words on both sides: two planes back to back)
  const g = new THREE.PlaneGeometry(w, h), f = { position: [], uv: [], normal: [] };
  for (const side of [1, -1]) for (const i of g.index.array) { f.position.push(g.attributes.position.getX(i) * side, g.attributes.position.getY(i), 0.012 * side); f.uv.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i)); f.normal.push(0, 0, side); }
  g.dispose(); const both = new THREE.BufferGeometry(); both.setAttribute('position', new THREE.Float32BufferAttribute(f.position, 3)); both.setAttribute('uv', new THREE.Float32BufferAttribute(f.uv, 2)); both.setAttribute('normal', new THREE.Float32BufferAttribute(f.normal, 3));
  return new THREE.Mesh(both, new THREE.MeshBasicNodeMaterial({ map: tex, fog: false, color: 0xbbbbbb }));
}
/** The day at the end of a way: a bright sheet across its mouth */
export function dayMesh(w, h) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicNodeMaterial({ fog: false, side: THREE.DoubleSide })); m.material.color.setRGB(2.1, 2.3, 2.5); return m; }
/** The rock's colour at a point: grey-brown in beds, rust here and there, the floor trodden to a paler dust */
const _rock = [0, 0, 0, 0];
export function rockColour(x, y, z, ny, { cool = 0 } = {}) {
  const bed = Math.sin(y * 1.9 + Math.sin(x * 0.23) * 2 + Math.sin(z * 0.19) * 2), rust = Math.max(0, Math.sin(x * 0.41 + z * 0.33 + y * 0.7) - 0.72) * 2.4, k = 0.9 + 0.12 * bed;
  _rock[0] = (0.33 + rust * 0.15 - cool * 0.07) * k; _rock[1] = (0.31 + rust * 0.005 - cool * 0.02) * k; _rock[2] = (0.295 - rust * 0.1 + cool * 0.04) * k; _rock[3] = 0;
  if (ny > 0.75) { _rock[0] = _rock[0] * 0.5 + 0.17; _rock[1] = _rock[1] * 0.5 + 0.152; _rock[2] = _rock[2] * 0.5 + 0.132; }
  return _rock;
}
export { PHONE, _q as tmpQ, _w as tmpV };
