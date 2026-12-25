import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  EDELWEISS, bulgeEdge, eaveRing, flights, groundOutlines, mainRing, onWall, outwardRing, partAt, pointInRing, postStations, ringArea2, southFrame,
  upperRing, wallFrame
} from '../js/edelweiss-data.js';

const E = EDELWEISS, N = E.entrance;
const part = (id) => E.parts.find((p) => p.id === id);

test('the Edelweiss\' volumes: outlines of some size, the floors adding up to the surveyed roofs', () => {
  for (const ring of [mainRing(), upperRing(), eaveRing(), ...E.parts.map((p) => p.ring)]) assert.ok(ring.length >= 4 && Math.abs(ringArea2(ring)) / 2 > 15);
  // the main block: the ground floor, three floors over it, the eave's band to the surveyed roof (y 35.2)
  assert.ok(Math.abs(E.floor1 + 3 * E.storey - E.ceiling) < 1e-9);
  assert.ok(E.ceiling < E.eave.y0 && E.eave.y0 < E.top && E.top === 35.2);
  assert.ok(E.floor0 < E.floor1 && E.floor1 - E.floor0 > 3.6, 'a tall ground floor');
  // the balconies at the floors over the ground floor
  assert.deepEqual(E.balconies.floors, [E.floor1, E.floor1 + E.storey, E.floor1 + 2 * E.storey].map((y) => Math.round(y * 10) / 10));
  // each annex: its floors end at its plaster's top, timber over it to the roof
  for (const p of E.parts) {
    assert.ok(p.top > p.floor + 1.9 && p.plaster <= p.top && p.plaster >= p.floor, p.id);
    if (p.line) assert.ok(p.line <= p.plaster + 0.35 && p.plaster - p.line < 1, `${p.id}: the floors end at the plaster's top`);
    // (a timber floor of 2.9 m from the plaster's top, its windows from 0.8 to 1.9 m up it, under the roof)
    if (p.top > p.plaster) assert.ok(Math.abs(p.timberLine - 2.9 - p.plaster) < 0.3 && p.timberLine - 1.0 < p.top - 0.15, `${p.id}: a timber floor`);
  }
  // the roof box stands on the main roof, the annexes reach under it
  assert.ok(part('roof-box').ring.every(([x, z]) => pointInRing(mainRing(), x, z)));
  assert.ok(part('roof-box').floor === E.top);
  for (const id of ['annex-west', 'annex-east', 'annex-low']) assert.ok(part(id).top < E.eave.y0);
});

test('the walls face outwards; the long front faces south, the balconies before the recessed wall', () => {
  for (const ring of [mainRing(), upperRing(), ...E.parts.map((p) => p.ring)]) {
    const r = outwardRing(ring);
    for (let i = 0; i < r.length; i++) {
      const F = wallFrame(r[i], r[(i + 1) % r.length]);
      if (F.len < 1.5) continue;
      assert.ok(!pointInRing(ring, ...onWall(F, F.len / 2, 0.2)), 'a step out of a wall leaves the outline');
      assert.ok(pointInRing(ring, ...onWall(F, F.len / 2, -0.2)), 'a step in stays in it');
    }
  }
  const S = southFrame();
  assert.ok(S.n[1] > 0.99, 'the south front faces south (bigger z)');
  assert.ok(Math.abs(S.len - 33.6) < 0.1);
  // the recessed wall lies behind the front, inside the ground floor's outline; the pier's front on the front's line
  const up = upperRing();
  for (const [x, z] of up) assert.ok(pointInRing(mainRing(), x, z) || mainRing().some((q) => Math.hypot(q[0] - x, q[1] - z) < 0.05) || Math.abs((x - S.a[0]) * S.n[0] + (z - S.a[1]) * S.n[1]) < 0.05 || Math.abs(x - 338.1) < 0.2);
  const posts = postStations();
  assert.equal(posts.length, E.balconies.bays + 1);
  assert.ok(Math.abs(posts[0] - E.pier) < 1e-9 && Math.abs(posts.at(-1) - S.len) < 1e-9);
  // the eave stands out round the block
  for (const [x, z] of mainRing()) assert.ok(pointInRing(eaveRing(), x, z));
  for (const [x, z] of eaveRing()) assert.ok(!pointInRing(mainRing(), x, z));
});

test('the front: arches, entrance, stair and banners lie on the south wall where they fit', () => {
  const S = southFrame(), A = E.arches;
  const spans = A.at.map((s) => [s - A.w / 2, s + A.w / 2]).concat([[N.s0, N.s1]]).sort((a, b) => a[0] - b[0]);
  assert.ok(spans[0][0] > 0.5 && spans.at(-1)[1] < S.len - 0.5, 'within the front');
  for (let i = 1; i < spans.length; i++) assert.ok(spans[i][0] - spans[i - 1][1] > 0.3, 'the windows and the bay do not overlap');
  assert.ok(A.sill > E.floor0 && A.crown < E.floor1 - 0.4 && A.spring < A.crown);
  // the entrance bay's arches between its columns, the door in the middle
  assert.equal(N.arches[1], N.mid);
  for (const s of N.arches) assert.ok(N.columns.some((c) => c < s - N.archW / 2) && N.columns.some((c) => c > s + N.archW / 2));
  assert.ok(N.archSpring + N.archW / 2 < N.name.y0 && N.name.y1 < N.top);
  assert.ok(N.name.w < N.s1 - N.s0);
  // the curved balcony over the bay, the stair's flights beside the landing, down outwards
  for (const [s, o] of bulgeEdge()) assert.ok(s >= N.s0 - 1e-9 && s <= N.s1 + 1e-9 && o >= -1e-9 && o <= N.bulge.out + 1e-9);
  const [l, r] = flights();
  assert.ok(l.bottom < l.top && r.bottom > r.top && l.top === N.landing.s0 && r.top === N.landing.s1);
  assert.ok(N.landing.out > N.terrace.out && N.landing.s0 > N.terrace.s0 && N.landing.s1 < N.terrace.s1);
  // the banners' poles clear of the stair
  for (const s of E.banners.at) {
    assert.ok(E.banners.out > N.landing.out + 1.5 && s > 0 && s + E.banners.w < S.len);
    assert.ok(s > Math.max(...flights().map((f) => f.bottom)) + 1.5 || s + E.banners.w < Math.min(...flights().map((f) => f.bottom)) - 1.5, 'beside the stair, not before it');
  }
  // the flag on the main roof, off the timber box
  const [fx, fz] = onWall(S, E.flag.s, -E.flag.in);
  assert.equal(partAt(fx, fz).id, 'main');
});

test('the outlines registered for the player\'s walls: the main block and the annexes, OSM\'s outline near them', () => {
  const rings = groundOutlines();
  assert.equal(rings.length, 4);
  // OpenStreetMap's footprint (w127653809) lies within ~1.2 m of the surveyed walls
  const osm = [338.5, -854.9, 305.4, -853.1, 304.4, -870.6, 320, -871.6, 319.8, -876.8, 327.5, -877.1, 327.5, -878.2, 329.5, -878.3, 329.4, -879.4, 335.1, -879.6, 335.1, -877.8, 336.7, -877.9, 336.9, -872.2, 337.5, -872.4];
  const dist = (x, z) => {
    let d = Infinity;
    for (const ring of rings) for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
      d = Math.min(d, Math.hypot(a[0] + t * dx - x, a[1] + t * dz - z));
    }
    return d;
  };
  for (let i = 0; i < osm.length; i += 2) assert.ok(dist(osm[i], osm[i + 1]) < 2.5 || rings.some((r) => pointInRing(r, osm[i], osm[i + 1])), `OSM's corner ${osm[i]}, ${osm[i + 1]}`);
});

test('no mission\'s place stands in the hotel or under its stair', () => {
  const dir = new URL('../js/', import.meta.url);
  const S = southFrame(), L = N.landing, fl = flights();
  const s0 = Math.min(N.terrace.s0, ...fl.map((f) => f.bottom)) - 0.5, s1 = Math.max(N.terrace.s1, ...fl.map((f) => f.bottom)) + 0.5;
  const stair = [onWall(S, s0, -0.1), onWall(S, s1, -0.1), onWall(S, s1, L.out + 0.5), onWall(S, s0, L.out + 0.5)];
  let seen = 0;
  for (const f of fs.readdirSync(dir).filter((f) => /^missions-data.*\.js$/.test(f))) {
    const src = fs.readFileSync(new URL(f, dir), 'utf8');
    for (const m of src.matchAll(/x:\s*(-?\d+(?:\.\d+)?)\s*,\s*(?:y:\s*-?[\d.]+\s*,\s*)?z:\s*(-?\d+(?:\.\d+)?)/g)) {
      const x = +m[1], z = +m[2];
      seen++;
      assert.ok(!groundOutlines().some((r) => pointInRing(r, x, z)) && !pointInRing(stair, x, z), `${f}: a place at ${x}, ${z}`);
    }
  }
  assert.ok(seen > 50, 'the missions\' places were read');
});

test('the building in Node: every vertex finite, seven meshes, the colliders at world heights', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { QUALITY } = await import('../js/quality.js');
  const { buildEdelweiss } = await import('../js/edelweiss.js');
  for (const simple of [false, true]) {
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildEdelweiss(scene);
    assert.equal(group.userData.terrain, 'absolute');
    const names = group.children.map((m) => m.name.replace('Hotel Edelweiss ', '')).sort();
    assert.deepEqual(names, ['decal', 'flag', 'glass', 'plaster', 'roof', 'stone', 'timber', 'trim']);
    let tris = 0;
    for (const m of group.children) {
      const p = m.geometry.attributes.position;
      tris += p.count / 3;
      assert.ok(p.count > 0);
      for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > E.base - 1 && p.array[i] < E.top + E.flag.pole + 0.5, `${m.name}: a height of ${p.array[i]}`);
      const col = m.geometry.attributes.color ?? m.geometry.attributes.aTint;
      if (col) assert.equal(col.count, p.count, `${m.name}: a colour for every vertex`);
      // (the plaster's tints as aTint, no 'color' on a material without vertexColors)
      if (m.geometry.attributes.color) assert.ok(m.material.vertexColors, `${m.name}: a colour attribute only with vertexColors`);
      if (m.name.endsWith('plaster')) assert.ok(m.geometry.attributes.aTint && m.geometry.attributes.aHalf);
    }
    assert.ok(tris < 20000, `${tris} triangles`);
    assert.equal(colliders.length, 1 + E.banners.at.length);
    for (const c of colliders) {
      assert.ok(Number.isFinite(c.baseY) && c.maxY > c.minY && c.minX < c.maxX && c.minZ < c.maxZ);
      assert.ok(!groundOutlines().some((r) => pointInRing(r, c.obb.cx, c.obb.cz)), 'standing before the walls');
    }
  }
  QUALITY.simpleMaterials = false;
});
