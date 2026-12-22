import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import {
  SOS, SOS_ID, SOS_RUNS, SOS_CASUALTY_RUN, SOS_MISSION, SOS_MISSIONS, SOS_SKI_PARAMS, SOS_TOW_PARAMS, COMFORT_KINDS,
  sosCourse, sosPlaces, projectOnWay, besidePiste, createTowFilter, towInput, createTow, stepTow, createComfort, comfortStep,
  comfortPenaltyMs, createTowRun, stepTowRun, sosBot
} from '../js/missions-data-sos.js';
import { createRider, stepRider, riderSpeed, SKI_PARAMS } from '../js/missions-data-snow.js';
import { SKI_PISTES } from '../js/ski-pistes-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { JSCHALP } from '../js/jschalp-data.js';
import { BERGBAHNEN } from '../js/bergbahnen-data.js';
import { MISSIONS, getMission } from '../js/missions-data.js';
import { medalFor } from '../js/missions-progress.js';
import { PAY } from '../js/economy.js';

const DT = 1 / 60;
const m = SOS_MISSION, course = m.course, P = m.places;
const { groundHeight } = await import('../js/terrain.js');

const inRing = (r, x, z) => {
  let c = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c;
  return c;
};
const buildingAt = (x, z) => DAVOS_DATA.buildings.find((b) => Math.abs(b.ring[0] - x) < 200 && Math.abs(b.ring[1] - z) < 200 && inRing(b.ring, x, z));
/** Inside a building of the map, or one of the Jschalp's parts as built by hand (js/jschalp-data.js) */
const inBuilding = (x, z) => !!buildingAt(x, z) || JSCHALP.parts.some((p) => inRing(p.ring.flat(), x, z));
/** The distance to the nearest wall of the Jschalp (m) */
const jschalpWall = (x, z) => {
  let best = Infinity;
  for (const p of JSCHALP.parts) for (let i = 0; i < p.ring.length; i++) {
    const a = p.ring[i], b = p.ring[(i + 1) % p.ring.length], dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
  }
  return best;
};
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** A slope falling along +z by `grade` (0.3: 30 %), level across */
const plane = (grade) => (x, z) => 1000 - z * grade;
const frame = (p, speed = 0, dt = 0.1) => ({ mode: 'person', x: p.x, y: 0, z: p.z, heading: 0, speed, dt, t: 0 });

/** The first leg on the real mountain: the bot on skis from the summit to a stop beside the casualty */
function skiLeg(speed) {
  const r = createRider(P.start.x, groundHeight(P.start.x, P.start.z), P.start.z, P.start.heading);
  const stopS = projectOnWay(course, P.casualty.x, P.casualty.z).s + 3;
  let t = 0, top = 0;
  while (t < 240) {
    const b = sosBot(course, r, { speed, stopS, brake: 2.6, look: 0.9, edges: false });
    for (let k = 0; k < 2; k++) stepRider(r, b, DT / 2, groundHeight, SOS_SKI_PARAMS);
    t += DT; top = Math.max(top, riderSpeed(r));
    if (dist(r, P.casualty) < SOS.care.radius && riderSpeed(r) < SOS.care.still) break;
  }
  return { t, top, d: dist(r, P.casualty) };
}

/** The second: the sledge from beside the casualty to a stop in the hand-over's ring (or until the patient has enough) */
function towLeg(drive, limit = 400) {
  const run = createTowRun(P.hitch.x, P.hitch.z, P.hitch.heading, groundHeight);
  const jolts = [];
  let top = 0, done = false;
  while (run.t < limit && run.comfort.value > 0) {
    const jolt = stepTowRun(run, drive(run), DT, groundHeight, course);
    if (jolt) jolts.push({ ...jolt, s: projectOnWay(course, run.rider.x, run.rider.z).s });
    top = Math.max(top, riderSpeed(run.rider));
    if (dist(run.rider, P.handover) < P.handover.r && riderSpeed(run.rider) <= SOS.handover.still) { done = true; break; }
  }
  return { t: run.t, top, done, jolts, comfort: run.comfort, run };
}
const pilot = (speed, opts = {}) => (run) => sosBot(course, run.rider, { speed, brake: 2.2, ...opts });

test('the piste rescue: one mission, in winter, on skis, by the clock, with its features, its pay and its modules', () => {
  assert.deepEqual(SOS_MISSIONS.map((q) => q.id), [SOS_ID]);
  assert.equal(SOS_ID, 'sos-jakobshorn');
  assert.ok(MISSIONS.includes(m));
  assert.equal(getMission('sos-jakobshorn'), m);
  assert.equal(m.board, 'sos-jakobshorn-1');
  assert.deepEqual(m.features, ['skis', 'sos'], 'the skier first: the rescue rides on its rider');
  assert.equal(m.mode, 'person'); assert.equal(m.season, 'winter'); assert.equal(m.time, 'midday');
  assert.ok(!m.scoreMode, 'a time mission');
  assert.ok(m.medals.gold < m.medals.silver && m.medals.silver < m.medals.bronze);
  assert.equal(m.bonusMs, m.medals.gold);
  assert.ok(m.medals.gold >= 180000 && m.medals.gold <= 300000, 'a gold run of three to five minutes');
  assert.match(m.colour, /^#[0-9a-f]{6}$/);
  assert.equal(m.icon, 'akja');
  assert.match(readFileSync(new URL('../js/missions-world.js', import.meta.url), 'utf8'), /case 'akja':/);
  assert.ok(PAY['sos-jakobshorn'], 'the shift is paid (js/economy.js)');
  assert.deepEqual(m.objectives.map((o) => o.id), ['reach', 'care', 'descent']);
  const source = readFileSync(new URL('../js/missions.js', import.meta.url), 'utf8');
  assert.match(source, /import \{ SOS_FEATURES \} from '\.\/missions-sos\.js';/);
  assert.match(source, /Object\.assign\(FEATURES, SOS_FEATURES\)/);
  const html = readFileSync(new URL('../play.html', import.meta.url), 'utf8');
  for (const file of ['missions-data-sos.js', 'missions-sos.js']) assert.equal(html.split(`href="./js/${file}"`).length, 2, `${file} is preloaded once`);
  // (the hooks it rides on: the skier's own keys and numbers, the skiers on the runs)
  assert.match(readFileSync(new URL('../js/missions-snow.js', import.meta.url), 'utf8'), /if \(s\.inputFilter\) input = s\.inputFilter\(input, dt, r\);/);
  assert.match(readFileSync(new URL('../js/winter-sports.js', import.meta.url), 'utf8'), /group\.userData\.riders = agents;/);
});

test('the way down is OpenStreetMap\'s: Jakobshorn Nord, the Bräma, the Traverse, 2.4 km and 630 m of drop on the real terrain', () => {
  const names = SOS_RUNS.map((id) => SKI_PISTES.runs.find((r) => r.id === id)?.name);
  assert.deepEqual(names, ['Jakobshorn Nord', 'Jakobshorn Nord', 'Bräma (rot)', 'Bräma (rot)', 'Traverse']);
  assert.equal(SKI_PISTES.runs.find((r) => r.id === SOS_CASUALTY_RUN).d, 'intermediate', 'the casualty lies on the red part');
  assert.ok(course.length > 2300 && course.length < 2500, `${course.length.toFixed(0)} m`);
  const [x0, z0, x1, z1] = DAVOS_DATA.meta.bounds;
  for (let i = 0; i < course.pts.length; i += 2) {
    const x = course.pts[i], z = course.pts[i + 1];
    assert.ok(x > x0 && x < x1 && z > z0 && z < z1, `node ${i / 2} on the map`);
    // (the ridge track's second node lies under the summit station's terrace, OSM w328492013: the piste passes below it)
    if (i / 2 === 1) assert.equal(buildingAt(x, z)?.id, 'w328492013');
    else assert.ok(!inBuilding(x, z), `node ${i / 2} outside every building`);
  }
  const top = groundHeight(P.start.x, P.start.z), bottom = groundHeight(P.handover.x, P.handover.z);
  assert.ok(top - bottom > 600 && top - bottom < 660, `${(top - bottom).toFixed(0)} m of drop`);
  assert.ok(top > 1000, 'the start is on the summit (2590 m: y 1032)');
  // (without the pistes' data the mission still has its way: the fallback is the same line)
  const bare = sosCourse([]);
  assert.ok(Math.abs(bare.length - course.length) < 45, `${bare.length.toFixed(0)} m`); // (the corners only: a little shorter)
  assert.ok(dist(sosPlaces(bare).casualty, P.casualty) < 12);
  // the edge that throws a sledge: on the way, between the casualty and the hand-over
  assert.equal(course.edges.length, 1);
  assert.ok(course.edges[0].s > course.casualtyS + 500 && course.edges[0].s < course.length - 100);
  assert.ok(Math.abs(projectOnWay(course, course.edges[0].x, course.edges[0].z).d) < 6);
});

test('the places: the start by the summit station, the casualty at the Bräma\'s edge, the sledge beside them, a level hand-over at the Jschalp', () => {
  const s = m.start;
  assert.ok(!inBuilding(s.x, s.z), 'the start is not inside a building');
  assert.ok(Math.abs(projectOnWay(course, s.x, s.z).s - SOS.start) < 0.5);
  // (facing down the way)
  const ahead = { x: s.x + Math.sin(s.heading) * 10, z: s.z + Math.cos(s.heading) * 10 };
  assert.ok(projectOnWay(course, ahead.x, ahead.z).s > SOS.start + 8);
  for (const other of MISSIONS) {
    if (other === m) continue;
    const pin = other.pin || other.start;
    assert.ok(dist(pin, s) > 30, `${other.id}'s pin is ${dist(pin, s).toFixed(0)} m away`);
  }
  // the casualty: 200 m down the red part, at its edge and on the piste
  const c = projectOnWay(course, P.casualty.x, P.casualty.z);
  assert.ok(Math.abs(c.s - course.casualtyS) < 1.5 && Math.abs(Math.abs(c.d) - Math.abs(SOS.casualtySide)) < 0.6);
  assert.ok(Math.abs(c.d) < course.half);
  assert.ok(groundHeight(P.skis.x, P.skis.z) > groundHeight(P.casualty.x, P.casualty.z) + 1, 'the crossed skis stand above the casualty');
  assert.ok(Math.abs(dist(P.skis, P.casualty) - 9) < 0.01);
  // the sledge and its people: beside the casualty, on the piste, nobody in anybody
  assert.ok(Math.abs(dist(P.sledge, P.casualty) - 2.8) < 0.3);
  assert.ok(Math.abs(dist(P.hitch, P.sledge) - SOS.hitch) < 0.01);
  assert.ok(groundHeight(P.hitch.x, P.hitch.z) < groundHeight(P.sledge.x, P.sledge.z), 'the shafts point down the piste');
  assert.ok(Math.abs(projectOnWay(course, P.sledge.x, P.sledge.z).d) < Math.abs(c.d), 'the sledge stands towards the middle');
  const people = [P.casualty, P.companion, P.colleague, P.hitch];
  for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) assert.ok(dist(people[i], people[j]) > 1.2, `${i}/${j}`);
  assert.ok(dist(P.colleague, P.sledge) > 1.2 && dist(P.companion, P.sledge) > 1.2);
  assert.ok(dist(P.hitch, P.casualty) < SOS.care.radius, 'the care ends within reach of the shafts');
  // the people are the runtime's (js/missions-sos.js), no props; the casualty sits facing the sledge, not up the piste
  assert.deepEqual(m.props, []);
  assert.equal(P.crew.length, 2);
  const f = [Math.sin(P.sitting), Math.cos(P.sitting)], to = [P.sledge.x - P.casualty.x, P.sledge.z - P.casualty.z];
  assert.ok(f[0] * to[0] + f[1] * to[1] > 0.7 * Math.hypot(...to), 'the casualty faces the sledge');
  assert.ok(f[0] * Math.sin(P.down) + f[1] * Math.cos(P.down) > 0, 'their feet down the piste');
  // the hand-over: outside every building, its ring level enough to stop a sledge in, the crew past it
  const H = P.handover;
  assert.ok(!inBuilding(H.x, H.z));
  const g0 = groundHeight(H.x, H.z);
  for (let a = 0; a < 16; a++) {
    const x = H.x + Math.sin(a * Math.PI / 8) * H.r, z = H.z + Math.cos(a * Math.PI / 8) * H.r;
    assert.ok(!inBuilding(x, z), `the ring at ${a} is outside every building`);
    assert.ok(Math.abs(groundHeight(x, z) - g0) < 1, `the ring at ${a}: ${(groundHeight(x, z) - g0).toFixed(1)} m off level`);
  }
  assert.ok(jschalpWall(H.x, H.z) > H.r + 3 && jschalpWall(H.x, H.z) < 20, `${jschalpWall(H.x, H.z).toFixed(1)} m from the Jschalp's walls`);
  for (const q of P.crew) { assert.ok(!inBuilding(q.x, q.z)); assert.ok(jschalpWall(q.x, q.z) > 3); assert.ok(dist(q, H) > H.r + 1); assert.ok(Math.abs(groundHeight(q.x, q.z) - g0) < 1.5); }
  assert.ok(dist(P.crew[0], P.crew[1]) > 2);
  assert.ok(!inBuilding(P.sign.x, P.sign.z) && jschalpWall(P.sign.x, P.sign.z) > 3 && dist(P.sign, H) > H.r + 2);
  // (the sign looks at the ring)
  assert.ok(Math.sin(P.sign.heading) * (H.x - P.sign.x) + Math.cos(P.sign.heading) * (H.z - P.sign.z) > H.r);
  // clear of the Bräma Jet's valley station beside it: the chairs' line from its station to its first pylon
  const [c0, c1] = BERGBAHNEN.ropeways.find((r) => r.name === 'Bräma Jet').supports;
  const fromChairs = (q) => { const dx = c1.x - c0.x, dz = c1.z - c0.z, t = Math.max(0, Math.min(1, ((q.x - c0.x) * dx + (q.z - c0.z) * dz) / (dx * dx + dz * dz))); return Math.hypot(q.x - c0.x - dx * t, q.z - c0.z - dz * t); };
  assert.ok(fromChairs(H) > H.r + 6, `${fromChairs(H).toFixed(1)} m from the chairs`);
  for (const q of [...P.crew, P.sign]) assert.ok(fromChairs(q) > 7, `${fromChairs(q).toFixed(1)} m from the chairs`);
  // the banners: before the edge, on the way
  assert.equal(P.banners.length, 1);
  const b = projectOnWay(course, P.banners[0].x, P.banners[0].z);
  assert.ok(course.edges[0].s - b.s > 25 && course.edges[0].s - b.s < 60 && Math.abs(b.d) < 1);
  assert.equal(besidePiste(course, P.casualty.x, P.casualty.z), 0);
});

test('the keys with the sledge behind: hands off holds a plough, W lets it run, S brakes, the steer comes slowly', () => {
  const held = (input, speed, seconds = 2) => { const f = createTowFilter(); let out; for (let t = 0; t < seconds; t += DT) out = towInput(input, f, speed, DT); return out; };
  assert.equal(held({}, SOS.cruise.from - 1).brake, 0, 'no plough under the cruise');
  assert.ok(Math.abs(held({}, SOS.cruise.to + 3).brake - SOS.cruise.hold) < 0.01, 'all of the cruise plough over it');
  const mid = held({}, (SOS.cruise.from + SOS.cruise.to) / 2).brake;
  assert.ok(mid > 0.3 && mid < SOS.cruise.hold - 0.2);
  assert.ok(held({ tuck: 1 }, 14).brake < 0.01, 'W opens the plough');
  assert.equal(held({ tuck: 1 }, 14).tuck, 1);
  assert.ok(held({ brake: 1 }, 3).brake > 0.99, 'S is the whole brake, at any speed');
  assert.equal(held({ brake: 1, tuck: 1 }, 14).tuck, 0);
  // the steer: full lock takes 1/steerRate s
  const f = createTowFilter();
  towInput({ steer: 1 }, f, 8, 0.1);
  assert.ok(Math.abs(f.steer - SOS.steerRate * 0.1) < 1e-9);
  for (let t = 0; t < 1; t += DT) towInput({ steer: 1 }, f, 8, DT);
  assert.equal(f.steer, 1);
  assert.equal(towInput({ steer: -1, spin: 1, flip: 1, grab: true }, f, 8, DT).spin, 0, 'no tricks with a patient');
});

test('the sledge is heavier than a skier: slow to turn, held by the plough, stopped by the brake on the Bräma\'s steepest pitch', () => {
  assert.ok(SOS_TOW_PARAMS.turnRate < SKI_PARAMS.turnRate * 0.7);
  assert.ok(SOS_TOW_PARAMS.maxSpeed < SKI_PARAMS.maxSpeed);
  const ride = (grade, input, seconds, v0 = 0) => {
    const h = plane(grade), run = createTowRun(0, 0, 0, h);
    run.rider.vz = v0;
    let top = 0;
    for (let t = 0; t < seconds; t += DT) { stepTowRun(run, input, DT, h); top = Math.max(top, riderSpeed(run.rider)); }
    return { v: riderSpeed(run.rider), top, run };
  };
  // hands off on 30 % and on 45 %: the plough holds a pace the patient takes
  for (const grade of [0.3, 0.45]) {
    const off = ride(grade, {}, 40);
    assert.ok(off.v > 6 && off.top < SOS.comfort.speed, `${grade}: ${off.v.toFixed(1)} m/s, top ${off.top.toFixed(1)}`);
    assert.equal(off.run.comfort.value, 100);
  }
  // W: it runs away, past what the patient takes
  const open = ride(0.3, { tuck: 1 }, 30);
  assert.ok(open.top > SOS.comfort.speed + 2, `${open.top.toFixed(1)} m/s`);
  assert.ok(open.top <= SOS_TOW_PARAMS.maxSpeed + 0.5);
  assert.ok(open.run.comfort.lost.speed > 10);
  // S on 51 % from 12 m/s: stopped within a few seconds
  const stop = ride(0.51, { brake: 1 }, 14, 12);
  assert.ok(stop.v < 0.6, `${stop.v.toFixed(2)} m/s`);
  // a full lock at the cruise: a wide arc, not a swing (under 40° in the first second)
  const h = plane(0.3), run = createTowRun(0, 0, 0, h);
  run.rider.vz = 9;
  for (let t = 0; t < 1; t += DT) stepTowRun(run, { steer: 1 }, DT, h);
  const turned = Math.abs(run.rider.heading);
  assert.ok(turned > 0.08 && turned < 0.7, `${turned.toFixed(2)} rad`);
});

test('the sledge follows on its shafts like a trailer and feels the turns and the knolls', () => {
  const flat = () => 0;
  // round a circle of 20 m at 10 m/s: v²/r = 5 m/s², about half a g
  const rider = { x: 20, y: 0, z: 0, heading: 0, airborne: false };
  const tow = createTow(rider, flat);
  assert.ok(Math.abs(tow.z + SOS.hitch) < 1e-9 && tow.x === 20);
  for (let t = 0, a = 0; t < 8; t += DT) {
    a += (10 / 20) * DT;
    rider.x = Math.cos(a) * 20; rider.z = Math.sin(a) * 20; rider.heading = Math.atan2(-Math.sin(a), Math.cos(a));
    stepTow(tow, rider, DT, flat);
    assert.ok(Math.abs(Math.hypot(rider.x - tow.x, rider.z - tow.z) - SOS.hitch) < 1e-6, 'the shafts keep their length');
  }
  assert.ok(Math.abs(tow.latG - 0.5) < 0.08, `${tow.latG.toFixed(2)} g`);
  assert.ok(tow.vertG < 0.01);
  assert.ok(Math.hypot(tow.x, tow.z) < 20, 'it cuts the corner');
  // straight over a knoll (the grade breaks from level to 40 % within 4 m) at 10 m/s and at 4
  const knoll = (x, z) => (z < 0 ? 0 : z < 4 ? -0.05 * z * z : -0.8 - (z - 4) * 0.4);
  const over = (v) => {
    const r = { x: 0, y: 0, z: -20, heading: 0, airborne: false }, t2 = createTow(r, knoll);
    let worst = 0;
    for (let t = 0; t < 40 / v; t += DT) { r.z += v * DT; stepTow(t2, r, DT, knoll); worst = Math.max(worst, t2.vertG); }
    return { worst, pitch: t2.pitch };
  };
  const fast = over(10), slow = over(4);
  assert.ok(fast.worst > SOS.comfort.vertG && slow.worst < SOS.comfort.vertG, `${fast.worst.toFixed(2)} g / ${slow.worst.toFixed(2)} g`);
  assert.ok(Math.abs(fast.pitch + Math.atan(0.4)) < 0.02, 'its nose follows the slope');
});

test('the patient\'s comfort: what takes of it, the jolts, the end of it, the penalty', () => {
  const C = SOS.comfort;
  const calm = createComfort();
  for (let t = 0; t < 60; t += DT) assert.equal(comfortStep(calm, { speed: C.speed - 0.1, vertG: C.vertG - 0.01, latG: C.latG - 0.01, impact: C.landFrom, off: C.offMargin }, DT), null);
  assert.equal(calm.value, 100);
  assert.equal(calm.strain, null);
  assert.equal(comfortPenaltyMs(calm), 0);
  // each strain alone takes of its own account, at its own rate
  const one = (signals, seconds = 1) => { const c = createComfort(); for (let t = 0; t < seconds - 1e-9; t += DT) comfortStep(c, signals, DT); return c; };
  const speed = one({ speed: C.speed + 2 });
  assert.ok(Math.abs(speed.lost.speed - 2 * C.speedLoss) < 0.05 && speed.strain === 'speed');
  const bump = one({ vertG: C.vertG + 0.5 });
  assert.ok(Math.abs(bump.lost.bump - 0.5 * C.vertLoss) < 0.2 && bump.strain === 'bump');
  const turn = one({ latG: C.latG + 0.5 });
  assert.ok(Math.abs(turn.lost.turn - 0.5 * C.latLoss) < 0.2 && turn.strain === 'turn');
  const off = one({ off: C.offMargin + 1 });
  assert.ok(Math.abs(off.lost.off - C.offLoss) < 0.1 && off.strain === 'off');
  for (const c of [speed, bump, turn, off]) assert.ok(Math.abs(100 - c.value - COMFORT_KINDS.reduce((n, k) => n + c.lost[k], 0)) < 1e-9);
  // (the strain's hint lingers a moment, then goes)
  for (let t = 0; t < 1.2; t += DT) comfortStep(speed, {}, DT);
  assert.equal(speed.strain, null);
  // a hard landing: a jolt by its impact, capped; a skier run into: a jolt of its own
  const c = createComfort();
  const land = comfortStep(c, { impact: C.landFrom + 2 }, DT);
  assert.deepEqual(land, { kind: 'bump', loss: 2 * C.landPer });
  assert.equal(comfortStep(createComfort(), { impact: 99 }, DT).loss, C.joltMax);
  const hit = comfortStep(c, { hit: true }, DT);
  assert.deepEqual(hit, { kind: 'hit', loss: C.hit });
  assert.equal(c.jolts, 2);
  assert.ok(Math.abs(c.value - (100 - 2 * C.landPer - C.hit)) < 1e-9);
  assert.equal(comfortPenaltyMs(c), Math.round((2 * C.landPer + C.hit) * C.secondsPerPoint * 10) * 100);
  // it ends at zero and stays there
  const gone = one({ speed: C.speed + 6 }, 30);
  assert.equal(gone.value, 0);
  assert.equal(comfortStep(gone, { hit: true }, DT), null);
  assert.equal(comfortPenaltyMs(gone), 100 * C.secondsPerPoint * 1000);
});

test('the steps: there within 18 m, the care only standing beside the casualty, the hand-over only stopped in its ring', () => {
  const [reach, care, descent] = m.objectives;
  const st = m.createState();
  const near = (d) => ({ x: P.casualty.x + d, z: P.casualty.z });
  assert.equal(reach.check(frame(near(SOS.reach + 2), 20), st).done, false);
  const there = reach.check(frame(near(SOS.reach - 1), 20), st);
  assert.equal(there.done, true);
  assert.equal(there.target.style, 'hazard');
  // the care: not while moving, not from afar, then 6 s
  for (let i = 0; i < 50; i++) care.check(frame(near(4), SOS.care.still + 0.5), st);
  for (let i = 0; i < 50; i++) care.check(frame(near(SOS.care.radius + 1), 0), st);
  assert.equal(st.care, 0);
  assert.ok(care.check(frame(near(SOS.care.radius + 20), 0), st).hint, 'overshot: the hint how to get back up');
  let v;
  for (let i = 0; i < 59; i++) v = care.check(frame(near(4), 0.3), st);
  assert.equal(v.done, false);
  assert.ok(v.progress > 0.95 && !st.loaded);
  for (let i = 0; i < 2; i++) v = care.check(frame(near(4), 0.3), st);
  assert.equal(v.done, true);
  assert.equal(st.loaded, true);
  // the descent: the ring, and still
  const H = P.handover;
  assert.equal(descent.check(frame({ x: H.x + H.r + 1, z: H.z }, 0), st).done, false);
  const rolling = descent.check(frame(H, SOS.handover.still + 1), st);
  assert.equal(rolling.done, false);
  assert.equal(rolling.text, 'Stop at the hand-over');
  const stopped = descent.check(frame({ x: H.x + 3, z: H.z - 3 }, 1), st);
  assert.equal(stopped.done, true);
  assert.equal(stopped.fail, null);
  assert.deepEqual([stopped.target.x, stopped.target.z, stopped.target.r], [H.x, H.z, H.r]);
  // the edge ahead: its warning within `warn` m before it, not after
  const edge = course.edges[0], before = { x: course.pts[0], z: course.pts[1] };
  const along = (s) => { for (let i = 1; i < course.cum.length; i++) if (course.cum[i] >= s) { const k = (s - course.cum[i - 1]) / (course.cum[i] - course.cum[i - 1]); return { x: course.pts[i * 2 - 2] + (course.pts[i * 2] - course.pts[i * 2 - 2]) * k, z: course.pts[i * 2 - 1] + (course.pts[i * 2 + 1] - course.pts[i * 2 - 1]) * k }; } return before; };
  assert.match(descent.check(frame(along(edge.s - edge.warn + 5), 10), st).hint, /edge ahead/);
  assert.equal(descent.check(frame(along(edge.s - edge.warn - 20), 10), st).hint, null);
  assert.doesNotMatch(descent.check(frame(along(edge.s + 15), 10), st).hint || '', /edge ahead/);
  // the patient's strain as the hint; the end of the comfort fails the run
  st.comfort.strain = 'speed';
  assert.match(descent.check(frame(P.casualty, 14), st).hint, /Too fast/);
  st.comfort.value = 0;
  assert.match(descent.check(frame(P.casualty, 3), st).fail, /Rega/);
  // the lost comfort is the time's penalty; the top speed counts with the sledge only
  const s2 = m.createState();
  m.update(frame(P.casualty, 30), s2);
  assert.equal(s2.topKmh, 0);
  s2.loaded = true; s2.comfort.value = 90;
  m.update(frame(P.casualty, 11), s2);
  assert.equal(s2.penaltyMs, 5000);
  assert.equal(s2.topKmh, 40);
});

test('overshot the casualty: W at a crawl steps back up the slope', () => {
  const h = plane(0.25), r = createRider(0, h(0, 0), 0, Math.PI); // (facing up the slope)
  for (let t = 0; t < 6; t += DT) stepRider(r, { steer: 0, tuck: 1, brake: 0 }, DT, h, SOS_SKI_PARAMS);
  assert.ok(r.z < -6, `${(-r.z).toFixed(1)} m up in 6 s`);
});

test('the bot on the real mountain: a tidy run is gold, a slow one still earns its medal, the careless lose the patient', () => {
  const ski = skiLeg(22);
  assert.ok(ski.t > 45 && ski.t < 80, `on skis to the casualty in ${ski.t.toFixed(1)} s`);
  assert.ok(ski.d < SOS.care.radius, `stopped ${ski.d.toFixed(1)} m from the casualty`);
  assert.ok(ski.top * 3.6 > 70, 'the Nord is a black run');
  const total = (leg, skiS = ski.t) => (skiS + SOS.care.seconds + leg.t) * 1000 + comfortPenaltyMs(leg.comfort);
  // at 43 km/h, slow over the edge: the patient hardly notices
  const tidy = towLeg(pilot(12));
  assert.ok(tidy.done, 'the tidy run arrives');
  assert.ok(tidy.comfort.value > 95, `comfort ${tidy.comfort.value.toFixed(1)}`);
  assert.ok(tidy.top <= SOS.comfort.speed + 0.3, `top ${(tidy.top * 3.6).toFixed(0)} km/h`);
  assert.equal(tidy.jolts.length, 0);
  assert.ok(tidy.t > 100 && tidy.t < 135, `${tidy.t.toFixed(1)} s with the sledge`);
  assert.equal(medalFor(total(tidy), m.medals), 'gold', `${(total(tidy) / 1000).toFixed(1)} s`);
  assert.ok(total(tidy) > m.medals.gold - 40000, 'gold is not given away');
  // at 29 km/h all the way, after a careful descent on skis: no gold, but a medal
  const slow = towLeg(pilot(8));
  assert.ok(slow.done && slow.comfort.value > 99);
  const slowTotal = total(slow, ski.t + 35);
  assert.notEqual(medalFor(slowTotal, m.medals), 'gold', `${(slowTotal / 1000).toFixed(1)} s`);
  assert.ok(medalFor(slowTotal, m.medals), `${(slowTotal / 1000).toFixed(1)} s`);
  // at 50 km/h: faster down, and the penalty eats it
  const fast = towLeg(pilot(14));
  assert.ok(fast.done && fast.t < tidy.t);
  assert.ok(fast.comfort.lost.speed > 40, `lost to the speed: ${fast.comfort.lost.speed.toFixed(1)}`);
  assert.ok(total(fast) > total(tidy), 'speeding does not pay');
  // W all the way: the patient has enough long before the Jschalp
  const mad = towLeg((run) => ({ ...sosBot(course, run.rider, { speed: 99 }), tuck: 1, brake: 0 }));
  assert.equal(mad.done, false);
  assert.equal(mad.comfort.value, 0);
  assert.ok(mad.t < 40);
  // the cat-track edge at 36 km/h: the sledge flies and lands hard; crept over, nothing
  const blind = towLeg(pilot(10, { edges: false }));
  const edge = course.edges[0];
  const landing = blind.jolts.find((j) => j.kind === 'bump' && j.s > edge.s - 5 && j.s < edge.s + 40);
  assert.ok(landing && landing.loss > 10, `the edge's landing: ${landing ? landing.loss.toFixed(1) : 'none'}`);
  assert.ok(!towLeg(pilot(10)).jolts.length);
});
