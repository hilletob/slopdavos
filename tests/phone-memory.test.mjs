// What the phone keeps in compact form: lists by cell, the survey's trees, shared points, scenery built only when near
import assert from 'node:assert/strict';
import test from 'node:test';
import { register } from 'node:module';
import { readFileSync } from 'node:fs';

register(`data:text/javascript,${encodeURIComponent("export async function resolve(s, c, next) { return s === 'three/webgpu' ? { url: 'data:text/javascript,export const StaticDrawUsage = 1;', shortCircuit: true } : next(s, c); }")}`);
const { CellLists } = await import('../js/cell-lists.js');
const { packTrees, unpackTrees } = await import('../js/tree-list.js');
const { pointsOf, sharedPoints } = await import('../js/flat-points.js');
const { createNearParts } = await import('../js/near-parts.js');
const { ignoresUv } = await import('../js/gpu-memory.js');

test('a row of cells gives back each cell its own, in the order they came', () => {
  const put = [[7, 1], [-3, 2], [7, 3], [1e9, 4], [-3, 5], [7, 1]], L = new CellLists((add) => { for (const p of put) add(...p); });
  assert.equal(L.size, 3);
  assert.deepEqual([...L.get(7)], [1, 3, 1]);
  assert.deepEqual([...L.get(-3)], [2, 5]);
  assert.deepEqual([...L.get(1e9)], [4]);
  assert.equal(L.get(8), undefined);
  assert.equal(L.slot(8), -1);
  assert.ok(L.has(-3) && !L.has(3));
  assert.deepEqual([...new CellLists(() => {}).keys()], []);
});

test('the trees come out of their file as they went in', () => {
  const t = { trees: [[-12.3, 4567.8, 12.5, 1], [-12.4, 4567.8, 0, -1], [9999.9, -14000.1, 31, 0]], shrubs: [[0, 0, 1.2, 0]], areas: [{ kind: 'open', rings: [[1.5, -2.5, 3, 4, -5.1, 6], [0, 0, 1, 1, 2, 0]] }] };
  const back = unpackTrees(packTrees(t).buffer);
  assert.deepEqual([...back.trees], t.trees);
  assert.deepEqual([...back.shrubs], t.shrubs);
  assert.deepEqual(back.areas.map((a) => ({ kind: a.kind, rings: a.rings.map((r) => [...r]) })), t.areas);
  assert.equal(back.trees.filter(([, , h]) => h > 10).length, 2);
  assert.throws(() => packTrees({ trees: [], shrubs: [], areas: [{ kind: 'jungle', rings: [] }] }), /jungle/);
});

test('the points of a row are made once, and anew where the row was changed', () => {
  const row = [1, 2, 3, 4], a = sharedPoints(row);
  assert.deepEqual(a, pointsOf(row));
  assert.equal(sharedPoints(row), a);
  row[2] = 5;
  assert.deepEqual(sharedPoints(row), [{ x: 1, z: 2 }, { x: 5, z: 4 }]);
  row.splice(0, 2);
  assert.deepEqual(sharedPoints(row), [{ x: 5, z: 4 }]);
});

test('a part is built when one comes near, the nearest first, and goes again behind', () => {
  let t = 0; const came = [], went = [], gone = [];
  const near = createNearParts({ now: () => t, onAdded: (o, c) => came.push(c[0]), onRemoved: (o, c) => went.push(c[0]) }), into = new Set();
  const thing = (name) => ({ objects: [{ name, removeFromParent() { into.delete(this); }, traverse() {} }], colliders: [name] });
  for (const [name, x] of [['a', 0], ['b', 1000], ['c', 1100]]) near.add({ name, box: { minX: x, maxX: x + 10, minZ: 0, maxZ: 10 }, reach: 200, into, build: () => thing(name), gone: () => gone.push(name) });
  near.prime(50, 5);
  assert.deepEqual(near.standing(), ['a']);
  assert.deepEqual(near.colliders(), ['a']);
  near.update({ x: 1150, z: 5 });
  assert.deepEqual(near.standing(), ['c'], 'one at a time, the nearest');
  near.update({ x: 1150, z: 5 });
  assert.deepEqual(near.standing(), ['c'], 'not twice in a moment');
  t += 300; near.update({ x: 1150, z: 5 });
  assert.deepEqual(near.standing(), ['b', 'c']);
  assert.deepEqual([came, went, gone, into.size], [['a', 'c', 'b'], ['a'], ['a'], 2]);
  t += 300; near.update({ x: 1340, z: 5 });
  assert.deepEqual(near.standing(), ['c'], 'b is past its reach and a third more, c not yet');
});

test('only a material that reads no texture coordinates lets them go', () => {
  const plain = { isMeshStandardNodeMaterial: true, userData: {}, colorNode: null, map: null };
  assert.ok(ignoresUv(plain));
  assert.ok(!ignoresUv({ ...plain, map: { isTexture: true } }));
  assert.ok(!ignoresUv({ ...plain, colorNode: { isNode: true } }));
  assert.ok(ignoresUv({ ...plain, colorNode: { isNode: true }, userData: { noUv: true } }));
  assert.ok(!ignoresUv(undefined));
  // (who says so of itself has no uv() in what it is drawn with)
  const src = readFileSync(new URL('../js/tsl-materials.js', import.meta.url), 'utf8');
  for (const f of ['RoadSurface', 'Sidewalk', 'Curb', 'ParkLawn', 'Water']) {
    const from = src.indexOf(`function create${f}Material(`), body = src.slice(from, src.indexOf('\n}\n', from));
    assert.ok(from > 0 && body.length > 200 && !/\buv\(/.test(body), f);
  }
});
