import { msg } from './messages.js';

// js/missions-data-heliport.js
// The marshaller of the heliport by the lake during the WEF (js/event-wef-heliport.js stands there; js/missions-heliport.js
// is the runtime). The rules, without three.js. Everything happens in the field's own frame: t along the way of mats from
// the gate to the field tower, s from the way into the field.
//   Helicopters circle over the lake and burn their fuel. Whoever stands at the yellow cube of a free pad calls the next one
//   in; it hovers over the ring, pushed about by the wind, and does what the arms say: back, forward, left, right, and down
//   as long as the signal is held. On the ring's middle, slowly, is what counts. Then the guests: from the door round the
//   nose, never behind (the tail rotor), to the limousine on the way; whoever is left too far behind stops for a photograph.
//   Last the take-off: from the cube again, but only while nobody is on the approach.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const HELIPORT_ID = 'wef-heliport';
export const FIELD = { x: 1262, z: -2124, ux: 0.804, uz: -0.594 };
/** t m along the way from the gate, s m into the field: into the world and back */
export const lagoAt = (t, s = 0) => ({ x: FIELD.x + FIELD.ux * t - FIELD.uz * s, z: FIELD.z + FIELD.uz * t + FIELD.ux * s });
export const toField = (x, z) => ({ t: (x - FIELD.x) * FIELD.ux + (z - FIELD.z) * FIELD.uz, s: -(x - FIELD.x) * FIELD.uz + (z - FIELD.z) * FIELD.ux });
/** The way a helicopter's nose points on its pad (to the way), and the marshaller's */
export const NOSE = Math.atan2(FIELD.uz, -FIELD.ux), FACING = NOSE + Math.PI;
export const RINGS = [0, 1, 2, 3, 4, 5].map((i) => ({ n: i + 1, t: 20 + i * 32, s: 27, r: 5.5 }));
/** The pads the marshaller has: the air force keeps the first two */
export const MINE = RINGS.slice(2);

export const DUTY = {
  flights: [[0, 'silver', 2], [16, 'night', 3], [44, 'green', 2], [66, 'black', 3], [92, 'red', 2], [118, 'silver', 4], [146, 'night', 3], [170, 'black', 4]], // (s, whose, how many guests)
  fuelS: 78, warnS: 22, lastS: 430,
  spot: 10.5, near: 2.4, // (the cube: m before the ring's middle; how close one has to stand)
  inS: 6.5, top: 12, sink: 1.55, push: 3.3, drag: 0.95, lag: 0.32, wind: [1.2, 3.1], off: [2.6, 4.6],
  perfect: 0.75, good: 1.7, ring: 3.6, hard: 1.5, // m from the middle; m/s sideways at the touchdown
  doorS: 2.2, door: [-2.7, 0.4], car: -25, reach: 3, follow: 1.5, lose: 8, find: 3.4, pace: 4.3,
  offS: 6, rush: 7, multMax: 4, streak: 2,
  points: { land: [450, 300, 150], fuel: 200, guest: 70, off: 150, miss: -200, away: -250, around: -90, tail: -180, under: -60 }
};
// (a slow push and quick gusts on top)
const gust = (g, k) => Math.sin(g.t * 0.53 + k * 2.1) * 0.45 + Math.sin(g.t * 1.37 + k * 4.7 + 1) * 0.55 + Math.max(0, Math.sin(g.t * 0.83 + k * 3.3)) ** 6 * 0.8 * Math.sin(k * 5.1);

export function createDuty(rand = Math.random) {
  return {
    rand, t: 0, points: 0, mult: 1, best: 1, clean: 0, events: [], done: false, guiding: null, group: null,
    landed: 0, perfect: 0, guests: 0, gone: 0, left: 0, tailT: 0, underT: 0, me: { t: 0, s: 0 }, sig: { x: 0, y: 0, down: 0 },
    flights: DUTY.flights.map(([at, who, n], i) => ({ i, at, who, n, state: 'away', fuel: 1, pad: null, k: 0, u: 0, v: 0, h: 60, vu: 0, vv: 0, people: [], wind: DUTY.wind[0] + (DUTY.wind[1] - DUTY.wind[0]) * i / (DUTY.flights.length - 1) }))
  };
}
const say = (g, e) => g.events.push(e);
const add = (g, n, mult = true) => { const p = Math.round(n * (mult && n > 0 ? g.mult : 1)); g.points = Math.max(0, g.points + p); return p; };
const lose = (g) => { if (g.mult > 1) say(g, { kind: 'broken' }); g.mult = 1; g.clean = 0; };
function well(g) { if (++g.clean % DUTY.streak || g.mult >= DUTY.multMax) return; g.mult++; g.best = Math.max(g.best, g.mult); say(g, { kind: 'mult', mult: g.mult }); }

export const flightAt = (g, pad) => g.flights.find((f) => f.pad === pad && f.state !== 'gone') || null;
export const holding = (g) => g.flights.filter((f) => f.state === 'hold').sort((a, b) => a.fuel - b.fuel);
export const spotOf = (pad) => ({ t: pad.t, s: pad.s - DUTY.spot });
/** The pad at whose cube the marshaller stands */
export const padHere = (g) => MINE.find((p) => Math.hypot(g.me.t - p.t, g.me.s - (p.s - DUTY.spot)) < DUTY.near) || null;
/** Is anybody on the approach (or climbing out)? */
export const airBusy = (g, but = null) => g.flights.some((f) => f !== but && (f.state === 'in' || f.state === 'off'));
/** What the button does now: { kind: 'call' | 'off' | 'down', flight?, pad } or null */
export function offer(g) {
  if (g.guiding) return { kind: 'down', flight: g.guiding, pad: g.guiding.pad };
  const pad = padHere(g), f = pad && flightAt(g, pad);
  if (!pad) return null;
  if (!f) { const h = holding(g)[0]; return h ? { kind: 'call', flight: h, pad } : null; }
  return f.state === 'ready' ? { kind: 'off', flight: f, pad } : null;
}
/** The button pressed */
export function press(g) {
  const o = g.done ? null : offer(g);
  if (!o || o.kind === 'down') return o;
  const f = o.flight;
  if (o.kind === 'call') {
    const a = g.rand() * Math.PI * 2, d = DUTY.off[0] + (DUTY.off[1] - DUTY.off[0]) * g.rand();
    Object.assign(f, { state: 'in', pad: o.pad, k: 0, u: Math.sin(a) * d, v: Math.cos(a) * d, vu: 0, vv: 0, h: DUTY.top, asked: { x: 0, y: 0 } });
    say(g, { kind: 'called', f });
  } else {
    if (airBusy(g, f)) { const p = add(g, DUTY.points.miss); lose(g); say(g, { kind: 'miss', f, points: p }); return o; }
    f.state = 'off'; f.k = 0; g.gone++;
    const p = add(g, DUTY.points.off); well(g); say(g, { kind: 'off', f, points: p });
  }
  return o;
}

function guide(g, f, dt) {
  const s = g.guiding === f ? g.sig : { x: 0, y: 0, down: 0 }, D = DUTY, e = 1 - Math.exp(-dt / D.lag), near = 0.45 + 0.55 * clamp(f.h / 6, 0, 1);
  f.asked.x += (s.x - f.asked.x) * e; f.asked.y += (s.y - f.asked.y) * e;
  // (to the marshaller's right is against t; up on the stick is away from him)
  f.vu += (-f.asked.x * D.push + gust(g, f.i) * f.wind * near - D.drag * f.vu) * dt; f.vv += (f.asked.y * D.push + gust(g, f.i + 9) * f.wind * near - D.drag * f.vv) * dt;
  f.u = clamp(f.u + f.vu * dt, -11, 11); f.v = clamp(f.v + f.vv * dt, -5, 11);
  const sink = s.down > 0.5 ? D.sink * (f.h < 1.6 ? 0.6 : 1) : -0.02;
  f.vh = (f.vh || 0) + (sink - (f.vh || 0)) * Math.min(1, dt * 3);
  f.h = clamp(f.h - f.vh * dt, 0, D.top);
  if (f.h > 0.02) return;
  const d = Math.hypot(f.u, f.v), side = Math.hypot(f.vu, f.vv);
  if (d > D.ring) { f.h = 0.3; f.vh = -4.5; f.up = 1.3; const p = add(g, D.points.around); lose(g); say(g, { kind: 'around', f, points: p }); return; }
  const grade = d < D.perfect && side < D.hard ? 0 : d < D.good && side < D.hard ? 1 : 2;
  const p = add(g, D.points.land[grade] + D.points.fuel * clamp(f.fuel, 0, 1));
  Object.assign(f, { state: 'down', k: 0, h: 0, vu: 0, vv: 0, grade, d }); g.landed++; if (!grade) g.perfect++;
  if (grade < 2) well(g); else lose(g);
  if (g.guiding === f) g.guiding = null;
  say(g, { kind: 'landed', f, grade, points: p, metres: d });
}
function lead(g, f, dt) {
  const D = DUTY, me = g.me, car = { t: f.pad.t, s: f.pad.s + D.car };
  f.people.forEach((q, i) => {
    if (q.in) return;
    const T = f.led ? (i ? f.people.slice(0, i).reverse().find((o) => !o.in) || me : me) : null;
    const dm = Math.hypot(me.t - q.t, me.s - q.s);
    if (q.photo) { if (dm < D.find) { q.photo = false; say(g, { kind: 'again', f }); } q.v = 0; return; }
    if (f.led && dm > D.lose + i * D.follow) { q.photo = true; q.v = 0; g.photos = (g.photos || 0) + 1; say(g, { kind: 'photo', f }); return; }
    // (at the car they get in by themselves)
    const home = Math.hypot(car.t - q.t, car.s - q.s) < 6, to = home ? car : T;
    if (!to) { q.v = 0; return; }
    const dt0 = to.t - q.t, ds = to.s - q.s, d = Math.hypot(dt0, ds), v = home ? 2.4 : clamp((d - D.follow) * 2.4, 0, D.pace);
    q.v = v; if (d > 0.01 && v > 0) { q.t += dt0 / d * Math.min(d, v * dt); q.s += ds / d * Math.min(d, v * dt); q.yaw = Math.atan2(dt0, ds); }
    if (home && d < 0.9) { q.in = true; g.guests++; const p = add(g, D.points.guest); say(g, { kind: 'in', f, points: p }); }
  });
  if (f.people.every((q) => q.in)) { f.state = 'ready'; f.k = 0; if (g.group === f) g.group = null; well(g); say(g, { kind: 'ready', f }); }
}

/** One frame. `me`: { t, s } the marshaller in the field's frame; `sig`: { x, y (−1…1: right, away), down 0…1 } */
export function stepDuty(g, me, sig, dt) {
  if (g.done || !(dt > 0)) return g;
  const D = DUTY;
  g.t += dt; g.me = { t: me.t, s: me.s }; g.sig = sig; g.tailT = Math.max(0, g.tailT - dt); g.underT = Math.max(0, g.underT - dt);
  const here = padHere(g), there = here && flightAt(g, here);
  if (!g.guiding && there?.state === 'guide') { g.guiding = there; say(g, { kind: 'guide', f: there }); }
  for (const f of g.flights) {
    f.k += dt;
    if (f.state === 'away') { if (g.t >= f.at) { f.state = 'hold'; f.k = 0; say(g, { kind: 'hold', f }); } continue; }
    if (['hold', 'in', 'guide'].includes(f.state)) {
      const was = f.fuel; f.fuel -= dt / D.fuelS;
      if (f.state === 'hold' && was * D.fuelS >= D.warnS && f.fuel * D.fuelS < D.warnS) say(g, { kind: 'low', f });
      if (f.fuel <= 0 && f.state === 'hold') { f.state = 'gone'; g.left++; const p = add(g, D.points.away); lose(g); say(g, { kind: 'away', f, points: p }); continue; }
    }
    if (f.state === 'in' && f.k >= D.inS) { f.state = 'guide'; f.k = 0; say(g, { kind: 'over', f }); }
    if (f.state === 'guide') { if (f.up > 0) { f.up -= dt; f.h = Math.min(D.top, f.h + 4.5 * dt); f.vh = 0; f.vu *= 1 - dt; f.vv *= 1 - dt; } else guide(g, f, dt); }
    else if (f.state === 'down' && f.k >= D.doorS) {
      f.state = 'guests'; f.k = 0; f.led = false;
      f.people = Array.from({ length: f.n }, (_, i) => ({ t: f.pad.t + f.u + D.door[0] - 0.3 - i * 0.75, s: f.pad.s + f.v + D.door[1] - (i % 2) * 0.7, v: 0, yaw: Math.PI, in: false, photo: false }));
      say(g, { kind: 'door', f });
    } else if (f.state === 'guests') {
      if (!f.led && !g.group && f.people.some((q) => Math.hypot(q.t - g.me.t, q.s - g.me.s) < D.reach)) { f.led = true; g.group = f; say(g, { kind: 'lead', f }); }
      lead(g, f, dt);
    } else if (f.state === 'off' && f.k >= D.offS) f.state = 'gone';
    // the tail rotor, and the place under one that is coming down
    if (!f.pad || !['guide', 'down', 'guests', 'ready'].includes(f.state)) continue;
    const u = g.me.t - f.pad.t - f.u, v = g.me.s - f.pad.s - f.v;
    if (f.state === 'guide') { if (Math.hypot(u, v) < 5.5 && f.h < 9 && g.underT <= 0) { g.underT = 5; const p = add(g, D.points.under); say(g, { kind: 'under', f, points: p }); } }
    else if (v > 3.2 && v < 10.5 && Math.abs(u) < 2.6 && g.tailT <= 0) { g.tailT = 6; const p = add(g, D.points.tail); lose(g); say(g, { kind: 'tail', f, points: p }); }
  }
  if (g.flights.every((f) => f.state === 'gone') || g.t >= D.lastS) { g.done = true; say(g, { kind: 'done' }); }
  return g;
}

/** What to do now: { kind, t, s, flight? } */
export function nextJob(g) {
  const me = g.me, far = (q) => Math.hypot(q.t - me.t, q.s - me.s), at = (kind, q, flight) => ({ kind, t: q.t, s: q.s, flight });
  if (g.guiding) return at('guide', spotOf(g.guiding.pad), g.guiding);
  if (g.group) { const lost = g.group.people.find((q) => q.photo); return lost ? at('fetch', lost, g.group) : at('car', { t: g.group.pad.t, s: g.group.pad.s + DUTY.car }, g.group); }
  const hover = g.flights.filter((f) => f.state === 'guide' || f.state === 'in').sort((a, b) => a.fuel - b.fuel)[0];
  if (hover) return at(hover.state === 'in' ? 'await' : 'guide', spotOf(hover.pad), hover);
  const list = [];
  const h = holding(g)[0], free = MINE.filter((p) => !flightAt(g, p)).map(spotOf).sort((a, b) => far(a) - far(b))[0];
  if (h && free) list.push({ ...at('call', free, h), cost: far(free) - (h.fuel < 0.45 ? 60 : 0) });
  for (const f of g.flights) {
    if (f.state === 'guests') { const q = f.people[f.people.length - 1]; list.push({ ...at('door', { t: q.t - 1, s: q.s - 1.2 }, f), cost: Math.hypot(q.t - me.t, q.s - me.s) }); }
    if (f.state === 'ready' && !airBusy(g, f)) list.push({ ...at('off', spotOf(f.pad), f), cost: far(spotOf(f.pad)) - (free ? 0 : 50) });
  }
  return list.sort((a, b) => a.cost - b.cost)[0] || at('wait', spotOf(MINE[1]));
}

// --- Words and the mission ------------------------------------------------------------------------------------------------------------
const HINT = {
  call: 'To the yellow cube of a free pad: call the next one in', await: 'It is coming: stay at the cube', guide: 'Wave it over the ring, then hold the signal for down', door: 'Fetch the guests at the door, round the nose',
  car: 'Walk ahead to the limousine, not too fast', fetch: 'Somebody is taking photographs: go back for them', off: 'To the cube: clear it for take-off while the approach is empty', wait: 'All quiet over the lake'
};
const START = { ...lagoAt(MINE[1].t - 6, MINE[1].s - 19), heading: FACING };
const step = (id, title, over) => ({
  id, title,
  check(_ctx, state) {
    const g = state.game, n = nextJob(g), q = lagoAt(n.t, n.s), all = DUTY.flights.length;
    return { done: g.done || over(g), progress: clamp((g.gone + g.left) / all, 0, 1), target: n.kind === 'wait' || g.guiding || Math.hypot(n.t - g.me.t, n.s - g.me.s) < 5 ? null : q, // (no pillar of light before one's eyes)
      hint: HINT[n.kind],
      text: msg('{n} of {b} landed · {h} waiting in the air', '{n} von {b} gelandet · {h} warten in der Luft', { n: g.landed, b: all, h: holding(g).length }) };
  }
});
export const HELIPORT_MISSION = {
  id: HELIPORT_ID, rules: 1, board: 'wef-heliport-1',
  title: 'Marshaller at the Lago heliport',
  intro: 'The summit is on, and everybody who matters comes by helicopter. You have the yellow vest and four rings in the snow. Stand at a yellow cube and call the next one in, then guide it with your arms: the movement keys push it left, right, away and towards you, holding Space brings it down. On the ring’s middle, slowly! Then fetch the guests at the door and lead them round the nose to their limousine; never behind the machine, there is the tail rotor. Clear it for take-off only while nobody is on the approach. And do not let anybody circle until the fuel runs out.',
  mode: 'person', season: 'winter', event: 'wef', time: 'midday', features: ['lago'],
  scoreMode: true, scoreUnit: 'pts', score: (state) => state.game.points,
  medals: { gold: 12500, silver: 6000, bronze: 3000 },
  colour: '#f2c81d', icon: 'helicopter',
  finish: 'The last limousine turns onto the lake road. The snow settles, and nobody has said thank you, but one of the bodyguards nods. From him, that is a medal.',
  start: START, props: [],
  createState() { return { game: createDuty(), sig: { x: 0, y: 0, down: 0 } }; },
  update(ctx, state) {
    if (ctx.mode !== 'person' || !(ctx.t > 0)) return;
    stepDuty(state.game, toField(ctx.x, ctx.z), state.sig, Math.min(ctx.dt || 0, 0.1));
  },
  summary(state) {
    const g = state.game;
    return [msg('{n} landed, {p} of them on the spot · {q} guests in their cars · {a} sent away · best multiplier ×{x}', '{n} gelandet, {p} davon auf den Punkt · {q} Gäste im Auto · {a} ausgewichen · bester Multiplikator ×{x}', { n: g.landed, p: g.perfect, q: g.guests, a: g.left, x: g.best })];
  },
  objectives: [step('first', 'The first two', (g) => g.landed + g.left >= 2), step('rush', 'The sky fills up', (g) => g.landed + g.left >= 6), step('last', 'The last ones', () => false)]
};
export const HELIPORT_MISSIONS = [HELIPORT_MISSION];
