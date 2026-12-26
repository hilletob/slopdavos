import assert from 'node:assert/strict';
import test from 'node:test';
import './helpers/dom-stub.mjs';
import { BOTS, play } from './helpers/drone-bots.mjs';
import { FIGURES, Fleet, PROGRAMME, assign, fieldPlaces, figurePoints, onProgramme } from '../js/drone-show-data.js';
import { inK, onEdge } from '../js/kraftwerk-signal.js';
import { ACCENTS, DRONES_MISSION, END, FINALE, SHOW, barTime, bend, calls, createShow, exchange, flies, sharpness, stepShow } from '../js/missions-data-drones.js';
const { DAVOS_DATA } = await import('../js/davos-geodata.js');
const { VBD_DATA } = await import('../js/vbd-data.js');
const { detourOf, layClosures, streetGraph } = await import('../js/road-closures.js');
const { august, playing } = await import('../js/event-august.js');
const { MISSIONS } = await import('../js/missions-data.js');

const { gold, silver, bronze } = DRONES_MISSION.medals, SEEDS = Array.from({ length: 12 }, (_, i) => i + 1);
const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
const run = (g, to, stick) => { while (g.t < to && !g.done) stepShow(g, Math.min(to, g.t + 1 / 30), stick); return g; };
const calm = (g) => { g.gusts = []; return g; };

test('every figure: a drone at every place, none in another, within the sky they are given', () => {
  for (const n of [150, 300]) for (const id of Object.keys(FIGURES)) {
    const F = figurePoints(id, n), near = [];
    for (let i = 0; i < n; i++) {
      const [x, y, z] = F.pos.subarray(i * 3, i * 3 + 3);
      assert.ok(Math.abs(x) < 36 && Math.abs(y) < 28 && Math.abs(z) < 16, `${id}/${n}: ${x} ${y} ${z}`);
      assert.ok(F.col[i * 3] + F.col[i * 3 + 1] + F.col[i * 3 + 2] > 0.02, `${id}: a dark drone`);
      let d = Infinity; for (let k = 0; k < n; k++) if (k !== i) d = Math.min(d, Math.hypot(x - F.pos[k * 3], y - F.pos[k * 3 + 1], z - F.pos[k * 3 + 2])); near.push(d);
    }
    assert.ok(Math.min(...near) > 0.65, `${id}/${n}: ${Math.min(...near)}`);
  }
});

test('the assignment: everybody a place of their own, shorter ways than any exchange of two would give', () => {
  const a = figurePoints('kreuz', 150).pos, b = figurePoints('steinbock', 150).pos, to = assign(a, b, 150), far = (i, j) => (a[i * 3] - b[j * 3]) ** 2 + (a[i * 3 + 1] - b[j * 3 + 1]) ** 2 + (a[i * 3 + 2] - b[j * 3 + 2]) ** 2;
  assert.equal(new Set(to).size, 150);
  for (let i = 0; i < 150; i++) for (let k = i + 1; k < 150; k++) assert.ok(far(i, to[i]) + far(k, to[k]) <= far(i, to[k]) + far(k, to[i]) + 1e-3);
});

test('the fleet: off the field, into the figure, through the wind and back; an empty group goes dark', () => {
  const n = 150, f = new Fleet(n, fieldPlaces(n)), F = figurePoints('kreuz', n), off = () => { let s = 0; for (let i = 0; i < n; i++) s += Math.hypot(f.pos[i * 3] - F.pos[f.to[i] * 3], f.pos[i * 3 + 1] - F.pos[f.to[i] * 3 + 1]); return s / n; };
  f.go('kreuz', 4, 1); for (let t = 0; t < 4; t += 0.05) f.step(0.05, { tremble: 0 });
  for (let t = 0; t < 14; t += 0.05) f.step(0.05, { tremble: 0 });
  assert.ok(off() < 0.6, `${off()}`);
  f.step(0.05, { wind: [0.8, 0.2], tremble: 0 }); assert.ok(off() > 4);
  f.packs[2] = 0; f.step(0.05); assert.equal(f.lit[2 * 4 + 3], 0); assert.ok(f.lit[3] > 0.2);
  f.land(false, 4); for (let t = 0; t < 5; t += 0.05) f.step(0.05); assert.ok(Math.abs(f.pos[1] - f.field[1]) < 0.01);
});

test('the evening\'s own programme: every figure in its turn, all down again before midnight', () => {
  const seen = []; let last = null;
  for (let m = PROGRAMME.from - 5; m < 1440; m += 0.25) { const p = onProgramme(m); if (p?.id && p.id !== last) seen.push(last = p.id); if (p?.landing) last = null; }
  assert.deepEqual(seen, PROGRAMME.figures);
  assert.ok(PROGRAMME.to < 1440 && onProgramme(PROGRAMME.to - 1).landing && !onProgramme(1439.9) && PROGRAMME.to - PROGRAMME.from >= 90);
  assert.ok(playing(20 * 60 + 5) === 1 && playing(21 * 60 + 5) === 1 && playing(22 * 60 + 5) === 1 && playing(19 * 60) === 0 && playing(PROGRAMME.from) === 0);
});

test('NETNODE and the K of Kraftwerk AI: readable with the phone\'s drones too, the K moves as its signal does', () => {
  for (const n of [150, 300]) {
    const K = figurePoints('kraftwerk', n), lit = new Set(), { lamp } = FIGURES.kraftwerk;
    for (let i = 0; i < n; i++) if (lamp(0, K.cell[i], n)[0] === 1) lit.add(K.cell[i]);
    assert.equal(lit.size, 82, `${n}: every lamp of the K`); assert.ok([...lit].every((c) => inK(c % 16, Math.floor(c / 16))));
    const edge = [...K.cell].filter((c) => onEdge(c % 16, Math.floor(c / 16)) >= 0); assert.equal(edge.length, 60);
    assert.ok(edge.some((c) => lamp(5, c, n)[0] > 0.8) && edge.some((c) => lamp(5, c, n)[0] < 0.1), 'the light runs round the edge');
    assert.ok(lamp(8.4, K.cell[0], n)[1], 'green at the end');
    // (between two letters a gap wider than between two drones of one)
    const N = figurePoints('netnode', n), box = N.names.slice(1).map((_, q) => { const xs = [...N.who].flatMap((w, i) => (w === q + 1 ? [N.pos[i * 3]] : [])); return [Math.min(...xs), Math.max(...xs)]; });
    assert.equal(box.length, 7); for (let i = 1; i < 7; i++) assert.ok(box[i][0] - box[i - 1][1] > 1.9, `${n}: ${i} ${box[i][0] - box[i - 1][1]}`);
  }
});

test('the figures come by themselves, every fourth bar one, none twice before all have been', () => {
  const g = run(calm(createShow(() => 0.4)), barTime(0) - 0.1); assert.equal(g.fig, null);
  run(g, barTime(0) + 0.1); assert.equal(g.fig, g.programme[0].id);
  run(g, barTime(SHOW.every) + 0.1); assert.equal(g.fig, g.programme[1].id);
  const ids = createShow(() => 0.7).programme.map((p) => p.id);
  assert.equal(ids.length, (SHOW.bars - SHOW.last) / SHOW.every); assert.equal(new Set(ids.slice(0, 12)).size, Math.min(12, ids.length));
  assert.ok(ids.every((id, i) => FIGURES[id] && id !== ids[i - 1]));
});

test('the wind bends the figure until somebody holds against it, the wide ones more', () => {
  const g = createShow(() => 0.4); g.gusts = [{ at: barTime(3), s: 8, x: 0.9, y: 0 }]; run(g, barTime(3) + 3);
  assert.ok(bend(g) > 0.4 && g.off.x > 0.7);
  const before = sharpness(g); run(g, g.t + 0.9, { x: -1, y: 0 }); assert.ok(sharpness(g) > before + 0.1, `${before} → ${sharpness(g)}`);
  g.off = { x: 0.6, y: 0 }; g.fig = 'kreuz'; const k = bend(g); g.fig = 'davos'; assert.ok(bend(g) > k);
});

test('the batteries: a group that blinks is saved by a tap, one left alone drops out, one tapped too early lands for nothing', () => {
  const g = run(calm(createShow(() => 0.4)), barTime(1)), weak = 3;
  assert.equal(exchange(g, 0), 'early'); assert.ok(!flies(g, 0)); run(g, g.t + SHOW.wasteS + 0.1); assert.ok(flies(g, 0));
  while (!calls(g, weak)) run(g, g.t + 0.1);
  const p = g.points; assert.equal(exchange(g), 'saved', 'E: the weakest'); assert.ok(g.points > p && g.packs[weak] === 1 && !calls(g, weak));
  assert.equal(exchange(g, weak), null, 'on its way');
  while (!g.lost) run(g, g.t + 0.1);
  const k = g.packs.findIndex((c) => c === 0), gap = sharpness(g); assert.ok(calls(g, k)); assert.equal(exchange(g, k), 'back'); run(g, g.t + SHOW.backS + 0.1); assert.ok(flies(g, k) && sharpness(g) > gap);
});

test('the finale and its flashes come by themselves', () => {
  const g = run(calm(createShow(() => 0.4)), ACCENTS[0] + 0.02);
  assert.ok(g.finale && g.fig === 'finale' && ACCENTS[0] > FINALE && g.flash > 0.8 && g.flashed === 1);
  run(g, END + 0.1); assert.ok(g.done && g.flashed === ACCENTS.length);
});

test('good players win gold, middling ones silver, weak ones bronze; only the wind, hammering the key and doing nothing win nothing', () => {
  const all = Object.fromEntries(Object.entries(BOTS).map(([k, b]) => [k, SEEDS.map((s) => play(b, s))])), points = (k) => all[k].map((r) => r.points);
  assert.ok(all.good.every((r) => r.done && r.points < 12000) && Math.min(...points('good')) > gold, `good ${points('good')}`);
  assert.ok(median(points('keys')) > gold, `with the keyboard ${points('keys')}`);
  assert.ok(median(points('middling')) > silver && Math.max(...points('middling')) < gold, `middling ${points('middling')}`);
  assert.ok(median(points('weak')) > bronze && Math.max(...points('weak')) < silver, `weak ${points('weak')}`);
  for (const k of ['windOnly', 'masher', 'idle']) assert.ok(Math.max(...points(k)) < bronze, `${k} ${points(k)}`);
});

test('the song is about a minute and a half long, the mission belongs to 1 August and starts after dark', () => {
  assert.ok(END > 85 && END < 105 && MISSIONS.includes(DRONES_MISSION));
  assert.ok(DRONES_MISSION.event === 'august' && DRONES_MISSION.season === 'summer' && DRONES_MISSION.minute >= 22 * 60 && DRONES_MISSION.minute < PROGRAMME.from);
});

test('the Promenade closed for the stalls: every bus finds its way round', () => {
  const graph = streetGraph(DAVOS_DATA.roads.map((r) => (/^(Promenade|Talstrasse)$/.test(r.name) ? { ...r, oneway: false } : r))), closed = layClosures(DAVOS_DATA.roads, august.closures('on'));
  let touched = 0;
  for (const v of VBD_DATA.variants) {
    const pts = [], cum = [0]; for (let i = 0; i < v.pts.length; i += 2) pts.push({ x: v.pts[i], z: v.pts[i + 1] }); for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    const way = detourOf({ ...v, pts, cum, len: cum.at(-1) }, closed, graph);
    if (way === null) continue;
    touched++; assert.ok(way && way.pts.length > 1 && way.stops.length >= v.stops.length - 2, `${v.ref}`);
  }
  assert.ok(touched > 0);
});
