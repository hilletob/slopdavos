import test from 'node:test';
import assert from 'node:assert/strict';
import { ThermalView, nearestThermal, setThermalView, thermalViewOn } from '../js/thermal-view.js';
import { FREE_THERMALS, PG, THERMALS, climbRadius, createFlight, freeThermals, polarSink, thermalAxis, thermalLift } from '../js/missions-data-paraglide.js';

const slope = (x, z) => 200 + x * 0.3 - z * 0.1; // (a face, not a plain: the column leans by the height over the ground right there)

test('the column shown is where the wing climbs: more lift than the wing sinks inside, less outside', () => {
  for (const th of FREE_THERMALS) for (const y of [900, 1200]) {
    const ground = (x, z) => slope(x - th.x, z - th.z), at = thermalAxis(th, 40, y, ground), r = climbRadius(th, 40);
    const lift = (d) => thermalLift(th, at.x + d, y, at.z, y - ground(at.x, at.z), 40);
    assert.ok(r > 40 && r < 90, `${th.id} ${r}`);
    assert.ok(lift(0) > th.w * 0.95, th.id);
    assert.ok(lift(r * 0.8) > polarSink(PG.trimV) && lift(r * 1.2) < polarSink(PG.trimV), th.id);
  }
});

test('nothing to see where nothing carries: at night, in weak air, or already under the cloud', () => {
  assert.equal(climbRadius({ ...THERMALS[0], w: 1.2 }, 0), 0);
  const f = { ...createFlight({ x: THERMALS[0].x + 300, z: THERMALS[0].z }), y: 900 };
  assert.equal(nearestThermal(freeThermals(23 * 60), f, slope), null);
  const near = nearestThermal(THERMALS, f, () => 200);
  assert.equal(near.th.id, 'rinerhorn'); assert.ok(near.d > 150 && near.d < 450);
  assert.ok(Math.sin(near.bearing) < 0, 'the arrow points back to it');
  assert.equal(nearestThermal(THERMALS, { ...f, y: PG.cloudBase - 50 }, slope), null);
});

test('the mode: on until switched off, kept on the device', () => {
  const box = new Map(), storage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
  assert.equal(thermalViewOn(storage), true);
  setThermalView(false, storage); assert.equal(thermalViewOn(storage), false);
  setThermalView(true, storage); assert.equal(thermalViewOn(storage), true);
});

test('the view: every column stands from its foot to the cloud; off, or without thermals, nothing is drawn', () => {
  const view = new ThermalView(THERMALS.length), f = { ...createFlight(), phase: 'air', y: 900 }, ground = () => 200;
  view.update(0.02, { on: true, thermals: THERMALS, f, near: nearestThermal(THERMALS, f, ground), groundAt: ground });
  assert.equal(view.group.visible, true);
  const p = view.columns.geometry.attributes.position; let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < p.count; i++) { assert.ok(Number.isFinite(p.getX(i))); lo = Math.min(lo, p.getY(i)); hi = Math.max(hi, p.getY(i)); }
  assert.deepEqual([lo, hi], [200, PG.cloudBase - 30]);
  for (const o of [{ on: false, thermals: THERMALS }, { on: true, thermals: [] }]) {
    view.update(0.02, { ...o, f, near: null, groundAt: ground });
    assert.equal(view.group.visible, false);
  }
});
