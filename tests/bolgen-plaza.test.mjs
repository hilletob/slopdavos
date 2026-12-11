import test from 'node:test';
import assert from 'node:assert/strict';
import { groundHeight } from '../js/terrain.js';
import {
  BOLGEN_PLAZA, FRONT, STOREY, WIN, deckRings, fromFront, groundOutlines, hutRing, lineOf, onDeck, onWall, outwardRing, part, partAt,
  pointInRing, railingRuns, ringArea2, shedRing, topAt, wallFrame
} from '../js/bolgen-plaza-data.js';
import { MTB_MISSION, MTB_TRAIL } from '../js/missions-data-snow.js';
import { QUIZ } from '../js/missions-data-quiz.js';

const K = BOLGEN_PLAZA;
const inBuilding = (x, z) => groundOutlines().some((r) => pointInRing(r, x, z));
/** The distance from a point to a segment */
const segDist = ([x, z], [a, b]) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
};

test('the volumes: outlines of some size, walls facing out, the roofs over their walls at the survey\'s heights', () => {
  assert.equal(K.parts.length, 4);
  for (const p of K.parts) {
    assert.ok(Math.abs(ringArea2(p.ring)) / 2 > 25, `${p.id}: an outline of some size`);
    const R = outwardRing(p.ring);
    for (let i = 0; i < R.length; i++) {
      const F = wallFrame(R[i], R[(i + 1) % R.length]);
      if (F.len < 1) continue;
      const [x, z] = onWall(F, F.len / 2, 0.2), [xi, zi] = onWall(F, F.len / 2, -0.2);
      assert.ok(!pointInRing(p.ring, x, z) && pointInRing(p.ring, xi, zi), `${p.id}: a step out of a wall leaves the outline`);
      // the roof over every wall, at least a storey and a half over the floor
      for (const s of [0, F.len / 2, F.len]) assert.ok(topAt(p, ...onWall(F, s)) > p.floor + 1.5 * STOREY[p.skin], `${p.id}: its roof over the wall`);
    }
    // the eaves round the walls: every corner of the walls inside the roof's outline (or on its edge)
    for (const [x, z] of p.ring) {
      let best = Infinity;
      for (let dx = -0.3; dx <= 0.3; dx += 0.1) for (let dz = -0.3; dz <= 0.3; dz += 0.1) if (pointInRing(p.eaves, x + dx, z + dz)) best = Math.min(best, Math.hypot(dx, dz));
      assert.ok(best < 0.35, `${p.id}: the wall's corner ${x}, ${z} under the roof`);
    }
  }
  // the survey's ridges and eaves (to 0.1 m)
  const near = (p, x, z, y) => assert.ok(Math.abs(topAt(part(p), x, z) - y) < 0.1, `${p} at ${x}, ${z}: ${topAt(part(p), x, z)} for ${y}`);
  near('west', -491.2, 611.3, -13.9); near('west', -472.4, 602.1, -13.9); near('west', -488.1, 617.7, -16.4); near('west', -494.1, 605.5, -16.4);
  near('north', -474.9, 593.9, -13.5); near('north', -481.2, 597.0, -16.0); near('north', -468.9, 591.0, -16.0); near('north', -462.8, 603.3, -16.0);
  near('middle', -465.3, 613.4, -15.4); near('middle', -460.5, 611.0, -16.8); near('middle', -470.1, 615.7, -16.8);
  near('annex', -468.7, 618.5, -18.4); near('annex', -459.4, 613.9, -18.4);
  // the white house's ridge the highest, over the long block's, the middle block's lower, the annex under them all
  const peak = (id) => {
    const p = part(id);
    let top = -Infinity;
    for (let x = -495; x <= -458; x += 0.25) for (let z = 590; z <= 620; z += 0.25) if (pointInRing(p.ring, x, z)) top = Math.max(top, topAt(p, x, z));
    return top;
  };
  assert.ok(peak('north') > peak('west') && peak('west') > peak('middle') && peak('middle') > peak('annex'));
});

test('the floors: over the highest ground along the free walls, the windows not cut by the ground, the knee walls under the eaves', () => {
  for (const p of K.parts) {
    const R = outwardRing(p.ring);
    let hi = -Infinity, lo = Infinity;
    for (let i = 0; i < R.length; i++) {
      const F = wallFrame(R[i], R[(i + 1) % R.length]);
      for (let s = 0; s <= F.len; s += 0.5) {
        const [x, z] = onWall(F, s, 0.5);
        if (partAt(x, z)) continue; // (against another volume)
        const g = groundHeight(x, z);
        hi = Math.max(hi, g); lo = Math.min(lo, g);
      }
    }
    assert.ok(p.floor >= hi - 0.05 && p.floor - hi < 0.4, `${p.id}: its floor ${p.floor} over the ground (${hi.toFixed(2)})`);
    assert.ok(p.floor + WIN[p.skin].lo > hi + 0.8, `${p.id}: the lowest sills over the ground`);
    assert.ok(p.floor - K.base < lo - 0.5, `${p.id}: the walls reach under the ground`);
    // the windowed floors end under the roof at the eaves
    const eave = Math.min(...p.ring.map(([x, z]) => topAt(p, x, z)));
    assert.ok(lineOf(p) < eave - 0.3, `${p.id}: the windowed floors (${lineOf(p)}) under the eaves (${eave.toFixed(2)})`);
  }
});

test('the piste front, the cross gable, the balcony and the white house\'s entrance', () => {
  // the front: the long block's south wall, facing south (bigger z)
  assert.ok(FRONT.n[1] > 0.85 && Math.abs(FRONT.len - 16.95) < 0.1);
  const west = part('west');
  const D = K.dormer, yw = topAt(west, ...fromFront((D.s0 + D.s1) / 2, 0));
  assert.ok(D.s0 > 1 && D.s1 < FRONT.len - 1 && D.apex < topAt(west, ...fromFront(8.5, -6.1)) && D.eave > yw, 'the cross gable within the roof');
  assert.ok(yw + D.win.hi < D.apex - 0.55 * (D.windows[1] + D.win.half), 'its windows under its roof');
  // the balcony: at the first floor, in the corner by the middle block, the deck under it
  const Bc = K.balcony;
  assert.ok(Bc.s1 <= FRONT.len + 0.01 && Bc.s0 > D.s1);
  const yb = west.floor + STOREY.log;
  assert.ok(yb > lineOf(west) - STOREY.log - 0.01 && yb + Bc.rail < topAt(west, ...fromFront(14, 0)) - 0.5, 'under the eaves');
  for (const s of [Bc.s0 + 0.12, Bc.s1 - 0.35]) assert.ok(onDeck(...fromFront(s, Bc.out - 0.1)), 'its posts on the deck');
  assert.ok(Bc.sign.s0 > Bc.s0 && Bc.sign.s1 < Bc.s1 && Bc.sign.y1 < Bc.rail);
  // the entrance: the white house's north wall, facing north; the doors over the windows' places, within the wall
  const E = K.entrance, F = wallFrame(E.a, E.b), north = part('north');
  assert.ok(F.n[1] < -0.85);
  const R = outwardRing(north.ring);
  assert.ok(R.some((q, i) => Math.hypot(q[0] - E.a[0], q[1] - E.a[1]) < 0.05 && Math.hypot(R[(i + 1) % R.length][0] - E.b[0], R[(i + 1) % R.length][1] - E.b[1]) < 0.05), 'a wall of the white house');
  for (const u of E.doors) {
    assert.ok(Math.abs(u / WIN.plaster.bay - Math.round(u / WIN.plaster.bay)) < 1e-9, 'a door at a window\'s place');
    assert.ok(Math.abs(u) + E.doorHalf < F.len / 2 - 0.5 && E.doorHalf > WIN.plaster.half + 0.1 && E.doorTop > WIN.plaster.hi + 0.1, 'the door covers the window');
  }
  assert.ok(E.canopy.y > E.doorTop && E.name.y0 > E.canopy.y + 0.15 && E.name.y1 < STOREY.plaster + WIN.plaster.lo - 0.1, 'the name between the canopy and the first floor\'s windows');
  assert.ok(E.name.w < F.len - 2 * K.sgraffito.corner - 0.4);
  assert.ok(K.sgraffito.frieze[0] > STOREY.plaster + WIN.plaster.hi + 0.2 && north.floor + K.sgraffito.frieze[1] < topAt(north, ...E.a) - 0.2, 'the frieze over the windows, under the eaves');
  // the name on the long block's north wall: in its knee wall
  const N = K.northSign, G = wallFrame(N.a, N.b);
  assert.ok(G.n[1] < -0.85 && N.s1 < G.len && lineOf(west) + N.y1 < topAt(west, ...onWall(G, N.s1)) - 0.05);
});

test('the deck, its balustrade, the hut and the shed: before the walls, outside the building, the bike race\'s finish and the quiz clear', () => {
  for (const r of deckRings()) {
    for (const [x, z] of r) assert.ok(Math.abs(groundHeight(x, z) - -24.2) < 0.6, 'the deck on the flat by the piste');
    // its middle outside the building
    const cx = r.reduce((a, q) => a + q[0], 0) / 4, cz = r.reduce((a, q) => a + q[1], 0) / 4;
    assert.ok(!inBuilding(cx, cz));
  }
  // the deck's grid inside it stays outside the volumes (to the walls' 0.3 m)
  for (const [s0, s1, o0, o1] of K.deck.rects) {
    for (let s = s0 + 0.3; s < s1 - 0.3; s += 0.7) for (let o = o0 + 0.3; o < o1 - 0.3; o += 0.7) assert.ok(!inBuilding(...fromFront(s, o)), `the deck at ${s}, ${o}`);
  }
  // the balustrade along its outer edge, gaps to walk in on each side
  const runs = railingRuns();
  const edge = K.deck.edge.map((q) => fromFront(...q));
  for (const [a, b] of runs) for (const q of [a, b]) assert.ok(edge.slice(1).some((e, i) => segDist(q, [edge[i], e]) < 0.05), 'on the deck\'s edge');
  const len = (s) => Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]);
  const edgeLen = edge.slice(1).reduce((a, e, i) => a + Math.hypot(e[0] - edge[i][0], e[1] - edge[i][1]), 0);
  const railLen = runs.reduce((a, s) => a + len(s), 0);
  assert.ok(edgeLen - railLen > 5.5, 'gaps of ~1.8 m in it');
  // the hut on the deck, the shed outside the building
  for (const [x, z] of hutRing()) assert.ok(onDeck(x, z) && !inBuilding(x, z));
  for (const [x, z] of shedRing()) assert.ok(!inBuilding(x, z) && !onDeck(x, z));
  // the bike race: its pin outside the walls, the finish and the trail's last 40 m clear of everything of ours
  const pin = MTB_MISSION.pin;
  assert.ok(!inBuilding(pin.x, pin.z));
  const n = MTB_TRAIL.length / 2, fin = [MTB_TRAIL[2 * n - 2], MTB_TRAIL[2 * n - 1]], prev = [MTB_TRAIL[2 * n - 4], MTB_TRAIL[2 * n - 3]];
  const solid = [...runs.map((s) => ({ seg: s, r: 0.2 })), { ring: hutRing() }, { ring: shedRing() }];
  for (let t = 0; t <= 1; t += 0.02) {
    const p = [prev[0] + (fin[0] - prev[0]) * t, prev[1] + (fin[1] - prev[1]) * t];
    assert.ok(!inBuilding(...p) && !onDeck(...p), 'the trail\'s end clear of the building and the deck');
    for (const q of solid) if (q.seg) assert.ok(segDist(p, q.seg) > 1.5, 'clear of the balustrade'); else assert.ok(!pointInRing(q.ring, ...p));
  }
  assert.ok(Math.min(...runs.map((s) => segDist(fin, s))) > 4, 'the finish 4 m from the balustrade');
  // Gigi's umbrella bar keeps its free ground north of the building
  const table = [QUIZ.table.x, QUIZ.table.z];
  for (const r of [...groundOutlines(), ...deckRings(), hutRing(), shedRing()]) for (const q of r) assert.ok(Math.hypot(q[0] - table[0], q[1] - table[1]) > 20);
});

test('the building in Node: every vertex finite, eight meshes, the colliders thin boxes at world heights', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu');
  const { buildBolgenPlaza, ATLAS } = await import('../js/bolgen-plaza.js');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { QUALITY } = await import('../js/quality.js');
  assert.deepEqual(SURVEYED_FOOTPRINTS.get(K.osm), groundOutlines());
  // the atlas' cells do not overlap
  const cells = Object.values(ATLAS);
  for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
    const [a, b] = [cells[i], cells[j]];
    assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1], 'atlas cells apart');
  }
  for (const simple of [false, true]) {
    QUALITY.simpleMaterials = simple;
    const scene = new THREE.Scene();
    const { group, colliders } = buildBolgenPlaza(scene);
    assert.equal(group.userData.terrain, 'absolute');
    const names = group.children.map((m) => m.name.replace('Bolgen Plaza ', '')).sort();
    assert.deepEqual(names, ['boards', 'decal', 'deck', 'log', 'pane', 'plaster', 'roof', 'trim']);
    for (const m of group.children) {
      const p = m.geometry.attributes.position;
      assert.ok(p.count > 0);
      for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), `${m.name}: a vertex`);
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > -28 && p.array[i] < -12.5, `${m.name}: a height of ${p.array[i]}`);
    }
    // the balustrade's seven runs, the balcony's two posts, the hut and the shed
    assert.equal(colliders.length, K.deck.railing.length + 4);
    for (const c of colliders) {
      assert.ok(Number.isFinite(c.baseY) && c.maxY > c.baseY + 0.8 && c.maxY < -12, 'heights');
      assert.ok(Math.min(c.obb.hx, c.obb.hz) < 1.3, 'thin');
      assert.ok(Math.abs(Math.hypot(c.obb.cs, c.obb.sn) - 1) < 1e-6);
      assert.ok(!inBuilding(c.obb.cx, c.obb.cz), 'standing free of the walls');
    }
  }
  QUALITY.simpleMaterials = false;
});
