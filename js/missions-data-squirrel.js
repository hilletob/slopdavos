import { msg } from './messages.js';
import { mulberry32 } from './missions-data-work.js';
import { createStreak, lose, multiplier, raise } from './missions-data-snowwork.js';

// js/missions-data-squirrel.js
// The squirrels at the Eichhörnliplatz on the Davosersee: the rules, three.js-free (js/missions-squirrel.js is the runtime,
// tests/missions-squirrel.test.mjs plays them with bots).
//
// Real: OpenStreetMap has the "Eichhörnliplatz" on the Seepromenade (n8518492990, tourism=attraction); Davos' squirrels are
// used to people, along the Hohe Promenade they are fed by hand (graubuenden.ch), best with hazelnuts in their shells. In the
// mountains many are dark brown to black instead of red. The nutcracker of these woods takes every nut that is left lying.
//
//   throwing   each squirrel dares to come as near as it trusts one. A nut just outside that line wins the most trust, one too
//              far out little, one inside it nobody fetches, and then the nutcracker comes for it
//   the hand   who trusts enough comes for the nut in one's hand, in short runs. Where it stops it looks: the hand must be still
//   the walk   people pass with a dog. Asked in time they wait, else everything is up the trees
//   friends    six live here, each with its own coat and its own courage: the first nut from the hand counts most
//
// The game's: the six, their trees, the walkers and the points. World frame: js/davos-frame.js.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clock = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;

export const EICHHOERNLIPLATZ = { x: 1966.7, z: -2550.8 };
// (the path past the place, OSM w64282569 "Seepromenade")
export const PATH = [1901.4, -2487.6, 1947.1, -2513.2, 1958.3, -2557, 1978.4, -2582.2, 1988.9, -2595.4, 1996.4, -2606.7];
export const SQ = {
  start: { x: 1954.4, z: -2540.4, heading: 2.88 },
  place: { x: 1956.6, z: -2549.5, r: 20 },
  seconds: 210, nuts: 30,
  throwMin: 1.4, throwMax: 12, chargeS: 1.15, flyS: 0.75, // m, s from nothing to full (and back)
  band: 1.25, // m outside the line it dares to: the best place for a nut
  dare: (trust) => 0.8 + 8.6 * (1 - trust), // m
  near: 0.25, far: 0.09, handAt: 0.7, // trust a well laid and a far nut bring; from here it comes to the hand
  see: 13, run: 2.7, eatS: 2.3, crackerS: 3.4, crackerFly: 1.5,
  walk: 1.5, scareR: 9, // m/s one may walk near them; m
  hand: { step: 0.85, stop: [0.7, 1.15], speed: 1.5, loose: 1.1, look: 0.74, takeS: 1.3, drift: 1.9, tip: 1.9, push: 4.2 },
  dog: { first: 48, every: 62, from: 34, speed: 1.35, scare: 9.5, ask: [11, 32], waitS: 13 },
  points: { near: 35, far: 10, friend: 260, again: 90, asked: 40, all: 400 }
};
/** The six: the coat (js/squirrel.js COATS: from fox red to near black, no two alike), how brave, the tree it lives in */
export const SQUIRRELS = [
  { name: 'Füchsli', coat: 'red', brave: 1.25, tree: { x: 1948.6, z: -2539 } }, { name: 'Kohle', coat: 'black', brave: 1.0, tree: { x: 1964.4, z: -2538.4 } },
  { name: 'Haselmus', coat: 'brown', brave: 1.1, tree: { x: 1967.6, z: -2549.6 } }, { name: 'Zapfen', coat: 'dark', brave: 0.9, tree: { x: 1952.2, z: -2561.4 } },
  { name: 'Rüebli', coat: 'carrot', brave: 0.85, tree: { x: 1946.8, z: -2551.6 } }, { name: 'Schatten', coat: 'umber', brave: 0.78, tree: { x: 1968.8, z: -2561 } }
];

export function createSquirrels(seed = Math.floor(Math.random() * 1e9)) {
  const rnd = mulberry32(seed);
  return {
    seed, rnd, t: 0, points: 0, nuts: SQ.nuts, streak: createStreak(3, 1e9), friends: 0, fed: 0, stolen: 0, scared: 0, good: 0, charge: -1, chargeDir: 1,
    list: SQUIRRELS.map((s, i) => ({ i, ...s, x: s.tree.x, z: s.tree.z, h: 5, trust: 0.06 + 0.1 * rnd() * s.brave, state: 'tree', t: 1 + 1.6 * i * (0.7 + 0.5 * rnd()), heading: 0, hop: 0, nut: null, friend: false, tx: 0, tz: 0, speed: 0 })),
    lying: [], ids: 0, hand: null, cracker: null, dog: { state: 'away', t: SQ.dog.first, s: 0, asked: false }, done: false, me: { x: SQ.start.x, z: SQ.start.z, heading: SQ.start.heading, speed: 0 }, events: []
  };
}
const ev = (g, kind, o = {}) => g.events.push({ kind, ...o });
const earn = (g, n) => { const got = Math.round(n * multiplier(g.streak)); g.points += got; return got; };
const down = (s) => !['tree', 'flee', 'climb'].includes(s.state);

/** The one a nut is meant for: nearest to where one looks */
export function chosen(g, me = g.me) {
  let best = null, bs = 1.15;
  for (const s of g.list) { if (!down(s) || s.state === 'leave' || s.state === 'down') continue; const a = Math.atan2(s.x - me.x, s.z - me.z) - me.heading, off = Math.abs(a - Math.round(a / 6.283185) * 6.283185) + dist(s, me) * 0.012; if (off < bs) { bs = off; best = s; } }
  return best;
}
export const reachOf = (c) => SQ.throwMin + (SQ.throwMax - SQ.throwMin) * clamp(c, 0, 1);
/** The share of the bar where a nut lies best for it: [from, to] */
export const bandFor = (s) => { const f = (d) => clamp((d - SQ.throwMin) / (SQ.throwMax - SQ.throwMin), 0, 1), d = SQ.dare(s.trust); return [f(d), Math.max(f(d) + 0.05, f(d + SQ.band))]; };

export function wind(g) { if (g.done || g.hand || g.nuts <= 0 || g.charge >= 0) return false; g.charge = 0; g.chargeDir = 1; return true; }
/** The nut away: as far as the bar stands, towards the one it is meant for */
export function toss(g, me = g.me) {
  if (g.charge < 0) return null;
  const c = g.charge, s = chosen(g, me), a = s ? Math.atan2(s.x - me.x, s.z - me.z) : me.heading, d = reachOf(c) * (1 + 0.03 * (g.rnd() - 0.5));
  g.charge = -1; g.nuts--;
  const nut = { id: ++g.ids, x: me.x + Math.sin(a) * d, z: me.z + Math.cos(a) * d, fromX: me.x, fromZ: me.z, fly: SQ.flyS, t: 0, by: null, meant: s?.i ?? null, d };
  g.lying.push(nut); ev(g, 'toss', { nut });
  return nut;
}
/** The hand out, low: whoever trusts comes. false puts it away */
export function handOut(g, on) {
  if (on && !g.hand && !g.done && g.nuts > 0) { g.charge = -1; g.hand = { x: 0, v: 0, t: 0, who: null, off: 0, seed: g.rnd() * 60 }; ev(g, 'hand'); return true; }
  if (!on && g.hand) { const s = g.hand.who; g.hand = null; if (s && s.state !== 'take') { s.state = 'about'; s.t = 2; } ev(g, 'handIn'); return true; }
  return false;
}
/** The people with the dog asked to wait */
export function ask(g) {
  const D = g.dog, d = dogDist(g);
  if (D.state !== 'walks' || D.asked || d < SQ.dog.ask[0] || d > SQ.dog.ask[1] || D.s > dogAt()) return false;
  D.asked = true; D.state = 'waits'; D.t = SQ.dog.waitS; g.points += SQ.points.asked; ev(g, 'asked', { got: SQ.points.asked }); return true;
}
// The dog's way: along the path from the lake's north towards the place and on
const WAY = (() => { const s = [0]; for (let i = 2; i < PATH.length; i += 2) s.push(s.at(-1) + Math.hypot(PATH[i] - PATH[i - 2], PATH[i + 1] - PATH[i - 1])); return s; })();
export function alongPath(s, out = {}) {
  let i = 1; while (i < WAY.length - 1 && WAY[i] < s) i++;
  const k = clamp((s - WAY[i - 1]) / (WAY[i] - WAY[i - 1]), 0, 1), ax = PATH[i * 2 - 2], az = PATH[i * 2 - 1], bx = PATH[i * 2], bz = PATH[i * 2 + 1];
  out.x = ax + (bx - ax) * k; out.z = az + (bz - az) * k; out.heading = Math.atan2(bx - ax, bz - az); return out;
}
const PLACE_S = (() => { let best = 0, d = 1e9; for (let s = 0; s < WAY.at(-1); s += 0.5) { const p = alongPath(s), q = dist(p, SQ.place); if (q < d) { d = q; best = s; } } return best; })();
export const dogAt = () => PLACE_S;
export const dogDist = (g) => (g.dog.state === 'away' ? Infinity : dist(alongPath(g.dog.s), SQ.place));

function flee(g, s, why) {
  if (s.state === 'flee' || s.state === 'tree') return;
  if (g.hand?.who === s) g.hand.who = null;
  if (s.nut) { s.nut.by = null; s.nut = null; }
  s.state = 'flee'; s.t = 0; if (why !== 'dog') { s.trust = Math.max(0, s.trust - 0.14); }
  g.scared++; ev(g, 'fled', { s, why });
}
function feed(g, s, nut) {
  const D = dist(nut, { x: nut.fromX, z: nut.fromZ }), dare = SQ.dare(s.trust), well = D <= dare + SQ.band;
  if (well) { raise(g.streak, 0.25); g.good++; } else g.streak.level = Math.max(0, g.streak.level - 0.25);
  const got = earn(g, well ? SQ.points.near : SQ.points.far);
  s.trust = clamp(s.trust + (well ? SQ.near : SQ.far) * (0.65 + 0.35 * s.brave), 0, 1);
  g.fed++; ev(g, 'fed', { s, well, got, trust: s.trust });
}

function moveTo(s, x, z, v, dt) {
  const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz);
  if (d < 1e-3) { s.speed = 0; return 0; }
  const m = Math.min(d, v * dt); s.x += (dx / d) * m; s.z += (dz / d) * m; s.heading = Math.atan2(dx, dz); s.speed = v; s.hop += v * dt; return d - m;
}
/** One step. me: { x, z, heading, speed }, steer: -1..1 what the hand does against its wobble */
export function stepSquirrels(g, me, dt, steer = 0, S = SQ) {
  if (g.done) return;
  g.t += dt; Object.assign(g.me, me);
  if (g.charge >= 0) { g.charge += (g.chargeDir * dt) / S.chargeS; if (g.charge > 1) { g.charge = 2 - g.charge; g.chargeDir = -1; } if (g.charge < 0) { g.charge = -g.charge; g.chargeDir = 1; } }
  if (g.t >= S.seconds) { g.done = true; if (g.friends === g.list.length) { g.points += S.points.all; ev(g, 'all', { got: S.points.all }); } ev(g, 'done'); return; }
  // --- the nuts
  for (const n of g.lying) {
    if (n.fly > 0) { n.fly -= dt; continue; }
    n.t += dt;
    if (!n.by) {
      // (who dares, sees it and is nearest)
      const dm = dist(n, me); let best = null, bd = S.see;
      for (const s of g.list) { if (s.state !== 'about' || S.dare(s.trust) > dm + 0.25) continue; const d = dist(s, n) - (n.meant === s.i ? 3 : 0); if (d < bd) { bd = d; best = s; } }
      if (best) { best.state = 'fetch'; best.nut = n; n.by = best; } else if (n.t > S.crackerS && !g.cracker) { g.cracker = { n, t: S.crackerFly }; ev(g, 'cracker', { nut: n }); }
    }
  }
  if (g.cracker) {
    const c = g.cracker; c.t -= dt;
    if (c.t <= 0) { if (!c.n.by && g.lying.includes(c.n)) { g.lying.splice(g.lying.indexOf(c.n), 1); g.stolen++; ev(g, 'stolen', { lost: lose(g.streak), nut: c.n }); } g.cracker = null; }
  }
  // --- the hand
  const H = g.hand;
  if (H) {
    H.t += dt;
    if (!H.who) { let bd = 1e9; for (const s of g.list) if (s.state === 'about' && s.trust >= S.handAt) { const d = dist(s, me); if (d < bd) { bd = d; H.who = s; } } if (H.who) { H.who.state = 'come'; H.who.t = S.hand.step * 0.5; H.who.look = false; H.x *= 0.4; ev(g, 'comes', { s: H.who }); } }
    // (the wobble: two slow waves and what one does against it)
    const w = Math.sin(H.t * 1.9 + H.seed) * 0.9 + Math.sin(H.t * 3.3 + H.seed * 2) * 0.55;
    H.v += (w * S.hand.drift + H.x * S.hand.tip + clamp(steer, -1, 1) * S.hand.push - H.v * 2.1) * dt; H.x += H.v * dt;
    const s = H.who; if (!s) H.x = clamp(H.x, -1, 1);
    if (s && Math.abs(H.x) > (s.look || s.state === 'take' ? S.hand.look : S.hand.loose)) { H.x = clamp(H.x, -0.6, 0.6); H.v = 0; ev(g, 'jerk', { lost: lose(g.streak) }); flee(g, s, 'hand'); }
  }
  // --- the dog
  stepDog(g, dt, S);
  // --- the squirrels
  for (const s of g.list) {
    s.t -= dt; const d = dist(s, me);
    if (down(s) && s.state !== 'come' && s.state !== 'take' && Math.abs(me.speed) > S.walk && d < S.scareR * (1.15 - 0.5 * s.trust)) { flee(g, s, 'steps'); continue; }
    s.speed = 0;
    switch (s.state) {
      case 'tree': s.h = 5; if (s.t <= 0 && dogDist(g) > 16) { s.state = 'down'; s.x = s.tree.x; s.z = s.tree.z; } break;
      case 'down': s.h -= 1.9 * dt; if (s.h <= 0) { s.h = 0; s.state = 'about'; s.t = 0; } break;
      case 'about': {
        // (looking about at the edge of what it dares, a few steps to and fro)
        const want = S.dare(s.trust) + 1.3, off = d - want;
        if (s.t <= 0 || Math.abs(off) > 3.2) { const a = Math.atan2(s.tree.x - me.x, s.tree.z - me.z) + (g.rnd() - 0.5) * 0.7, r = want + g.rnd() * 1.4; s.tx = me.x + Math.sin(a) * r; s.tz = me.z + Math.cos(a) * r; s.t = 2.2 + 2.6 * g.rnd(); }
        if (Math.hypot(s.tx - s.x, s.tz - s.z) > 0.15) moveTo(s, s.tx, s.tz, 1.7, dt); else s.heading = Math.atan2(me.x - s.x, me.z - s.z);
        break;
      }
      case 'fetch': { const n = s.nut; if (!g.lying.includes(n)) { s.state = 'about'; s.nut = null; break; } if (moveTo(s, n.x, n.z, S.run, dt) < 0.08) { g.lying.splice(g.lying.indexOf(n), 1); s.nut = null; feed(g, s, n); s.state = 'eat'; s.t = S.eatS; } break; }
      case 'eat': s.heading = Math.atan2(me.x - s.x, me.z - s.z); if (s.t <= 0) { s.state = 'about'; s.t = 0; } break;
      case 'come': {
        if (s.t <= 0) { s.look = !s.look; s.t = s.look ? S.hand.stop[0] + (S.hand.stop[1] - S.hand.stop[0]) * g.rnd() : S.hand.step * (0.75 + 0.5 * g.rnd()); if (s.look) ev(g, 'looks', { s }); }
        if (!s.look) { const hx = me.x + Math.sin(me.heading) * 0.62, hz = me.z + Math.cos(me.heading) * 0.62; if (moveTo(s, hx, hz, S.hand.speed * (0.8 + 0.3 * s.brave), dt) < 0.12) { s.state = 'take'; s.t = S.hand.takeS; s.heading = Math.atan2(me.x - s.x, me.z - s.z); ev(g, 'takes', { s }); } }
        break;
      }
      case 'take': if (s.t <= 0) {
        const first = !s.friend; s.friend = true; s.trust = 1; g.nuts = Math.max(0, g.nuts - 1); if (first) g.friends++;
        ev(g, 'friend', { s, first, got: earn(g, first ? S.points.friend : S.points.again) }); raise(g.streak, 0.5); if (H) { H.who = null; H.x *= 0.3; H.v = 0; } s.state = 'leave'; s.t = 0;
      } break;
      case 'leave': case 'flee': if (moveTo(s, s.tree.x, s.tree.z, s.state === 'flee' ? 5.2 : 2.6, dt) < 0.06) { s.state = 'climb'; } break;
      case 'climb': s.h += 3.4 * dt; if (s.h >= 5) { s.state = 'tree'; s.t = s.friend && s.trust > 0.99 ? 34 + 14 * g.rnd() : 4.5 + 3 * g.rnd(); if (s.friend) s.trust = 0.62; } break;
    }
  }
}
function stepDog(g, dt, S) {
  const D = g.dog, C = S.dog;
  if (D.state === 'away') { D.t -= dt; if (D.t <= 0 && S.seconds - g.t > 22) { D.state = 'walks'; D.s = Math.max(0, PLACE_S - C.from); D.asked = false; ev(g, 'dog'); } return; }
  if (D.state === 'waits') { D.t -= dt; if (D.t <= 0) { D.state = 'walks'; ev(g, 'dogOn'); } return; }
  D.s += C.speed * (D.asked ? 1.5 : 1) * dt;
  const p = alongPath(D.s);
  for (const s of g.list) if (down(s) && dist(s, p) < C.scare * (D.asked ? 0.55 : 1)) flee(g, s, 'dog');
  if (D.s > Math.min(WAY.at(-1) - 0.5, PLACE_S + 38)) { D.state = 'away'; D.t = C.every - 20 + 12 * g.rnd(); }
}

const SQUIRREL_ID = 'squirrel-trail';
export const SQUIRREL_MISSION = {
  id: SQUIRREL_ID,
  rules: 2,
  board: `${SQUIRREL_ID}-2`,
  title: 'The six of the Eichhörnliplatz',
  intro: 'By the Davosersee, where the Seepromenade passes the Eichhörnliplatz, six squirrels live in the larches, red ones and black ones, and none of them knows you yet. Win their trust with hazelnuts: hold Space and let go in the green, just as near as this one dares to come, then a little nearer each time. When it trusts you, Q holds the nut out in your hand, and A/D against its wobble, still as a stone while it looks. If somebody comes with a dog, E asks them to wait. Do not run, and do not leave a nut lying: the nutcracker is watching.',
  mode: 'person',
  season: 'summer',
  time: 'midday',
  features: ['squirrels'],
  scoreMode: true,
  medals: { gold: 5400, silver: 3400, bronze: 1600 },
  colour: '#c0602b',
  icon: 'squirrel',
  finish: 'The last shells fall from the larch. They will know you again tomorrow.',
  start: { ...SQ.start },
  props: [],
  createState() { return { game: createSquirrels() }; },
  score: (state) => Math.max(0, Math.round(state.game.points)),
  summary(state) {
    const g = state.game, names = g.list.filter((s) => s.friend).map((s) => s.name).join(', ');
    return [msg('{n} of 6 ate from your hand{names}', (p) => `${p.n} von 6 haben dir aus der Hand gefressen${p.names}`, { n: g.friends, names: names ? `: ${names}` : '' }),
      msg('{a} nuts laid just right · {b} stolen · {c} times startled', '{a} Nüsse genau richtig gelegt · {b} gestohlen · {c}-mal erschreckt', { a: g.good, b: g.stolen, c: g.scared })];
  },
  objectives: [
    {
      id: 'first', title: 'A first one eats from your hand',
      check(ctx, state) {
        const g = state.game;
        return { done: g.friends > 0 || g.done, ...line(ctx, g) };
      }
    },
    {
      id: 'more', title: 'Make friends with all six',
      check(ctx, state) {
        const g = state.game;
        return { done: g.done, ...line(ctx, g) };
      }
    }
  ]
};
function line(ctx, g) {
  const off = dist(ctx, SQ.place) > SQ.place.r, ready = g.list.some((s) => s.state === 'about' && s.trust >= SQ.handAt), D = g.dog;
  return {
    progress: g.t / SQ.seconds, text: msg('{f} of 6 friends · {n} nuts · {c}', '{f} von 6 Freunden · {n} Nüsse · {c}', { f: g.friends, n: g.nuts, c: clock(SQ.seconds - g.t) }),
    target: off ? { x: SQ.place.x, z: SQ.place.z, r: 6 } : null,
    hint: off ? 'Back to the Eichhörnliplatz' : g.hand ? (g.hand.who ? (g.hand.who.look ? 'It is looking: keep still!' : 'A / D: keep the hand steady') : ready ? null : 'None trusts you enough yet: throw nuts')
      : D.state === 'walks' && !D.asked && D.s < PLACE_S && dogDist(g) < SQ.dog.ask[1] ? 'A dog is coming: E asks them to wait' : ready ? 'One trusts you: Q, the nut in your hand' : null
  };
}
export const SQUIRREL_MISSIONS = [SQUIRREL_MISSION];
