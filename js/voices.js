import { trim } from './rink-clips.js';

// js/voices.js
// Spoken recordings (js/voice-lines.js) through the loudspeakers they belong to. The files are fetched when they may be needed
// (load), kept as they are and only decoded to be spoken. One that is not there is not said; one only spoken in German (the
// buses' stops) is heard in German in the English game too.

const BASE = new URL('../assets/sounds/voices/', import.meta.url), AT_ONCE = 4;
let manifest = null; // { language: { id: text } }, once a page
const files = new Map(); // 'de/lift-welcome' → ArrayBuffer
/** What a loudspeaker does to a voice: from and to Hz, an echo after so many s this loud, how loud it is */
const SPEAKERS = {
  platform: { low: 280, high: 4200, echo: [0.11, 0.28], gain: 1 }, cabin: { low: 220, high: 6000, gain: 0.8 },
  megaphone: { low: 520, high: 3400, echo: [0.07, 0.12], gain: 1.1 }, crowd: { low: 120, high: 7000, echo: [0.13, 0.2], gain: 1.2 },
  radio: { low: 480, high: 2700, gain: 1.05 }, vehicle: { low: 260, high: 5200, gain: 0.7 }
};

export class Voices {
  /** audio: the CityAudioSystem; lang(): 'de' | 'en' */
  constructor(audio, lang) { this.audio = audio; this.lang = lang; this.wanted = new Set(); }
  get live() { const a = this.audio; return !!(a?.enabled && a.context?.state === 'running' && a.mix) && !document.hidden; }
  /** Fetches the clips whose id begins with `prefix`, in the game's language */
  async load(prefix) {
    const lang = this.lang(), key = `${lang}/${prefix}`;
    if (this.wanted.has(key)) return;
    this.wanted.add(key);
    try {
      manifest ??= await (await fetch(new URL('clips.json', BASE))).json();
      const own = manifest[lang] || {}, todo = Object.keys(own).map((id) => `${lang}/${id}`);
      for (const id of Object.keys(manifest.de || {})) if (!own[id]) todo.push(`de/${id}`);
      const list = todo.filter((path) => path.slice(path.indexOf('/') + 1).startsWith(prefix) && !files.has(path));
      const next = async () => { for (let path; (path = list.shift());) { const r = await fetch(new URL(`${path}.mp3`, BASE)); if (r.ok) files.set(path, await r.arrayBuffer()); } };
      await Promise.all(Array.from({ length: AT_ONCE }, next));
    } catch { this.wanted.delete(key); /* (offline: another time) */ }
  }
  file(id) { const own = `${this.lang()}/${id}`; return files.get(own) || (manifest?.[this.lang()]?.[id] ? null : files.get(`de/${id}`)) || null; }
  has(id) { return !!this.file(id); }
  /** Says it: a handle { gain(v), stop(), over }, or null. `through`: of SPEAKERS; `outside`: dull behind a cabin's windows; `after` s; done(): it is through */
  say(id, through, { gain = 1, outside = false, after = 0, done = null } = {}) {
    const raw = this.file(id);
    if (!raw || !this.live) return null;
    const c = this.audio.context, P = SPEAKERS[through], out = c.createGain(), low = c.createBiquadFilter(), high = c.createBiquadFilter(), nodes = [out, low, high];
    let src = null;
    const v = {
      over: false,
      gain(k) { out.gain.setTargetAtTime(k * P.gain, c.currentTime, 0.12); },
      stop() { if (v.over) return; try { src?.stop(); } catch { /* not begun */ } end(); }
    };
    const end = () => { if (v.over) return; v.over = true; setTimeout(() => { for (const n of nodes) n.disconnect(); }, 600); done?.(); };
    out.gain.value = gain * P.gain;
    low.type = 'highpass'; low.frequency.value = P.low; high.type = 'lowpass'; high.frequency.value = P.high;
    low.connect(high).connect(out).connect(outside ? this.audio.world : this.audio.mix);
    if (P.echo) { const d = c.createDelay(0.5), g = c.createGain(); d.delayTime.value = P.echo[0]; g.gain.value = P.echo[1]; high.connect(d).connect(g).connect(out); nodes.push(d, g); }
    c.decodeAudioData(raw.slice(0)).then((b) => {
      if (v.over) return;
      const t = trim(b.getChannelData(0), b.sampleRate), level = c.createGain();
      src = c.createBufferSource(); src.buffer = b; level.gain.value = t.gain; nodes.push(level);
      src.connect(level).connect(low);
      src.onended = end;
      src.start(c.currentTime + 0.02 + after, t.from, t.to - t.from);
    }).catch(end);
    return v;
  }
  /** The hiss and click of a radio set, `s` long */
  squelch(s = 0.06) {
    if (!this.live) return;
    const c = this.audio.context, n = Math.floor(c.sampleRate * s), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0), src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - (i / n) ** 3);
    f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.8; g.gain.value = 0.16;
    src.buffer = b; src.connect(f).connect(g).connect(this.audio.mix); src.start();
    src.onended = () => { for (const q of [src, f, g]) q.disconnect(); };
  }
  /** Two soft notes before a platform's announcement */
  chime(gain) {
    if (!this.live || !(gain > 0.02)) return;
    const c = this.audio.context;
    [[0, 587.3], [0.32, 784]].forEach(([at, hz]) => {
      const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + 0.02 + at;
      o.frequency.value = hz; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09 * gain, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.95);
      o.connect(g).connect(this.audio.world); o.start(t); o.stop(t + 1); o.onended = () => { o.disconnect(); g.disconnect(); };
    });
  }
}
