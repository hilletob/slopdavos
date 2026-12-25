import assert from 'node:assert/strict';
import test from 'node:test';
import { MISSIONS, getMission, BEST_TIMES_KEY } from '../js/missions-data.js';
import { MissionManager, missionStartInReach, setMissionStartInReach } from '../js/missions-manager.js';
import {
  PROGRESS_KEY, PROGRESS_VERSION, LEAST_SHARE, medalFor, deriveMedals, missionMedals, runShare, entryShare, fullLimit, completedCount, emptyProgress, readProgress, saveProgress, recordCompletion, createProgressStore,
  progressFromBestTimes, missionPin, canStartIn, missionInReach, pinsNear, START_RADIUS
} from '../js/missions-progress.js';

// (js/missions-progress.js is three.js-free: the limits, the shares and the pins' reach run on plain objects here)

const memoryStorage = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), map: m };
};
const MIN = 60000;
const def = { id: 'test', mode: 'car', medals: { gold: 3 * MIN, silver: 4 * MIN, bronze: 6 * MIN } };

test('every mission has medal limits, gold faster than silver faster than bronze, gold at its bonus time', () => {
  for (const m of MISSIONS) {
    const l = m.medals;
    assert.ok(l, `${m.id} has medals`);
    if (m.scoreMode) assert.ok(l.gold > l.silver && l.silver > l.bronze && l.bronze > 0, `${m.id}: gold > silver > bronze points`);
    else {
      assert.ok(l.gold < l.silver && l.silver < l.bronze, `${m.id}: gold < silver < bronze`);
      assert.equal(l.gold, m.bonusMs, `${m.id}: gold is the bonus time`);
    }
    assert.match(m.colour, /^#[0-9a-f]{6}$/i);
    assert.equal(typeof m.icon, 'string', `${m.id} has an icon`);
  }
});

test('medalFor: the limits are inclusive, slower than bronze earns none', () => {
  assert.equal(medalFor(2 * MIN, def.medals), 'gold');
  assert.equal(medalFor(3 * MIN, def.medals), 'gold');
  assert.equal(medalFor(3 * MIN + 1, def.medals), 'silver');
  assert.equal(medalFor(5 * MIN, def.medals), 'bronze');
  assert.equal(medalFor(6 * MIN + 1, def.medals), null);
  assert.equal(medalFor(NaN, def.medals), null);
  assert.equal(medalFor(MIN, null), null);
});

test('deriveMedals: gold at the bonus, silver and bronze slower, rounded to 30 s', () => {
  assert.deepEqual(deriveMedals(3 * MIN), { gold: 3 * MIN, silver: 4 * MIN, bronze: 6 * MIN });
  assert.deepEqual(missionMedals({ bonusMs: 2 * MIN }), deriveMedals(2 * MIN));
  assert.equal(missionMedals({}), null);
});

test('runShare: the limits are worth 100, 70 and 45 %, everything between in proportion, never less than the least', () => {
  const share = (min) => Math.round(1000 * runShare(min * MIN, def.medals)) / 1000;
  assert.deepEqual([2, 3, 3.5, 4, 5, 6].map(share), [1, 1, 0.85, 0.7, 0.575, 0.45]);
  assert.deepEqual([9, 12, 60].map(share), [0.35, 0.25, 0.25]);
  const points = { gold: 900, silver: 600, bronze: 300 };
  assert.deepEqual([1000, 900, 750, 600, 300, 150, 0].map((v) => Math.round(1000 * runShare(v, points, true)) / 1000), [1, 1, 0.85, 0.7, 0.45, 0.35, 0.25]);
  assert.deepEqual([runShare(NaN, def.medals), runShare(null, points, true), runShare(MIN, null)], [LEAST_SHARE, LEAST_SHARE, LEAST_SHARE]);
  for (const m of MISSIONS) {
    const l = missionMedals(m), from = m.scoreMode ? 0 : l.bronze * 2.2, to = m.scoreMode ? l.gold * 1.1 : 0;
    let last = 0;
    for (let i = 0; i <= 200; i++) { const v = runShare(from + ((to - from) * i) / 200, l, m.scoreMode); assert.ok(v >= last - 1e-9 && v >= LEAST_SHARE && v <= 1, m.id); last = v; }
    assert.equal(last, 1, m.id);
    assert.equal(fullLimit(m), l.gold);
  }
});

test('a run: the entry before and after, the best kept whatever comes later', () => {
  let r = recordCompletion(emptyProgress(), def, 7 * MIN);
  assert.deepEqual([r.award.first, r.award.before], [true, null]);
  assert.deepEqual(r.progress.missions.test, { bestMs: 7 * MIN, runs: 1, at: 0 });
  r = recordCompletion(r.progress, def, 2.5 * MIN);
  assert.deepEqual([r.award.first, r.award.share, r.award.before.bestMs], [false, 1, 7 * MIN]);
  r = recordCompletion(r.progress, def, 10 * MIN);
  assert.ok(r.award.share < 0.45);
  assert.equal(r.award.entry.bestMs, 2.5 * MIN);
  assert.equal(entryShare(def, r.award.entry), 1);
  assert.equal(r.award.entry.runs, 3);
});

test('storage: versioned, read back, a broken or older entry starts afresh from the best times', () => {
  const storage = memoryStorage();
  const { progress } = recordCompletion(emptyProgress(), def, 3.5 * MIN, 1234);
  assert.ok(saveProgress(storage, progress));
  const raw = JSON.parse(storage.getItem(PROGRESS_KEY));
  assert.equal(raw.v, PROGRESS_VERSION);
  assert.deepEqual(readProgress(storage), progress);
  // broken JSON, a wrong version: empty, or seeded from the best times
  assert.deepEqual(readProgress(memoryStorage({ [PROGRESS_KEY]: '{oops' })), emptyProgress());
  const old = memoryStorage({ [PROGRESS_KEY]: JSON.stringify({ v: 0, missions: { x: {} } }), [BEST_TIMES_KEY]: JSON.stringify({ 'sos-jakobshorn@night': 200000, 'sos-jakobshorn': 170000 }) });
  const seeded = readProgress(old, MISSIONS);
  assert.equal(seeded.missions['sos-jakobshorn'].bestMs, 170000, 'the faster of day and night');
  assert.equal(Object.keys(seeded.missions).length, 1);
  // junk in an entry is cleaned
  const junk = memoryStorage({ [PROGRESS_KEY]: JSON.stringify({ v: 1, missions: { a: { medal: 'platinum', bestMs: 'x' }, b: null } }) });
  assert.deepEqual(readProgress(junk).missions, { a: { bestMs: null, runs: 1, at: 0 } });
  // no storage at all
  assert.deepEqual(readProgress(null), emptyProgress());
  assert.equal(saveProgress({ setItem() { throw new Error('quota'); } }, progress), false);
});

test('progressFromBestTimes: an entry a stored time', () => {
  const p = progressFromBestTimes({ 'lawinen-heli': 8 * MIN, 'sos-jakobshorn': 20 * MIN }, MISSIONS);
  assert.deepEqual(p.missions['lawinen-heli'], { bestMs: 8 * MIN, runs: 1, at: 0 });
  assert.equal(completedCount(p, MISSIONS), 2);
});

test('the store records, saves and tells its listeners', () => {
  const storage = memoryStorage(), store = createProgressStore(storage, MISSIONS), heard = [];
  store.subscribe((progress, award, d) => heard.push([d.id, award.share]));
  assert.equal(store.completed, 0);
  assert.equal(store.record(getMission('lawinen-heli'), 100000).share, 1);
  assert.deepEqual(heard, [['lawinen-heli', 1]]);
  assert.equal(createProgressStore(storage, MISSIONS).completed, 1, 'kept across a reload');
});

test('a mission taken out of the game leaves its entry in a save, but does not count', () => {
  const storage = memoryStorage(), entry = { medal: 'gold', bestMs: 60000, runs: 3, at: 1 };
  saveProgress(storage, { v: 1, missions: { 'foosball-la-onda': entry, 'lawinen-heli': entry } });
  const store = createProgressStore(storage, MISSIONS);
  assert.equal(store.completed, 1, 'only the mission that exists counts');
  assert.deepEqual(store.entry('foosball-la-onda'), { bestMs: 60000, runs: 3, at: 1 }, 'the entry itself is kept, without the medal of old');
});

test('pins: the start, or `pin` where the marker stands elsewhere (the Rega missions by the Spital, apart)', () => {
  const dischma = getMission('sos-jakobshorn');
  assert.deepEqual(missionPin(dischma), { x: dischma.start.x, z: dischma.start.z });
  const rega = missionPin(getMission('rega-rettung')), toeff = missionPin(getMission('toeff-unfall'));
  assert.ok(Math.hypot(rega.x - toeff.x, rega.z - toeff.z) > START_RADIUS * 2, 'the two Rega pins do not overlap');
  assert.ok(Math.hypot(rega.x + 1139, rega.z - 924.5) < 60, 'by the Spital pad');
  const police = getMission('toeff-unfall-polizei');
  assert.deepEqual(missionPin(police), { x: police.start.x, z: police.start.z }, 'the patrol starts on the pass road');
  const teleport = { ...police, start: { teleport: 'promenade', x: -600, z: 60 } };
  assert.deepEqual(missionPin(teleport, { promenade: { x: -580, z: 70 } }), { x: -580, z: 70 }, 'a teleport start resolves');
  assert.deepEqual(missionPin(teleport), { x: -600, z: 60 });
});

test('reach: on foot or in the mission vehicle, inside the circle, the nearest wins, not from high above', () => {
  const heli = { id: 'h', mode: 'helicopter' }, cat = { id: 'c', mode: 'snowcat' };
  const pins = [{ def: heli, x: 0, z: 0, y: 10 }, { def: cat, x: 6, z: 0, y: 10 }];
  assert.ok(canStartIn(heli, 'person') && canStartIn(heli, 'helicopter') && !canStartIn(heli, 'car'));
  assert.equal(missionInReach(pins, { x: 1, z: 0, y: 10, mode: 'person' }).def.id, 'h');
  assert.equal(missionInReach(pins, { x: 5, z: 0, y: 10, mode: 'person' }).def.id, 'c');
  assert.equal(missionInReach(pins, { x: 1, z: 0, y: 10, mode: 'snowcat' }).def.id, 'c', 'only the snowcat mission takes the snowcat');
  assert.equal(missionInReach(pins, { x: 1, z: 0, y: 10, mode: 'car' }), null);
  assert.equal(missionInReach(pins, { x: 30, z: 0, y: 10, mode: 'person' }), null);
  assert.equal(missionInReach(pins, { x: 0, z: 0, y: 80, mode: 'helicopter' }), null, 'flying over');
  assert.deepEqual(pinsNear(pins, 100, 0, 100).map((n) => n.pin.def.id), ['c', 'h']);
  assert.equal(pinsNear(pins, 1000, 0, 100).length, 0);
});

test('the manager calls onFrame every frame, a mission running or not; the start in reach is shared', () => {
  const frames = [];
  const manager = new MissionManager({ getMission, createRun: () => ({ update() {}, dispose() {} }), onFrame: (active, dt) => frames.push([active, dt]) });
  manager.update(0.1);
  manager.start('rega-rettung');
  manager.update(0.2);
  manager.stop();
  manager.update(0.3);
  assert.deepEqual(frames, [[false, 0.1], [true, 0.2], [false, 0.3]]);
  assert.equal(missionStartInReach(), null);
  setMissionStartInReach('rega-rettung');
  assert.equal(missionStartInReach(), 'rega-rettung');
  setMissionStartInReach(null);
  assert.equal(missionStartInReach(), null);
});

test('a mission with new rules keeps the completion, and starts its best score afresh', async () => {
  const { bestScoreOf } = await import('../js/missions-progress.js'), { mergeProgress } = await import('../js/account-merge.js');
  const old = { v: 1, missions: { puck: { medal: 'gold', bestMs: 60000, bestScore: 5, runs: 3, at: 1 } } };
  const def = { id: 'puck', scoreMode: true, rules: 2, medals: { gold: 3, silver: 2, bronze: 1 } };
  assert.equal(bestScoreOf(old.missions.puck, def), null);
  const { progress } = recordCompletion(old, def, 200000, 2, 1);
  assert.deepEqual(progress.missions.puck, { bestMs: 60000, bestScore: 1, rules: 2, runs: 4, at: 2 });
  assert.equal(bestScoreOf(progress.missions.puck, def), 1);
  // (a device that still has the old score does not bring it back)
  assert.equal(mergeProgress(old, progress).missions.puck.bestScore, 1);
});
