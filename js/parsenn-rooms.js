import * as THREE from 'three/webgpu';
import { addStorey, deckHeight, groundHeight, liftColliders, TUNNEL_ROOF } from './terrain.js';
import { LOOKS, STATIONS } from './parsenn-rooms-data.js';
import { groundCuts, layRooms, levelAt, openColliders } from './rooms.js';
import { Room3D, buildRooms, carveRooms, plainGeometry, roomMaterials } from './room-builder.js';
import { Faces, subwayMaterials } from './subways.js';
import { KIND } from './street-walls-data.js';
import { upright } from './upright.js';
import { onWall, wallFrame } from './spital-data.js';
import { atlasCanvas, canvasTexture, decalMaterial } from './building-kit.js';
import { crowdMeshes, somebody } from './event-crowd.js';
import { LivePeople } from './event-people.js';
import { QUALITY } from './quality.js';
import { isWinter } from './season.js';

// js/parsenn-rooms.js
// The Parsennbahn's stations to walk through (js/parsenn-rooms-data.js: what of them is known and what is not): one goes in
// from the Promenade, queues past the turnstiles to the train, changes at the Höhenweg, and on the Weissfluhjoch takes the
// stairs to the door on the terrace or the passages to the Gipfelbahn and the Schiferbahn. The floors are storeys of the
// terrain (js/terrain.js addStorey) as soon as this module is loaded; the meshes are drawn near by only.

const NEAR = QUALITY.mobile ? 75 : 130, PEOPLE = QUALITY.mobile ? 55 : 90; // m
export const ROOMS = STATIONS.map((station) => ({ station, set: layRooms(station.rooms) }));
for (const { set } of ROOMS) {
  const { box } = set, cuts = groundCuts(set, groundHeight);
  addStorey({
    ...box,
    floor: (x, z, y) => set.roomAt(x, z, y)?.f ?? NaN,
    // (the ground, a yard's slab or a terrace over the room; where the ground would stand in the room there is none)
    deck(x, z, y) { const q = set.roomAt(x, z, y), d = deckHeight(x, z), g = groundHeight(x, z), h = d > g ? d : g; return q && h > q.c - 0.15 ? h : NaN; },
    ceiling(x, y, z) { const q = set.roomAt(x, z, y); return q && y > q.f - 0.9 && y < q.c ? q.c : NaN; },
    cuts: cuts.map((ring) => { const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z = (Math.min(...zs) + Math.max(...zs)) / 2; return { ax: x0, az: z, bx: x1, bz: z, half: (Math.max(...zs) - Math.min(...zs)) / 2 + 0.1, ring }; }),
    quads: cuts
  });
}
const away = new Set();
/** Stations not drawn meanwhile: a mission that brings its own halls (js/missions-parsenn.js); none: all drawn again */
export function leaveOutRooms(...ids) { away.clear(); ids.forEach((id) => away.add(id)); }
const setOf = (id) => ROOMS.find((r) => r.station.id === id).set;
/** Cuts a station's rooms out of the house built round them */
export const carveStation = (root, id) => carveRooms(root, setOf(id));
/** The walls others put across the rooms, opened (js/main.js) */
export const openParsennWalls = (colliders) => openColliders(colliders, ROOMS.map((r) => r.set));
/** The room somebody is in: { station, room, f, c } or null */
export function parsennRoomAt(x, y, z) {
  for (const { station, set } of ROOMS) { const q = set.roomAt(x, z, y); if (q && y > q.f - 0.9 && y < q.c) return { station, room: q.laid.room, f: q.f, c: q.c }; }
  return null;
}

// --- The signs ----------------------------------------------------------------------------------------------------------
const SIZE = [1024, 1024], ATLAS = {};
const TEXT = { // cell: [width, height in the atlas, text, { ground, ink, icon, arrow, size }]
  davos: [1024, 128, 'DAVOS DORF 1557', {}], hoehenweg: [1024, 128, 'HÖHENWEG 2219', {}], joch: [1024, 106, 'WEISSFLUHJOCH 2663', {}],
  kasse: [512, 84, 'Kasse · Tickets', { ground: '#1b4f63' }], zurbahn: [512, 80, 'Zur Parsennbahn', { ground: '#1b4f63', arrow: 1 }],
  zurbahn2: [512, 80, 'Parsennbahn', { ground: '#1b4f63', arrow: 1 }], zurbahn3: [512, 70, 'Parsennbahn · Davos', { ground: '#1b4f63', arrow: 1 }],
  ausgang: [512, 80, 'Ausgang · Pisten', { ground: '#22613a', arrow: 1 }], umsteigen: [512, 80, 'Weissfluhjoch', { ground: '#1b4f63', arrow: 1 }], davosab: [512, 80, 'Davos Dorf', { ground: '#1b4f63', arrow: 1 }],
  restaurant: [512, 80, 'Restaurant', { ground: '#6a3a17', arrow: 1 }], gipfel: [512, 66, 'Gipfelbahn · Schiferbahn', { ground: '#1b4f63', arrow: 1 }], gipfel2: [512, 70, 'Gipfelbahn', { ground: '#1b4f63', arrow: 1 }],
  schifer: [512, 70, 'Schiferbahn', { ground: '#1b4f63', arrow: 1 }], schiferhalle: [512, 70, 'SCHIFERBAHN', {}]
};
{
  let x = 0, y = 0, row = 0;
  for (const [key, [w, h]] of Object.entries(TEXT)) { if (x + w > SIZE[0]) { x = 0; y += row; row = 0; } ATLAS[key] = [x, y, w, h]; x += w; row = Math.max(row, h); }
  y += row;
  ATLAS.karte = [0, y, 640, 290]; ATLAS.hinweis = [640, y, 384, 288];
}
ATLAS.jochgross = ATLAS.joch;
const cellUv = (key) => { const [x, y, w, h] = ATLAS[key]; return [(x + 1) / SIZE[0], 1 - (y + h - 1) / SIZE[1], (x + w - 1) / SIZE[0], 1 - (y + 1) / SIZE[1]]; };
function signTexture() {
  const { canvas, g, cell } = atlasCanvas(SIZE, ATLAS);
  for (const [key, [w, h, text, { ground = '#f2f2ee', arrow = 0 }]] of Object.entries(TEXT)) cell(key, () => {
    const light = ground === '#f2f2ee';
    g.fillStyle = ground; g.fillRect(0, 0, w, h);
    g.fillStyle = light ? '#1d2226' : '#f4f5f2'; g.textBaseline = 'middle'; g.textAlign = light ? 'center' : 'left';
    g.font = `${light ? 700 : 600} ${Math.round(h * (light ? 0.68 : 0.6))}px "Helvetica Neue", Arial, sans-serif`;
    const room = w - (light ? 40 : 40 + arrow * h);
    g.fillText(text, light ? w / 2 : 22, h * 0.54, room);
    if (arrow) { const s = h * 0.3, cx = w - h * 0.62, cy = h / 2; g.lineWidth = h * 0.11; g.strokeStyle = g.fillStyle; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(cx, cy + s); g.lineTo(cx, cy - s); g.moveTo(cx - s * 0.75, cy - s * 0.25); g.lineTo(cx, cy - s); g.lineTo(cx + s * 0.75, cy - s * 0.25); g.stroke(); }
  });
  // the board of the area: the mountains, the railway and the lifts as lines, the runs in blue and red
  cell('karte', (w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#7fb4d6'); sky.addColorStop(0.5, '#dfeaf0'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const ridge = (pts, fill) => { g.fillStyle = fill; g.beginPath(); g.moveTo(0, h); pts.forEach(([x, y]) => g.lineTo(x * w, y * h)); g.lineTo(w, h); g.fill(); };
    ridge([[0, 0.5], [0.1, 0.34], [0.2, 0.42], [0.33, 0.16], [0.42, 0.3], [0.52, 0.22], [0.63, 0.37], [0.76, 0.26], [0.88, 0.42], [1, 0.36]], '#f4f7f9');
    ridge([[0, 0.72], [0.2, 0.6], [0.45, 0.68], [0.7, 0.58], [1, 0.7]], '#dbe6ec'); ridge([[0, 0.9], [0.3, 0.84], [0.6, 0.9], [1, 0.82]], '#5f7f63');
    const line = (c, lw, pts, dash = []) => { g.strokeStyle = c; g.lineWidth = lw; g.setLineDash(dash); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x * w, y * h) : g.moveTo(x * w, y * h))); g.stroke(); g.setLineDash([]); };
    line('#c8202a', 5, [[0.62, 0.9], [0.52, 0.56], [0.42, 0.31]]); line('#222', 2.5, [[0.42, 0.31], [0.33, 0.17]]); line('#222', 2.5, [[0.42, 0.31], [0.16, 0.66]]); line('#222', 2.5, [[0.6, 0.52], [0.47, 0.28]]);
    line('#1f6fd0', 3, [[0.42, 0.32], [0.46, 0.42], [0.43, 0.5], [0.52, 0.58], [0.5, 0.7], [0.58, 0.88]]); line('#d2343c', 3, [[0.42, 0.32], [0.34, 0.42], [0.3, 0.5], [0.2, 0.62]]); line('#1f6fd0', 3, [[0.42, 0.32], [0.3, 0.36], [0.2, 0.5], [0.14, 0.64]]);
    g.fillStyle = '#14202a'; g.font = '700 17px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
    for (const [t, x, y] of [['Weissfluhgipfel 2844', 0.2, 0.1], ['Weissfluhjoch 2663', 0.44, 0.24], ['Höhenweg 2219', 0.55, 0.56], ['Davos Dorf 1557', 0.65, 0.92], ['Schifer 1562', 0.03, 0.72]]) { g.strokeStyle = '#ffffffcc'; g.lineWidth = 4; g.strokeText(t, x * w, y * h); g.fillText(t, x * w, y * h); }
    g.fillStyle = '#1b4f63'; g.fillRect(0, 0, 118, 30); g.fillStyle = '#fff'; g.fillText('PARSENN', 12, 16);
  });
  cell('hinweis', (w, h) => {
    g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b4f63'; g.fillRect(0, 0, w, 52); g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = '700 27px "Helvetica Neue", Arial, sans-serif'; g.fillText('Betriebszeiten', 18, 28);
    g.fillStyle = '#1d2226'; g.font = '500 21px "Helvetica Neue", Arial, sans-serif';
    [['Davos Dorf – Höhenweg', 84], ['Höhenweg – Weissfluhjoch', 118], ['Weissfluhjoch – Schifer', 152], ['Weissfluhjoch – Gipfel', 186]].forEach(([t, y]) => { g.fillText(t, 18, y); g.fillStyle = '#2f9a52'; g.beginPath(); g.arc(w - 30, y, 8, 0, 7); g.fill(); g.fillStyle = '#1d2226'; });
    g.font = '400 17px "Helvetica Neue", Arial, sans-serif'; g.fillText('Bitte Ski zusammenhalten', 18, 236); g.fillText('und aufschliessen. Danke!', 18, 260);
  });
  return canvasTexture(canvas);
}

// --- What stands in them ------------------------------------------------------------------------------------------------
const WOOD = [0.36, 0.2, 0.09], DARK = [0.06, 0.062, 0.068], WHITE = [0.62, 0.62, 0.6], STEEL = [0.36, 0.38, 0.39], TEAL = [0.06, 0.2, 0.26], CREAM = [0.56, 0.52, 0.44];
function ticketDesk(R, { a, b, y, desks }) {
  const F = wallFrame(a, b), P = (s, o) => onWall(F, s, o), L = F.len;
  R.box(P(0, 0), P(L, 0), 0.7, y, y + 1.0, WOOD); R.box(P(-0.05, 0.05), P(L + 0.05, 0.05), 0.9, y + 1.0, y + 1.06, DARK);
  R.colliders.push(upright(P(0, 0), P(L, 0), 0.8, y - 0.3, y + 1.3));
  for (let i = 0; i <= desks; i++) { const s = (i / desks) * L; R.box(P(s - 0.03, 0.28), P(s + 0.03, 0.28), 0.06, y + 1.06, y + 2.25, STEEL); }
  R.box(P(0, 0.28), P(L, 0.28), 0.12, y + 2.25, y + 2.4, TEAL);
  for (let i = 0; i < desks; i++) { const s = ((i + 0.5) / desks) * L; R.box(P(s - 0.55, -0.15), P(s - 0.1, -0.15), 0.03, y + 1.16, y + 1.46, DARK); R.box(P(s + 0.2, 0.3), P(s + 0.5, 0.3), 0.2, y + 1.06, y + 1.09, STEEL); }
}
function lanes(R, { at, y, s: [s0, s1], q, gates }, turns) {
  // the belts between the rows, the turnstiles at their head: two to go through, and the way back beside them
  for (const k of q) {
    const a = at(s0, k), b = at(s1, k), n = Math.round((s1 - s0) / 1.9);
    for (let i = 0; i <= n; i++) { const p = at(s0 + ((s1 - s0) * i) / n, k); R.box([p[0] - 0.03, p[1]], [p[0] + 0.03, p[1]], 0.06, y, y + 0.98, DARK); R.box([p[0] - 0.14, p[1]], [p[0] + 0.14, p[1]], 0.28, y, y + 0.03, DARK); }
    R.box(a, b, 0.012, y + 0.86, y + 0.93, [0.5, 0.03, 0.03]); R.box(a, b, 0.012, y + 0.45, y + 0.5, [0.5, 0.03, 0.03]);
    R.colliders.push(upright(a, b, 0.1, y - 0.3, y + 1));
  }
  const rows = [8.75, 10.05, 11.38];
  rows.forEach((k, i) => {
    const a = at(gates - 0.6, k), b = at(gates + 0.6, k);
    R.box(a, b, 0.2, y, y + 1.0, STEEL); R.box(a, b, 0.22, y + 1.0, y + 1.04, DARK);
    R.colliders.push(upright(a, b, 0.2, y - 0.3, y + 1.1));
    if (i < 2) turns.push({ at: at(gates, k + 0.1), y: y + 0.82, turn: 0, v: 0 });
  });
}
function diningTables(R, { ring: [p00, p10, p11, p01], y, rows, every }, people) {
  const L = Math.hypot(p10[0] - p00[0], p10[1] - p00[1]), n = Math.floor(L / every), P = (u, v) => [0, 1].map((k) => (p00[k] * (1 - u) + p10[k] * u) * (1 - v) + (p01[k] * (1 - u) + p11[k] * u) * v);
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) {
    const c = P((i + 0.5) / n, (j + 0.5) / rows), d = P((i + 0.5) / n, (j + 0.5) / rows + 0.01), l = Math.hypot(d[0] - c[0], d[1] - c[1]), w = [(d[0] - c[0]) / l, (d[1] - c[1]) / l], s = [-w[1], w[0]];
    const Q = (a, b) => [c[0] + w[0] * a + s[0] * b, c[1] + w[1] * a + s[1] * b];
    R.box(Q(-0.75, 0), Q(0.75, 0), 0.75, y + 0.71, y + 0.75, WOOD); for (const a of [-0.6, 0.6]) R.box(Q(a - 0.04, 0), Q(a + 0.04, 0), 0.5, y, y + 0.71, DARK);
    for (const b of [-0.68, 0.68]) { R.box(Q(-0.75, b), Q(0.75, b), 0.32, y + 0.42, y + 0.46, WOOD); for (const a of [-0.6, 0.6]) R.box(Q(a - 0.03, b), Q(a + 0.03, b), 0.26, y, y + 0.42, DARK); }
    R.colliders.push(upright(Q(-0.75, 0), Q(0.75, 0), 1.6, y - 0.3, y + 1));
    const some = (i * 7 + j * 5) % 5;
    if (some < 3) for (const [a, b] of [[-0.35, -0.68], [0.35, 0.68], [0.35, -0.68]].slice(0, some + 1)) {
      people.push({ at: Q(a, b), to: Q(a, 0), y, pose: 'bench' });
      R.box(Q(a - 0.1, b * 0.35), Q(a + 0.1, b * 0.35), 0.2, y + 0.75, y + 0.77, WHITE); R.box(Q(a + 0.16, b * 0.3), Q(a + 0.23, b * 0.3), 0.07, y + 0.75, y + 0.88, (i + j) % 2 ? [0.5, 0.3, 0.05] : CREAM);
    }
  }
}
function buffet(R, { a, b, y }) {
  const F = wallFrame(a, b), P = (s, o) => onWall(F, s, o), L = F.len;
  R.box(P(0, 0), P(L, 0), 0.75, y, y + 0.92, WOOD, { look: 2 }); R.box(P(-0.04, 0), P(L + 0.04, 0), 0.84, y + 0.92, y + 0.96, STEEL);
  for (const o of [0.52, 0.6, 0.68]) R.box(P(0, o), P(L, o), 0.03, y + 0.86, y + 0.89, STEEL);
  for (let i = 0, n = Math.floor(L / 0.62); i < n; i++) { const s = 0.35 + i * 0.62; if (s > L - 1.3) break; R.box(P(s - 0.24, 0), P(s + 0.24, 0), 0.5, y + 0.96, y + 1.0, WHITE); R.box(P(s - 0.19, 0), P(s + 0.19, 0), 0.4, y + 1.0, y + 1.03, [[0.5, 0.3, 0.06], [0.16, 0.3, 0.05], [0.42, 0.1, 0.04], [0.55, 0.45, 0.25]][i % 4]); }
  for (const s of [0.05, L / 2, L - 1.25]) R.box(P(s - 0.02, -0.1), P(s + 0.02, -0.1), 0.04, y + 0.96, y + 1.45, STEEL);
  R.box(P(0, 0.05), P(L - 1.2, 0.05), 0.34, y + 1.43, y + 1.455, WOOD);
  R.box(P(L - 0.85, 0), P(L - 0.4, 0), 0.3, y + 0.96, y + 1.25, DARK);
  R.colliders.push(upright(P(0, 0.1), P(L, 0.1), 1.0, y - 0.3, y + 1.3));
}
// A dark red column with its spreading head under the slab
function column(R, { at: [x, z], y, top }) {
  const N = 12, ring = (r, h) => Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2; return [x + Math.cos(a) * r, h, z + Math.sin(a) * r]; }), levels = [[0.17, y], [0.17, top - 0.62]], RED = [0.33, 0.025, 0.02];
  for (let i = 0; i < N; i++) { const [lo, hi] = levels.map(([r, h]) => ring(r, h)), k = (i + 1) % N, m = (i + 0.5) / N * Math.PI * 2; R.quad(lo[i], lo[k], hi[k], hi[i], [Math.cos(m), 0, Math.sin(m)], RED); }
  const sq = (r, h) => [[x - r, h, z - r], [x + r, h, z - r], [x + r, h, z + r], [x - r, h, z + r]], low = sq(0.2, top - 0.62), up = sq(1.05, top - 0.12), cap = sq(1.05, top);
  for (let i = 0; i < 4; i++) { const k = (i + 1) % 4, o = [(up[i][0] + up[k][0]) / 2 - x, 0, (up[i][2] + up[k][2]) / 2 - z]; R.quad(low[i], low[k], up[k], up[i], [o[0], -1, o[2]], LOOKS.joch.ceil); R.quad(up[i], up[k], cap[k], cap[i], o, LOOKS.joch.ceil); }
  R.colliders.push(upright([x - 0.17, z], [x + 0.17, z], 0.34, y - 0.3, top));
}
// The Schiferbahn's wheel under the roof, hung from two beams
function bullwheel(R, { at: [x, z], y, r, top }) {
  const P = (a, q) => [x + Math.cos(a) * q, z + Math.sin(a) * q], N = 28, GREY = [0.2, 0.25, 0.28], YEL = [0.55, 0.36, 0.02];
  for (let i = 0; i < N; i++) R.box(P((i / N) * 2 * Math.PI, r), P(((i + 1) / N) * 2 * Math.PI, r), 0.16, y - 0.09, y + 0.09, YEL);
  for (let i = 0; i < 4; i++) R.box(P((i / 4) * Math.PI, r), P((i / 4) * Math.PI + Math.PI, r), 0.14, y - 0.05, y + 0.05, YEL);
  R.box([x - 0.35, z], [x + 0.35, z], 0.7, y - 0.25, y + 0.5, GREY);
  for (const o of [-0.5, 0.5]) R.box([x - 4.1, z + o], [x + 4.1, z + o], 0.22, y + 0.5, y + 0.85, GREY);
  for (const s of [-3.9, 3.9]) for (const o of [-0.5, 0.5]) R.box([x + s - 0.1, z + o], [x + s + 0.1, z + o], 0.2, y + 0.85, top, GREY);
}
// The rails in a hall, and where the tunnel begins the wall round its vault, of rubble stones
const VAULT = 2.6;
function rails(R, track, gauge) {
  for (const s of [-gauge / 2, gauge / 2]) for (let i = 1; i < track.length; i++) {
    const a = track[i - 1], b = track[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / L * s, (b[0] - a[0]) / L * s];
    R.bar([a[0] + n[0], a[2] - 0.05, a[1] + n[1]], [b[0] + n[0], b[2] - 0.05, b[1] + n[1]], 0.09, [0.2, 0.17, 0.15]);
  }
}
function vaultWall(M, track, { dir, left, right, top }, roof) {
  const i = dir > 0 ? track.length - 1 : 0, p = track[i], q = track[dir > 0 ? i - 1 : 1], L = Math.hypot(p[0] - q[0], p[1] - q[1]), u = [(p[0] - q[0]) / L * dir, (p[1] - q[1]) / L * dir], r = [-u[1], u[0]], y = p[2], V = (s, h) => new THREE.Vector3(p[0] + r[0] * s, y + h, p[1] + r[1] * s);
  const H = Math.max(6, (top ?? -Infinity) - y) + 0.05, spring = roof - 2, crown = VAULT * 0.56, arch = [[VAULT, -0.3], [VAULT, 0]], into = new THREE.Vector3(-u[0] * dir, 0, -u[1] * dir);
  for (let k = 0; k <= 3; k++) { const t = (k / 3) * Math.PI / 2; arch.push([crown + (VAULT - crown) * Math.cos(t), spring + (roof - spring) * Math.sin(t)]); }
  const face = (...c) => M.quad(...c.map(([s, h]) => V(s, h)), into, { kind: KIND.rubble, us: c.map(([s]) => s) });
  for (const s of [-1, 1]) {
    const far = s < 0 ? left : right;
    for (let k = 1; k < arch.length; k++) { const [a0, h0] = arch[k - 1], [a1, h1] = arch[k]; face([s * a0, h0], [far, h0], [far, h1], [s * a1, h1]); }
  }
  const t = arch.at(-1);
  face([left, t[1]], [right, t[1]], [right, H], [left, H]);
}

/** Builds them into `scene`: { group, colliders, update(dt, ctx), hide(on) }. `near` (js/near-parts.js, the phone): each only when the camera comes near */
export function buildParsennRooms(scene, { gaugeOf = () => 1.2, near = null } = {}) {
  const root = new THREE.Group(), colliders = [], built = [];
  root.name = 'Parsenn rooms'; root.userData.terrain = 'absolute';
  const { rooms: material, lamps } = roomMaterials();
  let decals = null;
  const build = ({ station, set }) => {
    const R = new Room3D(), M = new Faces(), group = new THREE.Group(), turns = [], people = [...(station.people || [])];
    group.name = `Parsenn rooms ${station.id}`; group.visible = false;
    buildRooms(R, set, LOOKS, { lamps: station.lamps });
    for (const s of station.signs) R.sign(s, cellUv(s.cell), s.hang ? levelCeil(set, s.at) : NaN);
    if (station.counter) ticketDesk(R, station.counter);
    if (station.lanes) lanes(R, station.lanes, turns);
    if (station.tables) diningTables(R, station.tables, people);
    if (station.buffet) buffet(R, station.buffet);
    for (const c of station.columns || []) column(R, c);
    if (station.wheel) bullwheel(R, station.wheel);
    const ends = station.ends || [{ ...station.end, pts: station.track }];
    for (const e of ends) rails(R, e.pts, gaugeOf(e.line));
    if (station.end) vaultWall(M, station.track, station.end, TUNNEL_ROOF.rail);
    const add = (g, m, name, shadow = true) => { const mesh = new THREE.Mesh(g, m); mesh.name = `${group.name} ${name}`; mesh.castShadow = shadow; mesh.receiveShadow = true; group.add(mesh); return mesh; };
    add(R.geometry(), material, 'walls'); add(plainGeometry(R.lamps), lamps, 'lamps', false);
    decals ??= decalMaterial(signTexture());
    add(plainGeometry(R.decals), decals, 'signs', false);
    if (M.p.length) add(M.geometry(), subwayMaterials().wall, 'vault', false);
    // the turnstiles' arms, each a mesh that turns as one goes through
    for (const t of turns) { const A = new Room3D(); for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; A.bar([0, 0, 0], [Math.cos(a) * 0.62, -0.28 * Math.sin(a + 0.6), Math.sin(a) * 0.62], 0.035, STEEL); } t.mesh = add(A.geometry(), material, 'turnstile', false); t.mesh.position.set(t.at[0], t.y, t.at[1]); }
    const entry = { station, set, group, turns, people, crowd: null };
    built.push(entry);
    return { objects: [group], colliders: R.colliders, entry };
  };
  for (const room of ROOMS) {
    if (near) {
      near.add({ name: `Parsenn rooms ${room.station.id}`, box: room.set.box, reach: NEAR + 175, into: root, build: () => { const b = build(room); liftColliders(b.colliders); return b; },
        gone: ({ entry }) => { if (entry.crowd) letGo(entry); built.splice(built.indexOf(entry), 1); } });
      continue;
    }
    const b = build(room);
    root.add(...b.objects);
    colliders.push(...b.colliders);
  }
  scene.add(root);

  /** In winter their skis and boards stand beside them, a hand on them */
  function skisOf(list) {
    const R = new Room3D(), TONES = [[0.5, 0.03, 0.03], [0.04, 0.1, 0.36], [0.02, 0.02, 0.025], [0.6, 0.5, 0.05], [0.05, 0.28, 0.2], [0.55, 0.55, 0.52]];
    list.forEach((p, i) => {
      if (p.staff || p.pose === 'bench' || i % 5 === 4) return;
      const f = [Math.sin(p.yaw), Math.cos(p.yaw)], r = [-f[1], f[0]], at = (s, a) => [p.x + r[0] * s + f[0] * a, p.z + r[1] * s + f[1] * a], c = TONES[(i * 7) % 6], e = TONES[(i * 5 + 2) % 6];
      if (i % 5 === 2) { // (a snowboard on its tail)
        R.box(at(0.38, 0), at(0.38, 0.27), 0.02, p.y + 0.1, p.y + 1.46, c); R.box(at(0.38, 0.05), at(0.38, 0.22), 0.02, p.y, p.y + 1.56, c);
        for (const h of [0.5, 1.02]) R.box(at(0.42, 0.03), at(0.42, 0.24), 0.08, p.y + h, p.y + h + 0.14, [0.02, 0.02, 0.025]);
        return;
      }
      for (const s of [0.37, 0.42]) { R.box(at(s, 0.1), at(s, 0.18), 0.02, p.y, p.y + 1.62, s < 0.4 ? c : e); R.bar([at(s, 0.14)[0], p.y + 1.62, at(s, 0.14)[1]], [at(s < 0.4 ? 0.33 : 0.46, 0.14)[0], p.y + 1.74, at(s < 0.4 ? 0.33 : 0.46, 0.14)[1]], 0.05, c); }
      R.box(at(0.395, 0.1), at(0.395, 0.18), 0.12, p.y + 0.72, p.y + 0.9, [0.03, 0.03, 0.035]); // (the bindings)
      for (const a of [0.02, 0.26]) R.bar([at(0.4, a)[0], p.y, at(0.4, a)[1]], [at(0.4, a)[0], p.y + 1.2, at(0.4, a)[1]], 0.018, STEEL);
    });
    return R;
  }
  /** The people there: in the clothes of the season, as long as the railway runs */
  function crowdOf(b, winter) {
    let seed = 7 + b.station.id.length * 13;
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const list = b.people.filter((p, i) => p.staff || !QUALITY.mobile || i % 2 === 0).map((p) => {
      const who = somebody(rand, winter ? 'winter' : 'summer'), yaw = Math.atan2(p.to[0] - p.at[0], p.to[1] - p.at[1]);
      if (p.staff) Object.assign(who, { jacket: 0x1b4f63, pants: 0x23262c });
      return { jump: 0, sway: 0.02, beat: 1.4, ...who, staff: p.staff, x: p.at[0], y: p.y, z: p.at[1], yaw: yaw + (rand() - 0.5) * 0.3, pose: p.pose || (p.queue && rand() < 0.25 ? 'phone' : 'stand'), lit: true };
    });
    const group = new THREE.Group(); group.name = `${b.group.name} people`;
    for (const m of crowdMeshes(list, group.name)) { m.castShadow = false; group.add(m); }
    if (winter) { const R = skisOf(list); if (R.p.length) { const m = new THREE.Mesh(R.geometry(), material); m.name = `${group.name} skis`; group.add(m); } }
    b.group.add(group);
    const set = { name: group.name, crowd: list, ground: (x, z) => b.set.roomAt(x, z, set.y)?.f ?? set.y, y: 0 }, live = new LivePeople(set);
    b.group.add(live.group);
    return { group, live, set, winter };
  }
  function letGo(b) { b.crowd.live.release(); b.crowd.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.dispose?.(); } }); b.crowd.group.removeFromParent(); b.crowd = null; }

  const box = (b, p) => Math.hypot(Math.max(b.minX - p.x, 0, p.x - b.maxX), Math.max(b.minZ - p.z, 0, p.z - b.maxZ));
  return {
    group: root, colliders,
    update(dt, { eye, player, mode, running = true }) {
      for (const b of built) {
        const d = away.has(b.station.id) || !eye ? Infinity : box(b.set.box, eye), p = player?.position;
        b.group.visible = d < NEAR;
        const want = d < PEOPLE && running, winter = isWinter();
        if (b.crowd && (!want || b.crowd.winter !== winter)) letGo(b);
        if (want && !b.crowd) b.crowd = crowdOf(b, winter);
        if (!b.group.visible || !p) continue;
        if (b.crowd) { b.crowd.set.y = p.y; b.crowd.live.update(dt, { player, mode }, () => true); }
        for (const t of b.turns) {
          const near = mode === 'person' && Math.abs(p.y + 0.8 - t.y) < 2 && Math.hypot(p.x - t.at[0] , p.z - t.at[1]) < 0.85;
          t.v = near ? Math.min(4, Math.abs(player.speed || 0) * 1.6) : t.v * Math.exp(-dt * 5);
          if (t.v > 0.02) { t.turn += t.v * dt; t.mesh.rotation.y = t.turn; }
        }
      }
    }
  };
}
const levelCeil = (set, [x, z, y]) => { for (const r of set.rooms) { const q = levelAt(r, x, z); if (q && y > q.f && y < q.c) return q.c; } return NaN; };
