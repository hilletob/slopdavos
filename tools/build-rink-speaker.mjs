#!/usr/bin/env node
// The hockey arena's speaker (js/rink-lines.js) spoken by Suisse Speech (https://suisse-speech.ch, POST /v1/tts), into
// assets/sounds/speaker/<language>/<id>.mp3 with clips.json beside them: the game plays the files, it never calls the service.
//
//   node tools/build-rink-speaker.mjs --dry            what would be spoken, and about what it costs
//   node tools/build-rink-speaker.mjs --try            three lines by three voices into the system's temporary folder, to listen to
//   node tools/build-rink-speaker.mjs                  what is missing or whose text has changed (German)
//   options: --lang de,en   --voice felix   --dialect graubuenden | zurich | hochdeutsch …   --only goal-19,welcome   --all (everything anew)
//
// The key: tools/suisse-speech.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { speakerClips } from '../js/rink-lines.js';
import { ROOT, apiKey, compress, each, estimate, speak } from './suisse-speech.mjs';

const args = process.argv.slice(2), has = (k) => args.includes(`--${k}`), opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const trying = has('try'), langs = opt('lang', 'de').split(','), only = opt('only', trying ? 'welcome,goal-19,hcd-3' : '').split(',').filter(Boolean);
const HOME = path.join(ROOT, 'assets/sounds/speaker'), OUT = trying ? path.join(os.tmpdir(), 'davos-speaker') : HOME;
const voices = opt('voice', trying ? 'reto,felix,lukas' : 'felix').split(','), voice = trying ? null : voices[0], dialect = opt('dialect', 'graubuenden');
const STYLE = {
  '': 'Stadionspeaker an einem Eishockeymatch: klar, laut und deutlich, sachlich, zügig',
  glad: 'Stadionspeaker an einem Eishockeymatch nach einem Tor der eigenen Mannschaft: begeistert, laut, mitreissend, der Name langgezogen gerufen',
  sad: 'Stadionspeaker an einem Eishockeymatch nach einem Tor der Gäste: knapp, nüchtern, ohne Begeisterung'
};

const manifestFile = path.join(HOME, 'clips.json'), manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
const jobs = [];
for (const lang of langs) for (const c of speakerClips()) {
  if (only.length && !only.includes(c.id)) continue;
  const there = manifest[lang]?.[c.id] === c[lang] && fs.existsSync(path.join(HOME, lang, `${c.id}.mp3`));
  if (trying) for (const v of voices) jobs.push({ lang, id: c.id, text: c[lang], mood: c.mood, voice: v, file: `${c.id}-${v}` });
  else if (!there || has('all')) jobs.push({ lang, id: c.id, text: c[lang], mood: c.mood, voice, file: c.id });
}
const cost = estimate(jobs.map((j) => j.text));
console.log(`${jobs.length} clips, about ${Math.round(cost.seconds)} s of speech, about CHF ${cost.chf.toFixed(2)} without VAT (voice ${voices.join(', ')}, dialect ${dialect})`);
if (has('dry')) { for (const j of jobs) console.log(`${j.lang}/${j.id}: ${j.text}`); process.exit(0); }
if (!jobs.length) process.exit(0);

const key = apiKey({ tones: trying });
const failed = await each(jobs, async (j) => {
  const { data, seconds } = await speak(key, { text: j.text, voice: j.voice, style: STYLE[j.mood], ...(j.lang === 'de' ? { language: 'de-CH', dialect } : { language: 'en-GB' }) });
  const file = path.join(OUT, j.lang, `${j.file}.mp3`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, compress(data));
  if (!trying) { (manifest[j.lang] ??= {})[j.id] = j.text; fs.writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 1)}\n`); }
  console.log(`${file}  ${seconds.toFixed(1)} s`);
});
if (failed) process.exit(1);
if (trying) console.log(`Listen: open ${path.join(OUT, langs[0])}`);
