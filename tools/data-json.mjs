// tools/data-json.mjs
// The map's big data modules (js/…-data.js, `export const NAME = {…};` and nothing else) as JSON files, for the published
// site only (.github/workflows/pages.yml). As program code Safari keeps their text for as long as the page lives, as it
// came and decoded, on a phone that sits at its limit (iOS ends the page at 1536 MB). js/start.js fetches the files at
// once and hands their text over, which goes once it is read; a page that starts without it, or a file that did not come,
// is read by the module itself. The address carries the content's hash: a module never gets another version's data.
// Before tools/small-js.mjs, which rewrites the literals.
//   node tools/data-json.mjs _site/js
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LEAST = 60000; // characters from which it is worth a file

/** JSON with every character over U+007F escaped: a text of one byte a character once decoded */
export const asciiJson = (json) => json.replace(/[\u0080-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

/** { name, json } of a module that is one JSON literal, else null */
export function dataModule(source) {
  const m = source.match(/^(?:\s*\/\/[^\n]*\n)*\s*export const (\w+) = ([[{][\s\S]*[\]}]);?\s*$/);
  if (!m) return null;
  try { JSON.parse(m[2]); } catch { return null; }
  return { name: m[1], json: m[2] };
}

/** The module that takes its place; `file`: the JSON beside it, with its hash */
export const dataLoader = (name, file) => `const file = ${JSON.stringify(file)}, texts = globalThis.slopdavosData;
let text = texts?.[file];
if (texts) delete texts[file];
if (!text) {
  const r = new XMLHttpRequest();
  r.open('GET', new URL(file, import.meta.url), false);
  r.send();
  if (r.status !== 200) throw new Error(file + ' ' + r.status);
  text = r.responseText;
}
export const ${name} = JSON.parse(text);
text = null;
`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2], files = [];
  for (const f of readdirSync(dir).sort()) {
    if (!f.endsWith('data.js')) continue;
    const source = readFileSync(join(dir, f), 'utf8'), found = source.length >= LEAST && dataModule(source);
    if (!found) continue;
    const json = asciiJson(found.json), out = f.replace(/\.js$/, '.json'), file = `${out}?v=${createHash('sha256').update(json).digest('hex').slice(0, 10)}`;
    writeFileSync(join(dir, out), json);
    writeFileSync(join(dir, f), dataLoader(found.name, file));
    files.push(file);
  }
  const start = join(dir, 'start.js'), was = readFileSync(start, 'utf8'), now = was.replace('const DATA_FILES = [];', `const DATA_FILES = ${JSON.stringify(files)};`);
  if (now === was) throw new Error('js/start.js has no DATA_FILES to fill in');
  writeFileSync(start, now);
  console.log(`[data-json] ${files.length} data modules published as JSON`);
}
