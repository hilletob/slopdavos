import { msg } from './messages.js';

// js/missions-data-schwinget.js
// The Sertig Schwinget from inside the breeches: the rules, three.js-free (js/missions-schwinget.js is the runtime,
// tests/missions-schwinget.test.mjs wrestles them with bots). Six bouts, as the feast has them, the sixth the Schlussgang
// for whoever is among the two best after five. A bout:
//
//   the hand    a handshake, then the hold on the breeches: the better the moment, the firmer it is
//   standing    the other one gives himself away with his body: upright, pushing, sitting back, the right leg ahead. For each
//               there is one swing; the right one in time costs him his stand, on the last of it he flies. A wrong one costs
//               one's own stand and strength. When he coils to swing himself: brace, or in the last moment the counter.
//   the ground  thrown, but not on the back: the Bur. Press while he gathers breath, not against his bridge
//
// The marks are the federation's: 10.00 for a flat throw, 9.75 for any other win, a draw 9.00 or 8.75, a loss 8.75 or 8.50,
// and 8.25 for whoever does nothing. The points: the marks' sum × 100 and what the feast likes besides. Everybody is made up.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const START = { x: 1828.2, z: 8432.1 };

/** The swings: the key, the stance each is for */
export const SWING = {
  kurz: { key: 'up', on: 'high', name: msg('Kurz', 'Kurz') }, huefter: { key: 'down', on: 'push', name: msg('Hüfter', 'Hüfter') },
  uebersprung: { key: 'right', on: 'back', name: msg('Übersprung', 'Übersprung') }, brienzer: { key: 'left', on: 'step', name: msg('Brienzer', 'Brienzer') }
};
export const BY_KEY = Object.fromEntries(Object.entries(SWING).map(([id, s]) => [s.key, id]));
export const FOR_STANCE = Object.fromEntries(Object.entries(SWING).map(([id, s]) => [s.on, id]));

/**
 * Those one meets. open: how often each stance; attack: how often he swings himself; tell: s from the first sign until he
 * swings; window: s a stance stays; tough: his stand; might: what his swings do; feint: how often a stance is a lie
 */
export const FOES = [
  { id: 'flurin', name: 'Flurin Zaunpfahl', club: 'SK Hinderem Mond', open: { high: 6, step: 2, push: 1 }, attack: 0.2, tell: 1.05, window: 1.7, tough: 153, might: 30, feint: 0, bur: 0.7,
    line: msg('Stands as straight as his name says.', 'Steht so gerade, wie er heisst.') },
  { id: 'hitsch', name: 'Hitsch Heustock', club: 'SK Obenabe', open: { push: 6, high: 2, back: 1 }, attack: 0.3, tell: 0.95, window: 1.5, tough: 174, might: 34, feint: 0, bur: 0.85,
    line: msg('Pushes everything he meets. Hay, cows, you.', 'Schiebt alles vor sich her. Heu, Kühe, dich.') },
  { id: 'luzi', name: 'Luzi Latschenkiefer', club: 'SK Sagmähl', open: { back: 6, step: 2, high: 1 }, attack: 0.32, tell: 0.88, window: 1.3, tough: 195, might: 36, feint: 0.06, bur: 0.9,
    line: msg('Sits back and waits. His wife knows it too.', 'Sitzt nach hinten und wartet. Daheim auch.') },
  { id: 'koebi', name: 'Köbi Kuhglocke', club: 'SK Chrüz und Quer', open: { step: 5, back: 2, push: 2, high: 1 }, attack: 0.38, tell: 0.8, window: 1.2, tough: 205, might: 38, feint: 0.24, bur: 1,
    line: msg('Shows you one thing and does another.', 'Zeigt dir das eine und macht das andere.') },
  { id: 'gieri', name: 'Gieri Granit', club: 'SK Usem Stand', open: { push: 3, back: 3, high: 2, step: 2 }, attack: 0.42, tell: 0.86, window: 1.15, tough: 265, might: 46, feint: 0.08, bur: 1.3,
    line: msg('130 kilos, 20 of them breakfast.', '130 Kilo, davon 20 Zmorge.') },
  { id: 'res', name: 'Res Donnerbalken', club: 'SK Hinderem Mond', open: { high: 2, push: 2, back: 2, step: 2 }, attack: 0.46, tell: 0.7, window: 1.0, tough: 260, might: 44, feint: 0.16, bur: 1.2,
    line: msg('Has won here five times. The bull knows him by name.', 'Hat hier fünfmal gewonnen. Der Muni kennt ihn beim Namen.') }
];
/** For whoever is not among the two best: a sixth bout without a crown */
export const LAST = { id: 'beni', name: 'Beni Güllenrohr', club: 'SK Usem Stand', open: { high: 2, push: 3, back: 2, step: 2 }, attack: 0.36, tell: 0.85, window: 1.25, tough: 208, might: 36, feint: 0.1, bur: 1,
  line: msg('You smell him before you see him.', 'Man riecht ihn, bevor man ihn sieht.') };
/** The sums of the other two at the top after 1 … 5 bouts */
const RIVALS = [[9.75, 19.5, 29.25, 38.75, 48.25], [10, 18.75, 28.25, 38, 47]];

export const BOUT = 46, FINAL = 62; // s; the judges' clock shows them as five and as ten minutes
export const POINTS = { mark: 100, flat: 40, kind: 40, counter: 25, quick: 30, hand: 10, wipe: 15, grip: 10, crown: 150 };
const COST = 18, MIN_READ = 0.1;

const mulberry = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pickFrom = (weights, r) => { const list = Object.entries(weights); let at = r * list.reduce((s, [, w]) => s + w, 0); for (const [id, w] of list) if ((at -= w) <= 0) return id; return list[0][0]; };

export function createSchwinget(seed = 1) {
  const g = {
    rand: mulberry(seed * 7919 + 17), t: 0, bout: -1, phase: 'walk', left: 0, foe: FOES[0], events: [], marks: [], bonus: 0, done: false, final: false, champion: false,
    me: { stand: 100, power: 100 }, him: { stand: 100, power: 100 }, act: null, clock: 0, long: BOUT, grip: 0.7, tried: [], used: new Set(), swings: 0, flats: 0, counters: 0, blocks: 0, shaken: 0, wiped: 0,
    u: 0, breath: 0, side: 1, result: null, warned: false
  };
  nextBout(g);
  return g;
}
const say = (g, type, o = {}) => g.events.push({ type, ...o });
const go = (g, phase, left) => { g.phase = phase; g.left = left; g.wait = 0; };
export const sumOf = (g) => g.marks.reduce((s, m) => s + m.mark, 0);

function nextBout(g) {
  g.bout++;
  if (g.bout >= 6) { go(g, 'end', g.champion ? 6 : 1.5); say(g, 'end'); return; } // (the winner is carried round the ring first)
  if (g.bout === 5) { g.final = sumOf(g) >= Math.min(RIVALS[0][4], RIVALS[1][4]); g.foe = g.final ? FOES[5] : LAST; } else g.foe = FOES[g.bout];
  Object.assign(g, { clock: 0, long: g.final ? FINAL : BOUT, act: null, tried: [], swings: 0, result: null, warned: false, waited: 0, breathe: 0 });
  Object.assign(g.me, { stand: 100, power: 100 }); Object.assign(g.him, { stand: g.foe.tough, power: 100 });
  go(g, 'walk', g.bout ? 4.2 : 3.2);
  say(g, 'bout', { n: g.bout + 1, foe: g.foe, final: g.final });
}

function finish(g, kind, o = {}) {
  // kind: 'flat' | 'win' | 'draw' | 'loss'
  const lively = g.swings >= 2, quick = g.clock < 18;
  const mark = kind === 'flat' ? 10 : kind === 'win' ? 9.75 : kind === 'draw' ? (!g.swings ? 8.25 : g.him.stand < g.foe.tough * 0.55 && lively ? 9 : 8.75) : !g.swings ? 8.25 : g.clock > 20 && lively ? 8.75 : 8.5;
  let bonus = 0;
  if (kind === 'flat') { g.flats++; bonus += POINTS.flat; }
  if (kind === 'flat' || kind === 'win') { if (quick) bonus += POINTS.quick; if (o.by && !g.used.has(o.by)) { g.used.add(o.by); bonus += POINTS.kind; } }
  if (g.final && (kind === 'flat' || kind === 'win')) { g.champion = true; bonus += POINTS.crown; }
  g.bonus += bonus;
  g.result = { kind, mark, by: o.by || null, foe: g.foe.id, bonus };
  g.marks.push(g.result);
  g.act = null;
  say(g, 'result', { ...g.result, final: g.final });
  go(g, 'over', kind === 'draw' ? 2.4 : 2.9);
}

/** What he does next */
function plan(g) {
  const f = g.foe, r = g.rand();
  const again = g.act?.kind === 'coil' ? 0.4 : 1; // (not two swings of his in a row)
  if (r < f.attack * again && g.him.power > 25) return coil(g);
  const stance = pickFrom(f.open, g.rand());
  g.act = { kind: 'open', stance, t: 0, tell: 0.4, end: 0.4 + f.window * (0.85 + g.rand() * 0.3), feint: g.rand() < f.feint };
  say(g, 'stance', { stance, swing: FOR_STANCE[stance] });
}
function coil(g) {
  g.act = { kind: 'coil', t: 0, tell: g.foe.tell * (0.9 + g.rand() * 0.2), by: ['kurz', 'huefter', 'brienzer', 'uebersprung'][Math.floor(g.rand() * 4)] };
  say(g, 'coil', { tell: g.act.tell });
}
const calm = (g, t) => { g.act = { kind: 'calm', t: 0, end: t }; say(g, 'calm'); };

function swing(g, id) {
  const { me, him, foe, act } = g, S = SWING[id], open = act?.kind === 'open' && act.stance === S.on && act.t >= MIN_READ;
  g.swings++;
  const weary = 0.55 + 0.45 * clamp(me.power / 55, 0, 1), known = g.tried.slice(-2).filter((x) => x === id).length;
  g.tried.push(id);
  me.power = Math.max(0, me.power - COST);
  if (!open) {
    me.stand -= act?.kind === 'coil' ? 24 : 15;
    say(g, 'miss', { by: id, stance: act?.kind === 'open' ? act.stance : null });
    if (me.stand <= 0) return thrown(g, 'kurz');
    g.act = { kind: 'busy', t: 0, end: 0.95 };
    return;
  }
  const timing = 1 - clamp((act.t - 0.45) / (act.end - 0.45), 0, 1), perfect = timing > 0.8;
  const dmg = (30 + 26 * timing) * (0.8 + 0.3 * g.grip) * weary * (1 - 0.28 * known);
  him.stand -= dmg;
  if (him.stand <= 0) {
    // the last of his stand is gone: in the right moment flat on the back, otherwise he turns out of it in the air
    if (perfect) { say(g, 'throw', { by: id, who: 'me', flat: true }); g.fall = { kind: 'flat', by: id }; go(g, 'fly', FLY[id]); } else { say(g, 'throw', { by: id, who: 'me', flat: false }); g.fall = { kind: 'ground', by: id }; go(g, 'fly', FLY[id]); }
    return;
  }
  say(g, 'swing', { by: id, perfect, left: him.stand / foe.tough });
  g.act = { kind: 'busy', t: 0, end: 1.2 };
}
/** s from the start of a swing until he lies */
export const FLY = { kurz: 1.5, huefter: 1.72, uebersprung: 1.3, brienzer: 1.64 };
function thrown(g, by) { say(g, 'throw', { by, who: 'him', flat: g.me.stand < -14 }); g.fall = g.me.stand < -14 ? { kind: 'loss', by } : { kind: 'under', by }; go(g, 'fly', FLY[by]); }

function strikeOf(g) {
  const { act, foe, me } = g, hit = foe.might * (0.85 + g.rand() * 0.3) * (0.7 + 0.3 * clamp(g.him.power / 60, 0, 1));
  g.him.power -= 14;
  me.stand -= hit;
  if (me.stand <= 0) return thrown(g, act.by);
  say(g, 'hit', { by: act.by });
  g.act = { kind: 'busy', t: 0, end: 1.15 };
}

function brace(g) {
  const { act } = g;
  if (act?.kind !== 'coil') { if (act?.kind === 'busy') return; if ((g.braced || 0) > g.t) return; g.braced = g.t + 0.7; g.me.power = Math.max(0, g.me.power - 4); say(g, 'brace'); if (act?.kind === 'open') act.t += 0.25; return; }
  g.blocks++;
  g.him.stand -= 12; g.him.power -= 16; g.me.power = Math.min(100, g.me.power + 6);
  say(g, 'block', { by: act.by });
  if (g.him.stand <= 0) g.him.stand = 1;
  // (he has run into the wall and stands badly for a moment)
  g.act = { kind: 'busy', t: 0, end: 0.75, then: 'open' };
}
function counter(g) {
  const { act } = g;
  g.swings++;
  if (act.t < act.tell - 0.42) { say(g, 'miss', { by: 'uebersprung', early: true }); g.me.stand -= 20; g.me.power = Math.max(0, g.me.power - COST); if (g.me.stand <= 0) return thrown(g, act.by); g.act = { kind: 'busy', t: 0, end: 0.95 }; return; }
  g.counters++; g.bonus += POINTS.counter; g.tried.push('uebersprung'); g.me.power = Math.max(0, g.me.power - COST);
  g.him.stand -= 54;
  if (g.him.stand <= 0) { say(g, 'throw', { by: 'uebersprung', who: 'me', flat: true, counter: true }); g.fall = { kind: 'flat', by: 'uebersprung' }; go(g, 'fly', FLY.uebersprung); return; }
  say(g, 'swing', { by: 'uebersprung', perfect: true, counter: true, left: g.him.stand / g.foe.tough });
  g.act = { kind: 'busy', t: 0, end: 1.2 };
}

// --- On the ground: g.side 1: he is under, -1: I am. g.u 0 … 1: on the back. g.breath: how hard whoever is under bridges, 0 … 1
export const BREATH = 1.25; // s from bridge to bridge
export const bridge = (t) => clamp(Math.sin((t / BREATH) * Math.PI * 2) * 1.25, 0, 1);
function ground(g, side) { g.side = side; g.u = side > 0 ? 0.42 : 0.5; g.breathe = 0; g.pressed = -1; go(g, 'ground', side > 0 ? 8 : 6.5); say(g, 'ground', { side }); }
function press(g) {
  if (g.breathe - g.pressed < 0.28) return;
  g.pressed = g.breathe;
  const slack = g.breath < 0.12, k = g.side > 0 ? 1 / g.foe.bur : 1;
  if (g.side > 0) g.u += slack ? 0.17 * k : -0.07; else g.u += slack ? 0.03 : -0.17;
  // (over him one presses while he gathers breath; under him one bridges on the beat)
  say(g, (g.side > 0) === slack ? 'press' : 'slip');
}
function stepGround(g, dt) {
  g.breathe += dt; g.breath = bridge(g.breathe);
  g.u = clamp(g.u + (g.side > 0 ? -0.035 * g.foe.bur : 0.085 * g.foe.bur) * dt, 0, 1.05);
  if (g.side > 0) {
    if (g.u >= 1) return finish(g, 'win', { by: 'bur' });
    if (g.left <= 0 || g.u <= 0) { g.him.stand = Math.max(24, g.foe.tough * 0.28); say(g, 'loose', { side: 1 }); go(g, 'rise', 1.5); }
  } else {
    if (g.u >= 1) return finish(g, 'loss');
    if (g.left <= 0 || g.u <= 0.02) { g.me.stand = 34; say(g, 'loose', { side: -1 }); go(g, 'rise', 1.5); }
  }
  return undefined;
}

/** input: { key: 'up' | 'down' | 'left' | 'right' | 'act' | null }: what was pressed since the last step */
export function stepSchwinget(g, input, dt) {
  if (g.done) return;
  const key = input.key;
  g.t += dt; g.left -= dt;
  const next = (f) => { if (g.left <= 0) f(); };
  if (g.phase === 'end') { if (g.left <= 0 || (key === 'act' && g.left < 4.5)) g.done = true; return; }
  if (g.phase === 'walk') { if (key === 'act' && g.left > 0.9 && g.bout) g.left = 0.9; next(() => { go(g, 'hand', 6); say(g, 'hand'); }); return; }
  if (g.phase === 'hand') {
    if (key === 'act' && !g.wait) { g.shaken++; g.bonus += POINTS.hand; g.wait = 1; g.left = 1.4; say(g, 'shake'); }
    next(() => { if (!g.wait) say(g, 'noShake'); go(g, 'grip', 4.5); g.swingT = 0; say(g, 'gripTime'); });
    return;
  }
  if (g.phase === 'grip') {
    g.swingT += dt;
    if (!g.wait && (key === 'act' || g.left <= 0.6)) {
      g.grip = key === 'act' ? gripAt(g.swingT) : 0.25; g.wait = 1; g.left = 1.1;
      if (g.grip > 0.85) g.bonus += POINTS.grip;
      say(g, 'grip', { grip: g.grip });
    }
    if (g.wait) next(() => { go(g, 'stand', 0); say(g, 'good'); calm(g, 0.8); });
    return;
  }
  if (g.phase === 'fly') { next(() => { const f = g.fall; if (f.kind === 'ground') ground(g, 1); else if (f.kind === 'under') ground(g, -1); else finish(g, f.kind, { by: f.by }); }); return; }
  if (g.phase === 'rise') { g.clock += dt; next(() => { go(g, 'stand', 0); calm(g, 0.7); }); return; }
  if (g.phase === 'over') { next(() => { go(g, 'wipe', 4); say(g, 'wipeTime', { won: g.result.kind === 'flat' || g.result.kind === 'win', kind: g.result.kind }); }); return; }
  if (g.phase === 'wipe') {
    if (key === 'act' && !g.wait) { g.wait = 1; g.wiped++; g.bonus += POINTS.wipe; g.left = 2; say(g, 'wipe', { won: g.result.kind === 'flat' || g.result.kind === 'win', kind: g.result.kind }); }
    next(() => nextBout(g));
    return;
  }
  // the bout: the judges' clock runs, on the ground too
  g.clock += dt;
  if (!g.warned && g.clock > g.long - 9) { g.warned = true; say(g, 'lastMinute'); }
  if (g.phase === 'ground') { if (key === 'act') press(g); stepGround(g, dt); return; }
  if (g.clock >= g.long) { say(g, 'time'); finish(g, 'draw'); return; }
  const { me, him, act } = g;
  me.power = Math.min(100, me.power + 6.5 * dt); him.power = Math.min(100, him.power + 5 * dt);
  me.stand = Math.min(100, me.stand + 2.2 * dt); him.stand = Math.min(g.foe.tough, him.stand + 1.4 * dt);
  act.t += dt;
  if (act.kind !== 'busy' && key) {
    if (key === 'act') brace(g); else if (act.kind === 'coil' && key === 'right') counter(g); else swing(g, BY_KEY[key]);
    return;
  }
  if (act.kind === 'coil') { if (act.t >= act.tell) strikeOf(g); return; }
  if (act.kind === 'open') { if (act.feint && act.t > 0.5) coil(g); else if (act.t >= act.end) calm(g, 0.5 + g.rand() * 0.7); return; }
  if (act.t >= act.end) { if (act.kind === 'busy' && act.then !== 'open') calm(g, 0.6 + g.rand() * 0.7); else plan(g); }
}
/** The hold's bar: how firm it is after t s (a hand that closes, opens, closes) */
export const gripAt = (t) => clamp(1 - Math.abs(((t / 0.95) % 2) - 1), 0, 1);

export const schwingetPoints = (g) => (g ? Math.round(sumOf(g) * POINTS.mark + g.bonus) : 0);
/** The table after the bouts so far: [{ name, sum, me }] from the top */
export function table(g) {
  const n = g.marks.length;
  if (!n) return [];
  const last = n > 5 ? [g.final ? (g.champion ? 8.75 : 10) : 9.75, 9] : [0, 0];
  return [{ name: 'Res Donnerbalken', sum: RIVALS[0][Math.min(n, 5) - 1] + last[0] }, { name: 'Urs Obeabe', sum: RIVALS[1][Math.min(n, 5) - 1] + last[1] }, { name: 'Du', me: true, sum: sumOf(g) }].sort((a, b) => b.sum - a.sum || (a.me ? -1 : 1));
}
const f2 = (v) => v.toFixed(2);

const step = (id, title, bouts) => ({
  id, title, allowModes: ['person'],
  check(_ctx, state) {
    const g = state.game;
    if (!g) return { done: false, progress: 0, text: 'The rings are being raked …', target: null, hint: null };
    return { done: bouts === 6 ? g.done : g.bout >= bouts || g.done, progress: clamp(g.marks.length / bouts, 0, 1), text: g.final ? msg('Schlussgang · sum {s}', 'Schlussgang · Notensumme {s}', { s: f2(sumOf(g)) }) : msg('Bout {n} of 6 · sum {s}', '{n}. Gang von 6 · Notensumme {s}', { n: Math.min(6, g.bout + 1), s: f2(sumOf(g)) }), target: null, hint: null };
  }
});

export const SCHWINGET_MISSION = {
  id: 'sertig-schwinget',
  title: 'The Sertig Schwinget',
  rules: 1, board: 'sertig-schwinget-1', event: 'schwinget',
  intro: 'Someone has dropped out, and you happen to stand by the sawdust in breeches of drill. Six bouts! Read his body: if he stands upright, lift him with the Kurz (W). If he pushes, load him on your hip: Hüfter (S). If he sits back, trip him backwards: Übersprung (D). If his right leg is far ahead, hook it: Brienzer (A). When he gathers himself for a swing of his own, brace (Space), or answer in the last moment with the Übersprung. On the ground, press (Space) while he gets his breath. A flat throw gives the 10.00. And afterwards you wipe the sawdust off his back: that is how it is done.',
  mode: 'person',
  season: 'summer',
  time: 'midday',
  minute: 11 * 60 + 20, // (while the feast is on: in the evening the benches are empty)
  features: ['schwinget'],
  scoreMode: 'points',
  // (the bots of tests/helpers/schwinget-bots.mjs: a good wrestler gold, a fair one silver, a slow one bronze or nothing)
  medals: { gold: 6500, silver: 5850, bronze: 5475 },
  colour: '#e0b56a',
  icon: 'schwingen',
  finish: 'The speaker reads your name out, and even gets it right. The bull looks at you with new eyes.',
  start: { ...START, heading: -2.35 },
  props: [],
  createState() { return { game: null }; },
  score: (state) => schwingetPoints(state.game),
  summary(state) {
    const g = state.game;
    if (!g?.marks.length) return [];
    const place = table(g).findIndex((r) => r.me) + 1;
    return [msg('{marks} · sum {sum}', '{marks} · Notensumme {sum}', { marks: g.marks.map((m) => f2(m.mark)).join(' · '), sum: f2(sumOf(g)) }),
      msg('Flat throws: {a} · counters: {b} · different swings: {c} · rank {d}', 'Plattwürfe: {a} · Gegenzüge: {b} · verschiedene Schwünge: {c} · Rang {d}', { a: g.flats, b: g.counters, c: g.used.size, d: place }),
      g.champion ? msg('Schlussgang won: the bull is yours. Where do you put him?', 'Schlussgang gewonnen: Der Muni gehört dir. Wohin damit?') : g.final ? msg('Stood in the Schlussgang, and that before the whole Sertig', 'Im Schlussgang gestanden, und das vor dem ganzen Sertig') : msg('No Schlussgang this time', 'Diesmal kein Schlussgang')];
  },
  objectives: [step('bouts', 'Wrestle five bouts', 5), step('last', 'The sixth bout: the Schlussgang, if you have the points', 6)]
};
