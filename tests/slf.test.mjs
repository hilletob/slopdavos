import test from 'node:test';
import assert from 'node:assert/strict';
import { EAST, FACADES, FRONT, SLF, faceOf, freeStanding, gridPosts, groundOutlines, onWall, outwardRing, pairedWindows, part, partAt, pointInRing, ringArea2, wallFrame, wallRows } from '../js/slf-data.js';
import { SLF as MISSION } from '../js/missions-data-expert.js';

const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
/** The part's outward walls, as js/slf.js lays them */
const walls = (p) => { const r = outwardRing(p.ring); return r.map((a, i) => wallFrame(a, r[(i + 1) % r.length])).filter((F) => F.len >= 0.05); };
/** Is the wall a → b one of the part's outward walls, in that direction? */
const isOutwardWall = (p, a, b) => walls(p).some((F) => near(F.a, a) && near(onWall(F, F.len), b));

test('the SLF\'s volumes: outlines of some size, the roofs of the survey, every streamed volume left out under one', () => {
  for (const p of SLF.parts) {
    assert.ok(p.ring.length >= 4 && Math.abs(ringArea2(p.ring)) / 2 > 15, `${p.id}: an outline of some size`);
    assert.ok(p.top > SLF.base + 8, `${p.id}: its roof over the base`);
    for (const f of Object.values(p.faces)) assert.ok(FACADES[f], `${p.id}: a facade ${f}`);
  }
  assert.equal(SLF.parts.length, 8);
  // the street wing's halves stand taller than the wings running north, the new east wing lower than the west wing
  assert.ok(part('front-west').top > part('west-wing').top && part('front-east').top > part('east-wing').top);
  assert.ok(part('west-wing').top > part('east-wing').top && part('east-wing').top > part('north-block').top);
  assert.equal(SLF.exclude.length, 3);
  // (each batch's centre: the west wing's and the north block's under them, batch 6's in the yard its wings close round)
  for (const e of SLF.exclude) {
    const xs = SLF.parts.flatMap((p) => p.ring.map((q) => q[0])), zs = SLF.parts.flatMap((p) => p.ring.map((q) => q[1]));
    assert.ok(e.x > Math.min(...xs) && e.x < Math.max(...xs) && e.z > Math.min(...zs) && e.z < Math.max(...zs), 'within the institute');
  }
  assert.ok(partAt(SLF.exclude[0].x, SLF.exclude[0].z) === part('west-wing') && partAt(SLF.exclude[2].x, SLF.exclude[2].z) === part('north-block'));
});

test('the walls face outwards: a step out of a wall leaves the outline', () => {
  for (const p of SLF.parts) {
    let out = 0, n = 0;
    for (const F of walls(p)) {
      if (F.len < 2) continue;
      n++;
      const [x, z] = onWall(F, F.len / 2, 0.2);
      if (!pointInRing(p.ring, x, z)) out++;
    }
    assert.equal(out, n, `${p.id}: ${out} of ${n} walls face out`);
  }
});

test('the floors add up: rows of windows over the ground, the bands in order, nothing over the roof', () => {
  for (const [style, bands] of Object.entries(FACADES)) {
    for (let i = 1; i < bands.length; i++) assert.ok(bands[i][1] >= bands[i - 1][2] - 1e-9, `${style}: the bands in order`);
  }
  // the street face: three floors (the ground floor glazed, two over photovoltaic bands), up to under the soffit
  const ribbon = wallRows('ribbon', SLF.base, part('front-east').top, 6.4);
  assert.deepEqual(ribbon.map((r) => r.k), ['sheet', 'glass', 'pv', 'glass', 'pv', 'glass', 'sheet']);
  assert.ok(Math.abs(ribbon[1].y0 - 6.4) < 1e-9, 'the shop glazing over the highest ground');
  // the new east wing: three floors each under a photovoltaic band, the top one the parapet; on the sunk yard side its
  // plinth closed up to the floor over the service road
  const grid = wallRows('grid', SLF.base, part('east-wing').top, 5.55);
  assert.deepEqual(grid.map((r) => r.k), ['sheet', 'glass', 'pv', 'glass', 'pv', 'glass', 'pv', 'sheet']);
  assert.ok(grid[grid.length - 1].y1 === part('east-wing').top && grid[grid.length - 2].y1 < part('east-wing').top);
  // the guessed wings: four floors of windows in the west wing, three in the north block
  assert.equal(wallRows('band', SLF.base, part('west-wing').top, 4.4).filter((r) => r.k === 'glass').length, 4);
  assert.equal(wallRows('band', SLF.base, part('north-block').top, 4.0).filter((r) => r.k === 'glass').length, 3);
  // a row of windows the ground would cut is closed, under the roof nothing
  for (const style of Object.keys(FACADES)) {
    for (const hi of [3.2, 5.0, 6.4]) {
      const rows = wallRows(style, SLF.base, 19.07, hi);
      assert.equal(rows[0].y0, SLF.base);
      assert.equal(rows[rows.length - 1].y1, 19.07);
      for (let i = 1; i < rows.length; i++) assert.ok(Math.abs(rows[i].y0 - rows[i - 1].y1) < 1e-9, `${style}: no gap`);
      for (const r of rows) if (r.k === 'glass' || r.k === 'win') assert.ok(r.y0 >= hi - 1e-9 && r.y1 - r.y0 >= 1.2 - 1e-9 && r.y1 <= 19.07 - 0.45 + 1e-9);
    }
  }
  // the punched windows within their walls, the posts at its ends
  for (const len of [9.6, 15.2, 22.5, 32.4]) {
    for (const w of pairedWindows(len)) assert.ok(w.s0 >= 0.6 - 1e-9 && w.s1 <= len - 0.6 + 1e-9);
    const g = gridPosts(len);
    assert.ok(Math.abs(g.at[g.at.length - 1] - len) < 1e-9 && g.bay > 2.4 && g.bay < 4.2);
  }
  assert.equal(gridPosts(Math.hypot(EAST.b[0] - EAST.a[0], EAST.b[1] - EAST.a[1])).at.length, 12, 'eleven bays on the service road');
});

test('the street face and the east wing\'s face: walls of their parts, the entrance, garage and door within them', () => {
  const S = wallFrame(FRONT.a, FRONT.b);
  assert.ok(isOutwardWall(part('front-east'), FRONT.a, FRONT.b), 'the street face is the east half\'s south wall');
  assert.ok(S.n[1] > 0.95, 'facing south (bigger z), the Flüelastrasse');
  assert.equal(faceOf(part('front-east'), S), 'ribbon');
  const K = FRONT.canopy;
  assert.ok(K.s0 > 1 && K.s1 < S.len - 1 && FRONT.doors.s0 > K.s0 && FRONT.doors.s1 < K.s1);
  assert.ok(K.y0 > FACADES.ribbon[0][2] - 0.4 && K.y1 <= FACADES.ribbon[1][1], 'the canopy at the ground floor\'s head');
  for (const s of [FRONT.pylon.s, FRONT.sign.s, ...FRONT.flags.s]) assert.ok(s > K.s1 && s < S.len + 3, 'east of the canopy');
  assert.ok(FRONT.sign.out + FRONT.sign.w / 2 < FRONT.pylon.out - FRONT.pylon.w / 2, 'the sign between the wall and the pylon');
  const E = wallFrame(EAST.a, EAST.b);
  assert.ok(isOutwardWall(part('east-wing'), EAST.a, EAST.b), 'the east wing\'s east wall, its south end first');
  assert.ok(E.n[0] > 0.95, 'facing east, the service road');
  const spans = [[EAST.garage.s0, EAST.garage.s1], [EAST.door.s0, EAST.door.s1], [EAST.canopy.s0, EAST.canopy.s1]];
  for (const [s0, s1] of spans) assert.ok(s0 >= 0 && s1 <= E.len);
  assert.ok(EAST.garage.s1 < EAST.door.s0, 'the garage at the south end, the door near the north end');
  assert.ok(EAST.door.s0 >= EAST.canopy.s0 && EAST.door.s1 <= EAST.canopy.s1);
  // nothing before the faces stands inside the building
  for (const { a, b } of freeStanding()) for (const q of [a, b]) assert.equal(partAt(...q), null);
});

test('the outlines the player\'s walls stand on: every part, under its OSM outline', () => {
  const out = groundOutlines();
  assert.deepEqual([...out.keys()].sort(), ['w117138547', 'w1178596285', 'w1527419588']);
  assert.equal([...out.values()].flat().length, SLF.parts.length);
  assert.ok(out.get(SLF.osm).includes(part('north-block').ring), 'the north block with the west wing');
});

test('the snow profile mission\'s door stays reachable: in the alley, clear of the walls and of what stands free', () => {
  const D = MISSION.door, S = MISSION.start;
  assert.equal(partAt(D.x, D.z), null);
  assert.equal(partAt(S.x, S.z), null);
  // a disc of its reach round it, free of the building (the alley between the street wing and the west wing is 5 m)
  let free = 0;
  for (let i = 0; i < 16; i++) { const t = (i / 16) * Math.PI * 2; if (!partAt(D.x + Math.cos(t) * 1.5, D.z + Math.sin(t) * 1.5)) free++; }
  assert.equal(free, 16);
  for (const { a, b } of freeStanding()) assert.ok(Math.hypot((a[0] + b[0]) / 2 - D.x, (a[1] + b[1]) / 2 - D.z) > 20);
  // the way from the start to the door crosses no volume
  for (let t = 0; t <= 1; t += 0.05) assert.equal(partAt(S.x + (D.x - S.x) * t, S.z + (D.z - S.z) * t), null);
});

async function build(simple) {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { QUALITY } = await import('../js/quality.js');
  const before = QUALITY.simpleMaterials;
  QUALITY.simpleMaterials = simple;
  try {
    const { buildSlf, ATLAS } = await import('../js/slf.js');
    const scene = new THREE.Scene();
    return { THREE, ATLAS, ...buildSlf(scene) };
  } finally { QUALITY.simpleMaterials = before; }
}

test('the building in Node: every vertex finite, six meshes, colliders for what stands free', async () => {
  const { group, colliders, ATLAS } = await build(false);
  assert.equal(group.userData.terrain, 'absolute');
  const names = group.children.map((m) => m.name).sort();
  assert.deepEqual(names, ['SLF decal', 'SLF flag', 'SLF glass', 'SLF pv', 'SLF roof', 'SLF sheet', 'SLF trim']);
  for (const m of group.children) {
    const p = m.geometry.attributes.position;
    assert.ok(p.count > 0);
    for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
    for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > SLF.base - 3 && p.array[i] < 24, `${m.name}: a height of ${p.array[i]}`);
  }
  assert.equal(colliders.length, freeStanding().length);
  for (const c of colliders) {
    for (const k of ['minX', 'maxX', 'minZ', 'maxZ', 'baseY', 'minY', 'maxY']) assert.ok(Number.isFinite(c[k]), k);
    assert.ok(c.maxY > c.baseY + 2 && c.baseY > 2 && c.baseY < 8);
    assert.ok(c.obb.hx > 0.05 && c.obb.hz > 0.05 && Math.abs(c.obb.cs ** 2 + c.obb.sn ** 2 - 1) < 1e-9);
  }
  // the atlas' cells apart and within it
  const cells = Object.values(ATLAS);
  for (const [x, y, w, h] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= 1024 && y + h <= 512);
  for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
    const [a, b] = [cells[i], cells[j]];
    assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1], 'cells apart');
  }
});

test('the phone\'s build: only the plain skins and the decal', async () => {
  const { group } = await build(true);
  for (const m of group.children) {
    const mat = m.material;
    if (m.name === 'SLF decal') { assert.ok(mat.transparent && mat.opacityNode && !mat.emissiveNode); continue; }
    if (m.name === 'SLF trim') { assert.ok(mat.vertexColors && !mat.colorNode && !mat.emissiveNode); continue; }
    assert.ok(m.name === 'SLF flag' || (!mat.roughnessNode && !mat.normalNode && !mat.positionNode), `${m.name}: no procedural shader`);
  }
});
