import { msg } from './messages.js';
import { mulberry32 } from './missions-data-work.js';
import { createStreak, lose, multiplier, raise } from './missions-data-snowwork.js';

// js/missions-data-alpenrosen.js
// Alpenrosen below the Strelaberg: the rules, three.js-free (js/missions-alpenrosen.js is the runtime,
// tests/missions-alpenrosen.test.mjs plays them with bots).
//
// A bouquet of up to eighteen sprigs from the open slope west of the house at Strelapassweg 3 (about 2110 m), while a thunderstorm
// comes over the Weissfluh:
//   the eye      at a bush one kneels down and has its five to seven trusses before one. Best is the truss just opening (dark
//                buds in the middle, the first bells open round them): it lasts in the vase. In full bloom is good; closed is too
//                early; faded, or with the pale gall of the Alpenrosen fungus, is a mistake. A bumblebee is let finish first
//   the hand     the wind shakes the bush: one cuts in the lull, else the stem tears
//   the rule     never more than half of a bush. The slope's other flowers are protected: photographed, not picked
//   the storm    between flash and thunder lie three seconds a kilometre. The further out, the fresher the bushes and the longer
//                the way back. In the rain the sprigs go one by one; when the hair stands on end one crouches, at once
//
// What may be picked: the canton of Graubünden's list of protected plants (ANU-404-82d, 21.7.2023) names Männertreu,
// Edelweiss, Türkenbund and Alpen-Akelei, not the two Alpenrosen; its sheet "Nachhaltiges Pflücken" (ANU-404-76, 9.2024) asks
// for at most half of a plant's flowers and a third of the plants. The bushes and the flowers stand where the game puts them.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(m))} m`);

export const ROSE = {
  field: { x0: -1730, x1: -1390, z0: -1262, z1: -1172 },
  hut: { x: -1327.5, z: -1266.5, r: 4.5 }, // before the door of the house at Strelapassweg 3
  bushes: 96, goal: 18,
  reach: 1.75, // m from the bush's middle
  cutS: 0.42, pullS: 0.5, // s: the blades close, the sprig goes into the bouquet
  view: 0.75, // rad: the eye stands this far round the bush from the one who kneels
  calm: 0.42, // the wind (0..1) up to which a cut is clean
  points: { opening: 100, open: 60, white: 260, bud: 15, torn: 15 },
  photo: { reach: 2.1, points: 90, s: 0.9 },
  forbidden: 150, // a protected flower picked
  streakS: 34,
  storm: { from: 9, at: 180, over: 250 }, // km at the start; s: when the rain is there, when it is over one's head
  kmS: 3, // s a kilometre
  rainS: 7, // s a sprig lasts in the rain
  tingle: { every: 13, first: 9, warnS: 2.1, holdS: 1.1, lose: 3, stunS: 1.6 },
  dry: 45, // points a sprig brought in dry
  seed: 0x5a7e1a
};
export const ROSE_START = { x: -1337, z: -1262, heading: Math.atan2(-1420 + 1337, -1226 + 1262) };
/** The states of a truss; `good`: it raises the multiplier */
export const TRUSSES = { opening: { good: 1 }, open: { good: 0.5 }, white: { good: 1 }, bud: { good: 0 }, faded: { bad: true }, gall: { bad: true } };
/** The protected flowers: [name, x, z] about; found on the way */
export const RARE = [
  { id: 'nigritella', x: -1438, z: -1236 }, { id: 'lily', x: -1512, z: -1192 }, { id: 'edelweiss', x: -1560, z: -1252 },
  { id: 'nigritella', x: -1622, z: -1216 }, { id: 'columbine', x: -1668, z: -1184 }, { id: 'edelweiss', x: -1704, z: -1246 }
];
export const RARE_NAMES = { nigritella: ['Black vanilla orchid', 'Männertreu'], lily: ['Martagon lily', 'Türkenbund'], edelweiss: ['Edelweiss', 'Edelweiss'], columbine: ['Alpine columbine', 'Alpen-Akelei'] };
export const rareName = (id) => msg(...RARE_NAMES[id]);

const distHut = (x, z) => Math.hypot(x - ROSE.hut.x, z - ROSE.hut.z);

/** The bushes with their trusses: the places are the same every run, what blooms where is `seed`'s */
export function createBushes(seed = 1, R = ROSE) {
  const where = mulberry32(R.seed), rnd = mulberry32(seed), out = [], f = R.field;
  for (let tries = 0; out.length < R.bushes && tries < 4000; tries++) {
    // (in clumps, as they grow)
    const cx = f.x0 + where() * (f.x1 - f.x0), cz = f.z0 + where() * (f.z1 - f.z0), n = 2 + Math.floor(where() * 4);
    for (let k = 0; k < n && out.length < R.bushes; k++) {
      const a = where() * Math.PI * 2, d = 1.4 + where() * 3.4, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, size = 0.85 + where() * 0.45, yaw = where() * 6.28;
      if (out.some((b) => Math.hypot(b.x - x, b.z - z) < 2.3) || RARE.some((r) => Math.hypot(r.x - x, r.z - z) < 2.2)) continue;
      out.push({ i: out.length, x: +x.toFixed(2), z: +z.toFixed(2), size: +size.toFixed(2), yaw, heads: [], cut: 0 });
    }
  }
  for (const b of out) {
    // (lower and nearer the sun has been at them longer: further out more are just opening)
    const far = clamp((distHut(b.x, b.z) - 70) / 300, 0, 1), n = 5 + Math.floor(rnd() * 3), late = rnd() < 0.42 - 0.25 * far, turn = rnd() * 6.28;
    for (let k = 0; k < n; k++) {
      const u = rnd(), q = late ? 0.12 : 0.24 + 0.22 * far;
      let kind = u < q ? 'opening' : u < q + 0.24 ? 'open' : u < q + 0.36 ? 'bud' : u < q + (late ? 0.74 : 0.52) ? 'faded' : 'gall';
      if (kind === 'opening' && far > 0.5 && rnd() < 0.05) kind = 'white';
      const a = turn + k * 2.4, r = 0.43 * Math.sqrt((k + 0.45) / n);
      b.heads.push({ k, kind, x: Math.cos(a) * r * b.size, z: Math.sin(a) * r * b.size, y: (0.56 - 0.62 * r * r + 0.05 * rnd()) * b.size, bee: kind !== 'bud' && kind !== 'faded' && rnd() < 0.2 ? 2 + rnd() * 5 : 0, state: 'on' });
    }
  }
  return out;
}

export function createRoses(seed = Math.floor(Math.random() * 1e9)) {
  return {
    t: 0, seed, bushes: createBushes(seed), rare: RARE.map((r, i) => ({ ...r, i, state: 'on' })), points: 0, sprigs: [], streak: createStreak(5, ROSE.streakS),
    at: null, sel: null, act: null, photo: null, wind: 0, km: ROSE.storm.from, next: 9, flash: null, heard: null, rain: 0, wet: 0,
    tingle: null, tingleT: ROSE.tingle.first, crouch: false, stun: 0, clean: 0, torn: 0, wrong: 0, picked: 0, photos: 0, lost: 0, home: 0, dry: 0, over: false, events: []
  };
}
/** How far off the storm is (km) after `t` s; the wind (0..1), its gusts longer and closer together the nearer it is */
export const stormKm = (t, R = ROSE) => R.storm.from * Math.pow(clamp(1 - t / R.storm.at, 0, 1), 0.85);
export function windAt(t, R = ROSE) {
  const near = clamp(t / R.storm.at, 0, 1), a = Math.sin(t * 1.05) + 0.62 * Math.sin(t * 1.73 + 1.3) + 0.35 * Math.sin(t * 2.9 + 0.4);
  return clamp(0.3 + 0.12 * near + a * (0.2 + 0.09 * near), 0, 1);
}

const ev = (g, kind, o = {}) => g.events.push({ kind, ...o });
export const halfOf = (b) => Math.floor(b.heads.length / 2);
export function nearestOf(list, x, z, reach) {
  let best = null, d = reach;
  for (const b of list) { const q = Math.hypot(b.x - x, b.z - z); if (q < d) { d = q; best = b; } }
  return best;
}
/** What stands before the feet: { bush } or { rare }, or null */
export function before(g, x, z, R = ROSE) {
  const r = nearestOf(g.rare.filter((o) => o.state === 'on'), x, z, R.photo.reach), b = nearestOf(g.bushes, x, z, R.reach);
  return r && (!b || Math.hypot(r.x - x, r.z - z) < Math.hypot(b.x - x, b.z - z)) ? { rare: r } : b ? { bush: b } : null;
}
/** Down on one's knees at the bush before one: where the eye stands decides what lies left and right */
export function kneel(g, bush, x, z) {
  if (g.over || g.stun > 0 || g.rain > 0.02) return false;
  const d = Math.hypot(x - bush.x, z - bush.z) || 1;
  g.at = bush; g.me = { x: (x - bush.x) / d, z: (z - bush.z) / d };
  const c = Math.cos(ROSE.view), s = Math.sin(ROSE.view); g.from = { x: g.me.x * c + g.me.z * s, z: g.me.z * c - g.me.x * s };
  g.sel = null; pick(g, bush.heads.filter((h) => h.state === 'on').sort((p, q) => Math.hypot(...lie(g, p)) - Math.hypot(...lie(g, q)))[0]);
  ev(g, 'kneel');
  return true;
}
export function rise(g) { if (g.at && !g.act) { g.at = null; g.sel = null; ev(g, 'rise'); } }
/** A truss as one sees it from where one kneels: [to the right, up the picture] */
export const lie = (g, h) => [h.x * g.from.z - h.z * g.from.x, -(h.x * g.from.x + h.z * g.from.z) + h.y * 0.5];
function pick(g, h) { g.sel = h || null; }
/** To the next truss in a direction (right, up) */
export function look(g, dx, dy) {
  if (!g.at || g.act || !g.sel) return;
  const [x0, y0] = lie(g, g.sel), L = Math.hypot(dx, dy) || 1;
  let best = null, cost = 1e9;
  for (const h of g.at.heads) {
    if (h === g.sel || h.state !== 'on') continue;
    const [x, y] = lie(g, h), along = ((x - x0) * dx + (y - y0) * dy) / L, side = Math.abs((x - x0) * dy - (y - y0) * dx) / L, c = along + side * 1.7;
    if (along > 0.03 && side < along * 2.4 && c < cost) { cost = c; best = h; }
  }
  if (best) { pick(g, best); ev(g, 'look'); }
}
/** The key at a bush: the blades close */
export function cut(g, R = ROSE) {
  if (!g.at || g.act || !g.sel || g.sel.state !== 'on') return;
  if (g.at.cut >= halfOf(g.at)) { ev(g, 'half'); return; }
  g.act = { h: g.sel, t: 0, gust: 0, done: false };
  ev(g, 'blades');
  void R;
}
function snip(g, a, R) {
  const h = a.h, b = g.at, k = g.streak, wrong = (kind) => { g.wrong++; ev(g, kind, { lost: lose(k) }); };
  b.cut++; g.picked++; h.state = 'cut';
  if (h.bee > 0) { h.bee = 0; wrong('bee'); g.sprigs.push({ kind: h.kind, got: 0 }); return; }
  if (TRUSSES[h.kind].bad) { h.state = 'gone'; g.picked--; wrong(h.kind); return; }
  const torn = a.gust > R.calm;
  let got;
  if (torn) { g.torn++; got = R.points.torn; k.level = Math.max(0, k.level - 1); ev(g, 'torn', { got }); } else {
    g.clean++;
    got = R.points[h.kind] * multiplier(k);
    if (TRUSSES[h.kind].good) raise(k, TRUSSES[h.kind].good);
    ev(g, 'cut', { of: h.kind, got });
  }
  g.points += got;
  g.sprigs.push({ kind: h.kind, got, torn });
}
/** A protected flower: photographed, or (`pickIt`) picked, which is forbidden */
export function shoot(g, r, R = ROSE) { if (r.state !== 'on' || g.photo || g.over) return; g.photo = { r, t: 0 }; void R; }
export function pickRare(g, r, R = ROSE) { if (r.state !== 'on' || g.photo) return; r.state = 'gone'; g.wrong++; g.points = Math.max(0, g.points - R.forbidden); ev(g, 'forbidden', { id: r.id, cost: R.forbidden, lost: lose(g.streak) }); }

/** One step. `me`: { x, z, moving (m/s), crouch (held) } */
export function stepRoses(g, me, dt, R = ROSE) {
  if (g.over) return;
  const k = g.streak, S = R.storm;
  g.t += dt; g.km = stormKm(g.t, R); g.wind = windAt(g.t, R);
  if (g.sprigs.length || g.photos) { if (k.left > 0 && (k.left -= dt) <= 0) lose(k); }
  if (g.stun > 0) g.stun -= dt;
  // --- the storm: a flash, and three seconds a kilometre later its thunder
  g.next -= dt;
  if (g.next <= 0 && g.t < S.at - 4 && !g.flash) { g.next = 9 + 5 * g.km / S.from; g.flash = { km: Math.max(0.35, g.km), t: 0 }; ev(g, 'flash', { km: g.flash.km }); }
  if (g.flash && (g.flash.t += dt) >= g.flash.km * R.kmS) { g.heard = { km: g.flash.km, t: g.t }; ev(g, 'thunder', { km: g.flash.km }); g.flash = null; }
  const wasRain = g.rain; g.rain = clamp((g.t - S.at) / 9, 0, 1);
  if (g.rain > 0 && !wasRain) { ev(g, 'rain'); if (g.at) { g.act = null; g.at = null; g.sel = null; ev(g, 'rise'); } }
  // --- at the bush
  if (g.at) {
    for (const h of g.at.heads) if (h.bee > 0 && !(g.act && g.act.h === h)) { h.bee -= dt; if (h.bee <= 0) { h.bee = 0; ev(g, 'beeOff', { k: h.k }); } }
    const a = g.act;
    if (a) {
      a.t += dt;
      if (!a.done) { a.gust = Math.max(a.gust, g.wind); if (a.t >= R.cutS) { a.done = true; snip(g, a, R); } } else if (a.t >= R.cutS + R.pullS) {
        g.act = null;
        if (g.sprigs.length >= R.goal) { rise(g); ev(g, 'full'); } else if (g.at.cut >= halfOf(g.at)) { rise(g); ev(g, 'enough'); } else { const next = g.at.heads.filter((h) => h.state === 'on').sort((p, q) => Math.hypot(p.x - a.h.x, p.z - a.h.z) - Math.hypot(q.x - a.h.x, q.z - a.h.z))[0]; if (next) pick(g, next); else rise(g); }
      }
    }
  }
  if (g.photo) {
    const p = g.photo; p.t += dt;
    if (p.t >= R.photo.s) { p.r.state = 'shot'; g.photo = null; g.photos++; const got = R.photo.points * multiplier(k); g.points += got; raise(k, 0.5); ev(g, 'photo', { id: p.r.id, got }); }
  }
  // --- in the rain
  const home = Math.hypot(me.x - R.hut.x, me.z - R.hut.z) <= R.hut.r;
  if (g.rain > 0 && !home) {
    g.wet += dt;
    if (g.wet >= R.rainS && g.sprigs.length) { g.wet = 0; drop(g, 1); }
    // (the charge in the air: the feet together and down, at once)
    const T = R.tingle;
    if (!g.tingle && (g.tingleT -= dt) <= 0) { g.tingle = { t: 0, low: 0 }; ev(g, 'tingle'); }
    if (g.tingle) {
      const q = g.tingle; q.t += dt; q.low = me.crouch && me.moving < 0.6 ? q.low + dt : 0;
      if (q.t >= T.warnS + T.holdS) { const safe = q.low >= T.holdS * 0.8; g.tingle = null; g.tingleT = T.every; if (safe) { const got = 40 * multiplier(k); g.points += got; ev(g, 'strike', { safe, got }); } else { g.stun = T.stunS; drop(g, T.lose); lose(k); ev(g, 'strike', { safe }); } }
    }
  }
  if (g.t >= S.over && !home) { g.over = true; ev(g, 'over'); }
}
function drop(g, n) { for (let i = 0; i < n && g.sprigs.length; i++) { const s = g.sprigs.pop(); g.points = Math.max(0, g.points - s.got); g.lost++; } ev(g, 'drop', { n }); }
/** In through the door */
export function bringHome(g, R = ROSE) {
  if (g.home) return;
  g.home = g.t; g.dry = g.rain > 0 ? 0 : g.sprigs.length * R.dry; g.points += g.dry;
  ev(g, 'home', { dry: g.dry });
}
export const rosesScore = (g) => Math.round(g.points);

const fail = (g) => (g.over ? { done: false, fail: 'The storm is over you: you crouch in a hollow until it has passed, and the bouquet is gone.', text: '', progress: 0, target: null, hint: null } : null);
const count = (g) => msg('Bouquet {n}/{of}', 'Strauss {n}/{of}', { n: g.sprigs.length, of: ROSE.goal });
export const canGoHome = (g) => g.sprigs.length >= ROSE.goal || g.rain > 0;
function pickHint(ctx, g) {
  if (g.at) {
    const h = g.sel;
    if (!h) return null;
    if (g.at.cut >= halfOf(g.at)) return 'Half stays on the bush: on to the next';
    if (h.bee > 0) return 'A bumblebee: let it finish';
    return g.wind > ROSE.calm ? 'Wait for the lull' : null;
  }
  const b = before(g, ctx.x, ctx.z);
  if (b?.rare) return msg('{name|t}: protected', '{name|t}: geschützt', { name: rareName(b.rare.id) });
  if (b?.bush) return b.bush.cut >= halfOf(b.bush) ? 'Half stays on the bush: on to the next' : 'Kneel down at the bush: Space';
  if (g.km < 3.2) return 'Less than ten seconds to the thunder: back to the house';
  return null;
}

export const ALPINE_ROSES_MISSION = {
  id: 'alpine-roses',
  board: 'alpine-roses-2', // (another game, a new list: supabase/migrations/20261224170000_outdoor_2.sql)
  rules: 2,
  title: 'Alpine roses below the Strelaberg',
  intro: 'July below the Strelaberg, the Alpenrosen are out, and over the Weissfluh it is getting dark. Up to eighteen sprigs for the table: kneel at a bush with Space and take the trusses that are just opening, dark buds in the middle, the first bells round them. Cut in the lull of the wind, and leave half of every bush. Edelweiss, Männertreu, Türkenbund and columbine are protected: only photograph them. The best bushes are the farthest out. Count from the flash to the thunder: three seconds are a kilometre, and you want to be back at the house before it.',
  mode: 'person',
  season: 'summer',
  time: 'midday',
  weather: 'fair',
  features: ['alpineRoses'],
  props: [],
  colour: '#e0457b',
  icon: 'flower',
  scoreMode: true,
  scoreUnit: 'pts',
  medals: { gold: 5800, silver: 3900, bronze: 1600 },
  finish: 'The door shuts, the first gust rattles the shutters. The bouquet stands in a jar on the table, and half of its buds will only open tomorrow.',
  start: ROSE_START,
  createState() { return { game: createRoses() }; },
  score: (state) => rosesScore(state.game),
  objectives: [
    {
      id: 'pick', title: 'Cut a bouquet, up to eighteen sprigs',
      check(ctx, { game: g }) {
        const near = Math.hypot(ctx.x - ROSE.hut.x, ctx.z - ROSE.hut.z) <= ROSE.hut.r;
        // (whoever turns back early is home with what there is)
        if (!fail(g) && near && g.sprigs.length >= 3) return { done: true, progress: g.sprigs.length / ROSE.goal, text: count(g), target: null, hint: null };
        const f = ROSE.field, out = ctx.x > f.x1 + 6 && !g.sprigs.length;
        return fail(g) || { done: canGoHome(g), progress: g.sprigs.length / ROSE.goal, text: msg('Bouquet {n}/{of} · {d} to the house', 'Strauss {n}/{of} · {d} bis zum Haus', { n: g.sprigs.length, of: ROSE.goal, d: fmtDist(distHut(ctx.x, ctx.z)) }), target: out ? { x: -1420, z: -1226, r: 5 } : null, hint: pickHint(ctx, g) };
      }
    },
    {
      id: 'home', title: 'Back to the house before the storm',
      check(ctx, { game: g }) {
        const d = distHut(ctx.x, ctx.z), done = d <= ROSE.hut.r;
        if (done && !g.over) bringHome(g);
        return fail(g) || { done, progress: null, text: msg('Bouquet of {n} · {d} to the house', 'Strauss mit {n} Zweigen · {d} bis zum Haus', { n: g.sprigs.length, d: fmtDist(d) }), target: { ...ROSE.hut, r: 3 }, hint: g.tingle ? 'Your hair stands on end: crouch, hold Space!' : g.rain > 0 ? 'The rain takes the blossoms: run' : null };
      }
    }
  ],
  summary({ game: g }) {
    return [
      msg('{n} sprigs, {c} cut cleanly, {w} mistakes · {p} photos · best multiplier ×{m}', '{n} Zweige, {c} sauber geschnitten, {w} Fehlgriffe · {p} Fotos · bester Multiplikator ×{m}', { n: g.sprigs.length, c: g.clean, w: g.wrong, p: g.photos, m: g.streak.best }),
      g.dry ? msg('Home dry +{d}', 'Trocken daheim +{d}', { d: g.dry }) : msg('{l} sprigs lost in the storm', '{l} Zweige im Gewitter verloren', { l: g.lost })
    ];
  }
};
export const ALPENROSEN_MISSIONS = [ALPINE_ROSES_MISSION];
