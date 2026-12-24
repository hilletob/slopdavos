import { CHEESES, RACLETTE, choose, press, rightness, stepCounter, swing, waiting } from '../../js/missions-data-raclette.js';
import { apresAdvance, apresDown, apresTap, apresUp } from '../../js/missions-data-apres.js';
import { GIPFELI, GIPFELI_ROUTE, stepGipfeli, throwEnd, throwStart } from '../../js/missions-data-gipfeli.js';
import { routePoint } from '../../js/missions-data-work.js';
import { EXBAR, barPress, barWaiting, chooseDrink, chooseSide, pushAt, pushFor, stepBar } from '../../js/missions-data-exbar.js';

// Players for the games behind a counter (raclette, the bar), to try the rules and set the medals: `skill` 0..1

const DT = 1 / 60, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Looks at the orders, puts under the grill what is wanted next, scrapes what is right. Returns the frame's `hold` */
export function racletteBot(g, skill = 1, rnd = Math.random) {
  let wait = 0, stop = null, until = 0;
  const R = RACLETTE, slow = () => (0.08 + 0.75 * (1 - skill)) * (0.6 + rnd() * 0.8);
  const mid = (want) => (R[want][0] + R[want][1]) / 2 + (rnd() - 0.5) * 0.26 * (1 - skill);
  let goal = {};
  return () => {
    if (g.knife) return g.knife.s < stop;
    if (until > 0) { until -= DT; return true; }
    if (wait > 0) { wait -= DT; return false; }
    // the next want of every wheel: the guest who has waited longest
    const wants = CHEESES.map((_c, i) => waiting(g).filter((q) => q.cheese === i).sort((a, b) => b.wait - a.wait));
    const act = (i, f) => { if (g.at !== i) { choose(g, i); wait = slow() * 0.6; return false; } return f(); };
    for (const w of g.wheels) {
      const list = wants[w.i];
      for (const q of list) {
        const key = `${q.id}`; goal[key] ??= mid(q.want);
        if (w.melt >= goal[key] - 0.02 && (rightness(w.melt, q.want) || w.melt < goal[key] + 0.1)) return act(w.i, () => { const crust = skill > 0.6 && w.plates >= R.crust && q.want === 'crisp'; stop = crust ? 0.999 : (R.portion[0] + R.portion[1]) / 2 + (rnd() - 0.5) * 0.7 * (1 - skill); wait = 0; if (press(g)) { wait = slow(); return true; } wait = 0.3; return false; });
      }
      if (w.melt >= R.burnt) return act(w.i, () => { stop = 0.6; press(g); wait = slow(); return true; });
    }
    // out with what is melted and unwanted, in with what is wanted most
    const need = (w) => (wants[w.i].length ? 1 + wants[w.i][0].wait / R.patience : 0);
    for (const w of g.wheels) if (w.slot >= 0 && w.melt > 0.62 && !wants[w.i].some((q) => goal[q.id] > w.melt)) return act(w.i, () => { swing(g); wait = slow(); return false; });
    const out = g.wheels.filter((w) => w.slot < 0 && w.melt < 0.62).sort((a, b) => need(b) - need(a))[0], ins = g.wheels.filter((w) => w.slot >= 0);
    if (out && ins.length < R.slots) return act(out.i, () => { swing(g); wait = slow(); return false; });
    if (out && need(out) > 0) { const idle = ins.find((w) => need(w) === 0); if (idle) return act(idle.i, () => { swing(g); wait = slow(); return false; }); }
    return false;
  };
}
export function playRaclette(g, skill, rnd) { const bot = racletteBot(g, skill, rnd); let n = 0; while (!g.done && n++ < 60 * 200) stepCounter(g, DT, bot()); return g; }

/** Behind the bar: the guest who has waited longest and whose side is free, his drink, the line, his mark */
export function barBot(g, skill = 1, rnd = Math.random) {
  const E = EXBAR, slow = () => (0.06 + 0.55 * (1 - skill)) * (0.6 + rnd() * 0.8), off = () => (rnd() + rnd() - 1) * (1 - skill);
  let wait = 0, q = null, stop = 0;
  const free = (o) => { const s = E.spots[o.place]; return !g.glasses.some((k) => k.side === s.side && (k.state === 'stray' || k.state === 'drunk') && k.d < s.d + 0.05); };
  return () => {
    if (g.step === 'pour') { const go = g.fill < stop; if (!go) wait = slow(); return go; }
    if (g.step === 'push') {
      const p = pushAt(g.pushT);
      const go = !(g.pushT < E.push ? p >= stop : p <= stop && g.pushT < 2 * E.push);
      if (!go) { q = null; wait = slow(); }
      return go;
    }
    if (wait > 0) { wait -= DT; return false; }
    if (g.step === 'empty') {
      const list = barWaiting(g).filter((o) => !g.glasses.some((k) => k.state === 'runs' && k.side === E.spots[o.place].side)).sort((a, b) => b.wait - a.wait);
      q = list.find(free) || (skill < 0.4 ? list[0] : null);
      if (!q) return false;
      if (g.drink !== q.drink) { chooseDrink(g, q.drink); wait = slow() * 0.6; return false; }
      stop = (E.line[0] + E.line[1]) / 2 + off() * 0.45; barPress(g); return true;
    }
    if (!q || q.state !== 'wait') q = barWaiting(g).filter((o) => o.drink === g.drink).sort((a, b) => b.wait - a.wait)[0] || null;
    if (!q) return false;
    const s = E.spots[q.place];
    if (g.side !== s.side) { chooseSide(g, s.side); wait = slow() * 0.6; return false; }
    stop = pushFor(s.d / (g.wet > 0 && skill > 0.5 ? 1 + E.slick : 1)) + off() * 0.16; barPress(g); return true;
  };
}
export function playBar(g, skill, rnd) { const bot = barBot(g, skill, rnd); let n = 0; while (!g.done && n++ < 60 * 200) stepBar(g, DT, bot()); return g; }

/** The Gipfeli round on a bike that keeps to the right of the road: leads by the bag's flight, lets go at the right swing.
 *  As in the town: three times it is stuck behind a car for a while, now and then it touches one */
export function playGipfeli(g, skill, rnd = Math.random) {
  const G = GIPFELI, bike = { x: 0, z: 0, heading: 0, speed: 0 }, v = 4.2 + 1.9 * skill, off = () => (rnd() + rnd() - 1) * (1 - skill);
  const jams = [0.18, 0.46, 0.74].map((k) => ({ s: (k + rnd() * 0.14) * GIPFELI_ROUTE.length, t: 5 + rnd() * 5, hit: rnd() > 0.3 + 0.6 * skill }));
  let s = 0, n = 0, plan = null;
  while (!g.done && n++ < 60 * 400) {
    const jam = jams.find((j) => s > j.s && j.t > 0);
    if (jam) { jam.t -= DT; if (jam.hit) { jam.hit = false; bike.speed = 0.5; } }
    s += bike.speed * DT; bike.speed += ((jam ? 2.2 : v) - bike.speed) * DT;
    const p = routePoint(GIPFELI_ROUTE, s, -1.4); bike.x = p.x; bike.z = p.z; bike.heading += Math.atan2(Math.sin(p.heading - bike.heading), Math.cos(p.heading - bike.heading)) * (n === 1 ? 1 : 0.07);
    stepGipfeli(g, bike, DT);
    if (g.arm) { if (g.arm.t >= plan.t) { throwEnd(g, bike); plan = null; } continue; }
    const q = g.stops.find((o) => o.state === 'wait' && o.left > g.air.filter((b) => b.state === 'air' && b.stop === o.i).length && o.at > g.s - 1);
    if (!q || g.wait > 0) continue;
    const d = q.d + (q.side > 0 ? 1.4 : -1.4), power = clamp((d - G.near) / (G.far - G.near), 0.02, 1), t = power * G.swing, T = G.flight[0] + G.flight[1] * d;
    if (q.at - g.s <= (bike.speed - (q.run || 0)) * t + bike.speed * T * G.drag - (q.run || 0) * T + (q.left > 1 ? 1.8 * skill : 0) + off() * 3) { plan = { t: Math.max(0.03, t + off() * 0.22) }; throwStart(g, q.side); }
  }
  return g;
}

/** Dances the track: every beat a little off, now and then the wrong move, more often from memory */
export function playApres(g, skill, rnd = Math.random) {
  const spread = 0.022 + 0.085 * (1 - skill), gauss = () => (rnd() + rnd() + rnd() - 1.5) * 1.4, acts = [];
  for (const n of g.chart.notes) { if (rnd() < 0.16 * (1 - skill)) continue; const wrong = rnd() < (n.echo >= 0 ? 0.3 : 0.08) * (1 - skill); acts.push({ t: n.t + gauss() * spread, f: (t) => apresTap(g, wrong ? ['L', 'R', 'J'].find((m) => m !== n.move) : n.move, t) }); }
  for (const s of g.chart.squats) { acts.push({ t: s.from + Math.abs(gauss()) * spread, f: (t) => apresDown(g, t) }); acts.push({ t: s.to + gauss() * spread, f: (t) => apresUp(g, t) }); }
  acts.sort((a, b) => a.t - b.t);
  for (let t = 0, i = 0; !g.done; t += DT) { while (i < acts.length && acts[i].t <= t) { apresAdvance(g, acts[i].t); acts[i].f(acts[i].t); i++; } apresAdvance(g, t); }
  return g;
}
