// js/track-setter.js
// The snow groomer's classic track setter (js/snowcat.js draws it, js/controllers.js steps it, js/groom-map.js keeps what it
// leaves): two plates on hydraulic arms over the tiller's finisher, each pressing one classic track, two grooves, into the
// combed snow. Folded up they stand behind the cab; lowered they lie on the snow behind the finisher, always as far off the
// middle: the tracks go where the driver goes. (They looked for the Loipe's own tracks once and slid to them; the user
// wants to lay the trail himself.)
// Pure functions (no three.js, no DOM). Offsets `u` in metres across the groomer, positive to the right of the way it goes.

export const SETTER = {
  groove: 0.07, // m: a groove's width
  spacing: 0.23, // m: a track's two grooves, centre to centre
  depth: 0.035, // m
  half: 0.39, // m: half a plate's width (it smooths the corduroy so far)
  rest: 1.25, // m: the plates off the middle
  swing: 1.5, // s from folded up to down on the snow
  down: 0.97 // of the swing: from here the plate presses its track
};

/** Both plates folded up: { left, right: { u (m, + right), s (0 folded up … 1 down), y (the snow under the plate, m over the
 *  groomer's own ground: the arm follows it) } } */
export const createSetter = () => ({ left: { u: -SETTER.rest, s: 0, y: 0 }, right: { u: SETTER.rest, s: 0, y: 0 } });

const towards = (v, to, most) => v + Math.max(-most, Math.min(most, to - v));

/** The plates a step of `dt` s on: `down` lowered by the driver, `ready` the tiller on the snow */
export function stepSetter(setter, { down, ready = true, dt }) {
  for (const p of [setter.left, setter.right]) p.s = towards(p.s, down && ready ? 1 : 0, dt / SETTER.swing);
  return setter;
}

/** The offset (m) at which a plate presses its track now, or null */
export const pressed = (plate) => (plate && plate.s >= SETTER.down ? plate.u : null);
