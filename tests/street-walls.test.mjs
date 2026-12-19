import test from 'node:test';
import assert from 'node:assert/strict';
import { TERRAIN, groundHeight, displaceGeometry } from '../js/terrain.js';
import { gridHeightOn, cutRegion, chordLeft, WALL_KINDS } from '../js/terrain-grid.js';
import { wallLines, wallTriangles, wallColliders, THICK } from '../js/street-walls-data.js';
import * as THREE from 'three/webgpu';

const lines = wallLines(TERRAIN);
const cuts = [...TERRAIN.fine.cuts.values()];

test('the terrain carries the street walls as cuts, a few hundred of them', () => {
  assert.ok(cuts.length > 1000, `cells cut (${cuts.length})`);
  assert.ok(lines.length > 300, `walls (${lines.length})`);
  let metres = 0;
  for (const l of lines) metres += l.pts.at(-1).s;
  assert.ok(metres > 8000 && metres < 30000, `metres of wall (${metres.toFixed(0)})`);
  for (const c of cuts) {
    assert.ok(c.chords.length >= 1 && c.chords.length <= 2, `cell ${c.k}: one or two chords`);
    for (const ch of c.chords) assert.ok(WALL_KINDS.includes(ch.kind), `cell ${c.k}: a known kind (${ch.kind})`);
  }
});

test('the Hofstrasse underpass is walled on both sides of its south ramp', () => {
  const near = (x, z) => lines.filter((l) => l.pts.some((p) => Math.hypot(p.x - x, p.z - z) < 3));
  const west = near(-782, 649), east = near(-774.7, 649);
  assert.ok(west.length && east.length, 'a wall on either side of the ramp');
  for (const l of [...west, ...east]) {
    const tall = Math.max(...l.pts.map((p) => p.top - p.foot));
    assert.ok(tall > 2, `wall ${l.id} stands ${tall.toFixed(1)} m`);
  }
});

test('every wall stands at its foot and reaches its top: the ground on either side of its line', () => {
  const open = [];
  let parapet = 0, points = 0;
  for (const l of lines) {
    for (const p of l.pts) {
      assert.ok(p.top >= p.foot, `wall ${l.id}: top over foot`);
      assert.ok(p.top - p.foot < 40, `wall ${l.id}: a wall, not a cliff (${(p.top - p.foot).toFixed(1)} m)`);
      // a few centimetres off the line, the ground is the wall's foot on its face's side, its top behind it
      const lo = gridHeightOn(TERRAIN, p.x, p.z, p.x - p.hx * 0.05, p.z - p.hz * 0.05);
      const hi = gridHeightOn(TERRAIN, p.x, p.z, p.x + p.hx * 0.05, p.z + p.hz * 0.05);
      assert.ok(Math.abs(lo - p.foot) < 1e-6, `wall ${l.id} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}: foot`);
      assert.ok(Math.abs(Math.max(lo, hi) - p.ground) < 1e-6, `wall ${l.id} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}: the ground behind`);
      // (the coping never under that ground, running smoothly over its dips)
      assert.ok(p.top >= p.ground, `wall ${l.id} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}: its top`);
      parapet += p.top - p.ground; points++;
    }
    // its ends close to nothing: the step comes down to the ground where the wall stops (but where it runs into
    // another wall's cell: there it meets that wall's step, a handful of times)
    for (const p of [l.pts[0], l.pts.at(-1)]) if (p.top - p.foot >= 0.6) open.push(`${l.id}: ${(p.top - p.foot).toFixed(2)} m`);
  }
  assert.ok(open.length <= lines.length * 0.01, `walls ending in a step: ${open.join(', ')}`);
  assert.ok(parapet / points < 0.5, `the copings stand ${(parapet / points).toFixed(2)} m over the ground behind on average`);
});

test('the cut ground agrees with the fine level wherever a vertex lies on its own side', () => {
  const { cols, cell, minX, minZ } = TERRAIN, R = TERRAIN.fine.R;
  for (const c of cuts) {
    const i = c.k % cols, j = (c.k - i) / cols;
    for (let b = 0; b <= R; b++) for (let a = 0; a <= R; a++) {
      const x = minX + (i + a / R) * cell, z = minZ + (j + b / R) * cell;
      for (const ch of c.chords) {
        const L = Math.hypot(ch.bx - ch.ax, ch.bz - ch.az), d = ((x - ch.ax) * (ch.bz - ch.az) - (z - ch.az) * (ch.bx - ch.ax)) / L;
        assert.ok(Math.abs(d) > 0.04, `cell ${c.k}: no lattice vertex on a chord (${d.toFixed(3)})`);
      }
      // the vertex read from its own region is the surface the uncut neighbours share
      const own = gridHeightOn(TERRAIN, x, z, x, z);
      assert.ok(Number.isFinite(own), `cell ${c.k}: a height at its vertices`);
      assert.equal(cutRegion(c, x, z), c.chords.reduce((r, ch, n) => r | (chordLeft(ch, x, z) ? 1 << n : 0), 0));
    }
  }
});

test('the walls build into a closed mesh and solid colliders', () => {
  const { position, uv, kind } = wallTriangles(lines);
  assert.equal(position.length % 9, 0);
  assert.equal(uv.length / 2, position.length / 3);
  assert.equal(kind.length, position.length / 3);
  for (let i = 0; i < position.length; i++) assert.ok(Number.isFinite(position[i]), 'finite positions');
  const colliders = wallColliders(lines);
  assert.ok(colliders.length > lines.length, `colliders (${colliders.length})`);
  for (const c of colliders) {
    assert.ok(c.maxY > c.minY && c.baseY === c.minY, 'world heights');
    assert.ok(Math.abs(c.obb.hz - THICK / 2) < 1e-9 && c.obb.hx > 0 && c.obb.hx <= 2.6, 'a stretch of at most 4 m');
  }
});

test('a curb at a wall\'s foot stays on the ground of its own side', () => {
  // (the long curbs along the Hofstrasse ramp: a box from the ramp's foot over the wall's line must not climb its face)
  const l = lines.find((w) => w.pts.some((p) => Math.hypot(p.x + 782, p.z - 649) < 3));
  const p = l.pts.find((q) => q.top - q.foot > 3);
  const g = new THREE.BoxGeometry(0.16, 0.18, 12);
  const ux = -p.hz, uz = p.hx, angle = Math.atan2(ux, uz);
  g.rotateY(angle);
  g.translate(p.x - p.hx * 0.15, 0.08, p.z - p.hz * 0.15);
  displaceGeometry(g);
  const y = g.attributes.position;
  let hi = -Infinity;
  for (let i = 0; i < y.count; i++) hi = Math.max(hi, y.getY(i) - groundHeight(y.getX(i) - p.hx * 0.2, y.getZ(i) - p.hz * 0.2));
  assert.ok(hi < 0.5, `the curb keeps to the foot (${hi.toFixed(2)} m over it)`);
});
