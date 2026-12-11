import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  ALPENGOLD, denseRing, entranceFrame, floorY, footprintRing, freePoint, onWall, planLength, planPoint, pointInRing, ringArea2,
  scaleAt, shellRing, underShell, wallFrame, wallScale
} from '../js/alpengold-data.js';
import { groundHeight } from '../js/terrain.js';

const A = ALPENGOLD;
/** The distance from (x, z) to a ring's walls */
function toRing(ring, x, z) {
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], dx = q[0] - p[0], dz = q[1] - p[1];
    const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(p[0] + dx * t - x, p[1] + dz * t - z));
  }
  return best;
}

test('the plan: the survey\'s widest ring resampled, outward, the bays some 4.8 m apart', () => {
  const r = denseRing();
  assert.equal(r.length, A.segments);
  assert.equal(A.segments, 2 * A.bays);
  assert.ok(ringArea2(r) < 0, 'outward (wallFrame\'s n out)');
  const area = Math.abs(ringArea2(r)) / 2;
  assert.ok(area > 3300 && area < 4200, `an area of ${area}`);
  const bay = planLength() / A.bays;
  assert.ok(bay > 4.4 && bay < 5.2, `a bay of ${bay}`);
  // (within a metre of the survey's points: the smoothing only rounds the corners)
  for (const [x, z] of A.plan) assert.ok(toRing(r, x, z) < 1.0, `${x} ${z}`);
  // the walls face out
  for (let i = 0; i < r.length; i++) {
    const F = wallFrame(r[i], r[(i + 1) % r.length]);
    assert.ok(!pointInRing(r, ...onWall(F, F.len / 2, 0.3)) && pointInRing(r, ...onWall(F, F.len / 2, -0.3)), `wall ${i}`);
  }
});

test('the profile follows the survey\'s crown and the floors add up to the roof zone', () => {
  // the survey's crown points (batch 7) at their heights: on the scaled ring within 1.5 m
  const pts = [[1761.5, -2026.1, 72], [1765.2, -2026.3, 77], [1770.2, -2026.6, 80.5], [1811.0, -1994.9, 72], [1805.7, -2000.8, 77],
    [1798.8, -2008.6, 80.5], [1806.2, -2020.2, 72], [1784.4, -2050.5, 77], [1760.4, -2070.4, 72], [1775.9, -2027.0, 83], [1790.7, -2017.6, 83]];
  for (const [x, z, y] of pts) assert.ok(toRing(shellRing(y), x, z) < 1.5, `${x} ${z} at ${y}: ${toRing(shellRing(y), x, z)}`);
  assert.equal(scaleAt(A.profile.y0), 1);
  for (let y = 34; y < 83; y += 1) assert.ok(scaleAt(y) <= 1 && scaleAt(y) > 0.2);
  // narrowing above the widest, a little below it
  assert.ok(scaleAt(70) > scaleAt(75) && scaleAt(75) > scaleAt(80));
  assert.ok(scaleAt(A.foot) > 0.9 && scaleAt(A.foot) < 0.96);
  // twelve floors of rooms from the shell's foot, then the crown sloping in a floor's height to the roof zone (82.8)
  assert.ok(Math.abs(floorY(A.storeys) + A.storey + 0.2 - A.roof) < 0.01);
  assert.ok(Math.abs(A.roof - 82.78) < 0.1);
  // the glazed storey: from the valley side's ground (y 32.6–33.7) up to the shell's foot
  assert.ok(A.foot - A.base > 5 && A.foot - A.base < 6);
});

test('the glazed storey stands free where the ground lies under the shell\'s foot; the outline the walls stand on', () => {
  const [f0, f1] = A.legs.free;
  for (let i = f0; i <= f1; i++) assert.ok(groundHeight(...planPoint(i, A.legs.glass)) < A.foot - 1.2, `point ${i}`);
  // (and not beyond: there the shell's foot meets the hillside)
  for (const i of [f0 - 1, f1 + 1]) assert.ok(groundHeight(...planPoint(i, A.legs.glass)) > A.foot - 1.2, `point ${i}`);
  // the valley side: the free stretch lies west and south of the middle
  for (let i = f0; i <= f1; i++) {
    const [x, z] = planPoint(i, 1);
    assert.ok(x - A.centre[0] < 25 && z - A.centre[1] > -10, `point ${i}`);
  }
  const ring = footprintRing();
  assert.equal(ring.length, A.segments);
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i];
    // under the shell, behind its foot (or on it)
    assert.ok(pointInRing(denseRing(), x, z), `point ${i} under the shell`);
    const d = Math.hypot(x - A.centre[0], z - A.centre[1]), D = Math.hypot(...planPoint(i, 1).map((v, k) => v - A.centre[k]));
    assert.ok(Math.abs(d / D - (freePoint(i) ? A.legs.glass : wallScale())) < 1e-9);
  }
  assert.ok(Math.abs(ringArea2(ring)) / 2 > 2500);
});

test('the entrance on the flat east back faces the drive; the crown\'s plant stands on the crown', () => {
  const { F, len, offset } = entranceFrame();
  const [x, z] = onWall(F, len / 2, 2);
  assert.ok(!underShell(x, z), 'before it: outside the shell');
  assert.ok(underShell(...onWall(F, len / 2, -2)), 'behind it: under the shell');
  assert.ok(F.n[0] > 0.7, 'facing east');
  // the shell lies behind the line through the plan's flat back at the lowest floor, by about a metre
  for (const y of [39.2, 41.8]) assert.ok(offset(y) < -0.8 && offset(y) > -1.6, `${y}: ${offset(y)}`);
  // the forecourt before it (the survey's slab at 39.1) and the ground there
  assert.ok(pointInRing(A.terraces[1], ...onWall(F, len / 2, 0.5)) || pointInRing(A.terraces[1], ...onWall(F, len / 2, 2)));
  assert.ok(Math.abs(groundHeight(x, z) - 39.2) < 0.6);
  // the lift's head, the chimney and the plant room on the crown (inside the ring at the roof zone's height, or at
  // the crown's lower ring for those at its edges)
  const top = shellRing(A.roof), low = shellRing(80.6);
  for (const [px, pz] of A.liftHead.ring) assert.ok(pointInRing(low, px, pz));
  assert.ok(pointInRing(top, A.chimney.x, A.chimney.z));
  assert.ok(pointInRing(low, A.plantRoom.x, A.plantRoom.z));
  assert.ok(A.liftHead.top > 88 && A.liftHead.top < 89.1);
});

test('no mission\'s place lies under the shell or on its terraces', () => {
  const dir = new URL('../js/', import.meta.url);
  let n = 0;
  for (const f of fs.readdirSync(dir).filter((f) => /^missions-data-.*\.js$/.test(f))) {
    const text = fs.readFileSync(new URL(f, dir), 'utf8');
    for (const m of text.matchAll(/\bx:\s*(-?\d+(?:\.\d+)?),\s*(?:y:\s*-?\d+(?:\.\d+)?,\s*)?z:\s*(-?\d+(?:\.\d+)?)/g)) {
      const x = +m[1], z = +m[2];
      n++;
      assert.ok(!underShell(x, z, 3), `${f}: ${x} ${z}`);
      for (const t of A.terraces) assert.ok(!pointInRing(t, x, z), `${f}: ${x} ${z}`);
    }
  }
  assert.ok(n > 50, 'the missions\' places read');
});

const noop = () => {};
const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };

test('the building in Node: every vertex finite, five meshes, the outline registered, colliders at world heights', async () => {
  const THREE = await import('three/webgpu');
  const { buildAlpengold } = await import('../js/alpengold.js');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { SHOP_EXCLUSIONS } = await import('../js/shops.js');
  assert.equal(SURVEYED_FOOTPRINTS.get(A.osm).length, 1);
  assert.ok(SHOP_EXCLUSIONS.has(A.osm));
  const scene = new THREE.Scene();
  const { group, colliders } = buildAlpengold(scene);
  assert.equal(group.userData.terrain, 'absolute');
  const names = group.children.map((m) => m.name).sort();
  assert.deepEqual(names, ['AlpenGold decal', 'AlpenGold glass', 'AlpenGold roof', 'AlpenGold shell', 'AlpenGold trim']);
  for (const m of group.children) {
    const p = m.geometry.attributes.position, nr = m.geometry.attributes.normal;
    assert.ok(p.count > 0);
    for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]) && Number.isFinite(nr.array[i]), `${m.name}: a vertex`);
    for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > 30 && p.array[i] < 90, `${m.name}: a height of ${p.array[i]}`);
  }
  // the shell's normals point out of it (away from the plan's middle, or up)
  const shell = group.children.find((m) => m.name === 'AlpenGold shell').geometry;
  const sp = shell.attributes.position.array, sn = shell.attributes.normal.array;
  for (let i = 0; i < sp.length; i += 3) assert.ok((sp[i] - A.centre[0]) * sn[i] + (sp[i + 2] - A.centre[1]) * sn[i + 2] > 0, 'a normal outwards');
  // the lowest floor's bays closed where the hillside comes up to them: some, not all
  const sv = shell.attributes.uv.array;
  let shut = 0;
  for (let i = 1; i < sv.length; i += 2) if (sv[i] < -1) shut++;
  assert.ok(shut > 0 && shut < sv.length / 2 / A.storeys);
  // the V columns' feet and the canopy's posts, outside the walls' outline
  assert.ok(colliders.length >= 7);
  const ring = footprintRing();
  for (const c of colliders) {
    for (const v of [c.minX, c.maxX, c.minZ, c.maxZ, c.baseY, c.minY, c.maxY]) assert.ok(Number.isFinite(v));
    assert.ok(c.maxY > c.minY && c.minY > 30 && c.maxY < 45);
    assert.ok(!pointInRing(ring, c.obb.cx, c.obb.cz), 'free of the outline');
  }
});

test('the phone\'s build: only SIMPLE_SKINS, the plain trim and the decal', async () => {
  const THREE = await import('three/webgpu');
  const { QUALITY } = await import('../js/quality.js');
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  const { buildAlpengold } = await import('../js/alpengold.js');
  const made = new Set();
  const saved = { ...SIMPLE_SKINS };
  for (const k of Object.keys(saved)) SIMPLE_SKINS[k] = (...a) => { const m = saved[k](...a); made.add(m); return m; };
  const was = QUALITY.simpleMaterials;
  QUALITY.simpleMaterials = true;
  try {
    const scene = new THREE.Scene();
    const { group } = buildAlpengold(scene);
    for (const m of group.children) {
      const mat = m.material;
      const decal = mat.opacityNode && mat.transparent && !mat.emissiveNode && !mat.roughnessNode;
      const procedural = mat.colorNode || mat.emissiveNode || mat.roughnessNode || mat.metalnessNode || mat.normalNode;
      assert.ok(made.has(mat) || decal || !procedural, `${m.name}: a full shader on the phone`);
    }
  } finally {
    QUALITY.simpleMaterials = was;
    Object.assign(SIMPLE_SKINS, saved);
  }
});
