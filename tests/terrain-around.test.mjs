// The ground past the map's edge (js/terrain-around.js): the relief js/surroundings.js draws, and what is laid on it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TERRAIN, groundHeight } from '../js/terrain.js';
import fs from 'node:fs';
import { ringCuts, ringInHole } from '../js/terrain-around.js';
import { cutToGrid, gridLevels } from '../js/terrain-grid.js';

test('the ground goes on past the edge as the relief does, not level from the edge', () => {
  // (the hillside over the line to Arosa: 46 m over the edge's height there in the first 240 m)
  const edge = groundHeight(TERRAIN.minX, -1000), out = groundHeight(TERRAIN.minX - 240, -1000);
  assert.ok(Math.abs(out - edge) > 10, `${edge} → ${out}`);
  // (and meets the mapped ground at the relief's own nodes, every 50 m along the edge)
  for (let z = -4000; z <= 11000; z += 500) assert.ok(Math.abs(groundHeight(TERRAIN.minX - 0.01, z) - groundHeight(TERRAIN.minX, z)) < 0.1, `a step at z ${z}`);
});

test('a piece across the edge is cut along both: nothing lost, nothing under the ground', () => {
  const x = TERRAIN.minX, tri = new Float32Array([x - 90, 0, -1010, x + 20, 0, -1000, x - 90, 0, -1000]);
  const { positions: p } = cutToGrid(TERRAIN, tri);
  let area = 0;
  for (let i = 0; i < p.length; i += 9) {
    area += Math.abs((p[i + 3] - p[i]) * (p[i + 8] - p[i + 2]) - (p[i + 6] - p[i]) * (p[i + 5] - p[i + 2])) / 2;
    const c = (k) => (p[i + k] + p[i + 3 + k] + p[i + 6 + k]) / 3, y = (k) => groundHeight(p[i + k], p[i + k + 2]);
    assert.ok(Math.abs(groundHeight(c(0), c(2)) - (y(0) + y(3) + y(6)) / 3) < 0.03, `bent at ${c(0)} ${c(2)}`);
  }
  assert.ok(Math.abs(area - 550) < 0.5, `${area} of 550 m2`);
});

test('a coarse level with cells in full: closed, every one of them there', () => {
  const nx = 24, nz = 20, full = (i, j) => (i >= 9 && i < 11 && j >= 2 && j < 15) || (i === 17 && j === 10);
  const fine = (a, b, c, d) => { for (let j = c; j < d; j++) for (let i = a; i < b; i++) if (full(i, j)) return true; return false; };
  const { index, levels } = gridLevels(nx, nz, new Float32Array((nx + 1) * (nz + 1)), [4], { fine });
  const P = (k) => [k % (nx + 1), Math.floor(k / (nx + 1))], edges = new Map(), cells = new Map();
  let area = 0;
  for (let t = 0; t < levels[0].count; t += 3) {
    const v = [index[t], index[t + 1], index[t + 2]], [a, b, c] = v.map(P), s = ((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
    assert.ok(s < 0, 'a triangle turned over, or flat');
    area -= s;
    if (s === -0.5) { const k = `${Math.floor((a[0] + b[0] + c[0]) / 3)} ${Math.floor((a[1] + b[1] + c[1]) / 3)}`; cells.set(k, (cells.get(k) || 0) + 1); }
    for (let k = 0; k < 3; k++) edges.set(`${v[k]}>${v[(k + 1) % 3]}`, true);
  }
  assert.equal(area, nx * nz);
  for (const e of edges.keys()) {
    const [a, b] = e.split('>'), [p, q] = [P(+a), P(+b)];
    const border = (p[0] === q[0] && (p[0] === 0 || p[0] === nx)) || (p[1] === q[1] && (p[1] === 0 || p[1] === nz));
    assert.ok(border || edges.has(`${b}>${a}`), `a crack along ${p} ${q}`);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (full(i, j)) assert.equal(cells.get(`${i} ${j}`), 2, `cell ${i} ${j} not in full`);
  assert.ok(levels[0].count / 3 < nx * nz, 'nothing saved');
});

test('the railway goes evenly over the map\'s edge, no bank across its bed and no step', () => {
  // (the line to Klosters under the Prättigauerstrasse and where it leaves the map by Laret)
  for (const [a, b] of [[[1768.5, -4278.9], [1784.7, -4354.2]], [[2767, -5586.6], [2804, -5619.1]], [[-9847.5, 14172.5], [-9906, 13974.5]], [[-11977, 13352.1], [-12055, 13402.5]]]) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), at = (s) => groundHeight(a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L);
    for (let s = 2; s < L; s += 2) assert.ok(Math.abs(at(s) - at(s - 2)) < 0.42, `${(at(s) - at(s - 2)).toFixed(2)} m within 2 m at ${s} m`);
  }
});

test('every tile of the relief round the map has its aerial picture, over the whole of it', () => {
  const dir = new URL('../data/swissimage-around/', import.meta.url), { tiles } = JSON.parse(fs.readFileSync(new URL('index.json', dir), 'utf8'));
  const v = new DataView(TERRAIN.aroundFile), ring = { cols: v.getUint16(4, true), rows: v.getUint16(6, true), cell: v.getFloat32(8, true), minX: v.getFloat32(12, true), minZ: v.getFloat32(16, true) };
  const { xs, zs } = ringCuts(ring, TERRAIN), on = ringInHole(ring, TERRAIN);
  let n = 0;
  for (let j = 0; j + 1 < zs.length; j++) for (let i = 0; i + 1 < xs.length; i++) {
    let around = false; // (a tile wholly on the map draws nothing)
    for (let v = zs[j]; v < zs[j + 1]; v++) for (let u = xs[i]; u < xs[i + 1]; u++) around ||= !on(u, v);
    if (!around) continue;
    const t = tiles.find((k) => k.i0 === xs[i] && k.j0 === zs[j]);
    assert.ok(t && fs.existsSync(new URL(t.f, dir)), `no picture at ${xs[i]}/${zs[j]}`);
    assert.ok(t.x0 <= ring.minX + xs[i] * ring.cell && t.x1 >= ring.minX + xs[i + 1] * ring.cell && t.z0 <= ring.minZ + zs[j] * ring.cell && t.z1 >= ring.minZ + zs[j + 1] * ring.cell, `${t.f} is too small`);
    n++;
  }
  assert.equal(n, tiles.length);
});
