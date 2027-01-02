import { QUALITY } from './quality.js';
import { worldReady } from './world-ready.js';
// js/build-turns.js
// The phone builds the town round the player while they play: the streets' cells (js/world-stream.js), the houses and models
// (js/frame-guard.js createSceneryQueue), the ground in detail (js/terrain.js). Each kept to a few ms at a time, but after a
// jump on the map all of them worked within the same frame, and the picture stood still for the sum. So they take turns:
// one of them a frame. The streets wait here, and js/main.js says each frame whose turn it is.

const waiting = [], SHARE = 4; // ms of a turn in which a builder goes straight on
let since = -Infinity; // (when the streets had their last turn)
const inTurns = () => QUALITY.mobile && worldReady();
/**
 * Resolves when a cell's builder may go on: after `ms` while the game loads (and on the desktop), in its turn once one plays. Many
 * steps do next to nothing: one that comes early in its turn goes on at once, or each would cost a frame (the streets round
 * Dorf stood after 21 s instead of 12 then, 2027-01-02).
 */
export const buildTurn = (ms = 0, now = performance.now()) => new Promise((resolve) => {
  if (!inTurns()) setTimeout(resolve, ms);
  else if (now - since < SHARE) resolve();
  else waiting.push(resolve);
});

/**
 * Each frame's turn: `ground`, whether the ground has been built at in this frame (that was the turn then, but never more than
 * two in a row); `others()` lets the houses and models have theirs and gives back whether they took it (every second frame at
 * most, which leaves the next to the streets). Gives back who had it.
 */
export function createBuildTurns() {
  let inRow = 0;
  return (ground, others = null) => {
    if (ground && inRow < 2) { inRow++; return 'ground'; }
    inRow = 0;
    if (others?.()) return 'others';
    if (!waiting.length) return null;
    since = performance.now();
    waiting.shift()();
    return 'streets';
  };
}
