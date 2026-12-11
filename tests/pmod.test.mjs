import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  PMOD, bayRing, dormerRing, frontMid, groundOutlines, onWall, outwardRing, partAt, pointInRing, porchRing, ringArea2, roofY, stairRing,
  wallFrame, wallTop
} from '../js/pmod-data.js';

const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;

test('the PMOD\'s volumes: outlines of some size, the walls facing out, the floors adding up', () => {
  for (const ring of groundOutlines()) {
    assert.ok(ring.length >= 4 && Math.abs(ringArea2(ring)) / 2 > 6, 'an outline of some size');
    const r = outwardRing(ring);
    for (let i = 0; i < r.length; i++) {
      const F = wallFrame(r[i], r[(i + 1) % r.length]);
      if (F.len < 1) continue;
      const [x, z] = onWall(F, F.len / 2, 0.2);
      assert.ok(!pointInRing(ring, x, z), 'a step out of a wall leaves the outline');
    }
  }
  // the main block 25.1 × 17.6 m, its front facing south-south-west (bigger z, smaller x)
  const F = wallFrame(PMOD.front.a, PMOD.front.b);
  assert.ok(Math.abs(F.len - 25.1) < 0.2);
  assert.ok(F.n[1] > 0.8 && F.n[0] < 0, 'the front faces south-south-west');
  assert.ok(PMOD.main.ring.includes(PMOD.front.a) && PMOD.main.ring.includes(PMOD.front.b));
  // the floors: the ground floor's windows over the forecourt (y ≈ 30), two floors under the eaves, the dormer's row
  // over them, its floor's top at its eaves
  const S = PMOD.storey, main = PMOD.main;
  const feet = [main.line - 2 * S, main.line - S];
  assert.ok(feet[0] > 30.9 && feet[0] < 32.5 && main.line < main.eave);
  assert.ok(Math.abs(PMOD.dormer.line - S - main.line) < 2.1 && PMOD.dormer.line === PMOD.dormer.eave);
  assert.equal(PMOD.bay.line, PMOD.dormer.line);
  // the wing's floors end at its eaves
  assert.equal(PMOD.wing.line, PMOD.wing.eave);
  assert.ok(PMOD.base < 26.2 - 0.5, 'the walls reach under the lowest ground');
});

test('the roofs: as surveyed, the ridges at 49.9 and 45.1, the walls\' tops under them, the attic flat at the deck', () => {
  assert.equal(PMOD.main.roof.length, 25);
  assert.equal(PMOD.wing.roof.length, 14);
  // the ridge's middle and the wing's
  assert.ok(Math.abs(roofY(PMOD.main.roof, 1087.75, -1997.85) - 49.9) < 0.1);
  assert.ok(Math.abs(roofY(PMOD.wing.roof, 1067.0, -1996.5) - 45.1) < 0.4);
  assert.equal(roofY(PMOD.main.roof, 1087.7, -1970), null);
  // the long walls end at the eaves; the ends rise as gables; the wing's gable to its ridge
  const top = (part, a, b) => Math.max(...wallTop(part, a, b).map((p) => p[1]));
  const [A, B, C, D] = PMOD.main.ring;
  assert.ok(top(PMOD.main, A, B) < 40.2 && top(PMOD.main, C, D) < 40.2);
  assert.ok(Math.abs(top(PMOD.main, D, A) - 46.05) < 0.3, `the west-north-west end ${top(PMOD.main, D, A)}`);
  assert.equal(top(PMOD.main, B, C), PMOD.attic.top);
  const g = PMOD.wing.gable;
  assert.ok(top(PMOD.wing, g.a, g.b) > 44.5 && top(PMOD.wing, g.a, g.b) < 45.1);
  for (const [a, b] of [[A, B], [B, C], [C, D], [D, A]]) {
    const prof = wallTop(PMOD.main, a, b), len = wallFrame(a, b).len;
    assert.equal(prof[0][0], 0); assert.ok(Math.abs(prof[prof.length - 1][0] - len) < 1e-9);
    for (let i = 1; i < prof.length; i++) assert.ok(prof[i][0] >= prof[i - 1][0]);
  }
  // the attic's shoulders and the deck on the east-south-east end
  const F = wallFrame(PMOD.attic.a, PMOD.attic.b);
  const [p1, p2, r] = PMOD.deck.ring;
  assert.ok(Math.abs(F.n[0] * 0.85 + F.n[1] * 0.53 - 1) < 0.05, 'the attic faces east-south-east');
  for (const [p, s] of [[p1, PMOD.attic.from], [p2, PMOD.attic.to]]) assert.ok(near(onWall(F, s), p), 'a shoulder of the attic on its wall');
  assert.ok(pointInRing(PMOD.main.ring, r[0], r[1]));
  assert.ok(PMOD.deck.y === PMOD.attic.top && Math.abs(roofY(PMOD.main.roof, r[0] - 0.3, r[1] + 0.1) - PMOD.deck.y) < 0.5);
  assert.ok(PMOD.attic.oculus.y - PMOD.attic.oculus.r > PMOD.attic.windowsTo && PMOD.attic.oculus.y + PMOD.attic.oculus.r < PMOD.attic.top);
});

test('the front: the bay, the dormer storey and the porch on its middle; the dome under the ridge; the stair on the back', () => {
  const m = frontMid(), F = wallFrame(PMOD.front.a, PMOD.front.b);
  const mid = onWall(F, m);
  for (const ring of [bayRing(), porchRing(), dormerRing()]) {
    const cx = ring.reduce((s, p) => s + p[0], 0) / 4, cz = ring.reduce((s, p) => s + p[1], 0) / 4;
    const along = (cx - mid[0]) * F.u[0] + (cz - mid[1]) * F.u[1];
    assert.ok(Math.abs(along) < 1e-6, 'symmetric on the front');
  }
  assert.ok(PMOD.porch.from < PMOD.bay.out && PMOD.porch.half < PMOD.bay.half && PMOD.dormer.half > PMOD.bay.half);
  // the dormer's face behind the front, its back under the main roof
  const back = onWall(F, m, PMOD.dormer.back);
  assert.ok(roofY(PMOD.main.roof, ...back) > PMOD.dormer.eave + 1);
  assert.ok(roofY(PMOD.main.roof, ...onWall(F, m, PMOD.dormer.face)) < PMOD.dormer.foot + 1.5);
  assert.ok(PMOD.dormer.ridge > roofY(PMOD.main.roof, ...onWall(F, m, (PMOD.dormer.face + PMOD.dormer.back) / 2)));
  // the dome: on the bay, under the main ridge
  const d = PMOD.dome;
  assert.ok(d.at - d.r > PMOD.dormer.back && d.at + d.r < PMOD.bay.out + 0.3 && d.r < PMOD.bay.half);
  assert.ok(d.finial < 49.9 && d.drum > PMOD.bay.top && d.top > d.drum);
  // the porch's arch from under the forecourt (y ≈ 29.6–30) to under its roof; the cell's shape
  assert.ok(PMOD.porch.arch.y0 < 29.7 && PMOD.porch.arch.y1 < PMOD.porch.top);
  // the stair on the back, against the wall
  const St = wallFrame(PMOD.main.ring[2], PMOD.main.ring[3]);
  assert.ok(St.n[1] < -0.8, 'the back faces north-north-east');
  assert.ok(PMOD.stair.from > 0 && PMOD.stair.to < St.len && pointInRing(stairRing(), ...onWall(St, (PMOD.stair.from + PMOD.stair.to) / 2, 1)));
});

test('the wing\'s gable faces the forecourt: its door and windows inside it, apart', () => {
  const g = PMOD.wing.gable, F = wallFrame(g.a, g.b), G = PMOD.gable;
  assert.ok(F.n[1] > 0.8, 'facing south-south-west');
  const ring = outwardRing(PMOD.wing.ring);
  assert.ok(ring.some((p, i) => p === g.a && ring[(i + 1) % ring.length] === g.b), 'a wall of the wing, turned outwards');
  const d = G.door, spans = [[d.s - d.w / 2, d.s + d.w / 2, d.y0, d.y1]];
  for (const [s, half, y0, y1] of G.windows) spans.push([s - half - 0.1, s + half + 0.1, y0 - 0.2, y1 + 0.1]);
  const prof = wallTop(PMOD.wing, g.a, g.b);
  const topAt = (s) => { for (let i = 0; i < prof.length - 1; i++) if (s >= prof[i][0] && s <= prof[i + 1][0]) return prof[i][1] + ((prof[i + 1][1] - prof[i][1]) * (s - prof[i][0])) / (prof[i + 1][0] - prof[i][0] || 1); return prof[0][1]; };
  for (const [s0, s1, , y1] of spans) {
    assert.ok(s0 > 0.3 && s1 < F.len - 0.3);
    assert.ok(y1 < Math.min(topAt(s0), topAt(s1)) - 0.2, 'under the gable\'s slopes');
  }
  for (let i = 0; i < spans.length; i++) for (let j = i + 1; j < spans.length; j++) {
    const [a0, a1, b0, b1] = spans[i], [c0, c1, e0, e1] = spans[j];
    assert.ok(a1 <= c0 || c1 <= a0 || b1 <= e0 || e1 <= b0, `${i} and ${j} apart`);
  }
});

test('no mission\'s place lies in the house or within a metre of its walls', () => {
  const dir = new URL('../js/', import.meta.url);
  let n = 0;
  for (const f of fs.readdirSync(dir).filter((f) => /^missions-data.*\.js$/.test(f))) {
    const text = fs.readFileSync(new URL(f, dir), 'utf8');
    for (const m of text.matchAll(/\bx:\s*(-?\d+(?:\.\d+)?),\s*(?:y:\s*-?\d+(?:\.\d+)?,\s*)?z:\s*(-?\d+(?:\.\d+)?)/g)) {
      const x = +m[1], z = +m[2];
      n++;
      for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) assert.equal(partAt(x + dx, z + dz), null, `${f}: ${x} ${z}`);
    }
  }
  assert.ok(n > 50, 'the missions\' places read');
});

const noop = () => {};
const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });

test('the house in Node: every vertex finite, six meshes, the phone\'s materials, the outlines registered', async () => {
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { QUALITY } = await import('../js/quality.js');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { buildPmod, ATLAS } = await import('../js/pmod.js');
  assert.equal(SURVEYED_FOOTPRINTS.get(PMOD.osm).length, groundOutlines().length);
  // the atlas' cells inside it and apart
  const cells = Object.values(ATLAS);
  for (const [x, y, w, h] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= 1024 && y + h <= 512);
  for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
    const [a, b] = [cells[i], cells[j]];
    assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1]);
  }
  for (const simple of [false, true]) {
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildPmod(scene);
    assert.equal(colliders.length, 0);
    assert.equal(group.userData.terrain, 'absolute');
    const names = group.children.map((m) => m.name).sort();
    assert.deepEqual(names, ['PMOD decal', 'PMOD glass', 'PMOD plaster', 'PMOD pv', 'PMOD roof', 'PMOD trim']);
    for (const m of group.children) {
      const p = m.geometry.attributes.position;
      assert.ok(p.count > 0);
      for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] >= PMOD.base - 1 && p.array[i] < 52, `${m.name}: a height of ${p.array[i]}`);
      for (const k of ['uv', 'normal']) for (const v of m.geometry.attributes[k].array) assert.ok(Number.isFinite(v), `${m.name}: ${k}`);
      if (m.name === 'PMOD trim') assert.equal(m.geometry.attributes.color.count, p.count);
      // (the phone: the stock materials only, no procedural shader)
      if (simple && m.name !== 'PMOD decal' && m.name !== 'PMOD trim') assert.ok(!m.material.roughnessNode && !m.material.normalNode, m.name);
    }
  }
  QUALITY.simpleMaterials = false;
});
