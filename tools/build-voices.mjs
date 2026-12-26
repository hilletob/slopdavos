#!/usr/bin/env node
// The valley's loudspeakers (js/voice-lines.js: the platforms, the cabins, the WEF march) spoken by Suisse Speech
// (tools/suisse-speech.mjs), into assets/sounds/voices/<language>/<id>.mp3 with clips.json beside them.
//
//   npm run build:voices -- --dry         what would be spoken, and about what it costs
//   npm run build:voices                  what is missing or whose text has changed, German and English
//   options: --lang de   --only train-south-0,lift-welcome   --all (everything anew)
//
// The crowd's answers are spoken by four voices, one after the other, and laid over each other twice with ffmpeg.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { voiceClips } from '../js/voice-lines.js';
import { RATE, ROOT, apiKey, compress, each, estimate, speak } from './suisse-speech.mjs';

/** Who speaks: the voices, the dialect in German (hochdeutsch: word for word, as at a Swiss station), how; s it may take at most */
const CASTS = {
  train: { voices: ['nora'], dialect: 'hochdeutsch', style: 'Bahnhofsdurchsage einer Schweizer Bahn: ruhig, klar, freundlich, deutlich artikuliert' },
  lift: { voices: ['anna'], dialect: 'graubuenden', style: 'Durchsage in einer Bergbahn: herzlich, gut gelaunt, gemütlich, mit einem Lächeln' },
  bus: { voices: ['vera'], dialect: 'hochdeutsch', style: 'Haltestellenansage im Bus: freundlich, klar, kurz' },
  tower: { voices: ['stefan'], dialect: 'hochdeutsch', style: 'Fluglotse am Funk: ruhig, knapp, professionell, zügig; bei Ausrufezeichen scharf und dringend' },
  rega: { voices: ['elin'], dialect: 'standard', style: 'Einsatzleiterin der Luftrettung am Funk: ruhig, konzentriert, zügig, sehr klar' },
  kapo: { voices: ['jonas'], dialect: 'graubuenden', style: 'Einsatzzentrale der Polizei am Funk: ruhig, knapp, bestimmt, zügig' },
  police: { voices: ['jonas'], dialect: 'graubuenden', style: 'Polizist am Lautsprecher des Streifenwagens bei einer Verfolgung: laut, streng, dringend' },
  call: { voices: ['lukas'], dialect: 'hochdeutsch', style: 'Ruft an einer friedlichen Demonstration einen Slogan ins Megafon: laut, rhythmisch, mitreissend, zügig', most: 2.3 },
  crowd: { voices: ['felix', 'vera', 'reto', 'mia'], dialect: 'hochdeutsch', style: 'Ruft in einer Menschenmenge an einer Demonstration im Chor einen Slogan: laut, rhythmisch, fröhlich, zügig', most: 2.3 }
};
const args = process.argv.slice(2), has = (k) => args.includes(`--${k}`), opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const HOME = path.join(ROOT, 'assets/sounds/voices'), only = opt('only', '').split(',').filter(Boolean), manifestFile = path.join(HOME, 'clips.json');
const manifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : {};
const jobs = [];
for (const lang of opt('lang', 'de,en').split(',')) for (const c of voiceClips()) {
  if (!c[lang] || (only.length && !only.includes(c.id))) continue;
  if (has('all') || manifest[lang]?.[c.id] !== c[lang] || !fs.existsSync(path.join(HOME, lang, `${c.id}.mp3`))) jobs.push({ lang, id: c.id, text: c[lang], cast: CASTS[c.cast] });
}
const cost = estimate(jobs.flatMap((j) => j.cast.voices.map(() => j.text)));
console.log(`${jobs.length} clips, about ${Math.round(cost.seconds)} s of speech, about CHF ${cost.chf.toFixed(2)} without VAT`);
if (has('dry')) { for (const j of jobs) console.log(`${j.lang}/${j.id} (${j.cast.voices.join(', ')}): ${j.text}`); process.exit(0); }
if (!jobs.length) process.exit(0);
if (spawnSync('ffmpeg', ['-version']).status !== 0) { console.error('ffmpeg is needed'); process.exit(1); }
const key = apiKey(), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'davos-voices-'));

const TRIM = 'silenceremove=start_periods=1:start_threshold=-40dB,areverse,silenceremove=start_periods=1:start_threshold=-40dB,areverse', LEVEL = 'loudnorm=I=-16:TP=-1.5';
const lengthOf = (file) => Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).stdout.toString());
/** Several takes as one crowd: all as long as each other, each twice, a little higher and lower and later */
function chorus(files, most) {
  const to = Math.min(most, files.map(lengthOf).sort((a, b) => a - b)[Math.floor(files.length / 2)]);
  const parts = files.flatMap((f, i) => [0, 1].map((k) => {
    const pitch = [0.97, 1.04, 0.94, 1.02, 1.06, 0.98, 1.01, 0.95][i * 2 + k], tempo = Math.min(2, Math.max(0.5, lengthOf(f) / pitch / to)), late = [0, 45, 20, 80, 60, 10, 35, 95][i * 2 + k];
    return `[${i}]asetrate=${Math.round(RATE * pitch)},aresample=${RATE},atempo=${tempo.toFixed(4)},adelay=${late}[p${i}${k}]`;
  }));
  const r = spawnSync('ffmpeg', ['-loglevel', 'error', ...files.flatMap((f) => ['-i', f]), '-filter_complex', `${parts.join(';')};${files.flatMap((_, i) => [`[p${i}0]`, `[p${i}1]`]).join('')}amix=inputs=${files.length * 2}:normalize=0,${LEVEL}`, '-ac', '1', '-ar', String(RATE), '-b:a', '64k', '-f', 'mp3', 'pipe:1'], { maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error(r.stderr.toString().slice(0, 300));
  return r.stdout;
}
const failed = await each(jobs, async (j) => {
  const { cast } = j, takes = [];
  for (const voice of cast.voices) {
    const { data } = await speak(key, { text: j.text, voice, style: cast.style, ...(j.lang === 'de' ? { language: 'de-CH', dialect: cast.dialect } : { language: 'en-GB' }) });
    const file = path.join(TMP, `${j.lang}-${j.id}-${voice}.mp3`);
    fs.writeFileSync(file, compress(data, TRIM)); takes.push(file);
  }
  const s = lengthOf(takes[0]), file = path.join(HOME, j.lang, `${j.id}.mp3`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, takes.length > 1 ? chorus(takes, cast.most) : compress(fs.readFileSync(takes[0]), cast.most && s > cast.most ? `atempo=${Math.min(1.6, s / cast.most).toFixed(4)},${LEVEL}` : LEVEL));
  (manifest[j.lang] ??= {})[j.id] = j.text; fs.writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 1)}\n`);
  console.log(`${j.lang}/${j.id}.mp3  ${lengthOf(file).toFixed(1)} s${takes.length > 1 ? ` (takes ${takes.map((f) => lengthOf(f).toFixed(1)).join(', ')})` : s !== lengthOf(file) ? ` (${s.toFixed(1)} s spoken)` : ''}`);
});
fs.rmSync(TMP, { recursive: true, force: true });
if (failed) process.exit(1);
