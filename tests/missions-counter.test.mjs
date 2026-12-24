import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { RACLETTE, RACLETTE_MISSION, choose, counterPoints, createCounter, guestFor, meltOf, press, release, rightness, stepCounter, swing } from '../js/missions-data-raclette.js';
import { EXBAR, barPoints, barPress, chooseSide, createBar, distOf, pushAt, pushFor, stepBar } from '../js/missions-data-exbar.js';
import { SHOTS_MISSION } from '../js/missions-data-gastro.js';
import { GIPFELI, GIPFELI_MISSION, GIPFELI_ROUTE, GIPFELI_STOPS, createGipfeli, gipfeliPoints, landing, nextSide, stepGipfeli, throwEnd, throwStart } from '../js/missions-data-gipfeli.js';
import { APRES, APRES_CHART, APRES_RHYTHM, BOLGEN_MISSION, apresAdvance, apresDown, apresGame, apresPart, apresPoints, apresTap, apresUp } from '../js/missions-data-apres.js';
import { SLIDE, WATERSLIDE_MISSION, createRider, idealSteer, lightSteer, slideLength, stepRider } from '../js/missions-data-local.js';
import { routePoint } from '../js/missions-data-work.js';
import { MISSIONS, getMission } from '../js/missions-data.js';
import { medalFor } from '../js/missions-progress.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { seededRandom } from '../js/missions-data-fun.js';
import { playApres, playBar, playGipfeli, playRaclette } from './helpers/counter-bots.mjs';
import { frameWith } from './helpers/frames.mjs';

// The raclette counter, the night behind the Ex Bar, the Gipfeli round and the Bolgenschanze's party: the rules, played by bots

const DT = 1 / 60, frame = frameWith();
const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i], zi = r[i + 1], xj = r[j], zj = r[j + 1]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
const inBuilding = (x, z) => DAVOS_DATA.buildings.some((b) => Math.abs(b.ring[0] - x) < 200 && Math.abs(b.ring[1] - z) < 200 && inRing(b.ring, x, z));
const kinds = (g) => g.events.map((e) => e.kind);

test('the four are registered, scored by points on new lists that the migration makes', () => {
  const sql = fs.readFileSync(new URL('../supabase/migrations/20261224210000_town_3.sql', import.meta.url), 'utf8');
  for (const m of [RACLETTE_MISSION, SHOTS_MISSION, GIPFELI_MISSION, BOLGEN_MISSION]) {
    assert.ok(MISSIONS.includes(m) && getMission(m.id) === m && m.scoreMode, m.id);
    assert.deepEqual([m.board, m.rules], [`${m.id}-2`, 2]);
    assert.ok(sql.includes(`('${m.board}', '${m.id}', 'score'`) && sql.includes(`where id = '${m.id}-1'`), m.board);
    assert.ok(!inBuilding(m.start.x, m.start.z), m.id);
    const state = m.createState();
    const v = m.objectives[0].check(frame({ mode: m.mode, x: m.start.x, z: m.start.z, t: 0 }), state);
    assert.equal(v.done, false);
    assert.equal(typeof v.text, 'string');
    assert.equal(m.score(state), 0);
    assert.ok(Array.isArray(m.summary(state)));
  }
});

/** The medals of eight rounds at a skill */
const medals = (m, play) => (skill) => Array.from({ length: 8 }, (_, k) => medalFor(play(k + 1, skill, seededRandom((k + 1) * 7)), m.medals, true));
const share = (list, ...want) => list.filter((x) => want.includes(x)).length / list.length;
test('the medals: a practised hand gold, a fair one silver, a slow one bronze', () => {
  for (const [m, play] of [
    [RACLETTE_MISSION, (seed, s, rnd) => counterPoints(playRaclette(createCounter(seed), s, rnd))],
    [SHOTS_MISSION, (seed, s, rnd) => barPoints(playBar(createBar(seed), s, rnd))],
    [GIPFELI_MISSION, (_seed, s, rnd) => gipfeliPoints(playGipfeli(createGipfeli(), s, rnd))],
    [BOLGEN_MISSION, (_seed, s, rnd) => apresPoints(playApres(apresGame(), s, rnd))]
  ]) {
    const at = medals(m, play);
    assert.ok(share(at(0.85), 'gold') >= (m === GIPFELI_MISSION ? 0.75 : 1), // (the town's traffic has its say)
      `${m.id} at 0.85: ${at(0.85)}`);
    assert.ok(share(at(0.5), 'gold') < 0.5 && share(at(0.5), 'silver', 'gold') >= 0.5, `${m.id} at 0.5: ${at(0.5)}`);
    assert.ok(share(at(0.1), 'silver', 'gold') <= 0.25, `${m.id} at 0.1: ${at(0.1)}`);
  }
});

// --- Raclette --------------------------------------------------------------------------------------------------------------------
test('raclette: two places under the grill; a face melts there and keeps beside it', () => {
  const g = createCounter(1);
  assert.equal(g.wheels.filter((w) => w.slot >= 0).length, RACLETTE.slots);
  assert.equal(swing(g, 2), false);
  assert.deepEqual(kinds(g).slice(-1), ['full']);
  swing(g, 0);
  assert.ok(swing(g, 2) && g.wheels[2].slot === 0);
  g.wheels[0].melt = 0.6; g.wheels[1].melt = 0.6; g.nextParty = 99;
  for (let i = 0; i < 60; i++) stepCounter(g, DT);
  assert.ok(g.wheels[1].melt > 0.7 && g.wheels[0].melt > 0.57 && g.wheels[0].melt < 0.6);
  assert.deepEqual([0.2, 0.45, 0.6, 0.75, 0.85, 1, 1.1].map((m) => meltOf(m)), ['cold', 'warm', 'soft', 'between', 'crisp', 'dark', 'burnt']);
  assert.deepEqual([rightness(0.61, 'soft'), rightness(0.51, 'soft'), rightness(0.61, 'crisp')], [2, 1, 0]);
});
test('raclette: the plate goes to whom it is right for; burnt is thrown away once; a party served together pays', () => {
  const g = createCounter(1), party = { id: 1, size: 2, served: 0, firstT: 0 }, guest = (id, cheese, want, wait) => ({ id, place: id, party, cheese, want, state: 'wait', t: 0, wait });
  g.nextParty = 99;
  g.guests.push(guest(1, 0, 'crisp', 9), guest(2, 0, 'soft', 1));
  g.wheels[0].melt = 0.61;
  assert.equal(guestFor(g, 0).id, 2, 'the soft one, though the other has waited longer');
  const plate = (melt, s = 0.62) => { g.wheels[0].melt = melt; assert.ok(press(g)); g.knife.s = s; return release(g); };
  assert.equal(plate(0.61), 'plate');
  assert.equal(plate(0.86), 'plate');
  assert.equal(g.perfect, 2);
  assert.ok(kinds(g).includes('together'));
  assert.equal(plate(0.61), 'spare', 'nobody left');
  const before = g.points;
  assert.equal(plate(1.1), 'waste');
  assert.equal(g.points, before + RACLETTE.points.burnt);
  assert.equal((g.wheels[0].melt = 0.2, press(g)), false, 'cold');
  // the crust: after four plates, right through a crisp face
  g.wheels[0].plates = RACLETTE.crust;
  assert.equal(plate(0.86, 1), 'crust');
  assert.equal(g.wheels[0].plates, 0);
  assert.ok(choose(g, 1) && g.at === 1);
});

// --- The Ex Bar --------------------------------------------------------------------------------------------------------------------
/** A full glass of `drink` pushed `d` metres on `side` */
function slide(g, drink, side, d) {
  g.drink = drink; g.step = 'lit'; g.fill = 0.85; g.burn = 0; chooseSide(g, side); g.side = side;
  barPress(g);
  const p = pushFor(d);
  while (g.step === 'push' && pushAt(g.pushT) < p) stepBar(g, 0.002, true);
  stepBar(g, 0.001, false);
  for (let i = 0; i < 300 && g.glasses.some((k) => k.state === 'runs'); i++) stepBar(g, DT);
}
test('the bar: a glass stops where the push says; right before its guest it counts, over the end it falls', () => {
  const bar = () => { const g = createBar(1); g.nextParty = 99; g.guests.push({ id: 1, place: 2, party: { id: 1, size: 1, served: 0 }, drink: 1, state: 'wait', t: 0, wait: 0 }); return g; };
  const at = EXBAR.spots[2];
  assert.ok(Math.abs(distOf(pushFor(at.d)) - at.d) < 1e-9);
  let g = bar(); slide(g, 1, at.side, at.d);
  assert.deepEqual([g.served, g.perfect, g.lost], [1, 1, 0]);
  g = bar(); slide(g, 1, at.side, at.d + 0.25);
  assert.deepEqual([g.served, g.perfect], [1, 0]);
  g = bar(); slide(g, 0, at.side, at.d);
  assert.deepEqual([g.served, g.wrong], [0, 1], 'not what they ordered');
  g = bar(); slide(g, 1, -at.side, at.d);
  assert.deepEqual([g.served, g.lost], [0, 1], 'the other side of the counter');
  g = bar(); slide(g, 1, at.side, EXBAR.end + 0.4);
  assert.ok(g.lost === 1 && kinds(g).length >= 0 && g.glasses.every((k) => k.state === 'falls' || k.state === 'gone'));
});
test('the bar: an empty glass is in the way, a spilt one makes the counter slippery, a flame left alone cracks the glass', () => {
  const g = createBar(1); g.nextParty = 99;
  g.glasses.push({ side: -1, d: 1.6, v: 0, drink: 0, fill: 1, burn: 0, state: 'drunk', t: 1 });
  slide(g, 0, -1, 3.8);
  const mine = g.glasses[g.glasses.length - 1];
  assert.ok(mine.d < 1.6 && mine.state === 'stray');
  const h = createBar(1); h.nextParty = 99; barPress(h);
  for (let i = 0; i < 90; i++) stepBar(h, DT, true);
  assert.ok(h.wet > 0 && h.step === 'empty');
  const c = createBar(1); c.nextParty = 99; c.step = 'lit';
  for (let i = 0; i < 60 * (EXBAR.burn + 1); i++) stepBar(c, DT);
  assert.deepEqual([c.lost, c.step], [1, 'empty']);
});

// --- The Gipfeli round --------------------------------------------------------------------------------------------------------------
test('the Gipfeli round: the Promenade and the Bahnhofstrasse, everybody on free ground beside the road, enough bags', () => {
  assert.ok(GIPFELI_ROUTE.length > 560 && GIPFELI_ROUTE.length < 640, `${GIPFELI_ROUTE.length} m`);
  let was = 0;
  for (const q of GIPFELI_STOPS) {
    assert.ok(!inBuilding(q.x, q.z), `${q.i} (${q.x}, ${q.z}) stands in a house`);
    assert.ok(q.d > 3.8 && q.d < GIPFELI.far - 2, `${q.i}: ${q.d} m off the road's middle`);
    assert.ok(q.s >= was + 15, `${q.i} close behind the one before`); was = q.s;
  }
  const want = GIPFELI_STOPS.reduce((a, q) => a + q.bags, 0);
  assert.ok(GIPFELI.bags >= want + 4 && GIPFELI.bags <= want + 8, `${GIPFELI.bags} bags for ${want}`);
});
test('the throw: to its side, carried along by the bike; into the hands, a step aside, before the door, into the road', () => {
  const bike = { x: 0, z: 0, heading: 0, speed: 5 }, left = landing(bike, 1, 0.5), right = landing(bike, -1, 0.5);
  assert.ok(left.x > 0 && right.x < 0 && left.z > 2 && landing({ ...bike, speed: 0 }, 1, 0.5).z === 0, 'heading +z: the left is +x');
  const near = (off) => {
    const g = createGipfeli(), q = g.stops[0]; assert.equal(nextSide(g), q.side);
    const b = { x: q.x + off, z: q.z, heading: 0, speed: 0 };
    throwStart(g, 1); const bag = throwEnd(g, b); bag.x = q.x + off; bag.z = q.z; g.s = q.s; for (let i = 0; i < 80; i++) stepGipfeli(g, { ...b, x: q.x, z: q.z }, DT); return kinds(g).concat(g.events.map((e) => e.how)).filter((k) => ['caught', 'step', 'door', 'lost'].includes(k))[0];
  };
  assert.deepEqual([near(0.4), near(1.4), near(2.6), near(4)], ['caught', 'step', 'door', 'lost']);
});

test('the Gipfeli round: whoever leaves the road is shown the way back to it and picks the round up there', () => {
  const g = createGipfeli(), b = { x: 0, z: 0, heading: 0, speed: 0 }, stand = (s, d) => { const p = routePoint(GIPFELI_ROUTE, s, d); b.x = p.x; b.z = p.z; b.heading = p.heading; for (let i = 0; i < 5; i++) stepGipfeli(g, b, DT); };
  const view = () => GIPFELI_MISSION.objectives[0].check(frame({ mode: 'cyclist' }), { gipfeli: g });
  stand(60, 0); const finish = view().target; assert.equal(g.back, null);
  stand(75, -30); assert.ok(g.off > 25 && g.back);
  assert.ok(/Back to the road/.test(view().text) && Math.hypot(view().target.x - g.back.x, view().target.z - g.back.z) < 1e-9);
  stand(210, 2); assert.ok(g.s > 200, `${g.s}: comes back to it further on`);
  assert.equal(g.back, null); assert.deepEqual(view().target, finish);
});

// --- The Bolgenschanze ----------------------------------------------------------------------------------------------------------------
test('the party: the DJ plays the track the notes are made for, no two on top of each other', () => {
  assert.ok(Math.abs(APRES_RHYTHM.length - APRES_CHART.length) < 3 && APRES_CHART.length > 80 && APRES_CHART.length < 105, `${APRES_CHART.length} s`);
  for (let i = 1; i < APRES_CHART.notes.length; i++) assert.ok(APRES_CHART.notes[i].t - APRES_CHART.notes[i - 1].t >= APRES_RHYTHM.beat * 0.49);
  assert.equal(APRES_CHART.squats.length, 2);
  // (what the stage shows comes back a bar later)
  const bar = APRES_RHYTHM.beat * 4, answers = APRES_CHART.notes.filter((n) => n.echo >= 0);
  assert.equal(answers.length, APRES_CHART.shows.length);
  for (const [i, s] of APRES_CHART.shows.entries()) assert.ok(Math.abs(answers[i].t - s.t - bar) < 1e-6 && answers[i].move === s.move);
  assert.equal(apresPart({ chart: APRES_CHART }, APRES_CHART.shows[0].t + 0.1), 'show');
  assert.equal(apresPart({ chart: APRES_CHART }, answers[0].t + 0.1), 'answer');
  assert.equal(apresPart({ chart: APRES_CHART }, APRES_CHART.squats[0].from + 1), 'squat');
});
test('the party: the right move on its beat; another one breaks the streak; a faultless answer pays; up on the drop', () => {
  const g = apresGame(), N = APRES_CHART.notes;
  assert.equal(apresTap(g, N[0].move, N[0].t + 0.01), 'perfect');
  assert.equal(apresTap(g, N[1].move, N[1].t - 0.09), 'good');
  assert.equal(apresTap(g, N[2].move === 'L' ? 'R' : 'L', N[2].t), 'wrong');
  assert.equal(g.combo, 0);
  assert.equal(apresTap(g, 'J', N[2].t + 0.4), 'free', 'between the notes: nothing lost');
  const h = playApres(apresGame(), 1, () => 0.5);
  assert.deepEqual([h.echoes, h.miss, h.wrong], [APRES_CHART.echoes, 0, 0]);
  assert.equal(h.party, 1);
  const s = APRES_CHART.squats[0], up = (from, to) => { const q = apresGame(); apresAdvance(q, s.from - 0.2); apresDown(q, from); return apresUp(q, to); };
  assert.deepEqual([up(s.from, s.to + 0.02), up(s.from, s.to - 0.12), up(s.from, s.to - 0.4), up(s.from + 0.6, s.to)], ['perfect', 'good', 'early', 'late']);
  assert.ok(APRES.points.squat > APRES.points.squatGood);
});

// --- The slide's lights ------------------------------------------------------------------------------------------------------------------
test('the slide: its lights are beside the ideal line, and going for them is worth it', () => {
  const ride = (steer) => { const r = createRider(); while (!r.done && r.t < 200) stepRider(r, steer(r), 0.01); return r; };
  const line = ride(idealSteer), lights = ride(lightSteer);
  assert.ok(line.lit <= 2, `${line.lit} on the way`);
  assert.ok(lights.lit >= 8 && lights.t < line.t - 2, `${lights.lit} lights: ${lights.t.toFixed(1)} s against ${line.t.toFixed(1)} s`);
  assert.ok(SLIDE.lights.every((l, i) => l.s < slideLength() && (!i || l.s > SLIDE.lights[i - 1].s + 8)));
  // (some 7 s for the way in, the countdown and the fall into the pool, measured in the game)
  const m = WATERSLIDE_MISSION.medals;
  const none = ride(() => 0);
  assert.ok((lights.t + 7) * 1000 < m.gold && (line.t + 7) * 1000 > m.gold && (line.t + 7) * 1000 < m.silver && (none.t + 7) * 1000 > m.silver && (none.t + 7) * 1000 < m.bronze);
  assert.equal(WATERSLIDE_MISSION.board, 'waterslide-race-2');
});
