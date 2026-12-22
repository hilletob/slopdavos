import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import {
  AMBULANCE, AMBULANCE_ID, AMBULANCE_MISSION, AMBULANCE_MISSIONS, SPITAL_BAY, SCENE, OUT_ROUTE, BACK_ROUTE, OUT_ROUTE_PTS, BACK_ROUTE_PTS,
  OUT_LENGTH, BACK_LENGTH, stepRide, ridePenaltyMs, joltLoss, givesWay, midBlock, makeWay, pullSide, pullRoom, carePose, handoverPose, patientPct
} from '../js/missions-data-ambulance.js';
import { trailAt } from '../js/missions-data-wef.js';
import { MISSIONS, getMission } from '../js/missions-data.js';
import { medalFor } from '../js/missions-progress.js';
import { payFor } from '../js/economy.js';
import { SPITAL } from '../js/spital-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { frameWith } from './helpers/frames.mjs';

// (js/missions-data-ambulance.js is three.js-free: the ride's rules, the siren's corridor and a driver over both ways
// run on synthetic frames)

const DT = 1 / 30;
const M = AMBULANCE_MISSION;
const frame = frameWith({ mode: 'car', dt: DT });
const segDist = (px, pz, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
  const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L)) : 0;
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
};
const DRIVE = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'service', 'living_street']);

test('the ambulance: one mission, all year, by day and by night, its vehicle, its features, its pin and its pay', () => {
  assert.deepEqual(AMBULANCE_MISSIONS.map((m) => m.id), ['ambulanz-spital']);
  assert.equal(AMBULANCE_ID, 'ambulanz-spital');
  assert.ok(MISSIONS.includes(M));
  assert.equal(getMission('ambulanz-spital'), M);
  assert.equal(M.season, null);
  assert.equal(M.mode, 'car');
  assert.ok(M.time && M.nightTime, 'a day and a night variant');
  assert.deepEqual(M.features, ['workVehicle', 'ambulance']);
  assert.equal(M.vehicle, 'ambulance');
  const rt = readFileSync(new URL('../js/missions-ambulance.js', import.meta.url), 'utf8');
  assert.match(rt, /VEHICLES\.ambulance = buildAmbulance/);
  assert.match(rt, /AMBULANCE_FEATURES = \{ ambulance \}/);
  assert.doesNotMatch(rt, /buildCarGeometry\([^)]*\)\.translate/, 'the lofted body is not shifted: its material draws by the spec\'s own coordinates');
  assert.match(readFileSync(new URL('../js/missions-world.js', import.meta.url), 'utf8'), /case 'ambulance'/);
  assert.match(readFileSync(new URL('../js/missions.js', import.meta.url), 'utf8'), /Object\.assign\(FEATURES, AMBULANCE_FEATURES\)/);
  const m = M.medals;
  assert.ok(m.gold < m.silver && m.silver < m.bronze && m.bronze < AMBULANCE.timeLimitMs);
  assert.equal(M.bonusMs, m.gold);
  assert.equal(M.timeLimitMs, AMBULANCE.timeLimitMs);
  assert.ok(m.gold >= 4 * 60000 && m.gold <= 6 * 60000, 'a gold run of four to six minutes');
  assert.equal(payFor(M, 'gold'), 450);
  const state = M.createState();
  for (const o of M.objectives) {
    const v = o.check(frame({ x: 0, z: 0 }), state);
    assert.equal(typeof v.done, 'boolean');
    assert.equal(typeof v.text, 'string');
    assert.equal(v.done, false);
  }
  assert.equal(M.summary(state).length, 1);
});

test('the places: the bay before the Spital\'s emergency hall, the scene in the Eisstadion\'s car park, both ways on real streets', () => {
  // the bay: on the forecourt before the glazed hall, behind the ambulance its doors
  const { a, b } = SPITAL.hall;
  assert.ok(segDist(SPITAL_BAY.x, SPITAL_BAY.z, a[0], a[1], b[0], b[1]) > 7, 'clear of the hall and its canopy');
  assert.ok(segDist(SPITAL_BAY.x, SPITAL_BAY.z, a[0], a[1], b[0], b[1]) < 14, 'right before the hall');
  assert.ok(segDist(SPITAL_BAY.door.x, SPITAL_BAY.door.z, a[0], a[1], b[0], b[1]) < 5, 'the stretcher rolls to the hall\'s doors');
  assert.deepEqual([M.start.x, M.start.z, M.start.heading], [SPITAL_BAY.x, SPITAL_BAY.z, SPITAL_BAY.heading]);
  // (the nose points away from the hall)
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  assert.ok(Math.sin(SPITAL_BAY.heading) * (SPITAL_BAY.x - mid[0]) + Math.cos(SPITAL_BAY.heading) * (SPITAL_BAY.z - mid[1]) > 0);
  // the scene: the patient and the bystanders beside the stopping zone, not in it
  assert.ok(Math.hypot(SCENE.patient.x - SCENE.stop.x, SCENE.patient.z - SCENE.stop.z) > SCENE.stop.r - 0.5);
  assert.ok(Math.hypot(SCENE.patient.x - SCENE.stop.x, SCENE.patient.z - SCENE.stop.z) < 12);
  for (const p of SCENE.bystanders) assert.ok(Math.hypot(p.x - SCENE.stop.x, p.z - SCENE.stop.z) > SCENE.stop.r);
  // the ways: from the bay to the scene and back, each a bit under and over 2 km
  assert.deepEqual(OUT_ROUTE_PTS.slice(0, 2), [SPITAL_BAY.x, SPITAL_BAY.z]);
  assert.deepEqual(OUT_ROUTE_PTS.slice(-2), [SCENE.stop.x, SCENE.stop.z]);
  assert.deepEqual(BACK_ROUTE_PTS.slice(0, 2), [SCENE.stop.x, SCENE.stop.z]);
  assert.deepEqual(BACK_ROUTE_PTS.slice(-2), [SPITAL_BAY.x, SPITAL_BAY.z]);
  assert.ok(OUT_LENGTH > 1600 && OUT_LENGTH < 1900, `out ${OUT_LENGTH}`);
  assert.ok(BACK_LENGTH > 2000 && BACK_LENGTH < 2300, `back ${BACK_LENGTH}`);
  // every point of both ways lies on a drivable road of the map (within a lane's width; the ends on the forecourt and
  // the car park's asphalt are the bay and the stopping zone themselves)
  const roads = DAVOS_DATA.roads.filter((r) => DRIVE.has(r.kind)).map((r) => r.pts);
  const off = (x, z) => { let d = Infinity; for (const r of roads) for (let i = 2; i < r.length; i += 2) d = Math.min(d, segDist(x, z, r[i - 2], r[i - 1], r[i], r[i + 1])); return d; };
  for (const [route, len] of [[OUT_ROUTE, OUT_LENGTH], [BACK_ROUTE, BACK_LENGTH]]) {
    const p = { x: 0, z: 0 };
    for (let s = 30; s < len - 30; s += 20) { trailAt(route, s, p); assert.ok(off(p.x, p.z) < 4, `on a road at ${Math.round(p.x)}, ${Math.round(p.z)}: ${off(p.x, p.z).toFixed(1)} m`); }
  }
});

test('the ride: rolling out and a wide bend cost nothing, braking and a tight bend shake the patient, and only one aboard', () => {
  const ride = (loaded, accel, seconds, v0 = 14) => {
    // (straight along +z: `accel` m/s² along the way)
    const st = M.createState(); st.loaded = loaded;
    let v = v0;
    for (let t = 0; t < seconds; t += DT) { stepRide(st, { vx: 0, vz: v, heading: 0 }, DT); v = Math.max(0, v + accel * DT); }
    return st;
  };
  assert.equal(ride(true, -1.1, 4).comfort, 100, 'rolling out');
  assert.equal(ride(true, 3.9, 2).comfort, 100, 'accelerating');
  assert.equal(ride(true, -AMBULANCE.brakeFree + 0.1, 3).comfort, 100, 'braking gently');
  assert.equal(ride(true, -6, 2, AMBULANCE.walk - 0.1).comfort, 100, 'coming to a stand from a walking pace');
  const hard = ride(true, -6, 2);
  // (6 m/s² for 2 s, less the moment the smoothing takes to follow)
  const full = (6 - AMBULANCE.brakeFree) * AMBULANCE.brakeRate * 2;
  assert.ok(hard.comfort < 100 - full * 0.8 && hard.comfort > 100 - full, `braking hard: ${hard.comfort}`);
  assert.equal(hard.crashes, 0, 'brakes are no collision');
  assert.equal(hard.roughKind, 'brake');
  assert.equal(hard.penaltyMs, ridePenaltyMs(hard));
  assert.equal(hard.penaltyMs, Math.round((100 - hard.comfort) * AMBULANCE.pointMs));
  assert.equal(ride(false, -6, 2).comfort, 100, 'nobody aboard on the way out');
  assert.equal(ride(false, -6, 2).penaltyMs, 0);
  // a bend at 10 m/s: a circle of radius r gives v²/r across
  const bend = (r, seconds = 3) => {
    const st = M.createState(); st.loaded = true;
    let h = 0;
    for (let t = 0; t < seconds; t += DT) { stepRide(st, { vx: Math.sin(h) * 10, vz: Math.cos(h) * 10, heading: h }, DT); h += (10 / r) * DT; }
    return st;
  };
  assert.equal(bend(100 / (AMBULANCE.latFree - 0.3)).comfort, 100, 'a bend within the limit');
  const tight = bend(100 / 6);
  assert.ok(tight.comfort < 97 && tight.comfort > 100 - (6 - AMBULANCE.latFree) * AMBULANCE.latRate * 3, `a tight bend: ${tight.comfort}`);
  assert.equal(tight.roughKind, 'bend');
  assert.equal(tight.crashes, 0);
  // the hint's flag falls again once the ride is calm
  const st = ride(true, -6, 1);
  assert.ok(st.rough > 0);
  for (let t = 0; t < 1.2; t += DT) stepRide(st, { vx: 0, vz: 8, heading: 0 }, DT);
  assert.equal(st.rough, 0);
});

test('a collision: the knock no brake makes, ten seconds on either leg, the patient\'s points on the way back, once per knock', () => {
  const crash = (loaded, dv, dt = DT) => {
    const st = M.createState(); st.loaded = loaded;
    for (let i = 0; i < 10; i++) stepRide(st, { vx: 0, vz: 12, heading: 0 }, dt);
    const ev = stepRide(st, { vx: 0, vz: 12 - dv, heading: 0 }, dt);
    return { st, ev };
  };
  const out = crash(false, 5);
  assert.equal(out.ev.kind, 'crash');
  assert.equal(out.st.crashes, 1);
  assert.equal(out.st.comfort, 100);
  assert.equal(out.st.penaltyMs, AMBULANCE.crashMs);
  const back = crash(true, 5);
  assert.equal(back.st.crashes, 1);
  assert.ok(Math.abs(back.ev.loss - joltLoss(5)) < 1e-9);
  assert.ok(Math.abs(back.st.comfort - (100 - joltLoss(5))) < 1e-9);
  assert.equal(back.st.penaltyMs, AMBULANCE.crashMs + Math.round(joltLoss(5) * AMBULANCE.pointMs));
  assert.equal(joltLoss(50), AMBULANCE.jolt.max);
  assert.ok(joltLoss(1) >= AMBULANCE.jolt.base);
  // the frames of the same knock right after it do not count again
  const again = stepRide(back.st, { vx: 0, vz: 2, heading: 0 }, DT);
  assert.equal(again.kind, null);
  assert.equal(back.st.crashes, 1);
  for (let t = 0; t < AMBULANCE.joltPause + 0.1; t += DT) stepRide(back.st, { vx: 0, vz: 2, heading: 0 }, DT);
  assert.equal(stepRide(back.st, { vx: 0, vz: 7, heading: 0 }, DT).kind, 'crash');
  assert.equal(back.st.crashes, 2);
  // the hardest the brakes and the tyres do together is no knock, at a fast frame and at a slow one
  for (const dt of [1 / 120, 1 / 60, 1 / 30, 1 / 15, 0.1]) {
    assert.equal(crash(true, 9.2 * dt, dt).st.crashes, 0, `9.2 m/s² at ${dt} s a frame`);
    assert.equal(crash(true, 4, dt).st.crashes, 1, `a knock of 4 m/s at ${dt} s a frame`);
  }
  // a frame that stood (a tab in the background, a pause) compares nothing
  const st = M.createState(); st.loaded = true;
  stepRide(st, { vx: 0, vz: 12, heading: 0 }, DT);
  assert.equal(stepRide(st, { vx: 0, vz: 0, heading: 0 }, 0.5).kind, null);
  assert.equal(stepRide(st, { vx: 0, vz: 0, heading: 0 }, DT).kind, null);
  assert.equal(st.crashes, 0);
  // three heavy knocks with the patient aboard end the run
  const bad = M.createState(); bad.loaded = true;
  for (let n = 0; n < 4; n++) {
    for (let t = 0; t < 2; t += DT) stepRide(bad, { vx: 0, vz: 14, heading: 0 }, DT);
    stepRide(bad, { vx: 0, vz: 2, heading: 0 }, DT);
  }
  assert.equal(bad.comfort, 0);
  assert.equal(patientPct(bad), 0);
  assert.match(M.objectives[2].check(frame({ x: 0, z: 0 }), bad).fail, /too rough/);
  assert.equal(patientPct({ comfort: 0.2 }), 1, 'never 0 % while the ride goes on');
});

test('the siren\'s corridor: what drives along the ambulance\'s street ahead gives way, cross traffic and what is behind does not', () => {
  const amb = { x: 0, z: 0, heading: 0 }; // (driving along +z)
  assert.ok(givesWay(amb, { x: 1.5, z: 30, yaw: 0 }), 'ahead, the same way');
  assert.ok(givesWay(amb, { x: -2, z: 50, yaw: Math.PI }), 'oncoming');
  assert.ok(givesWay(amb, { x: 2, z: 20, yaw: 0.4 }), 'ahead in a slight bend');
  assert.ok(!givesWay(amb, { x: 1.5, z: AMBULANCE.yield.ahead + 5, yaw: 0 }), 'too far ahead');
  assert.ok(!givesWay(amb, { x: 1.5, z: -10, yaw: 0 }), 'behind');
  assert.ok(!givesWay(amb, { x: AMBULANCE.yield.side + 2, z: 30, yaw: 0 }), 'in the next street');
  assert.ok(!givesWay(amb, { x: 3, z: 30, yaw: Math.PI / 2 }), 'crossing');
  // (turned with the ambulance)
  const h = 2.1, f = [Math.sin(h), Math.cos(h)];
  assert.ok(givesWay({ x: 100, z: -40, heading: h }, { x: 100 + f[0] * 40, z: -40 + f[1] * 40, yaw: h }));
  assert.ok(!givesWay({ x: 100, z: -40, heading: h }, { x: 100 - f[0] * 40, z: -40 - f[1] * 40, yaw: h }));
  // the side it pulls over to: its right; on two lanes one way the left lane goes left (a lane for the ambulance between)
  assert.equal(pullSide(amb, { yaw: 0 }, [0], 0), 1);
  assert.equal(pullSide(amb, { yaw: 0.2 }, [-1.6, 1.6], 0), -1);
  assert.equal(pullSide(amb, { yaw: 0.2 }, [-1.6, 1.6], 1), 1);
  assert.equal(pullSide(amb, { yaw: 0 }, [-3.2, 0, 3.2], 1), 1);
  assert.equal(pullSide(amb, { yaw: Math.PI }, [-1.6, 1.6], 0), 1, 'oncoming: to its right');
  assert.equal(pullSide(amb, { yaw: 0 }, null, 0), 1);
  // only between the junctions: out of a junction's mouth first, through the next one by its own rules
  assert.ok(midBlock(40, 120));
  assert.ok(!midBlock(AMBULANCE.yield.afterJunction - 1, 120), 'just out of a junction');
  assert.ok(!midBlock(120 - AMBULANCE.yield.beforeJunction + 1, 120), 'about to enter one');
  assert.ok(!midBlock(8, 16), 'a short link between two junctions');
  // what gives way is asked to crawl between the junctions, never to stand; near a junction nothing is asked
  assert.equal(makeWay(true), AMBULANCE.yield.crawl);
  assert.ok(AMBULANCE.yield.crawl > 1.5);
  assert.equal(makeWay(false), Infinity);
  // and to pull over to the kerb: a car 1.8 m wide in a lane 2 m right of the axis of a street 8 m wide has its wheels
  // at the kerb and stays on the carriageway
  const Y = AMBULANCE.yield, room = pullRoom(4, 2, 0.9, 1);
  assert.ok(Math.abs(room - (4 - 2 - 0.9 - Y.kerbGap)) < 1e-9);
  assert.ok(2 + room + 0.9 < 4, 'on the carriageway');
  assert.ok(2 + room - 0.9 >= Y.clear, 'and the ambulance has its half of the middle');
  assert.equal(pullRoom(12, 1.75, 0.9, 1), Y.most, 'a wide street: no further than a driver would');
  // a street too narrow for that: two wheels on the pavement, as far as it takes and no further than Y.onKerb
  const narrow = pullRoom(3, 1.5, 0.9, 1), over = 1.5 + narrow + 0.9 - 3;
  assert.ok(Math.abs(1.5 + narrow - 0.9 - Y.clear) < 1e-9, `its inner side ${Y.clear} m from the axis`);
  assert.ok(over > 0 && over <= Y.onKerb, `${over} m over the kerb`);
  const lane = pullRoom(2.2, 1.1, 0.9, 1);
  assert.ok(Math.abs(1.1 + lane + 0.9 - 2.2 - Y.onKerb) < 1e-9, 'a lane: half the car on the pavement at most');
  assert.ok(pullRoom(3, 1.5, 0.3, 1) < 1.5 + 0.3, 'a bicycle finds the room on the road');
  assert.equal(pullRoom(undefined, 1.75, 0.9, 1), Y.least, 'a street of unknown width');
  // to the left (the left lane of two): as far as the axis with oncoming traffic beyond, the other kerb on a one-way street
  assert.ok(Math.abs(pullRoom(6, 1.6, 0.9, -1) - (1.6 - 0.9 - Y.kerbGap)) < 1e-9);
  assert.equal(pullRoom(4, -1.6, 0.9, -1), Y.least);
  assert.ok(Math.abs(pullRoom(4, -1.6, 0.9, -1, -4) - (4 - 1.6 - 0.9 - Y.kerbGap)) < 1e-9);
});

test('the stretcher\'s course: out to the patient and back while the ambulance stands, out to the doors at the Spital', () => {
  assert.deepEqual(carePose(0), { doors: 0, slide: 0, reach: 0, lift: 0, cover: 0, on: false, inside: true });
  const mid = carePose(0.5);
  assert.equal(mid.doors, 1);
  assert.equal(mid.reach, 1);
  assert.equal(mid.on, true);
  assert.equal(mid.inside, false);
  assert.equal(carePose(0.3).on, false, 'on the way out the stretcher is empty');
  assert.ok(carePose(0.3).reach > 0 && carePose(0.3).reach < 1);
  assert.ok(carePose(0.8).reach > 0 && carePose(0.8).reach < 1 && carePose(0.8).on);
  assert.deepEqual(carePose(1), { doors: 0, slide: 0, reach: 0, lift: 1, cover: 1, on: true, inside: true });
  for (let t = 0, last = 0; t <= 0.5; t += 0.02) { assert.ok(carePose(t).reach >= last); last = carePose(t).reach; }
  // (it leaves the box and goes back into it through open doors, stands still while the patient is lifted onto it, and
  // rolls back only with the blanket and the straps on)
  for (let t = 0; t <= 1; t += 0.01) {
    const p = carePose(t);
    if (p.reach > 0) assert.equal(p.slide, 1, `out of the box at ${t}`);
    if (p.slide > 0.35) assert.ok(p.doors > 0.5, `the doors at ${t}`);
    if (p.lift > 0 && p.cover < 1) assert.equal(p.reach, 1, `beside the patient at ${t}`);
  }
  assert.deepEqual(handoverPose(0), { doors: 0, slide: 0, reach: 0, lift: 1, cover: 1, on: true, inside: true });
  assert.deepEqual(handoverPose(1), { doors: 1, slide: 1, reach: 1, lift: 1, cover: 1, on: true, inside: false });
});

/**
 * A driver over the mission on synthetic frames: a point with a heading that follows the marker's way (pure pursuit),
 * turning no faster than `lat` m/s² across allows, at up to `vmax`. `brake`: how it slows before a bend (m/s²; 1.1 is
 * rolling out with the foot off the pedal). It stops in each zone with the brake. Returns the run's end.
 */
function drive({ vmax, lat, brake, crashAt = null }) {
  const st = M.createState();
  let t = 0, x = M.start.x, z = M.start.z, h = M.start.heading, v = 0, index = 0, crashed = false;
  const p = { x: 0, z: 0 }, q = { x: 0, z: 0 };
  const legs = [{ route: OUT_ROUTE, len: OUT_LENGTH, s: 0 }, null, { route: BACK_ROUTE, len: BACK_LENGTH, s: 0 }, null];
  const radius = (route, s) => {
    const a = trailAt(route, s - 7, {}), b = trailAt(route, s, {}), c = trailAt(route, s + 7, {});
    const area = Math.abs((b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)) / 2;
    return area < 1e-4 ? 1e6 : (Math.hypot(b.x - c.x, b.z - c.z) * Math.hypot(a.x - c.x, a.z - c.z) * Math.hypot(a.x - b.x, a.z - b.z)) / (4 * area);
  };
  for (let n = 0; n < 60 * 20 / DT; n++) {
    t += DT * 1000;
    const ctx = frame({ x, z, heading: h, speed: v, t });
    M.update(ctx, st);
    // (js/missions.js: the feature's update before the step's check)
    stepRide(st, { vx: Math.sin(h) * v, vz: Math.cos(h) * v, heading: h }, DT);
    const res = M.objectives[index].check(ctx, st);
    if (res.fail) return { st, t, fail: res.fail };
    if (res.done) { index++; if (index === M.objectives.length) return { st, t, total: t + st.penaltyMs }; }
    const leg = legs[index];
    if (!leg) { v = Math.max(0, v - 6 * DT); x += Math.sin(h) * v * DT; z += Math.cos(h) * v * DT; continue; } // (standing in the zone)
    // where on the way, the point to steer for, what the bends ahead allow
    let best = Infinity;
    for (let s = Math.max(0, leg.s - 5); s <= Math.min(leg.len, leg.s + 40); s += 0.5) { trailAt(leg.route, s, p); const d = Math.hypot(p.x - x, p.z - z); if (d < best) { best = d; leg.s = s; } }
    trailAt(leg.route, Math.min(leg.len, leg.s + Math.max(5, 3.5 + v * 0.75)), q);
    const want = Math.atan2(q.x - x, q.z - z);
    let err = want - h; err = Math.atan2(Math.sin(err), Math.cos(err));
    let allowed = vmax;
    for (let d = 0; d <= 160 && leg.s + d <= leg.len; d += 3) {
      const vl = Math.min(vmax, Math.sqrt(lat * 0.8 * radius(leg.route, leg.s + d)));
      allowed = Math.min(allowed, Math.sqrt(vl * vl + 2 * brake * Math.max(0, d - 2)));
    }
    const rest = leg.len - leg.s;
    const stop = Math.sqrt(Math.max(0, 2 * 5 * (rest - 1.5))) + 0.5; // (into the zone on the brake)
    if (v > stop) v = Math.max(0, v - 6 * DT);
    else if (v > allowed) v = Math.max(0, v - brake * DT);
    else v = Math.min(allowed, stop, v + 3.9 * DT);
    const rate = Math.max(-lat / Math.max(v, 3), Math.min(lat / Math.max(v, 3), err * 2.5));
    h += rate * DT;
    x += Math.sin(h) * v * DT; z += Math.cos(h) * v * DT;
    assert.ok(best < 16, `the driver keeps to the way (${best.toFixed(1)} m off at ${Math.round(x)}, ${Math.round(z)})`);
    if (crashAt != null && !crashed && index === crashAt.index && leg.s > crashAt.s) { crashed = true; v = Math.max(0, v - crashAt.dv); } // (into a car's tail)
  }
  return { st, t, fail: 'never arrived' };
}

test('a brisk, gentle driver brings the patient in for gold; the medals and the points lost follow from how one drives', () => {
  // 60 km/h on the straights, off the pedal early and rolling into the bends
  const gentle = drive({ vmax: 16.7, lat: 3.4, brake: 1.8 });
  assert.ok(!gentle.fail, gentle.fail);
  assert.ok(gentle.st.delivered);
  assert.equal(gentle.st.crashes, 0);
  // (rolling out costs nothing: what is lost is the two stops on the brake, with nobody aboard at the first)
  assert.ok(gentle.st.comfort > 96, `gentle: ${gentle.st.comfort}`);
  assert.equal(medalFor(gentle.total, M.medals), 'gold', `gentle: ${(gentle.total / 1000).toFixed(0)} s`);
  assert.ok(gentle.total > M.medals.gold - 60000, `gold is not given away: ${(gentle.total / 1000).toFixed(0)} s`);
  assert.equal(M.summary(gentle.st).length, 1);
  // faster, braking late and hard, the bends at the tyres' limit: quicker on the clock, but the patient pays for it
  const rough = drive({ vmax: 22, lat: 6.2, brake: 6 });
  assert.ok(!rough.fail, rough.fail);
  assert.ok(rough.t < gentle.t - 20000, 'the rough ride is quicker on the clock');
  assert.ok(rough.st.comfort < 75, `rough: ${rough.st.comfort}`);
  assert.equal(rough.st.penaltyMs, Math.round((100 - rough.st.comfort) * AMBULANCE.pointMs));
  assert.ok(rough.total > gentle.total - 15000, `it gains little by it: ${(rough.total / 1000).toFixed(0)} s to ${(gentle.total / 1000).toFixed(0)} s`);
  // the gentle driver runs into a car's tail on each leg: 10 s out, 10 s and the patient's points back
  const out = drive({ vmax: 16.7, lat: 3.4, brake: 1.8, crashAt: { index: 0, s: 800, dv: 6 } });
  assert.equal(out.st.crashes, 1);
  assert.ok(out.st.comfort > 96);
  assert.ok(out.st.penaltyMs >= AMBULANCE.crashMs);
  const back = drive({ vmax: 16.7, lat: 3.4, brake: 1.8, crashAt: { index: 2, s: 800, dv: 6 } });
  assert.equal(back.st.crashes, 1);
  assert.ok(back.st.comfort < gentle.st.comfort - joltLoss(6) + 0.5);
  assert.ok(back.total > gentle.total + AMBULANCE.crashMs + joltLoss(6) * AMBULANCE.pointMs - 1000);
  assert.notEqual(medalFor(back.total, M.medals), 'gold', 'a collision with the patient aboard costs the gold');
  assert.equal(M.summary(back.st).length, 2);
  // a slow, careful run (40 km/h) still gets a medal
  const slow = drive({ vmax: 11.1, lat: 2.5, brake: 1.8 });
  assert.ok(!slow.fail);
  assert.ok(medalFor(slow.total, M.medals), `slow: ${(slow.total / 1000).toFixed(0)} s`);
});

test('the steps: the zone and the stand at the scene, the patient aboard only then, the stand at the bay, the clock', () => {
  const st = M.createState();
  const [alarm, care, transport, handover] = M.objectives;
  const tick = (o, over) => { const ctx = frame(over); M.update(ctx, st); return o.check(ctx, st); };
  // out: the marker leads along the way, the hint asks for the blue light until it is on
  const first = tick(alarm, { x: M.start.x, z: M.start.z });
  assert.equal(first.hint, 'Turn on the blue lights [K]');
  assert.ok(first.target && Math.hypot(first.target.x - M.start.x, first.target.z - M.start.z) < 90, 'the marker is a stretch ahead on the way');
  st.blue = true;
  assert.equal(tick(alarm, { x: M.start.x, z: M.start.z }).hint, null);
  // (far off the way the marker is the destination itself)
  const lost = tick(alarm, { x: -600, z: 900 });
  assert.deepEqual([lost.target.x, lost.target.z], [SCENE.stop.x, SCENE.stop.z]);
  assert.equal(tick(alarm, { x: SCENE.stop.x + 3, z: SCENE.stop.z, speed: 8 }).done, true, 'driving into the zone');
  // the care: only standing, only in the zone
  assert.equal(tick(care, { x: SCENE.stop.x, z: SCENE.stop.z, speed: 3 }).progress, 0);
  assert.equal(tick(care, { x: SCENE.stop.x + 30, z: SCENE.stop.z, speed: 0 }).progress, 0);
  let res = null, n = 0;
  do { res = tick(care, { x: SCENE.stop.x, z: SCENE.stop.z, speed: 0 }); n++; } while (!res.done && n < 1000);
  assert.ok(Math.abs(n * DT - AMBULANCE.careS) < 0.1, `${AMBULANCE.careS} s standing`);
  assert.equal(st.loaded, true);
  // back: the patient's value is the bar; the bay ends it, the stand hands the patient over
  const way = tick(transport, { x: SCENE.stop.x, z: SCENE.stop.z });
  assert.equal(way.progress, 1);
  assert.equal(way.done, false);
  st.comfort = 62.4;
  assert.equal(tick(transport, { x: -500, z: -250 }).progress, 0.624);
  assert.equal(tick(transport, { x: SPITAL_BAY.x + 2, z: SPITAL_BAY.z - 2, speed: 5 }).done, true);
  assert.equal(tick(handover, { x: SPITAL_BAY.x, z: SPITAL_BAY.z, speed: 4 }).progress, 0);
  n = 0;
  do { res = tick(handover, { x: SPITAL_BAY.x, z: SPITAL_BAY.z, speed: 0 }); n++; } while (!res.done && n < 1000);
  assert.ok(Math.abs(n * DT - AMBULANCE.handoverS) < 0.1);
  assert.equal(st.delivered, true);
  assert.equal(st.loaded, false);
  // the clock: past the limit every step fails
  for (const o of M.objectives) assert.match(o.check(frame({ x: 0, z: 0, t: AMBULANCE.timeLimitMs + 1 }), M.createState()).fail, /Too late/);
});
