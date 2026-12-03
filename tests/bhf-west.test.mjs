import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BHF_WEST, doorSpot, footprint, garageFront, garageRing, onWall, outwardRing, part, partAt, pointInRing, ringArea2, towerFrame, towerRing, wallFrame, wallOver } from '../js/bhf-west-data.js';

const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
/** Is a → b a wall of the (outward) ring? */
const isWall = (ring, a, b) => ring.some((q, i) => near(q, a) && near(ring[(i + 1) % ring.length], b));
const area = (ring) => Math.abs(ringArea2(ring)) / 2;
/** Does a step out of every wall of some length leave the ring? */
function facesOut(ring) {
  const r = outwardRing(ring);
  let out = 0, walls = 0;
  for (let i = 0; i < r.length; i++) {
    const F = wallFrame(r[i], r[(i + 1) % r.length]);
    if (F.len < 1.5) continue;
    walls++;
    if (!pointInRing(ring, ...onWall(F, F.len / 2, 0.2))) out++;
  }
  return [out, walls];
}

test('the volumes: outlines of some size, the floors adding up to the surveyed roofs', () => {
  for (const p of BHF_WEST.parts) {
    assert.ok(p.ring.length >= 4 && area(p.ring) > 150, `${p.id}: an outline of some size`);
    assert.ok(p.top > BHF_WEST.base + 10, `${p.id}: its roof over the base`);
    // a parapet under the eave, the floors a whole number of storeys from the foot to the line
    assert.ok(p.top - p.line > 0.3 && p.top - p.line < 1.2, `${p.id}: the floors end under its roof`);
    const n = (p.line - p.foot) / BHF_WEST.storey;
    assert.ok(Math.abs(n - Math.round(n)) < 1e-9, `${p.id}: whole floors`);
  }
  const S = part('south'), N = part('north');
  // five floors over the Bahnhofstrasse (−4.0 to −4.8 along the lower part's east front), six over the lane on the north
  assert.equal(Math.round((S.line - S.foot) / BHF_WEST.storey), 5);
  assert.equal(Math.round((N.line - N.foot) / BHF_WEST.storey), 6);
  assert.ok(S.foot > -5 && S.foot < -4, 'the lower part\'s ground floor on the street');
  assert.ok(N.foot > -3.4 && N.foot < -2.4, 'the tall part\'s on the lane');
  // the stair's windows half a floor off the rooms': the two grids half a storey apart
  const off = (((N.line - S.line) / BHF_WEST.storey) % 1 + 1) % 1;
  assert.ok(Math.abs(off - 0.5) < 1e-9);
  assert.ok(N.top > S.top + 4);
  assert.ok(BHF_WEST.annex.top < S.top - 8 && BHF_WEST.annex.floor > BHF_WEST.base);
});

test('the walls face outwards: a step out of a wall leaves the outline', () => {
  for (const [id, ring] of [...BHF_WEST.parts.map((p) => [p.id, p.ring]), ['tower', towerRing()], ['annex', BHF_WEST.annex.ring], ['footprint', footprint()], ['garage', garageRing()]]) {
    const [out, walls] = facesOut(ring);
    assert.equal(out, walls, `${id}: ${out} of ${walls} walls face out`);
  }
  // the footprint, the tower and the garage wing already run as wallFrame wants them (outward)
  assert.ok(ringArea2(footprint()) < 0 && ringArea2(towerRing()) < 0 && ringArea2(garageRing()) < 0);
});

test('the tall part rises out of the lower one: its walls over the lower roof are found, its outside walls not', () => {
  const S = part('south'), N = outwardRing(part('north').ring);
  const walls = N.map((a, i) => [a, N[(i + 1) % N.length]]);
  const over = walls.filter(([a, b]) => wallOver(S, a, b));
  // the arm's walls (east, south, west) and the west wall over the strip stand over the lower part
  assert.ok(over.length >= 4, `${over.length} walls over the lower roof`);
  // the north-east face and the east face on the lane and the street stand on the ground
  const T = BHF_WEST.tower;
  for (const [a, b] of [[T.a, T.b], [[-702.3, 370.2], T.a]]) assert.ok(!wallOver(S, a, b), `${a} → ${b} on the ground`);
  // the lower part's outline is one simple ring (its roof triangulates): no two of its walls cross
  const R = S.ring, cross = (p, q, r, s) => {
    const d = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    return d(p, q, r) * d(p, q, s) < 0 && d(r, s, p) * d(r, s, q) < 0;
  };
  for (let i = 0; i < R.length; i++) for (let j = i + 2; j < R.length; j++) {
    if (i === 0 && j === R.length - 1) continue;
    assert.ok(!cross(R[i], R[(i + 1) % R.length], R[j], R[(j + 1) % R.length]), `walls ${i} and ${j} cross`);
  }
});

test('the stair tower stands a bay in from the street corner of the north-east face, the garage wing before it', () => {
  const T = BHF_WEST.tower, G = BHF_WEST.garage, F = towerFrame();
  // the tall part's wall, facing north-east (towards the lane); a the street end (east)
  assert.ok(F.n[0] > 0.4 && F.n[1] < -0.6, 'facing north-east');
  assert.ok(T.a[0] > T.b[0]);
  assert.ok(isWall(outwardRing(part('north').ring), T.a, T.b), 'a wall of the tall part');
  // a third of the face, a bay in from the corner, a storey over the roof
  assert.ok(T.s0 > 1.5 && T.s1 < F.len - 3 && Math.abs((T.s1 - T.s0) / F.len - 1 / 3) < 0.05);
  assert.ok(T.head > BHF_WEST.storey && T.head < 4.5);
  // the garage wing: before the face, wrapping the street corner, in the player's outline; the door's spot free
  const R = garageRing(), P = footprint(), d = doorSpot();
  assert.ok(G.s0 < 0 && G.s1 > T.s1 && G.s1 < F.len && G.depth > 3 && G.depth < 4.4, 'before the face, short of the footway (4.3 m out)');
  const [gx, gz] = onWall(F, (G.s0 + G.s1) / 2, G.depth / 2);
  assert.ok(pointInRing(P, gx, gz) && !partAt(gx, gz), 'the wing in the outline, outside the surveyed volumes');
  assert.ok(!pointInRing(P, d.x, d.z) && !partAt(d.x, d.z), 'the door\'s spot free');
  // the front: the bricks, the door and the roller door apart, within it
  const len = garageFront().len, hw = G.door.w / 2;
  assert.ok(G.bricks[0] > 0 && G.bricks[1] < G.house - hw - 0.3 && G.house + hw + 0.3 < G.roller[0] && G.roller[1] < len - 0.3);
  // (the house door under the tower)
  const [hx, hz] = onWall(garageFront(), G.house), along = (hx - T.a[0]) * F.u[0] + (hz - T.a[1]) * F.u[1];
  assert.ok(along > T.s0 && along < T.s1);
  // the wing keeps off the Bahnhofstrasse (its centre line, w30421167, from −675.6/347 to −682.3/362.2) and off the small
  // building north of it (w1530032377)
  const a = [-675.6, 347], b = [-682.3, 362.2], u = [(b[0] - a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1]), (b[1] - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1])];
  for (const [x, z] of R) assert.ok(Math.abs((x - a[0]) * u[1] - (z - a[1]) * u[0]) > 7, `${x}, ${z} off the street`);
  const W = [[-700, 343.2], [-696.7, 340.9], [-692.2, 347.1], [-695.4, 349.5]];
  for (const [x, z] of W) assert.ok(!pointInRing(R, x, z));
  for (const [x, z] of R) assert.ok(!pointInRing(W, x, z));
});

test('the player\'s outlines lie on the survey: OSM\'s footprints within a metre and a half', () => {
  // (OpenStreetMap's footprints, flat [x, z, …], as js/davos-geodata.js has them)
  const OSM = {
    [BHF_WEST.osm]: [-716.2, 364.4, -712.3, 358.1, -705.4, 352.6, -696, 359.7, -702.4, 370.6, -694.8, 374.8, -701.5, 386.6, -712.6, 379.3, -709.2, 373.1, -717.2, 366.1],
    [BHF_WEST.annexOsm]: [-726.5, 371.6, -717.3, 377.1, -717.1, 376.7, -713.3, 379, -715, 381.9, -709.6, 385.1, -712.2, 389.3, -721.9, 383.5, -726.3, 390.8, -734.9, 385.7]
  };
  const dSeg = (p, a, b) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
  };
  const geo = fs.readFileSync(new URL('../js/davos-geodata.js', import.meta.url), 'utf8');
  for (const [id, ring] of [[BHF_WEST.osm, footprint({ garage: false })], [BHF_WEST.annexOsm, BHF_WEST.annex.ring]]) {
    assert.ok(geo.includes(id), `${id} in the geodata`);
    assert.ok(area(ring) > 150);
    for (let i = 0; i < OSM[id].length; i += 2) {
      const p = [OSM[id][i], OSM[id][i + 1]], d = Math.min(...ring.map((a, k) => dSeg(p, a, ring[(k + 1) % ring.length])));
      assert.ok(d < 1.5, `${id}: OSM's corner ${p} ${d.toFixed(2)} m off`);
    }
  }
  // the annex meets the lower part's west and south walls (its east walls on them), and overlaps no other outline
  const S = part('south');
  const A = BHF_WEST.annex.ring;
  const cx = A.reduce((s, q) => s + q[0], 0) / A.length, cz = A.reduce((s, q) => s + q[1], 0) / A.length;
  assert.ok(pointInRing(A, cx, cz) && !pointInRing(S.ring, cx, cz) && !pointInRing(footprint(), cx, cz));
  const AR = outwardRing(A);
  for (let i = 0; i < AR.length; i++) {
    const F = wallFrame(AR[i], AR[(i + 1) % AR.length]);
    assert.ok(!pointInRing(footprint(), ...onWall(F, F.len / 2, -0.3)), `the annex's wall ${i}: its inside free of the block's outline`);
  }
  // the garage doors on the annex's south wall, facing its lane (south-west)
  const G = BHF_WEST.annex.garage, F = wallFrame(G.a, G.b);
  assert.ok(F.n[1] > 0.6, 'facing south');
  const ring = outwardRing(A);
  assert.ok(isWall(ring, G.a, G.b), 'a wall of the annex');
  for (const s of G.at) assert.ok(s - G.w / 2 > 0.3 && s + G.w / 2 < F.len - 0.3);
  assert.ok(G.at[1] - G.at[0] > G.w + 0.3, 'the doors apart');
});

test('no mission door stands on the building', async () => {
  const files = fs.readdirSync(new URL('../js/', import.meta.url)).filter((f) => /^missions-data.*\.js$/.test(f));
  const outlines = [footprint(), BHF_WEST.annex.ring];
  let doors = 0;
  for (const f of files) {
    const src = fs.readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
    for (const m of src.matchAll(/x:\s*(-?\d+(?:\.\d+)?),\s*z:\s*(-?\d+(?:\.\d+)?)/g)) {
      const x = +m[1], z = +m[2];
      doors++;
      for (const ring of outlines) assert.ok(!pointInRing(ring, x, z), `${f}: ${x}, ${z} inside the building`);
    }
  }
  assert.ok(doors > 0);
});

test('the building in Node: every vertex finite, five meshes, no colliders of its own, the outlines registered', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, {
    get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' ? () => ({ addColorStop: noop }) : k in t ? t[k] : noop),
    set: (t, k, v) => { t[k] = v; return true; }
  });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { QUALITY } = await import('../js/quality.js');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { buildBhfWest } = await import('../js/bhf-west.js');
  assert.ok(SURVEYED_FOOTPRINTS.get(BHF_WEST.osm)?.length === 1 && SURVEYED_FOOTPRINTS.get(BHF_WEST.annexOsm)?.length === 1);
  for (const simple of [false, true]) {
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildBhfWest(scene);
    QUALITY.simpleMaterials = was;
    assert.equal(colliders.length, 0);
    assert.equal(group.userData.terrain, 'absolute');
    const names = group.children.map((m) => m.name.replace('Bahnhofstrasse West ', '')).sort();
    assert.deepEqual(names, ['concrete', 'decal', 'plaster', 'roof', 'trim']);
    for (const m of group.children) {
      const p = m.geometry.attributes.position;
      assert.ok(p.count > 0 && p.count < 20000, `${m.name}: ${p.count} vertices`);
      for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] >= BHF_WEST.base - 0.01 && p.array[i] < 21.5, `${m.name}: a height of ${p.array[i]}`);
      if (m.name.endsWith('plaster')) assert.ok(m.geometry.attributes.aHalf, 'the walls carry aHalf');
      // the phone's profile: SIMPLE_SKINS' plain materials (no procedural nodes but theirs), the decal's texture
      if (simple && !m.name.endsWith('decal') && !m.name.endsWith('trim')) assert.ok(!m.material.roughnessNode && !m.material.normalNode, `${m.name}: a simple skin`);
    }
  }
});
