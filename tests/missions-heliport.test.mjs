import test from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS } from '../js/missions-data.js';
import { medalFor } from '../js/missions-progress.js';
import { DUTY, HELIPORT_MISSION as M, MINE, RINGS, airBusy, createDuty, lagoAt, offer, press, spotOf, stepDuty, toField } from '../js/missions-data-heliport.js';
import { duty, seeded } from './helpers/heliport-bots.mjs';

// tests/missions-heliport.test.mjs — the marshaller of the heliport by the lake (js/missions-data-heliport.js)

const NO = { x: 0, y: 0, down: 0 }, DT = 1 / 30;
const run = (g, p, s, sig = NO) => { const seen = []; for (let t = 0; t < s; t += DT) { stepDuty(g, p, typeof sig === 'function' ? sig(g) : sig, DT); seen.push(...g.events.splice(0)); } return seen; };
const calm = () => { const g = createDuty(seeded(4)); for (const f of g.flights) { f.wind = 0; if (f.i) f.at = 1e6; } return g; };
const hover = (g, p = spotOf(MINE[0])) => { run(g, p, 0.2); press(g); run(g, p, DUTY.inS + 0.3); return g.guiding; };

test('it is played at the WEF, and the field\'s frame leads there and back', () => {
  assert.ok(MISSIONS.includes(M)); assert.deepEqual([M.event, M.season, M.mode, M.board], ['wef', 'winter', 'person', 'wef-heliport-1']);
  const p = lagoAt(84, 27), q = toField(p.x, p.z); assert.ok(Math.hypot(q.t - 84, q.s - 27) < 0.1);
  for (let i = 1; i < RINGS.length; i++) assert.ok(RINGS[i].t - RINGS[i - 1].t > 16, 'the rotors have room');
});
test('called in, waved over the middle, down slowly: on the spot; let down as it hangs it is not', () => {
  const g = calm(), f = hover(g); assert.equal(f?.state, 'guide');
  assert.equal(offer(g).kind, 'down');
  const seen = run(g, spotOf(MINE[0]), 40, () => (g.guiding ? { x: Math.max(-1, Math.min(1, f.u + f.vu)), y: Math.max(-1, Math.min(1, -f.v - f.vv)), down: Math.hypot(f.u, f.v) < 0.4 ? 1 : 0 } : NO));
  const l = seen.find((e) => e.kind === 'landed'); assert.equal(l?.grade, 0); assert.equal(g.perfect, 1);
  const h = calm(), k = hover(h); k.u = 5; k.v = 4; assert.ok(run(h, spotOf(MINE[0]), 14, { x: 0, y: 0, down: 1 }).some((e) => e.kind === 'around')); assert.equal(h.landed, 0);
});
test('the guests follow, but only as fast as they like; behind the machine it costs', () => {
  const land = () => { const g = calm(), f = hover(g); Object.assign(f, { u: 0, v: 0, vu: 0, vv: 0 }); run(g, spotOf(MINE[0]), 16, { x: 0, y: 0, down: 1 }); assert.equal(f.state, 'guests'); return [g, f]; };
  const go = (v) => { const [g, f] = land(), q = f.people[1], p = { t: q.t - 1, s: q.s }, seen = run(g, p, 0.3); for (let t = 0; t < 20; t += DT) { const s = f.pad.s + DUTY.car - p.s; p.s += Math.sign(s) * Math.min(Math.abs(s), v * DT); stepDuty(g, p, NO, DT); seen.push(...g.events.splice(0)); } return [g, seen]; };
  const [a, slow] = go(3.4); assert.ok(!slow.some((e) => e.kind === 'photo')); assert.equal(a.guests, a.flights[0].n); assert.equal(a.flights[0].state, 'ready');
  const [, quick] = go(9); assert.ok(quick.some((e) => e.kind === 'photo'));
  const [g, f] = land(); assert.ok(run(g, { t: f.pad.t, s: f.pad.s + 7 }, 0.2).some((e) => e.kind === 'tail'));
});
test('no take-off while somebody is on the approach; out of fuel it flies on', () => {
  const g = calm(), [a, b] = g.flights; Object.assign(a, { state: 'ready', pad: MINE[0] }); Object.assign(b, { state: 'in', pad: MINE[1], k: 0 });
  run(g, spotOf(MINE[0]), 0.1); assert.ok(airBusy(g)); press(g); assert.ok(g.events.some((e) => e.kind === 'miss')); assert.equal(a.state, 'ready');
  b.state = 'gone'; g.events.length = 0; press(g); assert.equal(a.state, 'off');
  const h = calm(); assert.ok(run(h, { t: 0, s: 0 }, DUTY.fuelS + 1).some((e) => e.kind === 'away'));
});
test('the medals: gold for the quick and exact, less for the slow, nothing for standing about', () => {
  const of = (o) => [1, 2, 3, 4, 5].map((seed) => duty({ ...o, seed }).points).sort((a, b) => a - b)[2], medal = (p) => medalFor(p, M.medals, true);
  const gold = of({ pace: 5, react: 0.25, exact: 1.2, dither: 0.6 }), medium = of({ pace: 4.4, react: 0.4, exact: 2, dither: 1.4, ahead: 0.5 }), weak = of({ pace: 3.8, react: 0.6, exact: 3, dither: 2.5, ahead: 0.2, hasty: true });
  assert.equal(medal(gold), 'gold', `${gold}`); assert.equal(medal(medium), 'silver', `${medium}`); assert.equal(medal(weak), 'bronze', `${weak}`);
  const idle = duty({ idle: true }); assert.equal(idle.points, 0); assert.ok(idle.done); assert.ok(duty({ pace: 5.4, react: 0.1, exact: 0.7, dither: 0.1 }).points < 40000);
});
