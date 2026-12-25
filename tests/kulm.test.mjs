import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KULM, freePosts, groundOutlines, kulmColliders, offsetRing, oldDecals, onWall, outwardRing, part, partAt, pointInRing, ringArea2,
  stretchesOf, terraceEdges, terraceRails, wallFrame, windowBays
} from '../js/kulm-data.js';
import { WOLFGANG_ROAD } from '../js/missions-data-plough.js';
import { groundHeight } from '../js/terrain.js';

const near = (p, q, e = 0.06) => Math.hypot(p[0] - q[0], p[1] - q[1]) < e;
/** Is a → b a wall of the part, facing out as wallFrame has it? */
const isOutwardWall = (p, a, b) => {
  const r = outwardRing(p.ring);
  return r.some((q, i) => near(q, a) && near(r[(i + 1) % r.length], b));
};
/** The distance of a point from the plough's road (its centreline) */
function roadDistance(x, z) {
  let d = Infinity;
  for (let i = 0; i + 3 < WOLFGANG_ROAD.length; i += 2) {
    const ax = WOLFGANG_ROAD[i], az = WOLFGANG_ROAD[i + 1], bx = WOLFGANG_ROAD[i + 2], bz = WOLFGANG_ROAD[i + 3];
    const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    d = Math.min(d, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return d;
}

test('the hotel\'s volumes: outlines of some size, walls facing out, heights as surveyed', () => {
  for (const p of KULM.parts) {
    assert.ok(p.ring.length >= 4 && Math.abs(ringArea2(p.ring)) / 2 > 30, `${p.id}: an outline of some size`);
    assert.ok(p.top > KULM.base + 6 && p.top < 88, `${p.id}: its top`);
    const ring = outwardRing(p.ring);
    for (let i = 0; i < ring.length; i++) {
      const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
      if (F.len < 2) continue;
      const [x, z] = onWall(F, F.len / 2, 0.2);
      assert.ok(!pointInRing(p.ring, x, z), `${p.id}: wall ${i} faces out`);
    }
  }
  // the surveyed heights (swissBUILDINGS3D): the old house 87.8 with its top storey, the wing 84.9 and its top 87.2
  assert.equal(KULM.penthouse.top, 87.8);
  assert.equal(part('wing').top, 84.9);
  assert.equal(part('wingTop').top, 87.2);
  // the top storeys stand on their roofs
  for (const [x, z] of KULM.penthouse.ring) assert.equal(partAt(x, z)?.id, 'old');
  {
    const T = part('wingTop').ring, cx = T.reduce((n, q) => n + q[0], 0) / T.length, cz = T.reduce((n, q) => n + q[1], 0) / T.length;
    for (const [x, z] of T) {
      const l = Math.hypot(cx - x, cz - z);
      assert.ok(pointInRing(part('wing').ring, x + (cx - x) / l * 0.15, z + (cz - z) / l * 0.15), `the top storey's corner ${x} ${z} on the wing`);
    }
  }
  // every swissBUILDINGS3D centre left out lies in what is rebuilt, and no two exclusions reach a neighbour
  for (const e of KULM.exclude) assert.ok(partAt(e.x, e.z), `${e.x} ${e.z} is rebuilt`);
});

test('the floors add up to the surveyed heights on each side', () => {
  const old = part('old');
  // the old house: a tall ground floor over the road (y 72.0) and three floors of 3.1 m under its eaves
  const gWest = groundHeight(1738, -4170);
  assert.ok(gWest > 71.8 && gWest < 72.4, `the road at ${gWest}`);
  assert.ok(Math.abs((old.line - (72.0 + 3.8)) / old.storey - 3) < 1e-9);
  assert.equal(old.line, old.top);
  // its top storey: 2.35 m over the eaves' roof (85.45) to the surveyed 87.8
  assert.ok(KULM.penthouse.top - KULM.penthouse.y0 > 2.2);
  // the restaurant and the wing behind: the dining room on the road's level, a floor of rooms over it under the eaves
  for (const id of ['rest', 'east']) {
    const p = part(id), [lower, main, upper] = p.floors;
    assert.ok(main - lower > 3 && upper - main > 3 && p.top - upper > 3.2, id);
  }
  // the new wing: the plinth over the road (y 72.6–73.0), three floors of slats, the top storey
  const W = part('wing'), [t0, t1] = W.timber;
  assert.ok(Math.abs((t1 - t0) / W.storey - 3) < 1e-9 && t1 === W.top);
  assert.ok(t0 - groundHeight(1742, -4195) > 2.7, 'a storey of plinth on the road');
  assert.ok(t0 - groundHeight(1759.5, -4195) > 7, 'two towards the railway');
  assert.ok(part('wingTop').top - part('wingTop').floor > 2.2);
});

test('the timber faces, the white face and the lettering lie on the new wing\'s walls', () => {
  const W = part('wing'), Fc = KULM.faces;
  for (const f of [Fc.west, Fc.k, Fc.south]) assert.ok(isOutwardWall(W, f.a, f.b));
  const west = wallFrame(Fc.west.a, Fc.west.b), k = wallFrame(Fc.k.a, Fc.k.b), south = wallFrame(Fc.south.a, Fc.south.b);
  assert.ok(west.n[0] < -0.9, 'the west face faces the road');
  assert.ok(k.n[1] > 0.9 && k.n[0] < 0, 'the K face faces south-west');
  assert.ok(south.n[1] > 0.99, 'the white face south, over the link');
  const [r0, r1] = Fc.west.strip;
  assert.ok(r0 > 2 * 2.1 && west.len - r1 > 2 * 2.1 && r1 - r0 > 1.2, 'two boxes of two columns, the strip between');
  // the emblem and the name: on the closed part of the K face, within the slats' floors, the name under the emblem
  const K = Fc.k.k, N = Fc.k.name, [c0, c1] = Fc.k.column, [t0, t1] = W.timber;
  assert.ok(c0 === 0 && c1 - c0 >= 2 * KULM.winT.half + 0.8, 'a window column at its west end');
  assert.ok(K.s - K.size / 2 > c1 + 0.2 && K.s + K.size / 2 < k.len - 0.2 && N.s - N.w / 2 > c1 + 0.1 && N.s + N.w / 2 < k.len - 0.1);
  assert.ok(N.y1 < K.y0 && N.y0 > t0 && K.y0 + K.size < t1);
  // the K face is not hidden behind the link: a step out of it lies outside every part
  for (const s of [1, 4, 7.5]) assert.equal(partAt(...onWall(k, s, 0.4)), null);
});

test('the old house\'s decals lie between its windows; the atlas\' cells do not overlap', async () => {
  const W = KULM.win, old = part('old');
  for (const d of oldDecals()) {
    const F = wallFrame(...d.wall);
    assert.ok(d.s0 >= 0 && d.s1 <= F.len && d.y1 <= old.top && d.y0 > 72, `${d.key} within its wall`);
    // the stretch of wall it lies on, and that stretch's windows
    const run = stretchesOf(old, F).find((r) => r.from <= d.s0 + 1e-9 && r.to >= d.s1 - 1e-9);
    assert.ok(run, `${d.key}: on one stretch`);
    const bays = windowBays(run.from, run.to);
    // (the storey it lies in: windows from lo to hi over each foot, a grey surround of 0.11 m and the pediment over them)
    for (let foot = old.line - old.storey; foot > 72; foot -= old.storey) {
      const w0 = foot + W.lo - 0.12, w1 = foot + W.hi + 0.43;
      if (d.y1 <= w0 || d.y0 >= w1) continue;
      for (const b of bays) assert.ok(d.s1 <= b - W.half - 0.11 || d.s0 >= b + W.half + 0.11, `${d.key} clear of the window at ${b.toFixed(2)}`);
    }
  }
  const { ATLAS } = await import('../js/kulm.js');
  const cells = Object.entries(ATLAS);
  for (const [k, [x, y, w, h]] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= 1024 && y + h <= 512, k);
  for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
    const [, a] = cells[i], [, b] = cells[j];
    assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1], `${cells[i][0]} / ${cells[j][0]}`);
  }
});

test('the balconies, the terrace and the deck stand before their walls, outside the building', () => {
  for (const Bc of KULM.balconies) {
    const F = wallFrame(Bc.a, Bc.b);
    assert.ok(KULM.parts.some((p) => isOutwardWall(p, Bc.a, Bc.b)), 'on a wall, facing out');
    assert.ok(Bc.from >= 0 && Bc.to <= F.len + 0.4);
    // (out over the ground, or over the lower roof it is said to hang over)
    for (const s of [Bc.from + 0.3, (Bc.from + Bc.to) / 2, Bc.to - 0.3]) {
      const under = partAt(...onWall(F, s, Bc.out - 0.2));
      assert.ok(!under || (Bc.over && under.top <= Bc.over), `a balcony at ${s.toFixed(1)} over ${under?.id}`);
    }
  }
  // the terrace: its open edges have a rail but for the steps' opening
  const edges = terraceEdges();
  assert.ok(edges.length === 3, `${edges.length} open edges`);
  const rails = terraceRails(), gap = KULM.terrace.gap;
  assert.ok(rails.some(([a, b, s0]) => near(a, gap.a) && near(b, gap.b) && Math.abs(s0 - gap.to) < 1e-9));
  for (const [a, b] of KULM.deck.walls) assert.ok(KULM.parts.some((p) => isOutwardWall(p, a, b)), 'the deck along an outer wall');
  // the free posts stand outside the building
  for (const p of freePosts()) assert.equal(partAt(p.x, p.z), null);
  // the bridge spans from the new wing's white face to the old house's north wall
  const G = KULM.bridge;
  assert.ok(pointInRing(part('wing').ring, G.x, G.z0 - 0.5));
  assert.equal(partAt(G.x, G.z1 + 0.5)?.id, 'old');
});

test('the plough\'s road stays clear: the walls, the eaves, the terrace, the colliders 5.5 m and more from its line', () => {
  const pts = [];
  for (const p of KULM.parts) pts.push(...p.ring, ...offsetRing(p.ring, p.eaves || 0));
  pts.push(...KULM.terrace.ring, [KULM.flag.x, KULM.flag.z]);
  for (const [x, z] of pts) assert.ok(roadDistance(x, z) > 5.5, `${x} ${z}: ${roadDistance(x, z).toFixed(2)} m from the road's line`);
  for (const c of kulmColliders(groundHeight)) {
    for (const [x, z] of [[c.minX, c.minZ], [c.maxX, c.maxZ], [c.obb.cx, c.obb.cz]]) assert.ok(roadDistance(x, z) > 5.5);
  }
  // (and the railway behind: the deck's edge 4 m and more from the nearer track, OSM w117138477)
  const rail = [1772.3, -4147, 1768.5, -4159.1, 1765.3, -4179.1];
  const D = KULM.deck;
  for (const [a, b] of D.walls) {
    const F = wallFrame(a, b);
    for (let s = 0; s <= F.len; s += 1) {
      const [x, z] = onWall(F, s, D.out);
      let d = Infinity;
      for (let i = 0; i + 3 < rail.length; i += 2) {
        const ax = rail[i], az = rail[i + 1], dx = rail[i + 2] - ax, dz = rail[i + 3] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
        d = Math.min(d, Math.hypot(x - ax - t * dx, z - az - t * dz));
      }
      assert.ok(d > 4, `the deck ${d.toFixed(2)} m from the track`);
    }
  }
});

test('the outlines registered for the walls: the parts on the ground, each with its OSM footprint', () => {
  const g = groundOutlines();
  assert.deepEqual(Object.keys(g).sort(), [KULM.osm, KULM.osmNorth, KULM.osmWing].sort());
  assert.equal(g[KULM.osm].length, 5);
  for (const rings of Object.values(g)) for (const r of rings) assert.ok(r.length >= 4 && Math.abs(ringArea2(r)) > 40);
});

test('the colliders: thin boxes with finite heights, standing on the ground', () => {
  const cs = kulmColliders(groundHeight);
  assert.ok(cs.length >= 10);
  for (const c of cs) {
    for (const k of ['minX', 'maxX', 'minZ', 'maxZ', 'baseY', 'maxY']) assert.ok(Number.isFinite(c[k]), k);
    assert.ok(c.maxY > c.baseY + 0.8 && c.baseY > 66 && c.maxY < 90);
    assert.ok(Math.min(c.obb.hx, c.obb.hz) < 0.3, 'thin');
    assert.ok(c.baseY <= groundHeight(c.obb.cx, c.obb.cz) + 0.05, 'from the ground');
  }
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
    const { buildKulm } = await import('../js/kulm.js');
    return buildKulm(new THREE.Scene());
  } finally { QUALITY.simpleMaterials = was; }
}

test('the building in Node: every vertex finite, six meshes, its heights within the survey\'s', async () => {
  const { group, colliders } = await build(false);
  assert.equal(group.userData.terrain, 'absolute');
  assert.deepEqual(group.children.map((m) => m.name).sort(), ['Kulm decal', 'Kulm flag', 'Kulm glass', 'Kulm plaster', 'Kulm roof', 'Kulm timber', 'Kulm trim']);
  for (const m of group.children) {
    const p = m.geometry.attributes.position;
    assert.ok(p.count > 0);
    for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
    for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] >= KULM.base - 0.01 && p.array[i] <= 88.0, `${m.name}: a height of ${p.array[i]}`);
  }
  assert.ok(colliders.length >= 10);
});

test('on the phone: only SIMPLE_SKINS, the trim\'s vertex colours and the decals', async () => {
  // (SIMPLE_SKINS' materials marked as they are made, as .claude/skills/gebaeude-nach-foto/scripts/mobile-check.mjs does)
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  const saved = { ...SIMPLE_SKINS };
  for (const k of Object.keys(saved)) SIMPLE_SKINS[k] = (...a) => { const m = saved[k](...a); m.userData.simpleSkin = k; return m; };
  try {
    const { group } = await build(true);
    for (const m of group.children) {
      const mat = m.material;
      const decal = mat.opacityNode && mat.transparent && !mat.emissiveNode && !mat.roughnessNode;
      const plain = !mat.colorNode && !mat.emissiveNode && !mat.roughnessNode && !mat.normalNode && !mat.positionNode;
      assert.ok(mat.userData.simpleSkin || (m.name === 'Kulm decal' && decal) || m.name === 'Kulm flag' || (m.name === 'Kulm trim' && plain && mat.vertexColors), `${m.name}: a phone's material`);
    }
  } finally { Object.assign(SIMPLE_SKINS, saved); }
});
