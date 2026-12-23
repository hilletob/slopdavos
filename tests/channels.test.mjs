import test from 'node:test';
import assert from 'node:assert/strict';
import { CULVERT_IN, CULVERT_OUT, MOUTH, decodeChannels, encodeChannels, makeChannel, orient, subtractQuads } from '../js/channels.js';
import { gridHeight } from '../js/terrain-grid.js';
import { FOOTBRIDGES, TERRAIN, bankHeight, buildTerrainMeshes, deckHeight, groundHeight, streamAt, streamTerrain, surfaceHeight } from '../js/terrain.js';
import { openStretches } from '../js/streams.js';
import { STREAMS } from '../js/streams-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';

const list = TERRAIN.channels.list, river = list.reduce((a, c) => (c.n > a.n ? c : a)); // (the Flüelabach on into the Landwasser)
const median = (a) => a.slice().sort((p, q) => p - q)[a.length >> 1];

test('a channel survives the file: positions to millimetres, heights to centimetres, offsets to decimetres', () => {
  const c = makeChannel(40, 2, MOUTH);
  const widths = { rl: 6.1, kl: 3.4, fl: 2.5, fr: 2.2, kr: 3.1, rr: 7.7, depth: 0.45, hl: 1, hr: 0.9 };
  for (const [f, v] of Object.entries(widths)) c[f].fill(v);
  for (let i = 0; i < 40; i++) { c.x[i] = -9000 + i * 4.9; c.z[i] = 11000 + Math.sin(i / 5) * 9; c.bed[i] = -420 - i * 0.137; c.marks[i] = i & 7; }
  const bytes = encodeChannels([orient(c)]), [d] = decodeChannels(new DataView(bytes.buffer), 0);
  assert.equal(d.n, 40); assert.equal(d.flags, MOUTH);
  for (let i = 0; i < 40; i++) {
    assert.ok(Math.hypot(d.x[i] - c.x[i], d.z[i] - c.z[i]) < 0.003 && Math.abs(d.bed[i] - c.bed[i]) < 0.011, `${i}`);
    assert.ok(Math.abs(d.rr[i] - 7.7) < 0.051 && d.marks[i] === (i & 7));
  }
  assert.equal(decodeChannels(new DataView(new ArrayBuffer(4)), 0), null);
});

test('the Landwasser lies in its bed: water level across, falling downstream, well under its banks', () => {
  const depth = [];
  for (let i = 1; i < river.n; i++) assert.ok(river.bed[i] <= river.bed[i - 1] + 0.011, `the bed rises at section ${i}`);
  for (let i = 0; i < river.n; i += 10) {
    const x = river.x[i], z = river.z[i], w = river.bed[i] + river.depth[i], s = streamAt(x + 1e-3, z);
    if (!s || river.z[i] > 4300 || river.x[i] > 1080) continue; // (Davos Dorf to Frauenkirch)
    assert.ok(s.wet && Math.abs(groundHeight(x, z) - river.bed[i]) < 0.35, `the bed at ${x.toFixed(0)}, ${z.toFixed(0)}`);
    const bank = Math.min(bankHeight(x - river.nx[i] * (river.rl[i] + 0.5), z - river.nz[i] * (river.rl[i] + 0.5)), bankHeight(x + river.nx[i] * (river.rr[i] + 0.5), z + river.nz[i] * (river.rr[i] + 0.5)));
    depth.push(bank - w);
  }
  assert.ok(depth.length > 100 && median(depth) > 1 && median(depth) < 2.2, `the lower bank ${median(depth).toFixed(2)} m over the water`);
  assert.ok(depth.filter((d) => d < 0.1).length <= depth.length * 0.02, 'no bank under the water');
});

test('the side streams have theirs, and come out at the river\'s own level', () => {
  assert.ok(list.length >= 25, `${list.length} channels`);
  const mouths = list.filter((c) => c.flags & MOUTH);
  assert.ok(mouths.length >= 8);
  for (const c of mouths) {
    const e = c.n - 1, at = TERRAIN.channels.list.find((o) => o !== c && o.n > 0 && [...o.x].some((x, i) => Math.hypot(x - c.x[e], o.z[i] - c.z[e]) < 20));
    assert.ok(at, `the mouth at ${c.x[e].toFixed(0)}, ${c.z[e].toFixed(0)}`);
    const i = [...at.x].reduce((b, x, k) => (Math.hypot(x - c.x[e], at.z[k] - c.z[e]) < Math.hypot(at.x[b] - c.x[e], at.z[b] - c.z[e]) ? k : b), 0);
    assert.ok(Math.abs(c.bed[e] - at.bed[i]) < 1.2, `its bed ${c.bed[e].toFixed(2)} on the river's ${at.bed[i].toFixed(2)}`);
  }
  assert.ok(list.some((c) => c.flags & CULVERT_OUT) && list.some((c) => c.flags & CULVERT_IN), 'the torrents go under the streets');
});

test('the bridges keep their decks over the river, and one can stand under them', () => {
  let over = 0;
  for (const r of DAVOS_DATA.roads) if (r.bridge && !r.tunnel && r.ys) for (let i = 0; i + 1 < r.ys.length; i++) for (let t = 0.1; t < 1; t += 0.2) {
    const x = r.pts[i * 2] + (r.pts[i * 2 + 2] - r.pts[i * 2]) * t, z = r.pts[i * 2 + 1] + (r.pts[i * 2 + 3] - r.pts[i * 2 + 1]) * t, s = streamAt(x, z);
    if (!s || !s.wet || s.c !== river) continue;
    over++;
    const d = deckHeight(x, z);
    assert.ok(d > s.water, `${r.id} ${r.name}: the deck over the water`);
    if (d - groundHeight(x, z) > 2.2) assert.ok(surfaceHeight(x, z, groundHeight(x, z)) < d - 1, `${r.id}: wading under it`);
  }
  assert.ok(over > 60, `${over} points of decks over the river`);
  for (const b of FOOTBRIDGES) assert.ok(Math.abs(surfaceHeight((b.ax + b.bx) / 2, (b.az + b.bz) / 2) - (b.ya + b.yb) / 2) < 0.05, 'a footbridge carries');
});

test('what is cut out of a polygon is what the quads cover', () => {
  const area = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; s += p[i][0] * q[1] - q[0] * p[i][1]; } return Math.abs(s / 2); };
  const square = [[0, 0, 5], [8, 0, 5], [8, 8, 5], [0, 8, 5]], sum = (l) => l.reduce((s, p) => s + area(p), 0);
  assert.ok(Math.abs(sum(subtractQuads([square], [[[2, -1], [2, 9], [5, 9], [5, -1]]])) - 40) < 1e-6);
  assert.ok(Math.abs(sum(subtractQuads([square], [[[2, -1], [2, 4], [5, 4], [5, -1]], [[2, 4], [2, 9], [5, 9], [5, 4]]])) - 40) < 1e-6, 'two quads side by side leave no sliver');
  assert.equal(sum(subtractQuads([square], [[[20, 0], [20, 5], [25, 5], [25, 0]]])), 64);
});

test('the drawn ground has no hole and no second layer along the river, and is where one walks', () => {
  const meshes = buildTerrainMeshes({}, {}), D = 4, W = 24, N = W * 2 * D;
  for (const i of [river.n >> 1, Math.floor(river.n * 0.36), Math.floor(river.n * 0.44)]) {
    const cx = river.x[i], cz = river.z[i], count = new Uint8Array(N * N), y = new Float32Array(N * N);
    streamTerrain({ x: cx, z: cz }, { all: true });
    for (const m of meshes) {
      const g = m.geometry, l = g.userData.lodLevels[0], b = g.boundingBox;
      if (m.userData.block || l.step !== 1 || b.min.x > cx + W || b.max.x < cx - W || b.min.z > cz + W || b.max.z < cz - W) continue;
      const p = g.attributes.position.array, I = g.index.array;
      for (let t = l.start; t < l.start + l.count; t += 3) {
        const [a, q, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], den = (p[q + 2] - p[c + 2]) * (p[a] - p[c]) + (p[c] - p[q]) * (p[a + 2] - p[c + 2]);
        const x0 = Math.min(p[a], p[q], p[c]), x1 = Math.max(p[a], p[q], p[c]), z0 = Math.min(p[a + 2], p[q + 2], p[c + 2]), z1 = Math.max(p[a + 2], p[q + 2], p[c + 2]);
        if (Math.abs(den) < 1e-9 || x1 < cx - W || x0 > cx + W || z1 < cz - W || z0 > cz + W) continue;
        for (let gx = Math.max(0, Math.ceil((x0 - cx + W) * D - 0.5)); gx < Math.min(N, (x1 - cx + W) * D); gx++) for (let gz = Math.max(0, Math.ceil((z0 - cz + W) * D - 0.5)); gz < Math.min(N, (z1 - cz + W) * D); gz++) {
          const x = cx - W + (gx + 0.5) / D, z = cz - W + (gz + 0.5) / D;
          const u = ((p[q + 2] - p[c + 2]) * (x - p[c]) + (p[c] - p[q]) * (z - p[c + 2])) / den, v = ((p[c + 2] - p[a + 2]) * (x - p[c]) + (p[a] - p[c]) * (z - p[c + 2])) / den;
          if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
          const k = gz * N + gx, edge = u < 1e-3 || v < 1e-3 || u + v > 1 - 1e-3;
          if (!edge) count[k]++; else if (!count[k]) count[k] = 100; // (on an edge: covered, by either side)
          y[k] = u * p[a + 1] + v * p[q + 1] + (1 - u - v) * p[c + 1];
        }
      }
    }
    let holes = 0, twice = 0, off = 0;
    for (let k = 0; k < count.length; k++) {
      if (!count[k]) holes++; else if (count[k] % 100 > 1) twice++;
      if (Math.abs(y[k] - gridHeight(TERRAIN, cx - W + ((k % N) + 0.5) / D, cz - W + (Math.floor(k / N) + 0.5) / D)) > 0.15) off++;
    }
    assert.ok(holes <= 2 && twice <= 2, `${holes} holes, ${twice} points covered twice at section ${i}`);
    assert.ok(off < count.length * 0.03, `${off} of ${count.length} points off the height one walks on`);
  }
});

test('a creek is drawn only where it has no channel', () => {
  const dischma = STREAMS.streams.filter((s) => s.name === 'Dischmabach');
  assert.ok(dischma.flatMap(openStretches).reduce((n, l) => n + l.length, 0) < 40, 'the Dischmabach lies in its channel');
  const creek = STREAMS.streams.find((s) => !s.name && s.pts.length > 20);
  assert.ok(openStretches(creek).length >= 1);
});
