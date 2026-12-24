import assert from 'node:assert/strict';
import test from 'node:test';
import {
  RURAL_MISSIONS, QUAD, QUAD_MISSION, QUAD_START, QUAD_ROUTE, QUAD_GATES, QUAD_BUMPS, QUAD_PATCHES, HELDSTAB, quadOffroad, quadRouteLength,
  bumpAt, surfaceAt, stepQuad, createQuadJump,
  BIO_GUIDE, BIO_ROUTE, BIO_PLANT, BIO_HOPPER, BIO_BARREL, BIO_BED, BIO_BED_SLOTS, bioGuide, bioRouteLength
} from '../js/missions-data-rural.js';
import { BIO2, BIO_MISSION, KITCHENS, createBio } from '../js/missions-data-bio.js';
import { MISSIONS, getMission } from '../js/missions-data.js';
import { medalFor, missionMedals } from '../js/missions-progress.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { frameWith } from './helpers/frames.mjs';

const DT = 1 / 30;
const frame = frameWith({ mode: 'car', dt: DT });
const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i], zi = r[i + 1], xj = r[j], zj = r[j + 1]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
const near = (b, x, z, R = 300) => { const r = b.ring; for (let i = 0; i < r.length; i += 2) if (Math.abs(r[i] - x) < R && Math.abs(r[i + 1] - z) < R) return true; return false; };
const inBuilding = (x, z) => DAVOS_DATA.buildings.some((b) => near(b, x, z) && inRing(b.ring, x, z));
const edgeDist = (x, z) => {
  let best = Infinity;
  for (const b of DAVOS_DATA.buildings) {
    if (!near(b, x, z, 60)) continue;
    const r = b.ring;
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      const dx = r[i] - r[j], dz = r[i + 1] - r[j + 1], L = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - r[j]) * dx + (z - r[j + 1]) * dz) / L));
      best = Math.min(best, Math.hypot(r[j] + dx * t - x, r[j + 1] + dz * t - z));
    }
  }
  return best;
};
const roadDist = (x, z, kinds) => {
  let best = Infinity;
  for (const r of DAVOS_DATA.roads) {
    if (kinds && !kinds.includes(r.kind)) continue;
    const p = r.pts;
    for (let i = 2; i < p.length; i += 2) {
      const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], L = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - p[i - 2]) * dx + (z - p[i - 1]) * dz) / L));
      best = Math.min(best, Math.hypot(p[i - 2] + dx * t - x, p[i - 1] + dz * t - z));
    }
  }
  return best;
};

test('the rural missions are registered, complete, their medals in order', () => {
  assert.deepEqual(RURAL_MISSIONS.map((m) => m.id), ['quad-heldstab']);
  for (const m of RURAL_MISSIONS) {
    assert.ok(MISSIONS.includes(m), `${m.id} is in MISSIONS`);
    assert.equal(getMission(m.id), m);
    const med = missionMedals(m);
    if (m.scoreMode) assert.ok(med.gold > med.silver && med.silver > med.bronze && med.bronze > 0);
    else assert.ok(med.gold < med.silver && med.silver < med.bronze);
    const state = m.createState();
    for (const o of m.objectives) {
      const v = o.check(frame({ x: m.start.x, z: m.start.z }), state);
      assert.equal(typeof v.done, 'boolean');
      assert.equal(typeof v.text, 'string');
    }
  }
  assert.ok(getMission('quad-heldstab').medals.gold < getMission('quad-heldstab').timeLimitMs);
});

test('the starts lie outside every building footprint, on the road, facing the first objective', () => {
  for (const [m, first] of [[QUAD_MISSION, QUAD_GATES.town[0]], [BIO_MISSION, null]]) {
    const s = m.start;
    assert.ok(!inBuilding(s.x, s.z), `${m.id}: the start is not inside a building`);
    assert.ok(edgeDist(s.x, s.z) > 1.5, `${m.id}: the vehicle has room at the start (${edgeDist(s.x, s.z)} m)`);
    assert.ok(roadDist(s.x, s.z, ['secondary', 'primary', 'tertiary', 'residential']) < 4, `${m.id}: the start is on a road`);
    const t = first || (() => { const st = m.createState().game.stops; return [st[0].x, st[0].z]; })();
    const want = Math.atan2(t[0] - s.x, t[1] - s.z);
    let d = want - s.heading;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    assert.ok(Math.abs(d) < 0.6, `${m.id}: the start faces its first objective (off by ${d.toFixed(2)} rad)`);
  }
  // (the address point itself lies in the OSM footprint it belongs to: the start is in front of it)
  assert.ok(inBuilding(HELDSTAB.x, HELDSTAB.z));
  assert.ok(Math.hypot(QUAD_START.x - HELDSTAB.x, QUAD_START.z - HELDSTAB.z) < 25);
});

test('the quad course keeps out of the buildings and runs on real tracks for the off-road part', () => {
  for (let i = 2; i < QUAD_ROUTE.length; i += 2) {
    const n = Math.ceil(Math.hypot(QUAD_ROUTE[i] - QUAD_ROUTE[i - 2], QUAD_ROUTE[i + 1] - QUAD_ROUTE[i - 1]) / 2);
    for (let k = 0; k <= n; k++) {
      const x = QUAD_ROUTE[i - 2] + ((QUAD_ROUTE[i] - QUAD_ROUTE[i - 2]) * k) / n, z = QUAD_ROUTE[i - 1] + ((QUAD_ROUTE[i + 1] - QUAD_ROUTE[i - 1]) * k) / n;
      assert.ok(!inBuilding(x, z), `the course at ${x.toFixed(0)}, ${z.toFixed(0)} is clear of the buildings`);
    }
  }
  const off = quadOffroad();
  assert.ok(off.begins > 500 && off.begins < 900, `the off-road part begins ${off.begins} m from the start`);
  assert.ok(off.length > 900, `off road for ${off.length} m`);
  assert.ok(quadRouteLength() > 2300 && quadRouteLength() < 3400);
  // (the gates stand on the way: most on OSM tracks, the two meadow crossings by design)
  let onTrack = 0;
  for (const [x, z] of QUAD_GATES.course) if (roadDist(x, z, ['track', 'service']) < 6) onTrack++;
  assert.ok(onTrack >= QUAD_GATES.course.length - 2, `${onTrack}/${QUAD_GATES.course.length} course gates on tracks`);
  for (const b of QUAD_BUMPS) assert.ok(!inBuilding(b.x, b.z), 'a bump clear of the buildings');
  for (const p of QUAD_PATCHES) assert.ok(!inBuilding(p.x, p.z), 'a patch clear of the buildings');
});

test('both ways leave the vehicle room: no stretch runs along a house', () => {
  for (const [route, room, name] of [[QUAD_ROUTE, 1.2, 'quad'], [BIO_ROUTE, 1.5, 'round']]) {
    for (let i = 2; i < route.length; i += 2) {
      const n = Math.ceil(Math.hypot(route[i] - route[i - 2], route[i + 1] - route[i - 1]) / 2);
      for (let k = 0; k <= n; k++) {
        const x = route[i - 2] + ((route[i] - route[i - 2]) * k) / n, z = route[i - 1] + ((route[i + 1] - route[i - 1]) * k) / n;
        assert.ok(edgeDist(x, z) > room, `${name} at ${x.toFixed(0)}, ${z.toFixed(0)}: ${edgeDist(x, z).toFixed(1)} m to the next wall`);
      }
    }
  }
});

test('a mound: its crest launches a fast quad, a clean jump takes time off once, a slow one only rolls over', () => {
  const b = QUAD_BUMPS[0];
  const s = Math.sin(b.heading), c = Math.cos(b.heading);
  assert.equal(bumpAt(b.x + 50, b.z).h, 0);
  assert.ok(Math.abs(bumpAt(b.x, b.z).h - b.h) < 1e-6);
  const run = (speed) => {
    const state = QUAD_MISSION.createState();
    let launched = 0, landed = 0;
    for (let k = -6 / (speed * DT); k * speed * DT < 40; k++) {
      const d = k * speed * DT;
      const ev = stepQuad(state, { x: b.x + s * d, z: b.z + c * d, speed }, DT);
      if (ev === 'launch') launched++;
      if (ev === 'land') landed++;
    }
    return { state, launched, landed };
  };
  const fast = run(16);
  assert.equal(fast.launched, 1);
  assert.equal(fast.landed, 1);
  assert.equal(fast.state.jumps, 1);
  assert.equal(fast.state.penaltyMs, -QUAD.airBonusMs);
  assert.ok(fast.state.lastAir > QUAD.cleanAir && fast.state.lastAir < 1.3, `air time ${fast.state.lastAir}`);
  const slow = run(QUAD.minLaunch - 2);
  assert.equal(slow.launched, 0);
  assert.equal(slow.state.jumps, 0);
  // (the same bump twice: no second bonus)
  const state = QUAD_MISSION.createState();
  for (let pass = 0; pass < 2; pass++) for (let k = -5; k < 60; k++) stepQuad(state, { x: b.x + s * k * 0.5, z: b.z + c * k * 0.5, speed: 16 }, DT);
  assert.equal(state.jumps, 1);
});

test('the surfaces: mud and old snow take the grip away, and in the air there is none', () => {
  const mud = QUAD_PATCHES.find((p) => p.kind === 'mud'), snow = QUAD_PATCHES.find((p) => p.kind === 'snow');
  assert.equal(surfaceAt(mud.x, mud.z), 'mud');
  assert.equal(surfaceAt(snow.x, snow.z), 'snow');
  assert.equal(surfaceAt(0, 0), null);
  assert.ok(QUAD.surfaces.mud.grip < QUAD.drive.grip / 2 && QUAD.surfaces.snow.grip < QUAD.surfaces.mud.grip);
  assert.ok(QUAD.air.grip < QUAD.surfaces.snow.grip);
  for (const d of [QUAD.drive, QUAD.air, ...Object.values(QUAD.surfaces)]) assert.ok(d.acceleration > 0, 'js/controllers.js divides by it');
  // (js/controllers.js driveSpeed takes the rolling resistance and the drag off first: a patch must not hold the quad
  // back from pulling away, nor from reaching its limit)
  for (const [kind, d] of Object.entries(QUAD.surfaces)) {
    assert.ok(d.acceleration > d.rolling, `${kind}: it pulls away from a standstill`);
    assert.ok(d.acceleration > d.rolling + d.drag * d.speed * d.speed, `${kind}: it reaches its limit under power`);
    assert.ok(d.rolling + d.drag * 15 * 15 > 2, `${kind}: it brakes a fast quad`);
  }
  const state = QUAD_MISSION.createState();
  stepQuad(state, { x: mud.x, z: mud.z, speed: 5 }, DT);
  stepQuad(state, { x: mud.x + 1, z: mud.z, speed: 5 }, DT);
  assert.equal(state.patches, 1, 'one patch counted once');
  assert.equal(createQuadJump().air, false);
});

test('the quad mission: gate by gate along the course to the finish', () => {
  const m = QUAD_MISSION, state = m.createState();
  let t = 0, i = 0, steps = 0;
  for (const key of ['town', 'course', 'back']) {
    const o = m.objectives[i++];
    const list = [...QUAD_GATES[key], ...(key === 'back' ? [[QUAD.finish.x, QUAD.finish.z]] : [])];
    let v = null;
    for (const [x, z] of list) {
      assert.equal(o.check(frame({ x: x + 200, z, t }), state).done, false, 'not from afar');
      v = o.check(frame({ x, z, t }), state);
      t += 20000; steps++;
    }
    assert.equal(v.done, true, `${key} done after its last gate`);
  }
  assert.equal(steps, QUAD_GATES.town.length + QUAD_GATES.course.length + QUAD_GATES.back.length + 1);
  assert.equal(m.objectives[0].check(frame({ t: m.timeLimitMs + 1 }), m.createState()).fail.length > 0, true);
  assert.equal(medalFor(m.medals.gold - 1, m.medals), 'gold');
});

test('the plant: at the given coordinates, outside the footprints, reached by a real road', () => {
  assert.equal(BIO_PLANT.x, 1506.44);
  assert.equal(BIO_PLANT.z, -413.81);
  assert.ok(Math.abs(BIO_PLANT.lv95.E - 2782500 - BIO_PLANT.x) < 1e-6);
  assert.ok(Math.abs(1185500 - BIO_PLANT.lv95.N - BIO_PLANT.z) < 1e-6);
  const H = BIO_HOPPER, s = Math.sin(H.heading), c = Math.cos(H.heading);
  for (const [a, b] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const x = H.x + c * a * (H.halfW + 0.4) + s * b * (H.halfL + 0.4), z = H.z - s * a * (H.halfW + 0.4) + c * b * (H.halfL + 0.4);
    assert.ok(!inBuilding(x, z), 'the hopper stands in the open');
  }
  // the lorry at the way's end passes it
  const [lx, lz] = BIO_ROUTE.slice(-2); assert.ok(Math.hypot(H.x - lx, H.z - lz) > H.halfW + 1.15 + 0.6, 'room for the lorry');
  assert.ok(roadDist(BIO_HOPPER.x, BIO_HOPPER.z, ['track', 'service']) < BIO2.plantR + 1, 'the hopper is reached from the Duchliweg');
  // (the round's way ends on the Duchliweg, its tail in reach of the hopper)
  const ex = BIO_ROUTE.at(-2), ez = BIO_ROUTE.at(-1);
  assert.ok(Math.hypot(ex - BIO_HOPPER.x, ez - BIO_HOPPER.z) < BIO2.plantR - 1.5, 'stopped at the way\'s end, the load bed is beside the hopper');
  for (let i = 2; i < BIO_ROUTE.length; i += 2) {
    const n = Math.ceil(Math.hypot(BIO_ROUTE[i] - BIO_ROUTE[i - 2], BIO_ROUTE[i + 1] - BIO_ROUTE[i - 1]) / 3);
    for (let k = 0; k <= n; k++) {
      const x = BIO_ROUTE[i - 2] + ((BIO_ROUTE[i] - BIO_ROUTE[i - 2]) * k) / n, z = BIO_ROUTE[i - 1] + ((BIO_ROUTE[i + 1] - BIO_ROUTE[i - 1]) * k) / n;
      assert.ok(!inBuilding(x, z), `the way at ${x.toFixed(0)}, ${z.toFixed(0)} is clear`);
      assert.ok(roadDist(x, z, ['track', 'service', 'residential', 'tertiary', 'secondary', 'primary', 'unclassified']) < 4, `the way at ${x.toFixed(0)}, ${z.toFixed(0)} is on a road`);
    }
  }
});

test('the load bed: a place for every barrel, side by side and stacked, on the boards', () => {
  assert.ok(BIO_BED_SLOTS.length >= KITCHENS.length, 'all fit');
  const { r, h } = BIO_BARREL;
  BIO_BED_SLOTS.forEach(([x, y, z], i) => {
    assert.ok(Math.abs(x) + r <= BIO_BED.halfW + 0.01 && z - r >= BIO_BED.z0 && z + r <= BIO_BED.z1, `slot ${i} on the bed`);
    assert.ok(y === BIO_BED.y || Math.abs(y - BIO_BED.y - h) < 1e-9, `slot ${i} on the boards or on a barrel`);
    BIO_BED_SLOTS.forEach(([x2, y2, z2], j) => {
      if (j > i && y === y2) assert.ok(Math.hypot(x - x2, z - z2) >= 2 * r, `slots ${i} and ${j} do not overlap`);
    });
  });
  // (the upper ones stand on two lower ones)
  assert.ok(BIO_BED_SLOTS.filter(([, y]) => y > BIO_BED.y).every(([x, , z]) => BIO_BED_SLOTS.some(([x2, y2, z2]) => y2 === BIO_BED.y && x2 === x && Math.abs(z2 - z) < 0.6)));
});

test('the way to the plant: round the kitchens in the one-way streets\' direction, then out the Dischmastrasse, not over the Bünda', () => {
  const named = (names) => DAVOS_DATA.roads.filter((r) => names.includes(r.name));
  const distTo = (roads, x, z) => {
    let best = Infinity;
    for (const r of roads) for (let i = 2; i < r.pts.length; i += 2) {
      const p = r.pts, dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], L = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - p[i - 2]) * dx + (z - p[i - 1]) * dz) / L));
      best = Math.min(best, Math.hypot(p[i - 2] + dx * t - x, p[i - 1] + dz * t - z));
    }
    return best;
  };
  const along = (from, to, step = 10) => {
    const out = [];
    let s = 0;
    for (let i = 2; i < BIO_ROUTE.length; i += 2) {
      const L = Math.hypot(BIO_ROUTE[i] - BIO_ROUTE[i - 2], BIO_ROUTE[i + 1] - BIO_ROUTE[i - 1]);
      for (let u = 0; u < L; u += step) if (s + u >= from && s + u <= to) out.push([BIO_ROUTE[i - 2] + ((BIO_ROUTE[i] - BIO_ROUTE[i - 2]) * u) / L, BIO_ROUTE[i - 1] + ((BIO_ROUTE[i + 1] - BIO_ROUTE[i - 1]) * u) / L, (BIO_ROUTE[i] - BIO_ROUTE[i - 2]) / L, (BIO_ROUTE[i + 1] - BIO_ROUTE[i - 1]) / L]);
      s += L;
    }
    return out;
  };
  const L = bioRouteLength();
  assert.ok(L > 3000 && L < 3700, `the way is ${L.toFixed(0)} m`);
  // (from the last kitchen to the ranch's farm road: on the Dischmastrasse all the way)
  const dischma = named(['Dischmastrasse']), last = KITCHENS.at(-1).s;
  const out = along(last, L - 300);
  assert.ok(out.length > 80);
  for (const [x, z] of out.slice(0, -14)) assert.ok(distTo(dischma, x, z) < 4, `on the Dischmastrasse at ${x.toFixed(0)}, ${z.toFixed(0)}`);
  // (never on the lanes above the Bünda the old round took, nor on the Duchliweg's track down from the Mattawald)
  // (the Mühlestrasse from where it leaves the Bahnhofstrasse's crossing up)
  const bunda = [...named(['Bedraweg', 'Mattawaldstrasse', 'Seehornstrasse', 'Museumstrasse']), ...DAVOS_DATA.roads.filter((r) => ['w1270620584', 'w36977734', 'w26127867', 'w36977731', 'w606814550', 'w36977733', 'w80349750'].includes(r.id))];
  for (const [x, z] of along(0, L, 5)) assert.ok(distTo(bunda, x, z) > 12, `the way at ${x.toFixed(0)}, ${z.toFixed(0)} keeps off the Bünda lanes`);
  // (the one-way Promenade, Talstrasse and Bahnhofstrasse in their direction)
  const oneway = DAVOS_DATA.roads.filter((r) => r.oneway && ['primary', 'secondary', 'tertiary', 'residential'].includes(r.kind));
  let checked = 0;
  for (const [x, z, tx, tz] of along(0, L, 4)) {
    for (const r of oneway) for (let i = 2; i < r.pts.length; i += 2) {
      const p = r.pts, dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], LL = Math.hypot(dx, dz) || 1;
      const t = ((x - p[i - 2]) * dx + (z - p[i - 1]) * dz) / (LL * LL);
      if (t < 0.05 || t > 0.95 || Math.hypot(p[i - 2] + dx * t - x, p[i - 1] + dz * t - z) > 1.5) continue;
      if (Math.abs((tx * dx + tz * dz) / LL) < 0.7) continue; // (a crossing)
      checked++;
      assert.ok(((tx * dx + tz * dz) / LL) * (r.reverse ? -1 : 1) > 0, `${r.name} at ${x.toFixed(0)}, ${z.toFixed(0)}: with the one-way`);
    }
  }
  assert.ok(checked > 100, `${checked} points on one-way streets`);
});

test('the arrow to the plant leads along the way: out the Dischmastrasse, through the yard, the hopper last', () => {
  const st = { game: createBio(1) }, g0 = st.game, o = BIO_MISSION.objectives[1]; g0.stops.forEach((q) => { q.done = true; });
  const L = bioRouteLength(), last = KITCHENS.at(-1).s;
  // (driven along the way from the last hotel: the target always ahead on it, near the truck, the hopper at the end)
  const pts = [];
  let s = 0;
  for (let i = 2; i < BIO_ROUTE.length; i += 2) {
    const l = Math.hypot(BIO_ROUTE[i] - BIO_ROUTE[i - 2], BIO_ROUTE[i + 1] - BIO_ROUTE[i - 1]);
    for (let u = 0; u < l; u += 5) if (s + u > last) pts.push([BIO_ROUTE[i - 2] + ((BIO_ROUTE[i] - BIO_ROUTE[i - 2]) * u) / l, BIO_ROUTE[i - 1] + ((BIO_ROUTE[i + 1] - BIO_ROUTE[i - 1]) * u) / l, s + u]);
    s += l;
  }
  let pad = 0;
  for (const [x, z, sx] of pts) {
    { const p = bioGuide(x, z, g0.guide); g0.guide = p.s; g0.guidePoint = p; } // (as js/missions-bio.js does)
    const v = o.check(frame({ x, z, speed: 10 }), st);
    assert.ok(Math.abs(g0.guide - sx) < 3, `on the way at ${sx.toFixed(0)}: placed at ${g0.guide.toFixed(0)}`);
    const d = Math.hypot(v.target.x - x, v.target.z - z);
    if (v.target.style === 'pad') { pad++; assert.ok(L - sx < 95); continue; }
    assert.ok(d > 30 && d < BIO_GUIDE.ahead + 1, `the arrow ${d.toFixed(0)} m ahead at ${sx.toFixed(0)}`);
    assert.match(v.text, /^To the hopper · /);
  }
  assert.ok(pad > 5, 'the hopper itself at the end');
  // (in the yard, where the way turns back to the hopper, the arrow does not cut across: it stays on the way)
  const yard = bioGuide(1560, -296, L - 200);
  assert.ok(yard.s > L - 200 && yard.z < -296, 'from the barns on towards the track');
  // (off the way: back to it)
  const g = bioGuide(1250, -700, 2300);
  assert.equal(g.off, true);
  assert.ok(Math.hypot(g.x - 1250, g.z + 700) < Math.hypot(BIO_PLANT.x - 1250, BIO_PLANT.z + 700));
});

// An ideal round on the way, from the truck's handling (js/missions-rural.js buildBioTruck drive): full power to the top
// speed with the power limit of js/controllers.js driveSpeed, the bends at 3.2 m/s² across, 4.5 m/s² of braking, a stop
// at every hotel for the loading and at the hopper for the unloading (the old round's 1.9 km came out at 4:23 this way)
