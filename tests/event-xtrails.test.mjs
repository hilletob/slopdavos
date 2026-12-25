import assert from 'node:assert/strict';
import test from 'node:test';
import './helpers/dom-stub.mjs';

// tests/event-xtrails.test.mjs
// The runners of the Davos X-Trails (js/event-xtrails.js): their course and what stands beside it.
const { xtrails, COURSE, GATE, AID } = await import('../js/event-xtrails.js');
const { DAVOS_DATA } = await import('../js/davos-geodata.js');
const { EventSet } = await import('../js/event-kit.js');
const { linePoint } = await import('../js/missions-data-sport.js');
EventSet.prototype._atlasMaterial = () => null;

const inside = (ring, x, z) => { let hit = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [c, d] = ring[j]; if (b > z !== d > z && x < (c - a) * (z - b) / (d - b) + a) hit = !hit; } return hit; };
const points = Array.from({ length: Math.floor(COURSE.length) }, (_, s) => linePoint(COURSE, s, {}));

test('the course: about nine kilometres, through the gate twice, past the aid station', () => {
  assert.ok(COURSE.length > 8000 && COURSE.length < 10000, `${Math.round(COURSE.length)} m`);
  assert.equal(points.filter((p, i) => i && Math.hypot(p.x - GATE.x, p.z - GATE.z) < 1 && Math.hypot(points[i - 1].x - GATE.x, points[i - 1].z - GATE.z) >= 1).length, 2);
  const near = Math.min(...points.map((p) => Math.hypot(p.x - AID.x, p.z - AID.z)));
  assert.ok(near > 3 && near < 7, `aid station ${near.toFixed(1)} m from the course`);
});

test('nobody runs through a house', () => {
  const hits = [];
  for (const b of DAVOS_DATA.buildings) {
    const flat = Array.from({ length: b.ring.length / 2 }, (_, i) => [b.ring[i * 2], b.ring[i * 2 + 1]]);
    const p = points.find((q) => Math.abs(q.x - flat[0][0]) < 150 && Math.abs(q.z - flat[0][1]) < 150 && inside(flat, q.x, q.z));
    if (p) hits.push([b.id, Math.round(p.x), Math.round(p.z)].join());
  }
  assert.deepEqual(hits, []);
});

test('nothing solid of the set stands in the runners\' way', () => {
  const part = xtrails.build({ phase: 'on' }), hits = new Set();
  for (const { obb: c, minY, maxY } of part.colliders) for (const p of maxY - minY > 0.1 ? points : []) {
    const dx = p.x - c.cx, dz = p.z - c.cz;
    if (Math.abs(dx) > 12 || Math.abs(dz) > 12) continue;
    for (const o of [-1.5, 0, 1.5]) {
      const X = dx + p.dz * o, Z = dz - p.dx * o, u = X * c.cs - Z * c.sn, v = X * c.sn + Z * c.cs;
      if (Math.abs(u) < c.hx + 0.25 && Math.abs(v) < c.hz + 0.25) hits.add([Math.round(c.cx), Math.round(c.cz)].join());
    }
  }
  part.dispose();
  assert.deepEqual([...hits], []);
});

test('the field runs near the camera, and round whoever stands in its way', () => {
  const part = xtrails.build({ phase: 'on' }), list = part.group.children.find((c) => c.name === 'Runners').userData.runners;
  const me = linePoint(COURSE, 330, {}), camera = { x: me.x, y: 0, z: me.z + 6 }, before = new Map();
  let near = 99, most = 0, passed = 0, fastest = 0;
  const player = { x: me.x - me.dz, z: me.z + me.dx }; // (on the side of those who set out)
  for (let i = 0; i < 60 * 90; i++) {
    part.update(1 / 60, { camera, minute: 720, player, mode: 'person' });
    const there = list.filter((r) => r.rig?.placed);
    most = Math.max(most, there.length);
    for (const r of list) if (!r.rig?.placed) before.delete(r);
    for (const r of there) {
      const d = Math.hypot(r.x - player.x, r.z - player.z), q = before.get(r);
      if (d < 1) passed++;
      if (i > 300) near = Math.min(near, d);
      if (q && i % 60 === 0) fastest = Math.max(fastest, Math.hypot(r.x - q.x, r.z - q.z));
      if (i % 60 === 0) before.set(r, { x: r.x, z: r.z });
    }
  }
  assert.ok(most >= 12 && most <= 40, `${most} runners drawn`);
  assert.ok(fastest > 2 && fastest < 8, `${fastest.toFixed(1)} m in a second`);
  assert.ok(near > 0.55, `${near.toFixed(2)} m from the player`);
  part.update(1 / 60, { camera, minute: 23 * 60, player, mode: 'person' });
  assert.equal(part.group.children.find((c) => c.name === 'Runners').visible, false);
  part.dispose();
  console.log(`most ${most}, nearest ${near.toFixed(2)} m, fastest ${fastest.toFixed(1)} m/s, frames within a metre ${passed}`);
});
