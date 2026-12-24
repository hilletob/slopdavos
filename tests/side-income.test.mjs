import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { isTaxi,
  TAXI, FINDS, FINDS_KEY, fareFor, parSeconds, tipFor, pickDestination, createTaxi, crystalFrancs, crystalSites,
  kindOfSite, cleanFinds, siteThere, createFindsStore, siteGrid,
  BUS, stopPay, stopPar, nextStopIndex, createBusJob,
  SNOW, snowStreets, streetCells, pickStreet, createSnowJob,
  hailText, hailSubText, fareToText, fareSubText, paidText, fareLostText, crystalText,
  busToText, busTimeText, busRestText, busPaidText, BUS_STATES, stopName, placeOnLine, lineAt, snowOrderText, snowWayText, snowProgressText, snowDoneText, snowDoneSubText, snowSummerText
} from '../js/side-income.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { VBD_DATA } from '../js/vbd-data.js';
import { createWalletStore } from '../js/economy.js';
import { WORLD_KEYS } from '../js/storage-keys.js';
import { NAMES } from '../js/names-data.js';

// (js/side-income.js is three.js-free: the taxi's rides and the finds run on plain objects here)

const memoryStorage = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), map: m };
};

test('the fare: a base and so much a kilometre, to 5 francs; the tip for a ride within par, none at twice par', () => {
  assert.equal(fareFor(0), 15);
  assert.equal(fareFor(1000), 40);
  assert.equal(fareFor(2500), 85);
  assert.ok(fareFor(3200) > fareFor(450));
  assert.equal(parSeconds(900), 900 / TAXI.parSpeed + TAXI.parSlack);
  const par = parSeconds(1000);
  assert.equal(tipFor(40, 1000, par * 0.5), 10); // (30 % of 40, to 5 francs)
  assert.equal(tipFor(40, 1000, par), 10);
  assert.equal(tipFor(40, 1000, par * 1.5), 5);
  assert.equal(tipFor(40, 1000, par * 2), 0);
  assert.equal(tipFor(40, 1000, par * 9), 0);
});

test('a passenger wants to go to a place in the ring; with none there, to the farthest nearer one', () => {
  const places = [{ name: 'near', x: 100, z: 0 }, { name: 'a', x: 1000, z: 0 }, { name: 'b', x: 0, z: 2000 }, { name: 'far', x: 9000, z: 0 }];
  const from = { x: 0, z: 0 };
  assert.equal(pickDestination(places, from, () => 0).name, 'a');
  assert.equal(pickDestination(places, from, () => 0.99).name, 'b');
  assert.equal(pickDestination([{ name: 'close', x: 300, z: 0 }, { name: 'closer', x: 200, z: 0 }], from).name, 'close');
  assert.equal(pickDestination([{ name: 'here', x: 20, z: 0 }], from), null);
  assert.equal(pickDestination([], from), null);
});

test('only a taxi takes passengers: one of the traffic, whatever its body; no other car, no bus, no patrol car', () => {
  assert.ok(isTaxi({ kind: 'traffic', bodyType: 'taxi', v: {} }));
  assert.ok(isTaxi({ kind: 'traffic', bodyType: 'pv5', v: { isTaxi: true } }));
  for (const body of [null, { kind: 'traffic', bodyType: 'sedan', v: {} }, { kind: 'traffic', bodyType: 't3', v: {} }, { kind: 'traffic', bodyType: 'taxi', police: true }, { kind: 'bus' }, { kind: 'quad' }, { kind: 'garage', bodyType: 'gt' }]) assert.ok(!isTaxi(body), JSON.stringify(body));
});

test('the taxi: nobody wants to go to a place that is closed now', () => {
  const places = [{ name: 'Bahnhof A', x: 1000, z: 0, station: 'A' }, { name: 'B', x: 1100, z: 0 }];
  for (const [closed, to] of [['A', 'B'], [null, 'Bahnhof A']]) {
    const taxi = createTaxi({ places, hailSpot: (p) => ({ x: p.x + 100, z: p.z, yaw: 0 }), open: (q) => q.station !== closed || !closed, rnd: () => 0 });
    const p = { x: 0, z: 0, speed: 10, heading: Math.PI / 2, driving: true };
    for (let i = 0; i < 100 && taxi.state !== 'hail'; i++) if (taxi.step(1, p)?.type === 'hail') break;
    Object.assign(p, { x: 97, speed: 0 });
    assert.equal(taxi.step(1, p).fare.to.name, to);
  }
});

test('the taxi: a hail for a driver, the pickup when stopped beside them, the fare and the tip when stopped at the place', () => {
  const places = [{ name: 'Hotel Test', x: 1000, z: 0 }];
  const taxi = createTaxi({ places, hailSpot: (p) => ({ x: p.x + 100, z: p.z, yaw: 0 }), rnd: () => 0 });
  const p = { x: 0, z: 0, speed: 10, heading: Math.PI / 2, driving: false };
  // on foot nobody hails, however long
  for (let i = 0; i < 100; i++) assert.equal(taxi.step(1, p), null);
  assert.equal(taxi.state, 'idle');
  p.driving = true;
  let event = null, steps = 0;
  while (!event && steps++ < 100) event = taxi.step(1, p);
  assert.equal(event.type, 'hail');
  assert.deepEqual(event.hail, { x: 100, z: 0, yaw: 0 });
  assert.ok(steps <= TAXI.firstWait + 1);
  // driving by is not a pickup, nor is stopping far off
  p.x = 98;
  assert.equal(taxi.step(1, p), null);
  p.x = 60; p.speed = 0;
  assert.equal(taxi.step(1, p), null);
  p.x = 97;
  event = taxi.step(1, p);
  assert.equal(event.type, 'pickup');
  assert.equal(event.fare.to.name, 'Hotel Test');
  assert.equal(event.fare.metres, 900);
  assert.equal(event.fare.francs, fareFor(900));
  assert.equal(taxi.state, 'fare');
  // the ride: 60 s, then stopped at the place
  p.speed = 15;
  for (let i = 0; i < 60; i++) assert.equal(taxi.step(1, p), null);
  p.x = 995;
  assert.equal(taxi.step(1, p), null, 'rolling past is not arriving');
  p.speed = 0.5;
  event = taxi.step(1, p);
  assert.equal(event.type, 'paid');
  assert.equal(event.tip, tipFor(event.fare.francs, 900, 62));
  assert.equal(event.total, event.fare.francs + event.tip);
  assert.equal(taxi.state, 'idle');
  assert.equal(taxi.fare, null);
  // the next one comes after a pause
  p.speed = 10;
  assert.equal(taxi.step(1, p), null);
});

test('the taxi: a passenger left far behind gives up, getting out on the way loses the fare, no place means no ride', () => {
  const hailSpot = (p) => ({ x: p.x + 100, z: p.z, yaw: 0 });
  const run = (taxi, p, want) => { for (let i = 0; i < 200; i++) { const e = taxi.step(1, p); if (e) { assert.equal(e.type, want); return e; } } assert.fail(`no ${want}`); return null; };
  {
    const taxi = createTaxi({ places: [{ name: 'A', x: 1000, z: 0 }], hailSpot, rnd: () => 0 });
    const p = { x: 0, z: 0, speed: 10, heading: 0, driving: true };
    run(taxi, p, 'hail');
    p.x = -400;
    assert.equal(taxi.step(1, p).type, 'gone');
    assert.equal(taxi.state, 'idle');
    // on foot beside a waving passenger: they stay, and are picked up once the player is back in the car
    p.x = 0;
    const hail = run(taxi, p, 'hail').hail;
    p.x = hail.x - 3; p.speed = 0; p.driving = false;
    assert.equal(taxi.step(1, p), null);
    p.driving = true;
    const fare = taxi.step(1, p).fare;
    assert.ok(fare);
    p.driving = false;
    const left = taxi.step(1, p);
    assert.equal(left.type, 'left');
    assert.equal(left.fare, fare);
    assert.equal(taxi.state, 'idle');
  }
  {
    // (no road by the place: nowhere to take them)
    const taxi = createTaxi({ places: [{ name: 'A', x: 1000, z: 0 }], hailSpot, snap: () => null, rnd: () => 0 });
    const p = { x: 0, z: 0, speed: 0, heading: 0, driving: true };
    run(taxi, p, 'hail');
    p.x = 98;
    assert.equal(taxi.step(1, p).type, 'gone');
  }
  {
    // (nowhere to stand: it asks again a little later, and cancel() drops a ride without a word)
    let asked = 0;
    const taxi = createTaxi({ places: [{ name: 'A', x: 1000, z: 0 }], hailSpot: (p) => (++asked < 3 ? null : { x: p.x + 100, z: p.z, yaw: 0 }), rnd: () => 0 });
    const p = { x: 0, z: 0, speed: 10, heading: 0, driving: true };
    run(taxi, p, 'hail');
    assert.equal(asked, 3);
    taxi.cancel();
    assert.equal(taxi.state, 'idle');
    assert.equal(taxi.hail, null);
  }
});

test('the crystals: one by every named summit and pass, worth more the higher it lies', () => {
  assert.equal(crystalFrancs(1500), 40);
  assert.equal(crystalFrancs(2000), 40);
  assert.equal(crystalFrancs(2400), 90);
  assert.equal(crystalFrancs(3146), 180);
  assert.equal(crystalFrancs(5000), 200);
  const KIND = Object.fromEntries(NAMES.kinds.map((k, i) => [k, i]));
  const tops = NAMES.names.filter(([, , , , kind, rank]) => (kind === KIND.peak && rank <= 1) || kind === KIND.pass).map(([name, x, z, h]) => ({ name, x, z, h }));
  const sites = crystalSites(tops);
  assert.ok(sites.length > 80, `${sites.length} crystals`);
  assert.equal(new Set(sites.map((s) => s.id)).size, sites.length, 'no id twice');
  for (const s of sites) {
    assert.match(s.id, /^c[a-z0-9_]{3,30}$/);
    assert.equal(kindOfSite(s.id), 'crystal');
    assert.ok(s.francs >= 40 && s.francs <= 200 && s.francs % 10 === 0, `${s.name}: ${s.francs}`);
    const top = tops.find((t) => t.name === s.name && Math.hypot(t.x - s.x, t.z - s.z) < 6);
    assert.ok(top, `${s.name} lies by its summit`);
  }
  // the same at every start
  assert.deepEqual(crystalSites(tops), sites);
  assert.deepEqual(crystalSites([tops[0], tops[0]]).length, 1);
});

test('a find lies there until it is picked up, and again after its days; the store keeps it and forgets what grew back', () => {
  const crystal = { id: 'c100_200', kind: 'crystal' }, other = { id: 'cm40_7', kind: 'crystal' };
  assert.equal(kindOfSite(crystal.id), 'crystal');
  assert.equal(siteThere({}, crystal, 3), true);
  assert.equal(siteThere({ c100_200: 3 }, crystal, 3), false);
  assert.equal(siteThere({ c100_200: 3 }, crystal, 6), false);
  assert.equal(siteThere({ c100_200: 3 }, crystal, 3 + FINDS.crystal.days), true);
  assert.equal(siteThere({ c100_200: 9 }, crystal, 2), true, 'the clock set back: there again');
  const s = memoryStorage();
  const store = createFindsStore(s);
  assert.equal(store.there(crystal, 0), true);
  store.take(crystal, 0);
  assert.equal(store.there(crystal, 0), false);
  assert.equal(store.there(other, 0), true);
  assert.deepEqual(JSON.parse(s.getItem(FINDS_KEY)), { v: 1, got: { c100_200: 0 } });
  // a second store reads it
  const again = createFindsStore(s);
  assert.equal(again.there(crystal, 1), false);
  assert.equal(again.there(crystal, FINDS.crystal.days), true);
  // another one two days later: both are kept; once the first has grown back it is forgotten
  again.take(other, 2);
  assert.deepEqual(again.got, { cm40_7: 2, c100_200: 0 });
  again.take(crystal, FINDS.crystal.days + 1);
  assert.deepEqual(again.got, { c100_200: FINDS.crystal.days + 1, cm40_7: 2 });
  again.take(other, 2 * FINDS.crystal.days + 2);
  assert.deepEqual(again.got, { cm40_7: 2 * FINDS.crystal.days + 2 }, 'the first has grown back: forgotten');
  assert.deepEqual(cleanFinds({ v: 1, got: { c1_2: 2, 'bad key!': 1, c3_4: 'x', 'f-w1-0': 1 } }), { c1_2: 2 }, 'the coins of an older save are dropped');
  assert.deepEqual(cleanFinds({ v: 2, got: { c1_2: 2 } }), {});
  assert.deepEqual(createFindsStore(memoryStorage({ [FINDS_KEY]: '{oops' })).got, {});
  assert.equal(WORLD_KEYS.finds, FINDS_KEY, 'the finds travel with the world of the cloud save');
});

// --- The line bus --------------------------------------------------------------------------------------------------
const LINE = { ref: '301', to: 'Glaris', stops: [{ name: 'A', s: 100, x: 100, z: 0 }, { name: 'B', s: 400, x: 400, z: 0 }, { name: 'C', s: 1400, x: 1400, z: 0 }, { name: 'D', s: 1700, x: 1700, z: 0 }] };
/** Stands at (x, 0) until the job says something other than null or 'doors' (at most `seconds`) */
function standAt(job, x, seconds = 10) {
  const seen = [];
  for (let t = 0; t < seconds; t += 0.1) {
    const ev = job.step(0.1, { x, z: 0, speed: 0 });
    if (ev) { seen.push(ev); if (ev.type !== 'doors') break; }
  }
  return seen;
}

test('the bus: the wage of a stop by the route since the last one, the par time of a leg, the stop driven to', () => {
  assert.equal(stopPay(0), 10);
  assert.equal(stopPay(300), 15);
  assert.equal(stopPay(1000), 30);
  assert.equal(stopPay(2000), 50);
  assert.equal(stopPar(750), 750 / BUS.parSpeed + BUS.parSlack);
  const stops = LINE.stops;
  assert.equal(nextStopIndex(stops, 0, -1), 0);
  assert.equal(nextStopIndex(stops, 100, 100), 1, 'standing at a stop it has served: the next one');
  assert.equal(nextStopIndex(stops, 401, -1), 1, 'a stop just overshot still counts');
  assert.equal(nextStopIndex(stops, 900, 400), 2);
  assert.equal(nextStopIndex(stops, 1700, 1700), -1, 'at the end of the route');
});

test('the bus: standing at the next stop opens the doors, standing them out pays the stop; on time pays more', () => {
  const job = createBusJob();
  assert.equal(job.step(0.1, { x: 0, z: 0, speed: 0 }), null, 'no line, nothing');
  job.start(LINE, 0, 0);
  assert.equal(job.line.next, 0);
  assert.equal(job.step(1, { x: 50, z: 0, speed: 8 }), null);
  assert.equal(job.step(1, { x: 100, z: 0, speed: 6 }), null, 'driving through a stop is not stopping at it');
  let seen = standAt(job, 104);
  assert.deepEqual(seen.map((e) => e.type), ['doors', 'served']);
  assert.equal(seen[0].stop.name, 'A');
  const a = seen[1];
  assert.equal(a.francs, stopPay(100));
  assert.equal(a.onTime, true);
  assert.equal(a.skipped, 0);
  assert.equal(a.terminus, false);
  assert.equal(a.total, a.francs + BUS.onTime);
  assert.equal(job.line.next, 1);
  assert.equal(standAt(job, 104, 3).length, 0, 'the stop just served does not pay twice');
  // driving off while the doors are open: closed, and the stop is still owed
  assert.equal(job.step(0.1, { x: 400, z: 0, speed: 0 }).type, 'doors');
  assert.equal(job.step(0.1, { x: 402, z: 0, speed: 3 }).type, 'closed');
  assert.equal(job.line.next, 1);
  // late: the wage without the bonus
  for (let t = 0; t < 200; t += 1) job.step(1, { x: 300, z: 0, speed: 5 });
  assert.ok(job.left < 0);
  seen = standAt(job, 400);
  assert.equal(seen[1].onTime, false);
  assert.equal(seen[1].total, stopPay(300));
});

test('the bus: a stop left out is not paid, the terminus pays for the stops served, then the route has ended', () => {
  const job = createBusJob();
  job.start(LINE, 0, 0);
  standAt(job, 100);
  // past B, straight to C
  const c = standAt(job, 1400).pop();
  assert.equal(c.type, 'served');
  assert.equal(c.stop.name, 'C');
  assert.equal(c.skipped, 1);
  assert.equal(c.onTime, false);
  assert.equal(c.francs, stopPay(1000), 'the leg from the stop before it');
  assert.equal(job.ended, false);
  const d = standAt(job, 1700).pop();
  assert.equal(d.terminus, true);
  assert.equal(d.bonus, 3 * BUS.terminusPerStop, 'three of the four stops were served');
  assert.equal(d.total, d.francs + BUS.onTime + d.bonus);
  assert.equal(job.ended, true);
  assert.equal(job.left, null);
  assert.equal(job.step(1, { x: 1700, z: 0, speed: 0 }), null);
  // taken in the middle of the line: on from there
  job.start(LINE, 2, 900);
  assert.equal(standAt(job, 1400).pop().francs, stopPay(500));
  job.stop();
  assert.equal(job.line, null);
});

test('the bus lines of the map: every route has its stops in driving order, the last near its end', () => {
  for (const r of VBD_DATA.variants) {
    assert.ok(r.stops.length >= 2, r.name);
    for (let i = 1; i < r.stops.length; i++) assert.ok(r.stops[i].s > r.stops[i - 1].s, `${r.name}: ${r.stops[i].name}`);
    for (const st of r.stops) assert.ok(st.name, r.name);
  }
});

// (a route as js/vbd.js has it)
function routeOf(v) {
  const pts = [], cum = [0];
  for (let i = 0; i < v.pts.length; i += 2) pts.push({ x: v.pts[i], z: v.pts[i + 1] });
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  return { ...v, pts, cum, len: cum[cum.length - 1] };
}
const poseAt = (r, s) => {
  let i = 1;
  while (i < r.cum.length - 1 && r.cum[i] < s) i++;
  const a = r.pts[i - 1], b = r.pts[i], l = r.cum[i] - r.cum[i - 1], t = (s - r.cum[i - 1]) / l;
  const dx = (b.x - a.x) / l, dz = (b.z - a.z) / l;
  // (in the right-hand lane)
  return { x: a.x + (b.x - a.x) * t - dz * 1.7, z: a.z + (b.z - a.z) * t + dx * 1.7, heading: Math.atan2(dx, dz) };
};

test('a bus taken anywhere on its way goes on with the next stop ahead of it, on every route', () => {
  const routes = VBD_DATA.variants.map(routeOf);
  for (const r of routes) {
    for (let k = 0; k + 1 < r.stops.length; k++) {
      const from = r.stops[k].s, to = r.stops[k + 1].s, s = (from + to) / 2;
      if (to - from < 40) continue;
      // in mid-block, the last stop served; its middle 6 m behind its front
      const p = poseAt(r, s - 6);
      const l = lineAt({ route: r, s, served: from }, routes, p.x, p.z, p.heading, 6);
      assert.equal(l.route, r, `${r.name}: its own route`);
      assert.ok(Math.abs(l.s - s) < 8, `${r.name} at ${Math.round(s)}: found at ${Math.round(l.s)}`);
      assert.equal(nextStopIndex(r.stops, l.s, l.served), k + 1, `${r.name}: after ${r.stops[k].name}`);
      assert.ok(l.off < 4);
    }
  }
});

test('a bus left by the player off a stop: from where it stands now, not from where it was in service', () => {
  const routes = VBD_DATA.variants.map(routeOf), r = routes.find((q) => q.id === 'r12236268');
  // taken at 100 m, driven to 1500 m without serving a stop, got out of and in again
  const p = poseAt(r, 1494), l = lineAt({ route: r, s: 100, served: 7 }, routes, p.x, p.z, p.heading, 6);
  assert.ok(Math.abs(l.s - 1500) < 8 && l.served === -1);
  assert.equal(r.stops[nextStopIndex(r.stops, l.s, l.served)].s, r.stops.find((st) => st.s > 1500).s);
  // standing at the stop it has served: that one does not count again
  const st = r.stops[4], q = poseAt(r, st.s - 6);
  assert.equal(nextStopIndex(r.stops, ...((o) => [o.s, o.served])(lineAt({ route: r, s: st.s, served: st.s }, routes, q.x, q.z, q.heading, 6))), 5);
  // turned round on the street: the line's route the other way, if one goes there
  const main = routes.find((q2) => q2.id === 'r2897694'), at = poseAt(main, 5000);
  const back = lineAt({ route: main, s: 5006, served: -1 }, routes, at.x, at.z, at.heading + Math.PI, 6);
  assert.equal(back.route.ref, '301');
  assert.notEqual(back.route, main);
  assert.ok(placeOnLine(back.route, at.x, at.z, at.heading + Math.PI).dot > 0.7);
  // far off the line: its own route from the point nearest, whichever way it faces, and how far off it is
  const off = lineAt({ route: main, s: 5006, served: -1 }, routes, at.x + 700, at.z + 300, at.heading + Math.PI, 6);
  assert.equal(off.route, main);
  assert.ok(off.off > BUS.offLine);
});

test('the bus: a stop driven past is left out, the terminus never', () => {
  const job = createBusJob();
  job.start(LINE, 0, 0);
  assert.equal(job.passed(100), 0, 'at the stop');
  assert.equal(job.passed(100 + BUS.passed - 1), 0, 'just past it: one may still back up');
  assert.equal(job.passed(100 + BUS.passed + 1), 1);
  assert.equal(job.line.next, 1);
  assert.equal(job.line.fromS, 100, 'the next leg is paid from the stop left out');
  assert.ok(job.left > 0, 'and on time by the pace so far');
  assert.equal(job.passed(1500), 2, 'two at once');
  assert.equal(job.line.next, 3);
  assert.equal(job.passed(5000), 0, 'the terminus is driven to');
});

// --- Clearing snow ---------------------------------------------------------------------------------------------------
const way = (name, pts, nodeIds, more = {}) => ({ name, kind: 'residential', pts, nodeIds, bridge: false, tunnel: false, width: 6, ...more });

test('the streets to clear: ways of one name joined end to end, cut into pieces, short ones and bridges left out', () => {
  const streets = snowStreets([
    way('Talstrasse', [0, 0, 200, 0], [1, 2]),
    way('Talstrasse', [400, 0, 200, 0], [3, 2], { width: 4.5 }), // (drawn the other way round)
    way('Talstrasse', [400, 0, 400, 300], [3, 4]),
    way('Gässli', [0, 50, 60, 50], [10, 11]),
    way('Brücke', [0, 90, 500, 90], [20, 21], { bridge: true }),
    way('Wanderweg', [0, 120, 500, 120], [30, 31], { kind: 'path' }),
    way('', [0, 150, 500, 150], [40, 41])
  ]);
  assert.equal(streets.length, 1);
  const s = streets[0];
  assert.equal(s.name, 'Talstrasse');
  assert.equal(s.len, 700);
  assert.equal(s.width, 4.5, 'the narrowest way');
  assert.deepEqual(s.pts, [{ x: 0, z: 0 }, { x: 200, z: 0 }, { x: 400, z: 0 }, { x: 400, z: 300 }]);
  // a long one is cut
  const long = snowStreets([way('Promenade', Array.from({ length: 42 }, (_, i) => (i % 2 ? 0 : (i / 2) * 100)), [1, 2])]);
  assert.equal(long.length, 3);
  assert.equal(long.reduce((a, p) => a + p.len, 0), 2000);
  for (const p of long) assert.ok(p.len <= SNOW.maxLen + 100 && p.len >= SNOW.minLen, String(p.len));
  assert.deepEqual(long[1].pts[0], long[0].pts[long[0].pts.length - 1], 'the pieces meet');
  // the valley's own
  const real = snowStreets(DAVOS_DATA.roads);
  assert.ok(real.length > 100, String(real.length));
  for (const name of ['Promenade', 'Talstrasse', 'Dischmastrasse']) assert.ok(real.some((r) => r.name === name), name);
  for (const r of real) { assert.ok(r.pts.length >= 2 && r.len >= SNOW.minLen / 2 && r.len < SNOW.maxLen * 1.3, `${r.id} ${r.len}`); assert.ok(r.width > 0); }
});

test('the cells of snow lie every few metres along the street, facing its way', () => {
  const cells = streetCells({ pts: [{ x: 0, z: 0 }, { x: 0, z: 20 }, { x: 20, z: 20 }] });
  assert.equal(cells.length, 10);
  assert.deepEqual(cells[0], { x: 0, z: 2, heading: 0 });
  assert.deepEqual(cells[4], { x: 0, z: 18, heading: 0 });
  assert.equal(cells[5].x, 2);
  assert.equal(cells[5].z, 20);
  assert.equal(cells[5].heading, Math.PI / 2);
});

test('an order is one of the streets nearest the plough, not the one just done', () => {
  const streets = [0, 1, 2, 3, 4, 5, 6].map((i) => ({ id: `s${i}`, name: `S${i}`, pts: [{ x: i * 1000, z: 0 }, { x: i * 1000 + 300, z: 0 }], len: 300, width: 6 }));
  const p = { x: 0, z: 0 };
  assert.equal(pickStreet(streets, p, () => 0), streets[0]);
  assert.equal(pickStreet(streets, p, () => 0.999), streets[SNOW.choice - 1]);
  assert.equal(pickStreet(streets, p, () => 0, streets[0]), streets[1]);
  assert.equal(pickStreet(streets, { x: 6100, z: 0 }, () => 0), streets[6]);
  assert.equal(pickStreet([streets[2]], p, () => 0, streets[2]), streets[2], 'the only street there is');
  assert.equal(pickStreet([], p), null);
});

test('the plough: an order in winter, the blade clears the cells it passes, metres are paid, the street done pays the bonus', () => {
  const street = { id: 'x', name: 'Talstrasse', pts: [{ x: 0, z: 0 }, { x: 0, z: 400 }], len: 400, width: 6 };
  const job = createSnowJob({ streets: [street], rnd: () => 0 });
  const at = (z, more = {}) => ({ x: 0, z, heading: 0, speed: 8, ploughing: true, ...more });
  assert.equal(job.step(0.5, at(-20, { ploughing: false })), null, 'not in the plough: no order');
  assert.equal(job.step(0.5, at(-20)), null);
  const first = job.step(1, at(-20));
  assert.equal(first.type, 'order');
  assert.equal(first.order.street, street);
  assert.equal(first.order.cells.length, 100);
  assert.equal(job.share, 0);
  // standing on the snow clears nothing
  assert.equal(job.step(0.1, at(0, { speed: 0 })), null);
  // beside the street: nothing either
  assert.equal(job.step(0.1, at(40, { x: 12 })), null);
  // along it
  let paid = 0, bonus = 0, done = null;
  const taken = new Set();
  for (let z = -10; z <= 400 && !done; z += 0.8) {
    const ev = job.step(0.1, at(z));
    if (!ev) continue;
    assert.ok(ev.type === 'cleared' || ev.type === 'done', ev.type);
    for (const i of ev.cells) { assert.ok(!taken.has(i), 'a cell is cleared once'); taken.add(i); }
    assert.equal(ev.francs % 5, 0);
    paid += ev.francs;
    if (ev.type === 'done') { done = ev; bonus = ev.bonus; }
  }
  assert.ok(done, 'the street is done at the goal');
  assert.equal(taken.size, Math.ceil(100 * SNOW.goal));
  assert.equal(bonus, SNOW.bonus);
  assert.equal(paid, Math.round((taken.size * SNOW.cell * SNOW.perMetre) / 5) * 5, 'every metre cleared is paid, to 5 francs');
  assert.equal(done.order.francs, paid + bonus);
  assert.equal(job.order, null);
  // the next order after a pause (the only street there is, again)
  assert.equal(job.step(SNOW.pause - 1, at(400)), null);
  assert.equal(job.step(2, at(400)).type, 'order');
  // out of the plough, or far away: the order is taken back
  assert.equal(job.step(0.1, at(400, { ploughing: false })).type, 'dropped');
  assert.equal(job.order, null);
  job.step(2, at(0));
  assert.ok(job.order);
  assert.equal(job.step(0.1, at(0, { x: SNOW.drop + 500 })).type, 'dropped');
  job.step(2, at(0));
  job.cancel();
  assert.equal(job.order, null);
});

test('the grid finds the sites near a point, and takes more', () => {
  const grid = siteGrid([{ id: 'a', x: 0, z: 0 }, { id: 'b', x: 100, z: 0 }, { id: 'c', x: -300, z: 40 }], 128);
  assert.deepEqual(grid.near(0, 0, 50).map((s) => s.id), ['a']);
  assert.deepEqual(grid.near(0, 0, 120).map((s) => s.id).sort(), ['a', 'b']);
  assert.deepEqual(grid.near(-290, 30, 20).map((s) => s.id), ['c']);
  grid.add({ id: 'd', x: 10, z: 10 });
  assert.equal(grid.count, 4);
  const out = ['stale'];
  assert.equal(grid.near(0, 0, 50, out), out);
  assert.deepEqual(out.map((s) => s.id).sort(), ['a', 'd']);
});

test('money from outside the missions goes into the wallet', () => {
  const store = createWalletStore(memoryStorage());
  assert.equal(store.earn(45), 45);
  assert.equal(store.earn(0), 0);
  assert.equal(store.earn(-5), 0);
  assert.equal(store.francs, 45);
  assert.equal(store.earned, 45);
});

test('the words of the taxi, the bus, the plough and the finds', () => {
  assert.equal(hailText(), 'Someone is hailing a taxi');
  assert.equal(hailSubText(123), '120 m ahead · stop beside them');
  assert.equal(fareToText('Hotel Seehof'), 'Taxi to Hotel Seehof');
  assert.equal(fareSubText('1.2 km', 45), '1.2 km · fare Fr. 45 · quick rides are tipped');
  assert.equal(paidText(50, 10), 'Fare Fr. 50, with a tip of Fr. 10');
  assert.equal(paidText(40, 0), 'Fare Fr. 40, no tip: that took a while');
  assert.equal(fareLostText(), 'The passenger got out: no fare');
  assert.equal(busToText('Davos Glaris, Ortolfi'), 'to Davos Glaris, Ortolfi');
  assert.equal(busTimeText(42.2), 'on time: 0:43');
  assert.equal(busTimeText(75), 'on time: 1:15');
  assert.equal(busTimeText(-3), 'late');
  assert.equal(busRestText('Postplatz', 3), 'then Postplatz · 3 more stops');
  assert.equal(busRestText('Stilli', 1), 'then Stilli, the terminus');
  assert.equal(busRestText(null, 0), 'terminus');
  assert.equal(busPaidText({ total: 20, onTime: true }), 'Wage Fr. 20, on time');
  assert.equal(busPaidText({ total: 15, onTime: false }), 'Wage Fr. 15, late');
  assert.equal(busPaidText({ total: 15, skipped: 2 }), 'Wage Fr. 15, 2 stops left out');
  assert.equal(busPaidText({ total: 80, terminus: true, bonus: 60 }), 'Wage Fr. 80, terminus bonus Fr. 60');
  assert.deepEqual(Object.values(BUS_STATES).map((f) => f()), ['Next stop', 'Stop here', 'Doors open, wait', 'Drive on', 'Off the line']);
  // the stops' names as the panel and the driver's screen have room for them
  assert.equal(stopName('Davos Platz, Tobelmühlestrasse'), 'Tobelmühlestrasse');
  assert.equal(stopName('Davos Platz, Bahnhof'), 'Platz, Bahnhof');
  assert.equal(stopName('Bahnhof Davos Dorf'), 'Bahnhof Davos Dorf');
  assert.equal(stopName('Davos Dischma, Teufi'), 'Teufi');
  assert.equal(stopName('Postplatz'), 'Postplatz');
  assert.equal(snowOrderText('Talstrasse'), 'Clear the snow: Talstrasse');
  assert.equal(snowWayText('350 m'), '350 m to the street · drive along it with the blade');
  assert.equal(snowProgressText(0.456, 35), '46 % cleared · Fr. 35 earned');
  assert.equal(snowDoneText('Talstrasse', 130), 'Talstrasse is clear · Fr. 130');
  assert.equal(snowDoneSubText(40), 'with Fr. 40 bonus for the whole street');
  assert.equal(snowSummerText(), 'No snow to clear in summer');
  assert.equal(crystalText('Schwarzhora', 180), 'Rock crystal from Schwarzhora · Fr. 180');
});

test('the page loads the open world\'s money', () => {
  const page = readFileSync(new URL('../play.html', import.meta.url), 'utf8');
  assert.match(page, /<link rel="modulepreload" href="\.\/js\/side-income\.js" \/>/);
  assert.match(page, /<link rel="modulepreload" href="\.\/js\/side-income-world\.js" \/>/);
  assert.match(page, /<link rel="modulepreload" href="\.\/js\/side-income-jobs\.js" \/>/);
  assert.match(page, /<link rel="modulepreload" href="\.\/js\/gta-plough\.js" \/>/);
});
