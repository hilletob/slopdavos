import assert from 'node:assert/strict';
import test from 'node:test';
import { BEYOND, DEER, FALSE_END, FLIGHT, GROUSE, HARE, INSIDE, LANDING, SEATS, SNOWSHOE_MISSION, SPECIES, TO_SEAT, TRAILS, answerCard, createTracking, inZone, marksAlong, openCard, printHere, shutter, stepTracking, stepWalker, trackingScore } from '../js/missions-data-snowshoe.js';
import { routePoint } from '../js/missions-data-work.js';
import { getMission } from '../js/missions-data.js';
import { medalFor } from '../js/missions-progress.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { inFlatRing } from '../js/ring.js';
import { playHare } from './helpers/outdoor-bots.mjs';

const DT = 1 / 30, M = SNOWSHOE_MISSION;
const each = (route, f) => { for (let s = 0; s <= route.length; s += 1) { const p = routePoint(route, s, 0); f(p.x, p.z, s); } };

test('the mission: scored by points, a new list under new rules', () => {
  assert.equal(getMission('snowshoe-junkerboden'), M);
  assert.equal(M.rules, 2); assert.equal(M.board, 'snowshoe-junkerboden-2'); assert.ok(M.scoreMode);
  assert.equal(M.score(M.createState()), 0);
});

test('the tracks: clear of the houses, apart where one first reads them, only the hare goes through the zone', () => {
  const near = DAVOS_DATA.buildings.filter((b) => Math.abs(b.ring[0] + 1850) < 250 && Math.abs(b.ring[1] - 3550) < 250);
  for (const r of [...TRAILS.filter((q) => q.what !== 'grouse').map((q) => q.route), TO_SEAT, FLIGHT, BEYOND]) each(r, (x, z, s) => { assert.ok(!near.some((b) => inFlatRing(b.ring, x, z)), `a house at ${x.toFixed(0)}, ${z.toFixed(0)}`); if (r !== FLIGHT && r !== BEYOND) assert.ok(!inZone(x, z), `the zone at ${s} m`); });
  let inside = 0; each(INSIDE, (x, z) => { if (inZone(x, z)) inside++; }); assert.ok(inside > INSIDE.length * 0.8);
  for (const p of [...SEATS, LANDING, ...DEER, HARE.finish, HARE.start]) assert.ok(!inZone(p.x, p.z));
  for (const b of GROUSE) assert.ok(inZone(b.x, b.z) && [TO_SEAT, FALSE_END].every((r) => { let ok = true; each(r, (x, z) => { if (Math.hypot(x - b.x, z - b.z) < 20) ok = false; }); return ok; }));
  // (the leap lands well off the track, and before its end)
  let d = 1e9; each(FALSE_END, (x, z) => { d = Math.min(d, Math.hypot(x - LANDING.x, z - LANDING.z)); }); assert.ok(d > 2.5 && d < 5, `${d}`);
  assert.ok(marksAlong(FALSE_END, 'hare').length > 80);
});

test('reading: the card has the right one among four; right pays and lifts the multiplier, wrong drops it, the hare is found either way', () => {
  for (const right of [true, false]) {
    const g = createTracking(2), hare = TRAILS[0].route, p = routePoint(hare, 12, 0);
    const here = printHere(g, p.x, p.z); assert.equal(here.trail.id, 'hare');
    openCard(g, here); assert.equal(g.card.choices.length, 4); assert.equal(new Set(g.card.choices).size, 4); assert.ok(g.card.choices.includes('hare') && g.card.choices.every((c) => SPECIES[c]));
    const i = g.card.choices.indexOf('hare'); answerCard(g, right ? i : (i + 1) % 4);
    assert.ok(g.found); assert.equal(g.points, right ? HARE.points.read * 2 : 0); assert.equal(g.streak.level, right ? 1 : 0);
    assert.equal(printHere(g, p.x, p.z)?.trail.id === 'hare', false, 'read once');
  }
});

test('the walker: sneaking is quiet and calms the breath, a climb makes one pant', () => {
  const walk = (o, grade, s = 12) => { const w = { heading: 0, speed: 0, breath: 0.3, blown: false, noise: 0 }; for (let t = 0; t < s; t += DT) stepWalker(w, { forward: 1, ...o }, DT, { grade }); return w; };
  assert.ok(walk({}, 0).noise > 0.9 && walk({ sneak: true }, 0).noise < 0.25);
  assert.ok(walk({}, 0.4).breath > walk({}, 0).breath + 0.3 && walk({ sneak: true }, 0).breath < 0.3);
});

test('the animals: a step while it sits up is heard far more than one while it feeds; standing still it settles', () => {
  const after = (up, speed) => { const g = createTracking(3); g.leg = 2; g.found = true; g.hare.up = up; g.hare.t = 99; Object.assign(g.walker, { speed, noise: speed ? 0.35 : 0 }); g.hare.alert = 0.3; for (let t = 0; t < 0.4; t += DT) stepTracking(g, { x: g.hare.x + 18, z: g.hare.z }, DT); return g.hare.alert; };
  assert.ok(after(true, 1) > after(false, 1) + 0.12); assert.ok(after(false, 0) < 0.3 && after(true, 0) < 0.3);
});

test('the camera: near, centred and calm is worth most; a blank picture is heard', () => {
  const q = (shot) => { const g = createTracking(4); g.leg = 2; return [shutter(g, shot), g]; };
  const [good, g] = q({ what: 'hare', centre: 1, far: 14, still: 1 }), [poor] = q({ what: 'hare', centre: 0.4, far: 34, still: 0.3 }), [none, h] = q({ what: null, centre: 0, far: 99, still: 1 });
  assert.ok(good > 0.95 && poor < 0.6 && none === null); assert.equal(g.hare.state, 'run'); assert.ok(h.hare.alert > 0.2 && h.points === 0);
});

test('the bots: gold for a patient tracker, less through the zone, little for one in a hurry', () => {
  const mean = (skill, o) => { let s = 0; for (let i = 1; i <= 6; i++) { const r = playHare(i * 17, skill, o); assert.ok(r.g.home, `seed ${i}: home`); s += r.score; } return s / 6; };
  const good = mean(0.8), poor = mean(0.2), zone = mean(0.8, { throughZone: true }), rush = mean(0.8, { rush: true });
  assert.equal(medalFor(good, M.medals, true), 'gold', `${good}`); assert.equal(medalFor(poor, M.medals, true), 'silver', `${poor}`);
  assert.ok(zone < good - 1000, `${zone}`); assert.equal(medalFor(rush, M.medals, true), 'bronze', `${rush}`);
  const g = playHare(17, 0.8).g; assert.equal(M.summary({ game: g }).length, 2); assert.ok(trackingScore(g) > 0);
});
