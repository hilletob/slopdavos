import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  AO_FOUNDATION as A, BAY, RIDGE, STOREY, WIN, across, distToRing, dormerSpots, floorLine, fromRidge, groundOutlines, onWall, outwardRing,
  pointInRing, ringArea2, roofOutlines, roofY, topAt, wallFrame, wallPieces, walls
} from '../js/ao-foundation-data.js';
import { groundHeight } from '../js/terrain.js';

// The surveyed walls' tops at the ring's corners (swissBUILDINGS3D, tile 11/1741/990, batch 2)
const SURVEY_TOPS = [-4.4, -12.3, -12.5, -6.4, -6.4, -17.4, -17.4, -7.0, -6.6, -17.4, -17.4, -4.5, -10.8, -10.4, -7.9, -6.9, -16.9, -16.8, -7.3, -6.7, -17.5, -17.5];

const groundOf = (F) => (s) => groundHeight(...onWall(F, s, 0.5));
function hiOf(F) {
  let hi = -Infinity;
  for (let s = 0; s <= F.len + 0.01; s += Math.max(0.5, F.len / Math.ceil(F.len / 1.5))) hi = Math.max(hi, groundHeight(...onWall(F, Math.min(s, F.len), 0.5)));
  return hi;
}

test('the outline: one ring of some size, turned as the walls want it, the ridge from corner to corner', () => {
  assert.equal(A.ring.length, SURVEY_TOPS.length);
  assert.ok(ringArea2(A.ring) < 0 && Math.abs(ringArea2(A.ring)) / 2 > 1200);
  assert.deepEqual(outwardRing(A.ring), A.ring, 'the ring needs no turning: wall i runs from ring[i] to ring[i + 1]');
  assert.ok(Math.abs(RIDGE.len - 87.6) < 0.3);
  assert.ok(RIDGE.n[0] < -0.8, 'the ridge\'s n points to the west plane');
  // every corner on its plane's side, the east ones east of the ridge
  A.ring.forEach(([x, z], i) => {
    if (i === A.ridge.n || i === A.ridge.s) assert.ok(Math.abs(across(x, z)) < 1e-9);
    else assert.equal(across(x, z) > 0, i > A.ridge.n, `corner ${i}`);
  });
});

test('the walls face outwards and their tops follow the surveyed ones', () => {
  for (const w of walls()) {
    if (w.F.len < 1.5) continue;
    const [x, z] = onWall(w.F, w.F.len / 2, 0.2);
    assert.ok(!pointInRing(A.ring, x, z), `wall ${w.i} faces out`);
    const [xi, zi] = onWall(w.F, w.F.len / 2, -0.2);
    assert.ok(pointInRing(A.ring, xi, zi));
  }
  A.ring.forEach(([x, z], i) => assert.ok(Math.abs(roofY(x, z) - SURVEY_TOPS[i]) < 0.75, `corner ${i}: ${roofY(x, z).toFixed(2)} for ${SURVEY_TOPS[i]}`));
  assert.equal(roofY(...A.ring[A.ridge.n]), A.ridge.y);
});

test('the roof: its two planes cover every wall with the overhang, the eaves under the walls\' tops', () => {
  const { east, west } = roofOutlines();
  for (const r of [east, west]) assert.ok(Math.abs(ringArea2(r)) / 2 > 500);
  for (const w of walls()) {
    for (const s of [0.1, w.F.len / 2, w.F.len - 0.1]) {
      const [x, z] = onWall(w.F, s, A.overhang * 0.6);
      assert.ok(pointInRing(east, x, z) || pointInRing(west, x, z), `wall ${w.i} at ${s.toFixed(1)}: under the eaves`);
      assert.ok(roofY(x, z) < topAt(w, s) + A.roofT, 'the eaves fall away from the wall');
    }
  }
  // (the planes meet on the ridge only: no point lies in both)
  for (const p of east) if (Math.abs(across(...p)) > 0.01) assert.ok(!pointInRing(west, ...p));
});

test('the walls\' pieces: each column closed from the base to its top, windows only where they fit', () => {
  let windows = 0;
  for (const w of walls()) {
    const P = wallPieces(w, hiOf(w.F), groundOf(w.F));
    for (const p of P) {
      assert.ok(p.s1 - p.s0 > 0.05 && p.s0 >= -1e-9 && p.s1 <= w.F.len + 1e-9, `wall ${w.i}: a piece along it`);
      assert.ok(p.y1a > p.y0 + 0.1 && p.y1b > p.y0 + 0.1, `wall ${w.i}: a piece of some height (no flat quad)`);
    }
    // the columns: from s 0 to the wall's end, each stacked from the base to the top
    const cols = new Map();
    for (const p of P) { const k = `${p.s0.toFixed(4)}`; if (!cols.has(k)) cols.set(k, []); cols.get(k).push(p); }
    let at = 0;
    for (const [, col] of [...cols].sort((a, b) => +a[0] - +b[0])) {
      const { s0, s1 } = col[0];
      assert.ok(Math.abs(s0 - at) < 1e-6, `wall ${w.i}: the columns meet at ${at}`);
      at = s1;
      col.sort((a, b) => a.y0 - b.y0);
      assert.equal(col[0].y0, A.base);
      for (let i = 1; i < col.length; i++) {
        assert.ok(Math.abs(col[i - 1].y1a - col[i - 1].y1b) < 1e-6, `wall ${w.i}: a level top under the next piece`);
        assert.ok(Math.abs(col[i].y0 - col[i - 1].y1a) < 1e-6, `wall ${w.i}: stacked without a gap`);
      }
      const last = col[col.length - 1];
      assert.ok(Math.abs(last.y1a - topAt(w, s0)) < 1e-6 && Math.abs(last.y1b - topAt(w, s1)) < 1e-6, `wall ${w.i}: up to the roof`);
    }
    assert.ok(Math.abs(at - w.F.len) < 1e-6);
    // a windowed piece: one bay wide on the bays' grid, its windows under the top, over the ground, out of the clear stretches
    for (const p of P.filter((q) => q.windows)) {
      windows++;
      assert.ok(Math.abs(p.s1 - p.s0 - BAY) < 1e-6);
      const k = (p.s0 + BAY / 2 - w.F.len / 2) / BAY;
      assert.ok(Math.abs(k - Math.round(k)) < 1e-6, 'a bay of the grid from the wall\'s middle');
      for (let f = 0; f <= A.maxFloor + 3; f++) {
        const lo = floorLine(f) + WIN.lo, hi = floorLine(f) + WIN.hi;
        if (hi <= p.y0 || lo >= Math.max(p.y1a, p.y1b)) continue;
        assert.ok(lo >= p.y0 - 1e-6 && hi <= p.y1a + 1e-6, `wall ${w.i}: a whole window in its piece`);
        assert.ok(f <= A.maxFloor);
        assert.ok(hi + 0.3 <= Math.min(topAt(w, p.s0), topAt(w, p.s1)), `wall ${w.i}: under the roof`);
        for (const s of [p.s0, (p.s0 + p.s1) / 2, p.s1]) assert.ok(lo > groundOf(w.F)(s) + 0.25, `wall ${w.i}: over the ground`);
        for (const c of A.clear.filter((c) => c.wall === w.i)) assert.ok(!(c.floors.includes(f) && p.s1 > c.from && p.s0 < c.to), `wall ${w.i}: a clear stretch`);
      }
    }
    // the towers' walls: glass, no windows
    if (A.glazed.includes(w.i)) assert.ok(P.some((p) => p.skin === 'glass') && !P.some((p) => p.windows));
  }
  assert.ok(windows > 250, `${windows} windows`);
  // the meadow's side shows its ground floor's windows, the road's side does not
  const gf = (i) => wallPieces(walls()[i], hiOf(walls()[i].F), groundOf(walls()[i].F)).some((p) => p.windows && p.skin === 'plaster');
  assert.ok(gf(15) && gf(19) && gf(21));
  assert.ok(!gf(6) && !gf(8));
});

test('"AO" on the north gable\'s west face, beside the top row of windows; the entrance on the south corner', () => {
  const L = A.lettering, w = walls()[L.wall];
  assert.ok(w.F.n[1] < -0.9, 'the north gable\'s face looks north-north-west');
  assert.ok(L.from > 0.3 && L.to < w.F.len - 1 && L.y1 < topAt(w, L.to) - 0.5);
  assert.ok(Math.abs((L.y0 + L.y1) / 2 - (floorLine(3) + (WIN.lo + WIN.hi) / 2)) < 0.3, 'at the top row\'s height');
  const P = wallPieces(w, hiOf(w.F), groundOf(w.F));
  for (const p of P.filter((q) => q.windows && q.s1 > L.from && q.s0 < L.to)) assert.ok(p.y1a <= L.y0 - 0.2 || p.y0 >= L.y1, 'no window under the letters');
  const E = A.entrance, F = walls()[E.wall].F;
  assert.ok(F.n[1] > 0.9, 'the entrance faces south');
  assert.ok(E.door[1] < E.oriel.to && E.door[0] > E.oriel.from && E.oriel.to < F.len);
  for (const s of E.posts) assert.ok(s >= E.oriel.from && s <= E.oriel.to);
  assert.ok(E.oriel.y0 > floorLine(1) && E.oriel.y1 < topAt(walls()[E.wall], E.oriel.to) - 0.5);
});

test('the dormers and chimneys stand on the roof, well inside the outline', () => {
  const D = dormerSpots();
  assert.ok(D.length >= 12);
  assert.ok(D.some((d) => d.side === 'east') && D.some((d) => d.side === 'west'));
  for (const d of D) {
    const p = fromRidge(d.t, d.d);
    assert.ok(pointInRing(A.ring, ...p) && distToRing(A.ring, ...p) > A.dormers.margin);
    assert.ok(roofY(...p) + A.dormers.h < A.ridge.y);
  }
  for (const [t, d] of A.chimneys) {
    const p = fromRidge(t, d);
    assert.ok(pointInRing(A.ring, ...p) && distToRing(A.ring, ...p) > 1.5, `the chimney at ${t}`);
  }
});

test('the player\'s walls: one outline at the ground, a step before every wall free of it', () => {
  const rings = groundOutlines();
  assert.equal(rings.length, 1);
  const ring = rings[0];
  for (let i = 0; i < ring.length; i++) {
    const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
    assert.ok(F.len >= 1.5, `wall ${i}: no sliver`);
    if (F.len < 2) continue;
    const [x, z] = onWall(F, F.len / 2, 1);
    assert.ok(!pointInRing(ring, x, z) && distToRing(ring, x, z) > 0.48, `wall ${i}: 1 m before it is free`);
  }
});

test('no mission\'s spot lies in the building or within reach of its walls', () => {
  for (const f of fs.readdirSync(new URL('../js/', import.meta.url)).filter((f) => /^missions.*\.js$/.test(f))) {
    const src = fs.readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
    for (const m of src.matchAll(/x:\s*(-?\d+(?:\.\d+)?),\s*(?:y:\s*-?\d+(?:\.\d+)?,\s*)?z:\s*(-?\d+(?:\.\d+)?)/g)) {
      const x = +m[1], z = +m[2];
      assert.ok(!pointInRing(A.ring, x, z) && distToRing(A.ring, x, z) > 2, `${f}: a spot at ${x}, ${z}`);
    }
  }
});

async function build(simple) {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { QUALITY } = await import('../js/quality.js');
  const was = QUALITY.simpleMaterials;
  QUALITY.simpleMaterials = simple;
  try {
    const { buildAoFoundation } = await import('../js/ao-foundation.js');
    return buildAoFoundation(new THREE.Scene());
  } finally { QUALITY.simpleMaterials = was; }
}

test('the building in Node: six meshes, every vertex finite, every normal of unit length, the heights within the survey\'s', async () => {
  const { group, colliders } = await build(false);
  assert.equal(group.userData.terrain, 'absolute');
  assert.deepEqual(group.children.map((m) => m.name).sort(),
    ['AO Foundation decal', 'AO Foundation glass', 'AO Foundation plaster', 'AO Foundation roof', 'AO Foundation timber', 'AO Foundation trim']);
  for (const m of group.children) {
    const p = m.geometry.attributes.position, n = m.geometry.attributes.normal;
    assert.ok(p.count > 0);
    for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
    for (let i = 0; i < n.count; i++) assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 1e-4, `${m.name}: a normal of unit length (vertex ${i})`);
    for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] >= A.base - 0.01 && p.array[i] <= A.ridge.y + A.chimney.over + 0.2, `${m.name}: a height of ${p.array[i]}`);
  }
  // the walls carry the windows' half lengths; the uv's v on the floors' grid (40 storeys up at the ground floor's foot)
  const timber = group.children.find((m) => m.name === 'AO Foundation timber');
  assert.ok(timber.geometry.attributes.aHalf);
  assert.ok(STOREY === 3);
  // the colliders: the entrance's two posts, thin boxes at absolute heights
  assert.equal(colliders.length, A.entrance.posts.length);
  for (const c of colliders) {
    for (const k of ['minX', 'maxX', 'minZ', 'maxZ', 'baseY', 'minY', 'maxY']) assert.ok(Number.isFinite(c[k]), k);
    assert.ok(c.maxY > c.baseY + 2 && c.obb.hx < 0.2 && c.obb.hz < 0.2);
    assert.ok(!pointInRing(A.ring, c.obb.cx, c.obb.cz), 'a post stands before the wall');
  }
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  assert.deepEqual(SURVEYED_FOOTPRINTS.get(A.osm), groundOutlines());
});

test('on the phone: only SIMPLE_SKINS, the trim\'s vertex colours and the decal', async () => {
  // (SIMPLE_SKINS' materials marked as they are made, as .claude/skills/gebaeude-nach-foto/scripts/mobile-check.mjs does)
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  const saved = { ...SIMPLE_SKINS };
  for (const k of Object.keys(saved)) SIMPLE_SKINS[k] = (...a) => { const m = saved[k](...a); m.userData.simpleSkin = k; return m; };
  try {
    const { group } = await build(true);
    assert.equal(group.children.length, 6);
    for (const m of group.children) {
      const mat = m.material;
      const decal = mat.opacityNode && mat.transparent && !mat.emissiveNode && !mat.roughnessNode;
      const plain = !mat.colorNode && !mat.emissiveNode && !mat.roughnessNode && !mat.normalNode && !mat.positionNode;
      assert.ok(mat.userData.simpleSkin || (m.name === 'AO Foundation decal' && decal) || (m.name === 'AO Foundation trim' && plain && mat.vertexColors), `${m.name}: a phone's material`);
    }
  } finally { Object.assign(SIMPLE_SKINS, saved); }
});
