import { GROUND_MARKINGS } from './ground-markings-data.js';
import { FILISUR_LOTS } from './filisur-station-data.js';
import { VILLAGE_CELLS } from './village-grounds-data.js';

// js/ground-markings-area.js — where the road paint was read from the aerial photo (js/ground-markings-data.js,
// tools/trace-ground.mjs --layer markings, drawn anew by rule by tools/markings-clean.mjs): there js/vector-ground.js
// draws it, and the markings made in the game (js/road-paint.js from the road network, js/city-grid.js centre lines, BUS
// lettering and OSM crossings) step back. And the decoding of that data: a cell's file, the rows of a car park's bays.

// (`fill` cells hold only the asphalt strips round a car park outside the traced town: no paint, the game's own stays)
/** Every cell with a file of its own: the traced ones, and the villages' (tools/village-grounds.mjs), which hold yards alone */
export const GROUND_CELLS = [...(GROUND_MARKINGS.cells || []), ...VILLAGE_CELLS];
const BOXES = (GROUND_MARKINGS.cells || []).filter((c) => !c.fill).map((c) => c.box);

const CELLS = new Map(); // (the boxes by 120 m cell: asked for each piece of the town's paint)
for (const b of BOXES) for (let i = Math.floor(b[0] / 120); i <= Math.floor(b[2] / 120); i++) for (let j = Math.floor(b[1] / 120); j <= Math.floor(b[3] / 120); j++) {
  const key = i * 100000 + j;
  if (!CELLS.has(key)) CELLS.set(key, []);
  CELLS.get(key).push(b);
}

/** Whether the paint at (x, z) is traced */
export const tracedMarkings = (x, z) => !!CELLS.get(Math.floor(x / 120) * 100000 + Math.floor(z / 120))?.some((b) => x >= b[0] && x < b[2] && z >= b[1] && z < b[3]);

/**
 * `geometry` (flat, any index) without the triangles whose centre lies where the paint is traced: the same object when
 * none does, a new non-indexed geometry otherwise (null when nothing is left)
 */
export function withoutTraced(geometry) {
  if (!BOXES.length) return geometry;
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const p = flat.attributes.position, n = p.count / 3, keep = [];
  for (let t = 0; t < n; t++) {
    const x = (p.getX(3 * t) + p.getX(3 * t + 1) + p.getX(3 * t + 2)) / 3, z = (p.getZ(3 * t) + p.getZ(3 * t + 1) + p.getZ(3 * t + 2)) / 3;
    if (!tracedMarkings(x, z)) keep.push(t);
  }
  if (keep.length === n) { if (flat !== geometry) flat.dispose(); return geometry; }
  const out = flat.clone();
  for (const [name, a] of Object.entries(flat.attributes)) {
    const s = a.itemSize, arr = new a.array.constructor(keep.length * 3 * s);
    keep.forEach((t, k) => arr.set(a.array.subarray(t * 3 * s, (t + 1) * 3 * s), k * 3 * s));
    out.setAttribute(name, new a.constructor(arr, s, a.normalized));
  }
  if (flat !== geometry) flat.dispose();
  return keep.length ? out : null;
}

/** A cell's file decoded: its points stored as whole multiples of `q` metres from the cell's corner `o` */
export function decodeMarkingsCell(id, file) {
  const [ox, oz] = file.o, q = file.q, dec = (a) => a.map((v, i) => v * q + (i % 2 ? oz : ox));
  return {
    id, box: [ox, oz, ox + 120, oz + 120],
    surfaces: (file.surfaces || []).map((f) => ({ kind: f.kind, ring: dec(f.ring), ...(f.holes ? { holes: f.holes.map(dec) } : {}) })),
    lines: (file.lines || []).map((l) => ({ c: l.c, w: l.w, pts: dec(l.pts), ...(l.d ? { d: l.d } : {}) })), // (d: [period m, duty])
    fills: (file.fills || []).map((f) => ({ c: f.c, ring: dec(f.ring), ...(f.holes ? { holes: f.holes.map(dec) } : {}) }))
  };
}


/**
 * The bays of rows [x, z of the first, dx, dz to the next, angle, width, length, a digit per bay: 1 a car stands in it]
 * as [{ x, z, ux, uz (out onto the aisle), w, l, occupied, shared }] (`shared`: the side, -1 or 1, whose line the bay
 * before it in the row has drawn; 0 for a row's first)
 */
export function rowBays(rows) {
  const out = [];
  let last = null; // (round a bend each bay is a row of its own: it shares its side with the one before it all the same)
  for (const [x, z, dx, dz, angle, w, l, cars] of rows) {
    const ux = Math.sin(angle), uz = Math.cos(angle), across = dz * ux - dx * uz;
    const back = Math.abs(across) < w / 2 ? 0 : across > 0 ? -1 : 1; // (0: parallel parking, the bays end to end)
    const beside = last && l > 2 * w - 0.5 && Math.hypot(x - last.x, z - last.z) < w * 1.25 && ux * last.ux + uz * last.uz > 0.94 ? (Math.sign((last.z - z) * ux - (last.x - x) * uz) || 0) : 0;
    for (let k = 0; k < cars.length; k++) out.push((last = { x: x + dx * k, z: z + dz * k, ux, uz, w, l, occupied: cars[k] === '1', shared: k ? back : beside }));
  }
  return out;
}
/** The rows of bays of a car park: its own (a traced one) or, by its id, those worked out for OSM's (lotRows) */
export const lotRowsOf = (lot) => lot.rows || FILISUR_LOTS[lot.id] || GROUND_MARKINGS.lotRows?.[lot.id]?.rows || [];
/** The colour its lines are painted in on the photo ('w', 'y'), or null */
export const lotPaint = (lot) => lot.c || GROUND_MARKINGS.lotRows?.[lot.id]?.c || null;

// The bays beside the streets by 40 m square (js/pedestrian-routes.js: nobody walks through a parked car)
const NEAR_CELL = 40;
let nearBays = null;
function bayCells() {
  if (nearBays) return nearBays;
  nearBays = new Map();
  const rows = [...(GROUND_MARKINGS.cells || []).flatMap((c) => c.lots || []).flatMap((l) => l.rows || []), ...Object.values(GROUND_MARKINGS.lotRows || {}).flatMap((l) => l.rows), ...Object.values(FILISUR_LOTS).flat()];
  for (const b of rowBays(rows)) { const k = `${Math.floor(b.x / NEAR_CELL)},${Math.floor(b.z / NEAR_CELL)}`; if (!nearBays.has(k)) nearBays.set(k, []); nearBays.get(k).push(b); }
  return nearBays;
}
/**
 * The bays that a line from (x, z) along (dx, dz) for `len` metres runs through or passes within `room` m: [{ t0, t1
 * (where along it), near, far (how far off the line, to the side (-dz, dx), the bay reaches) }]
 */
export function baysOnLine(x, z, dx, dz, len, room = 0.4) {
  const cells = bayCells(), out = [], done = new Set();
  for (let t = 0; t <= len + NEAR_CELL; t += NEAR_CELL / 2) {
    const px = x + dx * Math.min(t, len), pz = z + dz * Math.min(t, len);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const k = `${Math.floor(px / NEAR_CELL) + i},${Math.floor(pz / NEAR_CELL) + j}`;
      if (done.has(k)) continue;
      done.add(k);
      for (const b of cells.get(k) || []) {
        const rx = b.x - x, rz = b.z - z, at = rx * dx + rz * dz, side = -rx * dz + rz * dx;
        const c = Math.abs(b.ux * dx + b.uz * dz), s = Math.abs(b.ux * dz - b.uz * dx), along = (c * b.l + s * b.w) / 2, off = (s * b.l + c * b.w) / 2;
        if (at + along < 0 || at - along > len || side - off > room || side + off < -room) continue;
        out.push({ t0: at - along, t1: at + along, near: side - off, far: side + off });
      }
    }
  }
  return out;
}

/** Whether (x, z) lies in a parking bay, or within `pad` m of one (js/city-grid.js: no street lamp stands there) */
export function inParkingBay(x, z, pad = 0) {
  const cells = bayCells(), i = Math.floor(x / NEAR_CELL), j = Math.floor(z / NEAR_CELL);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of cells.get(`${i + a},${j + b}`) || []) {
    const dx = x - q.x, dz = z - q.z;
    if (Math.abs(dx * q.ux + dz * q.uz) < q.l / 2 + pad && Math.abs(dx * q.uz - dz * q.ux) < q.w / 2 + pad) return true;
  }
  return false;
}
