// js/tidy-memory.js
// Safari lets JavaScript's memory grow to twice what is in use before it clears all of it up: of the game's ~630 MB that
// is ~1250, and with what lies outside of it the page reached the 1536 MB at which iOS ends it (iPhone 13 Pro, kernel log
// 2026-12-29: 61 and 84 s after the start). Clearing up can't be asked for, but it comes sooner the more a page
// allocates, and a buffer nobody writes to counts in full without taking up any memory. So on a phone such buffers are
// made and let go until an object from before has gone, which only a full collection does.
const SIZE = 64e6, EACH = 8, GAP = 30, TRIES = 24;

const task = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
/** Gives a buffer's memory back at once, not only when it is collected itself */
const letGo = (buffer) => { if (buffer.transfer) buffer.transfer(0); else structuredClone(buffer, { transfer: [buffer] }); };

/** Safari's engine (every browser on the iPhone): the others keep their memory in check by themselves */
export const tidies = (env = globalThis) => /^Apple/.test(env.navigator?.vendor || '') && typeof env.WeakRef === 'function';

const stats = { runs: 0, done: 0, ms: 0 };
export const tidyStats = () => ({ ...stats });
let running = null;

/** Has the garbage collected; resolves to whether it was. One at a time. */
export function tidyMemory({ Ref = globalThis.WeakRef, wait = task, make = (n) => new ArrayBuffer(n) } = {}) {
  return running ??= (async () => {
    const from = performance.now(), old = (() => new Ref({ old: true }))();
    let gone = false;
    try {
      await wait(0);
      for (let n = 0; n < TRIES && !gone; n++) {
        for (let i = 0; i < EACH; i++) letGo(make(SIZE));
        await wait(GAP);
        gone = !old.deref();
      }
    } catch { /* (no room for the buffer: nothing is lost) */ }
    stats.runs++; if (gone) stats.done++;
    stats.ms += performance.now() - from;
    running = null;
    return gone;
  })();
}

/** Every `every` s from now on, while the page is seen */
export function keepTidy(every) {
  return setInterval(() => { if (!document.hidden) tidyMemory(); }, every * 1000);
}
