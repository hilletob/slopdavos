import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  BUENDA, atFront, fenceRuns, frontFrame, groundOutlines, onWall, outwardRing, pointInRing, ringArea2, roofY, stuebliRing, topAt, wallFrame, wallPart, wallTops
} from '../js/buenda-data.js';
import { groundHeight } from '../js/terrain.js';

const ring = BUENDA.ring;
const walls = () => ring.map((a, i) => { const b = ring[(i + 1) % ring.length]; const F = wallFrame(a, b); return { i, a, b, F, tops: wallTops(F, wallPart(a, b)) }; });
// OpenStreetMap's footprint of the hotel (w127034226, js/davos-geodata.js)
const OSM = [[1049.3, -1381.9], [1064.6, -1377.3], [1065.5, -1380.2], [1078.7, -1376.3], [1074, -1361], [1067.1, -1363.1], [1066.1, -1359.7], [1044.3, -1366.3],
  [1044.8, -1367.9], [1037.4, -1370.1], [1040.6, -1380.8], [1048.3, -1378.5]];
const inHouse = (x, z) => groundOutlines().some((r) => pointInRing(r, x, z));

test('the outline: of some size, running as wallFrame wants it from the south front, every wall facing out', () => {
  assert.ok(Math.abs(ringArea2(ring)) / 2 > 450, 'some 500 m²');
  assert.equal(outwardRing(ring), ring, 'the walls outwards as listed (js/buenda.js counts them from the front)');
  assert.deepEqual(ring[0], BUENDA.front.a);
  assert.deepEqual(ring[1], BUENDA.front.b);
  assert.ok(frontFrame().n[1] > 0.9, 'the front faces the meadow (south-south-west: bigger z)');
  for (const { i, F } of walls()) {
    if (F.len < 1) continue;
    const [x, z] = onWall(F, F.len / 2, 0.2), [xi, zi] = onWall(F, F.len / 2, -0.2);
    assert.ok(!pointInRing(ring, x, z) && pointInRing(ring, xi, zi), `wall ${i} faces out`);
  }
  // the annex's walls stand under the annex's roof, the rest under the main roof
  assert.deepEqual(walls().filter((w) => wallPart(w.a, w.b) === 'annex').map((w) => w.i), [4, 5, 6]);
});

test('the roofs as surveyed: the ridge, a roof over every wall with its overhang, the walls\' tops under it', () => {
  // the ridge runs north–south across the house at 10.59, over the front 7.7 m from its west corner
  const [rx, rz] = atFront(BUENDA.ridgeS, -6);
  assert.ok(Math.abs(roofY(rx, rz) - 10.59) < 0.05, `${roofY(rx, rz)}`);
  for (const { i, a, b, F, tops } of walls()) {
    const part = wallPart(a, b);
    for (const t of tops) assert.ok(t.y > 3.8 && t.y < 10.4, `wall ${i}: a top at ${t.y}`);
    // the eaves and verges stand out over the wall (except where the roof meets the main block's wall over the annex)
    if (F.len > 2 && i !== 6) assert.ok(roofY(...onWall(F, F.len / 2, 0.5), part) !== null, `wall ${i}: the roof overhangs it`);
  }
  // the gable over the front peaks at the ridge
  const front = walls()[0];
  assert.ok(Math.abs(topAt(front.tops, BUENDA.ridgeS) - (10.59 - BUENDA.roofT)) < 0.08);
});

test('the floors: the ground floor over the ground all round, three floors under the front\'s eaves', () => {
  const W = BUENDA.win;
  for (const { i, F } of walls()) {
    let hi = -Infinity;
    for (let s = 0; s <= F.len; s += 0.5) hi = Math.max(hi, groundHeight(...onWall(F, s, 0.5)));
    assert.ok(hi < BUENDA.floor - 0.3, `wall ${i}: the ground (${hi.toFixed(2)}) under the ground floor`);
    assert.ok(hi < BUENDA.floor + W.lo - 0.5, `wall ${i}: no pane cut by the ground`);
  }
  const front = walls()[0];
  const eaves = Math.min(topAt(front.tops, 0), topAt(front.tops, front.F.len));
  assert.ok(BUENDA.floor + 3 * BUENDA.storey <= eaves + 0.1, 'the ground, first and second floors under the gable\'s eaves');
  // the terrace a step under the ground floor, over the ground before the front
  assert.ok(BUENDA.deck.y < BUENDA.floor && BUENDA.floor - BUENDA.deck.y < 0.5);
  for (let s = 1; s < 18; s += 2) assert.ok(groundHeight(...atFront(s, 4)) < BUENDA.deck.y, `the deck over the ground at ${s}`);
});

test('the front: the panel up the gable\'s middle, the balconies, the name on a closed stretch, the awnings and the door', () => {
  const { F, tops } = walls()[0], S = BUENDA.storey, y2 = BUENDA.floor + 2 * S, y3 = BUENDA.floor + 3 * S;
  const p = BUENDA.panel;
  assert.ok(p.s0 > 0 && p.s1 < F.len && Math.abs((p.s0 + p.s1) / 2 - BUENDA.ridgeS) < 0.05, 'the panel on the ridge\'s line');
  assert.ok(topAt(tops, p.s0) > y3 + 1 && topAt(tops, p.s1) > y3 + 1, 'the rake over its second floor');
  assert.ok((p.s1 - p.s0) / 2 >= BUENDA.bay + BUENDA.win.half + 0.4, 'three windows on its second floor');
  for (const b of BUENDA.balconies) {
    assert.ok(b.s0 >= 0 && b.s1 <= F.len, 'a balcony within the front');
    assert.ok(topAt(tops, b.s0) > BUENDA.floor + b.floor * S + 1.2 && topAt(tops, b.s1) > BUENDA.floor + b.floor * S + 1.2, 'under the rake');
  }
  assert.ok(BUENDA.balconies[1].s0 < p.s0 && BUENDA.balconies[1].s1 > p.s1, 'the panel\'s balcony across it');
  // the name: on the second floor's plaster (closed on the front), beside the panel and its balcony, under the rake
  const n = BUENDA.name;
  assert.ok(n.y0 > y2 + 0.3 && n.y1 < y3 && n.s1 < F.len - 0.5 && n.s0 > BUENDA.balconies[1].s1 + 0.3);
  assert.ok(topAt(tops, n.s1) > n.y1 + 0.5);
  // the awnings under the long balcony's slab, clear of the door
  const A = BUENDA.awning, d = BUENDA.door;
  assert.ok(A.y0 < BUENDA.floor + S - 0.2 && A.y1 > BUENDA.deck.y + 2.1, 'under the slab, a head over the terrace');
  for (const [s0, s1] of BUENDA.awnings) assert.ok(s0 > 0 && s1 < d.s0 - 0.3);
  assert.ok(d.s1 < BUENDA.stuebli.s0 - 0.5 && d.s0 > BUENDA.balconies[0].s0, 'the door beside the Stübli');
});

test('the Bündastübli stands in the corner before the east wing, within OpenStreetMap\'s footprint', () => {
  const r = stuebliRing();
  assert.ok(Math.abs(ringArea2(r)) / 2 > 12);
  const cx = r.reduce((s, p) => s + p[0], 0) / r.length, cz = r.reduce((s, p) => s + p[1], 0) / r.length;
  assert.ok(!pointInRing(ring, cx, cz), 'outside the house');
  assert.ok(pointInRing(OSM, cx, cz), 'inside OSM\'s footprint');
  assert.ok(r.some((q) => Math.hypot(q[0] - ring[2][0], q[1] - ring[2][1]) < 0.01), 'against the east wing');
});

test('the terrace\'s fence and parasols stand free of the house; the missions\' doors stay reachable', () => {
  for (const [a, b] of fenceRuns()) {
    const F = wallFrame(a, b);
    for (let s = 0.1; s < F.len; s += 0.5) assert.ok(!inHouse(...onWall(F, s)), 'the fence outside the walls');
  }
  for (const [s, o] of BUENDA.parasols) assert.ok(!inHouse(...atFront(s, o)));
  // every door of a mission within 80 m: outside the walls and not behind the terrace's fence
  const doors = [];
  for (const f of fs.readdirSync('js').filter((n) => /^missions-data.*\.js$/.test(n))) {
    const src = fs.readFileSync(`js/${f}`, 'utf8');
    for (const m of src.matchAll(/door: \{ x: (-?[\d.]+), z: (-?[\d.]+)/g)) {
      const x = +m[1], z = +m[2];
      if (Math.hypot(x - 1057, z + 1372) < 80) doors.push([x, z, f]);
    }
  }
  const D = BUENDA.deck, F0 = frontFrame();
  for (const [x, z, f] of doors) {
    assert.ok(!inHouse(x, z), `${f}: a door inside the house`);
    const s = (x - F0.a[0]) * F0.u[0] + (z - F0.a[1]) * F0.u[1], o = (x - F0.a[0]) * F0.n[0] + (z - F0.a[1]) * F0.n[1];
    assert.ok(!(s > D.s0 - 1 && s < D.s1 + 1 && o > D.o0 && o < D.o1 + 1), `${f}: a door on the terrace`);
  }
});

test('the atlas\' cells lie apart within it', async () => {
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => null, style: {} }) };
  const { ATLAS } = await import('../js/buenda.js');
  const cells = Object.values(ATLAS);
  for (const [x, y, w, h] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= 1024 && y + h <= 256);
  for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
    const [a, b] = [cells[i], cells[j]];
    assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1], 'cells overlap');
  }
});

test('the building in Node: every vertex finite, six meshes, the walls facing out, the roofs up, the colliders', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { buildBuenda } = await import('../js/buenda.js');
  const { QUALITY } = await import('../js/quality.js');
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  for (const simple of [false, true]) {
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const made = new Set();
    const keep = {};
    for (const k of Object.keys(SIMPLE_SKINS)) { keep[k] = SIMPLE_SKINS[k]; SIMPLE_SKINS[k] = (...a) => { const m = keep[k](...a); made.add(m); return m; }; }
    let built;
    try { built = buildBuenda(new THREE.Scene()); } finally { Object.assign(SIMPLE_SKINS, keep); QUALITY.simpleMaterials = was; }
    const { group, colliders } = built;
    assert.equal(group.userData.terrain, 'absolute');
    const names = group.children.map((m) => m.name).sort();
    assert.deepEqual(names, ['Hotel Bünda decal', 'Hotel Bünda glass', 'Hotel Bünda plaster', 'Hotel Bünda roof', 'Hotel Bünda timber', 'Hotel Bünda trim']);
    for (const m of group.children) {
      const p = m.geometry.attributes.position;
      assert.ok(p.count > 0);
      for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > BUENDA.base - 1 && p.array[i] < 12.5, `${m.name}: a height of ${p.array[i]}`);
      // the phone: every material one of SIMPLE_SKINS' but the trim's vertex colours and the decal
      if (simple && !/trim|decal/.test(m.name)) assert.ok(made.has(m.material), `${m.name}: a simple skin on the phone`);
    }
    if (simple) continue;
    // the plaster's faces: walls, facing out of the outline
    const wall = group.children.find((m) => m.name === 'Hotel Bünda plaster').geometry;
    const P = wall.attributes.position.array, N = wall.attributes.normal.array;
    for (let t = 0; t < P.length; t += 9) {
      const cx = (P[t] + P[t + 3] + P[t + 6]) / 3, cz = (P[t + 2] + P[t + 5] + P[t + 8]) / 3;
      assert.ok(Math.abs(N[t + 1]) < 1e-6, 'a vertical face');
      assert.ok(!pointInRing(ring, cx + N[t] * 0.3, cz + N[t + 2] * 0.3) && pointInRing(ring, cx - N[t] * 0.3, cz - N[t + 2] * 0.3), 'facing out');
    }
    const roof = group.children.find((m) => m.name === 'Hotel Bünda roof').geometry.attributes.normal.array;
    for (let i = 1; i < roof.length; i += 3) assert.ok(roof[i] > 0.5, 'the roofs face up');
    assert.equal(colliders.length, fenceRuns().length + BUENDA.parasols.length);
    for (const c of colliders) {
      assert.ok([c.minX, c.maxX, c.minZ, c.maxZ, c.baseY, c.minY, c.maxY].every(Number.isFinite));
      assert.ok(c.maxY > c.baseY + 0.9 && c.obb.hz <= 0.1);
      assert.ok(!inHouse(c.obb.cx, c.obb.cz));
    }
  }
});
