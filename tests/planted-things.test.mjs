// What lies or stands about without its owner: the boards of the Rega's four parties, a dinghy left at the shore, the bones of a
// mission's people once it is over
import test from 'node:test';
import assert from 'node:assert/strict';
import { plantedBoard } from '../js/missions-rega.js';
import { buildCraft } from '../js/sail-craft.js';
import { Cast } from '../js/mission-people.js';

test('the snowboard in the snow is built for the phone too, where it has no drawing', () => {
  for (const low of [false, true]) {
    const g = plantedBoard(0xf2c014, low); g.computeBoundingBox();
    assert.ok(g.attributes.color && g.attributes.position.count > 100, `low ${low}`);
    assert.ok(g.boundingBox.max.y > 1.2 && g.boundingBox.min.y < 0, 'it stands, its tail in the snow');
  }
});

test('nobody holds the lines of a dinghy left at the shore', () => {
  const s = { kind: 'dinghy', x: 0, z: 0, heading: 0, heel: 0, boom: 0.4, beta: 1, v: 0, plane: 0, aw: 4, luff: 1, crew: 0, omega: 0, over: false, right: 0 };
  const craft = buildCraft('dinghy', { bodies: null }), shown = () => { let n = 0; craft.hull.traverse((o) => { if (o.isMesh && o.visible) n++; }); return n; };
  craft.place(s, 0, 0); const sailed = shown();
  craft.place(s, 0, 0, 0, false); assert.equal(shown(), sailed - 2, 'the extension and the sheet\'s end are gone');
  craft.place(s, 0, 0); assert.equal(shown(), sailed, 'and back with the sailor');
});

test('the bones of a mission\'s people go off the GPU with the mission', () => {
  const run = { group: { add() {} }, cleanups: [] }, cast = new Cast(run, 2); let gone = 0;
  cast.pose.value.addEventListener?.('dispose', () => { gone++; });
  const count = cast.pose.value.addEventListener ? () => gone : () => { throw new Error('no buffer to let go'); };
  cast.people.push({ body: { release() { gone++; } } }, { body: null });
  for (const f of run.cleanups) f();
  assert.equal(count(), 2);
});
