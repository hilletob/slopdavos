import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { asciiSource } from '../tools/ascii-js.mjs';

test('the published sources are the same programs in ASCII', async () => {
  const source = "export const a = 'Zürich – «Postplatz» 🍺', grün = 3, b = `${grün}° …`, r = /^[–—]+$/u.test('–—'); // ein Kommentar – mit Strich\n";
  const now = asciiSource(source);
  assert.match(now, /^[\x00-\x7f]*$/); // eslint-disable-line no-control-regex
  const [was, is] = await Promise.all([source, now].map((s) => import('data:text/javascript;charset=utf-8,' + encodeURIComponent(s))));
  assert.deepEqual({ ...is }, { ...was });
  assert.equal(asciiSource('const x = 1;'), 'const x = 1;');
});

test('every file of the game can be written so', () => {
  const root = new URL('../js/', import.meta.url);
  for (const f of readdirSync(root, { recursive: true })) if (f.endsWith('.js')) asciiSource(readFileSync(new URL(f, root), 'utf8'), f);
});

test('the site is published that way', () => {
  assert.match(readFileSync(new URL('../.github/workflows/pages.yml', import.meta.url), 'utf8'), /node tools\/ascii-js\.mjs _site\/js/);
});
