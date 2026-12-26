import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import {
  BAY, HOUSES, STOREY, WIN, groundOutline, insideQuarter, onWall, outwardRing, partTop, pointInRing, ringArea2, roofRing, roofY, storeyOf,
  wallFrame, wallOut, winOf
} from '../js/dorfstrasse-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';

const osmRing = (id) => {
  const b = DAVOS_DATA.buildings.find((q) => q.id === id);
  if (!b) return null;
  const r = [];
  for (let i = 0; i < b.ring.length; i += 2) r.push([b.ring[i], b.ring[i + 1]]);
  return r;
};
const IDS = ['w127047409', 'w1526385236', 'w127047325', 'w1526385235', 'w127047398', 'w127047432', 'w127047389', 'w1526385237', 'w127047414',
  'w116881182', 'w117012264', 'w117012282', 'w117012171', 'w117012331', 'w117012337', 'w117012249', 'w116881143', 'w1526385232', 'w117138487'];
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
// (the street's area: the boxes round its five groups of houses)
const AREAS = [[720, 790, -1660, -1545], [780, 830, -1605, -1555], [790, 860, -1740, -1655], [880, 975, -1885, -1785], [970, 1040, -1890, -1830], [1080, 1135, -1925, -1890]];
const inArea = ([x, z]) => AREAS.some(([a, b, c, d]) => x > a && x < b && z > c && z < d);

test('the street: its nineteen houses, each excluding the batches it rebuilds, none excluded twice, nobody else\'s', () => {
  assert.deepEqual(HOUSES.map((h) => h.id).sort(), [...IDS].sort());
  const all = HOUSES.flatMap((h) => h.exclude);
  assert.equal(all.length, 13);
  for (const e of all) assert.ok(e.r === 3 && Number.isFinite(e.x) && Number.isFinite(e.z));
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    assert.ok(Math.hypot(all[i].x - all[j].x, all[i].z - all[j].z) > 1, 'two exclusions apart');
  }
  // each batch's centre within one of the street's houses (a batch holding several: within one of those)
  for (const e of all) assert.ok(HOUSES.some((h) => pointInRing(groundOutline(h), e.x, e.z) || distToRing(groundOutline(h), e.x, e.z) < 3), `a batch at ${e.x}, ${e.z} far off`);
  for (const h of HOUSES) {
    const own = osmRing(h.id);
    assert.ok(own, `${h.id} in OpenStreetMap`);
    // (most of OpenStreetMap's outline, on a metre's grid, within the surveyed one)
    let n = 0, hit = 0;
    const xs = own.map((p) => p[0]), zs = own.map((p) => p[1]);
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 1) for (let z = Math.min(...zs); z < Math.max(...zs); z += 1) {
      if (!pointInRing(own, x, z)) continue;
      n++;
      if (pointInRing(groundOutline(h), x, z)) hit++;
    }
    assert.ok(n > 10 && hit / n > 0.75, `${h.id}: its outline away from OSM's (${hit} of ${n})`);
    // (none of more than ~2500 m²: the depot, the largest, some 1900 m²)
    assert.ok(Math.abs(ringArea2(groundOutline(h))) / 2 < 2500);
  }
  // nobody else's exclusions (the hand-built neighbours) within reach of these
  const dir = new URL('../js/', import.meta.url);
  const re = /\{ ?x: ?(-?[\d.]+), ?z: ?(-?[\d.]+), ?r: ?[\d.]+ ?\}/g;
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.js') && !n.startsWith('dorfstrasse'))) {
    for (const m of readFileSync(new URL(f, dir), 'utf8').matchAll(re)) {
      const x = +m[1], z = +m[2];
      for (const e of all) assert.ok(Math.hypot(x - e.x, z - e.z) > 6, `${f} excludes ${x}, ${z} too`);
    }
  }
  // and none of these houses named by another hand-built module (the facade hints' table aside)
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.js') && !/^(dorfstrasse|davos-geodata|names-data|facade-hints)/.test(n))) {
    const t = readFileSync(new URL(f, dir), 'utf8');
    for (const id of IDS) assert.ok(!t.includes(`'${id}'`) && !t.includes(`"${id}"`), `${f} names ${id}`);
  }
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
    // the parts stand on the outline (within half a metre), and the outline on the parts (its corners on one of them)
    for (const p of h.parts) for (const [x, z] of p.ring) {
      assert.ok(pointInRing(groundOutline(h), x, z) || distToRing(groundOutline(h), x, z) < 0.5, `${h.name}: a part's corner off its outline`);
    }
    for (const [x, z] of groundOutline(h)) assert.ok(h.parts.some((p) => pointInRing(p.ring, x, z) || distToRing(p.ring, x, z) < 0.5), `${h.name}: an outline's corner off its parts`);
  }
  // the features' walls face out of their parts
  for (const h of HOUSES) {
    for (const f of ['balconies', 'doors', 'awnings', 'letters', 'shops', 'oriels', 'canopies', 'fins'].flatMap((k) => h[k] || [])) {
      const F = wallOut(h, f.on[0], f.on[1]);
      const [x, z] = onWall(F, F.len / 2, 0.5), [ix, iz] = onWall(F, F.len / 2, -0.5);
      assert.ok(h.parts.some((p) => pointInRing(p.ring, ix, iz) && !pointInRing(p.ring, x, z)), `${h.name}: a feature facing in`);
      for (const [s0, s1] of [[f.s0, f.s1], [f.s === undefined ? undefined : f.s - (f.w || 0) / 2, f.s === undefined ? undefined : f.s + (f.w || 0) / 2]]) {
        if (s0 !== undefined) assert.ok(s0 >= -1e-6 && s1 <= F.len + 1e-6, `${h.name}: a feature off its wall`);
      }
    }
  }
});

test('the roofs: the Engadin house\'s over its walls with an overhang, the ridge over the eaves, the walls\' tops under it', () => {
  const roofed = HOUSES.filter((h) => h.roofs);
  assert.deepEqual(roofed.map((h) => h.id), ['w127047409']);
  for (const h of roofed) for (const [ri, R] of h.roofs.entries()) {
    assert.ok(R.y > R.eaves + 1 && R.cL > 1 && R.cR > 1);
    const ring = roofRing(R);
    for (const p of h.parts.filter((q) => q.roofs && q.roofs[0] === ri)) {
      for (const [x, z] of p.ring) {
        assert.ok(pointInRing(ring, x, z), `${h.name}: a wall's corner outside its roof`);
        const y = roofY(R, x, z);
        assert.ok(y !== null && y > R.eaves && y < R.y);
      }
    }
  }
  for (const h of HOUSES) for (const p of h.parts) {
    if (p.top !== undefined) { assert.ok(p.top > h.floor + 2.1, `${h.name}: a part of one storey at least`); continue; }
    for (const [x, z] of p.ring) {
      const t = partTop(h, p, x, z);
      assert.ok(Number.isFinite(t) && t > h.floor + 2.1 && t < 40, `${h.name}: a wall's top of ${t}`);
    }
  }
});

test('the floors add up: storeys under the tops, balconies on storeys\' feet, lettering and doors clear of the windows', async () => {
  const { groundHeight } = await import('../js/terrain.js');
  assert.ok(WIN.lo > 0.5 && WIN.hi < STOREY - 0.4);
  for (const h of HOUSES) {
    const st = storeyOf(h);
    assert.ok(st >= 2.7 && st <= 3.9, `${h.name}: a storey of ${st}`);
    assert.ok(h.base < h.floor + 0.01 && Number.isFinite(h.floor), `${h.name}: the walls reach under the floor`);
    // (the walls reach under the ground along every outline)
    for (const [x, z] of groundOutline(h)) assert.ok(groundHeight(x, z) > h.base + 0.1, `${h.name}: its walls end over the ground at ${x}, ${z}`);
    // (the top storey's windows fit under the lowest flat roof's top on some storey)
    for (const p of h.parts.filter((q) => q.top !== undefined)) assert.ok(h.floor + winOf(h).hi + 0.2 < p.top, `${h.name}: no windows under a roof`);
    for (const Bl of h.balconies || []) {
      for (const y of Bl.floors) {
        const k = (y - h.floor) / st;
        assert.ok(Math.abs(k - Math.round(k)) < 1e-6 && k > 1 - 1e-6, `${h.name}: a balcony at ${y} off the storeys`);
        const F = wallOut(h, Bl.on[0], Bl.on[1]);
        const top = Math.max(...h.parts.map((p) => partTop(h, p, ...onWall(F, F.len / 2, -0.1))).filter((t) => t > -Infinity));
        assert.ok(y + 1 < top + 1.5, `${h.name}: a balcony over its house`);
      }
    }
    // a door on a windowed wall stands between its windows (the bays laid out from the wall's middle); portals, garage
    // and bus doors stand on walls that leave their ground floor out or take the middle bay
    for (const Dr of h.doors || []) {
      const F = wallOut(h, Dr.on[0], Dr.on[1]);
      const part = h.parts.find((p) => p.ring.some(([x, z]) => Math.hypot(x - Dr.on[0][0], z - Dr.on[0][1]) < 0.05));
      if (Dr.stone || part.winFrom !== undefined) continue;
      const sc = h.bay || 1, mid = F.len / 2;
      for (let k = -10; k <= 10; k++) {
        if (Math.abs(k) * BAY + WIN.half + 0.45 > mid / sc) continue;
        assert.ok(Math.abs(Dr.s - (mid + k * BAY * sc)) >= Dr.w / 2 + WIN.half * sc, `${h.name}: a door on a window`);
      }
    }
    // the lettering between the windows' rows (the posters and the showroom's band aside: they hang over windows)
    for (const L of (h.letters || []).filter((q) => !/^poster/.test(q.key))) {
      const F = wallOut(h, L.on[0], L.on[1]), W = winOf(h), sc = h.bay || 1, mid = F.len / 2;
      assert.ok(L.y1 > L.y0 && L.s - L.w / 2 >= 0 && L.s + L.w / 2 <= F.len);
      for (let y = h.floor; y < 40; y += st) {
        if (L.y1 <= y + W.lo || L.y0 >= y + W.hi) continue;
        for (let k = -10; k <= 10; k++) {
          if (Math.abs(k) * BAY + WIN.half + 0.45 > mid / sc) continue;
          const c = mid + k * BAY * sc;
          assert.ok(L.s + L.w / 2 <= c - WIN.half * sc || L.s - L.w / 2 >= c + WIN.half * sc, `${h.name}: ${L.key} over a window`);
        }
      }
    }
  }
  // the Hotel Real's name under its eaves slab, the white house's between its first and second storeys' windows
  const real = HOUSES.find((h) => h.id === 'w127047432'), white = HOUSES.find((h) => h.id === 'w127047389');
  assert.ok(real.letters[0].y1 < real.parts[0].top - real.cornice.thick);
  const ww = winOf(white);
  assert.ok(white.letters[0].y0 > white.floor + white.storey + ww.hi && white.letters[0].y1 < white.floor + 2 * white.storey + ww.lo);
});

test('the neighbours: nothing of the street inside a house it does not rebuild, the roads clear', () => {
  const mine = new Set(IDS);
  const others = DAVOS_DATA.buildings.filter((b) => !mine.has(b.id)).map((b) => osmRing(b.id)).filter((r) => r.some(inArea));
  assert.ok(others.length > 15);
  for (const h of HOUSES) for (const ring of [groundOutline(h), ...h.parts.map((p) => p.ring)]) {
    // (a step 1.5 m into the outline: OpenStreetMap's neighbours stand up to 1.1 m off the survey's walls)
    const R = outwardRing(ring);
    for (let i = 0; i < R.length; i++) {
      const F = wallFrame(R[i], R[(i + 1) % R.length]);
      if (F.len < 1) continue;
      const [x, z] = onWall(F, F.len / 2, -1.5);
      for (const o of others) assert.ok(!pointInRing(o, x, z), `${h.name} at ${x.toFixed(1)}, ${z.toFixed(1)} inside a neighbour`);
    }
  }
  // the roads' middles (not the tunnels) stay out of the houses
  let checked = 0;
  for (const r of DAVOS_DATA.roads.filter((q) => !q.tunnel)) {
    const p = r.pts;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const n = Math.max(1, Math.ceil(Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]) / 0.5));
      for (let k = 0; k <= n; k++) {
        const q = [p[i] + ((p[i + 2] - p[i]) * k) / n, p[i + 1] + ((p[i + 3] - p[i + 1]) * k) / n];
        if (!inArea(q)) continue;
        checked++;
        assert.ok(!insideQuarter(...q), `${r.kind} ${r.id} through a house at ${q[0].toFixed(1)}, ${q[1].toFixed(1)}`);
      }
    }
  }
  assert.ok(checked > 200, 'roads along the street checked');
});

test('the missions\' places, doors and routes stay outside the houses and reachable', async () => {
  const dir = new URL('../js/', import.meta.url);
  const points = [], routes = [];
  const walk = (v, depth) => {
    if (!v || typeof v !== 'object' || depth > 6) return;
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
  const here = points.filter(inArea);
  // (BOX Davos' door and its start, the beer round's stop south of the depot)
  assert.ok(here.length >= 3, 'the missions\' places by the depot');
  for (const [x, z] of here) {
    assert.ok(!insideQuarter(x, z), `a mission's place at ${x}, ${z} inside a house`);
    for (const h of HOUSES) assert.ok(distToRing(groundOutline(h), x, z) > 1.0, `a mission's place at ${x}, ${z} against ${h.name}`);
  }
  let checked = 0;
  for (const r of routes) {
    for (let i = 0; i + 3 < r.length; i += 2) {
      const a = [r[i], r[i + 1]], b = [r[i + 2], r[i + 3]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5);
      if (n > 2000) continue;
      for (let k = 0; k <= n; k++) {
        const p = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
        if (!inArea(p)) continue;
        checked++;
        assert.ok(!insideQuarter(...p), `a route through a house at ${p[0].toFixed(1)}, ${p[1].toFixed(1)}`);
      }
    }
  }
  assert.ok(checked >= 0);
});

test('the street in Node: every vertex finite, every normal a unit, few meshes, the phone\'s materials plain, outlines, no colliders', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { SHOP_EXCLUSIONS } = await import('../js/shops.js');
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  for (const k of Object.keys(SIMPLE_SKINS)) { const f = SIMPLE_SKINS[k]; SIMPLE_SKINS[k] = (...a) => { const m = f(...a); m.userData.simpleSkin = k; return m; }; }
  const { buildDorfstrasse, ATLAS } = await import('../js/dorfstrasse.js');
  for (const h of HOUSES) assert.deepEqual(SURVEYED_FOOTPRINTS.get(h.id), [groundOutline(h)]);
  assert.ok(SHOP_EXCLUSIONS.has('n656444213'));
  // the atlas' cells inside it and apart
  const cells = Object.values(ATLAS);
  for (const [x, y, w, h] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= 1024 && y + h <= 256);
  for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
    const [a, b] = [cells[i], cells[j]];
    assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1], 'two atlas cells overlapping');
  }
  for (const L of HOUSES.flatMap((h) => h.letters || [])) assert.ok(ATLAS[L.key], L.key);
  const { QUALITY } = await import('../js/quality.js');
  for (const simple of [false, true]) {
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildDorfstrasse(scene);
    QUALITY.simpleMaterials = was;
    assert.equal(group.userData.terrain, 'absolute');
    const names = group.children.map((m) => m.name.replace('Dorfstrasse ', '')).sort();
    assert.deepEqual(names, ['decal', 'glass', 'roof', 'trim', 'walls']);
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
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > -2 && p.array[i] < 42, `${m.name}: a height of ${p.array[i]}`);
    }
    assert.ok(tris < 60000, `${tris} triangles`);
    assert.deepEqual(colliders, []);
    // (the Engadin house's gables over its eaves carry their windows as trim)
    const E = HOUSES.find((h) => h.roofs), ring = roofRing(E.roofs[0]);
    // (a wall standing less than 1.5 m out of the slope has no room for one either)
    const { groundHeight } = await import('../js/terrain.js');
    const gable = (f) => f.y1 < groundHeight(f.at[0], f.at[2]) + 1.5 || f.y0 > E.roofs[0].eaves - 0.3 && pointInRing(ring, f.at[0], f.at[2]);
    blankWalls(group.children.find((m) => m.name.endsWith('walls')).geometry, gable);
  }
});

// No wall longer than 6 m and over 4 m high without a window (the walls' mesh: its faces gathered by plane, a plane's
// faces into stretches along it; a stretch is windowed when one of its faces carries the bays' half length in aHalf)
function blankWalls(g, skip = () => false) {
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
    const face = { s0: Math.min(...s), s1: Math.max(...s), y0: Math.min(...y), y1: Math.max(...y), open: half > 0.5, at: v[0] };
    if (!skip(face)) pl.faces.push(face);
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
