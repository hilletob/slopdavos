import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import {
  HOUSES, STOREY, VIEWS, WIN, insideQuarter, isFlat, onWall, outlineWalls, pointInRing, ringArea2, roofAt, roofPlane,
  storeyOf, wallFoot, wallOf, wallOn, wallTop
} from '../js/boertjistrasse-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { groundHeight } from '../js/terrain.js';

// (the street's box: every house, its roads and its neighbours inside)
const BOX = { x0: -20, x1: 380, z0: -1420, z1: -1080 };
const inBox = (x, z) => x > BOX.x0 && x < BOX.x1 && z > BOX.z0 && z < BOX.z1;
const osmRing = (id) => {
  const b = DAVOS_DATA.buildings.find((q) => q.id === id);
  if (!b) return null;
  const r = [];
  for (let i = 0; i < b.ring.length; i += 2) r.push([b.ring[i], b.ring[i + 1]]);
  return r;
};
const IDS = ['w118240334', 'w118240515', 'w118240348', 'w118240651', 'w118240668', 'w118240585', 'w118240350', 'w118240541',
  'w118240382', 'w118240519', 'w118240325', 'w118240570', 'w1527742195', 'w921853332', 'w118240576', 'w118240596', 'w118240397',
  'w118240608', 'w118240354', 'w118240346', 'w118240409', 'w118240338', 'w118240554', 'w118240565'];
// (the distance from a point to a ring's edges)
const toRing = (ring, x, z) => {
  let d = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
    const t = L2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)) : 0;
    d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return d;
};
// (strictly inside a ring: on its edge does not count, two houses share a wall)
const inside = (ring, x, z) => pointInRing(ring, x, z) && toRing(ring, x, z) > 0.05;
// the outer walls of a house's outline: those whose outside is no other house of the street (the shed against the chalet)
const outerWalls = (h) => outlineWalls(h).filter((F) => !HOUSES.some((q) => q !== h && pointInRing(q.outline, ...onWall(F, F.len / 2, 0.3))));

test('the street: its twenty-four houses, each excluding its surveyed batches, none twice, the neighbours\' kept', () => {
  assert.deepEqual(HOUSES.map((h) => h.id).sort(), [...IDS].sort());
  const all = HOUSES.flatMap((h) => h.exclude);
  for (const e of all) assert.ok(e.r > 0 && e.r <= 3 && Number.isFinite(e.x) && Number.isFinite(e.z));
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    assert.ok(Math.hypot(all[i].x - all[j].x, all[i].z - all[j].z) > 0.5, 'a batch excluded twice');
  }
  // the streamed batches left alone: the flat slabs beside the houses, the annex north of the white house (w1527839869),
  // the box by the Hohe Promenade the Hohe Promenade's module takes care of
  const kept = [[22.6, -1159.2], [24.8, -1180.2], [188.4, -1263.7], [188.5, -1263.3], [182.3, -1277.5], [156.8, -1150.3],
    [156.8, -1149.5], [238.4, -1151]];
  for (const [x, z] of kept) for (const e of all) assert.ok(Math.hypot(e.x - x, e.z - z) >= e.r, `the batch at ${x}, ${z} excluded`);
  for (const h of HOUSES) {
    const own = osmRing(h.id);
    assert.ok(own, `${h.id} in OpenStreetMap`);
    // (a batch's centre inside its outline or on its edge: a wing's survey reaches a little past OpenStreetMap's wall)
    for (const e of h.exclude) assert.ok(pointInRing(h.outline, e.x, e.z) || toRing(h.outline, e.x, e.z) < 0.5, `${h.id}: a batch outside its outline`);
    const [cx, cz] = own.reduce(([a, b], [x, z]) => [a + x / own.length, b + z / own.length], [0, 0]);
    assert.ok(toRing(h.outline, cx, cz) < 3 || pointInRing(h.outline, cx, cz), `${h.id}: its outline away from OSM's`);
  }
});

test('the outlines: of some size, simple, the walls facing out, a metre out of each clear of every house', () => {
  for (const h of HOUSES) {
    const ring = h.outline, n = ring.length;
    assert.ok(n >= 3 && Math.abs(ringArea2(ring)) / 2 > 8 && Math.abs(ringArea2(ring)) / 2 < 2500, `${h.id}: an outline's size`);
    const cross = (p, q, r, s) => {
      const d = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      return d(p, q, r) * d(p, q, s) < -1e-9 && d(r, s, p) * d(r, s, q) < -1e-9;
    };
    for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      assert.ok(!cross(ring[i], ring[(i + 1) % n], ring[j], ring[(j + 1) % n]), `${h.id}: an outline crossing itself`);
    }
    for (const F of outlineWalls(h)) {
      if (F.len < 1.5) continue;
      assert.ok(!pointInRing(ring, ...onWall(F, F.len / 2, 0.2)), `${h.id}: a step out of a wall leaves the outline`);
      assert.ok(pointInRing(ring, ...onWall(F, F.len / 2, -0.2)), `${h.id}: a step back is inside`);
    }
  }
  // no two houses overlap (a step into one is in no other)
  for (const h of HOUSES) for (const F of outlineWalls(h)) {
    if (F.len < 1) continue;
    const [x, z] = onWall(F, F.len / 2, -0.4);
    for (const q of HOUSES) if (q !== h) assert.ok(!inside(q.outline, x, z), `${h.id} overlapping ${q.id} at ${x.toFixed(1)}, ${z.toFixed(1)}`);
  }
  // a metre out of every outer wall of 2 m or more: outside every outline and clear of them by more than the player's half
  // width (a niche narrower than the player leaves a wall to walk into)
  for (const h of HOUSES) for (const F of outerWalls(h)) {
    if (F.len < 2) continue;
    const [x, z] = onWall(F, F.len / 2, 1);
    for (const q of HOUSES) {
      assert.ok(!pointInRing(q.outline, x, z), `${h.id}: 1 m out of a wall at ${x.toFixed(1)}, ${z.toFixed(1)} inside ${q.id}`);
      assert.ok(toRing(q.outline, x, z) > 0.48, `${h.id}: 1 m out of a wall at ${x.toFixed(1)}, ${z.toFixed(1)} ${toRing(q.outline, x, z).toFixed(2)} m from ${q.id}`);
    }
  }
});

test('the walls and roofs: the survey\'s, finite, tops over feet, roofs planar and over the floor, the walls under a roof', () => {
  for (const h of HOUSES) {
    assert.ok(Number.isFinite(h.base) && h.base < h.floor + 0.01, `${h.id}: the walls reach under the floor`);
    assert.ok(storeyOf(h) > 2.6 && storeyOf(h) < 3.3, `${h.id}: a storey of ${storeyOf(h)}`);
    assert.ok(h.walls.length >= 3 && h.roofs.length >= 1);
    for (const W of h.walls) {
      const F = wallOf(W);
      assert.ok(F.len > 0.05 && Number.isFinite(F.len), `${h.id}: a wall of no length`);
      for (const q of [W.top, W.bot || []]) for (const [s, y] of q) assert.ok(Number.isFinite(s) && Number.isFinite(y) && s >= -1e-6 && s <= F.len + 0.01);
      let up = false;
      for (let s = 0; s <= F.len; s += 0.25) up ||= wallTop(W, s) > wallFoot(h, W, s) + 0.5;
      assert.ok(up, `${h.id}: a wall at ${W.on[0]} no higher than its foot`);
      // (its top under one of the house's roofs or meeting one: a step in from its middle)
      const [x, z] = onWall(F, F.len / 2, -0.3);
      assert.ok(roofAt(h, x, z) > h.floor, `${h.id}: a wall at ${x.toFixed(1)}, ${z.toFixed(1)} under no roof`);
    }
    for (const P of h.roofs) {
      assert.ok(P.length >= 3 && P.every((q) => q.length === 3 && q.every(Number.isFinite)), `${h.id}: a roof's points`);
      const { n, p } = roofPlane(P);
      assert.ok(n[1] > 0.2, `${h.id}: a roof steeper than 78°`);
      for (const q of P) assert.ok(Math.abs(n[0] * (q[0] - p[0]) + n[1] * (q[1] - p[1]) + n[2] * (q[2] - p[2])) < 0.08, `${h.id}: a roof not planar`);
      assert.ok(Math.max(...P.map((q) => q[1])) > h.floor + 1.5, `${h.id}: a roof at its floor`);
    }
    assert.ok(h.roofs.some((P) => !isFlat(P)) || h.style === 'flat', `${h.id}: a pitched house without a pitched roof`);
  }
});

test('the balconies on storeys\' feet and under the roofs, the doors on their walls at the ground', () => {
  assert.ok(WIN.lo > 0.5 && WIN.hi < STOREY - 0.4);
  for (const h of HOUSES) {
    for (const Bl of h.balconies || []) {
      const W = wallOn(h, Bl.on);
      assert.ok(W, `${h.id}: a balcony on no wall`);
      const F = wallOf(W);
      assert.ok(Bl.s0 >= 0 && Bl.s1 <= F.len + 1e-6 && Bl.s1 - Bl.s0 > 1.5 && Bl.depth > 0.5 && Bl.depth < 2.5);
      assert.ok(!pointInRing(h.outline, ...onWall(F, (Bl.s0 + Bl.s1) / 2, 0.5)), `${h.id}: a balcony facing in`);
      for (const y of Bl.floors) {
        const k = (y - h.floor) / storeyOf(h);
        assert.ok(Math.abs(k - Math.round(k)) < 1e-3 && k > 1 - 1e-6, `${h.id}: a balcony at ${y} off the storeys`);
        for (const s of [Bl.s0, (Bl.s0 + Bl.s1) / 2, Bl.s1]) {
          assert.ok(wallTop(W, s) > y + 2.2, `${h.id}: a balcony at ${y} over its wall's top`);
          assert.ok(groundHeight(...onWall(F, s, Bl.depth)) < y - 0.5, `${h.id}: a balcony at ${y} in the ground`);
        }
      }
    }
    for (const D of h.doors || []) {
      const W = wallOn(h, D.on);
      assert.ok(W, `${h.id}: a door on no wall`);
      const F = wallOf(W);
      assert.ok(D.s - D.w / 2 > 0 && D.s + D.w / 2 < F.len, `${h.id}: a door off its wall`);
      const g = groundHeight(...onWall(F, D.s, 0.8));
      assert.ok(wallTop(W, D.s) > g + 2.5 && wallFoot(h, W, D.s) < g, `${h.id}: a door's wall too low or floating at ${D.s}`);
    }
  }
});

test('the streets, the neighbours, the missions: nothing of the street on them', async () => {
  const mine = new Set(IDS);
  // (OpenStreetMap's other buildings: a step 1.5 m into the outlines is in none of them)
  const others = DAVOS_DATA.buildings.filter((b) => !mine.has(b.id)).map((b) => osmRing(b.id)).filter((r) => r.some(([x, z]) => inBox(x, z)));
  assert.ok(others.length > 8);
  for (const h of HOUSES) for (const F of outlineWalls(h)) {
    if (F.len < 1) continue;
    const [x, z] = onWall(F, F.len / 2, -1.5);
    for (const o of others) assert.ok(!pointInRing(o, x, z), `${h.id} at ${x.toFixed(1)}, ${z.toFixed(1)} inside a neighbour`);
  }
  // the roads, paths and steps clear of the outlines (every 0.5 m along each, its half width out) and of the balconies
  const roads = DAVOS_DATA.roads.filter((r) => r.pts.some((v, i) => i % 2 === 0 && inBox(v, r.pts[i + 1])));
  assert.ok(roads.filter((r) => r.name === 'Börtjistrasse').length >= 2 && roads.some((r) => r.name === 'Hohe Promenade'));
  const decks = HOUSES.flatMap((h) => (h.balconies || []).map((Bl) => {
    const F = wallOf(wallOn(h, Bl.on));
    return [onWall(F, Bl.s0, 0), onWall(F, Bl.s1, 0), onWall(F, Bl.s1, Bl.depth), onWall(F, Bl.s0, Bl.depth)];
  }));
  for (const r of roads) for (let i = 0; i + 3 < r.pts.length; i += 2) {
    const [ax, az, bx, bz] = r.pts.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az), half = (r.width || 3) / 2;
    for (let s = 0; s <= L; s += 0.5) for (const o of [-half, 0, half]) {
      const x = ax + ((bx - ax) * s) / L - ((bz - az) / L) * o, z = az + ((bz - az) * s) / L + ((bx - ax) / L) * o;
      if (!inBox(x, z)) continue;
      assert.ok(!insideQuarter(x, z), `${r.name || r.kind} at ${x.toFixed(1)}, ${z.toFixed(1)} inside a house`);
      for (const d of decks) assert.ok(!pointInRing(d, x, z), `${r.name || r.kind} at ${x.toFixed(1)}, ${z.toFixed(1)} under a balcony`);
    }
  }
  // the missions' doors and starts near the street stay outside it
  const dir = new URL('../js/', import.meta.url);
  const points = [];
  const walk = (v, depth) => {
    if (!v || typeof v !== 'object' || depth > 5) return;
    if (typeof v.x === 'number' && typeof v.z === 'number') points.push([v.x, v.z]);
    for (const k of Object.keys(v)) walk(v[k], depth + 1);
  };
  for (const f of readdirSync(dir).filter((n) => /^missions-data-.*\.js$/.test(n))) {
    let mod;
    try { mod = await import(new URL(f, dir)); } catch { continue; }
    for (const k of Object.keys(mod)) if (typeof mod[k] === 'object') walk(mod[k], 0);
  }
  assert.ok(points.length > 20, 'the missions\' places read');
  for (const [x, z] of points.filter(([x, z]) => inBox(x, z))) assert.ok(!insideQuarter(x, z), `a mission's place at ${x}, ${z} inside a house`);
  // the camera spots: on the ground, outside the houses, nothing of the slope between them and what they look at
  for (const [k, [px, py, pz, tx, ty, tz]] of Object.entries(VIEWS)) {
    assert.ok(!insideQuarter(px, pz) && Math.abs(py - groundHeight(px, pz) - 1.7) < 0.3, `the view ${k}`);
    for (let t = 0.05; t < 0.8; t += 0.05) assert.ok(groundHeight(px + (tx - px) * t, pz + (tz - pz) * t) < py + (ty - py) * t, `the view ${k} into the slope`);
  }
});

test('the street in Node: every vertex finite, every normal a unit, six meshes, the phone\'s materials plain, no blind wall, the outlines registered', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  for (const k of Object.keys(SIMPLE_SKINS)) { const f = SIMPLE_SKINS[k]; SIMPLE_SKINS[k] = (...a) => { const m = f(...a); m.userData.simpleSkin = k; return m; }; }
  const { buildBoertjistrasse, skirtWalls, wallLayout } = await import('../js/boertjistrasse.js');
  for (const h of HOUSES) assert.deepEqual(SURVEYED_FOOTPRINTS.get(h.id), [h.outline]);
  // no wall longer than 6 m and standing more than 4 m out of the ground without a window (the walls the survey closes
  // between two roofs too)
  for (const h of HOUSES) for (const W of [...h.walls, ...h.roofs.flatMap((P) => skirtWalls(h, P))]) {
    // (but the stone ends of the new blocks, which their photographs show blind)
    if (W.closed && W.colour) continue;
    const L = wallLayout(h, W);
    if (L.F.len <= 6) continue;
    let g = -Infinity;
    for (let s = 0; s <= L.F.len; s += 0.5) g = Math.max(g, groundHeight(...onWall(L.F, s, 0.3)), wallFoot(h, W, s));
    if (Math.max(...L.top) - g <= 4) continue;
    assert.ok(L.pieces.some((P) => Number.isFinite(P.win0) && P.bandTop >= P.win0), `${h.id}: a blind wall at ${W.on[0]}`);
  }
  for (const simple of [false, true]) {
    const { QUALITY } = await import('../js/quality.js');
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildBoertjistrasse(scene);
    QUALITY.simpleMaterials = was;
    assert.equal(group.userData.terrain, 'absolute');
    assert.deepEqual(colliders, []);
    const names = group.children.map((m) => m.name.replace('Börtjistrasse ', '')).sort();
    assert.deepEqual(names, ['brown', 'glass', 'roof', 'tiles', 'trim', 'walls']);
    let tris = 0;
    for (const m of group.children) {
      const M = m.material;
      assert.ok(M, `${m.name}: a material`);
      if (simple) {
        const procedural = M.colorNode || M.emissiveNode || M.roughnessNode || M.normalNode || M.positionNode;
        assert.ok(M.userData.simpleSkin || !procedural, `${m.name}: a full shader on the phone`);
      }
      const g = m.geometry, p = g.attributes.position, nr = g.attributes.normal.array;
      assert.ok(p.count > 0);
      tris += (g.index ? g.index.count : p.count) / 3;
      for (const name of Object.keys(g.attributes)) {
        const a = g.attributes[name].array;
        for (let i = 0; i < a.length; i++) assert.ok(Number.isFinite(a[i]), `${m.name}: a ${name} not finite`);
        if (name === 'color' || name === 'aHalf') assert.equal(g.attributes[name].count, p.count);
      }
      for (let i = 0; i < nr.length; i += 3) assert.ok(Math.abs(Math.hypot(nr[i], nr[i + 1], nr[i + 2]) - 1) < 1e-3, `${m.name}: a normal not a unit at vertex ${i / 3}`);
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > 20 && p.array[i] < 175, `${m.name}: a height of ${p.array[i]}`);
      for (let i = 0; i < p.array.length; i += 3) assert.ok(inBox(p.array[i], p.array[i + 2]), `${m.name}: a vertex off the street`);
    }
    assert.ok(tris < 90000, `${tris} triangles`);
  }
});
