import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PANORAMA_HOTEL as P, floorsFrom, groundOutlines, loggiaOn, onWall, outwardRing, pointInRing, ringArea2, volumeAt, volumes, wallFrame, wallStretches } from '../js/panorama-hotel-data.js';
import { PLAYER_STARTS } from '../js/controllers.js';
import { POST_BOXES } from '../js/missions-data-post.js';

const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
/** Is a → b (or b → a) a wall of the ring? */
const isWall = (ring, a, b) => ring.some((q, i) => { const r = ring[(i + 1) % ring.length]; return (near(q, a) && near(r, b)) || (near(q, b) && near(r, a)); });
/** The distance from a point to the ring's walls */
function distToRing(ring, x, z) {
  let d = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
    d = Math.min(d, Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz));
  }
  return d;
}

test('the volumes: outlines of some size, their roofs over the base, the floors adding up', () => {
  for (const v of volumes()) {
    assert.ok(v.ring.length >= 4 && Math.abs(ringArea2(v.ring)) / 2 > 30, `${v.id}: an outline of some size`);
    assert.ok(v.top > P.base + 5, `${v.id}: its roof over the base`);
  }
  assert.ok(Math.abs(ringArea2(P.slab.ring)) / 2 > 400, 'the slab (443 m² surveyed)');
  assert.ok(Math.abs(ringArea2(P.pavilion.ring)) / 2 > 600, 'the pavilion (632 m² surveyed)');
  // seven floors from the Promenade up to the top floor's ceiling, the roof edge over it; three more on the valley side
  assert.ok(Math.abs(P.line - 7 * P.storey - P.promenade) < 0.15, 'seven floors over the Promenade');
  assert.ok(P.slab.top - P.line > 1 && P.slab.top - P.line < 1.8, 'a deep roof edge');
  assert.deepEqual(floorsFrom(1.3), [1.3, 4.2, 7.1, 10, 12.9]);
  assert.ok(P.line - 10 * P.storey < -13, 'the lowest floor at the valley side\'s ground');
  // the pavilion: one floor on the Promenade, its fascia over it, the roof up to the survey's top
  const V = P.pavilion;
  assert.ok(V.fascia[0] - P.promenade > 3.2 && V.fascia[1] === V.eave && V.top - V.eave > 2.5);
  // the terrace's awning ends at its surveyed roof, over the café's floor
  assert.equal(P.terrace.awning[1], -1.64);
  assert.ok(P.terrace.awning[0] > P.terrace.awning[1] && P.terrace.awning[1] - P.terrace.deck > 2.5);
});

test('the walls face outwards: a step out of a wall leaves the outline, a step in stays in it', () => {
  for (const v of volumes()) {
    const ring = outwardRing(v.ring);
    for (let i = 0; i < ring.length; i++) {
      const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
      if (F.len < 2) continue;
      assert.ok(!pointInRing(v.ring, ...onWall(F, F.len / 2, 0.2)), `${v.id}: wall ${i} faces out`);
      assert.ok(pointInRing(v.ring, ...onWall(F, F.len / 2, -0.2)), `${v.id}: wall ${i} faces out`);
    }
  }
  // the fronts named in the data run as wallFrame wants them (a on the left seen from outside)
  const out = (ring, a, b, what) => {
    assert.ok(isWall(ring, a, b), `${what}: a wall`);
    const F = wallFrame(a, b);
    assert.ok(!pointInRing(ring, ...onWall(F, F.len / 2, 0.3)) && pointInRing(ring, ...onWall(F, F.len / 2, -0.3)), `${what}: facing out`);
    return F;
  };
  for (const L of P.loggias) out(P.slab.ring, L.a, L.b, L.id);
  for (const s of P.signs) out(P.slab.ring, s.a, s.b, 'a sign');
  out(P.slab.ring, P.entrance.a, P.entrance.b, 'the entrance');
  const V = P.pavilion;
  for (const f of [V.street, V.west, V.south]) out(V.ring, f.a, f.b, 'a front of the pavilion');
  out(P.terrace.ring, P.terrace.gate.a, P.terrace.gate.b, 'the gate');
  out(P.deck.ring, P.deck.louvres.a, P.deck.louvres.b, 'the louvres');
});

test('the compass: the loggias face south-west and south-east, the entrance and the café\'s name the Promenade', () => {
  // (x east, z south: a south-west wall's normal has x < 0, z > 0)
  const [sw, se] = P.loggias.map((L) => wallFrame(L.a, L.b));
  assert.ok(sw.n[0] < -0.5 && sw.n[1] > 0.5, 'the long front faces south-west');
  assert.ok(se.n[0] > 0.5 && se.n[1] > 0.5, 'the east block\'s loggias face south-east');
  assert.ok(sw.len > 22 && sw.len < 24, 'the long front: 23 m');
  const E = wallFrame(P.entrance.a, P.entrance.b), S = wallFrame(P.pavilion.street.a, P.pavilion.street.b);
  assert.ok(E.n[0] < -0.5 && E.n[1] < -0.5 && S.n[0] < -0.5 && S.n[1] < -0.5, 'north-west, towards the Promenade');
  // the Promenade's footway lies 2–6 m before the pavilion's street front and the entrance
  for (const F of [E, S]) {
    const [x, z] = onWall(F, F.len / 2, 4);
    assert.equal(volumeAt(x, z), null);
  }
});

test('the loggias, the signs and the entrance lie on their walls, the signs and the doors on closed stretches', () => {
  for (const L of P.loggias) {
    const floors = floorsFrom(L.from);
    assert.ok(floors.length >= 5 && floors[0] === L.from, `${L.id}: its floors on the grid`);
    assert.ok(L.painted.length <= floors.length && L.painted.every((n) => n <= L.bays));
    assert.equal(loggiaOn(L.b, L.a), L);
    // (the bays as wide as the material's: 3.83 m)
    const w = wallFrame(L.a, L.b).len / L.bays;
    assert.ok(Math.abs(w - 3.83) < 0.06, `${L.id}: bays of ${w.toFixed(2)} m`);
  }
  // the long front's loggias begin over the pavilion's eaves
  assert.ok(P.loggias[0].from > P.pavilion.eave + 1);
  const closed = (a, b, s0, s1) => wallStretches(a, b).some((st) => !st.windows && st.from <= s0 + 1e-6 && st.to >= s1 - 1e-6);
  for (const s of P.signs) {
    const F = wallFrame(s.a, s.b);
    assert.ok(s.at >= 0 && s.at + s.w <= F.len, 'the sign within its wall');
    assert.ok(s.y1 < P.slab.top && s.y0 > P.promenade, 'under the roof');
    assert.ok(closed(s.a, s.b, s.at, s.at + s.w), 'no window behind the sign');
  }
  const E = P.entrance, F = wallFrame(E.a, E.b);
  assert.ok(E.doors[1] <= F.len && closed(E.a, E.b, E.doors[0], E.doors[1]), 'the doors on a closed stretch');
  assert.ok(E.canopy.to <= F.len && E.canopy.y0 - P.promenade > 2.6, 'the canopy over the doors');
  // the post stands on the pavement outside every volume, under the canopy
  const [px, pz] = onWall(F, E.post.s, E.post.o);
  assert.equal(volumeAt(px, pz), null);
  assert.ok(E.post.o < E.canopy.out && E.post.s - E.post.spread >= E.canopy.from && E.post.s + E.post.spread <= E.canopy.to);
  // the ochre end with its sign, the north-west end's windows at its north-east
  assert.deepEqual(wallStretches(P.signs[0].a, P.signs[0].b).map((s) => s.windows), [false]);
  assert.deepEqual(wallStretches(E.a, E.b).map((s) => s.windows), [true, false]);
});

test('the player: the pedestrian\'s first start and the post box on the Promenade stay clear; the registered outlines', () => {
  const S = PLAYER_STARTS.person;
  assert.equal(volumeAt(S.x, S.z), null, 'the first start outside the hotel');
  for (const v of volumes()) assert.ok(distToRing(v.ring, S.x, S.z) > 1.5, `${v.id}: 1.5 m from the start`);
  const near = POST_BOXES.filter((b) => Math.hypot(b.x + 330, b.z + 390) < 80);
  for (const b of near) {
    assert.equal(volumeAt(b.x, b.z), null, `post box ${b.id}`);
    for (const v of volumes()) assert.ok(distToRing(v.ring, b.x, b.z) > 2, `post box ${b.id} reachable`);
  }
  // the outlines the walls stand on: the slab, the pavilion, the wings (OSM's footprint holds them)
  const rings = groundOutlines();
  assert.equal(rings.length, 2 + P.wings.length);
  for (const r of rings) assert.ok(r.every(([x, z]) => Number.isFinite(x) && Number.isFinite(z)));
});

test('the batch is left out by this module only, and no other module builds the hotel', () => {
  const E = P.exclude, dir = new URL('../js/', import.meta.url);
  for (const f of fs.readdirSync(dir)) {
    // (the map's data, the names and the streamed houses' look hints name every building)
    if (!f.endsWith('.js') || f.startsWith('panorama-hotel') || ['davos-geodata.js', 'names-data.js', 'facade-hints-data.js'].includes(f)) continue;
    const src = fs.readFileSync(new URL(f, dir), 'utf8');
    if (src.length > 4e6) continue;
    assert.ok(!src.includes(P.osm), `${f} names ${P.osm}`);
    for (const m of src.matchAll(/x:\s*(-?\d+(?:\.\d+)?),\s*z:\s*(-?\d+(?:\.\d+)?),\s*r:\s*(\d+(?:\.\d+)?)/g)) {
      assert.ok(Math.hypot(+m[1] - E.x, +m[2] - E.z) > +m[3] + E.r, `${f} excludes the hotel's batch`);
    }
  }
});

test('the atlas: its cells within the canvas and apart', async () => {
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const { ATLAS } = await import('../js/panorama-hotel.js');
  const cells = Object.entries(ATLAS);
  for (const [k, [x, y, w, h]] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= 1024 && y + h <= 512, k);
  for (let i = 0; i < cells.length; i++) {
    for (let j = i + 1; j < cells.length; j++) {
      const [, a] = cells[i], [, b] = cells[j];
      const apart = a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1];
      assert.ok(apart, `${cells[i][0]} and ${cells[j][0]} overlap`);
    }
  }
});

test('the building in Node: every vertex finite, seven meshes within the budget, the colliders; the phone\'s materials', async () => {
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { QUALITY } = await import('../js/quality.js');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { buildPanoramaHotel } = await import('../js/panorama-hotel.js');
  assert.equal(SURVEYED_FOOTPRINTS.get(P.osm).length, groundOutlines().length);
  const scene = new THREE.Scene();
  const { group, colliders } = buildPanoramaHotel(scene);
  assert.equal(group.userData.terrain, 'absolute');
  const names = group.children.map((m) => m.name.replace('Panorama Hotel ', '')).sort();
  assert.deepEqual(names, ['decal', 'glass', 'loggia', 'ochre', 'roof', 'roofPavilion', 'trim']);
  let tris = 0;
  for (const m of group.children) {
    const p = m.geometry.attributes.position;
    assert.ok(p.count > 0);
    tris += p.count / 3;
    for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
    for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] >= P.base - 0.01 && p.array[i] < P.slab.top + 3, `${m.name}: a height of ${p.array[i]}`);
  }
  assert.ok(tris < 25000, `${tris} triangles`);
  assert.ok(colliders.length >= 8);
  for (const c of colliders) {
    assert.ok(Number.isFinite(c.baseY) && c.maxY > c.baseY && c.minY === c.baseY, 'a collider at world heights');
    assert.ok([c.minX, c.maxX, c.minZ, c.maxZ, c.obb.cx, c.obb.cz, c.obb.hx, c.obb.hz].every(Number.isFinite));
    // (none where the pedestrian first stands)
    const S = PLAYER_STARTS.person, dx = S.x - c.obb.cx, dz = S.z - c.obb.cz;
    const along = Math.abs(dx * c.obb.cs - dz * c.obb.sn), across = Math.abs(dx * c.obb.sn + dz * c.obb.cs);
    assert.ok(along > c.obb.hx + 0.5 || across > c.obb.hz + 0.5);
  }
  // the phone: only SIMPLE_SKINS, the trim and the decals (no full procedural shader)
  QUALITY.simpleMaterials = true;
  try {
    const s2 = new THREE.Scene();
    buildPanoramaHotel(s2);
    s2.traverse((o) => {
      if (!o.isMesh) return;
      assert.ok(!o.material.roughnessNode && !o.material.metalnessNode, `${o.name}: a full shader on the phone`);
    });
  } finally { QUALITY.simpleMaterials = false; }
});
