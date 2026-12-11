import assert from 'node:assert/strict';
import test from 'node:test';
import { FACADE } from '../js/gwr.js';
import { NAMES } from '../js/names-data.js';
import { ruralness, isRural, ruralKind, minAreaRect, convexHull, wantsSaddleRoof, roofParams, saddleRoof, triangleNormal } from '../js/rural-houses.js';

const place = (name) => {
  const n = NAMES.names.find((e) => e[0] === name);
  assert.ok(n, name);
  return n;
};

test('the town of Platz and Dorf stays town, the side valleys are rural', () => {
  for (const name of ['Davos Platz', 'Davos Dorf']) { const [, x, z] = place(name); assert.equal(ruralness(x, z), 0, name); }
  // (the Promenade, the Kongress, the station of Davos Dorf, the Spital: town)
  for (const [x, z] of [[-556, -172], [131, -590], [893, -1597], [-1139, 925]]) assert.equal(ruralness(x, z), 0, `${x}, ${z}`);
  for (const name of ['Sertig Dörfli', 'Davos Monstein', 'Davos Glaris', 'Davos Frauenkirch', 'Davos Clavadel', 'Davos Wiesen', 'Davos Wolfgang', 'Teufi', 'Junkerboden']) {
    const [, x, z] = place(name);
    assert.equal(ruralness(x, z), 1, name);
    assert.ok(isRural(x, z, 0.999), name);
  }
  // smooth in between, never outside [0, 1]
  let last = 0;
  for (let d = 0; d <= 1500; d += 25) {
    const r = ruralness(-1250 + d * 0.78, 1050 + d * 0.63); // (from the axis' south-west end across the valley)
    assert.ok(r >= last - 1e-12 && r >= 0 && r <= 1, `${d} m: ${r}`);
    last = r;
  }
});

test('rural houses lean to the farmhouse, photographs and big buildings keep their kind', () => {
  assert.equal(ruralKind(FACADE.TOWNHOUSE, 9, 150, 0.3), FACADE.CHALET);
  assert.equal(ruralKind(FACADE.TOWNHOUSE, 9, 150, 0.95), FACADE.TOWNHOUSE, 'a few modern plastered houses');
  assert.equal(ruralKind(FACADE.TOWNHOUSE, 9, 150, 0.3, { plastered: true }), FACADE.TOWNHOUSE);
  assert.equal(ruralKind(FACADE.TOWNHOUSE, 9, 150, 0.3, { hinted: true }), FACADE.TOWNHOUSE);
  assert.equal(ruralKind(FACADE.UNKNOWN, 6, 60, 0.2), FACADE.BARN, 'a small unregistered building: a stable');
  assert.equal(ruralKind(FACADE.UNKNOWN, 10, 160, 0.2), FACADE.CHALET);
  assert.equal(ruralKind(FACADE.SHED, 6, 50, 0.2), FACADE.BARN);
  assert.equal(ruralKind(FACADE.HOTEL, 20, 900, 0.1), FACADE.HOTEL, 'a clinic stays one');
  assert.equal(ruralKind(FACADE.CHURCH, 10, 120, 0.1), FACADE.CHURCH);
  assert.equal(ruralKind(FACADE.TOWNHOUSE, 22, 300, 0.1), FACADE.TOWNHOUSE, 'too tall for a farmhouse');
  assert.equal(ruralKind(FACADE.TOWNHOUSE, 16, 160, 0.1), FACADE.CHALET, 'three storeys and a roof on a slope');
  assert.equal(ruralKind(FACADE.PLAIN, 11, 120, 0.2), FACADE.CHALET);
});

test('the smallest rectangle round a footprint', () => {
  // a 12 × 8 m house turned by 30°, its corners and a few points on its walls
  const a = Math.PI / 6, c = Math.cos(a), s = Math.sin(a), pts = [];
  for (const [x, z] of [[-6, -4], [6, -4], [6, 4], [-6, 4], [0, -4], [6, 1], [-2, 4]]) pts.push([100 + x * c - z * s, 50 + x * s + z * c]);
  assert.equal(convexHull(pts).length, 4);
  const r = minAreaRect(pts);
  assert.ok(Math.abs(r.hl - 6) < 1e-9 && Math.abs(r.hw - 4) < 1e-9, `${r.hl} × ${r.hw}`);
  assert.ok(Math.abs(r.cx - 100) < 1e-9 && Math.abs(r.cz - 50) < 1e-9);
  assert.ok(Math.abs(Math.abs(r.ux * c + r.uz * s) - 1) < 1e-9, 'along the longer side');
  assert.ok(Math.abs(r.area - 96) < 1e-9);
  assert.equal(minAreaRect([[0, 0], [1, 1]]), null);
});

test('which flat roofs get a saddle roof', () => {
  const rect = minAreaRect([[0, 0], [12, 0], [12, 9], [0, 9]]);
  const house = { rect, flatArea: 108, pitchedArea: 0, flatSpread: 0.1, height: 9, topGap: 0 };
  assert.ok(wantsSaddleRoof(house));
  assert.ok(!wantsSaddleRoof({ ...house, pitchedArea: 60 }), 'a surveyed pitched roof');
  assert.ok(!wantsSaddleRoof({ ...house, height: 18 }), 'too tall');
  assert.ok(!wantsSaddleRoof({ ...house, flatArea: 70 }), 'an L, not its rectangle');
  assert.ok(!wantsSaddleRoof({ ...house, flatSpread: 2.5 }), 'stepped roofs');
  assert.ok(!wantsSaddleRoof({ ...house, rect: minAreaRect([[0, 0], [40, 0], [40, 12], [0, 12]]), flatArea: 480 }), 'too big');
});

test('the saddle roof: finite, closed, facing out, unit normals, over its walls', () => {
  for (const [angle, w, l, rand] of [[0, 8, 12, 0], [0.7, 6, 6.5, 0.5], [2.4, 10, 19, 0.99], [-1.1, 3.4, 5, 0.3]]) {
    const c = Math.cos(angle), s = Math.sin(angle), pts = [];
    for (const [x, z] of [[-l / 2, -w / 2], [l / 2, -w / 2], [l / 2, w / 2], [-l / 2, w / 2]]) pts.push([-300 + x * c - z * s, 2000 + x * s + z * c]);
    const rect = minAreaRect(pts), y = 140.5, p = roofParams(rect, rand);
    assert.ok(p.pitch >= 20 * Math.PI / 180 - 1e-9 && p.pitch <= 29 * Math.PI / 180 + 1e-9);
    const roof = saddleRoof(rect, y, p), pos = roof.positions, n = pos.length / 9;
    assert.equal(n, roof.part.length);
    assert.equal(n, 20 + 8, 'a slab of 20 triangles and a gable infill of 8');
    assert.ok(pos.every(Number.isFinite));
    // two closed solids: every edge met once in each direction, within its part group (slab: 0/1, infill: 2/3)
    for (const group of [[0, 1], [2, 3]]) {
      const edges = new Map(), key = (a, b) => `${a}>${b}`;
      const vk = (t, j) => [0, 1, 2].map((q) => pos[t * 9 + j * 3 + q].toFixed(4)).join(',');
      let vol = 0;
      for (let t = 0; t < n; t++) {
        if (!group.includes(roof.part[t])) continue;
        for (let j = 0; j < 3; j++) { const k = key(vk(t, j), vk(t, (j + 1) % 3)); edges.set(k, (edges.get(k) || 0) + 1); }
        // signed volume (relative to a point near the house, for precision)
        const v = (j) => [pos[t * 9 + j * 3] + 300, pos[t * 9 + j * 3 + 1] - y, pos[t * 9 + j * 3 + 2] - 2000];
        const [a, b, d] = [v(0), v(1), v(2)];
        vol += (a[0] * (b[1] * d[2] - b[2] * d[1]) - a[1] * (b[0] * d[2] - b[2] * d[0]) + a[2] * (b[0] * d[1] - b[1] * d[0])) / 6;
        // unit normals, and none degenerate
        const nn = triangleNormal(pos, t);
        assert.ok(Math.abs(Math.hypot(...nn) - 1) < 1e-6, `unit normal ${t}`);
        if (roof.part[t] === 0) assert.ok(nn[1] > 0.8 && nn[1] < 0.95, `the slopes face up (${nn[1]})`);
      }
      for (const [k, count] of edges) {
        assert.equal(count, 1, `edge ${k} once`);
        const [a, b] = k.split('>');
        assert.equal(edges.get(`${b}>${a}`), 1, `edge ${k} met back`);
      }
      assert.ok(vol > 0, `facing out (volume ${vol.toFixed(2)} m³)`);
    }
    // the ridge along the longer side, the eaves out over the walls and below the wall tops
    const ys = []; for (let i = 1; i < pos.length; i += 3) ys.push(pos[i]);
    assert.ok(Math.abs(Math.max(...ys) - (y + roof.ridge)) < 1e-4);
    assert.ok(roof.ridge > 0.6 && roof.ridge < 4, `ridge ${roof.ridge.toFixed(2)} m over the eaves`);
    assert.ok(Math.min(...ys) < y && Math.min(...ys) > y - 1, 'the eave hangs a little below the wall tops');
    let far = 0;
    for (let i = 0; i < pos.length; i += 3) {
      const dx = pos[i] - rect.cx, dz = pos[i + 2] - rect.cz;
      far = Math.max(far, Math.abs(-dx * rect.uz + dz * rect.ux));
    }
    assert.ok(Math.abs(far - (rect.hw + p.eave)) < 1e-4, 'the eaves overhang the long walls');
  }
});
