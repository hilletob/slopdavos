// js/missions-data-fun.js
// The "fun" missions (js/missions-data.js spreads FUN_MISSIONS into MISSIONS; js/missions-fun.js has their runtime:
// the interiors, the mini games' input, camera, sound and HUD). Like js/missions-data.js: no three.js and no DOM in
// here, so that tests/missions-fun.test.mjs drives the games' logic with synthetic frames. (Nothing is imported from
// js/missions-data.js: it imports this module, and a cycle would leave FUN_MISSIONS undefined there.)
//
//  - headbang-box: a headbang contest in the BOX Davos (Bahnhofstrasse 19, Davos Dorf), at night. A rhythm game on a
//    synthetic metal beat at 140 BPM: a tap on the beat nods the player's head; perfect / good / miss, a combo, 60 s.
//  - gondola-tetris: the Jakobshornbahn's big cabin at the valley station (Davos Platz), packed like Tetris: the
//    passengers and their gear come in at the door as pieces, the player slides, turns and drops them; 100 s.
//  - rhb-driver: drive the RhB from Davos Wolfgang to Davos Platz to the timetable: on time, at the stop board, within
//    the speed limits, the doors open 20 s at every stop.
// All of them are scored by points (scoreMode: 'points', js/missions-progress.js): def.score(state) is the run's score
// and def.medals the lowest score for each medal.

import { msg } from './messages.js';

export const FUN_SCORE_MODE = 'points';

// --- Small helpers (pure) --------------------------------------------------------------------------------------------
const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(m))} m`);
const fmtClock = (s) => { const v = Math.max(0, Math.round(s)); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; };
const fmtSigned = (s) => `${s >= 0 ? '+' : '−'}${Math.abs(Math.round(s))} s`;
/** The driver's cab on the way to a stop (here and in js/missions-data-parsenn.js): `past` beyond the board */
export const dueText = (name, d, past, at, late, kmh, limit) => msg('{name} in {d}{past} · due {at} ({late}) · {kmh}/{limit} km/h', (q) => `${q.name} in ${q.d}${q.over ? ' (an der Tafel vorbei)' : ''} · fällig ${q.at} (${q.late}) · ${q.kmh}/${q.limit} km/h`,
  { name, d, past: past ? ' (past the board)' : '', over: past, at, late, kmh, limit });
/** The summary's line for the time over the limit (the RhB's cab, the Parsennbahn) */
export const overLimitText = (d) => msg('Over the limit {s} s (up to +{v} km/h): −{p} pts', 'Über dem Limit {s} s (bis +{v} km/h): −{p} Pkt.', { s: Math.round(d.overspeed), v: Math.round(d.maxOver), p: Math.round(d.overspeedPenalty) });

/** A small seeded random generator (mulberry32): the same run of numbers for the same seed */
export function seededRandom(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The "walk to the door" step every indoor mission starts with: `to` the place's German after "bis" */
function walkTo(spot, title, label, to) {
  return {
    id: 'enter',
    title,
    check(ctx) {
      const d = Math.hypot(ctx.x - spot.x, ctx.z - spot.z);
      return { done: d < spot.r, progress: null, text: msg('{d} to {where}', '{d} bis {to}', { d: fmtDist(d), where: label, to }), target: { ...spot, style: 'plain' }, hint: null };
    }
  };
}

// =====================================================================================================================
// 1. Headbang contest: the rhythm game
// =====================================================================================================================
export const HEADBANG = {
  bpm: 140,
  countIn: 4, // beats before the first note (the drummer's sticks)
  perfect: 0.05, // s either side of the beat
  good: 0.12,
  points: { perfect: 250, good: 150 },
  comboStep: 6, // every 6 hits in a row one more ×, up to ×5
  maxMultiplier: 5,
  tail: 1.6 // s after the last note until the song ends
};
export const BEAT_S = 60 / HEADBANG.bpm;

// The song by bars of four beats: [bars, beats of the bar that carry a note (1-based, x.5 the off-beat)]
export const HEADBANG_SONG = [
  { name: 'Intro riff', bars: 4, beats: [1, 3] },
  { name: 'Verse', bars: 8, beats: [1, 2, 3, 4] },
  { name: 'Break', bars: 4, beats: [1, 2.5, 3, 4] },
  { name: 'Chorus', bars: 8, beats: [1, 2, 3, 4] },
  { name: 'Breakdown', bars: 4, beats: [1, 3] },
  { name: 'Finale', bars: 5, beats: [1, 2, 3, 4] }
];

/** The notes: [{ t (s from the song's start), beat (from 0), section }] */
export function headbangChart(song = HEADBANG_SONG, { bpm = HEADBANG.bpm, countIn = HEADBANG.countIn } = {}) {
  const beat = 60 / bpm;
  const notes = [];
  let bar = 0;
  for (const part of song) {
    for (let b = 0; b < part.bars; b++, bar++) {
      for (const k of part.beats) {
        const at = countIn + bar * 4 + (k - 1);
        notes.push({ t: at * beat, beat: at, section: part.name });
      }
    }
  }
  return notes;
}

export const headbangMultiplier = (combo) => Math.min(HEADBANG.maxMultiplier, 1 + Math.floor(combo / HEADBANG.comboStep));

/** A song ready to play: its tempo, its notes, how long it runs, what it can score */
export function createRhythm(song, { bpm = HEADBANG.bpm, countIn = HEADBANG.countIn, tail = HEADBANG.tail } = {}) {
  const chart = headbangChart(song, { bpm, countIn });
  return { song, bpm, beat: 60 / bpm, countIn, tail, chart, length: chart[chart.length - 1].t + tail, max: headbangMaxScore(chart) };
}

/** The song's section at a beat (from 0): its name, 'count' before the first note, 'end' after the last bar */
export function rhythmSection(rhythm, beat) {
  let b = beat - rhythm.countIn;
  if (b < 0) return 'count';
  for (const part of rhythm.song) { if (b < part.bars * 4) return part.name; b -= part.bars * 4; }
  return 'end';
}

export const HEADBANG_RHYTHM = createRhythm(HEADBANG_SONG);
export const HEADBANG_CHART = HEADBANG_RHYTHM.chart;
export const HEADBANG_LENGTH = HEADBANG_RHYTHM.length; // ≈ 60 s

/** A fresh contest */
export function createHeadbang(rhythm = HEADBANG_RHYTHM) {
  const { chart, length } = rhythm;
  return {
    chart, length, next: 0, judged: new Uint8Array(chart.length), // 0 open, 1 perfect, 2 good, 3 miss
    score: 0, combo: 0, maxCombo: 0, perfect: 0, good: 0, miss: 0, stray: 0, last: null, lastAt: -1e9, t: 0, done: false
  };
}

/** Grades a tap `offset` s off its beat: 'perfect' | 'good' | null (out of the window) */
export function gradeOffset(offset) {
  const a = Math.abs(offset);
  return a <= HEADBANG.perfect ? 'perfect' : a <= HEADBANG.good ? 'good' : null;
}

/** A tap at song time t: judged against the nearest open note within the good window */
export function headbangTap(game, t) {
  const { chart, judged } = game;
  let best = -1, bestD = Infinity;
  for (let i = game.next; i < chart.length && chart[i].t <= t + HEADBANG.good; i++) {
    if (judged[i]) continue;
    const d = Math.abs(chart[i].t - t);
    if (d < bestD) { bestD = d; best = i; }
  }
  const grade = best >= 0 ? gradeOffset(t - chart[best].t) : null;
  game.lastAt = t;
  if (!grade) {
    // a bang off the beat: the combo is gone (no points lost)
    game.stray++;
    game.combo = 0;
    game.last = { grade: 'off', offset: null, t };
    return game.last;
  }
  judged[best] = grade === 'perfect' ? 1 : 2;
  game[grade]++;
  game.combo++;
  game.maxCombo = Math.max(game.maxCombo, game.combo);
  const gained = HEADBANG.points[grade] * headbangMultiplier(game.combo - 1);
  game.score += gained;
  game.last = { grade, offset: t - chart[best].t, t, gained, note: best };
  return game.last;
}

/** Song time t: the notes gone by unplayed are missed; the song's end ends the contest */
export function headbangAdvance(game, t) {
  game.t = t;
  const { chart, judged } = game;
  while (game.next < chart.length && chart[game.next].t < t - HEADBANG.good) {
    if (!judged[game.next]) {
      judged[game.next] = 3;
      game.miss++;
      game.combo = 0;
      game.last = { grade: 'miss', offset: null, t };
    }
    game.next++;
  }
  if (t >= game.length) game.done = true;
  return game;
}

/** The best score the chart allows (every note perfect) */
export function headbangMaxScore(chart = HEADBANG_CHART) {
  let s = 0;
  for (let i = 0; i < chart.length; i++) s += HEADBANG.points.perfect * headbangMultiplier(i);
  return s;
}
export const HEADBANG_MAX = HEADBANG_RHYTHM.max;
const roundTo = (v, step) => Math.round(v / step) * step;

// The medals by the share of the song's maximum. A streak breaks with every miss and the multiplier starts over, so the
// score grows far faster than the hit rate: in a simulation (90 % of the notes hit, a 60 ms spread) a decent player makes
// about 25 % of the maximum, a good one (96 %, 45 ms) about 54 %, a casual one (75 %, 80 ms) about 13 %. Those three are
// the medals' players: silver, gold and bronze.
export const RHYTHM_MEDAL_SHARE = { gold: 0.5, silver: 0.2, bronze: 0.1 };
export const rhythmMedals = (max) => ({ gold: roundTo(max * RHYTHM_MEDAL_SHARE.gold, 500), silver: roundTo(max * RHYTHM_MEDAL_SHARE.silver, 500), bronze: roundTo(max * RHYTHM_MEDAL_SHARE.bronze, 500) });

/** A rhythm-game mission at a music venue (`venue`: js/missions-fun.js VENUES has its room, act, crowd and dance): the walk
 *  to `door`, then the song `rhythm`. `tuning` the line before the first note */
function rhythmMission({ door, doorTitle, doorLabel, doorTo, stepTitle, tuning, ...def }) {
  return {
    mode: 'person',
    features: ['headbang'],
    scoreMode: FUN_SCORE_MODE,
    medals: rhythmMedals(def.rhythm.max),
    interior: { door, facing: def.start.heading },
    props: [],
    createState() { return { game: null, inside: false }; },
    score: (state) => state.game?.score ?? 0,
    summary(state) {
      const g = state.game;
      if (!g) return [];
      return [msg('{a} perfect · {b} good · {c} missed · best streak {d}', '{a} perfekt · {b} gut · {c} verpasst · beste Serie {d}', { a: g.perfect, b: g.good, c: g.miss, d: g.maxCombo })];
    },
    objectives: [
      walkTo(door, doorTitle, doorLabel, doorTo),
      {
        id: 'bang',
        title: stepTitle,
        allowModes: ['person'],
        check(ctx, state) {
          const g = state.game;
          if (!g) return { done: false, progress: 0, text: tuning, target: null, hint: null };
          const left = Math.max(0, g.length - g.t);
          return {
            done: g.done,
            progress: Math.min(1, g.t / g.length),
            text: msg('{pts} pts · streak {n} · ×{m} · {clock}', '{pts} Pkt. · Serie {n} · ×{m} · {clock}', { pts: g.score.toLocaleString('en-US'), n: g.combo, m: headbangMultiplier(g.combo), clock: fmtClock(left) }),
            target: null,
            hint: g.t < 6 ? msg('On the beat, when the note is on the line (Space)', 'Im Takt, wenn die Note auf der Linie ist (Leertaste)') : null
          };
        }
      }
    ],
    ...def
  };
}

export const BOX_DOOR = { x: 996.9, z: -1834.6, r: 2.2 }; // the BOX Davos, Bahnhofstrasse 19: its door on the north side

export const HEADBANG_MISSION = rhythmMission({
  id: 'headbang-box',
  title: 'Headbang contest at the BOX',
  get intro() { return msg('Metal night at the BOX Davos on the Bahnhofstrasse in Davos Dorf. Go in and bang your head to the band: hit it right on the beat (Space). Perfect hits score more, a streak multiplies your points up to ×5, the crowd goes wild. One song, 60 seconds.', 'Metal-Nacht in der BOX Davos an der Bahnhofstrasse in Davos Dorf. Geh hinein und headbange zur Band: Triff genau den Takt (Leertaste). Perfekte Treffer zählen mehr, eine Serie vervielfacht deine Punkte bis ×5, die Menge dreht durch. Ein Song, 60 Sekunden.'); },
  venue: 'box',
  season: null, // all year round
  time: 'midnight',
  colour: '#d33cff',
  icon: 'music',
  finish: 'The band throws you a pick: what a neck!',
  start: { x: 988, z: -1835.5, heading: Math.PI / 2 }, // (in the lane north of the building, walking east to the door; outside every footprint)
  rhythm: HEADBANG_RHYTHM,
  door: BOX_DOOR,
  doorTitle: 'Go into the BOX',
  doorLabel: 'the BOX',
  doorTo: 'zur BOX',
  stepTitle: 'Headbang on the beat',
  tuning: 'The band is tuning up …'
});

// --- Après-ski at the Bolgenschanze: js/missions-data-apres.js has the party, its door is here (tests/skistrasse.test.mjs)
// OSM n321757376 "Bolgenschanze" (amenity=nightclub) lies inside the building on the Skistrasse; the door on its east wall
export const BOLGEN_DOOR = { x: -338.4, z: 273, r: 2.2 };


// =====================================================================================================================
// 2. The Jakobshornbahn's cabin, loaded like Tetris
// =====================================================================================================================
// The cabin's floor as a grid: columns across (c, 0 = left as the camera sees it), rows from the front wall (r = 0) to
// the door (r = rows - 1). The passengers come in at the door as pieces (a person with their gear: a pair, a skier
// with skis, a family with a pram, ...) and slide towards the front wall; the player moves and turns them, and drops
// them. The cabin leaves when the next piece no longer fits, or when the player sends it; full rows earn a bonus, holes
// (an empty cell with someone in front of it towards the door) cost.
export const GONDOLA = {
  cols: 8, rows: 6,
  seconds: 100,
  tick: 0.85, // s a piece takes to slide one row (faster with every cabin)
  minTick: 0.4,
  depart: 4, // s the cabin takes to leave and the next to come in
  points: { person: 6, dog: 3, row: 20, hole: 6, fill90: 80, fill75: 40, fill60: 15, half: 100, empty: 20 }
};

// The pieces: cells [c, r] (r towards the door), the persons on them (cells' indices), their gear (prop, cells)
export const GONDOLA_PIECES = {
  single: { label: 'Skier', cells: [[0, 0]], people: [0], props: [], colour: '#3fd6ff' },
  dog: { label: 'Dog', cells: [[0, 0]], people: [], props: [{ type: 'dog', cells: [0] }], colour: '#c8a165' },
  pair: { label: 'Couple', cells: [[0, 0], [1, 0]], people: [0, 1], props: [], colour: '#ff6fae' },
  skier: { label: 'Skier with skis', cells: [[0, 0], [0, 1], [0, 2]], people: [1], props: [{ type: 'skis', cells: [0, 1, 2] }], colour: '#ffd23f' },
  board: { label: 'Snowboarder', cells: [[0, 0], [1, 0], [0, 1], [1, 1]], people: [0], props: [{ type: 'board', cells: [1, 3] }, { type: 'bag', cells: [2] }], colour: '#7dff8a' },
  family: { label: 'Family with pram', cells: [[0, 0], [0, 1], [0, 2], [1, 0]], people: [0, 1, 2], kids: [2], props: [{ type: 'pram', cells: [3] }], colour: '#ff8a2b' },
  group: { label: 'Group', cells: [[0, 0], [1, 0], [2, 0], [1, 1]], people: [0, 1, 2, 3], props: [], colour: '#b47dff' },
  luggage: { label: 'Tourists with luggage', cells: [[0, 0], [1, 0], [1, 1], [2, 1]], people: [0, 2], props: [{ type: 'case', cells: [1] }, { type: 'case', cells: [3] }], colour: '#ff5b5b' }
};
export const GONDOLA_KINDS = Object.keys(GONDOLA_PIECES);

/** A piece's cells turned `rot` quarter turns (clockwise as seen from above), moved back to c, r >= 0 */
export function rotateCells(cells, rot = 0) {
  let out = cells.map(([c, r]) => [c, r]);
  for (let k = 0; k < ((rot % 4) + 4) % 4; k++) out = out.map(([c, r]) => [r, -c]);
  const minC = Math.min(...out.map((p) => p[0])), minR = Math.min(...out.map((p) => p[1]));
  return out.map(([c, r]) => [c - minC, r - minR]);
}

/** The grid cells a piece covers: [[c, r], ...] (in the order of its definition's cells) */
export function pieceCells(piece) {
  return rotateCells(GONDOLA_PIECES[piece.kind].cells, piece.rot).map(([c, r]) => [piece.c + c, piece.r + r]);
}

/** Whether the cells lie in the cabin and on free floor */
export function canPlace(game, cells) {
  const { cols, rows } = GONDOLA;
  for (const [c, r] of cells) if (c < 0 || c >= cols || r < 0 || r >= rows || game.grid[r * cols + c]) return false;
  return true;
}

export function createGondola(seed = 13) {
  const game = {
    rand: seededRandom(seed), bag: [], grid: new Int16Array(GONDOLA.cols * GONDOLA.rows), placed: [], nextId: 1,
    piece: null, next: null, t: 0, fall: 0, cabin: 1, cabins: [], departing: 0, done: false, events: []
  };
  game.next = drawKind(game);
  gondolaSpawn(game);
  return game;
}
// The next kind out of a shuffled bag of all eight (each comes once in eight)
function drawKind(game) {
  if (!game.bag.length) {
    game.bag = GONDOLA_KINDS.slice();
    for (let i = game.bag.length - 1; i > 0; i--) { const j = Math.floor(game.rand() * (i + 1)); [game.bag[i], game.bag[j]] = [game.bag[j], game.bag[i]]; }
  }
  return game.bag.pop();
}

/** The next piece comes in at the door (the top rows, as near the middle as it fits, turned if need be); false when
 *  it fits nowhere at the door: the cabin is full */
export function gondolaSpawn(game) {
  const kind = game.next;
  let piece = null, bestD = Infinity;
  for (let rot = 0; rot < 4; rot++) {
    const shape = rotateCells(GONDOLA_PIECES[kind].cells, rot);
    const w = Math.max(...shape.map((p) => p[0])) + 1, h = Math.max(...shape.map((p) => p[1])) + 1;
    const mid = Math.floor((GONDOLA.cols - w) / 2);
    for (let c = 0; c + w <= GONDOLA.cols; c++) {
      const cand = { id: game.nextId, kind, rot, c, r: GONDOLA.rows - h };
      const d = Math.abs(c - mid) + rot * 0.5;
      if (d < bestD && canPlace(game, pieceCells(cand))) { bestD = d; piece = cand; }
    }
  }
  if (!piece) { game.piece = null; return false; }
  game.nextId++;
  game.piece = piece;
  game.next = drawKind(game);
  game.fall = 0;
  return true;
}

/** Moves the piece dc columns (false: blocked) */
export function gondolaMove(game, dc) {
  const p = game.piece;
  if (!p || game.departing) return false;
  const moved = { ...p, c: p.c + dc };
  if (!canPlace(game, pieceCells(moved))) return false;
  p.c = moved.c;
  return true;
}

/** Turns the piece a quarter (clockwise), nudged sideways or back towards the door if it would hit something */
export function gondolaRotate(game) {
  const p = game.piece;
  if (!p || game.departing) return false;
  for (const [dc, dr] of [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, 1], [-1, 1], [1, 1]]) {
    const turned = { ...p, rot: (p.rot + 1) % 4, c: p.c + dc, r: p.r + dr };
    if (canPlace(game, pieceCells(turned))) { Object.assign(p, turned); return true; }
  }
  return false;
}

/** Slides the piece one row towards the front; at the front (or on someone) it stays there: locked */
export function gondolaFall(game) {
  const p = game.piece;
  if (!p) return false;
  const moved = { ...p, r: p.r - 1 };
  if (canPlace(game, pieceCells(moved))) { p.r = moved.r; return true; }
  gondolaLock(game);
  return false;
}

/** Drops the piece all the way (S / Space) */
export function gondolaDrop(game) {
  if (!game.piece || game.departing) return 0;
  let n = 0;
  while (game.piece && gondolaFall(game)) n++;
  return n;
}

/** The piece stays where it is; the next comes in (or, if it does not fit, the cabin leaves) */
export function gondolaLock(game) {
  const p = game.piece;
  if (!p) return;
  for (const [c, r] of pieceCells(p)) game.grid[r * GONDOLA.cols + c] = p.id;
  game.placed.push({ ...p, cells: pieceCells(p) });
  game.piece = null;
  game.events.push({ type: 'lock', id: p.id, kind: p.kind });
  if (!gondolaSpawn(game)) gondolaDepart(game, 'full');
}

/** A cabin's load: { persons, dogs, cells, fill, rows (full rows), holes, points } */
export function gondolaCabinScore(grid, placed) {
  const { cols, rows, points: P } = GONDOLA;
  let persons = 0, dogs = 0, cells = 0, full = 0, holes = 0;
  for (const p of placed) { persons += GONDOLA_PIECES[p.kind].people.length; if (p.kind === 'dog') dogs++; }
  for (let r = 0; r < rows; r++) {
    let n = 0;
    for (let c = 0; c < cols; c++) if (grid[r * cols + c]) n++;
    cells += n;
    if (n === cols) full++;
  }
  // holes: empty floor with someone between it and the door (no one can get there any more)
  for (let c = 0; c < cols; c++) {
    let covered = false;
    for (let r = rows - 1; r >= 0; r--) {
      if (grid[r * cols + c]) covered = true;
      else if (covered) holes++;
    }
  }
  const fill = cells / (cols * rows);
  // (a cabin sent up half empty costs: the queue waits for the next)
  let pts = persons * P.person + dogs * P.dog + full * P.row - holes * P.hole + (fill >= 0.9 ? P.fill90 : fill >= 0.75 ? P.fill75 : fill >= 0.6 ? P.fill60 : 0) - Math.max(0, 0.5 - fill) * P.half;
  pts = Math.round(pts);
  if (!placed.length) pts = -P.empty;
  return { persons, dogs, cells, fill, rows: full, holes, points: pts };
}

/** The cabin leaves with its load (scored); the next one comes in empty after GONDOLA.depart s */
export function gondolaDepart(game, reason = 'sent') {
  if (game.departing) return null;
  const result = { ...gondolaCabinScore(game.grid, game.placed), cabin: game.cabin, reason, t: game.t };
  if (reason === 'time') result.points = Math.max(0, result.points); // (the shift's end sends the last cabin as it is: no penalty)
  game.cabins.push(result);
  game.events.push({ type: 'depart', ...result });
  game.departing = GONDOLA.depart;
  game.piece = null;
  return result;
}

/** The clock: the piece slides on, a departed cabin is replaced, the shift ends (the last cabin leaves with its load) */
export function gondolaStep(game, dt) {
  game.events = [];
  if (game.done) { game.departing = Math.max(0, game.departing - dt); return game; } // (the last cabin still leaving)
  game.t += dt;
  if (game.departing) {
    game.departing = Math.max(0, game.departing - dt);
    if (!game.departing) {
      game.grid.fill(0);
      game.placed = [];
      game.cabin++;
      game.events.push({ type: 'arrive', cabin: game.cabin });
      if (game.t < GONDOLA.seconds) gondolaSpawn(game);
    }
  } else if (game.piece) {
    game.fall += dt;
    const tick = Math.max(GONDOLA.minTick, GONDOLA.tick * Math.pow(0.88, game.cabin - 1));
    while (game.fall >= tick && game.piece) { game.fall -= tick; gondolaFall(game); }
  }
  if (game.t >= GONDOLA.seconds && !game.done) {
    if (!game.departing && game.placed.length) gondolaDepart(game, 'time');
    game.piece = null;
    game.done = true;
  }
  return game;
}

export const gondolaPersons = (game) => game.cabins.reduce((a, c) => a + c.persons, 0);
export const gondolaScore = (game) => Math.max(0, game.cabins.reduce((a, c) => a + c.points, 0));

export const JAKOBSHORN_STATION = { x: -544.3, z: 456.5 }; // js/bergbahnen-data.js "Jakobshornbahn Sektion 1"
export const JAKOBSHORN_GATE = { x: -536.6, z: 470.6, r: 2.5 }; // the way in from the Brämabüelstrasse

export const GONDOLA_MISSION = {
  id: 'gondola-tetris',
  title: 'Pack the Jakobshorn cabin',
  get intro() { return msg('Rush hour at the valley station of the Jakobshornbahn in Davos Platz. Pack the big cabin like Tetris: skiers with their skis, snowboarders, families with prams, couples, a dog slide in from the door. ←/→ (A/D) move, ↑/W turn, S or Space drop, E or Enter sends the cabin. Full rows earn a bonus, holes cost. On a phone: the pad, or swipe to move, tap to turn, swipe down to drop. 100 seconds.', 'Die Jakobshorn-Gondel wie bei Tetris füllen. Mit ←/→ oder A/D verschieben, mit ↑/W drehen, mit S oder Space abwerfen und mit E oder Enter die Gondel losschicken. Volle Reihen bringen Bonuspunkte, Lücken kosten Punkte. Auf dem Handy wischen und tippen. 100 Sekunden.'); },
  mode: 'person',
  season: null, // all year round
  time: 'morning',
  features: ['gondola'],
  scoreMode: FUN_SCORE_MODE,
  medals: { gold: 1300, silver: 850, bronze: 450 },
  colour: '#2fb3ff',
  icon: 'gondola',
  finish: 'Rush hour over: the queue is gone, the cabins went up packed.',
  interior: { door: JAKOBSHORN_GATE },
  start: { x: -530.2, z: 477.4, heading: Math.PI + 0.5 },
  props: [],
  createState() { return { game: null }; },
  score: (state) => (state.game ? gondolaScore(state.game) : 0),
  summary(state) {
    const g = state.game;
    if (!g) return [];
    const rows = g.cabins.reduce((a, c) => a + c.rows, 0), holes = g.cabins.reduce((a, c) => a + c.holes, 0);
    const fill = g.cabins.length ? Math.round((100 * g.cabins.reduce((a, c) => a + c.fill, 0)) / g.cabins.length) : 0;
    return [msg('{a} passengers in {b} cabins · {c} % full on average · {d} full rows · {e} holes', '{a} Fahrgäste in {b} Kabinen · im Schnitt {c} % voll · {d} volle Reihen · {e} Löcher', { a: gondolaPersons(g), b: g.cabins.length, c: fill, d: rows, e: holes })];
  },
  objectives: [
    walkTo(JAKOBSHORN_GATE, 'Go to the Jakobshornbahn', 'the valley station', 'zur Talstation'),
    {
      id: 'load',
      title: 'Pack the cabins (100 s)',
      allowModes: ['person'],
      check(ctx, state) {
        const g = state.game;
        if (!g) return { done: false, progress: 0, text: 'The cabin comes in …', target: null, hint: null };
        const now = gondolaCabinScore(g.grid, g.placed);
        return {
          done: g.done && !g.departing,
          progress: Math.min(1, g.t / GONDOLA.seconds),
          text: msg('{pts} pts · {up} up · cabin {c} {f} % · {clock}', '{pts} Pkt. · {up} oben · Gondel {c}: {f} % · {clock}',
            { pts: gondolaScore(g), up: gondolaPersons(g), c: g.cabin, f: Math.round(now.fill * 100), clock: fmtClock(GONDOLA.seconds - g.t) }),
          target: null,
          hint: null
        };
      }
    }
  ]
};

// =====================================================================================================================
// 3. The RhB driver: the timetable, the speed limits, the stops
// =====================================================================================================================
export const RHB_DRIVE = {
  from: 'Davos Wolfgang',
  stops: ['Davos Dorf', 'Davos Platz'], // (not Kongress/Eisstadion: a halt during the WEF only, js/homebase.js stationOpen)
  accel: 0.5, brake: 0.8, // m/s² the timetable assumes (the train does 0.6 and 1.2)
  margin: 1.12, reserve: 10, // the timetable: the fastest run × margin + reserve s
  dwell: 20, // s the doors stay open
  window: 25, // m either side of the stop board where a halt counts
  tolerance: 3, // km/h over the limit before it counts
  maxKmh: 60
};

/** The line's speed limits southbound from Wolfgang: [{ from, to (route s, m), kmh, name }], from the stops' s */
export function rhbSpeedSections(stops) {
  const by = Object.fromEntries(stops.map((s) => [s.name, s.s]));
  const w = by['Davos Wolfgang'], d = by['Davos Dorf'], p = by['Davos Platz'];
  const out = [];
  const add = (from, to, kmh, name) => { if (Number.isFinite(from) && Number.isFinite(to) && to > from) out.push({ from, to, kmh, name }); };
  add(w - 200, w + 250, 40, 'Wolfgang station');
  add(w + 1300, w + 2000, 45, 'Davosersee bends');
  add(d - 300, d + 120, 40, 'Davos Dorf station');
  add(d + 120, p - 300, 50, 'Through the town');
  add(p - 300, p + 150, 40, 'Davos Platz station');
  // (the inner sections win: sorted by speed, the slowest first)
  return out.sort((a, b) => a.kmh - b.kmh);
}

/** The limits of a whole line from its bends: `bendAt(s)` the radius (m) at route s; on metre gauge a train takes a bend of
 *  100 m with some 45 km/h, of 200 m with 65 (4.7 × √radius), in steps of ten; 40 through the stations. A limit holds for a
 *  stretch, as on the boards beside a real line: no faster one shorter than 900 m, the train's 77 m clear of the bend behind.
 *  `max`: on the open line */
export function rhbCurveSections(stops, bendAt, max) {
  const from = stops[0].s - 200, step = 20, n = Math.ceil((stops.at(-1).s + 100 - from) / step), raw = [];
  for (let i = 0; i <= n; i++) raw.push(Math.max(40, Math.min(max, Math.round((4.7 * Math.sqrt(Math.min(...[-10, -5, 0, 5].map((d) => bendAt(from + i * step + d))))) / 10) * 10)));
  for (const q of stops) for (let i = Math.max(0, Math.floor((q.s - 240 - from) / step)); i <= n && from + i * step < q.s + 100; i++) raw[i] = 40;
  const out = [];
  for (let i = 0; i <= n; i++) {
    const s = from + i * step, kmh = Math.min(...raw.slice(Math.max(0, i - 4), i + 2)), last = out.at(-1);
    if (last?.kmh === kmh) last.to = s + step; else out.push({ from: s, to: s + step, kmh });
  }
  for (;;) { // (the shortest of the faster stretches takes the limit of its faster neighbour, until all are long enough)
    let k = -1;
    for (let i = 1; i < out.length - 1; i++) {
      const b = out[i];
      if (b.kmh > out[i - 1].kmh && b.kmh > out[i + 1].kmh && b.to - b.from < 900 && (k < 0 || b.to - b.from < out[k].to - out[k].from)) k = i;
    }
    if (k < 0) break;
    const [a, b, c] = out.slice(k - 1, k + 2);
    if (a.kmh >= c.kmh) { a.to = b.to; out.splice(k, 1); } else { c.from = b.from; out.splice(k, 1); }
    if (out[k] && out[k - 1].kmh === out[k].kmh) { out[k - 1].to = out[k].to; out.splice(k, 1); }
  }
  return Object.assign(out.filter((q) => q.kmh < max).sort((a, b) => a.kmh - b.kmh), { max });
}

/** The limit (km/h) at route s: the slowest section over s, else the line's own (`sections.max`, 60 km/h) */
export function rhbLimitAt(sections, s) {
  let v = sections.max ?? RHB_DRIVE.maxKmh;
  for (const sec of sections) if (s >= sec.from && s <= sec.to && sec.kmh < v) v = sec.kmh;
  return v;
}

/** The fastest run (s) from rest at `from` to rest at `to` under the limits, at the timetable's acceleration and
 *  braking (forward and backward passes over a 2 m grid) */
export function rhbRunTime(sections, from, to, { accel = RHB_DRIVE.accel, brake = RHB_DRIVE.brake } = {}) {
  const step = 2, n = Math.max(1, Math.ceil((to - from) / step));
  const v = new Float64Array(n + 1);
  for (let i = 0; i <= n; i++) v[i] = rhbLimitAt(sections, from + (i * (to - from)) / n) / 3.6;
  v[0] = 0; v[n] = 0;
  const ds = (to - from) / n;
  for (let i = 1; i <= n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] * v[i - 1] + 2 * accel * ds));
  for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 2 * brake * ds));
  let t = 0;
  for (let i = 1; i <= n; i++) t += ds / Math.max(0.3, (v[i] + v[i - 1]) / 2);
  return t;
}

/** The timetable: [{ name, s, arrive, depart }] (s from the departure at the first stop), times rounded to 5 s */
export function rhbTimetable(stops, sections = rhbSpeedSections(stops)) {
  const out = [];
  let t = 0;
  for (let i = 1; i < stops.length; i++) {
    const run = rhbRunTime(sections, stops[i - 1].s, stops[i].s);
    const arrive = Math.round((t + run * RHB_DRIVE.margin + RHB_DRIVE.reserve) / 5) * 5;
    const last = i === stops.length - 1;
    out.push({ name: stops[i].name, s: stops[i].s, arrive, depart: last ? null : arrive + RHB_DRIVE.dwell + 10 });
    t = last ? arrive : arrive + RHB_DRIVE.dwell + 10;
  }
  return out;
}

/** A stop's points: punctuality (100: within 10 s), stopping at the board (100: within 1 m), the doors (50: 20 s) */
export function rhbStopScore({ delay, error, dwell, last = false }) {
  const late = Math.abs(delay);
  const punctual = late <= 10 ? 100 : Math.max(0, Math.round(100 - (late - 10) * 2)); // (none a minute off)
  const e = Math.abs(error);
  const precise = e <= 1 ? 100 : Math.max(0, Math.round(100 - (e - 1) * 8)); // (none 13.5 m off)
  const doors = last ? 50 : Math.round(50 * Math.min(1, dwell / RHB_DRIVE.dwell));
  return { punctual, precise, doors, total: punctual + precise + doors };
}

/** A drive: the stops ahead with their timetable and how they went */
export function createRhbDrive(stops, sections = rhbSpeedSections(stops)) {
  return {
    sections, timetable: rhbTimetable(stops, sections), index: 0, phase: 'run', // run | halt | done
    halt: null, results: [], overspeed: 0, overspeedPenalty: 0, maxOver: 0, t: 0, s: stops[0]?.s ?? 0, speed: 0, done: false, events: []
  };
}

/**
 * A frame of the drive: { t (s since the departure), s (route s of the train's front), speed (m/s), dt }. Steps the
 * stop at hand: a halt within RHB_DRIVE.window of its board counts (arrival, error), the doors' time while it stands,
 * the departure ends it; running past the window misses it. Over the limit costs points by the second.
 */
export function rhbDriveStep(drive, { t, s, speed, dt }) {
  drive.events = [];
  if (drive.done) return drive;
  drive.t = t; drive.s = s; drive.speed = speed;
  const limit = rhbLimitAt(drive.sections, s);
  const over = speed * 3.6 - limit;
  if (over > RHB_DRIVE.tolerance) {
    drive.overspeed += dt;
    drive.overspeedPenalty = Math.min(250, drive.overspeedPenalty + dt * (3 + over * 0.5));
    drive.maxOver = Math.max(drive.maxOver, over);
  }
  const stop = drive.timetable[drive.index];
  if (!stop) { drive.done = true; return drive; }
  const last = drive.index === drive.timetable.length - 1;
  const error = s - stop.s; // > 0: past the board
  if (drive.phase === 'run') {
    if (speed < 0.05 && Math.abs(error) <= RHB_DRIVE.window) {
      drive.phase = 'halt';
      drive.halt = { arrive: t, error, dwell: 0 };
      drive.events.push({ type: 'halt', name: stop.name, error, delay: t - stop.arrive });
    } else if (error > RHB_DRIVE.window) {
      drive.results.push({ name: stop.name, missed: true, delay: null, error, dwell: 0, punctual: 0, precise: 0, doors: 0, total: 0 });
      drive.events.push({ type: 'missed', name: stop.name });
      drive.index++;
      if (drive.index >= drive.timetable.length) drive.done = true;
    }
  } else if (drive.phase === 'halt') {
    const h = drive.halt;
    if (speed < 0.05) h.dwell += dt;
    const leaving = speed > 0.3;
    if (leaving || (last && h.dwell >= 3)) {
      const score = rhbStopScore({ delay: h.arrive - stop.arrive, error: h.error, dwell: h.dwell, last });
      drive.results.push({ name: stop.name, missed: false, delay: h.arrive - stop.arrive, error: h.error, dwell: h.dwell, ...score });
      drive.events.push({ type: 'depart', name: stop.name, early: !last && h.dwell < RHB_DRIVE.dwell });
      drive.index++;
      drive.phase = 'run';
      drive.halt = null;
      if (drive.index >= drive.timetable.length) drive.done = true;
    }
  }
  return drive;
}

export function rhbDriveScore(drive) {
  const sum = drive.results.reduce((a, r) => a + r.total, 0);
  return Math.max(0, Math.round(sum - drive.overspeedPenalty));
}

export const WOLFGANG = { x: 1818.3, z: -4077.8 };

/** One objective a stop of the drive */
function rhbStopObjective(name, i) {
  return {
    id: `stop${i + 1}`,
    title: `Stop at ${name}`,
    titleText: () => msg('Stop at {name}', 'Bei {name} anhalten', { name }),
    allowModes: ['rhb'],
    check(ctx, state) {
      const d = state.drive;
      if (!d) return { done: false, progress: null, text: msg('Next stop {name}', 'Nächster Halt: {name}', { name }), target: null, hint: msg('Throttle (W) · brake (S)', 'Gas (W) · Bremse (S)') };
      const stop = d.timetable[i];
      const result = d.results[i];
      if (result) return { done: true, progress: 1, text: result.missed ? `Missed ${name}` : msg('{name}: {pts} pts', '{name}: {pts} Pkt.', { name, pts: result.total }), target: null, hint: null };
      const togo = stop.s - d.s;
      const limit = rhbLimitAt(d.sections, d.s);
      const delay = d.t - stop.arrive;
      let text;
      if (d.phase === 'halt' && d.index === i) {
        const left = Math.max(0, RHB_DRIVE.dwell - d.halt.dwell);
        const at = fmtClock(stop.depart ?? stop.arrive);
        text = left > 0 ? msg('{name} · doors open {s} s · departure {at}', '{name} · Türen offen {s} s · Abfahrt {at}', { name, s: Math.ceil(left), at }) : msg('{name} · doors closed, depart at {at}', '{name} · Türen zu, Abfahrt um {at}', { name, at });
      } else {
        text = dueText(name, fmtDist(Math.abs(togo)), togo < 0, fmtClock(stop.arrive), fmtSigned(delay), Math.round(d.speed * 3.6), limit);
      }
      return { done: false, progress: null, text, target: ctx.stopTarget || null, hint: d.speed * 3.6 > limit + RHB_DRIVE.tolerance ? msg('Too fast: limit {v} km/h', 'Zu schnell: Limit {v} km/h', { v: limit }) : null };
    }
  };
}

/** A drive's rules that both missions share */
const rhbDrive = (drive) => ({
  mode: 'rhb',
  season: null,
  features: ['rhbDriver'],
  scoreMode: FUN_SCORE_MODE,
  colour: '#e2001a',
  icon: 'train',
  drive,
  props: [],
  createState() { return { drive: null, lapseMs: 0 }; },
  score: (state) => (state.drive ? rhbDriveScore(state.drive) : 0),
  summary(state) {
    const d = state.drive;
    if (!d) return [];
    const lines = d.results.map((r) => (r.missed ? msg('{name}: missed', '{name}: verpasst', { name: r.name })
      : msg('{name}: {delay} · {e} m · doors {s} s → {pts} pts', '{name}: {delay} · {e} m · Türen {s} s → {pts} Pkt.', { name: r.name, delay: fmtSigned(r.delay), e: `${r.error >= 0 ? '+' : '−'}${Math.abs(r.error).toFixed(1)}`, s: Math.round(r.dwell), pts: r.total })));
    if (d.overspeed > 0) lines.push(overLimitText(d));
    return lines;
  },
  objectives: drive.stops.map(rhbStopObjective)
});

export const RHB_MISSION = {
  ...rhbDrive(RHB_DRIVE),
  id: 'rhb-driver',
  title: 'RhB driver: Wolfgang – Davos Platz',
  intro: 'Take the Capricorn from Davos Wolfgang down to Davos Platz, stopping at Davos Dorf on the way. Keep to the timetable, stop with the front at the board (the marker), keep the doors open 20 s and respect the speed limits. W is the throttle, S the brake.',
  time: 'golden',
  rules: 2, // (one stop fewer, fewer points: js/missions-progress.js)
  board: 'rhb-driver-2', // (two stops instead of three: a new list, supabase/migrations/20261224110000_rhb_driver_2.sql)
  medals: { gold: 400, silver: 300, bronze: 190 },
  finish: 'Davos Platz, end of the run. Nicely driven!',
  start: { x: WOLFGANG.x, z: WOLFGANG.z, heading: Math.PI }
};

/** The whole line on the map: every station but the halt at the Kongress; the limits from the bends (rhbCurveSections); the
 *  train coming up from Filisur waits at Davos Glaris until this one is in (js/missions-fun.js) */
export const RHB_LINE = {
  from: 'Davos Laret',
  stops: ['Davos Wolfgang', 'Davos Dorf', 'Davos Platz', 'Davos Frauenkirch', 'Davos Glaris', 'Davos Monstein', 'Davos Wiesen', 'Filisur'],
  curves: true, maxKmh: 70, meet: 'Davos Glaris'
};
export const LARET = { x: 3134.0, z: -5933.1 };

export const RHB_LINE_MISSION = {
  ...rhbDrive(RHB_LINE),
  id: 'rhb-line',
  title: 'RhB driver: Davos Laret – Filisur',
  intro: 'The whole line: 28 km from Davos Laret through the town, past the crossing with the other train at Davos Glaris, through the Zügen gorge and over the Wiesen viaduct to Filisur. Eight stops by the timetable, with the front at the board and the doors open 20 s; the bends set the speed. The time lapse (T) shortens the way between the stations and eases off before every stop.',
  time: 'morning',
  board: 'rhb-line-1', // (supabase/migrations/20270101120000_rhb_line.sql)
  medals: { gold: 1600, silver: 1200, bronze: 750 },
  finish: 'Filisur, end of the line. The passengers for St. Moritz change here. Nicely driven!',
  start: { x: LARET.x, z: LARET.z, heading: -1.106 }
};

export const FUN_MISSIONS = [HEADBANG_MISSION, GONDOLA_MISSION, RHB_MISSION, RHB_LINE_MISSION];

// The runtime's moving texts (js/missions-fun.js), with their German beside them (js/messages.js)
export const FUN_TEXT = {
  /** The rhythm games' line under the score: the multiplier, the streak, the seconds left */
  streak: (m, n, s) => msg('×{m} · streak {n} · {s} s', '×{m} · Serie {n} · {s} s', { m, n, s }),
  /** The cabin's flash as it leaves (a 'depart' event of gondolaStep) */
  cabinGone: (ev) => msg('Cabin {c}: {n} passengers · {f} % full{rows}{holes} → {pts}',
    (p) => `Gondel ${p.c}: ${p.n} Fahrgäste · ${p.f} % voll${p.r ? ` · ${p.r} ${p.r === 1 ? 'volle Reihe' : 'volle Reihen'}` : ''}${p.h ? ` · ${p.h} ${p.h === 1 ? 'Loch' : 'Löcher'}` : ''} → ${p.pts}`,
    { c: ev.cabin, n: ev.persons, f: Math.round(ev.fill * 100), rows: ev.rows ? ` · ${ev.rows} full row${ev.rows > 1 ? 's' : ''}` : '', holes: ev.holes ? ` · ${ev.holes} holes` : '', r: ev.rows, h: ev.holes, pts: `${ev.points >= 0 ? '+' : ''}${ev.points}` }),
  /** The cabin's line while it fills: people up, the cabin, aboard, how full, seconds left */
  cabinLine: (up, cabin, persons, fill, s) => msg('{up} up · cabin {c}: {n} aboard, {f} % · {s} s', '{up} oben · Gondel {c}: {n} an Bord, {f} % · {s} s',
    { up, c: cabin, n: persons, f: Math.round(fill * 100), s }),
  /** The RhB cab's line: its parts (made with the three below, or plain) joined */
  cab: (parts) => msg('{text}', (p, tr) => p.parts.map(tr).join(' · '), { text: parts.join(' · '), parts }),
  stopBoard: (name, m) => msg('Stop board {name}: {m} m', 'Haltetafel {name}: {m} m', { name, m }),
  doorsOpen: (s) => msg('Doors open · {s} s', 'Türen offen · {s} s', { s }),
  score: (n) => msg('Score {n}', 'Punkte {n}', { n }),
  /** The timetable's next stop, the clock now */
  now: (clock) => msg('now {c}', 'jetzt {c}', { c: clock })
};
