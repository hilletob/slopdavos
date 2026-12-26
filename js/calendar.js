import { MINUTES_PER_DAY, SEASON_DAYS, YEAR_DAYS, dayOf, dayOfYear, formatClock, lightAt, seasonAt, dayText } from './game-clock.js';
import { msg } from './messages.js';

// js/calendar.js
// What happens in Davos in the course of the game's year (js/game-clock.js: 16 days, 0-7 summer, 8-15 winter), in the
// order of the real one: the Tour de Suisse in June, the X-Trails and the Sertig Schwinget at the end of July, 1 August, the
// Wake Weeks on the Davosersee (the cable itself runs all summer: js/wake-world.js),
// the Spengler Cup between Christmas and New Year, the World Economic Forum in January, the season's end at the Bolgen on
// the day of the thaw. No three.js and no DOM in here (tests/calendar.test.mjs).
//
// An event changes at midnight, like a season. It holds what js/event-world.js puts up, the streets js/road-closures.js
// closes and the missions (def.event) that are only open then (js/mission-windows.js). `before` and `after`: the days it is
// being put up and taken down, with a part of its buildings and none of its closures.

const event = (id, day, days, name, de, at, am, extra = {}) => ({ id, day, days, name, de, at, am, before: 0, after: 0, ...extra });

/** { id, day (0-based, of the year), days, name / de, at / am ("at the ..."), before, after } in the order of the year */
export const EVENTS = [
  event('tour', 1, 1, 'Tour de Suisse', 'Tour de Suisse', 'At the Tour de Suisse', 'An der Tour de Suisse'),
  event('xtrails', 3, 1, 'Davos X-Trails', 'Davos X-Trails', 'At the Davos X-Trails', 'An den Davos X-Trails'),
  event('schwinget', 4, 1, 'Sertig Schwinget', 'Sertig-Schwinget', 'At the Sertig Schwinget', 'Am Sertig-Schwinget'),
  event('august', 5, 1, '1 August', '1. August', 'On 1 August', 'Am 1. August'),
  event('wakeweeks', 6, 1, 'Wake Weeks', 'Wake Weeks', 'At the Wake Weeks', 'An den Wake Weeks'),
  event('spengler', 9, 2, 'Spengler Cup', 'Spengler Cup', 'At the Spengler Cup', 'Am Spengler Cup', { before: 1 }),
  event('wef', 12, 2, 'WEF', 'WEF', 'At the WEF', 'Am WEF', { before: 1, after: 1 }),
  event('closing', 15, 1, 'Season\'s end', 'Saisonschluss', 'At the season\'s end', 'Zum Saisonschluss')
];
const BY_ID = new Map(EVENTS.map((e) => [e.id, e]));
export const eventOf = (id) => BY_ID.get(id) ?? null;

// The year by its days: what is on, what is being put up or taken down (an event that is on goes before one being built)
const ON = new Array(YEAR_DAYS).fill(null), PHASE = new Array(YEAR_DAYS).fill(null);
for (const e of EVENTS) {
  for (let i = -e.before; i < e.days + e.after; i++) {
    const d = (e.day + i + YEAR_DAYS) % YEAR_DAYS, phase = i < 0 ? 'before' : i < e.days ? 'on' : 'after';
    if (phase === 'on') ON[d] = e;
    if (phase === 'on' || !PHASE[d]) PHASE[d] = Object.freeze({ event: e, phase });
  }
}

/** The event that is on at the game time `total` (minutes), or null */
export const eventAt = (total) => ON[dayOfYear(total)];
/** Is the event `id` on at `total`? */
export const eventOn = (id, total) => ON[dayOfYear(total)]?.id === id;
/** { event, phase: 'before' | 'on' | 'after' } at `total`, or null: what stands in the town (one object a day of the year) */
export const eventPhase = (total) => PHASE[dayOfYear(total)];

/** The days until the event's first day: 0 while it is on, 1 when it begins at the coming midnight */
export function daysToEvent(id, total) {
  const e = eventOf(id);
  return !e ? Infinity : eventOn(id, total) ? 0 : (e.day - dayOfYear(total) + YEAR_DAYS) % YEAR_DAYS;
}
/** The start (00:00) of the next day on which the event is on, strictly after today */
export function nextEventDay(id, total) {
  if (!BY_ID.has(id)) throw new Error(`unknown event: ${id}`);
  let d = dayOf(total) + 1;
  while (!eventOn(id, d * MINUTES_PER_DAY)) d++;
  return d * MINUTES_PER_DAY;
}
/** The next event to begin after today (one that is on already is not the next, however long it lasts): { event, total: its first morning } */
export function nextEvent(total) {
  const now = eventAt(total);
  for (let d = dayOf(total) + 1; ; d++) {
    const e = eventAt(d * MINUTES_PER_DAY);
    if (e && (e !== now || dayOfYear(d * MINUTES_PER_DAY) === e.day)) return { event: e, total: lightAt(d, true) };
  }
}

export const eventName = (e) => msg(e.name, e.de);
/** "At the WEF: in 3 days" for a mission that waits for its event (js/mission-windows.js) */
export const eventInText = (e, days) => msg('{at|t}: in {days} day{s}', (p, tr) => `${tr(p.at)}: in ${p.days} ${p.days === 1 ? 'Tag' : 'Tagen'}`,
  { at: msg(e.at, e.am), days, s: days === 1 ? '' : 's' });
/** The day as the HUD, the lists and the fast-forward's veil name it: "Day 13 · WEF · 09:20", without an event "Day 3 · Summer · 09:20" */
export function dayLine(total, time = false) {
  const e = eventAt(total), at = time ? formatClock(total) : null, day = dayOf(total);
  if (!e) return dayText(day, seasonAt(total) === 'winter', at);
  const params = { n: day + 1, event: eventName(e), time: at };
  return at ? msg('Day {n} · {event|t} · {time}', 'Tag {n} · {event|t} · {time}', params) : msg('Day {n} · {event|t}', 'Tag {n} · {event|t}', params);
}

/** ?event=<id>: the clock on the event's first day (at the same time of day); nothing if it is on already */
export function applyEventSwitch(clock, search) {
  const id = new URLSearchParams(search || '').get('event');
  if (!BY_ID.has(id) || eventOn(id, clock.total)) return;
  clock.jumpTo(nextEventDay(id, clock.total) + clock.minute);
}

// (the seasons' borders: every event lies in one of them)
if (EVENTS.some((e) => e.day < SEASON_DAYS && e.day + e.days > SEASON_DAYS)) throw new Error('an event across the first snow');
