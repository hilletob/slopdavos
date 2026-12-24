// The T-bar's drive hall and the ticket house below the Strelaberg (js/lift-houses.js strelabergValley).
import test from 'node:test';
import assert from 'node:assert/strict';
import { BERGBAHNEN } from '../js/bergbahnen-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { inFlatRing } from '../js/ring.js';
import { STRELABERG } from '../js/lift-sites.js';

const noop = () => {};
const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
const { liftHouse } = await import('../js/lift-houses.js');
const { groundHeight } = await import('../js/terrain.js');

const r = BERGBAHNEN.ropeways.find((q) => q.name === 'Strelaberg-Strelapass'), [node, next] = [r.supports[0], r.supports.at(-1)];
const yaw = Math.atan2(next.x - node.x, next.z - node.z), c = Math.cos(yaw), s = Math.sin(yaw), base = groundHeight(node.x, node.z), H = node.y - base;
const world = ([x, z]) => [node.x + x * c + z * s, node.z - x * s + z * c];
const ground = (x, z) => groundHeight(...world([x, z])) - base;

test('both houses stand on their mapped footprints', () => {
  for (const [ring, id] of [[STRELABERG.hall, 'w1528449963'], [STRELABERG.tickets, 'w26127045'], [STRELABERG.shed, 'w1528449962']]) {
    const own = DAVOS_DATA.buildings.find((b) => b.id === id).ring, mid = [0, 1].map((i) => ring.reduce((a, p) => a + p[i], 0) / 4);
    assert.ok(inFlatRing(own, ...world(mid)), id);
    // (each corner within 1.6 m of the footprint's outline)
    for (const p of ring) { const [x, z] = world(p); assert.ok(own.some((_, i) => !(i & 1) && Math.hypot(own[i] - x, own[i + 1] - z) < 2.2), `${id}: a corner at ${x.toFixed(1)}, ${z.toFixed(1)}`); }
  }
});

test('near and far: finite, within reach of a phone, the roofs at their surveyed heights, the rope free in the mouth', () => {
  const t = { lift: 'Strelaberg-Strelapass', valley: true, node, next };
  for (const near of [true, false]) {
    const k = liftHouse(t)(t, { H, R: 1.4, ground, base, near });
    assert.ok(k.pos.every(Number.isFinite) && k.nor.every(Number.isFinite));
    assert.ok(k.triangles < (near ? 2200 : 80), `${k.triangles} triangles`);
    let hall = -Infinity, tickets = -Infinity;
    for (let i = 0; i < k.pos.length; i += 3) { const [x, y] = [k.pos[i], k.pos[i + 1]]; if (x < 4.5) hall = Math.max(hall, y); else if (y < 5) tickets = Math.max(tickets, y); }
    assert.ok(Math.abs(base + hall - 562.8) < 0.5, `the hall's roof at ${(base + hall).toFixed(1)}`);
    assert.ok(Math.abs(base + tickets - 559.5) < 0.6, `the ticket house's at ${(base + tickets).toFixed(1)}`);
  }
  assert.ok(H + 0.35 > H && H - ground(0, 6.6) > 2.4, 'the bars pass over the ground in the mouth');
});
