import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {
  MOW, MOWING_MISSION, MOWING_MISSIONS, createLawn, createMowGame, deckView, dryness, finishMow, laneQuality, lawnEdge, lawnShort, mowScore, rainOf, shortSpot, stepMow, stripeScore, toggleDeck
} from '../js/missions-data-mowing.js';
import {
  NORTH, PARKED, REFUSE, REFUSE_MISSION, REFUSE_MISSIONS, ROUND, STOPS, createRound, dockPose, nextStop, onTruck, pressNow, refuseScore, stepRound
} from '../js/missions-data-refuse.js';
import { MASK_BLOCKED, MASK_TARGET, mulberry32, routePoint } from '../js/missions-data-work.js';
import { multiplier } from '../js/missions-data-snowwork.js';
import { MISSIONS, getMission } from '../js/missions-data.js';
import { medalFor } from '../js/missions-progress.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { TLM_TREES } from '../js/tlm-trees-data.js';
import { playMow, playRefuse } from './helpers/townwork-bots.mjs';
import { frameWith } from './helpers/frames.mjs';

// (the rules of the lawn in the Kurpark and of the refuse round, three.js-free, played by bots)

const DT = 1 / 60, frame = frameWith();
const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i], zi = r[i + 1], xj = r[j], zj = r[j + 1]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
const inBuilding = (x, z) => DAVOS_DATA.buildings.some((b) => Math.abs(b.ring[0] - x) < 200 && Math.abs(b.ring[1] - z) < 200 && inRing(b.ring, x, z));

test('both are registered, scored by points on new lists the migration makes', () => {
  assert.deepEqual([...MOWING_MISSIONS, ...REFUSE_MISSIONS].map((m) => m.id), ['lawn-mowing', 'garbage-run']);
  const sql = fs.readFileSync(new URL('../supabase/migrations/20261224160000_town_work_2.sql', import.meta.url), 'utf8');
  for (const m of [MOWING_MISSION, REFUSE_MISSION]) {
    assert.ok(MISSIONS.includes(m) && getMission(m.id) === m && m.scoreMode);
    assert.deepEqual([m.board, m.rules], [`${m.id}-2`, 2]);
    assert.ok(m.medals.gold > m.medals.silver && m.medals.silver > m.medals.bronze);
    assert.ok(sql.includes(`('${m.board}', '${m.id}', 'score'`) && sql.includes(`${m.id}-1`), m.board);
    const s = m.start, state = m.createState();
    assert.ok(Number.isFinite(s.heading) && !inBuilding(s.x, s.z));
    for (const o of m.objectives.slice(0, 2)) { const v = o.check(frame({ mode: m.mode, x: s.x, z: s.z }), state); assert.equal(v.done, false); assert.equal(typeof v.text, 'string'); }
    assert.equal(m.score(state), 0);
    assert.equal(m.summary(state).length, 3);
  }
});

// --- The lawn ---------------------------------------------------------------------------------------------------------------------
test('the lawn lies in the Kurpark, on open ground clear of its trees and paths', () => {
  const park = DAVOS_DATA.parks.find((p) => p.name === 'Kurpark').ring;
  for (const [u, v] of [[-8, 4], [0, 0], [MOW.size.u, 0], [0, MOW.size.v], [MOW.size.u + 6, MOW.size.v]]) {
    const p = MOW.frame.toWorld(u, v);
    assert.ok(inRing(park, p.x, p.z), `${u}, ${v}`);
    for (const [x, z] of TLM_TREES.trees) if (Math.abs(x - p.x) < 20) assert.ok(Math.hypot(x - p.x, z - p.z) > 3.5);
  }
  const g = createLawn();
  assert.equal(lawnShort(g), 0);
  assert.ok([...g.mask].filter((m) => m === MASK_BLOCKED).length > 100, 'two beds');
  assert.ok(lawnEdge(MOW.size.u / 2, MOW.size.v / 2) < -5 && lawnEdge(-1, 5) > 0.9);
});

/** The mower along a lane at `v` from u0 to u1 with the deck down */
const lane = (g, v, u0, u1, speed = 4, a = u1 > u0 ? 0 : Math.PI, slope = 0) => { const d = Math.sign(u1 - u0); for (let u = u0; (u1 - u) * d > 0; u += d * speed * DT) stepMow(g, { u, v: v + slope * Math.abs(u - u0), a }, speed, DT); };
test('a lane: straight and a hand\'s breadth over the last raises the multiplier, a strip left between does not', () => {
  const view = (fresh, side) => laneQuality({ fresh, side }, 0);
  assert.ok(view(0.85, 'edge') === 1 && view(1, 'edge') === 1 && view(1, 'gap') < 0.3 && view(0.15, 'edge') < 0.5 && laneQuality({ fresh: 0.85, side: 'edge' }, 0.25) < 0.5);
  const good = createMowGame(), gap = createMowGame();
  for (const g of [good, gap]) { g.down = true; lane(g, 0.8, -1.2, 26); }
  good.events.length = gap.events.length = 0;
  lane(good, 0.8 + 1.6, 26, -1.2); lane(gap, 0.8 + 2.25, 26, -1.2);
  assert.ok(good.streak.level > gap.streak.level + 0.5, `${good.streak.level} ${gap.streak.level}`);
  assert.ok(good.points > gap.points * 1.3);
  assert.equal(deckView(gap, { u: 10, v: 0.8 + 1.6, a: 0 }).side, 'edge');
  // the two ways leave two stripes
  const at = (g, u, v) => g.grid.dir[Math.floor(v / 0.25) * g.grid.cols + Math.floor(u / 0.25)];
  assert.ok(at(good, 12, 0.6) !== at(good, 12, 2.6));
});

test('Space at the edge of the lawn is a clean start; the lane is judged at its end', () => {
  const g = createMowGame();
  toggleDeck(g, { u: -1.4, v: 0.7, a: 0 });
  assert.equal(g.events.pop().kind, 'start');
  lane(g, 0.8, -1.3, 28);
  g.events.length = 0;
  toggleDeck(g, { u: 28, v: 0.7, a: 0 }); stepMow(g, { u: 28, v: 0.7, a: 0 }, 4, DT);
  const e = g.events.find((q) => q.kind === 'lane');
  assert.equal(e.grade, 2);
});

test('tall wet grass tears under a fast deck, once a time; dry it does not', () => {
  const run = (t, speed) => { const g = createMowGame(); g.t = t; g.down = true; lane(g, MOW.hollows[0].v, 9, 18, speed); return g; };
  assert.ok(run(0, 4).torn >= 1 && run(0, 1.7).torn === 0);
  assert.equal(run(175, 3.2).torn, 0);
  assert.ok(dryness(0) === 0 && dryness(500) === 1 && rainOf(100) === 0 && rainOf(400) === 1);
});

test('the box: full it takes no more, beside the trailer it is emptied', () => {
  const g = createMowGame(), T = MOW.trailer;
  g.box = MOW.box.room - 1; g.down = true;
  lane(g, 9, 0, 12);
  assert.ok(g.full && g.events.some((e) => e.kind === 'full') && g.grid.clump.some((c) => c));
  g.events.length = 0;
  // (facing it nothing happens, alongside it does)
  for (let i = 0; i < 60; i++) stepMow(g, { u: T.u + 2.8, v: T.v, a: Math.PI }, 0, DT);
  assert.ok(g.facing && g.box > 0);
  for (let i = 0; i < 60 * 3; i++) stepMow(g, { u: T.u + 2.8, v: T.v, a: Math.PI / 2 }, 0, DT);
  assert.ok(g.box === 0 && g.tips === 1 && !g.full && g.events.find((e) => e.kind === 'tipped').got > 0);
});

test('the hedgehog is never hurt: the blades stop; kept clear of, it crosses', () => {
  const g = createMowGame(); g.short = 0.6; g.shortT = 1e9;
  stepMow(g, { u: 0, v: 1, a: 0 }, 0, DT);
  assert.equal(g.hog.state, 'out');
  for (let i = 0; i < 60 * 30 && g.hog.state === 'out'; i++) stepMow(g, { u: 0, v: 1, a: 0 }, 0, DT);
  assert.equal(g.hog.state, 'safe');
  const b = createMowGame(); b.short = 0.6; b.shortT = 1e9; b.down = true;
  stepMow(b, { u: b.hog.u - 5, v: b.hog.v, a: 0 }, 1, DT);
  const r = stepMow(b, { u: b.hog.u - 1.5, v: b.hog.v, a: 0 }, 2, DT);
  assert.ok(b.hog.state === 'scared' && r.hold && b.stop > 0 && !b.down);
  assert.equal(stepMow(b, { u: b.hog.u - 1.5, v: b.hog.v, a: 0 }, 0, DT).hold, true);
});

test('the two on the blanket move once there is short grass', () => {
  const g = createMowGame();
  assert.equal(shortSpot(g), null);
  g.down = true; for (let v = 8.4; v < 16.6; v += 1.6) lane(g, v, -1, 28);
  assert.ok(g.short >= MOW.picnic.moveAt && ['walk', 'moved'].includes(g.picnic.state));
  const q = g.picnic.to, k = Math.floor(q.v / 0.25) * g.grid.cols + Math.floor(q.u / 0.25);
  assert.ok(g.grid.mask[k] !== MASK_TARGET || g.grid.h[k] <= 0.01, 'onto what is cut');
});

test('mowing by bots: the lawn gets short in a few minutes, the medals between them', () => {
  const score = {};
  for (const skill of [1, 0.2]) {
    const r = playMow(skill, { rnd: mulberry32(5) });
    assert.ok(r.ok, `${skill}: short ${r.g.short}`);
    assert.ok(r.g.t > 150 && r.g.t < MOW.limitS, `${r.g.t.toFixed(0)} s`);
    assert.ok(r.g.stripes > 0.6 && stripeScore(r.g) === r.g.stripes);
    score[skill] = r.score;
  }
  assert.ok(score[1] > score[0.2], JSON.stringify(score));
  assert.ok(medalFor(score[0.2], MOWING_MISSION.medals, true) !== 'gold');
  assert.ok(score[1] >= MOWING_MISSION.medals.silver, JSON.stringify(score));
  const g = createMowGame(); g.t = 1; finishMow(g); assert.equal(mowScore(g), MOW.timePoints);
});

// --- The refuse round ----------------------------------------------------------------------------------------------------------------
test('the round: collection points on the verges, parked cars that leave room, the gate on the wall of the KMA', () => {
  for (const s of STOPS) { assert.ok(!inBuilding(s.x, s.z), `stop ${s.i}`); const c = createRound(); for (const o of c.items) assert.ok(!inBuilding(o.x, o.z), `${o.kind} at ${o.stop}`); }
  for (const c of PARKED) { assert.ok(3 + Math.abs(c.d) - 0.95 > 2 * 1.27 + 1, 'room for the truck'); for (const s of STOPS) assert.ok(Math.abs(s.s - c.s) > (Math.sign(c.d) === s.side ? 12 : 6), `parked at ${c.s}, stop at ${s.s}`); }
  const kma = DAVOS_DATA.buildings.find((b) => b.id === 'w127946886').ring, G = REFUSE.gate;
  assert.ok(inRing(kma, G.x - G.nx * 0.6, G.z - G.nz * 0.6) && !inRing(kma, G.x + G.nx * 0.6, G.z + G.nz * 0.6));
  for (let d = 1; d < 24; d += 1) assert.ok(!inBuilding(G.x + G.nx * d, G.z + G.nz * d), `the yard is open ${d} m out`);
  const j = routePoint(ROUND, 408, 0), n = routePoint(NORTH, 0, 0);
  assert.ok(Math.hypot(j.x - n.x, j.z - n.z) < 2, 'who follows drives straight on there');
});

const standAt = (st, off = 0) => { const h = st.heading, d = -1.4 * -st.side, t = { heading: h, speed: 0 }; const p = { x: st.x - Math.cos(h) * (4.3 - 1.4) * st.side, z: st.z + Math.sin(h) * (4.3 - 1.4) * st.side }; t.x = p.x + Math.sin(h) * (-REFUSE.tail + off); t.z = p.z + Math.cos(h) * (-REFUSE.tail + off); void d; return t; };
const run = (g, t, s, each) => { for (let i = 0; i < s * 60; i++) { stepRound(g, t, DT); each?.(i); } };
test('a stop: the nearer the tail to the bags the better, and the shorter the work', () => {
  const near = createRound(), far = createRound(), work = {};
  for (const [g, off] of [[near, 0.1], [far, 3]]) {
    g.s = STOPS[0].s; const t = standAt(STOPS[0], off);
    let s = 0; while (!g.stops[0].done && s < 40) { run(g, t, 0.5); s += 0.5; }
    work[off] = s;
  }
  assert.equal(near.stops[0].rated.grade, 2); assert.equal(far.stops[0].rated.grade, 0);
  assert.ok(work[0.1] < work[3], JSON.stringify(work));
  assert.ok(near.points > far.points);
  run(near, standAt(STOPS[0], 0.1), 4);
  assert.ok(near.crew.every((c) => c.mode === 'step'), 'both back on the step');
  assert.equal(nextStop(near).i, 1);
});

test('the press: well filled it counts, over hands it does not start, a full hopper keeps them waiting', () => {
  const g = createRound(); g.hopper = 3;
  pressNow(g); assert.equal(g.events.pop().good, true);
  run(g, standAt(STOPS[0], 30), 2); assert.equal(g.hopper, 0);
  g.hopper = 1; pressNow(g); assert.equal(g.events.pop().good, false); assert.equal(g.goodPresses, 1);
  const h = createRound(); h.s = STOPS[1].s; h.hopper = 2;
  run(h, standAt(STOPS[1]), 12);
  assert.ok(h.crew.some((c) => c.wait) && !h.stops[1].done);
  pressNow(h); run(h, standAt(STOPS[1]), 2.3);
  assert.ok(h.crew.some((c) => c.mode === 'lift'));
  h.events.length = 0; pressNow(h); assert.equal(h.events[0]?.kind ?? 'hands', 'hands');
});

test('on the step: braking hard, a corner or too fast and they jump down, unhurt, and run after', () => {
  const g = createRound(), t = standAt(STOPS[0], 40); t.speed = 10;
  for (let i = 0; i < 180 && !g.falls; i++) { t.x += Math.sin(t.heading) * t.speed * DT; t.z += Math.cos(t.heading) * t.speed * DT; stepRound(g, t, DT); }
  assert.equal(g.falls, 1); assert.equal(g.events.find((e) => e.kind === 'off').cause, 'fast');
  assert.ok(g.crew.every((c) => c.mode === 'board'));
  t.speed = 0; run(g, t, 9); assert.ok(g.crew.every((c) => c.mode === 'step'), 'they catch up');
  // (gently it holds)
  const b = createRound(), q = standAt(STOPS[0], 40); for (let i = 0; i < 300; i++) { q.speed = Math.min(8, q.speed + 1.5 * DT); q.x += Math.sin(q.heading) * q.speed * DT; q.z += Math.cos(q.heading) * q.speed * DT; stepRound(b, q, DT); }
  assert.equal(b.falls, 0);
});

test('who waits behind loses patience, once a time; driving calms them', () => {
  const g = createRound(), t = standAt(STOPS[3], 14); g.s = STOPS[3].s + 14; g.streak.level = 3;
  let s = 0; while (!g.honks && s < 25) { run(g, t, 0.25); s += 0.25; }
  assert.ok(g.honks === 1 && s > 9 && multiplier(g.streak) === 3, `${s} s, ${g.honks} ${multiplier(g.streak)}`);
  const was = g.streak.left; t.speed = 6; g.v = 6; g.ride.has = false; run(g, t, 1); assert.ok(g.streak.left > was);
});

test('backwards to the gate: how straight and how near', () => {
  const G = REFUSE.gate, h = Math.atan2(G.nx, G.nz), at = (gap, side = 0) => ({ heading: h, speed: 0, x: G.x + G.nx * (gap - REFUSE.tail) - G.nz * side, z: G.z + G.nz * (gap - REFUSE.tail) + G.nx * side });
  const p = dockPose(at(0.7, 0.4)); assert.ok(REFUSE.dock.gap > 1.9 && Math.abs(p.gap - 0.7) < 1e-3 && Math.abs(p.side - 0.4) < 1e-3 && Math.abs(p.turn) < 1e-3);
  const m = onTruck(at(0.7), 0, REFUSE.tail); assert.ok(Math.abs(Math.hypot(m.x - G.x, m.z - G.z) - 0.7) < 1e-3);
});

test('the round by bots: all of it emptied, the medals between them', () => {
  const score = {};
  for (const skill of [1, 0.2]) {
    const r = playRefuse(skill, { rnd: mulberry32(5) });
    assert.ok(r.ok && r.g.emptied === STOPS.length, `${skill}: ${r.g.emptied} emptied`);
    assert.ok(r.g.t > 200 && r.g.t < 420, `${r.g.t.toFixed(0)} s`);
    score[skill] = r.score; assert.equal(r.score, refuseScore(r.g));
  }
  assert.equal(medalFor(score[1], REFUSE_MISSION.medals, true), 'gold', JSON.stringify(score));
  assert.notEqual(medalFor(score[0.2], REFUSE_MISSION.medals, true), 'gold', JSON.stringify(score));
});

// --- The two machines ------------------------------------------------------------------------------------------------------------------
const canvas = () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (o, k) => o[k] ?? (() => ({ addColorStop() {} })), set: (o, k, v) => { o[k] = v; return true; } }) });
test('the front mower and the refuse truck: their measures are those the rules reckon with', async () => {
  globalThis.document ??= {}; globalThis.document.createElement ??= canvas;
  const THREE = await import('three/webgpu');
  const { buildFrontMower } = await import('../js/lawn-mower.js'), { HOLD, buildRefuseTruck } = await import('../js/refuse-truck.js');
  const box = (o) => new THREE.Box3().setFromObject(o, true), m = buildFrontMower();
  m.group.updateMatrixWorld(true);
  const d = box(m.deck), all = box(m.group);
  assert.ok(Math.abs((d.max.x - d.min.x) / 2 - MOW.deck.half) < 0.04 && Math.abs((d.max.z + d.min.z) / 2 - MOW.deck.ahead) < 0.25, 'the deck');
  assert.ok(all.min.y > -0.03 && all.max.y > 2 && all.max.y < 2.4 && all.max.z < 2.2 && all.min.z > -1.6);
  // the box: up and over towards the trailer, whichever side it stands on, and back
  for (const [x, z] of [[1, 0], [-1, 0], [0, -1]]) { m.tipBox(1, x, z); assert.ok(m.hopper.position.x * x + (m.hopper.position.z + 0.98) * z > 0.3 && m.hopper.position.y > 1.9); }
  m.tipBox(0); assert.ok(Math.abs(m.hopper.position.y - 1.36) < 1e-6 && m.hopper.quaternion.w > 0.9999);
  const t = buildRefuseTruck();
  t.group.updateMatrixWorld(true);
  const b = box(t.group);
  assert.ok(b.max.z < 4.4 && b.min.z > -4.9 && b.min.z < REFUSE.tail + 0.15 && b.max.y < 3.7 && Math.abs(b.min.y) < 0.1, JSON.stringify(b));
  assert.ok(t.dims.halfW * 2 < 2.6 && HOLD.outer[0] < 1.4 && REFUSE.lift.z < REFUSE.tail);
  t.gate.rotation.x = 1.25; t.group.updateMatrixWorld(true);
  assert.ok(box(t.gate).max.y > 4.3, 'the tailgate swings up');
});
