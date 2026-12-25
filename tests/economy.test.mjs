import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { MISSIONS, getMission } from '../js/missions-data.js';
import {
  WALLET_KEY, WALLET_VERSION, MEDAL_SHARE, PAY, PAY_KINDS, payOf, payFor, emptyWallet, cleanWallet, readWallet, saveWallet,
  creditRun, spend, createWalletStore, francsText, payKindText, upToPayText, paidTodayText, payNoteText,
  SALARY_SHARE, salaryFor, salaryPerHour, salaryLineText, salaryNoteText, incomeRateText
} from '../js/economy.js';
import { WORLD_KEYS } from '../js/storage-keys.js';
import { readLocalSave, mergeSaves, applySave } from '../js/account-merge.js';

// (js/economy.js is three.js-free: the pays and the wallet run on plain objects here)

const memoryStorage = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), map: m };
};
const job = { id: 'snow-shovel' }; // (a wage of 140 for gold)
const hike = { id: 'joeriseen' }; // (pays nothing)

test('every mission says what it pays: a kind and the gold francs, or nothing; no pay for a mission that is gone', () => {
  for (const m of MISSIONS) {
    assert.ok(m.id in PAY, `${m.id} stands in PAY (js/economy.js): a wage, a prize, proceeds or null`);
    const pay = PAY[m.id];
    if (pay === null) continue;
    assert.ok(PAY_KINDS.includes(pay.kind), `${m.id}: ${pay.kind}`);
    assert.ok(Number.isInteger(pay.gold) && pay.gold >= 40 && pay.gold <= 800 && pay.gold % 10 === 0, `${m.id}: ${pay.gold} francs`);
  }
  for (const id of Object.keys(PAY)) assert.ok(getMission(id), `${id} is a mission`);
  // (work is what pays most: the game's own missions for a living)
  assert.equal(payOf(getMission('wef-escort')).kind, 'wage');
  assert.equal(payOf(getMission('ski-slalom')).kind, 'prize');
  assert.equal(payOf(getMission('ibex-hunt')).kind, 'sale');
  assert.equal(payOf(getMission('anti-wef-demo')), null);
  assert.equal(payOf({ id: 'not-a-mission' }), null);
});

test('payFor: gold pays the full amount, a worse medal its share, rounded to 5 francs; nothing for a mission without pay', () => {
  assert.equal(payFor(job, 'gold'), 140);
  assert.equal(payFor(job, 'silver'), 100); // (98)
  assert.equal(payFor(job, 'bronze'), 65); // (63)
  assert.equal(payFor(job, null), 35);
  assert.equal(payFor(hike, 'gold'), 0);
  for (const m of MISSIONS) {
    if (!payOf(m)) continue;
    const [g, s, b, n] = ['gold', 'silver', 'bronze', null].map((medal) => payFor(m, medal));
    assert.ok(g > s && s > b && b > n && n >= 5, `${m.id}: ${g} > ${s} > ${b} > ${n}`);
    for (const v of [g, s, b, n]) assert.equal(v % 5, 0, `${m.id}: ${v}`);
  }
  assert.ok(MEDAL_SHARE.gold === 1 && MEDAL_SHARE.none > 0);
});

test('creditRun: one pay per mission and game day, a better run the same day pays the difference, the next day pays again', () => {
  const start = emptyWallet();
  const first = creditRun(start, job, 'bronze', 3);
  assert.deepEqual(first.pay, { kind: 'wage', medal: 'bronze', run: 65, francs: 65, before: 0, total: 65 });
  assert.deepEqual(start, emptyWallet(), 'the old wallet is left as it was');
  const same = creditRun(first.wallet, job, 'bronze', 3);
  assert.equal(same.pay.francs, 0);
  assert.equal(same.pay.before, 65);
  assert.equal(same.wallet.francs, 65);
  const worse = creditRun(same.wallet, job, null, 3);
  assert.equal(worse.pay.francs, 0);
  const better = creditRun(worse.wallet, job, 'gold', 3);
  assert.deepEqual(better.pay, { kind: 'wage', medal: 'gold', run: 140, francs: 75, before: 65, total: 140 });
  assert.deepEqual(better.wallet.paid, { 'snow-shovel': [3, 140] });
  // another mission the same day is paid for itself
  const other = creditRun(better.wallet, { id: 'garbage-run' }, 'gold', 3);
  assert.equal(other.pay.francs, 240);
  assert.equal(other.wallet.francs, 380);
  // the next day: paid in full again, and yesterday's entries are gone
  const next = creditRun(other.wallet, job, 'silver', 4);
  assert.equal(next.pay.francs, 100);
  assert.equal(next.wallet.francs, 480);
  assert.equal(next.wallet.earned, 480);
  assert.deepEqual(next.wallet.paid, { 'snow-shovel': [4, 100] });
  // a mission that pays nothing leaves the wallet alone
  const none = creditRun(next.wallet, hike, 'gold', 4);
  assert.equal(none.pay, null);
  assert.equal(none.wallet, next.wallet);
});

test('spend takes francs out only when they are there; what was earned stays', () => {
  const w = { ...emptyWallet(), francs: 500, earned: 900 };
  assert.deepEqual(spend(w, 600), { wallet: w, ok: false });
  const paid = spend(w, 320);
  assert.equal(paid.ok, true);
  assert.equal(paid.wallet.francs, 180);
  assert.equal(paid.wallet.earned, 900);
  assert.equal(w.francs, 500);
});

test('the wallet is read tidied: another version, garbage and odd entries count for nothing', () => {
  assert.deepEqual(cleanWallet(null), emptyWallet());
  assert.deepEqual(cleanWallet({ v: 99, francs: 1e6 }), emptyWallet());
  assert.deepEqual(cleanWallet({ v: WALLET_VERSION, francs: -5, earned: 'x', paid: [] }), emptyWallet());
  assert.deepEqual(cleanWallet({ v: 1, francs: 120.9, earned: 50, paid: { 'snow-shovel': [2, 65], 'BAD KEY': [2, 5], golf: [2.5, 5], curling: [2, 0], darts: 'x' } }),
    { v: 1, francs: 120, earned: 120, paid: { 'snow-shovel': [2, 65] } });
  assert.deepEqual(readWallet(memoryStorage({ [WALLET_KEY]: '{not json' })), emptyWallet());
  assert.deepEqual(readWallet(null), emptyWallet());
  const s = memoryStorage();
  assert.equal(saveWallet(s, { v: 1, francs: 40, earned: 40, paid: {} }), true);
  assert.equal(readWallet(s).francs, 40);
});

test('the wallet store keeps the francs in storage and tells its listeners', () => {
  const s = memoryStorage();
  const store = createWalletStore(s);
  const seen = [];
  const off = store.subscribe((wallet, pay, def) => seen.push([wallet.francs, pay?.francs ?? null, def?.id ?? null]));
  assert.equal(store.francs, 0);
  assert.equal(store.credit(hike, 'gold', 0), null);
  assert.equal(seen.length, 0, 'nothing came in: nobody is told');
  assert.equal(store.credit(job, 'gold', 0).francs, 140);
  assert.equal(store.paidToday(job, 0), 140);
  assert.equal(store.paidToday(job, 1), 0);
  assert.equal(store.credit(job, 'gold', 0).francs, 0);
  assert.equal(store.spend(500), false);
  assert.equal(store.spend(40), true);
  assert.deepEqual(seen, [[140, 140, 'snow-shovel'], [140, 0, 'snow-shovel'], [100, null, null]]);
  assert.equal(store.earned, 140);
  // a second store reads what the first kept
  assert.equal(createWalletStore(s).francs, 100);
  off();
  store.credit({ id: 'garbage-run' }, 'gold', 0);
  assert.equal(seen.length, 3);
});

test('the wallet travels with the world of the cloud save: the newer world brings its wallet', () => {
  assert.equal(WORLD_KEYS.wallet, WALLET_KEY);
  const s = memoryStorage({ [WALLET_KEY]: '{"v":1,"francs":90,"earned":90,"paid":{}}', [WORLD_KEYS.player]: '{"x":1}' });
  assert.deepEqual(readLocalSave(s).world.wallet, { v: 1, francs: 90, earned: 90, paid: {} });
  const cloud = { progress: null, bestTimes: null, world: { player: { x: 2 }, wallet: { v: 1, francs: 2400, earned: 3000, paid: {} } }, worldAt: Date.now() };
  applySave(s, mergeSaves(readLocalSave(s), cloud));
  assert.equal(readWallet(s).francs, 2400);
});

test('the money\'s words: francs the Swiss way, the kinds and the notes of the end panel', () => {
  assert.equal(francsText(0), 'Fr. 0');
  assert.equal(francsText(240), 'Fr. 240');
  assert.equal(francsText(1240), 'Fr. 1’240');
  assert.equal(francsText(1500000), 'Fr. 1’500’000');
  assert.equal(payKindText('wage'), 'Wage');
  assert.equal(upToPayText(job), 'Wage up to Fr. 140');
  assert.equal(upToPayText(getMission('ski-slalom')), 'Prize money up to Fr. 250');
  assert.equal(upToPayText(getMission('paint-kirchner')), 'Proceeds up to Fr. 300');
  assert.equal(upToPayText(hike), null);
  assert.equal(paidTodayText(65), 'Paid today: Fr. 65 · a better run pays the difference');
  assert.equal(payNoteText({ medal: 'gold', francs: 140, before: 0 }), 'Gold: the full amount');
  assert.equal(payNoteText({ medal: 'silver', francs: 100, before: 0 }), 'Silver: 70 % of the full amount');
  assert.equal(payNoteText({ medal: 'bronze', francs: 65, before: 0 }), 'Bronze: 45 % of the full amount');
  assert.equal(payNoteText({ medal: null, francs: 35, before: 0 }), 'No medal: 25 % of the full amount');
  assert.equal(payNoteText({ medal: 'gold', francs: 75, before: 65 }), 'Better than earlier today: the difference to Fr. 65');
  assert.equal(payNoteText({ medal: 'bronze', francs: 0, before: 140 }), 'Already paid today (Fr. 140) · paid again tomorrow');
});

test('the standing income: a completed mission brings a share of its best run every game hour, more for a better medal', () => {
  assert.ok(SALARY_SHARE > 0 && SALARY_SHARE < 0.1);
  assert.deepEqual(['gold', 'silver', 'bronze', null].map((m) => salaryFor(job, m)), [6, 4, 3, 1]);
  assert.equal(salaryFor(hike, 'gold'), 0, 'what pays nothing brings no income');
  for (const m of MISSIONS) {
    if (!payOf(m)) { assert.equal(salaryFor(m, 'gold'), 0, m.id); continue; }
    const [g, s, b, n] = ['gold', 'silver', 'bronze', null].map((medal) => salaryFor(m, medal));
    assert.ok(g > n && g >= s && s >= b && b >= n && n >= 1, `${m.id}: ${g} ≥ ${s} ≥ ${b} ≥ ${n}`);
    assert.ok(Number.isInteger(g) && g <= payFor(m, 'gold') / 10, `${m.id}: a run pays far more than an hour's income`);
  }
  // (the sum over what is completed: by each mission's best medal, nothing for one not completed)
  const done = { 'snow-shovel': { medal: 'gold' }, 'wef-escort': { medal: null }, joeriseen: { medal: 'gold' } };
  assert.equal(salaryPerHour(MISSIONS, (id) => done[id] || null), 6 + 4 + 0);
  assert.equal(salaryPerHour(MISSIONS, () => null), 0);
});

test('the standing income\'s words', () => {
  assert.equal(incomeRateText(86), '+Fr. 86 a game hour');
  assert.equal(salaryLineText(job, null), 'Once completed: up to Fr. 6 a game hour, for good');
  assert.equal(salaryLineText(job, { medal: 'silver' }), 'Regular income: Fr. 4 a game hour');
  assert.equal(salaryLineText(hike, { medal: 'gold' }), null);
  assert.equal(salaryNoteText(3, 0), 'New regular income: Fr. 3 a game hour, for good');
  assert.equal(salaryNoteText(6, 3), 'Regular income raised to Fr. 6 a game hour (was Fr. 3)');
  assert.equal(salaryNoteText(3, 3), null);
  assert.equal(salaryNoteText(0, 0), null);
});

test('the page loads the money with the missions and shows the francs in the toolbar', () => {
  const page = readFileSync(new URL('../play.html', import.meta.url), 'utf8');
  assert.match(page, /<link rel="modulepreload" href="\.\/js\/economy\.js" \/>/);
  assert.match(page, /id="hud-francs"/);
});
