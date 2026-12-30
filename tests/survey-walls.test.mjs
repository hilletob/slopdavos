import test from 'node:test';
import assert from 'node:assert/strict';
import { SURVEY_STAIRS, SURVEY_WALLS } from '../js/survey-walls-data.js';
import { solidAt, standing, wallColliders } from '../js/survey-walls.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { groundHeight } from '../js/terrain.js';

test('the surveyed walls stand in the ground, at a wall\'s height', () => {
  assert.ok(SURVEY_WALLS.length > 2000 && SURVEY_STAIRS.length > 5);
  for (const w of SURVEY_WALLS) {
    const [ax, az, bx, bz, t, ya, yb, kind] = w;
    assert.ok(w.every(Number.isFinite) && t >= 0.15 && t <= 1.5 && (kind === 0 || kind === 1), String(w));
    assert.ok(ya - groundHeight(ax, az) < 6.5 && yb - groundHeight(bx, bz) < 6.5, `too high at ${ax}, ${az}`);
  }
});

test('no surveyed wall stands on a carriageway', () => {
  const on = [];
  const roads = DAVOS_DATA.roads.filter((r) => !r.tunnel && !r.bridge && !/^(footway|path|cycleway|steps|track|pedestrian)$/.test(r.kind) && r.pts.some((v, i) => !(i % 2) && v > -950 && v < -150 && r.pts[i + 1] > -450 && r.pts[i + 1] < 300));
  for (const [ax, az, bx, bz] of SURVEY_WALLS) {
    const x = (ax + bx) / 2, z = (az + bz) / 2;
    for (const r of roads) for (let i = 2; i < r.pts.length; i += 2) {
      const [px, pz, qx, qz] = r.pts.slice(i - 2, i + 2), dx = qx - px, dz = qz - pz, f = Math.max(0, Math.min(1, ((x - px) * dx + (z - pz) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(px + dx * f - x, pz + dz * f - z) < r.width / 2 - 0.2) on.push([x, z, r.name]);
    }
  }
  assert.deepEqual(on, []);
});

test('a wall gives way to what stands there already, and its collider follows its line', () => {
  const w = [0, 0, 4, 4, 0.3, 2, 2, 0], [c] = wallColliders([w], () => 0);
  const solid = solidAt([c]);
  assert.ok(solid(2, 2, 1) && !solid(3.5, 0.5, 1) && !solid(2, 2, 9));
  assert.equal(standing([w], solid).length, 0);
  assert.equal(standing([[10, 0, 14, 0, 0.3, 2, 2, 0]], solid).length, 1);
});
