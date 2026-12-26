import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { HORN_CRASH_MS, HORN_SHAPE, HORN_SLEDGE_MISSION, hornArches, hornHint, hornLine, nearHornRun } from '../js/missions-data-rinerhorn.js';
import { HORN_RUN } from '../js/missions-data-sledge.js';
import { along, createRide, holds, placeOn, rideBot, stepRide, trailSurface } from '../js/flow-line.js';
import { MISSIONS, getMission } from '../js/missions-data.js';
import { medalFor } from '../js/missions-progress.js';
import { BERGBAHNEN } from '../js/bergbahnen-data.js';
import { trodHeight } from '../js/terrain.js';
import { loadI18n } from './helpers/dom-stub.mjs';
import { frameWith } from './helpers/frames.mjs';

// tests/missions-rinerhorn.test.mjs
// The horn sledge race at the Rinerhorn (js/missions-data-rinerhorn.js): the prepared run on the real slope, sledges of every skill down it
// (the riding itself: js/flow-line.js, tests/missions-bike.test.mjs).

const c = hornLine(), S = trailSurface((x, z) => trodHeight(x, z, 1.2) + 0.04, c), frame = frameWith(), m = HORN_SLEDGE_MISSION;
const ride = (drive, dt = 1 / 120, limit = 700) => {
  const r = createRide(S), seen = {};
  let t = 0;
  while (r.s < c.length - 0.5 && t < limit) {
    stepRide(r, drive(r, t), dt, S); t += dt;
    for (const e of r.events.splice(0)) seen[e.kind] = (seen[e.kind] || 0) + 1;
    assert.ok(Number.isFinite(r.s + r.d + r.v + r.y));
  }
  return { r, t, seen, ms: t * 1000 + r.crashes * HORN_CRASH_MS };
};

test('the race is listed once, on foot, in winter, with a list of its own, and starts at the Jatzmeder', () => {
  assert.equal(getMission('horn-sledge-rinerhorn'), m); assert.equal(MISSIONS.filter((q) => q.id === m.id).length, 1);
  assert.deepEqual([m.mode, m.season, m.features[0], m.board], ['person', 'winter', 'rinerhorn', 'horn-sledge-rinerhorn-2']);
  assert.match(readFileSync(new URL('../supabase/migrations/20261226220000_horn_sledge_2.sql', import.meta.url), 'utf8'), /'horn-sledge-rinerhorn-2', 'horn-sledge-rinerhorn', 'time', 80000/);
  assert.ok(Math.hypot(m.start.x - HORN_RUN[0], m.start.z - HORN_RUN[1]) < 0.01);
});

test('the run: on the mapped one, falling all the way, a wall outside every bend, waves and jumps on the straights', () => {
  let off = 0, climb = 0;
  for (let i = 0; i < c.n; i += 4) {
    let q = Infinity;
    for (let k = 2; k < HORN_RUN.length; k += 2) { const ax = HORN_RUN[k - 2], az = HORN_RUN[k - 1], dx = HORN_RUN[k] - ax, dz = HORN_RUN[k + 1] - az, t = Math.max(0, Math.min(1, ((c.x[i] - ax) * dx + (c.z[i] - az) * dz) / (dx * dx + dz * dz))); q = Math.min(q, Math.hypot(c.x[i] - ax - dx * t, c.z[i] - az - dz * t)); }
    off = Math.max(off, q);
  }
  for (let i = 1; i < c.n; i++) climb += Math.max(0, S.line[i] - S.line[i - 1]);
  assert.ok(off < 6.8 && climb < 3 && c.length > 1900 && S.line[0] - S.line[c.n - 1] > 330, `${off} ${climb}`);
  for (const b of c.bends) { const s = (b.s0 + b.s1) / 2, edge = b.side > 0 ? -along(c, c.right, s) : along(c, c.left, s); assert.ok(S.at(s, edge) > S.at(s, 0) + 0.4 && Math.abs(edge) > HORN_SHAPE.half + 0.5 && holds(c, s) > 8, `the bend at ${s} m`); }
  assert.ok(c.features.filter((f) => f.kind === 'table').length >= 5 && c.features.filter((f) => f.kind === 'roller').length >= 30);
  // no pylon of a lift stands on it
  for (const w of BERGBAHNEN.ropeways) for (const p of w.supports || []) assert.ok(!nearHornRun(p.x, p.z, 5.5), `${w.name}`);
});

test('sledges of every skill get down, the better the faster, and the medals are by them', () => {
  const [w, half, good, best] = [0, 0.3, 0.6, 1].map((k) => ride((r) => rideBot(r, S, k)));
  for (const q of [w, half, good, best]) { assert.ok(q.t < 140, `${q.t}`); assert.equal(q.r.crashes, 0); }
  assert.ok(good.t < w.t - 3 && best.t < w.t - 3, [w, half, good, best].map((q) => q.t.toFixed(1)).join(' '));
  assert.equal(medalFor(good.ms, m.medals), 'gold'); assert.equal(medalFor(best.ms, m.medals), 'gold'); assert.equal(medalFor(w.ms, m.medals), 'silver', 'W alone');
  assert.ok(best.ms > 80000 && best.seen.pump > 30 && best.r.best > 1);
  for (const drive of [(r, t) => ({ pedal: 1, steer: Math.sin(t * 3), press: Math.sin(t * 5) > 0 }), () => ({}), () => ({ pedal: 1, press: true })]) assert.ok(ride(drive, 1 / 30).r.s >= c.length - 0.5);
});

test('the arches in order, the three parts, a fall in the panel and at the end', () => {
  const cps = hornArches(), state = m.createState(), at = (q) => frame({ x: q.x, z: q.z });
  assert.ok(cps.length >= 11 && cps.length <= 15 && Math.abs(cps.at(-1).s - c.length) < 1e-6);
  let done = 0;
  for (const q of state.cps) { m.update(at(q), state); while (done < 3 && m.objectives[done].check(at(q), state).done) done++; }
  assert.equal(done, 3);
  const fallen = { ...m.createState(), crashes: 2, ride: { ...createRide(S), crashT: 1 } }, v = m.objectives[0].check(at(cps[0]), fallen);
  assert.equal(v.hint, 'Tipped over! +5 s'); assert.match(v.text, /2 crashes \(\+10 s\)/); assert.match(m.summary(fallen)[0], /2 crashes \(\+10 s\)/);
  const p = placeOn(c, 500, 1); assert.ok(nearHornRun(p.x, p.z) && !nearHornRun(-2300, 6100));
});

test('it says what to do, in German too', async () => {
  const { setLanguage, t } = await loadI18n();
  setLanguage('de');
  try {
    const r = createRide(S), hints = new Set([hornHint({ ...r, crashT: 1 }), hornHint({ ...r, off: true }), hornHint({ ...r, over: 3 }), hornHint({ ...r, air: true }), hornHint(r)]);
    for (const f of c.features) hints.add(hornHint(createRide(S, f.s0 - 1)));
    assert.equal(hints.size, 7);
    for (const h of hints) assert.notEqual(t(h), h, h);
    assert.match(t(m.intro), /Schneewände/);
    for (const o of m.objectives) assert.notEqual(t(o.title), o.title);
    const src = readFileSync(new URL('../js/missions-rinerhorn.js', import.meta.url), 'utf8');
    for (const [, text] of [...src.matchAll(/hudSay\('([^']+)'/g), ...src.matchAll(/label: '([^']+)'/gi)]) assert.ok(text === 'Flow' || t(text) !== text, text);
  } finally { setLanguage('en'); }
});
