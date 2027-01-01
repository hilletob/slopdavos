// tools/build-lamp-sites.mjs — writes js/lamp-sites-data.js: where the street lamps stand (js/city-grid.js hands them to the masts and to
// the light map, the desktop's and the phone's alike).
//   1. The lamps somebody has seen (tools/fetch-lamps.mjs: Mapillary, OpenStreetMap), each moved to the edge of its street on the side it
//      was seen on (their places are good to 2–5 m). Not those in tunnels and galleries, nor a single find out in the open country.
//      Where a mast was measured there (tools/find-poles.mjs: swisstopo's laser points of 2020), at its place and of its height.
//   2. The masts measured where nobody has seen a lamp: as tall as one, alone, beside a lit street (47 % of the lamps seen have such a
//      mast within 5 m, 3 % by chance). On the main streets from 7.5 m, in the quarters from 5 m: what is lower is mostly a sign.
//   3. One or two lamps missing between two of these, where the street's own spacing is known: a gap in a row that is there. Nowhere
//      else (the user, 2026-12-31: rather no lamp than one without evidence); until then some 1100 more stood by the kind of street.
// A lamp stands behind the pavement or 1 m off the carriageway, clear of other carriageways, bays, houses, walls and stairs (cadastral survey).
// © Mapillary contributors (CC BY-SA 4.0), OpenStreetMap contributors (ODbL), Kanton Graubünden (amtliche Vermessung), swisstopo (swissSURFACE3D).
// usage: node tools/build-lamp-sites.mjs   (after npm run data:av, data:lamps and data:poles; then tools/lamp-heads.py and this once more)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { inParkingBay } from '../js/ground-markings-area.js';
import { isBenched } from '../js/path-bench.js';

const DIR = path.dirname(fileURLToPath(import.meta.url)), CACHE = path.join(DIR, 'data', 'cache');
const read = (f) => JSON.parse(fs.readFileSync(path.join(CACHE, f), 'utf8'));
const log = (...a) => console.log('[lamp-sites]', ...a);
const LIT = /^(trunk|primary|secondary|tertiary)(_link)?$|^(residential|unclassified|living_street|pedestrian)$/;
const MAIN = /^(trunk|primary|secondary|tertiary)/, WAY = /^(footway|cycleway|path|service|track|steps)$/;
const CLOSEST = 14, MOST_MISSING = 2;

// --- Grids -----------------------------------------------------------------------------------------------------------------------------
const CELL = 40;
function grid() {
  const cells = new Map();
  return {
    add(x0, z0, x1, z1, item) { for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++) for (let b = Math.floor(z0 / CELL); b <= Math.floor(z1 / CELL); b++) { const k = `${a}/${b}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(item); } },
    near(x, z, r) { const out = new Set(); for (let a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++) for (let b = Math.floor((z - r) / CELL); b <= Math.floor((z + r) / CELL); b++) for (const i of cells.get(`${a}/${b}`) || []) out.add(i); return out; }
  };
}
const boxOf = (q) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < q.length; i += 2) { a = Math.min(a, q[i]); b = Math.min(b, q[i + 1]); c = Math.max(c, q[i]); d = Math.max(d, q[i + 1]); } return [a, b, c, d]; };
const toSegment = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return { t, d: Math.hypot(ax + dx * t - x, az + dz * t - z) }; };
const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const toRing = (r, x, z) => { if (inRing(r, x, z)) return 0; let d = Infinity; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) d = Math.min(d, toSegment(x, z, r[j], r[j + 1], r[i], r[i + 1]).d); return d; };

// (tunnels: the carriageways'; the arcades along the Promenade are footways «in a tunnel» too)
const segments = grid(), tunnels = grid(), solid = grid(), houses = grid();
for (const road of DAVOS_DATA.roads) if (!road.tunnel || !WAY.test(road.kind)) for (let i = 2; i < road.pts.length; i += 2) {
  const [ax, az, bx, bz] = road.pts.slice(i - 2, i + 2), L = Math.hypot(bx - ax, bz - az);
  if (L < 0.01) continue;
  const s = { road, ax, az, bx, bz, L, ux: (bx - ax) / L, uz: (bz - az) / L }, w = road.width / 2 + 3;
  (road.tunnel ? tunnels : segments).add(Math.min(ax, bx) - w, Math.min(az, bz) - w, Math.max(ax, bx) + w, Math.max(az, bz) + w, s);
}
const addRing = (g, ring) => g.add(...boxOf(ring), ring);
for (const f of read('av_lcsf.json')) if (f.art === 'Gebaeude') { addRing(solid, f.rings[0]); addRing(houses, f.rings[0]); }
for (const f of read('av_sosf.json')) if (/^(Mauer|wichtige_Treppe|Unterstand|Brunnen)$/.test(f.art)) addRing(solid, f.rings[0]);
for (const b of DAVOS_DATA.buildings) { addRing(solid, b.ring); }
const enclosed = (x, z) => [...tunnels.near(x, z, 8)].some((s) => toSegment(x, z, s.ax, s.az, s.bx, s.bz).d < 12);
const housesNear = (x, z, r) => { let n = 0; for (const h of houses.near(x, z, r)) if (toRing(h, x, z) < r) n++; return n; };
const waters = DAVOS_DATA.water.map((w) => ({ ring: w.ring, box: boxOf(w.ring) }));
const inWater = (x, z) => waters.some(({ ring, box }) => x > box[0] && x < box[2] && z > box[1] && z < box[3] && inRing(ring, x, z));

/** The place of a lamp beside segment `s` at `t` on `side` (+1: right of its direction), or null where none can stand */
function place(s, t, side, first = null) {
  const nx = -s.uz * side, nz = s.ux * side, walk = s.road.sidewalk?.[side > 0 ? 1 : 0] || 0;
  const offsets = [...(first === null ? [] : [first]), ...(walk ? [walk + 0.35] : []), 1.3, 0.8, 0.5];
  for (const shift of [0, 3, -3, 6, -6]) for (const off of offsets) {
    const along = s.L * t + shift;
    if (along < 0 || along > s.L) continue;
    const x = s.ax + s.ux * along + nx * (s.road.width / 2 + off), z = s.az + s.uz * along + nz * (s.road.width / 2 + off);
    if (inParkingBay(x, z, 0.3) || (inWater(x, z) && !s.road.bridge) || enclosed(x, z)) continue;
    if ([...segments.near(x, z, 1)].some((o) => !WAY.test(o.road.kind) || o.road.kind === 'service' ? toSegment(x, z, o.ax, o.az, o.bx, o.bz).d < o.road.width / 2 + (o.road === s.road ? 0.4 : 0.6) : false)) continue;
    if ([...solid.near(x, z, 1)].some((r) => toRing(r, x, z) < 0.35)) continue;
    const site = { x, z, nx: -nx, nz: -nz, road: s.road };
    if (!beforeHotel(site)) return site;
  }
  return null;
}
// Where the lamps end on a road out of the town: the Flüelastrasse is lit through Davos Dorf up to Stilli and climbs unlit past the
// hamlet's last houses (x ≈ 1900, just after the bus terminus); the Dischmastrasse likewise from Duchli on
const UNLIT_BEYOND = [{ road: /Flüela/, x: 1920, z: -1765, dx: 0.97, dz: 0.24 }, { road: /Dischma/, x: 1550, z: -210, dx: 0.99, dz: 0.12 }];
// No lamp on the hotels' side of the Promenade before these ([x, z]: the hotels, OSM tourism=hotel, and the Parsennbahn's valley
// station): the masts across the street light it (the user, 2026-12-25: there are no old candelabras there)
const NO_LAMP_BEFORE = [[699, -1511], [672, -1389], [668, -1440], [544, -1165], [551, -963], [318, -735], [187, -619],
  [166, -667], [-266, -532], [-604, -121], [-590, 73], [-622, 204]];
const beforeHotel = (s) => s.road.name === 'Promenade' && NO_LAMP_BEFORE.some(([hx, hz]) => Math.hypot(hx - s.x, hz - s.z) < 32 && (hx - s.x) * s.nx + (hz - s.z) * s.nz < 0);
const beyond = ({ x, z, road }) => UNLIT_BEYOND.some((e) => e.road.test(road.name || '') && (x - e.x) * e.dx + (z - e.z) * e.dz > 0);
const sites = [], taken = grid();
function put(site, closest = CLOSEST) {
  if (!site || beyond(site) || [...taken.near(site.x, site.z, closest)].some((o) => Math.hypot(o.x - site.x, o.z - site.z) < closest)) return null;
  sites.push(site); taken.add(site.x, site.z, site.x, site.z, site);
  return site;
}

// --- 1. The lamps seen ---------------------------------------------------------------------------------------------------------------------
const found = read('lamps_found.json'), lit = (r) => LIT.test(r.kind) && !r.bay && r.verge === undefined && !isBenched(r);
const seenOn = new Map(), dropped = { tunnel: 0, alone: 0, off: 0, blocked: 0 };
const poles = read('poles_found.json').filter((p) => p.h >= 5), poleAt = grid();
for (const p of poles) poleAt.add(p.x, p.z, p.x, p.z, p);
const MAIN_MAST = 7.5; // m
/** The lit street beside (x, z): { s, t, off, side } */
const streetBy = (x, z, reach) => {
  let best = null;
  for (const s of segments.near(x, z, 14)) {
    if (!lit(s.road)) continue;
    const { t, d } = toSegment(x, z, s.ax, s.az, s.bx, s.bz), off = d - s.road.width / 2;
    if (off < reach && (!best || off < best.off)) best = { s, t, off, side: (x - s.ax) * s.uz - (z - s.az) * s.ux > 0 ? -1 : 1 };
  }
  return best;
};
const note = (site, k) => { if (!seenOn.has(k)) seenOn.set(k, []); seenOn.get(k).push(site); };
let measured = 0;
for (const l of found) {
  if (enclosed(l.x, l.z)) { dropped.tunnel++; continue; }
  if (!housesNear(l.x, l.z, 60) && found.filter((o) => o !== l && Math.hypot(o.x - l.x, o.z - l.z) < 90).length < 2) { dropped.alone++; continue; }
  const pole = [...poleAt.near(l.x, l.z, 5)].map((p) => ({ p, d: Math.hypot(p.x - l.x, p.z - l.z) })).filter((q) => q.d < 5 && !q.p.used).sort((a, b) => b.p.h - a.p.h)[0]?.p;
  let best = null, way = null;
  for (const s of segments.near(l.x, l.z, 14)) {
    const { t, d } = toSegment(l.x, l.z, s.ax, s.az, s.bx, s.bz), off = d - s.road.width / 2;
    const c = { s, t, off, side: (l.x - s.ax) * s.uz - (l.z - s.az) * s.ux > 0 ? -1 : 1 };
    if (lit(s.road)) { if (off < 8 && (!best || off < best.off)) best = c; } else if (WAY.test(s.road.kind) && off < 5 && (!way || off < way.off)) way = c;
  }
  if (best) {
    const at = pole && streetBy(pole.x, pole.z, 4.8), by = at || best, site = put(place(by.s, by.t, by.side, at && at.off > 0.3 ? at.off : null), 9);
    if (site) { note(site, by.s.road.id); if (at) { site.h = pole.h; pole.used = true; measured++; } } else dropped.blocked++;
  } else if (way) { const site = put(place(way.s, way.t, way.side, 0.5), 9); if (site) site.kind = 2; else dropped.blocked++; } else dropped.off++;
}
const seenCount = sites.length;

// --- 2. The masts measured ------------------------------------------------------------------------------------------------------------------
for (const p of poles.filter((q) => !q.used).sort((a, b) => b.h - a.h)) {
  const by = streetBy(p.x, p.z, 4.8);
  if (!by || enclosed(p.x, p.z) || (MAIN.test(by.s.road.kind) && p.h < MAIN_MAST) || !housesNear(p.x, p.z, 60)) continue;
  const site = put(place(by.s, by.t, by.side, by.off > 0.3 ? by.off : null), 16);
  if (site) { site.h = p.h; note(site, by.s.road.id); }
}
const poleCount = sites.length - seenCount;

// --- 3. The streets, their ways joined end to end by name, and the gaps along them ---------------------------------------------------------------
const pool = new Set(DAVOS_DATA.roads.filter((r) => !r.tunnel && lit(r))), ends = new Map(), key = (x, z) => `${Math.round(x * 2)}/${Math.round(z * 2)}`;
for (const r of pool) for (const k of [key(r.pts[0], r.pts[1]), key(r.pts[r.pts.length - 2], r.pts[r.pts.length - 1])]) { if (!ends.has(k)) ends.set(k, []); ends.get(k).push(r); }
const chains = [];
for (const first of pool) {
  if (!pool.has(first)) continue;
  pool.delete(first);
  const chain = [{ road: first, back: false }];
  for (const forward of [true, false]) for (;;) {
    const { road, back } = chain[forward ? chain.length - 1 : 0], p = road.pts, atEnd = forward !== back, at = atEnd ? key(p[p.length - 2], p[p.length - 1]) : key(p[0], p[1]);
    const next = (ends.get(at) || []).find((r) => pool.has(r) && r.name === road.name && MAIN.test(r.kind) === MAIN.test(road.kind));
    if (!next) break;
    pool.delete(next);
    const starts = key(next.pts[0], next.pts[1]) === at;
    if (forward) chain.push({ road: next, back: !starts }); else chain.unshift({ road: next, back: starts });
  }
  chains.push(chain);
}
let rule = 0;
const bySpacing = [];
const plan = chains.map((chain) => {
  const segs = []; let s = 0;
  for (const { road, back } of chain) {
    const p = road.pts, n = p.length / 2;
    for (let i = 1; i < n; i++) {
      const [a, b] = back ? [n - i, n - i - 1] : [i - 1, i], ax = p[a * 2], az = p[a * 2 + 1], bx = p[b * 2], bz = p[b * 2 + 1], L = Math.hypot(bx - ax, bz - az);
      if (L < 0.01) continue;
      // (the pavements are the way's own left and right)
      const r = back && road.sidewalk ? { ...road, sidewalk: [road.sidewalk[1], road.sidewalk[0]] } : road;
      segs.push({ road: r, ax, az, bx, bz, L, ux: (bx - ax) / L, uz: (bz - az) / L, s }); s += L;
    }
  }
  const length = s, seen = [];
  for (const { road } of chain) for (const site of seenOn.get(road.id) || []) {
    let best = null;
    for (const g of segs) { const { t, d } = toSegment(site.x, site.z, g.ax, g.az, g.bx, g.bz); if (!best || d < best.d) best = { d, s: g.s + g.L * t, side: (site.x - g.ax) * g.uz - (site.z - g.az) * g.ux > 0 ? -1 : 1 }; }
    seen.push(best);
  }
  seen.sort((a, b) => a.s - b.s);
  return { chain, segs, length, seen, name: chain[0].road.name, main: MAIN.test(chain[0].road.kind) };
});
/** The middle height of a street's measured masts (undefined: too few) */
const chainHeights = (chain) => { const h = chain.flatMap(({ road }) => seenOn.get(road.id) || []).map((l) => l.h).filter(Boolean).sort((a, b) => a - b); return h.length >= 3 ? h[h.length >> 1] : undefined; };
for (const { chain, segs, length, seen, name, main } of plan) {
  if (length < 25) continue;
  // The street's own spacing (the closer half of what is known: a gap may be a lamp nobody saw) and side
  const steps = seen.slice(1).map((l, i) => l.s - seen[i].s).filter((d) => d > 15 && d < 60).sort((a, b) => a - b);
  if (steps.length < 4) continue;
  const spacing = Math.max(24, Math.min(45, steps[Math.floor(steps.length * 0.4)]));
  bySpacing.push(`${name} ${Math.round(spacing)} m (${seen.length})`);
  const right = seen.filter((l) => l.side > 0).length, walks = [0, 1].map((k) => segs.reduce((a, g) => a + (g.road.sidewalk?.[k] ? g.L : 0), 0));
  const oneSide = seen.length >= 3 && Math.abs(2 * right - seen.length) >= seen.length * 0.4 ? (right * 2 > seen.length ? 1 : -1) : 0;
  const wide = main && segs[0].road.width >= 6;
  const home = oneSide || (walks[1] !== walks[0] ? (walks[1] > walks[0] ? 1 : -1) : seen.length ? seen[0].side : 1);
  const tall = chainHeights(chain);
  let flip = home;
  for (let i = 1; i < seen.length; i++) {
    const a = seen[i - 1], b = seen[i], n = Math.round((b.s - a.s) / spacing) - 1;
    if (n > MOST_MISSING) continue;
    for (let k = 1; k <= n; k++) {
      const at = a.s + ((b.s - a.s) * k) / (n + 1), g = segs.find((q) => at >= q.s && at <= q.s + q.L);
      if (!g) continue;
      flip = wide && !oneSide ? -flip : home;
      const t = (at - g.s) / g.L, x = g.ax + g.ux * g.L * t, z = g.az + g.uz * g.L * t;
      if (housesNear(x, z, main ? 40 : 45) < 2) continue;
      const site = put(place(g, t, flip) || place(g, t, -flip));
      if (site) { rule++; site.h = tall; }
    }
  }
}
// (the longest dark stretches of the streets through the town)
for (const { segs, name, length } of plan) {
  if (!/^(Promenade|Talstrasse|Bahnhofstrasse|Hauptstrasse)$/.test(name) || length < 200) continue;
  const at = sites.flatMap((l) => { let b = null; for (const g of segs) { const { t, d } = toSegment(l.x, l.z, g.ax, g.az, g.bx, g.bz); if (d < 9 && (!b || d < b.d)) b = { d, s: g.s + g.L * t }; } return b ? [b.s] : []; }).sort((a, b) => a - b);
  const gaps = at.slice(1).map((v, i) => [Math.round(v - at[i]), segs.find((g) => at[i] <= g.s + g.L)]).filter(([d]) => d > 60).map(([d, g]) => `${d} m at ${Math.round(g.ax)}/${Math.round(g.az)}`);
  log(`${name} ${Math.round(length)} m: ${at.length} lamps${gaps.length ? `, gaps ${gaps.join(', ')}` : ''}`);
}
for (const { chain } of plan) { const tall = chainHeights(chain); for (const { road } of chain) for (const l of seenOn.get(road.id) || []) l.h ??= tall; }
log(`seen ${seenCount}, ${measured} of them measured (left out: ${JSON.stringify(dropped)}), measured alone ${poleCount}, in the gaps ${rule}, together ${sites.length}`);
log(bySpacing.join(', '));

// --- What they look like: an arm bent out over the main streets, a plain mast with a short head in the quarters and along the ways. As the
// lamp itself shows where its head was measured (tools/lamp-heads.py) or somebody photographed it (Mapillary, 2025 and 2026, looked at by eye).
const ARM = 0, POST = 1, TWIN = 2, CROSS = 4;
const SEEN_SHAPES = [
  [1142, -1938, ARM], [1070, -1301, ARM], [-9014, -2517, ARM], [933, -1397, ARM], [-1611, 1954, POST], [996, -1343, POST], [730, -1145, POST],
  [-1122, 855, POST], [-8417, 10400, POST], [574, -747, POST], [-8415, 10372, TWIN], [-8998, -2496, TWIN], [-8935, -2579, TWIN], [-911, 640, CROSS]
];
const heads = fs.existsSync(path.join(CACHE, 'lamp_heads.json')) ? read('lamp_heads.json') : [];
for (const l of sites) {
  const usual = (l.kind ?? (MAIN.test(l.road.kind) ? 0 : 1)) ? POST : ARM, head = heads.find((h) => Math.hypot(h.x - l.x, h.z - l.z) < 0.5), photo = SEEN_SHAPES.find((q) => Math.hypot(q[0] - l.x, q[1] - l.z) < 2);
  const shape = photo ? photo[2] : head && head.r >= 1.4 ? ARM : head && head.r < 0.8 ? POST : usual;
  if (shape !== usual) l.shape = shape;
}
log(`shapes other than usual: ${sites.filter((l) => l.shape !== undefined).length} (measured heads: ${heads.length})`);

// --- Out: [x, z, the way it looks (°, 0 = +x, 90 = +z), road, kind], kind 0 main street, 1 quarter, 2 footway, height (dm)? -------------------------------------
const roads = [], index = new Map(), rows = sites.sort((a, b) => a.x - b.x || a.z - b.z).map((l) => {
  const id = l.road.id;
  if (!index.has(id)) { index.set(id, roads.length); roads.push(id); }
  return `[${Math.round(l.x * 10) / 10},${Math.round(l.z * 10) / 10},${Math.round(Math.atan2(l.nz, l.nx) * 180 / Math.PI)},${index.get(id)},${l.kind ?? (MAIN.test(l.road.kind) ? 0 : 1)}${l.h || l.shape !== undefined ? `,${Math.round((l.h || 0) * 10)}` : ''}${l.shape !== undefined ? `,${l.shape}` : ''}]`;
});
const lines = [];
for (let i = 0; i < rows.length; i += 8) lines.push(rows.slice(i, i + 8).join(','));
fs.writeFileSync(path.join(DIR, '..', 'js', 'lamp-sites-data.js'), `// js/lamp-sites-data.js — GENERATED by tools/build-lamp-sites.mjs, do not edit by hand.
// The street lamps: ${seenCount} seen (© Mapillary contributors, CC BY-SA 4.0; © OpenStreetMap contributors, ODbL), ${poleCount} by their mast
// in the laser points (© swisstopo, swissSURFACE3D), ${rule} in short gaps of their rows.
// [x, z, the way it looks (degrees, 0 = +x, 90 = +z), its road in LAMP_ROADS, kind: 0 main street, 1 quarter street, 2 footway,
//  the mast's height (dm) where it was measured, there or on the same street (0: it was not), its shape where it is another than usual:
//  0 an arm bent out over the street (usual on the main streets), 1 a plain mast with a short head (elsewhere), 2 two heads, 4 four]
export const LAMP_ROADS = ${JSON.stringify(roads)};
export const LAMP_SITES = [
${lines.join(',\n')}
];
`);
