import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HOEHENWEG, DECK, FLOOR, deckRing, inBox, insideBy, onWall, outFrame, outwardRing, partById, pointInRing, restaurantOutline, ringArea2,
  segDist, tablePlaces, wallFrame
} from '../js/hoehenweg-data.js';
import { BERGBAHNEN } from '../js/bergbahnen-data.js';
import { funicularTrack } from '../js/funicular-track.js';
import { DEPOTS } from '../js/vehicle-depots.js';

// (a stand-in canvas for the atlas)
const noop = () => {};
const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };

const SECTIONS = ['Parsennbahn|2200', 'Parsennbahn|1160'];
const track = (id) => funicularTrack(BERGBAHNEN.funiculars.find((f) => f.id === id))[0];
/** The tracks' points at the station (within 70 m of it) */
const nearTrack = () => SECTIONS.flatMap((id) => track(id).filter((q) => Math.hypot(q.x + 525, q.z + 2625) < 70));

test('the volumes: outlines of some size, the walls facing out, the roofs over the ground', () => {
  for (const p of HOEHENWEG.parts) {
    assert.ok(p.ring.length >= 3 && Math.abs(ringArea2(p.ring)) / 2 > 5, `${p.id}: an outline of some size`);
    const ring = outwardRing(p.ring);
    let out = 0, walls = 0;
    for (let i = 0; i < ring.length; i++) {
      const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
      if (F.len < 2) continue;
      walls++;
      if (!pointInRing(p.ring, ...onWall(F, F.len / 2, 0.2))) out++;
    }
    assert.equal(out, walls, `${p.id}: ${out} of ${walls} walls face out`);
    for (const q of p.ring) assert.ok((q.length > 2 ? q[2] : p.top) > 654, `${p.id}: a roof over the ground`);
  }
  // the restaurant one storey over the deck, its floor five steps up
  assert.ok(partById('restaurant').top - DECK > 4 && FLOOR - DECK > 0.7 && FLOOR - DECK < 1.0);
  assert.equal(partById('deck').top, DECK);
});

test('the halls: one for each section and the lower one\'s mouth; nothing of the building stands in them', async () => {
  const THREE = await import('three/webgpu');
  const { HALLS, HALL_BOXES, buildHoehenweg } = await import('../js/hoehenweg.js');
  assert.deepEqual(HALLS.map((h) => h.line), [SECTIONS[0], SECTIONS[0], SECTIONS[1]]);
  const lower = HALLS.find((h) => h.line === SECTIONS[0] && !h.mouth), upper = HALLS.find((h) => h.line === SECTIONS[1]);
  // (the lower section comes in from the south and ends in the station; the upper one starts there and leaves north)
  assert.ok(lower.open0 && !lower.open1 && !upper.open0 && upper.open1);
  assert.ok(HALL_BOXES.length > 20);
  const scene = new THREE.Scene();
  const { group } = buildHoehenweg(scene);
  let samples = 0;
  for (const m of group.children) {
    const p = m.geometry.attributes.position.array;
    for (let i = 0; i < p.length; i += 9) {
      const A = [p[i], p[i + 1], p[i + 2]], B = [p[i + 3], p[i + 4], p[i + 5]], Cc = [p[i + 6], p[i + 7], p[i + 8]];
      // (points over each triangle: its corners, and a grid over it)
      for (let u = 0; u <= 6; u++) for (let v = 0; u + v <= 6; v++) {
        const w = 6 - u - v, q = [0, 1, 2].map((k) => (A[k] * u + B[k] * v + Cc[k] * w) / 6);
        samples++;
        for (const b of HALL_BOXES) assert.ok(!inBox(b, q[0], q[1], q[2], 0.1), `${m.name}: a point at ${q.map((v) => v.toFixed(1))} in the hall`);
      }
    }
  }
  assert.ok(samples > 10000);
});

test('the building in Node: every vertex finite, every normal of unit length, eight meshes', async () => {
  const THREE = await import('three/webgpu');
  const { buildHoehenweg } = await import('../js/hoehenweg.js');
  const scene = new THREE.Scene();
  const { group, colliders } = buildHoehenweg(scene);
  assert.equal(group.userData.terrain, 'absolute');
  assert.deepEqual(group.children.map((m) => m.name).sort(), ['Höhenweg decal', 'Höhenweg deck', 'Höhenweg flag', 'Höhenweg glass', 'Höhenweg roof', 'Höhenweg roofLight', 'Höhenweg trim', 'Höhenweg walls']);
  for (const m of group.children) {
    const p = m.geometry.attributes.position, n = m.geometry.attributes.normal;
    assert.ok(p.count > 0);
    for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
    for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > 630 && p.array[i] < 702, `${m.name}: a height of ${p.array[i]}`);
    for (let i = 0; i < n.count; i++) assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 1e-3, `${m.name}: a normal of unit length`);
  }
  assert.ok(colliders.length > 20);
  for (const c of colliders) {
    for (const k of ['minX', 'maxX', 'minZ', 'maxZ', 'baseY', 'maxY']) assert.ok(Number.isFinite(c[k]), k);
    assert.ok(c.maxY > c.baseY && c.obb && c.obb.hx > 0 && c.obb.hz > 0);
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
    const { buildHoehenweg } = await import('../js/hoehenweg.js');
    const scene = new THREE.Scene();
    const { group } = buildHoehenweg(scene);
    assert.deepEqual(group.children.map((m) => m.name).sort(),
      ['Höhenweg concrete', 'Höhenweg dark', 'Höhenweg decal', 'Höhenweg deck', 'Höhenweg flag', 'Höhenweg glass', 'Höhenweg plaster', 'Höhenweg roof', 'Höhenweg roofLight', 'Höhenweg timber', 'Höhenweg trim']);
    for (const m of group.children) {
      const mat = m.material, decal = mat.opacityNode && mat.transparent && !mat.emissiveNode;
      const procedural = mat.colorNode || mat.emissiveNode || mat.roughnessNode || mat.normalNode || mat.positionNode;
      assert.ok(marked.has(mat) || decal || m.name.endsWith(' flag') || !procedural, `${m.name}: a full shader on the phone`);
    }
  } finally {
    QUALITY.simpleMaterials = was;
    Object.assign(SIMPLE_SKINS, saved);
  }
});

test("the funicular's way stays free: no collider and no wall of the player's in the cars' clearance", async () => {
  const { HALLS, buildHoehenweg } = await import('../js/hoehenweg.js');
  const THREE = await import('three/webgpu');
  const { colliders } = buildHoehenweg(new THREE.Scene());
  const inObb = (c, x, y, z) => {
    if (y < c.baseY || y > c.maxY) return false;
    const { cx, cz, hx, hz, cs, sn } = c.obb, dx = x - cx, dz = z - cz;
    return Math.abs(dx * cs - dz * sn) <= hx && Math.abs(dx * sn + dz * cs) <= hz;
  };
  let checked = 0;
  assert.equal(HALLS.length, 3);
  // (the real track near the station, not the hall's run on past its end: the cars stop 0.3 m short of it)
  for (const id of SECTIONS) {
    const P = track(id).filter((q) => Math.hypot(q.x + 525, q.z + 2625) < 70);
    for (let i = 1; i < P.length; i++) {
      const A = P[i - 1], B = P[i], L = Math.hypot(B.x - A.x, B.z - A.z), ux = (B.x - A.x) / L, uz = (B.z - A.z) / L;
      for (let t = 0; t <= 1; t += 0.25) {
        const x = A.x + (B.x - A.x) * t, y = A.y + (B.y - A.y) * t, z = A.z + (B.z - A.z) * t;
        // (a car: 1.6 m each side of the track, from the rails to 4.2 m over them)
        for (const side of [-1.6, -0.8, 0, 0.8, 1.6]) for (const up of [0.3, 2, 4.2]) {
          checked++;
          const px = x - uz * side, pz = z + ux * side;
          for (const c of colliders) assert.ok(!inObb(c, px, y + up, pz), `a collider on the ${id} track at ${px.toFixed(1)}, ${pz.toFixed(1)}`);
        }
      }
    }
  }
  assert.ok(checked > 500);
  // the restaurant's outline (js/buildings.js raises the player's walls on it) keeps 2.5 m off both tracks
  const ring = restaurantOutline();
  for (const q of nearTrack()) for (let i = 0; i < ring.length; i++) assert.ok(segDist(ring[i], ring[(i + 1) % ring.length], q.x, q.z) > 2.5, `the outline near the track at ${q.x}, ${q.z}`);
});

test("the restaurant's outline: one ring round the deck, the wing and the restaurant; a metre out of a wall is free", () => {
  const ring = restaurantOutline();
  assert.ok(Math.abs(ringArea2(ring)) / 2 > 1000);
  for (const id of ['deck', 'restaurant', 'wing']) {
    const p = partById(id), cx = p.ring.reduce((s, q) => s + q[0], 0) / p.ring.length, cz = p.ring.reduce((s, q) => s + q[1], 0) / p.ring.length;
    assert.ok(pointInRing(ring, cx, cz), `${id} inside the outline`);
  }
  const o = outwardRing(ring);
  for (let i = 0; i < o.length; i++) {
    const F = wallFrame(o[i], o[(i + 1) % o.length]);
    if (F.len < 2) continue;
    const [x, z] = onWall(F, F.len / 2, 1);
    assert.ok(!pointInRing(ring, x, z), `wall ${i}: a metre out lies outside`);
    for (let j = 0; j < o.length; j++) assert.ok(segDist(o[j], o[(j + 1) % o.length], x, z) > 0.48, `wall ${i}: a metre out is ${segDist(o[j], o[(j + 1) % o.length], x, z).toFixed(2)} m from wall ${j}`);
  }
  // no sliver: every edge of some length but the restaurant's short corner step
  for (let i = 0; i < ring.length; i++) assert.ok(Math.hypot(ring[i][0] - ring[(i + 1) % ring.length][0], ring[i][1] - ring[(i + 1) % ring.length][1]) > 1.0);
});

test('the deck: the front faces it, the door and the kiosk on the front, the tables on the deck, the snowcat beside it', () => {
  const ring = deckRing(), Fr = HOEHENWEG.front, F = wallFrame(Fr.a, Fr.b);
  assert.ok(pointInRing(ring, ...onWall(F, 15, 1)), 'the front faces the deck');
  assert.ok(pointInRing(partById('restaurant').ring, ...onWall(F, 15, -1)), 'the restaurant behind it');
  const K = Fr.kiosk, D = Fr.door;
  assert.ok(D.s + Fr.steps.half < K.s0 && K.s1 < F.len && Fr.clear[0] < Fr.board.s0 - 0.3 && Fr.clear[1] > K.s1);
  for (const s of [D.s, K.s0, K.s1]) assert.ok(pointInRing(ring, ...onWall(F, s, 0.5)), `s ${s} on the deck`);
  const tables = tablePlaces();
  assert.ok(tables.length >= 25, `${tables.length} tables`);
  for (const t of tables) assert.ok(insideBy(ring, t.x, t.z, 1.0));
  for (const s of HOEHENWEG.flags.at) assert.ok(insideBy(ring, ...onWall(wallFrame(HOEHENWEG.flags.a, HOEHENWEG.flags.b), s, -HOEHENWEG.flags.in), 0.5));
  assert.ok(insideBy(ring, ...HOEHENWEG.hut.at, 2.2));
  // the wing's stair stands on the deck along the wing's wall
  const wing = partById('wing'), S = outFrame([wing.ring[0][0], wing.ring[0][1]], [wing.ring[3][0], wing.ring[3][1]], wing.ring);
  assert.ok(pointInRing(ring, ...onWall(S, S.len / 2, 0.6)));
  // the snowcat's depot at the station (js/vehicle-depots.js) stays outside the outline, clear of its walls
  const cat = DEPOTS.find((d) => d.id === 'cat-hoehenweg'), o = restaurantOutline();
  assert.ok(cat && !pointInRing(o, cat.x, cat.z));
  for (let i = 0; i < o.length; i++) assert.ok(segDist(o[i], o[(i + 1) % o.length], cat.x, cat.z) > 3);
});

test('the atlas: cells inside it, none overlapping', async () => {
  const { ATLAS } = await import('../js/hoehenweg.js');
  const cells = Object.values(ATLAS);
  for (const [x, y, w, h] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= 1024 && y + h <= 256);
  for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
    const [a, b] = [cells[i], cells[j]];
    assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1]);
  }
});

test('the station and the restaurant register their outlines; the shops\' signs give way to the board', async () => {
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { SHOP_EXCLUSIONS } = await import('../js/shops.js');
  await import('../js/hoehenweg.js');
  assert.equal(SURVEYED_FOOTPRINTS.get(HOEHENWEG.osm).length, 1);
  assert.deepEqual(SURVEYED_FOOTPRINTS.get(HOEHENWEG.station), []);
  for (const id of HOEHENWEG.shops) assert.ok(SHOP_EXCLUSIONS.has(id));
});
