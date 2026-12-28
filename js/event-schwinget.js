import * as THREE from 'three/webgpu';
import { cameraPosition, color, dFdx, dFdy, float, mix, mx_noise_float, normalView, positionWorld, smoothstep, step, uv, vec3 } from 'three/tsl';
import { ACCENT, BONES, DressedCrowd, OUTFITS, Poser, boxOf, neckRing, part, rings } from './mission-people.js';
import { ringPair } from './schwinger-figures.js';
import { CRAFT_BEER_BAND, craftBeerStand } from './event-craft-beer.js';
import { EventSet, barriers, beerTable, fence, flag, pagoda, stage, standing, tent, truck } from './event-kit.js';
import { KRAFTWERK_BOARD, KRAFTWERK_FLAG, KRAFTWERK_LONG, NETNODE_BOARD, NETNODE_FLAG, NETNODE_LONG, SCHLUSSGANG_BOARD, SCHLUSSGANG_FLAG, SCHLUSSGANG_LONG } from './sponsor-boards.js';
import { addLevelArea, trodHeight } from './terrain.js';

// js/event-schwinget.js
// The Sertig Schwinget (js/event-world.js puts it up on its day in summer): four rings of sawdust on the meadow of Sertig-Sand
// between the stream and the gravel road, south of the Walserhuus, laid out after a picture taken straight down on the feast of
// 2026 and the club's own pictures of 2017–2026: benches of raw planks on three sides, the timber stand along the road, the
// judges' tables with their clocks, the log fountain, the clubs' gazebos, the lorries the speaker sits in, the rows of beer tables,
// the flags and the letters DAVOS at the entrance, the marquee with the table of prizes on the car park. The clubs and
// the lorry's owner are made up; so is the bull among the prizes: the feast has none, a cantonal one held here had a heifer.
// The advertising is real, at the user's wish: NETNODE, Kraftwerk AI, schlussgang.ch (js/sponsor-boards.js); none at the sawdust.
// The mission wrestles in ring 0 (js/missions-schwinget.js); in the others pairs wrestle by themselves.

/** The rings' middle; +z of the frame: to the Walserhuus (north), +x: to the stream (west) */
export const PLACE = { x: 1816.8, z: 8422.7, yaw: -2.756 };
export const RING_R = 6.2;
const CS = Math.cos(PLACE.yaw), SN = Math.sin(PLACE.yaw);
export const toWorld = (x, z) => [PLACE.x + x * CS + z * SN, PLACE.z - x * SN + z * CS];
/** The four rings, { x, z } in the world; the first is the player's, by the stand */
export const RINGS = [[-7, -7], [7, -7], [7, 7], [-7, 7]].map(([x, z]) => { const [wx, wz] = toWorld(x, z); return { fx: x, fz: z, x: wx, z: wz }; });
/** How high the sawdust lies: level, a hand above the highest ground under it */
export function ringTop(k) {
  const r = RINGS[k];
  if (r.top === undefined) {
    let top = trodHeight(r.x, r.z);
    for (let i = 0; i < 24; i++) top = Math.max(top, trodHeight(r.x + Math.cos(i * Math.PI / 12) * RING_R, r.z + Math.sin(i * Math.PI / 12) * RING_R));
    r.top = top + 0.05;
  }
  return r.top;
}
/** Set by the mission: the ring that is its own while it runs, or -1 */
export const ringTaken = { index: -1, time: 0 }; // (and how long its bout has been going on)

// Whoever walks over the sawdust stands on it: registered once, there only while the feast is
let up = false, registered = false;
function layRings() {
  if (registered) return;
  registered = true;
  RINGS.forEach((r, k) => {
    const poly = [], top = ringTop(k);
    for (let i = 0; i < 28; i++) poly.push(r.x + Math.cos(i * Math.PI / 14) * (RING_R + 0.9), r.z + Math.sin(i * Math.PI / 14) * (RING_R + 0.9));
    addLevelArea(poly, (x, z) => (up ? top - Math.max(0, Math.hypot(x - r.x, z - r.z) - RING_R) * 0.35 : NaN));
  });
}

// --- Who is there ----------------------------------------------------------------------------------------------------------------
const brim = (h, r, hex, y = 1.5) => part(rings([(a) => at(a, h, 0.012, y), (a) => at(a, h, r, y + 0.07), (a) => at(a, h, r, y + 0.12), (a) => at(a, h, 0.01, y - 0.05)], h.low ? 9 : 18), hex, BONES.HEAD);
function at(a, h, off, phi) { const s = Math.sin(Math.min(phi, 1.57)); return [h.x + Math.cos(a) * (s * h.rx + off), h.y + Math.cos(phi) * h.ry, h.z + Math.sin(a) * (s * h.rz + off)]; }
const crown = (h, hex, up2 = 0.03) => part(rings([(a) => at(a, h, 0.02, 1.5), (a) => at(a, h, 0.02, 0.9), (a) => { const p = at(a, h, 0.012, 0.55); return [p[0], p[1] + up2, p[2]]; }, (a) => { const p = at(a, h, -0.02, 0.01); return [p[0], p[1] + up2, p[2]]; }], h.low ? 9 : 18), hex, BONES.HEAD);
const cap = (h) => [crown(h, ACCENT, 0.034), part(boxOf(0.13, 0.012, 0.09, h.x, h.y + 0.012, h.z + h.rz + 0.055, 0.12), ACCENT, BONES.HEAD)];
OUTFITS.evCap ??= { top: 0x5d8bb5, hem: 0.88, puff: 0.005, sleeves: false, legs: 0x3f5673, shoes: 0xe4e4e0, gear: cap };
OUTFITS.evSunHat ??= { top: 0xe0b84a, hem: 0.88, puff: 0.005, sleeves: false, legs: 0x4a4a42, shoes: 0xe4e4e0, gear: (h) => [crown(h, ACCENT), brim(h, 0.075, ACCENT)] };
// The judges in royal blue, the yodellers in blue smocks with black hats, the alphorn players in black under straw hats
OUTFITS.schwRef ??= { top: 0x1d49c0, hem: 0.86, puff: 0.012, legs: 0x17181b, shoes: 0x17181b, gear: (h) => [...cap(h), part(rings([(a) => [Math.cos(a) * 0.001, 1.27, -0.168], (a) => [Math.cos(a) * 0.07, 1.27 + Math.sin(a) * 0.07, -0.162]], 12), ACCENT, BONES.CHEST)] };
OUTFITS.schwYodel ??= { top: 0x2f4f93, hem: 0.84, puff: 0.02, legs: 0x17181b, shoes: 0x17181b, gear: (h) => [crown(h, 0x17181b), brim(h, 0.05, 0x17181b), neckRing(h, ACCENT)] };
OUTFITS.schwHorn ??= { top: 0x1b1c1f, hem: 0.86, puff: 0.014, legs: 0x2f3d57, shoes: 0x2a2c30, gear: (h) => [crown(h, ACCENT), brim(h, 0.07, ACCENT)] };

// --- What is drawn ------------------------------------------------------------------------------------------------------------------
const H = 'Helvetica, Arial, sans-serif';

const swiss = { key: 'swiss', ppm: 60, draw(g, w, h) { g.fillStyle = '#d8232a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; const s = h; g.fillRect(w / 2 - s * 0.1, h / 2 - s * 0.32, s * 0.2, s * 0.64); g.fillRect(w / 2 - s * 0.32, h / 2 - s * 0.1, s * 0.64, s * 0.2); } };
const davos = { key: 'davos', ppm: 60, draw(g, w, h) { for (const [x, y, c] of [[0, 0, '#1c3f94'], [1, 0, '#f2c200'], [0, 1, '#f2c200'], [1, 1, '#1c3f94']]) { g.fillStyle = c; g.fillRect(x * w / 2, y * h / 2, w / 2, h / 2); } g.fillStyle = '#f2c200'; g.fillRect(w * 0.44, 0, w * 0.06, h / 2); g.fillRect(0, h * 0.44, w / 2, h * 0.06); g.fillStyle = '#1c3f94'; g.fillRect(w * 0.5, h / 2, w * 0.06, h / 2); g.fillRect(w / 2, h * 0.5, w / 2, h * 0.06); } };
const gr = { key: 'graubuenden', ppm: 60, draw(g, w, h) {
  // the three leagues: grey with the ibex, the wild man's cross, the House of God's
  g.fillStyle = '#f2f2ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#9aa0a6'; g.fillRect(0, 0, w * 0.5, h * 0.55); g.fillStyle = '#1c3f94'; g.fillRect(w * 0.5, 0, w * 0.25, h * 0.275); g.fillRect(w * 0.75, h * 0.275, w * 0.25, h * 0.275); g.fillStyle = '#f2c200'; g.fillRect(w * 0.75, 0, w * 0.25, h * 0.275); g.fillRect(w * 0.5, h * 0.275, w * 0.25, h * 0.275);
  g.fillStyle = '#17181b'; g.beginPath(); g.moveTo(w * 0.35, h); g.lineTo(w * 0.42, h * 0.66); g.quadraticCurveTo(w * 0.62, h * 0.52, w * 0.6, h * 0.74); g.lineTo(w * 0.66, h); g.fill(); g.lineWidth = h * 0.03; g.strokeStyle = '#17181b'; g.beginPath(); g.arc(w * 0.38, h * 0.62, h * 0.1, 3.4, 5.9); g.stroke();
} };
const board = { key: 'board', ppm: 110, draw(g, w, h) { g.fillStyle = '#20242a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd23a'; g.textAlign = 'left'; g.font = `800 ${h * 0.09}px ${H}`; g.fillText('RANGLISTE NACH 4 GÄNGEN', w * 0.05, h * 0.09); g.font = `600 ${h * 0.074}px ${H}`; [['Brunner Res', '38.75'], ['Derungs Gieri', '38.25'], ['Gruber Köbi', '37.50'], ['Hartmann Luzi', '37.25'], ['Conrad Hitsch', '36.75'], ['Meisser Flurin', '36.50'], ['Keller Beni', '36.25'], ['Du (falls du dich traust)']].forEach(([name, sum], i) => { const y = h * (0.21 + i * 0.1); g.textAlign = 'left'; g.fillText(`${i + 1}  ${name}`, w * 0.05, y); if (sum) { g.textAlign = 'right'; g.fillText(sum, w * 0.95, y); } }); } };
const valley = { key: 'valley', ppm: 60, draw(g, w, h) {
  const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#6fa6d6'); s.addColorStop(1, '#dbe9f2'); g.fillStyle = s; g.fillRect(0, 0, w, h);
  const ridge = (y, amp, c, k) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let i = 0; i <= 40; i++) g.lineTo(w * i / 40, h * (y - amp * Math.abs(Math.sin(i * k) * Math.cos(i * k * 0.37 + 1)))); g.lineTo(w, h); g.fill(); };
  ridge(0.6, 0.45, '#8b939c', 0.41); ridge(0.72, 0.25, '#6f7d74', 0.55); ridge(0.85, 0.2, '#4f7a45', 0.31); g.fillStyle = '#6fa04c'; g.fillRect(0, h * 0.85, w, h * 0.15); g.fillStyle = '#f2efe6'; g.fillRect(w * 0.48, h * 0.76, w * 0.03, h * 0.12); g.fillStyle = '#5a3a2a'; g.beginPath(); g.moveTo(w * 0.475, h * 0.76); g.lineTo(w * 0.495, h * 0.6); g.lineTo(w * 0.515, h * 0.76); g.fill();
} };
// How long the bout in each ring has been going on, s: the clocks beside them
const boutTime = [222, 68, 255, 36], boutClocks = boutTime.map((_, k) => () => boutTime[k]);

// --- Pieces ----------------------------------------------------------------------------------------------------------------------------
const PLANK = 0xd8b988, RAW = 0xc9a56f, LOG = 0xa9794a, BLUE = 0x1f3fa8;

/** The sawdust: grains, clods and damp spots, trodden darker in the middle, frayed out over the grass (uv: m from the middle, how far down the slope) */
function sawdust() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 1, metalness: 0, alphaTest: 0.5 }), p = positionWorld.xz, d = uv().x, slope = uv().y;
  const n = (k) => mx_noise_float(vec3(p.x.mul(k), float(k), p.y.mul(k)));
  const near = smoothstep(26, 6, cameraPosition.distance(positionWorld)), clods = n(1.1).mul(0.5).add(n(3.7).mul(0.35)), grain = n(17).mul(0.6).add(n(48).mul(near).mul(0.8));
  const dry = mix(color(0xc9995c), color(0xe3bd84), clods.add(0.55).clamp(0, 1)), trodden = smoothstep(4.6, 0.6, d).mul(0.22).add(slope.mul(0.18));
  m.colorNode = dry.mul(grain.mul(0.2).add(1).sub(trodden));
  m.opacityNode = step(slope.mul(1.15).sub(0.42), n(6).mul(0.45).add(n(21).mul(0.35)).add(0.3));
  m.normalNode = normalView.add(vec3(dFdx(grain.add(clods.mul(2))), dFdy(grain.add(clods.mul(2))), 0).mul(near).mul(-0.5)).normalize();
  return m;
}
function rings4(set) {
  const seg = 56, rows = [0, 1.3, 2.6, 3.8, 4.9, 5.7, RING_R, RING_R + 0.35, RING_R + 0.8, RING_R + 1.5], pts = [], uvs = [];
  RINGS.forEach((r, k) => {
    const top = ringTop(k), edge = Array.from({ length: seg }, () => set.rand() * 0.24 - 0.12);
    const v = (i, j) => {
      const a = i / seg * Math.PI * 2, d = rows[j] + (j >= 6 ? edge[i % seg] : 0), x = r.x + Math.cos(a) * d, z = r.z + Math.sin(a) * d, ground = set.ground(x, z) + 0.03;
      pts.push(x, j < 7 ? top : lerp(top, ground, [0.3, 0.75, 1][j - 7]), z); uvs.push(d, j < 7 ? 0 : [0.25, 0.6, 1][j - 7]);
    };
    for (let j = 1; j < rows.length; j++) for (let i = 0; i < seg; i++) { v(i, j - 1); v(i + 1, j); v(i, j); if (j > 1) { v(i, j - 1); v(i + 1, j - 1); v(i + 1, j); } }
  });
  const g = new THREE.BufferGeometry(), m = sawdust();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pts.map((_v, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'Schwinget sawdust'; mesh.receiveShadow = true;
  set.group.add(mesh); set.disposals.push(() => m.dispose());
}

/** A plank on trestles along x, `n` of ten places taken */
function bench(f, w, n, { yaw = 0, kind = null } = {}) {
  f.box(w, 0.045, 0.3, 0, 0.41, 0, PLANK);
  for (let x = -w / 2 + 0.4; x < w / 2; x += 2.6) f.box(0.05, 0.41, 0.26, x, 0, 0, 0x6d7377);
  for (let x = -w / 2 + 0.35; x < w / 2 - 0.2; x += 0.62) if (f.set.rand() < n) { const v = f.set.rand(); f.person(x + (v - 0.5) * 0.14, -0.08, yaw + (v - 0.5) * 0.4, { kind: kind || KIND(f.set), pose: v < 0.86 ? 'bench' : v < 0.93 ? 'clap' : 'wave' }); }
}
const KIND = (set) => { const r = set.rand(); return r < 0.4 ? 'evCap' : r < 0.58 ? 'evSunHat' : 'summer'; };
const SHIRTS = [0xe6e8e9, 0x2f62b8, 0xc8443a, 0x4f8a58, 0x2f3640, 0x8fb8c9, 0xb63a34, 0x24457f, 0xf0ece0, 0x5b6f4a, 0x6b6f76, 0x3d7fb0];
/** Those of the feast in shirts of their own colours (an outfit's name gives everybody the same) */
function dressThem(set, from) { for (const p of set.crowd.slice(from)) if (p.outfit === 'evCap' || p.outfit === 'evSunHat') { p.jacket = SHIRTS[Math.floor(set.rand() * SHIRTS.length)]; p.pants = [0x3f5673, 0x4a4a42, 0x23262c, 0x7a6a55][Math.floor(set.rand() * 4)]; } }

function gazebo(f, hex, { art = null, w = 3 } = {}) { pagoda(f, { s: w, eave: 2.1, peak: 3.1, hex, open: ['front', 'back', 'left', 'right'], glow: 0.05, solid: false }); if (art) for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) f.sign(w * 0.92, 0.3, Math.sin(a) * (w / 2 + 0.03), 1.98, Math.cos(a) * (w / 2 + 0.03), art, { yaw: a, glow: 0.1 }); }

function judges(f, k) {
  f.box(2.2, 0.04, 0.55, 0, 0.74, 0, 0xd29a45); for (const x of [-0.8, 0.8]) f.box(0.05, 0.74, 0.5, x, 0, 0, 0x2f5a3c);
  f.box(2.2, 0.04, 0.26, 0, 0.44, -0.62, 0xd29a45);
  for (let i = 0; i < 3; i++) f.person(-0.7 + i * 0.7, -0.7, 0, { kind: 'schwRef', pose: 'bench', accent: 0xf2c200, y: 0, keep: true });
  f.box(0.3, 0.02, 0.21, 0.3, 0.78, 0.05, 0xf4f4f0).box(0.3, 0.02, 0.21, -0.45, 0.78, 0, 0xf4f4f0).cyl(0.04, 0.04, 0.12, 0.75, 0.78, 0, 0xe3a62c, { seg: 7 });
  f.solid(2.3, 0.8, 1.4, 0, -0.2);
  if (k % 2) gazebo(f.at(0, -0.2), 0xe9e4d8, { w: 2.8 }); else { f.cyl(0.025, 0.025, 2.4, 1.35, 0, -0.5, 0xdfe3e5, { seg: 6 }); f.cyl(1.35, 0.03, 0.42, 1.35, 2.05, -0.5, BLUE, { seg: 8 }); }
  // the clock on its tripod
  const c = f.at(-1.9, 0.2);
  for (let i = 0; i < 3; i++) c.rod([0, 1, 0], [Math.sin(i * 2.1) * 0.55, 0, Math.cos(i * 2.1) * 0.55], 0.018, 0x17181a);
  c.cyl(0.025, 0.025, 2.2, 0, 0.5, 0, 0x17181a, { seg: 6 }).box(0.5, 0.36, 0.1, 0, 2.78, 0, 0x17181a).box(1.05, 0.42, 0.1, 0, 2.3, 0, 0x17181a);
  c.sign(0.4, 0.3, 0, 2.96, 0.06, { text: `${k + 1}`, bg: '#121315', fg: '#f7e02a' }, { glow: 1.4, both: false }).clock(0.98, 0.36, 0, 2.51, 0.06, boutClocks[k], { glow: 1.6, bg: '#121315', fg: '#f7e02a' });
  c.solid(0.5, 2, 0.5, 0, 0);
}

function fountain(f) {
  for (let i = 0; i < 46; i++) f.box(0.28 + f.set.rand() * 0.2, 0.05, 0.12, (f.set.rand() - 0.5) * 1.7, 0.01, (f.set.rand() - 0.5) * 3.8, [0x5a2f1f, 0x6b3a26, 0x4a2618][i % 3], { yaw: f.set.rand() * 3, roll: 0.1 });
  f.box(2, 0.05, 4, 0, 0, 0, 0x55301f);
  for (const s of [-1, 1]) { f.box(0.05, 0.16, 4.1, s * 1.02, 0, 0, RAW).box(2.1, 0.16, 0.05, 0, 0, s * 2.05, RAW); f.put(new THREE.CylinderGeometry(0.11, 0.11, 0.9, 8).rotateZ(Math.PI / 2), LOG, 0, 0.16, s * 1.1); }
  // the trough: a log hollowed out, the water in it, the post with its wooden spout
  f.put(new THREE.CylinderGeometry(0.33, 0.33, 3.8, 14).rotateX(Math.PI / 2).scale(1, 0.86, 1), LOG, 0, 0.5, 0);
  for (const q of [-1, 1]) f.box(0.08, 0.1, 3.8, q * 0.22, 0.7, 0, 0xb98a58).box(0.5, 0.1, 0.12, 0, 0.7, q * 1.84, 0xb98a58);
  f.box(0.38, 0.02, 3.6, 0, 0.765, 0, 0x7fb2c4);
  f.cyl(0.13, 0.12, 1.75, 0, 0, 2.02, 0xc8a06a, { seg: 10 }).rod([0, 1.35, 2.0], [0, 1.27, 1.45], 0.05, 0xb98a58).rod([0, 1.26, 1.46], [0, 0.78, 1.36], 0.014, 0xcfe6ee);
  f.solid(0.8, 0.9, 4.1, 0, 0.1);
}

/** A row of prizes on white cloth steps */
function prizes(f) {
  for (let i = 0; i < 3; i++) f.box(7, 0.45 + i * 0.35, 0.7, 0, 0, -i * 0.7, 0xf2f1ec);
  const r = f.set.rand;
  for (let i = 0; i < 3; i++) for (let x = -3.2; x < 3.3; x += 0.55) {
    const y = 0.45 + i * 0.35, z = -i * 0.7, v = r();
    if (v < 0.25) f.cyl(0.17, 0.17, 0.09, x, y, z, 0xe6b64a, { seg: 14 }); else if (v < 0.45) { f.cyl(0.12, 0.05, 0.2, x, y, z, 0xb28a35, { seg: 10 }); f.box(0.05, 0.12, 0.02, x, y + 0.2, z, 0x3c2618); } else if (v < 0.6) f.box(0.3, 0.36, 0.05, x, y, z, 0x8a5a34, { pitch: -0.15 }).cyl(0.1, 0.1, 0.02, x, y + 0.16, z + 0.05, 0xf4f4f0, { seg: 12, pitch: Math.PI / 2 }); else if (v < 0.75) f.cyl(0.05, 0.02, 0.3, x, y, z, 0x3d5a2f, { seg: 8 }); else f.box(0.22, 0.16, 0.16, x, y, z, [0xb63a34, 0x24457f, 0xd9a02e][Math.floor(r() * 3)]);
    if (r() < 0.7) f.box(0.13, 0.08, 0.01, x + 0.1, y, z + 0.28, 0xffffff, { pitch: -0.3 });
  }
  // the bells on their rack, the carved bench, the two bicycles, the grill
  for (const x of [-2.4, 2.4]) f.box(0.1, 2.3, 0.1, x - 6.6, 0, -0.4, PLANK);
  f.box(5, 0.1, 0.1, -6.6, 2.2, -0.4, PLANK).box(5, 0.05, 0.4, -6.6, 0.45, -0.2, PLANK);
  for (let i = 0; i < 6; i++) { const x = -8.6 + i * 0.8, s = 0.8 + (i % 3) * 0.16; f.put(new THREE.TorusGeometry(0.17 * s, 0.045, 5, 14).scale(1, 1.5, 1), 0x3c2618, x, 1.92, -0.4); f.put(new THREE.SphereGeometry(0.17 * s, 12, 8, 0, 7, 0, 1.9).scale(1.1, 1.2, 0.85), 0x22211f, x, 1.4, -0.4); f.box(0.12, 0.06, 0.02, x, 1.6, -0.33, 0xc8202b); }
  for (let i = 0; i < 5; i++) f.cyl(0.19, 0.19, 0.1, -8 + i * 0.7, 0.5, -0.2, 0xe6b64a, { seg: 14 });
  [0x1f6fd0, 0xe8701e].forEach((hex, i) => { const b = f.at(4.8 + i * 1.5, 0.3, 0.5); for (const z of [-0.5, 0.5]) b.put(new THREE.TorusGeometry(0.32, 0.025, 5, 18).rotateY(Math.PI / 2), 0x17181a, 0, 0.34, z); b.rod([0, 0.34, -0.5], [0, 0.75, -0.2], 0.022, hex).rod([0, 0.75, -0.2], [0, 0.78, 0.35], 0.025, hex).rod([0, 0.34, 0.5], [0, 0.95, 0.32], 0.022, hex).rod([0, 0.3, -0.05], [0, 0.78, 0.35], 0.03, hex).rod([-0.26, 0.98, 0.3], [0.26, 0.98, 0.3], 0.015, 0x17181a).box(0.12, 0.05, 0.24, 0, 0.86, -0.24, 0x17181a); });
  f.sign(6, 0.7, 0, 2.45, -1.2, { text: 'GABENTEMPEL', sub: 'Anschauen gratis, anfassen nur mit Kranz', bg: '#5a3a2a', fg: '#f3e3c4' }, { glow: 0.4 });
  f.sign(2, 0.7, -4.2, 2.45, -1.2, NETNODE_BOARD, { glow: 0.4 }).sign(2, 0.7, 4.2, 2.45, -1.2, KRAFTWERK_BOARD, { glow: 0.4 });
  f.solid(7, 1.2, 2.2, 0, -0.7).solid(5, 2.3, 0.6, -6.6, -0.3);
}

/** A bull on a halter: `f` stands under his chest, he looks to +z */
function muni(f) {
  const loft = (rows, seg = 12) => { const pos = []; const p = (j, i) => { const [z, y, rx, ry] = rows[j], a = i / seg * Math.PI * 2; return [Math.cos(a) * rx, y + Math.sin(a) * ry, z]; }; for (let j = 1; j < rows.length; j++) for (let i = 0; i < seg; i++) { const a = p(j - 1, i), b = p(j, i), c = p(j, i + 1), d = p(j - 1, i + 1); pos.push(...a, ...c, ...b, ...a, ...d, ...c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; };
  const HIDE = (x, y, z) => (y < 0.75 ? 0x5e4430 : z > 0.7 ? 0x3d2b20 : y > 1.35 ? 0x6b4d36 : 0x553c2b);
  const body = loft([[-1.12, 1.12, 0.02, 0.05], [-1.08, 1.12, 0.22, 0.28], [-0.85, 1.12, 0.33, 0.4], [-0.4, 1.06, 0.4, 0.45], [0.1, 1.05, 0.41, 0.47], [0.5, 1.12, 0.36, 0.52], [0.8, 1.24, 0.28, 0.46], [1.05, 1.36, 0.2, 0.33], [1.22, 1.42, 0.15, 0.22], [1.25, 1.42, 0.01, 0.02]]);
  f.put(body, 0, 0, 0, 0, { gradient: HIDE });
  const head = loft([[-0.12, 0, 0.02, 0.02], [-0.08, 0, 0.15, 0.15], [0.05, 0.01, 0.17, 0.18], [0.2, -0.02, 0.14, 0.15], [0.36, -0.05, 0.1, 0.11], [0.46, -0.06, 0.11, 0.1], [0.5, -0.06, 0.02, 0.02]]);
  f.put(head, 0, 0, 1.42, 1.24, { pitch: 0.55, gradient: (x, y, z) => (z > 0.45 ? 0x1f1a18 : z > 0.33 ? 0xe2d8c8 : 0x3d2b20) });
  for (const s of [-1, 1]) {
    f.rod([s * 0.12, 1.55, 1.2], [s * 0.3, 1.62, 1.22], 0.03, 0xe8e0cf).rod([s * 0.3, 1.62, 1.22], [s * 0.34, 1.76, 1.26], 0.02, 0x2a2522);
    f.put(new THREE.SphereGeometry(0.09, 8, 6).scale(1.5, 0.6, 0.4), 0x4a3526, s * 0.24, 1.48, 1.14); f.box(0.05, 0.06, 0.01, s * 0.28, 1.4, 1.17, 0xf2c200);
    f.ball(0.022, s * 0.145, 1.44, 1.36, 0x0d0b0a, { seg: 7, rings: 5 });
    for (const [z, y] of [[0.62, 0.95], [-0.82, 1.0]]) { f.rod([s * 0.2, y, z], [s * 0.19, 0.48, z + (z > 0 ? 0.02 : 0.08)], 0.105, 0x553c2b, { seg: 9 }).rod([s * 0.19, 0.5, z + (z > 0 ? 0.02 : 0.08)], [s * 0.19, 0.08, z], 0.06, 0x4a3526, { seg: 8 }).cyl(0.085, 0.065, 0.1, s * 0.19, 0, z + 0.02, 0x1c1917, { seg: 9 }); }
  }
  f.rod([0, 1.42, -1.08], [0, 0.72, -1.22], 0.025, 0x4a3526).ball(0.07, 0, 0.62, -1.23, 0x2a1f18);
  // the wreath of flowers, the bell and the red halter
  for (let i = 0; i < 12; i++) f.ball(0.055, Math.cos(i * 0.52) * 0.27, 1.3 + Math.sin(i * 0.52) * 0.38, 0.93, [0xd8232a, 0xf4f4f0, 0x4f8a3c, 0xe9b43a][i % 4], { seg: 6, rings: 4 });
  f.put(new THREE.SphereGeometry(0.14, 12, 8, 0, 7, 0, 1.9).scale(1, 1.2, 0.8), 0xb28a35, 0, 0.82, 1.0);
  f.put(new THREE.TorusGeometry(0.15, 0.014, 5, 14), 0xc8202b, 0, 1.29, 1.46, { pitch: 0.55 }).rod([0.12, 1.22, 1.55], [0.86, 0.98, 1.25], 0.012, 0xc8202b);
  f.person(1.0, 1.1, 0.1, { kind: 'evCap', pose: 'stand', jacket: 0x7d9cc4, pants: 0x1c1e23, accent: 0x5a3a2a, y: 0, keep: true });
  f.sign(1.1, 0.5, 1.5, 0.5, 0.6, { text: 'MUNI «FERDINAND»', sub: '1. Preis · 940 kg · Futter selber', bg: '#f3e3c4', fg: '#5a3a2a' }, { yaw: 0.6, both: true, glow: 0.1 }).box(0.04, 0.3, 0.04, 1.5, 0, 0.6, RAW);
  f.solid(1, 1.7, 2.7, 0, 0.1);
}

/** An alphorn player: the horn from the mouth down to its bell on the grass */
function alphorn(f) {
  f.person(0, 0, 0, { kind: 'schwHorn', pose: 'drink', accent: 0xe5cf8a, keep: true, jacket: 0x1b1c1f, pants: 0x2f3d57 });
  f.rod([0, 1.5, 0.2], [0, 0.95, 1.3], 0.018, 0xd2a566, { seg: 7 }).rod([0, 0.95, 1.3], [0, 0.32, 2.7], 0.03, 0xd2a566, { seg: 8 }).rod([0, 0.32, 2.7], [0, 0.14, 3.12], 0.045, 0xd2a566, { seg: 8 });
  f.put(new THREE.CylinderGeometry(0.13, 0.05, 0.42, 12).translate(0, 0.21, 0), 0xd2a566, 0, 0.12, 3.1, { pitch: 0.9 }).put(new THREE.CylinderGeometry(0.115, 0.115, 0.02, 12), 0x5a3a22, 0, 0.385, 3.44, { pitch: 0.9 });
  f.ball(0.035, 0.06, 0.4, 3.24, 0xd8232a, { seg: 6, rings: 4 }).ball(0.03, -0.05, 0.42, 3.26, 0xf4f4f0, { seg: 6, rings: 4 });
}

// --- The feast -----------------------------------------------------------------------------------------------------------------------------
function arena(set, f, on) {
  rings4(set);
  // straw bales with flowers between the rings, the two with the rakes on them
  for (const [x, z, yaw] of [[-0.55, 0.1, 0], [0.6, -0.1, 0.2], [0, 0.75, 1.5]]) f.box(1, 0.42, 0.5, x, 0, z, 0xd9b45a, { yaw }).solid(1, 0.42, 0.5, x, z, { yaw });
  for (let i = 0; i < 9; i++) f.ball(0.11, -0.9 + (i % 5) * 0.4, 0.52, 0.12 - (i >> 2) * 0.12, [0xd6447e, 0xf08ab0, 0x4f8a3c][i % 3], { seg: 6, rings: 4 });
  fountain(f.at(13.9, 0.4));
  judges(f.at(-13.2, -13.4, 0.75), 0); judges(f.at(13, -13.2, -0.75), 1); judges(f.at(12.2, 13.2, -2.4), 2); judges(f.at(-13.2, 13.4, 2.4), 3);
  // posts with the red rope before the benches
  const rope = (line, gap) => { const n = Math.round(Math.hypot(line[2] - line[0], line[3] - line[1]) / 2.5); for (let i = 0; i <= n; i++) { const p = [lerp(line[0], line[2], i / n), lerp(line[1], line[3], i / n)], q = [lerp(line[0], line[2], (i + 1) / n), lerp(line[1], line[3], (i + 1) / n)]; const a = f.at(...p); a.box(0.08, 1, 0.08, 0, 0, 0, RAW); if (i < n && i !== gap) { const b = f.at(...q), [x1, z1] = [q[0] - p[0], q[1] - p[1]]; a.rod([0, 0.95, 0], [x1, 0.95 + b.y - a.y, z1], 0.012, 0xc8443a).rod([0, 0.5, 0], [x1, 0.5 + b.y - a.y, z1], 0.012, 0xc8443a); } } };
  rope([-11, -15.4, 11, -15.4], 4); rope([-10.5, 15.4, 10, 15.4], 4); rope([-15.3, -11, -15.3, 11], 4); rope([15.9, -10.5, 15.9, -2], 1); rope([15.9, 3, 15.9, 10.5], 1);
  const crowd = on ? 1 : 0;
  // the benches: four rows in the south and the north, two in the west, one before the stand
  for (let i = 0; i < 4; i++) { bench(f.at(0.5, -16.4 - i * 1.05, 0), 23, crowd * (0.62 - i * 0.07)); bench(f.at(0, 16.4 + i * 1.05, Math.PI), 22, crowd * (0.62 - i * 0.07)); }
  for (let i = 0; i < 2; i++) for (const z of [-6.2, 6.8]) bench(f.at(16.9 + i * 1.05, z, -Math.PI / 2), 7.6, crowd * 0.6);
  bench(f.at(-16.3, 0, Math.PI / 2), 32, crowd * 0.5);
  // the sponsors' cloths: none at the sawdust itself, but over the heads behind the benches and along the stand's back
  const cloth = (g, w, y, art) => { for (const x of [-w / 2, w / 2]) g.cyl(0.045, 0.045, y + 0.5, x, 0, 0, LOG, { seg: 7 }); g.sign(w, 0.9, 0, y, 0.06, art, { glow: 0.12, both: true }); };
  cloth(f.at(6, -20.4, 0), 5.4, 3.7, NETNODE_LONG); cloth(f.at(12, -20.4, 0), 5.4, 3.7, KRAFTWERK_LONG);
  [KRAFTWERK_LONG, SCHLUSSGANG_LONG, NETNODE_LONG].forEach((art, i) => cloth(f.at(-6.4 + i * 6.4, 20.7, Math.PI), 5.6, 3.7, art));
  [[-11.4, NETNODE_FLAG], [-1.9, KRAFTWERK_FLAG], [0.4, SCHLUSSGANG_FLAG], [2.7, NETNODE_FLAG], [11.4, SCHLUSSGANG_FLAG]].forEach(([z, art]) => flag(f.at(18.7, z, -Math.PI / 2), art, { pole: 4.6, w: 1, h: 3.4, banner: true }));
  // the timber stand along the road, its handrail of laths
  const s = f.at(-18, 0, Math.PI / 2);
  for (let i = 0; i < 6; i++) {
    const y = 0.3 + i * 0.34, z = -i * 0.8;
    s.box(34, 0.05, 0.42, 0, y + 0.4, z - 0.1, PLANK).box(34, 0.05, 0.36, 0, y - 0.05, z + 0.3, RAW);
    for (let x = -17; x <= 17; x += 3.4) s.box(0.1, y + 0.4, 0.1, x, 0, z - 0.1, LOG);
    for (let x = -16.6; x < 16.7; x += 0.62) if (on && set.rand() < 0.62) { const v = set.rand(); s.person(x, z - 0.14, (v - 0.5) * 0.4, { kind: KIND(set), pose: v < 0.84 ? 'bench' : v < 0.92 ? 'clap' : 'cheer', y: y - (v < 0.84 ? 0.02 : -0.0), jump: v > 0.92 ? 0.05 : 0, beat: 5 }); }
  }
  for (const y of [0.55, 1.05]) s.box(34, 0.09, 0.04, 0, 2.35 + y, -4.4, PLANK);
  for (let x = -17; x <= 17; x += 3.4) { s.box(0.09, 3.5, 0.09, x, 0, -4.4, LOG).rod([x, 0.2, 0.2], [x, 2.3, -4.3], 0.05, RAW); }
  [NETNODE_LONG, SCHLUSSGANG_LONG, KRAFTWERK_LONG, NETNODE_LONG, SCHLUSSGANG_LONG].forEach((art, i) => { const x = -13.4 + i * 6.7; for (const q of [-3.2, 3.2]) s.box(0.08, 4.65, 0.08, x + q, 0, -4.45, LOG); s.sign(6.3, 0.9, x, 4.15, -4.36, art, { glow: 0.12, both: true }); });
  s.solid(34, 2.6, 5, 0, -2.1);
  // the clubs' gazebos behind the benches, the boxes of the loudspeakers
  [[-9, 0x9da3a6, 'SK Klosters'], [-3, 0xf1f0ea, 'SK Wiesen'], [3, 0xf1f0ea, null], [9, BLUE, null]].forEach(([x, hex, t]) => gazebo(f.at(x, 22.4), hex, { art: t ? { text: t, bg: '#f1f0ea', fg: '#24457f' } : CRAFT_BEER_BAND }));
  [[-9, 0x22304f, 'SK Filisur'], [-3, 0x2f6b4a, 'SK Bergün'], [3, 0x22304f, null], [9, 0x2f6b4a, 'SK Thusis']].forEach(([x, hex, t]) => gazebo(f.at(x, -21.9), hex, { art: t ? { text: t, bg: '#f1f0ea', fg: '#22304f' } : null }));
  for (const [x, z, a] of [[-15.4, -15.2, 0.8], [15, -15, -0.8], [14.8, 15.4, -2.3], [-15.4, 15.6, 2.3]]) { const b = f.at(x, z, a); for (let i = 0; i < 3; i++) b.rod([0, 1.5, 0], [Math.sin(i * 2.1) * 0.5, 0, Math.cos(i * 2.1) * 0.5], 0.02, 0x17181a); b.box(0.42, 0.7, 0.36, 0, 1.6, 0, 0x202327).solid(0.5, 2.2, 0.5, 0, 0); }
  // the lorries: the speaker's and the reckoning office on the blue one's open bed
  truck(f.at(-14.6, -26.2, Math.PI), { l: 12, h: 3.9, hex: 0xf4f5f5, art: { text: 'Rüttimann Rutscht AG', sub: 'Umzüge, Zügelete, Heuballen', bg: '#f4f5f5', fg: '#24457f' } });
  const L = f.at(-1.4, -26.2, 0);
  L.box(8.8, 0.25, 2.5, -1, 0.95, 0, 0x2a2d31).box(1.9, 1.9, 2.4, 4.6, 0.6, 0, BLUE).box(0.06, 0.8, 2, 5.56, 1.5, 0, 0x20262c);
  for (const x of [-4.4, -3.2, 3.6]) for (const q of [-1, 1]) L.put(new THREE.CylinderGeometry(0.48, 0.48, 0.3, 14).rotateX(Math.PI / 2), 0x17181a, x, 0.48, q * 1.08);
  for (const x of [-5.3, -1, 3.3]) for (const q of [-1.2, 1.2]) L.box(0.06, 2.3, 0.06, x, 1.2, q, 0xb9bec2);
  L.face([[-5.4, 3.5, 1.3], [3.4, 3.5, 1.3], [3.4, 3.7, 0], [-5.4, 3.7, 0]], 0xf4f5f5).face([[-5.4, 3.7, 0], [3.4, 3.7, 0], [3.4, 3.5, -1.3], [-5.4, 3.5, -1.3]], 0xf4f5f5).face([[-5.4, 1.2, -1.25], [3.4, 1.2, -1.25], [3.4, 3.5, -1.25], [-5.4, 3.5, -1.25]], 0xe9ebec);
  L.box(5, 0.05, 0.6, -1, 1.95, 0.3, 0xd29a45); for (let i = 0; i < 4; i++) L.box(0.34, 0.24, 0.02, -2.8 + i * 1.2, 2, 0.2, 0x2a2e33, { pitch: -0.2 });
  L.sign(4.4, 0.6, -1, 3.05, 1.3, { text: 'SPEAKER & RECHNUNGSBÜRO', bg: '#1f3fa8', fg: '#fff' }, { glow: 0.2 }).sign(2.6, 2, -6.2, 2.1, 1.0, board, { yaw: -0.3, glow: 0.3 });
  // the sport's own paper has the best place: over the speaker and over the ranking
  for (const x of [-4, 2]) L.box(0.07, 0.95, 0.07, x, 3.6, 0.9, 0xb9bec2);
  L.sign(6.6, 0.95, -1, 4.12, 0.96, SCHLUSSGANG_LONG, { glow: 0.2, both: true }).sign(2.6, 0.84, -6.2, 3.56, 1.0, SCHLUSSGANG_BOARD, { yaw: -0.3, glow: 0.2 });
  L.solid(11, 3.5, 2.6, 0, 0);
  if (on) { for (let i = 0; i < 4; i++) L.person(-2.7 + i * 1.2, -0.35, 0, { kind: 'schwRef', accent: 0xf2c200, pose: i === 1 ? 'wave' : 'stand', y: 1.2, keep: true }); }
  // the box of fresh sawdust, a milk can, the bins
  const b = f.at(12.4, 22.4, 0.3); b.box(2, 0.8, 1.4, 0, 0, 0, RAW).box(1.8, 0.1, 1.2, 0, 0.78, 0, 0xe3bd84).solid(2, 0.9, 1.4, 0, 0); f.at(15, 3.2).cyl(0.17, 0.15, 0.5, 0, 0, 0, 0xb9bec2).cyl(0.09, 0.1, 0.12, 0, 0.5, 0, 0xb9bec2);
  for (const [x, z] of [[-12.4, 17], [12, 18], [-12.6, -17], [13, -18.5], [-1, 24.4], [-14.5, 38]]) f.at(x, z).cyl(0.29, 0.29, 0.45, 0, 0, 0, 0xf2c200, { seg: 12 }).cyl(0.29, 0.29, 0.45, 0, 0.45, 0, BLUE, { seg: 12 }).solid(0.6, 0.9, 0.6, 0, 0);
  // orange netting towards the stream
  fence(set, [f.world(18.6, -22), f.world(20.4, -14), f.world(20.6, -9)], { h: 0.95, screen: 0xf07a1e, solid: false });
  if (!on) return;
  // the judges on the sawdust, those with the rakes, wrestlers who wait and wash
  RINGS.forEach((r, k) => { const a = k ? 0.6 + k * 1.9 : 2.4, d = k ? 3.6 : RING_R + 0.95, x = r.fx + Math.sin(a) * d, z = r.fz + Math.cos(a) * d; const q = f.at(x, z, a + Math.PI); q.person(0, 0, 0, { kind: 'schwRef', accent: 0xf2c200, pose: 'stand', y: k ? ringTop(k) - q.y : 0, keep: true }); });
  for (const [x, a] of [[-0.55, 0.4], [0.62, -2.6]]) { f.person(x, 0.1, a, { kind: 'evCap', pose: 'bench', y: -0.02, keep: true, jacket: 0x7d9cc4 }); f.rod([x + 0.3, 0, 0.5], [x + 0.35, 1.7, 0.2], 0.014, RAW).box(0.5, 0.05, 0.04, x + 0.3, 0.02, 0.5, RAW); }
  const wrestler = (x, z, yaw, pose, o = {}) => f.person(x, z, yaw, { kind: 'schwSenn', pose, jacket: [0x7d9cc4, 0xf1f1ee, 0x5f7f86][Math.floor(set.rand() * 3)], accent: 0xc4b08c, ...o });
  wrestler(12.9, 1, Math.PI / 2, 'drink'); wrestler(12.8, -0.4, Math.PI / 2, 'stand'); wrestler(11.9, 3.3, 2, 'stand'); wrestler(-1.2, 13.6, Math.PI, 'stand'); wrestler(0.1, 13.9, Math.PI, 'clap'); wrestler(2, -14, 0, 'stand'); wrestler(1, -14.3, 0, 'drink');
  standing(f.at(0, 24.6, Math.PI), 16, 22, 2.4, { kind: 'evCap', poses: ['stand', 'drink', 'stand'], turn: 1 });
  standing(f.at(0, -24, 0), 9, 20, 1.6, { kind: 'summer', poses: ['stand', 'drink'], turn: 1 });
  standing(f.at(18.6, 0.4, -Math.PI / 2), 9, 4, 2, { kind: 'evSunHat', poses: ['stand', 'wave'], turn: 0.6 });
}
const lerp = (a, b, k) => a + (b - a) * k;

function economy(set, f, on) {
  // the rows of beer tables, the blue gazebos of the brewery, the grills under one of them
  for (const z of [32.5, 35.1, 37.7]) for (const x of [-1.2, -4.2]) beerTable(f.at(x, z), { n: on ? 2 + Math.floor(set.rand() * 4) : 0, kind: KIND(set) });
  for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) beerTable(f.at(-3.9 - i * 2.6, 43 + k * 3, Math.PI / 2), { n: on && set.rand() < 0.8 ? 1 + Math.floor(set.rand() * 5) : 0, kind: KIND(set) });
  const blue = (x, z) => { const g = f.at(x, z, 0); gazebo(g, BLUE, { art: CRAFT_BEER_BAND }); return g; };
  const counter = (g, yaw, t, bg) => { const c = g.at(0, 0, yaw); c.box(2.6, 0.95, 0.6, 0, 0, 1.0, BLUE).box(2.7, 0.05, 0.7, 0, 0.95, 1.0, 0xd8dadb).sign(2.4, 0.42, 0, 0.5, 1.32, { text: t, bg, fg: '#fff' }).solid(2.7, 1, 0.7, 0, 1.0); if (on) { c.person(-0.5, 0.2, 0, { kind: 'evCap', pose: 'stand', jacket: 0x24457f, accent: 0xc8202b, keep: true }); c.person(0.6, 0.1, 0.2, { kind: 'summer', pose: 'drink', jacket: 0x24457f }); c.person(0.2 + set.rand(), 2.2, Math.PI, { kind: KIND(set) }); c.person(-0.9, 2.6, Math.PI, { kind: KIND(set) }); } return c; };
  craftBeerStand(f.at(1.9, 40, -Math.PI / 2), { on, kind: 'evCap', barrels: [[-1.4, 3.3], [1.5, 3.3]], board: null }); blue(-8.6, 36.4);
  if (on) f.at(0.2, 49).sound('festival-grill', 0, 1, 3.2, { level: 0.9, ref: 2.5, range: 25, hours: [9, 19.5] });
  const grill = blue(0.2, 49); counter(grill, -Math.PI / 2, 'Schwingerwurst 8.–', '#b3271f');
  { const g = grill.at(0, 3.2, -Math.PI / 2); g.box(1.8, 0.35, 0.8, 0, 0.6, 0, 0x8d9296).box(1.7, 0.03, 0.7, 0, 0.95, 0, 0x2a2a2a); for (const x of [-0.8, 0.8]) for (const z of [-0.3, 0.3]) g.box(0.05, 0.6, 0.05, x, 0, z, 0x8d9296); for (let i = 0; i < 11; i++) g.put(new THREE.CapsuleGeometry(0.024, 0.15, 3, 6).rotateX(Math.PI / 2), i % 3 ? 0xb5652f : 0xe3cfae, -0.75 + i * 0.15, 1.0, (i % 2) * 0.22 - 0.1); g.solid(1.8, 1, 0.8, 0, 0); if (on) g.person(0.2, -0.85, 0, { kind: 'evSunHat', pose: 'drink', jacket: 0x4f78a8, accent: 0x5a3a2a, keep: true }); }
  counter(blue(-19.6, 41.5), Math.PI / 2, 'Raclette', '#c9862a'); counter(blue(-19.6, 47.3), Math.PI / 2, 'Kafi Luz', '#5a3a22'); counter(blue(-19.6, 54), Math.PI / 2, 'Chäschüechli', '#c9862a'); blue(-15.6, 64);
  // green parasols of the cider, the white tents of the draw and the shirts
  for (const [x, z] of [[-6.6, 39.8], [-10, 34], [0.6, 57.5]]) { const p = f.at(x, z); p.cyl(0.025, 0.025, 2.5, 0, 0, 0, 0xdfe3e5, { seg: 6 }).cyl(1.5, 0.03, 0.45, 0, 2.2, 0, 0x2f8a4e, { seg: 8 }).cyl(0.28, 0.24, 0.1, 0, 0, 0, 0x9a9c98); p.sign(1.2, 0.24, 0, 2.28, 1.36, { text: 'Süssmost Suuri', bg: '#2f8a4e', fg: '#fff' }, { pitch: -0.9 }); }
  gazebo(f.at(-19.4, 29.5), 0xf4f5f3, { w: 3.6, art: { text: 'Tombola: jedes Los eine Niete', bg: '#f4f5f3', fg: '#b3271f' } }); gazebo(f.at(-19.4, 34.6), 0xf4f5f3, { w: 3.6, art: { text: 'Edelweiss-Hemden', bg: '#f4f5f3', fg: '#24457f' } });
  { const t = f.at(-19.2, 34.6, Math.PI / 2); t.box(3, 0.9, 0.7, 0, 0, 0.8, 0x8fb0d8); for (let i = 0; i < 8; i++) t.box(0.42, 0.55, 0.05, -1.5 + i * 0.43, 1.35, -0.6, [0x7d9cc4, 0xb63a34, 0x5f7f86][i % 3]); t.solid(3, 1, 0.8, 0, 0.8); if (on) t.person(0.4, 0, 0, { kind: 'summer', jacket: 0xb63a34 }); }
  truck(f.at(-20.2, 21.6, Math.PI / 2), { l: 6, h: 2.9, w: 2.3, cab: false, hex: 0xf4f5f5, art: { text: 'WC «Zum nassen Schwinger»', bg: '#f4f5f5', fg: '#5a3a2a' } });
  // the entrance: three flags on red feet, a green carpet, the letters
  [swiss, gr, davos].forEach((art, i) => { const p = f.at(-17.4 - i * 2.6, 71.5, Math.PI); p.box(0.9, 0.35, 0.9, 0, 0, 0, 0xb3322b).solid(0.9, 0.6, 0.9, 0, 0); flag(p, art, { pole: 7.6, w: 2, h: 2 }); });
  // the sponsors beside the letters and before the tables
  flag(f.at(-2.9, 69.6, 0), NETNODE_FLAG, { pole: 4.6, w: 1, h: 3.4, banner: true }); flag(f.at(-1.2, 69.6, 0), SCHLUSSGANG_FLAG, { pole: 4.6, w: 1, h: 3.4, banner: true }); flag(f.at(0.5, 69.6, 0), KRAFTWERK_FLAG, { pole: 4.6, w: 1, h: 3.4, banner: true });
  barriers(set, [f.world(-16.9, 56.2), f.world(-16.9, 63.8)], { banner: [NETNODE_BOARD, SCHLUSSGANG_BOARD, KRAFTWERK_BOARD], both: true });
  f.at(-14, 67.5).carpet(6, 2.4, 0x3f7f3a, { lift: 0.03 });
  const D = f.at(-8.4, 68.6, 0), bar = (x, y, w, h, roll = 0) => D.box(w, h, 0.32, x, y, 0, 0xd9b27a, { roll });
  bar(-4.2, 0, 0.28, 1.5).box(0.75, 0.26, 0.31, -3.85, 0, 0, 0xd9b27a).box(0.75, 0.26, 0.31, -3.85, 1.24, 0, 0xd9b27a); bar(-3.38, 0.16, 0.28, 1.18);
  bar(-2.5, 0, 0.28, 1.54, -0.26); bar(-1.7, 0, 0.28, 1.54, 0.26); bar(-2.1, 0.38, 0.6, 0.2);
  bar(-0.12, 0, 0.28, 1.54, 0.26); bar(0.12, 0, 0.28, 1.54, -0.26);
  bar(1.42, 0.12, 0.28, 1.26); bar(2.24, 0.12, 0.28, 1.26); bar(1.83, 0, 0.8, 0.26); bar(1.83, 1.24, 0.8, 0.26);
  bar(3.6, 0, 0.98, 0.26); bar(3.6, 0.62, 0.98, 0.26); bar(3.6, 1.24, 0.98, 0.26); bar(3.25, 0.75, 0.28, 0.6); bar(3.95, 0.14, 0.28, 0.6);
  D.solid(9, 1.5, 0.5, -0.4, 0);
  if (!on) return;
  // the alphorns and the thrower of the flag, the yodellers in their half circle
  for (let i = 0; i < 5; i++) alphorn(f.at(5.2 - i * 0.2, 25.8 + i * 1.15, -Math.PI / 2 - 0.1 + i * 0.05));
  const Y = f.at(-9.5, 63.4, 0);
  for (let i = 0; i < 12; i++) { const a = -1.25 + i * 0.227, r = 2.6 + (i % 2) * 0.75; Y.person(Math.sin(a) * r, -Math.cos(a) * r + 2.4, a * -0.9, { kind: 'schwYodel', accent: 0xc8202b, pose: i % 5 === 2 ? 'wave' : 'stand', keep: i % 2 === 0, sway: 0.07, beat: 1.6 }); }
  standing(f.at(-13, 38.5), 26, 7, 22, { kind: 'evCap', poses: ['stand', 'drink', 'stand'], turn: 3 });
  standing(f.at(-15.5, 60, 0), 14, 6, 9, { kind: 'summer', poses: ['stand', 'drink', 'wave'], turn: 3 });
}

/** The flag thrown up, spinning, and caught again: one small mesh of its own */
function flagThrower(set, f) {
  f.person(0, 0, 0, { kind: 'schwYodel', accent: 0xc8202b, pose: 'wave', keep: true });
  const g = new THREE.PlaneGeometry(1.2, 1.2, 10, 10).toNonIndexed(), p = g.attributes.position, c = new Float32Array(p.count * 3), red = new THREE.Color(0xd8232a), white = new THREE.Color(0xffffff);
  for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, k = (Math.abs(x) < 0.12 && Math.abs(y) < 0.36) || (Math.abs(y) < 0.12 && Math.abs(x) < 0.36) ? white : red; for (let j = 0; j < 3; j++) k.toArray(c, (i + j) * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.translate(0.62, 0, 0);
  const m = new THREE.MeshStandardNodeMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), mesh = new THREE.Mesh(g, m), [wx, wz] = f.world(-0.34, 0.14);
  mesh.name = 'Thrown flag'; mesh.castShadow = true; mesh.rotation.order = 'YXZ'; mesh.position.set(wx, f.y + 1.9, wz);
  g.computeBoundingSphere(); g.boundingSphere.center.set(wx, f.y + 3, wz); g.boundingSphere.radius = 5; mesh.frustumCulled = false;
  set.group.add(mesh); set.disposals.push(() => m.dispose());
  let t = 0;
  set.updates.push((dt) => {
    if (!mesh.visible) return;
    t = (t + dt) % 7;
    const fly = t < 1.9 ? t / 1.9 : -1; // (up and down in 1.9 s, the rest swung over the head)
    mesh.position.y = f.y + 1.95 + (fly >= 0 ? 4 * 4.4 * fly * (1 - fly) : 0);
    mesh.rotation.set(fly >= 0 ? Math.PI / 2 - fly * 0.5 : Math.PI / 2 - 0.45 * Math.sin((t - 1.9) * 1.232) ** 2, f.yaw + (fly >= 0 ? fly * Math.PI * 6 : (t - 1.9) * 2.464), 0);
  });
}

function marquee(set, on) {
  // on the car park east of the Walserhuus, leaving the road free
  const f = set.at(1836.5, 8306.5, 1.742);
  tent(f, { w: 13, l: 34, eave: 2.9, ridge: 5.2, floor: null, glow: 0.3, bay: 4.25, windows: true, doors: [{ side: 'front', at: 0, w: 4, h: 2.5 }, { side: 'left', at: -6, w: 3.4, h: 2.4 }, { side: 'left', at: 9, w: 3.4, h: 2.4 }] });
  const st = f.at(0, -14, 0); stage(st, { w: 8, d: 4, deck: 0.6, h: 3.9, screen: null }); st.sign(7.6, 2.6, 0, 2.2, -1.8, valley, { glow: 0.5 });
  prizes(f.at(-5.2, 4, Math.PI / 2));
  const from = set.crowd.length;
  for (let i = 0; i < 5; i++) for (const x of [-0.6, 3]) beerTable(f.at(x, -8 + i * 3.3 + (x > 0 ? 1 : 0), x > 0 ? 0 : 0), { n: on ? 1 + Math.floor(set.rand() * 4) : 0, kind: KIND(set), glow: 0.2 });
  if (on) {
    st.sound('festival-accordion', 0, 2, 0.5, { level: 0.26, ref: 9, range: 120, hours: [10, 23] }); f.sound('festival-tent', 0, 2, 0, { level: 0.2, ref: 9, range: 60, hours: [10, 23] });
    // the ländler band: two accordions, a clarinet, a double bass
    for (let i = 0; i < 4; i++) st.person(-2.4 + i * 1.5, 0.2, 0, { kind: 'schwYodel', accent: 0xc8202b, jacket: i % 2 ? 0x7a1f2b : 0x2f4f93, pose: i < 3 ? 'clap' : 'drink', y: 0.6, sway: 0.09, beat: 5.4, keep: true });
    for (const x of [-2.4, -0.9]) st.box(0.4, 0.36, 0.22, x, 1.6, 0.52, 0x8c1f24).box(0.12, 0.34, 0.24, x, 1.61, 0.52, 0xf4f4f0);
    st.rod([0.6, 1.75, 0.5], [0.6, 1.3, 0.66], 0.02, 0x17181a).box(0.55, 1.1, 0.25, 2.5, 0.62, 0.5, 0x8a4a22).rod([2.5, 1.7, 0.5], [2.5, 2.35, 0.42], 0.03, 0x3c2618);
    for (let i = 0; i < 4; i++) f.person(-3.3, -1 + i * 2.6, -Math.PI / 2, { kind: KIND(set), pose: i % 2 ? 'wave' : 'stand' });
    for (const p of set.crowd.slice(from)) { p.lit = true; p.hours = [9, 23]; }
  }
}

const CLOSED = { key: 'closed', ppm: 90, draw(g, w, h) { g.fillStyle = '#f4f5f3'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8232a'; g.beginPath(); g.arc(w * 0.17, h * 0.5, h * 0.36, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(w * 0.17, h * 0.5, h * 0.23, 0, 7); g.fill(); g.fillStyle = '#17181b'; g.textAlign = 'left'; g.font = `800 ${h * 0.24}px ${H}`; g.fillText('Sertig Schwinget', w * 0.33, h * 0.3, w * 0.64); g.font = `600 ${h * 0.18}px ${H}`; g.fillText('Zufahrt nur für Bus und Helfer', w * 0.33, h * 0.56, w * 0.64); g.fillText('Shuttle ab Frauenkirch', w * 0.33, h * 0.78, w * 0.64); } };
const SHUTTLE = { key: 'shuttle', ppm: 90, draw(g, w, h) { g.fillStyle = '#f7c600'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.font = `900 ${h * 0.27}px ${H}`; g.fillText('SHUTTLE', w / 2, h * 0.24, w * 0.9); g.font = `700 ${h * 0.15}px ${H}`; g.fillText('Sertig Schwinget', w / 2, h * 0.52, w * 0.9); g.fillText('alle 30 Minuten', w / 2, h * 0.7, w * 0.9); g.fillText('oder zu Fuss: 2 Std.', w / 2, h * 0.87, w * 0.9); } };
function signs(set, on) {
  const stop = (x, z, yaw, n) => { const f = set.at(x, z, yaw); f.cyl(0.04, 0.04, 2.7, 0, 0, 0, 0x9aa0a4, { seg: 8 }).sign(1.1, 1, 0, 2.3, 0.05, SHUTTLE, { both: true, glow: 0.2 }).solid(0.3, 2.6, 0.3, 0, 0); for (let i = 0; on && i < n; i++) f.person(-0.9 - i * 0.75, -0.3 + (i % 2) * 0.5, 0.2, { kind: KIND(set), pose: i % 3 === 1 ? 'drink' : 'stand' }); };
  stop(...SHUTTLES[0], 6); stop(...SHUTTLES[1], 4);
  // where the road is closed: a trestle on its edge, a man of the fire brigade beside it
  const f = set.at(...BARRIER);
  f.box(2.2, 0.2, 0.05, 0, 0.85, 0, 0xf4f5f3); for (let i = 0; i < 4; i++) f.box(0.28, 0.21, 0.06, -0.8 + i * 0.55, 0.845, 0, 0xd8232a); for (const x of [-0.9, 0.9]) f.rod([x, 1, 0], [x, 0, 0.35], 0.025, 0xb9bec2).rod([x, 1, 0], [x, 0, -0.35], 0.025, 0xb9bec2);
  f.cyl(0.03, 0.03, 2.2, 1.6, 0, 0, 0x9aa0a4, { seg: 8 }).sign(2, 0.9, 1.6, 2.1, 0.05, CLOSED, { both: true, glow: 0.2 }).solid(2.2, 1, 0.4, 0, 0);
  if (on) f.person(2.9, 0.4, 0.2, { kind: 'schwRef', jacket: 0xf07a1e, accent: 0xf07a1e, pose: 'wave', keep: true });
}
/** x, z, yaw of the shuttle's signs (Frauenkirch, the car park at the Walserhuus) and of the trestle at the closed road */
export const SHUTTLES = [[-2067, 3003, -Math.PI / 2], [1822.5, 8330, -Math.PI / 2 - 0.2]];
export const BARRIER = [-9.4, 4353, Math.PI];

// --- The pairs in the rings -----------------------------------------------------------------------------------------------------------------
const NEAR = 75, LOOKS = [[0x7d9cc4, 0xc4b08c, 0x1c1e23], [0xf1f1ee, 0xcdbb97, 0xe9e8e3], [0xf1f1ee, 0x5a3a2a, 0xe9e8e3], [0x5f7f86, 0xc4b08c, 0x23262b], [0x8a96a8, 0x4d3223, 0x17181c], [0xf1f1ee, 0xc4b08c, 0xe9e8e3], [0x2f7f6c, 0xc4b08c, 0x1c1e23], [0xf1f1ee, 0x6a4630, 0xe9e8e3]];
let crowd = null; // (made once and kept: in the set's group only while it stands, or its geometry went with the rest)
function wrestlers(set) {
  crowd ??= new DressedCrowd(set.group, 8, { outfit: 'schwCrowd' });
  crowd.mesh.removeFromParent();
  const pairs = RINGS.map((r, k) => ({ k, r, play: ringPair({ x: r.x, y: ringTop(k), z: r.z, yaw: k * 1.7 }, set.rand), figures: [0, 1].map(() => new Poser({ scale: 0.98 + set.rand() * 0.07 })), late: set.rand() * 0.1 }));
  set.updates.push((dt, ctx) => {
    const c = ctx.camera, hour = (ctx.minute ?? 720) / 60, there = hour >= 9 && hour < 18.5;
    crowd.begin();
    if (there && c) for (const p of pairs) {
      if (p.k === ringTaken.index) { boutTime[p.k] = ringTaken.time; continue; }
      const d = Math.hypot(c.x - p.r.x, c.z - p.r.z);
      if (d > 260) continue;
      // (far off they stand in their hold and are moved now and then)
      p.late += dt;
      if (d < NEAR || p.late > 0.12) { p.play.update(Math.min(0.12, p.late)); p.late = 0; p.play.motion.strike(...p.figures); boutTime[p.k] = p.play.time; }
      p.figures.forEach((f, i) => { const [jacket, second, pants] = LOOKS[p.k * 2 + i]; crowd.add(f.rig, { jacket, second, split: 0.985, pants, accent: second, bare: true }); });
    }
    crowd.end();
  });
}

export const schwinget = {
  id: 'schwinget',
  places: [{ x: PLACE.x, z: PLACE.z }, { x: 1836, z: 8306 }],
  build({ phase, winter = false }) {
    const set = new EventSet('Schwinget', { winter, seed: 41, atlas: 2048 }), on = phase === 'on', f = set.at(PLACE.x, PLACE.z, PLACE.yaw);
    set.hours = [8.5, 19.5]; set.murmur = 'festival-crowd';
    layRings();
    arena(set, f, on);
    economy(set, f, on);
    marquee(set, on);
    signs(set, on);
    muni(f.at(-1.8, 27, -0.5));
    if (on) { flagThrower(set, f.at(0.4, 28.6, -Math.PI / 2)); wrestlers(set); }
    dressThem(set, 0);
    return set.part({ shown: (v) => { up = v; if (on && v) set.group.add(crowd.mesh); else crowd?.mesh.removeFromParent(); }, dispose: () => { up = false; set.dispose(); } });
  },
  // From behind Clavadel up into the valley: the houses there are reached by the buses, whoever plays drives where they like
  closures: (phase) => (phase === 'on' ? [{ street: 'Sertigerstrasse', from: [-17, 4350], to: [1806, 8262], buses: true }] : []),
  clear: () => [[[1816, 8290], [1852, 8280], [1862, 8312], [1822, 8326]]]
};
