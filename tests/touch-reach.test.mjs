// Everything can be reached with the fingers: an action without a touch button (`touch: false`) has something else on the screen
// that does the same, named here; and the buttons follow what is on offer (js/actions.js poll)
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { ActionRegistry } from '../js/actions.js';

const INSTEAD = {
  'missions-bars.js': { 'barista-act': 'the machine on the canvas' },
  'missions-gipfeli.js': { 'g-next': 'the two throws have a button each' },
  'missions-fun.js': { 'gp-': 'the buttons under the cabin' },
  'missions-mushrooms.js': { 'mu-': 'the cards' },
  'missions-pischahorn.js': { 'pi-slope-': 'the slopes on the map', 'pi-settle': "the plan's button" },
  'gta.js': { use: 'the big button (addTapButton)', drive: 'drive-touch' },
  'missions-mine-tour.js': { 'mt-q': 'the answers' },
  'missions-radar.js': { 'radar-fine-': "the panel's fines" },
  'missions-wef.js': { 'march-': 'the choices' },
  'missions-resort.js': { 'wax-': 'the boxes and the ski on the canvas', 'marshal-': 'the gestures' },
  'missions-sport.js': { 'xc-': 'the choice', 'dart-': 'the finger on the board' },
  'missions-gastro.js': { 'pz-': 'the toppings and the oven' },
  'missions-post.js': { 'post-tray': 'the trays' },
  'missions-samd.js': { 'samd-': 'dragging the view' },
  'missions-victoria.js': { 'vc-': 'the chores, the burners, the sides of the canvas' },
  'missions-drones.js': { 'drs-': 'the display itself' },
  'casino-room.js': { 'cas-': "the panel's own buttons" },
  'paraglide-free.js': { paraglide: "the wing's own button" }
};
test('an action without a touch button names what the fingers do instead', () => {
  const dir = new URL('../js/', import.meta.url), missing = [];
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.js'))) {
    for (const line of readFileSync(new URL(file, dir), 'utf8').split('\n')) {
      if (!/\btouch: false\b/.test(line) || line.trim().startsWith('//')) continue;
      for (const piece of line.split(/(?=\{ id: )/).filter((s) => s.startsWith('{ id: ') && /\btouch: false\b/.test(s))) {
        const id = piece.match(/^\{ id: ['`]([\w-]+)/)?.[1] || '?';
        if (!Object.keys(INSTEAD[file] || {}).some((k) => id.startsWith(k))) missing.push(`${file}: ${id}`);
      }
    }
  }
  assert.deepEqual(missing, []);
});

test('a button follows an action whose `when` turned true without anybody saying so', () => {
  const A = new ActionRegistry();
  let near = false, told = 0;
  A.layer('mission', [{ id: 'laser', label: 'Laser', when: () => near }]);
  A.subscribe(() => { told++; });
  A.poll();
  told = 0;
  assert.equal(A.poll(), false);
  near = true;
  assert.equal(A.poll(), true);
  assert.equal(told, 1);
  assert.equal(A.poll(), false);
});
