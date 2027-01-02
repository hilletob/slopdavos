import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { buildSolarRoof } from '../js/solar-roof.js';
import { SURVEYED_FOOTPRINTS } from '../js/landmarks.js';
import { groundHeight } from '../js/terrain.js';

test('the sewage works\' solar roof: two meshes high over the ground, only its posts in the way', () => {
  const posts = SURVEYED_FOOTPRINTS.get('w1531317226');
  assert.ok(posts.length > 20);
  for (const r of posts) assert.ok(Math.hypot(r[0][0] - r[2][0], r[0][1] - r[2][1]) < 0.6);
  const { group } = buildSolarRoof(new THREE.Scene());
  assert.equal(group.children.length, 2);
  const panels = group.children.find((m) => /panels/.test(m.name)).geometry.attributes.position;
  assert.ok(panels.count / 3 < 2000);
  for (let i = 0; i < panels.count; i++) {
    const over = panels.getY(i) - groundHeight(panels.getX(i), panels.getZ(i));
    assert.ok(over > 4.5 && over < 8.5, `${over}`);
  }
});
