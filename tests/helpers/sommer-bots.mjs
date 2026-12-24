import { HUNT, ROCKS, broadside, classOf, createHunt, eyeOf, fire, huntScore, inSight, judge, openCard, rockAt, stepHunt, stepHunter, windOf, CLASS_IDS } from '../../js/missions-data-ibex.js';
import { KINDS, SHROOM, createShrooms, examine, kneelAt, layOut, leave, stepShrooms, take } from '../../js/missions-data-mushrooms.js';
import { SQ, ask, bandFor, createSquirrels, handOut, stepSquirrels, toss, wind } from '../../js/missions-data-squirrel.js';
import { BIO2, PIECES, WAY, createBio, grip, nextStop, stepBio, wayOf } from '../../js/missions-data-bio.js';
import { mulberry32, routePoint } from '../../js/missions-data-work.js';
import { groundHeight } from '../../js/terrain.js';

// The bots of the summer's missions: they play the rules as a person would, `skill` 0..1 (how sure the eye, how quick)

const DT = 1 / 30, wrap = (a) => a - Math.round(a / 6.283185307) * 6.283185307, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** The ibex: some judged through the scope, from rock to rock up to one's own, the shot. rush: straight up, no sneaking; blind: takes any big buck */
export function playIbex(seed, skill = 0.8, { rush = false, blind = false } = {}) {
  const g = createHunt(seed), rnd = mulberry32(seed + 11), w = g.walker, me = { x: HUNT.start.x, z: HUNT.start.z, aim: false }, want = Math.round(2 + 4 * skill), key = (a) => a.judged === g.permit && a.state === 'rest';
  let look = null, lookT = 0, aim = 0, held = 1, way = null, still = 0;
  const go = (tx, tz, sneak) => {
    const a = wrap(Math.atan2(tx - me.x, tz - me.z) - w.heading), gx = Math.sin(w.heading), gz = Math.cos(w.heading);
    stepHunter(w, { forward: Math.abs(a) > 1 ? 0.3 : 1, steer: clamp(a * 3, -1, 1), sneak }, DT, { grade: (groundHeight(me.x + gx * 1.5, me.z + gz * 1.5) - groundHeight(me.x, me.z)) / 1.5 });
    me.x += Math.sin(w.heading) * w.speed * DT; me.z += Math.cos(w.heading) * w.speed * DT;
    return Math.hypot(tx - me.x, tz - me.z);
  }, stand = (sneak = true) => stepHunter(w, { sneak }, DT, {});
  for (let n = 0; n < 30 * 700 && !g.done; n++) {
    const mine = g.herd.filter(key), done = blind ? g.t > 12 : mine.length && g.right + g.wrong >= want;
    me.aim = false;
    if (g.over || g.herd.some((a) => a.state === 'flee')) { stand(false); } else if (!done) {
      stand(false); lookT += DT;
      if (g.card) { if (!g.card.answer && lookT > 3.6 - 1.6 * skill) { const right = CLASS_IDS.indexOf(classOf(g.card.a)); judge(g, rnd() < 0.5 + 0.47 * skill ? right : (right + 1) % 4); lookT = 0; } } else if (lookT > 2.4 - skill) {
        look = g.herd.find((a) => !a.judged && a.state === 'rest' && inSight(me.x, me.z, 1.62, a)); lookT = 0; if (look) openCard(g, look); else go(me.x + 3, me.z, false);
      }
    } else {
      const t = blind ? g.herd.filter((a) => a.state === 'rest' && a.age > 5)[0] : mine.sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0], d = t ? Math.hypot(t.x - me.x, t.z - me.z) : 0;
      if (!t) { stand(); continue; }
      const wind = windOf(g.t), inWind = Math.abs(wrap(Math.atan2(t.x - me.x, t.z - me.z) - wind.dir)) < 0.6 && wind.upwards, ready = d < (rush ? 175 : 150 - 45 * skill) && inSight(me.x, me.z, eyeOf(g, { ...me, aim: true }), t) && (rush || rockAt(me.x, me.z));
      if (ready) {
        me.aim = true; stand(); way = null; still = w.breath; aim += DT; held = clamp(held - DT * 0.2, 0, 1);
        const side = broadside(t, me.x, me.z), behind = g.herd.some((o) => o !== t && o.state === 'rest' && Math.hypot(o.x - t.x, o.z - t.z) < 14 && Math.abs(wrap(Math.atan2(o.x - me.x, o.z - me.z) - Math.atan2(t.x - me.x, t.z - me.z))) < 0.009);
        if (aim > 1.6 && ((side > 0.9 - 0.2 * (1 - skill) && !behind && !t.lie) || rush || aim > 40)) {
          // (the hand: what the sway leaves at this range)
          const ex = { x: me.x, y: groundHeight(me.x, me.z) + eyeOf(g, me), z: me.z }, s = t.sex === 'f' ? 0.82 : t.age < 6 ? 0.95 : 1.03; let off = (0.0004 + 0.0022 * (1 - skill) + 0.004 * still) * d * (0.4 + rnd()); const a = rnd() * 6.28;
          if (!rockAt(me.x, me.z)) off *= 2.6; const p = { x: t.x + Math.sin(t.heading) * 0.2 * s, y: groundHeight(t.x, t.z) + 0.66 * s + Math.sin(a) * off, z: t.z + Math.cos(t.heading) * 0.2 * s }, dx = p.x - ex.x + Math.cos(a) * off * 0.7, dy = p.y - ex.y, dz = p.z - ex.z + Math.cos(a) * off * 0.7, L = Math.hypot(dx, dy, dz);
          fire(g, me, ex, { x: dx / L, y: dy / L, z: dz / L }); aim = 0;
        }
      } else {
        aim = 0;
        if (rush) go(t.x, t.z, false); else {
          // (the next rock on the way that is nearer to it and out of the wind)
          if (!way || Math.hypot(way.x - me.x, way.z - me.z) < 1.2) {
            const c = ROCKS.map((r) => { const away = Math.atan2(r.x - t.x, r.z - t.z), x = r.x + Math.sin(away) * (r.r + 0.5), z = r.z + Math.cos(away) * (r.r + 0.5), dt = Math.hypot(x - t.x, z - t.z), dm = Math.hypot(x - me.x, z - me.z), smell = wind.upwards || g.t > 120 ? Math.abs(wrap(Math.atan2(t.x - x, t.z - z) - 1.35)) < 0.55 : false; return { x, z, s: dm + 1.5 * Math.abs(dt - 105 + 20 * skill) + (smell ? 90 * skill : 0), dm }; }).filter((q) => q.dm > 2).sort((p, q) => p.s - q.s);
            way = c[0];
          }
          const eyes = g.herd.some((a) => a.up && a.sight && a.state === 'rest'), near = d < 200, sneak = skill > 0.3 ? near : d < 150;
          if (g.alarm > 0.42 && eyes && skill > 0.4) stand(); else go(way.x, way.z, sneak && (eyes || d < 140 || inWind));
        }
      }
    }
    stepHunt(g, me, DT);
  }
  return { g, score: huntScore(g), t: g.t };
}

/** The mushrooms: from place to place, how long one looks and how often one is wrong all the same. careless: takes whatever looks good from above */
export function playShrooms(seed, skill = 0.8, { careless = false } = {}) {
  const g = createShrooms(seed), rnd = mulberry32(seed + 5), me = { x: SHROOM.start.x, z: SHROOM.start.z }, T = SHROOM.table;
  let think = 0, goal = null;
  const go = (p, v) => { const dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz), m = Math.min(d, v * DT); if (d > 1e-6) { me.x += (dx / d) * m; me.z += (dz / d) * m; } return d; };
  for (let n = 0; n < 30 * 480 && !g.done && !g.shut; n++) {
    const home = Math.hypot(me.x - T.x, me.z - T.z), left = SHROOM.shutS - g.t;
    if (g.laying) { stepShrooms(g, DT); continue; }
    if (g.at) {
      const m = g.at, K = KINDS[m.kind]; think += DT;
      if (!g.act && think > 0.9 - 0.35 * skill) {
        think = 0;
        if (m.kind === 'flyAgaric') { leave(g); } else if (!careless && !m.under && rnd() < 0.55 + 0.45 * skill) examine(g, 'under');
        else if (!careless && !m.cut && KINDS[m.kind].worth !== null && rnd() < 0.2 + 0.8 * skill) examine(g, 'cut');
        else {
          // (what one has looked at one mostly knows)
          const known = (m.under ? 0.32 : 0) + (m.cut ? 0.12 : 0), sure = 0.5 + known + 0.06 * skill + (m.under && m.cut ? 0.02 : 0), right = rnd() < Math.min(0.99, sure), good = K.worth !== null && !(m.worms && m.cut) && !(m.old && m.under && skill > 0.5);
          if ((right ? good : !good) ? take(g) !== 'taken' : true) leave(g);
        }
      }
    } else if (left < 8 + home / 4.6 || g.grams > 1900) { if (go(T, 5.4) < 2) layOut(g); } else {
      if (!goal || goal.gone || goal.miss) { goal = g.items.filter((m) => !m.gone && !m.miss).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]; if (goal && rnd() > 0.45 + 0.45 * skill) { goal.miss = true; goal = null; } } // (some one walks past)
      if (goal && go(goal, 4.2 + skill) < 1.5) { kneelAt(g, goal); think = 0; }
    }
    stepShrooms(g, DT);
  }
  return { g, score: g.done ? Math.round(g.points) : 0, t: g.t };
}

/** The squirrels: nuts into the band as well as the hand can, the hand held against its wobble, the dog asked to wait. careless: throws anyhow and walks about */
export function playSquirrels(seed, skill = 0.8, { careless = false } = {}) {
  const g = createSquirrels(seed), rnd = mulberry32(seed + 9), me = { x: SQ.place.x, z: SQ.place.z, heading: 0, speed: 0 };
  let wait = 1, aim = 0.5, steer = 0, react = 0, asked = 0;
  for (let n = 0; n < 30 * 230 && !g.done; n++) {
    wait -= DT; me.speed = careless && Math.sin(g.t * 0.5) > 0.6 ? 3 : 0;
    const ready = g.list.filter((s) => s.state === 'about' && s.trust >= SQ.handAt && !s.friend), again = g.list.filter((s) => s.state === 'about' && s.friend), open = g.list.filter((s) => s.state === 'about' && !s.friend && s.trust < SQ.handAt).sort((a, b) => b.trust - a.trust);
    if (g.dog.state === 'walks' && !g.dog.asked && rnd() < 0.02 * skill * skill * 3 && asked < 9) { ask(g); }
    if (g.hand) {
      if (!g.hand.who && !ready.length && !again.length) handOut(g, false);
      else { react -= DT; if (react <= 0) { react = 0.34 - 0.27 * skill; const lead = g.hand.x + g.hand.v * (0.1 + 0.32 * skill); steer = clamp(-lead * (1.3 + 2.2 * skill) + (rnd() - 0.5) * 0.9 * (1 - skill), -1, 1); } const s = g.hand.who; if (s) me.heading = Math.atan2(s.x - me.x, s.z - me.z); }
    } else if (g.charge >= 0) {
      if (Math.abs(g.charge - aim) < 0.03 || wait < -2) { toss(g, me); wait = 1.5 - 0.8 * skill; }
    } else if (wait <= 0) {
      if (ready.length || (again.length && !open.length)) { handOut(g, true); steer = 0; } else if (open.length && g.lying.length < 2) {
        const s = open[0]; me.heading = Math.atan2(s.x - me.x, s.z - me.z); const [a, b] = bandFor(s); aim = clamp((a + b) / 2 + (rnd() - 0.5) * (careless ? 0.9 : 0.05 + 0.42 * (1 - skill)), 0.02, 0.98); wind(g); wait = 1;
      }
    }
    stepSquirrels(g, me, DT, g.hand ? steer : 0);
  }
  return { g, score: Math.round(g.points), t: g.t };
}

/** The kitchen waste: along the way at a pace the barrels stand (margin 1: just at what they bear), the grate, the digester */
export function playBio(seed, skill = 0.8, { margin = 0.75 + 0.1 * skill } = {}) {
  const g = createBio(seed), rnd = mulberry32(seed + 13), R = WAY, truck = { x: 0, z: 0, heading: 0, speed: 0, spin: 0, hand: false, feed: false };
  const at = g.stops.map((k) => { let best = 0, d = 1e9; for (let s = k.s - 12; s < k.s + 12; s += 0.25) { const p = routePoint(R, Math.max(0, s - BIO2.rear), 0), q = Math.hypot(p.x - k.x, p.z - k.z); if (q < d) { d = q; best = s; } } return best; });
  const bend = (s) => { const a = routePoint(R, Math.max(0, s - 3), 0).heading, b = routePoint(R, Math.min(R.length, s + 3), 0).heading; return Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) / 6; };
  let s = 0, v = 0, off = null, last = null, react = 0, seen = null, wild = 0;
  for (let n = 0; n < 30 * 1100 && !g.done && !g.late; n++) {
    const k = nextStop(g), i = k ? k.i : 6;
    if (g.belt) {
      v = 0; const b = g.belt, p = b.list.find((q) => { const w = wayOf(b, q); return !q.out && !q.gone && w !== null && w >= BIO2.belt.window[0] + 0.02; });
      if (p && p !== seen) { seen = p; react = (0.26 + 0.42 * (1 - skill)) * (0.7 + 0.6 * rnd()); p.want = rnd() < 0.8 + 0.19 * skill ? !PIECES[p.what] : !!PIECES[p.what] && rnd() < 0.5; }
      if (seen && !seen.out && !seen.gone && (react -= DT) <= 0 && seen.want) { seen.want = false; grip(g); }
    } else if (g.dose) { const D = g.dose, aim = 0.64 - 0.25 * D.feed * skill; if (n % Math.round(3 + 16 * (1 - skill)) === 0) truck.feed = D.p < aim; } else {
      if (off === null || last !== i) { last = i; off = (rnd() - 0.5) * 2 * (0.3 + 3.2 * (1 - skill)); wild = rnd() < 0.16 * (1 - skill) ? 1.55 : 1; }
      const goal = k ? at[i] + off : R.length - 3, d = goal - s; let top = 12.8;
      for (let a = 0; a < 40; a += 2) { const c = bend(Math.min(R.length, s + a)); if (c > 1e-3) top = Math.min(top, Math.sqrt((BIO2.side * margin * wild) / c + 2 * 1.9 * a)); }
      const want = Math.min(top, Math.sqrt(2 * 2.0 * margin * wild * Math.max(0, d)) + 0.05);
      v += clamp(want - v, -3 * margin * wild * DT, 1.7 * DT); if (d < 0.15 && v < 0.7) v = 0; s = Math.min(R.length, s + v * DT);
    }
    const p = routePoint(R, s, 0), h = truck.heading; truck.spin = n ? Math.atan2(Math.sin(p.heading - h), Math.cos(p.heading - h)) / DT : 0; Object.assign(truck, { x: p.x, z: p.z, heading: p.heading, speed: v }); truck.spin = v * bend(s) / Math.max(1, 1) * (v > 0 ? 1 : 0);
    stepBio(g, truck, DT);
  }
  return { g, score: g.done ? Math.round(g.points) : 0, t: g.t };
}
