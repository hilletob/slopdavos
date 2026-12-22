import assert from 'node:assert/strict';
import test from 'node:test';
import { parseTerrain, gridHeight, gridNormal, clearFine, fineIn, fineSlot, subdivideTriangles, cutToGrid } from '../js/terrain-grid.js';

// A terrain file as tools/build-davos-terrain.mjs writes it: 6 x 5 nodes, 8 m cells, a step of 6 m between two rows,
// and the fine level ('FIN1', R = 2) in two neighbouring cells, their shared edge's middle vertex with one residual
const cols = 6, rows = 5, cell = 8, scale = 0.1, R = 2, V = R + 1;
const node = (i, j) => (j >= 2 ? 6 : 0) + i * 0.3;
const fineCells = [1 * cols + 2, 1 * cols + 3];
const residual = (I, J) => { // (global fine coordinates; zero on the corners and on the fine region's border)
  if (I % R === 0 && J % R === 0) return 0;
  if (I <= 4 || I >= 8 || J <= 2 || J >= 4) return 0;
  return -1.5 - (I - 4) * 0.1;
};
function file() {
  const header = Buffer.alloc(24);
  header.write('ZTR1', 0, 'ascii'); header.writeUInt16LE(cols, 4); header.writeUInt16LE(rows, 6);
  header.writeFloatLE(cell, 8); header.writeFloatLE(-20, 12); header.writeFloatLE(10, 16); header.writeFloatLE(scale, 20);
  const h = new Int16Array(cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) h[j * cols + i] = Math.round((node(i, j) - 1558) / scale);
  const head = Buffer.alloc(10);
  head.write('FIN1', 0, 'ascii'); head.writeUInt16LE(R, 4); head.writeUInt32LE(fineCells.length, 6);
  const res = new Int16Array(fineCells.length * V * V);
  fineCells.forEach((k, c) => {
    const i = k % cols, j = (k - i) / cols;
    for (let b = 0; b <= R; b++) for (let a = 0; a <= R; a++) res[c * V * V + b * V + a] = Math.round(residual(i * R + a, j * R + b) * 100);
  });
  const b = Buffer.concat([header, Buffer.from(h.buffer), head, Buffer.from(Uint32Array.from(fineCells).buffer), Buffer.from(res.buffer)]);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
}

test('the fine level is read with the grid and only its cells carry it', () => {
  const g = parseTerrain(file());
  assert.equal(g.fine.R, 2);
  assert.equal(g.fine.slot.size, 2);
  assert.ok(fineSlot(g, fineCells[0]) >= 0 && fineSlot(g, 0) === -1);
  assert.ok(fineIn(g, -20 + 2 * cell + 1, -20 + 2 * cell + 2, 10 + cell + 1, 10 + cell + 2));
  assert.ok(!fineIn(g, -19, -18, 11, 12));
});

test('the surface passes through the fine vertices, its corners stay the nodes, a plain cell is untouched', () => {
  const g = parseTerrain(file()), plain = { ...g, fine: null };
  for (let J = 0; J <= (rows - 1) * R; J++) for (let I = 0; I <= (cols - 1) * R; I++) {
    const x = -20 + (I * cell) / R, z = 10 + (J * cell) / R;
    const k = Math.min(rows - 2, Math.floor(J / R)) * cols + Math.min(cols - 2, Math.floor(I / R));
    const inFine = fineCells.includes(k) || fineCells.some((c) => Math.abs((c % cols) * R - I) <= R && Math.abs(Math.floor(c / cols) * R - J) <= R);
    const want = gridHeight(plain, x, z) + (inFine ? residual(I, J) : 0);
    assert.ok(Math.abs(gridHeight(g, x, z) - want) < 0.006, `vertex ${I}, ${J}: ${gridHeight(g, x, z)} against ${want}`);
  }
  // (a plain cell's points are the 8 m surface's)
  assert.equal(gridHeight(g, -17.3, 12.2), gridHeight(plain, -17.3, 12.2));
});

test('no crack: along the edge two fine cells share, and along a fine cell\'s edge to a plain one, both sides agree', () => {
  const g = parseTerrain(file()), e = 1e-7;
  const shared = -20 + 3 * cell; // (x of the edge between the two fine cells)
  for (let z = 10 + cell; z <= 10 + 2 * cell; z += 0.37) assert.ok(Math.abs(gridHeight(g, shared - e, z) - gridHeight(g, shared + e, z)) < 1e-4);
  const border = 10 + cell; // (z of the fine cells' edge to the plain row before them)
  for (let x = -20 + 2 * cell; x <= -20 + 4 * cell; x += 0.41) assert.ok(Math.abs(gridHeight(g, x, border - e) - gridHeight(g, x, border + e)) < 1e-4);
});

test('the normal follows the fine surface', () => {
  const g = parseTerrain(file()), x = -20 + 2 * cell + 3.1, z = 10 + cell + 5.3, d = 0.01;
  const n = gridNormal(g, x, z);
  const dx = (gridHeight(g, x + d, z) - gridHeight(g, x - d, z)) / (2 * d), dz = (gridHeight(g, x, z + d) - gridHeight(g, x, z - d)) / (2 * d);
  assert.ok(Math.abs(-n.x / n.y - dx) < 1e-3 && Math.abs(-n.z / n.y - dz) < 1e-3);
});

test('clearFine drops the residuals in a box from every cell holding them, and a cell left with none', () => {
  const g = parseTerrain(file()), plain = { ...g, fine: null };
  const x = -20 + 3 * cell, z = 10 + cell + 4; // (the shared edge's middle vertex)
  assert.ok(Math.abs(gridHeight(g, x, z) - gridHeight(plain, x, z)) > 1);
  clearFine(g, -100, 100, -100, 100);
  assert.equal(g.fine.slot.size, 0);
  assert.equal(gridHeight(g, x, z), gridHeight(plain, x, z));
});

test('a draped layer is split finer over the fine level only', () => {
  const g = parseTerrain(file());
  const finer = { edge: cell / R, test: (x0, x1, z0, z1) => fineIn(g, x0, x1, z0, z1) };
  const over = new Float32Array([-4, 0, 18, 4, 0, 26, 4, 0, 18]), away = new Float32Array([-19, 0, 40, -12, 0, 43, -12, 0, 40]);
  assert.ok(subdivideTriangles(over, 8, finer).positions.length > subdivideTriangles(over, 8).positions.length);
  assert.equal(subdivideTriangles(away, 8, finer).positions.length, subdivideTriangles(away, 8).positions.length);
});

test('a layer cut to the grid lies on the ground everywhere, and is the same layer', () => {
  const g = parseTerrain(file());
  // (a street's two triangles, askew over plain and fine cells)
  const flat = Float32Array.from([-18, 0.06, 13, 17, 0.06, 28, 14, 0.06, 34, -18, 0.06, 13, 14, 0.06, 34, -19, 0.06, 19]);
  const { positions, weights, sources } = cutToGrid(g, flat);
  const area = (p) => { let a = 0; for (let t = 0; t < p.length; t += 9) a += ((p[t + 3] - p[t]) * (p[t + 8] - p[t + 2]) - (p[t + 5] - p[t + 2]) * (p[t + 6] - p[t])) / 2; return a; };
  assert.ok(Math.abs(area(positions) - area(flat)) < 1e-2, 'nothing lost, nothing twice, the winding kept');
  for (let t = 0; t < positions.length; t += 9) {
    const h = [0, 3, 6].map((k) => gridHeight(g, positions[t + k], positions[t + k + 2]));
    for (const [a, b, c] of [[1 / 3, 1 / 3, 1 / 3], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.8, 0.1, 0.1]]) {
      const x = a * positions[t] + b * positions[t + 3] + c * positions[t + 6], z = a * positions[t + 2] + b * positions[t + 5] + c * positions[t + 8];
      assert.ok(Math.abs(a * h[0] + b * h[1] + c * h[2] - gridHeight(g, x, z)) < 2e-3, `on the ground at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  }
  for (let v = 0; v < positions.length; v += 3) {
    const o = sources[v / 3] * 9;
    for (const k of [0, 2]) assert.ok(Math.abs(weights[v] * flat[o + k] + weights[v + 1] * flat[o + 3 + k] + weights[v + 2] * flat[o + 6 + k] - positions[v + k]) < 1e-3, 'the weights give the vertex back');
  }
});
