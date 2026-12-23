// tools/smooth-teeth.mjs — no teeth in the ground beside the houses: the last step over data/davos-terrain.bin (after
// tools/build-channels.mjs; tools/build-davos-terrain.mjs calls it).
//
// The terrain's fine level (4 m, tools/build-davos-terrain.mjs fineLevel) carries a street's kerb level up to SIDE = 12 m
// from the kerb, to the houses, whatever the bank between them does: metres below a slope that rises behind. Where that
// strip ends, where a node of the 8 m grid by a house keeps the grid's own height (they never move there) and where a
// house's inside takes its nearest neighbour's, single vertices stand metres over (or under) all those round them: cones
// of grass by the walls, a row of them along a retaining wall's crest with the ground behind it down at the street's level.
//
//  - A tooth: a vertex that stands over (under) all four round it by TOOTH m, or over (under) those on both sides along one
//    of the four lines through it by RIDGE m, more than the 2 m model has there.
//  - By a house (NEAR m) and at a retaining wall's crest it goes down (up) to the ground round it as the terrain has that:
//    the houses, their doors and balconies are fitted to it. A row of teeth goes together. (A wall with nothing behind it
//    but such teeth ends up as low as the ground it stands in.)
//  - Away from the houses the vertices round it that lie off the model by OFF m and more, GROW rings of them, are laid anew
//    with it: the model's ground plus an offset that runs on evenly from the ground left as it is and gives way to the
//    model, the slope as surveyed.
//  - The vertices just inside a house whose ground moved, and the inner ones that are teeth themselves (a node of the 8 m
//    grid in a house: its tip came through the wall), take the height of the nearest ground outside, as the fine level
//    gives it to the others: no tip through a wall, no gap under it.
// Held as they are: the carriageways and their verges, the tracks, the bridges' heads, the streams' channels, the ground at a
// retaining wall's foot, the level car parks and the Bahnhof's forecourt (js/level-lots.js, js/post-coop.js).
// usage: node tools/smooth-teeth.mjs [in.bin] [out.bin]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { PARKING_DATA } from '../js/parking-data.js';
import { cutRegion, chordLeft, fineSlot, gridHeightOn, plainHeight } from '../js/terrain-grid.js';
import { polygons } from './osm-geometry.mjs';
import { fillStreetHoles } from './street-holes.mjs';
import { loadModel, model, readTerrain, terrainBytes } from './terrain-file.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const IN = process.argv[2] || path.join(DIR, '..', 'data', 'davos-terrain.bin'), OUT = process.argv[3] || IN;
const log = (...a) => console.log('[teeth]', ...a);
const TOOTH = +(process.env.TEETH_TOOTH || 0.6), RIDGE = +(process.env.TEETH_RIDGE || 1.5), OFF = 0.8, GROW = 3, NEAR = 10, ROUNDS = 8;
const VERGE = 2.5, TRACK = 5, HEAD = 12, RAIL_HEAD = 30, FOOT = 6; // m held beside a carriageway, a track, a bridge, a wall's foot
const LEVEL_LOTS = new Set((fs.readFileSync(path.join(DIR, '..', 'js', 'level-lots.js'), 'utf8').match(/^ {2}w\d+(?=: \{)/gm) || []).map((s) => s.trim()));

const { raw, grid } = readTerrain(IN), { cols, cell, minX, minZ, heights, fine, channels } = grid, R = fine.R, V = R + 1, step = cell / R, FW = (cols - 1) * R + 1, CHUNK_LINE = 64;
const bare = { ...grid, channels: null }, surf = (x, z) => plainHeight(bare, x, z);
const isFine = (k) => !!(fine.mask[k >> 3] & (1 << (k & 7))), cutAt = (k) => (fine.cutMask && fine.cutMask[k >> 3] & (1 << (k & 7)) ? fine.cuts.get(k) : null);
const px = (q) => minX + (q % FW) * step, pz = (q) => minZ + Math.floor(q / FW) * step;

// --- The houses ------------------------------------------------------------------------------------------------------------------
const osm = JSON.parse(fs.readFileSync(path.join(DIR, 'data', 'cache', 'osm_davos.json'), 'utf8')), HC = 32, houses = new Map();
for (const e of osm.elements) {
  const t = e.tags || {};
  if (e.type === 'node' || !t.building || /^(roof|carport|canopy|construction|ruins|no)$/.test(t.building) || (parseFloat(t.layer) || 0) < 0 || t.location === 'underground') continue;
  for (const { ring, holes } of polygons(e)) {
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), o = { id: e.id, ring, holes: holes || [] };
    for (let i = Math.floor(Math.min(...xs) / HC); i <= Math.floor(Math.max(...xs) / HC); i++) for (let j = Math.floor(Math.min(...zs) / HC); j <= Math.floor(Math.max(...zs) / HC); j++) { const k = i * 65536 + j; if (!houses.has(k)) houses.set(k, []); houses.get(k).push(o); }
  }
}
const pip = (r, x, z) => { let on = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) on = !on; return on; };
const inHouse = (x, z) => (houses.get(Math.floor(x / HC) * 65536 + Math.floor(z / HC)) || []).some((o) => pip(o.ring, x, z) && !o.holes.some((h) => pip(h, x, z)));

// --- The surface's vertices: every one of the fine level's, with its height --------------------------------------------------------
const H = new Map(), tied = new Set();
const vert = (i, j, a, b) => (j * R + b) * FW + i * R + a;
for (const k of fine.slot.keys()) {
  const i = k % cols, j = (k - i) / cols, o = fineSlot(grid, k), h00 = heights[k], h10 = heights[k + 1], h01 = heights[k + cols], h11 = heights[k + cols + 1];
  // (in a retaining wall's cell the vertex's height on its own side; a plain cell beside it has the last word)
  const c = cutAt(k);
  for (let b = 0; b <= R; b++) for (let a = 0; a <= R; a++) {
    const q = vert(i, j, a, b), u = a / R, v = b / R;
    if (c && H.has(q)) continue;
    H.set(q, (u >= v ? h00 + u * (h10 - h00) + v * (h11 - h10) : h00 + v * (h01 - h00) + u * (h11 - h01)) + (c ? fine.cutRes[c.at + cutRegion(c, px(q), pz(q)) * V * V + b * V + a] : fine.res[o + b * V + a]));
  }
  // (between two corners of a plain cell, or on a line where the terrain's chunks meet: it lies on the line between them)
  for (let q = 1; q < R; q++) for (const [a, b, other, line] of [[q, 0, k - cols, j % CHUNK_LINE === 0], [q, R, k + cols, (j + 1) % CHUNK_LINE === 0], [0, q, k - 1, i % CHUNK_LINE === 0], [R, q, k + 1, (i + 1) % CHUNK_LINE === 0]]) if (line || !isFine(other)) tied.add(vert(i, j, a, b));
}
{ const x = [...H.keys()].map(px), z = [...H.keys()].map(pz); for (let i = Math.floor(x.reduce((a, b) => Math.min(a, b)) / 1000); i <= Math.ceil(x.reduce((a, b) => Math.max(a, b)) / 1000); i++) await loadModel(i * 1000, i * 1000 + 999, z.reduce((a, b) => Math.min(a, b)) - 20, z.reduce((a, b) => Math.max(a, b)) + 20); }
const M = new Map(), at = (q) => { let m = M.get(q); if (m === undefined) M.set(q, (m = model(px(q), pz(q)))); return m; };
const inside = new Set([...H.keys()].filter((q) => inHouse(px(q), pz(q))));
// (a node's four cells all fine: it can keep its centimetres; one shared with a plain cell moves that cell with it)
const height = (q) => H.get(q) ?? surf(px(q), pz(q));

// --- What stays ------------------------------------------------------------------------------------------------------------------
const held = new Map(); // vertex -> why
const hold = (x, z, r, why) => { for (let J = Math.ceil((z - r - minZ) / step); J <= Math.floor((z + r - minZ) / step); J++) for (let I = Math.ceil((x - r - minX) / step); I <= Math.floor((x + r - minX) / step); I++) if (I >= 0 && J >= 0 && I < FW && Math.hypot(minX + I * step - x, minZ + J * step - z) <= r) { const q = J * FW + I; if (H.has(q) && !held.has(q)) held.set(q, why); } };
const holdAlong = (pts, r, why) => { for (let i = 0; i + 3 < pts.length; i += 2) { const [ax, az, bx, bz] = pts.slice(i, i + 4), n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 2)); for (let q = 0; q <= n; q++) hold(ax + ((bx - ax) * q) / n, az + ((bz - az) * q) / n, r, why); } };
// (under a carriageway: the corners of every triangle it lies on — but not one across a retaining wall from it)
const holdUnder = (pts, half) => {
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const [ax, az, bx, bz] = pts.slice(i, i + 4), l = Math.hypot(bx - ax, bz - az) || 1, n = Math.max(1, Math.ceil(l)), m = Math.ceil(half);
    for (let s = 0; s <= n; s++) for (let o = -m; o <= m; o++) {
      const x = ax + ((bx - ax) * s) / n - ((bz - az) / l) * (o / m) * half, z = az + ((bz - az) * s) / n + ((bx - ax) / l) * (o / m) * half, u = (x - minX) / step, v = (z - minZ) / step, I = Math.floor(u), J = Math.floor(v), q = J * FW + I;
      const c = cutAt(Math.floor(J / R) * cols + Math.floor(I / R)), side = c ? cutRegion(c, x, z) : 0;
      for (const p of [q, q + FW + 1, u - I >= v - J ? q + 1 : q + FW]) if (H.has(p) && !held.has(p) && (!c || cutRegion(c, px(p), pz(p)) === side)) held.set(p, 'street');
    }
  }
};
const DRIVE = /^(motorway|trunk|primary|secondary|tertiary)(_link)?$|^(residential|unclassified|living_street|service)$/;
for (const r of DAVOS_DATA.roads) if (r.bridge || r.tunnel) holdAlong(r.pts, HEAD, 'bridge or tunnel'); else if (DRIVE.test(r.kind)) { holdUnder(r.pts, r.width / 2 + 0.2); holdAlong(r.pts, r.width / 2 + VERGE, 'verge'); }
for (const r of DAVOS_DATA.railways) holdAlong(r.pts, r.bridge ? RAIL_HEAD : r.tunnel ? HEAD : TRACK, 'track');
for (const u of DAVOS_DATA.underpasses || []) holdAlong([u.ax - u.ux * 30, u.az - u.uz * 30, u.ax + u.ux * (u.len + 30), u.az + u.uz * (u.len + 30)], 15, 'underpass');
for (const l of PARKING_DATA) if (LEVEL_LOTS.has(l.id)) holdAlong([...l.ring, l.ring[0], l.ring[1]], 14, 'level lot');
{ const { shopfront } = (await import('../js/post-coop-data.js')).POST_COOP; hold((shopfront.a[0] + shopfront.b[0]) / 2, (shopfront.a[1] + shopfront.b[1]) / 2, 50, 'forecourt'); }
if (channels) for (const k of channels.cells.keys()) for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const c = k + dj * cols + di; if (isFine(c)) for (let b = 0; b <= R; b++) for (let a = 0; a <= R; a++) held.set(vert(c % cols, Math.floor(c / cols), a, b), 'channel'); }
// (a retaining wall's foot: the ground before it, to FOOT m of the wall next to it)
{
  const next = new Map(); // vertex -> [distance, on the foot's side]
  for (const cut of fine.cuts?.values() || []) for (const c of cut.chords) for (let J = Math.floor((Math.min(c.az, c.bz) - FOOT - minZ) / step); J <= Math.ceil((Math.max(c.az, c.bz) + FOOT - minZ) / step); J++) for (let I = Math.floor((Math.min(c.ax, c.bx) - FOOT - minX) / step); I <= Math.ceil((Math.max(c.ax, c.bx) + FOOT - minX) / step); I++) {
    const q = J * FW + I, x = minX + I * step, z = minZ + J * step, dx = c.bx - c.ax, dz = c.bz - c.az, t = Math.max(0, Math.min(1, ((x - c.ax) * dx + (z - c.az) * dz) / (dx * dx + dz * dz || 1e-9))), d = Math.hypot(c.ax + dx * t - x, c.az + dz * t - z);
    if (H.has(q) && d < FOOT && (!next.has(q) || d < next.get(q)[0])) next.set(q, [d, chordLeft(c, x, z) !== c.left]);
  }
  for (const [q, [, foot]] of next) if (foot && !held.has(q)) held.set(q, 'wall foot');
}
const free = (q) => H.has(q) && !tied.has(q) && !held.has(q) && Number.isFinite(at(q));

// (a verge or a wall's foot that is a tooth itself is neither: a crest standing alone beside the kerb)
// (and a corner of a carriageway's triangle that stands TOLD m over all round it is no street)
const SOFT = /^(verge|wall foot)$/, TOLD = 1.5;

// --- The teeth ------------------------------------------------------------------------------------------------------------------
const LINES = [1, FW, FW + 1, FW - 1], NB = [1, -1, FW, -FW], NB8 = [...NB, FW + 1, FW - 1, -FW + 1, -FW - 1];
// How far vertex q stands over (sign 1) or under (-1) its neighbours, more than the model has there: over all four, or over
// the two on one of the lines through it (`inner`: the neighbours in the houses too)
function over(q, sign, dirs, inner) {
  const h = height(q) * sign, m = at(q) * sign;
  let e = Infinity, f = Infinity;
  for (const d of dirs) { if (!inner && inside.has(q + d)) return 0; e = Math.min(e, h - height(q + d) * sign); f = Math.min(f, m - at(q + d) * sign); }
  return e - Math.max(0, f);
}
const ridge = (q, sign, inner) => Math.max(...LINES.map((d) => over(q, sign, [d, -d], inner))), tooth = (q, sign, inner = false) => over(q, sign, NB, inner);
/** A tooth: how far, or 0 */
const isTooth = (q, inner) => { let n = 0; for (const s of [1, -1]) { const t = tooth(q, s, inner), l = ridge(q, s, inner); if (t > TOOTH) n = Math.max(n, t); if (l > RIDGE) n = Math.max(n, l); } return n; };
const count = (t) => { let n = 0; for (const q of H.keys()) if (!inside.has(q) && held.get(q) !== 'channel' && Math.max(tooth(q, 1, true), tooth(q, -1, true)) > t) n++; return n; };
const nearHouse = (q) => { const x = px(q), z = pz(q); for (let j = -NEAR; j <= NEAR; j += 2.5) for (let i = -NEAR; i <= NEAR; i += 2.5) if (Math.hypot(i, j) <= NEAR && inHouse(x + i, z + j)) return true; return false; };
const wallCell = (q) => { const I = q % FW, J = Math.floor(q / FW); for (const j of [Math.floor((J - 1) / R), Math.floor(J / R)]) for (const i of [Math.floor((I - 1) / R), Math.floor(I / R)]) if (cutAt(j * cols + i)) return true; return false; };
/** Whether a retaining wall runs between two neighbouring vertices */
const apart = (q, p) => {
  const I = Math.min(q % FW, p % FW), J = Math.min(Math.floor(q / FW), Math.floor(p / FW)), across = q % FW !== p % FW, down = Math.floor(q / FW) !== Math.floor(p / FW);
  for (const [i, j] of [[I, J], [across ? I : I - 1, down ? J : J - 1]]) { const c = i >= 0 && j >= 0 && cutAt(Math.floor(j / R) * cols + Math.floor(i / R)); if (c && cutRegion(c, px(q), pz(q)) !== cutRegion(c, px(p), pz(p))) return true; }
  return false;
};
const before = [1, 2, 3].map(count), was = new Map(H), changed = new Set(), byHouse = new Map();
const close = (q) => { let v = byHouse.get(q); if (v === undefined) byHouse.set(q, (v = nearHouse(q) || wallCell(q))); return v; };
// (houses built by hand whose floors, balconies or blind walls sit on such a tooth: their ground stays, tooth and all)
const KEPT = new Set([1071401113, 127946969, 314876916, 117138679, 1528045590, 118240481, 221134797, 127653837, 317338751, 127034374]);
for (const o of new Set([...houses.values()].flat())) if (KEPT.has(o.id)) holdAlong([...o.ring, o.ring[0]].flat(), 10, 'house');
hold(15, -801, 8, 'house'); // (the old children's clinic at Buolstrasse 4: a wing the map's outline does not have)
// The ground along each house's walls, HAND m out: its floor is fitted to the lowest of it, its doors and balconies to the rest
const HAND = 0.3, FITTED = 0.5;
const surfOf = (x, z) => { // (the surface of the heights as they are now)
  const k = Math.floor((z - minZ) / cell) * cols + Math.floor((x - minX) / cell);
  if (!isFine(k)) return surf(x, z);
  const u = (x - minX) / step, v = (z - minZ) / step, I = Math.floor(u), J = Math.floor(v), s = u - I, t = v - J, q = J * FW + I, a = H.get(q), d = H.get(q + FW + 1);
  return s >= t ? a + s * (H.get(q + 1) - a) + t * (d - H.get(q + 1)) : a + t * (H.get(q + FW) - a) + s * (d - H.get(q + FW));
};
const footOf = (ring) => {
  const out = [];
  let area = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) area += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const dx = ring[i][0] - ring[j][0], dz = ring[i][1] - ring[j][1], l = Math.hypot(dx, dz);
    if (l < 0.3) continue;
    const s = area > 0 ? 1 : -1, nx = (dz / l) * s, nz = (-dx / l) * s, n = Math.max(1, Math.ceil(l / 2));
    for (let m = 0; m <= n; m++) { const y = surfOf(ring[j][0] + (dx * m) / n + nx * HAND, ring[j][1] + (dz * m) / n + nz * HAND); out.push(y); }
  }
  return out;
};
const all = [...new Set([...houses.values()].flat())].filter((o) => o.ring.some(([x, z]) => H.has(Math.round((z - minZ) / step) * FW + Math.round((x - minX) / step))));
for (const o of all) o.foot = footOf(o.ring);
// (its lowest ground elsewhere, or any of it higher than it was)
const unfit = (o) => { const f = footOf(o.ring); return Math.abs(Math.min(...f) - Math.min(...o.foot)) > FITTED || f.some((y, i) => y > o.foot[i] + FITTED); };
const smooth = () => {
for (let round = 0; round < ROUNDS; round++) {
  const zone = new Set(), open = [];
  for (const [q, why] of held) if ((SOFT.test(why) || why === 'street') && !inside.has(q) && Math.max(tooth(q, 1, false), tooth(q, -1, false)) > (why === 'street' ? TOLD : TOOTH)) held.delete(q);
  for (const q of H.keys()) if (!inside.has(q) && free(q) && isTooth(q, false)) { zone.add(q); if (!close(q)) open.push(q); }
  if (!zone.size) break;
  for (let g = 0, ring = open; g < GROW; g++) { const next = []; for (const q of ring) for (const d of NB8) { const p = q + d; if (!zone.has(p) && !inside.has(p) && free(p) && !close(p) && Math.abs(H.get(p) - at(p)) > OFF) { zone.add(p); next.push(p); } } ring = next; }
  // By the houses the mean of the ground round it, away from them the model's and the offset's mean
  const h = new Map([...zone].map((q) => [q, H.get(q)]));
  for (let it = 0; it < 150; it++) for (const q of zone) {
    const near = close(q);
    let s = 0, w = near ? 0 : 0.35;
    for (const d of NB) { const p = q + d; if (inside.has(p) || apart(q, p)) continue; const v = (zone.has(p) ? h.get(p) : height(p)) - (near ? 0 : at(p)); if (Number.isFinite(v)) { s += v; w++; } }
    if (w > 0) h.set(q, s / w + (near ? 0 : at(q)));
  }
  let moved = 0;
  for (const [q, v] of h) { if (Math.abs(v - H.get(q)) > 0.02) moved++; H.set(q, v); changed.add(q); }
  log(`round ${round + 1}: ${zone.size} vertices laid anew, ${moved} moved`);
  if (!moved) break;
}
// The houses' insides by ground that has moved, and their own tips by the walls
let tips;
{
  tips = 0;
  const by = new Set();
  for (const q of changed) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (inside.has(q + j * FW + i)) by.add(q + j * FW + i);
  for (const q of inside) if (isTooth(q, true)) { if (!by.has(q)) tips++; by.add(q); }
  const next = new Map();
  for (const q of by) {
    if (!free(q)) continue;
    let best = Infinity, h = NaN;
    for (let r = 1; r <= 4 && r <= best + 1; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      const p = q + j * FW + i, d = Math.hypot(i, j);
      if (!H.has(p) || inside.has(p)) continue;
      if (d < best - 1e-6) { best = d; h = H.get(p); } else if (d < best + 1e-6) h = Math.min(h, H.get(p));
    }
    if (Number.isFinite(h) && Math.abs(h - H.get(q)) > 0.02) next.set(q, h);
  }
  for (const [q, h] of next) { H.set(q, h); changed.add(q); }
  // (what is a tooth among its neighbours in the house all the same — two grounds as near to it, one high, one low — goes
  // down to them: an outline of the map is not always the wall that is drawn)
  for (let it = 0; it < 3; it++) for (const q of inside) if (free(q) && isTooth(q, true)) { let sum = 0, n = 0; for (const d of NB) { sum += height(q + d); n++; } H.set(q, sum / n); changed.add(q); }
  log(`${next.size} vertices in the houses follow (${tips} tips by a wall of their own)`);
}
};
smooth();
// A house whose foot does not fit any more, by FITTED m and more, keeps its ground, but for the plain cones (over all four round them by CONE m)
// (and the spur between the two houses at the Berglistutz, in plain sight from the Talstrasse)
const CONE = 1.2, OPEN = [[-512, 286, 12]];
for (let again = 0; again < 3; again++) {
  const off = all.filter(unfit);
  if (!off.length) break;
  const now = new Map(H);
  for (const [q, h] of was) H.set(q, h);
  changed.clear();
  let kept = 0;
  for (const { ring } of off) {
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), D = 5 + again * 2;
    for (let J = Math.ceil((Math.min(...zs) - D - minZ) / step); J <= Math.floor((Math.max(...zs) + D - minZ) / step); J++) for (let I = Math.ceil((Math.min(...xs) - D - minX) / step); I <= Math.floor((Math.max(...xs) + D - minX) / step); I++) {
      const q = J * FW + I;
      if (!H.has(q) || held.has(q) || Math.abs(now.get(q) - H.get(q)) < 0.02) continue;
      if (Math.max(tooth(q, 1, true), tooth(q, -1, true)) > CONE || OPEN.some(([x, z, r]) => Math.hypot(px(q) - x, pz(q) - z) < r)) continue;
      held.set(q, 'house'); kept++;
    }
  }
  log(`${off.length} houses' feet moved: ${kept} vertices by them stay as they were`);
  smooth();
}
log(`${all.filter(unfit).length} of ${all.length} houses with their foot moved by over ${FITTED} m`);

// (how far each wall stood over its foot at its cells' edges)
const rise = (c, x, z) => { const l = Math.hypot(c.bx - c.ax, c.bz - c.az), sg = c.left ? 1 : -1, hx = (-(c.bz - c.az) / l) * sg * 0.05, hz = ((c.bx - c.ax) / l) * sg * 0.05; return gridHeightOn(bare, x, z, x + hx, z + hz) - gridHeightOn(bare, x, z, x - hx, z - hz); };
const stood = new Map([...(fine.cuts?.values() || [])].flatMap((cut) => cut.chords.map((c) => [c, [rise(c, c.ax, c.az), rise(c, c.bx, c.bz)]])));

// --- Back into the grid: the nodes, then the residuals over them, a wall's cell on the vertex's own side ---------------------------
{
  const dirty = new Set();
  for (const q of changed) { const I = q % FW, J = Math.floor(q / FW); for (const j of [Math.floor((J - 1) / R), Math.floor(J / R)]) for (const i of [Math.floor((I - 1) / R), Math.floor(I / R)]) dirty.add(j * cols + i); }
  const cutWas = new Map(), base = (k, a, b) => { const h00 = heights[k], h10 = heights[k + 1], h01 = heights[k + cols], h11 = heights[k + cols + 1], u = a / R, v = b / R; return u >= v ? h00 + u * (h10 - h00) + v * (h11 - h10) : h00 + v * (h01 - h00) + u * (h11 - h01); };
  for (const k of dirty) { const c = cutAt(k); if (c) { const w = new Float64Array((V * V) << c.chords.length); for (let q = 0; q < w.length; q++) w[q] = base(k, q % V, Math.floor((q % (V * V)) / V)) + fine.cutRes[c.at + q]; cutWas.set(k, w); } }
  for (const q of changed) { const I = q % FW, J = Math.floor(q / FW); if (I % R === 0 && J % R === 0) heights[(J / R) * cols + I / R] = Math.round(H.get(q) * 10) / 10; }
  for (const k of dirty) {
    const o = fineSlot(grid, k), i = k % cols, j = (k - i) / cols;
    if (!(o >= 0)) continue;
    const c = cutAt(k), w = cutWas.get(k);
    for (let b = 0; b <= R; b++) for (let a = 0; a <= R; a++) {
      const q = vert(i, j, a, b);
      let v = H.get(q) - base(k, a, b);
      if (tied.has(q)) v = 0;
      else if (a % R === 0 && b % R === 0) { const n = (j + b / R) * cols + i + a / R; v = [n, n - 1, n - cols, n - cols - 1].every((m) => m >= 0 && isFine(m)) && (i + a / R) % CHUNK_LINE && (j + b / R) % CHUNK_LINE ? H.get(q) - heights[n] : 0; }
      fine.res[o + b * V + a] = Math.round(v * 100) / 100;
      if (!c) continue;
      // (the other side's ground at this vertex, drawn on to the wall's line: it moves as the nearest of that side's own
      // vertices did)
      const own = cutRegion(c, px(q), pz(q));
      for (let g = 0; g < 1 << c.chords.length; g++) {
        let shift = 0, best = Infinity;
        if (g !== own) for (const m of [0, 1]) if (best === Infinity) for (let y = -m; y <= R + m; y++) for (let x = -m; x <= R + m; x++) {
          const p = vert(i, j, x, y), d = Math.hypot(x - a, y - b);
          if (H.has(p) && d < best - 1e-6 && cutRegion(c, px(p), pz(p)) === g) { best = d; shift = H.get(p) - was.get(p); }
        }
        // (where a wall ends its two sides meet: they still do)
        const met = Math.abs(w[g * V * V + b * V + a] - was.get(q)) < 0.03;
        fine.cutRes[c.at + g * V * V + b * V + a] = g === own || met ? fine.res[o + b * V + a] : Math.round((w[g * V * V + b * V + a] + shift - base(k, a, b)) * 100) / 100;
      }
    }
  }
}
// The walls whose top came down with its teeth: where the two sides now stand less than LOW m apart they meet, and a cell
// with nothing left to part is a plain one again (a wall ends there, js/street-walls-data.js wallLines)
if (fine.cuts) {
  const LOW = 0.6, met = new Set(), gone = [];
  const touched = [...fine.cuts.values()].filter((c) => { const i = c.k % cols, j = (c.k - i) / cols; for (let b = 0; b <= R; b++) for (let a = 0; a <= R; a++) if (changed.has(vert(i, j, a, b))) return true; return false; });
  const edge = (x, z) => { const u = (x - minX) / step, v = (z - minZ) / step; return Math.abs(u / R - Math.round(u / R)) < 1e-3 ? [Math.floor(v) * FW + Math.round(u), (Math.floor(v) + 1) * FW + Math.round(u)] : [Math.round(v) * FW + Math.floor(u), Math.round(v) * FW + Math.floor(u) + 1]; };
  for (const cut of touched) {
    const ends = cut.chords.flatMap((c) => [[c, c.ax, c.az, 0], [c, c.bx, c.bz, 1]].map(([, x, z, e]) => ({ c, x, z, low: rise(c, x, z) < LOW, fell: stood.get(c)[e] >= LOW })));
    const all = ends.every((e) => e.low) && ends.some((e) => e.fell);
    for (const e of ends) if (all || (e.low && e.fell)) for (const q of edge(e.x, e.z)) met.add(`${q}/${e.c.wall}`);
    if (all) gone.push(cut);
  }
  for (const cut of gone) { fine.cuts.delete(cut.k); fine.cutMask[cut.k >> 3] &= ~(1 << (cut.k & 7)); }
  for (const cut of fine.cuts.values()) {
    const i = cut.k % cols, j = (cut.k - i) / cols, o = fineSlot(grid, cut.k);
    for (let b = 0; b <= R; b++) for (let a = 0; a <= R; a++) {
      const q = vert(i, j, a, b), bits = cut.chords.reduce((m, c, e) => m | (met.has(`${q}/${c.wall}`) ? 1 << e : 0), 0), own = cutRegion(cut, px(q), pz(q)), of = (g) => cut.at + g * V * V + b * V + a;
      // (the region across a wall that meets here takes this side's ground; another wall in the cell still parts its own)
      if (bits) for (let g = 0; g < 1 << cut.chords.length; g++) { const t = (g & ~bits) | (own & bits); fine.cutRes[of(g)] = t === own ? fine.res[o + b * V + a] : fine.cutRes[of(t)]; }
    }
  }
  log(`${gone.length} of the walls' ${gone.length + fine.cuts.size} cells have nothing left to hold`);
}
let most = 0, at0 = 0;
for (const q of changed) { const d = Math.abs(H.get(q) - was.get(q)); if (d > most) { most = d; at0 = q; } }
log(`teeth over 1, 2, 3 m: ${before.join(', ')} before, ${[1, 2, 3].map(count).join(', ')} now; ${changed.size} vertices changed, the most by ${most.toFixed(1)} m at ${px(at0)}, ${pz(at0)}`);
{
  const left = {};
  for (const q of H.keys()) if (!inside.has(q) && Math.max(tooth(q, 1, true), tooth(q, -1, true)) > 1) { const why = held.get(q) || (tied.has(q) ? 'on a plain edge' : 'free'); left[why] = (left[why] || 0) + 1; if (process.env.TEETH_LOG && why !== 'channel') log('left', px(q), pz(q), Math.max(tooth(q, 1, true), tooth(q, -1, true)).toFixed(1), why); }
  log('teeth over 1 m left, by what holds them:', JSON.stringify(left));
  const bytes = terrainBytes(raw, grid, channels?.list), { buffer, spots, moved } = process.env.TEETH_DRY ? { buffer: bytes, spots: [], moved: 0 } : fillStreetHoles(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  fs.writeFileSync(OUT, Buffer.from(buffer));
  log(`${spots.length} pits in the streets filled (${moved} vertices); wrote ${OUT}: ${(fs.statSync(OUT).size / 1048576).toFixed(2)} MB`);
}
