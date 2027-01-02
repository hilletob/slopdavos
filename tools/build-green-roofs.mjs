// tools/build-green-roofs.mjs — js/green-roofs-data.js: the lawns on the garages and low wings (js/green-roofs.js).
// tools/data/green-roofs.json lists the roofs seen green in the aerial picture, each by the module that builds it and the
// outline it has there; the height comes from the finished house (built here as the phone builds it: settled, lowered), so
// run it again after a house change. usage: node tools/build-green-roofs.mjs [-v]
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import * as THREE from 'three/webgpu';
import { pointInRing } from '../js/spital-data.js';
import { groundHeight } from '../js/terrain.js';
import { modules } from './house-rays.mjs';

const ROOT = path.resolve(import.meta.dirname, '..'), { roofs } = JSON.parse(readFileSync(path.join(ROOT, 'tools/data/green-roofs.json'), 'utf8'));
const span = (ring, k) => [Math.min(...ring.map((p) => p[k])), Math.max(...ring.map((p) => p[k]))];
for (const r of roofs) {
  const [x0, x1] = span(r.ring, 0), [z0, z1] = span(r.ring, 1), step = Math.max(0.7, Math.sqrt((x1 - x0) * (z1 - z0)) / 10);
  r.at = [];
  for (let x = x0 + 0.3; x < x1; x += step) for (let z = z0 + 0.3; z < z1; z += step) if (pointInRing(r.ring, x, z)) r.at.push([x, z, -Infinity]);
}
for (const [slug, fn] of modules([...new Set(roofs.map((r) => r.slug))])) {
  const scene = new THREE.Scene(), own = roofs.filter((r) => r.slug === slug), v = new THREE.Vector3();
  (await import(path.join(ROOT, 'js', `${slug}.js`)))[fn](scene, {});
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    const P = o.geometry?.attributes?.position, ix = o.geometry?.index?.array;
    if (!P || !o.isMesh || o.isInstancedMesh) return;
    for (let i = 0, n = ix ? ix.length : P.count; i + 2 < n; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => v.fromBufferAttribute(P, ix ? ix[i + k] : i + k).applyMatrix4(o.matrixWorld).toArray());
      const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
      if (Math.abs(d) < 1e-4) continue;
      for (const r of own) for (const q of r.at) {
        const s = ((b[2] - c[2]) * (q[0] - c[0]) + (c[0] - b[0]) * (q[1] - c[2])) / d, t = ((c[2] - a[2]) * (q[0] - c[0]) + (a[0] - c[0]) * (q[1] - c[2])) / d;
        if (s >= -1e-6 && t >= -1e-6 && s + t <= 1 + 1e-6) q[2] = Math.max(q[2], s * a[1] + t * b[1] + (1 - s - t) * c[1]);
      }
    }
  });
}
const out = [];
for (const r of roofs) {
  // the height most of it lies at (a taller wing of the house may stand on a part of it)
  const n = new Map();
  for (const q of r.at) if (q[2] > -1e6) { const k = Math.round(q[2] * 20) / 20; n.set(k, (n.get(k) || 0) + 1); }
  const best = [...n].sort((a, b) => b[1] - a[1])[0];
  if (!best) { console.log(`no roof: ${r.slug} at ${r.ring[0]}`); continue; }
  const ys = r.at.map((q) => q[2]).filter((y) => Math.abs(y - best[0]) < 0.06), y = ys.reduce((a, b) => a + b, 0) / ys.length, g = r.at.map((q) => groundHeight(q[0], q[1]));
  if (process.argv.includes('-v')) console.log(r.slug.padEnd(22), r.ring[0].join().padEnd(18), 'roof', y.toFixed(2), 'share', (ys.length / r.at.length).toFixed(2), 'ground', Math.min(...g).toFixed(2), Math.max(...g).toFixed(2));
  out.push(`  [${y.toFixed(2)}, [${r.ring.flat().join(', ')}]]`);
}
writeFileSync(path.join(ROOT, 'js/green-roofs-data.js'), `// Written by tools/build-green-roofs.mjs: the low roofs under grass (js/green-roofs.js), each [height, [x, z, …]].\nexport const GREEN_ROOFS = [\n${out.join(',\n')}\n];\n`);
console.log(`${out.length} green roofs`);
