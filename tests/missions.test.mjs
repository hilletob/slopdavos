import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MISSIONS, getMission, REGA_MISSION, SPITAL_PAD,
  relativeBearing, formatTime, formatDistance,
  pointOnRun, recordBestTime, readBestTimes, bestTimeKey, BEST_TIMES_KEY
} from '../js/missions-data.js';

// (js/missions-data.js is three.js-free: the definitions and the progress logic run on synthetic frames here)

const frame = (over = {}) => ({
  mode: 'snowcat', x: 0, y: 0, z: 0, heading: 0, speed: 0, verticalSpeed: 0, agl: 0, tillerRaised: false, tillerLift: 0,
  segs: { array: new Float32Array(0), count: 0 }, highBeam: false, blueLight: false, night: false, dt: 0.1, t: 0, rega: null, ...over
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

test('the Rega rescue starts on the Spital\'s pad and is judged by points (js/missions-data-rega.js, tests/missions-rega.test.mjs)', () => {
  const m = REGA_MISSION;
  assert.deepEqual([m.start.x, m.start.z, m.start.onGround], [SPITAL_PAD.x, SPITAL_PAD.z, true]);
  assert.deepEqual([m.scoreMode, m.rules, m.board], [true, 2, 'rega-rettung-2']);
  assert.equal(m.objectives[0].check(frame({ mode: 'helicopter', x: 1000, z: 2000, agl: 60, night: true }), m.createState()).hint, 'Turn on the searchlight [L]');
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

test('the geodata lookup finds a point on a run', () => {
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
