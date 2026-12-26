import assert from 'node:assert/strict';
import test from 'node:test';

// tests/spot-markers.test.mjs — the zones and signs where something can be taken (js/spot-markers.js), the race round the buoys
const any = new Proxy(() => any, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : any), set: () => true });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => any }) };
const THREE = await import('three/webgpu');
const { ICONS, createSpotMarkers, drawSpotIcon, liftSpots, zoneGeometry } = await import('../js/spot-markers.js');
const { BUOYS, inWakeZone, nearestShore, rounding } = await import('../js/lake-sport-data.js');
const { inLake } = await import('../js/davos-lake.js');

function world(spots, quiet) {
  const me = { position: new THREE.Vector3(1000, 2, -1700) }, cm = { activeMode: 'person', getActiveEntity: () => me }, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), mapSystem = {};
  camera.position.set(1000, 4, -1690);
  const api = createSpotMarkers({ scene, controllerManager: cm, spots, quiet, mapSystem });
  return { me, cm, api, mapSystem, run(n = 30) { for (let i = 0; i < n; i++) api.update(1 / 30, camera); } };
}
const spot = (id, x, more) => ({ id, icon: 'chair', x, z: -1700, r: 4, y: 2, name: () => id, state: () => 'open', ...more });

test('a zone lights up while one stands in it; closed it does not; far away and in a mission there is none', () => {
  let state = 'open', quiet = false;
  const w = world([spot('a', 1000, { state: () => state }), spot('b', 1400)], () => quiet);
  w.run(); assert.deepEqual([...w.api.shown.keys()], ['a']);
  const a = w.api.shown.get('a'); assert.ok(a.active && a.zone.userData.on > 0.9); const open = a.sign.geometry;
  state = 'closed'; w.run(40); assert.ok(!a.active && a.zone.userData.on < 0.1 && a.zone.userData.shut === 1); assert.notEqual(a.sign.geometry, open);
  state = null; w.run(); assert.equal(w.api.shown.size, 0);
  state = 'open'; w.me.position.x = 1010; w.run(); assert.ok(!w.api.shown.get('a').active);
  quiet = true; w.run(1); assert.equal(w.api.group.visible, false);
});
test('a place that moves takes its zone along; never more than a few at once', () => {
  let x = 1000; const w = world([{ ...spot('m', 0), get x() { return x; } }]);
  w.run(); x = 1030; w.run(); assert.equal(w.api.shown.get('m').zone.position.x, 1030);
  const many = world(Array.from({ length: 20 }, (_, i) => spot(`s${i}`, 1000 + i))); many.run(); assert.ok(many.api.shown.size <= 6);
});
test('the pictures, the disc, the map', () => {
  for (const icon of ICONS) for (const shut of [false, true]) drawSpotIcon(any, icon, 20, shut);
  const g = zoneGeometry(1000, -1700, 4); for (const v of g.attributes.position.array) assert.ok(Number.isFinite(v));
  const w = world([spot('a', 1000)]), o = w.mapSystem.overlays[0], v = { w: 300, h: 300, toX: (q) => q - 1000, toY: (q) => q + 1700 };
  o.draw(any, v, false); assert.equal(o.hover(150, 150, v), 'a'); assert.equal(o.hover(10, 10, v), null);
});
test('the lifts: both stations, T-bars below only; on skis none for the way down', () => {
  let gear = false, on = null; const stop = { x: 1, z: 2 }, line = (id, more) => ({ id, name: id, kind: 'chair', stops: { valley: stop, top: stop }, open: (e) => e === 'valley', running: () => true, ...more });
  const L = line('l'), S = liftSpots({ lines: [L, line('t', { kind: 'tow', gearOnly: true })] }, { gear: () => gear, boarding: () => on });
  assert.deepEqual(S.map((s) => s.id), ['l-valley', 'l-top', 't-valley']); assert.deepEqual(S.map((s) => s.state()), ['open', 'closed', 'open']);
  gear = true; assert.equal(S[1].state(), null); on = { line: L, end: 'valley' }; assert.ok(S[0].active() && !S[1].active()); assert.ok(S.every((s) => ICONS.includes(s.icon)));
});
test('round the buoys: out on the water, a lap timed, the best kept', () => {
  for (const [x, z] of BUOYS.at) assert.ok(inLake(x, z) && nearestShore(x, z, {}).d > 40 && !inWakeZone(x, z));
  const c = { next: 0, from: null, last: null, best: null }, at = (i, t) => rounding(c, ...BUOYS.at[i], t);
  assert.equal(at(1, 0), null); assert.equal(at(0, 5), 'start'); assert.equal(at(0, 6), null); assert.equal(at(1, 30), 'mark'); assert.equal(at(2, 60), 'mark'); assert.equal(at(0, 95), 'lap'); assert.ok(c.last === 90 && c.best === 90 && c.record);
  at(1, 100); at(2, 110); at(0, 200); assert.ok(c.last === 105 && c.best === 90 && !c.record);
});
