// tools/measure-house-heights.mjs — how high the hand-built houses' roofs stand against the surface model (swissSURFACE3D
// of 2020, tools/fetch-surface.py): the roof as built minus the surveyed surface, the median over each part's inside.
//
//   node tools/measure-house-heights.mjs                 a line per module, the outliers
//   node tools/measure-house-heights.mjs talstrasse-2    every house of these modules, part by part
//   node tools/measure-house-heights.mjs --json <file>   everything, for further work
//   --raw   the houses as surveyed, before js/house-heights.js takes them down
import { readdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { gunzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(ROOT, 'tools/data/cache/surface');
const args = process.argv.slice(2), only = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--json');
const jsonAt = args.indexOf('--json');
if (args.includes('--raw')) globalThis.HOUSES_AS_SURVEYED = true;

const { groundHeight } = await import(pathToFileURL(path.join(ROOT, 'js/terrain.js')).href);
const SKIP = /geodata|shops-data|facades|gwr|hints|missions|changelog|parking|crosswalks|unsurveyed|vbd|traffic|house-heights/;

export const inRing = (r, x, z) => {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [a, b] = r[i], [d, e] = r[j];
    if ((b > z) !== (e > z) && x < ((d - a) * (z - b)) / (e - b) + a) c = !c;
  }
  return c;
};
const median = (a) => { const s = [...a].sort((p, q) => p - q); return s.length ? s[s.length >> 1] : NaN; };

// The houses of every data module: HOUSES, or any export with parts of { ring, top }
const houses = [];
for (const f of readdirSync(path.join(ROOT, 'js')).filter((n) => n.endsWith('-data.js') && !SKIP.test(n))) {
  const slug = f.replace('-data.js', '');
  if (only.length && !only.includes(slug)) continue;
  let D;
  try { D = await import(pathToFileURL(path.join(ROOT, 'js', f)).href); } catch { continue; }
  const add = (h, name) => { if (h && Array.isArray(h.parts)) houses.push({ slug, D, h, id: h.id || h.osm || '', name: String(h.name || name) }); };
  if (D.HOUSES) Object.entries(D.HOUSES).forEach(([k, h]) => add(h, k));
  else for (const [k, v] of Object.entries(D)) { if (Array.isArray(v)) v.forEach((w) => add(w, k)); else if (v && typeof v === 'object') add(v, k); }
}

// Sample points inside each part, a metre from its edges, with the roof's height there (the highest part's only)
for (const o of houses) {
  o.parts = o.h.parts.map((p, i) => {
    const out = { i, pts: [] };
    if (!Array.isArray(p?.ring) || !Array.isArray(p.ring[0])) return out;
    const xs = p.ring.map((q) => q[0]), zs = p.ring.map((q) => q[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    out.box = [x0 - 6, z0 - 6, x1 + 6, z1 + 6];
    const st = Math.max(0.7, Math.sqrt(((x1 - x0) * (z1 - z0)) / 150));
    const topAt = (q, x, z) => { if (typeof q.top === 'number') return q.top; if (o.D.partTop && o.h.roofs) try { return o.D.partTop(o.h, q, x, z); } catch { /* another shape */ } return null; };
    for (let x = x0 + 0.5; x < x1; x += st) for (let z = z0 + 0.5; z < z1; z += st) {
      if (!inRing(p.ring, x, z) || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !inRing(p.ring, x + a * 0.8, z + b * 0.8))) continue;
      const y = topAt(p, x, z);
      if (!Number.isFinite(y)) continue;
      if (o.h.parts.some((q) => q !== p && Array.isArray(q.ring?.[0]) && inRing(q.ring, x, z) && (topAt(q, x, z) ?? -Infinity) > y)) continue;
      out.pts.push([x, z, y]);
    }
    return out;
  });
}
const boxes = houses.flatMap((o) => o.parts.filter((p) => p.box).map((p) => p.box));
const got = spawnSync('python3', [path.join(ROOT, 'tools/fetch-surface.py')], { input: JSON.stringify(boxes), stdio: ['pipe', 'inherit', 'inherit'] });
if (got.status) process.exit(got.status);

const tiles = new Map();
/** The surface's height at a world point in the world frame (m a.s.l. − 1558), or null */
function surface(x, z) {
  const E = 2782500 + x, N = 1185500 - z, e = Math.floor(E / 1000), n = Math.floor(N / 1000), k = `${e}-${n}`;
  if (!tiles.has(k)) {
    const f = path.join(CACHE, `${k}.u16.gz`);
    const b = existsSync(f) ? gunzipSync(readFileSync(f)) : null;
    tiles.set(k, b && new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)));
  }
  const t = tiles.get(k), v = t ? t[Math.floor(((n + 1) * 1000 - N) * 2) * 2000 + Math.floor((E - e * 1000) * 2)] : 0;
  return v > 1 ? v / 20 - 1558 : null;
}

const rows = houses.map((o) => {
  const all = [];
  const parts = o.parts.map((p) => {
    const d = [], over = [];
    for (const [x, z, y] of p.pts) {
      const s = surface(x, z);
      if (s === null) continue;
      const g = groundHeight(x, z);
      over.push(s - g);
      if (s - g > 1.8) d.push(y - s);
    }
    all.push(...d);
    const m = median(d);
    // (n: the points on a roof; over: the surface over our ground; spread: the points' median distance from the median)
    return { i: p.i, n: d.length, of: over.length, diff: m, spread: median(d.map((v) => Math.abs(v - m))), over: median(over) };
  });
  const diff = median(all);
  return { slug: o.slug, id: o.id, name: o.name, n: all.length, diff, spread: median(all.map((v) => Math.abs(v - diff))), parts };
});
if (jsonAt >= 0) writeFileSync(args[jsonAt + 1], JSON.stringify(rows));
const f1 = (v) => (Number.isFinite(v) ? v.toFixed(1) : '–');
const stat = (label, rs) => {
  const d = rs.filter((r) => r.n >= 6).map((r) => r.diff);
  if (!d.length) return;
  const pc = (t) => `${Math.round((100 * d.filter(t).length) / d.length)} %`.padStart(5);
  console.log(`${label.padEnd(24)} n ${String(d.length).padStart(4)}  median ${f1(median(d)).padStart(5)}  >1 m ${pc((v) => v > 1)}  >2 m ${pc((v) => v > 2)}  <-1 m ${pc((v) => v < -1)}`);
};
if (only.length) for (const r of rows) console.log(`${r.slug}  ${String(r.id || '-').padEnd(12)} ${f1(r.diff).padStart(5)} ±${f1(r.spread)}  ${r.name.slice(0, 44)}  [${r.parts.map((p) => `${f1(p.diff)}/${p.n}`).join(' ')}]`);
else for (const s of new Set(rows.map((r) => r.slug))) stat(s, rows.filter((r) => r.slug === s));
stat('ALL', rows);
