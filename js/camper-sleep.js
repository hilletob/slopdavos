import { SEEGALERIE_BAYS } from './seegalerie-lot.js';
import { DAY_PROFILES, dayOfYear, fastForwardTarget, formatClock, minuteOfDay } from './game-clock.js';
import { witness } from './police-watch.js';
import { francsText } from './economy.js';
import { msg } from './messages.js';

// js/camper-sleep.js
// Sleeping in a van with a pop-up roof (the VW T3 campers, the Kia PV5 camper): the rules and the words. The night passes
// as a time-lapse, not as a jump: the traffic drives on, and camping wild is found out only if one of its patrol cars
// really drives past in the dark and has the van in plain sight. That costs once a night: with the fine paid one sleeps on, there
// or anywhere else. On the campsites nobody minds; by day neither.
// No three.js and no DOM (tests/camper-sleep.test.mjs); js/camper-sleep-world.js is the runtime.

/** The paints of the VW T3s with a pop-up roof (js/vw-t3-body.js T3_LOOKS `camper`: the paint says which van it is) */
export const T3_CAMPER_PAINTS = [0x26703a, 0xe2a116, 0x1a4459, 0xe7e5da];
const linear = (c) => (c < 0.04045 ? c * 0.0773993808 : (c * 0.9478672986 + 0.0521327014) ** 2.4);
const T3_CAMPERS = T3_CAMPER_PAINTS.map((hex) => [hex >> 16, (hex >> 8) & 255, hex & 255].map((v) => linear(v / 255)));
/** Has this vehicle ({ bodyType, paint: linear rgb }) a pop-up roof to sleep under? */
export const isCamper = (v) => v?.bodyType === 'pv5camper'
  || (v?.bodyType === 't3' && !!v.paint && T3_CAMPERS.some((p) => Math.hypot(p[0] - v.paint[0], p[1] - v.paint[1], p[2] - v.paint[2]) < 0.012));

export const SLEEP = {
  still: 0.4, away: 0.9, // m/s: the van stands; it is being driven off (that wakes you)
  rate: 30, longest: 22, // game minutes a second, or as many as it takes to be through in so many seconds
  sight: { sight: 60, near: 12, cone: 0.2 }, // how a patrol car driving past sees a van in the dark (js/police-watch.js witness)
  passing: 1, // m/s: it drives past, it does not just stand about
  fine: 150 // Fr. at most, once a night
};

/** The official pitches (OpenStreetMap; the one at the lake as js/seegalerie-lot.js lays it out). `ring` or `at` + `r`; `sign`: its board */
export const CAMPSITES = [
  { id: 'rinerlodge', name: 'RinerLodge', sign: { x: -3633.5, z: 5796, yaw: 0.2 },
    ring: [[-3638.6, 5790.6], [-3637.9, 5724.5], [-3617.7, 5617.6], [-3624.7, 5614.9], [-3638, 5609.6], [-3645.2, 5622.4], [-3681.3, 5718.3], [-3682.8, 5806.3], [-3645.9, 5820.9]] },
  { id: 'davosersee', name: 'Stellplatz Davosersee', sign: { x: 1172.5, z: -2383.5, yaw: -2.2 }, spots: SEEGALERIE_BAYS.filter((b) => b[7]).map((b) => [b[0], b[1]]), r: 6 },
  { id: 'sunstar', name: 'Sunstar Camping', sign: { x: -866, z: 361, yaw: -2.1 }, ring: [[-848.8, 332.2], [-868.6, 367.8], [-851.5, 377.8], [-830.4, 343]] },
  { id: 'frauenkirch', name: 'Stellplatz Frauenkirch', sign: { x: -2303.5, z: 3637.5, yaw: 1.1 }, spots: [[-2306.9, 3642.3]], r: 16 }
];
const EDGE = 6; // (m beyond the mapped outline: the van need not stand on the line)
function inRing(ring, x, z) {
  let inside = false, d = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[j], dx = bx - ax, dz = bz - az;
    if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    d = Math.min(d, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return inside || d < EDGE;
}
/** The campsite (x, z) lies on, or null */
export const campsiteAt = (x, z) => CAMPSITES.find((s) => (s.ring ? inRing(s.ring, x, z) : s.spots.some(([a, b]) => Math.hypot(a - x, b - z) < s.r))) || null;
/** The middle of a site, for the map */
export const middleOf = (s) => { const p = s.ring || s.spots; return { x: p.reduce((a, q) => a + q[0], 0) / p.length, z: p.reduce((a, q) => a + q[1], 0) / p.length }; };

/** Is it dark (civil dusk to civil dawn of that day)? */
export function isNight(total) {
  const p = DAY_PROFILES[dayOfYear(total)], m = minuteOfDay(total);
  return m < p.dawn || m >= p.dusk;
}
const LONGEST_BED = 16.5 * 60; // (game minutes: nobody lies down in the evening until the next evening)
/** How long one can lie down now: [{ kind: 'morning' | 'evening', total }], the next one first */
export const sleepTargets = (total) => ['morning', 'evening'].map((kind) => ({ kind, total: fastForwardTarget(kind, total) })).filter((q) => q.total - total < LONGEST_BED).sort((a, b) => a.total - b.total);

/**
 * A sleep from `from` to `to` at (x, z). step(dt, patrols, clear) → null | { type: 'found', by } | { type: 'morning' }; `total` is where the
 * clock stands. `patrols` () => [{ x, z, yaw, v }], `clear` as in js/police-watch.js: asked only in the dark, off the campsites,
 * and not once this night's fine is `paid`.
 */
export function createSleep({ from, to, x, z, site = campsiteAt(x, z), paid = false }) {
  const rate = Math.max(SLEEP.rate, (to - from) / SLEEP.longest), me = { x, z };
  const s = {
    total: from, to, site, paid,
    step(dt, patrols, clear) {
      s.total = Math.min(to, s.total + rate * Math.min(dt, 0.1));
      if (!site && !paid && isNight(s.total)) {
        const by = witness(patrols().filter((q) => q.v > SLEEP.passing), me, clear, SLEEP.sight);
        if (by) return { type: 'found', by };
      }
      return s.total >= to ? { type: 'morning' } : null;
    }
  };
  return s;
}
/** The fine, never more than the wallet holds */
export const campingFine = (francs) => Math.max(0, Math.min(SLEEP.fine, Math.floor(francs)));

// --- The words ------------------------------------------------------------------------------------------------------------------
export const sleepLabel = () => msg('Sleep', 'Schlafen');
export const wakeLabel = () => msg('Wake up', 'Aufwachen');
export const bedText = () => msg('Bed under the pop-up roof', 'Bett unter dem Schlafdach');
export const placeText = (site) => (site ? msg('Campsite: {name}', 'Campingplatz: {name}', { name: site.name }) : msg('Camping wild', 'Wildcampen'));
export const ruleText = (site, paid = false) => (site ? msg('You may stay the night here.', 'Hier darfst du über Nacht stehen.')
  : paid ? msg('The police have already been to see you tonight: until the morning nobody disturbs you.', 'Die Polizei war heute Nacht schon bei dir: Bis am Morgen stört dich niemand mehr.')
  : msg('Not allowed in Davos. If a patrol drives past at night and sees you, it costs up to {fr}.', 'In Davos verboten. Fährt nachts eine Streife vorbei und sieht dich, kostet das bis zu {fr}.', { fr: francsText(SLEEP.fine) }));
export const untilText = ({ kind, total }) => (kind === 'morning' ? msg('Sleep until the morning ({time})', 'Bis am Morgen schlafen ({time})', { time: formatClock(total) })
  : msg('Lie down until the evening ({time})', 'Bis am Abend hinlegen ({time})', { time: formatClock(total) }));
export const sleepOnText = ({ total }) => msg('Sleep on until the morning ({time})', 'Weiterschlafen bis am Morgen ({time})', { time: formatClock(total) });
export const goodNightText = () => msg('Good night', 'Gute Nacht');
export const morningText = () => msg('Slept well', 'Gut geschlafen');
export const morningSubText = (site, paid = false) => (site ? msg('Good morning from {name}', 'Guten Morgen, {name}', { name: site.name }) : paid ? msg('Good morning', 'Guten Morgen') : msg('Nobody noticed you', 'Niemand hat dich bemerkt'));
export const foundKicker = () => msg('Police · {what}', 'Polizei · {what}', { what: 'Davos' });
export const foundTitle = () => msg('Knock, knock', 'Es klopft ans Fenster');
export const foundText = (time) => msg('It is {time}. A patrol drove past and saw your van. Camping wild is not allowed in Davos.', 'Es ist {time}. Eine Streife ist vorbeigefahren und hat deinen Bus gesehen. Wildcampen ist in Davos verboten.', { time });
export const fineText = (fine) => (fine ? msg('Fine {fr}', 'Busse {fr}', { fr: francsText(fine) }) : msg('An empty wallet: this time it is a warning', 'Das Portemonnaie ist leer: diesmal bleibt es bei einer Ermahnung'));
export const driveOnText = () => msg('Drive on', 'Weiterfahren');
export const camperHintText = () => msg('A van with a pop-up roof', 'Ein Bus mit Schlafdach');
export const camperHintSubText = () => msg('Stop anywhere and lie down: campsites are on the map', 'Anhalten und hinlegen: Campingplätze sind auf der Karte');
