// The ways cut under streets and railways (js/subways-data.js, js/subways.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/swissimage.js';
import { groundHeight, inOpening, openingsIn, surfaceHeight } from '../js/terrain.js';
import { COVER, SUBWAYS, floorIn, inQuad, layLeg, legCells, moundAt } from '../js/subways-data.js';
import { laidSubways, siteFaces } from '../js/subways.js';

const laid = laidSubways();

test('every way lies deep enough, falls no steeper than one can walk and comes out level with the ground', () => {
  assert.equal(new Set(SUBWAYS.map((s) => s.id)).size, SUBWAYS.length);
  for (const { site, legs } of laid) for (const { leg, stations, roof } of legs) {
    assert.ok(stations.length > 1, site.id);
    for (let i = 0; i < stations.length; i++) {
      const p = stations[i], q = stations[i + 1];
      for (const k of ['x', 'z', 'y', 'half', 'nx', 'nz']) assert.ok(Number.isFinite(p[k]), `${site.id} ${k}`);
      if (q) assert.ok(Math.abs(q.y - p.y) / (q.s - p.s) < (leg.steps ? 0.8 : 0.38), `${site.id}: ${((q.y - p.y) / (q.s - p.s)).toFixed(2)} at ${p.s.toFixed(1)} m`);
    }
    if (roof) assert.ok(leg.clear >= 2.1 && roof[1] > roof[0], site.id);
    // the open ends: at the ground, or on the platform
    if (leg.fixed) continue;
    for (const p of [stations[0], stations.at(-1)]) if (!p.roofed) assert.ok(Math.abs(p.y - groundHeight(p.x, p.z)) < 0.3, `${site.id}: ends ${(p.y - groundHeight(p.x, p.z)).toFixed(2)} m off the ground at ${p.x.toFixed(0)}/${p.z.toFixed(0)}`);
  }
});

test('one stands on the floor under a roof and on the ground over it', () => {
  for (const { site, legs } of laid) for (const { leg, stations, roof } of legs) {
    if (!roof) continue;
    const p = stations.filter((q) => q.roofed), m = p[p.length >> 1], under = surfaceHeight(m.x, m.z, m.y + 0.5);
    assert.ok(Math.abs(under - m.y) < 0.35, `${site.id}: ${under} for a floor of ${m.y}`);
    const top = Math.max(groundHeight(m.x, m.z), m.y + leg.clear + COVER), over = surfaceHeight(m.x, m.z, top + 1);
    assert.ok(over > m.y + leg.clear, `${site.id}: ${over} over a ceiling of ${m.y + leg.clear}`);
  }
});

test('the ground is open over the stairs, ramps and cuttings, and closed over the roofs', () => {
  for (const { site, legs } of laid) for (const { cells } of legs) for (const c of cells) {
    const x = (c.a.x + c.b.x) / 2, z = (c.a.z + c.b.z) / 2;
    if (c.cut) { assert.ok(inOpening(x, z), site.id); assert.ok(openingsIn(x - 1, x + 1, z - 1, z + 1).length, site.id); }
    for (const r of c.convex) assert.ok(r.length === 3 || r.length === 4);
  }
  assert.ok(!inOpening(-650, 470));
});

test('faces and colliders are finite, and no wall stands across the way', () => {
  for (const L of laid) {
    const F = siteFaces(L);
    for (const key of ['wall', 'wallLit', 'plain', 'plainLit', 'floor', 'light', 'bank']) for (const v of F[key].p) assert.ok(Number.isFinite(v), `${L.site.id} ${key}`);
    assert.ok(F.floor.p.length > 0);
    for (const c of F.colliders) for (const k of ['minX', 'maxX', 'minZ', 'maxZ', 'baseY', 'maxY']) assert.ok(Number.isFinite(c[k]), `${L.site.id} ${k}`);
    // along every way's middle line, a person's width free (but for the ends closed on purpose)
    for (const { leg, stations } of L.legs) stations.forEach((p, i) => {
      if ((i < 2 || i > stations.length - 3) && (leg.closed || leg.fixed)) return;
      for (const c of F.colliders) {
        const o = c.obb, dx = p.x - o.cx, dz = p.z - o.cz, u = Math.abs(dx * o.cs - dz * o.sn), v = Math.abs(dx * o.sn + dz * o.cs);
        assert.ok(u > o.hx + 0.3 || v > o.hz + 0.3 || c.maxY < p.y + 0.3 || c.baseY > p.y + 1.9, `${L.site.id}: a wall in the way at ${p.x.toFixed(1)}/${p.z.toFixed(1)}`);
      }
    });
  }
});

test('the meadow over the Palüdastrasse, and the helpers', () => {
  const { mound } = SUBWAYS.find((s) => s.id === 'palueda'), mid = [(mound.a[0] + mound.b[0]) / 2, (mound.a[1] + mound.b[1]) / 2];
  assert.equal(moundAt(mound, ...mid), mound.y);
  assert.ok(moundAt(mound, mid[0] + 30, mid[1]) < mound.y - 5);
  assert.ok(groundHeight(...mid) > 73.5);
  assert.ok(inQuad([[0, 0], [2, 0], [2, 2], [0, 2]], 1, 1) && !inQuad([[0, 0], [2, 0], [2, 2], [0, 2]], 3, 1));
  const leg = { pts: [[0, 0, -3], [10, 0, -3]], half: 1, roof: [[2, 0], [8, 0]], clear: 2.5, fixed: true }, L = layLeg(leg, () => 0), cells = legCells(L, leg, () => 0);
  assert.ok(cells.some((c) => c.roofed && !c.cut) && cells.some((c) => !c.roofed && c.cut));
  assert.equal(typeof floorIn, 'function');
});
