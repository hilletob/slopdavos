// js/pischa-deck-data.js — the parking deck of the Pischabahn at Dörfji, between the Flüelapassstrasse and the yard behind
// it (inside OpenStreetMap's car park w255807585): a concrete deck on columns, 120 m long and 15.5 m wide, kinked twice,
// with cars on its roof and on the storey under it. Pure data and maths (js/pischa-deck.js builds it, js/parking.js takes
// its bays, the tests use it as well).
//
// Measured: the outline, the notch of the stairs and the ramp on swisstopo's SWISSIMAGE aerial photo; the deck's heights on
// swissSURFACE3D (2020: 246.2 at the west end, 240.7 at the east one, falling 0.55 m across towards the road). Seen on the
// photographs from the cable car: the pale deck, the dark opening under its yard side. Not surveyed, nor on a photograph:
// the storey below. Its floor lies 3.05 m under the deck, level with the ground at both its ends, where the cars drive in;
// the columns, the bays and the railings are laid out by rule.
import { bayKey } from './hijack.js';

export const PISCHA_LOT_ID = 'w255807585';
/** The aisle of the lower storey and the ramp, which the game draws here (left out by tools/build-davos-geodata.mjs) */
export const PISCHA_DECK_WAYS = ['w255807599', 'w255807615'];

// The long edges, from the west end to the east one: [x, z, the deck's height]
export const YARD_EDGE = [[4899, -981.8, 246.2], [4936.7, -953.3, 243.95], [4962.1, -931.7, 242.5], [5006.25, -909.2, 240.75]];
export const ROAD_EDGE = [[4889.2, -968.75, 245.6], [4926.25, -941, 243.45], [4956.25, -917.5, 241.97], [4997.5, -896.25, 240.25]];
export const PIECES = 3;
export const STOREY = 3.05, SLAB = 0.38, PAVED = 0.09; // (PAVED: the drawn surfaces over the height one stands on, js/drawn-ground.js LOT_TOP)

const lerp = (a, b, t) => a + (b - a) * t;
const pieceLength = (i) => (Math.hypot(YARD_EDGE[i + 1][0] - YARD_EDGE[i][0], YARD_EDGE[i + 1][1] - YARD_EDGE[i][1])
  + Math.hypot(ROAD_EDGE[i + 1][0] - ROAD_EDGE[i][0], ROAD_EDGE[i + 1][1] - ROAD_EDGE[i][1])) / 2;
export const LENGTHS = [0, 1, 2].map(pieceLength);
export const WIDTH = 15.7;

/** The point of piece `i` at the share `t` along it (west to east) and `s` across it (0 the yard's edge, 1 the road's) */
export function deckPoint(i, t, s) {
  const [a, b, c, d] = [YARD_EDGE[i], YARD_EDGE[i + 1], ROAD_EDGE[i], ROAD_EDGE[i + 1]];
  return [lerp(lerp(a[0], b[0], t), lerp(c[0], d[0], t), s), lerp(lerp(a[1], b[1], t), lerp(c[1], d[1], t), s)];
}
const lineDistance = (a, b, x, z) => ((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1]);
const CORNERS = [0, 1, 2].map((i) => ({ a: YARD_EDGE[i], b: YARD_EDGE[i + 1], c: ROAD_EDGE[i], d: ROAD_EDGE[i + 1] }));
/** Where (x, z) lies on the deck: { i, t, s }, or null outside it (`pad`: m the outline is taken wider) */
export function locate(x, z, pad = 0) {
  if (x < 4886 || x > 5010 || z < -986 || z > -892) return null;
  for (let i = 0; i < PIECES; i++) {
    const { a, b, c, d } = CORNERS[i];
    // (how far from the yard's edge, the road's edge, the west and the east end, inwards)
    const yard = lineDistance(a, b, x, z), road = -lineDistance(c, d, x, z), west = -lineDistance(a, c, x, z), east = lineDistance(b, d, x, z);
    if (yard < -pad || road < -pad || west < (i ? -1e-9 : -pad) || east < (i < PIECES - 1 ? -1e-9 : -pad)) continue;
    let t = west / (west + east), s = yard / (yard + road);
    // (the pieces are no rectangles, the middle one 5 m longer on the road's side: two steps of Newton's to the exact place)
    for (let k = 0; k < 2; k++) {
      const [px, pz] = deckPoint(i, t, s), rx = x - px, rz = z - pz;
      const tx = lerp(b[0] - a[0], d[0] - c[0], s), tz = lerp(b[1] - a[1], d[1] - c[1], s), sx = lerp(c[0] - a[0], d[0] - b[0], t), sz = lerp(c[1] - a[1], d[1] - b[1], t);
      const det = tx * sz - tz * sx;
      t += (rx * sz - rz * sx) / det; s += (rz * tx - rx * tz) / det;
    }
    return { i, t: Math.max(0, Math.min(1, t)), s: Math.max(0, Math.min(1, s)) };
  }
  return null;
}
const slopeAt = ({ i, t, s }) => lerp(lerp(YARD_EDGE[i][2], YARD_EDGE[i + 1][2], t), lerp(ROAD_EDGE[i][2], ROAD_EDGE[i + 1][2], t), s);

// The stairs' notch in the first piece's yard edge (m along the piece and across it): down from its east end
export const STAIRS = { from: 25, foot: 31, to: 36.6, depth: 3.4 };
const inStairs = (p) => p.i === 0 && p.s * WIDTH < STAIRS.depth && p.t * LENGTHS[0] > STAIRS.from && p.t * LENGTHS[0] < STAIRS.to;
/** The deck's height at (x, z): NaN off it and in the stairs' notch */
export function deckAt(x, z) {
  const p = locate(x, z);
  return !p || inStairs(p) ? NaN : slopeAt(p);
}
// The storey's floor: parallel to the deck, but let down or up to the ground at both ends over ENTRY m
const ENTRY = 9;
/** The height of the lower storey's floor (in the notch: the stairs), `ground(x, z)` the terrain; NaN outside */
export function floorAt(x, z, ground) {
  const p = locate(x, z);
  if (!p) return NaN;
  let y = slopeAt(p) - STOREY;
  const m = p.t * LENGTHS[p.i];
  for (const [i, end, d, out] of [[0, 0, p.i === 0 ? m : Infinity, -0.25], [2, 1, p.i === 2 ? LENGTHS[2] - m : Infinity, 0.25]]) {
    if (d >= ENTRY) continue;
    const [ex, ez] = deckPoint(i, end + out / LENGTHS[i], p.s), base = slopeAt({ i, t: end, s: p.s }) - STOREY;
    const k = 1 - d / ENTRY, step = Math.max(-1.25, Math.min(0.9, ground(ex, ez) + 0.02 - base));
    y += step * k * k * (3 - 2 * k);
  }
  if (inStairs(p) && m > STAIRS.foot) y = lerp(y, slopeAt(p), Math.min(1, Math.ceil((m - STAIRS.foot) / 0.31) * 0.31 / (STAIRS.to - STAIRS.foot)));
  return y;
}

/** The outline as one ring of [x, z] (`grow` m wider), and what is cut out of the terrain: a rectangle per piece */
export const deckOutline = () => [...YARD_EDGE, ...[...ROAD_EDGE].reverse()].map(([x, z]) => [x, z]);
export const DECK_CUTS = [0, 1, 2].map((i) => {
  // (each a little into the next, so that no sliver of ground stays at the kinks)
  const over = (k) => (k ? 0.35 : 0) / LENGTHS[i], a = deckPoint(i, i ? -over(1) : 0, 0.5), b = deckPoint(i, 1 + (i < 2 ? over(1) : 0), 0.5);
  return { ax: a[0], az: a[1], bx: b[0], bz: b[1], half: WIDTH / 2 };
});

// The ramp from the yard up to the deck: 6 m wide on the first piece's edge, 7 m out into the yard
export const RAMP = { from: 40.4, to: 46.4, out: 7 };
export function rampPoint(m, out) {
  const [ax, az] = deckPoint(0, m / LENGTHS[0], 0), [bx, bz] = deckPoint(0, m / LENGTHS[0], 1), L = Math.hypot(bx - ax, bz - az);
  return [ax - ((bx - ax) / L) * out, az - ((bz - az) / L) * out];
}
export const rampRing = () => [rampPoint(RAMP.from, -0.05), rampPoint(RAMP.to, -0.05), rampPoint(RAMP.to, RAMP.out), rampPoint(RAMP.from, RAMP.out)];
/** The ramp's height, from the deck's edge down (or up) to the ground `ground(x, z)` at its foot */
export function rampAt(x, z, ground) {
  const [a, b, c, d] = rampRing(), wx = b[0] - a[0], wz = b[1] - a[1], ox = d[0] - a[0], oz = d[1] - a[1];
  const across = ((x - a[0]) * wx + (z - a[1]) * wz) / (wx * wx + wz * wz), out = Math.max(0, Math.min(1, ((x - a[0]) * ox + (z - a[1]) * oz) / (ox * ox + oz * oz)));
  const m = lerp(RAMP.from, RAMP.to, across), top = slopeAt({ i: 0, t: m / LENGTHS[0], s: 0 });
  return lerp(top, ground(lerp(d[0], c[0], across), lerp(d[1], c[1], across)), out);
}

// --- The bays --------------------------------------------------------------------------------------------------------
function hash(n) {
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
const BAY = 2.5, DEEP = 5;
export const COLUMN_EVERY = 3 * BAY;
/** Where the rows of bays begin in piece `i`, m along it, and how many bays a row has (clear of the kinks and of the ends) */
export function rowOf(i) {
  const free = LENGTHS[i] - 3, n = Math.floor(free / BAY);
  return { from: (LENGTHS[i] - n * BAY) / 2, n };
}
/** The bays of both storeys as js/parking.js lays them: along both edges, square to them, the aisle between */
export const DECK_BAYS = [];
for (const storey of ['roof', 'lower']) for (let i = 0; i < PIECES; i++) {
  const { from, n } = rowOf(i);
  for (const side of [0, 1]) for (let k = 0; k < n; k++) {
    const m = from + (k + 0.5) * BAY;
    if (i === 0 && !side) {
      // (none in the stairs' notch, before its foot and on the way up the ramp)
      if (m > STAIRS.from - 1.4 && m < STAIRS.to + 1.4) continue;
      if (storey === 'roof' && m > RAMP.from - 1.4) continue;
    }
    const out = DEEP / 2 + 0.35, [x, z] = deckPoint(i, m / LENGTHS[i], side ? 1 - out / WIDTH : out / WIDTH);
    const [ax, az] = deckPoint(i, m / LENGTHS[i], 0), [bx, bz] = deckPoint(i, m / LENGTHS[i], 1), L = Math.hypot(bx - ax, bz - az) * (side ? -1 : 1);
    const lower = storey === 'lower', seed = DECK_BAYS.length * 7919 + 101;
    DECK_BAYS.push({
      x: +x.toFixed(2), z: +z.toFixed(2), ux: (bx - ax) / L, uz: (bz - az) / L, w: BAY, l: DEEP,
      occupied: hash(seed) < (lower ? 0.6 : 0.42), kind: null, pitch: false, shared: 0, storey, stays: true,
      key: `${bayKey(x, z)}${lower ? ',lower' : ''}`
    });
  }
}

/** The columns under the deck: [x, z, i, m along the piece], in two rows between the bays and the aisle and along the road */
export const COLUMNS = [];
for (let i = 0; i < PIECES; i++) {
  const { from, n } = rowOf(i);
  for (let k = 0; k <= n; k += 3) for (const s of [0.35 / WIDTH, 1 - 0.35 / WIDTH]) {
    const m = from + k * BAY;
    if (i === 0 && s < 0.5 && m > STAIRS.from - 0.6 && m < STAIRS.to + 0.3) continue;
    COLUMNS.push([...deckPoint(i, m / LENGTHS[i], s), i, m]);
  }
}
/** Is (x, z) on the deck, its ramp or within `pad` m of them? (the yard's own bays keep clear) */
export function nearDeck(x, z, pad = 3.2) {
  if (locate(x, z, pad)) return true;
  const [a, b, , d] = rampRing(), W = Math.hypot(b[0] - a[0], b[1] - a[1]), O = Math.hypot(d[0] - a[0], d[1] - a[1]);
  const w = ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / W, o = ((x - a[0]) * (d[0] - a[0]) + (z - a[1]) * (d[1] - a[1])) / O;
  return w > -pad && w < W + pad && o > -pad && o < O + pad;
}
