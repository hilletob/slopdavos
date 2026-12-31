// js/ground-kind-names.js — the numbers of the ground kinds (js/ground-kinds.js), without three.js: the vector ground's
// geometry (attribute groundKind) carries them; tools/trace-ground.mjs writes them. The order is the drawing order of the
// overlays' surfaces. (Lawn, shrub and red paving are no overlays: the open ground is js/ground-kinds.js groundCover.)
export const GROUND_KIND_INDEX = {
  'tartan-red': 0, 'tartan-blue': 1, 'tartan-green': 2, 'clay': 3, 'turf': 4, 'sand': 5, 'asphalt': 6, 'grass': 7,
  'lawn': 8, 'shrub': 9, 'paving': 10, 'gravel': 11, 'red-paving': 12,
  // the paved yards, forecourts and drives off the streets (js/ground-markings-data.js, tools/markings-paved.mjs)
  'yard': 13,
  // the surveyed pavements beside the streets and the traffic islands on them (tools/survey-grounds.mjs)
  'pavement': 14, 'island': 15
};
