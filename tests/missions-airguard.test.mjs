import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { groundHeight } from '../js/terrain.js';
import { MISSIONS } from '../js/missions-data.js';
import { AIRGUARD_MISSION as M, GUARD, GUARD_TEXT, KINDS, NAMES, POST, WAVES, WAVE_TEXT, aimAt, createGuard, fieldAt, leadOf, pressNet, stepGuard, toField } from '../js/missions-data-airguard.js';
import { medalFor } from '../js/missions-progress.js';
import { playGuard } from './helpers/airguard-bots.mjs';

// tests/missions-airguard.test.mjs — the drone watch at Frauenkirch (js/missions-data-airguard.js) over the real terrain: the post, what
// one sees from it, the jammer, the net, who must be left alone, the carrier, and the medals won by bots

const still = { yaw: POST.heading, elev: 0.1, jam: false };
/** A game with one thing in the air, straight ahead */
function lone(kind, { ahead = 300, right = 0, up = 40, still: stay = true } = {}) {
  const g = createGuard(groundHeight, 1), K = { ...KINDS[kind], weave: [0, 1] };
  if (stay) K.v = 0;
  g.wave = 0; g.wait = 0; g.queue = [[1e9, 'quad', 0, 60]];
  const d = { id: 99, kind, K, s: 0, t: 0, link: 0, look: 0, known: false, state: 'in', stun: 0, hits: 0, held: 0, spared: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: [ahead, right, up], b: [GUARD.end, right, up], L: ahead - GUARD.end, phase: 0, off: [0, 0, 0] };
  g.drones.push(d);
  stepGuard(g, 1e-6, still); stepGuard(g, 1 / 60, still);
  return { g, d };
}
const run = (g, s, aim) => { for (let t = 0; t < s && !g.over; t += 1 / 60) stepGuard(g, 1 / 60, typeof aim === 'function' ? aim() : aim); return g.events.splice(0).map((e) => e.kind); };
const on = (g, d, jam = true) => () => ({ ...aimAt(g, d), jam });

test('the post stands on open, fairly level ground over Frauenkirch and sees everything that comes', () => {
  assert.ok(MISSIONS.includes(M));
  assert.deepEqual([M.event, M.season, M.scoreMode, M.board], ['wef', 'winter', true, 'drohnenabwehr-1']);
  const h = Array.from({ length: 12 }, (_, i) => groundHeight(POST.x + Math.cos(i) * 4, POST.z + Math.sin(i) * 4));
  assert.ok(Math.max(...h) - Math.min(...h) < 1.6, `${(Math.max(...h) - Math.min(...h)).toFixed(2)} m over eight metres`);
  const p = fieldAt(100, 30), f = toField(p.x, p.z);
  assert.ok(Math.abs(f.ahead - 100) < 1e-9 && Math.abs(f.right - 30) < 1e-9);
  const g = createGuard(groundHeight, 4), seen = new Set();
  while (!g.over && g.t < 300) {
    g.shields = 99; stepGuard(g, 0.1, still); g.events.length = 0;
    for (const d of g.drones) {
      if (d.state !== 'in') continue;
      seen.add(d.kind);
      assert.ok(d.y - groundHeight(d.x, d.z) > GUARD.floor - 0.01, `${d.kind} over the ground`);
      const D = Math.hypot(d.x - g.eye.x, d.z - g.eye.z);
      for (let q = 10; q < D; q += 25) assert.ok(groundHeight(g.eye.x + (d.x - g.eye.x) * q / D, g.eye.z + (d.z - g.eye.z) * q / D) < g.eye.y + (d.y - g.eye.y) * q / D, `${d.kind} hidden`);
    }
  }
  assert.deepEqual([...seen].sort(), Object.keys(KINDS).sort(), 'every kind flies');
});

test('the jammer takes a drone\'s link, runs dry when held, and does nothing to one that flies by itself', () => {
  const { g, d } = lone('quad'), heard = run(g, 2, on(g, d));
  assert.ok(heard.includes('down') && d.state === 'down' && d.how === 'jam');
  assert.ok(g.points >= KINDS.quad.points);
  const b = lone('auto'), deaf = run(b.g, 4.9, on(b.g, b.d));
  assert.ok(deaf.includes('deaf') && b.d.state === 'in');
  assert.ok(run(b.g, 0.5, on(b.g, b.d)).includes('dry'));
  run(b.g, 0.5, on(b.g, b.d)); assert.equal(b.g.beam, false, 'empty: it has to charge first');
  run(b.g, 3, { ...still }); assert.ok(b.g.power > GUARD.jam.unlock && !b.g.dry);
});

test('the net has to be thrown ahead; pressed in the green moment the next one is there at once, and wider', () => {
  const { g, d } = lone('auto', { ahead: 260, right: -60, still: false }), p = leadOf(g, d), q = aimAt(g, p);
  assert.equal(pressNet(g, q.yaw, q.elev), 'throw');
  assert.ok(run(g, 2.4, still).includes('down') && d.how === 'net', 'where the mark is, it hits');
  const o = lone('racer', { ahead: 280, right: 0 });
  assert.equal(pressNet(o.g, POST.heading + 0.4, 0.1), 'throw');
  while (o.g.load.k < o.g.load.from + 0.03) stepGuard(o.g, 0.01, still);
  assert.equal(pressNet(o.g, 0, 0), 'perfect');
  assert.ok(o.g.loaded && o.g.wide);
  const l = lone('racer'); pressNet(l.g, POST.heading + 0.4, 0.1); stepGuard(l.g, 0.05, still);
  assert.equal(pressNet(l.g, 0, 0), 'late'); assert.equal(pressNet(l.g, 0, 0), null, 'one try');
  run(l.g, GUARD.net.load + 0.1, still); assert.equal(l.g.loaded, false, 'a wrong press costs time');
  run(l.g, GUARD.net.late, still); assert.equal(l.g.loaded, true);
});

test('what belongs there is left alone: points and multiplier lost, the third time one is relieved', () => {
  for (const kind of ['tv', 'rega']) {
    const { g, d } = lone(kind); g.points = 1000; g.mult = 4;
    assert.ok(run(g, 1, on(g, d)).includes('friend'));
    assert.deepEqual([g.points, g.mult, g.friends], [1000 + GUARD.points.friend, 1, 1]);
  }
  const { g, d } = lone('eagle', { ahead: 240 });
  for (let i = 0; i < 3; i++) { d.spared = 0; g.loaded = true; const q = aimAt(g, leadOf(g, d)); pressNet(g, q.yaw, q.elev); run(g, 2.4, still); }
  assert.equal(g.over, 'friends'); assert.equal(d.state, 'in', 'nothing happens to the eagle');
});

test('the carrier shrugs a net off until it is stunned, then three hold it', () => {
  const { g, d } = lone('carrier', { ahead: 240 }), shoot = () => { g.loaded = true; const q = aimAt(g, leadOf(g, d)); pressNet(g, q.yaw, q.elev); };
  shoot(); assert.ok(run(g, 2.2, still).includes('shrug'));
  assert.ok(run(g, 2.6, on(g, d)).includes('stun'));
  shoot(); run(g, 0.4, still); shoot(); run(g, 0.4, still); shoot(); run(g, 2, still);
  assert.deepEqual([d.state, d.how], ['down', 'net']);
  const w = lone('carrier', { ahead: 240 }); run(w.g, 2.6, on(w.g, w.d)); run(w.g, GUARD.boss.stun + 0.2, still);
  assert.equal(w.g.drones.filter((x) => x.kind === 'racer').length, GUARD.boss.sends, 'it comes to and sends out small ones');
  const far = lone('carrier', { ahead: 500 }); run(far.g, 3, on(far.g, far.d)); assert.equal(far.d.link, 0, 'out of reach at first');
});

test('the medals: a steady hand wins gold, a slow one silver or bronze; one means alone, no looking or no hands do not do it', () => {
  const of = (o) => { const r = Array.from({ length: 9 }, (_, i) => playGuard(groundHeight, { ...o, seed: i + 1 }).g).sort((a, b) => a.points - b.points); return { p: r[4].points, held: r.filter((g) => g.over === 'held').length, all: r }; };
  const medal = (r) => medalFor(r.p, M.medals, true), sharp = of({ turn: 2.4, noise: 0.004, think: 0.15, green: 0.95 }), good = of({ turn: 1.7, noise: 0.012, think: 0.4, green: 0.7 }), slow = of({ turn: 0.7, noise: 0.05, think: 1.6, green: 0.1 });
  assert.deepEqual([medal(sharp), medal(good)], ['gold', 'gold'], `${sharp.p} ${good.p}`);
  assert.ok(['silver', 'bronze'].includes(medal(slow)), `slow: ${slow.p}`);
  assert.equal(sharp.held, 9);
  assert.ok(sharp.all.every((g) => g.t > 150 && g.t < 300), 'three to five minutes');
  for (const o of [{ net: false }, { jam: false }, { looks: false }, { idle: true }]) { const r = of(o); assert.equal(r.held, 0, JSON.stringify(o)); assert.notEqual(medal(r), 'gold'); }
  const sql = readFileSync(new URL('../supabase/migrations/20261227140000_drone_watch.sql', import.meta.url), 'utf8'), cap = +sql.match(/3600000, (\d+)\)/)[1];
  assert.ok(Math.max(...sharp.all.map((g) => g.points)) < cap * 0.75);
});

test('every word of it is there in German', async () => {
  // (as much of a page as js/i18n.js asks for)
  globalThis.Node ??= { ELEMENT_NODE: 1, TEXT_NODE: 3 }; globalThis.NodeFilter ??= { SHOW_ELEMENT: 1, SHOW_TEXT: 4 };
  globalThis.document ??= { readyState: 'loading', addEventListener() {}, documentElement: { lang: 'en' }, body: { nodeType: 1, matches: () => false, closest: () => null, hasAttribute: () => false }, querySelectorAll: () => [], createTreeWalker: () => ({ nextNode: () => false }) };
  globalThis.localStorage ??= { getItem: () => null, setItem() {} }; globalThis.window ??= { dispatchEvent() {} };
  const { setLanguage, t: translateText } = await import('../js/i18n.js');
  const g = createGuard(groundHeight, 1), state = { game: g }, plain = [M.title, M.finish, ...M.objectives.map((o) => o.title), ...Object.values(NAMES), ...Object.values(WAVE_TEXT)], runtime = readFileSync(new URL('../js/missions-airguard.js', import.meta.url), 'utf8');
  for (const m of runtime.matchAll(/(?:flash\(|label: |text: )(?:l\.tried \? )?'([A-Z][^']+)'/g)) plain.push(m[1]);
  for (const over of ['through', 'friends']) { g.over = over; plain.push(M.objectives[0].check({}, state).fail); }
  g.over = null;
  setLanguage('de');
  try {
    for (const t of new Set(plain)) if (t !== 'Rega') assert.notEqual(translateText(t), t, t);
    assert.match(translateText(GUARD_TEXT.wave({ n: 2, id: 'auto' })), /Welle 2 von 5: Manche fliegen von selbst/);
    assert.match(translateText(M.intro), /Störsender/);
    g.bonus = { shields: 500, clean: 600 };
    for (const s of M.summary(state)) assert.notEqual(translateText(s), String(s));
    assert.equal(WAVES.length, 5);
  } finally { setLanguage('en'); }
});
