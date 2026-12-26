import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  SEEBUEL, bays, coverAlong, groundOutlines, onWall, outwardRing, part, partTop, pointInRing, ringArea2, roofY, staffOutlines, topAt, wallOf,
  wallStyle, wallTops
} from '../js/seebuel-data.js';
import { groundHeight } from '../js/terrain.js';

// (the house as its data have it; how it comes down onto the measured roof: tests/house-settle.test.mjs)
globalThis.HOUSES_AS_SURVEYED = true;

const inAny = (x, z) => SEEBUEL.parts.some((p) => pointInRing(p.ring, x, z));
const walls = (p) => p.ring.map((a, i) => ({ i, a, b: p.ring[(i + 1) % p.ring.length], F: wallOf(p.id, i) }));
// OpenStreetMap's footprints (w75576246 the hotel, w1528049839 the low house; js/davos-geodata.js)
const OSM = [[1771.2, -3277.5], [1777.9, -3278.7], [1777.6, -3280.1], [1790.8, -3282.4], [1790.6, -3283.4], [1797.6, -3284.6], [1798.2, -3281.5], [1800.8, -3282.8],
  [1803.9, -3284.3], [1803.2, -3285.7], [1818.1, -3293.4], [1822.3, -3284.6], [1823.7, -3281.6], [1808, -3273.7], [1805.4, -3272.4], [1808.1, -3266.8], [1799.1, -3262.4],
  [1801.2, -3258.1], [1798.8, -3256.5], [1796.3, -3255.5], [1794, -3255], [1792, -3254.8], [1789.8, -3254.8], [1788.1, -3254.9], [1786.9, -3255.2], [1787.3, -3259.4],
  [1789.7, -3259.5], [1789.5, -3263.8], [1795.4, -3264.7], [1795.3, -3266.4], [1781.3, -3263.9], [1781.1, -3264.7], [1775.6, -3263.7], [1775, -3267.1], [1773.5, -3266.8],
  [1772.1, -3274.5], [1771.8, -3274.5]];
const OSM_STAFF = [[1818.1, -3293.4], [1817, -3295.7], [1822.9, -3298.6], [1828.3, -3287.4], [1822.3, -3284.6]];

test('the volumes: outlines of some size, every wall facing out, the survey\'s buildings inside them', () => {
  for (const p of SEEBUEL.parts) {
    assert.ok(Math.abs(ringArea2(p.ring)) / 2 > 60, `${p.id}: an outline of some size`);
    assert.equal(outwardRing(p.ring), p.ring, `${p.id}: listed as wallFrame wants it (outside on the left of a → b)`);
    for (const { i, F } of walls(p)) {
      if (F.len < 1) continue;
      const [x, z] = onWall(F, F.len / 2, 0.2), [xi, zi] = onWall(F, F.len / 2, -0.2);
      assert.ok(!pointInRing(p.ring, x, z) && pointInRing(p.ring, xi, zi), `${p.id} wall ${i} faces out`);
    }
    assert.ok(p.base < p.floor);
  }
  // every swissBUILDINGS3D building left out stands in the rebuilt outlines
  for (const e of SEEBUEL.exclude) assert.ok(inAny(e.x, e.z) && e.r <= 3, `${e.x}, ${e.z}`);
  // the surveyed walls lie near OSM's footprints (within 1.6 m)
  const nearRing = (r, x, z, d = 1.6) => r.some((q, i) => {
    const s = r[(i + 1) % r.length], dx = s[0] - q[0], dz = s[1] - q[1], t = Math.max(0, Math.min(1, ((x - q[0]) * dx + (z - q[1]) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(q[0] + t * dx - x, q[1] + t * dz - z) < d;
  });
  for (const r of groundOutlines()) for (const [x, z] of r) assert.ok(pointInRing(OSM, x, z) || nearRing(OSM, x, z) || inAny(x, z), `${x}, ${z}`);
  // (the low house's west end: OSM's stands 2.1 m east of the surveyed walls there)
  for (const [x, z] of staffOutlines()[0]) assert.ok(pointInRing(OSM_STAFF, x, z) || nearRing(OSM_STAFF, x, z, 2.5), `the low house ${x}, ${z}`);
});

test('the walls the player meets: the hotel\'s four outlines on the ground, the low house\'s one; they touch, they do not overlap much', () => {
  assert.equal(groundOutlines().length, 4);
  assert.equal(staffOutlines().length, 1);
  // a grid over the site: a point lies in at most one outline (but along their shared walls)
  for (let x = 1772; x < 1828; x += 0.7) {
    for (let z = -3298; z < -3254; z += 0.7) {
      const n = [...groundOutlines(), ...staffOutlines()].filter((r) => pointInRing(r, x, z)).length;
      if (n > 1) {
        // (the chalet's corner over the See Café block: the survey's upper outline reaches 0.7 m over it)
        assert.ok(pointInRing(part('chalet').ring, x, z) && pointInRing(part('cafe').ring, x, z), `${x.toFixed(1)}, ${z.toFixed(1)}`);
      }
    }
  }
});

test('the roofs as surveyed: the ridges, the walls\' tops under them, the eaves standing out over the walls', () => {
  assert.ok(Math.abs(roofY(1789.9, -3274, 'chalet') - 33.57) < 0.05, 'the chalet\'s ridge');
  assert.ok(Math.abs(roofY(1777, -3271.6, 'chalet') - 32.6) < 0.15, 'the west wing\'s ridge');
  assert.ok(Math.abs(roofY(1813.4, -3284.1, 'wing') - 24.73) < 0.05, 'the new wing\'s ridge');
  assert.ok(Math.abs(roofY(1821.7, -3291.4, 'staff') - 21.16) < 0.05, 'the low house\'s ridge');
  for (const p of SEEBUEL.parts.filter((q) => q.roof)) {
    const ys = SEEBUEL.roofs[p.roof].flatMap((t) => [t[1], t[4], t[7]]), lo = Math.min(...ys), hi = Math.max(...ys);
    for (const { i, F } of walls(p)) {
      if (F.len < 0.5) continue;
      for (const t of wallTops(F, p)) assert.ok(t.y > lo - 0.5 && t.y < hi, `${p.id} wall ${i}: a top at ${t.y}`);
      // the eaves and verges stand out over the outer walls (where no other part stands against them)
      if (F.len > 2 && coverAlong(p, F) === -Infinity) assert.ok(roofY(...onWall(F, F.len / 2, 0.3), p.roof) !== null, `${p.id} wall ${i}: the roof overhangs it`);
    }
  }
  // the chalet's south gable peaks under the ridge's end
  const S = wallOf('chalet', 5), tops = wallTops(S, part('chalet'));
  assert.ok(Math.max(...tops.map((t) => t.y)) > 33.0);
  assert.ok(topAt(tops, 0) < 29.2 && topAt(tops, S.len) < 32, 'the gable\'s rakes come down to its corners');
  // the two roofs of the chalet meet on the main house's slope: no slot open under the west wing's valleys
  for (const [x, z] of [[1784.2, -3270.2], [1783.1, -3275.9]]) {
    const ys = SEEBUEL.roofs.chalet.filter((t) => {
      const [ax, , az, bx, , bz, cx, , cz] = t, d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
      return l1 > -0.02 && l2 > -0.02 && 1 - l1 - l2 > -0.02;
    });
    assert.ok(ys.length >= 2, 'both roofs at the valley');
  }
});

test('the floors add up to the surveyed heights; the faces where the photographs show them', () => {
  const eaves = (p) => Math.min(...SEEBUEL.roofs[p.roof].flatMap((t) => [t[1], t[4], t[7]]));
  const chalet = part('chalet'), wing = part('wing'), staff = part('staff'), annex = part('annex'), cafe = part('cafe');
  assert.ok(Math.abs(chalet.floor + 5 * chalet.storey - chalet.loft) < 1e-9, 'five floors under the chalet\'s loft');
  assert.ok(chalet.loft <= eaves(chalet) + 0.05 && chalet.loft > eaves(chalet) - 0.5);
  assert.ok(Math.abs(wing.floor + 4 * wing.storey - 22.24) < 0.2, 'four floors under the wing\'s eaves');
  assert.ok(Math.abs(staff.floor + 3 * staff.storey - eaves(staff)) < 0.1, 'three floors under the low house\'s eaves');
  assert.ok(Math.abs(annex.floor + 4 * annex.storey - annex.top) < 0.1, 'four floors in the annex');
  assert.ok(cafe.top - (cafe.floor + 2 * cafe.storey) > 2.6, 'the See Café\'s top floor under its roof');
  // the chalet's south gable, the See Café, the wing's front face the lake (south, bigger z); the entrance the road
  assert.ok(wallOf('chalet', 5).n[1] > 0.9 && wallOf('chalet', 3).n[1] > 0.9);
  assert.ok(wallOf('cafe', SEEBUEL.seeCafe.wall).n[1] > 0.8);
  assert.ok(wallOf('wing', 0).n[1] > 0.8 && wallOf('staff', 1).n[1] > 0.8);
  assert.ok(wallOf(SEEBUEL.entrance.part, SEEBUEL.entrance.wall).n[1] < -0.8, 'the entrance faces the road (north)');
  // the skins: the chalet's plaster with its loft in boards, the wing's front in boards, its back plaster
  assert.equal(wallStyle('chalet', 5, 2, 19.4).bucket, 'plaster');
  assert.equal(wallStyle('chalet', 5, 5, chalet.loft).bucket, 'timber');
  assert.equal(wallStyle('wing', 0, 1, 12.81).bucket, 'timber');
  assert.equal(wallStyle('wing', 3, 1, 12.81).bucket, 'plaster');
  assert.equal(wallStyle('cafe', SEEBUEL.seeCafe.wall, 2, 17.14).windows, false, 'the name\'s floor without windows');
});

test('the balconies, the pavilion, the See Café and the entrance on their walls', () => {
  for (const bc of SEEBUEL.balconies) {
    const p = part(bc.part), F = wallOf(bc.part, bc.wall);
    assert.ok(F.len - bc.s0 - bc.s1 > 3, `${bc.part} wall ${bc.wall}: a balcony of some length`);
    for (const y of bc.floors) {
      const k = (y - p.floor) / p.storey;
      assert.ok(Math.abs(k - Math.round(k)) < 0.01 && k > 0.99, `${bc.part}: a balcony at a floor (${y})`);
      assert.ok(y + 1.1 < Math.min(...wallTops(F, p).map((t) => t.y)) + 0.5, 'under the eaves');
      assert.ok(y - 0.2 > groundHeight(...onWall(F, F.len / 2, bc.out)) + 1.5, 'over the ground');
    }
  }
  // the pavilion's glazed walls: the curved front and its ends, facing the terrace
  for (const i of SEEBUEL.pavilion.walls) assert.ok(wallOf('cafe', i).n[1] > 0.3 || Math.abs(wallOf('cafe', i).n[0]) > 0.9);
  const Pv = SEEBUEL.pavilion;
  assert.ok(SEEBUEL.deck.y + Pv.glass + Pv.fascia < part('cafe').top - 1);
  // the See Café's name within its wall, on its top floor (no windows there)
  const S = SEEBUEL.seeCafe, F = wallOf('cafe', S.wall), cafe = part('cafe');
  assert.ok(S.name.w < F.len - 1 && S.name.y0 > cafe.floor + 2 * cafe.storey + 0.3 && S.name.y1 < cafe.top - 0.3);
  assert.ok(S.awnings.y < cafe.floor + 2 * cafe.storey && bays(0, F.len).length >= 2);
  // the entrance: doors and panel within the annex's north wall, the band over them, its posts outside the house
  const E = SEEBUEL.entrance, G = wallOf(E.part, E.wall);
  assert.ok(E.doors[0] > 0.3 && E.doors[1] < E.panel[0] && E.panel[1] < G.len - 0.3);
  assert.ok(E.band.y0 > E.floor + 2.45 && E.band.y1 > E.band.y0);
  const ground = groundHeight(...onWall(G, (E.doors[0] + E.doors[1]) / 2, 1.0));
  assert.ok(Math.abs(E.floor - ground) < 0.5, `the doors a step over the road (${ground.toFixed(2)})`);
  assert.ok(E.floor - ground > 0, 'the floor over the road');
  for (const s of E.posts) assert.ok(!inAny(...onWall(G, s, E.band.out - 0.2)));
});

test('the terrace, the sails and the banners stand outside the house, the deck over the ground', () => {
  const D = SEEBUEL.deck;
  assert.ok(Math.abs(ringArea2(D.ring)) / 2 > 50);
  const cx = D.ring.reduce((a, q) => a + q[0], 0) / D.ring.length, cz = D.ring.reduce((a, q) => a + q[1], 0) / D.ring.length;
  assert.ok(!inAny(cx, cz) && pointInRing(D.ring, cx, cz));
  for (const [x, z] of D.ring) assert.ok(groundHeight(x, z) < D.y + 0.3 && groundHeight(x, z) > D.y - 0.9, `the deck at ${x}, ${z}: ${groundHeight(x, z).toFixed(2)}`);
  for (const [x, z] of SEEBUEL.parasols) assert.ok(pointInRing(D.ring, x, z) && !inAny(x, z));
  for (const sail of SEEBUEL.sails) for (const [x, z, h] of sail) assert.ok(!inAny(x, z) && !pointInRing(D.ring, x, z) && h > 2 && h < 4);
  const F = wallOf('cafe', SEEBUEL.seeCafe.wall), Bn = SEEBUEL.banners;
  for (const s of Bn.s) assert.ok(!inAny(...onWall(F, s, Bn.o)) && !inAny(...onWall(F, s + Bn.w, Bn.o)) && s + Bn.w < F.len + 1);
});

test('no mission\'s door or start stands in or right before the rebuilt walls', () => {
  // (every "x: …, z: …" pair in the missions' data within 60 m of the hotel)
  const dir = new URL('../js/', import.meta.url);
  let checked = 0;
  for (const name of fs.readdirSync(dir).filter((f) => /^missions-data.*\.js$/.test(f))) {
    const text = fs.readFileSync(new URL(name, dir), 'utf8');
    for (const m of text.matchAll(/x:\s*(-?\d+(?:\.\d+)?),\s*z:\s*(-?\d+(?:\.\d+)?)/g)) {
      const x = Number(m[1]), z = Number(m[2]);
      if (Math.hypot(x - 1798, z + 3276) > 60) continue;
      checked++;
      for (let a = 0; a < 8; a++) assert.ok(!inAny(x + Math.cos(a) * 0.8, z + Math.sin(a) * 0.8), `${name}: ${x}, ${z}`);
    }
  }
  // (none at the time of writing: the test guards the ones to come)
  assert.ok(Number.isInteger(checked));
});

test('the building in Node: every vertex finite, six meshes, simple skins on the phone, walls facing out, the poles\' colliders', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { buildSeebuel, ATLAS } = await import('../js/seebuel.js');
  const { QUALITY } = await import('../js/quality.js');
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { SHOP_EXCLUSIONS } = await import('../js/shops.js');
  assert.deepEqual(SURVEYED_FOOTPRINTS.get(SEEBUEL.osm), groundOutlines());
  assert.deepEqual(SURVEYED_FOOTPRINTS.get(SEEBUEL.staffOsm), staffOutlines());
  assert.ok(SHOP_EXCLUSIONS.has(SEEBUEL.osm));
  // the atlas' cells inside it and apart
  const cells = Object.values(ATLAS);
  for (const [x, y, w, h] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= 1024 && y + h <= 512);
  for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
    const [a, b] = [cells[i], cells[j]];
    assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1], 'cells apart');
  }
  for (const simple of [false, true]) {
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const made = new Set();
    const keep = {};
    for (const k of Object.keys(SIMPLE_SKINS)) { keep[k] = SIMPLE_SKINS[k]; SIMPLE_SKINS[k] = (...a) => { const m = keep[k](...a); made.add(m); return m; }; }
    let built;
    try { built = buildSeebuel(new THREE.Scene()); } finally { Object.assign(SIMPLE_SKINS, keep); QUALITY.simpleMaterials = was; }
    const { group, colliders } = built;
    assert.equal(group.userData.terrain, 'absolute');
    const names = group.children.map((m) => m.name).sort();
    assert.deepEqual(names, ['Hotel Seebüel decal', 'Hotel Seebüel flag', 'Hotel Seebüel glass', 'Hotel Seebüel plaster', 'Hotel Seebüel roof', 'Hotel Seebüel timber', 'Hotel Seebüel trim']);
    let tris = 0;
    for (const m of group.children) {
      const p = m.geometry.attributes.position;
      tris += p.count / 3;
      assert.ok(p.count > 0);
      for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > 7.5 && p.array[i] < 34, `${m.name}: a height of ${p.array[i]}`);
      if (/plaster|timber|trim/.test(m.name)) assert.equal(m.geometry.attributes.color.count, p.count, `${m.name}: a colour per vertex`);
      // the phone: every material one of SIMPLE_SKINS' but the trim's vertex colours and the decal
      if (simple && !/trim|decal|flag/.test(m.name)) assert.ok(made.has(m.material), `${m.name}: a simple skin on the phone`);
    }
    assert.ok(tris < 11000, `${tris} triangles`);
    if (simple) continue;
    // the walls' faces: vertical, facing out of the part they belong to
    for (const name of ['plaster', 'timber']) {
      const g = group.children.find((m) => m.name === `Hotel Seebüel ${name}`).geometry;
      const P = g.attributes.position.array, N = g.attributes.normal.array, H = g.attributes.aHalf.array;
      for (let t = 0; t < P.length; t += 9) {
        const cx = (P[t] + P[t + 3] + P[t + 6]) / 3, cz = (P[t + 2] + P[t + 5] + P[t + 8]) / 3;
        assert.ok(Math.abs(N[t + 1]) < 1e-6, 'a vertical face');
        const owner = SEEBUEL.parts.filter((p) => pointInRing(p.ring, cx - N[t] * 0.15, cz - N[t + 2] * 0.15));
        assert.ok(owner.some((p) => !pointInRing(p.ring, cx + N[t] * 0.15, cz + N[t + 2] * 0.15)), `${name}: facing out at ${cx.toFixed(1)}, ${cz.toFixed(1)}`);
        // a stretch with windows stands over the ground: its foot's ground half a metre out under its windows
        if (H[t / 3] > 0) {
          const y = Math.min(P[t + 1], P[t + 4], P[t + 7]);
          for (let k = 0; k < 3; k++) {
            if (Math.abs(P[t + k * 3 + 1] - y) > 0.01) continue;
            const g0 = groundHeight(P[t + k * 3] + N[t] * 0.5, P[t + k * 3 + 2] + N[t + 2] * 0.5);
            assert.ok(g0 < y + 0.8 * 0.96 - 0.15, `${name}: a window over the ground (${g0.toFixed(2)} vs ${y.toFixed(2)})`);
          }
        }
      }
    }
    const roof = group.children.find((m) => m.name === 'Hotel Seebüel roof').geometry.attributes.normal.array;
    for (let i = 1; i < roof.length; i += 3) assert.ok(roof[i] > 0.5 || Math.abs(roof[i]) < 1e-6, 'the roofs face up (the pavilion\'s skirt stands)');
    // the colliders: the canopy's posts, the parasols', the sails' and the banners' poles
    assert.equal(colliders.length, SEEBUEL.entrance.posts.length + SEEBUEL.parasols.length + SEEBUEL.sails.length * 3 + SEEBUEL.banners.s.length);
    for (const c of colliders) {
      assert.ok([c.minX, c.maxX, c.minZ, c.maxZ, c.baseY, c.minY, c.maxY].every(Number.isFinite));
      assert.ok(c.maxY > c.baseY + 1.5 && c.obb.hz <= 0.15 && c.obb.hx <= 0.15);
      assert.ok(!inAny(c.obb.cx, c.obb.cz), 'outside the outlines');
      assert.ok(c.baseY < groundHeight(c.obb.cx, c.obb.cz) + 0.4, 'from the ground (or the deck) up');
    }
  }
  // (a part's top over a point: the flat roofs and the pitched ones)
  assert.equal(partTop(part('annex'), 1805, -3278), 23.5);
  assert.ok(partTop(part('wing'), 1813.4, -3284.1) > 24);
});
