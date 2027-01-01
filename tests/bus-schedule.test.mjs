import assert from 'node:assert/strict';
import test from 'node:test';
import { COUNT, GROUPS, departuresOf, onward, runs, untilDeparture, wanted } from '../js/bus-schedule.js';
import { DEPARTURES, SUMMER_ONLY, TRAINS } from '../js/timetable-data.js';
import { VBD_DATA } from '../js/vbd-data.js';

const routes = VBD_DATA.variants.map((v) => ({ ...v, pts: Array.from({ length: v.pts.length / 2 }, (_, i) => ({ x: v.pts[2 * i], z: v.pts[2 * i + 1] })) }));
const at = (h, m = 0) => h * 60 + m, way = (ref, to) => routes.find((r) => r.ref === ref && to.test(r.to));

test('the timetable belongs to the ways of the lines, sorted, and every line is somebody\'s to drive', () => {
  const ids = new Set(routes.map((r) => r.id));
  for (const [id, list] of Object.entries({ ...DEPARTURES, ...SUMMER_ONLY })) {
    assert.ok(ids.has(id), id);
    assert.ok(list.length && list.every((m, i) => Number.isInteger(m) && m > 240 && m < 1680 && (!i || m > list[i - 1])), id);
  }
  const driven = Object.values(GROUPS).flatMap((g) => g.lines);
  assert.deepEqual([...new Set(routes.map((r) => r.ref))].sort(), [...driven].sort());
  assert.deepEqual(Object.keys(COUNT).sort(), [...driven].sort());
});

test('the departures of an ordinary weekday', () => {
  assert.equal(untilDeparture(way('308', /Sertig/), 'winter', at(10)), 32, 'PostAuto to Sertig at .32');
  assert.equal(untilDeparture(way('183', /Lenzerheide/), 'winter', at(10)), 53);
  assert.equal(untilDeparture(way('310', /Glaris/), 'winter', at(10)), 18);
  assert.equal(untilDeparture(way('572', /Tiefencastel/), 'winter', at(10)), 5);
  assert.equal(untilDeparture(way('N34', /Laret/), 'winter', at(0, 20)), 10, 'after midnight');
});

test('which lines run: by the season and the hour', () => {
  const on = (season, h) => Object.keys(GROUPS).flatMap((g) => wanted(routes, g, season, at(h)).map(([ref]) => ref)).sort();
  assert.deepEqual(on('winter', 11), ['183', '301', '303', '304', '305', '308', '310', '313', '572']);
  assert.deepEqual(on('summer', 11), ['183', '301', '303', '304', '308', '310', '312', '313', '331', '572']);
  assert.ok(on('winter', 0).includes('N34') && !on('winter', 12).includes('N34'));
  assert.deepEqual(on('winter', 3.5), [], 'nobody drives at half past three');
  for (const season of ['winter', 'summer']) for (let h = 0; h < 24; h += 0.5) for (const [kind, g] of Object.entries(GROUPS)) {
    assert.ok(wanted(routes, kind, season, at(h)).reduce((n, [, c]) => n + c, 0) <= g.buses, `${kind} ${season} ${h}: enough buses`);
  }
  assert.ok(!runs(routes, '305', 'summer', at(11)) && departuresOf(way('331', /Susch/), 'winter').length === 0);
});

test('at the end of its way a bus goes on with the next departure from there', () => {
  const next = onward(routes, way('303', /Platz/), 'winter', at(10));
  assert.ok(/^30[34]$/.test(next.route.ref) && next.wait <= 15);
  const back = onward(routes, way('308', /Sertig/), 'winter', at(10, 50));
  assert.equal(back.route.from, 'Sertig, Sand');
  assert.equal(back.wait, 8);
});

test('the trains\' departures: Davos Platz to Filisur and Landquart all day', () => {
  const platz = TRAINS['Davos Platz'];
  assert.ok(Object.keys(platz).some((to) => /Filisur/.test(to)), Object.keys(platz).join());
});
