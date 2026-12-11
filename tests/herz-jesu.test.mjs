import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { groundHeight } from '../js/terrain.js';
import {
  HERZ_JESU, apseWalls, decals, footprints, forecourtWalls, groundAlong, onForecourt, onWall, rectWalls, roofHeight, toChurch, toWorld, wallSegments,
  wallTop, wingRoofY, wingWalls
} from '../js/herz-jesu-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { pointInRing, ringArea2 } from '../js/spital-data.js';

const K = HERZ_JESU;
const THICK_MIN = 0.3; // (the nave's roof slab over the apse's ridge)
const inAny = (x, z) => footprints().some((r) => pointInRing(r, x, z));

test('the church\'s frame: toWorld and toChurch undo each other; the survey\'s corners where the frame puts them', () => {
  for (const [a, b] of [[0, 0], [12, -7.77], [-16.3, -1.37], [11.28, 13.27]]) {
    const [x, z] = toWorld(a, b), [a2, b2] = toChurch(x, z);
    assert.ok(Math.abs(a - a2) < 1e-3 && Math.abs(b - b2) < 1e-3);
  }
  // (the nave's north-east corner and the tower's south-west one, as the survey has them)
  const ne = toWorld(K.nave.rect[1], K.nave.rect[2]), sw = toWorld(K.tower.rect[0], K.tower.rect[3]);
  assert.ok(Math.hypot(ne[0] - 498.8, ne[1] + 974.3) < 0.2 && Math.hypot(sw[0] - 474.1, sw[1] + 960.8) < 0.2);
});

test('the outlines: of some size, walls facing out, the parts touching each other', () => {
  const rings = footprints();
  assert.equal(rings.length, 5);
  for (const r of rings) {
    assert.ok(Math.abs(ringArea2(r)) / 2 > 6, 'an outline of some size');
    assert.ok(ringArea2(r) < 0, 'turned as wallFrame wants it');
  }
  const out = (walls, ring) => {
    for (const F of walls) {
      if (F.len < 0.5) continue;
      const [x, z] = onWall(F, F.len / 2, 0.2), [xi, zi] = onWall(F, F.len / 2, -0.2);
      assert.ok(!pointInRing(ring, x, z) && pointInRing(ring, xi, zi), 'a step out of the wall leaves its outline');
    }
  };
  const [nave, porch, apse, tower, wing] = rings;
  out(Object.values(rectWalls(K.nave.rect)), nave);
  out(Object.values(rectWalls(K.porch.rect)), porch);
  out(Object.values(rectWalls(K.tower.rect)), tower);
  out(apseWalls(), apse);
  out(Object.values(wingWalls()), wing);
  // the porch before the east gable, the apse before the west one, the wing on the south side; nothing of them inside
  // the nave but the tower's north edge (0.4 m in)
  assert.ok(K.porch.rect[0] === K.nave.rect[1] && K.apse.ring[0][0] === K.nave.rect[0] && K.wing.ring[3][1] === K.nave.rect[3]);
  assert.ok(K.tower.rect[2] < K.nave.rect[3] && K.nave.rect[3] - K.tower.rect[2] < 0.5);
  // OpenStreetMap's footprint w118240367 lies within 2.5 m of the outlines (the apse is not in it; its south-west corner
  // 1.8 m south of the nave's wall, the step in its east side by the wing 2.3 m east of the surveyed walls)
  const osm = [[499, -968.5], [502.7, -967.5], [501.2, -962.2], [497.5, -963.3], [495.8, -957.2], [493.6, -957.8], [492.5, -953.9], [474.4, -959], [475.5, -962.9], [470.4, -964.3], [475.2, -981], [500.5, -973.8]];
  for (const [x, z] of osm) {
    let best = Infinity;
    for (let dx = -3; dx <= 3; dx += 0.25) for (let dz = -3; dz <= 3; dz += 0.25) if (inAny(x + dx, z + dz)) best = Math.min(best, Math.hypot(dx, dz));
    assert.ok(best <= 2.5, `OSM's corner ${x}, ${z}: ${best} m from the outlines`);
  }
});

test('the heights: the survey\'s eaves and ridges, roofs over their walls, the parts\' roofs under the nave\'s', () => {
  const N = K.nave, P = K.porch, T = K.tower;
  assert.ok(Math.abs(wallTop(N) - 19.47) < 0.05, 'the nave\'s walls up to its roof (19.5 in the survey)');
  assert.equal(roofHeight(N, 0), 23.9);
  assert.ok(Math.abs(roofHeight(N, (N.rect[3] - N.rect[2]) / 2 + N.over) - N.eaves) < 1e-9);
  assert.ok(wallTop(P) < wallTop(N) && P.ridge < N.eaves - 4, 'the porch low before the gable');
  assert.ok(T.ridge > 39 && T.eaves - wallTop(N) > 15, 'the tower 20 m over the nave\'s eaves');
  assert.ok(K.apse.ridge < N.ridge - THICK_MIN && K.apse.wallTop < K.apse.ridge);
  // the wing's lean-to: from its eaves to the nave's wall, under the nave's eaves; at the tower's south face 14.9
  assert.ok(Math.abs(wingRoofY(K.wing.eaveB) - K.wing.eaves) < 1e-9 && Math.abs(wingRoofY(N.rect[3]) - K.wing.top) < 1e-9);
  assert.ok(K.wing.top < wallTop(N) - 2.5);
  assert.ok(Math.abs(wingRoofY(K.wing.ring[5][1]) - 14.86) < 0.05);
  // every wall's foot under the ground along it
  const walls = [...Object.values(rectWalls(N.rect)), ...Object.values(rectWalls(P.rect)), ...Object.values(rectWalls(T.rect)), ...apseWalls(), ...Object.values(wingWalls())];
  for (const F of walls) assert.ok(groundAlong(F).lo > K.base + 1, 'the walls reach under the ground');
});
test('the decals lie on their walls, under the roofs, windows over the ground; the atlas\' cells apart', async () => {
  const frames = {
    nave: rectWalls(K.nave.rect), porch: rectWalls(K.porch.rect), tower: rectWalls(K.tower.rect), wing: wingWalls(),
    apse: Object.fromEntries(apseWalls().map((F, i) => [i, F]))
  };
  const tops = { nave: wallTop(K.nave), porch: wallTop(K.porch), tower: wallTop(K.tower), wing: K.wing.wallTop, apse: K.apse.wallTop };
  const list = decals();
  assert.ok(list.length > 30);
  for (const d of list) {
    const [part, side] = d.wall.split('.'), F = frames[part][side];
    assert.ok(F, d.wall);
    assert.ok(d.s0 >= -1e-9 && d.s1 <= F.len + 1e-9 && d.s1 > d.s0, `${d.wall} ${d.key}: along its wall`);
    assert.ok(d.y1 > d.y0);
    // (the gable's and the porch front's decoration reach into the gables' triangles)
    const top = d.key === 'gable' ? K.nave.ridge : d.key === 'porchFront' ? K.porch.ridge : tops[part];
    assert.ok(d.y1 <= top + 1e-9, `${d.wall} ${d.key}: under the roof (${d.y1} > ${top})`);
    // windows and doors: their foot over the ground before them (none cut by it)
    const g = Math.max(groundHeight(...onWall(F, d.s0, 0.5)), groundHeight(...onWall(F, d.s1, 0.5)));
    if (d.key !== 'gable' && d.key !== 'porchFront') assert.ok(d.y0 > g, `${d.wall} ${d.key}: over the ground (${d.y0.toFixed(2)} ≤ ${g.toFixed(2)})`);
  }
  // the nave's side windows over the wing's roof; the tower's slits over the roofs round its foot
  for (const d of list.filter((q) => q.wall === 'nave.south' && q.key === 'oculus')) assert.ok(d.y0 > K.wing.top + 0.5);
  for (const d of list.filter((q) => q.wall === 'tower.north' && q.key === 'slit')) assert.ok(d.y0 > roofHeight(K.nave, K.tower.rect[2]));
  for (const d of list.filter((q) => (q.wall === 'tower.east' || q.wall === 'tower.south') && q.key === 'slit')) assert.ok(d.y0 > K.wing.top);
  // the wing's barred windows in a row over the highest ground along its south wall, clear of the door
  const W = list.filter((q) => q.wall === 'wing.south' && q.key === 'grilleWin'), D = list.find((q) => q.key === 'wingDoor');
  assert.ok(W.every((q) => q.y0 === W[0].y0) && W[0].y0 > groundAlong(frames.wing.south).hi + 0.5);
  for (const q of W) assert.ok(q.s1 < D.s0 - 0.5 || q.s0 > D.s1 + 0.5, 'a window clear of the door');
  // the atlas' cells inside it and apart
  const src = fs.readFileSync(new URL('../js/herz-jesu.js', import.meta.url), 'utf8');
  const cells = [...src.slice(src.indexOf('export const ATLAS = {'), src.indexOf('};', src.indexOf('export const ATLAS = {'))).matchAll(/(\w+): \[(\d+), (\d+), (\d+), (\d+)\]/g)]
    .map((m) => [m[1], ...m.slice(2).map(Number)]);
  assert.ok(cells.length >= 10);
  for (const [k, x, y, w, h] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= 1024 && y + h <= 512, `${k} inside the atlas`);
  for (let i = 0; i < cells.length; i++) {
    for (let j = i + 1; j < cells.length; j++) {
      const [ka, xa, ya, wa, ha] = cells[i], [kb, xb, yb, wb, hb] = cells[j];
      assert.ok(xa + wa <= xb || xb + wb <= xa || ya + ha <= yb || yb + hb <= ya, `${ka} and ${kb} apart`);
    }
  }
  for (const d of list) assert.ok(cells.some((c) => c[0] === d.key), `${d.key}: a cell`);
});

/** How far a world point lies from the forecourt's walls (their lines, the wall's thickness out from them) */
function nearWall(x, z) {
  let best = Infinity;
  for (const F of Object.values(forecourtWalls())) {
    const s = (x - F.a[0]) * F.u[0] + (z - F.a[1]) * F.u[1], o = (x - F.a[0]) * F.n[0] + (z - F.a[1]) * F.n[1];
    const ds = Math.max(0, -s, s - F.len), dout = Math.max(0, -o, o - K.forecourt.wall.thick);
    best = Math.min(best, Math.hypot(ds, dout));
  }
  return best;
}

test('the forecourt: between its walls east of the porch, off the roads, the walls stepping with the court', () => {
  const Q = K.forecourt, walls = forecourtWalls();
  // the walls face out of the court, run from the gable to short of the Promenade
  assert.ok(walls.north.n[1] < -0.9 && walls.south.n[1] > 0.9);
  assert.ok(Q.a0 === K.nave.rect[1] && Q.half < K.nave.rect[3] && Q.half > K.porch.rect[3] + 2);
  assert.ok(onForecourt(30, 0) && !onForecourt(14, 0) && onForecourt(14, 4) && !onForecourt(30, Q.half + 0.1));
  // nothing of it on a road: the walls' lines and the lamp more than half a road's width and a pavement off its line
  const pts = [];
  for (const F of Object.values(walls)) for (const o of [0, Q.wall.thick]) for (let s = 0; s <= F.len; s += 1) pts.push(onWall(F, s, o));
  pts.push(toWorld(Q.lamp.a, Q.lamp.b));
  const segDist = (p, a, b) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t);
  };
  let roads = 0;
  for (const r of DAVOS_DATA.roads) {
    const f = r.pts;
    if (!f || f.length < 4) continue;
    for (let i = 0; i + 3 < f.length; i += 2) {
      const a = [f[i], f[i + 1]], b = [f[i + 2], f[i + 3]];
      if (segDist([515, -965], a, b) > 80) continue;
      roads++;
      for (const p of pts) assert.ok(segDist(p, a, b) > (r.width || 4) / 2 + 1.5, `${r.name || r.id}: ${p.map((v) => v.toFixed(1))} on the road`);
    }
  }
  assert.ok(roads > 0, 'the roads round it looked at');
  // the walls: a metre over the court along it (stepping down with it), their foot under the ground on both sides
  for (const F of Object.values(walls)) {
    const seg = wallSegments(F);
    assert.ok(seg.length >= 6 && Math.abs(seg.at(-1).s1 - F.len) < 1e-9);
    for (const g of seg) {
      for (const s of [g.s0 + 0.2, g.s1 - 0.2]) {
        const court = groundHeight(...onWall(F, s, -0.6));
        assert.ok(g.top - court > 0.55 && g.top - court < 1.6, `a wall ${(g.top - court).toFixed(2)} m over the court`);
      }
      assert.ok(g.low < g.top - 0.6);
    }
  }
});

test('the missions\' places stay reachable: none inside the church\'s outlines or within a metre of them', async () => {
  const dir = new URL('../js/', import.meta.url);
  let n = 0;
  for (const f of fs.readdirSync(dir).filter((f) => /^missions-data.*\.js$/.test(f))) {
    const mod = await import(new URL(f, dir));
    const seen = new Set();
    const walk = (o, depth) => {
      if (!o || typeof o !== 'object' || seen.has(o) || depth > 8) return;
      seen.add(o);
      if (typeof o.x === 'number' && typeof o.z === 'number') {
        n++;
        for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) assert.ok(!inAny(o.x + dx, o.z + dz), `${f}: ${o.x}, ${o.z} in the church`);
        assert.ok(nearWall(o.x, o.z) > 1, `${f}: ${o.x}, ${o.z} by the forecourt's walls`);
      }
      for (const k of Object.keys(o)) walk(o[k], depth + 1);
    };
    for (const k of Object.keys(mod)) walk(mod[k], 0);
  }
  assert.ok(n > 100, `${n} places looked at`);
});

test('the church in Node: every vertex finite, five meshes, its outlines registered, the forecourt\'s colliders; the phone\'s materials', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { QUALITY } = await import('../js/quality.js');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { buildHerzJesu } = await import('../js/herz-jesu.js');
  assert.deepEqual(SURVEYED_FOOTPRINTS.get(K.osm), footprints());
  const build = () => {
    const scene = new THREE.Scene();
    const { group, colliders } = buildHerzJesu(scene);
    // (a box per wall segment and the lamp's post, at world heights)
    const segs = Object.values(forecourtWalls()).reduce((n, F) => n + wallSegments(F).length, 0);
    assert.equal(colliders.length, segs + 1);
    for (const c of colliders) {
      assert.ok([c.minX, c.maxX, c.minZ, c.maxZ, c.baseY, c.maxY, c.obb.cx, c.obb.cz].every(Number.isFinite));
      assert.ok(c.maxY > c.baseY + 1 && c.baseY === c.minY && c.obb.hz < 0.4 && c.obb.hx < 3.5);
      assert.ok(!inAny(c.obb.cx, c.obb.cz), 'a collider outside the church');
    }
    assert.equal(group.userData.terrain, 'absolute');
    return group;
  };
  const group = build();
  const names = group.children.map((m) => m.name).sort();
  assert.deepEqual(names, ['decal', 'glass', 'roof', 'trim', 'wall'].map((k) => `Herz-Jesu-Kirche ${k}`));
  for (const m of group.children) {
    const p = m.geometry.attributes.position;
    assert.ok(p.count > 0);
    for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
    for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > K.base - 1 && p.array[i] < 41, `${m.name}: a height of ${p.array[i]}`);
    // (everything within 30 m of the nave's middle, the forecourt within 40)
    for (let i = 0; i < p.array.length; i += 3) assert.ok(Math.hypot(p.array[i] - K.origin[0], p.array[i + 2] - K.origin[1]) < 40, `${m.name}: a vertex far off`);
  }
  // the phone: no procedural shader (the walls take the trim's vertex colours)
  const before = QUALITY.simpleMaterials;
  QUALITY.simpleMaterials = true;
  try {
    const phone = build();
    for (const m of phone.children) {
      const mat = m.material, decal = mat.opacityNode && mat.transparent && !mat.emissiveNode && !mat.roughnessNode;
      const simple = !mat.colorNode || m.name.endsWith('roof');
      assert.ok(decal || simple, `${m.name}: a simple material on the phone`);
    }
  } finally { QUALITY.simpleMaterials = before; }
});
