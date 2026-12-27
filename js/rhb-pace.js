// js/rhb-pace.js
// The time lapse on the RhB (js/rhb.js `lapse`, the action in js/gta.js): between two stations the trains run several times as
// fast, whether the player rides along, drives or has the driver's mission (js/missions-fun.js). It eases off by itself before
// every stop, so that one can get off or brake at the board, and goes on after it. Pure functions: tests/rhb-pace.test.mjs.

export const LAPSE = {
  most: 6, // × the time
  ease: 55, // m of the way for each step of it, on the way down to a stop
  rider: 110, // m before the stop it is back to 1: the timetable's train brakes from here
  driver: 380, // m: the driver brakes by hand, from up to 80 km/h
  from: 4, // m/s: only a train under way
  up: 2.5, down: 14 // how fast it changes, a second
};

/** What the pace should be: `speed` of the train (m/s), `left` (m) to the next stop, or to the next lower limit of a driver */
export function lapsePace({ on, speed, left, driving = false }) {
  if (!on || !(speed >= LAPSE.from)) return 1;
  return Math.max(1, Math.min(LAPSE.most, 1 + (left - (driving ? LAPSE.driver : LAPSE.rider)) / LAPSE.ease));
}

/** The pace a frame later, eased (never over `want` for long: down quickly, up gently) */
export function stepPace(pace, want, dt) {
  const next = pace + Math.max(-LAPSE.down * dt, Math.min(LAPSE.up * dt, want - pace));
  return Math.abs(next - 1) < 0.02 ? 1 : next;
}

/**
 * How many times as fast a train clears the single track the driver is coming to: `left` (m) from the driver to the passing
 * loop before it, `apart` (m) between the two trains. Only out of sight; near by it runs as ever.
 */
export const HURRY = { most: 8, reach: 2500, sight: 900 };
export const hurry = (left, apart) => (left < HURRY.reach && apart > HURRY.sight ? HURRY.most : 1);
