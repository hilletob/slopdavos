import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/dom-stub.mjs';
import { mappedRoadAt } from '../js/mapped-geometry.js';
import { groundHeight } from '../js/terrain.js';
import { BENDS, LINE_S, START_S, TDS, TDS_MISSION, WAY, bestAt, createRace, gradeAt, halfAt, held, asked, orderNow, safeAt, stepRace, toGo, wayPoint } from '../js/missions-data-tourdesuisse.js';

// The breakaway at the Tour de Suisse (js/missions-data-tourdesuisse.js): the way down the Flüela road to the finish, and bots
// that ride it as well as three kinds of players do.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ahead = (g) => g.all.filter((o) => o !== g.me && o.fin === null && !o.swing && o.s > g.me.s + 1).sort((a, b) => a.s - b.s)[0];
const BOTS = {
  // takes turns, brakes in time, rides the line, sits in for the last kilometre, sprints out of the last bend past whoever is there
  good(g) {
    const r = g.me, left = toGo(g), i = { pedal: 1, steer: 0, brake: 0, attack: false }, v = safeAt(r.s + r.v * 0.25) * 1.04, o = ahead(g), first = g.line?.[0] === r;
    if (r.v > v + 0.3) { i.brake = Math.min(1, (r.v - v) * 0.6); i.pedal = 0; }
    let want = Math.abs(bestAt(r.s + 6)) > 0.6 && !(o && o.s - r.s < 6) ? bestAt(r.s + 6) : o && o.s - r.s < 12 ? o.off : r.off;
    if (left > 310) {
      if (o && o.s - r.s > 5.5 && o.s - r.s < 60 && r.w > (left < 1200 ? 0.75 : 0.5)) i.attack = true;
      if (first && r.lead > (left < 1100 ? 0.5 : 6.5) && g.gapS > 6) { i.pedal = 0; want = (g.side ||= r.off > 0 ? -1.6 : 1.6); } else g.side = 0;
    } else {
      i.attack = true;
      const h = halfAt(r.s) - 0.2; let best = -1e9;
      for (let x = -h; x <= h; x += 0.3) { let c = -Math.abs(x - r.off) * 0.5; for (const q of g.others) if (q.fin === null && q.s > r.s - 1.5 && q.s - r.s < 14 && Math.abs(q.off - x) < 0.8) c -= q.s - r.s < 2 ? 6 : 3; if (c > best) { best = c; want = x; } }
    }
    i.steer = clamp((want - r.off) * 1.2, -1, 1); if (i.brake) i.attack = false;
    return i;
  },
  // brakes late, no line, takes its turns, goes too late
  middle(g) {
    const r = g.me, left = toGo(g), i = { pedal: 1, steer: 0, brake: 0, attack: false }, v = safeAt(r.s + r.v * 0.1), o = ahead(g);
    if (r.v > v + 0.8) { i.brake = 0.8; i.pedal = 0; }
    let want = o && o.s - r.s < 14 ? o.off : 0;
    if (o && o.s - r.s > 7 && o.s - r.s < 50 && r.w > 0.5) i.attack = true;
    if (g.line?.[0] === r && r.lead > 5) { i.pedal = 0; want = 1.6; }
    if (left < 190) i.attack = true;
    i.steer = Math.abs(want - r.off) > 0.35 ? Math.sign(want - r.off) * 0.8 : 0; if (i.brake) i.attack = false;
    return i;
  },
  // pedals, brakes when it is nearly too late, keeps off the edges, sprints far too early
  weak(g) { const r = g.me; return { pedal: 1, steer: Math.abs(r.off) > halfAt(r.s) * 0.4 ? -Math.sign(r.off) : 0, brake: r.v > safeAt(r.s) * 1.12 ? 0.7 : 0, attack: toGo(g) < 480 }; },
  pedalOnly: () => ({ pedal: 1, steer: 0, brake: 0, attack: false }),
  mash: () => ({ pedal: 1, steer: 0, brake: 0, attack: true }),
  nothing: () => ({ pedal: 0, steer: 0, brake: 0, attack: false })
};
function ride(bot, seed) {
  const g = createRace(seed);
  g.log = [];
  while (!g.done && g.t < 900) { stepRace(g, BOTS[bot](g), 1 / 60); orderNow(g); g.log.push(...g.events.splice(0)); }
  return g;
}
const many = (bot, n = 16) => Array.from({ length: n }, (_, k) => ride(bot, k + 1));
const median = (list) => list.map((g) => g.points).sort((a, b) => a - b)[list.length >> 1];
const { gold, silver, bronze } = TDS_MISSION.medals;

test('the way: on the mapped roads, downhill to Dorf, the finish line on the Talstrasse', () => {
  let off = 0, n = 0;
  for (let s = START_S; s < LINE_S + 60; s += 20) { const p = wayPoint(s); n++; if (!mappedRoadAt(p.x, p.z, () => true)) off++; }
  assert.ok(off / n < 0.02, `${off} of ${n} points beside the roads`);
  const h = (s) => { const p = wayPoint(s); return groundHeight(p.x, p.z); };
  assert.ok(h(START_S) - h(2400) > 90);
  for (let s = START_S; s < 2300; s += 200) assert.ok(gradeAt(s) < 0.01, `uphill at ${s}`);
  const e = wayPoint(LINE_S);
  assert.ok(Math.hypot(e.x + 210, e.z + 149.15) < 1.5);
  assert.ok(Math.cos(e.yaw - 2.379) > 0.99, 'the riders come from the right side');
  assert.ok(LINE_S - START_S > 5000 && WAY.length > LINE_S + 100);
});
test('the bends that count: a dozen, each to be ridden at its speed on the best line', () => {
  assert.ok(BENDS.length >= 8 && BENDS.length <= 18, `${BENDS.length}`);
  for (const b of BENDS) for (let s = b.s0; s <= b.s1; s += 4) assert.ok(asked(s, bestAt(s), b.v * 0.97) <= held(s, bestAt(s), false) + 0.05, `too tight at ${s}`);
});
test('four to six and a half minutes', () => {
  for (const g of [...many('good', 5), ...many('middle', 5)]) assert.ok(g.me.fin > 240 && g.me.fin < 390, `${g.me.fin}`);
});
test('a good rider wins the gold more often than not, a middling one rides for silver, a weak one for bronze at most', () => {
  const good = many('good'), middle = many('middle'), weak = many('weak');
  assert.ok(median(good) >= gold, `good ${median(good)}`);
  assert.ok(median(middle) >= silver * 0.95 && median(middle) < gold, `middle ${median(middle)}`);
  assert.ok(weak.every((g) => g.points < silver), `weak ${Math.max(...weak.map((g) => g.points))}`);
  assert.ok(weak.some((g) => g.points >= bronze));
  assert.ok(good.every((g) => !g.crashes));
});
test('neither doing nothing nor holding one key wins anything', () => {
  for (const bot of ['nothing', 'pedalOnly', 'mash']) for (const g of many(bot, 6)) { assert.ok(g.done); assert.ok(g.points < bronze, `${bot} ${g.points}`); }
  assert.ok(many('pedalOnly', 3).every((g) => g.crashes > 0), 'nobody gets round the bends without braking');
});
test('the bars answer: from one side of the road to the other within a second and a half, a tap is a small correction', () => {
  const go = (steer, s, tuck = false) => { const g = createRace(3); g.me.off = 0; for (let i = 0; i < s * 60; i++) stepRace(g, { pedal: 1, attack: false, brake: 0, steer, tuck }, 1 / 60); return g.me; };
  assert.ok(go(1, 0.7).off > 1.6 && go(-1, 0.7).off < -1.6, `${go(1, 0.7).off} ${go(-1, 0.7).off}`);
  assert.ok(Math.abs(go(1, 0.12).off) < 0.4);
  assert.ok(go(1, 0.7, true).off < go(1, 0.7).off, 'bent low he steers less');
});
test('the mission asks the controllers for the bars (js/controllers.js turnInput): with a driver of its own nobody else does', async () => {
  const { readFileSync } = await import('node:fs');
  assert.match(readFileSync(new URL('../js/missions-tourdesuisse.js', import.meta.url), 'utf8'), /steer: clamp\(cm\.turnInput\(dt\)/);
});
test('a wheel saves strength, an attack costs it', () => {
  const run = (input, s) => { const g = createRace(3); for (let i = 0; i < s * 60; i++) { stepRace(g, input(g), 1 / 60); } return g; };
  const wheel = run((g) => { const o = ahead(g); return { pedal: 1, steer: o ? clamp((o.off - g.me.off) * 1.2, -1, 1) : 0, brake: 0 }; }, 9), attack = run(() => ({ pedal: 1, attack: true, steer: 0, brake: 0 }), 9);
  assert.ok(wheel.me.w > 0.9, `${wheel.me.w}`); assert.ok(attack.me.w < 0.55, `${attack.me.w}`);
});
test('the others attack, take their turns and open the sprint; the field closes in', () => {
  const list = many('good', 8), kinds = new Set(list.flatMap((g) => g.log.map((e) => e.kind)));
  for (const k of ['attack', 'swing', 'turn', 'bend', 'sprint', 'finish']) assert.ok(kinds.has(k), k);
  assert.ok(list.every((g) => g.gapS < TDS.lead * 0.6));
});
test('the mission: of the event, its texts and its result', () => {
  assert.equal(TDS_MISSION.event, 'tour'); assert.equal(TDS_MISSION.season, 'summer');
  const state = { game: ride('good', 1) }, view = TDS_MISSION.objectives.at(-1).check({}, state);
  assert.ok(view.done); assert.equal(TDS_MISSION.score(state), state.game.points); assert.equal(TDS_MISSION.summary(state).length, 1);
  assert.ok(state.game.points < 9000);
});
