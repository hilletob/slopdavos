import assert from 'node:assert/strict';
import test from 'node:test';
import { groundHeight } from '../js/terrain.js';
import {
  BULLETINS, DOWN_ROUTE, KEYS, LIFT_ID, PISCHAHORN_MISSION, PLACES, SPOTS, STAGES, TOUR, UP_LEN, UP_ROUTE, advance, aspectOf, clockMinute, corniceEdges, createTour, criticalKeys, downAt,
  inCore, multiplier, needleAt, onRidge, settlePlan, stageIndex, stageOf, stepTour, timePoints, toggleKey, tourScore, upAt
} from '../js/missions-data-pischahorn.js';
import { MISSIONS, getMission } from '../js/missions-data.js';
import { lineLength, pointAt } from '../js/missions-data-snow.js';
import { lineOffset, slopeAt } from '../js/missions-data-splitboard.js';
import { medalFor } from '../js/missions-progress.js';
import { LIFT_STOPS } from '../js/lift-stops-data.js';
import { BERGBAHNEN } from '../js/bergbahnen-data.js';
import { TOUR_ROUTES } from '../js/tour-routes-data.js';
import { frameWith } from './helpers/frames.mjs';
import { playTour } from './helpers/pischahorn-bots.mjs';

// (js/missions-data-pischahorn.js is three.js-free: the tour played by bots on the game's terrain, swissALTI3D)

const DT = 1 / 60, ALT = 1558, DEG = Math.PI / 180, m = PISCHAHORN_MISSION, frame = frameWith();
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const at = (id, bulletin = BULLETINS[0]) => { const g = createTour(groundHeight, bulletin, () => 0.5); g.plan.done = true; advance(g, stageIndex(id)); g.events.length = 0; return g; };
const run = (g, s, input = {}) => { for (let i = 0; i < s / DT; i++) stepTour(g, typeof input === 'function' ? input(g) : input, DT); return g; };
const kinds = (g) => g.events.map((e) => e.kind);

test('it is registered, scored by points, in winter, with an exact clock', () => {
  assert.ok(MISSIONS.includes(m) && getMission('pischahorn-skitour') === m && m.scoreMode && m.season === 'winter' && m.weather === 'fogsea');
  assert.ok(m.medals.gold > m.medals.silver && m.medals.silver > m.medals.bronze);
  const s = m.createState();
  assert.equal(m.score(s), 0);
  assert.equal(m.summary(s).length, 3);
  for (const o of m.objectives) { const v = o.check(frame({ mode: 'person' }), s); assert.equal(v.done, false); assert.equal(typeof v.text, 'string'); }
  for (let i = 1; i < STAGES.length; i++) assert.ok(STAGES[i].clock >= STAGES[i - 1].clock, STAGES[i].id);
});

test('the places: the real Pischabahn, the official route, the summit where swisstopo has it', () => {
  const stop = LIFT_STOPS[LIFT_ID], bahn = BERGBAHNEN.ropeways.find((r) => r.id === LIFT_ID);
  assert.equal(bahn.name, 'Pischabahn');
  assert.ok(dist(m.start, stop.valley) < 14, 'in front of the valley station');
  assert.ok(dist(upAt(0), stop.top) < 25, 'the track begins at the mountain station');
  assert.ok(Math.abs(groundHeight(...Object.values(PLACES.station)) + ALT - 2483) < 3);
  assert.ok(Math.abs(groundHeight(PLACES.summit.x, PLACES.summit.z) + ALT - 2979) < 2 && Math.abs(groundHeight(PLACES.gap.x, PLACES.gap.z) + ALT - 2593) < 8);
  assert.ok(dist(upAt(UP_LEN), PLACES.summit) < 1 && dist(downAt(0), PLACES.summit) < 1);
  assert.ok(UP_LEN > 2400 && UP_LEN < 2700 && lineLength(DOWN_ROUTE) > 3000);
  // (the generated ski routes have the same line, js/tour-routes-data.js: every point of ours on one of them)
  const net = Object.values(TOUR_ROUTES).filter(Array.isArray).flat().flatMap((r) => r.lines || []), off = (x, z) => Math.min(...net.map((l) => lineOffset(l, x, z)));
  for (let i = 0; i < UP_ROUTE.length; i += 8) assert.ok(off(UP_ROUTE[i], UP_ROUTE[i + 1]) < 12, `up ${i}`);
});

test('the key slopes are as steep as the plan says and face where it says; the short line is the steeper', () => {
  for (const k of KEYS) {
    const steepest = (line) => { let d = 0, sx = 0, sz = 0; for (let s = 0; s <= lineLength(line); s += 6) { const p = pointAt(line, s), g = slopeAt(groundHeight, p.x, p.z, {}, 10); if (g.slope > 28 * DEG) { sx += Math.sin(aspectOf(g) * DEG); sz += Math.cos(aspectOf(g) * DEG); } d = Math.max(d, g.slope / DEG); } return { d, a: (Math.atan2(sx, sz) / DEG + 360) % 360 }; };
    const direct = steepest(k.direct), turn = Math.abs(((direct.a - k.aspect + 540) % 360) - 180);
    assert.ok(Math.abs(direct.d - k.steep) < 3, `${k.id}: ${direct.d.toFixed(1)}° for ${k.steep}°`);
    assert.ok(turn < 32, `${k.id} faces ${direct.a.toFixed(0)}°, said ${k.aspect}°`);
    let load = 0;
    for (let s = 40; s < lineLength(k.direct) - 20; s += 5) { const p = pointAt(k.direct, s); if (slopeAt(groundHeight, p.x, p.z, {}, 10).slope > TOUR.slab.steep && lineOffset(k.safe, p.x, p.z) > k.lane) load++; }
    assert.ok(load >= 4, `${k.id}: the short line crosses loaded ground (${load})`);
  }
});

test('the bulletins: each asks for another plan, the core zone goes round by the clock', () => {
  assert.ok(inCore({ from: 300, to: 60 }, 10) && inCore({ from: 300, to: 60 }, 350) && !inCore({ from: 300, to: 60 }, 180));
  const plans = BULLETINS.map((b) => criticalKeys(b));
  assert.equal(new Set(plans.map(String)).size, BULLETINS.length);
  for (const p of plans) assert.ok(p.includes(true) && p.includes(false), 'never all, never none');
  const g = createTour(groundHeight, BULLETINS[1]);
  advance(g);
  toggleKey(g, 0);
  settlePlan(g);
  assert.equal(g.plan.right, 2);
  toggleKey(g, 0);
  assert.equal(g.plan.marks[0], true, 'settled is settled');
});

test('the skins: in the middle they hold, beside it there is snow under them and they slip sooner', () => {
  const tapAt = (want) => { const g = at('skins'); run(g, 0.4); while (stageOf(g).id === 'skins') stepTour(g, { tap: g.skins.rest <= 0 && want(Math.abs(needleAt(g))) }, DT); return g; };
  const good = tapAt((d) => d < 0.15), bad = tapAt((d) => d > 0.9);
  assert.deepEqual([good.skins.grades, bad.skins.grades], [[0, 0], [2, 2]]);
  assert.ok(good.grip === 0 && bad.grip < -0.04 && good.points > bad.points);
});

test('a kick turn: the heel at the right moment, or the tip catches; no points for turning on the spot', () => {
  const turn = (when) => { const g = at('headwall'); Object.assign(g.sk, { x: 8640, z: -2316, heading: 1.2, moved: 50 }); stepTour(g, { tap: true }, DT); assert.ok(g.kick); const from = g.sk.heading; for (let i = 0; i < 300 && g.kick; i++) stepTour(g, { tap: g.kick.t / TOUR.kick.s >= when && !g.kick.said }, DT); return { g, t: g.t, turned: Math.abs(g.sk.heading - from) }; };
  const clean = turn(0.55), early = turn(0.2), late = turn(2);
  assert.ok(clean.g.kicks.clean === 1 && early.g.kicks.stuck === 1 && late.g.kicks.stuck === 1);
  assert.ok(clean.t < early.t - 1 && clean.turned > 0.8);
  const pts = clean.g.points;
  stepTour(clean.g, { tap: true }, DT);
  for (let i = 0; i < 200 && clean.g.kick; i++) stepTour(clean.g, { tap: clean.g.kick.t / TOUR.kick.s > 0.55 }, DT);
  assert.equal(clean.g.points, pts);
});

test('the pulse: the steady pace on a good track is in the green, pushing up the steep goes into the red and costs the multiplier', () => {
  const g = at('headwall', BULLETINS[0]);
  Object.assign(g.sk, { x: 8600, z: -2322, heading: Math.PI / 2 + 0.5 });
  g.level = 3;
  g.pulse = 160;
  for (let i = 0; i < 12 / DT && !g.red; i++) { g.pulse += 6 * DT; stepTour(g, { forward: 1, push: true }, DT); }
  assert.ok(g.red && multiplier(g) === 1 && kinds(g).includes('red'));
});

test('a loaded slope: it warns with a whumpf, then goes; the second one ends the tour; the way round holds', () => {
  const g = at('headwall', BULLETINS[1]);
  const stay = () => { Object.assign(g.sk, { x: 8706, z: -2308, speed: 0 }); };
  for (let i = 0; i < 6 / DT && !g.slab.caught; i++) { stay(); stepTour(g, {}, DT); }
  const k = kinds(g);
  assert.ok(k.indexOf('whumpf') >= 0 && k.indexOf('whumpf') < k.indexOf('slab') && g.slab.n === 1 && !g.failed);
  run(g, TOUR.slab.caught + 0.2);
  assert.ok(kinds(g).includes('free') && dist(g.sk, upAt(STAGES[stageIndex('headwall')].from)) < 3);
  for (let i = 0; i < 6 / DT && !g.slab.caught; i++) { stay(); stepTour(g, {}, DT); }
  run(g, TOUR.slab.caught + 0.2);
  assert.equal(g.failed, 'slab');
  assert.ok(m.objectives[3].check(frame(), { game: g }).fail);
});

test('the ridge: standing in the gust holds, going on is blown over, the cornice breaks under whoever goes too far to the lee', () => {
  const E = corniceEdges(groundHeight);
  assert.ok(E.every((e) => e.d >= 1.5 && e.d < 12));
  const stood = run(at('ridge'), 12, (g) => ({ forward: g.foot.gust ? 0 : 0.4, hold: !!g.foot.gust })), pushed = run(at('ridge'), 12, { forward: 0.6 });
  assert.ok(stood.foot.held >= 1 && stood.foot.blown === 0 && multiplier(stood) > 1);
  assert.ok(pushed.foot.blown >= 1 || pushed.foot.broke >= 1);
  const g = at('ridge'), e = onRidge(g, g.sk.x, g.sk.z).e;
  run(g, 4, () => ({ forward: 1, steer: 0.0 + (Math.sin(Math.atan2(e.lx, e.lz) - g.sk.heading) > 0.05 ? 1 : 0) }));
  assert.ok(g.foot.broke >= 1 && kinds(g).includes('cornice'));
  assert.ok(onRidge(g, g.sk.x, g.sk.z).left > TOUR.foot.edge);
});

test('turns in an even rhythm raise the multiplier, running straight lets it go; the safe spots give the legs back', () => {
  const even = playTour(groundHeight, BULLETINS[0]), straight = playTour(groundHeight, BULLETINS[0], { ski: { wide: 0.04, stops: false } });
  assert.ok(even.g.turn.n > 70 && even.g.turn.clean / even.g.turn.n > 0.8 && even.score > straight.score + 2500, `${even.score} ${straight.score}`);
  assert.deepEqual(even.g.spots, ['stopped', 'stopped']);
  assert.ok(straight.g.spots.every((s) => s === 'passed'));
  for (const p of SPOTS) assert.ok(slopeAt(groundHeight, p.x, p.z, {}, 10).slope < 24 * DEG, 'the spots lie on easy ground');
});

test('the whole tour, under every bulletin: a careful bot comes down in eight minutes with gold, a clumsy one with bronze', () => {
  for (const b of BULLETINS) {
    const good = playTour(groundHeight, b), poor = playTour(groundHeight, b, { skill: 0.3, sloppy: 0.3, ski: { period: 4.5, wide: 0.35, stops: false }, marks: [true, true, true] });
    assert.ok(!good.g.failed && good.g.slab.n === 0 && good.g.lost === 0 && good.g.foot.broke === 0, `${b.id}: ${good.g.failed}`);
    assert.ok(good.g.run > 380 && good.g.run < 520, `${b.id}: ${good.g.run.toFixed(0)} s`);
    assert.equal(medalFor(good.score, m.medals, true), 'gold', `${b.id}: ${good.score}`);
    assert.ok(['bronze', 'silver'].includes(medalFor(poor.score, m.medals, true)), `${b.id}: ${poor.score}`);
    assert.ok(good.pulse > 120 && good.pulse < 165, `pulse ${good.pulse.toFixed(0)}`);
    assert.ok(timePoints(good.g) > 0 && tourScore(good.g) === good.score);
    assert.equal(Math.round(clockMinute(good.g)), STAGES.at(-1).clock);
    good.g.i = STAGES.length - 1;
    assert.ok(m.objectives.every((o) => o.check(frame(), { game: good.g }).done));
  }
});

test('the short lines through every slope, whatever the bulletin says, end in an avalanche', () => {
  for (const b of BULLETINS) assert.ok(playTour(groundHeight, b, { way: ['direct', 'direct', 'direct'] }).g.slab.n >= 1, b.id);
});

test('from stage to stage nobody jumps: each begins where the one before ended, or behind a cut', () => {
  const g = at('taelli');
  Object.assign(g.sk, { x: 0, z: 0 });
  advance(g, stageIndex('lapse3'));
  assert.ok(dist(g.sk, downAt(STAGES[stageIndex('lapse3')].from)) < 1);
});

test('lost far off the line, the tour brings one back', () => {
  const g = at('gap');
  Object.assign(g.sk, { x: g.sk.x, z: g.sk.z - 140 });
  stepTour(g, {}, DT);
  assert.ok(kinds(g).includes('lost') && dist(g.sk, upAt(g.s)) < 60);
});

test('the Pischabahn rolls in: no jump of the pace, never standing still, and the hall leaves its lanes open', async () => {
  await import('./helpers/dom-stub.mjs');
  const { rollIn } = await import('../js/missions-pischahorn.js'), { laneDepth } = await import('../js/lift-houses.js');
  assert.equal(rollIn(400), 13);
  assert.equal(rollIn(0), 2);
  for (let left = 0; left < 120; left += 0.25) assert.ok(rollIn(left + 0.25) >= rollIn(left));
  // (from the full pace down on the way that is left at 4.2 m/s, never harder than 5.5 m/s²)
  for (let left = 3; left < 70; left += 1) { const v = (l) => 4.2 * rollIn(l), a = (v(left + 0.5) ** 2 - v(left) ** 2) / (2 * 0.5 * 4.2); assert.ok(a < 5.5, `${left}: ${a}`); }
  // (a cabin 6 m long, its floor 0.1 m over the platforms where it stops, hanging lower the farther out: clear of the lane's floor)
  for (const rise of [0.28, 0.34, 0.45]) for (let c = 0; c < 12; c += 0.5) for (let z = c - 3; z <= c + 3; z += 0.5) assert.ok(0.1 - rise * c > -laneDepth(rise, z), `${rise} ${c} ${z}`);
});
