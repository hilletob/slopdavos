import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { FLUEELA, coverAlong, doorAt, entranceFrame, firstStorey, groundRings, lineOf, onWall, outwardRing, part, partAt, pointInRing, ringArea2, wallFrame } from '../js/flueela-data.js';

const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
/** Is a → b a wall of the (outward) ring? */
const isWall = (ring, a, b) => ring.some((q, i) => near(q, a) && near(ring[(i + 1) % ring.length], b));
const area = (ring) => Math.abs(ringArea2(ring)) / 2;
const whole = (x) => Math.abs(x - Math.round(x)) < 1e-6;

test('the volumes: outlines of some size, the floors adding up to the surveyed roofs', () => {
  for (const p of FLUEELA.parts) {
    assert.ok(p.ring.length >= 4 && area(p.ring) > 15, `${p.id}: an outline of some size`);
    assert.ok(p.top > FLUEELA.base + 10, `${p.id}: its roof over the base`);
    assert.ok(lineOf(p) <= p.top + 1e-9 && p.top - lineOf(p) < 2, `${p.id}: the floors end at its roof`);
  }
  // the street block: the raised ground floor and the first floor under the band, four upper floors over it, the cornice
  const E = FLUEELA.entrance;
  assert.ok(whole((FLUEELA.band - E.floor) / FLUEELA.storey.lower) && (FLUEELA.band - E.floor) / FLUEELA.storey.lower === 2);
  assert.ok(whole((lineOf(part('front')) - FLUEELA.band) / FLUEELA.storey.upper) && Math.round((lineOf(part('front')) - FLUEELA.band) / FLUEELA.storey.upper) === 4);
  assert.ok(E.floor - FLUEELA.street > 1.5 && E.floor - FLUEELA.street < 3, 'the ground floor raised over the street');
  // the corner wing's roof is the band; the tower a storey over the block's eaves, its top row of windows over the block's
  assert.equal(part('wing').top, FLUEELA.band);
  assert.ok(part('tower').top - part('front').top > 1.5 && part('tower').top - part('front').top < 3.4);
  assert.ok(lineOf(part('tower')) > lineOf(part('front')) && lineOf(part('tower')) < part('front').top + 0.5);
  // the rear block's roof the highest but the stair tower's
  assert.ok(part('stair').top > part('rear').top && part('rear').top > part('rear-east').top && part('rear-east').top > part('front').top);
  // the first storeys clear of a height: the lowest whose window clears it
  assert.equal(+firstStorey(14.1, 5.25, 1.4, 1.55).toFixed(2), 3.6);
  assert.equal(+firstStorey(14.1, 5.25, 1.4, 6.0).toFixed(2), 8.85);
  assert.equal(+firstStorey(14.1, 5.25, 1.4, 12).toFixed(2), 14.1);
});

test('the walls face outwards: a step out of a wall leaves the outline', () => {
  for (const p of FLUEELA.parts) {
    const r = outwardRing(p.ring);
    let out = 0, walls = 0;
    for (let i = 0; i < r.length; i++) {
      const F = wallFrame(r[i], r[(i + 1) % r.length]);
      if (F.len < 1.5) continue;
      walls++;
      if (!pointInRing(p.ring, ...onWall(F, F.len / 2, 0.2))) out++;
    }
    assert.equal(out, walls, `${p.id}: ${out} of ${walls} walls face out`);
  }
});

test('what stands before a wall covers it: the corner wing before the front\'s first metres, the block round the tower', () => {
  const F = entranceFrame(), st = coverAlong(part('front'), F);
  assert.equal(st.length, 2);
  assert.equal(st[0].cover, part('wing').top);
  assert.ok(st[0].to > 8 && st[0].to < 9.2, 'the wing\'s skin over the first 8.6 m');
  assert.equal(st[1].cover, -Infinity);
  assert.ok(Math.abs(st[1].to - F.len) < 1e-6);
  // the tower's sides on the block: covered up to the block's eaves, open over them; its front open to the ground
  const T = outwardRing(part('tower').ring);
  let onBlock = 0;
  for (let i = 0; i < T.length; i++) {
    const W = wallFrame(T[i], T[(i + 1) % T.length]);
    const c = coverAlong(part('tower'), W);
    if (c.some((s) => s.cover === part('front').top)) onBlock++;
  }
  assert.equal(onBlock, 2);
  assert.ok(isWall(T, [868.0, -1611.9], [872.9, -1618.3]));
  assert.deepEqual(coverAlong(part('tower'), wallFrame([868.0, -1611.9], [872.9, -1618.3])).map((s) => s.cover), [-Infinity]);
  // the street block's walls inside the tower are covered whole (the tower is higher)
  const R = outwardRing(part('front').ring);
  const inner = R.map((q, i) => wallFrame(q, R[(i + 1) % R.length])).filter((W) => pointInRing(part('tower').ring, ...onWall(W, W.len / 2, 0.5)));
  assert.equal(inner.length, 2);
  for (const W of inner) assert.ok(coverAlong(part('front'), W).every((s) => s.cover >= part('front').top));
});

test('the balconies stand on their walls, at the upper floors, the street front facing south-east', () => {
  for (const Bc of FLUEELA.balconies) {
    const p = part(Bc.part), R = outwardRing(p.ring), F = wallFrame(Bc.a, Bc.b);
    assert.ok(isWall(R, Bc.a, Bc.b), `${Bc.part}: a wall of it`);
    assert.ok(Bc.from >= 0.3 && Bc.to <= F.len - 0.3 && Bc.to - Bc.from > 4);
    // out of the wall nothing of the hotel stands higher than the balcony
    for (const y of Bc.floors) {
      const [x, z] = onWall(F, (Bc.from + Bc.to) / 2, Bc.out / 2), q = partAt(x, z);
      assert.ok(!q || q.top <= y + 0.01, `${Bc.part} at ${y}: free before the wall`);
      assert.ok(y < p.top - 2.5);
    }
  }
  const front = FLUEELA.balconies[0], F = wallFrame(front.a, front.b);
  assert.ok(F.n[0] > 0.7 && F.n[1] > 0.5, 'the street front faces south-east');
  for (const y of front.floors) assert.ok(whole((lineOf(part('front')) - y) / FLUEELA.storey.upper), `a slab at a floor: ${y}`);
  const side = FLUEELA.balconies[2], Fs = wallFrame(side.a, side.b);
  assert.ok(Fs.n[0] < -0.5 && Fs.n[1] > 0.7, 'the south-west side');
  for (const y of side.floors) assert.ok(y > part('wing').top + 1, 'over the corner wing\'s roof');
});

test('the entrance: the door under the canopy at the steps\' head, the steps out on the street, all free of the outlines', () => {
  const E = FLUEELA.entrance, F = entranceFrame();
  assert.ok(isWall(outwardRing(part('front').ring), E.a, E.b));
  const d = doorAt();
  assert.ok(d - E.door.w / 2 > E.steps.s0 - 0.6 && d + E.door.w / 2 < E.steps.s1 + 0.6, `the door at ${d.toFixed(2)} over the steps`);
  assert.ok(d - E.door.w / 2 > E.canopy.s0 && d + E.door.w / 2 < E.canopy.s1, 'under the canopy');
  assert.ok(E.floor + E.door.h < E.canopy.y0, 'the door under the canopy');
  for (const s of E.canopy.posts) assert.ok(s > E.steps.s0 - 0.5 && s < E.steps.s1 + 0.5 && Math.min(Math.abs(s - E.steps.s0), Math.abs(s - E.steps.s1)) < 0.4, 'a post at each side of the steps');
  // batch 19's outline: the canopy over the terrace (3.3 m deep from 3.8 to 14.1 m along the front), the steps' lobe
  const lobe = [[859.7, -1598.6], [864.6, -1595.0], [867.8, -1599.3], [863.1, -1602.8]];
  for (const [x, z] of lobe) {
    const ds = (x - E.a[0]) * F.u[0] + (z - E.a[1]) * F.u[1], dn = (x - E.a[0]) * F.n[0] + (z - E.a[1]) * F.n[1];
    assert.ok(ds > E.steps.s0 - 0.3 && ds < E.steps.s1 + 0.3 && dn > E.terrace.out - 0.3 && dn < E.steps.out + 0.3, `the lobe's corner ${x}, ${z} on the steps`);
  }
  // the canopy and the steps stand out of every outline
  for (const [s, o] of [[(E.canopy.s0 + E.canopy.s1) / 2, E.canopy.out - 0.3], [(E.steps.s0 + E.steps.s1) / 2, E.steps.out - 0.5], [E.canopy.posts[0], E.canopy.out - 0.3]]) {
    const [x, z] = onWall(F, s, o);
    assert.equal(partAt(x, z), null, `${s}, ${o}`);
  }
});

test('the player\'s outlines lie on the survey: OSM\'s footprint within a metre and a half', () => {
  // (OpenStreetMap's footprint, flat [x, z, …], as js/davos-geodata.js has it)
  const OSM = [859.7, -1628.7, 873.1, -1618.2, 868.1, -1611.9, 866.5, -1613.2, 861.3, -1606.6, 864.1, -1604.5, 858.4, -1597.2, 855.9, -1599.2, 853.6, -1596.2, 841.7, -1605.6, 842.3, -1606.4,
    829.2, -1616.7, 828, -1615.1, 815.7, -1624.7, 826.9, -1638.8, 835.2, -1632.3, 841, -1639.6, 847.8, -1634.3, 841.3, -1626, 849.6, -1619.6, 847.6, -1617.1, 849.4, -1615.7];
  const geo = fs.readFileSync(new URL('../js/davos-geodata.js', import.meta.url), 'utf8');
  assert.ok(geo.includes(FLUEELA.osm));
  const dSeg = (p, a, b) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
  };
  const rings = groundRings();
  assert.equal(rings.length, FLUEELA.parts.length);
  // OSM's corners lie on the parts' walls or inside them (OSM draws the canopy's terrace into the front: 861.3/−1606.6
  // and 864.1/−1604.5 stand on the steps' lobe, 3.4 m out, where the canopy hangs)
  const lobe = new Set(['861.3,-1606.6', '864.1,-1604.5', '858.4,-1597.2', '855.9,-1599.2']);
  for (let i = 0; i < OSM.length; i += 2) {
    const p = [OSM[i], OSM[i + 1]];
    if (lobe.has(p.join(','))) continue;
    const d = Math.min(...rings.flatMap((r) => r.map((a, k) => dSeg(p, a, r[(k + 1) % r.length]))));
    assert.ok(d < 1.5 || partAt(...p), `OSM's corner ${p} ${d.toFixed(2)} m off`);
  }
});

test('no mission door stands on the building; the bio round\'s barrel before the hotel stays on the street', async () => {
  const files = fs.readdirSync(new URL('../js/', import.meta.url)).filter((f) => /^missions-data.*\.js$/.test(f));
  let doors = 0;
  for (const f of files) {
    const src = fs.readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
    for (const m of src.matchAll(/x:\s*(-?\d+(?:\.\d+)?),\s*z:\s*(-?\d+(?:\.\d+)?)/g)) {
      const x = +m[1], z = +m[2];
      doors++;
      // (the bio round names the hotel by OpenStreetMap's point in its middle; its barrel stands on the street, below)
      if (x === 844.5 && z === -1617.8) continue;
      assert.equal(partAt(x, z), null, `${f}: ${x}, ${z} inside the hotel`);
    }
  }
  assert.ok(doors > 0);
  const { bioStops } = await import('../js/missions-data-rural.js');
  const { entranceColliders } = await stubbedModule();
  const barrel = bioStops(1).find((s) => s.name === 'Hotel Flüela');
  assert.ok(barrel);
  assert.equal(partAt(barrel.x, barrel.z), null);
  for (const c of entranceColliders()) {
    const { cx, cz, hx, hz, cs, sn } = c.obb, dx = barrel.x - cx, dz = barrel.z - cz;
    const a = Math.abs(dx * cs - dz * sn), b = Math.abs(dx * sn + dz * cs);
    assert.ok(a > hx + 1 || b > hz + 1, 'the barrel a metre clear of the terrace and the posts');
  }
});

// (the browser module in Node: a stand-in document for its canvas)
async function stubbedModule() {
  const noop = () => {};
  const ctx = new Proxy({}, {
    get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' ? () => ({ addColorStop: noop }) : k in t ? t[k] : noop),
    set: (t, k, v) => { t[k] = v; return true; }
  });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  return import('../js/flueela.js');
}

test('the building in Node: every vertex finite, six meshes, the entrance\'s colliders, the outlines registered', async () => {
  const THREE = await import('three/webgpu');
  const { QUALITY } = await import('../js/quality.js');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { SHOP_EXCLUSIONS } = await import('../js/shops.js');
  const { buildFlueela } = await stubbedModule();
  assert.equal(SURVEYED_FOOTPRINTS.get(FLUEELA.osm)?.length, FLUEELA.parts.length);
  assert.ok(SHOP_EXCLUSIONS.has(FLUEELA.osm), 'the generic hanging sign gives way to the canopy\'s name');
  for (const simple of [false, true]) {
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildFlueela(scene);
    QUALITY.simpleMaterials = was;
    assert.equal(group.userData.terrain, 'absolute');
    const names = group.children.map((m) => m.name.replace('Hotel Flüela ', '')).sort();
    assert.deepEqual(names, ['decal', 'glass', 'lower', 'roof', 'trim', 'upper']);
    for (const m of group.children) {
      const p = m.geometry.attributes.position;
      assert.ok(p.count > 0 && p.count < 60000, `${m.name}: ${p.count} vertices`);
      for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] >= FLUEELA.base - 0.01 && p.array[i] < part('stair').top + 0.1, `${m.name}: a height of ${p.array[i]}`);
      if (m.name.endsWith('upper') || m.name.endsWith('lower')) assert.ok(m.geometry.attributes.aHalf, 'the walls carry aHalf');
      // the phone's profile: SIMPLE_SKINS' plain materials (no procedural nodes but theirs), the decal's texture
      if (simple && !m.name.endsWith('decal') && !m.name.endsWith('trim')) assert.ok(!m.material.roughnessNode && !m.material.normalNode, `${m.name}: a simple skin`);
    }
    // the terrace's front either side of the steps, its two ends, the canopy's two posts: at world heights, out of the outlines
    assert.equal(colliders.length, 6);
    for (const c of colliders) {
      assert.ok([c.minX, c.maxX, c.minZ, c.maxZ, c.baseY, c.minY, c.maxY].every(Number.isFinite));
      assert.ok(c.baseY === FLUEELA.street && c.maxY > c.baseY + 1);
      assert.equal(partAt(c.obb.cx, c.obb.cz), null, 'a collider out of the walls\' outlines');
    }
  }
});
