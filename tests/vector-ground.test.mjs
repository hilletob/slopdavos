import assert from 'node:assert/strict';
import test from 'node:test';
import { sampleArc, linePoints, polylineLength, strokePolyline, chunkCoverage, tiledPolygon, cutAtGrid } from '../js/ground-geometry.js';
import { trackLines, trackLength, fifaLines, fibaLines, itfLines, fivbLines, handballLines, frame } from '../tools/sports-templates.mjs';

const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg ?? ''} ${a} vs ${b}`);

test('arcs: chords within the sagitta, a full circle closes', () => {
  const r = 40, s = 0.015, pts = sampleArc(10, -5, r, 0, Math.PI, s);
  for (let i = 2; i < pts.length; i += 2) {
    const mx = (pts[i] + pts[i - 2]) / 2 - 10, mz = (pts[i + 1] + pts[i - 1]) / 2 + 5;
    assert.ok(r - Math.hypot(mx, mz) <= s + 1e-9);
  }
  near(polylineLength(pts), Math.PI * r, 0.05, 'half circle');
  const c = sampleArc(0, 0, 9.15, 0, 2 * Math.PI);
  assert.equal(c[0], c[c.length - 2]); assert.equal(c[1], c[c.length - 1]);
});

test('stroked polylines: a mitred right angle, the road paint attributes', () => {
  const out = { positions: [], paint: [], side: [], color: [] };
  strokePolyline([0, 0, 10, 0, 10, 10], 0.1, [1, 1, 1], out);
  assert.equal(out.positions.length / 3, 12); // two quads
  assert.equal(out.side.length / 2, 12);
  // the corner vertex's offset: the mitre, w/2 · √2
  const corner = [];
  for (let i = 0; i < 12; i++) if (Math.abs(out.positions[3 * i] - 10) < 0.2 && Math.abs(out.positions[3 * i + 2]) < 0.2) corner.push(Math.hypot(out.side[2 * i], out.side[2 * i + 1]));
  assert.ok(corner.length > 0);
  for (const m of corner) near(m, 0.05 * Math.SQRT2, 1e-9, 'mitre');
  near(Math.max(...out.paint.filter((_, i) => i % 3 === 0)), 20, 1e-9, 'metres along');
  // faces up: the first triangle counter-clockwise seen from above (x east, z south: cross product < 0 in x/z)
  const [ax, , az, bx, , bz, cx, , cz] = out.positions;
  assert.ok((bx - ax) * (cz - az) - (bz - az) * (cx - ax) < 0);
  // a closed square: four quads, no end caps
  const sq = { positions: [], paint: [], side: [], color: [] };
  strokePolyline([0, 0, 5, 0, 5, 5, 0, 5, 0, 0], 0.1, [1, 1, 1], sq);
  assert.equal(sq.positions.length / 3, 24);
});

test('coverage: a chunk inside a surface, beside it, half covered, and a hole', () => {
  const ring = [0, 0, 100, 0, 100, 100, 0, 100];
  assert.equal(chunkCoverage([{ ring }], [10, 10, 50, 50]), 1);
  assert.equal(chunkCoverage([{ ring }], [200, 200, 300, 300]), 0);
  near(chunkCoverage([{ ring }], [50, 0, 150, 100]), 0.5, 0.02);
  near(chunkCoverage([{ ring, holes: [[25, 25, 75, 25, 75, 75, 25, 75]] }], [0, 0, 100, 100]), 0.75, 0.02);
});

test('a polygon cut along the terrain\'s triangles: its area and its hole kept, every piece in one of them, few of them', () => {
  const ring = [1.3, 2.1, 43.7, 5.2, 39.9, 31.4, 20.5, 18.2, 6.6, 33.3], hole = [20, 8, 28, 9, 26, 15, 19, 14];
  const area = (r) => { let a = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1]; return Math.abs(a / 2); };
  const pos = tiledPolygon([ring, hole], { minX: 0, minZ: 0, cell: 8, parts: (x) => (x < 16 ? 2 : 1) });
  let sum = 0;
  for (let t = 0; t < pos.length; t += 9) {
    const [ax, , az, bx, , bz, cx, , cz] = pos.slice(t, t + 9), cross = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
    assert.ok(cross < 0, 'facing up');
    sum -= cross / 2;
    // (in one square of its cell, on one side of its diagonal)
    const mx = (ax + bx + cx) / 3, mz = (az + bz + cz) / 3, s = mx < 16 ? 4 : 8, x0 = Math.floor(mx / s) * s, z0 = Math.floor(mz / s) * s, side = Math.sign(mx - x0 - (mz - z0));
    for (const [x, z] of [[ax, az], [bx, bz], [cx, cz]]) assert.ok(x > x0 - 1e-6 && x < x0 + s + 1e-6 && z > z0 - 1e-6 && z < z0 + s + 1e-6 && side * (x - x0 - (z - z0)) > -1e-6);
  }
  near(sum, area(ring) - area(hole), 0.01, 'area');
  assert.ok(pos.length / 9 < 260, `${pos.length / 9} triangles`);
});

test('a line cut where it passes into the next of the terrain\'s triangles, finer where the ground is', () => {
  const grid = { minX: 0, minZ: 0, cell: 8, parts: (x) => (x >= 8 ? 2 : 1) };
  // along z = 1: the diagonal of the first cell at x = 1, its side at 8, then the fine cell's lines and diagonals
  const xs = cutAtGrid([0.5, 1, 15.5, 1], grid).filter((_, i) => i % 2 === 0);
  assert.deepEqual(xs.map((v) => Math.round(v * 100) / 100), [0.5, 1, 8, 9, 12, 13, 15.5]);
  assert.deepEqual(cutAtGrid([2, 1, 5, 1], grid), [2, 1, 5, 1]);
});

test('the track template: lane 1 measures 400 m, the lanes 1.22 m apart', () => {
  const t = { cx: 0, cz: 0, heading: 0.7, L: 84.39, R: 36.5, lanes: 6 };
  near(trackLength(t), 400, 0.02, 'formula');
  const lines = trackLines(t);
  assert.equal(lines.length, 7 * 4 + 1);
  // lane 1 measured 0.30 m out: the same template with R + 0.3, sampled
  const one = trackLines({ ...t, R: t.R + 0.3, lanes: 0 }).slice(0, 4);
  near(one.reduce((s, l) => s + polylineLength(linePoints(l, 0.001)), 0), 400, 0.05, 'sampled');
  // every point of the outermost line 36.5 + 6·1.22 from the centre line's nearest point
  const outer = trackLines(t).slice(24, 28);
  for (const l of outer) {
    const p = linePoints(l);
    for (let i = 0; i < p.length; i += 2) {
      const u = p[i] * Math.sin(0.7) + p[i + 1] * Math.cos(0.7), v = p[i] * Math.cos(0.7) - p[i + 1] * Math.sin(0.7);
      const d = Math.abs(u) <= t.L / 2 ? Math.abs(v) : Math.hypot(Math.abs(u) - t.L / 2, v);
      near(d, 36.5 + 6 * 1.22, 0.02, 'outer lane');
    }
  }
});

test('the court templates: regulation markings inside their rectangles', () => {
  const inside = (rect, lines, pad = 0.2) => {
    for (const l of lines) {
      const p = linePoints(l);
      for (let i = 0; i < p.length; i += 2) {
        const dx = p[i] - rect.cx, dz = p[i + 1] - rect.cz;
        const u = dx * Math.sin(rect.heading) + dz * Math.cos(rect.heading), v = dx * Math.cos(rect.heading) - dz * Math.sin(rect.heading);
        assert.ok(Math.abs(u) <= rect.l / 2 + pad && Math.abs(v) <= rect.w / 2 + pad, `${u.toFixed(2)}, ${v.toFixed(2)} outside ${rect.l} × ${rect.w}`);
      }
    }
  };
  const pitch = { cx: -270, cz: -160, heading: 0.675, l: 105, w: 68 };
  const fifa = fifaLines(pitch);
  inside(pitch, fifa);
  assert.ok(fifa.some((l) => l.arc && Math.abs(l.arc[2] - 9.15) < 1e-9), 'centre circle');
  assert.equal(fifa.filter((l) => l.arc && l.arc[2] === 1).length, 4, 'corner arcs');
  // the penalty area 16.5 deep, 40.32 wide
  const f = frame(pitch), pa = fifa[4].pts, [x0, z0] = f.pt(52.5, -20.16), [x1, z1] = f.pt(36, -20.16);
  near(pa[0], x0, 1e-9); near(pa[1], z0, 1e-9); near(pa[2], x1, 1e-9); near(pa[3], z1, 1e-9);
  inside({ ...pitch, l: 60, w: 40 }, fifaLines({ ...pitch, l: 60, w: 40 }, { junior: true }));
  const court = { cx: 5, cz: 5, heading: 2.2, l: 28, w: 15 };
  const fiba = fibaLines(court);
  inside(court, fiba);
  assert.ok(fiba.some((l) => l.arc && Math.abs(l.arc[2] - 6.75) < 1e-9), 'three-point arc');
  const tennis = { cx: 0, cz: 0, heading: 0, l: 23.77, w: 10.97 };
  const itf = itfLines(tennis);
  inside(tennis, itf);
  assert.ok(itf.some((l) => Math.abs(l.pts[1] - 6.4) < 1e-9 && Math.abs(l.pts[3] - 6.4) < 1e-9), 'service line 6.40 from the net');
  inside({ ...tennis, l: 18, w: 9 }, fivbLines({ ...tennis, l: 18, w: 9 }));
  inside({ ...tennis, l: 40, w: 20 }, handballLines({ ...tennis, l: 40, w: 20 }));
});

// --- The traced data (js/ground-sports-data.js, tools/trace-ground.mjs) ----------------------------------------------
import { GROUND_SPORTS } from '../js/ground-sports-data.js';
import { WORLD_BOUNDS } from '../js/davos-frame.js';
import { orthoLevel, orthoScale } from '../js/ortho-levels.js';

const KINDS = ['tartan-red', 'tartan-blue', 'tartan-green', 'clay', 'turf', 'sand', 'asphalt', 'grass', 'yard', 'pavement', 'island'];

test('the sports grounds: valid surfaces and lines inside their sites, in the map', () => {
  assert.ok(GROUND_SPORTS.sites.length >= 5, `${GROUND_SPORTS.sites.length} sites`);
  const [minX, minZ, maxX, maxZ] = WORLD_BOUNDS;
  const finite = (a) => a.every(Number.isFinite);
  for (const s of GROUND_SPORTS.sites) {
    const [x0, z0, x1, z1] = s.box;
    assert.ok(x0 >= minX && x1 <= maxX && z0 >= minZ && z1 <= maxZ && x0 < x1 && z0 < z1, `${s.id} box`);
    const within = (ring, pad) => { for (let i = 0; i < ring.length; i += 2) assert.ok(ring[i] >= x0 - pad && ring[i] <= x1 + pad && ring[i + 1] >= z0 - pad && ring[i + 1] <= z1 + pad, `${s.id} point outside its box`); };
    for (const f of s.surfaces) {
      assert.ok(KINDS.includes(f.kind), `${s.id} kind ${f.kind}`);
      for (const r of [f.ring, ...(f.holes || [])]) { assert.ok(r.length >= 6 && r.length % 2 === 0 && finite(r), `${s.id} ring`); within(r, 2); }
    }
    for (const l of s.lines) {
      assert.ok(['w', 'y', 'b', 'r'].includes(l.c) && l.w >= 0.04 && l.w <= 0.15, `${s.id} line ${l.c} ${l.w}`);
      if (l.arc) assert.ok(finite(l.arc) && l.arc[2] > 0 && l.arc[3] < l.arc[4], `${s.id} arc`);
      else assert.ok(l.pts.length >= 4 && l.pts.length % 2 === 0 && finite(l.pts), `${s.id} polyline`);
      within(linePoints(l), 40); // (the lines may lie on a natural pitch beside the surfaces that set the box)
    }
  }
});

test('the Sportzentrum Davos Platz: the tartan ring of its six-lane track round the turf, the FIFA pitch in it', () => {
  const s = GROUND_SPORTS.sites.find((x) => x.id === 'sportzentrum');
  assert.ok(s, 'site');
  assert.ok(s.surfaces.some((f) => f.kind === 'tartan-red') && s.surfaces.some((f) => f.kind === 'turf'));
  assert.equal(s.track.lanes, 6);
  // (a short track: lane 1 measures ~395 m, the bends at the regulation 36.5 m)
  const lane1 = trackLength(s.track);
  assert.ok(lane1 > 390 && lane1 < 402, `lane 1 ${lane1.toFixed(1)} m`);
  near(s.track.R, 36.5, 0.5, 'kerb radius');
  assert.ok(s.lines.some((l) => l.arc && Math.abs(l.arc[2] - 9.15) < 0.01), 'centre circle');
  assert.ok(s.courts.some((c) => c.sport === 'football' && c.l > 95 && c.w > 60), 'football pitch');
  assert.ok(s.courts.some((c) => c.sport === 'handball') && s.courts.some((c) => c.sport === 'basketball'), 'the multi-sport court');
});

test('the orthophoto levels: by distance with hysteresis, capped in winter, the vector ground\'s coverage', () => {
  const q = { orthoFullNear: 1200, orthoFullFar: 1600, orthoFullScale: 1, orthoSmall: 1 / 8, orthoWinterLevel: 1, orthoWinterScale: 0.5, orthoSkipCoverage: 2 };
  assert.equal(orthoLevel({ d: 500, level: -1, hires: true }, q), 2);
  assert.equal(orthoLevel({ d: 500, level: -1, hires: false }, q), 1);
  assert.equal(orthoLevel({ d: 1400, level: 1, hires: false }, q), 1);
  assert.equal(orthoLevel({ d: 1400, level: 0, hires: false }, q), 0);
  assert.equal(orthoLevel({ d: 500, level: 2, hires: true, winter: true }, q), 1);
  assert.equal(orthoScale(1, true, q), 0.5);
  assert.equal(orthoScale(1, false, q), 1);
  assert.equal(orthoLevel({ d: 100, level: 1, hires: true, coverage: 1 }, q), 2, 'coverage not used yet');
  assert.equal(orthoLevel({ d: 100, level: 1, hires: true, coverage: 0.97 }, { ...q, orthoSkipCoverage: 0.95 }), 0);
});

import { GROUND_MARKINGS } from '../js/ground-markings-data.js';
import { tracedMarkings, decodeMarkingsCell } from '../js/ground-markings-area.js';

import { readFileSync as readCell, existsSync as cellExists } from 'node:fs';

test('the road paint drawn anew over the town: a file per cell, lines and shapes inside it, the game\'s own markings stepping back there', () => {
  const cells = GROUND_MARKINGS.cells;
  assert.ok(cells.length >= 200, `${cells.length} cells`);
  let strokes = 0, yellow = 0, files = 0, yards = 0, walks = 0, crossings = 0, dashed = 0, bytes = 0;
  for (const c of cells) {
    const url = new URL(`../data/ground-markings/${c.id}.json`, import.meta.url);
    assert.equal(cellExists(url), !c.empty, `${c.id}: its file`);
    if (c.empty) { assert.ok(!c.fill, c.id); continue; }
    bytes += readCell(url, 'utf8').length;
    // (a cell only for the strips round a car park outside the traced town: no paint, the game's own stays)
    if (c.fill) assert.ok(!tracedMarkings((c.box[0] + c.box[2]) / 2, (c.box[1] + c.box[3]) / 2), c.id);
    files++;
    const site = decodeMarkingsCell(c.id, JSON.parse(readCell(url, 'utf8')));
    const [x0, z0, x1, z1] = c.box;
    for (const l of site.lines) {
      assert.ok(['w', 'y'].includes(l.c) && l.w >= 0.08 && (l.w <= 0.7 || l.d) && l.w <= 2 && l.pts.length >= 4, `${c.id} stroke`);
      if (l.d) { assert.ok(l.d[0] > 0 && l.d[1] > 0 && l.d[1] < 1, `${c.id} dashes`); if (l.d[0] === 1) crossings++; else dashed++; }
      let len = 0; for (let i = 2; i < l.pts.length; i += 2) len += Math.hypot(l.pts[i] - l.pts[i - 2], l.pts[i + 1] - l.pts[i - 1]);
      assert.ok(len >= 2.5, `${c.id}: a shred of ${len.toFixed(2)} m`); // (no fragments)
      let x = 0, z = 0; for (let i = 0; i < l.pts.length; i += 2) { x += l.pts[i]; z += l.pts[i + 1]; }
      x /= l.pts.length / 2; z /= l.pts.length / 2;
      assert.ok(x >= x0 - 2 && x < x1 + 2 && z >= z0 - 2 && z < z1 + 2, `${c.id} stroke in its cell`);
      assert.ok(tracedMarkings(Math.min(x1 - 0.01, Math.max(x0, x)), Math.min(z1 - 0.01, Math.max(z0, z))));
      strokes++; if (l.c === 'y') yellow++;
    }
    for (const f of site.fills) assert.ok(f.ring.length >= 6 && f.ring.every(Number.isFinite), `${c.id} fill`);
    for (const f of site.surfaces) { assert.ok(['yard', 'pavement', 'island'].includes(f.kind) && f.ring.length >= 6 && f.ring.every(Number.isFinite), `${c.id} ${f.kind}`); if (f.kind === 'yard') yards++; else walks++; }
  }
  assert.ok(files >= 200 && strokes > 300 && yellow > 150 && yards > 200 && walks > 350, `${files} files, ${strokes} strokes, ${yellow} yellow, ${yards} yards`);
  assert.ok(crossings >= 240 && dashed >= 100, `${crossings / 4} crossings, ${dashed} dashed lines`);
  assert.ok(bytes < 2.5e6, `${bytes} bytes`);
  // the crossings of OSM in the traced cells are all there (js/crosswalks-data.js)
  const lines = new Map(cells.filter((c) => !c.fill && !c.empty).map((c) => [c.id, decodeMarkingsCell(c.id, JSON.parse(readCell(new URL(`../data/ground-markings/${c.id}.json`, import.meta.url), 'utf8'))).lines.filter((l) => l.d?.[0] === 1)]));
  const all = [...lines.values()].flat().map((l) => [(l.pts[0] + l.pts[2]) / 2, (l.pts[1] + l.pts[3]) / 2]);
  for (const w of CROSSWALKS) if (tracedMarkings(w.x, w.z)) assert.ok(all.some(([x, z]) => Math.hypot(x - w.x, z - w.z) < 9), `the crossing at ${w.x}, ${w.z}`);
  assert.ok(!tracedMarkings(-8000, 12000), 'outside the town the rule-based markings stay');
});

import { combRows, layoutLot, overlap, rowBays as baysOfRow } from '../tools/markings-rows.mjs';
import { rowBays, lotRowsOf } from '../js/ground-markings-area.js';
import { CROSSWALKS } from '../js/crosswalks-data.js';
import { PARKING_DATA } from '../js/parking-data.js';
import { BASES } from '../js/homebase.js';

test('bays from the traced paint: a row of separators, the one a car hides put back, equal bays between, none in noise', () => {
  // five separators 2.5 m apart along x, 5 m long along z, the third hidden (a car stands on it), one in two pieces
  const bar = (x, z0, z1) => ({ c: 'y', w: 0.12, pts: [x, z0, x, z1] });
  const rows = combRows([bar(0, 0, 5), bar(2.55, 0, 5), bar(7.5, 0, 2), bar(7.45, 3, 5), bar(10, 0, 5)]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].n, 4);
  assert.equal(rows[0].c, 'y');
  for (const b of baysOfRow(rows[0])) { near(b.w, 2.5, 0.05); near(b.l, 5, 0.1); near(b.z, 2.5, 0.05); }
  // lone bars, or bars in line (dashes), make no row; nor do shreds in every direction
  assert.equal(combRows([bar(0, 0, 5), bar(0, 8, 13)]).length, 0);
  const noise = Array.from({ length: 120 }, (_, i) => { const a = i * 2.399, x = (i * 7.31) % 15, z = (i * 3.77) % 15; return { c: 'y', w: 0.12, pts: [x, z, x + Math.cos(a) * 1.4, z + Math.sin(a) * 1.4] }; });
  assert.equal(combRows(noise).length, 0);
});

test('a car park laid out by rule: rows either side of its aisle, no bay on the aisle or over another', () => {
  const ring = [0, 0, 40, 0, 40, 17, 0, 17];
  const rows = layoutLot(ring, { blocked: (x, z) => Math.abs(z - 8.5) < 3, aisles: [{ pts: [0, 8.5, 40, 8.5], half: 3 }] }), bays = rows.flatMap(baysOfRow);
  assert.ok(bays.length >= 28, `${bays.length} bays`);
  for (const [i, b] of bays.entries()) {
    assert.ok(Math.abs(b.z - 8.5) > 5 && b.x > 1 && b.x < 39);
    assert.ok(Math.cos(b.angle) * (8.5 - b.z) > 0, 'open onto the aisle');
    for (const o of bays.slice(0, i)) assert.ok(!overlap(b, o, 0.1));
  }
});

test('the car parks: rows of equal bays of plausible size, none over another, in OSM\'s lots and the traced ones', () => {
  const lots = GROUND_MARKINGS.cells.flatMap((c) => c.lots || []), all = [];
  assert.ok(lots.length >= 60, `${lots.length} traced lots`);
  const ids = new Set(PARKING_DATA.map((l) => l.id));
  for (const id of Object.keys(GROUND_MARKINGS.lotRows)) assert.ok(ids.has(id), `${id} is a car park of js/parking-data.js`);
  for (const lot of [...lots, ...PARKING_DATA.filter((l) => GROUND_MARKINGS.lotRows[l.id])]) {
    if (lot.kind === 'traced') assert.ok(lot.ring.length === 8 && ['w', 'y'].includes(lot.c), lot.id);
    for (const row of lotRowsOf(lot)) assert.match(row[7], /^[01]+$/);
    for (const b of rowBays(lotRowsOf(lot))) {
      assert.ok(Number.isFinite(b.x + b.z + b.ux + b.uz), lot.id);
      if (lot.kind !== 'space') { assert.ok(b.w >= 2 && b.w <= 3.6 && b.l >= 4 && b.l <= 6.5, `${lot.id}: ${b.w} × ${b.l}`); all.push({ ...b, angle: Math.atan2(b.ux, b.uz), id: lot.id }); }
    }
  }
  assert.ok(all.length > 2500, `${all.length} bays`);
  const grid = new Map();
  for (const b of all) { const k = `${Math.floor(b.x / 10)},${Math.floor(b.z / 10)}`; if (!grid.has(k)) grid.set(k, []); for (const o of grid.get(k)) assert.ok(!overlap(b, o, 0.6), `${b.id} and ${o.id}: two bays at ${b.x.toFixed(1)}, ${b.z.toFixed(1)}`); grid.get(k).push(b); }
  // the cars of the player's homes stand in bays, and no parked car of the town in those (js/homebase.js)
  for (const base of BASES) for (const car of base.cars) {
    const b = all.find((o) => Math.hypot(o.x - car.x, o.z - car.z) < 0.8);
    assert.ok(b && !b.occupied && Math.abs(Math.sin(b.angle - car.heading)) < 0.15, `${base.id}: a free bay at ${car.x}, ${car.z}`);
  }
});

import { BUS_BAY_MARKS, busBaySegments, busBayShift, BUS_BAY_DEPTH } from '../js/bus-bays.js';
import { TRAFFIC_SIGNS } from '../js/traffic-signs-data.js';

test('the bus bays: each at a stop of the map, three carriageway pieces beside its street, the stop moved out 3 m', () => {
  const marks = TRAFFIC_SIGNS.signs.filter((s) => s.mark).map((s) => s.mark);
  for (const m of BUS_BAY_MARKS) assert.ok(marks.some((k) => k.every((v, i) => Math.abs(v - m[i]) < 0.05)), `a stop at ${m}`);
  const segs = busBaySegments();
  assert.equal(segs.length, BUS_BAY_MARKS.length * 3);
  for (const s of segs) assert.ok(s.road.bay && s.len > 5 && s.width > 1.5 && s.width < 4, s.road.id);
  for (const m of BUS_BAY_MARKS) near(Math.hypot(busBayShift(m).x, busBayShift(m).z), BUS_BAY_DEPTH, 1e-9);
  assert.deepEqual(busBayShift([0, 0, 1, 1]), { x: 0, z: 0 });
});

import { streetBaySegments } from '../js/bus-bays.js';
import { baysOnLine, inParkingBay } from '../js/ground-markings-area.js';
import { chains, streetIndex } from '../tools/markings-roads.mjs';
import { swayAt } from '../js/pedestrian-routes.js';

test('the bays beside the streets: off the carriageway and its lanes, their own asphalt beside them, clear of the crossings', () => {
  const lots = GROUND_MARKINGS.cells.flatMap((c) => c.lots || []), kerb = lots.filter((l) => l.kerb), under = streetIndex(chains());
  assert.ok(kerb.length >= 5, `${kerb.length} rows of boxes along the kerbs`);
  const segments = streetBaySegments();
  assert.ok(segments.length >= 20);
  for (const s of segments) assert.ok(s.road.bay && s.len > 0.4 && s.width > 0.9 && s.width < 10 && Math.abs(Math.hypot(s.ux, s.uz) - 1) < 1e-9, s.road.id);
  for (const l of kerb) for (const b of rowBays(lotRowsOf(l))) {
    const on = under(b.x, b.z, 2).filter((o) => o.c.road.kind !== 'service');
    for (const o of on) assert.ok(o.out > 0.9, `${l.id}: a box ${o.out.toFixed(2)} m off ${o.c.name}`); // (its middle: half its 2 m and the kerb)
    // (in the direction of travel: along the street it lies at)
    if (on[0]) assert.ok(Math.abs(on[0].ux * b.ux + on[0].uz * b.uz) > 0.97, l.id);
    assert.ok(segments.some((s) => { const t = (b.x - s.a.x) * s.ux + (b.z - s.a.z) * s.uz; return t > -0.5 && t < s.len + 0.5 && Math.abs((b.x - s.a.x) * s.uz - (b.z - s.a.z) * s.ux) < s.width / 2; }), `${l.id}: asphalt under it`);
    for (const w of CROSSWALKS) assert.ok(Math.hypot(w.x - b.x, w.z - b.z) > 5, `${l.id} by the crossing at ${w.x}, ${w.z}`);
    assert.ok(inParkingBay(b.x, b.z) && baysOnLine(b.x - b.ux * 10, b.z - b.uz * 10, b.ux, b.uz, 20).length > 0);
  }
});

test('walkers swing out round the parking bays on their line and come back to it', () => {
  const around = [{ t0: 10, t1: 20, sway: 2 }];
  assert.equal(swayAt(null, 5), 0);
  assert.equal(swayAt(around, 0), 0);
  assert.equal(swayAt(around, 15), 2);
  assert.ok(swayAt(around, 9) > 0.5 && swayAt(around, 9) < 2 && swayAt(around, 23) === 0);
});

import { kerbRows } from '../tools/markings-kerbs.mjs';

test('boxes along a kerb read from the paint: a row with a separator hidden, a single one with four sides, no lone line', () => {
  const c = { pts: [0, 0, 80, 0], cum: [0, 80], len: 80, half: [3], bridge: [false], ways: new Set(), road: {} };
  // (the street along x, its right side towards +z: the boxes from 3 to 4.9 m off its middle)
  const line = (x, z, at, from, to) => Math.abs(z - at) < 0.08 && x > from && x < to;
  const paint = (x, z) => (line(x, z, 3.05, 10, 40) || ([10, 16, 28, 34, 40].some((q) => Math.abs(x - q) < 0.08) && z > 3 && z < 4.9) ||
    line(x, z, 3.05, 55, 60.5) || line(x, z, 4.85, 55, 60.5) || ([55, 60.5].some((q) => Math.abs(x - q) < 0.08) && z > 3 && z < 4.9) || line(x, z, -3, 5, 60) ? 1 : 0);
  const rows = kerbRows([c], paint).filter((r) => r.kind === 'along').sort((a, b) => a.s0 - b.s0);
  assert.equal(rows.length, 2);
  assert.ok(rows.every((r) => r.side === 1 && r.colour === 'w'));
  assert.equal(rows[0].n, 5); near(rows[0].step, 6, 0.1); near(rows[0].s0, 10, 0.2);
  assert.equal(rows[1].n, 1); near(rows[1].step, 5.5, 0.15);
});
