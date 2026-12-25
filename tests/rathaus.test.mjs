import test from 'node:test';
import assert from 'node:assert/strict';
import { groundHeight } from '../js/terrain.js';
import { RATHAUS, corniceEdges, groundOutlines, onWall, outwardRing, part, partAt, pointInRing, ringArea2, wallFrame, walls } from '../js/rathaus-data.js';

const W = walls(groundHeight);
const wallOf = (key) => W.find((w) => w.front === key);

test('the Rathaus\'s volumes: outlines of some size, the tower over the main block, the low wing under it', () => {
  for (const p of RATHAUS.parts) {
    assert.ok(p.ring.length >= 4 && Math.abs(ringArea2(p.ring)) / 2 > 15, `${p.id}: an outline of some size`);
    assert.ok(p.top > RATHAUS.base + 8, `${p.id}: its roof over the base`);
    assert.ok(RATHAUS.grids[p.grid], `${p.id}: a grid`);
  }
  assert.ok(part('tower').top > part('north').top + 3.5 && part('wing').top < part('front').top - 15);
  // the base under the lowest ground round the building
  let low = Infinity;
  for (const p of RATHAUS.parts) for (const [x, z] of p.ring) low = Math.min(low, groundHeight(x, z));
  assert.ok(RATHAUS.base < low - 0.5, `the base under the ground (${low})`);
  // the floors add up: the main block's top floor ends under its roof, the tower's half a storey up, a floor over it
  const g = RATHAUS.grids;
  for (let i = 1; i < g.main.length; i++) if (i > 2) assert.ok(Math.abs(g.main[i] - g.main[i - 1] - RATHAUS.storey) < 1e-9);
  assert.ok(g.main.at(-1) + RATHAUS.storey < part('front').top - 0.5);
  assert.ok(g.tower.at(-1) + 2.8 < part('tower').top && g.tower.at(-1) > part('north').top);
  assert.ok(g.wing.at(-1) + 3.3 < part('wing').top);
});

test('the walls face outwards, the fronts are where the photographs put them', () => {
  for (const p of RATHAUS.parts) {
    const ring = outwardRing(p.ring);
    for (let i = 0; i < ring.length; i++) {
      const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
      if (F.len < 2) continue;
      assert.ok(!pointInRing(p.ring, ...onWall(F, F.len / 2, 0.2)), `${p.id}: a wall facing in`);
    }
  }
  // the main front and the tower's on the street to the south (bigger z), the tower's west face to the west
  for (const k of ['main', 'tower']) { const w = wallOf(k); assert.ok(w && w.outer && w.F.n[1] > 0.9, k); }
  for (const k of ['towerWest', 'westWing']) { const w = wallOf(k); assert.ok(w && w.outer && w.F.n[0] < -0.9, k); }
  assert.equal(wallOf('tower').part, 'tower');
  assert.equal(wallOf('main').part, 'front');
  // the main front's east end stands beside St. Johann's tower (js/st-johann-data.js, its centre −549.9/279.6)
  assert.ok(Math.hypot(wallOf('main').b[0] + 549.9, wallOf('main').b[1] - 279.6) < 13);
  // every outer wall of every part is built, the plinth on the street at the first floor's level
  assert.equal(wallOf('main').plinth, RATHAUS.plinth);
  assert.equal(wallOf('tower').plinth, RATHAUS.plinth);
});

test('nothing stands in St. Johann: the Rathaus\'s outlines keep clear of the church\'s footprint', async () => {
  const { DAVOS_DATA } = await import('../js/davos-geodata.js');
  const church = DAVOS_DATA.buildings.find((b) => b.id === 'w116881075');
  const ring = [];
  for (let i = 0; i < church.ring.length; i += 2) ring.push([church.ring[i], church.ring[i + 1]]);
  for (const p of RATHAUS.parts) for (const [x, z] of p.ring) assert.ok(!pointInRing(ring, x, z), `${p.id}: ${x}/${z} in the church`);
  for (const [x, z] of ring) assert.equal(partAt(x, z), null);
});

test('the windows: on their walls, clear of the ground and the roof, not overlapping, the murals between them', () => {
  for (const w of W) {
    const ws = w.windows;
    for (const a of ws) {
      assert.ok(a.s - a.w / 2 > 0.25 && a.s + a.w / 2 < w.F.len - 0.25, `${w.part}: a window off its wall`);
      assert.ok(a.y + a.h < w.y1 - 0.4, `${w.part}: a window into the roof`);
      if (w.outer) {
        for (let s = a.s - a.w / 2; s <= a.s + a.w / 2; s += 0.25) assert.ok(groundHeight(...onWall(w.F, s, 0.5)) < a.y - 0.3, `${w.part}: a window cut by the ground`);
      } else assert.ok(a.y > w.y0 + 0.3, `${w.part}: a window under the roof below`);
    }
    for (let i = 0; i < ws.length; i++) {
      for (let j = i + 1; j < ws.length; j++) {
        const a = ws[i], b = ws[j];
        const apart = Math.abs(a.s - b.s) > (a.w + b.w) / 2 + 0.2 || a.y > b.y + b.h + 0.3 || b.y > a.y + a.h + 0.3;
        assert.ok(apart, `${w.part}: windows at ${a.s}/${a.y} and ${b.s}/${b.y} overlap`);
      }
    }
  }
  // the photographed fronts keep all their windows (none dropped for the ground)
  for (const k of ['main', 'tower', 'towerWest', 'westWing']) assert.equal(wallOf(k).windows.length, RATHAUS.fronts[k].windows.length, k);
  // five axes on the main front's upper floors, the arched window over the doors
  const main = RATHAUS.fronts.main, E = main.entrance;
  assert.equal(wallOf('main').windows.filter((w) => w.y > 6).length, 10);
  assert.ok(wallOf('main').windows.some((w) => w.kind === 'arch' && Math.abs(w.s - E.s) < 0.01));
  // the murals and the arms painted on stretches without windows, within their walls
  for (const k of ['main', 'tower']) {
    const w = wallOf(k);
    for (const m of RATHAUS.fronts[k].murals) {
      assert.ok(m.s0 > 0 && m.s1 < w.F.len && m.y0 > RATHAUS.plinth && m.y1 < w.y1 - 1);
      for (const a of w.windows) {
        const clear = m.s1 < a.s - a.w / 2 - 0.1 || m.s0 > a.s + a.w / 2 + 0.1 || m.y1 < a.y || m.y0 > a.y + a.h + 0.2;
        assert.ok(clear, `${k}: the ${m.key} over a window at ${a.s}/${a.y}`);
      }
    }
  }
  for (const s of E.arms) {
    assert.ok(Math.abs(s - E.s) > E.half + 0.6);
    for (const a of wallOf('main').windows) assert.ok(Math.abs(s - a.s) > a.w / 2 + 0.4 || E.armsY[0] > a.y + a.h || E.armsY[1] < a.y);
  }
  // the doors on the ground floor's level, the steps down to the street before them
  const f0 = RATHAUS.grids.main[1], F = wallOf('main').F;
  const g = groundHeight(...onWall(F, E.s, E.steps[2]));
  assert.ok(f0 > g && f0 - g < 1.2, `the doors ${f0 - g} m over the street`);
  assert.ok(E.steps[0] < E.s - E.half && E.steps[1] > E.s + E.half);
});

test('the tower\'s arms hang on its west face near the south-west corner; the masts stand on its roof', async () => {
  const w = wallOf('towerWest'), A = RATHAUS.fronts.towerWest.arms;
  for (const [, s0, s1, y0, y1] of A.boards) {
    assert.ok(s0 > 0.5 && s1 < w.F.len - 0.2 && y0 > w.plinth - 3 && y1 < part('north').top);
    for (const a of w.windows) assert.ok(s1 < a.s - a.w / 2 || s0 > a.s + a.w / 2 || y1 < a.y || y0 > a.y + a.h);
  }
  const { onRoofCorner } = await import('../js/rathaus-data.js');
  for (const m of [RATHAUS.pole, RATHAUS.antenna]) assert.equal(partAt(...onRoofCorner(m.corner, 'tower', m.inset)), part('tower'));
  // the cornice runs round the tower's four sides and over the street front
  const c = corniceEdges();
  assert.equal(c.filter((e) => e.part === 'tower').length, 4);
  assert.ok(c.some((e) => e.part === 'front' && e.F.len > 20));
});

test('the walls stand on the surveyed outlines; the missions\' doors nearby stay outside them', async () => {
  const rings = groundOutlines();
  assert.equal(rings.length, RATHAUS.parts.length);
  // (OpenStreetMap's footprint lies within a metre and a half of them, but for the low wing it leaves out)
  const { DAVOS_DATA } = await import('../js/davos-geodata.js');
  const osm = DAVOS_DATA.buildings.find((b) => b.id === RATHAUS.osm);
  assert.ok(osm, 'OpenStreetMap\'s building');
  for (let i = 0; i < osm.ring.length; i += 2) {
    const x = osm.ring[i], z = osm.ring[i + 1];
    let d = Infinity;
    for (const r of rings) for (let k = 0; k < r.length; k++) {
      const a = r[k], b = r[(k + 1) % r.length], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
      d = Math.min(d, Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz));
    }
    assert.ok(d < 1.5, `OSM's corner ${x}/${z} ${d.toFixed(2)} m off`);
  }
  // the Rot Liechtli's door (js/missions-data-local.js) across the street from the tower
  const { ROT_LIECHTLI } = await import('../js/missions-data-gastro.js');
  for (const p of [ROT_LIECHTLI.door, ROT_LIECHTLI.start]) {
    assert.equal(partAt(p.x, p.z), null);
    for (const r of rings) assert.ok(!pointInRing(r, p.x, p.z));
  }
});

async function build(simple) {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  const canvases = [];
  globalThis.document = { createElement: () => { const c = { width: 0, height: 0, getContext: () => ctx, style: {} }; canvases.push(c); return c; } };
  const THREE = await import('three/webgpu');
  const { QUALITY } = await import('../js/quality.js');
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  const was = QUALITY.simpleMaterials;
  QUALITY.simpleMaterials = simple;
  try {
    const { buildRathaus } = await import('../js/rathaus.js');
    const scene = new THREE.Scene();
    return { ...buildRathaus(scene), canvases, SIMPLE_SKINS };
  } finally { QUALITY.simpleMaterials = was; }
}

test('the building in Node: every vertex finite, five meshes, no colliders of its own, the atlas\'s cells apart', async () => {
  const { group, colliders, canvases } = await build(false);
  assert.equal(colliders.length, 0);
  assert.equal(group.userData.terrain, 'absolute');
  assert.deepEqual(group.children.map((m) => m.name).sort(), ['Rathaus decal', 'Rathaus flag', 'Rathaus glass', 'Rathaus roof', 'Rathaus trim', 'Rathaus wall']);
  for (const m of group.children) {
    const p = m.geometry.attributes.position;
    assert.ok(p.count > 0);
    for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
    for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] >= RATHAUS.base - 0.01 && p.array[i] < part('tower').top + 8, `${m.name}: a height of ${p.array[i]}`);
  }
  for (const name of ['Rathaus wall', 'Rathaus trim']) {
    const g = group.children.find((m) => m.name === name).geometry;
    assert.equal(g.attributes.color?.count, g.attributes.position.count, `${name}: a colour for every vertex`);
  }
  const { ATLAS } = await import('../js/rathaus.js');
  const cells = Object.entries(ATLAS);
  for (const [k, [x, y, w, h]] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= 1024 && y + h <= 512, k);
  for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
    const [a, [ax, ay, aw, ah]] = cells[i], [b, [bx, by, bw, bh]] = cells[j];
    assert.ok(ax + aw <= bx || bx + bw <= ax || ay + ah <= by || by + bh <= ay, `${a} and ${b} overlap`);
  }
  assert.ok(canvases.some((c) => c.width === 1024 && c.height === 512));
});

test('on the phone: only SIMPLE_SKINS\' materials, the vertex-coloured trim and the decals', async () => {
  const { group } = await build(true);
  for (const m of group.children) {
    const mat = m.material;
    const decal = mat.opacityNode && mat.transparent && !mat.emissiveNode && !mat.roughnessNode;
    const plainTrim = mat.vertexColors && !mat.colorNode && !mat.emissiveNode && !mat.roughnessNode;
    const simple = !mat.roughnessNode && !mat.normalNode && !mat.positionNode && (!mat.colorNode || m.name === 'Rathaus roof');
    assert.ok(decal || plainTrim || simple || m.name.endsWith(' flag'), `${m.name}: a full shader on the phone`);
  }
  assert.ok(group.children.find((m) => m.name === 'Rathaus wall').material.vertexColors);
});
