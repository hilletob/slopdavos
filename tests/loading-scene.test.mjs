import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { MAP_BOUNDS, PICTURES, SHOTS, SHOT_SECONDS, mapPlace, pickPictures } from '../js/loading-scene.js';
import { WORLD_BOUNDS } from '../js/davos-frame.js';
import { GTA_START } from '../js/vehicle-depots.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test('the loading screen\'s pictures are there, as large as said, each with its line in both languages', () => {
  for (const p of PICTURES) {
    const { size } = statSync(new URL(`../assets/welcome/${p.file}-1600.webp`, import.meta.url));
    assert.ok(Math.abs(size / 1024 - p.kb) < 2, `${p.file}: ${Math.round(size / 1024)} KB`);
    for (const t of [p.head, p.text]) { assert.equal(t.length, 2); assert.ok(t[0] && t[1]); assert.ok(!t[1].includes('ß')); }
    assert.ok(Math.max(...p.text.map((t) => t.length)) <= 125, `${p.file}: three lines on a phone`);
  }
});

test('every start has its five pictures, of its season, none twice, not much to load', () => {
  for (let seed = 1; seed < 400; seed++) for (const winter of [false, true]) for (const night of [false, true]) {
    const got = pickPictures({ winter, night, random: seeded(seed) });
    assert.equal(got.length, SHOTS);
    assert.equal(new Set(got).size, SHOTS);
    assert.ok(got.every((p) => p.season === (winter ? 'w' : 's') && (night || !p.night)));
    assert.ok(got.reduce((n, p) => n + p.kb, 0) <= 700);
    if (winter && night) assert.equal(got[0].file, 'c-oben');
  }
  assert.equal(pickPictures({ first: true })[0].file, 'c-tal-s');
});

test('the animations go by the same round as the pictures, and only move what the compositor moves', () => {
  const css = read('css/style.css'), round = `${SHOTS * SHOT_SECONDS}s`;
  assert.match(css, new RegExp(`loader-shot ${round} linear calc\\(var\\(--i\\) \\* ${SHOT_SECONDS}s\\)`));
// (a line has no time of its own: it stands in its picture's frame, or the two would drift apart)
  assert.doesNotMatch(css.match(/\n\.loader-tip \{[^}]*\}/)[0], /animation/);
  assert.match(read('js/loading-scene.js'), /frame\.append\(img, line\)/);
  for (const [, body] of css.matchAll(/@keyframes loader-[\w-]+ \{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)) for (const [, prop] of body.matchAll(/([\w-]+):/g)) assert.ok(['transform', 'opacity', 'animation-timing-function'].includes(prop), prop);
});

test('the map on the loading screen shows the whole world, its layers what js/main.js says is being built', () => {
  assert.deepEqual(MAP_BOUNDS, [...WORLD_BOUNDS]);
  assert.deepEqual(mapPlace({ x: MAP_BOUNDS[0] + (MAP_BOUNDS[2] - MAP_BOUNDS[0]) / 4, z: (MAP_BOUNDS[1] + MAP_BOUNDS[3]) / 2 }), { left: 25, top: 50 });
  assert.equal(mapPlace({ x: 1e6, z: 0 }), null);
  const parts = [...read('js/main.js').matchAll(/loading\.built\('(\w+)'/g)].map((m) => m[1]), html = read('play.html'), css = read('css/style.css');
  assert.deepEqual(parts, ['ground', 'streets', 'houses', 'rails', 'trees']);
  for (const p of parts) { assert.ok(html.includes(`loader-${p}`)); assert.ok(css.includes(`#loading-overlay.has-${p} .loader-${p}`)); }
  assert.ok(statSync(new URL('../assets/loading/map.webp', import.meta.url)).size < 80 * 1024);
  // (js/start.js puts a first visit where the game does)
  const [, x, z] = read('js/start.js').match(/player = \{ x: (-?\d+), z: (-?\d+) \}/);
  assert.ok(Math.hypot(x - GTA_START.x, z - GTA_START.z) < 2);
});
