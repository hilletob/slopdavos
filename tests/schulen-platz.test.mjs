import test from 'node:test';
import assert from 'node:assert/strict';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { SCHULEN, allParts, groundOutlines, deckRing, onWall, outwardRing, partAt, pointInRing, ringArea2, timberFrames, wallFrame, windowsFrom } from '../js/schulen-platz-data.js';
import { SAMD } from '../js/samd-data.js';
import { HARD_ROCK_HOTEL } from '../js/hard-rock-hotel-data.js';
import { groundHeight } from '../js/terrain.js';

const osm = (id) => DAVOS_DATA.buildings.find((b) => b.id === id);
const pairs = (flat) => { const out = []; for (let i = 0; i < flat.length; i += 2) out.push([flat[i], flat[i + 1]]); return out; };
const canopies = () => SCHULEN.canopies.map((c) => c.ring);
/** Do two outlines overlap (a corner of one inside the other, 0.3 m in)? */
function overlap(a, b) {
  const inside = (ring, [x, z]) => {
    if (!pointInRing(ring, x, z)) return false;
    // (a corner on the other's wall is touching, not overlapping: 0.3 m into the ring from it in all four directions)
    return [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].every(([dx, dz]) => pointInRing(ring, x + dx, z + dz));
  };
  return a.some((p) => inside(b, p)) || b.some((p) => inside(a, p));
}

test('the schools\' volumes: outlines of some size, the floors ending at their roofs', () => {
  for (const p of allParts()) {
    assert.ok(p.ring.length >= 4 && Math.abs(ringArea2(p.ring)) / 2 > 15, `${p.id}: an outline of some size`);
    assert.ok(p.top > SCHULEN.base + 5, `${p.id}: its roof over the base`);
    if (p.line !== undefined) assert.ok(p.line <= p.top && p.top - p.line < 1.6, `${p.id}: the floors end at its roof`);
    if (p.foot !== undefined) {
      // (a head on a roof: its walls from under the roof it stands on, inside that roof's outline)
      const under = allParts().find((q) => q.school.id === p.school.id && q.foot === undefined && p.ring.every(([x, z]) => pointInRing(q.ring, x, z)));
      assert.ok(under && p.foot < under.top && p.foot > under.top - 1, `${p.id}: on ${under?.id}`);
    }
  }
  // the annex of the Oberstufenschulhaus on the block's grid, two floors under its line
  const oss = SCHULEN.schools[0];
  assert.ok(Math.abs(oss.parts[0].line - 3 * oss.storey - oss.parts[1].line) < 1e-9);
});

test('the walls face outwards: a step out of a wall leaves the outline', () => {
  for (const ring of [...allParts().map((p) => p.ring), ...canopies()]) {
    const r = outwardRing(ring);
    for (let i = 0; i < r.length; i++) {
      const F = wallFrame(r[i], r[(i + 1) % r.length]);
      if (F.len < 1) continue;
      const [x, z] = onWall(F, F.len / 2, 0.2), [xi, zi] = onWall(F, F.len / 2, -0.2);
      assert.ok(!pointInRing(ring, x, z) && pointInRing(ring, xi, zi));
    }
  }
  // the middle house's sides: where they are said to be
  const F = timberFrames();
  assert.ok(F.west.n[0] < -0.8 && F.east.n[0] > 0.8 && F.north.n[1] < -0.8 && F.south.n[1] > 0.8 && F.ground.n[0] > 0.8);
});

test('the windows begin over the ground: a plinth under them, the floors counted down from the line', () => {
  assert.equal(windowsFrom(2.0, 3.4, -12.0, 0.95), 2.0 - 4 * 3.4);
  assert.equal(windowsFrom(2.0, 3.4, -14.2, 0.95), 2.0 - 5 * 3.4);
  assert.equal(windowsFrom(2.0, 3.4, 5, 0.95), 2.0);
  for (const s of SCHULEN.schools) {
    for (const p of s.parts.filter((q) => q.line !== undefined)) {
      const r = outwardRing(p.ring);
      for (let i = 0; i < r.length; i++) {
        const F = wallFrame(r[i], r[(i + 1) % r.length]);
        let hi = -Infinity;
        for (let t = 0; t <= F.len; t += 1) hi = Math.max(hi, groundHeight(...onWall(F, t, 0.5)));
        const from = windowsFrom(p.line, s.storey, hi + 0.25, 0.85);
        assert.ok(from >= hi - 0.9, `${p.id}: no window's sill under the ground`);
        // (whole floors)
        assert.ok(Math.abs((p.line - from) / s.storey - Math.round((p.line - from) / s.storey)) < 1e-6);
      }
    }
  }
});

test('the survey\'s batches left out, the outlines registered, nothing on the neighbours', () => {
  assert.equal(SCHULEN.excludes.length, 5);
  for (const e of SCHULEN.excludes) assert.ok(e.r <= 3 && Number.isFinite(e.x) && Number.isFinite(e.z));
  // each centre near its building (or the slabs between them), none on a neighbour's footprint
  const ids = ['w121860619', 'w126271049', 'w225912220', 'w1529537263'];
  const mine = ids.map((id) => pairs(osm(id).ring));
  for (const e of SCHULEN.excludes) {
    assert.ok(mine.some((r) => pointInRing(r, e.x, e.z)) || allParts().some((p) => pointInRing(p.ring, e.x, e.z)) || Math.hypot(e.x + 459.5, e.z + 86) < 1, `${e.x}, ${e.z}`);
    for (const b of DAVOS_DATA.buildings) if (!ids.includes(b.id) && Math.hypot(b.ring[0] - e.x, b.ring[1] - e.z) < 120) assert.ok(!pointInRing(pairs(b.ring), e.x, e.z), `${b.id} under ${e.x}, ${e.z}`);
  }
  for (const s of SCHULEN.schools) {
    const rings = groundOutlines(s.osm);
    assert.ok(rings.length >= 1 && rings.every((r) => r.length >= 4));
    // (the heads on the roofs left out)
    assert.equal(rings.length, s.parts.filter((p) => p.foot === undefined).length);
    // near OSM's footprint
    const o = osm(s.osm);
    assert.ok(o && rings.every((r) => r.every(([x, z]) => Math.hypot(x - o.ring[0], z - o.ring[1]) < 80)));
  }
  // the neighbours built by hand and the kindergarten: not overlapped by anything built here
  const built = [...allParts().map((p) => p.ring), ...canopies()];
  const neighbours = [...SAMD.parts.map((p) => p.ring), ...HARD_ROCK_HOTEL.parts.map((p) => p.ring),
    ...['w124794977', 'w225913310', 'w225912216', 'w126271007', 'w123380401', 'w1390001583'].map(osm).filter(Boolean).map((b) => pairs(b.ring))];
  for (const a of built) for (const b of neighbours) assert.ok(!overlap(a, b), 'apart from a neighbour');
  // the schools apart from each other but where they meet the hall
  const parts = allParts().filter((p) => p.foot === undefined);
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) assert.ok(!overlap(parts[i].ring, parts[j].ring), `${parts[i].id} / ${parts[j].id}`);
  for (const p of parts) for (const r of [...canopies()]) assert.ok(!overlap(p.ring, r), `${p.id}`);
  assert.ok(!overlap(canopies()[0], canopies()[1]));
});

test('the lane and the playground\'s court stay free', () => {
  const free = [...allParts().map((p) => p.ring), ...canopies()];
  // the Schulstrasse (6 m wide): its middle and both its edges
  for (const r of DAVOS_DATA.roads.filter((x) => x.name === 'Schulstrasse')) {
    for (let i = 0; i + 3 < r.pts.length; i += 2) {
      const [ax, az, bx, bz] = r.pts.slice(i, i + 4), len = Math.hypot(bx - ax, bz - az);
      for (let t = 0; t <= len; t += 1) {
        const x = ax + (bx - ax) * t / len, z = az + (bz - az) * t / len, nx = -(bz - az) / len, nz = (bx - ax) / len;
        for (const o of [-r.width / 2, 0, r.width / 2]) for (const ring of free) assert.ok(!pointInRing(ring, x + nx * o, z + nz * o), `the lane at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      }
    }
  }
  // the court on the playground (js/ground-sports-data.js "Schulhaus Davos Platz")
  for (const [x, z] of [[-453, -42], [-449.5, -51.1], [-456.1, -33.5], [-459.5, -40.9]]) {
    assert.equal(partAt(x, z), null);
    for (const ring of free) assert.ok(!pointInRing(ring, x, z));
  }
});

test('the atlas, the decals inside their walls', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' ? () => ({ addColorStop: noop }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const { ATLAS } = await import('../js/schulen-platz.js');
  const cells = Object.values(ATLAS);
  for (const [x, y, w, h] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= 512 && y + h <= 512);
  for (let i = 0; i < cells.length; i++) {
    for (let j = i + 1; j < cells.length; j++) {
      const [a, b] = [cells[i], cells[j]];
      assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1], 'atlas cells apart');
    }
  }
  // the middle house: every row of windows over the next band and the ground, inside the house; the openings in its ends
  const T = SCHULEN.timber, F = timberFrames(), top = SCHULEN.schools[1].parts[0].top;
  assert.ok(Math.abs(F.west.len - F.east.len) < 0.3 && Math.abs(F.west.len - 45) < 0.3 && Math.abs(F.north.len - 20.8) < 0.3);
  for (const side of [T.east, T.west]) {
    let last = top;
    for (const [lo, hi] of side.rows) { assert.ok(hi < last - 0.9 && hi - lo > 1.8 && hi - lo < 2.3); last = lo; }
    assert.ok(side.foot < last - 0.5);
  }
  for (let t = 0.5; t < F.west.len; t += 1) assert.ok(groundHeight(...onWall(F.west, t, 0.5)) < T.west.rows[2][0] + 0.2, 'the lane under the lowest windows');
  for (const [a, b] of [...T.ends.east, ...T.ends.west]) assert.ok(a > 1 && b < F.north.len - 1 && b - a > 1);
  assert.ok(T.terrace.open[0] - T.terrace.floor > 1 && T.terrace.open[1] < top);
  // the deck: a hand to a metre and a half over the playground, room under the ceiling
  for (const [x, z] of deckRing()) { const d = T.deck.y - groundHeight(x, z); assert.ok(d > -0.2 && d < 1.8, `the deck ${d.toFixed(2)} over the ground`); }
  assert.ok(T.east.foot - T.deck.y > 2.2);
  // one walks under the roofs over the ways
  for (const c of SCHULEN.canopies) for (const [x, z] of [...c.ring, ...c.posts]) assert.ok(c.top - c.thick - groundHeight(x, z) > 1.9, `${c.id}: ${(c.top - c.thick - groundHeight(x, z)).toFixed(2)}`);
  for (const c of SCHULEN.canopies) for (const [x, z] of c.posts) assert.ok(pointInRing(c.ring, x, z));
});

test('the schools in Node: every vertex finite, seven meshes, the posts\' colliders; the phone\'s plain skins', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' ? () => ({ addColorStop: noop }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { buildSchulenPlatz } = await import('../js/schulen-platz.js');
  const { QUALITY } = await import('../js/quality.js');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  for (const s of SCHULEN.schools) assert.deepEqual(SURVEYED_FOOTPRINTS.get(s.osm), groundOutlines(s.osm));
  for (const simple of [false, true]) {
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildSchulenPlatz(scene);
    QUALITY.simpleMaterials = was;
    assert.equal(group.userData.terrain, 'absolute');
    const names = group.children.map((m) => m.name).sort();
    assert.deepEqual(names, ['decal', 'glass', 'mid', 'oss', 'prim', 'roof', 'trim'].map((n) => `Schulen Platz ${n}`));
    for (const m of group.children) {
      const p = m.geometry.attributes.position;
      assert.ok(p.count > 0);
      for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] >= SCHULEN.base - 0.01 && p.array[i] < 13, `${m.name}: a height of ${p.array[i]}`);
      for (const k of ['uv', 'normal']) for (const v of m.geometry.attributes[k].array) assert.ok(Number.isFinite(v));
      if (simple) {
        // (the phone: SIMPLE_SKINS' stock materials, the plain vertex-coloured trim, the decal: no procedural shader)
        const mat = m.material;
        assert.ok(!mat.roughnessNode && !mat.metalnessNode && !mat.normalNode && !mat.positionNode, `${m.name}: a plain skin on the phone`);
        if (m.name.endsWith('trim')) assert.ok(!mat.colorNode && !mat.emissiveNode && mat.vertexColors);
        if (m.name.endsWith('decal')) assert.ok(mat.transparent && mat.opacityNode && !mat.emissiveNode);
      }
    }
    // the walls carry their windows' half lengths
    for (const k of ['oss', 'prim']) assert.ok(group.children.find((m) => m.name.endsWith(k)).geometry.attributes.aHalf);
    // the posts and the railing: thin boxes at world heights, outside every school's walls
    assert.equal(colliders.length, SCHULEN.timber.deck.posts.length + 1 + SCHULEN.canopies.reduce((n, c) => n + c.posts.length, 0));
    for (const c of colliders) {
      for (const k of ['minX', 'maxX', 'minZ', 'maxZ', 'baseY', 'minY', 'maxY']) assert.ok(Number.isFinite(c[k]), k);
      assert.ok(c.maxY > c.baseY + 0.9 && Math.min(c.obb.hx, c.obb.hz) < 0.3);
      assert.ok(Math.abs(c.baseY - groundHeight(c.obb.cx, c.obb.cz)) < 1.8, 'standing on the ground');
      assert.ok(!SCHULEN.schools.some((q) => groundOutlines(q.osm).some((r) => pointInRing(r, c.obb.cx, c.obb.cz))));
    }
  }
});
