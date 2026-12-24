import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MISSIONS, getMission, DISCHMA_MISSION, REGA_MISSION, LAWINEN_MISSION, SPITAL_PAD,
  samplePolyline, polylineLength, markGroomed, doneFraction, nearestUndone, relativeBearing, formatTime, formatDistance,
  simulateShot, inZone, findLoipe, pointOnRun, recordBestTime, readBestTimes, bestTimeKey, BEST_TIMES_KEY, SAMPLE_STEP
} from '../js/missions-data.js';

// (js/missions-data.js is three.js-free: the definitions and the progress logic run on synthetic frames here)

const frame = (over = {}) => ({
  mode: 'snowcat', x: 0, y: 0, z: 0, heading: 0, speed: 0, verticalSpeed: 0, agl: 0, tillerRaised: false, tillerLift: 0,
  segs: { array: new Float32Array(0), count: 0 }, highBeam: false, blueLight: false, night: false, dt: 0.1, t: 0, shooter: null, rega: null, ...over
});
const memoryStorage = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };

test('every mission is complete: id, title, intro, mode, start and checkable objectives', () => {
  assert.ok(MISSIONS.length >= 5);
  const ids = new Set();
  for (const m of MISSIONS) {
    assert.match(m.id, /^[a-z-]+$/);
    assert.ok(!ids.has(m.id), 'ids are unique');
    ids.add(m.id);
    assert.ok(m.title.length > 3 && m.intro.length > 40, `${m.id} has a title and an intro`);
    assert.ok(['snowcat', 'helicopter', 'person', 'car', 'cyclist', 'cargobike', 'rhb'].includes(m.mode), `${m.id}: a player mode`);
    const s = m.start;
    assert.ok(Number.isFinite(s.x) && Number.isFinite(s.z) && Number.isFinite(s.heading), `${m.id} has a start`);
    assert.ok(m.objectives.length >= 2);
    const state = m.createState();
    for (const o of m.objectives) {
      assert.ok(o.id && o.title);
      const view = o.check(frame({ mode: m.mode }), state);
      assert.equal(typeof view.done, 'boolean');
      assert.equal(typeof view.text, 'string');
      if (view.target) assert.ok(Number.isFinite(view.target.x) && Number.isFinite(view.target.z));
    }
    for (const p of m.props) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z) && p.type, `${m.id} prop ${p.id}`);
    assert.equal(getMission(m.id), m);
  }
  assert.equal(getMission('nope'), null);
});

test('a polyline is sampled every 10 m, its end included', () => {
  const pts = [0, 0, 100, 0, 100, 36];
  assert.equal(polylineLength(pts), 136);
  const s = samplePolyline(pts, SAMPLE_STEP);
  assert.equal(s.length, 15); // 0, 10, ... 130 and the end at 136
  assert.deepEqual([s[0].x, s[0].z], [0, 0]);
  assert.deepEqual([Math.round(s[10].x), Math.round(s[10].z)], [100, 0]);
  assert.deepEqual([s.at(-1).x, s.at(-1).z, s.at(-1).s], [100, 36, 136]);
  assert.deepEqual(samplePolyline([1, 2]), []);
});

test('groom segments mark the samples within 2.5 m, and only the new segments are looked at', () => {
  const samples = samplePolyline([0, 0, 100, 0]);
  // a pass 1 m beside the track from x = 0 to 45, in 0.5 m steps (the groom map's STEP)
  const segs = [];
  for (let x = 0; x < 45; x += 0.5) segs.push(x, 1, x + 0.5, 1, 12, 1);
  const array = new Float32Array(segs), count = segs.length / 6;
  assert.equal(markGroomed(samples, array, 0, count), 5); // x = 0, 10, 20, 30, 40
  assert.equal(markGroomed(samples, array, 0, count), 0, 'nothing new');
  assert.ok(Math.abs(doneFraction(samples) - 5 / 11) < 1e-9);
  // a pass 3 m off the track grooms nothing
  const far = new Float32Array([50, 3, 60, 3, 12, 1]);
  assert.equal(markGroomed(samples, far, 0, 1), 0);
  assert.deepEqual([nearestUndone(samples, 44, 0).x, nearestUndone(samples, 1000, 0).x], [50, 100]);
});

test('the Dischma mission reads the groom map frame by frame and finishes at 90 %', () => {
  const m = DISCHMA_MISSION;
  const state = m.createState();
  assert.ok(state.loipe, 'the Dischma Loipe exists in the geodata');
  assert.match(state.loipe.name, /Dischma/);
  assert.ok(state.length > 1500 && state.length < 3000, `a 2-3 km stretch, not ${state.length}`);
  assert.ok(state.samples.length > 150);
  assert.ok(m.start.x > 700, 'starts in the Dischma valley');
  // nothing groomed yet, the tiller up: the hint
  let view = m.objectives[0].check(frame({ tillerRaised: true }), state);
  assert.equal(view.done, false);
  assert.equal(view.hint, 'Lower the tiller [F]');
  // the track setter folded up: asked for once the tiller is down, but the trail counts without it
  assert.match(m.objectives[1].check(frame({ setterRaised: true }), state).hint, /^Lower the track setter \[T\]/);
  assert.equal(m.objectives[1].check(frame({ setterRaised: false }), state).hint, null);
  assert.ok(view.target && Math.hypot(view.target.x - state.samples[0].x, view.target.z - state.samples[0].z) < 1e-9);
  // the groomer drives the whole track: one segment per sample pair, exactly on the line
  const pts = state.loipe.pts;
  const segs = [];
  for (let i = 2; i < pts.length; i += 2) segs.push(pts[i - 2], pts[i - 1], pts[i], pts[i + 1], 12, 1);
  const array = new Float32Array(segs);
  // the first third only
  const third = Math.floor(segs.length / 6 / 3);
  m.update(frame({ segs: { array, count: third } }), state);
  view = m.objectives[0].check(frame(), state);
  assert.equal(view.done, true);
  view = m.objectives[1].check(frame(), state);
  assert.equal(view.done, false);
  assert.match(view.text, /^Trail \d+ % groomed/);
  assert.ok(view.progress > 0.2 && view.progress < 0.6);
  assert.ok(view.target, 'the arrow points to the next unprepared section');
  // the rest
  m.update(frame({ segs: { array, count: segs.length / 6 } }), state);
  view = m.objectives[1].check(frame(), state);
  assert.equal(view.done, true);
  assert.equal(view.progress, 1);
  assert.equal(view.target, null);
});

test('the Rega rescue starts on the Spital\'s pad and is judged by points (js/missions-data-rega.js, tests/missions-rega.test.mjs)', () => {
  const m = REGA_MISSION;
  assert.deepEqual([m.start.x, m.start.z, m.start.onGround], [SPITAL_PAD.x, SPITAL_PAD.z, true]);
  assert.deepEqual([m.scoreMode, m.rules, m.board], [true, 2, 'rega-rettung-2']);
  assert.equal(m.objectives[0].check(frame({ mode: 'helicopter', x: 1000, z: 2000, agl: 60, night: true }), m.createState()).hint, 'Turn on the searchlight [L]');
});

test('the avalanche mission: four zones in turn, a miss costs a shell, no shells left fails it', () => {
  const m = LAWINEN_MISSION;
  assert.equal(m.zones.length, 4);
  assert.deepEqual(m.features, ['shooter']);
  for (const z of m.zones) assert.ok(z.r >= 15 && z.r <= 25);
  const state = m.createState();
  assert.equal(state.ammo, 12);
  let view = m.objectives[0].check(frame({ mode: 'person' }), state);
  assert.equal(view.done, false);
  assert.equal(view.target.style, 'hazard');
  assert.equal(view.fail, null);
  // the runtime reports the shooter through the frame
  m.update(frame({ shooter: { shots: 3, hits: 1, misses: 2, ammo: 9, inFlight: false } }), state);
  assert.equal(m.objectives[0].check(frame(), state).done, true);
  view = m.objectives[1].check(frame(), state);
  assert.equal(view.done, false);
  assert.match(view.text, /9 rounds left · 2 missed/);
  m.update(frame({ shooter: { shots: 12, hits: 2, misses: 10, ammo: 0, inFlight: true } }), state);
  assert.equal(m.objectives[2].check(frame(), state).fail, null, 'the last shell is still flying');
  m.update(frame({ shooter: { shots: 12, hits: 2, misses: 10, ammo: 0, inFlight: false } }), state);
  assert.equal(m.objectives[2].check(frame(), state).fail, 'Out of ammo');
  assert.deepEqual(m.summary(state), ['12 shots · 2 hits · 10 missed']);
});

test('a shell falls on the ground where gravity takes it', () => {
  const flat = () => 0;
  const hit = simulateShot({ x: 0, y: 0, z: 0 }, { x: 0, y: 50, z: 50 }, flat, { dt: 0.01 });
  // range of a 45° shot at 70.7 m/s: v² sin(2a) / g = 5000 / 9.81 = 509.7 m, flight 2 v_y / g = 10.19 s
  assert.ok(Math.abs(hit.z - 509.7) < 3, `range ${hit.z}`);
  assert.ok(Math.abs(hit.t - 10.19) < 0.05);
  assert.equal(hit.x, 0);
  // a slope rising 1:1 ahead (20 m below the muzzle at the start) stops it after 4.9 t² = 20: t = 2.02 s, z = 101 m
  const slope = (x, z) => z - 20;
  const onSlope = simulateShot({ x: 0, y: 0, z: 0 }, { x: 0, y: 50, z: 50 }, slope, { dt: 0.01 });
  assert.ok(Math.abs(onSlope.z - 101) < 2, `on the slope at ${onSlope.z}`);
  assert.ok(Math.abs(onSlope.y - (onSlope.z - 20)) < 0.5);
  assert.equal(simulateShot({ x: 0, y: 1000, z: 0 }, { x: 0, y: 500, z: 0 }, flat, { maxT: 1 }), null);
  assert.equal(inZone({ x: 10, z: 10, r: 5 }, 13, 13), true);
  assert.equal(inZone({ x: 10, z: 10, r: 5 }, 14, 14), false);
});

test('time and distance formats, the bearing for the arrow', () => {
  assert.equal(formatTime(0), '00:00.0');
  assert.equal(formatTime(252340), '04:12.3');
  assert.equal(formatTime(3599999), '59:59.9');
  assert.equal(formatDistance(42.4), '42 m');
  assert.equal(formatDistance(1234), '1.2 km');
  // heading 0 looks along +z (south), heading grows turning left (the controllers' A key): a target at +x (east) is
  // a quarter turn to the left, positive
  assert.ok(Math.abs(relativeBearing(0, 0, 0, 10, 0) - Math.PI / 2) < 1e-9);
  assert.ok(Math.abs(relativeBearing(0, 0, 0, 0, 10)) < 1e-9);
  assert.ok(Math.abs(relativeBearing(0, 0, Math.PI / 2, 10, 0)) < 1e-9, 'facing +x, the target ahead');
  assert.ok(Math.abs(Math.abs(relativeBearing(0, 0, 0, 0, -10)) - Math.PI) < 1e-9);
});

test('best times are kept per mission and variant, and only improve', () => {
  const storage = memoryStorage();
  assert.deepEqual(readBestTimes(storage), {});
  const key = bestTimeKey('rega-rettung', 'night');
  assert.equal(key, 'rega-rettung@night');
  assert.equal(bestTimeKey('rega-rettung'), 'rega-rettung');
  let r = recordBestTime(storage, key, 250000);
  assert.deepEqual(r, { best: 250000, previous: null, improved: true });
  r = recordBestTime(storage, key, 260000);
  assert.deepEqual(r, { best: 250000, previous: 250000, improved: false });
  r = recordBestTime(storage, key, 240000);
  assert.deepEqual(r, { best: 240000, previous: 250000, improved: true });
  assert.deepEqual(JSON.parse(storage.getItem(BEST_TIMES_KEY)), { [key]: 240000 });
  assert.deepEqual(readBestTimes(null), {});
});

test('the geodata lookups find the Loipe and a point on a run', () => {
  const l = findLoipe({ ids: ['w1034080622'] });
  assert.equal(l.id, 'w1034080622');
  assert.ok(findLoipe({ ids: ['nope'], namePattern: /Dischma/, xMin: 700 }).length > 500);
  assert.equal(findLoipe({ ids: ['nope'], namePattern: /no such loipe/ }), null);
  const a = pointOnRun('w29262638', 0), b = pointOnRun('w29262638', 1), mid = pointOnRun('w29262638', 0.5);
  assert.ok(a && b && mid);
  assert.ok(Math.hypot(mid.x - a.x, mid.z - a.z) > 100 && Math.hypot(mid.x - b.x, mid.z - b.z) > 100);
  assert.equal(pointOnRun('nope', 0.5), null);
});

// --- The manager (js/missions-manager.js): switching missions without a reload --------------------------------------
import { MissionManager, parseMissionSearch, missionSearch, worldCellsReady, ownsControls, OWN_CONTROLS_CLASS } from '../js/missions-manager.js';
import { cellKey, cellsAround } from '../js/world-cells.js';

const fakeManager = () => {
  const log = [];
  let search = '';
  let listOpen = 0;
  const runs = [];
  const manager = new MissionManager({
    getMission,
    createRun(def, opts) {
      if (def.id === 'boom') throw new Error('boom');
      const run = { def, opts, active: true, updates: 0, disposed: 0, update() { this.updates++; }, dispose() { this.disposed++; this.active = false; } };
      runs.push(run);
      log.push(`start ${def.id}${opts.night ? ' night' : ''}`);
      return run;
    },
    showList(note) { listOpen++; log.push(`list${note ? ` (${note})` : ''}`); },
    hideList() { listOpen--; log.push('hide list'); },
    setSearch(s) { search = s; },
    onError() { log.push('error'); }
  });
  return { manager, log, runs, get search() { return search; }, get listOpen() { return listOpen; } };
};

test('the mission URL: parsed and built, the other parameters kept', () => {
  assert.equal(parseMissionSearch(''), null);
  assert.equal(parseMissionSearch('?quality=low'), null);
  assert.deepEqual(parseMissionSearch('?mission=rega-rettung'), { id: 'rega-rettung', night: false });
  assert.deepEqual(parseMissionSearch('?mission=rega-rettung&night=1'), { id: 'rega-rettung', night: true });
  assert.equal(missionSearch('dischma-loipe'), '?mission=dischma-loipe');
  assert.equal(missionSearch('rega-rettung', { night: true }), '?mission=rega-rettung&night=1');
  assert.equal(missionSearch(null), '');
  assert.equal(missionSearch(null, {}, '?mission=x&night=1&quality=low'), '?quality=low');
  assert.equal(missionSearch('list', {}, '?quality=low&night=1'), '?quality=low&mission=list');
});

test('the manager switches missions: one run at a time, the one before torn down, the URL along', () => {
  const f = fakeManager();
  const { manager } = f;
  assert.equal(manager.active, false);
  manager.update(0.1); // (nothing running: nothing happens)
  const order = ['dischma-loipe', 'lawinen-sprengen', 'rega-rettung', 'toeff-unfall-polizei'];
  for (const id of order) {
    const run = manager.start(id);
    assert.equal(manager.active, true);
    assert.equal(manager.run, run);
    assert.equal(f.search, `?mission=${id}`);
    manager.update(0.016);
    assert.equal(run.updates, 1);
  }
  assert.equal(f.runs.length, 4);
  assert.deepEqual(f.runs.map((r) => r.disposed), [1, 1, 1, 0], 'each run disposed once, as the next starts');
  manager.showList();
  assert.equal(f.runs[3].disposed, 1);
  assert.equal(manager.active, false);
  assert.equal(f.search, '?mission=list');
  assert.equal(f.listOpen, 1);
  manager.stop();
  assert.equal(f.listOpen, 0, 'the list closed');
  assert.equal(f.search, '');
  manager.stop(); // (twice: harmless)
  assert.deepEqual(f.runs.map((r) => r.disposed), [1, 1, 1, 1]);
});

test('the manager: the night variant only where there is one, unknown ids and failing runs open the list', () => {
  const f = fakeManager();
  const { manager } = f;
  const withNight = MISSIONS.find((m) => m.nightTime);
  const withoutNight = MISSIONS.find((m) => !m.nightTime);
  manager.start(withNight.id, { night: true });
  assert.equal(f.search, `?mission=${withNight.id}&night=1`);
  assert.equal(manager.run.opts.night, true);
  manager.start(withoutNight.id, { night: true });
  assert.equal(f.search, `?mission=${withoutNight.id}`);
  assert.equal(manager.run.opts.night, false);
  assert.equal(manager.start('gibt-es-nicht'), null);
  assert.equal(manager.active, false, 'the unknown id ends the run before');
  assert.equal(f.listOpen, 1);
  assert.match(f.log.at(-1), /Unknown mission/);
  // a list, then a mission from it: the list closes
  manager.start(withoutNight.id);
  assert.equal(f.listOpen, 0);
  // a run that throws while being built: no run, the URL cleared
  const boom = new MissionManager({ getMission: (id) => ({ id }), createRun() { throw new Error('x'); }, setSearch: (s) => { boom.s = s; }, onError: () => {} });
  assert.equal(boom.start('boom'), null);
  assert.equal(boom.active, false);
  assert.equal(boom.s, '');
});

test('the manager: what the page was opened with', () => {
  const f = fakeManager();
  assert.equal(f.manager.fromSearch(''), null);
  assert.equal(f.manager.active, false);
  f.manager.fromSearch('?mission=list');
  assert.equal(f.listOpen, 1);
  f.manager.fromSearch('?mission=rega-rettung');
  assert.equal(f.manager.run.def.id, 'rega-rettung');
  assert.equal(f.listOpen, 0);
});

test('the streamed town round a mission start: ready once its cells are built', () => {
  assert.equal(worldCellsReady(null, 0, 0), true, 'no streamer (the desktop): ready');
  const world = { cell: 500, builders: [{}, {}], cells: new Map() };
  const x = 1584, z = -151;
  assert.equal(worldCellsReady(world, x, z, 600), false, 'nothing picked yet');
  const around = cellsAround(x, z, 600, 500);
  for (const { i, j } of around) world.cells.set(cellKey(i, j), { pending: new Set(['ground', 'paint']), parts: new Map() });
  assert.equal(worldCellsReady(world, x, z, 600), false, 'queued');
  for (const c of world.cells.values()) { c.pending.clear(); c.parts.set('ground', {}); }
  assert.equal(worldCellsReady(world, x, z, 600), false, 'one builder still missing');
  for (const c of world.cells.values()) c.parts.set('paint', {});
  assert.equal(worldCellsReady(world, x, z, 600), true);
  world.cells.delete(cellKey(around[0].i, around[0].j));
  assert.equal(worldCellsReady(world, x, z, 600), false, 'the start cell itself missing');
});

test('ownsControls: a feature with its own controls hides the game\'s, only while the mission is live', () => {
  const run = { room: null };
  const features = { walk: { update() {} }, bar: { ownControls: (r) => !!r.room } };
  assert.equal(OWN_CONTROLS_CLASS, 'mission-own-controls');
  assert.equal(ownsControls('running', features, run), false, 'still walking to the door');
  run.room = {};
  assert.equal(ownsControls('running', features, run), true, 'at the bar');
  assert.equal(ownsControls('ready', features, run), true);
  for (const phase of ['intro', 'loading', 'done', 'failed', 'aborted', 'disposed']) assert.equal(ownsControls(phase, features, run), false, phase);
  assert.equal(ownsControls('running', {}, run), false, 'no features');
  assert.equal(ownsControls('running', null, run), false);
});
