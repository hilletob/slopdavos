import assert from 'node:assert/strict';
import test from 'node:test';
import { SETTER, createSetter, createLoipeGuide, guidedOffsets, stepSetter, pressed } from '../js/track-setter.js';
import { loipeTracksAt, LAYOUT } from '../js/loipen.js';
import { groomMap } from '../js/groom-map.js';
import { buildSnowcatModel, poseParts, PART, ARM, TILLER_RAISED } from '../js/snowcat.js';
import { createSnowfarmGrid, createSnowfarmRoute, loopPose, stepTiller, SNOWFARM } from '../js/missions-data-snowfarm.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { routePoint } from '../js/missions-data-work.js';

const near = (a, b, eps, what) => assert.ok(Math.abs(a - b) <= eps, `${what}: ${a} for ${b}`);
const run = (setter, o, s, dt = 1 / 60) => { for (let t = 0; t < s; t += dt) stepSetter(setter, { ...o, dt }); return setter; };

test('the plates swing down in about 1.5 s, only over a lowered tiller, and fold up again', () => {
  const s = createSetter();
  assert.deepEqual([pressed(s.left), pressed(s.right)], [null, null]);
  run(s, { down: true, ready: false }, 3);
  assert.equal(s.left.s, 0, 'the tiller still up: the plates wait');
  run(s, { down: true }, SETTER.swing * 0.8);
  assert.equal(pressed(s.left), null, 'on their way');
  run(s, { down: true }, SETTER.swing * 0.3);
  assert.deepEqual([pressed(s.left), pressed(s.right)], [-SETTER.rest, SETTER.rest], 'no Loipe: at rest, a plate each side');
  run(s, { down: false }, 0.1);
  assert.equal(pressed(s.left), null, 'lifted at once');
  run(s, { down: false }, 2);
  assert.equal(s.right.s, 0);
});

test('on a Loipe the plates lie where its classic tracks are, whichever way along and off the middle', () => {
  // a trail eastwards, both styles: the tracks 2.6 m either side; a classic one southwards
  const guide = createLoipeGuide([{ pts: [0, 0, 200, 0], g: 'classic+skating' }, { pts: [0, 100, 0, 300], g: 'classic' }, { pts: [300, 0, 400, 0], g: 'skating' }], (t) => LAYOUT[t.g]);
  const east = Math.PI / 2;
  let at = guidedOffsets(guide, 50, 0, east);
  near(at.left, -2.6, 1e-9, 'left'); near(at.right, 2.6, 1e-9, 'right');
  // 0.3 m to the right of the middle (south, +z): the right track is nearer by as much
  at = guidedOffsets(guide, 50, 0.3, east);
  near(at.left, -2.9, 1e-9, 'left'); near(at.right, 2.3, 1e-9, 'right');
  // the same place the other way round
  at = guidedOffsets(guide, 50, 0.3, -east);
  near(at.left, -2.3, 1e-9, 'left back'); near(at.right, 2.9, 1e-9, 'right back');
  // on the right-hand half: only the right track is in reach
  at = guidedOffsets(guide, 50, 1.1, east);
  assert.equal(at.left, null);
  near(at.right, 1.5, 1e-9, 'right half');
  at = guidedOffsets(guide, 0.2, 200, 0); // (southwards the right hand is west: 0.2 m left of the middle)
  near(at.left, -0.45, 1e-9, 'classic left'); near(at.right, 0.85, 1e-9, 'classic right');
  assert.equal(guidedOffsets(guide, 50, 0, 0), null, 'across the trail: no guide');
  assert.equal(guidedOffsets(guide, 50, 20, east), null, 'off it');
  assert.equal(guidedOffsets(guide, 350, 0, east), null, 'a skating trail has no classic tracks');
  // a plate whose track goes out of reach lifts, the other goes on
  const s = run(createSetter(), { down: true, at: { left: -2.6, right: 2.6 } }, 3);
  assert.deepEqual([pressed(s.left), pressed(s.right)], [-2.6, 2.6]);
  run(s, { down: true, at: { left: null, right: 1.5 } }, 0.6);
  assert.ok(pressed(s.right) === null && s.right.u > 2.5, 'so far to slide: it lifts first');
  run(s, { down: true, at: { left: null, right: 1.5 } }, 2.4);
  assert.deepEqual([pressed(s.left), pressed(s.right)], [null, 1.5]);
  run(s, { down: true, at: { left: null, right: 1.7 } }, 0.05);
  assert.ok(pressed(s.right) > 1.5, 'a little it slides pressed down');
});

test('the Loipen of Davos guide the plates in winter only', async () => {
  const { winter } = await import('../js/season.js');
  const trail = DAVOS_DATA.loipen.find((t) => t.id === 'w1034080622'), [ax, az, bx, bz] = trail.pts; // the Dischma mission's
  const was = winter.value, x = (ax + bx) / 2, z = (az + bz) / 2, heading = Math.atan2(bx - ax, bz - az);
  winter.value = 1;
  const at = loipeTracksAt(x, z, heading);
  winter.value = 0;
  assert.equal(loipeTracksAt(x, z, heading), null);
  winter.value = was;
  const [l, r] = LAYOUT[trail.grooming].tracks;
  near(at.left, l, 0.02, 'left'); near(at.right, r, 0.02, 'right');
});

test('the groom map keeps the pressed tracks with the pass: the distance to the nearer one, on the segments for later', () => {
  const RANGE = 0.64;
  const a = (x, z) => { // the A channel under (x, z)
    const size = Math.round(Math.sqrt(groomMap.data.length / 4)), t = groomMap.stats.texel;
    const i = Math.floor((x - groomMap.ox) / t), j = Math.floor((z - groomMap.oz) / t);
    return { v: groomMap.data[(j * size + i) * 4 + 3], cx: groomMap.ox + (i + 0.5) * t, cz: groomMap.oz + (j + 0.5) * t };
  };
  const dist = (v) => ((v - 1) / 254) * 2 * RANGE - RANGE;
  groomMap.pass++;
  groomMap.addSegment(100, 200, 100.5, 200); // eastwards, the plates up
  for (let x = 100.5; x < 110; x += 0.5) groomMap.addSegment(x, 200, x + 0.5, 200, [-1.25, 2.6], [-1.25, 2.6]);
  assert.equal(a(100.1, 201.2).v, 0, 'no track yet');
  for (const z of [201, 202.4, 202.6, 202.9, 198.6, 198.9]) {
    const t = a(105.1, z), u = t.cz - 200; // (+z is to the right going east)
    const want = Math.max(-RANGE, Math.min(RANGE, Math.max(-1.25 - u, u - 2.6)));
    near(dist(t.v), want, 0.004, `z ${z}`);
  }
  assert.ok(a(105.1, 202.9).v > 0, 'the plate marks the snow beside the tiller too');
  // a new pass over it with the plates up combs the tracks away, as far as the tiller reaches
  groomMap.pass++;
  for (let x = 102; x < 108; x += 0.5) groomMap.addSegment(x, 200, x + 0.5, 200);
  assert.equal(a(105.1, 198.7).v, 0, 'combed away');
  assert.ok(a(105.1, 202.6).v > 0, 'beyond the tiller the track stays');
  // drawn anew from the segments
  groomMap.recentre(5000, 5000);
  groomMap.recentre(105, 200);
  assert.ok(a(109, 198.7).v > 0 && a(105.1, 198.7).v === 0);
  assert.equal(groomMap.tracks.length / 4, groomMap.segs.length / 6);
});

test('the groomer\'s model: one body, the panes, the tracks, the wheels, two beacons; the plates reach the snow and fold up over the tiller', () => {
  const model = buildSnowcatModel();
  const meshes = [];
  let triangles = 0;
  model.group.traverse((o) => {
    if (!o.geometry) return;
    meshes.push(o.name);
    triangles += ((o.geometry.index || o.geometry.attributes.position).count / 3) * (o.isInstancedMesh ? o.count : 1);
  });
  assert.deepEqual(meshes, ['SnowcatBody', 'SnowcatGlass', 'SnowcatTracks', 'SnowcatWheels', 'SnowcatBeaconGlow', 'SnowcatBeaconGlow']);
  assert.ok(triangles <= 25000, `${triangles} triangles`);
  // a part's vertices as the shader poses them
  const { position, surf } = model.body.geometry.attributes;
  const values = Array.from({ length: 26 }, () => { const v = { set(...n) { v.n = n; } }; return v; });
  const box = (part) => {
    const out = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 }, [c, s, ty, tz] = values[part * 2].n, [dx, k] = values[part * 2 + 1].n;
    for (let i = 0; i < position.count; i++) {
      if (surf.getW(i) !== part) continue;
      const x = position.getX(i) * k + dx, y0 = position.getY(i) * k, z0 = position.getZ(i) * k, y = y0 * c - z0 * s + ty, z = y0 * s + z0 * c + tz;
      out.x0 = Math.min(out.x0, x); out.x1 = Math.max(out.x1, x); out.y0 = Math.min(out.y0, y); out.y1 = Math.max(out.y1, y); out.z0 = Math.min(out.z0, z); out.z1 = Math.max(out.z1, z);
    }
    return out;
  };
  const down = { left: { u: -2.6, s: 1 }, right: { u: 1.25, s: 1 } };
  poseParts(values, 0, down, true);
  let plate = box(PART.PLATE);
  near(plate.y0, -SETTER.depth, 0.012, 'the moulds press into the snow');
  near((plate.x0 + plate.x1) / 2, 2.6, 0.01, 'the left plate at +x');
  near((box(PART.PLATE + 1).x0 + box(PART.PLATE + 1).x1) / 2, -1.25, 0.01, 'the right one at -x');
  assert.ok(plate.z1 < -3.5 && plate.z0 > -4.7, 'behind the finisher');
  poseParts(values, 0, { left: { u: -2.6, s: 1, y: -0.15 }, right: { u: 1.25, s: 1, y: 0.2 } }, true); // (on a cross slope)
  near(box(PART.PLATE).y0, -SETTER.depth - 0.15, 0.012, 'the left arm reaches lower');
  near(box(PART.PLATE + 1).y0, -SETTER.depth + 0.2, 0.012, 'the right one higher');
  assert.ok(box(PART.DRIVER).y1 > 2.2 && box(PART.DRIVER).y1 < 2.66, 'the driver under the roof');
  // the ram's rod ends at the arm, up and down
  poseParts(values, 0, createSetter(), false);
  plate = box(PART.PLATE);
  assert.ok(plate.y0 > 1.4 && plate.y1 < 2.5 && plate.z0 > -4.2, `folded up over the tiller (${plate.y0.toFixed(2)} … ${plate.y1.toFixed(2)})`);
  assert.equal(box(PART.DRIVER).y1, 0, 'nobody in it');
  const rod = box(PART.ROD), arm = box(PART.ARM);
  assert.ok(rod.y1 < arm.y1 && rod.y1 > ARM.hinge[0] && rod.z0 < -3.3, 'the ram holds the arm');
  // the tiller raised lifts the plates with it
  const low = box(PART.TILLER).y0;
  poseParts(values, TILLER_RAISED, createSetter(), false);
  assert.ok(box(PART.TILLER).y0 > low + 0.05 && box(PART.PLATE).y0 > plate.y0);
});

test('snowfarming: the plates press their tracks into the cells the tiller grooms', () => {
  const route = createSnowfarmRoute(), g = createSnowfarmGrid(route);
  g.h.fill(0.3);
  const p = routePoint(route, 100), q = routePoint(route, 101), heading = Math.atan2(q.x - p.x, q.z - p.z);
  const pose = loopPose(route, p.x, p.z, heading);
  stepTiller(g, pose, 5, 0, [-1.25, 1.25]);
  const rows = [], i = Math.floor((pose.s - SNOWFARM.tiller.back) / g.cell);
  for (let j = 0; j < g.rows; j++) if (g.groomed[j * g.cols + i]) rows.push(g.track[j * g.cols + i]);
  assert.ok(rows.length >= 8);
  assert.ok(rows.some((d) => Math.abs(d) <= 0.26) && rows.some((d) => d < -0.8), `${rows.map((d) => d.toFixed(2))}`);
  stepTiller(g, pose, 5, 0, null);
  for (let j = 0; j < g.rows; j++) assert.equal(g.track[j * g.cols + i], -1, 'and none with the plates up');
});
