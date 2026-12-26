import { msg } from './messages.js';
import { KEYS } from './storage-keys.js';
import { dayOf, dayOfYear, MINUTES_PER_DAY } from './game-clock.js';
import { daysToEvent, eventOf, eventOn } from './calendar.js';
import { francsText } from './economy.js';

// js/homebase.js
// The player's homes: the room to rent and the flats for sale in the valley (BASES), what each costs, the cars that
// come with its parking bays, and what a bought one brings in when it is let during the WEF; and the household's
// book: the wages on payday, the rents in and out by the game hour. No three.js and no DOM in here
// (tests/homebase.test.mjs drives it); js/homebase-world.js puts it into the valley, js/gta-garage.js the cars.
//
// At the start there is a room to rent: moving in costs a first rent, then the rent goes off by the game hour
// (BASES[0].rent). The other homes are bought: the price goes out of the wallet (js/economy.js) once and the home is
// the player's for good; they cost what a good while of daily wages brings (js/economy.js salaryFor: a job once
// done pays every game day from then on). The dearer the place, the better the cars in its bays
// (GARAGE_MODELS: the traffic's bodies with a livelier drive, and two of their own). Like all money here it is a layer over the
// open world and no lock: nothing in the valley needs a home, and the cars of the road stay free to take.
//
// Beside the flats there are businesses for sale (`perDay`: the Strela-Alp, the Hotel Post, the Berghotel Schatzalp): they
// are open to guests all year, so they are not let; their takings come in with the wages on payday, and the player has a
// room there too. Up on the mountain no cars come with them.
//
// The WEF: two days in the middle of the game's winter (WEF: js/calendar.js). A bought home
// the player has put up for letting (a standing choice per home, made at its door) is full of tenants for those days:
// its cars are theirs, the player cannot sleep there, and the rent comes in by the game hour. The choice can be
// changed any time except taken back while the tenants are in. A rented room cannot be let on.
//
// The book (HomeStore.tick): only the time played counts, a frame's worth of the clock and not a jump, so that
// fast-forwarding, sleeping, or waiting in a mission whose clock stands still earns and costs nothing. Every full game
// hour played is settled: during the WEF the tenants' rent comes in; the rent of the room goes out. What the wallet cannot pay is
// owed and taken with the next hours; a whole game day's rent owed (NOTICE_HOURS) and the landlady gives notice: the room
// and its car are gone, the debt with them, and the room is to let again.
//
// Payday (HomeStore.payday): the wages of the jobs held and the businesses' takings come in when a new game day begins, asleep or fast-forwarded through
// midnight too. A full day's wage takes WORKDAY_HOURS game hours played since the last one, less pays its part: so nobody
// sleeps himself rich, and an evening's play is paid like a day's.
//
// Kept in localStorage under HOME_KEY, versioned, and with the world in the cloud save ('world.home'):
//   { v: 1, owned: { [base id]: { let: boolean } }, rented: { [base id]: true }, owed (rent unpaid, francs),
//     minutes (played towards the next full hour), rent (all the tenants' rent ever),
//     day (the game day of the last payday; null: none yet), worked (minutes played since, up to a full day's work),
//     salary (all wages and takings ever) }

export const HOME_KEY = KEYS.home;
export const HOME_VERSION = 1;

/** The WEF in the game's year (js/calendar.js): its first day (0-based), how many days, and the most game
 *  minutes one frame may count towards the rent (a jump of the clock is more) */
export const WEF = { day: eventOf('wef').day, days: eventOf('wef').days, step: 3 };
export const WEF_HOURS = WEF.days * 24;

export const isWefDay = (dayInYear) => dayInYear >= WEF.day && dayInYear < WEF.day + WEF.days;
/** Is the WEF on at the game time `total` (minutes, js/game-clock.js)? */
export const wefAt = (total) => eventOn('wef', total);
/** The RhB's halt at the Kongresszentrum and the Eisstadion: only during the WEF do trains call there */
export const WEF_STATION = 'Davos Kongress/Eisstadion';
export const stationOpen = (name, total) => name !== WEF_STATION || wefAt(total);
/** The days until the WEF's first day (0: it is on; 1: it begins at the coming midnight) */
export const daysToWef = (total) => daysToEvent('wef', total);
/** The game hours of the running WEF still to come (0 when none is on) */
export function wefHoursLeft(total) {
  if (!wefAt(total)) return 0;
  const end = (dayOf(total) - (dayOfYear(total) - WEF.day) + WEF.days) * MINUTES_PER_DAY;
  return Math.max(0, (end - total) / 60);
}

// --- The cars of the bays --------------------------------------------------------------------------------------------
// A body of the traffic, or one of the two that only the dear cars have (js/car-bodies.js CAR_SPECS: the low notchback
// 'sport', the fastback 'gt'), and what its drive has over the traffic's own (js/hijack.js
// driveFor: 41 m/s, acceleration 5.4, grip 10.5, cornering 11.5, brake 10); the name as the HUD shows it.
export const GARAGE_MODELS = {
  runabout: { bodyType: 'hatch', label: 'Runabout', de: 'Kleinwagen', tune: {} },
  estate: { bodyType: 'sedan', label: 'Saloon', de: 'Limousine', tune: { speed: 45, acceleration: 6 } },
  allroad: { bodyType: 'suv', label: 'Four-by-four', de: 'Geländewagen', tune: { speed: 47, acceleration: 6.4, grip: 12.5, cornering: 12.5, brake: 11 } },
  sport: { bodyType: 'sport', label: 'Sports saloon', de: 'Sportlimousine', tune: { speed: 58, acceleration: 8.2, powerSpeed: 24, brake: 13, grip: 13, cornering: 13.5 } },
  gt: { bodyType: 'gt', label: 'Gran Turismo', de: 'Gran Turismo', tune: { speed: 68, acceleration: 10, powerSpeed: 30, brake: 14.5, grip: 14, cornering: 14.5 } }
};
/** The model's top speed in km/h, for the door's list */
export const topSpeedKmh = (model) => Math.round(((GARAGE_MODELS[model]?.tune.speed ?? 41) * 3.6) / 5) * 5;

const car = (model, paint, x, z, heading) => ({ model, paint, x, z, heading });

/** The game hours played that earn a full day's wage */
export const WORKDAY_HOURS = 8;
const WORKDAY = WORKDAY_HOURS * 60;

/** The game hours of rent that may stay owed before the landlady gives notice */
export const NOTICE_HOURS = 24;

/**
 * The homes, the cheapest first: { id, name, de, place (street · part of town), door: { x, z, yaw (facing the house) },
 * cars: [{ model, paint: [r, g, b], x, z, heading }], heli: a helicopter on a pad near by { look (js/heli-shapes.js PAINTS), x, z, heading } } and either rent: { perHour (francs a game hour), moveIn (the
 * first rent, paid on moving in) } for the one to rent, or price (francs) and perHour (the WEF's rent a game hour) for
 * the homes for sale, price and perDay (the takings a game day) for the businesses.
 * The cars stand in real bays of the houses' own yards (the paint traced from the aerial photo, js/parking.js: bays
 * no parked car of the town stands in; in Davos Dorf both stand off the corner of the station's platform, which reaches
 * into the second bay); the door is the spot before the nearest house wall.
 */
export const BASES = [
  {
    id: 'frauenkirch', name: 'Room in Frauenkirch', de: 'Zimmer in Frauenkirch', place: 'Landwasserstrasse · Frauenkirch',
    rent: { perHour: 6, moveIn: 150 }, door: { x: -2098.6, z: 3076.2, yaw: 2.88 },
    cars: [car('runabout', [0.33, 0.42, 0.3], -2101.56, 3079.95, 1.587)]
  },
  {
    id: 'talstrasse', name: 'Studio on the Talstrasse', de: 'Studio an der Talstrasse', place: 'Talstrasse · Davos Platz',
    price: 45000, perHour: 110, door: { x: -474.9, z: 290.3, yaw: 2.618 },
    cars: [car('estate', [0.5, 0.52, 0.55], -480.98, 301.31, 0.987)]
  },
  {
    id: 'monstein', name: 'Farmhouse in Monstein', de: 'Bauernhaus in Monstein', place: 'Hauptstrasse · Monstein',
    price: 80000, perHour: 200, door: { x: -4094, z: 9481.1, yaw: 2.339 },
    cars: [car('allroad', [0.16, 0.2, 0.1], -4120.32, 9474.52, 2.567)]
  },
  {
    id: 'dorf', name: 'Flat in Davos Dorf', de: 'Wohnung in Davos Dorf', place: 'Mühlestrasse · Davos Dorf',
    price: 135000, perHour: 340, door: { x: 858.4, z: -1519.5, yaw: 3.578 },
    cars: [car('allroad', [0.07, 0.16, 0.12], 859.65, -1515.73, 2.295), car('runabout', [0.72, 0.1, 0.08], 861.2, -1513.99, 2.425)]
  },
  {
    id: 'strelaalp', name: 'Restaurant Strela-Alp', de: 'Restaurant Strela-Alp', place: 'Strelaalpstrasse · Schatzalp',
    price: 210000, perDay: 1400, door: { x: -918.4, z: -920.2, yaw: 3.017 }, cars: []
  },
  {
    id: 'matta', name: 'Flat by the Jakobshornbahn', de: 'Wohnung bei der Jakobshornbahn', place: 'Mattastrasse · Davos Platz',
    price: 360000, perHour: 900, door: { x: -282.7, z: 217.6, yaw: 6.109 },
    cars: [car('sport', [0.03, 0.05, 0.18], -285.48, 198.13, 2.75), car('allroad', [0.62, 0.64, 0.66], -283.16, 199.09, 2.75)]
  },
  {
    id: 'hotelpost', name: 'Hotel Post in Frauenkirch', de: 'Hotel Post in Frauenkirch', place: 'Landwasserstrasse · Frauenkirch',
    price: 480000, perDay: 3200, door: { x: -2114.5, z: 3072.5, yaw: 4.761 },
    cars: [car('allroad', [0.05, 0.12, 0.3], -2116.25, 3091.11, 1.559)]
  },
  {
    id: 'lydia', name: 'Villa Lydia', de: 'Villa Lydia', place: 'Landwasserstrasse · Davos Platz',
    price: 620000, perHour: 1550, door: { x: -1403.9, z: 1402.2, yaw: 2.307 },
    cars: [car('sport', [0.35, 0.36, 0.38], -1397.46, 1421.3, -1.892), car('allroad', [0.04, 0.09, 0.07], -1398.33, 1423.91, -1.892)],
    heli: { look: 'green', x: -1355, z: 1438, heading: 0.6 }
  },
  {
    id: 'kongress', name: 'Penthouse by the Kongresszentrum', de: 'Penthouse beim Kongresszentrum', place: 'Scalettastrasse · Davos Platz',
    price: 900000, perHour: 2250, door: { x: 183.8, z: -784.1, yaw: 3.229 },
    cars: [car('gt', [0.55, 0.02, 0.03], 185.86, -760.84, 0.071), car('sport', [0.02, 0.02, 0.02], 183.37, -760.66, 0.071), car('allroad', [0.85, 0.85, 0.82], 180.88, -760.49, 0.071)],
    heli: { look: 'black', x: 158, z: -753, heading: 1.6 }
  },
  {
    id: 'schatzalp', name: 'Berghotel Schatzalp', de: 'Berghotel Schatzalp', place: 'Schatzalp · 1861 m',
    price: 2400000, perDay: 15000, door: { x: -1176.7, z: -570.5, yaw: 3.116 }, cars: [],
    heli: { look: 'silver', x: -1176, z: -514, heading: 2.2 }
  }
];
/** Open to guests all year, with takings by the day: never let */
export const isBusiness = (base) => base.perDay > 0;
// (the cars of all the homes counted through: { [home]: the number of its first })
const SLOT_OF = {};
BASES.reduce((n, b) => { SLOT_OF[b.id] = n; return n + b.cars.length; }, 0);
export const baseOf = (id) => BASES.find((b) => b.id === id) || null;
/** What letting `base` brings in over a whole WEF (0 for the room to rent and the businesses) */
export const wefRent = (base) => (base.perHour ? base.perHour * WEF_HOURS : 0);
/** How close (m) the pedestrian must stand to a door for its prompt, and how far the homes show on the radar */
export const DOOR_REACH = 3.2;

// --- The store --------------------------------------------------------------------------------------------------------
export const emptyHome = () => ({ v: HOME_VERSION, owned: {}, rented: {}, owed: 0, minutes: 0, rent: 0, day: null, worked: 0, salary: 0 });

/** A state in the shape above, tidied (another version, garbage: an empty one; homes that are no longer there go) */
export function cleanHome(raw) {
  const home = emptyHome();
  if (!raw || typeof raw !== 'object' || raw.v !== HOME_VERSION) return home;
  const record = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const owned = record(raw.owned), rented = record(raw.rented);
  for (const base of BASES) {
    if (base.price && owned[base.id] && typeof owned[base.id] === 'object') home.owned[base.id] = { let: owned[base.id].let === true && !isBusiness(base) };
    if (base.rent && rented[base.id]) home.rented[base.id] = true;
  }
  const francs = (n) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);
  if (Object.keys(home.rented).length) home.owed = francs(raw.owed);
  if (Number.isFinite(raw.minutes) && raw.minutes > 0) home.minutes = Math.min(60, raw.minutes);
  home.rent = francs(raw.rent);
  if (Number.isInteger(raw.day)) home.day = raw.day;
  if (Number.isFinite(raw.worked) && raw.worked > 0) home.worked = Math.min(WORKDAY, raw.worked);
  home.salary = francs(raw.salary);
  return home;
}

export function readHome(storage) {
  let raw = null;
  try { raw = JSON.parse(storage?.getItem(HOME_KEY) || 'null'); } catch { raw = null; }
  return cleanHome(raw);
}

/**
 * The homes kept in `storage`, with listeners (the valley's signs and cars, the door's dialog).
 * `wallet`: js/economy.js createWalletStore (spend, earn, francs).
 */
export function createHomeStore(storage, wallet = null) {
  let home = readHome(storage);
  const listeners = new Set();
  const save = () => { try { storage?.setItem(HOME_KEY, JSON.stringify(home)); } catch { /* (storage full or off) */ } };
  const changed = () => { save(); for (const fn of listeners) fn(home); };
  const store = {
    get state() { return home; },
    /** All the tenants' rent that ever came in, and all the wages */
    get rent() { return home.rent; },
    get salary() { return home.salary; },
    /** The room's rent unpaid so far */
    get owed() { return home.owed; },
    owns: (id) => !!home.owned[id],
    rents: (id) => !!home.rented[id],
    /** The player's to live in: bought or rented */
    has: (id) => !!home.owned[id] || !!home.rented[id],
    isLet: (id) => home.owned[id]?.let === true,
    /** The homes bought, and all the player's homes (rented ones too), the cheapest first */
    owned: () => BASES.filter((b) => home.owned[b.id]),
    homes: () => BASES.filter((b) => home.owned[b.id] || home.rented[b.id]),
    /** Full of tenants now: let, and the WEF is on */
    occupied: (id, total) => store.isLet(id) && wefAt(total),
    /** Where the player lives at `total`: the dearest home that is not full of tenants, or null */
    home(total) {
      const free = store.homes().filter((b) => !store.occupied(b.id, total));
      return free.length ? free[free.length - 1] : null;
    },
    /** Buys the home: { ok, reason: 'unknown' | 'owned' | 'money' } */
    buy(id) {
      const base = baseOf(id);
      if (!base?.price) return { ok: false, reason: 'unknown' };
      if (home.owned[id]) return { ok: false, reason: 'owned' };
      if (!wallet?.spend(base.price)) return { ok: false, reason: 'money' };
      home = { ...home, owned: { ...home.owned, [id]: { let: false } } };
      changed();
      return { ok: true };
    },
    /** Moves into the room to rent, for its first rent: { ok, reason: 'unknown' | 'owned' (lives there already) | 'money' } */
    moveIn(id) {
      const base = baseOf(id);
      if (!base?.rent) return { ok: false, reason: 'unknown' };
      if (home.rented[id]) return { ok: false, reason: 'owned' };
      if (!wallet?.spend(base.rent.moveIn)) return { ok: false, reason: 'money' };
      home = { ...home, rented: { ...home.rented, [id]: true } };
      changed();
      return { ok: true };
    },
    /** Gives up the rented room (what is owed is paid as far as the wallet goes, the rest is let go) */
    giveNotice(id) {
      if (!home.rented[id]) return { ok: false, reason: 'unknown' };
      const rented = { ...home.rented };
      delete rented[id];
      const last = !Object.keys(rented).length;
      if (last && home.owed) wallet?.spend(Math.min(home.owed, wallet.francs));
      home = { ...home, rented, owed: last ? 0 : home.owed };
      changed();
      return { ok: true };
    },
    /** Puts the home up for letting during the WEF, or takes it back (not while the tenants are in: reason 'tenants') */
    setLet(id, on, total) {
      if (!home.owned[id] || isBusiness(baseOf(id))) return { ok: false, reason: 'unknown' };
      if (!on && store.occupied(id, total)) return { ok: false, reason: 'tenants' };
      if (store.isLet(id) === !!on) return { ok: true };
      home = { ...home, owned: { ...home.owned, [id]: { let: !!on } } };
      changed();
      return { ok: true };
    },
    /** What the let homes bring in a game hour of the WEF (0: none is let) */
    perHour: () => store.owned().reduce((sum, b) => sum + (store.isLet(b.id) ? b.perHour : 0), 0),
    /** The businesses the player has, and what they take in a game day */
    businesses: () => store.owned().filter(isBusiness),
    perDay: () => store.businesses().reduce((sum, b) => sum + b.perDay, 0),
    /** What the rented room costs a game hour (0: none is rented) */
    rentPerHour: () => BASES.reduce((sum, b) => sum + (home.rented[b.id] ? b.rent.perHour : 0), 0),
    /**
     * The clock went from `before` to `total` (game minutes) within a frame: the minutes played count (towards the next
     * payday too), and every full hour of rent is settled. Gives back null mostly, and for a settled hour { wef (the
     * tenants' rent), rent (paid for the room), owed (still unpaid), owedBefore, evicted: [base ids the landlady has given notice for], net (what the wallet gained) }.
     * A jump of the clock counts nothing.
     */
    tick(before, total) {
      const delta = total - before;
      if (!(delta > 0) || delta > WEF.step) return null;
      // (written down every ten minutes, without a word to the listeners: a reload loses little)
      const tenth = (a, b) => Math.floor(a / 10) !== Math.floor(b / 10);
      const worked = Math.min(WORKDAY, home.worked + delta), keep = tenth(worked, home.worked);
      home.worked = worked;
      const wefRate = wefAt(total) ? store.perHour() : 0, roomRate = store.rentPerHour();
      if (!wefRate && !roomRate && !home.owed) { if (keep) save(); return null; }
      const minutes = home.minutes + delta;
      if (minutes < 60) {
        const due = keep || tenth(minutes, home.minutes);
        home.minutes = minutes;
        if (due) save();
        return null;
      }
      const start = wallet ? wallet.francs : 0;
      const wef = wefRate;
      if (wallet && wef) wallet.earn(wef);
      const owedBefore = home.owed, due = roomRate + owedBefore;
      const paid = wallet ? Math.min(due, wallet.francs) : due;
      if (wallet && paid) wallet.spend(paid);
      let owed = due - paid, rented = home.rented;
      const evicted = [];
      if (roomRate && owed >= roomRate * NOTICE_HOURS) {
        for (const b of BASES) if (rented[b.id]) evicted.push(b.id);
        rented = {};
        owed = 0;
      }
      home = { ...home, rented, owed, minutes: minutes - 60, rent: home.rent + wef };
      changed();
      return { wef, rent: paid, owed, owedBefore, evicted, net: wallet ? wallet.francs - start : wef - paid };
    },
    /**
     * The wages of the jobs held (`salary` francs a game day, js/economy.js dailyIncome) and the businesses' takings at
     * `total`: null unless a new game day has begun since the last payday, else { francs (what came in), hours (played since), full (a whole day's) }.
     */
    payday(total, salary = 0) {
      const day = dayOf(total);
      if (day === home.day) return null;
      const first = home.day === null, back = !first && day < home.day, worked = home.worked;
      // (the first look only notes the day; a clock put back, by a link or a test, is no payday either)
      if (first || back) { home.day = day; save(); return null; }
      const francs = Math.floor(((Math.max(0, salary) + store.perDay()) * worked) / WORKDAY);
      home = { ...home, day, worked: 0, salary: home.salary + francs };
      if (francs) wallet?.earn(francs);
      changed();
      return francs ? { francs, hours: Math.floor(worked / 60), full: worked >= WORKDAY } : null;
    },
    /** The cloud save put another state into the storage: read again */
    reload() { home = readHome(storage); for (const fn of listeners) fn(home); },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  };
  return store;
}

/**
 * The cars standing ready in the bays at `total`: those of the player's homes (bought or rented) that are not full of tenants:
 * [{ id, base, slot (its number through all the homes' cars: its plate), model, bodyType, label, tune, paint, x, z, heading }]
 */
export function garageCars(store, total) {
  const list = [];
  for (const base of store.homes()) {
    if (store.occupied(base.id, total)) continue;
    base.cars.forEach((c, i) => {
      const m = GARAGE_MODELS[c.model];
      list.push({ id: `${base.id}-${i}`, base: base.id, slot: SLOT_OF[base.id] + i, model: c.model, bodyType: m.bodyType, label: m.label, tune: m.tune, paint: c.paint, x: c.x, z: c.z, heading: c.heading });
    });
  }
  return list;
}

/** The helicopters standing ready at `total`: [{ id, base, look, x, z, heading }] (the tenants of the WEF fly them themselves) */
export const ownHelis = (store, total) => store.homes().filter((b) => b.heli && !store.occupied(b.id, total)).map((b) => ({ id: b.id, base: b.id, ...b.heli }));
export const heliLine = (reg) => msg('Helicopter {reg} on its pad', 'Helikopter {reg} auf eigenem Landeplatz', { reg });

// --- The words (with their German, js/messages.js) ------------------------------------------------------------------------
export const baseName = (base) => msg(base.name, base.de);
export const modelName = (model) => msg(GARAGE_MODELS[model].label, GARAGE_MODELS[model].de);
/** "Runabout · 150 km/h" */
export const modelLine = (model) => msg('{name|t} · {kmh} km/h', '{name|t} · {kmh} km/h', { name: modelName(model), kmh: topSpeedKmh(model) });

/** The prompt at a door: what stands there, and under it what F does */
export function doorText(base, store, total) {
  if (!store.has(base.id)) return base.rent ? msg('To let: {name|t}', 'Zu vermieten: {name|t}', { name: baseName(base) }) : msg('For sale: {name|t}', 'Zu verkaufen: {name|t}', { name: baseName(base) });
  if (store.occupied(base.id, total)) return msg('Let for the WEF: {name|t}', 'Fürs WEF vermietet: {name|t}', { name: baseName(base) });
  if (isBusiness(base)) return msg('Your business: {name|t}', 'Dein Betrieb: {name|t}', { name: baseName(base) });
  return msg('Your home: {name|t}', 'Dein Zuhause: {name|t}', { name: baseName(base) });
}
export function doorSubText(base, store, total) {
  if (!store.has(base.id)) return base.rent ? msg('{fr} a game hour · have a look', '{fr} pro Spielstunde · ansehen', { fr: francsText(base.rent.perHour) }) : msg('{fr} · have a look', '{fr} · ansehen', { fr: francsText(base.price) });
  if (store.rents(base.id)) return msg('Sleep, give notice', 'Schlafen, kündigen');
  if (store.occupied(base.id, total)) return msg('The tenants are in until the WEF is over', 'Die Mieter sind da, bis das WEF vorbei ist');
  if (isBusiness(base)) return msg('Yours · {fr} a day', 'Gehört dir · {fr} pro Tag', { fr: francsText(base.perDay) });
  return msg('Sleep, let it for the WEF', 'Schlafen, fürs WEF vermieten');
}

/** When the WEF is: "The WEF is on: 31 more hours" / "The WEF begins tomorrow" / "The WEF begins in 3 days" */
export function wefWhenText(total) {
  if (wefAt(total)) {
    const hours = Math.max(1, Math.ceil(wefHoursLeft(total)));
    return hours === 1 ? msg('The WEF is on: one more hour', 'Das WEF läuft: noch 1 Stunde') : msg('The WEF is on: {hours} more hours', 'Das WEF läuft: noch {hours} Stunden', { hours });
  }
  const days = daysToWef(total);
  return days <= 1 ? msg('The WEF begins tomorrow', 'Das WEF beginnt morgen') : msg('The WEF begins in {days} days', 'Das WEF beginnt in {days} Tagen', { days });
}
export const priceText = (base) => msg('Price {fr}', 'Preis {fr}', { fr: francsText(base.price) });
export const rentText = (base) => msg('WEF rent {fr} a game hour · {total} for the whole WEF', 'WEF-Miete {fr} pro Spielstunde · {total} für das ganze WEF', { fr: francsText(base.perHour), total: francsText(wefRent(base)) });
/** What a business takes in */
export const takingsText = (base) => msg('Takings {fr} a day', 'Einnahmen {fr} pro Tag', { fr: francsText(base.perDay) });
export const businessPitchText = () => msg('Yours for good: the takings come in with your wages on payday, and there is a room for you.', 'Für immer deins: Die Einnahmen kommen am Zahltag mit dem Lohn, und ein Zimmer für dich gibt es auch.');
export const businessNoteText = () => msg('Open all year. The takings come in with your wages on payday.', 'Das ganze Jahr offen. Die Einnahmen kommen am Zahltag mit dem Lohn.');
export const missingText = (francs) => msg('{fr} short', 'Es fehlen {fr}', { fr: francsText(francs) });
export const boughtText = (base) => msg('Bought: {name|t}', 'Gekauft: {name|t}', { name: baseName(base) });
export const rentPaidText = (francs) => msg('WEF rent · {fr}', 'WEF-Miete · {fr}', { fr: francsText(francs) });
export const rentPaidSubText = () => msg('for the last game hour', 'für die letzte Spielstunde');
export const wefBeginsText = () => msg('The WEF has begun', 'Das WEF hat begonnen');
export function wefBeginsSubText(perHour) {
  return perHour
    ? msg('Your tenants pay {fr} a game hour while you are about', 'Deine Mieter zahlen {fr} pro Spielstunde, solange du unterwegs bist', { fr: francsText(perHour) })
    : msg('A home of your own could be let now', 'Ein eigenes Zuhause liesse sich jetzt vermieten');
}
export const wefOverText = () => msg('The WEF is over', 'Das WEF ist vorbei');
export const wefOverSubText = (wasLet) => (wasLet ? msg('The tenants have left: your homes are yours again', 'Die Mieter sind abgereist: dein Zuhause gehört wieder dir') : null);
/** The note under the letting switch */
export function letNoteText(base, store, total) {
  if (store.occupied(base.id, total)) return msg('The tenants are in until the WEF is over: the cars are theirs and you sleep elsewhere.', 'Die Mieter sind da, bis das WEF vorbei ist: Die Autos gehören ihnen, und du schläfst woanders.');
  if (store.isLet(base.id)) return msg('Let for every WEF until you take it back. Meanwhile the cars are the tenants\' and you sleep elsewhere.', 'Für jedes WEF vermietet, bis du es zurücknimmst. Solange gehören die Autos den Mietern, und du schläfst woanders.');
  return msg('The rent comes in by the game hour while you are about in the valley; time fast-forwarded pays nothing.', 'Die Miete kommt pro Spielstunde, solange du im Tal unterwegs bist; vorgespulte Zeit zahlt nichts.');
}
// (the room to rent)
export const roomRentText = (base) => msg('Rent {fr} a game hour', 'Miete {fr} pro Spielstunde', { fr: francsText(base.rent.perHour) });
export const moveInText = (base) => msg('Move in for {fr}', 'Einziehen für {fr}', { fr: francsText(base.rent.moveIn) });
export const noticeText = () => msg('Give notice', 'Kündigen');
export const movedInText = (base) => msg('Moved in: {name|t}', 'Eingezogen: {name|t}', { name: baseName(base) });
export const movedOutText = (base) => msg('Moved out: {name|t}', 'Ausgezogen: {name|t}', { name: baseName(base) });
/** The note under a room to rent, before and after moving in */
export function roomNoteText(base, store) {
  if (!store.rents(base.id)) return msg('The first rent now, then the rent for every game hour you are about. The old runabout in the yard is yours to use.', 'Jetzt die erste Miete, danach die Miete für jede Spielstunde, die du unterwegs bist. Den alten Kleinwagen im Hof darfst du brauchen.');
  if (store.owed) return msg('Rent owed: {fr}. It is taken off what comes in next; a whole game day\'s rent owed and the landlady gives notice.', 'Offene Miete: {fr}. Sie wird vom nächsten Geld abgezogen; ist die Miete eines ganzen Spieltags offen, kündigt die Vermieterin.', { fr: francsText(store.owed) });
  return msg('The rent goes off by the game hour while you are about in the valley; time fast-forwarded costs nothing.', 'Die Miete geht pro Spielstunde ab, solange du im Tal unterwegs bist; vorgespulte Zeit kostet nichts.');
}
export const rentOwedText = (francs) => msg('Rent unpaid · {fr} owed', 'Miete offen · {fr} geschuldet', { fr: francsText(francs) });
export const rentOwedSubText = () => msg('Earn something before the landlady gives notice', 'Verdiene etwas, bevor die Vermieterin kündigt');
export const evictedText = (base) => msg('Notice given: {name|t}', 'Gekündigt: {name|t}', { name: baseName(base) });
export const evictedSubText = () => msg('The rent stayed unpaid for a game day', 'Die Miete blieb einen Spieltag lang offen');
/** The player's wages in the door's dialog (js/economy.js dailyIncome) */
export function incomeText(perDay) {
  return perDay
    ? msg('Your wages: {fr} a day', 'Dein Lohn: {fr} pro Tag', { fr: francsText(perDay) })
    : msg('No wages yet: do a job once and it pays every day', 'Noch kein Lohn: Erledige einen Job einmal, dann zahlt er jeden Tag');
}
/** Payday's note: the francs, and under it from how many jobs, or why it is not the full wage */
export const paydayText = (francs) => msg('Payday · {fr}', 'Zahltag · {fr}', { fr: francsText(francs) });
export function paydaySubText(pay, jobs, businesses = 0) {
  if (!pay.full) return msg('{hours} of {of} game hours played: that part of a day\'s money', '{hours} von {of} Spielstunden gespielt: der Tag zahlt anteilig', { hours: pay.hours, of: WORKDAY_HOURS });
  if (businesses) {
    const own = businesses === 1 ? msg('your business', 'deinem Betrieb') : msg('{n} businesses', '{n} Betrieben', { n: businesses });
    if (!jobs) return msg('The day\'s takings from {own|t}', 'Die Tageseinnahmen aus {own|t}', { own });
    return jobs === 1 ? msg('From your job and {own|t}', 'Aus deinem Job und {own|t}', { own }) : msg('From {n} jobs and {own|t}', 'Aus {n} Jobs und {own|t}', { n: jobs, own });
  }
  return jobs === 1 ? msg('The day\'s wage from your job', 'Der Tageslohn aus deinem Job') : msg('The day\'s wages from {n} jobs', 'Der Tageslohn aus {n} Jobs', { n: jobs });
}
/** The map's label of a home not yet the player's: "Studio on the Talstrasse · Fr. 45’000", "Room in Frauenkirch · to let" */
export function mapLabelText(base) {
  return base.rent ? msg('{name|t} · to let', '{name|t} · zur Miete', { name: baseName(base) }) : msg('{name|t} · {fr}', '{name|t} · {fr}', { name: baseName(base), fr: francsText(base.price) });
}
export const sleepText = () => msg('Sleep until morning', 'Schlafen bis zum Morgen');
export const letOnText = () => msg('Let it for the WEF', 'Fürs WEF vermieten');
export const letOffText = () => msg('Take it back', 'Vermietung zurücknehmen');
export const buyText = (base) => msg('Buy for {fr}', 'Kaufen für {fr}', { fr: francsText(base.price) });
export const homeTeleportText = () => msg('Home', 'Nach Hause');
