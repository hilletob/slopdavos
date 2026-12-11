import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HERTI, KG, KG_WALLS, centreFootprint, floorFeet, house, kgFootprint, kgFrame, kgOpenings, onWall, outlines, outwardRing, pointInRing,
  ringArea2, ringDistance, roofHeightAt, wallFrame, wallTops, isWall
} from '../js/herti-data.js';
import { LANGLAUFZENTRUM } from '../js/langlaufzentrum-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { PFADI_ROUTE } from '../js/missions-data-pfadi.js';
import { groundHeight } from '../js/terrain.js';

const walls = (ring) => { const r = outwardRing(ring); return r.map((a, i) => wallFrame(a, r[(i + 1) % r.length])); };
/** The distance of a point from a polyline given flat ([x, z, …]) */
function lineDistance(flat, x, z) {
  let d = Infinity;
  for (let i = 0; i + 3 < flat.length; i += 2) {
    const ax = flat[i], az = flat[i + 1], dx = flat[i + 2] - ax, dz = flat[i + 3] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    d = Math.min(d, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return d;
}
// The centre's car park (OSM w1033525994) east of it
const CAR_PARK = [[378.2, -348.9], [380.6, -340.6], [380.6, -335.6], [382, -330.9], [385.5, -331.9], [384.1, -336.7], [388.6, -338], [389.9, -338.3],
  [391.3, -338.7], [392.6, -334], [395.5, -334.8], [394.4, -339.3], [394.5, -344.6], [394.4, -348.1], [393.2, -353.2]];

test('the volumes: outlines of some size, walls facing out, the floors under the surveyed roofs', () => {
  for (const h of HERTI.houses) {
    assert.ok(Math.abs(ringArea2(h.ring)) / 2 > 100, `${h.id}: an outline of some size`);
    for (const F of walls(h.ring)) {
      if (F.len < 2) continue;
      assert.ok(!pointInRing(h.ring, ...onWall(F, F.len / 2, 0.2)), `${h.id}: a wall facing in`);
    }
    assert.ok(h.storey >= 2.8 && h.storey <= 3.4 && h.bay >= 2.4 && h.bay <= 3.0);
    const feet = floorFeet(h);
    assert.ok(feet.length >= 3 && feet[0] >= h.foot - 1e-6 && feet[0] < h.foot + h.storey, `${h.id}: the floors from its foot`);
    // the floors' line under the roof's underside all round
    for (const F of walls(h.ring)) for (const [, y] of wallTops(h, F)) assert.ok(y > h.line - 0.01, `${h.id}: the floors reach over its roof (${y})`);
  }
  // the house east of the road: its walls' tops on the surveyed roof (every sample of every wall under a triangle)
  const E = house('hertistrasse-east');
  for (const F of walls(E.ring)) for (let t = 0.02; t < 1; t += 0.1) {
    const [x, z] = onWall(F, F.len * t, -0.05);
    assert.ok(Number.isFinite(roofHeightAt(E.roof.tris, x, z)), `the east house's roof over ${x.toFixed(1)}, ${z.toFixed(1)}`);
  }
  // the blocks: five floors over the ground floor on the west one, six on the east one
  assert.equal(floorFeet(house('block-west')).length, 6);
  assert.equal(floorFeet(house('block-east')).length, 7);
  // the kindergarten: two storeys under its roof
  assert.ok(KG.floor + 2 * KG.storey < KG.soffit && KG.floor + 2 * KG.storey > KG.soffit - 0.8);
});

test('the player\'s outlines: one per house; a metre out of every outer wall is outside them; the kindergarten against the centre', () => {
  const all = outlines();
  assert.equal(all.length, 5);
  assert.equal(new Set(all.map(([osm]) => osm)).size, 5);
  for (const [osm, ring] of all) {
    assert.ok(DAVOS_DATA.buildings.some((d) => d.id === osm), `${osm} is a building of the map`);
    assert.ok(ringArea2(ring) !== 0);
  }
  const rings = [...all.map(([, r]) => r), centreFootprint()];
  // (lesson: a metre before each outer wall the player must stand free, half a metre clear of any outline)
  for (const [osm, ring] of all) for (const F of walls(ring)) {
    if (F.len < 2) continue;
    for (const t of [0.25, 0.5, 0.75]) {
      const [x, z] = onWall(F, F.len * t, 1.0);
      if (rings.some((o) => pointInRing(o, x, z))) {
        // (an inner wall: the blocks' shared one, the kindergarten's against the centre)
        assert.ok(['w124874518', 'w1528678998', 'w1033525998'].includes(osm), `${osm}: ${x.toFixed(1)}, ${z.toFixed(1)} a metre out lies in an outline`);
        continue;
      }
      // (in a narrow inner corner the house's own walls come nearer: the outline no nearer than they)
      const walled = ringDistance(ring, x, z);
      for (const o of rings) assert.ok(ringDistance(o, x, z) > Math.min(0.48, walled - 0.1), `${osm}: ${x.toFixed(1)}, ${z.toFixed(1)} too close to an outline`);
    }
  }
  // the kindergarten's outline touches the centre's but does not reach into it
  const C = centreFootprint();
  for (const [x, z] of kgFootprint()) assert.ok(!pointInRing(C, x, z) || ringDistance(C, x, z) < 0.1);
  for (let t = 0.05; t < 1; t += 0.1) {
    const F = wallFrame(KG.corners.ne, KG.corners.nw);
    assert.ok(!pointInRing(C, ...onWall(F, F.len * t, -0.1)), 'the kindergarten\'s inside in the centre');
  }
  for (const [x, z] of C) assert.ok(!pointInRing(kgFootprint(), x, z));
  // the blocks share a wall
  assert.ok(isWall(house('block-west').ring, [424.78, -326.82], [429.64, -340.74]) && isWall(house('block-east').ring, [424.78, -326.82], [429.64, -340.74]));
});

test('what is drawn on the walls lies on them: the kindergarten\'s openings, the gables, the balconies, the doors', () => {
  for (const wall of Object.keys(KG_WALLS)) {
    const F = kgFrame(wall), ops = kgOpenings(wall);
    for (const op of ops) {
      assert.ok(op.s0 >= 0.3 && op.s1 <= F.len - 0.3 && op.s1 > op.s0, `${wall}: an opening off its wall (${op.s0}–${op.s1} of ${F.len.toFixed(1)})`);
      assert.ok(op.y1 > op.y0 && op.y1 < KG.soffit - KG.floor);
    }
    // none overlapping another
    for (const a of ops) for (const b of ops) {
      if (a === b) continue;
      const overlap = Math.min(a.s1, b.s1) - Math.max(a.s0, b.s0) > 0.01 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.01;
      assert.ok(!overlap, `${wall}: two openings in one another`);
    }
  }
  for (const h of HERTI.houses) {
    for (const g of h.gables || []) {
      assert.ok(isWall(h.ring, g.a, g.b) || h.crossGable, `${h.id}: a gable off its walls`);
      const F = wallFrame(g.a, g.b);
      assert.ok(F.len * g.at - g.half > 0.3 && F.len * g.at + g.half < F.len - 0.3, `${h.id}: the gable wider than its wall`);
    }
    for (const b of h.balconies || []) {
      assert.ok(isWall(h.ring, b.a, b.b), `${h.id}: a balcony off its walls`);
      const F = wallFrame(b.a, b.b);
      assert.ok(b.from >= -1.21 && b.to <= F.len + 0.01 && b.to > b.from, `${h.id}: a balcony past its wall`);
      assert.ok(!pointInRing(h.ring, ...onWall(F, (b.from + b.to) / 2, b.out / 2)), `${h.id}: a balcony inside`);
    }
    for (const d of h.doors || []) assert.ok(isWall(h.ring, d.a, d.b), `${h.id}: a door off its walls`);
    for (const w of h.gableWindows || []) {
      assert.ok(isWall(h.ring, w.a, w.b));
      const F = wallFrame(w.a, w.b), [x, z] = onWall(F, w.s, -0.05), top = roofHeightAt(h.roof.tris, x, z);
      assert.ok(w.y1 + 0.3 < top, `${h.id}: a gable window at ${w.s} over the roof (${top.toFixed(2)})`);
      assert.ok(w.s - w.half > 0.2 && w.s + w.half < F.len - 0.2);
    }
  }
  // the kindergarten's deck before its glazed front, under the roof, from the centre's deck on
  for (const [x, z] of KG.deck.ring) assert.ok(pointInRing(KG.roof, x, z) || ringDistance(KG.roof, x, z) < 0.5);
  assert.ok(Math.hypot(KG.deck.ring[0][0] - LANGLAUFZENTRUM.deck.ring[3][0], KG.deck.ring[0][1] - LANGLAUFZENTRUM.deck.ring[3][1]) < 0.5);
});

async function loadModule() {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  return import('../js/herti.js');
}
async function built(simple) {
  const THREE = await import('three/webgpu');
  const { QUALITY } = await import('../js/quality.js');
  const mod = await loadModule();
  const was = QUALITY.simpleMaterials;
  QUALITY.simpleMaterials = simple;
  try { const scene = new THREE.Scene(); return mod.buildHerti(scene); } finally { QUALITY.simpleMaterials = was; }
}

test('the neighbours kept: the trail field, the car park, the roads, the scouts\' route', async () => {
  const { group } = await built(false);
  const deckOuter = [LANGLAUFZENTRUM.deck.ring[0], LANGLAUFZENTRUM.deck.ring[3]];
  const F = wallFrame(deckOuter[0], deckOuter[1]); // (its outside, n, the trail field's side)
  const roads = DAVOS_DATA.roads.filter((r) => ['secondary', 'residential', 'tertiary', 'service'].includes(r.kind) && r.pts.some((v, i) => i % 2 === 0 && v > 340 && v < 470));
  let n = 0;
  for (const m of group.children) {
    const p = m.geometry.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      const [x, y, z] = [p[i], p[i + 1], p[i + 2]];
      // the field west of the centre and the kindergarten: nothing more than a metre past the deck's outer line
      if (z > -345) assert.ok((x - F.a[0]) * F.n[0] + (z - F.a[1]) * F.n[1] < 1.0, `${m.name}: ${x.toFixed(1)}, ${z.toFixed(1)} on the trail field`);
      // the car park
      assert.ok(!pointInRing(CAR_PARK, x, z) || ringDistance(CAR_PARK, x, z) < 0.01, `${m.name}: ${x.toFixed(1)}, ${z.toFixed(1)} on the car park`);
      if (y - groundHeight(x, z) > 4.5) continue;
      n++;
      for (const r of roads) assert.ok(lineDistance(r.pts, x, z) > r.width / 2 + 0.3, `${m.name}: ${x.toFixed(1)}, ${z.toFixed(1)} on ${r.name || r.kind}`);
      // the scouts' route down the Hertistrasse's east sidewalk
      assert.ok(lineDistance(PFADI_ROUTE, x, z) > 1.0, `${m.name}: ${x.toFixed(1)}, ${z.toFixed(1)} on the scouts' route`);
    }
  }
  assert.ok(n > 100);
  for (const [, o] of outlines()) for (const [x, z] of o) {
    for (const r of roads) assert.ok(lineDistance(r.pts, x, z) > r.width / 2 + 0.5, `${r.name}: ${x}, ${z} on the road`);
    assert.ok(!pointInRing(CAR_PARK, x, z));
  }
  // the centre's café stays the centre's
  const cafe = [369.6, -325.9];
  for (const [, o] of outlines()) assert.ok(!pointInRing(o, ...cafe));
});

test('the houses in Node: seven meshes, every vertex finite, every normal of unit length, the posts free-standing', async () => {
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { group, colliders } = await built(false);
  assert.equal(group.userData.terrain, 'absolute');
  assert.deepEqual(group.children.map((m) => m.name.replace('Herti ', '')).sort(), ['glass', 'larch', 'roof', 'tiles', 'trim', 'white', 'yellow']);
  let tris = 0;
  for (const m of group.children) {
    const p = m.geometry.attributes.position.array, nr = m.geometry.attributes.normal.array;
    assert.ok(p.length > 0);
    tris += p.length / 9;
    for (let i = 0; i < p.length; i++) assert.ok(Number.isFinite(p[i]), `${m.name}: a vertex`);
    for (let i = 1; i < p.length; i += 3) assert.ok(p[i] > -22 && p[i] < 7, `${m.name}: a height of ${p[i]}`);
    // (a quad with two equal corners gets no normal: its triangles go black)
    for (let i = 0; i < nr.length; i += 3) assert.ok(Math.abs(Math.hypot(nr[i], nr[i + 1], nr[i + 2]) - 1) < 1e-3, `${m.name}: a normal of length ${Math.hypot(nr[i], nr[i + 1], nr[i + 2])}`);
    const col = m.geometry.attributes.color;
    if (col) assert.equal(col.count, m.geometry.attributes.position.count);
  }
  assert.ok(tris < 12000, `${tris} triangles`);
  // the kindergarten's posts, outside every outline
  assert.equal(colliders.length, KG.posts.at.length);
  for (const c of colliders) {
    for (const k of ['minX', 'maxX', 'minZ', 'maxZ', 'baseY', 'minY', 'maxY']) assert.ok(Number.isFinite(c[k]), k);
    assert.ok(c.maxY > c.minY && c.obb.hx > 0 && c.obb.hz > 0);
    for (const [, o] of outlines()) assert.ok(!pointInRing(o, c.obb.cx, c.obb.cz) && ringDistance(o, c.obb.cx, c.obb.cz) > 1.5, 'a post outside the walls');
    assert.ok(!pointInRing(centreFootprint(), c.obb.cx, c.obb.cz));
  }
  // registered: the outlines
  for (const [osm, ring] of outlines()) assert.deepEqual(SURVEYED_FOOTPRINTS.get(osm), [ring]);
});

test('the phone\'s profile: SIMPLE_SKINS only', async () => {
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  const simple = new Set();
  const orig = {};
  for (const k of Object.keys(SIMPLE_SKINS)) { orig[k] = SIMPLE_SKINS[k]; SIMPLE_SKINS[k] = (...a) => { const m = orig[k](...a); simple.add(m); return m; }; }
  try {
    const { group } = await built(true);
    assert.equal(group.children.length, 7);
    for (const m of group.children) {
      const mat = m.material;
      const plain = !mat.colorNode && !mat.emissiveNode && !mat.roughnessNode && !mat.normalNode && !mat.positionNode;
      assert.ok(simple.has(mat) || plain, `${m.name}: a full shader on the phone`);
    }
  } finally { Object.assign(SIMPLE_SKINS, orig); }
});
