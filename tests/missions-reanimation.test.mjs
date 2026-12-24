import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BEAT, CPR, PATIENT, REANIMATION_MISSION as M, REANIMATION_MISSIONS, ROUTE_LENGTH, ROUTE_PTS, arrive, beatAt, clearOf, createHeart, heartHint, heartScore, multOf, stepHeart
} from '../js/missions-data-reanimation.js';
import { MISSIONS, getMission } from '../js/missions-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { payOf } from '../js/economy.js';
import { medalFor } from '../js/missions-progress.js';
import { loadI18n } from './helpers/dom-stub.mjs';
import { frameWith } from './helpers/frames.mjs';
import { playHeart } from './helpers/reanimation-bots.mjs';

const frame = frameWith({ mode: 'car', dt: 1 / 30 }), dice = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

test('the heart alarm: registered, paid, on the Sertigerstrasse', () => {
  assert.deepEqual(REANIMATION_MISSIONS, [M]);
  assert.ok(MISSIONS.includes(M) && getMission('ambulanz-herzalarm') === M && payOf(M));
  assert.match(readFileSync(new URL('../js/missions-world.js', import.meta.url), 'utf8'), /case 'heart'/);
  const st = M.createState();
  for (const o of M.objectives) assert.equal(o.check(frame({ x: M.start.x, z: M.start.z }), st).done, false);
  assert.equal(M.summary(st).length, 3);
  assert.ok(ROUTE_LENGTH > 1150 && ROUTE_LENGTH < 1300);
  const roads = DAVOS_DATA.roads.filter((r) => r.name === 'Sertigerstrasse');
  const near = (x, z) => Math.min(...roads.map((r) => { let m = 1e9; for (let i = 0; i + 3 < r.pts.length; i += 2) { const ax = r.pts[i], az = r.pts[i + 1], dx = r.pts[i + 2] - ax, dz = r.pts[i + 3] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(ax + dx * t - x, az + dz * t - z)); } return m; }));
  for (let i = 0; i < ROUTE_PTS.length; i += 2) assert.ok(near(ROUTE_PTS[i], ROUTE_PTS[i + 1]) < 1.8, `${ROUTE_PTS[i]}, ${ROUTE_PTS[i + 1]}`);
  const d = near(PATIENT.x, PATIENT.z);
  assert.ok(d > 5 && d < 14, `on the meadow beside it: ${d}`);
  assert.ok(60 / BEAT >= 100 && 60 / BEAT <= 120 && CPR.set === 30 && CPR.breaths === 2, 'as the guidelines have it');
});

test('the flow: built by pressing in the beat, gone after a pause', () => {
  const g = createHeart(); arrive(g, 80);
  const run = (s, press) => { for (let t = 0; t < s; t += 1 / 120) { const { i, off } = beatAt(g); const due = press && g.phase === 'set' && g.beatDone < i && Math.abs(off) < 0.01; stepHeart(g, 1 / 120, { press: due, left: g.crowd.l > 0.6, right: g.crowd.r > 0.6 }); } g.events.length = 0; };
  run(14, true);
  assert.ok(g.flow > 0.6 && g.combo > 15 && g.mult > 1, `${g.flow} ${g.combo}`);
  const f = g.flow, r = g.reserve; run(3, false);
  assert.ok(g.flow < f * 0.55 && g.reserve < r, `${g.flow}`);
  // beside the beat: hardly any flow, the multiplier goes
  const h = createHeart(); arrive(h, 80);
  for (let t = 0, k = 0; t < 14; t += 1 / 120) { const due = h.clock > (k + 0.5) * BEAT && h.phase === 'set'; if (due) k++; stepHeart(h, 1 / 120, { press: due, left: h.crowd.l > 0.6, right: h.crowd.r > 0.6 }); }
  assert.ok(h.flow < 0.4 && h.mult === 1 && h.count.off > 10, `${h.flow} ${h.mult} ${h.count.off}`);
  assert.equal(multOf(100), 4);
});

test('the shock: only when everyone is clear, and hands off while the device listens', () => {
  const g = createHeart(); arrive(g, 80);
  Object.assign(g, { phase: 'look', aed: 1, lookT: 1 });
  stepHeart(g, 1 / 60, { press: true });
  assert.ok(g.lookT < 0.1 && g.events.some((e) => e.kind === 'touched'));
  g.phase = 'clear'; g.crowd.l = 0.9; g.events.length = 0;
  assert.ok(!clearOf(g) && /back first/.test(heartHint(g)));
  stepHeart(g, 1 / 60, { act: true });
  assert.ok(g.shocks === 0 && g.events.some((e) => e.kind === 'notClear'));
  stepHeart(g, 1 / 60, { left: true });
  stepHeart(g, 1 / 60, { act: true });
  assert.equal(g.shocks, 1);
});

test('the bots: a steady hand makes gold, a poor one takes more shocks; nobody pressing ends it', () => {
  for (const seed of [7, 42]) {
    const at = (skill, driveS) => { const { g } = playHeart(skill, { driveS, rnd: dice(seed) }); return { g, medal: medalFor(heartScore({ driveS, crashes: 0, game: g }), M.medals, true) }; };
    const top = at(0.85, 95), mid = at(0.4, 130);
    assert.ok(top.g.alive && top.g.shocks === 2);
    assert.equal(top.medal, 'gold');
    assert.ok(mid.g.alive && mid.medal !== 'gold', mid.medal);
  }
  const g = createHeart(); arrive(g, 80);
  for (let t = 0; t < 200 && g.reserve > 0; t += 1 / 30) stepHeart(g, 1 / 30, {});
  assert.match(M.objectives[1].check(frame({ mode: 'person' }), { ...M.createState(), game: g }).fail, /Rega/);
});

test('the heart alarm speaks German', async () => {
  const { setLanguage, t } = await loadI18n();
  setLanguage('de');
  for (const s of [M.title, M.intro, M.finish, ...M.objectives.map((o) => o.title)]) assert.notEqual(t(s), s, s);
  const src = readFileSync(new URL('../js/missions-reanimation.js', import.meta.url), 'utf8') + readFileSync(new URL('../js/missions-data-reanimation.js', import.meta.url), 'utf8');
  for (const [, s] of src.matchAll(/(?:flash\(|return |\? |: |hint: |t\()'([A-Z][^'\\]{9,}[a-z!?…)])'/g)) if (/ /.test(s)) assert.notEqual(t(s), s, s);
  assert.doesNotMatch(M.summary(M.createState()).map(t).join(' '), /ß/);
  setLanguage('en');
});
