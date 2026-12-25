import { msg } from './messages.js';
import { clamp, dist2d, driveLine, driveObjective, driveOf, driveState, pct, share } from './missions-data-blaulicht.js';

// js/missions-data-triage.js
// The tipped sleigh in the Dischma (js/missions-data.js spreads TRIAGE_MISSIONS into MISSIONS; js/missions-triage.js is the
// runtime: the meadow in the snow, the people, the cards). No three.js and no DOM in here: tests/missions-triage.test.mjs plays it.
//
//   ambulanz-triage   A winter's noon: snow has slid off a barn's roof, the horses have shied, and a sleigh with eight
//                     aboard has tipped over on the meadow by the Dischmastrasse. The ambulance is the first one there, and
//                     help for everybody at once there is not. So: go to each, look (E held: does he walk, how does he
//                     breathe, the pulse, does he answer), and give the tag: red, yellow, green. The loud ones are not the
//                     worst off. Somebody who walked about a minute ago can sink down. One is missing: tracks lead away
//                     through the snow. Then treat, and say who goes first when the next ambulances come.
//
// The steps are those of the field triage as the rescue services teach it (mSTaRT, shortened): walks: green; breath over
// 30, no pulse at the wrist, no answer: red; the others yellow. The accident is made up; the meadow, the barn and
// the road are there.

// --- The places --------------------------------------------------------------------------------------------------------------------
export const ROUTE_PTS = [
  1904.1, -171.4, 1912.2, -173.9, 1918.7, -174.4, 1934.3, -171.1, 1981.9, -150, 2029.1, -133, 2041.1, -127.1, 2051.7, -120.7, 2089.4, -90.2, 2150.8, -52.9, 2228.1, 3, 2275.9, 28.7,
  2285, 35.7, 2344, 90, 2354, 96.8, 2372.4, 104.3, 2388.1, 114.2, 2414.6, 140.9, 2457.2, 180, 2468.8, 194.2, 2483.9, 219.8, 2499, 256, 2507, 269.4, 2601.6, 395.4, 2619.5, 419
];
export const START = { x: 1912.3, z: -172.3, heading: 1.62 }; // (in the right-hand lane)
export const STOP = { x: 2619, z: 418.5, r: 8 };
export const CLOSED = { x: 2624, z: 426, near: 30, far: 52, cones: [{ x: 2597, z: 389, a: -0.64 }, { x: 2654, z: 466, a: -0.64 }] };
/** The sleigh on its side, the horses held a little way off, the middle of the meadow */
export const SLEIGH = { x: 2611, z: 440, yaw: 0.55 };
export const HORSES = { x: 2596, z: 452, yaw: 2.4 };
export const FIELD = { x0: 2574, x1: 2672, z0: 366, z1: 478 };
/** Where the next ambulances stop, one behind the other */
export const BAYS = [{ x: 2633, z: 437.5 }, { x: 2641, z: 448 }];
/** The barn past the road's bend, the boy behind it */
export const BARN = [2616.5, 396.5]; // (its middle: no place of the mission's, so no { x, z })

// --- The people ------------------------------------------------------------------------------------------------------------------------
// walks, breath a minute, pulse (0 not to be felt, 1 weak, 2 strong), answers; what helps; how fast it gets worse (of 100 a second)
export const TAGS = ['red', 'yellow', 'green'];
export const PATIENTS = [
  { id: 'leg', x: 2614.4, z: 436.2, yaw: 2.6, pose: 'sit', walks: false, breath: 22, pulse: 2, answers: true, loud: true, need: 'bandage', fall: 0.24 },
  { id: 'coachman', x: 2609.2, z: 443.4, yaw: 0.4, pose: 'lean', walks: false, breath: 36, pulse: 2, answers: true, need: 'upright', fall: 0.62 },
  { id: 'quiet', x: 2603.6, z: 437.6, yaw: 1.2, pose: 'lie', walks: false, breath: 12, pulse: 2, answers: false, need: 'airway', fall: 0.78 },
  { id: 'arm', x: 2618.5, z: 444.5, yaw: 3.6, pose: 'stand', walks: true, breath: 24, pulse: 2, answers: true, need: 'sling', fall: 0.05 },
  { id: 'pale', x: 2606.4, z: 449.0, yaw: 2.9, pose: 'sit', walks: false, breath: 26, pulse: 0, answers: true, need: 'bandage', fall: 0.7 },
  { id: 'hip', x: 2616.6, z: 450.0, yaw: 3.4, pose: 'sit', walks: false, breath: 20, pulse: 2, answers: true, need: 'blanket', fall: 0.26 },
  { id: 'film', x: 2623.5, z: 439.5, yaw: 4.2, pose: 'stand', walks: true, breath: 18, pulse: 2, answers: true, need: 'airway', fall: 0.05, sinks: 62 },
  { id: 'boy', x: 2605.4, z: 387.6, yaw: 1.0, pose: 'sit', walks: true, breath: 26, pulse: 2, answers: true, need: 'blanket', fall: 0.3, lost: true }
];
export const RULES = {
  near: 1.9, rows: [0.55, 1.35, 2.1, 2.7], // m; s of looking until each line stands on the card: walks, breath, pulse, answers
  treat: 1.9, load: 1.1, calls: 5, // s; the number of tags after which somebody asks for the eighth
  cars: [58, 98, 140], seats: 2, away: 9, // s after which the next ones come; how many each takes; s until it drives off
  cold: 0.08, eased: 0.22, // what the cold takes besides; how much of the fall is left once treated
  follow: 3.1
};
export const POINTS = { drive: 250, driveFast: 72, driveSlow: 180, crash: 30, tag: 90, most: 3, wrong: 60, treat: 50, found: 250, sunk: 100, first: 90, state: 1.6, time: 400, timeFast: 150, timeSlow: 330 };

/** The tag the steps lead to */
export const tagOf = (p) => (p.walks ? 'green' : p.breath > 30 || p.breath === 0 || !p.pulse || !p.answers ? 'red' : 'yellow');
/** Why it is red */
export const whyOf = (p) => (p.walks ? 'Walks by himself: green' : p.breath > 30 ? 'Breathes far too fast: red' : !p.pulse ? 'No pulse at the wrist: red' : !p.answers ? 'Does not answer: red' : 'Lies, but breath, pulse and answer are good: yellow');

export function createField() {
  return {
    started: false, done: false, t: 0, x: 0, z: 0, look: null, lookT: 0, hold: 0, holdAt: null,
    people: PATIENTS.map((p) => ({ ...p, state: p.lost ? 88 : 100, tag: null, treated: false, seen: 0, aboard: false, found: !p.lost, at: { x: p.x, z: p.z }, sunk: false })),
    streak: 0, score: 0, tagged: 0, wrong: 0, asked: false, cars: RULES.cars.map((at, i) => ({ at, bay: i % BAYS.length, here: false, left: false, load: [], t: 0 })), red: 0, order: [], events: []
  };
}
export function arrive(g) { g.started = true; g.events.length = 0; }
export const car = (g) => g.cars.find((c) => c.here && !c.left) || null;
export const waiting = (g) => g.people.filter((p) => p.tag && p.tag !== 'green' && !p.aboard);
const toGo = (g) => g.people.filter((p) => !p.aboard && (p.tag ? p.tag !== 'green' : true));

/** Whom the player stands by: { p, does: 'look' | 'tag' | 'treat' | 'load' | null } */
export function besides(g, R = RULES) {
  let best = null, d = R.near;
  for (const p of g.people) { if (p.aboard) continue; const q = dist2d(g, p.at); if (q < d) { d = q; best = p; } }
  if (!best) return { p: null, does: null };
  const c = car(g);
  if (!best.tag) return { p: best, does: 'look' };
  if (c && best.tag !== 'green' && c.load.length < R.seats) return { p: best, does: 'load' };
  if (!best.treated) return { p: best, does: 'treat' };
  return { p: best, does: null };
}
/** How many lines of the card stand there */
export const linesOf = (p, R = RULES) => (p.walks && p.seen >= R.rows[0] ? 1 : R.rows.filter((s) => p.seen >= s).length);

/** One step. `input`: { x, z (where the player stands), hold (Space), tag ('red' | 'yellow' | 'green', just now) } */
export function stepField(g, dt, input, R = RULES, P = POINTS) {
  if (!g.started || g.done) return;
  const ev = (kind, o = {}) => g.events.push({ kind, ...o });
  g.t += dt; g.x = input.x; g.z = input.z;
  for (const p of g.people) {
    if (p.aboard) continue;
    p.state = Math.max(0, p.state - (p.fall * (p.treated ? R.eased : 1) + (p.treated ? 0 : R.cold)) * dt);
    if (p.state <= 0 && !p.low) { p.low = true; ev('low', { id: p.id }); }
    // one who walked about sinks down
    if (p.sinks && !p.sunk && g.t > p.sinks && g.people.filter((q) => q.tag).length >= 3) { Object.assign(p, { sunk: true, walks: false, answers: false, breath: 10, fall: 0.8, tag: null, seen: 0, treated: false, pose: 'lie' }); ev('sinks', { id: p.id }); }
  }
  const B = besides(g, R), p = B.p;
  g.beside = B;
  // looking: line by line onto the card
  if (B.does === 'look') {
    if (input.hold) { const n = linesOf(p, R); p.seen += dt; if (linesOf(p, R) > n) ev('line', { id: p.id, n: n + 1 }); }
    if (input.tag && p.seen > R.rows[0] * 0.6) tag(g, p, input.tag, ev, P);
  }
  // hands on, or onto the stretcher: held
  const does = B.does === 'treat' || B.does === 'load' ? `${B.does}${p.id}` : null;
  if (does !== g.holdAt) { g.holdAt = does; g.hold = 0; g.held = false; }
  if (!input.hold) g.held = false;
  if (does && input.hold && !g.held) {
    g.hold += dt / (B.does === 'load' ? R.load : R.treat);
    if (g.hold >= 1) { g.hold = 0; g.held = true; if (B.does === 'treat') { p.treated = true; g.score += P.treat; ev('treated', { id: p.id, need: p.need }); } else load(g, p, ev, R, P); }
  } else g.hold = Math.max(0, g.hold - dt * 2);
  // the eighth
  if (!g.asked && g.tagged >= R.calls) { g.asked = true; ev('asked'); }
  const boy = g.people.find((q) => q.lost);
  if (!boy.found && dist2d(g, boy.at) < 6) { boy.found = true; g.score += P.found; ev('found'); }
  if (boy.found && boy.tag && !boy.aboard) { const d = dist2d(g, boy.at), home = Math.hypot(boy.at.x - SLEIGH.x, boy.at.z - SLEIGH.z) < 13; boy.v = 0; if (!home && d > 1.7) { const v = Math.min(R.follow, (d - 1.5) * 2.2); boy.at.x += ((g.x - boy.at.x) / d) * v * dt; boy.at.z += ((g.z - boy.at.z) / d) * v * dt; boy.v = v; } if (home && !boy.home) { boy.home = true; ev('home'); } }
  // the ambulances
  for (const c of g.cars) {
    if (c.left) continue;
    if (!c.here) { if (g.t >= c.at && !g.cars.some((o) => o !== c && o.here && !o.left)) { c.here = true; ev('car', { bay: c.bay }); } continue; }
    if (c.load.length >= R.seats || (c.load.length && !toGo(g).length)) { if ((c.t += dt) > 1.2) { c.left = true; c.leftT = g.t; ev('off', { bay: c.bay }); } }
  }
  if (g.people.every((q) => q.found && q.tag) && !waiting(g).length && g.people.find((q) => q.lost).home) { g.done = true; ev('done'); }
}
function tag(g, p, colour, ev, P) {
  const right = tagOf(p), ok = colour === right, again = p.sunk && !p.retagged;
  p.tag = right; g.tagged = g.people.filter((q) => q.tag).length;
  if (ok) { g.streak++; const n = P.tag * Math.min(P.most, 1 + Math.floor((g.streak - 1) / 2)) + (again ? P.sunk : 0); g.score += n; ev('tag', { id: p.id, colour, n }); } else { g.streak = 0; g.wrong++; g.score -= P.wrong; ev('wrong', { id: p.id, colour: right, why: whyOf(p) }); }
  if (again) p.retagged = true;
}
function load(g, p, ev, R, P) {
  const c = car(g), worst = waiting(g).some((q) => q !== p && q.tag === 'red') && p.tag !== 'red';
  p.aboard = true; p.bay = c.bay; c.load.push(p.id); g.order.push(p.tag);
  const n = worst ? 0 : P.first;
  g.score += n + p.state * P.state;
  ev('loaded', { id: p.id, bay: c.bay, n: Math.round(n + p.state * P.state), worst });
}
export const multOf = (g, P = POINTS) => Math.min(P.most, 1 + Math.floor(g.streak / 2));
export const fieldPoints = (g, P = POINTS) => Math.round(g.score + (g.done ? P.time * share(g.t, P.timeFast, P.timeSlow) + g.people.filter((p) => p.tag === 'green').reduce((n, p) => n + p.state * 0.5, 0) : 0));

// Where one may walk: not through the sleigh, not out of the field
export function keepOut(x, z, r = 0.45) {
  const p = { x: clamp(x, FIELD.x0, FIELD.x1), z: clamp(z, FIELD.z0, FIELD.z1) }, s = Math.sin(SLEIGH.yaw), c = Math.cos(SLEIGH.yaw), dx = p.x - SLEIGH.x, dz = p.z - SLEIGH.z, u = dx * s + dz * c, v = dx * c - dz * s, hu = 1.9 + r, hv = 0.85 + r;
  if (Math.abs(u) < hu && Math.abs(v) < hv) { if (hu - Math.abs(u) < hv - Math.abs(v)) { const k = (Math.sign(u) || 1) * hu - u; p.x += s * k; p.z += c * k; } else { const k = (Math.sign(v) || 1) * hv - v; p.x += c * k; p.z -= s * k; } }
  return p;
}

// --- The mission --------------------------------------------------------------------------------------------------------------------
const LIMIT = 13 * 60000;
const DRIVE = driveOf(ROUTE_PTS, STOP, POINTS);
export const ROUTE = DRIVE.route, ROUTE_LENGTH = DRIVE.length;
export const triageScore = (st) => Math.max(0, DRIVE.score(st) + fieldPoints(st.game));
const late = (ctx) => (ctx.t > LIMIT ? 'Too late: the on-call doctor has taken over.' : null);
const NEEDS = { bandage: () => msg('Hold Space: pressure bandage', 'Leertaste halten: Druckverband'), upright: () => msg('Hold Space: sit him up, open the jacket', 'Leertaste halten: Aufsetzen, Jacke öffnen'), airway: () => msg('Hold Space: free the airway, onto the side', 'Leertaste halten: Atemweg frei machen, auf die Seite drehen'), sling: () => msg('Hold Space: put the arm in a sling', 'Leertaste halten: Arm in die Schlinge'), blanket: () => msg('Hold Space: wrap up in a blanket', 'Leertaste halten: In die Decke packen') };
export function triageHint(g) {
  const B = g.beside;
  if (!B) return null;
  if (B.does === 'look') return linesOf(B.p) ? msg('Give the colour, or look on (Space)', 'Farbe vergeben oder weiter untersuchen (Leertaste)') : msg('Hold Space: look at how he is', 'Leertaste halten: Schau, wie es ihm geht');
  if (B.does === 'load') return msg('Hold Space: this one goes first', 'Leertaste halten: Diese Person fährt zuerst');
  if (B.does === 'treat') return NEEDS[B.p.need]();
  if (g.people.some((p) => p.sunk && !p.tag)) return 'One has sunk down: look at him again';
  if (car(g) && waiting(g).length) return 'The ambulance waits: who goes first?';
  const boy = g.people.find((p) => p.lost);
  if (g.asked && !boy.found) return 'One is missing: follow the tracks in the snow';
  if (boy.found && !boy.tag) return null;
  if (boy.tag && !boy.home) return 'Lead the boy back to the others';
  if (g.t < 8) return 'Go from one to the next: first look, then the tag';
  const open = g.people.filter((p) => p.found && !p.tag).length;
  if (open) return null;
  return waiting(g).some((p) => !p.treated) ? 'Everybody has a tag: treat the red ones first' : null;
}
const TRIAGE_MISSION = {
  id: 'ambulanz-triage',
  title: 'Ambulance: the tipped sleigh in the Dischma',
  get intro() { return msg('A winter\'s noon in the Dischma: snow has slid off a roof, the horses have shied, and a sleigh with eight aboard has tipped over on the meadow by the road. You are the first ambulance there (blue light and siren: K), and you cannot help everybody at once. Go to each and look closely (hold Space): walks he, how does he breathe, is there a pulse, does he answer? Then give the tag: 1 red, 2 yellow, 3 green. Walks: green. Over 30 breaths a minute, no pulse at the wrist or no answer: red. The rest: yellow. The loud ones are not the worst off, and one of the eight is missing. Then treat them, and say who goes first when the next ambulances come.', 'Wintermittag in der Dischma: Schnee ist von einem Dach gerutscht, die Pferde sind durchgegangen, und ein Schlitten mit acht Leuten ist auf der Wiese neben der Strasse umgekippt. Du bist mit der ersten Ambulanz da (Blaulicht und Horn: K) und kannst nicht allen gleichzeitig helfen. Geh zu jedem hin und schau genau (Leertaste halten): Kann er gehen, wie atmet er, hat er Puls, gibt er Antwort? Dann vergib die Karte: 1 Rot, 2 Gelb, 3 Grün. Wer geht: Grün. Über 30 Atemzüge pro Minute, kein Puls am Handgelenk oder keine Antwort: Rot. Alle anderen: Gelb. Die Lauten sind nicht am schlimmsten dran, und eins der acht fehlt. Dann versorgst du sie und sagst, wer zuerst fährt, wenn die nächsten Ambulanzen kommen.'); },
  mode: 'car',
  season: 'winter',
  time: 'midday',
  features: ['workVehicle', 'triage'],
  props: [],
  vehicle: 'ambulance',
  colour: '#d9721c',
  icon: 'tags',
  scoreMode: true,
  scoreUnit: 'pts',
  medals: { gold: 3950, silver: 2900, bronze: 1500 },
  timeLimitMs: LIMIT,
  finish: 'All eight are in good hands, and the boy has his blue cap back. The horses get a carrot each: it was not their fault.',
  start: { x: START.x, z: START.z, heading: START.heading },
  createState() { return { ...driveState(), game: createField() }; },
  score: triageScore,
  objectives: [
    driveObjective(DRIVE, { title: 'Drive into the Dischma', far: (d) => msg('{d} to the tipped sleigh', '{d} bis zum umgekippten Schlitten', { d }), stop: 'Stop beside the meadow', late }),
    {
      id: 'tags',
      title: 'A tag for each of the eight',
      allowModes: ['person'],
      check(ctx, state) {
        const g = state.game, fail = late(ctx);
        return { done: !fail && g.people.every((p) => p.tag), fail, progress: g.tagged / PATIENTS.length, text: msg('{n} of {m} have a tag', '{n} von {m} haben eine Karte', { n: g.tagged, m: PATIENTS.length }), target: null, hint: g.started ? triageHint(g) : null };
      }
    },
    {
      id: 'load',
      title: 'Who goes first',
      allowModes: ['person'],
      check(ctx, state) {
        const g = state.game, fail = late(ctx), n = waiting(g).length;
        return { done: !fail && g.done, fail, progress: null, text: car(g) ? msg('{n} still wait for an ambulance', '{n} warten noch auf eine Ambulanz', { n }) : n ? 'The next ambulance is on its way' : 'Everybody is looked after', target: null, hint: triageHint(g) };
      }
    }
  ],
  summary(state) {
    const g = state.game, lying = g.people.filter((p) => p.tag !== 'green');
    return [
      driveLine(state),
      msg('{r} of {a} tags right at once, the missing boy found', '{r} von {a} Karten auf Anhieb richtig, den vermissten Buben gefunden', { r: g.tagged + (g.people.some((p) => p.retagged) ? 1 : 0) - g.wrong, a: g.tagged + (g.people.some((p) => p.retagged) ? 1 : 0) }),
      msg('The badly hurt in the ambulance at {s} on average, after {t} s', 'Die Schwerverletzten im Schnitt mit {s} in der Ambulanz, nach {t} s', { s: pct(lying.reduce((n, p) => n + p.state, 0) / Math.max(1, lying.length)), t: Math.round(g.t) })
    ];
  }
};
export { TRIAGE_MISSION };
export const TRIAGE_MISSIONS = [TRIAGE_MISSION];
