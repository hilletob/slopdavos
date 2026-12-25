import { msg } from './messages.js';
import { fallLine } from './missions-data-heliblast.js';

// js/missions-data-avalancheur.js
// Avalanche control with the Avalancheur (js/missions-data.js spreads AVALANCHEUR_MISSIONS into MISSIONS;
// js/missions-avalancheur.js has its runtime: the launcher, the sight, the shell, the avalanches and what they leave).
// No three.js and no DOM in here (tests/missions-avalancheur.test.mjs plays it with bots over the real terrain).
//
// The story: a morning after a night of snow and wind. The avalanche service of the municipality of Davos has released
// avalanches on purpose since 1957: first with an 8.1 cm mortar, later with a rocket tube and hand charges, since 1987
// with a 12 cm mortar, with charges from the helicopter, with blasting masts and with the Avalancheur, a launcher that
// throws finned arrows by compressed gas (H.-J. Etter, H. Hefti: «Prävention und Rettungsorganisation für öffentliche,
// intensiv genutzte Flächen», Gemeindelawinendienst Davos, ICAR). Where the launcher stands here, on the shoulder south
// of the Salezer Horn, and which slopes are its targets is made up; the slopes themselves are the terrain's (35-50°).
//
// The game: seven snow slopes, ten arrows, four minutes. The sight shows where an arrow would come down in still air. It
// knows nothing of the wind, which pushes the arrow aside all the way (rule: at 500 m, 5 m/s make 15 m; further up the
// flight is longer and it is more than twice that), and which turns every half minute. A slab breaks whole when the arrow goes
// off at its crown; lower down only a part of it goes and the rest wants another arrow. Points by the slope's size, times
// a multiplier that grows with every arrow that releases something and falls back with a miss: the order is the player's
// (small ones first, for the multiplier? or the far ones while the wind is down?). The big one at the top (slope 5) takes the
// one below it along. And for a while two ski tourers are under one of the slopes: no arrow there.
//
// The world frame is js/davos-frame.js: x = E − 2782500, z = 1185500 − N, y = height − 1558.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const AVA_ID = 'lawinen-sprengen';

export const AVA = {
  shells: 10,
  limitS: 240,
  reloadS: 5, // s from the shot until the next arrow is in the tube
  speed: 130, // m/s at the muzzle
  windage: 0.28, // 1/s: how much of the wind's speed pushes the arrow aside, as an acceleration
  g: 9.81,
  elev: [6, 50], // degrees
  muzzle: 1.75, // m over the ground
  full: { across: 0.45, up: 12, down: 15 }, // the crown: the share of the half width, m above and below
  part: { across: 1, up: 26, down: 48 }, // the slope below it
  bull: 6, // m
  share: 0.45, // what a hit too low releases of the slab
  points: { size: [0, 400, 600, 800], bull: 100, shell: 200, second: 5, halt: -300 },
  multMax: 4,
  halfW: [0, 26, 32, 38], // m by the size of the slope
  wind: { every: [24, 34], turn: 4, speed: [2, 9], first: 3 }, // s between two winds, s it takes to turn, m/s
  tourers: { zone: 2, from: 45, to: 88 }, // the zone they cross under, s
  haltR: 70, // m round a slope with people under it: the observer stops the shot
  pathLength: 420
};

/** The launcher, on an open shoulder at 2115 m above the last trees (heading: at the middle of the slopes) */
export const POST = { x: -1300, z: -1300, heading: Math.atan2(-30, -560) };
/** The slopes: the middle of the crown, the fall line's direction there (unit), the size 1-3 */
export const SLOPES = [
  { id: 1, x: -1010, z: -1800, size: 1 },
  { id: 2, x: -1250, z: -1735, size: 1 },
  { id: 3, x: -1350, z: -1800, size: 2 },
  { id: 4, x: -1145, z: -1815, size: 1 },
  { id: 5, x: -1190, z: -2040, size: 3 },
  { id: 6, x: -1470, z: -2000, size: 3 },
  { id: 7, x: -1700, z: -1740, size: 2 }
];

/** The mean fall line round (x, z): a unit vector downhill */
export function downhill(x, z, groundAt, r = 20) {
  let gx = 0, gz = 0;
  for (let i = -r; i <= r; i += 8) for (let j = -r; j <= r; j += 8) {
    gx += groundAt(x + i + 4, z + j) - groundAt(x + i - 4, z + j);
    gz += groundAt(x + i, z + j + 4) - groundAt(x + i, z + j - 4);
  }
  const h = Math.hypot(gx, gz) || 1;
  return { x: -gx / h, z: -gz / h };
}

/** Whether (x, z) lies within `w` m of the polyline */
export function nearPath(path, x, z, w) {
  for (let i = 2; i < path.length; i += 2) {
    const ax = path[i - 2], az = path[i - 1], dx = path[i] - ax, dz = path[i + 1] - az, L2 = dx * dx + dz * dz || 1;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / L2, 0, 1);
    if (Math.hypot(ax + dx * t - x, az + dz * t - z) <= w) return true;
  }
  return false;
}

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function createBlasting(groundAt, seed = 1) {
  const rand = rng(seed);
  const slopes = SLOPES.map((s) => {
    const down = downhill(s.x, s.z, groundAt), path = fallLine(s, groundAt, { length: AVA.pathLength });
    return { ...s, down, halfW: AVA.halfW[s.size], path, left: 1, gone: 0, firedAt: -1, below: [] };
  });
  // (what lies in a slope's way goes along with it)
  for (const s of slopes) for (const o of slopes) if (o !== s && groundAt(o.x, o.z) < groundAt(s.x, s.z) - 40 && nearPath(s.path, o.x, o.z, 24)) s.below.push(o.id);
  const g = {
    groundAt, rand, slopes, t: 0, shells: AVA.shells, reload: 0, shell: null, points: 0, mult: 1, best: 1, over: null,
    shots: 0, misses: 0, bulls: 0, halts: 0, chains: 0, windFrom: { x: 0, z: 0 }, windTo: { x: 0, z: 0 }, windT: 0, windNext: 0,
    wind: { x: 0, z: 0 }, tourers: { on: false, done: false, k: 0 }, events: [], bonus: null
  };
  g.windTo = newWind(g, AVA.wind.first);
  g.wind = { ...g.windTo }; g.windFrom = { ...g.windTo };
  g.windNext = AVA.wind.every[0] + rand() * (AVA.wind.every[1] - AVA.wind.every[0]);
  return g;
}

/** A new wind: mostly across the line of fire, from either side */
function newWind(g, speed = null) {
  const [lo, hi] = AVA.wind.speed, v = speed ?? lo + (hi - lo) * g.rand(), side = g.rand() < 0.5 ? 1 : -1;
  const a = POST.heading + side * (Math.PI / 2 + (g.rand() - 0.5) * 0.9);
  return { x: Math.sin(a) * v, z: Math.cos(a) * v };
}

/** The wind across a line of fire at `yaw` (m/s, positive: pushes to the right) */
export const crossWind = (g, yaw) => g.wind.x * -Math.cos(yaw) + g.wind.z * Math.sin(yaw);

/** The arrow's flight from the launcher: { x, y, z, t, path? } where it meets the ground; `wind` null: still air */
export function flight(groundAt, yaw, elev, wind = null, { dt = 0.06, maxT = 30 } = {}) {
  const s = launch(groundAt, yaw, elev);
  while (s.t < maxT) if (stepShell(s, dt, groundAt, wind)) return s;
  return s;
}
export function launch(groundAt, yaw, elev) {
  const c = Math.cos(elev) * AVA.speed;
  return { x: POST.x, y: groundAt(POST.x, POST.z) + AVA.muzzle, z: POST.z, vx: Math.sin(yaw) * c, vy: Math.sin(elev) * AVA.speed, vz: Math.cos(yaw) * c, t: 0 };
}
/** One step of the arrow; true once it is in the snow (put on the ground) */
export function stepShell(s, dt, groundAt, wind) {
  const h0 = s.y - groundAt(s.x, s.z), x0 = s.x, z0 = s.z;
  if (wind) { s.vx += wind.x * AVA.windage * dt; s.vz += wind.z * AVA.windage * dt; }
  s.x += s.vx * dt; s.z += s.vz * dt; s.y += s.vy * dt - 0.5 * AVA.g * dt * dt; s.vy -= AVA.g * dt; s.t += dt;
  const h1 = s.y - groundAt(s.x, s.z);
  if (h1 > 0 || s.t < 0.2) return false;
  const f = h0 - h1 > 1e-6 ? clamp(h0 / (h0 - h1), 0, 1) : 1;
  s.x = x0 + (s.x - x0) * f; s.z = z0 + (s.z - z0) * f; s.y = groundAt(s.x, s.z);
  return true;
}
/** The elevation (rad) that takes an arrow in still air to `target` (x, z), the flat way round, or null */
export function elevationFor(groundAt, target) {
  const D = Math.hypot(target.x - POST.x, target.z - POST.z), h = groundAt(target.x, target.z) - groundAt(POST.x, POST.z) - AVA.muzzle;
  const A = (AVA.g * D * D) / (2 * AVA.speed * AVA.speed), q = D * D - 4 * A * (A + h);
  return q < 0 ? null : Math.atan((D - Math.sqrt(q)) / (2 * A));
}

/** Where (x, z) lies on a slope: { across (m, positive: to the right seen from below), down (m below the crown) } */
export function onSlope(s, x, z) {
  const dx = x - s.x, dz = z - s.z;
  return { across: dx * -s.down.z + dz * s.down.x, down: dx * s.down.x + dz * s.down.z };
}
/** What an arrow at (x, z) does to a slope: 'bull' | 'full' | 'part' | null */
export function hitOn(s, x, z) {
  const p = onSlope(s, x, z), a = Math.abs(p.across), F = AVA.full, P = AVA.part;
  if (Math.hypot(p.across, p.down) <= AVA.bull) return 'bull';
  if (a <= s.halfW * F.across && p.down >= -F.up && p.down <= F.down) return 'full';
  if (a <= s.halfW * P.across && p.down >= -P.up && p.down <= P.down) return 'part';
  return null;
}
export const nearestSlope = (g, x, z, all = false) => {
  let best = null, bd = Infinity;
  for (const s of g.slopes) { if (!all && s.left <= 0) continue; const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = s; } }
  return best && { slope: best, d: bd };
};

const say = (g, e) => { g.events.push(e); return e; };
/** Which slope has people under it now, or null */
export const blockedSlope = (g) => (g.tourers.on ? g.slopes[AVA.tourers.zone] : null);

/** Fire: { ok } or why not ('reload', 'flying', 'empty', 'halt', 'over') */
export function fire(g, yaw, elev) {
  const no = (why) => { say(g, { kind: 'refused', why }); return { ok: false, why }; };
  if (g.over) return no('over');
  if (g.shell) return no('flying');
  if (g.shells <= 0) return no('empty');
  if (g.reload > 0) return no('reload');
  const b = blockedSlope(g);
  if (b) {
    const at = flight(g.groundAt, yaw, elev), mine = nearestSlope(g, at.x, at.z, true);
    if (mine.slope === b && mine.d < AVA.haltR) {
      g.halts++; g.points = Math.max(0, g.points + AVA.points.halt); g.mult = 1;
      say(g, { kind: 'halt', points: AVA.points.halt });
      return { ok: false, why: 'halt' };
    }
  }
  g.shell = launch(g.groundAt, yaw, elev);
  g.shells--; g.shots++; g.reload = AVA.reloadS;
  say(g, { kind: 'fire' });
  return { ok: true };
}

function release(g, s, kind, share, by = null) {
  const value = Math.round(AVA.points.size[s.size] * share), pts = value * g.mult + (kind === 'bull' ? AVA.points.bull : 0);
  s.left = Math.max(0, s.left - share);
  if (s.left < 0.1) s.left = 0;
  s.gone = 1 - s.left; s.firedAt = g.t;
  g.points += pts;
  say(g, { kind: by ? 'chain' : 'release', hit: kind, slope: s, share, points: pts, mult: g.mult });
}

function impact(g, sh) {
  const hits = g.slopes.filter((s) => s.left > 0).map((s) => [s, hitOn(s, sh.x, sh.z)]).filter(([, h]) => h);
  const rank = { bull: 3, full: 2, part: 1 };
  hits.sort((a, b) => rank[b[1]] - rank[a[1]]);
  say(g, { kind: 'impact', x: sh.x, y: sh.y, z: sh.z, hit: !!hits.length });
  if (!hits.length) {
    g.misses++; g.mult = 1;
    const n = nearestSlope(g, sh.x, sh.z);
    if (n) { const p = onSlope(n.slope, sh.x, sh.z); say(g, { kind: 'miss', slope: n.slope, across: p.across, down: p.down }); }
    return;
  }
  const [s, h] = hits[0], share = h === 'part' ? Math.min(s.left, AVA.share) : s.left;
  if (h === 'bull') g.bulls++;
  release(g, s, h, share);
  if (h !== 'part') for (const id of s.below) { const o = g.slopes.find((q) => q.id === id); if (o.left > 0) { g.chains++; release(g, o, 'full', o.left, s); } }
  if (h !== 'part') { g.mult = Math.min(AVA.multMax, g.mult + 1); g.best = Math.max(g.best, g.mult); }
  else { const p = onSlope(s, sh.x, sh.z); say(g, { kind: 'rest', slope: s, across: p.across, down: p.down }); }
}

/** One frame of the game */
export function stepBlasting(g, dt) {
  if (g.over || dt <= 0) return g;
  g.t += dt;
  g.reload = Math.max(0, g.reload - dt);
  // the wind turns
  g.windNext -= dt;
  if (g.windNext <= 0) {
    g.windFrom = { ...g.wind }; g.windTo = newWind(g); g.windT = 0;
    g.windNext = AVA.wind.every[0] + g.rand() * (AVA.wind.every[1] - AVA.wind.every[0]);
    say(g, { kind: 'wind' });
  }
  g.windT += dt;
  const k = clamp(g.windT / AVA.wind.turn, 0, 1), e = k * k * (3 - 2 * k);
  g.wind.x = g.windFrom.x + (g.windTo.x - g.windFrom.x) * e; g.wind.z = g.windFrom.z + (g.windTo.z - g.windFrom.z) * e;
  // the two on skis
  const T = AVA.tourers, on = g.t >= T.from && g.t < T.to;
  g.tourers.k = clamp((g.t - T.from) / (T.to - T.from), 0, 1);
  if (on !== g.tourers.on) { g.tourers.on = on; if (!on) g.tourers.done = true; say(g, { kind: on ? 'tourers' : 'clear', slope: g.slopes[T.zone] }); }
  if (g.shell) {
    const n = Math.max(1, Math.ceil(dt / 0.02));
    for (let i = 0; i < n && g.shell; i++) if (stepShell(g.shell, dt / n, g.groundAt, g.wind)) { const s = g.shell; g.shell = null; impact(g, s); }
  }
  const left = g.slopes.filter((s) => s.left > 0).length;
  if (!left) end(g, 'clear');
  else if (g.shells <= 0 && !g.shell) end(g, 'empty');
  else if (g.t >= AVA.limitS && !g.shell) end(g, 'time');
  return g;
}
function end(g, why) {
  g.over = why;
  g.bonus = { shells: g.shells * AVA.points.shell, seconds: 0 };
  if (why === 'clear') { g.bonus.seconds = Math.max(0, Math.floor(AVA.limitS - g.t)) * AVA.points.second; g.points += g.bonus.shells + g.bonus.seconds; } else g.bonus.shells = 0;
  say(g, { kind: 'over', why });
}
export const releasedCount = (g) => g.slopes.filter((s) => s.left <= 0).length;

// --- Words ---------------------------------------------------------------------------------------------------------------
/** How far off the crown an arrow came down, as the observer calls it */
export function correction(across, down) {
  const a = Math.round(Math.abs(across)), d = Math.round(Math.abs(down)), parts = [], de = [];
  if (a >= 4) { parts.push(`${a} m too far ${across > 0 ? 'right' : 'left'}`); de.push(`${a} m zu weit ${across > 0 ? 'rechts' : 'links'}`); }
  if (d >= 4) { parts.push(`${d} m too ${down > 0 ? 'low' : 'high'}`); de.push(`${d} m zu ${down > 0 ? 'tief' : 'hoch'}`); }
  return msg(parts.join(', ') || 'just beside it', (p) => p.de.join(', ') || 'knapp daneben', { de });
}
export const AVA_TEXT = {
  release: (e) => (e.share < 0.9 && e.hit === 'part'
    ? msg('Slope {n}: only a part of it went  +{p}', 'Hang {n}: nur ein Teil ist abgegangen  +{p}', { n: e.slope.id, p: e.points })
    : e.hit === 'bull' ? msg('Slope {n}: right on the crown!  +{p}', 'Hang {n}: genau in den Anriss!  +{p}', { n: e.slope.id, p: e.points })
      : msg('Slope {n} is running  +{p}', 'Hang {n} geht ab  +{p}', { n: e.slope.id, p: e.points })),
  chain: (e) => msg('It takes slope {n} along  +{p}', 'Sie reisst Hang {n} mit  +{p}', { n: e.slope.id, p: e.points }),
  miss: (e) => msg('Slope {n}: {c}', 'Hang {n}: {c|t}', { n: e.slope.id, c: correction(e.across, e.down) }),
  tourers: (s) => msg('Two ski tourers below slope {n}: hold your fire there', 'Zwei Skitourengänger unter Hang {n}: dort nicht schiessen', { n: s.id }),
  clear: (s) => msg('Slope {n} is clear again', 'Hang {n} ist wieder frei', { n: s.id }),
  halt: (e) => msg('Stop! There are people below  {p}', 'Halt! Da sind Leute drunter  {p}', { p: e.points }),
  range: (m) => msg('{m} m', '{m} m', { m: Math.round(m) })
};

export const AVALANCHEUR_MISSION = {
  id: AVA_ID,
  rules: 2, // (points; it was judged by time)
  board: 'lawinen-sprengen-2',
  title: 'Avalanche blasting with the Avalancheur',
  get intro() {
    return msg('It has snowed and blown all night, and seven slopes below the Salezer Horn are loaded. You are on duty with the avalanche service, at the Avalancheur: a launcher that throws finned arrows by compressed gas. Aim by dragging or with A/D and W/S, fire with Space, and use the telescope (C). The sight shows where the arrow would land in still air, but the wind pushes it aside: at 500 m, 5 m/s make about 15 m, at the two big slopes higher up more than twice that. Aim at the crown, the dashed line at the top, and the whole slab goes; too low, and only a part of it does. Every slope released raises the multiplier, a miss sets it back. Ten arrows, four minutes. And look before you fire: is anyone below?',
      'Es hat die ganze Nacht geschneit und gestürmt, und unter dem Salezer Horn sind sieben Hänge geladen. Du hast Dienst beim Lawinendienst, am Avalancheur: Er verschiesst Pfeile mit Leitwerk, mit Druckgas. Ziele durch Ziehen oder mit A/D und W/S, feuere mit Space, und schau durchs Fernrohr (C). Das Visier zeigt, wo der Pfeil bei Windstille landet. Der Wind drückt ihn aber zur Seite: Auf 500 m machen 5 m/s etwa 15 m aus, bei den zwei grossen Hängen weiter oben mehr als doppelt so viel. Triff den Anriss, die gestrichelte Linie ganz oben, dann geht das ganze Schneebrett; zu tief, und nur ein Teil kommt. Jeder ausgelöste Hang erhöht den Faktor, ein Fehlschuss setzt ihn zurück. Zehn Pfeile, vier Minuten. Und schau, bevor du schiesst: Ist jemand darunter?');
  },
  mode: 'person',
  season: 'winter',
  time: 'golden',
  features: ['avalancheur'],
  scoreMode: true,
  score: (state) => state.game?.points ?? 0,
  medals: { gold: 13500, silver: 9000, bronze: 4500 },
  colour: '#ffc21a',
  icon: 'blast',
  finish: 'The slopes are down, the closures can be lifted, and the first cars are on their way.',
  start: { x: POST.x, z: POST.z, heading: POST.heading },
  props: [],
  createState() { return { game: null }; },
  update() {},
  summary(state) {
    const g = state.game;
    if (!g) return [];
    const out = [msg('{r} of {of} slopes · {s} arrows, {m} missed · {b} right on the crown · best multiplier ×{x}', '{r} von {of} Hängen · {s} Pfeile, {m} daneben · {b} genau in den Anriss · bester Faktor ×{x}',
      { r: releasedCount(g), of: g.slopes.length, s: g.shots, m: g.misses, b: g.bulls, x: g.best })];
    if (g.bonus && (g.bonus.shells || g.bonus.seconds)) out.push(msg('Arrows left +{a} · time left +{t}', 'Pfeile übrig +{a} · Zeit übrig +{t}', { a: g.bonus.shells, t: g.bonus.seconds }));
    return out;
  },
  objectives: [
    { id: 'first', title: 'Release three slopes', check: (_ctx, state) => progressOf(state, 3) },
    { id: 'rest', title: 'Release the others', check: (_ctx, state) => progressOf(state, SLOPES.length) }
  ]
};

function progressOf(state, goal) {
  const g = state.game;
  if (!g) return { done: false, progress: 0, text: '', target: null, hint: null };
  const n = releasedCount(g), s = Math.max(0, Math.ceil(AVA.limitS - g.t));
  const text = msg('{n} of {of} slopes · {a} arrows · {m}:{s}', '{n} von {of} Hängen · {a} Pfeile · {m}:{s}', { n, of: SLOPES.length, a: g.shells, m: Math.floor(s / 60), s: String(s % 60).padStart(2, '0') });
  const hint = g.tourers.on ? AVA_TEXT.tourers(g.slopes[AVA.tourers.zone]) : null;
  return { done: goal < SLOPES.length ? n >= goal || !!g.over : !!g.over, progress: n / SLOPES.length, text, target: null, hint };
}

export const AVALANCHEUR_MISSIONS = [AVALANCHEUR_MISSION];
