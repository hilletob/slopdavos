import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LAMP_CELL, REACH, bakeTile, groundLight, layOutLamps, readLamps } from '../js/lamp-map.js';
import { BRIGHT_STARS, faintStars, siderealTime, skyMatrix, starVector } from '../js/star-chart.js';
import { sunVector } from '../js/solar.js';

// The night (js/lamp-map.js, js/star-chart.js): the lamps' light as a map, and the stars where they stand over Davos

const mast = (x, z, h = 0) => ({ x, z, h, y: 8.88, ax: 1.5, az: 0, off: false, warm: false });
function bake(lamps, texels = 64) {
  const map = layOutLamps(lamps, texels), atlas = new Uint8Array(map.width * map.height * 4), pages = new Float32Array(map.cols * map.rows * 4);
  for (const t of map.tiles) bakeTile(map, t, atlas, pages);
  return { map, atlas, pages, at: (x, z) => readLamps(map, atlas, pages, x, z) };
}

test('the lamp map: light under a lamp, less beside it, none past its reach, and the height of its foot', () => {
  const m = bake([mast(100, 100, 40), mast(3000, -2000, -118)]);
  const under = m.at(101, 100), beside = m.at(110, 100);
  assert.ok(under.cool > beside.cool && beside.cool > 0);
  assert.ok(Math.abs(under.cool - groundLight(mast(0, 0), 1, 0)) < 0.03);
  assert.equal(m.at(100 + REACH + 8, 100).cool, 0);
  assert.ok(Math.abs(under.h - 40) < 0.5);
  assert.ok(Math.abs(m.at(3000, -2000).h + 118) < 0.5, 'a village below the lake has its lamps too');
  assert.equal(m.at(1500, -1000).cool, 0);
  assert.equal(m.at(1e6, 1e6).cool, 0);
});

test('the lamp map: only the cells with light in them have a tile, and it goes on over their borders', () => {
  const lamps = [mast(LAMP_CELL - 2, 100), mast(8000, 8000)], m = bake(lamps);
  assert.ok(m.map.tiles.length <= 6 && m.map.cols * m.map.rows > 900);
  const left = m.at(LAMP_CELL - 1, 100).cool, right = m.at(LAMP_CELL + 1, 100).cool;
  assert.ok(left > 0 && Math.abs(left - right) < 0.05);
});

test('the lamp map: a lamp knocked over gives no more light', () => {
  const l = mast(50, 50), m = bake([l, mast(90, 50)]);
  assert.ok(m.at(50, 50).cool > 0);
  l.off = true;
  for (const t of m.map.tiles) bakeTile(m.map, t, m.atlas, m.pages);
  assert.equal(m.at(50, 38).cool, 0);
  assert.ok(m.at(90, 50).cool > 0);
});

const turned = ([x, y, z], m) => [m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z];

test('the stars: Polaris in the north at the latitude\'s height, at any hour', () => {
  for (const minute of [0, 300, 1200]) {
    const [x, y, z] = turned(starVector(2.53, 89.26), skyMatrix(siderealTime(minute, 1)));
    assert.ok(Math.abs(Math.asin(y) * 180 / Math.PI - 46.8) < 1 && z < -0.6 && Math.abs(x) < 0.03);
  }
});

test('the stars turn with the sun: where the sun stands among them it is in the game too', () => {
  for (const [w, ra, dec] of [[0, 7.5, 21.6], [1, 19.7, -21.2]]) for (const minute of [200, 700, 1300]) {
    const s = sunVector(minute, w, {}), v = turned(starVector(ra, dec), skyMatrix(siderealTime(minute, w)));
    assert.ok(Math.hypot(s.x - v[0], s.y - v[1], s.z - v[2]) < 1e-6);
  }
});

test('the stars: Orion in the south on a winter\'s evening, not in the summer\'s; the faint ones the same every night', () => {
  const orion = starVector(5.6, -1.2);
  const winter = turned(orion, skyMatrix(siderealTime(22 * 60, 1))), summer = turned(orion, skyMatrix(siderealTime(23 * 60, 0)));
  assert.ok(winter[1] > 0.6 && winter[2] > 0);
  assert.ok(summer[1] < 0);
  assert.deepEqual(faintStars(20), faintStars(20));
  for (const [ra, dec, mag, tint] of BRIGHT_STARS) assert.ok(ra >= 0 && ra < 24 && Math.abs(dec) <= 90 && mag < 5 && Math.abs(tint) <= 1);
});

test('the night\'s modules are preloaded', () => {
  const page = readFileSync(new URL('../play.html', import.meta.url), 'utf8');
  for (const f of ['night-sky.js', 'star-chart.js', 'town-lamps.js', 'lamp-map.js']) assert.ok(page.includes(`<link rel="modulepreload" href="./js/${f}" />`), f);
});
