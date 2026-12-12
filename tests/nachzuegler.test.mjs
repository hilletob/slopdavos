import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import {
  HALL, HOUSES, VIEWS, groundOutlines, hallPosts, hallRoof, hallSoffit, hallWalls, insideQuarter, outlineRings, onWall, outwardRing, partTop, pointInRing,
  ringArea2, roofEdges, roofY, solid, storeyOf, wallFrame, wallOut, winOf
} from '../js/nachzuegler-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { groundHeight } from '../js/terrain.js';

const osmRing = (id) => {
  const b = DAVOS_DATA.buildings.find((q) => q.id === id);
  if (!b) return null;
  const r = [];
  for (let i = 0; i < b.ring.length; i += 2) r.push([b.ring[i], b.ring[i + 1]]);
  return r;
};
const IDS = ['w117012238', 'w118240481', 'w127034460'];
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
// the outer walls of a house: its solid parts' walls whose outside is no other part of it
const outerWalls = (h) => h.parts.filter(solid).flatMap((p) => {
  const R = outwardRing(p.ring);
  return R.map((a, i) => Object.assign(wallFrame(a, R[(i + 1) % R.length]), { part: p }))
    .filter((F) => F.len > 0.05 && !HOUSES.some((g) => g.parts.some((q) => q !== p && pointInRing(q.ring, ...onWall(F, F.len / 2, 0.3)))));
});
const box = (rings) => {
  const xs = rings.flat().map((p) => p[0]), zs = rings.flat().map((p) => p[1]);
  return [Math.min(...xs) - 40, Math.max(...xs) + 40, Math.min(...zs) - 40, Math.max(...zs) + 40];
};

test('the three houses and the HCD training hall, each excluding its surveyed batches, none excluded twice', () => {
  assert.deepEqual(HOUSES.map((h) => h.id).sort(), [...IDS].sort());
  assert.equal(HALL.id, 'w37221743');
  const all = [...HOUSES.flatMap((h) => h.exclude), ...HALL.exclude];
  assert.equal(all.length, 7);
  for (const e of all) assert.ok(e.r === 3 && Number.isFinite(e.x) && Number.isFinite(e.z));
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) assert.ok(Math.hypot(all[i].x - all[j].x, all[i].z - all[j].z) > 0.15, 'two exclusions on one batch');
  for (const h of HOUSES) {
    // each batch's centre within its house
    for (const e of h.exclude) assert.ok(inOutline(h, e.x, e.z) || toOutline(h, e.x, e.z) < 2, `${h.name}: a batch outside it`);
    // its outline over OpenStreetMap's footprint (some of a 1 m grid in both)
    const own = osmRing(h.id);
    assert.ok(own, `${h.id} in OpenStreetMap`);
    const xs = own.map((p) => p[0]), zs = own.map((p) => p[1]);
    let both = 0;
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 1) for (let z = Math.min(...zs); z < Math.max(...zs); z += 1) if (pointInRing(own, x, z) && inOutline(h, x, z)) both++;
    assert.ok(both >= 10, `${h.id}: its outline away from OSM's`);
  }
  // the training hall's batch within its walls, its roof over OpenStreetMap's footprint
  assert.ok(pointInRing(HALL.ground, HALL.exclude[0].x, HALL.exclude[0].z));
  for (const [x, z] of osmRing(HALL.id)) assert.ok(toRing(HALL.roof, x, z) < 2.5 || pointInRing(HALL.roof, x, z), `the training hall's footprint at ${x}, ${z} off its roof`);
});

test('no other module excludes the same batches', () => {
  const dir = new URL('../js/', import.meta.url);
  const mine = [...HOUSES.flatMap((h) => h.exclude), ...HALL.exclude];
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.js') && !n.startsWith('nachzuegler') && n !== 'davos-geodata.js')) {
    const text = readFileSync(new URL(f, dir), 'utf8');
    for (const m of text.matchAll(/\{\s*x:\s*(-?[\d.]+),\s*z:\s*(-?[\d.]+),\s*r:\s*([\d.]+)\s*\}/g)) {
      const [x, z, r] = [+m[1], +m[2], +m[3]];
      for (const e of mine) assert.ok(Math.hypot(e.x - x, e.z - z) > Math.max(r, e.r), `${f} excludes ${e.x}, ${e.z} too`);
    }
    // (and none registers the same OpenStreetMap ids' outlines)
    for (const id of [...IDS, HALL.id]) assert.ok(!new RegExp(`['"]${id}['"]`).test(text) || f === 'facade-hints-data.js' || f === 'names-data.js', `${f} names ${id}`);
  }
});

test('the outlines: of some size, simple, the walls facing out, every part within its house\'s', () => {
  for (const h of HOUSES) {
    const cross = (p, q, r, s) => {
      const d = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      return d(p, q, r) * d(p, q, s) < -1e-9 && d(r, s, p) * d(r, s, q) < -1e-9;
    };
    for (const ring of [...outlineRings(h), ...h.parts.map((p) => p.ring)]) {
      const n = ring.length;
      assert.ok(n >= 3 && Math.abs(ringArea2(ring)) / 2 > 2, `${h.name}: an outline of some size`);
      for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue;
        assert.ok(!cross(ring[i], ring[(i + 1) % n], ring[j], ring[(j + 1) % n]), `${h.name}: a ring crossing itself`);
      }
    }
    // (a step 0.1 m in from every wall of a part at the ground lies in the outline: the player's walls hold it)
    for (const p of h.parts) {
      const R = outwardRing(p.ring);
      for (let i = 0; i < R.length; i++) {
        const F = wallFrame(R[i], R[(i + 1) % R.length]);
        if (F.len < 1) continue;
        assert.ok(inOutline(h, ...onWall(F, F.len / 2, -0.1)), `${h.name}: a part's wall outside the outline at ${onWall(F, F.len / 2, 0).map((v) => v.toFixed(1))}`);
      }
    }
    // a metre out of every outer wall of 2 m or more: outside the outline (the parts do not overlap: the outline's area is
    // theirs together)
    for (const F of outerWalls(h)) if (F.len >= 2) assert.ok(!inOutline(h, ...onWall(F, F.len / 2, 1)), `${h.name}: a wall facing in at ${onWall(F, F.len / 2, 0).map((v) => v.toFixed(1))}`);
    const sum = h.parts.reduce((a, p) => a + Math.abs(ringArea2(p.ring)) / 2, 0), area = Math.abs(ringArea2(h.outline)) / 2;
    assert.ok(Math.abs(sum - area) < 0.03 * area, `${h.name}: the parts ${sum.toFixed(1)} m² against the outline's ${area.toFixed(1)}`);
  }
  // the features' walls face out of their house, and the features stay on them
  for (const h of HOUSES) for (const f of [...(h.balconies || []), ...(h.doors || []), ...(h.letters || [])]) {
    const F = wallOut(h, f.on[0], f.on[1]);
    const out = onWall(F, f.s ?? (f.s0 + f.s1) / 2, 0.5), lowest = f.floors ? Math.min(...f.floors) : -Infinity;
    assert.ok(!h.parts.some((p) => solid(p) && pointInRing(p.ring, ...out) && partTop(h, p, ...out) > lowest - 0.3), `${h.name}: a balcony or door facing in`);
    assert.ok(f.s0 === undefined || (f.s0 >= 0 && f.s1 <= F.len + 1e-6 && f.s1 > f.s0), `${h.name}: a balcony off its wall`);
    assert.ok(f.s === undefined || (f.s - f.w / 2 > 0 && f.s + f.w / 2 < F.len), `${h.name}: a door or a name off its wall`);
  }
});

test('the roofs: the survey\'s triangles facing up, over their parts\' walls; the walls\' tops under them', () => {
  for (const h of HOUSES) for (const R of h.roofs) {
    assert.ok(R.tris.length > 0 && ['roof', 'brown'].includes(R.skin));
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
    for (const s of [Math.min(0.3, F.len / 2), F.len / 2]) {
      const [x, z] = onWall(F, s, -0.05);
      const t = partTop(h, p, x, z);
      assert.ok(Number.isFinite(t) && t > h.base + 1.5 && t < h.base + 25, `${h.name}: a wall's top of ${t}`);
      if (p.roof !== undefined && F.len > 1) assert.ok(roofY(h.roofs[p.roof], ...onWall(F, F.len / 2, -0.05)) !== null, `${h.name}: a wall at ${x.toFixed(1)}, ${z.toFixed(1)} under none of its roof`);
    }
  }
});

test('the floors add up: the storeys between the ground and the eaves, the register\'s count on the low side, the balconies on storeys\' feet', () => {
  // (the register's storeys: Sonnenborn four, Larix two over the lane (four down the slope), Mattawaldstrasse 4 three)
  const register = { w117012238: 4, w118240481: 4, w127034460: 3 };
  for (const h of HOUSES) {
    const st = storeyOf(h), W = winOf(h);
    assert.ok(st >= 2.6 && st <= 3.35 && h.base < h.floor && Number.isFinite(h.floor), `${h.name}: its storeys`);
    // (the ground floor's foot on the lowest ground along its walls)
    const R = outwardRing(h.outline);
    const g = Math.min(...R.flatMap((a, i) => { const F = wallFrame(a, R[(i + 1) % R.length]); return [0, 0.25, 0.5, 0.75, 1].map((f) => groundHeight(...onWall(F, F.len * f, 0.3))); }));
    assert.ok(Math.abs(h.floor - g) < 1.5, `${h.name}: its floor ${h.floor} off the ground ${g.toFixed(2)}`);
    // (the storeys whose windows fit under the highest wall's top along the eaves)
    let eaves = -Infinity;
    for (const F of outerWalls(h)) for (let s = 0.3; s < F.len - 0.2; s += 0.5) eaves = Math.max(eaves, Math.min(partTop(h, F.part, ...onWall(F, s, -0.05)), 1e9));
    let n = 0;
    for (let y = h.floor; y + W.hi + 0.2 <= eaves; y += st) n++;
    assert.ok(n >= register[h.id], `${h.name}: ${n} storeys under its walls' tops`);
    for (const Bl of h.balconies || []) for (const y of Bl.floors) {
      const k = (y - h.floor) / st;
      assert.ok(Math.abs(k - Math.round(k)) < 0.01 && k > 0.99, `${h.name}: a balcony at ${y} off the storeys`);
      const F = wallOut(h, Bl.on[0], Bl.on[1]);
      for (const s of [Bl.s0, (Bl.s0 + Bl.s1) / 2, Bl.s1]) {
        const [x, z] = onWall(F, s, -0.05);
        const top = Math.max(...h.parts.filter(solid).map((p) => (pointInRing(p.ring, ...onWall(F, s, -0.2)) ? partTop(h, p, x, z) : -Infinity)));
        assert.ok(y + 1.0 < top, `${h.name}: a balcony at ${y} over its wall's top ${top}`);
        assert.ok(groundHeight(...onWall(F, s, Bl.depth / 2)) < y - 0.5, `${h.name}: a balcony at ${y} in the ground`);
      }
    }
    if (h.timber) assert.ok(h.timber.from > h.floor + st - 0.01, `${h.name}: boards from the first storey at the lowest`);
    // the name: between two storeys' windows, over the ground
    for (const Lt of h.letters || []) {
      const fv = ((Lt.y0 - h.floor) % st + st) % st, fu = ((Lt.y1 - h.floor) % st + st) % st;
      assert.ok(fv > W.hi && (fu < W.lo - 0.1 || fu > fv) && Lt.y1 - Lt.y0 < W.lo + st - W.hi, `${h.name}: its name over a window`);
      assert.ok(Lt.y0 > groundHeight(...onWall(wallOut(h, Lt.on[0], Lt.on[1]), Lt.s, 0.5)) + 2, `${h.name}: its name in the snow`);
    }
  }
});

test('the HCD training hall: its walls facing out, the canopy over the track, the posts outside the walls under the roof', () => {
  const area = Math.abs(ringArea2(HALL.ground)) / 2;
  assert.ok(area > 2600 && area < 3200, `${area} m²`);
  for (const [x, z] of HALL.ground) assert.ok(pointInRing(HALL.roof, x, z) && toRing(HALL.roof, x, z) > 0.8 && toRing(HALL.roof, x, z) < 2, 'the overhang');
  const walls = hallWalls();
  assert.equal(walls.length, 4);
  assert.equal(HALL.vees.length, 4);
  for (const [i, F] of walls.entries()) {
    // (a step out of a wall leaves the outline, a step in stays in it)
    assert.ok(!pointInRing(HALL.ground, ...onWall(F, F.len / 2, 0.5)) && pointInRing(HALL.ground, ...onWall(F, F.len / 2, -0.5)), `wall ${i} facing in`);
    // (the zig-zag's V's 5–8 m wide)
    assert.ok(F.len / HALL.vees[i] > 5 && F.len / HALL.vees[i] < 8, `wall ${i}: V's of ${(F.len / HALL.vees[i]).toFixed(1)} m`);
  }
  // the long walls 0 and 2, the short 1 and 3; the canopy's wall faces the running track, the emblem's the hard court
  assert.ok(walls[0].len > 60 && walls[2].len > 60 && walls[1].len < 50 && walls[3].len < 50);
  const facing = (F, x, z) => { const dx = x - F.a[0], dz = z - F.a[1], L = Math.hypot(dx, dz); return (dx * F.n[0] + dz * F.n[1]) / L; };
  const track = DAVOS_DATA.parks.find((p) => p.id === 'w1304525522'), court = DAVOS_DATA.parks.find((p) => p.id === 'w262580839');
  const mid = (r) => [r.ring.filter((v, i) => i % 2 === 0).reduce((a, v) => a + v, 0) / (r.ring.length / 2), r.ring.filter((v, i) => i % 2 === 1).reduce((a, v) => a + v, 0) / (r.ring.length / 2)];
  const toTrack = walls.map((F) => facing(F, ...mid(track)));
  assert.equal(toTrack.indexOf(Math.max(...toTrack)), HALL.canopy.wall, 'the canopy on the wall to the track');
  const toCourt = walls.map((F) => facing(F, ...mid(court)));
  assert.equal(toCourt.indexOf(Math.max(...toCourt)), HALL.emblem.wall, 'the emblem on the wall to the hard court');
  // the roof with the canopy holds the survey's roof and reaches over the posts
  const RR = hallRoof();
  for (const [x, z] of HALL.roof) assert.ok(pointInRing(RR, x, z) || toRing(RR, x, z) < 0.01);
  const posts = hallPosts();
  assert.equal(posts.length, HALL.vees[HALL.canopy.wall] + 1);
  for (const [x, z] of posts) {
    assert.ok(!pointInRing(HALL.ground, x, z) && toRing(HALL.ground, x, z) > HALL.canopy.post / 2 + 2, `a post at ${x.toFixed(1)}, ${z.toFixed(1)} against the wall`);
    assert.ok(pointInRing(RR, x, z) && toRing(RR, x, z) > HALL.canopy.post / 2, `a post at ${x.toFixed(1)}, ${z.toFixed(1)} off the roof`);
    assert.ok(hallSoffit() - groundHeight(x, z) > 9, 'the clearance under the canopy');
  }
  // the roof at the survey's height, a tall single storey over the ground; the deck and the doors on their walls
  for (const [x, z] of HALL.ground) assert.ok(HALL.top - groundHeight(x, z) > 10 && HALL.top - groundHeight(x, z) < 15);
  for (const D of HALL.deck) assert.ok(D.wall >= 0 && D.wall < 4 && (D.wall !== HALL.canopy.wall || D.depth < HALL.canopy.depth - HALL.canopy.post));
  for (const [wi, s] of HALL.doors) assert.ok(s - HALL.door.w / 2 > 0.45 && s + HALL.door.w / 2 < walls[wi].len - 0.45, `a door off wall ${wi}`);
  const E = HALL.emblem;
  assert.ok(E.s - E.r > 0 && E.s + E.r < walls[E.wall].len && hallSoffit() - E.below - E.r > groundHeight(...onWall(walls[E.wall], E.s, 0.5)) + 4);
});

test('the streets, the lanes, the neighbours: nothing of the houses, the hall or the canopy\'s posts on them', () => {
  const mine = new Set([...IDS, HALL.id]);
  const spots = [...HOUSES.map((h) => outlineRings(h)), [HALL.ground]];
  for (const rings of spots) {
    const [x0, x1, z0, z1] = box(rings);
    const others = DAVOS_DATA.buildings.filter((b) => !mine.has(b.id)).map((b) => osmRing(b.id))
      .filter((r) => r.some(([x, z]) => x > x0 && x < x1 && z > z0 && z < z1));
    // (a step 1.5 m into a house's outline, and every post, is in none of OpenStreetMap's other buildings)
    const probes = [...(rings === spots[spots.length - 1] ? hallPosts() : []), ...rings.flatMap((ring) => {
      const R = outwardRing(ring);
      return R.map((a, i) => wallFrame(a, R[(i + 1) % R.length])).filter((F) => F.len >= 1.5).map((F) => onWall(F, F.len / 2, -1.5));
    })];
    for (const [x, z] of probes) for (const o of others) assert.ok(!pointInRing(o, x, z), `${x.toFixed(1)}, ${z.toFixed(1)} inside a neighbour`);
    // the roads' and paths' lanes clear of the houses and the posts (every 0.5 m along each, its half width out)
    const roads = DAVOS_DATA.roads.filter((r) => r.pts.some((v, i) => i % 2 === 0 && v > x0 && v < x1 && r.pts[i + 1] > z0 && r.pts[i + 1] < z1));
    for (const r of roads) for (let i = 0; i + 3 < r.pts.length; i += 2) {
      const [ax, az, bx, bz] = r.pts.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az), half = (r.width || 2) / 2;
      for (let s = 0; s <= L; s += 0.5) for (const o of [-half, 0, half]) {
        const x = ax + ((bx - ax) * s) / L - ((bz - az) / L) * o, z = az + ((bz - az) * s) / L + ((bx - ax) / L) * o;
        // (a post a metre and more off every lane's edge; a house's walls off its middle, its edge within 0.3 m at most)
        assert.ok(!hallPosts().some(([px, pz]) => Math.hypot(px - x, pz - z) < 1), `${r.name || r.kind} at ${x.toFixed(1)}, ${z.toFixed(1)} on a post`);
        const depth = Math.max(0, ...rings.filter((q) => pointInRing(q, x, z)).map((q) => toRing(q, x, z)));
        assert.ok(depth <= (o === 0 ? 0 : 0.3), `${r.name || r.kind} at ${x.toFixed(1)}, ${z.toFixed(1)} ${depth.toFixed(2)} m inside a house`);
      }
    }
  }
});

test('the railways\' tracks in the open stay clear: every outline, every part and every post 2.2 m and more from its middle', () => {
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
  for (const ring of [...HOUSES.flatMap((h) => [...outlineRings(h), ...h.parts.map((p) => p.ring)]), hallRoof()]) {
    for (let i = 0; i < ring.length; i++) {
      const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length], L = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s <= L; s += 0.25) {
        const x = ax + ((bx - ax) * s) / (L || 1), z = az + ((bz - az) * s) / (L || 1);
        assert.ok(toTrack(x, z) >= 2.2, `${x.toFixed(1)}, ${z.toFixed(1)}: ${toTrack(x, z).toFixed(2)} m from the track`);
      }
    }
    for (const r of tracks) for (let i = 0; i < r.pts.length; i += 2) assert.ok(!pointInRing(ring, r.pts[i], r.pts[i + 1]), 'a house or the roof over the track');
  }
});

test('the missions\' doors and starts stay outside the houses and the hall and off the canopy\'s posts', async () => {
  const dir = new URL('../js/', import.meta.url);
  const points = [];
  const walk = (v, depth) => {
    if (!v || typeof v !== 'object' || depth > 5) return;
    if (typeof v.x === 'number' && typeof v.z === 'number' && !(typeof v.s === 'number' && typeof v.side === 'number')) points.push([v.x, v.z]);
    for (const k of Object.keys(v)) walk(v[k], depth + 1);
  };
  for (const f of readdirSync(dir).filter((n) => /^missions-data-.*\.js$/.test(n))) {
    let mod;
    try { mod = await import(new URL(f, dir)); } catch { continue; }
    for (const k of Object.keys(mod)) if (typeof mod[k] === 'object') walk(mod[k], 0);
  }
  assert.ok(points.length > 20, 'the missions\' places read');
  for (const [x, z] of points) assert.ok(!insideQuarter(x, z), `a mission's place at ${x}, ${z} inside a house or the hall or on a post`);
  // (and every house's doors reachable: the ground before them clear of the other houses)
  for (const h of HOUSES) for (const Dr of h.doors || []) {
    const p = onWall(wallOut(h, Dr.on[0], Dr.on[1]), Dr.s, 1.2);
    assert.ok(!insideQuarter(...p), `${h.name}: its door blocked`);
  }
  // (the Eisbahn's hard court, where the curling is played, outside the hall and its roof)
  const { EISBAHN } = await import('../js/landmark-buildings-data.js');
  for (const [x, z] of EISBAHN.court) assert.ok(!pointInRing(hallRoof(), x, z), 'the hard court under the hall');
});

test('the camera spots are finite, over the ground and outside the houses', () => {
  assert.ok(Object.keys(VIEWS).length >= 8);
  for (const v of Object.values(VIEWS)) {
    assert.equal(v.length, 6);
    assert.ok(v.every(Number.isFinite));
    assert.ok(v[1] > groundHeight(v[0], v[2]) + 0.5, 'a camera over the ground');
    assert.ok(!insideQuarter(v[0], v[2]), 'a camera inside a house');
  }
});

test('the module in Node: every vertex finite, every normal a unit, at most nine meshes, at most 10,000 triangles, the phone\'s materials plain, no long blind wall, the outlines registered, the canopy posts\' colliders', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { LANDMARK_SOURCE_EXCLUSIONS, SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  for (const k of Object.keys(SIMPLE_SKINS)) { const f = SIMPLE_SKINS[k]; SIMPLE_SKINS[k] = (...a) => { const m = f(...a); m.userData.simpleSkin = k; return m; }; }
  const { buildNachzuegler, ATLAS } = await import('../js/nachzuegler.js');
  for (const h of HOUSES) for (const [id, rings] of groundOutlines(h)) assert.deepEqual(SURVEYED_FOOTPRINTS.get(id), rings);
  // (the training hall's walls on its outline at the ground: the player bumps into them)
  assert.ok(!LANDMARK_SOURCE_EXCLUSIONS.has(HALL.id));
  assert.deepEqual(SURVEYED_FOOTPRINTS.get(HALL.id), [HALL.ground]);
  // (the atlas' cells inside it, not overlapping)
  const cells = Object.values(ATLAS);
  for (const [x, y, w, h] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= 512 && y + h <= 384);
  for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
    const [a, b] = [cells[i], cells[j]];
    assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1], 'two atlas cells overlapping');
  }
  assert.ok(ATLAS.hcd, 'the emblem in the atlas');
  for (const h of HOUSES) for (const Lt of h.letters || []) assert.ok(ATLAS[Lt.key], Lt.key);
  for (const simple of [false, true]) {
    const { QUALITY } = await import('../js/quality.js');
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildNachzuegler(scene);
    QUALITY.simpleMaterials = was;
    assert.equal(group.userData.terrain, 'absolute');
    const names = group.children.map((m) => m.name.replace('Nachzuegler ', '')).sort();
    assert.ok(names.length <= 9 && names.every((n) => ['brown', 'decal', 'glass', 'poly', 'pv', 'roof', 'sheet', 'trim', 'walls'].includes(n)), names.join());
    assert.ok(names.includes('poly') && names.includes('pv'), 'the hall\'s walls and its PV');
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
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > -30 && p.array[i] < 100, `${m.name}: a height of ${p.array[i]}`);
    }
    assert.ok(tris <= 10000, `${tris} triangles`);
    // (the houses' and the hall's walls stand on the registered outlines: colliders for the canopy's posts only, at world
    // heights)
    assert.equal(colliders.length, hallPosts().length);
    for (const c of colliders) {
      assert.ok([c.minX, c.maxX, c.minZ, c.maxZ, c.baseY, c.minY, c.maxY].every(Number.isFinite) && c.minY < c.maxY && c.baseY === c.minY);
      assert.ok(c.minY < groundHeight(c.obb.cx, c.obb.cz) && c.maxY > groundHeight(c.obb.cx, c.obb.cz) + 9);
      assert.ok(!pointInRing(HALL.ground, c.minX, c.minZ) && !pointInRing(HALL.ground, c.maxX, c.maxZ), 'a post\'s collider in the hall');
      assert.ok(hallPosts().some(([x, z]) => Math.hypot(x - c.obb.cx, z - c.obb.cz) < 0.01), 'a collider off the posts');
    }
    if (simple) continue;
    // no wall of more than 6 m standing more than 4 m over the ground without a window on it (a door does not count)
    const walls = group.children.find((m) => m.name.endsWith('walls')).geometry;
    const P = walls.attributes.position.array, half = walls.attributes.aHalf.array;
    const open = [];
    for (let t = 0; t < P.length / 9; t++) if (half[t * 3] > 0.5) open.push([(P[t * 9] + P[t * 9 + 3] + P[t * 9 + 6]) / 3, (P[t * 9 + 2] + P[t * 9 + 5] + P[t * 9 + 8]) / 3]);
    for (const h of HOUSES) for (const F of outerWalls(h)) {
      if (F.len <= 6) continue;
      let exposed = -Infinity;
      for (let s = 0.5; s < F.len; s += 0.5) exposed = Math.max(exposed, partTop(h, F.part, ...onWall(F, s, -0.05)) - groundHeight(...onWall(F, s, 0.5)));
      if (exposed <= 4) continue;
      const on = (x, z) => { const dx = x - F.a[0], dz = z - F.a[1], s = dx * F.u[0] + dz * F.u[1]; return Math.abs(dx * F.n[0] + dz * F.n[1]) < 0.05 && s > 0 && s < F.len; };
      assert.ok(open.some(([x, z]) => on(x, z)), `${h.name}: a blind wall at ${onWall(F, F.len / 2, 0).map((v) => v.toFixed(1))} (${F.len.toFixed(1)} m, ${exposed.toFixed(1)} m high)`);
    }
    // the per-module budget in the log
    console.log(`nachzuegler: ${tris} triangles, ${group.children.length} meshes`);
  }
});
