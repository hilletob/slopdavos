import { SUPABASE_URL, SUPABASE_KEY } from './account-config.js';
import { getClient, hasStoredSession } from './account.js';
import { currentSession } from './play-stats.js';
import { readCharacter } from './player-character.js';
import { KEYS } from './storage-keys.js';
import { gameClock } from './game-clock.js';

// js/personal-text.js
// One sentence on a finished mission, written for this player by a language model (supabase/functions/mission-text). Only
// for a signed-in player who has not switched it off in the account menu, and loaded only then (js/missions.js imports it
// on demand). The game never waits for it: the finished dialog is complete without it, and the sentence joins it when it
// comes within TIMEOUT. The briefings are the game's own short texts (js/mission-briefs.js).
//
// The browser sends the run (time or points, whether it was a best, how many it makes), this visit in a few numbers and
// the character the player wrote for themselves (js/player-character.js); their name the function reads from the database.
// The sentence comes back in the language asked for, so it is kept out of the translation (js/i18n.js: .ai-text).

export const AI_TEXT_KEY = KEYS.aiText; // 'off': switched off in the account menu
export const TIMEOUT = 5000; // ms
const EVENTS_MAX = 4;

/** The language the page shows (js/i18n.js sets it on the document; not imported: that module needs a DOM) */
export const pageLanguage = (doc = globalThis.document) => (String(doc?.documentElement?.lang || '').startsWith('de') ? 'de' : 'en');

export function aiTextOn(storage = globalThis.localStorage) {
  if (!SUPABASE_URL || !hasStoredSession(storage)) return false;
  try { return storage.getItem(AI_TEXT_KEY) !== 'off'; } catch { return false; }
}
export function setAiText(on, storage = globalThis.localStorage) {
  try { if (on) storage.removeItem(AI_TEXT_KEY); else storage.setItem(AI_TEXT_KEY, 'off'); } catch { /* (private mode) */ }
}

// The missions of this visit (js/missions.js notes each end), the latest last
const events = [];
/** `outcome`: 'finished' | 'failed' | 'aborted' */
export function noteMission(id, outcome) {
  events.push({ mission: id, outcome });
  if (events.length > EVENTS_MAX) events.shift();
}

/** This visit for the request: minutes played, the way of travel used most, the last missions, and the game's own time
 *  (`clock`: { minute of the day, season }, js/game-clock.js: the sentence speaks of that, not of the wall clock) */
export function sessionFacts({ session = currentSession(), clock = gameClock, log = events } = {}) {
  const top = Object.entries(session?.modes || {}).sort((a, b) => b[1].ms - a[1].ms)[0];
  return {
    minutes: Math.round((session?.playMs || 0) / 60000),
    minute: Number.isFinite(clock?.minute) ? Math.floor(clock.minute) : null,
    season: clock?.season === 'winter' || clock?.season === 'summer' ? clock.season : null,
    mode: top?.[0] ?? null,
    events: log.slice(-EVENTS_MAX)
  };
}

/** What the function is asked. `title`, `brief`, `summary`: the mission's texts and the result's extra lines as the page
 *  shows them, `result`: MissionRun.result, `runs`: how many runs this one makes */
export function requestBody({ def, title = def.title, brief, summary = [], result, runs = 1, lang, character = '', session = null }) {
  const body = {
    mission: def.id, title, brief, lang, runs,
    result: {
      ms: Math.round(result.total), score: Number.isFinite(result.score) ? result.score : null,
      improved: !!result.improved, first: !!result.award?.first
    }
  };
  if (summary.length) body.summary = summary.slice(0, 4);
  if (character) body.character = character;
  if (session) body.session = session;
  return body;
}

async function sessionToken() {
  const supabase = await getClient();
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token || null;
}

/** The sentence on a run, or null: switched off, signed out, over the day's allowance, the function out of reach or too
 *  slow, or an answer it would not pass on. The arguments: see requestBody. */
export async function runComment({ lang = pageLanguage(), ...run },
  { fetcher = fetch, storage = globalThis.localStorage, token = sessionToken, session = sessionFacts } = {}) {
  if (!aiTextOn(storage) || !run.brief || !Number.isFinite(run.result?.total)) return null;
  try {
    const access = await token();
    if (!access) return null;
    const response = await fetcher(`${SUPABASE_URL}/functions/v1/mission-text`, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, authorization: `Bearer ${access}`, 'content-type': 'application/json' },
      body: JSON.stringify(requestBody({ ...run, lang, character: readCharacter(storage), session: session() })),
      signal: AbortSignal.timeout(TIMEOUT)
    });
    if (!response.ok) return null;
    const { text } = await response.json();
    return typeof text === 'string' && text.trim() ? text : null;
  } catch { return null; }
}
