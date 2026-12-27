import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { cabinLine, loudness, platformDistance, stationAhead, trainComing } from '../js/announcements.js';
import { LIFT_PLACES, TRAIN_STOPS, busClip, busStops, voiceClips } from '../js/voice-lines.js';
import { LIFT_STOPS } from '../js/lift-stops-data.js';
import { MARCH_SLOGANS } from '../js/missions-data-wef.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { buildLine, routePoint } from '../js/rhb-route.js';
import { loadI18n } from './helpers/dom-stub.mjs';

const line = buildLine(DAVOS_DATA.railways, DAVOS_DATA.stations || [], DAVOS_DATA.meta.bounds), platz = line.stations.find((s) => s.name === 'Davos Platz');
const coming = (left, more = {}) => ({ trains: [{ dir: 'south', s: platz.south - left, nextStop: platz.south, speed: 14, off: 0, dwell: 0, ...more }], line });

test('a train is announced to whoever stands on its platform, in good time', () => {
  const p = routePoint(line.south, platz.south - 40, {});
  assert.equal(trainComing(coming(300), p.x + 3, p.z)?.dir, 'south');
  assert.equal(trainComing(coming(600), p.x, p.z), null, 'too early');
  assert.equal(trainComing(coming(60), p.x, p.z), null, 'it is there');
  assert.equal(trainComing(coming(300), p.x + 300, p.z), null, 'nobody on the platform');
  assert.equal(trainComing(coming(300, { nextStop: Infinity }), p.x, p.z), null, 'it does not stop');
  assert.equal(trainComing(coming(300, { speed: 0 }), p.x, p.z), null, 'it waits');
  assert.equal(trainComing({ trains: [] }, 0, 0), null);
  assert.ok(platformDistance({ line }, 'south', platz.south, p.x, p.z) < 6);
  assert.equal(loudness(10, 20, 90), 1); assert.equal(loudness(95, 20, 90), 0); assert.ok(loudness(50, 20, 90) < 0.5);
});

test('a cabin says welcome, a word on the way and the station; chairs and T-bars say nothing', () => {
  const ride = (kind, to = 'top', id = 'w29262311') => ({ state: 'ride', to, line: { kind, id, stops: LIFT_STOPS[id] } });
  const run = (r, T, winter = true) => { const said = new Set(), out = []; for (let t = 0; t < T; t += 0.5) { const id = cabinLine(r, said, { t, left: T - t, share: t / T, winter }); if (id) out.push(id); } return out; };
  assert.deepEqual(run(ride('tram'), 120), ['lift-welcome', 'lift-tip-winter', 'lift-next-jschalp']);
  assert.deepEqual(run(ride('tram'), 120, false)[1], 'lift-tip-summer');
  assert.deepEqual(run(ride('tram', 'valley'), 120), ['lift-welcome', 'lift-next-platz']);
  assert.deepEqual(run(ride('tram'), 30), ['lift-welcome', 'lift-next-jschalp'], 'a short ride');
  assert.equal(run(ride('funicular', 'top', 'Schatzalp-Bahn|750'), 90)[0], 'lift-welcome-schatzalp');
  assert.deepEqual(run(ride('chair'), 120), []); assert.deepEqual(run(ride('tow'), 120), []);
});

test('every line has its recording, and says what the game says', async () => {
  const list = voiceClips(), by = new Map(list.map((c) => [c.id, c])), { t, setLanguage } = await loadI18n(), home = new URL('../assets/sounds/voices/', import.meta.url);
  assert.equal(by.size, list.length, 'no id twice');
  setLanguage('de');
  MARCH_SLOGANS.forEach(([call, answer], i) => { assert.equal(by.get(`demo-${i}-call`).de, t(call)); assert.equal(by.get(`demo-${i}-answer`).de, t(answer)); });
  for (const name of Object.keys(LIFT_PLACES)) assert.ok(Object.values(LIFT_STOPS).some((s) => s.valley.name === name || s.top.name === name), name);
  const manifest = JSON.parse(readFileSync(new URL('clips.json', home), 'utf8'));
  for (const lang of ['de', 'en']) for (const c of list) {
    if (c[lang] === null) { assert.equal(manifest[lang][c.id], undefined); continue; }
    assert.equal(manifest[lang]?.[c.id], c[lang], `${lang}/${c.id}: npm run build:voices`);
    assert.ok(existsSync(new URL(`${lang}/${c.id}.mp3`, home)), `${lang}/${c.id}`);
  }
});

test('in the train the next station once, some way before it; every bus stop has its clip', () => {
  const t = (left, more = {}) => ({ s: 1000 - left, speed: 14, off: 0, dwell: 0, leg: { stop: { name: 'Davos Glaris', s: 1000 } }, ...more });
  assert.equal(stationAhead(t(500), null, 20), 'train-next-glaris');
  assert.equal(stationAhead(t(500), 1000, 20), null, 'once');
  assert.equal(stationAhead(t(3000), null, 3), 'train-next-glaris', 'as it sets off, like the bus'); assert.equal(stationAhead(t(30), null, 20), null, 'too late');
  assert.equal(stationAhead(t(500), null, 1), null, 'just off'); assert.equal(stationAhead(t(500, { dwell: 5 }), null, 20), null);
  assert.equal(stationAhead(null, null, 9), null); assert.equal(stationAhead(t(500, { leg: { stop: null } }), null, 9), null);
  assert.deepEqual(line.stations.map((s) => s.name).filter((n) => !TRAIN_STOPS[n]), []);
  const ids = new Set(voiceClips().map((c) => c.id));
  for (const name of busStops()) assert.ok(ids.has(busClip(name)), name);
  assert.equal(busClip('Davos Platz, Tobelmühlestrasse'), 'bus-tobelmuehlestrasse');
});
