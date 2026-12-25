import assert from 'node:assert/strict';
import test from 'node:test';
import { ADITS, MINE_LIFT, MINE_MISSION, MINE_MISSIONS, TOUR_MISSION } from '../js/missions-data-mine.js';
import { BEAMS, CHAMBERS, FLEE_WAY, ORE, RIDE_CART, createOre, inCover, oreBot, orePoints, playOre, stepOre } from '../js/missions-data-mine-ore.js';
import { RIDE, createRide, rideBot, rideNext, rideTrack, stepRide } from '../js/missions-data-mine-ride.js';
import { BRIDGE, DEAD, ESCAPE, NODES, QUIZ, TOUR, UP_WAY, answerTour, createTour, playTour, stepTour, tourBot, tourPoints, wayToJoeri } from '../js/missions-data-mine-tour.js';
import { Cave, Rockfall, bakeLight, createWalker, gallery, hall, probeLight, stepWalker, wayAt } from '../js/mine-cave.js';
import { MISSIONS, getMission } from '../js/missions-data.js';
import { medalFor } from '../js/missions-progress.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';

// (the Silberberg's rules are free of three.js and the DOM: the bots play both missions here)

const median = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
const SEEDS = [1, 2, 3, 4, 5, 6, 7];
const medalOf = (mission, score) => medalFor(score, mission.medals, true);
const RANK = { gold: 3, silver: 2, bronze: 1 };

test('the Silberberg missions are listed, all year, on foot, judged by points; the adits within the map', () => {
  assert.equal(getMission('silberberg-mine'), MINE_MISSION);
  assert.equal(getMission('silberberg-tour'), TOUR_MISSION);
  for (const m of MINE_MISSIONS) {
    assert.ok(MISSIONS.includes(m)); assert.equal(m.season, null); assert.equal(m.mode, 'person'); assert.equal(m.rules, 2);
    assert.ok(m.scoreMode && m.medals.gold > m.medals.silver && m.medals.silver > m.medals.bronze);
    assert.ok(m.objectives.slice(1).every((o) => o.inside) && !m.objectives[0].inside);
  }
  const [x0, z0, x1, z1] = DAVOS_DATA.meta.bounds;
  for (const a of Object.values(ADITS)) for (const p of [a, a.door]) assert.ok(p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1);
});

test('a cave: its rock is closed round the ways, the walls hold, the light falls off', () => {
  const c = new Cave([gallery([0, 0], [0, 12], 2, 3.5), hall([0, 16], 6, 6)], { voxel: 0.7 }), { position, normal, index } = c.build();
  assert.ok(index.length > 3000 && index.length % 3 === 0);
  // every triangle's edge belongs to two of them: no hole one could look through
  const edges = new Map();
  for (let t = 0; t < index.length; t += 3) for (let k = 0; k < 3; k++) { const a = index[t + k], b = index[t + ((k + 1) % 3)], key = a < b ? a * 1e6 + b : b * 1e6 + a; edges.set(key, (edges.get(key) || 0) + 1); }
  assert.ok([...edges.values()].every((n) => n % 2 === 0));
  const w = createWalker(0, 2);
  for (let i = 0; i < 900; i++) { const a = i * 0.021; stepWalker(w, c, { x: Math.cos(a), z: Math.sin(a) }, 1 / 30); assert.ok(c.edge(w.x, w.z) <= -0.4 && c.field(w.x, w.y + 1, w.z) < 0, 'never in the wall'); }
  const lamp = [{ x: 0, y: 2.4, z: 16, c: [1, 0.6, 0.3], s: 3, r: 10 }], near = probeLight(lamp, 0, 1, 15), far = probeLight(lamp, 0, 1, 8);
  assert.ok(near[0] > far[0] && near[0] > near[2]);
  assert.equal(bakeLight(position, normal, lamp, null).length, (position.length / 3) * 4);
});

test('a stone announces itself and hits only who stays under it', () => {
  for (const stay of [true, false]) { const r = new Rockfall(), w = { x: 0, z: 0 }; r.add(0, 0, 1, 1.2); let landed = null; for (let t = 0; t < 2 && !landed; t += 0.05) { if (!stay && t > 0.6) w.x = 2; landed = r.step(0.05, w)[0]; if (landed) assert.ok(t > 1.1); } assert.equal(landed.hit, stay); }
});

test('ore: every place of the shift can be reached, the way out is open', () => {
  const g = createOre(1), c = g.cave;
  for (const q of CHAMBERS) for (const p of [...q.holes, q.fuse, { x: q.cart[0], z: q.cart[1] }, { x: q.cover[0], z: q.cover[1] }]) assert.ok(c.edge(p.x, p.z) < -0.45, 'room to stand');
  for (let s = 0; s < FLEE_WAY.length; s += 0.5) { const p = wayAt(FLEE_WAY, s); assert.ok(c.edge(p.x, p.z) < -1.2); }
  for (const b of BEAMS) { const p = wayAt(FLEE_WAY, b.s), x = p.x + p.tz * b.side * 1.3, z = p.z - p.tx * b.side * 1.3; assert.ok(c.edge(x, z) < -0.45 && Math.hypot(x - b.x, z - b.z) > b.r + 0.45, 'past the timber on the other side'); }
  assert.ok(c.edge(...RIDE_CART) < -0.5);
});

test('ore: the powder has its mark, the blast finds who is not in cover', () => {
  const g = createOre(2), h = CHAMBERS[0].holes, step = (act, s) => { for (let t = 0; t < s; t += 1 / 60) stepOre(g, { x: 0, z: 0, act }, 1 / 60); };
  const fill = (i, s) => { Object.assign(g.w, { x: h[i].x, z: h[i].z, vx: 0, vz: 0 }); step(false, 0.1); step(true, s); step(false, 0.1); return g.holes[0][i].done; };
  assert.equal(fill(0, 0.675 / ORE.fill), 'mark'); assert.equal(fill(1, 0.4 / ORE.fill), 'under'); assert.equal(fill(2, 2), 'over');
  Object.assign(g.w, CHAMBERS[0].fuse); step(false, 0.05); step(true, 0.1); assert.equal(g.phase, 'fuse');
  const points = orePoints(g); assert.ok(!inCover(g)); step(false, ORE.fuse[0] + 0.1);
  assert.equal(g.phase, 'gather'); assert.equal(g.hits, 1); assert.ok(orePoints(g) < points + 1); assert.ok(g.chunks.length > 8);
});

test('the ride: the track never runs into itself, each thing wants its own answer', () => {
  const T = rideTrack();
  for (let i = 0; i < T.n; i += 3) for (let j = i + 45; j < T.n; j += 3) { const d = Math.hypot(T.x[i] - T.x[j], T.z[i] - T.z[j]); if (d < T.w[i] + T.w[j] + 1) assert.ok(Math.abs(T.y[i] - T.y[j]) > Math.max(T.h[i], T.h[j]) + Math.max(T.pit[i], T.pit[j]), `${i} over ${j}`); }
  // (what comes is said early enough: a second and more before a beam)
  const r = createRide(), bot = rideBot(1, 1), seen = new Map();
  while (!r.done) { for (const c of rideNext(r)) if (c.kind === 'duck') { const at = Math.round(r.s + c.d); if (![...seen.keys()].some((k) => Math.abs(k - at) < 3)) seen.set(at, c.d / r.v); } stepRide(r, bot(r), 1 / 60); }
  assert.equal(seen.size, T.beams.length); assert.ok([...seen.values()].every((s) => s > 1.1));
  assert.equal(r.count.hit, 0); assert.equal(r.gap, 'jumped'); assert.ok(r.points > 900);
  const still = createRide(); while (!still.done) stepRide(still, {}, 1 / 60);
  assert.ok(still.points < -300 && still.t < 150, 'hands in the lap: out, but the ore is gone');
  assert.ok(RIDE.jump < RIDE.top);
});

test('the played mine hangs clear of the mountain and its trees, the ride to its end', async () => {
  const { groundHeight } = await import('../js/terrain.js'), T = rideTrack(), TREES = 40;
  const h = ADITS.hilfsstollen.door, d = ADITS.dalvazzer.door, y = groundHeight(h.x, h.z) + MINE_LIFT, y2 = groundHeight(d.x, d.z) + MINE_LIFT;
  for (let i = 0; i < T.n; i += 4) assert.ok(groundHeight(h.x + T.x[i], h.z + T.z[i]) + TREES < y + T.y[i] - T.pit[i], `the ride at ${i}`);
  for (let x = -80; x <= 80; x += 10) for (let z = -40; z <= 140; z += 10) assert.ok(groundHeight(d.x + x, d.z + z) + TREES < y2 - 25);
});

test('ore: a good miner wins gold, a middling one silver, a weak one bronze at most; doing nothing gives nothing', () => {
  const at = (skill) => median(SEEDS.map((q) => { const g = playOre(skill, q); assert.equal(g.phase, 'done', `skill ${skill}, seed ${q}`); assert.ok(g.t > 170 && g.t < 380); return orePoints(g); }));
  assert.equal(medalOf(MINE_MISSION, at(0.95)), 'gold'); assert.equal(medalOf(MINE_MISSION, at(0.6)), 'silver'); assert.ok((RANK[medalOf(MINE_MISSION, at(0.2))] || 0) <= 1);
  const idle = playOre(1, 1, { bot: () => ({ x: 0, z: 0, act: false }), most: 400 });
  assert.equal(orePoints(idle), 0); assert.notEqual(idle.phase, 'done');
});

test('ore: the same day the same mine; greed is punished', () => {
  assert.equal(orePoints(playOre(0.9, 5)), orePoints(playOre(0.9, 5)));
  const g = createOre(3), bot = oreBot(1, 3);
  while (!(g.phase === 'gather' && g.basket.length >= 5) && g.t < 120) stepOre(g, bot(g, 1 / 30), 1 / 30);
  Object.assign(g.w, { x: CHAMBERS[0].c[0], z: CHAMBERS[0].c[1] }); g.pt = ORE.gather[0] - 0.05; g.events.length = 0;
  for (let i = 0; i < 6; i++) stepOre(g, { x: 0, z: 0 }, 1 / 30);
  assert.equal(g.basket.length, 0); assert.ok(g.events.some((e) => e.kind === 'buried') && g.blast === 1);
});

test('the tour: the bridge hangs over the shaft, the old workings lead to Jöri and out', () => {
  const g = createTour(1);
  for (let s = 0; s < UP_WAY.length; s += 0.5) { const p = wayAt(UP_WAY, s); assert.ok(g.up.edge(p.x, p.z) < -0.5, `the way at ${s}`); }
  assert.ok(g.up.edge(BRIDGE.x + 3, (BRIDGE.from + BRIDGE.to) / 2) > 0, 'nobody walks beside the bridge');
  for (let s = 0; s < ESCAPE.length; s += 0.5) { const p = wayAt(ESCAPE, s); assert.ok(g.low.edge(p.x, p.z) < -1); }
  // (every dead end is farther from him than the junction it leaves)
  for (const id of DEAD) { const d = wayToJoeri(NODES[id][0], NODES[id][1]); assert.ok(d.d > wayToJoeri(...NODES.J).d + 15 && !DEAD.includes(d.to)); }
  assert.ok(g.low.floor(NODES.X[0], NODES.X[1]) > 10, 'up to the day');
});

test('the tour: his questions, the hold at the last planks, the rocks that slip', () => {
  const g = createTour(1);
  g.quiz = 'silver'; assert.equal(answerTour(g, QUIZ.silver.right), true); assert.equal(tourPoints(g), TOUR.quiz); assert.equal(answerTour(g, 0), null);
  g.quiz = 'people'; assert.equal(answerTour(g, 0), false); assert.equal(tourPoints(g), TOUR.quiz);
  for (const holds of [true, false]) { const q = createTour(1); q.phase = 'bridge'; q.pt = 0; Object.assign(q.w, { x: BRIDGE.x, z: BRIDGE.from + 5 }); while (q.phase === 'bridge') stepTour(q, { x: 0, z: 1, act: holds && q.grab > 0.3 }, 1 / 60); assert.equal(q.phase, 'fall'); assert.equal(q.saved, holds); }
  const hard = tourBot(1, 1), q = createTour(2);
  while (q.phase !== 'free' && q.t < 400) stepTour(q, hard(q, 1 / 60), 1 / 60);
  q.events.length = 0; for (let t = 0; t < 12; t += 1 / 60) stepTour(q, { x: 0, z: 0.6, act: Math.floor(t * 60) % 60 !== 0 }, 1 / 60);
  assert.ok(q.slips > 0 && q.events.some((e) => e.kind === 'slip' && e.n < 0), 'pulling on while it creaks costs');
});

test('the tour: a good visitor wins gold, a middling one silver, a weak one bronze at most; doing nothing gives nothing', () => {
  const at = (skill) => median(SEEDS.map((q) => { const g = playTour(skill, q); assert.equal(g.phase, 'done', `skill ${skill}, seed ${q}`); assert.ok(g.t > 120 && g.t < 600); return tourPoints(g); }));
  assert.equal(medalOf(TOUR_MISSION, at(0.95)), 'gold'); assert.equal(medalOf(TOUR_MISSION, at(0.45)), 'silver'); assert.ok((RANK[medalOf(TOUR_MISSION, at(0.1))] || 0) <= 1);
  const idle = playTour(1, 1, { bot: () => ({ x: 0, z: 0, act: false }), most: 300 });
  assert.equal(tourPoints(idle), 0); assert.notEqual(idle.phase, 'done');
});

test('both missions say at every step what to do', () => {
  for (const [m, make, step, bot, key] of [[MINE_MISSION, createOre, stepOre, oreBot(1, 1), 'ride'], [TOUR_MISSION, createTour, stepTour, tourBot(1, 1), 'walk']]) {
    const state = m.createState(), first = m.objectives[1].check({}, state); assert.ok(!first.done && first.text);
    state.game = make(1); let i = 1;
    for (let n = 0; i < m.objectives.length && n < 40000; n++) { step(state.game, bot(state.game, 1 / 30), 1 / 30); const v = m.objectives[i].check({}, state); assert.ok(!v.fail); if (v.done) i++; else assert.ok(v.text, `${m.id} ${m.objectives[i].id}`); }
    assert.equal(i, m.objectives.length, `${m.id}: ${key}`); assert.ok(m.score(state) > 0); assert.ok(m.summary(state).length >= 2);
  }
});
