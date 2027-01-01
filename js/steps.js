// js/steps.js
// Long building work cut into steps: a generator that yields where it may pause. Run at once it is as if it were not cut
// (finish), or a few milliseconds of it between two frames, so that the picture goes on meanwhile (inSlices). Pure,
// tests/steps.test.mjs.

/** All of it at once; what the generator returns */
export function finish(steps) {
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

/**
 * As many steps as fit in `budget` ms, then `pause()` (a promise: the next frame), to the end. `running()` false ends it
 * where it is (someone else finishes the same generator at once). What the generator returns, or undefined
 */
export async function inSlices(steps, { pause, budget = 4, running = () => true, now = () => performance.now() }) {
  for (;;) {
    await pause();
    if (!running()) return undefined;
    const end = now() + budget;
    do {
      const step = steps.next();
      if (step.done) return step.value;
    } while (now() < end);
  }
}
