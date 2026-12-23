// tools/build-channels.mjs — cuts the streams' channels (js/channels.js) into data/davos-terrain.bin: the Landwasser, the
// Flüelabach, Dischmabach and Sertigbach and the torrents through the villages, read from swisstopo's 2 m model
// (tools/data/cache/swissalti3d, OpenStreetMap's centre lines from tools/data/cache/osm_davos_streams.json).
//
//  1. Per stream a cross-section every STEP m: the bed's middle (the lowest flat stretch of the model near the mapped line,
//     smoothed along the stream), the water's edges, the top of the stones and the banks' rims (where the slope breaks),
//     the bed never rising downstream. A rim stops short of a carriageway, a track, a path or a house — the bank gets
//     steeper, down to a wall — and so stands at a bridge's ends as its abutment. A street without a bridge over a
//     torrent is a culvert: the channel ends at a wall and goes on after it. Where a small stream has no channel to speak
//     of in the model it gets none (js/streams.js draws it on the ground).
//  2. The ground outside: the grid had a bowl for the river. The nodes round the channels are laid anew, those under the
//     streets and tracks held, the rest by least squares to the 2 m model outside the rims — so the banks' tops, dams
//     and paths stand at their surveyed height — and level from rim to rim inside.
//  3. The 'CHN1' section (js/channels.js encodeChannels), after the terrain's others.
// Run on the finished terrain (tools/build-davos-terrain.mjs calls it last). Run again on its own output it changes little
// (centimetres), but the clean way is a fresh terrain (the one before: git, or TERRAIN_CHANNELS=0).
// usage: node tools/build-channels.mjs [in.bin] [out.bin]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fromArrayBuffer } from 'geotiff';
import { FRAME, lonLatToWorld } from '../js/davos-frame.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { polygons } from './osm-geometry.mjs';
import { fillStreetHoles } from './street-holes.mjs';
import { parseTerrain, plainHeight, fineSlot, WALL_KINDS } from '../js/terrain-grid.js';
import { benchHalf, isBenched } from '../js/path-bench.js';
import { CULVERT_IN, CULVERT_OUT, MOUTH, WALL_L, WALL_R, SILL, BRIDGED, encodeChannels, indexChannels, channelAt, makeChannel, orient, stretchCorners } from '../js/channels.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const IN = process.argv[2] || path.join(DIR, '..', 'data', 'davos-terrain.bin'), OUT = process.argv[3] || IN;
const log = (...a) => console.log('[channels]', ...a);

const STEP = 5; // m between the sections
// The streams with a channel: `half` m either side of the mapped line the bed is looked for, `min` its half width at
// least, `depth` m of water, `below` m (y) the channel ends upstream (the torrents above the villages stay on the ground)
const TIERS = [
  // (one river: the Flüelabach goes on as the Landwasser in Davos Dorf; `sure`: below this height it has its channel whatever the model shows: where the banks are no higher than the water, the water lies FREEBOARD under them)
  { tier: 1, names: /^(Landwasser|Flüelabach)$/, joined: 'Landwasser', reach: 5, min: 1.2, depth: 0.45, below: Infinity, sure: Infinity },
  { tier: 2, names: /^(Dischmabach|Sertigbach)$/, reach: 4, min: 1, depth: 0.32, below: Infinity, sure: Infinity },
  { tier: 2, names: /^(Dorfbach|Guggerbach|Schiabach|Albertibach|Totalpbach|Rufenenbach|Hellbach|Frauenbach|Wytibach|Sutzbach|Bärentalerbach|Chummerbach|Riinertällibach|Älplibach|Grabentobelbach|Hautertobelbach|Monsteinerbach|Stadlerbach|Grüenibach|Wissbach)$/, reach: 3, min: 0.45, depth: 0.2, below: 95 }
];
const MIN_DEPTH = 0.55; // m from the bed's water to the lower rim: less is no channel (tier 2)
const FREEBOARD = 0.3; // m
const MIN_RUN = 30; // m of channel worth cutting
const RIM_REACH = [0, 9, 7], RIM_TALL = 4.5; // m from the stones to a rim, m over the water, at most

// --- The 2 m model ---------------------------------------------------------------------------------------------------------
const CACHE = path.join(DIR, 'data', 'cache', 'swissalti3d'), TILES = new Map();
{
  const latest = new Map();
  for (const f of fs.readdirSync(CACHE)) { const m = /_(\d{4})_(\d{4})-(\d{4})_/.exec(f); if (m && (!latest.has(`${m[2]}-${m[3]}`) || latest.get(`${m[2]}-${m[3]}`).year < +m[1])) latest.set(`${m[2]}-${m[3]}`, { f, year: +m[1] }); }
  for (const [k, { f }] of latest) TILES.set(k, f);
}
const loaded = new Map();
async function loadTiles(x0, x1, z0, z1) {
  for (let e = Math.floor((x0 + FRAME.E0 - 3) / 1000); e <= Math.floor((x1 + FRAME.E0 + 3) / 1000); e++) for (let n = Math.floor((FRAME.N0 - z1 - 3) / 1000); n <= Math.floor((FRAME.N0 - z0 + 3) / 1000); n++) {
    const k = e * 10000 + n;
    if (loaded.has(k)) continue;
    const f = TILES.get(`${e}-${n}`);
    if (!f) { loaded.set(k, null); continue; }
    const b = fs.readFileSync(path.join(CACHE, f)), image = await (await fromArrayBuffer(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))).getImage();
    loaded.set(k, { w: image.getWidth(), h: image.getHeight(), d: (await image.readRasters())[0], nodata: image.getGDALNoData() });
  }
}
function pixel(e, n) {
  const E = Math.floor(e / 1000), N = Math.floor(n / 1000), t = loaded.get(E * 10000 + N);
  if (!t) return NaN;
  const i = Math.floor((e - E * 1000) / 1000 * t.w), j = Math.min(t.h - 1, Math.floor((N * 1000 + 1000 - n) / 1000 * t.h)), v = t.d[j * t.w + i];
  return v === t.nodata || v < -1000 ? NaN : v;
}
/** The model's height at a world point, over FRAME.H0, bilinear between its pixels */
function model(x, z) {
  const e = FRAME.E0 + x, n = FRAME.N0 - z, e0 = Math.floor((e - 1) / 2) * 2 + 1, n0 = Math.floor((n - 1) / 2) * 2 + 1, u = (e - e0) / 2, v = (n - n0) / 2;
  return (pixel(e0, n0) * (1 - u) + pixel(e0 + 2, n0) * u) * (1 - v) + (pixel(e0, n0 + 2) * (1 - u) + pixel(e0 + 2, n0 + 2) * u) * v - FRAME.H0;
}

// --- The terrain as it is ----------------------------------------------------------------------------------------------------
const raw = fs.readFileSync(IN), file = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
const grid = parseTerrain(file);
grid.channels = null;
const { cols, rows, cell, minX, minZ, heights, fine } = grid, R = fine.R, V = R + 1;
const inside = (x, z) => x > minX + 20 && x < grid.maxX - 20 && z > minZ + 20 && z < grid.maxZ - 20;

// --- The streams' lines ------------------------------------------------------------------------------------------------------
const osm = JSON.parse(fs.readFileSync(path.join(DIR, 'data', 'cache', 'osm_davos_streams.json'), 'utf8'));
const isOn = (v) => !!v && v !== 'no';
const ways = osm.elements.filter((e) => e.type === 'way' && e.geometry && e.tags?.waterway && e.tags.name).map((e) => ({
  id: e.id, name: e.tags.name, nodes: e.nodes, under: isOn(e.tags.tunnel) || e.tags.covered === 'yes' || e.tags.location === 'underground', pts: e.geometry.map((p) => lonLatToWorld(p.lon, p.lat))
}));
// The ways of one name joined end to end, downstream; each point knows whether it runs underground
const key = (p) => `${p.x.toFixed(2)}/${p.z.toFixed(2)}`;
function chainsOf(names) {
  const list = ways.filter((w) => names.test(w.name)), next = new Map(list.map((w) => [key(w.pts[0]), w])), ends = new Set(list.map((w) => key(w.pts.at(-1)))), done = new Set(), out = [];
  for (const first of [...list.filter((w) => !ends.has(key(w.pts[0]))), ...list]) {
    if (done.has(first)) continue;
    const line = [];
    for (let w = first; w && !done.has(w); w = next.get(key(w.pts.at(-1)))) { done.add(w); for (const p of line.length ? w.pts.slice(1) : w.pts) line.push({ x: p.x, z: p.z, under: w.under }); }
    out.push(line);
  }
  return out;
}

// --- What a bank must not cut into: the carriageways, tracks, paths and houses --------------------------------------------------
const HC = 16, hash = new Map();
const put = (o, x0, x1, z0, z1) => { for (let i = Math.floor(x0 / HC); i <= Math.floor(x1 / HC); i++) for (let j = Math.floor(z0 / HC); j <= Math.floor(z1 / HC); j++) { const k = i * 65536 + j; if (!hash.has(k)) hash.set(k, []); hash.get(k).push(o); } };
const near = (x, z) => hash.get(Math.floor(x / HC) * 65536 + Math.floor(z / HC)) || [];
const DRIVE = /^(motorway|trunk|primary|secondary|tertiary)(_link)?$|^(residential|unclassified|living_street|service)$/;
const addWay = (r, half, kind) => {
  for (let i = 0; i + 3 < r.pts.length; i += 2) {
    const [ax, az, bx, bz] = r.pts.slice(i, i + 4);
    put({ kind, ax, az, bx, bz, half, r, first: i === 0, last: i + 4 >= r.pts.length }, Math.min(ax, bx) - half, Math.max(ax, bx) + half, Math.min(az, bz) - half, Math.max(az, bz) + half);
  }
};
for (const r of DAVOS_DATA.roads) if (!r.tunnel) { if (r.bridge) addWay(r, r.width / 2, 'bridge'); else if (DRIVE.test(r.kind)) addWay(r, r.width / 2 + 0.6, 'road'); else addWay(r, (isBenched(r) ? benchHalf(r) : (r.width || 2) / 2) + 0.35, r.kind === 'track' ? 'track' : 'path'); }
for (const r of DAVOS_DATA.railways) if (!r.tunnel) addWay(r, 2.6, r.bridge ? 'bridge' : 'rail');
// (and a bridge's heads: the ground its deck comes to rest on, whatever goes on from there)
for (const r of [...DAVOS_DATA.roads, ...DAVOS_DATA.railways]) if (r.bridge && !r.tunnel) {
  const p = r.pts, n = p.length, half = Math.max(0.6, (r.width || 5) / 2) + 0.3;
  for (const [x, z, qx, qz] of [[p[0], p[1], p[2], p[3]], [p[n - 2], p[n - 1], p[n - 4], p[n - 3]]]) { const l = Math.hypot(x - qx, z - qz) || 1; addWay({ pts: [x - ((x - qx) / l) * 0.25, z - ((z - qz) / l) * 0.25, x + ((x - qx) / l) * 3, z + ((z - qz) / l) * 3] }, half, 'head'); }
}
{
  const all = JSON.parse(fs.readFileSync(path.join(DIR, 'data', 'cache', 'osm_davos.json'), 'utf8'));
  for (const e of all.elements) {
    const t = e.tags || {};
    if (e.type === 'node' || !t.building || /^(roof|no|ruins|bridge)$/.test(t.building) || (parseFloat(t.layer) || 0) < 0 || t.location === 'underground') continue;
    for (const { ring } of polygons(e)) { const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]); put({ kind: 'house', ring }, Math.min(...xs) - 1, Math.max(...xs) + 1, Math.min(...zs) - 1, Math.max(...zs) + 1); }
  }
}
// (and the retaining walls cut into the ground: a bank ends at their foot)
if (fine.cuts) for (const cut of fine.cuts.values()) for (const ch of cut.chords) put({ kind: 'wall', ax: ch.ax, az: ch.az, bx: ch.bx, bz: ch.bz, half: 0.35 }, Math.min(ch.ax, ch.bx) - 0.4, Math.max(ch.ax, ch.bx) + 0.4, Math.min(ch.az, ch.bz) - 0.4, Math.max(ch.az, ch.bz) + 0.4);
const inRing = (ring, x, z) => { let on = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if ((ring[i][1] > z) !== (ring[j][1] > z) && x < ((ring[j][0] - ring[i][0]) * (z - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) on = !on; return on; };
/** What stands at (x, z): 'road', 'rail', 'track', 'path', 'house', 'bridge' or null (`skip`: ways passed over) */
function standing(x, z, skip = null) {
  let found = null;
  for (const o of near(x, z)) {
    if (o.kind === 'house') { if (inRing(o.ring, x, z)) return 'house'; continue; }
    if (skip?.has(o.r)) continue;
    const dx = o.bx - o.ax, dz = o.bz - o.az, L2 = dx * dx + dz * dz || 1e-9, t = ((x - o.ax) * dx + (z - o.az) * dz) / L2;
    // (a way's own ends are square, as the street's edge at a bridge's head; its corners round)
    if ((t < 0 && o.first) || (t > 1 && o.last)) continue;
    const f = Math.max(0, Math.min(1, t));
    if (Math.hypot(o.ax + f * dx - x, o.az + f * dz - z) > o.half) continue;
    if (o.kind === 'bridge') { found = found || 'bridge'; continue; }
    standing.way = o.r;
    return o.kind;
  }
  return found;
}
/** The ways whose line crosses a – b */
function crossing(ax, az, bx, bz, kinds) {
  const out = new Set();
  for (const [x, z] of [[ax, az], [(ax + bx) / 2, (az + bz) / 2], [bx, bz]]) for (const o of near(x, z)) {
    if (!o.r || !kinds.includes(o.kind)) continue;
    const ex = o.bx - o.ax, ez = o.bz - o.az, dx = bx - ax, dz = bz - az, den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((o.ax - ax) * ez - (o.az - az) * ex) / den, u = ((o.ax - ax) * dz - (o.az - az) * dx) / den;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) out.add(o.r);
  }
  return out;
}

const gauss = (a, sigma, ds = STEP) => {
  const n = a.length, w = Math.ceil((3 * sigma) / ds), out = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = 0, q = 0; for (let m = Math.max(0, i - w); m <= Math.min(n - 1, i + w); m++) { const g = Math.exp(-(((m - i) * ds) ** 2) / (2 * sigma * sigma)); s += a[m] * g; q += g; } out[i] = s / q; }
  return out;
};
const resample = (pts) => {
  const s = [0];
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  const n = Math.max(1, Math.round(s.at(-1) / STEP)), out = [];
  for (let k = 0, i = 1; k <= n; k++) { const q = (s.at(-1) * k) / n; while (i < pts.length - 1 && s[i] < q) i++; const t = (q - s[i - 1]) / (s[i] - s[i - 1] || 1), a = pts[i - 1], b = pts[i]; out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, under: t > 0.5 ? b.under : a.under || b.under }); }
  return out;
};
const across = (S, i) => { const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [-(b.z - a.z) / l, (b.x - a.x) / l]; };

// --- The sections ------------------------------------------------------------------------------------------------------------
const channels = [], report = [];
for (const T of TIERS) {
  const names = T.joined ? [T.joined] : [...new Set(ways.map((w) => w.name))].filter((n) => T.names.test(n));
  for (const name of names) for (const line of chainsOf(T.joined ? T.names : new RegExp(`^${name}$`))) {
    const inFrame = line.filter((p) => inside(p.x, p.z));
    if (inFrame.length < 2) continue;
    // (the part over the map: from the first to the last point in it)
    let S = resample(line.slice(line.indexOf(inFrame[0]), line.indexOf(inFrame.at(-1)) + 1));
    const xs = S.map((p) => p.x), zs = S.map((p) => p.z);
    for (let i = 0; i < S.length; i += 20) await loadTiles(Math.min(...xs.slice(i, i + 21)) - 60, Math.max(...xs.slice(i, i + 21)) + 60, Math.min(...zs.slice(i, i + 21)) - 60, Math.max(...zs.slice(i, i + 21)) + 60);
    S = S.slice(S.findIndex((p) => Number.isFinite(model(p.x, p.z)))); // (and over the model)
    while (S.length && !Number.isFinite(model(S.at(-1).x, S.at(-1).z))) S.pop();
    if (S.length < 4) continue;
    // The bed's middle: the flat bottom of the model's section near the line, twice, smoothed along the stream
    for (const [reach, sigma] of [[T.reach, 9], [T.reach * 0.7, 6]]) {
      const off = S.map((p, i) => {
        if (p.under) return 0;
        const [nx, nz] = across(S, i);
        // (downhill from the line, not over a bank: the lower ground behind a dam is not the bed)
        let lo = Infinity, at = 0;
        for (const sg of [-1, 1]) for (let d = 0, least = Infinity; d <= reach; d += 0.5) {
          const h = model(p.x + nx * d * sg, p.z + nz * d * sg);
          if (h > least + 0.45) break;
          least = Math.min(least, h);
          if (h + d * 0.015 < lo) { lo = h + d * 0.015; at = d * sg; }
        }
        let a = at, b = at;
        while (a > at - 6 && model(p.x + nx * (a - 0.5), p.z + nz * (a - 0.5)) < lo + 0.22) a -= 0.5;
        while (b < at + 6 && model(p.x + nx * (b + 0.5), p.z + nz * (b + 0.5)) < lo + 0.22) b += 0.5;
        return Math.max(-reach, Math.min(reach, (a + b) / 2));
      });
      const smooth = gauss(off, sigma), moved = S.map((p, i) => { const [nx, nz] = across(S, i); return { ...p, x: p.x + nx * smooth[i], z: p.z + nz * smooth[i] }; });
      const gx = gauss(moved.map((p) => p.x), T.tier === 1 ? 5 : 3.5), gz = gauss(moved.map((p) => p.z), T.tier === 1 ? 5 : 3.5);
      moved.forEach((p, i) => { if (i && i < moved.length - 1) { p.x = gx[i]; p.z = gz[i]; } });
      S = resample(moved);
    }
    const n = S.length, N = S.map((_, i) => across(S, i));
    // The water's level, falling downstream (the model shows the water's surface); a step of the bed stays one
    let level = S.map((p, i) => { let lo = Infinity; for (let d = -T.min - 0.5; d <= T.min + 0.5; d += 0.5) lo = Math.min(lo, model(p.x + N[i][0] * d, p.z + N[i][1] * d)); return lo; });
    const known = level.map(Number.isFinite); // (the model ends at the frame's edge)
    for (let i = 1; i < n; i++) if (!known[i]) level[i] = level[i - 1];
    for (let i = n - 2; i >= 0; i--) if (!Number.isFinite(level[i])) level[i] = level[i + 1];
    level = level.map((_, i) => { const w = level.slice(Math.max(0, i - 2), i + 3).sort((a, b) => a - b); return w[w.length >> 1]; });
    // (the least change that never rises downstream: the mean of the running minimum from above and maximum from below)
    { const dn = [...level], up = [...level]; for (let i = 1; i < n; i++) dn[i] = Math.min(dn[i], dn[i - 1]); for (let i = n - 2; i >= 0; i--) up[i] = Math.max(up[i], up[i + 1]); level = level.map((_, i) => Math.min(dn[i] * 0.75 + up[i] * 0.25, dn[i] + 0.25)); for (let i = 1; i < n; i++) level[i] = Math.min(level[i], level[i - 1]); }
    // The banks
    const sect = S.map((p, i) => {
      const [nx, nz] = N[i], side = (sg) => {
        const h = (d) => model(p.x + sg * nx * d, p.z + sg * nz * d) - level[i];
        let e = T.min; while (e < T.reach + 4 && h(e) < 0.18) e += 0.25; // the water's edge
        let k = e; while (k < e + 1.4 && h(k) < 0.6) k += 0.25; // the stones' top
        let best = -Infinity, r = k;
        for (let d = k; d <= k + RIM_REACH[T.tier]; d += 0.25) { const q = h(d); if (q > RIM_TALL) { if (r <= k) r = d; break; } const v = q - 0.17 * (d - k); if (v > best) { best = v; r = d; } }
        return { e, k, hk: Math.max(0.3, Math.min(0.8, h(k))), r: Math.max(r, k + 0.6), hr: h(r) };
      };
      return { L: side(-1), R: side(1) };
    });
    const get = (s, f) => sect.map((q) => q[s][f]);
    const c = { L: {}, R: {} };
    for (const s of ['L', 'R']) for (const f of ['e', 'k', 'r', 'hk', 'hr']) { const med = get(s, f).map((_, i, a) => { const w = a.slice(Math.max(0, i - 1), i + 2).sort((x, y) => x - y); return w[w.length >> 1]; }); c[s][f] = gauss(med, f === 'hr' ? 6 : 8); }
    if (T.sure) { // (falling on downstream, and no more than the ground there gives back)
      let low = 0;
      for (let i = 0; i < n; i++) {
        const fall = i ? level[i - 1] - level[i] : 0, need = FREEBOARD - Math.min(c.L.hr[i], c.R.hr[i]);
        low = Math.max(0, low - Math.max(0, fall), need > 0 && level[i] < T.sure ? Math.min(0.9, need) : 0);
        sect[i].low = low;
      }
      const low2 = gauss(sect.map((q) => q.low), 5);
      let prev = Infinity;
      for (let i = 0; i < n; i++) { const was = level[i]; level[i] = prev = Math.min(prev, level[i] - low2[i]); for (const s of ['L', 'R']) c[s].hr[i] += was - level[i]; }
    }
    // What stands beside: the rims stop before it. A path crossing without a bridge spans the channel; a street or a
    // track closes it (a culvert)
    const blocked = { L: new Uint8Array(n), R: new Uint8Array(n) }, closed = new Uint8Array(n), bridged = new Uint8Array(n), marks = new Uint8Array(n);
    const spanning = S.map((p, i) => (i + 1 < n ? crossing(p.x, p.z, S[i + 1].x, S[i + 1].z, ['path']) : new Set()));
    const over = S.map((p, i) => (i + 1 < n ? crossing(p.x, p.z, S[i + 1].x, S[i + 1].z, ['road', 'track', 'rail']) : new Set()));
    for (let i = 0; i < n; i++) {
      const p = S[i], skip = new Set(), cross = new Set();
      for (let m = Math.max(0, i - 4); m <= Math.min(n - 1, i + 4); m++) { for (const r of spanning[m]) skip.add(r); for (const r of over[m]) cross.add(r); }
      let on = standing(p.x, p.z, skip);
      if (on && on !== 'bridge' && on !== 'house' && !cross.has(standing.way)) on = null; // (a street along the bank, over the line by the map's inaccuracy)
      if (p.under || (on && on !== 'bridge')) { closed[i] = 1; if (process.env.CHANNELS_LOG) log(name, i, p.x.toFixed(0), p.z.toFixed(0), p.under ? 'underground' : on); continue; }
      if (on === 'bridge') bridged[i] = 1;
      for (const [s, sg] of [['L', -1], ['R', 1]]) {
        const C = c[s];
        let r = C.r[i];
        // (half way to the next sections too: a footpath's bridge is narrower than the step)
        for (const t of [-2.4, -1.2, 0, 1.2, 2.4]) for (let d = 0.5; d <= r + 0.25; d += 0.25) {
          const w = standing(p.x + sg * N[i][0] * d + N[i][1] * t, p.z + sg * N[i][1] * d - N[i][0] * t, skip);
          if (w && w !== 'bridge') { r = Math.min(r, d - 0.25); break; }
          if (w === 'bridge') bridged[i] = 1;
        }
        // (against a street's edge the bank is a wall up to the street, whatever slope the model has between)
        if (r < C.r[i] - 0.3) { blocked[s][i] = 1; const top = [0, 1, 2].map((d) => model(p.x + sg * N[i][0] * (r + d), p.z + sg * N[i][1] * (r + d)) - level[i]); C.hr[i] = Math.min(Math.max(...top), top[0] + 5); }
        C.r[i] = r;
      }
    }
    for (const s of ['L', 'R']) { // (no saw teeth where a street's corner reaches in: a narrowing carried on to its neighbours)
      const a = c[s].r, b = Float64Array.from(a);
      for (let i = 0; i < n; i++) for (const m of [i - 1, i + 1]) if (m >= 0 && m < n && !closed[m]) b[i] = Math.min(b[i], a[m] + 1.6);
      c[s].r = b;
    }
    // A channel where there is one
    for (const s of ['L', 'R']) for (let i = 0; i < n; i++) if (!closed[i]) c[s].r[i] = Math.max(c[s].r[i], T.tier === 1 ? 2.4 : 1);
    const has = S.map((p, i) => known[i] && !closed[i] && level[i] < T.below && (level[i] < T.sure || bridged[i] || i >= n - 9 || Math.min(c.L.hr[i], c.R.hr[i]) > MIN_DEPTH));
    { // (short gaps in it closed)
      for (let i = 0; i < n; i++) if (!has[i] && !closed[i] && level[i] < T.below) { let a = i, b = i; while (a > 0 && !has[a] && !closed[a]) a--; while (b < n - 1 && !has[b] && !closed[b]) b++; if (has[a] && has[b] && b - a <= 9) for (let m = a + 1; m < b; m++) has[m] = true; }
    }
    let run = null, cut = 0;
    const flush = (end) => {
      if (run === null) return;
      const a = run, b = end; run = null;
      if (b - a < 2 || ((b - a) * STEP < MIN_RUN && !(closed[a - 1] || closed[b + 1]))) return;
      const m = b - a + 1, ch = makeChannel(m, T.tier), depth = T.depth;
      ch.name = name; ch.top = { L: new Float32Array(m).fill(NaN), R: new Float32Array(m).fill(NaN) };
      for (let i = 0; i < m; i++) {
        const q = a + i; let mk = marks[q] | (bridged[q] ? BRIDGED : 0);
        ch.x[i] = S[q].x; ch.z[i] = S[q].z; ch.bed[i] = level[q] - depth + 0.02; ch.depth[i] = depth;
        for (const [s, r, k, f, h, wall] of [['L', 'rl', 'kl', 'fl', 'hl', WALL_L], ['R', 'rr', 'kr', 'fr', 'hr', WALL_R]]) {
          const C = c[s], rim = Math.max(0.6, C.r[q]);
          let knee = Math.min(C.k[q], rim - 0.25), foot = Math.min(C.e[q] - 0.35, knee - 0.35);
          foot = Math.max(0.3, foot); knee = Math.max(foot + 0.1, knee);
          if (blocked[s][q]) ch.top[s][i] = level[q] + C.hr[q];
          ch[r][i] = rim; ch[k][i] = knee; ch[f][i] = foot; ch[h][i] = depth + C.hk[q];
          if (blocked[s].subarray(Math.max(0, q - 2), q + 3).some(Boolean) && C.hr[q] > 1.2 && (C.hr[q] + depth) / Math.max(0.1, rim - foot) > 1.35) mk |= wall; // (built only where a street, a track or a house stands behind it, the gorge's cliffs are rock; a lower one is a row of blocks)
        }
        ch.marks[i] = mk;
      }
      // (a wall goes on for a while: no single sections of it, nor single gaps in it)
      for (const [bit, gap] of [[WALL_L, 3], [WALL_R, 3]]) for (const on of [true, false]) for (let i = 0; i < m;) {
        let j = i; while (j < m && !!(ch.marks[j] & bit) === !!(ch.marks[i] & bit)) j++;
        if (!!(ch.marks[i] & bit) !== on && i > 0 && j < m && j - i <= gap) for (let k = i; k < j; k++) ch.marks[k] ^= bit;
        i = j;
      }
      for (let i = 1; i < m; i++) if (ch.bed[i - 1] - ch.bed[i] > (T.tier === 1 ? 0.22 : 0.5)) ch.marks[i] |= SILL;
      ch.flags = (a > 0 && closed[a - 1] ? CULVERT_IN : 0) | (b < n - 1 && closed[b + 1] ? CULVERT_OUT : 0);
      ch.end = b === n - 1;
      channels.push(orient(ch)); cut += m - 1;
    };
    for (let i = 0; i < n; i++) { if (has[i]) { if (run === null) run = i; } else flush(i - 1); }
    flush(n - 1);
    const all = S.filter((p, i) => level[i] < T.below && !p.under).length;
    report.push([T.tier, name, ((n * STEP) / 1000).toFixed(1), ((all * STEP) / 1000).toFixed(1), ((cut * STEP) / 1000).toFixed(1)]);
  }
}

for (const l of report) log(`tier ${l[0]} ${l[1]}: ${l[4]} km of channel on ${l[3]} km open (${l[2]} km in all)`);

// --- The mouths: a stream ends in the channel it flows into, at that one's foot, on its bed --------------------------------------
{
  const probe = { ...grid, channels: null };
  for (let m = 1; m < channels.length; m++) {
    probe.channels = indexChannels(grid, channels.slice(0, m));
    const c = channels[m];
    let end = -1, hit = null;
    for (let i = Math.max(1, c.n - 14); i < c.n; i++) { const q = channelAt(probe, c.x[i], c.z[i]); if (q && q.wet) { end = i; hit = q; break; } }
    if (end < 0 || end < 2) continue;
    const { c: b, i, u } = hit, bed = b.bed[i] + (b.bed[i + 1] - b.bed[i]) * u, depth = b.depth[i] + (b.depth[i + 1] - b.depth[i]) * u, d = makeChannel(end + 1, c.tier, (c.flags & ~CULVERT_OUT) | MOUTH);
    for (const f of ['x', 'z', 'bed', 'depth', 'rl', 'kl', 'fl', 'fr', 'kr', 'rr', 'hl', 'hr', 'marks']) d[f].set(c[f].subarray(0, end + 1));
    for (let q = 0; q <= end; q++) d.bed[q] = Math.max(d.bed[q], bed);
    d.bed[end] = bed; d.depth[end] = depth; d.marks[end] = 0;
    d.name = c.name; d.top = c.top; channels[m] = orient(d);
  }
  log(`${channels.length} channels, ${channels.reduce((s, c) => s + c.n, 0)} sections, ${channels.filter((c) => c.flags & MOUTH).length} mouths, ${channels.filter((c) => c.flags & CULVERT_OUT).length} culverts`);
}

// (the offsets as the file keeps them: on a cliff a few centimetres along it are decimetres of height)
for (const c of channels) for (const f of ['rl', 'kl', 'fl', 'fr', 'kr', 'rr']) for (let i = 0; i < c.n; i++) c[f][i] = Math.round(c[f][i] * 10) / 10;

// --- The ground round them --------------------------------------------------------------------------------------------------------
const C = indexChannels(grid, channels), FW = (cols - 1) * R + 1, CHUNK_LINE = 64;
grid.channels = C;
{
  const REACH = 15; // m from the rims the ground is laid anew
  const isFine = (k) => !!(fine.mask[k >> 3] & (1 << (k & 7))), isCut = (k) => !!(fine.cutMask && fine.cutMask[k >> 3] & (1 << (k & 7)));
  const vert = (i, j, a, b) => (j * R + b) * FW + i * R + a;
  // The cells in reach, and every surface vertex in them with its height as it is
  const zone = new Set();
  for (const c of channels) for (let i = 0; i < c.n; i++) {
    const r = Math.max(c.rl[i], c.rr[i]) + REACH;
    for (let cj = Math.floor((c.z[i] - r - minZ) / cell); cj <= Math.floor((c.z[i] + r - minZ) / cell); cj++) for (let ci = Math.floor((c.x[i] - r - minX) / cell); ci <= Math.floor((c.x[i] + r - minX) / cell); ci++) if (ci > 0 && cj > 0 && ci < cols - 2 && cj < rows - 2) zone.add(cj * cols + ci);
  }
  const H = new Map(), cutWas = new Map(); // vertex -> height; cut cell -> its regions' heights
  const base = (k, a, b) => { const h00 = heights[k], h10 = heights[k + 1], h01 = heights[k + cols], h11 = heights[k + cols + 1], u = a / R, v = b / R; return u >= v ? h00 + u * (h10 - h00) + v * (h11 - h10) : h00 + v * (h01 - h00) + u * (h11 - h01); };
  const grown = new Set();
  for (const k of zone) for (const m of [k, k - 1, k + 1, k - cols, k + cols, k - cols - 1, k - cols + 1, k + cols - 1, k + cols + 1]) grown.add(m);
  for (const k of grown) {
    const i = k % cols, j = (k - i) / cols, o = fineSlot(grid, k);
    if (o < 0) { for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const q = vert(i + a, j + b, 0, 0); if (!H.has(q)) H.set(q, heights[(j + b) * cols + i + a]); } continue; }
    for (let b = 0; b <= R; b++) for (let a = 0; a <= R; a++) H.set(vert(i, j, a, b), base(k, a, b) + fine.res[o + b * V + a]);
    if (isCut(k)) { const cut = fine.cuts.get(k), n = V * V << cut.chords.length, w = new Float64Array(n); for (let q = 0; q < n; q++) w[q] = base(k, q % V, Math.floor((q % (V * V)) / V)) + fine.cutRes[cut.at + q]; cutWas.set(k, w); }
  }
  // (a vertex on the edge of a plain cell, or on a chunk's line, lies between its cell's corners: [corner, corner])
  const tied = new Map();
  for (const k of grown) {
    if (!isFine(k)) continue;
    const i = k % cols, j = (k - i) / cols;
    for (let q = 1; q < R; q++) for (const [a, b, other, line, p0, p1] of [
      [q, 0, k - cols, j % CHUNK_LINE === 0, vert(i, j, 0, 0), vert(i + 1, j, 0, 0)], [q, R, k + cols, (j + 1) % CHUNK_LINE === 0, vert(i, j + 1, 0, 0), vert(i + 1, j + 1, 0, 0)],
      [0, q, k - 1, i % CHUNK_LINE === 0, vert(i, j, 0, 0), vert(i, j + 1, 0, 0)], [R, q, k + 1, (i + 1) % CHUNK_LINE === 0, vert(i + 1, j, 0, 0), vert(i + 1, j + 1, 0, 0)]
    ]) if (line || !isFine(other)) tied.set(vert(i, j, a, b), [p0, p1, q / R]);
  }
  /** The vertices a point's height hangs on: [vertex, weight, …] */
  const weights = (x, z) => {
    const u = (x - minX) / cell, v = (z - minZ) / cell, i = Math.floor(u), j = Math.floor(v), k = j * cols + i, out = [];
    const add = (q, w) => { if (w < 1e-9) return; const t = tied.get(q); if (t) out.push(t[0], w * (1 - t[2]), t[1], w * t[2]); else out.push(q, w); };
    const f = isFine(k) ? R : 1, m = R / f, fu = (u - i) * f, fv = (v - j) * f, a = Math.min(f - 1, Math.floor(fu)), b = Math.min(f - 1, Math.floor(fv)), s = fu - a, t = fv - b;
    add(vert(i, j, a * m, b * m), 1 - Math.max(s, t)); add(vert(i, j, (a + 1) * m, (b + 1) * m), Math.min(s, t));
    if (s >= t) add(vert(i, j, (a + 1) * m, b * m), s - t); else add(vert(i, j, a * m, (b + 1) * m), t - s);
    return { k, out };
  };
  const onRail = new Set(), walled = new Set();
  // Held: the vertices the streets' and tracks' beds hang on, and the retaining walls' cells — not those in a channel
  const held = new Set(), px = (q) => minX + ((q % FW) / R) * cell, pz = (q) => minZ + (Math.floor(q / FW) / R) * cell;
  const beds = [...DAVOS_DATA.roads.filter((r) => !r.bridge && !r.tunnel && DRIVE.test(r.kind)).map((r) => [r.pts, r.width / 2 + 0.8, false]), ...DAVOS_DATA.railways.filter((r) => !r.bridge && !r.tunnel).map((r) => [r.pts, 2.4, true])];
  for (const [pts, half, rail] of beds) for (let i = 0; i + 3 < pts.length; i += 2) {
    const [ax, az, bx, bz] = pts.slice(i, i + 4), l = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / l, uz = (bz - az) / l;
    for (let s = 0; s <= l; s += 1.5) for (let o = -half; o <= half + 0.01; o += half / 2) {
      const x = ax + ux * s - uz * o, z = az + uz * s + ux * o, k = Math.floor((z - minZ) / cell) * cols + Math.floor((x - minX) / cell);
      if (!zone.has(k)) continue;
      const w = weights(x, z).out;
      for (let m = 0; m < w.length; m += 2) { held.add(w[m]); if (rail) onRail.add(w[m]); }
    }
  }
  for (const k of cutWas.keys()) { const i = k % cols, j = (k - i) / cols; for (let b = 0; b <= R; b++) for (let a = 0; a <= R; a++) { held.add(vert(i, j, a, b)); walled.add(vert(i, j, a, b)); } }
  // The unknowns: the vertices within REACH of a channel
  const dist = (x, z) => { // (m outside the nearest rim, 0 in a channel)
    if (channelAt(grid, x, z)) return 0;
    let best = Infinity;
    const ci = Math.floor((x - minX) / cell), cj = Math.floor((z - minZ) / cell);
    for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) for (const code of C.cells.get((cj + dj) * cols + ci + di) || []) {
      const c = channels[Math.floor(code / 65536)], q = stretchCorners(c, code % 65536);
      for (const [a, b] of [[q[0], q[1]], [q[3], q[2]]]) { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1e-9))); best = Math.min(best, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); }
    }
    return best;
  };
  // The ways near a channel with their heights every 2 m: the model's along the line, smoothed
  const laidWays = [];
  for (const r of DAVOS_DATA.roads) {
    if (r.tunnel || r.bridge) continue;
    const drive = DRIVE.test(r.kind), line = [];
    let any = false;
    for (let i = 0; i + 3 < r.pts.length; i += 2) {
      const [ax, az, bx, bz] = r.pts.slice(i, i + 4), l = Math.hypot(bx - ax, bz - az) || 1, m = Math.max(1, Math.ceil(l / 2));
      for (let q = i ? 1 : 0; q <= m; q++) { const x = ax + ((bx - ax) * q) / m, z = az + ((bz - az) * q) / m, k = Math.floor((z - minZ) / cell) * cols + Math.floor((x - minX) / cell), on = zone.has(k); any = any || on; line.push({ x, z, on, nx: -(bz - az) / l, nz: (bx - ax) / l }); }
    }
    if (!any || line.length < 3) continue;
    const raw = line.map((p) => model(p.x, p.z));
    if (raw.some((v) => !Number.isFinite(v))) continue;
    // (a carriageway's bed as it is at its middle, where that is no lower: by a bridge's head the bare model falls away)
    let h = gauss(raw, drive ? 8 : 5, 2);
    if (drive) h = gauss(h.map((v, i) => (line[i].on ? Math.max(v, plainHeight(grid, line[i].x, line[i].z)) : plainHeight(grid, line[i].x, line[i].z))), 2.5, 2);
    laidWays.push({ r, drive, line, h, half: drive ? r.width / 2 : Math.max(0.6, (r.width || 2) / 2) });
  }
  // (a carriageway keeps its bed; only where the river's old bowl reached into it, over OFF m off its height, its
  // vertices by the channel are laid anew at that)
  const NEAR = 6, OFF = 0.35, off = new Set();
  for (const { drive, line, h, half } of laidWays) if (drive) line.forEach((p, i) => {
    if (!p.on) return;
    for (const o of [-1, 0, 1]) {
      const { out } = weights(p.x + p.nx * o * half, p.z + p.nz * o * half);
      let y = 0;
      for (let m = 0; m < out.length; m += 2) y += (H.get(out[m]) ?? NaN) * out[m + 1];
      if (h[i] - y > OFF) for (let m = 0; m < out.length; m += 2) off.add(out[m]);
    }
  });
  let freed = 0;
  for (const q of [...held]) if (off.has(q) && !onRail.has(q) && !walled.has(q) && dist(px(q), pz(q)) < NEAR) { held.delete(q); freed++; }
  // (the ground in the houses and at their feet as the terrain's fine level laid it, tools/build-davos-terrain.mjs)
  const inHouse = (x, z) => near(x, z).some((o) => o.kind === 'house' && inRing(o.ring, x, z)), byHouse = (x, z) => [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2], [4, 0], [-4, 0], [0, 4], [0, -4], [3, 3], [3, -3], [-3, 3], [-3, -3]].some(([a, b]) => inHouse(x + a, z + b));
  for (const q of H.keys()) if (!held.has(q) && !tied.has(q) && byHouse(px(q), pz(q)) && !channelAt(grid, px(q), pz(q)) && (inHouse(px(q), pz(q)) || dist(px(q), pz(q)) > 4 || H.get(q) > model(px(q), pz(q)) - 0.35)) held.add(q); // (nearer the river's bowl may have it)
  const free = new Map(), reach = new Map();
  for (const q of H.keys()) { if (held.has(q) || tied.has(q)) continue; const d = dist(px(q), pz(q)); if (d < REACH) { free.set(q, free.size); reach.set(q, d); } }
  // The samples: the model's own pixels outside the rims, the rims themselves (heavier: they show), and lightly the line
  // from rim to rim inside
  const rowsV = [], rowsW = [], rowsT = [], rowsS = [];
  const sample = (x, z, h, w) => {
    if (!Number.isFinite(h)) return;
    const { k, out } = weights(x, z);
    if (isCut(k)) return;
    let t = h, any = false; const vs = [], ws = [];
    for (let m = 0; m < out.length; m += 2) { const f = free.get(out[m]); if (f === undefined) { const g = H.get(out[m]); if (g === undefined) return; t -= g * out[m + 1]; } else { any = true; vs.push(f); ws.push(out[m + 1]); } }
    if (any) { rowsV.push(vs); rowsW.push(ws); rowsT.push(t); rowsS.push(w); }
  };
  // (the pixels just outside a rim that is a street's wall: the model's slope there is the wall's)
  const slope = new Set(), pixelOf = (x, z) => Math.floor(x / 2) * 1e5 + Math.floor(z / 2);
  for (const c of channels) for (let i = 0; i < c.n; i++) for (const [s, sg, rim] of [['L', -1, c.rl], ['R', 1, c.rr]]) if (c.top[s][i] === c.top[s][i]) for (let d = 0; d <= 2.5; d += 0.5) for (const t of [-2, -1, 0, 1, 2]) {
    const x = c.x[i] + sg * c.nx[i] * (rim[i] + d) + c.nz[i] * t, z = c.z[i] + sg * c.nz[i] * (rim[i] + d) - c.nx[i] * t;
    if (model(x, z) < c.top[s][i] - 0.4) slope.add(pixelOf(x, z));
  }
  for (const k of zone) {
    const i = k % cols, j = (k - i) / cols, x0 = minX + i * cell, z0 = minZ + j * cell;
    for (let b = 1; b < cell; b += 2) for (let a = 1; a < cell; a += 2) {
      const x = x0 + a, z = z0 + b, q = channelAt(grid, x, z);
      if (!q) { if (!slope.has(pixelOf(x, z)) && !inHouse(x, z)) sample(x, z, model(x, z), 1); continue; }
      const L = (A) => A[q.i] + (A[q.i + 1] - A[q.i]) * q.u, nx = L(q.c.nx), nz = L(q.c.nz), rl = L(q.c.rl), rr = L(q.c.rr), cx = x - nx * q.d, cz = z - nz * q.d;
      const pick = (t, f) => (t === t ? t : f), l = pick(q.c.top.L[q.i], model(cx - nx * rl, cz - nz * rl)), r = pick(q.c.top.R[q.i], model(cx + nx * rr, cz + nz * rr));
      sample(x, z, l + ((r - l) * (q.d + rl)) / (rl + rr), 0.08);
    }
  }
  channels.forEach((c, o) => { for (let i = 0; i + 1 < c.n; i++) for (const t of [0, 0.5]) for (const [sg, rim, s] of [[-1, c.rl, 'L'], [1, c.rr, 'R']]) {
    const at = (m) => [c.x[m] + sg * c.nx[m] * rim[m], c.z[m] + sg * c.nz[m] * rim[m]], a = at(i), b = at(i + 1), x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, q = channelAt(grid, x, z);
    const top = t ? (c.top[s][i] + c.top[s][i + 1]) / 2 : c.top[s][i];
    if (!q || q.o === o) sample(x, z, top === top ? top : model(x, z), 3);
  } });
  // (the ways along the banks: level across at their height smoothed along them, so that a path on a dam's crest does not
  // take the facets' ups and downs; the carriageways the same)
  for (const { drive, line, h, half } of laidWays) line.forEach((p, i) => {
    if (p.on) for (const o of [-1, -0.5, 0, 0.5, 1]) { const x = p.x + p.nx * o * half, z = p.z + p.nz * o * half; if (!channelAt(grid, x, z)) sample(x, z, h[i], drive ? (Math.abs(o) === 1 ? 14 : 6) : 2); } // (its edges heaviest: the kerbs stand there)
  });
  // (the bridges' heads at their decks)
  for (const r of [...DAVOS_DATA.roads, ...DAVOS_DATA.railways]) if (r.bridge && !r.tunnel && r.ys) for (const [i, j] of [[0, 1], [r.ys.length - 1, r.ys.length - 2]]) {
    const x = r.pts[i * 2], z = r.pts[i * 2 + 1], dx = x - r.pts[j * 2], dz = z - r.pts[j * 2 + 1], l = Math.hypot(dx, dz) || 1, half = Math.max(0.5, (r.width || 4) / 2 - 0.5);
    if (!zone.has(Math.floor((z - minZ) / cell) * cols + Math.floor((x - minX) / cell))) continue;
    for (const s of [0, 1, 2]) for (const o of [-1, 0, 1]) { const px = x + (dx / l) * s - (dz / l) * o * half, pz = z + (dz / l) * s + (dx / l) * o * half; if (!channelAt(grid, px, pz)) sample(px, pz, r.ys[i] - 0.03, 12); }
  }
  // (conjugate gradients on the normal equations, from the heights as they are, a hair of which holds what no sample does)
  const n = free.size, x = new Float64Array(n), x0 = new Float64Array(n), KEEP = 0.01;
  for (const [q, f] of free) x[f] = x0[f] = H.get(q);
  const mul = (p) => { const out = new Float64Array(n); for (let m = 0; m < rowsV.length; m++) { const vs = rowsV[m], ws = rowsW[m]; let s = 0; for (let g = 0; g < vs.length; g++) s += p[vs[g]] * ws[g]; s *= rowsS[m]; for (let g = 0; g < vs.length; g++) out[vs[g]] += s * ws[g]; } for (let f = 0; f < n; f++) out[f] += KEEP * p[f]; return out; };
  const rhs = new Float64Array(n);
  for (let m = 0; m < rowsV.length; m++) for (let g = 0; g < rowsV[m].length; g++) rhs[rowsV[m][g]] += rowsS[m] * rowsT[m] * rowsW[m][g];
  for (let f = 0; f < n; f++) rhs[f] += KEEP * x0[f];
  const dot = (a, b) => { let s = 0; for (let f = 0; f < n; f++) s += a[f] * b[f]; return s; };
  let r = mul(x).map((v, f) => rhs[f] - v), p = Float64Array.from(r), rr = dot(r, r), its = 0;
  for (; its < 300 && rr > 1e-6 * n; its++) { const Ap = mul(p), a = rr / dot(p, Ap); for (let f = 0; f < n; f++) { x[f] += a * p[f]; r[f] -= a * Ap[f]; } const r2 = dot(r, r), b = r2 / rr; rr = r2; for (let f = 0; f < n; f++) p[f] = r[f] + b * p[f]; }
  // (eased into the ground as it is over the last metres; never more than MOVE m off it outside a channel)
  let moved = 0;
  for (const [q, f] of free) {
    const d = reach.get(q), w = Math.min(1, (REACH - d) / 6), was = x0[f];
    const h = was + (x[f] - was) * w;
    if (Math.abs(h - was) > 0.05) moved++;
    H.set(q, h);
  }
  // (no ground through a bridge's deck: what still stands over it goes down)
  const under = [];
  for (const r of [...DAVOS_DATA.roads, ...DAVOS_DATA.railways]) if (r.bridge && !r.tunnel && r.ys) for (let i = 0; i + 1 < r.ys.length; i++) {
    const [ax, az, bx, bz] = r.pts.slice(i * 2, i * 2 + 4), l = Math.hypot(bx - ax, bz - az) || 1, m = Math.ceil(l * 1.5), half = Math.max(0.4, r.width ? r.width / 2 + (DRIVE.test(r.kind) ? 3 : 0.4) : 2.6); // (with its sidewalks, js/terrain.js deckHalfWidth)
    if (!zone.has(Math.floor((az - minZ) / cell) * cols + Math.floor((ax - minX) / cell)) && !zone.has(Math.floor((bz - minZ) / cell) * cols + Math.floor((bx - minX) / cell))) continue;
    for (let q = 0; q <= m; q++) for (const o of [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1]) { const x = ax + ((bx - ax) * q) / m - ((bz - az) / l) * o * half, z = az + ((bz - az) * q) / m + ((bx - ax) / l) * o * half; if (zone.has(Math.floor((z - minZ) / cell) * cols + Math.floor((x - minX) / cell))) under.push([x, z, r.ys[i] + ((r.ys[i + 1] - r.ys[i]) * q) / m - 0.08]); }
  }
  const moves = (q) => free.has(q) || (held.has(q) && !onRail.has(q) && !walled.has(q)), lowered = new Set();
  for (let round = 0; round < 25; round++) for (const [x, z, y] of under) {
    if (channelAt(grid, x, z)) continue;
    const { out } = weights(x, z);
    let h = 0, w2 = 0;
    for (let m = 0; m < out.length; m += 2) { h += (H.get(out[m]) ?? NaN) * out[m + 1]; if (moves(out[m])) w2 += out[m + 1] ** 2; }
    if (h > y && w2 > 0.02) for (let m = 0; m < out.length; m += 2) if (moves(out[m])) { H.set(out[m], H.get(out[m]) - ((h - y) * out[m + 1]) / w2); lowered.add(out[m]); }
  }
  // Back into the grid: the 8 m nodes in its decimetres, the fine vertices as residuals over them (a node's own too where
  // every cell round it is fine: its centimetres), the walls' regions with them
  const node = new Map();
  for (const q of H.keys()) { const a = q % FW, b = Math.floor(q / FW); if (a % R || b % R) continue; const k = (b / R) * cols + a / R; if (free.has(q) || lowered.has(q)) { heights[k] = Math.round(H.get(q) * 10) / 10; node.set(k, 1); } }
  for (const k of grown) {
    const o = fineSlot(grid, k), i = k % cols, j = (k - i) / cols;
    if (o < 0) continue;
    for (let b = 0; b <= R; b++) for (let a = 0; a <= R; a++) {
      const q = vert(i, j, a, b);
      let v = H.get(q) - base(k, a, b);
      if (tied.has(q)) v = 0;
      else if (a % R === 0 && b % R === 0) { const c = (j + b / R) * cols + i + a / R; v = [c, c - 1, c - cols, c - cols - 1].every((m) => m >= 0 && isFine(m)) && (i + a / R) % CHUNK_LINE && (j + b / R) % CHUNK_LINE ? H.get(q) - heights[c] : 0; }
      fine.res[o + b * V + a] = Math.round(v * 100) / 100;
    }
    if (isCut(k)) { const cut = fine.cuts.get(k), w = cutWas.get(k); for (let q = 0; q < w.length; q++) { const a = q % V, b = Math.floor((q % (V * V)) / V), at = fine.res[fineSlot(grid, k) + b * V + a]; fine.cutRes[cut.at + q] = Math.round((w[q] - base(k, a, b)) * 100) / 100; void at; } }
  }
  log(`the ground round them: ${free.size} vertices laid (${moved} by over 5 cm), ${held.size} held by streets, tracks, walls and houses, ${freed} of the streets' by a channel laid anew, ${rowsV.length} samples, ${its} steps`);
}

// No bank under its water: where the ground beside came out too low all the same, the water goes down with it
{
  const plain = { ...grid, channels: null };
  let sunk = 0, worst = 0;
  // (a metre at most; more only where the river falls steeply, below Glaris and in the gorge, over blocks from one section
  // to the next, and has its height back after a few)
  // (a rim in the mouth of a stream coming in has no ground of its own)
  const mouthAt = (c, x, z) => { const q = channelAt(grid, x, z); return !!q && q.c !== c; };
  const was = new Map(channels.map((c) => [c, Float32Array.from(c.bed)]));
  const floor = (c, i) => { const w = was.get(c), a = Math.max(0, i - 6), b = Math.min(c.n - 1, i + 6); const fall = (w[a] - w[b]) / (b - a); return w[i] - (fall > 0.25 ? 5 : fall > 0.1 ? 2.7 : 1); };
  for (const c of channels) for (let i = 0, prev = Infinity; i < c.n; i++) {
    const rim = Math.min(...[[-1, c.rl], [1, c.rr]].map(([sg, r]) => { const x = c.x[i] + sg * c.nx[i] * r[i], z = c.z[i] + sg * c.nz[i] * r[i]; return mouthAt(c, x, z) ? Infinity : plainHeight(plain, x, z); }));
    const last = c.flags & MOUTH && i > c.n - 6, want = Math.min(c.bed[i], prev, last ? Infinity : rim - 0.18 - c.depth[i]), to = Math.max(want, floor(c, i));
    if (to < c.bed[i] - 0.02) { sunk++; worst = Math.max(worst, c.bed[i] - to); c.bed[i] = to; }
    prev = c.bed[i];
  }
  // (and between two sections, where the ground dips along the rim)
  for (const c of channels) for (let round = 0; round < 40; round++) {
    let any = false;
    for (let i = 0; i + 1 < c.n - (c.flags & MOUTH ? 6 : 0); i++) for (const t of [0.2, 0.4, 0.6, 0.8]) for (const [sg, rim] of [[-1, c.rl], [1, c.rr]]) {
      const j = i + 1, m = (A, B) => A + (B - A) * t, x = m(c.x[i] + sg * c.nx[i] * rim[i], c.x[j] + sg * c.nx[j] * rim[j]), z = m(c.z[i] + sg * c.nz[i] * rim[i], c.z[j] + sg * c.nz[j] * rim[j]);
      if (mouthAt(c, x, z)) continue;
      const over = m(c.bed[i] + c.depth[i], c.bed[j] + c.depth[j]) - (plainHeight(plain, x, z) - 0.1);
      if (over > 0.02) { const k = t < 0.5 ? i : j, d = Math.min(2, over / Math.max(t, 1 - t)); const to = Math.max(c.bed[k] - d, floor(c, k)); if (to < c.bed[k] - 0.01) { worst = Math.max(worst, c.bed[k] - to); c.bed[k] = to; sunk++; any = true; } }
    }
    for (let i = 1; i < c.n; i++) c.bed[i] = Math.min(c.bed[i], c.bed[i - 1]);
    if (!any) break;
  }
  // (and a stream's mouth on the river's bed as it lies now)
  for (const c of channels) if (c.flags & MOUTH) {
    const e = c.n - 1; let best = Infinity, at = null;
    for (const o of channels) if (o !== c) for (let i = 0; i < o.n; i++) { const d = Math.hypot(o.x[i] - c.x[e], o.z[i] - c.z[e]); if (d < best) { best = d; at = [o, i]; } }
    if (!at || best > 20) continue;
    const drop = c.bed[e] - at[0].bed[at[1]];
    for (let i = Math.max(1, e - 5); i <= e && drop > 0.05; i++) c.bed[i] -= drop * ((i - (e - 6)) / 6);
  }
  log(`${sunk} sections' water lowered under their banks (by ${worst.toFixed(2)} m at most)`);
}

// --- The file: the same sections with the new heights, and the channels ------------------------------------------------------------
{
  const H16 = Int16Array.from(heights, (h) => Math.round(h / 0.1)), out = [Buffer.from(raw.subarray(0, 24)), Buffer.from(H16.buffer)];
  const cells = [...fine.slot.keys()], head = Buffer.alloc(10), VV = V * V;
  head.write('FIN1', 0, 'ascii'); head.writeUInt16LE(R, 4); head.writeUInt32LE(cells.length, 6);
  const res = new Int16Array(cells.length * VV);
  cells.forEach((k, m) => { const o = fine.slot.get(k); for (let v = 0; v < VV; v++) res[m * VV + v] = Math.round(fine.res[o + v] * 100); });
  out.push(head, Buffer.from(Uint32Array.from(cells).buffer), Buffer.from(res.buffer));
  if (fine.cuts?.size) {
    const h = Buffer.alloc(8); h.write('CUT2', 0, 'ascii'); h.writeUInt32LE(fine.cuts.size, 4); out.push(h);
    for (const c of fine.cuts.values()) {
      const m = c.chords.length, b = Buffer.alloc(5 + m * 20 + 1 + (VV << m) * 2);
      b.writeUInt32LE(c.k, 0); b.writeUInt8(m, 4);
      let kinds = 0;
      c.chords.forEach((ch, i) => { const o = 5 + i * 20; b.writeFloatLE(ch.ax, o); b.writeFloatLE(ch.az, o + 4); b.writeFloatLE(ch.bx, o + 8); b.writeFloatLE(ch.bz, o + 12); b.writeUInt16LE(ch.wall, o + 16); b.writeUInt16LE(ch.seq | (ch.left ? 0x4000 : 0), o + 18); kinds |= WALL_KINDS.indexOf(ch.kind) << (i * 2); });
      b.writeUInt8(kinds, 5 + m * 20);
      for (let v = 0; v < VV << m; v++) b.writeInt16LE(Math.round(fine.cutRes[c.at + v] * 100), 6 + m * 20 + v * 2);
      out.push(b);
    }
  }
  const chn = encodeChannels(channels);
  out.push(Buffer.from(chn));
  // (and the streets' level once more where the new ground reaches into a carriageway, tools/street-holes.mjs)
  const all = Buffer.concat(out), { buffer, spots, moved } = fillStreetHoles(all.buffer.slice(all.byteOffset, all.byteOffset + all.byteLength));
  fs.writeFileSync(OUT, Buffer.from(buffer));
  log(`${spots.length} pits in the streets filled (${moved} vertices)`);
  log(`wrote ${OUT}: ${(fs.statSync(OUT).size / 1048576).toFixed(2)} MB (${(raw.length / 1048576).toFixed(2)} before), the channels ${(chn.length / 1024).toFixed(0)} KB`);
}
