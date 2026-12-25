import { minuteAtHeight, CIVIL_HEIGHT } from './solar.js';
import { msg } from './messages.js';
import { KEYS } from './storage-keys.js';

// js/game-clock.js
// The game's own time: the day number and the time of day, and from them the season. No three.js and no DOM in here
// (tests/game-clock.test.mjs drives it); js/main.js ticks it every frame and hands what it says on to the light and the
// season every few seconds (a tick is a few float operations and allocates nothing).
//
// The time is one number: `total`, the game minutes since day 0, 00:00.
//
// The mapping: every game day takes exactly 24 real minutes (1440 s), the night (civil dusk to civil dawn, js/solar.js)
// running twice as fast as the day. The hours of daylight differ by season, so the rate does too (DAY_PROFILES below, from
// the sun): a summer day has 16 h 44 of daylight at 1.18 s a game minute and a night at 0.59 s; a winter day 10 h 05 at
// 1.41 s and a night at 0.70 s; the day of the thaw lies between them.
//
// The year has 16 game days: days 0-7 are summer, days 8-15 winter (what happens on them: js/calendar.js), and the season changes
// at midnight, in the dark, which is when what only exists in one season is switched (`seasonAt`). What the eye sees is a
// separate, slow blend (`winterBlendAt`): the first snow falls and settles from 20:00 on the last summer day to 06:00 on
// the first winter day, the thaw takes the last winter day from 06:00 to 18:00.

export const MINUTES_PER_DAY = 1440;
export const REAL_SECONDS_PER_DAY = 1440;
export const YEAR_DAYS = 16;
export const SEASON_DAYS = 8;
export const YEAR_MINUTES = YEAR_DAYS * MINUTES_PER_DAY;

const SNOW_START = 20 * 60; // the last summer day: the first flakes, and the snow starts to settle
const SNOW_END = 6 * 60; // the first winter day: it lies
const THAW_START = 6 * 60; // the last winter day
const THAW_END = 18 * 60;
const FIRST_FLAKES = 30; // game minutes for the snowfall to set in, ...
const LAST_FLAKES = 60; // ... and to stop on the morning of the thaw

export const minuteOfDay = (total) => ((total % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
export const dayOf = (total) => Math.floor(total / MINUTES_PER_DAY);
const yearDay = (day) => ((day % YEAR_DAYS) + YEAR_DAYS) % YEAR_DAYS;
export const dayOfYear = (total) => yearDay(dayOf(total));
export const seasonOfDay = (dayInYear) => (dayInYear < SEASON_DAYS ? 'summer' : 'winter');
export const seasonAt = (total) => seasonOfDay(dayOfYear(total));

// A game day's rates: its civil dawn and dusk, and the seconds a game minute takes by day and by night so that the whole
// day is exactly REAL_SECONDS_PER_DAY. Per calendar day, not per moment, or the snowfall and the thaw would bend the total.
function dayProfile(w) {
  const dawn = minuteAtHeight(CIVIL_HEIGHT, w, true), dusk = minuteAtHeight(CIVIL_HEIGHT, w, false);
  const daylight = dusk - dawn, night = MINUTES_PER_DAY - daylight;
  const perDay = REAL_SECONDS_PER_DAY / (daylight + night / 2);
  return { dawn, dusk, day: perDay, night: perDay / 2 };
}
const SUMMER_DAY = dayProfile(0), WINTER_DAY = dayProfile(1), THAW_DAY = dayProfile(0.5);
export const DAY_PROFILES = Array.from({ length: YEAR_DAYS }, (_, d) => (d < SEASON_DAYS ? SUMMER_DAY : d === YEAR_DAYS - 1 ? THAW_DAY : WINTER_DAY));

// (past an edge for certain: dawn and dusk aren't whole minutes, and rounding could leave the clock a hair short of one for ever)
const EDGE_NUDGE = 1e-7;

/** Where the clock stands `seconds` of real time after `total` (the rate changes at dawn, at dusk and at midnight) */
export function advance(total, seconds) {
  let t = total, left = seconds;
  while (left > 0) {
    const m = minuteOfDay(t);
    const p = DAY_PROFILES[dayOfYear(t)];
    const dark = m < p.dawn || m >= p.dusk;
    const perMinute = dark ? p.night : p.day;
    const edge = (m < p.dawn ? p.dawn : m < p.dusk ? p.dusk : MINUTES_PER_DAY) - m;
    const need = edge * perMinute;
    if (left < need) return t + left / perMinute;
    t += edge + EDGE_NUDGE;
    left -= need;
  }
  return t;
}

/** The real seconds the clock takes from `from` to `to` (to >= from) */
export function realSecondsBetween(from, to) {
  let t = from, s = 0;
  while (t < to) {
    const m = minuteOfDay(t);
    const p = DAY_PROFILES[dayOfYear(t)];
    const dark = m < p.dawn || m >= p.dusk;
    const step = Math.min((m < p.dawn ? p.dawn : m < p.dusk ? p.dusk : MINUTES_PER_DAY) - m, to - t);
    s += step * (dark ? p.night : p.day);
    t += step + EDGE_NUDGE;
  }
  return s;
}

/** How much snow lies (the shared `winter` uniform): 0 summer .. 1 winter, moving only during the snowfall and the thaw */
export function winterBlendAt(total) {
  const d = dayOfYear(total), m = minuteOfDay(total);
  const span = MINUTES_PER_DAY - SNOW_START + SNOW_END;
  if (d === SEASON_DAYS - 1) return m < SNOW_START ? 0 : (m - SNOW_START) / span;
  if (d === SEASON_DAYS) return m < SNOW_END ? (MINUTES_PER_DAY - SNOW_START + m) / span : 1;
  if (d === YEAR_DAYS - 1) return m < THAW_START ? 1 : m >= THAW_END ? 0 : 1 - (m - THAW_START) / (THAW_END - THAW_START);
  return d > SEASON_DAYS ? 1 : 0;
}

/** The snowfall the calendar demands (js/weather.js adds the weather's own): from the evening before the first snow
 *  settles until it lies, 06:00 on the first winter day (the weather's course snows on in that slot and lets it go) */
export function snowfallAt(total) {
  const d = dayOfYear(total), m = minuteOfDay(total);
  if (d === SEASON_DAYS - 1) return m < SNOW_START ? 0 : Math.min(1, (m - SNOW_START) / FIRST_FLAKES);
  if (d === SEASON_DAYS) return m < SNOW_END ? 1 : 0;
  return 0;
}

/** How much of the weather's snowfall the thaw lets through: none once it has begun, after LAST_FLAKES minutes */
export function thawFlakesAt(total) {
  const d = dayOfYear(total), m = minuteOfDay(total);
  return d === YEAR_DAYS - 1 && m >= THAW_START ? Math.max(0, 1 - (m - THAW_START) / LAST_FLAKES) : 1;
}

/** The roads wet with the melt: through the thaw and three hours after it */
export function thawWetAt(total) {
  const d = dayOfYear(total), m = minuteOfDay(total);
  if (d !== YEAR_DAYS - 1 || m < THAW_START) return 0;
  const rise = Math.min(1, (m - THAW_START) / 120), dry = Math.min(1, Math.max(0, (m - THAW_END) / 180));
  return 0.8 * rise * (1 - dry);
}

/** "07:05" */
export function formatClock(total) {
  const m = Math.floor(minuteOfDay(total));
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** The next time the clock shows `minute`, strictly after `total` */
export function nextTimeOfDay(total, minute) {
  const t = dayOf(total) * MINUTES_PER_DAY + minute;
  return t > total ? t : t + MINUTES_PER_DAY;
}

/** The start (00:00) of the next day that lies in `season`, strictly after today */
export function nextSeasonDay(total, season) {
  let d = dayOf(total) + 1;
  while (seasonOfDay(yearDay(d)) !== season) d++;
  return d * MINUTES_PER_DAY;
}

// The sun at 8 deg on a given day: a real morning or evening in either season (07:00 is dark in winter, 18:00 broad day in summer)
export const lightAt = (day, rising) => {
  const start = day * MINUTES_PER_DAY;
  const w = winterBlendAt(start + 12 * 60);
  return start + minuteAtHeight(8, winterBlendAt(start + minuteAtHeight(8, w, rising)), rising);
};

/** The fast-forward's "next season": the first morning after the other season has begun, when the snow lies or has gone */
export function nextSeasonMorning(total) {
  return lightAt(dayOf(nextSeasonDay(total, seasonAt(total) === 'winter' ? 'summer' : 'winter')), true);
}

/** The fast-forward's menu: the next morning and evening by the sun of their day, the next season's first morning */
export function fastForwardTarget(kind, total) {
  if (kind === 'season') return nextSeasonMorning(total);
  const rising = kind === 'morning';
  const today = lightAt(dayOf(total), rising);
  return today > total ? today : lightAt(dayOf(total) + 1, rising);
}

const STORAGE_KEY = KEYS.clock;
const STORAGE_VERSION = 2;
const SAVE_EVERY = 10; // real seconds
// A first visit starts on the first summer day in the morning: the longest way to the first snow, which on the mobile
// profile also means building the winter scenery only when it is needed (js/quality.js lazyWinter)
export const FIRST_VISIT = 9 * 60;

// Version 1 counted in a year of 8 days (0-3 summer, 4-7 winter, the WEF on 5 and 6). Its day becomes the first day not before
// it that is the same thing in the year of 16: summer, the evening of the first snow, winter, the WEF, the thaw. So the
// season, a WEF under way and the time of day stay, and the days' count never falls (js/economy.js pays by it).
const YEAR_OF_8 = [0, 2, 6, 7, 8, 12, 13, 15];
export function fromYearOf8(total) {
  const day = dayOf(total), want = YEAR_OF_8[day % 8];
  return (day + ((want - day) % YEAR_DAYS + YEAR_DAYS) % YEAR_DAYS) * MINUTES_PER_DAY + minuteOfDay(total);
}

export function createGameClock({ storage = null, key = STORAGE_KEY } = {}) {
  let total = FIRST_VISIT;
  try {
    const saved = JSON.parse(storage?.getItem(key) ?? 'null');
    if (Number.isFinite(saved?.total) && saved.total >= 0) total = saved.v === STORAGE_VERSION ? saved.total : saved.v === 1 ? fromYearOf8(saved.total) : total;
  } catch { /* (a first visit, or no storage) */ }
  let frozen = false; // (?time=, __slopdavos.time(): the debug switches hold the time of day)
  let held = false; // (a mission holds the clock at its time)
  let heldWinter = null; // ... and the look of its season (null: as the calendar has it)
  let dirty = true; // the time jumped: js/main.js applies it to the light at once, not at the next step
  let sinceSave = 0;

  const clock = {
    get total() { return total; },
    get minute() { return minuteOfDay(total); },
    get day() { return dayOf(total); },
    get season() { return seasonAt(total); },
    get isWinter() { return seasonAt(total) === 'winter'; },
    get winterBlend() { return heldWinter === null ? winterBlendAt(total) : heldWinter ? 1 : 0; },
    get frozen() { return frozen; },
    get held() { return held; },
    get text() { return formatClock(total); },
    /** Every frame: `seconds` of real time pass */
    tick(seconds) {
      if (frozen || held) return;
      total = advance(total, seconds);
      sinceSave += seconds;
      if (sinceSave >= SAVE_EVERY) clock.save();
    },
    /** The time jumps (the fast-forward, a mission, the debug switches) */
    jumpTo(t) {
      if (!Number.isFinite(t) || t < 0) return;
      total = t;
      dirty = true;
      clock.save();
    },
    /** The time runs on to `t` faster than it would (a night's sleep, js/camper-sleep-world.js): no jump */
    lapse(t) {
      if (frozen || held || !(t > total)) return;
      sinceSave += (t - total) / 30;
      total = t;
      if (sinceSave >= SAVE_EVERY) clock.save();
    },
    /** The time of day, on the same day */
    setMinute(minute) { clock.jumpTo(dayOf(total) * MINUTES_PER_DAY + minute); },
    freeze(on = true) { frozen = !!on; },
    /** A mission: the clock stands still at `t`, showing its season's look ('winter' | 'summer' | null: the calendar's) */
    hold(t, season = null) {
      held = true;
      heldWinter = season === 'winter' ? true : season === 'summer' ? false : null;
      clock.jumpTo(t);
    },
    /** The mission is over: the clock goes on from where it stood */
    release() {
      if (!held) return;
      held = false;
      heldWinter = null;
      dirty = true;
    },
    /** Whether the time jumped since the last call */
    takeJump() { const d = dirty; dirty = false; return d; },
    save() {
      sinceSave = 0;
      try { storage?.setItem(key, JSON.stringify({ v: STORAGE_VERSION, total })); } catch { /* (storage full or off) */ }
    }
  };
  return clock;
}

/** The URL's debug switches: ?winter / ?summer a full day of that season (same time of day), ?time=<HH:MM|preset> holds the time;
 *  `presetMinute(id, w)`: when a named time of day is in that season (js/day-cycle.js) */
export function applyClockSwitches(clock, search, presetMinute = () => undefined) {
  const q = new URLSearchParams(search || '');
  const wantWinter = q.has('winter');
  if (wantWinter || q.has('summer')) {
    const settled = clock.isWinter === wantWinter && winterBlendAt(clock.total) === (wantWinter ? 1 : 0);
    if (!settled) {
      const fullDay = wantWinter ? SEASON_DAYS + 1 : 1;
      const ahead = (fullDay - dayOfYear(clock.total) + YEAR_DAYS) % YEAR_DAYS || YEAR_DAYS;
      clock.jumpTo((clock.day + ahead) * MINUTES_PER_DAY + clock.minute);
    }
  }
  const time = q.get('time');
  if (time) {
    const hm = /^(\d{1,2}):(\d{2})$/.exec(time);
    const minute = hm ? Math.min(23, +hm[1]) * 60 + Math.min(59, +hm[2]) : presetMinute(time, clock.winterBlend);
    if (Number.isFinite(minute)) { clock.setMinute(minute); clock.freeze(true); }
  }
}

/** The clock of the page (the tests build their own with createGameClock) */
export const gameClock = createGameClock({ storage: (() => { try { return globalThis.localStorage ?? null; } catch { return null; } })() });

/** "Day 3 · Summer" for the day of the game (0-based), with a time "Day 3 · Summer · 07:30" (with its German, js/messages.js):
 *  the clock in the HUD (js/main.js), the missions' list (js/missions.js), the fast-forward's veil (js/fast-forward.js) */
export function dayText(day, winter, time = null) {
  const de = (p) => `Tag ${p.n} · ${p.season === 'Winter' ? 'Winter' : 'Sommer'}${p.time ? ` · ${p.time}` : ''}`;
  const params = { n: day + 1, season: winter ? 'Winter' : 'Summer', time };
  return time ? msg('Day {n} · {season} · {time}', de, params) : msg('Day {n} · {season}', de, params);
}

/** When the fast-forward's next season comes: "Tomorrow · 07:00" or "In 3 days · 07:00" */
export function laterText(days, time) {
  return days <= 1 ? msg('Tomorrow · {time}', 'Morgen · {time}', { time }) : msg('In {days} days · {time}', 'In {days} Tagen · {time}', { days, time });
}
