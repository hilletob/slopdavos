import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/dom-stub.mjs';
import { groundHeight } from '../js/terrain.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { BENDS, FIELD, FINISH_LINE, GATE, LAP_S, LINE_S, NORDIC_MISSION, START_S, WAY, XC, asked, bestAt, createCup, gradeAt, halfAt, held, orderNow, safeAt, stepCup, toGo, wayPoint } from '../js/missions-data-nordic.js';

// The skating sprint at Davos Nordic (js/missions-data-nordic.js): the official course, and bots that race it as different players do.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ahead = (h) => h.all.filter((o) => o !== h.me && o.fin === null && o.s > h.me.s + 1).sort((a, b) => a.s - b.s)[0];
const BOTS = {
  // quick off the line, on somebody's skis, brakes in time, on the line through the bends, past them out of the last one
  good(h) {
    const r = h.me, left = toGo(h), i = { go: 1, steer: 0, brake: 0, attack: false, push: h.clock >= 0.2 }, v = safeAt(r.s + r.v * 0.2) * 1.05, o = ahead(h);
    if (r.v > v + 0.2) { i.brake = Math.min(1, (r.v - v) * 0.7); i.go = 0; }
    else if (gradeAt(r.s) < -0.05 && r.v > 7) i.tuck = true;
    let want = Math.abs(bestAt(r.s + 5)) > 0.8 ? bestAt(r.s + 5) : o && o.s - r.s < 12 ? o.off : 0;
    if (r.s - START_S < 60) { want = r.off; i.attack = r.w > 0.8; }
    if (o && o.s - r.s > 6 && o.s - r.s < 40 && r.w > 0.55 && left > 260) i.attack = true;
    if (gradeAt(r.s) > 0.08 && r.w > 0.42) i.attack = true;
    if (left < 175) {
      i.attack = true;
      const w = halfAt(r.s) - 0.3; let best = -1e9;
      for (let x = -w; x <= w; x += 0.3) { let c = -Math.abs(x - r.off) * 0.5; for (const q of h.others) if (q.fin === null && q.s > r.s - 1.5 && q.s - r.s < 12 && Math.abs(q.off - x) < 1) c -= q.s - r.s < 2 ? 6 : 3; if (c > best) { best = c; want = x; } }
    }
    i.steer = clamp((want - r.off) * 1.2, -1, 1); if (i.brake || i.tuck) i.attack = false;
    return i;
  },
  // half a second late, brakes late, no line, sprints when it is nearly over
  middle(h) {
    const r = h.me, left = toGo(h), i = { go: 1, steer: 0, brake: 0, attack: left < 110 || r.s - START_S < 25, push: h.clock >= 0.45 }, v = safeAt(r.s + r.v * 0.1), o = ahead(h);
    if (gradeAt(r.s) > 0.1 && r.w > 0.7) i.attack = true;
    if (r.v > v + 0.6) { i.brake = 0.8; i.go = 0; i.attack = false; }
    const pass = r.w > 0.85 && r.s - START_S > 100 && halfAt(r.s) > 4, want = o && o.s - r.s < 14 ? (pass ? o.off - Math.sign(o.off || 1) * 2.2 : o.off) : 0;
    if (pass && !i.brake) i.attack = true;
    if (o && o.s - r.s > 7 && o.s - r.s < 50 && r.w > 0.5 && !i.brake) i.attack = true;
    i.steer = Math.abs(want - r.off) > 0.35 ? Math.sign(want - r.off) * 0.8 : 0;
    return i;
  },
  weak(h) { const r = h.me; return { go: 1, push: h.clock >= 0.8, steer: Math.abs(r.off) > halfAt(r.s) * 0.4 ? -Math.sign(r.off) : 0, brake: r.v > safeAt(r.s) * 1.12 ? 0.7 : 0, attack: toGo(h) < 560 }; },
  hold: () => ({ go: 1, steer: 0, brake: 0, attack: false }),
  mash: (h) => ({ go: 1, steer: 0, brake: 0, attack: true, push: Math.floor(h.t * 8) % 2 === 0 }),
  nothing: () => ({ go: 0, steer: 0, brake: 0, attack: false })
};
function race(bot, seed) {
  const c = createCup(seed);
  c.events = [];
  for (let t = 0; !c.done && t < 1500; t += 1 / 60) { const h = c.heat; stepCup(c, { ...BOTS[bot](h), next: true }, 1 / 60); orderNow(c); c.events.push(...h.events.splice(0)); c.crashes = Math.max(c.crashes || 0, h.crashes || 0); }
  return c;
}
const cache = new Map(), many = (bot, n = 16) => Array.from({ length: n }, (_, k) => { const id = `${bot}${k}`; if (!cache.has(id)) cache.set(id, race(bot, k + 1)); return cache.get(id); });
const median = (list) => list.map((c) => c.points).sort((a, b) => a - b)[list.length >> 1];
const { gold, bronze } = NORDIC_MISSION.medals;
if (process.env.SHOW) for (const b of Object.keys(BOTS)) { const l = many(b); console.log(b, 'Rang', l.map((c) => c.rank).join(' '), '| Zeiten', l.slice(0, 5).map((c) => c.times.map((t) => t.toFixed(1)).join('/')).join(' '), '| Sieger', l.slice(0, 4).map((c) => c.log[0].list[0].t.toFixed(1)).join(' '), 'Stürze', l.filter((c) => c.crashes).length, 'Punkte', median(l), 'sauber', l.map((c) => c.clean).join(' ')); }

test('the course is the official one: two laps of 592 m, 15 m between its lowest and highest point', () => {
  const lap = LAP_S.second - LAP_S.first;
  assert.ok(Math.abs(lap - 592) < 8, `${lap} m a lap`);
  let lo = Infinity, hi = -Infinity;
  for (let s = LAP_S.first; s < LAP_S.second; s += 2) { const p = wayPoint(s), y = groundHeight(p.x, p.z); lo = Math.min(lo, y); hi = Math.max(hi, y); }
  assert.ok(Math.abs(hi - lo - 15) < 1.5, `${hi - lo} m`);
  const a = wayPoint(START_S), b = wayPoint(LINE_S);
  assert.ok(Math.hypot(a.x - GATE.x, a.z - GATE.z) < 1 && Math.hypot(b.x - FINISH_LINE.x, b.z - FINISH_LINE.z) < 1);
  assert.ok(WAY.length > LINE_S + 20 && WAY.length - LINE_S < 60);
});
test('the second lap runs over the first, and no house stands on the course', () => {
  for (let d = 0; d < 480; d += 10) { const a = wayPoint(LAP_S.first + d), b = wayPoint(LAP_S.second + d); assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 1.2, `${d}`); }
  const inside = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
  const near = DAVOS_DATA.buildings.filter((b) => b.ring[0] > 1050 && b.ring[0] < 1400 && b.ring[1] > -1650 && b.ring[1] < -1300);
  for (let s = 0; s < WAY.length; s += 3) for (const off of [-1, 0, 1]) { const p = wayPoint(s, off * halfAt(s)); for (const b of near) assert.ok(!inside(b.ring, p.x, p.z), `${b.id} on the course at ${s}`); }
});
test('the bends that count: each can be skied at its speed on the best line', () => {
  assert.ok(BENDS.length >= 4 && BENDS.length <= 8, `${BENDS.length}`);
  for (const b of BENDS) for (let s = b.s0; s <= b.s1; s += 2) assert.ok(asked(s, b.v * 0.97) <= held(s, bestAt(s), false) + 0.05, `too tight at ${s}`);
});
test('a heat takes about as long as the real one (2:19.8 in the qualification of December 2025)', () => {
  for (const c of many('good', 6)) for (const r of c.log) assert.ok(r.list[0].t > 128 && r.list[0].t < 158, `${r.list[0].t}`);
});
test('a good skier fights for the win, a middling one gets through a round, a weak one is out', () => {
  const good = many('good'), middle = many('middle'), weak = many('weak');
  assert.ok(good.filter((c) => c.rank <= 6).length >= 12, `finals ${good.map((c) => c.rank)}`);
  assert.ok(good.filter((c) => c.rank === 1).length >= 5 && good.some((c) => c.rank > 1), `wins ${good.map((c) => c.rank)}`);
  assert.ok(middle.filter((c) => c.round > 0).length >= 5 && middle.filter((c) => c.rank === 1).length <= 3, `middle ${middle.map((c) => c.rank)}`);
  assert.ok(weak.filter((c) => c.round > 0).length <= 4, `weak ${weak.map((c) => c.rank)}`);
  assert.ok(median(good) > median(middle) && median(middle) > median(weak));
});
test('neither doing nothing nor holding one key wins anything', () => {
  for (const bot of ['nothing', 'hold', 'mash']) for (const c of many(bot, 6)) { assert.ok(c.done); assert.ok(c.points < bronze, `${bot} ${c.points}`); }
});
test('the start: with the gun is quicker, before it is a false start', () => {
  const go = (push) => { const c = createCup(5), log = []; let sent = 0; for (let t = 0; t < 14 && c.heat.clock < 4; t += 1 / 60) { const now = push(c.heat, sent); if (now) sent++; stepCup(c, { go: 1, steer: 0, push: now }, 1 / 60); log.push(...c.heat.events.splice(0)); } return { s: c.heat.me.s, kinds: log.map((e) => e.kind) }; };
  const quick = go((h, n) => !n && h.clock >= 0.16), late = go((h, n) => !n && h.clock >= 0.7), early = go((h, n) => (n < 2 && h.clock > -1 && h.clock < -0.5));
  assert.ok(quick.s > late.s + 1.5, `${quick.s} ${late.s}`);
  assert.equal(early.kinds.filter((k) => k === 'false').length, 2); assert.ok(early.s < late.s);
});
test('behind somebody it costs less, a sprint costs a lot', () => {
  const run = (input) => { const c = createCup(3); while (c.heat.clock < 45) stepCup(c, { push: c.heat.clock > 0.2, ...input(c.heat) }, 1 / 60); return c.heat.me; };
  const behind = run((h) => { const o = ahead(h), v = safeAt(h.me.s + 2); return { go: 1, brake: h.me.v > v ? 0.6 : 0, steer: o ? clamp((o.off - h.me.off) * 1.2, -1, 1) : 0 }; }), sprint = run((h) => ({ go: 1, attack: true, steer: 0, brake: h.me.v > safeAt(h.me.s + 2) ? 0.6 : 0 }));
  assert.ok(behind.w > sprint.w + 0.3, `${behind.w} ${sprint.w}`);
});
test('the knock-out: the first two go on, a lucky loser by the time, the points by the round', () => {
  const all = ['good', 'middle', 'weak'].flatMap((b) => many(b)), rounds = all.flatMap((c) => c.log);
  for (const r of rounds) { assert.equal(r.list.length, 6); if (r.round !== 'final') { if (r.place <= 2) assert.ok(r.through); if (r.place > 4) assert.ok(!r.through); if (r.lucky) assert.ok(r.time <= r.bar); } }
  assert.ok(rounds.some((r) => r.lucky), 'somebody got through on time');
  for (const c of all) { assert.ok(c.rank >= 1 && c.rank <= 30); assert.ok(c.round === 2 ? c.rank <= 6 : c.round === 1 ? c.rank >= 7 && c.rank <= 12 : c.rank >= 13, `${c.round} ${c.rank}`); }
  assert.ok(gold <= XC.points.final[0] && all.every((c) => c.points > 0 && c.points <= 6000 + 3 * (BENDS.length * XC.points.bend + XC.points.quick)));
  assert.equal(new Set(FIELD.map((f) => f.name)).size, 29);
});
test('the mission: its result in both languages\' texts, a list of its own', () => {
  const state = { game: many('good', 1)[0] };
  assert.equal(NORDIC_MISSION.score(state), state.game.points); assert.equal(NORDIC_MISSION.summary(state).length, 2);
  for (const o of NORDIC_MISSION.objectives) assert.ok(o.check({}, state).done);
  assert.equal(NORDIC_MISSION.board, 'davos-nordic-2');
});
test('the skier of the free ride and the lines are still there for the others', async () => {
  const { createXcSkier, linePoint, makeLine, projectOnLine } = await import('../js/missions-data-sport.js');
  assert.equal(createXcSkier(1).heading, 1);
  const l = makeLine([0, 0, 10, 0]); assert.equal(linePoint(l, 4).x, 4); assert.equal(projectOnLine(l, 3, 2).d, 2);
});
