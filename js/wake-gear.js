import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WATER_Y, CABLE, cableAt } from './lake-sport-data.js';
import { groundHeight } from './terrain.js';
import { foamMaterial } from './sail-craft.js';
import { buildRopes } from './lift-lines.js';
import { BONES as B, Cast, OUTFITS, boxOf, part, rings, rod, shell } from './mission-people.js';
import { KRAFTWERK_BOARD, KRAFTWERK_FLAG, NETNODE_BOARD } from './sponsor-boards.js';

// js/wake-gear.js
// What belongs to the wakeboard cable in the Salezerbucht (js/wake-world.js), after photographs of the Wake Weeks (wakeweeks.ch, Davoser
// Zeitung): the two masts, each an A of ladder-like lattice legs with a banner in its point, the red motor on the one behind the start
// dock, the flag on the one in the water, their stays; the ropes between them and the black three-cornered carrier that runs on them; the
// board with its boots; the rider's wetsuit, impact vest and helmet.

const ALU = 0xc4cace, ALU2 = 0xaab2b7, DARK = 0x23272b, RED = 0xd1322a, YELLOW = 0xf2c81e, BLUE = 0x0284c7, INK = 0x221c2b, STONE = 0xcfc6b0;

/** The lower rope's height over the water at s along the line: it hangs through a little */
export const ropeTop = (s) => { const k = Math.min(1, Math.max(0, (s - CABLE.north) / (CABLE.south - CABLE.north))); return CABLE.height - 3.2 * k * (1 - k); };

const FOOT = 2.45, HEAD = 0.2, LADDER = 0.3; // m: the legs' feet and heads from the middle, how far a leg's two tubes are apart
/** One mast into the line's frame `L` (z along the cable, x across, y over the water) */
function mast(L, set, s, shore) {
  const H = CABLE.height + 0.35, at = (x) => { const p = cableAt(s, x); return shore ? groundHeight(p.x, p.z) - WATER_Y : Math.min(-0.9, groundHeight(p.x, p.z) - WATER_Y); };
  const out = (y) => HEAD + (FOOT - HEAD) * (1 - y / H); // (a leg's outer tube at the height y)
  for (const e of [-1, 1]) {
    const y0 = at(e * FOOT) - 0.05, xo = (y) => e * out(y), xi = (y) => e * Math.max(0.04, out(y) - LADDER);
    L.rod([xo(y0), y0, s], [xo(H), H, s], 0.045, ALU, { seg: 8 }).rod([xi(y0), y0, s], [xi(H), H, s], 0.045, ALU, { seg: 8 });
    for (let y = y0 + 0.25; y < H - 0.3; y += 0.36) L.rod([xo(y), y, s], [xi(y), y, s], 0.024, ALU2, { seg: 5 });
    if (shore) { L.box(0.62, 0.12, 0.5, xo(y0) - e * 0.15, y0 - 0.04, s, STONE); L.solid(0.6, 3, 0.4, xo(1) - e * 0.15, s); }
  }
  for (const y of [2.9, 5.9]) { const x = out(y) - LADDER; L.box(x * 2, 0.16, 0.1, 0, y, s, ALU); }
  { const a = out(0.6) - LADDER, b = out(2.9) - LADDER, c = out(5.9) - LADDER; for (const e of [-1, 1]) L.rod([e * b, 2.9, s], [-e * c, 5.9, s], 0.012, DARK, { seg: 4 }).rod([e * a, 0.6, s], [0, 2.9, s], 0.012, DARK, { seg: 4 }); }
  // the banner in the point of the A, seen from both sides
  const w0 = out(6.1) - LADDER, y1 = H - 0.75;
  L.face([[-w0, 6.1, s], [w0, 6.1, s], [0.05, y1, s], [-0.05, y1, s]], shore ? BLUE : INK);
  L.sign(w0 * 1.5, w0 * 0.5, 0, 6.52, s + 0.025, shore ? NETNODE_BOARD : KRAFTWERK_BOARD, { glow: 0.25 }).sign(w0 * 1.5, w0 * 0.5, 0, 6.52, s - 0.025, shore ? NETNODE_BOARD : KRAFTWERK_BOARD, { glow: 0.25, yaw: Math.PI });
  // the head: the plate, the wheel the rope runs round; here the red motor, over there the flag
  L.box(0.62, 0.14, 0.7, 0, H - 0.06, s, DARK).put(new THREE.CylinderGeometry(0.34, 0.34, 0.09, 20).rotateZ(Math.PI / 2), YELLOW, 0, CABLE.height, s + (shore ? 0.35 : -0.35));
  if (shore) L.put(new THREE.CylinderGeometry(0.24, 0.24, 0.95, 16).rotateX(Math.PI / 2), RED, 0, H + 0.34, s - 0.55).box(0.42, 0.5, 0.36, 0, H + 0.08, s + 0.05, RED).box(0.2, 0.2, 0.3, 0.26, H + 0.32, s - 0.5, DARK);
  else {
    L.rod([0, H, s], [0, H + 3.3, s], 0.035, ALU, { seg: 6 });
    L.sign(0.86, 2.9, 0.46, H + 1.8, s + 0.02, KRAFTWERK_FLAG, { glow: 0.2 }).sign(0.86, 2.9, 0.46, H + 1.8, s - 0.02, KRAFTWERK_FLAG, { glow: 0.2, yaw: Math.PI });
  }
  return H;
}

/** Both masts, their stays and the ropes; `L` the line's frame of an EventSet: call `ropes(group)` once the set is built */
export function buildCable(L, set) {
  const lines = [], P = (s, u, y) => { const p = cableAt(s, u); return { x: p.x, y: WATER_Y + y, z: p.z }; };
  const rope = (radius, ...pts) => lines.push({ line: { pts }, radius });
  for (const [s, shore] of [[CABLE.north, true], [CABLE.south, false]]) {
    const H = mast(L, set, s, shore), back = s + (shore ? -14 : 14.8), q = cableAt(back, 0), gy = shore ? groundHeight(q.x, q.z) - WATER_Y : 0.12;
    for (const e of [-1, 1]) rope(0.02, P(s, e * 0.16, H), P(back, e * (shore ? 1.5 : 0.35), gy));
    if (shore) for (const e of [-1, 1]) L.box(0.7, 0.5, 0.7, e * 1.5, gy - 0.3, back, STONE);
    else { // (the anchor: a horseshoe of concrete just over the water)
      L.put(new THREE.TorusGeometry(1.15, 0.36, 8, 20, Math.PI * 1.25).rotateX(Math.PI / 2).rotateY(-Math.PI * 0.125), STONE, 0, 0, back).box(0.16, 0.34, 1.6, 0, -0.1, back - 0.4, ALU);
    }
  }
  const N = 24, S = CABLE.south - CABLE.north;
  for (const [dy, u] of [[0.32, 0], [-0.32, 0]]) rope(0.03, ...Array.from({ length: N + 1 }, (_, i) => P(CABLE.north + S * i / N, u, ropeTop(CABLE.north + S * i / N) + dy)));
  // a box for the operator's switches at the mast on the shore
  { const p = cableAt(CABLE.north - 0.2, 1.4), y = groundHeight(p.x, p.z) - WATER_Y; L.box(0.5, 1, 0.34, 1.4, y, CABLE.north - 0.2, 0x3a4147).box(0.4, 0.3, 0.02, 1.4, y + 0.6, CABLE.north - 0.02, YELLOW).solid(0.6, 1.1, 0.4, 1.4, CABLE.north - 0.2); }
  return { ropes: (group) => buildRopes(group, lines) };
}

const tint = (g, hex) => { const q = g.index ? g.toNonIndexed() : g, c = new THREE.Color(hex), n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q; };
const merge = (parts) => { const g = mergeGeometries(parts); for (const p of parts) p.dispose(); return g; };

/** The carrier: a black three-cornered plate on edge with its yellow roller above; the rope leaves from its lower corner (the origin) */
export function carrierGeometry() {
  const tri = new THREE.Shape([new THREE.Vector2(-0.3, 0.02), new THREE.Vector2(0.3, 0.02), new THREE.Vector2(0.09, 0.68), new THREE.Vector2(-0.09, 0.68)]);
  return merge([tint(new THREE.ExtrudeGeometry(tri, { depth: 0.07, bevelEnabled: false }).translate(0, 0, -0.035).rotateY(Math.PI / 2), 0x17191c), tint(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 14).rotateZ(Math.PI / 2).translate(0, 0.7, 0), YELLOW),
    ...[-0.17, 0.17].map((z) => tint(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 10).rotateZ(Math.PI / 2).translate(0, 0.14, z), ALU)), tint(new THREE.TorusGeometry(0.05, 0.014, 6, 12).translate(0, -0.02, 0), ALU)]);
}

// --- The board ------------------------------------------------------------------------------------------------------------------------------
const along = (i, n) => 0.5 - 0.5 * Math.cos(Math.PI * i / n); // (closer together towards the round ends)
const LONG = 1.42, WIDE = 0.43, THICK = 0.02, ROCKER = 0.075, FEET = 0.26;
/** Its outline and its curve at u (0 tail … 1 nose): half the width, the height of the underside */
function outline(u) {
  const k = Math.abs(2 * u - 1), end = Math.sqrt(Math.max(0, 1 - Math.max(0, (k - 0.76) / 0.24) ** 2.3));
  return [Math.max(0.003, WIDE / 2 * end * (1 - 0.09 * k * k)), ROCKER * Math.max(0, (k - 0.3) / 0.7) ** 1.9]; // (flat in the middle, a bend towards both ends: three stages)
}
function deck(top) {
  const N = 34, M = 6, pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) { const u = along(i, N), [w, y] = outline(u); for (let j = 0; j <= M; j++) { const v = j / M * 2 - 1; pos.push(v * w, y + (top ? THICK * (1 - 0.5 * v ** 4) : 0.004 * v * v), (u - 0.5) * LONG); uv.push(u, 0.5 + v * w / WIDE); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; if (top) idx.push(a, b, a + 1, a + 1, b, b + 1); else idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** The rail round the edge, the four fins, the plates and the boots: one geometry in colours */
function fittings(edge, boot, strap) {
  const N = 34, pos = [], parts = [];
  for (const e of [-1, 1]) for (let i = 0; i < N; i++) {
    const u0 = along(i, N), u1 = along(i + 1, N), [w0, y0] = outline(u0), [w1, y1] = outline(u1), z0 = (u0 - 0.5) * LONG, z1 = (u1 - 0.5) * LONG, a = [e * w0, y0 + 0.004, z0], b = [e * w1, y1 + 0.004, z1], c = [e * w1, y1 + THICK * 0.5, z1], d = [e * w0, y0 + THICK * 0.5, z0];
    pos.push(...a, ...(e > 0 ? [...c, ...b, ...a, ...d, ...c] : [...b, ...c, ...a, ...c, ...d]));
  }
  const rail = new THREE.BufferGeometry(); rail.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rail.computeVertexNormals(); parts.push(tint(rail, edge));
  for (const z of [-1, 1]) for (const x of [-0.13, 0.13]) parts.push(tint(new THREE.BoxGeometry(0.008, 0.045, 0.1).translate(x, ROCKER * 0.42 - 0.022, z * 0.56), 0x15171a));
  const oval = (cx, y, z, rx, rz) => (a) => [cx + Math.cos(a) * rx, y, z + Math.sin(a) * rz];
  for (const z of [-FEET, FEET]) { // (the toes to −x, the ankle over x = 0)
    const y = THICK;
    parts.push(tint(new THREE.BoxGeometry(0.3, 0.018, 0.2).translate(-0.03, y + 0.009, z), 0x2a2e33));
    parts.push(tint(rings([oval(-0.055, y + 0.012, z, 0.158, 0.062), oval(-0.055, y + 0.045, z, 0.16, 0.063)], 18), 0xe8eaec)); // the sole
    // (the shaft leans forward, as the knees are always bent)
    const lean = (h) => -0.42 * Math.max(0, h - 0.12), cuff = (h, k = 0) => oval(0.004 + lean(h), y + h, z, 0.079 + 0.03 * Math.max(0, h - 0.15) + k, 0.058 + 0.05 * Math.max(0, h - 0.15) + k);
    parts.push(tint(rings([oval(-0.055, y + 0.045, z, 0.155, 0.06), oval(-0.052, y + 0.085, z, 0.148, 0.06), oval(-0.034, y + 0.115, z, 0.118, 0.059), cuff(0.15), cuff(0.2), cuff(0.255), oval(0.004 + lean(0.25), y + 0.25, z, 0.068, 0.05)], 18), boot));
    for (const h of [0.185, 0.235]) parts.push(tint(rings([cuff(h - 0.013, 0.001), cuff(h - 0.011, 0.005), cuff(h + 0.011, 0.005), cuff(h + 0.013, 0.001)], 18), strap)); // the straps round the shin
    for (const [cx, cy, t] of [[-0.135, 0.107, 0.42], [-0.095, 0.132, 0.72]]) parts.push(tint(new THREE.BoxGeometry(0.03, 0.01, 0.1).rotateZ(t).translate(cx, y + cy, z), strap)); // ... and over the instep
    parts.push(tint(new THREE.TorusGeometry(0.03, 0.008, 5, 10).rotateY(Math.PI / 2).translate(0.035, y + 0.245, z), strap)); // the loop at the heel
  }
  return merge(parts);
}
/** The picture on it: broad slanting bands, the lettering between the feet, a ring at either end */
function graphic(g, W, H, { ground, band, ink }, under) {
  g.fillStyle = under ? band : ground; g.fillRect(0, 0, W, H);
  g.save(); g.transform(1, 0, -0.55, 1, 0, 0);
  for (const [x, w, c] of [[0.1, 0.1, under ? ground : band], [0.225, 0.028, ink], [0.93, 0.1, under ? ground : band], [0.875, 0.028, ink], [1.06, 0.03, ink]]) { g.fillStyle = c; g.fillRect(x * W, 0, w * W, H); }
  g.restore();
  g.strokeStyle = ink; g.lineWidth = H * 0.035; for (const x of [0.055, 0.945]) { g.beginPath(); g.arc(x * W, H / 2, H * 0.17, 0, 7); g.stroke(); }
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${H * (under ? 0.42 : 0.24)}px Helvetica, Arial, sans-serif`; g.fillText(under ? 'DAVOS' : 'DAVOS', W / 2, H * 0.5, W * (under ? 0.42 : 0.2));
}
export const BOARD_LOOKS = { night: { ground: '#14181c', band: '#f2c81e', ink: '#f4f6f6', boot: 0x1b1e22, strap: 0xf2c81e, edge: 0xf2c81e }, lake: { ground: '#f1f3f2', band: '#1c87b8', ink: '#e0452e', boot: 0x20262c, strap: 0xe0452e, edge: 0x1c87b8 } };
/** The board: { root, dispose }; +z the nose, the toes to −x, the origin under its middle */
export function buildBoard(look = BOARD_LOOKS.night) {
  const root = new THREE.Group(), own = []; root.name = 'Wakeboard';
  const add = (geometry, material) => { const m = new THREE.Mesh(geometry, material); m.castShadow = true; m.frustumCulled = false; root.add(m); own.push(geometry, material); return m; };
  for (const top of [true, false]) {
    const c = document.createElement('canvas'); c.width = 768; c.height = 232; const g = c.getContext('2d'); if (g) graphic(g, c.width, c.height, look, !top);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; own.push(map);
    add(deck(top), new THREE.MeshStandardNodeMaterial({ map, roughness: 0.32, metalness: 0.02 }));
  }
  add(fittings(look.edge, look.boot, look.strap), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }));
  return { root, dispose() { root.removeFromParent(); for (const o of own) o.dispose(); } };
}

// --- The spray ----------------------------------------------------------------------------------------------------------------------------------
/** The white fan a loaded edge throws up: a curtain through what left the edge a moment ago, every bit of it on its own flight; three
 *  layers one behind the other, each as high and as far as chance has it */
export class SprayFan {
  constructor(parent, { points = 34, layers = 3 } = {}) {
    Object.assign(this, { points, layers, list: [], acc: 0 });
    const g = new THREE.BufferGeometry(), index = [], n = points * layers * 3;
    for (let l = 0; l < layers; l++) for (let i = 0; i + 1 < points; i++) for (const o of [0, 1]) { const a = (l * points + i) * 3 + o; index.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aFoam', new THREE.BufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage)); g.setIndex(index);
    this.mesh = new THREE.Mesh(g, foamMaterial()); this.mesh.name = 'Spray'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false; parent.add(this.mesh);
  }
  /** From (x, z) outwards along (ox, oz), `power` 0 … 1, `v` (vx, vz) what it keeps of the board's way */
  add(dt, x, z, ox, oz, power, vx, vz) {
    if ((this.acc += dt) < 0.022) return;
    this.acc = 0; this.list.unshift({ x, z, ox, oz, vx, vz, k: power, age: 0, r: Array.from({ length: this.layers }, (_, l) => { const was = this.list[0]?.r[l] ?? 0.9; return Math.min(1.25, Math.max(0.6, was + (0.92 - was) * 0.2 + (Math.random() - 0.5) * 0.22)); }) }); if (this.list.length > this.points) this.list.pop();
  }
  update(dt) {
    const { list, mesh, points, layers } = this, P = mesh.geometry.attributes.position, A = mesh.geometry.attributes.aFoam;
    for (const q of list) q.age += dt;
    while (list.length && list.at(-1).age > 0.75) list.pop();
    mesh.visible = list.length > 1;
    if (!mesh.visible) return;
    for (let l = 0; l < layers; l++) for (let i = 0; i < points; i++) {
      const q = list[Math.min(i, list.length - 1)], t = q.age, r = q.r[l], o = (l * points + i) * 3, far = i >= list.length - 1 || i === 0;
      const out = (1.2 + 3.6 * q.k) * r * t, up = Math.max(0, (1 + 4.4 * q.k) * r * t - 4.9 * t * t), fade = far ? 0 : q.k * Math.max(0, 1 - t / 0.75) ** 0.8;
      [[0.2, 0, 0.5], [0.62, 0.55, 0.42], [1.05, 1.05, 0]].forEach(([a, b, alpha], j) => { P.setXYZ(o + j, q.x + q.ox * out * a + q.vx * t, WATER_Y + 0.03 + up * b, q.z + q.oz * out * a + q.vz * t); A.setX(o + j, alpha * fade); });
    }
    P.needsUpdate = A.needsUpdate = true;
  }
  clear() { this.list.length = 0; this.mesh.visible = false; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); }
}

// --- The rider's things ------------------------------------------------------------------------------------------------------------------------
const oval = (y, rx, rz, z = 0) => (a) => [Math.cos(a) * rx, y, z + Math.sin(a) * rz];
const rim = (a) => 1.62 - 0.32 * Math.max(0, Math.sin(a)) ** 1.4 + 0.16 * Math.max(0, -Math.sin(a)) ** 0.8; // (over the brow, down at the back of the head)
/** An impact vest over the wetsuit: the panels, the zip, two belts; the helmet with its pads over the ears */
const riderKit = ({ vest, trim, helmet }) => (h) => [
  part(rings([oval(0.96, 0.168, 0.128), oval(1.05, 0.176, 0.138), oval(1.2, 0.19, 0.152, 0.004), oval(1.32, 0.19, 0.152, 0.002), oval(1.41, 0.158, 0.13, -0.006), oval(1.46, 0.118, 0.1, -0.012)], h.low ? 10 : 22), vest, B.CHEST),
  ...[1.03, 1.16].map((y) => part(rings([oval(y - 0.018, 0.19, 0.153, 0.003), oval(y + 0.018, 0.195, 0.158, 0.003)], h.low ? 10 : 22), 0x15171a, B.CHEST)),
  part(boxOf(0.014, 0.4, 0.012, 0, 1.2, 0.158), 0x15171a, B.CHEST), part(boxOf(0.13, 0.05, 0.012, 0.085, 1.33, 0.146, -0.1, 0.35), trim, B.CHEST), part(boxOf(0.2, 0.06, 0.012, 0, 1.3, -0.152, 0.05), trim, B.CHEST),
  part(shell(h, 0.026, rim), helmet, B.HEAD), part(shell({ ...h }, 0.031, (a) => rim(a) * 0.2), trim, B.HEAD),
  ...[-1, 1].map((e) => part(new THREE.SphereGeometry(0.042, 10, 7).scale(0.42, 1.2, 0.95).translate(h.x + e * (h.rx + 0.014), h.y - 0.035, h.z - 0.005), helmet, B.HEAD)),
  part(rod([h.x - h.rx - 0.008, h.y - 0.07, h.z + 0.01], [h.x, h.y - 0.142, h.z + 0.05], 0.006, 5), 0x15171a, B.HEAD), part(rod([h.x + h.rx + 0.008, h.y - 0.07, h.z + 0.01], [h.x, h.y - 0.142, h.z + 0.05], 0.006, 5), 0x15171a, B.HEAD)
];
const SUIT = 0x17191d;
Object.assign(OUTFITS, {
  wakeRider: { top: SUIT, hem: 0.9, puff: 0.004, legs: SUIT, shoes: SUIT, gear: riderKit({ vest: 0xc92f38, trim: 0xf2f3f4, helmet: 0x159a94 }) },
  wakeClub: { top: 0x1c2a3c, hem: 0.9, puff: 0.004, legs: SUIT, shoes: SUIT, gear: riderKit({ vest: 0x1f5f9a, trim: 0xf2c81e, helmet: 0x1b1d21 }) }
});
/** Somebody dressed for it, posed like any Poser: { figure, flush, dispose } */
export function dressRider(group, { model, outfit = 'wakeRider', seed = 0.3, me = false }) {
  const cleanups = [], cast = new Cast({ group, cleanups }, 1), figure = cast.add({ model, me, outfit, seed, female: model?.[0] === 'f' });
  figure.shown = true;
  return { figure, flush: () => cast.flush(), dispose() { for (const f of cleanups) f(); figure.mesh.removeFromParent(); figure.mesh.geometry.dispose(); figure.mesh.material.dispose(); } };
}
