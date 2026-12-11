import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DORF_UMGEBUNG, allParts, balconyDepth, building, coveredHeight, onWall, outwardRing, partAt, pointInRing, ringArea2, ringDistance, wallFrame
} from '../js/bhf-dorf-umgebung-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { BUS_BAY_MARKS } from '../js/bus-bays.js';
import { GIPFELI_HOTELS } from '../js/missions-data-local.js';
import { PICKUP, ESCORT_SEED } from '../js/missions-data-wef.js';
import { HELDSTAB, QUAD, QUAD_START } from '../js/missions-data-rural.js';
import { groundHeight } from '../js/terrain.js';

const walls = (ring) => { const r = outwardRing(ring); return r.map((a, i) => wallFrame(a, r[(i + 1) % r.length])); };
/** The distance of a point from a polyline given flat ([x, z, …]) */
function lineDistance(flat, x, z) {
  let d = Infinity;
  for (let i = 0; i + 3 < flat.length; i += 2) {
    const ax = flat[i], az = flat[i + 1], dx = flat[i + 2] - ax, dz = flat[i + 3] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    d = Math.min(d, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return d;
}
const outlines = () => DORF_UMGEBUNG.buildings.map((b) => b.outline);

test('the volumes: outlines of some size, walls facing out, the floors adding up to the surveyed heights', () => {
  for (const p of allParts()) {
    assert.ok(p.ring.length >= 4 && Math.abs(ringArea2(p.ring)) / 2 > 10, `${p.id}: an outline of some size`);
    const ring = outwardRing(p.ring);
    const g = Math.min(...ring.map(([x, z]) => groundHeight(x, z)));
    assert.ok(p.top > g + 4 && p.top < g + 21, `${p.id}: its roof ${p.top} over the ground ${g}`);
    for (const F of walls(p.ring)) {
      if (F.len < 2) continue;
      assert.ok(!pointInRing(p.ring, ...onWall(F, F.len / 2, 0.2)), `${p.id}: a wall facing in`);
    }
    if (p.skin === 'plaster' || p.skin === 'grey') {
      assert.ok(p.line <= p.top && p.top - p.line < 1.2, `${p.id}: the floors end under its roof`);
      assert.ok(p.storey >= 2.6 && p.storey <= 3.6 && p.bay >= 2.2 && p.bay <= 3.2);
    }
  }
  // the DacCapo: five floors of 2.7 m over the shops on the block, one on the wing, four on the stack, all from 5.2
  for (const p of building('daccapo').parts) {
    const n = Math.round((p.line - p.shop.from) / p.storey);
    assert.ok(Math.abs(p.line - n * p.storey - p.shop.from) < 1e-9, `${p.id}: whole floors over the shops`);
  }
  assert.deepEqual(building('daccapo').parts.map((p) => Math.round((p.line - p.shop.from) / p.storey)), [5, 1, 4]);
  // the white house: its upper two floors over the platform annex's roof
  const house = building('platform-house').parts[0], annex = building('platform-house').parts[1];
  assert.ok(house.line - 2 * house.storey < annex.top && house.line - 2 * house.storey + 0.95 > annex.top);
  // the grey flats: six floors from the street, the end block four
  assert.equal(Math.round((building('grey-flats').parts[0].line - 2.0) / 3), 6);
  assert.equal(Math.round((building('grey-end').parts[0].line - 2.3) / 3), 4);
});

test('the player\'s outlines: one per house, round its volumes; a metre out of every outer wall is outside them', () => {
  const ids = DORF_UMGEBUNG.buildings.map((b) => b.osm);
  assert.equal(new Set(ids).size, ids.length);
  for (const b of DORF_UMGEBUNG.buildings) {
    assert.ok(DAVOS_DATA.buildings.some((d) => d.id === b.osm), `${b.osm} is a building of the map`);
    assert.ok(ringArea2(b.outline) !== 0);
    // every corner of its volumes in or at its outline; every corner of the outline at one of its volumes
    for (const p of b.parts) for (const [x, z] of p.ring) assert.ok(pointInRing(b.outline, x, z) || ringDistance(b.outline, x, z) < 0.7, `${p.id}: ${x}, ${z} outside the outline`);
    for (const [x, z] of b.outline) assert.ok(b.parts.some((p) => pointInRing(p.ring, x, z) || ringDistance(p.ring, x, z) < 0.5), `${b.id}: the outline's ${x}, ${z} off the volumes`);
  }
  // (lesson: a metre before each outer wall the player must stand free, half a metre clear of any outline)
  for (const p of allParts()) {
    for (const F of walls(p.ring)) {
      if (F.len < 2) continue;
      for (const t of [0.25, 0.5, 0.75]) {
        const [x, z] = onWall(F, F.len * t, 1.0);
        if (partAt(x, z)) continue; // (an inner wall: another volume before it)
        // (in a narrow inner corner the volumes' own walls come nearer: the outline no nearer than they)
        const walled = Math.min(...allParts().map((q) => ringDistance(q.ring, x, z)));
        for (const o of outlines()) {
          assert.ok(!pointInRing(o, x, z), `${p.id}: ${x.toFixed(1)}, ${z.toFixed(1)} a metre out lies in an outline`);
          assert.ok(ringDistance(o, x, z) > Math.min(0.48, walled - 0.1), `${p.id}: ${x.toFixed(1)}, ${z.toFixed(1)} too close to an outline`);
        }
      }
    }
  }
});

test('what is drawn on the walls lies on them: the AVIA front, the hall\'s door, the Heineken board, the balconies', () => {
  const H = building('goods-hall'), avia = H.parts.find((p) => p.id === 'avia'), hall = H.parts.find((p) => p.id === 'hall');
  const isWall = (p, a, b) => p.ring.some((q, i) => { const r = p.ring[(i + 1) % p.ring.length]; const n = (u, v) => Math.hypot(u[0] - v[0], u[1] - v[1]) < 0.06; return (n(q, a) && n(r, b)) || (n(q, b) && n(r, a)); });
  const A = H.aviaFront, F = wallFrame(A.a, A.b);
  assert.ok(isWall(avia, A.a, A.b) && !pointInRing(avia.ring, ...onWall(F, F.len / 2, 0.3)), 'the AVIA front: a wall of the block, facing out');
  assert.ok(F.n[0] < -0.7, 'facing the tracks (west)');
  assert.ok(A.letters.s > 0 && A.letters.s + A.letters.w < F.len && A.letters.y1 < avia.top - avia.cornice.h);
  for (const [s, half] of A.slits) assert.ok(s - half > A.letters.s + A.letters.w - 0.01 || A.slitY[1] < A.letters.y0);
  for (const s of A.small) assert.ok(s + A.smallHalf < F.len - 0.3);
  const W = wallFrame(H.hallFront.a, H.hallFront.b);
  assert.ok(isWall(hall, H.hallFront.a, H.hallFront.b) && W.n[0] < -0.7, 'the hall\'s track side');
  for (const [s, half] of [...H.hallFront.doors, H.hallFront.louvre]) assert.ok(s - half > 0.5 && s + half < W.len - 0.5);
  // the Heineken board on the west front, between the ground floor's windows and the first floor's
  const He = building('heineken'), hp = He.parts[0], S = He.sign, SF = wallFrame(S.a, S.b);
  assert.ok(isWall(hp, S.a, S.b) && SF.n[0] < -0.9);
  assert.ok(S.at * SF.len - S.w / 2 > 0.5 && S.at * SF.len + S.w / 2 < SF.len - 0.5);
  const k = hp.storey / DORF_UMGEBUNG.storey, foot1 = hp.line - 2 * hp.storey;
  assert.ok(S.y0 > foot1 - hp.storey + 2.4 * k && S.y1 < foot1 + 0.95 * k, 'between the rows of windows');
  // the mansard: its top ring inside the eaves, point by point
  for (const [x, z] of He.mansard.ring) assert.ok(pointInRing(hp.ring, x, z));
  // the DacCapo's balconies: on the block's faces over the wing (south-east) and on its south-west end
  const D = building('daccapo'), block = D.parts[0];
  const withBalconies = walls(block.ring).filter((W2) => W2.len > 1.2 && balconyDepth(D.balconies.zone, W2, D.balconies.maxDepth) >= 0.6);
  assert.ok(withBalconies.length >= 4);
  assert.ok(withBalconies.some((W2) => W2.n[0] < -0.7) && withBalconies.some((W2) => W2.n[1] > 0.5), 'on the south-west end and the south-east faces');
  for (const y of D.balconies.floors) assert.ok(y > D.parts[1].top && y + D.balconies.rail < block.top - 1);
  // the white house's balcony on its south end over the low annex
  const Bc = building('platform-house').balcony, BF = wallFrame(Bc.a, Bc.b);
  assert.ok(BF.n[1] > 0.7 && Bc.to < BF.len && Bc.floors.every((y) => y > building('platform-house').parts[2].top));
});

test('the signs sit on the DacCapo\'s shop fronts near their businesses; the atlas\' cells apart', async () => {
  const D = building('daccapo');
  for (const S of D.signs) {
    // a shop wall (an outer wall of the DacCapo at the ground) within reach of the business
    let best = Infinity;
    for (const p of D.parts) for (const F of walls(p.ring)) {
      if (F.len < S.w + 0.4 || coveredHeight(p, F) > p.shop.from) continue;
      best = Math.min(best, lineDistance([F.a[0], F.a[1], ...onWall(F, F.len)], ...S.at));
    }
    assert.ok(best < 2.5, `${S.key}: ${best.toFixed(1)} m from a shop front`);
  }
  const { ATLAS } = await loadModule();
  const cells = Object.entries(ATLAS);
  for (const [k, [x, y, w, h]] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= 1024 && y + h <= 512, `${k} inside the atlas`);
  for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
    const [, a] = cells[i], [, b] = cells[j];
    assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1], `${cells[i][0]} and ${cells[j][0]} overlap`);
  }
  for (const S of [...D.signs, { key: 'avia' }, { key: 'heineken' }]) assert.ok(ATLAS[S.key], `${S.key}: a cell`);
});

test('the neighbours kept: the tracks\' clearance, the bus bays, the roads, the missions\' places', async () => {
  const { group } = await built(false);
  // every vertex up to 4.5 m over the ground at least 2.2 m from the tracks' centrelines, a metre from the bus bays
  const rails = DAVOS_DATA.railways.filter((r) => r.pts.some((v, i) => i % 2 === 0 && v > 800 && v < 1050));
  let n = 0;
  for (const m of group.children) {
    const p = m.geometry.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      const [x, y, z] = [p[i], p[i + 1], p[i + 2]];
      if (y - groundHeight(x, z) > 4.5) continue;
      n++;
      for (const r of rails) assert.ok(lineDistance(r.pts, x, z) >= 2.2, `${m.name}: ${x.toFixed(1)}, ${z.toFixed(1)} on the track ${r.id}`);
      for (const b of BUS_BAY_MARKS) assert.ok(lineDistance(b, x, z) > 4, `${m.name}: ${x.toFixed(1)}, ${z.toFixed(1)} in a bus bay`);
    }
  }
  assert.ok(n > 100);
  // the roads' carriageways stay clear of the outlines
  for (const r of DAVOS_DATA.roads) {
    if (!['secondary', 'residential'].includes(r.kind)) continue;
    for (const o of outlines()) for (const [x, z] of o) assert.ok(lineDistance(r.pts, x, z) > r.width / 2 + 0.5, `${r.name}: ${x}, ${z} on the road`);
  }
  // the missions' places: none in an outline, their zones clear of the walls (the Montana's stop on the road reached
  // 7.0 m to OSM's corner of the DacCapo, 6.7 m to the surveyed one: half a metre of slack)
  const places = [
    { ...GIPFELI_HOTELS.find((h) => h.id === 'montana').road, what: 'the gipfeli\'s Montana stop' },
    { ...PICKUP, what: 'the escort\'s pickup' },
    { ...QUAD_START, r: 2, what: 'the quad\'s start' }, { ...QUAD.finish, what: 'the quad\'s finish' },
    { x: ESCORT_SEED[0], z: ESCORT_SEED[1], r: 2, what: 'the escort\'s lane' }
  ];
  for (const P of places) for (const o of outlines()) {
    assert.ok(!pointInRing(o, P.x, P.z), `${P.what} in an outline`);
    assert.ok(ringDistance(o, P.x, P.z) >= P.r - 0.5, `${P.what}: its zone (${P.r} m) reaches a wall (${ringDistance(o, P.x, P.z).toFixed(1)} m)`);
  }
  // (Heldstab's house is the one across the Bahnhofstrasse, not one of these)
  for (const o of outlines()) assert.ok(!pointInRing(o, HELDSTAB.x, HELDSTAB.z));
});

async function loadModule() {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  return import('../js/bhf-dorf-umgebung.js');
}
async function built(simple) {
  const THREE = await import('three/webgpu');
  const { QUALITY } = await import('../js/quality.js');
  const mod = await loadModule();
  const was = QUALITY.simpleMaterials;
  QUALITY.simpleMaterials = simple;
  try { const scene = new THREE.Scene(); return mod.buildBhfDorfUmgebung(scene); } finally { QUALITY.simpleMaterials = was; }
}

test('the houses in Node: seven meshes, every vertex finite, every normal of unit length, the colliders free-standing', async () => {
  const { SHOP_EXCLUSIONS } = await import('../js/shops.js');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { group, colliders } = await built(false);
  assert.equal(group.userData.terrain, 'absolute');
  assert.deepEqual(group.children.map((m) => m.name.replace('Bhf Dorf ', '')).sort(), ['decal', 'glass', 'grey', 'hall', 'plaster', 'roof', 'trim']);
  for (const m of group.children) {
    const p = m.geometry.attributes.position.array, nr = m.geometry.attributes.normal.array;
    assert.ok(p.length > 0);
    for (let i = 0; i < p.length; i++) assert.ok(Number.isFinite(p[i]), `${m.name}: a vertex`);
    for (let i = 1; i < p.length; i += 3) assert.ok(p[i] > -6 && p[i] < 22, `${m.name}: a height of ${p[i]}`);
    // (a quad with two equal corners gets no normal: its triangles go black)
    for (let i = 0; i < nr.length; i += 3) assert.ok(Math.abs(Math.hypot(nr[i], nr[i + 1], nr[i + 2]) - 1) < 1e-3, `${m.name}: a normal of length ${Math.hypot(nr[i], nr[i + 1], nr[i + 2])}`);
    const col = m.geometry.attributes.color;
    if (col) assert.equal(col.count, m.geometry.attributes.position.count);
  }
  // the dock and the canopy's two posts, outside the registered outlines but for the dock's edge at the hall
  assert.equal(colliders.length, 3);
  for (const c of colliders) {
    for (const k of ['minX', 'maxX', 'minZ', 'maxZ', 'baseY', 'minY', 'maxY']) assert.ok(Number.isFinite(c[k]), k);
    assert.ok(c.maxY > c.minY && c.obb.hx > 0 && c.obb.hz > 0);
  }
  for (const c of colliders.slice(1)) for (const o of outlines()) assert.ok(!pointInRing(o, c.obb.cx, c.obb.cz), 'a post outside the walls');
  // registered: the outlines; the DacCapo's businesses left to its own lettering
  for (const b of DORF_UMGEBUNG.buildings) assert.deepEqual(SURVEYED_FOOTPRINTS.get(b.osm), [b.outline]);
  for (const s of building('daccapo').signs) if (s.shop) assert.ok(SHOP_EXCLUSIONS.has(s.shop));
});

test('the phone\'s profile: SIMPLE_SKINS and the atlas only', async () => {
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  const simple = new Set();
  const orig = {};
  for (const k of Object.keys(SIMPLE_SKINS)) { orig[k] = SIMPLE_SKINS[k]; SIMPLE_SKINS[k] = (...a) => { const m = orig[k](...a); simple.add(m); return m; }; }
  try {
    const { group } = await built(true);
    assert.equal(group.children.length, 7);
    for (const m of group.children) {
      const mat = m.material;
      const decal = mat.opacityNode && mat.transparent && !mat.emissiveNode && !mat.roughnessNode;
      const plain = !mat.colorNode && !mat.emissiveNode && !mat.roughnessNode && !mat.normalNode && !mat.positionNode;
      assert.ok(simple.has(mat) || decal || plain, `${m.name}: a full shader on the phone`);
    }
  } finally { Object.assign(SIMPLE_SKINS, orig); }
});
