import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import './helpers/dom-stub.mjs';
import { CAR_PART, CAR_SPECS, buildCarBody, buildCarFar, buildCarLightbar, buildCarWheel, carShape, signPlace } from '../js/car-bodies.js';
import { OWN_PLATE, createCarMaterial, createCarWheelMaterial } from '../js/car-material.js';
import { BODY_SPECS, buildCarGeometry, buildCarProxyGeometry, buildSteerableWheelGeo, createLoftedCarMaterial, setLightbar } from '../js/actor-models.js';
import { LIVERY_ATLAS } from '../js/plates.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const kinds = Object.entries(CAR_SPECS), triangles = (g) => g.index.count / 3;
const near = Object.fromEntries(kinds.map(([k, s]) => [k, buildCarBody(s, true, { lod: 0 })])), far = Object.fromEntries(kinds.map(([k, s]) => [k, buildCarFar(s)]));
const box = (g) => { g.computeBoundingBox(); return g.boundingBox; };
const parts = (g, id) => { const out = [], p = g.attributes.position, q = g.attributes.partId; for (let i = 0; i < p.count; i++) if (q.getX(i) === id) out.push([p.getX(i), p.getY(i), p.getZ(i)]); return out; };

test('the cars: as large as the real ones, light, the same to either side', () => {
  // [length, height with rails or sign] of an Octavia, a Golf, a Tiguan, an E-class estate
  const size = { sedan: [4.69, 1.5], hatch: [4.28, 1.5], suv: [4.6, 1.68], taxi: [4.9, 1.66] };
  for (const [k, spec] of kinds) {
    const b = box(near[k]), f = box(far[k]);
    if (size[k]) {
      assert.ok(Math.abs(b.max.z - b.min.z - size[k][0]) < 0.06, `${k}: ${(b.max.z - b.min.z).toFixed(2)} m long`);
      assert.ok(Math.abs(b.max.y - size[k][1]) < 0.06, `${k}: ${b.max.y.toFixed(2)} m high`);
    }
    assert.ok(Math.abs(b.max.z - spec.zFront) < 0.02 && Math.abs(b.min.z - spec.zRear) < 0.06, k);
    assert.ok(Math.abs(b.min.y) < 0.01 && Math.abs(b.max.x + b.min.x) < 0.01, `${k}: on its wheels`);
    assert.ok(Math.abs(f.max.y - b.max.y) < 0.08 && Math.abs(f.max.z - b.max.z) < 0.08 && Math.abs(f.min.z - b.min.z) < 0.08, `${k}: the far one as big: ${[f.max.y - b.max.y, f.max.z - b.max.z, f.min.z - b.min.z].map((v) => v.toFixed(3))}`);
    assert.ok(triangles(near[k]) <= 4500 && triangles(far[k]) <= 350, `${k}: ${triangles(near[k])} / ${triangles(far[k])} triangles`);
    assert.ok(triangles(buildCarBody(spec, true, { lod: 1 })) < 3900, `${k}: lighter on the phones`);
    for (const g of [near[k], far[k]]) {
      assert.deepEqual(Object.keys(g.attributes).sort(), ['normal', 'partId', 'position']);
      assert.ok(g.attributes.position.array.every(Number.isFinite) && g.attributes.normal.array.every(Number.isFinite), k);
    }
  }
  // told apart: the hatchback the shortest, the SUV the highest on the biggest wheels, the taxi the longest
  assert.ok(CAR_SPECS.suv.wheelRadius > CAR_SPECS.taxi.wheelRadius && CAR_SPECS.taxi.wheelRadius > CAR_SPECS.hatch.wheelRadius);
});

test('the skins look outwards and are closed over the bonnet up to the windscreen', () => {
  for (const [k, spec] of kinds) {
    const g = near[k], p = g.attributes.position, n = g.attributes.normal, id = g.attributes.partId;
    let out = 0, all = 0;
    for (let i = 0; i < p.count; i++) {
      if (id.getX(i) !== CAR_PART.BODY && id.getX(i) !== CAR_PART.GLASS) continue;
      all++;
      if (p.getX(i) * n.getX(i) + (p.getY(i) - 0.6) * n.getY(i) + p.getZ(i) * n.getZ(i) * 0.3 > -0.05) out++;
    }
    assert.ok(out / all > 0.95, `${k}: ${out} of ${all}`);
    // (a taxi's bonnet once ended before the windscreen's corner: the road showed through)
    const S = carShape(spec), foot = spec.cabin.cowl - 0.05, x = S.edgeX(foot) * 0.9;
    const under = parts(g, CAR_PART.BODY).filter(([px, , pz]) => px > x * 0.5 && pz <= foot && pz > foot - 0.4);
    assert.ok(under.length > 2, `${k}: the bonnet reaches under the glass`);
  }
});

test('the wheels stand free in their arches, under the flank', () => {
  for (const [k, spec] of kinds) {
    const S = carShape(spec), half = Math.min(0.31 * spec.wheelRadius, 0.112);
    assert.ok(S.archR > spec.wheelRadius + 0.04);
    for (const z of [spec.wheelZ, -spec.wheelZ]) {
      assert.ok(S.low(z) > 2 * spec.wheelRadius + 0.03, k);
      assert.ok(spec.wheelX + half < S.side(z, S.low(z)) + 0.015 && spec.wheelX + half > S.side(z, S.low(z)) - 0.08, `${k}: flush with the flank`);
    }
    for (const [x, y, z] of parts(near[k], CAR_PART.BODY)) {
      const d = Math.hypot(Math.abs(z) - spec.wheelZ, y - spec.wheelRadius);
      if (Math.abs(x) > spec.wheelX - half) assert.ok(d > spec.wheelRadius + 0.025, `${k}: in the wheel at ${x}, ${y}, ${z}`);
    }
  }
});

test('a wheel: round, its rim outside on either side of the car', () => {
  for (const [k, spec] of kinds) for (const side of [1, -1]) {
    const g = buildCarWheel(spec, side, { lod: 0 }), b = box(g), spokes = parts(g, CAR_PART.ALLOY);
    assert.ok(Math.abs(b.max.y - spec.wheelRadius) < 0.005 && Math.abs(b.max.y + b.min.y) < 0.02, k);
    assert.ok(spokes.reduce((s, [x]) => s + x, 0) / spokes.length * side > 0.02, `${k}: the spokes look outwards`);
    assert.ok(triangles(g) < 520, `${triangles(g)} triangles`);
  }
  assert.equal(new Set(['sedan', 'hatch', 'suv', 'taxi'].map((k) => CAR_SPECS[k].wheels)).size, 2, 'two rims on the road: two draws in the traffic');
});

test('js/actor-models.js hands the cars over; the bodies share one shader\'s shape', () => {
  for (const [k, spec] of kinds) {
    assert.equal(BODY_SPECS[k], spec);
    assert.equal(triangles(buildCarProxyGeometry(spec)), triangles(far[k]));
    assert.ok(triangles(buildCarGeometry(spec, false)) < triangles(buildCarGeometry(spec, true)));
    assert.equal(createLoftedCarMaterial(spec), createCarMaterial(spec));
    assert.equal(createLoftedCarMaterial(spec, true), createCarWheelMaterial(spec.wheelRadius));
    // (what others read of a body)
    assert.ok(spec.headlight[0] > 0.4 && spec.headlight[1] < spec.edge[2][1] && spec.taillight[0] > 0.4 && spec.lamps.length === 2 && spec.lampX.length === 2, k);
  }
  assert.ok(buildSteerableWheelGeo({ wheelRadius: 0.34 }, 1).attributes.uv, 'the plain wheel, for the vans');
  assert.equal(OWN_PLATE, 10);
  // no number of a single body is written into the shader: all differences are uniforms
  const src = read('js/car-material.js');
  assert.doesNotMatch(src.slice(src.indexOf('export function createCarMaterial')), /if \(spec\./);
});

test('the taxi\'s sign and the patrol car\'s blue lamps stand on the roof', () => {
  const { y, z } = signPlace(CAR_SPECS.taxi), sign = parts(near.taxi, CAR_PART.SIGN);
  assert.ok(sign.length > 0 && sign.every(([, sy, sz]) => sy > y && sy < y + 0.25 && Math.abs(sz - z) < 0.12));
  for (const k of ['sedan', 'hatch', 'suv']) assert.equal(parts(near[k], CAR_PART.SIGN).length, 0);
  const bar = box(buildCarLightbar()), roof = carShape(CAR_SPECS.sedan).roof((bar.max.z + bar.min.z) / 2, 0);
  assert.ok(bar.min.y > roof - 0.03 && bar.min.y < roof + 0.05 && bar.max.y < roof + 0.2);
  const { w, h, side, hood } = LIVERY_ATLAS;
  assert.ok(2 * side.h <= hood.y && hood.y + hood.h <= h && side.w <= w, 'the livery\'s two flanks and the bonnet beside each other');
});

test('the light bar stays on the patrol car: switching the blue light off darkens it', () => {
  const bar = { visible: true, userData: {} };
  setLightbar(bar, false);
  assert.deepEqual([bar.visible, bar.userData.lit], [true, false]);
  setLightbar(bar, true);
  assert.deepEqual([bar.visible, bar.userData.lit], [true, true]);
  // (nowhere is the bar itself hidden or shown)
  for (const f of ['js/gta-takeover.js', 'js/missions.js', 'js/missions-wef.js']) assert.doesNotMatch(read(f), /(lightbar|\bbar)\.visible\s*=/, f);
});
