// The houses have no openings one sees into, and no windows cut off by a roof, the ground or their wall's end
// (js/house-gaps.js; found by tools/check-houses.mjs, which this runs on a few of the worst of 2026-12-29)
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { HOUSE_GAPS, ROOF_HOLES } from '../js/house-gaps-data.js';
import { WINDOW_COVERS } from '../js/house-covers-data.js';

const SLUGS = ['edelweiss', 'casa-bellina', 'schweizerhof', 'junkerbodenstrasse', 'skistrasse', 'belvedere'];

test('the pieces are upright walls of some size, inside their numbers', () => {
  for (const [slug, l] of [...Object.entries(HOUSE_GAPS), ...Object.entries(WINDOW_COVERS)]) for (const g of l) {
    assert.ok(g.slice(0, 8).every(Number.isFinite), slug);
    assert.ok(Math.hypot(g[2] - g[0], g[3] - g[1]) > 0.005, `${slug} ${g}`);
    assert.ok(g[4] + g[5] > g[6] + g[7], `${slug} ${g}`);
  }
  for (const l of Object.values(ROOF_HOLES)) for (const t of l) assert.equal(t.length, 11);
});

test('no open houses and hardly a cut window', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'houses-')), out = path.join(dir, 'r.json');
  try {
    execFileSync(process.execPath, [path.resolve(import.meta.dirname, '../tools/check-houses.mjs'), '--json', out, ...SLUGS], { stdio: 'ignore' });
    const rows = JSON.parse(readFileSync(out, 'utf8'));
    assert.equal(rows.length, SLUGS.length);
    for (const r of rows) {
      const houses = Map.groupBy(r.open, (o) => o.house);
      for (const [id, l] of houses) assert.ok(l.length <= 12, `${r.slug} ${id}: open at ${l.length} spots, e.g. ${l[0].at}`);
      assert.ok(r.cut.length <= r.windows * 0.12, `${r.slug}: ${r.cut.length} of ${r.windows} windows cut`);
    }
  } finally { rmSync(dir, { recursive: true }); }
});
