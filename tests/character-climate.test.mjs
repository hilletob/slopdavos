// js/character/climate.js, street.js: what the passers-by wear goes with the weather, and nobody is seen to change.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { readPeople } from '../js/character/library.js';
import { CLIMATES, climateOf, clothesFor, gearAlong, gearOf, umbrellaUp } from '../js/character/climate.js';
import { BOTTOMS, HATS, SHOES, TOPS } from '../js/character/wardrobe.js';
import { life } from '../js/character/life.js';
import { gameClock } from '../js/game-clock.js';
import { peopleCrowd } from '../js/character/street.js';
import { PersonRig } from '../js/pedestrians.js';

test('the climate: by season, weather and hour, steady on the edge', () => {
  const at = (winter, minute, weather, was) => climateOf({ winter, minute, weather }, was);
  assert.equal(at(false, 780, {}), 'hot'); assert.equal(at(false, 400, {}), 'mild'); assert.equal(at(false, 780, { overcast: 1 }), 'mild');
  assert.equal(at(false, 780, { rain: 0.6 }), 'rain'); assert.equal(at(true, 780, {}), 'winter'); assert.equal(at(true, 780, { snow: 0.8 }), 'snow');
  assert.equal(at(false, 780, { rain: 0.1 }), 'hot'); assert.equal(at(false, 780, { rain: 0.1 }, 'rain'), 'rain');
});

test('the clothes exist; no bare arms or legs in the cold, nobody bareheaded in falling snow', () => {
  for (const c of CLIMATES) for (const body of ['woman', 'man', 'girl', 'boy']) for (let i = 0; i < 8; i++) {
    const o = clothesFor(body, i, c);
    assert.ok(TOPS[o.top] && BOTTOMS[o.bottom] && SHOES[o.shoes] && HATS[o.hat], `${c} ${body} ${i}: ${o.top} ${o.bottom} ${o.shoes} ${o.hat}`);
    if (c !== 'hot') assert.ok(o.top !== 'tee' && o.bottom !== 'shorts', `${c}: ${o.top}`);
    if (c === 'winter' || c === 'snow') assert.match(o.top, /Jacket/);
    if (c === 'snow') assert.ok(['beanie', 'pompom', 'skiHelmet'].includes(o.hat));
  }
  assert.ok(umbrellaUp('rain', 0.9) && !umbrellaUp('hot', 0) && !umbrellaUp('snow', 0.9));
});

test('in winter some are on their way with skis, some with a snowboard: by day, in the boots for it', () => {
  const gear = (c) => ['woman', 'man'].flatMap((body) => Array.from({ length: 8 }, (_, i) => gearOf(clothesFor(body, i, c)))).filter(Boolean);
  assert.deepEqual([...new Set(gear('winter'))].sort(), ['board', 'skis']); assert.ok(gear('winter').length <= 5);
  assert.ok(gear('snow').length && !gear('mild').length && !gear('hot').length && !gear('rain').length);
  assert.ok(gearAlong(660, 0.2) && !gearAlong(660, 0.95) && !gearAlong(1380, 0.2));
});

test('the weather changes: whoever is in sight keeps their clothes, umbrellas go up one by one, the street follows', () => {
  const raw = zlib.gunzipSync(fs.readFileSync(new URL('../assets/models/character/people.bin.gz', import.meta.url))), real = performance.now;
  let t = 1000; performance.now = () => t * 1000;
  try {
    life.climate = 'hot'; gameClock.total ??= 780;
    const crowd = peopleCrowd(40, { role: 'street' }), rigs = Array.from({ length: 40 }, (_, i) => new PersonRig({ seed: i * 0.618 + 0.1, female: i % 2 === 1 }));
    crowd.lib = readPeople(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
    const frame = (list) => { t += 1 / 30; crowd.begin(); for (const r of list) { r.advanceHands?.(1 / 30); crowd.add(r, 10); } crowd.end(); };
    const stay = rigs.slice(0, 20), wears = () => stay.map((r) => [r.who, r.tint?.join(), crowd.crowd.people[r.who].spec.outfit.top].join());
    for (let f = 0; f < 30; f++) frame(rigs);
    const before = wears(), up = [];
    life.climate = 'rain';
    for (let f = 0; f < 30 * 40; f++) { frame(stay); up.push(stay.filter((r) => r.brolly).length); }
    assert.deepEqual(wears(), before, 'in sight: as they were');
    assert.ok(up.at(-1) > 3 && new Set(up).size > 3, `one after the other: ${[...new Set(up)]}`);
    for (let f = 0; f < 30 * 24; f++) frame([]);
    for (let f = 0; f < 30 * 5; f++) frame(rigs.slice(20));
    const others = rigs.slice(20).map((r) => crowd.kinds[r.who].climate);
    assert.ok(others.every((c) => c === 'rain'), `whoever comes along then: ${others}`);
    crowd.dispose();
  } finally { performance.now = real; life.climate = null; }
});
