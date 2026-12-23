import test from 'node:test';
import assert from 'node:assert/strict';
import { overheadLinePlan } from '../js/rhb.js';
import { LEVEL_CROSSINGS } from '../js/level-crossings-data.js';

const { masts, wires } = overheadLinePlan();
// (each span: the contact wire, the catenary wire and a dropper)
const spans = [];
for (let i = 0; i < wires.length; i += 18) spans.push(wires.slice(i, i + 6));

test('every mast of the overhead line stands at the level of its track', () => {
  assert.ok(masts.length > 400, `${masts.length} masts`);
  for (const m of masts) {
    const rail = m.wireY - 4.95 - 0.11;
    assert.ok(Math.abs(m.base - rail) < 1.5, `mast at ${m.x.toFixed(1)}, ${m.z.toFixed(1)}: foot ${(m.base - rail).toFixed(2)} m from the rails`);
  }
});

test('the wire keeps its height at the edge of the underpass at Davos Platz and under the street bridges', () => {
  const at = (x, z) => spans.flatMap((s) => [s.slice(0, 3), s.slice(3)]).filter((p) => Math.hypot(p[0] - x, p[2] - z) < 1);
  // the track lies on the slab at -19.75, the ground beneath it is the underpass at -23.8
  const slab = at(-345.7, 148.2);
  assert.ok(slab.length >= 2, 'both ways meet on the slab');
  for (const p of slab) assert.ok(Math.abs(p[1] - (-19.75 + 4.95 + 0.11)) < 0.1, `contact wire at ${p[1].toFixed(2)}`);
  // the street's bridge lies 5.4 m over the track at -83.5
  for (const p of at(-3330.8, 5082.3)) assert.ok(p[1] < -78, `contact wire at ${p[1].toFixed(2)}, over the bridge`);
});

test('the contact wire runs on over the level crossings', () => {
  for (const c of LEVEL_CROSSINGS.crossings) {
    let best = Infinity;
    for (const [ax, , az, bx, , bz] of spans) {
      const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((c.x - ax) * dx + (c.z - az) * dz) / (dx * dx + dz * dz || 1e-9)));
      best = Math.min(best, Math.hypot(ax + dx * t - c.x, az + dz * t - c.z));
    }
    // (in a curve the wire runs straight from mast to mast, beside the middle of the track)
    assert.ok(best < 2.5, `the wire is ${best.toFixed(1)} m from the crossing ${c.x.toFixed(0)}, ${c.z.toFixed(0)}`);
  }
});
