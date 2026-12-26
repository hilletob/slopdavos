import assert from 'node:assert/strict';
import test from 'node:test';
import { groundHeight } from '../js/terrain.js';
import { BERGBAHNEN } from '../js/bergbahnen-data.js';
import { BOARD_PARAMS, createRider, deepSnowAt } from '../js/missions-data-snow.js';
import { BOLGEN_AIR, JATZ_PARK, SNOW_PARKS, kickerEnd, nearSnowPark, parkAt, parkFrame, parkSnow, placeOf, railRise } from '../js/snow-park-data.js';
import { features, forgetRails, parkBot, parkTrick, scoreRail, stepParkRider } from '../js/snow-park-ride.js';
import { FEATURES, SLOPESTYLE, SLOPESTYLE_MISSION, bestRun, createRun, finishRun, recordTrick, runPoints } from '../js/missions-data-slopestyle.js';

// The Jakobshorn's snow parks: where they stand, the rails, the judging, and whole runs ridden by the park's own bot

const ground = (x, z) => groundHeight(x, z) + 0.22;
/** A run from the top: { tricks (landings that scored), rails got onto, falls, seconds, state } */
function ride(park, options, input = null) {
  forgetRails();
  const height = (x, z) => ground(x, z) + parkSnow(x, z, park), s = placeOf(park, 0), r = createRider(s.x, height(s.x, s.z), s.z, park.heading);
  const bot = parkBot(park, options), state = SLOPESTYLE_MISSION.createState(), out = { tricks: [], rails: [], falls: 0, state };
  let i = 0, on = null;
  for (; i < 120 * 80; i++) {
    const cmd = bot(r), landing = stepParkRider(r, input ? input(r, cmd) : cmd, 1 / 120, height, BOARD_PARAMS, ground);
    if (r.rail && r.rail !== on) out.rails.push(r.rail.def.id);
    on = r.rail;
    if (landing) { const trick = parkTrick(landing, [park]); if (trick) out.tricks.push(trick); if (landing.rail?.fell) out.falls++; if (park === JATZ_PARK) recordTrick(state, landing); }
    if (parkFrame(park, r.x, r.z).u > (park.finish || park.length - 5)) break;
  }
  finishRun(state);
  return Object.assign(out, { seconds: i / 120, points: bestRun(state) });
}

test('the parks lie clear of the lifts and beside the pistes, no deep snow and no trees on them', () => {
  const off = (x, z, a, b, c, d) => { const dx = c - a, dz = d - b, t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a - dx * t, z - b - dz * t); };
  for (const p of SNOW_PARKS) for (let u = 0; u < (p.finish || p.length - 20); u += 6) {
    const { x, z } = placeOf(p, u);
    for (const r of BERGBAHNEN.ropeways) for (let i = 1; i < r.supports.length; i++) { const a = r.supports[i - 1], b = r.supports[i]; assert.ok(off(x, z, a.x, a.z, b.x, b.z) > p.half + 6, `${p.id}: ${r.name} at ${u} m`); }
    assert.equal(deepSnowAt(x, z), 0, `${p.id} groomed at ${u} m`);
    assert.ok(nearSnowPark(x, z) && parkAt(x, z) === p);
  }
  assert.equal(parkSnow(-470, 613), 0); // (the Bolgen Plaza itself)
});

test('nothing in a park stands in the way of the next thing', () => {
  for (const p of SNOW_PARKS) {
    const list = features(p);
    for (let i = 1; i < list.length; i++) assert.ok(list[i].u - 5 > list[i - 1].end, `${p.id} ${i}`);
    for (const k of p.kickers) assert.ok(k.u + kickerEnd(k) < p.length, `${p.id}: the landing at ${k.u} m ends in the park`);
  }
  assert.deepEqual(FEATURES.map((f) => f.kind), ['rail', 'kicker', 'rail', 'kicker', 'kicker']);
  for (const r of JATZ_PARK.rails) { const e = placeOf(JATZ_PARK, r.u - 0.02, r.v); assert.ok(Math.abs(parkSnow(e.x, e.z) - railRise(r, 0)) < 0.12, `${r.id}: its ramp comes up to it`); }
});

test('the big air at the Bolgen carries over the table and is landed clean', () => {
  for (const spins of [[0], [2], [3]]) {
    const { tricks } = ride(BOLGEN_AIR, { spins });
    assert.equal(tricks.length, 1);
    assert.equal(tricks[0].quality, 'clean', `${spins} half turns`);
  }
});

test('a good run: every obstacle once, both rails held, more points than going straight', () => {
  const good = ride(JATZ_PARK, { spins: [1, 3, 2] }), straight = ride(JATZ_PARK, { across: false, grab: false });
  assert.deepEqual(good.rails, ['down-rail', 'kink-rail']);
  assert.equal(good.falls, 0);
  assert.equal(good.state.runs[0].tricks.filter((t) => t.points > 0).length, FEATURES.length);
  assert.ok(good.points > straight.points * 1.7, `${good.points} and ${straight.points}`);
  assert.ok(good.points < 700 && good.seconds > 20, 'within the board’s limits (supabase/migrations)');
  assert.deepEqual(ride(JATZ_PARK, { box: true }).rails, ['wide-box', 'rainbow-box']);
});

test('without a hand on the balance one falls off the rail, the box forgives more', () => {
  const idle = (r, cmd) => (r.rail ? { ...cmd, steer: 0, brake: 0 } : cmd);
  assert.ok(ride(JATZ_PARK, {}, idle).falls >= 1);
  assert.equal(ride(JATZ_PARK, { box: true }, idle).falls, 0);
});

test('a slide: longer, across, on the round rail and turned out of it is worth more, a fall little, a crash nothing', () => {
  const rail = { park: 'jatz', id: 'down-rail', kind: 'rail', m: 10, acrossM: 0, onSpin: 0, fell: false }, at = (r, l = {}) => scoreRail({ rail: { ...rail, ...r }, spin: 0, quality: 'clean', ...l }).points;
  const plain = at({});
  assert.ok(at({ m: 14 }) > plain && at({ acrossM: 8 }) > plain && at({ kind: 'box' }) < plain && at({}, { spin: Math.PI }) > plain);
  assert.ok(at({ fell: true }) < plain / 2);
  assert.equal(at({}, { quality: 'crash' }), 0);
  assert.equal(scoreRail({ rail: { ...rail, acrossM: 8 }, spin: Math.PI, quality: 'clean' }).name, 'Boardslide, 180 out');
});

test('the judging: a repeated trick is worth less, an obstacle scores once a run, five clean ones a bonus, the better run counts', () => {
  const state = SLOPESTYLE_MISSION.createState();
  const over = (i, spin = 0) => { const k = FEATURES[i].of[0], p = placeOf(JATZ_PARK, k.u + k.kickerLength, 0); return { time: 1.5, spin, flip: 0, grab: 0, quality: 'clean', peak: 3, takeoff: { x: p.x, z: p.z } }; };
  const slide = (id) => ({ time: 0.4, spin: 0, quality: 'clean', rail: { park: 'jatz', id, kind: 'rail', m: 10, acrossM: id === 'kink-rail' ? 8 : 0, onSpin: 0, fell: false }, takeoff: { x: 0, z: 0 } });
  const first = recordTrick(state, over(1, Math.PI * 2)), again = recordTrick(state, over(3, Math.PI * 2));
  assert.ok(again.again && again.points === Math.round(first.points * SLOPESTYLE.repeat));
  assert.equal(recordTrick(state, over(1)), null);
  recordTrick(state, slide('down-rail')); recordTrick(state, slide('kink-rail')); recordTrick(state, over(4, Math.PI));
  const before = runPoints(state.runs[0]);
  assert.equal(finishRun(state), SLOPESTYLE.flow);
  assert.equal(runPoints(state.runs[0]), before + SLOPESTYLE.flow);
  state.runs.push(createRun());
  assert.equal(finishRun(state), 0);
  assert.equal(bestRun(state), before + SLOPESTYLE.flow);
  assert.equal(SLOPESTYLE_MISSION.score(state), bestRun(state));
});
