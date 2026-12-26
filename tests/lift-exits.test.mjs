import test from 'node:test';
import assert from 'node:assert/strict';
import { liftTops } from '../tools/lift-tops.mjs';
import { LIFT_EXITS } from '../js/lift-exits-data.js';
import { onWay, riderClothes, waysOf } from '../js/lift-exits.js';
import { SKI_PISTES } from '../js/ski-pistes-data.js';

// tests/lift-exits.test.mjs — off the lift and onto the run (js/lift-exits.js, tools/build-lift-exits.mjs), the T-bars
// one can ride (js/lift-rides.js), and the skiers who take over from the riders on the chairs (js/winter-sports.js)

const { tops, free, height } = await liftTops();
const { LIFT_CONTROLS } = await import('../js/bergbahnen.js'), { BERGBAHNEN } = await import('../js/bergbahnen-data.js');
const { TOW, createLiftRides, liftLines } = await import('../js/lift-rides.js'), tows = await import('../js/lift-tows.js');

test('from every top a way leads round what stands there onto a run, turning no tighter than one can', () => {
  const without = [];
  for (const { id, name, at } of tops) {
    const ways = waysOf(id);
    if (!ways.length) { without.push(name); continue; }
    for (const w of ways) {
      assert.ok(Math.hypot(w.pts[0] - at.x, w.pts[1] - at.z) < 0.5, `${name}: begins where one is let go of`);
      const run = SKI_PISTES.runs[w.run], end = onWay(w, w.len, 0, {});
      assert.ok(run, name);
      let off = Infinity;
      for (let i = 2; i < run.pts.length; i += 2) {
        const ax = run.pts[i - 2], az = run.pts[i - 1], dx = run.pts[i] - ax, dz = run.pts[i + 1] - az, t = Math.max(0, Math.min(1, ((end.x - ax) * dx + (end.z - az) * dz) / (dx * dx + dz * dz || 1)));
        off = Math.min(off, Math.hypot(ax + dx * t - end.x, az + dz * t - end.z));
      }
      assert.ok(off < 1.5, `${name}: ends ${off.toFixed(1)} m off ${run.id}`);
      let last = null;
      for (let d = 0; d <= w.len; d += 0.5) {
        const p = onWay(w, d, 0, {});
        assert.ok(free(p.x, p.z, 0.8), `${name} to ${w.run}: something stands at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
        if (last) assert.ok(p.tx * last.tx + p.tz * last.tz > 0.9, `${name}: a kink at ${d} m`);
        last = p;
      }
    }
  }
  assert.deepEqual(without, ['Meierhofertäli'], 'only where the map has no run'); // (off the terrain one can walk on)
  assert.equal(Object.keys(LIFT_EXITS).length, tops.length);
});

test('every T-bar takes whoever is on skis, pulls them up over the snow and lets go by the run', () => {
  assert.deepEqual([TOW.load, TOW.lead, TOW.side], [tows.LOAD, tows.LEAD, tows.APART]);
  const lines = liftLines({ loops: LIFT_CONTROLS, trams: new Map(), funiculars: new Map(), stops: {}, nameOf: (id) => BERGBAHNEN.ropeways.find((r) => r.id === id)?.name });
  assert.equal(lines.length, 12, lines.map((l) => l.name).join(', '));
  for (const line of lines) {
    const rides = createLiftRides({ lines: [line], ground: height }), c = LIFT_CONTROLS.get(line.id), foot = line.stops.valley, y = height(foot.x, foot.z), running = c.running;
    line.running = () => true; void running; // (it is summer in here)
    assert.equal(rides.boardable(foot.x, y, foot.z), null, 'not on foot');
    assert.ok(rides.boardable(foot.x, y, foot.z, { gearless: true }));
    const top = line.stops.top;
    assert.equal(rides.boardable(top.x, height(top.x, top.z), top.z, { gear: true }), null, `${line.name}: up only`);
    const at = rides.boardable(foot.x - 8, height(foot.x - 8, foot.z), foot.z, { gear: true });
    assert.ok(at && rides.fades(at), line.name);
    const ride = rides.board(at, { soon: true }), n = { t: 0 };
    let last = null, far = 0;
    for (; ride.state !== 'off' && n.t < 1500; n.t += 0.1) {
      c.clock.t = (c.clock.t + c.clock.speed * 0.1 * (c.clock.boost || 1)) % c.loopLen;
      rides.update(0.1);
      const p = rides.seat();
      assert.ok(Math.abs(p.y - height(p.x, p.z)) < 1e-6 && Math.abs(p.climb) < 0.75, `${line.name}: on the snow, ${p.climb.toFixed(2)}`);
      if (last) far = Math.max(far, Math.hypot(p.x - last.x, p.z - last.z));
      last = { x: p.x, z: p.z };
    }
    assert.ok(n.t > 60 && n.t < 900, `${line.name}: ${n.t.toFixed(0)} s`);
    assert.ok(far < 0.6, `${line.name}: a jump of ${far.toFixed(1)} m`);
    assert.ok(Math.hypot(last.x - top.x, last.z - top.z) < 9, `${line.name}: set down where the bar lets go, ${Math.hypot(last.x - top.x, last.z - top.z).toFixed(1)}`);
    for (const s of [foot, top]) assert.ok(free(s.x, s.z, 0.5), `${line.name}: something stands at ${s.x.toFixed(0)}, ${s.z.toFixed(0)}`);
  }
});

test('the riders\' clothes are the same three colours whoever paints them', () => {
  for (let n = 1; n < 400; n++) for (const c of Object.values(riderClothes(n))) assert.ok(Number.isInteger(c) && c > 0 && c < 0x1000000, `${n}: ${c}`);
  assert.ok(new Set(Array.from({ length: 60 }, (_, i) => riderClothes(i + 1).jacket)).size > 25);
});

test('off the chair they glide out of the way, wait a moment and ride down the run as anybody', async () => {
  const THREE = await import('three/webgpu'), { buildWinterSports } = await import('../js/winter-sports.js'), { setSeason, setWinterBlend } = await import('../js/season.js');
  setSeason(true); setWinterBlend(1);
  for (const { id, name, at } of tops.filter((t) => /Bräma|Jatz Quattro|Hauptertäli/.test(t.name))) {
    const W = buildWinterSports(new THREE.Scene()), cam = new THREE.PerspectiveCamera(56, 1.6, 0.1, 3000);
    cam.position.set(at.x + 20, height(at.x + 20, at.z) + 4, at.z); cam.lookAt(at.x, height(at.x, at.z), at.z); cam.updateMatrixWorld(true);
    for (let i = 0; i < 30; i++) W.update(1 / 30, cam);
    assert.ok(W.fromLift(id, { number: 12, side: 0.75, speed: 1 }), name);
    const a = W.group.userData.riders.find((r) => r.way && r.d === 0);
    assert.equal(a.jacket, riderClothes(12).jacket);
    assert.equal(a.board, false, 'the one who sat there on skis');
    let stood = 0, x = a.x, z = a.z, t = 0;
    for (; a.way && t < 60; t += 1 / 30) {
      W.update(1 / 30, cam);
      const v = Math.hypot(a.x - x, a.z - z) * 30;
      assert.ok(v < 9, `${name}: ${v.toFixed(1)} m/s at ${a.d.toFixed(0)} m`);
      if (v < 0.2) stood += 1 / 30;
      assert.ok(Math.abs(a.y - height(a.x, a.z)) < 0.3);
      x = a.x; z = a.z;
    }
    assert.ok(!a.way && a.active, `${name}: on the run after ${t.toFixed(0)} s`);
    assert.ok(stood < 20);
    for (let i = 0; i < 90; i++) { W.update(1 / 30, cam); const v = Math.hypot(a.x - x, a.z - z) * 30; assert.ok(!a.active || a.way || v < 14, `${name}: ${v.toFixed(1)} m/s on the run`); x = a.x; z = a.z; }
  }
});
