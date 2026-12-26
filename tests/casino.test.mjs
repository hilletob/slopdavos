// The Casino Davos (js/casino.js): the odds against the known ones, the money over the tables, the hours, the words.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CASINO, FIELDS, LIMIT, REEL, SLOT_STAKES, SYMBOLS, TRIPLE, WHEEL, chipText, closesAt, colourOf, createBank, createBlackjack, createEvening, createLayout, createShoe, drawInt, farewellText, isNatural, isOpen,
  linePays, lostMuch, nightOf, playRoulette, playSlot, rankOf, roulettePays, roundText, secureRandom, slotReturn, spinWheel, valueOf, weekday
} from '../js/casino.js';
import * as CASINO_MODULE from '../js/casino.js';
import { WALLET_KEY, createWalletStore, readWallet } from '../js/economy.js';
import { germanOf } from '../js/messages.js';
import { ARKADEN, casinoGround, pointInRing, ringPoints } from '../js/landmark-buildings-data.js';

const mulberry = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const purse = (francs) => { const storage = memory(); storage.setItem(WALLET_KEY, JSON.stringify({ v: 1, francs, earned: francs })); return { storage, wallet: createWalletStore(storage) }; };
/** A cash desk that only counts */
const till = (francs = Infinity) => { const b = { francs, take(n) { if (n > b.francs) return false; b.francs -= n; return true; }, give(n) { b.francs += n; } }; return b; };
const at = (day, hour) => day * 1440 + hour * 60;

test('the hours of the contact page: noon to two, on Friday and Saturday to three', () => {
  for (const day of [0, 1, 2, 3, 6, 7]) {
    assert.ok(!isOpen(at(day, 11.9)) && isOpen(at(day, 12)) && isOpen(at(day, 23.9)), `day ${day}`);
    assert.ok(isOpen(at(day + 1, 1.9)) && !isOpen(at(day + 1, 2)), `the night after day ${day}`);
  }
  for (const day of [4, 5, 11]) assert.ok(isOpen(at(day + 1, 2.9)) && !isOpen(at(day + 1, 3)), `day ${day}: later`);
  assert.equal(closesAt(at(4, 20)), CASINO.late);
  assert.equal(weekday(-1), 6);
  assert.equal(nightOf(at(3, 13)), nightOf(at(4, 1.5)), 'after midnight it is still the same night');
  assert.notEqual(nightOf(at(3, 11)), nightOf(at(3, 13)));
});

test('the house: in the north wing at the address\'s place, the door in the corner of its arcade', () => {
  const wings = ARKADEN.wings.filter((w) => w.casino), ring = ringPoints(wings[0].ring);
  assert.equal(wings.length, 1);
  assert.ok(pointInRing(ring, -529.8, -107.3), 'swisstopo: Promenade 58b');
  assert.ok(pointInRing(ring, CASINO.door.x, CASINO.door.z), 'under the arcade');
  // (the player's walls: the house behind the arcade; the door's place and the way to it from the Promenade are free)
  const [osm, walls] = casinoGround();
  assert.equal(osm, 'w123380402');
  assert.ok(pointInRing(walls, -529.8, -107.3) && !pointInRing(walls, CASINO.door.x, CASINO.door.z));
  for (let s = 0; s <= 1; s += 0.05) assert.ok(!pointInRing(walls, -575 + 36.4 * s, -115 + 9.9 * s), `the arcade at ${s}`);
  assert.ok(wings[0].open && Math.min(...ring.map(([x, z]) => Math.hypot(x - CASINO.door.x, z - CASINO.door.z))) < 2.5);
});

test('chance: every number as likely as the next, from the cryptographic source too', () => {
  const rand = mulberry(3), n = 37000, count = new Array(37).fill(0);
  for (let i = 0; i < n; i++) count[drawInt(37, rand)]++;
  const chi = count.reduce((s, c) => s + (c - 1000) ** 2 / 1000, 0);
  assert.ok(chi < 68, `chi² ${chi} (36 degrees: 99.9 % under 68)`);
  assert.equal(drawInt(37, () => 0.9999999999999999), 36);
  for (let i = 0; i < 200; i++) { const v = secureRandom(); assert.ok(v >= 0 && v < 1); }
});

test('the wheel: 37 numbers, one zero, red and black in turn', () => {
  assert.equal(WHEEL.length, 37);
  assert.deepEqual([...WHEEL].sort((a, b) => a - b), Array.from({ length: 37 }, (_, i) => i));
  const colours = WHEEL.map(colourOf);
  assert.equal(colours.filter((c) => c === 'red').length, 18);
  assert.equal(colours.filter((c) => c === 'black').length, 18);
  for (let i = 1; i < 36; i++) assert.notEqual(colours[i], colours[i + 1]);
});

test('roulette: every field keeps the same 2.70 % for the house, exactly', () => {
  assert.equal(Object.keys(FIELDS).length, 37 + 6 + 3 + 3);
  for (const f of Object.values(FIELDS)) {
    const back = WHEEL.reduce((s, n) => s + roulettePays({ [f.id]: 1 }, n), 0);
    assert.equal(back, 36, `${f.id}: 36 of 37 come back`); // 1 - 36/37 = 2.70 %
  }
  assert.equal(FIELDS.n17.pays, 35);
  assert.deepEqual(['red', 'd2', 'c3'].map((k) => FIELDS[k].pays), [1, 2, 2]);
  assert.equal(roulettePays({ red: 10, n0: 5, even: 5, low: 5, d1: 5, c1: 5 }, 0), 180, 'zero takes everything but itself');
  assert.ok(FIELDS.c1.covers(1) && FIELDS.c1.covers(34) && FIELDS.c3.covers(36) && !FIELDS.c3.covers(0));
  const rand = mulberry(8), seen = new Set();
  for (let i = 0; i < 2000; i++) seen.add(spinWheel(rand));
  assert.equal(seen.size, 37);
});

test('the chips: the limit, the purse, back again, as before', () => {
  const l = createLayout();
  assert.equal(l.lay('red', 100, 120), null);
  assert.equal(l.lay('n7', 25, 120), 'poor');
  assert.equal(l.lay('red', 5, 120), null);
  assert.deepEqual(l.bets(), { red: 105 });
  assert.equal(l.lay('nonsense', 5, 120), 'limit');
  l.undo();
  assert.equal(l.total, 100);
  assert.equal(l.lay('d1', 400, 9999), null);
  assert.equal(l.lay('d1', 5, 9999), 'limit');
  assert.ok(!l.canRepeat);
  l.done();
  assert.equal(l.total, 0);
  assert.ok(l.canRepeat);
  assert.equal(l.repeat(499), 'poor');
  assert.equal(l.total, 0);
  assert.equal(l.repeat(500), null);
  assert.equal(l.total, 500);
});

test('a round of roulette is booked before the ball rolls: loading the page again changes nothing', () => {
  const { storage, wallet } = purse(200), bank = createBank(wallet), l = createLayout();
  l.lay('red', 50, bank.francs); l.lay('n1', 5, bank.francs);
  assert.equal(readWallet(storage).francs, 200, 'chips that only lie there cost nothing');
  const r = playRoulette(l, bank, () => WHEEL.indexOf(1) / 37 + 1e-9);
  assert.deepEqual([r.n, r.colour, r.staked, r.paid], [1, 'red', 55, 100 + 180]);
  assert.equal(readWallet(storage).francs, 200 - 55 + 280);
  l.repeat(bank.francs);
  playRoulette(l, bank, () => 0); // zero
  assert.equal(readWallet(storage).francs, 200 - 55 + 280 - 55);
  assert.equal(playRoulette(l, bank, () => 0), null, 'nothing laid, no round');
});

test('stakes never exceed the purse, and there is no credit', () => {
  const { wallet } = purse(4), bank = createBank(wallet), l = createLayout();
  assert.equal(l.lay('red', 5, bank.francs), 'poor');
  assert.equal(playSlot(5, bank, Math.random), null);
  assert.equal(createBlackjack({ shoe: createShoe(mulberry(1)), bank }).deal(5), false);
  for (const n of [0, -5, 2.5, NaN]) assert.ok(!bank.take(n), String(n));
  assert.equal(wallet.francs, 4);
});

test('what comes back from the tables is no income: "ever earned" grows only beyond what it ever was', () => {
  const { wallet } = purse(100);
  if (!wallet.cashIn) return; // (js/economy.js cashIn)
  const bank = createBank(wallet);
  for (let i = 0; i < 20; i++) { bank.take(50); bank.give(i % 2 ? 100 : 0); }
  assert.equal(wallet.francs, 100);
  assert.ok(wallet.earned <= 150, `earned ${wallet.earned}`);
});

// --- Blackjack
const C = (rank, suit = 0) => ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'].indexOf(rank) + 13 * suit;
/** A shoe with these cards on top */
const stacked = (...ranks) => { const cards = ranks.map((r) => C(r)); return { ready: () => false, next() { assert.ok(cards.length, 'one card too many was drawn'); return cards.shift(); }, get left() { return cards.length; } }; };
const table = (ranks, francs = 1000) => { const bank = till(francs), shoe = stacked(...ranks), t = createBlackjack({ shoe, bank }); return { t, bank, shoe }; };

test('blackjack: the values of the cards', () => {
  assert.deepEqual(valueOf([C('A'), C('6')]), { total: 17, soft: true });
  assert.deepEqual(valueOf([C('A'), C('6'), C('K')]), { total: 17, soft: false });
  assert.deepEqual(valueOf([C('A'), C('A'), C('9')]), { total: 21, soft: true });
  assert.ok(isNatural([C('A'), C('Q')]) && !isNatural([C('7'), C('7'), C('7')]));
  const shoe = createShoe(mulberry(5));
  assert.ok(shoe.ready() && shoe.left === 312 && !shoe.ready());
  const count = new Array(52).fill(0);
  for (let i = 0; i < 312; i++) count[shoe.next()]++;
  assert.ok(count.every((n) => n === 6), 'six of every card');
  assert.ok(shoe.ready());
});

test('blackjack: Black Jack pays 3 to 2 in whole francs, against a dealer who cannot have one at once', () => {
  let { t, bank, shoe } = table(['A', 'K', '6', '9']);
  t.deal(20);
  assert.equal(t.state.phase, 'over');
  assert.equal(bank.francs, 1030);
  assert.equal(shoe.left, 1, 'the dealer draws nothing');
  ({ t, bank } = table(['A', 'K', '6']));
  t.deal(5);
  assert.equal(bank.francs, 1008, '7.50 is rounded up');
  ({ t, bank } = table(['A', 'K', 'Q', 'A']));
  t.deal(20);
  assert.deepEqual([t.state.result.outcomes[0], bank.francs], ['push', 1000]);
  ({ t, bank } = table(['A', 'K', 'Q', '9']));
  t.deal(20);
  assert.deepEqual([t.state.result.outcomes[0], bank.francs], ['natural', 1030]);
});

test('blackjack: the dealer draws to 16 and stands on every 17, busts, ties', () => {
  let { t, bank, shoe } = table(['10', '8', 'A', '6', '5']);
  t.deal(10); t.act('stand');
  assert.equal(shoe.left, 1, 'soft 17: he stands');
  assert.equal(bank.francs, 1010);
  ({ t, bank } = table(['10', '2', '6', '10', '9']));
  t.deal(10); t.act('stand');
  assert.ok(t.state.result.dealerBust && bank.francs === 1010);
  ({ t, bank } = table(['10', '9', '9', 'K']));
  t.deal(10); t.act('stand');
  assert.deepEqual([t.state.result.outcomes[0], bank.francs], ['push', 1000]);
  ({ t, bank, shoe } = table(['10', '6', '9', 'K', '5']));
  t.deal(10); t.act('hit');
  assert.deepEqual([t.state.result.outcomes[0], bank.francs, shoe.left], ['bust', 990, 1]);
});

test('blackjack: double on any two cards, split once, aces get one card each', () => {
  let { t, bank } = table(['5', '6', '6', '10', 'K', '7']);
  t.deal(50); assert.ok(t.can('double') && !t.can('split'));
  t.act('double');
  assert.deepEqual([t.state.phase, bank.francs], ['over', 1100]);
  // K and 10 are equal; after the split no second one, but doubling
  ({ t, bank } = table(['K', '10', '6', '10', '2', '9', '10', '10']));
  t.deal(100); assert.ok(t.can('split'));
  t.act('split');
  assert.equal(bank.francs, 800);
  assert.ok(!t.can('split') && t.can('double'));
  t.act('stand');
  assert.equal(t.state.at, 1);
  t.act('double'); // 10 2 + 9 = 21; the dealer 6 10 10: bust
  assert.deepEqual([t.state.result.outcomes, bank.francs], [['won', 'won'], 700 + 200 + 400]);
  ({ t, bank } = table(['A', 'A', '7', 'K', '5', '10']));
  t.deal(100); t.act('split');
  assert.deepEqual([t.state.phase, t.state.result.outcomes, bank.francs], ['over', ['won', 'lost'], 1000], '21 with a split ace is no Black Jack');
  ({ t, bank } = table(['8', '8', '7', 'K', '5'], 150));
  t.deal(100);
  assert.ok(!t.can('split') && !t.can('double') && !t.act('split'), 'not without the money');
});

test('blackjack: insurance 2 to 1; a dealer\'s Black Jack takes the first stake only', () => {
  let { t, bank } = table(['10', '9', 'A', 'K']);
  t.deal(100); assert.ok(t.can('insure')); t.act('insure');
  assert.equal(bank.francs, 850);
  assert.ok(!t.can('insure'));
  t.act('stand');
  assert.deepEqual([bank.francs, t.state.result.staked, t.state.result.paid], [1000, 150, 150]);
  ({ t, bank } = table(['10', '9', 'A', '8']));
  t.deal(100); t.act('insure'); t.act('stand');
  assert.equal(bank.francs, 950, '19 to 19, the insurance is gone');
  ({ t, bank } = table(['8', '8', 'K', '10', '3', '10', 'A']));
  t.deal(100); t.act('split'); t.act('stand'); t.act('double');
  assert.ok(t.state.result.dealerNatural);
  assert.equal(bank.francs, 900);
  ({ t } = table(['10', '9', 'K', '8']));
  t.deal(100); assert.ok(!t.can('insure'));
});

test('blackjack: a stake is gone from the storage once it is laid; a round broken off is lost, leaving the table stands', () => {
  const { storage, wallet } = purse(300);
  const t = createBlackjack({ shoe: stacked('10', '8', '7', 'K'), bank: createBank(wallet) });
  t.deal(100);
  assert.equal(t.state.phase, 'play');
  assert.equal(readWallet(storage).francs, 200, 'whoever loads the page again now has lost it');
  t.standAll();
  assert.equal(readWallet(storage).francs, 400);
});

/** The basic strategy for this table (six decks, dealer stands on 17, double after a split) */
function basic(t) {
  const { hands, at: i, dealer } = t.state, { cards } = hands[i], up = Math.min(10, rankOf(dealer[0]) + 1), { total, soft } = valueOf(cards), d = up === 1 ? 11 : up;
  if (t.can('split')) {
    const v = Math.min(10, rankOf(cards[0]) + 1);
    if (v === 1 || v === 8 || (v === 9 && d !== 7 && d < 10) || (v === 7 && d <= 7) || (v === 6 && d <= 6) || (v === 4 && (d === 5 || d === 6)) || ((v === 2 || v === 3) && d <= 7)) return 'split';
  }
  const twice = t.can('double');
  if (soft) {
    if (twice && ((total === 18 && d >= 3 && d <= 6) || (total === 17 && d >= 3 && d <= 6) || ((total === 15 || total === 16) && d >= 4 && d <= 6) || ((total === 13 || total === 14) && (d === 5 || d === 6)))) return 'double';
    return total >= 19 || (total === 18 && d <= 8) ? 'stand' : 'hit';
  }
  if (twice && ((total === 11 && d <= 10) || (total === 10 && d <= 9) || (total === 9 && d >= 3 && d <= 6))) return 'double';
  return total >= 17 || (total >= 13 && d <= 6) || (total === 12 && d >= 4 && d <= 6) ? 'stand' : 'hit';
}

test('blackjack: with the basic strategy the house keeps about half a percent', () => {
  const bank = till(1e12), t = createBlackjack({ shoe: createShoe(mulberry(2026)), bank }), rounds = 600000;
  let natural = 0;
  for (let i = 0; i < rounds; i++) {
    t.deal(10);
    while (t.state.phase === 'play') assert.ok(t.act(basic(t)));
    const r = t.state.result;
    if (r.outcomes[0] === 'natural') natural++;
  }
  const edge = (1e12 - bank.francs) / (rounds * 10);
  // (known for these rules: 0.4 to 0.5 %; one standard deviation of 600 000 rounds is 0.15 %)
  assert.ok(edge > 0 && edge < 0.0095, `the house's edge: ${(edge * 100).toFixed(2)} %`);
  assert.ok(Math.abs(natural / rounds - 0.0453) < 0.002, `Black Jacks paid: ${(natural / rounds).toFixed(4)}`); // 4.75 % less the dealer's own
});

test('blackjack: the dealer busts 28.2 times in a hundred, as everywhere where he stands on 17', () => {
  const t = createBlackjack({ shoe: createShoe(mulberry(17)), bank: till(1e12) });
  let bust = 0, played = 0;
  for (let i = 0; i < 200000; i++) { t.deal(10); if (t.state.phase !== 'play') continue; t.act('stand'); played++; if (t.state.result.dealerBust) bust++; }
  assert.ok(Math.abs(bust / played - 0.282) < 0.004, `${(bust / played).toFixed(4)}`);
});

test('the machines: 94 % come back, counted over every stop; nothing pays less than the stake', () => {
  assert.equal(REEL.length, 20);
  assert.deepEqual([...new Set(REEL)].sort(), Object.keys(SYMBOLS).sort());
  assert.deepEqual(Object.keys(TRIPLE).sort(), Object.keys(SYMBOLS).sort());
  const back = slotReturn();
  assert.ok(Math.abs(back - 0.94) < 0.005, `return ${back}`);
  let hits = 0;
  for (let a = 0; a < 20; a++) for (let b = 0; b < 20; b++) for (let c = 0; c < 20; c++) { const p = linePays([a, b, c]); assert.ok(p === 0 || p >= 2); if (p) hits++; }
  assert.ok(hits / 8000 > 0.2, 'about every fourth round pays');
  for (let i = 0; i < 20; i++) assert.notEqual(REEL[i], REEL[(i + 1) % 20], 'no two alike in a row on the reel');
  const { storage, wallet } = purse(100), peak = REEL.indexOf('peak');
  const r = playSlot(5, createBank(wallet), () => (peak + 0.5) / 20);
  assert.deepEqual([r.stops, r.paid, readWallet(storage).francs], [[peak, peak, peak], 2500, 2595]);
  assert.equal(playSlot(7, createBank(wallet), Math.random), null, 'only the stakes on the buttons');
  assert.ok(SLOT_STAKES.every((s) => s >= LIMIT.min && s <= LIMIT.max));
});

test('the evening\'s account and the quiet word after an expensive one', () => {
  const e = createEvening();
  e.open(3); e.record(50, 0); e.record(50, 150); e.record(10, 10);
  assert.deepEqual([e.net, e.last, e.rounds], [50, 100, 3]);
  e.open(3); assert.equal(e.rounds, 3);
  e.open(4); assert.equal(farewellText(e, 100), null);
  e.record(300, 0);
  assert.ok(lostMuch(-300, 500) && !lostMuch(-300, 5000) && !lostMuch(-100, 0));
  assert.match(farewellText(e, 500), /300/);
  assert.match(farewellText(e, 9000), /−Fr\. 300/);
});

test('the table on the screen: every field once, none over another, lying across and folded for a phone held upright', async () => {
  const { cellOf } = await import('../js/casino-tables.js'), { foldedCell } = await import('../js/casino-panel.js');
  for (const [name, cell, cols, rows] of [['across', cellOf, 14, 5], ['folded', foldedCell, 6, 9]]) {
    const taken = new Map();
    for (const id of Object.keys(FIELDS)) {
      const { c, r, w, h } = cell(id);
      assert.ok(c >= 0 && r >= 0 && c + w <= cols && r + h <= rows, `${name}: ${id}`);
      for (let x = c; x < c + w; x++) for (let y = r; y < r + h; y++) { assert.ok(!taken.has(`${x},${y}`), `${name}: ${id} over ${taken.get(`${x},${y}`)}`); taken.set(`${x},${y}`, id); }
    }
  }
  // (a column's 2 to 1 at the end of its own numbers)
  for (const i of [1, 2, 3]) for (const n of [i, i + 33]) assert.equal(cellOf(`c${i}`).r, cellOf(`n${n}`).r);
});

test('the words: both languages, Swiss spelling, no dashes', () => {
  const args = { closingText: [at(4, 20)], openText: [at(0, 20)], tableText: ['slots'], oddsText: ['roulette'], signedFrancs: [-40], actionText: ['insure', 5], chipText: [25], fieldText: ['red', 10], numberText: [17], roundText: [{ staked: 5, paid: 0 }], outcomeText: ['push'], timesText: [5] };
  for (const [name, fn] of Object.entries(CASINO_MODULE)) {
    if (!name.endsWith('Text') || name === 'farewellText') continue;
    const en = fn(...(args[name] || [])), de = germanOf(en, (v) => germanOf(v, (x) => x) ?? v);
    assert.ok(en && de, name);
    assert.ok(!/ß|—/.test(en + de) && !/[{}]|undefined/.test(en + de), `${name}: ${en} / ${de}`);
  }
  assert.equal(germanOf(chipText(1000), (v) => v), 'Jeton Fr. 1’000');
  // (a return below the stake is said as it is, not as a win)
  assert.doesNotMatch(roundText({ staked: 20, paid: 10 }), /win/i);
  assert.match(roundText({ staked: 20, paid: 40 }), /You win Fr\. 20/);
});
