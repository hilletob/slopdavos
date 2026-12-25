import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SCHATZALP, frontAt, frontFrame, galleryStretch, groundOutlines, onFront, onWall, outwardRing, partAt, pointInRing, porchRing, porchStretch,
  ringArea2, wallFrame
} from '../js/schatzalp-data.js';
import { TERRACE } from '../js/missions-data-jetpack.js';
import { FONDUE_TABLE, SCHATZALP_ARRIVAL } from '../js/missions-data-fondue.js';

const part = (id) => SCHATZALP.parts.find((p) => p.id === id);
const S = SCHATZALP.storey;
const onGrid = (y) => Math.abs((y - SCHATZALP.foot) / S - Math.round((y - SCHATZALP.foot) / S)) < 1e-9;

test('the Schatzalp\'s volumes: outlines of some size, the floors adding up to the surveyed roofs', () => {
  for (const p of SCHATZALP.parts) {
    assert.ok(p.ring.length >= 4 && Math.abs(ringArea2(p.ring)) / 2 > 40, `${p.id}: an outline of some size`);
    assert.ok(onGrid(p.line), `${p.id}: its line on the floors' grid`);
    assert.ok(p.top >= p.line && p.top - p.line < 1.8, `${p.id}: a parapet over its top floor`);
  }
  // five floors on the front (the ground floor and four under the lying halls), the attic a sixth over the middle
  assert.equal(Math.round((SCHATZALP.line - SCHATZALP.foot) / S), 5);
  assert.equal(part('west').line, SCHATZALP.line);
  assert.equal(Math.round((part('attic').line - SCHATZALP.foot) / S), 6);
  assert.ok(part('attic').top > part('centre-front').top && part('centre-front').top > part('centre').top);
  // two floors in the low wings, three in the annex behind the bay
  for (const id of ['rear', 'annex-south']) assert.equal(Math.round((part(id).line - SCHATZALP.foot) / S), 2);
  assert.equal(Math.round((part('annex-north').line - SCHATZALP.foot) / S), 3);
  // the ground floor's floor a plinth over the terrace (y 305.2–305.8)
  assert.ok(SCHATZALP.foot > 305.6 && SCHATZALP.foot < 306.3);
});

test('the walls face outwards: a step out of a wall leaves the outline', () => {
  for (const p of SCHATZALP.parts) {
    const ring = outwardRing(p.ring);
    let out = 0, walls = 0;
    for (let i = 0; i < ring.length; i++) {
      const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
      if (F.len < 2) continue;
      walls++;
      const [x, z] = onWall(F, F.len / 2, 0.2);
      if (!pointInRing(p.ring, x, z)) out++;
    }
    assert.equal(out, walls, `${p.id}: ${out} of ${walls} walls face out`);
  }
});

test('the long front faces the valley (south): the three front parts\' walls on its line, the halls on the bays\' edges', () => {
  const F = frontFrame();
  assert.ok(F.n[1] > 0.99, 'facing south (bigger z)');
  assert.ok(F.len > 95 && F.len < 100);
  for (const p of SCHATZALP.parts) {
    const ring = outwardRing(p.ring);
    const on = ring.filter((a, i) => onFront(a, ring[(i + 1) % ring.length])).length;
    assert.equal(on, p.front ? 1 : 0, `${p.id}: ${on} walls on the front`);
  }
  // the middle part's stretch is the centre-front's wall
  const c = part('centre-front').ring, { from, to } = SCHATZALP.front.centre;
  assert.ok(Math.abs(frontAt(...c[0]).s - from) < 0.05 && Math.abs(frontAt(...c[1]).s - to) < 0.05);
  // the halls: whole bays laid out from the front's middle, an end pavilion of some width each side
  const [g0, g1] = galleryStretch(), mid = F.len / 2, B = SCHATZALP.front.bay;
  for (const s of [g0, g1]) { const k = (s - mid) / B + 0.5; assert.ok(Math.abs(k - Math.round(k)) < 1e-9, 'on a bay\'s edge'); }
  assert.ok(g0 > 6 && F.len - g1 > 6 && Math.abs(g0 - (F.len - g1)) < 1e-9);
  assert.ok(from > g0 && to < g1, 'the middle part between the pavilions');
  // the name on the middle part's parapet, over the cornice
  const N = SCHATZALP.name;
  assert.ok(N.w < to - from - 4 && N.y0 > SCHATZALP.line + 0.2 && N.y1 < SCHATZALP.front.centre.top - 0.2);
  // the flags' poles stand on the roof behind the front
  for (const s of SCHATZALP.flags.at) assert.ok(partAt(...onWall(F, s, -SCHATZALP.flags.back)), `a pole at ${s}`);
});

test('the porches stand before the middle part\'s ends, out of the volumes; the missions\' spots stay free', () => {
  const F = frontFrame(), { from, to } = SCHATZALP.front.centre;
  const [p0, p1] = SCHATZALP.porches.map(porchStretch);
  assert.ok(Math.abs((p0[0] + p0[1]) / 2 - from) < 2 && Math.abs((p1[0] + p1[1]) / 2 - to) < 2);
  for (const p of SCHATZALP.porches) {
    const ring = porchRing(p);
    assert.ok(Math.abs(ringArea2(ring)) / 2 > 12);
    const [s0, s1] = porchStretch(p), [x, z] = onWall(F, (s0 + s1) / 2, p.out + 0.3);
    assert.equal(partAt(x, z), null, 'the door\'s steps before the porch');
    assert.ok(!pointInRing(ring, x, z));
  }
  const outlines = groundOutlines();
  assert.equal(outlines.length, SCHATZALP.parts.length + SCHATZALP.porches.length);
  // the terrace's table (the jetpack's landing, the Fondue Night's pot) and where the Fondue Night's cut sets the
  // player down: outside every outline, with room round them (the steps reach 4.2 m before the front)
  const clear = (q, r) => outlines.every((ring) => !pointInRing(ring, q.x, q.z) &&
    [0, 1, 2, 3, 4, 5, 6, 7].every((k) => !pointInRing(ring, q.x + r * Math.cos(k * Math.PI / 4), q.z + r * Math.sin(k * Math.PI / 4))));
  assert.ok(clear(FONDUE_TABLE, FONDUE_TABLE.r), 'the table');
  assert.ok(clear(TERRACE, 6), 'the terrace');
  assert.ok(clear(SCHATZALP_ARRIVAL, 3), 'the arrival');
  for (const p of SCHATZALP.porches) {
    const [s0, s1] = porchStretch(p), [x, z] = onWall(F, (s0 + s1) / 2, p.out + 1.2);
    assert.ok(Math.hypot(x - FONDUE_TABLE.x, z - FONDUE_TABLE.z) > FONDUE_TABLE.r + 4, 'the steps clear of the table');
  }
  // the excluded batches' centres lie inside the hotel
  for (const e of SCHATZALP.exclude) assert.ok(partAt(e.x, e.z), `${e.x} ${e.z}`);
});

test('the building in Node: every vertex finite, six meshes, the outlines registered, no colliders of its own', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { buildSchatzalp, ATLAS } = await import('../js/schatzalp.js');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  assert.equal(SURVEYED_FOOTPRINTS.get(SCHATZALP.osm).length, groundOutlines().length);
  const { SHOP_EXCLUSIONS } = await import('../js/shops.js');
  assert.ok(SHOP_EXCLUSIONS.has(SCHATZALP.osm), 'no generic sign over the name');
  // the atlas' cells do not overlap and fit in 1024 × 192
  const cells = Object.values(ATLAS);
  for (const [x, y, w, h] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= 1024 && y + h <= 192);
  for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
    const [a, b] = [cells[i], cells[j]];
    assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1], 'cells apart');
  }
  const scene = new THREE.Scene();
  const { group, colliders } = buildSchatzalp(scene);
  assert.equal(colliders.length, 0);
  assert.equal(group.userData.terrain, 'absolute');
  const names = group.children.map((m) => m.name).sort();
  assert.deepEqual(names, ['Schatzalp decal', 'Schatzalp flag', 'Schatzalp loggia', 'Schatzalp plaster', 'Schatzalp rail', 'Schatzalp roof', 'Schatzalp trim']);
  for (const m of group.children) {
    const p = m.geometry.attributes.position;
    assert.ok(p.count > 0);
    for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
    for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > SCHATZALP.base - 3 && p.array[i] < 336, `${m.name}: a height of ${p.array[i]}`);
  }
  // the mobile profile: only SIMPLE_SKINS' materials, the trim and the decals
  const { QUALITY } = await import('../js/quality.js');
  const was = QUALITY.simpleMaterials;
  QUALITY.simpleMaterials = true;
  try {
    const g2 = buildSchatzalp(new THREE.Scene()).group;
    for (const m of g2.children) {
      const mat = m.material;
      if (m.name.endsWith('decal') || m.name.endsWith('flag') || m.name.endsWith('trim')) continue;
      assert.ok(!mat.roughnessNode && !mat.normalNode, `${m.name}: a plain skin on the phone`);
    }
  } finally { QUALITY.simpleMaterials = was; }
});
