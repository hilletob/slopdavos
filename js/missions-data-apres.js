import { BOLGEN_DOOR, createRhythm, gradeOffset } from './missions-data-fun.js';
import { msg } from './messages.js';

// js/missions-data-apres.js
// Après-ski at the Bolgenschanze (OSM n321757376, amenity=nightclub, on the Skistrasse in Davos Platz): the rules, three.js-
// free (js/missions-apres.js is the runtime, tests/missions-counter.test.mjs plays them with bots). The player leads the
// crowd through one long track of the DJ's; the crowd does what he does, as many of them as he takes along:
//
//   the moves   left, right, jump, each on its beat; another move than the note's breaks the streak
//   the echo    the dancers on the stage show a bar, the next bar is the player's from memory: the notes come without their
//               sign. A bar without a fault pays by itself
//   the squat   down for the whole build-up, up exactly on the drop
//   the party   every hit takes some more along, every miss some fall back: what dances at the end counts
// APRES has every number.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const APRES = {
  bpm: 126, countIn: 4, good: 0.12, // (perfect: js/missions-data-fun.js HEADBANG.perfect, 50 ms)
  points: { perfect: 100, good: 60, echo: 250, squat: 600, squatGood: 300, party: 2000 },
  comboStep: 8, most: 5,
  party: { start: 0.2, perfect: 0.012, good: 0.007, echo: 0.05, squat: 0.08, miss: 0.04 },
  squat: { late: 0.4, early: 0.5, perfect: 0.07, good: 0.16 } // s: how late one may go down; how long before the drop up is too early; the grades
};
const L = 'L', R = 'R', J = 'J';
// The track by bars: { name: the DJ's section (js/missions-fun.js HouseBand plays by it), bars: [[[beat of the bar, move], …], …] };
// `call`: the stage shows it, the player answers in the bar after it; `squat`: down through the section, up on the next one
const GROOVE = [[1, L], [2, R], [3, L], [4, R]], STEP = [[1, L], [2, L], [3, R], [4, R]], HOP = [[1, L], [2, R], [3, J], [4, J]];
const DROP = [[1, J], [2, J], [3, L], [3.5, R], [4, J]], DROP2 = [[1, J], [1.5, J], [2, L], [3, J], [3.5, J], [4, R]];
export const APRES_SONG = [
  { name: 'Intro', bars: [[[1, J], [3, J]], [[1, L], [3, R]], [[1, L], [3, R]], [[1, J], [3, J]]] },
  { name: 'Groove', bars: [GROOVE, GROOVE, STEP, HOP, STEP, HOP] },
  { name: 'Breakdown', call: true, bars: [[[1, L], [2, R], [3, J]], [[1, L], [2, L], [3, R], [4, J]], [[1, J], [2, R], [3, R], [4, L]]] },
  { name: 'Build-up', squat: true, bars: [[], []] },
  { name: 'Drop', bars: [DROP, DROP, HOP, DROP, DROP, DROP, HOP, DROP2] },
  { name: 'Groove', bars: [STEP, HOP] },
  { name: 'Breakdown', call: true, bars: [[[1, R], [2, J], [3, L], [4, J]], [[1, L], [2, R], [2.5, L], [3, J], [4, R]], [[1, J], [1.5, L], [2, R], [3, L], [4, J]]] },
  { name: 'Build-up', squat: true, bars: [[], []] },
  { name: 'Drop', bars: [DROP2, DROP, DROP2, DROP, HOP, DROP2, DROP, DROP2] },
  { name: 'Outro', bars: [HOP, GROOVE, [[1, J], [2, J], [3, J]]] }
];
const bars = (p) => p.bars.length * (p.call ? 2 : 1);
export const APRES_BEAT = 60 / APRES.bpm;
/** The track for the DJ: the same shape as js/missions-data-fun.js songs (his sections and their bars) */
export const APRES_RHYTHM = createRhythm(APRES_SONG.map((p) => ({ name: p.name, bars: bars(p), beats: [1] })), { bpm: APRES.bpm, countIn: APRES.countIn, tail: 2 });

/** The notes { t, beat, move, echo (which answer, -1 none), section }, what the stage shows, the squats { from, to } */
export function apresChart(song = APRES_SONG) {
  const notes = [], shows = [], squats = [];
  let bar = 0, echo = 0;
  const at = (b, k) => (APRES.countIn + b * 4 + (k - 1)) * APRES_BEAT;
  for (const [section, p] of song.entries()) {
    if (p.squat) squats.push({ from: at(bar, 1), to: at(bar + p.bars.length, 1) });
    for (const beats of p.bars) {
      for (const [k, move] of beats) {
        if (p.call) shows.push({ t: at(bar, k), move, echo });
        notes.push({ t: at(bar + (p.call ? 1 : 0), k), beat: (bar + (p.call ? 1 : 0)) * 4 + k - 1, move, echo: p.call ? echo : -1, section });
      }
      bar += p.call ? 2 : 1;
      if (p.call) echo++;
    }
  }
  // (the drop's first note is the way up out of the squat)
  const ups = new Set(squats.map((s) => s.to.toFixed(4)));
  return { notes: notes.filter((n) => !ups.has(n.t.toFixed(4))), shows, squats, echoes: echo, length: at(bar, 1) + 2 };
}
export const APRES_CHART = apresChart();

export function createApres(chart = APRES_CHART) {
  return {
    chart, t: -1, next: 0, judged: new Uint8Array(chart.notes.length), // 0 open, 1 perfect, 2 good, 3 missed, 4 the wrong move
    points: 0, combo: 0, best: 0, perfect: 0, good: 0, miss: 0, wrong: 0, stray: 0, party: APRES.party.start,
    echo: Array.from({ length: chart.echoes }, () => ({ left: 0, bad: false })), echoes: 0, down: false, downT: 0, squats: chart.squats.map(() => null), done: false, bonus: 0, events: []
  };
}
const count = (g) => { for (const e of g.echo) e.left = 0; for (const n of g.chart.notes) if (n.echo >= 0) g.echo[n.echo].left++; return g; };
export const apresGame = (chart) => count(createApres(chart));
export const apresMult = (g) => Math.min(APRES.most, 1 + Math.floor(g.combo / APRES.comboStep));
const party = (g, by) => { g.party = clamp(g.party + by, 0, 1); };
function fail(g, kind) { if (g.combo >= APRES.comboStep) g.events.push({ kind: 'lost' }); g.combo = 0; party(g, -APRES.party.miss); g.events.push({ kind }); }
function settle(g, i, grade) {
  const n = g.chart.notes[i];
  g.judged[i] = grade;
  if (n.echo < 0) return;
  const e = g.echo[n.echo];
  e.left--; if (grade > 2) e.bad = true;
  if (!e.left && !e.bad) { g.echoes++; const got = APRES.points.echo * apresMult(g); g.points += got; party(g, APRES.party.echo); g.events.push({ kind: 'echo', got }); }
}
/** A move at song time t */
export function apresTap(g, move, t) {
  if (g.done || g.down) return null;
  const N = g.chart.notes;
  let best = -1, d = Infinity;
  for (let i = g.next; i < N.length && N[i].t <= t + APRES.good; i++) { if (g.judged[i]) continue; const e = Math.abs(N[i].t - t); if (e < d) { d = e; best = i; } }
  const grade = best >= 0 ? gradeOffset(t - N[best].t) : null;
  // (between the notes one may dance as one likes: nothing lost, as long as none is near)
  if (!grade) { g.stray++; g.events.push({ kind: 'free', move }); return 'free'; }
  if (N[best].move !== move) { g.wrong++; fail(g, 'wrong'); settle(g, best, 4); return 'wrong'; }
  const perfect = grade === 'perfect', got = (perfect ? APRES.points.perfect : APRES.points.good) * apresMult(g);
  g[grade]++; g.combo++; g.best = Math.max(g.best, g.combo); g.points += got;
  party(g, perfect ? APRES.party.perfect : APRES.party.good);
  if (g.combo % APRES.comboStep === 0 && g.combo <= APRES.comboStep * (APRES.most - 1)) g.events.push({ kind: 'mult', m: apresMult(g) });
  g.events.push({ kind: 'hit', grade, move, got });
  settle(g, best, perfect ? 1 : 2);
  return grade;
}
const squatAt = (g, t) => g.chart.squats.findIndex((s, i) => !g.squats[i] && t > s.from - 0.6 && t < s.to + APRES.squat.good + 0.01);
/** Down, and up again */
export function apresDown(g, t) { if (g.done || g.down) return false; g.down = true; g.downT = t; g.events.push({ kind: 'down' }); return true; }
export function apresUp(g, t) {
  if (!g.down) return null;
  g.down = false;
  const i = squatAt(g, t), s = g.chart.squats[i], S = APRES.squat;
  if (!s || g.downT < s.from - 0.6) { g.events.push({ kind: 'up' }); return 'up'; }
  const e = Math.abs(t - s.to);
  if (s.to - t > S.early && t - g.downT < 1) { g.events.push({ kind: 'up' }); return 'up'; } // (only tried it: down again)
  const grade = g.downT > s.from + S.late ? 'late' : e <= S.perfect ? 'perfect' : e <= S.good ? 'good' : 'early';
  g.squats[i] = grade;
  if (grade === 'perfect' || grade === 'good') {
    const got = APRES.points[grade === 'perfect' ? 'squat' : 'squatGood'] * apresMult(g);
    g.points += got; g.combo++; g.best = Math.max(g.best, g.combo); party(g, APRES.party.squat); g.events.push({ kind: 'drop', grade, got });
  } else fail(g, grade === 'late' ? 'downLate' : 'upEarly');
  return grade;
}
/** Song time t: what went by is missed; the end of the track */
export function apresAdvance(g, t) {
  if (g.done) return g;
  g.t = t;
  const N = g.chart.notes;
  while (g.next < N.length && N[g.next].t < t - APRES.good) { if (!g.judged[g.next]) { g.miss++; fail(g, 'miss'); settle(g, g.next, 3); } g.next++; }
  g.chart.squats.forEach((s, i) => { if (!g.squats[i] && t > s.to + APRES.squat.good) { g.squats[i] = 'miss'; g.down = false; fail(g, 'upLate'); } });
  if (t >= g.chart.length) { g.done = true; g.bonus = Math.round(APRES.points.party * g.party); g.points += g.bonus; g.events.push({ kind: 'done', n: g.bonus }); }
  return g;
}
export const apresPoints = (g) => (g ? Math.round(g.points) : 0);
/** Which part of the track it is: 'show' (the stage shows a bar), 'answer', 'squat', 'dance' */
export function apresPart(g, t = g.t) {
  const b = 4 * APRES_BEAT, c = g.chart;
  if (c.squats.some((s) => t > s.from - 0.5 && t < s.to + 0.05)) return 'squat';
  const near = (list) => list.some((n) => n.echo >= 0 && Math.floor((n.t - APRES.countIn * APRES_BEAT) / b + 1e-6) === Math.floor((t - APRES.countIn * APRES_BEAT) / b + 0.03));
  return near(c.shows) ? 'show' : near(c.notes) ? 'answer' : 'dance';
}

export const BOLGEN_MISSION = {
  id: 'apres-bolgenschanze',
  title: 'Après-ski at the Bolgenschanze',
  rules: 2, board: 'apres-bolgenschanze-2',
  intro: 'Last run done, boots still on, and the Bolgenschanze on the Skistrasse in Davos Platz is full. You dance in front, and the crowd does what you do: left (A), right (D) and jump (Space) right on the beat. When the dancers on the stage show a bar, watch: the next bar is yours, from memory. In the build-up everybody goes down: hold S, and let go exactly on the drop. Every hit takes more people along, and those who dance at the end count.',
  mode: 'person',
  season: 'winter',
  time: 'evening',
  features: ['apres'],
  scoreMode: 'points',
  // (the bots of tests/helpers/counter-bots.mjs: a practised dancer gold, a fair one silver, a slow one bronze)
  medals: { gold: 30000, silver: 18000, bronze: 10000 },
  colour: '#ff8a1f',
  icon: 'discoball',
  venue: 'bolgen',
  finish: 'The DJ hands you the mic and the whole hut sings: legend of the Schanze!',
  interior: { door: BOLGEN_DOOR, facing: -1.93 },
  start: { x: -333, z: 275, heading: -1.93 }, // (on the Skistrasse, the door ahead)
  props: [],
  createState() { return { game: null }; },
  score: (state) => apresPoints(state.game),
  summary(state) {
    const g = state.game;
    return g ? [msg('{a} perfect · {b} good · {c} missed · best streak {d}', '{a} perfekt · {b} gut · {c} verpasst · beste Serie {d}', { a: g.perfect, b: g.good, c: g.miss + g.wrong, d: g.best }),
      msg('{a} of {b} bars from memory · {c} % of the hut danced', '{a} von {b} Takten aus dem Gedächtnis · {c} % der Hütte haben getanzt', { a: g.echoes, b: g.chart.echoes, c: Math.round(g.party * 100) })] : [];
  },
  objectives: [
    {
      id: 'enter', title: 'Go into the Bolgenschanze',
      check(ctx) {
        const d = Math.hypot(ctx.x - BOLGEN_DOOR.x, ctx.z - BOLGEN_DOOR.z);
        return { done: d < BOLGEN_DOOR.r, progress: null, text: msg('{d} to {where}', '{d} bis {to}', { d: `${Math.max(0, Math.round(d))} m`, where: 'the Bolgenschanze', to: 'zur Bolgenschanze' }), target: { ...BOLGEN_DOOR, style: 'plain' }, hint: null };
      }
    },
    {
      id: 'bang', title: 'Take the whole hut along', allowModes: ['person'],
      check(ctx, state) {
        const g = state.game;
        if (!g) return { done: false, progress: 0, text: 'The DJ is lining up the track …', target: null, hint: null };
        return { done: g.done, progress: clamp(g.t / g.chart.length, 0, 1), text: msg('{n} % of the hut dances · streak {s}', '{n} % der Hütte tanzen · Serie {s}', { n: Math.round(g.party * 100), s: g.combo }), target: null, hint: null };
      }
    }
  ]
};
