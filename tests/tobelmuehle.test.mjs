import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  TOBELMUEHLE as T, cornerInset, framePosts, frameSpans, glazingBays, groundOutlines, lintelAt, lintelProfile, onWall, outwardRing,
  partAt, pointInRing, ringArea2, stairAt, wall, wallFrame
} from '../js/tobelmuehle-data.js';
import { groundHeight } from '../js/terrain.js';

const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
/** Is a → b (or b → a) a wall of the ring? */
const isEdge = (ring, a, b) => ring.some((q, i) => { const r = ring[(i + 1) % ring.length]; return (near(q, a) && near(r, b)) || (near(q, b) && near(r, a)); });

test('the hall\'s volumes: the gym\'s box and the head on its north end, their roofs over the ground', () => {
  for (const p of [T.hall, T.head]) {
    assert.ok(Math.abs(ringArea2(p.ring)) / 2 > 200, 'an outline of some size');
    assert.ok(p.top > T.base + 8);
  }
  assert.ok(Math.abs(ringArea2(T.hall.ring)) / 2 > 1300 && Math.abs(ringArea2(T.head.ring)) / 2 > 230);
  // the head lies north (smaller z) of the gym's box, the two share a wall
  const cz = (r) => r.reduce((s, q) => s + q[1], 0) / r.length;
  assert.ok(cz(T.head.ring) < cz(T.hall.ring));
  assert.ok(isEdge(T.hall.ring, T.fieldWall.a, T.fieldWall.b) && isEdge(T.head.ring, T.fieldWall.a, T.fieldWall.b));
  // the band over the glazing, the parapet over the field, the frame's beam under the head's roof
  assert.ok(T.dip < T.lintel && T.lintel < T.parapet - 3 && T.parapet > T.hall.top && T.beam < T.head.top && T.beam > T.parapet + 3);
  // the ground's lowest along the hall (the lane on the east) is over the walls' base
  for (const r of groundOutlines()) for (const [x, z] of r) assert.ok(groundHeight(x, z) > T.base + 0.5);
});

test('the outer walls: each a wall of a volume, facing out, its piers and the glazing within it', () => {
  const sides = { south: [0, 1], east: [1, 0], west: [-1, 0], north: [0, -1], 'head-east': [1, 0], 'head-west': [-1, 0] };
  for (const w of T.walls) {
    const ring = w.id.startsWith('head') || w.id === 'north' ? T.head.ring : T.hall.ring;
    assert.ok(isEdge(ring, w.a, w.b), `${w.id}: a wall of its volume`);
    const F = wallFrame(w.a, w.b);
    // (the hall stands turned some 29° off north: its sides face out roughly that way)
    const [sx, sz] = sides[w.id];
    assert.ok(F.n[0] * sx + F.n[1] * sz > 0.8, `${w.id}: facing ${w.id}`);
    const [x, z] = onWall(F, F.len / 2, 0.3);
    assert.equal(partAt(x, z), null, `${w.id}: a step out of it leaves the hall`);
    for (const s of w.piers) assert.ok(s - T.pier.top > 1 && s + T.pier.top < F.len - 1, `${w.id}: a pier within it`);
    // the band's foot: at the lintel at the ends, at the dip over each pier, never under the dip
    assert.equal(lintelAt(w, 0), T.lintel);
    assert.equal(lintelAt(w, F.len), T.lintel);
    for (const s of w.piers) assert.equal(lintelAt(w, s), T.dip);
    const k = lintelProfile(w);
    for (let i = 1; i < k.length; i++) assert.ok(k[i][0] >= k[i - 1][0] - 1e-9 && k[i][1] >= T.dip && k[i][1] <= T.lintel);
    // the glazing's bays cover the wall
    const bays = glazingBays(w);
    assert.equal(bays.length, w.piers.length + 1);
    assert.equal(bays[0][0], 0);
    assert.ok(Math.abs(bays[bays.length - 1][1] - F.len) < 1e-9);
  }
  // the zig-zag of the south end: two piers, the band's foot up between them
  const S = wall('south');
  assert.equal(S.piers.length, 2);
  assert.equal(lintelAt(S, (S.piers[0] + S.piers[1]) / 2), T.lintel);
  // the glazing inset at the corners, not where a long side runs on into the head's end
  assert.deepEqual(cornerInset(wall('south')), [T.recess, T.recess]);
  assert.deepEqual(cornerInset(wall('east')), [T.recess, 0]);
  assert.deepEqual(cornerInset(wall('head-east')), [0, T.recess]);
  assert.deepEqual(cornerInset(wall('west')), [0, T.recess]);
});

test('the frame round the field: posts within each side, the fence\'s bays between them, the milky panes in four', () => {
  for (const w of T.walls.filter((x) => x.upper !== 'closed')) {
    const len = wallFrame(w.a, w.b).len, posts = framePosts(w), spans = frameSpans(w);
    for (const s of posts) assert.ok(s >= 0 && s + T.post <= len + 1e-9);
    for (const [s0, s1] of spans) {
      assert.ok(s1 - s0 > 5 && s1 - s0 < 8.5, `${w.id}: a bay of ${(s1 - s0).toFixed(2)} m`);
      assert.ok(!posts.some((p) => p + T.post > s0 + 1e-6 && p < s1 - 1e-6), `${w.id}: no post in a bay`);
    }
    assert.equal(spans.length, w.bays, `${w.id}: its bays`);
  }
});

test('the entrance and the name on the north front\'s west bay, the door onto the field in the head\'s wall', () => {
  const N = wall('north'), len = N.F.len;
  // (a on the north front is its east end: the entrance lies towards the west corner, as the photographs show)
  assert.ok(N.F.n[1] < -0.8);
  const bay = glazingBays(N).find(([b0, b1]) => T.entrance.s0 >= b0 && T.entrance.s1 <= b1);
  assert.ok(bay && bay[0] > 10, 'the entrance in the west bay, clear of the pier');
  assert.ok(T.name.s0 > T.entrance.s1 && T.name.s1 < len - T.recess - 0.3, 'the name beside the door, short of the corner');
  assert.ok(T.name.y1 < T.dip - T.floor - 2.0 && T.entrance.h < 3);
  const F = wallFrame(T.fieldWall.a, T.fieldWall.b);
  assert.ok(F.n[1] > 0.8, 'the head\'s wall faces the field (south)');
  assert.ok(Math.abs(T.fieldWall.door.s) + T.fieldWall.door.half < F.len / 2 - 1);
});

test('the spiral stairs stand outside the hall, clear of its piers, on the ground beside their walls', () => {
  for (const st of T.stairs) {
    const { x, z, F } = stairAt(st);
    const w = wall(st.wall);
    assert.ok(st.s - T.stair.r > 0.3 && st.s + T.stair.r < F.len, `${st.id}: along its wall`);
    assert.ok(st.out - T.stair.r > T.pier.out + 0.1, `${st.id}: its treads clear of the piers`);
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
      const px = x + Math.cos(a) * T.stair.r, pz = z + Math.sin(a) * T.stair.r;
      assert.equal(partAt(px, pz), null, `${st.id}: outside the hall`);
    }
    for (const s of w.piers) assert.ok(Math.abs(s - st.s) > T.stair.r + T.pier.top || st.out - T.stair.r > T.pier.out);
    assert.ok(T.parapet - groundHeight(x, z) > 5, `${st.id}: a climb of some metres`);
  }
  // the one before the south end's east corner, the other beside the west side near the head
  const se = stairAt(T.stairs[0]), we = stairAt(T.stairs[1]);
  assert.ok(se.z > -20 && se.x > -425, 'south-east');
  assert.ok(we.x < -425 && we.z < -55, 'west, near the head');
});

test('no mission door, teleport or shop sign of the game stands in the hall or on a stair', () => {
  const pts = [];
  for (const f of fs.readdirSync('js').filter((n) => /^(missions-data|city-config|shops-data)/.test(n))) {
    const src = fs.readFileSync(`js/${f}`, 'utf8');
    for (const m of src.matchAll(/x:\s*(-?\d+(?:\.\d+)?),\s*(?:y:\s*-?\d+(?:\.\d+)?,\s*)?z:\s*(-?\d+(?:\.\d+)?)/g)) pts.push([+m[1], +m[2], f]);
  }
  assert.ok(pts.length > 50, 'the places read');
  for (const [x, z, f] of pts) {
    assert.equal(partAt(x, z), null, `${f}: ${x} ${z} inside the hall`);
    for (const st of T.stairs) { const c = stairAt(st); assert.ok(Math.hypot(x - c.x, z - c.z) > T.stair.r + 0.5, `${f}: ${x} ${z} on a stair`); }
  }
});

test('the hall in Node: every vertex finite, six meshes, the outlines registered, the colliders; the phone\'s plain skins', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { buildTobelmuehle } = await import('../js/tobelmuehle.js');
  const { QUALITY } = await import('../js/quality.js');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  assert.deepEqual(SURVEYED_FOOTPRINTS.get(T.osm), groundOutlines());
  for (const simple of [false, true]) {
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildTobelmuehle(scene);
    QUALITY.simpleMaterials = was;
    assert.equal(group.userData.terrain, 'absolute');
    const names = group.children.map((m) => m.name).sort();
    assert.deepEqual(names, ['concrete', 'decal', 'field', 'glass', 'roof', 'trim'].map((n) => `Turnhalle Tobelmühle ${n}`));
    for (const m of group.children) {
      const p = m.geometry.attributes.position;
      assert.ok(p.count > 0);
      for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] >= T.base - 0.01 && p.array[i] < T.head.top + 1.5, `${m.name}: a height of ${p.array[i]}`);
      for (const k of ['uv', 'normal']) for (const v of m.geometry.attributes[k].array) assert.ok(Number.isFinite(v));
      if (simple) {
        const mat = m.material;
        assert.ok(!mat.roughnessNode && !mat.metalnessNode && !mat.normalNode && !mat.positionNode, `${m.name}: a plain skin on the phone`);
        if (m.name.endsWith('trim')) assert.ok(!mat.colorNode && !mat.emissiveNode && mat.vertexColors);
        if (m.name.endsWith('decal')) assert.ok(mat.transparent && mat.opacityNode && !mat.emissiveNode);
        if (m.name.endsWith('concrete')) assert.ok(!mat.colorNode && !mat.emissiveNode);
      }
    }
    // the glass carries the milky panes' flag
    assert.ok(group.children.find((m) => m.name.endsWith('glass')).geometry.attributes.aHalf);
    // the piers and the two stairs: boxes at world heights, standing on the ground, outside the registered outlines
    const piers = T.walls.reduce((n, w) => n + w.piers.length, 0);
    assert.equal(colliders.length, piers + T.stairs.length);
    for (const c of colliders) {
      for (const k of ['minX', 'maxX', 'minZ', 'maxZ', 'baseY', 'minY', 'maxY']) assert.ok(Number.isFinite(c[k]), k);
      assert.ok(c.maxY > c.baseY + 2.5);
      assert.ok(Math.abs(c.baseY - groundHeight(c.obb.cx, c.obb.cz)) < 1.5, 'standing on the ground');
      assert.equal(partAt(c.obb.cx, c.obb.cz), null);
    }
  }
});

test('the outlines registered: the survey\'s, turned either way, with the walls facing out', () => {
  for (const r of groundOutlines()) {
    const ring = outwardRing(r);
    for (let i = 0; i < ring.length; i++) {
      const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
      const [x, z] = onWall(F, F.len / 2, 0.2);
      assert.ok(!pointInRing(r, x, z));
    }
  }
});
