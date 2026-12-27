// The Loipe, the track and the Dammweg pass under the RhB's and the Hofstrasse's bridges at Islen (tools/ways-under-bridges.mjs)
import assert from 'node:assert/strict';
import test from 'node:test';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { groundHeight } from '../js/terrain.js';
import { PASSAGES, passagesInMap } from '../tools/ways-under-bridges.mjs';

const road = (id) => DAVOS_DATA.roads.find((r) => r.id === id), RAIL = DAVOS_DATA.railways.find((r) => r.id === 'w37334720'), STREET = road('w98778133');
/** Where two lines cross in plan: { x, z, y (of the first, by its heights) } */
function crossing(a, ys, b) {
  for (let i = 0; i + 3 < a.length; i += 2) for (let k = 0; k + 3 < b.length; k += 2) {
    const [ax, az, bx, bz] = a.slice(i, i + 4), [cx, cz, dx, dz] = b.slice(k, k + 4), rx = bx - ax, rz = bz - az, sx = dx - cx, sz = dz - cz, det = rx * sz - rz * sx;
    if (Math.abs(det) < 1e-9) continue;
    const t = ((cx - ax) * sz - (cz - az) * sx) / det, u = ((cx - ax) * rz - (cz - az) * rx) / det;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return { x: ax + rx * t, z: az + rz * t, y: ys[i / 2] + (ys[i / 2 + 1] - ys[i / 2]) * t };
  }
  return null;
}

test('both banks have headroom under both bridges, on firm level ground', () => {
  for (const [bridge, deep] of [[RAIL, 1.35], [STREET, 0.55]]) for (const p of PASSAGES) {
    const c = crossing(bridge.pts, bridge.ys, p.line.flatMap(([x, z]) => [x, z]));
    assert.ok(c, `${p.name} does not cross ${bridge.id}`);
    for (const [dx, dz] of [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]]) {
      const free = c.y - deep - groundHeight(c.x + dx, c.z + dz);
      assert.ok(free > 2.3 && free < 6, `${p.name} under ${bridge.id}: ${free.toFixed(2)} m`);
    }
  }
});

test('the ways are on the map there: the Loipe and the track on the south bank, the Dammweg on the north bank', () => {
  const loipe = DAVOS_DATA.loipen.find((l) => l.id === 'w105587106');
  for (const pts of [loipe.pts, road('w467202696_s').pts, road('w467204391').pts]) for (const b of [STREET]) assert.ok(crossing(b.pts, b.ys, pts));
  for (const pts of [loipe.pts, road('w467202696_s').pts, road('w467204391').pts]) assert.ok(crossing(RAIL.pts, RAIL.ys, pts) || crossing(RAIL.pts, RAIL.ys, road('w99062213').pts));
});

test('the ramp up to the street begins on the bridge\'s deck and ends on the Dammweg', () => {
  const ramp = road('w957801440'), [x, z] = ramp.pts, [ex, ez] = ramp.pts.slice(-2);
  assert.ok(ramp.solid && ramp.bridge);
  const [ax, az, bx, bz] = STREET.pts, t = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2);
  assert.ok(Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z) < STREET.width / 2 + STREET.verge);
  assert.ok(Math.abs(STREET.ys[0] + (STREET.ys[1] - STREET.ys[0]) * t - ramp.ys[0]) < 0.15);
  assert.ok(Math.abs(ramp.ys.at(-1) - groundHeight(ex, ez)) < 0.3);
});

test('the rails run over the bridge at one grade, without a corner', () => {
  const g = [], h = [];
  for (let i = 0; i + 1 < RAIL.ys.length; i++) { const dx = RAIL.pts[i * 2 + 2] - RAIL.pts[i * 2], dz = RAIL.pts[i * 2 + 3] - RAIL.pts[i * 2 + 1]; g.push((RAIL.ys[i + 1] - RAIL.ys[i]) / Math.hypot(dx, dz)); h.push(Math.atan2(dx, dz)); }
  assert.ok(Math.max(...g) - Math.min(...g) < 0.008, g.map((v) => v.toFixed(3)).join());
  for (let i = 1; i < h.length; i++) { const d = Math.abs(h[i] - h[i - 1]); assert.ok(Math.min(d, 2 * Math.PI - d) < 0.16, `${i}: ${d}`); }
});

test('done once: the map as built is left alone', () => assert.deepEqual(passagesInMap(structuredClone(DAVOS_DATA)), []));
