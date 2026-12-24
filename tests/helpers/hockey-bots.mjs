import { chance, createMatch, roundedRink, situation, startMatch, stepMatch } from '../../js/missions-data-hockey.js';
import { seededRandom } from '../../js/missions-data-ice.js';

// tests/helpers/hockey-bots.mjs — players for the hockey engine (js/missions-data-hockey.js), as people play: they see
// the match and hold a stick and three buttons, no more. Each is a function (g, dt) → the input of this step.

export const ARENA = roundedRink({ halfL: 30, halfW: 15, corner: 8.5, goalX: 26, postY: 0.915, barZ: 1.22, netDepth: 1 });
export const DT = 1 / 60;
const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
const inp = () => ({ x: 0, y: 0, shoot: false, pass: false, sprint: false });
const towards = (o, p, x, y) => { const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1; o.x = dx / d; o.y = dy / d; return d; };

/** Runs after the puck, at the goal with it, and hammers the buttons */
export function masher(seed) {
  const rnd = seededRandom(seed * 7 + 1), o = inp();
  let t = 0, next = 0;
  return (g, dt) => {
    t += dt;
    const p = g.players[g.me], pk = g.puck;
    towards(o, p, pk.holder === g.me ? g.rink.goalX : pk.x, pk.holder === g.me ? 0 : pk.y);
    o.shoot = o.pass = false;
    if (t > next) { next = t + 0.12 + rnd() * 0.3; if (rnd() < 0.65) o.shoot = true; else o.pass = true; }
    o.sprint = true;
    return o;
  };
}

/** Somebody who has understood it: reactions of ~0.25 s, passes when hurried, shoots at the open side, pokes at the puck,
 *  switches to the better placed man, comes back. `aim`: how often he picks the open corner */
export function decent(seed, { react = 0.26, aim = 0.7 } = {}) {
  const rnd = seededRandom(seed * 13 + 5), o = inp();
  let t = 0, think = 0, hold = 0, side = 0, tx = 0, ty = 0, drop = -1, seen = null, had = -1;
  return (g, dt) => {
    t += dt; think -= dt;
    const p = g.players[g.me], pk = g.puck, R = g.rink, role = situation(g), gl = g.goalies[1];
    o.pass = false;
    if (role === 'faceoff') {
      o.x = o.y = 0; o.sprint = false; o.shoot = false;
      if (seen !== g.phase) { drop = -1; seen = g.phase; }
      if (g.dropWon >= 0) { if (drop < 0) drop = t + react + rnd() * 0.18; else if (t > drop) o.shoot = true; }
      return o;
    }
    seen = role;
    if (role === 'watch') { o.x = o.y = 0; o.shoot = o.sprint = false; hold = 0; return o; }
    if (role === 'puck' || role === 'penalty') {
      if (had !== g.me) { had = g.me; think = react * 0.7; hold = 0; o.shoot = false; }
      if (hold > 0) { hold -= dt; o.shoot = hold > 0; o.x = 0.4; o.y = side; return o; }
      o.shoot = false;
      const foe = g.players.filter((q) => q.team && !q.off).reduce((a, q) => { const d = Math.hypot(q.x - p.x, q.y - p.y); return d < a.d ? { q, d } : a; }, { d: 99 });
      if (think <= 0) {
        think = react * (0.8 + 0.6 * rnd());
        const c = chance(g, 0, p.x, p.y), left = R.goalX - p.x;
        side = 0;
        if (c > 0.5 || (left < 9 && c > 0.32) || (role === 'penalty' && left < 6.5)) {
          const open = gl ? -Math.sign(gl.y - p.y * 0.3) || 1 : rnd() < 0.5 ? -1 : 1;
          side = rnd() < aim ? open : -open;
          hold = rnd() < 0.5 ? 0.05 : 0.2 + rnd() * 0.45;
          o.shoot = true; o.x = 0.4; o.y = side;
          return o;
        }
        if (role === 'puck') {
          // a mate better placed, or somebody on his heels
          let best = null, bv = 0;
          for (const m of g.players) {
            if (m.team || m === p) continue;
            const v = chance(g, 0, m.x, m.y) - c + (foe.d < 2.6 ? 0.3 : 0) + 0.015 * (m.x - p.x);
            if (v > bv && Math.hypot(m.x - p.x, m.y - p.y) > 3) { bv = v; best = m; }
          }
          if (best && bv > 0.22) { towards(o, p, best.x, best.y); o.pass = true; return o; }
        }
        // round the man in the way
        tx = R.goalX - 3; ty = p.y * 0.4;
        if (foe.q && foe.d < 5 && foe.q.x > p.x - 0.5) ty = p.y + (p.y > foe.q.y ? 1 : -1) * 5;
        if (role === 'penalty' && left < 11) ty = p.y > 0 ? -2.5 : 2.5;
        ty = Math.max(3 - R.halfW, Math.min(R.halfW - 3, ty));
      }
      towards(o, p, tx, ty);
      o.sprint = foe.d < 6 && p.stamina > 0.3 && foe.q.x < p.x + 6;
      return o;
    }
    had = -1;
    if (role === 'mate') {
      const h = pk.holder >= 0 ? g.players[pk.holder] : null;
      if (pk.to === g.me) {
        // the pass is mine: to meet it, wound up when I stand well
        const T = Math.min(1, Math.hypot(pk.x - p.x, pk.y - p.y) / 12);
        const d = towards(o, p, pk.x + pk.vx * T, pk.y + pk.vy * T);
        if (d < 0.7) { o.x *= 0.1; o.y *= 0.1; }
        o.shoot = chance(g, 0, p.x, p.y) > 0.4 && T < 0.6;
        o.sprint = false;
        return o;
      }
      o.shoot = false;
      const sx = Math.min(R.goalX - 5, (h?.x ?? pk.x) + 7), sy = -Math.sign((h?.y ?? pk.y) || 1) * 4;
      if (towards(o, p, sx, sy) < 1.5) { o.x *= 0.2; o.y *= 0.2; }
      o.sprint = false;
      if (think <= 0) { think = 0.6 + rnd(); if (chance(g, 0, p.x, p.y) > 0.35 || rnd() < 0.2) o.pass = true; }
      return o;
    }
    // theirs or loose
    const c = pk.holder >= 0 ? g.players[pk.holder] : null;
    o.shoot = false;
    const d = Math.hypot(pk.x - p.x, pk.y - p.y), T = Math.min(0.8, d / 10);
    if (c) { const L = Math.hypot(-R.goalX - c.x, c.y) || 1, k = Math.min(1.2, d * 0.25); towards(o, p, c.x + c.vx * T + ((-R.goalX - c.x) / L) * k, c.y + c.vy * T - (c.y / L) * k); } else towards(o, p, pk.x + pk.vx * T, pk.y + pk.vy * T);
    o.sprint = d > 4 && p.stamina > 0.15;
    if (think <= 0) {
      if (c && d < 1.6 && Math.abs(wrap(Math.atan2(pk.y - p.y, pk.x - p.x) - p.h)) < 0.9) { think = react + rnd() * 0.3; o.shoot = true; } else if (d > 9 && g.players.some((m) => !m.team && m !== p && Math.hypot(m.x - pk.x, m.y - pk.y) < d - 4)) { think = 1.2; o.pass = true; } else think = 0.08;
    }
    return o;
  };
}

/** Carries it to one spot and shoots at one corner with one power, every time */
export function oneTrick({ x = 20, y = 0, side = 1, charge = 0.05, sprint = false }) {
  const o = inp();
  let hold = -1;
  return (g, dt) => {
    const p = g.players[g.me], pk = g.puck, role = situation(g);
    o.pass = false; o.sprint = false;
    if (role !== 'puck' && role !== 'penalty') { hold = -1; o.shoot = role === 'chase' && !o.shoot && g.t % 0.7 < 0.1; towards(o, p, pk.x, pk.y); return o; }
    if (hold >= 0) { hold += dt; o.shoot = hold < charge; o.x = 0.3; o.y = side; if (!o.shoot && hold > charge + 0.2) hold = -1; return o; }
    o.shoot = false;
    o.sprint = sprint;
    const d = towards(o, p, x, y);
    if (d < 0.8 || p.x > x) { hold = 0; o.shoot = true; o.x = 0.3; o.y = side; }
    return o;
  };
}

/** A whole match; returns the game with a log of its events (`log`) and how long it took (`took` s) */
export function playMatch(seed, bot, { rink = ARENA, rules = {}, watch = null } = {}) {
  const g = createMatch({ rink, rand: seededRandom(seed), rules });
  startMatch(g);
  g.log = [];
  let t = 0;
  while (g.phase !== 'done' && t < 1500) {
    t += DT;
    stepMatch(g, DT, bot(g, DT));
    for (const e of g.events) g.log.push({ t, ...e });
    g.events.length = 0;
    watch?.(g, t);
  }
  g.took = t;
  return g;
}
