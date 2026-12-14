import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import {
  BURIED, HOUSES, VIEWS, groundOutlines, insideQuarter, outlineRings, onWall, outwardRing, partTop, pointInRing, ringArea2, roofEdges, roofY, solid, storeyOf, wallFrame, wallOut
} from '/Users/tobiastschopp/Sites/privateProjekte/davos/js/spinerstrasse-data.js';
import { DAVOS_DATA } from '/Users/tobiastschopp/Sites/privateProjekte/davos/js/davos-geodata.js';
import { groundHeight } from '/Users/tobiastschopp/Sites/privateProjekte/davos/js/terrain.js';

const osmRing = (id) => {
  const b = DAVOS_DATA.buildings.find((q) => q.id === id);
  if (!b) return null;
  const r = [];
  for (let i = 0; i < b.ring.length; i += 2) r.push([b.ring[i], b.ring[i + 1]]);
  return r;
};
// (the round's buildings, gh-b … gh-zp, built here as houses; gh-a, the Rinerhorn gondola's valley station, is
// js/bergbahnen.js's and stays the streamed hall)
const LISTED = ['w331003043', 'w331003001', 'w331003042', 'w331003003', 'w796866081', 'w331003005', 'w331003004', 'w331003021',
  'w796866080', 'w331003006', 'w331003020', 'w331003019', 'w331003036', 'w123368206', 'w331003023', 'w123368205',
  'w331003018', 'w331003022', 'w1531319155', 'w331003024', 'w331003035', 'w331003007', 'w331003025', 'w331003008',
  'w331003017', 'w331003009', 'w331003016', 'w123368315', 'w331003010', 'w1531319151', 'w142932516', 'w123368317',
  'w123368314', 'w1531319152', 'w331003015', 'w331003012', 'w123368316', 'w331003026', 'w331003032', 'w331003031',
  'w331003014'];
// (the buildings OpenStreetMap has that stood as blank boxes in no list: the shed by Bordstrasse 2.2, the shed by
// Rinerhornstrasse 2)
const NO_LIST = ['w331003002', 'w1531319157'];
const IDS = [...LISTED, ...NO_LIST];
// (the round's building another module keeps: the gondola's valley station, w116881264)
const STATION = 'w116881264';
// (the cellars and garages the survey has under or at the ground, in no list)
const BURIED_IDS = ['w1531319147', 'w1531360698', 'w331003033'];
// (the neighbours OpenStreetMap draws apart that a house's batch holds, in no list: the lean-to by the shed at Bordstrasse
// 2.2, the porch of Spinerstrasse 6, the lean-to of Spinerstrasse 5.2, the shed by Wissigenbodenstrasse 1)
const ALSO = ['w1531360679', 'w1531319154', 'w1531319153', 'w1531319148'];
// (the round's forty-two, gh-a … gh-zp)
const BRIEF = 42;
// (the buildings OpenStreetMap lacks, built as houses of their own: the shed west of Haus Minsch)
const NO_OSM = 1;
// (the streamed batches round the houses without a house of the round's list, which would stand as blank boxes: the
// sheds by Bordstrasse 2.2, west of Haus Minsch and by Rinerhornstrasse 2, the silo at Spinerstrasse 10.1, built; the slabs
// at the ground north of Spinerstrasse 13.1, in the yard of the Restaurant Spina, at Rinerhornstrasse 1 and by
// Wissigenbodenstrasse 2.1, taken out)
const LEFTOVERS = [[-3415.8, 6177.8], [-3270.2, 6017.9], [-3160, 5791.9], [-3249.5, 6202.6], [-3232.2, 6178.8], [-3233.4, 6185.1],
  [-3220.5, 6065.1], [-3196.9, 5897.5], [-3299.9, 6484.1]];
// (the batches here that hold another quarter's building: the one north of the Walserhof holds gi-a's w1531319150, and
// the Rinerhorn station's two, js/bergbahnen.js's: left alone)
// (the ground ring of that batch north of the Walserhof, as the survey has it)
const GI_A_RING = [[-3131.67, 6062.91], [-3131.41, 6061.02], [-3132.29, 6060.9], [-3130.61, 6053.42], [-3140.28, 6051.25], [-3142.5, 6061.98]];
const NOT_MINE = [[-3136.4, 6059.3], [-3576.7, 5688.2], [-3562.6, 5687.1]];
// (the other quarters of the round built at the same time, ga… gi: none of their buildings here)
const OTHER_QUARTERS = ['ga', 'gb', 'gc', 'gd', 'ge', 'gf', 'gi'];
const SHARED = [];
const LEFT_OUT = [];
const HALLS = [];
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

test('the quarter: its forty-two buildings, each excluding its surveyed batches, none excluded twice', () => {
  assert.deepEqual(HOUSES.filter((h) => h.id).map((h) => h.id).sort(), [...IDS].sort());
  assert.equal(HOUSES.filter((h) => !h.id).length, NO_OSM);
  assert.deepEqual(BURIED.map((b) => b.id).sort(), [...BURIED_IDS].sort());
  assert.equal(LISTED.length + 1, BRIEF);
  assert.ok(!IDS.includes(STATION) && !ALSO.includes(STATION));
  for (const [x, z] of NOT_MINE) assert.ok(![...HOUSES, ...BURIED].some((h) => h.exclude.some((e) => Math.hypot(e.x - x, e.z - z) < e.r)), `the batch at ${x}, ${z} excluded`);
  // (the one another module builds: named there, not here)
  for (const [id, f] of LEFT_OUT) assert.ok(readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8').includes(`'${id}'`), `${id} in ${f}`);
  for (const id of SHARED) assert.ok(!HOUSES.some((h) => h.id === id || (h.also || []).includes(id)) && !BURIED.some((b) => b.id === id));
  for (const [id] of LEFT_OUT) assert.ok(!HOUSES.some((h) => h.id === id || (h.also || []).includes(id)));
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
  const dir = new URL('/Users/tobiastschopp/Sites/privateProjekte/davos/js/', import.meta.url);
  const mine = [...HOUSES, ...BURIED].flatMap((h) => h.exclude);
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.js') && !n.startsWith('spinerstrasse') && n !== 'davos-geodata.js')) {
    const text = readFileSync(new URL(f, dir), 'utf8');
    for (const m of text.matchAll(/\{\s*x:\s*(-?[\d.]+),\s*z:\s*(-?[\d.]+),\s*r:\s*([\d.]+)\s*\}/g)) {
      const [x, z, r] = [+m[1], +m[2], +m[3]];
      for (const e of mine) assert.ok(Math.hypot(e.x - x, e.z - z) > r, `${f} excludes ${e.x}, ${e.z} too`);
    }
  }
});

test('no other module builds these buildings, and none of the other quarters\' buildings is here', () => {
  const dir = new URL('/Users/tobiastschopp/Sites/privateProjekte/davos/js/', import.meta.url);
  const mine = [...IDS, ...ALSO];
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.js') && !n.startsWith('spinerstrasse') && !['davos-geodata.js', 'names-data.js'].includes(n))) {
    const text = readFileSync(new URL(f, dir), 'utf8');
    for (const id of mine) assert.ok(!text.includes(`'${id}'`), `${id} named in ${f} too`);
  }
  // (the round's lists of the neighbouring quarters, where the scratchpad still holds them)
  for (const q of OTHER_QUARTERS) {
    let list;
    try { list = readFileSync(`/private/tmp/claude-501/s/215480026951/scratchpad/st-${q}.txt`, 'utf8'); } catch { continue; }
    const theirs = new Set(list.split('\n')[0].trim().split(/\s+/).map((s) => s.split(':')[1]));
    for (const id of mine) assert.ok(!theirs.has(id), `${id} in the quarter ${q}'s list`);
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
        // (a pitched part's walls under its house's roofs, the eaves over them: a wall of the farm buildings at Islen stands
        // under its barn's roof, which the survey's west roof leaves out)
        // (the Walserhof's north wall stands under the higher roof of the building north of it, gi-a's w1531319150, whose
        // batch's walls stand on the same line: the neighbouring quarter rebuilds it)
        if (toRing(GI_A_RING, ...onWall(F, F.len / 2, 0)) < 0.3) continue;
        if (p.roof !== undefined && F.len > 1) assert.ok(h.roofs.some((R) => roofY(R, ...onWall(F, F.len / 2, -0.05)) !== null), `${h.name}: a wall at ${x.toFixed(1)}, ${z.toFixed(1)} under none of its roofs`);
      }
    }
  }
});

test('the floors add up: the storeys between the ground and the eaves, the balconies on storeys\' feet, under the walls\' tops', () => {
  for (const h of HOUSES) {
    const st = storeyOf(h);
    assert.ok(st >= 2.6 && st <= (HALLS.includes(h.id) ? 5.7 : 3.35) && h.base < h.floor && Number.isFinite(h.floor), `${h.name}: its storeys`);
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
      // (its middle and a metre each side: OpenStreetMap draws the lanes wider than they are where they pass a house)
      // (the service road west of Wissigenbodenstrasse 3: swissTLM3D has it a metre further west than OpenStreetMap, its middle
      // 2.2 m off the house's corner; its middle and half a metre each side here)
      const [ax, az, bx, bz] = r.pts.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az), half = r.id === 'w123367984' ? 0.5 : Math.min(1, (r.width || 2) / 2);
      for (let s = 0; s <= L; s += 0.5) for (const o of [-half, 0, half]) {
        const x = ax + ((bx - ax) * s) / L - ((bz - az) / L) * o, z = az + ((bz - az) * s) / L + ((bx - ax) / L) * o;
        const inside = inOutline(h, x, z) || h.parts.some((p) => solid(p) && pointInRing(p.ring, x, z));
        assert.ok(!inside, `${r.name || r.kind} at ${x.toFixed(1)}, ${z.toFixed(1)} inside ${h.name}`);
      }
    }
  }
  // the Spinerstrasse, the Bordstrasse, the Rinerhornstrasse, the Wissigenbodenstrasse, the Gadenstättliweg and the
  // Chännjeweg pass the houses
  for (const name of ['Spinerstrasse', 'Bordstrasse', 'Rinerhornstrasse', 'Wissigenbodenstrasse', 'Gadenstättliweg', 'Chännjeweg']) assert.ok(DAVOS_DATA.roads.some((r) => r.name === name));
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
  const { BERGBAHNEN } = await import('/Users/tobiastschopp/Sites/privateProjekte/davos/js/bergbahnen-data.js');
  const ends = BERGBAHNEN.ropeways.flatMap((r) => [r.supports[0], r.supports.at(-1)]);
  assert.ok(ends.length > 10);
  for (const s of ends) for (const h of HOUSES) assert.ok(!inOutline(h, s.x, s.z) && toOutline(h, s.x, s.z) > 2, `a lift's end at ${s.x}, ${s.z} in ${h.name}`);
});

test('the missions\' doors and starts near the quarter stay outside it', async () => {
  const dir = new URL('/Users/tobiastschopp/Sites/privateProjekte/davos/js/', import.meta.url);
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

test('the camera spots are finite and look at the houses', () => {
  assert.ok(Object.keys(VIEWS).length >= 4);
  for (const v of Object.values(VIEWS)) {
    assert.equal(v.length, 6);
    assert.ok(v.every(Number.isFinite));
    assert.ok(v[1] > groundHeight(v[0], v[2]) + 0.5, 'a camera over the ground');
  }
});

test('the quarter in Node: every vertex finite, every normal a unit, at most eight meshes, at most 18,000 triangles, the phone\'s materials plain, no long blind wall, the outlines registered', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { SURVEYED_FOOTPRINTS } = await import('/Users/tobiastschopp/Sites/privateProjekte/davos/js/landmarks.js');
  const { SIMPLE_SKINS } = await import('/Users/tobiastschopp/Sites/privateProjekte/davos/js/landmark-buildings.js');
  for (const k of Object.keys(SIMPLE_SKINS)) { const f = SIMPLE_SKINS[k]; SIMPLE_SKINS[k] = (...a) => { const m = f(...a); m.userData.simpleSkin = k; return m; }; }
  const { buildSpinerstrasse } = await import('/Users/tobiastschopp/Sites/privateProjekte/davos/js/spinerstrasse.js');
  for (const h of HOUSES) for (const [id, rings] of groundOutlines(h)) assert.deepEqual(SURVEYED_FOOTPRINTS.get(id), rings);
  for (const id of ALSO) assert.ok(SURVEYED_FOOTPRINTS.has(id));
  for (const b of BURIED) assert.deepEqual(SURVEYED_FOOTPRINTS.get(b.id), []);
  for (const simple of [false, true]) {
    const { QUALITY } = await import('/Users/tobiastschopp/Sites/privateProjekte/davos/js/quality.js');
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildSpinerstrasse(scene);
    QUALITY.simpleMaterials = was;
    assert.equal(group.userData.terrain, 'absolute');
    const names = group.children.map((m) => m.name.replace('Spinerstrasse ', '')).sort();
    assert.ok(names.length <= 8 && ['roof', 'trim', 'walls'].every((n) => names.includes(n)) && names.every((n) => ['brown', 'decal', 'glass', 'roof', 'slate', 'tiles', 'trim', 'walls'].includes(n)), names.join());
    // (the Restaurant Spina's board: a decal on the desktop only)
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
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > -170 && p.array[i] < 140, `${m.name}: a height of ${p.array[i]}`);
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
    const G = group.children.find((m) => m.name.endsWith('glass'))?.geometry.attributes.position.array || [];
    for (let t = 0; t < G.length / 9; t++) open.push([(G[t * 9] + G[t * 9 + 3] + G[t * 9 + 6]) / 3, (G[t * 9 + 2] + G[t * 9 + 5] + G[t * 9 + 8]) / 3]);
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
      // (the churchyard wall and the silo are closed walls, no house's)
      if (F.part.closed) continue;
      assert.ok(open.some(([x, z]) => on(x, z)), `${h.name}: a blind wall at ${onWall(F, F.len / 2, 0).map((v) => v.toFixed(1))} (${F.len.toFixed(1)} m, ${exposed.toFixed(1)} m high)`);
    }
  }
});

test('the Restaurant Spina: its glazed dining room and its board on the valley side, the board in the atlas and over the ground', async () => {
  const { ATLAS, ATLAS_SIZE } = await import('/Users/tobiastschopp/Sites/privateProjekte/davos/js/spinerstrasse-data.js');
  const inn = HOUSES.find((h) => h.id === 'w142932516');
  // (the generic sign js/shops-data.js hangs on it left out: the inn's own board instead)
  const { SHOP_EXCLUSIONS } = await import('/Users/tobiastschopp/Sites/privateProjekte/davos/js/shops.js');
  const { SHOPS_DATA } = await import('/Users/tobiastschopp/Sites/privateProjekte/davos/js/shops-data.js');
  const { SPINA_SHOP } = await import('/Users/tobiastschopp/Sites/privateProjekte/davos/js/spinerstrasse.js');
  const shop = SHOPS_DATA.find((q) => q.osm === SPINA_SHOP);
  assert.ok(shop && shop.name === 'Restaurant Spina' && outlineRings(inn).some((r) => pointInRing(r, shop.x, shop.z)) && SHOP_EXCLUSIONS.has(SPINA_SHOP));
  assert.ok(inn && inn.glazing.length === 2 && inn.letters.length === 1);
  const [cx, cy, cw, ch] = ATLAS.spina;
  assert.ok(cx >= 0 && cy >= 0 && cx + cw <= ATLAS_SIZE[0] && cy + ch <= ATLAS_SIZE[1]);
  for (const f of [...inn.glazing, ...inn.letters]) {
    const F = wallOut(inn, f.on[0], f.on[1]);
    // (the valley's side: the ground falls away to the west, before this wall)
    const m = onWall(F, F.len / 2, 0), o = onWall(F, F.len / 2, 3);
    assert.ok(groundHeight(...o) < groundHeight(...m) + 0.3 && F.n[0] < -0.9, 'on the west wall');
    const s0 = f.s0 ?? f.s - f.w / 2, s1 = f.s1 ?? f.s + f.w / 2;
    assert.ok(s0 > 0 && s1 < F.len);
    for (const s of [s0, s1]) assert.ok(groundHeight(...onWall(F, s, 0.3)) < f.y0 - 0.5 && partTop(inn, inn.parts[0], ...onWall(F, s, -0.05)) > f.y1 + 1);
    // (the board's proportions those of its cell, no pane under the door)
    if (f.key) assert.ok(Math.abs(f.w / (f.y1 - f.y0) - cw / ch) < 0.05);
    for (const Dr of inn.doors || []) if (f.s0 !== undefined) assert.ok(Dr.s + Dr.w / 2 < f.s0 || Dr.s - Dr.w / 2 > f.s1);
  }
});

test('the Rinerhorn gondola\'s valley station: js/bergbahnen.js\'s, its footprint and batches clear of the quarter', async () => {
  const { BERGBAHNEN } = await import('/Users/tobiastschopp/Sites/privateProjekte/davos/js/bergbahnen-data.js');
  const riner = BERGBAHNEN.ropeways.find((r) => r.name === 'Rinerhornbahn'), s = riner.supports[0];
  assert.ok(pointInRing(osmRing(STATION), s.x, s.z));
  for (const h of HOUSES) for (const r of outlineRings(h)) assert.ok(!r.some(([x, z]) => pointInRing(osmRing(STATION), x, z)) && toOutline(h, s.x, s.z) > 30);
});
