import { Cave, Rockfall, clamp, createWalker, gallery, hall, lerp, mineRandom, stepWalker, wayAt, wayOf, wayOn, wishTo } from './mine-cave.js';

// js/missions-data-mine-tour.js
// The tour with Jöri through the Silberberg (js/missions-data-mine.js has the mission, js/missions-mine-tour.js draws it): the
// rules, without three.js and the DOM. It starts as a walk and does not end as one:
//   walk     Jöri goes ahead with his lantern: St Barbara, the water wheel, the vein (one blow with the hammer), two questions
//   bridge   the footbridge over the shaft breaks behind the visitor; at its last planks: hold on, or fall
//   search   down in the old workings, the lamp is out. Jöri is buried somewhere and knocks. One's own knock runs through the
//            galleries as a glimmer and shows them for a moment; his answer tells where he is, and how near. In the dead
//            ends something may lie. The water rises
//   free     four rocks off him: pull while the mountain is quiet, let go when it creaks
//   escape   out together, the water behind, stones from above, a gate to crank open, up to the daylight
// Local metres; the two levels are caves of their own (`UP`, `LOW`), each with its own origin.

export const TOUR = {
  guide: 2.5, wait: 8.5, // m/s; m behind at which he waits
  quiz: 100, blow: 30, blows: 3, hold: 100, find: 50, slip: -30, hit: -25, swept: -50,
  search: { best: 400, from: 40, per: 4 }, free: { best: 300, from: 16, per: 8 }, escape: { best: 300, from: 42, per: 11 },
  planks: 14, crack: 1.1, breaks: 3.1, grab: 1.05, fall: 2.6, // s, m/s, s
  knock: 1.15, answer: 0.45, ownKnock: 6, // s
  pull: 0.42, calm: [1.3, 2.5], creak: 0.6, bad: 0.95, grace: 0.14,
  flood: { lag: 12, speed: 3.55, back: 9 }, crank: 2.3
};

// --- Upstairs: the show mine ----------------------------------------------------------------------------------------------------
export const BRIDGE = { x: 8, from: 95.5, to: 111.5 };
export const PLACES = { barbara: [0, 28], shrine: [-4.9, 29.5], wheel: [16, 58], axle: [24.2, 58.5], vein: [13.6, 72.6], edge: [8, 92], over: [8, 117] };
export const UP_WAY = wayOf([[0, 2], [0, 18], [0, 27], [4, 37], [11, 48], [14.5, 57], [14, 68], [12, 74], [8, 85], [8, 93], [8, 111], [8, 116]]);
export const upCave = (o) => new Cave([
  gallery([0, 0], [0, 24], 2.1, 3.7), hall([0, 27], 6.4, 6.4), gallery([0, 27], [13, 53], 2.4, 3.9), hall([17, 58], 10, 11.5), gallery([14, 62], [12, 74], 2.6, 4.2), hall([12.6, 73], 4, 5), gallery([12, 74], [8, 88], 2.4, 3.9),
  hall([8, 91], 5.4, 7.5), hall([8, 116], 5.6, 7.5),
  gallery([4, 103.5, -20], [12, 103.5, -20], 9.2, 31, { walk: false }), // (the shaft)
  gallery([BRIDGE.x, BRIDGE.from - 2], [BRIDGE.x, BRIDGE.to + 2], 1.0, 3, { carve: false })
], o);

// --- Downstairs: the old workings ----------------------------------------------------------------------------------------------------
export const NODES = { S: [0, 0, -0.5], A: [0, 17, -0.25], L: [-17, 26, 0], B: [13, 29, 0], D: [30, 24, 0.1], C: [8, 48, -0.2], E: [25, 57, 0.1], F: [-9, 58, 0], K: [-14, 75, 0], M: [-31, 80, 0.1], J: [-4, 93, 0.35], G1: [13, 101, 0.1], G2: [29, 102, 0.2], G3: [44, 95, 0.5], G4: [57, 84, 2.6], G5: [61, 67, 5.4], G6: [58, 48, 8], G7: [41, 38, 10], G8: [30, 22, 11.5], X: [42, 6, 13] };
const LINKS = [['S', 'A'], ['A', 'L'], ['A', 'B'], ['B', 'D'], ['B', 'C'], ['C', 'E'], ['C', 'F'], ['F', 'K'], ['K', 'M'], ['K', 'J']], OUT = [['J', 'G1'], ['G1', 'G2'], ['G2', 'G3'], ['G3', 'G4'], ['G4', 'G5'], ['G5', 'G6'], ['G6', 'G7'], ['G7', 'G8'], ['G8', 'X']];
export const DEAD = ['L', 'D', 'E', 'M'];
export const lowCave = (o) => new Cave([
  ...LINKS.concat(OUT).map(([a, b]) => gallery(NODES[a], NODES[b], 2.3, 3.8)), hall(NODES.S, 6, 9), hall(NODES.A, 3.2, 4.4), hall(NODES.B, 3.4, 4.6), hall(NODES.C, 3.6, 4.8), hall(NODES.F, 3, 4.2),
  hall(NODES.L, 3.8, 4.6), hall(NODES.D, 3.8, 4.6), hall(NODES.E, 4, 5), hall(NODES.K, 3, 4.2), hall(NODES.M, 3.8, 4.6), hall(NODES.J, 5.6, 6.6), hall(NODES.G2, 3.2, 4.4), hall(NODES.G4, 3.2, 4.6), hall(NODES.G5, 3.2, 4.6), hall(NODES.G6, 3.2, 4.6), hall(NODES.G7, 3.2, 4.6), hall(NODES.G8, 3.2, 4.6)
], o);
export const ESCAPE = wayOf([NODES.J, NODES.G1, NODES.G2, NODES.G3, NODES.G4, NODES.G5, NODES.G6, NODES.G7, NODES.G8, NODES.X]);
export const GATE_S = ESCAPE.pts[3].s; // (the gate stands at G3)
export const PILE = { x: NODES.J[0], z: NODES.J[1] + 2.2 };
// (what one walks round: the wheel's pond upstairs, the rocks over Jöri below)
const POND = [54.6, 58.5, 62.4].map((z) => ({ x: 24.6, z, r: 3.7 })), HEAP = [{ x: PILE.x, z: PILE.z, r: 1.5 }];
/** The metres of gallery from each junction to Jöri */
const FAR = (() => { const d = { J: 0 }; for (let n = 0; n < 9; n++) for (const [a, b] of LINKS) { const l = Math.hypot(NODES[a][0] - NODES[b][0], NODES[a][1] - NODES[b][1]); for (const [p, q] of [[a, b], [b, a]]) if (d[p] !== undefined && !(d[q] <= d[p] + l)) d[q] = d[p] + l; } return d; })();
/** The way to Jöri from a point of the old workings: { d (m), to: the junction it goes by } */
export function wayToJoeri(x, z) {
  let best = { d: Infinity, to: 'S' };
  for (const [a, b] of LINKS) {
    const [ax, az] = NODES[a], [bx, bz] = NODES[b], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz), t = clamp(((x - ax) * dx + (z - az) * dz) / (l * l), 0, 1), off = Math.hypot(x - ax - dx * t, z - az - dz * t);
    const near = FAR[a] < FAR[b] ? a : b, d = FAR[near] + (near === a ? t : 1 - t) * l + off * 3;
    if (off < 6.5 && d < best.d) best = { d, to: near };
  }
  return best;
}

// --- What Jöri says and asks -------------------------------------------------------------------------------------------------------
// (each a pair, English and German: js/missions-mine-tour.js makes the text of it with js/messages.js msg())
export const QUIZ = {
  silver: { ask: ['How much silver is there in our galena, do you think?', 'Was meinst du: Wie viel Silber steckt in unserem Bleiglanz?'], answers: [['A tenth of it', 'Ein Zehntel'], ['A few percent', 'Ein paar Prozent'], ['Hardly any', 'Kaum welches']], right: 2,
    yes: ['Right! Less than two hundredths of a percent. The name promised more than the mountain gave.', 'Richtig! Weniger als zwei Hundertstel Prozent. Der Name versprach mehr, als der Berg hergab.'], no: ['Hardly any! The name promised more than the mountain gave.', 'Kaum welches! Der Name versprach mehr, als der Berg hergab.'] },
  people: { ask: ['How many people worked here around 1810?', 'Wie viele Leute haben hier um 1810 gearbeitet?'], answers: [['About 20', 'Etwa 20'], ['About 200', 'Etwa 200'], ['About 2000', 'Etwa 2000']], right: 1,
    yes: ['Right, about two hundred, most of them from Davos and Klosters.', 'Richtig, etwa zweihundert, die meisten aus Davos und Klosters.'], no: ['About two hundred, most of them from Davos and Klosters.', 'Etwa zweihundert, die meisten aus Davos und Klosters.'] }
};
/** The walk: at `s` m of the way he stops (`stop`) or says it walking; then a question or the vein */
const WALK_LINES = [
  { s: 7, say: [['Glück auf! Come in, and stay close to my lantern.', 'Glück auf! Komm herein und bleib nah bei meiner Laterne.']] },
  { s: 27, stop: true, say: [['St Barbara. Whoever forgets her greeting forgets his luck.', 'Die heilige Barbara. Wer ihren Gruss vergisst, vergisst sein Glück.']], quiz: 'people' },
  { s: 40, say: [['Lead and zinc we dug here, by hand and with black powder.', 'Blei und Zink haben wir hier geholt, von Hand und mit Schwarzpulver.']] },
  { s: 58, stop: true, say: [['Our water wheel! It lifts the water out of the depths. If it ever stops, everything below drowns.', 'Unser Wasserrad! Es hebt das Wasser aus der Tiefe. Steht es einmal still, säuft unten alles ab.']], quiz: 'silver' },
  { s: 74, stop: true, say: [['And here she is, the vein. Take the hammer: three good blows!', 'Und hier ist sie, die Erzader. Nimm den Schlägel: drei kräftige Schläge!']], blows: true },
  { s: 86, say: [['Now over the footbridge. Do not look down.', 'Jetzt über den Steg. Schau nicht hinunter.'], ['Funny. The wheel has gone quiet …', 'Komisch. Das Rad ist verstummt …']] }
];
export const CALLS = [['Over here! Follow my lantern.', 'Hierher! Folg meiner Laterne.'], ['This way!', 'Hier entlang!']];
const lineS = (p) => clamp(p[1].length * 0.052 + 0.9, 2.2, 5.6);

export function createTour(seed = 1, caves = {}) {
  const up = caves.up || (planUp ??= upCave()), low = caves.low || (planLow ??= lowCave());
  return {
    up, low, cave: up, w: createWalker(0, 3, 0), rnd: mineRandom(seed), phase: 'walk', t: 0, pt: 0, points: 0, events: [],
    guide: { x: 0, z: 6, y: 0, s: 5, heading: Math.PI, speed: 0, callT: 6 }, stage: 0, lines: [], line: null, lineT: 0, quiz: null, answers: {}, blows: 0, blowT: 0,
    broken: 0, grab: null, fallT: 0, water: -0.35, knockT: 0, askT: 3, answerT: 0, pings: 0, finds: DEAD.map((id) => ({ id, x: NODES[id][0], z: NODES[id][1], got: false })),
    rocks: [0, 0, 0, 0], rock: 0, creak: { mode: 'calm', t: 1.6 }, slips: 0, fall: new Rockfall(), nextRock: 2, escS: 0, flood: 0, gate: 0, gateOpen: false, hits: 0, loud: 0
  };
}
let planUp = null, planLow = null;
const say = (g, kind, o = {}) => { g.events.push({ kind, ...o }); };
const pay = (g, n) => { const v = Math.max(-g.points, Math.round(n)); g.points += v; return v; };
const go = (g, phase) => { g.phase = phase; g.pt = 0; say(g, 'phase', { phase }); };
export const tourPoints = (g) => Math.round(g.points);
const bonus = (o, t) => Math.max(0, Math.round(o.best - o.per * Math.max(0, t - o.from)));
/** How deep the water is where somebody stands (m) */
export const depthAt = (g, w = g.w) => (g.cave === g.low ? Math.max(0, g.water - w.y) : 0);
export const speak = (g, list) => { g.lines.push(...list); };

/** The answer to the question: 0..2 */
export function answerTour(g, n) {
  const q = g.quiz && QUIZ[g.quiz];
  if (!q || g.answers[g.quiz] !== undefined) return null;
  const right = n === q.right;
  g.answers[g.quiz] = right; g.quiz = null; g.line = null;
  g.lines.unshift(right ? q.yes : q.no);
  say(g, 'answer', { right, n: right ? pay(g, TOUR.quiz) : 0 });
  return right;
}
/** Jöri talks: a line after the other; `skip` the rest of this one */
function talk(g, dt, skip) {
  g.lineT -= dt;
  if (g.line && g.lineT > 0 && !(skip && g.lineT < lineS(g.line) - 0.5)) return;
  g.line = g.lines.shift() || null;
  if (g.line) { g.lineT = lineS(g.line); say(g, 'line', { line: g.line }); } else if (skip) g.lineT = 0;
}
/** Jöri on his way: towards `s` along the way */
function lead(g, to, dt, way = UP_WAY) {
  const G = g.guide, w = g.w, behind = Math.hypot(w.x - G.x, w.z - G.z), mine = wayOn(way, w.x, w.z).s;
  let v = 0;
  if (G.s < to - 0.05 && (behind < TOUR.wait || mine > G.s)) v = mine > G.s - 1 ? 4.4 : TOUR.guide;
  G.speed += (v - G.speed) * (1 - Math.exp(-6 * dt));
  G.s = Math.min(to, G.s + G.speed * dt);
  const p = wayAt(way, G.s);
  // (he keeps to the right-hand side of the way, so that he never stands in it)
  const off = G.off = lerp(G.off || 0, G.s > 92 ? 0 : 0.8, 1 - Math.exp(-2 * dt));
  G.x = p.x - p.tz * off; G.z = p.z + p.tx * off; G.y = g.up.floor(G.x, G.z);
  G.heading = G.speed > 0.3 ? Math.atan2(p.tx, p.tz) : Math.atan2(w.x - G.x, w.z - G.z);
  if (behind > TOUR.wait && mine < G.s && (G.callT -= dt) < 0 && !g.line) { G.callT = 9; speak(g, [CALLS[Math.floor(g.rnd() * CALLS.length)]]); }
}

/** A step; input { x, z (0..1 long), act (the button, held) } */
export function stepTour(g, input, dt) {
  if (g.phase === 'done') return g;
  g.t += dt; g.pt += dt;
  const w = g.w, act = !!input.act, pressed = act && !g.held;
  g.held = act;
  const deep = depthAt(g), still = g.phase === 'fall' || g.phase === 'bridge' && g.grab !== null || (g.phase === 'free' && g.pulling) || g.cranking;
  if (g.phase !== 'fall') stepWalker(w, g.cave, still ? { x: 0, z: 0 } : input, dt, { speed: 1 - 0.32 * clamp(deep - 0.2, 0, 1), solids: g.cave === g.up ? POND : g.phase === 'free' || g.phase === 'search' ? HEAP : null });

  if (g.phase === 'walk') {
    const L = WALK_LINES[g.stage], near = Math.hypot(w.x - g.guide.x, w.z - g.guide.z) < 6;
    if (g.stage && !g.said) g.said = 0;
    lead(g, L ? L.s : UP_WAY.length, dt);
    if (L && g.guide.s >= L.s - 0.1 && !g.saying && (near || !L.stop)) { g.saying = true; speak(g, L.say); }
    const quiet = !g.line && !g.lines.length;
    if (L && g.saying) {
      if (!L.stop || (quiet && !L.quiz && !L.blows)) { g.stage++; g.saying = false; } else if (quiet) {
        if (L.quiz && g.answers[L.quiz] === undefined) { if (!g.quiz) { g.quiz = L.quiz; say(g, 'quiz'); } } else if (L.blows && g.blows < TOUR.blows) {
          g.striking = Math.hypot(w.x - PLACES.vein[0], w.z - PLACES.vein[1]) < 4.4;
          g.blowT -= dt;
          if (pressed && g.striking && g.blowT <= 0) { g.blows++; g.blowT = 0.45; say(g, 'blow', { k: g.blows }); if (g.blows >= TOUR.blows) { g.striking = false; say(g, 'nugget', { n: pay(g, TOUR.blow) }); speak(g, [['Well struck! Keep it, for luck. You may need it.', 'Gut getroffen! Behalt das Stück als Glücksbringer. Vielleicht brauchst du es noch.']]); } }
        } else { g.stage++; g.saying = false; }
      }
    }
    talk(g, dt, pressed && !g.striking);
    if (w.z > BRIDGE.from + 4 && Math.abs(w.x - BRIDGE.x) < 2) { g.quiz = null; go(g, 'bridge'); }
  } else if (g.phase === 'bridge') {
    g.guide.x = BRIDGE.x; g.guide.z = Math.max(g.guide.z, Math.min(116, g.guide.z + 4 * dt)); if (g.guide.z < 114) g.guide.z = Math.min(114, g.guide.z + 5 * dt); g.guide.y = 0; g.guide.speed = g.guide.z < 113.9 ? 4 : 0; g.guide.heading = g.guide.speed ? 0 : Math.PI;
    if (!g.cried) { g.cried = true; g.lines = []; g.line = null; speak(g, [['The bridge! Run!', 'Der Steg! Renn!']]); say(g, 'crack'); }
    talk(g, dt, false);
    // the planks go one after the other behind him; the last ones under his feet
    const gone = BRIDGE.from + Math.max(0, g.pt - TOUR.crack) * TOUR.breaks, n = clamp(Math.floor(((gone - BRIDGE.from) / (BRIDGE.to - BRIDGE.from)) * TOUR.planks), 0, TOUR.planks);
    while (g.broken < n) { g.broken++; say(g, 'plank', { i: g.broken - 1 }); }
    if (g.grab === null && (w.z < gone + 0.2 && w.z > BRIDGE.from - 0.5 || w.z > BRIDGE.to - 2.6)) { g.grab = 0; g.broken = TOUR.planks; say(g, 'last'); }
    if (w.z < BRIDGE.from - 0.4 && g.pt > 1) { w.z = BRIDGE.from + 0.4; } // (the way back is gone)
    if (g.grab !== null) {
      g.grab += dt;
      if (pressed && g.held !== 'done' && g.grab > 0.12) { g.held = true; g.saved = true; say(g, 'held', { n: pay(g, TOUR.hold) }); go(g, 'fall'); } else if (g.grab > TOUR.grab) { g.saved = false; say(g, 'fell'); go(g, 'fall'); }
    }
  } else if (g.phase === 'fall') {
    g.fallT = g.pt;
    if (g.pt >= TOUR.fall) {
      g.cave = g.low; g.line = null; g.lines = []; Object.assign(w, { x: NODES.S[0], z: NODES.S[1] - 1, vx: 0, vz: 0, heading: 0, down: g.saved ? 0.4 : 1.6 }); w.y = g.low.floor(w.x, w.z);
      Object.assign(g.guide, { x: PILE.x, z: PILE.z + 0.4, y: g.low.floor(PILE.x, PILE.z), heading: Math.PI, speed: 0 });
      go(g, 'search');
    }
  } else if (g.phase === 'search') {
    g.water = Math.min(0.75, -0.35 + g.pt * 0.011);
    const way = wayToJoeri(w.x, w.z);
    g.way = way; g.knockT -= dt; g.loud = clamp(1 - way.d / 130, 0.08, 1);
    if (pressed && g.knockT <= 0) { g.knockT = TOUR.knock; g.pings++; g.answerT = TOUR.answer; g.askT = TOUR.ownKnock; say(g, 'knock', { x: w.x, z: w.z }); }
    if (g.answerT > 0 && (g.answerT -= dt) <= 0) say(g, 'reply', { loud: g.loud, nearer: g.lastD === undefined ? 0 : Math.sign(Math.round((g.lastD - way.d) / 3)), own: false }), g.lastD = way.d;
    if ((g.askT -= dt) <= 0) { g.askT = TOUR.ownKnock; say(g, 'reply', { loud: g.loud, nearer: 0, own: true }); }
    for (const f of g.finds) if (!f.got && Math.hypot(f.x - w.x, f.z - w.z) < 1.8) { f.got = true; say(g, 'find', { n: pay(g, TOUR.find) }); }
    if (Math.hypot(w.x - PILE.x, w.z - PILE.z) < 4.2) { g.searchT = g.pt; say(g, 'found', { n: pay(g, bonus(TOUR.search, g.pt)) }); speak(g, [['Here! Under the stones! Quick, the water!', 'Hier! Unter den Steinen! Schnell, das Wasser!']]); go(g, 'free'); }
    talk(g, dt, false);
  } else if (g.phase === 'free') {
    g.water = Math.min(1.05, g.water + dt * 0.012);
    talk(g, dt, false);
    const c = g.creak, near = Math.hypot(w.x - PILE.x, w.z - PILE.z) < 3.1;
    g.at = near ? 'rock' : null;
    c.t -= dt;
    if (c.t <= 0) { if (c.mode === 'calm') { c.mode = 'warn'; c.t = TOUR.creak; say(g, 'creak'); } else if (c.mode === 'warn') { c.mode = 'bad'; c.t = TOUR.bad; c.held = 0; } else { c.mode = 'calm'; c.t = lerp(...TOUR.calm, g.rnd()); } }
    g.pulling = near && act && !g.lock;
    if (!act) g.lock = false;
    if (g.pulling) {
      w.heading = Math.atan2(PILE.x - w.x, PILE.z - w.z);
      if (c.mode === 'bad' && (c.held = (c.held || 0) + dt) > TOUR.grace) { g.slips++; g.lock = true; g.pulling = false; g.rocks[g.rock] *= 0.3; c.mode = 'calm'; c.t = 1.2; say(g, 'slip', { n: pay(g, TOUR.slip) }); } else {
        g.rocks[g.rock] = Math.min(1, g.rocks[g.rock] + TOUR.pull * dt);
        if (g.rocks[g.rock] >= 1) { say(g, 'off', { i: g.rock }); g.rock++; g.lock = true; g.pulling = false; }
      }
    }
    if (g.rock > 3) {
      g.freeT = g.pt; say(g, 'freed', { n: pay(g, Math.max(60, bonus(TOUR.free, g.pt))) }); g.pulling = false; g.at = null;
      speak(g, [['I owe you one! Out, there is a gate ahead!', 'Das vergesse ich dir nie! Hinaus, da vorn ist ein Tor!']]);
      g.flood = -TOUR.flood.lag; go(g, 'escape');
    }
  } else if (g.phase === 'escape') {
    const F = TOUR.flood, L = ESCAPE.length;
    talk(g, dt, false);
    g.escS = wayOn(ESCAPE, w.x, w.z).s;
    // the gate: nobody passes until it is cranked open
    if (!g.gateOpen && g.escS > GATE_S - 1) { const p = wayAt(ESCAPE, GATE_S - 1); if (g.escS > GATE_S - 0.9) { w.x = p.x; w.z = p.z; } }
    g.at = !g.gateOpen && g.escS > GATE_S - 3.4 ? 'gate' : null;
    g.cranking = !!g.at && act;
    if (g.cranking) { g.gate = Math.min(1, g.gate + dt / TOUR.crank); if (g.gate >= 1) { g.gateOpen = true; g.cranking = false; g.at = null; say(g, 'gate'); } }
    g.flood = Math.max(g.flood, g.escS - 26) + F.speed * dt * (g.pt < 1 ? 0 : 1);
    g.water = Math.min(1.05, g.water + dt * 0.01);
    if (g.flood > g.escS - 0.6) { say(g, 'swept', { n: pay(g, TOUR.swept) }); g.hits++; const s = Math.min(g.gateOpen ? L : GATE_S - 1.2, g.escS + 3), p = wayAt(ESCAPE, s); w.x = p.x; w.z = p.z; w.down = 0.7; g.flood = g.escS - F.back; }
    if (g.pt > g.nextRock) { g.nextRock = g.pt + 0.9 + g.rnd() * 0.7; const s = g.escS + 5.4, p = wayAt(ESCAPE, s), k = (g.rnd() - 0.5) * 2.6; if (s < L - 6 && (g.gateOpen || s < GATE_S - 4)) g.fall.add(p.x - p.tz * k, p.z + p.tx * k, 0.9, 1.15); }
    for (const s of g.fall.step(dt, w)) { say(g, 'stone', { x: s.x, z: s.z, r: s.r, hit: s.hit }); if (s.hit && !w.down) { w.down = 0.8; g.hits++; say(g, 'hit', { n: pay(g, TOUR.hit) }); } }
    // Jöri with his lantern a little ahead on the left, where he does not stand in the picture
    const G = g.guide, to = Math.min(L - 1, g.escS + 2.4, g.gateOpen ? L : GATE_S - 1.6), q = wayAt(ESCAPE, to), tx = q.x + q.tz * 1.25, tz = q.z - q.tx * 1.25, gx = tx - G.x, gz = tz - G.z, gd = Math.hypot(gx, gz), v = Math.min(gd * 0.25, 7.5 * dt);
    if (gd > 0.12) { G.x += (gx / gd) * v; G.z += (gz / gd) * v; G.heading = Math.atan2(gx, gz); }
    G.speed = v / Math.max(dt, 1e-4); G.y = g.low.floor(G.x, G.z);
    if (g.escS > L - 2.5) { g.escT = g.pt; say(g, 'out', { n: pay(g, bonus(TOUR.escape, g.pt)) }); go(g, 'done'); }
  }
  return g;
}

/** Where to now: { x, z, kind } or null (the marker, the bots); in the dark there is none */
export function tourGoal(g) {
  if (g.phase === 'walk') { const L = WALK_LINES[g.stage]; if (L?.blows && g.saying && !g.line && g.blows < TOUR.blows) return { x: PLACES.vein[0] + 1.6, z: PLACES.vein[1] - 0.4, kind: 'vein' }; return g.stage >= 5 ? { x: BRIDGE.x, z: BRIDGE.to, kind: 'bridge' } : { x: g.guide.x, z: g.guide.z, kind: 'guide' }; }
  if (g.phase === 'bridge') return { x: BRIDGE.x, z: BRIDGE.to + 1, kind: 'bridge' };
  if (g.phase === 'free') return { x: PILE.x, z: PILE.z, kind: 'pile' };
  if (g.phase === 'escape') { const p = wayAt(ESCAPE, g.gateOpen ? ESCAPE.length : GATE_S); return { x: p.x, z: p.z, kind: g.gateOpen ? 'out' : 'gate' }; }
  return null;
}

/** A visitor: `skill` 0 .. 1 */
export function tourBot(skill = 1, seed = 1) {
  const rnd = mineRandom(seed * 13 + 5);
  let wait = 0, target = null, quizT = 0, react = 0, act = false, grabAt = 0;
  const toward = (g, id) => wishTo(g.w, NODES[id][0], NODES[id][1], 1);
  return (g, dt) => {
    const w = g.w, slow = 0.72 + 0.28 * skill, out = (q, a = false) => ({ x: q.x * slow, z: q.z * slow, act: a }), none = { x: 0, z: 0 };
    if (g.phase === 'walk') {
      if (g.quiz) { if ((quizT += dt) > 2 + 2 * (1 - skill)) { quizT = 0; answerTour(g, rnd() < 0.34 + 0.62 * skill ? QUIZ[g.quiz].right : (QUIZ[g.quiz].right + 1) % 3); } return out(none); }
      const G = tourGoal(g);
      if (g.striking) { act = !act; return out(none, act); }
      const s = wayOn(UP_WAY, w.x, w.z).s;
      if (G.kind === 'guide' && s > g.guide.s - 2.2) return out(none);
      const p = G.kind === 'vein' ? G : wayAt(UP_WAY, Math.min(s + 2, UP_WAY.length));
      return out(wishTo(w, p.x, p.z, 0.4));
    }
    if (g.phase === 'bridge') { if (g.grab !== null) { grabAt ||= 0.25 + (1 - skill) * (0.3 + rnd()); return out(none, g.grab > grabAt); } return out(wishTo(w, BRIDGE.x, BRIDGE.to + 2)); }
    if (g.phase === 'search') {
      if ((wait -= dt) > 0) return out(none);
      if (g.knockT < -2.5) { wait = 0.7 + (1 - skill); return out(none, true); }
      if (!target || Math.hypot(w.x - NODES[target][0], w.z - NODES[target][1]) < 1.6) {
        const at = target || 'S', next = LINKS.filter((l) => l.includes(at)).map(([a, b]) => (a === at ? b : a)), good = next.reduce((a, b) => (FAR[a] < FAR[b] ? a : b));
        const dead = next.filter((n) => DEAD.includes(n) && !g.finds.find((f) => f.id === n).got);
        target = dead.length && rnd() > 0.2 + 0.75 * skill ? dead[0] : rnd() < 0.55 + 0.45 * skill ? good : next[Math.floor(rnd() * next.length)];
        wait = (1 - skill) * rnd() * 2;
      }
      return out(target === 'J' ? wishTo(w, PILE.x, PILE.z - 1.6) : toward(g, target));
    }
    if (g.phase === 'free') {
      if (g.at !== 'rock') return out(wishTo(w, PILE.x, PILE.z));
      const bad = g.creak.mode !== 'calm';
      react = bad ? react + dt : 0;
      return out(none, !(bad && react > 0.12 + (1 - skill) * 0.9) && !g.lock);
    }
    if (g.phase === 'escape') {
      if (g.at === 'gate') return out(none, true);
      const p = wayAt(ESCAPE, g.escS + 2.2);
      let q = wishTo(w, p.x, p.z, 0.1);
      if (rnd() < 0.2 + 0.8 * skill) q = g.fall.dodge(w, q, skill);
      return out(q);
    }
    return out(none);
  };
}
export function playTour(skill, seed = 1, { dt = 1 / 30, most = 900, bot = tourBot(skill, seed), on = null } = {}) {
  const g = createTour(seed);
  while (g.phase !== 'done' && g.t < most) { stepTour(g, bot(g, dt), dt); on?.(g); g.events.length = 0; }
  return g;
}
