import { msg } from './messages.js';
import { KEYS } from './storage-keys.js';
import { francsText } from './economy.js';

// js/side-income.js
// Money earned in the open world, with no mission started: taxi rides and what lies about to be picked up. No three.js
// and no DOM in here (tests/side-income.test.mjs); js/side-income-world.js puts it into the valley.
//
// The taxi: whoever drives a taxi (isTaxi: one taken from the road; no other car will do) is hailed now and then by someone at the roadside ahead. Stop beside them and they
// get in and name a place; stop there and they pay the fare (TAXI.base + TAXI.perKm by the straight line) and a tip
// for a quick ride. Driving past costs nothing. The ride is a small state machine (createTaxi) stepped every frame
// with where the player is; where a passenger can stand and where the places are comes from outside.
//
// The line bus: whoever drives a bus of the VBD (js/vbd.js, taken anywhere on its way) drives its line on, from where the
// bus is (placeOnLine, lineAt). Stop at the next stop,
// keep standing while the doors are open, and the wage for that stop comes in (BUS.base + BUS.perKm along the route
// since the last one), a little more when on time; at the terminus a bonus for the stops served, then the line turns.
//
// Clearing snow: in winter the snow plough (js/gta-plough.js) is given a street at a time on which snow lies (cells of
// SNOW.cell metres along it). What the blade passes over is cleared and paid by the metre, with a bonus once the
// street is done.
//
// The finds: rock crystals at the named summits and passes (worth more the higher they lie, back after
// FINDS.crystal.days game days). Walking over one picks it up. What was picked up when is kept under FINDS_KEY:
// { v: 1, got: { [site id]: game day } }, and travels with the world in the cloud save.

const round5 = (n) => Math.round(n / 5) * 5;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// --- The taxi --------------------------------------------------------------------------------------------------------
export const TAXI = {
  base: 10, // francs for getting in
  perKm: 30, // francs a kilometre, by the straight line from where they got in
  tipShare: 0.3, // of the fare, for a ride within its par time; none at twice the par time
  parSpeed: 9, // m/s: the par time's pace along the straight line
  parSlack: 15, // s on top
  hailMin: 70, hailMax: 190, // m ahead of the car where someone may wave
  pickupRadius: 8, dropRadius: 13, // m: stopped this near counts
  stopSpeed: 1.5, // m/s: slower is stopped
  minRide: 450, maxRide: 3200, // m: how far a passenger wants to go
  giveUp: 340, // m: a passenger left this far behind stops waving
  firstWait: 6, pauseMin: 10, pauseMax: 26, retry: 4 // s: until the first hail, between rides, after no place to stand
};

/** Whether what the player's car wears (js/gta-takeover.js `body`) is a taxi: a taxi of the traffic, taken over */
export const isTaxi = (body) => body?.kind === 'traffic' && !body.police && (body.bodyType === 'taxi' || !!body.v?.isTaxi);
/** The fare for a ride of `metres` (the straight line), to 5 francs */
export const fareFor = (metres) => Math.max(15, round5(TAXI.base + (TAXI.perKm * metres) / 1000));
/** The seconds a ride of `metres` may take for the full tip */
export const parSeconds = (metres) => metres / TAXI.parSpeed + TAXI.parSlack;
/** The tip on `fare` for a ride of `metres` that took `seconds`: all of TAXI.tipShare within par, none at twice par */
export function tipFor(fare, metres, seconds) {
  const par = parSeconds(metres);
  const share = clamp(2 - seconds / par, 0, 1);
  return round5(fare * TAXI.tipShare * share);
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Where a passenger at `from` wants to go: one of `places` ([{ name, x, z }]) between TAXI.minRide and TAXI.maxRide
 *  away (by `rnd`); with none in that ring the farthest within reach, or null */
export function pickDestination(places, from, rnd = Math.random) {
  const ring = [];
  let fallback = null, far = 0;
  for (const p of places) {
    const d = dist(p, from);
    if (d >= TAXI.minRide && d <= TAXI.maxRide) ring.push(p);
    else if (d < TAXI.minRide && d > far && d > 150) { far = d; fallback = p; }
  }
  return ring.length ? ring[Math.min(ring.length - 1, Math.floor(rnd() * ring.length))] : fallback;
}

/**
 * The taxi's state machine. `places`: [{ name, x, z }] the passengers know; `hailSpot(player)`: where someone can
 * stand at the roadside ahead ({ x, z, yaw }) or null; `snap(place)`: the point on the road by a place ({ x, z }) or
 * null when there is no road there; `open(place)`: whether anybody goes there now.
 * step(dt, player) every frame, player { x, z, speed, heading, driving (in a car that can be a taxi) }: returns what
 * happened just now, or null:
 *   { type: 'hail', hail }             someone waves at hail { x, z, yaw }
 *   { type: 'gone' }                   they gave up (left far behind), or there was nowhere to take them
 *   { type: 'pickup', fare }           they got in: fare { from, to { name, x, z }, metres, francs, seconds }
 *   { type: 'paid', fare, tip, total } set down at the place
 *   { type: 'left', fare }             the driver got out on the way: the ride is over, nothing is paid
 */
export function createTaxi({ places, hailSpot, snap = (p) => p, open = () => true, rnd = Math.random }) {
  let state = 'idle', wait = TAXI.firstWait, hail = null, fare = null;
  const pause = () => TAXI.pauseMin + rnd() * (TAXI.pauseMax - TAXI.pauseMin);
  const idle = (seconds) => { state = 'idle'; hail = null; fare = null; wait = seconds; };
  return {
    get state() { return state; },
    get hail() { return hail; },
    get fare() { return fare; },
    step(dt, p) {
      if (state === 'fare') {
        if (!p.driving) { const lost = fare; idle(pause()); return { type: 'left', fare: lost }; }
        fare.seconds += dt;
        if (dist(p, fare.to) < TAXI.dropRadius && Math.abs(p.speed) < TAXI.stopSpeed) {
          const done = fare, tip = tipFor(done.francs, done.metres, done.seconds);
          idle(pause());
          return { type: 'paid', fare: done, tip, total: done.francs + tip };
        }
        return null;
      }
      if (state === 'hail') {
        const d = dist(p, hail);
        if (d > TAXI.giveUp) { idle(pause()); return { type: 'gone' }; }
        if (!p.driving || d > TAXI.pickupRadius || Math.abs(p.speed) >= TAXI.stopSpeed) return null;
        // (a few tries: a place with no road beside it is no place for a taxi)
        let to = null;
        for (let i = 0; i < 4 && !to; i++) {
          const place = pickDestination(places.filter(open), hail, rnd);
          const at = place && snap(place);
          if (at) to = { name: place.name, x: at.x, z: at.z };
        }
        if (!to) { idle(pause()); return { type: 'gone' }; }
        const metres = dist(hail, to);
        fare = { from: { x: hail.x, z: hail.z }, to, metres, francs: fareFor(metres), seconds: 0 };
        state = 'fare';
        hail = null;
        return { type: 'pickup', fare };
      }
      // idle: only a driver is hailed
      if (!p.driving) return null;
      wait -= dt;
      if (wait > 0) return null;
      const spot = hailSpot(p);
      if (!spot) { wait = TAXI.retry; return null; }
      hail = spot;
      state = 'hail';
      return { type: 'hail', hail };
    },
    /** A mission starts, the page hides: whatever was going on is dropped without a word */
    cancel() { idle(TAXI.firstWait); }
  };
}

// --- The line bus ----------------------------------------------------------------------------------------------------
export const BUS = {
  base: 8, perKm: 22, // francs a stop, and a kilometre of route since the last one served
  onTime: 5, // francs more for a stop reached within its par time
  terminusPerStop: 5, // francs at the terminus for every stop served on the way there
  parSpeed: 7.5, parSlack: 18, // m/s along the route and s on top: the par time of a leg (the doors' time is in it)
  stopRadius: 12, stopSpeed: 0.8, // m from the stop's point (the bus's middle), and slower than this: standing at it
  doors: 2.5, // s to stand with the doors open
  lookAhead: 3, // a stop driven past can be left out: one of the next few counts too
  passed: 70, // m past a stop along the route: it is left out, the next one is driven to
  near: 45, // m from the stop: the driver is told to pull in
  offLine: 60, backOn: 35 // m from the route: further off the bus is off its line, nearer than that on it again
};
/** The wage for a stop `metres` of route after the last one, to 5 francs */
export const stopPay = (metres) => Math.max(10, round5(BUS.base + (BUS.perKm * Math.max(0, metres)) / 1000));
/** The seconds a leg of `metres` may take to be on time */
export const stopPar = (metres) => Math.max(0, metres) / BUS.parSpeed + BUS.parSlack;
/** The stop of `stops` (in driving order, each with its `s` along the route) a bus at `s` that has served up to
 *  `served` drives to: its index, or -1 at the end of the route */
export const nextStopIndex = (stops, s, served = -1) => stops.findIndex((st) => st.s > served && st.s >= s - 3);

/**
 * Where on `route` ({ pts: [{ x, z }], cum, len }) a bus at (x, z) is, by its middle: { s, d (m from the route), dot (its
 * `heading` along the route: 1 the route's way, -1 against it) }; looked for between `from` and `to` along it.
 */
export function placeOnLine(route, x, z, heading, from = 0, to = Infinity) {
  let best = null;
  const hx = Math.sin(heading), hz = Math.cos(heading);
  for (let i = 1; i < route.pts.length; i++) {
    if (route.cum[i] < from || route.cum[i - 1] > to) continue;
    const a = route.pts[i - 1], b = route.pts[i], len = route.cum[i] - route.cum[i - 1];
    if (len < 1e-6) continue;
    const dx = (b.x - a.x) / len, dz = (b.z - a.z) / len, t = clamp((x - a.x) * dx + (z - a.z) * dz, 0, len);
    const d = Math.hypot(a.x + dx * t - x, a.z + dz * t - z), dot = dx * hx + dz * hz;
    // (a street the route takes both ways, or two of its streets near by: the one it drives along the bus's way)
    const score = d + (dot < 0 ? 40 : dot < 0.5 ? 6 : 0);
    if (!best || score < best.score) best = { s: route.cum[i - 1] + t, d, dot, score };
  }
  return best;
}
/**
 * The line a bus just taken goes on with: `bus` { route, s, served } its place in service (or where the player last had
 * it), at (x, z) facing `heading`, `half` m from its middle to its front; `routes` all the routes. The bus's own route from
 * where it stands, unless it stands the other way round: then the line's route that way. Returns { route, s (its front),
 * served, off (m off the line) }.
 */
export function lineAt(bus, routes, x, z, heading, half = 6) {
  const own = bus.route;
  let at = placeOnLine(own, x, z, heading, bus.s - half - 40, bus.s + 40), route = own;
  if (!at || at.d > 12 || at.dot < 0.3) {
    at = null;
    for (const r of [own, ...routes.filter((q) => q !== own && q.ref === own.ref).sort((a, b) => b.len - a.len)]) {
      const p = placeOnLine(r, x, z, heading);
      if (p && r !== own) p.score += 8; // (its own route while there is nothing between them)
      if (p && (!at || p.score < at.score - 0.5)) { at = p; route = r; }
    }
    // (somewhere off the line which way it faces says nothing: its own route, from the point nearest)
    if (route !== own && at.d > BUS.offLine) { route = own; at = placeOnLine(own, x, z, heading); }
  }
  const s = Math.min(route.len, at.s + half);
  // (the stop it stands at counts as served if it was; anything further back or ahead does not matter any more)
  const served = route === own && bus.served >= 0 && Math.abs(bus.served - s) < 30 ? bus.served : -1;
  return { route, s, served, off: at.d };
}

/**
 * The line a player's bus drives. start(line, next, fromS): line { ref, to, stops: [{ name, x, z, s }] }, the index of
 * the stop to drive to and how far along the route the bus is. step(dt, player { x, z, speed }) every frame while the
 * player drives the bus; returns what happened just now, or null:
 *   { type: 'doors', stop, index }   standing at a stop: the doors open
 *   { type: 'closed' }               driven off before everybody was in
 *   { type: 'served', stop, index, francs, onTime, skipped, terminus, bonus, total }
 * After the terminus (`ended`) the caller starts the line's next route.
 */
export function createBusJob() {
  let line = null;
  return {
    get line() { return line; },
    get ended() { return !!line && line.next >= line.stops.length; },
    /** The seconds left to be on time at the next stop (negative: late), or null */
    get left() {
      if (!line || line.next >= line.stops.length) return null;
      return stopPar(line.stops[line.next].s - line.fromS) - line.seconds;
    },
    start(route, next = 0, fromS = 0) {
      line = { ref: route.ref, to: route.to, stops: route.stops, next: Math.max(0, next), fromS, seconds: 0, at: -1, doors: 0, servedHere: 0 };
    },
    stop() { line = null; },
    /** The bus's front is at `s` along the route: a stop BUS.passed m behind it (not the terminus) is left out. Returns
     *  how many were, or 0 */
    passed(s) {
      if (!line || line.next >= line.stops.length - 1 || !(s > line.stops[line.next].s + BUS.passed)) return 0;
      const last = line.stops.length - 1, from = line.next;
      while (line.next < last && line.stops[line.next].s < s - 3) line.next++;
      // (the leg counts from the stop before, as if it had been left on time)
      line.fromS = line.stops[line.next - 1].s;
      line.seconds = Math.max(0, s - line.fromS) / BUS.parSpeed;
      line.at = -1; line.doors = 0;
      return line.next - from;
    },
    step(dt, p) {
      if (!line || line.next >= line.stops.length) return null;
      line.seconds += dt;
      let at = -1;
      if (Math.abs(p.speed) < BUS.stopSpeed) {
        const end = Math.min(line.stops.length, line.next + BUS.lookAhead);
        for (let j = line.next; j < end && at < 0; j++) if (dist(p, line.stops[j]) < BUS.stopRadius) at = j;
      }
      if (at < 0) {
        if (line.at < 0) return null;
        line.at = -1; line.doors = 0;
        return { type: 'closed' };
      }
      if (line.at !== at) { line.at = at; line.doors = 0; return { type: 'doors', stop: line.stops[at], index: at }; }
      line.doors += dt;
      if (line.doors < BUS.doors) return null;
      const stop = line.stops[at], skipped = at - line.next;
      // (stops left out are not paid: the leg counts from the one before this stop)
      const metres = stop.s - (skipped ? line.stops[at - 1].s : line.fromS);
      const francs = stopPay(metres), onTime = !skipped && line.seconds <= stopPar(metres);
      const terminus = at === line.stops.length - 1;
      line.servedHere++;
      const bonus = terminus ? BUS.terminusPerStop * line.servedHere : 0;
      line.next = at + 1; line.fromS = stop.s; line.seconds = 0; line.at = -1; line.doors = 0;
      return { type: 'served', stop, index: at, francs, onTime, skipped, terminus, bonus, total: francs + (onTime ? BUS.onTime : 0) + bonus };
    }
  };
}

// --- Clearing snow -----------------------------------------------------------------------------------------------------
export const SNOW = {
  cell: 4, // m of street a cell of snow
  perMetre: 0.15, // francs a metre cleared (paid out in steps of 5 francs)
  bonus: 40, goal: 0.9, // francs once this share of a street is cleared: the street is done
  minLen: 240, maxLen: 800, // m: a street worth an order, and the longest piece given at once
  bladeAhead: 3.85, bladeHalf: 1.95, reach: 0.9, // the blade: ahead of the lorry's middle, its half width, and what it takes beside it
  minSpeed: 0.5, // m/s forwards: a standing blade clears nothing
  choice: 4, // an order is one of this many streets nearest the plough
  drop: 2600, // m from the street: the order is taken back
  pause: 4 // s between a street done and the next order
};
/** The ways snow orders are made from (js/davos-geodata.js roads' `kind`) */
export const SNOW_KINDS = new Set(['residential', 'unclassified', 'tertiary', 'secondary', 'primary']);

/**
 * The streets to clear, from the map's ways ([{ name, kind, pts: [x, z, …], nodeIds, bridge, tunnel }]): the ways of one
 * name joined end to end where they share a node, cut into pieces of at most SNOW.maxLen; pieces shorter than
 * SNOW.minLen are left out. [{ id, name, pts: [{ x, z }], len, width (the narrowest way's, m) }]
 */
export function snowStreets(roads) {
  const byName = new Map();
  for (const r of roads || []) {
    if (!r.name || !SNOW_KINDS.has(r.kind) || r.bridge || r.tunnel || !r.pts || r.pts.length < 4) continue;
    const pts = [];
    for (let i = 0; i < r.pts.length; i += 2) pts.push({ x: r.pts[i], z: r.pts[i + 1] });
    const ids = r.nodeIds || [];
    (byName.get(r.name) || byName.set(r.name, []).get(r.name)).push({ pts, a: ids[0], b: ids[ids.length - 1], w: r.width || 5, used: false });
  }
  const streets = [];
  for (const [name, ways] of byName) {
    let n = 0;
    for (const first of ways) {
      if (first.used) continue;
      first.used = true;
      let pts = [...first.pts], head = first.a, tail = first.b, width = first.w;
      for (let grew = true; grew;) {
        grew = false;
        for (const w of ways) {
          if (w.used || w.a === undefined) continue;
          if (tail !== undefined && (w.a === tail || w.b === tail)) {
            const more = w.a === tail ? w.pts : [...w.pts].reverse();
            pts = pts.concat(more.slice(1)); tail = w.a === tail ? w.b : w.a;
          } else if (head !== undefined && (w.a === head || w.b === head)) {
            const more = w.b === head ? w.pts : [...w.pts].reverse();
            pts = more.slice(0, -1).concat(pts); head = w.b === head ? w.a : w.b;
          } else continue;
          w.used = true; grew = true; width = Math.min(width, w.w);
        }
      }
      const cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i], pts[i - 1]));
      const len = cum[cum.length - 1];
      if (len < SNOW.minLen) continue;
      // (cut into equal pieces at the points nearest the cuts)
      const pieces = Math.ceil(len / SNOW.maxLen);
      let from = 0;
      for (let k = 1; k <= pieces; k++) {
        let to = pts.length - 1;
        if (k < pieces) { to = from + 1; while (to < pts.length - 2 && cum[to] < (len * k) / pieces) to++; }
        const part = pts.slice(from, to + 1), partLen = cum[to] - cum[from];
        if (partLen >= SNOW.minLen / 2) streets.push({ id: `${name}#${n++}`, name, pts: part, len: partLen, width });
        from = to;
      }
    }
  }
  return streets;
}

/** The cells of snow along a street: one every `cell` metres, in its middle: [{ x, z, heading }] */
export function streetCells(street, cell = SNOW.cell) {
  const cells = [];
  let next = cell / 2, walked = 0;
  for (let i = 1; i < street.pts.length; i++) {
    const a = street.pts[i - 1], b = street.pts[i], seg = dist(a, b);
    if (seg < 1e-6) continue;
    const heading = Math.atan2(b.x - a.x, b.z - a.z);
    for (; next <= walked + seg; next += cell) {
      const t = (next - walked) / seg;
      cells.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, heading });
    }
    walked += seg;
  }
  return cells;
}

const toStreet = (street, p) => Math.min(dist(street.pts[0], p), dist(street.pts[street.pts.length - 1], p), dist(street.pts[street.pts.length >> 1], p));
/** The street given next to a plough at `p`: one of the SNOW.choice nearest (by `rnd`), not `avoid` (the one just
 *  done); null with no streets */
export function pickStreet(streets, p, rnd = Math.random, avoid = null) {
  const near = [];
  for (const s of streets) {
    if (s === avoid && streets.length > 1) continue;
    const d = toStreet(s, p);
    let i = near.length;
    while (i > 0 && near[i - 1].d > d) i--;
    if (i < SNOW.choice) { near.splice(i, 0, { s, d }); if (near.length > SNOW.choice) near.pop(); }
  }
  return near.length ? near[Math.min(near.length - 1, Math.floor(rnd() * near.length))].s : null;
}

/**
 * The plough's orders. step(dt, player { x, z, heading, speed, ploughing }) every frame (`ploughing`: in the plough,
 * in winter); returns what happened just now, or null:
 *   { type: 'order', order }                   a street is given: order { street, cells, cleared, count, francs }
 *   { type: 'cleared', cells: [index], francs } the blade took these cells; `francs` paid out now (0 or a step of 5)
 *   { type: 'done', cells, francs, bonus, order } the street is done: the last cells, what is still owed, the bonus
 *   { type: 'dropped' }                        the order is taken back (out of the plough, or far away)
 */
export function createSnowJob({ streets, rnd = Math.random }) {
  let order = null, wait = 1, last = null;
  const hits = [];
  return {
    get order() { return order; },
    /** The share of the order's street that is cleared */
    get share() { return order && order.cells.length ? order.count / order.cells.length : 0; },
    step(dt, p) {
      if (!p.ploughing) {
        if (!order) return null;
        order = null; wait = 1;
        return { type: 'dropped' };
      }
      if (!order) {
        wait -= dt;
        if (wait > 0) return null;
        const street = pickStreet(streets, p, rnd, last);
        if (!street) { wait = 10; return null; }
        const cells = streetCells(street);
        order = { street, cells, cleared: new Uint8Array(cells.length), count: 0, francs: 0, owed: 0 };
        last = street;
        return { type: 'order', order };
      }
      if (toStreet(order.street, p) > SNOW.drop) { order = null; wait = 1; return { type: 'dropped' }; }
      if (!(p.speed > SNOW.minSpeed)) return null;
      const fx = Math.sin(p.heading), fz = Math.cos(p.heading);
      const bx = p.x + fx * SNOW.bladeAhead, bz = p.z + fz * SNOW.bladeAhead;
      const along = SNOW.cell / 2 + 0.6, across = SNOW.bladeHalf + SNOW.reach;
      hits.length = 0;
      for (let i = 0; i < order.cells.length; i++) {
        if (order.cleared[i]) continue;
        const c = order.cells[i], dx = c.x - bx, dz = c.z - bz;
        if (Math.abs(dx) > 8 || Math.abs(dz) > 8) continue;
        if (Math.abs(dx * fx + dz * fz) <= along && Math.abs(dx * fz - dz * fx) <= across) { order.cleared[i] = 1; hits.push(i); }
      }
      if (!hits.length) return null;
      order.count += hits.length;
      order.owed += hits.length * SNOW.cell * SNOW.perMetre;
      let francs = Math.floor(order.owed / 5) * 5;
      order.owed -= francs;
      if (order.count >= order.cells.length * SNOW.goal) {
        francs += round5(order.owed);
        order.francs += francs + SNOW.bonus;
        const done = order;
        order = null; wait = SNOW.pause;
        return { type: 'done', cells: [...hits], francs, bonus: SNOW.bonus, order: done };
      }
      order.francs += francs;
      return { type: 'cleared', cells: [...hits], francs };
    },
    /** A mission starts: the order is dropped without a word */
    cancel() { order = null; wait = 1; }
  };
}

// --- The finds -------------------------------------------------------------------------------------------------------
export const FINDS_KEY = KEYS.finds;
export const FINDS_VERSION = 1;
export const FINDS = {
  crystal: { days: 4, reach: 2.8, show: 900 } // (reach: m to walk over it; show: m it is drawn from)
};
/** What a crystal at `h` metres above sea is worth: 40 francs at 2000 m and below, 10 more every 80 m, at most 200 */
export const crystalFrancs = (h) => clamp(Math.round((40 + (h - 2000) / 8) / 10) * 10, 40, 200);

export const kindOfSite = () => 'crystal';

// (a small hash of a text, for offsets that are the same at every start)
function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

/** The crystals: one at each of `summits` ([{ name, x, z, h }], js/names.js), a few metres beside the top:
 *  [{ id, kind: 'crystal', name, x, z, francs }] */
export function crystalSites(summits) {
  const seen = new Set();
  const sites = [];
  for (const s of summits) {
    const id = `c${Math.round(s.x)}_${Math.round(s.z)}`.replace(/-/g, 'm');
    if (seen.has(id)) continue;
    seen.add(id);
    const a = hash(id) * Math.PI * 2;
    sites.push({ id, kind: 'crystal', name: s.name, x: s.x + Math.sin(a) * 4, z: s.z + Math.cos(a) * 4, francs: crystalFrancs(s.h) });
  }
  return sites;
}

const SITE_KEY = /^c[a-z0-9_-]{1,40}$/i;

/** What was picked up when, tidied: { [site id]: game day } */
export function cleanFinds(raw) {
  const got = {};
  if (!raw || typeof raw !== 'object' || raw.v !== FINDS_VERSION || !raw.got || typeof raw.got !== 'object') return got;
  for (const [id, day] of Object.entries(raw.got)) if (SITE_KEY.test(id) && Number.isInteger(day)) got[id] = day;
  return got;
}

/** Whether the site lies there on game day `day`: never picked up, or long enough ago (or the clock was set back) */
export function siteThere(got, site, day) {
  const at = got[site.id];
  return !Number.isInteger(at) || day < at || day - at >= FINDS[site.kind].days;
}

/** The finds kept in `storage` */
export function createFindsStore(storage) {
  let got = {};
  try { got = cleanFinds(JSON.parse(storage?.getItem(FINDS_KEY) || 'null')); } catch { got = {}; }
  return {
    get got() { return got; },
    there(site, day) { return siteThere(got, site, day); },
    /** The site picked up on game day `day`: kept, and what has grown back since is forgotten */
    take(site, day) {
      const next = { [site.id]: day };
      for (const [id, at] of Object.entries(got)) if (id !== site.id && day >= at && day - at < FINDS[kindOfSite(id)].days) next[id] = at;
      got = next;
      try { storage?.setItem(FINDS_KEY, JSON.stringify({ v: FINDS_VERSION, got })); } catch { /* (storage full or off) */ }
    }
  };
}

/** The sites in cells of `cell` metres, for the few that are near: near(x, z, radius, out) fills `out` and returns it;
 *  add(site) puts one more in */
export function siteGrid(sites, cell = 128) {
  const cells = new Map();
  const key = (ix, iz) => ix * 100003 + iz;
  let count = 0;
  const add = (s) => {
    const k = key(Math.floor(s.x / cell), Math.floor(s.z / cell));
    (cells.get(k) || cells.set(k, []).get(k)).push(s);
    count++;
  };
  for (const s of sites) add(s);
  return {
    add,
    get count() { return count; },
    near(x, z, radius, out = []) {
      out.length = 0;
      const x0 = Math.floor((x - radius) / cell), x1 = Math.floor((x + radius) / cell);
      const z0 = Math.floor((z - radius) / cell), z1 = Math.floor((z + radius) / cell);
      for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
        const list = cells.get(key(ix, iz));
        if (!list) continue;
        for (const s of list) if (Math.hypot(s.x - x, s.z - z) <= radius) out.push(s);
      }
      return out;
    }
  };
}

// --- The words (with their German, js/messages.js) ---------------------------------------------------------------------
/** The note on getting into a taxi */
export const onDutyText = () => msg('On duty as a taxi', 'Im Dienst als Taxi');
export const onDutySubText = () => msg('Whoever waves at the roadside wants a lift', 'Wer am Strassenrand winkt, will mit');
export const hailText = () => msg('Someone is hailing a taxi', 'Jemand winkt nach einem Taxi');
export const hailSubText = (metres) => msg('{m} m ahead · stop beside them', '{m} m voraus · halte daneben an', { m: Math.round(metres / 10) * 10 });
export const fareToText = (name) => msg('Taxi to {name}', 'Taxi nach: {name}', { name });
export const fareSubText = (distance, francs) => msg('{d} · fare {fr} · quick rides are tipped', '{d} · Fahrpreis {fr} · zügige Fahrt gibt Trinkgeld', { d: distance, fr: francsText(francs) });
export const dropText = () => msg('Stop here to set the passenger down', 'Halte hier an, der Fahrgast steigt aus');
export function paidText(total, tip) {
  return tip
    ? msg('Fare {fr}, with a tip of {tip}', 'Fahrpreis {fr}, davon {tip} Trinkgeld', { fr: francsText(total), tip: francsText(tip) })
    : msg('Fare {fr}, no tip: that took a while', 'Fahrpreis {fr}, kein Trinkgeld: Das hat gedauert', { fr: francsText(total) });
}
export const fareLostText = () => msg('The passenger got out: no fare', 'Der Fahrgast ist ausgestiegen: kein Fahrpreis');
export const hailGoneText = () => msg('The passenger found another taxi', 'Der Fahrgast hat ein anderes Taxi gefunden');
export const crystalText = (name, francs) => msg('Rock crystal from {name} · {fr}', 'Bergkristall: {name} · {fr}', { name, fr: francsText(francs) });

const clock = (seconds) => { const t = Math.max(0, Math.ceil(seconds)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
// The panel at the wheel of the bus (js/side-income-world.js): beside the line's number where it goes and the seconds
// left to be on time (`left` <= 0: late); under the next stop what to do, and what comes after it
export const busToText = (to) => msg('to {to}', 'nach {to}', { to });
export const busTimeText = (left) => (left > 0 ? msg('on time: {t}', 'pünktlich: {t}', { t: clock(left) }) : msg('late', 'verspätet'));
export const BUS_STATES = {
  next: () => msg('Next stop', 'Nächster Halt'),
  stop: () => msg('Stop here', 'Hier anhalten'),
  open: () => msg('Doors open, wait', 'Türen offen, warten'),
  go: () => msg('Drive on', 'Weiterfahren'),
  off: () => msg('Off the line', 'Dienstfahrt')
};
/** After the next stop: the one that follows and how many are left with it (0: the next one is the terminus) */
export function busRestText(name, count) {
  if (!count) return msg('terminus', 'Endstation');
  return msg(count === 1 ? 'then {name}, the terminus' : 'then {name} · {n} more stops', (p) => (p.n === 1 ? `dann ${p.name}, Endstation` : `dann ${p.name} · noch ${p.n} Halte`), { name, n: count });
}
export const busPassedText = (count) => msg(count === 1 ? 'Stop left out' : '{n} stops left out', (p) => (p.n === 1 ? 'Halt ausgelassen' : `${p.n} Halte ausgelassen`), { n: count });
/** A stop's name as the panel and the driver's screen have room for it: without the town, and without the quarter when
 *  it is long ('Davos Platz, Tobelmühlestrasse' -> 'Tobelmühlestrasse') */
export function stopName(name) {
  const short = String(name).replace(/^Davos (?=\S)/, '').replace(/\/Abzw\..*$/, ''), [place, stop] = short.split(/,\s*/);
  return stop && (short.length > 20 || place === 'Dischma') ? stop : short;
}
/** What a stop served brought in ({ total, onTime, terminus, bonus, skipped }), short enough for the panel */
export function busPaidText(ev) {
  const fr = francsText(ev.total);
  if (ev.terminus) return msg('Wage {fr}, terminus bonus {b}', 'Lohn {fr}, davon {b} Endstation', { fr, b: francsText(ev.bonus) });
  if (ev.skipped) return msg(ev.skipped === 1 ? 'Wage {fr}, {n} stop left out' : 'Wage {fr}, {n} stops left out', (p) => `Lohn ${p.fr}, ${p.n === 1 ? '1 Halt' : `${p.n} Halte`} ausgelassen`, { fr, n: ev.skipped });
  return ev.onTime ? msg('Wage {fr}, on time', 'Lohn {fr}, pünktlich', { fr }) : msg('Wage {fr}, late', 'Lohn {fr}, verspätet', { fr });
}
export const busLeftText = () => msg('Shift over: the bus stands where you left it', 'Dienst beendet: Der Bus steht, wo du ihn verlassen hast');
export const snowOrderText = (name) => msg('Clear the snow: {name}', 'Schnee räumen: {name}', { name });
export const snowWayText = (distance) => msg('{d} to the street · drive along it with the blade', '{d} bis zur Strasse · fahr sie mit dem Pflug ab', { d: distance });
export const snowProgressText = (share, francs) => msg('{pct} % cleared · {fr} earned', '{pct} % geräumt · {fr} verdient', { pct: Math.round(share * 100), fr: francsText(francs) });
export const snowDoneText = (name, total) => msg('{name} is clear · {fr}', '{name} ist geräumt · {fr}', { name, fr: francsText(total) });
export const snowDoneSubText = (bonus) => msg('with {fr} bonus for the whole street', 'davon {fr} Zuschlag für die ganze Strasse', { fr: francsText(bonus) });
export const snowSummerText = () => msg('No snow to clear in summer', 'Im Sommer gibt es keinen Schnee zu räumen');
