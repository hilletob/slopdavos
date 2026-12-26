import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { existsSync } from 'node:fs';
import { missionNames, source } from '../tools/build-mission-names.mjs';
import { MISSION_NAMES } from '../js/mission-names.js';
import { DEED_KEYS, deeds, HOMES, PLACES, TRAVEL, byTravel, clock, dayLine, fold, reach, resultText } from '../js/stats-data.js';

// tests/stats-page.test.mjs
// The statistics page (statistik.html, js/stats-page.js): what it knows without the network.
const root = new URL('../', import.meta.url), read = (path) => readFileSync(new URL(path, root), 'utf8');

test('the missions by name, with their lists, in both languages', async () => {
  // (js/mission-names.js itself is written anew by the deploy: what matters is what the tool makes)
  const names = await missionNames();
  assert.match(source(names), /^\/\/ js\/mission-names\.js — GENERATED/);
  assert.equal(new Set(names.map((m) => m.board)).size, names.length);
  assert.ok(names.length > 90 && MISSION_NAMES.length > 90);
  for (const m of names) { assert.ok(m.de && m.en, m.id); assert.doesNotMatch(m.de, /ß/); }
});

test('the way: the farthest place reached is always marked, the names keep their room', () => {
  assert.ok(PLACES.every((p, i) => !i || p.km >= PLACES[i - 1].km));
  assert.deepEqual([reach(0).last, reach(0).marks.length, reach(0).next.de], [null, 0, 'Chur']);
  for (const room of [1 / 7, 0.27]) for (const km of [30, 400, 1106, 5200, 90000]) {
    const r = reach(km, room);
    assert.equal(r.marks.at(-1), r.last);
    assert.ok(r.last.km <= km && (!r.next || r.next.km > km) && r.end >= km);
    for (let i = 1; i < r.marks.length; i++) assert.ok(r.marks[i].km - r.marks[i - 1].km >= r.end * room);
  }
  assert.equal(reach(1106).last.de, 'Kopenhagen');
});

test('the ways of travel by kilometres, hours and speed', () => {
  const travel = [{ kind: 'car', km: 366, hours: 11 }, { kind: 'helicopter', km: 361, hours: 3 }, { kind: 'crane', km: 0, hours: 0.5 }, { kind: 'ski', km: 1, hours: 0.01 }];
  assert.deepEqual(byTravel(travel, 'km').map((t) => t.kind), ['car', 'helicopter', 'ski']);
  assert.deepEqual(byTravel(travel, 'hours').map((t) => t.kind), ['car', 'helicopter', 'crane', 'ski']);
  assert.deepEqual(byTravel(travel, 'speed').map((t) => t.kind), ['helicopter', 'car'], 'half a minute on skis is no speed');
  assert.deepEqual(Object.keys(TRAVEL.de), Object.keys(TRAVEL.en));
});

test('the last thirty days, over the end of the year too', () => {
  const line = dayLine([{ day: '2026-12-31', results: 4 }, { day: '2026-11-01', results: 9 }], '2027-01-02');
  assert.equal(line.length, 30);
  assert.deepEqual([line[0].day, line.at(-1).day], ['2026-12-04', '2027-01-02']);
  assert.deepEqual(line.filter((d) => d.n), [{ day: '2026-12-31', n: 4 }]);
});

test('results as the game writes them', () => {
  assert.equal(clock(61234), '01:01.2');
  const of = (id) => MISSION_NAMES.find((m) => m.id === id);
  assert.equal(resultText(of('mtb-race'), { score: null, ms: 200000 }, 'de'), '03:20.0');
  assert.equal(resultText(of('hockey-penalty'), { score: 1, ms: 1 }, 'de'), '1 Tor Vorsprung');
  assert.equal(resultText(of('hockey-penalty'), { score: 3, ms: 1 }, 'de'), '3 Tore Vorsprung');
  assert.equal(resultText(of('free-flight'), { score: 2345, ms: 1 }, 'en'), '2.3 km');
  assert.equal(fold('Jöriseen'), 'joriseen');
});

test('every home for sale has its name and its picture', async () => {
  const { BASES, isBusiness } = await import('../js/homebase.js');
  void isBusiness;
  assert.deepEqual(BASES.filter((b) => b.price).map((b) => b.id).sort(), Object.keys(HOMES).sort());
  for (const id of Object.keys(HOMES)) assert.ok(existsSync(new URL(`assets/welcome/h-${id}-800.webp`, root)), id);
});

test('the database hands out counts and pseudonyms, to everybody, and nothing else', () => {
  const file = readdirSync(new URL('supabase/migrations/', root)).find((f) => f.endsWith('_stats_page.sql')), sql = read(`supabase/migrations/${file}`);
  assert.match(sql, /revoke all on function public\.stats_page\(\) from public;/);
  assert.match(sql, /grant execute on function public\.stats_page\(\) to anon, authenticated;/);
  assert.doesNotMatch(sql.replace(/^--.*$/gm, ''), /email|auth\.users|'user_id'/);
  const page = read('js/stats-page.js');
  for (const key of ['missions', 'records', 'homes', 'days', 'earned', 'exploredKm2']) { assert.match(sql, new RegExp(`'${key}'`)); assert.match(page, new RegExp(`\\.${key}\\b`)); }
});

test('what else happened: every count of the game has its words, one is one', async () => {
  const { COUNTS, TRAVEL_KINDS } = await import('../js/play-stats.js');
  assert.deepEqual([...DEED_KEYS].sort(), Object.keys(COUNTS).sort());
  assert.deepEqual(Object.keys(TRAVEL.de).sort(), Object.keys(TRAVEL_KINDS).sort());
  const rows = deeds({ travel: [{ kind: 'ski', km: 12.4 }, { kind: 'snowboard', km: 3 }, { kind: 'lift', km: 0.2 }], counts: { camping: 1, crash: 7 } }, 'de');
  assert.deepEqual(rows.map((r) => [r.value, r.text]), [[15, 'Kilometer auf Ski und Brett'], [1, 'Nacht im Camper'], [7, 'Unfälle']]);
  assert.deepEqual(deeds({}, 'en'), []);
});
