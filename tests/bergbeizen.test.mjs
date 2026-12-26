import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { SITES, beizColliders } from '../js/bergbeizen.js';
import { groundHeight, surfaceHeight } from '../js/terrain.js';

// node --test tests/bergbeizen.test.mjs: the mountain restaurants' terraces (js/bergbeizen.js), and that no wall between two
// roofs stays up where its house came down (js/house-heights.js)

// (a point inside, also of a ring round a corner: the middle of its last three points)
const middle = (r) => [0, 1].map((k) => (r.at(-1)[k] * 2 + r.at(-2)[k] + r[0][k]) / 4);

test('the terraces: one stands on them, they lie over the ground, their skirts reach it', () => {
  for (const [name, S] of Object.entries(SITES)) for (const d of S.decks) {
    const m = middle(d.ring);
    assert.ok(Math.abs(surfaceHeight(...m) - d.y) < 0.02, `${name}: ${surfaceHeight(...m)} instead of ${d.y}`);
    for (const [x, z] of [m, ...d.ring]) {
      const g = groundHeight(x, z);
      assert.ok(g < d.y + 0.35, `${name}: the ground ${(g - d.y).toFixed(2)} m over the terrace at ${x}, ${z}`);
      // (the Strelapass stands on posts of its own)
      if (name !== 'strelapass') assert.ok(g > d.y - d.foot - 0.35, `${name}: its skirt ends ${(d.y - d.foot - g).toFixed(2)} m over the ground at ${x}, ${z}`);
    }
  }
});

test('the rails and bars: thin boxes of some length on their terrace', () => {
  for (const name of Object.keys(SITES)) for (const c of beizColliders(name)) {
    assert.ok([c.minX, c.maxX, c.minZ, c.maxZ, c.minY, c.maxY].every(Number.isFinite) && c.obb.hx > 0.3 && c.maxY > c.minY + 0.9, `${name}: a collider`);
  }
});

test('no wall between two roofs stands up over its lowered house', async () => {
  const dir = new URL('../js/', import.meta.url);
  let seen = 0;
  const over = (h) => {
    const tops = [...(h.roofs || []).flatMap((r) => (r.tris || []).flatMap((t) => [t[1], t[4], t[7]])), ...h.parts.map((p) => p.top)].filter(Number.isFinite);
    const walls = [...(h.steps || []).map((t) => Math.max(t[1], t[4], t[7])), ...(h.cliffs || []).map((c) => Math.max(c[4], c[5]))];
    seen += walls.length;
    return tops.length && walls.length ? Math.max(...walls) - Math.max(...tops) : -Infinity;
  };
  for (const f of readdirSync(dir).filter((n) => n.endsWith('-data.js'))) {
    const text = readFileSync(new URL(f, dir), 'utf8');
    if (!/lowerHouses\('/.test(text) || !/steps:|cliffs:/.test(text)) continue;
    const now = (await import(new URL(f, dir))).HOUSES || [];
    globalThis.HOUSES_AS_SURVEYED = true;
    const then = (await import(new URL(`${f}?surveyed`, dir))).HOUSES || [];
    delete globalThis.HOUSES_AS_SURVEYED;
    // (a dozen stand over their roofs in the survey already: parapets, a barn's gable)
    now.forEach((h, i) => assert.ok(over(h) < Math.max(0.5, over(then[i]) + 0.3), `${f} ${h.name}: a wall ${over(h).toFixed(1)} m over its highest roof`));
  }
  assert.ok(seen > 1000, `${seen} walls`);
});
