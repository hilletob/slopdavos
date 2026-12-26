import { gameClock, minuteOfDay } from './game-clock.js';
import { isWinter } from './season.js';

// js/lift-hours.js
// When the lifts run: the first and the last way up, the last way down. After the operators' own tables:
//  - Davos Klosters Bergbahnen, winter 2026/27 and summer 2027 (davosklostersmountains.ch, operating hours, December 2026)
//  - Schatzalpbahn: the official timetable, line 2872 (tp-info.ch, 2025)
//  - Bünda: skiresort.com. No hours found: the Schatzalp's chairs and T-bar and the nameless drag lifts (as the others: DAY).
//    The Weissfluhgipfel's last way down in winter is the summer's.
// Outside them a lift takes nobody on; it carries on until the last ones are off (js/lift-lines.js, js/bergbahnen.js), and whoever
// rides already gets there: a game day has 24 minutes, a ride takes several of its hours. A mission holds the clock: they run.

const at = (s) => { const [h, m] = s.split(':'); return +h * 60 + +m; };
const H = (from, up, down = up) => ({ from: at(from), up: at(up), down: at(down) });
const DAY = H('9:00', '16:00');
const WINTER = {
  'Parsennbahn|2200': H('8:15', '16:00', '17:00'), 'Parsennbahn|1160': H('8:25', '16:10', '16:50'),
  w20011876: H('8:45', '16:00', '16:20'), // Gipfelbahn
  w29256538: H('8:30', '16:00'), // Parsenn Rapid
  w20011874: H('8:45', '16:00'), w20011878: H('8:45', '16:00'), // Totalp, Schiferbahn 2
  w29258980: H('8:45', '16:15'), // Parsennhüttenbahn
  w29262311: H('8:15', '16:00', '16:45'), w31064394: H('8:22', '16:07', '16:37'), // Jakobshornbahn 1, 2
  w31065221: H('9:00', '16:15'), // Güggel
  w30092545: H('8:30', '16:00'), w30092547: H('8:30', '16:00'), // Carjöl, Fuxägufer
  w31065232: H('9:30', '16:00'), w31065235: H('9:30', '16:00'), // Bolgen, Geissloch
  w37088200: H('8:30', '16:30', '16:45'), // Rinerhornbahn
  w51564631: H('8:45', '16:00'), w51564632: H('8:45', '16:00'), // Juonli
  w32208734: H('8:45', '16:15', '16:30'), // Pischabahn
  w213404322: H('9:30', '16:15'), // Bünda
  'Schatzalp-Bahn|750': H('8:00', '24:00')
};
const SUMMER = {
  'Parsennbahn|2200': H('8:20', '16:00', '17:00'), 'Parsennbahn|1160': H('8:30', '16:10', '16:50'),
  w29262311: H('8:30', '16:30', '17:30'), w31064394: H('8:40', '16:40', '17:10'),
  w37088200: H('8:30', '16:45', '17:00'),
  'Schatzalp-Bahn|750': H('8:00', '24:00')
};

/** A lift's hours in minutes of the day: { from, up (the last way up), down (the last way down) } */
export const liftHours = (id, winter = isWinter()) => (winter ? WINTER : SUMMER)[id] || DAY;

/** Whether the lift takes somebody on at `end` ('valley' | 'top'); without an end: at either */
export function liftOpen(id, end = 'top', { minute = minuteOfDay(gameClock.total), winter = isWinter(), held = gameClock.held } = {}) {
  if (held) return true;
  const h = liftHours(id, winter);
  return minute >= h.from && minute <= (end === 'valley' ? h.up : h.down);
}

const text = (m) => `${Math.floor(m / 60)}.${String(m % 60).padStart(2, '0')}`;
/** "8.15–16.00": the first and the last departure from `end` */
export function hoursText(id, end = 'valley', winter = isWinter()) { const h = liftHours(id, winter); return `${text(h.from)}–${text(end === 'valley' ? h.up : h.down)}`; }
