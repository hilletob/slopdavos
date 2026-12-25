import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { NATIONAL, groundOutlines, wingOutlines, local, loggiaBays, onWall, outwardRing, part, partAt, pillars, pointInRing, ringArea2, southU, wallFrame, world } from '../js/national-data.js';
import { HOUSES } from '../js/obere-strasse-1-data.js';

const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
const isEdge = (ring, a, b) => ring.some((q, i) => { const r = ring[(i + 1) % ring.length]; return (near(q, a) && near(r, b)) || (near(q, b) && near(r, a)); });
const S = NATIONAL.storey, L = NATIONAL.line;

test('the National\'s volumes: outlines of some size, the floors adding up to the surveyed heights', () => {
  for (const p of NATIONAL.parts) {
    assert.ok(p.ring.length >= 4 && Math.abs(ringArea2(p.ring)) / 2 > 40, `${p.id}: an outline of some size`);
    assert.ok(p.top > NATIONAL.base + 5, `${p.id}: its roof over the base`);
    assert.ok(p.line <= p.top + 1e-9 && p.top - p.line < 0.5, `${p.id}: the floors end at its roof`);
  }
  // the block: seven storeys from the garden floor (18.05, the street's side at 15–16 m under it) to the cornice
  assert.ok(Math.abs(L - 7 * S - 18.05) < 1e-6);
  assert.ok(NATIONAL.eave - L > 0.2 && NATIONAL.eave - L < 0.4);
  // the terrace's deck at the first floor's foot; the loggias from the second floor to the cornice
  assert.ok(Math.abs(part('terrace').top - (L - 6 * S)) < 1e-9);
  assert.ok(Math.abs(NATIONAL.loggias.from - (L - 5 * S)) < 1e-9 && NATIONAL.loggias.to === L);
  // the tower's two storeys over the cornice end under its walls' top; the ridge over the eaves
  assert.ok(L + 2 * S < NATIONAL.attic && NATIONAL.attic - (L + 2 * S) < 1);
  assert.ok(NATIONAL.ridge - NATIONAL.roofEave > 2 && NATIONAL.roofEave <= NATIONAL.attic);
  // the annexes: two and three storeys over the ground north of the block
  assert.ok(part('annex-west').top < part('annex-east').top && part('annex-east').top < NATIONAL.eave);
});

test('the walls face outwards: a step out of a wall leaves the outline', () => {
  for (const p of NATIONAL.parts) {
    const ring = outwardRing(p.ring);
    let out = 0, walls = 0;
    for (let i = 0; i < ring.length; i++) {
      const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
      if (F.len < 2) continue;
      walls++;
      if (!pointInRing(p.ring, ...onWall(F, F.len / 2, 0.2))) out++;
    }
    assert.equal(out, walls, `${p.id}: ${out} of ${walls} walls face out`);
  }
});

test('the block\'s frame: the south front along t, facing south-south-west; the roof over the block', () => {
  const [sw, , , , , , se] = part('main').ring;
  assert.deepEqual(world(0, 0), sw);
  const [t, c] = local(...se);
  assert.ok(Math.abs(t - 29.8) < 0.1 && Math.abs(c) < 0.1, 'the south front runs along t');
  const F = wallFrame(sw, se);
  assert.ok(F.n[1] > 0.9 && F.n[0] < 0, 'facing south (bigger z), a little west');
  // the core's corners and the roof's eaves over the block (the eaves at most a metre out over its walls)
  const K = NATIONAL.core;
  // (the core's west wall surveyed 0.2 m out of the block's)
  for (const k of ['nw', 'n1', 'tnw', 'tne', 'tse', 'sw']) {
    const [tk, ck] = local(...K[k]);
    assert.ok(tk > -0.3 && tk < 30.2 && ck > -15.1 && ck < -4.8, `the core's ${k}`);
  }
  for (const [k, p] of Object.entries(NATIONAL.roof.eaves)) {
    const [, cc] = local(...p);
    assert.ok(cc < 0.3 && cc > -16.5, `the eave ${k} over the block`);
  }
  for (const p of Object.values(NATIONAL.roof.ridge)) assert.equal(partAt(...p), part('main'));
  assert.equal(partAt(...NATIONAL.roof.flag.at), part('main'));
  // the mansard's inner edges lie on the core's walls, its outer ones on the block's
  const Mn = NATIONAL.mansard;
  assert.ok(isEdge(part('main').ring, ...Mn.south.outer));
  assert.ok(near(Mn.south.inner[0], K.sw) && near(Mn.south.inner[1], K.tse));
  assert.ok(isEdge(part('main').ring, ...Mn.north[0].outer) && isEdge(part('main').ring, ...Mn.north[1].outer));
  assert.ok(near(Mn.north[1].inner[1], K.n1) && near(Mn.north[0].inner[0], K.nw) && near(Mn.north[0].inner[1], Mn.north[1].inner[0]));
});

test('the loggias: eight bays between the end piers, the windows below laid on them; the name on the east face', () => {
  const P = pillars(), bays = loggiaBays();
  assert.equal(bays.length, 8);
  assert.ok(P[0] > 0 && P[P.length - 1] + NATIONAL.loggias.half < 29.8 - 0.2, 'the piers within the front');
  for (const [t0, t1] of bays) assert.ok(t1 - t0 > 3 && t1 - t0 < 3.4);
  // a window's bay on the grid in the middle of each loggia's bay
  bays.forEach(([t0, t1]) => { const u = southU((t0 + t1) / 2) / NATIONAL.bay; assert.ok(Math.abs(u - Math.round(u)) < 1e-9); });
  // the east face: the cornice's corner of the front and the tower's south-east corner, facing the street (east)
  const EF = NATIONAL.eastFace, F = wallFrame(EF.a, EF.b);
  assert.ok(near(EF.a, part('main').ring[6]) && near(EF.b, NATIONAL.core.tse));
  assert.ok(Math.abs(F.n[0]) > 0.9, 'facing east or west');
  const [tm] = local(...onWall(F, F.len / 2, 1));
  assert.ok(tm > 30, 'facing east');
  // (its windows and the name on the stretch the house east of it leaves free)
  const wing = NATIONAL.wing.ring;
  assert.ok(!pointInRing(wing, ...onWall(F, EF.free - 0.3, 0.4)) && pointInRing(wing, ...onWall(F, EF.free + 0.4, 0.4)));
  assert.ok(EF.name.w < EF.free - 0.6 && EF.name.y0 > part('terrace').top && EF.name.y1 < NATIONAL.loggias.from, 'the name on the first floor');
  // the entrance on the terrace's street end
  const E = NATIONAL.entrance, EnF = wallFrame(E.a, E.b);
  assert.ok(isEdge(part('terrace').ring, E.a, E.b) && E.w < EnF.len - 0.8);
});

test('the wing: its floors to its roof, the loggias and the lettering on its south face, the name on the street', () => {
  const W = NATIONAL.wing, L = W.loggias;
  assert.ok(Math.abs(ringArea2(W.ring)) / 2 > 250 && W.line <= W.top && W.top - W.line < 0.3);
  assert.ok(Math.abs(W.line - 5 * S - L.from) < 1e-9 && L.from - W.floor > 3.2 && L.from - W.floor < 3.8, 'a tall ground floor and five storeys');
  const F = wallFrame(W.front.a, W.front.b);
  assert.ok(isEdge(W.ring, W.front.a, W.front.b) && F.n[1] > 0.9, 'the south face');
  const end = L.first + L.count * L.step + L.half;
  assert.ok(end < W.hotel.s - 1.5 && W.hotel.s + W.hotel.w < F.len - 0.2 && W.hotel.y1 < W.top, 'the vertical name on the plain end');
  assert.ok(W.roofName.s1 <= F.len && W.roofName.s0 > 0);
  for (const f of L.awnings) assert.ok(f > 0 && f < 5);
  const E = wallFrame(W.street.a, W.street.b), N = W.street.name;
  assert.ok(isEdge(W.ring, W.street.a, W.street.b) && E.n[0] > 0.9, 'the street face, east');
  assert.ok(N.s0 > 0.5 && N.s1 < E.len && N.y0 > W.floor);
});

test('the player\'s walls on the outlines; the neighbour east of it and the missions\' places kept free', async () => {
  const rings = groundOutlines();
  assert.equal(rings.length, NATIONAL.parts.length);
  // the batches dropped from the streamed tiles lie in the block
  for (const e of NATIONAL.exclude) assert.ok(partAt(e.x, e.z) && e.r <= 3);
  // the wing east of it (its own way, batch 28): no longer a house of js/obere-strasse-1.js; our corners at most half a
  // metre into it (the annex' corner the survey sets a few decimetres in), none of its corners in the block or the terrace
  const W = NATIONAL.wing, wingRing = W.ring;
  assert.ok(!HOUSES.some((h) => h.id === W.osm));
  assert.deepEqual(wingOutlines(), [wingRing]);
  assert.ok(W.exclude.every((e) => pointInRing(wingRing, e.x, e.z)));
  for (const q of wingRing) for (const id of ['main', 'terrace']) assert.ok(!pointInRing(part(id).ring, q[0] - 0.5, q[1]) || !pointInRing(part(id).ring, q[0] + 0.5, q[1]), `its corner ${q} in ${id}`);
  for (const p of NATIONAL.parts) for (const q of p.ring) {
    if (!pointInRing(wingRing, ...q)) continue;
    let d = Infinity;
    for (let i = 0; i < wingRing.length; i++) {
      const F = wallFrame(wingRing[i], wingRing[(i + 1) % wingRing.length]);
      const s = Math.max(0, Math.min(F.len, (q[0] - F.a[0]) * F.u[0] + (q[1] - F.a[1]) * F.u[1]));
      const [x, z] = onWall(F, s);
      d = Math.min(d, Math.hypot(q[0] - x, q[1] - z));
    }
    assert.ok(d < 0.6, `${p.id}'s corner ${q} ${d.toFixed(2)} m into the wing`);
  }
  const dir = new URL('../js/', import.meta.url);
  const points = [];
  const walk = (v, path, depth = 0, seen = new Set()) => {
    if (!v || typeof v !== 'object' || depth > 8 || seen.has(v)) return;
    seen.add(v);
    if (typeof v.x === 'number' && typeof v.z === 'number') points.push([path, v.x, v.z]);
    for (const k of Object.keys(v)) walk(v[k], `${path}.${k}`, depth + 1, seen);
  };
  for (const f of fs.readdirSync(dir).filter((n) => /^missions-data-.*\.js$/.test(n))) walk(await import(new URL(f, dir)), f);
  assert.ok(points.length > 100, 'the missions\' places read');
  for (const [path, x, z] of points) {
    // (and a metre round each: a door stays reachable)
    for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) assert.equal(partAt(x + dx, z + dz), null, `${path} at ${x}, ${z}`);
  }
});

test('the hotel in Node: every vertex finite, six meshes, the phone\'s materials, no colliders of its own', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { QUALITY } = await import('../js/quality.js');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { SHOP_EXCLUSIONS } = await import('../js/shops.js');
  const { buildNational, ATLAS } = await import('../js/national.js');
  assert.deepEqual(SURVEYED_FOOTPRINTS.get(NATIONAL.osm), groundOutlines());
  assert.deepEqual(SURVEYED_FOOTPRINTS.get(NATIONAL.wing.osm), wingOutlines());
  assert.ok(SHOP_EXCLUSIONS.has(NATIONAL.osm));
  // the atlas' cells do not overlap and fit in 1024 × 512
  const cells = Object.values(ATLAS);
  for (const [x, y, w, h] of cells) assert.ok(x >= 0 && y >= 0 && x + w <= 1024 && y + h <= 512);
  for (let i = 0; i < cells.length; i++) {
    for (let j = i + 1; j < cells.length; j++) {
      const [a, b] = [cells[i], cells[j]];
      assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1]);
    }
  }
  const was = QUALITY.simpleMaterials;
  for (const simple of [false, true]) {
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildNational(scene);
    assert.equal(colliders.length, 0);
    assert.equal(group.userData.terrain, 'absolute');
    const names = group.children.map((m) => m.name).sort();
    assert.deepEqual(names, ['National decal', 'National flag', 'National glass', 'National loggia', 'National roof', 'National trim', 'National wall']);
    let tris = 0;
    for (const m of group.children) {
      const p = m.geometry.attributes.position;
      assert.ok(p.count > 0);
      tris += p.count / 3;
      for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > NATIONAL.base - 1 && p.array[i] < NATIONAL.ridge + NATIONAL.roof.flag.pole + 0.1, `${m.name}: a height of ${p.array[i]}`);
      // (nothing far off the hotel: within 45 m of the block's middle)
      for (let i = 0; i < p.array.length; i += 3) assert.ok(Math.hypot(p.array[i] + 797, p.array[i + 2] - 148) < 45, `${m.name}: a vertex at ${p.array[i]}, ${p.array[i + 2]}`);
      if (simple) {
        const mat = m.material;
        assert.ok(/ (flag|cloth)$/.test(m.name) || (!mat.roughnessNode && !mat.normalNode && !mat.positionNode), `${m.name}: a short shader`);
      }
    }
    assert.ok(tris < 20000, `${tris} triangles`);
  }
  QUALITY.simpleMaterials = was;
});
