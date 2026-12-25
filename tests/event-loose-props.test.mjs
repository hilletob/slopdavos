import assert from 'node:assert/strict';
import test from 'node:test';
import './helpers/dom-stub.mjs';
import { LOOSE, LooseWorld, PUT_BACK, settle, upright } from '../js/event-loose-physics.js';

const { EventSet } = await import('../js/event-kit.js');
const { CHECKPOINTS, GATES } = await import('../js/wef-pursuit.js'), ALL = [...GATES, ...CHECKPOINTS];
const { BUS, LANE, wefGates } = await import('../js/event-wef-gates.js');
const { looseMovers } = await import('../js/event-loose-props.js');
const { touches } = await import('../js/event-world.js');
const { layClosures, lineOver, streetGraph } = await import('../js/road-closures.js');
const { DAVOS_DATA } = await import('../js/davos-geodata.js');
const { WEF } = await import('../js/event-wef.js').then((m) => ({ WEF: m.wef || Object.values(m).find((v) => v?.id === 'wef') }));
EventSet.prototype._atlasMaterial = () => null;

const random = (seed = 5) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const car = (z, v) => ({ x: 0, z, sin: 0, cos: 1, halfW: 0.95, halfL: 2.35, vx: 0, vz: v });
function run(v, { kinds = ['cone', 'beacon', 'triopan', 'plank', 'cone'], seconds = 20, fps = 60, stop = 40 } = {}) {
  const w = new LooseWorld({ ground: () => 10, rand: random() }), g = w.group(0, 0), m = car(-12, v);
  kinds.forEach((k, i) => w.add(g, k, -1 + i * 0.5, 0, Math.PI));
  let hits = 0;
  for (let t = 0; t < seconds; t += 1 / fps) { if (m.z < stop) m.z += m.vz / fps; else m.vz = 0; hits += w.step(1 / fps, [m]).length; }
  return { w, g, m, hits };
}

test('a car at speed: everything flies, lands and lies still on the ground', () => {
  for (const [v, fps] of [[8, 60], [14, 30], [32, 25]]) {
    const { g, hits } = run(v, { fps });
    assert.ok(hits >= g.things.length, `${hits} hits at ${v} m/s`);
    for (const t of g.things) {
      assert.ok(!t.awake && t.away, `${t.kind} at ${v} m/s lies still`);
      assert.ok(t.z > 0.5 && t.z < 60 && Math.abs(t.x) < 35, `${t.kind} at ${v} m/s: ${t.x.toFixed(1)}, ${t.z.toFixed(1)}`);
      assert.ok(Math.abs(t.y - 10) < 1, `${t.kind} on the ground`);
      assert.ok(Math.abs(settle(t.kind, t.tilt) - t.tilt) < 0.03, `${t.kind} lies on one of its sides`);
    }
    assert.ok(g.things.filter((t) => !upright(t)).length >= 3, 'most of them have fallen over');
  }
});

test('at a walking pace they are pushed, and nothing is hit twice for ever', () => {
  const { g, hits } = run(1.2, { stop: 3, seconds: 25 });
  assert.ok(hits < 60);
  assert.ok(g.things.every((t) => !t.awake));
});

test('at rest they cost nothing: no car near, nothing moves', () => {
  const w = new LooseWorld({ ground: () => { throw new Error('the ground is not asked for'); } });
  w.ground = () => 0; const g = w.group(0, 0), t = w.add(g, 'cone', 0, 0); g.changed = false;
  w.ground = () => { throw new Error('the ground is not asked for'); };
  for (let i = 0; i < 100; i++) w.step(0.016, [car(-200, 20)]);
  assert.ok(!t.awake && !g.changed);
});

test('put back upright after a while, but never before somebody\'s eyes or with a car about', () => {
  const { w, g, m } = run(14);
  const long = (movers, seen) => { for (let i = 0; i < (PUT_BACK.after + 2) * 10; i++) w.step(0.1, movers, { seen }); };
  long([{ ...m, x: 0, z: 20, vz: 0 }], () => false);
  assert.ok(g.things.every((t) => t.away), 'the car is still there');
  long([], () => true);
  assert.ok(g.things.every((t) => t.away), 'in the picture');
  long([], () => false);
  for (const t of g.things) assert.ok(!t.away && t.tilt === 0 && t.x === t.home.x && t.z === t.home.z, t.kind);
});

test('somebody running into a cone tips it over; walking past leaves it standing', () => {
  const w = new LooseWorld({ ground: () => 0, rand: random() }), g = w.group(0, 0), a = w.add(g, 'cone', 0, 0), b = w.add(g, 'cone', 3, 0);
  for (let i = 0; i < 240; i++) { const z = -4 + i * 0.09; w.step(1 / 60, [], { walker: { x: 0.05, z, vx: 0, vz: 5.4 } }); }
  assert.ok(a.away && !upright(a)); assert.ok(!b.away);
});

// --- The gates of the WEF ---------------------------------------------------------------------------------------------------------
const set = new EventSet('gates', { winter: true, atlas: 4096 });
const { loose, cars } = wefGates(set, ALL);
const local = (q, x, z) => { const s = Math.sin(q.yaw), c = Math.cos(q.yaw), dx = x - q.x, dz = z - q.z; return [dx * c - dz * s, dx * s + dz * c]; };
const world = (q, x, z) => { const s = Math.sin(q.yaw), c = Math.cos(q.yaw); return [q.x + x * c + z * s, q.z - x * s + z * c]; };
const free = (q, x, z, r) => { const [wx, wz] = world(q, x, z); return !set.colliders.some((c) => touches(c, wx, wz, r, null)); };

test('every gate can be driven through: 3.4 m and more without anything solid, and room for whoever is put before it', () => {
  assert.ok(LANE * 2 >= 3.4);
  for (const q of ALL) {
    for (let z = -20; z <= 14; z += 0.25) assert.ok(free(q, -LANE + 0.9, z, 0.89) && free(q, 0, z, 0.89) && free(q, LANE - 0.9, z, 0.89), `${q.id}: something solid in the lane at ${z}`);
    assert.ok(free(q, 0, -16, 2.9), `${q.id}: where the police put one down`);
    assert.ok(loose.world.groups.some((g) => g.id === q.id && g.things.length > 2), `${q.id}: something to knock over`);
  }
});

test('on foot past every gate: a way 1.6 m wide', () => {
  for (const q of ALL) {
    const ways = [];
    for (let x = -8; x <= 8; x += 0.1) { let ok = true; for (let z = -2.4; z <= 1.4 && ok; z += 0.2) ok = free(q, x, z, 0.8) && !loose.world.groups.find((g) => g.id === q.id).things.some((t) => { const [lx, lz] = local(q, t.x, t.z); return Math.hypot(lx - x, lz - z) < 0.8 + LOOSE[t.kind].r; }); if (ok) ways.push(x); }
    assert.ok(ways.length, `${q.id}: no way through on foot`);
  }
});

test('the shuttle\'s lanes on the Obere Strasse stay clear of all of it', () => {
  const closures = layClosures(DAVOS_DATA.roads, WEF.closures('on')), graph = streetGraph(DAVOS_DATA.roads.map((r) => ({ ...r, oneway: false })));
  const line = WEF.lines('on').map((l) => lineOver(graph, l, closures)).filter(Boolean).flat();
  const near = GATES.filter((q) => q.id.startsWith('obere'));
  assert.equal(near.length, 2);
  for (const q of near) {
    let seen = 0;
    for (const l of line) for (let i = 1; i < l.pts.length; i++) {
      const a = l.pts[i - 1], b = l.pts[i], L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      for (let s = 0; s < L; s += 0.5) {
        // (a bus runs 1.7 m to the right of the middle and is 2.55 m wide)
        const x = a.x + (b.x - a.x) * s / L - (b.z - a.z) / L * 1.7, z = a.z + (b.z - a.z) * s / L + (b.x - a.x) / L * 1.7;
        if (Math.hypot(x - q.x, z - q.z) > 14) continue;
        seen++;
        assert.ok(!set.colliders.some((c) => touches(c, x, z, 1.3, null)), `${q.id}: something solid before the bus at ${local(q, x, z).map((v) => v.toFixed(1))}`);
        for (const g of loose.world.groups) for (const t of g.things) assert.ok(Math.hypot(t.x - x, t.z - z) > 1.275 + LOOSE[t.kind].r, `${q.id}: a ${t.kind} before the bus at ${local(q, x, z).map((v) => v.toFixed(1))}`);
      }
    }
    assert.ok(seen > 10, `${q.id}: the shuttle passes`);
  }
  assert.ok(BUS > 1.7 + 1.275);
});

test('the patrol cars stand on level ground beside the lane; whoever is registered knocks things over too', () => {
  assert.equal(cars.length, 3);
  for (const c of cars) assert.ok(Math.abs(c.pitch) < 0.2, `${c.pitch}`);
  const g = loose.world.groups[0], q = GATES[0], [x, z] = world(q, 0, -3), police = { x, z, yaw: q.yaw, v: 12, halfW: 0.95, halfL: 2.35 }, mine = () => police;
  looseMovers.add(mine);
  const heard = [];
  for (let i = 0; i < 40; i++) { police.x += Math.sin(q.yaw) * 0.2; police.z += Math.cos(q.yaw) * 0.2; loose.update(1 / 60, { cars: () => [], player: { heading: 0 }, mode: 'car', camera: { x: 0, y: 0, z: 1e5 }, knocked: (...a) => heard.push(a) }); }
  looseMovers.delete(mine);
  assert.ok(g.things.some((t) => t.away) && heard.length > 0);
});

test('the barrier\'s arm: up for a bus, struck aside by a car, back across when all is quiet', async () => {
  const { BOOM, createBoom, stepBoom } = await import('../js/event-loose-physics.js');
  for (const side of [1, -1]) for (const dir of [1, -1]) {
    const b = createBoom({ x: 0, z: 0, y: 1, yaw: 0, side, long: 6.3 }), on = -side * 3; // (the lane's middle)
    // a bus comes: the arm stands before it is there, and comes down behind it
    let t = 0;
    for (let z = -60 * dir; Math.abs(z) < 61; z += dir * 9 / 60, t += 1 / 60) { stepBoom(b, 1 / 60, [], [{ x: on, z }]); if (Math.abs(z) < 6) assert.ok(b.lift > 1.4, `the arm at ${b.lift.toFixed(2)} with the bus at ${z.toFixed(1)}`); }
    for (let i = 0; i < 300; i++) stepBoom(b, 1 / 60, [], []);
    assert.equal(b.lift, 0); assert.equal(b.swing, 0);
    // a car strikes it once: it is never still across the car, and swings the way the car goes
    let hits = 0;
    for (let z = -20 * dir; Math.abs(z) < 21; z += dir * 14 / 60) { if (stepBoom(b, 1 / 60, [{ x: on, z, vx: 0, vz: 14 * dir, halfW: 0.9, halfL: 2.3 }], [])) hits++; if (z * dir > 0) assert.ok(b.swing * dir > 0.6); }
    assert.equal(hits, 1); assert.equal(b.lift, 0);
    for (let i = 0; i < 60 * (BOOM.back + 6); i++) stepBoom(b, 1 / 60, [], []);
    assert.equal(b.swing, 0);
  }
});

test('the set names its standing patrol cars for those who look for witnesses', () => {
  assert.equal(set.patrols.length, 3); // (two at the Scalettastrasse, one in Dorf; none at a mere closure)
  for (const p of set.patrols) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z) && Number.isFinite(p.yaw));
});

test('the traffic passes the control in Dorf at a walk, whoever something else holds stays held; the arm there stands up', () => {
  const [q] = CHECKPOINTS, [x, z] = world(q, 0, -8), [ax, az] = world(q, 0, 30), v = { x, z, slow: Infinity }, held = { x, z, slow: 0 }, off = { x: ax, z: az, slow: Infinity };
  const traffic = { cars: [v, held, off], buses: [] }, tick = () => { for (const f of set.updates) f(1 / 60, { camera: { x: 0, y: 0, z: 1e5 }, cars: () => [], player: { heading: 0 }, mode: 'car', traffic }); };
  tick(); assert.ok(v.slow > 2 && v.slow < 4); assert.equal(held.slow, 0); assert.equal(off.slow, Infinity);
  v.x = ax; v.z = az; tick(); assert.equal(v.slow, Infinity);
  const arm = set.boomList.find((b) => b.open); assert.ok(arm && arm.lift > 1.4);
});

test('a motorcade: the arm at the Scalettastrasse goes up for it before it is there', () => {
  const q = GATES.find((g) => g.id === 'east'), arm = set.boomList.find((b) => Math.hypot(b.x - q.x, b.z - q.z) < 8), lead = { v: 8.3, halfW: 0.95, halfL: 2.4, mass: 1900, sin: Math.sin(q.yaw), cos: Math.cos(q.yaw) }, mine = () => lead;
  looseMovers.add(mine);
  for (let s = -45; s < 6; s += 8.3 / 60) { [lead.x, lead.z] = world(q, 0, s); for (const f of set.updates) f(1 / 60, { camera: { x: 0, y: 0, z: 1e5 }, cars: () => [{ ...lead, mass: undefined }], player: { heading: 0 }, mode: 'car' }); if (s > -4) assert.ok(arm.lift > 1.2 && !arm.swing, `${s}: ${arm.lift}`); }
  looseMovers.delete(mine);
  assert.ok(loose.world.groups.find((g) => g.id === 'east').things.every((t) => !t.away), 'nothing knocked over on the way through');
});
