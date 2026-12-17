import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import {
  BURIED, HOUSES, VIEWS, groundOutlines, insideQuarter, outlineRings, onWall, outwardRing, partTop, pointInRing, ringArea2, roofEdges, roofY, solid, storeyOf, wallFrame, wallOut
} from '../js/langwies-dorf-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { groundHeight } from '../js/terrain.js';

const osmRing = (id) => {
  const b = DAVOS_DATA.buildings.find((q) => q.id === id);
  if (!b) return null;
  const r = [];
  for (let i = 0; i < b.ring.length; i += 2) r.push([b.ring[i], b.ring[i + 1]]);
  return r;
};
// (the round's buildings built here as houses, qc-a … qc-zr: all but the four halves another house's batch holds)
const IDS = ['w331946702', 'w760063888', 'w214121724', 'w396475295', 'w396475282', 'w396475283', 'w1513898629', 'w996353678',
  'w396475281', 'w396475284', 'w396475294', 'w331946703', 'w396475280', 'w396475285', 'w396475279', 'w396475274',
  'w396475293', 'w396475287', 'w1513898631', 'w214121730', 'w396475292', 'w396475278', 'w331946712', 'w396475277',
  'w396475291', 'w396475290', 'w396475288', 'w331946711', 'w331946714', 'w396475289', 'w331946713', 'w331946715',
  'w331946705', 'w331946708', 'w331946706', 'w331946716', 'w331946707', 'w331946709', 'w214121736', 'w331946710'];
// (in no list of the round: none)
const NO_LIST = [];
// (houses OpenStreetMap does not have: the churchyard wall, the woodshed east of the church, the garage block by the
// Arosastrasse)
const OWN = 3;
// (the round's buildings another module builds: none)
const LEFT_TO_OTHERS = [];
const LEFT_BATCHES = [];
// (no lift's station and no railway station here: no rope's end within kilometres, the Arosa line 450 m off)
const STATIONS = [];
const STATION_BATCHES = [];
// (none the survey has at the ground only with an OpenStreetMap building of its own)
const BURIED_IDS = [];
const BURIED_LISTED = 0;
// (the halves of the round another house's batch holds under its roof: Eggaweg 12 in the double house at Eggaweg 10, the
// Alte Post's Eggaweg 4a, Eggastrasse 1 in the double house at Eggastrasse 3, the Pfarrhaus's second part)
const ALSO_LISTED = ['w1513898628', 'w1513898630', 'w798860384', 'w1513898632'];
// (and the little building between the bakery and the house at Eggaweg 5, in no list, under the link's roof)
const ALSO = [...ALSO_LISTED, 'w1513898627'];
// (the round's forty-four, qc-a … qc-zr)
const BRIEF = 44;
// (the streamed batches round the houses without an OpenStreetMap building of their own that the houses take out: the
// garage block by the Arosastrasse and the woodshed east of the church (built here), the slabs at the ground by the farmhouse
// at Arosastrasse 42 and south of the house at Oberwis 4; and the churchyard wall's batch, its centre in the church it runs round)
const LEFTOVERS = [[-9068.8, -2495], [-8916.4, -2494.5], [-9016.4, -2465.3], [-8916.3, -2569.8], [-8948.3, -2486.8]];
// (the batches beside the houses that stay streamed: the two sheds of the Eggastrasse, under 50 m² and in no list of the
// round)
const NEIGHBOUR_BATCHES = [[-8972.2, -2559.2], [-8973.7, -2563.2], [-8988.7, -2555.8]];
const SHARED = [];
// (the church of Langwies)
const CHURCH = 'w396475289';
// (the Eggaweg past the farmhouse at Arosastrasse 41: OpenStreetMap draws it over the house's east corner, swissTLM3D a metre
// and a half north of it (its road 48858191 through 2773501.0 / 1188014.4 and 2773505.0 / 1188011.5): that bend as swisstopo
// has it); and the Eggastrasse past the Pfarrhaus, which OpenStreetMap draws straight over its south corner, as swissTLM3D's
// roads 48858192 and 48030106 run (bending 1.2 m clear of it)
const SWISSTOPO = {
  w978857585: () => [-8994.8, -2487.2, -8986.5, -2499.7, -8982.2, -2504.6, -8973.7, -2510.9],
  w208124950: (pts) => {
    const moved = [[[-8994.8, -2510.8], [-8994.8, -2511.3]], [[-8996.9, -2512.3], [-8996.6, -2512.6]], [[-8999.2, -2513.5], [-8999.2, -2514.4]]];
    return pts.map((v, i, a) => {
      const k = i - (i % 2), m = moved.find(([p]) => Math.hypot(a[k] - p[0], a[k + 1] - p[1]) < 0.3);
      return m ? m[1][i % 2] : v;
    });
  }
};
// (OpenStreetMap's footprints that the houses' surveyed outlines reach over: none)
const OSM_OVER = {};
// (the distance from a point to a ring's edges)
// (in any ring of a house's outline; the distance to the nearest)
const inOutline = (h, x, z) => outlineRings(h).some((r) => pointInRing(r, x, z));
const toOutline = (h, x, z) => Math.min(...outlineRings(h).map((r) => toRing(r, x, z)));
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
// the outer walls of a house: its solid parts' walls whose outside is no other part of it or of a house it touches
const outerWalls = (h) => h.parts.filter(solid).flatMap((p) => {
  const R = outwardRing(p.ring);
  return R.map((a, i) => Object.assign(wallFrame(a, R[(i + 1) % R.length]), { part: p }))
    .filter((F) => F.len > 0.05 && !HOUSES.some((g) => g.parts.some((q) => q !== p && !q.deck && pointInRing(q.ring, ...onWall(F, F.len / 2, 0.3)))));
});
const box = (h) => {
  const xs = outlineRings(h).flat().map((p) => p[0]), zs = outlineRings(h).flat().map((p) => p[1]);
  return [Math.min(...xs) - 40, Math.max(...xs) + 40, Math.min(...zs) - 40, Math.max(...zs) + 40];
};

test('the quarter: its forty-four buildings, each excluding its surveyed batches, none excluded twice', () => {
  assert.deepEqual(HOUSES.filter((h) => h.id).map((h) => h.id).sort(), [...IDS].sort());
  assert.equal(HOUSES.filter((h) => !h.id).length, OWN);
  assert.deepEqual(BURIED.map((b) => b.id).sort(), [...BURIED_IDS].sort());
  assert.equal(IDS.length - NO_LIST.length + ALSO_LISTED.length + LEFT_TO_OTHERS.length + STATIONS.length + BURIED_LISTED, BRIEF);
  // (the one left to its neighbour's module: neither built nor its batch taken out here)
  for (const id of LEFT_TO_OTHERS) assert.ok(!HOUSES.some((h) => h.id === id || (h.also || []).includes(id)) && !BURIED.some((b) => b.id === id));
  for (const [x, z] of LEFT_BATCHES) assert.ok(![...HOUSES, ...BURIED].some((h) => h.exclude.some((e) => Math.hypot(e.x - x, e.z - z) < e.r)), `the batch at ${x}, ${z} taken out`);
  for (const [x, z] of NEIGHBOUR_BATCHES) assert.ok(![...HOUSES, ...BURIED].some((h) => h.exclude.some((e) => Math.hypot(e.x - x, e.z - z) < e.r)), `the neighbour's batch at ${x}, ${z} taken out`);
  for (const id of STATIONS) assert.ok(!HOUSES.some((h) => h.id === id || (h.also || []).includes(id)));
  for (const [x, z] of STATION_BATCHES) assert.ok(!HOUSES.some((h) => h.exclude.some((e) => Math.hypot(e.x - x, e.z - z) < e.r)), `the station's batch at ${x}, ${z} taken out`);
  for (const id of SHARED) assert.ok(!HOUSES.some((h) => h.id === id || (h.also || []).includes(id) || (h.more || []).some((m) => m.id === id)) && !BURIED.some((b) => b.id === id));
  for (const [x, z] of LEFTOVERS) assert.ok(HOUSES.some((h) => h.exclude.some((e) => Math.hypot(e.x - x, e.z - z) < 0.2)), `the batch at ${x}, ${z} left`);
  assert.deepEqual(HOUSES.flatMap((h) => h.also || []).sort(), [...ALSO].sort());
  // (each neighbour it holds an OpenStreetMap building near its house)
  for (const h of HOUSES) for (const id of h.also || []) {
    const r = osmRing(id);
    assert.ok(r && r.some(([x, z]) => toOutline(h, x, z) < 6), `${id} by ${h.name}`);
  }
  // (every building a face: a door, a garage's or a barn's)
  for (const h of HOUSES) assert.ok((h.doors || []).length > 0, `${h.name}: no door`);
  const all = [...HOUSES, ...BURIED].flatMap((h) => h.exclude);
  for (const e of all) assert.ok(e.r === 3 && Number.isFinite(e.x) && Number.isFinite(e.z));
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    // (two batches of a house may share a centre: the survey's terrace and its slab)
    assert.ok(Math.hypot(all[i].x - all[j].x, all[i].z - all[j].z) > 0.15, 'two exclusions on one batch');
  }
  for (const h of HOUSES) {
    // each batch's centre within its house
    // (or in its paved forecourt)
    for (const e of h.exclude) assert.ok(LEFTOVERS.some(([x, z]) => Math.hypot(e.x - x, e.z - z) < 0.2) || inOutline(h, e.x, e.z) || h.parts.some((p) => pointInRing(p.ring, e.x, e.z) || toRing(p.ring, e.x, e.z) < 2) || toOutline(h, e.x, e.z) < 2 || (h.id && pointInRing(osmRing(h.id), e.x, e.z)), `${h.name}: a batch outside it`);
    if (!h.id) continue;
    // its outline over OpenStreetMap's footprint (some of a 1 m grid in both)
    const own = osmRing(h.id);
    assert.ok(own, `${h.id} in OpenStreetMap`);
    const xs = own.map((p) => p[0]), zs = own.map((p) => p[1]);
    let both = 0;
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 1) for (let z = Math.min(...zs); z < Math.max(...zs); z += 1) if (pointInRing(own, x, z) && inOutline(h, x, z)) both++;
    // (a third of a small shed's footprint)
    assert.ok(both >= Math.min(10, Math.abs(ringArea2(own)) / 6), `${h.id}: its outline away from OSM's`);
  }
});

test('no other module excludes the same batches', () => {
  const dir = new URL('../js/', import.meta.url);
  const mine = [...HOUSES, ...BURIED].flatMap((h) => h.exclude);
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.js') && !n.startsWith('langwies-dorf') && n !== 'davos-geodata.js')) {
    const text = readFileSync(new URL(f, dir), 'utf8');
    for (const m of text.matchAll(/\{\s*x:\s*(-?[\d.]+),\s*z:\s*(-?[\d.]+),\s*r:\s*([\d.]+)\s*\}/g)) {
      const [x, z, r] = [+m[1], +m[2], +m[3]];
      for (const e of mine) assert.ok(Math.hypot(e.x - x, e.z - z) > r, `${f} excludes ${e.x}, ${e.z} too`);
    }
  }
});

test('the outlines: of some size, simple, the walls facing out, every solid part within its house\'s', () => {
  for (const h of HOUSES) {
    assert.ok(Math.abs(ringArea2(h.outline)) / 2 > 8, `${h.name}: an outline of some size`);
    const cross = (p, q, r, s) => {
      const d = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      return d(p, q, r) * d(p, q, s) < -1e-9 && d(r, s, p) * d(r, s, q) < -1e-9;
    };
    for (const ring of outlineRings(h)) {
      const n = ring.length;
      assert.ok(n >= 3 && Math.abs(ringArea2(ring)) / 2 > 2, `${h.name}: an outline of some size`);
      for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue;
        assert.ok(!cross(ring[i], ring[(i + 1) % n], ring[j], ring[(j + 1) % n]), `${h.name}: an outline crossing itself`);
      }
    }
    // (a step 0.1 m in from every wall of a part at the ground lies in the outline: the player's walls hold it)
    for (const p of h.parts.filter((q) => !q.deck)) {
      const R = outwardRing(p.ring);
      for (let i = 0; i < R.length; i++) {
        const F = wallFrame(R[i], R[(i + 1) % R.length]);
        if (F.len < 1) continue;
        assert.ok(inOutline(h, ...onWall(F, F.len / 2, -0.1)), `${h.name}: a part's wall outside the outline at ${onWall(F, F.len / 2, 0).map((v) => v.toFixed(1))}`);
      }
    }
  }
  // a metre out of every outer wall of 2 m or more that stands free along its length: outside every outline, and clear of
  // them by more than the player's half width; 5 cm out of every wall (in a recess or a crevice too): outside the other
  // houses' outlines (a house's own fills the few square metres the survey leaves open between its volumes)
  // (a point in a part of any house: the Alpenhof's wing stands against its tower)
  const other = (h, x, z) => HOUSES.some((g) => g.parts.some((p) => !p.deck && pointInRing(p.ring, x, z)));
  for (const h of HOUSES) for (const F of outerWalls(h)) {
    let free = F.len >= 2;
    for (let s = 0.25; s < F.len - 0.2; s += 0.5) {
      const p = onWall(F, s, 0.05);
      for (const q of HOUSES) if (q !== h && !other(h, ...p)) assert.ok(!inOutline(q, ...p), `${h.name}: 5 cm out of a wall at ${p.map((v) => v.toFixed(1))} inside ${q.name}`);
      for (let o = 0.1; o <= 1.5; o += 0.1) if (other(h, ...onWall(F, s, o))) free = false;
    }
    if (!free) continue;
    const [x, z] = onWall(F, F.len / 2, 1);
    for (const q of HOUSES) {
      assert.ok(!inOutline(q, x, z), `${h.name}: 1 m out of a wall at ${x.toFixed(1)}, ${z.toFixed(1)} inside ${q.name}`);
      assert.ok(toOutline(q, x, z) > 0.48, `${h.name}: 1 m out of a wall at ${x.toFixed(1)}, ${z.toFixed(1)} ${toOutline(q, x, z).toFixed(2)} m from ${q.name}`);
    }
  }
  // the features' walls face out of their house, and the features stay on them
  for (const h of HOUSES) for (const f of [...(h.balconies || []), ...(h.doors || [])]) {
    const F = wallOut(h, f.on[0], f.on[1]);
    // (a balcony may stand over a lower part's roof before its wall)
    const out = onWall(F, f.s ?? (f.s0 + f.s1) / 2, 0.5), lowest = f.floors ? Math.min(...f.floors) : -Infinity;
    assert.ok(!h.parts.some((p) => solid(p) && pointInRing(p.ring, ...out) && partTop(h, p, ...out) > lowest - 0.3), `${h.name}: a balcony or door facing in`);
    assert.ok(f.s0 === undefined || (f.s0 >= 0 && f.s1 <= F.len + 1e-6 && f.s1 > f.s0), `${h.name}: a balcony off its wall`);
    assert.ok(f.s === undefined || (f.s - f.w / 2 > 0 && f.s + f.w / 2 < F.len), `${h.name}: a door off its wall`);
  }
});

test('the roofs: the survey\'s triangles facing up, over their parts\' walls; the walls\' tops under them', () => {
  for (const h of HOUSES) for (const R of h.roofs) {
    assert.ok(R.tris.length > 0 && ['roof', 'brown', 'tiles', 'slate'].includes(R.skin));
    for (const t of R.tris) {
      assert.equal(t.length, 9);
      assert.ok(t.every(Number.isFinite));
      // (a roof's face, not a wall: some plan area)
      const a = Math.abs((t[3] - t[0]) * (t[8] - t[2]) - (t[6] - t[0]) * (t[5] - t[2])) / 2;
      assert.ok(a > 0.005, `${h.name}: a roof triangle standing on edge`);
    }
    assert.ok(roofEdges(R).length >= 3, `${h.name}: a roof without an edge`);
  }
  for (const h of HOUSES) for (const F of outerWalls(h)) {
    const p = F.part;
    {
      for (const s of [Math.min(0.3, F.len / 2), F.len / 2]) {
        const [x, z] = onWall(F, s, -0.05);
        const t = partTop(h, p, x, z);
        assert.ok(Number.isFinite(t) && t > h.base + 1.5 && t < h.base + 45, `${h.name}: a wall's top of ${t}`);
        // (a pitched part's walls under its roof, its eaves over them)
        if (p.roof !== undefined && F.len > 1) assert.ok(roofY(h.roofs[p.roof], ...onWall(F, F.len / 2, -0.05)) !== null, `${h.name}: a wall at ${x.toFixed(1)}, ${z.toFixed(1)} under none of its roof`);
      }
    }
  }
});

test('the floors add up: the storeys between the ground and the eaves, the balconies on storeys\' feet, under the walls\' tops', () => {
  for (const h of HOUSES) {
    const st = storeyOf(h);
    // (the church's nave: one tall storey for its windows)
    assert.ok(st >= 2.6 && (st <= 3.35 || (h.id === CHURCH && st <= 5.5)) && h.base < h.floor && Number.isFinite(h.floor), `${h.name}: its storeys`);
    // (the ground floor's foot on the lowest ground along its walls)
    const R = outwardRing(h.outline);
    const g = Math.min(...R.flatMap((a, i) => { const F = wallFrame(a, R[(i + 1) % R.length]); return [0, 0.25, 0.5, 0.75, 1].map((f) => groundHeight(...onWall(F, F.len * f, 0.3))); }));
    assert.ok(Math.abs(h.floor - g) < 1.5, `${h.name}: its floor ${h.floor} off the ground ${g.toFixed(2)}`);
    for (const Bl of h.balconies || []) for (const y of Bl.floors) {
      const k = (y - h.floor) / st;
      assert.ok(Math.abs(k - Math.round(k)) < 0.01 && k > 0.99, `${h.name}: a balcony at ${y} off the storeys`);
      const F = wallOut(h, Bl.on[0], Bl.on[1]);
      for (const s of [Bl.s0, (Bl.s0 + Bl.s1) / 2, Bl.s1]) {
        const [x, z] = onWall(F, s, -0.05);
        const top = Math.max(...h.parts.filter(solid).map((p) => (pointInRing(p.ring, ...onWall(F, s, -0.2)) ? partTop(h, p, x, z) : -Infinity)));
        assert.ok(y + 1.0 < top, `${h.name}: a balcony at ${y} over its wall's top ${top}`);
        // (not buried in the slope)
        assert.ok(groundHeight(...onWall(F, s, Bl.depth / 2)) < y - 0.5, `${h.name}: a balcony at ${y} in the ground`);
      }
    }
    if (h.timber) assert.ok(h.timber.from > h.floor + st - 0.01, `${h.name}: boards from the first storey at the lowest`);
  }
});

test('the streets, the lanes, the neighbours: nothing of the street on them', () => {
  const mine = new Set([...IDS, ...ALSO, ...SHARED, ...BURIED.map((b) => b.id)]);
  for (const h of HOUSES) {
    const [x0, x1, z0, z1] = box(h);
    // (OpenStreetMap's other buildings near: a step 1.5 m into the outline is in none of them)
    const others = DAVOS_DATA.buildings.filter((b) => !mine.has(b.id) && !(OSM_OVER[h.id] || []).includes(b.id)).map((b) => osmRing(b.id))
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
    const roads = DAVOS_DATA.roads.filter((r) => r.pts.some((v, i) => i % 2 === 0 && v > x0 && v < x1 && r.pts[i + 1] > z0 && r.pts[i + 1] < z1))
      .map((r) => (SWISSTOPO[r.id] ? { ...r, pts: SWISSTOPO[r.id](r.pts) } : r));
    for (const r of roads) for (let i = 0; i + 3 < r.pts.length; i += 2) {
      // (its middle and a metre each side: OpenStreetMap draws the lanes wider than they are where they pass a house)
      const [ax, az, bx, bz] = r.pts.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az), half = Math.min(1, (r.width || 2) / 2);
      for (let s = 0; s <= L; s += 0.5) for (const o of [-half, 0, half]) {
        const x = ax + ((bx - ax) * s) / L - ((bz - az) / L) * o, z = az + ((bz - az) * s) / L + ((bx - ax) / L) * o;
        const inside = inOutline(h, x, z) || h.parts.some((p) => solid(p) && pointInRing(p.ring, x, z));
        assert.ok(!inside, `${r.name || r.kind} at ${x.toFixed(1)}, ${z.toFixed(1)} inside ${h.name}`);
      }
    }
  }
  // the Arosastrasse, the Bahnhofstrasse, the Eggaweg, the Eggastrasse and the Oberwis pass the houses
  for (const name of ['Arosastrasse', 'Bahnhofstrasse', 'Eggaweg', 'Eggastrasse', 'Oberwis']) assert.ok(DAVOS_DATA.roads.some((r) => r.name === name), name);
});

test('the railways\' tracks in the open stay clear: every outline and every part 2.2 m and more from its middle', () => {
  const tracks = DAVOS_DATA.railways.filter((r) => !r.tunnel);
  const toTrack = (x, z) => {
    let d = Infinity;
    for (const r of tracks) for (let i = 0; i + 3 < r.pts.length; i += 2) {
      const [ax, az, bx, bz] = r.pts.slice(i, i + 4), dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
      d = Math.min(d, Math.hypot(ax + dx * t - x, az + dz * t - z));
    }
    return d;
  };
  for (const h of HOUSES) for (const ring of [...outlineRings(h), ...h.parts.map((p) => p.ring)]) {
    for (let i = 0; i < ring.length; i++) {
      const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length], L = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s <= L; s += 0.25) {
        const x = ax + ((bx - ax) * s) / (L || 1), z = az + ((bz - az) * s) / (L || 1);
        assert.ok(toTrack(x, z) >= 2.2, `${h.name} at ${x.toFixed(1)}, ${z.toFixed(1)}: ${toTrack(x, z).toFixed(2)} m from the track`);
      }
    }
    // (and none of them across it)
    for (const r of tracks) for (let i = 0; i < r.pts.length; i += 2) assert.ok(!pointInRing(ring, r.pts[i], r.pts[i + 1]), `${h.name} over the track`);
  }
});

test('the lifts\' stations stand clear of the houses: every ropeway\'s end 2 m and more out of every outline', async () => {
  const { BERGBAHNEN } = await import('../js/bergbahnen-data.js');
  const ends = BERGBAHNEN.ropeways.flatMap((r) => [r.supports[0], r.supports.at(-1)]);
  assert.ok(ends.length > 10);
  for (const s of ends) for (const h of HOUSES) assert.ok(!inOutline(h, s.x, s.z) && toOutline(h, s.x, s.z) > 2, `a lift's end at ${s.x}, ${s.z} in ${h.name}`);
  // (and the drag lifts' and the chairs' terminals)
  const { LIFT_TERMINALS } = await import('../js/bergbahnen.js');
  assert.ok(LIFT_TERMINALS.length > 10);
  for (const t of LIFT_TERMINALS) for (const h of HOUSES) assert.ok(!inOutline(h, t.node.x, t.node.z) && toOutline(h, t.node.x, t.node.z) > 2, `${t.lift}'s terminal in ${h.name}`);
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
  for (const [x, z] of points) {
    assert.ok(!insideQuarter(x, z), `a mission's place at ${x}, ${z} inside the quarter`);
  }
});

test('the signs of js/shops.js near the quarter stay', async () => {
  const { SHOPS_DATA } = await import('../js/shops-data.js');
  const near = SHOPS_DATA.filter((q) => HOUSES.some((h) => toOutline(h, q.x, q.z) < 30));
  const { SHOP_EXCLUSIONS } = await import('../js/shops.js').catch(() => ({ SHOP_EXCLUSIONS: new Set() }));
  for (const q of near) assert.ok(!SHOP_EXCLUSIONS.has(q.osm), `${q.name}'s sign taken away`);
});

test('no other module names the round\'s buildings', () => {
  const dir = new URL('../js/', import.meta.url);
  const skip = new Set(['davos-geodata.js', 'names-data.js', 'shops-data.js']);
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.js') && !n.startsWith('langwies-dorf') && !skip.has(n))) {
    const text = readFileSync(new URL(f, dir), 'utf8');
    for (const id of [...IDS, ...ALSO, ...BURIED_IDS]) assert.ok(!text.includes(`'${id}'`), `${id} named in ${f}`);
  }
});

test('the camera spots are finite and look at the houses', () => {
  assert.ok(Object.keys(VIEWS).length >= 4);
  for (const v of Object.values(VIEWS)) {
    assert.equal(v.length, 6);
    assert.ok(v.every(Number.isFinite));
    assert.ok(v[1] > groundHeight(v[0], v[2]) + 0.5, 'a camera over the ground');
  }
});

test('the quarter in Node: every vertex finite, every normal a unit, at most eight meshes, at most 18,000 triangles, the phone\'s materials plain, no long blind wall, the outlines registered, the names on their walls', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  for (const k of Object.keys(SIMPLE_SKINS)) { const f = SIMPLE_SKINS[k]; SIMPLE_SKINS[k] = (...a) => { const m = f(...a); m.userData.simpleSkin = k; return m; }; }
  const { buildLangwiesDorf } = await import('../js/langwies-dorf.js');
  for (const h of HOUSES) for (const [id, rings] of groundOutlines(h)) assert.deepEqual(SURVEYED_FOOTPRINTS.get(id), rings);
  for (const id of ALSO) assert.ok(SURVEYED_FOOTPRINTS.has(id));
  for (const b of BURIED) assert.deepEqual(SURVEYED_FOOTPRINTS.get(b.id), []);
  for (const simple of [false, true]) {
    const { QUALITY } = await import('../js/quality.js');
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildLangwiesDorf(scene);
    QUALITY.simpleMaterials = was;
    assert.equal(group.userData.terrain, 'absolute');
    const names = group.children.map((m) => m.name.replace('Langwies ', '')).sort();
    assert.ok(names.length <= 8 && ['roof', 'trim', 'walls'].every((n) => names.includes(n)) && names.every((n) => ['brown', 'decal', 'glass', 'roof', 'slate', 'tiles', 'trim', 'walls'].includes(n)), names.join());
    // (the inns' and the bakery's names: a decal on the desktop only)
    assert.equal(names.includes('decal'), !simple);
    let tris = 0;
    for (const m of group.children) {
      const M = m.material;
      assert.ok(M, `${m.name}: a material`);
      if (simple) {
        // (with QUALITY.simpleMaterials every material one of SIMPLE_SKINS': no full shader on the phone)
        assert.ok(M.userData.simpleSkin, `${m.name}: not a SIMPLE_SKINS material on the phone`);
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
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > -200 && p.array[i] < -40, `${m.name}: a height of ${p.array[i]}`);
    }
    assert.ok(tris <= 18000, `${tris} triangles`);
    // (the walls stand on the registered outlines: colliders only for what OpenStreetMap does not have, one along each of
    // its outline's walls)
    const own = HOUSES.filter((h) => !h.id);
    assert.equal(colliders.length, own.reduce((n, h) => n + outlineRings(h).reduce((k, r) => k + outwardRing(r).filter((a, i, R) => Math.hypot(R[(i + 1) % R.length][0] - a[0], R[(i + 1) % R.length][1] - a[1]) >= 0.2).length, 0), 0));
    for (const c of colliders) {
      assert.ok(Number.isFinite(c.minY) && c.maxY > c.minY + 2 && c.obb, 'a collider of some height');
      assert.ok(own.some((h) => toOutline(h, c.obb.cx, c.obb.cz) < 0.3), 'a collider off the houses OpenStreetMap lacks');
    }
    if (simple) continue;
    // no wall of more than 6 m standing more than 4 m over the ground without a window on it (a door does not count)
    const walls = group.children.find((m) => m.name.endsWith('walls')).geometry;
    const P = walls.attributes.position.array, half = walls.attributes.aHalf.array;
    const open = [];
    for (let t = 0; t < P.length / 9; t++) if (half[t * 3] > 0.5) open.push([(P[t * 9] + P[t * 9 + 3] + P[t * 9 + 6]) / 3, (P[t * 9 + 2] + P[t * 9 + 5] + P[t * 9 + 8]) / 3]);
    // (and the gables' windows: panes of the glass)
    for (const G of group.children.filter((m) => m.name.endsWith('glass')).map((m) => m.geometry.attributes.position.array)) for (let t = 0; t < G.length / 9; t++) open.push([(G[t * 9] + G[t * 9 + 3] + G[t * 9 + 6]) / 3, (G[t * 9 + 2] + G[t * 9 + 5] + G[t * 9 + 8]) / 3]);
    // (the houses: the stables, barns, sheds and garages, a single row of windows at the most, may close a wall and show
    // their doors instead)
    for (const h of HOUSES.filter((q) => q.winUpTo === undefined)) for (const F of outerWalls(h)) {
      if (F.len <= 6) continue;
      let exposed = -Infinity;
      for (let s = 0.5; s < F.len; s += 0.5) {
        const [x, z] = onWall(F, s, -0.05);
        exposed = Math.max(exposed, partTop(h, F.part, x, z) - groundHeight(...onWall(F, s, 0.5)));
      }
      if (exposed <= 4) continue;
      const on = (x, z) => { const dx = x - F.a[0], dz = z - F.a[1], s = dx * F.u[0] + dz * F.u[1]; return Math.abs(dx * F.n[0] + dz * F.n[1]) < 0.1 && s > 0 && s < F.len; };
      // (the churchyard wall and the church's tower are closed walls, no house's)
      if (F.part.closed) continue;
      assert.ok(open.some(([x, z]) => on(x, z)), `${h.name}: a blind wall at ${onWall(F, F.len / 2, 0).map((v) => v.toFixed(1))} (${F.len.toFixed(1)} m, ${exposed.toFixed(1)} m high)`);
    }
  }
});
