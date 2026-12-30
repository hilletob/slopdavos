import { KEYS } from './storage-keys.js';
import { tidies, tidyMemory } from './tidy-memory.js';

// js/moving.js
// The small page between two towns (moving.html). A phone that moves beyond the part of the valley it has built loads the
// game's page again. Loaded straight away, the new page came on top of the old one: Safari held the old town (~1240 MB)
// for another 5 to 10 s, and the two together reached the 1536 MB at which iOS ends the page. Here nothing is loaded
// until the old one has gone; then the game starts at the address it was left at.
// sw.js gives this page a header (Cross-Origin-Opener-Policy) at which Safari puts it into a new process: the old town goes
// with the old one, and the limit counts afresh. Without the service worker (private mode) it stays the same process, in
// which Safari lets go of the old page when it likes, mostly within 3 s: so it is cleared up here as well.
const GAP = 100, LIMIT = 4000; // ms: between two clear-ups, and how long this page tries
const FASTER = 0.6; // a clear-up this much shorter than the longest: the old town is no longer gone through
const HAND_BACK = 2000; // ms Safari takes to give the memory back once it is free

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** The game's address for the one this page was opened with */
export const gameAddress = ({ search, hash }) => `./play.html${search}${hash}`;

/** Clears up until the old page has gone; gives back whether it was seen to go. A page can't ask for that, but clearing up
 *  takes long while the old town is still in use somewhere (130 ms on a Mac) and gets short as soon as it is not (45). */
export async function oldPageGone({ tidy = tidyMemory, pause = wait, clock = () => performance.now() } = {}) {
  const end = clock() + LIMIT;
  let longest = 0, short = 0;
  while (clock() < end) {
    await pause(GAP);
    const from = clock();
    if (!await tidy()) return false;
    const took = clock() - from;
    longest = Math.max(longest, took);
    short = took < longest * FASTER ? short + 1 : 0;
    if (short >= 2) { await pause(HAND_BACK); return true; }
  }
  return false;
}

if (typeof document !== 'undefined' && document.getElementById('moving-status')) {
  let breath = 0;
  try {
    if ((localStorage.getItem(KEYS.language) || navigator.language).startsWith('de')) {
      document.documentElement.lang = 'de';
      document.getElementById('moving-status').textContent = 'Die Stadt wird verschoben …';
    }
    breath = Number(sessionStorage.getItem(KEYS.moving)) || 0; // (ms, asked for by the page that left)
    sessionStorage.removeItem(KEYS.moving); // (taken here: the game need not wait again)
  } catch { /* (storage off) */ }
  const breathed = wait(breath);
  try { if (tidies()) await oldPageGone(); } catch { /* (on with it all the same) */ }
  await breathed;
  location.replace(gameAddress(location));
}
