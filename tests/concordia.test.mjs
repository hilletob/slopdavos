import test from 'node:test';
import assert from 'node:assert/strict';
import { CONCORDIA, frontFrame, groundOutlines, onWall, outwardRing, part, partAt, pointInRing, ringArea2, roofRings, wallFrame, windowBand, windowsAlong } from '../js/concordia-data.js';
import { bioStops } from '../js/missions-data-rural.js';
import { groundHeight } from '../js/terrain.js';

const { storey: H, line: LINE, win: WIN } = CONCORDIA;
const onGrid = (y) => Math.abs((y - LINE) / H - Math.round((y - LINE) / H)) < 1e-9;
const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
/** Is a → b (or b → a) a wall of the part? */
const isWall = (p, a, b) => p.ring.some((q, i) => { const r = p.ring[(i + 1) % p.ring.length]; return (near(q, a) && near(r, b)) || (near(q, b) && near(r, a)); });
/** The distance from a point to a ring's walls */
function toWalls(ring, x, z) {
  let d = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
    d = Math.min(d, Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz));
  }
  return d;
}

test('the volumes: outlines of some size, the floors adding up to the surveyed heights', () => {
  for (const p of CONCORDIA.parts) {
    assert.ok(p.ring.length >= 4 && Math.abs(ringArea2(p.ring)) / 2 > 60, `${p.id}: an outline of some size`);
    assert.ok(p.top > CONCORDIA.base + 8);
  }
  assert.ok(part('main').top > part('south-wing').top && part('south-wing').top > part('north-wing').top);
  // the ground floor on the Promenade's level (y 3.4–3.9 before the west front), on the grid; the basement under it
  assert.ok(onGrid(CONCORDIA.ground) && onGrid(CONCORDIA.ground - H) && CONCORDIA.ground - H > 0);
  const F = frontFrame('west');
  for (let s = 0; s <= F.len; s += 2) { const g = groundHeight(...onWall(F, s, 1)); assert.ok(g < CONCORDIA.ground && g > CONCORDIA.ground - 1.2, `the Promenade at ${g}`); }
  // over it the first, second and top floors, the frieze up to the eaves
  assert.ok(Math.abs(CONCORDIA.ground + 4 * H - LINE) < 1e-9);
  assert.ok(part('main').top - LINE > 1.2 && part('main').top - LINE < 2);
  // the windows' band of each volume ends under its roof with room for the heads; on the main block at the frieze
  for (const p of CONCORDIA.parts) {
    const b = windowBand(p, -10);
    assert.ok(b.to <= p.top + 1e-9 && b.to - H + WIN.hi + 0.3 <= p.top + 1e-9, p.id);
    assert.ok(onGrid(b.from));
  }
  assert.ok(Math.abs(windowBand(part('main'), 3.9).to - LINE) < 1e-9);
  assert.ok(Math.abs(windowBand(part('main'), 3.9).from - CONCORDIA.ground) < 1e-9, 'the ground floor\'s windows over the Promenade');
  assert.ok(Math.abs(windowBand(part('main'), 0.3).from - (CONCORDIA.ground - H)) < 1e-9, 'the basement\'s towards the valley');
  assert.ok(Math.abs(windowBand(part('north-wing'), 3).to - (CONCORDIA.ground + H)) < 1e-9, 'the wing: one floor over the Promenade, a parapet');
  // no window cut by the ground: the lowest sill over the highest ground along the wall
  for (const g of [-0.5, 0.4, 1.7, 2.9, 3.9]) assert.ok(windowBand(part('main'), g).from + WIN.lo - 0.1 >= g + 0.25);
});

test('the walls face outwards: a step out of a wall leaves the outline', () => {
  for (const p of CONCORDIA.parts) {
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

test('the fronts: the west on the Promenade, the south with the balconies, both walls of the main block', () => {
  const main = part('main');
  for (const key of Object.keys(CONCORDIA.fronts)) assert.ok(isWall(main, CONCORDIA.fronts[key].a, CONCORDIA.fronts[key].b), key);
  const W = frontFrame('west'), S = frontFrame('south'), N = frontFrame('north');
  assert.ok(W.n[0] < -0.9, 'the west front faces west (the Promenade)');
  assert.ok(S.n[1] > 0.9, 'the south face faces south (bigger z)');
  assert.ok(N.n[1] < -0.9, 'the north front faces north');
  // a step out of each front leaves the hotel
  for (const F of [W, S]) assert.equal(partAt(...onWall(F, F.len / 2, 0.3)), null);
  assert.equal(partAt(...onWall(N, N.len / 2, 0.3)), part('north-wing'), 'the north front over the wing');
  // four windows to a floor on the west front, none on its middle; three on the south face
  assert.equal(windowsAlong(W.len, true).length, 4);
  assert.ok(windowsAlong(W.len, true).every((s) => Math.abs(s - W.len / 2) > 1));
  assert.equal(windowsAlong(S.len).length, 3);
});

/** Do the decal's stretch [s0, s1] × [y0, y1] and a window's surround (with its crest) on a wall of `len` overlap? */
function hitsWindow(len, even, s0, s1, y0, y1, band) {
  for (const s of windowsAlong(len, even)) {
    if (s1 < s - WIN.half - 0.22 || s0 > s + WIN.half + 0.22) continue;
    for (let f = band.from; f < band.to - 0.01; f += H) if (y1 > f + WIN.lo - 0.16 && y0 < f + WIN.hi + 0.34) return true;
  }
  return false;
}

test('the name, the door, the pilasters and the frieze lie on their walls, clear of the windows', () => {
  const main = part('main'), W = frontFrame('west'), band = windowBand(main, 3.9);
  const N = CONCORDIA.name;
  assert.ok(N.s0 >= 0 && N.s1 <= W.len && N.y1 < main.top);
  assert.ok(!hitsWindow(W.len, true, N.s0, N.s1, N.y0, N.y1, band), 'the name between the first and the second floor');
  assert.ok(N.y0 > CONCORDIA.ground + H && N.y1 < CONCORDIA.ground + 2 * H + WIN.lo);
  const E = CONCORDIA.entrance, s = W.len / 2 + E.s;
  assert.ok(!hitsWindow(W.len, true, s - E.w / 2, s + E.w / 2, CONCORDIA.ground, CONCORDIA.ground + E.h, band), 'the door between the windows');
  assert.ok(!hitsWindow(W.len, true, s - E.canopy.half, s + E.canopy.half, E.canopy.y, E.canopy.y + E.canopy.thick, band), 'the canopy over the door only');
  assert.ok(E.canopy.y > CONCORDIA.ground + E.h);
  const P = CONCORDIA.pilaster;
  for (const [key, end] of P.ends) {
    const F = frontFrame(key), s0 = end ? F.len - P.w : 0;
    assert.ok(!hitsWindow(F.len, key === 'west', s0, s0 + P.w, P.y0, P.y1, band), `${key}: a pilaster clear of the windows`);
  }
  assert.ok(onGrid(P.y0) && onGrid(P.y1));
  // the frieze over the top floor's windows, up to the eaves
  assert.ok(CONCORDIA.frieze.y0 >= band.to - H + WIN.hi + 0.34 && CONCORDIA.frieze.y0 < main.top - 1);
});

test('the balconies on the south face, at the floors, clear of the annex; the roof over them', () => {
  const Bc = CONCORDIA.balconies, S = frontFrame('south');
  assert.ok(Bc.from >= 0 && Bc.to <= S.len);
  for (const y of Bc.floors) assert.ok(onGrid(y) && y > CONCORDIA.ground && y < LINE);
  // their outer edge outside every volume (the annex begins east of them)
  for (let s = Bc.from + 0.2; s < Bc.to; s += 0.5) assert.equal(partAt(...onWall(S, s, Bc.out - 0.05)), null, `s ${s}`);
  // the eaves reach over the balconies and every wall
  const { eaves, top } = roofRings();
  for (let s = Bc.from; s <= Bc.to; s += 1) assert.ok(pointInRing(eaves, ...onWall(S, s, Bc.out + 0.1)));
  for (const q of part('main').ring) {
    assert.ok(pointInRing(eaves, q[0], q[1]));
    assert.ok(toWalls(eaves, q[0], q[1]) > 0.8, 'eaves at least 0.8 m out');
  }
  // the flat top inside the eaves, of some size; the roof's rise shallow
  assert.ok(top.every((q) => pointInRing(eaves, q[0], q[1])) && Math.abs(ringArea2(top)) / 2 > 60);
  const R = CONCORDIA.roof;
  assert.ok((R.top - R.eave - R.fascia) / R.inset < 0.35);
});

test('the bio-waste barrel before the hotel (js/missions-data-rural.js) stays reachable', () => {
  for (const seed of [1, 2, 3]) {
    const b = bioStops(seed).find((s) => s.name === 'Hotel Concordia');
    assert.ok(b);
    assert.equal(partAt(b.x, b.z), null, 'not inside the hotel');
    for (const ring of groundOutlines()) assert.ok(!pointInRing(ring, b.x, b.z) && toWalls(ring, b.x, b.z) > 2, 'clear of its walls');
    // the entrance's canopy and step stand well off it
    const W = frontFrame('west'), E = CONCORDIA.entrance, [ex, ez] = onWall(W, W.len / 2 + E.s, Math.max(E.step, E.canopy.out));
    assert.ok(Math.hypot(ex - b.x, ez - b.z) > 2);
  }
});

test('the building in Node: every vertex finite, five meshes, no colliders of its own, the outlines registered', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { SHOP_EXCLUSIONS } = await import('../js/shops.js');
  const { QUALITY } = await import('../js/quality.js');
  const { buildConcordia, ATLAS } = await import('../js/concordia.js');
  assert.deepEqual(SURVEYED_FOOTPRINTS.get(CONCORDIA.osm), groundOutlines());
  assert.ok(SHOP_EXCLUSIONS.has(CONCORDIA.osm));
  // the atlas' cells inside it and apart
  const cells = Object.values(ATLAS);
  for (const [x, y, w, h] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= 1024 && y + h <= 512);
  for (let i = 0; i < cells.length; i++) {
    for (let j = i + 1; j < cells.length; j++) {
      const [a, b] = [cells[i], cells[j]];
      assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1], `cells ${i} and ${j} apart`);
    }
  }
  for (const simple of [false, true]) {
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildConcordia(scene);
    assert.equal(colliders.length, 0);
    assert.equal(group.userData.terrain, 'absolute');
    const names = group.children.map((m) => m.name).sort();
    assert.deepEqual(names, ['Hotel Concordia decal', 'Hotel Concordia glass', 'Hotel Concordia plaster', 'Hotel Concordia roof', 'Hotel Concordia trim']);
    for (const m of group.children) {
      const p = m.geometry.attributes.position;
      assert.ok(p.count > 0);
      for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > CONCORDIA.base - 1 && p.array[i] < 23.5, `${m.name}: a height of ${p.array[i]}`);
      if (simple && m.name.endsWith('plaster')) assert.ok(m.material.userData !== undefined && !m.material.roughnessNode, 'the phone\'s plain skin');
    }
  }
  QUALITY.simpleMaterials = false;
});
