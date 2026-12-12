import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HOUSES, KIND, WINDOWS, coverAt, fits, groundOutlines, insideAny, insideHouse, onWall, outerWalls, pointInRing, ringArea2, wallAt, wallLook,
  wallQuads, walls, winMetres
} from '../js/einzelbauten-6-data.js';
import { groundHeight } from '../js/terrain.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';

const osmRing = (id) => {
  const b = DAVOS_DATA.buildings.find((q) => q.id === id);
  const r = [];
  for (let i = 0; i < b.ring.length; i += 2) r.push([b.ring[i], b.ring[i + 1]]);
  return r;
};
// (the distance from a point to a ring's edges)
const toRing = (ring, x, z) => {
  let d = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
    const t = L2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)) : 0;
    d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return d;
};
const house = (key) => HOUSES.find((h) => h.key === key);
const footOf = (h) => Math.min(...walls(h).flatMap(({ F }) => [0, F.len / 2, F.len].map((s) => groundHeight(...onWall(F, s, 0.5))))) - 1;

test('the five houses: their OSM ids, their batches excluded once each (the Casanna has none), outlines at OSM\'s', () => {
  assert.deepEqual(HOUSES.map((h) => h.osm), ['w127025150', 'w116881233', 'w117012144', 'w117012253', 'w225913310']);
  const all = HOUSES.flatMap((h) => h.exclude);
  assert.equal(all.length, 4);
  for (const e of all) assert.ok(e.r === 3 && Number.isFinite(e.x) && Number.isFinite(e.z));
  for (const h of HOUSES) {
    // (the batch's centre inside its parts, or in the Krawattenhaus' notch on the north beside them)
    for (const e of h.exclude) assert.ok(insideHouse(h, e.x, e.z) || Math.min(...groundOutlines(h).map((r) => toRing(r, e.x, e.z))) < 2, `${h.key}: its batch's centre off its parts`);
    const own = osmRing(h.osm);
    const [cx, cz] = own.reduce(([a, b], [x, z]) => [a + x / own.length, b + z / own.length], [0, 0]);
    assert.ok(insideHouse(h, cx, cz), `${h.key}: OSM's middle inside its parts`);
    for (const p of h.parts) assert.ok(Math.abs(ringArea2(p.ring)) / 2 > 15, `${h.key} ${p.id}: an outline of some size`);
  }
  // (no batch of a neighbour within reach of an exclusion: the next ones the surveys list lie 20 m or more off)
  for (const e of all) for (const h of HOUSES) if (!h.exclude.includes(e)) assert.ok(!insideHouse(h, e.x, e.z));
});

test('the walls face out: a step out of every outer wall leaves the outlines, a metre out lies clear of them', () => {
  for (const h of HOUSES) {
    const rings = groundOutlines(h);
    for (const { part, F } of outerWalls(h)) {
      assert.ok(!pointInRing(part.ring, ...onWall(F, F.len / 2, 0.2)), `${h.key} ${part.id}: a wall facing in`);
      if (F.len < 2) continue;
      const [x, z] = onWall(F, F.len / 2, 1);
      assert.ok(!rings.some((r) => pointInRing(r, x, z)), `${h.key} ${part.id}: a metre out of a wall inside`);
      assert.ok(Math.min(...rings.map((r) => toRing(r, x, z))) > 0.48, `${h.key} ${part.id}: a metre out of the wall at ${x.toFixed(1)}, ${z.toFixed(1)} too near the outline`);
    }
  }
});

test('the floors add up to the surveyed heights; the windows start over the ground and end under the roof', () => {
  // (floors over the ground on the side the photos show: the Krawattenhaus 6 to the south, the Rose 5, the Casanna 5 to
  // the street, the Caselva 8 to the valley, the Aula's block 4 to the west)
  const count = (h, part, ground) => Math.floor((part.top - 0.3 - ground) / h.storey);
  assert.equal(count(house('krawattenhaus'), house('krawattenhaus').parts[0], -4.8), 5); // ground floor + 5
  assert.equal(count(house('rose'), house('rose').parts[0], 11.0), 4);
  assert.equal(count(house('casanna'), house('casanna').parts[0], -6.0), 5);
  assert.equal(count(house('caselva'), house('caselva').parts[0], 5.0), 7);
  assert.equal(count(house('samd-aula'), house('samd-aula').parts.at(-1), -9.4), 4);
  for (const h of HOUSES) {
    const base = footOf(h);
    for (const { part, F } of walls(h)) {
      const { kind } = wallLook(h, part, F), W = winMetres(h, kind);
      for (const q of wallQuads(h, part, F, groundHeight, base)) {
        assert.ok(q.y1 > q.y0 && q.s1 > q.s0 && q.y1 <= part.top + 1e-9 && q.y0 >= base - 1e-9);
        if (q.look !== 'open') continue;
        // the first window's sill over the highest ground along the quad, the last lintel under the roof
        let g = -Infinity;
        for (let j = 0; j <= 4; j++) g = Math.max(g, groundHeight(...onWall(F, q.s0 + ((q.s1 - q.s0) * j) / 4, 0.5)));
        const k = Math.ceil((q.y0 - h.floor - 1e-6) / h.storey);
        assert.ok(h.floor + k * h.storey + W.lo > g, `${h.key} ${part.id}: a window cut by the ground`);
        assert.ok(q.y1 <= part.top - 0.15 + 1e-9, `${h.key} ${part.id}: windows up to the roof`);
      }
    }
  }
});

test('no wall longer than 6 m and higher than 4 m stands without a window (but the hall\'s lettered one)', () => {
  for (const h of HOUSES) {
    const base = footOf(h);
    for (const { part, F } of outerWalls(h)) {
      if (F.len <= 6) continue;
      if (wallLook(h, part, F).shut) {
        // (shut for the lettering on it)
        assert.ok((h.signs || []).some((S) => !S.in && wallAt(h, [(S.wall[0][0] + S.wall[1][0]) / 2, (S.wall[0][1] + S.wall[1][1]) / 2]).F.a === F.a), `${h.key} ${part.id}: a shut wall without its lettering`);
        assert.ok(wallQuads(h, part, F, groundHeight, base).every((q) => q.look !== 'open'));
        continue;
      }
      const quads = wallQuads(h, part, F, groundHeight, base);
      let lo = Infinity;
      for (let s = 0; s <= F.len; s += 0.5) lo = Math.min(lo, Math.max(groundHeight(...onWall(F, s, 0.5)), coverAt(h, part, ...onWall(F, s, 0.3))));
      if (part.top - lo <= 4) continue;
      assert.ok(quads.some((q) => q.look === 'open'), `${h.key} ${part.id}: a blank wall of ${F.len.toFixed(1)} m at ${onWall(F, F.len / 2).map((v) => v.toFixed(1))}`);
      assert.ok(fits(h, wallLook(h, part, F).kind, F.len));
    }
  }
  // (the Krawattenhaus' garage: its doors on the service road's side)
  const g = house('krawattenhaus');
  assert.equal(wallLook(g, g.parts[1], wallAt(g, [962.5, -1204]).F).kind, KIND.garage);
});

test('balconies, doors and the lettering on their walls; the doors kept clear of the SAMD\'s yard walks', async () => {
  for (const h of HOUSES) {
    for (const B of h.balconies) {
      const w = wallAt(h, [(B.a[0] + B.b[0]) / 2, (B.a[1] + B.b[1]) / 2]);
      assert.ok(w.d < 0.8 && w.s > 0 && w.s < w.F.len, `${h.key}: a balcony off its wall`);
      for (const p of [B.a, B.b]) assert.ok(wallAt(h, p).d < 0.8);
      assert.ok(B.floors[1] * h.storey + h.floor + 1.1 < w.part.top);
    }
    for (const D of h.doors) {
      const w = wallAt(h, D.at);
      assert.ok(w.d < 0.5 && w.F.len > D.w + 1, `${h.key}: a door off its wall`);
      assert.ok(!insideAny(...onWall(w.F, w.s, 1.0)), `${h.key}: a door into a wall`);
    }
  }
  // the lettering: the Casanna's letters stand on its roof, inside its outline; the others on their walls, within them
  const ca = house('casanna'), S = ca.signs[0], [a, b] = S.wall, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  assert.ok(S.s[0] >= 0 && S.s[1] <= L && S.y[0] > 0.2);
  for (const s of S.s) assert.ok(insideHouse(ca, a[0] + ((b[0] - a[0]) * s) / L + (wallAt(ca, a).F.n[0] * -S.in), a[1] + ((b[1] - a[1]) * s) / L + (wallAt(ca, a).F.n[1] * -S.in)));
  for (const h of HOUSES) for (const Sg of h.signs || []) {
    if (Sg.in) continue;
    const [p, q] = Sg.wall, len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const w = wallAt(h, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]);
    assert.ok(w.d < 0.1 && Math.abs(w.F.len - len) < 0.2 && Sg.s[0] >= 0.3 && Sg.s[1] <= len - 0.3 && Sg.y[1] > Sg.y[0], `${h.key} ${Sg.key}: off its wall`);
    if (!Sg.ground && Sg.out < 1) assert.ok(Sg.y[1] < w.part.top - 0.3, `${h.key} ${Sg.key}: over the roof`);
  }
  // AULA between the ribbons of the first and second floor, the school's name over the side door's canopy
  const au = house('samd-aula'), A = au.signs[0];
  assert.ok(A.y[0] > au.floor + au.storey + winMetres(au, KIND.ribbon).hi && A.y[1] < au.floor + 2 * au.storey + winMetres(au, KIND.ribbon).lo);
  assert.ok(au.signs[1].y[0] > groundHeight(...au.doors[1].at) + 2.9);
  // the Rose's name on its deck's fascia
  const ro = house('rose');
  assert.ok(ro.signs[0].out > ro.deck.depth && ro.signs[0].y[0] >= ro.deck.top - ro.deck.fascia && ro.signs[0].y[1] <= ro.deck.top);
  // the walkers' ways across the yard (the side door to the Aula among them) stay outside the hall
  const { PATHS, yardToWorld, DOOR, START } = await import('../js/missions-data-samd.js');
  for (const pts of Object.values(PATHS)) for (let i = 0; i + 1 < pts.length; i++) for (let t = 0; t <= 1; t += 0.05) {
    const p = yardToWorld(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t);
    assert.ok(!insideHouse(au, p.x, p.z), `a walker's way through the Aula at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
  }
  for (const p of [DOOR, START]) assert.ok(!insideAny(p.x, p.z) && Math.min(...groundOutlines(au).map((r) => toRing(r, p.x, p.z))) > 3);
});

test('the neighbours\' hand-built outlines stay clear of these', async () => {
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  for (const m of ['buenda-ost', 'buenda-west', 'feg-davos', 'samd', 'herti', 'schulen-platz']) await import(`../js/${m}.js`);
  const mine = new Set(HOUSES.map((h) => h.osm));
  for (const [id, rings] of SURVEYED_FOOTPRINTS) {
    if (mine.has(id)) continue;
    for (const r of rings) for (const [x, z] of r) assert.ok(!insideAny(x, z), `${id}'s outline inside one of these at ${x}, ${z}`);
  }
});

test('the atlas\' cells apart; the window kinds fit a storey', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const { ATLAS } = await import('../js/einzelbauten-6.js');
  const cells = Object.values(ATLAS);
  for (const [x, y, w, h] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= 1024 && y + h <= 512);
  for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
    const [a, b] = [cells[i], cells[j]];
    assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1]);
  }
  for (const W of WINDOWS) assert.ok(W.lo >= 0 && W.hi > W.lo && W.hi < 3 && W.half < 1.5 + 1e-9);
});

test('the houses in Node: every vertex finite, every normal a unit, four meshes, the phone\'s materials plain, the outlines registered', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { SHOP_EXCLUSIONS } = await import('../js/shops.js');
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  for (const k of Object.keys(SIMPLE_SKINS)) { const f = SIMPLE_SKINS[k]; SIMPLE_SKINS[k] = (...a) => { const m = f(...a); m.userData.simpleSkin = k; return m; }; }
  const { buildEinzelbauten6 } = await import('../js/einzelbauten-6.js');
  for (const h of HOUSES) assert.equal(SURVEYED_FOOTPRINTS.get(h.osm).length, h.parts.length);
  assert.ok(SHOP_EXCLUSIONS.has('w117012144'));
  for (const simple of [false, true]) {
    const { QUALITY } = await import('../js/quality.js');
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildEinzelbauten6(scene);
    QUALITY.simpleMaterials = was;
    assert.equal(group.userData.terrain, 'absolute');
    assert.deepEqual(group.children.map((m) => m.name.replace('Einzelbauten 6 ', '')).sort(), ['decal', 'roof', 'trim', 'walls']);
    let tris = 0;
    for (const m of group.children) {
      const M = m.material;
      if (simple && m.name !== 'Einzelbauten 6 decal') {
        const procedural = M.colorNode || M.emissiveNode || M.roughnessNode || M.normalNode || M.positionNode;
        assert.ok(M.userData.simpleSkin || !procedural, `${m.name}: a full shader on the phone`);
      }
      const g = m.geometry, p = g.attributes.position, nr = g.attributes.normal.array;
      tris += p.count / 3;
      for (const name of Object.keys(g.attributes)) {
        const a = g.attributes[name].array;
        for (let i = 0; i < a.length; i++) assert.ok(Number.isFinite(a[i]), `${m.name}: a ${name} not finite`);
        if (name === 'color' || name === 'aHalf') assert.equal(g.attributes[name].count, p.count);
      }
      for (let i = 0; i < nr.length; i += 3) assert.ok(Math.abs(Math.hypot(nr[i], nr[i + 1], nr[i + 2]) - 1) < 1e-3, `${m.name}: a normal not a unit at vertex ${i / 3}`);
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > -20 && p.array[i] < 33, `${m.name}: a height of ${p.array[i]}`);
    }
    assert.ok(tris > 3000 && tris < 20000, `${tris} triangles`);
    assert.deepEqual(colliders, []);
  }
});
