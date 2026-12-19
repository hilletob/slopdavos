import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import {
  FELINA as D, VIEWS, floorOf, insideHouse, namedWall, onWall, outwardRing, pointInRing, ringArea2, roofTop, roofUnder, sOf, toLocal,
  toWorld, wallFrame
} from '../js/felina-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { groundHeight } from '../js/terrain.js';

test('the house\'s outline: about the building register\'s size round its middle, the walls facing out, by the street, clear of OpenStreetMap\'s buildings', () => {
  const ring = D.ground;
  const area = Math.abs(ringArea2(ring)) / 2;
  // (18.5 × 16 m less the two corner loggias; the register says 409 m² with the basement's reach)
  assert.ok(area > 260 && area < 409, `${area} m²`);
  const R = outwardRing(ring);
  for (let i = 0; i < R.length; i++) {
    const F = wallFrame(R[i], R[(i + 1) % R.length]);
    assert.ok(!pointInRing(ring, ...onWall(F, F.len / 2, 0.2)), 'a step out of a wall leaves the outline');
    assert.ok(pointInRing(ring, ...onWall(F, F.len / 2, -0.2)));
  }
  // the register's middle inside, within 1 m of the block's
  assert.ok(insideHouse(786.7, -966.4) && Math.hypot(...toLocal(786.7, -966.4)) < 1);
  // the old house's batches it takes out lie inside the block
  // (the old wing reached 1.3 m north of the new block)
  for (const e of D.exclude) { const [a, b] = toLocal(e.x, e.z); assert.ok(e.r === 3 && Math.abs(a) < D.a + 2 && Math.abs(b) < D.b + 2, `${e.x}, ${e.z}`); }
  // the east gable by the Dischmastrasse, 2–5.5 m off its edge
  const pairs = (f) => { const r = []; for (let i = 0; i < f.length; i += 2) r.push([f[i], f[i + 1]]); return r; };
  const road = DAVOS_DATA.roads.map((r) => ({ ...r, pts: pairs(r.pts) })).find((r) => r.name === 'Dischmastrasse' && r.pts.some(([x, z]) => Math.hypot(x - 797.1, z + 979.5) < 2));
  assert.ok(road, 'the Dischmastrasse by it');
  const toRoad = ([x, z]) => {
    let d = Infinity;
    for (let i = 0; i + 1 < road.pts.length; i++) {
      const [ax, az] = road.pts[i], [bx, bz] = road.pts[i + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
      d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
    return d - road.width / 2;
  };
  for (const b of [-D.b, D.b]) { const d = toRoad(toWorld(D.a, b)); assert.ok(d > 2 && d < 5.5, `the gable ${d.toFixed(2)} m off the street`); }
  // no OpenStreetMap building in it (OpenStreetMap lacks it)
  for (const q of DAVOS_DATA.buildings) for (let i = 0; i < q.ring.length; i += 2) assert.ok(!pointInRing(D.upper, q.ring[i], q.ring[i + 1]), q.id);
  // its walls by their names face where they say (z south): the east gable east-north-east, the north side north-north-west
  const e = namedWall('east'), n = namedWall('northUpper'), w = namedWall('westUpper'), s = namedWall('southUpper');
  assert.ok(e.n[0] > 0.8 && e.n[1] < 0 && n.n[1] < -0.8 && w.n[0] < -0.8 && s.n[1] > 0.8);
  assert.ok(Math.abs(e.len - 2 * D.b) < 1e-6 && Math.abs(n.len - 2 * D.a) < 1e-6);
});

test('the storeys and the roof: the heights in order over the ground, the roof over every wall with its overhangs', () => {
  for (const [x, z] of D.ground) {
    const g = groundHeight(x, z);
    assert.ok(D.base < g - 0.5 && Math.abs(D.gf - g) < 0.8, `the ground floor at the ground (${g.toFixed(2)})`);
  }
  assert.ok(D.base < D.gf && D.gf + 2.8 < D.f1 && D.f1 + 2.7 < D.f2 && D.f2 + 1.5 < D.eaves && D.eaves + 3 < D.ridge);
  assert.ok(Math.abs(roofUnder(D.b) - D.eaves) < 1e-9 && Math.abs(roofUnder(0) - D.ridge) < 1e-9 && roofTop(0) > roofUnder(0));
  // the pitch of a chalet's: 20–30°
  const pitch = (Math.atan((D.ridge - D.eaves) / D.b) * 180) / Math.PI;
  assert.ok(pitch > 20 && pitch < 30, `${pitch}°`);
  // the chimneys stand on the north slope, out of the roof
  for (const [a, b, y] of D.chimneys) assert.ok(b > 0 && b < D.b && Math.abs(a) < D.a && y > roofTop(b) + 0.4);
});

test('the openings: within their walls and storeys, under the roof, none on another, the shield clear of them in its cell\'s proportions', () => {
  const placed = [];
  for (const O of D.openings) {
    const F = namedWall(O.wall), s = sOf(F, O.c), y0 = floorOf(O.at) + O.y0, y1 = floorOf(O.at) + O.y1;
    assert.ok(s - O.w / 2 > 0.15 && s + O.w / 2 < F.len - 0.15, `${O.wall} ${O.c}: within its wall`);
    assert.ok(y1 > y0 + 0.5, `${O.wall} ${O.c}: of some height`);
    // under the next storey, or under the roof in the gables
    const next = { ground: D.f1, f1: D.f2, f2: Infinity }[O.at];
    assert.ok(y1 < next - 0.15, `${O.wall} ${O.c}: through its storey's ceiling`);
    if (F.axis === 'b') for (const c of [O.c - O.w / 2, O.c + O.w / 2]) assert.ok(y1 + 0.15 < roofUnder(c), `${O.wall} ${O.c}: through the roof`);
    else assert.ok(y1 < D.eaves - 0.1);
    for (const P of placed) {
      if (P.wall !== O.wall) continue;
      const apart = Math.abs(P.s - s) > (P.w + O.w) / 2 + 0.1 || P.y1 < y0 || y1 < P.y0;
      assert.ok(apart, `${O.wall}: ${O.c} on ${P.c}`);
    }
    placed.push({ wall: O.wall, s, w: O.w, c: O.c, y0, y1 });
  }
  // the photographs' east gable: seven French windows in the first storey, the balcony's three panes in the second
  assert.equal(D.openings.filter((O) => O.wall === 'east' && O.at === 'f1' && O.kind === 'french').length, 7);
  const S = D.shield, F = namedWall(S.wall), s = sOf(F, S.c), y0 = floorOf(S.at) + S.y0, y1 = floorOf(S.at) + S.y1;
  assert.ok(Math.abs(S.w / (y1 - y0) - 90 / 128) < 0.03, 'the shield in its cell\'s proportions');
  for (const P of placed.filter((p) => p.wall === S.wall)) assert.ok(Math.abs(P.s - s) > (P.w + S.w) / 2 + 0.2 || P.y1 < y0 || y1 < P.y0, `the shield on ${P.c}`);
  // the balconies within their walls, the east one over the street's French windows
  for (const Bl of D.balconies) {
    const G = namedWall(Bl.wall);
    for (const c of [Bl.c0, Bl.c1]) assert.ok(sOf(G, c) > 0.3 && sOf(G, c) < G.len - 0.3);
    assert.ok(floorOf(Bl.at) - 1.5 > groundHeight(...onWall(G, G.len / 2, Bl.depth)), 'a balcony high over the ground');
  }
});

test('the camera spots are finite, over the ground and look at the house', () => {
  for (const v of Object.values(VIEWS)) {
    assert.equal(v.length, 6);
    assert.ok(v.every(Number.isFinite));
    assert.ok(v[1] > groundHeight(v[0], v[2]) + 0.5, 'a camera over the ground');
    assert.ok(Math.hypot(v[3] - 786.2, v[5] + 966.2) < 12, 'looking at the house');
  }
});

test('the old house\'s batches: excluded here only, by no other module', () => {
  const dir = new URL('../js/', import.meta.url);
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('-data.js') || f === 'felina-data.js' || f === 'davos-geodata.js') continue;
    const s = readFileSync(new URL(f, dir), 'utf8');
    for (const e of D.exclude) assert.ok(!s.includes(`x: ${e.x}, z: ${e.z}`), `${f} excludes ${e.x}, ${e.z} too`);
  }
});

test('the house in Node: every vertex finite, every normal a unit, its meshes, the phone\'s materials SIMPLE_SKINS\' or the shield\'s decal, colliders along its walls', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  for (const k of Object.keys(SIMPLE_SKINS)) { const f = SIMPLE_SKINS[k]; SIMPLE_SKINS[k] = (...a) => { const m = f(...a); m.userData.simpleSkin = k; return m; }; }
  const { buildFelina } = await import('../js/felina.js');
  const { QUALITY } = await import('../js/quality.js');
  for (const simple of [false, true]) {
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildFelina(scene);
    QUALITY.simpleMaterials = was;
    assert.equal(group.userData.terrain, 'absolute');
    assert.deepEqual(group.children.map((m) => m.name.replace('Felina ', '')).sort(), ['boards', 'decal', 'glass', 'render', 'roof', 'trim']);
    let tris = 0;
    for (const m of group.children) {
      if (simple && !m.name.endsWith('decal')) assert.ok(m.material.userData.simpleSkin, `${m.name}: not a SIMPLE_SKINS material on the phone`);
      const g = m.geometry, p = g.attributes.position, nr = g.attributes.normal.array;
      tris += p.count / 3;
      for (const name of Object.keys(g.attributes)) for (const v of g.attributes[name].array) assert.ok(Number.isFinite(v), `${m.name}: a ${name} not finite`);
      for (let i = 0; i < nr.length; i += 3) assert.ok(Math.abs(Math.hypot(nr[i], nr[i + 1], nr[i + 2]) - 1) < 1e-3, `${m.name}: a normal not a unit`);
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > D.base - 0.1 && p.array[i] < D.ridge + 1.5, `${m.name}: a height of ${p.array[i]}`);
    }
    assert.ok(tris < 12000, `${tris} triangles`);
    // a collider along every wall at the ground and the loggias' two posts, of the house's height
    assert.equal(colliders.length, D.ground.length + D.posts.length);
    for (const c of colliders) {
      assert.ok(Number.isFinite(c.minY) && c.maxY > c.minY + 5 && c.obb);
      assert.ok(Math.hypot(c.obb.cx - 786.2, c.obb.cz + 966.2) < 13);
    }
  }
});
