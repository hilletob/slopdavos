import assert from 'node:assert/strict';
import test from 'node:test';
import { LEVEL_CROSSINGS } from '../js/level-crossings-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { buildLine, routePoint } from '../js/rhb-route.js';
import { crossingFrame, crossingTracks } from '../js/level-crossings.js';

test('the level crossings lie on the RhB line, with a road direction across it', () => {
  const list = LEVEL_CROSSINGS.crossings;
  assert.ok(list.length >= 10, `${list.length} crossings`);
  const line = buildLine(DAVOS_DATA.railways, DAVOS_DATA.stations, DAVOS_DATA.meta.bounds);
  for (const c of list) {
    const p = routePoint(line.south, c.south, {});
    assert.ok(Math.hypot(p.x - c.x, p.z - c.z) < 1, `${c.id} on the southbound route`);
    assert.ok(c.north >= 0 && c.north <= line.north.len + 1, `${c.id} on the northbound route`);
    const q = routePoint(line.north, c.north, {});
    assert.ok(Math.hypot(q.x - c.x, q.z - c.z) < 6, `${c.id}: northbound over the same crossing, on its own track at a loop`);
    assert.ok(Math.abs(Math.hypot(c.dx, c.dz) - 1) < 0.01, `${c.id} road direction`);
    // Roads cross the track, they don't run along it
    assert.ok(Math.abs(c.dx * c.rdx + c.dz * c.rdz) < 0.9, `${c.id} crosses the track`);
  }
  // The main road crossings of Davos Dorf are protected
  const named = Object.fromEntries(list.map((c) => [c.road, c]));
  for (const road of ['Flüelastrasse', 'Dischmastrasse', 'Sandstrasse']) {
    assert.ok(named[road], road);
    assert.notEqual(named[road].barrier, 'no', `${road} has barriers`);
  }
});

test('the barrier line of a crossing runs along the track, also where the road crosses obliquely', () => {
  const list = LEVEL_CROSSINGS.crossings;
  // The Flüelastrasse in Davos Dorf crosses at about 42 degrees
  const flueela = list.find((c) => c.road === 'Flüelastrasse');
  assert.ok(Math.abs(flueela.dx * flueela.rdx + flueela.dz * flueela.rdz) > 0.5, 'Flüelastrasse crosses obliquely');
  for (const c of list) {
    const { at, sin, cos } = crossingFrame(c);
    assert.ok(Number.isFinite(sin) && Number.isFinite(cos) && sin > 0 && sin <= 1, `${c.id} angle`);
    const half = c.width / 2;
    for (const d of [-3.4, 3.4]) {
      // Both posts of one side (left and right of the road) lie on a line parallel to the rails
      const a = at(d, -(half + 0.7)), b = at(d, half + 0.7), L = Math.hypot(b.x - a.x, b.z - a.z);
      if (sin > 0.35 + 1e-9) assert.ok(Math.abs(((b.x - a.x) * c.rdx + (b.z - a.z) * c.rdz) / L) > 0.999, `${c.id} barrier line along the track`);
      // … at the given distance (square) from the track, and the given distance (square) from the road's centre line
      const p = at(d, half);
      const fromTrack = (p.x - c.x) * -c.rdz + (p.z - c.z) * c.rdx, fromRoad = (p.x - c.x) * -c.dz + (p.z - c.z) * c.dx;
      if (sin > 0.35 + 1e-9) assert.ok(Math.abs(Math.abs(fromTrack) - 3.4) < 0.02, `${c.id} distance from the track`);
      assert.ok(Math.abs(fromRoad - half) < 0.02, `${c.id} at the right edge of the road`);
      // … and the side d > 0 is the side the road heads to (on its centre line)
      const m = at(d, 0);
      assert.ok(((m.x - c.x) * c.dx + (m.z - c.z) * c.dz) * d > 0, `${c.id} side`);
    }
  }
});

test('a crossing over parallel tracks covers them all, its posts outside the outermost', () => {
  const list = LEVEL_CROSSINGS.crossings;
  const ways = DAVOS_DATA.railways.filter((w) => w.kind === 'narrow_gauge' && !w.tunnel);
  // The distance from a point to the nearest rail centre line
  const fromRails = (p) => {
    let best = Infinity;
    for (const w of ways) for (let i = 0; i + 3 < w.pts.length; i += 2) {
      const ax = w.pts[i], az = w.pts[i + 1], ex = w.pts[i + 2] - ax, ez = w.pts[i + 3] - az;
      const t = Math.max(0, Math.min(1, ((p.x - ax) * ex + (p.z - az) * ez) / (ex * ex + ez * ez || 1)));
      best = Math.min(best, Math.hypot(ax + ex * t - p.x, az + ez * t - p.z));
    }
    return best;
  };
  // Mühlestrasse in Davos Dorf: the main track and a siding about 4.3 m from it, on the side the road comes from
  const muehle = list.find((c) => c.road === 'Mühlestrasse');
  const span = crossingTracks(muehle);
  assert.ok(span.lo < -4 && span.lo > -5 && Math.abs(span.hi) < 0.1, `Mühlestrasse spans ${span.lo}…${span.hi}`);
  for (const c of list) {
    const { lo, hi } = crossingTracks(c);
    assert.ok(lo <= 0 && hi >= 0 && hi - lo < 12, `${c.id} span`);
    // The posts stand clear of every track (none between two tracks of a crossing)
    const f = crossingFrame(c), half = c.width / 2;
    for (const side of [-1, 1]) for (const across of [half + 0.7, -(half + 0.7)]) {
      const p = f.at((side < 0 ? lo : hi) + side * 3.4, across);
      assert.ok(fromRails(p) > 1.5, `${c.id} post clear of the rails (${fromRails(p).toFixed(2)} m)`);
    }
  }
});

// --- What stands there and how it moves ------------------------------------------------------------------------------------------
import { crossingKind, crossingSidewalks, crossingSigns, crossingSites, crossingTrackList, offTheRails, onCrossingRails, trackAt } from '../js/level-crossing-sites.js';
import { crossingGeometry, createBoom, layoutCrossing, trainHolds } from '../js/level-crossings.js';
import { TRAFFIC_SIGNS } from '../js/traffic-signs-data.js';

test('every crossing: a signal each way; the booms shut the whole road; within its triangles', () => {
  let index = 0;
  crossingSites().forEach((c, i) => {
    const kind = crossingKind(c), L = layoutCrossing(c, i, kind), f = crossingFrame(c);
    for (const d of L.drives) d.index = ++index;
    assert.ok(L.signals.length >= 2, `${c.id}: ${L.signals.length} signals`);
    for (const s of [-1, 1]) assert.ok(L.signals.some((q) => f.of(q.x, q.z).d * s > 1.5), `${c.id}: a signal on side ${s}`);
    if (kind.barrier) {
      assert.ok(kind.lights && !kind.saltire, `${c.id}: lamps, no cross, with booms`);
      const walk = crossingSidewalks(c), half = c.width / 2;
      for (const s of [-1, 1]) {
        // What of the road (with its sidewalks) the booms of this side leave open
        const spans = L.drives.filter((d) => d.side === s).map((d) => { const a = f.of(d.x, d.z).l, b = f.of(d.x + Math.cos(d.yaw) * d.len, d.z - Math.sin(d.yaw) * d.len).l; return [Math.min(a, b), Math.max(a, b)]; }).sort((p, q) => p[0] - q[0]);
        if (kind.barrier === 'half') { assert.equal(spans.length, 1); continue; }
        assert.ok(spans[0][0] < -half - walk.left && spans.at(-1)[1] > half + walk.right - 0.3, `${c.id} side ${s}: ${JSON.stringify(spans)}`);
        for (let k = 1; k < spans.length; k++) assert.ok(spans[k][0] - spans[k - 1][1] < 0.5, `${c.id} side ${s}: gap between the booms`);
      }
    } else assert.ok(kind.saltire && !L.drives.length, `${c.id}: a saltire, no booms`);
    const near = crossingGeometry([L], true), far = crossingGeometry([L], false);
    assert.ok(near.triangles <= 4000, `${c.id}: ${near.triangles} triangles near by`);
    assert.ok(far.triangles <= 200, `${c.id}: ${far.triangles} triangles far off`);
    assert.ok(near.geometry.attributes.position.array.every(Number.isFinite), `${c.id}: finite`);
  });
  assert.ok(index < 255, 'the booms\' numbers fit a byte');
});

test('the mats follow every track of a crossing, and no kerb runs over them', () => {
  for (const c of crossingSites()) for (const track of crossingTrackList(c)) for (const l of [-c.width / 2, 0, c.width / 2]) {
    const p = trackAt(c, track, l);
    assert.ok(p, `${c.id}: the track at ${l} m`);
    assert.ok(Math.abs(crossingFrame(c).of(p.x, p.z).l - l) < 0.05, `${c.id}: on the line ${l}`);
  }
  const c = crossingSites().find((q) => q.road === 'Dischmastrasse'), { at } = crossingFrame(c), a = at(-10, c.width / 2), b = at(10, c.width / 2);
  assert.ok(onCrossingRails(at(0, 2).x, at(0, 2).z) && !onCrossingRails(at(3, 2).x, at(3, 2).z));
  const runs = offTheRails(a, b, [0, 1]);
  assert.equal(runs.length, 2);
  assert.ok(Math.abs((runs[1][0] - runs[0][1]) * 20 - 3.5) < 0.1, `the kerb leaves ${JSON.stringify(runs)}`);
  assert.deepEqual(offTheRails({ x: 0, z: 0 }, { x: 5, z: 5 }, [0.2, 0.9]), [[0.2, 0.9]]);
});

test('a boom comes down smoothly, settles, waits over a vehicle, swings aside when run into and mends', () => {
  const b = createBoom({ x: 0, z: 0, yaw: 0, len: 5 }), run = (s, held = false) => { for (let t = 0; t < s; t += 0.05) b.step(0.05, held); };
  assert.ok(b.angle > 1.4);
  b.target = 1; run(3); const mid = b.angle; assert.ok(mid > 0.4 && mid < 1.2);
  run(2, true); assert.ok(Math.abs(b.angle - mid) < 1e-9, 'it waits');
  run(12); assert.ok(b.angle === 0, 'down, and at rest again');
  assert.ok(b.touches(3, 0.5, 0, 0.9, 2.2) && !b.touches(3, 4, 0, 0.9, 2.2) && !b.touches(8, 0, 0, 0.9, 2.2));
  b.knock(1, 10); run(3); assert.ok(b.swing > 0.8 && b.swing < 1.8, `swung ${b.swing}`);
  assert.ok(!b.touches(3, 0.5, 0, 0.9, 2.2), 'out of the way');
  b.target = 0; run(60); assert.equal(b.swing, 0); assert.ok(b.angle > 1.4);
});

test('a train shuts the crossing well ahead, one at the platform only as it leaves, and lets it open behind it', () => {
  const c = { south: 1000, north: 500 }, t = (o) => ({ off: 0, dir: 'south', s: 700, speed: 16, dwell: 0, block: 1, ...o });
  assert.ok(trainHolds(c, t()) && !trainHolds(c, t({ s: 400 })) && trainHolds(c, t({ s: 1050 })) && !trainHolds(c, t({ s: 1090 })));
  assert.ok(!trainHolds(c, t({ s: 950, speed: 0, dwell: 30 })) && trainHolds(c, t({ s: 950, speed: 0, dwell: 10 })), 'at the platform');
  assert.ok(!trainHolds(c, t({ s: 950, speed: 0, dwell: 1, block: -1 })), 'waiting for the other train');
  assert.ok(!trainHolds(c, t({ s: 800, nextStop: 950 })) && trainHolds(c, t({ s: 800, nextStop: 1200 })), 'it stops before the crossing first');
  assert.ok(!trainHolds(c, t({ s: 550, speed: 16 })) && trainHolds(c, t({ s: 550, speed: 16 }), true), 'the second train keeps it shut');
  assert.ok(!trainHolds(c, t({ off: 5 })) && trainHolds(c, t({ s: 960, manual: true, speed: 0 })) && !trainHolds(c, t({ s: 960, manual: true, speed: 0, idle: 40 })));
});

test('the signs ahead stand beside their road, facing the traffic to the crossing, clear of the other posts', () => {
  const signs = crossingSigns(TRAFFIC_SIGNS.signs);
  assert.ok(signs.length >= 12 && signs.length < 40, `${signs.length}`);
  for (const s of signs) {
    const c = crossingSites().filter((q) => !q.foot && q.road === s.road).map((q) => ({ q, d: Math.hypot(q.x - s.x, q.z - s.z) })).sort((a, b) => a.d - b.d)[0];
    assert.ok(c.d < 260, `${s.t}: ${c.d} m`);
    if (c.d < 60 && !s.t.startsWith('beacon')) assert.ok(Math.sin(s.yaw) * (s.x - c.q.x) + Math.cos(s.yaw) * (s.z - c.q.z) > 0, `${s.road}: read on the way to the rails`);
    assert.ok(TRAFFIC_SIGNS.signs.every((o) => Math.hypot(o.x - s.x, o.z - s.z) >= 1.5));
  }
  assert.ok(['beacon1', 'beacon2', 'beacon3'].every((k) => signs.some((s) => s.plates.includes(k))));
});
