// js/missions-data-hike.js
// Two hikes in the east of the map (js/missions-data.js spreads HIKE_MISSIONS into MISSIONS; js/missions-hike.js has their
// runtime: the waymarks, the clock and the HUD). No three.js and no DOM in here (tests/missions-hike.test.mjs).
//
//  - schwarzhorn-sunrise: up the Flüela Schwarzhorn (3146 m) before the sun, on the tour the user recorded in the swisstopo
//    app, from the road below the Flüelapass (2333 m). The one mission whose clock moves: the dawn advances with the climb and
//    with the time taken, whichever is further, and the sun comes up when it comes up. On the summit first: you watch it rise.
//  - joeriseen: from the Wägerhus over the Jöriflüelafurgga to the Jöriseen, on the OSM paths, in daylight.
// How they are walked: a steady pace keeps up all day; a quicker one (Shift) is paid for with breath (js/missions-data-tour.js).
// Beside the path the steep ground is loose: slower, and pushed there it slides away under you. So the shortcuts between the
// zigzags (`cuts`, a stone man at either end) are for the steady, the path for the quick. The ibex and the chamois stay
// where they are if you go by them at a steady pace; on the Schwarzhorn the ibex above the path kick stones loose.
// Both score 1800 points less the seconds taken and the seconds spent off the path. The world frame is js/davos-frame.js.
import { SCHWARZHORN_ROUTE, JOERISEEN_ROUTE } from './missions-hike-routes.js';
import { minuteAtHeight, SUNRISE_HEIGHT } from './solar.js';
import { seededRandom } from './missions-data-expert.js';
import { createBreath, stepBreath } from './missions-data-tour.js';
import { msg } from './messages.js';

const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(m))} m`);
const headingTo = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);

export const HIKE = {
  full: 1800, // the points of a hike taking no time at all
  offTrail: 22, // m from the line: off the path
  stages: 7, // waypoints along the line
  reach: 14, // m: a waypoint is reached this close
  look: 90, // m along the line searched for where the walker is
  // beside the path (from `off` m) on ground steeper than `slope` (rad): loose, `pace` of the usual; pushed for `hold` s it
  // slides away, `slip` s back down at `back` m/s, and `cost` of the breath
  loose: { off: 3.5, slope: 0.42, pace: 0.9, hold: 1.6, slip: 1, back: 1.7, cost: 0.2 }
};

/** The line's cumulative lengths */
export function lineLengths(route) {
  const s = [0];
  for (let i = 1; i < route.length; i++) s.push(s[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]));
  return s;
}
/** The point at `along` m on the line */
export function pointAt(route, lengths, along) {
  const a = Math.max(0, Math.min(lengths[lengths.length - 1], along));
  let i = 1;
  while (i < lengths.length - 1 && lengths[i] < a) i++;
  const t = (a - lengths[i - 1]) / ((lengths[i] - lengths[i - 1]) || 1);
  return { x: route[i - 1][0] + (route[i][0] - route[i - 1][0]) * t, z: route[i - 1][1] + (route[i][1] - route[i - 1][1]) * t };
}
/** Where on the line the walker at (x, z) stands, searching from `from` m forward and back: { along, off } */
export function locate(route, lengths, x, z, from = 0, look = HIKE.look) {
  let best = Infinity, along = from;
  for (let i = 1; i < route.length; i++) {
    if (lengths[i] < from - look || lengths[i - 1] > from + look) continue;
    const [ax, az] = route[i - 1], dx = route[i][0] - ax, dz = route[i][1] - az, L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    const d = Math.hypot(ax + dx * t - x, az + dz * t - z);
    if (d < best) { best = d; along = lengths[i - 1] + (lengths[i] - lengths[i - 1]) * t; }
  }
  return { along, off: best };
}

/** The hike's state: what has been walked, the time and the time off the path. `cuts`: the shortcuts [from, to] (m along) */
export function createHike(route, cuts = []) {
  const lengths = lineLengths(route);
  return {
    route, lengths, total: lengths[lengths.length - 1], along: 0, furthest: 0, off: 0, offTime: 0, time: 0, arrivedAt: null,
    breath: createBreath(), lapse: null, lapses: 0, lapsedMs: 0, reached: 0, loose: false, pushedT: 0, slipT: 0, stunT: 0, slips: 0,
    cuts: cuts.map(([from, to]) => ({ from, to, a: pointAt(route, lengths, from), b: pointAt(route, lengths, to), walked: 0, taken: false }))
  };
}
export function stepHike(h, x, z, dt) {
  if (h.arrivedAt !== null) return;
  if (!h.lapse) h.time += dt;
  const step = h.x === undefined ? 0 : Math.hypot(x - h.x, z - h.z);
  h.x = x; h.z = z;
  let { along, off } = locate(h.route, h.lengths, x, z, h.furthest);
  // (out at the top of a shortcut: the zigzags between are behind you)
  for (const c of h.cuts) {
    if (h.furthest < c.from || h.furthest >= c.to) continue;
    c.walked += step;
    if (Math.hypot(x - c.b.x, z - c.b.z) < 5) { c.taken = c.walked < 1.3 * Math.hypot(c.a.x - c.b.x, c.a.z - c.b.z); along = c.to; off = 0; }
  }
  h.along = along; h.off = off;
  if (off <= HIKE.offTrail) h.furthest = Math.max(h.furthest, along);
  else h.offTime += dt;
}
/** The walk's pace, times the steady one, 0 standing in a slip or a hit. at: { push, moving, grade (along the way), slope (rad, the ground's) } */
export function stepPace(h, { push = false, moving = true, grade = 0, slope = 0 }, dt, L = HIKE.loose) {
  if (h.stunT > 0) { h.stunT = Math.max(0, h.stunT - dt); stepBreath(h.breath, { moving: false }, dt); return 0; }
  if (h.slipT > 0) { h.slipT = Math.max(0, h.slipT - dt); return 0; }
  h.loose = h.off > L.off && slope > L.slope;
  const pace = stepBreath(h.breath, { push, moving, grade }, dt);
  h.pushedT = h.loose && h.breath.pushing ? h.pushedT + dt : 0;
  if (h.pushedT >= L.hold) { h.pushedT = 0; h.slipT = L.slip; h.slips++; h.breath.left = Math.max(0, h.breath.left - L.cost); return 0; }
  return pace * (h.loose ? L.pace : 1);
}
// --- The time lapses ---------------------------------------------------------------------------------------------------
// The even stretches between the shortcuts, the animals and the stones go by in a time lapse, once each, if one is on the path:
// `lapses` of a mission: [from, to] m along, `s` seconds. The hike's time runs on at your own pace so far, within LAPSE_PACE.
const LAPSE_PACE = [5.2, 7.4]; // m/s
/** The lapse that begins where the walker is, or null */
export function lapseDue(h, lapses = []) {
  if (h.lapse || h.arrivedAt !== null || h.stunT > 0 || h.slipT > 0 || h.off > 6 || h.furthest - h.along > 20) return null;
  return lapses.find((l, i) => i >= h.lapses && h.furthest >= l.from && h.furthest < l.to - 140) || null;
}
export function startLapse(h, l, lapses) {
  const v = Math.max(LAPSE_PACE[0], Math.min(LAPSE_PACE[1], h.furthest / Math.max(1, h.time)));
  h.lapses = lapses.indexOf(l) + 1;
  h.lapse = { l, t: 0, f: 0, from: h.furthest, s: h.furthest, ms: ((l.to - h.furthest) / v) * 1000, began: h.time, base: h.lapsedMs };
  return h.lapse;
}
/** One frame of it: how far along the walker is now. True once it is over */
export function stepLapse(h, dt) {
  const L = h.lapse;
  L.t = Math.min(L.l.s, L.t + dt);
  const u = L.t / L.l.s, took = L.t * 1000;
  L.f = u * u * (3 - 2 * u);
  L.s = L.from + (L.l.to - L.from) * L.f;
  h.reached = h.furthest = h.along = L.s;
  h.lapsedMs = L.base + Math.max(0, L.ms * L.f - took);
  h.time = L.began + Math.max(took, L.ms * L.f) / 1000;
  if (u < 1) return false;
  h.lapse = null;
  return true;
}

/** The shortcut that begins or runs where the walker is, or null */
export const cutNear = (h, reach = 28) => h.cuts.find((c) => h.furthest > c.from - reach && h.furthest < c.from + 12) || null;
export const hikeScore = (h) => Math.max(0, Math.round(HIKE.full - (h.arrivedAt ?? h.time) - h.offTime));
export const hikeProgress = (h) => h.furthest / (h.total || 1);

// --- The dawn ------------------------------------------------------------------------------------------------------
export const DAWN = {
  startHeight: -6.6, // deg: the sun's height at the start (the first grey in the east: any darker and the screen shows nothing of the mountain)
  climb: 555, // s of hiking from the start's dark to the sunrise, if the climb doesn't get there first
  afterglow: 12, // game minutes the clock runs on past the sunrise
  bow: 2, // the light comes on quickly at first and slowly at the end: the last colours take their time
  watch: 20 // s from the summit to the sunrise, when you are there before it
};
export const dawnStart = () => minuteAtHeight(DAWN.startHeight, 0, true);
export const sunriseMinute = () => minuteAtHeight(SUNRISE_HEIGHT, 0, true);
/** The clock's minute of the hike: as far on as the climb got, or as the time taken, whichever is further; the climb itself leaves a little of the night to the summit */
export function dawnMinute(h) {
  const start = dawnStart(), rise = sunriseMinute();
  const f = Math.max(hikeProgress(h) * 0.92, h.time / DAWN.climb);
  return start + (rise - start) * (f < 1 ? 1 - (1 - f) ** DAWN.bow : 1 + (f - 1) * 0.6);
}

// --- The headlamp --------------------------------------------------------------------------------------------------
// No light in the scene: on a phone (js/quality.js, no clustered lights) one more light would rebuild every lit shader, so
// the beam is worked out here and drawn as a sheet laid over the ground, the same on every device.
export const LAMP = {
  rays: 15, rings: 14,
  near: 0.8, far: 34, // m
  spread: 0.46, // rad either side of the heading
  off: 22 // game minutes before the sunrise at which it has faded out
};
export const lampVertexCount = () => LAMP.rays * LAMP.rings;
/** How bright the lamp is at this minute of the day: full in the dark, gone by the time you don't need it */
export const lampStrength = (minute) => Math.max(0, Math.min(1, (sunriseMinute() - minute) / LAMP.off));
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/**
 * The pool of light of a lamp at (x, y, z) looking along `heading`, on the ground `heightAt` gives: a fan of rays, each walked
 * outward so that a rise throws the ground behind it into shadow, and a slope facing the lamp takes more light than one
 * turned away. `pos` gets the sheet's vertices, `lit` its brightness (0-1), both by ray and ring.
 */
export function lampPool(x, y, z, heading, heightAt, pos, lit, lift = 0.24) {
  const { rays, rings, near, far, spread } = LAMP;
  for (let a = 0; a < rays; a++) {
    const u = a / (rays - 1) * 2 - 1, ang = heading + u * spread, sx = Math.sin(ang), cx = Math.cos(ang);
    let horizon = -Infinity, prevY = null, prevR = 0;
    for (let i = 0; i < rings; i++) {
      const f = i / (rings - 1), r = near + (far - near) * f * Math.sqrt(f), px = x + sx * r, pz = z + cx * r, h = heightAt(px, pz);
      const k = 3 * (a * rings + i);
      pos[k] = px; pos[k + 1] = h + lift; pos[k + 2] = pz;
      // seen from the lamp: above everything nearer on this ray, or behind it
      const slope = (h - y) / r, seen = smooth(-0.03, 0.03, slope - horizon);
      horizon = Math.max(horizon, slope);
      // the ground's tilt along the ray against the beam's: 1 where it faces the lamp, less the flatter the beam grazes it
      const rise = prevY === null ? 0 : (h - prevY) / Math.max(0.1, r - prevR), facing = Math.max(0.12, Math.min(1, ((y - h) / r + rise) * 1.15 + 0.3));
      prevY = h; prevR = r;
      const cone = 1 - smooth(0.12, 1, Math.abs(u)), reach = 1 / (1 + (r / 8) ** 2), edge = 1 - smooth(0.4, 1, f), foot = smooth(0, 0.1, f);
      lit[a * rings + i] = seen * facing * cone * reach * edge * foot;
    }
  }
}

// --- The animals on the way --------------------------------------------------------------------------------------------
// Bands of chamois and ibex a little off the line. They graze and take a few steps; come too near and they are off, the
// chamois in long bounds and much sooner than the ibex, which has seen hikers before, then they stand and look back.
export const WILD = {
  chamois: { scare: 34, flee: 8.5, hop: 0.5, scale: 0.92 },
  ibex: { scare: 15, flee: 4.5, hop: 0.22, scale: 1 },
  stray: 26, // m from home on a quiet day
  range: 95 // m from home at most, fleeing
};
/** `bands`: { kind, at (share of the line), side (m to the right of it), count } */
export function createWildlife(route, bands, seed = 5) {
  const rand = seededRandom(seed), lengths = lineLengths(route), total = lengths[lengths.length - 1], animals = [];
  for (const b of bands) {
    const p = pointAt(route, lengths, total * b.at), q = pointAt(route, lengths, total * b.at + 4), dx = q.x - p.x, dz = q.z - p.z, L = Math.hypot(dx, dz) || 1;
    const hx = p.x + (dz / L) * b.side, hz = p.z - (dx / L) * b.side;
    for (let i = 0; i < b.count; i++) {
      const ang = rand() * Math.PI * 2, r = 2 + rand() * 9;
      const x = hx + Math.cos(ang) * r, z = hz + Math.sin(ang) * r;
      animals.push({
        kind: b.kind, young: rand() < 0.3, x, z, hx, hz, heading: rand() * Math.PI * 2, state: 'graze', t: rand() * 8, tx: null, tz: null, air: 0, phase: rand() * 6,
        startX: x, startZ: z, band: bands.indexOf(b), fled: false
      });
    }
  }
  return { animals, rand };
}
export function resetWildlife(w) {
  for (const a of w.animals) { a.x = a.startX; a.z = a.startZ; a.state = 'graze'; a.t = w.rand() * 8; a.tx = a.tz = null; a.air = 0; a.fled = false; }
}
const turnTo = (from, to, by) => { const d = Math.atan2(Math.sin(to - from), Math.cos(to - from)); return from + Math.sign(d) * Math.min(Math.abs(d), by); };
/** One step of every animal near the walker; `wet(x, z)`: where none of them goes; `haste`: a walker in a hurry is
 *  heard from that many times further */
export function stepWildlife(w, dt, px, pz, wet = () => false, haste = 1) {
  const { rand, animals } = w;
  for (const a of animals) {
    const pd = Math.hypot(a.x - px, a.z - pz);
    if (pd > 450) continue;
    const spec = WILD[a.kind];
    a.t -= dt;
    if (pd < spec.scare * haste && a.state !== 'flee') {
      a.fled = true;
      // away from the walker, a bit to the side, and not out of its own country
      let ang = Math.atan2(a.x - px, a.z - pz) + (rand() - 0.5) * 0.9;
      let tx = a.x + Math.sin(ang) * spec.scare * 1.5, tz = a.z + Math.cos(ang) * spec.scare * 1.5;
      for (let k = 0; k < 6 && (wet(tx, tz) || Math.hypot(tx - a.hx, tz - a.hz) > WILD.range); k++) {
        ang += (k % 2 ? 1 : -1) * (k + 1) * 0.5;
        tx = a.x + Math.sin(ang) * spec.scare * 1.5; tz = a.z + Math.cos(ang) * spec.scare * 1.5;
      }
      a.state = 'flee'; a.t = 8; a.tx = tx; a.tz = tz;
    }
    if (a.state === 'graze' && a.t <= 0) {
      const tx = a.hx + (rand() - 0.5) * 2 * WILD.stray, tz = a.hz + (rand() - 0.5) * 2 * WILD.stray;
      if (wet(tx, tz)) a.t = 2;
      else { a.state = 'walk'; a.t = 12; a.tx = a.x + (tx - a.x) * 0.2; a.tz = a.z + (tz - a.z) * 0.2; }
    }
    if (a.state === 'walk' || a.state === 'flee') {
      const fleeing = a.state === 'flee', dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz);
      if (d > 0.3) {
        a.heading = turnTo(a.heading, Math.atan2(dx, dz), dt * (fleeing ? 7 : 2.5));
        const s = Math.min(d, (fleeing ? spec.flee : 0.7) * dt);
        const nx = a.x + (dx / d) * s, nz = a.z + (dz / d) * s;
        if (!wet(nx, nz)) { a.x = nx; a.z = nz; } else a.t = 0;
      }
      if (d <= 0.3 || a.t <= 0) {
        a.state = fleeing ? 'stand' : 'graze'; a.t = fleeing ? 5 + rand() * 5 : 4 + rand() * 7; a.tx = a.tz = null;
      }
    }
    if (a.state === 'stand') {
      a.heading = turnTo(a.heading, Math.atan2(px - a.x, pz - a.z), dt * 3);
      if (a.t <= 0) { a.state = 'graze'; a.t = 4 + rand() * 7; }
    }
    // the height of its bound, eased in and out with the flight
    a.air += ((a.state === 'flee' ? 1 : 0) - a.air) * Math.min(1, dt * 6);
    a.phase += dt * (a.state === 'flee' ? 8 : 0);
  }
}
/** How many of the bands stayed where they were as you went by */
export const undisturbed = (w) => { const gone = new Set(w.animals.filter((a) => a.fled).map((a) => a.band)); return new Set(w.animals.map((a) => a.band)).size - gone.size; };
export const wildHop = (a) => Math.abs(Math.sin(a.phase)) * WILD[a.kind].hop * a.air;

// --- The stones ----------------------------------------------------------------------------------------------------------
// The ibex above the path kick stones loose: they come down the fall line and across the path. Wait until they are through,
// or be past before them; one that hits you costs a few seconds and the breath.
export const STONES = {
  ahead: 46, // m before the spot at which they come loose
  up: 62, // m up the slope they start from
  count: 11, width: 15, over: 2.6, // stones, m along the path, s between the first and the last
  hit: 1.2, stun: 2.6, // m, s
  start: 5, drag: 0.42, most: 17 // m/s
};
/** The stones at `at` (a point of the path), from the side the ground rises to */
export function createStones(at, height, seed = 11, S = STONES) {
  const rand = seededRandom(seed), e = 12;
  const gx = height(at.x + e, at.z) - height(at.x - e, at.z), gz = height(at.x, at.z + e) - height(at.x, at.z - e), g = Math.hypot(gx, gz) || 1, ux = gx / g, uz = gz / g;
  return {
    at, ux, uz, t: 0, loose: false, through: false,
    list: Array.from({ length: S.count }, (_, i) => {
      const w = (rand() - 0.5) * S.width, up = S.up * (0.85 + 0.3 * rand());
      return { x: at.x + ux * up - uz * w, z: at.z + uz * up + ux * w, r: 0.24 + 0.42 * rand() ** 2, wait: (S.over * i) / S.count, vx: 0, vz: 0, hop: 0, vy: 0, roll: rand() * 6, gone: false };
    })
  };
}
/** One step of them, the walker at (px, pz); returns true when one hits */
export function stepStones(s, px, pz, height, dt, S = STONES) {
  if (!s.loose || s.through) return false;
  s.t += dt;
  let hit = false, on = 0;
  for (const k of s.list) {
    if (k.gone || s.t < k.wait) { on += k.gone ? 0 : 1; continue; }
    const e = 1.5, gx = (height(k.x + e, k.z) - height(k.x - e, k.z)) / (2 * e), gz = (height(k.x, k.z + e) - height(k.x, k.z - e)) / (2 * e);
    if (!k.vx && !k.vz) { k.vx = -s.ux * S.start; k.vz = -s.uz * S.start; }
    k.vx += (-gx * 9.81 * 0.62 - k.vx * S.drag) * dt; k.vz += (-gz * 9.81 * 0.62 - k.vz * S.drag) * dt;
    const v = Math.hypot(k.vx, k.vz);
    if (v > S.most) { k.vx *= S.most / v; k.vz *= S.most / v; }
    k.x += k.vx * dt; k.z += k.vz * dt; k.roll += (v / k.r) * 0.35 * dt;
    // (bounding: each time it touches the ground, off again)
    k.vy -= 9.81 * dt; k.hop += k.vy * dt;
    if (k.hop <= 0) { k.hop = 0; k.vy = Math.min(3.4, v * 0.24); }
    const below = (k.x - s.at.x) * s.ux + (k.z - s.at.z) * s.uz;
    if (below < -45 || (v < 1.2 && s.t > k.wait + 2)) { k.gone = true; continue; }
    on++;
    if (k.hop < 1.5 && Math.hypot(k.x - px, k.z - pz) < S.hit) hit = true;
  }
  s.through = on === 0 || s.list.every((k) => k.gone || (s.t > k.wait && (k.x - s.at.x) * s.ux + (k.z - s.at.z) * s.uz < -14));
  return hit;
}

// --- The two missions ------------------------------------------------------------------------------------------------
function stages(route, count, titles) {
  const lengths = lineLengths(route), total = lengths[lengths.length - 1];
  return Array.from({ length: count }, (_, k) => {
    const along = (total * (k + 1)) / count;
    return { along, ...pointAt(route, lengths, along), title: titles[k] };
  });
}
function stageHint(h, state) {
  if (state.stones?.loose && !state.stones.through && h.stunT <= 0) return msg('Stones from above: wait until they are through', 'Steine von oben: warten, bis sie durch sind');
  if (h.off > HIKE.offTrail) return 'Off the path: back to the waymarks';
  const loose = msg('Loose ground: go steady here', 'Loses Geröll: hier ruhig gehen');
  if (h.slipT > 0) return loose;
  if (h.breath.winded) return msg('Out of breath: slowly, or stop for a moment', 'Ausser Atem: langsam gehen oder kurz stehen bleiben');
  const cut = cutNear(h);
  if (cut && !cut.taken && !h.loose) return msg('Shortcut straight up by the stone men: steep and loose', 'Abkürzung bei den Steinmännchen gerade hinauf: steil und lose');
  return h.loose ? loose : null;
}
function stageObjective(stage, i, count) {
  return {
    id: `stage${i + 1}`,
    title: stage.title,
    allowModes: ['person'],
    check(ctx, state) {
      const h = state.hike, d = Math.hypot(ctx.x - stage.x, ctx.z - stage.z);
      const done = (d < HIKE.reach && h.furthest >= stage.along - HIKE.look) || h.reached > stage.along; // (or passed in a time lapse)
      if (done && i === count - 1 && h.arrivedAt === null) h.arrivedAt = h.time;
      return {
        done,
        progress: hikeProgress(h),
        text: h.lapse ? msg('Time lapse · {d} to go', 'Zeitraffer · noch {d}', { d: fmtDist(h.total - h.furthest) }) : msg('{d} to go · stage {n} of {of}', 'noch {d} · Etappe {n} von {of}', { d: fmtDist(h.total - h.furthest), n: i + 1, of: count }),
        target: h.lapse ? null : { x: stage.x, z: stage.z, r: HIKE.reach, style: 'plain' },
        hint: h.lapse ? null : stageHint(h, state)
      };
    }
  };
}

/** What else there is to say of a hike: the shortcuts, the slips, the animals left in peace (`calm`: { left, of }, js/missions-hike.js) */
function hikeNotes(state) {
  const h = state.hike, cuts = h.cuts.filter((c) => c.taken).length, c = state.calm, out = [];
  if (h.cuts.length || h.slips) out.push(msg('{n} of {of} shortcuts · slipped {s}×', '{n} von {of} Abkürzungen · {s}× gerutscht', { n: cuts, of: h.cuts.length, s: h.slips }));
  if (c) out.push(msg('Ibex and chamois left in peace: {n} of {of} bands', 'Steinböcke und Gämsen in Ruhe gelassen: {n} von {of} Rudeln', { n: c.left, of: c.of }));
  return out;
}

export const SCHWARZHORN_STAGES = stages(SCHWARZHORN_ROUTE, HIKE.stages, [
  'Up from the Flüelastrasse', 'Into the scree', 'On up the valley', 'Up towards the ridge',
  'Along the ridge', 'Over the last rocks', 'To the summit of the Schwarzhorn'
]);
const SH_START = SCHWARZHORN_ROUTE[0];
// The path's zigzags cut short: [from, to] m along it
export const SCHWARZHORN_CUTS = [[1890, 1990], [3250, 3660]];
// Gold: on top before the sun; the medals then fall with the minutes after it
export const SCHWARZHORN_MISSION = {
  id: 'schwarzhorn-sunrise',
  title: 'Sunrise on the Flüela Schwarzhorn',
  get intro() {
    return msg('Before five in the morning on the road below the Flüelapass, 2333 m. The sun comes up in a good nine minutes, and you want to be on the summit before it: 3146 m. Follow the red and white waymarks with your headlamp. Hold Shift to go quicker for as long as your breath lasts; it comes back at a steady pace, and quicker standing.',
      'Vor fünf Uhr morgens auf der Strasse unter dem Flüelapass, 2333 m. In gut neun Minuten geht die Sonne auf, und du willst vor ihr auf dem Gipfel sein: 3146 m. Folge mit der Stirnlampe den weiss-rot-weissen Markierungen. Mit Shift gehst du schneller, solange der Atem reicht; er kommt im ruhigen Schritt zurück, und schneller im Stehen. Steinmännchen zeigen drei Abkürzungen gerade hinauf: kürzer, aber lose, nur für einen ruhigen Schritt.');
  },
  mode: 'person',
  season: 'summer',
  time: 'predawn',
  features: ['hikeTrail', 'hiker', 'sunriseClock', 'headlamp', 'wildlife', 'stones', 'summitView'],
  outfit: 'hikerNight',
  lapses: [{ from: 230, to: 630, s: 7 }, { from: 880, to: 1330, s: 7.5 }, { from: 2030, to: 2290, s: 6 }, { from: 2550, to: 3190, s: 8 }],
  stonesAt: 0.38, // (share of the line: under the second band)
  wildlife: [
    { kind: 'chamois', at: 0.2, side: 50, count: 4 }, { kind: 'ibex', at: 0.385, side: -34, count: 4 },
    { kind: 'chamois', at: 0.64, side: -50, count: 3 }, { kind: 'ibex', at: 0.9, side: -26, count: 4 }
  ],
  scoreMode: true,
  scoreUnit: 'pts',
  medals: { gold: HIKE.full - DAWN.climb, silver: HIKE.full - DAWN.climb - 120, bronze: HIKE.full - DAWN.climb - 360 },
  colour: '#e0703a',
  icon: 'summit',
  finish: 'The sun over the ridges, the valleys still in shadow, and a very cold thermos.',
  start: { x: SH_START[0], z: SH_START[1], heading: headingTo(SCHWARZHORN_ROUTE[0], SCHWARZHORN_ROUTE[3]) },
  props: [],
  update(ctx, state) { state.lapseMs = state.hike.lapsedMs; },
  createState() { return { hike: createHike(SCHWARZHORN_ROUTE, SCHWARZHORN_CUTS), lapseMs: 0, watched: false, watchK: 0, stones: null, calm: null }; },
  score: (state) => hikeScore(state.hike),
  summary(state) {
    const h = state.hike, t = Math.round(h.arrivedAt ?? h.time);
    const before = h.arrivedAt !== null && h.arrivedAt <= DAWN.climb;
    return [msg('{t} to the summit · {off} s off the path · {when} the sun', (q) => `${q.t} bis zum Gipfel · ${q.off} s abseits vom Weg · ${q.before ? 'vor' : 'nach'} der Sonne`,
      { t: `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, off: Math.round(h.offTime), when: before ? 'before' : 'after', before }), ...hikeNotes(state)];
  },
  objectives: [
    ...SCHWARZHORN_STAGES.map((s, i) => stageObjective(s, i, SCHWARZHORN_STAGES.length)),
    {
      id: 'watch',
      title: 'Watch the sun come up',
      allowModes: ['person'],
      check(ctx, state) {
        return { done: state.watched, progress: state.watchK || 0, text: msg('Flüela Schwarzhorn · 3146 m', 'Flüela Schwarzhorn · 3146 m'), target: null, hint: null };
      }
    }
  ]
};

export const JOERISEEN_STAGES = stages(JOERISEEN_ROUTE, 5, [
  'Up from the Wägerhus', 'Into the Winterlücke', 'On up the slope', 'Over the Jöriflüelafurgga', 'Down to the Jöriseen'
]);
const JO_START = JOERISEEN_ROUTE[0];
// (up from the Wägerhus, on the slope to the Winterlücke, under the Jöriflüelafurgga)
export const JOERISEEN_CUTS = [[360, 720], [1380, 1790], [3100, 3430]];
export const JOERISEEN_MISSION = {
  id: 'joeriseen',
  title: 'The hike to the Jöriseen',
  get intro() {
    return msg('A clear day at the Wägerhus on the Flüelastrasse, and behind the ridge a score of small lakes under the Jörigletscher. Follow the red and white waymarks up and over; the quicker you are, the more you score. Hold Shift to go quicker for as long as your breath lasts; it comes back at a steady pace, and quicker standing. Stone men mark three shortcuts straight up: shorter, but loose, for a steady step only.',
      'Ein klarer Tag beim Wägerhus an der Flüelastrasse, und hinter dem Grat liegen rund zwanzig kleine Seen unter dem Jörigletscher. Folge den weiss-rot-weissen Markierungen hinauf und hinüber; je schneller, desto mehr Punkte. Mit Shift gehst du schneller, solange der Atem reicht; er kommt im ruhigen Schritt zurück, und schneller im Stehen. Steinmännchen zeigen drei Abkürzungen gerade hinauf: kürzer, aber lose, nur für einen ruhigen Schritt.');
  },
  mode: 'person',
  season: 'summer',
  time: 'midday',
  features: ['hikeTrail', 'hiker', 'wildlife'],
  outfit: 'hikerDay',
  lapses: [{ from: 790, to: 1270, s: 7, minutes: 18 }, { from: 1850, to: 2650, s: 9, minutes: 30 }, { from: 3980, to: 4720, s: 9, minutes: 24 }],
  wildlife: [
    { kind: 'chamois', at: 0.28, side: 40, count: 4 }, { kind: 'ibex', at: 0.56, side: -24, count: 4 }, { kind: 'chamois', at: 0.78, side: 36, count: 3 }
  ],
  scoreMode: true,
  scoreUnit: 'pts',
  medals: { gold: HIKE.full - 640, silver: HIKE.full - 820, bronze: HIKE.full - 1100 },
  colour: '#3aa0c8',
  icon: 'lake',
  finish: 'Boots off at the Jöriseen: the water is as cold as it looks.',
  start: { x: JO_START[0], z: JO_START[1], heading: headingTo(JOERISEEN_ROUTE[0], JOERISEEN_ROUTE[Math.min(3, JOERISEEN_ROUTE.length - 1)]) },
  props: [],
  update(ctx, state) { state.lapseMs = state.hike.lapsedMs; },
  createState() { return { hike: createHike(JOERISEEN_ROUTE, JOERISEEN_CUTS), lapseMs: 0, calm: null }; },
  score: (state) => hikeScore(state.hike),
  summary(state) {
    const h = state.hike, t = Math.round(h.arrivedAt ?? h.time);
    return [msg('{t} for {d} · {off} s off the path', '{t} für {d} · {off} s abseits vom Weg', { t: `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, d: fmtDist(h.total), off: Math.round(h.offTime) }), ...hikeNotes(state)];
  },
  objectives: JOERISEEN_STAGES.map((s, i) => stageObjective(s, i, JOERISEEN_STAGES.length))
};

export const HIKE_MISSIONS = [SCHWARZHORN_MISSION, JOERISEEN_MISSION];
