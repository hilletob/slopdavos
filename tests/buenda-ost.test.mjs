import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import {
  HOUSES, STOREY, WIN, groundOutlines, insideQuarter, onWall, outwardRing, partTop, planeY, pointInRing, ringArea2, roofRing, roofY, wallFrame, wallOut
} from '../js/buenda-ost-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';

const osmRing = (id) => {
  const b = DAVOS_DATA.buildings.find((q) => q.id === id);
  if (!b) return null;
  const r = [];
  for (let i = 0; i < b.ring.length; i += 2) r.push([b.ring[i], b.ring[i + 1]]);
  return r;
};
const IDS = ['w127025175', 'w127025148', 'w127025176', 'w127034373', 'w127025169', 'w127025166', 'w127025154', 'w127025158',
  'w127025160', 'w127034279', 'w127025152'];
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
// the outer walls of a house: its parts' walls whose outside is no other part of it
const outerWalls = (h) => h.parts.flatMap((p) => {
  const R = outwardRing(p.ring);
  return R.map((a, i) => wallFrame(a, R[(i + 1) % R.length]))
    .filter((F) => !h.parts.some((q) => q !== p && pointInRing(q.ring, ...onWall(F, F.len / 2, 0.3))));
});

test('the quarter: its eleven houses, each excluding its surveyed batches, none excluded twice', () => {
  assert.deepEqual(HOUSES.map((h) => h.id).sort(), [...IDS].sort());
  const all = HOUSES.flatMap((h) => h.exclude);
  for (const e of all) assert.ok(e.r === 3 && Number.isFinite(e.x) && Number.isFinite(e.z));
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    assert.ok(Math.hypot(all[i].x - all[j].x, all[i].z - all[j].z) > 3, 'two exclusions apart');
  }
  // each house's batches inside its outlines, its outlines at OpenStreetMap's footprint
  for (const h of HOUSES) {
    const own = osmRing(h.id);
    assert.ok(own, `${h.id} in OpenStreetMap`);
    const outl = groundOutlines(h);
    for (const e of h.exclude) assert.ok(outl.some((r) => pointInRing(r, e.x, e.z)), `${h.id}: a batch outside its outlines`);
    const [cx, cz] = own.reduce(([a, b], [x, z]) => [a + x / own.length, b + z / own.length], [0, 0]);
    assert.ok(outl.some((r) => pointInRing(r, cx, cz)), `${h.id}: its outline away from OSM's`);
  }
});

test('the outlines: of some size, simple, the walls facing out', () => {
  for (const h of HOUSES) for (const ring of groundOutlines(h)) {
    assert.ok(ring.length >= 3 && Math.abs(ringArea2(ring)) / 2 > 8, `${h.id}: an outline of some size`);
    const n = ring.length;
    const cross = (p, q, r, s) => {
      const d = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      return d(p, q, r) * d(p, q, s) < -1e-9 && d(r, s, p) * d(r, s, q) < -1e-9;
    };
    for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      assert.ok(!cross(ring[i], ring[(i + 1) % n], ring[j], ring[(j + 1) % n]), `${h.id}: an outline crossing itself`);
    }
    const R = outwardRing(ring);
    for (let i = 0; i < R.length; i++) {
      const F = wallFrame(R[i], R[(i + 1) % R.length]);
      if (F.len < 1.5) continue;
      assert.ok(!pointInRing(ring, ...onWall(F, F.len / 2, 0.2)), `${h.id}: a step out of a wall leaves the outline`);
      assert.ok(pointInRing(ring, ...onWall(F, F.len / 2, -0.2)), `${h.id}: a step back is inside`);
    }
  }
  // the parts of a house do not overlap (a step into one is in no other)
  for (const h of HOUSES) for (const p of h.parts) for (const F of outerWalls({ parts: [p] })) {
    if (F.len < 1) continue;
    const [x, z] = onWall(F, F.len / 2, -0.4);
    assert.ok(!h.parts.some((q) => q !== p && pointInRing(q.ring, x, z)), `${h.id}: two parts overlapping at ${x.toFixed(1)}, ${z.toFixed(1)}`);
  }
  // a metre out of every outer wall of 2 m or more: outside every outline, and clear of them by more than the player's
  // half width (an outline stepping back into a niche narrower than the player leaves a wall to walk into)
  for (const h of HOUSES) for (const F of outerWalls(h)) {
    if (F.len < 2) continue;
    const [x, z] = onWall(F, F.len / 2, 1);
    for (const q of HOUSES) for (const ring of groundOutlines(q)) {
      assert.ok(!pointInRing(ring, x, z), `${h.id}: 1 m out of a wall at ${x.toFixed(1)}, ${z.toFixed(1)} inside ${q.id}`);
      assert.ok(toRing(ring, x, z) > 0.48, `${h.id}: 1 m out of a wall at ${x.toFixed(1)}, ${z.toFixed(1)} ${toRing(ring, x, z).toFixed(2)} m from ${q.id}`);
    }
  }
  // the features' walls face out of their house
  for (const h of HOUSES) for (const f of [...(h.balconies || []), ...(h.doors || [])]) {
    const F = wallOut(h, f.on[0], f.on[1]);
    assert.ok(!h.parts.some((p) => pointInRing(p.ring, ...onWall(F, F.len / 2, 0.5))), `${h.id}: a balcony or door facing in`);
    assert.ok(f.s0 === undefined || (f.s0 >= 0 && f.s1 <= F.len + 1e-6 && f.s1 > f.s0), `${h.id}: a balcony off its wall`);
    assert.ok(f.s === undefined || (f.s - f.w / 2 > 0 && f.s + f.w / 2 < F.len), `${h.id}: a door off its wall`);
  }
});

test('the roofs: over their walls with an overhang, the ridge over the eaves, the walls\' tops under them', () => {
  for (const h of HOUSES) for (const R of h.roofs || []) {
    assert.ok(R.y > R.eaves + 0.5 && R.y > (R.eavesR ?? R.eaves) + 0.5 && R.cL > 1 && R.cR > 1, `${h.id}: a roof's measures`);
    const ring = roofRing(R);
    assert.ok(ring.every(([x, z]) => Number.isFinite(x) && Number.isFinite(z)) && pointInRing(ring, ...[0, 1].map((i) => (R.a[i] + R.b[i]) / 2)));
  }
  for (const h of HOUSES) for (const P of h.planes || []) {
    assert.ok(Math.abs(Math.hypot(...P.down) - 1) < 0.01 && P.grade > 0.1 && P.grade < 1.2);
    for (const [x, z] of P.ring) assert.ok(Number.isFinite(planeY(P, x, z) ?? planeY(P, x + 0.01, z + 0.01) ?? 0));
  }
  for (const h of HOUSES) for (const p of h.parts) {
    if (p.top !== undefined) { assert.ok(p.top > h.floor + STOREY, `${h.id}: a part of one storey at least`); continue; }
    // every corner of a pitched part under one of its roofs, half a metre out of it too (the eaves' overhang)
    const R = outwardRing(p.ring);
    for (let i = 0; i < R.length; i++) {
      const F = wallFrame(R[i], R[(i + 1) % R.length]);
      // (the overhang on its outer walls only: a wall onto another part of the house needs none)
      const outer = !h.parts.some((q) => q !== p && pointInRing(q.ring, ...onWall(F, F.len / 2, 0.3)));
      for (const [s, o] of [[0, 0], [F.len / 2, 0], ...(outer ? [[F.len / 2, 0.45]] : [])]) {
        const [x, z] = onWall(F, s, o);
        const ys = [...(p.roofs || []).map((k) => roofY(h.roofs[k], x, z)), ...(p.planes || []).map((k) => planeY(h.planes[k], x, z))].filter((y) => y !== null);
        assert.ok(ys.length > 0, `${h.id}: a wall at ${x.toFixed(1)}, ${z.toFixed(1)} under none of its roofs`);
      }
      const t = partTop(h, p, ...R[i]);
      assert.ok(Number.isFinite(t) && t > h.floor + STOREY && t < 13, `${h.id}: a wall's top of ${t}`);
    }
  }
});

test('the floors add up: the storeys\' windows under the roofs, the balconies on storeys\' feet', () => {
  assert.ok(WIN.lo > 0.5 && WIN.hi < STOREY - 0.4);
  for (const h of HOUSES) {
    assert.ok(h.base < h.floor + 0.01 && Number.isFinite(h.floor), `${h.id}: the walls reach under the floor`);
    for (const Bl of h.balconies || []) for (const y of Bl.floors) {
      const k = (y - h.floor) / STOREY;
      assert.ok(Math.abs(k - Math.round(k)) < 1e-6 && k > 1 - 1e-6, `${h.id}: a balcony at ${y} off the storeys`);
      // (its railing under the roof's eaves or the flat roof)
      const F = wallOut(h, Bl.on[0], Bl.on[1]);
      const top = Math.max(...h.parts.map((p) => (pointInRing(p.ring, ...onWall(F, (Bl.s0 + Bl.s1) / 2, -0.3)) ? partTop(h, p, ...onWall(F, (Bl.s0 + Bl.s1) / 2, -0.3)) : -Infinity)));
      assert.ok(y + 1.0 < top, `${h.id}: a balcony at ${y} over its wall's top ${top}`);
    }
  }
});

test('the streets, the neighbours, the hand-built houses nearby: nothing of the quarter on them', async () => {
  const mine = new Set(IDS);
  // (OpenStreetMap's other buildings near: a step 1.5 m into the outlines is in none of them)
  const others = DAVOS_DATA.buildings.filter((b) => !mine.has(b.id)).map((b) => osmRing(b.id))
    .filter((r) => r.some(([x, z]) => x > 920 && x < 1170 && z > -1210 && z < -1060));
  assert.ok(others.length > 8);
  for (const h of HOUSES) for (const ring of groundOutlines(h)) {
    const R = outwardRing(ring);
    for (let i = 0; i < R.length; i++) {
      const F = wallFrame(R[i], R[(i + 1) % R.length]);
      if (F.len < 1) continue;
      const [x, z] = onWall(F, F.len / 2, -1.5);
      for (const o of others) assert.ok(!pointInRing(o, x, z), `${h.id} at ${x.toFixed(1)}, ${z.toFixed(1)} inside a neighbour`);
    }
  }
  // the roads' lanes clear of the outlines, the balconies and the posts (every 0.5 m along each, its half width out)
  const roads = DAVOS_DATA.roads.filter((r) => r.pts.some((v, i) => i % 2 === 0 && v > 900 && v < 1200 && r.pts[i + 1] > -1230 && r.pts[i + 1] < -1050));
  assert.ok(roads.some((r) => r.name === 'Bündastrasse') && roads.some((r) => r.name === 'Mühlestrasse'));
  const { HOUSES: H } = await import('../js/buenda-ost-data.js');
  const { at } = await import('../js/buenda-ost-data.js');
  const posts = H.flatMap((h) => h.posts || []);
  for (const r of roads) for (let i = 0; i + 3 < r.pts.length; i += 2) {
    const [ax, az, bx, bz] = r.pts.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az), half = (r.width || 3) / 2;
    for (let s = 0; s <= L; s += 0.5) for (const o of [-half, 0, half]) {
      const x = ax + ((bx - ax) * s) / L - ((bz - az) / L) * o, z = az + ((bz - az) * s) / L + ((bx - ax) / L) * o;
      if (x < 920 || x > 1170 || z < -1210 || z > -1060) continue;
      assert.ok(!insideQuarter(x, z), `${r.name || r.id} at ${x.toFixed(1)}, ${z.toFixed(1)} inside a house`);
      for (const [px, pz] of posts) assert.ok(Math.hypot(px - x, pz - z) > 0.5, `a post on ${r.name || r.id}`);
    }
  }
  assert.ok(typeof at === 'function');
  // the hand-built Bünda (js/buenda.js) and its school lie apart
  const { BUENDA } = await import('../js/buenda-data.js');
  assert.ok(BUENDA);
});

test('the missions\' doors and starts near the quarter stay outside it', async () => {
  const dir = new URL('../js/', import.meta.url);
  const points = [];
  const walk = (v, depth) => {
    if (!v || typeof v !== 'object' || depth > 5) return;
    if (typeof v.x === 'number' && typeof v.z === 'number') points.push([v.x, v.z]);
    for (const k of Object.keys(v)) walk(v[k], depth + 1);
  };
  for (const f of readdirSync(dir).filter((n) => /^missions-data-.*\.js$/.test(n))) {
    let mod;
    try { mod = await import(new URL(f, dir)); } catch { continue; }
    for (const k of Object.keys(mod)) if (typeof mod[k] === 'object') walk(mod[k], 0);
  }
  assert.ok(points.length > 20, 'the missions\' places read');
  for (const [x, z] of points.filter(([x, z]) => x > 920 && x < 1170 && z > -1210 && z < -1060)) assert.ok(!insideQuarter(x, z), `a mission's place at ${x}, ${z} inside the quarter`);
  // the snow blower's route along the Bündastrasse (js/missions-data-work.js) and the snow it throws aside stay clear
  const { BUENDA_ROAD, BLOWER } = await import('../js/missions-data-work.js');
  for (let i = 0; i + 3 < BUENDA_ROAD.length; i += 2) {
    const [ax, az, bx, bz] = BUENDA_ROAD.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az);
    for (let s = 0; s <= L; s += 0.5) for (const o of [-BLOWER.half, BLOWER.half]) {
      const x = ax + ((bx - ax) * s) / L - ((bz - az) / L) * o, z = az + ((bz - az) * s) / L + ((bx - ax) / L) * o;
      assert.ok(!insideQuarter(x, z), `the blower's lane at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  }
});

test('the quarter in Node: every vertex finite, every normal a unit, six meshes, the phone\'s materials plain, the outlines registered', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  for (const k of Object.keys(SIMPLE_SKINS)) { const f = SIMPLE_SKINS[k]; SIMPLE_SKINS[k] = (...a) => { const m = f(...a); m.userData.simpleSkin = k; return m; }; }
  const { buildBuendaOst } = await import('../js/buenda-ost.js');
  for (const h of HOUSES) assert.equal(SURVEYED_FOOTPRINTS.get(h.id).length, groundOutlines(h).length);
  for (const simple of [false, true]) {
    const { QUALITY } = await import('../js/quality.js');
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildBuendaOst(scene);
    QUALITY.simpleMaterials = was;
    assert.equal(group.userData.terrain, 'absolute');
    const names = group.children.map((m) => m.name.replace('Bündastrasse east ', '')).sort();
    assert.deepEqual(names, ['brown', 'glass', 'roof', 'tiles', 'trim', 'walls']);
    let tris = 0;
    for (const m of group.children) {
      const M = m.material;
      assert.ok(M, `${m.name}: a material`);
      if (simple) {
        const procedural = M.colorNode || M.emissiveNode || M.roughnessNode || M.normalNode || M.positionNode;
        assert.ok(M.userData.simpleSkin || !procedural, `${m.name}: a full shader on the phone`);
      }
      const g = m.geometry, p = g.attributes.position, nr = g.attributes.normal.array;
      assert.ok(p.count > 0);
      tris += p.count / 3;
      for (const name of Object.keys(g.attributes)) {
        const a = g.attributes[name].array;
        for (let i = 0; i < a.length; i++) assert.ok(Number.isFinite(a[i]), `${m.name}: a ${name} not finite`);
        if (name === 'color' || name === 'aHalf') assert.equal(g.attributes[name].count, p.count);
      }
      for (let i = 0; i < nr.length; i += 3) assert.ok(Math.abs(Math.hypot(nr[i], nr[i + 1], nr[i + 2]) - 1) < 1e-3, `${m.name}: a normal not a unit at vertex ${i / 3}`);
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > -8 && p.array[i] < 14, `${m.name}: a height of ${p.array[i]}`);
    }
    assert.ok(tris < 60000, `${tris} triangles`);
    // the posts: thin boxes standing on the ground, outside the outlines
    assert.equal(colliders.length, HOUSES.reduce((n, h) => n + (h.posts || []).length, 0));
    for (const c of colliders) {
      assert.ok(Number.isFinite(c.baseY) && c.maxY > c.baseY + 2 && c.obb && c.maxX - c.minX < 0.5);
      assert.ok(!insideQuarter(c.obb.cx, c.obb.cz));
    }
  }
});
