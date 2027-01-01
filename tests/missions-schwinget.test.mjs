import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three/webgpu';
import './helpers/dom-stub.mjs';
import { BOTS, wrestle } from './helpers/schwinget-bots.mjs';
import { FOES, FOR_STANCE, LAST, SCHWINGET_MISSION as M, SWING, bridge, createSchwinget, gripAt, schwingetPoints, stepSchwinget, sumOf, table } from '../js/missions-data-schwinget.js';

// The Sertig Schwinget (js/missions-data-schwinget.js): bots wrestle it, the figures' swings are sound (js/schwinger-figures.js)
const { MOVES, SWINGS, STANCES, PairMotion, bonePoint } = await import('../js/schwinger-figures.js');
const { Poser } = await import('../js/mission-people.js');
const { RINGS, ringTop } = await import('../js/event-schwinget.js');
const { surfaceHeight, trodHeight } = await import('../js/terrain.js');
const { schwinget } = await import('../js/event-schwinget.js');
const { EventSet } = await import('../js/event-kit.js');

const medal = (p) => (p >= M.medals.gold ? 3 : p >= M.medals.silver ? 2 : p >= M.medals.bronze ? 1 : 0);
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
const SEEDS = Array.from({ length: 24 }, (_v, i) => i + 1);

test('the medals: a good wrestler gold, a fair one silver, a slow one bronze at best', () => {
  const runs = Object.fromEntries(Object.entries(BOTS).map(([k, b]) => [k, SEEDS.map((s) => wrestle(b, s))]));
  for (const [k, list] of Object.entries(runs)) for (const r of list) assert.ok(r.g.done && r.g.marks.length === 6, `${k} comes to the end`);
  assert.equal(medal(middle(runs.good.map((r) => r.points))), 3);
  assert.equal(medal(middle(runs.fair.map((r) => r.points))), 2);
  assert.ok(runs.weak.every((r) => medal(r.points) <= 1));
  for (const k of ['masher', 'idle']) assert.ok(runs[k].every((r) => medal(r.points) === 0), `${k} wins nothing`);
  // (a run takes between two and a half and six and a half minutes)
  for (const k of ['good', 'fair', 'weak']) { const t = middle(runs[k].map((r) => r.t)); assert.ok(t > 140 && t < 390, `${k}: ${t} s`); }
  for (const list of Object.values(runs)) for (const r of list) assert.ok(r.points <= 9000);
});

test('the marks are the federation’s', () => {
  const seen = new Set();
  for (const b of Object.values(BOTS)) for (const s of SEEDS.slice(0, 8)) for (const m of wrestle(b, s).g.marks) {
    seen.add(`${m.kind} ${m.mark}`);
    assert.equal((m.mark * 4) % 1, 0);
    if (m.kind === 'flat') assert.equal(m.mark, 10); else if (m.kind === 'win') assert.equal(m.mark, 9.75); else if (m.kind === 'draw') assert.ok([8.25, 8.75, 9].includes(m.mark)); else assert.ok([8.25, 8.5, 8.75].includes(m.mark));
  }
  for (const k of ['flat 10', 'win 9.75', 'draw 8.75', 'loss 8.5', 'loss 8.25']) assert.ok(seen.has(k), k);
});

test('the Schlussgang is for the two best, and the table knows its winner', () => {
  const g = wrestle(BOTS.good, 3).g, idle = wrestle(BOTS.idle, 3).g;
  assert.ok(g.final && g.foe.id === 'res'); assert.ok(!idle.final && idle.foe.id === LAST.id);
  if (g.champion) assert.ok(table(g)[0].me);
  assert.equal(table(idle)[2].me, true);
  assert.equal(schwingetPoints(g), Math.round(sumOf(g) * 100 + g.bonus));
});

test('each stance has its one swing; the wrong one costs, the right one tells', () => {
  assert.equal(new Set(Object.values(SWING).map((s) => s.key)).size, 4);
  for (const f of [...FOES, LAST]) for (const s of Object.keys(f.open)) assert.ok(FOR_STANCE[s], s);
  const at = (key) => { const g = createSchwinget(5); while (!(g.phase === 'stand' && g.act.kind === 'open' && g.act.t > 0.3)) stepSchwinget(g, { key: null }, 1 / 60); const s = [g.me.stand, g.him.stand]; stepSchwinget(g, { key: key(g) }, 1 / 60); return [g.me.stand - s[0], g.him.stand - s[1]]; };
  const [a, b] = at((g) => SWING[FOR_STANCE[g.act.stance]].key), [c, d] = at((g) => Object.values(SWING).find((s) => s.on !== g.act.stance).key);
  assert.ok(b < -25 && a > -1, 'the right one'); assert.ok(c < -10 && d > -1, 'the wrong one');
  assert.equal(gripAt(0.95), 1); assert.equal(gripAt(0), 0); assert.equal(bridge(0), 0); assert.ok(bridge(0.3) > 0.9);
});

test('the swings: hands stay on the breeches, nobody sinks into the ground, no figure jumps', () => {
  const A = new Poser({}), C = new Poser({}), at = (f, b, y) => bonePoint(f.rig, [b, 0, y, 0], new THREE.Vector3());
  for (const id of SWINGS) for (const swap of [false, true]) {
    const m = new PairMotion({}), was = [null, null];
    m.pose('grip', { fade: 0 }); m.update(1 / 60); m.move(id, { swap });
    for (let t = 0; t < 1.9; t += 1 / 60) {
      m.poser.gaps = []; m.update(1 / 60); m.strike(A, C);
      for (const [i, f] of [A, C].entries()) {
        const a = f.rig.pose;
        for (let b = 0; b < 15; b++) for (let k = 0; k < 8; k++) assert.ok(Number.isFinite(a[b * 8 + k]), `${id}: bone ${b}`);
        const hip = at(f, 0, 0.96), h = at(f, 2, 1.64);
        assert.ok(hip.y > 0.1 && hip.y < 1.4, `${id}: the hips at ${hip.y}`);
        assert.ok(h.y > 0.04, `${id} ${t.toFixed(2)}: a head at ${h.y}`);
        if (was[i]) assert.ok(hip.distanceTo(was[i]) < 0.16, `${id} ${t.toFixed(2)}: a jump`);
        was[i] = hip;
      }
      if (t > 0.2 && t < MOVES[id].lift) assert.ok(m.poser.gaps[swap ? 2 : 0] < 0.12 || m.poser.gaps[0] < 0.12, `${id} ${t.toFixed(2)}: holds him`);
    }
    assert.ok(m.landed && m.done);
    const thrown = m.now[swap ? 0 : 1];
    assert.ok(thrown.p.y < 0.2, `${id}: he lies`);
  }
  for (const s of Object.keys(STANCES)) for (const who of ['a', 'b']) { const m = new PairMotion({}); m.pose(s, { who, fade: 0.3 }); for (let i = 0; i < 40; i++) m.update(1 / 60); m.strike(A, C); assert.ok(A.rig.pose.every(Number.isFinite)); }
});

test('the sawdust is level, and one stands on it only while the feast is on', () => {
  EventSet.prototype._atlasMaterial = () => null;
  const part = schwinget.build({ phase: 'on', winter: false });
  RINGS.forEach((r, k) => {
    assert.ok(Math.abs(surfaceHeight(r.x, r.z) - trodHeight(r.x, r.z)) < 1e-6, 'before');
    part.shown(true);
    for (const [x, z] of [[0, 0], [5, 0], [0, -5]]) assert.ok(Math.abs(surfaceHeight(r.x + x, r.z + z) - ringTop(k)) < 1e-6, `ring ${k}`);
    part.shown(false);
  });
  part.dispose();
});

test('two who wrestle: no elbow flips over, no leg twists the wrong way round', async () => {
  const THREE = await import('three/webgpu'), { ringPair } = await import('../js/schwinger-figures.js'), { Poser } = await import('../js/mission-people.js');
  const UP = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 8, 9, 0, 11, 12, 13]; let seed = 1; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let p = 0; p < 3; p++) {
    const two = [new Poser({}), new Poser({})], ring = ringPair({ x: 0, y: 0, z: 0, yaw: p }, rand); let was = null;
    for (let i = 0; i < 60 * 80; i++) {
      ring.update(1 / 60); ring.motion.strike(...two);
      const now = two.flatMap((f) => { const q = UP.map((_, b) => new THREE.Quaternion().fromArray(f.rig.pose, b * 8)); return q.map((v, b) => (UP[b] < 0 ? v.clone() : q[UP[b]].clone().invert().multiply(v))); });
      if (was) now.forEach((q, n) => { const d = q.angleTo(was[n]) * 180 / Math.PI; assert.ok(d < 26, `${ring.motion.clip.id} at ${(i / 60).toFixed(1)} s: bone ${n % 15} turns ${d.toFixed(0)}° in one picture`); });
      was = now;
    }
  }
});
