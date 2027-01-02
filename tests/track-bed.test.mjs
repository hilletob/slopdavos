// The railway's bed (tools/smooth-carriageway.mjs `tracks`) and what is laid on it (js/trams.js): level across, the ground
// nowhere over the ballast.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { wellInMap } from '../js/davos-frame.js';
import { TERRAIN, deckHeight, groundHeight } from '../js/terrain.js';
import { buildTrackBed, buildTrackBedCalmly } from '../js/trams.js';
import { rectRegion } from '../js/quality.js';

const inside = (x, z, by = 16) => wellInMap(x, z, by);

test('the ground under the tracks lies level across', () => {
  let metres = 0, aslant = 0;
  for (const r of DAVOS_DATA.railways) {
    if (r.kind !== 'narrow_gauge' || r.bridge || r.tunnel) continue;
    for (let i = 2; i < r.pts.length; i += 2) {
      const [ax, az, bx, bz] = r.pts.slice(i - 2, i + 2), L = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s < L; s++) {
        const x = ax + ((bx - ax) * s) / L, z = az + ((bz - az) * s) / L, ux = (bx - ax) / L, uz = (bz - az) / L;
        if (!inside(x, z) || Number.isFinite(deckHeight(x, z))) continue;
        metres++;
        const c = groundHeight(x, z);
        if ([-1.4, -0.7, 0.7, 1.4].some((o) => Math.abs(groundHeight(x - uz * o, z + ux * o) - c) > 0.12)) aslant++;
      }
    }
  }
  assert.ok(metres > 20000, `${metres} m of track`);
  // (most of it between the switches of Filisur's yard: tracks 4 to 6 m apart on levels of their own, finer than the ground's 4 m grid)
  assert.ok(aslant < 140, `${aslant} m of it aslant (380 m before the bed was laid level, 340 m in Filisur alone)`);
});

test('no ground comes up through the ballast or over the rails', () => {
  let covered = 0;
  for (const root of buildTrackBed()) root.traverse((o) => {
    const p = o.geometry?.attributes?.position, ix = o.geometry?.index;
    if (!p) return;
    for (let i = 0; i < (ix ? ix.count : p.count); i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => (ix ? ix.getX(i + k) : i + k));
      const x = (p.getX(a) + p.getX(b) + p.getX(c)) / 3, z = (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3;
      if (!inside(x, z) || Number.isFinite(deckHeight(x, z))) continue;
      if (groundHeight(x, z) > (p.getY(a) + p.getY(b) + p.getY(c)) / 3) covered += Math.abs((p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a)) - (p.getX(c) - p.getX(a)) * (p.getZ(b) - p.getZ(a))) / 2;
    }
  });
  assert.ok(covered < 2, `${covered.toFixed(1)} m2 of ground over the track (370 m2 before)`);
});

test('the track bed of a cell built a few pieces at a time is the one built at once', async () => {
  const region = rectRegion(0, 500, -500, 0); // (a straight of 884 m among them, one piece in the data)
  const shape = (roots) => { const out = []; for (const root of roots) root.traverse((o) => { if (o.isMesh) out.push([...o.geometry.attributes.position.array]); }); return out; };
  let waits = 0;
  const calm = await buildTrackBedCalmly(region, async () => { waits++; }, 0);
  assert.ok(waits > 20, `${waits} breaks`);
  assert.deepEqual(shape(calm), shape(buildTrackBed(region)));
});
