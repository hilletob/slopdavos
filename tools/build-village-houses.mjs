// tools/build-village-houses.mjs — writes the houses of the villages the larger map brought (js/filisur-data.js, js/schmitten-data.js,
// js/laret-data.js), every one from what is surveyed of it, for the engine of the quarters (js/house-group.js):
//  - its volume, walls and roofs: swissBUILDINGS3D (tools/building-tiles.mjs), every building no module made by hand has taken out;
//  - its height: the surface model swissSURFACE3D (tools/surface.mjs; tools/fetch-surface.py fetches what is missing), the median of the
//    roof's points against it; where that does not fit (newer than the flight, under trees) the floor 3.1 m under the lowest ground;
//  - its chimneys: what stands up out of the roof in the surface model over a patch of under 2 m²;
//  - its roof's colour: the aerial picture's crops (data/roofs/), the median over the sunny side; red and brown is tiles, grey slates or sheet;
//  - its kind, age and storeys: the register of buildings (GWR, data/hires/gwr/gr.zip), its OpenStreetMap footprint by where it stands;
//  - its look: the village's own (STYLES below: after Mapillary's street photographs), and for the houses they show the colours read off them
//    (tools/data/village-houses-by-hand.json, by OpenStreetMap id or "x,z" of its centre). What no photograph shows is drawn by the village's
//    rule from the house's age and use and a number of its own: a guess, as good as the houses round it.
// A village's `fountains` in that file: the surveyed outlines of its fountains (amtliche Vermessung, © Kanton Graubünden), each given to the
// nearest house, whose cell draws it: a stone trough with its column (their height is not surveyed).
// A village's `leave` in that file: the centres [x, z] of the buildings this tool does not touch (another module builds them).
// usage: node tools/build-village-houses.mjs [village …] [--list]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';
import { buildingsWhere } from './building-tiles.mjs';
import { surfaceAt } from './surface.mjs';
import { groundHeight } from '../js/terrain.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { isExcluded } from '../js/swissbuildings3d.js';
import { wallFrame, onWall, pointInRing, ringArea2 } from '../js/spital-data.js';

const ROOT = path.resolve(import.meta.dirname, '..'), args = process.argv.slice(2), LIST = args.includes('--list');
const VILLAGES = {
  filisur: { box: [-12700, 13000, -9900, 14900], style: 'albula', name: 'Filisur', what: 'the village on the Albula line with Solis and the Schmelzi' },
  schmitten: { box: [-12700, 11900, -10900, 13000], style: 'schmitten', name: 'Schmitten', what: 'the village over the Landwasser between Filisur and Wiesen' },
  laret: { box: [-2100, -8000, 3900, -4000], style: 'laret', name: 'Laret', what: 'Davos Laret with the Schwarzsee, the houses of Wolfgang north of the pass and the huts of the Parsenn' }
};
const wanted = args.filter((a) => VILLAGES[a]), chosen = wanted.length ? wanted : Object.keys(VILLAGES);
const HAND = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/data/village-houses-by-hand.json'), 'utf8'));

// --- The houses other modules build by hand: their batches are out already -------------------------------------------------------
{
  const noop = () => {}, context = new Proxy({}, { get: () => () => ({ addColorStop: noop, width: 10 }) });
  globalThis.document ??= { createElement: () => ({ getContext: () => context, style: {} }) };
  const main = fs.readFileSync(path.join(ROOT, 'js/main.js'), 'utf8');
  for (const [, f] of main.matchAll(/from '\.\/([^']+)'/g)) {
    if (Object.keys(VILLAGES).some((v) => f === `${v}.js`)) continue;
    if (/excludeBuildings|houseGroup/.test(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'))) await import(`../js/${f}`);
  }
}

// --- The register ---------------------------------------------------------------------------------------------------------------
const zip = path.join(ROOT, 'data/hires/gwr/gr.zip'), table = (name) => {
  const lines = execFileSync('unzip', ['-p', zip, name], { maxBuffer: 1 << 28 }).toString('utf8').replace(/^\uFEFF/, '').split(/\r?\n/), head = lines[0].split('\t');
  return lines.slice(1).filter(Boolean).map((l) => { const c = l.split('\t'); return (f) => c[head.indexOf(f)]; });
};
const PERIOD = { 8011: 1900, 8012: 1932, 8013: 1953, 8014: 1965, 8015: 1975, 8016: 1983, 8017: 1988, 8018: 1993, 8019: 1998, 8020: 2003, 8021: 2008, 8022: 2013, 8023: 2019 };
const register = [];
for (const g of table('gebaeude_batiment_edificio.csv')) {
  const x = Number(g('GKODE')) - 2782500, z = 1185500 - Number(g('GKODN'));
  if (g('GSTAT') !== '1004' || !Object.values(VILLAGES).some(({ box: b }) => x > b[0] - 50 && x < b[2] + 50 && z > b[1] - 50 && z < b[3] + 50)) continue;
  register.push({ egid: g('EGID'), x, z, k: Number(g('GKLAS')) || Number(g('GKAT')) || 0, f: Number(g('GASTW')) || 0, y: Number(g('GBAUJ')) || PERIOD[g('GBAUP')] || 0, name: g('GBEZ') || '', address: '' });
}
{
  const by = new Map(register.map((r) => [r.egid, r]));
  for (const g of table('eingang_entree_entrata.csv')) { const r = by.get(g('EGID')); if (r && !r.address) r.address = `${g('STRNAME') || ''} ${g('DEINR') || ''}`.trim(); }
}

// --- Plan geometry ----------------------------------------------------------------------------------------------------------------
const sub = (a, b) => a.map((v, i) => v - b[i]), r2 = (v) => Math.round(v * 100) / 100;
const normal = ([a, b, c]) => {
  const u = sub(b, a), w = sub(c, a), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n);
  return { n: n.map((v) => v / (l || 1)), area: l / 2 };
};
const median = (list) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };
/** A number in [0, 1) of a house's own (its place), `k` which */
const own = (o, k) => { let n = Math.imul(Math.round(o.x * 10) ^ 0x9e3779b9, 0x45d9f3b) ^ Math.imul(Math.round(o.z * 10) + k * 7919, 0x119de1f3); n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n ^= n >>> 12; return (n >>> 0) / 4294967296; };
const toRing = (ring, x, z) => Math.min(...ring.map((a, i) => { const b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); }));
const heightIn = (tris, x, z, slack = 1e-6) => {
  let y = null;
  for (const [a, b, c] of tris) {
    const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
    if (Math.abs(d) < 1e-9) continue;
    const p = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, q = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
    if (Math.min(p, q, 1 - p - q) < -slack) continue;
    const v = p * a[1] + q * b[1] + (1 - p - q) * c[1];
    if (y === null || v > y) y = v;
  }
  return y;
};
/** The loops round a set of triangles in plan (the edges only one of them has), the largest first, the corners on a straight line left out */
function loops(tris) {
  const key = (p) => `${Math.round(p[0] * 50)} ${Math.round(p[2] * 50)}`, at = new Map(), next = new Map(), count = new Map();
  for (const t of tris) for (let i = 0; i < 3; i++) {
    const a = key(t[i]), b = key(t[(i + 1) % 3]);
    at.set(a, [t[i][0], t[i][2]]);
    if (a !== b) count.set(`${a}|${b}`, (count.get(`${a}|${b}`) || 0) + 1);
  }
  for (const k of count.keys()) { const [a, b] = k.split('|'); if (!count.has(`${b}|${a}`)) (next.get(a) || next.set(a, []).get(a)).push(b); }
  const out = [];
  while (next.size) {
    const start = next.keys().next().value, ring = [];
    for (let k = start; ;) {
      const list = next.get(k);
      if (!list) break;
      ring.push(at.get(k));
      const n = list.pop();
      if (!list.length) next.delete(k);
      k = n;
      if (k === start) break;
    }
    const slim = ring.filter((p, i) => {
      const a = ring[(i + ring.length - 1) % ring.length], b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return l < 1e-6 || Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / l > 0.03;
    });
    if (slim.length >= 3) out.push(slim);
  }
  return out.sort((a, b) => Math.abs(ringArea2(b)) - Math.abs(ringArea2(a)));
}
/**
 * The loops the walls' feet draw on the plan: the edges of wall triangles that lie at the body's floor, chained. (Where two bodies stand
 * wall to wall the survey has no wall between them: there the chain's ends are joined straight.)
 */
function footprint(walls) {
  const key = (p) => `${Math.round(p[0] * 20)} ${Math.round(p[2] * 20)}`, next = new Map(), seen = new Set(), chains = [];
  for (const t of walls) for (let i = 0; i < 3; i++) {
    const a = t[i], b = t[(i + 1) % 3], ka = key(a), kb = key(b);
    if (a[1] > 0.05 || b[1] > 0.05 || ka === kb || seen.has(`${ka}|${kb}`)) continue;
    seen.add(`${ka}|${kb}`);
    (next.get(ka) || next.set(ka, []).get(ka)).push([kb, [a[0], a[2]], [b[0], b[2]]]);
  }
  const ends = new Set([...next.values()].flat().map(([k]) => k)), take = (k) => { const l = next.get(k), e = l.pop(); if (!l.length) next.delete(k); return e; };
  const out = [];
  while (next.size) {
    const start = [...next.keys()].find((k) => !ends.has(k)) ?? next.keys().next().value, ring = [];
    let k = start;
    while (next.has(k)) { const [n, p, q] = take(k); if (!ring.length) ring.push(p); ring.push(q); k = n; if (k === start) break; }
    if (k === start) out.push(ring.slice(0, -1)); else chains.push(ring);
  }
  while (chains.length) {
    const ring = chains.shift(), far = (c) => Math.hypot(c[0][0] - ring[ring.length - 1][0], c[0][1] - ring[ring.length - 1][1]);
    for (;;) { const c = [...chains].sort((a, b) => far(a) - far(b))[0]; if (!c || far(c) >= far(ring)) break; chains.splice(chains.indexOf(c), 1); ring.push(...c); }
    out.push(ring);
  }
  const slim = (ring) => ring.filter((p, i) => { const a = ring[(i + ring.length - 1) % ring.length], b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return Math.hypot(p[0] - b[0], p[1] - b[1]) > 0.02 && (l < 1e-6 || Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / l > 0.03); });
  return out.map(slim).filter((r) => r.length >= 3 && Math.abs(ringArea2(r)) > 2).sort((a, b) => Math.abs(ringArea2(b)) - Math.abs(ringArea2(a)));
}
/** Triangles joined where they share an edge at the same height: a roof, another roof over or under it … */
function pieces(tris) {
  const key = (p) => p.map((v) => Math.round(v * 20)).join(' '), edges = new Map(), up = tris.map((_, i) => i);
  const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  tris.forEach((t, i) => { for (let j = 0; j < 3; j++) { const k = [key(t[j]), key(t[(j + 1) % 3])].sort().join('|'); if (edges.has(k)) up[root(i)] = root(edges.get(k)); else edges.set(k, i); } });
  const out = new Map();
  tris.forEach((t, i) => { const r = root(i); (out.get(r) || out.set(r, []).get(r)).push(t); });
  return [...out.values()];
}
/**
 * A roof with its eaves: the survey ends it where the walls stand, a real one reaches over them. Each corner of its outline moved out by
 * `reach` (by 0 along an edge that `free` says another house or a higher roof stands at), its height by the plane of each triangle there
 */
function overhang(tris, reach, free) {
  const key = (p) => `${Math.round(p[0] * 50)} ${Math.round(p[1] * 20)} ${Math.round(p[2] * 50)}`, edges = new Map(), corner = new Map();
  for (const t of tris) for (let i = 0; i < 3; i++) edges.set(`${key(t[i])}|${key(t[(i + 1) % 3])}`, [t[i], t[(i + 1) % 3]]);
  for (const [k, [a, b]] of edges) {
    const [ka, kb] = k.split('|'), l = Math.hypot(b[0] - a[0], b[2] - a[2]);
    if (ka === kb || l < 0.05 || edges.has(`${kb}|${ka}`)) continue;
    const out = [-(b[2] - a[2]) / l, (b[0] - a[0]) / l], e = { out, d: free([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], out) ? reach : 0 };
    for (const q of [ka, kb]) (corner.get(q) || corner.set(q, []).get(q)).push(e);
  }
  const move = new Map();
  for (const [k, list] of corner) {
    if (list.length !== 2) continue;
    const [p, q] = list, c = p.out[0] * q.out[1] - p.out[1] * q.out[0];
    // (where the two edges' moved lines cross; on a straight line just out)
    let m = Math.abs(c) < 0.15 ? p.out.map((v) => v * Math.max(p.d, q.d)) : [(p.d * q.out[1] - q.d * p.out[1]) / c, (q.d * p.out[0] - p.d * q.out[0]) / c];
    const l = Math.hypot(...m);
    if (l > reach * 2) m = m.map((v) => (v * reach * 2) / l);
    move.set(k, m);
  }
  return tris.map((t) => { const { n } = normal(t); return t.map((p) => { const m = move.get(key(p)); return m ? [p[0] + m[0], p[1] - Math.max(-0.8, Math.min(0.8, (n[0] * m[0] + n[2] * m[1]) / n[1])), p[2] + m[1]] : p; }); });
}
/** The walls the survey has, each plane's stretches with the line of their top and of their foot: [{ a, b, line: [[s, top, foot]] }] */
function wallFaces(tris) {
  const planes = [];
  for (const t of tris) {
    const { n, area } = normal(t);
    if (area < 0.005) continue;
    const l = Math.hypot(n[0], n[2]), nx = n[0] / l, nz = n[2] / l, d = t.reduce((s, p) => s + p[0] * nx + p[2] * nz, 0) / 3;
    let P = planes.find((p) => p.nx * nx + p.nz * nz > 0.9994 && Math.abs(p.d - t.reduce((s, q) => s + q[0] * p.nx + q[2] * p.nz, 0) / 3) < 0.06);
    if (!P) planes.push((P = { nx, nz, d, tris: [] }));
    P.tris.push(t);
  }
  const out = [];
  for (const P of planes) {
    // (u along the wall so that n = (−u.z, u.x) points out of it: js/spital-data.js wallFrame)
    const u = [P.nz, -P.nx], S = (p) => p[0] * u[0] + p[2] * u[1], all = P.tris.map((t) => t.map((p) => [S(p), p[1]]));
    const cuts = [...new Set(all.flat().map((p) => Math.round(p[0] * 100) / 100))].sort((a, b) => a - b).filter((s, i, l) => !i || s - l[i - 1] > 0.015);
    let open = [];
    const faces = [];
    for (let i = 0; i + 1 < cuts.length; i++) {
      const s0 = cuts[i], s1 = cuts[i + 1], sm = (s0 + s1) / 2, spans = [];
      for (const t of all) {
        // (the triangle's upper and lower edge over the stretch: straight, no corner lies inside it)
        const ys = [];
        for (let j = 0; j < 3; j++) {
          const [p, q] = [t[j], t[(j + 1) % 3]];
          if (Math.min(p[0], q[0]) > sm || Math.max(p[0], q[0]) < sm || Math.abs(p[0] - q[0]) < 1e-6) continue;
          const at = (s) => p[1] + ((q[1] - p[1]) * (s - p[0])) / (q[0] - p[0]);
          ys.push([at(sm), at(s0), at(s1)]);
        }
        if (ys.length < 2) continue;
        ys.sort((p, q) => p[0] - q[0]);
        spans.push({ lo: ys[0], hi: ys[ys.length - 1] });
      }
      spans.sort((p, q) => p.lo[0] - q.lo[0]);
      const joined = [];
      for (const s of spans) { const l = joined[joined.length - 1]; if (l && s.lo[0] <= l.hi[0] + 0.15) { if (s.hi[0] > l.hi[0]) l.hi = s.hi; } else joined.push({ lo: s.lo, hi: s.hi }); }
      const now = [];
      for (const j of joined) {
        if (j.hi[0] - j.lo[0] < 0.05) continue;
        const was = open.find((f) => { const l = f.line[f.line.length - 1]; return Math.abs(l[1] - j.hi[1]) < 0.12 && Math.abs(l[2] - j.lo[1]) < 0.12 && !now.includes(f); });
        if (was) { was.line.push([s1, j.hi[2], j.lo[2]]); now.push(was); } else { const f = { line: [[s0, j.hi[1], j.lo[1]], [s1, j.hi[2], j.lo[2]]] }; faces.push(f); now.push(f); }
      }
      open = now;
    }
    for (const { line } of faces) {
      const slim = line.filter((p, i) => {
        if (!i || i === line.length - 1) return true;
        const a = line[i - 1], b = line[i + 1], f = (p[0] - a[0]) / (b[0] - a[0]);
        return Math.abs(a[1] + (b[1] - a[1]) * f - p[1]) > 0.02 || Math.abs(a[2] + (b[2] - a[2]) * f - p[2]) > 0.02;
      });
      const s0 = slim[0][0], s1 = slim[slim.length - 1][0], W = (s) => [P.nx * P.d + u[0] * s, P.nz * P.d + u[1] * s];
      if (s1 - s0 < 0.06) continue;
      out.push({ a: W(s0), b: W(s1), line: slim.map(([s, t, b]) => [s - s0, t, b]) });
    }
  }
  return out;
}

/** The walls the survey leaves out along a footprint (two bodies wall to wall, a wall under a porch's roof): from its floor `low` to the roof */
function missingWalls(ring, faces, roof, low) {
  const out = [];
  for (let i = 0; i < ring.length; i++) {
    const F = wallFrame(ring[i], ring[(i + 1) % ring.length]), n = Math.max(1, Math.ceil(F.len / 0.25));
    if (F.len < 0.15) continue;
    const there = (s) => {
      const [x, z] = onWall(F, s);
      return faces.some((f) => {
        const G = f.F ??= wallFrame(f.a, f.b), dx = x - G.a[0], dz = z - G.a[1], t = dx * G.u[0] + dz * G.u[1];
        if (G.n[0] * F.n[0] + G.n[1] * F.n[1] < 0.9 || Math.abs(dx * G.n[0] + dz * G.n[1]) > 0.2 || t < -0.1 || t > G.len + 0.1) return false;
        let k = 0; while (k + 2 < f.line.length && f.line[k + 1][0] < t) k++;
        return Math.min(f.line[k][2], f.line[k + 1][2]) < low + 0.3;
      });
    };
    let from = null;
    for (let k = 0; k <= n; k++) {
      const gap = k < n && !there((F.len * (k + 0.5)) / n);
      if (gap && from === null) from = k;
      if (gap || from === null) continue;
      const s0 = (F.len * from) / n, s1 = (F.len * k) / n, line = [], m = Math.max(1, Math.ceil((s1 - s0) / 0.5));
      for (let j = 0; j <= m; j++) { const s = s0 + ((s1 - s0) * j) / m, y = heightIn(roof, ...onWall(F, Math.min(F.len - 0.03, Math.max(0.03, s)), -0.06), 0.02); line.push([s - s0, y, low]); }
      // (a point just off the roof: as high as the nearest on it)
      const known = line.filter((p) => p[1] !== null);
      if (known.length >= line.length * 0.5) for (const p of line) p[1] ??= [...known].sort((a, b) => Math.abs(a[0] - p[0]) - Math.abs(b[0] - p[0]))[0][1];
      from = null;
      if (line.every((p) => p[1] !== null) && s1 - s0 > 0.3) out.push({ a: onWall(F, s0), b: onWall(F, s1), line: line.filter((p, j) => !j || j === m || Math.abs((line[j - 1][1] + line[j + 1][1]) / 2 - p[1]) > 0.02) });
    }
  }
  return out;
}

// --- The roofs' colours from the aerial picture ---------------------------------------------------------------------------------------
const crops = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/roofs/index.json'), 'utf8')), pictures = new Map();
async function picture(f) {
  if (!pictures.has(f)) { const { data, info } = await sharp(path.join(ROOT, 'data/roofs', f)).removeAlpha().raw().toBuffer({ resolveWithObject: true }); pictures.set(f, { data, w: info.width, h: info.height }); }
  return pictures.get(f);
}
const linear = (c) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
/** The colour of a roof (linear): the median of the brighter half of its points in the crops, or null */
async function roofColour(u, tris) {
  const pages = crops.tiles[u];
  if (!pages) return null;
  const xs = tris.flat().map((p) => p[0]), zs = tris.flat().map((p) => p[2]), px = [];
  const lx = Math.min(...xs), hx = Math.max(...xs), lz = Math.min(...zs), hz = Math.max(...zs);
  for (const page of pages) for (const [x0, z0, x1, z1, x, y, w, h] of page.rects) {
    if (x1 < lx || x0 > hx || z1 < lz || z0 > hz) continue;
    const P = await picture(page.f);
    for (let qx = Math.max(x0, lx) + 0.3; qx < Math.min(x1, hx); qx += 0.4) for (let qz = Math.max(z0, lz) + 0.3; qz < Math.min(z1, hz); qz += 0.4) {
      if (heightIn(tris, qx, qz) === null) continue;
      const i = Math.round(x + ((qx - x0) / (x1 - x0)) * w), j = Math.round(y + ((qz - z0) / (z1 - z0)) * h), k = (Math.min(P.h - 1, Math.max(0, j)) * P.w + Math.min(P.w - 1, Math.max(0, i))) * 3;
      const c = [linear(P.data[k]), linear(P.data[k + 1]), linear(P.data[k + 2])];
      px.push([c[0] * 0.21 + c[1] * 0.72 + c[2] * 0.07, c]);
    }
  }
  if (px.length < 12) return null;
  px.sort((a, b) => a[0] - b[0]);
  const bright = px.slice(px.length >> 1);
  return [0, 1, 2].map((i) => median(bright.map((p) => p[1][i])));
}

// --- The looks -----------------------------------------------------------------------------------------------------------------------
// (linear colours; the renders a little darker than they are: the game's sun brightens them)
const C = {
  white: [0.56, 0.555, 0.53], offWhite: [0.54, 0.52, 0.46], cream: [0.55, 0.49, 0.35], ochre: [0.5, 0.36, 0.17], yellow: [0.56, 0.45, 0.2], pink: [0.54, 0.4, 0.34], salmon: [0.5, 0.31, 0.22],
  grey: [0.4, 0.395, 0.375], lime: [0.46, 0.43, 0.37], raw: [0.33, 0.31, 0.27], stone: [0.3, 0.285, 0.255], concrete: [0.31, 0.3, 0.28], terracotta: [0.33, 0.17, 0.12], sage: [0.38, 0.4, 0.32],
  logs: [0.12, 0.064, 0.036], larch: [0.25, 0.125, 0.06], honey: [0.33, 0.18, 0.08], silver: [0.17, 0.145, 0.12], barn: [0.13, 0.083, 0.05], red: [0.2, 0.045, 0.035], sheet: [0.34, 0.35, 0.35], foil: [0.62, 0.64, 0.63],
  doorBrown: [0.13, 0.062, 0.032], doorGreen: [0.05, 0.1, 0.06], doorGrey: [0.3, 0.31, 0.32], barnDoor: [0.1, 0.055, 0.03]
};
const SHUTTERS = { none: 0, green: 1, white: 2, brown: 3, red: 4, dark: 5, funnel: 6, sgraffito: 7 };
const pick = (list, r) => { const sum = list.reduce((s, [, w]) => s + w, 0); let t = r * sum; for (const [v, w] of list) { t -= w; if (t < 0) return v; } return list[list.length - 1][0]; };
const LIVING = new Set([1020, 1030, 1040, 1110, 1121, 1122, 1130, 1211, 1212, 1220, 1230, 1231, 1261, 1263, 1264, 1265, 1275, 1273]);
const FARM = new Set([1271, 1276, 1277, 1278]);
/** What a building is: living, farm, garage, works, church, glass, tank, roof, wall */
function useOf(o) {
  if (/Treibhaus/.test(o.kind)) return 'glass';
  if (/Lagertank/.test(o.kind)) return 'tank';
  if (/Mauer/.test(o.kind)) return 'wall';
  if (/Sakral|Kapelle/.test(o.kind) || /[Kk]irche|[Kk]apelle/.test(o.osm?.name || '')) return 'church';
  if (o.walls.length < 2 || /^(Offenes Gebaeude|Flugdach|Verbindungsbr)/.test(o.kind)) return 'roof';
  const k = o.register?.k || 0;
  if (LIVING.has(k)) return 'living';
  if (FARM.has(k)) return 'farm';
  if (k === 1242) return 'garage';
  if (k === 1251 || k === 1252 || k === 1060 || k === 1241 || k === 1262) return o.area > 120 ? 'works' : 'shed';
  if (k === 1272) return 'church';
  // (no entry: a wing of the house whose footprint it shares, where it is as high or the house has a hotel's name; else an annex or a barn by its size)
  if (o.wing && o.area > 30) return 'living';
  return o.area > 45 ? 'farm' : 'shed';
}
/** The village's look for a house: { colour, shutters, bay, timber: [share of the height it starts at, colour] | null, single, balcony, portal } */
const STYLES = {
  // Filisur: stone houses of the Albula valley, lime render in cream, white, ochre and grey, small deep windows splayed out like a
  // funnel, sgraffito round them on some, round-arched doors; log barns; since 1950 white villas with brown balconies
  albula(o, use) {
    const r = (k) => own(o, k), y = o.register?.y || 1900;
    if (use === 'living' && y < 1946) return {
      colour: pick([['cream', 5], ['offWhite', 5], ['white', 3], ['lime', 4], ['ochre', 1.5], ['grey', 2], ['pink', 0.8]], r(1)),
      shutters: pick([['funnel', 5], ['sgraffito', 3], ['green', 1], ['brown', 1]], r(2)), bay: 1 + r(3) * 0.18, portal: r(4) < 0.6, timber: r(5) < 0.16 ? [0.72, 'logs'] : null
    };
    if (use === 'living') return y < 2000
      ? { colour: pick([['white', 6], ['offWhite', 4], ['cream', 2]], r(1)), shutters: pick([['brown', 4], ['none', 3], ['green', 1], ['red', 0.6]], r(2)), bay: 0.95 + r(3) * 0.15, timber: r(5) < 0.3 ? [0.66, 'larch'] : null, balcony: r(6) < 0.75 ? 'timber' : null }
      : { colour: pick([['white', 4], ['offWhite', 3], ['grey', 1]], r(1)), shutters: 'dark', bay: 1, timber: r(5) < 0.35 ? [0.5, 'honey'] : null, balcony: r(6) < 0.7 ? 'glass' : null };
    return common(o, use);
  },
  // Schmitten: rendered farmhouses wall to wall along the road, white, cream, pink and yellow with shutters, many with a gable or a top
  // storey of dark boards, the barns beside them of boards over a rendered foot
  schmitten(o, use) {
    const r = (k) => own(o, k), y = o.register?.y || 1900;
    if (use === 'living' && y < 1946) return {
      colour: pick([['white', 5], ['offWhite', 4], ['cream', 2.5], ['pink', 1.2], ['yellow', 1], ['grey', 1], ['lime', 1]], r(1)),
      shutters: pick([['green', 3], ['brown', 4], ['red', 1.4], ['none', 1.4], ['funnel', 0.8]], r(2)), bay: 0.9 + r(3) * 0.16, portal: r(4) < 0.2,
      timber: r(5) < 0.36 ? [r(7) < 0.5 ? 0.6 : 0.75, r(8) < 0.6 ? 'logs' : 'larch'] : null, balcony: r(6) < 0.25 ? 'carved' : null
    };
    if (use === 'living') return { colour: pick([['white', 6], ['offWhite', 4], ['cream', 1], ['yellow', 0.5]], r(1)), shutters: y > 2000 ? 'dark' : pick([['brown', 4], ['green', 1.5], ['none', 2]], r(2)), bay: 0.95 + r(3) * 0.15, timber: r(5) < 0.55 ? [0.6, y > 1990 ? 'honey' : 'larch'] : null, balcony: r(6) < 0.75 ? 'timber' : null };
    return common(o, use);
  },
  // Laret: Walser houses of dark logs over a whitewashed ground floor, chalets of brown boards, a few white houses on the road
  laret(o, use) {
    const r = (k) => own(o, k), y = o.register?.y || 1900;
    if (use === 'living' && y < 1950) return {
      colour: pick([['white', 6], ['offWhite', 3], ['raw', 1]], r(1)), shutters: pick([['green', 3], ['none', 3], ['red', 1.4], ['brown', 1]], r(2)), bay: 0.85 + r(3) * 0.15,
      timber: r(5) < 0.85 ? [0.34, r(8) < 0.75 ? 'logs' : 'silver'] : null, balcony: r(6) < 0.3 ? 'carved' : null
    };
    if (use === 'living') return y < 2000
      ? { colour: pick([['white', 6], ['offWhite', 3]], r(1)), shutters: pick([['green', 2], ['brown', 2], ['red', 1], ['none', 2]], r(2)), bay: 0.95 + r(3) * 0.12, timber: r(5) < 0.9 ? [r(7) < 0.7 ? 0.36 : 0.62, pick([['logs', 3], ['larch', 4], ['honey', 0.6]], r(8))] : null, balcony: r(6) < 0.85 ? (r(9) < 0.5 ? 'carved' : 'timber') : null }
      : { colour: pick([['white', 3], ['grey', 1]], r(1)), shutters: 'dark', bay: 1, timber: r(5) < 0.85 ? [0.36, r(8) < 0.5 ? 'honey' : 'larch'] : null, balcony: r(6) < 0.8 ? 'timberLight' : null };
    return common(o, use);
  }
};
/** Barns, sheds, garages, works: the same in all three villages */
function common(o, use) {
  const r = (k) => own(o, k), y = o.register?.y || 1900;
  if (use === 'farm') return y > 1975 && o.area > 150
    ? { colour: 'concrete', shutters: 'none', bay: 1.6, timber: [0.3, 'honey'], single: true }
    : { colour: pick([['stone', 3], ['raw', 3], ['lime', 1]], r(1)), shutters: 'none', bay: 1.7, timber: [pick([[0.02, 3], [0.3, 4], [0.45, 2]], r(5)), pick([['barn', 4], ['logs', 3], ['silver', 3]], r(8))], single: true };
  if (use === 'garage') return { colour: pick([['white', 3], ['offWhite', 2], ['concrete', 2]], r(1)), shutters: 'dark', bay: 1.6, timber: r(5) < 0.25 ? [0.7, 'larch'] : null, single: true };
  if (use === 'works') return { colour: pick([['offWhite', 2], ['concrete', 2], ['grey', 1]], r(1)), shutters: 'dark', bay: 1.3, timber: r(5) < 0.5 ? [0.4, 'larch'] : null };
  if (use === 'shed') return { colour: pick([['offWhite', 2], ['raw', 2], ['concrete', 1]], r(1)), shutters: 'none', bay: 1.5, timber: r(5) < 0.7 ? [0.02, pick([['barn', 3], ['silver', 2], ['larch', 1]], r(8))] : null, single: true };
  if (use === 'glass') return { colour: 'foil', shutters: 'none', bay: 1, timber: null, blind: true };
  if (use === 'tank') return { colour: 'sheet', shutters: 'none', bay: 1, timber: null, blind: true };
  if (use === 'wall') return { colour: 'stone', shutters: 'none', bay: 1, timber: null, blind: true };
  if (use === 'church') return { colour: 'white', shutters: 'none', bay: 1.4, timber: null, blind: true };
  return { colour: 'barn', shutters: 'none', bay: 1, timber: null, blind: true };
}

// --- The roads a door looks at -------------------------------------------------------------------------------------------------------
const ROADS = DAVOS_DATA.roads.filter((r) => !r.tunnel && !/path|track|steps/.test(r.kind));
function roadNear(list, x, z) {
  let best = 60;
  for (const p of list) for (let i = 0; i + 3 < p.length; i += 2) {
    const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], t = Math.max(0, Math.min(1, ((x - p[i]) * dx + (z - p[i + 1]) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - p[i] - dx * t, z - p[i + 1] - dz * t));
  }
  return best;
}

// ------------------------------------------------------------------------------------------------------------------------------------------
for (const slug of chosen) {
  const V = VILLAGES[slug], [x0, z0, x1, z1] = V.box, hand = HAND[slug] || {}, leave = hand.leave || [];
  const inside = (x, z) => x > x0 && x < x1 && z > z0 && z < z1 && !isExcluded(x, z) && !leave.some(([a, b]) => Math.hypot(x - a, z - b) < 1);
  const bodies = buildingsWhere(inside, V.box), roads = ROADS.filter((r) => r.pts.some((v, i) => !(i % 2) && v > x0 - 100 && v < x1 + 100 && r.pts[i + 1] > z0 - 100 && r.pts[i + 1] < z1 + 100)).map((r) => r.pts);
  const osm = DAVOS_DATA.buildings.filter((b) => b.ring[0] > x0 - 100 && b.ring[0] < x1 + 100 && b.ring[1] > z0 - 100 && b.ring[1] < z1 + 100)
    .map((b) => ({ id: b.id, name: b.name, ring: b.ring.reduce((l, v, i) => { if (i % 2) l[l.length - 1].push(v); else l.push([v]); return l; }, []) }));
  const need = bodies.map((o) => { const p = o.tris.flat(), X = p.map((q) => q[0]), Z = p.map((q) => q[2]); return [Math.min(...X) - 3, Math.min(...Z) - 3, Math.max(...X) + 3, Math.max(...Z) + 3].map(Math.round); });
  execFileSync('python3', [path.join(ROOT, 'tools/fetch-surface.py')], { input: JSON.stringify(need), stdio: ['pipe', 'inherit', 'inherit'] });

  // 1: what each body is made of, and how high it stands
  for (const o of bodies) {
    o.roofTris = []; o.walls = []; const foot = [];
    for (const t of o.tris) { const { n, area } = normal(t); if (area < 0.002) continue; if (n[1] > 0.06) o.roofTris.push(t); else if (n[1] > -0.06) o.walls.push(t); else foot.push(t); }
    const low = foot.filter((t) => t.every((p) => p[1] < 0.3));
    const standing = footprint(o.walls), eaves = loops(o.roofTris);
    // (a few roofs reach over the walls in the survey too: how far, for the eaves this tool adds to the others)
    o.reaches = standing.length && eaves.length ? median(eaves[0].map(([x, z]) => (pointInRing(standing[0], x, z) ? 0 : toRing(standing[0], x, z)))) : 0;
    o.footed = standing.length > 0;
    o.rings = (standing.length ? standing : low.length ? loops(low) : eaves).map((r) => (ringArea2(r) < 0 ? r : r.reverse()));
    o.ring = o.rings[0];
    o.area = o.ring ? Math.abs(ringArea2(o.ring)) / 2 : 0;
    if (!o.ring || !o.roofTris.length) { o.out = 'no body'; continue; }
    const edge = o.ring.flatMap((a, i) => { const b = o.ring[(i + 1) % o.ring.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)); return Array.from({ length: n }, (_, k) => groundHeight(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n)); });
    o.lo = Math.min(...edge); o.hi = Math.max(...edge);
    const X = o.roofTris.flat().map((p) => p[0]), Z = o.roofTris.flat().map((p) => p[2]), d = [];
    o.cells = [];
    for (let x = Math.floor(Math.min(...X) * 2) / 2 + 0.25; x < Math.max(...X); x += 0.5) for (let z = Math.floor(Math.min(...Z) * 2) / 2 + 0.25; z < Math.max(...Z); z += 0.5) {
      const y = heightIn(o.roofTris, x, z), s = surfaceAt(x, z);
      if (y !== null && s !== null) { o.cells.push([x, z, y, s]); d.push(s - y); }
    }
    const m = median(d), mad = median(d.map((v) => Math.abs(v - m))), top = Math.max(...o.roofTris.flat().map((p) => p[1]));
    // (by the surface where it has the roof's shape and the roof over the ground; else 3.1 m under the lowest ground)
    o.measured = d.length > 8 && mad < 0.45 && m + top > o.lo + 1.2 && Math.abs(m - (o.lo - 3.1)) < 12;
    o.lift = o.measured ? m : o.lo - 3.1;
    for (const t of o.tris) for (const p of t) p[1] += o.lift;
    for (const c of o.cells) c[2] += o.lift;
    o.top = top + o.lift;
  }
  // (one the survey has under today's ground, or a slab on it: nothing to see)
  for (const o of bodies) if (!o.out && o.top < o.lo + 1.3 && !/Mauer/.test(o.kind)) o.out = 'in the ground';
  const standing = bodies.filter((o) => !o.out);
  for (const o of standing) o.box = [Math.min(...o.ring.map((p) => p[0])), Math.min(...o.ring.map((p) => p[1])), Math.max(...o.ring.map((p) => p[0])), Math.max(...o.ring.map((p) => p[1]))];

  // 2: the register's entry and OpenStreetMap's footprint
  // (a roof on posts, a canopy before a wall, a dormer with a body of its own up on a roof hide nothing)
  for (const o of standing) o.bare = useOf(o) === 'roof' || o.lift > o.hi + 0.5;
  const inOther = (o, x, z) => { let y = null; for (const q of standing) if (q !== o && !q.bare && x > q.box[0] - 1 && x < q.box[2] + 1 && z > q.box[1] - 1 && z < q.box[3] + 1 && pointInRing(q.ring, x, z)) y = Math.max(y ?? -Infinity, heightIn(q.roofTris, x, z, 0.02) ?? -Infinity); return y; };
  for (const g of register) { const o = standing.find((q) => pointInRing(q.ring, g.x, g.z)); if (o && (!o.register || g.k < o.register.k)) o.register = g; }
  for (const o of standing) if (!o.register) { const g = register.filter((q) => Math.hypot(q.x - o.x, q.z - o.z) < 7 && !standing.some((p) => p.register === q)).sort((p, q) => Math.hypot(p.x - o.x, p.z - o.z) - Math.hypot(q.x - o.x, q.z - o.z))[0]; if (g) o.register = g; }
  for (const o of standing) {
    let best = 0;
    const pts = [];
    for (let x = o.box[0] + 0.5; x < o.box[2]; x += 1) for (let z = o.box[1] + 0.5; z < o.box[3]; z += 1) if (pointInRing(o.ring, x, z)) pts.push([x, z]);
    for (const b of osm) { const n = pts.filter(([x, z]) => pointInRing(b.ring, x, z)).length / (pts.length || 1); if (n > Math.max(best, 0.3)) { best = n; o.osm = b; } }
  }
  const owners = new Map();
  for (const o of [...standing].sort((p, q) => (useOf(p) === 'roof') - (useOf(q) === 'roof') || q.area - p.area)) if (o.osm) {
    const first = owners.get(o.osm.id);
    if (!first) owners.set(o.osm.id, { head: o, rest: [] });
    else { first.rest.push(o); o.part = `${o.osm.id}.${first.rest.length}`; }
  }

  for (const [, { head, rest }] of owners) {
    const all = [head, ...rest], lived = all.find((q) => q.register && LIVING.has(q.register.k));
    for (const q of all) { q.head = head; if (!q.register && lived) { q.wing = /Hotel|Gasthaus|Pension/.test(q.osm.name || '') || q.top > lived.top - 2.5; if (q.wing) q.register = { ...lived.register, address: '' }; } }
  }

  // 3: the looks and what they need
  const palette = [], colourIndex = (c) => { const v = (typeof c === 'string' ? C[c] : c).map((q) => Math.round(q * 200) / 200), k = v.join(); let i = palette.findIndex((p) => p.join() === k); if (i < 0) { i = palette.length; palette.push(v); } return i; };
  const rows = [], tally = {};
  const fountains = (hand.fountains || []).map((r) => {
    // the rectangle along its longest edge
    let u = [1, 0], most = 0; for (let i = 2; i < r.length; i += 2) { const dx = r[i] - r[i - 2], dz = r[i + 1] - r[i - 1], l = Math.hypot(dx, dz); if (l > most) { most = l; u = [dx / l, dz / l]; } }
    const s = [], t = []; for (let i = 0; i < r.length; i += 2) { s.push(r[i] * u[0] + r[i + 1] * u[1]); t.push(-r[i] * u[1] + r[i + 1] * u[0]); }
    const [s0, s1, t0, t1] = [Math.min(...s), Math.max(...s), Math.min(...t), Math.max(...t)], m = (t0 + t1) / 2, P = (q) => [r2(q * u[0] - m * u[1]), r2(q * u[1] + m * u[0])];
    const a = P(s0), b = P(s1), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
    return { trough: [...a, ...b, r2(t1 - t0), r2(Math.max(groundHeight(...a), groundHeight(x, z), groundHeight(...b)))], by: standing.reduce((n, o) => (Math.hypot(o.x - x, o.z - z) < Math.hypot(n.x - x, n.z - z) ? o : n)) };
  });
  for (const o of standing.sort((p, q) => p.x - q.x || p.z - q.z)) {
    const H = { ...(hand[o.osm?.id] || {}), ...(hand[o.part] || {}), ...(hand[`${Math.round(o.x)},${Math.round(o.z)}`] || {}) };
    // (a house's wings look like the house: the numbers its look is drawn from are its largest body's)
    const use = H.use || useOf(o), first = use === 'living' || use === 'church' ? o.head || o : o, L = { ...STYLES[V.style]({ x: first.x, z: first.z, area: o.area, register: o.register }, use), ...H };
    o.use = use;
    tally[use] = (tally[use] || 0) + 1;
    const faces = use === 'roof' && o.walls.length < 2 ? [] : wallFaces(o.walls), low = Math.min(...o.tris.flat().map((p) => p[1]));
    if (faces.length && o.footed) for (const R of o.rings) faces.push(...missingWalls(R, faces, o.roofTris, low));
    // (the eaves: where most of the walls that stand on the ground end)
    const ends = faces.filter((f) => f.line[0][2] < low + 0.3).flatMap((f) => { const n = f.line.length, w = f.line[n - 1][0]; return [[f.line[0][1], w], [f.line[n - 1][1], w]]; }).sort((a, b) => a[0] - b[0]);
    let half = ends.reduce((s, e) => s + e[1], 0) / 2, eaves = o.top;
    for (const [y, w] of ends) { half -= w; if (half <= 0) { eaves = y; break; } }
    const storeys = Math.max(1, L.storeys || Math.round((eaves - o.lo) / (use === 'living' ? 2.75 : 3))), storey = Math.max(2.3, Math.min(3.4, (eaves + 0.2 - o.lo) / storeys)), floor = eaves + 0.1 - storeys * storey;
    const base = Math.min(o.lo - 1, floor - 0.3);
    // the walls' feet: on the ground (null), on the roof of the neighbour standing against them, or where the survey has them
    const packedFaces = [];
    for (const f of faces) {
      const F = wallFrame(f.a, f.b), line = [];
      const lerp = (s, k) => { let i = 0; while (i + 2 < f.line.length && f.line[i + 1][0] < s) i++; const a = f.line[i], b = f.line[i + 1], t = Math.max(0, Math.min(1, (s - a[0]) / (b[0] - a[0] || 1))); return a[k] + (b[k] - a[k]) * t; };
      const free = f.line.every((p) => p[2] < low + 0.3), at = new Set(f.line.map((p) => p[0]));
      if (free) {
        // (sampled every half metre against the neighbours; cut where one begins)
        const N = Math.max(2, Math.ceil(F.len / 0.5)), within = (s) => Math.min(F.len - 0.05, Math.max(0.05, s)), near = (s) => inOther(o, ...onWall(F, within(s), 0.3)), tops = [];
        let hidden = 0;
        for (let k = 0; k <= N; k++) { const s = (F.len * k) / N, y = near(s); tops.push(y); if (y !== null && y > lerp(within(s), 1) + 0.05) hidden++; }
        if (hidden > N) continue; // (a wall between two houses, nowhere to be seen)
        for (let k = 0; k < N; k++) if ((tops[k] === null) !== (tops[k + 1] === null)) { at.add((F.len * (k + 0.48)) / N); at.add((F.len * (k + 0.52)) / N); }
        for (const s of [...at].sort((p, q) => p - q)) { const y = near(s); line.push([s, lerp(s, 1), y === null || y === -Infinity ? null : Math.min(y - 0.3, lerp(s, 1))]); }
      } else for (const p of f.line) line.push([...p]);
      const taken = free && line.some((p) => p[2] !== null), tall = Math.max(...line.map((p) => p[1] - (p[2] ?? o.lo)));
      if (tall < 0.05) continue;
      // (what hangs over the ground all along with nothing of its own house below: a closed balcony, a bay)
      const wood = /living|farm/.test(use) && F.len < 16 && f.line.every((p) => {
        const s = Math.min(F.len - 0.05, Math.max(0.05, p[0])), [x, z] = onWall(F, s, 0.15), own = heightIn(o.roofTris, x, z);
        return p[2] > groundHeight(x, z) + 1.5 && (inOther(o, x, z) ?? -Infinity) === -Infinity && (inOther(o, ...onWall(F, s, -0.15)) ?? -Infinity) === -Infinity && (own === null || own > p[2] + 0.3);
      });
      packedFaces.push({ F, line, free, taken, wood, closed: !!L.blind || F.len < 1.3 });
    }
    // a door, garage and barn doors: in the wall that looks at the road, over level ground
    const doors = [], balconies = [], doorAt = (f, s) => { const g = groundHeight(...onWall(f.F, s, 0.6)); return { g, head: Math.min(...f.line.map((p) => p[1])) - g }; };
    const score = (f) => { const [mx, mz] = onWall(f.F, f.F.len / 2, 3), { g, head } = doorAt(f, f.F.len / 2); return roadNear(roads, mx, mz) + Math.abs(g - Math.max(floor, o.lo)) * 5 + (head < 2.1 ? 100 : 0) - Math.min(6, f.F.len * 0.3); };
    const front = packedFaces.filter((f) => f.free && !f.taken && f.F.len > 2.2).sort((p, q) => score(p) - score(q))[0];
    if (front && use === 'church' && o.area > 35 && eaves - o.lo < 2 * Math.sqrt(o.area)) doors.push([packedFaces.indexOf(front), front.F.len / 2, 1.6, 'doorBrown', 3]);
    if (front && !L.blind) {
      const i = packedFaces.indexOf(front), len = front.F.len, m = len / 2, step = 2.7 * (L.bay || 1);
      if (use === 'living' || use === 'works') {
        const s = len > 7 ? m + step * (own(o, 11) < 0.5 ? 1 : -1) * (len > 14 && own(o, 12) < 0.4 ? 2 : 1) : len > 4 ? m + step * 0.5 : m;
        doors.push(L.portal && doorAt(front, s).head > 3.4 ? [i, s, 1.7, 'doorBrown', 3] : [i, s, 1.05, own(o, 13) < 0.25 ? 'doorGreen' : 'doorBrown', 0]);
      } else if (use === 'garage') { const n = Math.max(1, Math.min(6, Math.floor((len - 0.4) / 2.9))); for (let k = 0; k < n; k++) doors.push([i, m + (k - (n - 1) / 2) * 2.9, Math.min(2.5, len - 0.5), own(o, 14) < 0.5 ? 'doorGrey' : 'barnDoor', 1]); }
      else if (use === 'farm') doors.push([i, len > 9 ? m + len * 0.22 : m, Math.min(len > 8 ? 3 : 2.2, len - 0.6), 'barnDoor', 2]);
      else if (use === 'shed') doors.push([i, m, Math.min(1.1, len - 0.6), 'barnDoor', 0]);
    }
    // balconies on the side the valley or the sun is, a storey over the ground, as wide as the wall
    if (L.balcony && use === 'living') {
      const side = packedFaces.filter((f) => f.free && !f.taken && f.F.len > 5).map((f) => ({ f, v: f.F.n[1] * 2 + (o.hi - groundHeight(...onWall(f.F, f.F.len / 2, 1))) * 0.8 + Math.min(3, f.F.len * 0.15) })).sort((p, q) => q.v - p.v)[0]?.f;
      if (side) {
        const g = Math.max(...[0, 0.5, 1].map((t) => groundHeight(...onWall(side.F, side.F.len * t, 0.8)))), head = Math.min(...side.line.map((p) => p[1])), floors = [];
        for (let y = floor; y < head - 1.9; y += storey) if (y > g + 1.6) floors.push(y);
        if (floors.length) balconies.push([packedFaces.indexOf(side), 0.35, side.F.len - 0.35, L.balcony === 'glass' ? 1.6 : 1.15, L.balcony, floors.slice(-3)]);
      }
    }
    // what stands up out of the roof over less than 2 m²: the chimneys
    const chimneys = [];
    if (o.measured && !/glass|roof|wall|tank|church/.test(use)) {
      const up = o.cells.filter(([, , y, s]) => s - y > 0.45 && s - y < 3), seen = new Set();
      for (const c of up) {
        if (seen.has(c)) continue;
        const group = [c]; seen.add(c);
        for (const g of group) for (const d of up) if (!seen.has(d) && Math.abs(d[0] - g[0]) < 0.6 && Math.abs(d[1] - g[1]) < 0.6) { seen.add(d); group.push(d); }
        const x = group.reduce((s, g) => s + g[0], 0) / group.length, z = group.reduce((s, g) => s + g[1], 0) / group.length;
        if (group.length > 9 || group.length < 2 || !pointInRing(o.ring, x, z)) continue;
        chimneys.push({ x, z, y: Math.max(...group.map((g) => g[3])), n: group.length });
      }
      chimneys.sort((a, b) => b.n - a.n).splice(use === 'living' ? 4 : 1);
    }
    // the roofs, each its colour
    const roofs = [];
    for (const tris of pieces(o.roofTris)) {
      if (tris.reduce((s, t) => s + normal(t).area, 0) < 0.3) continue;
      const c = (await roofColour(o.u, tris)) || [0.11, 0.1, 0.095], sum = c[0] + c[1] + c[2], flat = tris.every((t) => normal(t).n[1] > 0.995);
      const kind = flat || use === 'wall' ? 2 : use === 'glass' ? 3 : c[0] / sum > 0.4 ? 0 : sum / 3 > 0.24 ? 1 : 0;
      // (the picture's sun is not the game's: taken down, a little more of its colour)
      // (clay more so, and redder: through the haze it comes out pale and yellow)
      const g = sum / 3, clay = kind === 0 && c[0] / sum > 0.42, tone = use === 'wall' ? C.stone : L.roof && !flat ? C[L.roof] || L.roof : c.map((v, i) => Math.max(0.02, Math.min(0.6, clay ? (g + (v - g) * 1.5) * [0.52, 0.44, 0.52][i] : (g + (v - g) * 1.15) * 0.62)));
      if (clay && !L.roof) { tone[1] = Math.max(tone[1], tone[0] * 0.36); tone[2] = Math.min(tone[2], tone[1] * 0.75); }
      const reach = o.reaches > 0.12 ? 0 : flat ? 0.12 : use === 'glass' || use === 'wall' || use === 'tank' ? 0.03 : use === 'roof' ? 0.1 : use === 'shed' ? 0.25 : use === 'garage' ? 0.3 : L.eaves ?? (o.register?.y < 1946 && V.style === 'albula' ? 0.4 : V.style === 'laret' ? 0.75 : 0.6);
      const clear = ([x, y, z], [ox2, oz2]) => { const qx = x + ox2 * 0.35, qz = z + oz2 * 0.35; return !((inOther(o, qx, qz) ?? -1e9) > y - 1) && !((heightIn(o.roofTris, qx, qz) ?? -1e9) > y - 0.6); };
      const pts = [], index = new Map(), idx = [];
      for (const t of overhang(tris, reach, clear)) for (const p of t) { const q = p.map((v) => Math.round(v * 100)).join(); if (!index.has(q)) { index.set(q, pts.length); pts.push(p); } idx.push(index.get(q)); }
      roofs.push([colourIndex(tone.map((v) => Math.round(v * 50) / 50)), flat ? kind : L.roofKind ?? kind, pts, idx]);
    }
    if (!roofs.length) { o.out = 'no roof'; continue; }
    // a roof on posts: at its outline's corners, a hand's breadth in
    const posts = [];
    if (use === 'roof' && !packedFaces.length) {
      const R = loops(o.roofTris)[0] || o.ring, cx = R.reduce((s, p) => s + p[0], 0) / R.length, cz = R.reduce((s, p) => s + p[1], 0) / R.length;
      for (const [x, z] of R) { const l = Math.hypot(x - cx, z - cz) || 1, px = x - ((x - cx) / l) * 0.45, pz = z - ((z - cz) / l) * 0.45, y = heightIn(o.roofTris, px, pz, 0.05); if (y !== null && inOther(o, px, pz) === null && !posts.some((p) => Math.hypot(p.x - px, p.z - pz) < 1.5)) posts.push({ x: px, z: pz, y }); }
    }
    // a church: round-headed windows along its nave, sound holes and clocks up on its tower, its door, a cross on its top
    const arched = [], clocks = [], crosses = [];
    if (use === 'church' && o.area > 6) {
      const size = Math.sqrt(o.area), tower = eaves - o.lo > 1.9 * size, roofTop = o.roofTris.flat().reduce((a, p) => (p[1] > a[1] ? p : a));
      if (tower || H.cross) crosses.push(roofTop);
      for (const f of packedFaces) {
        if (f.line.some((p) => p[2] !== null && p[2] > eaves - 6 && p[2] > low + 1) || f.F.len < 2.4) continue;
        const i = packedFaces.indexOf(f), len = f.F.len, head = Math.min(...f.line.map((p) => p[1])), g = Math.max(...[0, 0.5, 1].map((t) => groundHeight(...onWall(f.F, len * t, 0.5))));
        if (tower) {
          for (const q of len > 3.4 ? [-0.75, 0.75] : [0]) arched.push([i, len / 2 + q, head - 3.1, 0.95, 2, 1]);
          if (len > 3.4) clocks.push([i, len / 2, head - 4.7, Math.min(1, len * 0.19)]);
          for (let y = head - 9; y > g + 3; y -= 4.5) arched.push([i, len / 2, y, 0.45, 1, 1]);
        } else if (len > 4 && head - g > 3.6) {
          const n = Math.max(1, Math.floor(len / 3.3)), h = Math.min(2.9, head - g - 2.3);
          for (let k = 0; k < n; k++) { const at = (len * (k + 0.5)) / n; if (inOther(o, ...onWall(f.F, at, 0.4)) === null && !doors.some((d) => d[0] === i && Math.abs(d[1] - at) < 1.6)) arched.push([i, at, g + 1.6, 0.95, h, 0]); }
        }
      }
    }
    const ox = Math.round(o.x), oz = Math.round(o.z), I = (v) => Math.round(v * 100), X = (v) => I(v - ox), Z = (v) => I(v - oz), flat = (ring) => ring.flatMap(([x, z]) => [X(x), Z(z)]);
    // (timber from a storey's line up: `timber` the share of the walls' height it starts at)
    let timber = 0;
    if (L.timber) { const [share, colour] = L.timber, want = o.lo + (eaves - o.lo) * share; let y = share < 0.1 ? o.lo - 1 : floor + Math.round((want - floor) / storey) * storey; if (share >= 0.1 && y < o.lo + 0.8) y += storey; timber = [I(y), colourIndex(colour)]; }
    const extras = { use };
    const own2 = (i) => { const { F } = packedFaces[i], [bx, bz] = onWall(F, F.len); return [F.a.map(r2), [r2(bx), r2(bz)]]; };
    if (arched.length) extras.arched = arched.map(([i, at, y, w, h, kind]) => ({ on: own2(i), s: r2(at), y: r2(y), w, h: r2(h), kind }));
    if (clocks.length) extras.clocks = clocks.map(([i, at, y, r]) => ({ on: own2(i), s: r2(at), y: r2(y), r: r2(r) }));
    if (crosses.length) extras.crosses = crosses.map((p) => p.map(r2));
    // (names on the walls: on the widest wall that looks the way `to` says, `down` m under its eaves)
    const own3 = fountains.filter((f) => f.by === o);
    if (own3.length) extras.troughs = own3.map((f) => f.trough);
    if (L.letters) extras.letters = L.letters.map(({ key, to, w, h, down, at = 0.5 }) => {
      const f = packedFaces.filter((q) => q.free).sort((p, q) => (q.F.n[0] * to[0] + q.F.n[1] * to[1] > 0.85 ? q.F.len : 0) - (p.F.n[0] * to[0] + p.F.n[1] * to[1] > 0.85 ? p.F.len : 0))[0], top = Math.min(...f.line.map((p) => p[1]));
      return { on: own2(packedFaces.indexOf(f)), s: r2(f.F.len * at), w, y0: r2(top - down - h), y1: r2(top - down), key };
    });
    if (o.osm?.name || o.register?.name) extras.name = o.osm?.name || o.register.name;
    const line = (f) => f.line.flatMap(([s, t, b]) => [I(s), I(t), b === null || b === undefined ? null : I(b)]);
    rows.push([
      o.osm ? o.part || o.osm.id : 0, [ox, oz], [X(o.x), Z(o.z)], I(floor), I(storey), I(base), colourIndex(L.colour), SHUTTERS[L.shutters], Math.round((L.bay || 1) * 100), timber,
      L.single ? I(floor + storey) : 0, flat(o.ring), o.osm && !o.part ? owners.get(o.osm.id).rest.filter((q) => useOf(q) !== 'roof').map((q) => [o.osm.id, flat(q.ring)]) : [],
      roofs.map(([c, k, p, t]) => [c, k, p.flatMap(([x, y, z]) => [X(x), I(y), Z(z)]), t]),
      packedFaces.map((f) => { const [bx, bz] = onWall(f.F, f.F.len); return [X(f.F.a[0]), Z(f.F.a[1]), X(bx), Z(bz), (f.closed ? 1 : 0) + (f.wood ? 2 : 0), ...line(f)]; }),
      doors.map(([f, s, w, c, k]) => [f, I(s), I(w), colourIndex(c), k]), balconies.map(([f, s0, s1, d, rail, floors]) => [f, I(s0), I(s1), I(d), rail, floors.map(I)]),
      chimneys.flatMap((c) => [X(c.x), I(c.y), Z(c.z)]), posts.flatMap((p) => [X(p.x), I(p.y), Z(p.z)]), extras
    ]);
    if (LIST) console.log([o.part || o.osm?.id || '-', `${ox},${oz}`, use, o.register?.k || '-', o.register?.y || '-', o.register?.address || '-', `${Math.round(o.area)} m²`, `${storeys}×${r2(storey)}`, o.measured ? '' : 'NOT MEASURED', L.colour, L.shutters, L.timber ? L.timber.join('/') : '-', roofs.map((r) => `${palette[r[0]].join('/')}:${r[1]}`).join(' '), o.osm?.name || o.register?.name || ''].join(' | '));
  }
  // (what is in the ground: its footprint in OpenStreetMap without walls, where nothing else of the survey stands on it)
  const gone = bodies.filter((o) => o.out).map((o) => { const x = r2(o.x), z = r2(o.z), b = osm.find((q) => pointInRing(q.ring, x, z)); return { id: b && !owners.has(b.id) ? b.id : `${slug} ${x} ${z}`, exclude: [{ x, z, r: 0.3 }] }; });
  const quoted = JSON.stringify({ palette, rows }).replace(/\\/g, '\\\\').replace(/'/g, '\\u0027');
  fs.writeFileSync(path.join(ROOT, `js/${slug}-data.js`), `// js/${slug}-data.js — GENERATED by tools/build-village-houses.mjs, do not edit by hand (corrections: tools/data/village-houses-by-hand.json).
// The ${rows.length} houses of ${V.name}: ${V.what}. Volumes, walls and roofs swissBUILDINGS3D, heights and chimneys
// swissSURFACE3D, the roofs' colours SWISSIMAGE (© swisstopo), use, age and storeys the register of buildings (GWR, © BFS), ids OpenStreetMap.
// Packed in whole centimetres: js/village-data.js says how.
import { unpackVillage } from './village-data.js';

export * from './village-data.js';
export const HOUSES = unpackVillage(JSON.parse('${quoted}'));
/** What the survey has in the ground, or as a slab on it: taken out of the tiles, no walls on its footprint */
export const BURIED = ${JSON.stringify(gone)};
`);
  const d = standing.filter((o) => o.measured).map((o) => o.lift - (o.lo - 3.1)).sort((a, b) => a - b);
  console.log('eaves surveyed', standing.filter((o) => o.reaches > 0.12).length, 'no footprint ring', standing.filter((o) => !o.footed).length, [0.1, 0.5, 0.9].map((q) => r2(standing.map((o) => o.reaches).filter((v) => v > 0.12).sort((a, b) => a - b)[Math.floor(q * (standing.filter((o) => o.reaches > 0.12).length - 1))])).join('/'));
  console.log(`[${slug}] ${bodies.length} bodies, ${rows.length} houses`, tally, `${gone.length} in the ground, ${standing.filter((o) => !o.measured).length} not measured, ${standing.filter((o) => !o.osm).length} without OpenStreetMap, ${standing.filter((o) => !o.register).length} without the register, ${(quoted.length / 1024).toFixed(0)} KB, lifted against the 3.1 m rule:`, [0.1, 0.5, 0.9].map((q) => r2(d[Math.floor(q * (d.length - 1))])).join(' / '));
}
