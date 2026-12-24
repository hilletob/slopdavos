import test from 'node:test';
import assert from 'node:assert/strict';
import { getMission } from '../js/missions-data.js';
import { trailLength } from '../js/missions-data-wef.js';
import { CHASE, FORKS, LAP, LEGS, SPUERHUND_MISSION, TONI, TRACK, VERFOLGUNG_MISSION, createChase, createTrack, loopAt, onLoop, stepChase, stepTrack } from '../js/missions-data-polizei.js';
import { playChase, playTrack } from './helpers/polizei-bots.mjs';

const DT = 1 / 60;

test('the two calls of the police stand in the list, the streets and the walks are long enough', () => {
  for (const m of [VERFOLGUNG_MISSION, SPUERHUND_MISSION]) assert.equal(getMission(m.id), m);
  assert.ok(LAP > 5000 && LAP < 6500, `a lap of ${LAP.toFixed(0)} m`);
  const p = onLoop(1234, 1.5), q = loopAt(p.x, p.z, 1200);
  assert.ok(Math.abs(q.s - 1234) < 0.5 && Math.abs(q.lat - 1.5) < 0.1);
  assert.equal(FORKS.length, LEGS.length - 1);
  for (const f of FORKS) { assert.equal(f.arms.filter((a) => a.right).length, 1); assert.equal(f.arms.find((a) => a.right).prints, 'toni'); assert.ok(f.arms.every((a) => a.right || a.prints !== 'toni')); }
  const last = LEGS[LEGS.length - 1], n = last.xs.length - 1;
  assert.ok(Math.hypot(last.xs[n] - TONI.x, last.zs[n] - TONI.z) < 9, 'Toni sits near the end of his trail');
  for (const l of TRACK.lures) assert.ok(l.s < trailLength(LEGS[l.leg]) - 4, `the ${l.what} is on the way`);
});

test('the one who flees takes the free half beside the spikes, unless the patrol car is there', () => {
  const run = (hold) => {
    const g = createChase(); g.on = true; let kind = null;
    for (let t = 0; t < 90 && !kind; t += DT) {
      const S = g.strips[0], lat = hold && S.s - g.s < 160 ? -S.side * 1.7 : 0;
      stepChase(g, DT, { me: { s: g.s - (hold ? 5.5 : 30), lat, v: g.v, ok: true }, others: [], blue: true, crash: false });
      kind = g.events.find((e) => e.kind === 'flat' || e.kind === 'missed')?.kind; g.events.length = 0;
    }
    return kind;
  };
  assert.equal(run(false), 'missed'); assert.equal(run(true), 'flat');
});

test('ramming costs once a contact, falling back loses him', () => {
  const g = createChase(); g.on = true;
  for (let i = 0; i < 60; i++) stepChase(g, DT, { me: { s: g.s - 4.8, lat: g.lat, v: g.v + 9, ok: true }, others: [], blue: true, crash: false });
  assert.equal(g.rams, 1);
  const h = createChase(); h.on = true;
  for (let t = 0; t < 60 && !h.lost; t += DT) stepChase(h, DT, { me: { s: CHASE.start, lat: 0, v: 0, ok: true }, others: [], blue: true, crash: false });
  assert.ok(h.lost);
});

test('the dog says which way is his: nose down and tail up there, not in the others', () => {
  const g = createTrack(); g.on = true; const mood = {};
  while (g.mode !== 'fork') { stepTrack(g, DT, { x: g.x - 3, z: g.z - 2.5, go: !!g.lure, hold: false }); }
  for (let t = 0; t < 12; t += DT) { stepTrack(g, DT, { x: FORKS[0].x + 1, z: FORKS[0].z - 1, go: false, hold: false }); if (g.castT > 1.2) mood[g.cast] = { nose: g.nose, tail: g.tail }; }
  const right = FORKS[0].arms.findIndex((a) => a.right), other = 1 - right;
  assert.ok(mood[right].nose > 0.8 && mood[right].tail > 0.75 && mood[other].nose < 0.4 && mood[other].tail < 0.4);
});

test('bots: gold for a good one, less for a clumsy one', () => {
  const mean = (f, skill) => [1, 2, 3].map((seed) => f({ skill, seed }).score).reduce((a, b) => a + b, 0) / 3;
  const C = VERFOLGUNG_MISSION.medals, T = SPUERHUND_MISSION.medals;
  assert.ok(mean(playChase, 0.7) >= C.silver && mean(playChase, 0.1) < C.bronze);
  assert.ok(mean(playTrack, 0.85) >= T.gold && mean(playTrack, 0.1) < T.gold);
});

test('an ordinary driver touches walls and cars now and then without writing the patrol car off', async () => {
  const { blow, ownDeltaV, severity } = await import('../js/vehicle-damage.js');
  const hits = (v, other) => { const f = blow(v, ownDeltaV(v, 1900, other), 1900); return 1 / (severity(f.dv, 1900) * f.share * VERFOLGUNG_MISSION.tough); };
  assert.ok(hits(15) > 10, 'more than ten times head-on into a wall at 54 km/h');
  assert.ok(hits(18, 1500) > 30, 'a car at 65 km/h hardly counts');
});
