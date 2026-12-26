import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { MTB_MISSION, MTB_TRAIL, MTB_CRASH_MS, TRAIL, ROLLER, flowCourse, mtbCheckpoints, nearFlowTrail, rideHint } from '../js/missions-data-bike.js';
import { RIDE, along, createRide, featureHeight, holds, placeOn, planSpeeds, rideBot, stepRide, trailSurface } from '../js/flow-line.js';
import { getMission } from '../js/missions-data.js';
import { medalFor } from '../js/missions-progress.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { trodHeight } from '../js/terrain.js';
import { loadI18n } from './helpers/dom-stub.mjs';
import { frameWith } from './helpers/frames.mjs';

// tests/missions-bike.test.mjs
// The race down the Chüggelibahn (js/missions-data-bike.js is three.js-free): the trail on the real slope, its walls, rollers and
// jumps, riders of every skill down all of it, what the pumps, the lips, the walls and a mistake do.

const c = flowCourse(), S = trailSurface((x, z) => trodHeight(x, z, 1.2) + 0.04, c), frame = frameWith();
const ride = (drive, { dt = 1 / 120, limit = 900, from = 0, v = 0, until = () => false } = {}) => {
  const r = createRide(S, from), seen = {};
  r.v = v;
  let t = 0;
  while (r.s < c.length - 0.5 && t < limit && !until(r)) {
    stepRide(r, drive(r, t), dt, S);
    t += dt;
    for (const e of r.events.splice(0)) { const k = e.kind + (e.quality ? `:${e.quality}` : ''); seen[k] = (seen[k] || 0) + 1; }
    assert.ok(Number.isFinite(r.s + r.d + r.v + r.y), 'finite');
    assert.ok(r.air || Math.abs(r.y - S.at(r.s, r.d)) < 1e-6, 'on the ground or in the air');
  }
  return { r, t, seen, ms: t * 1000 + r.crashes * MTB_CRASH_MS };
};

test('the race is listed, on the bike, in summer, with a list of its own', () => {
  assert.equal(getMission('mtb-race'), MTB_MISSION);
  assert.deepEqual([MTB_MISSION.mode, MTB_MISSION.season, MTB_MISSION.features[0], MTB_MISSION.board], ['cyclist', 'summer', 'mtb', 'mtb-race-2']);
  assert.match(readFileSync(new URL('../supabase/migrations/20261226210000_mtb_race_2.sql', import.meta.url), 'utf8'), /'mtb-race-2', 'mtb-race', 'time'/);
  const s = MTB_MISSION.start;
  assert.ok(Math.hypot(s.x - MTB_TRAIL[0], s.z - MTB_TRAIL[1]) < 0.01);
});

test('the trail keeps to the mapped one, its corners rounded for a bike, down all the way', () => {
  let off = 0;
  for (let i = 0; i < c.n; i += 2) {
    let m = Infinity;
    for (let k = 2; k < MTB_TRAIL.length; k += 2) {
      const ax = MTB_TRAIL[k - 2], az = MTB_TRAIL[k - 1], dx = MTB_TRAIL[k] - ax, dz = MTB_TRAIL[k + 1] - az, t = Math.max(0, Math.min(1, ((c.x[i] - ax) * dx + (c.z[i] - az) * dz) / (dx * dx + dz * dz)));
      m = Math.min(m, Math.hypot(c.x[i] - ax - dx * t, c.z[i] - az - dz * t));
    }
    off = Math.max(off, m);
  }
  assert.ok(off < 3.6, `${off.toFixed(2)} m off the map`);
  assert.ok(c.length > 2250 && c.bends.length > 40 && Math.min(...c.bends.map((b) => b.radius)) > 3);
  assert.ok(S.line[0] - S.line[c.n - 1] > 370);
  let climb = 0;
  for (let i = 1; i < c.n; i++) climb += Math.max(0, S.line[i] - S.line[i - 1]);
  assert.ok(climb < 3, `climbs ${climb.toFixed(1)} m`);
  const inRing = (r, x, z) => { let on = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) on = !on; return on; };
  const near = DAVOS_DATA.buildings.filter((b) => b.ring[0] > -560 && b.ring[0] < 330 && b.ring[1] > 560 && b.ring[1] < 1090);
  for (let i = 0; i < c.n; i += 4) for (const d of [-3, 0, 3]) { const p = placeOn(c, i * c.step, d); assert.ok(!near.some((b) => inRing(b.ring, p.x, p.z)), `a house on the trail at ${i * c.step} m`); }
});

test('every bend has its wall on the outside; the rollers and jumps stand on the straights', () => {
  for (const b of c.bends) {
    const s = (b.s0 + b.s1) / 2, edge = b.side > 0 ? -along(c, c.right, s) : along(c, c.left, s);
    assert.ok(S.at(s, edge) > S.at(s, 0) + 0.45, `the wall at ${s} m`);
    assert.ok(Math.abs(edge) > TRAIL.half + 0.4);
  }
  assert.ok(c.features.filter((f) => f.kind === 'table').length >= 14 && c.features.filter((f) => f.kind === 'roller').length >= 60);
  c.features.forEach((f, i) => {
    assert.ok(!i || f.s0 >= c.features[i - 1].s1 - 1e-6, 'one after the other');
    for (let s = f.s0; s < f.s1; s += 1) assert.ok(Math.abs(along(c, c.bank, s)) < 0.12);
    assert.equal(featureHeight(f, f.s0), 0); assert.equal(featureHeight(f, f.s1), 0);
  });
});

test('riders of every skill get down, the better the faster, and the medals are by them', () => {
  const [w, half, good, best] = [0, 0.3, 0.6, 1].map((k) => ride((r) => rideBot(r, S, k)));
  for (const q of [w, half, good, best]) { assert.ok(q.t < 260, `${q.t}`); assert.equal(q.r.crashes, 0); }
  assert.ok(good.t < w.t - 6 && best.t < good.t, [w, half, good, best].map((q) => q.t.toFixed(1)).join(' '));
  assert.ok(best.seen.pump > 60 && best.r.best > 1);
  assert.equal(medalFor(best.ms, MTB_MISSION.medals), 'gold'); assert.equal(medalFor(good.ms, MTB_MISSION.medals), 'gold');
  assert.equal(medalFor(w.ms, MTB_MISSION.medals), 'silver', 'W alone');
  assert.ok(best.ms > 150000, 'nobody is faster than the list allows');
  // whatever is pressed, everybody gets to the finish
  for (const drive of [(r, t) => ({ pedal: 1, steer: Math.sin(t * 3), press: Math.sin(t * 5) > 0 }), () => ({ pedal: 1, press: true }), () => ({ pedal: 1, steer: 1 }), () => ({ pedal: 1, steer: -1 })]) assert.ok(ride(drive, { dt: 1 / 30 }).r.s >= c.length - 0.5);
});

test('the frame rate does not change the ride', () => {
  const [a, b] = [1 / 120, 1 / 60].map((dt) => ride((r) => rideBot(r, S, 0.6), { dt }).t);
  assert.ok(Math.abs(a - b) < 4, `${a} ${b}`);
});

test('a pump gives speed, pressing the wrong half gives none; a lip let go of flies further', () => {
  const at = c.features.findIndex((f, i) => f.kind === 'roller' && c.features[i + 2]?.kind === 'roller' && f.s0 > 700), f = c.features[at], end = c.features[at + 2].s1;
  const over = (press) => ride((r) => ({ press: press((r.s - f.s0) % ROLLER.long / ROLLER.long) }), { from: f.s0, v: 9, until: (r) => r.s > end + 0.5 }).r;
  const none = over(() => false), right = over((u) => u > 0.5), wrong = over((u) => u < 0.5);
  assert.ok(right.v > none.v + 1 && right.pumps === 3, `${right.v} ${none.v}`);
  assert.equal(wrong.pumps, 0); assert.ok(right.flow > 0.1);
  const T = c.features.find((q) => q.kind === 'table' && q.s0 > 600), lip = T.s0 + T.T.lip;
  const jump = (press) => { let time = 0; ride((r) => { time = Math.max(time, r.airT); return { press: press(r) }; }, { from: T.s0 - 1, v: 12, until: (r) => r.s > lip + 1 && !r.air }); return time; };
  const plain = jump(() => false), popped = jump((r) => !r.air && r.s < lip - 1);
  assert.ok(plain > 0.35 && popped > plain + 0.2, `${plain} ${popped}`);
});

test('the wall holds what it holds: a bend at its speed is ridden, much too fast is a fall that costs five seconds', () => {
  const b = c.bends.find((q) => q.s0 > 200 && q.radius < 4), v = planSpeeds(c)[Math.round(b.s0 / c.step)];
  assert.ok(v > 6 && v < 12 && holds(c, (b.s0 + b.s1) / 2) < 12);
  const fine = ride(() => ({}), { from: b.s0 - 1, v, until: (r) => r.s > b.s1 + 2 });
  assert.ok(!fine.seen.crash);
  const fast = ride(() => ({}), { from: b.s0 - 1, v: v * 2.2, until: (r) => r.s > b.s1 + 2 && !r.crashT });
  assert.equal(fast.seen.crash, 1); assert.equal(fast.seen.up, 1);
  assert.ok(fast.t > RIDE.crashS);
});

test('the arches stand on level trail, in order, the last at the finish; no trees on the trail', () => {
  const cps = mtbCheckpoints();
  assert.ok(cps.length >= 14 && cps.length <= 18, `${cps.length}`);
  cps.forEach((q, i) => { assert.ok(!i || q.s > cps[i - 1].s + 45); if (i < cps.length - 1) assert.ok(Math.abs(along(c, c.bank, q.s)) < 0.2, `arch ${i}`); });
  assert.ok(Math.abs(cps.at(-1).s - c.length) < 1e-6);
  const p = placeOn(c, 700, 2), far = placeOn(c, 1100, 0);
  assert.ok(nearFlowTrail(p.x, p.z) && nearFlowTrail(far.x, far.z) && !nearFlowTrail(500, 900) && !nearFlowTrail(p.x, p.z, 3, 700));
  const m = MTB_MISSION, state = m.createState(), at = (q) => frame({ mode: 'cyclist', x: q.x, z: q.z });
  let upper = 0;
  for (const q of state.cps) { m.update(at(q), state); if (!m.objectives[0].check(at(q), state).done) upper++; }
  assert.ok(upper > 8 && upper < cps.length - 2, `the Chüggelibahn ends after ${upper} arches`);
  assert.ok(m.objectives[1].check(at(cps.at(-1)), state).done);
});

test('it says what to do, in German too', async () => {
  const { setLanguage, t } = await loadI18n();
  setLanguage('de');
  try {
    const says = (made, en, de) => { assert.equal(made, en); assert.equal(t(made), de); };
    const r = createRide(S), hints = new Set([rideHint({ ...r, crashT: 1 }), rideHint({ ...r, off: true }), rideHint({ ...r, over: 3 }), rideHint({ ...r, air: true })]);
    for (const f of c.features) hints.add(rideHint(createRide(S, f.s0 - 1)));
    assert.equal(hints.size, 6);
    for (const h of hints) assert.notEqual(t(h), h, h);
    says(rideHint({ ...r, crashT: 1 }), 'Crash! +5 s', 'Sturz! +5 s');
    const m = MTB_MISSION, st = { ...m.createState(), crashes: 1, ride: { ...r, top: 15, pumps: 40, jumps: 17, best: 1.24, clean: 20 } };
    says(m.summary(st)[0], '1 crash (+5 s) · top speed 54 km/h', '1 Sturz (+5 s) · Höchsttempo 54 km/h');
    says(m.summary(st)[1], '40 waves pumped · 17 jumps, longest 1.2 s · 20 bends without the brakes', '40 Wellen gepumpt · 17 Sprünge, längster 1.2 s · 20 Kurven ohne Bremse');
    assert.match(t(m.intro), /Steilwände/); assert.notEqual(t(m.title), m.title);
    for (const o of m.objectives) assert.notEqual(t(o.title), o.title);
    // the runtime's own words
    const src = readFileSync(new URL('../js/missions-bike.js', import.meta.url), 'utf8');
    for (const [, text] of src.matchAll(/hudSay\('([^']+)'/g)) assert.notEqual(t(text), text, text);
    for (const [, text] of src.matchAll(/label: '([^']+)'/gi)) assert.ok(text === 'Flow' || t(text) !== text, text);
  } finally { setLanguage('en'); }
});

test('a place of the world finds its place on the trail, and the ground beside it lies under the wall', async () => {
  const { headingOf, locate, placeOn, surfaceHeightAt } = await import('../js/flow-line.js');
  const ground = (x, z) => trodHeight(x, z, 1.2), c = flowCourse(), S = trailSurface(ground, c);
  for (let s = 5; s < c.length - 5; s += 7.3) for (const d of [-1, 0, 1.2]) {
    const p = placeOn(c, s, d, {}), q = locate(c, p.x, p.z);
    assert.ok(q, `${s}`);
    // (in a hairpin's inside two legs may share a place: then its height is what counts)
    const back = placeOn(c, q.s, q.d, {});
    assert.ok(Math.hypot(back.x - p.x, back.z - p.z) < 0.25, `${s} ${d}: ${Math.hypot(back.x - p.x, back.z - p.z)}`);
    assert.ok(Math.abs(Math.sin(headingOf(c, q.s) - p.h)) < 0.6 || Math.abs(q.s - s) > 3);
    const y = surfaceHeightAt(S, p.x, p.z, ground);
    if (Math.abs(q.s - s) < 1) assert.ok(Math.abs(y - S.at(s, d)) < 0.3, `${s} ${d}: ${y - S.at(s, d)}`);
  }
  const far = placeOn(c, 100, 7, {});
  assert.ok(Number.isNaN(surfaceHeightAt(S, far.x, far.z, () => 0)) || locate(c, far.x, far.z).d < 5);
  assert.equal(locate(c, 5000, 5000), null);
});
