import test from 'node:test';
import assert from 'node:assert/strict';
import {
  JOSEPHS_HOUSE as H, flatPart, floorsUnder, groundOutlines, inHouse, loggiaAt, loggiaBays, onWall, outwardRing, partOutlines, pitchedPart, pointInRing, ringArea2,
  roofAt, roofTriangles, roofWalls, wallFrame
} from '../js/josephs-house-data.js';

// (the house as its data have it; how it comes down onto the measured roof: tests/house-settle.test.mjs)
globalThis.HOUSES_AS_SURVEYED = true;

const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
/** Is a → b (or b → a) a wall of the ring? */
const isWall = (ring, a, b) => ring.some((q, i) => { const r = ring[(i + 1) % ring.length]; return (near(q, a) && near(r, b)) || (near(q, b) && near(r, a)); });

test("the Joseph's House's volumes: outlines of some size round the survey's batches, near OSM's footprint", () => {
  for (const p of [...H.flat, ...H.pitched]) {
    assert.ok(p.ring.length >= 4 && Math.abs(ringArea2(p.ring)) / 2 > 8, `${p.id}: an outline of some size`);
    for (const [x, z] of p.ring) assert.ok(x > -882 && x < -820 && z > 100 && z < 150, `${p.id}: near the hotel`);
  }
  for (const p of H.flat) assert.ok(p.top > H.plinthTop + 6 && p.top < 50, `${p.id}: its roof`);
  // every batch's centre lies in the house, none on the Marienkirche (north of z 106) or the Hotel National (x > -800)
  assert.equal(H.exclude.length, 10);
  for (const e of H.exclude) assert.ok(inHouse(e.x, e.z) && e.r <= 3, `${e.x}, ${e.z}`);
});

test('the player\'s walls: one outline round all volumes, no sliver or notch between them a player could enter', () => {
  const outlines = groundOutlines();
  assert.equal(outlines.length, 1);
  const ring = outwardRing(outlines[0]);
  const segDist = (x, z, a, b) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
  };
  const edgeDist = (x, z) => Math.min(...ring.map((a, i) => segDist(x, z, a, ring[(i + 1) % ring.length])));
  // it covers every volume: each corner of theirs inside it or on its line (within 0.3 m)
  for (const p of [...H.flat, ...H.pitched]) {
    for (const [x, z] of p.ring) assert.ok(pointInRing(ring, x, z) || edgeDist(x, z) < 0.3, `${p.id}: (${x}, ${z}) outside the walls`);
  }
  // and keeps to them: every corner of it within 0.9 m of a volume's outline (the closed notches' depth)
  for (const [x, z] of ring) assert.ok(inHouse(x, z) || partOutlines().some((r) => r.some((a, i) => segDist(x, z, a, r[(i + 1) % r.length]) < 0.9)), `(${x}, ${z}) off the volumes`);
  // as .claude/skills/gebaeude-nach-foto/scripts/in-game.mjs probe() walks it: 1 m before every wall of 2 m or more free for a player (0.48 m), 0.6 m
  // behind it inside
  let walls = 0;
  for (let i = 0; i < ring.length; i++) {
    const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
    if (F.len < 2) continue;
    walls++;
    const [x, z] = onWall(F, F.len / 2, 1);
    assert.ok(!pointInRing(ring, x, z) && edgeDist(x, z) > 0.48, `the wall ${ring[i]} → ${ring[(i + 1) % ring.length]}: blocked 1 m before it`);
    assert.ok(pointInRing(ring, ...onWall(F, F.len / 2, -0.6)), `the wall ${ring[i]}: not inside 0.6 m behind it`);
  }
  assert.ok(walls >= 15);
});

test('the walls face outwards: a step out of a wall leaves the outline', () => {
  for (const p of H.flat) {
    const ring = outwardRing(p.ring);
    let out = 0, walls = 0;
    for (let i = 0; i < ring.length; i++) {
      const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
      if (F.len < 2) continue;
      walls++;
      if (!pointInRing(p.ring, ...onWall(F, F.len / 2, 0.2))) out++;
    }
    assert.equal(out, walls, `${p.id}: ${out} of ${walls} walls face out`);
  }
  // under the pitched roofs: the roofs' outer edges, outside on wallFrame's n, a step out of the long ones outside
  // the roof (the slivers where two roofs meet aside)
  for (const p of H.pitched) {
    const walls = roofWalls(p);
    assert.ok(walls.length >= 6, p.id);
    let out = 0, n = 0;
    for (const w of walls) {
      assert.ok(Number.isFinite(w.ya) && Number.isFinite(w.yb) && w.ya > 41 && w.yb < 53, `${p.id}: a wall's top`);
      const F = wallFrame(w.a, w.b);
      if (F.len < 2) continue;
      n++;
      if (roofAt(p, ...onWall(F, F.len / 2, 0.3)) === null) out++;
      assert.ok(roofAt(p, ...onWall(F, F.len / 2, -0.3)) !== null, `${p.id}: the roof behind its wall`);
    }
    assert.equal(out, n, `${p.id}: ${out} of ${n} walls face out`);
  }
});

test('the floors: the plinth and four storeys to the centre\'s band, the roofs\' heights as surveyed', () => {
  const { plinthTop, storey } = H;
  // the terrace before the south front at 27.4–27.8: the plinth's arcade 3.6–4 m over it
  assert.ok(plinthTop - 27.8 > 3.4 && plinthTop - 27.4 < 4.2);
  assert.equal(floorsUnder(flatPart('core').top), 4);
  assert.ok(flatPart('core').top - (plinthTop + 4 * storey) > 1.2, 'the band over the arches');
  assert.equal(floorsUnder(47.2), 4, 'the west wing\'s eaves over four storeys');
  assert.equal(floorsUnder(flatPart('back').top), 2, 'the back wing: two storeys under its band');
  // the ridges: the west gable's and the west wing's at 52 m, the east wing's at 48.4
  const top = (id) => Math.max(...roofTriangles(pitchedPart(id)).flatMap((t) => [t[1], t[4], t[7]]));
  assert.ok(Math.abs(top('west-gable') - 52.1) < 0.05 && Math.abs(top('west-wing') - 52.3) < 0.05 && Math.abs(top('east-wing') - 48.4) < 0.05);
});

test('the loggias lie on their volumes\' walls, facing the terrace, their storeys under the roof', () => {
  for (const L of H.loggias) {
    const p = flatPart(L.part);
    assert.ok(isWall(p.ring, L.a, L.b), `${L.part}: its wall`);
    assert.equal(loggiaAt(L.b, L.a), L);
    const F = wallFrame(L.a, L.b);
    assert.ok(!pointInRing(p.ring, ...onWall(F, F.len / 2, 0.3)), `${L.part}: a on the left seen from outside`);
    assert.ok(F.n[1] > 0.6, `${L.part}: facing the terrace (south)`);
    const { n, w } = loggiaBays(F.len);
    assert.ok(n >= 2 && w > 2.4 && w < 3.8, `${L.part}: its bays`);
    const yTop = H.plinthTop + (L.floors + (L.arched ? 1 : 0)) * H.storey;
    assert.ok(yTop <= p.top - 0.3, `${L.part}: under the roof`);
  }
  // the name on the band over the centre's arches, within its wall
  const N = H.name, F = wallFrame(N.a, N.b), L = loggiaAt(N.a, N.b);
  assert.ok(L && L.arched && N.w < F.len - 2);
  assert.ok(N.y0 > H.plinthTop + 4 * H.storey && N.y1 < flatPart('core').top - 0.38);
});

test('the west gable faces the front: its windows within it, the lantern on its ridge, the dormers on the west wing\'s roof', () => {
  const G = H.gable, F = wallFrame(G.a, G.b), part = pitchedPart('west-gable');
  assert.ok(F.n[0] > 0.6 && F.n[1] > 0.6, 'facing south-east');
  assert.ok(roofWalls(part).some((w) => near(w.a, G.a)) && roofWalls(part).some((w) => near(w.b, G.b)));
  // the peak at s, the oculus under the slopes, the triple windows over the bay's roof
  const peak = roofAt(part, ...onWall(F, G.s, -0.1));
  assert.ok(peak > 51.8);
  const slope = (s) => roofAt(part, ...onWall(F, s, -0.1));
  for (const s of [G.s - G.oculus.r, G.s + G.oculus.r]) assert.ok(slope(s) > G.oculus.y + 0.2, `the oculus under the slope at ${s}`);
  assert.ok(slope(G.s) > G.oculus.y + G.oculus.r + 0.3);
  for (const s of [G.s - G.triple.w / 2, G.s + G.triple.w / 2]) assert.ok(slope(s) > G.triple.y1, `the triple windows under the slope at ${s}`);
  assert.ok(G.triple.y0 > flatPart('gable-bay').top && G.triple.y1 < G.oculus.y - G.oculus.r);
  const Lt = H.lantern, ridge = roofAt(part, Lt.x, Lt.z);
  assert.ok(ridge !== null && ridge > Lt.y0 && ridge < Lt.y0 + 1.5, 'the lantern stands on the ridge');
  const D = H.dormers, Fd = wallFrame(D.a, D.b), wing = pitchedPart('west-wing');
  for (const s of D.s) {
    const front = roofAt(wing, ...onWall(Fd, s, -D.back)), back = roofAt(wing, ...onWall(Fd, s, -D.back - D.depth));
    assert.ok(front !== null && back !== null, `a dormer at ${s} on the roof`);
    assert.ok(back > front + D.h + 0.6, `its back in the roof at ${s}`);
  }
});

test('no mission door, teleport or shop sign of its own on the house', async () => {
  const { SHOPS_DATA } = await import('../js/shops-data.js');
  const sign = SHOPS_DATA.find((s) => s.osm === H.osm);
  assert.ok(sign, 'js/shops-data.js names the hotel');
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: () => () => {} }), style: {} }) };
  const { SHOP_EXCLUSIONS } = await import('../js/shops.js');
  await import('../js/josephs-house.js');
  assert.ok(SHOP_EXCLUSIONS.has(H.osm), 'its hanging sign left out (the name is on the band)');
});

async function build(simple) {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { QUALITY } = await import('../js/quality.js');
  const was = QUALITY.simpleMaterials;
  QUALITY.simpleMaterials = simple;
  try {
    const { buildJosephsHouse } = await import('../js/josephs-house.js');
    const scene = new THREE.Scene();
    return buildJosephsHouse(scene);
  } finally { QUALITY.simpleMaterials = was; }
}

test('the building in Node: every vertex finite, five meshes, no colliders of its own', async () => {
  const { group, colliders } = await build(false);
  assert.equal(colliders.length, 0);
  assert.equal(group.userData.terrain, 'absolute');
  const names = group.children.map((m) => m.name.replace("Joseph's House ", '')).sort();
  assert.deepEqual(names, ['decal', 'loggia', 'roof', 'trim', 'walls']);
  let tris = 0;
  for (const m of group.children) {
    const p = m.geometry.attributes.position;
    assert.ok(p.count > 0);
    tris += p.count / 3;
    for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
    for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] >= H.base - 0.5 && p.array[i] < 57.5, `${m.name}: a height of ${p.array[i]}`);
    for (let i = 0; i < p.array.length; i += 3) assert.ok(Math.hypot(p.array[i] + 852, p.array[i + 2] - 127) < 45, `${m.name}: near the hotel`);
  }
  assert.ok(tris > 2500 && tris < 11000, `${tris} triangles`);
});

test('every face has a normal, and every pitched volume\'s walls close up to its roof (the gables\' ends too)', async () => {
  const { group } = await build(false);
  for (const m of group.children) {
    const n = m.geometry.attributes.normal.array;
    for (let i = 0; i < n.length; i += 3) assert.ok(Math.abs(Math.hypot(n[i], n[i + 1], n[i + 2]) - 1) < 1e-3, `${m.name}: a face without a normal`);
  }
  // the walls' triangles (facing out of the wall)
  const p = group.children.find((m) => m.name.endsWith('walls')).geometry.attributes.position.array;
  const tris = [];
  for (let i = 0; i < p.length; i += 9) tris.push([[p[i], p[i + 1], p[i + 2]], [p[i + 3], p[i + 4], p[i + 5]], [p[i + 6], p[i + 7], p[i + 8]]]);
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const covered = (q, out) => tris.some(([a, b, c]) => {
    const n = cross(sub(b, a), sub(c, a)), l = Math.hypot(...n);
    if (l < 1e-9 || dot(n, out) <= 0 || Math.abs(dot(n, sub(q, a))) / l > 0.02) return false;
    return [[a, b], [b, c], [c, a]].every(([u, v]) => dot(cross(sub(v, u), sub(q, u)), n) >= -1e-6);
  });
  for (const part of H.pitched) {
    for (const w of roofWalls(part)) {
      const F = wallFrame(w.a, w.b);
      if (F.len < 1) continue;
      // under the top's slope (a gable's end): a point just under it at a quarter, the middle and three quarters
      for (const t of [0.25, 0.5, 0.75]) {
        const [x, z] = onWall(F, F.len * t), y = w.ya + (w.yb - w.ya) * t - 0.15;
        assert.ok(covered([x, y, z], [F.n[0], 0, F.n[1]]), `${part.id}: the wall ${w.a} → ${w.b} open at ${t} (y ${y.toFixed(1)})`);
      }
    }
  }
});

test('on the phone every material is one of SIMPLE_SKINS\' or a decal (as mobile-check.mjs counts them)', async () => {
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  const saved = { ...SIMPLE_SKINS };
  for (const k of Object.keys(saved)) SIMPLE_SKINS[k] = (...a) => { const m = saved[k](...a); m.userData.simpleSkin = k; return m; };
  try {
    const { group } = await build(true);
    assert.equal(group.children.length, 5);
    for (const { material: m, name } of group.children) {
      const decal = m.opacityNode && m.transparent && !m.emissiveNode && !m.roughnessNode && !m.normalNode;
      const procedural = m.colorNode || m.emissiveNode || m.roughnessNode || m.normalNode || m.positionNode;
      assert.ok(m.userData.simpleSkin || decal || !procedural, `${name}: a full shader on the phone`);
    }
  } finally { Object.assign(SIMPLE_SKINS, saved); }
});

test('the atlas\' cells do not overlap and fit the canvas', async () => {
  const { ATLAS } = await import('../js/josephs-house.js');
  const cells = Object.values(ATLAS);
  for (const [x, y, w, h] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= 1024 && y + h <= 512);
  for (let i = 0; i < cells.length; i++) {
    for (let j = i + 1; j < cells.length; j++) {
      const [a, b] = [cells[i], cells[j]];
      assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1], `cells ${i} and ${j}`);
    }
  }
});
