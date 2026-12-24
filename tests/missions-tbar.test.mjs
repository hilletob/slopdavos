import test from 'node:test';
import assert from 'node:assert/strict';
import { BERGBAHNEN } from '../js/bergbahnen-data.js';
import { lonLatToWorld } from '../js/davos-frame.js';
import { MISSIONS } from '../js/missions-data.js';
import { medalFor } from '../js/missions-progress.js';
import { LAENDLER, LAENDLER_TEMPO, TBAR, TBAR_LIFT_ID, TBAR_MISSION as M, barS, callSingle, createLift, danger, frontReady, hangerAt, laendlerLevel, lanePlace, letGo, midiHz, need, noteMidi, pointOut, setRope, stepLift, takeBar, thirdBelow } from '../js/missions-data-tbar.js';
import { workLift } from './helpers/tbar-bots.mjs';

// tests/missions-tbar.test.mjs — the attendant of the Hauptertäli T-bar (js/missions-data-tbar.js): the lift, the bar at the
// mark, the children, the singles, the straps, the falls on the track, the medals, the Ländler

const DT = 1 / 60;
/** A lift with `kind` on the spot, the rope at `notch`, the hanger `h` m past the loading point */
const ready = (kind, h = -3, notch = 2) => { const g = createLift(5); Object.assign(g.lane[0], { kind, n: kind === 'single' ? 1 : 2, ready: kind !== 'strap' }); g.notch = notch; g.v = TBAR.notch[notch]; g.s = TBAR.firstGap + h; return g; };
const run = (g, s, seen = []) => { for (let t = 0; t < s; t += DT) { stepLift(g, DT); seen.push(...g.events.splice(0).map((e) => e.kind)); } return seen; };
/** The bar taken as it passes and let go with the hanger `h` m past them; what came of it */
const serve = (g, h) => { takeBar(g); while (g.hold && hangerAt(g, g.hold.bar) < h) stepLift(g, DT); return g.hold ? letGo(g) : g.events.filter((e) => e.points !== undefined || e.why).at(-1); };

test('the lift is the real one, and the attendant stands at its loading point', () => {
  assert.ok(MISSIONS.includes(M)); assert.deepEqual([M.scoreMode, M.rules, M.board], [true, 2, 'tbar-attendant-2']);
  const station = lonLatToWorld(9.80115, 46.8252126), lift = BERGBAHNEN.ropeways.find((r) => r.id === TBAR_LIFT_ID); // (OSM n658524654)
  assert.deepEqual([lift.name, lift.kind], ['Hauptertäli', 't-bar']);
  assert.ok(Math.hypot(lift.supports[0].x - station.x, lift.supports[0].z - station.z) < 1);
  assert.ok(Math.hypot(TBAR.load.x - station.x, TBAR.load.z - station.z) < TBAR.loadS + 3);
  assert.ok(Math.abs(TBAR.spacing - (3 * 3600 * lift.occupancy) / lift.capacity) < 1e-6);
});

test('the bar let go behind them: best, good, too early (it slips up and away), too late (it knocks them over)', () => {
  assert.equal(takeBar(ready('pair', -6)).kind, 'air', 'out of reach');
  const e = [1, 2, -0.5, 2.6].map((h) => serve(ready('pair'), h));
  assert.deepEqual(e.map((x) => x.kind), ['perfect', 'good', 'slip', 'knock']); assert.equal(e[3].why, 'late');
  const hasty = ready('pair', -1.6); takeBar(hasty); run(hasty, 0.1); assert.equal(letGo(hasty).kind, 'slip', 'not down yet');
  const held = ready('pair'); takeBar(held); assert.ok(run(held, 3).includes('knock'), 'the cord tears it out of the hand');
  const early = ready('pair'); serve(early, -0.5); assert.deepEqual([early.lane[0].pos, early.empties, early.loose.length, early.next], [0, 1, 1, 1]); // (they still stand there for the next one)
});

test('they stand until the cord is tight, then follow the hanger a cord\'s length behind it', () => {
  const g = ready('pair'); serve(g, 1); const u = g.up[0];
  while (hangerAt(g, 0) < TBAR.lead - 0.05) stepLift(g, DT);
  assert.deepEqual([u.p, u.off], [0, false]);
  let most = 0; for (let t = 0; t < 6; t += DT) { stepLift(g, DT); const cord = hangerAt(g, 0) - u.p; most = Math.max(most, cord); assert.ok(cord >= TBAR.lead - 1e-6); }
  assert.ok(most > TBAR.lead + 0.3 && most < TBAR.lead + 1, `the spring gives: ${most}`); assert.ok(hangerAt(g, 0) - u.p < TBAR.lead + 0.05, 'and winds in again');
});

test('the queue stands beside the track, and the next are on the spot before the next bar, also when the rope runs quick', () => {
  assert.deepEqual([lanePlace(0).on, lanePlace(0).side], [-0, 0]);
  for (let pos = TBAR.gate; pos < 20; pos += 1) assert.ok(lanePlace(pos).side > 1.4 && lanePlace(pos).on <= -4, 'nobody waits under the rope');
  const g = ready('pair', -3, 3); Object.assign(g.lane[1], { kind: 'pair', n: 2, ready: true }); serve(g, 1);
  while (!frontReady(g)) stepLift(g, DT);
  assert.ok(hangerAt(g) < TBAR.take[0] - 0.8, `the next hanger at ${hangerAt(g)}`);
});

test('children need it slow, a strap has to be tucked in, someone alone gets a second one', () => {
  assert.deepEqual([serve(ready('kids', -3, 2), 1).why, serve(ready('kids', -3, 1), 1).kind], ['fast', 'perfect']);
  assert.equal(need(ready('kids', -9)), 'slow');
  const s = ready('strap', -12); assert.equal(need(s), 'strap'); assert.equal(serve(ready('strap'), 1).kind, 'caught');
  pointOut(s); run(s, TBAR.strapS + 0.1); assert.equal(s.lane[0].ready, true); assert.equal(need(s), null);
  const o = ready('single', -12), waiting = o.singles; callSingle(o); assert.equal(frontReady(o), false);
  run(o, TBAR.joinS + 0.1);
  assert.deepEqual([o.lane[0].n, o.singles], [2, waiting - 1]);
  const none = ready('single', -12); none.singles = 0; assert.equal(callSingle(none).kind, 'noSingle'); assert.equal(need(none), null);
});

test('somebody on the track: the rope stopped in time costs nothing, else the next run into them, once', () => {
  const fall = () => { const g = ready('pair', -9); g.fallen.push({ id: 9, kind: 'pair', n: 2, on: 30, t: 0, off: 0 }); g.mult = 3; return g; };
  const good = fall(); assert.equal(need(good), 'stop');
  setRope(good, -1); setRope(good, -1); for (let t = 0; t < 6; t += DT) stepLift(good, DT);
  assert.deepEqual([good.stops, good.piles, good.v, danger(good)], [1, 0, 0, null]);
  const bad = fall(), seen = []; for (let t = 0; t < 8; t += DT) { stepLift(bad, DT); seen.push(...bad.events.splice(0).map((e) => e.kind)); }
  assert.deepEqual([bad.piles, seen.filter((k) => k === 'pile').length, bad.mult], [1, 1, 1]);
});

test('a bar nobody took passes overhead and takes a step off the multiplier', () => {
  const g = ready('pair', -2.5); g.mult = 4; assert.ok(run(g, 1).includes('empty')); assert.deepEqual([g.empties, g.mult, g.next], [1, 3, 1]); assert.ok(hangerAt(g) < -10 && barS(1) > barS(0));
});

test('the medals: gold for a sure hand and an eye for everything, hardly one for who only hands over bars', () => {
  const median = (o) => { const r = []; for (let seed = 1; seed <= 25; seed++) r.push(workLift({ ...o, seed })); r.sort((a, b) => a.points - b.points); return r[12]; };
  const good = median({ jitter: 0.11, react: 0.7 }), quick = median({ jitter: 0.07, react: 0.5, pace: 3 }), fair = median({ jitter: 0.18, react: 1.2 }), lazy = median({ jitter: 0.1, minds: [] });
  assert.equal(medalFor(good.points, M.medals, true), 'gold', `good: ${good.points}`);
  assert.ok(quick.points > good.points * 1.2, 'the quick rope pays for who can handle it');
  assert.equal(medalFor(fair.points, M.medals, true), 'silver', `fair: ${fair.points}`);
  assert.equal(medalFor(lazy.points, M.medals, true), null, `lazy: ${lazy.points}`);
  assert.ok(M.objectives[1].check({}, { game: good }).done); assert.equal(M.summary({ game: good }).length, 2); assert.equal(M.score({ game: null }), 0);
});

test('the Ländler: 3/4 throughout, AABB, the tune on the chord at each bar\'s first beat', () => {
  assert.equal(LAENDLER.length, 32);
  assert.ok(LAENDLER_TEMPO >= 120 && LAENDLER_TEMPO <= 180);
  for (const bar of LAENDLER) {
    assert.equal(bar.notes.reduce((a, n) => a + n.beats, 0), 3);
    assert.ok(bar.tones.includes(bar.notes[0].midi % 12), `first note ${bar.notes[0].midi} on ${bar.chord}`);
    assert.ok(bar.bass >= 36 && bar.bass <= 52);
    assert.ok(bar.tones.includes(bar.bass % 12), 'the bass on the chord');
    for (const n of bar.notes) if (n.midi != null) assert.ok(n.midi >= 60 && n.midi <= 90, 'in the Örgeli\'s range');
  }
  assert.deepEqual(LAENDLER.slice(0, 8).map((b) => b.notes), LAENDLER.slice(8, 16).map((b) => b.notes), 'A A');
  assert.deepEqual(LAENDLER.slice(16, 24).map((b) => b.notes), LAENDLER.slice(24, 32).map((b) => b.notes), 'B B');
  assert.ok(LAENDLER.slice(8, 16).every((b) => b.clarinet) && LAENDLER.slice(0, 8).every((b) => !b.clarinet), 'the clarinet on the repeat');
  assert.equal(noteMidi('A4'), 69);
  assert.equal(noteMidi('F#5'), 78);
  assert.ok(Math.abs(midiHz(69) - 440) < 1e-9);
  assert.equal(thirdBelow(noteMidi('B4')), noteMidi('G4'), 'a major third');
  assert.equal(thirdBelow(noteMidi('A4')), noteMidi('F#4'));
  assert.equal(thirdBelow(noteMidi('G5')), noteMidi('E5'), 'a minor third');
  assert.equal(laendlerLevel(0), 1);
  assert.equal(laendlerLevel(300), 0);
  assert.ok(laendlerLevel(20) > laendlerLevel(80));
});
