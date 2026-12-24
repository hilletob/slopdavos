import assert from 'node:assert/strict';
import test from 'node:test';
import { BIO2, BIO_MISSION, KITCHENS, PIECES, createBio, fillBarrel, grip, nextStop, stepBio, wayOf } from '../js/missions-data-bio.js';
import { BIO_HOPPER } from '../js/missions-data-rural.js';
import { mulberry32 } from '../js/missions-data-work.js';
import { getMission } from '../js/missions-data.js';
import { medalFor } from '../js/missions-progress.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { inFlatRing } from '../js/ring.js';
import { playBio } from './helpers/sommer-bots.mjs';

const M = BIO_MISSION, DT = 1 / 60;
const beside = (s, along = 0) => ({ x: s.x + Math.cos(s.heading) * 3.6 + Math.sin(s.heading) * (BIO2.rear + along), z: s.z - Math.sin(s.heading) * 3.6 + Math.cos(s.heading) * (BIO2.rear + along), heading: s.heading, speed: 0, spin: 0, hand: false, feed: false });
const run = (g, truck, s, f = null) => { for (let t = 0; t < s; t += DT) { stepBio(g, truck, DT); f?.(g); } };

test('the mission: by points under new rules; six kitchens in the order of the way, clear of the houses, none of them named', () => {
  assert.equal(getMission('bio-round'), M); assert.equal(M.rules, 2); assert.equal(M.board, 'bio-round-2'); assert.equal(M.score(M.createState()), 0); assert.equal(KITCHENS.length, 6);
  KITCHENS.forEach((k, i) => { if (i) assert.ok(k.s > KITCHENS[i - 1].s); assert.ok(!DAVOS_DATA.buildings.some((b) => Math.abs(b.ring[0] - k.x) < 120 && inFlatRing(b.ring, k.x, k.z)), `${k.x}, ${k.z}`); });
  assert.doesNotMatch(JSON.stringify([M.intro, KITCHENS]), /Hotel/);
});

test('a barrel: what rots and what does not, more and faster from one to the next', () => {
  for (let i = 0; i < 6; i++) { const list = fillBarrel(mulberry32(i + 3), i), bad = list.filter((p) => !PIECES[p.what]).length; assert.equal(list.length, BIO2.belt.items[i]); assert.ok(bad >= 2 && bad < list.length - 2, `${bad}`); }
  const mean = (i) => { let s = 0; for (let k = 1; k < 20; k++) { const l = fillBarrel(mulberry32(k), i); s += (l.at(-1).at - l[0].at) / (l.length - 1); } return s / 19; };
  assert.ok(mean(5) < mean(0) * 0.8);
});

test('the stop: only standing, only beside it; right beside it is worth most', () => {
  const at = (along, speed = 0) => { const g = createBio(2); stepBio(g, { ...beside(g.stops[0], along), speed }, DT); return g; };
  assert.equal(at(0, 3).belt, null); assert.equal(at(9).belt, null); assert.ok(at(0).points > at(1.4).points && at(1.4).points > at(3).points && at(3).belt);
});

test('the grate: plastic out pays and lifts the multiplier, peel out costs, plastic let through costs and stays in the mash', () => {
  const play = (take) => { const g = createBio(4), s = g.stops[0], truck = beside(s); run(g, truck, 30, () => { const b = g.belt; if (!b) return; const p = b.list.find((q) => { const k = wayOf(b, q); return !q.out && !q.gone && k !== null && k > 0.45 && k < 0.75; }); if (p && take(p)) grip(g); }); assert.ok(s.done && g.barrels.length === 1); return g; };
  const good = play((p) => !PIECES[p.what]), lazy = play(() => false), wild = play(() => true);
  assert.equal(good.missed + good.wrong, 0); assert.ok(good.streak.level > 0.9); assert.ok(lazy.missed > 1 && lazy.foreign === lazy.missed && lazy.points < good.points - 80); assert.ok(wild.wrong > 3 && wild.points < good.points);
});

test('the drive: a gentle bend leaves the barrels standing, a hard one or a stamp on the brakes does not', () => {
  const after = (f, s = 3) => { const g = createBio(5); g.stops[0].done = true; g.barrels = [{ i: 0, down: false }, { i: 1, down: false }]; const truck = { x: 0, z: 0, heading: 0, speed: 9, spin: 0, hand: false }; let t = 0; run(g, truck, s, () => { t += DT; f(truck, t); }); return g.spilled; };
  assert.equal(after((k) => { k.spin = 0.2; }), 0); assert.ok(after((k) => { k.spin = 0.55; }) >= 1);
  assert.equal(after((k, t) => { k.speed = Math.max(0, 9 - 2.4 * t); }), 0); assert.ok(after((k, t) => { k.speed = Math.max(0, 9 - 6 * t); }) >= 1);
});

test('the plant: the pressure follows late, held down it goes over, in the green it counts, plastic in the mash costs', () => {
  const feed = (f, foreign = 0) => { const g = createBio(6); g.stops.forEach((s, i) => { s.done = true; g.barrels.push({ i, down: false }); }); g.foreign = foreign; const truck = { ...beside({ x: BIO_HOPPER.x, z: BIO_HOPPER.z, heading: 0 }), feed: false }; run(g, truck, 22, () => { if (g.dose) truck.feed = f(g.dose); }); assert.ok(g.done && nextStop(g) === null); return g; };
  const even = feed((d) => d.p < 0.62 - 0.2 * d.feed), held = feed(() => true), none = feed(() => false), dirty = feed((d) => d.p < 0.62 - 0.2 * d.feed, 5);
  assert.ok(even.even > 0.4 && held.even < even.even && none.even === 0, `${even.even}, ${held.even}`); assert.ok(held.dose.burnt > 3); assert.ok(dirty.dosePoints < even.dosePoints * 0.65);
});

test('the bots: gold for a gentle driver with a quick hand, the barrels gone for one in a hurry', () => {
  const mean = (...o) => { let s = 0; for (let i = 1; i <= 6; i++) s += playBio(i * 13, ...o).score; return s / 6; };
  const good = mean(0.85), poor = mean(0.2), rush = mean(0.8, { margin: 1.6 });
  assert.equal(medalFor(good, M.medals, true), 'gold', `${good}`); assert.ok(['bronze', 'silver'].includes(medalFor(poor, M.medals, true)), `${poor}`); assert.ok(rush < M.medals.gold * 0.8, `${rush}`);
  const { g } = playBio(13, 0.8); assert.equal(M.summary({ game: g }).length, 2); assert.ok(g.spilled === 0 && playBio(13, 0.8, { margin: 1.6 }).g.spilled > 2);
});
