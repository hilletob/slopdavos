// js/character/face.js
// What a face does: the expressions of the pieces (js/character/library.js) mixed into the vertices of someone near by,
// blinking and looking by itself, moods that come and go, and a mouth that speaks a text or follows a voice's loudness.
import { computeNormals } from './body.js';

export const EXPRESSIONS = ['blinkL', 'blinkR', 'squint', 'wide', 'lidsDown', 'browUp', 'browWorry', 'browDown', 'jaw', 'smile', 'frown', 'pucker', 'funnel', 'stretch', 'press', 'upper', 'lower', 'sneer', 'puff'];
const E = Object.fromEntries(EXPRESSIONS.map((n, i) => [n, i]));

/** Moods: how much of each expression; `blink`: how often, `sag`: how far the lids hang, `shiver` */
export const MOODS = {
  neutral: { label: 'Neutral', smile: 0.2, browUp: 0.06 },
  happy: { label: 'Fröhlich', smile: 0.78, squint: 0.12, browUp: 0.12, upper: 0.18 },
  laugh: { label: 'Lachend', smile: 1, squint: 0.2, jaw: 0.32, upper: 0.42, browUp: 0.2 },
  effort: { label: 'Angestrengt', browDown: 0.62, squint: 0.55, stretch: 0.42, sneer: 0.42, jaw: 0.1, lower: 0.35 },
  shock: { label: 'Erschrocken', wide: 1, browUp: 0.9, browWorry: 0.6, jaw: 0.5, funnel: 0.2, blink: 0.3 },
  angry: { label: 'Wütend', browDown: 1, squint: 0.38, sneer: 0.45, press: 0.55, frown: 0.42 },
  tired: { label: 'Müde', lidsDown: 0.35, sag: 0.3, browWorry: 0.25, frown: 0.2, jaw: 0.04, blink: 1.8 },
  cold: { label: 'Frierend', browWorry: 0.55, squint: 0.42, press: 0.35, stretch: 0.3, shiver: 1 },
  pain: { label: 'Schmerz', browDown: 0.6, browWorry: 0.8, squint: 0.4, stretch: 0.65, sneer: 0.5, jaw: 0.14, upper: 0.32, lower: 0.42, sag: 0.35 },
  sad: { label: 'Traurig', browWorry: 0.95, frown: 0.7, lidsDown: 0.2, sag: 0.12 },
  focus: { label: 'Konzentriert', browDown: 0.35, squint: 0.28, press: 0.18, blink: 0.5 }
};
// What the mouth does for a sound
const MOUTH = {
  a: { jaw: 0.52, lower: 0.25, upper: 0.12 }, e: { jaw: 0.27, stretch: 0.34, smile: 0.16, lower: 0.25 }, i: { jaw: 0.13, stretch: 0.42, smile: 0.26, lower: 0.2, upper: 0.12 }, o: { jaw: 0.36, funnel: 0.62 }, u: { jaw: 0.16, pucker: 0.78, funnel: 0.18 },
  m: { press: 0.6 }, f: { jaw: 0.05, press: 0.2, upper: 0.3 }, s: { jaw: 0.07, stretch: 0.26, lower: 0.22 }, sch: { jaw: 0.1, funnel: 0.5, pucker: 0.2 }, l: { jaw: 0.22, lower: 0.12 }, r: { jaw: 0.17, funnel: 0.16 }, k: { jaw: 0.2, stretch: 0.12 }, pause: {}
};
/** A text as mouth shapes: [[shape, seconds] …] */
export function visemes(text) {
  const out = [], s = String(text).toLowerCase().replace(/ä/g, 'e').replace(/ö/g, 'o').replace(/ü|y/g, 'u');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (s.startsWith('sch', i)) { out.push(['sch', 0.1]); i += 2; } else if (s.startsWith('ch', i)) { out.push(['k', 0.08]); i++; } else if ('aeiou'.includes(c)) { const long = s[i + 1] === c || s[i + 1] === 'h'; out.push([c, long ? 0.17 : 0.11]); if (long) i++; } else if ('mbp'.includes(c)) out.push(['m', 0.075]); else if ('fvw'.includes(c)) out.push(['f', 0.075]); else if ('szcxß'.includes(c)) out.push(['s', 0.075]); else if ('dtnl'.includes(c)) out.push(['l', 0.06]); else if (c === 'r') out.push(['r', 0.06]); else if ('gkqjh'.includes(c)) out.push(['k', 0.055]); else if (/[.!?:]/.test(c)) out.push(['pause', 0.34]); else if (/[,;–]/.test(c)) out.push(['pause', 0.2]); else if (/\s/.test(c)) out.push(['pause', 0.035]);
  }
  return out;
}
const hash = (n) => { const s = Math.sin(n * 91.7 + 13.1) * 43758.5453; return s - Math.floor(s); };

/** The face of one person; `body`: buildPerson() of level 0 or 1. step(dt) → eyes: [yaw, pitch] for FullPose.expand() */
export class Face {
  constructor(body, seed = 0.3) {
    this.body = body; this.seed = seed; this.w = new Float32Array(EXPRESSIONS.length); this.shown = new Float32Array(EXPRESSIONS.length).fill(-1); this.mood = MOODS.neutral; this.strength = 1;
    this.t = seed * 20; this.nextBlink = 1 + hash(seed) * 3; this.blinkT = 9; this.eyes = [0, 0]; this.look = [0, 0]; this.glance = 1; this.target = null; this.talk = null; this.loud = null; this.count = 0;
  }

  /** Keep the same life in a new body (other clothes) */
  move(body) { this.body = body; this.shown.fill(-1); }

  /** A mood by name, or by the expressions themselves; strength 0 … 1.4 */
  feel(mood, strength = 1) { this.mood = typeof mood === 'string' ? MOODS[mood] || MOODS.neutral : mood; this.strength = strength; return this; }

  /** Speak a text, or a voice: () => its loudness 0 … 1; null: silent */
  say(what) { this.talk = typeof what === 'string' ? { list: visemes(what), i: 0, t: 0 } : null; this.loud = typeof what === 'function' ? what : null; return this; }
  get speaking() { return !!(this.talk || this.loud); }

  /** Look at [yaw, pitch] (rad, off the head's own direction; left and down positive); null: about, by itself */
  lookAt(target) { this.target = target; return this; }

  step(dt) {
    this.t += dt;
    const { w, mood, strength: k } = this, want = new Float32Array(w.length), add = (o, f) => { for (const n in o) if (n in E) want[E[n]] += o[n] * f; };
    add(mood, k);
    // the mouth
    if (this.talk) {
      const T = this.talk; T.t += dt;
      while (T.i < T.list.length && T.t > T.list[T.i][1]) { T.t -= T.list[T.i][1]; T.i++; }
      if (T.i >= T.list.length) this.talk = null; else { for (const n of ['press', 'jaw', 'stretch']) want[E[n]] *= 0.35; add(MOUTH[T.list[T.i][0]], 1); want[E.browUp] += 0.16 * Math.max(0, Math.sin(this.t * 1.7)); }
    } else if (this.loud) { const v = Math.min(1, this.loud()), a = 0.5 + 0.5 * Math.sin(this.t * 7.3 + Math.sin(this.t * 3.1) * 2); want[E.press] *= 0.3; add(MOUTH.a, v * (0.4 + 0.6 * a)); add(MOUTH.o, v * (1 - a) * 0.7); }
    if (mood.shiver) want[E.jaw] += 0.05 * mood.shiver * Math.max(0, Math.sin(this.t * 62)) * (Math.sin(this.t * 1.9) > -0.2 ? 1 : 0);
    for (let i = 2; i < w.length; i++) { const quick = i === E.jaw || (i >= E.pucker && i <= E.lower) ? 0.045 : 0.16; w[i] += (want[i] - w[i]) * (1 - Math.exp(-dt / quick)); }
    // blinking
    this.blinkT += dt;
    if (this.t > this.nextBlink) { this.blinkT = 0; this.count++; this.nextBlink = this.t + (hash(this.seed + this.count * 1.7) < 0.14 ? 0.28 : (1.6 + hash(this.count + this.seed * 7) * 4.2) / (mood.blink ?? 1)); }
    const b = this.blinkT, shut = b < 0.07 ? b / 0.07 : b < 0.11 ? 1 : b < 0.25 ? 1 - (b - 0.11) / 0.14 : 0, sag = (mood.sag || 0) * k;
    w[0] = w[1] = Math.max(shut, sag + (1 - sag) * shut) * (1 - 0.25 * w[E.squint]);
    // the eyes: small quick jumps, longer looks now and then
    this.glance -= dt;
    if (this.glance < 0) { const n = this.count + this.t; this.glance = 0.5 + hash(n) * 2.2; const far = this.target ? 0.03 : hash(n + 3) < 0.35 ? 0.3 : 0.07; this.look = [(hash(n + 1) - 0.5) * 2 * far, (hash(n + 2) - 0.5) * far]; }
    const T = this.target || [0, 0], lim = (v, m) => Math.max(-m, Math.min(m, v));
    for (let i = 0; i < 2; i++) this.eyes[i] += (lim(T[i] + this.look[i], i ? 0.3 : 0.55) - this.eyes[i]) * (1 - Math.exp(-dt / 0.025));
    w[E.lidsDown] = Math.max(w[E.lidsDown], Math.max(0, this.eyes[1]) * 1.6);
    return this.eyes;
  }

  /** Put the expressions into the geometry; false: nothing has changed enough to be seen */
  apply() {
    const { body, w, shown } = this, f = body.face, g = body.geometry;
    let off = 0; for (let i = 0; i < w.length; i++) off = Math.max(off, Math.abs(w[i] - shown[i]));
    if (off < 0.006 || !f.end) return false;
    shown.set(w);
    const P = g.attributes.position, pos = P.array;
    pos.set(f.base);
    for (const { p, from, n } of f.parts) p.expressions.forEach((e, i) => { const a = w[i]; if (!e || Math.abs(a) < 0.004) return; const k = e.k * a * f.scale; for (let v = 0, o = from * 3; v < n * 3; v++, o++) pos[o] += e.d[v] * k; });
    const N = g.attributes.normal;
    computeNormals(pos, g.index.array, f.twins, N.array, 0, f.indexEnd, 0, f.end);
    for (const a of [P, N]) { a.clearUpdateRanges(); a.addUpdateRange(0, f.end * 3); a.needsUpdate = true; }
    return true;
  }
}
