import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FLUEELASTRASSE, floorAt, floorsTop, footprints, house, onWall, outwardRing, pointInRing, ringArea2, roofEdges, roofPlanes, roofY,
  sideWall, splitRing, stretch, wallFrame, wallTop, walls
} from '../js/flueelastrasse-data.js';
import { groundHeight } from '../js/terrain.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';

// (a stand-in canvas for the module's atlas)
const noop = () => {};
const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
const { WINDOW_STYLES, namePlace, buildFlueelastrasse } = await import('../js/flueelastrasse.js');

const H = FLUEELASTRASSE.houses;
// the distance of a point from a ring's edges
const distToRing = (ring, x, z) => {
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
    best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
  }
  return best;
};

test('the houses: outlines of some size, the floors under every roof, the eaves over the floors', () => {
  const ids = new Set();
  for (const h of H) {
    assert.ok(!ids.has(h.id)); ids.add(h.id);
    assert.ok(h.ring.length >= 4 && Math.abs(ringArea2(h.ring)) / 2 > 80, `${h.id}: an outline of some size`);
    assert.ok(h.exclude.length >= 1 && h.exclude.every((e) => e.r === 3));
    // (each survey batch it leaves out lies within its outline, or within the house's OSM outline for the new block)
    const osm = DAVOS_DATA.buildings.find((b) => b.id === h.osm);
    assert.ok(osm, `${h.id}: ${h.osm} is an OpenStreetMap building`);
    const osmRing = []; for (let i = 0; i < osm.ring.length; i += 2) osmRing.push([osm.ring[i], osm.ring[i + 1]]);
    for (const e of h.exclude) assert.ok(pointInRing(h.ring, e.x, e.z) || pointInRing(osmRing, e.x, e.z), `${h.id}: the batch at ${e.x}, ${e.z}`);
    // the floors stand on the ground's highest point along the walls, give or take a step, and end under the roof
    let lo = Infinity, hi = -Infinity;
    for (const F of walls(h)) for (let s = 0; s <= F.len; s += 0.5) { const y = groundHeight(...onWall(F, s, 0.5)); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    const sill = h.foot + WINDOW_STYLES[h.style].lo * h.storey / FLUEELASTRASSE.grid.storey;
    assert.ok(h.foot >= hi - 0.5 && h.foot < hi + 1.4 && sill > hi + 0.1, `${h.id}: the ground floor at ${h.foot}, the ground ${lo.toFixed(2)}–${hi.toFixed(2)}`);
    assert.ok(h.storey > 2.5 && h.storey < 3.2 && h.floors >= 3 && h.floors <= 5);
    for (const F of walls(h)) {
      const tops = wallTop(h, F);
      assert.ok(tops[0][0] === 0 && Math.abs(tops.at(-1)[0] - F.len) < 1e-3);
      for (const [, y] of tops) assert.ok(y >= floorsTop(h) - 1e-6, `${h.id}: the floors end under the roof (${y.toFixed(2)} ≥ ${floorsTop(h).toFixed(2)})`);
      if (h.roof.kind === 'flat') assert.ok(Math.min(...tops.map((t) => t[1])) - floorsTop(h) < 1.0, `${h.id}: no tall blind band under the roof`);
    }
  }
  // the six blocks of five floors (16–17 m over their lowest ground), the chalets' eaves at 15–17.5 m, the ridges at 19 m
  for (const id of ['a', 'b', 'c', 'd', 'e', 'f']) assert.ok(house(id).roof.top - house(id).foot > 14.0, id);
  assert.ok(Math.abs(roofY(house('g'), 1379.7, -1864) - 19.15) < 0.15);
  assert.ok(Math.abs(roofY(house('h'), 1407.4, -1862.6) - 19.1) < 0.15);
  // (fl-e's roof rises half a metre to the north)
  assert.ok(roofY(house('e'), 1210, -1850.5) > roofY(house('e'), 1210, -1837) + 0.4);
});

test('the walls face outwards; the eaves reach past them; the roof planes meet at the ridge over the gables', () => {
  for (const h of H) {
    const ring = outwardRing(h.ring);
    for (let i = 0; i < ring.length; i++) {
      const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
      if (F.len < 1) continue;
      const [x, z] = onWall(F, F.len / 2, 0.2);
      assert.ok(!pointInRing(h.ring, x, z), `${h.id}: wall ${i} faces out`);
      if (h.roof.ring) assert.ok(pointInRing(h.roof.ring, x, z), `${h.id}: the eaves over wall ${i}`);
    }
  }
  for (const id of ['g', 'h']) {
    const R = house(id).roof;
    assert.equal(roofPlanes(R.tris).length, 2, `${id}: two roof planes`);
    // the roof's outline closes round the walls
    const edges = roofEdges(R.tris);
    assert.ok(edges.length >= 4);
    for (const [x, z] of house(id).ring) assert.ok(R.tris.some(([p, q, r]) => pointInRing([[p[0], p[2]], [q[0], q[2]], [r[0], r[2]]], x, z) || distToRing([[p[0], p[2]], [q[0], q[2]], [r[0], r[2]]], x, z) < 0.05), `${id}: the roof over ${x}, ${z}`);
    // two gable walls, each with its peak at the ridge
    const gables = walls(house(id)).filter((F) => wallTop(house(id), F).length === 3);
    assert.ok(gables.length >= 2, `${id}: gables`);
    for (const F of gables) { const t = wallTop(house(id), F); assert.ok(t[1][1] > Math.max(t[0][1], t[2][1]) + 1.5); }
  }
});

test('the balconies, the gardens, the stairs and the doors lie on their walls, facing where the photographs show them', () => {
  const facing = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0], 'south-west': [-0.71, 0.71] };
  for (const h of H) {
    for (const b of h.balconies || []) {
      const F = sideWall(h, b.side, b.near);
      assert.ok(F, `${h.id}: a ${b.side} wall`);
      const d = facing[b.side];
      assert.ok(F.n[0] * d[0] + F.n[1] * d[1] > 0.64);
      const [s0, s1] = stretch(F, b);
      assert.ok(s0 >= 0 && s1 <= F.len && s1 - s0 > 2, `${h.id}: ${b.side} balconies within the wall`);
      for (const k of b.floors || [1]) {
        assert.ok(k >= 1 && k < h.floors, `${h.id}: a balcony on a floor over the ground`);
        // (head room under the lowest slab, the ground there)
        const [x, z] = onWall(F, (s0 + s1) / 2, b.out / 2);
        assert.ok(floorAt(h, k) - 0.2 - groundHeight(x, z) > 2.3, `${h.id}: head room under the ${b.side} balconies`);
      }
    }
    for (const key of ['door', 'stair']) if (h[key]) assert.ok(sideWall(h, h[key].side), `${h.id}: its ${key}'s wall`);
  }
  // the winter gardens at the clad house's north-west corner
  const b = house('b'), W = sideWall(b, b.gardens.side);
  assert.ok(Math.hypot(W.a[0] - 1160.0, W.a[1] - -1790.3) < 0.1, 'from the north-west corner');
  // the timber balconies of fl-d and fl-f on the jutting middle of their south fronts
  for (const id of ['d', 'f']) {
    const h = house(id), sp = h.balconies[0], F = sideWall(h, sp.side, sp.near);
    assert.ok(F.len > 8 && F.len < 9 && F.n[1] > 0.9, `${id}: the jutting middle`);
  }
});

test('the name of "Am Flüelabach" on the south front, between the windows\' rows', () => {
  const c = house('c'), N = namePlace(c);
  assert.ok(N.F.n[1] > 0.9, 'the south front');
  assert.ok(N.s0 > N.F.len / 2 && N.s1 < N.F.len - 0.3, 'its east side');
  const W = WINDOW_STYLES[c.style], k = c.storey / FLUEELASTRASSE.grid.storey;
  assert.ok(N.y0 >= floorAt(c, 1) + W.hi * k && N.y1 <= floorAt(c, 2) + W.lo * k && N.y1 - N.y0 > 0.5, 'in the band between the rows');
  // (and beside the loggias' balconies, not behind them)
  const bal = c.balconies[0], [b0, b1] = stretch(N.F, bal);
  assert.ok(N.s0 > b1 + 0.3 || N.s1 < b0 - 0.3);
  const [x, y, w, h] = FLUEELASTRASSE.atlas.cells.flueelabach, [W0, H0] = FLUEELASTRASSE.atlas.size;
  assert.ok(x >= 0 && y >= 0 && x + w <= W0 && y + h <= H0 && W0 * H0 <= 1024 * 512);
});

test('the player\'s walls: one set of outlines per OpenStreetMap building, a step out of every wall free of them', () => {
  const F = footprints();
  assert.deepEqual([...F.keys()].sort(), ['w117138597', 'w117138628', 'w117138672', 'w117138711', 'w127047359', 'w127047379', 'w127047387', 'w1420409722', 'w1527419589'].sort());
  // fl-h's wing parted between the house and its neighbour along OpenStreetMap's line: the parts add up to the wing
  const wing = house('h-wing'), [p, q] = splitRing(wing.ring, wing.split.east, wing.split.dir);
  assert.ok(Math.abs(Math.abs(ringArea2(p)) + Math.abs(ringArea2(q)) - Math.abs(ringArea2(wing.ring))) < 0.01);
  const neighbour = DAVOS_DATA.buildings.find((b) => b.id === 'w1527419589');
  const [nr] = F.get('w1527419589'), cx = nr.reduce((s, r) => s + r[0], 0) / nr.length, cz = nr.reduce((s, r) => s + r[1], 0) / nr.length;
  const nring = []; for (let i = 0; i < neighbour.ring.length; i += 2) nring.push([neighbour.ring[i], neighbour.ring[i + 1]]);
  assert.ok(pointInRing(nring, cx, cz), 'the neighbour\'s part within its OSM outline');
  const all = [...F.values()].flat();
  for (const [osm, rings] of F) for (const ring of rings) {
    const R = outwardRing(ring);
    for (let i = 0; i < R.length; i++) {
      const W = wallFrame(R[i], R[(i + 1) % R.length]);
      if (W.len < 2) continue;
      const [x, z] = onWall(W, W.len / 2, 1);
      // (a wall between two touching outlines: inside the other one)
      if (all.some((r) => r !== ring && pointInRing(r, x, z))) continue;
      assert.ok(!pointInRing(ring, x, z), `${osm}: a step out of wall ${i} is outside`);
      for (const r of all) assert.ok(distToRing(r, x, z) > 0.48, `${osm}: a step out of wall ${i} clear of the walls (${distToRing(r, x, z).toFixed(2)})`);
    }
  }
});

test('the street in Node: seven meshes, every vertex finite, unit normals, the steps\' colliders', async () => {
  const THREE = await import('three/webgpu');
  const { QUALITY } = await import('../js/quality.js');
  for (const simple of [false, true]) {
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildFlueelastrasse(scene);
    QUALITY.simpleMaterials = was;
    assert.equal(group.userData.terrain, 'absolute');
    const names = group.children.map((m) => m.name.replace('Flüelastrasse ', '')).sort();
    assert.deepEqual(names, ['decal', 'glass', 'roof', 'slate', 'tiles', 'trim', 'walls']);
    let tris = 0;
    for (const m of group.children) {
      const p = m.geometry.attributes.position, n = m.geometry.attributes.normal;
      assert.ok(p.count > 0);
      tris += p.count / 3;
      for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > -2 && p.array[i] < 22, `${m.name}: a height of ${p.array[i]}`);
      for (let i = 0; i < n.count; i++) assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 1e-3, `${m.name}: a unit normal`);
      // (the walls carry their colour and their windows' style; the trim its colours)
      if (m.name.endsWith('walls')) { assert.ok(m.geometry.attributes.color && m.geometry.attributes.aHalf); }
      if (m.name.endsWith('trim')) assert.ok(m.geometry.attributes.color);
      if (simple && !m.name.endsWith('decal') && !m.name.endsWith('trim')) assert.ok(!m.material.roughnessNode, `${m.name}: a plain skin on the phone`);
    }
    assert.ok(tris < 12000, `${tris} triangles`);
    for (const c of colliders) {
      assert.ok(Number.isFinite(c.baseY) && c.maxY > c.baseY && c.maxY - c.baseY < 1.5);
      assert.ok(Math.abs(c.obb.cs ** 2 + c.obb.sn ** 2 - 1) < 1e-6);
      // (standing before a wall, outside its house)
      assert.ok(!H.some((h) => pointInRing(h.ring, c.obb.cx, c.obb.cz)));
    }
  }
});
