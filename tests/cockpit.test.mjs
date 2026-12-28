import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three/webgpu';
import {
  dialMax, dialSteps, dialAngle, t3Angle, DIAL_HALF, shownKmh, revs, seatPitch, cabin, CLUSTER_DROP, WHEEL_TOP,
  T3_COCKPIT, carCockpit, pv5Cockpit, bonnetOf, busCockpit, PLOUGH_COCKPIT, QUAD_COCKPIT, seatOf, roofSeat,
  lorryCockpit, BIO_COCKPIT, AMBULANCE_COCKPIT, LORRY_COCKPIT, TIPPER_COCKPIT, TIPPER_SHELL, SNOWCAT_COCKPIT, RHB_COCKPIT, HELI_COCKPIT, BIKE_COCKPIT, CARGOBIKE_COCKPIT, openSeat, workSeat
} from '../js/cockpit-specs.js';
import { BIO_LORRY, CAB, LORRY, PLOUGH_LORRY } from '../js/lorry-shape.js';
import { AMBULANCE_BODY } from '../js/ambulance-body.js';
import { VEHICLE_SPECS } from '../js/vehicle-specs.js';
import { BODY_SPECS } from '../js/actor-models.js';
import { PV5_KINDS } from '../js/kia-pv5-shape.js';
import { createCockpits, registerCockpit, registerSeat, Sculpt, LAMP } from '../js/cockpit.js';
import { DASHES } from '../js/cockpit-dashes.js';

const read = (path, encoding = 'utf8') => readFileSync(new URL(`../${path}`, import.meta.url), encoding);
const DEG = Math.PI / 180;
const TRAFFIC = ['sedan', 'taxi', 'hatch', 'suv', 'truck', 'sport', 'gt'];
const VANS = Object.keys(PV5_KINDS).map((k) => pv5Cockpit(k));
const cars = () => TRAFFIC.map((type) => [type, BODY_SPECS[type], carCockpit(type, BODY_SPECS[type], { paint: [0.5, 0.04, 0.03] })]);

test('the speedometer: a round scale with air over the top speed, the needle from 8 to 4 o\'clock', () => {
  // (the T3's 130 km/h, a traffic car's 148, the patrol car's 166, the lorry's 86, the bus's 58, the quad's 76)
  assert.deepEqual([130, 147.6, 165.6, 86.4, 57.6, 75.6].map(dialMax), [160, 180, 200, 120, 80, 100]);
  assert.equal(dialMax(0), 20);
  assert.equal(dialMax(900), 300);
  assert.equal(dialAngle(0, 160), DIAL_HALF);
  assert.equal(dialAngle(160, 160), -DIAL_HALF);
  assert.equal(dialAngle(80, 160), 0, 'half the scale: straight up');
  assert.equal(dialAngle(999, 160), -DIAL_HALF, 'never past the end');
  assert.equal(dialAngle(-5, 160), DIAL_HALF);
  assert.ok(dialAngle(50, 160) > dialAngle(60, 160), 'clockwise as the speed rises');
  for (const max of [20, 40, 60, 80, 100, 120, 160, 180, 200, 240, 300]) {
    const s = dialSteps(max);
    assert.ok(Number.isInteger(max / s.minor) && Number.isInteger(s.major / s.minor) && Number.isInteger(s.label / s.major), `scale ${max}`);
    assert.ok(max / s.label <= 8, `scale ${max}: figures that have room`);
  }
  // (two three-digit figures do not crowd at the top: one stands there)
  for (const max of [160, 200, 240]) assert.equal((max / dialSteps(max).label) % 2, 0, `scale ${max}`);
  assert.equal(dialSteps(180).label, 40);
});

test('the needle shows the HUD\'s speed; the rev counter is made up from it', () => {
  assert.equal(Math.round(shownKmh(10)), 36);
  assert.equal(shownKmh(-5), 18, 'reversing counts as speed');
  assert.match(read('js/main.js'), /Math\.round\(Math\.abs\(.*activeEnt\.speed.*\* 3\.6\)/, 'the HUD: |speed| x 3.6');
  assert.ok(revs(0, 36) > 0.08 && revs(0, 36) < 0.2, 'idling at a standstill');
  for (let v = 0; v <= 40; v += 0.5) { const r = revs(v, 36); assert.ok(r > 0 && r < 0.85, `revs at ${v} m/s`); }
  assert.ok(revs(3, 36) > revs(0, 36), 'climbing as it pulls away');
});

test('the camera\'s pitch from a seat: a little down at rest, bounded', () => {
  assert.ok(seatPitch(0.09) < -3 * DEG && seatPitch(0.09) > -8 * DEG);
  assert.ok(seatPitch(-0.32) > 8 * DEG && seatPitch(-0.32) < 20 * DEG);
  assert.ok(seatPitch(0.68) < -20 * DEG && seatPitch(0.68) > -35 * DEG);
});

test('the T3: the seat on the left over the front axle, the same seat in the mode\'s camera spec', () => {
  assert.deepEqual(VEHICLE_SPECS.car.camera.pov.seat, T3_COCKPIT.seat);
  const [x, y, z] = T3_COCKPIT.seat;
  assert.ok(x > 0.3 && x < VEHICLE_SPECS.car.box.halfW - 0.3, 'left-hand drive: +x');
  assert.ok(y > 1.3 && y < 1.79, 'in the windows\' band');
  assert.ok(z > 0.9 && z < 1.7, 'forward control');
  assert.equal(T3_COCKPIT.bonnet, null, 'no bonnet to see');
  // (its speedometer's own scale: 20 to 180, 100 at the top; the needle on its pin at rest)
  assert.equal(t3Angle(100), 0);
  assert.ok(Math.abs(t3Angle(20) - 130 * DEG) < 1e-9 && Math.abs(t3Angle(180) + 130 * DEG) < 1e-9);
  assert.ok(t3Angle(0) > t3Angle(20) && t3Angle(0) === t3Angle(10) && t3Angle(400) > -140 * DEG);
  assert.ok(T3_COCKPIT.cluster.width > 0.36 * T3_COCKPIT.cluster.scale && T3_COCKPIT.extras.includes('t3'), 'its own broad binnacle');
});

test('every traffic body: the eye under the roof behind the windscreen, on the left, the body\'s bonnet ahead', () => {
  for (const [type, spec, c] of cars().filter(([t]) => t !== 'truck')) {
    const [x, y, z] = c.seat, cab = spec.cabin;
    assert.equal(c.kind, 'cabin');
    assert.ok(x > 0.3 && x < c.halfW - 0.2, `${type}: on the left, inside the door`);
    assert.ok(y < c.roof - 0.12 && y > c.belt + 0.1, `${type}: between the belt line and the roof`);
    assert.ok(z < cab.roofFront - 0.1 && z > c.back.z + 0.15, `${type}: under the roof, ahead of the rear end`);
    assert.ok(c.screen.z0 > z + 0.4, `${type}: the windscreen's foot ahead`);
    assert.ok(c.floor < c.belt - 0.5 && c.roofHalfW <= c.halfW, type);
    assert.ok(c.bonnet.length >= 3, `${type}: a bonnet`);
    for (let i = 1; i < c.bonnet.length; i++) assert.ok(c.bonnet[i][0] > c.bonnet[i - 1][0], `${type}: bonnet stations run ahead`);
    for (const [bz, hw, by] of c.bonnet) {
      assert.ok(bz >= cab.cowl && bz <= spec.zFront && hw > 0.5 && hw < 1.25, `${type}: bonnet within the body`);
      assert.ok(by < y - 0.15, `${type}: the bonnet lies under the line of sight`);
    }
    assert.deepEqual(c.paint, [0.5, 0.04, 0.03]);
    assert.ok(DASHES[c.look], `${type}: a dashboard of its own`);
  }
  const [sedan, truck] = [carCockpit('sedan', BODY_SPECS.sedan), carCockpit('truck', BODY_SPECS.truck)];
  assert.ok(truck.seat[1] > sedan.seat[1] + 0.8, 'the lorry\'s seat is high');
  assert.equal(truck.back.kind, 'wall');
  assert.ok(truck.wheel.rake > sedan.wheel.rake + 0.4 && truck.wheel.radius > sedan.wheel.radius, 'a big flat wheel');
  assert.equal(carCockpit('unknown', BODY_SPECS.sedan).key, carCockpit('sedan', BODY_SPECS.sedan).key, 'an unknown kind sits as in the estate');
});

test('each kind of vehicle has its own dashboard; the VW T3\'s is the cockpit\'s own', () => {
  const looks = { estate: carCockpit('sedan', BODY_SPECS.sedan), hatch: carCockpit('hatch', BODY_SPECS.hatch), suv: carCockpit('suv', BODY_SPECS.suv), limousine: carCockpit('taxi', BODY_SPECS.taxi), sport: carCockpit('sport', BODY_SPECS.sport), gt: carCockpit('gt', BODY_SPECS.gt),
    electric: pv5Cockpit('pv5'), bus: busCockpit(), lorry: LORRY_COCKPIT, plough: PLOUGH_COCKPIT, tipper: TIPPER_COCKPIT, van: AMBULANCE_COCKPIT, groomer: SNOWCAT_COCKPIT, rail: RHB_COCKPIT };
  for (const [look, c] of Object.entries(looks)) assert.equal(c.look, look, c.key);
  assert.deepEqual(Object.keys(DASHES).sort(), Object.keys(looks).sort(), 'none without a vehicle');
  assert.equal(BIO_COCKPIT.look, 'lorry');
  assert.equal(T3_COCKPIT.look, undefined);
  for (const c of [BIKE_COCKPIT, CARGOBIKE_COCKPIT]) assert.equal(c.look, 'bike');
});

test('the liveries: the patrol car\'s blue lamp, the taxi\'s meter; one interior a kind of body', () => {
  const police = carCockpit('sedan', BODY_SPECS.sedan, { police: true }), plain = carCockpit('sedan', BODY_SPECS.sedan);
  assert.ok(police.extras.includes('blue') && !plain.extras.includes('blue'));
  assert.notEqual(police.key, plain.key);
  assert.ok(carCockpit('taxi', BODY_SPECS.taxi).extras.includes('taximeter'));
  assert.notEqual(carCockpit('taxi', BODY_SPECS.taxi).key, plain.key);
  assert.equal(carCockpit('sedan', BODY_SPECS.sedan, { paint: [1, 0, 0] }).key, plain.key, 'the paint is not the key: the bonnet is repainted');
  assert.ok(pv5Cockpit('pv5', { taxi: true }).extras.includes('taximeter') && pv5Cockpit('pv5', { taxi: true }).key !== pv5Cockpit('pv5').key);
  assert.equal(new Set(TRAFFIC.map((t) => carCockpit(t, BODY_SPECS[t]).key)).size, TRAFFIC.length);
});

test('a cabin\'s layout: the pod under the line of sight and behind the glass, the rim under the pod, the dash under both', () => {
  const all = [T3_COCKPIT, PLOUGH_COCKPIT, BIO_COCKPIT, AMBULANCE_COCKPIT, SNOWCAT_COCKPIT, RHB_COCKPIT, busCockpit(), busCockpit({ halfL: 5.35 }), ...VANS, ...cars().map(([, , c]) => c)];
  for (const c of all) {
    const [sx, sy, sz] = c.seat, P = c.cluster, s = c.screen;
    // (the train's desk has no wheel: the numbers of a car's stand in for the checks below)
    const W = c.wheel || T3_COCKPIT.wheel;
    if (!c.wheel) assert.equal(c.key, 'rhb');
    assert.equal(P.at[0], sx, `${c.key}: the pod straight ahead of the driver`);
    const ahead = P.at[2] - sz, drop = sy - P.at[1];
    assert.ok(ahead > 0.4 && ahead <= 0.67, `${c.key}: the pod ${ahead.toFixed(2)} m ahead`);
    assert.ok(Math.abs(Math.atan2(drop, ahead) - CLUSTER_DROP) < 1e-9);
    // the pod's upper edge stays inside the windscreen
    const top = P.at[1] + P.height / 2, glassZ = s.z0 + (s.z1 - s.z0) * Math.min(1, Math.max(0, (top - s.y0) / (s.y1 - s.y0)));
    assert.ok(P.at[2] < glassZ, `${c.key}: the pod behind the glass`);
    // the top of the wheel's rim, seen from the eye, under the pod's lower edge
    const rimAhead = W.at[2] - sz + W.radius * Math.sin(W.rake), rimDrop = sy - (W.at[1] + W.radius * Math.cos(W.rake));
    if (c.wheel) assert.ok(Math.abs(Math.atan2(rimDrop, rimAhead) - WHEEL_TOP) < 1e-9, `${c.key}: the rim's top`);
    const podLow = Math.atan2(drop + (P.height / 2) * Math.cos(P.tilt), ahead - (P.height / 2) * Math.sin(P.tilt));
    assert.ok(podLow < WHEEL_TOP + 1 * DEG, `${c.key}: the rim does not hide the dials`);
    if (c.wheel) assert.equal(W.at[0], sx);
    assert.ok(c.dash.top <= s.y0 + 0.011 && c.dash.top < P.at[1] - P.height / 2 * Math.cos(P.tilt), `${c.key}: the dash under the pod`);
    assert.ok(c.dash.edge < P.at[2] && c.dash.front > s.z0, c.key);
    assert.ok(P.scale > 0.6 && P.scale <= 1 && Math.abs(P.r - 0.064 * P.scale) < 1e-9, `${c.key}: a nearer pod is smaller`);
  }
  assert.throws(() => cabin({}), 'a cabin needs its measures');
});

test('the bus, the plough, the quad, and a vehicle without a cockpit', () => {
  const bus = busCockpit({ halfL: 6 }), art = busCockpit({ halfL: 5.35 });
  assert.ok(bus.seat[0] > 0.5 && bus.seat[2] > 6 - 2 && bus.seat[2] < 6 - 1 && bus.seat[1] > 1.8, 'high at the front left');
  assert.ok(Math.abs((6 - bus.seat[2]) - (5.35 - art.seat[2])) < 1e-9, 'as far behind the front in the articulated one\'s front car');
  assert.notEqual(bus.key, art.key);
  assert.equal(bus.back.kind, 'saloon');
  assert.ok(bus.door && bus.door[0] < bus.door[1]);
  const [px, py, pz] = PLOUGH_COCKPIT.seat;
  assert.ok(px > 0.3 && py > 1.9 && py < PLOUGH_COCKPIT.roof && pz > PLOUGH_COCKPIT.back.z + 0.3 && pz < PLOUGH_COCKPIT.screen.z1, 'in the lorry\'s cab');
  assert.equal(PLOUGH_COCKPIT.bonnet, null);
  assert.equal(PLOUGH_COCKPIT.mirrors, null, 'the model\'s own mirrors stay');
  assert.ok(PLOUGH_COCKPIT.extras.includes('beacon'));
  // the quad: the eyes over the saddle; the instrument turns about the bars' own pivot
  assert.equal(QUAD_COCKPIT.kind, 'quad');
  assert.equal(QUAD_COCKPIT.seat[0], 0);
  // (js/quad.js QUAD_MODEL, read as text: the module fetches its model when it loads)
  const quad = read('js/quad.js');
  const saddle = +quad.match(/seat: new THREE\.Vector3\(0, ([\d.]+), /)[1];
  assert.ok(QUAD_COCKPIT.seat[1] > saddle + 0.55 && QUAD_COCKPIT.seat[1] < saddle + 0.8);
  assert.ok(quad.includes(`steerPivot: new THREE.Vector3(${QUAD_COCKPIT.pivot.join(', ')})`), 'the bars\' pivot');
  assert.deepEqual(seatOf(bus), { seat: bus.seat });
  assert.deepEqual(seatOf(QUAD_COCKPIT), { seat: QUAD_COCKPIT.seat, pitch: QUAD_COCKPIT.pitch }, 'the rider looks down onto the bars');
  assert.ok(QUAD_COCKPIT.pitch > 0.05 && QUAD_COCKPIT.pitch < 0.35);
  assert.match(read('js/cameras.js'), /seatPitch\(this\.orbitPitchOffset\) - \(pov\.pitch \|\| 0\)/);
  assert.match(read('js/gta-quads.js'), /riding && seenFromInside\(d\.rider\.riderCrowd, !!car\.cockpitShown\)/, 'the rider without the head round the eye');
  const roof = roofSeat({ halfW: 1.27, halfL: 4.35, top: 3.55 });
  assert.ok(roof.seat[0] === 0 && roof.seat[1] > 3.55 && roof.seat[2] > 0 && roof.seat[2] < 4.35, 'over the roof, ahead of the middle');
  assert.ok(roofSeat(null).seat.every(Number.isFinite));
});

test('bonnetOf: rounded into the nose as the body is', () => {
  const b = bonnetOf(BODY_SPECS.sedan);
  assert.equal(b[0][0], carCockpit('sedan', BODY_SPECS.sedan).screen.z0, 'from the windscreen\'s foot on');
  assert.ok(b[0][0] > BODY_SPECS.sedan.cabin.cowl + 0.2, 'which bows ahead');
  assert.ok(b.at(-1)[1] < b[0][1] && b.at(-1)[2] < b[0][2], 'narrower and lower at the tip');
  assert.equal(bonnetOf({ ...BODY_SPECS.sedan, zFront: BODY_SPECS.sedan.cabin.cowl + 0.4 }), null, 'a flat front has none');
});

// --- The interiors themselves (js/cockpit.js: three.js geometry, no renderer) -------------------------------------------
function world(overrides = {}) {
  const mesh = new THREE.Group(), pivot = new THREE.Group(), body = new THREE.Mesh();
  mesh.add(pivot);
  pivot.add(body);
  const car = { type: 'car', mesh, chassisPivot: pivot, speed: 0, steerAngle: 0, position: new THREE.Vector3(), ...overrides };
  const cm = { activeMode: 'car', entities: { car }, getActiveEntity: () => car, beamScale: 0 };
  const camera = new THREE.PerspectiveCamera(68, 1.6, 0.35, 1000);
  const cs = { activePresetId: 'pov', seated: true, camera, currentPos: camera.position };
  return { car, cm, cs, camera, pivot, body, cockpits: createCockpits({ controllerManager: cm, cameraSystem: cs }) };
}
const shownRoot = (w) => w.pivot.children.find((o) => o.name.startsWith('Cockpit_'));

test('a cockpit shows only while the pov camera sits in the seat, and hides the body meanwhile', () => {
  const w = world();
  assert.equal(w.car.cockpitView, w.cockpits, 'js/gta-takeover.js releases it through the entity');
  w.cockpits.update(0.016);
  assert.ok(shownRoot(w), 'the T3\'s interior hangs on the sprung chassis');
  assert.equal(w.body.visible, false, 'the outside is hidden');
  assert.equal(w.camera.near, 0.1);
  w.cs.activePresetId = 'chase';
  w.cockpits.update(0.016);
  assert.equal(shownRoot(w), undefined);
  assert.equal(w.body.visible, true);
  assert.equal(w.camera.near, 0.35);
  // (a mission's own camera, a mission's vehicle drawn elsewhere, the headset, the entity put away)
  w.cs.activePresetId = 'pov';
  for (const off of [() => { w.cs.seated = false; }, () => { w.cs.seated = true; w.car.mesh.visible = false; }, () => { w.car.mesh.visible = true; w.car.hidden = true; },
    () => { w.car.hidden = false; w.cs.xr = { presenting: true }; }, () => { w.cs.xr = null; w.cs.currentPos = new THREE.Vector3(5, 0, 0); }]) {
    off();
    w.cockpits.update(0.016);
    assert.equal(shownRoot(w), undefined);
    assert.equal(w.body.visible, true);
  }
  w.cs.currentPos = w.camera.position;
  w.cockpits.update(0.016);
  assert.ok(shownRoot(w));
  w.cockpits.release();
  assert.equal(shownRoot(w), undefined, 'release(): at once, before the body changes');
  assert.equal(w.body.visible, true);
});

test('the interiors: few draws on one material, flat geometry, the needle and the wheel follow the car', () => {
  const bodies = [null, PLOUGH_COCKPIT, QUAD_COCKPIT, busCockpit(), ...VANS, ...cars().map(([, , c]) => c), carCockpit('sedan', BODY_SPECS.sedan, { police: true })];
  for (const cockpit of bodies) {
    const hide = new THREE.Mesh();
    const w = world({ cockpit, povHide: () => [hide], drive: { speed: 36 }, speed: 20, steerAngle: 0.1 });
    w.cockpits.update(0.016);
    const root = shownRoot(w), name = cockpit?.key ?? 't3';
    assert.ok(root, name);
    assert.equal(hide.visible, false, `${name}: what the body names is hidden`);
    assert.equal(w.body.visible, true, `${name}: and nothing else`);
    const meshes = [];
    root.traverse((o) => { if (o.isMesh && o.name !== 'DriverScreen' && !o.userData.screen) meshes.push(o); }); // (the bus's screen, the navigation and the radio: below)
    assert.ok(meshes.length >= 2 && meshes.length <= 7, `${name}: ${meshes.length} draws`);
    assert.equal(new Set(meshes.map((m) => m.material)).size, 1, `${name}: one material`);
    let vertices = 0;
    for (const m of meshes) {
      const g = m.geometry;
      assert.equal(g.index, null, `${name}: not indexed`);
      assert.ok(!m.castShadow, `${name}: no shadow on the road`);
      for (const [attr, size] of [['position', 3], ['normal', 3], ['color', 3], ['lamp', 1]]) {
        assert.equal(g.attributes[attr].itemSize, size, `${name}: ${attr}`);
        assert.equal(g.attributes[attr].count, g.attributes.position.count);
      }
      assert.ok(g.attributes.position.count % 3 === 0 && g.attributes.position.array.every(Number.isFinite), `${name}: whole triangles`);
      assert.ok(g.attributes.lamp.array.every((l) => Number.isInteger(l) && l >= 0 && l <= LAMP.SPARE), `${name}: lamps`);
      vertices += g.attributes.position.count;
    }
    assert.ok(vertices < 30000, `${name}: ${vertices} vertices`);
    // the moving parts: at 72 km/h on a 160 scale the needle stands a little left of straight up; the wheel is turned
    const view = [...w.cockpits.views.values()][0];
    assert.equal(w.cockpits.views.size, 1);
    const turned = view.moving.map((p) => p.object.rotation[p.axis]);
    assert.ok(turned.every(Number.isFinite) && turned.some((a) => Math.abs(a) > 0.05), `${name}: the parts are posed`);
    const pv5 = name.startsWith('pv5'), hand = (at) => view.moving.some((p) => Math.abs(p.object.rotation[p.axis] - at) < 1e-9);
    if (!pv5) assert.ok(hand(cockpit ? dialAngle(72, 160) : t3Angle(72)), `${name}: the needle at 72 km/h`); // (the PV5's display has a number only)
    if (cockpit) assert.ok(view.numbers.some((n) => n.last === 72), `${name}: the speed as a number`); // (the T3's display is a clock)
    w.car.speed = 0; w.car.steerAngle = 0;
    w.cockpits.update(0.016);
    if (!pv5) assert.ok(hand(cockpit ? DIAL_HALF : t3Angle(0)), `${name}: the needle at rest`);
    if (cockpit) assert.ok(view.numbers.some((n) => n.last === 0), `${name}: nought at rest`);
    assert.ok(view.moving.some((p) => p.object.rotation[p.axis] === 0), `${name}: the wheel straight`);
  }
});

test('a number on a display: written when it changes, what is not needed collapsed', () => {
  const w = world({ cockpit: pv5Cockpit('pv5'), povHide: [], drive: { speed: 36 }, speed: 120 / 3.6 });
  w.cockpits.update(0.016);
  const view = [...w.cockpits.views.values()][0], P = w.car.cockpit.cluster;
  const meshes = view.root.children.filter((o) => o.isMesh && o.geometry.attributes.position.usage === THREE.DynamicDrawUsage && !o.geometry.attributes.position.array.some((v, i) => i % 3 === 2 && v !== 0));
  assert.equal(meshes.length, 1);
  const p = meshes[0].geometry.attributes.position, width = () => { let a = 1, b = -1; for (let i = 0; i < p.count; i++) { a = Math.min(a, p.getX(i)); b = Math.max(b, p.getX(i)); } return b - a; };
  const three = width();
  assert.ok(three > 0.09 && three < P.width / 2, 'three figures inside the display');
  const version = p.version;
  w.cockpits.update(0.016);
  assert.equal(p.version, version, 'the same speed: nothing is written');
  w.car.speed = 7 / 3.6;
  w.cockpits.update(0.016);
  assert.ok(p.version > version && width() < three / 2, 'one figure left');
  assert.ok(meshes[0].geometry.attributes.lamp.array.every((l) => l === LAMP.ALWAYS), 'it shines by itself');
});

test('the clocks on the dashboards show the game\'s time', () => {
  const w = world(), clock = { minute: 9 * 60 + 5.7 };
  const cockpits = createCockpits({ controllerManager: w.cm, cameraSystem: w.cs, clock });
  const written = () => { const view = [...cockpits.views.values()].at(-1); return view.numbers.map((n) => n.last); };
  cockpits.update(0.016);
  assert.deepEqual(written(), [545], 'the T3\'s: 9:05');
  clock.minute = 9 * 60 + 6.1;
  cockpits.update(0.016);
  assert.deepEqual(written(), [546]);
});

test('the line bus: the driver\'s screen beside the dials in full view, in the pod on a phone held upright', () => {
  const spec = busCockpit();
  assert.ok(spec.extras.includes('line') && !PLOUGH_COCKPIT.extras.includes('line'));
  const w = world({ cockpit: spec, povHide: [], drive: { speed: 16 } });
  const eye = new THREE.Vector3(...spec.seat), P = spec.cluster;
  for (const aspect of [1.6, 2.16, 0.46]) {
    w.camera.aspect = aspect;
    w.cockpits.update(0.016);
    const root = shownRoot(w), screens = [];
    root.updateMatrixWorld(true);
    root.traverse((o) => { if (o.name === 'DriverScreen') screens.push(o); });
    assert.equal(screens.length, 1);
    const m = screens[0], half = Math.tan((68 / 2) * DEG);
    m.geometry.computeBoundingBox();
    const box = m.geometry.boundingBox, seen = [];
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) seen.push(m.localToWorld(new THREE.Vector3(x, y, 0)).sub(eye));
    for (const v of seen) {
      assert.ok(v.z > 0.3, 'ahead of the eye');
      assert.ok(Math.abs(v.x / v.z) < half * aspect, `inside the picture at ${aspect}`);
      // (beside the pod: its walls stand 4 cm out towards the eye)
      if (aspect > 1) assert.ok(-v.x / v.z > (P.width / 2 + 0.025) / (P.at[2] - eye.z - 0.04), 'not behind the pod');
    }
    const n = new THREE.Vector3(0, 0, 1).transformDirection(m.matrixWorld);
    assert.ok(n.dot(m.getWorldPosition(new THREE.Vector3()).sub(eye).normalize()) < -0.8, 'it faces the driver');
  }
});

test('one interior a kind of body, repainted with the body; the scale by the body\'s top speed', () => {
  const red = carCockpit('sedan', BODY_SPECS.sedan, { paint: [0.5, 0, 0] }), blue = carCockpit('sedan', BODY_SPECS.sedan, { paint: [0, 0, 0.5] });
  const w = world({ cockpit: red, povHide: [], drive: { speed: 41 } });
  w.cockpits.update(0.016);
  const view = [...w.cockpits.views.values()][0], colour = view.paint.attribute.array, at = view.paint.start * 3;
  assert.deepEqual([...colour.slice(at, at + 3)], [0.5, 0, 0]);
  w.car.cockpitView.release();
  w.car.cockpit = blue;
  w.cockpits.update(0.016);
  assert.equal(w.cockpits.views.size, 1, 'the same interior');
  assert.deepEqual([...colour.slice(at, at + 3)], [0, 0, 0.5]);
  assert.ok(colour[0] !== 0 || colour[2] !== 0.5, 'the trim keeps its colours');
  w.car.cockpitView.release();
  w.car.drive = { speed: 46 };
  w.cockpits.update(0.016);
  assert.deepEqual([...w.cockpits.views.keys()].sort(), ['cabin|estate|180', 'cabin|estate|200']);
});

test('a cabin takes its light from the sun and the sky alone', () => {
  // (the street lamps and headlamps round the car are real lights on the desktop: they would light the dash as if the
  // car had no roof, js/main.js gives the two that count)
  const sun = new THREE.DirectionalLight(), sky = new THREE.HemisphereLight();
  const w = world();
  createCockpits({ controllerManager: w.cm, cameraSystem: w.cs, lights: [sun, sky] }).update(0.016);
  const mesh = shownRoot(w).children.find((o) => o.isMesh);
  assert.deepEqual(mesh.material.lightsNode.getLights(), [sun, sky]);
  assert.match(read('js/main.js'), /createCockpits\(\{ controllerManager, cameraSystem, lights: \[lightingSystem\.sunLight, lightingSystem\.hemiLight\], clock: gameClock, screens: cockpitScreens \}\)/);
});

test('the lorries on js/lorry.js\' cab: the interior by its own numbers', () => {
  for (const [c, L] of [[PLOUGH_COCKPIT, PLOUGH_LORRY], [BIO_COCKPIT, BIO_LORRY], [LORRY_COCKPIT, LORRY]]) {
    assert.ok(Math.abs(c.screen.y0 - (CAB.screen[0] + L.lift)) < 1e-6 && c.screen.z0 < L.cabZ && c.screen.z1 < c.screen.z0 - 0.15, c.key);
    assert.ok(c.roof < CAB.roof + L.lift && c.halfW < CAB.halfW && c.back.z > L.cabZ - CAB.back, `${c.key}: inside the sheet metal`);
    assert.equal(c.bonnet, null);
  }
  assert.equal(LORRY_COCKPIT.mirrors, 'tall', 'the box lorry is hidden with its mirrors: the interior brings its own');
  for (const c of [PLOUGH_COCKPIT, BIO_COCKPIT, LORRY_COCKPIT, AMBULANCE_COCKPIT]) {
    assert.ok(c.seat[0] > 0.4 && c.seat[1] < c.roof - 0.25 && c.seat[2] < c.screen.z1 - 0.3 && c.seat[2] > c.back.z + 0.2, c.key);
  }
  // cab-over: nothing ahead of the glass; the ambulance's short bonnet in its yellow, from the cowl to the nose
  const nose = AMBULANCE_COCKPIT.bonnet;
  assert.ok(nose.length >= 3 && nose[0][0] === 2.2 && nose.at(-1)[0] > 3 && nose.at(-1)[0] < AMBULANCE_BODY.zFront && nose[0][2] > nose.at(-1)[2]);
  assert.ok(AMBULANCE_COCKPIT.paint[0] > 0.8 && AMBULANCE_COCKPIT.paint[2] < 0.1);
  assert.ok(AMBULANCE_COCKPIT.back.z > AMBULANCE_BODY.boxZ && AMBULANCE_COCKPIT.halfW < AMBULANCE_BODY.halfW);
  assert.ok(BIO_COCKPIT.seat[1] < PLOUGH_COCKPIT.seat[1] && AMBULANCE_COCKPIT.seat[1] < BIO_COCKPIT.seat[1], 'each by its own roof');
  assert.ok(lorryCockpit({ key: 'x', roofY: 2.5, belt: 1.6, halfW: 1, rail: 0.9, dz: 0 }).seat[2] < PLOUGH_COCKPIT.seat[2], 'the body\'s offset counts');
});

test('a mission\'s work vehicle: a cab, an open seat, or the camera over the nose', () => {
  const body = new THREE.Mesh(), group = new THREE.Group();
  group.add(new THREE.Group(), body);
  const model = { group, dims: { halfW: 1.2, halfL: 3, top: 3 }, drive: { speed: 5 } };
  for (const [key, cab] of [['plough', PLOUGH_COCKPIT], ['bioTruck', BIO_COCKPIT], ['ambulance', AMBULANCE_COCKPIT]]) {
    const w = workSeat(key, model);
    assert.equal(w.cockpit.key, cab.key);
    assert.equal(w.cockpit.anchor, group, `${key}: the interior hangs on the model`);
    assert.deepEqual(w.povHide, [body], `${key}: the lofted body goes, the fittings stay`);
    assert.deepEqual(w.pov, { seat: cab.seat });
  }
  // the ambulance's blue lamp with the model's own switch
  const amb = workSeat('ambulance', model);
  assert.equal(amb.cockpit.beacon(), false);
  model.blue = true;
  assert.equal(amb.cockpit.beacon(), true);
  // the tipper: the loaded model's cab shell and panes go; not before they are there
  const tip = workSeat('snowfarmTipper', model);
  assert.equal(tip.cockpit.key, TIPPER_COCKPIT.key);
  assert.equal(tip.cockpit.ready(), false);
  assert.deepEqual(tip.povHide(), []);
  const shell = TIPPER_SHELL.map((name) => Object.assign(new THREE.Mesh(), { name }));
  group.add(new THREE.Group().add(...shell));
  assert.equal(tip.cockpit.ready(), true);
  assert.deepEqual(tip.povHide(), shell);
  for (const name of TIPPER_SHELL) assert.ok(read('assets/models/dump-truck.glb', 'latin1').includes(name), `${name} in the model`);
  assert.ok(TIPPER_COCKPIT.seat[2] < 3.4 && TIPPER_COCKPIT.seat[1] > 2.1 && TIPPER_COCKPIT.back.z > 2.2);
  assert.equal(workSeat('postVan', model).cockpit.key, pv5Cockpit('pv5cargo').key, 'the Post\'s PV5');
  // an open seat (js/pedestrians.js PersonRig.ride's frame): the eyes over the saddle, the instrument beyond the wheel
  const seat = { seat: new THREE.Vector3(0, 1.37, 0.92), bars: new THREE.Vector3(0, 1.92, 1.6) };
  const open = workSeat('zamboni', { ...model, seat });
  assert.equal(open.cockpit.kind, 'gauge');
  assert.ok(open.pov.seat[1] > 1.9 && open.pov.seat[1] < 2.2 && open.cockpit.at[2] > 1.6 && open.cockpit.at[1] < open.pov.seat[1]);
  assert.equal(workSeat('blower', { ...model, seat, dims: { ...model.dims, top: 2.5 } }).pov.seat[1], 1.78, 'clear of a low roof');
  assert.equal(open.cockpit.topKmh, 18);
  assert.deepEqual(openSeat('m', seat, 10, 3).seat, open.pov.seat);
  assert.equal(workSeat('quad', { ...model, seat }).cockpit.kind, 'quad');
  // a closed model in one piece: no interior
  const none = workSeat('quadbike', model);
  assert.equal(none.cockpit, false);
  assert.deepEqual(none.pov, roofSeat(model.dims));
  // (every vehicle a mission names has its key here or an open seat or falls back: the registry's keys)
  for (const key of ['plough', 'bioTruck', 'ambulance', 'postVan']) assert.match(read('js/missions-plough.js') + read('js/missions-rural.js') + read('js/missions-ambulance.js') + read('js/missions-post.js'), new RegExp(`VEHICLES\\.${key} = `), key);
});

test('the other modes: the helicopter, the groomer, the train, the bikes', () => {
  // the helicopter: the right-hand seat inside the fuselage's outline, under the canopy
  const [hx, hy, hz] = HELI_COCKPIT.seat;
  assert.ok(hx < -0.2 && hx > -HELI_COCKPIT.halfW && hy > HELI_COCKPIT.floor + 0.8 && hy < HELI_COCKPIT.roof - 0.3 && hz < HELI_COCKPIT.post, 'the pilot sits on the right');
  assert.equal(HELI_COCKPIT.topKmh, 250);
  assert.match(read('js/controllers.js'), /const maxHorizSpeed = 250 \/ 3\.6;/);
  // the groomer: the driver in the middle, high in the cab; the blade ahead and below
  assert.equal(SNOWCAT_COCKPIT.seat[0], 0);
  assert.ok(SNOWCAT_COCKPIT.seat[1] > 2.2 && SNOWCAT_COCKPIT.single && SNOWCAT_COCKPIT.look === 'groomer');
  assert.equal(dialMax(SNOWCAT_COCKPIT.topKmh), 40);
  assert.equal(SNOWCAT_COCKPIT.topKmh, VEHICLE_SPECS.snowcat.topSpeedKmh);
  const blade = SNOWCAT_COCKPIT.outside.find((o) => o.at[2] > 3);
  assert.ok(blade && blade.at[1] < SNOWCAT_COCKPIT.seat[1] - 1 && blade.at[2] > SNOWCAT_COCKPIT.screen.z0 + 0.7);
  assert.match(read('js/snowcat.js'), /const CAB = \{ x: 0\.97, xTop: 0\.89, z0: 0\.14, z1: 2\.16, zTop: 1\.86, y0: 1\.16, yBelt: 1\.5, yTop: 2\.8, bow: 0\.1 \}/, 'the cab\'s measures');
  // the train: no wheel, the lever; the scale to the line's speed
  assert.equal(RHB_COCKPIT.wheel, null);
  assert.ok(RHB_COCKPIT.extras.includes('lever') && RHB_COCKPIT.seat[0] === 0);
  assert.equal(RHB_COCKPIT.topKmh, VEHICLE_SPECS.rhb.topSpeedKmh);
  assert.equal(dialMax(RHB_COCKPIT.topKmh), 100);
  assert.match(read('js/rhb.js'), /const MAX_SPEED = 22\.2,/);
  // the bikes: the eye over the saddle, the instrument on the bars ahead and below; looking down a little
  for (const c of [BIKE_COCKPIT, CARGOBIKE_COCKPIT]) assert.ok(c.kind === 'gauge' && c.pitch > 0.1 && c.seat[1] > 1.5, c.key);
  assert.ok(BIKE_COCKPIT.at[2] > BIKE_COCKPIT.seat[2] + 0.5 && BIKE_COCKPIT.at[1] < BIKE_COCKPIT.seat[1] - 0.4);
  assert.equal(BIKE_COCKPIT.topKmh, VEHICLE_SPECS.cyclist.topSpeedKmh);
});

test('the other modes at run time: each its seat, its interior, what it hides', () => {
  const ent = (type, extra = {}) => {
    const mesh = new THREE.Group(), pivot = new THREE.Group();
    mesh.add(pivot);
    return { type, mesh, speed: 10, position: new THREE.Vector3(0, 100, 0), ...extra, pivot };
  };
  const fuselage = new THREE.Mesh(), rotor = new THREE.Group(), tail = new THREE.Group(), strobe = new THREE.Mesh(), groomerBody = new THREE.Mesh();
  const heli = ent('helicopter', { verticalSpeed: 5, rollAngle: 0.1, mainRotorPivot: rotor, tailRotorPivot: tail, strobes: [strobe] });
  const winch = new THREE.Group();
  heli.tiltPivot = heli.pivot;
  heli.tiltPivot.add(fuselage, rotor, tail, strobe, winch);
  const bike = ent('cyclist'), cargo = ent('cargobike', { handlebarPivot: new THREE.Group() });
  bike.leanPivot = bike.pivot; cargo.leanPivot = cargo.pivot; cargo.leanPivot.add(cargo.handlebarPivot);
  const entities = { car: ent('car'), helicopter: heli, snowcat: ent('snowcat', { model: { body: groomerBody }, turnRate: 0.5, beaconOn: true }), rhb: ent('rhb'), cyclist: bike, cargobike: cargo };
  const cm = { activeMode: 'helicopter', entities, getActiveEntity: () => entities[cm.activeMode], beamScale: 0, keys: { forward: 1 } };
  const camera = new THREE.PerspectiveCamera(68, 1.6, 0.35, 1000);
  const cs = { activePresetId: 'pov', seated: true, camera, currentPos: camera.position };
  const cockpits = createCockpits({ controllerManager: cm, cameraSystem: cs });
  const view = () => [...cockpits.views.values()].at(-1);
  const turned = () => view().moving.map((p) => p.object.rotation[p.axis]);
  // the helicopter: the eye rides in the airframe's tilt; the fuselage and the tail go, the rotor and the strobes stay
  assert.equal(heli.pov.anchor, heli.tiltPivot);
  cockpits.update(0.016);
  assert.equal(cockpits.shown, HELI_COCKPIT);
  assert.ok(heli.cockpitShown);
  assert.deepEqual([fuselage.visible, tail.visible, rotor.visible, strobe.visible, winch.visible], [false, false, true, true, true]);
  assert.ok(view().root.parent === heli.tiltPivot);
  // the horizon rolls with the bank; climbing 5 of 16 m/s; the cyclic; 36 km/h and 1658 m as numbers
  const want = [0.1, Math.PI / 2 - (5 / 16) * (150 * DEG), 0.12];
  assert.equal(turned().length, want.length);
  assert.deepEqual(view().numbers.map((n) => n.last), [36, 1658]);
  turned().forEach((a, i) => assert.ok(Math.abs(a - want[i]) < 1e-6, `the helicopter's hand ${i}: ${a} for ${want[i]}`));
  assert.equal(view().root.children.length, 7, 'the cabin, the horizon, two numbers, a hand, the cyclic, the map');
  // the groomer: its one body goes; the wheel by its turning, the beacon's lamp
  cm.activeMode = 'snowcat';
  cockpits.update(0.016);
  assert.equal(heli.cockpitShown, false);
  assert.equal(fuselage.visible, true);
  assert.equal(groomerBody.visible, false);
  assert.equal(cockpits.shown.key, 'snowcat');
  assert.ok(turned().some((a) => Math.abs(a - 0.5 * SNOWCAT_COCKPIT.wheel.ratio) < 1e-9), 'the wheel follows the turning');
  // the train: the desk for the driver, the lever forward; nothing for a passenger (the camera as before, over the seat)
  cm.activeMode = 'rhb';
  cockpits.update(0.016);
  assert.equal(cockpits.shown, RHB_COCKPIT);
  assert.deepEqual(entities.rhb.pov.seat, RHB_COCKPIT.seat);
  assert.ok(turned().includes(0.5), 'the lever forward under power');
  cm.rhbPassenger = {};
  cockpits.update(0.016);
  assert.equal(cockpits.shown, null);
  assert.equal(entities.rhb.pov.seat, null);
  assert.ok(entities.rhb.pov.forward > 0 && entities.rhb.pov.eye > 2);
  cm.rhbPassenger = null;
  // the bikes: the instrument in the bike's lean, the cargo bike's on its turning bars
  cm.activeMode = 'cyclist';
  cockpits.update(0.016);
  assert.equal(view().root.parent, bike.leanPivot);
  assert.ok(bike.cockpitShown && bike.pov.pitch > 0);
  // (the eye in a frame of its own on the bike, leaning half as far as the frame)
  assert.equal(bike.pov.anchor.parent, bike.mesh);
  bike.leanPivot.rotation.z = 0.4;
  cockpits.update(0.016);
  assert.ok(Math.abs(bike.pov.anchor.rotation.z - 0.2) < 1e-9);
  cm.activeMode = 'cargobike';
  cockpits.update(0.016);
  assert.equal(view().root.parent, cargo.handlebarPivot);
  assert.equal(cargo.pov.anchor.parent, cargo.mesh);
  // a vehicle put away (the cargo bike outside its mission): no interior
  cargo.mesh.visible = false;
  cockpits.update(0.016);
  assert.equal(cockpits.shown, null);
  cargo.mesh.visible = true;
  // a mission's vehicle: the car's mesh hidden, the interior on the model
  cm.activeMode = 'car';
  const model = new THREE.Group();
  entities.car.mesh.visible = false;
  entities.car.cockpit = { ...PLOUGH_COCKPIT, anchor: model };
  entities.car.povHide = [];
  cockpits.update(0.016);
  assert.equal(view().root.parent, model);
  entities.car.cockpit = PLOUGH_COCKPIT;
  cockpits.update(0.016);
  assert.equal(cockpits.shown, null, 'without a model to hang on: none while the car is hidden');
  // all on the one material, a handful of draws each
  for (const v of cockpits.views.values()) {
    const meshes = v.root.children.filter((o) => o.isMesh && !o.userData.screen);
    assert.ok(meshes.length <= 6 && new Set(meshes.map((m) => m.material)).size === 1);
    for (const m of meshes) assert.ok(m.geometry.index === null && m.geometry.attributes.position.array.every(Number.isFinite));
  }
});

test('a further vehicle registers a builder and a seat', () => {
  registerCockpit('test-pod', (spec, kit) => {
    const S = new kit.Sculpt().box(0.2, 0.1, 0.1, 0, 1, 1, 0x333333);
    const angle = kit.dial(S.frame(kit.faceFrame(0, 1, 0.9, 0.3)), 0, 0, 0.05, { kind: 'speed' }, kit.speedMax);
    return { parts: [{ geometry: S.geometry() }, { geometry: kit.needle(0.05), position: [0, 1, 0.9], tilt: 0.3, angle }] };
  });
  registerSeat('glider', (entity) => entity.cockpit);
  const w = world({ cockpit: { kind: 'test-pod', key: 'x', seat: [0, 1.2, 0] }, povHide: [], topSpeed: 10 });
  w.cm.activeMode = 'glider';
  w.cockpits.update(0.016);
  assert.ok(shownRoot(w));
  assert.equal(shownRoot(w).children.length, 2);
  assert.ok(new Sculpt().count === 0);
});

test('wired in: the car\'s bodies give their seat, the camera rides in it, the modules are preloaded', () => {
  const takeover = read('js/gta-takeover.js');
  assert.match(takeover, /car\.cockpitView\?\.release\(\);/, 'the interior goes before the body changes');
  assert.match(takeover, /Object\.assign\(car, seatFor\(body\)\);/);
  for (const kind of ['traffic', 'bus', 'plough', 'quad']) assert.match(takeover.slice(takeover.indexOf('function seatFor'), takeover.indexOf('// --- The body swap')), new RegExp(`b\\.kind === '${kind}'`), kind);
  const cameras = read('js/cameras.js');
  assert.match(cameras, /entity\.pov \?\? cameraSpec\(entity\.type\)\.pov/);
  assert.match(cameras, /pov\.seat && entity\.mesh/);
  assert.match(read('js/main.js'), /cockpits\.update\(dt\);[^\n]*\n[^\n]*\n\s*for \(const root of dynamicRoots\) root\.updateMatrixWorld\(\);/, 'before the moving roots\' matrices');
  assert.match(read('js/missions-work.js'), /workSeat\(run\.def\.vehicle, v\)/, 'a mission\'s vehicle: its own seat');
  assert.match(read('js/missions-work.js'), /if \(seenFromInside\(v\.driver\.crowd, !!car\.cockpitShown\)\) v\.driver\.crowd\.add/, 'an open seat\'s driver without the head round the eye');
  assert.match(read('js/controllers.js'), /&& seenFromInside\(bike\.riderCrowd, !!bike\.cockpitShown\);/, 'and a bike\'s rider');
  // in a closed cab nothing falls round the eye
  assert.match(read('js/main.js'), /const closedCab = cockpits\.shown\?\.kind === 'cabin' \|\| cockpits\.shown\?\.kind === 'heli';\n\s+snowfall\.setCabin\?\.\(closedCab\);\n\s+rainfall\.setCabin\?\.\(closedCab\);/);
  for (const file of ['js/snowfall.js', 'js/rainfall.js']) assert.match(read(file), /setCabin\(on\) \{ cabin\.value = on \? 1 : 0; \}/, file);
  const html = read('play.html');
  for (const m of ['cockpit', 'cockpit-dashes', 'cockpit-specs']) assert.ok(html.includes(`<link rel="modulepreload" href="./js/${m}.js" />`), m);
  assert.deepEqual([...read('js/cockpit-specs.js').matchAll(/^import .* from '(.*)';$/gm)].map((m) => m[1]), ['./kia-pv5-shape.js', './vehicle-specs.js', './lorry-shape.js'], 'the specs stay pure: measures only');
  for (const file of ['js/cockpit.js', 'js/cockpit-dashes.js']) assert.doesNotMatch(read(file), /document\.|textContent|CanvasTexture/, `${file}: no page writes, no textures`);
});

test('the navigation and the radio: every car has the map, once, with the radio in its foot or in its slot; the open machines have none', async () => {
  const { partOf, stationLine } = await import('../js/cockpit-screens.js');
  const kinds = (cockpit) => {
    const w = world({ cockpit, povHide: () => [], drive: { speed: 36 }, speed: 0, steerAngle: 0 }), list = [];
    w.cockpits.update(0.016);
    shownRoot(w).traverse((o) => { if (o.userData.screen && !o.userData.screen.upright) list.push(o.userData.screen.kind); });
    assert.deepEqual(w.cockpits.screens.filter((o) => !o.userData.screen.upright).map((o) => o.userData.screen.kind), list);
    return list.sort().join(' ');
  };
  assert.equal(kinds(null), 'navi radio', 'the T3: a navigation on a sucker, the station in the radio');
  assert.equal(kinds(LORRY_COCKPIT), 'navi radio');
  for (const [type, , c] of cars()) assert.match(kinds(c), /^navi( radio)?$/, type);
  for (const c of [PLOUGH_COCKPIT, ...VANS]) assert.equal(kinds(c), 'navi');
  assert.equal(kinds(QUAD_COCKPIT), '');
  // (a screen shows the part of the one picture that has its proportions)
  const wide = partOf('navi', 2), tall = partOf('navi', 0.5);
  assert.equal(wide.w, 2 * wide.h); assert.equal(tall.h, 2 * tall.w);
  assert.deepEqual(stationLine({ station: { name: 'Radio Grischa' }, status: 'error' }), { name: 'Radio Grischa', note: 'No signal' });
  assert.equal(stationLine({ station: null }).name, 'Radio off');
});
