import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { BERGBAHNEN } from '../js/bergbahnen-data.js';
import { CHAIR_STYLES, SEAT, TBAR_REST, chairKit, chairStyle, chairWidth, riderKit, tbarKit } from '../js/lift-chairs.js';
import { CABINS, cabinId, cabinKit } from '../js/lift-cabins.js';
import { PYLONS, pylonKit, pylonType, trainKit } from '../js/lift-pylons.js';
import { STATIONS, STATION_H, chairStation, stationStyle } from '../js/lift-stations.js';
import { LETTERS, PART, numberAndTilt } from '../js/lift-parts.js';
import { carKit } from '../js/funicular-cars.js';
import { jakobshornValley } from '../js/jakobshornbahn.js';

// The lifts after the photographs (js/lift-*.js): sizes, triangle budgets, sound geometry, and the chairs' run through the
// stations (js/lift-lines.js)

const lift = (name) => BERGBAHNEN.ropeways.find((r) => r.name === name);
function box(k) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < k.pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], k.pos[i]); hi[i % 3] = Math.max(hi[i % 3], k.pos[i]); }
  return { lo, hi };
}
function sound(k, name) {
  assert.ok(k.pos.every(Number.isFinite) && k.nor.every(Number.isFinite) && k.uv.every(Number.isFinite), `${name}: a vertex not finite`);
  for (let i = 0; i < k.nor.length; i += 3) assert.ok(Math.abs(Math.hypot(k.nor[i], k.nor[i + 1], k.nor[i + 2]) - 1) < 0.02, `${name}: a normal not a unit`);
  assert.ok(k.index.every((i) => i < k.count), `${name}: an index out of range`);
}
// every triangle faces the way its corners' normals do
function outward(k, name) {
  let bad = 0;
  for (let t = 0; t < k.index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((q) => k.pos.slice(k.index[t + q] * 3, k.index[t + q] * 3 + 3)), n = k.nor.slice(k.index[t] * 3, k.index[t] * 3 + 3);
    const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), x = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    if (x[0] * n[0] + x[1] * n[1] + x[2] * n[2] < -1e-6) bad++;
  }
  assert.ok(bad <= k.triangles * 0.005, `${name}: ${bad} of ${k.triangles} triangles inside out`);
}

test('the chairs: each lift its own, at real sizes, near and far within the budget', () => {
  for (const [name, style] of [['Clavadeler Bubble', 'bubble6'], ['Parsenn Rapid', 'rapid6'], ['Totalp', 'totalp4'], ['Jatz Quattro', 'red4'], ['Bräma Jet', 'braema4'], ['Schatzalp-Strelaberg', 'schatz2'], ['Carjöl - Carjöler Rank', 'carjoel2']]) assert.equal(chairStyle(lift(name)), style);
  for (const [id, s] of Object.entries(CHAIR_STYLES)) {
    const near = chairKit(id), far = chairKit(id, false), b = box(near);
    assert.ok(near.triangles <= 1260 && far.triangles <= 60, `${id}: ${near.triangles} / ${far.triangles}`);
    assert.ok(b.hi[0] - b.lo[0] < chairWidth(s.seats) + 0.25 && b.lo[1] > -4.1, id);
    sound(near, id); sound(far, id); outward(near, id);
  }
  for (const r of BERGBAHNEN.ropeways.filter((q) => q.kind === 'chair_lift')) {
    const g = PYLONS[pylonType(r)].gauge; // (the chairs pass each other and the masts)
    assert.ok(g / 2 - chairWidth(CHAIR_STYLES[chairStyle(r)].seats) / 2 > 0.6, `${r.name}: ${g} m between its ropes`);
  }
  assert.ok(STATION_H + SEAT.y > 0.45 && STATION_H + SEAT.y < 0.75, 'the seats at sitting height in the stations');
  sound(riderKit(), 'rider'); sound(tbarKit(), 'T-bar'); outward(riderKit(), 'rider'); outward(tbarKit(), 'T-bar');
  assert.ok(Math.abs(box(tbarKit()).lo[1] + TBAR_REST) < 0.1, 'the T hangs TBAR_REST under the rope');
});

test('the cabins and the pylons', () => {
  assert.equal(cabinId(lift('Rinerhornbahn')), 'rinerhorn');
  assert.equal(cabinId(lift('Schiferbahn 2')), 'schifer');
  assert.equal(cabinId(lift('Jakobshornbahn Sektion 1')), 'jakob1');
  assert.equal(cabinId(lift('Pischabahn')), 'pischa');
  for (const id of Object.keys(CABINS)) {
    const near = cabinKit(id), far = cabinKit(id, false);
    assert.ok(near.triangles <= (CABINS[id].kind === 'jakob' ? 1650 : 1400) && far.triangles <= 60, `${id}: ${near.triangles} / ${far.triangles}`);
    sound(near, id); sound(far, id); outward(near, id);
  }
  for (const [id, p] of Object.entries(PYLONS)) {
    const near = pylonKit(id), far = pylonKit(id, false), rollers = p.mast === 'tower' ? 0 : 4 * trainKit('support', p.gauge < 3).triangles;
    assert.ok(near.triangles + rollers <= 1500 && far.triangles <= 60, `${id}: ${near.triangles} + ${rollers} / ${far.triangles}`);
    assert.ok(box(near).lo[1] < -p.h - 0.5, `${id}: its foot in the ground`);
    sound(near, id); sound(far, id); outward(near, id);
  }
});

test('what runs on the rope tilts with it, the hanger under it does not', () => {
  const parts = (k, part) => { const y = []; for (let i = 0; i < k.count; i++) if (k.look[i * 4 + 3] === part) y.push(k.pos[i * 3 + 1]); return y; };
  for (const [id, k] of [...Object.keys(CABINS).map((c) => [c, cabinKit(c)]), ...Object.keys(CHAIR_STYLES).map((c) => [c, chairKit(c)])]) {
    const grip = parts(k, PART.GRIP), hung = parts(k, PART.BODY);
    assert.ok(grip.length > 50 && Math.min(...grip) > -0.5 && Math.max(...grip) < 0.7, `${id}: the grip on the rope`);
    assert.ok(Math.min(...hung) < -3, `${id}: the rest hangs`);
  }
  for (const [n, a] of [[1, 0], [4, 0.7], [97, -0.9], [312, 1.3]]) {
    const w = Math.fround(numberAndTilt(n, a));
    assert.equal(Math.floor(w + 0.01), n); assert.ok(Math.abs((w - Math.floor(w) - 0.5) * 4 - a) < 0.001);
  }
});

test('the stations: the far shape hidden in the near one, their names on the canvas', () => {
  for (const r of BERGBAHNEN.ropeways.filter((q) => q.kind === 'chair_lift')) {
    const id = stationStyle(r), G = PYLONS[pylonType(r)].gauge, o = { G, L: 12, seats: r.occupancy || 2 };
    const near = chairStation(id, o), far = chairStation(id, { ...o, near: false }), n = box(near), f = box(far);
    assert.ok(near.triangles <= 12000 && far.triangles <= 400, `${id}: ${near.triangles} / ${far.triangles}`);
    for (let c = 0; c < 3; c++) assert.ok(f.lo[c] >= n.lo[c] - 0.01 && f.hi[c] <= n.hi[c] + 0.01, `${id}: the far shape sticks out along ${'xyz'[c]}`);
    if (STATIONS[id].name) assert.ok(LETTERS[STATIONS[id].name], id);
    sound(near, id); sound(far, id);
  }
  // (no two rows of the canvas over each other)
  const cells = Object.entries(LETTERS).map(([k, l]) => [k, ...l.at]);
  for (const [k, x, y, w, h] of cells) {
    assert.ok(x >= 0 && y >= 0 && x + w <= 1024 && y + h <= 1024, k);
    for (const [q, X, Y, W, H] of cells) assert.ok(q === k || x + w <= X || X + W <= x || y + h <= Y || Y + H <= y, `${k} over ${q}`);
  }
});

test('the chairs\' loop: closed, slow in the stations, never backwards', async () => {
  // (makeLoop and ropeLine out of js/lift-lines.js, the rest of it needs the browser)
  const src = readFileSync(new URL('../js/lift-lines.js', import.meta.url), 'utf8'), cut = (from, to) => src.slice(src.indexOf(from), src.indexOf(to));
  const track = readFileSync(new URL('../js/lift-track.js', import.meta.url), 'utf8');
  const code = `const PHONE = false;${track.slice(track.indexOf('export function polyline'), track.indexOf('// A shuttle')).replaceAll('export ', '')}${cut('function ropeLine', '// The circulating lifts')};return { ropeLine, makeLoop };`;
  const { ropeLine, makeLoop } = new Function(code)();
  const nodes = [{ x: 0, y: 4, z: 0 }, { x: 0, y: 4, z: 14, kind: 'mouth' }, { x: 0, y: 40, z: 200 }, { x: 0, y: 60, z: 400, kind: 'mouth' }, { x: 0, y: 60, z: 414 }];
  const right = ropeLine(nodes, 3, 0.02), left = ropeLine(nodes, -3, 0.02), loop = makeLoop(right, left, nodes, 6, 5, 1, 14);
  assert.equal(right.pts[0].y, 4);
  let last = loop.place(loop.warp(0), {}), first = { ...last }, slow = Infinity, fast = 0;
  const dt = 0.05;
  for (let t = dt * 5; t < loop.len; t += dt * 5) {
    const p = loop.place(loop.warp(t), {}), v = Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z) / dt;
    assert.ok(v < 5.6, `a jump: ${v.toFixed(1)} m/s at ${t.toFixed(0)}`);
    assert.ok(Math.abs(Math.hypot(p.dx, p.dy, p.dz) - 1) < 0.02);
    slow = Math.min(slow, v); fast = Math.max(fast, v);
    last = { ...p };
  }
  assert.ok(slow > 0.9 && slow < 1.1 && fast > 4.9, `${slow} to ${fast} m/s`);
  assert.ok(Math.hypot(last.x - first.x, last.y - first.y, last.z - first.z) < 0.3, 'the loop closes');
});

test('the funiculars\' cars: real sizes, within the budget, the steps inside level on the grade', () => {
  for (const [id, length, width, opt] of [['parsennLower', 12.5, 2.7, {}], ['parsennUpper', 19, 2.45, {}], ['schatzalp', 10.5, 2.4, {}]]) {
    const near = carKit(id, true, opt), far = carKit(id, false, opt), n = box(near);
    assert.ok(near.triangles <= 8000 && far.triangles <= 300, `${id}: ${near.triangles} / ${far.triangles}`);
    assert.ok(Math.abs(n.hi[0] - n.lo[0] - width) < 0.25, `${id}: ${(n.hi[0] - n.lo[0]).toFixed(2)} m wide`);
    assert.ok(n.hi[2] - n.lo[2] < length + 1.2 && n.hi[2] - n.lo[2] > length - 0.3, `${id}: ${(n.hi[2] - n.lo[2]).toFixed(2)} m long`);
    assert.ok(n.lo[1] >= 0 && n.hi[1] < 3.9, id);
    sound(near, id); sound(far, id); outward(near, id);
  }
  // (sheared by the grade the treads are level: along a tread y + grade * z stays the same)
  const grade = 0.3, k = carKit('parsennLower', true, { grade }), treads = [];
  for (let i = 0; i < k.index.length; i += 6) {
    const P = [0, 1, 2].map((q) => k.pos.slice(k.index[i + q] * 3, k.index[i + q] * 3 + 3)), y = P.map((p) => p[1] + grade * p[2]);
    if (Math.abs(P[0][0]) > 1 && Math.max(...y) - Math.min(...y) < 1e-6 && Math.abs(P[0][2] - P[2][2]) > 0.5) treads.push(y[0]);
  }
  assert.ok(treads.length >= 4, `${treads.length} level treads`);
});

test('the Jakobshornbahn\'s valley station: within the budget, the cabins clear of its frame', () => {
  const t = { lift: 'Jakobshornbahn Sektion 1', valley: true }, near = jakobshornValley(t, { H: 11, R: 5, ground: () => 0, near: true }), far = jakobshornValley(t, { H: 11, R: 5, ground: () => 0, near: false });
  assert.ok(near.triangles <= 12000 && far.triangles <= 400, `${near.triangles} / ${far.triangles}`);
  sound(near, 'station'); sound(far, 'station');
  const c = CABINS.jakob1; // (the frame's opening: 13.3 m wide between its reveals)
  assert.ok(5 + c.w / 2 < 6.7 + 0.05, 'a cabin through the frame');
});

test('the gates and their mat stand on the slope behind a station, not in the air over it', () => {
  const ground = (x, z) => Math.min(0, 0.3 * (z + 4)), k = chairStation('totalp', { G: 5, L: 12, ground }); // (falling away behind the boarding line)
  const P = []; // (the rubber's faces that look up: the mat)
  for (let i = 0; i < k.pos.length; i += 3) if (k.nor[i + 1] > 0.9 && k.pos[i + 2] < -3.5 && Math.abs(k.pos[i]) < 4.6 && k.pos[i + 1] - ground(k.pos[i], k.pos[i + 2]) < 0.3) P.push(k.pos[i + 2]);
  assert.ok(P.some((z) => z < -7), 'the mat follows the ground out to the gates');
});
