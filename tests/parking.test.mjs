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

// --- The parked cars as they are drawn: one far mesh per body, the near ones in full (js/parking.js) -------------------
test('a parked car keeps its place in the far mesh through everything that happens to it', async () => {
  const THREE = await import('three/webgpu');
  const { buildParking, lotCars, takeLotBay, returnLotBay, paintLotCar } = await import('../js/parking.js');
  // (the car parks round Bahnhof Davos Platz, and one far off)
  const region = { all: false, owns: (x, z) => Math.hypot(x + 660, z - 442) < 700 || Math.hypot(x + 3600, z - 5710) < 600 };
  const scene = new THREE.Scene(), parking = buildParking(scene, region), { group } = parking;
  const clock = performance.now;
  let now = clock.call(performance);
  const look = (x, y, z) => { performance.now = () => (now += 1000); try { parking.update({ x, y, z }); } finally { performance.now = clock; } };
  const far = group.children.filter((m) => / far$/.test(m.name)), nearMeshes = group.children.filter((m) => / near$/.test(m.name));
  assert.ok(far.length <= 6 && far.every((m) => m.userData.dynamic) && nearMeshes.every((m) => m.userData.dynamic), 'a mesh per body, none of them recorded');
  const mesh = (c) => far.find((m) => m.name === `Parked ${c.kind} far`), m4 = new THREE.Matrix4();
  const drawnFar = (c) => { if (c.slot < 0) return false; mesh(c).getMatrixAt(c.slot, m4); return Math.abs(m4.elements[12] - c.matrix.elements[12]) < 1e-3 && m4.determinant() > 0.5; };
  const colour = (c) => [...mesh(c).geometry.attributes.paintColor.array.slice(c.slot * 3, c.slot * 3 + 3)];
  const all = [...parking.colliders].map((c) => c.loose).filter(Boolean), here = all.filter((c) => c.z < 3000), away = all.filter((c) => c.z > 3000);
  assert.ok(here.length > 50 && away.length > 0);

  look(-660, 200, 442); // (from the air: every one of them far)
  const inReach = here.filter((c) => c.slot >= 0);
  assert.ok(inReach.length > 50 && inReach.every(drawnFar), 'each at its own place');
  assert.equal(new Set(inReach.map((c) => c.kind + c.slot)).size, inReach.length, 'no two in one place');
  assert.equal(far.reduce((n, m) => n + m.count, 0), all.filter((c) => c.slot >= 0).length);
  assert.ok(away.every((c) => c.slot < 0), 'the other valley end is not drawn');
  assert.ok(inReach.every((c) => { const p = colour(c); return p.every((v, i) => Math.abs(v - c.paint[i]) < 1e-6); }), 'in its own paint');

  const car = inReach[0], controllers = { addColliders() {}, removeColliders() {}, rebucketCollider: (c, move) => move() };
  look(car.x, car.y + 2, car.z);
  assert.ok(car.near && car.nearSlot >= 0 && !drawnFar(car), 'close by: the full car, its far one hidden');
  look(-660, 200, 442);
  assert.ok(!car.near && drawnFar(car));
  // driven off (the player's or the traffic's), and another one parked in its bay
  takeLotBay(car.key, controllers);
  assert.ok(!drawnFar(car), 'an empty bay');
  look(-660, 201, 442);
  paintLotCar(car, [0.25, 0.5, 0.75]);
  returnLotBay(car.key, controllers);
  assert.ok(drawnFar(car));
  assert.deepEqual(colour(car), [0.25, 0.5, 0.75]);
  // shoved
  car.x += 1.5; car.moved(car, controllers);
  assert.ok(drawnFar(car));
  // the same out of reach: nothing to draw, nothing thrown, and right once it comes back
  look(-3600, 0, 5710);
  assert.ok(car.slot < 0 && away.some((c) => c.slot >= 0));
  paintLotCar(car, [0.75, 0.5, 0.25]);
  car.x += 1; car.moved(car, controllers);
  takeLotBay(car.key, controllers); returnLotBay(car.key, controllers);
  look(-660, 200, 442);
  assert.ok(drawnFar(car));
  assert.deepEqual(colour(car), [0.75, 0.5, 0.25]);
  parking.dispose();
  assert.equal(lotCars.get(car.key), null);
});
