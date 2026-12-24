import { DAVOS_DATA } from './davos-geodata.js';
import { msg } from './messages.js';
import { SKI_PISTES } from './ski-pistes-data.js';
import { SNOW_MISSIONS } from './missions-data-snow.js'; // the slalom, the big air, the mountain bike race
import { FUN_MISSIONS } from './missions-data-fun.js'; // the BOX, the Carjöl lift, the RhB driver
import { GOLF_MISSIONS } from './missions-data-golf.js'; // three holes at the Golf Club Davos
import { ICE_MISSIONS } from './missions-data-ice.js'; // speed skating, the penalty shoot-out, curling
import { SLEDGE_MISSIONS } from './missions-data-sledge.js'; // the horn sledge race at the Rinerhorn
import { MINE_MISSIONS } from './missions-data-mine.js'; // ore in the Silberberg mine
import { LOCAL_MISSIONS } from './missions-data-local.js'; // beer run, Gipfeli, raclette, ibex, squirrels, tennis, slide, Kirchner
import { SNOWWORK_MISSIONS } from './missions-data-snowwork.js'; // snow shovel, snow blower
import { MOWING_MISSIONS } from './missions-data-mowing.js'; // the lawn in the Kurpark before the concert
import { REFUSE_MISSIONS } from './missions-data-refuse.js'; // the refuse round through the Hof quarter
import { WORK_MISSIONS } from './missions-data-work.js'; // mushrooms, the crane, the snow haul
import { ALPENROSEN_MISSIONS } from './missions-data-alpenrosen.js'; // the Alpenrosen below the Strelaberg
import { RESORT_MISSIONS } from './missions-data-resort.js'; // the Hauptertäli T-bar, waxing at Hofmänner, the Jakobshorn car park
import { GASTRO_MISSIONS } from './missions-data-gastro.js'; // Flämmli in the Rot Liechtli, Pizza Heaven
import { HIKE_MISSIONS } from './missions-data-hike.js'; // up the Schwarzhorn before the sun, to the Jöriseen
import { OUTDOOR_MISSIONS } from './missions-data-outdoor.js'; // the rope park in the Färich, hockey on the Seehofseeli
import { BARS_MISSIONS } from './missions-data-bars.js'; // Nageln in the Tijuana Bar, Barista at the Kafi Klatsch
import { QUIZ_MISSIONS } from './missions-data-quiz.js'; // Gigi's guessing round at the umbrella bar beside Bolgen Plaza
import { CARE_MISSIONS } from './missions-data-care.js'; // a plaster cast at the Spital
import { SNOWSHOE_MISSIONS } from './missions-data-snowshoe.js'; // the hare's track on the Junkerboden
import { PARAGLIDE_MISSIONS } from './missions-data-paraglide.js'; // a paraglider flight from the Rinerhorn, in the thermals
import { RINK_MISSIONS } from './missions-data-rink.js'; // fresh ice on the Seehofseeli: the hose, then the ice resurfacer
import { SPLITBOARD_MISSIONS } from './missions-data-splitboard.js'; // a splitboard tour on the Chörbschhorn: up on skins, down on the board
import { SPORT_MISSIONS } from './missions-data-sport.js'; // Davos Nordic, minigolf at the Waldhuus, darts at The Green Wildman, the Schüssla
import { EXPERT_MISSIONS } from './missions-data-expert.js'; // the eye test at Meerkämper Optik, the snow profile for the SLF
import { WEF_MISSIONS } from './missions-data-wef.js'; // the WEF week: the motorcade's escort, the march
import { RURAL_MISSIONS } from './missions-data-rural.js'; // the quad from Heldstab, green waste to the biogas plant
import { PFADI_MISSIONS } from './missions-data-pfadi.js'; // Pfadi Davos: from the Pfadiheim to the Mattawald, a Spatz and a campfire
import { RADAR_MISSIONS } from './missions-data-radar.js'; // the police speed check with the radar
import { WINTERROAD_MISSIONS } from './missions-data-winterroad.js'; // winter driving: summer tyres from Tschuggen to the Flüelapass, chains from Islen via Clavadel to Frauenkirch
import { PLOUGH_MISSIONS } from './missions-data-plough.js'; // the snow plough clears the road over the Wolfgang
import { SNOWFARM_MISSIONS } from './missions-data-snowfarm.js'; // Snowfarming: the old snow spread on the Loipe with a lorry, then groomed with the snowcat
import { PHARMACY_MISSIONS } from './missions-data-pharmacy.js'; // the medicine round by cargo bike from the Amavita Apotheke Flüela
import { POST_MISSIONS } from './missions-data-post.js'; // the postman empties the post boxes from Davos Dorf to Platz
import { VICTORIA_MISSIONS } from './missions-data-victoria.js'; // a shift at the Turmhotel Victoria: rooms, kitchen, Lingerie
import { JETPACK_MISSIONS } from './missions-data-jetpack.js'; // the jetpack demo of the WEF week: from the Kongress through the gates to the Schatzalp
import { HELIBLAST_MISSIONS } from './missions-data-heliblast.js'; // avalanche blasting from the helicopter: hand charges on the Jakobshorn and the Parsenn
import { ZAMBONI_MISSIONS } from './missions-data-zamboni.js'; // the ice resurfacer in the Eisstadion's second intermission
import { SAMD_MISSIONS } from './missions-data-samd.js'; // the long break on the roof of the SAMD: spitting on the yard below
import { PARSENN_MISSIONS } from './missions-data-parsenn.js'; // the machinist in the Parsennbahn's cab: Davos Dorf – Höhenweg – Weissfluhjoch
import { SOS_MISSIONS } from './missions-data-sos.js'; // the piste rescue on the Jakobshorn: on skis to the casualty, down to the Jschalp with the rescue sledge
import { AMBULANCE_MISSIONS } from './missions-data-ambulance.js'; // the Spital's ambulance: to an emergency at the Eisstadion and gently back
import { DREHLEITER_MISSIONS } from './missions-data-drehleiter.js'; // the turntable ladder: people on their balconies in the Herti quarter
import { REGA_MISSION, REGA_MISSIONS } from './missions-data-rega.js'; // the Rega: one skid on the slope, the avalanche at the Hanengretji
import { TOEFF_MISSION, TOEFF_POLIZEI_MISSION } from './missions-data-toeff.js'; // the motorbike crash on the Flüela road: the Rega's crew, the patrol
import { PISCHAHORN_MISSIONS } from './missions-data-pischahorn.js'; // a ski tour: up with the Pischabahn, on skins to the Pischahorn, down the Mattjisch Tälli
import { POLIZEI_MISSIONS } from './missions-data-polizei.js'; // the police: a pursuit round the town, the tracking dog
import { OELWEHR_MISSIONS } from './missions-data-oelwehr.js'; // oil on the Davosersee: the boom round the slick
import { REANIMATION_MISSIONS } from './missions-data-reanimation.js'; // the heart alarm in the Sertig
import { TRIAGE_MISSIONS } from './missions-data-triage.js'; // the tipped sleigh in the Dischma: eight people, one ambulance
import { FEUERWEHR_MISSIONS } from './missions-data-feuerwehr.js'; // the fire brigade: a hay barn on fire at the Clavadelerstrasse
import { FONDUE_MISSIONS } from './missions-data-fondue.js'; // the Drupal Mountain Camp's Fondue Night: the Kongress, the pot on the Schatzalp, a Flämmli, the sled run

// js/missions-data.js
// The missions (js/missions.js runs them): their definitions and the pure progress logic. No three.js and no DOM in
// here, so that tests/missions.test.mjs can drive the missions with synthetic frames.
//
// A mission:
//   { id, title, intro, mode, season ('winter' | 'summer' | null), time (js/lighting.js preset id), nightTime (with
//     &night=1), start: { x, z, heading, onGround } (world frame; the helicopter starts set down when onGround),
//     allowModes: the modes the player may switch to without aborting (default: only `mode`),
//     features: ['shooter' | 'policeCar' | ...] (runtime extras in js/missions.js),
//     props: [{ id, type, x, z, heading?, hideAfter: <objective id>, showAfter: <objective id> }] (js/missions-props.js),
//     createState(): the mission's scratch state,
//     update(ctx, state): per frame, before the objectives are checked,
//     objectives: [{ id, title, allowModes?, check(ctx, state) -> { done, progress (0-1 or null), text,
//                    target { x, z, r?, style? } | null, hint (string | null), fail (string | null) } }],
//     bonusMs: a time to beat for the bonus note on the finish panel, finish: the finish message,
//     summary(state): extra lines for the finish panel,
//     medals: { gold, silver, bronze } (ms: the slowest time for each medal; js/missions-progress.js turns the best
//       medal into points), colour / icon: the mission's pin in the world and on the map (js/missions-world.js),
//     pin: { x, z } where the pin stands when it is not the start (default: `start`) }
// (the medal limits: gold = bonusMs, the time a clean run makes; silver ~ +35-50 %, a run with a detour or a retry;
import { KEYS } from './storage-keys.js';
// bronze ~ double, any run that gets there. Estimated from the legs: the Rega's 2 x 2.6 km / 2 x 6.4 km at the H145's
// ~60 m/s (the scripted test flights), the patrol car's ~7 km at ~80 km/h, the 1.9 km Loipe at the snowcat's pace with
// a few turns, four shells with the launcher's reload and flight time)
//
// `ctx` is the frame as js/missions.js assembles it from the controllers:
//   { mode, x, y, z, heading, speed, verticalSpeed, agl (m over the surface under the player), tillerRaised, tillerLift, setterRaised (the track setter folded up),
//     segs: { array: Float32Array [ax, az, bx, bz, s, pass], count }, highBeam, blueLight, night, dt (s),
//     t (ms since the clock started, 0 before), shooter: { shots, hits, misses, ammo, inFlight }, rega: { phase } }

export const SAMPLE_STEP = 10; // m between two samples of a Loipe
export const GROOM_RADIUS = 2.5; // m: a sample counts as groomed with a tiller pass this close
export const BEST_TIMES_KEY = KEYS.bestTimes;
export const GRAVITY = 9.81;

// --- Geometry helpers ------------------------------------------------------------------------------------------------
/** The length (m) of a flat polyline [x0, z0, x1, z1, ...] */
export function polylineLength(pts) {
  let len = 0;
  for (let i = 2; i < pts.length; i += 2) len += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
  return len;
}

/** The polyline sampled every `step` m: [{ x, z, s (arc length), done: false }], its last point always included */
export function samplePolyline(pts, step = SAMPLE_STEP) {
  const out = [];
  if (pts.length < 4) return out;
  let s = 0, next = 0;
  for (let i = 2; i < pts.length; i += 2) {
    const ax = pts[i - 2], az = pts[i - 1], bx = pts[i], bz = pts[i + 1];
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 1e-6) continue;
    while (next <= s + L) {
      const t = (next - s) / L;
      out.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t, s: next, done: false });
      next += step;
    }
    s += L;
  }
  const lx = pts[pts.length - 2], lz = pts[pts.length - 1];
  const last = out[out.length - 1];
  if (!last || Math.hypot(last.x - lx, last.z - lz) > step * 0.5) out.push({ x: lx, z: lz, s, done: false });
  return out;
}

/** Squared distance of (px, pz) from the segment a-b */
export function segmentDistanceSq(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const L2 = dx * dx + dz * dz;
  let t = L2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / L2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = ax + dx * t - px, qz = az + dz * t - pz;
  return qx * qx + qz * qz;
}

/** Marks the samples within `radius` of the groom map's segments [from, to) as done; returns how many were newly done.
 *  (`segs` is the groom map's Float32Array of 6 floats a segment: ax, az, bx, bz, s, pass) */
export function markGroomed(samples, segs, from, to, radius = GROOM_RADIUS) {
  let marked = 0;
  const r2 = radius * radius, reach = radius + 0.01;
  for (let k = from; k < to; k++) {
    const o = k * 6;
    const ax = segs[o], az = segs[o + 1], bx = segs[o + 2], bz = segs[o + 3];
    const minX = Math.min(ax, bx) - reach, maxX = Math.max(ax, bx) + reach;
    const minZ = Math.min(az, bz) - reach, maxZ = Math.max(az, bz) + reach;
    for (const p of samples) {
      if (p.done || p.x < minX || p.x > maxX || p.z < minZ || p.z > maxZ) continue;
      if (segmentDistanceSq(p.x, p.z, ax, az, bx, bz) <= r2) { p.done = true; marked++; }
    }
  }
  return marked;
}

export const doneFraction = (samples) => (samples.length ? samples.filter((p) => p.done).length / samples.length : 0);

/** The nearest sample not yet done to (x, z), or null */
export function nearestUndone(samples, x, z) {
  let best = null, bd = Infinity;
  for (const p of samples) {
    if (p.done) continue;
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

/** The target's bearing relative to the player's heading, in rad, -π..π; positive = to the player's left
 *  (world frame: heading 0 looks along +z, heading π/2 along +x, as the controllers move the player) */
export function relativeBearing(x, z, heading, tx, tz) {
  let a = Math.atan2(tx - x, tz - z) - heading;
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

/** mm:ss.d */
export function formatTime(ms) {
  const t = Math.max(0, ms || 0);
  const m = Math.floor(t / 60000), s = Math.floor((t % 60000) / 1000), d = Math.floor((t % 1000) / 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`;
}

export const formatDistance = (m) => (m >= 1000 ? `${(m / 1000).toFixed(m >= 10000 ? 0 : 1)} km` : `${Math.round(m)} m`);

/** A shot from `origin` with velocity `v` under gravity, stepped until it meets the ground (`groundAt(x, z)`):
 *  { x, y, z, t } of the impact, or null when nothing is hit within `maxT` s */
export function simulateShot(origin, v, groundAt, { dt = 0.05, maxT = 30, g = GRAVITY } = {}) {
  let { x, y, z } = origin, vx = v.x, vy = v.y, vz = v.z;
  for (let t = 0; t < maxT; t += dt) {
    const nx = x + vx * dt, ny = y + vy * dt - 0.5 * g * dt * dt, nz = z + vz * dt;
    vy -= g * dt;
    const ground = groundAt(nx, nz);
    if (ny <= ground) {
      // the impact on the segment: where the height over the ground crosses zero
      const h0 = y - groundAt(x, z), h1 = ny - ground;
      const f = h0 - h1 > 1e-6 ? Math.max(0, Math.min(1, h0 / (h0 - h1))) : 1;
      return { x: x + (nx - x) * f, y: ground, z: z + (nz - z) * f, t: t + dt * f };
    }
    x = nx; y = ny; z = nz;
  }
  return null;
}

export const inZone = (zone, x, z) => Math.hypot(zone.x - x, zone.z - z) <= zone.r;

// --- Best times (localStorage, one map { [mission id @ variant]: ms }) ---------------------------------------------
export const bestTimeKey = (missionId, variant = null) => (variant ? `${missionId}@${variant}` : missionId);

export function readBestTimes(storage) {
  try { return JSON.parse(storage?.getItem(BEST_TIMES_KEY) || '{}') || {}; } catch { return {}; }
}

/** Records `ms` for the key if it beats the stored time; returns { best, previous, improved } */
export function recordBestTime(storage, key, ms) {
  const all = readBestTimes(storage);
  const previous = Number.isFinite(all[key]) ? all[key] : null;
  const improved = previous === null || ms < previous;
  if (improved) {
    all[key] = ms;
    try { storage?.setItem(BEST_TIMES_KEY, JSON.stringify(all)); } catch { /* storage may be off */ }
  }
  return { best: improved ? ms : previous, previous, improved };
}

// --- The data behind the missions ---------------------------------------------------------------------------------
/** The Loipe (DAVOS_DATA.loipen) with one of the ids, else the longest whose name matches `namePattern` within the
 *  given x range, else null. Returns { id, name, pts (flat), length } */
export function findLoipe({ ids = [], namePattern = null, xMin = -Infinity, xMax = Infinity } = {}, loipen = DAVOS_DATA.loipen) {
  const wrap = (l) => ({ id: l.id, name: l.name, pts: l.pts, length: polylineLength(l.pts) });
  for (const id of ids) {
    const l = loipen.find((c) => c.id === id);
    if (l && l.pts.length >= 4) return wrap(l);
  }
  let best = null;
  for (const l of loipen) {
    if (l.pts.length < 4) continue;
    if (namePattern && !namePattern.test(l.name || '')) continue;
    let inRange = true;
    for (let i = 0; i < l.pts.length; i += 2) if (l.pts[i] < xMin || l.pts[i] > xMax) { inRange = false; break; }
    if (!inRange) continue;
    const w = wrap(l);
    if (!best || w.length > best.length) best = w;
  }
  return best;
}

/** The point at fraction `t` (0-1 of its length) along the ski run with the given id (SKI_PISTES.runs), or null */
export function pointOnRun(id, t, runs = SKI_PISTES.runs) {
  const run = runs.find((r) => r.id === id);
  if (!run) return null;
  const pts = run.pts, total = polylineLength(pts);
  const target = Math.max(0, Math.min(1, t)) * total;
  let s = 0;
  for (let i = 2; i < pts.length; i += 2) {
    const L = Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
    if (s + L >= target || i === pts.length - 2) {
      const f = L > 0 ? Math.min(1, (target - s) / L) : 0;
      return { x: pts[i - 2] + (pts[i] - pts[i - 2]) * f, z: pts[i - 1] + (pts[i + 1] - pts[i - 1]) * f, name: run.name, ref: run.ref };
    }
    s += L;
  }
  return null;
}

const dist2d = (ctx, p) => Math.hypot(ctx.x - p.x, ctx.z - p.z);
const headingTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

// ====================================================================================================================
// Mission 1: the Dischma Loipe
// The "Dischmatal Warm-Up" (OSM w1034080622), 1.9 km of classic and skating track from the mouth of the Dischma valley
// up to the Dischmabach's first bend: ~5 min flat out with the tiller down, 8-10 min with a few turns
const DISCHMA_LOIPE = { ids: ['w1034080622'], namePattern: /Dischma/i, xMin: 700 };
const DISCHMA_TARGET = 0.9;
const dischmaLoipe = () => findLoipe(DISCHMA_LOIPE);
// (the track setter is asked for, not demanded: the trail counts as groomed without its classic tracks)
export const SETTER_HINT = 'Lower the track setter [T]: the Loipe wants its classic tracks';
const tillerHint = (ctx) => (ctx.tillerRaised || ctx.tillerLift > 0.03 ? 'Lower the tiller [F]' : ctx.setterRaised ? SETTER_HINT : null);

export const DISCHMA_MISSION = {
  id: 'dischma-loipe',
  title: 'Groom the Dischma trail',
  intro: 'The night shift is calling: the cross-country trail in the Dischma valley needs fresh corduroy. Drive the snowcat along the track with the tiller lowered (F) until 90 % of the trail is groomed. T lowers the track setter: its two plates press the classic tracks into the fresh snow.',
  mode: 'snowcat',
  season: 'winter',
  time: 'golden',
  bonusMs: 6 * 60 * 1000,
  medals: { gold: 6 * 60000, silver: 9 * 60000, bronze: 12 * 60000 },
  colour: '#ff8a3d',
  icon: 'snowcat',
  finish: 'Trail groomed: the corduroy is down, the cross-country skiers can come.',
  get start() {
    const l = dischmaLoipe();
    if (!l) return { x: 1584, z: -151, heading: 0.9 };
    const [x, z, nx, nz] = l.pts;
    const heading = Math.atan2(nx - x, nz - z); // lined up with the track, 6 m before its first point
    return { x: x - Math.sin(heading) * 6, z: z - Math.cos(heading) * 6, heading };
  },
  props: [],
  createState() {
    const l = dischmaLoipe();
    const samples = samplePolyline(l ? l.pts : [], SAMPLE_STEP);
    return { loipe: l, samples, length: l ? l.length : 0, segCount: 0 };
  },
  update(ctx, state) {
    const { array, count } = ctx.segs || { array: null, count: 0 };
    if (!array) return;
    // Only the segments stamped since the last frame (the groom map drops its oldest quarter when full: start over then)
    if (count < state.segCount) state.segCount = 0;
    if (count > state.segCount) {
      markGroomed(state.samples, array, state.segCount, count, GROOM_RADIUS);
      state.segCount = count;
    }
  },
  objectives: [
    {
      id: 'start',
      title: 'Lower the tiller and get on the trail',
      check(ctx, state) {
        const first = state.samples[0] || null;
        return { done: doneFraction(state.samples) > 0, progress: null, text: 'The tiller has to be down for the track to count.', target: first ? { x: first.x, z: first.z } : null, hint: tillerHint(ctx) };
      }
    },
    {
      id: 'groom',
      title: `Groom ${Math.round(DISCHMA_TARGET * 100)} % of the trail`,
      titleText: () => msg('Groom {n} % of the trail', '{n} % der Loipe präparieren', { n: Math.round(DISCHMA_TARGET * 100) }),
      check(ctx, state) {
        const frac = doneFraction(state.samples);
        const next = nearestUndone(state.samples, ctx.x, ctx.z);
        const text = msg('Trail {pct} % groomed · {done} of {all}', 'Loipe {pct} % präpariert · {done} von {all}', { pct: Math.round(frac * 100), done: formatDistance(frac * state.length), all: formatDistance(state.length) });
        return { done: frac >= DISCHMA_TARGET, progress: Math.min(1, frac / DISCHMA_TARGET), text, target: next ? { x: next.x, z: next.z } : null, hint: tillerHint(ctx) };
      }
    }
  ]
};

// ====================================================================================================================
// Mission 2: the Rega, js/missions-data-rega.js (the rescue on the Jakobshorn, the avalanche)
// The Rega pad on the roof of the Spital Davos (js/helipad.js HELIPAD; js/missions.js takes the built pad's position)
export const SPITAL_PAD = { x: -1139, z: 924.5, r: 7 };

// ====================================================================================================================
// Mission 3: avalanche control
// The viewpoint: a shoulder on the Strela side above Davos Dorf (1970 m, LV95 ~2781900/1187100), looking across at
// the south-east flank below the Salezer Horn (above the tree line: the slope whose avalanche reached Davos Dorf in
// 1968). Four zones across its face, 380-430 m off and 160-250 m higher, 39-48° steep, each in clear sight of the
// viewpoint (checked against the terrain grid, js/terrain.js groundHeight)
const LAWINEN_VIEW = { x: -600, z: -1600 };
const LAWINEN_SLOPE = { x: -850, z: -1900 };
const LAWINEN_AMMO = 12;
export const LAUNCHER = { speed: 150, reloadS: 2.5 }; // m/s muzzle velocity, seconds between two shots
const lawinenZones = () => [
  { x: -753, z: -1980, r: 20 },
  { x: -818, z: -1923, r: 18 },
  { x: -909, z: -1899, r: 18 },
  { x: -922, z: -1802, r: 16 }
];

export const LAWINEN_MISSION = {
  id: 'lawinen-sprengen',
  title: 'Avalanche blasting',
  intro: 'After the fresh snow, the slope below the Salezer Horn has to be triggered before the road below can reopen. You stand on the shoulder opposite with the avalanche launcher: drag to turn and raise the tube (drag up: steeper), the white ring shows the predicted impact, fire with Space or a click. Twelve rounds for four zones.',
  mode: 'person',
  season: 'winter',
  time: 'golden',
  features: ['shooter'],
  bonusMs: 2 * 60 * 1000,
  medals: { gold: 2 * 60000, silver: 3 * 60000, bronze: 4.5 * 60000 },
  colour: '#ffc21a',
  icon: 'blast',
  finish: 'Slope released: all four zones have slid, the road can reopen.',
  ammo: LAWINEN_AMMO,
  zones: lawinenZones(),
  get start() { return { x: LAWINEN_VIEW.x, z: LAWINEN_VIEW.z, heading: headingTo(LAWINEN_VIEW, LAWINEN_SLOPE) }; },
  props: [],
  createState() { return { shots: 0, hits: 0, misses: 0, ammo: LAWINEN_AMMO, inFlight: false }; },
  update(ctx, state) { if (ctx.shooter) Object.assign(state, ctx.shooter); },
  summary(state) {
    return [msg('{a} {shots} · {b} {hits} · {c} missed', (q) => `${q.a} ${q.a === 1 ? 'Schuss' : 'Schüsse'} · ${q.b} Treffer · ${q.c} daneben`,
      { a: state.shots, shots: state.shots === 1 ? 'shot' : 'shots', b: state.hits, hits: state.hits === 1 ? 'hit' : 'hits', c: state.misses })];
  },
  objectives: lawinenZones().map((zone, i, all) => ({
    id: `zone${i + 1}`,
    title: `Trigger zone ${i + 1} of ${all.length}`,
    titleText: () => msg('Trigger zone {n} of {of}', 'Zone {n} von {of} auslösen', { n: i + 1, of: all.length }),
    check(ctx, state) {
      const done = state.hits > i;
      const fail = !done && state.ammo <= 0 && !state.inFlight ? 'Out of ammo' : null;
      const d = dist2d(ctx, zone);
      return { done, progress: null, text: msg('{d} · {n} {rounds} left{missed}', (p) => `${p.d} · noch ${p.n} Schuss${p.k ? ` · ${p.k} daneben` : ''}`, { d: formatDistance(d), n: state.ammo, rounds: state.ammo === 1 ? 'round' : 'rounds', missed: state.misses ? ` · ${state.misses} missed` : '', k: state.misses }), target: { ...zone, style: 'hazard' }, hint: state.inFlight ? 'Shell in flight …' : null, fail };
    }
  }))
};

export const MISSIONS = [DISCHMA_MISSION, ...REGA_MISSIONS, LAWINEN_MISSION, TOEFF_MISSION, TOEFF_POLIZEI_MISSION, ...FUN_MISSIONS, ...SNOW_MISSIONS, ...ICE_MISSIONS, ...SLEDGE_MISSIONS, ...GOLF_MISSIONS, ...LOCAL_MISSIONS, ...MINE_MISSIONS, ...SNOWWORK_MISSIONS, ...MOWING_MISSIONS, ...REFUSE_MISSIONS, ...ALPENROSEN_MISSIONS, ...WORK_MISSIONS, ...SPORT_MISSIONS, ...RESORT_MISSIONS, ...GASTRO_MISSIONS, ...OUTDOOR_MISSIONS, ...HIKE_MISSIONS, ...BARS_MISSIONS, ...EXPERT_MISSIONS, ...WEF_MISSIONS, ...RURAL_MISSIONS, ...SNOWSHOE_MISSIONS, ...CARE_MISSIONS, ...PARAGLIDE_MISSIONS, ...RINK_MISSIONS, ...SPLITBOARD_MISSIONS, ...PISCHAHORN_MISSIONS, ...PFADI_MISSIONS, ...SNOWFARM_MISSIONS, ...PLOUGH_MISSIONS, ...WINTERROAD_MISSIONS, ...RADAR_MISSIONS, ...PHARMACY_MISSIONS, ...POST_MISSIONS, ...JETPACK_MISSIONS, ...VICTORIA_MISSIONS, ...HELIBLAST_MISSIONS, ...ZAMBONI_MISSIONS, ...SAMD_MISSIONS, ...PARSENN_MISSIONS, ...SOS_MISSIONS, ...AMBULANCE_MISSIONS, ...FEUERWEHR_MISSIONS, ...TRIAGE_MISSIONS, ...REANIMATION_MISSIONS, ...OELWEHR_MISSIONS, ...DREHLEITER_MISSIONS, ...POLIZEI_MISSIONS, ...QUIZ_MISSIONS, ...FONDUE_MISSIONS];
// Every mission has a leaderboard: <id>-1 unless it names its own (supabase/migrations/*_all_leaderboards.sql holds the
// limits; a change to a mission's balance gets a new id and the old list closed). Only the day's run is ranked.
export { REGA_MISSION, TOEFF_MISSION, TOEFF_POLIZEI_MISSION };
for (const m of MISSIONS) m.board ??= `${m.id}-1`;

/** A scoreMode mission's score with its unit (def.scoreUnit: 'goals', …; default points), in both languages
 *  (js/messages.js): the end panels, the splits, the medals' limits, the best and the leaderboards' lines and gaps */
const SCORE_UNIT_DE = { pts: ['Pkt.', 'Pkt.'], points: ['Punkte', 'Punkte'], goals: ['Tor', 'Tore'], 'goals ahead': ['Tor Vorsprung', 'Tore Vorsprung'], skiers: ['Skifahrer', 'Skifahrer'], 'WC pts': ['Weltcup-Punkte', 'Weltcup-Punkte'] };
export const scoreText = (def, v) => msg('{n} {unit}', (p) => `${p.n} ${SCORE_UNIT_DE[p.unit]?.[p.n === 1 ? 0 : 1] ?? p.unit}`, { n: Math.round(v), unit: def.scoreUnit || 'pts' });

export const getMission = (id) => MISSIONS.find((m) => m.id === id) || null;
