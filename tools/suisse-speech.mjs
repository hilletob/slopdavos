// Speech by Suisse Speech (https://suisse-speech.ch, POST /v1/tts) for tools/build-rink-speaker.mjs and tools/build-voices.mjs. The game
// plays files, it never calls the service. The key is read from .env.local (SUISSE_SPEECH_KEY=sv_…, never committed) or the
// environment and only sent to api.suisse-speech.ch; a sandbox key (sv_test_…) gives test tones, not speech.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = 'https://api.suisse-speech.ch/v1/tts', CHF_PER_S = 4.6 / 3600, S_PER_CHAR = 0.075;
export const RATE = 32000;

/** About how long texts take to speak (s) and what it costs (CHF, without VAT) */
export function estimate(texts) { const seconds = texts.reduce((a, t) => a + 0.8 + t.length * S_PER_CHAR, 0); return { seconds, chf: seconds * CHF_PER_S }; }

/** The key, or the program ends with a word on how to get one; `tones`: a sandbox key will do */
export function apiKey({ tones = false } = {}) {
  const env = fs.existsSync(path.join(ROOT, '.env.local')) ? fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8') : '';
  const key = (env.match(/^SUISSE_SPEECH_KEY=(.*)$/m) || [])[1]?.trim() || process.env.SUISSE_SPEECH_KEY;
  if (!key) { console.error('SUISSE_SPEECH_KEY is missing: make a key at suisse-speech.ch and put SUISSE_SPEECH_KEY=sv_… into .env.local'); process.exit(1); }
  if (key.startsWith('sv_test_')) {
    if (!tones) { console.error('This is a sandbox key: it gives test tones, not speech. Use it with --try, or put a live key into .env.local'); process.exit(1); }
    console.log('A sandbox key: what follows are test tones, not speech.');
  }
  return key;
}

/** Speaks { text, voice, style, language, dialect }: { data (mp3), seconds } */
export async function speak(key, { text, voice, style, language = 'de-CH', dialect }, tries = 4) {
  const body = { model: 'studio', text, voice, style, format: 'mp3', sample_rate_hz: RATE, language, ...(dialect ? { dialect } : {}) };
  const r = await fetch(API, { method: 'POST', headers: { 'X-API-Key': key, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (r.status === 429 && tries) { await new Promise((ok) => setTimeout(ok, 1000 * (Number(r.headers.get('retry-after')) || 3))); return speak(key, { text, voice, style, language, dialect }, tries - 1); }
  if (!r.ok) throw Object.assign(new Error(`${r.status} ${(await r.text()).slice(0, 300)}`), { status: r.status });
  return { data: Buffer.from(await r.arrayBuffer()), seconds: Number(r.headers.get('x-suisse-audio-duration') || 0) };
}

/** Through ffmpeg, mp3 in and small mono mp3 out (speech needs no 80 kbit/s); without ffmpeg as it came */
export function compress(data, filter = null) {
  const r = spawnSync('ffmpeg', ['-loglevel', 'error', '-i', 'pipe:0', ...(filter ? ['-af', filter] : []), '-ac', '1', '-ar', String(RATE), '-b:a', '48k', '-f', 'mp3', 'pipe:1'], { input: data, maxBuffer: 1 << 26 });
  return r.status === 0 && r.stdout.length ? r.stdout : data;
}

/** Does `work(job)` for all jobs, two at a time (what an account on its start credit may); how many failed */
export async function each(jobs, work) {
  let failed = 0;
  const next = async () => { for (let j; (j = jobs.shift());) { try { await work(j); } catch (e) { failed++; console.error(`${j.lang}/${j.id}: ${e.message}`); if (e.status >= 401 && e.status <= 403) jobs.length = 0; } } };
  await Promise.all([next(), next()]);
  return failed;
}
