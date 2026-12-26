// The two solaria of the Schatzalp (js/schatzalp-solarien.js, -data.js): the streamed roofs they stand in for and those
// they must leave, their walls down to the ground and up to the measured roofs, the joints with the hotel.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SCHATZALP as HOTEL, partAt } from '../js/schatzalp-data.js';
import { HOTEL_DROP, SOLARIEN, coverAt, onWall, pointInRing, wallsOf } from '../js/schatzalp-solarien-data.js';
import { settleY } from '../js/house-settle.js';
import { HOUSE_SETTLE } from '../js/house-settle-data.js';
import { groundHeight } from '../js/terrain.js';
import { lonLatToWorld } from '../js/davos-frame.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';

const noop = () => {};
const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
const [west, east] = SOLARIEN.houses;

test('the exclusions take exactly the pavilions\' roofs out of the tiles', async () => {
  const { parseB3dm } = await import('../js/swissbuildings3d.js');
  // (with the low annexe's roof, which js/clavadeleralp-data.js takes out with the covered way behind it)
  const { BURIED } = await import('../js/clavadeleralp-data.js');
  const low = BURIED.find((b) => b.id === 'w425943697').exclude, all = [...SOLARIEN.houses.flatMap((h) => h.exclude), ...low], hit = {};
  for (const u of ['1741/1015', '1742/1015', '1741/1014', '1742/1016']) {
    const b = fs.readFileSync(new URL(`../data/swissbuildings3d/tiles/11/${u}.b3dm`, import.meta.url));
    const t = parseB3dm(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)).batchTable;
    hit[u] = t.Latitude.map((lat, i) => { const w = lonLatToWorld(t.Longitude[i], lat); return all.some((e) => Math.hypot(w.x - e.x, w.z - e.z) <= e.r) ? i : -1; }).filter((i) => i >= 0);
  }
  // (19, 20: the hotel; 11, 17, 21: its neighbours; the tile 1742/1015: 0 and 3 the covered way, 2 the funicular's station)
  assert.deepEqual(hit, { '1741/1015': [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 18, 22], '1742/1015': [0, 3], '1741/1014': [], '1742/1016': [] });
});

test('the walls: closed round each house, joined to the hotel', () => {
  // the hotel's roofs as js/house-settle.js leaves them
  const annex = HOTEL.parts.find((p) => p.id === 'annex-south');
  const region = HOUSE_SETTLE.schatzalp.find((r) => r.ring.length === annex.ring.length && r.ring[0][0] === annex.ring[0][0] && r.ring[1][0] === annex.ring[1][0]);
  assert.ok(Math.abs(settleY(region.map, annex.top) - (annex.top - HOTEL_DROP)) < 0.05);
  for (const h of SOLARIEN.houses) for (const p of h.parts) for (const { F, pieces } of wallsOf(h, p)) {
    // every stretch is a wall, or lies against a volume at least as high
    for (let s = 0.1; s < F.len; s += 0.2) {
      const [x, z] = onWall(F, s, 0.03), piece = pieces.find((q) => s >= q.s0 && s <= q.s1);
      assert.ok(piece || coverAt(h, p, x, z) >= p.top - 0.05, `${h.id} ${p.id}: a hole at ${x.toFixed(1)} ${z.toFixed(1)}`);
    }
  }
  // the west wing ends in the hotel's wall, not before it and not deep in it
  const end = west.parts[0].ring.filter(([x]) => x > -1243);
  assert.equal(end.length, 2);
  for (const [x, z] of end) { assert.ok(partAt(x, z), 'reaches the hotel'); assert.ok(!partAt(x - 0.25, z), 'no more than 25 cm into it'); }
  // the east wing over the annex's front (its roof lower than the wing's): no free gap between them
  const wing = east.parts[0];
  for (let x = -1143; x < -1136.6; x += 0.5) for (let z = -578; z < -574; z += 0.25) assert.ok(pointInRing(wing.ring, x, z) || partAt(x, z), `${x} ${z}`);
  // the towers square, their tips over their middle
  for (const h of SOLARIEN.houses) for (const p of h.parts.filter((q) => q.apex)) {
    const len = p.ring.map((a, i) => Math.hypot(a[0] - p.ring[(i + 1) % 4][0], a[1] - p.ring[(i + 1) % 4][1]));
    assert.ok(Math.max(...len) - Math.min(...len) < 0.8 && p.apex - p.top > 2 && p.apex - p.top < 3);
  }
  assert.ok(DAVOS_DATA.buildings.some((b) => b.id === east.osm && b.name === 'Solarium Ost'));
});

test('clear of the terrace, the covered way and the rooms about', async () => {
  const { FONDUE_TABLE, SCHATZALP_ARRIVAL } = await import('../js/missions-data-fondue.js');
  const { TERRACE } = await import('../js/missions-data-jetpack.js');
  const rings = SOLARIEN.houses.flatMap((h) => h.parts.map((p) => p.ring));
  for (const q of [FONDUE_TABLE, SCHATZALP_ARRIVAL, TERRACE]) for (let k = 0; k < 8; k++) for (const r of [0, 3]) {
    assert.ok(rings.every((ring) => !pointInRing(ring, q.x + r * Math.cos(k * Math.PI / 4), q.z + r * Math.sin(k * Math.PI / 4))));
  }
  // (the covered way begins at the low annexe and stays free from there on)
  for (let x = -1121; x < -1108; x++) assert.ok(rings.every((ring) => !pointInRing(ring, x, -579.5)));
});

test('the building in Node: every wall from the ground to its roof, four meshes, the west one\'s colliders', async () => {
  const THREE = await import('three/webgpu');
  const { buildSchatzalpSolarien } = await import('../js/schatzalp-solarien.js');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  assert.equal(SURVEYED_FOOTPRINTS.get(east.osm).length, east.parts.length);
  const { group, colliders } = buildSchatzalpSolarien(new THREE.Scene());
  assert.equal(group.userData.terrain, 'absolute');
  assert.deepEqual(group.children.map((m) => m.name).sort(), ['boards', 'roof', 'tent', 'trim'].map((n) => `Schatzalp Solarien ${n}`));
  let triangles = 0;
  for (const m of group.children) {
    const a = m.geometry.attributes.position.array;
    triangles += a.length / 9;
    assert.ok(a.every(Number.isFinite), m.name);
    for (let i = 1; i < a.length; i += 3) assert.ok(a[i] > 300 && a[i] < 316.5, `${m.name}: a height of ${a[i]}`);
  }
  assert.ok(triangles < 4000, `${triangles} triangles`);
  // the free walls begin under the ground, everywhere along them
  const P = group.children.find((m) => m.name.endsWith('boards')).geometry.attributes.position;
  const low = new Map();
  for (let i = 0; i < P.count; i++) { const k = `${P.getX(i).toFixed(2)} ${P.getZ(i).toFixed(2)}`; low.set(k, Math.min(low.get(k) ?? Infinity, P.getY(i))); }
  for (const h of SOLARIEN.houses) for (const p of h.parts) for (const { F, pieces } of wallsOf(h, p)) for (const { s0, s1, over } of pieces) {
    if (over !== -Infinity) continue;
    for (const s of [s0, s1]) { const [x, z] = onWall(F, s); assert.ok(low.get(`${x.toFixed(2)} ${z.toFixed(2)}`) < groundHeight(x, z) - 0.3, `${h.id} ${p.id} floats at ${x} ${z}`); }
  }
  // roofs and tents face up
  for (const n of ['roof', 'tent']) { const N = group.children.find((m) => m.name.endsWith(n)).geometry.attributes.normal; for (let i = 0; i < N.count; i++) assert.ok(N.getY(i) > 0.3, n); }
  assert.ok(colliders.length > 8);
  for (const c of colliders) assert.ok(c.maxX < -1240 && c.baseY < 307 && c.maxY > 309 && Number.isFinite(c.obb.hx));
  // the phone: plain skins
  const { QUALITY } = await import('../js/quality.js');
  const was = QUALITY.simpleMaterials;
  QUALITY.simpleMaterials = true;
  try { for (const m of buildSchatzalpSolarien(new THREE.Scene()).group.children) assert.ok(!m.material.roughnessNode, m.name); } finally { QUALITY.simpleMaterials = was; }
});
