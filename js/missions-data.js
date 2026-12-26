import { msg } from './messages.js';
import { SKI_PISTES } from './ski-pistes-data.js';
import { SNOW_MISSIONS } from './missions-data-snow.js'; // the slalom, the big air
import { SLOPESTYLE_MISSION } from './missions-data-slopestyle.js';
import { BIKE_MISSIONS } from './missions-data-bike.js'; // the mountain bike race down the Chüggelibahn
import { FUN_MISSIONS } from './missions-data-fun.js'; // the BOX, the Carjöl lift, the RhB driver
import { BOLGEN_MISSION } from './missions-data-apres.js'; // the après-ski party at the Bolgenschanze
import { GOLF_MISSIONS } from './missions-data-golf.js'; // three holes at the Golf Club Davos
import { ICE_MISSIONS } from './missions-data-ice.js'; // the hockey match
import { CURLING_MISSIONS } from './missions-data-curling.js'; // curling: mixed doubles on the Eisbahn
import { SKATING_MISSIONS } from './missions-data-skating.js'; // speed skating: 1000 m in a pair on the Natureisbahn
import { HORN_SLEDGE_MISSION } from './missions-data-rinerhorn.js'; // the horn sledge race at the Rinerhorn
import { SLEDGE_MISSIONS } from './missions-data-sledge.js'; // the Sommerrodelbahn
import { MINE_MISSIONS } from './missions-data-mine.js'; // ore in the Silberberg mine
import { LOCAL_MISSIONS } from './missions-data-local.js'; // beer run, Gipfeli, raclette, tennis, slide, Kirchner
import { SNOWWORK_MISSIONS } from './missions-data-snowwork.js'; // snow shovel, snow blower
import { MOWING_MISSIONS } from './missions-data-mowing.js'; // the lawn in the Kurpark before the concert
import { REFUSE_MISSIONS } from './missions-data-refuse.js'; // the refuse round through the Hof quarter
import { WORK_MISSIONS } from './missions-data-work.js'; // the crane, the snow haul
import { MUSHROOM_MISSIONS } from './missions-data-mushrooms.js'; // the mushrooms in the Dischma forest
import { ALPENROSEN_MISSIONS } from './missions-data-alpenrosen.js'; // the Alpenrosen below the Strelaberg
import { RESORT_MISSIONS } from './missions-data-resort.js'; // waxing at Hofmänner, the Jakobshorn car park
import { TBAR_MISSIONS } from './missions-data-tbar.js'; // the attendant of the Hauptertäli T-bar
import { GASTRO_MISSIONS } from './missions-data-gastro.js'; // Flämmli in the Rot Liechtli, Pizza Heaven
import { HIKE_MISSIONS } from './missions-data-hike.js'; // up the Schwarzhorn before the sun, to the Jöriseen
import { OUTDOOR_MISSIONS } from './missions-data-outdoor.js'; // the rope park in the Färich, hockey on the Seehofseeli
import { BARS_MISSIONS } from './missions-data-bars.js'; // Nageln in the Tijuana Bar, Barista at the Kafi Klatsch
import { QUIZ_MISSIONS } from './missions-data-quiz.js'; // Gigi's guessing round at the umbrella bar beside Bolgen Plaza
import { CARE_MISSIONS } from './missions-data-care.js'; // a plaster cast at the Spital
import { IBEX_MISSIONS } from './missions-data-ibex.js'; // the ibex hunt on the Schiawang
import { SQUIRREL_MISSIONS } from './missions-data-squirrel.js'; // the six of the Eichhörnliplatz
import { SNOWSHOE_MISSIONS } from './missions-data-snowshoe.js'; // the hare's track on the Junkerboden
import { PARAGLIDE_MISSIONS } from './missions-data-paraglide.js'; // a paraglider flight from the Rinerhorn, in the thermals
import { RINK_MISSIONS } from './missions-data-rink.js'; // fresh ice on the Seehofseeli: the hose, then the ice resurfacer
import { SPLITBOARD_MISSIONS } from './missions-data-splitboard.js'; // a splitboard tour on the Chörbschhorn: up on skins, down on the board
import { SPORT_MISSIONS } from './missions-data-sport.js'; // Davos Nordic, minigolf at the Waldhuus, darts at The Green Wildman, the Schüssla
import { EXPERT_MISSIONS } from './missions-data-expert.js'; // the eye test at Meerkämper Optik, the snow profile for the SLF
import { WEF_MISSIONS } from './missions-data-wef.js'; // the WEF week: the motorcade's escort, the march
import { RURAL_MISSIONS } from './missions-data-rural.js'; // the quad from Heldstab
import { BIO_MISSIONS } from './missions-data-bio.js'; // kitchen waste to the biogas plant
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
import { LOIPE_MISSIONS } from './missions-data-loipe.js'; // the night shift on the Dischma trail with the snowcat
import { WATERSLIDE_MISSIONS } from './missions-data-waterslide.js'; // the season's end at the Bolgen
import { WAKE_MISSIONS } from './missions-data-wake.js'; // the contest at the Wake Weeks on the Davosersee
import { AIRGUARD_MISSIONS } from './missions-data-airguard.js'; // the drone watch at Frauenkirch during the WEF
import { SHUTTLE_MISSIONS } from './missions-data-shuttle.js'; // the WEF's guests flown about
import { HELIPORT_MISSIONS } from './missions-data-heliport.js'; // the marshaller of the WEF's heliport by the lake
import { FESTZELT_MISSIONS } from './missions-data-spengler.js'; // a shift in the Spengler Cup's tent
import { DRONES_MISSIONS } from './missions-data-drones.js'; // the drone show on 1 August
import { SCHWINGET_MISSION } from './missions-data-schwinget.js'; // six bouts in the sawdust of the Sertig
import { NORDIC_MISSIONS } from './missions-data-nordic.js'; // Davos Nordic: the skating sprint, knock-out heats
import { TOUR_MISSIONS } from './missions-data-tourdesuisse.js'; // the breakaway at the Tour de Suisse
import { AVALANCHEUR_MISSIONS } from './missions-data-avalancheur.js'; // avalanche blasting with the Avalancheur below the Salezer Horn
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
//     features: ['avalancheur' | 'policeCar' | ...] (runtime extras in js/missions.js),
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
// a few turns)
//
// `ctx` is the frame as js/missions.js assembles it from the controllers:
//   { mode, x, y, z, heading, speed, verticalSpeed, agl (m over the surface under the player), tillerRaised, tillerLift, setterRaised (the track setter folded up),
//     segs: { array: Float32Array [ax, az, bx, bz, s, pass], count }, highBeam, blueLight, night, dt (s),
//     t (ms since the clock started, 0 before), rega: { phase } }

export const BEST_TIMES_KEY = KEYS.bestTimes;

// --- Geometry helpers ------------------------------------------------------------------------------------------------
/** The length (m) of a flat polyline [x0, z0, x1, z1, ...] */
export function polylineLength(pts) {
  let len = 0;
  for (let i = 2; i < pts.length; i += 2) len += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
  return len;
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

// --- Best times (localStorage, one map { [mission id @ variant]: ms }) ---------------------------------------------
export const bestTimeKey = (missionId, variant = null) => (variant ? `${missionId}@${variant}` : missionId);
/** The variant a run's best time is kept under: the night's, and one for each set of rules (def.rules 2, 3, ...: a time over
 *  another distance is no best to beat) */
export const bestVariant = (def, night = false) => [night && 'night', def.rules > 1 && `r${def.rules}`].filter(Boolean).join('-') || null;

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


// (Mission 1, the night shift on the Dischma trail: js/missions-data-loipe.js)

// ====================================================================================================================
// Mission 2: the Rega, js/missions-data-rega.js (the rescue on the Jakobshorn, the avalanche)
// The Rega pad on the roof of the Spital Davos (js/helipad.js HELIPAD; js/missions.js takes the built pad's position)
export const SPITAL_PAD = { x: -1139, z: 924.5, r: 7 };

// (Mission 3, avalanche control with the Avalancheur: js/missions-data-avalancheur.js)

export const MISSIONS = [...LOIPE_MISSIONS, ...DRONES_MISSIONS, ...WAKE_MISSIONS, SCHWINGET_MISSION, ...REGA_MISSIONS, ...AVALANCHEUR_MISSIONS, TOEFF_MISSION, TOEFF_POLIZEI_MISSION, ...FUN_MISSIONS, BOLGEN_MISSION, ...SNOW_MISSIONS, SLOPESTYLE_MISSION, ...BIKE_MISSIONS, ...SKATING_MISSIONS, ...ICE_MISSIONS, ...CURLING_MISSIONS, HORN_SLEDGE_MISSION, ...SLEDGE_MISSIONS, ...GOLF_MISSIONS, ...LOCAL_MISSIONS, ...IBEX_MISSIONS, ...SQUIRREL_MISSIONS, ...MINE_MISSIONS, ...SNOWWORK_MISSIONS, ...MOWING_MISSIONS, ...REFUSE_MISSIONS, ...ALPENROSEN_MISSIONS, ...MUSHROOM_MISSIONS, ...WORK_MISSIONS, ...NORDIC_MISSIONS, ...SPORT_MISSIONS, ...TBAR_MISSIONS, ...RESORT_MISSIONS, ...GASTRO_MISSIONS, ...OUTDOOR_MISSIONS, ...HIKE_MISSIONS, ...BARS_MISSIONS, ...EXPERT_MISSIONS, ...WEF_MISSIONS, ...RURAL_MISSIONS, ...BIO_MISSIONS, ...SNOWSHOE_MISSIONS, ...CARE_MISSIONS, ...PARAGLIDE_MISSIONS, ...RINK_MISSIONS, ...SPLITBOARD_MISSIONS, ...PISCHAHORN_MISSIONS, ...PFADI_MISSIONS, ...SNOWFARM_MISSIONS, ...PLOUGH_MISSIONS, ...WINTERROAD_MISSIONS, ...RADAR_MISSIONS, ...PHARMACY_MISSIONS, ...POST_MISSIONS, ...JETPACK_MISSIONS, ...VICTORIA_MISSIONS, ...HELIBLAST_MISSIONS, ...ZAMBONI_MISSIONS, ...FESTZELT_MISSIONS, ...HELIPORT_MISSIONS, ...SHUTTLE_MISSIONS, ...AIRGUARD_MISSIONS, ...WATERSLIDE_MISSIONS, ...TOUR_MISSIONS, ...SAMD_MISSIONS, ...PARSENN_MISSIONS, ...SOS_MISSIONS, ...AMBULANCE_MISSIONS, ...FEUERWEHR_MISSIONS, ...TRIAGE_MISSIONS, ...REANIMATION_MISSIONS, ...OELWEHR_MISSIONS, ...DREHLEITER_MISSIONS, ...POLIZEI_MISSIONS, ...QUIZ_MISSIONS, ...FONDUE_MISSIONS];
// Every mission has a leaderboard: <id>-1 unless it names its own (supabase/migrations/*_all_leaderboards.sql holds the
// limits; a change to a mission's balance gets a new id and the old list closed). Only the day's run is ranked.
export { REGA_MISSION, TOEFF_MISSION, TOEFF_POLIZEI_MISSION };
for (const m of MISSIONS) m.board ??= `${m.id}-1`;

/** A scoreMode mission's score with its unit (def.scoreUnit: 'goals', …; default points), in both languages
 *  (js/messages.js): the end panels, the splits, the medals' limits, the best and the leaderboards' lines and gaps */
const SCORE_UNIT_DE = { pts: ['Pkt.', 'Pkt.'], points: ['Punkte', 'Punkte'], goals: ['Tor', 'Tore'], 'goals ahead': ['Tor Vorsprung', 'Tore Vorsprung'], skiers: ['Skifahrer', 'Skifahrer'], 'WC pts': ['Weltcup-Punkte', 'Weltcup-Punkte'] };
export const scoreText = (def, v) => msg('{n} {unit}', (p) => `${p.n} ${SCORE_UNIT_DE[p.unit]?.[p.n === 1 ? 0 : 1] ?? p.unit}`, { n: Math.round(v), unit: def.scoreUnit || 'pts' });

export const getMission = (id) => MISSIONS.find((m) => m.id === id) || null;
