import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three/webgpu';
import { HOUSE_SETTLE } from '../js/house-settle-data.js';
import { settleY, settled, settledY } from '../js/house-settle.js';
import { groundHeight } from '../js/terrain.js';

test('the maps: rising, nothing lifted, the ground floor over some ground of the house kept', () => {
  for (const [slug, regions] of Object.entries(HOUSE_SETTLE)) {
    assert.ok(readFileSync(new URL(`../js/${slug}.js`, import.meta.url), 'utf8').includes(`return settled('${slug}'`), slug);
    for (const { ring, top, map } of regions) {
      assert.ok(map.at(-1)[1] <= map.at(-1)[0] + 0.011, `${slug}: ${map}`); // (a storey under the one taken out may be stretched a little)
      map.forEach(([a, b], i) => { if (i) assert.ok(a >= map[i - 1][0] && b >= map[i - 1][1] - 0.011, `${slug}: rising`); });
      const low = Math.min(...ring.map(([x, z]) => groundHeight(x, z)));
      assert.ok(map[0][0] >= low + 1.1, `${slug}: the door's height stays (${(map[0][0] - low).toFixed(2)} m)`);
      assert.ok(settleY(map, top) > low + 1.9, `${slug}: a roof over the ground`);
    }
  }
});

// A house of 4 × 4 m on a stretch of ground: its walls, a roof, a sign, a collider
const ring = [[0, 0], [4, 0], [4, 4], [0, 4]].map(([x, z]) => [x - 500, z - 100]);
const g0 = groundHeight(-498, -98);
function house(map, decalY) {
  HOUSE_SETTLE['test-house'] = [{ top: g0 + 12, map: map.map(([a, b]) => [a + g0, b + g0]), ring }];
  const mesh = (name, quads) => {
    const p = [], uv = [];
    for (const [a, b, c, d] of quads) for (const q of [a, b, c, a, c, d]) { p.push(...q); uv.push(q[0], q[1] - g0); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); m.name = `test ${name}`; return m;
  };
  const wall = ([a, b], y0, y1, o = 0) => [[a[0], y0, a[1] + o], [b[0], y0, b[1] + o], [b[0], y1, b[1] + o], [a[0], y1, a[1] + o]];
  const group = new THREE.Group();
  group.add(mesh('wall', ring.map((a, i) => wall([a, ring[(i + 1) % 4]], g0 - 1, g0 + 12))));
  group.add(mesh('roof', [[ring[3], ring[2], ring[1], ring[0]].map(([x, z]) => [x, g0 + 12, z])]));
  group.add(mesh('decal', [wall([[ring[3][0] + 1, ring[3][1]], [ring[3][0] + 3, ring[3][1]]], g0 + decalY, g0 + decalY + 0.6, 0.04)]));
  const built = settled('test-house', { group, colliders: [{ minX: -500, maxX: -496, minZ: -100, maxZ: -99.8, minY: g0 - 1, baseY: g0 - 1, maxY: g0 + 12 }] });
  delete HOUSE_SETTLE['test-house'];
  return built;
}
const ys = (m) => { const p = m.geometry.attributes.position; return Array.from({ length: p.count }, (_, i) => p.getY(i) - g0); };

test('a house pressed: foot and ground floor as they were, the roof down, the windows\' grid with it', () => {
  const { group: { children: [wall, roof, sign] }, colliders: [c] } = house([[3, 3], [12, 9]], 7.2);
  assert.ok(Math.abs(Math.min(...ys(wall)) + 1) < 1e-3 && Math.abs(Math.max(...ys(wall)) - 9) < 1e-3);
  assert.ok(ys(roof).every((y) => Math.abs(y - 9) < 1e-3));
  const p = ys(wall), uv = wall.geometry.attributes.uv;
  p.forEach((y, i) => assert.ok(Math.abs(settleY([[3, 3], [12, 9]], uv.getY(i)) - y) < 1e-3, 'v as built'));
  assert.ok(Math.abs(Math.max(...ys(sign)) - Math.min(...ys(sign)) - 0.6) < 1e-3, 'a sign keeps its height');
  assert.ok(Math.abs(c.maxY - g0 - 9) < 1e-3 && Math.abs(c.minY - g0 + 1) < 1e-3);
});

test('a storey taken out: nothing of the walls lies in it, a single sign in it stays on the wall', () => {
  const { group: { children: [wall, roof, sign] } } = house([[3, 3], [5, 5], [8, 5], [12, 9]], 6.2);
  const v = Array.from({ length: wall.geometry.attributes.uv.count }, (_, i) => wall.geometry.attributes.uv.getY(i));
  assert.ok(v.every((y) => y <= 5.001 || y >= 7.999), 'the storey between 5 and 8 m is gone');
  assert.ok(Math.abs(Math.max(...ys(roof)) - 9) < 1e-3);
  assert.equal(sign.geometry.attributes.position.count, 6);
  // the walls are still closed: their area is that of 10 m of height
  const p = wall.geometry.attributes.position; let area = 0;
  for (let i = 0; i < p.count; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, i + k)); area += b.sub(a).cross(c.sub(a)).length() / 2; }
  assert.ok(Math.abs(area - 4 * 4 * 10) < 0.05, `${area} m²`);
});

test('real modules: finite, no more than twice the triangles, their colliders over the ground', async () => {
  const noop = () => {}, ctx = new Proxy({ measureText: () => ({ width: 10 }), createLinearGradient: () => ({ addColorStop: noop }) }, { get: (t, k) => t[k] ?? noop, set: () => true });
  globalThis.document = { createElement: () => ({ getContext: () => ctx, style: {} }) };
  for (const slug of ['national', 'schweizerhof', 'promenade-dorf', 'seebuel', 'talstrasse-1', 'marienkirche']) {
    const m = await import(`../js/${slug}.js`), fn = Object.entries(m).find(([k]) => k.startsWith('build'))[1];
    const run = (raw) => { globalThis.HOUSES_AS_SURVEYED = raw; return fn(new THREE.Scene()); };
    const a = run(true), b = run(false), count = (g) => g.group.children.reduce((s, q) => s + q.geometry.attributes.position.count / 3, 0);
    assert.ok(count(b) < 2 * count(a), `${slug}: ${count(a)} → ${count(b)} triangles`);
    for (const q of b.group.children) for (const y of q.geometry.attributes.position.array) assert.ok(Number.isFinite(y), slug);
    b.colliders.forEach((c, i) => assert.ok(c.maxY <= a.colliders[i].maxY + 1e-6 && c.maxY > c.minY + 0.2, `${slug}: collider ${i}`));
  }
  globalThis.HOUSES_AS_SURVEYED = undefined;
  assert.equal(settledY('no-such-house', 0, 0, 12), 12);
});
