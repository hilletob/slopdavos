import assert from 'node:assert/strict';
import test from 'node:test';
import { MISSIONS } from '../js/missions-data.js';
import { BRIEFS, BRIEF_MAX, briefText } from '../js/mission-briefs.js';
import { germanOf } from '../js/messages.js';

test('every mission has a short briefing in both languages, and none is left over', () => {
  for (const m of MISSIONS) {
    const pair = BRIEFS[m.id];
    assert.ok(pair, `${m.id} has a brief (js/mission-briefs.js)`);
    for (const text of pair) assert.ok(text.length >= 20 && text.length <= BRIEF_MAX, `${m.id}: ${text.length} characters`);
    assert.ok(!pair[1].includes('ß'), m.id);
    assert.equal(briefText(m), pair[0]);
    assert.equal(germanOf(pair[0], (v) => v), pair[1]);
    assert.ok(pair[0].length < m.intro.length, `${m.id}: shorter than the whole briefing`);
  }
  assert.deepEqual(Object.keys(BRIEFS).filter((id) => !MISSIONS.some((m) => m.id === id)), []);
  assert.equal(briefText({ id: 'new-one', intro: 'The whole text.' }), 'The whole text.');
});
