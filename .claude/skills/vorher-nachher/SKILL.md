---
name: vorher-nachher
description: Vorher-Nachher-Bilder eines 3D-Modells aufnehmen und ins öffentliche Changelog (changelog.html, Schieberegler) eintragen. IMMER verwenden, wenn in GTA Davos / Slop Davos ein 3D-Modell neu gebaut, ersetzt oder sichtbar verbessert wird (Fahrzeug, Gebäude, Figur, Maschine, Zug, Bus), auch ohne dass der Nutzer es extra sagt, und bei "vorher nachher", "Changelog", "Vergleichsbild", "before after".
---

# Vorher-Nachher für das Changelog

The user's rule (22 December 2026): every updated 3D model gets an entry on `changelog.html`, with a before and an after
picture under a slider. Both pictures show the same model at the same place, in the same light, through the same camera:
only then does the slider say something.

## 1. Before: from the old commit, not from memory

Nothing has to be photographed before the work starts, the old version can be served beside the present one:

```sh
OLD=<scratchpad>/old                                   # outside the repo, ~240 MB: check `df -h` first
mkdir -p $OLD && git archive <commit> | tar -x -C $OLD # the last commit with the old model; no worktree, git stays as it is
cd $OLD && python3 tools/serve.py 8768                 # in the background; 8766 is the user's own server, never touch it
```

Uncommitted work: `HEAD` is the old version. If the old model was never committed, take its picture before changing it.

## 2. The pictures: `tools/changelog-shots.mjs`

```sh
export PLAYWRIGHT=<path to an installed playwright/index.mjs>
node tools/changelog-shots.mjs <scratchpad>/changelog before 8768 <subject>
node tools/changelog-shots.mjs <scratchpad>/changelog after 8766 <subject>
```

Run it in the background when it takes several subjects (about 40 s each and version). A new model needs a subject in
`SUBJECTS`: `stage` puts it in place through `__slopdavos` and must run in BOTH versions (names differ: `['pv5', 'van']`),
`eye` and `at` are in the model's own frame (left, up, ahead). Choose the view in which the difference is largest, usually
three-quarter front; for a second one add a subject and list it under `shots`.

Look at both pictures before going on:
- the model at the same place and size in both, wheels on the ground, nothing in front of it
- no HUD, no traffic driving through, no mission rings, side lit by the sun, not in the shade
- the place loaded (ground, houses, trees) in both; else a longer wait
- the difference visible at first sight; if not, another view

## 3. Into the page

```sh
python3 -I -c "
from PIL import Image
for w in ('before', 'after'): Image.open(f'<scratchpad>/changelog/<id>-{w}.png').convert('RGB').save(f'assets/changelog/<id>-{w}.webp', quality=82, method=6)"
```

Then `npm run build:changelog`: the phones' small pictures (`assets/changelog/small`), without which the test fails.

An entry in `js/changelog-data.js`, strictly in time, newest on top, within a day too (the user, 2026-12-31); several models of one day
share the day. Title and one to three plain sentences, German (Swiss: ss, never ß) and English: what is different now and
what it was built after. No superlatives, no file names, no triangle counts. Credits of foreign models belong into
`play.html` and `README.md`, not here.

## 4. Check

`node --test tests/changelog.test.mjs`; then `changelog.html` in the browser at 1400 px and 390 px: drag the slider (mouse,
finger, arrow keys), both languages, no sideways scrolling, no errors. Show the user the page's picture.

Stop your own server on 8768 and delete the old version's folder. Commit and push only when the user says so.

## 5. New missions

The user's rule (24 December 2026): new missions get an entry too. There is no before, so the entry has `fresh: true` and its
pictures are `assets/changelog/<id>.webp` (1600 x 900, no HUD), `shots` for further ones: the first large, the others in pairs
below it, best an odd number in all. Take them while a bot of tests/helpers plays the mission. The page puts «Neue Mission» on
the first.

## 6. Text changes and sounds

The user's rule (31 December 2026): changes of texts only and new audio get an entry too. `fresh: 'text'` is an entry without a
picture. `sounds: [{ file: 'effects/church-bells', name: { de, en } }]` puts players under it (assets/sounds/<file>.mp3), with
pictures or without; three good examples are enough.
