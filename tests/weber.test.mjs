import test from 'node:test';
import assert from 'node:assert/strict';
import { WEBER, annexRing, columnHalf, columnsOn, facesBack, frontOn, groundOutlines, onWall, outwardRing, partAt, pointInRing, ringArea2, wallFrame, wallStretches } from '../js/weber-data.js';
import { WEBER as MISSION } from '../js/missions-data-gipfeli.js';
import { groundHeight } from '../js/terrain.js';

const part = (id) => WEBER.parts.find((p) => p.id === id);
const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
/** Is a → b (or b → a) a wall of the ring? */
const isWall = (ring, a, b) => ring.some((q, i) => { const r = ring[(i + 1) % ring.length]; return (near(q, a) && near(r, b)) || (near(q, b) && near(r, a)); });
/** The distance of a point from a segment */
function segDist(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}
/** A point's distance from the nearest wall of the rings */
const wallDist = (rings, x, z) => Math.min(...rings.flatMap((r) => r.map((a, i) => segDist(x, z, a, r[(i + 1) % r.length]))));

test('the house\'s volumes: outlines of some size, the floors adding up to the surveyed heights', () => {
  for (const p of WEBER.parts) {
    assert.ok(p.ring.length >= 4 && Math.abs(ringArea2(p.ring)) / 2 > 20, `${p.id}: an outline of some size`);
    assert.ok(p.top > WEBER.base + 7, `${p.id}: its roof over the base`);
    assert.ok(p.line <= p.top && p.top - p.line < 1.0, `${p.id}: the floors end under its roof`);
    assert.ok(['pink', 'white', 'rose'].includes(p.skin));
  }
  // the block at its surveyed 13.45 over the Promenade (ground at −3.4): the shop's floor of 4.5–5 m, three floors over
  // it whose first starts under the shop wing's roof and whose windows clear it, the frieze over the top floor's windows
  const block = part('block'), ground = groundHeight(639.6, -1376.6);
  assert.ok(Math.abs(ground - -3.4) < 0.3, `the Promenade at ${ground}`);
  assert.equal(block.top, 13.45);
  const first = block.line - 3 * WEBER.storey;
  assert.ok(first - ground > 4.5 && first - ground < 5.0, `the shop's floor ${first - ground} m`);
  assert.ok(first <= WEBER.roof && first + WEBER.win.lo - 0.1 > WEBER.roof + 0.1, 'the first floor\'s sills over the shop\'s roof');
  assert.ok(block.line + WEBER.win.hi - WEBER.storey + 0.12 < WEBER.frieze.y0, 'the top windows under the frieze');
  assert.ok(WEBER.frieze.y1 <= WEBER.eave.y0 && WEBER.eave.y0 < block.top && WEBER.eave.y1 > block.top);
  // the shop wing one storey of about 5 m over the Promenade, the low parts behind it no higher (the photo)
  const wing = part('wing'), wg = groundHeight(630, -1360);
  assert.ok(wing.top - wg > 4.8 && wing.top - wg < 5.6, `the wing ${wing.top - wg} m`);
  for (const id of ['link', 'back']) assert.ok(part(id).top <= wing.top);
  assert.ok(block.top > part('garage').top && part('garage').top > wing.top);
});

test('the walls face outwards: a step out of a wall leaves the outline', () => {
  for (const p of WEBER.parts) {
    const ring = outwardRing(p.ring);
    let out = 0, walls = 0;
    for (let i = 0; i < ring.length; i++) {
      const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
      if (F.len < 2) continue;
      walls++;
      const [x, z] = onWall(F, F.len / 2, 0.2);
      if (!pointInRing(p.ring, x, z)) out++;
    }
    assert.equal(out, walls, `${p.id}: ${out} of ${walls} walls face out`);
  }
});

test('the shop fronts lie on their walls as the outward rings run them, their openings apart and under the shop\'s roof', () => {
  for (const f of WEBER.fronts) {
    const p = WEBER.parts.find((q) => isWall(q.ring, f.a, f.b));
    assert.ok(p, `${f.id}: a wall of a volume`);
    const ring = outwardRing(p.ring);
    assert.ok(ring.some((q, i) => near(q, f.a) && near(ring[(i + 1) % ring.length], f.b)), `${f.id}: a on the left`);
    assert.equal(frontOn(f.a, f.b), f);
    assert.equal(frontOn(f.b, f.a), null);
    const len = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
    let at = 0;
    for (const [s0, s1] of f.openings) {
      assert.ok(s0 > at + 0.1 && s1 > s0 + 0.5 && s1 < len - 0.1, `${f.id}: an opening ${s0}–${s1}`);
      at = s1;
    }
    assert.ok(f.y1 < WEBER.roof - 1, `${f.id}: the glazing under the shop's roof`);
    const F = wallFrame(f.a, f.b), g = groundHeight(...onWall(F, len / 2, 0.5));
    assert.ok(f.y1 - g - (f.foot ?? 0.45) > 1.6, `${f.id}: openings of some height`);
    for (const [s, d] of f.doors || []) assert.ok(f.openings.some(([s0, s1]) => s - d >= s0 - 0.01 && s + d <= s1 + 0.01), `${f.id}: a door in an opening`);
    for (const [s, y] of f.lamps || []) assert.ok(y > f.y1 || !f.openings.some(([s0, s1]) => s > s0 - 0.2 && s < s1 + 0.2), `${f.id}: a lamp on a pier or over the openings`);
    if (f.letters) assert.ok(f.letters[2] > f.y1 && f.letters[3] < WEBER.roof - 0.3 && Math.abs((f.letters[1] - f.letters[0]) / (f.letters[3] - f.letters[2]) - 400 / 112) < 0.05);
    if (f.screen) assert.ok(!f.openings.some(([s0, s1]) => f.screen[1] > s0 && f.screen[0] < s1), 'the screen on a pier');
  }
  // the bakery's and the wing's face the Promenade (west-north-west), the bakery's door in an opening of its own
  const n = (id) => { const f = WEBER.fronts.find((q) => q.id === id); return wallFrame(f.a, f.b).n; };
  assert.ok(n('bakery')[0] < -0.7 && n('wing')[0] < -0.7);
  const bk = WEBER.fronts.find((q) => q.id === 'bakery');
  assert.ok(bk.openings.some(([s0, s1]) => Math.abs(s0 - (bk.door - bk.doorHalf)) < 0.01 && Math.abs(s1 - (bk.door + bk.doorHalf)) < 0.01));
});

test('the low block meets the AVIA garage\'s L next door: the shared wall closed, the outlines neither crossing nor overlapping', async () => {
  const { TALSTRASSE_BLOCK: T } = await import('../js/talstrasse-block-data.js');
  // (the front with big windows under a canopy in the photographs of 2013 is the L's: no shop front nor canopy here)
  const [[a, b]] = WEBER.closed;
  assert.ok(isWall(part('garage').ring, a, b));
  assert.ok(T.parts.some((p) => p.ring.some((q) => near(q, a))), 'the L\'s corner at the closed wall\'s end');
  assert.ok(!WEBER.fronts.some((f) => f.canopy || segDist(f.a[0], f.a[1], a, b) < 0.1 || segDist(f.b[0], f.b[1], a, b) < 0.1));
  assert.deepEqual(wallStretches(a, b), [{ from: 0, to: Math.hypot(b[0] - a[0], b[1] - a[1]), windows: false, k: 1 }]);
  assert.deepEqual(wallStretches(b, a).map((st) => st.windows), [false]);
  // the L's west wall on that wall's line, the whole of it within it
  const L = T.parts.find((p) => p.id === 'garage').ring;
  const onClosed = L.filter((q) => segDist(q[0], q[1], a, b) < 0.01);
  assert.ok(onClosed.length >= 2 && onClosed.some((q) => near(q, a)));
  // no point of an outline of either house inside the other's (a 0.1 m grid round the shared walls, the walls left aside)
  const theirs = T.parts.map((p) => p.ring), ours = groundOutlines();
  let n = 0;
  for (let x = 638; x < 664; x += 0.1) {
    for (let z = -1368; z < -1338; z += 0.1) {
      if (!theirs.some((r) => pointInRing(r, x, z)) || !ours.some((r) => pointInRing(r, x, z))) continue;
      if (wallDist([...theirs, ...ours], x, z) > 0.02) n++;
    }
  }
  assert.equal(n, 0, `${n} points inside both houses`);
  // no wall of either crossing one of the other's
  const cross = (p, q, r, s) => {
    const d = (q[0] - p[0]) * (s[1] - r[1]) - (q[1] - p[1]) * (s[0] - r[0]);
    if (Math.abs(d) < 1e-9) return false;
    const t = ((r[0] - p[0]) * (s[1] - r[1]) - (r[1] - p[1]) * (s[0] - r[0])) / d, u = ((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) / d;
    return t > 0.002 && t < 0.998 && u > 0.002 && u < 0.998;
  };
  for (const r1 of ours) for (const r2 of theirs) {
    for (let i = 0; i < r1.length; i++) {
      for (let j = 0; j < r2.length; j++) {
        assert.ok(!cross(r1[i], r1[(i + 1) % r1.length], r2[j], r2[(j + 1) % r2.length]), `${r1[i]} → ${r1[(i + 1) % r1.length]} across ${r2[j]} → ${r2[(j + 1) % r2.length]}`);
      }
    }
  }
});

test('the windows of the two fronts in the photo: one per stretch, apart, clear of the corner bands; "Weber" between two rows', () => {
  const block = part('block'), ring = outwardRing(block.ring);
  for (const c of WEBER.columns) {
    assert.ok(ring.some((q, i) => near(q, c.a) && near(ring[(i + 1) % ring.length], c.b)), 'a block wall as the ring runs it');
    const len = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]);
    let at = WEBER.band;
    for (const [s, k] of c.at) {
      assert.ok(s - columnHalf(k) >= at - 1e-9, `a window at ${s} clear of the last`);
      at = s + columnHalf(k);
      // (its surround and sill inside its stretch: the material's open test passes with the stretch's aHalf of 1.2)
      assert.ok((WEBER.win.half + 0.16) / k <= columnHalf(k) && WEBER.win.half + 0.12 + 0.4 <= 1.2);
    }
    assert.ok(at <= len - WEBER.band, 'the last clear of the corner band');
    const st = wallStretches(c.a, c.b);
    assert.equal(st.filter((x) => x.windows).length, c.at.length);
    assert.ok(Math.abs(st[st.length - 1].to - len) < 1e-9 && st[0].from === 0);
    // the same either way round
    assert.deepEqual(columnsOn(c.b, c.a).map(([s]) => +(len - s).toFixed(6)).reverse(), c.at.map(([s]) => +s.toFixed(6)));
  }
  assert.equal(columnsOn([0, 0], [1, 0]), null);
  assert.deepEqual(wallStretches([0, 0], [5, 0]), [{ from: 0, to: 5, windows: true, k: 1 }]);
  // the lettering on the lane's front (north-north-east), between the first floor's window heads and the second's sills
  const L = WEBER.lettering, F = wallFrame(L.a, L.b);
  assert.ok(isWall(block.ring, L.a, L.b) && F.n[1] < -0.7 && F.n[0] > 0.4);
  const first = block.line - 3 * WEBER.storey;
  assert.ok(L.y0 > first + WEBER.win.hi + 0.12 && L.y1 < first + WEBER.storey + WEBER.win.lo - 0.1);
  assert.ok(Math.abs((L.s1 - L.s0) / (L.y1 - L.y0) - 3) < 0.01, 'the aspect of its atlas cell (360 × 120)');
});

test('the back is white with loggias: the block\'s south-south-west walls, the loggias along them at floors\' feet', () => {
  const block = part('block'), ring = outwardRing(block.ring);
  const back = ring.map((a, i) => wallFrame(a, ring[(i + 1) % ring.length])).filter((F) => F.len > 2 && facesBack(F));
  assert.equal(back.length, 2);
  for (const F of back) assert.ok(F.n[1] > 0.7);
  const Lg = WEBER.loggias, F = wallFrame(Lg.a, Lg.b);
  assert.ok(facesBack(F) && Lg.strip < Lg.from && Lg.from >= 0 && Lg.to <= F.len);
  for (const y of Lg.floors) {
    const k = (block.line - y) / WEBER.storey;
    assert.ok(Math.abs(k - Math.round(k)) < 1e-9 && y > WEBER.roof, 'a loggia at a floor\'s foot, over the shop wing');
  }
});

test('the shop wing\'s part before the lane\'s front stands outside the house, clear of the lane', () => {
  const ring = annexRing();
  assert.ok(Math.abs(ringArea2(ring)) / 2 > 20);
  // its middle outside the house
  const cx = ring.reduce((s, q) => s + q[0], 0) / 4, cz = ring.reduce((s, q) => s + q[1], 0) / 4;
  assert.equal(partAt(cx, cz), null);
  // the lane to the Parsennbahn (OSM's service road through (643, −1390) and (666, −1370)) keeps 3 m free
  for (const [x, z] of ring) assert.ok(segDist(x, z, [643, -1390], [666, -1370]) > 3, `${x}, ${z}`);
  // its windows within its front, apart
  let at = WEBER.annex.s0;
  for (const [s0, s1] of WEBER.annex.windows) { assert.ok(s0 > at + 0.3 && s1 > s0); at = s1; }
  assert.ok(at < wallFrame(WEBER.lettering.a, WEBER.lettering.b).len - 0.3);
});

test('the mission\'s door and bike stay reachable: outside every volume, the door at the bakery\'s front, nothing in the way', async () => {
  assert.deepEqual(WEBER.door, MISSION.door);
  assert.equal(WEBER.bike.x, MISSION.bike.x);
  assert.equal(WEBER.bike.z, MISSION.bike.z);
  const rings = [...groundOutlines(), annexRing()];
  const { x, z } = MISSION.door;
  for (const r of rings) assert.ok(!pointInRing(r, x, z), 'the door outside');
  // the door's spot within a metre of the bakery's front, at its door
  const f = WEBER.fronts.find((q) => q.id === 'bakery'), F = wallFrame(f.a, f.b);
  const s = (x - F.a[0]) * F.u[0] + (z - F.a[1]) * F.u[1], o = (x - F.a[0]) * F.n[0] + (z - F.a[1]) * F.n[1];
  assert.ok(o > 0 && o < 1, `the door's spot ${o} m before the front`);
  assert.ok(Math.abs(s - f.door) < f.doorHalf, 'before the door');
  // the walk to it from the bike: every point of the way more than 0.4 m from a wall
  const b = MISSION.bike, door = onWall(F, f.door, 0.8);
  for (let t = 0; t <= 1; t += 0.02) {
    const px = b.x + (door[0] - b.x) * t, pz = b.z + (door[1] - b.z) * t;
    assert.ok(wallDist(rings, px, pz) > 0.4, `the way at ${px.toFixed(1)}, ${pz.toFixed(1)}`);
    for (const r of rings) assert.ok(!pointInRing(r, px, pz));
  }
  // the module's colliders keep away from both
  const { colliders } = await build();
  for (const c of colliders) {
    for (const [px, pz] of [[x, z], [b.x, b.z]]) {
      const dx = Math.max(c.minX - px, 0, px - c.maxX), dz = Math.max(c.minZ - pz, 0, pz - c.maxZ);
      assert.ok(Math.hypot(dx, dz) > 2.5, 'a collider by the door or the bike');
    }
  }
});

test('the atlas: its cells inside it and apart, at most 1024 × 512', async () => {
  await build();
  const { ATLAS } = await import('../js/weber.js');
  const cells = Object.entries(ATLAS);
  for (const [k, [x, y, w, h]] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= 1024 && y + h <= 512, k);
  for (let i = 0; i < cells.length; i++) {
    for (let j = i + 1; j < cells.length; j++) {
      const [, A] = cells[i], [, B] = cells[j];
      assert.ok(A[0] + A[2] <= B[0] || B[0] + B[2] <= A[0] || A[1] + A[3] <= B[1] || B[1] + B[3] <= A[1], `${cells[i][0]} and ${cells[j][0]} overlap`);
    }
  }
});

let built = null;
async function build() {
  if (built) return built;
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { buildWeber } = await import('../js/weber.js');
  const scene = new THREE.Scene();
  built = buildWeber(scene);
  return built;
}

test('the building in Node: every vertex finite, seven meshes, the annex\'s colliders', async () => {
  const { group, colliders } = await build();
  assert.equal(group.userData.terrain, 'absolute');
  const names = group.children.map((m) => m.name).sort();
  assert.deepEqual(names, ['Weber decal', 'Weber glass', 'Weber pink', 'Weber roof', 'Weber rose', 'Weber trim', 'Weber white']);
  for (const m of group.children) {
    const p = m.geometry.attributes.position;
    assert.ok(p.count > 0);
    for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
    for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > WEBER.base - 1 && p.array[i] < 14, `${m.name}: a height of ${p.array[i]}`);
  }
  // the annex's three free walls, at world heights
  assert.equal(colliders.length, 3);
  for (const c of colliders) {
    for (const k of ['minX', 'maxX', 'minZ', 'maxZ', 'baseY', 'minY', 'maxY']) assert.ok(Number.isFinite(c[k]), k);
    assert.ok(c.maxY > c.baseY + 3 && c.baseY < -3);
    assert.ok(Math.abs(Math.hypot(c.obb.cs, c.obb.sn) - 1) < 1e-9);
  }
  // the player's walls on the surveyed outlines (js/landmarks.js), the shops' generic signs left out (js/shops.js)
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  assert.equal(SURVEYED_FOOTPRINTS.get(WEBER.osm).length, WEBER.parts.length);
  const { SHOP_EXCLUSIONS } = await import('../js/shops.js');
  for (const id of WEBER.shops) assert.ok(SHOP_EXCLUSIONS.has(id));
});

test('the phone\'s profile: plain skins, no full shader but the decals\'', async () => {
  const { QUALITY } = await import('../js/quality.js');
  const THREE = await import('three/webgpu');
  const { buildWeber } = await import('../js/weber.js');
  await build();
  const was = QUALITY.simpleMaterials;
  QUALITY.simpleMaterials = true;
  try {
    const scene = new THREE.Scene();
    const { group } = buildWeber(scene);
    for (const m of group.children) {
      const mat = m.material;
      if (m.name === 'Weber decal') { assert.ok(mat.transparent && mat.opacityNode && !mat.emissiveNode); continue; }
      if (m.name === 'Weber trim') { assert.ok(!mat.colorNode && mat.vertexColors); continue; }
      assert.ok(!mat.roughnessNode && !mat.normalNode, `${m.name}: a plain skin`);
    }
  } finally {
    QUALITY.simpleMaterials = was;
  }
});
