// tools/part-streets.mjs — places where two streets run side by side at different heights, parted by a retaining wall, that the build
// laid at one height between the two: a step over the finished data/davos-terrain.bin (after tools/smooth-carriageway.mjs;
// tools/build-davos-terrain.mjs calls it). There the ground is taken from swisstopo's 2 m model anew, on each side of a wall from
// that side's points only (the model keeps a wall as a bank two metres wide), and cut along the walls of the cadastral survey
// (js/terrain-grid.js fine.cuts), where js/street-walls.js stands them. On the build's file, once: a second run would ease the
// ground round a place towards it again.
// usage: node tools/part-streets.mjs [in.bin] [out.bin] [--only=<place>]
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { PARKING_DATA } from '../js/parking-data.js';
import { cutRegion, plainHeight } from '../js/terrain-grid.js';
import { loadModel, model, readTerrain, terrainBytes } from './terrain-file.mjs';
import { laret } from './laret-ground.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice(7), files = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const IN = files[0] || path.join(DIR, '..', 'data', 'davos-terrain.bin'), OUT = files[1] || IN;
/**
 * `area`: the ground laid anew, eased into the ground around over `ease` m; `walls`: their lines (`top`: the side that lies higher, left or right of the line as js/terrain-grid.js chordLeft has it); `bars`: walls others
 * stand (a car park's, js/level-lots.js), which part the model's points too; `lots`: level car parks, the ground kept under their decks; `level`: a
 * way beside a railway laid level with its bed, every triangle it lies on; the ballast stays as it is,
 * (or `plan`, `share` and `box` instead of an area: a place laid out as it is being built, not as the model has it);
 * the slope begins behind the last of those triangles and is no steeper than `slope` (else the 4 m grid makes teeth of it).
 */
export const PLACES = [
  // The Obere Strasse climbing away from the Promenade before the Grandhotel Belvédère: up to 4 m over it behind a wall, the ramp back
  // down to the Promenade between that wall and a second one under the Obere Strasse
  {
    name: 'Belvédère', ease: 8,
    area: [-352, -452, -345, -463, -336, -475, -322, -487, -307, -500, -292, -514, -268, -534, -254, -541, -243, -533, -240, -521, -238, -516, -232, -512, -233, -504, -246, -494, -262, -482, -276, -468, -290, -454, -302, -442, -316, -430, -330, -428, -342, -430, -350, -438],
    walls: [
      { id: 'promenade', kind: 'rubble', top: 'right', pts: [-328.8, -443.9, -318.7, -455.3, -303.9, -471.7, -298.5, -477.1, -293.8, -481.6, -286.9, -487.5, -279.2, -492.7, -270.9, -497.8, -265.8, -500.6, -260.8, -503.3] },
      { id: 'ramp', kind: 'rubble', top: 'right', pts: [-348.7, -433.9, -329.3, -454.1, -313.2, -472.2] }
    ],
    bars: [[-293.1, -493.9, -255.5, -516.0, -247.5, -520.3, -240.8, -522.0], [-346.0, -463.2, -335.3, -474.5, -339.0, -479.5]],
    lots: { w917395715: { deck: -0.4, street: [-302.2, -489.1, -247.3, -519.6] } }
  },
  // The way beside the railway before Wiesen: level with the rails, the slope from behind it (the build had the bank begin at the ballast)
  {
    name: 'Wiesen', ease: 5, area: [-4912, 8834, -4888.4, 8810, -4865.4, 8791, -4845.4, 8775, -4822, 8756.5, -4809.5, 8768.5, -4834.5, 8788.6, -4854.6, 8804.6, -4877, 8823.2, -4897.3, 8842],
    walls: [], bars: [], lots: {}, level: { rail: 'w106522826', way: 'w967261912', half: 1.25, ballast: 2.3, slope: 2 }
  }
];

const SIGMA = 2.2, REACH = 8, OFF_WALL = 1.5, UNDER = 0.5, CLEAR = 0.35, CHUNK_LINE = 64; // m
const { raw, grid } = readTerrain(IN), { cols, cell, minX, minZ, heights, fine, channels } = grid, R = fine.R, V = R + 1, step = cell / R, FW = (cols - 1) * R + 1;
const px = (q) => minX + (q % FW) * step, pz = (q) => minZ + Math.floor(q / FW) * step, vert = (k, a, b) => (((k / cols) | 0) * R + b) * FW + (k % cols) * R + a;
const isFine = (k) => !!(fine.mask[k >> 3] & (1 << (k & 7))), wasGrid = { ...grid, channels: null, heights: heights.slice() };
const base = (k, a, b) => { const h00 = heights[k], h10 = heights[k + 1], h01 = heights[k + cols], h11 = heights[k + cols + 1], u = a / R, v = b / R; return u >= v ? h00 + u * (h10 - h00) + v * (h11 - h10) : h00 + v * (h01 - h00) + u * (h11 - h01); };
const inRing = (r, x, z) => { let s = false; for (let a = 0, b = r.length - 2; a < r.length; b = a, a += 2) if ((r[a + 1] > z) !== (r[b + 1] > z) && x < ((r[b] - r[a]) * (z - r[a + 1])) / (r[b + 1] - r[a + 1]) + r[a]) s = !s; return s; };
/** The nearest point of a line to (x, z): { d, x, z, ux, uz } */
function nearest(pts, x, z, closed = false) {
  let best = { d: Infinity };
  for (let i = 0; i + (closed ? 0 : 3) < pts.length; i += 2) {
    const ax = pts[i], az = pts[i + 1], bx = pts[(i + 2) % pts.length], bz = pts[(i + 3) % pts.length], L = Math.hypot(bx - ax, bz - az) || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (L * L))), qx = ax + (bx - ax) * t, qz = az + (bz - az) * t, d = Math.hypot(qx - x, qz - z);
    if (d < best.d) best = { d, x: qx, z: qz, ux: (bx - ax) / L, uz: (bz - az) / L };
  }
  return best;
}
const crosses = (pts, x0, z0, x1, z1) => {
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const [ax, az, bx, bz] = pts.slice(i, i + 4), s = (px0, pz0) => (bx - ax) * (pz0 - az) - (bz - az) * (px0 - ax), t = (qx, qz) => (x1 - x0) * (qz - z0) - (z1 - z0) * (qx - x0);
    if (s(x0, z0) > 0 !== s(x1, z1) > 0 && t(ax, az) > 0 !== t(bx, bz) > 0) return true;
  }
  return false;
};

/** A wall's line through the cells: one chord a cell, its ends on the cells' edges and clear of the fine vertices */
function chordsOf(pts) {
  // (out to the edge of the cells its ends lie in)
  const p = [...pts], grow = (i, j) => { const L = Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]), ux = (p[i] - p[j]) / L, uz = (p[i + 1] - p[j + 1]) / L; const t = (v, u, min) => (u ? ((u > 0 ? Math.ceil((v - min) / cell - 1e-6) : Math.floor((v - min) / cell + 1e-6)) * cell + min - v) / u : Infinity), d = Math.min(t(p[i], ux, minX), t(p[i + 1], uz, minZ)); p[i] += ux * d; p[i + 1] += uz * d; };
  grow(0, 2); grow(p.length - 2, p.length - 4);
  const at = [];
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [ax, az, bx, bz] = p.slice(i, i + 4), ts = [];
    for (const [a, b, min] of [[ax, bx, minX], [az, bz, minZ]]) for (let g = Math.ceil((Math.min(a, b) - min) / cell - 1e-6); g <= Math.floor((Math.max(a, b) - min) / cell + 1e-6); g++) if (a !== b) ts.push([(g * cell + min - a) / (b - a), min === minX && a === ax && b === bx ? 'x' : 'z', g * cell + min]);
    for (const [t, axis, v] of ts.sort((m, n) => m[0] - n[0])) { const q = { x: axis === 'x' ? v : ax + (bx - ax) * t, z: axis === 'z' ? v : az + (bz - az) * t, axis }; if (!at.length || Math.hypot(q.x - at.at(-1).x, q.z - at.at(-1).z) > 0.05) at.push(q); }
  }
  // (a crossing beside a fine vertex slides off it along the edge)
  for (const q of at) { const key = q.axis === 'x' ? 'z' : 'x', min = key === 'x' ? minX : minZ, n = Math.round((q[key] - min) / step) * step + min, d = q[key] - n; if (Math.abs(d) < CLEAR) q[key] = n + (d < 0 ? -CLEAR : CLEAR); }
  return at.slice(1).map((b, i) => { const a = at[i], mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; return { k: Math.floor((mz - minZ) / cell) * cols + Math.floor((mx - minX) / cell), ax: a.x, az: a.z, bx: b.x, bz: b.z }; });
}

const moved = new Set();
let most = 0, metres = 0;
// (the ground as it came in, its fine level too: `fine` is written over below while a place still asks for it)
const cameIn = { ...wasGrid, fine: { ...fine, mask: fine.mask.slice(), res: fine.res.slice(), cuts: new Map(fine.cuts), cutMask: fine.cutMask.slice() } }; // (its `slot` and `cutRes` are replaced, never written to)
for (const place of [...PLACES, laret((x, z) => plainHeight(cameIn, x, z))]) {
  if (ONLY && place.name !== ONLY) continue;
  const { ease, plan } = place, area = place.area || [], xs = area.filter((_, i) => i % 2 === 0), zs = area.filter((_, i) => i % 2), box = place.box || [Math.min(...xs) - ease, Math.max(...xs) + ease, Math.min(...zs) - ease, Math.max(...zs) + ease];
  if (!plan) await loadModel(box[0] - REACH, box[1] + REACH, box[2] - REACH, box[3] + REACH);
  const houses = DAVOS_DATA.buildings.filter((b) => b.ring.some((v, i) => i % 2 === 0 && v > box[0] - 20 && v < box[1] + 20 && b.ring[i + 1] > box[2] - 20 && b.ring[i + 1] < box[3] + 20)).map((b) => b.ring);
  const bars = [...place.walls.map((w) => w.pts), ...place.bars];
  // The model's points of the place: in the open, off the walls
  const points = [];
  if (!plan) for (let x = Math.floor((box[0] - REACH) / 2) * 2 + 1; x < box[1] + REACH; x += 2) for (let z = Math.floor((box[2] - REACH) / 2) * 2 + 1; z < box[3] + REACH; z += 2) {
    const y = model(x, z);
    if (Number.isFinite(y) && !houses.some((r) => inRing(r, x, z)) && bars.every((b) => nearest(b, x, z).d > OFF_WALL)) points.push({ x, z, y });
  }
  /** The model's ground as seen from `from`, drawn on to (x, z): an even plane through the points no wall hides from there */
  const seen = (x, z, from) => {
    for (let reach = REACH; reach < 40; reach *= 1.6) {
      const near = points.filter((p) => Math.hypot(p.x - from.x, p.z - from.z) < reach && !bars.some((b) => crosses(b, from.x, from.z, p.x, p.z)));
      if (near.length < 6) continue;
      const s = SIGMA * (reach / REACH);
      let w = 0, mx = 0, mz = 0, my = 0;
      for (const p of near) { p.w = Math.exp(-((p.x - from.x) ** 2 + (p.z - from.z) ** 2) / (2 * s * s)) + 1e-6; w += p.w; mx += p.w * p.x; mz += p.w * p.z; my += p.w * p.y; }
      mx /= w; mz /= w; my /= w;
      let xx = 0.15 * w, zz = 0.15 * w, xz = 0, xy = 0, zy = 0; // (held level where the points say little)
      for (const p of near) { const a = p.x - mx, b = p.z - mz, c = p.y - my; xx += p.w * a * a; zz += p.w * b * b; xz += p.w * a * b; xy += p.w * a * c; zy += p.w * b * c; }
      const det = xx * zz - xz * xz, gx = (xy * zz - zy * xz) / det, gz = (zy * xx - xy * xz) / det, ys = near.filter((p) => Math.hypot(p.x - from.x, p.z - from.z) < 5).map((p) => p.y);
      const y = my + gx * (x - mx) + gz * (z - mz);
      return ys.length ? Math.max(Math.min(...ys) - 0.15, Math.min(Math.max(...ys) + 0.15, y)) : y;
    }
    return NaN;
  };
  // The walls into the cells; what the build cut there before goes
  const chords = new Map(), top0 = Math.max(...[...fine.cuts.values()].flatMap((c) => c.chords.map((h) => h.wall)));
  const inArea = (x, z) => (plan ? place.share(x, z) >= 1 : inRing(area, x, z));
  const before = [...fine.cuts.values()].filter((c) => c.chords.every((h) => inArea((h.ax + h.bx) / 2, (h.az + h.bz) / 2))), ours = new Set(before.flatMap((c) => c.chords.map((h) => h.wall)));
  const gone = new Set([...fine.cuts.values()].filter((c) => c.chords.every((h) => ours.has(h.wall))).map((c) => c.k));
  const free = [...ours].sort((a, b) => a - b);
  for (const k of gone) { fine.cuts.delete(k); fine.cutMask[k >> 3] &= ~(1 << (k & 7)); }
  place.walls.forEach((w, n) => chordsOf(w.pts).forEach((c, seq) => {
    if (!chords.has(c.k)) chords.set(c.k, []);
    chords.get(c.k).push({ ...c, wall: free[n] ?? top0 + 1 + n, seq, left: w.top === 'left', kind: w.kind, line: w, last: null });
    metres += Math.hypot(c.bx - c.ax, c.bz - c.az);
  }));
  for (const [k, list] of chords) if (list.length > 2 || fine.cuts.has(k)) throw new Error(`cell ${k} of ${place.name} (${minX + (k % cols) * cell}, ${minZ + Math.floor(k / cols) * cell}): more walls than it can hold, ${list.length} of ${[...new Set(list.map((c) => c.line.id))]}${fine.cuts.has(k) ? ' and one that was there' : ''}`);
  const ends = new Set(place.walls.flatMap((w) => { const c = chordsOf(w.pts); return [`${c[0].ax},${c[0].az}`, `${c.at(-1).bx},${c.at(-1).bz}`]; }));

  // How much of the new ground at a point: all of it in the area, none `ease` m out, nor in a cell another wall is cut through
  const kept = new Set();
  for (const k of fine.cuts.keys()) for (let v = 0; v < V * V; v++) kept.add(vert(k, v % V, (v / V) | 0));
  const share = (x, z) => (plan ? place.share(x, z) : inArea(x, z) ? 1 : Math.max(0, 1 - nearest(area, x, z, true).d / ease));
  const lotGround = (x, z, y) => {
    for (const [id, lot] of Object.entries(place.lots)) {
      const ring = PARKING_DATA.find((l) => l.id === id).ring;
      if (!inRing(ring, x, z)) continue;
      const e = nearest(lot.street, x, z), side = Math.sign((x - e.x) * -e.uz + (z - e.z) * e.ux) || 1, out = { x: e.x + side * e.uz * 1.9, z: e.z - side * e.ux * 1.9 };
      return Math.min(lot.deck - UNDER, e.d < 7 ? seen(e.x, e.z, out) : Infinity);
    }
    return y;
  };
  // (`from`: where the ground is looked at from, for the far side of a wall)
  const ground = (q, from = null) => { const x = px(q), z = pz(q); if (plan) return plan(x, z, from || { x, z }); return lotGround(x, z, seen(x, z, from || { x, z })); };
  // The vertices of the triangles a way lies on, at the height of the rails beside it
  const level = new Map(), { rail, way, half, ballast, slope } = place.level || {}, line = rail && DAVOS_DATA.railways.find((r) => r.id === rail).pts;
  const offRail = (x, z) => { const e = nearest(line, x, z); return { e, d: Math.abs((x - e.x) * -e.uz + (z - e.z) * e.ux) }; };
  let foot = 0;
  const bank = (x, z) => { const { e, d } = offRail(x, z); return plainHeight(wasGrid, e.x, e.z) + Math.max(0, d - foot) * slope; };
  if (rail) {
    const pts = DAVOS_DATA.roads.find((r) => r.id === way).pts;
    for (let n = 2; n < pts.length; n += 2) {
      const [ax, az, bx, bz] = pts.slice(n - 2, n + 2), L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
      for (let t = 0; t <= L; t += 0.4) for (let o = -half; o <= half + 0.01; o += 0.4) {
        const x = ax + ux * t - uz * o, z = az + uz * t + ux * o;
        if (!inArea(x, z)) continue;
        const I = Math.floor((x - minX) / step), J = Math.floor((z - minZ) / step), q = J * FW + I, u = (x - minX) / step - I, v = (z - minZ) / step - J;
        for (const c of [q, q + FW + 1, u >= v ? q + 1 : q + FW]) { const { e, d } = offRail(px(c), pz(c)); if (d > ballast) { level.set(c, plainHeight(wasGrid, e.x, e.z)); foot = Math.max(foot, d); } }
      }
    }
  }
  const cells = new Set(chords.keys()), I0 = Math.floor((box[0] - minX) / cell), I1 = Math.ceil((box[1] - minX) / cell), J0 = Math.floor((box[2] - minZ) / cell), J1 = Math.ceil((box[3] - minZ) / cell), nat = new Map(), old = new Map();
  for (let j = J0; j <= J1; j++) for (let i = I0; i <= I1; i++) for (let v = 0; v < V * V; v++) {
    const k = j * cols + i, q = vert(k, v % V, (v / V) | 0);
    if (nat.has(q)) continue;
    const x = px(q), z = pz(q), was = plainHeight(wasGrid, x, z), w = kept.has(q) || (rail && offRail(x, z).d < ballast) ? 0 : level.has(q) ? 1 : share(x, z), y = level.get(q) ?? (w > 0 ? Math.min(ground(q), rail ? bank(x, z) : Infinity) : was);
    old.set(q, was);
    nat.set(q, Number.isFinite(y) ? was + (y - was) * w : was);
  }
  for (let j = J0; j <= J1; j++) for (let i = I0; i <= I1; i++) cells.add(j * cols + i);
  // (every cell of the box fine)
  const all = [...new Set([...fine.slot.keys(), ...cells])].sort((a, b) => a - b), res = new Float32Array(all.length * V * V), slot = new Map();
  all.forEach((k, m) => { const o = fine.slot.get(k); if (o !== undefined) res.set(fine.res.subarray(o, o + V * V), m * V * V); slot.set(k, m * V * V); });
  for (const k of cells) fine.mask[k >> 3] |= 1 << (k & 7);
  fine.res = res; fine.slot = slot;
  // The nodes, then what the vertices lie over them
  for (let j = J0 + 1; j <= J1; j++) for (let i = I0 + 1; i <= I1; i++) { const n = j * cols + i; heights[n] = Math.round(nat.get(vert(n, 0, 0)) * 10) / 10; }
  // (but where a wall crosses the line two of the terrain's chunks meet on: there a side's ground goes on to it)
  const isPlain = (k, i, j, a, b) => { if (a % R && !(b % R) && chords.has(k) && chords.has(b ? k + cols : k - cols)) return false; if (b % R && !(a % R) && chords.has(k) && chords.has(a ? k + 1 : k - 1)) return false; const n = (j + (b === R ? 1 : 0)) * cols + i + (a === R ? 1 : 0), node = a % R === 0 && b % R === 0; return node ? !([n, n - 1, n - cols, n - cols - 1].every(isFine) && (i + a / R) % CHUNK_LINE && (j + b / R) % CHUNK_LINE)
    : (b === 0 && (!isFine(k - cols) || j % CHUNK_LINE === 0)) || (b === R && (!isFine(k + cols) || (j + 1) % CHUNK_LINE === 0)) || (a === 0 && (!isFine(k - 1) || i % CHUNK_LINE === 0)) || (a === R && (!isFine(k + 1) || (i + 1) % CHUNK_LINE === 0)); };
  const cutRes = [...fine.cutRes];
  for (const k of cells) {
    const i = k % cols, j = (k - i) / cols, o = fine.slot.get(k), list = chords.get(k);
    for (let v = 0; v < V * V; v++) { const a = v % V, b = (v / V) | 0, q = vert(k, a, b), y = nat.get(q), d = Math.abs(y - old.get(q)); if (d > 0.05) moved.add(q); most = Math.max(most, d); fine.res[o + v] = isPlain(k, i, j, a, b) ? 0 : Math.round((y - base(k, a, b)) * 100) / 100; }
    if (!list) continue;
    const cut = { k, chords: list.map(({ line, last, k: _, ...c }) => c), at: cutRes.length };
    for (let g = 0; g < 1 << list.length; g++) for (let v = 0; v < V * V; v++) {
      const a = v % V, b = (v / V) | 0, q = vert(k, a, b), x = px(q), z = pz(q), own = cutRegion(cut, x, z), flips = list.filter((_, n) => ((own >> n) & 1) !== ((g >> n) & 1));
      let y = nat.get(q);
      // (at a wall's end its two sides meet: on that edge of the cell every surface is the ground itself)
      const closed = list.some((c) => [[c.ax, c.az], [c.bx, c.bz]].some(([ex, ez]) => ends.has(`${ex},${ez}`) && ((Math.abs(ex - x) < 1e-6 && Math.abs((ex - minX) / cell - Math.round((ex - minX) / cell)) < 1e-6) || (Math.abs(ez - z) < 1e-6 && Math.abs((ez - minZ) / cell - Math.round((ez - minZ) / cell)) < 1e-6))));
      if (flips.length && !closed) {
        // (beyond the last wall to be crossed, a step off it: what is seen from there)
        const f = flips.map((c) => ({ c, e: nearest(c.line.pts, x, z) })).sort((m, n) => n.e.d - m.e.d)[0], s = (x - f.e.x) * -f.e.uz + (z - f.e.z) * f.e.ux > 0 ? -1 : 1;
        const t = ground(q, { x: f.e.x - f.e.uz * 1.2 * s, z: f.e.z + f.e.ux * 1.2 * s });
        if (Number.isFinite(t)) y = t;
      }
      // (a point all but on a wall: the chord, straight through its cell, says which side it is on, not the wall's bend)
      if (plan && !flips.length && !closed) {
        const f = list.map((c, n) => ({ n, e: nearest(c.line.pts, x, z) })).sort((m, n) => m.e.d - n.e.d)[0], s = (own >> f.n) & 1 ? 1 : -1;
        if (f.e.d < 0.8) y = ground(q, { x: f.e.x - f.e.uz * 1.2 * s, z: f.e.z + f.e.ux * 1.2 * s });
      }
      cutRes.push(!flips.length && isPlain(k, i, j, a, b) ? 0 : Math.round((y - base(k, a, b)) * 100) / 100);
    }
    fine.cuts.set(k, cut); fine.cutMask[k >> 3] |= 1 << (k & 7);
  }
  fine.cutRes = Float32Array.from(cutRes);
}
fine.cuts = new Map([...fine.cuts].sort((a, b) => a[0] - b[0]));
fs.writeFileSync(OUT, terrainBytes(raw, grid, channels?.list));
console.log(`[part-streets] ${PLACES.length} places, ${metres.toFixed(0)} m of wall, ${moved.size} vertices moved, the most ${most.toFixed(2)} m; wrote ${OUT}`);
