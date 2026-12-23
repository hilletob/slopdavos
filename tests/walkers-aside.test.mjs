// The winter hikers step out of the way of buses, cars and the player (js/ski-avoid.js walkersAside, js/winter-hikers.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { roadBodies, walkersAside } from '../js/ski-avoid.js';

const path = { pts: [0, 0, 0, 200, 0, 400], cum: [0, 200, 400] };
const BUS = { halfW: 1.275, halfL: 6 };
/** A group walking along +z or back, a body driving along x = `bx` at `speed` (+z): the least room between them (m), and where they end */
function meet({ dir, lat, bx, speed, box = BUS, seconds = 26, from = 100 }) {
  const g = { s: 200, dir, v: 1.25, base: 1.25 }, half = 0.65, dt = 1 / 30;
  const bus = { x: bx, y: 0, z: 200 - from * Math.sign(speed), vx: 0, vz: speed, fx: 0, fz: Math.sign(speed), ...box };
  let room = Infinity, most = 0;
  for (let t = 0; t < seconds; t += dt) {
    walkersAside(g, [bus], { x: 0, y: 0, z: g.s }, lat, half, path, dt);
    g.v += (g.base * g.pace - g.v) * Math.min(1, dt * 5);
    g.s += g.v * g.dir * dt;
    bus.z += speed * dt;
    const x = -(lat + g.aside) * dir; // (right of +z is -x)
    if (Math.abs(bus.z - g.s) < box.halfL + 0.3) room = Math.min(room, Math.abs(bus.x - x) - box.halfW - half);
    most = Math.max(most, Math.abs(g.aside));
  }
  return { room, most, g };
}

test('a bus along the road they walk on, from behind or ahead, in either lane or the middle: nobody is touched', () => {
  for (const dir of [1, -1]) for (const bx of [-1.5, 0, 1.5]) for (const speed of [8, 14, -14]) for (const lat of [0.3, 0.95]) {
    const { room } = meet({ dir, lat, bx, speed });
    assert.ok(room > 0.1, `dir ${dir}, bus at ${bx}, ${speed} m/s, lat ${lat}: ${room.toFixed(2)} m`);
  }
});

test('once it has passed they come back to their line and stroll on', () => {
  const { g, most } = meet({ dir: 1, lat: 0.95, bx: 0, speed: 14 });
  assert.ok(most > 1);
  assert.ok(Math.abs(g.aside) < 0.2, `${g.aside}`);
  assert.ok(g.v > 1.1);
});

test('a bus standing on the trail is walked round', () => {
  const { g, room } = (() => {
    const g = { s: 180, dir: 1, v: 1.25, base: 1.25 }, bus = { x: 0, y: 0, z: 200, vx: 0, vz: 0, fx: 0, fz: 1, ...BUS };
    let room = Infinity;
    for (let t = 0; t < 40; t += 1 / 30) {
      walkersAside(g, [bus], { x: 0, y: 0, z: g.s }, 0.95, 0.65, path, 1 / 30);
      g.v += (g.base * g.pace - g.v) / 6; g.s += g.v / 30;
      if (Math.abs(bus.z - g.s) < 6) room = Math.min(room, Math.abs(0.95 + g.aside) - 1.275 - 0.65);
    }
    return { g, room };
  })();
  assert.ok(g.s > 215, `${g.s}`);
  assert.ok(room > 0, `${room}`);
});

test('one that goes by on another level, or far off, bothers nobody', () => {
  const g = { s: 200, dir: 1, v: 1.25, base: 1.25 };
  walkersAside(g, [{ x: 0, y: 12, z: 180, vx: 0, vz: 10, fx: 0, fz: 1, ...BUS }], { x: 0, y: 0, z: 200 }, 0.95, 0.65, path, 1 / 30);
  assert.equal(g.asideTo, 0);
});

test('the bodies of the road: line buses and traffic nearby beside the player', () => {
  const list = roadBodies([{ player: true }], [{ x: 10, y: 0, z: 0, sin: 0, cos: 1, vx: 0, vz: 9, halfW: 1.3, halfL: 6 }, { x: 1e7, z: 1e7, y: 0 }],
    [{ edge: {}, x: 0, y: 0, z: 20, yaw: Math.PI / 2, speed: 10, half: 2.2, halfWidth: 0.9 }, { edge: null, x: 0, z: 0 }], 0, 0, 100);
  assert.equal(list.length, 3);
  assert.equal(list[1].vz, 9);
  assert.ok(Math.abs(list[2].vx - 10) < 1e-9 && list[2].halfL === 2.2);
});
