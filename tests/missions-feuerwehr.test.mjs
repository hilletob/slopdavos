import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BARN, DEPOT, DOOR, FACES, FEUERWEHR_MISSION, FEUERWEHR_MISSIONS, FIRE, HYDRANT, ROUTE_LENGTH, ROUTE_PTS, STOP, arrive, burning, createScene, doorOpen, drivePoints, fireCells, firePoints, fireScore,
  keepOut, onFace, parkEngine, rayHit, sceneHint, stepFire, stepKnock, stepScene
} from '../js/missions-data-feuerwehr.js';
import { MISSIONS, getMission } from '../js/missions-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { payOf } from '../js/economy.js';
import { travelKind } from '../js/play-stats.js';
import { medalFor } from '../js/missions-progress.js';
import { loadI18n } from './helpers/dom-stub.mjs';
import { frameWith } from './helpers/frames.mjs';
import { playFire } from './helpers/feuerwehr-bots.mjs';

const M = FEUERWEHR_MISSION, frame = frameWith({ mode: 'car', dt: 1 / 30 });
const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i], zi = r[i + 1], xj = r[j], zj = r[j + 1]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
const inBuilding = (x, z) => DAVOS_DATA.buildings.some((b) => Math.abs(b.ring[0] - x) < 200 && Math.abs(b.ring[1] - z) < 200 && inRing(b.ring, x, z));
/** (repeatable: a small generator instead of Math.random) */
const dice = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

test('the fire brigade: registered, paid, its vehicle and its features there', () => {
  assert.deepEqual(FEUERWEHR_MISSIONS, [M]);
  assert.ok(MISSIONS.includes(M) && getMission('feuerwehr-heustock') === M);
  assert.equal(M.board, 'feuerwehr-heustock-1');
  assert.ok(M.medals.gold > M.medals.silver && M.medals.silver > M.medals.bronze && M.medals.bronze > 0);
  assert.ok(payOf(M));
  assert.equal(travelKind({ mode: 'car', mission: M }), 'fire-engine');
  const rt = readFileSync(new URL('../js/missions-feuerwehr.js', import.meta.url), 'utf8');
  assert.match(rt, /VEHICLES\.fireEngine = buildFireEngine/);
  assert.match(rt, /FEUERWEHR_FEATURES = \{ fireBrigade \}/);
  assert.match(readFileSync(new URL('../js/missions-world.js', import.meta.url), 'utf8'), /case 'fireengine'/);
  const st = M.createState();
  for (const o of M.objectives) { const v = o.check(frame({ x: M.start.x, z: M.start.z }), st); assert.equal(v.done, false, o.id); assert.equal(typeof v.text, 'string'); }
  assert.equal(M.summary(st).length, 3);
});

test('from the depot in Platz over real streets to the barn that stands at the Clavadelerstrasse', () => {
  const depot = DAVOS_DATA.buildings.find((b) => b.name === 'Stützpunkt Feuerwehr Davos');
  assert.equal(depot.kind, 'fire_station');
  // (the official register: Promenade 18a, 7270 Davos Platz, LV95 2781649.25 / 1184935.0, inside its outline)
  assert.ok(inRing(depot.ring, -854.9, 564.9));
  assert.ok(Math.hypot(DEPOT.x + 854.9, DEPOT.z - 564.9) < 20 && !inBuilding(DEPOT.x, DEPOT.z));
  assert.ok(ROUTE_LENGTH > 1400 && ROUTE_LENGTH < 1520);
  const names = ['Promenade', 'Landwasserstrasse', 'Clavadelerstrasse'], roads = DAVOS_DATA.roads.filter((r) => names.includes(r.name));
  const near = (x, z) => Math.min(...roads.map((r) => { let m = 1e9; for (let i = 0; i + 3 < r.pts.length; i += 2) { const ax = r.pts[i], az = r.pts[i + 1], dx = r.pts[i + 2] - ax, dz = r.pts[i + 3] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(ax + dx * t - x, az + dz * t - z)); } return m; }));
  for (let i = 4; i < ROUTE_PTS.length; i += 2) assert.ok(near(ROUTE_PTS[i], ROUTE_PTS[i + 1]) < 1.6, `${ROUTE_PTS[i]}, ${ROUTE_PTS[i + 1]}`);
  // the barn: OSM's outline where the survey has it, nobody's named house
  const barn = DAVOS_DATA.buildings.find((b) => b.id === 'w127946986'), mid = { x: (BARN.nw[0] + BARN.se[0]) / 2, z: (BARN.nw[1] + BARN.se[1]) / 2 };
  assert.ok(!barn.name && inRing(barn.ring, mid.x, mid.z));
  for (const p of [STOP, HYDRANT, DOOR]) assert.ok(!inRing([...BARN.nw, ...BARN.sw, ...BARN.se, ...BARN.ne], p.x, p.z));
});

test('the barn burns where it stands: the ground, the eaves and the ridge of the house the game builds, no flame above it', async () => {
  const houses = Object.values(await import('../js/crestannes-data.js')).flatMap((v) => (Array.isArray(v) ? v : v?.houses || []));
  const ys = houses.find((h) => h.id === 'w127946986').roofs[0].tris.flatMap((t) => [t[1], t[4], t[7]]), { groundHeight } = await import('../js/terrain.js');
  assert.ok(Math.abs(Math.min(...ys) - BARN.eaves) < 0.1 && Math.abs(Math.max(...ys) - BARN.ridge) < 0.1, `eaves ${Math.min(...ys)}, ridge ${Math.max(...ys)}`);
  for (const [x, z] of [BARN.nw, BARN.sw, BARN.se, BARN.ne]) assert.ok(Math.abs(groundHeight(x, z) - BARN.ground) < 0.3);
  const rise = (BARN.ridge - BARN.eaves) / (FACES.W.L / 2 + BARN.over);
  for (const c of fireCells()) {
    const top = c.face === 'R' ? BARN.ridge + 0.2 : c.face === 'S' ? BARN.eaves + BARN.over * rise : BARN.ridge - Math.abs(c.u - FACES.W.L / 2) * rise;
    assert.ok(c.y < top - (c.face === 'R' ? 0 : 0.4) && c.y > BARN.ground + 0.8, `${c.face} ${c.u}: ${c.y}, the wall ends at ${top}`);
  }
});

test('the walls: places on them, rays onto them, nobody walks into them', () => {
  assert.equal(fireCells().length, FIRE.cells.length);
  assert.ok(FACES.W.n.x < -0.9 && FACES.S.n.z > 0.9, 'outwards: to the road, to the south');
  const at = onFace('S', 7.7, 4), eye = { x: at.x, y: at.y, z: at.z + 12 }, h = rayHit(eye, { x: 0, y: 0, z: -1 });
  assert.ok(h.face === 'S' && Math.abs(h.y - at.y) < 1e-6 && Math.abs(h.z - at.z) < 0.4);
  assert.equal(rayHit({ x: -1120, y: -27, z: 1748.5 }, { x: 1, y: 0, z: 0 }).face, 'W');
  const roof = rayHit({ x: -1101, y: -16, z: 1764 }, { x: 0, y: -0.6, z: -0.8 });
  assert.equal(roof.face, 'R');
  assert.equal(rayHit({ x: -1101, y: -29, z: 1770 }, { x: 0, y: -0.8, z: 0.6 }).face, null, 'the meadow');
  const p = keepOut(-1101, 1749.5);
  assert.ok(!inRing([...BARN.nw, ...BARN.sw, ...BARN.se, ...BARN.ne], p.x, p.z));
  parkEngine({ x: -1113, z: 1766, heading: 0.23, halfW: 1.24, halfL: 3.8 });
  const q = keepOut(-1113, 1766);
  assert.ok(Math.hypot(q.x + 1113, q.z - 1766) > 1.5);
  parkEngine(null);
});

test('the fire: it grows and spreads, spares what is wet, brings the barn down when nobody comes', () => {
  const g = createScene();
  arrive(g, 90);
  assert.equal(burning(g), Object.keys(FIRE.first).length);
  const slow = createScene(); arrive(slow, 170);
  assert.ok(slow.heat.reduce((a, h) => a + h) > g.heat.reduce((a, h) => a + h), 'late: more of it burns');
  const wet = createScene(); arrive(wet, 90);
  for (let t = 0; t < 40; t += 0.05) { stepFire(g, 0.05); wet.heat.forEach((h, i) => { if (!h) wet.wet[i] = 1; }); stepFire(wet, 0.05); }
  assert.ok(burning(g) > burning(wet));
  const idle = createScene(); arrive(idle, 90); idle.x = -1110; idle.z = 1775;
  const seen = new Set();
  for (let t = 0; t < 200 && idle.barn > 0; t += 1 / 30) { stepScene(idle, 1 / 30, { x: 0, z: 0 }); for (const e of idle.events) seen.add(e.kind); idle.events.length = 0; }
  assert.equal(idle.barn, 0);
  assert.ok(idle.t > 80, `time enough to do something: ${idle.t}`);
  assert.equal(idle.person, 'crew', 'the farmer is fetched whatever happens');
  for (const k of ['crackle', 'flare', 'crew', 'lost']) assert.ok(seen.has(k), k);
  assert.match(M.objectives[2].check(frame({ mode: 'person' }), { ...M.createState(), game: idle }).fail, /roof has fallen in/);
});

test('the water: it carries so far, runs out, and comes without end from the hydrant', () => {
  const g = createScene(); arrive(g, 90);
  const c = fireCells()[9], step = (o, s = 1) => { for (let t = 0; t < s; t += 1 / 60) { stepScene(g, 1 / 60, { x: 0, z: 0, ...o }); } g.events.length = 0; };
  g.x = c.x; g.z = c.z + 30;
  const p = keepOut(g.x, g.z); g.x = p.x; g.z = p.z;
  const far = Math.hypot(g.x - c.x, g.z - c.z), h0 = g.heat[9];
  assert.ok(far > FIRE.throwTank);
  step({ spray: true, hit: c });
  assert.ok(g.heat[9] >= h0, 'too far');
  g.z = c.z + 11;
  step({ spray: true, hit: c }, 6);
  assert.equal(g.heat[9], 0);
  assert.ok(g.wet[9] > 0.6);
  step({ spray: true, hit: c }, FIRE.tankS);
  assert.ok(g.tank < 0.02 && !g.hydrant && /tank is empty/.test(sceneHint({ ...g, hot: 0, tank: 0 })));
  g.x = HYDRANT.x; g.z = HYDRANT.z;
  // (one press is enough, it goes on by itself; walking off lets it go)
  step({ hold: true }, 0.02); assert.equal(g.job, 'hydrant');
  g.x -= FIRE.hydrantR + 1; step({}, 0.1); assert.ok(!g.job && !g.hydrant);
  g.x = HYDRANT.x; step({ hold: true }, 0.02);
  step({}, FIRE.hydrantS + 0.1);
  assert.ok(g.hydrant && !g.job);
  step({ spray: true, hit: c }, 10);
  assert.ok(g.tank > 0.2, 'fills faster than it is spent');
});

test('the farmer: not through a hot door; what holds the wet boards', () => {
  const g = createScene(); arrive(g, 90);
  g.x = DOOR.x; g.z = DOOR.z;
  assert.ok(!doorOpen(g));
  for (let t = 0; t < 3; t += 1 / 60) stepScene(g, 1 / 60, { x: 0, z: 0, hold: true });
  assert.equal(g.person, 'inside');
  for (const c of fireCells()) if (c.door) { g.heat[c.i] = 0; g.wet[c.i] = 1; }
  for (let t = 0; t < FIRE.fetchS + 0.1; t += 1 / 60) stepScene(g, 1 / 60, { x: 0, z: 0, hold: true });
  assert.equal(g.person, 'saved');
  assert.ok(g.savedAir > 50 && firePoints(g) > 600);
  const w = createScene(); arrive(w, 90); w.x = -1110; w.z = 1775;
  for (let t = 0; t < 60 && w.wave === 0; t += 1 / 60) { for (const i of FIRE.waves[0].cells) w.wet[i] = 1; stepScene(w, 1 / 60, { x: 0, z: 0 }); }
  assert.equal(w.held, FIRE.waves[0].cells.length);
});

test('the bots: a good hand makes gold, a poor one loses the barn', () => {
  const score = (skill, driveS, crashes, seed) => { const { g } = playFire(skill, { driveS, rnd: dice(seed) }); return { g, s: fireScore({ driveS, crashes, game: g }) }; };
  for (const seed of [7, 42]) {
    const top = score(0.9, 90, 0, seed), mid = score(0.6, 165, 3, seed), bad = score(0, 150, 4, seed);
    assert.ok(top.g.done && top.g.person === 'saved' && top.g.hydrant);
    assert.equal(medalFor(top.s, M.medals, true), 'gold', `${top.s}`);
    assert.ok(mid.g.done && medalFor(mid.s, M.medals, true) === 'silver', `silver: ${mid.s}`);
    assert.ok(!bad.g.done || bad.s < M.medals.silver, `${bad.s}`);
  }
  const st = { ride: { has: false, vx: 0, vz: 0, cool: 0 }, crashes: 0, driveS: 95 };
  stepKnock(st, 0, 15, 1 / 60);
  assert.equal(stepKnock(st, 0, 14.9, 1 / 60), false, 'the brakes are no knock');
  assert.equal(stepKnock(st, 0, 9, 1 / 60), true);
  assert.equal(drivePoints(st), 370);
});

test('the fire brigade speaks German', async () => {
  const { setLanguage, t } = await loadI18n();
  setLanguage('de');
  const g = createScene(); arrive(g, 90);
  for (const s of [M.title, M.intro, M.finish, ...M.objectives.map((o) => o.title)]) assert.notEqual(t(s), s, s);
  const src = readFileSync(new URL('../js/missions-feuerwehr.js', import.meta.url), 'utf8') + readFileSync(new URL('../js/missions-data-feuerwehr.js', import.meta.url), 'utf8');
  for (const [, s] of src.matchAll(/(?:flash\(|return |\? |: |hint: )'([A-Z][^']{9,}[a-z!?)])'/g)) if (/ /.test(s)) assert.notEqual(t(s), s, s);
  assert.equal(t(M.objectives[2].check(frame({ mode: 'person' }), { ...M.createState(), game: g }).text), `Stall 100 % · ${burning(g)} Brandherde`);
  assert.doesNotMatch(M.summary({ ...M.createState(), game: g }).map(t).join(' '), /ß/);
  setLanguage('en');
});
