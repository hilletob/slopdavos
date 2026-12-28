// js/character/hands.js
// What the player's fingers do in a pose that is not a gait: a movement's poser (js/controllers.js personPoser) that has
// something in its hands says so with holding(). FullPose.expand()'s extra (js/character/skeleton.js).
export const FISTS = { curl: [0.9, 0.9], thumb: [0.8, 0.8] };
export const holding = (poser, hands = FISTS) => Object.assign(poser, { hands });
