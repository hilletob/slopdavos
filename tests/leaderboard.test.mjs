import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { cleanName, nameFits, NAME_MAX } from '../js/leaderboard.js';
import { SESSION_KEY } from '../js/account.js';
import { MISSIONS } from '../js/missions-data.js';
import { missionMedals } from '../js/missions-progress.js';

const dir = new URL('../supabase/migrations/', import.meta.url);
const file = readdirSync(dir).find((f) => f.endsWith('_leaderboards.sql'));
const sql = readFileSync(new URL(file, dir), 'utf8');
const boards = new Map([...sql.matchAll(/\('([\w-]+)', '([\w-]+)', (\d+), (\d+)\)/g)].map(([, id, mission, min, max]) => [id, { mission, kind: 'time', min: +min, max: +max }]));
const allFile = readdirSync(dir).find((f) => f.endsWith('_all_leaderboards.sql'));
const allSql = readFileSync(new URL(allFile, dir), 'utf8');
// (the lists of the later migrations too, in their order: a mission rebalanced gets a new list, the old one closed)
const later = readdirSync(dir).filter((f) => f.endsWith('.sql') && f > allFile).sort().map((f) => readFileSync(new URL(f, dir), 'utf8'));
const closed = new Set();
for (const text of [allSql, ...later]) {
  for (const [, id, mission, kind, min, max, cap] of text.matchAll(/\('([\w-]+)', '([\w-]+)', '(time|score)', (\d+), (\d+), (\d+|null)\)/g)) {
    boards.set(id, { mission, kind, min: +min, max: +max, cap: cap === 'null' ? null : +cap });
  }
  for (const [, id] of text.matchAll(/update public\.boards set ranked = false where id = '([\w-]+)'/g)) closed.add(id);
}
// (the lists of missions taken out of the game, the table football at La Onda: the database keeps them as they are)
const gone = new Set(['foosball-la-onda-1']);

test('every list in the migrations belongs to a mission, with limits its medals fit inside', () => {
  assert.ok(MISSIONS.every((m) => m.board), 'every mission is ranked');
  const missions = new Map(MISSIONS.map((m) => [m.board, m]));
  assert.deepEqual([...boards.keys()].filter((id) => !missions.has(id) && !closed.has(id) && !gone.has(id)), [], 'no list without its mission (but the closed ones, and those of missions that are gone)');
  for (const id of closed) assert.ok(boards.has(id) && !missions.has(id), `${id}: closed, no mission ranks on it`);
  for (const id of gone) assert.ok(boards.has(id) && !missions.has(id), `${id}: its mission is gone, no other ranks on it`);
  // (a mission without a row gets its list when it is first started: supabase/migrations/*_boards_on_demand.sql)
  for (const m of MISSIONS.filter((m) => boards.has(m.board))) {
    const b = boards.get(m.board), medals = missionMedals(m);
    assert.equal(b.mission, m.id);
    assert.equal(b.kind, m.scoreMode ? 'score' : 'time', `${m.id}: judged the same way`);
    assert.ok(b.min < b.max, m.id);
    if (m.scoreMode) assert.ok(b.cap >= medals.gold * 2, `${m.id}: a cap of ${b.cap} leaves room above gold ${medals.gold}`);
    else assert.ok(b.min < medals.gold && medals.bronze < b.max, `${m.id}: ${b.min} < ${medals.gold}, ${medals.bronze} < ${b.max}`);
    if (m.timeLimitMs) assert.ok(m.timeLimitMs <= b.max, `${m.id}: the time limit fits`);
  }
});

test('only the day\'s run is ranked: a night variant would need its own list', () => {
  assert.match(readFileSync(new URL('../js/missions.js', import.meta.url), 'utf8'), /get board\(\) \{ return \(!this\.night && this\.def\.board\) \|\| null; \}/);
});

test('a scored run goes to the score list, a time to the time list', () => {
  assert.match(allSql, /b\.id = started\.board_id and b\.ranked and b\.kind = 'time'/);
  assert.match(allSql, /b\.id = started\.board_id and b\.ranked and b\.kind = 'score'/);
  assert.match(allSql, /grant execute on function public\.submit_score\(uuid, integer, integer\) to authenticated/);
  assert.match(allSql, /revoke all on function public\.submit_score\(uuid, integer, integer\) from public, anon/);
  assert.equal([...allSql.matchAll(/security definer set search_path = ''/g)].length, [...allSql.matchAll(/create (or replace )?function/g)].length);
});

test('a name is tidied and checked like on the server', () => {
  assert.equal(cleanName('  Güggel   Hans '), 'Güggel Hans');
  for (const good of ['Bob', 'Güggel Hans', 'Arve-2444', 'x_y', 'a'.repeat(NAME_MAX)]) assert.ok(nameFits(good), good);
  for (const bad of ['ab', 'a'.repeat(NAME_MAX + 1), '<b>x</b>', '-abc', 'abc_', 'a​bc', '']) assert.ok(!nameFits(bad), bad);
  const letters = /LETTER = '([^']+)'/.exec(readFileSync(new URL('../js/leaderboard.js', import.meta.url), 'utf8'))[1];
  assert.ok(sql.includes(`[${letters} _-]{1,18}[${letters}]`), 'the same letters as the check on the table');
});

test('the tables stay closed: the browser only reaches the checking functions', () => {
  assert.match(sql, /revoke all on table public\.boards, public\.profiles, public\.run_starts, public\.scores from public, anon, authenticated/);
  assert.match(sql, /revoke all on function public\.ensure_profile\(uuid\) from public, anon, authenticated/);
  assert.equal([...sql.matchAll(/security definer set search_path = ''/g)].length, [...sql.matchAll(/create function/g)].length);
});

test('the missions recognise a signed-in player by the account\'s own session key, without loading the account for a guest', () => {
  const missions = readFileSync(new URL('../js/missions.js', import.meta.url), 'utf8');
  assert.ok(missions.includes(`getItem('${SESSION_KEY}')`));
  assert.doesNotMatch(missions, /from '\.\/(account|leaderboard)/);
});

// --- The overview (js/leaderboard-overview.js, supabase/migrations/*_leaderboard_overview.sql) ------------------------
const overviewFile = readdirSync(dir).find((f) => f.endsWith('_leaderboard_overview.sql'));
const overviewSql = readFileSync(new URL(overviewFile, dir), 'utf8');

test('the overall list counts the points like the game, capped at what all the missions are worth', async () => {
  const { maxPoints, FIRST_CLEAR_POINTS, MEDAL_POINTS } = await import('../js/missions-progress.js');
  // (a cap above the missions' worth costs nothing, one below it would cut real players: a new mission raises it)
  // (the latest migration that defines save_points has the cap in force)
  const capSql = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().map((f) => readFileSync(new URL(f, dir), 'utf8')).filter((sql) => /function public\.save_points\(/.test(sql)).at(-1);
  const cap = +/least\((\d+), coalesce\(sum/.exec(capSql)[1];
  assert.ok(cap >= maxPoints(MISSIONS), `the cap ${cap} is at least ${maxPoints(MISSIONS)}: raise it in a new migration`);
  assert.ok(overviewSql.includes(`sum(${FIRST_CLEAR_POINTS} + case e.value->>'medal' when 'gold' then ${MEDAL_POINTS.gold} when 'silver' then ${MEDAL_POINTS.silver} when 'bronze' then ${MEDAL_POINTS.bronze} else 0 end)`));
});

test('the overview\'s inner functions stay closed, the lists are open to guests', () => {
  assert.match(overviewSql, /revoke all on function public\.save_points\(jsonb\) from public, anon, authenticated/);
  assert.match(overviewSql, /revoke all on function public\.saves_profile\(\) from public, anon, authenticated/);
  assert.match(overviewSql, /grant execute on function public\.board_view\(text, integer, integer\) to anon, authenticated/);
  assert.match(overviewSql, /grant execute on function public\.points_view\(integer, integer\) to anon, authenticated/);
  assert.equal([...overviewSql.matchAll(/security definer set search_path = ''/g)].length, [...overviewSql.matchAll(/create function/g)].length);
});

test('the comparison: the lead, the gap to the line above and to the leader', async () => {
  const { compareText, timeGap, pointsGap } = await import('../js/leaderboard-ui.js');
  const { formatTime } = await import('../js/missions-data.js');
  const times = { value: (r) => r.total_ms, gap: (ms) => timeGap(ms, formatTime) };
  const row = (place, total_ms, is_me = false) => ({ place, name: `p${place}`, total_ms, is_me, players: 23 });
  assert.equal(compareText([row(1, 30000, true), row(2, 33200)], times), 'You lead by 3.2 s over place 2');
  assert.equal(compareText([row(1, 30000, true)], times), 'You lead');
  assert.equal(compareText([row(1, 30000), row(2, 31000, true), row(3, 32000)], times), 'Place 2 of 23 · 1.0 s behind place 1');
  assert.equal(compareText([row(1, 30000), row(6, 95000), row(7, 99100, true)], times), 'Place 7 of 23 · 4.1 s behind place 6 · 01:09.1 behind the leader');
  assert.equal(compareText([row(1, 30000)], times), null);
  const pts = { value: (r) => r.points, gap: pointsGap };
  assert.equal(compareText([{ place: 1, points: 9000, players: 3 }, { place: 2, points: 8250, is_me: true, players: 3 }], pts), 'Place 2 of 3 · 750 points behind place 1');
});

test('every mission is a list in the overview, after the overall points (and the free flight\'s at the end)', async () => {
  const { overviewTabs } = await import('../js/leaderboard-overview.js');
  const ids = overviewTabs().map((t) => t.id);
  assert.equal(ids[0], 'points');
  assert.equal(ids.at(-1), 'free-flight-1');
  assert.deepEqual(ids.slice(1, -1).sort(), MISSIONS.map((m) => m.board).sort());
});

test('an email and a code are checked before anything is sent', async () => {
  const { emailFits, codeFits, cleanCode } = await import('../js/account.js');
  for (const good of ['a@b.ch', ' hans.muster@example.com ']) assert.ok(emailFits(good), good);
  for (const bad of ['', 'a@b', 'a b@c.ch', '@b.ch', `${'a'.repeat(250)}@b.ch`]) assert.ok(!emailFits(bad), bad);
  assert.equal(cleanCode(' 123 456 '), '123456');
  assert.ok(codeFits('123 456') && codeFits('12345678'));
  assert.ok(!codeFits('12345') && !codeFits('abcdef'));
});

test('a list of scores compares by score, the higher first', async () => {
  const { compareText, listKind } = await import('../js/leaderboard-ui.js');
  const kind = listKind({ format: String, score: (v) => `${Math.round(v)} goals` });
  const row = (place, score, is_me = false) => ({ place, name: `p${place}`, score, total_ms: 60000, is_me, players: 5 });
  assert.equal(compareText([row(1, 12), row(2, 9, true)], kind), 'Place 2 of 5 · 3 goals behind place 1');
  assert.equal(compareText([row(1, 12, true), row(2, 9)], kind), 'You lead by 3 goals over place 2');
  assert.equal(kind.show(row(1, 12)), '12 goals');
});

test('a list nobody has started yet is made by the server, judged the way the mission says', () => {
  const demandFile = readdirSync(dir).find((f) => f.endsWith('_boards_on_demand.sql'));
  const demand = readFileSync(new URL(demandFile, dir), 'utf8');
  assert.match(demand, /revoke all on function public\.start_run\(text, text\) from public, anon;/);
  assert.match(demand, /grant execute on function public\.start_run\(text, text\) to authenticated;/);
  assert.equal([...demand.matchAll(/security definer set search_path = ''/g)].length, [...demand.matchAll(/create function/g)].length);
  const shape = new RegExp(/board ~ '([^']+)'/.exec(demand)[1]);
  for (const m of MISSIONS) assert.ok(m.board.length <= 64 && shape.test(m.board), `${m.board}: a list the server can make`);
  const missions = readFileSync(new URL('../js/missions.js', import.meta.url), 'utf8');
  assert.match(missions, /startRun\(this\.board, this\.def\.scoreMode \? 'score' : 'time'\)/);
});
