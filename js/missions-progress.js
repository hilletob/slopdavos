import { readBestTimes } from './missions-data.js';
import { msg } from './messages.js';
import { KEYS } from './storage-keys.js';

// js/missions-progress.js
// The player's progress through the missions: which are completed, the best run of each, and where the missions start in
// the open world. No three.js and no DOM in here (tests/missions-progress.test.mjs drives it with an in-memory storage).
//
// Only a mission's best run counts; the day and night variants share one entry. What it is worth in francs is
// js/economy.js' business, which asks here for the run's share of the full amount (runShare): a mission's limits
// (def.medals: gold, silver, bronze, the steps its difficulty is tuned by) are 100, 70 and 45 %, with everything between
// them in proportion. The player never sees the steps, only the francs and the leaderboards.
//
// Stored in localStorage under PROGRESS_KEY, versioned:
//   { v: 1, missions: { [id]: { bestMs, bestScore?, rules?, runs, at (ms since 1970) } } }
// A mission with `scoreMode: true` is judged by its points instead (def.score(state), higher is better): its limits are
// scores, its entry keeps the best score (bestScore) beside the time of that run.
// A mission whose points mean something else than before says so by `rules: 2` (3, ...): the best score of the old ones
// counts no longer (bestScoreOf), only that it was completed.
// (an older or unreadable entry starts afresh, seeded from the best times js/missions-data.js kept)
// Licences, beside the missions: `licences: { [id]: at (ms since 1970) }` (only there once one is held): a mission's exam
// passed (def.licence, js/missions.js finish()) opens something in the open world for good, e.g. 'paraglider': the free
// flight (js/paraglide-free.js). They go with the progress into the cloud save (js/account-merge.js).

export const PROGRESS_KEY = KEYS.progress;
export const PROGRESS_VERSION = 1;
/** The step a run reaches of the mission's limits { gold, silver, bronze }, or null (ms, a time up to the limit counts;
 *  `scoreMode`: a score from the limit up counts): what the missions' difficulty is tuned and tested by */
export function medalFor(ms, medals, scoreMode = false) {
  if (!medals || !Number.isFinite(ms)) return null;
  for (const m of ['gold', 'silver', 'bronze']) if (Number.isFinite(medals[m]) && (scoreMode ? ms >= medals[m] : ms <= medals[m])) return m;
  return null;
}

/** The limits from a bonus time when a mission has none of its own: gold = the bonus, silver +40 %, bronze +100 %
 *  (rounded to 30 s) */
export function deriveMedals(bonusMs) {
  const r30 = (ms) => Math.round(ms / 30000) * 30000;
  return { gold: bonusMs, silver: r30(bonusMs * 1.4), bronze: r30(bonusMs * 2) };
}

export const missionMedals = (def) => def.medals || (def.bonusMs ? deriveMedals(def.bonusMs) : null);

/** The best score of an entry under the mission's rules of today, or null */
export const bestScoreOf = (entry, def) => (Number.isFinite(entry?.bestScore) && (entry.rules || 1) === (def.rules || 1) ? entry.bestScore : null);

const STEP_SHARES = [['gold', 1], ['silver', 0.7], ['bronze', 0.45]];
/** The least a completed run is worth, however slow */
export const LEAST_SHARE = 0.25;

/** The share (LEAST_SHARE..1) of the full amount a run is worth: `value` (ms, or a score with `scoreMode`) against the limits */
export function runShare(value, limits, scoreMode = false) {
  if (!limits || !Number.isFinite(value)) return LEAST_SHARE;
  // (in "how good", rising either way)
  const good = (v) => (scoreMode ? v : -v);
  const v = good(value);
  let above = null;
  for (const [step, share] of STEP_SHARES) {
    if (!Number.isFinite(limits[step])) continue;
    const at = good(limits[step]);
    if (v >= at) return above && above.at > at ? share + (above.share - share) * ((v - at) / (above.at - at)) : share;
    above = { at, share };
  }
  if (!above) return LEAST_SHARE;
  // (short of the last limit: down to the least at no points, or at twice its time)
  const last = scoreMode ? limits.bronze ?? 0 : limits.bronze ?? limits.gold;
  const part = scoreMode ? (last > 0 ? value / last : 0) : 2 - value / last;
  return LEAST_SHARE + (above.share - LEAST_SHARE) * Math.max(0, Math.min(1, part));
}

/** The share of a mission's best run */
export const entryShare = (def, entry) => runShare(def.scoreMode ? bestScoreOf(entry, def) : entry?.bestMs, missionMedals(def), !!def.scoreMode);

/** The limit from which a run is worth the full amount (ms or points), or null */
export const fullLimit = (def) => missionMedals(def)?.gold ?? null;

export const emptyProgress = () => ({ v: PROGRESS_VERSION, missions: {} });

const LICENCE_KEY = /^[a-z][a-z0-9-]{0,23}$/;
/** The licences of a stored progress, tidied (anything odd is dropped); null for none */
export function cleanLicences(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = {};
  for (const [id, at] of Object.entries(raw)) if (LICENCE_KEY.test(id) && Number.isFinite(at) && at >= 0) out[id] = at;
  return Object.keys(out).length ? out : null;
}
/** Whether the progress holds the licence `id` */
export const hasLicence = (progress, id) => Number.isFinite(progress?.licences?.[id]);
/** The licence `id` granted: { progress (new; the old one is left as it was), first (not held before) } */
export function grantLicence(progress, id, now = 0) {
  if (hasLicence(progress, id)) return { progress, first: false };
  return { progress: { ...progress, licences: { ...(progress.licences || {}), [id]: now } }, first: true };
}

/** How many of `missions` are completed (one taken out of the game may still stand in a save) */
export const completedCount = (progress, missions) => missions.reduce((n, m) => n + (progress?.missions?.[m.id] ? 1 : 0), 0);

/** A fresh progress from the best times (KEYS.bestTimes: { [id or id@variant]: ms }) */
export function progressFromBestTimes(best, missions) {
  const progress = emptyProgress();
  for (const def of missions) {
    if (def.scoreMode) continue; // (judged by points: no best time to seed from)
    let ms = null;
    for (const [key, t] of Object.entries(best || {})) {
      if ((key === def.id || key.startsWith(`${def.id}@`)) && Number.isFinite(t) && (ms === null || t < ms)) ms = t;
    }
    if (ms !== null) progress.missions[def.id] = { bestMs: ms, runs: 1, at: 0 };
  }
  return progress;
}

/** The stored progress (a missing, unreadable or older one: seeded from the best times when `missions` are given) */
export function readProgress(storage, missions = null) {
  let raw = null;
  try { raw = JSON.parse(storage?.getItem(PROGRESS_KEY) || 'null'); } catch { raw = null; }
  if (raw && raw.v === PROGRESS_VERSION && raw.missions && typeof raw.missions === 'object') {
    const progress = emptyProgress();
    for (const [id, e] of Object.entries(raw.missions)) {
      if (!e || typeof e !== 'object') continue;
      progress.missions[id] = {
        bestMs: Number.isFinite(e.bestMs) ? e.bestMs : null,
        ...(Number.isFinite(e.bestScore) ? { bestScore: e.bestScore } : {}),
        ...(e.rules > 1 ? { rules: e.rules } : {}),
        runs: Number.isFinite(e.runs) ? e.runs : 1,
        at: Number.isFinite(e.at) ? e.at : 0
      };
    }
    const licences = cleanLicences(raw.licences);
    if (licences) progress.licences = licences;
    return progress;
  }
  return missions ? progressFromBestTimes(readBestTimes(storage), missions) : emptyProgress();
}

export function saveProgress(storage, progress) {
  try { storage?.setItem(PROGRESS_KEY, JSON.stringify(progress)); return true; } catch { return false; }
}

/**
 * A completed run of `def` in `ms`: the new progress (the old one is left as it was) and what became of it:
 * { progress, award: { share (this run's, runShare), first, before (the entry before the run or null), entry (after it) } }
 * (a scoreMode mission: `score` is what counts, the run's time is kept as bestMs alongside)
 */
export function recordCompletion(progress, def, ms, now = 0, score = null) {
  const prev = progress.missions[def.id] || null;
  const scored = !!def.scoreMode && Number.isFinite(score);
  const entry = {
    bestMs: prev && Number.isFinite(prev.bestMs) ? Math.min(prev.bestMs, ms) : ms,
    runs: (prev?.runs || 0) + 1,
    at: now
  };
  const best = bestScoreOf(prev, def);
  if (scored || best !== null) entry.bestScore = Math.max(scored ? score : -Infinity, best ?? -Infinity);
  if (def.rules > 1) entry.rules = def.rules;
  const next = { v: PROGRESS_VERSION, missions: { ...progress.missions, [def.id]: entry } };
  if (progress.licences) next.licences = progress.licences;
  const share = runShare(def.scoreMode ? (scored ? score : null) : ms, missionMedals(def), !!def.scoreMode);
  return { progress: next, award: { share, first: !prev, before: prev, entry } };
}

/** The progress kept in `storage`, with listeners (the map's pins, the markers' rings, the daily income) */
export function createProgressStore(storage, missions) {
  let progress = readProgress(storage, missions);
  const listeners = new Set();
  return {
    get progress() { return progress; },
    get completed() { return completedCount(progress, missions); },
    entry(id) { return progress.missions[id] || null; },
    record(def, ms, now = Date.now(), score = null) {
      const { progress: next, award } = recordCompletion(progress, def, ms, now, score);
      progress = next;
      saveProgress(storage, progress);
      for (const fn of listeners) fn(progress, award, def);
      return award;
    },
    /** Whether the licence `id` is held (also one a cloud save has written into storage since the start) */
    hasLicence(id) {
      if (hasLicence(progress, id)) return true;
      const stored = readProgress(storage);
      if (!hasLicence(stored, id)) return false;
      progress = { ...progress, licences: { ...(progress.licences || {}), ...stored.licences } };
      return true;
    },
    /** The licence `id` earned: kept and saved; { first } (false: held before) */
    grantLicence(id, now = Date.now()) {
      if (this.hasLicence(id)) return { first: false };
      ({ progress } = grantLicence(progress, id, now));
      saveProgress(storage, progress);
      for (const fn of listeners) fn(progress, null, null);
      return { first: true };
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  };
}

// --- Where the missions start in the world --------------------------------------------------------------------------
export const START_RADIUS = 8; // m: the start circle round a mission's pin
export const START_HEIGHT = 20; // m: a helicopter higher above the pin than this is passing over, not arriving

/** The pin of a mission in the world: its `pin`, else where it starts (a start by teleport is resolved by `teleports`) */
export function missionPin(def, teleports = null) {
  if (def.pin) return { x: def.pin.x, z: def.pin.z };
  const s = def.start;
  const t = s.teleport && teleports ? teleports[s.teleport] : null;
  return t ? { x: t.x, z: t.z } : { x: s.x, z: s.z };
}

/** Whether the player may start `def` from its pin in the given mode: on foot, or in the vehicle the mission is about */
export const canStartIn = (def, mode) => mode === 'person' || mode === def.mode;

/**
 * The mission whose start circle the player stands in: { def, pin, d } of the nearest, or null.
 * `pins` is [{ def, x, z, y? }], `p` the player { x, z, y?, mode }; a pin with y is out of reach START_HEIGHT above it
 */
export function missionInReach(pins, p, radius = START_RADIUS) {
  let best = null;
  for (const pin of pins) {
    if (!canStartIn(pin.def, p.mode)) continue;
    const d = Math.hypot(pin.x - p.x, pin.z - p.z);
    if (d > radius) continue;
    if (Number.isFinite(pin.y) && Number.isFinite(p.y) && Math.abs(p.y - pin.y) > START_HEIGHT) continue;
    if (!best || d < best.d) best = { def: pin.def, pin, d };
  }
  return best;
}

/** The pins within `radius` of (x, z), nearest first (the markers drawn in the world, the radar's pins) */
export function pinsNear(pins, x, z, radius) {
  const out = [];
  for (const pin of pins) {
    const d = Math.hypot(pin.x - x, pin.z - z);
    if (d <= radius) out.push({ pin, d });
  }
  return out.sort((a, b) => a.d - b.d);
}

// --- The words of the completed missions and the bests in the missions' dialogs and pins (with their German,
// js/messages.js); `kind` is 'time' or 'score', the values as js/missions.js writes them out
/** The briefing's line on what the full amount takes: "Full pay from 3:00" (`limit`: as js/missions.js writes it out) */
export const fullLimitText = (limit) => msg('Full pay from {limit}', 'Voller Betrag ab {limit|t}', { limit });
/** "12 of 97 completed" */
export const completedText = (n, of) => msg('{n} of {of} completed', '{n} von {of} erledigt', { n, of });
/** The start's prompt at a mission's pin (js/missions-world.js) */
export const startText = (title) => msg('Start {title}', 'Starten: {title|t}', { title });
/** A mission's pin under the pointer on the map: its title, whether it is done and its window's line if it is closed, each
 *  translated (js/missions-world.js) */
export const pinHoverText = (title, done, closedLabel) => msg(
  `Mission: {title}${done ? ' · Completed' : ''}${closedLabel ? ' · {when}' : ''} · Click to set the waypoint`,
  `Mission: {title|t}${done ? ' · Erledigt' : ''}${closedLabel ? ' · {when|t}' : ''} · Klicken, um den Wegpunkt zu setzen`,
  { title, when: closedLabel });
/** Why a mission stopped when the player changed to a mode its step does not allow (js/missions.js watchPlayer) */
export const modeSwitchText = (mode) => msg('Mode switch ({mode}): the mission was aborted.', 'Moduswechsel ({mode}): Die Mission wurde abgebrochen.', { mode });
export const stepsText = (n) => msg('{n} steps', '{n} Schritte', { n });
export const timeText = (v) => msg('Time {v}', 'Zeit {v}', { v });
export const bestText = (kind, v) => (kind === 'time' ? msg('Best time {v}', 'Bestzeit {v}', { v }) : msg('Best score {v}', 'Bestwert {v|t}', { v }));
export const firstBestText = (kind) => msg('First best {kind}', (p) => (p.kind === 'time' ? 'Erster Zeitwert' : 'Erster Punktestand'), { kind });
export const newBestText = (kind, v, old) => msg('New best {kind} {v} (was {old})', (p, tr) => `${p.kind === 'time' ? 'Neuer Zeitrekord' : 'Neuer Punkterekord'} ${tr(p.v)} (vorher ${tr(p.old)})`, { kind, v, old });
