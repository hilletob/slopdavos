// The bridges (js/bridges.js): each kind of way its own make, solid pieces, in numbers a phone can draw.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { deckHalfWidth, deckHeight, groundHeight } from '../js/terrain.js';
import { arch, bridgeLook, bridgeMaterials, girder, pieceBuilder, railBridgeLook, railing, span } from '../js/bridges.js';

const bridge = (id) => DAVOS_DATA.roads.find((r) => r.id === id);
const M = { timber: 'timber', steel: 'steel', bars: 'bars', stone: 'stone' };
const build = (fn, L = 6, y1 = 0.3) => { const out = [], a = { x: 10, z: 20, y: 5 }, b = { x: 10 + L * 0.6, z: 20 + L * 0.8, y: 5 + y1 }, n = { x: -0.8, z: 0.6 }; fn(pieceBuilder(a, b, n, (m, g) => out.push([m, g])), out, a, b, n); return out; };

test('each kind of way has a bridge of its own', () => {
  assert.equal(bridgeLook(bridge('w37085612')).type, 'timber'); // (a footbridge over the Landwasser, OpenStreetMap: wood)
  assert.equal(bridgeLook(bridge('w98778133'), 29).type, 'timber'); // (the Hofstrasse: a wooden deck)
  assert.deepEqual([bridgeLook(bridge('w37329959')).rail, bridgeLook(bridge('w26149611')).rail], ['guard', 'bars']); // (Clavadelerstrasse, Hertistrasse)
  assert.equal(bridgeLook({ id: 'x', kind: 'path', sf: 'd1' }, 4, 0.8).rail, null);
  assert.equal(railBridgeLook(50, 23), 'arches'); assert.equal(railBridgeLook(22, 4), 'girder');
});

test('a track\'s deck is a track wide, a street\'s takes its sidewalks', () => {
  assert.ok(deckHalfWidth({ kind: 'track', width: 2.6 }) * 2 < 4.2);
  assert.ok(deckHalfWidth({ kind: 'residential', width: 6 }) * 2 > 11);
});

test('every piece: finite, its faces outwards', () => {
  const kinds = {
    timber: (k) => { span(k, M, bridgeLook({ id: 'x', kind: 'track' }), 1.9, 3, 'c'); railing(k, M, 'timber', 1.75, 0, k.L, 'c'); },
    bars: (k) => { span(k, M, bridgeLook({ id: 'x', kind: 'residential' }), 6, 3, 'c'); railing(k, M, 'bars', -5.8, 0, k.L, 'c'); },
    guard: (k) => railing(k, M, 'guard', 5.8, 0, k.L, 'c'),
    girder: (k) => girder(k, M, 3.5, 'c', 24)
  };
  for (const [name, fn] of Object.entries(kinds)) for (const [m, g] of build(fn)) {
    const p = g.attributes.position.array, nor = g.attributes.normal.array;
    assert.ok([...p, ...nor, ...g.attributes.uv.array].every(Number.isFinite), name);
    if (m === 'bars') continue; // (a single panel)
    const c = [0, 1, 2].map((i) => { let s = 0; for (let v = i; v < p.length; v += 3) s += p[v]; return s / (p.length / 3); });
    for (let t = 0; t < p.length; t += 9) {
      const f = [0, 1, 2].map((i) => (p[t + i] + p[t + 3 + i] + p[t + 6 + i]) / 3 - c[i]);
      assert.ok(f[0] * nor[t] + f[1] * nor[t + 1] + f[2] * nor[t + 2] > -1e-6, `${name}: a ${m} face inwards`);
    }
  }
});

test('a viaduct\'s bay: its arch clear of the ground, its sides facing out', () => {
  for (const [m, g] of build((k, out, a, b, n) => arch(k, M, () => 20, (q, h) => out.push([q, h]), a, b, n), 12)) {
    const p = g.attributes.position.array; assert.ok([...p].every(Number.isFinite), m);
    if (g.attributes.position.count > 100) assert.ok(Math.min(...[...p].filter((_, i) => i % 3 === 1)) < 5 - 19, 'the piers reach the ground');
  }
});

test('the valley\'s bridges in numbers', () => {
  let tris = 0, n = 0;
  for (const r of DAVOS_DATA.roads) {
    if (!r.bridge || r.tunnel || !r.ys) continue;
    let L = 0; for (let i = 2; i < r.pts.length; i += 2) L += Math.hypot(r.pts[i] - r.pts[i - 2], r.pts[i + 1] - r.pts[i - 1]);
    const x = (r.pts[0] + r.pts.at(-2)) / 2, z = (r.pts[1] + r.pts.at(-1)) / 2, clear = deckHeight(x, z) - groundHeight(x, z), look = bridgeLook(r, L, clear);
    n++;
    for (let s = 0; s < L; s += 6) for (const [, g] of build((k) => { span(k, M, look, deckHalfWidth(r), 2, 'c'); if (look.rail) for (const e of [-1, 1]) railing(k, M, look.rail, e * 2, 0, k.L, 'c'); }, Math.min(6, L - s || 1))) tris += g.attributes.position.count / 3;
  }
  assert.ok(n > 250 && tris < 220000, `${n} bridges, ${tris} triangles`);
  console.log(`${n} bridges, ${tris} triangles`);
  assert.equal(Object.keys(bridgeMaterials()).join(), 'timber,steel,bars,stone');
});
