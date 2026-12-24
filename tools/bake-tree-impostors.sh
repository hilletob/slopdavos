#!/bin/bash
# tools/bake-tree-impostors.sh [port] — the pictures of the near tree models that stand for them from ~100 m on
# (js/tree-impostors.js): assets/trees/impostors.webp and impostors.json. Run it after any change to the near models, the
# leaf atlas (js/trees.js buildSprays) or tools/bake-ez-trees.mjs. Needs `npm run serve` and the Ardia browser (WebGPU).
port=${1:-8765}; dir=$(cd "$(dirname "$0")/.." && pwd); tmp=$(mktemp -d)
ardia browse script --close --timeout 4m --out "$tmp/baked.json" >/dev/null <<JS || exit 1
const p = await openTab('http://127.0.0.1:$port/tools/tree-impostors.html');
for (let i = 0; i < 180; i++) { await sleep(1000); if (await p.evaluate(() => !!globalThis.baked)) break; }
return await p.evaluate(() => globalThis.baked ?? { error: 'nothing baked' });
JS
node -e '
const fs = require("fs"), [,, src, dir] = process.argv.length > 3 ? process.argv : [0, 0, process.argv[1], process.argv[2]];
const b = JSON.parse(fs.readFileSync(src, "utf8")); if (!b.png) { console.error(b); process.exit(1); }
require(dir + "/node_modules/sharp")(Buffer.from(b.png, "base64")).webp({ quality: 88, smartSubsample: true, effort: 6 }).toFile(dir + "/assets/trees/impostors.webp").then((i) => { fs.writeFileSync(dir + "/assets/trees/impostors.json", JSON.stringify(b.manifest, null, 1) + "\n"); console.log(i.size, "bytes,", b.manifest.trees.length, "trees"); });
' "$tmp/baked.json" "$dir"
rm -rf "$tmp"
