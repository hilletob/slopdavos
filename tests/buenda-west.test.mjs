import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import {
  ATLAS_SIZE, BAY, HOUSES, STOREY, WIN, groundOutline, insideQuarter, onWall, outwardRing, partTop, pointInRing, ringArea2, roofRing, roofY, storeyOf, wallFrame, wallOut
} from '../js/buenda-west-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';

const osmRing = (id) => {
  const b = DAVOS_DATA.buildings.find((q) => q.id === id);
  if (!b) return null;
  const r = [];
  for (let i = 0; i < b.ring.length; i += 2) r.push([b.ring[i], b.ring[i + 1]]);
  return r;
};
const IDS = ['w116881157', 'w127025157', 'w117012199', 'w127025167', 'w126895442', 'w117012194', 'w126895487', 'w126895500', 'w126895417'];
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

test('the quarter: its nine houses and the two garage buildings, each excluding its surveyed batches, none excluded twice', () => {
  assert.deepEqual(HOUSES.filter((h) => h.id).map((h) => h.id).sort(), [...IDS].sort());
  assert.deepEqual(HOUSES.filter((h) => !h.id).map((h) => h.key).sort(), ['bw-garage-row', 'bw-garages']);
  // (the garage row's streamed volume, batch 3 of 11/1753/1019, left standing it showed as a blank box at the bend)
  assert.ok(HOUSES.flatMap((h) => h.exclude).some((e) => Math.hypot(e.x - 738, e.z + 1104.4) < 0.5));
  const all = HOUSES.flatMap((h) => h.exclude);
  for (const e of all) assert.ok(e.r === 3 && Number.isFinite(e.x) && Number.isFinite(e.z));
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    assert.ok(Math.hypot(all[i].x - all[j].x, all[i].z - all[j].z) > 3, 'two exclusions apart');
  }
  for (const h of HOUSES) {
    const outl = groundOutline(h);
    // each batch's centre within its house (or within reach of it: a slab level with the ground before the white house)
    for (const e of h.exclude) assert.ok(pointInRing(outl, e.x, e.z) || distToRing(outl, e.x, e.z) < 8, `${h.name}: a batch far off`);
    if (!h.id) { assert.ok(h.colliders && h.key); continue; }
    const own = osmRing(h.id);
    assert.ok(own, `${h.id} in OpenStreetMap`);
    const [cx, cz] = own.reduce(([a, b], [x, z]) => [a + x / own.length, b + z / own.length], [0, 0]);
    assert.ok(pointInRing(outl, cx, cz), `${h.id}: its outline away from OSM's`);
  }
  // nobody else's exclusions (the hand-built neighbours) within reach of these
  const dir = new URL('../js/', import.meta.url);
  const re = /\{ ?x: ?(-?[\d.]+), ?z: ?(-?[\d.]+), ?r: ?[\d.]+ ?\}/g;
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.js') && !n.startsWith('buenda-west'))) {
    for (const m of readFileSync(new URL(f, dir), 'utf8').matchAll(re)) {
      const x = +m[1], z = +m[2];
      for (const e of all) assert.ok(Math.hypot(x - e.x, z - e.z) > 6, `${f} excludes ${x}, ${z} too`);
    }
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
    // the parts stand on the outline (within half a metre)
    for (const p of h.parts) for (const [x, z] of p.ring) {
      assert.ok(pointInRing(groundOutline(h), x, z) || distToRing(groundOutline(h), x, z) < 0.5, `${h.name}: a part's corner off its outline`);
    }
  }
  // the features' walls face out of their parts
  for (const h of HOUSES) for (const f of [...(h.balconies || []), ...(h.doors || []), ...(h.awnings || []), ...(h.letters || [])]) {
    const F = wallOut(h, f.on[0], f.on[1]);
    const [x, z] = onWall(F, F.len / 2, 0.5), [ix, iz] = onWall(F, F.len / 2, -0.5);
    assert.ok(h.parts.some((p) => pointInRing(p.ring, ix, iz) && !pointInRing(p.ring, x, z)), `${h.name}: a feature facing in`);
  }
});

test('the roofs: over their walls with an overhang, the ridge over the eaves, the walls\' tops under them', () => {
  for (const h of HOUSES) for (const [ri, R] of (h.roofs || []).entries()) {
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
    if (p.top !== undefined) { assert.ok(p.top > h.floor + STOREY + 1, `${h.name}: a part of one storey at least`); continue; }
    for (const [x, z] of p.ring) {
      const t = partTop(h, p, x, z);
      assert.ok(Number.isFinite(t) && t > h.floor + STOREY + 1 && t < 10, `${h.name}: a wall's top of ${t}`);
    }
  }
});

test('the floors add up: the balconies on storeys\' feet under their walls\' tops, doors clear of the windows', () => {
  assert.ok(WIN.lo > 0.5 && WIN.hi < STOREY - 0.4);
  for (const h of HOUSES) {
    assert.ok(h.base < h.floor + 0.01 && Number.isFinite(h.floor), `${h.name}: the walls reach under the floor`);
    for (const Bl of h.balconies || []) {
      const F = wallOut(h, Bl.on[0], Bl.on[1]);
      assert.ok((Bl.s0 ?? 0) >= 0 && (Bl.s1 ?? F.len) <= F.len + 1e-6, `${h.name}: a balcony off its wall`);
      for (const y of Bl.floors) {
        const k = (y - h.floor) / storeyOf(h);
        assert.ok(Math.abs(k - Math.round(k)) < 1e-6 && k > 1 - 1e-6, `${h.name}: a balcony at ${y} off the storeys`);
        const top = Math.max(...h.parts.map((p) => partTop(h, p, ...onWall(F, F.len / 2, -0.1))).filter((t) => t > -Infinity));
        assert.ok(y + 1 < top + 1.5, `${h.name}: a balcony over its house`);
      }
    }
    // a door on a windowed wall stands between its ground floor's windows (the bays laid out from the wall's middle)
    for (const Dr of h.doors || []) {
      const F = wallOut(h, Dr.on[0], Dr.on[1]), part = h.parts.find((p) => p.ring.some(([x, z]) => Math.hypot(x - Dr.on[0][0], z - Dr.on[0][1]) < 0.05));
      assert.ok(Dr.s - Dr.w / 2 > 0 && Dr.s + Dr.w / 2 < F.len, `${h.name}: a door off its wall`);
      // (a wall the part names blind, the apricot block's garage fronts)
      const blind = (part?.blind || []).some((seg) => seg.every(([x, z]) => Math.abs((x - F.a[0]) * F.n[0] + (z - F.a[1]) * F.n[1]) < 0.1));
      if (!part || part.closed || blind || part.winFrom !== undefined) continue;
      const sc = h.bay || 1, mid = F.len / 2;
      for (let k = -10; k <= 10; k++) {
        if (Math.abs(k) * BAY * sc + (WIN.half + 0.45) * sc > mid) continue;
        assert.ok(Math.abs(Dr.s - (mid + k * BAY * sc)) >= Dr.w / 2 + WIN.half * sc, `${h.name}: a door on a window`);
      }
    }
  }
  // Grisonetta's name between its ground floor's windows and the first floor's
  const g = HOUSES.find((h) => h.id === 'w126895442'), L = g.letters[0];
  assert.ok(L.y0 > g.floor + WIN.hi + 0.05 && L.y1 < g.floor + STOREY + WIN.lo - 0.05);
});

test('the neighbours: nothing of the quarter inside a house it does not rebuild', () => {
  const mine = new Set(IDS);
  const others = DAVOS_DATA.buildings.filter((b) => !mine.has(b.id)).map((b) => osmRing(b.id))
    .filter((r) => r.some(([x, z]) => x > 690 && x < 940 && z > -1220 && z < -1010));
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
  // Sunna Egg, the Dischmastrasse's houses past the bend (js/dischma-row-a.js) and the Bünda school stay clear
  for (const [x, z] of [[766, -1109], [724, -1115], [728, -1128], [709, -1141], [801, -1154], [808, -1157]]) assert.ok(!insideQuarter(x, z), `${x}, ${z}`);
});

test('the missions\' places and the routes along the street stay outside the quarter', async () => {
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
  const near = ([x, z]) => x > 700 && x < 930 && z > -1210 && z < -1020;
  const here = points.filter(near);
  assert.ok(here.length >= 3, 'the snow missions\' starts on the street');
  for (const [x, z] of here) assert.ok(!insideQuarter(x, z), `a mission's place at ${x}, ${z} inside the quarter`);
  // (the routes as [x, z, …] polylines, a point every half metre: the Bündastrasse's snow routes, the post's round)
  let checked = 0;
  for (const r of routes) {
    for (let i = 0; i + 3 < r.length; i += 2) {
      const a = [r[i], r[i + 1]], b = [r[i + 2], r[i + 3]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5);
      if (n > 2000) continue;
      for (let k = 0; k <= n; k++) {
        const p = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
        if (!near(p)) continue;
        checked++;
        assert.ok(!insideQuarter(...p), `a route through the quarter at ${p[0].toFixed(1)}, ${p[1].toFixed(1)}`);
      }
    }
  }
  assert.ok(checked > 100, 'routes along the street checked');
});

test('the quarter in Node: every vertex finite, every normal a unit, few meshes, the phone\'s materials plain, outlines and colliders', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  for (const k of Object.keys(SIMPLE_SKINS)) { const f = SIMPLE_SKINS[k]; SIMPLE_SKINS[k] = (...a) => { const m = f(...a); m.userData.simpleSkin = k; return m; }; }
  const { buildBuendaWest, ATLAS, canopyPosts } = await import('../js/buenda-west.js');
  for (const h of HOUSES.filter((q) => q.id)) assert.deepEqual(SURVEYED_FOOTPRINTS.get(h.id), [groundOutline(h)]);
  for (const [x, y, w, h] of Object.values(ATLAS)) assert.ok(x >= 0 && y >= 0 && x + w <= ATLAS_SIZE[0] && y + h <= ATLAS_SIZE[1]);
  const cells = Object.values(ATLAS);
  for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
    const [a, b] = [cells[i], cells[j]];
    assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1], 'the atlas\' cells overlap');
  }
  for (const h of HOUSES) for (const L of (h.letters || []).filter((q) => q.key === 'no17')) {
    const [, , w, hh] = ATLAS[L.key];
    assert.ok(Math.abs(L.w / (L.y1 - L.y0) - w / hh) / (w / hh) < 0.05, `${L.key}: in its cell's proportions`);
  }
  const { QUALITY } = await import('../js/quality.js');
  for (const simple of [false, true]) {
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildBuendaWest(scene);
    QUALITY.simpleMaterials = was;
    assert.equal(group.userData.terrain, 'absolute');
    const names = group.children.map((m) => m.name.replace('Bündastrasse west ', '')).sort();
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
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > -11 && p.array[i] < 11, `${m.name}: a height of ${p.array[i]}`);
    }
    assert.ok(tris < 40000, `${tris} triangles`);
    // the garage buildings' walls and the row's canopy posts (OpenStreetMap has none there), not where the beige block stands
    const garages = HOUSES.filter((h) => !h.id);
    assert.ok(colliders.length >= 20);
    for (const c of colliders) {
      for (const k of ['minX', 'maxX', 'minZ', 'maxZ', 'baseY', 'minY', 'maxY']) assert.ok(Number.isFinite(c[k]), k);
      const g = garages.find((h) => c.baseY === h.base);
      assert.ok(g && c.obb.hx > 0.05, 'a collider of a garage building');
      const post = g.canopy && canopyPosts(g.canopy).some(([x, z]) => Math.hypot(x - c.obb.cx, z - c.obb.cz) < 0.01);
      assert.ok(post ? c.maxY === g.canopy.y - g.canopy.thick : c.maxY === g.parts[0].top && distToRing(g.parts[0].ring, c.obb.cx, c.obb.cz) < 0.01);
      assert.ok(!pointInRing(groundOutline(HOUSES.find((h) => h.id === 'w126895487')), c.obb.cx, c.obb.cz));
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
