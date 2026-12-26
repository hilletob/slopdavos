import { dayOf, formatClock } from './game-clock.js';
import { francsText } from './economy.js';
import { msg } from './messages.js';

// js/casino.js
// The Casino Davos: the house and its hours, the three games with their odds, the money that goes over the tables, and
// the words. No three.js and no DOM (tests/casino.test.mjs plays it against the odds everybody can look up);
// js/casino-world.js is the door, js/casino-room.js the room with its tables.
//
// Sources, all read on 25 December 2026: the casino's own pages. Address and hours: www.casinodavos.ch/kontakt
// (Promenade 58B on the Arkadenplatz since 15 December 2025, before that in the Hotel Europe, Promenade 63; Sunday to
// Thursday 12-02, Friday and Saturday 12-03). The wheel with 37 numbers and one zero, from CHF 5:
// www.casinodavos.ch/roulette. Blackjack with six decks, one open card for the dealer, whose second comes last, standing on 17,
// 3 to 2, any two cards doubled, equal cards split, aces getting one card each, insurance 2 to 1:
// www.casinodavos.ch/black-jack. The house number's place: swisstopo's register of addresses (x -529.8, z -107.3: the
// north wing). The machines are our own: the real ones do not publish their reels.
//
// It is the game's play money, and nobody can buy any. So the odds are the real ones and are written at the tables; a
// result is drawn first and only then shown; the reels stop where they were drawn, never "just beside" on purpose; and
// nothing that pays less than the stake is cheered as a win (nothing here does).

const h = (n) => n * 60;
/** `door`: before the glass door in the arcade of the north wing; `hours` from noon to `hours[1]`, on Friday and Saturday to `late` */
export const CASINO = { id: 'casino', name: 'Casino Davos', door: { x: -538.0, z: -104.4 }, hours: [h(12), h(2)], late: h(3), age: 18 };
export const DOOR_REACH = 3.2; // m

// --- The hours: a night belongs to the day it began on, at noon --------------------------------------------------------------------
const NOON = h(12), DAY = h(24);
/** Which night it is (a number of its own for each): what tonight's plus and minus are counted by */
export const nightOf = (total) => dayOf(total - NOON);
/** The weekday of a day of the game, 0 Monday .. 6 Sunday (the clock's first day was a Monday) */
export const weekday = (day) => ((day % 7) + 7) % 7;
const lateNight = (total) => [4, 5].includes(weekday(nightOf(total)));
/** When the house closes tonight (minute of the day) */
export const closesAt = (total) => (lateNight(total) ? CASINO.late : CASINO.hours[1]);
/** Is the house open at this time of the game (js/game-clock.js total, minutes)? */
export function isOpen(total) {
  const since = (((total - NOON) % DAY) + DAY) % DAY;
  return since < DAY - NOON + closesAt(total);
}

// --- Chance ------------------------------------------------------------------------------------------------------------------------------
/** 0..1 from the browser's cryptographic source, 53 bits of it */
export function secureRandom() {
  const a = new Uint32Array(2);
  globalThis.crypto.getRandomValues(a);
  return ((a[0] >>> 5) * 67108864 + (a[1] >>> 6)) / 9007199254740992;
}
/** A whole number 0..n-1, each as likely as the next; `rand` gives 0..1 */
export const drawInt = (n, rand) => Math.min(n - 1, Math.floor(rand() * n));

// --- Stakes and the money --------------------------------------------------------------------------------------------------------------------
export const CHIPS = [5, 10, 25, 50, 100, 500];
export const LIMIT = { min: 5, max: 500 }; // francs a round (doubling and splitting may add to it)

/**
 * The cash desk over the player's wallet (js/economy.js createWalletStore). take() pays a stake at once, out of the wallet and
 * into the storage; give() pays out. The wallet's cashIn() keeps what comes back from the tables out of "ever earned",
 * which is a public leaderboard: a stake going round and round is no income.
 */
export function createBank(wallet) {
  return {
    get francs() { return wallet.francs; },
    take: (n) => Number.isInteger(n) && n > 0 && wallet.spend(n),
    give: (n) => { if (n > 0) (wallet.cashIn || wallet.earn).call(wallet, n); }
  };
}

/** Tonight's account: the plus or minus over all tables, and the last win */
export function createEvening() {
  let night = null, net = 0, last = 0, rounds = 0;
  return {
    get net() { return net; },
    get last() { return last; },
    get rounds() { return rounds; },
    /** The night `n` (nightOf) has begun: a new page, unless it is still the same */
    open(n) { if (n !== night) { night = n; net = last = rounds = 0; } },
    record(staked, paid) { rounds++; net += paid - staked; if (paid > staked) last = paid - staked; }
  };
}
/** Has the evening cost so much that a quiet word on the way out is in place? `francs`: what is left */
export const lostMuch = (net, francs) => net <= -200 && -net >= (francs - net) / 4;

// --- Roulette ------------------------------------------------------------------------------------------------------------------------------
/** The wheel, clockwise: 37 numbers, one zero. The table, the odds and the model all follow from this one row */
export const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const colourOf = (n) => (n === 0 ? 'green' : RED.has(n) ? 'red' : 'black');

const field = (id, pays, covers, name) => ({ id, pays, covers, name });
const range = (a, b) => (n) => n >= a && n <= b;
/** Every field of the table: `pays` to one, `covers(n)`, its name */
export const FIELDS = Object.fromEntries([
  ...WHEEL.map((k) => field(`n${k}`, 35, (n) => n === k, () => String(k))),
  field('red', 1, (n) => RED.has(n), () => msg('Red', 'Rot')),
  field('black', 1, (n) => n > 0 && !RED.has(n), () => msg('Black', 'Schwarz')),
  field('even', 1, (n) => n > 0 && n % 2 === 0, () => msg('Even', 'Gerade')),
  field('odd', 1, (n) => n % 2 === 1, () => msg('Odd', 'Ungerade')),
  field('low', 1, range(1, 18), () => '1–18'),
  field('high', 1, range(19, 36), () => '19–36'),
  ...[0, 1, 2].map((i) => field(`d${i + 1}`, 2, range(i * 12 + 1, i * 12 + 12), () => `${i * 12 + 1}–${i * 12 + 12}`)),
  ...[1, 2, 3].map((i) => field(`c${i}`, 2, (n) => n > 0 && (n - i) % 3 === 0, () => msg('Column {i}, 2 to 1', 'Kolonne {i}, 2 zu 1', { i })))
].map((f) => [f.id, f]));

export const spinWheel = (rand) => WHEEL[drawInt(WHEEL.length, rand)];
/** What the bets { field: francs } are paid when `n` falls, the winning stakes with it */
export const roulettePays = (bets, n) => Object.entries(bets).reduce((sum, [id, francs]) => sum + (FIELDS[id].covers(n) ? francs * (FIELDS[id].pays + 1) : 0), 0);

/** The chips on the table before the ball rolls: laid, taken back, laid again as in the last round. No money moves yet */
export function createLayout() {
  let laid = [], before = [];
  const total = () => laid.reduce((s, c) => s + c.francs, 0);
  const why = (francs, purse) => (total() + francs > LIMIT.max ? 'limit' : total() + francs > purse ? 'poor' : null);
  return {
    get total() { return total(); },
    get canRepeat() { return !laid.length && before.length > 0; },
    /** The stakes by field */
    bets() { const out = {}; for (const c of laid) out[c.id] = (out[c.id] || 0) + c.francs; return out; },
    /** A chip on a field; why not: 'limit', 'poor', or null when it lies there */
    lay(id, francs, purse) { const no = FIELDS[id] ? why(francs, purse) : 'limit'; if (!no) laid.push({ id, francs }); return no; },
    undo() { return laid.pop() || null; },
    clear() { laid = []; },
    /** As in the last round, as far as the purse goes; the reason it did not go at all */
    repeat(purse) { const no = laid.length ? null : why(before.reduce((s, c) => s + c.francs, 0), purse); if (!no && !laid.length) laid = before.slice(); return no; },
    /** The ball has rolled: the table is cleared, its chips remembered */
    done() { before = laid; laid = []; }
  };
}

/**
 * A round: the stakes are paid, the number drawn and the winnings credited in one go, before the ball is seen to roll. So a
 * page closed or loaded again during the spin changes nothing: what was drawn is booked. null: not enough money
 */
export function playRoulette(layout, bank, rand) {
  const bets = layout.bets(), staked = layout.total;
  if (staked < LIMIT.min || staked > LIMIT.max || !bank.take(staked)) return null;
  const n = spinWheel(rand), paid = roulettePays(bets, n);
  bank.give(paid);
  layout.done();
  return { n, colour: colourOf(n), bets, staked, paid };
}

// --- Blackjack -----------------------------------------------------------------------------------------------------------------------------
/** Cards are 0..51: rank = c % 13 (0 the ace, 9 the ten, 10 jack, 11 queen, 12 king), suit = c / 13 */
export const rankOf = (c) => c % 13;
export const suitOf = (c) => Math.floor(c / 13);
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const SUITS = ['♠', '♥', '♣', '♦'];
const worth = (c) => Math.min(10, rankOf(c) + 1);
/** { total, soft }: an ace counts 11 as long as that does not go over 21 */
export function valueOf(cards) {
  let total = 0, aces = 0;
  for (const c of cards) { total += worth(c); if (rankOf(c) === 0) aces++; }
  const soft = aces > 0 && total + 10 <= 21;
  return { total: soft ? total + 10 : total, soft };
}
export const isNatural = (cards) => cards.length === 2 && valueOf(cards).total === 21;

/** Six decks, shuffled; shuffled anew before a round once three quarters are gone */
export function createShoe(rand, decks = 6) {
  const cards = Array.from({ length: decks * 52 }, (_, i) => i % 52);
  let at = cards.length;
  const shuffle = () => { for (let i = cards.length - 1; i > 0; i--) { const j = drawInt(i + 1, rand); [cards[i], cards[j]] = [cards[j], cards[i]]; } at = 0; };
  return {
    get left() { return cards.length - at; },
    ready() { if (at > cards.length * 0.75) { shuffle(); return true; } return false; },
    next() { if (at >= cards.length) shuffle(); return cards[at++]; }
  };
}

/**
 * The table: one player against the dealer. Every stake is paid when it is laid (deal, double, split, insurance); the
 * winnings come with the last decision, before the dealer's cards are seen to fall. A round broken off by closing
 * the page is lost with its stakes: there is no second look at the cards.
 * The dealer's second card comes last. Should it make a Black Jack, only the first stake is lost: what was doubled or split comes
 * back (as if he had looked before).
 */
export function createBlackjack({ shoe, bank }) {
  let s = { phase: 'bet', hands: [], at: 0, dealer: [], base: 0, insured: 0, result: null };
  const hand = () => s.hands[s.at], fresh = () => s.phase === 'play' && s.hands.length === 1 && hand().cards.length === 2;
  const can = {
    hit: () => s.phase === 'play',
    stand: () => s.phase === 'play',
    double: () => s.phase === 'play' && hand().cards.length === 2,
    split: () => fresh() && worth(hand().cards[0]) === worth(hand().cards[1]),
    insure: () => fresh() && !s.insured && rankOf(s.dealer[0]) === 0
  };
  const insurance = () => Math.floor(s.base / 2);
  const close = (o) => { o.done = true; if (s.hands.every((x) => x.done)) finish(); else s.at = s.hands.findIndex((x) => !x.done); };
  const look = (o) => { if (valueOf(o.cards).total >= 21) close(o); };
  function finish() {
    const { hands, dealer, base, insured } = s, natural = hands.length === 1 && isNatural(hands[0].cards), up = worth(dealer[0]);
    const open = hands.some((o) => valueOf(o.cards).total <= 21) && !natural;
    if (up === 1 || up === 10 || open) dealer.push(shoe.next());
    if (open) while (valueOf(dealer).total < 17) dealer.push(shoe.next());
    const bank21 = isNatural(dealer), theirs = valueOf(dealer).total, staked = hands.reduce((n, o) => n + o.stake, 0) + insured;
    let paid = 0;
    if (bank21) paid += staked - insured - base + insured * 3; // (what was laid on top of the first stake; the insurance, 2 to 1)
    for (const o of hands) {
      const mine = valueOf(o.cards).total;
      o.outcome = mine > 21 ? 'bust' : bank21 ? (natural ? 'push' : 'lost') : natural ? 'natural' : theirs > 21 || mine > theirs ? 'won' : mine === theirs ? 'push' : 'lost';
      if (bank21) paid += natural ? base : 0;
      else paid += { bust: 0, lost: 0, push: o.stake, won: o.stake * 2, natural: o.stake + Math.ceil(o.stake * 1.5) }[o.outcome]; // (3 to 2 in whole francs, rounded up)
    }
    bank.give(paid);
    s.phase = 'over';
    s.result = { staked, paid, dealerNatural: bank21, dealerBust: theirs > 21, insured, outcomes: hands.map((o) => o.outcome) };
  }
  return {
    get state() { return s; },
    get insurance() { return insurance(); },
    /** The two cards for the player, one for the dealer; false: not enough money */
    deal(stake) {
      if (s.phase === 'play' || stake < LIMIT.min || stake > LIMIT.max || !bank.take(stake)) return false;
      const shuffled = shoe.ready(), a = shoe.next(), b = shoe.next();
      s = { phase: 'play', hands: [{ cards: [a, b], stake, done: false }], at: 0, dealer: [shoe.next()], base: stake, insured: 0, result: null, shuffled };
      look(s.hands[0]);
      return true;
    },
    /** May the player do this now? With the money for it: 'hit' | 'stand' | 'double' | 'split' | 'insure' */
    can(what) { return can[what]() && ({ double: () => bank.francs >= s.base, split: () => bank.francs >= s.base, insure: () => bank.francs >= insurance() }[what]?.() ?? true); },
    /** ... and does it; false: not possible */
    act(what) {
      if (!this.can(what)) return false;
      const o = hand();
      if (what === 'hit') { o.cards.push(shoe.next()); look(o); }
      else if (what === 'stand') close(o);
      else if (what === 'double') { bank.take(s.base); o.stake += s.base; o.doubled = true; o.cards.push(shoe.next()); close(o); }
      else if (what === 'insure') { s.insured = insurance(); bank.take(s.insured); }
      else {
        bank.take(s.base);
        const aces = rankOf(o.cards[0]) === 0;
        s.hands = [o.cards[0], o.cards[1]].map((c) => ({ cards: [c, shoe.next()], stake: s.base, done: false }));
        // (two aces get one card each, and that is it)
        if (aces) { for (const x of s.hands) x.done = true; finish(); } else for (const x of s.hands.slice()) if (s.phase === 'play' && !x.done) look(x);
      }
      return true;
    },
    /** The player leaves the table in the middle of a round: every open hand stands */
    standAll() { while (s.phase === 'play') close(hand()); }
  };
}

// --- The machines ----------------------------------------------------------------------------------------------------------------------------
// Three reels of twenty pictures, one line, every stop as likely as the next. js/casino-room.js draws the pictures
const SYMBOL = (en, de) => () => msg(en, de);
export const SYMBOLS = {
  edelweiss: SYMBOL('Edelweiss', 'Edelweiss'), bell: SYMBOL('Cowbell', 'Kuhglocke'), sledge: SYMBOL('Davos sledge', 'Davoser Schlitten'),
  fondue: SYMBOL('Fondue', 'Fondue'), ibex: SYMBOL('Ibex', 'Steinbock'), peak: SYMBOL('Tinzenhorn', 'Tinzenhorn')
};
export const REEL = ['edelweiss', 'bell', 'sledge', 'edelweiss', 'fondue', 'bell', 'edelweiss', 'sledge', 'edelweiss', 'bell', 'fondue', 'sledge', 'edelweiss', 'bell', 'ibex', 'edelweiss', 'fondue', 'sledge', 'bell', 'peak'];
/** Three of a kind pay this many times the stake; two edelweiss anywhere on the line pay `PAIR` times */
export const TRIPLE = { peak: 500, ibex: 150, fondue: 25, sledge: 15, bell: 9, edelweiss: 5 };
export const PAIR = 2;
export const SLOT_STAKES = [5, 10, 25, 50, 100];
/** How many times the stake three stops pay */
export function linePays(stops) {
  const [a, b, c] = stops.map((i) => REEL[i]);
  if (a === b && b === c) return TRIPLE[a];
  return [a, b, c].filter((x) => x === 'edelweiss').length === 2 ? PAIR : 0;
}
export const spinReels = (rand) => [0, 1, 2].map(() => drawInt(REEL.length, rand));
/** The part of the stakes that comes back in the long run, counted over every stop there is */
export function slotReturn() {
  const n = REEL.length;
  let sum = 0;
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) for (let c = 0; c < n; c++) sum += linePays([a, b, c]);
  return sum / n ** 3;
}
/** A round at the machine, booked before the reels turn, like playRoulette(); null: not enough money */
export function playSlot(stake, bank, rand) {
  if (!SLOT_STAKES.includes(stake) || !bank.take(stake)) return null;
  const stops = spinReels(rand), times = linePays(stops), paid = times * stake;
  bank.give(paid);
  return { stops, times, staked: stake, paid };
}

// --- The words -------------------------------------------------------------------------------------------------------------------------------
export const doorText = () => msg('Into the Casino Davos', 'Ins Casino Davos');
export const enterText = () => msg('Go in', 'Rein');
export const openText = (total) => msg('From 18 · open until {time}', 'Ab 18 · offen bis {time}', { time: formatClock(closesAt(total)) });
export const closedText = () => msg('Closed · opens at {time}', 'Zu · öffnet um {time}', { time: formatClock(CASINO.hours[0]) });
export const leaveText = () => msg('Go outside', 'Raus');
export const backText = () => msg('Back', 'Zurück');
export const welcomeText = () => msg('Good evening', 'Guten Abend');
export const chooseText = () => msg('Where would you like to play?', 'Wo möchtest du spielen?');
export const playMoneyText = () => msg('All play money', 'Alles Spielgeld');
export const tableText = (id) => ({ roulette: msg('Roulette', 'Roulette'), blackjack: msg('Blackjack', 'Blackjack'), slots: msg('Slot machine', 'Automat') })[id];
/** The odds as they stand at each table */
export const oddsText = (id) => ({
  roulette: msg('One zero, the house keeps 2.7 %', 'Eine Null, die Bank behält 2,7 %'),
  blackjack: msg('Black Jack pays 3 to 2, the dealer stands on 17', 'Black Jack zahlt 3 zu 2, die Bank bleibt bei 17 stehen'),
  slots: msg('Pays back 94 % in the long run', 'Zahlt auf Dauer 94 % zurück')
})[id];
export const purseText = () => msg('Money', 'Geld');
export const stakeText = () => msg('Stake', 'Einsatz');
export const lastWinText = () => msg('Last win', 'Letzter Gewinn');
export const tonightText = () => msg('Tonight', 'Heute Abend');
/** "+Fr. 40", "−Fr. 40", "Fr. 0" */
export const signedFrancs = (n) => (n > 0 ? `+${francsText(n)}` : n < 0 ? `−${francsText(-n)}` : francsText(0));
export const spinText = () => msg('Spin', 'Drehen');
export const dealText = () => msg('Deal', 'Geben');
export const undoText = () => msg('Undo', 'Zurück\u00adnehmen');
export const clearText = () => msg('Clear', 'Abräumen');
export const repeatText = () => msg('Same again', 'Wie vorher');
export const actionText = (what, francs = 0) => ({
  hit: msg('Card', 'Karte'), stand: msg('Stand', 'Rest'), double: msg('Double', 'Doppeln'), split: msg('Split', 'Teilen'),
  insure: msg('Insure for {fr}', 'Versichern für {fr}', { fr: francsText(francs) })
})[what];
export const chipText = (n) => msg('Chip {fr}', 'Jeton {fr}', { fr: francsText(n) });
export const fieldText = (id, francs) => (francs ? msg('{name|t}, {fr} on it', '{name|t}, {fr} gesetzt', { name: FIELDS[id].name(), fr: francsText(francs) }) : FIELDS[id].name());
export const poorText = () => msg('You do not have that much on you', 'So viel hast du nicht dabei');
export const brokeText = () => msg('Your money does not reach for a stake. Watching is free.', 'Dein Geld reicht für keinen Einsatz. Zuschauen kostet nichts.');
export const limitText = () => msg('{fr} is the limit for a round', 'Höchstens {fr} pro Runde', { fr: francsText(LIMIT.max) });
export const layText = () => msg('Choose a chip and lay it on a field', 'Jeton wählen und auf ein Feld legen');
export const noMoreText = () => msg('No more bets', 'Nichts geht mehr');
const COLOURS = { red: ['red', 'rot'], black: ['black', 'schwarz'], green: ['zero', 'Zero'] };
export const numberText = (n) => (n === 0 ? msg('Zero', 'Zero') : msg('{n}, {c}', '{n}, {cd}', { n, c: COLOURS[colourOf(n)][0], cd: COLOURS[colourOf(n)][1] }));
/** What came of a round: nothing, the stake back, or a win above it */
export function roundText({ staked, paid }) {
  if (paid > staked) return msg('You win {fr}', 'Du gewinnst {fr}', { fr: francsText(paid - staked) });
  if (paid === staked) return msg('Your stake comes back', 'Dein Einsatz kommt zurück');
  if (paid > 0) return msg('{back} of {fr} comes back', '{back} von {fr} kommen zurück', { back: francsText(paid), fr: francsText(staked) });
  return msg('No win', 'Kein Gewinn');
}
export const outcomeText = (o) => ({ bust: msg('Bust', 'Überkauft'), lost: msg('Lost', 'Verloren'), push: msg('Stand-off', 'Unentschieden'), won: msg('Won', 'Gewonnen'), natural: msg('Black Jack', 'Black Jack') })[o];
export const dealerText = () => msg('Dealer', 'Bank');
export const youText = () => msg('You', 'Du');
export const shuffledText = () => msg('The cards are shuffled', 'Die Karten sind frisch gemischt');
export const paytableText = () => msg('What it pays', 'Was es gibt');
export const pairText = () => msg('Two edelweiss', 'Zwei Edelweiss');
export const timesText = (n) => msg('{n} times', '{n}-fach', { n });
export const lastRoundText = () => msg('We are closing', 'Wir schliessen');
export const closingText = (total) => msg('The house closes at {time}', 'Das Haus schliesst um {time}', { time: formatClock(closesAt(total)) });
export const nightText = () => msg('Good night', 'Gute Nacht');
/** On the way out: how the evening went; one quiet sentence after an expensive one, nothing if one has not played */
export function farewellText(evening, francs) {
  if (!evening.rounds) return null;
  if (lostMuch(evening.net, francs)) return msg('{fr} gone tonight. That is enough for today.', '{fr} sind weg. Für heute ist genug.', { fr: francsText(-evening.net) });
  return msg('Tonight: {fr}', 'Heute Abend: {fr}', { fr: signedFrancs(evening.net) });
}
