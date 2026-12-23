// js/missions-data-tour.js
// What the two tours on foot share (js/missions-data-hike.js, js/missions-data-splitboard.js): the breath. A steady pace can
// be kept up all day; a quicker one (held) is paid for with breath, more of it the steeper it gets, and out of breath you
// go slowly until some of it is back. No three.js and no DOM in here (tests/missions-tour.test.mjs).

export const BREATH = {
  push: 1.42, // the pace pushed, against the steady one
  spend: 10, // s a full breath lasts pushed on the level ...
  steep: 1.6, // ... and that many times quicker gone per unit of grade (rise over run)
  back: 17, // s from empty to full at the steady pace on easy ground
  climb: 0.9, // (the steeper, the slower it comes back: at a grade of 1/climb not at all)
  rest: 4.5, // s from empty to full standing
  winded: 0.8, // the pace out of breath ...
  again: 0.25 // ... until this much is back
};
export const createBreath = () => ({ left: 1, winded: false, pushing: false, pace: 1, spent: 0 });
/**
 * One step. at: { push (held), moving, grade (rise over run along the way, uphill +), toll (0: as said; more: breath gone
 * a second whatever the pace, a headwind, breaking trail), ease (times the breath comes back, in someone's track) }.
 * Returns the pace: how many times the steady one.
 */
export function stepBreath(b, { push = false, moving = true, grade = 0, toll = 0, ease = 1 }, dt, B = BREATH) {
  const up = Math.max(0, grade);
  b.pushing = push && moving && !b.winded && b.left > 0;
  let rate;
  if (b.pushing) rate = -(1 + B.steep * up) / B.spend;
  else if (!moving) rate = 1 / B.rest;
  else rate = Math.max(0.12, 1 - B.climb * up) * ease / B.back;
  if (moving) rate -= toll;
  b.left = Math.max(0, Math.min(1, b.left + rate * dt));
  if (b.left <= 0) b.winded = true;
  else if (b.winded && b.left >= B.again) b.winded = false;
  if (b.winded) b.spent += dt;
  const want = b.winded && moving ? B.winded : b.pushing ? B.push : 1;
  b.pace += (want - b.pace) * (1 - Math.exp(-dt / 0.35));
  return b.pace;
}
