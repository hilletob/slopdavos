import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import {
  BURIED, CHAPEL, HOUSES, VIEWS, chapelSteps, groundOutlines, pointedArch, insideQuarter, outlineRings, onWall, outwardRing, partTop, pointInRing, ringArea2, roofEdges, roofY, solid, storeyOf, wallFrame, wallOut
} from '../js/tschuggen-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { groundHeight } from '../js/terrain.js';

const osmRing = (id) => {
  const b = DAVOS_DATA.buildings.find((q) => q.id === id);
  if (!b) return null;
  const r = [];
  for (let i = 0; i < b.ring.length; i += 2) r.push([b.ring[i], b.ring[i + 1]]);
  return r;
};
// (the round's buildings built here as houses, xb-a … xb-zl but xb-za and xb-zb, the stable at Flüelapassstrasse 31a's other
// two OpenStreetMap buildings, held by its batches)
const IDS = ['w255811274', 'w255811288', 'w255811272', 'w255811286', 'w328282294', 'w328287592', 'w255811280', 'w328287593',
  'w255811283', 'w255811285', 'w314873975', 'w1526290967', 'w328283673', 'w328283674', 'w1204931597', 'w255807587', 'w255807613',
  'w255807600', 'w255811278', 'w255807614', 'w255811275', 'w255807612', 'w255817290', 'w255817340', 'w255817314', 'w328283670',
  'w177950624', 'w177950623', 'w1526290974', 'w129090481', 'w328283329', 'w255817351', 'w1131550038', 'w1131550037',
  'w311166610', 'w207590512'];
// (in no list of the round: none)
const NO_LIST = [];
// (the round's buildings another module builds: none)
const LEFT_OUT = [];
// (no lift and no railway station stands here)
const STATIONS = [];
const STATION_BATCHES = [];
// (the ones the survey has at the ground: none)
const BURIED_IDS = [];
const BURIED_LISTED = 0;
// (the neighbours OpenStreetMap draws apart that a house's batch holds: the stable at Flüelapassstrasse 31a's two others)
const ALSO_LISTED = ['w1526290972', 'w1526290971'];
// (and the lean-to west of the barn at Flüelapassstrasse 14.1, in no list, whose volume the barn's batch holds)
const ALSO = [...ALSO_LISTED, 'w1526290969'];
// (the round's thirty-eight, xb-a … xb-zl)
const BRIEF = 38;
// (the streamed batches round the houses without an OpenStreetMap building of their own, which would stand as blank boxes:
// the lean-to of the barn at Flüelapassstrasse 6.1, the sheds of Flüelapassstrasse 31.1 and 31.2, built)
const LEFTOVERS = [[5512.4, -412.1], [6253.6, -112.3], [6255.3, -85.4]];
// (the batches beside the houses that other modules take or that stay streamed: the house north of Dörfji's barn (the lower
// Flüela quarter's), the small house north of the hut Flüela Bergmad, the Passhotel Flüela Hospiz)
const NEIGHBOUR_BATCHES = [[5110, -889.3], [5200.5, -1424.4], [9143.4, 4756.6]];
const SHARED = [];
// (the tracks where swissTLM3D (api3.geo.admin.ch, ch.swisstopo.swisstlm3d-strassen) has them elsewhere than OpenStreetMap:
// the track up to the farm at Flüelapassstrasse 31, whose first point OpenStreetMap puts in the shed south of the stable at
// 31.2, which swissTLM3D does not run into: its lane from its second point on)
const SWISSTOPO = { w255817358: (pts) => pts.slice(2) };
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

test('the quarter: its thirty-six buildings, each excluding its surveyed batches, none excluded twice, the lifts\' stations left', () => {
  assert.deepEqual(HOUSES.filter((h) => h.id).map((h) => h.id).sort(), [...IDS].sort());
  assert.equal(HOUSES.filter((h) => !h.id).length, 0);
  assert.deepEqual(BURIED.map((b) => b.id).sort(), [...BURIED_IDS].sort());
  assert.equal(IDS.length - NO_LIST.length + ALSO_LISTED.length + LEFT_OUT.length + BURIED_LISTED, BRIEF);
  for (const [x, z] of NEIGHBOUR_BATCHES) assert.ok(![...HOUSES, ...BURIED].some((h) => h.exclude.some((e) => Math.hypot(e.x - x, e.z - z) < e.r)), `the neighbour's batch at ${x}, ${z} taken out`);
  for (const id of STATIONS) assert.ok(!HOUSES.some((h) => h.id === id || (h.also || []).includes(id)));
  for (const [x, z] of STATION_BATCHES) assert.ok(!HOUSES.some((h) => h.exclude.some((e) => Math.hypot(e.x - x, e.z - z) < e.r)), `the station's batch at ${x}, ${z} taken out`);
  // (the one another module builds: named there, not here)
  for (const [id, f] of LEFT_OUT) assert.ok(readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8').includes(`'${id}'`), `${id} in ${f}`);
  for (const id of SHARED) assert.ok(!HOUSES.some((h) => h.id === id || (h.also || []).includes(id) || (h.more || []).some((m) => m.id === id)) && !BURIED.some((b) => b.id === id));
  for (const [id] of LEFT_OUT) assert.ok(!HOUSES.some((h) => h.id === id || (h.also || []).includes(id)));
  for (const [x, z] of LEFTOVERS) assert.ok(HOUSES.some((h) => h.exclude.some((e) => Math.hypot(e.x - x, e.z - z) < 0.2)), `the batch at ${x}, ${z} left`);
  assert.deepEqual(HOUSES.flatMap((h) => h.also || []).sort(), [...ALSO].sort());
  // (each neighbour it holds an OpenStreetMap building near its house)
  for (const h of HOUSES) for (const id of h.also || []) {
    const r = osmRing(id);
    assert.ok(r && r.some(([x, z]) => toOutline(h, x, z) < 6), `${id} by ${h.name}`);
  }
  // (every building a face: a door, a garage's or a barn's)
  // (the chapel's pointed door is js/tschuggen.js's own)
  for (const h of HOUSES) assert.ok((h.doors || []).length > 0 || h.id === CHAPEL.id, `${h.name}: no door`);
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
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.js') && !n.startsWith('tschuggen') && n !== 'davos-geodata.js')) {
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
    assert.ok(st >= 2.6 && st <= 3.35 && h.base < h.floor && Number.isFinite(h.floor), `${h.name}: its storeys`);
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
    // (the Wägerhütta's boards from its low rubble foot, as its photograph shows them)
    if (h.timber) assert.ok(h.timber.from > h.floor + (h.id === 'w311166610' ? 0 : st - 0.01), `${h.name}: boards from the first storey at the lowest`);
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
  // the Flüelapassstrasse and the Flüelamederweg pass the houses
  for (const name of ['Flüelapassstrasse', 'Flüelamederweg']) assert.ok(DAVOS_DATA.roads.some((r) => r.name === name));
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
  // (the winter road's places are the buildings' middles by design, projected onto the pass road: the Gasthaus zum
  // Tschuggen, the Wägerhus, the Wägerhütta; nothing stands on the road)
  const REFERENCES = [[6918, 761], [7588, 1533], [8695, 3059]];
  for (const [x, z] of points) {
    if (REFERENCES.some(([a, b]) => a === x && b === z)) continue;
    assert.ok(!insideQuarter(x, z), `a mission's place at ${x}, ${z} inside the quarter`);
  }
});

test('the inns keep js/shops.js\'s hanging signs, their names painted on their walls beside them', async () => {
  const { SHOPS_DATA } = await import('../js/shops-data.js');
  const near = SHOPS_DATA.filter((q) => HOUSES.some((h) => toOutline(h, q.x, q.z) < 30));
  assert.ok(near.some((q) => q.name === 'Alpenrose') && near.some((q) => q.name === 'Gasthaus zum Tschuggen'));
  const { SHOP_EXCLUSIONS } = await import('../js/shops.js').catch(() => ({ SHOP_EXCLUSIONS: new Set() }));
  for (const q of near) assert.ok(!SHOP_EXCLUSIONS.has(q.osm), `${q.name}'s sign taken away`);
});

test('the chapel: its windows, door and round window within its walls under the roof, the turret over the choir, the steps down to the ground', () => {
  const h = HOUSES.find((q) => q.id === CHAPEL.id);
  assert.ok(h && h.parts.every((p) => p.closed), 'the chapel\'s walls closed (its own windows)');
  // (its named walls on its outline, facing out)
  const near = (p) => h.outline.some(([x, z]) => Math.hypot(x - p[0], z - p[1]) < 0.01);
  for (const k of ['front', 'south', 'north']) {
    const F = wallFrame(...CHAPEL[k]);
    assert.ok(near(CHAPEL[k][0]) && near(CHAPEL[k][1]), k);
    assert.ok(!pointInRing(h.outline, ...onWall(F, F.len / 2, 0.3)) && pointInRing(h.outline, ...onWall(F, F.len / 2, -0.3)), `${k} facing in`);
  }
  // (the front to the road: west-south-west)
  const Ff = wallFrame(...CHAPEL.front), brg = ((Math.atan2(Ff.n[0], -Ff.n[1]) * 180) / Math.PI + 360) % 360;
  assert.ok(brg > 230 && brg < 270, `the front facing ${brg}`);
  const top = (F, s) => partTop(h, h.parts[0], ...onWall(F, s, -0.05));
  const W = CHAPEL.windows;
  for (const k of ['south', 'north']) {
    const F = wallFrame(...CHAPEL[k]);
    for (const at of W.at) {
      const pts = pointedArch(W.half + 0.09, W.sill - 0.09, W.spring).map(([u, y]) => [F.len * at + u, y]);
      for (const [s, y] of pts) {
        assert.ok(s > 0.3 && s < F.len - 0.3, `${k}: a window off its wall`);
        assert.ok(y < top(F, s) - 0.15 && y > CHAPEL.plinth - 0.1, `${k}: a window at ${y.toFixed(2)} over the eaves or in the plinth`);
      }
    }
  }
  const mid = Ff.len / 2;
  for (const [u, y] of pointedArch(CHAPEL.door.half + 0.15, CHAPEL.terrace, CHAPEL.door.spring)) assert.ok(y < top(Ff, mid + u) - 0.3 && Math.abs(u) < mid - 0.5);
  assert.ok(CHAPEL.oculus.y + CHAPEL.oculus.r + 0.1 < top(Ff, mid) - 0.2 && CHAPEL.oculus.y - CHAPEL.oculus.r > CHAPEL.door.spring + 1.2, 'the round window under the gable, over the door');
  // (the arch's outline: its sides straight, its apex in the middle, convex)
  const arch = pointedArch(0.5, 0, 1);
  assert.ok(Math.abs(Math.max(...arch.map((p) => p[1])) - (1 + Math.sqrt(3) * 0.5)) < 1e-9);
  // (the turret on the roof over the choir: its corners over the roof and within the nave's outline, its foot under the roof)
  const T = CHAPEL.turret, tv = [-T.u[1], T.u[0]], R = h.roofs[h.parts[0].roof];
  const ridge = Math.max(...R.tris.flatMap((t) => [t[1], t[4], t[7]]));
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const x = T.x + (T.u[0] * a + tv[0] * b) * T.half, z = T.z + (T.u[1] * a + tv[1] * b) * T.half;
    assert.ok(pointInRing(h.outline, x, z), 'a turret corner off the chapel');
    const y = roofY(R, x, z);
    assert.ok(y !== null && T.foot < y - 0.2 && T.base > y + 0.3, 'the turret\'s foot not in the roof');
  }
  assert.ok(T.base > ridge + 0.5 && T.base < T.belfry && T.belfry < T.gable && T.gable < T.spire && T.spire < T.cross && T.cross < ridge + 12);
  // (east of the nave's middle: over the choir)
  const c = h.outline.reduce(([sx, sz], [x, z]) => [sx + x / h.outline.length, sz + z / h.outline.length], [0, 0]);
  assert.ok((T.x - c[0]) * T.u[0] + (T.z - c[1]) * T.u[1] > 1, 'the turret over the choir');
  // (the steps: out of the outline, each lower, the last on the ground)
  const steps = chapelSteps(groundHeight);
  assert.ok(steps.length >= 3 && steps.length < 20);
  steps.forEach((st, i) => {
    assert.ok(i === 0 || st.top < steps[i - 1].top);
    for (const o of [st.s0 + 0.01, st.s1 - 0.01]) assert.ok(!pointInRing(h.outline, ...onWall(Ff, mid, o)));
    assert.ok(st.top > groundHeight(...onWall(Ff, mid, (st.s0 + st.s1) / 2)) - 0.05, 'a step in the ground');
  });
  assert.ok(steps.at(-1).top - groundHeight(...onWall(Ff, mid, steps.at(-1).s1)) < 0.6, 'the steps end over the ground');
  // (its walls' foot: the terrace's stone up to the door's sill, the grey plinth up to the windows)
  assert.deepEqual(h.bands.map((b) => b[0]), [CHAPEL.terrace, CHAPEL.plinth]);
});

test('the atlas: its cells inside it and apart, every name on the walls a cell of it within its wall', async () => {
  const { ATLAS, ATLAS_SIZE } = await import('../js/tschuggen-data.js');
  const cells = Object.entries(ATLAS);
  for (const [, [x, y, w, h]] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= ATLAS_SIZE[0] && y + h <= ATLAS_SIZE[1]);
  for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
    const [, a] = cells[i], [, b] = cells[j];
    assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1], `${cells[i][0]} over ${cells[j][0]}`);
  }
  assert.ok(ATLAS_SIZE[0] * ATLAS_SIZE[1] <= 1024 * 512);
  for (const h of HOUSES) for (const L of [...(h.letters || []), ...(h.glazing || [])]) {
    const F = wallOut(h, L.on[0], L.on[1]);
    if (L.key) assert.ok(ATLAS[L.key], L.key);
    const s0 = L.s0 ?? L.s - L.w / 2, s1 = L.s1 ?? L.s + L.w / 2;
    assert.ok(s0 > 0 && s1 < F.len, `${h.name}: a name or a window off its wall`);
    for (const s of [s0, s1]) {
      const [x, z] = onWall(F, s, -0.05), p = h.parts.find((q) => solid(q) && pointInRing(q.ring, ...onWall(F, s, -0.2)));
      assert.ok(p && L.y1 < partTop(h, p, x, z) - 0.1, `${h.name}: a name or a window over its wall's top`);
      assert.ok(L.y0 > groundHeight(...onWall(F, s, 0.4)) + 0.3, `${h.name}: a name or a window in the ground`);
    }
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

test('the quarter in Node: the chapel\'s pieces built with its cell, every vertex finite, every normal a unit, at most eight meshes, at most 18,000 triangles, the phone\'s materials plain, no long blind wall, the outlines registered', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  for (const k of Object.keys(SIMPLE_SKINS)) { const f = SIMPLE_SKINS[k]; SIMPLE_SKINS[k] = (...a) => { const m = f(...a); m.userData.simpleSkin = k; return m; }; }
  const { buildTschuggen } = await import('../js/tschuggen.js');
  for (const h of HOUSES) for (const [id, rings] of groundOutlines(h)) assert.deepEqual(SURVEYED_FOOTPRINTS.get(id), rings);
  for (const id of ALSO) assert.ok(SURVEYED_FOOTPRINTS.has(id));
  for (const b of BURIED) assert.deepEqual(SURVEYED_FOOTPRINTS.get(b.id), []);
  for (const simple of [false, true]) {
    const { QUALITY } = await import('../js/quality.js');
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildTschuggen(scene);
    QUALITY.simpleMaterials = was;
    assert.equal(group.userData.terrain, 'absolute');
    const names = group.children.map((m) => m.name.replace('Tschuggen ', '')).sort();
    assert.ok(names.length <= 8 && ['roof', 'trim', 'walls'].every((n) => names.includes(n)) && names.every((n) => ['brown', 'decal', 'glass', 'roof', 'slate', 'tiles', 'trim', 'walls', 'chapel trim', 'chapel glass'].includes(n)), names.join());
    assert.equal(names.includes('decal'), !simple, 'the names\' decal on the desktop only');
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
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > 230 && p.array[i] < 860, `${m.name}: a height of ${p.array[i]}`);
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
    assert.ok(names.includes('chapel trim') && names.includes('chapel glass'), 'the chapel\'s own pieces');
    if (simple) continue;
    // no wall of more than 6 m standing more than 4 m over the ground without a window on it (a door does not count)
    const walls = group.children.find((m) => m.name.endsWith('walls')).geometry;
    const P = walls.attributes.position.array, half = walls.attributes.aHalf.array;
    const open = [];
    for (let t = 0; t < P.length / 9; t++) if (half[t * 3] > 0.5) open.push([(P[t * 9] + P[t * 9 + 3] + P[t * 9 + 6]) / 3, (P[t * 9 + 2] + P[t * 9 + 5] + P[t * 9 + 8]) / 3]);
    // (and the gables' windows and the chapel's: panes of the glass)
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
      assert.ok(open.some(([x, z]) => on(x, z)), `${h.name}: a blind wall at ${onWall(F, F.len / 2, 0).map((v) => v.toFixed(1))} (${F.len.toFixed(1)} m, ${exposed.toFixed(1)} m high)`);
    }
  }
});
