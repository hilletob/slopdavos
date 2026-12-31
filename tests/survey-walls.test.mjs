import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeSurveyWalls, encodeSurveyWalls } from '../js/survey-walls-data.js';
import { solidAt, standing, wallColliders } from '../js/survey-walls.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { groundHeight } from '../js/terrain.js';

const file = readFileSync(new URL('../data/survey-walls.bin', import.meta.url)), CELLS = decodeSurveyWalls(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
const read = CELLS.map((c) => c.read()), SURVEY_WALLS = read.flatMap((c) => c.walls), SURVEY_STAIRS = read.flatMap((c) => c.stairs);

test('the file gives back what was written, to the centimetre', () => {
  const walls = [[-900.12, 30.5, -897.4, 31, 0.3, 12.04, 12.4, 1], [260, -4000, 262.5, -4001, 0.55, 900, 901.2, 0]], stairs = [[10, 20, -1.5, 3.2, 1.4, 10]];
  const bytes = encodeSurveyWalls(walls, stairs), back = decodeSurveyWalls(bytes.buffer).map((c) => c.read());
  const near = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= 0.021);
  assert.ok(walls.every((w) => back.flatMap((c) => c.walls).some((q) => near(w, q))) && near(stairs[0], back.flatMap((c) => c.stairs)[0]));
});

test('the surveyed walls stand in the ground, at a wall\'s height', () => {
  assert.ok(SURVEY_WALLS.length > 40000 && SURVEY_STAIRS.length > 60);
  for (const w of SURVEY_WALLS) {
    const [ax, az, bx, bz, t, ya, yb, kind] = w;
    assert.ok(w.every(Number.isFinite) && t >= 0.15 && t <= 1.5 && (kind === 0 || kind === 1), String(w));
    assert.ok(ya - groundHeight(ax, az) < 6.5 && yb - groundHeight(bx, bz) < 6.5, `too high at ${ax}, ${az}`);
  }
});

test('no surveyed wall stands on a carriageway', () => {
  const on = [];
  const cells = new Map(), C = 40;
  for (const r of DAVOS_DATA.roads) if (!r.tunnel && !r.bridge && !/^(footway|path|cycleway|steps|track|pedestrian)$/.test(r.kind)) for (let i = 2; i < r.pts.length; i += 2) {
    const s = [...r.pts.slice(i - 2, i + 2), r];
    for (let a = Math.floor((Math.min(s[0], s[2]) - 8) / C); a <= Math.floor((Math.max(s[0], s[2]) + 8) / C); a++) for (let b = Math.floor((Math.min(s[1], s[3]) - 8) / C); b <= Math.floor((Math.max(s[1], s[3]) + 8) / C); b++) { const k = a * 65536 + b; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(s); }
  }
  for (const [ax, az, bx, bz] of SURVEY_WALLS) {
    const x = (ax + bx) / 2, z = (az + bz) / 2;
    for (const [px, pz, qx, qz, r] of cells.get(Math.floor(x / C) * 65536 + Math.floor(z / C)) || []) {
      const dx = qx - px, dz = qz - pz, f = Math.max(0, Math.min(1, ((x - px) * dx + (z - pz) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(px + dx * f - x, pz + dz * f - z) < r.width / 2 - 0.2) on.push([x, z, r.name]);
    }
  }
  assert.deepEqual(on, []);
});

test('a wall gives way to what stands there already, and its collider follows its line', () => {
  const w = [0, 0, 4, 4, 0.3, 2, 2, 0], [c] = wallColliders([w], () => 0);
  const solid = solidAt([c]);
  assert.ok(solid(2, 2, 1) && !solid(3.5, 0.5, 1) && !solid(2, 2, 9));
  assert.equal(standing([w], solid).length, 0);
  assert.equal(standing([[10, 0, 14, 0, 0.3, 2, 2, 0]], solid).length, 1);
});
