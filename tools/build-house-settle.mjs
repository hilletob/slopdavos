// tools/build-house-settle.mjs — writes js/house-settle-data.js: how the houses built one by one come down onto their
// measured roofs (js/house-settle.js). Builds each module that calls settled() as the bake does, compares the roof over
// each part of its houses with the surface model (swissSURFACE3D of 2020, tools/fetch-surface.py) and draws up the part's map.
// By hand: tools/data/house-settle-by-hand.json { slug: { skip, drop, storey, whole (no
// storey taken out: a church), houses: { name: drop }, parts: { index: drop } } }.
// (then tools/join-house-settle.mjs and tools/build-house-gaps.mjs)
// usage: node tools/build-house-settle.mjs [--list] [slug …]   (with slugs: prints only, writes nothing)
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import * as THREE from 'three/webgpu';
import { QUALITY, QUALITY_PROFILES } from '../js/quality.js';
import { groundHeight } from '../js/terrain.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { surfaceAt } from './surface.mjs';

globalThis.HOUSES_AS_SURVEYED = true;
const ROOT = path.resolve(import.meta.dirname, '..'), JS = path.join(ROOT, 'js');
const args = process.argv.slice(2), only = args.filter((a) => !a.startsWith('--')), list = args.includes('--list') || only.length > 0;
const HAND = JSON.parse(readFileSync(path.join(ROOT, 'tools/data/house-settle-by-hand.json'), 'utf8'));
const KEEP = 2.7, LOW = 2.65; // m of the ground floor kept as built; a storey pressed under this: one is taken out instead
const median = (a) => [...a].sort((p, q) => p - q)[a.length >> 1];
const inside = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };

const noop = () => {};
const context = new Proxy({ measureText: () => ({ width: 10 }), createLinearGradient: () => ({ addColorStop: noop }) }, { get: (o, k) => o[k] ?? noop, set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => context, style: {} }) };
Object.assign(QUALITY, QUALITY_PROFILES.mobile);

const pairs = (r) => (Array.isArray(r) && Array.isArray(r[0]) ? r.map((q) => [q[0], q[1]]) : null);
const num = (...v) => v.find((x) => typeof x === 'number' && x > 2 && x < 5);
/** The houses of a module: [{ name, parts: [{ ring, storey }] }] */
function housesOf(D, hand) {
  const out = [], add = (name, h) => {
    const parts = (h.parts || []).map((p) => ({ ring: pairs(p.ring), storey: num(p.storey, h.storey, h.storey?.[p.style], hand.storey, D.STOREY) ?? 3 })).filter((p) => p.ring?.length > 2);
    if (!parts.length && pairs(h.outline)) parts.push({ ring: pairs(h.outline), storey: num(h.storey, D.STOREY) ?? 3 });
    if (parts.length) out.push({ name, parts });
  };
  if (Array.isArray(D.PARTS)) for (const k of Object.keys(D.HOUSES)) add(k, { ...D.HOUSES[k], parts: D.PARTS.filter((p) => p.house === k) });
  else if (D.HOUSES) for (const [k, h] of Object.entries(D.HOUSES)) add(String(h.id || h.osm || h.key || k), h);
  else for (const [k, v] of Object.entries(D)) for (const h of [].concat(v)) if (h && typeof h === 'object' && Array.isArray(h.parts)) add(k, h);
  if (out.length) return out;
  // (data of another shape: every outline anywhere in them)
  const seen = new Set(), walk = (v, name, storey) => {
    if (!v || typeof v !== 'object' || seen.has(v)) return;
    seen.add(v);
    if (Array.isArray(v)) { v.forEach((w) => walk(w, name, storey)); return; }
    const s = num(v.storey, v.storey?.[v.style]) ?? storey, parts = [];
    for (const k of ['ring', 'outline', 'plan', 'poly']) { const r = pairs(v[k]); if (r?.length > 2 && area(r) > 14 && r.every((q) => q.every(Number.isFinite))) parts.push({ ring: r, storey: s ?? 3 }); }
    if (parts.length) out.push({ name: String(v.osm || v.id || name), parts: parts.slice(0, 1) });
    for (const [k, w] of Object.entries(v)) walk(w, k, s);
  };
  for (const [k, v] of Object.entries(D)) walk(v, k, num(hand.storey, D.STOREY));
  return out;
}
const area = (r) => Math.abs(r.reduce((a, [x, z], i) => { const [p, q] = r[(i + 1) % r.length]; return a + x * q - p * z; }, 0)) / 2;

/** The footprints of OpenStreetMap a module's roofs lie on, for data without outlines */
function footprints(up, storey) {
  const cells = new Set();
  for (const t of up) { const x = (t[0][0] + t[1][0] + t[2][0]) / 3, z = (t[0][2] + t[1][2] + t[2][2]) / 3; if (Math.max(...t.map((q) => q[1])) > groundHeight(x, z) + 2) cells.add(`${Math.round(x / 4)},${Math.round(z / 4)}`); }
  return DAVOS_DATA.buildings.map((b) => ({ id: b.id, ring: b.ring.reduce((a, v, i) => (i % 2 ? a[a.length - 1].push(v) : a.push([v]), a), []) }))
    .filter((b) => [...cells].some((k) => { const [x, z] = k.split(',').map((v) => v * 4); return Math.abs(x - b.ring[0][0]) < 90 && Math.abs(z - b.ring[0][1]) < 90 && inside(b.ring, x, z); }))
    .map((b) => ({ name: b.id, parts: [{ ring: b.ring, storey }] }));
}

const mods = [];
for (const f of readdirSync(JS).filter((n) => n.endsWith('.js'))) {
  const slug = f.slice(0, -3), src = readFileSync(path.join(JS, f), 'utf8');
  if (!src.includes(`return settled('${slug}'`) || (only.length && !only.includes(slug)) || HAND[slug]?.skip) continue;
  mods.push({ slug, fn: src.match(/^export function (build\w+)\(scene/m)[1], hand: HAND[slug] || {} });
}
for (const m of mods) {
  m.houses = housesOf(await import(path.join(JS, `${m.slug}-data.js`)), m.hand);
  const { group } = (await import(path.join(JS, `${m.slug}.js`)))[m.fn](new THREE.Scene());
  m.up = []; m.signs = [];
  group.traverse((o) => {
    const a = o.geometry?.attributes?.position?.array, ix = o.geometry?.index?.array;
    if (!a) return;
    const at = (i) => { const k = 3 * (ix ? ix[i] : i); return [a[k], a[k + 1], a[k + 2]]; };
    for (let i = 0, n = ix ? ix.length : a.length / 3; i < n; i += 3) {
      const [p, q, r] = [at(i), at(i + 1), at(i + 2)], ny = (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]);
      if (Math.abs(ny) > 0.02 && !o.material?.transparent) m.up.push([p, q, r]);
      else if (o.material?.transparent && Math.abs(ny) < 0.02) m.signs.push([(p[0] + q[0] + r[0]) / 3, (p[2] + q[2] + r[2]) / 3, Math.min(p[1], q[1], r[1]), Math.max(p[1], q[1], r[1])]);
    }
  });
  // (and what no outline of the data covers)
  const covered = (r) => { let n = 0, c = 0; const x = r.map((q) => q[0]), z = r.map((q) => q[1]); for (let a = Math.min(...x) + 0.7; a < Math.max(...x); a += 1.5) for (let b = Math.min(...z) + 0.7; b < Math.max(...z); b += 1.5) if (inside(r, a, b)) { n++; if (m.houses.some((h) => h.parts.some((p) => inside(p.ring, a, b)))) c++; } return c > 0.35 * n; };
  m.houses.push(...footprints(m.up, m.hand.storey ?? 3).filter((h) => !covered(h.parts[0].ring)));
}
const boxes = mods.flatMap((m) => m.houses.flatMap((h) => h.parts.map((p) => { const x = p.ring.map((q) => q[0]), z = p.ring.map((q) => q[1]); return (p.box = [Math.min(...x) - 6, Math.min(...z) - 6, Math.max(...x) + 6, Math.max(...z) + 6]); })));
if (spawnSync('python3', [path.join(ROOT, 'tools/fetch-surface.py')], { input: JSON.stringify(boxes), stdio: ['pipe', 'ignore', 'inherit'] }).status) process.exit(1);

/** The highest roof over a point */
function roofAt(up, x, z) {
  let best = -Infinity;
  for (const [p, q, r] of up) {
    const d = (q[2] - r[2]) * (p[0] - r[0]) + (r[0] - q[0]) * (p[2] - r[2]);
    const u = ((q[2] - r[2]) * (x - r[0]) + (r[0] - q[0]) * (z - r[2])) / d, v = ((r[2] - p[2]) * (x - r[0]) + (p[0] - r[0]) * (z - r[2])) / d;
    if (u >= 0 && v >= 0 && u + v <= 1) best = Math.max(best, u * p[1] + v * q[1] + (1 - u - v) * r[1]);
  }
  return best;
}
const r2 = (v) => Math.round(v * 100) / 100;
const OUT = {}, lines = [];
for (const m of mods) {
  const regions = [];
  for (const h of m.houses) {
    const all = [];
    for (const p of h.parts) {
      const [x0, z0, x1, z1] = p.box, st = Math.max(0.8, Math.sqrt(((x1 - x0 - 12) * (z1 - z0 - 12)) / 120));
      const up = m.up.filter((t) => t.some((q) => q[0] > x0 && q[0] < x1) && Math.min(...t.map((q) => q[0])) < x1 && Math.max(...t.map((q) => q[0])) > x0 && Math.min(...t.map((q) => q[2])) < z1 && Math.max(...t.map((q) => q[2])) > z0 || t.every((q) => q[0] <= x0 || q[0] >= x1));
      const d = []; p.ys = [];
      for (let x = x0 + 6.4; x < x1 - 6; x += st) for (let z = z0 + 6.4; z < z1 - 6; z += st) {
        if (!inside(p.ring, x, z)) continue;
        const y = roofAt(up, x, z), g = groundHeight(x, z);
        if (y < g + 1) continue;
        p.ys.push(y);
        if (![[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => inside(p.ring, x + a * 0.8, z + b * 0.8))) continue;
        const s = surfaceAt(x, z);
        if (s !== null && s - g > 1.8) d.push(y - s);
      }
      p.n = d.length; p.diff = median(d); p.spread = d.length ? median(d.map((v) => Math.abs(v - p.diff))) : 9;
      all.push(...d);
    }
    // the measured parts of a house; its others (cleared or built since 2020, trees over them, another's roof) get what
    // these have, or the usual 2.9
    const clear = h.parts.filter((p) => p.n >= 10 && p.spread <= 0.6 && p.diff > -1 && p.diff < 7.2);
    const low = h.parts.some((p) => p.n >= 12 && p.spread <= 0.6 && p.diff <= -1);
    const usual = clear.length ? median(clear.flatMap((p) => Array(p.n).fill(p.diff))) : low ? 0 : 2.9;
    h.parts.forEach((p, i) => {
      if (!p.ys.length) return;
      const own = clear.includes(p);
      let drop = m.hand.parts?.[i] ?? m.hand.houses?.[h.name] ?? m.hand.drop ?? (own ? (Math.abs(p.diff - usual) < 0.4 ? usual : p.diff) : usual);
      if (drop < 0.4) drop = 0;
      let ys = p.ys.sort((a, b) => a - b);
      // (a taller part's eaves reach over the edge: not this part's roof)
      const over = ys.filter((y) => y > median(ys) + 4);
      if (over.length && over.length < ys.length * 0.5 && ys[ys.length - over.length - 1] > Math.max(...p.ring.map(([x, z]) => groundHeight(x, z))) + 1.5) ys = ys.slice(0, ys.length - over.length);
      const top = median(ys), eave = ys[Math.floor(ys.length * 0.06)], t = top - eave > 0.6 ? eave - 0.25 : top - 0.25; // (a pitched roof: from under its eaves on)
      const gs = p.ring.map(([x, z]) => groundHeight(x, z)), hi = Math.max(...gs), lo = Math.min(...gs);
      // the ground floor stays: over the highest ground if enough is left over it, else over the lowest; of a low annexe its
      // door and windows, the wall over them shrinks
      const annexe = t - lo - drop < 3.5, left = (v) => t - v - drop, s = p.storey;
      const fits = (v) => left(v) > 0.5 * (t - v) || (t - v > s * 1.5 && left(v) > 0.6 * (t - v - s) && left(v) > 0.8);
      const feet = [hi + KEEP, hi + 2.35, lo + KEEP, lo + 2.35];
      const c = annexe ? [hi + 2.35, hi + 2, lo + 2.35].find((v) => left(v) >= 0.3) ?? lo + 2.35 : feet.find(fits) ?? feet.find((v) => left(v) >= 0.4) ?? lo + 1.2;
      if (t - drop < c + 0.3) drop = Math.max(0, r2(t - c - 0.3));
      if (t < c + 0.31) { regions.push({ ring: p.ring.map((q) => q.map((v) => Math.round(v * 10) / 10)), top: r2(ys[ys.length - 1]), map: [[r2(t), r2(t)], [r2(t + 1), r2(t + 1)]] }); return; }
      const map = [[r2(c), r2(c)]], H = t - c;
      let how = `×${((H - drop) / H).toFixed(2)}`;
      const off = (v) => Math.abs(Math.log(v / 2.9)), pressed = s * (H - drop) / H, fewer = s * (H - drop) / (H - s);
      if (!m.hand.whole && !annexe && drop > 1.2 && H > s * 1.5 && pressed < LOW && off(fewer) < off(pressed)) {
        // one storey out, where the fewest signs hang; what is left over spreads over the others
        const k = (H - drop) / (H - s), signs = m.signs.filter(([x, z]) => inside(p.ring, x, z) || p.ring.some((q, j) => { const w = p.ring[(j + 1) % p.ring.length], L = Math.hypot(w[0] - q[0], w[1] - q[1]) || 1, a = ((x - q[0]) * (w[0] - q[0]) + (z - q[1]) * (w[1] - q[1])) / L; return a > 0 && a < L && Math.abs((x - q[0]) * (w[1] - q[1]) - (z - q[1]) * (w[0] - q[0])) / L < 2.6; }));
        let at = c + 0.05, least = Infinity;
        for (let y = c + 0.05; y + s < t - 0.05; y += 0.25) { const n = signs.filter((q) => q[3] > y && q[2] < y + s).length; if (n < least) { least = n; at = y; } }
        const A = c + (at - c) * k;
        map.push([r2(at), r2(A)], [r2(at + s), r2(A)]);
        how = `−1 of ${s} ×${k.toFixed(2)}${least ? ` (${least} signs cut)` : ''}`;
      }
      map.push([r2(t), r2(t - drop)]);
      regions.push({ ring: p.ring.map((q) => q.map((v) => Math.round(v * 10) / 10)), top: r2(ys[ys.length - 1]), map });
      lines.push(`${m.slug.padEnd(22)} ${h.name.slice(0, 18).padEnd(18)} ${String(i).padStart(2)}  roof ${top.toFixed(1).padStart(6)} high ${(top - lo).toFixed(1).padStart(5)}  measured ${Number.isFinite(p.diff) ? p.diff.toFixed(1) : '–'}/${p.n} ±${p.spread.toFixed(1)}  drop ${drop.toFixed(1)}  ${how}`);
    });
  }
  if (regions.some((r) => r.map.some(([a, b]) => a !== b))) OUT[m.slug] = regions;
}
if (list) console.log(lines.join('\n'));
if (!only.length) {
  const body = Object.entries(OUT).map(([k, v]) => `  '${k}': [\n${v.map((r) => `    { top: ${r.top}, map: ${JSON.stringify(r.map)}, ring: ${JSON.stringify(r.ring)} }`).join(',\n')}\n  ]`).join(',\n');
  writeFileSync(path.join(JS, 'house-settle-data.js'), `// Written by tools/build-house-settle.mjs: do not edit. For each module of houses built one by one its regions: \`top\` the\n// roof as built, \`map\` the heights [as built, settled] (js/house-settle.js), \`ring\` the part's outline.\nexport const HOUSE_SETTLE = {\n${body}\n};\n`);
  console.log(`${Object.keys(OUT).length} modules, ${Object.values(OUT).flat().length} parts`);
}
