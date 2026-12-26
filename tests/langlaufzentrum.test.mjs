import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LANGLAUFZENTRUM, WALLS, BOARDS, FLOOR, TOP, SOFFIT, BASE, deckEdge, footprint, frameOf, onWall, openings, outwardRing, pointInRing, ringArea2,
  segDist, wallFrame
} from '../js/langlaufzentrum-data.js';
import { groundHeight } from '../js/terrain.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';

// (the house as its data have it; how it comes down onto the measured roof: tests/house-settle.test.mjs)
globalThis.HOUSES_AS_SURVEYED = true;

// (a stand-in canvas for the atlas)
const noop = () => {};
const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };

const ring = footprint();

test('the block: its outline, the walls facing their compass sides, the roof\'s slab out over every wall', () => {
  assert.ok(Math.abs(ringArea2(ring)) / 2 > 400 && Math.abs(ringArea2(ring)) / 2 < 520);
  const want = { west: [-1, 0], north: [0, -1], east: [1, 0], south: [0, 1] };
  for (const [wall, [wx, wz]] of Object.entries(want)) {
    const F = frameOf(wall);
    assert.ok(F.n[0] * wx + F.n[1] * wz > 0.9, `${wall}: facing its side`);
    assert.ok(!pointInRing(ring, ...onWall(F, F.len / 2, 0.2)) && pointInRing(ring, ...onWall(F, F.len / 2, -0.2)), `${wall}: facing out`);
  }
  // the long fronts 30 m, the ends 15 m
  assert.ok(Math.abs(frameOf('west').len - 30.1) < 0.2 && Math.abs(frameOf('north').len - 15) < 0.2);
  // every corner under the slab, 0.4–0.8 m in from its edge
  const eave = LANGLAUFZENTRUM.eave;
  for (const [x, z] of ring) {
    assert.ok(pointInRing(eave, x, z));
    const d = Math.min(...eave.map((p, i) => segDist(p, eave[(i + 1) % eave.length], x, z)));
    assert.ok(d > 0.3 && d < 0.9, `the eave ${d.toFixed(2)} m out`);
  }
  assert.ok(TOP - FLOOR > 11 && TOP - SOFFIT < 0.5 && BASE < FLOOR - 1);
});

test('the openings: inside their walls, not overlapping, over the ground; the canopies and boards clear of them', () => {
  for (const wall of Object.keys(WALLS)) {
    const F = frameOf(wall), ops = openings(wall);
    assert.ok(ops.length > 0);
    let hi = -Infinity;
    for (let s = 0; s <= F.len; s += 0.5) hi = Math.max(hi, groundHeight(...onWall(F, s, 0.5)));
    for (const o of ops) {
      assert.ok(o.s0 > 0.3 && o.s1 < F.len - 0.3 && o.s1 > o.s0 && o.y1 > o.y0, `${wall}: an opening inside its wall`);
      assert.ok(FLOOR + o.y1 < SOFFIT - 1.5, `${wall}: under the eave`);
      // (no pane cut by the ground: the panes start over the highest ground along their wall)
      if (!o.ground) assert.ok(FLOOR + o.y0 > hi + 0.05, `${wall}: a window at ${o.y0} over the ground at ${hi.toFixed(2)}`);
    }
    for (let i = 0; i < ops.length; i++) for (let j = i + 1; j < ops.length; j++) {
      const a = ops[i], b = ops[j];
      const apart = a.s1 + 0.25 < b.s0 || b.s1 + 0.25 < a.s0 || a.y1 + 0.25 < b.y0 || b.y1 + 0.25 < a.y0;
      assert.ok(apart, `${wall}: openings ${i} and ${j} overlap`);
    }
    for (const b of BOARDS.filter((x) => x.wall === wall)) {
      assert.ok(b.s0 > 0.3 && b.s1 < F.len - 0.3);
      for (const o of ops) assert.ok(b.s1 < o.s0 - 0.2 || o.s1 < b.s0 - 0.2 || b.y0 > o.y1 + 0.2 || o.y0 > b.y1 + 0.2, `${wall}: the board on an opening`);
    }
    for (const c of LANGLAUFZENTRUM.canopies.filter((x) => x.wall === wall)) {
      assert.ok(c.s0 >= 0 && c.s1 <= F.len + 0.01 && c.atEdge < c.atWall);
      for (const o of ops) {
        const under = o.s1 > c.s0 && o.s0 < c.s1;
        // (the openings under it stay below its slab, the windows over it above)
        if (under) assert.ok(o.y1 + 0.3 < c.atEdge - 0.22 || o.y0 > c.atWall + 0.5, `${wall}: an opening in the canopy`);
      }
      for (const s of c.brackets) {
        assert.ok(s >= c.s0 && s <= c.s1);
        for (const o of ops) if (o.y1 > c.atWall - 1.8 && o.y0 < c.atWall) assert.ok(s + 0.07 < o.s0 - 0.12 || s - 0.07 > o.s1 + 0.12, `${wall}: a bracket on an opening`);
      }
    }
  }
  // the west front: ten windows upstairs, the deck's door and glazed fronts under the canopy; three garage doors north
  assert.equal(openings('west').filter((o) => o.y0 > 6).length, 10);
  assert.equal(openings('north').filter((o) => o.kind === 'garage').length, 3);
  const west = LANGLAUFZENTRUM.canopies.find((c) => c.wall === 'west');
  for (const o of openings('west').filter((x) => x.kind === 'glazing' || x.kind === 'door')) assert.ok(o.s0 >= west.s0 && o.s1 <= west.s1);
});

test('the deck lies before the west front under the canopy, outside the block; the railing on its edge', () => {
  const D = LANGLAUFZENTRUM.deck.ring, F = frameOf('west'), c = LANGLAUFZENTRUM.canopies.find((x) => x.wall === 'west');
  assert.ok(Math.abs(ringArea2(D)) / 2 > 45 && Math.abs(ringArea2(D)) / 2 < 60);
  // its inner edge on the west wall, from where the canopy starts to the south corner
  for (const q of [D[1], D[2]]) assert.ok(segDist(WALLS.west.a, WALLS.west.b, ...q) < 0.1);
  assert.ok(Math.abs(Math.hypot(D[1][0] - WALLS.west.a[0], D[1][1] - WALLS.west.a[1]) - c.s0) < 0.1);
  for (const q of D) assert.ok(!pointInRing(ring, ...q) || segDist(WALLS.west.a, WALLS.west.b, ...q) < 0.1, 'a deck corner in the block');
  // the canopy covers it
  for (const s of [c.s0 + 1, (c.s0 + c.s1) / 2, c.s1 - 1]) assert.ok(pointInRing(D, ...onWall(F, s, 1.2)));
  assert.ok(c.out > 2.4);
  const E = deckEdge();
  assert.ok(E.n[0] < -0.9, 'the edge faces the trail field');
  for (const [r0, r1] of LANGLAUFZENTRUM.rails) {
    assert.ok(r0 > 0.5 && r1 < E.len - 0.5);
    assert.ok(pointInRing(D, ...onWall(E, (r0 + r1) / 2, -0.15)), 'the rail on the deck');
  }
  // the map's board stands before the front's north part, off the deck
  const M = LANGLAUFZENTRUM.mapBoard;
  for (const s of [M.s - M.w / 2, M.s + M.w / 2]) assert.ok(!pointInRing(D, ...onWall(F, s, M.out)) && !pointInRing(ring, ...onWall(F, s, M.out)));
});

test('the player\'s walls: one outline, a metre out of every wall lies outside it and clear of every wall', async () => {
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  await import('../js/langlaufzentrum.js');
  const outlines = SURVEYED_FOOTPRINTS.get(LANGLAUFZENTRUM.osm);
  assert.equal(outlines.length, 1);
  assert.ok(DAVOS_DATA.buildings.some((b) => b.id === LANGLAUFZENTRUM.osm));
  const r = outlines[0], o = outwardRing(r);
  for (let i = 0; i < o.length; i++) {
    const F = wallFrame(o[i], o[(i + 1) % o.length]);
    if (F.len < 2) continue;
    for (const t of [0.25, 0.5, 0.75]) {
      const [x, z] = onWall(F, F.len * t, 1);
      assert.ok(!pointInRing(r, x, z), `wall ${i}: a metre out lies outside`);
      for (let j = 0; j < o.length; j++) assert.ok(segDist(o[j], o[(j + 1) % o.length], x, z) > 0.48, `wall ${i}: a metre out is near wall ${j}`);
    }
  }
  // (the deck before the west front stays outside it: OpenStreetMap's outline took it in)
  const D = LANGLAUFZENTRUM.deck.ring, cx = D.reduce((t, q) => t + q[0], 0) / 4, cz = D.reduce((t, q) => t + q[1], 0) / 4;
  assert.ok(!pointInRing(r, cx, cz));
});

test('no mission\'s door, teleport or car park within reach of the building', async () => {
  const fs = await import('node:fs');
  const files = fs.readdirSync('js').filter((f) => /^missions-data|^city-config/.test(f));
  const near = [];
  for (const f of files) {
    const t = fs.readFileSync(`js/${f}`, 'utf8');
    for (const m of t.matchAll(/x:\s*(-?\d+(?:\.\d+)?),\s*(?:y:\s*-?[\d.]+,\s*)?z:\s*(-?\d+(?:\.\d+)?)/g)) {
      const x = +m[1], z = +m[2];
      if (pointInRing(ring, x, z) || Math.min(...ring.map((p, i) => segDist(p, ring[(i + 1) % 4], x, z))) < 3) near.push(`${f} ${x} ${z}`);
    }
  }
  assert.deepEqual(near, []);
  // the centre's own car park on the east (w1033525994) keeps 2 m off the east wall; nothing of the building's stands in it
  const { PARKING_DATA } = await import('../js/parking-data.js');
  const park = PARKING_DATA.find((p) => p.id === 'w1033525994'), pr = [];
  for (let i = 0; i < park.ring.length; i += 2) pr.push([park.ring[i], park.ring[i + 1]]);
  for (const [x, z] of pr) {
    assert.ok(!pointInRing(ring, x, z));
    assert.ok(Math.min(...ring.map((p, i) => segDist(p, ring[(i + 1) % 4], x, z))) > 2, `the car park at ${x}, ${z}`);
  }
  const THREE = await import('three/webgpu');
  const { buildLanglaufzentrum } = await import('../js/langlaufzentrum.js');
  const { group, colliders } = buildLanglaufzentrum(new THREE.Scene());
  for (const c of colliders) assert.ok(!pointInRing(pr, c.obb.cx, c.obb.cz));
  for (const m of group.children) {
    if (m.name.endsWith('roof')) continue; // (the eave over it, 11 m up)
    const p = m.geometry.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) assert.ok(!pointInRing(pr, p[i], p[i + 2]) || p[i + 1] > SOFFIT - 0.5, `${m.name}: a point in the car park`);
  }
});

test('the atlas: cells inside it, none overlapping; the boards keep the cells\' proportions', async () => {
  const { ATLAS } = await import('../js/langlaufzentrum.js');
  const cells = Object.values(ATLAS);
  for (const [x, y, w, h] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= 1024 && y + h <= 256);
  for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
    const [a, b] = [cells[i], cells[j]];
    assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1]);
  }
  for (const b of BOARDS) {
    const [, , w, h] = ATLAS[b.key];
    assert.ok(Math.abs((b.s1 - b.s0) / (b.y1 - b.y0) / (w / h) - 1) < 0.08, `${b.key}: its proportions`);
  }
});

const inObb = (c, x, y, z) => {
  if (y < c.baseY || y > c.maxY) return false;
  const { cx, cz, hx, hz, cs, sn } = c.obb, dx = x - cx, dz = z - cz;
  return Math.abs(dx * cs - dz * sn) <= hx && Math.abs(dx * sn + dz * cs) <= hz;
};

test('the building in Node: every vertex finite, every normal of unit length, five meshes, the colliders', async () => {
  const THREE = await import('three/webgpu');
  const { buildLanglaufzentrum } = await import('../js/langlaufzentrum.js');
  const scene = new THREE.Scene();
  const { group, colliders } = buildLanglaufzentrum(scene);
  assert.equal(group.userData.terrain, 'absolute');
  assert.deepEqual(group.children.map((m) => m.name).sort(),
    ['Langlaufzentrum decal', 'Langlaufzentrum glass', 'Langlaufzentrum roof', 'Langlaufzentrum trim', 'Langlaufzentrum walls']);
  for (const m of group.children) {
    const p = m.geometry.attributes.position, n = m.geometry.attributes.normal;
    assert.ok(p.count > 0);
    for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
    for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > BASE - 1 && p.array[i] < TOP + 0.2, `${m.name}: a height of ${p.array[i]}`);
    for (let i = 0; i < n.count; i++) assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 1e-3, `${m.name}: a normal of unit length`);
  }
  // the glass: one pane a window (the doors and garage doors have none)
  const panes = Object.keys(WALLS).flatMap(openings).filter((o) => o.kind === 'window' || o.kind === 'glazing').length;
  assert.ok(panes > 35);
  assert.equal(group.children.find((m) => m.name.endsWith('glass')).geometry.attributes.position.count, panes * 6);
  // colliders: the railing's two runs and the map's board; none inside the block, none on the door's way onto the deck
  assert.equal(colliders.length, 3);
  for (const c of colliders) {
    for (const k of ['minX', 'maxX', 'minZ', 'maxZ', 'baseY', 'maxY']) assert.ok(Number.isFinite(c[k]), k);
    assert.ok(c.maxY > c.baseY && c.obb.hx > 0 && c.obb.hz > 0);
    assert.ok(!pointInRing(ring, c.obb.cx, c.obb.cz));
  }
  const F = frameOf('west'), door = openings('west').find((o) => o.kind === 'door');
  for (let o = 0.3; o < 4; o += 0.2) {
    const [x, z] = onWall(F, (door.s0 + door.s1) / 2, o);
    for (const c of colliders) assert.ok(!inObb(c, x, groundHeight(x, z) + 0.5, z), `the way to the door blocked ${o.toFixed(1)} m out`);
  }
});

test('on the phone every material is a plain skin or the lettering', async () => {
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  const { QUALITY } = await import('../js/quality.js');
  const THREE = await import('three/webgpu');
  const marked = new Set();
  const saved = {};
  for (const k of Object.keys(SIMPLE_SKINS)) { const f = (saved[k] = SIMPLE_SKINS[k]); SIMPLE_SKINS[k] = (...a) => { const m = f(...a); marked.add(m); return m; }; }
  const was = QUALITY.simpleMaterials;
  QUALITY.simpleMaterials = true;
  try {
    const { buildLanglaufzentrum } = await import('../js/langlaufzentrum.js');
    const { group } = buildLanglaufzentrum(new THREE.Scene());
    assert.equal(group.children.length, 5);
    for (const m of group.children) {
      const mat = m.material, decal = mat.opacityNode && mat.transparent && !mat.emissiveNode;
      const procedural = mat.colorNode || mat.emissiveNode || mat.roughnessNode || mat.normalNode || mat.positionNode;
      assert.ok(marked.has(mat) || decal || !procedural, `${m.name}: a full shader on the phone`);
    }
  } finally {
    QUALITY.simpleMaterials = was;
    Object.assign(SIMPLE_SKINS, saved);
  }
});
