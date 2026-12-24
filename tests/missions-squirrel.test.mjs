import assert from 'node:assert/strict';
import test from 'node:test';
import { PATH, SQ, SQUIRRELS, SQUIRREL_MISSION, alongPath, ask, bandFor, createSquirrels, dogAt, dogDist, handOut, reachOf, stepSquirrels, toss, wind } from '../js/missions-data-squirrel.js';
import { getMission } from '../js/missions-data.js';
import { medalFor } from '../js/missions-progress.js';
import { groundHeight } from '../js/terrain.js';
import { playSquirrels } from './helpers/sommer-bots.mjs';

const M = SQUIRREL_MISSION, DT = 1 / 30, me = { x: SQ.place.x, z: SQ.place.z, heading: 0, speed: 0 };
const one = (trust = 0.2, seed = 3) => { const g = createSquirrels(seed), s = g.list[0]; g.list = [s]; g.dog.t = 1e9; Object.assign(s, { state: 'about', trust, h: 0, x: me.x, z: me.z + SQ.dare(trust) + 1.4, t: 9, tx: me.x, tz: me.z + SQ.dare(trust) + 1.4 }); return [g, s]; };
const run = (g, s, steer = 0) => { for (let t = 0; t < s; t += DT) stepSquirrels(g, me, DT, steer); };
const throwAt = (g, share) => { stepSquirrels(g, me, 0); wind(g); g.charge = share; return toss(g, me); };

test('the mission: by points under new rules; six trees off the path, not in the lake', () => {
  assert.equal(getMission('squirrel-trail'), M); assert.equal(M.rules, 2); assert.equal(M.board, 'squirrel-trail-2'); assert.equal(M.score(M.createState()), 0); assert.equal(SQUIRRELS.length, 6);
  const L = 90; for (const { tree, name } of SQUIRRELS) { let d = 1e9; for (let s = 0; s < L + 40; s += 0.5) { const p = alongPath(s); d = Math.min(d, Math.hypot(p.x - tree.x, p.z - tree.z)); } assert.ok(d > 2.2, `${name}: ${d.toFixed(1)} m off the path`); assert.ok(groundHeight(tree.x, tree.z) > 3, name); assert.ok(Math.hypot(tree.x - SQ.place.x, tree.z - SQ.place.z) < 18); }
  assert.ok(PATH.length > 6 && dogAt() > SQ.dog.from * 0.9);
});

test('throwing: just outside the line it dares to wins trust, too far out little, inside it nobody comes', () => {
  const after = (d) => { const [g, s] = one(); const n = throwAt(g, (d - SQ.throwMin) / (SQ.throwMax - SQ.throwMin)); assert.ok(Math.abs(n.d - d) < 0.4); run(g, 6); return [s.trust, g]; };
  const dare = SQ.dare(0.2), [well] = after(dare + 0.5), [far] = after(dare + 2.6), [near, g] = after(dare - 2.5);
  assert.ok(well > far + 0.1 && far > 0.2 && near === 0.2, `${well}, ${far}, ${near}`); assert.equal(g.stolen, 1, 'the nutcracker has it');
  const [, s] = one(0.5), [a, b] = bandFor(s); assert.ok(reachOf(a) - SQ.dare(0.5) < 0.05 && b > a);
});

test('the hand: who trusts comes, a hand let go to its wobble scares it, nobody comes to a stranger', () => {
  const [g, s] = one(0.9); handOut(g, true); run(g, 1); assert.equal(s.state, 'come'); run(g, 14); assert.ok(['flee', 'climb', 'tree'].includes(s.state) || g.scared > 0, 'left to itself the hand jerks');
  const [h, q] = one(0.3); handOut(h, true); run(h, 2); assert.equal(h.hand.who, null); assert.equal(q.friend, false);
});

test('haste and the dog send them up; asked in time the people wait', () => {
  const [g, s] = one(0.4); stepSquirrels(g, { ...me, speed: 4 }, DT); assert.equal(s.state, 'flee'); assert.ok(s.trust < 0.4);
  const d = createSquirrels(4); d.t = 40; d.dog.t = 0.01; stepSquirrels(d, me, 0.02); assert.equal(d.dog.state, 'walks'); while (dogDist(d) > 25) stepSquirrels(d, me, DT); assert.ok(ask(d)); assert.equal(d.dog.state, 'waits'); assert.equal(ask(d), false);
});

test('the bots: gold for a calm one, little for one who throws anyhow and walks about', () => {
  const mean = (...o) => { let s = 0; for (let i = 1; i <= 8; i++) s += playSquirrels(i * 13, ...o).score; return s / 8; };
  const good = mean(0.8), poor = mean(0.2), careless = mean(0.8, { careless: true });
  assert.equal(medalFor(good, M.medals, true), 'gold', `${good}`); assert.ok(poor >= M.medals.bronze && poor < M.medals.gold, `${poor}`); assert.ok(careless < M.medals.bronze, `${careless}`);
  assert.equal(M.summary({ game: playSquirrels(13, 0.8).g }).length, 2);
});
