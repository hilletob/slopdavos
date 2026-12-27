import { routePoint } from './rhb-route.js';
import { isWinter } from './season.js';
import { LIFT_PLACES, TRAIN_STOPS, busClip } from './voice-lines.js';
import { Voices } from './voices.js';

// js/announcements.js
// When the valley's loudspeakers speak: on a platform before a train comes in that stops there, in the train, ridden or driven, as it sets off for the next station and again before it,
// in the line bus the player drives after each stop, in the cabins and funiculars at the
// start, half way and before the station, and the slogans at the Postplatz during the WEF. What is said: js/voice-lines.js.

const AHEAD = [130, 340]; // m before the stop: the train is announced between these
const HEAR = 95, NEAR = 22; // m from the platform's edge: nothing is heard beyond, all of it within
const UNIT_LENGTH = 76; // m of platform before the front's stop: a loudspeaker everywhere along it
const POSTPLATZ = { x: -656.5, z: 266.5, reach: 85, near: 14, hours: [10, 18] };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** How loud over `d` m, 1 within `near`, 0 at `reach` */
export const loudness = (d, near, reach) => clamp(1 - (d - near) / (reach - near), 0, 1) ** 2;

/** The train about to come in where somebody stands at (x, z): { t, dir, key, distance() } or null. rhb: js/rhb.js */
export function trainComing(rhb, x, z) {
  for (const t of rhb?.trains || []) {
    const left = t.nextStop - t.s;
    if (t.off > 0 || t.manual || t.dwell > 0 || !(left > AHEAD[0] && left < AHEAD[1]) || t.speed < 4) continue;
    const at = t.nextStop, key = `${t.dir}|${Math.round(at)}`, d = platformDistance(rhb, t.dir, at, x, z);
    if (d < HEAR * 0.8) return { t, dir: t.dir, key, at };
  }
  return null;
}
const _a = {}, _b = {};
/** From (x, z) to the platform a train stops at with its front at `s` */
export function platformDistance(rhb, dir, s, x, z) {
  const route = rhb.line[dir], a = routePoint(route, s, _a), b = routePoint(route, Math.max(0, s - UNIT_LENGTH), _b);
  const dx = b.x - a.x, dz = b.z - a.z, u = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(x - a.x - dx * u, z - a.z - dz * u);
}

/** What the cabin's loudspeaker says next on a ride: an id, or null. `said`: a Set of what this ride has heard */
export function cabinLine(ride, said, { t, left, share, winter }) {
  const { line, to } = ride;
  if (line.kind === 'chair' || line.kind === 'tow' || ride.state !== 'ride') return null;
  const place = LIFT_PLACES[line.stops[to].name], next = place && `lift-next-${place}`;
  if (!said.has('welcome')) return t > 1.6 ? (said.add('welcome'), /^Schatzalp-Bahn/.test(line.id) ? 'lift-welcome-schatzalp' : 'lift-welcome') : null;
  if (next && !said.has('next') && left < 16 && t > 9) { said.add('next'); return next; }
  // (only a longer ride up has the time for it)
  if (!said.has('tip') && to === 'top' && share > 0.4 && left > 32 && t > 14) { said.add('tip'); return winter ? 'lift-tip-winter' : 'lift-tip-summer'; }
  return null;
}

const NEXT_AT = 620, LONG = 1500, OFF = [3, 2]; // m before the station it is said again, after a leg longer than that; m/s it has got going, s after that at the soonest
/** In the train the player rides in or drives: the clip of the station it is on its way to (as the bus's), or null. `said`: the stop it was said for */
export function stationAhead(t, said, rolling) {
  const stop = t?.leg?.stop, left = stop ? stop.s - t.s : Infinity;
  if (!stop || t.off > 0 || t.dwell > 0 || stop.s === said || left < 60 || t.speed < OFF[0] || rolling < OFF[1]) return null;
  return TRAIN_STOPS[stop.name] ? `train-next-${TRAIN_STOPS[stop.name].id}` : null;
}

export function createAnnouncements({ audio, rhb, lifts, eventWorld, clock, lang, missions = null, passenger = () => null, bus = () => null }) {
  const voices = new Voices(audio, lang), told = new Map(); // (train -> the stop it was announced at)
  let check = 0, platform = null, turn = 0, ride = null, cabin = null, inside = null, saidStop = null, again = null, rolling = 0, busJob = null, busSaid = null, busWait = 0, demo = null, nextCall = 2, slogan = 0;

  function trains(p, mode) {
    if (platform) {
      if (platform.voice?.over) platform = null;
      else if (platform.voice) platform.voice.gain(loudness(platformDistance(rhb, platform.dir, platform.at, p.x, p.z), NEAR, HEAR));
      return;
    }
    if (mode === 'rhb' || mode === 'helicopter' || !rhb?.line) return;
    const c = trainComing(rhb, p.x, p.z);
    if (!c) return;
    voices.load('train-');
    if (told.get(c.t) === c.key) return;
    const id = `train-${c.dir}-${turn % 2}`, gain = loudness(platformDistance(rhb, c.dir, c.at, p.x, p.z), NEAR, HEAR);
    if (!voices.has(id) || !voices.live) return;
    told.set(c.t, c.key); turn++;
    voices.chime(gain);
    platform = { dir: c.dir, at: c.at, voice: voices.say(id, 'platform', { gain, outside: true, after: 1.15 }) };
    if (!platform.voice) platform = null;
  }

  function cabins(dt) {
    const r = lifts?.ride;
    if (!r || r !== ride?.r || r.to !== ride.to) { // (off it, another one, or back down in the same car)
      if (ride && !r) cabin?.stop();
      ride = r ? { r, to: r.to, t: 0, said: new Set() } : null;
      if (r && r.line.kind !== 'chair' && r.line.kind !== 'tow') voices.load('lift-');
    }
    if (!ride || r.state !== 'ride') return;
    ride.t += dt;
    if (cabin && !cabin.over) return;
    if (!voices.has('lift-welcome')) return;
    const id = cabinLine(r, ride.said, { t: ride.t, left: r.line.left(r.k, r.to) / (lifts.pace || 1), share: r.line.share(r.k, r.from, r.to), winter: isWinter() });
    if (id) cabin = voices.say(id, 'cabin', { gain: 0.8 });
  }

  function train(dt) {
    const t = passenger();
    if (!t) { if (inside && saidStop !== null) inside.stop(); saidStop = again = null; rolling = 0; return; }
    voices.load('train-');
    rolling = t.speed > OFF[0] ? rolling + dt : 0;
    if (inside && !inside.over) return;
    const near = again !== null && again === t.leg?.stop?.s && again - t.s < NEXT_AT;
    const id = stationAhead(t, near ? null : saidStop, rolling);
    if (!id || !voices.has(id)) return;
    inside = voices.say(id, 'vehicle', { gain: 0.9 });
    if (inside) { saidStop = t.leg.stop.s; again = !near && saidStop - t.s > LONG ? saidStop : null; }
  }
  /** The bus one drives on its line: each stop as one sets off for it */
  function stops(dt, p) {
    const b = bus(), line = b?.active ? b.job.line : null;
    if (!line || line.next >= line.stops.length) { busJob = null; return; }
    voices.load('bus-');
    const key = `${line.ref}|${line.to}|${line.next}`;
    if (key !== busJob) { busJob = key; busWait = 1.6; }
    if (key === busSaid || (inside && !inside.over) || Math.abs(p.speed || 0) < 2.5 || (busWait -= dt) > 0) return;
    const id = busClip(line.stops[line.next].name);
    if (!voices.has(id)) return;
    inside = voices.say(id, 'vehicle', { gain: 0.9 }); busSaid = key;
  }

  function square(dt, p) {
    const now = eventWorld?.now, hour = clock.minute / 60, d = Math.hypot(p.x - POSTPLATZ.x, p.z - POSTPLATZ.z);
    const on = now?.event.id === 'wef' && now.phase === 'on' && hour >= POSTPLATZ.hours[0] && hour < POSTPLATZ.hours[1] && d < POSTPLATZ.reach && !missions?.active;
    const gain = on ? loudness(d, POSTPLATZ.near, POSTPLATZ.reach) : 0;
    if (demo && !demo.over) { demo.gain(gain); return; }
    if (!on) return;
    voices.load('demo-');
    if ((nextCall -= dt) > 0 || !voices.has('demo-0-call')) return;
    // one calls, all answer; three rounds of it, then a pause
    const i = slogan % 5;
    nextCall = 99;
    demo = voices.say(`demo-${i}-call`, 'megaphone', {
      gain, outside: true,
      done() {
        demo = voices.say(`demo-${i}-answer`, 'crowd', { gain: loudness(Math.hypot(at.x - POSTPLATZ.x, at.z - POSTPLATZ.z), POSTPLATZ.near, POSTPLATZ.reach), outside: true, after: 0.1 });
        slogan++; nextCall = slogan % 3 ? 0.9 : 11;
      }
    });
    if (!demo) nextCall = 3;
  }

  const at = { x: 0, z: 0 };
  return {
    voices,
    /** p: the player's entity's position, `speed` its speed */
    update(dt, p, mode, speed = 0) {
      at.x = p.x; at.z = p.z; at.speed = speed;
      cabins(dt);
      if ((check += dt) < 0.2) return;
      const step = check; check = 0;
      trains(p, mode); train(step); stops(step, at); square(step, p);
    }
  };
}
