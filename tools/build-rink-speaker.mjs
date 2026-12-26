#!/usr/bin/env node
// The hockey arena's speaker (js/rink-lines.js) spoken by Suisse Speech (https://suisse-speech.ch, POST /v1/tts), into
// assets/sounds/speaker/<language>/<id>.mp3 with clips.json beside them: the game plays the files, it never calls the service.
//
//   node tools/build-rink-speaker.mjs --dry            what would be spoken, and about what it costs
//   node tools/build-rink-speaker.mjs --try            three lines by three voices into the system's temporary folder, to listen to
//   node tools/build-rink-speaker.mjs                  what is missing or whose text has changed (German)
//   options: --lang de,en   --voice felix   --dialect graubuenden | zurich | hochdeutsch …   --only goal-19,welcome   --all (everything anew)
//
// The key is read from .env.local (SUISSE_SPEECH_KEY=sv_…, never committed) or the environment and only sent to
// api.suisse-speech.ch. A sandbox key (sv_test_…) gives test tones: with --try only.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { speakerClips } from '../js/rink-lines.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), API = 'https://api.suisse-speech.ch/v1/tts';
const args = process.argv.slice(2), has = (k) => args.includes(`--${k}`), opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const trying = has('try'), langs = opt('lang', 'de').split(','), only = opt('only', trying ? 'welcome,goal-19,hcd-3' : '').split(',').filter(Boolean);
const HOME = path.join(ROOT, 'assets/sounds/speaker'), OUT = trying ? path.join(os.tmpdir(), 'davos-speaker') : HOME;
const voices = opt('voice', trying ? 'reto,felix,lukas' : 'felix').split(','), voice = trying ? null : voices[0], dialect = opt('dialect', 'graubuenden');
const STYLE = {
  '': 'Stadionspeaker an einem Eishockeymatch: klar, laut und deutlich, sachlich, zügig',
  glad: 'Stadionspeaker an einem Eishockeymatch nach einem Tor der eigenen Mannschaft: begeistert, laut, mitreissend, der Name langgezogen gerufen',
  sad: 'Stadionspeaker an einem Eishockeymatch nach einem Tor der Gäste: knapp, nüchtern, ohne Begeisterung'
};
const CHF_PER_S = 4.6 / 3600, S_PER_CHAR = 0.075;

const manifestFile = path.join(HOME, 'clips.json'), manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
const jobs = [];
for (const lang of langs) for (const c of speakerClips()) {
  if (only.length && !only.includes(c.id)) continue;
  const there = manifest[lang]?.[c.id] === c[lang] && fs.existsSync(path.join(HOME, lang, `${c.id}.mp3`));
  if (trying) for (const v of voices) jobs.push({ lang, id: c.id, text: c[lang], mood: c.mood, voice: v, file: `${c.id}-${v}` });
  else if (!there || has('all')) jobs.push({ lang, id: c.id, text: c[lang], mood: c.mood, voice, file: c.id });
}
const seconds = jobs.reduce((a, j) => a + 0.6 + j.text.length * S_PER_CHAR, 0);
console.log(`${jobs.length} clips, about ${Math.round(seconds)} s of speech, about CHF ${(seconds * CHF_PER_S).toFixed(2)} without VAT (voice ${voices.join(', ')}, dialect ${dialect})`);
if (has('dry')) { for (const j of jobs) console.log(`${j.lang}/${j.id}: ${j.text}`); process.exit(0); }
if (!jobs.length) process.exit(0);

const env = fs.existsSync(path.join(ROOT, '.env.local')) ? fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8') : '';
const key = (env.match(/^SUISSE_SPEECH_KEY=(.*)$/m) || [])[1]?.trim() || process.env.SUISSE_SPEECH_KEY;
if (!key) { console.error('SUISSE_SPEECH_KEY is missing: make a key at suisse-speech.ch and put SUISSE_SPEECH_KEY=sv_… into .env.local'); process.exit(1); }
if (key.startsWith('sv_test_') && !trying) { console.error('This is a sandbox key: it gives test tones, not speech. Use it with --try, or put a live key into .env.local'); process.exit(1); }
if (key.startsWith('sv_test_')) console.log('A sandbox key: what follows are test tones, not speech.');
const ffmpeg = spawnSync('ffmpeg', ['-version']).status === 0;

async function speak(j, tries = 4) {
  const body = { model: 'studio', text: j.text, voice: j.voice, style: STYLE[j.mood], format: 'mp3', sample_rate_hz: 32000, ...(j.lang === 'de' ? { language: 'de-CH', dialect } : { language: 'en-GB' }) };
  const r = await fetch(API, { method: 'POST', headers: { 'X-API-Key': key, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (r.status === 429 && tries) { await new Promise((ok) => setTimeout(ok, 1000 * (Number(r.headers.get('retry-after')) || 3))); return speak(j, tries - 1); }
  if (!r.ok) throw new Error(`${j.lang}/${j.id}: ${r.status} ${(await r.text()).slice(0, 300)}`);
  const file = path.join(OUT, j.lang, `${j.file}.mp3`), data = Buffer.from(await r.arrayBuffer());
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // (speech needs no 80 kbit/s: a good third less to load)
  const small = ffmpeg && spawnSync('ffmpeg', ['-loglevel', 'error', '-i', 'pipe:0', '-ac', '1', '-ar', '32000', '-b:a', '48k', '-f', 'mp3', 'pipe:1'], { input: data, maxBuffer: 1 << 26 });
  fs.writeFileSync(file, small && small.status === 0 && small.stdout.length ? small.stdout : data);
  if (!trying) { (manifest[j.lang] ??= {})[j.id] = j.text; fs.writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 1)}\n`); }
  console.log(`${file}  ${Number(r.headers.get('x-suisse-audio-duration') || 0).toFixed(1)} s`);
}
// (two at a time: what an account on its start credit may)
let failed = 0;
const next = async () => { for (let j; (j = jobs.shift());) { try { await speak(j); } catch (e) { failed++; console.error(e.message); if (/ 40[123] /.test(e.message)) jobs.length = 0; } } };
await Promise.all([next(), next()]);
if (failed) process.exit(1);
if (trying) console.log(`Listen: open ${path.join(OUT, langs[0])}`);
