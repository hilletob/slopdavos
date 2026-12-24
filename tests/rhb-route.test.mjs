import test from 'node:test';
import assert from 'node:assert/strict';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { buildLine, carOnRoute, project, routePoint, nextStop } from '../js/rhb-route.js';
import { WEF, WEF_STATION, stationOpen } from '../js/homebase.js';
import { CAR_GAP, CONSIST, UNIT_LENGTH } from '../js/rhb-model.js';
import { RHB_DRIVE, rhbTimetable } from '../js/missions-data-fun.js';

const line = buildLine(DAVOS_DATA.railways, DAVOS_DATA.stations, DAVOS_DATA.meta.bounds);
const ways = DAVOS_DATA.railways.filter((r) => r.kind === 'narrow_gauge');
const DEG = 180 / Math.PI, STEP = 0.25;
const between = (a, b) => Math.acos(Math.min(1, a.dx * b.dx + a.dz * b.dz)) * DEG;

// How far (x, z) lies from the nearest drawn rails (js/trams.js: the ways' straight pieces)
function offRails(x, z) {
  let best = Infinity;
  for (const { pts } of ways) for (let i = 0; i + 3 < pts.length; i += 2) {
    const ax = pts[i], az = pts[i + 1], ex = pts[i + 2] - ax, ez = pts[i + 3] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)));
    best = Math.min(best, Math.hypot(ax + ex * t - x, az + ez * t - z));
  }
  return best;
}

test('both routes are continuous in place and direction, walked in small steps, and never turn back', () => {
  for (const dir of ['south', 'north']) {
    const r = line[dir];
    let last = { ...routePoint(r, 0) };
    for (let s = STEP; s <= r.len; s += STEP) {
      const p = { ...routePoint(r, s) }, moved = Math.hypot(p.x - last.x, p.z - last.z);
      assert.ok(Math.abs(moved - STEP) < 0.002, `${dir} ${s}: ${moved.toFixed(3)} m in a step of ${STEP}`);
      assert.ok(between(p, last) < 1, `${dir} ${s}: turns by ${between(p, last).toFixed(1)} degrees in a step`);
      const along = { dx: (p.x - last.x) / moved, dz: (p.z - last.z) / moved };
      assert.ok(between(p, along) < 2, `${dir} ${s}: heads where it goes`);
      last = p;
    }
  }
});

test('the train stays on the drawn rails', () => {
  for (const dir of ['south', 'north']) {
    // (a siding's last metre is drawn up to 0.35 m beside the track it joins)
    for (let s = 0; s <= line[dir].len; s += 3) { const p = routePoint(line[dir], s), d = offRails(p.x, p.z); assert.ok(d < 0.32, `${dir} ${s}: ${d.toFixed(2)} m off the rails`); }
  }
});

test('the cars keep their distance everywhere, over the turnouts too', () => {
  for (const dir of ['south', 'north']) {
    const r = line[dir];
    for (let s = UNIT_LENGTH; s <= r.len; s += 1) {
      let offset = 0, end = null;
      for (const car of CONSIST[dir]) {
        const c = carOnRoute(r, s - offset, car), half = car.len / 2, sin = Math.sin(c.yaw) * half, cos = Math.cos(c.yaw) * half;
        if (end) { const gap = Math.hypot(end.x - c.x - sin, end.z - c.z - cos); assert.ok(Math.abs(gap - CAR_GAP) < 0.22, `${dir} ${s}, ${car.type}: a gap of ${gap.toFixed(2)} m`); }
        end = { x: c.x - sin, z: c.z - cos };
        offset += car.len + CAR_GAP;
      }
    }
  }
});

test('the two directions part and meet at the loops only, each stop on its own track there', () => {
  // (stretches of the northbound route more than half a metre from the southbound one)
  const apart = [];
  let from = null;
  for (let s = 0; s <= line.north.len; s += 2) {
    const p = routePoint(line.north, s), off = project(line.south, p.x, p.z).d > 0.5;
    if (off && from === null) from = s;
    if (!off && from !== null) { apart.push([from, s]); from = null; }
  }
  const loops = line.stations.filter((s) => s.loop);
  assert.equal(apart.length, loops.length);
  for (const st of loops) assert.ok(apart.some(([a, b]) => st.north > a && st.north < b && b - a > UNIT_LENGTH), `${st.name}: a unit fits in the loop`);
  for (const st of line.stations.filter((s) => !s.loop)) assert.ok(!apart.some(([a, b]) => st.north > a && st.north < b), st.name);
});

test('the RhB driver\'s run: the distances and the timetable from Wolfgang to Platz', () => {
  const stops = [RHB_DRIVE.from, ...RHB_DRIVE.stops].map((name) => ({ name, s: line.stations.find((s) => s.name === name).south }));
  const legs = stops.slice(1).map((s, i) => Math.round(s.s - stops[i].s));
  [3635, 2662].forEach((m, i) => assert.ok(Math.abs(legs[i] - m) < 6, `${stops[i + 1].name}: ${legs[i]} m`));
  assert.deepEqual(rhbTimetable(stops).map((s) => s.arrive), [315, 600]);
});

test('trains call at Kongress/Eisstadion during the WEF only; which it is, each train decides as it leaves the stop before', () => {
  assert.ok(line.stations.some((s) => s.name === WEF_STATION), 'it stays in the line');
  for (const dir of ['south', 'north']) {
    const stops = line.stations.map((s) => ({ name: s.name, s: s[dir] })).sort((a, b) => a.s - b.s), k = stops.findIndex((s) => s.name === WEF_STATION);
    let total = 0; // (game minutes)
    const open = (name) => stationOpen(name, total), begins = WEF.day * 1440, ends = (WEF.day + WEF.days) * 1440;
    const leaving = (i) => ({ dir, s: stops[i].s, served: stops[i].s });
    total = begins + 600;
    assert.equal(nextStop(leaving(k - 1), stops, open), stops[k], 'during the WEF');
    assert.equal(nextStop(leaving(k), stops, open), stops[k + 1]);
    total = 600;
    assert.equal(nextStop(leaving(k - 1), stops, open), stops[k + 1], 'the rest of the year: past it');
    // off a minute before the midnight the WEF begins: past it still; the next train stops
    total = begins - 1;
    const t = leaving(k - 1);
    assert.equal(nextStop(t, stops, open), stops[k + 1]);
    total = begins + 1; t.s += 300;
    assert.equal(nextStop(t, stops, open), stops[k + 1], 'under way it does not change its mind');
    assert.equal(nextStop(leaving(k - 1), stops, open), stops[k]);
    // off a minute before it ends: it stops there and leaves again
    total = ends - 1;
    const late = leaving(k - 1);
    assert.equal(nextStop(late, stops, open), stops[k]);
    total = ends + 5; late.s = stops[k].s - 0.3;
    assert.equal(nextStop(late, stops, open), stops[k]);
    late.served = stops[k].s;
    assert.equal(nextStop(late, stops, open), stops[k + 1]);
    assert.equal(nextStop(leaving(stops.length - 1), stops, open), null, 'after the last one: off the map');
  }
});
