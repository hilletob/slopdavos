import { GROUND, along } from '../js/laret-station-data.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { groundHeight } from '../js/terrain.js';
import { STATIONS, frameOf, onWall, outwardRing, partOf, pointInRing, ringArea2, roofY, station, trackDistance, wallFrame, wallTop, wallTopAt } from '../js/rhb-stations-data.js';

// The compass bearing a wall faces (0 north, 90 east; z is south)
const bearing = (F) => ((Math.atan2(F.n[0], -F.n[1]) * 180) / Math.PI + 360) % 360;
const COMPASS = { n: 0, nne: 22.5, ne: 45, ese: 112.5, e: 90, se: 135, s: 180, ssw: 202.5, sw: 225, w: 270, wnw: 292.5, nw: 315 };
const facing = (name) => COMPASS[name] ?? COMPASS[{ wn: 'w', ws: 'w', es: 'e', en: 'e', door: 'ese', annexEse: 'ese', annexNne: 'nne', nEast: 'n', nShed: 'n', sShed: 's', sEast: 's', bay: 'n', jut: 'w', back: 'e' }[name]];
const angle = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
// The survey's tops: Wolfgang's block, the chalets' ridges
const SURVEY_TOP = { wolfgang: 76.8, frauenkirch: -43.1, glaris: -93.7, monstein: -201.6, filisur: -470.61 };
const segDist = (p, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
};
const ringDist = (ring, p) => Math.min(...ring.map((a, i) => segDist(p, a, ring[(i + 1) % ring.length])));

test('the five stations: outlines of some size, walls facing out, the named walls on their parts facing their names', () => {
  assert.deepEqual(STATIONS.map((s) => s.id), ['wolfgang', 'frauenkirch', 'glaris', 'monstein', 'filisur']);
  for (const st of STATIONS) {
    for (const p of st.parts) {
      assert.ok(Math.abs(ringArea2(p.ring)) / 2 > 10, `${st.id} ${p.id}: an outline of some size`);
      const ring = outwardRing(p.ring);
      for (let i = 0; i < ring.length; i++) {
        const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
        if (F.len < 0.5) continue;
        const [x, z] = onWall(F, F.len / 2, 0.2);
        assert.ok(!pointInRing(p.ring, x, z), `${st.id} ${p.id} wall ${i} faces out`);
      }
    }
    for (const w of Object.keys(st.walls)) {
      assert.ok(partOf(st, w), `${st.id} ${w}: a wall of one of its parts`);
      assert.ok(angle(bearing(frameOf(st, w)), facing(w)) < 30, `${st.id} ${w} faces ${Math.round(bearing(frameOf(st, w)))}°`);
    }
  }
});

test('the roofs: over every wall, no higher than the survey; Wolfgang\'s low hip, the chalets\' gables', () => {
  for (const st of STATIONS) {
    let top = -Infinity;
    for (const p of st.parts) {
      for (const t of p.roof) for (const q of t) top = Math.max(top, q[1]);
      const ring = outwardRing(p.ring);
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length];
        for (const [, y] of wallTop(p.roof, a, b, 0.2)) assert.ok(Number.isFinite(y) && y - st.floor > 2.5, `${st.id} ${p.id} wall ${i}: under its roof (${y})`);
        // (the roof reaches out over every corner: eaves; not the annex's wall on the house)
        if (p.against && p.against.some((q) => Math.hypot(q[0] - a[0], q[1] - a[1]) < 0.02) && p.against.some((q) => Math.hypot(q[0] - b[0], q[1] - b[1]) < 0.02)) continue;
        const F = wallFrame(a, b), [x, z] = onWall(F, 0.05, 0.25);
        assert.ok(roofY(p.roof, x, z) !== null, `${st.id} ${p.id}: an eave over wall ${i}`);
      }
    }
    assert.ok(top <= SURVEY_TOP[st.id] + 0.01 && top > SURVEY_TOP[st.id] - 0.5, `${st.id}: its top ${top}`);
  }
  // Wolfgang: eaves at 9 m over the platform, the ridge 0.55 m over them
  const w = station('wolfgang');
  assert.ok(Math.abs(wallTopAt(w, 'se', 3.6) - w.floor - 8.96) < 0.1);
  // the chalets' gables: the gable's middle well over its sides
  for (const [id, wall] of [['frauenkirch', 'sw'], ['glaris', 's'], ['monstein', 'ese']]) {
    const st = station(id), F = frameOf(st, wall);
    assert.ok(wallTopAt(st, wall, F.len / 2) > wallTopAt(st, wall, 0.1) + 0.9, `${id}: a gable`);
  }
});

test('the openings, signs and machines: on their walls, under the roof, over the plinth, none over another', () => {
  for (const st of STATIONS) {
    const boxes = [];
    for (const o of st.openings) {
      const F = frameOf(st, o.wall), half = o.w / 2 + 0.07 + (o.sh === 'open' ? o.w / 2 : 0);
      assert.ok(o.s - half >= 0.1 && o.s + half <= F.len - 0.1, `${st.id} ${o.wall} ${o.s}: within its wall`);
      const top = Math.min(wallTopAt(st, o.wall, o.s - half), wallTopAt(st, o.wall, o.s + half));
      assert.ok(st.floor + o.y1 + 0.3 < top, `${st.id} ${o.wall} ${o.s}: under the roof`);
      assert.ok(o.y0 >= st.plinth - 0.01 || (st.own && o.door), // (Filisur's doors: level with the platform)
        `${st.id} ${o.wall} ${o.s}: over the plinth`);
      // the windows' sills over the ground along their wall (the slope at Frauenkirch)
      if (!o.door) for (const t of [-half, 0, half]) { const [x, z] = onWall(F, o.s + t, 0.5); assert.ok(st.floor + o.y0 - 0.15 > groundHeight(x, z) + 0.2, `${st.id} ${o.wall} ${o.s}: over the ground`); }
      boxes.push({ wall: o.wall, s0: o.s - half, s1: o.s + half, y0: o.y0 - 0.15, y1: o.y1 + 0.08, what: `opening ${o.s}` });
    }
    for (const sg of st.signs) {
      const F = frameOf(st, sg.wall);
      assert.ok(sg.s0 >= 0.05 && sg.s1 <= F.len - 0.05 && sg.y1 > sg.y0, `${st.id} ${sg.key}: on its wall`);
      if (!sg.out || sg.out < 0.5) boxes.push({ wall: sg.wall, s0: sg.s0, s1: sg.s1, y0: sg.y0, y1: sg.y1, what: sg.key });
    }
    for (const m of st.machines) boxes.push({ wall: m.wall, s0: m.s - 0.36, s1: m.s + 0.36, y0: 0, y1: 1.85, what: 'machine' });
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j];
        if (a.wall !== b.wall) continue;
        const clash = a.s0 < b.s1 && b.s0 < a.s1 && a.y0 < b.y1 && b.y0 < a.y1;
        assert.ok(!clash, `${st.id} ${a.wall}: ${a.what} and ${b.what} overlap`);
      }
    }
    for (const b of st.benches) { const F = frameOf(st, b.wall); assert.ok(b.s0 >= 0 && b.s1 <= F.len && b.s1 - b.s0 > 1, `${st.id} bench`); }
  }
});

test('the outlines registered for the walls: one union a station, holding its parts; a metre out of every wall is free', async () => {
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  await import('../js/rhb-stations.js');
  for (const st of STATIONS) {
    const rings = SURVEYED_FOOTPRINTS.get(st.osm);
    assert.ok(rings && rings.length === 1, `${st.id}: one outline`);
    const b = DAVOS_DATA.buildings.find((x) => x.id === st.osm);
    assert.ok(b, `${st.osm} is an OpenStreetMap building`);
    const [ring] = rings;
    // each part inside (its walls' middles a hair in)
    for (const p of st.parts) {
      const r = outwardRing(p.ring);
      for (let i = 0; i < r.length; i++) {
        const F = wallFrame(r[i], r[(i + 1) % r.length]);
        if (F.len < 0.5) continue;
        const [x, z] = onWall(F, F.len / 2, -0.1);
        assert.ok(pointInRing(ring, x, z), `${st.id} ${p.id}: inside the outline`);
      }
    }
    // a metre out of every wall of 2 m and more: outside, and more than the player's radius from it
    const o = outwardRing(ring);
    for (let i = 0; i < o.length; i++) {
      const F = wallFrame(o[i], o[(i + 1) % o.length]);
      if (F.len < 2) continue;
      for (const t of [0.25, 0.5, 0.75]) {
        const p = onWall(F, F.len * t, 1);
        assert.ok(!pointInRing(ring, p[0], p[1]) && ringDist(ring, p) > 0.48, `${st.id} wall ${i}: free a metre out`);
      }
    }
    // the streamed volume left out: the survey's batch within its exclusion, near the outline
    for (const e of st.exclude) assert.ok(ringDist(ring, [e.x, e.z]) < 6 || pointInRing(ring, e.x, e.z));
  }
  // (Wolfgang's slabs at the platform's height, batches 2 and 7, stay: their centre lies outside the exclusion)
  const w = station('wolfgang').exclude[0];
  assert.ok(Math.hypot(1815.7 - w.x, -4079.5 - w.z) > w.r);
});

test('the track stays clear: everything up to 4.5 m 2.2 m and more from its middle; the stops\' platforms free', () => {
  const R = DAVOS_DATA.railways;
  const far = (x, z, what) => { const d = trackDistance(R, x, z); assert.ok(d >= 2.2, `${what}: ${d.toFixed(2)} m from the track`); };
  for (const st of STATIONS) {
    for (const p of st.parts) {
      const r = outwardRing(p.ring);
      for (let i = 0; i < r.length; i++) {
        const F = wallFrame(r[i], r[(i + 1) % r.length]);
        for (let s = 0; s <= F.len; s += 0.25) far(...onWall(F, s), `${st.id} ${p.id} wall ${i}`);
        // (the corners' log ends)
        far(...onWall(F, -0.16, 0.16), `${st.id} corner`);
      }
    }
    for (const c of st.canopies || []) { const F = frameOf(st, c.wall); for (let s = c.s0; s <= c.s1; s += 0.25) far(...onWall(F, s, c.out), `${st.id} canopy`); }
    for (const b of st.balconies || []) { const F = frameOf(st, b.wall); for (const s of [b.s0, b.s1]) far(...onWall(F, s, b.out + 0.25), `${st.id} balcony`); }
    for (const b of st.benches) { const F = frameOf(st, b.wall); for (const s of [b.s0, b.s1]) far(...onWall(F, s, b.out + 0.45), `${st.id} bench`); }
    for (const m of st.machines) { const F = frameOf(st, m.wall); for (const s of [m.s - 0.36, m.s + 0.36]) far(...onWall(F, s, m.out + 0.46), `${st.id} machine`); }
    for (const sg of st.signs) { const F = frameOf(st, sg.wall); far(...onWall(F, sg.s0, (sg.out ?? 0) + 0.1), `${st.id} ${sg.key}`); }
  }
  // the stops (DAVOS_DATA.stations, where js/rhb.js halts the trains): the track beside them and 1.6 m to each side (the
  // doors) outside the station's outline
  for (const st of STATIONS) {
    const stop = DAVOS_DATA.stations.find((s) => s.name === st.name);
    assert.ok(stop, st.name);
    let best = null;
    for (const r of R) {
      const p = r.pts;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const a = [p[i], p[i + 1]], b = [p[i + 2], p[i + 3]], dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz;
        const t = Math.max(0, Math.min(1, ((stop.x - a[0]) * dx + (stop.z - a[1]) * dz) / L)), q = [a[0] + t * dx, a[1] + t * dz];
        const d = Math.hypot(stop.x - q[0], stop.z - q[1]);
        if (!best || d < best.d) best = { d, q, n: [-dz / Math.sqrt(L), dx / Math.sqrt(L)] };
      }
    }
    for (const k of [-1.6, 0, 1.6]) {
      const x = best.q[0] + best.n[0] * k, z = best.q[1] + best.n[1] * k;
      assert.ok(!st.ground.some((r) => pointInRing(r, x, z)), `${st.id}: the train's side ${k} free`);
    }
  }
});

test('the RhB driver\'s mission starts at Wolfgang\'s stop: its train stands on the track beside the station, clear of it', async () => {
  const { WOLFGANG } = await import('../js/missions-data-fun.js');
  const w = station('wolfgang');
  // (the start is the stop's point, inside the station as OSM maps it; the mission seats the player in the train's cab,
  // js/missions-fun.js, which stands on the track: 3.5 m and more from the walls)
  const d = trackDistance(DAVOS_DATA.railways, WOLFGANG.x, WOLFGANG.z);
  assert.ok(d < 8, 'the stop by the track');
  for (const p of w.parts) for (const q of p.ring) assert.ok(trackDistance(DAVOS_DATA.railways, q[0], q[1]) > 3.4);
});

async function build(simple) {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { QUALITY } = await import('../js/quality.js');
  const was = QUALITY.simpleMaterials;
  QUALITY.simpleMaterials = simple;
  try {
    const { buildRhbStations } = await import('../js/rhb-stations.js');
    return buildRhbStations(new THREE.Scene());
  } finally { QUALITY.simpleMaterials = was; }
}

test('the stations in Node: five meshes over the four up the valley, Filisur\'s own, every vertex finite, every normal unit length, heights within the survey\'s', async () => {
  const { group, colliders } = await build(false);
  assert.equal(group.userData.terrain, 'absolute');
  assert.deepEqual(group.children.map((m) => m.name).sort(), [...['decal', 'glass', 'light', 'pool', 'sheet', 'soffit', 'tiles', 'trim', 'wall'].map((n) => `RhB station Filisur ${n}`), ...['decal', 'light', 'pool', 'sheet', 'soffit', 'trim'].map((n) => `RhB station Laret ${n}`), 'RhB stations decal', 'RhB stations glass', 'RhB stations roof', 'RhB stations trim', 'RhB stations wall']);
  assert.ok(group.children.length <= 20);
  assert.ok(colliders.length > 40); // (the piers, posts, benches on Filisur's platforms)
  for (const c of colliders) assert.ok([c.minX, c.maxX, c.minZ, c.maxZ, c.baseY, c.maxY].every(Number.isFinite) && c.maxY > c.baseY);
  let tris = 0;
  for (const m of group.children) {
    const p = m.geometry.attributes.position, n = m.geometry.attributes.normal;
    assert.ok(p.count > 0);
    tris += p.count / 3;
    for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
    for (let i = 0; i < n.count; i++) assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 1e-3, `${m.name}: a normal of unit length`);
    // each vertex near one station, within its heights (the plinths' feet under the ground, the roofs' tops)
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (m.name.startsWith('RhB station Laret')) { const [u, w] = along(x, z); assert.ok(u > -76 && u < 152 && w > -1 && w < 46 && y > GROUND - 1 && y < GROUND + 4.4, `${m.name}: a vertex at ${u}, ${w}, ${y}`); continue; }
      const st = STATIONS.find((s) => Math.hypot(x - s.parts[0].ring[0][0], z - s.parts[0].ring[0][1]) < (s.own ? 190 : 30));
      assert.ok(st, `${m.name}: a vertex by a station`);
      assert.ok(y > st.floor - 3 && y <= SURVEY_TOP[st.id] + (st.own ? 1.3 : 0.05), // (its chimneys)
        `${m.name}: a height of ${y} at ${st.id}`);
    }
  }
  assert.ok(tris < 19000, `${tris} triangles`);
});

test('the atlas: its cells within it, none over another', async () => {
  const { ATLAS } = await import('../js/rhb-stations.js');
  const cells = Object.entries(ATLAS);
  for (const [k, [x, y, w, h]] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= 1024 && y + h <= 512, k);
  for (let i = 0; i < cells.length; i++) {
    for (let j = i + 1; j < cells.length; j++) {
      const [, a] = cells[i], [, b] = cells[j];
      assert.ok(!(a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3]), `${cells[i][0]} / ${cells[j][0]}`);
    }
  }
  // every sign's key is a cell
  for (const st of STATIONS) for (const sg of st.signs) assert.ok(ATLAS[sg.key], sg.key);
});

test('on the phone: only SIMPLE_SKINS, the trim\'s vertex colours and the decals', async () => {
  // (SIMPLE_SKINS' materials marked as they are made, as .claude/skills/gebaeude-nach-foto/scripts/mobile-check.mjs does)
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  const saved = { ...SIMPLE_SKINS };
  for (const k of Object.keys(saved)) SIMPLE_SKINS[k] = (...a) => { const m = saved[k](...a); m.userData.simpleSkin = k; return m; };
  try {
    const { group } = await build(true);
    for (const m of group.children) {
      const mat = m.material;
      const decal = mat.opacityNode && mat.transparent && !mat.emissiveNode && !mat.roughnessNode;
      const plain = !mat.colorNode && !mat.emissiveNode && !mat.roughnessNode && !mat.normalNode && !mat.positionNode;
      assert.ok(mat.userData.simpleSkin || (/^RhB stations? .*decal$/.test(m.name) && decal) || (/^RhB stations? .*trim$/.test(m.name) && plain && mat.vertexColors), `${m.name}: a phone's material`);
    }
  } finally { Object.assign(SIMPLE_SKINS, saved); }
});
