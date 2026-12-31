import * as THREE from 'three/webgpu';
import { PAINT, barriers, container, fence, flag, standing, truck, walk } from './event-kit.js';
import { surroundNode } from './surround-reflections.js';
import { PAINTS, heliGlass, heliParts, heliSkin, letterColour } from './heli-shapes.js';
import { QUALITY } from './quality.js';
import { DUTY, FACING, FIELD, MINE, NOSE, RINGS, lagoAt, toField } from './missions-data-heliport.js';

// js/event-wef-heliport.js
// The heliport on the meadow by the Davosersee during the WEF (js/event-wef.js puts it up; the mission wef-heliport is
// played on it): two towers of containers and boards, a way of aluminium mats between barriers, six rings sprayed on the
// groomed snow, a double fence all round. After films of January 2025 and 2026 seen from the slope above the lake road;
// nobody has published its measures, so the lengths come from things of a known size in the pictures (containers 6.06 m,
// a helicopter's hull 15.5 m): rings of 11 m, 32 m apart, the way 139 m long.

const { WHITE, WOOD, BLACK } = PAINT, RED = 0xd8392b, BOARD = 0xc79a5b, OCHRE = 0xd99a1c, FRAME = 0x23262a;
/** The way of mats: along t of the field's frame (js/missions-data-heliport.js) */
export const WAY = { l: 186, w: 5.4, yaw: Math.atan2(FIELD.ux, FIELD.uz) };
export const PADS = RINGS.map((p) => ({ n: p.n, ...lagoAt(p.t, p.s), yaw: NOSE, r: p.r }));
export const LAGO_FENCE = [[1254, -2141], [1249, -2118], [1262, -2064], [1395, -2064], [1494, -2128], [1494, -2232], [1452, -2246], [1396, -2240], [1352, -2214], [1314, -2188], [1294, -2160], [1262, -2143]];
export const APPROACH = { x: 1462, z: -2160 };

/** A line `w` m wide painted on the snow along [x, z] …, following the ground */
function paint(set, pts, w, hex, lift = 0.07, glow = 0) {
  const pos = [], f = set.at(pts[0][0], pts[0][1], 0), p = (x, z) => [x - f.x, set.ground(x, z) - f.y + lift, z - f.z];
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], L = Math.hypot(bx - ax, bz - az), nx = (bz - az) / L * w / 2, nz = -(bx - ax) / L * w / 2;
    const a = p(ax + nx, az + nz), b = p(bx + nx, bz + nz), c = p(bx - nx, bz - nz), d = p(ax - nx, az - nz);
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  f.put(g, hex, 0, 0, 0, { bucket: 'cloth', glow });
}
/** One standing on its place: its rotor at rest, chocks and covers on; `ready`: the crew in it, nothing covered */
export function standHelicopter(f, name, { ready = false } = {}) {
  const [kind, look] = PAINTS[name], P = heliParts(kind, look, { still: true, crew: ready });
  Object.assign(f.set.panes ||= {}, { glass: heliGlass(), ...(surroundNode() && { lacquer: heliSkin(true) }) });
  for (const geometry of P.glass) f.put(geometry, 0x22323d, 0, 0, 0, { bucket: 'glass' });
  if (P.reg) for (const q of P.reg.spots) f.sign(q.w, q.h, q.x, q.y, q.z, { text: P.reg.text, bg: `#${look.hull.toString(16).padStart(6, '0')}`, fg: letterColour(look.hull), weight: 700 }, { yaw: q.yaw, glow: 0 });
  if (!ready && !QUALITY.mobile) covered(f, P);
  for (const { geometry, hex, glow, gloss } of P.body) f.put(geometry, hex, 0, 0, 0, { glow, ...(gloss && f.set.panes.lacquer && { bucket: 'lacquer' }) });
  for (const { geometry, hex } of P.blades) f.put(geometry, hex, ...P.hub);
  for (const { geometry, hex } of P.tail) f.put(geometry, hex, ...P.tailHub);
  const { w, front, back } = P.size;
  f.solid(w, 3, front + 1, 0, (front - 1) / 2).solid(0.9, 4.5, -back - 1, 0, (back - 1) / 2);
}
/** What the ground crew puts on it: chocks before and behind the wheels, red covers with their streamers on the pitot tubes and the intakes */
function covered(f, P) {
  const { w } = P.size, red = 0xc8262b;
  for (const s of [-1, 1]) {
    for (const z of [-0.42, 0.42]) f.box(0.34, 0.16, 0.14, s * (w / 2 - 0.05), 0, -0.8 + z, 0xe9c21a);
    f.box(0.07, 0.07, 0.34, s * P.pitot[0], P.pitot[1] - 0.035, P.pitot[2], red).box(0.05, 0.42, 0.01, s * P.pitot[0], P.pitot[1] - 0.45, P.pitot[2] - 0.1, red);
    f.rod([s * (w / 2 + 0.3), 0.05, -1.8], [s * (w / 2 - 0.1), 0.95, -1.4], 0.012, 0xe8e6df);
  }
  f.box(0.05, 0.9, 0.01, 0.3, P.hub[1] - 1.6, P.hub[2] + 1.9, red);
}
/** The fuel bowser beside the way: a tank on a lorry, its reel and hose, the extinguisher */
function bowser(f) {
  f.box(1.9, 2, 2.3, 3.4, 0.6, 0, 0xf2f3f1).box(0.08, 0.85, 1.9, 4.36, 1.5, 0, 0x20262c).box(7.6, 0.28, 1.1, 0, 0.55, 0, 0x2a2d30).box(1.1, 0.7, 2.34, 3.6, 1.55, 0, 0x20262c).box(0.5, 0.2, 2.2, 4.3, 0.55, 0, 0x2a2d30);
  f.put(new THREE.CylinderGeometry(1.05, 1.05, 5.2, 20).rotateZ(Math.PI / 2).scale(1, 0.92, 1.05), 0xe9ebea, -0.6, 1.85, 0); for (const x of [-3.2, -0.6, 2]) f.put(new THREE.TorusGeometry(1.06, 0.035, 6, 24).rotateY(Math.PI / 2).scale(1, 0.92, 1.05), 0x9aa0a4, x, 1.85, 0);
  for (const x of [-2.6, -1.4, 3.2]) for (const s of [-1, 1]) f.put(new THREE.CylinderGeometry(0.46, 0.46, 0.3, 14).rotateX(Math.PI / 2), 0x17181a, x, 0.46, s * 0.98);
  f.put(new THREE.TorusGeometry(0.34, 0.09, 8, 18), 0x1d1f21, -2.9, 0.95, 1.2).cyl(0.09, 0.09, 0.5, -3.7, 0.1, 1.05, 0xc8161d);
  f.sign(2.4, 0.5, -0.6, 1.95, 1.14, { text: 'JET A-1', bg: '#e9ebea', fg: '#15181c', weight: 800 }, { glow: 0.2 });
  f.solid(8.6, 3, 2.4, 0.2, 0);
}
const socks = (f, h) => { f.cyl(0.05, 0.04, h, 0, 0, 0, 0xe9ebec, { seg: 8 }); for (let i = 0; i < 5; i++) f.put(new THREE.CylinderGeometry(0.2 - i * 0.022, 0.222 - i * 0.022, 0.42, 10, 1, true).rotateX(Math.PI / 2).rotateY(0.7).translate(Math.sin(0.7) * (0.25 + i * 0.4), -0.03 * i, Math.cos(0.7) * (0.25 + i * 0.4)), i % 2 ? 0xf4f4f2 : 0xe02c22, 0, h - 0.15, 0, { bucket: 'cloth' }); };
const lamp = (f, h = 8) => { f.cyl(0.09, 0.06, h, 0, 0, 0, 0x9aa0a4, { seg: 8 }).box(1.7, 0.08, 0.08, 0, h - 0.1, 0, 0x9aa0a4); for (const x of [-0.65, -0.2, 0.25, 0.7]) f.box(0.34, 0.26, 0.16, x, h, 0.05, BLACK).box(0.28, 0.2, 0.02, x, h + 0.03, 0.14, 0xfff2d6, { glow: 2.2 }); };
function stair(f, h, hex) { // up along +z
  const n = Math.round(h / 0.22);
  for (let i = 0; i < n; i++) f.box(0.85, 0.05, 0.28, 0, (i + 1) * h / n - 0.05, -h * 0.55 + i * h * 1.1 / n, 0x9aa0a4);
  for (const s of [-1, 1]) { f.rod([s * 0.45, 0, -h * 0.6], [s * 0.45, h, h * 0.55], 0.05, hex); f.rod([s * 0.45, 1, -h * 0.6], [s * 0.45, h + 1, h * 0.55], 0.03, hex); }
}

const sheet = { key: 'lago-sheet', ppm: 40, draw(g, W, H) { g.fillStyle = '#f3f5f6'; g.fillRect(0, 0, W, H); for (let i = 0; i < 3; i++) { const x = W * (i + 0.5) / 3; g.fillStyle = '#1f4fa8'; g.beginPath(); g.moveTo(x - H * 0.62, H * 0.62); g.lineTo(x - H * 0.36, H * 0.22); g.lineTo(x - H * 0.1, H * 0.62); g.fill(); g.fillStyle = '#f2b91d'; g.beginPath(); g.moveTo(x - H * 0.4, H * 0.62); g.lineTo(x - H * 0.18, H * 0.34); g.lineTo(x + 0.04 * H, H * 0.62); g.fill(); g.fillStyle = '#222b3a'; g.font = `700 ${H * 0.2}px Helvetica, Arial`; g.fillText('DAVOS LAGO', x + H * 0.62, H * 0.5); } } };
const permits = { key: 'lago-permits', ppm: 150, draw(g, W, H) { g.fillStyle = '#1b4f9c'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.font = `700 ${H * 0.13}px Helvetica, Arial`; g.fillText('Heliport', W / 2, H * 0.12); g.font = `500 ${H * 0.07}px Helvetica, Arial`; g.fillText('Zufahrt nur für', W / 2, H * 0.25); g.fillText('sehr Wichtige mit', W / 2, H * 0.34); [['AA', '#d3262b'], ['AAA', '#d3262b'], ['S', '#d3262b'], ['X', '#2f9a4a']].forEach(([t, c], i) => { const x = W * (0.28 + (i % 2) * 0.44), y = H * (0.56 + Math.floor(i / 2) * 0.26); g.fillStyle = c; g.fillRect(x - W * 0.17, y - H * 0.1, W * 0.34, H * 0.2); g.fillStyle = '#fff'; g.font = `800 ${H * 0.13}px Helvetica, Arial`; g.fillText(t, x, y); }); } };
const swiss = { key: 'nation-ch', ppm: 34, draw(g, W, H) { g.fillStyle = '#d8232a'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.fillRect(W / 2 - H * 0.09, H * 0.2, H * 0.18, H * 0.6); g.fillRect(W / 2 - H * 0.3, H * 0.41, H * 0.6, H * 0.18); } };

/** The main tower by the gate: white containers, an ochre one in a black frame on them, the look-out of raw boards */
function mainTower(f, on) {
  for (const z of [-1.24, 1.24]) container(f.at(0, z, 0, { level: true }), { hex: 0xecece8, windows: 0 });
  f.box(1.5, 2.1, 0.05, -1.4, 0.1, 2.49, 0x27333c, { glow: 0.4 }).box(1.5, 2.1, 0.05, 1.2, 0.1, 2.49, 0x27333c, { glow: 0.4 });
  if (!on) return;
  const y = 2.6;
  f.box(5.9, 2.5, 2.4, 0, y + 0.1, 0.5, OCHRE);
  for (const x of [-3, 3]) for (const z of [-0.75, 1.75]) f.box(0.16, 2.8, 0.16, x, y, z, FRAME);
  for (const h of [0, 2.65]) for (const z of [-0.75, 1.75]) f.box(6.2, 0.16, 0.16, 0, y + h, z, FRAME);
  for (const x of [-1.5, 1.5]) f.box(1.6, 1.2, 0.05, x, y + 1, 1.72, 0x9fc0cf, { glow: 0.9 }); f.box(0.05, 1.2, 1.4, 2.98, y + 1, 0.5, 0x9fc0cf, { glow: 0.9 });
  const Y = y + 2.8;
  f.box(6.4, 0.14, 4.6, 0, Y, 0, BOARD);
  for (const [w, d, x, z, rx, rz] of [[6.4, 0.06, 0, 2.35, 0.2, 0], [6.4, 0.06, 0, -2.35, -0.2, 0], [0.06, 4.6, 3.25, 0, 0, -0.2], [0.06, 4.6, -3.25, 0, 0, 0.2]]) { f.box(w, 1.1, d, x, Y + 0.1, z, BOARD, { pitch: rx, roll: rz }); f.box(w + 0.02, 0.05, d + 0.02, x + Math.sign(x) * 0.12, Y + 0.6, z + Math.sign(z) * 0.12, 0xa67c43); }
  for (const x of [-2.9, 0, 2.9]) for (const z of [-2, 2]) f.box(0.12, 2.5, 0.12, x, Y, z, BOARD);
  f.box(6.6, 0.12, 4.8, 0, Y + 2.5, 0, BOARD, { pitch: 0.05 }).box(6.4, 0.14, 4.6, 0, Y + 2.62, 0, 0xf2f5f8, { pitch: 0.05 });
  for (const x of [-3.2, 3.2]) for (const z of [-2.3, 2.3]) f.ball(0.11, x, Y + 2.85, z, 0xff2a1f, { glow: 2.2 });
  for (const [x, h] of [[-2.6, 3.2], [-1.2, 2.4], [2.2, 3.6]]) f.cyl(0.03, 0.02, h, x, Y + 2.6, -1.6, 0xd6dadc, { seg: 6 });
  f.sign(5.4, 1, 0, y + 3.2, 2.62, sheet, { glow: 0.5 });
  f.person(-1.4, 1.3, 0.2, { y: Y + 0.14, kind: 'warden', pose: 'phone', hours: [8, 22] }); f.person(1.3, 1.2, -0.3, { y: Y + 0.14, kind: 'coat', hours: [8, 22] });
  stair(f.at(-3.9, 0, 0, { level: true }), Y, OCHRE); f.box(1.3, 0.1, 2.6, -3.9, Y - 0.05, 2.6, 0x9aa0a4);
  f.box(2.5, 1.4, 1.2, 5.2, 0.15, -1.2, 0xb9252b).box(2.5, 0.2, 1.25, 5.2, 0, -1.2, BLACK);
  f.solid(6.2, 11, 5, 0, 0).solid(1.1, 6, 6, -3.9, 0).solid(2.6, 1.6, 1.3, 5.2, -1.2);
}
/** The tower in the field: a blue container, a yellow stair, a cabin of boards with the windsock on its roof */
function fieldTower(f, on) {
  container(f, { hex: 0x2f5f9e, windows: 0 });
  if (!on) return;
  for (const x of [-1.6, 1.6]) for (const z of [-1.1, 1.1]) f.rod([x, 2.6, z], [x, 4.6, z], 0.05, 0x9aa0a4);
  f.box(4, 0.12, 3, 0, 4.6, 0, WOOD).box(3.4, 2.2, 2.4, 0, 4.7, 0, BOARD).box(3.9, 0.14, 2.9, 0, 6.9, 0, 0xf2f5f8);
  for (const s of [-1, 1]) f.box(2.8, 0.9, 0.04, 0, 5.6, s * 1.21, 0x9fc0cf, { glow: 0.9 }); f.box(0.04, 0.9, 1.8, 1.71, 5.6, 0, 0x9fc0cf, { glow: 0.9 });
  for (const x of [-1.8, 1.8]) for (const z of [-1.3, 1.3]) f.ball(0.1, x, 7.1, z, 0xff2a1f, { glow: 2.2 });
  stair(f.at(-2.6, 0, 0, { level: true }), 4.6, 0xe5b81e); socks(f.at(0.8, 0, 0, { level: true, y: 7 }), 1.6); f.solid(6.1, 7, 2.6, 0, 0);
}

export function lago(set, on, phase) {
  const out = on || phase === 'before';
  // the fence: two rows of mesh, tripods with cameras, a floodlight here and there
  fence(set, LAGO_FENCE, { gap: (_k, x, z) => Math.hypot(x - 1252, z + 2130) < 5.5 });
  if (!out) return;
  const inner = LAGO_FENCE.map(([x, z]) => { const dx = 1375 - x, dz = -2150 - z, L = Math.hypot(dx, dz); return [x + dx / L * 2.8, z + dz / L * 2.8]; });
  fence(set, inner, { solid: false, gap: (_k, x, z) => Math.hypot(x - 1255, z + 2130) < 6.5 });
  walk(inner, 34, (x, z, yaw) => { const f = set.at(x + Math.cos(yaw) * 1.4, z - Math.sin(yaw) * 1.4, yaw); for (let i = 0; i < 3; i++) f.rod([Math.sin(i * 2.1) * 0.5, 0, Math.cos(i * 2.1) * 0.5], [0, 1.9, 0], 0.02, BLACK); f.box(0.22, 0.2, 0.3, 0, 1.9, 0, 0xe9ebec); });
  const way = set.at(...Object.values(lagoAt(WAY.l / 2)), WAY.yaw);
  way.carpet(WAY.w, WAY.l, (_i, k) => (k % 2 ? 0x7c7d7a : 0x868783), { step: 1.25, lift: 0.07 });
  mainTower(set.at(...Object.values(lagoAt(-1, -7.5)), WAY.yaw - Math.PI / 2), on);
  fieldTower(set.at(...Object.values(lagoAt(WAY.l + 12, 8)), WAY.yaw - Math.PI / 2), on);
  // the row of containers along the road: the waiting room, an orange cabin at its end
  for (let i = 0; i < (on ? 5 : 3); i++) container(set.at(1262.5 + i * 1.35, -2112 + i * 6.3, -Math.PI / 2 + 0.21), { hex: 0xe8e8e4, windows: i % 2 ? 1 : 0, door: i === 2 });
  if (!on) { for (const [t, s] of [[30, 12], [58, 14], [90, 11]]) { const f = set.at(...Object.values(lagoAt(t, s)), WAY.yaw); for (let k = 0; k < 4; k++) f.box(2.4, 0.16, 5, 0, k * 0.17, 0, k % 2 ? WOOD : 0x868783); } truck(set.at(...Object.values(lagoAt(74, 8)), WAY.yaw), { hex: 0x4b5239 }); return; }
  const cabin = set.at(1270, -2079, -Math.PI / 2 + 0.21);
  container(cabin, { l: 4, hex: 0xd9661c, windows: 1 }); for (let i = 0; i < 3; i++) cabin.box(1.2, 0.18, 0.3, 1, i * 0.18, 2.1 - i * 0.3, WOOD);
  // barriers and yellow lamps along the way, red-white boards at the gaps
  for (const s of [-1, 1]) {
    const a = lagoAt(8, s * 3.3), b = lagoAt(WAY.l - 4, s * 3.3);
    barriers(set, [[a.x, a.z], [b.x, b.z]], { gap: (_k, x, z) => s > 0 && RINGS.some((p) => Math.abs(p.t - toField(x, z).t) < 4) });
    walk([[a.x, a.z], [b.x, b.z]], 11, (x, z) => set.at(x, z).cyl(0.03, 0.03, 0.8, 0, 0, 0, 0xe5b81e, { seg: 6 }).ball(0.09, 0, 0.86, 0, 0xffc46a, { glow: 1.9 }));
  }
  // the rings, their numbers, the line of approach
  for (const p of PADS) {
    paint(set, Array.from({ length: 41 }, (_, i) => [p.x + Math.sin(i / 40 * Math.PI * 2) * p.r, p.z + Math.cos(i / 40 * Math.PI * 2) * p.r]), 0.26, RED);
    const f = set.at(p.x, p.z, p.yaw);
    f.box(0.42, 0.42, 0.42, 1.4, 0, DUTY.spot - 0.6, 0xf2c81d).sign(0.36, 0.36, 1.4, 0.22, DUTY.spot - 0.38, { text: String(p.n), bg: '#f2c81d', fg: '#111', weight: 800 }, { glow: 0.6 });
    for (const s of [-1, 1]) f.box(0.4, 0.4, 0.05, s * 1.1, 0.02, 6.4, 0xf0502a, { pitch: -0.5 });
    if (p.n <= RINGS.length - MINE.length) f.person(-0.4, DUTY.spot, FACING - NOSE, { kind: 'warden', hours: [8, 22] });
  }
  for (let i = 0; i < 25; i++) { const t = 190 - i * 4.2, a = lagoAt(t, 62), b = lagoAt(t - 1.6, 62); paint(set, [[a.x, a.z], [b.x, b.z]], 0.3, RED); }
  { const q = [lagoAt(204, 62), lagoAt(193, 56), lagoAt(193, 68), lagoAt(204, 62)].map((p) => [p.x, p.z]); paint(set, q, 0.3, RED); }
  // who is there: the air force on the first two pads, the guests' helicopters waiting in the second row; the other pads stay
  // free (for the player's own, and for the marshaller of js/missions-heliport.js)
  for (const i of [0, 1]) standHelicopter(set.at(PADS[i].x, PADS[i].z, NOSE), 'army', { ready: i === 1 });
  bowser(set.at(...Object.values(lagoAt(44, 47)), NOSE + Math.PI / 2));
  [['silver', 10], ['green', 34], ['night', 56], ['red', 78]].forEach(([name, t]) => { const p = lagoAt(t, 60); standHelicopter(set.at(p.x, p.z, NOSE), name); });
  const carpet = set.at(...Object.values(lagoAt(52, 11)), NOSE); carpet.carpet(1.3, 13, 0xb3202c, { step: 1.3, lift: 0.08 });
  for (const s of [-1, 1]) carpet.person(s * 1.4, 0, -s * Math.PI / 2, { kind: 'agent', keep: true });
  // the fire engine with its container, a lorry of the army, the lamps, the windsock, the road's front
  const fire = set.at(...Object.values(lagoAt(WAY.l + 16, 25)), WAY.yaw + 0.25);
  truck(fire, { l: 11, h: 3.5, w: 2.9, hex: 0xc8161d, stripe: 0xf4f4f2 }); container(fire.at(-5, 0, Math.PI / 2), { hex: WHITE, door: true });
  for (const x of [-1, 0.8]) fire.at(-5, 0, Math.PI / 2).person(x, 0.2, 2.4, { kind: 'warden', y: 2.62, hours: [8, 22] });
  truck(set.at(1284, -2078, 1.3), { hex: 0x4b5239 });
  for (const [t, s] of [[4, 12], [70, -5.5], [150, 10]]) lamp(set.at(...Object.values(lagoAt(t, s)), NOSE + Math.PI));
  socks(set.at(1470, -2140), 7);
  walk([[1246, -2112], [1258, -2068]], 6, (x, z, yaw) => { const f = set.at(x, z, yaw - Math.PI / 2); f.sign(5.9, 1.3, 0, 0.95, 0, sheet, { glow: 0.3, both: true }); for (const s of [-1, 1]) f.cyl(0.04, 0.04, 1.7, s * 2.9, 0, 0, WOOD, { seg: 6 }); });
  for (let i = 0; i < 6; i++) flag(set.at(1244.5 + i * 2.2, -2106 + i * 8, 0.4), i % 2 ? sheetFlag : swiss, { pole: 7.4, w: i % 2 ? 1 : 1.9, h: i % 2 ? 3 : 1.3, banner: !!(i % 2) });
  const gate = set.at(1250.5, -2133, -1.9);
  gate.sign(1.2, 1.5, 3.6, 1.7, 0.05, permits, { glow: 0.7 }); for (const x of [3.05, 4.15]) gate.cyl(0.04, 0.04, 2.5, x, 0, 0, 0x9aa0a4, { seg: 6 });
  gate.person(-1.2, 0.8, 0, { kind: 'police', keep: true, hours: [0, 24] }); gate.person(1.6, 0.6, 0.3, { kind: 'soldier', keep: true, hours: [0, 24] });
  // those who look on, by the timber rail in the east
  standing(set.at(1500, -2180, Math.PI / 2 + Math.PI), 16, 26, 2, { kind: 'winter', poses: ['stand', 'wave', 'phone'] });
}
const sheetFlag = { key: 'lago-flag', ppm: 40, draw(g, W, H) { g.fillStyle = '#1f4fa8'; g.fillRect(0, 0, W, H); g.fillStyle = '#f2b91d'; g.beginPath(); g.moveTo(0, H * 0.42); g.lineTo(W * 0.5, H * 0.26); g.lineTo(W, H * 0.42); g.fill(); g.save(); g.translate(W / 2, H * 0.7); g.rotate(-Math.PI / 2); g.fillStyle = '#fff'; g.font = `700 ${W * 0.4}px Helvetica, Arial`; g.fillText('DAVOS', 0, 0); g.restore(); } };
