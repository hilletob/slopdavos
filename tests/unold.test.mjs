import assert from 'node:assert/strict';
import test from 'node:test';
import { UNOLD as U, inset, onWall, wallFrame } from '../js/unold-data.js';
import { pointInRing, ringArea2 } from '../js/spital-data.js';
import { groundHeight } from '../js/terrain.js';

// tests/unold.test.mjs — the Nino Unold garage in Davos Dorf (js/unold.js)
const solid = (x, z) => pointInRing(U.outline, x, z);

test('the plan: every ring runs outwards, the windows on their walls and clear of each other, the canopy open to walk under', () => {
  for (const r of [...U.blocks.map((b) => b.ring), U.hall.roof, U.terrace.ring, U.porch.ring, ...U.boxes.map((b) => b.ring), U.outline]) assert.ok(ringArea2(r) < 0);
  for (const b of U.blocks) {
    const R = inset(b.ring, U.eaves);
    assert.equal(b.walls.length, R.length);
    b.walls.forEach((w, i) => {
      const L = wallFrame(R[i], R[(i + 1) % R.length]).len, spans = (w.wins || []).map(([s, k]) => [s - (k === 'big' ? 0.88 : 0.5), s + (k === 'big' ? 0.88 : 0.5)]).sort((p, q) => p[0] - q[0]);
      spans.forEach(([a, z], k) => { assert.ok(a > 0 && z < L, `wall ${i}: a window off it (${a} … ${z} of ${L})`); if (k) assert.ok(a > spans[k - 1][1], `wall ${i}: two windows in one place`); });
    });
    for (const [x, z] of R) assert.ok(b.top - groundHeight(x, z) > 11 && b.top - groundHeight(x, z) < 14.5);
  }
  const F = wallFrame(U.hall.roof[0], U.hall.roof[1]);
  for (let s = 6; s < F.len - 1; s += 1) assert.ok(!solid(...onWall(F, s, -0.5)), 'under the canopy one walks');
  for (const p of [...U.chargers, ...U.flags, U.pylon.at, ...U.bays.flatMap((b) => b.lines.flat())]) assert.ok(!solid(...p));
  for (const s of U.signs) assert.ok(s.s >= 0 && s.s + s.w <= wallFrame(...s.on).len);
});

test('built: finite, few meshes, no wall hanging in the air', async () => {
  const noop = () => {}, ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu'), { buildUnold } = await import('../js/unold.js'), { group, colliders } = buildUnold(new THREE.Scene());
  assert.equal(colliders.length, 3);
  let tris = 0, high = -Infinity;
  for (const m of group.children) {
    const p = m.geometry.attributes.position; tris += p.count / 3;
    for (let i = 0; i < p.count; i++) { assert.ok(Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i)), m.name); high = Math.max(high, p.getY(i)); }
  }
  assert.ok(group.children.length <= 8, group.children.map((m) => m.name).join()); assert.ok(tris < 12000, `${tris} triangles`); assert.ok(high > 16.5 && high < 17.5);
  // (under every stretch of the blocks' walls there is a wall, the showroom's roof or a lower wing)
  const under = [U.hall.roof, U.outline, ...U.boxes.map((b) => b.ring)];
  for (const b of U.blocks) { const R = inset(b.ring, U.eaves); R.forEach((p, i) => { const F = wallFrame(p, R[(i + 1) % R.length]); if ((b.walls[i].foot ?? b.low) > 3) for (let s = 0.2; s < F.len; s += 0.5) assert.ok(under.some((r) => pointInRing(r, ...onWall(F, s, -0.1))), `wall ${i} over nothing`); }); }
});
