import assert from 'node:assert/strict';
import test from 'node:test';
import { PARKING_DATA } from '../js/parking-data.js';
import { WORLD_BOUNDS } from '../js/davos-frame.js';
import { lotPaint, lotRowsOf, rowBays } from '../js/ground-markings-area.js';

test('the car parks of Davos: surface lots and street-side parking with closed rings in the map', () => {
  assert.ok(PARKING_DATA.length > 50, `${PARKING_DATA.length} lots`);
  assert.ok(PARKING_DATA.some((l) => l.kind === 'surface') && PARKING_DATA.some((l) => l.kind === 'street'));
  const [minX, minZ, maxX, maxZ] = WORLD_BOUNDS;
  for (const lot of PARKING_DATA) {
    assert.ok(lot.ring.length >= 8 && lot.ring.length % 2 === 0, lot.id);
    const xs = lot.ring.filter((_, i) => i % 2 === 0), zs = lot.ring.filter((_, i) => i % 2 === 1);
    assert.ok(Math.max(...xs) >= minX && Math.min(...xs) <= maxX && Math.max(...zs) >= minZ && Math.min(...zs) <= maxZ, `${lot.id} in the map`);
  }
});

test('the bays painted in the aerial photo: plausible sizes inside their lots, the example lot by the Talstrasse read', () => {
  const read = PARKING_DATA.filter((l) => l.bays?.length);
  assert.ok(read.length >= 3, `${read.length} lots with painted bays`);
  for (const lot of read) {
    const xs = lot.ring.filter((_, i) => i % 2 === 0), zs = lot.ring.filter((_, i) => i % 2 === 1);
    for (const [x, z, angle, w, l, occupied] of lot.bays) {
      assert.ok(Number.isFinite(angle) && w >= 2 && w <= 3.6 && l >= 3.5 && l <= 6.6, `${lot.id}: ${w} × ${l}`);
      assert.ok(x > Math.min(...xs) - 3 && x < Math.max(...xs) + 3 && z > Math.min(...zs) - 3 && z < Math.max(...zs) + 3, `${lot.id} bay inside`);
      assert.ok(occupied === 0 || occupied === 1);
    }
  }
  // Davos Dorf, east of the Talstrasse-side buildings (LV95 2783158 / 1186802): four rows of angled bays
  const example = PARKING_DATA.find((l) => l.id === 'w218787358');
  assert.ok(example?.bays?.length >= 25, `${example?.bays?.length} bays`);
  assert.ok(rowBays(lotRowsOf(example)).length >= 25, 'and drawn in rows');
});

test('every open car park of some size has its rows of bays inside it', () => {
  const inside = (r, x, z) => { let on = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) on = !on; return on; };
  const area = (r) => { let a = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1]; return Math.abs(a / 2); };
  let bays = 0;
  for (const lot of PARKING_DATA) {
    if (lot.kind !== 'surface' || lot.id === 'w37056685') continue; // (the Seegalerie's laid out by hand, js/seegalerie-lot.js)
    const own = rowBays(lotRowsOf(lot));
    if (area(lot.ring) > 400) assert.ok(own.length >= 4, `${lot.id}: ${own.length} bays on ${area(lot.ring).toFixed(0)} m²`);
    for (const b of own) assert.ok(inside(lot.ring, b.x, b.z) || lotPaint(lot), `${lot.id}: a bay outside`);
    bays += own.length;
  }
  assert.ok(bays > 2000, `${bays} bays`);
});
