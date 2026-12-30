// tools/join-house-settle.mjs — run after tools/build-house-settle.mjs: parts of a house under one roof come down alike.
// Each part had its own measured height, so a roof reaching over two of them was torn at their border. Where a roof's
// triangles share corners that would go to different heights, the parts get the map of the one with the most roof.
// Rewrites js/house-settle-data.js, then run tools/build-house-gaps.mjs.   usage: node tools/join-house-settle.mjs [--list]
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import * as THREE from 'three/webgpu';
import { groundHeight } from '../js/terrain.js';
import { HOUSE_SETTLE } from '../js/house-settle-data.js';
import { regionAt, settleY } from '../js/house-settle.js';
import { modules, trianglesOf } from './house-rays.mjs';

globalThis.HOUSES_AS_SURVEYED = true;
const JS = path.resolve(import.meta.dirname, '../js'), list = process.argv.includes('--list');
// (joined these look worse: a low annexe under a tall house's map, seen with tools/check-houses.mjs)
const APART = new Set(['dischma-row-b', 'promenade-platz-nord', 'seebuel']);
let joined = 0;
for (const [slug, fn] of modules()) {
  const regions = HOUSE_SETTLE[slug];
  if (!regions || APART.has(slug)) continue;
  const scene = new THREE.Scene();
  try { (await import(path.join(JS, `${slug}.js`)))[fn](scene, {}); } catch { continue; }
  const roofs = trianglesOf(scene).filter((t) => !/(trim|decal|flag|glass)$/.test(t.mesh)).map(({ p }) => {
    const nx = (p[4] - p[1]) * (p[8] - p[2]) - (p[5] - p[2]) * (p[7] - p[1]), ny = (p[5] - p[2]) * (p[6] - p[0]) - (p[3] - p[0]) * (p[8] - p[2]), nz = (p[3] - p[0]) * (p[7] - p[1]) - (p[4] - p[1]) * (p[6] - p[0]);
    return { p, ny, l: Math.hypot(nx, ny, nz), h: Math.hypot(nx, nz), n: [nx, nz] };
  }).filter((t) => t.l > 0.05 && t.ny / t.l > 0.3);
  for (let round = 0; round < 4; round++) {
    const at = new Map(), area = new Map();
    for (const { p, ny, h, n } of roofs) {
      const hi = Math.max(p[1], p[4], p[7]), lo = Math.min(p[1], p[4], p[7]);
      const r = regionAt(regions, (p[0] + p[3] + p[6]) / 3, (p[2] + p[5] + p[8]) / 3, hi, hi - lo > 0.01 && h > 0 ? [n[0] / h, n[1] / h] : null);
      if (!r.ring) continue;
      area.set(r, (area.get(r) || 0) + ny / 2);
      for (let i = 0; i < 9; i += 3) { const k = p.slice(i, i + 3).map((v) => v.toFixed(2)).join(); (at.get(k) || at.set(k, { y: p[i + 1], of: new Set() }).get(k)).of.add(r); }
    }
    const torn = new Map();
    for (const { y, of } of at.values()) if (of.size > 1) for (const a of of) for (const b of of) if (regions.indexOf(a) < regions.indexOf(b) && Math.abs(settleY(a.map, y) - settleY(b.map, y)) > 0.12) { const k = `${regions.indexOf(a)},${regions.indexOf(b)}`; torn.set(k, (torn.get(k) || 0) + 1); }
    let did = 0;
    for (const [k, n] of torn) {
      if (n < 2) continue;
      const [a, b] = k.split(',').map((i) => regions[+i]).sort((p, q) => (area.get(q) || 0) - (area.get(p) || 0)), low = Math.min(...b.ring.map(([x, z]) => groundHeight(x, z)));
      if (JSON.stringify(a.map) === JSON.stringify(b.map)) continue;
      // (the ground floor's height stays, and a roof over the ground: tests/house-settle.test.mjs)
      if (a.map[0][0] < low + 1.1 || settleY(a.map, b.top) < low + 1.95) { if (list) console.log(`${slug}: parts ${k} stay apart`); continue; }
      b.map = a.map; did++; joined++;
    }
    if (!did) break;
  }
}
console.log(`${joined} parts joined`);
if (!list) {
  const body = Object.entries(HOUSE_SETTLE).map(([k, v]) => `  '${k}': [\n${v.map((r) => `    { top: ${r.top}, map: ${JSON.stringify(r.map)}, ring: ${JSON.stringify(r.ring)} }`).join(',\n')}\n  ]`).join(',\n');
  writeFileSync(path.join(JS, 'house-settle-data.js'), `// Written by tools/build-house-settle.mjs and tools/join-house-settle.mjs: do not edit. For each module of houses built one\n// by one its regions: \`top\` the roof as built, \`map\` the heights [as built, settled] (js/house-settle.js), \`ring\` the part's outline.\nexport const HOUSE_SETTLE = {\n${body}\n};\n`);
}
process.exit(0);
