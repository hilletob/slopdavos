import test from 'node:test';
import assert from 'node:assert/strict';
import { LAMP_ROADS, LAMP_SITES } from '../js/lamp-sites-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';

const roads = new Map(DAVOS_DATA.roads.map((r) => [r.id, r]));
const at = (name) => LAMP_SITES.filter((l) => roads.get(LAMP_ROADS[l[3]]).name === name);

test('every lamp stands by a street there is, beside its carriageway and looking at it', () => {
  assert.ok(LAMP_SITES.length > 800 && LAMP_SITES.length < 1300, `${LAMP_SITES.length}`);
  let askew = 0; // (by a hairpin the other leg may be the nearer one)
  for (const [x, z, deg, road, kind] of LAMP_SITES) {
    const r = roads.get(LAMP_ROADS[road]);
    assert.ok(r && kind >= 0 && kind <= 2, `${x}, ${z}`);
    let d = Infinity, foot = null;
    for (let i = 2; i < r.pts.length; i += 2) {
      const [ax, az, bx, bz] = r.pts.slice(i - 2, i + 2), dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      const e = Math.hypot(ax + dx * t - x, az + dz * t - z);
      if (e < d) { d = e; foot = [ax + dx * t, az + dz * t]; }
    }
    assert.ok(d > r.width / 2 + 0.2 && d < r.width / 2 + 5, `${r.name || r.id}: ${d - r.width / 2} m from the edge at ${x}, ${z}`);
if ((foot[0] - x) * Math.cos(deg * Math.PI / 180) + (foot[1] - z) * Math.sin(deg * Math.PI / 180) < 0.8 * d) askew++;
  }
  assert.ok(askew < 5, `${askew}`);
});

test('no two lamps on one spot, the roads out of the town are dark', () => {
  const cells = new Set();
  for (const [x, z] of LAMP_SITES) { const k = `${Math.round(x / 4)}/${Math.round(z / 4)}`; assert.ok(!cells.has(k), k); cells.add(k); }
  assert.ok(!LAMP_SITES.some((l) => /Flüela/.test(roads.get(LAMP_ROADS[l[3]]).name) && l[0] > 2050));
  assert.ok(!LAMP_SITES.some((l) => /Dischma/.test(roads.get(LAMP_ROADS[l[3]]).name) && l[0] > 1700));
});

test('the Promenade and the Talstrasse are lit, the quarters by one row; no lamp by rule on a street without evidence', () => {
  assert.ok(at('Promenade').length > 60 && at('Talstrasse').length > 60);
  assert.ok(!at('Sertigerstrasse').length && !at('Börtjistrasse').length);
  assert.ok(at('Obere Strasse').length > 25 && at('Obere Strasse').every((l) => l[4] === 1));
});

test('the masts measured in the laser points: hundreds, of a lamp\'s height', () => {
  const tall = LAMP_SITES.filter((l) => l[5]).map((l) => l[5] / 10);
  assert.ok(tall.length > 700 && tall.every((h) => h >= 5 && h <= 13), `${tall.length}`);
});

test('bent arms over the main streets, plain masts in the quarters, a few with two or four heads (laser points, photographs)', () => {
  const shape = (l) => l[6] ?? (l[4] ? 1 : 0), share = (list, k) => list.filter((l) => shape(l) === k).length / list.length;
  assert.ok(share(at('Promenade'), 0) > 0.9 && share(at('Talstrasse'), 0) > 0.9 && share(LAMP_SITES.filter((l) => l[4]), 1) > 0.9);
  assert.ok(LAMP_SITES.every((l) => [0, 1, 2, 4].includes(shape(l))) && LAMP_SITES.filter((l) => shape(l) > 1).length === 2);
});
