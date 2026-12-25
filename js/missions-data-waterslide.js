import { msg } from './messages.js';

// js/missions-data-waterslide.js
// The waterslide contest at the season's end below the Bolgen (js/event-closing.js; the runtime: js/missions-waterslide.js).
// The rules, without three.js, after the contest the igloo village holds on the Parsenn: anything that slides may start, straight
// down the run-in and over a basin of ice water; after every round the run-in gets shorter, and whoever is the last to come
// across dry has won. Here: six riders, six rounds. Before the first the player picks what to ride and what to wear; then
// Space pushes off (a rhythm, not a hammering), forward tucks, the sides keep the line. On the water it is the balance that
// counts: the water grabs the board and throws the rider forward, leaning back holds against it, too far back and one sits in it;
// the straighter one stands, the less it brakes. Waving to the crowd out there (Space) gives points and costs hold.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const CONTEST_ID = 'waterslide-contest';
/** The run-in and the basin: from (x, z) straight west; s: metres from the top, u: metres to the right (north) */
export const LANE = { x: -385, z: 640, l: 55, half: 2.5, grade: 0.15, pool: 16, poolHalf: 3.25, end: 86, water: -24.4 };
export const laneAt = (s, u = 0) => ({ x: LANE.x - s, z: LANE.z - u });
export const toLane = (x, z) => ({ s: LANE.x - x, u: LANE.z - z });
/** The snow's height along the middle of the lane, over the pool the water's */
export const laneY = (s) => LANE.water + Math.max(0, LANE.l - s) * LANE.grade;

/** What one may ride: run: the snow's friction, drag: the air's, turn: how it steers, plane: how the water brakes it,
 *  hold: how it stands on the water (more: calmer), sink: the speed it goes under at, style: what the crowd thinks of it */
export const DEVICES = [
  { id: 'board', name: ['Snowboard', 'Snowboard'], run: 0.034, drag: 0.0052, turn: 1, plane: 1, hold: 1, sink: 2.7, style: 1 },
  { id: 'ski', name: ['Skis', 'Ski'], run: 0.026, drag: 0.0046, turn: 1.25, plane: 1.1, hold: 0.82, sink: 2.9, style: 1.3 },
  { id: 'mat', name: ['Air mattress', 'Luftmatratze'], run: 0.05, drag: 0.0062, turn: 0.5, plane: 1.04, hold: 1.4, sink: 2, style: 0.7 }
];
/** What one may wear: style: the factor on the style points, drag: in the air and on the water */
export const COSTUMES = [
  { id: 'trunks', name: ['Swimming trunks', 'Badehose'], style: 1, drag: 1 },
  { id: 'banana', name: ['Banana', 'Banane'], style: 1.3, drag: 1.07 },
  { id: 'marmot', name: ['Marmot', 'Murmeli'], style: 1.6, drag: 1.14 }
];
export const RIDE = {
  runs: [52, 43, 35, 28, 22, 17], g: 9.81, push: 1.5, beat: 0.5, pushes: 4, tuck: 0.35, soft: 5.5,
  // the water: what it takes at best (m/s²), what the lean adds, the kick at the edge, the balance that tips by itself
  water: 1.15, lean: 2.6, side: 1.6, best: 0.22, kick: [0.3, 0.07], tip: 2.6, hand: 5.2, damp: 1.5, gust: 1.1, wave: 0.8, waveMin: 0.45
};
export const CONTEST = { rivals: 5, tries: 1, gapS: 2.7, showS: 2.6, across: 150, round: 90, clean: 220, wave: 260, win: 2600, place: [0, 1500, 900, 500, 250, 0], setS: 25 };

/** One ride from `len` metres before the water */
export function createRide(dev, costume, len, rand = Math.random) {
  return { dev, costume, len, rand, s: LANE.l - len, u: (rand() - 0.5) * 0.5, v: 0, vu: 0, state: 'gate', t: 0, pushed: 0, pushT: 9, kick: 0, p: 0, pv: 0, q: 0, qv: 0, wT: 0, off: 0, wave: 0, waved: 0, far: 0, gust: 0, gustT: 0, bump: 0, bumpT: 0, events: [] };
}
const over = (r) => r.state === 'out' || r.state === 'sunk' || r.state === 'fell';
export const rideOver = over;
/** The push with the foot: worth the most on the beat, only while it is slow */
export function push(r) {
  if (r.state !== 'gate' && r.state !== 'run') return 0;
  if (r.state === 'gate') { r.state = 'run'; r.events.push({ kind: 'go' }); }
  if (r.pushed >= RIDE.pushes || r.s > LANE.l - 4) return 0;
  const on = r.pushed ? clamp(1 - Math.abs(r.pushT - RIDE.beat) / 0.32, 0.12, 1) : 1;
  r.v += RIDE.push * on * (1 - 0.12 * r.pushed); r.pushed++; r.pushT = 0;
  r.events.push({ kind: 'push', on });
  return on;
}
/** in: { x: −1 left … 1 right, y: 1 forward / tuck … −1 lean back, wave } */
export function stepRide(r, input, dt) {
  if (r.state === 'gate' || over(r)) return;
  const D = r.dev, C = r.costume, R = RIDE;
  r.t += dt; r.pushT += dt;
  if (r.state === 'run') {
    if ((r.bumpT -= dt) <= 0) { r.bumpT = 0.35 + r.rand() * 0.5; r.bump = (r.rand() * 2 - 1) * (1.1 + r.v * 0.13); }
    r.vu += (input.x * 4.6 * D.turn + r.bump - r.vu * 1.9) * dt; r.u += r.vu * dt;
    const tuck = Math.max(0, input.y), brake = Math.max(0, -input.y), soft = clamp((Math.abs(r.u) - LANE.half + 0.4) / 0.5, 0, 1);
    r.v += (R.g * LANE.grade - D.run * R.g - D.drag * C.drag * r.v * r.v * (1 - R.tuck * tuck) - Math.abs(input.x) * 0.25 - brake * 4 - soft * R.soft) * dt;
    if (r.v < 0.25 && r.t > 1) r.v = 0.25;
    if (Math.abs(r.u) > LANE.half + 0.5) { r.u = Math.sign(r.u) * (LANE.half + 0.5); r.vu *= -0.3; }
    r.s += r.v * dt;
    if (r.s >= LANE.l) { // the edge: the water takes hold of the board and the body goes on
      r.state = 'water'; r.entry = r.v; r.kick = R.kick[0] + R.kick[1] * r.v; r.pv = -r.kick / D.hold; r.qv = clamp(r.vu * 0.45 + r.u * 0.12, -1, 1); r.events.push({ kind: 'splash', v: r.v });
    }
    return;
  }
  // on the water: two balances that tip by themselves, p forward (−) and back (+), q to the sides
  if ((r.gustT -= dt) <= 0) { r.gustT = 0.22 + r.rand() * 0.3; r.gust = (r.rand() * 2 - 1) * R.gust; r.gustQ = (r.rand() * 2 - 1) * R.gust; }
  const w = input.wave ? 1 : 0; r.wave += (w - r.wave) * Math.min(1, dt * 6);
  const calm = D.hold * (1 - 0.35 * r.wave), hand = R.hand * (1 - 0.3 * r.wave);
  r.pv += (R.tip / calm * r.p + (r.gust - 0.55) / calm - input.y * hand - r.pv * R.damp) * dt; r.p += r.pv * dt;
  r.qv += (R.tip / calm * 0.8 * r.q + r.gustQ / calm + input.x * hand * 0.8 - r.qv * R.damp) * dt; r.q += r.qv * dt;
  r.vu += (r.q * 2.2 - r.vu * 1.6) * dt; r.u = clamp(r.u + r.vu * dt, -LANE.poolHalf + 0.3, LANE.poolHalf - 0.3);
  const off = Math.abs(r.p - R.best); r.wT += dt; r.off += (off + Math.abs(r.q) * 0.7) * dt;
  if (r.wave > 0.6 && off < R.waveMin && Math.abs(r.q) < 0.5) r.waved += dt;
  r.v -= (R.water + R.lean * off + R.side * Math.abs(r.q)) * D.plane * C.drag * dt;
  r.s += Math.max(0, r.v) * dt; r.far = clamp(r.s - LANE.l, 0, LANE.pool);
  if (r.s >= LANE.l + LANE.pool) { r.state = 'out'; r.exit = r.v; r.events.push({ kind: 'out', v: r.v }); }
  else if (Math.abs(r.p) > 1 || Math.abs(r.q) > 1) { r.state = 'fell'; r.how = Math.abs(r.q) > 1 ? 'side' : r.p < 0 ? 'nose' : 'back'; r.events.push({ kind: 'fell', how: r.how }); }
  else if (r.v < D.sink) { r.state = 'sunk'; r.events.push({ kind: 'sunk' }); }
}

/** Somebody at the controls: skill 0–1 (the rivals, and the tests' bots). Looks every `react` seconds */
export function createBrain({ skill = 0.7, wave = false, tuck = true, rand = Math.random } = {}) { return { skill, wave, tuck, rand, t: 0, in: { x: 0, y: 0, wave: false }, next: 0 }; }
export function think(b, r, dt) {
  b.t -= dt;
  if (r.state === 'gate' || (r.state === 'run' && r.pushed < RIDE.pushes && r.pushT >= RIDE.beat + b.next)) { push(r); b.next = (b.rand() - 0.5) * 0.7 * (1 - b.skill); }
  if (b.t > 0) return b.in;
  b.t = 0.07 + 0.2 * (1 - b.skill);
  const slip = (1 - b.skill) * (b.rand() * 2 - 1);
  if (r.state === 'run') { b.in.x = clamp(-(r.u + r.vu * 0.6) * 0.9 + slip, -1, 1); b.in.y = b.tuck ? 1 : 0; b.in.wave = false; }
  else { b.in.x = clamp(-(r.q * 1.9 + r.qv * 0.9) + slip, -1, 1); b.in.y = clamp((r.p - RIDE.best) * 1.9 + r.pv * 0.9 + slip, -1, 1); b.in.wave = b.wave && Math.abs(r.p - RIDE.best) < 0.3 && Math.abs(r.q) < 0.3; }
  return b.in;
}

export const RIVALS = [
  { name: 'Gian', skill: 0.42, dev: 1, costume: 0 }, { name: 'Seraina', skill: 0.88, dev: 0, costume: 0 }, { name: 'Banana Beat', skill: 0.62, dev: 0, costume: 1 },
  { name: 'Ursina', skill: 0.74, dev: 1, costume: 0 }, { name: 'Murmeli-Marco', skill: 0.55, dev: 2, costume: 2 }
];

export function createContest(rand = Math.random) {
  return {
    rand, t: 0, phase: 'pick', T: 0, round: 0, dev: 0, costume: 0, points: 0, me: null, ride: null, waited: 0, order: [], queue: 0, place: 0, crossed: 0, waves: 0, spare: CONTEST.tries, events: [], done: false,
    rivals: RIVALS.map((r, i) => ({ ...r, i, out: 0, ride: null, brain: createBrain({ skill: r.skill, wave: i === 2, rand }), result: '' })), out: 0
  };
}
const say = (g, e) => g.events.push(e);
/** Picking before the first round: the sides change the device, up and down the costume */
export function pick(g, dd, dc) {
  if (g.phase !== 'pick') return false;
  g.dev = (g.dev + dd + DEVICES.length) % DEVICES.length; g.costume = (g.costume + dc + COSTUMES.length) % COSTUMES.length;
  say(g, { kind: 'pick' }); return true;
}
/** Space: settle the choice, hurry the others on, push off, wave (held, by the input) */
export function act(g) {
  if (g.phase === 'pick') { startRound(g); return true; }
  if (g.phase === 'rivals') { g.hurry = true; return true; }
  if (g.phase === 'mine') { push(g.ride); return true; }
  return false;
}
function startRound(g) {
  g.phase = 'rivals'; g.T = 0; g.hurry = false; g.queue = 0; g.order = g.rivals.filter((r) => !r.out);
  for (const r of g.rivals) { r.ride = null; r.result = ''; }
  g.ride = createRide(DEVICES[g.dev], COSTUMES[g.costume], RIDE.runs[g.round], g.rand);
  say(g, { kind: 'round', n: g.round + 1, len: RIDE.runs[g.round] });
}
export const stylePoints = (r) => {
  const clean = Math.round(CONTEST.clean * clamp(1 - (r.off / Math.max(0.5, r.wT)) / 0.55, 0, 1) / 10) * 10, wave = Math.round(CONTEST.wave * clamp(r.waved / RIDE.wave, 0, 1.5) / 10) * 10;
  return { clean, wave, total: Math.round((clean + wave) * r.costume.style * r.dev.style / 10) * 10 };
};
function endRound(g) {
  // (once in the contest the crowd wants to see it again: the same round, the same height)
  if (g.ride.state !== 'out' && g.spare > 0) { g.spare--; g.ride = createRide(DEVICES[g.dev], COSTUMES[g.costume], RIDE.runs[g.round], g.rand); g.phase = 'mine'; g.T = 0; return say(g, { kind: 'again' }); }
  const mine = g.ride.state === 'out', left = g.order.filter((r) => r.ride.state === 'out'), n = g.round + 1;
  // (nobody across: whoever came farthest is ahead; the others share what is left)
  const down = g.order.filter((r) => r.ride.state !== 'out');
  if (mine) for (const r of down) r.out = n;
  if (!mine) { g.place = 1 + left.length + (left.length ? 0 : down.filter((r) => r.ride.far > g.ride.far).length); return finish(g); }
  for (const r of g.order) if (r.ride.state !== 'out') r.out = n;
  if (!left.length || g.round === RIDE.runs.length - 1) { g.place = 1; return finish(g); }
  g.round++; startRound(g);
}
function finish(g) {
  const p = g.place === 1 ? CONTEST.win : CONTEST.place[g.place - 1] || 0;
  g.points += p; g.phase = 'done'; g.done = true; say(g, { kind: 'done', place: g.place, points: p });
}
export function stepContest(g, input, dt) {
  if (g.done) return g;
  g.t += dt; g.T += dt;
  if (g.phase === 'rivals') {
    const k = g.hurry ? 4 : 1;
    for (let n = 0; n < k; n++) {
      if (g.queue < g.order.length && g.T >= g.queue * CONTEST.gapS) { const r = g.order[g.queue++]; r.ride = createRide(DEVICES[r.dev], COSTUMES[r.costume], RIDE.runs[g.round], g.rand); say(g, { kind: 'rival', r }); }
      for (const r of g.order) if (r.ride && !over(r.ride)) { const i = think(r.brain, r.ride, dt); stepRide(r.ride, i, dt); r.ride.events.length = 0; if (over(r.ride)) { r.result = r.ride.state; say(g, { kind: 'rivalEnd', r, how: r.ride.state }); } }
      if (n) g.T += dt;
    }
    if (g.queue >= g.order.length && g.order.every((r) => over(r.ride))) { g.phase = 'mine'; g.T = 0; say(g, { kind: 'mine' }); }
  } else if (g.phase === 'mine') {
    const r = g.ride;
    if (r.state === 'gate' && g.T > CONTEST.setS) push(r); // (somebody gives a shove)
    stepRide(r, input, dt);
    for (const e of r.events.splice(0)) say(g, { ...e, mine: true });
    if (over(r)) {
      g.phase = 'show'; g.T = 0;
      if (r.state === 'out') { const s = stylePoints(r), p = CONTEST.across + CONTEST.round * g.round; g.crossed++; g.waves += r.waved > 0.3 ? 1 : 0; g.points += p + s.total; g.last = { across: p, ...s }; say(g, { kind: 'across', points: p + s.total, ...g.last }); }
      else say(g, { kind: 'wet', how: r.how || 'sunk', far: r.far, last: g.spare < 1 });
    }
  } else if (g.phase === 'show' && g.T > CONTEST.showS) endRound(g);
  return g;
}
export const ridersLeft = (g) => g.rivals.filter((r) => !r.out).length + 1;

/** How it will go: whether the speed is enough for the water ahead (0–1, for the HUD) */
export const enough = (r) => { const need = Math.sqrt(r.dev.sink ** 2 + 2 * RIDE.water * r.dev.plane * r.costume.drag * 1.25 * LANE.pool); return clamp((r.state === 'water' ? Math.sqrt(Math.max(0, r.v * r.v + 2 * RIDE.water * r.dev.plane * 1.25 * r.far)) : Math.sqrt(r.v * r.v + 2 * (RIDE.g * (LANE.grade - r.dev.run)) * Math.max(0, LANE.l - r.s) * 0.8)) / need / 1.6, 0, 1); };

const HINT = {
  pick: 'Left and right: the device · forward and back: the costume · Space: ready', rivals: 'The others go first (Space hurries them on)', push: 'Space, Space, Space: push off in rhythm', run: 'Forward: tuck · keep to the middle',
  water: 'Lean back a little, stay upright · Space: wave', show: 'Out of the lane, the next one comes', done: 'The contest is over'
};
/** What the player is at: pick, rivals, push, run, water, show, done */
export const doing = (g) => (g.phase !== 'mine' ? g.phase : g.ride.state === 'water' ? 'water' : g.ride.state === 'gate' || (g.ride.pushed < RIDE.pushes && g.ride.s < LANE.l - 6) ? 'push' : 'run');
const step = (id, title, passed) => ({
  id, title,
  check(_ctx, state) {
    const g = state.game;
    return { done: g.done || passed(g), progress: clamp((g.round + (g.phase === 'mine' ? 0.5 : 0)) / RIDE.runs.length, 0, 1), target: null, hint: HINT[doing(g)],
      text: msg('Round {n} · run-in {m} m · {r} still in', 'Runde {n} · Anlauf {m} m · noch {r} dabei', { n: g.round + 1, m: RIDE.runs[g.round], r: ridersLeft(g) }) };
  }
});
export const WATERSLIDE_MISSION = {
  id: CONTEST_ID, rules: 1, board: 'waterslide-contest-1',
  title: 'Waterslide contest at the Bolgen',
  intro: 'Last day of the season, the snow is soft, and at the foot of the Bolgen they have dug a basin and filled it with ice water. The rule is simple: whoever comes across dry may start again, from less high up. Six riders, six rounds. Pick a device and a costume, push off with Space in rhythm, tuck with forward and keep to the middle. On the water lean back and stay upright; if you have hold to spare, wave with Space, the crowd pays in points. Who gets wet has one more try in the whole contest. The last one dry has won the ham.',
  mode: 'person', season: 'winter', event: 'closing', time: 'midday', features: ['basin'],
  scoreMode: true, scoreUnit: 'pts', score: (state) => state.game.points,
  medals: { gold: 6000, silver: 3300, bronze: 1400 },
  colour: '#1f9be0', icon: 'slide',
  finish: 'Somebody hands you a towel and a glass of something that burns. Tonight the basin is drained, and tomorrow it is spring.',
  start: { ...laneAt(-5), heading: -Math.PI / 2 }, props: [],
  createState() { return { game: createContest(), input: { x: 0, y: 0, wave: false } }; },
  update(ctx, state) {
    if (ctx.mode !== 'person' || !(ctx.t > 0)) return;
    let left = Math.min(ctx.dt || 0, 0.1);
    while (left > 1e-6) { const h = Math.min(1 / 60, left); stepContest(state.game, state.input, h); left -= h; }
  },
  summary(state) {
    const g = state.game;
    return [msg('Place {p} of {n} · {c} times across · waved in {w} rounds', 'Rang {p} von {n} · {c} Mal trocken drüben · in {w} Runden gewinkt', { p: g.place || '–', n: CONTEST.rivals + 1, c: g.crossed, w: g.waves })];
  },
  objectives: [step('first', 'Dry across the water', (g) => g.crossed >= 1), step('short', 'From less and less high up', (g) => g.crossed >= 3), step('last', 'The last one dry', () => false)]
};
export const WATERSLIDE_MISSIONS = [WATERSLIDE_MISSION];
