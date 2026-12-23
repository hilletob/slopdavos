// Taking somebody's skis (js/ski-theft.js): whom, how they stop, what a wall does to the rider on them, and the one left behind
import test from 'node:test';
import assert from 'node:assert/strict';
import { REACH, STOP_REACH, bumpRider, pickVictim } from '../js/ski-theft.js';
import { speedToStop } from '../js/ski-avoid.js';
import { Victim } from '../js/ski-victim.js';
import { travelKind } from '../js/play-stats.js';

const who = (o) => ({ kind: 'ski', x: 0, y: 0, z: 0, hx: 0, hz: 1, v: 6, halted: false, ...o });

test('whoever is within reach is robbed, however fast; the nearest one first', () => {
  const a = who({ z: 2.5 }), b = who({ x: 1.5 });
  const got = pickVictim([a, b], 0, 0, 0);
  assert.equal(got.act, 'take');
  assert.equal(got.who, b);
});

test('a skier coming this way can be stopped, one going away or already waiting cannot', () => {
  assert.equal(pickVictim([who({ z: -12 })], 0, 0, 0).act, 'stop');
  assert.equal(pickVictim([who({ z: 12 })], 0, 0, 0), null);
  assert.equal(pickVictim([who({ z: -12, halted: true })], 0, 0, 0), null);
  assert.equal(pickVictim([who({ z: -STOP_REACH - 1 })], 0, 0, 0), null);
  assert.equal(pickVictim([who({ z: -2, y: 8 })], 0, 0, 0), null); // (on the bridge over one's head)
});

test('told to stop, a skier pulls up within reach of whoever stopped them', () => {
  for (const v0 of [3, 6, 9]) for (const aside of [0, 1.6]) {
    let z = -15, v = v0;
    for (let t = 0; t < 14; t += 1 / 60) {
      const want = Math.min(v0, speedToStop({ x: 0, z: 0 }, aside, z, 0, 1));
      v += Math.max(-5 / 60, Math.min(2.5 / 60, want - v));
      z += v / 60;
    }
    assert.ok(v < 0.3, `still ${v.toFixed(2)} m/s`);
    assert.ok(Math.hypot(aside, z) < REACH, `${Math.hypot(aside, z).toFixed(1)} m off`);
  }
});

test('a wall takes the speed into it, a hard hit throws the rider down, along it one glides on', () => {
  const r = { vx: 0, vz: 12, crashT: 0 };
  assert.equal(bumpRider(r, 0, -0.1), 12);
  assert.ok(r.crashT > 0 && r.vz <= 0);
  const along = { vx: 10, vz: 1, crashT: 0 };
  bumpRider(along, 0, -0.1);
  assert.equal(along.crashT, 0);
  assert.equal(along.vx, 10);
  assert.equal(bumpRider({ vx: 0, vz: -5, crashT: 0 }, 0, -0.1), 0); // (already on the way out)
});

test('the one robbed shouts, then walks away from the thief', () => {
  const w = new Victim(1, 0, { x: 0, z: 0 }, () => 5);
  const start = w.x;
  for (let t = 0; t < 2; t += 1 / 30) w.update(1 / 30, { x: 0, z: 0 });
  assert.equal(w.x, start);
  assert.equal(w.y, 5);
  for (let t = 0; t < 32; t += 1 / 30) w.update(1 / 30, { x: 0, z: 0 });
  assert.ok(w.x > start + 15);
  assert.ok(w.gone);
  assert.ok([...w.rig.pose].every(Number.isFinite));
});

test('the play statistics count the taken gear as what it is', () => {
  assert.equal(travelKind({ mode: 'person', gear: 'ski' }), 'ski');
  assert.equal(travelKind({ mode: 'person', gear: 'board' }), 'snowboard');
  assert.equal(travelKind({ mode: 'person', gear: 'xc' }), 'xc-ski');
  assert.equal(travelKind({ mode: 'person', gear: null }), 'walk');
});
