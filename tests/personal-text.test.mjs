import assert from 'node:assert/strict';
import test from 'node:test';
import { AI_TEXT_KEY, aiTextOn, noteMission, pageLanguage, requestBody, runComment, sessionFacts, setAiText } from '../js/personal-text.js';
import { CHARACTER_KEY, CHARACTER_MAX, cleanCharacter, readCharacter, rememberCharacter } from '../js/player-character.js';
import { createPlayStats, currentSession } from '../js/play-stats.js';
import { WORLD_KEYS } from '../js/account-merge.js';
import { cleanRequest } from '../supabase/functions/mission-text/prompt.js';

const memory = (init = {}) => {
  const map = new Map(Object.entries(init));
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
};
const def = { id: 'ski-slalom', title: 'Slalom on the Davos Vertical' };
const result = { total: 74000.4, score: null, improved: true, award: { first: false } };
const run = { def, brief: 'Through every gate, as fast as you can.', result, runs: 4, lang: 'de' };
const signedIn = (more = {}) => memory({ 'slopdavos-session': '{}', ...more });
const visit = () => ({ minutes: 47, minute: 870, season: 'winter', mode: 'ski', events: [{ mission: 'ski-slalom', outcome: 'failed' }] });
const ok = (text) => async () => ({ ok: true, json: async () => ({ text }) });

test('only for a signed-in player who has not switched it off', async () => {
  const storage = signedIn();
  assert.deepEqual([aiTextOn(memory()), aiTextOn(storage)], [false, true]);
  setAiText(false, storage);
  assert.deepEqual([storage.getItem(AI_TEXT_KEY), aiTextOn(storage)], ['off', false]);
  let calls = 0;
  const ask = (store, over = {}) => runComment({ ...run, ...over }, { fetcher: async () => { calls++; return ok('x')(); }, storage: store, token: async () => 't', session: visit });
  assert.equal(await ask(memory()), null);
  assert.equal(await ask(storage), null);
  setAiText(true, storage);
  assert.equal(await ask(storage, { brief: '' }), null);
  assert.equal(await ask(storage, { result: null }), null);
  assert.equal(calls, 0);
  assert.equal(await ask(storage), 'x');
});

test('the request carries the token, the run, the character and this visit, as the function accepts them', async () => {
  let seen = null;
  const fetcher = async (url, init) => { seen = { url, init }; return { ok: true, json: async () => ({ text: 'Vierter Anlauf.' }) }; };
  const storage = signedIn({ [CHARACTER_KEY]: JSON.stringify('Pensionierter Skilehrer') });
  assert.equal(await runComment({ ...run, summary: ['2 gates missed'] }, { fetcher, storage, token: async () => 'tok', session: visit }), 'Vierter Anlauf.');
  assert.match(seen.url, /\/functions\/v1\/mission-text$/);
  assert.equal(seen.init.headers.authorization, 'Bearer tok');
  assert.ok(seen.init.signal, 'given up after a few seconds');
  const body = JSON.parse(seen.init.body);
  assert.deepEqual(cleanRequest(body), { ...body, title: def.title });
  assert.deepEqual(body.result, { ms: 74000, score: null, improved: true, first: false });
  assert.deepEqual([body.runs, body.character, body.summary], [4, 'Pensionierter Skilehrer', ['2 gates missed']]);
  assert.equal(requestBody({ ...run }).character, undefined);
});

test('anything that goes wrong is no text', async () => {
  const ask = (fetcher, token = async () => 't') => runComment(run, { fetcher, storage: signedIn(), token, session: visit });
  assert.equal(await ask(async () => ({ ok: false, status: 429 })), null);
  assert.equal(await ask(async () => { throw new Error('offline'); }), null);
  assert.equal(await ask(ok('')), null);
  assert.equal(await ask(ok(42)), null);
  assert.equal(await ask(ok('x'), async () => null), null);
  assert.equal(await ask(ok('x'), async () => { throw new Error('sdk'); }), null);
});

test('this visit: the way of travel used most and the last missions', () => {
  for (let i = 0; i < 10; i++) noteMission(`mission-${i}`, i % 2 ? 'finished' : 'failed');
  const s = sessionFacts({ session: { playMs: 47 * 60000, modes: { walk: { ms: 120000 }, ski: { ms: 1800000 } } }, clock: { minute: 870.6, season: 'winter', day: 3 } });
  assert.deepEqual([s.minutes, s.minute, s.season, s.mode], [47, 870, 'winter', 'ski']);
  assert.equal(s.events.length, 4);
  assert.deepEqual(s.events.at(-1), { mission: 'mission-9', outcome: 'finished' });
});

test('the game counts this visit beside the device\'s totals', () => {
  let t = 1000;
  const stats = createPlayStats({ storage: memory(), now: () => t, target: {} });
  stats.tick(1, 'ski', { x: 0, y: 0, z: 0 });
  t += 1000;
  stats.tick(1, 'ski', { x: 10, y: 0, z: 0 });
  assert.equal(currentSession().playMs, 2000);
  assert.equal(Math.round(currentSession().modes.ski.m), 10);
});

test('the character: the player\'s own words, short, with the figure in the cloud save', () => {
  const storage = memory();
  assert.equal(readCharacter(storage), '');
  assert.equal(rememberCharacter('  Pensionierter\nSkilehrer   aus Klosters ', storage), 'Pensionierter Skilehrer aus Klosters');
  assert.equal(storage.getItem(CHARACTER_KEY), '"Pensionierter Skilehrer aus Klosters"');
  assert.equal(readCharacter(storage), 'Pensionierter Skilehrer aus Klosters');
  assert.equal(cleanCharacter('x'.repeat(500)).length, CHARACTER_MAX);
  rememberCharacter('', storage);
  assert.equal(storage.getItem(CHARACTER_KEY), null);
  assert.equal(readCharacter(memory({ [CHARACTER_KEY]: 'not json' })), '');
  assert.equal(WORLD_KEYS.character, CHARACTER_KEY);
});

test('the language is the page\'s', () => {
  assert.equal(pageLanguage({ documentElement: { lang: 'de-CH' } }), 'de');
  assert.equal(pageLanguage({ documentElement: { lang: 'en' } }), 'en');
  assert.equal(pageLanguage(null), 'en');
});
