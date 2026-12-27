import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTunnels } from '../js/tunnels.js';
import { seehornColliders } from '../js/seehorn-gallery.js';
import { SEEHORN_GALLERY } from '../js/tunnel-profile.js';
import { getRhBTunnels, surfaceHeight, tunnelFloor, railTunnelHeight, constrainToTunnel, groundHeight } from '../js/terrain.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { railClearance } from '../js/rail-clearance.js';

const t = getRhBTunnels().find((q) => q.id === SEEHORN_GALLERY), beside = (s, side) => { const p = t.at(s); return { x: p.x - p.dz * side, z: p.z + p.dx * side, y: p.y }; };

test('the Seehorn gallery is roofed from portal to portal, its columns on the valley side, nothing in the train\'s way', () => {
  const group = buildTunnels({ add() {} }), v = group.children.find((m) => m.name === 'tunnels seehorn').geometry.attributes.position;
  const roofed = new Set();
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i), z = v.getZ(i), q = t.project(x, z, 6, true);
    if (!q) continue;
    const up = v.getY(i) - q.y;
    if (up > 5.8 && up < 7.2) roofed.add(Math.round(q.s / 4));
    assert.ok(q.distance > 1.9 || up > 5.5, `concrete ${q.distance.toFixed(1)} m beside the track, ${up.toFixed(1)} m up at ${q.s.toFixed(0)} m`);
  }
  assert.equal(roofed.size, Math.round(t.length / 4) + 1);
  assert.ok([...v.array].every(Number.isFinite));
});

test('one walks over it, through it and along its foot, each on a level of its own', () => {
  for (const s of [12, 40, 70]) {
    const over = beside(s, 1), foot = beside(s, -6), hill = beside(s, 6);
    assert.ok(surfaceHeight(over.x, over.z, over.y + 7) - over.y > 6.5, `on the roof at ${s}`);
    assert.ok(Math.abs(surfaceHeight(over.x, over.z, over.y + 0.1) - over.y) < 0.01, `on the track at ${s}`);
    assert.ok(!(tunnelFloor(foot.x, foot.z, foot.y) === tunnelFloor(foot.x, foot.z, foot.y)), `the path at ${s} is not in the gallery`);
    assert.ok(surfaceHeight(foot.x, foot.z, foot.y) < foot.y + 0.8, `the path at ${s} lies at the wall's foot`);
    assert.ok(surfaceHeight(hill.x, hill.z, hill.y + 8) - hill.y > 5.5, `the fill at ${s}`);
    assert.ok(Math.abs(railTunnelHeight(over.x, over.z) - over.y) < 0.2);
  }
  const p = beside(40, 2.9), pos = { x: p.x, y: p.y, z: p.z };
  assert.ok(constrainToTunnel(pos));
  assert.ok(seehornColliders().length > 25 && seehornColliders().every((c) => c.maxY > c.minY && Number.isFinite(c.minX)));
});

test('the track before the portals keeps its bed', () => {
  for (const id of ['w957218560', 'w956324780']) {
    const r = DAVOS_DATA.railways.find((q) => q.id === id), at = id === 'w957218560' ? r.pts.length - 2 : 0;
    const g = groundHeight(r.pts[at], r.pts[at + 1]);
    assert.ok(Math.abs(g - (at ? t.start : t.end)) < 0.15, `${id}: ${g.toFixed(2)}`);
  }
});

test('nothing grows on the railway', () => {
  const near = railClearance(DAVOS_DATA.railways);
  assert.ok(near(283.1, -390.8, 0.4), 'the "shrub" by the Hertistrasse');
  assert.ok(near(57.9, -196, 0.4));
  assert.ok(!near(278.3, -399, 0.8), 'the tree beside it stays');
});
