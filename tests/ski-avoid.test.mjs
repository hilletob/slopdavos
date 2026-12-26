import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { bodyOnPath, createSkiBodies, pathFrame, planAside } from '../js/ski-avoid.js';
import { CLASSIC, SKATE, advanceSkier, createSkiNetwork, createSkier, giveWay, keepApart, placeSkier, skierPosition } from '../js/cross-country-routes.js';
import { buildWinterSports } from '../js/winter-sports.js';
import { groundHeight } from '../js/terrain.js';
import { setSeason, setWinterBlend } from '../js/season.js';

// js/ski-avoid.js: the cross-country skiers and the skiers on the runs give way to the player, to vehicles, to each other

const LAYOUT = {
  classic: { width: 3.4, skate: null, tracks: [-0.75, 0.75] },
  skating: { width: 4.0, skate: [-2.0, 2.0], tracks: [] },
  'classic+skating': { width: 6.5, skate: [-1.9, 1.9], tracks: [-2.6, 2.6] }
};
const PERSON = { halfW: 0.32, halfL: 0.32 }, CAT = { halfW: 2.2, halfL: 3.6 };
const body = (x, z, o = {}) => ({ x, y: 0, z, vx: 0, vz: 0, fx: 0, fz: 1, ...PERSON, ...o });
/** m between a point and a body's box */
const gapTo = (b, x, z) => {
  const dx = x - b.x, dz = z - b.z;
  return Math.hypot(Math.max(0, Math.abs(dx * b.fz - dz * b.fx) - b.halfW), Math.max(0, Math.abs(dx * b.fx + dz * b.fz) - b.halfL));
};

test('a body in the frame of a path: ahead and to the right of the way the skier goes', () => {
  const pts = [0, 0, 0, 100], cum = [0, 100]; // (along +z: the right is -x)
  assert.deepEqual((({ s, lat }) => [s, lat])(pathFrame(pts, cum, 10, -2, 30, 50)), [30, 2]);
  const on = bodyOnPath(body(-2, 30, { vz: -3, ...CAT }), pts, cum, 10, 1, 5, 0, 10);
  assert.deepEqual([on.ds, on.lat, on.vs, on.halfW, on.halfL], [20, 2, -3, 2.2, 3.6]);
  const back = bodyOnPath(body(-2, 30, { vz: -3 }), pts, cum, 50, -1, 5, 0, 50);
  assert.deepEqual([back.ds, back.lat, back.vs], [20, -2, 3]);
  assert.equal(bodyOnPath(body(0, 95), pts, cum, 10, 1, 5, 0, 10), null, 'too far off');
});

test('the plan: straight on with nobody there, round somebody standing, a stop where there is no room', () => {
  const me = { v: 5, cruise: 5, aside: 0, target: 0, rate: 1.8, lo: -3, hi: 3, half: 0.75 };
  const at = (ds, lat, o = {}) => ({ ds, lat, vs: 0, vl: 0, ...PERSON, ...o });
  assert.deepEqual({ ...planAside(me, []) }, { aside: 0, pace: 1, clear: true });
  assert.equal(planAside(me, [at(12, 2)]).aside, 0, 'beside the line');
  const round = planAside(me, [at(12, 0.2)]);
  assert.ok(round.clear && round.pace === 1 && round.aside < -0.8, JSON.stringify(round));
  const wall = planAside({ ...me, lo: -0.5, hi: 0.5 }, [at(9, 0, { halfW: 2.2 })]);
  assert.ok(wall.clear && wall.pace < 0.5, JSON.stringify(wall));
  assert.equal(planAside({ ...me, v: 2, cruise: 2, aside: 1.5, target: 0 }, [at(1.5, 0)]).aside > 1, true, 'not back before it is past');
});

/** Skiers on a straight trail with bodies on it; `move(bodies, t)` every step */
function loipe(grooming, starts, bodies, seconds, move = null) {
  const net = createSkiNetwork([{ id: 1, name: 'test', grooming, pts: [0, -400, 0, 200, 0, 800] }], LAYOUT), trail = net.trails[0];
  let seed = 5;
  const rand = () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 1) >>> 0) / 4294967296;
  const skiers = starts.map(([s, dir, style], i) => placeSkier(createSkier(i, rand), trail, s + 400, trail.lanes.find((l) => l.dir === dir && l.style === style)));
  const positions = skiers.map(() => ({ y: 0 })), dt = 1 / 30, aside = skiers.map(() => 0);
  let gap = Infinity, apart = Infinity;
  for (let t = 0; t < seconds; t += dt) {
    move?.(bodies, t, dt);
    skiers.forEach((sk, i) => { skierPosition(sk, positions[i]); sk.target = sk.base; });
    giveWay(skiers, positions, bodies, dt);
    keepApart(skiers, positions);
    for (const sk of skiers) advanceSkier(sk, dt, rand);
    skiers.forEach((sk, i) => {
      const p = skierPosition(sk, {});
      aside[i] = Math.max(aside[i], Math.abs(sk.aside));
      for (const b of bodies) gap = Math.min(gap, gapTo(b, p.x, p.z));
      for (let j = 0; j < i; j++) { const q = skierPosition(skiers[j], {}); apart = Math.min(apart, Math.hypot(p.x - q.x, p.z - q.z)); }
    });
  }
  return { skiers, gap, apart, aside };
}

test('on the Loipe: round the player standing in the track, either way and style, and back into the lane', () => {
  for (const grooming of ['classic', 'skating', 'classic+skating']) for (const style of [CLASSIC, SKATE]) for (const dir of [1, -1]) {
    if (!(grooming.includes(style) || (style === SKATE && grooming.includes('skating')))) continue;
    const probe = loipe(grooming, [[200, dir, style]], [], 0.1).skiers[0];
    const s0 = 200 - dir * 40, r = loipe(grooming, [[s0, dir, style]], [body(-probe.laneOffset, 200)], 25), sk = r.skiers[0], name = `${grooming}, ${style}, ${dir}`;
    assert.ok(r.gap > 0.35, `${name}: ${r.gap.toFixed(2)} m`);
    assert.ok((sk.s - 600) * dir > 10, `${name}: past, ${(sk.s - 400).toFixed(0)}`);
    assert.ok(r.aside[0] > 0.5 && Math.abs(sk.aside) < 0.05, `${name}: aside ${r.aside[0].toFixed(2)}, then ${sk.aside.toFixed(2)}`);
  }
});

test('on the Loipe: traffic both ways past the player, nobody stuck, nobody run into', () => {
  const r = loipe('classic+skating', [[150, 1, SKATE], [135, 1, SKATE], [245, -1, SKATE], [262, -1, SKATE], [150, 1, CLASSIC], [250, -1, CLASSIC]], [body(-0.6, 200)], 45);
  assert.ok(r.gap > 0.3, `${r.gap.toFixed(2)} m to the player`);
  assert.ok(r.apart > 0.6, `${r.apart.toFixed(2)} m apart`);
  for (const sk of r.skiers) assert.ok(sk.dir > 0 ? sk.s > 610 : sk.s < 590, `skier ${sk.id} at ${(sk.s - 400).toFixed(0)}`);
});

test('on the Loipe: out of the way of a groomer coming along it, from ahead and from behind', () => {
  for (const v of [-4, 7]) {
    const r = loipe('classic+skating', [[200, 1, CLASSIC], [180, 1, SKATE]], [body(0, v > 0 ? 130 : 260, { ...CAT, vz: v })], 30, (b, t, dt) => { b[0].z += v * dt; });
    assert.ok(r.gap > 0.25, `${v} m/s: ${r.gap.toFixed(2)} m`);
  }
});

const RUN = { x: 443, z: 1184 };
function piste(seconds, place) {
  setSeason(true); setWinterBlend(1);
  const W = buildWinterSports(new THREE.Scene()), cam = new THREE.PerspectiveCamera(56, 1.6, 0.1, 3000), riders = W.group.userData.riders;
  cam.position.set(RUN.x, groundHeight(RUN.x, RUN.z) + 3, RUN.z);
  cam.updateMatrixWorld(true);
  const dt = 1 / 30, bodies = [], out = { hits: 0, near: 0, close: 0, pairs: 0, still: 0, fast: 0 };
  for (let t = 0; t < 4; t += dt) W.update(dt, cam, bodies);
  const inside = new Set();
  for (let t = 0; t < seconds; t += dt) {
    if (place) place(bodies, t, riders);
    const was = riders.map((a) => [a.active, a.x, a.z]);
    W.update(dt, cam, place ? bodies : []);
    const on = riders.filter((a) => a.active);
    for (const a of on) {
      const [active, x, z] = was[a.i];
      if (active && Math.hypot(a.x - x, a.z - z) < 20) out.fast += Math.hypot(a.x - x, a.z - z) / dt > 16 ? 1 : 0;
      if (a.v < 0.3) out.still++;
      for (const b of bodies) {
        const g = gapTo(b, a.x, a.z), key = a.i;
        if (g < 0.3 && !inside.has(key)) { out.hits++; inside.add(key); } else if (g > 2) inside.delete(key);
        if (g < 12) out.near++;
      }
      for (const b of on) if (b.i < a.i && Math.hypot(a.x - b.x, a.z - b.z) < 0.8) out.close++;
    }
    out.pairs += on.length;
  }
  return out;
}

test('on the runs: round the player standing in their line', () => {
  // (put down, again and again, 25 m below a rider, right where they are heading)
  let next = 0, who = 0;
  const r = piste(90, (bodies, t, riders) => {
    if (t < next) return;
    next = t + 7;
    for (let k = 0; k < riders.length; k++) {
      const a = riders[(who = (who + 1) % riders.length)];
      if (!a.active || a.p.length - a.s < 80) continue;
      const pts = a.p.run.pts, cum = a.p.cum;
      let i = 1; while (i < cum.length - 1 && cum[i] < a.s + 25) i++;
      const f = (a.s + 25 - cum[i - 1]) / (cum[i] - cum[i - 1]), x = pts[i * 2 - 2] + (pts[i * 2] - pts[i * 2 - 2]) * f, z = pts[i * 2 - 1] + (pts[i * 2 + 1] - pts[i * 2 - 1]) * f;
      const u = Math.max(-1, Math.min(1, a.lane)) * Math.max(0, a.p.half - 2.5 - a.amp), X = x - a.p.tz[i] * u, Z = z + a.p.tx[i] * u;
      if (riders.some((b) => b.active && Math.hypot(b.x - X, b.z - Z) < 12)) continue;
      bodies[0] = body(X, Z, { y: groundHeight(X, Z) });
      return;
    }
  });
  assert.ok(r.near > 100, `${r.near} times near`);
  assert.equal(r.hits, 0, `${r.hits} run into`);
  // (gliding over from one run to the next they are that fast now and then; stepping aside is no jolt)
  assert.ok(r.fast / r.pairs < 0.002, `${r.fast} of ${r.pairs} over 16 m/s`);
});

test('on the runs: the riders keep clear of each other and flow on', () => {
  const r = piste(60, null);
  assert.ok(r.close / r.pairs < 0.002, `${r.close} of ${r.pairs}`);
  assert.ok(r.still / r.pairs < 0.05, `${r.still} of ${r.pairs} standing`);
});

test('the bodies: the player as the box they drive, its speed from its way, a teleport none; the vehicles standing about', () => {
  const e = { position: { x: 0, y: 5, z: 0 }, heading: Math.PI / 2 }, van = { position: { x: 9, y: 5, z: 3 } };
  const cm = { activeMode: 'snowcat', getActiveEntity: () => e, vehicleColliders: () => [{ obb: { cx: 9, cz: 3, sn: 0, cs: 1, hx: 0.9, hz: 2.3 }, vehicle: van }] };
  const B = createSkiBodies(cm);
  for (let i = 0; i < 60; i++) { e.position.x += 0.1; B.update(1 / 60); }
  const [p, v] = B.bodies;
  assert.ok(Math.abs(p.vx - 6) < 0.05 && p.fx > 0.99 && p.halfW === 2.2, JSON.stringify(p));
  assert.deepEqual([v.x, v.y, v.z, v.halfL], [9, 5, 3, 2.3]);
  e.position.x += 500; B.update(1 / 60);
  assert.equal(B.bodies[0].vx, 0);
});

test('at night nobody is on the Loipen, but a race asks no clock', async () => {
  const { buildCrossCountry } = await import('../js/cross-country.js');
  setSeason(true); setWinterBlend(1);
  const cc = buildCrossCountry(new THREE.Scene()), cam = new THREE.PerspectiveCamera(56, 1.6, 0.1, 3000);
  const trail = cc.net.trails.reduce((a, b) => (b.length > a.length ? b : a)), [x, z] = trail.pts;
  cam.position.set(x, groundHeight(x, z) + 3, z);
  cam.updateMatrixWorld(true); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  const on = () => cc.skiers.filter((s) => s.active).length, run = (seconds, share) => { for (let t = 0; t < seconds; t += 1 / 30) cc.update(1 / 30, cam, [], share); };
  run(2, 1);
  const day = on();
  assert.ok(day > 5, `${day} by day`);
  run(0.1, 0);
  assert.equal(on(), 0, 'the clock jumped to the night: all gone');
  run(0.1, 1);
  assert.equal(on(), day, 'and back');
  cc.race = { trail, racers: [0, 1, 2].map((i) => ({ s: 10 + 5 * i, v: 4, style: CLASSIC, offset: 0, grade: 0 })) };
  run(0.5, 0);
  assert.equal(on(), 3, 'the racers');
});
