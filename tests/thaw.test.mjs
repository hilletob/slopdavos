import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (file) => readFileSync(new URL(`../js/${file}`, import.meta.url), 'utf8');

test('the thaw: the snow lies or is gone, it does not turn transparent', () => {
  const season = read('season.js');
  // (what the ground, the roofs and the boughs mix by is where it lies, not how far the thaw has come)
  for (const name of ['snowyGround', 'snowyRoof']) {
    const body = season.slice(season.indexOf(`export function ${name}`)), end = body.indexOf('\n}\n');
    assert.match(body.slice(0, end), /snowLies\(/, name);
    assert.doesNotMatch(body.slice(0, end), /(winterColour|snow), winter\)|mul\(winter\)\)/, name);
  }
  assert.match(read('golf.js'), /float\(1\)\.sub\(snowLies\(\)\)/, 'the greens under it');
  for (const file of ['loipen.js', 'ski-pistes.js']) assert.match(read(file), /mul\(packedSnow\)/, `${file}: the packed snow stays longest`);
});

test('the course of it: closed in winter, nothing in summer, wherever one stands', () => {
  // (the shares of js/season.js snowLies: together a whole, so that no place is left out at either end)
  const season = read('season.js'), body = season.slice(season.indexOf('const goes = '), season.indexOf('\n', season.indexOf('const goes = ')));
  const shares = [...body.matchAll(/(?:patches|0\.5\)|fine|low|sunny)\.mul\((0\.\d+)\)/g)].map((m) => +m[1]);
  assert.ok(Math.abs(shares.reduce((a, b) => a + b, 0) - 1) < 1e-9, shares.join(' + '));
  const edge = +season.match(/const EDGE = ([\d.]+);/)[1], lies = (w, goes) => Math.min(1, Math.max(0, (w * (1 + edge) - goes) / edge));
  for (const goes of [0, 0.3, 0.7, 1]) { assert.equal(lies(0, goes), 0); assert.equal(+lies(1, goes).toFixed(9), 1); }
  assert.ok(lies(0.6, 0.2) === 1 && lies(0.6, 0.9) === 0, 'half way: white here, gone there');
});
