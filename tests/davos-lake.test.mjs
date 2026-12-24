// The Davosersee drawn down in winter (js/davos-lake.js): its level through the year, its bed, what one stands on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TERRAIN, cameraGround, surfaceHeight } from '../js/terrain.js';
import { FULL, LOWEST, bedAt, inLake, lakeBed, layBed, levelAt, onLakeIce, setLakeLevel } from '../js/davos-lake.js';
import { SEASON_DAYS, YEAR_DAYS, YEAR_MINUTES, seasonAt } from '../js/game-clock.js';
import { groundOf } from '../js/vehicle-dynamics.js';

test('full all summer, falling through the winter to 1544 m, full again with the thaw, never in a jump', () => {
  let was = levelAt(0);
  for (let t = 0; t <= YEAR_MINUTES; t += 10) {
    const y = levelAt(t);
    assert.ok(y <= FULL + 1e-9 && y >= LOWEST - 1e-9 && Math.abs(y - was) < 0.2, `${t}: ${was} to ${y}`);
    was = y;
    if (seasonAt(t) === 'summer' && t % YEAR_MINUTES < (SEASON_DAYS - 1) * 1440 + 1200) assert.equal(y, FULL);
  }
  assert.ok(Math.abs(levelAt((YEAR_DAYS - 1) * 1440 + 360) - LOWEST) < 0.01);
  assert.ok(levelAt(SEASON_DAYS * 1440 + 720) < -4, 'to be seen on the first winter day already');
});

test('the bed: the map\'s deepest place, falling from every shore, nothing outside', () => {
  assert.ok(Math.abs(bedAt(1620.9, -2635.2) - (1505 - 1558)) < 1);
  assert.equal(bedAt(1000, -2600), FULL);
  let n = 0, dry = 0;
  for (let x = 1155; x < 2237; x += 12) for (let z = -3324; z < -2143; z += 12) if (inLake(x, z)) { n++; const y = bedAt(x, z); assert.ok(y <= FULL && y >= -53.1); if (y > LOWEST) dry++; }
  assert.ok(n > 3500 && dry / n > 0.2 && dry / n < 0.45, `${dry} of ${n} fall dry`);
});

test('in winter one goes down the bank onto the ice, in summer the lake is as the survey has it', () => {
  layBed(TERRAIN);
  const mid = [1620, -2630];
  setLakeLevel(FULL);
  assert.ok(Math.abs(surfaceHeight(...mid) - 0.4) < 0.05 && !onLakeIce(...mid));
  setLakeLevel(-10, true);
  assert.equal(surfaceHeight(...mid), -10);
  assert.ok(onLakeIce(...mid) && cameraGround(...mid, -9) === -10);
  // from the middle to the shore at Seebüel, step by step: never up by more than a car can follow
  let was = -10;
  for (let t = 0; t < 1; t += 0.002) {
    const x = mid[0] + (1960 - mid[0]) * t, z = mid[1] + (-3290 - mid[1]) * t;
    if (!inLake(x, z)) break;
    const y = surfaceHeight(x, z);
    assert.ok(y >= -10 && Math.abs(y - was) < 0.8 && y >= lakeBed(x, z) - 1e-9, `${x.toFixed(0)}, ${z.toFixed(0)}: ${was} to ${y}`);
    was = y;
  }
  setLakeLevel(FULL);
  assert.ok(groundOf('ice', { winter: true }).mu < 0.32);
});
