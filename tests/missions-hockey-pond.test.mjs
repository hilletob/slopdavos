import assert from 'node:assert/strict';
import test from 'node:test';
import { POND, POND_MISSION, POND_RINK, createPondMatch } from '../js/missions-data-outdoor.js';
import { NONE, SEEDS, decent, good, masher, playMatch, reach, sound, wins } from './helpers/hockey-bots.mjs';

// tests/missions-hockey-pond.test.mjs — whole matches on the pond played by bots with seeds (see tests/missions-hockey-matches.test.mjs).

test('the pond: three against three, to five or the clock, then the next goal', () => {
  const all = SEEDS.concat(SEEDS.map((s) => s + 40)), play = (bot, seeds = all) => seeds.map((s) => playMatch(s + 500, bot(s), { rink: POND_RINK, rules: createPondMatch(1).rules, watch: sound(null, POND_RINK) }));
  const mash = play(masher, SEEDS.slice(0, 20)), fair = play(decent), best = play(good), M = POND_MISSION;
  for (const g of [...mash, ...fair, ...best]) {
    assert.equal(g.phase, 'done');
    assert.equal(g.players.length, 6);
    assert.ok(Math.max(g.us, g.them) === POND.firstTo || g.clock >= POND.clockS - 0.1, `${g.us}:${g.them} at ${g.clock}`);
    assert.ok(g.us <= POND.firstTo && g.them <= POND.firstTo && g.clock <= POND.capS + 1);
  }
  assert.ok(wins(mash) <= 3, `the masher wins ${wins(mash)} of 20`);
  assert.ok(wins(fair) >= 48 && wins(fair) <= 74, `the decent player wins ${wins(fair)} of 80`);
  assert.ok(reach(fair, M, 'silver') >= 36, `the decent player reaches silver ${reach(fair, M, 'silver')} times of 80`);
  assert.ok(reach(best, M, 'gold') >= 28, `the good one gold ${reach(best, M, 'gold')} times of 80`);
  assert.equal(reach(play(() => () => NONE, SEEDS.slice(0, 20)), M, 'bronze'), 0, 'who stands there gets nothing');
});
