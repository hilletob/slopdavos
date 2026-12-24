import { ROSE, TRUSSES, before, bringHome, canGoHome, createRoses, cut, halfOf, kneel, lie, look, rosesScore, rise, shoot, stepRoses } from '../../js/missions-data-alpenrosen.js';
import { mulberry32, routePoint } from '../../js/missions-data-work.js';
import { BEYOND, HARE, LANDING, SEATS, answerCard, arrive, createTracking, openCard, printHere, shutter, stepTracking, stepWalker, trackingScore, trailOf } from '../../js/missions-data-snowshoe.js';
import { POST_GAME, ROUND_WAY, TRAYS, createPost, handIn, postScore, sortInto, stepRound, useKey } from '../../js/missions-data-post.js';
import { groundHeight } from '../../js/terrain.js';

// The bots of the three outdoor missions: they play the rules as a person would, `skill` 0..1 (how sure the eye, how quick)

const DT = 1 / 30;

/** Alpenrosen: out to the good bushes, down on the knees, the best trusses in the lull, back in time */
export function playRoses(seed, skill = 0.8, { turnKm = 3.4 } = {}) {
  const g = createRoses(seed), rnd = mulberry32(seed + 7), me = { x: -1337, z: -1262, moving: 0, crouch: false }, speed = 5.2 + 1.2 * skill;
  const seen = new Set(), done = new Set();
  let think = 0, target = null, heading = null;
  const go = (p, r) => { const dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz); me.moving = d > r ? speed : 0; if (d > r) { const m = Math.min(speed * DT, d); me.x += (dx / d) * m; me.z += (dz / d) * m; } return d <= r; };
  for (let i = 0; i < 30 * 420 && !g.over && !g.home; i++) {
    me.moving = 0; me.crouch = false;
    if (g.tingle && rnd() < 0.9) me.crouch = skill > 0.3;
    if (g.stun > 0) { stepRoses(g, me, DT); continue; }
    if (canGoHome(g) || (g.sprigs.length >= 3 && g.km < turnKm)) { if (g.at) rise(g); if (!me.crouch && go(ROSE.hut, 2)) bringHome(g); stepRoses(g, me, DT); continue; }
    if (g.at) {
      if (g.act) { stepRoses(g, me, DT); continue; }
      think -= DT;
      if (think <= 0) {
        // (the eye: now and then one kind is taken for another)
        const worth = (h) => { const kind = rnd() > 0.86 + 0.14 * skill ? 'open' : h.kind; return TRUSSES[kind].bad || h.bee > 1.5 ? -1 : ROSE.points[kind]; };
        const list = g.at.heads.filter((h) => h.state === 'on').map((h) => [worth(h), h]).sort((a, b) => b[0] - a[0]), best = list[0];
        if (!best || best[0] < (skill > 0.6 ? 60 : 15) || g.at.cut >= halfOf(g.at)) { done.add(g.at.i); rise(g); target = null; } else if (g.sel !== best[1]) {
          const a = lie(g, g.sel), b = lie(g, best[1]); heading = g.sel; look(g, b[0] - a[0], b[1] - a[1]); if (heading === g.sel) { g.sel = best[1]; } think = 0.45 - 0.2 * skill;
        } else if (g.wind < ROSE.calm - 0.12 * skill || rnd() < 0.02 * (1 - skill)) { if (!(best[1].bee > 0)) cut(g); think = 0.5; }
      }
      stepRoses(g, me, DT); continue;
    }
    if (g.photo) { stepRoses(g, me, DT); continue; }
    const b = before(g, me.x, me.z);
    if (b?.rare && !seen.has(b.rare.i)) { seen.add(b.rare.i); if (rnd() < 0.5 + 0.5 * skill) shoot(g, b.rare); stepRoses(g, me, DT); continue; }
    // (a protected flower not too far off the way)
    const rare = skill > 0.6 && !target ? g.rare.find((r) => !seen.has(r.i) && Math.hypot(r.x - me.x, r.z - me.z) < 40) : null;
    if (rare) { go(rare, 1.5); stepRoses(g, me, DT); continue; }
    if (!target) {
      const far = (o) => Math.hypot(o.x - me.x, o.z - me.z), hut = (o) => Math.hypot(o.x - ROSE.hut.x, o.z - ROSE.hut.z);
      // (from a few steps off one sees which bush is worth it)
      const val = (o) => o.heads.reduce((s, h) => s + (h.kind === 'opening' ? 1 : h.kind === 'open' ? 0.5 : 0), 0) * (0.4 + 0.6 * skill);
      target = g.bushes.filter((o) => !done.has(o.i) && hut(o) > 110 - 40 * (1 - skill)).sort((p, q) => far(p) - 7 * val(p) - (far(q) - 7 * val(q)))[0];
    }
    if (target && go(target, 1.3)) { kneel(g, target, me.x, me.z); think = 1.6 - 0.9 * skill; }
    stepRoses(g, me, DT);
  }
  return { g, score: g.over ? 0 : rosesScore(g), t: g.t };
}

/** The hare's track: read, followed, stalked and photographed over the real slope */
export function playHare(seed, skill = 0.8, { throughZone = false, rush = false } = {}) {
  const g = createTracking(seed), rnd = mulberry32(seed + 3), w = g.walker, me = { x: HARE.start.x, z: HARE.start.z };
  const read = [[-1779, 3416, 'fox'], [-1758, 3428, 'hare']], round = [[-1806, 3612], [-1808, 3630], [-1822, 3654], [-1848, 3664], [-1880, 3664], [-1897, 3651]], home = [[-1932, 3645], [-1931, 3600], [-1905, 3555]];
  let i = 0, r = 0, h = 0, think = 0, aim = 0;
  const go = (tx, tz, sneak = false, stop = false) => {
    const turn = Math.atan2(tx - me.x, tz - me.z) - w.heading, a = turn - Math.round(turn / 6.28318) * 6.28318, gx = Math.sin(w.heading), gz = Math.cos(w.heading);
    const grade = (groundHeight(me.x + gx * 1.5, me.z + gz * 1.5) - groundHeight(me.x, me.z)) / 1.5;
    stepWalker(w, { forward: stop ? 0 : Math.abs(a) > 1 ? 0.35 : 1, steer: Math.max(-1, Math.min(1, a * 3)), sneak }, DT, { grade });
    me.x += Math.sin(w.heading) * w.speed * DT; me.z += Math.cos(w.heading) * w.speed * DT;
    return Math.hypot(tx - me.x, tz - me.z) < 1.3;
  };
  for (let n = 0; n < 30 * 760 && !g.home; n++) {
    if (g.t > HARE.limitS) return { g, score: 0, t: g.t };
    const stand = () => go(me.x + Math.sin(w.heading), me.z + Math.cos(w.heading), true, true);
    if (g.card) { stand(); think += DT; if (!g.card.answer && think > 2.4 - 1.2 * skill) { const right = g.card.choices.indexOf(g.card.trail.what); answerCard(g, rnd() < 0.55 + 0.45 * skill ? right : (right + 1) % 4); } } else if (!g.found) {
      think = 0; const [x, z] = read[i];
      if (go(x, z)) { const here = printHere(g, me.x, me.z); if (here) openCard(g, here); if (i < read.length - 1) i++; }
    } else if (g.leg >= 6) { if (go(...home[h]) && h < home.length - 1) h++; if (Math.hypot(me.x - HARE.finish.x, me.z - HARE.finish.z) < 4) arrive(g); } else {
      think = 0;
      const stalk = g.leg === 2 || g.leg === 5, a = g.hare, d = Math.hypot(a.x - me.x, a.z - me.z), sneak = !rush && stalk && d < 34, wait = !rush && ((a.up && stalk && d < 34 && rnd() < 0.55 + 0.45 * skill) || (w.breath > 0.8 && !stalk && false) || (stalk && d < 36 && w.breath > 0.5));
      if (stalk && a.state === 'rest' && d < 17 + 6 * (1 - skill) && w.breath < 0.6) { stand(); aim += DT; if (aim > 2.2 - skill) { aim = 0; shutter(g, { what: rnd() < 0.5 + 0.5 * skill ? 'hare' : null, centre: 0.45 + 0.5 * skill * rnd(), far: d, still: 1 - w.breath }); } } else if (g.leg === 1) go(LANDING.x, LANDING.z);
      else if (g.leg === 4) { if (throughZone) go(-1895, 3648); else { const q = g.deer[0], near = Math.hypot(q.x - me.x, q.z - me.z); if (skill > 0.6 && near < 38 && !q.shot && q.state === 'rest' && !(w.breath > 0.6)) { stand(); aim += DT; if (aim > 1.6) { aim = 0; shutter(g, { what: 'deer', centre: 0.5 + 0.5 * skill * rnd(), far: near, still: 1 - w.breath }); } } else if (go(...round[r], skill > 0.4 && near < 44, q.up && near < 40 && skill > 0.4) && r < round.length - 1) r++; } } else if (stalk && a.state !== 'rest') stand(); else {
        const T = trailOf(g), p = routePoint(T, Math.min(T.length, g.s + 2.4), 0); go(p.x, p.z, sneak, wait);
        const here = printHere(g, me.x, me.z); if (here && skill > 0.7 && !stalk && rnd() < 0.05) openCard(g, here);
      }
    }
    stepTracking(g, me, DT);
  }
  void SEATS; void BEYOND;
  return { g, score: g.home ? trackingScore(g) : 0, t: g.t, me };
}

/** The post round: along POST_ROUTE at a careful driver's pace, the stops, the letters by postcode */
export function playPost(seed, skill = 0.8, { late = true, seconds = 800 } = {}) {
  const g = createPost(seed), rnd = mulberry32(seed + 5), R = ROUND_WAY, van = { x: 0, z: 0, heading: 0, speed: 0 }, step = 1 / 30;
  // (where the van's middle stands on the way when its door is beside each box)
  const at = []; { let from = 0; for (const b of g.boxes) { let best = 1e9, s0 = 0; for (let s = from; s < R.length; s += 0.5) { const p = routePoint(R, s, 0), d = Math.hypot(p.x - b.x, p.z - b.z); if (d < best) { best = d; s0 = s; } else if (best < 9 && d > 40) break; } at.push(s0 - POST_GAME.door); from = s0; } }
  let s = 0, v = 0, i = 0, wait = 0, aim = null, letter = null, react = 0, press = -1;
  for (let n = 0; n < seconds * 30 && !g.done; n++) {
    if (g.t > POST_GAME.limitS) return { g, score: 0, t: g.t };
    if (i < at.length && aim === null) aim = Math.min(R.length - 0.1, at[i] + (rnd() - 0.5) * 2 * (0.3 + 3.6 * (1 - skill)));
    const someone = late ? g.people.find((q) => ['waves', 'runs', 'hands'].includes(q.state) && (q.kind === 'runs' ? q.t < 12 : q.at > s - 3)) : null;
    let goal = i < at.length ? aim : R.length; if (someone && someone.kind === 'waves' && skill > 0.4) goal = Math.min(goal, someone.at);
    const stopNow = someone && (someone.state === 'hands' || someone.kind === 'runs') && skill > 0.4, d = goal - s, p0 = routePoint(R, s, 0), p1 = routePoint(R, Math.min(R.length, s + 9), 0), bend = Math.abs(Math.atan2(Math.sin(p1.heading - p0.heading), Math.cos(p1.heading - p0.heading))) / 9;
    const top = Math.min(11.5 + 2 * skill, bend > 0.004 ? Math.sqrt(2.8 / bend) : 99), want = stopNow || d <= 0.12 ? 0 : Math.min(top, Math.sqrt(2 * 3.2 * Math.max(0, d - 0.1)));
    v += Math.max(-4.2 * step, Math.min(2.5 * step, want - v)); v = Math.max(0, v); if (d < 0.2 && v < 0.6) v = 0; s = Math.min(R.length, s + v * step);
    const p = routePoint(R, s, 0); van.x = p.x; van.z = p.z; van.heading = p.heading; van.speed = v;
    // (a turn of the way itself is no knock)
    g.ride.has = false;
    if (g.at && g.at.i === i && v < 0.05) {
      const D = POST_GAME.dog;
      if (i === D.box && g.dog.state === 'guards') { if (g.dog.throwT <= 0) { if (press < 0) { useKey(g, true); press = 0; } else if ((press += step) > D.chargeS * (0.6 + (rnd() - 0.5) * 0.5 * (1 - skill))) { useKey(g, false); press = -1; } } } else if (!g.sort) { if ((wait += step) > 0.5) { useKey(g, true); wait = 0; } } else {
        const S = g.sort, l = S.box.hand[S.i];
        if (l && l !== letter) { letter = l; react = 0; }
        if (l && S.fly <= 0 && S.hold <= 0 && (react += step) > 1.25 - 0.62 * skill + 0.25 * rnd() + (l.hand ? 0.15 : 0)) { const right = l.tray === 'any' ? 1 : TRAYS.indexOf(l.tray); sortInto(g, rnd() < 0.7 + 0.295 * skill ? right : (right + 1) % 3); letter = null; }
      }
    }
    stepRound(g, van, step);
    if (i < at.length && g.boxes[i].done) { i++; aim = null; }
    if (i >= at.length || s >= R.length) handIn(g, van, step);
  }
  return { g, score: g.done ? postScore(g) : 0, t: g.t, s };
}
