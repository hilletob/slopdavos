import { msg } from './messages.js';
import { KEYS } from './storage-keys.js';

// js/economy.js
// The player's money: what a mission pays and the wallet it goes into. No three.js and no DOM in here
// (tests/economy.test.mjs drives it with an in-memory storage).
//
// Money is a layer over the open world, never a lock: nothing in the valley costs anything to walk to, drive or start,
// and a mission can be played as often as ever for its medal. What it pays is on top.
//
// What a mission pays (PAY): its kind and the francs a gold run is worth. A wage for work, prize money for a
// competition, proceeds for what the player brings back and sells; null for what is done for its own sake (a hike, a
// slide, the march against the WEF), which earns points as ever and no money. A worse medal pays a share (MEDAL_SHARE),
// rounded to 5 francs.
//
// The standing income (SALARY_SHARE): a mission completed once is a job held, a sponsor won, a customer who comes
// back. For good it brings a share of what its best run is worth in every game hour the player is about in the valley
// (salaryFor; js/homebase.js counts the hours played and pays it out with the rents). A better medal raises it.
//
// One pay per mission and game day (js/game-clock.js `day`): the best run of the day counts, so a better run later the
// same day pays the difference, the same or a worse one nothing. The next game day pays again.
//
// The wallet, in localStorage under WALLET_KEY, versioned:
//   { v: 1, francs, earned (all that ever came in), paid: { [mission id]: [day, francs] } (today's pays only) }
// It travels with the world in the cloud save (js/storage-keys.js: 'world.wallet'; the newer world wins as a whole):
// money is spent as well as earned, so two wallets cannot be merged the way medals can.

export const WALLET_KEY = KEYS.wallet;
export const WALLET_VERSION = 1;
export const MEDAL_SHARE = { gold: 1, silver: 0.7, bronze: 0.45, none: 0.25 };
export const PAY_KINDS = ['wage', 'prize', 'sale'];

const wage = (gold) => ({ kind: 'wage', gold });
const prize = (gold) => ({ kind: 'prize', gold });
const sale = (gold) => ({ kind: 'sale', gold });

/** What each mission pays for a gold run; null: nothing (every mission of js/missions-data.js stands here,
 *  tests/economy.test.mjs) */
export const PAY = {
  // --- work: the mountain, the rescue, the police
  'dischma-loipe': wage(320),
  'rega-rettung': wage(420),
  'rega-lawine': wage(480),
  'sos-jakobshorn': wage(400),
  'lawinen-sprengen': wage(300),
  'lawinen-heli': wage(520),
  'toeff-unfall': wage(480),
  'toeff-unfall-polizei': wage(380),
  'polizei-verfolgung': wage(300),
  'polizei-spuerhund': wage(280),
  'ambulanz-spital': wage(450),
  'ambulanz-herzalarm': wage(380),
  'ambulanz-triage': wage(400),
  'feuerwehr-drehleiter': wage(320),
  'feuerwehr-oelsperre': wage(300),
  'feuerwehr-heustock': wage(460),
  'radar-talstrasse': wage(320),
  'schneeprofil-slf': wage(280),
  'tbar-attendant': wage(160),
  'parking-marshal': wage(170),
  'gondola-tetris': wage(160),
  'parsenn-maschinist': wage(300),
  'rhb-driver': wage(360),
  'jetpack-schatzalp': wage(500),
  'wef-escort': wage(600),
  // --- work: the town's services
  'snow-shovel': wage(140),
  'snow-blower': wage(220),
  'snow-haul': wage(300),
  'wolfgang-plough': wage(360),
  'lawn-mowing': wage(200),
  'garbage-run': wage(240),
  'bio-round': wage(230),
  'post-boxes': wage(260),
  'pharmacy-cargo-bike': wage(200),
  'derby-crane': wage(340),
  'snowfarm-loipe': wage(300),
  'seehofseeli-ice': wage(240),
  'eisstadion-zamboni': wage(280),
  'spengler-festzelt': wage(260),
  'wef-heliport': wage(320),
  'waterslide-contest': wage(240),
  'drohnenshow': wage(260),
  'sertig-schwinget': prize(240),
  'cast-spital': wage(260),
  'sehtest-meerkaemper': wage(260),
  'wax-hofmaenner': wage(180),
  // --- work: hotels, bars and kitchens
  'victoria-hotel': wage(260),
  'beer-delivery': wage(300),
  'gipfeli-weber': wage(180),
  'raclette-kaech': wage(200),
  'pizza-heaven': wage(220),
  'barista-kafi-klatsch': wage(180),
  'shots-ex-bar': wage(190),
  // --- competitions
  'ski-slalom': prize(250),
  'big-air': prize(250),
  'mtb-race': prize(250),
  'tour-de-suisse': prize(420),
  'davos-nordic': prize(300),
  'speed-skating': prize(200),
  'horn-sledge-rinerhorn': prize(200),
  golf: prize(200),
  'skate-bowl': prize(150),
  'headbang-box': prize(150),
  'hockey-penalty': prize(120),
  curling: prize(120),
  'tennis-hall': prize(120),
  'gigi-schaetzt': prize(100),
  'darts-bar': prize(80),
  'minigolf-waldhaus': prize(60),
  'ice-minigolf': prize(60),
  'nageln-tijuana': prize(60),
  // --- what the player brings back and sells
  'ibex-hunt': sale(350),
  'paint-kirchner': sale(300),
  'silberberg-mine': sale(220),
  'mushroom-hunt': sale(90),
  'snowshoe-junkerboden': sale(120), // (the photographs of the hare)
  // --- for its own sake: points as ever, no money
  'alpine-roses': null, // (wild plants for sale would need the canton's permit)
  'anti-wef-demo': null,
  'apres-bolgenschanze': null,
  'choerbschhorn-splitboard': null,
  'pischahorn-skitour': null,
  'flaemmli-rot-liechtli': null,
  'fondue-night-schatzalp': null,
  joeriseen: null,
  'paraglider-rinerhorn': null,
  'pfadi-spatz': null,
  'quad-heldstab': null,
  'samd-dach': null,
  'schwarzhorn-sunrise': null,
  'seehofseeli-hockey': null,
  'seilpark-faerich': null,
  'silberberg-tour': null,
  'snow-chains-clavadel': null,
  'sommerrodelbahn-schatzalp': null,
  'squirrel-trail': null,
  'summer-tyres-flueela': null,
  'waterslide-race': null
};

/** What the mission pays: { kind, gold }, or null for nothing (also a mission the table does not know) */
export const payOf = (def) => PAY[def?.id] ?? null;

const round5 = (n) => Math.max(5, Math.round(n / 5) * 5);

/** The francs a run with `medal` ('gold' | 'silver' | 'bronze' | null) is worth; 0 for a mission that pays nothing */
export function payFor(def, medal) {
  const pay = payOf(def);
  if (!pay) return 0;
  return round5(pay.gold * (MEDAL_SHARE[medal] ?? MEDAL_SHARE.none));
}

/** The share of a run's worth a completed mission brings in every game hour played from then on */
export const SALARY_SHARE = 0.04;

/** The francs a game hour a mission completed with `medal` (its best; null: none) brings in for good; 0 if it pays nothing */
export function salaryFor(def, medal) {
  const pay = payFor(def, medal);
  return pay ? Math.max(1, Math.round(pay * SALARY_SHARE)) : 0;
}

/** The player's standing income a game hour: over `missions`, with `entryOf(id)` the progress entry of a completed one
 *  ({ medal }, js/missions-progress.js) or null */
export function salaryPerHour(missions, entryOf) {
  let sum = 0;
  for (const def of missions) {
    const entry = entryOf(def.id);
    if (entry) sum += salaryFor(def, entry.medal ?? null);
  }
  return sum;
}

export const emptyWallet = () => ({ v: WALLET_VERSION, francs: 0, earned: 0, paid: {} });

const whole = (n) => (Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0);
const PAID_KEY = /^[a-z][a-z0-9-]{0,47}$/;

/** A wallet in the shape above, tidied (another version, garbage: an empty one) */
export function cleanWallet(raw) {
  const wallet = emptyWallet();
  if (!raw || typeof raw !== 'object' || raw.v !== WALLET_VERSION) return wallet;
  wallet.francs = whole(raw.francs);
  wallet.earned = Math.max(whole(raw.earned), wallet.francs);
  if (raw.paid && typeof raw.paid === 'object' && !Array.isArray(raw.paid)) {
    for (const [id, p] of Object.entries(raw.paid)) {
      if (PAID_KEY.test(id) && Array.isArray(p) && Number.isInteger(p[0]) && whole(p[1]) > 0) wallet.paid[id] = [p[0], whole(p[1])];
    }
  }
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
 * A completed run of `def` with `medal` on game day `day`: the new wallet (the old one is left as it was) and what came in:
 * { wallet, pay } with pay null for a mission that pays nothing, else
 * { kind, medal, run (what this run is worth), francs (what came in now), before (paid earlier today), total (the wallet after) }
 */
export function creditRun(wallet, def, medal, day) {
  const kind = payOf(def)?.kind ?? null;
  if (!kind) return { wallet, pay: null };
  const run = payFor(def, medal);
  const today = wallet.paid[def.id];
  const before = today && today[0] === day ? today[1] : 0;
  const francs = Math.max(0, run - before);
  // (only today's pays are kept: an older day's no longer holds anything back)
  const paid = {};
  for (const [id, p] of Object.entries(wallet.paid)) if (p[0] === day) paid[id] = p;
  paid[def.id] = [day, before + francs];
  const next = { v: WALLET_VERSION, francs: wallet.francs + francs, earned: wallet.earned + francs, paid };
  return { wallet: next, pay: { kind, medal: medal ?? null, run, francs, before, total: next.francs } };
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
    /** What `def` has paid on game day `day` so far */
    paidToday(def, day) { const p = wallet.paid[def.id]; return p && p[0] === day ? p[1] : 0; },
    /** A completed run: its pay (see creditRun), null for a mission that pays nothing */
    credit(def, medal, day) {
      const { wallet: next, pay } = creditRun(wallet, def, medal, day);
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

const KIND_WORDS = { wage: ['Wage', 'Lohn'], prize: ['Prize money', 'Preisgeld'], sale: ['Proceeds', 'Erlös'] };
export const payKindText = (kind) => msg(KIND_WORDS[kind][0], KIND_WORDS[kind][1]);

/** What a mission can pay, for its briefing and its row in the list: "Wage up to Fr. 240"; null when it pays nothing */
export function upToPayText(def) {
  const pay = payOf(def);
  if (!pay) return null;
  return msg('{kind} up to {fr}', '{kind|t} bis {fr}', { kind: payKindText(pay.kind), fr: francsText(pay.gold) });
}

/** The briefing's line on the standing income: what the mission brings in already, or can */
export function salaryLineText(def, entry) {
  if (!payOf(def)) return null;
  if (entry) return msg('Regular income: {fr} a game hour', 'Regelmässiges Einkommen: {fr} pro Spielstunde', { fr: francsText(salaryFor(def, entry.medal ?? null)) });
  return msg('Once completed: up to {fr} a game hour, for good', 'Einmal absolviert: bis {fr} pro Spielstunde, dauerhaft', { fr: francsText(salaryFor(def, 'gold')) });
}
/** The end panel's line: the standing income this run has brought (`before` 0: the first) or raised; null: as it was */
export function salaryNoteText(now, before) {
  if (!now || now <= before) return null;
  if (!before) return msg('New regular income: {fr} a game hour, for good', 'Neues regelmässiges Einkommen: {fr} pro Spielstunde, dauerhaft', { fr: francsText(now) });
  return msg('Regular income raised to {fr} a game hour (was {old})', 'Regelmässiges Einkommen erhöht auf {fr} pro Spielstunde (vorher {old})', { fr: francsText(now), old: francsText(before) });
}
/** The missions' list, beside the wallet: "+Fr. 86 a game hour" */
export const incomeRateText = (francs) => msg('+{fr} a game hour', '+{fr} pro Spielstunde', { fr: francsText(francs) });

/** The briefing's line when today's pay is already in: "Paid today: Fr. 110 · a better run pays the difference" */
export const paidTodayText = (francs) => msg('Paid today: {fr} · a better run pays the difference', 'Heute bezahlt: {fr} · ein besserer Lauf bringt die Differenz', { fr: francsText(francs) });

/** The end panel's line under the pay's kind: why this much came in */
export function payNoteText(pay) {
  if (!pay.francs) return msg('Already paid today ({fr}) · paid again tomorrow', 'Heute schon bezahlt ({fr}) · morgen gibt es wieder Geld', { fr: francsText(pay.before) });
  if (pay.before) return msg('Better than earlier today: the difference to {fr}', 'Besser als vorhin: die Differenz zu {fr}', { fr: francsText(pay.before) });
  if (pay.medal === 'gold') return msg('Gold: the full amount', 'Gold: der volle Betrag');
  const pct = Math.round(100 * (MEDAL_SHARE[pay.medal] ?? MEDAL_SHARE.none));
  if (pay.medal === 'silver') return msg('Silver: {pct} % of the full amount', 'Silber: {pct} % des vollen Betrags', { pct });
  if (pay.medal === 'bronze') return msg('Bronze: {pct} % of the full amount', 'Bronze: {pct} % des vollen Betrags', { pct });
  return msg('No medal: {pct} % of the full amount', 'Ohne Medaille: {pct} % des vollen Betrags', { pct });
}
