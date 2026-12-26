// js/rink-voices.js
// The recordings an ice rink needs, made instead of recorded: many small voices, each a glottal tone through the formants
// of a vowel, syllable after syllable, added up to a hall's murmur, a roar, a groan, a boo; claps and a drum beside them.
// Pure arithmetic into Float32Arrays (tests/rink-atmosphere.test.mjs), a voice at a time: js/rink-audio.js does a few of
// them a frame, so that no frame waits for it. The loops are written round their end, they have no seam.

export const RATE = 22050; // Hz: nothing of a crowd is above 10 kHz (and an old Safari takes no less)

const TAU = Math.PI * 2;
/** F1, F2, F3 in Hz of a man's vowels, how loud each is */
const VOWEL = {
  a: [760, 1200, 2600, 1, 0.6, 0.25], e: [480, 1850, 2550, 1, 0.45, 0.3], o: [430, 800, 2500, 1, 0.5, 0.12],
  u: [320, 700, 2300, 1, 0.35, 0.06], i: [300, 2150, 2900, 1, 0.35, 0.3]
};

/** A small seeded generator: the same hall every time */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** One syllable into `ch` (round its end): from `at` s for `s` s, the tone from f0 to f1 Hz, `breath` 0..1 of it hoarse */
function syllable(ch, { at, s, f0, f1, vowel, size = 1, gain, pan = 0, breath = 0.1, attack = 0.03, release = 0.06 }, rand) {
  const N = ch[0].length, n = Math.floor(s * RATE), from = Math.floor(at * RATE), V = VOWEL[vowel];
  const gl = ch[1] ? gain * Math.sqrt((1 - pan) / 2) * 1.414 : gain, gr = gain * Math.sqrt((1 + pan) / 2) * 1.414;
  const c = [], r2 = [], y1 = [0, 0, 0], y2 = [0, 0, 0], amp = [];
  for (let k = 0; k < 3; k++) {
    const f = Math.min(V[k] * size, RATE * 0.45), r = Math.exp((-Math.PI * (70 + f * 0.05)) / RATE);
    c.push(2 * r * Math.cos((TAU * f) / RATE)); r2.push(r * r); amp.push(V[3 + k] * (1 - r) * 2.2);
  }
  let ph = rand(), low = 0;
  const wob = rand() * TAU, a = Math.max(1, attack * RATE), b = Math.max(1, release * RATE);
  for (let i = 0; i < n; i++) {
    const u = i / n, hz = (f0 + (f1 - f0) * u) * (1 + 0.012 * Math.sin(wob + (i / RATE) * 34));
    ph += hz / RATE; if (ph >= 1) ph -= 1;
    // (the vocal cords: open, then shut at once; softened, a shout less than a talk)
    const saw = ph < 0.6 ? ph / 0.6 - 0.5 : 0.5 - (ph - 0.6) / 0.4;
    low += (saw - low) * 0.55;
    const x = (saw - low) * 1.6 * (1 - breath) + (rand() - 0.5) * breath;
    let out = 0;
    for (let k = 0; k < 3; k++) { const y = x + c[k] * y1[k] - r2[k] * y2[k]; y2[k] = y1[k]; y1[k] = y; out += y * amp[k]; }
    const e = i < a ? i / a : n - i < b ? (n - i) / b : 1, v = out * e * e * (3 - 2 * e);
    const j = (from + i) % N;
    ch[0][j] += v * gl; if (ch[1]) ch[1][j] += v * gr;
  }
}

/** An s, an f, a t between two syllables: without them a hall sings instead of talking */
function hiss(ch, at, s, gain, pan, rand) {
  const N = ch[0].length, n = Math.floor(s * RATE), from = Math.floor(at * RATE), gl = ch[1] ? gain * Math.sqrt((1 - pan) / 2) * 1.414 : gain, gr = gain * Math.sqrt((1 + pan) / 2) * 1.414;
  let was = 0;
  for (let i = 0; i < n; i++) { const x = rand() - 0.5, v = (x - was) * Math.sin((Math.PI * i) / n), j = (from + i) % N; was = x; ch[0][j] += v * gl; if (ch[1]) ch[1][j] += v * gr; }
}

/** One pair of hands: a burst of a few ms through the hollow between them */
function clap(ch, at, gain, pan, rand) {
  const N = ch[0].length, n = Math.floor(0.03 * RATE), from = Math.floor(at * RATE), f = 850 + rand() * 1300, r = Math.exp((-Math.PI * 520) / RATE);
  const c = 2 * r * Math.cos((TAU * f) / RATE), gl = ch[1] ? gain * Math.sqrt((1 - pan) / 2) * 1.414 : gain, gr = gain * Math.sqrt((1 + pan) / 2) * 1.414;
  let y1 = 0, y2 = 0;
  for (let i = 0; i < n; i++) {
    const y = (rand() * 2 - 1) * Math.exp(-i / (0.0035 * RATE)) + c * y1 - r * r * y2; y2 = y1; y1 = y;
    const v = y * (n - i < 60 ? (n - i) / 60 : 1), j = (from + i) % N;
    ch[0][j] += v * gl; if (ch[1]) ch[1][j] += v * gr;
  }
}

/** To the loudness `rms`, no peak above `peak` */
function level(ch, rms, peak = 0.95) {
  let sum = 0, top = 0;
  for (const d of ch) for (let i = 0; i < d.length; i++) { sum += d[i] * d[i]; top = Math.max(top, Math.abs(d[i])); }
  const k = Math.min(rms / (Math.sqrt(sum / (ch.length * ch[0].length)) || 1), peak / (top || 1));
  for (const d of ch) for (let i = 0; i < d.length; i++) d[i] *= k;
  return ch;
}

const pick = (list, r) => list[Math.floor(r * list.length) % list.length];
/** What each is made of: s long, loop or not, `n` voices (of a full hall; a phone's hall takes `share` of them) */
export const SOUNDS = {
  murmur: { s: 6, loop: true, n: 34, rms: 0.13 }, roar: { s: 4, loop: true, n: 38, rms: 0.2 }, applause: { s: 3, loop: true, n: 44, rms: 0.14 },
  groan: { s: 1.8, n: 30, rms: 0.16 }, boo: { s: 2.8, n: 28, rms: 0.15 }, hopp: { s: 0.45, n: 30, rms: 0.2 }, hey: { s: 0.4, n: 30, rms: 0.18 },
  claps: { s: 0.3, n: 40, rms: 0.14 }, drum: { s: 0.55, n: 1, rms: 0.2 }, call: { s: 0.5, n: 1, rms: 0.16 }, clap: { s: 0.12, n: 1, rms: 0.12 }
};
/** Which a hall needs, which the pond (a handful of friends on the bank) */
export const HALL = ['murmur', 'roar', 'groan', 'applause', 'hopp', 'hey', 'claps', 'drum', 'boo'], BANK = ['call', 'clap', 'cheer', 'sigh'];
Object.assign(SOUNDS, { cheer: { s: 1.8, n: 4, rms: 0.13 }, sigh: { s: 1.5, n: 3, rms: 0.12 } });

const VOICE = {
  murmur(ch, S, rand, man, pan) {
    const f = man ? 95 + rand() * 50 : 170 + rand() * 60, size = man ? 1 : 1.16, near = 0.35 + rand() * rand() * 1.3;
    for (let t = rand() * 1.2, end = S.s - 0.3 + t; t < end;) {
      // (a sentence, then the neighbour's turn)
      const g = near * (0.7 + 0.5 * rand());
      for (let k = 3 + Math.floor(rand() * 8), i = k; i > 0 && t < end; i--) {
        const s = 0.1 + rand() * 0.14, p = f * (0.88 + 0.3 * rand()) * (0.9 + (0.2 * i) / k);
        syllable(ch, { at: t, s, f0: p * 1.05, f1: p * 0.93, vowel: pick('aeoiuae', rand()), size, gain: g * (0.6 + 0.6 * rand()), pan, breath: 0.12 + 0.15 * rand(), attack: 0.02, release: 0.045 }, rand);
        t += s * (0.95 + 0.3 * rand());
        if (rand() < 0.45) { const q = 0.025 + 0.05 * rand(); hiss(ch, t - 0.01, q, g * 0.045, pan, rand); t += q * 0.8; }
      }
      t += 0.3 + rand() * 1.1;
    }
  },
  roar(ch, S, rand, man, pan) {
    const f = man ? 190 + rand() * 110 : 330 + rand() * 170, size = man ? 1.08 : 1.24, near = 0.4 + rand() * 0.9;
    for (let t = rand(), end = S.s - 0.2 + t; t < end;) {
      const s = 0.5 + rand() * 1.1, p = f * (0.85 + 0.35 * rand());
      syllable(ch, { at: t, s, f0: p, f1: p * (0.8 + 0.35 * rand()), vowel: pick('aaeeoa', rand()), size, gain: near, pan, breath: 0.25 + 0.3 * rand(), attack: 0.08, release: 0.2 }, rand);
      t += s * 0.95 + 0.05 + rand() * 0.35;
    }
  },
  groan(ch, S, rand, man, pan) {
    const f = man ? 150 + rand() * 60 : 260 + rand() * 90, s = 0.8 + rand() * 0.55;
    syllable(ch, { at: 0.02 + rand() * 0.2, s, f0: f * 1.12, f1: f * (0.68 + 0.12 * rand()), vowel: rand() < 0.75 ? 'o' : 'a', size: man ? 1.03 : 1.2, gain: 0.5 + rand() * 0.7, pan, breath: 0.2 + 0.2 * rand(), attack: 0.11, release: 0.4 }, rand);
  },
  boo(ch, S, rand, man, pan) {
    const f = man ? 125 + rand() * 60 : 220 + rand() * 60, at = rand() * 0.45, s = Math.min(S.s - at - 0.05, 1.4 + rand() * 0.9);
    syllable(ch, { at, s, f0: f, f1: f * (0.86 + 0.08 * rand()), vowel: 'u', size: man ? 1 : 1.15, gain: 0.5 + rand() * 0.7, pan, breath: 0.12 + 0.12 * rand(), attack: 0.16, release: 0.45 }, rand);
  },
  hopp(ch, S, rand, man, pan) { shout(ch, rand, man, pan, 'o', 0.15); },
  hey(ch, S, rand, man, pan) { shout(ch, rand, man, pan, 'e', 0.17); },
  call(ch, S, rand) { syllable(ch, { at: 0.01, s: 0.34, f0: 210, f1: 185, vowel: 'e', size: 1.06, gain: 1, breath: 0.15, attack: 0.03, release: 0.12 }, rand); },
  cheer(ch, S, rand, man, pan) {
    const f = man ? 230 + rand() * 50 : 400 + rand() * 80, at = rand() * 0.3;
    syllable(ch, { at, s: 0.7 + rand() * 0.6, f0: f, f1: f * (0.9 + 0.3 * rand()), vowel: pick('aeo', rand()), size: man ? 1.06 : 1.22, gain: 0.8, pan, breath: 0.2, attack: 0.05, release: 0.25 }, rand);
    if (rand() < 0.6) for (let i = 0; i < 5; i++) clap(ch, 0.15 + rand() * 0.1 + i * (0.22 + rand() * 0.03), 0.25, pan, rand);
  },
  sigh(ch, S, rand, man, pan) { VOICE.groan(ch, S, rand, man, pan); },
  applause(ch, S, rand, _man, pan) { const every = 0.19 + rand() * 0.09, g = 0.3 + rand() * rand(); for (let t = rand() * every; t < S.s; t += every * (0.93 + 0.14 * rand())) clap(ch, t, g, pan, rand); },
  claps(ch, S, rand, _man, pan) { clap(ch, 0.004 + rand() * 0.045, 0.3 + rand() * 0.7, pan, rand); },
  clap(ch, S, rand) { clap(ch, 0.004, 1, 0, rand); },
  drum(ch) {
    // (a big one, hit with a felt: the skin falls to its tone, its second mode so that a phone's speaker has it too)
    const N = ch[0].length;
    for (let i = 0, a = 0, b = 0; i < N; i++) {
      const t = i / RATE; a += (TAU * (68 + 90 * Math.exp(-t * 32))) / RATE; b += (TAU * (165 + 60 * Math.exp(-t * 40))) / RATE;
      const v = (Math.sin(a) * Math.exp(-t * 9) + 0.45 * Math.sin(b) * Math.exp(-t * 17)) * Math.min(1, t * 700) * Math.min(1, (N - i) / 400);
      for (const d of ch) d[i] += v;
    }
  }
};
function shout(ch, rand, man, pan, vowel, s) {
  const f = man ? 175 + rand() * 70 : 310 + rand() * 90;
  syllable(ch, { at: 0.005 + rand() * 0.05, s: s + rand() * 0.05, f0: f * 1.04, f1: f * 0.94, vowel, size: man ? 1.05 : 1.2, gain: 0.5 + rand() * 0.6, pan, breath: 0.18 + 0.2 * rand(), attack: 0.025, release: 0.05 }, rand);
}

/** Makes the sounds of `names` one voice after the other: yields null in between and { name, loop, channels } when one is
 *  finished. `share` (0..1): how many of the voices, `stereo`: two channels for the loops and the crowd's shouts */
export function* bank(names, { share = 1, stereo = true, seed = 7 } = {}) {
  for (const name of names) {
    const S = SOUNDS[name], rand = rng(seed * 131 + name.length * 17 + name.charCodeAt(0)), N = Math.round(S.s * RATE), n = S.n > 8 ? Math.max(8, Math.round(S.n * share)) : S.n;
    const ch = Array.from({ length: stereo && n > 1 ? 2 : 1 }, () => new Float32Array(N));
    for (let i = 0; i < n; i++) { VOICE[name](ch, S, rand, rand() < 0.68, n > 1 ? ((i + 0.5) / n) * 1.7 - 0.85 : 0); yield null; }
    yield { name, loop: !!S.loop, channels: level(ch, S.rms) };
  }
}

/** The hall's answer to a clap: early echoes off the boards and the roof, then a tail dying away over `s` seconds */
export function hallResponse(rate, s = 1.5, channels = 2, seed = 3) {
  const rand = rng(seed), n = Math.floor(rate * s);
  return Array.from({ length: channels }, () => {
    const d = new Float32Array(n);
    let low = 0;
    for (let i = Math.floor(rate * 0.018); i < n; i++) { const u = i / n; low += (rand() * 2 - 1 - low) * (0.75 - 0.55 * u); d[i] = low * (1 - u) ** 2 * Math.exp(-3.2 * u) * 0.8; }
    for (const at of [0.021, 0.034, 0.047, 0.071, 0.096]) { const i = Math.floor(rate * at * (0.94 + 0.12 * rand())); if (i < n) d[i] += (rand() < 0.5 ? -1 : 1) * 0.7 * (1 - at * 5); }
    return d;
  });
}
