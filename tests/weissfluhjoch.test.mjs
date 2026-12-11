import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WEISSFLUHJOCH, facesPhoto, footprints, hallBoxes, skinOf, inBox, onWall, outFrame, outwardRing, partAt, partById, pointInRing, ringArea2, roofAt, ropeCrossing, wallFrame
} from '../js/weissfluhjoch-data.js';
import { BERGBAHNEN } from '../js/bergbahnen-data.js';
import { funicularTrack } from '../js/funicular-track.js';
import { groundHeight } from '../js/terrain.js';

const W = WEISSFLUHJOCH;
const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
/** Is a → b (or b → a) a wall of the part? */
const isWall = (p, a, b) => p.ring.some((q, i) => { const r = p.ring[(i + 1) % p.ring.length]; return (near(q, a) && near(r, b)) || (near(q, b) && near(r, a)); });
const HALL = hallBoxes(funicularTrack(BERGBAHNEN.funiculars.find((f) => f.id === W.hall.line))[0]);

// A stand-in document (the atlas' canvas) and the build, once per profile
async function build(simple) {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { QUALITY } = await import('../js/quality.js');
  const { buildWeissfluhjoch } = await import('../js/weissfluhjoch.js');
  const was = QUALITY.simpleMaterials;
  QUALITY.simpleMaterials = simple;
  try { return buildWeissfluhjoch(new THREE.Scene()); } finally { QUALITY.simpleMaterials = was; }
}
// Points spread over every triangle of a mesh (its corners, the middle, along the edges)
function* samples(mesh, n = 4) {
  const p = mesh.geometry.attributes.position.array;
  for (let i = 0; i < p.length; i += 9) {
    for (let a = 0; a <= n; a++) for (let b = 0; a + b <= n; b++) {
      const u = a / n, v = b / n, w = 1 - u - v;
      yield [p[i] * w + p[i + 3] * u + p[i + 6] * v, p[i + 1] * w + p[i + 4] * u + p[i + 7] * v, p[i + 2] * w + p[i + 5] * u + p[i + 8] * v];
    }
  }
}

test('the volumes: outlines of some size, roofs over the walls\' base, the footprints registered', () => {
  for (const p of W.parts) {
    assert.ok(p.ring.length >= 4 && Math.abs(ringArea2(p.ring)) / 2 > 25, `${p.id}: an outline of some size`);
    for (const [x, z] of p.ring) assert.ok(roofAt(p, x, z) > W.base + 8 && roofAt(p, x, z) < 1150, `${p.id}: its roof at ${roofAt(p, x, z)}`);
  }
  // the excluded batches: each centre lies in or within a few metres of a part
  for (const e of W.exclude) assert.ok(W.parts.some((p) => pointInRing(p.ring, e.x, e.z) || p.ring.some(([x, z]) => Math.hypot(x - e.x, z - e.z) < 8)), `${e.x} ${e.z}`);
  const F = footprints();
  assert.deepEqual(Object.keys(F).sort(), ['w107675929', 'w107675934', 'w1526307047', 'w25675180']);
  assert.equal(F[W.osm].length, 10);
});

test('the walls face outwards: a step out of a wall leaves the outline', () => {
  for (const p of W.parts) {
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

test('the skins\' bands add up to the surveyed heights', () => {
  const S = W.slf, P = W.parsenn;
  // the institute: the basement row, two storeys of stone, a band of panels, the larch storey, panels, the white storey
  assert.ok(Math.abs(S.stone + 2 * S.storey - S.solar1) < 1e-9);
  assert.ok(Math.abs(S.solar2 - S.larch - S.storey) < 1e-9 && S.larch - S.solar1 === 1 && Math.abs(S.white - S.solar2 - 1) < 1e-9);
  assert.ok(Math.abs(partById('slf-main').top - (S.white + S.whiteStorey)) < 0.5, 'the white storey ends at the main roof');
  // the restaurant over the track's end: the undercroft, the glazed floor, the lettering's band, one orange storey
  // (its windows under the coping), the glazed floor over the ground before its fronts
  assert.ok(P.terrace < P.glazed && P.glazed < P.band && P.band + P.storey < P.top);
  // (one orange storey, its windows under the lower roof; the plain skin over it on the station)
  assert.ok(P.band + P.storey <= partById('station-east').top - 0.15 && P.band + P.storey < partById('station').top);
  for (const D of W.decks) {
    const F = wallFrame(D.a, D.b);
    for (const s of [D.from, (D.from + D.to) / 2, D.to]) assert.ok(groundHeight(...onWall(F, s, 0.5)) < P.terrace - 1.5, 'the glazed floor over the ground');
  }
  // the stone tower's head under its roof, its name on the head, the head over the ground
  const T = partById('station-annex'), m = W.towerFront.name;
  assert.ok(T.head < T.top - 5 && m.y0 > T.head && m.y1 < T.top - 0.3);
  assert.ok(groundHeight(...onWall(outFrame(W.towerFront.a, W.towerFront.b, T.ring), 4, 0.5)) < T.head - 12, 'a tall stone shaft under the head');
  // the station's storeys from its floor to its roofs
  assert.ok((partById('station').top - W.station.floor) / W.station.storey > 7.5);
});

test('the fronts: the names face the photograph\'s spot; the opening on the track; the ropes cross their walls', () => {
  const P = partById('station'), F = outFrame(W.front.a, W.front.b, P.ring), n = W.front.name;
  assert.ok(isWall(P, W.front.a, W.front.b));
  assert.ok(F.n[1] > 0.9 && facesPhoto(F) && skinOf(P, F) === 'parsenn', 'the restaurant\'s name faces south, towards the track below');
  for (const D of W.decks) assert.ok(W.parts.some((p) => isWall(p, D.a, D.b) && skinOf(p, outFrame(D.a, D.b, p.ring)) === 'parsenn'), 'a deck before the restaurant');
  assert.ok(n.from >= 0 && n.to <= F.len && n.y0 > W.parsenn.glazed && n.y1 < W.parsenn.band);
  const T = partById('station-annex'), Ft = outFrame(W.towerFront.a, W.towerFront.b, T.ring), m = W.towerFront.name;
  assert.ok(isWall(T, W.towerFront.a, W.towerFront.b) && Ft.n[1] > 0.9 && facesPhoto(Ft));
  assert.ok(m.from >= 0 && m.to <= Ft.len);
  // the opening on the gallery's south wall, the track's axis through its middle, facing down the track
  const O = W.portal, Fo = wallFrame(O.a, O.b);
  assert.ok(isWall(partById('gallery-end'), O.a, O.b) && Fo.n[1] > 0.9 && facesPhoto(Fo));
  const track = funicularTrack(BERGBAHNEN.funiculars.find((f) => f.id === W.hall.line))[0];
  const k = track.findIndex((q) => q.z < O.a[1] - 0.6); // (the first point past the wall's line, going up)
  const q = track[k];
  const s = (q.x - O.a[0]) * Fo.u[0] + (q.z - O.a[1]) * Fo.u[1];
  assert.ok(s - O.half > 0.3 && s + O.half < Fo.len - 0.3, `the track at ${s.toFixed(2)} m along the wall`);
  // the lookout on the restaurant's roof
  for (const [x, z] of W.lookout.ring) assert.equal(partAt(x, z), partById('station-east'));
  for (const o of W.openings) {
    const c = ropeCrossing(o), F2 = wallFrame(o.a, o.b);
    assert.ok(c.s > 0 && c.s < F2.len, `${o.lift}: the rope crosses the wall at ${c.s}`);
    const d = c.t * Math.hypot(c.next.x - c.node.x, c.next.z - c.node.z);
    assert.ok(d > 5 && d < 20, `${o.lift}: the wall ${d} m out from its end`);
    assert.ok(W.parts.some((p) => isWall(p, o.a, o.b)), `${o.lift}: a wall`);
    assert.equal(partAt(...onWall(c.F, c.s, 0.4)), null, `${o.lift}: the opening faces out`);
  }
});

test('the building in Node: every vertex finite, five meshes, nothing in the funicular\'s hall, the ropes free', async () => {
  const { group, colliders } = await build(false);
  assert.equal(group.userData.terrain, 'absolute');
  assert.deepEqual(group.children.map((m) => m.name).sort(), ['Weissfluhjoch decal', 'Weissfluhjoch glass', 'Weissfluhjoch roof', 'Weissfluhjoch trim', 'Weissfluhjoch walls']);
  for (const m of group.children) {
    const p = m.geometry.attributes.position;
    assert.ok(p.count > 0);
    for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
    for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] >= W.base - 1 && p.array[i] < 1160, `${m.name}: a height of ${p.array[i]}`);
  }
  // the hall: the last 45 m of the track and 8 m past its end
  assert.ok(HALL.length > 10);
  const end = HALL[HALL.length - 1];
  assert.ok(Math.hypot(end.x - -1926.8, end.z - -4088.6) < 12, 'the hall at the track\'s end');
  for (const m of group.children) for (const [x, y, z] of samples(m)) for (const b of HALL) assert.ok(!inBox(b, x, y, z, 0.01), `${m.name}: ${x.toFixed(1)} ${y.toFixed(1)} ${z.toFixed(1)} in the hall`);
  // the ropes: from a little past the wall they leave, 30 m on, 3.5 m either side, from 8 m under the rope to 1.5 m over it
  for (const o of W.openings) {
    const c = ropeCrossing(o), span = Math.hypot(c.next.x - c.node.x, c.next.z - c.node.z), ux = (c.next.x - c.node.x) / span, uz = (c.next.z - c.node.z) / span;
    const d0 = c.t * span + 1.2;
    for (const m of group.children) for (const [x, y, z] of samples(m, 2)) {
      const dx = x - c.node.x, dz = z - c.node.z, along = dx * ux + dz * uz, across = Math.abs(-dx * uz + dz * ux);
      if (along < d0 || along > d0 + 30 || across > 3.5) continue;
      const rope = c.node.y + ((c.next.y - c.node.y) * along) / span;
      assert.ok(y < rope - 8 || y > rope + 1.5, `${o.lift}: ${m.name} at ${along.toFixed(1)} m along the rope`);
    }
  }
  // the colliders: finite, at world heights
  assert.ok(colliders.length > 10);
  for (const c of colliders) {
    for (const k of ['minX', 'maxX', 'minZ', 'maxZ', 'minY', 'maxY', 'baseY']) assert.ok(Number.isFinite(c[k]), k);
    assert.ok(c.maxY > c.minY && c.obb && c.maxX > c.minX);
  }
});

test('the phone\'s profile: SIMPLE_SKINS on every wall, no full shader', async () => {
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  const marked = new Set();
  for (const k of Object.keys(SIMPLE_SKINS)) { const f = SIMPLE_SKINS[k]; SIMPLE_SKINS[k] = (...a) => { const m = f(...a); marked.add(m); return m; }; }
  const { group } = await build(true);
  for (const m of group.children) {
    const mat = m.material;
    const decal = mat.opacityNode && mat.transparent && !mat.emissiveNode && !mat.roughnessNode;
    const procedural = mat.colorNode || mat.emissiveNode || mat.roughnessNode || mat.normalNode || mat.positionNode;
    assert.ok(marked.has(mat) || decal || !procedural, `${m.name}: a full shader on the phone`);
  }
  assert.ok(group.children.length <= 9);
});

test('the places round it stay free: the helicopter\'s pad, the ground under the deck', () => {
  // the helicopter's depot south-east of the station (js/vehicle-depots.js)
  assert.equal(partAt(-1878.8, -4136.6), null);
  for (const p of W.parts) for (const [x, z] of p.ring) assert.ok(Math.hypot(x - -1878.8, z - -4136.6) > 15);
  // the terrace's deck stands over the ground
  const F = wallFrame(W.decks[0].a, W.decks[0].b);
  const g = groundHeight(...onWall(F, 8, W.decks[0].out));
  assert.ok(Number.isFinite(g) && g < W.parsenn.terrace - 1.2, `the ground under the deck at ${g}`);
});

test('the summer photograph from the north: the yellow block, the red-brown Gipfelbahn station, the gondola hall', () => {
  const north = (id) => { const p = partById(id), r = outwardRing(p.ring); return r.map((q, i) => wallFrame(q, r[(i + 1) % r.length])).filter((F) => F.len > 4 && F.n[1] < -0.9).map((F) => skinOf(p, F)); };
  assert.ok(north('slf-main').includes('yellow'));
  assert.ok(north('slf-north').includes('oxblood'));
  assert.ok(north('gondola').includes('redblock'));
  // the Gipfelbahn's west wall, where the rope leaves, faces the summer photograph's spot (its ropes to the right)
  const G = partById('gipfelbahn'), O = W.openings.find((o) => o.lift === 'Gipfelbahn');
  assert.equal(skinOf(G, outFrame(O.a, O.b, G.ring)), 'oxblood');
  // the walls no photograph shows are the plain skin
  const S = partById('station-slab'), r = outwardRing(S.ring);
  assert.ok(r.map((q, i) => skinOf(S, wallFrame(q, r[(i + 1) % r.length]))).every((k) => k === 'plain'));
});

test('the institute\'s long block east of the emblem\'s tower: its own footprint, the stone, panels and larch towards the valley, white behind', () => {
  const B = partById('slf-block'), r = outwardRing(B.ring), walls = r.map((q, i) => wallFrame(q, r[(i + 1) % r.length]));
  assert.ok(walls.filter((F) => F.len > 10 && F.n[1] > 0.9).every((F) => skinOf(B, F) === 'slf'), 'the long south front in the institute\'s skin');
  assert.ok(walls.every((F) => skinOf(B, F) === 'slf'), 'all round');
  for (const id of ['slf-top', 'slf-stair', 'slf-back']) assert.equal(partById(id).osm, 'w25675180');
  assert.equal(footprints().w25675180.length, 4);
  // (its windows from the sill up, the stone under the panels: the sill under the lowest panels, over the ground before it)
  const S = W.slf, shift = S.white - B.top;
  assert.ok(B.sill < S.solar1 - shift - 4 * S.storey + 0.1 && B.sill > groundHeight(-1890, -4086) + 5);
  // the long block stands against the stone tower with the emblem (its west wall along the tower's east wall)
  const T = partById('station-annex');
  assert.ok(T.ring.some(([x, z]) => B.ring.some(([u, v]) => Math.hypot(x - u, z - v) < 1.2)));
});

test('the lettering: each decal on a wall of its part, facing out, inside the wall, the atlas\' aspect kept', async () => {
  globalThis.document ||= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: () => () => ({ width: 10 }) }), style: {} }) };
  const { ATLAS } = await import('../js/weissfluhjoch.js');
  const list = [...W.decals, { part: 'station', a: W.front.a, b: W.front.b, ...W.front.name, cell: 'parsenn' }, { part: 'station-annex', a: W.towerFront.a, b: W.towerFront.b, ...W.towerFront.name, cell: 'slf' }];
  for (const d of list) {
    const P = partById(d.part), F = outFrame(d.a, d.b, P.ring);
    assert.ok(isWall(P, d.a, d.b), `${d.cell}: a wall of ${d.part}`);
    assert.ok(d.from >= 0 && d.to <= F.len && d.y1 < roofAt(P, ...d.a), `${d.cell}: inside the wall`);
    assert.equal(partAt(...onWall(F, (d.from + d.to) / 2, 0.4)), null, `${d.cell}: on an open face`);
    const [, , w, h] = ATLAS[d.cell];
    assert.ok(Math.abs((d.to - d.from) / (d.y1 - d.y0) / (w / h) - 1) < 0.08, `${d.cell}: the letters' aspect`);
  }
});

test('every triangle of the build has a unit normal (no degenerate quads)', async () => {
  const { group } = await build(false);
  for (const m of group.children) {
    const n = m.geometry.attributes.normal.array;
    for (let i = 0; i < n.length; i += 3) assert.ok(Math.abs(Math.hypot(n[i], n[i + 1], n[i + 2]) - 1) < 1e-3, `${m.name}: a normal`);
  }
});
