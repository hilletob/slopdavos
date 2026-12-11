import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { WALDHOTEL, coveredTo, floorOver, footprints, frontsOn, onWall, outwardRing, part, partAt, pointInRing, ringArea2, topRing, wallFrame, wallStretches } from '../js/waldhotel-data.js';

const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
/** Is a → b (or b → a) a wall of the part? */
const isWall = (p, a, b) => p.ring.some((q, i) => { const r = p.ring[(i + 1) % p.ring.length]; return (near(q, a) && near(r, b)) || (near(q, b) && near(r, a)); });

test('the Waldhotel\'s volumes: outlines of some size, the floors adding up to the surveyed roofs', () => {
  const W = WALDHOTEL;
  for (const p of W.parts) {
    assert.ok(p.ring.length >= 4 && Math.abs(ringArea2(p.ring)) / 2 > 60, `${p.id}: an outline of some size`);
    assert.ok(p.top > W.base + 10, `${p.id}: its roof over the base`);
  }
  // the long block: the ground floor, four floors, the top storey under the slab; the east wing four floors, the top
  // one short under its roof; the band one tall floor over the forecourt
  assert.ok(Math.abs(W.first + 4 * W.storey - W.top.y0) < 1e-9, 'four floors under the top storey');
  assert.ok(W.top.y1 - W.top.y0 > 2.8 && part('main').top - W.top.y1 < 0.6, 'the top storey a full one, the slab thin over it');
  assert.ok(part('east').top > W.first + 3 * W.storey + 2.2 && part('east').top < W.top.y0, 'the east wing a storey lower');
  assert.ok(part('band').top < W.first && part('band').top > W.glassTop + 0.5);
  assert.ok(W.garden + W.storey - W.ground < 1e-9 && W.first - W.ground > 4 && W.first - W.ground < 5.5);
  assert.equal(floorOver(W.first), W.first);
  assert.equal(floorOver(W.first + 0.1), W.first + W.storey);
  assert.ok(floorOver(30) >= 30 && floorOver(30) < 30 + W.storey, 'the grid runs on under the first floor');
  // the forecourt before the long front at the ground floor's foot (y 41.3–43.4 by the survey's ground)
  assert.ok(W.ground > 40.5 && W.ground < 42);
});

test('the walls face outwards: a step out of a wall leaves the outline', () => {
  for (const p of WALDHOTEL.parts) {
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

test('the fronts lie on their parts\' walls and face the valley (south to east); the stretches cover each wall once', () => {
  for (const f of WALDHOTEL.fronts) {
    const owner = WALDHOTEL.parts.find((p) => isWall(p, f.a, f.b));
    assert.ok(owner, `${f.a}: a wall of a part`);
    const F = wallFrame(f.a, f.b);
    assert.ok(F.n[1] > 0.25 || F.n[0] > 0.6, 'facing the valley');
    // the outward ring runs a → b: the front's a is on the left seen from outside
    const R = outwardRing(owner.ring);
    assert.ok(R.some((q, i) => near(q, f.a) && near(R[(i + 1) % R.length], f.b)), 'a → b as the outward ring runs');
    assert.ok(['loggia', 'balcony'].includes(f.kind));
  }
  // the long front: the balconies' column at its west end, loggias to the bend
  const L = WALDHOTEL.fronts[0], st = wallStretches(L.a, L.b);
  assert.deepEqual(st.map((s) => s.kind), ['balcony', 'loggia']);
  assert.ok(Math.abs(st[1].to - wallFrame(L.a, L.b).len) < 0.1);
  for (let i = 1; i < st.length; i++) assert.ok(Math.abs(st[i].from - st[i - 1].to) < 1e-6, 'one after the other');
  // the same wall the other way round
  const back = wallStretches(L.b, L.a);
  assert.deepEqual(back.map((s) => s.kind), ['loggia', 'balcony']);
  assert.equal(frontsOn([-199.9, -719.5], [-195.8, -706.5]).length, 0, 'the west end plain');
});

test('the top storey: set back from the front behind the terrace, flush on the north and the west, within the block', () => {
  const { ring, set } = topRing(), outer = outwardRing(part('main').ring);
  assert.equal(ring.length, outer.length);
  assert.ok(set.filter(Boolean).length >= 5 && set.some((s) => !s));
  // (a point on the block's outline counts as within)
  const onOutline = ([x, z]) => outer.some((a, i) => {
    const b = outer[(i + 1) % outer.length], dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz) < 0.05;
  });
  for (const [x, z] of ring) assert.ok(pointInRing(part('main').ring, x, z) || onOutline([x, z]), `${x}, ${z} within the block`);
  const area = Math.abs(ringArea2(ring)) / 2, full = Math.abs(ringArea2(outer)) / 2;
  assert.ok(area < full - 30 && area > full * 0.8, `${area} of ${full} m²`);
  // the set-back walls face the valley, the flush ones the slope
  for (let i = 0; i < ring.length; i++) {
    const F = wallFrame(outer[i], outer[(i + 1) % outer.length]);
    if (F.len < 3) continue;
    if (set[i]) assert.ok(F.n[1] > 0.25 || F.n[0] > 0.5, `wall ${i} set back faces the valley`);
    else assert.ok(F.n[1] < 0.35, `wall ${i} flush faces the slope`);
    // the set-back wall stands its inset behind the outer one
    if (set[i]) {
      const G = wallFrame(ring[i], ring[(i + 1) % ring.length]);
      const [x, z] = onWall(G, G.len / 2);
      const d = (x - outer[i][0]) * F.n[0] + (z - outer[i][1]) * F.n[1];
      assert.ok(Math.abs(d + WALDHOTEL.top.inset) < 0.05, `wall ${i}: ${d}`);
    }
  }
});

test('the parts stand one beside the other: what hides a wall, the band before the bend, the name over the front', () => {
  // a step out of the main block's bend lies in the east wing, out of the east wing's front in the band
  assert.equal(coveredTo(part('main'), -164.8, -721.2), part('east').top);
  assert.equal(coveredTo(part('main'), -185, -705), -Infinity, 'the long front free');
  assert.equal(partAt(-170, -712.5), part('band'));
  assert.equal(partAt(-185, -715), part('main'));
  assert.equal(partAt(-158, -735), part('east'));
  assert.equal(partAt(-185, -700), null);
  // the name on the roof over the long front, within the slab and before the top storey's back
  const N = WALDHOTEL.name, F = wallFrame(N.a, N.b);
  assert.ok(isWall(part('main'), N.a, N.b));
  assert.ok(N.s >= 0 && N.s + N.w <= F.len);
  for (const s of [N.s, N.s + N.w]) assert.equal(partAt(...onWall(F, s, -N.back - 0.3)), part('main'));
  // the entrance on the forecourt, beside the band
  const E = WALDHOTEL.entrance, G = wallFrame(E.a, E.b);
  assert.equal(partAt(...onWall(G, E.s, 1.0)), null);
  assert.equal(partAt(...onWall(G, E.s + E.canopy.w / 2, E.canopy.out + 0.3)), null);
});

test('the player\'s outlines: the three volumes; no mission door stands on the building', () => {
  assert.equal(footprints().length, 3);
  const files = fs.readdirSync(new URL('../js/', import.meta.url)).filter((f) => /^missions-data.*\.js$/.test(f));
  let doors = 0;
  for (const f of files) {
    const src = fs.readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
    for (const m of src.matchAll(/x:\s*(-?\d+(?:\.\d+)?),\s*z:\s*(-?\d+(?:\.\d+)?)/g)) {
      const x = +m[1], z = +m[2];
      doors++;
      for (const ring of footprints()) assert.ok(!pointInRing(ring, x, z), `${f}: ${x}, ${z} inside the building`);
      // (and none within a step of its walls: the entrance canopy and the balconies reach 2.6 m out)
      assert.ok(!partAt(x, z) && Math.hypot(x + 175, z + 724) > 8, `${f}: ${x}, ${z} on the building`);
    }
  }
  assert.ok(doors > 0);
});

async function build(simple) {
  const noop = () => {};
  const ctx = new Proxy({}, {
    get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' ? () => ({ addColorStop: noop }) : k in t ? t[k] : noop),
    set: (t, k, v) => { t[k] = v; return true; }
  });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { QUALITY } = await import('../js/quality.js');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { SHOP_EXCLUSIONS } = await import('../js/shops.js');
  const was = QUALITY.simpleMaterials;
  QUALITY.simpleMaterials = simple;
  try {
    const { buildWaldhotel } = await import('../js/waldhotel.js');
    const scene = new THREE.Scene();
    return { ...buildWaldhotel(scene), SURVEYED_FOOTPRINTS, SHOP_EXCLUSIONS };
  } finally { QUALITY.simpleMaterials = was; }
}

test('the building in Node: every vertex finite, six meshes, no colliders of its own, the outlines registered', async () => {
  const { group, colliders, SURVEYED_FOOTPRINTS, SHOP_EXCLUSIONS } = await build(false);
  assert.equal(colliders.length, 0);
  assert.equal(group.userData.terrain, 'absolute');
  assert.deepEqual(SURVEYED_FOOTPRINTS.get(WALDHOTEL.osm), footprints());
  assert.ok(SHOP_EXCLUSIONS.has(WALDHOTEL.osm), 'its own name instead of the hanging sign');
  const names = group.children.map((m) => m.name).sort();
  assert.deepEqual(names, ['Waldhotel decal', 'Waldhotel glass', 'Waldhotel loggia', 'Waldhotel plaster', 'Waldhotel roof', 'Waldhotel trim']);
  let tris = 0;
  for (const m of group.children) {
    const p = m.geometry.attributes.position;
    assert.ok(p.count > 0);
    tris += p.count / 3;
    for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
    for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > WALDHOTEL.base - 3 && p.array[i] < part('main').top + 3, `${m.name}: a height of ${p.array[i]}`);
  }
  assert.ok(tris < 30000, `${tris} triangles`);
});

test('the phone\'s build: only SIMPLE_SKINS\' materials and the decal', async () => {
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  const marks = {};
  for (const k of Object.keys(SIMPLE_SKINS)) { const f = SIMPLE_SKINS[k]; marks[k] = f; SIMPLE_SKINS[k] = (...a) => { const m = f(...a); m.userData.simpleSkin = k; return m; }; }
  try {
    // (a module is evaluated once: the phone's materials are made at build time, so a second build in the phone's
    // profile makes them anew)
    const { group } = await build(true);
    for (const m of group.children) {
      const mat = m.material;
      const decal = mat.opacityNode && mat.transparent && !mat.emissiveNode && !mat.roughnessNode;
      const plainTrim = mat.vertexColors && !mat.colorNode && !mat.emissiveNode;
      assert.ok(mat.userData.simpleSkin || decal || plainTrim, `${m.name}: a full shader on the phone`);
    }
  } finally { Object.assign(SIMPLE_SKINS, marks); }
});
