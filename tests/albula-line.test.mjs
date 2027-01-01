import test from 'node:test';
import assert from 'node:assert/strict';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { deckHeight, groundHeight, railTunnelHeight } from '../js/terrain.js';
import { buildAlbula, buildLine, project, routePoint } from '../js/rhb-route.js';
import { LANDWASSER, SCHMITTENTOBEL } from '../js/landwasser-viadukt-data.js';
import { viaductGeometry } from '../js/viaduct.js';
import { UNIT_LENGTH } from '../js/rhb-model.js';

const albula = buildAlbula(DAVOS_DATA.railways, DAVOS_DATA.stations), davos = buildLine(DAVOS_DATA.railways, DAVOS_DATA.stations);

test('the Albula line runs over the viaduct to Filisur on tracks of its own', () => {
  assert.deepEqual(albula.stations.map((s) => s.name), ['Schmitten GR Landwasserviadukt', 'Filisur']);
  assert.ok(albula.south.len > 3900 && Math.abs(albula.south.len - albula.north.len) < 5);
  for (let s = 0; s < albula.south.len; s += 4) { const p = routePoint(albula.south, s), d = project(davos.south, p.x, p.z).d; assert.ok(d > 4, `${s}: ${d.toFixed(1)} m from the Davos line`); }
});

test('the rails keep an even height from the viaduct into its tunnel and out again', () => {
  let last = null, tunnels = 0;
  for (let s = 940; s < 1800; s += 2) {
    const p = routePoint(albula.south, s), t = railTunnelHeight(p.x, p.z), d = deckHeight(p.x, p.z), y = p.tunnel ? t : d === d ? d : groundHeight(p.x, p.z);
    if (p.tunnel) tunnels++;
    assert.ok(Number.isFinite(y), `${s}`);
    if (last !== null) assert.ok(Math.abs(y - last) < 0.45, `${s}: a step of ${(y - last).toFixed(2)} m`);
    last = y;
  }
  assert.ok(tunnels > 100);
});

for (const [V, arches, span, height] of [[LANDWASSER, 6, 17, [60, 70]], [SCHMITTENTOBEL, 7, 15, [30, 38]]]) test(`${V.name}: its arches, its height, its piers down in the ground`, () => {
  assert.equal(V.ARCHES.length, arches);
  for (const a of V.ARCHES) assert.ok(Math.abs(a.to - a.from - span) < 1e-9 && a.rise === span / 2, a.name);
  let low = Infinity;
  for (let s = 0; s < V.LINE.len; s++) { const [x, , z] = V.place(s, 0, 0); low = Math.min(low, groundHeight(x, z) - V.deckAt(s)); }
  assert.ok(-low > height[0] && -low < height[1], `${(-low).toFixed(1)} m high`);
  const { geometry, colliders, stats } = viaductGeometry(V, groundHeight), p = geometry.attributes.position.array;
  assert.ok(p.every(Number.isFinite) && stats.triangles < 15000, `${stats.triangles} triangles`);
  for (const [i, q] of stats.piers.entries()) { const [x, , z] = V.place((V.PIERS[i].from + V.PIERS[i].to) / 2, 0, 0); assert.ok(q.foot < groundHeight(x, z) - 1 && q.height > 1, `pier ${i}`); }
  assert.ok(colliders.length > 30);
});

test('trains turn round at Filisur\'s platform, and no car ever jumps', async () => {
  const canvas = new Proxy({}, { get: (o, k) => (k === 'measureText' ? () => ({ width: 10 }) : o[k] ?? (() => ({ addColorStop() {} }))), set: (o, k, v) => ((o[k] = v), true) });
  globalThis.document ??= { createElement: () => ({ getContext: () => canvas }) };
  const THREE = await import('three'), { buildRhB } = await import('../js/rhb.js'), rhb = buildRhB(new THREE.Scene()), n = rhb.bodies.length / rhb.trains.length;
  assert.deepEqual(rhb.trains.map((t) => t.on.id), ['davos', 'davos', 'albula']);
  const cars = (i) => rhb.bodies.slice(i * n, (i + 1) * n).map((b) => (b.x > 1e6 ? null : { x: b.x, z: b.z }));
  const near = (a, b, d) => !a || !b || Math.hypot(a.x - b.x, a.z - b.z) < d;
  let before = rhb.trains.map((_, i) => cars(i)), turned = 0, called = 0;
  for (let k = 0; k < 24000; k++) {
    const dirs = rhb.trains.map((t) => t.dir), there = rhb.trains.map((t) => rhb.stationOf(t)?.name);
    rhb.update(0.1, { total: 600 });
    rhb.trains.forEach((t, i) => {
      const now = cars(i), was = before[i];
      const back = t.dir !== dirs[i];
      assert.ok(now.every((c, j) => near(c, was[back ? n - 1 - j : j], back ? 0.6 : 3)), `train ${i} at ${t.s.toFixed(0)}`);
      if (back && t.off <= 0) { turned++; assert.equal(there[i], 'Filisur'); assert.equal(rhb.stationOf(t)?.name, 'Filisur', 'it stands at the platform as it did'); }
      if (t.on.id === 'albula' && there[i] === 'Schmitten GR Landwasserviadukt' && t.dwell > 0) called++;
      before[i] = now;
    });
  }
  assert.ok(turned >= 1 && called > 0, `${turned} turns`);
  assert.ok(UNIT_LENGTH > 70);
});
