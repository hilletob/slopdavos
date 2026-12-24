import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LOCAL_MISSIONS, BEER_MISSION, BREWERY, BEER_STOPS, BEER, BEERS, BEER_CRATES, createBeerState, createBeerCare, beerStep, beerCareStep, cratesGone,
  seededRandom, TENNIS_MISSION, COURT, createTennis, stepTennis, tiebreakServer, aimShot, swingQuality, predictBall, tennisScore,
  WATERSLIDE_MISSION, SLIDE, slideLength, slideCenterline, createRider, stepRider, idealSteer, slideAt,
  KIRCHNER_MISSION, KIRCHNER, KIRCHNER_PALETTE, kirchnerIndex, nearestPalette, paletteMatch, scorePainting, templateEdges, gridMode
} from '../js/missions-data-local.js';
import { GIPFELI_STOPS } from '../js/missions-data-gipfeli.js';
import { MISSIONS, getMission } from '../js/missions-data.js';
import { BREWERY_GATE } from '../js/bolgenstrasse-data.js';
import { medalFor, missionMedals, missionPin } from '../js/missions-progress.js';
import { frameWith } from './helpers/frames.mjs';

// (js/missions-data-local.js is three.js-free: the eight games run on synthetic frames here)
const frame = frameWith();
const run = (def) => ({ def, state: def.createState() });

test('the six local missions are registered with their pins apart, scored by time or points', () => {
  assert.equal(LOCAL_MISSIONS.length, 6);
  assert.deepEqual(LOCAL_MISSIONS.map((m) => m.id), ['beer-delivery', 'gipfeli-weber', 'raclette-kaech', 'tennis-hall', 'waterslide-race', 'paint-kirchner']);
  for (const m of LOCAL_MISSIONS) {
    assert.equal(getMission(m.id), m);
    assert.ok(MISSIONS.includes(m));
    assert.ok(m.features?.length === 1, `${m.id} has its runtime feature`);
    const l = missionMedals(m);
    if (m.scoreMode) { assert.equal(typeof m.score, 'function'); assert.ok(l.gold > l.silver && l.silver > l.bronze); assert.equal(m.score(m.createState()), 0); }
    else assert.ok(l.gold < l.silver && l.silver < l.bronze && l.gold === m.bonusMs);
  }
  // every pin at least 30 m from every other mission's pin
  const pins = MISSIONS.map((m) => ({ id: m.id, ...missionPin(m) }));
  for (const a of pins.filter((p) => LOCAL_MISSIONS.some((m) => m.id === p.id))) {
    for (const b of pins) if (a.id !== b.id) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 30, `${a.id} vs ${b.id}`);
  }
  assert.deepEqual(LOCAL_MISSIONS.filter((m) => !m.scoreMode).map((m) => m.id), ['beer-delivery', 'waterslide-race']);
});

// --- 1. Beer --------------------------------------------------------------------------------------------------------
test('beer: two loads from the brewery door to the van, then a crate a bar, carried from a van parked close by', () => {
  const st = createBeerState();
  const van = { x: BREWERY.door.x - 3, z: BREWERY.door.z + 8 };
  assert.equal(beerStep(st, frame({ mode: 'car', ...BREWERY.door }), van, null), null, 'nothing from the driver\'s seat');
  for (let k = 0; k < BEER.loads; k++) {
    assert.equal(beerStep(st, frame(BREWERY.door), van, null), 'pick');
    assert.equal(beerStep(st, frame(van), van, null), 'stow');
  }
  assert.equal(st.phase, 'deliver');
  const stop = BEER_STOPS[0];
  const far = { x: stop.door.x + 200, z: stop.door.z };
  assert.equal(beerStep(st, frame(far), far, stop), null, 'the van is too far from the door');
  const near = { x: stop.road.x + 4, z: stop.road.z };
  assert.equal(beerStep(st, frame(near), near, stop), 'pick');
  assert.equal(beerStep(st, frame({ ...stop.door, dt: 0.5 }), near, stop), null, 'handing over …');
  assert.equal(beerStep(st, frame({ ...stop.door, dt: 0.6 }), near, stop), 'deliver');
  assert.equal(st.delivered, 1);
  // the objectives follow
  const r = run(BEER_MISSION);
  r.state.beer = st; st.van = near;
  assert.equal(BEER_MISSION.objectives[0].check(frame(), r.state).done, true);
  assert.equal(BEER_MISSION.objectives[1].check(frame(), r.state).done, true);
  assert.equal(BEER_MISSION.objectives[2].check(frame({ mode: 'car', speed: 0, x: 0, z: 0 }), r.state).done, false);
  assert.equal(BEER_MISSION.objectives.length, 1 + BEER_STOPS.length);
  assert.deepEqual(BEER_STOPS.map((s) => s.name), ['Rot Liechtli', 'Ex Bar', 'Bar La Onda', 'Dorfkeller', 'BOX Davos']);
});

test('beer: the BOX takes two crates, the round is six in the order they are delivered', () => {
  assert.deepEqual(BEER_CRATES, ['red', 'ipa', 'blonde', 'pearl', 'galactic', 'galactic']);
  assert.ok(BEER_CRATES.every((b) => /^#[0-9a-f]{6}$/.test(BEERS[b].colour) && BEERS[b].name));
  const st = { ...createBeerState(), phase: 'deliver', delivered: 4 }, box = BEER_STOPS[4], near = { x: box.road.x + 4, z: box.road.z };
  assert.equal(cratesGone(st), 4);
  assert.equal(beerStep(st, frame(near), near, box), 'pick');
  assert.equal(beerStep(st, frame({ ...box.door, dt: 1.1 }), near, box), 'part');
  assert.equal(st.delivered, 4); assert.equal(cratesGone(st), 5);
  assert.match(BEER_MISSION.objectives[5].check(frame(near), { beer: { ...st, van: near } }).text, /Galactic Pale Ale off the van \(2\/2\)/);
  assert.equal(beerStep(st, frame(near), near, box), 'pick');
  assert.equal(beerStep(st, frame({ ...box.door, dt: 1.1 }), near, box), 'deliver');
  assert.equal(cratesGone(st), 6);
});

test('beer: easy braking and bends cost nothing, a full stop a bottle or two, a wall a good handful, a hop with a crate two', () => {
  const st = { ...createBeerState(), phase: 'deliver' }, car = frame({ mode: 'car' });
  const drive = (care, a, seconds, v0 = 14) => { let v = v0, n = 0; for (let t = 0; t < seconds; t += 1 / 60) { n += beerCareStep(care, st, car, { vx: 0, vz: v, heading: 0 }, 1 / 60); v = Math.max(0, v - a / 60); } return n; };
  assert.equal(drive(createBeerCare(), 5.5, 3), 0, 'the brake eased on');
  const hard = drive(createBeerCare(), 9, 2);
  assert.ok(hard >= 1 && hard <= 3, `a full stop from 50 km/h: ${hard}`);
  const care = createBeerCare(); // (a wall at 25 km/h)
  drive(care, 0, 0.2, 7);
  const lost = beerCareStep(care, st, car, { vx: 0, vz: 0.4, heading: 0 }, 1 / 60);
  assert.ok(lost >= 6 && lost <= 12, `a wall: ${lost}`);
  assert.equal(care.penaltyMs, lost * BEER.bottleMs);
  assert.equal(BEER_MISSION.summary({ beer: st, care }).length, 2);
  // the empty van on the way to the crates breaks nothing
  const load = createBeerCare(), st0 = createBeerState();
  beerCareStep(load, st0, car, { vx: 0, vz: 10, heading: 0 }, 1 / 60); beerCareStep(load, st0, car, { vx: 0, vz: 0, heading: 0 }, 1 / 60);
  assert.equal(load.broken, 0);
  // on foot: once a jump, only with a crate
  const walk = createBeerCare(), up = { ...frame({ mode: 'person' }), agl: 0.6 };
  assert.equal(beerCareStep(walk, { ...st, carrying: false }, up, null, 1 / 60), 0);
  walk.hop = false;
  assert.equal(beerCareStep(walk, { ...st, carrying: true }, up, null, 1 / 60), BEER.hopBreaks);
  assert.equal(beerCareStep(walk, { ...st, carrying: true }, up, null, 1 / 60), 0);
  // never more than are left
  const last = { ...createBeerCare(), comfort: -50 };
  assert.equal(beerCareStep(last, { ...st, delivered: 4, part: 1 }, { ...up, agl: 0 }, null, 1 / 60), BEER.bottles);
});

test('beer: the brewery\'s gate stands in the west end of its house, the crates\' place and the van before it', () => {
  const G = BREWERY_GATE, len = Math.hypot(G.b[0] - G.a[0], G.b[1] - G.a[1]), u = [(G.b[0] - G.a[0]) / len, (G.b[1] - G.a[1]) / len], n = [-u[1], u[0]];
  assert.ok(G.s - G.w / 2 > 0.5 && G.s + G.w / 2 < len - 0.5);
  const o = (p) => (p.x - G.a[0]) * n[0] + (p.z - G.a[1]) * n[1], s = (p) => (p.x - G.a[0]) * u[0] + (p.z - G.a[1]) * u[1];
  assert.ok(n[0] < -0.5, 'it faces west');
  assert.ok(o(BREWERY.door) > 1 && o(BREWERY.door) < 3 && Math.abs(s(BREWERY.door) - G.s) < 0.5);
  assert.ok(Math.abs(Math.atan2(n[0], n[1]) - BREWERY.facing) < 0.02);
  const d = Math.hypot(BREWERY.van.x - BREWERY.door.x, BREWERY.van.z - BREWERY.door.z);
  assert.ok(d > 6 && d < 14, `the van ${d} m off`);
});

// (--- 2. and 3., the Gipfeli round and the raclette: tests/missions-counter.test.mjs)

// --- 4. Ibex --------------------------------------------------------------------------------------------------------
test('tennis: a casual player (no running, Space pressed roughly as the ball comes) wins most tiebreaks', () => {
  let wins = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const t = createTennis(seed), rnd = seededRandom(seed * 7 + 1);
    let n = 0, pressAt = null;
    while (!t.done && n < 60 * 1200) {
      const input = { x: 0, z: 0, swing: false };
      if (t.phase === 'serve' && t.server === 'p') input.swing = !t.toss || Math.abs(t.toss.t - (0.53 + (rnd() - 0.5) * 0.4)) < 0.02;
      else if (t.phase === 'rally' && t.ball.lastHit === 'a' && t.ball.vz > 0) {
        // pressed 0–0.6 s before the ball reaches the player's line
        if (pressAt === null) pressAt = 0.3 + (rnd() * 2 - 1) * 0.3;
        if ((t.p.z - t.ball.z) / t.ball.vz < pressAt) { input.swing = true; pressAt = -99; }
      } else pressAt = null;
      stepTennis(t, input, 1 / 60); n++;
    }
    if (t.winner === 'p') wins++;
  }
  assert.ok(wins >= 10, `casual player won ${wins}/12`);
});
test('tennis: the tiebreak serve order, a shot over the net, the reach', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map((n) => tiebreakServer(n)), ['p', 'a', 'a', 'p', 'p', 'a', 'a']);
  const v = aimShot({ x: 0, y: 1, z: 11 }, { x: 2, z: -9 }, 20);
  // its height over the net
  const tn = 11 / -v.vz;
  assert.ok(1 + v.vy * tn - 4.905 * tn * tn > COURT.net, 'clears the net');
  const t = createTennis(1);
  Object.assign(t.ball, { x: t.p.x + 0.8, y: 1.0, z: t.p.z - 0.3, live: true, bounces: 1, lastHit: 'a', served: false });
  assert.ok(swingQuality(t, 'p') > 0.6);
  t.ball.x = t.p.x + 3;
  assert.equal(swingQuality(t, 'p'), 0, 'out of reach');
  assert.ok(predictBall({ x: 0, y: 1, z: 0, vx: 0, vy: 2, vz: 15, bounces: 0 }, 10).z > 5);
});

test('tennis: a player who does nothing loses to the coach once served; a good player wins the tiebreak', () => {
  // the coach serves first when the player is handed the second point
  const idle = createTennis(5);
  let n = 0;
  // (the player serves the first point: a lazy serve, then no swing at all)
  while (!idle.done && n < 60 * 900) { stepTennis(idle, { swing: idle.phase === 'serve' && idle.server === 'p' && (!idle.toss || Math.abs(idle.toss.t - 0.53) < 0.02) }, 1 / 60); n++; }
  assert.ok(idle.done && idle.winner === 'a', `idle ${idle.score.p}:${idle.score.a}`);
  assert.equal(medalFor(tennisScore(idle), TENNIS_MISSION.medals, true), null);
  const good = createTennis(5);
  n = 0;
  while (!good.done && n < 60 * 900) {
    const input = { x: 0, z: 0, swing: false };
    if (good.phase === 'serve' && good.server === 'p') input.swing = !good.toss || Math.abs(good.toss.t - 0.53) < 0.02;
    else if (good.ball.live && good.ball.lastHit !== 'p') {
      const pr = predictBall(good.ball, COURT.halfL * 0.85);
      input.x = Math.max(-1, Math.min(1, (pr.x + 0.8 - good.p.x) * 2)); input.z = Math.max(-1, Math.min(1, (pr.z + 0.6 - good.p.z) * 2));
      if (swingQuality(good, 'p') > 0.5) { input.swing = true; input.steer = (n % 3) - 1; }
    }
    stepTennis(good, input, 1 / 60); n++;
  }
  assert.ok(good.done && good.winner === 'p', `good ${good.score.p}:${good.score.a}`);
  assert.ok(medalFor(tennisScore(good), TENNIS_MISSION.medals, true));
});

// --- 7. Slide -------------------------------------------------------------------------------------------------------
test('slide: the tube drops all the way; leaning into the bends beats riding high on the wall', () => {
  const line = slideCenterline(1);
  assert.ok(Math.abs(line.at(-1).s - slideLength()) < 1.01);
  for (let i = 1; i < line.length; i++) assert.ok(line[i].y <= line[i - 1].y + 1e-9, 'always downhill');
  assert.ok(slideLength() > 150);
  const ride = (policy) => { const r = createRider(); let n = 0; while (!r.done && n < 20000) { stepRider(r, policy(r), 0.01); n++; } return r; };
  const ideal = ride(idealSteer), none = ride(() => 0), high = ride((r) => -Math.sign(slideAt(r.s).curve));
  assert.ok(ideal.done && none.done);
  assert.ok(ideal.t < none.t - 0.5, `ideal ${ideal.t.toFixed(1)} s, none ${none.t.toFixed(1)} s`);
  assert.ok(high.t > none.t + 5 && high.rubT > 5, 'high on the wall rubs and brakes');
  assert.ok(none.rubT > 1);
  // the medal: a clean ride plus the walk to the tower makes gold
  assert.equal(medalFor((ideal.t + 5) * 1000, WATERSLIDE_MISSION.medals), 'gold');
  assert.notEqual(medalFor((high.t + 5) * 1000, WATERSLIDE_MISSION.medals), 'gold');
  assert.ok(SLIDE.segments.some((s) => s.curve > 0) && SLIDE.segments.some((s) => s.curve < 0), 'bends both ways');
});

// --- 8. Kirchner ----------------------------------------------------------------------------------------------------
test('kirchner: the view in the palette, scored by likeness, colour and contours', () => {
  assert.equal(KIRCHNER_PALETTE.length, 8);
  assert.equal(KIRCHNER_PALETTE[kirchnerIndex(60, 110, 220)].family, 'blue', 'the sky');
  assert.equal(KIRCHNER_PALETTE[kirchnerIndex(60, 140, 60)].id, 'emerald', 'a meadow');
  assert.equal(KIRCHNER_PALETTE[kirchnerIndex(10, 10, 12)].id, 'black');
  assert.equal(KIRCHNER_PALETTE[kirchnerIndex(250, 250, 252)].id, 'pink', 'the snow');
  assert.equal(KIRCHNER_PALETTE[kirchnerIndex(200, 70, 40)].id, 'vermilion', 'a roof');
  assert.equal(nearestPalette(0x1f, 0x3f, 0xbf), 0);
  assert.equal(paletteMatch(0, 1), 0.5); assert.equal(paletteMatch(0, 0), 1); assert.equal(paletteMatch(0, 2), 0); assert.equal(paletteMatch(-1, 2), 0);
  const [cols, rows] = KIRCHNER.grid;
  // a template: sky (blue) over a meadow (green)
  const cells = new Int8Array(cols * rows).map((_, i) => (Math.floor(i / cols) < rows / 2 ? 0 : 2));
  const template = { cells, edges: templateEdges(cells, cols, rows) };
  assert.equal(template.edges.filter(Boolean).length, cols, 'the horizon is the edge');
  const empty = scorePainting(template, { cells: new Int8Array(cols * rows).fill(-1), edges: new Uint8Array(cols * rows) });
  assert.equal(empty.points, 0);
  const copy = scorePainting(template, { cells: Int8Array.from(cells), edges: Uint8Array.from(template.edges) });
  assert.equal(medalFor(copy.points, KIRCHNER_MISSION.medals, true), 'gold', `copy ${copy.points}`);
  const family = scorePainting(template, { cells: cells.map((c) => (c === 0 ? 1 : c)), edges: new Uint8Array(cols * rows) });
  assert.ok(family.points < copy.points && family.likeness > 0.6, 'cobalt for ultramarine counts half');
  const blackAll = scorePainting(template, { cells: new Int8Array(cols * rows).fill(7), edges: new Uint8Array(cols * rows).fill(1) });
  assert.ok(blackAll.points < 400, `all black ${blackAll.points}`);
  // the grid's mode: a quarter of a cell painted counts
  const img = new Int8Array(8 * 8).fill(-1); for (let i = 0; i < 16; i++) img[i] = 3;
  assert.deepEqual([...gridMode(img, 8, 8, 2, 2)], [3, 3, -1, -1]);
});

// --- Starts clear of the buildings ------------------------------------------------------------------------------------
// The OSM footprints (js/davos-geodata.js) and the landmark buildings' parts (js/landmark-buildings-data.js): a mission
// that starts inside one traps the player in the house. The local missions keep 1.5 m from every wall at their start
// and pin; the other missions are checked too, with the starts that are inside a building on purpose (a helipad on the
// Spital's roof, the rink inside the Eisstadion, a teleport start, the RhB in its station) reported, not failed.
test('mission starts and pins: not inside a building, the local ones 1.5 m clear of every wall', async (t) => {
  const { DAVOS_DATA } = await import('../js/davos-geodata.js');
  const { KONGRESS, PARSENN, ringPoints, pointInRing } = await import('../js/landmark-buildings-data.js');
  const rings = [...DAVOS_DATA.buildings.map((b) => ({ id: b.id, r: ringPoints(b.ring) })), ...KONGRESS.parts.map((p, i) => ({ id: `kongress-${i}`, r: ringPoints(p.ring) })), ...(PARSENN.parts || []).map((p, i) => ({ id: `parsenn-${i}`, r: ringPoints(p.ring) }))];
  const wall = (r, x, z) => {
    let m = Infinity;
    for (let i = 0; i < r.length; i++) {
      const [ax, az] = r[i], [bx, bz] = r[(i + 1) % r.length], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
      m = Math.min(m, Math.hypot(ax + dx * t - x, az + dz * t - z));
    }
    return m;
  };
  const probe = (x, z) => {
    let inside = null, near = Infinity;
    for (const q of rings) { if (Math.abs(q.r[0][0] - x) > 400 || Math.abs(q.r[0][1] - z) > 400) continue; if (pointInRing(q.r, x, z)) inside = q.id; near = Math.min(near, wall(q.r, x, z)); }
    return { inside, near };
  };
  const reported = [];
  for (const m of MISSIONS) {
    const local = LOCAL_MISSIONS.includes(m);
    for (const [what, p] of [['start', m.start], ['pin', missionPin(m)]]) {
      const c = probe(p.x, p.z);
      if (local) {
        assert.equal(c.inside, null, `${m.id} ${what} inside ${c.inside}`);
        assert.ok(c.near >= 1.5, `${m.id} ${what}: ${c.near.toFixed(2)} m from a wall`);
      } else if (c.inside && m.mode !== 'helicopter' && m.mode !== 'rhb' && !m.start.teleport) reported.push(`${m.id} ${what} inside ${c.inside}`);
    }
  }
  // (the local missions' doors are reached from outside: in front of a wall, never inside)
  for (const d of [BREWERY.door, ...BEER_STOPS.map((s) => s.door), ...GIPFELI_STOPS, KIRCHNER.easel]) {
    assert.equal(probe(d.x, d.z).inside, null);
  }
  if (reported.length) t.diagnostic(`starts inside a building (other packages): ${reported.join('; ')}`);
});
