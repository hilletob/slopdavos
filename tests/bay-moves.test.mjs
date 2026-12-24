import assert from 'node:assert/strict';
import test from 'node:test';
import { leavePath, arrivePath, roundedPath, withRunUp, searchWay, pathAt, speedBefore } from '../js/bay-moves.js';

// A street running north (+z), its lane's centre line on x = 0; the bays lie east of it (x > 0)
const lane = { dx: 0, dz: 1 };
const foot = (z) => ({ x: 0, z });
const norm = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
const last = (path) => path.pts[path.pts.length - 1];
function smooth(path) {
  for (let i = 1; i < path.pts.length; i++) {
    const a = path.pts[i - 1], b = path.pts[i];
    assert.ok(b.d - a.d < 0.6, 'points close together');
    assert.ok(Math.abs(norm(b.heading - a.heading)) < 0.25, 'no kink in the heading');
  }
}

test('a car parked along the street pulls out forwards onto the lane; one facing the traffic does not', () => {
  const path = leavePath({ x: 3, z: 10, heading: 0 }, foot(10), lane);
  assert.ok(path && !path.reverse && path.along >= 9);
  smooth(path);
  const end = last(path);
  assert.ok(Math.abs(end.x) < 1e-6 && Math.abs(end.z - (10 + path.along)) < 1e-6);
  assert.ok(Math.abs(norm(end.heading)) < 1e-6, 'with the traffic');
  assert.equal(leavePath({ x: 3, z: 10, heading: Math.PI }, foot(10), lane), null);
});

test('a car across the street: nose out it drives off forwards, nose in it backs out against the traffic and ends up facing with it', () => {
  const out = leavePath({ x: 6, z: 10, heading: -Math.PI / 2 }, foot(10), lane); // facing west, to the street
  assert.ok(!out.reverse && out.along > 0);
  smooth(out);
  assert.ok(Math.abs(norm(last(out).heading)) < 1e-6);
  const back = leavePath({ x: 6, z: 10, heading: Math.PI / 2 }, foot(10), lane); // facing east, away from it
  assert.ok(back.reverse && back.along < 0);
  smooth(back);
  assert.ok(Math.abs(norm(back.pts[0].heading - Math.PI / 2)) < 0.05, 'it starts as it stood');
  assert.ok(Math.abs(norm(last(back).heading)) < 1e-6, 'and ends facing with the traffic');
  assert.ok(Math.abs(last(back).z - (10 + back.along)) < 1e-6 && last(back).z < 10, 'upstream of the bay');
});

test('into a bay: a straight run on the lane, then the turn, nose first; along the street the car ends facing with the traffic', () => {
  const across = arrivePath({ x: 6, z: 30, heading: -Math.PI / 2 }, foot(30), lane, 12);
  smooth(across);
  assert.equal(across.curveFrom, 12);
  assert.ok(Math.abs(across.pts[0].z - (30 + across.along)) < 1e-6 && Math.abs(across.pts[0].x) < 1e-6);
  assert.ok(Math.abs(last(across).x - 6) < 1e-6 && Math.abs(last(across).z - 30) < 1e-6);
  assert.ok(Math.abs(norm(across.heading - Math.PI / 2)) < 1e-6, 'nose away from the street, whichever way the bay was given');
  const p = pathAt(across, 6);
  assert.ok(Math.abs(p.x) < 1e-6 && Math.abs(p.z - (30 + across.along + 6)) < 1e-6, 'still on the lane');
  const along = arrivePath({ x: 3, z: 30, heading: Math.PI }, foot(30), lane, 8);
  smooth(along);
  assert.ok(Math.abs(norm(along.heading)) < 1e-6);
  for (const q of along.pts) assert.ok(q.x > -0.3 && q.x < 3.3, 'it never swings wide');
});

test('braking to a speed at a point', () => {
  assert.equal(speedBefore(0, 2.8, 2.6), 2.8);
  assert.ok(Math.abs(speedBefore(10, 0, 2) - Math.sqrt(40)) < 1e-9);
});

test('a way of several corners is driven round them, never tighter than a car turns; a kink too tight is refused', () => {
  const way = roundedPath([{ x: 0, z: 0 }, { x: 0, z: 12 }, { x: 20, z: 12 }, { x: 20, z: 30 }]);
  smooth(way);
  assert.ok(Math.abs(way.pts[0].heading) < 1e-6 && Math.abs(norm(last(way).heading)) < 1e-6);
  for (let i = 1; i < way.pts.length; i++) {
    const turn = Math.abs(norm(way.pts[i].heading - way.pts[i - 1].heading)), d = way.pts[i].d - way.pts[i - 1].d;
    assert.ok(turn < 1e-6 || d / turn > 3.5, `a bend of ${(d / turn).toFixed(1)} m`);
  }
  assert.equal(roundedPath([{ x: 0, z: 0 }, { x: 0, z: 2 }, { x: 8, z: 2 }]), null, 'no room for the bend');
  const back = roundedPath([{ x: 0, z: 0 }, { x: 0, z: 10 }], true);
  assert.ok(back.reverse && Math.abs(norm(back.pts[0].heading - Math.PI)) < 1e-6, 'backwards: the nose points the other way');
});

test('the run up the lane is driven before the way into the bay', () => {
  const path = arrivePath({ x: 6, z: 30, heading: -Math.PI / 2 }, foot(30), lane, 0), start = path.pts[0];
  const all = withRunUp([{ x: 0, z: start.z - 20 }, { x: 0, z: start.z }], path);
  assert.ok(Math.abs(all.curveFrom - 20) < 1e-6 && Math.abs(all.len - path.len - 20) < 1e-6);
  assert.equal(all.heading, path.heading);
  smooth(all);
});

test('the way out of a car park goes round what stands there, by the driveway, and gives up where there is none', () => {
  const find = (cost) => { const run = searchWay({ x: 0, z: 0 }, cost, (x) => (x >= 30 ? { x, z: 0 } : null)); for (;;) { const r = run.next(); if (r.done) return r.value; } };
  const wall = (x, z) => x > 9.5 && x < 11.5 && z < 8;
  const way = find((x, z) => (wall(x, z) || Math.abs(z) > 20 ? 0 : 1));
  assert.ok(way.points.length >= 3 && way.points.length <= 6, `${way.points.length} points`);
  assert.ok(way.points.some((p) => p.z >= 8), 'round the end of the wall');
  assert.ok(way.cost > 33 && way.cost < 40);
  const drive = find((x, z) => (Math.abs(z - 10) < 2 ? 1 : 6));
  assert.ok(drive.points.some((p) => Math.abs(p.z - 10) < 2.5), 'along the driveway');
  assert.equal(find((x) => (x > 9 && x < 12 ? 0 : 1)), null);
});
