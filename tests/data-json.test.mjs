import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { asciiJson, dataLoader, dataModule, inSteps, whole } from '../tools/data-json.mjs';
import { smallSource } from '../tools/small-js.mjs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const run = (source, extra) => import(`data:text/javascript;charset=utf-8,${encodeURIComponent(source)}//${extra}`);

test('the big tables hold the same as JSON', async () => {
  for (const f of ['bergbahnen', 'davos-geo', 'ground-markings', 'shops', 'ski-pistes', 'streams', 'tlm-trees', 'tour-routes', 'traffic-signs', 'vbd'].map((n) => `${n === 'davos-geo' ? n : `${n}-`}data`)) {
    const found = dataModule(read(`js/${f}.js`));
    assert.ok(found, f);
    const json = asciiJson(found.json);
    assert.ok(!/[^\x00-\x7f]/.test(json), f); // eslint-disable-line no-control-regex
    const data = (await import(`../js/${f}.js`))[found.name];
    assert.deepEqual(JSON.parse(json), data);
    assert.deepStrictEqual(whole(JSON.parse(JSON.stringify(inSteps(JSON.parse(json))))), JSON.parse(json), f);
  }
  assert.equal(dataModule('export const A = { b: f(1) };'), null);
  assert.equal(dataModule('export const A = [1];\nexport const B = [2];'), null);
});

test('the module takes the text it is handed, once, and reads the file itself without', async () => {
  const code = await smallSource(dataLoader('T', 'x-data.json?v=1').replaceAll('import.meta.url', "'http://localhost/js/x-data.js'"));
  globalThis.slopdavosData = { 'x-data.json?v=1': '{"a":[1,2]}' };
  try {
    assert.deepEqual((await run(code, 1)).T, { a: [1, 2] });
    assert.deepEqual(globalThis.slopdavosData, {});
    let asked = '';
    globalThis.XMLHttpRequest = class { open(m, url) { asked = String(url); } send() { this.status = 200; this.responseText = '[3]'; } };
    assert.deepEqual((await run(code, 2)).T, [3]);
    assert.equal(asked, 'http://localhost/js/x-data.json?v=1');
    globalThis.XMLHttpRequest = class { open() {} send() { this.status = 404; } };
    await assert.rejects(run(code, 3), /x-data\.json\?v=1 404/);
    const data = { a: [-1200.5, 300.1, -1201.5, 300.2, -1202.5, 299.9, -1203.1], b: [[1000.5, 2000, 'x'], [1, 2]], t: Array.from({ length: 9 }, (_, i) => [5000.1 + i, 7000, i, -1]), c: [1, 2], d: null };
    data.t = data.t.map((r) => [Math.round(r[0] * 10) / 10, ...r.slice(1)]);
    const short = JSON.stringify(inSteps(data));
    assert.ok(short.includes('["~",10,') && short.includes('["~",-10,'), short);
    globalThis.slopdavosData = { 'y-data.json?v=1': short };
    const stepped = await smallSource(dataLoader('T', 'y-data.json?v=1', true).replaceAll('import.meta.url', "'http://localhost/js/y-data.js'"));
    assert.deepStrictEqual((await run(stepped, 5)).T, data);
  } finally { delete globalThis.slopdavosData; delete globalThis.XMLHttpRequest; }
});

test('the published code loses comments and indentation, not names or texts', async () => {
  const small = await smallSource('// why\nexport const answer = (value) => {\n  return `ä  ${value}`; /* so */\n};\n');
  assert.ok(!/why|so \*|\n {2}/.test(small));
  assert.match(small, /value/);
  assert.equal((await run(small, 4)).answer(1), 'ä  1');
});

test('the start waits for the tables, and the site is published with them', () => {
  const start = read('js/start.js');
  assert.match(start, /const DATA_FILES = \[\];/);
  assert.ok(start.indexOf('await tables;') < start.indexOf("await import('./main.js')"));
  assert.match(read('.github/workflows/pages.yml'), /pack-terrain\.mjs _site\n\s+node tools\/data-json\.mjs _site\/js\n\s+node tools\/small-js\.mjs _site\/js\n\s+node tools\/ascii-js\.mjs _site\/js/);
});
