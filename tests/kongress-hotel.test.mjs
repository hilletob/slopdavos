import test from 'node:test';
import assert from 'node:assert/strict';
import { KONGRESS_HOTEL as K, hotelWall, onWall, pointInRing, roomFloors, wallFrame } from '../js/kongress-hotel-data.js';
import { groundHeight } from '../js/terrain.js';

test('the Kongress Hotel: its walls face out, the storeys end at the roof', () => {
  for (let i = 0; i < K.ring.length; i++) {
    const F = hotelWall(i);
    if (F.len > 1) assert.ok(!pointInRing(K.ring, ...onWall(F, F.len / 2, 0.2)) && pointInRing(K.ring, ...onWall(F, F.len / 2, -0.2)), `wall ${i}`);
  }
  const top = roomFloors().at(-1) + K.storey;
  assert.ok(Math.abs(top - 14.15) < 0.05, `the top storey's ceiling at ${top}: the measured roof`);
  // the Promenade's level before the entrance, the lawn before the restaurant's bow under the grey storeys' floor
  const F = wallFrame(K.base.ring[1], K.base.ring[2]);
  assert.ok(Math.abs(groundHeight(...onWall(F, F.len / 2, 1.5)) - K.street) < 0.6);
  const G = hotelWall(K.bow.wall);
  assert.ok(groundHeight(...onWall(G, G.len / 2, 2)) < K.bow.y0 - 2, 'the bow hangs over the lawn');
});

test('windows, loggias and the name lie on their walls and not over each other', () => {
  const taken = new Map();
  const put = (wall, a, b, what) => {
    const F = hotelWall(wall), list = taken.get(wall) || taken.set(wall, []).get(wall);
    assert.ok(a >= 0 && b <= F.len + 0.01, `${what} on wall ${wall}: ${a}–${b} of ${F.len.toFixed(1)}`);
    for (const [c, d] of list) assert.ok(b <= c + 0.01 || a >= d - 0.01, `${what} on wall ${wall} at ${a}`);
    list.push([a, b]);
  };
  for (const l of K.loggias) put(l.wall, l.from, l.to, 'loggia');
  for (const w of K.windows) put(w.wall, w.at - w.half, w.at + w.half, 'window');
  put(K.name.wall, K.name.at - K.name.w / 2, K.name.at + K.name.w / 2, 'name');
  put(K.name.wall, hotelWall(K.name.wall).len - K.name.stone, hotelWall(K.name.wall).len, 'stone');
  assert.ok(hotelWall(K.name.wall).n[0] > 0.6, 'the name faces up the Promenade');
  for (const [i, s, half, y0, y1] of K.low) assert.ok(s - half >= 0 && s + half <= hotelWall(i).len && y1 > y0 && y1 < K.floor);
});

test('the building in Node: finite, few meshes, the ground floor collides', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { buildKongressHotel } = await import('../js/kongress-hotel.js');
  const { group, colliders } = buildKongressHotel(new THREE.Scene());
  assert.equal(colliders.length, K.base.walls);
  assert.deepEqual(group.children.map((m) => m.name.replace('Kongress Hotel ', '')).sort(), ['decal', 'flag', 'glass', 'roof', 'trim', 'wall']);
  let high = -Infinity, tris = 0;
  for (const m of group.children) {
    const p = m.geometry.attributes.position;
    tris += p.count / 3;
    for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]));
    if (m.name.endsWith('roof')) for (let i = 1; i < p.array.length; i += 3) high = Math.max(high, p.array[i]);
  }
  assert.ok(tris < 14000, `${tris} triangles`);
  assert.ok(high > 16.5 && high < 17.6, `the lifts' head at ${high}`);
});
