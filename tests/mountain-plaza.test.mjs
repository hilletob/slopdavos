import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  MOUNTAIN_PLAZA as MP, entranceFrame, faceKind, frontFrame, groundOutlines, groundParts, onWall, outwardRing, part, partAt, pointInRing, ringArea2, roofSignFrame,
  topLine, wallBays, wallFrame
} from '../js/mountain-plaza-data.js';

const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
/** Is a → b (or b → a) a wall of the part? */
const isWall = (p, a, b) => p.ring.some((q, i) => { const r = p.ring[(i + 1) % p.ring.length]; return (near(q, a) && near(r, b)) || (near(q, b) && near(r, a)); });

test('the hotel\'s volumes: outlines of some size, the floors adding up to the surveyed roofs', () => {
  for (const p of MP.parts) {
    assert.ok(p.ring.length >= 3 && Math.abs(ringArea2(p.ring)) / 2 > 30, `${p.id}: an outline of some size`);
    assert.ok(p.top > p.floor + 2, `${p.id}: its roof over its floor`);
    assert.ok(p.floor > MP.base, `${p.id}: the walls reach under its floor`);
  }
  // the slabs: ten and nine storeys of 2.85 m, the roof's edge over the top one
  const W = part('west'), E = part('east');
  assert.equal(W.storeys, 10); assert.equal(E.storeys, 9);
  for (const p of [W, E]) {
    const line = topLine(p);
    assert.ok(line < p.top && p.top - line < 1.6, `${p.id}: the floors end under its roof (${line})`);
  }
  // the west slab's eight balcony floors over its two dark red storeys, the east slab's over its ground floor
  assert.equal(W.storeys - W.balconyFrom, 8); assert.equal(E.storeys - E.balconyFrom, 8);
  // the pavilion: the hall five storeys (its roof at its fifth's top), the link a storey over it, the front two
  assert.ok(Math.abs(topLine(part('hall')) - part('hall').top) < 0.1);
  assert.equal(Math.round((topLine(part('link')) - part('link').floor) / MP.storey), 6);
  assert.equal(Math.round((topLine(part('front')) - part('front').floor) / MP.storey), 2);
  assert.ok(W.top > E.top && E.top > part('link').top && part('link').top > part('hall').top && part('hall').top > part('front').top);
  // the boxes stand on their slabs' roofs
  for (const p of MP.parts.filter((q) => q.on)) {
    assert.equal(p.floor, part(p.on).top);
    for (const [x, z] of p.ring) assert.ok(pointInRing(part(p.on).ring, x, z) || part(p.on).ring.some((q) => near(q, [x, z])), `${p.id} on ${p.on}`);
  }
});

test('the walls face outwards: a step out of a wall leaves the outline', () => {
  for (const p of MP.parts) {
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

test('the balconies on the slabs\' south and east faces, plaster on the north and west', () => {
  const kinds = (p) => {
    const ring = outwardRing(p.ring), out = [];
    for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; out.push({ F: wallFrame(a, b), kind: faceKind(p, a, b) }); }
    return out;
  };
  for (const id of ['west', 'east']) {
    const k = kinds(part(id));
    for (const { F, kind } of k) {
      if (kind === 'balcony') assert.ok(F.n[1] > 0.5 || F.n[0] > 0.5, `${id}: a balcony face towards the south or east`);
      if (kind === 'plaster') assert.ok(F.n[1] < 0 || F.n[0] < 0);
    }
    assert.ok(k.filter((w) => w.kind === 'balcony').length >= 5, `${id}: its balcony faces`);
  }
  // the stair tower lies on the east slab's south face
  const T = MP.tower;
  assert.ok(isWall(part('east'), [-865.0, 310.7], [-854.9, 314.4]));
  const F = wallFrame([-865.0, 310.7], [-854.9, 314.4]);
  assert.ok(F.n[1] > 0.9 && Math.hypot(T.b[0] - T.a[0], T.b[1] - T.a[1]) > 2);
  // the bays cover a wall from end to end, none overlapping
  for (const len of [0.6, 2.2, 8.5, 11.1, 29.6]) {
    const b = wallBays(len);
    assert.ok(Math.abs(b[0].s0) < 1e-9 && Math.abs(b[b.length - 1].s1 - len) < 1e-9);
    for (let i = 1; i < b.length; i++) assert.ok(Math.abs(b[i].s0 - b[i - 1].s1) < 1e-9);
  }
});

test('the entrance at the front\'s corner on the drive, the name within its face, the flags on the front\'s roof', () => {
  const E = MP.entrance, { F, corner } = entranceFrame(), S = frontFrame();
  assert.ok(isWall(part('front'), E.a, E.b));
  assert.ok(F.n[0] > 0.9, 'the entrance faces east (the drive)');
  assert.ok(near(onWall(F, corner), E.corner) && near(onWall(S.F, S.corner), E.corner));
  assert.ok(S.F.n[1] > 0.9, 'the front\'s face towards the garden faces south');
  assert.ok(E.name.w < F.len - 1 && E.stucco.w <= F.len && E.name.y0 > E.canopy.y0 && E.name.y1 < E.canopy.y1);
  assert.ok(E.stucco.y1 <= E.canopy.y0 && E.canopy.y1 < part('front').top);
  assert.ok(E.canopy.wrap < S.F.len - 1);
  // the canopy's corner and its far end stand out on open ground, outside every part
  for (const [s, o] of [[-E.canopy.out + 0.2, E.canopy.out - 0.2], [F.len - 0.3, E.canopy.out - 0.2]]) assert.equal(partAt(...onWall(F, s, o)), null);
  for (const [x, z] of MP.flags.at) assert.equal(partAt(x, z), part('front'), 'a flag on the front\'s roof');
  // the roof sign over the east slab, inside its roof's edge, clear of the boxes on it
  const R = MP.roofSign, { F: G, s } = roofSignFrame();
  assert.ok(isWall(part('east'), R.a, R.b) && G.n[1] > 0.9);
  for (const d of [-R.w / 2, 0, R.w / 2]) assert.equal(partAt(...onWall(G, s + d, -R.back)), part('east'));
  assert.ok(R.y0 > part('east').top && R.y1 - R.y0 > 1);
});

test('the outlines the walls stand on: the hotel\'s and the east slab\'s footprints, near their OSM outlines', async () => {
  const { DAVOS_DATA } = await import('../js/davos-geodata.js');
  const out = groundOutlines();
  assert.deepEqual([...out.keys()].sort(), [MP.osm, MP.osmEast].sort());
  assert.equal(out.get(MP.osm).length, 4);
  assert.equal(out.get(MP.osmEast).length, 1);
  for (const [id, rings] of out) {
    const b = DAVOS_DATA.buildings.find((x) => x.id === id);
    assert.ok(b, `${id} is an OpenStreetMap building`);
    // (OSM's outline lies round the surveyed one: each of its corners within 3.5 m of a surveyed wall or inside)
    for (let i = 0; i < b.ring.length; i += 2) {
      const x = b.ring[i], z = b.ring[i + 1];
      let d = Infinity;
      for (const r of rings) {
        if (pointInRing(r, x, z)) d = 0;
        for (let k = 0; k < r.length; k++) {
          const a = r[k], c = r[(k + 1) % r.length], dx = c[0] - a[0], dz = c[1] - a[1];
          const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
          d = Math.min(d, Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz));
        }
      }
      assert.ok(d < 3.5, `${id}: its corner ${x} ${z} ${d.toFixed(1)} m off`);
    }
  }
  assert.equal(groundParts().length, 5);
});

test('nothing of the hotel stands on a mission\'s place', async () => {
  const dir = new URL('../js/', import.meta.url);
  const points = [];
  const walk = (v, path, depth = 0, seen = new Set()) => {
    if (!v || typeof v !== 'object' || depth > 8 || seen.has(v)) return;
    seen.add(v);
    if (typeof v.x === 'number' && typeof v.z === 'number') points.push([path, v.x, v.z]);
    for (const k of Object.keys(v)) walk(v[k], `${path}.${k}`, depth + 1, seen);
  };
  for (const f of fs.readdirSync(dir).filter((n) => /^missions-data-.*\.js$/.test(n))) walk(await import(new URL(f, dir)), f);
  assert.ok(points.length > 100, 'the missions\' places read');
  for (const [path, x, z] of points) {
    // (and a metre and a half round each: a door stays reachable, also under the canopy)
    for (const [dx, dz] of [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) assert.equal(partAt(x + dx, z + dz), null, `${path} at ${x}, ${z}`);
  }
});

const noop = () => {};
const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };

test('the hotel in Node: every vertex finite, six meshes, the phone\'s materials, the outlines registered, the tower\'s collider', async () => {
  const THREE = await import('three/webgpu');
  const { QUALITY } = await import('../js/quality.js');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { SHOP_EXCLUSIONS } = await import('../js/shops.js');
  const { buildMountainPlaza, ATLAS } = await import('../js/mountain-plaza.js');
  const out = groundOutlines();
  assert.deepEqual(SURVEYED_FOOTPRINTS.get(MP.osm), out.get(MP.osm));
  assert.deepEqual(SURVEYED_FOOTPRINTS.get(MP.osmEast), out.get(MP.osmEast));
  assert.ok(SHOP_EXCLUSIONS.has(MP.osm));
  // the atlas' cells do not overlap and fit in 1024 × 512
  const cells = Object.values(ATLAS);
  for (const [x, y, w, h] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= 1024 && y + h <= 512);
  for (let i = 0; i < cells.length; i++) {
    for (let j = i + 1; j < cells.length; j++) {
      const [a, b] = [cells[i], cells[j]];
      assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1]);
    }
  }
  // (the cells' shapes as the decals' sizes want them, within a tenth)
  const ratio = ([, , w, h]) => w / h;
  assert.ok(Math.abs(ratio(ATLAS.name) / (MP.entrance.name.w / (MP.entrance.name.y1 - MP.entrance.name.y0)) - 1) < 0.1);
  assert.ok(Math.abs(ratio(ATLAS.roofSign) / (MP.roofSign.w / (MP.roofSign.y1 - MP.roofSign.y0)) - 1) < 0.1);
  assert.ok(Math.abs(ratio(ATLAS.stucco) / (MP.entrance.stucco.w / (MP.entrance.stucco.y1 - MP.entrance.stucco.y0)) - 1) < 0.1);
  assert.equal(ratio(ATLAS.badge), 1);
  const was = QUALITY.simpleMaterials;
  for (const simple of [false, true]) {
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildMountainPlaza(scene);
    assert.equal(group.userData.terrain, 'absolute');
    const names = group.children.map((m) => m.name).sort();
    assert.deepEqual(names, ['Mountain Plaza balcony', 'Mountain Plaza cloth', 'Mountain Plaza decal', 'Mountain Plaza glass', 'Mountain Plaza plaster', 'Mountain Plaza roof', 'Mountain Plaza trim']);
    let tris = 0;
    for (const m of group.children) {
      const p = m.geometry.attributes.position;
      assert.ok(p.count > 0);
      tris += p.count / 3;
      for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > MP.base - 1.2 && p.array[i] < 46.5, `${m.name}: a height of ${p.array[i]}`);
      if (simple) {
        // the phone: SIMPLE_SKINS (no procedural colour but the snow roof's and the windowed bands'), the trim's vertex
        // colours, the decal's texture
        const mat = m.material;
        assert.ok(/ (flag|cloth)$/.test(m.name) || (!mat.roughnessNode && !mat.normalNode && !mat.positionNode && !mat.metalnessNode), `${m.name}: a short shader`);
      }
    }
    assert.ok(tris < 12000, `${tris} triangles`);
    // the one collider: the east slab's stair tower, at world heights, a thin box along the south face
    assert.equal(colliders.length, 1);
    for (const c of colliders) {
      assert.ok(Number.isFinite(c.baseY) && c.maxY > c.minY && c.minY === c.baseY && c.maxY <= part('east').top);
      assert.ok(c.obb.hz < 0.5 && c.obb.hx > 1);
      assert.ok(Math.hypot(c.obb.cx - (MP.tower.a[0] + MP.tower.b[0]) / 2, c.obb.cz - (MP.tower.a[1] + MP.tower.b[1]) / 2) < 2);
    }
  }
  QUALITY.simpleMaterials = was;
});
