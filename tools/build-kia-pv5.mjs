// Builds assets/models/kia-pv5.glb, the bodies of the traffic's Kia PV5s (js/kia-pv5.js), after
// "Kia Pv5" by teenlin3 (https://sketchfab.com/3d-models/kia-pv5-25dc3716894c4c5ba7b2789b7bdcd1de,
// https://sketchfab.com/teenlin3), CC BY 4.0 — the credit and licence stay in the file's asset.extras.
//
// The source is one closed skin of 1.5 M triangles, wheels, wipers, door handles and gibberish lettering moulded into it,
// too wide and too high for its length. It is not decimated (the flat panels would come out wavy) but measured: turned
// into the van's space (origin on the ground in the middle, z forward, y up, x to the left, metres) and stretched to the
// real car's data sheet (LENGTH ... below: the length piecewise, so that ends and axles lie right), then sampled with
// rays on a grid of ROWS x COLUMNS laid along the car's own lines: sill, wheel arches and flares, belt, windscreen base,
// roof edge. Both halves are averaged into one and mirrored. What is painted (glass, cladding, lamps, seams, plates) is
// js/kia-pv5.js' material, which knows the same lines.
// Three meshes: `body` (all of it, the passenger van's and the cargo van's), `high` (the high roof) and `cab` (up to the
// B pillar, for the box and the pickup), and a coarse stand-in of each for far away (`bodyFar` ...: a few rows and columns). POSITION float, NORMAL signed byte x 4, _PART unsigned byte, 16-bit indices.
// No dependencies.  Usage: node tools/build-kia-pv5.mjs [path/to/kia_pv5.glb]
// (the source, downloaded from Sketchfab as GLB, goes to tools/data/cache/kia-pv5/ by default)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PV5, FLARES, sillLine, claddingLine } from '../js/kia-pv5-shape.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.resolve(process.argv[2] || path.join(root, 'tools/data/cache/kia-pv5/kia_pv5.glb'));
const OUT = path.join(root, 'assets/models/kia-pv5.glb');
const PART = { BODY: 0, LINER: 7 };

// --- The source in the van's space ---------------------------------------------------------------------------------------
const file = fs.readFileSync(SRC);
const jsonLength = file.readUInt32LE(12), gltf = JSON.parse(file.toString('utf8', 20, 20 + jsonLength)), bin = 28 + jsonLength;
const read = (i, Type, size) => {
  const a = gltf.accessors[i], v = gltf.bufferViews[a.bufferView], at = file.byteOffset + bin + (v.byteOffset || 0) + (a.byteOffset || 0);
  return new Type(file.buffer.slice(at, at + a.count * size * Type.BYTES_PER_ELEMENT));
};
// (the source's own measures: x across, -y ahead, z up; ends and axles along y, the body's width over the flares, the
// roof's height without its beacon)
const SOURCE = { y: [-0.5356, -0.3306, 0.3364, 0.5609], width: 0.529, height: 0.4935 };
const LENGTHWISE = [PV5.zFront, PV5.axles[0], PV5.axles[1], PV5.zRear];
const along = (y) => {
  const s = SOURCE.y;
  const k = y < s[1] ? 0 : y < s[2] ? 1 : 2;
  return LENGTHWISE[k] + (LENGTHWISE[k + 1] - LENGTHWISE[k]) * (y - s[k]) / (s[k + 1] - s[k]);
};
const sx = 2 * PV5.halfWidth / SOURCE.width, sy = PV5.height / SOURCE.height;
const tris = []; // 9 numbers a triangle
for (const mesh of gltf.meshes) {
  const p = mesh.primitives[0], pos = read(p.attributes.POSITION, Float32Array, 3), idx = read(p.indices, Uint32Array, 1);
  const v = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) { v[i] = pos[i] * sx; v[i + 1] = pos[i + 2] * sy; v[i + 2] = along(pos[i + 1]); }
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    // (not the wheels, the mirrors, the beacon on the roof)
    const x = (v[a] + v[b] + v[c]) / 3, y = (v[a + 1] + v[b + 1] + v[c + 1]) / 3, z = (v[a + 2] + v[b + 2] + v[c + 2]) / 3;
    if (PV5.axles.some((az) => Math.hypot(z - az, y - PV5.wheelRadius) < 0.375) && Math.abs(x) > 0.6) continue;
    if (Math.abs(x) > 0.885 && y > 1.12 && y < 1.5 && z > 0.9) continue;
    if (y > 1.875 && z < -1.7 && Math.abs(x) < 0.35) continue;
    tris.push(v[a], v[a + 1], v[a + 2], v[b], v[b + 1], v[b + 2], v[c], v[c + 1], v[c + 2]);
  }
}
const T = Float32Array.from(tris);
// (by height, 1 cm bands: every ray is level)
const BAND = 0.01, bands = Array.from({ length: 220 }, () => []);
for (let t = 0; t < T.length; t += 9) {
  const lo = Math.max(0, Math.floor(Math.min(T[t + 1], T[t + 4], T[t + 7]) / BAND)), hi = Math.min(219, Math.floor(Math.max(T[t + 1], T[t + 4], T[t + 7]) / BAND));
  for (let b = lo; b <= hi; b++) bands[b].push(t);
}
/** The outermost skin along the ray from (ox, oy, oz) in direction d: the farthest hit's distance, or null */
function farthest(ox, oy, oz, [dx, dy, dz], list) {
  let best = -1;
  for (const t of list) {
    const e1x = T[t + 3] - T[t], e1y = T[t + 4] - T[t + 1], e1z = T[t + 5] - T[t + 2], e2x = T[t + 6] - T[t], e2y = T[t + 7] - T[t + 1], e2z = T[t + 8] - T[t + 2];
    const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-12) continue;
    const sx_ = ox - T[t], sy_ = oy - T[t + 1], sz_ = oz - T[t + 2], u = (sx_ * px + sy_ * py + sz_ * pz) / det;
    if (u < 0 || u > 1) continue;
    const qx = sy_ * e1z - sz_ * e1y, qy = sz_ * e1x - sx_ * e1z, qz = sx_ * e1y - sy_ * e1x, w = (dx * qx + dy * qy + dz * qz) / det;
    if (w < 0 || u + w > 1) continue;
    const d = (e2x * qx + e2y * qy + e2z * qz) / det;
    if (d > best) best = d;
  }
  return best > 0 ? best : null;
}
const median = (a) => { const s = a.filter((v) => v !== null).sort((p, q) => p - q); return s.length ? s[s.length >> 1] : null; };
/** The skin on a level ray, both halves and a few neighbours (the seams and grooves fall out of the median) */
function skin(ox, y, oz, dx, dz, spread = 0.012) {
  const out = [];
  for (const side of [1, -1]) for (const dy of [0, -spread, spread]) for (const s of [0, -spread, spread]) {
    const h = Math.min(1.93, y + dy);
    out.push(farthest(side * (ox + s * dz), h, oz - s * dx, [side * dx, 0, dz], bands[Math.floor(h / BAND)]));
  }
  const d = median(out);
  return d === null ? NaN : d;
}

// --- The grid: columns round the car from the middle of the nose to the middle of the tail, rows upwards ---------------------
const lerp = (a, b, k) => a + (b - a) * k, clamp01 = (v) => Math.max(0, Math.min(1, v));
const FRONT_Y = [0.245, 0.29, 0.42, 0.545, 0.565, 0.685, 0.705, 0.8, 0.93, 1.02, 1.05, 1.085, 1.17, 1.3, 1.36, 1.5, 1.64, 1.79, 1.835, 1.86];
const REAR_Y = [0.25, 0.3, 0.35, 0.37, 0.485, 0.5, 0.525, 0.64, 0.8, 0.95, 1.09, 1.13, 1.22, 1.36, 1.5, 1.64, 1.755, 1.8, 1.835, 1.86];
const ROWS = FRONT_Y.length;
const CORNER = 6; // columns round a corner
const FRONT_X = [0, 0.2, 0.4, 0.555, 0.58];
const REAR_X = [0, 0.25, 0.5, 0.7];
// (dense where the arches and the flares turn: at their ends both change quickest)
const ARCH = [0, 0.1, 0.19, 0.27, 0.335, 0.38, 0.4, 0.412], FLARE = [0.93, 0.98, 1.0];
const SIDE_Z = [0.72, 0.42, 0.15, PV5.cabRear, -0.4, -0.7, -2.04, -2.1,
  ...PV5.axles.flatMap((z) => ARCH.flatMap((d) => [z + d, z - d])), ...FLARES.flatMap(([z, half]) => FLARE.flatMap((k) => [z + k * half, z - k * half]))]
  .sort((a, b) => b - a).filter((z, k, all) => z < 1.995 && (k === 0 || all[k - 1] - z > 0.004));
const SIDE_ABOVE = [1.1, 1.13, 1.22, 1.36, 1.5, 1.64, 1.755, 1.8, 1.835, 1.86];
// The side's rows at z: sill or wheel arch, the cladding's edge (a row either side of it), the door, belt, window, roof edge
function sideY(z) {
  const e0 = sillLine(z), e1 = claddingLine(z), y = [e0, lerp(e0, e1, 0.3), lerp(e0, e1, 0.7), e1 - 0.012, e1 + 0.012];
  for (let k = 1; k <= 5; k++) y.push(lerp(e1 + 0.012, 1.1, k / 6));
  return [...y, ...SIDE_ABOVE];
}
// The windscreen leans back: the side's front end goes with it, what lies behind the B pillar stays
const PILLAR = 0.27; // m from the windscreen's edge back to where the side is flat
const leanEnd = 0.42, lowEnd = SIDE_Z[0];
// (below the belt the side reaches to the bumper's corner, above it as far as the windscreen lets it)
const sideFront = SIDE_ABOVE.map((y) => Math.min(lowEnd, skin(0.6, y, 0, 0, 1) - PILLAR));
const frontOf = (i) => { const k = i - (ROWS - SIDE_ABOVE.length); return sideFront[k] ?? lerp(lowEnd, sideFront[0], Math.max(0, k + 6) / 6); }; // (the rows over the flare lead over to it)
const rearLean = -1.96, rearEnd = SIDE_Z[SIDE_Z.length - 1];
const rearOf = (y) => Math.max(rearEnd, -skin(0.6, y, 0, 0, -1) + 0.17);
const sideZ = (z, i, y) => (z > leanEnd ? leanEnd + (z - leanEnd) * (frontOf(i) - leanEnd) / (lowEnd - leanEnd)
  : z < rearLean && y > 1.4 ? rearLean + (z - rearLean) * (rearOf(y) - rearLean) / (rearEnd - rearLean) : z);

const columns = []; // each ROWS points [x, y, z]
for (const x of FRONT_X) columns.push(FRONT_Y.map((y) => [x, y, skin(x, y, 0, 0, 1, x === 0.555 || x === 0.58 ? 0.004 : 0.012)]));
const side = SIDE_Z.map((z) => sideY(z).map((y, i) => { const zz = sideZ(z, i, y); return [skin(0, i ? y : y + 0.06, zz, 1, 0), y, zz]; }));
// Round a corner, row by row: a conic from the last point of one face to the first of the next, as full as the source is
// there (seen from inside, half way round; evened out over the rows: the lamps' grooves fall out)
function corner(from, to, count) {
  const full = from.map((a, i) => {
    const b = to[i], c = [Math.max(a[0], b[0]), Math.abs(a[2]) > Math.abs(b[2]) ? a[2] : b[2]], m = [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2];
    const l = Math.hypot(c[0] - m[0], c[1] - m[1]), dx = (c[0] - m[0]) / l, dz = (c[1] - m[1]) / l, back = 0.25;
    return (skin(m[0] - dx * back, (a[1] + b[1]) / 2, m[1] - dz * back, dx, dz, 0.008) - back) / l;
  });
  const even = full.map((_, i) => { const w = [-2, -1, 0, 1, 2].map((d) => full[Math.max(0, Math.min(full.length - 1, i + d))]).filter(Number.isFinite).sort((p, q) => p - q); return Math.max(0.15, Math.min(0.75, w[w.length >> 1])); });
  for (let c = 1; c <= count; c++) {
    const t = c / (count + 1);
    columns.push(from.map((a, i) => {
      const b = to[i], cx = Math.max(a[0], b[0]), cz = Math.abs(a[2]) > Math.abs(b[2]) ? a[2] : b[2];
      const f = (even[Math.max(0, i - 1)] + 2 * even[i] + even[Math.min(ROWS - 1, i + 1)]) / 4, w = f / (1 - f), q = [(1 - t) ** 2, 2 * w * t * (1 - t), t * t], n = q[0] + q[1] + q[2];
      return [(q[0] * a[0] + q[1] * cx + q[2] * b[0]) / n, lerp(a[1], b[1], t), (q[0] * a[2] + q[1] * cz + q[2] * b[2]) / n];
    }));
  }
}
// (under the cladding's edge a ray beside the wheels may meet their housings: the middle of five along the car; the lowest
// edge plumb)
for (let r = 1; r < 4; r++) {
  const x = side.map((c) => c[r][0]);
  side.forEach((c, k) => { c[r][0] = [-2, -1, 0, 1, 2].map((d) => x[Math.max(0, Math.min(x.length - 1, k + d))]).filter(Number.isFinite).sort((p, q) => q - p)[1]; });
}
corner(columns[columns.length - 1], side[0], CORNER);
const sideStart = columns.length;
columns.push(...side);
const sideEnd = columns.length;
// (where the mirror's arm hid the skin: between its neighbours)
for (let r = 0; r < ROWS; r++) for (let c = sideStart + 1; c < sideEnd - 1; c++) {
  if (Number.isFinite(columns[c][r][0])) continue;
  let n = c;
  while (n < sideEnd - 1 && !Number.isFinite(columns[n][r][0])) n++;
  const a = columns[c - 1][r], b = columns[n][r], p = columns[c][r];
  p[0] = lerp(a[0], b[0], (p[2] - a[2]) / (b[2] - a[2]));
}
const tail = REAR_X.slice().reverse().map((x) => REAR_Y.map((y) => [x, y, -skin(x, Math.max(y, 0.29), 0, 0, -1)]));
corner(columns[columns.length - 1], tail[0], CORNER - 2);
columns.push(...tail);
// (the lower lip all round: tucked in under the row above, whatever hangs there on the source)
const tuck = (c, k, back) => { const [x, y, z] = columns[c][1]; columns[c][0] = [x - 0.02 * Math.min(1, x / 0.4), y - 0.05, z + back * k]; };
for (let c = 0; c < sideStart; c++) tuck(c, Math.min(1, (sideStart - c) / (CORNER + 1)), -0.05);
for (let c = sideEnd; c < columns.length; c++) tuck(c, Math.min(1, (c - sideEnd + 1) / (CORNER - 1)), 0.05);
columns.forEach((c, i) => c.forEach((p, r) => { if (!p.every(Number.isFinite)) throw new Error(`no skin at column ${i}, row ${r}: ${p}`); }));
// The panels flat: the side's rows over the cladding smoothed along the car and up it (not across the cladding's step nor
// the belt), the nose's and the tail's across
for (let pass = 0; pass < 3; pass++) {
  const old = columns.map((c) => c.map((p) => p.slice()));
  for (let c = sideStart + 1; c < sideEnd - 1; c++) for (let r = 1; r < ROWS; r++) {
    if (r === 3 || r === 4) { columns[c][r][0] = (old[c - 1][r][0] + 2 * old[c][r][0] + old[c + 1][r][0]) / 4; continue; }
    const z = old[c][r][2], za = old[c - 1][r][2], zb = old[c + 1][r][2], line = lerp(old[c - 1][r][0], old[c + 1][r][0], (z - za) / (zb - za));
    columns[c][r][0] = lerp(old[c][r][0], line, 0.5);
  }
  for (let c = sideStart; c < sideEnd; c++) for (let r = 5; r < ROWS - 3; r++) {
    if (r === 10 || r === 11 || r === 4) continue;
    const a = old[c][r - 1], b = old[c][r + 1], p = columns[c][r];
    p[0] = lerp(p[0], lerp(a[0], b[0], (p[1] - a[1]) / (b[1] - a[1])), 0.3);
  }
}

for (let c = sideStart; c < sideEnd; c++) columns[c][0][0] = columns[c][1][0];
// The bonnet: the source has a level step under the windscreen, which mirrored the sky as a box of its own. One gently
// rounded slope from the nose's edge to the windscreen's foot, fading out round the corners.
const NOSE_ROW = FRONT_Y.indexOf(1.17), STEP_ROW = FRONT_Y.indexOf(1.3), FOOT_ROW = FRONT_Y.indexOf(1.36);
for (let c = 0; c < sideStart; c++) {
  const lo = columns[c][NOSE_ROW], p = columns[c][STEP_ROW], hi = columns[c][FOOT_ROW], k = clamp01((sideStart - c) / (CORNER + 1));
  p[2] = lerp(p[2], lerp(lo[2], hi[2], (p[1] - lo[1]) / (hi[1] - lo[1])) + 0.03, k);
}

// --- The meshes ------------------------------------------------------------------------------------------------------------
const HIGH = PV5.highRoof;
const smooth = (a, b, v) => { const k = clamp01((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const raise = ([x, y, z]) => [x, y + HIGH * smooth(1.757, 1.8, y) * smooth(1.27, 0.72, z), z];
function build({ to = columns.length, move = null, far = false } = {}) {
  if (far) return coarse(to, move);
  const out = []; // triangles: { p: [3 points], part }
  const at = (p) => (move ? move(p) : p);
  const tri = (a, b, c, part = PART.BODY) => {
    for (const s of [1, -1]) {
      const q = (s > 0 ? [a, b, c] : [a, c, b]).map(([x, y, z]) => at([x * s, y, z]));
      const n = cross(q); if (n[3] > 1e-9) out.push({ p: q, n, part });
    }
  };
  const quad = (a, b, c, d, part) => { tri(a, b, c, part); tri(a, c, d, part); };
  /** The strip between two polylines (each from the middle outwards), a's side first */
  const strip = (a, b, flip) => {
    let i = 0, j = 0;
    while (i < a.length - 1 || j < b.length - 1) {
      const ka = i < a.length - 1 ? a[i + 1][0] : Infinity, kb = j < b.length - 1 ? b[j + 1][0] : Infinity;
      if (ka <= kb) { flip ? tri(a[i], b[j], a[i + 1]) : tri(a[i], a[i + 1], b[j]); i++; } else { flip ? tri(a[i], b[j], b[j + 1]) : tri(a[i], b[j + 1], b[j]); j++; }
    }
  };
  // the skin
  for (let c = 0; c < to - 1; c++) for (let r = 0; r < ROWS - 1; r++) quad(columns[c][r], columns[c + 1][r], columns[c + 1][r + 1], columns[c][r + 1]);
  // the roof: across it at every column of the side, slightly crowned
  const top = ROWS - 1, last = Math.min(to, sideEnd) - 1, rib = [];
  for (let c = sideStart; c <= last; c++) {
    const [x, y, z] = columns[c][top], rise = 0.05 * smooth(1.25, 0.3, z) * smooth(-2.25, -1.7, z);
    rib.push([[0, y + rise, z], [0.3, y + rise * 0.9, z], [0.58, y + rise * 0.62, z], [x, y, z]]);
  }
  strip(columns.slice(0, sideStart).map((c) => c[top]), rib[0], false);
  for (let k = 0; k + 1 < rib.length; k++) for (let i = 0; i < 3; i++) quad(rib[k][i], rib[k][i + 1], rib[k + 1][i + 1], rib[k + 1][i]);
  if (to > sideEnd) strip(columns.slice(sideEnd).reverse().map((c) => c[top]), rib[rib.length - 1], true);
  else for (let r = 0; r < ROWS - 1; r++) { // the cab's back wall
    const a = columns[last][r], b = columns[last][r + 1];
    quad(a, [0, a[1], a[2]], [0, b[1], b[2]], b);
  }
  if (to <= sideEnd) { const g = rib[rib.length - 1]; for (let i = 0; i < 3; i++) tri([0, g[3][1], g[3][2]], g[i], g[i + 1]); }
  // under it: the wheel houses' roofs and inner walls, the floor
  const inner = 0.66, zBack = to > sideEnd ? -2.1 : PV5.cabRear;
  for (const az of PV5.axles) {
    if (az < zBack) continue;
    const ring = [];
    for (let k = 0; k <= 10; k++) { const a = Math.PI * k / 10; ring.push([PV5.wheelRadius + PV5.arch * Math.sin(a), az + PV5.arch * Math.cos(a)]); }
    ring.unshift([PV5.sill, ring[0][1]]); ring.push([PV5.sill, ring[ring.length - 1][1]]);
    const outer = (y, z) => { let best = 0.86, d = 9; for (let c = sideStart; c < sideEnd; c++) { const q = Math.abs(columns[c][0][2] - z); if (q < d) { d = q; best = columns[c][0][0]; } } return best - 0.004; };
    for (let k = 0; k + 1 < ring.length; k++) {
      const [ya, za] = ring[k], [yb, zb] = ring[k + 1], xa = outer(ya, za), xb = outer(yb, zb);
      quad([xa, ya, za], [inner, ya, za], [inner, yb, zb], [xb, yb, zb], PART.LINER);
    }
    for (let k = 1; k + 1 < ring.length; k++) tri([inner, ring[0][0], az], [inner, ring[k + 1][0], ring[k + 1][1]], [inner, ring[k][0], ring[k][1]], PART.LINER);
  }
  quad([0, PV5.sill + 0.02, 2.1], [0, PV5.sill + 0.02, zBack], [inner, PV5.sill + 0.02, zBack], [inner, PV5.sill + 0.02, 2.1], PART.LINER);
  return finish(out);
}
// Far away: five rows, the columns at the corners, no wheel arches (js/kia-pv5.js puts blocks for the wheels before them)
function coarse(to, move) {
  const rows = [1, 5, 10, 14, 17, ROWS - 1], side = (z) => sideStart + SIDE_Z.reduce((b, v, k) => (Math.abs(v - z) < Math.abs(SIDE_Z[b] - z) ? k : b), 0);
  const cols = [0, 4, 7, sideStart, side(0.72), side(PV5.cabRear), side(-1), sideEnd - 1, sideEnd + 1, sideEnd + CORNER - 2, columns.length - 1].filter((c) => c < to);
  const out = [], at = (c, r) => { const [x, y, z] = columns[c][r], p = [x, r === 1 ? 0.27 : r === 5 && c >= sideStart && c < sideEnd ? 0.56 : y, z]; return move ? move(p) : p; };
  const tri = (a, b, c) => { for (const s of [1, -1]) { const q = (s > 0 ? [a, b, c] : [a, c, b]).map(([x, y, z]) => [x * s, y, z]), n = cross(q); if (n[3] > 1e-9) out.push({ p: q, n, part: PART.BODY }); } };
  for (let i = 0; i + 1 < cols.length; i++) for (let k = 0; k + 1 < rows.length; k++) {
    const a = at(cols[i], rows[k]), b = at(cols[i + 1], rows[k]), c = at(cols[i + 1], rows[k + 1]), d = at(cols[i], rows[k + 1]);
    tri(a, b, c); tri(a, c, d);
  }
  const ring = cols.map((c) => at(c, ROWS - 1)), mid = (p) => [0, p[1], p[2]];
  for (let i = 0; i + 1 < ring.length; i++) { tri(ring[i], ring[i + 1], mid(ring[i + 1])); tri(ring[i], mid(ring[i + 1]), mid(ring[i])); }
  if (to <= sideEnd) for (let k = 0; k + 1 < rows.length; k++) { const a = at(cols[cols.length - 1], rows[k]), b = at(cols[cols.length - 1], rows[k + 1]); tri(a, mid(a), mid(b)); tri(a, mid(b), b); }
  return finish(out);
}
function cross(q) {
  const [a, b, c] = q, u = [0, 1, 2].map((k) => b[k] - a[k]), v = [0, 1, 2].map((k) => c[k] - a[k]);
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n);
  return [n[0] / (l || 1), n[1] / (l || 1), n[2] / (l || 1), l / 2];
}
// Normals smoothed over the edges softer than CREASE; welded
const CREASE = Math.cos(32 * Math.PI / 180);
function finish(list) {
  const key = (p) => p.map((v) => Math.round(v * 5000)).join(','), byPoint = new Map();
  for (const t of list) for (const p of t.p) { const k = key(p); (byPoint.get(k) || byPoint.set(k, []).get(k)).push(t); }
  const position = [], normal = [], part = [], index = [], known = new Map();
  for (const t of list) for (const p of t.p) {
    const n = [0, 0, 0];
    for (const o of byPoint.get(key(p))) if (o.part === t.part && o.n[0] * t.n[0] + o.n[1] * t.n[1] + o.n[2] * t.n[2] > CREASE) for (let k = 0; k < 3; k++) n[k] += o.n[k] * o.n[3];
    const l = Math.hypot(...n), q = n.map((v) => Math.round(v / l * 127)), id = `${key(p)}|${q}|${t.part}`;
    let v = known.get(id);
    if (v === undefined) { v = part.length; known.set(id, v); position.push(...p); normal.push(...q, 0); part.push(t.part); }
    index.push(v);
  }
  return { position, normal, part, index };
}

const cabTo = sideStart + SIDE_Z.indexOf(PV5.cabRear) + 1, far = true;
const meshes = {
  body: build(), high: build({ move: raise }), cab: build({ to: cabTo }),
  bodyFar: build({ far }), highFar: build({ far, move: raise }), cabFar: build({ far, to: cabTo })
};

// --- GLB -------------------------------------------------------------------------------------------------------------------
const chunks = [], views = [], accessors = [];
let offset = 0;
const push = (array, componentType, type, count, target, extra = {}) => {
  const buf = Buffer.from(array.buffer, array.byteOffset, array.byteLength), pad = (4 - (offset % 4)) % 4;
  if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; }
  views.push({ buffer: 0, byteOffset: offset, byteLength: buf.length, target });
  chunks.push(buf); offset += buf.length;
  accessors.push({ bufferView: views.length - 1, componentType, count, type, ...extra });
  return accessors.length - 1;
};
const bounds = (a) => { const min = [9, 9, 9], max = [-9, -9, -9]; for (let i = 0; i < a.length; i++) { min[i % 3] = Math.min(min[i % 3], a[i]); max[i % 3] = Math.max(max[i % 3], a[i]); } return { min, max }; };
const outMeshes = Object.entries(meshes).map(([name, m]) => {
  const n = m.part.length, pos = Float32Array.from(m.position);
  if (n > 65535) throw new Error('too many vertices for 16-bit indices');
  console.log(`${name}: ${m.index.length / 3} triangles, ${n} vertices`);
  return { name, primitives: [{ mode: 4, attributes: { POSITION: push(pos, 5126, 'VEC3', n, 34962, bounds(pos)), NORMAL: push(Int8Array.from(m.normal), 5120, 'VEC4', n, 34962, { normalized: true }), _PART: push(Uint8Array.from(m.part), 5121, 'SCALAR', n, 34962) }, indices: push(Uint16Array.from(m.index), 5123, 'SCALAR', m.index.length, 34963) }] };
});
const binary = Buffer.concat([...chunks, Buffer.alloc((4 - (offset % 4)) % 4)]);
const out = {
  asset: { version: '2.0', generator: 'tools/build-kia-pv5.mjs', extras: { ...gltf.asset.extras, modified: 'rebuilt as a low-poly body sampled from the model, without wheels, mirrors, lettering and textures; scaled to the real car; high-roof and cab variants; tools/build-kia-pv5.mjs' } },
  scene: 0, scenes: [{ nodes: outMeshes.map((_, i) => i) }], nodes: outMeshes.map((m, i) => ({ name: m.name, mesh: i })), meshes: outMeshes, accessors, bufferViews: views, buffers: [{ byteLength: binary.length }]
};
let json = Buffer.from(JSON.stringify(out), 'utf8');
json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
const u32 = (...v) => Buffer.from(Uint32Array.from(v).buffer);
fs.writeFileSync(OUT, Buffer.concat([u32(0x46546c67, 2, 28 + json.length + binary.length, json.length, 0x4e4f534a), json, u32(binary.length, 0x004e4942), binary]));
console.log(`${path.relative(root, OUT)}: ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB`);
