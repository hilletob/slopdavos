import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  ROOF_THICK, WINDOW_SIZES, ZENTRUM_REST, footprints, house, onWall, outwardRing, partFloorsTop, partWalls, pointInRing, ringArea2, sideDir,
  sideWall, storeyOf, stretch, unionRings, wallFrame, wallLayout
} from '../js/zentrum-rest-data.js';
import { groundHeight } from '../js/terrain.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';

// (a stand-in canvas for the module's atlas)
const noop = () => {};
const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
const { balconyFloors, buildZentrumRest, decalPlaces, ownWallColliders } = await import('../js/zentrum-rest.js');

const H = ZENTRUM_REST.houses;
const osmRing = (id) => {
  const b = DAVOS_DATA.buildings.find((o) => o.id === id);
  const r = []; for (let i = 0; i < b.ring.length; i += 2) r.push([b.ring[i], b.ring[i + 1]]);
  return r;
};
// the distance of a point from a ring's edges
const distToRing = (ring, x, z) => {
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
    best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
  }
  return best;
};
const inAnyPart = (x, z) => H.some((h) => h.parts.some((p) => pointInRing(p.ring, x, z)));

test('the houses: outlines of some size, the excluded batches under them, the floors over the ground and under the roofs', () => {
  const ids = new Set();
  for (const h of H) {
    assert.ok(!ids.has(h.id), h.id); ids.add(h.id);
    if (h.osm) assert.ok(DAVOS_DATA.buildings.some((b) => b.id === h.osm), `${h.id}: ${h.osm} is an OpenStreetMap building`);
    for (const p of h.parts) assert.ok(p.ring.length >= 3 && Math.abs(ringArea2(p.ring)) / 2 > 2, `${h.id}: a part's outline`);
    assert.ok(Math.abs(ringArea2(h.parts[0].ring)) / 2 > 50, `${h.id}: its main part of some size`);
    // (each batch it leaves out lies within one of its parts: a batch's centre)
    for (const e of h.exclude) {
      assert.equal(e.r, 3);
      assert.ok(h.parts.some((p) => pointInRing(p.ring, e.x, e.z)) || (h.osm && pointInRing(osmRing(h.osm), e.x, e.z)), `${h.id}: the batch at ${e.x}, ${e.z}`);
    }
    // the ground floor at the highest ground along the main part's walls, give or take a step, its sills over it
    let lo = Infinity, hi = -Infinity;
    for (const F of partWalls(h.parts[0])) { const L = wallLayout(h, h.parts[0], F, groundHeight); lo = Math.min(lo, L.lo); hi = Math.max(hi, L.hi); }
    const s = storeyOf(h), sill = h.foot + WINDOW_SIZES[h.style].lo * s / ZENTRUM_REST.grid.storey;
    if (h.floors > 1) assert.ok(h.foot >= hi - 0.5 && h.foot < hi + 1.4 && sill > hi + 0.1, `${h.id}: the ground floor at ${h.foot}, the ground ${lo.toFixed(2)}–${hi.toFixed(2)}`);
    if (h.floors > 1) assert.ok(s > 2.45 && s < 3.4, `${h.id}: a storey of ${s}`);
    // (no tall blind band under the main roof)
    const band = h.parts[0].top - ROOF_THICK - partFloorsTop(h, h.parts[0]);
    assert.ok(band > -0.05 && band < 1.0, `${h.id}: a band of ${band.toFixed(2)} m under the roof`);
  }
  // the heights the survey gives: the nine-storey block, the Scaletta complex's middle block, the Allod Park blocks
  assert.ok(house('kg-c').parts[0].top - house('kg-c').foot > 26);
  assert.equal(house('kg-c').floors, 9);
  assert.ok(Math.abs(house('kg-a').parts[0].top - -1.06) < 0.01 && Math.abs(house('kg-b').parts[0].top - 1.94) < 0.01);
  // (each house of the excluded batches rebuilt: gg-c's batch held gg-b, gg-e and gg-f too)
  for (const id of ['w124794956', 'w124794938', 'w225913304', 'w1529628189']) assert.ok(H.some((h) => h.osm === id), id);
});

test('the walls face outwards, the eaves reach past them, the parts on a roof stand inside their house', () => {
  for (const h of H) for (const p of h.parts) {
    const ring = outwardRing(p.ring);
    for (let i = 0; i < ring.length; i++) {
      const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
      if (F.len < 1) continue;
      const [x, z] = onWall(F, F.len / 2, 0.2), [xi, zi] = onWall(F, F.len / 2, -0.2);
      assert.ok(!pointInRing(p.ring, x, z) && pointInRing(p.ring, xi, zi), `${h.id}: part ${h.parts.indexOf(p)}'s wall ${i} faces out`);
      if (p.roof) assert.ok(pointInRing(p.roof, x, z), `${h.id}: the eaves over wall ${i}`);
    }
    if (p.up) {
      const [cx, cz] = p.ring.reduce((a, q) => [a[0] + q[0] / p.ring.length, a[1] + q[1] / p.ring.length], [0, 0]);
      assert.ok(h.parts.some((o) => o !== p && !o.up && pointInRing(o.ring, cx, cz) && o.top < p.top), `${h.id}: a part on a roof`);
    }
  }
});

test('no wall longer than 6 m and higher than 4 m over the ground stands without a window', () => {
  let walls = 0;
  for (const h of H) for (const p of h.parts) {
    if (p.up || p.lawn) continue; // (a garage under a lawn has none)
    for (const F of partWalls(p)) {
      const L = wallLayout(h, p, F, groundHeight);
      if (L.lo >= p.top - 0.3) continue; // (buried: not drawn)
      if (F.len <= 6 || p.top - L.lo <= 4) continue;
      walls++;
      assert.ok(L.windows > 0, `${h.id}: the wall of ${F.len.toFixed(1)} m at ${onWall(F, F.len / 2).map((c) => c.toFixed(1))} has no window`);
      // (its windows start over the ground: no pane cut by it, piece by piece down a slope)
      for (const q of L.pieces) assert.ok(q.open + WINDOW_SIZES[h.style].lo * storeyOf(h) / ZENTRUM_REST.grid.storey > q.hi + 0.1, `${h.id}: a sill over the ground`);
    }
  }
  assert.ok(walls > 60, `${walls} walls`);
});

test('the balconies, towers, shop fronts, garages and doors lie on walls facing where the photographs (or the guess) have them', () => {
  for (const h of H) {
    for (const b of h.balconies || []) {
      const F = sideWall(h, b.side, b.part || 0, b.near);
      assert.ok(F, `${h.id}: a ${b.side} wall`);
      const d = sideDir(b.side);
      assert.ok(F.n[0] * d[0] + F.n[1] * d[1] > 0.64);
      const [s0, s1] = stretch(F, b);
      assert.ok(s0 >= 0 && s1 <= F.len + 1e-9 && s1 - s0 > 2, `${h.id}: ${b.side} balconies within the wall`);
      // (on floors over the ground floor, head room under each, all under the roof)
      const g = Math.max(...[s0, (s0 + s1) / 2, s1].map((s) => groundHeight(...onWall(F, s, b.out))));
      const floors = balconyFloors(h, h.parts[b.part || 0], b, g);
      assert.ok(floors.length >= 1, `${h.id}: balconies on some floor`);
      for (const k of floors) {
        const y = h.foot + k * storeyOf(h);
        assert.ok(y - 0.2 - g > 2.3 && y + 1.05 < h.parts[b.part || 0].top - ROOF_THICK, `${h.id}: the ${b.side} balcony on floor ${k}`);
      }
    }
    for (const key of ['door', 'shopfront', 'shopfront2', 'lettering', 'sign', 'garages']) {
      const S = h[key];
      if (!S) continue;
      const F = sideWall(h, S.side, S.part || 0, S.near);
      assert.ok(F && F.len > 3, `${h.id}: its ${key}'s wall`);
      const s = (S.at ?? ((S.from ?? 0) + (S.to ?? 1)) / 2) * F.len;
      // (before it nothing of the house: not a wall shared with another part)
      const [x, z] = onWall(F, s, 1.2);
      assert.ok(!inAnyPart(x, z), `${h.id}: its ${key} opens to the outside`);
    }
    for (const T of h.towers || []) assert.ok(distToRing(h.parts[0].ring, ...T.near) < 1.5, `${h.id}: a tower at a wall`);
  }
  // the showroom's front and the name on the south (the street), the sgraffito house's shop on its north-east side
  assert.ok(sideWall(house('tl-b-hall'), 'south').n[1] > 0.8);
  assert.ok(sideWall(house('gg-c'), 'north-east').n[1] < -0.5);
  // the nine-storey block's balconies on its south-west front, eight floors of them over the ground floor
  const kc = house('kg-c'), F = sideWall(kc, 'south-west');
  assert.ok(F.n[0] < -0.5 && F.n[1] > 0.5 && F.len > 19);
});

test('the player\'s walls: one union outline per OpenStreetMap building, a step out of every wall free of them all', () => {
  const FP = footprints();
  const want = [...new Set(H.filter((h) => h.osm).map((h) => h.osm))].sort();
  assert.deepEqual([...FP.keys()].sort(), want);
  for (const [osm, rings] of FP) {
    assert.equal(rings.length, 1, osm);
    // (the union holds every part at the ground: its area theirs, each part's corners on or in it)
    const parts = H.filter((h) => h.osm === osm).flatMap((h) => h.parts.filter((p) => !p.up));
    const sum = parts.reduce((s, p) => s + Math.abs(ringArea2(p.ring)) / 2, 0), area = Math.abs(ringArea2(rings[0])) / 2;
    assert.ok(Math.abs(area - sum) < 0.01 * sum + 1, `${osm}: ${area.toFixed(1)} m² for ${sum.toFixed(1)}`);
    assert.equal(unionRings(parts.map((p) => p.ring)).length, 1, `${osm}: one loop`);
    for (const p of parts) for (const q of p.ring) assert.ok(pointInRing(rings[0], ...q) || distToRing(rings[0], ...q) < 0.2, `${osm}: a part's corner`);
  }
  const all = [...FP.values()].flat();
  for (const [osm, [ring]] of FP) {
    const R = outwardRing(ring);
    for (let i = 0; i < R.length; i++) {
      const W = wallFrame(R[i], R[(i + 1) % R.length]);
      if (W.len < 2) continue;
      const [x, z] = onWall(W, W.len / 2, 1);
      // (a wall where another outline stands before it, a neighbour touching: inside that one)
      if (all.some((r) => r !== ring && pointInRing(r, x, z))) continue;
      assert.ok(!pointInRing(ring, x, z), `${osm}: a step out of wall ${i} is outside`);
      for (const r of all) assert.ok(distToRing(r, x, z) > 0.48, `${osm}: a step out of wall ${i} clear of the walls (${distToRing(r, x, z).toFixed(2)})`);
    }
  }
});

test('the mission doors of the town stay outside these houses', async () => {
  const doors = [];
  const walk = (o, key, depth = 0) => {
    if (!o || typeof o !== 'object' || depth > 6) return;
    if (/door/i.test(key) && typeof o.x === 'number' && typeof o.z === 'number') doors.push([o.x, o.z, key]);
    for (const [k, v] of Object.entries(o)) walk(v, /door/i.test(key) ? key : k, depth + 1);
  };
  for (const f of fs.readdirSync(new URL('../js/', import.meta.url)).filter((n) => /^missions-data-.*\.js$/.test(n))) {
    const mod = await import(`../js/${f}`);
    for (const [k, v] of Object.entries(mod)) walk(v, k);
  }
  assert.ok(doors.length > 10, `${doors.length} doors`);
  for (const [x, z, key] of doors) {
    assert.ok(!inAnyPart(x, z), `${key} at ${x}, ${z} inside a house`);
    for (const h of H) for (const p of h.parts) assert.ok(distToRing(p.ring, x, z) > 1.0 || !pointInRing(p.ring, x, z), `${key} at ${x}, ${z}`);
  }
});

test('the lettering on the showroom\'s fascia, the atlas\' cells apart and within it', () => {
  const [W0, H0] = ZENTRUM_REST.atlas.size;
  assert.ok(W0 * H0 <= 1024 * 512);
  const cells = Object.values(ZENTRUM_REST.atlas.cells);
  for (const [x, y, w, h] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= W0 && y + h <= H0);
  for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
    const a = cells[i], b = cells[j];
    assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1], 'atlas cells apart');
  }
  const places = decalPlaces();
  assert.equal(places.length, 2);
  for (const D of places) {
    assert.ok(D.s0 >= 0 && D.s1 <= D.F.len && D.y1 > D.y0 + 0.3, D.key);
    assert.ok(D.F.n[1] > 0.8, `${D.key}: on the south front`);
  }
  // (the name over the upper storey's windows, on the fascia)
  const name = places.find((D) => D.key === 'salzgeber'), h = name.h;
  assert.ok(name.y0 > partFloorsTop(h, h.parts[0]) - storeyOf(h) + WINDOW_SIZES[h.style].hi * storeyOf(h) / ZENTRUM_REST.grid.storey);
});

test('the quarter in Node: five meshes, every vertex finite, unit normals, plain skins on the phone, the colliders', async () => {
  const THREE = await import('three/webgpu');
  const { QUALITY } = await import('../js/quality.js');
  for (const simple of [false, true]) {
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildZentrumRest(scene);
    QUALITY.simpleMaterials = was;
    assert.equal(group.userData.terrain, 'absolute');
    const names = group.children.map((m) => m.name.replace('Zentrum rest ', '')).sort();
    assert.deepEqual(names, ['decal', 'glass', 'roof', 'trim', 'walls']);
    let tris = 0;
    for (const m of group.children) {
      const p = m.geometry.attributes.position, n = m.geometry.attributes.normal;
      assert.ok(p.count > 0);
      tris += p.count / 3;
      for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > -30 && p.array[i] < 25, `${m.name}: a height of ${p.array[i]}`);
      for (let i = 0; i < n.count; i++) assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 1e-3, `${m.name}: a unit normal`);
      if (m.name.endsWith('walls')) assert.ok(m.geometry.attributes.color && m.geometry.attributes.aHalf);
      if (m.name.endsWith('trim')) assert.ok(m.geometry.attributes.color);
      // (the phone: SIMPLE_SKINS or a plain vertex-coloured material, the decal; no procedural shader)
      if (simple && !m.name.endsWith('decal')) assert.ok(!m.material.roughnessNode && !m.material.normalNode && !m.material.positionNode, `${m.name}: a plain skin on the phone`);
    }
    assert.ok(tris < 30000, `${tris} triangles`);
    for (const c of colliders) {
      assert.ok(Number.isFinite(c.baseY) && c.maxY > c.baseY && c.maxY - c.baseY < 12);
      assert.ok(Math.abs(c.obb.cs ** 2 + c.obb.sn ** 2 - 1) < 1e-6);
    }
    // the houses OpenStreetMap does not have: their walls as colliders where they stand over the ground
    const own = H.filter((h) => !h.osm).flatMap((h) => ownWallColliders(h));
    assert.ok(own.length >= 6 && own.every((c) => colliders.includes(c) || colliders.some((d) => d.obb.cx === c.obb.cx && d.obb.cz === c.obb.cz)));
  }
});
