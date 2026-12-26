import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FLUEELA_HOSPIZ as H, SLOPE, SOUTH_OUT, annexWalls, at, deckRing, groundOutline, groundOutlines, inHouse, northRoof, onWall, openingBox, outwardRing,
  pointInRing, railRuns, ringArea2, roofAt, roofPlanes, southRoof, toLocal, wallFrame, walls
} from '../js/flueela-hospiz-data.js';
import { groundHeight } from '../js/terrain.js';

// (the house as its data have it; how it comes down onto the measured roof: tests/house-settle.test.mjs)
globalThis.HOUSES_AS_SURVEYED = true;

const segDist = (x, z, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
};
const edgeDist = (ring, x, z) => Math.min(...ring.map((a, i) => segDist(x, z, a, ring[(i + 1) % ring.length])));
// the two blocks without the annex (whose wall on the lake stands before the south block's)
const BLOCKS = [[0, 0], [23.5, 0], [23.5, 13.6], [12.3, 13.6], [12.3, 20], [0, 20]].map((p) => at(...p));
const inBlocks = (x, z) => pointInRing(BLOCKS, x, z);

test('the volumes keep to the survey: its corners on the outline, the batches\' centres inside, the frame round-trips', () => {
  const ring = groundOutline();
  assert.ok(Math.abs(ringArea2(ring)) / 2 > 380 && Math.abs(ringArea2(ring)) / 2 < 480, 'two blocks and the annex');
  // swissBUILDINGS3D's corners (batch 0's eaves and walls, batch 2's flat roof)
  const survey = [[9146.4, 4741.2], [9154.0, 4750.8], [9148.8, 4754.9], [9156.1, 4763.4], [9145.3, 4772.0], [9130.7, 4753.6],
    [9135.4, 4766.2], [9138.6, 4763.6], [9144.8, 4771.4], [9141.6, 4773.9]];
  for (const [x, z] of survey) assert.ok(edgeDist(ring, x, z) < 0.5, `(${x}, ${z}) off the outline`);
  for (const e of H.exclude) assert.ok(inHouse(e.x, e.z) && e.r <= 3);
  // the kiosk across the road (w207590512) stays out
  assert.ok(!inHouse(9169, 4748) && edgeDist(ring, 9169, 4748) > 10);
  const [s, t] = toLocal(...at(7.3, -2.1));
  assert.ok(Math.abs(s - 7.3) < 1e-9 && Math.abs(t + 2.1) < 1e-9);
  // the front faces the south-south-east, the road side the east-north-east (bigger z is south)
  const W = Object.fromEntries(walls().map((w) => [w.id, w]));
  assert.ok(W.front.F.n[1] > 0.7 && W.front.F.n[0] > 0.5);
  assert.ok(W['road-north'].F.n[0] > 0.7 && W['road-north'].F.n[1] < -0.5);
  assert.ok(W['road-south'].F.n[0] > 0.7);
});

test('the player\'s walls: one outline, 1 m before every wall free, 0.6 m behind it inside', () => {
  const outlines = groundOutlines();
  assert.equal(outlines.length, 1);
  const ring = outwardRing(outlines[0]);
  let n = 0;
  for (let i = 0; i < ring.length; i++) {
    const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
    if (F.len < 2) continue;
    n++;
    const [x, z] = onWall(F, F.len / 2, 1);
    assert.ok(!pointInRing(ring, x, z) && edgeDist(ring, x, z) > 0.48, `the wall ${ring[i]}: blocked 1 m before it`);
    assert.ok(pointInRing(ring, ...onWall(F, F.len / 2, -0.6)), `the wall ${ring[i]}: not inside 0.6 m behind it`);
  }
  assert.ok(n >= 8);
  // no sliver: every wall of the ring at least 0.75 m
  for (let i = 0; i < ring.length; i++) assert.ok(wallFrame(ring[i], ring[(i + 1) % ring.length]).len > 0.75);
});

test('the walls face outwards and close up to the roof; the roof\'s planes meet at the valleys', () => {
  for (const w of walls()) {
    const F = w.F;
    assert.ok(!inBlocks(...onWall(F, F.len / 2, 0.3)) && inBlocks(...onWall(F, F.len / 2, -0.3)), `${w.id}: facing out`);
  }
  for (const w of annexWalls()) {
    const F = w.F;
    assert.ok(!inHouse(...onWall(F, F.len / 2, 0.3)) && inHouse(...onWall(F, F.len / 2, -0.3)), `${w.id}: facing out`);
  }
  for (const w of walls()) {
    for (const f of [0.02, 0.25, 0.5, 0.75, 0.98]) {
      const d = w.F.len * f, [s, t] = toLocal(...onWall(w.F, d, 0.05));
      const roof = roofAt(s, t);
      assert.ok(roof !== null && Math.abs(roof - H.roofT - w.top(d)) < 0.06, `${w.id} at ${d.toFixed(1)}: the wall's top ${w.top(d).toFixed(2)} under the roof ${roof}`);
    }
  }
  // the ridges at the survey's 837.3, the eaves at 834.2 over the walls, both blocks' eaves at one height at the valleys' tips
  assert.ok(Math.abs(northRoof(H.north.ridge) - 837.3) < 1e-9 && Math.abs(southRoof(H.south.ridge) - 837.3) < 1e-9);
  assert.ok(Math.abs(northRoof(H.north.s1) - H.eave) < 1e-9 && Math.abs(southRoof(H.south.t1) - H.eave) < 1e-9);
  assert.ok(Math.abs(northRoof(H.north.s1 + H.eaveOut) - southRoof(H.south.t1 + SOUTH_OUT)) < 1e-9);
  assert.ok(SOUTH_OUT > 0.8 && SOUTH_OUT < 1.2 && SLOPE.north < 0.6 && SLOPE.south < 0.6, 'a low pitch');
  // the planes cover the whole house with its eaves, and nothing far off it
  for (let s = -0.5; s <= 23.9; s += 0.7) for (let t = -0.5; t <= 20.3; t += 0.7) {
    const [x, z] = at(s, t);
    if (inHouse(x, z) && !pointInRing([[12.75, -4.1], [22.7, -4.1], [22.7, 0], [12.75, 0]].map((p) => at(...p)), x, z)) assert.ok(roofAt(s, t) !== null, `(${s}, ${t}) uncovered`);
  }
  assert.equal(roofAt(18, 18), null, 'the forecourt open to the sky');
  assert.equal(roofPlanes().planes.length, 5);
});

test('the openings lie on their walls, under the roof, apart from each other and the quoins; the names and rosettes free', () => {
  const W = Object.fromEntries(walls().map((w) => [w.id, w]));
  const corners = H.quoins;
  const nearC = (p) => corners.some((c) => Math.abs(c[0] - p[0]) < 0.01 && Math.abs(c[1] - p[1]) < 0.01);
  for (const [id, list] of Object.entries(H.openings)) {
    const w = W[id];
    assert.ok(w, id);
    const boxes = list.map(openingBox);
    for (const [d0, d1, y0, y1] of boxes) {
      assert.ok(d0 >= (nearC(w.a) ? 0.65 : 0.25) && d1 <= w.F.len - (nearC(w.b) ? 0.65 : 0.25), `${id}: ${d0.toFixed(2)}–${d1.toFixed(2)} off the wall or on the quoins`);
      assert.ok(y1 <= Math.min(w.top(d0), w.top(d1)) - 0.1, `${id}: ${d0.toFixed(2)} into the roof`);
      assert.ok(y0 >= H.floor - 1e-9);
    }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const [a, b] = [boxes[i], boxes[j]];
      assert.ok(a[1] <= b[0] || b[1] <= a[0] || a[3] <= b[2] || b[3] <= a[2], `${id}: openings ${i} and ${j} overlap`);
    }
    for (const n of H.names.filter((q) => q.wall === id)) {
      assert.ok(n.d - n.w / 2 > 0.7 && n.d + n.w / 2 < w.F.len - 0.7 && n.y1 < Math.min(w.top(n.d - n.w / 2), w.top(n.d + n.w / 2)));
      for (const b of boxes) assert.ok(b[1] <= n.d - n.w / 2 || b[0] >= n.d + n.w / 2 || b[3] <= n.y0 || b[2] >= n.y1, `${id}: the name on an opening`);
    }
  }
  // the windows over the annex clear its roof
  for (const o of H.openings['lake-south']) assert.ok(openingBox(o)[2] > H.annex.top + 0.2);
  // the front's name on the gable between the first floor and the lofts
  const n = H.names[0];
  assert.ok(n.wall === 'front' && n.y0 > H.rows[1].y1 + 0.3 && n.y1 < H.rows[2].y0 - 0.2 && Math.abs(n.d - H.south.ridge) < 0.5);
});

test('the terrace: its deck over the meadow, open to the forecourt, the railing round the rest; the winter road\'s end clear', async () => {
  const deck = deckRing();
  for (const [x, z] of deck) assert.ok(groundHeight(x, z) < H.floor - 0.03, 'the ground under the deck');
  for (let s = H.deck.s0 + 0.1; s < H.deck.s1; s += 0.5) for (let t = H.deck.t0 + 0.1; t < H.deck.t1; t += 0.5) {
    const [x, z] = at(s, t);
    if (pointInRing(deck, x, z)) { assert.ok(groundHeight(x, z) < H.floor - 0.03); assert.ok(!inHouse(x, z)); }
  }
  // its east end a step over the forecourt
  for (let s = H.south.s1; s <= H.deck.s1; s += 1) assert.ok(H.floor - groundHeight(...at(s, H.deck.t1 + 0.4)) < 0.45);
  // the meadow before its front lies a metre and more lower: the base and the railing there
  assert.ok(H.floor - groundHeight(...at(H.deck.s1 + 0.5, 0)) > 1.5);
  assert.equal(railRuns().length, 3);
  // the end of the winter road's climb (js/missions-data-winterroad.js FLUELA_TOP) and the road there stay clear
  const { FLUELA_TOP, FLUELA_ROAD } = await import('../js/missions-data-winterroad.js');
  const pts = FLUELA_TOP.pts, n = pts.length;
  const end = [pts[n - 2], pts[n - 1]];
  const ring = groundOutline();
  assert.ok(!inHouse(...end) && edgeDist(ring, ...end) > 3.5, `the goal ${end} by the house`);
  for (const [a, b] of railRuns()) assert.ok(segDist(...end, a, b) > FLUELA_ROAD.half + 3);
  for (const p of deck) assert.ok(Math.hypot(p[0] - end[0], p[1] - end[1]) > 15);
  // the last 120 m of the road's middle line stay 3 m off the walls
  let s = 0;
  for (let i = n - 2; i >= 2 && s < 120; i -= 2) {
    const a = [pts[i], pts[i + 1]], b = [pts[i - 2], pts[i - 1]];
    for (let f = 0; f <= 1; f += 0.05) {
      const x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f;
      assert.ok(!inHouse(x, z) && edgeDist(ring, x, z) > 3, `the road at (${x.toFixed(1)}, ${z.toFixed(1)})`);
    }
    s += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
});

const noop = () => {};
const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
async function build(simple) {
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { buildFlueelaHospiz } = await import('../js/flueela-hospiz.js');
  const { QUALITY } = await import('../js/quality.js');
  const was = QUALITY.simpleMaterials;
  QUALITY.simpleMaterials = simple;
  try { return buildFlueelaHospiz(new THREE.Scene()); } finally { QUALITY.simpleMaterials = was; }
}

test('the building in Node: seven meshes, every vertex finite, every normal a unit, the walls out, the roofs up, the colliders', async () => {
  const { group, colliders } = await build(false);
  assert.equal(group.userData.terrain, 'absolute');
  assert.deepEqual(group.children.map((m) => m.name.replace('Flüela Hospiz ', '')).sort(), ['decal', 'glass', 'plaster', 'roof', 'stone', 'timber', 'trim']);
  let tris = 0;
  for (const m of group.children) {
    const p = m.geometry.attributes.position.array, n = m.geometry.attributes.normal.array;
    assert.ok(p.length > 0);
    tris += p.length / 9;
    for (let i = 0; i < p.length; i++) assert.ok(Number.isFinite(p[i]), `${m.name}: a vertex`);
    for (let i = 1; i < p.length; i += 3) assert.ok(p[i] > H.base - 1.5 && p[i] < H.ridge + 2, `${m.name}: a height of ${p[i]}`);
    for (let i = 0; i < n.length; i += 3) assert.ok(Math.abs(Math.hypot(n[i], n[i + 1], n[i + 2]) - 1) < 1e-3, `${m.name}: a face without a normal`);
    for (const [x, , z] of [[p[0], p[1], p[2]]]) assert.ok(Math.hypot(x - 9145, z - 4758) < 40);
  }
  assert.ok(tris > 2000 && tris < 9000, `${tris} triangles`);
  // the plaster: vertical walls facing out of the house
  const P = group.children.find((m) => m.name.endsWith('plaster')).geometry.attributes.position.array;
  const N = group.children.find((m) => m.name.endsWith('plaster')).geometry.attributes.normal.array;
  for (let t = 0; t < P.length; t += 9) {
    const cx = (P[t] + P[t + 3] + P[t + 6]) / 3, cz = (P[t + 2] + P[t + 5] + P[t + 8]) / 3;
    assert.ok(Math.abs(N[t + 1]) < 1e-6, 'a vertical face');
    assert.ok(!inBlocks(cx + N[t] * 0.3, cz + N[t + 2] * 0.3) && inBlocks(cx - N[t] * 0.3, cz - N[t + 2] * 0.3), 'facing out');
  }
  const roof = group.children.find((m) => m.name.endsWith('roof')).geometry.attributes.normal.array;
  for (let i = 1; i < roof.length; i += 3) assert.ok(roof[i] > 0.85, 'the roofs face up');
  assert.equal(colliders.length, 3);
  for (const c of colliders) {
    assert.ok([c.minX, c.maxX, c.minZ, c.maxZ, c.baseY, c.minY, c.maxY].every(Number.isFinite));
    assert.ok(c.maxY > H.floor + 1 && c.baseY < H.floor - 1 && c.obb.hz <= 0.15);
    assert.ok(!inHouse(c.obb.cx, c.obb.cz));
  }
  // the deck is walked on at the floor's level
  const { surfaceHeight } = await import('../js/terrain.js');
  assert.ok(Math.abs(surfaceHeight(...at(25.5, 2)) - H.floor) < 0.01);
  assert.ok(Math.abs(surfaceHeight(...at(25.5, -5)) - H.floor) < 0.01);
});

test('on the phone every material is one of SIMPLE_SKINS\' or a decal or the vertex-coloured trim (as mobile-check.mjs counts them)', async () => {
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  const saved = { ...SIMPLE_SKINS };
  for (const k of Object.keys(saved)) SIMPLE_SKINS[k] = (...a) => { const m = saved[k](...a); m.userData.simpleSkin = k; return m; };
  try {
    const { group } = await build(true);
    assert.equal(group.children.length, 7);
    for (const { material: m, name } of group.children) {
      const decal = m.opacityNode && m.transparent && !m.emissiveNode && !m.roughnessNode && !m.normalNode;
      const procedural = m.colorNode || m.emissiveNode || m.roughnessNode || m.normalNode || m.positionNode;
      assert.ok(m.userData.simpleSkin || decal || !procedural, `${name}: a full shader on the phone`);
    }
  } finally { Object.assign(SIMPLE_SKINS, saved); }
});

test('the atlas\' cells do not overlap and fit the canvas', async () => {
  const { ATLAS } = await import('../js/flueela-hospiz.js');
  const cells = Object.values(ATLAS);
  for (const [x, y, w, h] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= 1024 && y + h <= 256);
  for (let i = 0; i < cells.length; i++) {
    for (let j = i + 1; j < cells.length; j++) {
      const [a, b] = [cells[i], cells[j]];
      assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1], `cells ${i} and ${j}`);
    }
  }
  // the name's cell as wide for its height as the names on the walls
  for (const n of H.names) assert.ok(Math.abs(n.w / (n.y1 - n.y0) - ATLAS.name[2] / ATLAS.name[3]) < 0.15);
});
