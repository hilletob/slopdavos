import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { ownHelis,
  WEF, WEF_HOURS, NOTICE_HOURS, HOME_KEY, BASES, GARAGE_MODELS, DOOR_REACH, isWefDay, wefAt, daysToWef, wefHoursLeft, baseOf, wefRent, topSpeedKmh,
  WORKDAY_HOURS, cleanHome, createHomeStore, garageCars, isBusiness, paydayText, paydaySubText
} from '../js/homebase.js';
import { createWalletStore, payFor, sortOf } from '../js/economy.js';
import { MISSIONS } from '../js/missions-data.js';
import { MINUTES_PER_DAY, YEAR_DAYS, seasonOfDay } from '../js/game-clock.js';
import { WORLD_KEYS } from '../js/storage-keys.js';

// (js/homebase.js is three.js-free: the homes, the WEF's days and the rent run on plain objects here)

const memoryStorage = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), map: m };
};
const at = (day, hour = 12) => day * MINUTES_PER_DAY + hour * 60;
const rich = (francs) => { const w = createWalletStore(memoryStorage()); w.earn(francs); return w; };

test('the WEF: two days in the middle of the winter, every year', () => {
  assert.equal(WEF_HOURS, 48);
  for (let d = WEF.day; d < WEF.day + WEF.days; d++) assert.equal(seasonOfDay(d), 'winter');
  assert.deepEqual(Array.from({ length: YEAR_DAYS }, (_, d) => isWefDay(d)), [...new Array(12).fill(false), true, true, false, false]);
  assert.equal(wefAt(at(12, 0)), true);
  assert.equal(wefAt(at(13, 23.9)), true);
  assert.equal(wefAt(at(14, 0)), false);
  assert.equal(wefAt(at(YEAR_DAYS + 12)), true, 'the next year too');
  assert.equal(daysToWef(at(0)), 12);
  assert.equal(daysToWef(at(11, 23)), 1);
  assert.equal(daysToWef(at(12)), 0);
  assert.equal(daysToWef(at(14)), 14, 'after it: the next year\'s');
  assert.equal(wefHoursLeft(at(12, 0)), 48);
  assert.equal(wefHoursLeft(at(13, 18)), 6);
  assert.equal(wefHoursLeft(at(3)), 0);
});

test('the homes: one to rent, the others for sale and dearer by place, with better cars and a higher rent; each door and bay its own', () => {
  assert.ok(BASES.length >= 10);
  const ids = new Set();
  let price = 0, rent = 0, top = 0, takings = 0;
  for (const [i, b] of BASES.entries()) {
    assert.ok(!ids.has(b.id), b.id);
    ids.add(b.id);
    assert.ok(/^[a-z]+$/.test(b.id), b.id);
    assert.ok(b.name && b.de && b.place, b.id);
    if (i === 0) {
      // (the first is the room to rent: no price, a rent by the game hour and a first rent to move in)
      assert.ok(!b.price && b.rent.perHour > 0 && b.rent.moveIn >= b.rent.perHour * 12 && b.rent.moveIn <= 500, b.id);
      assert.equal(wefRent(b), 0);
    } else if (isBusiness(b)) {
      // (a business: takings every day, a hundredth of the price at most, never let)
      assert.ok(!b.rent && !b.perHour && b.price > price && b.perDay > takings, b.id);
      assert.ok(b.perDay / b.price > 0.005 && b.perDay / b.price < 0.01, b.id);
      assert.equal(wefRent(b), 0);
      price = b.price; takings = b.perDay;
    } else {
      assert.ok(!b.rent && b.price > price, `${b.id}: dearer than the one before`);
      assert.ok(b.perHour > rent, `${b.id}: a higher rent`);
      price = b.price; rent = b.perHour;
      // (a whole WEF brings in a good tenth of the price)
      assert.ok(wefRent(b) > b.price * 0.08 && wefRent(b) < b.price * 0.2, b.id);
    }
    assert.ok(b.cars.length >= (isBusiness(b) ? 0 : 1) && b.cars.length <= 3, b.id);
    const best = Math.max(...b.cars.map((c) => topSpeedKmh(c.model)));
    if (!isBusiness(b)) {
      assert.ok(best >= top, `${b.id}: no slower than the cheaper home's best car`);
      top = best;
    }
    for (const c of b.cars) {
      assert.ok(GARAGE_MODELS[c.model], c.model);
      assert.equal(c.paint.length, 3);
      assert.ok([c.x, c.z, c.heading].every(Number.isFinite));
      // (the door's prompt and the car's do not lie on top of each other)
      assert.ok(Math.hypot(c.x - b.door.x, c.z - b.door.z) > DOOR_REACH, `${b.id}: a car stands at the door`);
    }
    for (let k = 0; k < b.cars.length; k++) for (let j = 0; j < k; j++) assert.ok(Math.hypot(b.cars[k].x - b.cars[j].x, b.cars[k].z - b.cars[j].z) > 2.2, `${b.id}: two cars in one bay`);
  }
  assert.equal(baseOf('nowhere'), null);
  assert.equal(topSpeedKmh('runabout'), 150);
  assert.ok(topSpeedKmh('gt') > 200);
});

test('the prices against the wages: the first flat takes game days of every job done well, the room\'s rent little of a day', () => {
  const jobs = MISSIONS.filter((m) => sortOf(m) === 'job'), all = jobs.reduce((sum, m) => sum + payFor(m, 1), 0);
  assert.ok(all >= 7000 && all <= 11000, String(all));
  const [room, cheapest] = BASES;
  assert.ok(room.rent.perHour * 24 <= payFor(jobs[0], 0.7), 'one job done fairly keeps the room');
  assert.ok(cheapest.price / all >= 4, 'not bought in a day or two of full wages');
  assert.ok(baseOf('kongress').price / all <= 130, 'and the story\'s last home within reach');
});

test('buying: the price out of the wallet, once; no money, no home; the room is not for sale', () => {
  const [room, cheap] = BASES, dear = BASES[BASES.length - 1];
  const wallet = rich(cheap.price + 1000), storage = memoryStorage();
  const store = createHomeStore(storage, wallet);
  assert.deepEqual(store.buy('nowhere'), { ok: false, reason: 'unknown' });
  assert.deepEqual(store.buy(room.id), { ok: false, reason: 'unknown' });
  assert.deepEqual(store.buy(dear.id), { ok: false, reason: 'money' });
  assert.equal(wallet.francs, cheap.price + 1000);
  let heard = 0;
  store.subscribe(() => heard++);
  assert.deepEqual(store.buy(cheap.id), { ok: true });
  assert.equal(wallet.francs, 1000);
  assert.equal(heard, 1);
  assert.deepEqual(store.buy(cheap.id), { ok: false, reason: 'owned' });
  assert.equal(wallet.francs, 1000);
  assert.ok(store.owns(cheap.id) && store.has(cheap.id) && !store.owns(dear.id));
  // (kept: another visit finds it)
  const again = createHomeStore(storage, wallet);
  assert.deepEqual(again.owned().map((b) => b.id), [cheap.id]);
  assert.equal(again.isLet(cheap.id), false);
});

test('the room: moved into for a first rent, lived in, given up; a flat is not rented', () => {
  const [room, flat] = BASES;
  const wallet = rich(room.rent.moveIn - 1), storage = memoryStorage();
  const store = createHomeStore(storage, wallet);
  assert.deepEqual(store.moveIn(flat.id), { ok: false, reason: 'unknown' });
  assert.deepEqual(store.moveIn(room.id), { ok: false, reason: 'money' });
  wallet.earn(1);
  assert.deepEqual(store.moveIn(room.id), { ok: true });
  assert.equal(wallet.francs, 0);
  assert.deepEqual(store.moveIn(room.id), { ok: false, reason: 'owned' });
  assert.ok(store.rents(room.id) && store.has(room.id) && !store.owns(room.id));
  assert.equal(store.home(at(1)).id, room.id, 'home is the room');
  assert.equal(store.home(at(5)).id, room.id, 'during the WEF too: a rented room is not let on');
  assert.deepEqual(store.setLet(room.id, true, at(1)), { ok: false, reason: 'unknown' });
  assert.equal(store.rentPerHour(), room.rent.perHour);
  assert.deepEqual(garageCars(store, at(1)).map((c) => c.base), [room.id], 'the landlady\'s runabout');
  assert.ok(createHomeStore(storage, wallet).rents(room.id), 'kept');
  assert.deepEqual(store.giveNotice(flat.id), { ok: false, reason: 'unknown' });
  assert.deepEqual(store.giveNotice(room.id), { ok: true });
  assert.ok(!store.has(room.id));
  assert.equal(store.home(at(1)), null);
  assert.deepEqual(garageCars(store, at(1)), []);
});

test('letting: a standing choice, not taken back while the tenants are in; home is the dearest free one', () => {
  const wallet = rich(1e7);
  const store = createHomeStore(memoryStorage(), wallet);
  const [room, a, b] = BASES;
  assert.equal(store.home(at(1)), null, 'no home yet');
  store.moveIn(room.id); store.buy(a.id); store.buy(b.id);
  assert.equal(store.home(at(1)).id, b.id);
  assert.deepEqual(store.setLet('nowhere', true, at(1)), { ok: false, reason: 'unknown' });
  assert.deepEqual(store.setLet(b.id, true, at(1)), { ok: true });
  assert.equal(store.occupied(b.id, at(1)), false, 'let, but no WEF yet');
  assert.equal(store.home(at(1)).id, b.id);
  assert.equal(store.occupied(b.id, at(12)), true);
  assert.equal(store.home(at(12)).id, a.id, 'the tenants are in: the other home');
  assert.deepEqual(store.setLet(b.id, false, at(12)), { ok: false, reason: 'tenants' });
  assert.equal(store.isLet(b.id), true);
  assert.deepEqual(store.setLet(a.id, true, at(13)), { ok: true }, 'during the WEF a home can still be let');
  assert.equal(store.home(at(13)).id, room.id, 'both let: back in the rented room');
  assert.deepEqual(store.setLet(b.id, false, at(14)), { ok: true }, 'after the WEF it can be taken back');
  assert.equal(store.perHour(), a.perHour);
});

// (played time: half a game minute a frame)
const play = (store, from, minutes, step = 0.5) => {
  let t = from;
  const sum = { wef: 0, rent: 0, net: 0, hours: 0, evicted: [], owed: 0 };
  for (let i = 0; i < minutes / step; i++) {
    const r = store.tick(t, t + step);
    t += step;
    if (!r) continue;
    sum.wef += r.wef; sum.rent += r.rent; sum.net += r.net; sum.hours++; sum.owed = r.owed;
    sum.evicted.push(...r.evicted);
  }
  return sum;
};

test('payday: the wages come in with the new day, for the hours played, a full day from WORKDAY_HOURS on', () => {
  const wallet = rich(0), storage = memoryStorage(), store = createHomeStore(storage, wallet);
  assert.equal(store.payday(at(2, 8), 800), null, 'the first look only notes the day');
  play(store, at(2, 8), WORKDAY_HOURS * 60 + 120);
  assert.equal(store.payday(at(2, 23), 800), null, 'the same day');
  assert.deepEqual(store.payday(at(3, 0), 800), { francs: 800, hours: WORKDAY_HOURS, full: true });
  assert.equal(store.payday(at(3, 1), 800), null, 'once a day');
  assert.deepEqual([wallet.francs, store.salary], [800, 800]);
  // (half a working day, slept through midnight: half the wage; nothing played: nothing)
  play(store, at(3, 8), WORKDAY_HOURS * 30);
  assert.deepEqual(store.payday(at(4, 7), 800), { francs: 400, hours: WORKDAY_HOURS / 2, full: false });
  assert.equal(store.payday(at(9, 7), 800), null, 'days slept through pay nothing');
  assert.equal(wallet.francs, 1200);
  // (the clock put back is no payday, and what was worked goes on counting)
  play(store, at(9, 8), WORKDAY_HOURS * 60);
  assert.equal(store.payday(at(5, 8), 800), null);
  assert.equal(store.payday(at(6, 8), 800).francs, 800);
  // (no jobs, no payday; what was played is kept across a reload)
  play(store, at(6, 9), WORKDAY_HOURS * 60);
  assert.equal(store.payday(at(7, 0), 0), null);
  play(store, at(7, 9), 60);
  const kept = JSON.parse(storage.map.get(HOME_KEY)).worked;
  assert.ok(kept >= 49 && kept <= 61, String(kept));
  assert.equal(paydayText(800), 'Payday · Fr. 800');
  assert.equal(paydaySubText({ full: true }, 3), 'The day\'s wages from 3 jobs');
  assert.equal(paydaySubText({ full: true }, 1, 2), 'From your job and 2 businesses');
  assert.equal(paydaySubText({ full: false, hours: 4 }, 3), '4 of 8 game hours played: that part of a day\'s money');
});

test('a business: its takings on payday beside the wages, never let, a room for the player', () => {
  const wallet = rich(1e7), store = createHomeStore(memoryStorage(), wallet), hotel = baseOf('schatzalp'), inn = baseOf('strelaalp');
  assert.ok(isBusiness(hotel) && isBusiness(inn) && !isBusiness(BASES[1]) && !isBusiness(BASES[0]));
  store.buy(hotel.id); store.buy(inn.id);
  assert.equal(store.perDay(), hotel.perDay + inn.perDay);
  assert.deepEqual(store.setLet(hotel.id, true, at(1)), { ok: false, reason: 'unknown' });
  assert.equal(store.home(at(12)).id, hotel.id, 'during the WEF too');
  store.payday(at(1, 8), 100);
  play(store, at(1, 8), WORKDAY_HOURS * 60);
  assert.equal(store.payday(at(2, 0), 100).francs, 100 + hotel.perDay + inn.perDay);
  assert.equal(cleanHome({ v: 1, owned: { [hotel.id]: { let: true } } }).owned[hotel.id].let, false);
});

test('the tenants\' rent: by the game hour played during the WEF, of the homes let', () => {
  const wallet = rich(1e7);
  const store = createHomeStore(memoryStorage(), wallet);
  const [, a, b] = BASES;
  store.buy(a.id); store.buy(b.id);
  const start = wallet.francs;
  assert.equal(play(store, at(12, 8), 180).hours, 0, 'nothing is let');
  store.setLet(a.id, true, at(12, 11));
  assert.equal(play(store, at(2, 8), 180).hours, 0, 'no WEF');
  const wef = play(store, at(12, 11), 180);
  assert.equal(wef.wef, 3 * a.perHour);
  assert.equal(wallet.francs, start + 3 * a.perHour);
  assert.equal(store.rent, 3 * a.perHour);
  assert.equal(store.tick(at(12, 14), at(13, 7)), null, 'a fast-forward through the WEF pays nothing');
  store.setLet(b.id, true, at(13, 7));
  assert.equal(play(store, at(13, 7), 60).wef, a.perHour + b.perHour, 'both homes');
  assert.equal(play(store, at(14, 0), 120).hours, 0, 'the WEF is over');
});

test('the room\'s rent: off by the game hour; unpaid it is owed and taken with the next money; a game day owed and the room is gone', () => {
  const [room] = BASES, rate = room.rent.perHour;
  const wallet = rich(room.rent.moveIn + 3 * rate);
  const store = createHomeStore(memoryStorage(), wallet);
  store.moveIn(room.id);
  const paid = play(store, at(1, 8), 180);
  assert.deepEqual([paid.hours, paid.rent, paid.net, paid.owed], [3, 3 * rate, -3 * rate, 0]);
  assert.equal(wallet.francs, 0);
  // (nothing left: two hours owed)
  const dry = play(store, at(1, 11), 120);
  assert.deepEqual([dry.rent, dry.owed, dry.evicted.length], [0, 2 * rate, 0]);
  assert.equal(store.owed, 2 * rate);
  // (money comes in: the debt goes first)
  wallet.earn(5 * rate);
  const hour = play(store, at(1, 13), 60);
  assert.deepEqual([hour.rent, hour.owed], [3 * rate, 0]);
  assert.equal(wallet.francs, 2 * rate);
  // (broke for a game day: notice)
  wallet.spend(wallet.francs);
  const out = play(store, at(2, 8), NOTICE_HOURS * 60);
  assert.deepEqual(out.evicted, [room.id]);
  assert.ok(!store.has(room.id));
  assert.equal(store.owed, 0, 'the debt goes with the room');
  assert.equal(play(store, at(3, 8), 120).hours, 0, 'and nothing is settled any more');
  // (giving notice with a debt: paid as far as the wallet goes)
  wallet.earn(room.rent.moveIn);
  store.moveIn(room.id);
  play(store, at(3, 10), 120);
  assert.equal(store.owed, 2 * rate);
  wallet.earn(rate);
  store.giveNotice(room.id);
  assert.deepEqual([wallet.francs, store.owed], [0, 0]);
});

test('the cars in the bays: those of the homes owned, minus the homes full of tenants', () => {
  const store = createHomeStore(memoryStorage(), rich(1e7));
  assert.deepEqual(garageCars(store, at(1)), []);
  const dear = baseOf('kongress'), cheap = BASES[1];
  store.buy(dear.id); store.buy(cheap.id);
  const cars = garageCars(store, at(1));
  assert.equal(cars.length, dear.cars.length + cheap.cars.length);
  assert.equal(new Set(cars.map((c) => c.id)).size, cars.length);
  assert.equal(new Set(cars.map((c) => c.slot)).size, cars.length, 'each its own number');
  for (const c of cars) {
    assert.ok(['hatch', 'sedan', 'suv', 'sport', 'gt'].includes(c.bodyType), c.bodyType);
    assert.ok(c.label && c.tune && c.paint.length === 3);
  }
  store.setLet(dear.id, true, at(1));
  assert.equal(garageCars(store, at(1)).length, cars.length, 'let, but the WEF is not on');
  assert.deepEqual(garageCars(store, at(12)).map((c) => c.base), cheap.cars.map(() => cheap.id), 'the tenants have the dear home\'s cars');
});

test('a saved state is tidied: unknown homes, garbage and other versions go', () => {
  const empty = { v: 1, owned: {}, rented: {}, owed: 0, minutes: 0, rent: 0, day: null, worked: 0, salary: 0 };
  assert.deepEqual(cleanHome(null), empty);
  assert.deepEqual(cleanHome({ v: 2, owned: { [BASES[1].id]: { let: true } } }), empty);
  const [room, a, b] = BASES;
  const tidy = cleanHome({ v: 1, owned: { [room.id]: { let: true }, [a.id]: { let: 'yes' }, [b.id]: { let: true }, gone: { let: true }, x: 3 }, rented: { [room.id]: true, [a.id]: true }, owed: 17.9, minutes: 900, rent: 12.7, salary: -4, day: 'x', worked: 9999 });
  assert.deepEqual(tidy, { v: 1, owned: { [a.id]: { let: false }, [b.id]: { let: true } }, rented: { [room.id]: true }, owed: 17, minutes: 60, rent: 12, day: null, worked: WORKDAY_HOURS * 60, salary: 0 });
  assert.equal(cleanHome({ v: 1, owed: 50 }).owed, 0, 'no room, no debt');
  const store = createHomeStore(memoryStorage({ [HOME_KEY]: '{broken' }));
  assert.deepEqual(store.homes(), []);
});

test('the homes go with the world in the cloud save, and their modules are preloaded', () => {
  assert.equal(WORLD_KEYS.home, HOME_KEY);
  const html = readFileSync(new URL('../play.html', import.meta.url), 'utf8');
  for (const f of ['homebase.js', 'homebase-world.js', 'gta-garage.js']) assert.ok(html.includes(`<link rel="modulepreload" href="./js/${f}" />`), f);
});

test('the helicopters: with the three dearest homes, each on level, open ground near its door, gone while the tenants are in', async () => {
  const { groundHeight } = await import('../js/terrain.js'), { PAINTS } = await import('../js/heli-shapes.js'), { DEPOTS } = await import('../js/vehicle-depots.js'), { DAVOS_DATA } = await import('../js/davos-geodata.js');
  const with_ = BASES.filter((b) => b.heli);
  assert.deepEqual(with_.map((b) => b.id), ['lydia', 'kongress', 'schatzalp']);
  assert.equal(new Set(with_.map((b) => b.heli.look)).size, 3);
  for (const { id, door, heli: h } of with_) {
    assert.ok(PAINTS[h.look], h.look);
    assert.ok(Math.hypot(h.x - door.x, h.z - door.z) < 75, `${id}: near the door`);
    const g = Array.from({ length: 12 }, (_, i) => groundHeight(h.x + Math.cos(i * 0.5236) * 6, h.z + Math.sin(i * 0.5236) * 6));
    assert.ok(Math.max(...g) - Math.min(...g) < 1.3, `${id}: ${(Math.max(...g) - Math.min(...g)).toFixed(2)} m across the pad`);
    for (const d of DEPOTS) if (d.type === 'helicopter') assert.ok(Math.hypot(d.x - h.x, d.z - h.z) > 20, `${id}: clear of the Rega's`);
    for (const b of DAVOS_DATA.buildings) for (let i = 0; i < b.ring.length; i += 2) assert.ok(Math.hypot(b.ring[i] - h.x, b.ring[i + 1] - h.z) > 9, `${id}: a house at the pad`);
  }
  const home = { homes: () => BASES.filter((b) => ['lydia', 'talstrasse'].includes(b.id)), occupied: (id, total) => id === 'lydia' && total > 100 };
  assert.deepEqual(ownHelis(home, 0).map((o) => [o.id, o.look]), [['lydia', 'green']]);
  assert.deepEqual(ownHelis(home, 200), []);
});
