// The houses of Filisur, Schmitten and Laret (tools/build-village-houses.mjs): what the generator wrote holds together
import test from 'node:test';
import assert from 'node:assert/strict';
import * as FILISUR from '../js/filisur-data.js';
import * as SCHMITTEN from '../js/schmitten-data.js';
import * as LARET from '../js/laret-data.js';

const VILLAGES = { FILISUR, SCHMITTEN, LARET };

test('every village has its houses, each with walls, and a roof over them', () => {
  for (const [name, { HOUSES, SPLAYED }] of Object.entries(VILLAGES)) {
    assert.ok(SPLAYED && HOUSES.length > 250, `${name}: ${HOUSES.length}`);
    for (const h of HOUSES) {
      const at = `${name} ${h.id || h.outline[0]}`;
      assert.ok(h.roofs.length && h.roofs.every((r) => r.tris.length), `${at}: roof`);
      for (const r of h.roofs) for (const t of r.tris) assert.ok(t.length === 9 && t.every(Number.isFinite), `${at}: roof triangle`);
      for (const f of h.faces) {
        assert.ok(Math.hypot(f.a[0] - f.b[0], f.a[1] - f.b[1]) > 0.01, `${at}: a wall of no length`);
        for (let i = 0; i < f.line.length; i++) assert.ok(Number.isFinite(f.line[i][0]) && Number.isFinite(f.line[i][1]) && (!i || f.line[i][0] >= f.line[i - 1][0]), `${at}: a wall's upper edge`);
      }
    }
  }
});

test('no house stands twice, neither within a village nor across two', () => {
  const seen = new Set();
  for (const { HOUSES } of Object.values(VILLAGES)) for (const h of HOUSES) {
    if (!h.id) continue;
    assert.ok(!seen.has(h.id), h.id); seen.add(h.id);
  }
});

test('the churches have their openings, the towers a clock and a cross', () => {
  for (const [D, id] of [[FILISUR, 'w1182256285'], [SCHMITTEN, 'w251395314.1']]) {
    const tower = D.HOUSES.find((h) => h.id === id);
    assert.ok(tower.arched?.length && tower.clocks?.length && tower.crosses?.length, id);
  }
});
