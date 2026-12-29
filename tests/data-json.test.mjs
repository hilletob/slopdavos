import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { asciiJson, dataLoader, dataModule } from '../tools/data-json.mjs';
import { smallSource } from '../tools/small-js.mjs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const run = (source, extra) => import(`data:text/javascript;charset=utf-8,${encodeURIComponent(source)}//${extra}`);

test('the big tables hold the same as JSON', async () => {
  for (const f of ['bergbahnen', 'davos-geo', 'ground-markings', 'shops', 'ski-pistes', 'streams', 'tlm-trees', 'tour-routes', 'traffic-signs', 'vbd'].map((n) => `${n === 'davos-geo' ? n : `${n}-`}data`)) {
    const found = dataModule(read(`js/${f}.js`));
    assert.ok(found, f);
    const json = asciiJson(found.json);
    assert.ok(!/[^\x00-\x7f]/.test(json), f); // eslint-disable-line no-control-regex
    assert.deepEqual(JSON.parse(json), (await import(`../js/${f}.js`))[found.name]);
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
  assert.match(read('.github/workflows/pages.yml'), /data-json\.mjs _site\/js\n\s+node tools\/small-js\.mjs _site\/js\n\s+node tools\/ascii-js\.mjs _site\/js/);
});
