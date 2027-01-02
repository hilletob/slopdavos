// js/tidy-memory.js
// Safari lets JavaScript's memory grow to twice what is in use before it clears all of it up: of the game's ~630 MB that
// is ~1250, and with what lies outside of it the page reached the 1536 MB at which iOS ends it (iPhone 13 Pro, kernel log
// 2026-12-29: 61 and 84 s after the start). Clearing up can't be asked for, but it comes sooner the more a page
// allocates, and a buffer nobody writes to counts in full without taking up any memory. So on a phone such buffers are
// made and let go until an object from before has gone, which only a full collection does.
const SIZE = 64e6, EACH = 8, GAP = 30, TRIES = 40, MARKS = 6, NUDGE = 2, NUDGE_GAP = 40;

const task = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
/** Gives a buffer's memory back at once, not only when it is collected itself */
const letGo = (buffer) => { if (buffer.transfer) buffer.transfer(0); else structuredClone(buffer, { transfer: [buffer] }); };

/** Safari's engine (every browser on the iPhone): the others keep their memory in check by themselves */
export const tidies = (env = globalThis) => /^Apple/.test(env.navigator?.vendor || '') && typeof env.FinalizationRegistry === 'function';

const stats = { runs: 0, done: 0, ms: 0 };
export const tidyStats = () => ({ ...stats });
let running = null, clearedAt = -Infinity; // (when all of it was cleared up last, by the browser itself or for us)
// Whether it has been done is told by objects from the time before (a small collection takes only what is new, those have
// outlived such). The browser says when they are gone; asking for them (WeakRef) while it collects would keep them.
let round = 0, latest = -1, registry = null, kept = null;
const mark = () => {
  registry ??= new FinalizationRegistry((n) => { if (n > latest) { latest = n; clearedAt = performance.now(); } });
  kept = Array.from({ length: MARKS }, () => ({ round }));
  for (const o of kept) registry.register(o, round);
};
/** Lets the objects from before go; gives back whether one of them has gone */
function watchOld() {
  if (!kept) mark();
  const from = round++;
  mark();
  return () => latest >= from;
}

/**
 * Has the garbage collected; resolves to whether it was. One at a time. `each`: how many buffers at once. While one plays few: what
 * is made while the browser is clearing up already has it stop the page for it, and the picture with it.
 */
export function tidyMemory({ each = EACH, watch = watchOld, wait = task, make = (n) => new ArrayBuffer(n) } = {}) {
  return running ??= (async () => {
    const from = performance.now(), done = watch();
    let gone = false;
    try {
      await wait(0);
      for (let n = 0; n < (TRIES * EACH) / each && !gone; n++) {
        for (let i = 0; i < each; i++) letGo(make(SIZE));
        await wait(GAP);
        gone = done();
      }
    } catch { /* (no room for the buffer: nothing is lost) */ }
    stats.runs++; if (gone) stats.done++;
    stats.ms += performance.now() - from;
    running = null;
    return gone;
  })();
}

/**
 * A build step runs for a second and more without a pause, and its garbage was the highest the page ever stood (1550-1700 MB
 * while loading): there is no waiting for the collection inside one, but the buffers alone bring it about sooner. So for as
 * long as much is built, `proto[method]` (a geometry's setAttribute: every builder gets there all the time) also makes some,
 * once in `gap` ms at most. Returns { nudge, stop }: nudge() for a step that builds no geometry, stop() gives the method back.
 */
export function tidyBetween(proto, method, { gap = NUDGE_GAP, clock = () => performance.now(), make = (n) => new ArrayBuffer(n) } = {}) {
  const own = proto[method];
  let last = -Infinity, on = true;
  const nudge = () => {
    const now = clock();
    if (!on || now - last < gap) return;
    last = now;
    try { for (let i = 0; i < NUDGE; i++) letGo(make(SIZE)); } catch { /* (no room for the buffer: nothing is lost) */ }
  };
  const wrapped = function (a, b) { nudge(); return own.call(this, a, b); };
  proto[method] = wrapped;
  return { nudge, stop() { on = false; if (proto[method] === wrapped) proto[method] = own; } };
}

/**
 * The same while one plays: nothing where all was cleared up within the last `every` s (a part of the scenery built asked for it each
 * time, four times a second on a drive through the town, and the picture stood still a fifth of the time: 2027-01-02).
 */
export function tidyIfDue(every, { clock = () => performance.now(), last = () => clearedAt, tidy = tidyMemory } = {}) {
  return clock() - last() < every * 1000 ? Promise.resolve(false) : tidy({ each: 1 });
}

/** Every `every` s from now on, while the page is seen; `playing`: as tidyIfDue */
export function keepTidy(every, { playing = false } = {}) {
  return setInterval(() => { if (!document.hidden) playing ? tidyIfDue(every) : tidyMemory(); }, playing ? 1000 : every * 1000);
}
