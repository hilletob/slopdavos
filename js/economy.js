import { msg } from './messages.js';
import { KEYS } from './storage-keys.js';
import { entryShare } from './missions-progress.js';

// js/economy.js
// The player's money: what a mission pays and the wallet it goes into. No three.js and no DOM in here
// (tests/economy.test.mjs drives it with an in-memory storage).
//
// Money is a layer over the open world, never a lock: nothing in the valley costs anything to walk to, drive or start,
// and a mission can be played as often as ever, for its leaderboard or for fun.
//
// Three sorts of mission (PAY, sortOf):
//   'job'   work that has to be done every day (the Loipe, the beer, the post). Doing it once gets the player the job: the
//           day's wage comes in at once, and from then on every game day (salaryFor; js/homebase.js pays it out).
//   'once'  a one-off: a contract, a competition's prize, something found and sold. It pays far more, but only once.
//   'fun'   done for its own sake (a night out, a hike, a game of darts): no money at all.
//
// How well it was done decides how much: a run's share of the full amount (js/missions-progress.js runShare), rounded to
// 5 francs. The best run counts, for good: a better one later pays the difference, and raises a job's wage. What a mission
// has paid already follows from its entry in the progress, so nothing about it is kept here.
//
// The wallet, in localStorage under WALLET_KEY, versioned: { v: 1, francs, earned (all that ever came in) }
// It travels with the world in the cloud save (js/storage-keys.js: 'world.wallet'; the newer world wins as a whole):
// money is spent as well as earned, so two wallets cannot be merged the way the best runs can.

export const WALLET_KEY = KEYS.wallet;
export const WALLET_VERSION = 1;
export const SORTS = ['job', 'once', 'fun'];
export const PAY_KINDS = ['wage', 'fee', 'prize', 'sale'];

const job = (full) => ({ sort: 'job', kind: 'wage', full });
const fee = (full) => ({ sort: 'once', kind: 'fee', full });
const prize = (full) => ({ sort: 'once', kind: 'prize', full });
const sale = (full) => ({ sort: 'once', kind: 'sale', full });

/** What each mission pays for a run without fault: a job by the game day, the others once; null: nothing (every mission of
 *  js/missions-data.js stands here, tests/economy.test.mjs) */
export const PAY = {
  // --- jobs: the mountain and the emergency services' everyday duty
  'dischma-loipe': job(320),
  'rega-rettung': job(420),
  'sos-jakobshorn': job(400),
  'lawinen-sprengen': job(300),
  'ambulanz-spital': job(450),
  'radar-talstrasse': job(320),
  'schneeprofil-slf': job(280),
  'tbar-attendant': job(160),
  'parking-marshal': job(170),
  'gondola-tetris': job(160),
  'parsenn-maschinist': job(300),
  'rhb-driver': job(360),
  'rhb-line': job(560),
  // --- jobs: the town's services
  'snow-shovel': job(140),
  'snow-blower': job(220),
  'snow-haul': job(300),
  'wolfgang-plough': job(360),
  'lawn-mowing': job(200),
  'garbage-run': job(240),
  'bio-round': job(230),
  'post-boxes': job(260),
  'pharmacy-cargo-bike': job(200),
  'derby-crane': job(340),
  'seehofseeli-ice': job(240),
  'eisstadion-zamboni': job(280),
  'cast-spital': job(260),
  'sehtest-meerkaemper': job(260),
  'wax-hofmaenner': job(180),
  // --- jobs: hotels, bars and kitchens
  'victoria-hotel': job(260),
  'beer-delivery': job(300),
  'gipfeli-weber': job(180),
  'raclette-kaech': job(200),
  'pizza-heaven': job(220),
  'barista-kafi-klatsch': job(180),
  'shots-ex-bar': job(190),
  // --- one-off contracts: the big call-outs and the events
  'rega-lawine': fee(3600),
  'lawinen-heli': fee(3800),
  'toeff-unfall': fee(3200),
  'toeff-unfall-polizei': fee(2400),
  'polizei-verfolgung': fee(2600),
  'polizei-spuerhund': fee(2200),
  'ambulanz-herzalarm': fee(3000),
  'ambulanz-triage': fee(3000),
  'feuerwehr-drehleiter': fee(3000),
  'feuerwehr-oelsperre': fee(2400),
  'feuerwehr-heustock': fee(3400),
  drohnenshow: fee(4000),
  'jetpack-schatzalp': fee(4500),
  'wef-escort': fee(4000),
  'wef-heliport': fee(3000),
  'wef-shuttle': fee(4200),
  drohnenabwehr: fee(2600),
  'spengler-festzelt': fee(2000),
  'snowfarm-loipe': fee(2600),
  // --- one-off: prize money
  'tour-de-suisse': prize(5000),
  'davos-nordic': prize(3000),
  'ski-slalom': prize(2500),
  'big-air': prize(2500),
  slopestyle: prize(2800),
  'wake-weeks': prize(1500),
  'mtb-race': prize(2500),
  'speed-skating': prize(2000),
  'horn-sledge-rinerhorn': prize(1800),
  'hockey-penalty': prize(1800),
  golf: prize(1800),
  'sertig-schwinget': prize(1500),
  'waterslide-contest': prize(1200),
  curling: prize(1200),
  'tennis-hall': prize(1000),
  // --- one-off: what the player brings back and sells
  'paint-kirchner': sale(3000),
  'ibex-hunt': sale(1800),
  'silberberg-mine': sale(2200),
  'snowshoe-junkerboden': sale(1200), // (the photographs of the hare)
  'mushroom-hunt': sale(600),
  // --- for fun: no money
  'alpine-roses': null, // (wild plants for sale would need the canton's permit)
  'anti-wef-demo': null,
  'apres-bolgenschanze': null,
  'choerbschhorn-splitboard': null,
  'darts-bar': null,
  'flaemmli-rot-liechtli': null,
  'fondue-night-schatzalp': null,
  'gigi-schaetzt': null,
  'headbang-box': null,
  'ice-minigolf': null,
  joeriseen: null,
  'minigolf-waldhaus': null,
  'nageln-tijuana': null,
  'paraglider-rinerhorn': null,
  'pfadi-spatz': null,
  'pischahorn-skitour': null,
  'quad-heldstab': null,
  'samd-dach': null,
  'schwarzhorn-sunrise': null,
  'seehofseeli-hockey': null,
  'seilpark-faerich': null,
  'silberberg-tour': null,
  'skate-bowl': null,
  'snow-chains-clavadel': null,
  'sommerrodelbahn-schatzalp': null,
  'squirrel-trail': null,
  'summer-tyres-flueela': null,
  'waterslide-race': null
};

/** What the mission pays: { sort, kind, full }, or null for nothing (also a mission the table does not know) */
export const payOf = (def) => PAY[def?.id] ?? null;
/** 'job' | 'once' | 'fun' */
export const sortOf = (def) => payOf(def)?.sort ?? 'fun';

const round5 = (n) => Math.max(5, Math.round(n / 5) * 5);

/** The francs a run with this share of the full amount is worth (a job: a day); 0 for a mission that pays nothing */
export function payFor(def, share) {
  const pay = payOf(def);
  return pay ? round5(pay.full * share) : 0;
}

/** What the mission has paid in all with the progress entry `entry` (null: not completed), its best run's worth */
export const worthOf = (def, entry) => (entry ? payFor(def, entryShare(def, entry)) : 0);

/** The francs a job brings in every game day once it is held; 0 for anything else */
export const salaryFor = (def, entry) => (sortOf(def) === 'job' ? worthOf(def, entry) : 0);

/** The player's income a game day over `missions`, with `entryOf(id)` the progress entry or null: { francs, jobs } */
export function dailyIncome(missions, entryOf) {
  let francs = 0, jobs = 0;
  for (const def of missions) {
    const wage = salaryFor(def, entryOf(def.id));
    if (wage) { francs += wage; jobs++; }
  }
  return { francs, jobs };
}

export const emptyWallet = () => ({ v: WALLET_VERSION, francs: 0, earned: 0 });

const whole = (n) => (Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0);

/** A wallet in the shape above, tidied (another version, garbage: an empty one) */
export function cleanWallet(raw) {
  const wallet = emptyWallet();
  if (!raw || typeof raw !== 'object' || raw.v !== WALLET_VERSION) return wallet;
  wallet.francs = whole(raw.francs);
  wallet.earned = Math.max(whole(raw.earned), wallet.francs);
  return wallet;
}

export function readWallet(storage) {
  let raw = null;
  try { raw = JSON.parse(storage?.getItem(WALLET_KEY) || 'null'); } catch { raw = null; }
  return cleanWallet(raw);
}

export function saveWallet(storage, wallet) {
  try { storage?.setItem(WALLET_KEY, JSON.stringify(wallet)); return true; } catch { return false; }
}

/**
 * A completed run of `def`, with its progress entry `before` the run (null: the first) and `after` it, and the run's own
 * `share`: the new wallet (the old one is left as it was) and what came in: { wallet, pay }, pay null for a mission that pays
 * nothing, else { sort, kind, share, francs (what came in now), worth (what the best run is worth: a job's wage a day),
 * before (that before this run, 0: the first), total (the wallet after) }
 */
export function creditRun(wallet, def, before, after, share) {
  const pay = payOf(def);
  if (!pay) return { wallet, pay: null };
  const was = worthOf(def, before), worth = worthOf(def, after), francs = Math.max(0, worth - was);
  const next = { ...wallet, francs: wallet.francs + francs, earned: wallet.earned + francs };
  return { wallet: next, pay: { sort: pay.sort, kind: pay.kind, share, francs, worth, before: was, total: next.francs } };
}

/** `amount` francs spent: { wallet, ok } (not enough: the wallet as it was, ok false) */
export function spend(wallet, amount) {
  const n = whole(amount);
  if (n > wallet.francs) return { wallet, ok: false };
  return { wallet: { ...wallet, francs: wallet.francs - n }, ok: true };
}

/** The wallet kept in `storage`, with listeners (the HUD's francs, the missions' list) */
export function createWalletStore(storage) {
  let wallet = readWallet(storage);
  const listeners = new Set();
  const changed = (pay = null, def = null) => {
    saveWallet(storage, wallet);
    for (const fn of listeners) fn(wallet, pay, def);
  };
  return {
    get wallet() { return wallet; },
    get francs() { return wallet.francs; },
    get earned() { return wallet.earned; },
    /** A completed run: its pay (see creditRun), null for a mission that pays nothing */
    credit(def, before, after, share) {
      const { wallet: next, pay } = creditRun(wallet, def, before, after, share);
      if (!pay) return null;
      wallet = next;
      changed(pay, def);
      return pay;
    },
    /** `amount` francs come in from outside the missions (a taxi fare, a find: js/side-income.js) */
    earn(amount) {
      const n = whole(amount);
      if (!n) return 0;
      wallet = { ...wallet, francs: wallet.francs + n, earned: wallet.earned + n };
      changed();
      return n;
    },
    /** `amount` francs come back from a table in the casino (js/casino.js createBank): into the wallet, but into `earned`, a
     *  public leaderboard, only what goes beyond everything ever earned: a stake going round and round is no income */
    cashIn(amount) {
      const n = whole(amount);
      if (!n) return 0;
      wallet = { ...wallet, francs: wallet.francs + n, earned: Math.max(wallet.earned, wallet.francs + n) };
      changed();
      return n;
    },
    /** Pays `amount` out of the wallet; false when it does not hold that much */
    spend(amount) {
      const { wallet: next, ok } = spend(wallet, amount);
      if (!ok) return false;
      wallet = next;
      changed();
      return true;
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  };
}

// --- The words of the money in the missions' dialogs and the HUD (with their German, js/messages.js)

/** "1’240": the thousands the Swiss way */
export const francsNumber = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '’');
/** "Fr. 1’240", in both languages */
export const francsText = (n) => `Fr. ${francsNumber(n)}`;

const KIND_WORDS = { wage: ['Daily wage', 'Tageslohn'], fee: ['Fee', 'Honorar'], prize: ['Prize money', 'Preisgeld'], sale: ['Proceeds', 'Erlös'] };
export const payKindText = (kind) => msg(KIND_WORDS[kind][0], KIND_WORDS[kind][1]);

const SORT_WORDS = { job: ['Job', 'Job'], once: ['One-off', 'Einmalig'], fun: ['For fun', 'Zum Spass'] };
/** The sort as a mission's tag in the list, and what it means (the list's filter) */
export const sortText = (sort) => msg(SORT_WORDS[sort][0], SORT_WORDS[sort][1]);
const FILTER_WORDS = {
  job: ['Do it once and the wage comes in every day.', 'Einmal erledigt, kommt der Lohn jeden Tag.'],
  once: ['Pays more, but only once.', 'Zahlt mehr, aber nur einmal.'],
  fun: ['No money, just fun.', 'Kein Geld, nur Spass.']
};
export const sortHintText = (sort) => msg(FILTER_WORDS[sort][0], FILTER_WORDS[sort][1]);

/** "Fr. 320 a day" */
export const perDayText = (francs) => msg('{fr} a day', '{fr} pro Tag', { fr: francsText(francs) });

/** What a mission pays, in its row in the list and at its pin: open, what it can ("up to Fr. 320 a day"); completed, what it
 *  brings in or has paid; null when it pays nothing */
export function payLineText(def, entry = null) {
  const pay = payOf(def);
  if (!pay) return null;
  if (pay.sort === 'job') {
    return entry ? msg('Wage {fr} a day', 'Lohn {fr} pro Tag', { fr: francsText(worthOf(def, entry)) })
      : msg('Up to {fr} a day', 'Bis {fr} pro Tag', { fr: francsText(pay.full) });
  }
  const kind = payKindText(pay.kind);
  return entry ? msg('{kind|t} {fr} received', '{kind|t} {fr} erhalten', { kind, fr: francsText(worthOf(def, entry)) })
    : msg('{kind|t} up to {fr}, once', '{kind|t} bis {fr}, einmalig', { kind, fr: francsText(pay.full) });
}

/** The briefing's second line on the money, once completed: a better run pays more; null: it already pays in full */
export function betterRunText(def, entry) {
  const pay = payOf(def);
  if (!pay || !entry || worthOf(def, entry) >= pay.full) return null;
  return pay.sort === 'job' ? msg('Do it better and the wage rises, up to {fr}', 'Machst du es besser, steigt der Lohn, bis {fr}', { fr: francsText(pay.full) })
    : msg('A better run pays the difference, up to {fr}', 'Ein besserer Lauf bringt die Differenz, bis {fr}', { fr: francsText(pay.full) });
}

/** The missions' list, beside the wallet: "+Fr. 860 a day" */
export const incomeRateText = (francs) => msg('+{fr} a day', '+{fr} pro Tag', { fr: francsText(francs) });

/** The end panel's line under the pay's kind: why this much came in, and what comes next */
export function payNoteText(pay) {
  const job = pay.sort === 'job', worth = francsText(pay.worth);
  if (!pay.francs) {
    return job ? msg('You have this job: {fr} a day', 'Den Job hast du schon: {fr} pro Tag', { fr: worth })
      : msg('Already paid: {fr}', 'Schon bezahlt: {fr}', { fr: worth });
  }
  if (pay.before) {
    return job ? msg('Raise: now {fr} a day', 'Lohnerhöhung: neu {fr} pro Tag', { fr: worth })
      : msg('Better than before: the difference to {fr}', 'Besser als vorher: die Differenz zu {fr}', { fr: francsText(pay.before) });
  }
  if (job) return msg('The job is yours: {fr} every day from now on', 'Du hast den Job: ab jetzt {fr} jeden Tag', { fr: worth });
  const pct = Math.round(100 * pay.share);
  return pct >= 100 ? msg('The full amount', 'Der volle Betrag') : msg('{pct} % of the full amount', '{pct} % des vollen Betrags', { pct });
}
