import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/subways.js';
import { SUBWAYS } from '../js/subways-data.js';
import { NARROWS, closedUp, narrowAt } from '../js/loipe-narrows.js';
import { LOIPEN } from '../js/loipe-paths.js';
import { loipeSurfaces } from '../js/loipen.js';
import { snowOver } from '../js/drawn-ground.js';
import { groundHeight, trailFloor } from '../js/terrain.js';

const leg = SUBWAYS.find((q) => q.id === 'clavadel').legs[0], axis = leg.pts.flatMap(([x, z]) => [x, z]);
const n = NARROWS[0], mid = [n.ax + n.ux * n.len * 0.5, n.az + n.uz * n.len * 0.5];
// (m from (x, z) to a line)
const near = (pts, x, z) => { let d = Infinity; for (let i = 2; i < pts.length; i += 2) { const [ax, az, bx, bz] = pts.slice(i - 2, i + 2), L2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1, k = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L2)); d = Math.min(d, Math.hypot(ax + (bx - ax) * k - x, az + (bz - az) * k - z)); } return d; };

test('one Loipe runs through the underpass at the Clavadelerstrasse, along its middle', () => {
  for (let s = 0; s <= n.len; s += 2) {
    const x = n.ax + n.ux * s, z = n.az + n.uz * s, on = LOIPEN.filter((t) => near(t.pts, x, z) < 1.5);
    assert.deepEqual(on.map((t) => t.id), ['w467182585'], `${s} m`);
    assert.ok(near(on[0].pts, x, z) < 0.45, `${s} m: ${near(on[0].pts, x, z)}`);
  }
});

test('it closes up before the opening: inside its walls there, as groomed elsewhere, the classic track as wide as ever', () => {
  assert.equal(narrowAt(0, 0), null);
  assert.equal(closedUp(2.6, 3.25, 0, 0), 2.6);
  assert.ok(Math.abs(closedUp(3.25, 3.25, ...mid) - n.half) < 1e-9 && n.half < 2.35);
  assert.ok(Math.abs(closedUp(2.6 + 0.115, 3.25, ...mid) - closedUp(2.6 - 0.115, 3.25, ...mid) - 0.23) < 1e-6);
  for (let s = -25, last = null; s < n.len + 25; s += 0.5) { const o = closedUp(-3.25, 3.25, n.ax + n.ux * s, n.az + n.uz * s); assert.ok(last === null || Math.abs(o - last) < 0.1); last = o; }
});

test('its tracks lie on the floor all through, and who walks there stands on them, not up at the street', () => {
  const rows = new Map();
  for (const m of loipeSurfaces()) {
    const p = m.geometry.attributes.position; if (/depth/.test(m.name)) continue;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) - n.ax, z = p.getZ(i) - n.az, s = x * n.ux + z * n.uz, v = z * n.ux - x * n.uz;
      if (s < 0.5 || s > n.len - 0.5 || Math.abs(v) > 3.4) continue;
      const d = near(axis, p.getX(i), p.getZ(i));
      assert.ok(d < leg.half, `${d} m from the middle`); // (the walls follow the way's own slight bends)
      const y = trailFloor(p.getX(i), p.getZ(i));
      assert.ok(p.getY(i) - y > 0.1 && p.getY(i) - y < 0.2, `${s.toFixed(1)} m: ${p.getY(i) - y}`);
      rows.set(Math.round(s), true);
    }
  }
  assert.ok(rows.size >= n.len - 3, `${rows.size} of ${n.len}`);
  const floor = trailFloor(...mid);
  assert.ok(floor < groundHeight(...mid) - 2);
  assert.ok(Math.abs(snowOver(...mid, floor) - 0.16) < 0.03);
  assert.equal(snowOver(...mid, groundHeight(...mid)), 0);
});
