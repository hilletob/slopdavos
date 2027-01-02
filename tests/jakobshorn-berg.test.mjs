import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FOOTPRINTS, HALL, HALL_RING, JAKOBSHORN_BERG, ROPE, ROPE_DIR, bandsFor, bulgeChain, hallLocal, hallTop, inLane, isOpenEnd, offsetChain, onBulge,
  onWall, outwardRing, part, partAt, pointInRing, ringArea2, ropeY, stretchesOf, wallFrame
} from '../js/jakobshorn-berg-data.js';
import { BERGBAHNEN } from '../js/bergbahnen-data.js';
import { LIFT_PORTALS } from '../js/bergbahnen.js';

const J = JAKOBSHORN_BERG;
const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
/** Is a → b (or b → a) a wall of the ring? */
const isWall = (ring, a, b) => ring.some((q, i) => { const r = ring[(i + 1) % ring.length]; return (near(q, a) && near(r, b)) || (near(q, b) && near(r, a)); });
const walls = (ring) => ring.map((a, i) => [a, ring[(i + 1) % ring.length]]);

test('the volumes: outlines of some size, the bands from the base up to each roof without gaps', () => {
  assert.equal(J.exclude.length, 3);
  for (const p of J.parts) {
    assert.ok(p.ring.length >= 4 && Math.abs(ringArea2(p.ring)) / 2 > 60, `${p.id}: an outline of some size`);
    const S = J.schemes[p.scheme];
    assert.ok(S && S.line <= p.top && S.line > J.base, `${p.id}: the floors' grid under its roof`);
    // the scheme's bands follow each other from the base to the roof
    let y = p.foot ?? J.base;
    for (const [, y0, y1] of S.bands) { assert.ok(Math.abs(y0 - y) < 1e-9 && y1 > y0, `${p.id}: a band at ${y0}`); y = y1; }
    assert.ok(Math.abs(y - p.top) < 1e-9, `${p.id}: the bands end at the roof (${y})`);
    // a storey of windows is one storey of the grid
    for (const [kind, y0, y1] of S.bands) {
      if (kind !== 'windows') continue;
      const k = (S.line - y1) / J.storey;
      assert.ok(Math.abs(k - Math.round(k)) < 1e-6 && y1 - y0 <= J.storey + 1e-9, `${p.id}: the windows' band ${y0}–${y1} on the grid`);
    }
  }
  // the drum's floors after the photograph: plinth, the restaurant, two storeys, the band, the glazed storey, the parapet
  const kinds = J.schemes.main.bands.map((b) => b[0]);
  assert.deepEqual(kinds, ['closed', 'windows', 'windows', 'windows', 'frieze', 'closed', 'glass', 'closed', 'frieze', 'closed']);
  assert.ok(part('upper').top > part('main').top && part('main').top > part('east').top && part('east').top > part('north').top && part('head').top > part('upper').top);
});

test('every wall\'s stretches carry bands from the base to the roof, glass and windows over the ground', () => {
  for (const p of J.parts) {
    const ring = outwardRing(p.ring);
    for (const [a, b] of walls(ring)) {
      const st = stretchesOf(p, a, b), len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 0.05) continue;
      assert.ok(Math.abs(st[0].from) < 1e-6 && Math.abs(st.at(-1).to - len) < 0.01, `${p.id}: the stretches cover the wall`);
      for (const s of st) {
        const ground = 1006;
        const bands = bandsFor(p, a, b, s.from, s.to, ground);
        let y = p.foot ?? J.base;
        for (const q of bands) { assert.ok(Math.abs(q.y0 - y) < 0.06, `${p.id}: no gap at ${y} (${q.kind} from ${q.y0})`); y = q.y1; }
        assert.ok(Math.abs(y - p.top) < 1e-6, `${p.id}: up to the roof`);
        for (const q of bands) if (q.kind === 'windows' || q.kind === 'glass') assert.ok(q.y0 >= ground + 0.3, `${p.id}: no pane cut by the ground`);
      }
    }
  }
  // the walls facing into the hall are its dark inside up to its roof; the glazed storey over it
  const main = part('main'), a = [1532.4, 2542.0], b = [1528.4, 2543.4];
  const bands = bandsFor(main, a, b, 0, Math.hypot(a[0] - b[0], a[1] - b[1]));
  assert.equal(bands[0].tone, 'interior');
  assert.ok(Math.abs(bands[0].y1 - HALL.top) < 0.1 && bands.some((q) => q.kind === 'glass'));
});

test('the walls face outwards; the hall and the bulge outside the volumes they stand before', () => {
  for (const p of [...J.parts, { id: 'hall', ring: HALL_RING }]) {
    const ring = outwardRing(p.ring);
    let out = 0, n = 0;
    for (const [a, b] of walls(ring)) {
      const F = wallFrame(a, b);
      if (F.len < 2) continue;
      n++;
      const [x, z] = onWall(F, F.len / 2, 0.2);
      if (!pointInRing(p.ring, x, z)) out++;
    }
    assert.equal(out, n, `${p.id}: ${out} of ${n} walls face out`);
  }
  // the bulge runs round the drum (south-west), out of the main block, its corners mitred
  const chain = bulgeChain(), outer = offsetChain(chain, J.bulge.out);
  assert.ok(chain.length >= 6);
  for (let i = 1; i < chain.length; i++) assert.ok(onBulge(chain[i - 1], chain[i]));
  for (const q of outer) assert.ok(!pointInRing(part('main').ring, ...q), 'the bulge stands out of the drum');
  for (let i = 1; i < chain.length - 1; i++) {
    const F0 = wallFrame(chain[i - 1], chain[i]), F1 = wallFrame(chain[i], chain[i + 1]);
    for (const F of [F0, F1]) {
      const d = (outer[i][0] - chain[i][0]) * F.n[0] + (outer[i][1] - chain[i][1]) * F.n[1];
      assert.ok(Math.abs(d - J.bulge.out) < 0.02, 'mitred: the bulge as far out before both walls');
    }
  }
});

test('the south-east front: the name on the black panels, the terrace and the door before it', () => {
  const main = part('main'), N = J.name, F = wallFrame(N.a, N.b);
  assert.ok(isWall(main.ring, N.a, N.b));
  assert.ok(F.n[0] > 0.5 && F.n[1] > 0.5, 'facing south-east');
  assert.ok(!pointInRing(main.ring, ...onWall(F, F.len / 2, 0.3)));
  assert.ok(N.from >= 0 && N.from + N.w <= F.len);
  const bands = bandsFor(main, N.a, N.b, N.from, N.from + N.w);
  const black = bands.find((q) => q.tone === 'black');
  assert.ok(black && N.y0 >= black.y0 && N.y1 <= black.y1, 'the name on the black panels');
  for (const D of [J.deck, J.door]) assert.ok(near(D.a, N.a) && near(D.b, N.b));
  assert.ok(J.deck.to <= F.len && J.door.at - J.door.w / 2 > 0 && J.door.at + J.door.w / 2 < F.len);
  // the deck at the restaurant's floor: the windows' band starts there
  assert.ok(bands.some((q) => q.kind === 'windows' && Math.abs(q.y0 - J.deck.y) < 1e-9));
  // the upper block's black corner on its south-east wall, next to the main block
  const U = part('upper'), o = J.overrides[1];
  assert.ok(isWall(U.ring, o.a, o.b));
  const st = stretchesOf(U, o.b, o.a);
  assert.ok(st.length === 2 && bandsFor(U, o.b, o.a, st[0].from, st[0].to).some((q) => q.tone === 'black'));
  assert.ok(!bandsFor(U, o.b, o.a, st[1].from, st[1].to).some((q) => q.tone === 'black'));
});

test('the masts stand on the upper block\'s roof, the stone wall clear of the building', () => {
  for (const m of J.masts) {
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) assert.equal(partAt(m.at[0] + dx * (m.w / 2 + 0.3), m.at[1] + dz * (m.w / 2 + 0.3)), partAt(...m.at));
  }
  for (const p of J.wall.pts) {
    assert.equal(partAt(...p), null);
    for (const q of part('east').ring) assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) > 2.5, 'a way between the wall and the east wing');
  }
});

test('the hall: its frame on the ropes, its open end where js/bergbahnen.js draws the portal, the roof as surveyed', () => {
  const r = BERGBAHNEN.ropeways.find((q) => q.name === 'Jakobshornbahn Sektion 2'), n = r.supports.length;
  assert.deepEqual([r.supports[n - 1].x, r.supports[n - 1].z, r.supports[n - 1].y], [ROPE.node.x, ROPE.node.z, ROPE.node.y]);
  assert.deepEqual([r.supports[n - 2].x, r.supports[n - 2].z], [ROPE.prev.x, ROPE.prev.z]);
  assert.equal(LIFT_PORTALS['Jakobshornbahn Sektion 2|top'].d, ROPE.portal);
  // the node lies in the hall, on its axis, the portal's distance from the open end
  const nl = hallLocal(ROPE.node.x, ROPE.node.z);
  assert.ok(Math.abs(nl.dp - ROPE.portal) < 1e-6 && Math.abs(nl.x) < 1e-6 && pointInRing(HALL_RING, ROPE.node.x, ROPE.node.z));
  // one open end, across the ropes, as wide as the hall
  const open = walls(HALL_RING).filter(([a, b]) => isOpenEnd(a, b));
  assert.equal(open.length, 1);
  const F = wallFrame(...open[0]);
  assert.ok(Math.abs(F.u[0] * ROPE_DIR[0] + F.u[1] * ROPE_DIR[1]) < 1e-6 && Math.abs(F.len - (HALL.ne - HALL.sw)) < 1e-6);
  // the survey's roof: 1014.9 at the eave, 1017.1 at its knee (1527.4, 2532.3), 1017.3 over the back
  assert.ok(Math.abs(hallTop(1527.4, 2532.3) - 1017.05) < 0.1);
  assert.ok(Math.abs(hallTop(1523.5, 2527.7) - 1014.95) < 0.15);
  assert.equal(hallTop(1528.4, 2543.4), HALL.top);
  // the north-east wall where the survey has it, the south-west one 1.2 m out of the survey's
  assert.ok(Math.abs(hallLocal(1523.4, 2528.8).x - HALL.ne) < 0.1 && Math.abs(hallLocal(1529.7, 2536.2).x - HALL.ne) < 0.1);
  assert.ok(Math.abs(hallLocal(1513.9, 2536.8).x - (HALL.sw + 1.2)) < 0.15);
  // the lanes: wider than the cabin, inside the walls, outside the platform
  const outer = ROPE.gauge / 2 + ROPE.cabin.w / 2, inner = ROPE.gauge / 2 - ROPE.cabin.w / 2;
  assert.ok(outer + 0.1 < HALL.ne && outer + 0.1 < -HALL.sw && HALL.platform.x < inner - 0.1);
  assert.ok(Math.abs(ropeY(0) - ROPE.node.y) < 1e-9 && ropeY(30) < ROPE.node.y - 10);
});

test('the outlines registered: the volumes for the restaurant, the hall as built; the helicopter\'s spot clear', () => {
  assert.deepEqual(Object.keys(FOOTPRINTS).sort(), ['w1530502373', 'w328492013']);
  assert.equal(FOOTPRINTS.w328492013.length, J.parts.length) // (not the tower's head, but the plinth under the ring);
  assert.deepEqual(FOOTPRINTS.w1530502373, [HALL_RING]);
  // js/vehicle-depots.js: the helicopter on the flat by the ridge
  const heli = [1596.9, 2534.5];
  for (const rings of Object.values(FOOTPRINTS)) for (const ring of rings) assert.ok(!pointInRing(ring, ...heli));
  assert.ok(Math.hypot(heli[0] - J.wall.pts[0][0], heli[1] - J.wall.pts[0][1]) > 20);
});

// A stand-in canvas for the atlas
function fakeDocument() {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
}
// Every triangle of the meshes sampled every ~0.25 m: calls f(x, y, z, mesh) at each sample
function sampleTriangles(group, f) {
  for (const m of group.children) {
    const p = m.geometry.attributes.position.array;
    for (let i = 0; i < p.length; i += 9) {
      const A = [p[i], p[i + 1], p[i + 2]], B = [p[i + 3], p[i + 4], p[i + 5]], C = [p[i + 6], p[i + 7], p[i + 8]];
      const l = Math.max(Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]), Math.hypot(A[0] - C[0], A[1] - C[1], A[2] - C[2]), Math.hypot(B[0] - C[0], B[1] - C[1], B[2] - C[2]));
      const n = Math.min(240, Math.max(1, Math.ceil(l / 0.25)));
      for (let a = 0; a <= n; a++) for (let b = 0; a + b <= n; b++) {
        const u = a / n, v = b / n, w = 1 - u - v;
        f(A[0] * w + B[0] * u + C[0] * v, A[1] * w + B[1] * u + C[1] * v, A[2] * w + B[2] * u + C[2] * v, m);
      }
    }
  }
}

test('the building in Node: every vertex finite, six meshes, the cabins\' lanes free, colliders at world heights', async () => {
  fakeDocument();
  const THREE = await import('three/webgpu');
  const { buildJakobshornBerg } = await import('../js/jakobshorn-berg.js');
  const scene = new THREE.Scene();
  const { group, colliders } = buildJakobshornBerg(scene);
  assert.equal(group.userData.terrain, 'absolute');
  const names = group.children.map((m) => m.name.replace('Jakobshorn summit ', '')).sort();
  assert.deepEqual(names, ['decal', 'glass', 'metal', 'plaster', 'roof', 'trim']);
  for (const m of group.children) {
    const g = m.geometry, p = g.attributes.position;
    assert.ok(p.count > 0);
    for (const k of Object.keys(g.attributes)) assert.equal(g.attributes[k].count, p.count, `${m.name}: ${k} per vertex`);
    for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
    for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > J.base - 3 && p.array[i] < part('upper').top + 25, `${m.name}: a height of ${p.array[i]}`);
  }
  // nothing of it in the cabins' way, from 30 m out along the ropes to the cabin's end past the node
  let hits = 0, where = null;
  sampleTriangles(group, (x, y, z, m) => { if (inLane(x, y, z)) { hits++; where ||= `${m.name} at ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`; } });
  assert.equal(hits, 0, `in a lane: ${where}`);
  // the terrace and the stone wall's segments
  assert.equal(colliders.length, J.wall.pts.length);
  for (const c of colliders) {
    for (const k of ['minX', 'maxX', 'minZ', 'maxZ', 'baseY', 'minY', 'maxY']) assert.ok(Number.isFinite(c[k]), k);
    assert.ok(c.maxY > c.baseY && c.obb && c.baseY > 990 && c.maxY < 1030);
    // none on the hall's or the volumes' outlines (those walls are js/buildings.js')
    assert.equal(partAt(c.obb.cx, c.obb.cz), null);
    assert.ok(!pointInRing(HALL_RING, c.obb.cx, c.obb.cz));
  }
});

test('the phone\'s profile: SIMPLE_SKINS for the walls, the glass and the sheet', async () => {
  fakeDocument();
  const THREE = await import('three/webgpu');
  const { QUALITY } = await import('../js/quality.js');
  const was = QUALITY.simpleMaterials;
  QUALITY.simpleMaterials = true;
  try {
    const { buildJakobshornBerg } = await import('../js/jakobshorn-berg.js');
    const scene = new THREE.Scene();
    const { group } = buildJakobshornBerg(scene);
    for (const m of group.children) {
      const mat = m.material, decal = m.name.endsWith('decal');
      // (a skin's graph is shared; a decal is the atlas' colour and alpha; the trim a plain vertex-coloured material)
      if (decal) assert.ok(mat.transparent && mat.opacityNode);
      else if (m.name.endsWith('trim')) assert.ok(!mat.colorNode && mat.vertexColors);
      else assert.ok(!mat.roughnessNode && !mat.normalNode, `${m.name}: a simple skin`);
    }
    assert.ok(group.children.find((m) => m.name.endsWith('plaster')).material.vertexColors, 'the bands\' colours on the vertices');
  } finally { QUALITY.simpleMaterials = was; }
});
