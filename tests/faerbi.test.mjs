import test from 'node:test';
import assert from 'node:assert/strict';
import { FAERBI, groundOutlines, hallBays, hallKind, insetRing, onWall, outwardRing, pointInRing, ringArea2, skylights, wallFrame } from '../js/faerbi-data.js';
import { FAERBI as MISSION } from '../js/missions-data-local.js';
import { groundHeight } from '../js/terrain.js';

const H = FAERBI.hall, O = FAERBI.office, A = FAERBI.annex;
const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
/** Is a → b (or b → a) a wall of the ring? */
const isWall = (ring, a, b) => ring.some((q, i) => { const r = ring[(i + 1) % ring.length]; return (near(q, a) && near(r, b)) || (near(q, b) && near(r, a)); });
const walls = (ring) => { const r = outwardRing(ring); return r.map((a, i) => [a, r[(i + 1) % r.length]]); };
const groundMax = (F, s0, s1) => { let hi = -Infinity; for (let s = s0; s <= s1 + 1e-9; s += 0.5) hi = Math.max(hi, groundHeight(...onWall(F, s, 0.6))); return hi; };

// a stand-in canvas for the builds in Node
const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };

test('the volumes: outlines of some size, the walls facing out, the heights as surveyed', () => {
  for (const [id, ring, min] of [['hall', H.ring, 2500], ['office', O.ring, 300], ['annex', A.ring, 20], ['tower', FAERBI.tower.ring, 40], ['canopy', FAERBI.canopy.ring, 15]]) {
    assert.ok(Math.abs(ringArea2(ring)) / 2 > min, `${id}: an outline of some size`);
    let out = 0, n = 0;
    for (const [a, b] of walls(ring)) {
      const F = wallFrame(a, b);
      if (F.len < 1.5) continue;
      n++;
      if (!pointInRing(ring, ...onWall(F, F.len / 2, 0.2))) out++;
    }
    assert.equal(out, n, `${id}: ${out} of ${n} walls face out`);
  }
  // the hall 13 m over its floor, the white block 2.9 m under its roof, the annex lower, the machine room over the hall
  assert.ok(Math.abs(H.top - H.floor - 12.95) < 0.1);
  assert.ok(O.top < H.top - 2.5 && A.top < O.top && FAERBI.tower.top > H.top + 2.5);
  assert.ok(O.roof < O.top && O.top - O.roof < 0.6, 'the parapet round the gravel roof');
  assert.ok(FAERBI.base < H.floor - 2);
  // the machine room stands on the hall's roof
  for (const [x, z] of FAERBI.tower.ring) assert.ok(pointInRing(H.ring, x, z));
  // the white block and the hall meet along the hall's west wall; the annex against the block's end
  assert.ok(isWall(O.ring, [-1201.2, 1387.8], [-1181.8, 1358.7]) && isWall(H.ring, [-1201.2, 1387.8], [-1181.8, 1358.7]));
  assert.ok(isWall(A.ring, [-1208.0, 1380.4], [-1207.3, 1383.7]) && isWall(O.ring, [-1208.0, 1380.4], [-1207.3, 1383.7]));
});

test('the floors at the entrance: a tall ground floor and the upper one to the parapet; the terrace\'s rail at the annex\'s top', () => {
  const E = wallFrame(FAERBI.end.a, FAERBI.end.b);
  const ground = groundMax(E, 0, E.len);
  assert.ok(ground > -31.6 && ground < -30.6, `the car park at ${ground}`);
  assert.ok(O.upper - ground > 4 && O.upper - ground < 5.5, 'the ground floor (the hall\'s foyer)');
  assert.ok(O.top - O.upper > 2.4 && O.top - O.upper < 3.2, 'the upper floor and the parapet');
  assert.ok(Math.abs(A.top - O.upper - FAERBI.canopy.rail) < 0.1, 'the terrace\'s parapet as high as the slab\'s rail');
  // the doors and windows within their walls and floors
  const en = FAERBI.end.entrance, d = FAERBI.end.door, nm = FAERBI.end.name;
  assert.ok(en.from > 0 && en.to < E.len && en.doors[0] > en.from && en.doors[1] < en.to && en.y1 < O.upper - FAERBI.canopy.thick - 0.5);
  assert.ok(en.y1 - ground > 2.3, 'the entrance a door high');
  assert.ok(d.from > 0 && d.y1 < O.top - 0.3 && d.y1 - O.upper > 1.9);
  assert.ok(nm.from >= d.to + 0.2 && nm.to <= E.len && nm.y0 > O.upper + 0.9 && nm.y1 < O.top - 0.1, 'the name beside the door, over the terrace\'s rail');
  const T = FAERBI.terraceWall, TF = wallFrame(T.a, T.b);
  assert.ok(T.window.from > 0.2 && T.window.to < TF.len - 0.2 && T.window.y0 > O.upper + 0.4 && T.window.y1 < O.top - 0.3, 'the window over the terrace');
});

test('the hall\'s fronts: white over the block, plain along the river, polycarbonate over the ground towards the car park and the north', () => {
  for (const [a, b] of [...H.white, ...H.plain]) assert.ok(isWall(H.ring, a, b), 'a wall of the hall');
  const kinds = { white: 0, plain: 0, glazed: 0 };
  for (const [a, b] of walls(H.ring)) {
    const F = wallFrame(a, b), k = hallKind(a, b);
    kinds[k]++;
    if (k === 'plain') assert.ok(F.n[0] > 0.5, 'the plain front faces the river (east-south-east)');
    if (k === 'glazed' && F.len > 30) assert.ok(Math.abs(F.n[1]) > 0.5, 'the long glazed fronts face south-south-west or north-north-east');
    // the bays cover the wall; a glazed bay's band starts over the highest ground in it
    const bays = hallBays(F.len);
    assert.ok(Math.abs(bays[0].from) < 1e-9 && Math.abs(bays.at(-1).to - F.len) < 1e-6);
    for (const bay of bays) assert.ok(bay.to - bay.from > 0.5 && bay.to - bay.from < H.bay * 1.5);
  }
  assert.deepEqual(kinds, { white: 4, plain: 1, glazed: 4 });
  // towards the car park the band is glazed all along (the ground under 30.5), on the north front over most of it
  const S = wallFrame([-1202.4, 1389.6], [-1171.4, 1410.2]);
  assert.ok(S.n[1] > 0.8);
  for (const bay of hallBays(S.len)) assert.ok(H.glazeTop - (groundMax(S, bay.from, bay.to) + 0.3) >= H.minGlaze);
  const N = wallFrame([-1134.7, 1355.0], [-1167.4, 1333.3]);
  assert.ok(N.n[1] < -0.8);
  const glazed = hallBays(N.len).filter((bay) => H.glazeTop - (groundMax(N, bay.from, bay.to) + 0.3) >= H.minGlaze);
  assert.ok(glazed.length >= hallBays(N.len).length - 2);
});

test('the white block\'s roof: the skylights inside it, clear of its parapet', () => {
  const S = O.skylights, { F, at } = skylights();
  assert.equal(at.length, S.rows.length * S.n);
  const inner = insetRing(O.ring, 0.4);
  for (const [x, z] of at) {
    const s = (x - F.a[0]) * F.u[0] + (z - F.a[1]) * F.u[1], o = (x - F.a[0]) * F.n[0] + (z - F.a[1]) * F.n[1];
    for (const [ds, dn] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const [px, pz] = onWall(F, s + ds * S.half[0], o + dn * S.half[1]);
      assert.ok(pointInRing(inner, px, pz), `a skylight's corner at ${px.toFixed(1)}, ${pz.toFixed(1)}`);
    }
  }
  // (the inset ring lies inside the outline)
  for (const [x, z] of insetRing(A.ring, 0.25)) assert.ok(pointInRing(A.ring, x, z));
});

test('the lettering: on its walls, clear of the ground and the roof\'s edge', () => {
  const L = FAERBI.longWall;
  assert.ok(isWall(O.ring, L.a, L.b));
  const F = wallFrame(L.a, L.b);
  assert.ok(F.n[0] < -0.7, 'the long wall faces the meadow (west-north-west)');
  for (const d of [L.name, L.town]) {
    assert.ok(d.from >= 0 && d.to <= F.len && d.y1 < O.roof);
    assert.ok(d.y0 > groundMax(F, d.from, d.to) + 1.5, 'over the meadow');
  }
  assert.ok(L.town.from >= L.name.to, 'side by side');
  // the name's aspect as its atlas cell's (no stretched letters)
  return import('../js/faerbi.js').then(({ ATLAS }) => {
    const aspect = (c) => c[2] / c[3];
    assert.ok(Math.abs((L.name.to - L.name.from) / (L.name.y1 - L.name.y0) / aspect(ATLAS.long) - 1) < 0.08);
    assert.ok(Math.abs((L.town.to - L.town.from) / (L.town.y1 - L.town.y0) / aspect(ATLAS.town) - 1) < 0.08);
    const nm = FAERBI.end.name;
    assert.ok(Math.abs((nm.to - nm.from) / (nm.y1 - nm.y0) / aspect(ATLAS.end) - 1) < 0.08);
    // the cells inside the atlas, none overlapping
    const cells = Object.values(ATLAS);
    for (const [x, y, w, h] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= 1024 && y + h <= 512);
    for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
      const [a, b] = [cells[i], cells[j]];
      assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1], 'cells apart');
    }
  });
});

test('the tennis mission\'s door: before the entrance under the slab, free of the walls, reachable from its start', () => {
  const door = MISSION.door, start = MISSION.start;
  for (const ring of [...groundOutlines(), FAERBI.canopy.ring]) {
    assert.ok(!pointInRing(ring, door.x, door.z), 'the door outside');
    // the walk from the start to the door crosses no wall
    for (let t = 0; t <= 1.0001; t += 0.02) assert.ok(!pointInRing(ring, start.x + (door.x - start.x) * t, start.z + (door.z - start.z) * t), `the walk at ${t}`);
  }
  // within a few steps of the entrance's glass
  const E = wallFrame(FAERBI.end.a, FAERBI.end.b), en = FAERBI.end.entrance;
  const [ex, ez] = onWall(E, (en.doors[0] + en.doors[1]) / 2, 0);
  assert.ok(Math.hypot(door.x - ex, door.z - ez) < 4, `the doors ${Math.hypot(door.x - ex, door.z - ez).toFixed(1)} m from it`);
  // the door's spot at least a body's width off every wall (the player stands there)
  for (const ring of groundOutlines()) for (const [a, b] of walls(ring)) {
    const F = wallFrame(a, b);
    const s = (door.x - a[0]) * F.u[0] + (door.z - a[1]) * F.u[1];
    if (s < 0 || s > F.len) continue;
    const o = (door.x - a[0]) * F.n[0] + (door.z - a[1]) * F.n[1];
    assert.ok(Math.abs(o) > 0.5, 'off the wall');
  }
});

test('the building in Node: every vertex finite, eight meshes, the outlines registered, no colliders of its own', async () => {
  const THREE = await import('three/webgpu');
  const { buildFaerbi } = await import('../js/faerbi.js');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  assert.deepEqual(SURVEYED_FOOTPRINTS.get(FAERBI.osm), groundOutlines());
  const scene = new THREE.Scene();
  const { group, colliders } = buildFaerbi(scene);
  assert.equal(colliders.length, 0);
  assert.equal(group.userData.terrain, 'absolute');
  const names = group.children.map((m) => m.name).sort();
  assert.deepEqual(names, ['Färbi clad', 'Färbi decal', 'Färbi glass', 'Färbi plaster', 'Färbi poly', 'Färbi roof', 'Färbi roofHall', 'Färbi trim']);
  for (const m of group.children) {
    const p = m.geometry.attributes.position;
    assert.ok(p.count > 0);
    for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
    for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] >= FAERBI.base - 0.01 && p.array[i] < FAERBI.tower.top + 0.2, `${m.name}: a height of ${p.array[i]}`);
    for (const k of ['uv', 'normal']) for (const v of m.geometry.attributes[k].array) assert.ok(Number.isFinite(v));
  }
});

test('the phone\'s build: only SIMPLE_SKINS, the plain trim and the decal', async () => {
  const THREE = await import('three/webgpu');
  const { QUALITY } = await import('../js/quality.js');
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  const { buildFaerbi } = await import('../js/faerbi.js');
  const made = new Set();
  const saved = { ...SIMPLE_SKINS };
  for (const k of Object.keys(saved)) SIMPLE_SKINS[k] = (...a) => { const m = saved[k](...a); made.add(m); return m; };
  const was = QUALITY.simpleMaterials;
  QUALITY.simpleMaterials = true;
  try {
    const { group } = buildFaerbi(new THREE.Scene());
    let tris = 0;
    for (const m of group.children) {
      const mat = m.material;
      tris += m.geometry.attributes.position.count / 3;
      const decal = mat.opacityNode && mat.transparent && !mat.emissiveNode && !mat.roughnessNode;
      const procedural = mat.colorNode || mat.emissiveNode || mat.roughnessNode || mat.metalnessNode || mat.normalNode;
      assert.ok(made.has(mat) || decal || !procedural, `${m.name}: a full shader on the phone`);
    }
    assert.ok(tris < 12000, `${tris} triangles`);
  } finally {
    QUALITY.simpleMaterials = was;
    Object.assign(SIMPLE_SKINS, saved);
  }
});
