// js/police-watch.js
// What a patrol car of the town's traffic notices of the player's driving: somebody has to leap out of the way, a cyclist
// or another car is run into. If one of them sees it, it comes after the player (js/wef-pursuit.js has the chase, js/wef-pursuit-world.js
// the runtime). Nobody sees it: nothing happens. No three.js and no DOM (tests/police-watch.test.mjs).

export const WATCH = {
  sight: 80, near: 26, cone: -0.17, // m they see ahead of them (cos of the half angle: a little more than the front half); m all round, by ear and mirror
  ram: 2.6, own: 2.5, // m/s of the blow; m/s you drove at least: who is run into while standing is not at fault
  keep: 1.6, every: 0.2 // s something stays to be noticed (they come round a corner); s between two looks
};

/**
 * The nearest of `patrols` [{ x, z, yaw }] that sees the place `at`, or null. `clear(ax, az, bx, bz)`: no house between them
 */
export function witness(patrols, at, clear = () => true, W = WATCH) {
  let best = null, bestD = W.sight;
  for (const c of patrols) {
    const dx = at.x - c.x, dz = at.z - c.z, d = Math.hypot(dx, dz);
    if (d >= bestD || (d > W.near && (dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw)) / d < W.cone) || !clear(c.x, c.z, at.x, at.z)) continue;
    best = c; bestD = d;
  }
  return best;
}

/** Collects what the player does and tells when a patrol has seen it: note() as it happens, step(dt, patrols, clear) every frame → null | { cause, by } */
export function createWatch(W = WATCH) {
  let pending = null, look = 0;
  return {
    /** `cause`: 'people' | 'bike' | 'car'; for a blow its speed and how fast the player drove */
    note(cause, x, z, { blow = Infinity, own = Infinity } = {}) {
      if (blow < W.ram || Math.abs(own) < W.own) return false;
      pending = { cause: pending && pending.cause !== 'car' ? pending.cause : cause, x, z, t: W.keep }; // (somebody in danger weighs more than a dent)
      look = 0;
      return true;
    },
    step(dt, patrols, clear) {
      if (!pending) return null;
      if ((look -= dt) <= 0) {
        look = W.every;
        const by = witness(patrols(), pending, clear, W);
        if (by) { const cause = pending.cause; pending = null; return { cause, by }; }
      }
      if ((pending.t -= dt) <= 0) pending = null;
      return null;
    },
    clear() { pending = null; }
  };
}
