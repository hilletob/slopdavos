// The Hofstrasse's underpass beneath the tracks (js/underpass-parts.js) on the real street and ground
import assert from 'node:assert/strict';
import test from 'node:test';
import './helpers/dom-stub.mjs';
import { UNDERPASS, besideLine, onLid, rampLine, underpassParts } from '../js/underpass-parts.js';
const { DAVOS_DATA } = await import('../js/davos-geodata.js');
const { groundHeight } = await import('../js/terrain.js');

const u = DAVOS_DATA.underpasses[0], parts = underpassParts(u, DAVOS_DATA.roads, groundHeight), solid = parts.filter((p) => p.solid);
const inside = (p, x, z, m = 0) => { const dx = x - p.x, dz = z - p.z; return Math.abs(dx * p.ux + dz * p.uz) < p.L / 2 + m && Math.abs(-dx * p.uz + dz * p.ux) < p.W / 2 + m; };
const line = [...rampLine(u, DAVOS_DATA.roads, 0, 18).reverse(), ...rampLine(u, DAVOS_DATA.roads, 1, 18)];

test('the carriageway is free from ramp to ramp, over its whole width and a lorry high', () => {
  let looked = 0;
  for (const off of [-2.6, -1.3, 0, 1.3, 2.6]) {
    const l = besideLine(line, off);
    for (let i = 1; i < l.length; i++) for (let k = 0; k <= 20; k++) {
      const x = l[i - 1][0] + (l[i][0] - l[i - 1][0]) * k / 20, z = l[i - 1][1] + (l[i][1] - l[i - 1][1]) * k / 20, y = groundHeight(x, z);
      looked++;
      for (const p of parts) if (p.mat !== 'kerb' && inside(p, x, z)) assert.ok(p.y0 > y + 3.6 || p.y1 < y + 0.1, `${p.mat} at ${x.toFixed(1)} / ${z.toFixed(1)}, ${off} m beside the middle: ${p.y0.toFixed(1)}..${p.y1.toFixed(1)} over ${y.toFixed(1)}`);
    }
  }
  assert.ok(looked > 200);
});
test('beside the opening the trench is closed at both ends, up to the lid', () => {
  for (const end of [0, 1]) for (let v = -u.left + 0.3; v < u.right; v += 0.5) {
    if (Math.abs(v) < u.half + UNDERPASS.verge) continue;
    const s = end ? (v > u.corner.v ? u.corner.s : u.len) : 0;
    const x = u.ax + u.ux * s - u.uz * v, z = u.az + u.uz * s + u.ux * v;
    assert.ok(solid.some((p) => inside(p, x, z, 0.01) && p.y0 < groundHeight(x, z) && p.y1 > u.y - 0.6), `open at ${s.toFixed(0)} / ${v.toFixed(1)}`);
  }
});
test('the walls follow the ramp to the south until its own walls take over', () => {
  const wings = parts.filter((p) => p.mat === 'wall' && p.solid && Math.abs(p.ux * u.uz - p.uz * u.ux) > 0.05);
  assert.ok(wings.length >= 6, `${wings.length}`);
  assert.ok(Math.min(...wings.map((p) => p.z)) < 661, 'as far as the street walls begin');
  assert.ok(wings.every((p) => p.y1 <= u.y + 0.5));
});
test('the ways over it lie on the lid as long as they are on it, and nothing of theirs reaches down into the street', () => {
  let over = 0;
  for (const r of [...DAVOS_DATA.roads, ...DAVOS_DATA.railways]) {
    if (!r.bridge || !r.ys) continue;
    for (let i = 2; i < r.pts.length; i += 2) for (let k = 0; k <= 20; k++) {
      const f = k / 20, x = r.pts[i - 2] + (r.pts[i] - r.pts[i - 2]) * f, z = r.pts[i - 1] + (r.pts[i + 1] - r.pts[i - 1]) * f, y = r.ys[i / 2 - 1] + (r.ys[i / 2] - r.ys[i / 2 - 1]) * f;
      if (!onLid(u, x, z, 0.3)) continue;
      over++; assert.ok(Math.abs(y - u.y) < 0.15, `${r.name || r.id}: ${y.toFixed(2)} on a lid at ${u.y}`);
    }
  }
  assert.ok(over > 20, `${over}`);
});
