// tools/data-json.mjs
// The map's big data modules (js/…-data.js, `export const NAME = {…};` and nothing else) as JSON files, for the published
// site only (.github/workflows/pages.yml). As program code Safari keeps their text for as long as the page lives, as it
// came and decoded, on a phone that sits at its limit (iOS ends the page at 1536 MB). js/start.js fetches the files at
// once and hands their text over, which goes once it is read; a page that starts without it, or a file that did not come,
// is read by the module itself. The address carries the content's hash: a module never gets another version's data.
// Coordinates go as steps from one to the next (`inSteps`), which packs them a third smaller over the network.
// Before tools/small-js.mjs, which rewrites the literals.
//   node tools/data-json.mjs _site/js
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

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

const SCALES = [1, 10, 100, 1000];
// (the scale all of them are whole numbers at and come back from to the last bit, or 0)
const scaleOf = (values) => SCALES.find((s) => values.every((v) => typeof v === 'number' && Number.isSafeInteger(Math.round(v * s)) && Object.is(Math.round(v * s) / s, v))) || 0;
/**
 * `data` (read from JSON) with its coordinates as steps: a list of numbers [x, z, x, z, …] becomes ['~', scale, x, z, dx, dz, …],
 * a list of rows [[x, z, …], …] becomes ['~', -scale, [x, z, …], [dx, dz, …], …], each where it is shorter so; `whole` undoes it
 */
export function inSteps(data) {
  if (!data || typeof data !== 'object') return data;
  if (!Array.isArray(data)) return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, inSteps(v)]));
  if (data[0] === '~') throw new Error('a list beginning with ~');
  if (data.length >= 6 && typeof data[0] === 'number') {
    const s = scaleOf(data), q = s && data.map((v) => Math.round(v * s)), steps = s && ['~', s, ...q.map((v, i) => v - (i > 1 ? q[i - 2] : 0))];
    if (s && JSON.stringify(steps).length < JSON.stringify(data).length) return steps;
  } else if (data.length >= 6 && data.every((r) => Array.isArray(r) && r.length > 1 && r.every((v) => typeof v === 'number'))) {
    const s = scaleOf(data.flatMap((r) => r.slice(0, 2))), q = s && data.map((r) => [Math.round(r[0] * s), Math.round(r[1] * s)]);
    const steps = s && ['~', -s, ...data.map((r, i) => [q[i][0] - (i ? q[i - 1][0] : 0), q[i][1] - (i ? q[i - 1][1] : 0), ...r.slice(2)])];
    if (s && JSON.stringify(steps).length < JSON.stringify(data).length) return steps;
  }
  return data.map(inSteps);
}
/** What `inSteps` was made from (its source goes into the published modules: nothing from outside in it) */
export function whole(o) {
  if (!o || typeof o !== 'object') return o;
  if (!Array.isArray(o)) { for (const k in o) if (typeof o[k] === 'object') o[k] = whole(o[k]); return o; }
  if (o[0] !== '~') { for (let i = 0; i < o.length; i++) if (typeof o[i] === 'object') o[i] = whole(o[i]); return o; }
  const s = Math.abs(o[1]), n = o.length, rows = o[1] < 0, out = [];
  let x = 0, z = 0;
  if (rows) for (let i = 2; i < n; i++) { const r = o[i]; r[0] = (x += r[0]) / s; r[1] = (z += r[1]) / s; out.push(r); }
  else for (let i = 2; i < n; i += 2) { out.push((x += o[i]) / s); if (i + 1 < n) out.push((z += o[i + 1]) / s); }
  return out;
}

/** The module that takes its place; `file`: the JSON beside it, with its hash; `steps`: its coordinates are steps */
export const dataLoader = (name, file, steps = false) => `const file = ${JSON.stringify(file)}, texts = globalThis.slopdavosData;
let text = texts?.[file];
if (texts) delete texts[file];
if (!text) {
  const r = new XMLHttpRequest();
  r.open('GET', new URL(file, import.meta.url), false);
  r.send();
  if (r.status !== 200) throw new Error(file + ' ' + r.status);
  text = r.responseText;
}
${steps ? `${whole}\n` : ''}export const ${name} = ${steps ? 'whole(JSON.parse(text))' : 'JSON.parse(text)'};
text = null;
`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2], files = [];
  for (const f of readdirSync(dir).sort()) {
    if (!f.endsWith('data.js')) continue;
    const source = readFileSync(join(dir, f), 'utf8'), found = source.length >= LEAST && dataModule(source);
    if (!found) continue;
    const data = JSON.parse(found.json), short = JSON.stringify(inSteps(data)), steps = short.length < found.json.length * 0.97;
    if (steps && !isDeepStrictEqual(whole(JSON.parse(short)), data)) throw new Error(`${f} does not come back as it was`);
    const json = asciiJson(steps ? short : found.json), out = f.replace(/\.js$/, '.json'), file = `${out}?v=${createHash('sha256').update(json).digest('hex').slice(0, 10)}`;
    writeFileSync(join(dir, out), json);
    writeFileSync(join(dir, f), dataLoader(found.name, file, steps));
    files.push(file);
  }
  const start = join(dir, 'start.js'), was = readFileSync(start, 'utf8'), now = was.replace('const DATA_FILES = [];', `const DATA_FILES = ${JSON.stringify(files)};`);
  if (now === was) throw new Error('js/start.js has no DATA_FILES to fill in');
  writeFileSync(start, now);
  console.log(`[data-json] ${files.length} data modules published as JSON`);
}
