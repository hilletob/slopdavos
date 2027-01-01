import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WEISSFLUHJOCH, footprints, hallBoxes, skinOf, inBox, onWall, outFrame, outwardRing, partAt, partById, pointInRing, ringArea2, roofAt, ropeCrossing, wallFrame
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
    assert.ok(p.ring.length >= 4 && Math.abs(ringArea2(p.ring)) / 2 > 24, `${p.id}: an outline of some size`);
    for (const [x, z] of p.ring) assert.ok(roofAt(p, x, z) > W.base + 6 && roofAt(p, x, z) < 1122, `${p.id}: its roof at ${roofAt(p, x, z)}`);
  }
  // the excluded batches: each centre lies in or within a few metres of a part
  for (const e of W.exclude) assert.ok(W.parts.some((p) => pointInRing(p.ring, e.x, e.z) || p.ring.some(([x, z]) => Math.hypot(x - e.x, z - e.z) < 8)), `${e.x} ${e.z}`);
  assert.deepEqual(Object.keys(footprints()).sort(), ['w107675929', 'w107675934', 'w1526307047', 'w25675180']);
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

test('the roofs lie where swissSURFACE3D has them, the skins\' bands end at them', () => {
  // (read from the surface model at the middle of each roof, tools/surface.mjs; m in the world frame)
  const SURVEY = { restaurant: [-1930, -4079, 1112.8], 'restaurant-top': [-1930, -4090, 1115.8], tower: [-1917, -4078, 1108.7], 'yard-west': [-1954, -4084, 1108.4], 'yard-east': [-1919, -4092, 1108.3], 'north-wing': [-1934, -4102, 1111.7],
    'white-house': [-1963, -4088, 1113.7], 'slf-block': [-1895, -4096, 1115.4], 'slf-back': [-1892, -4104, 1120.4], 'slf-stair': [-1882, -4094, 1119.2], 'slf-tower': [-1906, -4096.5, 1118.1], 'yellow-house': [-1983, -4145, 1111.4], 'grey-box': [-1992, -4145, 1116.1],
    'gipfel-bay': [-2001.5, -4133, 1109.8], 'gipfel-hall': [-1995, -4133, 1111.8], gondola: [-1959, -4148, 1111.8], 'hall-east': [-1941, -4151, 1110.9], pavilion: [-1968, -4142, 1110.1], 'low-wing': [-1974, -4152, 1102.8], garage: [-2001, -4118, 1108.4], gallery: [-1925, -4062, 1097.7] };
  for (const [id, [x, z, y]] of Object.entries(SURVEY)) { assert.equal(partAt(x, z)?.id, id, `${id} at ${x} ${z}`); assert.ok(Math.abs(roofAt(partById(id), x, z) - y) < 0.55, `${id}: ${roofAt(partById(id), x, z).toFixed(1)} for ${y}`); }
  const S = W.slf, P = W.parsenn, L = W.larch;
  assert.ok(Math.abs(S.stone + 3 * S.storey - S.solar1) < 1e-6 && S.solar1 < S.larch && S.larch < S.solar2 && S.solar2 < S.top && S.top === partById('slf-block').top);
  assert.ok(P.terrace < P.low[0] && P.low[1] < P.high[0] && P.high[1] < P.top && P.top === partById('restaurant').top && P.terrace === W.terrace.y);
  assert.ok(L.sill < L.head && L.head < L.solar && L.top === partById('slf-back').top && L.sill > S.top);
});

test('the fronts: the restaurant towards the valley, the terrace before it, the lifts\' openings', () => {
  const P = partById('restaurant'), F = outFrame(W.front.a, W.front.b, P.ring), n = W.front.name;
  assert.ok(isWall(P, W.front.a, W.front.b) && F.n[1] > 0.9 && skinOf(P, F) === 'parsenn');
  assert.ok(n.from > W.front.pier && n.to <= F.len && n.y0 > W.parsenn.low[1] && n.y1 < W.parsenn.high[0], 'the lettering on the boards between the ribbons');
  // the terrace: level with the ground at its west end, over the slope at its outer edge, walked on
  const [x0, z0] = W.terrace.ring[0], [x1, z1] = W.terrace.ring[3];
  assert.ok(Math.abs(groundHeight(x0, z0) - W.terrace.y) < 1 && groundHeight(x1, z1) < W.terrace.y - 5, `${groundHeight(x0, z0)} ${groundHeight(x1, z1)}`);
  for (const o of W.openings) {
    const c = ropeCrossing(o), F2 = wallFrame(o.a, o.b), d = c.t * Math.hypot(c.next.x - c.node.x, c.next.z - c.node.z);
    assert.ok(c.s > 0 && c.s < F2.len && d > 5 && d < 20, `${o.lift}: the rope crosses the wall at ${c.s}, ${d} m out from its end`);
    assert.ok(W.parts.some((p) => isWall(p, o.a, o.b)) && partAt(...onWall(c.F, c.s, 0.4)) === null, `${o.lift}: the opening faces out`);
  }
});

test('the Gipfelbahn\'s ropes leave through its two mouths, its cabins stand on their floors', async () => {
  const { LIFT_TERMINALS } = await import('../js/bergbahnen.js'), t = LIFT_TERMINALS.find((q) => q.lift === 'Gipfelbahn' && q.valley), { node: a, next: b } = t;
  const L = Math.hypot(b.x - a.x, b.z - a.z), u = [(b.x - a.x) / L, (b.z - a.z) / L], n = [-u[1], u[0]];
  for (const m of W.mouths) {
    const F = outFrame(m.a, m.b, partById(m.part).ring); assert.ok(isWall(partById(m.part), m.a, m.b) && F.n[0] < -0.9);
    const hit = [-1, 1].map((e) => { const p = [a.x + (n[0] * e * t.gauge) / 2, a.z + (n[1] * e * t.gauge) / 2], d = ((F.a[0] - p[0]) * F.n[0] + (F.a[1] - p[1]) * F.n[1]) / (u[0] * F.n[0] + u[1] * F.n[1]), q = [p[0] + u[0] * d, p[1] + u[1] * d]; return { d, s: (q[0] - F.a[0]) * F.u[0] + (q[1] - F.a[1]) * F.u[1] }; }).find((h) => h.s > 0 && h.s < F.len);
    assert.ok(hit && Math.abs(hit.s - m.s) < 0.5, `${m.part}: the rope at ${hit?.s.toFixed(2)} m along the wall, the mouth at ${m.s}`);
    assert.ok(hit.d > 1.5 && hit.d < 4, `${m.part}: the wall ${hit.d.toFixed(1)} m before the rope's end`);
    const y = a.y + ((b.y - a.y) * hit.d) / L; assert.ok(y < m.y1 - 0.2 && y > m.y1 - 2, `${m.part}: the rope under the lintel: ${y}`);
    // (5.4 m of hanger, 2.6 m of cabin: js/lift-cabins.js)
    assert.ok(Math.abs(a.y - 8 - m.y0) < 0.35 && roofAt(partById(m.part), ...m.a) > m.y1 + 0.3);
  }
});

test('the building in Node: every vertex finite, six meshes, nothing in the funicular\'s hall, the ropes free', async () => {
  const { group, colliders } = await build(false);
  assert.equal(group.userData.terrain, 'absolute');
  assert.deepEqual(group.children.map((m) => m.name).sort(), ['Weissfluhjoch decal', 'Weissfluhjoch flag', 'Weissfluhjoch glass', 'Weissfluhjoch roof', 'Weissfluhjoch trim', 'Weissfluhjoch walls']);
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
    assert.ok(marked.has(mat) || decal || m.name.endsWith(' flag') || !procedural, `${m.name}: a full shader on the phone`);
  }
  assert.ok(group.children.length <= 10);
});

test('the places round it stay free: the helicopter\'s pad, the lifts\' stops; the decks are walked on', async () => {
  const { surfaceHeight } = await import('../js/terrain.js'), { LIFT_STOPS, FUNICULAR_STOPS } = await import('../js/lift-stops-data.js');
  for (const p of W.parts) for (const [x, z] of p.ring) assert.ok(Math.hypot(x - -1878.8, z - -4136.6) > 15);
  const stops = [LIFT_STOPS.w20011876.valley, FUNICULAR_STOPS?.['Parsennbahn|1160']?.top || { x: -1938, z: -4112 }];
  for (const s of stops) assert.equal(partAt(s.x, s.z), null, `a stop at ${s.x} ${s.z}`);
  for (const [x, z, y] of [[-1930, -4070, W.terrace.y], [-1952, -4084, partById('yard-west').top], [-1919, -4090, partById('yard-east').top]]) assert.ok(Math.abs(surfaceHeight(x, z) - y) < 0.05, `${x} ${z}: ${surfaceHeight(x, z)}`);
});

test('the skins after the photographs: what each side of the houses shows', () => {
  const side = (id, test) => { const p = partById(id), r = outwardRing(p.ring); return r.map((q, i) => wallFrame(q, r[(i + 1) % r.length])).filter((F) => F.len > 3 && test(F.n)).map((F) => skinOf(p, F)); };
  assert.ok(side('slf-back', (n) => n[1] > 0.7).every((k) => k === 'larch') && side('slf-back', (n) => n[0] < -0.7).every((k) => k === 'boards'));
  assert.ok(side('restaurant', (n) => n[0] < -0.7).every((k) => k === 'stone'));
  assert.ok(side('yellow-house', () => true).every((k) => k === 'yellow') && side('gondola', () => true).every((k) => k === 'redblock'));
  // (the block stands against the low stone wing under the emblem's tower)
  assert.ok(partById('slf-wing').ring.some(([x, z]) => partById('slf-block').ring.some(([u, v]) => Math.hypot(x - u, z - v) < 1.2)));
});

test('the lettering: each decal on a wall of its part, facing out, inside the wall, the atlas\' aspect kept', async () => {
  globalThis.document ||= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: () => () => ({ width: 10 }) }), style: {} }) };
  const { ATLAS } = await import('../js/weissfluhjoch.js');
  const list = [...W.decals, { part: 'restaurant', a: W.front.a, b: W.front.b, ...W.front.name, cell: 'parsenn' }];
  for (const d of list) {
    const P = partById(d.part), F = outFrame(d.a, d.b, P.ring);
    assert.ok(isWall(P, d.a, d.b), `${d.cell}: a wall of ${d.part}`);
    assert.ok(d.from >= 0 && d.to <= F.len && d.y1 < roofAt(P, ...d.a), `${d.cell}: inside the wall`);
    const before = onWall(F, (d.from + d.to) / 2, 0.4), q = partAt(...before); assert.ok(!q || roofAt(q, ...before) < d.y0, `${d.cell}: on an open face`);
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
