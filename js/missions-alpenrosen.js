import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './terrain.js';
import { multiplier } from './missions-data-snowwork.js';
import { ROSE, TRUSSES, before, canGoHome, cut, halfOf, kneel, look, pickRare, rareName, rise, shoot, stepRoses } from './missions-data-alpenrosen.js';
import { lump, particles } from './missions-kit.js';
import { CameraShake, FX_SHARE } from './missions-fx.js';
import { POSES, Poser } from './mission-people.js';
import { onScreen, rescueHud } from './missions-blaulicht.js';
import { Badges, chime, live, num, tone } from './police-kit.js';
import { painted } from './missions-props.js';
import { QUALITY } from './quality.js';
import { msg } from './messages.js';

// js/missions-alpenrosen.js
// The runtime of the Alpenrosen (js/missions-data-alpenrosen.js has the rules): the bushes on the slope below the Strelapassweg,
// their trusses in six states (near the player in full, further off simpler), the protected flowers between them, the bumblebees;
// the player in his own figure on one knee at a bush, the shears at the truss he looks at, the bouquet growing in his left hand;
// the clouds, the flashes and the rain of the storm (js/main.js hooks mixWeather and strike).

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t);
const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const UP = new THREE.Vector3(0, 1, 0), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _dir = new THREE.Vector3(), _e = new THREE.Euler();
const leafMat = (o = {}) => new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide, ...o });

// --- Leaves and flowers: triangles with a colour a corner ------------------------------------------------------------------------
class Shape {
  constructor() { this.pos = []; this.col = []; this.m = new THREE.Matrix4(); this.c = new THREE.Color(); this.v = new THREE.Vector3(); }
  at(m) { this.m.copy(m); return this; }
  put(p, hex) { this.v.set(p[0], p[1], p[2]).applyMatrix4(this.m); this.pos.push(this.v.x, this.v.y, this.v.z); this.c.setHex(hex); this.col.push(this.c.r, this.c.g, this.c.b); }
  tri(a, b, c, ha, hb = ha, hc = ha) { this.put(a, ha); this.put(b, hb); this.put(c, hc); return this; }
  quad(a, b, c, d, ha, hb = ha) { return this.tri(a, b, c, ha, ha, hb).tri(a, c, d, ha, hb, hb); }
  /** A leaf from the origin along +z, `l` long, `w` wide, folded along its midrib, its tip hanging by `droop` */
  leaf(l, w, droop, top, under) {
    const y1 = 0.012 * l * 8, y2 = -droop * l;
    return this.tri([0, 0, 0], [w / 2, y1 + 0.14 * w, l * 0.5], [0, y1 - 0.1 * w, l * 0.52], under, top, top).tri([0, 0, 0], [0, y1 - 0.1 * w, l * 0.52], [-w / 2, y1 + 0.14 * w, l * 0.5], under, top, top)
      .tri([w / 2, y1 + 0.14 * w, l * 0.5], [0, y2, l], [0, y1 - 0.1 * w, l * 0.52], top).tri([0, y1 - 0.1 * w, l * 0.52], [0, y2, l], [-w / 2, y1 + 0.14 * w, l * 0.5], top);
  }
  /** A bell along +y: a tube and five lobes */
  bell(l, r, inner, rim, n = 5) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, m = (a + b) / 2, P = (q, rr, y) => [Math.cos(q) * rr, y, Math.sin(q) * rr];
      const lo = [P(a, r * 0.22, 0), P(b, r * 0.22, 0)], mid = [P(a, r * 0.52, l * 0.62), P(b, r * 0.52, l * 0.62)];
      this.quad(lo[0], lo[1], mid[1], mid[0], inner).tri(mid[0], mid[1], P(m, r, l), inner, inner, rim).tri(mid[0], P(m, r, l), P(a, r * 0.78, l * 0.86), inner, rim, rim).tri(mid[1], P(b, r * 0.78, l * 0.86), P(m, r, l), inner, rim, rim);
    }
    return this;
  }
  /** A closed bud, a spindle along +y */
  bud(l, r, low, high, n = 5) {
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, p = [Math.cos(a) * r, l * 0.45, Math.sin(a) * r], q = [Math.cos(b) * r, l * 0.45, Math.sin(b) * r]; this.tri([0, 0, 0], p, q, low, high, high).tri(p, [0, l, 0], q, high); }
    return this;
  }
  geometry(smooth = false) {
    let g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    if (smooth) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { _a.set(p.getX(i), p.getY(i) * 0.7 + 0.02, p.getZ(i)).normalize().lerp(_b.set(n.getX(i), n.getY(i), n.getZ(i)), 0.35).normalize(); n.setXYZ(i, _a.x, _a.y, _a.z); } }
    return g;
  }
}
/** A place on a truss: `tilt` rad from upright towards `a`, `r` m out from its middle */
const seat = (a, tilt, r, y = 0) => _m.makeRotationY(-a).multiply(new THREE.Matrix4().makeTranslation(Math.sin(tilt) * r, y + Math.cos(tilt) * r, 0)).multiply(new THREE.Matrix4().makeRotationZ(-tilt)).clone();
const PINK = 0xc8204f, PALE = 0xe8638a, RED = 0x8c0f2e, DEEP = 0x5e0b22;
const LEAF = [0x2f5420, 0x3b6327, 0x27481c, 0x466f2d], RUST = 0x7a4a22;

/** One truss, 15 cm across: its flowers, the leaves under it. `full`: seen from an arm's length */
function trussGeometry(kind, full) {
  const S = new Shape(), n = full ? 7 : 4, five = full ? 5 : 4;
  for (let i = 0; i < n; i++) S.at(seat((i / n) * 6.283 + 0.4, 1.32 + 0.12 * (i % 2), 0.014, -0.022).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2))).leaf(0.105, 0.042, 0.12, LEAF[i % 4], RUST);
  const ring = (count, a0, tilt, draw) => { for (let i = 0; i < count; i++) { S.at(seat(a0 + (i / count) * 6.283, tilt + 0.07 * Math.sin(i * 2.3 + a0), 0.02)); draw(i); } };
  if (kind === 'open' || kind === 'white') {
    const a = kind === 'white' ? 0xf4dfe2 : PINK, b = kind === 'white' ? 0xfffafa : PALE;
    ring(full ? 7 : 5, 0.2, 1.12, () => S.bell(0.05, 0.034, a, b, five)); if (full) ring(4, 0.7, 0.55, () => S.bell(0.052, 0.034, a, b)); S.at(seat(0, 0, 0.02)); S.bell(0.052, 0.034, a, b, five);
    if (full) ring(11, 0.1, 0.8, () => S.bud(0.056, 0.0022, 0xf6e6c8, 0xf0c95a, 3));
  } else if (kind === 'opening') {
    ring(full ? 5 : 3, 0.2, 1.2, () => S.bell(0.046, 0.031, PINK, PALE, five)); ring(full ? 6 : 3, 0.5, 0.55, () => S.bud(0.05, 0.0115, DEEP, RED, five)); S.at(seat(0, 0, 0.02)); S.bud(0.053, 0.0125, DEEP, RED, five);
  } else if (kind === 'bud') {
    ring(full ? 7 : 4, 0.2, 0.72, () => S.bud(0.036, 0.0105, 0x5d6b2a, 0x7d1a30, five)); ring(3, 0.6, 0.25, () => S.bud(0.038, 0.0105, 0x5d6b2a, 0x7d1a30, five));
  } else if (kind === 'faded') {
    ring(full ? 7 : 4, 0.2, 1.75, (i) => S.bell(0.038, 0.017, 0x6b4526, i % 3 ? 0x9a6a3c : 0xa8604f, five)); ring(full ? 4 : 2, 0.7, 0.8, () => S.bud(0.034, 0.008, 0x54401f, 0x7d5a2c, five));
  } else {
    // (the gall: pale swellings like small apples among the leaves, a last bell or two)
    ring(3, 0.4, 0.95, (i) => { const r = [0.03, 0.024, 0.02][i], g = new THREE.IcosahedronGeometry(r, full ? 1 : 0).scale(1, 0.86, 1).translate(0, r * 0.7, 0), p = g.attributes.position; for (let k = 0; k < p.count; k += 3) S.tri(...[0, 1, 2].map((o) => [p.getX(k + o), p.getY(k + o), p.getZ(k + o)]), 0xc9d39a, 0xe6b3a4, 0xd8cf9f); g.dispose(); });
    ring(2, 1.6, 1.1, () => S.bell(0.044, 0.03, PINK, PALE, five));
  }
  return S.geometry(true);
}
/** A bush, 1.2 m across: rosettes of dark leathery leaves over a dome, twigs under it */
function bushGeometry(count, leaves, seed) {
  const S = new Shape(), skirt = Math.round(count * 0.34);
  for (let i = 0; i < count + skirt; i++) {
    // (over the dome, then a skirt of twigs down to the ground)
    const low = i >= count, k = (i + 0.5) / count, a = low ? ((i - count) / skirt) * 6.283 * (skirt > 20 ? 2 : 1) + 0.3 * hash(i) : i * 2.39996 + seed, r = low ? 0.55 + 0.09 * hash(i + 17) : 0.58 * Math.sqrt(k) * (0.94 + 0.12 * hash(i + 11)), y = low ? 0.02 + 0.15 * hash(i + 31) : 0.5 * Math.sqrt(Math.max(0, 1 - (r / 0.62) ** 2)) - 0.04 + 0.05 * hash(i + seed * 9), tilt = low ? 1.15 + 0.3 * hash(i + 5) : r * 1.5, tone = Math.floor(hash(i + 3 + seed) * 4);
    const base = new THREE.Matrix4().makeTranslation(Math.cos(a) * r, y, Math.sin(a) * r).multiply(new THREE.Matrix4().makeRotationY(-a)).multiply(new THREE.Matrix4().makeRotationZ(-tilt));
    for (let l = 0; l < leaves; l++) S.at(_m.copy(base).multiply(new THREE.Matrix4().makeRotationY((l / leaves) * 6.283 + i + 0.35 * hash(i * 5 + l))).multiply(new THREE.Matrix4().makeRotationX(-0.95 + 0.75 * hash(i * 7 + l)))).leaf((leaves < 5 ? 0.12 : 0.08) + 0.03 * hash(i + l), leaves < 5 ? 0.06 : 0.032, 0.1, hash(i * 3 + l) > 0.965 ? 0x8f8a3a : LEAF[(tone + (l & 1)) % 4], hash(i * 11 + l) > 0.9 ? RUST : 0x22381a);
  }
  // (the dark inside, down into a slope)
  const g = new THREE.IcosahedronGeometry(0.5, 1).scale(1, 0.72, 1).translate(0, 0.05, 0), p = g.attributes.position; S.at(new THREE.Matrix4());
  for (let k = 0; k < p.count; k += 3) S.tri(...[0, 1, 2].map((o) => [p.getX(k + o), p.getY(k + o), p.getZ(k + o)]), 0x141d0c, 0x18230f, 0x1a200d);
  g.dispose();
  return S.geometry(true);
}
/** The protected ones, a little larger than life so that they are found: a handful of each */
function rareGeometry(id) {
  const S = new Shape(), T = (x, y, z, ry = 0, rx = 0) => new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeRotationX(rx)), GREEN = 0x5c8a35;
  const stem = (x, z, h, r = 0.006) => { S.at(T(x, 0, z)); for (let i = 0; i < 3; i++) { const a = i * 2.094, b = a + 2.094; S.quad([Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(b) * r, 0, Math.sin(b) * r], [Math.cos(b) * r * 0.7, h, Math.sin(b) * r * 0.7], [Math.cos(a) * r * 0.7, h, Math.sin(a) * r * 0.7], GREEN); } };
  const spots = [[0, 0], [0.2, 0.1], [-0.17, 0.14], [0.06, -0.2], [-0.12, -0.13]];
  spots.slice(0, id === 'lily' ? 3 : 5).forEach(([x, z], n) => {
    const tall = { nigritella: 0.26, lily: 0.78, edelweiss: 0.17, columbine: 0.52 }[id] * (0.85 + 0.3 * hash(n + 2)), sx = x * (id === 'lily' ? 1.5 : 1), sz = z * (id === 'lily' ? 1.5 : 1);
    stem(sx, sz, tall, id === 'lily' ? 0.009 : 0.006);
    for (let i = 0; i < 6; i++) S.at(T(sx, id === 'lily' ? tall * 0.3 : 0.01, sz, i * 1.05 + n, -0.5)).leaf(id === 'lily' ? 0.16 : 0.12, id === 'nigritella' ? 0.012 : 0.03, 0.2, id === 'edelweiss' ? 0x9aa888 : GREEN, 0x4d7a2d);
    if (id === 'nigritella') for (let i = 0; i < 34; i++) { const k = i / 34, a = i * 2.4, r = 0.034 * Math.sin(Math.PI * (0.18 + 0.8 * k)); S.at(T(sx + Math.cos(a) * r, tall - 0.02 + k * 0.075, sz + Math.sin(a) * r, -a + Math.PI / 2, -0.7)).leaf(0.024, 0.014, -0.2, i % 4 ? 0x3d0a18 : 0x5e1226, 0x2a0711); }
    else if (id === 'edelweiss') { for (let i = 0; i < 9; i++) S.at(T(sx, tall, sz, i * 0.698 + n, -0.1 - 0.12 * (i % 2))).leaf(i % 2 ? 0.062 : 0.08, 0.026, 0.1, 0xf3f4ec, 0xdfe3d2); for (let i = 0; i < 6; i++) S.at(T(sx + (i ? Math.cos(i * 1.257) * 0.018 : 0), tall + 0.004, sz + (i ? Math.sin(i * 1.257) * 0.018 : 0))).bud(0.016, 0.0095, 0xd8c36a, 0xe9dc8c); } else if (id === 'lily') {
      for (let f = 0; f < 4; f++) { const a = f * 1.7 + n, y = tall * (0.72 + 0.09 * f), hx = sx + Math.cos(a) * 0.075, hz = sz + Math.sin(a) * 0.075; for (let i = 0; i < 6; i++) S.at(T(hx, y, hz, i * 1.047, -1.0)).leaf(0.07, 0.028, -0.75, i % 2 ? 0xc65c8e : 0xb74a7e, 0xd98bb0); for (let i = 0; i < 5; i++) S.at(T(hx, y, hz, i * 1.257, Math.PI - 0.35)).bud(0.055, 0.003, 0xd98a4a, 0xb5421e, 3); }
    } else for (let f = 0; f < 2; f++) { const a = f * 3 + n, y = tall * (0.86 + 0.13 * f), hx = sx + Math.cos(a) * 0.05, hz = sz + Math.sin(a) * 0.05; for (let i = 0; i < 5; i++) { S.at(T(hx, y, hz, i * 1.257, 0.15)).leaf(0.075, 0.04, 0.3, 0x3f55c4, 0x5468d6); S.at(T(hx, y - 0.01, hz, i * 1.257 + 0.6, 0.75)).leaf(0.045, 0.03, 0.1, 0xb9c4f2, 0x8d9ce6); S.at(T(hx, y + 0.005, hz, i * 1.257 + 0.6, -1.15)).bud(0.05, 0.007, 0x3f55c4, 0x2a3a96, 4); } }
  });
  return S.geometry();
}
function beeGeometry() {
  const parts = [painted(new THREE.SphereGeometry(0.0085, 10, 8).scale(1, 0.95, 1).translate(0, 0, 0.004), 0x17130f), painted(new THREE.SphereGeometry(0.0088, 10, 5, 0, 6.283, 0.9, 0.55).rotateX(Math.PI / 2).translate(0, 0, 0.004), 0xe9b01e), painted(new THREE.SphereGeometry(0.0095, 10, 8).scale(1, 0.92, 1.15).translate(0, 0, -0.012), 0x17130f), painted(new THREE.SphereGeometry(0.0098, 10, 5, 0, 6.283, 2.2, 0.9).rotateX(Math.PI / 2).scale(1, 0.92, 1.15).translate(0, 0, -0.012), 0xeeeade), painted(new THREE.SphereGeometry(0.0055, 8, 6).translate(0, 0, 0.0145), 0x0f0c0a)];
  for (const s of [1, -1]) parts.push(painted(new THREE.CircleGeometry(0.011, 8).scale(1, 0.5, 1).rotateX(-1.3).rotateY(s * 0.5).translate(s * 0.012, 0.009, -0.003), 0xc9cfd4));
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p))); for (const p of parts) p.dispose();
  return g;
}
/** Garden shears, their pivot at the origin, the blades along +z */
function buildShears() {
  const g = new THREE.Group(), steel = new THREE.MeshStandardNodeMaterial({ color: 0xb9c0c6, roughness: 0.3, metalness: 0.8 }), red = new THREE.MeshStandardNodeMaterial({ color: 0xc8241c, roughness: 0.45 });
  const halves = [1, -1].map((s) => { const h = new THREE.Group(), blade = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.062, 5).rotateX(Math.PI / 2).scale(1, 0.35, 1).translate(s * 0.003, s * 0.002, 0.034), steel), grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.085, 3, 8).rotateX(Math.PI / 2).rotateY(-s * 0.16).translate(-s * 0.013, 0, -0.056), red); h.add(blade, grip); g.add(h); return { h, s }; });
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { group: g, halves };
}

const KINDS = Object.keys(TRUSSES), NEAR = 9; // m: within it the trusses are drawn in full
const alpineRoses = {
  setup(run) {
    const cm = run.hooks.controllerManager, phone = QUALITY.mobile, first = run.def.createState().game;
    const w = run.work = { t: 0, near: new Set(), shears: buildShears(), poser: new Poser(), shake: new CameraShake(), down: 0, view: 0, press: 0, key: false, btn: false, eye: new THREE.Vector3(), aim: new THREE.Vector3(), flashT: 0, trussOf: [], stick: false, crouch: 0, walked: 0 };
    w.y = first.bushes.map((b) => groundHeight(b.x, b.z));
    // (a bush leans half-way with its slope)
    w.lean = first.bushes.map((b) => { const d = 0.6; return new THREE.Quaternion().setFromUnitVectors(UP, _a.set(groundHeight(b.x - d, b.z) - groundHeight(b.x + d, b.z), 2 * d, groundHeight(b.x, b.z - d) - groundHeight(b.x, b.z + d)).normalize()); });
    const green = leafMat({ roughness: 0.6 }), bushes = w.bushes = new THREE.InstancedMesh(bushGeometry(phone ? 26 : 44, 4, 0.3), green, first.bushes.length), nigh = w.nigh = new THREE.InstancedMesh(bushGeometry(phone ? 70 : 130, phone ? 5 : 7, 0.3), green, 14);
    w.bushAt = first.bushes.map((b, i) => new THREE.Matrix4().compose(_p.set(b.x, w.y[i] - 0.03, b.z), _q.copy(w.lean[i]).multiply(_q2.setFromAxisAngle(UP, b.yaw)), _s.setScalar(b.size)));
    w.tint = first.bushes.map((_b, i) => new THREE.Color().setRGB(0.9 + 0.35 * hash(i), 0.95 + 0.3 * hash(i + 5), 0.9 + 0.2 * hash(i + 9)));
    w.bushAt.forEach((m, i) => { bushes.setMatrixAt(i, m); bushes.setColorAt(i, w.tint[i]); }); for (let i = 0; i < 14; i++) nigh.setColorAt(i, w.tint[i]);
    alpineRoses.meadow(run, first, phone);
    const all = first.bushes.reduce((n, b) => n + b.heads.length, 0), mat = w.mat = leafMat({ roughness: 0.5 });
    w.far = {}; w.close = {};
    for (const k of KINDS) { w.far[k] = new THREE.InstancedMesh(trussGeometry(k, false), mat, all); w.close[k] = new THREE.InstancedMesh(trussGeometry(k, true), mat, 90); }
    for (const m of [bushes, nigh, ...Object.values(w.far), ...Object.values(w.close)]) { m.castShadow = m !== nigh; m.receiveShadow = true; m.frustumCulled = false; run.group.add(run.storage(m)); }
    for (const m of Object.values(w.far)) m.castShadow = false;
    // the protected ones
    w.rare = first.rare.map((r) => { const m = new THREE.Mesh(rareGeometry(r.id), leafMat({ roughness: 0.75 })); m.position.set(r.x, groundHeight(r.x, r.z) - 0.01, r.z); m.rotation.y = r.i * 2; m.scale.setScalar(1.35); m.castShadow = true; run.group.add(m); return m; });
    w.bees = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(beeGeometry(), leafMat({ roughness: 0.9 })); m.scale.setScalar(1.7); m.visible = false; run.group.add(m); return m; });
    run.group.add(w.shears.group); w.shears.group.visible = false;
    // the ring about the truss one looks at, facing the eye
    w.ring = new THREE.Mesh(new THREE.RingGeometry(0.108, 0.117, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false })); w.ring.renderOrder = 1000; w.ring.visible = false; run.group.add(w.ring);
    w.hud = rescueHud(run, [{ id: 'wind', label: 'Wind', colour: '#9fd0ff', band: [0, ROSE.calm] }, { id: 'storm', label: 'Storm', colour: '#ffc83d' }, { id: 'vase', label: 'Bouquet', colour: '#ff7fa6' }]);
    w.badges = new Badges(run);
    run.button('up', null);
    const S = () => run.state?.game, kneeling = () => live(run) && !!S()?.at, rare = () => live(run) && !S()?.at && !!w.front?.rare;
    run.actions([
      { id: 'rose-use', kind: 'hold', primary: true, label: 'Kneel / cut', touchLabel: 'Cut', icon: 'i-hand', keys: ['Space'], kbd: ['Space'], keyboard: false, pad: 'a', run: (on) => { w.btn = on; if (on) alpineRoses.use(run); } },
      { id: 'rose-photo', label: 'Take a photo', touchLabel: 'Photo', icon: 'i-camera', keys: ['KeyC'], kbd: ['C'], keyboard: false, pad: 'x', when: rare, run: () => alpineRoses.photo(run) },
      { id: 'rose-up', label: 'Stand up', icon: 'i-close', keys: ['KeyX'], kbd: ['X'], keyboard: false, pad: 'b', when: kneeling, run: () => { if (S()) rise(S()); } }
    ], { replace: false });
    run.listen(window, 'keyup', (e) => { if (e.code === 'Space') w.key = false; }, { capture: true });
    run.listen(window, 'blur', () => { w.key = w.btn = false; });
    cm.personPoser = (dt, p) => alpineRoses.pose(run, dt, p, cm);
    run.cleanups.push(() => { cm.personDriver = null; cm.personPoser = null; run.hooks.mixWeather?.(null, 0); const p = cm.entities.person; p.speed = 0; p.rig.placed = false; });
    w.hold = (_dt, m) => { m.entities.person.speed = 0; };
  },
  reset(run) {
    const w = run.work, g = run.state.game;
    run.hooks.controllerManager.personDriver = null;
    w.near.clear(); w.bushAt.forEach((m, i) => w.bushes.setMatrixAt(i, m)); w.bushes.instanceMatrix.needsUpdate = true; w.down = w.view = w.crouch = 0; w.key = w.btn = false; w.front = null; w.bouquet = 0; w.fell = [];
    w.hud.clear(); w.hud.root.hidden = false; w.badges.hide(); run.workParticles?.clear?.();
    run.hooks.mixWeather?.(null, 0); run.hooks.cameraSystem.orbitYawOffset = 0;
    w.rare.forEach((m) => { m.visible = true; });
    // every truss its place among the far ones of its kind
    const used = Object.fromEntries(KINDS.map((k) => [k, 0])); w.trussOf = [];
    for (const b of g.bushes) for (const h of b.heads) { h.slot = used[h.kind]++; alpineRoses.head(run, b, h, 0, _m); w.far[h.kind].setMatrixAt(h.slot, _m); }
    for (const k of KINDS) { w.far[k].count = used[k]; w.far[k].instanceMatrix.needsUpdate = true; w.close[k].count = 0; }
  },
  teardown(run) { run.hooks.cameraSystem.orbitYawOffset = 0; },
  /** The alpine meadow round the bushes: grass, a few stones */
  meadow(run, g, phone) {
    const S = new Shape(), n = phone ? 1100 : 4200, f = ROSE.field, tones = [0x6f8a3c, 0x87994a, 0x5d7a35];
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.03 + 0.05 * hash(i), h = 0.16 + 0.16 * hash(i + 20), x = Math.cos(a) * r, z = Math.sin(a) * r, o = 0.1 + 0.1 * hash(i + 40), c = tones[i % 3]; S.tri([x - 0.012 * Math.sin(a), 0, z + 0.012 * Math.cos(a)], [x + 0.012 * Math.sin(a), 0, z - 0.012 * Math.cos(a)], [x + Math.cos(a) * o, h, z + Math.sin(a) * o], 0x3f5a26, 0x3f5a26, c); }
    const grass = new THREE.InstancedMesh(S.geometry(true), leafMat({ roughness: 0.85 }), n), c = new THREE.Color();
    for (let i = 0; i < n; i++) { const b = g.bushes[i % g.bushes.length], a = hash(i) * 6.28, d = 0.62 + 4.6 * hash(i + 0.5) ** 1.5, x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d; grass.setMatrixAt(i, _m.compose(_p.set(x, groundHeight(x, z) - 0.02, z), _q.setFromAxisAngle(UP, hash(i + 9) * 6.28), _s.setScalar(0.5 + 0.55 * hash(i + 3)))); grass.setColorAt(i, c.setRGB(0.8 + 0.4 * hash(i + 4), 0.85 + 0.3 * hash(i + 6), 0.8)); }
    // (a patch of green turf under every bush, laid on the ground)
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const q = cv.getContext('2d');
    for (let i = 0; i < 620; i++) { const a = hash(i) * 6.28, d = 60 * Math.sqrt(hash(i + 0.3)), k = 1 - d / 62; q.fillStyle = `hsla(${78 + 26 * hash(i + 2)}, ${32 + 16 * hash(i + 4)}%, ${19 + 13 * hash(i + 6)}%, ${Math.min(0.85, k * 1.5).toFixed(2)})`; q.beginPath(); q.ellipse(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 5 + 6 * hash(i + 8), 3 + 3 * hash(i + 9), hash(i + 7) * 3, 0, 7); q.fill(); }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const pos = [], uv = [], nor = [], idx = [];
    for (const b of g.bushes) { const o = pos.length / 3, R = 2.7 + 0.8 * hash(b.i + 0.7), at = (r, a) => { const x = b.x + Math.cos(a) * r, z = b.z + Math.sin(a) * r; pos.push(x, groundHeight(x, z) + 0.035, z); nor.push(0, 1, 0); uv.push(0.5 + (Math.cos(a + b.yaw) * r) / R / 2, 0.5 + (Math.sin(a + b.yaw) * r) / R / 2); }; at(0, 0); for (let r = 1; r <= 4; r++) for (let i = 0; i < 16; i++) at((R * r) / 4, (i / 16) * 6.28318); for (let i = 0; i < 16; i++) { const j = (i + 1) % 16; idx.push(o, o + 1 + j, o + 1 + i); for (let r = 0; r < 3; r++) { const c = o + 1 + r * 16; idx.push(c + i, c + j, c + 16 + i, c + j, c + 16 + j, c + 16 + i); } } }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); tg.setIndex(idx);
    const turf = new THREE.Mesh(tg, new THREE.MeshStandardNodeMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 })); turf.receiveShadow = true; turf.frustumCulled = false; turf.renderOrder = 2; run.group.add(turf);
    const stones = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.5, 1), new THREE.MeshStandardNodeMaterial({ color: 0x8b8a84, roughness: 0.95, flatShading: true }), 46);
    for (let i = 0; i < 46; i++) { const x = f.x0 + hash(i + 70) * (f.x1 - f.x0), z = f.z0 + hash(i + 90) * (f.z1 - f.z0), s = 0.35 + 1.1 * hash(i + 60) ** 2, clear = !g.bushes.some((b) => Math.hypot(b.x - x, b.z - z) < 1.3 + s) && !g.rare.some((b) => Math.hypot(b.x - x, b.z - z) < 1 + s); stones.setMatrixAt(i, clear ? _m.compose(_p.set(x, groundHeight(x, z) + 0.05 * s, z), _q.setFromEuler(_e.set(hash(i) * 6, hash(i + 1) * 6, 0)), _s.set(s * 1.3, s * 0.75, s)) : ZERO); }
    for (const m of [grass, stones]) { m.frustumCulled = false; m.receiveShadow = true; run.group.add(run.storage(m)); }
    stones.castShadow = true;
  },
  /** Where a truss is: on its twig, leaning with the wind */
  head(run, b, h, sway, out) {
    const w = run.work, tilt = Math.hypot(h.x, h.z) * 1.15 / b.size, a = Math.atan2(h.x, h.z);
    _q.setFromAxisAngle(_a.set(Math.cos(a), 0, -Math.sin(a)), tilt);
    if (sway) _q.premultiply(_q2.setFromAxisAngle(_a.set(0.55, 0, 0.83), sway));
    _q.premultiply(w.lean[b.i]); _p.set(h.x + sway * 0.2, h.y, h.z - sway * 0.13).applyQuaternion(w.lean[b.i]);
    return out.compose(_p.set(_p.x + b.x, _p.y + w.y[b.i], _p.z + b.z), _q, _s.setScalar(0.95 + 0.2 * hash(b.i * 7 + h.k)));
  },
  key(run, e) {
    const w = run.work, g = run.state?.game;
    if (run.phase === 'intro' || !g) return;
    const take = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (e.code === 'Space') { take(); if (!e.repeat) { w.key = true; alpineRoses.use(run); } } else if (e.code === 'KeyC' && !g.at && w.front?.rare) { take(); if (!e.repeat) alpineRoses.photo(run); } else if (e.code === 'KeyX' && g.at) { take(); rise(g); }
  },
  use(run) {
    const w = run.work, g = run.state?.game, p = run.hooks.controllerManager.entities.person.position;
    if (!g || !live(run) || canGoHome(g) && !g.at) return; // (on the way home it is the crouch)
    if (g.at) { cut(g); return; }
    const f = before(g, p.x, p.z);
    if (f?.rare) pickRare(g, f.rare); else if (f?.bush && f.bush.cut < halfOf(f.bush)) kneel(g, f.bush, p.x, p.z);
    void w;
  },
  photo(run) { const g = run.state?.game, f = run.work.front; if (g && f?.rare && live(run)) shoot(g, f.rare); },
  update(run, ctx, dt, cm) {
    const w = run.work, g = run.state.game, p = cm.entities.person, k = cm.keys;
    w.t += dt;
    const held = !!g.at || !!g.photo || g.stun > 0 || (g.rain > 0 && (w.key || w.btn));
    if (run.phase === 'running') {
      if (g.at) {
        // (from truss to truss: a tap of the stick or the keys each)
        const x = num(k.right) - num(k.left), y = num(k.forward) - num(k.backward), on = Math.hypot(x, y) > 0.5;
        if (on && !w.stick) look(g, x, y);
        w.stick = Math.hypot(x, y) > 0.3;
      }
      stepRoses(g, { x: p.position.x, z: p.position.z, moving: Math.abs(p.speed || 0), crouch: held && !g.at && !g.photo && g.stun <= 0 }, Math.min(dt, 0.1));
      for (const e of g.events) alpineRoses.event(run, e, p);
      g.events.length = 0;
      const cloud = clamp((g.t - 12) / (ROSE.storm.at - 40), 0, 1);
      run.hooks.mixWeather?.(g.rain > 0 ? 'rain' : 'overcast', g.rain > 0 ? 0.9 + 0.1 * g.rain : cloud * 0.95);
    }
    if (g.at || !held) w.crouch = Math.max(0, w.crouch - dt * 3); else if (!g.photo) w.crouch = Math.min(1, w.crouch + dt * 4);
    const drive = held && live(run) ? w.hold : null;
    if (cm.personDriver !== drive) { cm.personDriver = drive; run.hooks.actions?.notify(); }
    if (g.at) {
      // (down beside the bush, an arm's length from it)
      const d = 0.56 * g.at.size + 0.34, s = 1 - Math.exp(-dt * 7), x = g.at.x + g.me.x * d, z = g.at.z + g.me.z * d;
      p.position.x += (x - p.position.x) * s; p.position.z += (z - p.position.z) * s; p.position.y = cm.getGroundHeight(p.position.x, p.position.z, 'person', p.position.y);
      const to = Math.atan2(-g.me.x, -g.me.z), turn = to - p.heading; p.heading += (turn - Math.round(turn / 6.28318) * 6.28318) * s;
    }
    const front = live(run) && !g.at && !g.photo && !canGoHome(g) ? before(g, p.position.x, p.position.z) : null;
    if (!!front?.rare !== !!w.front?.rare) run.hooks.actions?.notify();
    w.front = front;
    const heard = g.heard?.km, km = g.flash ? null : heard, K = g.streak;
    w.hud.update(dt, { points: g.points, mult: multiplier(K), rows: {
      wind: { f: g.wind, colour: g.wind <= ROSE.calm ? '#4ade80' : '#ffc83d' },
      storm: { f: g.flash ? clamp(g.flash.t / 27, 0, 1) : 1 - (km ?? 9) / 9, text: g.rain > 0 ? '!' : g.flash ? `${Math.floor(g.flash.t)} s` : km == null ? '' : `${km.toFixed(km < 3 ? 1 : 0)} km`, label: g.flash ? 'Flash … thunder?' : 'Storm', low: (km ?? 9) < 3.3 || g.rain > 0, colour: g.flash ? '#eef3ff' : (km ?? 9) < 3.3 ? '#f87171' : '#ffc83d' },
      vase: { f: g.sprigs.length / ROSE.goal, text: `${g.sprigs.length}/${ROSE.goal}` } } });
  },
  event(run, e, p) {
    const w = run.work, H = w.hud, g = run.state.game;
    if (e.kind === 'cut') { const best = e.of === 'opening' || e.of === 'white'; H.flash(e.of === 'white' ? msg('A white Alpenrose! +{n}', 'Eine weisse Alpenrose! +{n}', { n: e.got }) : best ? msg('Just opening +{n}', 'Gerade am Aufgehen +{n}', { n: e.got }) : e.of === 'open' ? msg('In full bloom +{n}', 'Voll erblüht +{n}', { n: e.got }) : msg('Still closed +{n}', 'Noch zu +{n}', { n: e.got }), best ? 'is-gold' : e.of === 'open' ? 'is-good' : '', 1.2); if (best) chime(run); else tone(run, [[620, 0, 0.08]], { level: 0.05 }); } else if (e.kind === 'torn') { H.flash('Torn in the gust', 'is-bad', 1.4); run.audio?.thump?.(0.12); } else if (e.kind === 'faded') H.flash('Faded: away with it', 'is-bad', 1.6);
    else if (e.kind === 'gall') H.flash('The gall of the Alpenrosen fungus: away with it', 'is-bad', 2);
    else if (e.kind === 'bee') { H.flash('The bumblebee was still at it!', 'is-bad', 1.8); tone(run, [[210, 0, 0.35, 260]], { type: 'sawtooth', level: 0.04 }); } else if (e.kind === 'half') H.flash('Half stays on the bush', '', 1.4);
    else if (e.kind === 'enough') H.flash('Half stays on the bush: on to the next', 'is-good', 1.6);
    else if (e.kind === 'full') { H.flash('A full bouquet: now home, dry!', 'is-gold', 2.6); chime(run); } else if (e.kind === 'photo') { H.flash(msg('{name|t}: photographed +{n}', '{name|t}: fotografiert +{n}', { name: rareName(e.id), n: e.got }), 'is-gold', 2); w.snap = 0.25; tone(run, [[1900, 0, 0.03], [1200, 0.06, 0.04]], { type: 'square', level: 0.05 }); } else if (e.kind === 'forbidden') { H.flash(msg('{name|t} is protected! −{n}', '{name|t} ist geschützt! −{n}', { name: rareName(e.id), n: e.cost }), 'is-bad', 2.4); w.rare.forEach((m, i) => { if (g.rare[i].state === 'gone') m.visible = false; }); } else if (e.kind === 'flash') run.hooks.strike?.(e.km * 1000);
    else if (e.kind === 'thunder') { const s = Math.round(e.km * ROSE.kmS); H.flash(msg('{s} seconds: {k} km', '{s} Sekunden: {k} km', { s, k: e.km.toFixed(e.km < 3 ? 1 : 0) }), e.km < 3.3 ? 'is-bad' : '', 1.8); if (e.km < 2.5) { run.audio?.rumble?.(60, { seconds: 2, severity: 0.5 }); w.shake.kick(0.006, { seconds: 0.8 }); } } else if (e.kind === 'rain') H.flash('It is here: down to the house!', 'is-bad', 2.8);
    else if (e.kind === 'tingle') { H.flash('Your hair stands on end: crouch!', 'is-bad', ROSE.tingle.warnS + 0.6); tone(run, [[3100, 0, 0.5, 3600], [2900, 0.5, 0.9, 3900]], { type: 'sawtooth', level: 0.012 }); } else if (e.kind === 'strike') { run.hooks.strike?.(e.safe ? 420 : 160); run.audio?.rumble?.(90, { seconds: 2.4, severity: 1 }); w.shake.kick(e.safe ? 0.03 : 0.07, { seconds: 1 }); H.flash(e.safe ? msg('Close! You were down in time +{n}', 'Das war nah! Du warst rechtzeitig unten +{n}', { n: e.got }) : 'Struck beside you: the bouquet flies', e.safe ? 'is-gold' : 'is-bad', 2.4); } else if (e.kind === 'home') chime(run);
    if (e.kind === 'drop' || e.kind === 'faded' || e.kind === 'gall') { const pb = particles(run); for (let i = 0; i < 10 * FX_SHARE; i++) { const a = Math.random() * 6.28, y = p.position.y + 0.75, r = e.kind === 'drop'; lump(pb, { x: p.position.x, y, z: p.position.z }, { x: p.position.x + Math.cos(a) * 0.8, y: y - 0.7, z: p.position.z + Math.sin(a) * 0.8 }, 0.55, { size: 0.045, grow: 0, r: r ? 0.9 : 0.5, g: r ? 0.3 : 0.36, bl: r ? 0.45 : 0.2, alpha: 1 }); } }
  },
  /** Walking as ever with the bouquet before the chest; on one knee at a bush, the shears at the truss; crouched in the storm */
  pose(run, dt, p, cm) {
    const w = run.work, g = run.state?.game, rig = p.rig, P = w.poser, x = p.position.x, z = p.position.z;
    const air = p.position.y - cm.getGroundHeight(x, z, 'person', p.position.y);
    rig.update(dt, x, z, p.heading, (c, a, b, near) => cm.getGroundHeight(a, b, 'person', near), cm, air > 0.02 ? air : 0);
    w.shears.group.visible = false;
    if (!g || cm.activeMode !== 'person') return;
    P.rig = rig;
    w.down = clamp(w.down + (g.at ? dt / 0.45 : -dt / 0.35), 0, 1);
    const fx = Math.sin(p.heading), fz = Math.cos(p.heading), lx = fz, lz = -fx, y = p.position.y, k = ease(w.down);
    _q2.setFromAxisAngle(UP, p.heading);
    if (k > 0) P.strike(POSES.kneel, x, y, z, _q2, { k });
    else if (w.crouch > 0) P.strike(CROUCH, x, y, z, _q2, { k: ease(w.crouch) });
    const has = g.sprigs.length > 0;
    // the left hand with the bouquet
    if ((has || k > 0) && w.crouch < 0.5 && !g.photo) { const at = _a.set(x + fx * (0.3 - 0.02 * k) + lx * (0.2 + 0.08 * k), y + 1.03 - 0.5 * k + (k ? 0 : 0.012 * Math.sin(w.t * 9) * Math.min(1, Math.abs(p.speed) / 3)), z + fz * (0.3 - 0.02 * k) + lz * (0.2 + 0.08 * k)); P.reach(0, at, _b.set(lx * 0.8, -0.8, lz * 0.8), Math.max(0.999, k)); w.hand = (w.hand || new THREE.Vector3()).copy(at); }
    // photographing: both hands hold the phone before the face
    if (g.photo) { const r = g.photo.r; p.heading += 0; for (let i = 0; i < 2; i++) { const s = i ? -1 : 1; P.reach(i, _a.set(x + fx * 0.36 + lx * 0.055 * s, y + 1.44, z + fz * 0.36 + lz * 0.055 * s), _b.set(lx * s, -0.8, lz * s), 1); } void r; }
    if (g.at && g.sel && k > 0.6) {
      const h = g.sel, c = g.act ? clamp(g.act.t / ROSE.cutS, 0, 1) : 0, back = g.act && g.act.done ? clamp((g.act.t - ROSE.cutS) / ROSE.pullS, 0, 1) : 0;
      alpineRoses.head(run, g.at, h, w.sway || 0, _m); const T = _c.setFromMatrixPosition(_m); T.y -= 0.035;
      const from = _d.set(x + fx * 0.2 - lx * 0.12, y + 0.75, z + fz * 0.2 - lz * 0.12), dir = _dir.copy(T).sub(from).normalize();
      w.reachAt = (w.reachAt || T.clone()).lerp(T, 1 - Math.exp(-dt * 11));
      const tip = _b.copy(w.reachAt).addScaledVector(dir, -0.06); if (back > 0) tip.lerp(w.hand, 0.7 * ease(back));
      const hand = _p.copy(tip).addScaledVector(dir, -0.1);
      P.reach(1, hand, _s.set(-lx, -0.6, -lz), ease((k - 0.6) / 0.4)); _s.set(1, 1, 1);
      const G = w.shears.group; G.visible = true; G.position.copy(tip).addScaledVector(dir, -0.03); G.quaternion.setFromUnitVectors(_a.set(0, 0, 1), dir);
      const open = g.act ? 0.36 * (1 - ease(Math.min(1, c * 1.25))) : 0.3 + 0.04 * Math.sin(w.t * 3); for (const { h: half, s } of w.shears.halves) half.rotation.y = s * open;
    } else if (w.hand) w.reachAt = null;
  },
  after(run, ctx, dt, cm) {
    const w = run.work, g = run.state?.game;
    if (run.disposed || !g || run.phase === 'intro') return;
    const p = cm.entities.person.position, cam = ctx.camera, gust = g.wind;
    // the trusses near by in full, the others simpler; those in the player's hand
    w.sway = (0.05 + 0.32 * gust * gust) * Math.sin(w.t * (4.6 + 2 * gust)) + 0.16 * gust;
    const used = Object.fromEntries(KINDS.map((k) => [k, 0])), changed = new Set();
    let nigh = 0;
    for (const b of g.bushes) {
      const near = Math.hypot(b.x - p.x, b.z - p.z) < NEAR && nigh < 14, was = w.near.has(b.i);
      if (near) { w.nigh.setColorAt(nigh, w.tint[b.i]); w.nigh.setMatrixAt(nigh++, w.bushAt[b.i]); }
      if (near !== was) { w.bushes.setMatrixAt(b.i, near ? ZERO : w.bushAt[b.i]); w.bushes.instanceMatrix.needsUpdate = true; }
      if (near !== was || (near && g.at === b)) for (const h of b.heads) { const m = w.far[h.kind]; if (near || h.state !== 'on') m.setMatrixAt(h.slot, ZERO); else { alpineRoses.head(run, b, h, 0, _m); m.setMatrixAt(h.slot, _m); } changed.add(m); }
      if (near) { w.near.add(b.i); for (const h of b.heads) { if (h.state !== 'on') continue; const m = w.close[h.kind]; if (used[h.kind] >= 70) continue; alpineRoses.head(run, b, h, g.at === b ? w.sway : w.sway * 0.8 * Math.sin(b.i * 1.7 + 1), _m); m.setMatrixAt(used[h.kind]++, _m); } } else w.near.delete(b.i);
    }
    for (const m of changed) m.instanceMatrix.needsUpdate = true;
    w.nigh.count = nigh; w.nigh.visible = nigh > 0; w.nigh.instanceMatrix.needsUpdate = true; w.nigh.instanceColor.needsUpdate = true;
    if (w.hand && g.sprigs.length) {
      const y = cm.entities.person.heading;
      g.sprigs.forEach((s, i) => { const a = i * 2.4 + y, r = 0.02 + 0.026 * Math.sqrt(i), m = w.close[s.kind]; if (used[s.kind] >= 90) return; _q.setFromAxisAngle(_a.set(Math.sin(a), 0, -Math.cos(a)), -r * 5); m.setMatrixAt(used[s.kind]++, _m.compose(_p.set(w.hand.x + Math.cos(a) * r, w.hand.y + 0.12 - r * 0.45, w.hand.z + Math.sin(a) * r), _q, _s.setScalar(0.62))); });
    }
    for (const k of KINDS) { const m = w.close[k]; m.count = used[k]; m.visible = used[k] > 0; m.instanceMatrix.needsUpdate = true; }
    // the bumblebees
    let n = 0;
    if (g.at) for (const h of g.at.heads) if (h.bee > 0 && h.state === 'on' && n < w.bees.length) { const m = w.bees[n++], b = g.at; alpineRoses.head(run, b, h, w.sway, _m); _a.setFromMatrixPosition(_m); m.visible = true; m.position.set(_a.x + 0.03 * Math.sin(w.t * 1.7 + h.k), _a.y + 0.062 + 0.008 * Math.sin(w.t * 23), _a.z + 0.03 * Math.cos(w.t * 1.3 + h.k)); m.rotation.y = w.t * 0.9 + h.k; }
    for (; n < w.bees.length; n++) w.bees[n].visible = false;
    // at the bush: from beside the one who kneels, down onto it
    w.view = clamp(w.view + (g.at && live(run) ? dt / 0.7 : -dt / 0.5), 0, 1);
    if (g.at) { const b = g.at, y = w.y[b.i]; // (leaning with the bush: the same look onto it up the slope and down)
      w.eye.set(g.from.x * 0.92 * b.size, 0.5 + 0.92 * b.size, g.from.z * 0.92 * b.size).applyQuaternion(w.lean[b.i]); w.eye.x += b.x; w.eye.z += b.z; w.eye.y = Math.max(w.eye.y + y, groundHeight(w.eye.x, w.eye.z) + 0.6); w.aim.set(0, 0.33 * b.size, 0).applyQuaternion(w.lean[b.i]); w.aim.x += b.x; w.aim.y += y; w.aim.z += b.z; }
    if (w.view > 0 && cam) { const k = ease(w.view); _m.lookAt(w.eye, w.aim, UP); _q.setFromRotationMatrix(_m); if (innerWidth < 1000 && cam.aspect > 1.2) _q.multiply(_q2.setFromEuler(_e.set(0.06, 0.12, 0))); cam.position.lerp(w.eye, k); cam.quaternion.slerp(_q, k); cam.updateMatrixWorld(); }
    w.ring.visible = !!(g.at && g.sel && w.view > 0.7 && !g.act && live(run));
    if (w.ring.visible) { alpineRoses.head(run, g.at, g.sel, w.sway, _m); w.ring.position.setFromMatrixPosition(_m); w.ring.quaternion.copy(cam.quaternion); w.ring.material.color.setHex(gust <= ROSE.calm ? 0xffffff : 0xffb03a); w.ring.scale.setScalar(1 + (gust <= ROSE.calm ? 0 : 0.05 * Math.sin(w.t * 20))); }
    const f = w.front?.rare;
    w.badges.show('rare', cam, f && onScreen(_a.set(f.x, groundHeight(f.x, f.z) + 0.6, f.z), cam) ? { x: f.x, y: groundHeight(f.x, f.z) + (f.id === 'lily' ? 1.25 : 0.7), z: f.z } : null, { text: rareName(f?.id || 'edelweiss'), key: 'C', tone: 'blue' }, () => alpineRoses.photo(run));
    if (w.snap > 0) w.snap -= dt;
    w.shake.apply(cam, dt);
    run.workParticles?.update(dt, cam);
  }
};
// The lightning crouch: feet together, low, the arms round the knees
const CROUCH = { hip: [0, 0.34, -0.14], hipR: [0.5, 0, 0], spine: [0.62, 0, 0], head: [0.35, 0, 0], hands: [[0.1, 0.33, 0.28], [-0.1, 0.33, 0.28]], elbows: [[1, -0.2, 0], [-1, -0.2, 0]], feet: [[0.07, 0.08, 0.02], [-0.07, 0.08, 0.02]], feetR: [[0.35, 0, 0], [0.35, 0, 0]], knees: [[0.08, 0.5, 1], [-0.08, 0.5, 1]] };

export const ALPENROSEN_FEATURES = { alpineRoses };
