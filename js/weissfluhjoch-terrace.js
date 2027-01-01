import * as THREE from 'three/webgpu';
import { attribute, color, float, floor, fract, hash, mix, mx_noise_float, normalWorld, positionWorld, smoothstep, step, uniform, uv, vec2, vec3 } from 'three/tsl';
import { WEISSFLUHJOCH, onWall, wallFrame } from './weissfluhjoch-data.js';
import { canvasTexture, fade } from './building-kit.js';
import { crowdMeshes, somebody } from './event-crowd.js';
import { LivePeople } from './event-people.js';
import { PANORAMA } from './weissfluhjoch-panorama-data.js';
import { upright } from './upright.js';
import { isWinter, winter } from './season.js';
import { QUALITY } from './quality.js';

// js/weissfluhjoch-terrace.js
// What stands on the terrace before the Bergrestaurant on the Weissfluhjoch (the floor, its slab, posts and rail are
// js/weissfluhjoch.js'), and who sits there. After the photographs of 21 August 2020 on Wikimedia Commons ("Weissfluhjoch -
// terrace", "Weissfluhjoch 2", "Weissfluhjoch 2020"): boards of weathered larch along the front; along the rail long tables
// across it between benches with red cushions; behind them a row with red and orange plastic chairs, a trolley for the
// trays, the cloth with the cutlery and a blue bin among them; before the front large square parasols to both sides of
// the awning, smaller round ones on granite feet between the rows; a screen of glass in red frames against the wind at the
// east end, two low concrete walls at the west end, the telescope in the rail's corner. Drawn plain red: the parasols and
// the cushions carry a soft drink's name there.
// Guessed: the panorama board (its skyline is this world's own, its names the map's), the deck chairs and the racks for skis
// and boards (winter only: no photograph of the terrace in winter was found).
//
// By the weather (js/weather.js): the parasols are open in calm sunshine only; guests come in fair weather while the
// railway runs, by the handful when it is grey, none in rain and snowfall; the snow that falls lies on the tables until
// the restaurant opens again, and all winter trodden between the boards.
//
// Everything in the front's frame: `s` m along it from the west corner, `o` m out from it (js/spital-data.js wallFrame).

const SMALL = !!QUALITY.mobile, NEAR = SMALL ? 90 : 170, PEOPLE = SMALL ? 60 : 110; // m
const F = wallFrame(WEISSFLUHJOCH.front.a, WEISSFLUHJOCH.front.b), Y = WEISSFLUHJOCH.terrace.y, AXIS = Math.atan2(F.n[0], F.n[1]);
const at = (s, o) => onWall(F, s, o);

// --- Where it all stands ------------------------------------------------------------------------------------------------
/** The tables: `s`, `o` their middle, `len` across the front; seats: 'bench' | 'chair' */
const TABLES = [
  ...Array.from({ length: 8 }, (_, k) => ({ s: 8.25 + k * 2.05, o: 9.6, len: 2.4, seats: 'bench' })),
  ...[8.35, 10.35, 12.35, 17.6, 19.55, 21.5].map((s) => ({ s, o: 5.95, len: 2.3, seats: 'chair' })),
  ...[8.7, 12.1, 18.7, 22.1].map((s) => ({ s, o: 2.3, len: 1.7, seats: 'chair' }))
];
const LARGE = [8.7, 12.1, 18.7, 22.1].map((s) => ({ s: s + 0.72, o: 2.35, half: s > 22 ? 1.42 : 1.66 }));
const ROUND = [0, 1, 2, 4, 5, 6].map((k) => [9.275 + k * 2.05, 8.15]);
/** The ways kept free: the door under the awning, the gap between the two walls, the open edge at the west end */
export const TERRACE = { tables: TABLES, large: LARGE, round: ROUND, walls: [[6.55, 0.9, 2.5], [6.55, 4.0, 7.3]], racks: [[1.9, 1.15], [4.3, 1.15]], chairs: [3.1, 4.05, 5.0, 5.95].map((s) => [s, 7.2]), board: [[3.5, 10.35], [5.2, 10.92]], telescope: [6.95, 11.05], frame: F, y: Y };
const DECK = [[6.6, 0.06], [24.26, 0.06], [24.5, 11.6], [6.75, 11.58]];
const SCREEN = [[24.3, 3.6], [24.5, 11.45]];

// --- The pieces -----------------------------------------------------------------------------------------------------------
const KIND = { PLAIN: 0, DECK: 1, WOOD: 2, CLOTH: 3, METAL: 4, STONE: 5 };
const lin = (hex) => new THREE.Color(hex).toArray();
const TONES = { deck: [0.3, 0.25, 0.2], wood: [0.42, 0.365, 0.3], frame: [0.33, 0.31, 0.29], steel: [0.3, 0.31, 0.32], red: lin(0xa5121d), orange: lin(0xe2761b), cushion: lin(0xc41626), cloth: lin(0xb5141f), edge: lin(0x8d0f18), black: [0.02, 0.02, 0.022], concrete: [0.27, 0.265, 0.25], granite: [0.33, 0.29, 0.26], blue: lin(0x1c4a86), cream: lin(0xd8cfbd), honey: lin(0xb4863c), green: lin(0x1f6a3a) };

/** Collects geometries in the frame's own metres: [s, y over the terrace, o] */
class Pieces {
  constructor() { this.list = []; this.m = new THREE.Matrix4(); }
  add(g, tone, kind = KIND.PLAIN, { at: p = [0, 0, 0], turn = 0, tilt = 0 } = {}) {
    const geo = g.index ? g.toNonIndexed() : g, n = geo.attributes.position.count, c = new Float32Array(n * 3), k = new Float32Array(n).fill(kind);
    geo.applyMatrix4(this.m.makeRotationFromEuler(new THREE.Euler(tilt, turn, 0, 'YXZ')).setPosition(...p));
    for (let i = 0; i < n; i++) c.set(tone, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.setAttribute('kind', new THREE.BufferAttribute(k, 1));
    this.list.push(geo);
    return this;
  }
  /** A box between two corners */
  box([x0, y0, z0], [x1, y1, z1], tone, kind, o) { return this.add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), tone, kind, o); }
  /** ... a board, its grain along z: uv in metres from a corner of its own */
  plank(a, b, tone, o) { const g = new THREE.BoxGeometry(b[0] - a[0], b[1] - a[1], b[2] - a[2]), { position: p, uv: t } = g.attributes; for (let i = 0; i < p.count; i++) t.setXY(i, 0.145 * Math.round((a[0] * 1000) % 97) + (p.getX(i) + (b[0] - a[0]) / 2) * 0.9, p.getZ(i) + 7.3 * a[0]); return this.add(g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), tone, KIND.WOOD, o); }
  rod(r, y0, y1, tone, kind = KIND.METAL, o = {}, r1 = r) { return this.add(new THREE.CylinderGeometry(r1, r, y1 - y0, SMALL ? 6 : 10, 1).translate(0, (y0 + y1) / 2, 0), tone, kind, o); }
  /** All of it in world coordinates */
  geometry() {
    const names = ['position', 'normal', 'color', 'kind', 'uv'], sizes = [3, 3, 3, 1, 2], total = this.list.reduce((a, g) => a + g.attributes.position.count, 0), out = new THREE.BufferGeometry();
    names.forEach((name, i) => { const a = new Float32Array(total * sizes[i]); let n = 0; for (const g of this.list) { a.set(g.attributes[name].array, n); n += g.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(a, sizes[i])); });
    for (const g of this.list) g.dispose();
    // (s → along the front, o → out from it: a turn by the front's own)
    const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(F.u[0], 0, F.u[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(F.n[0], 0, F.n[1])).setPosition(F.a[0], Y, F.a[1]);
    out.applyMatrix4(M); out.computeBoundingSphere();
    return out;
  }
}
const slabOf = (w, h, r, d, steps) => {
  const S = new THREE.Shape(), x = w / 2, y = h / 2;
  S.moveTo(-x + r, -y); S.lineTo(x - r, -y); S.absarc(x - r, -y + r, r, -Math.PI / 2, 0); S.lineTo(x, y - r); S.absarc(x - r, y - r, r, 0, Math.PI / 2); S.lineTo(-x + r, y); S.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); S.lineTo(-x, -y + r); S.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return new THREE.ExtrudeGeometry(S, { depth: d, bevelEnabled: false, curveSegments: steps });
};
/** A stacking chair of moulded plastic, looking along `turn`: the seat and the back of one shell, four splayed legs */
function chair(K, s, o, turn, tone) {
  const P = { at: [s, 0, o], turn }, steps = SMALL ? 1 : 3;
  K.add(slabOf(0.43, 0.42, 0.07, 0.025, steps).rotateX(-Math.PI / 2).translate(0, 0.44, 0), tone, KIND.PLAIN, P);
  const back = slabOf(0.42, 0.4, 0.09, 0.022, steps), p = back.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + (Math.abs(p.getX(i)) / 0.21) ** 2 * 0.035); // (hollow towards who sits in it)
  back.computeVertexNormals();
  K.add(back.rotateX(-0.2).translate(0, 0.66, -0.25), tone, KIND.PLAIN, P);
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.add(new THREE.CylinderGeometry(0.021, 0.014, 0.45, SMALL ? 4 : 6, 1, true).rotateX(b * -0.14).rotateZ(a * 0.1).translate(a * 0.195, 0.222, b * 0.19 - 0.01), tone, KIND.PLAIN, P);
}
/** A table of five boards on two steel trestles, its length along o */
function table(K, { s, o, len }) {
  const w = 0.76, h = len / 2, n = 5;
  for (let i = 0; i < n; i++) K.plank([s - w / 2 + (i * w) / n + 0.003, 0.715, o - h], [s - w / 2 + ((i + 1) * w) / n - 0.003, 0.755, o + h], TONES.wood);
  K.box([s - 0.3, 0.675, o - h + 0.06], [s + 0.3, 0.713, o + h - 0.06], TONES.frame);
  for (const e of [-1, 1]) {
    const z = o + e * (h - 0.28);
    for (const a of [-0.27, 0.27]) K.box([s + a - 0.022, 0, z - 0.022], [s + a + 0.022, 0.68, z + 0.022], TONES.steel, KIND.METAL);
    K.box([s - 0.27, 0.17, z - 0.016], [s + 0.27, 0.21, z + 0.016], TONES.steel, KIND.METAL);
  }
  K.box([s - 0.015, 0.42, o - h + 0.28], [s + 0.015, 0.5, o + h - 0.28], TONES.steel, KIND.METAL);
}
function bench(K, s, o, len) {
  const h = len / 2;
  K.plank([s - 0.14, 0.375, o - h], [s + 0.14, 0.42, o + h], TONES.wood);
  K.add(slabOf(0.27, len - 0.06, 0.03, 0.045, 1).rotateX(-Math.PI / 2).translate(s, 0.421, o), TONES.cushion, KIND.CLOTH);
  for (const e of [-1, 1]) { const z = o + e * (h - 0.33); for (const a of [-0.1, 0.1]) K.box([s + a - 0.018, 0, z - 0.018], [s + a + 0.018, 0.375, z + 0.018], TONES.steel, KIND.METAL); }
}
/** The round parasols' foot of washed granite and the pole */
function foot(K, [s, o]) {
  K.rod(0.27, 0, 0.1, TONES.granite, KIND.STONE, { at: [s, 0, o] }, 0.25); K.rod(0.018, 0.1, 2.42, TONES.cream, KIND.METAL, { at: [s, 0, o] });
}
/** A canopy of `n` gores from its tip down to its hem, `rim(i)` → [s, o], with a valance */
function canopy(K, [s, o], top, hem, rim, n, valance) {
  const p = [], t = [], tip = [s, top, o];
  const tri = (...v) => { for (const q of v) { p.push(...q); t.push(q[0] - s, q[2] - o); } };
  for (let i = 0; i < n; i++) {
    const [a, b] = [rim(i), rim(i + 1)], A = [a[0], hem, a[1]], B = [b[0], hem, b[1]], dn = (q) => [q[0], q[1] - valance, q[2]], low = (q) => [q[0], q[1] - 0.012, q[2]];
    tri(tip, B, A); tri(low(tip), low(A), low(B)); // (over and under it)
    tri(A, B, dn(B)); tri(A, dn(B), dn(A)); tri(B, A, dn(A)); tri(B, dn(A), dn(B));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.computeVertexNormals();
  K.add(g, TONES.cloth, KIND.CLOTH);
}
/** ... and the same furled round its pole: the cloth in folds, tied */
function furled(K, [s, o], top, hem, r, folds) {
  const rows = [[0.02, top], [r * 0.34, top - (top - hem) * 0.25], [r * 0.72, top - (top - hem) * 0.62], [r * 0.62, top - (top - hem) * 0.74], [r, hem]], p = [], t = [], N = folds * 2;
  const P = (k, i) => { const a = (i / N) * Math.PI * 2, q = rows[k][0] * (i % 2 ? 0.62 : 1); return [s + Math.cos(a) * q, rows[k][1] - (k === rows.length - 1 && i % 2 ? 0.05 : 0), o + Math.sin(a) * q]; };
  for (let k = 1; k < rows.length; k++) for (let i = 0; i < N; i++) for (const q of [P(k - 1, i), P(k, i + 1), P(k, i), P(k - 1, i), P(k - 1, i + 1), P(k, i + 1)]) { p.push(...q); t.push(q[0] - s, q[1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.computeVertexNormals();
  K.add(g, TONES.cloth, KIND.CLOTH);
}

/** What stands there all year */
export function furniture() {
  const K = new Pieces(), deck = new THREE.BufferGeometry(), D = DECK.map(([s, o]) => [s, 0.012, o]);
  deck.setAttribute('position', new THREE.Float32BufferAttribute([D[0], D[2], D[1], D[0], D[3], D[2]].flat(), 3));
  deck.setAttribute('normal', new THREE.Float32BufferAttribute(Array(6).fill([0, 1, 0]).flat(), 3));
  deck.setAttribute('uv', new THREE.Float32BufferAttribute([D[0], D[2], D[1], D[0], D[3], D[2]].flatMap(([s, , o]) => [o, s]), 2));
  K.add(deck, TONES.deck, KIND.DECK);
  // (the chairs: red and orange as they come)
  let n = 0;
  for (const t of TABLES) {
    table(K, t);
    if (t.seats === 'bench') { for (const e of [-1, 1]) bench(K, t.s + e * 0.62, t.o, t.len); continue; }
    const per = t.len > 2 ? 4 : 2;
    for (const e of [-1, 1]) for (let i = 0; i < per; i++) { n++; const h = Math.sin(n * 12.9898) * 43758.5, j = h - Math.floor(h); chair(K, t.s + e * (0.62 + j * 0.08), t.o + ((i + 0.5) / per - 0.5) * (t.len - 0.1), (e * -Math.PI) / 2 + (j - 0.5) * 0.3, (n * 7 + (n >> 2)) % 5 < 3 ? TONES.red : TONES.orange); }
  }
  for (const p of ROUND) foot(K, p);
  for (const { s, o } of LARGE) { K.box([s - 0.37, 0, o - 0.38], [s + 0.37, 0.07, o + 0.38], TONES.concrete, KIND.STONE); K.rod(0.045, 0.07, 3.05, TONES.cream, KIND.METAL, { at: [s, 0, o] }); }
  // the trolley for the trays, the cloth with the cutlery, the blue bin
  K.box([14.15, 0.12, 5.0], [14.19, 1.62, 5.62], TONES.black, KIND.METAL); K.box([14.71, 0.12, 5.0], [14.75, 1.62, 5.62], TONES.black, KIND.METAL);
  for (let i = 0; i < 7; i++) K.box([14.19, 0.2 + i * 0.22, 5.0], [14.71, 0.215 + i * 0.22, 5.62], TONES.steel, KIND.METAL);
  for (const a of [14.2, 14.7]) for (const b of [5.06, 5.56]) K.rod(0.05, 0, 0.1, TONES.black, KIND.PLAIN, { at: [a, 0, b] });
  K.box([14.0, 0.5, 6.1], [14.95, 0.77, 7.5], TONES.cloth, KIND.CLOTH); for (const a of [14.06, 14.89]) for (const b of [6.18, 7.42]) K.rod(0.02, 0, 0.5, TONES.steel, KIND.METAL, { at: [a, 0, b] });
  K.box([14.15, 0.77, 6.25], [14.5, 0.9, 6.75], TONES.green); for (let i = 0; i < 6; i++) K.rod(0.028, 0.77, 0.9 + (i % 3) * 0.03, i % 2 ? TONES.cream : TONES.red, KIND.PLAIN, { at: [14.66 + (i % 2) * 0.11, 0, 6.35 + i * 0.1] });
  K.box([15.1, 0, 5.05], [15.55, 0.94, 5.5], TONES.blue); K.box([15.13, 0.94, 5.08], [15.52, 1.0, 5.47], TONES.black);
  // the crates before the screen, for the cushions
  K.plank([23.35, 0, 5.0], [23.98, 1.12, 6.9], TONES.honey); K.plank([23.31, 1.12, 4.95], [24.01, 1.16, 6.95], TONES.honey);
  // the low walls of concrete at the west end
  for (const [s, a, b] of TERRACE.walls) K.box([s - 0.16, -0.4, a], [s + 0.16, 0.84, b], TONES.concrete, KIND.STONE);
  // the screen's frames (its glass: screen())
  const L = Math.hypot(SCREEN[1][0] - SCREEN[0][0], SCREEN[1][1] - SCREEN[0][1]), panes = 5, lean = -Math.atan2(SCREEN[1][1] - SCREEN[0][1], SCREEN[1][0] - SCREEN[0][0]), S = { at: [SCREEN[0][0], 0, SCREEN[0][1]], turn: lean };
  for (let i = 0; i <= panes; i++) K.box([(L * i) / panes - 0.04, 0, -0.04], [(L * i) / panes + 0.04, 2.3, 0.04], TONES.red, KIND.PLAIN, S);
  for (const h of [0.95, 2.26]) K.box([0, h - 0.035, -0.035], [L, h + 0.035, 0.035], TONES.red, KIND.PLAIN, S);
  // the rail's bars, close enough that no child gets through (its posts and its handrail: js/weissfluhjoch.js)
  for (const [a, b] of WEISSFLUHJOCH.terrace.rail.slice(1)) {
    const p = [a, b].map(([x, z]) => { const dx = x - F.a[0], dz = z - F.a[1]; return [dx * F.u[0] + dz * F.u[1], dx * F.n[0] + dz * F.n[1]]; }), l = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), m = Math.round(l / (SMALL ? 0.24 : 0.125)), turn = -Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]);
    for (let i = 1; i < m; i++) K.add(new THREE.BoxGeometry(0.014, 0.82, 0.014).translate((l * i) / m, 0.5, 0), TONES.steel, KIND.METAL, { at: [p[0][0], 0, p[0][1]], turn });
  }
  // the telescope: a silver head on its column, looking over the rail
  const [ts, to] = TERRACE.telescope, T = { at: [ts, 0, to], turn: 0.25 };
  K.rod(0.33, 0, 0.09, TONES.black, KIND.PLAIN, { at: [ts, 0, to] }, 0.31); K.rod(0.055, 0.09, 1.2, TONES.steel, KIND.METAL, { at: [ts, 0, to] });
  K.box([-0.1, 1.2, -0.19], [0.1, 1.5, 0.17], [0.42, 0.44, 0.46], KIND.METAL, T); for (const a of [-0.045, 0.045]) K.add(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 10).rotateX(Math.PI / 2).translate(a, 1.42, -0.22), TONES.black, KIND.PLAIN, T);
  K.add(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10).rotateX(Math.PI / 2).translate(0, 1.38, 0.18), TONES.black, KIND.PLAIN, T);
  // the panorama board's stand
  const [[bs, bo], [cs, co]] = TERRACE.board, bl = Math.hypot(cs - bs, co - bo), bt = -Math.atan2(co - bo, cs - bs), N = { at: [bs, 0, bo], turn: bt };
  for (const e of [0.2, bl - 0.2]) K.box([e - 0.03, 0, -0.03], [e + 0.03, 0.98, 0.03], TONES.steel, KIND.METAL, N);
  K.add(new THREE.BoxGeometry(bl + 0.06, 0.03, 0.56), TONES.steel, KIND.METAL, { at: [(bs + cs) / 2, 1.0, (bo + co) / 2], turn: bt, tilt: -0.55 });
  return K.geometry();
}
export function parasols(open) {
  const K = new Pieces(), turn = (i, n) => ((i + 0.5) / n) * Math.PI * 2;
  for (const p of ROUND) { if (open) canopy(K, p, 2.48, 2.12, (i) => [p[0] + Math.cos(turn(i, 8)) * 0.98, p[1] + Math.sin(turn(i, 8)) * 0.98], 8, 0.13); else furled(K, p, 2.45, 1.28, 0.16, 8); }
  const ring = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  for (const { s, o, half } of LARGE) {
    if (open) { canopy(K, [s, o], 3.08, 2.42, (i) => [s + ring[i % 8][0] * half, o + ring[i % 8][1] * half], 8, 0.2); K.rod(0.09, 3.05, 3.16, TONES.edge, KIND.CLOTH, { at: [s, 0, o] }, 0.05); } else furled(K, [s, o], 3.1, 1.15, 0.24, 8);
  }
  return K.geometry();
}
/** What comes out in winter: racks with skis and boards, deck chairs in the sun */
export function winterThings() {
  const K = new Pieces(), R = (i) => { const h = Math.sin(i * 78.233 + 3.1) * 43758.5; return h - Math.floor(h); }, COLOURS = [0xb3201f, 0x1d4f9a, 0x17181b, 0xd6a21c, 0x1f7a5a, 0xe5e6e4, 0xd65a1e, 0x5b2f86].map(lin);
  TERRACE.racks.forEach(([s, o], r) => {
    for (const e of [0, 2]) { K.box([s + e - 0.03, 0, o - 0.34], [s + e + 0.03, 0.06, o + 0.34], TONES.steel, KIND.METAL); K.box([s + e - 0.025, 0, o - 0.025], [s + e + 0.025, 1.02, o + 0.025], TONES.steel, KIND.METAL); }
    for (const [y, z] of [[1.0, 0], [0.34, -0.2], [0.34, 0.2]]) K.box([s, y - 0.02, o + z - 0.02], [s + 2, y + 0.02, o + z + 0.02], TONES.steel, KIND.METAL);
    for (let i = 0; i < 9; i++) for (const side of [-1, 1]) {
      const k = r * 40 + i * 2 + (side > 0 ? 1 : 0); if (R(k) < 0.28) continue;
      const x = s + 0.16 + i * 0.21, c = COLOURS[Math.floor(R(k + 200) * 8)], d = COLOURS[Math.floor(R(k + 300) * 8)], P = { at: [x, 0, o + side * 0.4], turn: 0, tilt: side * -0.3 };
      if (R(k + 100) < 0.24) { K.add(slabOf(0.27, 1.52, 0.13, 0.014, SMALL ? 2 : 5).translate(0, 0.76, 0), c, KIND.PLAIN, P); for (const y of [0.52, 1.02]) K.box([-0.11, y - 0.06, side > 0 ? 0.014 : -0.07], [0.11, y + 0.06, side > 0 ? 0.084 : 0], TONES.black, KIND.PLAIN, P); i++; continue; } // (a board takes two places)
      const len = 1.55 + R(k + 400) * 0.2;
      for (const e of [-1, 1]) { K.box([e * 0.04 - 0.036, 0, -0.008], [e * 0.04 + 0.036, len - 0.14, 0.006], c, KIND.PLAIN, P); K.box([e * 0.04 - 0.033, len - 0.14, -0.006], [e * 0.04 + 0.033, len, 0.008], d, KIND.PLAIN, { ...P }); K.box([e * 0.04 - 0.028, 0.6, side > 0 ? 0.006 : -0.06], [e * 0.04 + 0.028, 0.9, side > 0 ? 0.06 : -0.008], TONES.black, KIND.PLAIN, P); }
      for (const e of [-0.085, 0.085]) K.add(new THREE.CylinderGeometry(0.008, 0.006, 1.15, 5).translate(e, 0.58, side * 0.02), TONES.steel, KIND.METAL, P);
    }
  });
  // the deck chairs: a beech frame, a length of cloth hung in it
  TERRACE.chairs.forEach(([s, o], i) => {
    const P = { at: [s, 0, o], turn: (R(i + 7) - 0.5) * 0.24 }, pts = [[-0.62, 0.92], [-0.42, 0.66], [-0.18, 0.42], [0.06, 0.31], [0.3, 0.3], [0.52, 0.36]], p = [], t = [], tone = i % 2 ? TONES.cream : TONES.cushion;
    for (let k = 1; k < pts.length; k++) { const [[z0, y0], [z1, y1]] = [pts[k - 1], pts[k]], q = [[-0.27, y0, z0], [0.27, y0, z0], [0.27, y1, z1], [-0.27, y1, z1]]; for (const j of [0, 2, 1, 0, 3, 2, 0, 1, 2, 0, 2, 3]) { p.push(...q[j]); t.push(q[j][0], q[j][2]); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.computeVertexNormals();
    K.add(g, tone, KIND.CLOTH, P);
    const bar = (a, b, x) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); K.add(new THREE.BoxGeometry(0.03, 0.045, d).rotateX(-Math.atan2(b[1] - a[1], b[0] - a[0])).translate(x, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2), TONES.honey, KIND.PLAIN, P); };
    for (const x of [-0.3, 0.3]) { bar([-0.64, 0.94], [0.5, 0.02], x); bar([-0.55, 0.02], [0.54, 0.38], x * 0.9); }
    for (const [z, y] of [[-0.62, 0.92], [0.52, 0.36], [0.45, 0.05]]) K.box([-0.31, y - 0.018, z - 0.018], [0.31, y + 0.018, z + 0.018], TONES.honey, KIND.PLAIN, P);
  });
  return K.geometry();
}

// --- The paint ---------------------------------------------------------------------------------------------------------------
/** How much snow lies on what nobody has swept (0 … 1) */
const lying = uniform(0);
function paint() {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), own = attribute('color', 'vec3'), kind = attribute('kind', 'float'), U = uv(), one = float(1);
  const is = (k) => step(kind.sub(k).abs(), float(0.5)), deck = is(KIND.DECK), wood = is(KIND.WOOD).max(deck), cloth = is(KIND.CLOTH), metal = is(KIND.METAL), stone = is(KIND.STONE), close = fade(9, 30), mid = fade(25, 90);
  // the boards: each its own grey, the grain along it, a dark joint between the deck's (0.145 m wide, along the front)
  const across = U.x.div(0.145), board = floor(across), end = floor(U.y.div(4.2).add(hash(board).mul(7))), tone = hash(board.mul(3.7).add(end.mul(11.3))).sub(0.5);
  const grain = SMALL ? float(0) : mx_noise_float(vec2(U.x.mul(52), U.y.mul(1.6))).mul(close), gap = smoothstep(0.43, 0.47, fract(across).sub(0.5).abs()).max(smoothstep(0.006, 0.002, fract(U.y.div(4.2).add(hash(board).mul(7))).sub(0.5).abs().mul(4.2))).mul(deck).mul(mix(float(0.35), one, mid));
  let c = own.mul(mix(one, tone.mul(0.26).add(1).add(grain.mul(0.34)), wood));
  c = mix(c, vec3(0.045, 0.04, 0.036), gap.mul(0.85));
  c = mix(c, c.mul(SMALL ? one : mx_noise_float(positionWorld.mul(vec3(5, 9, 5))).mul(0.14).add(mx_noise_float(positionWorld.mul(1.3)).mul(0.16)).add(1)), stone);
  // the snow: trodden into the boards all winter, in drifts along the edges; on tables and seats what fell since they were swept
  const up = smoothstep(0.55, 0.9, normalWorld.y), worn = (SMALL ? hash(floor(U.mul(2)).dot(vec2(1, 57))).sub(0.5) : mx_noise_float(U.mul(0.55)).add(mx_noise_float(U.mul(2.3)).mul(0.4))), edge = smoothstep(10.3, 11.5, U.x).max(smoothstep(1.1, 0.2, U.x)).mul(0.7);
  const floorSnow = smoothstep(0.05, 0.4, worn.add(edge).add(lying.mul(0.9)).add(0.12)).mul(one.sub(gap.mul(0.5).mul(lying.oneMinus()))).mul(winter);
  const snow = mix(up.mul(smoothstep(0.1, 0.7, lying)), floorSnow, deck).clamp(0, 1);
  m.colorNode = mix(c, color(0xe9eef4).mul(0.92), snow.mul(0.94));
  m.roughnessNode = mix(mix(mix(float(0.42), float(0.88), wood.max(stone).max(cloth)), float(0.38), metal), float(0.85), snow);
  m.metalnessNode = metal.mul(0.55).mul(snow.oneMinus());
  // (the cloth of an open parasol lets the sun through: from below it glows)
  m.emissiveNode = own.mul(cloth).mul(smoothstep(-0.2, -0.7, normalWorld.y)).mul(uSun).mul(0.45);
  return m;
}
const uSun = uniform(0);

// --- The panorama ------------------------------------------------------------------------------------------------------------
function boardCanvas(W, H) { const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; return { canvas, g: canvas.getContext('2d') }; }
function panorama() {
  const W = 1024, H = 336, { canvas: c, g } = boardCanvas(W, H), { from: FROM, to: TO } = PANORAMA, line = PANORAMA.line.map((el, i, all) => ({ az: FROM + ((TO - FROM) * i) / (all.length - 1), el })), peaks = PANORAMA.peaks.map(([name, height, az, el]) => ({ name, height, az, el })), X = (az) => 24 + ((az - FROM) / (TO - FROM)) * (W - 48), els = line.map((q) => q.el), lo = Math.min(...els), hi = Math.max(...els), E = (el) => 236 - ((el - lo) / (hi - lo || 1)) * 62;
  g.fillStyle = '#dfeaf2'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#5f7f78'; g.beginPath(); g.moveTo(24, 268); for (const q of line) g.lineTo(X(q.az), E(q.el)); g.lineTo(W - 24, 268); g.fill();
  g.strokeStyle = '#1e3140'; g.lineWidth = 2.5; g.beginPath(); line.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](X(q.az), E(q.el))); g.stroke();
  // the names stand on their summits, the highest first, where there is room
  const taken = []; g.fillStyle = '#16232d'; g.font = '600 15px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'left';
  for (const p of peaks.sort((a, b) => b.height - a.height)) {
    const x = X(p.az); if (taken.some((t) => Math.abs(t - x) < 27) || taken.length > 34) continue; taken.push(x);
    g.strokeStyle = '#3a4a55'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, E(p.el) - 3); g.lineTo(x, 158); g.stroke();
    g.save(); g.translate(x + 5, 152); g.rotate(-Math.PI / 2.6); g.fillText(`${p.name} ${p.height}`, 0, 0, 158); g.restore();
  }
  g.fillStyle = '#1b4f63'; g.fillRect(0, 282, W, 54); g.fillStyle = '#fff'; g.font = '700 30px "Helvetica Neue", Arial, sans-serif'; g.fillText('Weissfluhjoch 2662 m ü. M.', 26, 320); g.textAlign = 'right'; g.font = '500 22px "Helvetica Neue", Arial, sans-serif'; g.fillText('SO                 S                 SW', W - 26, 319);
  const [[bs, bo], [cs, co]] = TERRACE.board, l = Math.hypot(cs - bs, co - bo), mesh = new THREE.Mesh(new THREE.PlaneGeometry(l, 0.52), new THREE.MeshStandardNodeMaterial({ map: canvasTexture(c), roughness: 0.3 })), [x, z] = at((bs + cs) / 2, (bo + co) / 2);
  // (it leans towards who stands before it, their back to the house)
  mesh.geometry.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-Math.PI / 2 + 0.55, AXIS - Math.atan2(co - bo, cs - bs) + Math.PI, 0, 'YXZ')).setPosition(x, Y + 1.03, z));
  mesh.name = 'Weissfluhjoch panorama'; mesh.receiveShadow = true;
  return mesh;
}

// --- The guests --------------------------------------------------------------------------------------------------------------
/** The places: [{ s, o, yaw (in the frame), pose, table }] */
export function places() {
  const out = [];
  TABLES.forEach((t, k) => { const per = t.len > 2 ? 4 : 2, off = t.seats === 'bench' ? 0.64 : 0.66; for (let i = 0; i < per; i++) for (const e of [-1, 1]) out.push({ s: t.s + e * off, o: t.o + ((i + 0.5) / per - 0.5) * (t.len - 0.1), yaw: (-e * Math.PI) / 2, pose: 'bench', table: k }); });
  return out;
}
const STANDING = [[10.4, 11.15, 0.1, 'stand'], [14.9, 11.1, -0.3, 'phone'], [21.3, 11.1, 0.35, 'stand'], [15.4, 7.75, 1.3, 'drink'], [16.3, 7.85, -1.6, 'stand'], [5.3, 9.6, 0.25, 'stand']];
const MINUTE = { from: 9 * 60 + 15, to: 16 * 60 + 40 };
/** How full the terrace is (0 … 1) in a weather ({ overcast, fog, rain, snow, wind }) at a minute of the day */
export function crowdShare(w, minute) {
  if (minute < MINUTE.from || minute > MINUTE.to || w.rain > 0.1 || w.snow > 0.1 || w.wind > 0.62) return 0;
  const sun = w.fog > 0.7 ? 0.9 : 1 - w.overcast; // (the fog lies in the valley: up here the sun shines)
  return sun < 0.3 ? 0.08 : sun * (minute > 11.5 * 60 && minute < 14.5 * 60 ? 0.72 : 0.45);
}
/** Whether the parasols are open */
export const shadeWanted = (w, minute) => minute > MINUTE.from && minute < MINUTE.to + 30 && w.overcast < 0.3 && w.wind < 0.4 && w.rain < 0.05 && w.snow < 0.05 && w.fog < 0.3;

/** Builds it into `scene`: { group, colliders, update(dt, { eye, player, mode, weather, minute, running }) } */
export function buildJochTerrace(scene, { controllers = () => null } = {}) {
  const root = new THREE.Group(), colliders = [], winterOnly = [];
  root.name = 'Weissfluhjoch terrace'; root.userData.terrain = 'absolute'; root.visible = false;
  const wall = (list, a, b, w, h) => list.push(upright(at(...a), at(...b), w, Y - 0.3, Y + h));
  for (const t of TABLES) wall(colliders, [t.s, t.o - t.len / 2], [t.s, t.o + t.len / 2], 1.45, 0.76);
  for (const [s, o] of ROUND) wall(colliders, [s - 0.2, o], [s + 0.2, o], 0.4, 2.2);
  for (const { s, o } of LARGE) wall(colliders, [s - 0.1, o], [s + 0.1, o], 0.2, 2.2);
  wall(colliders, [14.45, 5.0], [14.45, 7.5], 0.95, 1.5); wall(colliders, [15.32, 5.05], [15.32, 5.5], 0.45, 1); wall(colliders, [23.65, 5.0], [23.65, 6.9], 0.7, 1.15);
  for (const [s, a, b] of TERRACE.walls) wall(colliders, [s, a], [s, b], 0.32, 0.84);
  wall(colliders, SCREEN[0], SCREEN[1], 0.1, 2.3); wall(colliders, TERRACE.board[0], TERRACE.board[1], 0.4, 1.1); wall(colliders, [TERRACE.telescope[0] - 0.15, TERRACE.telescope[1]], [TERRACE.telescope[0] + 0.15, TERRACE.telescope[1]], 0.3, 1.5);
  for (const [s, o] of TERRACE.racks) wall(winterOnly, [s, o], [s + 2, o], 0.8, 1.2);
  for (const [s, o] of TERRACE.chairs) wall(winterOnly, [s, o - 0.6], [s, o + 0.5], 0.6, 0.5);

  let built = null, crowd = null, solid = false, wait = 0;
  function build() {
    const material = paint(), add = (g, m, name, shadow = true) => { const mesh = new THREE.Mesh(g, m); mesh.name = `Weissfluhjoch ${name}`; mesh.castShadow = shadow; mesh.receiveShadow = true; root.add(mesh); return mesh; };
    add(furniture(), material, 'furniture');
    const P = (s, o, y) => { const [x, z] = at(s, o); return new THREE.Vector3(x, Y + y, z); }, [a, b] = SCREEN, pane = new THREE.BufferGeometry().setFromPoints([P(...a, 0.1), P(...b, 0.1), P(...b, 2.24), P(...a, 0.1), P(...b, 2.24), P(...a, 2.24)]);
    pane.computeVertexNormals();
    add(pane, new THREE.MeshStandardNodeMaterial({ color: 0x9fb4b4, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false }), 'screen', false).renderOrder = 2;
    root.add(panorama());
    built = { open: add(parasols(true), material, 'parasols'), shut: add(parasols(false), material, 'parasols furled'), cold: null, material, add };
  }
  function invite(share, cold, sunny) {
    let seed = 4711 + Math.round(share * 100) + (cold ? 9 : 0);
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, list = [], busy = new Map();
    const come = (p) => { const [x, z] = at(p.s, p.o), yaw = AXIS + p.yaw + (rand() - 0.5) * 0.3; list.push({ jump: 0, sway: p.pose === 'bench' ? 0.01 : 0.02, beat: 1.2, ...somebody(rand, cold ? 'winter' : 'summer'), x, y: Y, z, yaw, pose: p.pose, lit: false, fixed: p.pose === 'bench' }); };
    // (they come in twos and fours: a table is taken from its rail end on, or not at all)
    const seats = places(), byTable = TABLES.map((_, k) => seats.filter((p) => p.table === k));
    for (const [k, mine] of byTable.entries()) { const party = rand() < share * 1.15 ? Math.min(mine.length, 2 + Math.floor(rand() * 4 * Math.min(1, share * 1.5))) : 0; if (!party) continue; mine.sort((p, q) => q.o - p.o).slice(0, party).forEach((p, i) => { if (SMALL && i > 2) return; come(p); busy.set(k, [...(busy.get(k) || []), p]); }); }
    STANDING.forEach(([s, o, yaw, pose], i) => { if (rand() < share * 1.3 && !(SMALL && i % 2)) come({ s, o, yaw, pose }); });
    const group = new THREE.Group(); group.name = 'Weissfluhjoch guests';
    for (const m of crowdMeshes(list, group.name)) group.add(m);
    // what they have before them: a glass each, plates at noon, helmets and sunglasses' cases in winter
    const K = new Pieces(), BEER = [0.5, 0.26, 0.03], WATER = [0.5, 0.56, 0.58];
    for (const [k, mine] of busy) for (const p of mine) {
      const t = TABLES[k], e = Math.sign(p.s - t.s), x = t.s + e * 0.2, n = Math.floor(rand() * 4);
      K.add(new THREE.CylinderGeometry(0.036, 0.03, 0.15, 10).translate(0, 0.831, 0), n ? BEER : WATER, KIND.METAL, { at: [x, 0, p.o + 0.15] });
      if (n > 1) { K.add(new THREE.CylinderGeometry(0.125, 0.085, 0.02, 14).translate(0, 0.766, 0), [0.72, 0.72, 0.7], KIND.PLAIN, { at: [x + e * 0.02, 0, p.o - 0.06] }); K.add(new THREE.SphereGeometry(0.075, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 1).translate(0, 0.774, 0), n > 2 ? [0.42, 0.24, 0.07] : [0.5, 0.33, 0.1], KIND.PLAIN, { at: [x + e * 0.02, 0, p.o - 0.06] }); }
      if (cold && rand() < 0.7) K.add(new THREE.SphereGeometry(0.135, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.56).scale(1, 1, 1.18).translate(0, 0.79, 0), [lin(0x17181b), lin(0xe5e6e4), lin(0xb3201f), lin(0x1d4f9a)][Math.floor(rand() * 4)], KIND.PLAIN, { at: [t.s - e * 0.04, 0, p.o - 0.2 * e], turn: rand() * 6 });
    }
    if (K.list.length) { const mesh = new THREE.Mesh(K.geometry(), built.material); mesh.name = 'Weissfluhjoch glasses'; mesh.receiveShadow = true; group.add(mesh); }
    root.add(group);
    const set = { name: group.name, crowd: list, ground: () => Y, y: Y }, live = new LivePeople(set);
    root.add(live.group);
    return { group, live, cold, sunny, share };
  }
  function letGo() {
    if (!crowd) return;
    crowd.live.release(); crowd.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.dispose?.(); } }); crowd.group.removeFromParent(); crowd.live.group.removeFromParent(); crowd = null;
  }
  scene.add(root);
  const [cx, cz] = at(15, 6);
  return {
    group: root, colliders,
    update(dt, { eye, player, mode, weather, minute, running = true }) {
      const d = eye ? Math.hypot(eye.x - cx, eye.y - Y, eye.z - cz) : Infinity, cold = isWinter();
      if (d < NEAR && !built) build();
      const first = d < NEAR && !root.visible;
      root.visible = !!built && d < NEAR;
      // (the racks and the deck chairs stand in one's way in winter only)
      if (d < NEAR && cold !== solid && controllers()) { solid = cold; if (cold) controllers().addColliders(winterOnly); else controllers().removeColliders(winterOnly); }
      if (!root.visible) { letGo(); return; }
      if (cold && !built.cold) built.cold = built.add(winterThings(), built.material, 'skis');
      if (built.cold) built.cold.visible = cold;
      const open = shadeWanted(weather, minute);
      built.open.visible = open; built.shut.visible = !open; uSun.value = open ? 1 - weather.overcast : 0;
      // the snow: it gathers while it falls and overnight; swept when they open
      const served = running && minute > MINUTE.from - 45 && minute < MINUTE.to, want = !cold ? 0 : weather.snow > 0.15 ? 1 : served ? 0 : lying.value;
      lying.value += first ? want - lying.value : Math.max(-dt * 0.08, Math.min(dt * 0.04, want - lying.value));
      // the guests: asked again every few seconds, sent home when the sky turns
      if ((wait -= dt) <= 0 || first) {
        wait = 4;
        const share = d < PEOPLE && running ? crowdShare(weather, minute) : 0, step4 = Math.round(share * 8) / 8;
        if (crowd && (!share || crowd.cold !== cold || (Math.abs(crowd.share - step4) > 0.2 && d > 45))) letGo();
        if (share && !crowd) crowd = invite(Math.max(0.1, step4), cold, open);
      }
      if (crowd) crowd.live.update(dt, { player, mode }, () => true);
    }
  };
}
