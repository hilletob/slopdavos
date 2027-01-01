// The RhB's overhead line (js/rail-overhead.js) on its surveyed supports (js/rail-masts-data.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { ASIDE, CONTACT_WIRE, buildOverheadLine, overheadLinePlan } from '../js/rail-overhead.js';
import { LEVEL_CROSSINGS } from '../js/level-crossings-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { RAIL_SUPPORTS } from '../js/rail-masts-data.js';

const { masts, beams, holds, spans, wires, feeders } = overheadLinePlan();
// (each piece of a span: the contact wire, then the catenary wire; the droppers stand upright)
const contact = spans.map(({ a, b }) => [a.x, a.y + CONTACT_WIRE, a.z, b.x, b.y + CONTACT_WIRE, b.z]);
const toLine = (x, z, [ax, az, bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1e-9))); return Math.hypot(ax + dx * t - x, az + dz * t - z); };
const tracks = DAVOS_DATA.railways.filter((r) => r.kind === 'narrow_gauge' && !r.tunnel).flatMap((r) => Array.from({ length: r.pts.length / 2 - 1 }, (_, i) => r.pts.slice(i * 2, i * 2 + 4)));

test('most supports are surveyed, and every mast stands at the level of its track', () => {
  assert.ok(RAIL_SUPPORTS.length > 380 && beams.filter((b) => b.surveyed).length > 380, `${beams.filter((b) => b.surveyed).length} of ${beams.length}`);
  assert.ok(masts.length > 850 && masts.length < 1200, `${masts.length} masts`);
  for (const m of masts) assert.ok(Math.abs(m.base - m.rail) < 3, `mast at ${m.x.toFixed(1)}, ${m.z.toFixed(1)}: foot ${(m.base - m.rail).toFixed(2)} m from the rails`);
  for (const m of masts) for (const t of tracks) assert.ok(toLine(m.x, m.z, t) > 1.3, `mast at ${m.x.toFixed(1)}, ${m.z.toFixed(1)} in a track`);
});

test('the contact wire lies over the track, in the curves too', () => {
  let worst = 0, off = 0, n = 0;
  for (const [ax, , az, bx, , bz] of contact) for (let k = 0; k <= 20; k++) {
    const x = ax + ((bx - ax) * k) / 20, z = az + ((bz - az) * k) / 20, d = Math.min(...tracks.filter((t) => Math.min(t[0], t[2]) < x + 9 && Math.max(t[0], t[2]) > x - 9).map((t) => toLine(x, z, t)));
    worst = Math.max(worst, d); n++; if (d > ASIDE) off++;
  }
  assert.ok(worst < 0.7, `${worst.toFixed(2)} m beside the track`); // (the pantograph's head reaches 0.74 m to a side)
  assert.ok(off / n < 0.005, `${off} of ${n} over ${ASIDE} m`);
  assert.ok(Math.max(...spans.map((s) => s.b.s - s.a.s)) < 70);
});

test('in the stations a gantry or a long arm holds several tracks', () => {
  for (const name of ['Davos Platz', 'Davos Dorf', 'Davos Wolfgang', 'Davos Frauenkirch', 'Davos Glaris', 'Davos Wiesen']) {
    const s = DAVOS_DATA.stations.find((q) => q.name === name && !/Parsenn/.test(q.name)), wide = beams.filter((b) => b.parts.some((p) => p.tracks.length > 1) && Math.hypot(b.masts[0].x - s.x, b.masts[0].z - s.z) < 250);
    assert.ok(wide.length >= 1, name);
  }
  assert.ok(beams.filter((b) => b.parts.some((p) => p.kind === 'lattice')).length > 10);
});

test('the wire keeps its height at the edge of the underpass at Davos Platz and under the street bridges', () => {
  const near = (x, z, r) => contact.filter((s) => toLine(x, z, [s[0], s[2], s[3], s[5]]) < r);
  // the track lies on the slab at -19.75, the ground beneath it is the underpass at -23.8
  const slab = near(-345.7, 148.2, 1);
  assert.ok(slab.length >= 1);
  for (const s of slab) for (const y of [s[1], s[4]]) assert.ok(Math.abs(y - (-19.75 + 4.95 + 0.11)) < 1, `contact wire at ${y.toFixed(2)}`);
  // the street's bridge lies 5.4 m over the track at -83.5
  for (let i = 0; i < wires.length; i += 3) if (Math.hypot(wires[i] + 3330.8, wires[i + 2] - 5082.3) < 3) assert.ok(wires[i + 1] < -78, `a wire at ${wires[i + 1].toFixed(2)}, over the bridge`);
});

test('the contact wire runs on over the level crossings', () => {
  for (const c of LEVEL_CROSSINGS.crossings) {
    const best = Math.min(...contact.map((s) => toLine(c.x, c.z, [s[0], s[2], s[3], s[5]])));
    assert.ok(best < 1.2, `the wire is ${best.toFixed(1)} m from the crossing ${c.x.toFixed(0)}, ${c.z.toFixed(0)}`);
  }
});

test('it is built: every part finite, the wires over the track', () => {
  const group = new THREE.Group(), scene = new THREE.Scene();
  scene.add(group);
  buildOverheadLine(group);
  const names = new Set();
  let parts = 0;
  group.traverse((o) => { if (o.name) names.add(o.name); if (o.isInstancedMesh) { parts += o.count; assert.ok(o.instanceMatrix.array.every(Number.isFinite), o.name); } if (o.isLineSegments) assert.ok(o.geometry.attributes.position.array.every(Number.isFinite)); });
  for (const b of beams) for (const p of b.parts) assert.ok(Math.hypot(p.to[0] - p.from[0], p.to[1] - p.from[1]) > 1, 'an arm of no length');
  for (const n of ['RhB masts', 'RhB mast arms', 'RhB mast parts', 'RhB mast rods', 'RhB insulators', 'RhB overhead wires']) assert.ok(names.has(n), n);
  assert.ok(parts < 19000, `${parts} parts`);
  assert.ok(feeders.length > 6000 && holds.length > 600);
  for (const { a, b } of spans) assert.ok(a.sling > a.y + CONTACT_WIRE && b.sling > b.y + CONTACT_WIRE);
});
