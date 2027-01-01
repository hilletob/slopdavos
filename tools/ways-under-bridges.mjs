// tools/ways-under-bridges.mjs — the ways that pass under a bridge at its abutment: at Islen in Davos Platz the Dammweg (north
// bank) and the track with the Loipe (south bank) go through under the RhB's bridge over the Landwasser and under the Hofstrasse's. The grid's 4 m triangles ran the railway's bank out to the bridge's end and across the ways: the
// Loipe climbed into the girders and crossed the street.
//
// Two halves, both safe to run again on their own output:
//  - passagesInMap(data): js/davos-geodata.js. The bridges reach over the cutting to firm ground behind it (`abut`: how long the block
//    of masonry at each end is, from the end to its face by the way, js/city-grid.js), the Loipe lies on its surveyed line, and
//    the track under it, missing in OpenStreetMap, is there (tools/build-davos-geodata.mjs calls it);
//  - the terrain: every corner of every triangle under a way is laid at its surveyed height (swissALTI3D), and the river's rim is
//    kept clear of it (after tools/smooth-carriageway.mjs, tools/build-davos-terrain.mjs calls it).
// usage: node tools/ways-under-bridges.mjs [in.bin] [out.bin]      node tools/ways-under-bridges.mjs --map   (js/davos-geodata.js)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { readTerrain, terrainBytes } from './terrain-file.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));

/** `line`: x, z, height; `half`: m either side laid level; `bank`: the side of the river it runs along (l, r going downstream), whose rim keeps clear */
// (the southern line a metre or two nearer the river than surveyed by the Hofstrasse's bridge: the 4 m triangles need the room up to the street)
export const PASSAGES = [
  { name: 'the track and the Loipe at Islen', half: 2, bank: 'l', line: [
    [-980, 1014.8, -29.5], [-967.3, 1010.6, -29.3], [-954.5, 1005, -29.3], [-941.8, 1000.4, -29.2], [-930.4, 996.2, -29.2], [-921.6, 993.3, -29.1], [-916.4, 990.2, -29],
    [-910, 985.9, -29], [-904, 981.6, -29.1], [-897.3, 978.6, -29.3], [-890.9, 975.6, -29.3], [-883.3, 972, -29.2], [-873.1, 965.8, -29.1], [-859.1, 956.9, -28.9]] },
  // (by the street's bridge a metre or two nearer the river than surveyed, for the same reason; `at`: ground under the ramp up to the street)
  { name: 'the Dammweg at Islen', half: 1, bank: 'r', at: [[-908, 960, -27.6]], line: [
    [-928.4, 971.9, -27.4], [-917.5, 966.8, -28.2], [-910.8, 965.9, -28.6], [-903.6, 963.3, -28.9], [-899, 961.7, -29], [-895.8, 961.4, -29], [-893.2, 958.7, -28.9],
    [-888.7, 954.4, -28.9], [-880.2, 947.9, -28.7], [-872.1, 942.4, -28.7]] }
];
// The Dammweg's ramp up to the street, between walls: a block of masonry (`solid`, js/bridges.js), x, z, height
const RAMP = [[-905.9, 958.2, -23.97], [-909.5, 961.8, -25.6], [-913, 963.7, -27.1], [-917.5, 965.9, -28.15]];
const CURVE = [[-923.1, 999.9], [-921.6, 994.8], [-920.3, 989.6], [-919.2, 984.8], [-918.2, 980], [-917.4, 974.9], [-916.8, 969.8], [-915.5, 960]];
const CLOSED = [[[-905.5, 952.7], [-904.8, 957.5]], [[-904.8, 957.5], [-894.4, 988.6]], [[-894.4, 988.6], [-996.5, 1255.1]]];
const UNDER_CLAVADEL = [-1052, 1874.3, -1056.5, 1875.4, -1060, 1876.3, -1073.5, 1879.8, -1078.4, 1880.9, -1088, 1883.2, -1093.5, 1884.4, -1101.6, 1886.4, -1112, 1889.6, -1125, 1895.5];
const RAIL_BRIDGE = 'w37334720', ROAD_BRIDGE = 'w98778133', LOIPE = 'w105587106', TRACK = 'w467202696_s';

/** The map's side of it, on DAVOS_DATA as built */
export function passagesInMap(D) {
  const rail = (id) => D.railways.find((r) => r.id === id), road = (id) => D.roads.find((r) => r.id === id), done = [];
  const bridge = rail(RAIL_BRIDGE), south = rail('w80342120'), north = rail('w37334721');
  if (bridge && south && north && !bridge.abut) {
    // (6 and 5 m on along the track, onto the bank behind the cutting)
    const S = [-925, 1005.6], N = [-914.9, 955];
    south.pts.splice(-2, 2, ...S); north.pts.splice(0, 2, ...N);
    // (OpenStreetMap's points of the curve over the bridge, all of them: thinned out to one in the middle the track had a corner
    // there; one grade from bank to bank)
    const P = [S, ...CURVE, N], at = [0]; for (let i = 1; i < P.length; i++) at.push(at[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const [y0, y1] = [bridge.ys[0], bridge.ys.at(-1)];
    bridge.pts = P.flat(); bridge.ys = at.map((d) => Math.round((y0 + ((y1 - y0) * d) / at.at(-1)) * 100) / 100);
    bridge.abut = [8.9, 8]; bridge.deep = 1.35; done.push(RAIL_BRIDGE);
  }
  const over = road(ROAD_BRIDGE), on = road('w117138397');
  if (over && on && !over.abut) {
    // (on to the road's next point: the bridge's old end becomes a point of its own way)
    const G = D.roadGraph, near = (p, x, z) => Math.hypot(p[0] - x, p[1] - z) < 0.2, [ox, oz] = over.pts.slice(-2);
    on.pts.splice(-2, 2); on.nodeIds?.splice(-1, 1);
    const [nx, nz] = on.pts.slice(-2);
    over.pts.push(nx, nz); over.ys.push(over.ys.at(-1)); if (over.nodeIds && on.nodeIds) over.nodeIds.push(on.nodeIds.at(-1));
    // (and 2 m back to firm ground behind the Dammweg's cutting)
    const before = road('w37349395'); before.pts.splice(-2, 2, -905.1, 955.4); over.pts.splice(0, 2, -905.1, 955.4); over.ys[0] = -23.7;
    over.abut = [5, 7.4];
    // (as wide as on swisstopo's aerial picture: one lane between two timber edges, 5 m in all, no pavements)
    over.width = on.width; over.verge = 1;
    let n = -1; for (let i = 0; i < G.nodes.length && n < 0; i += 2) if (near([G.nodes[i], G.nodes[i + 1]], ox, oz)) n = i / 2;
    if (n >= 0) {
      G.nodes[n * 2] = nx; G.nodes[n * 2 + 1] = nz;
      for (const l of G.links) {
        if (l[0] !== n && l[1] !== n) continue;
        const pts = l[6];
        if (l[7]) l[3] = over.width;
        if (l[7]) { if (l[1] === n) pts.push(ox, oz); else pts.unshift(ox, oz); } else if (l[1] === n && near(pts.slice(-2), nx, nz)) pts.splice(-2, 2); else if (l[0] === n && near(pts.slice(0, 2), nx, nz)) pts.splice(0, 2);
      }
    }
    done.push(ROAD_BRIDGE);
  }
  // (closed to motor vehicles from this bridge to the Maienstrasse in the Höf, `motor_vehicle=private` in OpenStreetMap: no
  // traffic and no route there; the signs: tools/fetch-traffic-signs.mjs BANS)
  const G = D.roadGraph, at = (n) => [G.nodes[n * 2], G.nodes[n * 2 + 1]], is = (n, [x, z]) => Math.hypot(at(n)[0] - x, at(n)[1] - z) < 0.3;
  const open = G.links.filter((l) => !CLOSED.some(([a, b]) => (is(l[0], a) && is(l[1], b)) || (is(l[0], b) && is(l[1], a))));
  if (open.length < G.links.length) { done.push(`${G.links.length - open.length} links closed to motor vehicles`); G.links = open; }
  const line = PASSAGES[0].line.flatMap(([x, z]) => [x, z]), loipe = D.loipen.find((l) => l.id === LOIPE);
  if (loipe && !loipe.pts.includes(line[10])) {
    const P = loipe.pts, from = P.findIndex((v, i) => !(i % 2) && Math.hypot(v + 982.6, P[i + 1] - 1016.6) < 1), to = P.findIndex((v, i) => !(i % 2) && Math.hypot(v + 882.6, P[i + 1] - 975) < 1);
    if (from >= 0 && to > from) { P.splice(from, to + 2 - from, ...line); done.push(LOIPE); }
  }
  // The Dammweg on under the street's bridge along the river (swissTLM3D), OpenStreetMap has only the ramp up to the street
  const east = road('w467204391'), west = road('w99062213'), ramp = road('w957801440');
  if (east && west && ramp && !ramp.solid) {
    const L = PASSAGES[1].line.map(([x, z]) => [x, z]);
    east.pts.splice(-4, 4, ...L.slice(1).reverse().flat()); west.pts.splice(0, 4, ...L[1]);
    Object.assign(ramp, { pts: RAMP.flatMap(([x, z]) => [x, z]), ys: RAMP.map((p) => p[2]), bridge: true, layer: 1, solid: true, verge: 0.2, nodeIds: [] });
    east.nodeIds = []; west.nodeIds = [];
    D.roads.splice(D.roads.findIndex((r) => r.id === 'w1528485236'), 1);
    done.push('the Dammweg');
  }
  // The Loipe under the Clavadelerstrasse (`tunnel` in OpenStreetMap, three ways of it): one line through the middle of the underpass as
  // surveyed (js/subways-data.js), and the two trails from the south and the west meet it where its ramp comes out, not on the ramp
  const through = D.loipen.find((l) => l.id === 'w467182585'), pieces = ['w467182589', 'w467182593'];
  if (through && D.loipen.some((l) => pieces.includes(l.id))) {
    through.pts = [...UNDER_CLAVADEL, ...through.pts.slice(-2)];
    D.loipen = D.loipen.filter((l) => !pieces.includes(l.id));
    D.loipen.find((l) => l.id === 'w98778130').pts.splice(-2, 2, ...UNDER_CLAVADEL.slice(0, 2));
    D.loipen.find((l) => l.id === 'w758956009').pts.splice(0, 2, ...UNDER_CLAVADEL.slice(0, 2), -1056, 1860, -1061.5, 1842);
    if (D.meta?.counts?.loipen) D.meta.counts.loipen = D.loipen.length;
    done.push('the Loipe under the Clavadelerstrasse');
  }
  const like = road('w467202696');
  if (like && !road(TRACK)) {
    // (from the track along the river's meadow to where swisstopo's map ends it, in the meadow west of the railway)
    D.roads.push({ ...like, id: TRACK, nodeIds: [], pts: [-1032.2, 1047.3, -1015.6, 1031.1, -998.9, 1021.1, -988.9, 1017.3, ...line, -855.3, 960.1] });
    if (D.meta?.counts) D.meta.counts.roads = D.roads.length;
    done.push(TRACK);
  }
  return done;
}

function cutTerrain(IN, OUT) {
  const { raw, grid } = readTerrain(IN), { cols, cell, minX, minZ, heights, fine, channels } = grid, R = fine.R, V = R + 1, step = cell / R, CHUNK_LINE = 64;
  const isFine = (k) => !!(fine.mask[k >> 3] & (1 << (k & 7))), FW = (cols - 1) * R + 1;
  const base = (k, a, b) => { const h00 = heights[k], h10 = heights[k + 1], h01 = heights[k + cols], h11 = heights[k + cols + 1], u = a / R, v = b / R; return u >= v ? h00 + u * (h10 - h00) + v * (h11 - h10) : h00 + v * (h01 - h00) + u * (h11 - h01); };
  // The nearest place on a passage's line: { d, y }
  const nearest = (line, x, z) => {
    let best = { d: Infinity };
    for (let i = 0; i + 1 < line.length; i++) {
      const [ax, az, ay] = line[i], [bx, bz, by] = line[i + 1], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), d = Math.hypot(ax + dx * t - x, az + dz * t - z);
      if (d < best.d) best = { d, y: ay + (by - ay) * t };
    }
    return best;
  };
  // The corners of the triangles the rails lie on before and after the bridge: they stay
  const held = new Set(), corners = (x, z) => { const u = (x - minX) / step, v = (z - minZ) / step, I = Math.floor(u), J = Math.floor(v); return [[I, J], [I + 1, J + 1], u - I >= v - J ? [I + 1, J] : [I, J + 1]]; };
  for (const r of DAVOS_DATA.railways) if (!r.bridge && !r.tunnel) for (let i = 0; i + 3 < r.pts.length; i += 2) {
    const [ax, az, bx, bz] = r.pts.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az) || 1, n = Math.ceil(L / 0.5);
    if (nearest(PASSAGES[0].line, ax, az).d > 200 && nearest(PASSAGES[0].line, bx, bz).d > 200) continue;
    for (let m = 0; m <= n; m++) for (const o of [-1.6, -0.8, 0, 0.8, 1.6]) for (const [I, J] of corners(ax + ((bx - ax) * m) / n - ((bz - az) / L) * o, az + ((bz - az) * m) / n + ((bx - ax) / L) * o)) held.add(J * FW + I);
  }
  const want = new Map(), cells = new Set();
  for (const p of PASSAGES) for (let i = 0; i + 1 < p.line.length; i++) {
    const [ax, az] = p.line[i], [bx, bz] = p.line[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 0.4);
    for (let m = 0; m <= n; m++) for (let o = -6; o <= 6; o++) {
      const off = (o / 6) * p.half, x = ax + ((bx - ax) * m) / n - ((bz - az) / L) * off, z = az + ((bz - az) * m) / n + ((bx - ax) / L) * off;
      const I = Math.floor((x - minX) / step), J = Math.floor((z - minZ) / step);
      for (const [a, b] of corners(x, z)) {
        const q = b * FW + a, at = nearest(p.line, minX + a * step, minZ + b * step), was = want.get(q);
        if (held.has(q)) continue;
        if (!was || at.d < was.d) want.set(q, at);
      }
      for (const dj of [-1, 0, 1]) for (const di of [-1, 0, 1]) cells.add((Math.floor(J / R) + dj) * cols + Math.floor(I / R) + di);
    }
  }
  for (const p of PASSAGES) for (const [x, z, y] of p.at || []) want.set(Math.round((z - minZ) / step) * FW + Math.round((x - minX) / step), { d: 0, y });
  const plainCells = [...cells].filter((k) => !isFine(k));
  if (plainCells.length) {
    const all = [...fine.slot.keys(), ...plainCells].sort((p, q) => p - q), res = new Float32Array(all.length * V * V), slot = new Map();
    all.forEach((k, m) => { const o = fine.slot.get(k); if (o !== undefined) res.set(fine.res.subarray(o, o + V * V), m * V * V); slot.set(k, m * V * V); });
    for (const k of plainCells) fine.mask[k >> 3] |= 1 << (k & 7);
    fine.res = res; fine.slot = slot;
  }
  let count = 0, most = 0;
  const abs = new Map();
  for (const k of cells) {
    if (fine.cuts?.has(k)) throw new Error(`a retaining wall runs through cell ${k}`);
    const o = fine.slot.get(k), W = Float64Array.from({ length: V * V }, (_, i) => base(k, i % V, (i / V) | 0) + fine.res[o + i]);
    for (let i = 0; i < V * V; i++) {
      const w = want.get((((k / cols) | 0) * R + ((i / V) | 0)) * FW + (k % cols) * R + (i % V)); if (!w) continue;
      const d = Math.abs(w.y - W[i]); if (d > 0.02) { count++; most = Math.max(most, d); } W[i] = w.y;
    }
    abs.set(k, { W, o });
  }
  // (a node that cannot carry a residual, beside a plain cell or where the terrain's chunks meet, moves itself)
  const carries = (i, j) => [0, -1, -cols, -cols - 1].every((d) => isFine(j * cols + i + d)) && i % CHUNK_LINE && j % CHUNK_LINE;
  for (const q of want.keys()) { const I = q % FW, J = Math.floor(q / FW); if (I % R || J % R || carries(I / R, J / R)) continue; heights[(J / R) * cols + I / R] = Math.round(want.get(q).y * 10) / 10; }
  for (const [k, { W, o }] of abs) {
    const i = k % cols, j = (k - i) / cols;
    for (let v = 0; v < V * V; v++) {
      const a = v % V, b = (v / V) | 0, node = a % R === 0 && b % R === 0;
      const plain = node ? !carries(i + a / R, j + b / R) : (b === 0 && (!isFine(k - cols) || j % CHUNK_LINE === 0)) || (b === R && (!isFine(k + cols) || (j + 1) % CHUNK_LINE === 0)) || (a === 0 && (!isFine(k - 1) || i % CHUNK_LINE === 0)) || (a === R && (!isFine(k + 1) || (i + 1) % CHUNK_LINE === 0));
      fine.res[o + v] = plain ? 0 : Math.round((W[v] - base(k, a, b)) * 100) / 100;
    }
  }
  // The river's rim beside a way: short of it, over the stones' top at least
  let rims = 0;
  for (const p of PASSAGES) if (p.bank) for (const c of channels?.list || []) {
    if (c.tier !== 1) continue;
    const s = p.bank === 'l' ? -1 : 1, rim = `r${p.bank}`, knee = `k${p.bank}`;
    for (let i = 0; i < c.n; i++) {
      let to = c[rim][i];
      if (nearest(p.line, c.x[i], c.z[i]).d > 25) continue;
      for (let d = c[knee][i] + 0.6; d < c[rim][i]; d += 0.1) if (nearest(p.line, c.x[i] + s * c.nx[i] * d, c.z[i] + s * c.nz[i] * d).d < p.half) { to = d; break; }
      if (to < c[rim][i]) { c[rim][i] = to; rims++; }
    }
  }
  fs.writeFileSync(OUT, terrainBytes(raw, grid, channels?.list));
  console.log(`[passages] ${PASSAGES.length} ways under bridges, ${want.size} vertices under them, ${count} moved (the most ${most.toFixed(2)} m), ${rims} rims of the river; wrote ${OUT}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === '--map') {
    const file = path.join(DIR, '..', 'js', 'davos-geodata.js'), text = fs.readFileSync(file, 'utf8'), at = text.indexOf('export const DAVOS_DATA = ') + 'export const DAVOS_DATA = '.length, end = text.lastIndexOf('}') + 1;
    const D = JSON.parse(text.slice(at, end)), done = passagesInMap(D);
    if (done.length) fs.writeFileSync(file, text.slice(0, at) + JSON.stringify(D) + text.slice(end));
    console.log(`[passages] the map: ${done.join(', ') || 'nothing to do'}`);
  } else { const IN = process.argv[2] || path.join(DIR, '..', 'data', 'davos-terrain.bin'); cutTerrain(IN, process.argv[3] || IN); }
}
