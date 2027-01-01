import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import {
  HOUSES, STYLES, VIEWS, groundOutlines, insideQuarter, outlineRings, onWall, outwardRing, partTop, pointInRing, ringArea2, roofEdges, roofY, solid, wallFrame, wallOut
} from '../js/hochgebirgsklinik-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { groundHeight } from '../js/terrain.js';

// (the house as its data have it; how it comes down onto the measured roof: tests/house-settle.test.mjs)
globalThis.HOUSES_AS_SURVEYED = true;

const osmRing = (id) => {
  const b = DAVOS_DATA.buildings.find((q) => q.id === id);
  if (!b) return null;
  const r = [];
  for (let i = 0; i < b.ring.length; i += 2) r.push([b.ring[i], b.ring[i + 1]]);
  return r;
};
const IDS = ['w117138550', 'w1392373815', 'w1392373813', 'w1392373814', 'w75583808', 'w37743811', 'w110580090', 'w1528087610', 'w1528087609',
  'w110590707', 'w1528087608', 'w117138679', 'w125360713', 'w130264886'];
// (in any ring of a house's outline; the distance to the nearest)
const inOutline = (h, x, z) => outlineRings(h).some((r) => pointInRing(r, x, z));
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
const toOutline = (h, x, z) => Math.min(...outlineRings(h).map((r) => toRing(r, x, z)));
// the outer walls of a house: its solid parts' walls whose outside is no other part of it or of a house it touches
const outerWalls = (h) => h.parts.filter(solid).flatMap((p) => {
  const R = outwardRing(p.ring);
  return R.map((a, i) => Object.assign(wallFrame(a, R[(i + 1) % R.length]), { part: p }))
    .filter((F) => F.len > 0.05 && !HOUSES.some((g) => g.parts.some((q) => q !== p && solid(q) && pointInRing(q.ring, ...onWall(F, F.len / 2, 0.3)))));
});
const box = (h) => {
  const xs = outlineRings(h).flat().map((p) => p[0]), zs = outlineRings(h).flat().map((p) => p[1]);
  return [Math.min(...xs) - 40, Math.max(...xs) + 40, Math.min(...zs) - 40, Math.max(...zs) + 40];
};

test('the campus: its fourteen houses, each excluding its surveyed batches, none excluded twice', () => {
  assert.deepEqual(HOUSES.map((h) => h.id).sort(), [...IDS].sort());
  const all = HOUSES.flatMap((h) => h.exclude);
  // (the main building's seven batches, the research building's five old chalets, one or two each for the others)
  assert.equal(all.length, 22);
  for (const e of all) assert.ok(e.r === 3 && Number.isFinite(e.x) && Number.isFinite(e.z));
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    assert.ok(Math.hypot(all[i].x - all[j].x, all[i].z - all[j].z) > 3, 'two exclusions on one batch');
  }
  // (the courtyard's flat plate, batches 0 and 2 of 11/1760/1044, stays streamed)
  for (const e of all) assert.ok(Math.hypot(e.x - 1900.5, e.z + 3783.5) > 3 && Math.hypot(e.x - 1901.9, e.z + 3783.6) > 3);
  for (const h of HOUSES) {
    // each batch's centre within its house (the research building's: within 12 m, the chalets it replaced)
    for (const e of h.exclude) assert.ok(inOutline(h, e.x, e.z) || toOutline(h, e.x, e.z) < (h.key === 'kl-l' ? 12 : 2), `${h.name}: a batch outside it`);
    // its outline over OpenStreetMap's footprint (some of a 1 m grid in both)
    const own = osmRing(h.id);
    assert.ok(own, `${h.id} in OpenStreetMap`);
    const xs = own.map((p) => p[0]), zs = own.map((p) => p[1]);
    let both = 0, osm = 0;
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 1) for (let z = Math.min(...zs); z < Math.max(...zs); z += 1) {
      if (!pointInRing(own, x, z)) continue;
      osm++;
      if (inOutline(h, x, z)) both++;
    }
    // (OpenStreetMap's footprints of the staff house at 9 and the three houses along the roads reach beyond the survey's
    // walls: the one takes in its yard, the others lie a metre off)
    assert.ok(both >= (['kl-j', 'kl-a', 'kl-b', 'kl-m'].includes(h.key) ? 0.65 : 0.8) * osm, `${h.id}: its outline away from OSM's (${both} of ${osm} m²)`);
  }
});

test('no other module excludes the same batches', () => {
  const dir = new URL('../js/', import.meta.url);
  const mine = HOUSES.flatMap((h) => h.exclude);
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.js') && !n.startsWith('hochgebirgsklinik') && n !== 'davos-geodata.js')) {
    const text = readFileSync(new URL(f, dir), 'utf8');
    for (const m of text.matchAll(/\{\s*x:\s*(-?[\d.]+),\s*z:\s*(-?[\d.]+),\s*r:\s*([\d.]+)\s*\}/g)) {
      const [x, z, r] = [+m[1], +m[2], +m[3]];
      for (const e of mine) assert.ok(Math.hypot(e.x - x, e.z - z) > r, `${f} excludes ${e.x}, ${e.z} too`);
    }
  }
  // (and no other module names these houses)
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.js') && !n.startsWith('hochgebirgsklinik') && !['davos-geodata.js', 'names-data.js'].includes(n))) {
    const text = readFileSync(new URL(f, dir), 'utf8');
    for (const id of IDS) assert.ok(!new RegExp(`['"]${id}['"]`).test(text), `${f} names ${id}`);
  }
});

test('the outlines: of some size, simple, the walls facing out, every solid part within its house\'s', () => {
  const cross = (p, q, r, s) => {
    const d = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    return d(p, q, r) * d(p, q, s) < -1e-9 && d(r, s, p) * d(r, s, q) < -1e-9;
  };
  for (const h of HOUSES) {
    for (const ring of [...outlineRings(h), ...h.parts.map((p) => p.ring)]) {
      const n = ring.length;
      assert.ok(n >= 3 && Math.abs(ringArea2(ring)) / 2 > 2, `${h.name}: a ring of some size`);
      for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue;
        assert.ok(!cross(ring[i], ring[(i + 1) % n], ring[j], ring[(j + 1) % n]), `${h.name}: a ring crossing itself at ${ring[i]}`);
      }
    }
    // (a step 0.1 m in from every wall of a solid part at the ground lies in the outline: the player's walls hold it)
    for (const p of h.parts.filter(solid)) {
      const R = outwardRing(p.ring);
      for (let i = 0; i < R.length; i++) {
        const F = wallFrame(R[i], R[(i + 1) % R.length]);
        if (F.len < 1) continue;
        assert.ok(inOutline(h, ...onWall(F, F.len / 2, -0.1)), `${h.name}: a part's wall outside the outline at ${onWall(F, F.len / 2, 0).map((v) => v.toFixed(1))}`);
      }
    }
  }
  // a metre out of every outer wall of 2 m or more that stands free along its length: outside every outline, and clear of
  // them by more than the player's half width; 5 cm out of every wall: outside the other houses' outlines
  const other = (x, z) => HOUSES.some((g) => g.parts.some((p) => solid(p) && pointInRing(p.ring, x, z)));
  for (const h of HOUSES) for (const F of outerWalls(h)) {
    let free = F.len >= 2;
    for (let s = 0.25; s < F.len - 0.2; s += 0.5) {
      const p = onWall(F, s, 0.05);
      for (const q of HOUSES) if (q !== h && !other(...p)) assert.ok(!inOutline(q, ...p), `${h.name}: 5 cm out of a wall at ${p.map((v) => v.toFixed(1))} inside ${q.name}`);
      for (let o = 0.1; o <= 1.5; o += 0.1) if (other(...onWall(F, s, o))) free = false;
    }
    if (!free) continue;
    const [x, z] = onWall(F, F.len / 2, 1);
    for (const q of HOUSES) {
      assert.ok(!inOutline(q, x, z), `${h.name}: 1 m out of a wall at ${x.toFixed(1)}, ${z.toFixed(1)} inside ${q.name}`);
      assert.ok(toOutline(q, x, z) > 0.48, `${h.name}: 1 m out of a wall at ${x.toFixed(1)}, ${z.toFixed(1)} ${toOutline(q, x, z).toFixed(2)} m from ${q.name}`);
    }
  }
  // the doors' walls face out of their house, and the doors stay on them
  for (const h of HOUSES) for (const Dr of h.doors) {
    const F = wallOut(h, Dr.on[0], Dr.on[1]);
    assert.ok(!h.parts.some((p) => solid(p) && pointInRing(p.ring, ...onWall(F, F.len / 2, 0.5))), `${h.name}: a door facing in`);
    assert.ok(Dr.s - Dr.w / 2 > 0 && Dr.s + Dr.w / 2 < F.len, `${h.name}: a door off its wall`);
    assert.ok(h.parts.some((p) => solid(p) && pointInRing(p.ring, ...onWall(F, Dr.s, -0.3))), `${h.name}: a door on no wall`);
  }
});

test('the roofs: the survey\'s triangles facing up, over their parts\' walls; the walls\' tops under them', () => {
  for (const h of HOUSES) for (const R of h.roofs) {
    assert.ok(R.tris.length > 0 && R.skin === 'dark');
    for (const t of R.tris) {
      assert.equal(t.length, 9);
      assert.ok(t.every(Number.isFinite));
      const a = Math.abs((t[3] - t[0]) * (t[8] - t[2]) - (t[6] - t[0]) * (t[5] - t[2])) / 2;
      assert.ok(a > 0.005, `${h.name}: a roof triangle standing on edge`);
    }
    assert.ok(roofEdges(R).length >= 3, `${h.name}: a roof without an edge`);
  }
  for (const h of HOUSES) for (const F of outerWalls(h)) {
    const p = F.part;
    for (const s of [Math.min(0.3, F.len / 2), F.len / 2]) {
      const [x, z] = onWall(F, s, -0.05);
      const t = partTop(h, p, x, z);
      assert.ok(Number.isFinite(t) && t > h.base + 3 && t < h.base + 40, `${h.name}: a wall's top of ${t}`);
      if (p.roof !== undefined && F.len > 1) assert.ok(roofY(h.roofs[p.roof], ...onWall(F, F.len / 2, -0.05)) !== null, `${h.name}: a wall at ${x.toFixed(1)}, ${z.toFixed(1)} under none of its roof`);
    }
  }
});

test('the floors add up: each part\'s storeys between its floor and its roof, the floors on the ground', () => {
  for (const h of HOUSES) {
    // (the house's floor on the lowest ground under its outline, its walls reaching under it)
    const g = Math.min(...h.outline.map(([x, z]) => groundHeight(x, z)));
    assert.ok(Math.abs(h.floor - g) < 1.5 && h.base < h.floor, `${h.name}: its floor ${h.floor} off the ground ${g.toFixed(2)}`);
    for (const p of h.parts.filter(solid)) {
      assert.ok(p.storey >= 2.7 && p.storey <= 4.7, `${h.name}: a storey of ${p.storey}`);
      assert.ok(p.floor >= h.floor - 0.5 && p.floor < h.floor + 10, `${h.name}: a part's floor at ${p.floor}`);
      // (its floor within 1.5 m of the lowest ground under it, or under the ground where a podium wraps it)
      const pg = Math.min(...p.ring.map(([x, z]) => groundHeight(x, z)));
      assert.ok(p.floor < pg + 3.5, `${h.name}: a part's floor at ${p.floor} over its ground ${pg.toFixed(2)}`);
      const top = p.top ?? Math.min(...h.roofs[p.roof].tris.flatMap((t) => [t[1], t[4], t[7]]));
      const n = (top - p.floor) / p.storey;
      assert.ok(n >= 1 && n < 9, `${h.name}: ${n.toFixed(2)} storeys`);
      if (p.style !== undefined) assert.ok(Object.values(STYLES).includes(p.style));
      for (const [y, s] of p.levels || []) assert.ok(y > p.floor && y < top && Object.values(STYLES).includes(s));
    }
  }
  // the register's storeys where it has them: staff house 2 six (the survey three), staff house 1 five, the staff house
  // at 7 six, Haus G three, the depot three, the two old houses two (over the ground on their lower side)
  const storeys = (key) => { const h = HOUSES.find((q) => q.key === key), p = h.parts.find(solid); return Math.round(((p.top ?? 0) - p.floor) / p.storey); };
  assert.equal(storeys('kl-b'), 3);
  assert.ok(storeys('kl-i') >= 5 && storeys('kl-i') <= 6);
  assert.ok(storeys('kl-d') >= 3 && storeys('kl-d') <= 4);
});

test('the streets, the lanes, the neighbours: nothing of the campus on them', () => {
  const mine = new Set([...IDS, 'w1528087600']); // (the shed behind the depot, drawn 1.5 m into it)
  for (const h of HOUSES) {
    const [x0, x1, z0, z1] = box(h);
    // (OpenStreetMap's other buildings near: a step 1.5 m into the outline is in none of them)
    const others = DAVOS_DATA.buildings.filter((b) => !mine.has(b.id)).map((b) => osmRing(b.id))
      .filter((r) => r.some(([x, z]) => x > x0 && x < x1 && z > z0 && z < z1));
    for (const ring of outlineRings(h)) {
      const R = outwardRing(ring);
      for (let i = 0; i < R.length; i++) {
        const F = wallFrame(R[i], R[(i + 1) % R.length]);
        if (F.len < 1.5) continue;
        const [x, z] = onWall(F, F.len / 2, -1.5);
        for (const o of others) assert.ok(!pointInRing(o, x, z), `${h.name} at ${x.toFixed(1)}, ${z.toFixed(1)} inside a neighbour`);
      }
    }
    // the roads' and paths' lanes clear of the houses (every 0.5 m along each, its half width out)
    const roads = DAVOS_DATA.roads.filter((r) => r.pts.some((v, i) => i % 2 === 0 && v > x0 && v < x1 && r.pts[i + 1] > z0 && r.pts[i + 1] < z1));
    for (const r of roads) for (let i = 0; i + 3 < r.pts.length; i += 2) {
      // (a service lane its middle and a metre each side; the children's clinic's delivery lane, which OpenStreetMap draws
      // 1–1.5 m along its east wing, 0.6 m)
      const lane = r.pts.length === 4 && Math.hypot(r.pts[2] - 1805.2, r.pts[3] + 3827.7) < 0.5;
      const [ax, az, bx, bz] = r.pts.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az), half = Math.min(r.kind === 'service' ? (lane ? 0.6 : 1) : 2.5, (r.width || 2) / 2);
      for (let s = 0; s <= L; s += 0.5) for (const o of [-half, 0, half]) {
        const x = ax + ((bx - ax) * s) / L - ((bz - az) / L) * o, z = az + ((bz - az) * s) / L + ((bx - ax) / L) * o;
        assert.ok(!inOutline(h, x, z) && !h.parts.some((p) => solid(p) && pointInRing(p.ring, x, z)), `${r.name || r.kind} at ${x.toFixed(1)}, ${z.toFixed(1)} inside ${h.name}`);
      }
    }
  }
  assert.ok(DAVOS_DATA.roads.some((r) => r.name === 'Herman-Burchard-Strasse'));
});

test('the missions\' doors and starts, the helipad, the bus stops near the campus stay outside it', async () => {
  const dir = new URL('../js/', import.meta.url);
  const points = [];
  const walk = (v, depth) => {
    if (!v || typeof v !== 'object' || depth > 5) return;
    if (typeof v.x === 'number' && typeof v.z === 'number') points.push([v.x, v.z]);
    for (const k of Object.keys(v)) walk(v[k], depth + 1);
  };
  for (const f of readdirSync(dir).filter((n) => /^missions-data-.*\.js$/.test(n) || n === 'helipad.js' || n === 'vehicle-depots.js')) {
    let mod;
    try { mod = await import(new URL(f, dir)); } catch { continue; }
    for (const k of Object.keys(mod)) if (typeof mod[k] === 'object') walk(mod[k], 0);
  }
  assert.ok(points.length > 20, 'the missions\' places read');
  for (const [x, z] of points) assert.ok(!insideQuarter(x, z), `a mission's place at ${x}, ${z} inside the campus`);
});

test('the camera spots are finite, over the ground', () => {
  assert.ok(Object.keys(VIEWS).length >= 4);
  for (const v of Object.values(VIEWS)) {
    assert.equal(v.length, 6);
    assert.ok(v.every(Number.isFinite));
    assert.ok(v[1] > groundHeight(v[0], v[2]) + 0.5, 'a camera over the ground');
  }
});

test('the campus in Node: every vertex finite, every normal a unit, seven meshes, the phone\'s materials plain, no long blind wall, the outlines registered', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  for (const k of Object.keys(SIMPLE_SKINS)) { const f = SIMPLE_SKINS[k]; SIMPLE_SKINS[k] = (...a) => { const m = f(...a); m.userData.simpleSkin = k; return m; }; }
  const { buildHochgebirgsklinik } = await import('../js/hochgebirgsklinik.js');
  for (const h of HOUSES) for (const [id, rings] of groundOutlines(h)) assert.deepEqual(SURVEYED_FOOTPRINTS.get(id), rings);
  for (const simple of [false, true]) {
    const { QUALITY } = await import('../js/quality.js');
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildHochgebirgsklinik(scene);
    QUALITY.simpleMaterials = was;
    assert.equal(group.userData.terrain, 'absolute');
    const names = group.children.map((m) => m.name.replace('Hochgebirgsklinik ', '')).sort();
    assert.deepEqual(names, ['dark', 'decal', 'glass', 'green', 'roof', 'trim', 'walls']);
    let tris = 0;
    for (const m of group.children) {
      const M = m.material;
      assert.ok(M, `${m.name}: a material`);
      if (simple && !m.name.endsWith('decal')) {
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
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > 20 && p.array[i] < 125, `${m.name}: a height of ${p.array[i]}`);
    }
    assert.ok(tris < 25000, `${tris} triangles`);
    // (the walls stand on the registered outlines: no collider of its own)
    assert.equal(colliders.length, 0);
    if (simple) continue;
    // no wall longer than 6 m standing 4 m or more over the ground (or the part before it) without a window or a door on it
    const walls = group.children.find((m) => m.name.endsWith('walls')).geometry;
    const P = walls.attributes.position.array, half = walls.attributes.aHalf.array;
    const open = [];
    for (let t = 0; t < P.length / 9; t++) if (half[t * 3] > 0.5) open.push([(P[t * 9] + P[t * 9 + 3] + P[t * 9 + 6]) / 3, (P[t * 9 + 2] + P[t * 9 + 5] + P[t * 9 + 8]) / 3]);
    for (const h of HOUSES) for (const F of outerWalls(h)) {
      if (F.len < 6 || F.part.closed) continue;
      let exposed = -Infinity;
      for (let s = 0.5; s < F.len; s += 0.5) {
        const [x, z] = onWall(F, s, -0.05);
        exposed = Math.max(exposed, partTop(h, F.part, x, z) - groundHeight(...onWall(F, s, 0.5)));
      }
      if (exposed < 4) continue;
      const on = (x, z) => { const dx = x - F.a[0], dz = z - F.a[1], s = dx * F.u[0] + dz * F.u[1]; return Math.abs(dx * F.n[0] + dz * F.n[1]) < 0.05 && s > 0 && s < F.len; };
      const door = h.doors.some((Dr) => on(...onWall(wallOut(h, Dr.on[0], Dr.on[1]), Dr.s, 0)));
      assert.ok(door || open.some(([x, z]) => on(x, z)), `${h.name}: a blind wall at ${onWall(F, F.len / 2, 0).map((v) => v.toFixed(1))} (${F.len.toFixed(1)} m, ${exposed.toFixed(1)} m high)`);
    }
    // the closed parts (the lift tower and the stair heads) are short or stand on others
    for (const h of HOUSES) for (const p of h.parts.filter((q) => q.closed)) assert.ok(Math.abs(ringArea2(p.ring)) / 2 < 120, `${h.name}: a big closed part`);
  }
});
