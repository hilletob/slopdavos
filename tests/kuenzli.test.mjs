import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { FACING, KUENZLI as D, PASSAGE_LENGTH, VIEWS, coveredAt, inPassage, intoPassage, namedWall, onWall, passageStretch, passageWall, pointInRing, storeGround, storeRoof, topOf, wallsOf, windows } from '../js/kuenzli-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { groundHeight } from '../js/terrain.js';

const osmRing = (id) => {
  const b = DAVOS_DATA.buildings.find((q) => q.id === id);
  const r = [];
  for (let i = 0; i < b.ring.length; i += 2) r.push([b.ring[i], b.ring[i + 1]]);
  return r;
};
const centre = (ring) => ring.reduce((s, p) => [s[0] + p[0] / ring.length, s[1] + p[1] / ring.length], [0, 0]);

test('the volumes: their outlines simple and on OpenStreetMap\'s footprints of the works, their tops over the ground, the store\'s roof falling to the street', () => {
  assert.deepEqual(D.volumes.map((v) => v.key), ['store', 'works', 'core', 'office', 'wing', 'annex', 'siloHouse', 'tower', 'hall', 'hallNorth']);
  const osm = D.osm.map(osmRing);
  for (const v of D.volumes) {
    assert.ok(v.ring.length >= 4);
    // (no edge crossing another)
    const R = v.ring, n = R.length;
    const cross = (a, b, c, d) => {
      const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
      return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
    };
    for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) if (!(i === 0 && j === n - 1)) assert.ok(!cross(R[i], R[(i + 1) % n], R[j], R[(j + 1) % n]), `${v.key}: edges ${i} and ${j} cross`);
    // (its middle within one of the works' footprints, or a metre or two off)
    const [cx, cz] = centre(v.ring);
    assert.ok(osm.some((r) => pointInRing(r, cx, cz)) || v.key === 'works' || v.key === 'siloHouse', `${v.key} off the footprints`);
    for (const [x, z] of v.ring) {
      const g = groundHeight(x, z), t = topOf(v, x, z);
      assert.ok(v.base < g + 1.5, `${v.key}: its walls' foot ${v.base} over the ground ${g.toFixed(1)}`);
      assert.ok(t > g + 4.5 && t < g + 30, `${v.key}: its top ${t} over ${g.toFixed(1)}`);
    }
  }
  // the store: 13.4 m at its street side (5.5–7 m over the street), its back at the survey's 21.09 m
  assert.ok(Math.abs(storeRoof(1512.9, -219.5) - 13.4) < 0.01 && Math.abs(storeRoof(1524.0, -250.7) - 21.09) < 0.05);
  const street = groundHeight(1536, -214);
  assert.ok(storeRoof(1536, -217) - street > 5 && storeRoof(1536, -217) - street < 7.5);
  // the tower over the rest, the silo over the hall
  assert.ok(D.volumes.find((v) => v.key === 'tower').top > Math.max(...D.volumes.filter((v) => v.key !== 'tower').map((v) => topOf(v, 1560, -270))));
  assert.ok(D.silo.y1 > 30 && D.silo.y0 < 20);
});

test('the windows: on outer walls only, within their walls, under their volume\'s top, none on another, the banner\'s stretch closed', () => {
  const W = windows();
  assert.ok(W.length > 120 && W.length < 400, `${W.length} windows`);
  const byWall = new Map();
  for (const w of W) {
    assert.ok(w.s - w.w / 2 >= 0.7 && w.s + w.w / 2 <= w.F.len - 0.7, `${w.v.key}: a window off its wall`);
    assert.ok(w.y1 > w.y0 + 1 && w.y1 < topOf(w.v, ...onWall(w.F, w.s, -0.3)) - 0.2, `${w.v.key}: a window over its top`);
    assert.ok(!coveredAt(w.v, ...onWall(w.F, w.s, 0.6), w.y0), `${w.v.key}: a window behind another volume`);
    const k = w.F.a.join() + w.y0;
    (byWall.get(k) || byWall.set(k, []).get(k)).push(w);
  }
  for (const list of byWall.values()) {
    list.sort((a, b) => a.s - b.s);
    for (let i = 1; i < list.length; i++) assert.ok(list[i].s - list[i].w / 2 >= list[i - 1].s + list[i - 1].w / 2 - 1e-6, 'two windows on one another');
  }
  // the office's banner: no window on its stretch
  const office = D.volumes.find((v) => v.key === 'office'), F = namedWall(office, office.banner.wall);
  assert.ok(F.n[0] < -0.5 && F.n[1] > 0.5, 'the banner on the office\'s south-west corner');
  assert.ok(!W.some((w) => w.v === office && Math.hypot(w.F.a[0] - F.a[0], w.F.a[1] - F.a[1]) < 0.05 && w.s + w.w / 2 > office.banner.s0 - 0.3 && w.s - w.w / 2 < office.banner.s1 + 0.3));
  // the hall's north side towards the meadow: both bands
  const hallN = W.filter((w) => w.v.key === 'hallNorth' && w.F.n[1] < -0.5);
  assert.equal(new Set(hallN.map((w) => w.y0)).size, 2);
  // the store has none; its street side and its west end open
  assert.ok(!W.some((w) => w.v.key === 'store'));
  const store = D.volumes.find((v) => v.key === 'store');
  assert.equal(wallsOf(store).filter((G) => FACING[store.open.walls](G.n)).length, 3);
});

test('the passage: the Duchliweg under the store\'s roof, clear of the walls, the posts, the stacks and the neighbour', async () => {
  const store = D.volumes.find((v) => v.key === 'store'), F = passageWall(), P = D.passage;
  // its east wall: from the roof's inner corner to the street front, facing west, within the store
  assert.deepEqual(F.a, P.corner);
  assert.ok(F.n[0] < -0.99 && F.len > 23 && F.len < 26);
  assert.ok(pointInRing(store.ring, ...onWall(F, F.len / 2, -1)) && pointInRing(store.ring, ...onWall(F, F.len / 2, 1)));
  // the store's walls round it: the street side's west end, the west side and the notch's wall, nothing else
  const stretches = wallsOf(store).map((W) => passageStretch(W));
  assert.equal(stretches.filter(Boolean).length, 3);
  const front = wallsOf(store).find((W) => W.n[1] > 0.9), cut = passageStretch(front);
  assert.ok(cut[0] === 0 && Math.abs(cut[1] - P.width) < 0.01 && front.len - cut[1] > 35);
  // the outline the player's walls stand on: the store without the bay
  const G = storeGround();
  assert.equal(G.length, store.ring.length - 1);
  for (const [across, along] of [[1, 2], [5, 0.5], [5, 12], [5, PASSAGE_LENGTH - 0.5], [7, 20]]) {
    const [x, z] = inPassage(across, along);
    assert.ok(pointInRing(store.ring, x, z) && !pointInRing(G, x, z) && intoPassage(x, z) > 0.5, `${across}, ${along}: not in the passage`);
  }
  assert.ok(pointInRing(G, 1540, -230) && pointInRing(G, ...onWall(F, 12, -1)));
  // the road runs through it: every point of its lane under the roof is in the bay, a metre off the posts and the
  // stacks, clear of the store's walls and of the old barn west of it (js/dischmaweg-data.js)
  const { HOUSES } = await import('../js/dischmaweg-data.js');
  const barn = HOUSES.find((h) => h.id === 'w1528041301').outline;
  const lane = DAVOS_DATA.roads.filter((r) => r.pts.some((v, i) => i % 2 === 0 && Math.hypot(v - 1519, r.pts[i + 1] + 231) < 14));
  assert.ok(lane.length >= 2);
  let under = 0;
  for (const r of lane) for (let i = 0; i + 3 < r.pts.length; i += 2) {
    const [ax, az, bx, bz] = r.pts.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az);
    for (let s = 0; s <= L; s += 0.5) for (const o of [-r.width / 2, 0, r.width / 2]) {
      const x = ax + ((bx - ax) * s) / L - ((bz - az) / L) * o, z = az + ((bz - az) * s) / L + ((bx - ax) / L) * o;
      assert.ok(!pointInRing(G, x, z), `the lane in the store at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      assert.ok(!pointInRing(barn, x, z), `the lane in the barn at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      if (!pointInRing(store.ring, x, z)) continue;
      under++;
      // (across the bay: east of the posts, west of the stacks)
      const d = intoPassage(x, z), fromStreet = F.len - ((x - F.a[0]) * F.u[0] + (z - F.a[1]) * F.u[1]);
      const stack = P.stacks.find((S) => fromStreet > S.s0 - 0.5 && fromStreet < S.s1 + 0.5);
      assert.ok(d > (stack ? stack.out : 0) + 0.4, `the lane ${d.toFixed(1)} m from the east wall at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  }
  assert.ok(under > 100, `${under} points of the lane under the roof`);
  // the posts stand west of the lane: 5 m in from the roof's edge is its middle
  assert.ok(P.posts.inset + P.posts.size / 2 < 5 - 1.75);
  // the board and the poster on the street side east of the passage, not on one another
  assert.ok(D.board.s0 > P.width && D.poster.s0 > D.board.s1 && D.poster.s1 < front.len / 2);
  // the banner on the wall, the stacks before it
  assert.ok(P.banner.s0 > 0 && P.banner.s1 < F.len && P.stacks.every((S) => S.s0 > 0 && S.s1 < F.len && S.out < 2));
});

test('the camera spots are finite, over the ground and look at the works', () => {
  for (const [k, v] of Object.entries(VIEWS)) {
    assert.equal(v.length, 6);
    assert.ok(v.every(Number.isFinite), k);
    assert.ok(v[1] > groundHeight(v[0], v[2]) + 1, `${k}: under the ground`);
    assert.ok(Math.hypot(v[3] - 1580, v[5] + 265) < 75, k);
  }
});

test('the works\' batches: excluded here only, by no other module', () => {
  const dir = new URL('../js/', import.meta.url);
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.js') && !n.startsWith('kuenzli') && n !== 'davos-geodata.js')) {
    const text = readFileSync(new URL(f, dir), 'utf8');
    for (const e of D.exclude) assert.ok(!text.includes(`x: ${e.x}, z: ${e.z}`), `${f} excludes ${e.x}, ${e.z} too`);
    for (const id of D.osm) assert.ok(!new RegExp(`\\b${id}\\b`).test(text) || ['names-data.js', 'shops-data.js', 'unsurveyed-buildings-data.js'].includes(f), `${f} names ${id}`);
  }
});

test('the works in Node: every vertex finite, every normal a unit, its meshes, the phone\'s materials SIMPLE_SKINS\' or the lettering\'s decal', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' ? () => ({ addColorStop: noop }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  for (const k of Object.keys(SIMPLE_SKINS)) { const f = SIMPLE_SKINS[k]; SIMPLE_SKINS[k] = (...a) => { const m = f(...a); m.userData.simpleSkin = k; return m; }; }
  const { buildKuenzli } = await import('../js/kuenzli.js');
  const { QUALITY } = await import('../js/quality.js');
  for (const simple of [false, true]) {
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildKuenzli(scene);
    QUALITY.simpleMaterials = was;
    assert.equal(group.userData.terrain, 'absolute');
    assert.deepEqual(group.children.map((m) => m.name.replace('Kuenzli ', '')).sort(), ['concrete', 'decal', 'glass', 'panel', 'roof', 'slats', 'trim']);
    let tris = 0;
    for (const m of group.children) {
      if (simple && !m.name.endsWith('decal')) assert.ok(m.material.userData.simpleSkin, `${m.name}: not a SIMPLE_SKINS material on the phone`);
      const g = m.geometry, p = g.attributes.position, nr = g.attributes.normal.array;
      tris += p.count / 3;
      for (const name of Object.keys(g.attributes)) for (const v of g.attributes[name].array) assert.ok(Number.isFinite(v), `${m.name}: a ${name} not finite`);
      for (let i = 0; i < nr.length; i += 3) assert.ok(Math.abs(Math.hypot(nr[i], nr[i + 1], nr[i + 2]) - 1) < 1e-3, `${m.name}: a normal not a unit`);
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > 3 && p.array[i] < 36.5, `${m.name}: a height of ${p.array[i]}`);
    }
    assert.ok(tris < 20000, `${tris} triangles`);
    // (the player's walls are OpenStreetMap's footprints, the store's its outline without the passage; this module's
    // own: the passage's posts and stacks, at world heights)
    assert.equal(colliders.length, 5 + D.passage.stacks.length);
    for (const c of colliders) {
      assert.ok(Number.isFinite(c.baseY) && c.maxY > c.baseY + 1 && c.maxX - c.minX < 6 && c.maxZ - c.minZ < 6);
      assert.ok(pointInRing(D.volumes[0].ring, c.obb.cx, c.obb.cz) && intoPassage(c.obb.cx, c.obb.cz) > 0);
    }
    const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
    assert.deepEqual(SURVEYED_FOOTPRINTS.get('w1528041302'), [storeGround()]);
  }
});
