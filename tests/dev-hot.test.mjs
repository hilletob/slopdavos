import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// What tools/hot.py and tools/dev-hot.mjs (edited modules taken into the running game) rely on in the game's own files
const root = new URL('..', import.meta.url).pathname;
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('the game looks up what an edited module replaces, and play.html does not know the script', () => {
  assert.match(read('js/missions.js'), /new missionParts\.MissionRun\(/);
  assert.match(read('js/missions.js'), /export const missionParts = \{ MissionRun, FEATURES \}/);
  assert.match(read('js/event-world.js'), /rebuild\(total\)/);
  assert.match(read('js/i18n.js'), /export const phrases = \{ enToDe, missionIntros \}/);
  assert.doesNotMatch(read('play.html'), /dev-hot/);
});

test('the two tables of texts can be read out of js/i18n.js', () => {
  const source = read('js/i18n.js');
  for (const name of ['pairs', 'missionIntros']) {
    const table = new Function(`return ${source.match(new RegExp(`^const ${name} = (\\[[^]*?^\\]);`, 'm'))[1]}`)();
    assert.ok(table.length > 40 && table.every((row) => row.length === 2), name);
  }
});

test('an edit loads again what imports it, up to the lists; what main.js built needs a reload', () => {
  const script = `
import json, sys
sys.dont_write_bytecode = True
sys.path.insert(0, 'tools')
from hot import Hot
h = Hot('.')
print(json.dumps({f: h.closure([f], h.imports()) for f in sys.argv[1:]}))`;
  const files = ['missions-curling.js', 'missions-data-curling.js', 'event-tour.js', 'terrain.js', 'main.js', 'mission-people.js'];
  const plan = JSON.parse(execFileSync('python3', ['-c', script, ...files], { cwd: root, encoding: 'utf8' }));
  assert.deepEqual(plan['missions-curling.js'], { again: ['missions-curling.js', 'missions.js'], old: [], reload: [] });
  assert.ok(plan['missions-data-curling.js'].again.includes('missions-data.js'));
  assert.deepEqual(plan['event-tour.js'].again, ['event-sets.js', 'event-tour.js']);
  assert.deepEqual(plan['terrain.js'], { again: [], old: [], reload: ['terrain.js'] });
  assert.deepEqual(plan['main.js'].reload, ['main.js']);
  assert.ok(plan['mission-people.js'].old.length, 'the town keeps its own copy');
});
