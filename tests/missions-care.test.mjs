import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CARE_MISSIONS,
  CAST_MISSION, SPITAL, CAST, CAST_STAGES, CAST_PATIENTS, createCastGame, castStep, castPickLeg, castPickLength, castConfirm, castInk, castGaps, castLumps, wrapEvenness, wrapSpeed, wetWindow
} from '../js/missions-data-care.js';
import { MISSIONS, getMission } from '../js/missions-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { WORLD_BOUNDS } from '../js/davos-frame.js';
import { medalFor, missionMedals, missionPin } from '../js/missions-progress.js';

// (js/missions-data-care.js is three.js-free: the plaster room on synthetic frames)
const DT = 1 / 30;

const inRing = (r, x, z) => {
  let c = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const xi = r[i], zi = r[i + 1], xj = r[j], zj = r[j + 1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
};
const insideBuilding = (x, z) => DAVOS_DATA.buildings.find((b) => inRing(b.ring, x, z));
/** The straight line a → b: outside every footprint, with room for the walker's body at every half metre */
function assertWalkable(a, b, what) {
  const len = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(len / 0.5);
  for (let i = 0; i <= n; i++) {
    const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n;
    for (const [ox, oz] of [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]]) assert.equal(insideBuilding(x + ox, z + oz)?.id, undefined, `${what}: a building at ${x.toFixed(1)}, ${z.toFixed(1)}`);
  }
}

test('the care mission is registered, scored, with its pin apart', () => {
  assert.deepEqual(CARE_MISSIONS.map((m) => m.id), ['cast-spital']);
  for (const m of CARE_MISSIONS) {
    assert.equal(getMission(m.id), m);
    assert.ok(MISSIONS.includes(m));
    assert.ok(m.scoreMode);
    assert.equal(m.season, 'winter');
    assert.equal(m.mode, 'person');
    const l = missionMedals(m);
    assert.ok(l.gold > l.silver && l.silver > l.bronze);
    assert.equal(m.score(m.createState()), 0, 'nothing done, nothing scored');
    const [x0, z0, x1, z1] = WORLD_BOUNDS;
    assert.ok(m.start.x > x0 && m.start.x < x1 && m.start.z > z0 && m.start.z < z1);
  }
  const pins = MISSIONS.map((m) => ({ id: m.id, ...missionPin(m) }));
  for (const a of pins.filter((p) => CARE_MISSIONS.some((m) => m.id === p.id))) {
    for (const b of pins) if (a.id !== b.id) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 30, `${a.id} vs ${b.id}`);
  }
});

test('the starts and the door lie outside every footprint, facing the first objective, the straight way free', () => {
  for (const m of CARE_MISSIONS) {
    assert.equal(insideBuilding(m.start.x, m.start.z)?.id, undefined, `${m.id}: the start`);
    const first = m.objectives[0].check({ x: m.start.x, z: m.start.z, dt: 0 }, m.createState()).target;
    assert.ok(first, 'the first step has a target');
    assert.equal(insideBuilding(first.x, first.z)?.id, undefined, `${m.id}: the first objective`);
    assert.ok(Math.abs(Math.atan2(first.x - m.start.x, first.z - m.start.z) - m.start.heading) < 1e-9, `${m.id} faces its target`);
    assertWalkable(m.start, first, m.id);
  }
  // the door by the federal address point of Promenade 4, by the hospital's outline (OSM w93469657)
  const door = SPITAL.door;
  assert.ok(Math.hypot(door.x - (2781383.5 - 2782500), door.z - (1185500 - 1184587.1)) < 8, 'by the address point');
  const hospital = DAVOS_DATA.buildings.find((b) => b.id === 'w93469657');
  let near = Infinity;
  for (let i = 0; i < hospital.ring.length; i += 2) near = Math.min(near, Math.hypot(hospital.ring[i] - door.x, hospital.ring[i + 1] - door.z));
  assert.ok(near < 10, 'at the hospital');
});

// ---------------------------------------------------------------------------------------------------------------------
/** A plaster technician: `speedFactor` × the even pace on the wrap, `read` right on the X-ray, finishes a patient */
function playCast({ speedFactor = 1, read = true, seed = 7, wetOff = 0 } = {}) {
  const g = createCastGame(seed);
  let guard = 0;
  while (!g.done && guard++ < 200000) {
    const p = g.patient;
    switch (p.stage) {
      case 'xray':
        if (!read && !p.wrongLeg) castPickLeg(g, p.leg === 'left' ? 'right' : 'left');
        if (!p.pickedLeg) castPickLeg(g, p.leg);
        if (!read && !p.wrongLength) castPickLength(g, p.length === 'short' ? 'long' : 'short');
        castPickLength(g, p.length);
        castStep(g, {}, DT);
        break;
      case 'angle':
        castStep(g, { adjust: Math.sign(CAST.angle[p.length].target - p.angle) }, DT);
        if (Math.abs(CAST.angle[p.length].target - p.angle) < 1) castConfirm(g);
        break;
      case 'pad': castStep(g, { u: (p.u + 0.25 * DT) % 1 }, DT); break;
      case 'wet': {
        const [lo, hi] = wetWindow(p);
        castStep(g, { hold: p.wet < (lo + hi) / 2 + wetOff }, DT);
        break;
      }
      case 'wrap': {
        const v = wrapSpeed(p) * speedFactor * DT, dir = p.pass === 0 ? 1 : -1;
        castStep(g, { u: Math.max(0, Math.min(1, p.u + dir * v)) }, DT);
        break;
      }
      case 'smooth': {
        p.rub = p.rub ?? 1;
        if (p.u >= 0.99) p.rub = -1; else if (p.u <= 0.01) p.rub = 1;
        castStep(g, { u: Math.max(0, Math.min(1, p.u + p.rub * 0.8 * DT)) }, DT);
        break;
      }
      case 'sign': castInk(g, 30); castConfirm(g); break;
      default: throw new Error(`stage ${p.stage}`);
    }
  }
  assert.ok(g.done, 'three patients through the room');
  assert.equal(g.patients.length, CAST_PATIENTS.length);
  return g;
}

test('the plaster room: the stages in order, the wrong leg and length are refused and cost points', () => {
  const g = createCastGame(3), p = g.patient;
  assert.equal(p.stage, 'xray');
  assert.equal(castPickLength(g, p.length), false, 'first the leg');
  assert.equal(castPickLeg(g, p.leg === 'left' ? 'right' : 'left'), false);
  assert.equal(p.wrongLeg, 1);
  assert.equal(castPickLeg(g, p.leg), true);
  assert.equal(castPickLength(g, p.length === 'short' ? 'long' : 'short'), false);
  assert.equal(p.wrongLength, 1);
  assert.equal(castPickLength(g, p.length), true);
  assert.equal(p.stage, 'angle');
  assert.deepEqual(CAST_STAGES, ['xray', 'angle', 'pad', 'wet', 'wrap', 'smooth', 'sign']);
  // the break on the film says the length
  for (let seed = 1; seed < 12; seed++) { const q = createCastGame(seed).patient; assert.equal(q.at < 0.5, q.length === 'long'); }
});

test('the plaster room: an even hand earns gold, gaps and lumps show and cost, each patient is quicker', () => {
  const good = playCast();
  assert.equal(medalFor(good.score, missionMedals(CAST_MISSION), true), 'gold', `score ${good.score}`);
  for (const p of good.patients) {
    assert.equal(p.parts.xray, CAST.points.xray);
    assert.ok(wrapEvenness(p) > 0.8, `evenness ${wrapEvenness(p)}`);
    assert.equal(castLumps(p), 0);
  }
  assert.ok(wetWindow(good.patients[2])[1] < wetWindow(good.patients[0])[1], 'less time in the bucket');
  assert.ok(wrapSpeed(good.patients[2]) > wrapSpeed(good.patients[0]));
  assert.ok(CAST.limit[2] < CAST.limit[0]);
  const fast = playCast({ speedFactor: 2.2 });
  assert.ok(fast.patients.some((p) => castGaps(p) > 3), 'too fast: gaps');
  const slow = playCast({ speedFactor: 0.45 });
  assert.ok(slow.patients.some((p) => castLumps(p) > 3), 'too slow: lumps');
  assert.ok(fast.score < good.score - 80 && slow.score < good.score - 80, `${fast.score}, ${slow.score} vs ${good.score}`);
  const careless = playCast({ read: false, wetOff: 2 });
  assert.ok(careless.score < good.score - 100);
  assert.ok(medalFor(careless.score, missionMedals(CAST_MISSION), true), `still a medal: ${careless.score}`);
});

test('the mission steps: the door, then the room until the last patient', () => {
  const m = CAST_MISSION, state = m.createState();
  const [enter, room] = m.objectives;
  assert.equal(enter.check({ x: SPITAL.door.x + 40, z: SPITAL.door.z }).done, false);
  assert.equal(enter.check({ x: SPITAL.door.x + 1, z: SPITAL.door.z }).done, true);
  assert.equal(room.check({}, state).done, false);
  state.room = playCast();
  assert.equal(room.check({}, state).done, true);
  assert.ok(m.score(state) > 0);
  assert.match(m.summary(state)[0], /^3 casts/);
});
