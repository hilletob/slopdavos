import { BLOWER_GAME, BLOWER_ZONES, SHOVEL_GAME, blowerHome, chargeOf, createBlowerGame, createShovelGame, driftAt, stepBlowerGame, stepShovelGame } from '../../js/missions-data-snowwork.js';

// Players for the two snow missions, to try the rules and set the medals: `skill` 0..1

const DT = 1 / 60;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Clears the path in strips away from the house, throws each full scoop into the garden */
export function shovelBot(g, skill = 1, rnd = Math.random) {
  const S = SHOVEL_GAME, P = S.path;
  let wait = 0, aim = null, away = 0, side = 1;
  const deepest = () => { // (the strip that has the most snow left, nearest first)
    let best = null, at = 1e9;
    for (let j = 0; j < g.grid.rows; j++) for (let i = 0; i < g.grid.cols; i++) {
      const k = j * g.grid.cols + i;
      if (g.grid.mask[k] !== 1 || g.grid.h[k] <= S.clearAt) continue;
      const u = (i + 0.5) * S.cell, v = (j + 0.5) * S.cell, d = Math.hypot(u - g.x, v - g.y) + (v - P.v0) * 0.9 + Math.abs(u - g.x) * 0.5;
      if (d < at) { at = d; best = { u, v }; }
    }
    return best;
  };
  let goal = null;
  return () => {
    const inp = { x: 0, y: 0, throw: false };
    const slide = S.slides.findIndex((d, i) => g.slides[i].t >= 0 && !g.slides[i].done);
    if (wait > 0) wait -= DT;
    else if (slide >= 0 && g.slides[slide].t > 0.3 + (1 - skill) * 2 && g.y < 4.2 && g.x > S.slides[slide].box.u0 - 1 && g.x < S.slides[slide].box.u1 + 1) inp.y = 1;
    else if (g.load >= S.capacity * (0.9 - 0.35 * (1 - skill)) || (g.load > S.worth && !deepest())) {
      // turn to the garden (or the snowman when he is within reach) and let fly
      const man = skill > 0.4 && !g.manDone && Math.abs(g.x - S.snowman.u) < 2.6 ? S.snowman : null;
      const to = man || { u: g.x, v: P.v1 + 1.1 + (1 - skill) * (rnd() - 0.6) * 2 };
      const a = Math.atan2(to.v - g.y, to.u - g.x), d = Math.hypot(to.u - g.x, to.v - g.y);
      if (d > S.far - 0.1) { inp.x = Math.cos(a); inp.y = Math.sin(a); } else {
        const off = Math.abs(Math.atan2(Math.sin(a - g.h), Math.cos(a - g.h)));
        aim ??= clamp((d - S.near) / (S.far - S.near) + (1 - skill) * (rnd() - 0.5) * 0.5, 0, 1);
        if (off > 0.12) { inp.x = Math.cos(a) * 0.3; inp.y = Math.sin(a) * 0.3; }
        if (off < 0.4) inp.throw = g.charge < 0 || chargeOf(g) < aim;
        if (g.charge >= 0 && !inp.throw) { aim = null; wait = 0.1 + 0.5 * (1 - skill); goal = null; }
      }
    } else {
      if (!goal || g.grid.h[Math.floor(goal.v / S.cell) * g.grid.cols + Math.floor(goal.u / S.cell)] <= S.clearAt) goal = deepest();
      if (goal) {
        const dx = goal.u - g.x, dy = goal.v - g.y, d = Math.hypot(dx, dy) || 0.01;
        if (d < 0.5 && away <= 0) { away = 0.42; side = g.x < 7 ? 0.5 : -0.5; } // (too close to have it before the scoop: a step on, into the open, and back at it)
        if ((away -= DT) > 0) { inp.x = side; inp.y = g.y > 2.7 ? -1 : 1; } else { inp.x = dx / d; inp.y = dy / d; }
      }
    }
    return inp;
  };
}
export function playShovel(skill = 1, { limit = 300, rnd = Math.random } = {}) {
  const S = SHOVEL_GAME, g = createShovelGame(), log = {}, bot = shovelBot(g, skill, rnd);
  while (g.t < limit && !(g.cleared >= S.goal && !g.thrown)) {
    stepShovelGame(g, DT, bot());
    for (const e of g.events) { const n = e.kind === 'slide' ? (e.hit ? 'slideHit' : e.dodged ? 'slideDodged' : 'slide') : e.kind; log[n] = (log[n] || 0) + 1; }
    g.events.length = 0;
  }
  return { g, log };
}

/** Drives the blower out and back: feeds it by what lies ahead, turns the chute at the stretches (`skill`: how well) */
export function playBlower(skill = 1, { rnd = Math.random, throttle = null } = {}) {
  const B = BLOWER_GAME, g = createBlowerGame(), log = {};
  let s = 6, v = 0, up = true, turning = 0, late = 0, sway = 0, mood = 1;
  while (g.t < B.limitS && !blowerHome(g)) {
    const dir = up ? 1 : -1, d = up ? -1.25 : 1.25, a = up ? 0 : Math.PI;
    if (turning > 0) { turning -= DT; g.t += DT; if (turning <= 0) { up = false; s = B.endS; } continue; }
    if (g.out && up) { turning = 14 + 8 * (1 - skill); continue; }
    if (s <= 3 && !up) break; // (home, too little cleared)
    // the pace: what the auger takes of what lies there (seen a little ahead)
    const see = s + dir * (2 + v * (0.35 + 0.5 * skill)), h = Math.max(B.depth + driftAt(see), skill > 0.5 ? B.depth + driftAt(s + dir * 2.2) : 0);
    let want = throttle ?? (B.flow * (0.92 - 0.12 * (1 - skill))) / (2.8 * (h * (skill > 0.3 ? 1 : 0.6) + 0.02));
    if ((sway -= DT) <= 0) { sway = 0.8 + 1.4 * rnd(); mood = 1 + (rnd() - 0.45) * 0.9 * (1 - skill); }
    if (throttle === null) want *= mood;
    if (g.jam > 0) want = -1.8;
    v += clamp(want - v, -4.5 * DT, 1.7 * DT);
    // the chute: away from the next stretch
    const at = s + dir * B.throwAhead + dir * 2.5 * skill, z = BLOWER_ZONES.find((q) => at >= q.s0 - 1.5 && at <= q.s1 + 1.5);
    if (z && throttle === null) { const good = -z.side * dir; if (g.side !== good) { if ((late += DT) > 0.15 + (1 - skill) * 1.6 * rnd()) { g.side = good; late = 0; } } else late = 0; }
    v = stepBlowerGame(g, { s, d }, a, v, DT);
    s += dir * v * DT;
    for (const e of g.events) log[e.kind] = (log[e.kind] || 0) + 1;
    g.events.length = 0;
  }
  return { g, log };
}
