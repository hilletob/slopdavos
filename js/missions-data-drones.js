import { msg } from './messages.js';
import { createRhythm } from './missions-data-fun.js';
import { DESK, FIGURES } from './drone-show-data.js';

// js/missions-data-drones.js
// The player runs the drone show on the evening of 1 August (js/event-august.js; the runtime: js/missions-drones.js). The rules,
// without three.js. The figures follow each other by themselves, on the first beat of every fourth bar of the song (g.t, s;
// js/missions-data-fun.js createRhythm), and so do the finale and its flashes. The player has two things to look after:
//
//   the wind         a dot drifts out of its ring, the stick holds against it. What it is off, the figure is bent. Wide figures
//                    (DAVOS, the ibex) catch more of it than the cross.
//   the batteries    six groups of drones. A group whose battery runs low blinks red: tapped, it gets a fresh one in flight. Left
//                    alone it drops out and leaves a gap until it is sent up again. One tapped too early lands for nothing.
//
// The points run while a figure stands, by how well one can read it: so it is the wind and the batteries, and nothing else.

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
  bar: BAR, beat: RHYTHM.beat, from: RHYTHM.countIn * RHYTHM.beat, bars: BARS, last: 12, every: 4, // (bars a figure)
  rate: 100, flight: 2.4, // points a second of a figure that stands as it should; s to it
  ring: 0.24, drift: 1.05, push: 1.35, back: 0.35, lose: 0.96, inner: 0.25, // (inner: what a dot at the ring's edge is worth less than one in its middle)
  drain: 1 / 78, harder: 0.6, steerCost: 0.004, low: 0.24, // (a full battery lasts 78 s, at the end of the song less and less)
  swapS: 0.5, wasteS: 5, backS: 2.5, saved: 150 // s a group is away: a fresh battery in flight, down too early, up again after it was empty; points for a battery in time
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
  for (let t = barTime(5); t < FINALE + 12;) {
    const k = clamp((t - SHOW.from) / (FINALE - SHOW.from), 0, 1), a = rand() * Math.PI * 2, p = 0.45 + 0.4 * k + rand() * 0.2;
    out.push({ at: t, s: 3 + rand() * 2.5, x: Math.cos(a) * p, y: Math.sin(a) * p * 0.75 });
    t += 8.5 - 3 * k + rand() * 4;
  }
  return out;
}
/** The evening's figures, each once before one comes again: { at (the song's time), id } */
function programme(rand) {
  const out = [];
  let bag = [], last = null;
  for (let bar = 0; bar < BARS - SHOW.last; bar += SHOW.every) {
    if (!bag.length) bag = POOL.filter((id) => id !== last);
    const id = bag.splice(Math.floor(rand() * bag.length), 1)[0];
    out.push({ at: barTime(bar), id }); last = id;
  }
  return out;
}

export function createShow(rand = Math.random) {
  return {
    rand, t: 0, points: 0, programme: programme(rand), next: 0, fig: null, since: 0, took: SHOW.flight, figures: 0, wind: { x: 0, y: 0 }, gusts: forecast(rand), off: { x: 0, y: 0 }, outS: 0,
    packs: [0.95, 0.52, 0.8, 0.38, 0.66, 0.45], away: [0, 0, 0, 0, 0, 0], exchanged: 0, wasted: 0, lost: 0, flash: 0, flashed: 0, joy: 0, held: 0, stood: 0, finale: false, events: [], done: false
  };
}
const say = (g, e) => g.events.push(e);
/** Does group `k` fly (its battery not empty, not down for another)? */
export const flies = (g, k) => g.packs[k] > 0 && !(g.away[k] > 0);
/** The share of the drones that fly */
export const flying = (g) => g.packs.filter((_c, k) => flies(g, k)).length / g.packs.length;
/** How far the wind has bent the figure, 0–1 */
export const bend = (g) => { const d = Math.hypot(g.off.x, g.off.y); return clamp(clamp((d - SHOW.ring) / (1 - SHOW.ring), 0, 1) * (0.55 + 0.45 * (g.fig ? FIGURES[g.fig].sail : 1)), 0, 1); };
/** How much of the figure one can read, 0–1: the wind, the gaps */
export const sharpness = (g) => clamp((1 - bend(g)) * (0.25 + 0.75 * flying(g)), 0, 1);
export const standing = (g) => !!g.fig && g.since >= g.took;
/** Does group `k` call for a battery: it blinks, or it has dropped out? */
export const calls = (g, k) => !(g.away[k] > 0) && g.packs[k] < SHOW.low;

/** The player sends group `k` for a fresh battery (none given: the weakest). Returns what came of it: 'saved', 'back', 'early' or null */
export function exchange(g, k = null) {
  if (g.done || g.t < SHOW.from) return null;
  if (k === null) { let c = Infinity; g.packs.forEach((v, i) => { if (!(g.away[i] > 0) && v < c) { c = v; k = i; } }); }
  if (k === null || !(k in g.packs) || g.away[k] > 0) return null;
  const c = g.packs[k], how = c <= 0 ? 'back' : c < SHOW.low ? 'saved' : 'early';
  g.packs[k] = 1; g.away[k] = { saved: SHOW.swapS, back: SHOW.backS, early: SHOW.wasteS }[how];
  if (how === 'early') g.wasted++; else g.exchanged++;
  const points = how === 'saved' ? Math.round(SHOW.saved * (0.4 + 0.6 * c / SHOW.low)) : 0; // (the sooner, the more)
  if (how === 'saved') { g.points += points; g.joy = Math.max(g.joy, 0.4); }
  say(g, { kind: how, pack: k, points });
  return how;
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
  const sx = clamp(stick.x || 0, -1, 1), sy = clamp(stick.y || 0, -1, 1), o = g.off;
  if (!g.fig) { o.x *= 1 - dt * 3; o.y *= 1 - dt * 3; }
  else { o.x += (wx * SHOW.drift + sx * SHOW.push - o.x * SHOW.back) * dt; o.y += (wy * SHOW.drift + sy * SHOW.push - o.y * SHOW.back) * dt; const d = Math.hypot(o.x, o.y); if (d > 1) { o.x /= d; o.y /= d; } }
  if (Math.hypot(o.x, o.y) > SHOW.lose) { if ((g.outS += dt) > 0.9) { g.outS = -2.5; say(g, { kind: 'blown' }); } } else g.outS = 0;
  g.flash = Math.max(0, g.flash - dt * 3.2); g.joy = Math.max(0, g.joy - dt * 0.35);
  // the next figure of the programme, the finale, its flashes: all by themselves
  const p = g.programme[g.next];
  if (!g.finale && t >= FINALE) { Object.assign(g, { finale: true, fig: 'finale', since: 0, took: SHOW.flight }); say(g, { kind: 'finale' }); }
  else if (p && t >= p.at) { g.next++; g.figures++; Object.assign(g, { fig: p.id, since: 0, took: SHOW.flight }); g.joy = Math.max(g.joy, 0.6 * sharpness(g)); say(g, { kind: 'figure', id: p.id }); }
  while (g.flashed < ACCENTS.length && t >= ACCENTS[g.flashed]) { g.flashed++; g.flash = 1; g.joy = Math.max(g.joy, 0.8); say(g, { kind: 'flash' }); }
  if (g.fig) {
    g.since += dt;
    if (standing(g)) { const q = sharpness(g); g.stood += dt; g.held += q * dt; g.points += SHOW.rate * q * (1 - SHOW.inner * Math.min(1, Math.hypot(o.x, o.y) / SHOW.ring)) * dt; }
    // the batteries: flying, and fighting the wind on top; the colder and windier it gets, the more
    const late = clamp((t - SHOW.from) / (END - SHOW.from), 0, 1), use = (SHOW.drain * (1 + SHOW.harder * late) + SHOW.steerCost * Math.hypot(sx, sy)) * dt;
    g.packs.forEach((c, k) => {
      if (g.away[k] > 0) { g.away[k] = Math.max(0, g.away[k] - dt); return; }
      if (c <= 0) return;
      const n = c - use; g.packs[k] = Math.max(0, n);
      if (c >= SHOW.low && n < SHOW.low) say(g, { kind: 'low', pack: k });
      if (n <= 0) { g.lost++; say(g, { kind: 'empty', pack: k }); }
    });
  }
  if (t >= END) { g.done = true; say(g, { kind: 'done' }); }
  return g;
}
/** How well the figures stood in all, 0–1 */
export const average = (g) => (g.stood > 0 ? g.held / g.stood : 0);

// --- Words and the mission ------------------------------------------------------------------------------------------------------------
const side = (d, s) => ({ x: DESK.x - Math.sin(DESK.yaw) * d + Math.cos(DESK.yaw) * s, z: DESK.z - Math.cos(DESK.yaw) * d - Math.sin(DESK.yaw) * s });
/** Where the player stands behind the desk */
export const PLACE = { ...side(0.85, 0), heading: DESK.yaw };
const step = (id, title, hint, until) => ({
  id, title,
  check(_ctx, state) {
    const g = state.game;
    return { done: g.done || g.t >= until, progress: clamp(g.t / END, 0, 1), target: null, hint: g.packs.some((_c, k) => calls(g, k)) ? 'A group blinks red: tap it' : hint,
      text: msg('{q} % sharp · {s} s', '{q} % scharf · {s} s', { q: Math.round(average(g) * 100), s: Math.max(0, Math.ceil(END - g.t)) }) };
  }
});
export const DRONES_MISSION = {
  id: DRONES_ID,
  rules: 2, // (points of another kind than the first game's: js/missions-progress.js)
  board: 'drohnenshow-2', // (supabase/migrations/20261226200100_drone_show_2.sql)
  title: 'The drone show on 1 August',
  intro: msg(
    'No fireworks in Davos, but 300 drones over the Seehofseeli. The one who should fly them has had too much raclette, so the desk is yours. The figures come by themselves, in time with the music. You look after two things: hold against the wind with the stick, so that the dot stays in its ring, and tap every group that blinks red, so that it gets a fresh battery. The sharper the figures, the more points.',
    'Kein Feuerwerk in Davos, dafür 300 Drohnen über dem Seehofseeli. Wer sie fliegen sollte, hatte zu viel Raclette, also gehört das Pult dir. Die Figuren kommen von selbst, im Takt der Musik. Du achtest auf zwei Dinge: Halte mit dem Stick gegen den Wind, damit der Punkt im Ring bleibt, und tippe jede Gruppe an, die rot blinkt, damit sie einen frischen Akku bekommt. Je schärfer die Figuren, desto mehr Punkte.'),
  mode: 'person',
  season: 'summer',
  event: 'august',
  time: 'evening',
  minute: 22 * 60 + 12,
  features: ['drohnenshow'],
  scoreMode: true,
  scoreUnit: 'pts',
  score: (state) => Math.round(state.game.points),
  medals: { gold: 14500, silver: 12000, bronze: 6500 },
  colour: '#ff4d5a',
  icon: 'drone',
  finish: 'The wheel of light goes out, and for a breath it is quite still over the pond. Then all of Davos Dorf claps. The dogs under the tables have not barked once.',
  start: { ...side(1.25, 0), heading: DESK.yaw },
  props: [],
  createState() { return { game: createShow() }; },
  update() { /* (the song's clock runs in js/missions-drones.js, which steps the show) */ },
  summary(state) {
    const g = state.game;
    return [msg('The figures were {q} % sharp · {e} batteries exchanged, {l} groups dropped out, {w} landed too early', 'Die Figuren waren zu {q} % scharf · {e} Akkus getauscht, {l} Gruppen ausgefallen, {w} zu früh gelandet',
      { q: Math.round(average(g) * 100), e: g.exchanged, l: g.lost, w: g.wasted })];
  },
  objectives: [
    step('first', 'Up they go: the first figures', 'Hold the dot in its ring', barTime(24)), step('middle', 'Wind and batteries', 'Hold the dot in its ring, tap what blinks red', FINALE), step('finale', 'The finale', 'Hold on until the last flash', Infinity)
  ]
};
export const DRONES_MISSIONS = [DRONES_MISSION];
