import { msg } from './messages.js';
import { createRhythm } from './missions-data-fun.js';
import { DESK, FIGURES } from './drone-show-data.js';

// js/missions-data-drones.js
// The player runs the drone show on the evening of 1 August (js/event-august.js; the runtime: js/missions-drones.js). The rules,
// without three.js. All of it goes by the song's clock (g.t, s; js/missions-data-fun.js createRhythm):
//
//   the right hand   three figures lie ready; one sends the fleet there at once. The nearer to the first beat of a bar, the
//                    cleaner it comes together and the louder the people; on the first beat of a phrase (every four bars) more.
//   the left hand    the wind: a dot drifts out of its ring, the stick holds against it. What it is off, the figure is bent.
//                    Wide figures (DAVOS, the ibex) catch more of it than the cross, and are worth more.
//   the batteries    six groups of drones. A low one blinks red, an empty one leaves gaps. Two can be marked for an exchange, which
//                    takes place at the next figure and makes its flight longer; there are only three charged spares, and
//                    what comes back needs its time: the earlier, the less is lost, the more often it has to be done.
//   what to show     the same figure again is worth less, one that stands too long bores; what the people call for counts double.
//
// The song's end is the finale: the fleet goes to the wheel by itself, and the flashes on the accents are the player's.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const DRONES_ID = 'drohnenshow';
/** The song: the names are those js/missions-fun.js HouseBand knows */
export const SHOW_SONG = [
  { name: 'Intro', bars: 8, beats: [0] }, { name: 'Off-beats', bars: 16, beats: [0] }, { name: 'Drop', bars: 8, beats: [0] }, { name: 'Breakdown', bars: 8, beats: [0] }, { name: 'Build-up', bars: 4, beats: [0] },
  { name: 'Drop', bars: 16, beats: [0] }, { name: 'Off-beats', bars: 8, beats: [0] }, { name: 'Breakdown', bars: 8, beats: [0] }, { name: 'Build-up', bars: 4, beats: [0] }, { name: 'Drop', bars: 12, beats: [0] }
];
export const RHYTHM = createRhythm(SHOW_SONG, { bpm: 116, countIn: 8, tail: 3 });
const BAR = RHYTHM.beat * 4, BARS = SHOW_SONG.reduce((s, p) => s + p.bars, 0);
export const SHOW = {
  bar: BAR, beat: RHYTHM.beat, from: RHYTHM.countIn * RHYTHM.beat, bars: BARS, last: 12, phrase: 4,
  grade: { perfect: 0.07, good: 0.15, ok: 0.28 }, quality: { perfect: 1, good: 0.82, ok: 0.55, off: 0.28 }, launch: { perfect: 200, good: 90, ok: 20, off: 0 },
  rate: 26, worth: [0, 1, 1.5, 2.1], again: [1, 0.6, 0.35, 0.2], fresh: [6.5, 13, 0.2], wish: 2, wishS: 19, phraseBonus: 1.5,
  flight: 2.9, slower: 0.65, // s to a figure; what each exchanged group adds
  ring: 0.24, drift: 0.62, push: 1.15, back: 0.35, lose: 0.96,
  drain: 1 / 105, launchCost: 0.022, steerCost: 0.005, low: 0.25, spares: 3, chargeS: 36, marks: 2,
  multMax: 4, clean: 2, accent: { perfect: 260, good: 150 }
};
/** The song's time of a bar's first beat (0: the first bar after the count-in) */
export const barTime = (i) => SHOW.from + i * BAR;
export const FINALE = barTime(BARS - SHOW.last), END = barTime(BARS);
/** The finale's accents: the times of its flashes */
export const ACCENTS = [2, 3, 4, 5, 6, 6.5, 7, 7.5, 8, 9, 10, 10.5, 11, 11.25, 11.5, 11.75].map((b) => FINALE + b * BAR);
const POOL = ['kreuz', 'berg', 'steinbock', 'ski', 'alphorn', 'busse', 'verkaest', 'fondue', 'edelweiss', 'netnode', 'kraftwerk', 'davos'];

/** The gusts of the evening: { at, s, x, y } by the song's clock, growing stronger towards the end */
function forecast(rand) {
  const out = [];
  for (let t = barTime(5); t < FINALE - 3;) {
    const k = clamp((t - SHOW.from) / (FINALE - SHOW.from), 0, 1), a = rand() * Math.PI * 2, p = 0.45 + 0.4 * k + rand() * 0.2;
    out.push({ at: t, s: 3 + rand() * 2.5, x: Math.cos(a) * p, y: Math.sin(a) * p * 0.75 });
    t += 8.5 - 3 * k + rand() * 4;
  }
  return out;
}

export function createShow(rand = Math.random) {
  const g = {
    rand, t: 0, points: 0, mult: 1, best: 1, clean: 0, fig: null, since: 0, took: 0, quality: 0, worth: 0, wished: false, shown: {}, launches: 0, perfect: 0, wishes: 0, exchanged: 0, lost: 0, flashes: 0,
    cards: [], wish: null, wishIn: barTime(9), wind: { x: 0, y: 0 }, gusts: forecast(rand), off: { x: 0, y: 0 }, outS: 0,
    packs: [1, 0.94, 0.88, 0.82, 0.76, 0.7], marked: [], spares: SHOW.spares, charging: [], accents: new Uint8Array(ACCENTS.length), flash: 0, joy: 0, finale: false, events: [], done: false
  };
  for (let i = 0; i < 3; i++) g.cards.push(deal(g));
  return g;
}
const say = (g, e) => g.events.push(e);
/** A figure for a free card: not one that lies there or stands in the sky; the seldom shown first, and always one that the wind leaves alone */
function deal(g) {
  const free = POOL.filter((id) => !g.cards.includes(id) && id !== g.fig), least = Math.min(...free.map((id) => g.shown[id] || 0)), fresh = free.filter((id) => (g.shown[id] || 0) === least);
  const calm = (id) => FIGURES[id].sail < 0.85;
  const list = g.cards.length >= 2 && !g.cards.some(calm) ? (fresh.some(calm) ? fresh.filter(calm) : free.filter(calm)) : fresh;
  return list[Math.floor(g.rand() * list.length)];
}

/** How far (s, signed) `t` is off the nearest first beat of a bar, and whether it is a phrase's: { off, phrase, bar } */
export function onTheOne(t) { const b = Math.round((t - SHOW.from) / BAR); return { off: t - barTime(b), phrase: b % SHOW.phrase === 0, bar: b }; }
export const gradeOf = (off) => { const a = Math.abs(off); return a <= SHOW.grade.perfect ? 'perfect' : a <= SHOW.grade.good ? 'good' : a <= SHOW.grade.ok ? 'ok' : 'off'; };
/** The share of the drones that fly */
export const flying = (g) => g.packs.filter((c) => c > 0).length / g.packs.length;
/** How much of the figure one can read, 0–1: how it came together, the wind, the gaps */
export const sharpness = (g) => clamp(g.quality * (1 - bend(g)) * (0.35 + 0.65 * flying(g)), 0, 1);
/** How far the wind has bent the figure, 0–1 */
export const bend = (g) => { const d = Math.hypot(g.off.x, g.off.y); return clamp(clamp((d - SHOW.ring) / (1 - SHOW.ring), 0, 1) * (0.55 + 0.45 * (g.fig ? FIGURES[g.fig].sail : 1)), 0, 1); };
/** What is left of a figure's charm after it has stood so long */
export const freshness = (g) => { const s = g.since - g.took, [a, b, low] = SHOW.fresh; return s <= a ? 1 : Math.max(low, 1 - (1 - low) * (s - a) / (b - a)); };
export const standing = (g) => !!g.fig && g.since >= g.took;
const slip = (g) => { g.clean = 0; if (g.mult > 1) { g.mult--; say(g, { kind: 'slip' }); } };

/** The player sends the fleet to card `i` at the song's time `t` (its latency already taken off). Returns the event, or null */
export function launch(g, i, t = g.t) {
  const id = g.cards[i];
  if (!id || g.done || g.finale || t < SHOW.from - SHOW.grade.ok || (g.fig && g.since < g.took * 0.75)) return null;
  const { off, phrase } = onTheOne(t), grade = gradeOf(off), times = g.shown[id] || 0, swapped = exchange(g);
  g.shown[id] = times + 1; g.launches++;
  Object.assign(g, { fig: id, since: 0, took: SHOW.flight + swapped * SHOW.slower, quality: SHOW.quality[grade], wished: g.wish?.id === id });
  g.worth = SHOW.worth[FIGURES[id].value] * SHOW.again[Math.min(times, SHOW.again.length - 1)] * (g.wished ? SHOW.wish : 1);
  if (g.wished) { g.wish = null; g.wishIn = g.t + 9; g.wishes++; }
  for (let k = 0; k < g.packs.length; k++) if (g.packs[k] > 0) g.packs[k] = Math.max(0.0001, g.packs[k] - SHOW.launchCost);
  let points = SHOW.launch[grade] * g.mult * (g.wished ? SHOW.wish : 1);
  if (phrase && grade !== 'off' && grade !== 'ok') points *= SHOW.phraseBonus;
  points = Math.round(points); g.points += points;
  if (grade === 'perfect') g.perfect++;
  if (grade === 'perfect' || grade === 'good') { if (++g.clean % SHOW.clean === 0 && g.mult < SHOW.multMax) { g.mult++; g.best = Math.max(g.best, g.mult); say(g, { kind: 'mult', mult: g.mult }); } } else if (grade === 'off') slip(g);
  g.joy = { perfect: 1, good: 0.7, ok: 0.3, off: 0 }[grade];
  g.cards[i] = null; g.cards[i] = deal({ ...g, cards: g.cards.filter(Boolean) });
  const e = { kind: 'launch', id, grade, off, phrase, points, wished: g.wished, times, swapped, card: i };
  say(g, e);
  return e;
}
/** The marked groups change places with charged spares: how many did */
function exchange(g) {
  let n = 0;
  for (const k of g.marked) { if (!g.spares) break; g.spares--; g.charging.push(SHOW.chargeS * (1 - g.packs[k])); g.packs[k] = 1; g.exchanged++; n++; }
  g.marked.length = 0;
  return n;
}
/** Marks the weakest group for the next exchange (once more: the next one too; again: none) */
export function mark(g) {
  if (g.done || g.finale) return null;
  const order = g.packs.map((c, k) => k).filter((k) => !g.marked.includes(k)).sort((a, b) => g.packs[a] - g.packs[b]), most = Math.min(SHOW.marks, g.spares);
  if (!most) { say(g, { kind: 'nospare' }); return null; }
  if (g.marked.length >= most) { g.marked.length = 0; say(g, { kind: 'unmark' }); return 0; }
  g.marked.push(order[0]); say(g, { kind: 'mark', pack: order[0], n: g.marked.length });
  return g.marked.length;
}
/** The finale: a flash at the song's time `t` */
export function flash(g, t = g.t) {
  if (!g.finale || g.done) return null;
  let best = -1, d = Infinity;
  ACCENTS.forEach((a, i) => { if (!g.accents[i] && Math.abs(a - t) < d) { d = Math.abs(a - t); best = i; } });
  const grade = best < 0 ? 'off' : gradeOf(d);
  if (grade !== 'perfect' && grade !== 'good') { say(g, { kind: 'flash', grade: 'off', points: 0 }); if (g.mult > 1) g.mult--; return 'off'; }
  g.accents[best] = 1; g.flashes++; g.flash = 1; g.joy = 1;
  const points = Math.round(SHOW.accent[grade] * g.mult * sharpness(g)); g.points += points;
  say(g, { kind: 'flash', grade, points });
  return grade;
}
/** The gust that blows at `t`, or the next one within `ahead` s: { x, y, in } */
export function nextGust(g, ahead = 3) { const q = g.gusts.find((u) => u.at + u.s > g.t); return q && q.at - g.t < ahead ? { x: q.x, y: q.y, in: Math.max(0, q.at - g.t) } : null; }

/** On to the song's time `t`; `stick` { x, y } −1…1 (x to the audience's right, y up) */
export function stepShow(g, t, stick = { x: 0, y: 0 }) {
  if (g.done || !(t > g.t)) return g;
  const dt = Math.min(t - g.t, 0.1); g.t = t;
  // the wind: a light breeze that turns, the gusts on top
  let wx = 0.13 * Math.sin(t * 0.31 + 1), wy = 0.08 * Math.sin(t * 0.43);
  for (const q of g.gusts) if (t >= q.at && t < q.at + q.s) { const k = Math.min(1, (t - q.at) / 0.5, (q.at + q.s - t) / 0.5); wx += q.x * k; wy += q.y * k; }
  g.wind.x = wx; g.wind.y = wy;
  const calm = !g.fig || g.done, sx = clamp(stick.x || 0, -1, 1), sy = clamp(stick.y || 0, -1, 1), o = g.off;
  if (calm) { o.x *= 1 - dt * 3; o.y *= 1 - dt * 3; }
  else { o.x += (wx * SHOW.drift + sx * SHOW.push - o.x * SHOW.back) * dt; o.y += (wy * SHOW.drift + sy * SHOW.push - o.y * SHOW.back) * dt; const d = Math.hypot(o.x, o.y); if (d > 1) { o.x /= d; o.y /= d; } }
  if (Math.hypot(o.x, o.y) > SHOW.lose) { if ((g.outS += dt) > 0.9) { g.outS = 0; slip(g); say(g, { kind: 'blown' }); } } else g.outS = 0;
  g.flash = Math.max(0, g.flash - dt * 3.2); g.joy = Math.max(0, g.joy - dt * 0.35);
  // the finale begins by itself
  if (!g.finale && t >= FINALE) { exchange(g); Object.assign(g, { finale: true, fig: 'finale', since: 0, took: SHOW.flight, quality: 1, worth: 1.2 * Math.min(1, g.launches / 8), wish: null, cards: [] }); say(g, { kind: 'finale' }); }
  if (g.fig) {
    g.since += dt;
    if (standing(g)) { g.quality = Math.min(1, g.quality + dt * 0.035); g.points += SHOW.rate * g.worth * g.mult * sharpness(g) * (g.finale ? 1 : freshness(g)) * dt; }
    // the batteries: flying, and fighting the wind on top
    const use = (SHOW.drain + SHOW.steerCost * Math.hypot(sx, sy)) * dt;
    g.packs.forEach((c, k) => {
      if (c <= 0) return;
      const n = c - use; g.packs[k] = Math.max(0, n);
      if (c >= SHOW.low && n < SHOW.low) say(g, { kind: 'low', pack: k });
      if (n <= 0) { g.lost++; say(g, { kind: 'empty', pack: k }); slip(g); }
    });
  }
  for (let i = g.charging.length - 1; i >= 0; i--) if ((g.charging[i] -= dt) <= 0) { g.charging.splice(i, 1); g.spares++; say(g, { kind: 'charged' }); }
  // what the people call for: one of the cards
  if (g.wish && t > g.wish.until) { g.wish = null; g.wishIn = t + 8; }
  if (!g.wish && !g.finale && t >= g.wishIn && t < FINALE - 8) { const id = g.cards[Math.floor(g.rand() * 3)]; g.wish = { id, until: t + SHOW.wishS }; say(g, { kind: 'wish', id }); }
  if (t >= END) { g.done = true; say(g, { kind: 'done' }); }
  return g;
}

// --- Words and the mission ------------------------------------------------------------------------------------------------------------
const side = (d, s) => ({ x: DESK.x - Math.sin(DESK.yaw) * d + Math.cos(DESK.yaw) * s, z: DESK.z - Math.cos(DESK.yaw) * d - Math.sin(DESK.yaw) * s });
/** Where the player stands behind the desk */
export const PLACE = { ...side(0.85, 0), heading: DESK.yaw };
const step = (id, title, hint, until) => ({
  id, title,
  check(_ctx, state) {
    const g = state.game;
    return { done: g.done || g.t >= until, progress: clamp(g.t / END, 0, 1), target: null, hint: g.wish && !g.finale ? msg('They call for: {f}', 'Die Leute rufen: {f|t}', { f: msg(FIGURES[g.wish.id].name, FIGURES[g.wish.id].de) }) : hint,
      text: msg('{n} figures · {p} on the dot · {s} s', '{n} Figuren · {p} auf den Punkt · {s} s', { n: g.launches, p: g.perfect, s: Math.max(0, Math.ceil(END - g.t)) }) };
  }
});
export const DRONES_MISSION = {
  id: DRONES_ID,
  rules: 1,
  board: 'drohnenshow-1',
  title: 'The drone show on 1 August',
  intro: 'No fireworks in Davos, but 300 drones over the Seehofseeli. The one who should fly them has had too much raclette, so the desk is yours. Three figures lie ready: send one off exactly on the first beat of a bar. Hold against the wind with the stick, or the ibex becomes a poodle. Groups that blink red need a fresh battery: mark them, they are exchanged at the next figure. And give the people what they call for.',
  mode: 'person',
  season: 'summer',
  event: 'august',
  time: 'evening',
  minute: 22 * 60 + 12,
  features: ['drohnenshow'],
  scoreMode: true,
  scoreUnit: 'pts',
  score: (state) => Math.round(state.game.points),
  medals: { gold: 38000, silver: 17000, bronze: 5000 },
  colour: '#ff4d5a',
  icon: 'drone',
  finish: 'The wheel of light goes out, and for a breath it is quite still over the pond. Then all of Davos Dorf claps. The dogs under the tables have not barked once.',
  start: { ...side(1.25, 0), heading: DESK.yaw },
  props: [],
  createState() { return { game: createShow() }; },
  update() { /* (the song's clock runs in js/missions-drones.js, which steps the show) */ },
  summary(state) {
    const g = state.game;
    return [msg('{n} figures, {p} of them on the dot · {w} wishes granted · {f} of {a} flashes · {e} groups exchanged, {l} fell out · best multiplier ×{x}', '{n} Figuren, {p} davon auf den Punkt · {w} Wünsche erfüllt · {f} von {a} Blitzen · {e} Gruppen getauscht, {l} ausgefallen · bester Faktor ×{x}',
      { n: g.launches, p: g.perfect, w: g.wishes, f: g.flashes, a: ACCENTS.length, e: g.exchanged, l: g.lost, x: g.best })];
  },
  objectives: [
    step('first', 'Up they go: the first figures', 'Send a figure off on the first beat of a bar', barTime(24)), step('middle', 'Wind and batteries', 'Hold the dot in its ring, exchange what blinks red', FINALE), step('finale', 'The finale', 'Flash exactly on the accents', Infinity)
  ]
};
export const DRONES_MISSIONS = [DRONES_MISSION];
