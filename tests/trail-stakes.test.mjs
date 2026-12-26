import assert from 'node:assert/strict';
import test from 'node:test';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { LOIPEN } from '../js/loipe-paths.js';
import { postSites } from '../js/loipen.js';
import { markerSites, winterTrails } from '../js/winter-hikes.js';

// The winter hiking trails' pink stakes and the Loipen's posts stand beside the streets they cross, not on them (one stood in the
// middle of the Mühlestrasse)
const STREET = /^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|service|living_street|pedestrian)/;
const streets = DAVOS_DATA.roads.filter((r) => STREET.test(r.kind) && !r.bridge && !r.tunnel);
const onStreet = ({ x, z }) => streets.find((r) => {
  for (let i = 0; i + 3 < r.pts.length; i += 2) {
    const [ax, az, bx, bz] = r.pts.slice(i, i + 4), dx = bx - ax, dz = bz - az, f = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    if (Math.hypot(ax + f * dx - x, az + f * dz - z) < r.width / 2 + 0.5) return true;
  }
  return false;
});

test('no stake of a winter trail and no post of a Loipe on a street', () => {
  const stakes = markerSites(winterTrails()).stakes, posts = postSites(LOIPEN);
  assert.ok(stakes.length > 850 && posts.length > 1300, `${stakes.length} stakes, ${posts.length} posts`);
  for (const [name, list] of [['stake', stakes], ['post', posts]]) {
    const bad = list.filter(onStreet).map((p) => `${p.x.toFixed(0)}/${p.z.toFixed(0)} ${onStreet(p).name || onStreet(p).id}`);
    assert.deepEqual(bad, [], `${name}s on a street`);
  }
});
