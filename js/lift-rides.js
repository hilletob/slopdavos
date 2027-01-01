import { liftOpen } from './lift-hours.js';
import { LIFT_NAMES, LIFT_STOPS } from './lift-stops-data.js';
import { LIFT_EXITS } from './lift-exits-data.js';
import { onWay, waysOf } from './lift-exits.js';
import { msg } from './messages.js';

// js/lift-rides.js
// Riding the lifts: where one gets on (js/lift-stops-data.js), which chair or car takes the player, how long until then, and
// when one gets off. No three.js and no DOM here: js/controllers.js has the mode ('lift', the entity rides in the seat),
// js/gta.js the prompt, the keys and the way off, js/lift-figure.js the figure in the seat, js/lift-lines.js and
// js/bergbahnen.js the lifts themselves. They run by the clock whether anybody rides or not; a ride only looks where its
// vehicle is, keeps the others off it (entry.taken) and may let its own line, and no other, run faster (`boost`).
//  - The circulating lifts (chairs, the Rinerhorn's cabins) never stop: the next one that comes round the wheel takes the
//    player, and lets go of them at the other end by itself.
//  - The shuttles (funiculars, tramways) dwell at the stations: when neither car stands there, a fade brings one; one
//    gets off when it stands again, or stays on and rides back.
//  - The Parsennbahn's stations are rooms (js/parsenn-rooms-data.js): on foot one boards and leaves it on the platform
//    (`inside` of a stop), on skis at the spot outside. (A line whose ends lie in tunnels where its cars are not drawn:
//    a ride begins where it comes into the open, and ends behind a fade where the last bore begins.)
//  - The T-bars take whoever comes on skis or a board, up only: the bar is brought behind a fade, the player is pulled
//    TOW.lead m behind its hanger over the snow (js/lift-tows.js draws the bar), and lets go where the others do.

export const STOP_REACH = 9; // m from the spot to the prompt
const WHEEL_REACH = 6; // m from where the chairs take one on
const GEAR_REACH = 22, GEAR_WHEEL = 14; // the same two on skis: one glides up to a lift, and does not step about in front of it
export const TOW = { load: 10.5, lead: 3.2, side: 0.33 }; // m from the wheel to where one gets on; behind the hanger; left of the bar's stem (js/lift-tows.js LOAD, LEAD, APART)
export const PATIENCE = 9; // s: a longer wait is faded over
export const HURRY = 6; // times as fast while the key is held
const LOAD = 3.5; // m after the wheel: where one sits down
const OFF = 4; // m before the other wheel: where one gets up
const LEAD = 1.2; // s: a chair nearer than that has gone by
const DWELL = 3; // s a car still stands once the player is on board
const CLEAR = 10; // m out of the tunnel: where a ride begins there
const PLATFORM = 4.2; // m from a platform's line inside a station
const CLIMB = 8; // m: up or down from the spot, and one is not at it

const mod = (a, n) => ((a % n) + n) % n;
/** How far (x, z) is from a room's boarding line `a` → `b` ([x, z, y]) and how high that is there */
function onPlatform({ a, b }, x, z) {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return { d: Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z), y: a[2] + (b[2] - a[2]) * t };
}
const timesOf = (fast) => (fast === true ? HURRY : fast || 1);
const other = (end) => (end === 'valley' ? 'top' : 'valley');

/** A circulating lift: `c` of LIFT_CONTROLS */
function loopLine(id, name, stops, c, kind) {
  const { clock, parts, loopLen: len, spacing, count } = c, up = parts.up, down = up + parts.arc;
  const load = { valley: c.clockAt(LOAD), top: c.clockAt(down + LOAD) }, off = { top: c.clockAt(up - OFF), valley: c.clockAt(down + parts.down - OFF) };
  const time = (k) => mod(clock.t + k * spacing, len), p = {};
  return {
    id, name, stops, kind, circulates: true, drop: c.drop, seats: c.seats,
    pylons: (c.nodes || []).filter((q) => q.kind === 'pylon'), beside: (c.gauge || 0) / 2, // (where it rumbles over the rollers: js/announcements.js)
    running: () => c.running() && clock.speed > 0,
    /** Seconds until the next vehicle takes one on at `end` */
    wait(end) { const gap = mod(load[end] - clock.t, spacing) / clock.speed; return gap < LEAD ? gap + spacing / clock.speed : gap; },
    take(end) {
      const k = mod(Math.round((load[end] - this.wait(end) * clock.speed - clock.t) / spacing), count);
      c.entry(k).taken = true;
      return k;
    },
    free(k) { c.entry(k).taken = false; clock.boost = 1; },
    boost(on) { clock.boost = timesOf(on); },
    /** The whole loop turned on, behind a fade, so that vehicle `k` comes in `s` seconds */
    bring(k, end, s) { clock.t = mod(load[end] - s * clock.speed - k * spacing, len); },
    /** Seconds until vehicle `k` has the player on board; until it lets go of them */
    until(k, end) { const s = mod(load[end] - time(k), len); return (s > len / 2 ? 0 : s) / clock.speed; },
    left(k, to) { const s = mod(off[to] - time(k), len); return (s > len * 0.75 ? 0 : s) / clock.speed; },
    share(k, from, to) { return 1 - Math.min(1, this.left(k, to) * clock.speed / mod(off[to] - load[from], len)); },
    skip(k, to) { clock.t = mod(off[to] - k * spacing, len); },
    /** Where the player stands waiting: { x, z, yaw } */
    spot(end) { c.where(load[end], p); return { x: p.x, z: p.z, yaw: Math.atan2(p.dx, p.dz) }; },
    seat(k, to, out) {
      const en = c.entry(k);
      c.where(time(k), p);
      return Object.assign(out, { x: en.px, y: en.py, z: en.pz, heading: en.yaw, pitch: en.pitch, climb: Math.atan2(p.dy, Math.hypot(p.dx, p.dz)), hidden: false, along: Math.min(1e3, p.end) });
    }
  };
}

/** A T-bar: `c` of LIFT_CONTROLS, `c.tow` its towLine() */
function towLift(id, name, c) {
  const { clock, parts, loopLen: len, spacing, count, tow } = c, p = {}, load = { valley: TOW.load + TOW.lead }, off = { top: tow.off };
  const at = (s, side, o = {}) => { c.place(Math.max(0, Math.min(parts.up, s)), p); const l = Math.hypot(p.dx, p.dz) || 1; return Object.assign(o, { x: p.x - (p.dz / l) * side, z: p.z + (p.dx / l) * side, yaw: Math.atan2(p.dx, p.dz) }); }; // (`side` m to the right)
  // set down a few metres on where the others ski off to the run; else aside of the track
  const foot = at(TOW.load - 1, 1.9), way = waysOf(id)[0], end = way ? onWay(way, 7, 0, {}) : at(tow.off - TOW.lead + 3, 3), time = (k) => mod(clock.t + k * spacing, len);
  const stops = { valley: { x: foot.x, z: foot.z, heading: foot.yaw, name: null }, top: { x: end.x, z: end.z, heading: way ? Math.atan2(end.tx, end.tz) : end.yaw - 1.2, name: null } };
  return {
    id, name, stops, kind: 'tow', circulates: true, gearOnly: true, drop: 0, seats: 0,
    running: () => c.running() && clock.speed > 0 && !clock.worked,
    wait(end) { return mod(load[end] - clock.t, spacing) / clock.speed; },
    take(end) { const k = mod(Math.round((load[end] - this.wait(end) * clock.speed - clock.t) / spacing), count); c.entry(k).taken = true; return k; },
    free(k) { c.entry(k).taken = false; clock.boost = 1; },
    boost(on) { clock.boost = timesOf(on); },
    bring(k, end, s) { clock.t = mod(load[end] - s * clock.speed - k * spacing, len); },
    until(k, end) { const s = mod(load[end] - time(k), len); return (s > len / 2 ? 0 : s) / clock.speed; },
    left(k, to) { const s = mod(off[to] - time(k), len); return (s > len * 0.75 ? 0 : s) / clock.speed; },
    share(k, from, to) { return 1 - Math.min(1, this.left(k, to) * clock.speed / (off.top - load.valley)); },
    skip(k, to) { clock.t = mod(off[to] - k * spacing, len); },
    spot: () => at(TOW.load, -TOW.side),
    seat(k, to, out) {
      const s = time(k) - TOW.lead;
      at(s, -TOW.side, out);
      return Object.assign(out, { heading: out.yaw, pitch: 0, hidden: false, along: Math.max(0, Math.min(s, off.top - s)) });
    }
  };
}

/** A line with two cars on one rope. `run` its shuttle (js/lift-track.js), `car(k, out, up)` where one stands in car k (0: the
 *  one that climbs as run.s grows) on the way up or down: { x, y, z, heading (uphill), climb, hidden }; `bores` { valley, top }: m of tunnel at the ends */
function shuttleLine(id, name, stops, run, { kind, car, cars = 2, running = () => true, bores = {} }) {
  const len = run.len, place = {};
  const share = (k) => (k ? 1 - run.s / len : run.s / len); // (of the way up)
  const stands = () => run.v === 0 && (run.s < 0.5 || run.s > len - 0.5);
  const at = (end) => { const low = run.s < len / 2; return cars < 2 || (end === 'valley') === low ? 0 : 1; };
  const here = (end) => cars > 1 || (end === 'valley') === (run.s < len / 2); // (a single car stands at one end only) // the car nearer to that end
  const inBore = (k, end) => { const m = (bores[end] || 0) / len; return m > 0 && (end === 'valley' ? share(k) < m : share(k) > 1 - m); };
  const put = (k, up) => { run.s = Math.max(0, Math.min(1, k ? 1 - up : up)) * len; run.v = run.a = run.wait = 0; };
  return {
    id, name, stops, kind, circulates: false, drop: 0, seats: 0,
    running: () => running() && !run.held,
    wait(end) { return stands() && here(end) && run.wait > 1.5 && !bores[end] ? 0 : Infinity; },
    take(end) {
      const k = at(end);
      run.wait = Math.min(run.wait, DWELL);
      run.ridden = true; // (it goes on past its hours with the player in it)
      return k;
    },
    free() { run.boost = 1; run.ridden = false; },
    boost(on) { run.boost = timesOf(on); },
    bring(k, end, s) {
      const top = end === 'top', bore = bores[end] ? (bores[end] + CLEAR) / len : 0; // (the camera behind it in the open too)
      put(k, top ? 1 - bore : bore);
      run.dir = (k === 0) === top ? -1 : 1;
      if (bore) run.v = run.dir * 3; else run.wait = s; // (out of the tunnel it comes rolling)
    },
    until: () => 0,
    left(k, to) { return ((to === 'top' ? 1 - share(k) : share(k)) * len) / run.vmax; },
    share(k, from, to) { return to === 'top' ? share(k) : 1 - share(k); },
    /** Whether car `k` stands in the station at `end`; whether it runs into the tunnel before it */
    there(k, end) { return stands() && here(end) && run.wait > 0 && at(end) === k; },
    bored: (k, to) => inBore(k, to),
    skip(k, to) { put(k, to === 'top' ? 1 : 0); run.dir = run.s > len / 2 ? -1 : 1; run.wait = run.dwell; },
    seat(k, to, out) {
      const turned = to === 'valley';
      car(k, place, !turned); // (one looks the way it goes)
      return Object.assign(out, { x: place.x, y: place.y, z: place.z, heading: turned ? place.heading + Math.PI : place.heading, pitch: 0, climb: turned ? -place.climb : place.climb, hidden: !!place.hidden, tunnel: !!place.tunnel, along: Math.max(0, Math.min(share(k) * len - (bores.valley || 0), (1 - share(k)) * len - (bores.top || 0))) });
    }
  };
}

/** The lines one can ride, from the lifts' handles (js/lift-lines.js LIFT_CONTROLS, TRAM_CONTROLS, js/bergbahnen.js
 *  FUNICULAR_CONTROLS), the T-bars with them; `nameOf(id)` the map's name. A lift that is not built (or not on the map) is left out. */
export function liftLines({ loops, trams, funiculars, nameOf, stops = LIFT_STOPS, open = liftOpen }) {
  const out = [];
  for (const [id, ends] of Object.entries(stops)) {
    const name = LIFT_NAMES[id] || nameOf(id) || id, loop = loops.get(id), tram = trams.get(id), f = funiculars.get(id);
    if (loop) out.push(loopLine(id, name, ends, loop, loop.seats ? 'chair' : 'gondola'));
    else if (tram) {
      out.push(shuttleLine(id, name, ends, tram, {
        kind: 'tram', cars: tram.cars, running: tram.running,
        car(k, o) { const en = tram.entry(k); Object.assign(o, { x: en.px, y: en.py - tram.drop, z: en.pz, heading: en.yaw + (k ? Math.PI : 0), climb: en.climb || 0, hidden: false }); }
      }));
    } else if (f) {
      const p = {}, first = f.bores[0], last = f.bores.at(-1), end = f.paths[0].len;
      out.push(shuttleLine(id, name, ends, f.run, {
        kind: 'funicular',
        // (12 m more: js/bergbahnen.js draws a car as soon as an end of it is that near to the portal)
        bores: f.walked ? {} : { valley: first && first[0] < 5 ? first[1] + 2 : 0, top: last && last[1] > end - 5 ? end - last[0] + 2 : 0 },
        car(k, o, up) { f.stand(k, up, p); Object.assign(o, { x: p.x, y: p.y, z: p.z, heading: Math.atan2(p.dx, p.dz), climb: Math.atan2(p.dy, Math.hypot(p.dx, p.dz)), hidden: p.hidden, tunnel: !!p.tunnel }); }
      }));
    }
  }
  for (const [id, c] of loops) if (c.tow && LIFT_EXITS[id]) out.push(towLift(id, nameOf(id) || id, c));
  for (const line of out) line.open = (end) => open(line.id, end); // (its hours: js/lift-hours.js)
  return out;
}

/**
 * The rides. `lines` of liftLines(), `ground(x, z)` the ground's height.
 * One ride at a time: `ride` { line, from, to, k, state } with state 'wait' (for the chair), 'ride', 'there' (the car stands in
 * the station: one may get off) and 'off' (one has to: js/gta.js sets the player down at ride.to).
 */
export function createLiftRides({ lines, ground }) {
  let ride = null, fast = false;
  const spot = {}, at = {};

  /** What one could board at (x, y, z): { line, end, to, distance } the nearest, or null. `gear`: on skis or a board, which
   *  go up only (down there is the piste, and off the skis one can ride down); without, no T-bar (`gearless`: it is named all
   *  the same, for the prompt to say so). `closed`: only what does not run at this hour, for the same reason */
  function boardable(x, y, z, { gear = false, gearless = false, closed = false } = {}) {
    let best = null;
    for (const line of lines) {
      if (line.gearOnly && !gear && !gearless) continue;
      for (const end of ['valley', 'top']) {
        if ((gear || line.gearOnly) && end === 'top') continue;
        if ((line.open?.(end) ?? true) === closed) continue;
        const stop = line.stops[end];
        const room = gear ? null : stop.inside, q = room && onPlatform(room, x, z);
        let distance = room ? q.d : Math.hypot(x - stop.x, z - stop.z), near = distance <= (room ? room.r ?? PLATFORM : Math.max(stop.r ?? STOP_REACH, gear ? GEAR_REACH : 0));
        if (!near && !room && line.circulates && distance < 40) { const p = (at[line.id + end] ??= line.spot(end)), d = Math.hypot(x - p.x, z - p.z); if (d < (gear ? GEAR_WHEEL : WHEEL_REACH)) { near = true; distance = Math.min(distance, d); } }
        if (!near || (room ? Math.abs(q.y - y) > 2.2 : Math.abs(ground(stop.x, stop.z) - y) > CLIMB) || !line.running()) continue;
        // (where two lines meet, the one that goes on up)
        const score = distance + (end === 'top' && !room ? 20 : 0);
        if (!best || score < best.score) best = { line, end, to: other(end), distance, score };
      }
    }
    return best;
  }

  /** On foot at the door of a station whose lift one boards inside: { line, end, distance } or null */
  function doorway(x, y, z) {
    for (const line of lines) for (const end of ['valley', 'top']) {
      const stop = line.stops[end], distance = Math.hypot(x - stop.x, z - stop.z);
      if (stop.inside && distance <= (stop.r ?? STOP_REACH) && Math.abs(ground(stop.x, stop.z) - y) < 2.5 && line.running() && (end === 'valley' || line.stops.valley.name !== stop.name)) return { line, end, distance };
    }
    return null;
  }

  /** Whether getting on wants a fade: a long wait; a gondola always (its platform is no ground to stand and wait on), and a
   *  T-bar (the next bar is somebody else's, who already stands there) */
  const fades = ({ line, end }) => line.kind === 'gondola' || line.kind === 'tow' || line.wait(end) > PATIENCE;

  /** Gets on. `soon`: the vehicle is brought (behind a fade: the caller's) */
  function board({ line, end }, { soon = false } = {}) {
    leave();
    const k = line.take(end);
    if (soon) line.bring(k, end, line.kind === 'gondola' ? 0 : line.circulates ? 2.5 : DWELL);
    ride = { line, from: end, to: other(end), k, state: line.circulates ? 'wait' : 'ride', stood: !line.circulates };
    fast = false;
    return ride;
  }
  /** Lets go of the vehicle (off it, or out of the mode by a mission or a teleport) */
  function leave() {
    if (!ride) return;
    ride.line.free(ride.k);
    ride = null;
    fast = false;
  }

  /** Every frame of the mode, after the lifts have moved */
  function update() {
    if (!ride || ride.state === 'off') return;
    const { line, k } = ride;
    if (!line.running()) { // (the season's end, a mission that takes the lift over: off at the nearer station)
      if (ride.state === 'wait' || line.share(k, ride.from, ride.to) < 0.5) ride.to = ride.from;
      ride.state = 'off';
    } else if (line.circulates) {
      if (ride.state === 'wait' && line.until(k, ride.from) <= 0) ride.state = 'ride';
      if (ride.state === 'ride' && line.left(k, ride.to) <= 0) ride.state = 'off';
    } else if (line.bored(k, ride.to)) ride.state = 'off', ride.dark = true;
    else if (line.there(k, ride.to)) { ride.state = 'there'; ride.stood = true; }
    else if (ride.state === 'there') { ride.state = 'ride'; [ride.from, ride.to] = [ride.to, ride.from]; ride.line.boost(false); }
    line.boost(ride.state === 'ride' ? fast : false);
  }

  /** Where the player is: { x, y, z, heading, pitch, climb, hidden, along (m from the nearer end), kind, pose } or null */
  function seat() {
    if (!ride) return null;
    const { line, k, to, from, state } = ride;
    if (state === 'wait') {
      const p = line.spot(from);
      return Object.assign(spot, { x: p.x, y: ground(p.x, p.z), z: p.z, heading: p.yaw, pitch: 0, climb: 0, hidden: false, along: 0, kind: line.kind, pose: 'wait' });
    }
    line.seat(k, to, spot);
    spot.kind = line.kind;
    spot.pose = line.kind === 'chair' ? 'sit' : line.kind === 'tow' ? 'tow' : 'stand';
    if (line.kind === 'tow') { // (on the snow, as steep as it is)
      const fx = Math.sin(spot.heading), fz = Math.cos(spot.heading);
      spot.y = ground(spot.x, spot.z);
      spot.climb = Math.atan2(ground(spot.x + fx * 1.2, spot.z + fz * 1.2) - ground(spot.x - fx * 1.2, spot.z - fz * 1.2), 2.4);
    }
    return spot;
  }

  const placeName = (line, end) => line.stops[end].name || (end === 'top' ? msg('Top station', 'Bergstation') : msg('Valley station', 'Talstation'));
  return {
    lines, boardable, doorway, fades, board, leave, update, seat, placeName,
    get ride() { return ride; },
    get riding() { return !!ride; },
    /** On the way: it can be hurried */
    get moving() { return ride?.state === 'ride'; },
    /** One can go straight to the other end: from the moment one has got on, still waiting for the chair too */
    get skippable() { return ride?.state === 'ride' || ride?.state === 'wait'; },
    /** (a mission's ride: so many times as fast, js/missions-pischahorn.js) */
    hurry(on) { fast = typeof on === 'number' ? on : !!on; },
    /** So many times as fast as it runs by itself, right now */
    get pace() { return ride?.state === 'ride' ? timesOf(fast) : 1; },
    skip() { if (!this.skippable) return false; ride.line.skip(ride.k, ride.to); ride.state = 'off'; return true; },
    /** Whether one may get off now (js/gta.js), and where: the stop's data */
    exit() {
      if (!ride) return null;
      const { line, state, from, to } = ride, end = state === 'wait' ? from : to;
      return { ok: state !== 'ride', stop: line.stops[end], name: placeName(line, end) };
    },
    label: () => ride?.line.name || 'Lift'
  };
}
