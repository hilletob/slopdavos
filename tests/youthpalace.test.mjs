import test from 'node:test';
import assert from 'node:assert/strict';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { LOGGIA_BAY, MAIN_SD, PORCH_SD, STRIP_SD, YOUTHPALACE, floorY, frontFrame, groundOutline, loggiaBays, onWall, parts, pointInRing, ringArea2, sd, wallFrame } from '../js/youthpalace-data.js';

const Y = YOUTHPALACE;
const world = (ring) => ring.map(([s, d]) => sd(s, d));
// The distance from a point to a ring's edges
function distToRing(ring, x, z) {
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
    const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return best;
}

test('the valley front faces south-south-east; the volumes stand on the survey', () => {
  const F = frontFrame();
  assert.ok(F.n[1] > 0.8 && F.n[0] > 0.3, 'out of the front: south (bigger z), a little east');
  assert.ok(Math.abs(F.len - 53.68) < 0.05);
  // batch 11's corners: the front's ends, the hill side 17–17.8 m back
  const near = (p, q, r) => Math.hypot(p[0] - q[0], p[1] - q[1]) < r;
  assert.ok(near(sd(0, 0), [286.9, -1200.5], 0.01) && near(sd(Y.length, 0), [334.3, -1225.7], 0.01));
  assert.ok(near(sd(0, Y.depth), [278.6, -1216.2], 0.5) && near(sd(Y.length, Y.depth), [326.4, -1240.7], 0.8));
  // batch 28 (the attic): its corners
  const A = Y.attic.ring;
  assert.ok(near(sd(...A[0]), [294.5, -1208.1], 0.1) && near(sd(...A[1]), [323.3, -1223.4], 0.1) && near(sd(...A[3]), [283.4, -1218.3], 0.1));
  // the penthouse on batch 4's outline
  const Pn = Y.penthouse.ring;
  assert.ok(near(sd(...Pn[0]), [297.0, -1217.7], 0.5) && near(sd(...Pn[2]), [311.8, -1232.2], 0.5));
  // the excluded batches' centres lie inside the block, OpenStreetMap's neighbours' far off
  for (const e of Y.exclude) assert.ok(pointInRing(world(MAIN_SD), e.x, e.z) || pointInRing(world(STRIP_SD), e.x, e.z));
  for (const id of ['w118240565', 'w118240644']) {
    const b = DAVOS_DATA.buildings.find((x) => x.id === id);
    if (!b) continue;
    for (let i = 0; i < b.ring.length; i += 2) for (const e of Y.exclude) assert.ok(Math.hypot(b.ring[i] - e.x, b.ring[i + 1] - e.z) > 15, id);
  }
});

test('the floors add up: seven from the forecourt to the roof, the attic and the penthouse one each over it', () => {
  assert.ok(Math.abs(floorY(7) - Y.line) < 1e-9 && Math.abs(Y.roof.y1 - 65.15) < 1e-9, 'the survey\'s roof at 65.15');
  assert.ok(floorY(0) > 42.9 && floorY(0) < 43.6, `the plinth's floor ${floorY(0)} on the forecourt`);
  assert.ok(Math.abs(Y.attic.line - Y.roof.y1 - Y.storey) < 0.2, 'the attic one floor over the roof');
  assert.ok(Math.abs(Y.penthouse.line - Y.attic.top - 2.8) < 0.3, 'the penthouse one low floor over the attic');
  assert.ok(Math.abs(Y.machine.top - 74.16) < 1e-9, 'the machine room up to the survey\'s top');
  for (const k of [...Y.loggia.floors, ...Y.corner.floors, ...Y.westBalconies.floors]) assert.ok(Number.isInteger(k) && k >= 1 && k <= 6);
  // the arcade's floors over the ground before them
  const F = frontFrame();
  // (only the data here: the ground is the terrain's at build time; the forecourt at 42.9–43.5, the meadow at 45.5–47)
  assert.ok(floorY(Y.arcade.east.floor) > 45.9 && floorY(Y.arcade.west.floor) > 47.2);
  assert.ok(F.len > Y.east.porch.s1 - 0.01);
});

test('the walls face outwards: a step out of every wall leaves its outline', () => {
  for (const p of [...parts(), { id: 'strip', ring: world(STRIP_SD) }, { id: 'porch', ring: world(PORCH_SD) }, { id: 'outline', ring: groundOutline() }]) {
    const ring = p.ring;
    assert.ok(ringArea2(ring) < 0, `${p.id}: its walls run outward`);
    assert.ok(Math.abs(ringArea2(ring)) / 2 > 15, `${p.id}: an outline of some size`);
    for (let i = 0; i < ring.length; i++) {
      const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
      if (F.len < 1) continue;
      const [x, z] = onWall(F, F.len / 2, 0.2), [xi, zi] = onWall(F, F.len / 2, -0.2);
      assert.ok(!pointInRing(ring, x, z) && pointInRing(ring, xi, zi), `${p.id}: wall ${i}`);
    }
  }
});

test('the player\'s outline: one union, no slivers; a metre out of every wall stays clear of it', () => {
  const ring = groundOutline();
  for (let i = 0; i < ring.length; i++) {
    const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
    assert.ok(F.len >= 1.5, `wall ${i}: ${F.len.toFixed(2)} m`);
    if (F.len < 2) continue;
    for (const t of [0.25, 0.5, 0.75]) {
      const [x, z] = onWall(F, F.len * t, 1.0);
      assert.ok(!pointInRing(ring, x, z) && distToRing(ring, x, z) > 0.48, `wall ${i} at ${t}`);
    }
  }
  // OpenStreetMap's footprint within a metre and a half of it (bar the porch)
  const b = DAVOS_DATA.buildings.find((x) => x.id === Y.osm);
  assert.ok(b, 'the OSM building');
  for (let i = 0; i < b.ring.length; i += 2) assert.ok(distToRing(ring, b.ring[i], b.ring[i + 1]) < 1.5, `OSM corner ${i / 2}`);
  // the block and the porch inside, the loggias (over the enclosed front) too
  for (const r of [MAIN_SD, STRIP_SD, PORCH_SD]) {
    // (each corner a step towards the outline's middle)
    const cs = r.reduce((a, q) => a + q[0], 0) / r.length, cd = r.reduce((a, q) => a + q[1], 0) / r.length;
    for (const [s, d] of r) { const l = Math.hypot(cs - s, cd - d); assert.ok(pointInRing(ring, ...sd(s + ((cs - s) / l) * 0.1, d + ((cd - d) / l) * 0.1))); }
  }
});

test('the loggias, the arcade and the corner bay fit the front; the name and the balconies on their walls', () => {
  const L = Y.loggia, bays = loggiaBays();
  assert.equal(bays.length, L.bays);
  assert.ok(Math.abs(LOGGIA_BAY - 3.573) < 0.01);
  assert.equal(bays[0].s0, L.s0);
  assert.ok(Math.abs(bays.at(-1).s1 - L.s1) < 1e-9);
  assert.equal(Y.corner.s1, L.s0, 'the corner bay up to the loggias');
  assert.equal(Y.east.s0, L.s1, 'the east block from the loggias');
  assert.deepEqual([...Y.arcade.west.bays, ...Y.arcade.east.bays].sort((a, b) => a - b), bays.map((b) => b.k));
  // the stair's strip and the windows east of it on the east block's front
  const E = Y.east;
  assert.ok(E.strip.s0 > E.s0 && E.strip.s1 < E.windows.s0 && E.windows.s0 < E.porch.s0);
  // three columns of windows (3 m bays from the middle) fit east of the strip
  assert.ok((Y.length - E.windows.s0) / 2 >= 3 + 0.55 + 0.4);
  // the name on the attic's front, east of its windows, under its roof
  const N = Y.attic.name, A = Y.attic.ring;
  assert.ok(N.s0 >= Y.attic.clearFrom && N.s1 <= A[1][0] - 0.5 && N.y0 > Y.roof.y1 && N.y1 < Y.attic.top);
  // the penthouse on the attic, the machine room on the penthouse
  const att = world(A), pen = world(Y.penthouse.ring);
  for (const [x, z] of pen) assert.ok(pointInRing(att, x, z), 'the penthouse on the attic');
  const Mc = Y.machine;
  for (const [s, d] of [[Mc.s0, Mc.d0], [Mc.s1, Mc.d1]]) assert.ok(pointInRing(pen, ...sd(s, d)), 'the machine room on the penthouse');
  // the west balconies clear of the glazed corner
  assert.ok(Y.westBalconies.s1 < Y.depth - L.depth && Y.westBalconies.s0 > 0);
});

test('no mission door stands on the building', async () => {
  const fs = await import('node:fs');
  const ring = groundOutline();
  for (const f of fs.readdirSync(new URL('../js/', import.meta.url)).filter((n) => /^missions.*\.js$/.test(n))) {
    const src = fs.readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
    for (const m of src.matchAll(/x:\s*(-?[\d.]+),\s*(?:y:\s*-?[\d.]+,\s*)?z:\s*(-?[\d.]+)/g)) {
      const x = +m[1], z = +m[2];
      assert.ok(!pointInRing(ring, x, z) && distToRing(ring, x, z) > 1.0 || Math.hypot(x - 306, z + 1220) > 60, `${f}: ${x} ${z}`);
    }
  }
});

for (const simple of [false, true]) {
  test(`the building in Node${simple ? ' (the phone\'s materials)' : ''}: every vertex finite, every normal of unit length, six meshes`, async () => {
    const noop = () => {};
    const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' ? () => ({ addColorStop: noop }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
    globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
    const THREE = await import('three/webgpu');
    const { QUALITY } = await import('../js/quality.js');
    const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
    const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
    const { buildYouthpalace } = await import('../js/youthpalace.js');
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const made = [];
    const orig = {};
    if (simple) for (const k of Object.keys(SIMPLE_SKINS)) { orig[k] = SIMPLE_SKINS[k]; SIMPLE_SKINS[k] = (...a) => { const m = orig[k](...a); made.push(m); return m; }; }
    let built;
    try { built = buildYouthpalace(new THREE.Scene()); } finally {
      QUALITY.simpleMaterials = was;
      Object.assign(SIMPLE_SKINS, orig);
    }
    const { group, colliders } = built;
    assert.deepEqual(colliders, []);
    assert.equal(group.userData.terrain, 'absolute');
    assert.ok(SURVEYED_FOOTPRINTS.get(Y.osm)?.length === 1, 'one outline registered');
    const names = group.children.map((m) => m.name).sort();
    assert.deepEqual(names, ['Youthpalace decal', 'Youthpalace glass', 'Youthpalace loggia', 'Youthpalace plaster', 'Youthpalace roof', 'Youthpalace trim']);
    for (const m of group.children) {
      const p = m.geometry.attributes.position, n = m.geometry.attributes.normal;
      assert.ok(p.count > 0);
      for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > Y.base - 3 && p.array[i] < 74.5, `${m.name}: a height of ${p.array[i]}`);
      for (let i = 0; i < n.count; i++) assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 1e-3, `${m.name}: normal ${i}`);
      if (m.geometry.attributes.color) assert.equal(m.geometry.attributes.color.count, p.count, `${m.name}: a colour per vertex`);
      if (simple) assert.ok(made.includes(m.material) || m.name.endsWith('decal') || m.name.endsWith('trim'), `${m.name}: a simple skin on the phone`);
    }
    // the trim's material is the stock vertex-coloured one, the decal a plain textured one: no procedural shader
    const trim = group.children.find((m) => m.name.endsWith('trim')).material;
    assert.ok(!trim.colorNode && !trim.emissiveNode);
  });
}
