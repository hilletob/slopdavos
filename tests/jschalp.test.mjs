import test from 'node:test';
import assert from 'node:assert/strict';
import {
  JSCHALP, ROPES, S1, S2, STOREY, FOOTPRINTS, eavesOf, groundOutlines, onWall, outwardRing, part, partAt, pointInRing, ringArea2, ropeY, topAt, wallFacing, wallFrame
} from '../js/jschalp-data.js';
import { BERGBAHNEN } from '../js/bergbahnen-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';

const noop = () => {};
const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };

test('the ropes\' nodes and next supports are the lift data\'s', () => {
  for (const r of Object.values(ROPES)) {
    const lift = BERGBAHNEN.ropeways.find((w) => w.name === r.lift);
    assert.ok(lift, r.lift);
    const s = lift.supports, top = r === ROPES.s1;
    const node = top ? s.at(-1) : s[0], next = top ? s.at(-2) : s[1];
    for (const k of ['x', 'z', 'y', 'ground']) assert.ok(Math.abs(node[k] + (!top && k === 'y' ? 1.1 : 0) - r.node[k]) < 0.05, `${r.lift} node ${k}`);
    for (const k of ['x', 'z', 'y']) assert.ok(Math.abs(next[k] - r.next[k]) < 0.05, `${r.lift} next ${k}`);
    assert.equal(lift.kind, 'cable_car');
  }
  // (the frames: X across, Z along the ropes, the node at the origin)
  for (const S of [S1, S2]) {
    assert.ok(Math.abs(S.X[0] * S.Z[0] + S.X[1] * S.Z[1]) < 1e-9);
    const [x, z] = S.local(...S.world(3, -7));
    assert.ok(Math.abs(x - 3) < 1e-9 && Math.abs(z + 7) < 1e-9);
  }
  assert.ok(Math.abs(ropeY(ROPES.s1, ROPES.s1.end) - ROPES.s1.node.y) < 1e-9 && ropeY(ROPES.s1, 30) < ROPES.s1.node.y - 5);
});

test('the volumes: outlines of some size, walls facing out, roofs over their floors, the floors adding up', () => {
  for (const p of JSCHALP.parts) {
    assert.ok(Math.abs(ringArea2(p.ring)) / 2 > 15, `${p.id}: an outline of some size`);
    const ring = outwardRing(p.ring);
    let out = 0, walls = 0;
    for (let i = 0; i < ring.length; i++) {
      const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
      if (F.len < 2) continue;
      walls++;
      if (!pointInRing(p.ring, ...onWall(F, F.len / 2, 0.2))) out++;
      // the roof stands over the floor by more than a storey everywhere along the walls
      const [x, z] = onWall(F, F.len / 2);
      assert.ok(topAt(p, x, z) > p.floor + 3, `${p.id}: its roof over its floor`);
    }
    assert.equal(out, walls, `${p.id}: ${out} of ${walls} walls face out`);
    // the eaves cover the walls (but where a higher neighbour stands over them)
    for (const [x, z] of p.ring) {
      const near = Math.min(...eavesOf(p).map((q) => Math.hypot(q[0] - x, q[1] - z))) < 0.1;
      const under = JSCHALP.parts.some((q) => q !== p && pointInRing(q.ring, x + 0.01, z + 0.01) && topAt(q, x, z) > topAt(p, x, z));
      assert.ok(pointInRing(eavesOf(p), x, z) || near || under, `${p.id}: the eaves over its walls`);
    }
    // the plaster's floors: from the lowest floor's foot within a storey over the survey's floor up to the line
    for (const b of p.bands) if (b.line !== undefined) {
      const n = (b.line - p.floor) / STOREY[b.skin];
      assert.ok(n >= 1, `${p.id}: a floor at least`);
      assert.ok(b.line <= b.to + 1e-9 && b.to >= p.floor, `${p.id}: the line within its band`);
    }
  }
  // the restaurant: three floors of yellow over its floor on the north-west under the timber storey; the terrace not quite two (the lower one partly in the slope)
  const r = part('restaurant'), t = part('terrace');
  assert.ok(Math.abs((r.bands[0].line - r.floor) / STOREY.yellow - 3) < 0.1);
  const tf = (t.bands[0].line - t.floor) / STOREY.yellow;
  assert.ok(tf > 1.5 && tf < 2.1, `the terrace: ${tf} floors`);
  // the restaurant's gable: the ridge at 382.6, the eaves at 379.3 and 378.6
  assert.ok(Math.abs(topAt(r, 254.5, 975.8) - 382.6) < 0.15);
  assert.ok(Math.abs(topAt(r, 247.0, 970.9) - 379.3) < 0.15 && Math.abs(topAt(r, 262.5, 981.0) - 378.6) < 0.15);
  // the halls' roofs as surveyed
  assert.ok(Math.abs(topAt(part('s1-front'), ...S1.world(0, 12)) - 386.3) < 0.1);
  assert.ok(Math.abs(topAt(part('s1-rear'), ...S1.world(0, -5.0)) - 382.5) < 0.05);
  assert.ok(Math.abs(topAt(part('s2-exit'), ...S2.world(0, 15.5)) - 387.0) < 0.1);
  assert.ok(Math.abs(topAt(part('s2-main'), ...S2.world(0, -16.3)) - 376.5) < 0.1);
});

test('the outlines for the player\'s walls: every footprint rebuilt, near its own, at the walls', () => {
  const G = groundOutlines();
  assert.deepEqual([...G.keys()].sort(), [...FOOTPRINTS].sort());
  for (const [id, rings] of G) {
    const b = DAVOS_DATA.buildings.find((x) => x.id === id);
    assert.ok(b, `${id} is an OpenStreetMap building`);
    for (const ring of rings) {
      assert.ok(ring.length >= 3 && ring.every(([x, z]) => Number.isFinite(x) && Number.isFinite(z)));
      assert.ok(Math.hypot(ring[0][0] - b.ring[0], ring[0][1] - b.ring[1]) < 150, `${id} outline near its footprint`);
    }
  }
  // the hall's outline holds its volumes and the red collar before the portal
  const hall = G.get('w117012185')[0];
  for (const id of ['s1-front', 's1-rear']) for (const [x, z] of part(id).ring) {
    const [lx, lz] = S1.local(x, z), [cx, cz] = S1.world(lx * 0.98, lz * 0.98 + (lz > 0 ? -0.05 : 0.05));
    assert.ok(pointInRing(hall, cx, cz), `${id} inside the hall's outline`);
  }
  assert.ok(pointInRing(hall, ...S1.world(-11.0, 18.0)) && pointInRing(hall, ...S1.world(8.0, 18.0)));
  // the terrace's outline is the restaurant's footprint's too
  assert.ok(G.get('w117012254').includes(part('terrace').ring));
});

test('the name on the terrace\'s fascia: on its north-west face, between the yellow floors and the timber\'s windows', () => {
  const t = part('terrace'), N = wallFacing(t, [-0.84, -0.54]), nm = JSCHALP.name;
  assert.ok(N && N.len > nm.w + 1, 'the face is longer than the name');
  assert.ok(N.n[0] < -0.5 && N.n[1] < -0.3, 'facing north-west, towards the ropes');
  const yellow = t.bands[0], timber = t.bands[1];
  assert.ok(nm.y0 >= yellow.line - 1e-9 && nm.y1 <= timber.sill, 'between the floors and the windows');
});

test('the portal and the exit: open where the cabins pass, the frame round them', () => {
  const P = JSCHALP.portal, H = P.hole, O = P.outer;
  for (const [R, X0, X1, Y0, Y1, z] of [[ROPES.s1, H.x0, H.x1, H.y0, H.y1, P.z1], [ROPES.s2, JSCHALP.exit.x0, JSCHALP.exit.x1, JSCHALP.exit.y0, JSCHALP.exit.y1, JSCHALP.exit.z]]) {
    const half = R.cabin.w / 2, y = ropeY(R, z);
    assert.ok(X0 < -R.gauge / 2 - half && X1 > R.gauge / 2 + half, `${R.lift}: both tracks within the opening`);
    assert.ok(Y0 < y - R.cabin.drop && Y1 > y + 0.3, `${R.lift}: the cabins' height within the opening`);
  }
  assert.ok(O.x0 < H.x0 - 1 && O.x1 > H.x1 + 1 && O.y1 > H.y1 + 2 && O.y0 < H.y0);
  // the frame's collar stays clear of the restaurant
  for (const y of [0, 1]) {
    const [x, z] = S1.world(O.x1 + 0.3, P.z0 + y * (P.z1 - P.z0));
    assert.notEqual(partAt(x, z)?.id, 'restaurant');
  }
});

// The built geometry in Node: { group, colliders }
async function build(simple = false) {
  const THREE = await import('three/webgpu');
  const { QUALITY } = await import('../js/quality.js');
  const before = QUALITY.simpleMaterials;
  QUALITY.simpleMaterials = simple;
  const { buildJschalp } = await import('../js/jschalp.js');
  const scene = new THREE.Scene();
  try { return buildJschalp(scene); } finally { QUALITY.simpleMaterials = before; }
}

test('the building in Node: every vertex finite, eight meshes, no colliders of its own; the name\'s generic sign left out', async () => {
  const { group, colliders } = await build();
  assert.equal(colliders.length, 0);
  assert.equal(group.userData.terrain, 'absolute');
  const names = group.children.map((m) => m.name).sort();
  assert.deepEqual(names, ['Jschalp decal', 'Jschalp lamp', 'Jschalp metal', 'Jschalp roof', 'Jschalp timber', 'Jschalp trim', 'Jschalp white', 'Jschalp yellow']);
  for (const m of group.children) {
    const p = m.geometry.attributes.position;
    assert.ok(p.count > 0, m.name);
    for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
    for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > 355 && p.array[i] < 396, `${m.name}: a height of ${p.array[i]}`);
    for (const k of Object.keys(m.geometry.attributes)) assert.equal(m.geometry.attributes[k].count, p.count, `${m.name}: ${k}`);
  }
  const { SHOP_EXCLUSIONS } = await import('../js/shops.js');
  assert.ok(SHOP_EXCLUSIONS.has('n321804665'));
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  for (const id of FOOTPRINTS) assert.ok(SURVEYED_FOOTPRINTS.get(id)?.length, id);
});

test('the phone\'s profile: only SIMPLE_SKINS\' materials, the trim and the decal', async () => {
  const { group } = await build(true);
  for (const m of group.children) {
    const mat = m.material;
    const procedural = mat.colorNode || mat.roughnessNode || mat.normalNode || mat.positionNode;
    const decal = mat.opacityNode && mat.transparent;
    const skinOnly = !procedural || m.name.endsWith('decal') || decal;
    // (SIMPLE_SKINS' windowed and snowRoof carry a colour node of one shared graph: their uniforms set the colours)
    assert.ok(skinOnly || ['Jschalp yellow', 'Jschalp white', 'Jschalp timber', 'Jschalp roof'].includes(m.name), `${m.name}: a full shader on the phone`);
  }
});

test('the cabins run in and out clear of everything: 30 m of each rope\'s line to its node', async () => {
  const { group } = await build();
  for (const [R, S] of [[ROPES.s1, S1], [ROPES.s2, S2]]) {
    const half = R.cabin.w / 2 + 0.1, L = R.cabin.l / 2, end = R.end || 0;
    // (the cabins' box across either track, along its length, from 5.5 m under the rope down to the belly; over it only the
    // arm and the carriage on the ropes, js/lift-cabins.js)
    const box = (x, y, z, dx, L, under, over) => {
      if (z < end - L || z > 30 + L || Math.abs(Math.abs(x) - R.gauge / 2) > dx) return false;
      const za = Math.max(end, z - L), zb = Math.min(30, z + L), ys = [za, zb, (za + zb) / 2].map((q) => ropeY(R, q));
      return y > Math.min(...ys) - under && y < Math.max(...ys) + over;
    };
    const hit = (x, y, z) => box(x, y, z, half, L, R.cabin.drop, -5.5) || box(x, y, z, 1.5, 0.3 * R.cabin.l, 5.6, 0.5);
    let bad = 0, first = null;
    for (const m of group.children) {
      const p = m.geometry.attributes.position.array;
      for (let i = 0; i < p.length; i += 9) {
        const T = [0, 1, 2].map((k) => { const [x, z] = S.local(p[i + 3 * k], p[i + 3 * k + 2]); return [x, p[i + 3 * k + 1], z]; });
        // (quick reject: the triangle's box away from the tracks' boxes)
        const mn = [0, 1, 2].map((k) => Math.min(T[0][k], T[1][k], T[2][k])), mx = [0, 1, 2].map((k) => Math.max(T[0][k], T[1][k], T[2][k]));
        if (mx[2] < -L || mn[2] > 30 + L || mx[0] < -R.gauge / 2 - half || mn[0] > R.gauge / 2 + half) continue;
        const size = Math.max(...[0, 1, 2].map((k) => mx[k] - mn[k])), n = Math.min(200, Math.ceil(size / 0.2));
        for (let a = 0; a <= n; a++) for (let b = 0; a + b <= n; b++) {
          const u = a / n, v = b / n, w = 1 - u - v;
          const q = [0, 1, 2].map((k) => T[0][k] * w + T[1][k] * u + T[2][k] * v);
          if (hit(...q)) { bad++; first ||= `${m.name} at x ${q[0].toFixed(2)} y ${q[1].toFixed(2)} z ${q[2].toFixed(2)}`; }
        }
      }
    }
    assert.equal(bad, 0, `${R.lift}: ${bad} points of the building in the cabins' way, first ${first}`);
  }
});

test('the Bräma Jet beside it: no house round its valley station, along its rope or where its chairs turn', () => {
  const lift = BERGBAHNEN.ropeways.find((w) => w.name === 'Bräma Jet'), [a, b] = lift.supports, L = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
  for (let s = -5; s <= L; s += 0.5) for (const e of [-4, -2, 0, 2, 4]) assert.equal(partAt(a.x + ux * s - uz * e, a.z + uz * s + ux * e)?.id, undefined, `${s} m along, ${e} m beside`);
  // the big hall stands behind it, clear of the cover
  assert.ok(ringArea2(part('hall').ring) !== 0 && partAt(a.x + uz * 14, a.z - ux * 14)?.id === 'hall');
});
