import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { MISSIONS, getMission } from '../js/missions-data.js';
import {
  WALLET_KEY, WALLET_VERSION, PAY, PAY_KINDS, SORTS, payOf, sortOf, payFor, worthOf, salaryFor, dailyIncome, emptyWallet, cleanWallet,
  readWallet, saveWallet, creditRun, spend, createWalletStore, francsText, payKindText, sortText, payLineText, betterRunText, payNoteText,
  perDayText, incomeRateText
} from '../js/economy.js';
import { LEAST_SHARE, emptyProgress, recordCompletion } from '../js/missions-progress.js';
import { BASES } from '../js/homebase.js';
import { WORLD_KEYS } from '../js/storage-keys.js';
import { readLocalSave, mergeSaves, applySave } from '../js/account-merge.js';

// (js/economy.js is three.js-free: the pays and the wallet run on plain objects here)

const memoryStorage = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), map: m };
};
const MIN = 60000, medals = { gold: 3 * MIN, silver: 4 * MIN, bronze: 6 * MIN };
const job = { id: 'snow-shovel', medals }; // (Fr. 140 a day in full)
const once = { id: 'drohnenshow', medals }; // (Fr. 4000 once)
const hike = { id: 'joeriseen', medals }; // (for fun)
/** Runs of `def` one after the other in `times` (ms): what each paid, and the wallet after */
function runs(def, ...times) {
  let progress = emptyProgress(), wallet = emptyWallet();
  const pays = times.map((ms) => {
    const r = recordCompletion(progress, def, ms);
    const c = creditRun(wallet, def, r.award.before, r.award.entry, r.award.share);
    progress = r.progress; wallet = c.wallet;
    return c.pay;
  });
  return { pays, wallet, progress };
}

test('every mission is a job, a one-off or for fun; no pay for a mission that is gone', () => {
  for (const m of MISSIONS) {
    assert.ok(m.id in PAY, `${m.id} stands in PAY (js/economy.js)`);
    assert.ok(SORTS.includes(sortOf(m)), m.id);
    const pay = payOf(m);
    if (!pay) { assert.equal(sortOf(m), 'fun'); continue; }
    assert.ok(PAY_KINDS.includes(pay.kind), `${m.id}: ${pay.kind}`);
    assert.equal(pay.kind === 'wage', pay.sort === 'job', `${m.id}: a job pays a wage`);
    assert.equal(pay.full % 10, 0, m.id);
  }
  for (const id of Object.keys(PAY)) assert.ok(getMission(id), `${id} is a mission`);
  assert.equal(sortOf(getMission('dischma-loipe')), 'job');
  assert.equal(sortOf(getMission('beer-delivery')), 'job');
  assert.equal(sortOf(getMission('drohnenshow')), 'once');
  assert.equal(sortOf({ id: 'not-a-mission' }), 'fun');
  for (const sort of SORTS) assert.ok(MISSIONS.filter((m) => sortOf(m) === sort).length >= 15, sort);
});

test('a one-off pays more than any day of a job, and all of them together about the first flat', () => {
  const full = (sort) => Object.values(PAY).filter((p) => p?.sort === sort).map((p) => p.full);
  assert.ok(Math.min(...full('once')) > Math.max(...full('job')));
  const sum = full('once').reduce((a, b) => a + b, 0), first = BASES.find((b) => b.price).price;
  assert.ok(sum > first && sum < first * 2.2, `${sum} against ${first}`);
});

test('a job: the first run pays the day and brings it every day, a better one the difference, a worse one nothing', () => {
  const { pays, wallet, progress } = runs(job, 6 * MIN, 7 * MIN, 3 * MIN, 3 * MIN);
  assert.deepEqual(pays.map((p) => p.francs), [65, 0, 75, 0]);
  assert.deepEqual(pays[0], { sort: 'job', kind: 'wage', share: 0.45, francs: 65, worth: 65, before: 0, total: 65 });
  assert.deepEqual([pays[2].worth, pays[2].before], [140, 65]);
  assert.deepEqual([wallet.francs, wallet.earned], [140, 140]);
  assert.equal(salaryFor(job, progress.missions[job.id]), 140);
});

test('a one-off: paid once, a better run pays the difference, no wage; for fun: nothing at all', () => {
  const { pays, wallet, progress } = runs(once, 4 * MIN, 4 * MIN, 2 * MIN, 2 * MIN);
  assert.deepEqual(pays.map((p) => p.francs), [2800, 0, 1200, 0]);
  assert.equal(wallet.francs, 4000);
  assert.equal(salaryFor(once, progress.missions[once.id]), 0);
  const fun = runs(hike, MIN);
  assert.deepEqual([fun.pays[0], fun.wallet.francs, worthOf(hike, fun.progress.missions[hike.id])], [null, 0, 0]);
});

test('payFor rounds to 5 francs, and every paid mission pays something for the poorest run', () => {
  assert.equal(payFor(job, 0.7), 100); // (98)
  assert.equal(payFor(hike, 1), 0);
  for (const m of MISSIONS) if (payOf(m)) assert.ok(payFor(m, LEAST_SHARE) >= 5 && payFor(m, 1) === payOf(m).full, m.id);
});

test('the daily income: the wages of the jobs done, by their best runs', () => {
  const done = { 'snow-shovel': { bestMs: 1 }, drohnenshow: { bestMs: 1, bestScore: 1e9 }, joeriseen: { bestMs: 1 } };
  assert.deepEqual(dailyIncome([job, once, hike], (id) => done[id] || null), { francs: 140, jobs: 1 });
  assert.deepEqual(dailyIncome(MISSIONS, () => null), { francs: 0, jobs: 0 });
  // (a save from before the medals went: the entry's best counts as it is)
  assert.equal(salaryFor(job, { medal: 'gold', bestMs: 2 * MIN, runs: 4, at: 1 }), 140);
});

test('spend takes francs out only when they are there; what was earned stays', () => {
  const w = { ...emptyWallet(), francs: 500, earned: 900 };
  assert.deepEqual(spend(w, 600), { wallet: w, ok: false });
  const paid = spend(w, 320);
  assert.deepEqual([paid.ok, paid.wallet.francs, paid.wallet.earned, w.francs], [true, 180, 900, 500]);
});

test('the wallet is read tidied: another version and garbage count for nothing, the old pay book goes', () => {
  assert.deepEqual(cleanWallet(null), emptyWallet());
  assert.deepEqual(cleanWallet({ v: 99, francs: 1e6 }), emptyWallet());
  assert.deepEqual(cleanWallet({ v: WALLET_VERSION, francs: -5, earned: 'x' }), emptyWallet());
  assert.deepEqual(cleanWallet({ v: 1, francs: 120.9, earned: 50, paid: { 'snow-shovel': [2, 65] } }), { v: 1, francs: 120, earned: 120 });
  assert.deepEqual(readWallet(memoryStorage({ [WALLET_KEY]: '{not json' })), emptyWallet());
  assert.deepEqual(readWallet(null), emptyWallet());
  const s = memoryStorage();
  assert.equal(saveWallet(s, { v: 1, francs: 40, earned: 40 }), true);
  assert.equal(readWallet(s).francs, 40);
});

test('the wallet store keeps the francs in storage and tells its listeners', () => {
  const s = memoryStorage(), store = createWalletStore(s), seen = [];
  const off = store.subscribe((wallet, pay, def) => seen.push([wallet.francs, pay?.francs ?? null, def?.id ?? null]));
  const entry = { bestMs: MIN, runs: 1, at: 0 };
  assert.equal(store.credit(hike, null, entry, 1), null);
  assert.equal(seen.length, 0, 'nothing came in: nobody is told');
  assert.equal(store.credit(job, null, entry, 1).francs, 140);
  assert.equal(store.credit(job, entry, entry, 1).francs, 0);
  assert.equal(store.spend(500), false);
  assert.equal(store.spend(40), true);
  assert.deepEqual(seen, [[140, 140, 'snow-shovel'], [140, 0, 'snow-shovel'], [100, null, null]]);
  assert.equal(store.earned, 140);
  assert.equal(createWalletStore(s).francs, 100, 'a second store reads what the first kept');
  off();
  store.earn(5);
  assert.equal(seen.length, 3);
});

test('the wallet travels with the world of the cloud save: the newer world brings its wallet', () => {
  assert.equal(WORLD_KEYS.wallet, WALLET_KEY);
  const s = memoryStorage({ [WALLET_KEY]: '{"v":1,"francs":90,"earned":90}', [WORLD_KEYS.player]: '{"x":1}' });
  assert.deepEqual(readLocalSave(s).world.wallet, { v: 1, francs: 90, earned: 90 });
  const cloud = { progress: null, bestTimes: null, world: { player: { x: 2 }, wallet: { v: 1, francs: 2400, earned: 3000 } }, worldAt: Date.now() };
  applySave(s, mergeSaves(readLocalSave(s), cloud));
  assert.equal(readWallet(s).francs, 2400);
});

test('the money\'s words', () => {
  assert.equal(francsText(1500000), 'Fr. 1’500’000');
  assert.deepEqual(SORTS.map(sortText), ['Job', 'One-off', 'For fun']);
  assert.equal(payKindText('wage'), 'Daily wage');
  assert.equal(perDayText(320), 'Fr. 320 a day');
  assert.equal(incomeRateText(860), '+Fr. 860 a day');
  const good = { bestMs: MIN }, fair = { bestMs: 4 * MIN };
  assert.equal(payLineText(job), 'Up to Fr. 140 a day');
  assert.equal(payLineText(job, fair), 'Wage Fr. 100 a day');
  assert.equal(payLineText(once), 'Fee up to Fr. 4’000, once');
  assert.equal(payLineText(once, good), 'Fee Fr. 4’000 received');
  assert.equal(payLineText(hike, good), null);
  assert.equal(betterRunText(job, fair), 'Do it better and the wage rises, up to Fr. 140');
  assert.equal(betterRunText(once, fair), 'A better run pays the difference, up to Fr. 4’000');
  assert.deepEqual([betterRunText(job, good), betterRunText(job, null), betterRunText(hike, fair)], [null, null, null]);
  const note = (def, ...times) => payNoteText(runs(def, ...times).pays.at(-1));
  assert.equal(note(job, 4 * MIN), 'The job is yours: Fr. 100 every day from now on');
  assert.equal(note(job, 4 * MIN, MIN), 'Raise: now Fr. 140 a day');
  assert.equal(note(job, MIN, MIN), 'You have this job: Fr. 140 a day');
  assert.equal(note(once, MIN), 'The full amount');
  assert.equal(note(once, 4 * MIN), '70 % of the full amount');
  assert.equal(note(once, 4 * MIN, MIN), 'Better than before: the difference to Fr. 2’800');
  assert.equal(note(once, MIN, MIN), 'Already paid: Fr. 4’000');
});

test('the page loads the money with the missions and shows the francs in the toolbar', () => {
  const page = readFileSync(new URL('../play.html', import.meta.url), 'utf8');
  assert.match(page, /<link rel="modulepreload" href="\.\/js\/economy\.js" \/>/);
  assert.match(page, /id="hud-francs"/);
});
