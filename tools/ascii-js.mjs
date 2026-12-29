// tools/ascii-js.mjs
// Writes the JavaScript files under the given folders in plain ASCII (– becomes \u2013), for the published site only
// (.github/workflows/pages.yml). A browser keeps every script's source for as long as the page lives, at one byte a
// character if all of them fit and at two for the WHOLE file if a single dash or quotation mark does not: 36 of the 40 MB
// of sources were kept double for a dash in a comment, and a phone sits at its limit.
//   node tools/ascii-js.mjs _site/js
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The same program in ASCII. Not for what the escape would change: a character behind a backslash, String.raw */
export function asciiSource(source, name = 'source') {
  if (!/[^\x00-\x7f]/.test(source)) return source; // eslint-disable-line no-control-regex
  if (/\\[^\x00-\x7f]/.test(source) || source.includes('String.raw')) throw new Error(`${name}: an escaped special character or String.raw cannot be written in ASCII`); // eslint-disable-line no-control-regex
  return source.replace(/[^\x00-\x7f]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')); // eslint-disable-line no-control-regex
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let files = 0;
  for (const dir of process.argv.slice(2)) for (const f of readdirSync(dir, { recursive: true })) {
    if (!f.endsWith('.js')) continue;
    const path = join(dir, f), was = readFileSync(path, 'utf8'), now = asciiSource(was, path);
    if (now !== was) { writeFileSync(path, now); files++; }
  }
  console.log(`[ascii-js] ${files} files written in ASCII`);
}
