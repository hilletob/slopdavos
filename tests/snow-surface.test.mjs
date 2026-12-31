import test from 'node:test';
import assert from 'node:assert/strict';
import { LOIPE_LIFT, PISTE_LIFT, layOnSnow, snowLift } from '../js/snow-surface.js';
import { SKI_PISTES } from '../js/ski-pistes-data.js';
import { deepSnowAt } from '../js/missions-data-snow.js';
import { inFlatRing } from '../js/ring.js';
import { LOIPEN } from '../js/loipe-paths.js';
import { skiHeight, softSnow, standLift } from '../js/drawn-ground.js';
import { groundHeight, surfaceHeight } from '../js/terrain.js';

test('the height of the prepared snow: on the runs, on the practice slopes, on the Loipen, and gone at their edge', () => {
  const run = SKI_PISTES.runs.find((r) => r.id && r.groomed && r.pts.length > 20), i = 10, [ax, az, bx, bz] = run.pts.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az);
  const at = (o) => snowLift((ax + bx) / 2 - ((bz - az) / L) * o, (az + bz) / 2 + ((bx - ax) / L) * o);
  assert.equal(at(0), PISTE_LIFT);
  assert.equal(at(run.w / 2 - 0.6), PISTE_LIFT);
  let inside = 0;
  for (const a of SKI_PISTES.areas.filter((q) => q.groomed)) {
    const xs = a.ring.filter((_, k) => !(k % 2)), zs = a.ring.filter((_, k) => k % 2), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    for (let k = 0; k < 40; k++) {
      const x = x0 + (x1 - x0) * ((k * 0.618) % 1), z = z0 + (z1 - z0) * ((k * 0.414) % 1);
      if (!inFlatRing(a.ring, x, z) || (a.holes || []).some((h) => inFlatRing(h, x, z))) continue;
      inside++; assert.ok(Math.abs(snowLift(x, z) - PISTE_LIFT) < 1e-9); assert.equal(deepSnowAt(x, z), 0, 'groomed: no deep snow there');
    }
  }
  assert.ok(inside > 100, `${inside}`);
  assert.ok(LOIPEN.every((l) => snowLift(l.pts[0], l.pts[1]) >= LOIPE_LIFT - 1e-9));
  assert.equal(snowLift(-9000, -9000), 0);
});

test('a ski lies on the snow: on a hump on its middle, over a dip on its ends, never more than a finger in it', () => {
  const slope = (x, z) => 0.3 * z, hump = (x, z) => -0.05 * z * z, dip = (x, z) => 0.05 * z * z;
  const s = layOnSnow(slope, 0, 2, 0, 1, 0.7);
  assert.ok(Math.abs(s.pitch - 0.3) < 1e-9 && Math.abs(s.y - 0.6) < 1e-9);
  assert.ok(Math.abs(layOnSnow(hump, 0, 0, 0, 1, 0.7).y) < 1e-9);
  const d = layOnSnow(dip, 0, 0, 0, 1, 0.7);
  assert.ok(d.y > 0 && dip(0, 0.7) - d.y < 0.01);
});

test('the runs\' snow as it is drawn lies as high over the ground as the skis stand, in the hollows too', async () => {
  const { groomedPistes, PISTE_DRAPE } = await import('../js/ski-pistes.js'), { drapeOverlay, groundHeight } = await import('../js/terrain.js');
  let n = 0, off = 0;
  for (const flat of groomedPistes()) {
    const g = drapeOverlay(flat, PISTE_DRAPE), p = g.attributes.position.array;
    for (let i = 0; i < p.length; i += 9) {
      const x = (p[i] + p[i + 3] + p[i + 6]) / 3, y = (p[i + 1] + p[i + 4] + p[i + 7]) / 3, z = (p[i + 2] + p[i + 5] + p[i + 8]) / 3;
      n++; if (Math.abs(y - groundHeight(x, z) - PISTE_LIFT) > 0.03) off++;
    }
    g.dispose(); flat.dispose();
  }
  assert.ok(n > 100000 && off / n < 0.01, `${off} of ${n} pieces off the ground`);
});

test('skis stand on a summit\'s path where its bench comes up through the run, and on the run\'s snow beside it', () => {
  // (the way out of the Jakobshorn's station, where the SOS patrol starts: skiers were in it up to the hips)
  for (const [x, z] of [[1557.12, 2568.46], [1550, 2568]]) {
    const g = groundHeight(x, z), path = surfaceHeight(x, z, g);
    assert.ok(path > g + 0.4 && skiHeight(x, z) > path && skiHeight(x, z) < path + 0.15, `on the path at ${x}`);
  }
  const run = SKI_PISTES.runs.find((r) => r.groomed && r.pts.length > 20), x = (run.pts[10] + run.pts[12]) / 2, z = (run.pts[11] + run.pts[13]) / 2, g = groundHeight(x, z);
  if (surfaceHeight(x, z, g) <= g + 0.02) assert.ok(Math.abs(skiHeight(x, z) - g - PISTE_LIFT) < 1e-9, 'on the run');
});

test('what one stands on is what is drawn: a run\'s and a Loipe\'s snow in winter only, the street, the bare meadow', () => {
  const run = SKI_PISTES.runs.find((r) => r.id === 'w31065233').pts, x = (run[0] + run[2]) / 2, z = (run[1] + run[3]) / 2, base = surfaceHeight(x, z);
  assert.ok(Math.abs(standLift(x, z, base, true) - PISTE_LIFT) < 0.01);
  assert.ok(standLift(x, z, base, false) < PISTE_LIFT - 0.1, 'no snow in summer');
  assert.ok(softSnow(x, z), 'a run gives under the tracks');
  const street = [-1041.8, 273.6];
  assert.equal(standLift(...street, surfaceHeight(...street), true), standLift(...street, surfaceHeight(...street), false));
  assert.ok(standLift(...street, surfaceHeight(...street), true) > 0.05);
  assert.ok(!softSnow(...street), 'a street is driven hard');
  assert.equal(standLift(-9000, -4000, surfaceHeight(-9000, -4000), true), 0);
});
