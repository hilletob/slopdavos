#!/bin/sh
# tools/small-changelog.sh — the phones' pictures of changelog.html: assets/changelog/small/<name>.webp, 800 px wide, for every
# picture in assets/changelog that has none yet or a newer one. Needs cwebp. usage: npm run build:changelog
cd "$(dirname "$0")/../assets/changelog" && mkdir -p small || exit 1
for f in *.webp; do [ "small/$f" -nt "$f" ] || printf '%s\n' "$f"; done | xargs -P 4 -I{} cwebp -quiet -resize 800 0 -q 76 -m 6 {} -o small/{}
