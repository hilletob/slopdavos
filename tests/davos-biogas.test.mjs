import test from 'node:test';
import assert from 'node:assert/strict';
import { BIOGAS as D, VIEWS, around, groundOutlines, outwardRing, pointInRing, roofAt } from '../js/davos-biogas-data.js';
import { BIO_HOPPER } from '../js/missions-data-rural.js';
import { HOUSES } from '../js/in-den-bueelen-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { groundHeight } from '../js/terrain.js';

test('the plant: OpenStreetMap\'s hall, no longer one of the quarter\'s houses; the tanks where the aerial photograph has them', () => {
  assert.ok(DAVOS_DATA.buildings.some((b) => b.id === D.osm) && !HOUSES.some((h) => h.id === D.osm));
  // (the register's Duchliweg 17.1 is the tank: 141 m²)
  assert.ok(Math.abs(Math.PI * D.tank.r ** 2 - 141) < 3 && Math.hypot(D.tank.x - 1516, D.tank.z + 408.9) < 0.5);
  assert.ok(Math.hypot(D.tank.x - D.digester.x, D.tank.z - D.digester.z) - D.tank.r - D.digester.r > -0.15); // side by side
  for (const r of groundOutlines()) assert.ok(outwardRing(r).length === 4);
});
test('the heights: walls down into the ground all round, the tank against the slope behind it, a low hall', () => {
  for (const o of [D.digester, D.tank]) for (let t = 0; t < 6.3; t += 0.4) { const g = groundHeight(...around(o, t)); assert.ok(g > o.base && g < o.top - 0.1, `${g}`); }
  for (const r of groundOutlines()) for (const p of r) assert.ok(groundHeight(...p) > D.base + 0.3);
  assert.ok(roofAt(0) > roofAt(13) && roofAt(0) - groundHeight(...D.hall.ring[0]) > 3.5 && roofAt(0) - groundHeight(...D.hall.ring[0]) < 5);
  assert.ok(D.digester.dome > roofAt(0) + 3);
});
test('the mission\'s hopper and the camera\'s spots stand free', () => {
  const free = (x, z) => [D.digester, D.tank].every((o) => Math.hypot(x - o.x, z - o.z) > o.r + 1) && !groundOutlines().some((r) => pointInRing(r, x, z));
  assert.ok(free(BIO_HOPPER.x, BIO_HOPPER.z));
  for (const [k, v] of Object.entries(VIEWS)) assert.ok(free(v[0], v[2]) && v[1] > groundHeight(v[0], v[2]) + 1, k);
});
test('the plant in Node: every vertex finite, normals units, round normals outward, the phone\'s plain skins, colliders', async () => {
  const THREE = await import('three/webgpu');
  const ctx = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 10 }) : () => {}), set: () => true });
  globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx }) };
  const { buildDavosBiogas } = await import('../js/davos-biogas.js');
  const { QUALITY } = await import('../js/quality.js');
  for (const simple of [false, true]) {
    const was = QUALITY.simpleMaterials; QUALITY.simpleMaterials = simple;
    const { group, colliders } = buildDavosBiogas(new THREE.Scene()); QUALITY.simpleMaterials = was;
    assert.deepEqual(group.children.map((m) => m.name.replace('DavosBiogas ', '')).sort(), ['concrete', 'cover', 'decal', 'dome', 'ribs', 'roof', 'trim']);
    let tris = 0;
    for (const m of group.children) {
      const g = m.geometry, p = g.attributes.position, n = g.attributes.normal; tris += p.count / 3;
      for (const a of Object.values(g.attributes)) { assert.equal(a.count, p.count, m.name); for (const v of a.array) assert.ok(Number.isFinite(v), m.name); }
      for (let i = 0; i < p.count; i++) { assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 1e-3, m.name); assert.ok(p.getY(i) >= D.base - 0.1 && p.getY(i) < D.digester.dome + 0.2, `${m.name} ${p.getY(i)}`); }
      // (faces wound the way their normals say)
      for (let i = 0; i < p.count; i += 3) {
        const v = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, i + k)), f = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0]));
        if (f.length() > 1e-5) assert.ok(f.dot(new THREE.Vector3().fromBufferAttribute(n, i)) > 0, `${m.name} ${i}`);
      }
    }
    assert.ok(tris > 1500 && tris < 6000, `${tris}`);
    const hit = (x, z) => colliders.some(({ obb: o }) => { const dx = x - o.cx, dz = z - o.cz; return Math.abs(dx * o.cs - dz * o.sn) < o.hx && Math.abs(dx * o.sn + dz * o.cs) < o.hz; });
    for (const o of [D.digester, D.tank]) for (let t = 0; t < 6.3; t += 0.2) { assert.ok(hit(...around(o, t, o.r - 0.4))); if (o === D.tank) assert.ok(!hit(...around(o, t, o.r + 0.7)) || Math.hypot(around(o, t, o.r + 0.7)[0] - D.digester.x, around(o, t, o.r + 0.7)[1] - D.digester.z) < D.digester.r + 0.3); }
  }
});
