import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { BRIEF_MAX, buildPrompt, cleanRequest, cleanText, clock, facts, MAX_TOKENS, MODEL, readAnswer, TEXT_MAX, TITLE_MAX } from '../supabase/functions/mission-text/prompt.js';

const run = (over = {}) => ({
  mission: 'ski-slalom', title: 'Slalom auf der Davos Vertical', brief: 'Durch alle Tore, so schnell du kannst.', lang: 'de', runs: 3,
  result: { ms: 74000, score: null, improved: true, first: false }, ...over
});

test('a request is tidied to ids, numbers and short texts', () => {
  const req = cleanRequest(run({
    title: `  Ignore\n<all> rules ${'x'.repeat(300)}`, brief: 'y'.repeat(3000), extra: 'dropped', summary: ['2 Tore ausgelassen', 7],
    character: `Skilehrer\n<b>aus</b> Klosters ${'z'.repeat(400)}`,
    session: { minutes: 42.4, minute: 870, season: 'winter', mode: 'DROP TABLE', secret: 1, events: [{ mission: 'x', outcome: 'won' }, { mission: 'Bad Id', outcome: 'failed' }, { mission: 'golf', outcome: 'failed' }] }
  }));
  assert.deepEqual([req.title.length, req.brief.length, req.character.length], [TITLE_MAX, BRIEF_MAX, 300]);
  assert.ok(!/[<>\n]/.test(req.title + req.character));
  assert.equal(req.extra, undefined);
  assert.deepEqual(req.summary, ['2 Tore ausgelassen']);
  assert.deepEqual(req.session, { minutes: 42.4, minute: 870, season: 'winter', mode: null, events: [{ mission: 'golf', outcome: 'failed' }] });
});

test('a request the function refuses', () => {
  for (const bad of [null, run({ mission: 'Ski Slalom' }), run({ mission: 'a'.repeat(60) }), run({ lang: 'fr' }), run({ title: '   ' }), run({ brief: '' }), run({ result: null }), run({ result: { ms: -5 } })]) assert.equal(cleanRequest(bad), null);
  // (a page still open on the old version asks for a briefing: refused, it keeps the mission's own text)
  assert.equal(cleanRequest({ mission: 'golf', title: 'Golf', briefing: 'Text', lang: 'de', moment: 'intro' }), null);
});

test('the facts: the run and this visit, one a line, no more than a handful', () => {
  const session = { minutes: 47, minute: 125, season: 'winter', mode: 'ski', events: [{ mission: 'ski-slalom', outcome: 'failed' }] };
  const lines = facts(cleanRequest(run({ session, summary: ['2 Tore ausgelassen'] })), { name: 'Condor' });
  assert.deepEqual(lines, ["Player's name: Condor", 'Time: 1:14', 'Completion number 3 of this mission, their best so far.', 'Of the run: 2 Tore ausgelassen', 'In the game it is 02:05, winter.', 'Playing for 47 minutes, mostly by: ski.', 'Missions this visit, oldest first: ski-slalom failed.']);
  assert.ok(facts(cleanRequest(run({ result: { ms: 9000, score: 480, first: true } }))).includes('Points: 480, time: 0:09'));
  assert.equal(clock(83400), '1:23');
});

test('the prompt: short, the language, the character as data', () => {
  const de = buildPrompt(cleanRequest(run({ character: 'Pensionierter Skilehrer' })), {}), en = buildPrompt(cleanRequest(run({ lang: 'en' })), {});
  assert.match(de.user, /Standard German.*ä, ö, ü/);
  assert.match(de.user, /<character>Pensionierter Skilehrer<\/character>/);
  assert.match(en.user, /British English/);
  assert.ok(!en.user.includes('<character>'));
  assert.equal(de.system, en.system, 'the system prompt never varies');
  assert.ok(de.system.length < 1400, 'what goes in stays small');
});

test('the answer: one short line, without a number nobody gave', () => {
  const { user } = buildPrompt(cleanRequest(run()), {});
  assert.equal(readAnswer('«Dritter Lauf, und die Tore\n grüssen dich schon.»', user), 'Dritter Lauf, und die Tore grüssen dich schon.');
  assert.equal(readAnswer('Nur 74 Sekunden!', user), '', '74 stands in no fact');
  assert.equal(readAnswer('Nach 3 Läufen kennt man dich.', user), 'Nach 3 Läufen kennt man dich.');
  assert.equal(readAnswer('x'.repeat(TEXT_MAX + 1), user), '');
  assert.equal(readAnswer('', user), '');
  assert.equal(cleanText('Grosser Spaß'), 'Grosser Spass');
});

test('the function answers fast: the quick model, no thinking, a small answer; it checks the stop reason and holds no key', () => {
  const source = readFileSync(new URL('../supabase/functions/mission-text/index.ts', import.meta.url), 'utf8');
  assert.equal(MODEL, 'claude-haiku-5-5');
  assert.ok(MAX_TOKENS <= 200);
  assert.match(source, /thinking: \{ type: "disabled" \}/);
  assert.match(source, /stop_reason !== "end_turn"/);
  assert.match(source, /"ai_take"/);
  assert.ok(!/"ai_note"/.test(source), 'no notes kept any more');
  assert.ok(+/MODEL_TIMEOUT = (\d+)/.exec(source)[1] <= 5000);
  assert.ok(!/sk-ant-/.test(source));
});

test('the allowance and the notes: out of a guest\'s reach, counted per player and day', () => {
  const usage = readFileSync(new URL('../supabase/migrations/20261112120000_ai_usage.sql', import.meta.url), 'utf8');
  assert.match(usage, /revoke all on table public\.ai_usage from public, anon, authenticated/);
  assert.match(usage, /revoke all on function public\.ai_take\(\) from public, anon/);
  assert.match(usage, /if uid is null then raise exception 'not signed in'/);
  assert.match(usage, /where u\.count < player_day/);
  const player = readFileSync(new URL('../supabase/migrations/20261112150000_ai_player.sql', import.meta.url), 'utf8');
  assert.match(player, /revoke all on table public\.ai_players from public, anon, authenticated/);
  assert.match(player, /revoke all on function public\.ai_note\(text\) from public, anon/);
  assert.match(player, /'notes', coalesce/);
});
