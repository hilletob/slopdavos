// The gait where the way bends, leans and ends (js/pedestrians.js PersonRig): the feet land ahead of the hips in a bend as
// they do straight on, the body does not lag behind it, a sole lies flat across a slope, and who stops stands soon.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PersonRig } from '../js/pedestrians.js';

const flat = () => 0, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), mean = (a) => a.reduce((s, b) => s + b, 0) / a.length;
function round(v, w) {
  const rig = new PersonRig({ seed: 0.4 }); rig.reset(0, 0, 0, flat);
  let x = 0, z = 0, h = 0; const land = [], lag = [];
  for (let i = 0; i < 420; i++) {
    if (i > 120) h += w / 60;
    x += Math.sin(h) * v / 60; z += Math.cos(h) * v / 60;
    const was = rig.feet.map((f) => f.swing);
    rig.update(1 / 60, x, z, wrap(h), flat);
    if (i < 200) continue;
    lag.push(Math.abs(wrap(h - rig.yaw)) * 180 / Math.PI);
    rig.feet.forEach((f, j) => { if (was[j] && !f.swing) land.push((f.ax - x) * Math.sin(h) + (f.az - z) * Math.cos(h)); });
  }
  return { land: mean(land), lag: mean(lag) };
}

test('in a tight bend the feet land ahead of the hips, and the body keeps up with it', () => {
  for (const [v, least] of [[1.35, 0.6], [2.4, 0.8]]) {
    const straight = round(v, 0), bend = round(v, 2.6);
    assert.ok(bend.land > straight.land * least, `${v} m/s: ${bend.land.toFixed(2)} m ahead, ${straight.land.toFixed(2)} straight on`);
    assert.ok(bend.lag < 4, `${v} m/s: ${bend.lag.toFixed(1)} degrees behind`);
  }
});

test('across a slope the planted soles lie flat on it', () => {
  for (const deg of [12, 20]) {
    const k = Math.tan(deg * Math.PI / 180), ground = (_o, x) => x * k, rig = new PersonRig({ seed: 0.4 });
    rig.reset(0, 0, 0, ground);
    let z = 0, seen = 0;
    for (let i = 0; i < 360; i++) {
      z += 1.35 / 60; rig.update(1 / 60, 0, z, 0, ground);
      if (i < 180) continue;
      for (const f of rig.feet) if (!f.swing && f.contact > 0.97) { seen++; assert.ok(Math.abs(Math.abs(f.roll) - deg * Math.PI / 180) < 0.09, `${deg} degrees: rolled ${(f.roll * 180 / Math.PI).toFixed(1)}`); }
    }
    assert.ok(seen > 60);
  }
});

test('who stops out of a run stands with both feet down and together after little more than a second', () => {
  const rig = new PersonRig({ seed: 0.4 }); rig.reset(0, 0, 0, flat);
  let z = 0, v = 4.9, still = null, together = null;
  for (let i = 0; i < 300; i++) {
    if (i > 120) v = Math.max(0, v - 12 / 60);
    z += v / 60; rig.update(1 / 60, 0, z, 0, flat);
    if (v === 0) { if (rig.feet.some((f) => f.swing)) still = null; else still ??= i; if (Math.abs(rig.feet[0].az - rig.feet[1].az) > 0.25) together = null; else together ??= i; }
  }
  assert.ok(still !== null && still - 145 < 75, `still after ${still - 145} frames`);
  assert.ok(together !== null && together - 145 < 45, `feet together after ${together - 145} frames`);
});

test('backwards, no leg is stretched past its reach', () => {
  const rig = new PersonRig({ seed: 0.4 }); rig.reset(0, 0, 0, flat);
  let z = 0;
  for (let i = 0; i < 360; i++) { z -= Math.min(1.4, i / 40) / 60; rig.stanceReachError = 0; rig.update(1 / 60, 0, z, 0, flat); if (i > 120) assert.ok(rig.stanceReachError < 0.02, `${rig.stanceReachError.toFixed(3)} m at ${i}`); }
});
