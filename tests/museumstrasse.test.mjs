import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import {
  HOUSES, STOREY, WIN, groundOutline, insideQuarter, onWall, outwardRing, partTop, pointInRing, ringArea2, roofRing, roofY, storeyOf,
  unionRings, wallFrame, wallOut
} from '../js/museumstrasse-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';

const osmRing = (id) => {
  const b = DAVOS_DATA.buildings.find((q) => q.id === id);
  if (!b) return null;
  const r = [];
  for (let i = 0; i < b.ring.length; i += 2) r.push([b.ring[i], b.ring[i + 1]]);
  return r;
};
const IDS = ['w213404324', 'w1527437013', 'w117012345', 'w116881247', 'w116881228', 'w127034379', 'w127034344', 'w127034504', 'w127034271',
  'w127034515', 'w127034488', 'w1237213285', 'w127034439'];
// (the distance from a point to a ring's edges)
const distToRing = (ring, x, z) => {
  let d = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
    d = Math.min(d, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z));
  }
  return d;
};
const near = ([x, z]) => x > 970 && x < 1265 && z > -1720 && z < -1370;

test('the street: its thirteen houses and the two garage buildings, each excluding its surveyed batches, none excluded twice', () => {
  assert.deepEqual(HOUSES.filter((h) => h.id).map((h) => h.id).sort(), [...IDS].sort());
  assert.deepEqual(HOUSES.filter((h) => !h.id).map((h) => h.key).sort(), ['mu-garage-hall', 'mu-garages']);
  // (the streamed volumes without an OpenStreetMap building, left standing they showed as blank boxes: the garage row
  // before the white corner block, batch 11 of 11/1755/1023, and the garage hall, batch 8 of 11/1755/1024)
  const all = HOUSES.flatMap((h) => h.exclude);
  for (const [x, z] of [[1121.2, -1543.5], [1148.3, -1618.1]]) assert.ok(all.some((e) => Math.hypot(e.x - x, e.z - z) < 0.5));
  for (const e of all) assert.ok(e.r === 3 && Number.isFinite(e.x) && Number.isFinite(e.z));
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    assert.ok(Math.hypot(all[i].x - all[j].x, all[i].z - all[j].z) > 3, 'two exclusions apart');
  }
  for (const h of HOUSES) {
    const outl = groundOutline(h);
    assert.ok(outl, `${h.name}: its parts' union one ring`);
    for (const e of h.exclude) assert.ok(pointInRing(outl, e.x, e.z) || distToRing(outl, e.x, e.z) < 3, `${h.name}: a batch far off`);
    if (!h.id) { assert.ok(h.colliders && h.key); continue; }
    const own = osmRing(h.id);
    assert.ok(own, `${h.id} in OpenStreetMap`);
    const [cx, cz] = own.reduce(([a, b], [x, z]) => [a + x / own.length, b + z / own.length], [0, 0]);
    assert.ok(pointInRing(outl, cx, cz), `${h.id}: its outline away from OSM's`);
    // (the outline of OSM's size: the survey's walls, not another house; OSM drew Casa Monadura round its eaves)
    const area = Math.abs(ringArea2(outl)) / 2, osmArea = Math.abs(ringArea2(own)) / 2;
    assert.ok(area > osmArea * 0.65 && area < osmArea * 1.25, `${h.name}: ${area.toFixed(0)} m² against OSM's ${osmArea.toFixed(0)}`);
  }
  // nobody else's exclusions (the hand-built neighbours) within reach of these, and no other module names these houses
  const dir = new URL('../js/', import.meta.url);
  const re = /\{ ?x: ?(-?[\d.]+), ?z: ?(-?[\d.]+), ?r: ?[\d.]+ ?\}/g;
  const skip = ['davos-geodata.js', 'names-data.js', 'facade-hints-data.js', 'shops-data.js', 'gwr-data.js'];
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.js') && !n.startsWith('museumstrasse'))) {
    const src = readFileSync(new URL(f, dir), 'utf8');
    for (const m of src.matchAll(re)) {
      const x = +m[1], z = +m[2];
      for (const e of all) assert.ok(Math.hypot(x - e.x, z - e.z) > 6, `${f} excludes ${x}, ${z} too`);
    }
    if (!skip.includes(f)) for (const id of IDS) assert.ok(!new RegExp(`['"]${id}['"]`).test(src), `${f} names ${id}`);
  }
});

test('the union of rings: shared walls dropped, corners on another\'s wall split it', () => {
  const u = unionRings([[[0, 0], [4, 0], [4, 3], [0, 3]], [[4, 1], [6, 1], [6, 2], [4, 2]]]);
  assert.ok(u && u.length === 8);
  assert.ok(Math.abs(Math.abs(ringArea2(u)) / 2 - 14) < 1e-9);
  assert.equal(unionRings([[[0, 0], [1, 0], [1, 1]], [[5, 5], [6, 5], [6, 6]]]), null);
});

test('the outlines: of some size, simple, the walls facing out, a step out of every wall clear of them', () => {
  for (const h of HOUSES) {
    const rings = [groundOutline(h), ...h.parts.map((p) => p.ring)];
    for (const ring of rings) {
      assert.ok(ring.length >= 3 && Math.abs(ringArea2(ring)) / 2 > 8, `${h.name}: an outline of some size`);
      const n = ring.length;
      const cross = (p, q, r, s) => {
        const d = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        return d(p, q, r) * d(p, q, s) < -1e-9 && d(r, s, p) * d(r, s, q) < -1e-9;
      };
      for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue;
        assert.ok(!cross(ring[i], ring[(i + 1) % n], ring[j], ring[(j + 1) % n]), `${h.name}: an outline crossing itself`);
      }
      const R = outwardRing(ring);
      for (let i = 0; i < R.length; i++) {
        const F = wallFrame(R[i], R[(i + 1) % R.length]);
        if (F.len < 1.5) continue;
        assert.ok(!pointInRing(ring, ...onWall(F, F.len / 2, 0.2)), `${h.name}: a step out of a wall leaves the outline`);
        assert.ok(pointInRing(ring, ...onWall(F, F.len / 2, -0.2)), `${h.name}: a step back is inside`);
      }
    }
    // the player's outline: 1 m before every wall of 2 m or more is outside it and more than 0.48 m from it
    const O = outwardRing(groundOutline(h));
    for (let i = 0; i < O.length; i++) {
      const F = wallFrame(O[i], O[(i + 1) % O.length]);
      if (F.len < 2) continue;
      const [x, z] = onWall(F, F.len / 2, 1.0);
      assert.ok(!pointInRing(O, x, z) && distToRing(O, x, z) > 0.48, `${h.name}: 1 m before a wall at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
    // the parts stand on the outline (within half a metre)
    for (const p of h.parts) for (const [x, z] of p.ring) {
      assert.ok(pointInRing(groundOutline(h), x, z) || distToRing(groundOutline(h), x, z) < 0.5, `${h.name}: a part's corner off its outline`);
    }
  }
  // the features' walls face out of their parts, on the parts' walls
  for (const h of HOUSES) for (const f of [...(h.balconies || []), ...(h.doors || []), ...(h.letters || [])]) {
    const F = wallOut(h, f.on[0], f.on[1]);
    const [x, z] = onWall(F, F.len / 2, 0.5), [ix, iz] = onWall(F, F.len / 2, -0.5);
    assert.ok(h.parts.some((p) => pointInRing(p.ring, ix, iz)) && !h.parts.some((p) => pointInRing(p.ring, x, z)), `${h.name}: a feature facing in`);
    assert.ok(h.parts.some((p) => p.ring.some(([px, pz]) => Math.hypot(px - f.on[0][0], pz - f.on[0][1]) < 0.05)), `${h.name}: a feature off the walls`);
  }
  // the bows close on their house's wall and stand out of it
  for (const h of HOUSES) for (const Bw of h.bows || []) {
    const O = groundOutline(h), ends = [Bw.ring[0], Bw.ring[Bw.ring.length - 1]];
    for (const [x, z] of ends) assert.ok(distToRing(O, x, z) < 0.5, `${h.name}: a bow's end off its wall`);
    const out = Bw.ring.filter(([x, z]) => !pointInRing(O, x, z) && distToRing(O, x, z) > 1);
    assert.ok(out.length >= 3, `${h.name}: a bow standing out`);
  }
});

test('the roofs: over their walls with an overhang, the ridge over the eaves, the walls\' tops under them', () => {
  for (const h of HOUSES) for (const [ri, R] of (h.roofs || []).entries()) {
    assert.ok(R.y > R.eaves + 0.5 && R.y > (R.eavesR ?? R.eaves) + 0.5 && R.cL > 1 && R.cR >= 0);
    const ring = roofRing(R);
    for (const p of h.parts.filter((q) => q.roofs && q.roofs[0] === ri)) {
      for (const [x, z] of p.ring) {
        assert.ok(pointInRing(ring, x, z), `${h.name}: a wall's corner outside its roof`);
        const y = roofY(R, x, z);
        assert.ok(y !== null && y >= Math.min(R.eaves, R.eavesR ?? R.eaves) - 1e-6 && y <= R.y);
      }
    }
  }
  for (const h of HOUSES) for (const p of h.parts) {
    if (p.top !== undefined) { assert.ok(p.top > h.floor + storeyOf(h) + 1 && p.top < 21, `${h.name}: a part of one storey at least`); continue; }
    for (const [x, z] of p.ring) {
      const t = partTop(h, p, x, z);
      assert.ok(Number.isFinite(t) && t > h.floor + storeyOf(h) + 1 && t < 18, `${h.name}: a wall's top of ${t}`);
    }
  }
  // the dormers on their roof's slopes, under the ridge; the chimneys over it
  for (const h of HOUSES) {
    for (const D of h.dormers || []) {
      const R = h.roofs[D.roof];
      assert.ok(D.t - D.w / 2 > 0.5 && Math.abs(D.c) > 2 && Math.abs(D.c) < (D.c > 0 ? R.cR : R.cL) - 1);
    }
    for (const [x, z, top] of h.chimneys || []) assert.ok(h.roofs.some((R) => roofY(R, x, z) !== null && top > roofY(R, x, z) + 0.5));
  }
});

test('the floors add up: the balconies on storeys\' feet under their walls\' tops, the lettering between the windows', () => {
  assert.ok(WIN.lo > 0.5 && WIN.hi < STOREY - 0.4);
  for (const h of HOUSES) {
    assert.ok(h.base < h.floor + 0.01 && Number.isFinite(h.floor), `${h.name}: the walls reach under the floor`);
    const st = storeyOf(h);
    assert.ok(st >= 2.7 && st <= 3.3, `${h.name}: storeys of ${st} m`);
    const onStorey = (y) => { const k = (y - h.floor) / st; return Math.abs(k - Math.round(k)) < 1e-6 && k > 1 - 1e-6; };
    for (const Bl of h.balconies || []) {
      const F = wallOut(h, Bl.on[0], Bl.on[1]);
      assert.ok((Bl.s0 ?? 0) >= 0 && (Bl.s1 ?? F.len) <= F.len + 1e-6 && Bl.s1 > Bl.s0, `${h.name}: a balcony off its wall`);
      for (const y of Bl.floors) {
        assert.ok(onStorey(y), `${h.name}: a balcony at ${y} off the storeys`);
        const top = Math.max(...h.parts.map((p) => partTop(h, p, ...onWall(F, F.len / 2, -0.1))).filter((t) => t > -Infinity));
        assert.ok(y + 1 < top + 1.5, `${h.name}: a balcony over its house`);
      }
    }
    for (const Bw of h.bows || []) for (const y of Bw.floors) assert.ok(onStorey(y) && y < Bw.top - 2, `${h.name}: a bow's floor at ${y}`);
    for (const Dr of h.doors || []) {
      const F = wallOut(h, Dr.on[0], Dr.on[1]);
      assert.ok(Dr.s - Dr.w / 2 > 0 && Dr.s + Dr.w / 2 < F.len, `${h.name}: a door off its wall`);
    }
  }
  // Casa Monadura's name over its ground floor's windows, under the first floor's, clear of its door
  const g = HOUSES.find((h) => h.id === 'w116881247'), L = g.letters[0], D = g.doors[0];
  assert.ok(L.y0 > g.floor + WIN.hi + 0.05 && L.y1 < g.floor + STOREY + WIN.lo - 0.05);
  assert.ok(L.s - L.w / 2 > D.s + D.w / 2 + 0.3);
});

test('the neighbours: nothing of the street inside a house it does not rebuild', () => {
  const mine = new Set(IDS);
  const others = DAVOS_DATA.buildings.filter((b) => !mine.has(b.id)).map((b) => osmRing(b.id)).filter((r) => r.some(near));
  assert.ok(others.length > 15);
  for (const h of HOUSES) {
    const rings = [groundOutline(h), ...h.parts.map((p) => p.ring), ...(h.bows || []).map((b) => b.ring)];
    for (const ring of rings) {
      // (a step 1.5 m into the outline: OpenStreetMap's neighbours stand up to 1.1 m off the survey's walls)
      const R = outwardRing(ring);
      for (let i = 0; i < R.length; i++) {
        const F = wallFrame(R[i], R[(i + 1) % R.length]);
        if (F.len < 1) continue;
        const [x, z] = onWall(F, F.len / 2, -Math.min(1.5, F.len / 4));
        for (const o of others) assert.ok(!pointInRing(o, x, z), `${h.name} at ${x.toFixed(1)}, ${z.toFixed(1)} inside a neighbour`);
      }
    }
  }
  // the roads' middles stay clear of the houses (the Museumstrasse, the Goristrasse, the lanes)
  let checked = 0;
  for (const r of DAVOS_DATA.roads) {
    if (r.tunnel || r.bridge || !['residential', 'service', 'tertiary', 'secondary', 'unclassified'].includes(r.kind)) continue;
    for (let i = 0; i + 3 < r.pts.length; i += 2) {
      const a = [r.pts[i], r.pts[i + 1]], b = [r.pts[i + 2], r.pts[i + 3]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1);
      for (let k = 0; k <= n; k++) {
        const p = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
        if (!near(p)) continue;
        checked++;
        assert.ok(!insideQuarter(...p), `a road through the street's houses at ${p[0].toFixed(1)}, ${p[1].toFixed(1)}`);
      }
    }
  }
  assert.ok(checked > 200, 'the roads checked');
});

test('the missions\' places and the routes along the street stay outside its houses', async () => {
  const dir = new URL('../js/', import.meta.url);
  const points = [], routes = [];
  const walk = (v, depth) => {
    if (!v || typeof v !== 'object' || depth > 5) return;
    if (typeof v.x === 'number' && typeof v.z === 'number') points.push([v.x, v.z]);
    for (const k of Object.keys(v)) walk(v[k], depth + 1);
  };
  for (const f of readdirSync(dir).filter((n) => /^missions-data-.*\.js$/.test(n))) {
    let mod;
    try { mod = await import(new URL(f, dir)); } catch { continue; }
    for (const k of Object.keys(mod)) {
      if (Array.isArray(mod[k]) && mod[k].length >= 4 && mod[k].every((v) => typeof v === 'number')) routes.push(mod[k]);
      else if (typeof mod[k] === 'object') walk(mod[k], 0);
    }
  }
  assert.ok(points.length > 20, 'the missions\' places read');
  const here = points.filter(near);
  // (the pizza's door at Museumstrasse 2, the pharmacy's at Museumstrasse 6, nearby)
  assert.ok(here.length >= 2, 'the missions\' places on the street');
  for (const [x, z] of here) {
    assert.ok(!insideQuarter(x, z), `a mission's place at ${x}, ${z} inside the street's houses`);
    for (const h of HOUSES) assert.ok(distToRing(groundOutline(h), x, z) > 1.0, `a mission's place at ${x}, ${z} against ${h.name}'s wall`);
  }
  for (const r of routes) {
    for (let i = 0; i + 3 < r.length; i += 2) {
      const a = [r[i], r[i + 1]], b = [r[i + 2], r[i + 3]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5);
      if (n > 2000) continue;
      for (let k = 0; k <= n; k++) {
        const p = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
        if (near(p)) assert.ok(!insideQuarter(...p), `a route through the street's houses at ${p[0].toFixed(1)}, ${p[1].toFixed(1)}`);
      }
    }
  }
});

test('the street in Node: every vertex finite, every normal a unit, few meshes, the phone\'s materials plain, outlines and colliders', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  for (const k of Object.keys(SIMPLE_SKINS)) { const f = SIMPLE_SKINS[k]; SIMPLE_SKINS[k] = (...a) => { const m = f(...a); m.userData.simpleSkin = k; return m; }; }
  const { buildMuseumstrasse, ATLAS, bowEdges } = await import('../js/museumstrasse.js');
  for (const h of HOUSES.filter((q) => q.id)) assert.deepEqual(SURVEYED_FOOTPRINTS.get(h.id), [groundOutline(h)]);
  for (const [x, y, w, h] of Object.values(ATLAS)) assert.ok(x >= 0 && y >= 0 && x + w <= 512 && y + h <= 64);
  for (const h of HOUSES) for (const Bw of h.bows || []) assert.ok(bowEdges(h, Bw).length >= 4, `${h.name}: a bow's railings`);
  const { QUALITY } = await import('../js/quality.js');
  for (const simple of [false, true]) {
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildMuseumstrasse(scene);
    QUALITY.simpleMaterials = was;
    assert.equal(group.userData.terrain, 'absolute');
    const names = group.children.map((m) => m.name.replace('Museumstrasse ', '')).sort();
    assert.deepEqual(names, ['brown', 'decal', 'glass', 'roof', 'trim', 'walls']);
    let tris = 0;
    for (const m of group.children) {
      const M = m.material;
      assert.ok(M, `${m.name}: a material`);
      if (simple) {
        const decal = M.opacityNode && M.transparent && !M.emissiveNode && !M.roughnessNode;
        const procedural = M.colorNode || M.emissiveNode || M.roughnessNode || M.normalNode || M.positionNode;
        assert.ok(M.userData.simpleSkin || decal || !procedural, `${m.name}: a full shader on the phone`);
      }
      const g = m.geometry, p = g.attributes.position, nr = g.attributes.normal.array;
      assert.ok(p.count > 0);
      tris += p.count / 3;
      for (const name of Object.keys(g.attributes)) {
        const a = g.attributes[name].array;
        for (let i = 0; i < a.length; i++) assert.ok(Number.isFinite(a[i]), `${m.name}: a ${name} not finite`);
        if (name === 'color' || name === 'aHalf') assert.equal(g.attributes[name].count, p.count);
      }
      for (let i = 0; i < nr.length; i += 3) assert.ok(Math.abs(Math.hypot(nr[i], nr[i + 1], nr[i + 2]) - 1) < 1e-3, `${m.name}: a normal of length ${Math.hypot(nr[i], nr[i + 1], nr[i + 2])}`);
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > -6 && p.array[i] < 22, `${m.name}: a height of ${p.array[i]}`);
      for (let i = 0; i < p.array.length; i += 3) assert.ok(near([p.array[i], p.array[i + 2]]), `${m.name}: a vertex off the street`);
    }
    assert.ok(tris < 45000, `${tris} triangles`);
    // the garage buildings' walls (OpenStreetMap has none there), not where the white corner block's stand
    const garages = HOUSES.filter((h) => !h.id);
    assert.ok(colliders.length >= 8);
    for (const c of colliders) {
      for (const k of ['minX', 'maxX', 'minZ', 'maxZ', 'baseY', 'minY', 'maxY']) assert.ok(Number.isFinite(c[k]), k);
      const g = garages.find((h) => c.baseY === h.base);
      assert.ok(g && c.obb.hx > 0.05, 'a collider of a garage building');
      assert.ok(c.maxY === g.parts[0].top && distToRing(g.parts[0].ring, c.obb.cx, c.obb.cz) < 0.01);
      assert.ok(!pointInRing(groundOutline(HOUSES.find((h) => h.id === 'w127034379')), c.obb.cx, c.obb.cz));
    }
    blankWalls(group.children.find((m) => m.name.endsWith('walls')).geometry);
  }
});

// No wall longer than 6 m and over 4 m high without a window (the walls' mesh: its faces gathered by plane, a plane's
// faces into stretches along it; a stretch is windowed when one of its faces carries the bays' half length in aHalf)
function blankWalls(g) {
  const P = g.attributes.position.array, A = g.attributes.aHalf.array, planes = new Map();
  for (let t = 0; t < P.length / 9; t++) {
    const v = [0, 1, 2].map((j) => [P[t * 9 + j * 3], P[t * 9 + j * 3 + 1], P[t * 9 + j * 3 + 2]]);
    const ux = v[1][0] - v[0][0], uy = v[1][1] - v[0][1], uz = v[1][2] - v[0][2];
    const wx = v[2][0] - v[0][0], wy = v[2][1] - v[0][1], wz = v[2][2] - v[0][2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const L = Math.hypot(nx, ny, nz);
    if (L < 1e-6) continue;
    nx /= L; ny /= L; nz /= L;
    if (Math.abs(ny) > 0.2) continue;
    const a = Math.round(Math.atan2(nz, nx) * 50), d = Math.round((nx * v[0][0] + nz * v[0][2]) * 5);
    const key = `${a} ${d}`;
    if (!planes.has(key)) planes.set(key, { tx: -nz, tz: nx, faces: [] });
    const pl = planes.get(key), s = v.map((q) => q[0] * pl.tx + q[2] * pl.tz), y = v.map((q) => q[1]);
    const half = A[t * 3] % 10000 % 1000;
    pl.faces.push({ s0: Math.min(...s), s1: Math.max(...s), y0: Math.min(...y), y1: Math.max(...y), open: half > 0.5, at: v[0] });
  }
  for (const pl of planes.values()) {
    pl.faces.sort((p, q) => p.s0 - q.s0);
    let run = null;
    const done = () => {
      if (run && run.s1 - run.s0 > 6 && run.y1 - run.y0 > 4) assert.ok(run.open, `a blank wall ${(run.s1 - run.s0).toFixed(1)} by ${(run.y1 - run.y0).toFixed(1)} m at ${run.at.map((q) => q.toFixed(1))}`);
    };
    for (const f of pl.faces) {
      if (run && f.s0 <= run.s1 + 0.3) Object.assign(run, { s1: Math.max(run.s1, f.s1), y0: Math.min(run.y0, f.y0), y1: Math.max(run.y1, f.y1), open: run.open || f.open });
      else { done(); run = { ...f }; }
    }
    done();
  }
}
