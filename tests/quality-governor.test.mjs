// How much of the town a device draws (js/quality-governor.js): guessed at the first start, measured while one plays
import assert from 'node:assert/strict';
import test from 'node:test';
import { FIXED, GOVERNOR, createGovernor, guessLevel, readSaved, save } from '../js/quality-governor.js';
import { LEVELS } from '../js/quality.js';

/** Plays `s` seconds on a device: ms(level, pixels) from frame to frame, js(level) of it JavaScript */
const play = (g, s, ms, js = () => 5, quiet = true) => { const out = []; let t = 0; while (t < s * 1000) { const m = ms(g.level, g.pixels); t += m; const c = g.frame(m, js(g.level), quiet); if (c) out.push([Math.round(t / 1000), c.level, c.pixels]); } return out; };

test('the guess: a phone stays with its own profile, a small laptop starts lower', () => {
  assert.equal(guessLevel({ mobile: true, cores: 2, chore: 200 }), 3);
  assert.equal(guessLevel({ cores: 10, memory: 16, chore: 11 }), 3);
  assert.equal(guessLevel({ cores: 8, memory: 8, chore: 28 }), 2);
  assert.equal(guessLevel({ cores: 4, memory: 8, chore: 20 }), 1);
  assert.equal(guessLevel({ cores: 2, memory: 8, chore: 20 }), 0);
  assert.equal(guessLevel({}), 3, 'a browser that says nothing');
});
test('nothing is measured while the game settles, nor while it does not count', () => {
  const g = createGovernor({ level: 3 });
  assert.deepEqual(play(g, GOVERNOR.settle - 1, () => 60), []);
  assert.deepEqual(play(g, 60, () => 60, () => 5, false), []);
  assert.equal(g.level, 3);
});
test('a slow device goes down until it keeps up, and stays there', () => {
  const g = createGovernor({ level: 3 }), steps = play(g, 400, (l) => [15, 20, 26, 33][l]);
  assert.deepEqual(steps.map((s) => s[1]), [2, 1]);
  assert.ok(steps[0][0] <= GOVERNOR.settle + 3 * GOVERNOR.window);
});
test('a quick one stays at the top, one with headroom climbs back a level at a time', () => {
  assert.deepEqual(play(createGovernor({ level: 3 }), 300, () => 8.4), []);
  const g = createGovernor({ level: 1 }), steps = play(g, 300, () => 8.4);
  assert.deepEqual(steps.map((s) => s[1]), [2, 3]); assert.ok(steps[1][0] - steps[0][0] >= GOVERNOR.patience);
});
test('no to and fro: a level that has proved too much is not tried again', () => {
  const g = createGovernor({ level: 2 }), steps = play(g, 1800, (l) => (l === 3 ? 30 : 12));
  assert.deepEqual(steps.map((s) => s[1]), [3, 2]); assert.equal(g.ceiling, 2);
});
test('fewer pixels only at the bottom, and only when the JavaScript is not what takes the time', () => {
  const gpu = createGovernor({ level: 0 }); assert.deepEqual(play(gpu, 120, (_l, p) => (p ? 18 : 40)).map((s) => s.slice(1)), [[0, true]]);
  const cpu = createGovernor({ level: 0 }); assert.deepEqual(play(cpu, 120, () => 40, () => 32), []);
});
test('a browser that shows 30 pictures a second whatever is drawn: everything is drawn again, and stays so until the pace changes', () => {
  for (const level of [3, 1, 0]) {
    const g = createGovernor({ level }), steps = play(g, 900, () => 33.4, () => 6);
    assert.ok(steps.length <= level + 2, JSON.stringify(steps));
    assert.deepEqual([g.level, g.pixels, g.ceiling, g.keep], [level, false, 3, level]);
    assert.deepEqual(play(g, 400, () => 8.4).filter((s) => s[1] < level), [], 'and quick again: nothing taken away');
  }
  // on the way down the level to keep is still the one before; once a step has helped it is the new one
  const g = createGovernor({ level: 3 }); play(g, GOVERNOR.settle + 3 * GOVERNOR.window, () => 33.4);
  assert.ok(g.level < 3 && g.keep === 3);
  const slow = createGovernor({ level: 3 }); play(slow, 400, (l) => [15, 20, 26, 33][l]); assert.equal(slow.keep, 1);
  // too slow by itself at 30 and slower still later: the hold lets go
  const h = createGovernor({ level: 3 }); play(h, 200, () => 33.4); play(h, 100, (l) => [20, 28, 36, 45][l]); assert.equal(h.level, 0);
});
test('once through the menu and back to Automatic: the measured level and its ceiling are still there', () => {
  const box = new Map(), storage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
  for (const mode of ['high', 'medium', 'low']) {
    save(storage, 'q', { profile: 'desktop', mode, level: 2, ceiling: 2 });
    const s = readSaved(storage, 'q', 'desktop'); assert.deepEqual([s.level, s.measured, s.ceiling], [FIXED[mode], 2, 2]);
  }
});
test('what is kept: per profile, a fixed choice before the measured level; rubbish is none', () => {
  const box = new Map(), storage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
  assert.equal(readSaved(storage, 'q', 'desktop').level, null);
  save(storage, 'q', { profile: 'desktop', mode: 'auto', level: 1, ceiling: 2 });
  assert.deepEqual(readSaved(storage, 'q', 'desktop'), { mode: 'auto', level: 1, measured: 1, ceiling: 2 });
  assert.equal(readSaved(storage, 'q', 'mobile').level, null, 'measured with another profile');
  save(storage, 'q', { profile: 'desktop', mode: 'low', level: 0 }); assert.deepEqual([readSaved(storage, 'q', 'mobile').mode, readSaved(storage, 'q', 'mobile').level], ['low', 0]);
  box.set('q', '{"v":1,"mode":"x"'); assert.equal(readSaved(storage, 'q', 'desktop').mode, 'auto');
});
test('every level draws less than the one above, the top one all of the profile', () => {
  assert.equal(LEVELS.length, 4); assert.ok(Object.values(LEVELS[3]).every((v) => v === 1));
  for (let i = 1; i < 4; i++) for (const k of Object.keys(LEVELS[3])) assert.ok(LEVELS[i - 1][k] < LEVELS[i][k], `${k} ${i}`);
});
