import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { FACING, KUENZLI as D, VIEWS, coveredAt, namedWall, onWall, pointInRing, storeRoof, topOf, wallsOf, windows } from '../js/kuenzli-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { groundHeight } from '../js/terrain.js';

const osmRing = (id) => {
  const b = DAVOS_DATA.buildings.find((q) => q.id === id);
  const r = [];
  for (let i = 0; i < b.ring.length; i += 2) r.push([b.ring[i], b.ring[i + 1]]);
  return r;
};
const centre = (ring) => ring.reduce((s, p) => [s[0] + p[0] / ring.length, s[1] + p[1] / ring.length], [0, 0]);

test('the volumes: their outlines simple and on OpenStreetMap\'s footprints of the works, their tops over the ground, the store\'s roof falling to the street', () => {
  assert.deepEqual(D.volumes.map((v) => v.key), ['store', 'works', 'core', 'office', 'wing', 'annex', 'siloHouse', 'tower', 'hall', 'hallNorth']);
  const osm = D.osm.map(osmRing);
  for (const v of D.volumes) {
    assert.ok(v.ring.length >= 4);
    // (no edge crossing another)
    const R = v.ring, n = R.length;
    const cross = (a, b, c, d) => {
      const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
      return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
    };
    for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) if (!(i === 0 && j === n - 1)) assert.ok(!cross(R[i], R[(i + 1) % n], R[j], R[(j + 1) % n]), `${v.key}: edges ${i} and ${j} cross`);
    // (its middle within one of the works' footprints, or a metre or two off)
    const [cx, cz] = centre(v.ring);
    assert.ok(osm.some((r) => pointInRing(r, cx, cz)) || v.key === 'works' || v.key === 'siloHouse', `${v.key} off the footprints`);
    for (const [x, z] of v.ring) {
      const g = groundHeight(x, z), t = topOf(v, x, z);
      assert.ok(v.base < g + 1.5, `${v.key}: its walls' foot ${v.base} over the ground ${g.toFixed(1)}`);
      assert.ok(t > g + 4.5 && t < g + 30, `${v.key}: its top ${t} over ${g.toFixed(1)}`);
    }
  }
  // the store: 13.4 m at its street side (5.5–7 m over the street), its back at the survey's 21.09 m
  assert.ok(Math.abs(storeRoof(1512.9, -219.5) - 13.4) < 0.01 && Math.abs(storeRoof(1524.0, -250.7) - 21.09) < 0.05);
  const street = groundHeight(1536, -214);
  assert.ok(storeRoof(1536, -217) - street > 5 && storeRoof(1536, -217) - street < 7.5);
  // the tower over the rest, the silo over the hall
  assert.ok(D.volumes.find((v) => v.key === 'tower').top > Math.max(...D.volumes.filter((v) => v.key !== 'tower').map((v) => topOf(v, 1560, -270))));
  assert.ok(D.silo.y1 > 30 && D.silo.y0 < 20);
});

test('the windows: on outer walls only, within their walls, under their volume\'s top, none on another, the banner\'s stretch closed', () => {
  const W = windows();
  assert.ok(W.length > 120 && W.length < 400, `${W.length} windows`);
  const byWall = new Map();
  for (const w of W) {
    assert.ok(w.s - w.w / 2 >= 0.7 && w.s + w.w / 2 <= w.F.len - 0.7, `${w.v.key}: a window off its wall`);
    assert.ok(w.y1 > w.y0 + 1 && w.y1 < topOf(w.v, ...onWall(w.F, w.s, -0.3)) - 0.2, `${w.v.key}: a window over its top`);
    assert.ok(!coveredAt(w.v, ...onWall(w.F, w.s, 0.6), w.y0), `${w.v.key}: a window behind another volume`);
    const k = w.F.a.join() + w.y0;
    (byWall.get(k) || byWall.set(k, []).get(k)).push(w);
  }
  for (const list of byWall.values()) {
    list.sort((a, b) => a.s - b.s);
    for (let i = 1; i < list.length; i++) assert.ok(list[i].s - list[i].w / 2 >= list[i - 1].s + list[i - 1].w / 2 - 1e-6, 'two windows on one another');
  }
  // the office's banner: no window on its stretch
  const office = D.volumes.find((v) => v.key === 'office'), F = namedWall(office, office.banner.wall);
  assert.ok(F.n[0] < -0.5 && F.n[1] > 0.5, 'the banner on the office\'s south-west corner');
  assert.ok(!W.some((w) => w.v === office && Math.hypot(w.F.a[0] - F.a[0], w.F.a[1] - F.a[1]) < 0.05 && w.s + w.w / 2 > office.banner.s0 - 0.3 && w.s - w.w / 2 < office.banner.s1 + 0.3));
  // the hall's north side towards the meadow: both bands
  const hallN = W.filter((w) => w.v.key === 'hallNorth' && w.F.n[1] < -0.5);
  assert.equal(new Set(hallN.map((w) => w.y0)).size, 2);
  // the store has none; its street side and its west end open
  assert.ok(!W.some((w) => w.v.key === 'store'));
  const store = D.volumes.find((v) => v.key === 'store');
  assert.equal(wallsOf(store).filter((G) => FACING[store.open.walls](G.n)).length, 3);
});

test('the camera spots are finite, over the ground and look at the works', () => {
  for (const [k, v] of Object.entries(VIEWS)) {
    assert.equal(v.length, 6);
    assert.ok(v.every(Number.isFinite), k);
    assert.ok(v[1] > groundHeight(v[0], v[2]) + 1, `${k}: under the ground`);
    assert.ok(Math.hypot(v[3] - 1580, v[5] + 265) < 70, k);
  }
});

test('the works\' batches: excluded here only, by no other module', () => {
  const dir = new URL('../js/', import.meta.url);
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.js') && !n.startsWith('kuenzli') && n !== 'davos-geodata.js')) {
    const text = readFileSync(new URL(f, dir), 'utf8');
    for (const e of D.exclude) assert.ok(!text.includes(`x: ${e.x}, z: ${e.z}`), `${f} excludes ${e.x}, ${e.z} too`);
    for (const id of D.osm) assert.ok(!new RegExp(`\\b${id}\\b`).test(text) || ['names-data.js', 'shops-data.js', 'unsurveyed-buildings-data.js'].includes(f), `${f} names ${id}`);
  }
});

test('the works in Node: every vertex finite, every normal a unit, its meshes, the phone\'s materials SIMPLE_SKINS\' or the lettering\'s decal', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' ? () => ({ addColorStop: noop }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  for (const k of Object.keys(SIMPLE_SKINS)) { const f = SIMPLE_SKINS[k]; SIMPLE_SKINS[k] = (...a) => { const m = f(...a); m.userData.simpleSkin = k; return m; }; }
  const { buildKuenzli } = await import('../js/kuenzli.js');
  const { QUALITY } = await import('../js/quality.js');
  for (const simple of [false, true]) {
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildKuenzli(scene);
    QUALITY.simpleMaterials = was;
    assert.equal(group.userData.terrain, 'absolute');
    assert.deepEqual(group.children.map((m) => m.name.replace('Kuenzli ', '')).sort(), ['concrete', 'decal', 'glass', 'panel', 'roof', 'slats', 'trim']);
    let tris = 0;
    for (const m of group.children) {
      if (simple && !m.name.endsWith('decal')) assert.ok(m.material.userData.simpleSkin, `${m.name}: not a SIMPLE_SKINS material on the phone`);
      const g = m.geometry, p = g.attributes.position, nr = g.attributes.normal.array;
      tris += p.count / 3;
      for (const name of Object.keys(g.attributes)) for (const v of g.attributes[name].array) assert.ok(Number.isFinite(v), `${m.name}: a ${name} not finite`);
      for (let i = 0; i < nr.length; i += 3) assert.ok(Math.abs(Math.hypot(nr[i], nr[i + 1], nr[i + 2]) - 1) < 1e-3, `${m.name}: a normal not a unit`);
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > 3 && p.array[i] < 36.5, `${m.name}: a height of ${p.array[i]}`);
    }
    assert.ok(tris < 20000, `${tris} triangles`);
    // (the player's walls are OpenStreetMap's footprints)
    assert.equal(colliders.length, 0);
  }
});
