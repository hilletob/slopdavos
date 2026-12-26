// js/rink-clips.js
// The arena's speaker from recordings (js/rink-lines.js, tools/build-rink-speaker.mjs): the clips of the game's language are
// fetched one after the other once a match has begun, kept as they are and only decoded to be spoken; pieces follow each other
// without the silence at their ends. They come out of the hall's loudspeakers, echo and all, unlike the browser's voice.

const BASE = new URL('../assets/sounds/speaker/', import.meta.url), AT_ONCE = 4;
const RMS = 0.12, PEAK = 0.9, QUIET = 0.012, GAP = 0.16; // (the loudness of every clip, s between two)
let manifest = null; // { language: { id: text } }, fetched once a page
const files = new Map(); // 'de/welcome' → ArrayBuffer

/** Where a clip begins and ends and how loud it is played: { from, to (s), gain } */
export function trim(d, rate) {
  let a = 0, b = d.length - 1, sum = 0, top = 0;
  while (a < b && Math.abs(d[a]) < QUIET) a++;
  while (b > a && Math.abs(d[b]) < QUIET) b--;
  a = Math.max(0, a - Math.round(rate * 0.01)); b = Math.min(d.length - 1, b + Math.round(rate * 0.04));
  for (let i = a; i <= b; i++) { sum += d[i] * d[i]; top = Math.max(top, Math.abs(d[i])); }
  return { from: a / rate, to: (b + 1) / rate, gain: Math.min(RMS / (Math.sqrt(sum / (b - a + 1)) || 1), PEAK / (top || 1)) };
}

export class ClipVoice {
  /** sound: the RinkAudio; lang(): 'de' | 'en'; done(): the line is through */
  constructor({ sound, lang, done }) { Object.assign(this, { sound, lang, done, now: null, loading: null, dead: false }); }
  /** Fetches what there is in the game's language */
  async load() {
    const lang = this.lang();
    if (this.loading === lang) return;
    this.loading = lang;
    try {
      manifest ??= await (await fetch(new URL('clips.json', BASE))).json();
      const todo = Object.keys(manifest[lang] || {}).filter((id) => !files.has(`${lang}/${id}`));
      const next = async () => {
        for (let id; !this.dead && (id = todo.shift());) {
          const r = await fetch(new URL(`${lang}/${id}.mp3`, BASE));
          if (r.ok) files.set(`${lang}/${id}`, await r.arrayBuffer());
        }
      };
      await Promise.all(Array.from({ length: AT_ONCE }, next));
    } catch { manifest ||= null; /* (offline: the browser's voice) */ }
  }
  /** Speaks a line { clips }; false when a piece of it is not there */
  speak(line) {
    const lang = this.lang(), S = this.sound, raw = line.clips?.map((id) => files.get(`${lang}/${id}`));
    if (!raw?.length || raw.some((r) => !r) || !S.live || document.hidden) return false;
    const turn = this.now = { sources: [] }, c = S.ctx;
    // (a decoder takes the buffer it is given: a copy)
    Promise.all(raw.map((r) => c.decodeAudioData(r.slice(0)))).then((buffers) => {
      if (this.now !== turn || !S.live) return;
      let at = c.currentTime + 0.03;
      buffers.forEach((b, i) => {
        const { from, to, gain } = trim(b.getChannelData(0), b.sampleRate), s = c.createBufferSource(), low = c.createBiquadFilter(), g = c.createGain();
        // (a loudspeaker under the roof has no bass)
        low.type = 'highpass'; low.frequency.value = 190;
        s.buffer = b; g.gain.value = gain;
        s.connect(low).connect(g).connect(S.ice);
        s.start(at, from, to - from);
        s.onended = () => { for (const n of [s, low, g]) n.disconnect(); if (i === buffers.length - 1) this.over(turn); };
        turn.sources.push(s);
        at += to - from + GAP;
      });
    }).catch(() => this.over(turn));
    return true;
  }
  over(turn) { if (this.now === turn) { this.now = null; this.done(); } }
  stop() { const turn = this.now; if (!turn) return; this.now = null; for (const s of turn.sources) { try { s.stop(); } catch { /* not begun */ } } }
  dispose() { this.dead = true; this.stop(); }
}
