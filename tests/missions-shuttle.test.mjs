import assert from 'node:assert/strict';
import test from 'node:test';
import { getMission } from '../js/missions-data.js';
import { medalFor } from '../js/missions-progress.js';
import { BASES } from '../js/homebase.js';
import { HOLD, SHUTTLE_MISSION as M, SHUTTLE_PADS, ZONE, createShuttle, stepShuttle } from '../js/missions-data-shuttle.js';
import { RADIO, patrolCall, radioLine } from '../js/radio.js';
import { voiceClips } from '../js/voice-lines.js';
import { groundHeight } from '../js/terrain.js';
import { playShuttle } from './helpers/shuttle-bots.mjs';

test('the shuttle: its pads are level, clear of the owners\' own, the straight way back is closed', () => {
  assert.equal(getMission('wef-shuttle'), M);
  assert.deepEqual([M.event, M.season, M.mode], ['wef', 'winter', 'helicopter']);
  for (const id of ['schatzalp', 'lydia']) {
    const p = SHUTTLE_PADS[id], own = BASES.find((b) => b.id === id).heli, h = Array.from({ length: 12 }, (_, i) => groundHeight(p.x + Math.cos(i) * p.r, p.z + Math.sin(i) * p.r));
    assert.ok(Math.hypot(p.x - own.x, p.z - own.z) > 20, `${id}: the owner's helicopter stands there`);
    assert.ok(Math.max(...h) - Math.min(...h) < 0.6, `${id}: ${Math.max(...h) - Math.min(...h)}`);
  }
  const off = (a, b) => { const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz); return Math.abs((ZONE.x - a.x) * dz - (ZONE.z - a.z) * dx) / L; };
  const P = SHUTTLE_PADS;
  assert.ok(off(P.lydia, P.lago) < ZONE.r / 2 && off(P.lago, P.schatzalp) > ZONE.r + 40, 'the way out is open, the way back is not');
  for (const q of [P.lago, P.schatzalp, P.lydia, HOLD]) assert.ok(Math.hypot(q.x - ZONE.x, q.z - ZONE.z) > ZONE.r + 200);
});

test('flown well it is gold, badly still a medal; through the closed airspace the air force comes', () => {
  const best = playShuttle({ skill: 1 }), poor = playShuttle({ skill: 0.3, seed: 7 });
  assert.ok(best.done && poor.done);
  assert.equal(medalFor(best.points, M.medals, true), 'gold', `${best.points}`);
  assert.equal(best.g.breaches, 0);
  assert.ok(best.points > poor.points && medalFor(poor.points, M.medals, true), `${best.points} ${poor.points}`);
  for (const e of ['aboard', 'cleared', 'off', 'down', 'next', 'hold', 'land', 'end']) assert.ok(best.events.includes(e), e);
  const straight = playShuttle({ skill: 1, straight: true });
  assert.match(String(straight.fail), /closed airspace/);
  const rude = playShuttle({ skill: 1, waits: false });
  assert.ok(rude.done && rude.g.breaches === 1 && rude.events.includes('uncleared') && rude.points < best.points);
  assert.equal(M.summary(best.st).length, 3);
});

test('off without the guests: nobody has been flown, down again and they get in', () => {
  const g = createShuttle(), at = (o) => ({ mode: 'helicopter', x: SHUTTLE_PADS.lago.x, z: SHUTTLE_PADS.lago.z, heading: 0, speed: 0, verticalSpeed: 0, agl: 0.25, dt: 0.1, ...o });
  const run = (o, s) => { for (let i = 0; i < s * 10; i++) stepShuttle(g, at(o)); };
  run({}, 2); run({ agl: 10 }, 2);
  assert.deepEqual([g.stage, g.breaches], ['board', 1]);
  run({}, 6.2); assert.equal(g.cleared, false, 'the tower has not spoken');
  run({}, 3); assert.equal(g.cleared, true);
  run({ agl: 10 }, 0.3); assert.deepEqual([g.stage, g.breaches], ['fly', 1]);
  run({ agl: 40, verticalSpeed: -16 }, 3); assert.ok(g.comfort < 95 && g.events.some((e) => e.kind === 'rough'));
});

test('the radio: every mission of the table has its steps, every line its clip; the patrol says what fits', () => {
  const ids = new Set(voiceClips().map((c) => c.id));
  for (const [id, R] of Object.entries(RADIO)) {
    const def = getMission(id), steps = new Set(['start', 'done', ...def.objectives.map((o) => o.id)]);
    for (const [step, line] of Object.entries(R)) { assert.ok(steps.has(step), `${id}: ${step}`); assert.ok(ids.has(line), line); }
    assert.equal(radioLine({ def, phase: 'running', index: 0 }), R.start); assert.equal(radioLine({ def, phase: 'done', index: def.objectives.length }), R.done || null); assert.equal(radioLine({ def, phase: 'intro', index: 0 }), null);
  }
  assert.equal(radioLine({ def: getMission('mtb-race'), phase: 'running', index: 0 }), null);
  const s = { on: true, cause: 'gate', driving: true, held: false };
  assert.deepEqual([patrolCall(s, 0), patrolCall({ ...s, cause: 'people' }, 0), patrolCall(s, 1), patrolCall(s, 2), patrolCall({ ...s, driving: false }, 3), patrolCall({ ...s, held: true }, 3), patrolCall({ ...s, on: false }, 0)],
    ['police-gate', 'police-halt', 'police-again-0', 'police-again-1', 'police-foot', 'police-held', null]);
});
