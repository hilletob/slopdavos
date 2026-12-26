// tools/measure-built-heights.mjs — how high every house stands that a module of its own builds (js/main.js model(…) and
// build…(scene …)), against the surface model (swissSURFACE3D of 2020): the finished geometry's roof over each
// OpenStreetMap footprint it covers, minus the surveyed surface. usage: node tools/measure-built-heights.mjs [--off <m>]
// (four processes at once: --part <i> is what it starts itself with)
import { existsSync, readFileSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import * as THREE from 'three/webgpu';
import { QUALITY, QUALITY_PROFILES } from '../js/quality.js';
import { groundHeight } from '../js/terrain.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { surfaceAt } from './surface.mjs';

const ROOT = path.resolve(import.meta.dirname, '..'), at = process.argv.indexOf('--off'), OFF = at > 0 ? +process.argv[at + 1] : 1;
const noop = () => {}, context = new Proxy({ measureText: () => ({ width: 10 }), createLinearGradient: () => ({ addColorStop: noop }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }, { get: (o, k) => o[k] ?? noop, set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => context, style: {} }) };
Object.assign(QUALITY, QUALITY_PROFILES.mobile);
const median = (a) => [...a].sort((p, q) => p - q)[a.length >> 1];
const main = readFileSync(path.join(ROOT, 'js/main.js'), 'utf8');
const files = new Map([...main.matchAll(/import \{ (build\w+)[^}]*\} from '(\.\/[^']+)'/g)].map((m) => [m[1], m[2]]));
const used = [...new Set([...main.matchAll(/(?:model\('\w+', |: )(build\w+)(?:\)|\(scene)/g)].map((m) => m[1]))].filter((f) => files.has(f))
  .filter((f) => { const p = path.join(ROOT, 'js', files.get(f)), s = readFileSync(p, 'utf8'); return existsSync(p.replace(/\.js$/, '-data.js')) && /building-kit|house-group|spital-data|landmark-buildings\.js/.test(s); });
const PARTS = 4, pi = process.argv.indexOf('--part'), part = pi > 0 ? +process.argv[pi + 1] : -1;
const stat = (label, r) => { const p = (f) => `${Math.round((100 * r.filter(f).length) / r.length)} %`.padStart(5); console.log(`${label.padEnd(26)} n ${String(r.length).padStart(4)}  median ${median(r.map((q) => q.m)).toFixed(1).padStart(5)}  >1 m ${p((q) => q.m > 1)}  >2 m ${p((q) => q.m > 2)}  <-1 m ${p((q) => q.m < -1)}`); };
if (part < 0) {
  const got = await Promise.all(Array.from({ length: PARTS }, (_, i) => new Promise((done) => {
    const c = spawn(process.execPath, [import.meta.filename, '--part', String(i)], { stdio: ['ignore', 'pipe', 'inherit'] });
    let s = ''; c.stdout.on('data', (d) => (s += d)); c.on('close', () => done(JSON.parse(s.slice(s.indexOf('@@') + 2))));
  })));
  const names = new Map(DAVOS_DATA.buildings.map((b) => [b.id, { id: b.id, name: b.name || '' }])), hit = new Map();
  for (const g of got) for (const [id, pts] of g.hits) hit.set(id, [...(hit.get(id) || []), ...pts]);
  spawnSync('python3', [path.join(ROOT, 'tools/fetch-surface.py')], { input: JSON.stringify([...hit.values()].map((p) => { const x = p.map((q) => q[0]), z = p.map((q) => q[1]); return [Math.min(...x) - 2, Math.min(...z) - 2, Math.max(...x) + 2, Math.max(...z) + 2]; })), stdio: ['pipe', 'ignore', 'ignore'] });
  const rows = [];
  for (const [id, pts] of hit) {
    const o = names.get(id);
    const d = [];
    for (const [x, z, y] of pts) { const s = surfaceAt(x, z), g = groundHeight(x, z); if (s !== null && s - g > 1.8 && y > g + 1) d.push(y - s); }
    if (d.length < 8) continue;
    const m = median(d), n = {}; for (const p of pts) n[p[3]] = (n[p[3]] || 0) + 1;
    rows.push({ id: o.id, name: o.name, file: Object.entries(n).sort((a, b) => b[1] - a[1])[0][0], n: d.length, m, s: median(d.map((v) => Math.abs(v - m))) });
  }
  for (const [f, r] of [...Map.groupBy(rows, (r) => r.file)].sort()) if (r.some((q) => Math.abs(q.m) > OFF)) console.log(`${f.padEnd(24)} ${r.filter((q) => Math.abs(q.m) > OFF).slice(0, 12).map((q) => `${q.id} ${q.name.slice(0, 20)} ${q.m.toFixed(1)}±${q.s.toFixed(1)}/${q.n}`).join(' | ')}`);
  stat('ALL', rows);
  const failed = got.flatMap((g) => g.failed);
  if (failed.length) console.log('not built:', failed.join('; '));
  process.exit(0);
}
const G = new Map(), C = 8, top = new Map(), key = (x, z) => `${Math.floor(x / C)},${Math.floor(z / C)}`;
for (const b of DAVOS_DATA.buildings) {
  const r = b.ring, xs = r.filter((_, i) => !(i % 2)), zs = r.filter((_, i) => i % 2);
  const o = { id: b.id, name: b.name || '', r, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], by: new Map() };
  for (let x = Math.floor(o.box[0] / C); x <= Math.floor(o.box[2] / C); x++) for (let z = Math.floor(o.box[1] / C); z <= Math.floor(o.box[3] / C); z++) { const k = `${x},${z}`; (G.get(k) || G.set(k, []).get(k)).push(o); }
}
const inside = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
// each up-facing triangle leaves its height on a 1 m grid
const failed = [];
for (const fn of used.filter((_, i) => i % PARTS === part)) {
  const file = files.get(fn).slice(2, -3), scene = new THREE.Scene();
  try { (await import(path.join(ROOT, 'js', `${file}.js`)))[fn](scene, {}); } catch (e) { failed.push(`${file}: ${e.message.slice(0, 60)}`); continue; }
  scene.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  scene.traverse((o) => {
    const p = o.geometry?.attributes?.position, ix = o.geometry?.index?.array;
    if (!p || o.isInstancedMesh || o.material?.transparent) return;
    const P = (i) => { v.fromBufferAttribute(p, ix ? ix[i] : i).applyMatrix4(o.matrixWorld); return [v.x, v.y, v.z]; };
    for (let i = 0, n = ix ? ix.length : p.count; i + 2 < n; i += 3) {
      const [a, b, c] = [P(i), P(i + 1), P(i + 2)], d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
      if (Math.abs(d) < 0.05) continue;
      const x0 = Math.ceil(Math.min(a[0], b[0], c[0])), x1 = Math.max(a[0], b[0], c[0]), z0 = Math.ceil(Math.min(a[2], b[2], c[2])), z1 = Math.max(a[2], b[2], c[2]);
      if (x1 - x0 > 200 || z1 - z0 > 200) continue;
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
        const s = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, t = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
        if (s < 0 || t < 0 || s + t > 1) continue;
        const y = s * a[1] + t * b[1] + (1 - s - t) * c[1], k = `${x},${z}`, was = top.get(k);
        if (!was || was[0] < y) top.set(k, [y, file]);
      }
    }
  });
}
const hit = new Map();
for (const [k, [y, file]] of top) {
  const [x, z] = k.split(',').map(Number);
  for (const o of G.get(key(x, z)) || []) if (inside(o.r, x, z) && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => inside(o.r, x + a, z + b))) (hit.get(o) || hit.set(o, []).get(o)).push([x, z, y, file]);
}
process.stdout.write(`@@${JSON.stringify({ hits: [...hit].map(([o, pts]) => [o.id, pts.map((p) => [p[0], p[1], +p[2].toFixed(2), p[3]])]), failed })}`, () => process.exit(0));
