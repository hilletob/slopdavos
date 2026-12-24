import test from 'node:test';
import assert from 'node:assert/strict';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { MISSIONS } from '../js/missions-data.js';
import { linePoint } from '../js/missions-data-sport.js';
import { medalFor } from '../js/missions-progress.js';
import { BEND, CROSSINGS, LOIPE, LOIPE_MISSION as M, SKIERS, SNOW, TRAIL, TRAIL_ID, ahead, createShift, crossingAt, inBend, orderNow, snowAt, stepShift } from '../js/missions-data-loipe.js';
import { groom } from './helpers/loipe-bots.mjs';

// tests/missions-loipe.test.mjs — the night shift on the Dischma trail (js/missions-data-loipe.js): the trail and its farm tracks
// from the map, the pace on ice and on soft snow, the tiller, the setter, the skiers, the row and its multiplier, the medals

/** The snowcat with its tiller at s, on the line, going at `kmh` */
const catAt = (s, kmh, o = {}) => { const p = linePoint(TRAIL, s), h = Math.atan2(p.dx, p.dz), off = o.off || 0; return { x: p.x + p.dx * LOIPE.back + p.dz * off, z: p.z + p.dz * LOIPE.back - p.dx * off, heading: h, speed: kmh / 3.6, tiller: true, setter: true, ...o }; };
/** Grooms from s0 to s1 at one pace */
const pass = (s0, s1, kmh, o = {}) => { const g = createShift(); g.s = g.front = s0; g.at = Math.floor(s0 / LOIPE.cell); for (let s = s0; s < s1; s += kmh / 3.6 / 30) stepShift(g, catAt(s, kmh, o), 1 / 30); return g; };

test('the trail is the map\'s, and so are the farm tracks across it', () => {
  assert.ok(MISSIONS.includes(M)); assert.deepEqual([M.scoreMode, M.rules, M.board, M.mode], [true, 2, 'dischma-loipe-2', 'snowcat']);
  const l = DAVOS_DATA.loipen.find((q) => q.id === TRAIL_ID); assert.match(l.name, /Dischma/); assert.ok(TRAIL.length > 1800 && TRAIL.length < 1950);
  const cross = (a, b, c, d) => { const r = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (Math.abs(r) < 1e-9) return null; const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / r, u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / r; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null; };
  const found = [], p = TRAIL.pts;
  for (const r of DAVOS_DATA.roads) for (let j = 2; j < r.pts.length; j += 2) for (let i = 2; i < p.length; i += 2) { const t = cross([p[i - 2], p[i - 1]], [p[i], p[i + 1]], [r.pts[j - 2], r.pts[j - 1]], [r.pts[j], r.pts[j + 1]]); if (t !== null) found.push(TRAIL.cum[i / 2 - 1] + t * (TRAIL.cum[i / 2] - TRAIL.cum[i / 2 - 1])); }
  assert.ok(found.length >= 4);
  for (const s of found) assert.ok(crossingAt(s, -LOIPE.crossHalf + 1), `a track at ${s.toFixed(0)} m`);
  for (const c of CROSSINGS) assert.ok(found.some((s) => Math.abs(s - c.s) < c.w + 1.5), `${c.s} is on the map`);
  let turn = 0; for (let s = BEND[0]; s < BEND[1]; s += 2) { const a = linePoint(TRAIL, s), b = linePoint(TRAIL, s + 2); turn += Math.atan2(b.dx * a.dz - b.dz * a.dx, b.dx * a.dx + b.dz * a.dz); }
  assert.ok(Math.abs(turn) > 2.6, `the hairpin turns ${((Math.abs(turn) * 180) / Math.PI).toFixed(0)}°`);
  for (const o of SKIERS) assert.ok(!crossingAt(o.s, 12) && !inBend(o.s)); for (const z of SNOW) assert.ok(z.to > z.from);
});

test('ice wants it slow, soft snow lets it run, and off the middle nothing is worth much', () => {
  const ice = SNOW.find((z) => z.kind === 'ice').from + 10, soft = SNOW.find((z) => z.kind === 'soft').from + 10, share = (g) => g.good / g.judged;
  assert.equal(snowAt(ice), 'ice'); assert.equal(snowAt(200), 'plain');
  assert.ok(share(pass(ice, ice + 60, 12)) === 1 && share(pass(ice, ice + 60, 20)) === 0);
  assert.ok(share(pass(soft, soft + 60, 20)) === 1 && share(pass(soft, soft + 60, 10)) === 0);
  assert.ok(share(pass(60, 120, 17, { off: 0.6 })) === 1); assert.ok(pass(60, 120, 17, { off: 2.5 }).points < 15);
  assert.match(orderNow(pass(ice, ice + 30, 20), catAt(ice + 30, 20)), /^Ice/);
});

test('the tiller in the gravel costs once and breaks the row; lifted in time it earns', () => {
  const c = CROSSINGS[0], half = LOIPE.crossHalf + c.w, bad = pass(c.s - 100, c.s + 12, 17), kinds = bad.events.map((e) => e.kind);
  assert.equal(kinds.filter((k) => k === 'gravel').length, 1); assert.equal(bad.crossings[0].hit, true); assert.equal(bad.run <= 1, true);
  const g = createShift(); g.s = g.front = c.s - 100;
  for (let s = c.s - 100; s < c.s + 12; s += 0.15) stepShift(g, catAt(s, 17, { tiller: Math.abs(s - c.s) > half + 0.5 }), 1 / 30);
  assert.ok(g.events.some((e) => e.kind === 'cross' && e.points > 0)); assert.ok(g.points > bad.points + 100); assert.ok(g.run > 0, 'the row goes on over it');
});

test('past a skier at a walking pace; quicker frightens him, once', () => {
  const o = SKIERS[0], quick = pass(o.s - 60, o.s + 16, 18), slow = pass(o.s - 60, o.s + 16, 7);
  assert.equal(quick.events.filter((e) => e.kind === 'scare').length, 1); assert.ok(slow.events.some((e) => e.kind === 'pass')); assert.ok(slow.skiers[0].aside > 0.9);
});

test('six good parts in a row raise the multiplier, a bad one sets it back; the roadbook looks ahead', () => {
  const g = pass(20, 90, 17); assert.equal(g.mult, 2); assert.ok(g.tracks >= 6);
  for (let s = 90; s < 115; s += 0.15) stepShift(g, catAt(s, 17, { tiller: false }), 1 / 30); assert.equal(g.mult, 1);
  const h = createShift(); h.front = 200; h.s = 197; assert.deepEqual(ahead(h).map((a) => a.kind), ['cross']); h.front = BEND[0] - 20; assert.equal(ahead(h)[0].kind, 'bend');
});

test('the medals: gold for who looks after everything, less for one pace or no eye for the tracks', () => {
  const good = groom({ wander: 0.7, late: 0.2 }), fair = groom({ wander: 1.1, late: 0.5 }), careless = groom({ wander: 0.7, heeds: ['pace'] }), fast = groom({ wander: 0.5, heeds: [], kmh: 25 });
  assert.equal(medalFor(good.points, M.medals, true), 'gold', `good: ${good.points}`); assert.ok(good.t > 300 && good.t < 520, `${good.t.toFixed(0)} s`);
  assert.equal(medalFor(fair.points, M.medals, true), 'silver', `fair: ${fair.points}`);
  assert.equal(medalFor(careless.points, M.medals, true), 'bronze', `careless: ${careless.points}`);
  assert.equal(medalFor(fast.points, M.medals, true), null, `fast: ${fast.points}`);
  assert.ok(M.objectives.every((o) => o.check({}, { game: good, cat: catAt(1800, 10) }).done)); assert.ok(M.summary({ game: good }).length >= 1);
});
