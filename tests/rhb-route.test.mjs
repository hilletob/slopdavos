import test from 'node:test';
import assert from 'node:assert/strict';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { buildLine, carOnRoute, project, routePoint } from '../js/rhb-route.js';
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
  [3635, 1377, 1285].forEach((m, i) => assert.ok(Math.abs(legs[i] - m) < 6, `${stops[i + 1].name}: ${legs[i]} m`));
  assert.deepEqual(rhbTimetable(stops).map((s) => s.arrive), [315, 495, 670]);
});
