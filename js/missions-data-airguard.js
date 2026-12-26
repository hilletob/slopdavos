import { msg } from './messages.js';

// js/missions-data-airguard.js
// Drone watch at Davos Frauenkirch while the WEF is on (js/missions-data.js spreads AIRGUARD_MISSIONS into MISSIONS;
// js/missions-airguard.js is the runtime). No three.js and no DOM in here (tests/missions-airguard.test.mjs plays it with bots).
//
// The story: the summit's airspace is closed, and the way up the valley leads past Frauenkirch. On the meadow over the
// village stands a post that watches it. Everything about the post is made up for the game, and nobody is hurt: the jammer makes a
// drone lose its controller, and it sinks to the ground; the net launcher wraps it up, and it comes down on a small parachute.
//
// The game: five waves out of the south. The jammer is held on a drone until its link is gone: a steady hand, and a battery that
// runs dry when it is held too long. The net is one throw that has to be aimed ahead, for those that fly by themselves and have no
// link; loading it again goes at once for whoever presses in the green moment, and that net is wider. What is coming one only knows
// after looking at it for a moment: some of what flies there belongs there (the television's drone, the Rega, an eagle) and must be
// left alone. The multiplier grows with everything brought down and is lost with one that gets past. At the end comes a big
// one that shrugs the net off until the jammer has stunned it, and sends out small ones when it comes to.
//
// The world frame is js/davos-frame.js: x = E − 2782500, z = 1185500 − N, y = height − 1558.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const AIRGUARD_ID = 'drohnenabwehr';
const RAD = Math.PI / 180;

/** The post on the meadow over Frauenkirch, its back to the summit, looking down the valley towards Glaris */
export const POST = { x: -2650, z: 3185, heading: -10 * RAD, eye: 3 };
const FX = Math.sin(POST.heading), FZ = Math.cos(POST.heading);
/** `ahead` m down the valley, `right` m to the right as one looks: into the world and back */
export const fieldAt = (ahead, right) => ({ x: POST.x + FX * ahead - FZ * right, z: POST.z + FZ * ahead + FX * right });
export const toField = (x, z) => ({ ahead: (x - POST.x) * FX + (z - POST.z) * FZ, right: -(x - POST.x) * FZ + (z - POST.z) * FX });

export const GUARD = {
  yaw: 72 * RAD, elev: [-6 * RAD, 42 * RAD],
  cone: 0.05, look: 0.075, lookS: 0.45, see: 680, // rad: the jammer's beam, what one looks at; s to know it; m
  jam: { reach: 600, drain: 0.2, fill: 0.2, rest: 0.35, unlock: 0.35, slip: 0.45, disturb: 0.55 }, // m; share of the battery a second; s; how fast a link comes back; s on a friend
  net: { v: 135, drop: 2.5, life: 2.3, r: 6, wide: 9.5, spread: 5, load: 2.7, late: 0.9, green: 0.15, from: [0.36, 0.62] }, // m/s, m/s², s, m, m: a perfect one, m round the catch; s; s for a wrong press; the green moment as shares
  shields: 6, friends: 3, multMax: 5, streak: 2, pause: 3.4, limitS: 420,
  points: { far: 100, mid: 50, wave: 300, shield: 250, clean: 600, friend: -400, bossHit: 400, extra: 80 },
  boss: { hits: 3, stun: 5, sends: 2 },
  end: 28, floor: 13 // m ahead of the post: past it; m over the ground at least
};

/** `jam`: s in the beam until the link is gone (null: it has none); weave: [m, rad/s]; `friend`: belongs there */
export const KINDS = {
  quad: { v: 25, jam: 1.25, points: 150, weave: [7, 0.7], r: 0 },
  racer: { v: 41, jam: 0.85, points: 250, weave: [20, 1.25], r: 0 },
  auto: { v: 28, jam: null, points: 300, weave: [5, 0.5], r: 0 },
  mini: { v: 31, jam: 0.7, points: 100, weave: [6, 0.9], r: 0 },
  carrier: { v: 10, jam: 1.7, reach: 300, points: 1500, weave: [9, 0.35], r: 5, boss: true },
  tv: { v: 13, jam: 1, points: 0, weave: [3, 0.4], friend: true, r: 0 },
  eagle: { v: 12, jam: null, points: 0, weave: [10, 0.45], friend: true, r: 0 },
  rega: { v: 44, jam: 1, points: 0, weave: [4, 0.3], friend: true, r: 5 }
};
/** [s after the wave begins, kind, where from: m to the right far out, m over the post there]; a friend has its own way */
export const WAVES = [
  { id: 'first', list: [[0, 'quad', -60, 60], [5, 'quad', 150, 75], [7.5, 'tv'], [10, 'quad', -190, 80], [14, 'quad', 40, 50]] },
  { id: 'auto', list: [[0, 'auto', 90, 60], [4, 'eagle'], [6, 'quad', -160, 85], [10, 'auto', -80, 55], [15, 'quad', 200, 70], [18, 'auto', 0, 90]] },
  { id: 'fast', list: [[0, 'racer', -220, 70], [5, 'racer', 180, 60], [8, 'tv'], [10, 'racer', 0, 90], [14, 'quad', -120, 60], [16, 'racer', 230, 80], [20, 'racer', -60, 55]] },
  { id: 'swarm', list: [[0, 'mini', 60, 70, 6], [6, 'rega'], [9, 'auto', -170, 60], [14, 'racer', 190, 75], [17, 'mini', -110, 80, 5], [22, 'auto', 120, 65]] },
  { id: 'boss', list: [[0, 'carrier', -30, 80], [9, 'quad', 190, 60], [16, 'eagle'], [24, 'auto', -180, 70], [34, 'quad', 120, 90]] }
];
/** The friends' ways: [ahead, right, m over the post] from and to */
const WAYS = { tv: [[330, 230, 62], [300, -210, 74]], eagle: [[250, -230, 66], [300, 200, 90]], rega: [[90, -230, 70], [900, 90, 60]] };
const SWARM = [[0, 0, 0], [6, 2, 3], [-6, 1, 4], [4, -4, -5], [-5, -3, -6], [1, 5, 9]]; // m: right, up, ahead

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function createGuard(groundAt, seed = 1) {
  const y = groundAt(POST.x, POST.z);
  return {
    groundAt, rand: rng(seed), y, eye: { x: POST.x, y: y + POST.eye, z: POST.z }, t: 0, wave: -1, waveT: 0, wait: 2.2, queue: [], drones: [], nets: [], n: 0, events: [],
    points: 0, mult: 1, best: 1, clean: 0, shields: GUARD.shields, friends: 0, down: 0, through: 0, jammed: 0, netted: 0, misses: 0, perfect: 0, lost: false,
    power: 1, restT: 0, dry: false, beam: false, target: null, load: { t: 1, k: 1, from: 0, tried: true }, wide: false, loaded: true, over: null, bonus: null
  };
}
const say = (g, e) => { g.events.push(e); return e; };

// --- What flies ------------------------------------------------------------------------------------------------------------------------
function launch(g, [, kind, right, up, count = 1]) {
  const K = KINDS[kind], r = g.rand, way = WAYS[kind];
  const a = way ? way[0] : [690 + r() * 40, right, up], side = r() < 0.5 ? -1 : 1, b = way ? way[1] : [GUARD.end, side * (38 + r() * 70), 26 + r() * 30];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), phase = r() * 6.28;
  for (let i = 0; i < count; i++) put(g, kind, { a, b, L, phase, off: count > 1 ? SWARM[i] : [0, 0, 0] });
  return K;
}
function put(g, kind, o) {
  const d = { id: ++g.n, kind, K: KINDS[kind], s: 0, t: 0, link: 0, look: 0, known: false, state: 'in', stun: 0, hits: 0, held: 0, spared: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ...o };
  place(g, d);
  g.drones.push(d);
  return d;
}
/** Where it is on its way */
function place(g, d) {
  const k = d.s / d.L, u = clamp(k, 0, 1), [w, q] = d.K.weave, calm = d.K.friend ? 1 : Math.min(1, (1 - u) * 4 + 0.15), wave = Math.sin(d.t * q * 2 + d.phase) * w * calm;
  const ahead = d.a[0] + (d.b[0] - d.a[0]) * k + d.off[2], right = d.a[1] + (d.b[1] - d.a[1]) * k + wave + d.off[0], p = fieldAt(ahead, right);
  d.x = p.x; d.z = p.z;
  d.y = Math.max(g.y + d.a[2] + (d.b[2] - d.a[2]) * u + Math.sin(d.t * q * 1.3 + d.phase * 2) * w * 0.35 * calm + d.off[1], g.groundAt(p.x, p.z) + GUARD.floor);
  d.ahead = ahead;
}
function move(g, d, dt) {
  const x = d.x, y = d.y, z = d.z;
  if (d.state === 'down') { // (without its link it sinks turning; in the net it hangs under its parachute)
    const floor = g.groundAt(d.x, d.z) + 0.4, v = d.how === 'net' ? 7 : 11;
    d.vx *= Math.exp(-dt * 1.1); d.vz *= Math.exp(-dt * 1.1); d.vy += (-v - d.vy) * Math.min(1, dt * 1.6);
    d.x += d.vx * dt; d.z += d.vz * dt; d.y = Math.max(floor, d.y + d.vy * dt); d.t += dt;
    if (d.y <= floor + 0.01) { d.lies = (d.lies || 0) + dt; if (d.lies > 6) d.state = 'gone'; }
    return;
  }
  if (d.stun > 0) { d.t += dt * 0.25; d.stun -= dt; if (d.stun <= 0) wake(g, d); } else { d.t += dt; d.s += d.K.v * dt; }
  place(g, d);
  if (dt > 0) { d.vx = (d.x - x) / dt; d.vy = (d.y - y) / dt; d.vz = (d.z - z) / dt; }
}
function wake(g, d) {
  d.stun = 0; d.link = 0;
  say(g, { kind: 'awake', drone: d });
  const f = toField(d.x, d.z);
  for (let i = 0; i < GUARD.boss.sends; i++) {
    const a = [f.ahead, f.right + (i ? 14 : -14), d.y - g.y], b = [GUARD.end, (i ? 1 : -1) * (45 + g.rand() * 50), 30 + g.rand() * 20];
    put(g, 'racer', { a, b, L: Math.hypot(b[0] - a[0], b[1] - a[1]), phase: g.rand() * 6.28, off: [0, 0, 0] });
  }
}

// --- Points -----------------------------------------------------------------------------------------------------------------------------
const lose = (g) => { if (g.mult > 1) say(g, { kind: 'broken' }); g.mult = 1; g.clean = 0; };
function well(g) { if (++g.clean % GUARD.streak || g.mult >= GUARD.multMax) return; g.mult++; g.best = Math.max(g.best, g.mult); say(g, { kind: 'mult', mult: g.mult }); }
function bring(g, d, how, extra = 0) {
  const P = GUARD.points, p = Math.round((d.K.points + (d.ahead > 380 ? P.far : d.ahead > 210 ? P.mid : 0) + extra) * g.mult);
  d.state = 'down'; d.how = how; d.stun = 0;
  g.points += p; g.down++; g[how === 'net' ? 'netted' : 'jammed']++;
  say(g, { kind: 'down', drone: d, how, points: p, mult: g.mult, boss: !!d.K.boss });
  well(g);
}
function wrong(g, d, how) {
  if (d.spared > 0) return;
  d.spared = 4; // (one mistake at a time)
  g.friends++; g.points = Math.max(0, g.points + GUARD.points.friend);
  if (how === 'net' && d.kind === 'tv') { d.state = 'down'; d.how = 'net'; }
  d.known = true;
  say(g, { kind: 'friend', drone: d, how, points: GUARD.points.friend, left: GUARD.friends - g.friends });
  lose(g);
  if (g.friends >= GUARD.friends) finish(g, 'friends');
}
function past(g, d) {
  d.state = 'gone';
  if (d.K.friend) return;
  g.through++; g.lost = true; g.shields = Math.max(0, g.shields - (d.K.boss ? 3 : 1));
  say(g, { kind: 'through', drone: d, left: g.shields });
  lose(g);
  if (!g.shields) finish(g, 'through');
}

// --- Aiming ------------------------------------------------------------------------------------------------------------------------------
export const aimAt = (g, p) => { const dx = p.x - g.eye.x, dy = p.y - g.eye.y, dz = p.z - g.eye.z; return { yaw: Math.atan2(dx, dz), elev: Math.atan2(dy, Math.hypot(dx, dz)), d: Math.hypot(dx, dy, dz) }; };
const dirOf = (yaw, elev) => { const c = Math.cos(elev); return { x: Math.sin(yaw) * c, y: Math.sin(elev), z: Math.cos(yaw) * c }; };
/** The angle between the sight and a drone (rad) and how far it is */
export function off(g, d, dir) {
  const dx = d.x - g.eye.x, dy = d.y - g.eye.y, dz = d.z - g.eye.z, D = Math.hypot(dx, dy, dz) || 1;
  return { a: Math.acos(clamp((dx * dir.x + dy * dir.y + dz * dir.z) / D, -1, 1)), d: D };
}
/** Where to throw the net so that it meets the drone: a point in the world, or null beyond its reach */
export function leadOf(g, d) {
  const N = GUARD.net;
  let x = d.x, y = d.y, z = d.z, t = 0;
  for (let i = 0; i < 4; i++) { t = Math.hypot(x - g.eye.x, y - g.eye.y, z - g.eye.z) / N.v; x = d.x + d.vx * t; y = d.y + d.vy * t + 0.5 * N.drop * t * t; z = d.z + d.vz * t; }
  return t > N.life * 0.97 ? null : { x, y, z, t };
}
/** The key of the net: a throw, or while it is being loaded the try at the green moment. What it was: 'throw' | 'perfect' | 'late' | null */
export function pressNet(g, yaw, elev) {
  if (g.over) return null;
  if (!g.loaded) {
    const l = g.load;
    if (l.tried) return null;
    l.tried = true;
    if (l.k >= l.from && l.k <= l.from + GUARD.net.green) { g.loaded = true; g.wide = true; g.perfect++; say(g, { kind: 'perfect' }); return 'perfect'; }
    l.t += GUARD.net.late; say(g, { kind: 'late' });
    return 'late';
  }
  const N = GUARD.net, q = dirOf(yaw, elev);
  g.nets.push({ x: g.eye.x, y: g.eye.y, z: g.eye.z, vx: q.x * N.v, vy: q.y * N.v, vz: q.z * N.v, t: 0, r: g.wide ? N.wide : N.r, wide: g.wide, state: 'fly' });
  g.loaded = false; g.wide = false;
  g.load = { t: N.load, k: 0, from: N.from[0] + g.rand() * (N.from[1] - N.from[0]), tried: false, of: N.load, s: 0 };
  say(g, { kind: 'throw' });
  return 'throw';
}
function stepNet(g, n, dt) {
  const N = GUARD.net, x = n.x, y = n.y, z = n.z, live = g.drones.filter((d) => d.state === 'in');
  n.t += dt; n.vy -= N.drop * dt;
  n.x += n.vx * dt; n.y += n.vy * dt; n.z += n.vz * dt;
  const dx = n.x - x, dy = n.y - y, dz = n.z - z, L2 = dx * dx + dy * dy + dz * dz || 1;
  let hit = null, best = Infinity;
  for (const d of live) {
    const k = clamp(((d.x - x) * dx + (d.y - y) * dy + (d.z - z) * dz) / L2, 0, 1), m = Math.hypot(x + dx * k - d.x, y + dy * k - d.y, z + dz * k - d.z);
    if (m < n.r + d.K.r && k < best) { best = k; hit = d; }
  }
  if (hit) {
    n.state = 'gone';
    if (hit.K.friend) { wrong(g, hit, 'net'); return; }
    if (hit.K.boss) {
      if (!(hit.stun > 0)) { say(g, { kind: 'shrug', drone: hit }); return; }
      hit.hits++;
      if (hit.hits >= GUARD.boss.hits) { bring(g, hit, 'net'); return; }
      const p = GUARD.points.bossHit * g.mult; g.points += p;
      say(g, { kind: 'bossHit', drone: hit, points: p, left: GUARD.boss.hits - hit.hits }); well(g);
      return;
    }
    const more = live.filter((d) => d !== hit && !d.K.friend && !d.K.boss && Math.hypot(d.x - hit.x, d.y - hit.y, d.z - hit.z) < n.r + N.spread);
    bring(g, hit, 'net');
    more.forEach((d, i) => bring(g, d, 'net', GUARD.points.extra * (i + 1)));
    if (more.length) say(g, { kind: 'many', n: more.length + 1 });
    return;
  }
  if (n.t > N.life || n.y < g.groundAt(n.x, n.z)) {
    n.state = 'gone'; g.misses++;
    if (g.mult > 1) g.mult--;
    say(g, { kind: 'miss' });
  }
}

/** One frame. `aim`: { yaw, elev, jam (the jammer's key held), zoom (through the glasses: twice as quick to know) } */
export function stepGuard(g, dt, aim) {
  if (g.over || !(dt > 0)) return g;
  g.t += dt;
  // the waves
  if (g.wait > 0) {
    g.wait -= dt;
    if (g.wait <= 0) { g.wave++; g.waveT = 0; g.lost = false; g.queue = WAVES[g.wave].list.slice(); say(g, { kind: 'wave', n: g.wave + 1, id: WAVES[g.wave].id }); }
  } else {
    g.waveT += dt;
    while (g.queue.length && g.queue[0][0] <= g.waveT) launch(g, g.queue.shift());
  }
  for (const d of g.drones) {
    d.spared = Math.max(0, d.spared - dt);
    move(g, d, dt);
    if (d.state === 'in' && d.s >= d.L) past(g, d);
    if (g.over) return g;
  }
  // what one looks at (the big one is out of the beam's reach at first)
  const dir = dirOf(aim.yaw, aim.elev), J = GUARD.jam;
  let target = null, best = GUARD.cone;
  for (const d of g.drones) {
    if (d.state !== 'in') continue;
    const q = off(g, d, dir), wide = Math.atan2(d.K.r, q.d);
    d.d = q.d;
    if (!d.known && q.a < GUARD.look / (aim.zoom ? 2 : 1) + wide && q.d < GUARD.see) { d.look += dt * (aim.zoom ? 2.2 : 1); if (d.look >= GUARD.lookS) { d.known = true; say(g, { kind: 'known', drone: d }); } }
    if (q.a - wide < best && q.d < (d.K.reach || J.reach)) { best = q.a - wide; target = d; }
  }
  // the jammer
  const beam = !!aim.jam && !g.dry && g.power > 0;
  if (beam !== g.beam) { g.beam = beam; if (beam) say(g, { kind: 'beam' }); }
  g.target = beam ? target : null;
  if (beam) {
    g.power = Math.max(0, g.power - J.drain * dt); g.restT = J.rest;
    if (!g.power) { g.dry = true; g.beam = false; say(g, { kind: 'dry' }); }
  } else if ((g.restT -= dt) <= 0) { g.power = Math.min(1, g.power + J.fill * dt); if (g.dry && g.power >= J.unlock) g.dry = false; }
  for (const d of g.drones) {
    if (d.state !== 'in') continue;
    if (d !== g.target) { if (!(d.stun > 0)) d.link = Math.max(0, d.link - J.slip * dt); d.held = Math.max(0, d.held - dt); continue; }
    if (d.K.jam === null) { d.held += dt; if (d.held > 0.5 && !d.deaf && !d.K.friend) { d.deaf = d.known = true; say(g, { kind: 'deaf', drone: d }); } continue; }
    if (d.K.friend) { d.held += dt; if (d.held > J.disturb) { d.held = 0; wrong(g, d, 'jam'); if (g.over) return g; } continue; }
    if (d.stun > 0) continue;
    d.link += dt / d.K.jam * (1 - 0.4 * clamp(best / GUARD.cone, 0, 1));
    if (d.link < 1) continue;
    if (d.K.boss) { d.link = 1; d.stun = GUARD.boss.stun; say(g, { kind: 'stun', drone: d }); } else bring(g, d, 'jam');
  }
  // the net
  if (!g.loaded) { const l = g.load; l.s += dt; l.k = clamp(l.s / l.of, 0, 1); if (l.s >= l.t) { g.loaded = true; say(g, { kind: 'loaded' }); } }
  for (const n of g.nets) { if (n.state === 'fly') stepNet(g, n, dt); if (g.over) return g; }
  g.nets = g.nets.filter((n) => n.state === 'fly'); g.drones = g.drones.filter((d) => d.state !== 'gone');
  // through with a wave: what belongs there flies on
  if (g.wait <= 0 && !g.queue.length && !g.drones.some((d) => d.state === 'in' && !d.K.friend)) {
    if (!g.lost) { const p = GUARD.points.wave; g.points += p; say(g, { kind: 'clean', points: p }); }
    if (g.wave >= WAVES.length - 1) finish(g, 'held'); else g.wait = GUARD.pause;
  } else if (g.t > GUARD.limitS) finish(g, 'time');
  return g;
}
function finish(g, why) {
  if (g.over) return;
  g.over = why; g.beam = false; g.target = null;
  if (why === 'held') { g.bonus = { shields: g.shields * GUARD.points.shield, clean: g.friends ? 0 : GUARD.points.clean }; g.points += g.bonus.shields + g.bonus.clean; }
  say(g, { kind: 'over', why });
}

// --- Words --------------------------------------------------------------------------------------------------------------------------------
export const NAMES = { quad: 'Remote-controlled drone', racer: 'Racing drone', auto: 'Flies by itself: use the net', mini: 'Swarm', carrier: 'Carrier drone', tv: 'Television: allowed', eagle: 'Golden eagle', rega: 'Rega' };
export const WAVE_TEXT = { first: 'The first ones: hold the jammer on them', auto: 'Some fly by themselves: the net!', fast: 'Racing drones, fast ones', swarm: 'Swarms: one net for many', boss: 'Something big is coming' };
export const GUARD_TEXT = {
  wave: (e) => msg('Wave {n} of {of}: {w|t}', 'Welle {n} von {of}: {w|t}', { n: e.n, of: WAVES.length, w: WAVE_TEXT[e.id] }),
  down: (e) => (e.boss ? msg('The carrier drone is down!  +{p}', 'Die Trägerdrohne ist unten!  +{p}', { p: e.points })
    : e.how === 'net' ? msg('In the net  +{p}', 'Im Netz  +{p}', { p: e.points }) : msg('Link gone  +{p}', 'Verbindung weg  +{p}', { p: e.points })),
  many: (e) => msg('{n} in one net!', '{n} in einem Netz!', { n: e.n }),
  friend: (e) => ({ tv: msg('That was the television, it is allowed to fly!  {p}', 'Das war das Fernsehen, das darf fliegen!  {p}', { p: e.points }), rega: msg('That is the Rega! Keep off!  {p}', 'Das ist die Rega! Finger weg!  {p}', { p: e.points }), eagle: msg('An eagle! Leave it alone!  {p}', 'Ein Adler! Lass ihn in Ruhe!  {p}', { p: e.points }) })[e.drone.kind],
  through: (e) => msg('One got through! {n} more and the summit is stopped', 'Eine ist durch! Noch {n}, und der Gipfel wird unterbrochen', { n: e.left }),
  bossHit: (e) => msg('It holds!  +{p} · {n} more', 'Das sitzt!  +{p} · noch {n}', { p: e.points, n: e.left }),
  clean: (e) => msg('Nothing got through  +{p}', 'Nichts durchgelassen  +{p}', { p: e.points })
};
const FAILS = { through: 'Too many got through: the summit is interrupted, and everybody looks up at the sky.', friends: 'Three times the wrong one: you are relieved of your duty.' };

function stepOf(state, goal) {
  const g = state.game;
  if (!g) return { done: false, progress: 0, text: '', target: null, hint: null };
  const n = g.wave + 1, boss = g.drones.find((d) => d.K.boss && d.state === 'in');
  return {
    done: goal < WAVES.length ? n > goal || (n === goal && g.wait > 0) || g.over === 'held' : g.over === 'held' || g.over === 'time', progress: clamp(g.wave / WAVES.length, 0, 1), target: null,
    fail: FAILS[g.over] || null,
    hint: boss ? (boss.stun > 0 ? 'It is stunned: throw the nets now!' : boss.d > KINDS.carrier.reach ? 'The jammer does not reach it yet: let it come' : 'First stun it with the jammer, then the net') : g.dry ? 'The battery is empty: use the net until it has charged' : null,
    text: msg('Wave {n} of {of} · {d} down · {s} may still get through', 'Welle {n} von {of} · {d} unten · {s} dürfen noch durch', { n: Math.max(1, n), of: WAVES.length, d: g.down, s: Math.max(0, g.shields - 1) })
  };
}
export const AIRGUARD_MISSION = {
  id: AIRGUARD_ID, rules: 1, board: 'drohnenabwehr-1',
  title: 'Drone watch at Frauenkirch',
  get intro() {
    return msg('The summit is on, the sky over Davos is closed, and the way up the valley leads past Frauenkirch. You are on duty at the post on the meadow. Hold the jammer (Space) on a drone until it loses its link, but mind the battery. Those that fly by themselves need the net (E): aim ahead of them, and press again in the green moment to load at once. Look before you act: the television, the Rega and the eagle are allowed to fly.',
      'Der Gipfel läuft, der Himmel über Davos ist gesperrt, und der Weg das Tal hinauf führt an Frauenkirch vorbei. Du hast Dienst am Posten auf der Wiese. Halte den Störsender (Space) auf eine Drohne, bis sie die Verbindung verliert, aber achte auf den Akku. Wer von selbst fliegt, braucht das Netz (E): Ziele voraus, und drück im grünen Moment nochmals, dann ist sofort nachgeladen. Schau erst hin: Fernsehen, Rega und Adler dürfen fliegen.');
  },
  mode: 'person', season: 'winter', event: 'wef', time: 'golden', features: ['airguard'],
  scoreMode: true, scoreUnit: 'pts', score: (state) => state.game?.points ?? 0,
  medals: { gold: 40000, silver: 28000, bronze: 14000 },
  colour: '#5fb7ff', icon: 'drone',
  finish: 'The valley is quiet again. Up at the summit nobody has noticed a thing, and that is how it should be.',
  start: { x: POST.x, z: POST.z, heading: POST.heading }, props: [],
  createState() { return { game: null }; },
  update() {},
  summary(state) {
    const g = state.game;
    if (!g) return [];
    const out = [msg('{d} brought down: {j} with the jammer, {n} with the net · {t} got through', '{d} heruntergeholt: {j} mit dem Störsender, {n} mit dem Netz · {t} durchgelassen', { d: g.down, j: g.jammed, n: g.netted, t: g.through }),
      msg('Perfectly loaded: {p} · nets missed: {m} · best multiplier ×{x}', 'Perfekt nachgeladen: {p} · Netze daneben: {m} · bester Faktor ×{x}', { p: g.perfect, m: g.misses, x: g.best })];
    if (g.bonus) out.push(msg('Airspace held +{a} · nobody disturbed +{b}', 'Luftraum gehalten +{a} · niemanden gestört +{b}', { a: g.bonus.shields, b: g.bonus.clean }));
    return out;
  },
  objectives: [
    { id: 'first', title: 'Hold off the first two waves', check: (_ctx, state) => stepOf(state, 2) },
    { id: 'more', title: 'The fast ones and the swarms', check: (_ctx, state) => stepOf(state, 4) },
    { id: 'boss', title: 'Bring down the carrier drone', check: (_ctx, state) => stepOf(state, 5) }
  ]
};
export const AIRGUARD_MISSIONS = [AIRGUARD_MISSION];
