// Where the game listens from, and what a closed cabin lets in (js/audio-system.js, js/missions-parsenn.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { cabinSound } = await import('../js/audio-system.js');

test('a cabin shuts the town out: nothing changes outdoors, dull behind glass, silent in a tunnel', () => {
  assert.deepEqual(cabinSound(0), { gain: 1, cutoff: 20000 });
  const glass = cabinSound(0.7), bore = cabinSound(1);
  assert.ok(glass.gain > 0.1 && glass.gain < 0.25 && glass.cutoff < 1500);
  assert.equal(bore.gain, 0);
});

test('the ear is placed after the missions: a mission\'s own camera counts, not the player waiting at the roadside', () => {
  const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  const missions = main.indexOf('missions.update(dt, controllerManager, cameraSystem)'), ear = main.indexOf('audioSystem.update(dt');
  assert.ok(missions > 0 && ear > missions);
});
