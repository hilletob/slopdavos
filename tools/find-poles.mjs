// tools/find-poles.mjs — the slender things of a lamp's height beside the lit streets, out of the laser points that are neither ground, plants
// nor houses (tools/fetch-poles.py), into tools/data/cache/poles_found.json (not committed): [{ x, z, h (m over the ground), n (points) }].
// A lamp shows as a few points at its head and down its mast with nothing round it. Left out: what goes on upwards (cables, the masts of
// lifts and lines), what stands by the railway (its catenary), at a house or amid other points (scaffolding, lorries, tree tops).
// For tools/build-lamp-sites.mjs. usage: node tools/find-poles.mjs [--check | --tiles]   (--check: how many of the lamps somebody has seen it
// finds; --tiles: only names the kilometre tiles in which lamps stand, for tools/fetch-poles.py)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { FRAME } from '../js/davos-frame.js';
import { loadModel, model } from './terrain-file.mjs';

const CACHE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data', 'cache'), log = (...a) => console.log('[find-poles]', ...a);
const LOW = 3, HEAD = [3.8, 13], CLEAR = 15, NEAR = 0.9, RING = [1.9, 4], CROWD = 4, BESIDE = 7, RAILWAY = 6, C = 8;
const LIT = /^(trunk|primary|secondary|tertiary)(_link)?$|^(residential|unclassified|living_street|pedestrian)$/;

if (process.argv.includes('--tiles')) {
  const { LAMP_SITES } = await import('../js/lamp-sites-data.js');
  console.log([...new Set(LAMP_SITES.map(([x, z]) => `${Math.floor((x + FRAME.E0) / 1000)}-${Math.floor((FRAME.N0 - z) / 1000)}`))].join(' '));
  process.exit(0);
}

const cells = () => { const m = new Map(), k = (a, b) => a * 65536 + b; return {
  add(o, x0, z0, x1, z1) { for (let a = Math.floor(x0 / C); a <= Math.floor(x1 / C); a++) for (let b = Math.floor(z0 / C); b <= Math.floor(z1 / C); b++) { const q = k(a, b); if (!m.has(q)) m.set(q, []); m.get(q).push(o); } },
  at: (x, z) => m.get(k(Math.floor(x / C), Math.floor(z / C))) || [] }; };
const toSegment = (x, z, [ax, az, bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - x, az + dz * t - z); };
const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const toRing = (r, x, z) => { if (inRing(r, x, z)) return 0; let d = Infinity; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) d = Math.min(d, toSegment(x, z, [r[j], r[j + 1], r[i], r[i + 1]])); return d; };

const streets = cells(), rails = cells(), houses = cells();
const lay = (g, list, pad) => { for (const r of list) for (let i = 2; i < r.pts.length; i += 2) { const s = [...r.pts.slice(i - 2, i + 2), (r.width || 0) / 2], w = s[4] + pad; g.add(s, Math.min(s[0], s[2]) - w, Math.min(s[1], s[3]) - w, Math.max(s[0], s[2]) + w, Math.max(s[1], s[3]) + w); } };
lay(streets, DAVOS_DATA.roads.filter((r) => !r.tunnel && LIT.test(r.kind)), BESIDE);
lay(rails, DAVOS_DATA.railways.filter((r) => !r.tunnel), RAILWAY);
for (const { ring } of DAVOS_DATA.buildings) { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < ring.length; i += 2) { a = Math.min(a, ring[i]); c = Math.max(c, ring[i]); b = Math.min(b, ring[i + 1]); d = Math.max(d, ring[i + 1]); } houses.add(ring, a - 1, b - 1, c + 1, d + 1); }
const beside = (x, z) => streets.at(x, z).reduce((d, s) => Math.min(d, toSegment(x, z, s) - s[4]), Infinity);

const found = [], names = fs.readdirSync(path.join(CACHE, 'poles')).filter((f) => f.endsWith('.npy'));
for (const name of names) {
  const b = fs.readFileSync(path.join(CACHE, 'poles', name)), from = 10 + b.readUInt16LE(8), header = b.toString('latin1', 10, from);
  if (!/'<f8'.*False/.test(header)) throw new Error(`${name}: ${header}`);
  const v = new Float64Array(b.buffer.slice(b.byteOffset + from, b.byteOffset + b.length)), [E, N] = name.match(/\d+/g).map(Number);
  await loadModel(E * 1000 - FRAME.E0, E * 1000 + 1000 - FRAME.E0, FRAME.N0 - N * 1000 - 1000, FRAME.N0 - N * 1000);
  const near = cells(), pts = [];
  for (let i = 0; i < v.length; i += 3) {
    const x = v[i] - FRAME.E0, z = FRAME.N0 - v[i + 1];
    if (!streets.at(x, z).length) continue;
    const h = v[i + 2] - FRAME.H0 - model(x, z);
    if (h > LOW && h < 40) { const p = { x, z, h, used: false }; pts.push(p); near.add(p, x - 4, z - 4, x + 4, z + 4); }
  }
  for (const p of pts.sort((a, c) => c.h - a.h)) {
    if (p.used || p.h < HEAD[0] || p.h > HEAD[1]) continue;
    const all = near.at(p.x, p.z), own = all.filter((q) => Math.hypot(q.x - p.x, q.z - p.z) < NEAR);
    if (own.length < 3) continue;
    const x = own.reduce((t, q) => t + q.x, 0) / own.length, z = own.reduce((t, q) => t + q.z, 0) / own.length, d = (q) => Math.hypot(q.x - x, q.z - z);
    if (all.some((q) => q.h > CLEAR || (q.h > p.h + 0.3 && d(q) < RING[0]))) continue;
    if (all.filter((q) => d(q) > RING[0] && d(q) < RING[1]).length > CROWD || beside(x, z) > BESIDE) continue;
    if (rails.at(x, z).some((s) => toSegment(x, z, s) < RAILWAY) || houses.at(x, z).some((r) => toRing(r, x, z) < 0.6)) continue;
    for (const q of all) if (d(q) < RING[0]) q.used = true;
    found.push({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, h: Math.round(p.h * 10) / 10, n: own.length });
  }
}
fs.writeFileSync(path.join(CACHE, 'poles_found.json'), JSON.stringify(found));
log(`${found.length} poles beside the lit streets in ${names.length} tiles`);
if (process.argv.includes('--check')) {
  const have = new Set(names.map((n) => n.slice(0, 9))), seen = JSON.parse(fs.readFileSync(path.join(CACHE, 'lamps_found.json'), 'utf8')).filter((l) => have.has(`${Math.floor((l.x + FRAME.E0) / 1000)}-${Math.floor((FRAME.N0 - l.z) / 1000)}`) && beside(l.x, l.z) < 8);
  const hit = (dx, dz) => seen.filter((l) => found.some((p) => Math.hypot(p.x - l.x - dx, p.z - l.z - dz) < 5)).length / seen.length;
  // (the same places moved along by 17 m: what chance alone finds)
  log(`${seen.length} seen lamps: ${(hit(0, 0) * 100).toFixed(0)} % have a pole within 5 m, ${([[17, 0], [-17, 0], [0, 17], [0, -17]].reduce((t, d) => t + hit(...d), 0) * 25).toFixed(0)} % by chance`);
  const hs = {}; for (const p of found) hs[Math.floor(p.h)] = (hs[Math.floor(p.h)] || 0) + 1; log('heights', JSON.stringify(hs));
  const hk = {}; for (const p of found) if (seen.some((l) => Math.hypot(p.x - l.x, p.z - l.z) < 5)) hk[Math.floor(p.h)] = (hk[Math.floor(p.h)] || 0) + 1; log('heights at seen lamps', JSON.stringify(hk));
}
