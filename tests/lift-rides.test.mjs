import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { HURRY, createLiftRides, liftLines } from '../js/lift-rides.js';
import { LIFT_STOPS } from '../js/lift-stops-data.js';
import { BERGBAHNEN } from '../js/bergbahnen-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { shuttle } from '../js/lift-track.js';
import { groundHeight, TERRAIN } from '../js/terrain.js';
import { inFlatRing } from '../js/ring.js';

const DT = 1 / 30;
// A chair lift on the flat: 500 m up, round the wheel, 500 m down, clamped to the rope (the clock is the way)
function loop({ speed = 5, count = 34 } = {}) {
  const parts = { up: 500, down: 500, arc: 10 }, len = 1020, clock = { t: 3, speed, kick: null }, spacing = len / count;
  const place = (s, o) => { s = ((s % len) + len) % len; const up = s < 500; Object.assign(o, { x: up ? 2.5 : -2.5, y: 4, z: up ? s : Math.max(0, 1010 - s), dx: 0, dy: 0, dz: up ? 1 : -1, end: Math.min(s % 510, 500 - (s % 510)) }); return o; };
  const entries = Array.from({ length: count }, () => ({}));
  const c = { clock, count, spacing, loopLen: len, parts, seats: 4, drop: 3.2, clockAt: (s) => s, where: place, on: true, running: () => c.on, entry: (k) => entries[k] };
  c.step = (dt) => { clock.t = (clock.t + clock.speed * dt * (clock.boost || 1)) % len; entries.forEach((en, k) => { const p = place(clock.t + k * spacing, {}); Object.assign(en, { px: p.x, py: p.y, pz: p.z, yaw: p.dz > 0 ? 0 : Math.PI, pitch: 0 }); }); };
  c.step(0);
  return c;
}
function tram() {
  const run = shuttle(400, 8, 0.5, 40);
  Object.assign(run, { s: 200, on: true, running: () => run.on, drop: 8, step: (dt) => { for (let n = run.boost || 1; n > 0; n--) run.update(dt); } });
  run.entry = (k) => ({ px: k ? -5 : 5, py: 8, pz: k ? 400 - run.s : run.s, yaw: k ? Math.PI : 0, climb: 0 });
  return run;
}
const STOPS = { chair: { valley: { x: 0, z: -8, heading: 3 }, top: { x: 0, z: 508, heading: 0 } }, tram: { valley: { x: 100, z: 0, heading: 1 }, top: { x: 100, z: 400, heading: 2 } } };
function world() {
  const c = loop(), t = tram(), rides = createLiftRides({ ground: () => 0, lines: liftLines({ loops: new Map([['chair', c]]), trams: new Map([['tram', t]]), funiculars: new Map(), nameOf: (id) => id, stops: STOPS }) });
  const run = (s, until = () => false) => { let n = 0; for (; n < s && !until(); n += DT) { c.step(DT); t.step(DT); rides.update(DT); } return n; };
  return { c, t, rides, run };
}

test('one gets on where the station is, uphill first, on skis uphill only', () => {
  const { c, rides } = world();
  assert.equal(rides.boardable(0, 0, -100), null);
  assert.equal(rides.boardable(0, 0, -6).end, 'valley');
  assert.equal(rides.boardable(2.5, 0, 7).end, 'valley', 'by the chairs themselves');
  assert.equal(rides.boardable(0, 0, 510).to, 'valley');
  assert.equal(rides.boardable(0, 0, 510, { gear: true }), null);
  assert.equal(rides.boardable(0, 40, -6), null, 'flying over it');
  c.on = false;
  assert.equal(rides.boardable(0, 0, -6), null, 'out of season');
});

test('the next chair comes, takes the player up empty and lets go at the top by itself', () => {
  const { c, rides, run } = world(), at = rides.boardable(0, 0, -6);
  assert.ok(!rides.fades(at), 'no fade for a chair every 6 s');
  const ride = rides.board(at);
  assert.equal(ride.state, 'wait');
  assert.equal(c.entry(ride.k).taken, true, 'nobody else gets on it');
  assert.equal(rides.seat().pose, 'wait');
  assert.equal(rides.exit().stop, STOPS.chair.valley, 'one may still walk away');
  assert.ok(run(10, () => ride.state === 'ride') < 8);
  assert.ok(Math.abs(rides.seat().z - 3.5) < 0.5, `${rides.seat().z}`);
  assert.equal(rides.exit().ok, false);
  const time = run(200, () => ride.state === 'off');
  assert.ok(Math.abs(time - 492.5 / 5) < 1, `${time} s`);
  assert.equal(rides.exit().stop, STOPS.chair.top);
  rides.leave();
  assert.equal(c.entry(ride.k).taken, false);
  assert.equal(rides.riding, false);
});

test('the key held hurries this line only, let go it runs as ever; the clock\'s own speed stays', () => {
  const { c, t, rides, run } = world(), ride = rides.board(rides.boardable(0, 0, -6));
  run(10, () => ride.state === 'ride');
  const s0 = t.s;
  rides.hurry(true);
  run(2 * DT); // (it takes effect on the next frame)
  const from = c.clock.t;
  run(2);
  assert.ok(Math.abs(c.clock.t - from - 2 * 5 * HURRY) < 1.5);
  assert.equal(c.clock.speed, 5);
  assert.equal(t.boost || 1, 1);
  assert.ok(Math.abs(t.s - s0) < 25);
  rides.leave();
  assert.equal(c.clock.boost, 1);
});

test('skipped, one is at the other end, from the moment one has got on', () => {
  const { rides, run } = world(), ride = rides.board(rides.boardable(0, 0, 510));
  assert.equal(ride.state, 'wait');
  assert.ok(rides.skippable && rides.skip(), 'still waiting for the chair');
  assert.deepEqual([ride.state, rides.exit().stop], ['off', STOPS.chair.valley]);
  assert.equal(rides.skip(), false, 'once');
  const up = rides.board(rides.boardable(0, 0, -6));
  run(10, () => up.state === 'ride');
  run(20);
  assert.ok(rides.skippable && rides.skip());
  assert.equal(rides.exit().stop, STOPS.chair.top);
  rides.board(rides.boardable(100, 0, 0), { soon: true });
  assert.ok(rides.skippable, 'a cabin in the station too');
});

test('a car that is not there is brought; one gets off where it stands again, or rides back', () => {
  const { t, rides, run } = world(), at = rides.boardable(100, 0, 0);
  assert.ok(rides.fades(at));
  const ride = rides.board(at, { soon: true });
  assert.ok(rides.seat().z < 1 && t.wait > 0, 'it stands here');
  assert.equal(rides.exit().ok, false);
  const time = run(120, () => ride.state === 'there');
  assert.ok(time > 40 && time < 80, `${time} s`);
  assert.deepEqual([rides.exit().ok, rides.exit().stop], [true, STOPS.tram.top]);
  run(60, () => ride.state === 'ride');
  assert.equal(ride.to, 'valley', 'stayed on: back down');
  run(120, () => ride.state === 'there');
  assert.equal(rides.exit().stop, STOPS.tram.valley);
  // standing in the station, it takes one on at once and leaves soon
  rides.leave();
  assert.equal(at.line.wait('valley'), 0);
  rides.board(rides.boardable(100, 0, 0));
  assert.ok(t.wait <= 3);
  // (the other car, from the top)
  rides.leave();
  const down = rides.board(rides.boardable(100, 0, 400));
  assert.ok(rides.seat().z > 399);
  assert.ok(run(120, () => down.state === 'there') > 40);
  assert.equal(rides.exit().stop, STOPS.tram.valley);
});

test('the end of the season sets one down at the nearer station', () => {
  for (const [s, end] of [[20, 'valley'], [80, 'top']]) {
    const { c, rides, run } = world(), ride = rides.board(rides.boardable(0, 0, -6));
    run(10, () => ride.state === 'ride');
    run(s);
    c.on = false;
    run(DT);
    assert.deepEqual([ride.state, rides.exit().stop], ['off', STOPS.chair[end]]);
  }
});

test('the Parsennbahn\'s ends in the tunnels: on where it comes out, off where it goes in', () => {
  const run = shuttle(1000, 10, 0.7, 45), f = { run, paths: [{ len: 1020 }], bores: [[0, 240], [600, 660]], stand: (k, up, o) => Object.assign(o, { x: 0, y: 0, z: k ? 1000 - run.s : run.s, dx: 0, dy: 0.3, dz: 0.95, hidden: false }) };
  const rides = createLiftRides({ ground: () => 0, lines: liftLines({ loops: new Map(), trams: new Map(), funiculars: new Map([['tram', f]]), nameOf: () => 'P', stops: STOPS }) });
  run.s = 1000; run.wait = 20; run.dir = -1;
  const up = rides.board(rides.boardable(100, 0, 0), { soon: true });
  assert.ok(Math.abs(rides.seat().z - 252) < 1, `${rides.seat().z}`);
  for (let i = 0; i < 6000 && up.state === 'ride'; i++) { run.update(DT); rides.update(DT); }
  assert.equal(up.state, 'there');
  rides.leave();
  const down = rides.board(rides.boardable(100, 0, 400));
  for (let i = 0; i < 6000 && down.state === 'ride'; i++) { run.update(DT); rides.update(DT); }
  assert.ok(down.state === 'off' && down.dark && Math.abs(rides.seat().z - 242) < 2);
});

test('fewer chairs are taken late in the day, none at night, never the player\'s', async () => {
  const src = readFileSync(new URL('../js/lift-lines.js', import.meta.url), 'utf8'), code = src.slice(src.indexOf('  function boarding('), src.indexOf('  function seatRiders('));
  let open = true;
  const crowd = { share: 1 }, make = (winter) => new Function('crowd', 'isWinter', 'liftOpen', `${code}; return boarding;`)(crowd, () => winter, () => open), set = { seats: 4, entries: { length: 120 } };
  const chairs = Array.from({ length: 120 }, (_, i) => ({ number: i + 1 })), taken = (b) => chairs.filter((en) => b(en, set) > 0).length;
  const noon = taken(make(true));
  assert.ok(noon > 60 && noon < 80, `${noon}`);
  crowd.share = 0.4;
  const late = taken(make(true));
  assert.ok(late > 10 && late < noon / 2 + 5, `${late}`);
  assert.equal(taken(make(false)), 0, 'summer');
  open = false; assert.equal(taken(make(true)), 0, 'after the last way up'); open = true;
  crowd.share = 0;
  assert.equal(taken(make(true)), 0);
  crowd.share = 1;
  assert.equal(make(true)({ number: 3, taken: true }, set), 0);
});

// --- The stops themselves -------------------------------------------------------------------------------------------------------
const wall = (r, x, z) => {
  let m = Infinity;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const dx = r[i] - r[j], dz = r[i + 1] - r[j + 1], t = Math.max(0, Math.min(1, ((x - r[j]) * dx + (z - r[j + 1]) * dz) / (dx * dx + dz * dz || 1)));
    m = Math.min(m, Math.hypot(r[j] + dx * t - x, r[j + 1] + dz * t - z));
  }
  return m;
};
test('every stop: outside the houses, on level ground, by its station, on the terrain one can walk on', () => {
  for (const [id, stops] of Object.entries(LIFT_STOPS)) {
    const rope = BERGBAHNEN.ropeways.find((r) => r.id === id), f = BERGBAHNEN.funiculars.find((q) => q.id === id);
    assert.ok(rope || f, id);
    const name = rope?.name || f.label, p = f?.paths[0];
    const ends = rope ? { valley: rope.supports[0], top: rope.supports.at(-1) } : { valley: { x: p[0], ground: p[1], z: p[2] }, top: { x: p.at(-3), ground: p.at(-2), z: p.at(-1) } };
    for (const [end, s] of Object.entries(stops)) {
      const what = `${name}, ${end}`, e = ends[end], y = groundHeight(s.x, s.z);
      const slope = Math.hypot(groundHeight(s.x + 1.5, s.z) - groundHeight(s.x - 1.5, s.z), groundHeight(s.x, s.z + 1.5) - groundHeight(s.x, s.z - 1.5)) / 3;
      assert.ok(slope < 0.22, `${what}: the slope ${slope.toFixed(2)}`);
      assert.ok(Math.hypot(s.x - e.x, s.z - e.z) < 45, `${what}: ${Math.hypot(s.x - e.x, s.z - e.z).toFixed(0)} m from the rope's end`);
      assert.ok(Math.abs(groundHeight(e.x, e.z) - e.ground) < 9, `${what}: the end lies off the terrain (${(groundHeight(e.x, e.z) - e.ground).toFixed(1)} m)`);
      assert.ok(Math.abs(y - e.ground) < 9, `${what}: ${(y - e.ground).toFixed(1)} m over the station`);
      for (const b of DAVOS_DATA.buildings) {
        if (Math.hypot(b.ring[0] - s.x, b.ring[1] - s.z) > 150) continue;
        // (a chair lift's cover is mapped as a building; its walls are not solid: js/bergbahnen.js CHAIRLIFT_TERMINAL_BUILDINGS)
        if (rope?.kind === 'chair_lift' && inFlatRing(b.ring, e.x, e.z)) continue;
        assert.ok(!inFlatRing(b.ring, s.x, s.z), `${what}: inside ${b.id}`);
        assert.ok(wall(b.ring, s.x, s.z) > 0.9, `${what}: ${wall(b.ring, s.x, s.z).toFixed(2)} m from ${b.id}`);
      }
      assert.ok(Number.isFinite(s.heading));
      // at a chair lift's top the skis point down the hill
      if (rope?.kind === 'chair_lift' && end === 'top') assert.ok(groundHeight(s.x + Math.sin(s.heading) * 30, s.z + Math.cos(s.heading) * 30) < y + 0.2, `${what}: uphill`);
    }
  }
  assert.ok(TERRAIN);
});
