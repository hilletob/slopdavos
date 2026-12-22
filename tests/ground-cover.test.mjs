import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, existsSync } from 'node:fs';
import { boxMean, fillPolygon, distanceTo, dropSmall, readCover } from '../tools/ground-cover.mjs';
import { GROUND_KIND_INDEX } from '../js/ground-kind-names.js';
import { coversShown } from '../js/ortho-levels.js';

test('the box mean keeps an even field and the sum of a spot', () => {
  const even = boxMean(new Float32Array(20 * 12).fill(3), 20, 12, 2);
  for (const v of even) assert.ok(Math.abs(v - 3) < 1e-5);
  const spot = new Float32Array(400); spot[10 * 20 + 10] = 25;
  const out = boxMean(spot, 20, 20, 2);
  assert.ok(Math.abs(out[8 * 20 + 12] - 1) < 1e-5 && Math.abs(out[7 * 20 + 10]) < 1e-5);
});

test('polygons, distances and small patches', () => {
  const W = 40, H = 30, mask = new Uint8Array(W * H);
  fillPolygon(mask, W, H, [10, 10, 20, 10, 20, 20, 10, 20]);
  assert.equal(mask.reduce((a, b) => a + b), 100);
  assert.ok(Math.abs(distanceTo(mask, W, H)[15 * W + 25] - 6) < 1e-6);
  mask[2 * W + 30] = 1; // (a speck) and a hole of one pixel
  mask[15 * W + 15] = 0;
  dropSmall(mask, W, H, 20, 20);
  assert.equal(mask[2 * W + 30], 0);
  assert.equal(mask[15 * W + 15], 1);
  assert.equal(mask.reduce((a, b) => a + b), 100);
});

// A made-up photograph, 80 × 60 m at 0.5 m: a lawn, a grey yard on its right half, a house on the border, its shadow
// over lawn and yard, a red car on the yard
function scene() {
  const W = 160, H = 120, rgb = new Uint8Array(W * H * 3);
  const house = [70, 40, 90, 40, 90, 60, 70, 60];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let c = x < 80 ? [96, 132, 70] : [150, 149, 146];
    if (x > 110 && x < 119 && y > 80 && y < 85) c = [190, 40, 35];
    if (x > 60 && x < 100 && y >= 60 && y < 78) c = c.map((v, i) => v * [0.3, 0.32, 0.36][i]);
    rgb.set(c.map(Math.round), (y * W + x) * 3);
  }
  return { rgb, W, H, res: 0.5, buildings: [house], tintStep: 4 };
}

test('the cover of a made-up yard: the shadow, the car and the house leave no trace', () => {
  const s = scene(), { hard, detail, tint, tw, th } = readCover(s), at = (f, x, y) => f[y * s.W + x];
  assert.ok(at(hard, 20, 20) < 0.05 && at(hard, 140, 20) > 0.95, 'lawn and yard');
  assert.ok(at(hard, 114, 82) > 0.95, 'under the car');
  assert.ok(at(hard, 64, 68) < 0.3, 'the lawn in the shadow');
  assert.ok(at(hard, 96, 68) > 0.7, 'the yard in the shadow');
  // the border straight, where it is in the photo (± 1 m)
  for (let y = 5; y < 115; y += 10) if (y < 35 || y > 80) { let x = 0; while (at(hard, x, y) < 0.5) x++; assert.ok(Math.abs(x - 80) <= 2, `border at ${x} (row ${y})`); }
  assert.ok(Math.abs(at(detail, 20, 20) - 0.5) < 0.05, 'lawn');
  // the lawn's colour everywhere the sunlit lawn's, no darker in the shade
  const g = (x, y) => tint[(Math.floor(y / 4) * tw + Math.floor(x / 4)) * 3 + 1];
  assert.equal(tw, 40); assert.equal(th, 30);
  assert.ok(Math.abs(g(64, 68) / g(20, 20) - 1) < 0.1, `${g(64, 68)} vs ${g(20, 20)}`);
});

test('a yard no sealed way comes near is gravel at the house and meadow beyond; beside a street it stays paved', () => {
  const s = scene(), { W } = s, at = (f, x, y) => f[y * W + x], street = { pts: [150, 0, 150, 120], half: 4 };
  const town = readCover({ ...s, sealed: [street], streets: [street] }), farm = readCover({ ...s, sealed: [] });
  assert.ok(at(town.hard, 100, 50) > 0.9 && at(town.hard, 130, 50) > 0.9, 'by the street');
  assert.ok(at(farm.hard, 100, 50) < 0.1 && at(farm.hard, 130, 20) < 0.1, 'nothing paved at the farm');
  assert.ok(at(farm.detail, 97, 50) > 0.8, 'gravel at the wall');
  assert.ok(at(farm.detail, 140, 20) < 0.7, 'meadow in the open');
});

test('no paving on steep ground, round a high bridge, or where it touches nothing; a track\'s shoulder is gravel', () => {
  const W = 200, H = 160, rgb = new Uint8Array(W * H * 3), paint = (x0, y0, x1, y1, c) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) rgb.set(c, (y * W + x) * 3); };
  const grey = [150, 149, 146];
  paint(0, 0, W, H, [96, 132, 70]);
  paint(20, 20, 60, 50, grey); // a yard by a house
  paint(100, 20, 130, 40, grey); // a patch by nothing (a rock), near enough to the house to count as the town
  paint(0, 107, W, 125, grey); // a railway with its shoulders, 9 m wide
  const job = { rgb, W, H, res: 0.5, tintStep: 4, buildings: [[62, 20, 80, 20, 80, 40, 62, 40]], rails: [{ pts: [0, 116, W, 116], half: 3.2 }] };
  const at = (c, x, y) => [c.hard[y * W + x], c.detail[y * W + x]];
  const c = readCover(job);
  assert.ok(at(c, 40, 35)[0] > 0.9, 'the yard stays');
  assert.ok(at(c, 115, 30)[0] < 0.1, 'the loose patch goes');
  assert.ok(at(c, 100, 120)[0] < 0.1 && at(c, 100, 120)[1] > 0.8, `gravel beside the track: ${at(c, 100, 120)}`);
  assert.ok(at(readCover({ ...job, steep: new Uint8Array(W * H).fill(2) }), 40, 35)[0] < 0.1, 'steep ground');
  assert.ok(at(readCover({ ...job, bridges: [{ pts: [0, 5, W, 5], half: 4, reach: 100 }] }), 40, 35)[0] < 0.1, 'below a viaduct');
  assert.ok(at(readCover({ ...job, steep: new Uint8Array(W * H).fill(2), lots: [[20, 20, 60, 20, 60, 50, 20, 50]] }), 40, 35)[0] > 0.9, 'a mapped car park stays');
});

test('towards the outer edge the ground is the photo\'s own colour', () => {
  const s = scene(), { tint, hard } = readCover({ ...s, fade: new Float32Array(s.W * s.H) });
  const t = (Math.floor(68 / 4) * 40 + 16) * 3;
  assert.ok(tint[t + 1] < 0.05, 'the shadow stays');
  assert.ok(hard[20 * s.W + 140] < 0.05, 'no paving laid where the photo goes on');
});

test('the ground cover pictures: one per listed tile, the towns covered without a hole, the phone\'s four together', () => {
  const dir = new URL('../data/ground-classes/', import.meta.url), index = JSON.parse(readFileSync(new URL('index.json', dir), 'utf8'));
  assert.equal(index.tint, 1);
  const photos = JSON.parse(readFileSync(new URL('../data/swissimage/index.json', import.meta.url), 'utf8'));
  const byKey = new Map(photos.tiles.map((t) => [`${t.i0}/${t.j0}`, t])), have = new Set();
  for (const t of index.tiles) {
    assert.ok(existsSync(new URL(t.f, dir)), t.f);
    assert.ok([0.5, 1].includes(t.res), t.f);
    const p = byKey.get(`${t.i0}/${t.j0}`); // (laid over the photograph's very rectangle: js/swissimage.js coverOf)
    assert.ok(p && p.x0 === t.x0 && p.z0 === t.z0 && p.x1 === t.x1 && p.z1 === t.z1, t.f);
    have.add(`${t.i0}/${t.j0}`);
  }
  const M = photos.margin, keyAt = (x, z) => { const t = photos.tiles.find((q) => x >= q.x0 + M && x < q.x1 - M && z >= q.z0 + M && z < q.z1 - M); return `${t.i0}/${t.j0}`; };
  const places = { Platz: [-655, 440], Dorf: [850, -1560], Wolfgang: [1740, -3620], Laret: [2250, -3450], Frauenkirch: [-2230, 3330], Glaris: [-3800, 6060], Monstein: [-4180, 9430], Wiesen: [-8520, 10480], Clavadel: [-1000, 3140] };
  for (const [name, [x, z]] of Object.entries(places)) assert.ok(have.has(keyAt(x, z)), name);
});

test('the phone\'s ground cover: the chunk underfoot, its neighbours near an edge, three at most, with hysteresis', () => {
  const q = { coverReach: 40, coverReachFar: 140, coverMost: 3 }, names = (list) => [...coversShown(list, q)].map((c) => c.n).sort().join('');
  assert.equal(names([{ n: 'a', edge: 0, on: false }, { n: 'b', edge: 100, on: false }]), 'a');
  assert.equal(names([{ n: 'a', edge: 0, on: false }, { n: 'b', edge: 100, on: true }]), 'ab');
  assert.equal(names([{ n: 'a', edge: 0, on: true }, { n: 'b', edge: 10, on: true }, { n: 'c', edge: 12, on: true }, { n: 'd', edge: 16, on: true }]), 'abc');
});

test('the kinds\' numbers are unique', () => {
  assert.equal(new Set(Object.values(GROUND_KIND_INDEX)).size, Object.keys(GROUND_KIND_INDEX).length);
});
