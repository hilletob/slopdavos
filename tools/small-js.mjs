// tools/small-js.mjs
// The published modules without their comments and indentation, for the published site only: Safari keeps every module's
// text for as long as the page lives, and a third of ours is comments (42 MB with the data, 20 without them and with
// tools/data-json.mjs before it). Names stay as they are, so an error's stack still says where it was.
//   node tools/small-js.mjs _site/js
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { transform } from 'esbuild';

export const smallSource = async (source) => (await transform(source, { minifyWhitespace: true, charset: 'ascii', legalComments: 'none', target: 'esnext', loader: 'js', format: 'esm' })).code;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2], files = readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.js'));
  let before = 0, after = 0;
  await Promise.all(files.map(async (f) => {
    const path = join(dir, f), source = readFileSync(path, 'utf8'), small = await smallSource(source);
    before += source.length; after += small.length;
    writeFileSync(path, small);
  }));
  console.log(`[small-js] ${files.length} files, ${(before / 1e6).toFixed(1)} -> ${(after / 1e6).toFixed(1)} MB`);
}
