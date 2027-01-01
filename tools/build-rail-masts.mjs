// tools/build-rail-masts.mjs — where the masts and the gantries of the railway's overhead line really stand, out of the laser points that are neither
// ground, plants nor houses (swissSURFACE3D, 2020, swisstopo; tools/fetch-poles.py keeps them in tools/data/cache/poles), into js/rail-masts-data.js.
// Across the track a support shows as a row of points at 6.5 – 9 m (the arm's tube, the gantry's beam) square to the rails, its posts as columns of points
// below and above it; on a post's top, over 9 m, the cross arm of the feeder lines. usage: node tools/build-rail-masts.mjs [--log]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { FRAME, inMap } from '../js/davos-frame.js';
import { deckHeight, railSurfaceHeight } from '../js/terrain.js';
import { GANTRIES, at as laretAt, along as laretAlong } from '../js/laret-station-data.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), POLES = path.join(ROOT, 'tools', 'data', 'cache', 'poles');
const ACROSS = 27, STEP = 0.2, THICK = 0.34, BEAM = [6.5, 9.1], GAP = 1.5, C = 4, APART = 3.2;
const round = (v, k = 100) => Math.round(v * k) / k;

const ways = DAVOS_DATA.railways.filter((r) => r.kind === 'narrow_gauge' && !r.tunnel && r.pts.length >= 4);
const near = new Set(), key = (a, b) => a * 65536 + b;
for (const r of ways) for (let i = 2; i < r.pts.length; i += 2) {
  const [ax, az, bx, bz] = r.pts.slice(i - 2, i + 2), n = Math.ceil(Math.hypot(bx - ax, bz - az) / C);
  for (let k = 0; k <= n; k++) for (let a = -8; a <= 8; a++) for (let b = -8; b <= 8; b++) near.add(key(Math.floor((ax + ((bx - ax) * k) / n) / C) + a, Math.floor((az + ((bz - az) * k) / n) / C) + b));
}
const grid = new Map(), tiles = new Set();
for (const name of fs.readdirSync(POLES).filter((f) => f.endsWith('.npy'))) {
  tiles.add(name.slice(0, 9));
  const b = fs.readFileSync(path.join(POLES, name)), from = 10 + b.readUInt16LE(8), v = new Float64Array(b.buffer.slice(b.byteOffset + from, b.byteOffset + b.length));
  for (let i = 0; i < v.length; i += 3) {
    const x = v[i] - FRAME.E0, z = FRAME.N0 - v[i + 1], k = key(Math.floor(x / C), Math.floor(z / C));
    if (near.has(k)) { if (!grid.has(k)) grid.set(k, []); grid.get(k).push([x, z, v[i + 2] - FRAME.H0]); }
  }
}

/** The laser points within `half` m of the line across the track at p, as { l (m to the left of the way), o (m along it), h (over the rails) } */
function slice(p, y, half, reach = ACROSS) {
  const out = [], nx = -p.dz, nz = p.dx, seen = new Set();
  for (let l = -reach; l <= reach; l += C / 2) for (const o of [-half, half]) seen.add(key(Math.floor((p.x + nx * l + p.dx * o) / C), Math.floor((p.z + nz * l + p.dz * o) / C)));
  for (const k of seen) for (const [qx, qz, qy] of grid.get(k) || []) {
    const ox = qx - p.x, oz = qz - p.z, o = ox * p.dx + oz * p.dz;
    if (Math.abs(o) <= half) { const l = ox * nx + oz * nz; if (Math.abs(l) <= reach) out.push({ l, o, h: qy - y }); }
  }
  return out;
}
/** The row of points at a beam's height that reaches the track, as [from, to, count], or null */
function beamAt(pts) {
  const row = pts.filter((q) => q.h > BEAM[0] && q.h < BEAM[1]).sort((a, b) => a.l - b.l);
  let from = -1, best = null;
  for (let i = 0; i <= row.length; i++) {
    if (i && i < row.length && row[i].l - row[i - 1].l < GAP) continue;
    if (from >= 0) { const a = row[from].l, b = row[i - 1].l, n = i - from; if (a < 1.1 && b > -1.1 && b - a > 1.5 && n >= 4 && (!best || n > best.n)) best = { a, b, n, hs: row.slice(from, i).map((q) => q.h).sort((p, q) => p - q) }; }
    from = i;
  }
  return best;
}
/** The posts in a slice: columns of points from low down to over the beam */
function postsIn(pts, a, b, beam) {
  const found = [];
  for (let l = a - 1; l <= b + 1; l += 0.1) {
    const own = pts.filter((q) => Math.abs(q.l - l) < 0.28 && q.h > 0.8 && q.h < 13 && Math.abs(q.h - beam) > 0.35), bins = new Set(own.map((q) => Math.floor(q.h * 2)));
    const high = [...bins].filter((k) => k > 8 && k < beam * 2).length, top = Math.max(0, ...own.map((q) => q.h));
    const low = [...bins].filter((k) => k < 9).length;
    if (bins.size >= 5 && high >= 2) found.push({ low, l: own.reduce((t, q) => t + q.l, 0) / own.length, n: bins.size + own.length * 0.01, top: Math.max(top, beam) });
  }
  const out = [];
  for (const f of found.sort((p, q) => q.n - p.n)) if (out.every((o) => Math.abs(o.l - f.l) > 1.6)) out.push(f);
  // (several: only what comes down to the ground, not a floodlight's pole on the beam; of two side by side the clearer one)
  const firm = out.length > 1 ? out.filter((q) => q.low >= 2).filter((q, i, l) => l.slice(0, i).every((o) => Math.abs(o.l - q.l) > 3)) : out;
  return (firm.length ? firm : out.slice(0, 1)).sort((p, q) => p.l - q.l);
}

const supports = [], missing = new Map();
for (const r of ways) {
  const pts = [], cum = [0];
  for (let i = 0; i < r.pts.length; i += 2) pts.push({ x: r.pts[i], z: r.pts[i + 1] });
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  const len = cum[cum.length - 1];
  const on = (s) => { let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; const t = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1e-6); return [pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, pts[i - 1].z + (pts[i].z - pts[i - 1].z) * t]; };
  const found = [];
  for (let s = 0; s <= len; s += STEP) {
    const [x, z] = on(s);
    if (!inMap(x, z)) continue;
    const t = `${Math.floor((x + FRAME.E0) / 1000)}-${Math.floor((FRAME.N0 - z) / 1000)}`;
    if (!tiles.has(t)) { missing.set(t, (missing.get(t) || 0) + STEP); continue; }
    const [ax, az] = on(Math.max(0, s - 5)), [bx, bz] = on(Math.min(len, s + 5)), d = Math.hypot(bx - ax, bz - az) || 1, p = { x, z, dx: (bx - ax) / d, dz: (bz - az) / d };
    const deck = deckHeight(x, z), y = r.bridge && deck === deck ? deck : railSurfaceHeight(x, z);
    const all = slice(p, y, 2.2), beam = beamAt(all.filter((q) => Math.abs(q.o) < THICK));
    if (!beam) continue;
    // (a bridge over the line, a roof: as many points a step further along)
    const beside = (k) => all.filter((q) => Math.abs(q.o - k) < THICK && q.h > BEAM[0] && q.h < BEAM[1] && q.l > beam.a && q.l < beam.b).length;
    if (Math.max(beside(1.3), beside(-1.3)) > beam.n * 0.5) continue;
    found.push({ s, p, y, all, ...beam });
  }
  found.sort((a, b) => b.n - a.n);
  const own = [];
  for (const f of found) {
    if (own.some((o) => Math.abs(o.s - f.s) < APART)) continue;
    own.push(f);
    const h = f.hs[f.hs.length >> 1], posts = postsIn(f.all.filter((q) => Math.abs(q.o) < 0.55), f.a, f.b, h), nx = -f.p.dz, nz = f.p.dx, at = (l) => [f.p.x + nx * l, f.p.z + nz * l];
    let sure = true;
    if (!posts.length) { const l = Math.abs(f.a) > Math.abs(f.b) ? f.a : f.b; if (Math.abs(l) < 1.7) continue; posts.push({ l, top: h }); sure = false; }
    for (const q of posts) {
      const over = f.all.filter((e) => Math.abs(e.o) < 0.6 && Math.abs(e.l - q.l) < 1.5 && e.h > h + 0.7 && e.h < 12.5), wide = over.length ? Math.max(...over.map((e) => e.l)) - Math.min(...over.map((e) => e.l)) : 0;
      q.feeder = over.length >= 3 && wide > 0.5 && q.top > h + 0.8;
    }
    supports.push({ way: r.id, s: f.s, y: f.y, h, n: f.n, sure, a: at(Math.min(f.a, posts[0].l)), b: at(Math.max(f.b, posts[posts.length - 1].l)), posts: posts.map((q) => ({ p: at(q.l), top: q.top, feeder: q.feeder })) });
  }
}
// Parallel tracks find the same one: the longest beam with the most posts stands for all
const length = (q) => Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]), toSegment = ([x, z], [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - x, az + dz * t - z); };
const kept = [];
for (const q of supports.sort((a, b) => b.posts.length - a.posts.length || length(b) - length(a) || b.n - a.n)) {
  const same = kept.find((k) => [q.a, q.b, [(q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2]].filter((e) => toSegment(e, k.a, k.b) < 1.2).length >= 2);
  if (!same) kept.push(q);
}
if (process.argv.includes('--log')) {
  console.log(`[rail-masts] ${supports.length} found, ${kept.length} kept, ${kept.reduce((t, q) => t + q.posts.length, 0)} posts, ${kept.filter((q) => !q.sure).length} by the arm alone, ${kept.filter((q) => q.posts.length > 1).length} with more posts, feeders ${kept.filter((q) => q.posts.some((p) => p.feeder)).length}`);
  console.log('no laser points:', [...missing].map(([t, m]) => `${t} ${Math.round(m)} m`).join(', '));
  for (const r of ways) { const l = supports.filter((q) => q.way === r.id).map((q) => q.s).sort((a, b) => a - b); const len = r.pts.reduce((t, _, i) => i >= 2 && i % 2 === 0 ? t + Math.hypot(r.pts[i] - r.pts[i - 2], r.pts[i + 1] - r.pts[i - 1]) : t, 0); console.log(r.id, Math.round(len), 'spans', l.map((s, i) => Math.round(s - (l[i - 1] ?? 0))).join(' ')); }
}
// Posts the laser could not see, a platform's roof over them: read off the sections by eye; and no beam stands free for ten metres, it has a post at its end
const BY_EYE = [[-616.9, 466.4], [-651.9, 518.4]];
for (const q of kept) {
  const L = length(q) || 1, ux = (q.b[0] - q.a[0]) / L, uz = (q.b[1] - q.a[1]) / L, l = ([x, z]) => (x - q.a[0]) * ux + (z - q.a[1]) * uz, put = (m) => q.posts.push({ p: [q.a[0] + ux * m, q.a[1] + uz * m], top: q.h + 0.6, feeder: false });
  for (const e of BY_EYE) if (toSegment(e, q.a, q.b) < 1.5 && q.posts.every((p) => Math.abs(l(p.p) - l(e)) > 3)) put(l(e));
  const at = q.posts.map((p) => l(p.p));
  if (Math.min(...at) > 10.6) put(0.2);
  if (L - Math.max(...at) > 10.6) put(L - 0.2);
  q.posts.sort((a, b) => l(a.p) - l(b.p));
}
// Davos Laret is being rebuilt: what the laser saw there goes with the old station, the new one's gantries stand behind its platforms
for (let i = kept.length - 1; i >= 0; i--) { const [u, w] = laretAlong(...kept[i].a); if (u > -100 && u < 165 && Math.abs(w) < 75) kept.splice(i, 1); }
for (const [u, w0, w1] of GANTRIES) kept.push({ h: 8.1, a: laretAt(u, w0), b: laretAt(u, w1), posts: [w0, w1].map((w, i) => ({ p: laretAt(u, w), top: i ? 8.6 : 10.6, feeder: !i })) });
kept.sort((a, b) => a.a[1] - b.a[1]);
// (out on the line a beam over more than one track's width is no support: a street's bridge, a roof)
const atStation = ([x, z]) => DAVOS_DATA.stations.some((s) => Math.hypot(s.x - x, s.z - z) < 400);
for (let i = kept.length - 1; i >= 0; i--) if (length(kept[i]) > 7 && !atStation(kept[i].a)) { console.log('[rail-masts] left out', kept[i].a.map(Math.round), length(kept[i]).toFixed(1)); kept.splice(i, 1); }
const line = (q) => `  [${[...q.a, ...q.b].map((v) => round(v)).join(', ')}, ${round(q.h)}, [${q.posts.map((p) => `[${round(p.p[0])}, ${round(p.p[1])}, ${round(p.top)}, ${p.feeder ? 1 : 0}]`).join(', ')}]]`;
fs.writeFileSync(path.join(ROOT, 'js', 'rail-masts-data.js'), `// js/rail-masts-data.js — generated by tools/build-rail-masts.mjs: the supports of the RhB's overhead line as the laser survey saw them
// (swissSURFACE3D, 2020, Federal Office of Topography swisstopo): [ax, az, bx, bz (the arm's or the beam's ends), its height over the
// rails, [[x, z, top over the rails, 1: with the feeder lines' cross arm], …] (its posts)]
export const RAIL_SUPPORTS = [
${kept.map(line).join(',\n')}
];
`);
console.log('[rail-masts] wrote js/rail-masts-data.js');
